//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Application.VATManagement.VATBooksReturns;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Documents Portal (hand-written page, 2026-11-22; NO Code Sync)
//
//   GET  ''                      brands, supplier 6.3, letters, our
//                                6.3, A-Challans (per chassis),
//                                chassis with their file states
//   POST letters                 a new specimen letter of a brand
//                                (its Default; the brand's previous
//                                one closed) (activity Add)
//   GET  our-mushak/{invoicePublicId}/{lineId}
//                                our Mushak 6.3 of one bike line
//                                (the print reads it)
//   POST {kind}/{publicId}       upload (replace) : kind mushak
//                                (Purchase - MB), challan (VAT
//                                Payment)  (activity Add)
//   GET  {kind}/{publicId}       download
//===============================================================

[ApiController]
[Route("api/registration-management/registration-processing/documents-portal")]
public class DocumentsPortalController
    : ControllerBase
{
    private const string PageRoute =
        "/registration-management/%/documents-portal";

    private const string KindChallan = "challan";

    // 10 MB file + form overhead
    private const long MaxRequestBytes = 11L * 1024 * 1024;


    private readonly IDocumentsPortalRepository _repository;

    private readonly IVatPaymentRepository _vatPayments;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<DocumentsPortalController> _logger;


    private long UserId => this.CurrentUserId();


    public DocumentsPortalController(
        IDocumentsPortalRepository repository,
        IVatPaymentRepository vatPayments,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<DocumentsPortalController> logger)
    {
        _repository = repository;
        _vatPayments = vatPayments;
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
            return Fail(StatusCodes.Status403Forbidden, $"You do not have the \"{activity}\" permission on Documents Portal.");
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
            // Usually the tables are missing : run DocumentsPortal_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(StatusCodes.Status500InternalServerError, $"{failure} {ex.GetBaseException().Message}");
        }
    }


    private static bool IsChallan(string kind) =>
        string.Equals((kind ?? string.Empty).Trim(), KindChallan, StringComparison.OrdinalIgnoreCase);


    [HttpGet]
    public Task<IActionResult> GetPage()
    {
        return Run(
            null,
            async () => Ok(await _repository.GetPageAsync(UserId)),
            "The documents could not be loaded.");
    }


    // BRTA Form-17 + owner sheet of one bike line (view; Document
    // Printing prints it)
    [HttpGet("form17/{invoicePublicId:guid}/{lineId:long}")]
    public Task<IActionResult> GetForm17(Guid invoicePublicId, long lineId)
    {
        return Run(
            null,
            async () =>
            {
                Form17Dto? dto = await _repository.GetForm17Async(invoicePublicId, lineId);

                return dto == null ? Fail(StatusCodes.Status404NotFound, "This sale was not found.") : Ok(dto);
            },
            "The Form-17 could not be loaded.");
    }


    // The page's History drawer : every tab's actions
    [HttpGet("history")]
    public Task<IActionResult> GetHistory()
    {
        return Run(
            null,
            async () => Ok(await _repository.GetHistoryAsync()),
            "The history could not be loaded.");
    }


    // CKD documents of a chassis : Yes / No (as on Inventory
    // Status > CKD Documents Status) (activity Update)
    //   PUT ckd { ChassisNo, CkdStatus, Remarks }
    [HttpPut("ckd")]
    public Task<IActionResult> SetCkd([FromBody] AppCore.Application.InventoryManagement.CkdDocuments.SetChassisCkdStatusDto? dto)
    {
        long userId = UserId;
        string userName = this.CurrentUserName();

        AppCore.Application.InventoryManagement.CkdDocuments.ICkdDocumentsRepository ckd =
            HttpContext.RequestServices.GetRequiredService<AppCore.Application.InventoryManagement.CkdDocuments.ICkdDocumentsRepository>();

        return Run(
            "Update",
            async () =>
            {
                await ckd.SetChassisStatusAsync(dto?.ChassisNo ?? string.Empty, dto ?? new(), userId, userName);

                return NoContent();
            },
            "The CKD status could not be changed.");
    }


    // A new specimen letter (form : file, brandId, effectiveFrom
    // yyyy-MM-dd, remarks) : becomes the brand's Default; the brand's
    // previous one is closed
    [HttpPost("letters")]
    [RequestSizeLimit(MaxRequestBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxRequestBytes)]
    public Task<IActionResult> AddLetter(IFormFile? file, [FromForm] long brandId, [FromForm] string? effectiveFrom, [FromForm] string? remarks)
    {
        return Run(
            "Add",
            async () =>
            {
                if (file == null || file.Length == 0)
                {
                    throw new InvalidOperationException("Choose the letter (PDF, JPG or PNG).");
                }

                using MemoryStream memory = new();

                await file.CopyToAsync(memory);

                return Ok(await _repository.AddLetterAsync(brandId, effectiveFrom ?? string.Empty, remarks ?? string.Empty, file.FileName, memory.ToArray(), UserId));
            },
            "The specimen letter could not be saved.");
    }


    // Our Mushak 6.3 (prepared from the saved sale) : one bike line
    // (corporate : <invoice no>/a, /b ...). ?signer = a Document
    // Signing Authority (UserProfileId)
    [HttpGet("our-mushak/{invoicePublicId:guid}/{lineId:long}")]
    public Task<IActionResult> OurMushak(Guid invoicePublicId, long lineId, [FromQuery] long signer = 0)
    {
        return Run(
            null,
            async () =>
                Ok(await _repository.GetOurMushakAsync(invoicePublicId, lineId, signer, UserId)
                   ?? throw new KeyNotFoundException("This sale line was not found (refresh the page).")),
            "The Mushak 6.3 could not be loaded.");
    }


    [HttpPost("{kind}/{publicId:guid}")]
    [RequestSizeLimit(MaxRequestBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxRequestBytes)]
    public Task<IActionResult> Upload(string kind, Guid publicId, IFormFile? file)
    {
        return Run(
            "Add",
            async () =>
            {
                if (file == null || file.Length == 0)
                {
                    throw new InvalidOperationException("Choose the file (PDF, JPG or PNG).");
                }

                using MemoryStream memory = new();

                await file.CopyToAsync(memory);

                if (IsChallan(kind))
                {
                    await _vatPayments.SaveCopyAsync(publicId, file.FileName, file.ContentType, memory.ToArray(), UserId);
                }
                else
                {
                    await _repository.SaveFileAsync(kind, publicId, file.FileName, memory.ToArray(), UserId);
                }

                return Ok(new { message = "Document saved." });
            },
            "The document could not be saved.");
    }


    // the uploader shows the lock before a file is chosen
    [HttpGet("{kind}/{publicId:guid}/lock")]
    public Task<IActionResult> CopyLock(string kind, Guid publicId)
    {
        return Run(
            null,
            async () =>
            {
                bool locked =
                    IsChallan(kind)
                        ? await _vatPayments.IsCopyLockedAsync(publicId)
                        : string.Equals(kind, "mushak", StringComparison.OrdinalIgnoreCase)
                            && await _repository.IsMushakCopyLockedAsync(publicId);

                return Ok(new { Locked = locked });
            },
            "The document could not be checked.");
    }


    [HttpGet("{kind}/{publicId:guid}")]
    public Task<IActionResult> Download(string kind, Guid publicId)
    {
        return Run(
            null,
            async () =>
            {
                if (IsChallan(kind))
                {
                    VatChallanCopyDto copy =
                        await _vatPayments.GetCopyAsync(publicId)
                        ?? throw new KeyNotFoundException("This A-Challan has no copy yet.");

                    return File(copy.Content, copy.ContentType, copy.FileName);
                }

                PortalFileContentDto document =
                    await _repository.GetFileAsync(kind, publicId)
                    ?? throw new KeyNotFoundException("No file uploaded yet.");

                return File(document.Content, document.ContentType, document.FileName);
            },
            "The document could not be loaded.");
    }
}
