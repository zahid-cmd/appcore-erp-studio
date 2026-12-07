//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Application.Procurement.Shared;

using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Procurement.Shared;


//===============================================================
// Purchase Returns - MB / SP / AC : shared endpoints (hand-written
// pages, NO Code Sync; owner 2026-12-07). One return = one posted
// purchase; the engine is the Purchase repository of the type
// (PurchaseRepositoryBase.Returns.cs).
//
//   GET    switches                      Post On Approval, login
//                                         branch, today
//   GET    purchases?search=             posted purchases of the
//                                         login branch to return from
//   GET    purchases/{purchasePublicId}  one purchase, what is left
//          ?except={returnPublicId}
//   GET    ''?from=&to=&search=          the returns of the branch
//   GET    {publicId}                    one return
//   GET    history/{id}                  its history
//   POST   ''                            new return        (Add)
//   PUT    {publicId}                    change a draft    (Update)
//   PUT    {publicId}/approve            Draft -> Approved (Approve)
//   PUT    {publicId}/return             Approved -> Draft (Return)
//   PUT    {publicId}/post               Approved -> Posted (Post)
//   PUT    {publicId}/cancel             with a reason     (Cancel)
//   DELETE {publicId}                    delete a draft    (Delete)
//===============================================================

public abstract class PurchaseReturnControllerBase
    : ControllerBase
{
    private readonly IPurchaseRepository _repository;

    private readonly IActivityHistoryRepository _activityHistoryRepository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger _logger;

    private long UserId => this.CurrentUserId();

    // The login branch (0 = none picked : nothing is listed, a save is refused)
    private long BranchId => this.CurrentBranchId() ?? 0;


    protected PurchaseReturnControllerBase(
        IPurchaseRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger logger)
    {
        _repository = repository;

        _activityHistoryRepository = activityHistoryRepository;

        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }


    // MB / SP / AC
    protected abstract string PageType { get; }

    // The return page (permissions) : "/procurement/%/purchase-returns-sp"
    protected abstract string PageRoute { get; }


    private ObjectResult Fail(int statusCode, string message) =>
        StatusCode(statusCode, new { message });


    private async Task<IActionResult?> DenyAsync(string activity)
    {
        return await _effectiveAccess.HasActivityAsync(UserId, PageRoute, activity)
            ? null
            : Fail(StatusCodes.Status403Forbidden, $"You do not have the \"{activity}\" permission on Purchase Returns - {PageType}.");
    }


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
            // Usually the tables are missing : run PurchaseReturns_Engine.sql
            _logger.LogError(ex, "{Failure}", failure);

            return Fail(StatusCodes.Status500InternalServerError, $"{failure} {ex.GetBaseException().Message}");
        }
    }


    private async Task<IActionResult> Act
    (
        string activity,
        Func<long, Task<IActionResult>> action,
        string failure
    )
    {
        IActionResult? denied = await DenyAsync(activity);

        if (denied != null)
        {
            return denied;
        }

        long userId = UserId;

        return await Run(() => action(userId), failure);
    }


    //===========================================================
    // Reads
    //===========================================================

    [HttpGet("switches")]
    public Task<IActionResult> GetSwitches()
    {
        return Run(
            async () => Ok(await _repository.GetReturnSwitchesAsync(BranchId)),
            "The return settings could not be loaded.");
    }


    [HttpGet("purchases")]
    public Task<IActionResult> FindPurchases([FromQuery] string? search)
    {
        return Run(
            async () => Ok(await _repository.FindReturnPurchasesAsync(search, BranchId)),
            "The purchases could not be loaded.");
    }


    [HttpGet("purchases/{purchasePublicId:guid}")]
    public Task<IActionResult> GetPurchase(Guid purchasePublicId, [FromQuery] Guid? except)
    {
        return Run(
            async () => Ok(await _repository.GetReturnPurchaseAsync(purchasePublicId, except)),
            "The purchase could not be loaded.");
    }


    [HttpGet]
    public Task<IActionResult> GetAll([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? search)
    {
        return Run(
            async () => Ok(await _repository.GetReturnsAsync(BranchId, from, to, search)),
            "The returns could not be loaded.");
    }


    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId)
    {
        return Run(
            async () =>
            {
                PurchaseReturnDto? row = await _repository.GetReturnAsync(publicId);

                return row == null
                    ? Fail(StatusCodes.Status404NotFound, "Purchase return not found.")
                    : Ok(row);
            },
            "The return could not be loaded.");
    }


    [HttpGet("history/{id:long}")]
    public Task<IActionResult> GetHistory(long id)
    {
        return Run(
            async () => Ok(await _activityHistoryRepository.GetHistoryAsync("Procurement", $"PurchaseReturn{PageType}", id)),
            "The return history could not be loaded.");
    }


    //===========================================================
    // Changes
    //===========================================================

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SavePurchaseReturnDto? dto)
    {
        long branchId = BranchId;

        return Act(
            "Add",
            async userId => Ok(await _repository.CreateReturnAsync(dto ?? new SavePurchaseReturnDto(), branchId, userId)),
            "The return could not be saved.");
    }


    [HttpPut("{publicId:guid}")]
    public Task<IActionResult> Update(Guid publicId, [FromBody] SavePurchaseReturnDto? dto)
    {
        return Act(
            "Update",
            async userId => Ok(await _repository.UpdateReturnAsync(publicId, dto ?? new SavePurchaseReturnDto(), userId)),
            "The return could not be saved.");
    }


    [HttpPut("{publicId:guid}/approve")]
    public Task<IActionResult> Approve(Guid publicId)
    {
        return Act(
            "Approve",
            async userId => Ok(await _repository.ApproveReturnAsync(publicId, userId)),
            "The return could not be approved.");
    }


    [HttpPut("{publicId:guid}/return")]
    public Task<IActionResult> ReturnToDraft(Guid publicId)
    {
        return Act(
            "Return",
            async userId =>
            {
                await _repository.ReturnToDraftReturnAsync(publicId, userId);

                return NoContent();
            },
            "The return could not be sent back to draft.");
    }


    [HttpPut("{publicId:guid}/post")]
    public Task<IActionResult> Post(Guid publicId)
    {
        return Act(
            "Post",
            async userId => Ok(await _repository.PostReturnAsync(publicId, userId)),
            "The return could not be posted.");
    }


    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CancelPurchaseReturnDto? dto)
    {
        return Act(
            "Cancel",
            async userId =>
            {
                await _repository.CancelReturnAsync(publicId, dto ?? new CancelPurchaseReturnDto(), userId);

                return NoContent();
            },
            "The return could not be cancelled.");
    }


    [HttpDelete("{publicId:guid}")]
    public Task<IActionResult> Delete(Guid publicId)
    {
        return Act(
            "Delete",
            async userId =>
            {
                await _repository.DeleteReturnAsync(publicId, userId);

                return NoContent();
            },
            "The return could not be deleted.");
    }
}
