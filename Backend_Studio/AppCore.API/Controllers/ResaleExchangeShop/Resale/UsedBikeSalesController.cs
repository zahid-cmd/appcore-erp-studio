//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.ResaleExchangeShop.UsedBikes;
using AppCore.Application.ResaleExchangeShop.UsedBikeSales;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ResaleExchangeShop.Resale;


//===============================================================
// Used Bike Sales Controller (hand-written page, no Code Sync;
// owner 2026-11-26) : Resale & Exchange Shop > Resale
//
//   GET    ''                   { Sales, Bikes, Customers,
//                                 Accounts, Today }
//   GET    history/{id}         one sale's history
//   POST   ''                   a new draft            (Add)
//   PUT    {id}                 change a draft         (Update)
//   DELETE {id}                 delete a draft         (Delete)
//   POST   {id}/post            Draft -> Posted        (Post)
//   POST   {id}/cancel          Posted -> Cancelled    (Cancel)
//                               { Reason }
//   POST   {id}/transfer-done   ownership transferred  (Update)
//   GET    customer-credit/{id} the customer's credit limit
//   PUT    customer-credit/{id} change the credit limit (Add)
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/resale-exchange-shop/resale/used-bike-sales")]
public class UsedBikeSalesController
    : ControllerBase
{
    private const string PageRoute =
        "/resale-exchange-shop/%/used-bike-sales";

    private readonly IUsedBikeSalesRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<UsedBikeSalesController> _logger;

    private long UserId => this.CurrentUserId();

    private string UserName => this.CurrentUserName();

    // The working branch of the page (X-Work-Branch), else the login branch
    private long BranchId => this.CurrentBranchId() ?? 0;

    public UsedBikeSalesController(
        IUsedBikeSalesRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<UsedBikeSalesController> logger)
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
            // Usually a table is missing : run UsedBikeSales_Engine.sql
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
                $"You do not have the \"{activity}\" permission on Used Bike Sales.");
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
            "The used bike sales could not be loaded.");
    }

    [HttpGet("history/{id:long}")]
    public Task<IActionResult> GetHistory(long id)
    {
        return Run(
            async () => Ok(await _activityHistoryRepository.GetHistoryAsync(UsedBikeHistory.Module, UsedBikeHistory.SaleEntity, id)),
            "The history could not be loaded.");
    }

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveUsedBikeSaleDto? dto)
    {
        return Change(
            "Add",
            async (userId, userName) =>
                Ok(new { usedBikeSaleId = await _repository.CreateAsync(dto ?? new SaveUsedBikeSaleDto(), userId, userName, BranchId) }),
            "The used bike sale could not be saved.");
    }

    [HttpPut("{id:long}")]
    public Task<IActionResult> Update(long id, [FromBody] SaveUsedBikeSaleDto? dto)
    {
        return Change(
            "Update",
            async (userId, userName) =>
            {
                await _repository.UpdateAsync(id, dto ?? new SaveUsedBikeSaleDto(), userId, userName, BranchId);

                return NoContent();
            },
            "The used bike sale could not be saved.");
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
            "The used bike sale could not be deleted.");
    }

    [HttpPost("{id:long}/post")]
    public Task<IActionResult> Post(long id)
    {
        return Change(
            "Post",
            async (userId, userName) =>
            {
                await _repository.PostAsync(id, userId, userName);

                return NoContent();
            },
            "The used bike sale could not be posted.");
    }

    [HttpPost("{id:long}/cancel")]
    public Task<IActionResult> Cancel(long id, [FromBody] CancelUsedBikeSaleDto? dto)
    {
        return Change(
            "Cancel",
            async (userId, userName) =>
            {
                await _repository.CancelAsync(id, dto?.Reason, userId, userName);

                return NoContent();
            },
            "The used bike sale could not be cancelled.");
    }

    // Credit Sale pop-up : the customer's credit limit and receivable
    [HttpGet("customer-credit/{customerId:long}")]
    public Task<IActionResult> GetCustomerCredit(long customerId)
    {
        return Run(
            async () => Ok(await _repository.GetCustomerCreditAsync(customerId)),
            "The customer's credit could not be loaded.");
    }

    // ... the limit changed there
    [HttpPut("customer-credit/{customerId:long}")]
    public Task<IActionResult> SetCreditLimit(long customerId, [FromBody] SetUsedBikeSaleCreditLimitDto? dto)
    {
        return Change(
            "Add",
            async (userId, userName) =>
                Ok(await _repository.SetCreditLimitAsync(customerId, dto?.CreditLimit ?? 0m, userId)),
            "The credit limit could not be changed.");
    }

    [HttpPost("{id:long}/transfer-done")]
    public Task<IActionResult> TransferDone(long id)
    {
        return Change(
            "Update",
            async (userId, userName) =>
            {
                await _repository.TransferDoneAsync(id, userId, userName);

                return NoContent();
            },
            "The ownership transfer could not be marked.");
    }
}
