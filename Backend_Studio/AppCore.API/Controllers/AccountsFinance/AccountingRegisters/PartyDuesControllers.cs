//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.AccountsFinance.AccountingRegisters;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.AccountsFinance.AccountingRegisters;


//===============================================================
// Party dues reports (Accounts & Finance > Accounting Registers;
// owner 2026-12-09). Hand-written, read-only, NO Code Sync.
//
//   GET api/accounts-finance/accounting-registers/receivable-against-sales
//         ?view=customer|invoice|emi &branchId= &type= &text= &asOn=
//   GET api/accounts-finance/accounting-registers/accounts-payable
//         ?view=supplier|invoice &branchId= &type= &text= &asOn=
//
// "View" on the page; CanPrint tells the page about "Print".
// 400 : input ; 403 : no permission ; 500 : anything else
//===============================================================

public abstract class PartyDuesControllerBase
    : ControllerBase
{
    protected abstract string PageRoute { get; }

    protected abstract string PageName { get; }

    protected readonly IPartyDuesRepository Repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger _logger;

    protected long WorkBranchId => this.CurrentBranchId() ?? 0;

    protected PartyDuesControllerBase(
        IPartyDuesRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger logger)
    {
        Repository = repository;

        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }

    protected async Task<IActionResult> Report(Func<Task<PartyDuesReportDto>> load)
    {
        long userId = this.CurrentUserId();

        if (!await _effectiveAccess.HasActivityAsync(userId, PageRoute, "View"))
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new { message = $"You do not have the \"View\" permission on {PageName}." });
        }

        try
        {
            PartyDuesReportDto report = await load();

            report.CanPrint = await _effectiveAccess.HasActivityAsync(userId, PageRoute, "Print");

            return Ok(report);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "{Page} could not be loaded.", PageName);

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"{PageName} could not be loaded. {ex.GetBaseException().Message}" });
        }
    }

    protected static string Clean(string? view, string fallback, params string[] allowed)
    {
        string value = (view ?? string.Empty).Trim().ToLowerInvariant();

        return allowed.Contains(value) ? value : fallback;
    }
}


[ApiController]
[Route("api/accounts-finance/accounting-registers/receivable-against-sales")]
public class ReceivableAgainstSalesController
    : PartyDuesControllerBase
{
    protected override string PageRoute => "/accounts-finance/%/receivable-against-sales";

    protected override string PageName => "Receivable Against Sales";

    public ReceivableAgainstSalesController(
        IPartyDuesRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<ReceivableAgainstSalesController> logger)
        : base(repository, effectiveAccess, logger)
    {
    }

    [HttpGet]
    public Task<IActionResult> Get(
        [FromQuery] string? view = null,
        [FromQuery] long? branchId = null,
        [FromQuery] string? type = null,
        [FromQuery] string? text = null,
        [FromQuery] string? asOn = null) =>
        Report(() => Repository.GetReceivableAsync(Clean(view, "customer", "invoice", "customer", "emi"), branchId, type, text, asOn, WorkBranchId));
}


[ApiController]
[Route("api/accounts-finance/accounting-registers/accounts-payable")]
public class AccountsPayableController
    : PartyDuesControllerBase
{
    protected override string PageRoute => "/accounts-finance/%/accounts-payable";

    protected override string PageName => "Accounts Payable";

    public AccountsPayableController(
        IPartyDuesRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<AccountsPayableController> logger)
        : base(repository, effectiveAccess, logger)
    {
    }

    [HttpGet]
    public Task<IActionResult> Get(
        [FromQuery] string? view = null,
        [FromQuery] long? branchId = null,
        [FromQuery] string? type = null,
        [FromQuery] string? text = null,
        [FromQuery] string? asOn = null) =>
        Report(() => Repository.GetPayableAsync(Clean(view, "supplier", "invoice", "supplier"), branchId, type, text, asOn, WorkBranchId));
}
