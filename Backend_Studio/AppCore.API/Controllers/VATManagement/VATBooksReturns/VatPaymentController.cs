//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.VATManagement.VATBooksReturns;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.VATManagement.VATBooksReturns;


//===============================================================
// VAT Payment - MB (hand-written page, 2026-11-22; NO Code Sync)
//
//   GET  ''                     pending + paid chassis, challans,
//                               reimbursement balance
//   GET  history/{id}           one challan's history
//   POST pay                    challan : Payment Voucher (Cash /
//                               Bank) + Journal Voucher (adjustment)
//                               (activity Add)
//   PUT  {publicId}/cancel      both vouchers cancelled, chassis
//                               pending again (activity Delete)
//   POST {publicId}/copy        challan copy upload (activity Add)
//   GET  {publicId}/copy        challan copy download
//===============================================================

[ApiController]
[Route("api/vat-management/vat-books-returns/vat-payment")]
public class VatPaymentController
    : ControllerBase
{
    private const string PageRoute =
        "/vat-management/%/vat-payment";

    // 10 MB file + form overhead
    private const long MaxRequestBytes = 11L * 1024 * 1024;


    private readonly IVatPaymentRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<VatPaymentController> _logger;


    private long UserId => this.CurrentUserId();

    private long BranchId => this.CurrentBranchId() ?? 0;


    public VatPaymentController(
        IVatPaymentRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<VatPaymentController> logger)
    {
        _repository = repository;
        _activityHistoryRepository = activityHistoryRepository;
        _effectiveAccess = effectiveAccess;
        _logger = logger;
    }


    private ObjectResult Fail(int statusCode, string message) =>
        StatusCode(statusCode, new { message });


    private async Task<IActionResult> Run
    (
        string? activity,
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        if (activity != null && !await _effectiveAccess.HasActivityAsync(UserId, PageRoute, activity))
        {
            return Fail(StatusCodes.Status403Forbidden, $"You do not have the \"{activity}\" permission on VAT Payment.");
        }

        try
        {
            return await action();
        }
        catch (KeyNotFoundException ex)
        {
            return Fail(StatusCodes.Status404NotFound, ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Fail(StatusCodes.Status403Forbidden, ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Fail(StatusCodes.Status400BadRequest, ex.Message);
        }
        catch (Exception ex)
        {
            // Usually the tables are missing : run VatPayment_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(StatusCodes.Status500InternalServerError, $"{failure} {ex.GetBaseException().Message}");
        }
    }


    [HttpGet]
    public Task<IActionResult> GetPage()
    {
        return Run(
            null,
            async () => Ok(await _repository.GetPageAsync(BranchId)),
            "The VAT payments could not be loaded.");
    }


    // The whole page's history (the History button of the header)
    [HttpGet("history")]
    public Task<IActionResult> GetListHistory()
    {
        return Run(
            null,
            async () => Ok(await _activityHistoryRepository.GetListHistoryAsync("VAT Management", "VAT Payment")),
            "The history could not be loaded.");
    }


    [HttpGet("history/{id:long}")]
    public Task<IActionResult> GetHistory(long id)
    {
        return Run(
            null,
            async () => Ok(await _activityHistoryRepository.GetHistoryAsync("VAT Management", "VAT Payment", id)),
            "The history could not be loaded.");
    }


    [HttpPost("pay")]
    public Task<IActionResult> Pay([FromBody] PayVatDto? dto)
    {
        return Run(
            "Add",
            async () => Ok(await _repository.PayAsync(dto ?? new PayVatDto(), BranchId, UserId)),
            "The VAT could not be paid.");
    }


    // Spare Parts & Lubricants (SP) / Accessories (AC) : paid by the
    // VAT Payable balance of each branch (owner 2026-12-15)
    [HttpGet("parts")]
    public Task<IActionResult> GetPartsPage([FromQuery] string? type)
    {
        return Run(
            null,
            async () => Ok(await _repository.GetPartsPageAsync(type, BranchId)),
            "The VAT payments could not be loaded.");
    }

    [HttpPost("parts/pay")]
    public Task<IActionResult> PayParts([FromBody] PayPartsVatDto? dto)
    {
        return Run(
            "Add",
            async () => Ok(await _repository.PayPartsAsync(dto ?? new PayPartsVatDto(), BranchId, UserId)),
            "The VAT could not be paid.");
    }

    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] VatPaymentReasonDto? dto)
    {
        return Run(
            "Delete",
            async () => Ok(await _repository.CancelAsync(publicId, dto ?? new VatPaymentReasonDto(), UserId)),
            "The VAT payment could not be cancelled.");
    }


    // The next VAT Payment No for a payment date (shown on the page)
    [HttpGet("next-no")]
    public Task<IActionResult> GetNextNo([FromQuery] string? date)
    {
        return Run(
            null,
            async () => Ok(new { paymentNo = await _repository.GetNextPaymentNoAsync(BranchId, date) }),
            "The VAT Payment No could not be read.");
    }


    // The challan no and date, entered after the money is paid
    [HttpPut("{publicId:guid}/challan")]
    public Task<IActionResult> SaveChallan(Guid publicId, [FromBody] VatChallanEntryDto? dto)
    {
        return Run(
            "Add",
            async () => Ok(await _repository.SaveChallanAsync(publicId, dto ?? new VatChallanEntryDto(), UserId)),
            "The challan could not be saved.");
    }


    [HttpPost("{publicId:guid}/copy")]
    [RequestSizeLimit(MaxRequestBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxRequestBytes)]
    public Task<IActionResult> UploadCopy(Guid publicId, IFormFile? file)
    {
        return Run(
            "Add",
            async () =>
            {
                if (file == null || file.Length == 0)
                {
                    throw new InvalidOperationException("Choose the challan copy (PDF, JPG or PNG).");
                }

                using MemoryStream memory = new();

                await file.CopyToAsync(memory);

                await _repository.SaveCopyAsync(publicId, file.FileName, file.ContentType, memory.ToArray(), UserId);

                return Ok(new { message = "Challan copy saved." });
            },
            "The challan copy could not be saved.");
    }


    [HttpDelete("{publicId:guid}/copy")]
    public Task<IActionResult> RemoveCopy(Guid publicId)
    {
        return Run(
            "Add",
            async () =>
            {
                await _repository.RemoveCopyAsync(publicId, UserId);

                return Ok(new { message = "Challan copy removed." });
            },
            "The challan copy could not be removed.");
    }


    // the pop-up shows the lock before a file is chosen
    [HttpGet("{publicId:guid}/copy/lock")]
    public Task<IActionResult> CopyLock(Guid publicId)
    {
        return Run(
            null,
            async () => Ok(new { Locked = await _repository.IsCopyLockedAsync(publicId) }),
            "The challan copy could not be checked.");
    }


    [HttpGet("{publicId:guid}/copy")]
    public Task<IActionResult> DownloadCopy(Guid publicId)
    {
        return Run(
            null,
            async () =>
            {
                VatChallanCopyDto copy =
                    await _repository.GetCopyAsync(publicId)
                    ?? throw new KeyNotFoundException("This VAT payment has no challan copy yet.");

                return File(copy.Content, copy.ContentType, copy.FileName);
            },
            "The challan copy could not be loaded.");
    }
}
