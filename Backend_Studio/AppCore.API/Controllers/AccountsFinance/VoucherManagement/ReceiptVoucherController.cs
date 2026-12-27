//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.DTOs;
using AppCore.Application.Common.Paging;
using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.AccountsFinance.VoucherManagement;


//===============================================================
// Receipt Voucher Controller
//
//   GET    /                    list
//   GET    /paged               the list page (one page, server side)
//   GET    /defaults            next voucher number (preview)
//   GET    /{publicId}          header + debits + credits
//   POST   /                    create Draft (returns id + number)
//   PUT    /{publicId}          update Draft
//   DELETE /{publicId}          delete Draft
//   PUT    /restore             restore last deleted Draft
//   PUT    /{publicId}/approve  Draft → Approved
//   PUT    /{publicId}/return-to-draft Approved → Draft
//   PUT    /{publicId}/post     Approved → Posted
//   PUT    /{publicId}/cancel   Posted → Cancelled (reason)
//   GET    /history
//
// 400 : validation; 404 : not found; 409 : wrong status / blocked
//===============================================================

[ApiController]

[Route("api/accounts-finance/voucher-management/receipt-voucher")]

public class ReceiptVoucherController : ControllerBase
{
    //===========================================================
    // Fields
    //===========================================================

    private readonly IReceiptVoucherRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly ILogger<ReceiptVoucherController> _logger;


    //===========================================================
    // Constructor
    //===========================================================

    public ReceiptVoucherController(
        IReceiptVoucherRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        ILogger<ReceiptVoucherController> logger)
    {
        _repository = repository;

        _activityHistoryRepository = activityHistoryRepository;

        _logger = logger;
    }


    //===========================================================
    // Read
    //===========================================================

    [HttpGet]

    public async Task<ActionResult<List<ReceiptVoucherDto>>> GetAll()
    {
        return Ok(
            await _repository.GetAllAsync());
    }


    //===========================================================
    // Get Paged (the list page)
    //===========================================================

    [HttpGet("paged")]
    public async Task<ActionResult<PagedResult<ReceiptVoucherDto>>> GetPaged(
        [FromQuery] VoucherPageRequest request)
    {
        return Ok(
            await _repository.GetPagedAsync(
                request ?? new VoucherPageRequest()));
    }

    //===========================================================
    // Defaults (Add form) : next voucher number for branch + date
    //   GET defaults?branchId=1&date=2026-10-22
    // Always 200; Message tells why there is no number.
    //===========================================================

    [HttpGet("defaults")]

    public async Task<ActionResult<ReceiptVoucherDefaultsDto>> GetDefaults(
        [FromQuery] long branchId,
        [FromQuery] string? date)
    {
        DateOnly voucherDate =
            DateOnly.TryParseExact(
                date ?? string.Empty,
                "yyyy-MM-dd",
                System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None,
                out DateOnly parsed)
                ? parsed
                : BusinessToday();

        ReceiptVoucherDefaultsDto defaults =
            await _repository.GetDefaultsAsync(
                branchId,
                voucherDate);

        // Central collection : the Associate Branch list (a
        // Corporate Office branch only)
        defaults.ForBranches =
            await _repository.GetForBranchesAsync(
                branchId);

        return Ok(defaults);
    }


    //===========================================================
    // What a customer owes in each branch of the company (the
    // "Due By Branch" panel of the page; owner 2026-12-02)
    //   GET branch-dues?branchId=1&ledgerCode=GLR-...
    //===========================================================

    [HttpGet("branch-dues")]

    public async Task<ActionResult<List<ReceiptVoucherBranchDueDto>>> GetBranchDues(
        [FromQuery] long branchId,
        [FromQuery] string? ledgerCode)
    {
        return Ok(
            await _repository.GetCustomerBranchDuesAsync(
                branchId,
                ledgerCode ?? string.Empty));
    }


    // Internal id : the print documents of the reconciliation
    // pages load a source voucher by it (not used in links)
    [HttpGet("by-id/{id:long}")]

    public async Task<ActionResult<ReceiptVoucherDto>> GetByInternalId(
        long id)
    {
        ReceiptVoucherDto? found =
            await _repository.GetByIdAsync(id);

        return found == null
            ? NotFound()
            : Ok(found);
    }


    [HttpGet("{publicId:guid}")]

    public async Task<ActionResult<ReceiptVoucherDto>> GetById(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        ReceiptVoucherDto? item =
            await _repository.GetByIdAsync(id);

        return item == null
            ? NotFound()
            : Ok(item);
    }


    //===========================================================
    // Create / Update (Draft)
    //===========================================================

    [HttpPost]

    public Task<IActionResult> Create(
        CreateReceiptVoucherDto dto)
    {
        return Run(
            async () =>
            {
                // a customer's due is received in its own branch
                await _repository.EnsureCustomerDueBranchAsync(dto);

                return Ok(
                    await _repository.CreateAsync(
                        dto,
                        UserId));
            },
            "Create Receipt Voucher",
            badRequestOnInvalid: true);
    }

    [HttpPut("{publicId:guid}")]

    public async Task<IActionResult> Update(
        Guid publicId,
        UpdateReceiptVoucherDto dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        // The server decides which voucher : never the body
        dto.ReceiptVoucherId =
            id;

        return await Run(
            async () =>
            {
                // a customer's due is received in its own branch
                await _repository.EnsureCustomerDueBranchAsync(dto);

                await _repository.UpdateAsync(
                    dto,
                    UserId);

                return NoContent();
            },
            "Update Receipt Voucher",
            badRequestOnInvalid: true);
    }


    //===========================================================
    // Delete / Restore (Draft)
    //===========================================================

    [HttpDelete("{publicId:guid}")]

    public async Task<IActionResult> Delete(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        return await Run(
            async () =>
            {
                await _repository.DeleteAsync(
                    id,
                    UserId);

                return NoContent();
            },
            "Delete Receipt Voucher");
    }

    [HttpPut("restore")]

    public Task<IActionResult> Restore()
    {
        return Run(
            async () =>
                await _repository.RestoreAsync(UserId)
                    ? NoContent()
                    : NotFound("There are no deleted receipt vouchers available to restore."),
            "Restore Receipt Voucher");
    }


    //===========================================================
    // Workflow
    //===========================================================

    [HttpPut("{publicId:guid}/approve")]

    public async Task<IActionResult> Approve(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        return await Run(
            async () =>
            {
                await _repository.ApproveAsync(
                    id,
                    UserId);

                return NoContent();
            },
            "Approve Receipt Voucher");
    }

    [HttpPut("{publicId:guid}/return-to-draft")]

    public async Task<IActionResult> ReturnToDraft(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        return await Run(
            async () =>
            {
                await _repository.ReturnToDraftAsync(
                    id,
                    UserId);

                return NoContent();
            },
            "Return Receipt Voucher To Draft");
    }

    [HttpPut("{publicId:guid}/post")]

    public async Task<IActionResult> Post(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        return await Run(
            async () =>
            {
                await _repository.PostAsync(
                    id,
                    UserId);

                return NoContent();
            },
            "Post Receipt Voucher");
    }

    [HttpPut("{publicId:guid}/cancel")]

    public async Task<IActionResult> Cancel(
        Guid publicId,
        CancelReceiptVoucherDto dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        return await Run(
            async () =>
            {
                // A receipt made by a sale is changed from that sale
                // (2026-12-27)
                string? sale =
                    await _repository.GetOwningSaleAsync(id);

                if (sale != null)
                {
                    throw new InvalidOperationException(
                        $"This receipt belongs to {sale} : it cannot be cancelled here. Change it from that page.");
                }

                await _repository.CancelAsync(
                    id,
                    dto,
                    UserId);

                return NoContent();
            },
            "Cancel Receipt Voucher");
    }


    //===========================================================
    // History
    //===========================================================

    [HttpGet("history")]

    public async Task<ActionResult<List<ActivityHistoryDto>>> GetHistory()
    {
        return Ok(
            await _activityHistoryRepository.GetListHistoryAsync(
                "Accounts Finance",
                "ReceiptVoucher"));
    }


    //===========================================================
    // Helpers
    //===========================================================

    // Until login identity is wired into the API
    private long UserId => this.CurrentUserId();

    // Today in Bangladesh time (preview default date), whatever
    // the server clock
    private static DateOnly BusinessToday()
    {
        foreach (string id in new[] { "Asia/Dhaka", "Bangladesh Standard Time" })
        {
            try
            {
                return DateOnly.FromDateTime(
                    TimeZoneInfo.ConvertTimeFromUtc(
                        DateTime.UtcNow,
                        TimeZoneInfo.FindSystemTimeZoneById(id)));
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }
        }

        return DateOnly.FromDateTime(DateTime.Now);
    }

    // InvalidOperationException → 400 (create / update) or 409
    private async Task<IActionResult> Run
    (
        Func<Task<IActionResult>> work,
        string action,
        bool badRequestOnInvalid = false
    )
    {
        try
        {
            return await work();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return badRequestOnInvalid
                ? BadRequest(ex.Message)
                : Conflict(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "{Action} failed.", action);

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                $"{action} failed.");
        }
    }
}