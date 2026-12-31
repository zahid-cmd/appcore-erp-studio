//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Api.Controllers.ServiceOperations;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.WarrantyManagement.SalesWarranty;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.WarrantyManagement.SalesWarranty;


//===============================================================
// Warranty Management > Warranty Control > Warranty Settlement
// (hand-written page, owner 2026-12-30 : NEVER run Code Sync)
//
//   api/warranty-management/warranty-control/warranty-settlement
//       GET ''            the claims sent for settlement
//       GET defective     the defective parts (custody / sent / destroyed)
//       GET history
//       GET {publicId}
//       PUT {publicId}/parts/{partId}/{step}
//             receive / fit / issue / undo-issue / refill / work /
//             take / reset
//             (dispatch / destroy : Warranty Stock, 2026-12-31)
//       PUT {publicId}/deliver
//       DELETE {publicId}     back to Approved (nothing recorded)
//       PUT restore
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/warranty-management/warranty-control/warranty-settlement")]
public class WarrantySettlementsController
    : WsControllerBase
{
    private readonly IWarrantySettlementsRepository _repository;

    public WarrantySettlementsController(IWarrantySettlementsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<WarrantySettlementsController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/warranty-management/%/warranty-settlement";

    protected override string PageName => "Warranty Settlement";

    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetAllAsync()), "The settlements could not be loaded.");

    [HttpGet("defective")]
    public Task<IActionResult> GetDefective() =>
        Run(async () => Ok(await _repository.GetDefectivePartsAsync()), "The defective parts could not be loaded.");

    // One history for the claim and its settlement
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("SalesWarrantyClaims");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The settlement could not be loaded.");

    // Sales Warranty : the stock bikes a part can be taken from
    [HttpGet("{publicId:guid}/donors")]
    public Task<IActionResult> GetDonors(Guid publicId) =>
        Run(async () => Ok(await _repository.GetDonorBikesAsync(publicId)), "The stock bikes could not be loaded.");

    [HttpPut("{publicId:guid}/parts/{partId:long}/{step}")]
    public Task<IActionResult> Step(Guid publicId, long partId, string step, [FromBody] WarrantySettlementStepDto? dto) =>
        Save("Update", userId => _repository.StepAsync(publicId, partId, step, dto ?? new WarrantySettlementStepDto(), userId), "The step could not be saved.");

    [HttpPut("{publicId:guid}/deliver")]
    public Task<IActionResult> Deliver(Guid publicId, [FromBody] WarrantySettlementStepDto? dto) =>
        Save("Approve", userId => _repository.DeliverAsync(publicId, dto ?? new WarrantySettlementStepDto(), userId), "The delivery could not be saved.");

    [HttpDelete("{publicId:guid}")]
    public Task<IActionResult> Delete(Guid publicId) =>
        Change("Delete", userId => _repository.RemoveAsync(publicId, userId), "The settlement could not be deleted.");

    [HttpPut("restore")]
    public Task<IActionResult> Restore()
    {
        long userId = UserId;

        return Guarded(
            new[] { "Restore" },
            async () =>
            {
                string? no = await _repository.RestoreAsync(userId);

                return no == null
                    ? Fail(StatusCodes.Status404NotFound, "There is no deleted settlement to restore.")
                    : Ok(new { Code = no, message = $"{no} restored." });
            },
            "The settlement could not be restored.",
            Conflict409);
    }
}
