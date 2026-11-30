//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.ResaleExchangeShop.UsedBikes;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ResaleExchangeShop.UsedBikeStock;


//===============================================================
// Used Bikes Controller (hand-written page, no Code Sync; owner
// 2026-11-26) : Resale & Exchange Shop > Used Bike Stock
//
//   GET    ''                 { Bikes, Accounts }
//   GET    history/{id}       one bike's history
//   PUT    {id}               { ResalePrice }
//   GET    {id}/costs         the bike's make-ready costs
//   POST   {id}/costs         { Amount, Note } (posted at once)
//   PUT    costs/{costId}     { Amount, Note } (reversed, posted again)
//   DELETE costs/{costId}     a wrong entry (journal reversed)
//
// Every change needs the "Update" activity of the page.
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/resale-exchange-shop/used-bike-stock/used-bikes")]
public class UsedBikesController
    : ControllerBase
{
    // Owner 2026-11-28 : two pages read these bikes. Inventory -
    // Used Bikes is view only; the costs and the price are changed
    // on Pricing & Costing - Used Bikes, so a change needs the
    // "Update" activity of THAT page.
    private const string PageRoute =
        "/resale-exchange-shop/%/used-bike-pricing";

    private readonly IUsedBikesRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<UsedBikesController> _logger;

    private long UserId => this.CurrentUserId();

    // The working branch (core business rule : the pages work in a
    // branch that runs Resale & Exchange, on its own bikes)
    private long BranchId => this.CurrentBranchId() ?? 0;

    private string UserName => this.CurrentUserName();

    public UsedBikesController(
        IUsedBikesRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<UsedBikesController> logger)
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
            // Usually a table is missing : run UsedBikes_Engine.sql
            // and UsedBikeSales_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(
                StatusCodes.Status500InternalServerError,
                $"{failure} {ex.GetBaseException().Message}");
        }
    }

    // A change : needs the "Update" activity of the page
    private async Task<IActionResult> Change
    (
        Func<long, string, Task> action,
        string failure
    )
    {
        long userId = UserId;

        string userName = UserName;

        bool allowed =
            await _effectiveAccess.HasActivityAsync(
                userId,
                PageRoute,
                "Update");

        if (!allowed)
        {
            return Fail(
                StatusCodes.Status403Forbidden,
                "You do not have the \"Update\" permission on Pricing & Costing - Used Bikes.");
        }

        return await Run(
            async () =>
            {
                await action(userId, userName);

                return NoContent();
            },
            failure);
    }

    [HttpGet]
    public Task<IActionResult> GetPage([FromQuery] bool all = false, [FromQuery] bool everyBranch = false)
    {
        // everyBranch : Used Bikes On Hand (view only, module off)
        return Run(
            async () => Ok(await _repository.GetPageAsync(BranchId, all, everyBranch)),
            "The used bikes could not be loaded.");
    }

    [HttpGet("history/{id:long}")]
    public Task<IActionResult> GetHistory(long id)
    {
        return Run(
            async () => Ok(await _activityHistoryRepository.GetHistoryAsync(UsedBikeHistory.Module, UsedBikeHistory.Entity, id)),
            "The history could not be loaded.");
    }

    [HttpPut("{id:long}")]
    public Task<IActionResult> Save(long id, [FromBody] SaveUsedBikeDto? dto)
    {
        return Change(
            (userId, userName) => _repository.SaveAsync(id, dto ?? new SaveUsedBikeDto(), userId, userName, BranchId),
            "The resale price could not be saved.");
    }

    [HttpGet("{id:long}/costs")]
    public Task<IActionResult> GetCosts(long id)
    {
        return Run(
            async () => Ok(await _repository.GetCostsAsync(id)),
            "The make-ready costs could not be loaded.");
    }

    [HttpPost("{id:long}/costs")]
    public Task<IActionResult> AddCost(long id, [FromBody] AddUsedBikeCostDto? dto)
    {
        return Change(
            (userId, userName) => _repository.AddCostAsync(id, dto ?? new AddUsedBikeCostDto(), userId, userName, BranchId),
            "The make-ready cost could not be saved.");
    }

    [HttpPut("costs/{costId:long}")]
    public Task<IActionResult> UpdateCost(long costId, [FromBody] AddUsedBikeCostDto? dto)
    {
        return Change(
            (userId, userName) => _repository.UpdateCostAsync(costId, dto ?? new AddUsedBikeCostDto(), userId, userName, BranchId),
            "The make-ready cost could not be changed.");
    }

    [HttpDelete("costs/{costId:long}")]
    public Task<IActionResult> RemoveCost(long costId)
    {
        return Change(
            (userId, userName) => _repository.RemoveCostAsync(costId, userId, userName, BranchId),
            "The make-ready cost could not be removed.");
    }
}
