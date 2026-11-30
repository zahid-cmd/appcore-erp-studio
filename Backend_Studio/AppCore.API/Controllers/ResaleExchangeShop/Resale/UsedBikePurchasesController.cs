//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.ResaleExchangeShop.UsedBikes;
using AppCore.Application.ResaleExchangeShop.UsedBikePurchases;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Api.Extensions;



//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ResaleExchangeShop.Resale;


//===============================================================
// Used Bike Purchases Controller (hand-written page, no Code
// Sync; owner 2026-11-28) : Resale & Exchange > Sales & Purchase
// Operation > Purchase - Used Bikes
//
//   GET    ''             { Purchases, Sellers, Today, branch }
//   GET    history/{id}   one purchase's history
//   POST   ''             a new draft            (Add)
//   PUT    {id}           change a draft         (Update)
//   DELETE {id}           delete a draft         (Delete)
//   POST   {id}/post      Draft -> Posted        (Post)
//   POST   {id}/cancel    Posted -> Cancelled    (Cancel)
//                         { Reason }
//   GET    open-for-exchange?customerId=&invoiceNo=
//                         Exchange : the posted purchases of a
//                         customer free to take on a Sales
//                         Invoice - MB (read by that page)
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/resale-exchange-shop/resale/used-bike-purchases")]
public class UsedBikePurchasesController
    : ControllerBase
{
    private const string PageRoute =
        "/resale-exchange-shop/%/used-bike-purchases";

    private readonly IUsedBikePurchasesRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<UsedBikePurchasesController> _logger;

    private long UserId => this.CurrentUserId();

    private string UserName => this.CurrentUserName();

    // The working branch of the page (X-Work-Branch), else the login branch
    private long BranchId => this.CurrentBranchId() ?? 0;

    public UsedBikePurchasesController(
        IUsedBikePurchasesRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<UsedBikePurchasesController> logger)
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
            // Usually a table is missing : run UsedBikePurchases_Engine.sql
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
                $"You do not have the \"{activity}\" permission on Purchase - Used Bikes.");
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
            "The purchases could not be loaded.");
    }

    [HttpGet("open-for-exchange")]
    public Task<IActionResult> GetOpenForExchange([FromQuery] long customerId, [FromQuery] string? invoiceNo)
    {
        return Run(
            async () => Ok(await _repository.GetOpenForExchangeAsync(customerId, invoiceNo)),
            "The purchases for exchange could not be loaded.");
    }

    [HttpGet("history/{id:long}")]
    public Task<IActionResult> GetHistory(long id)
    {
        return Run(
            async () => Ok(await _activityHistoryRepository.GetHistoryAsync(UsedBikeHistory.Module, UsedBikePurchaseHistory.Entity, id)),
            "The history could not be loaded.");
    }

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveUsedBikePurchaseDto? dto)
    {
        return Change(
            "Add",
            async (userId, userName) =>
                Ok(new { usedBikePurchaseId = await _repository.CreateAsync(dto ?? new SaveUsedBikePurchaseDto(), userId, userName, BranchId) }),
            "The purchase could not be saved.");
    }

    [HttpPut("{id:long}")]
    public Task<IActionResult> Update(long id, [FromBody] SaveUsedBikePurchaseDto? dto)
    {
        return Change(
            "Update",
            async (userId, userName) =>
            {
                await _repository.UpdateAsync(id, dto ?? new SaveUsedBikePurchaseDto(), userId, userName, BranchId);

                return NoContent();
            },
            "The purchase could not be saved.");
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
            "The purchase could not be deleted.");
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
            "The purchase could not be posted.");
    }

    [HttpPost("{id:long}/cancel")]
    public Task<IActionResult> Cancel(long id, [FromBody] CancelUsedBikePurchaseDto? dto)
    {
        return Change(
            "Cancel",
            async (userId, userName) =>
            {
                await _repository.CancelAsync(id, dto?.Reason, userId, userName);

                return NoContent();
            },
            "The purchase could not be cancelled.");
    }
}
