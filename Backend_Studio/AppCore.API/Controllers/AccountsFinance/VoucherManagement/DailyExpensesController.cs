//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.AccountsFinance.VoucherManagement.DailyExpenses;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.AccountsFinance.VoucherManagement;


//===============================================================
// Daily Expenses Controller (hand-written page, no Code Sync;
// owner 2026-12-02) : Accounts & Finance > Voucher Management >
// Daily Expenses
//
//   GET    ''             { Expenses, Heads, Petty Cash, Today }
//   GET    history/{id}   one entry's history
//   POST   ''             a new draft            (Add)
//   PUT    {id}           change a draft         (Update)
//   DELETE {id}           delete a draft         (Delete)
//   POST   {id}/approve   Draft -> Posted        (Approve)
//   POST   {id}/cancel    Posted -> Cancelled    (Cancel)
//                         { Reason }
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/accounts-finance/voucher-management/daily-expenses")]
public class DailyExpensesController
    : ControllerBase
{
    private const string PageRoute =
        "/accounts-finance/%/daily-expenses";

    private readonly IDailyExpensesRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<DailyExpensesController> _logger;

    private long UserId => this.CurrentUserId();

    private string UserName => this.CurrentUserName();

    // The working branch of the page (X-Work-Branch), else the login branch
    private long BranchId => this.CurrentBranchId() ?? 0;

    public DailyExpensesController(
        IDailyExpensesRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<DailyExpensesController> logger)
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
        Func<Task<IActionResult>> action,
        string failure
    )
    {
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
            // Usually a table is missing : run DailyExpenses_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }

    // A change : needs the named activity of the page
    private async Task<IActionResult> Change
    (
        string activity,
        Func<long, string, Task<IActionResult>> action,
        string failure
    )
    {
        long userId = UserId;

        string userName = UserName;

        bool allowed =
            await _effectiveAccess.HasActivityAsync(
                userId,
                PageRoute,
                activity);

        if (!allowed)
        {
            return Fail(
                StatusCodes.Status403Forbidden,
                $"You do not have the \"{activity}\" permission on Daily Expenses.");
        }

        return await Run(
            () => action(userId, userName),
            failure);
    }

    [HttpGet]
    public Task<IActionResult> GetPage()
    {
        return Run(
            async () => Ok(await _repository.GetPageAsync(BranchId)),
            "The daily expenses could not be loaded.");
    }

    // The number the next entry would get (shown on the Add form)
    [HttpGet("peek-no")]
    public Task<IActionResult> PeekNo([FromQuery] string? date)
    {
        return Run(
            async () => Ok(new { ExpenseNo = await _repository.PeekNoAsync(BranchId, date) }),
            "The expense number could not be loaded.");
    }

    [HttpGet("history/{id:long}")]
    public Task<IActionResult> GetHistory(long id)
    {
        return Run(
            async () => Ok(await _activityHistoryRepository.GetHistoryAsync(DailyExpenseHistory.Module, DailyExpenseHistory.Entity, id)),
            "The history could not be loaded.");
    }

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveDailyExpenseDto? dto)
    {
        return Change(
            "Add",
            async (userId, userName) =>
                Ok(new { dailyExpenseId = await _repository.CreateAsync(dto ?? new SaveDailyExpenseDto(), userId, userName, BranchId) }),
            "The expense entry could not be saved.");
    }

    [HttpPut("{id:long}")]
    public Task<IActionResult> Update(long id, [FromBody] SaveDailyExpenseDto? dto)
    {
        return Change(
            "Update",
            async (userId, userName) =>
            {
                await _repository.UpdateAsync(id, dto ?? new SaveDailyExpenseDto(), userId, userName, BranchId);

                return NoContent();
            },
            "The expense entry could not be saved.");
    }

    [HttpDelete("{id:long}")]
    public Task<IActionResult> Delete(long id)
    {
        return Change(
            "Delete",
            async (userId, userName) =>
            {
                await _repository.DeleteAsync(id, userId, userName);

                return NoContent();
            },
            "The expense entry could not be deleted.");
    }

    [HttpPost("{id:long}/approve")]
    public Task<IActionResult> Approve(long id)
    {
        return Change(
            "Approve",
            async (userId, userName) =>
            {
                await _repository.ApproveAsync(id, userId, userName);

                return NoContent();
            },
            "The expense entry could not be approved.");
    }

    [HttpPost("{id:long}/cancel")]
    public Task<IActionResult> Cancel(long id, [FromBody] CancelDailyExpenseDto? dto)
    {
        return Change(
            "Cancel",
            async (userId, userName) =>
            {
                await _repository.CancelAsync(id, dto?.Reason, userId, userName);

                return NoContent();
            },
            "The expense entry could not be cancelled.");
    }
}
