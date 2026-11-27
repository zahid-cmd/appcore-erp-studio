//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.DTOs;
using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.AccountsFinance.AccountsReconciliation;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.AccountsFinance.AccountsReconciliation;


//===============================================================
// EMI Reconciliations Controller
//
//   GET  /                         EMI receipts (posted RV)
//   GET  /line-history?paymentId=  one transaction's history
//   GET  /defaults?branchId=&date= next RRV preview
//   GET  /banks                    linked bank accounts + their
//                                  EMI accounts (settlement batches)
//   GET  /vouchers/{id}            settlement / reject RRV (print)
//   GET  /auto-runs?days=          Auto Settlement log
//   POST /settle                   Pending → Settled (RRV)
//   POST /reject                   Pending / Direct → Rejected
//   POST /undo                     reverses the settlement /
//                                  reject voucher
//   POST /auto-run                 runs the nightly job now
//                                  (catch-up; safe to repeat)
//   GET  /history                  activity
//
// 404 : not found; 409 : rule broken
//===============================================================

[ApiController]

[Route("api/accounts-finance/accounts-reconciliation/emi-reconciliations")]

public class EmiReconciliationsController : ControllerBase
{
    //===========================================================
    // Fields
    //===========================================================

    private readonly IEmiReconciliationsRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly ILogger<EmiReconciliationsController> _logger;


    //===========================================================
    // Constructor
    //===========================================================

    public EmiReconciliationsController(
        IEmiReconciliationsRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        ILogger<EmiReconciliationsController> logger)
    {
        _repository = repository;

        _activityHistoryRepository = activityHistoryRepository;

        _logger = logger;
    }


    //===========================================================
    // Read
    //===========================================================

    [HttpGet]

    public async Task<ActionResult<List<EmiReconciliationDto>>> GetAll()
    {
        return Ok(
            await _repository.GetAllAsync());
    }

    [HttpGet("line-history")]

    public Task<IActionResult> GetLineHistory(
        [FromQuery] long paymentId)
    {
        return Run(
            async () => Ok(await _repository.GetHistoryAsync(paymentId)),
            "EMI History");
    }

    // EMI Settlement Center : next number preview
    //   GET defaults?branchId=1&date=2026-10-25
    [HttpGet("defaults")]

    public async Task<ActionResult<EmiCenterDefaultsDto>> GetDefaults(
        [FromQuery] long branchId,
        [FromQuery] string? date)
    {
        DateOnly day =
            DateOnly.TryParseExact(
                date ?? string.Empty,
                "yyyy-MM-dd",
                System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None,
                out DateOnly parsed)
                ? parsed
                // Bangladesh time (UTC+6, no daylight saving)
                : DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

        try
        {
            return Ok(
                await _repository.GetDefaultsAsync(
                    branchId,
                    day));
        }
        catch (InvalidOperationException ex)
        {
            return Ok(new EmiCenterDefaultsDto { BranchId = branchId, Message = ex.Message });
        }
    }

    [HttpGet("banks")]

    public async Task<ActionResult<List<EmiBankDto>>> GetBanks()
    {
        return Ok(
            await _repository.GetBanksAsync());
    }

    // uuid (print links)
    [HttpGet("vouchers/{publicId:guid}")]

    public async Task<ActionResult<EmiReconciliationVoucherDto>> GetVoucherByPublicId(
        Guid publicId)
    {
        long? id =
            await _repository.GetVoucherIdByPublicIdAsync(publicId);

        EmiReconciliationVoucherDto? found =
            id == null
                ? null
                : await _repository.GetVoucherAsync(id.Value);

        return found == null
            ? NotFound()
            : Ok(found);
    }

    [HttpGet("vouchers/{id:long}")]

    public async Task<ActionResult<EmiReconciliationVoucherDto>> GetVoucher(
        long id)
    {
        EmiReconciliationVoucherDto? voucher =
            await _repository.GetVoucherAsync(id);

        return voucher == null
            ? NotFound("EMI reconciliation voucher not found.")
            : Ok(voucher);
    }

    [HttpGet("auto-runs")]

    public async Task<ActionResult<List<EmiAutoSettlementRunDto>>> GetAutoRuns(
        [FromQuery] int? days)
    {
        return Ok(
            await _repository.GetAutoRunsAsync(days ?? 30));
    }


    //===========================================================
    // Actions
    //===========================================================

    [HttpPost("settle")]

    public Task<IActionResult> Settle(
        EmiSettleDto dto)
    {
        return Run(
            async () => Ok(await _repository.SettleAsync(dto, UserId)),
            "EMI Settle");
    }

    [HttpPost("reject")]

    public Task<IActionResult> Reject(
        EmiRejectDto dto)
    {
        return Run(
            async () => Ok(await _repository.RejectAsync(dto, UserId)),
            "EMI Reject");
    }

    [HttpPost("undo")]

    public Task<IActionResult> Undo(
        EmiUndoDto dto)
    {
        return Run(
            async () => Ok(await _repository.UndoAsync(dto, UserId)),
            "EMI Undo");
    }

    // Runs the nightly job now (only what is due and not run yet)
    [HttpPost("auto-run")]

    public Task<IActionResult> AutoRun()
    {
        // Not tied to the request : a closed browser must not stop a
        // run half way
        return Run(
            async () => Ok(await _repository.RunAutoSettlementAsync(CancellationToken.None)),
            "EMI Auto Settlement");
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
                "EmiReconciliations"));
    }


    //===========================================================
    // Helpers
    //===========================================================

    // Until login identity is wired into the API
    private long UserId => this.CurrentUserId();

    // InvalidOperationException → 409; KeyNotFoundException → 404
    private async Task<IActionResult> Run
    (
        Func<Task<IActionResult>> work,
        string action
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
            // A broken rule (logged : EF also throws this type)
            _logger.LogWarning("{Action} refused : {Message}", action, ex.Message);

            return Conflict(ex.Message);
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