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
// Warranty Management > Warranty Control > Warranty Stock
// (hand-written page, owner 2026-12-31 : NEVER run Code Sync)
//
// The two stocks of the warranty work, by quantity only (no value,
// no journal) :
//   Received Parts In Hand   parts of the manufacturer received,
//                            not on the bike yet
//   Defective Parts          taken off the bikes : in custody, then
//                            returned to the manufacturer or destroyed
//
//   api/warranty-management/warranty-control/warranty-stock
//       GET received
//       GET transit     approved by the manufacturer, not received
//       GET register    ?from&to&find : every part with its status,
//                       by the approval date of its claim (a search
//                       text looks in the whole data)
//       GET defective
//       GET today
//       GET history
//       PUT dispose     { kind : dispatch / destroy, partIds, date,
//                         reference, note }      needs Approve
//
// The rows are made on Warranty Settlement : no Delete, no Restore.
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/warranty-management/warranty-control/warranty-stock")]
public class WarrantyStockController
    : WsControllerBase
{
    private readonly IWarrantySettlementsRepository _repository;

    public WarrantyStockController(IWarrantySettlementsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<WarrantyStockController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/warranty-management/%/warranty-stock";

    protected override string PageName => "Warranty Stock";

    [HttpGet("received")]
    public Task<IActionResult> GetReceived() =>
        Run(async () => Ok(await _repository.GetReceivedPartsAsync()), "The received parts could not be loaded.");

    [HttpGet("transit")]
    public Task<IActionResult> GetTransit() =>
        Run(async () => Ok(await _repository.GetTransitPartsAsync()), "The parts in transit could not be loaded.");

    [HttpGet("register")]
    public Task<IActionResult> GetRegister([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? find) =>
        Run(async () => Ok(await _repository.GetRegisterPartsAsync(from, to, find)), "The parts register could not be loaded.");

    [HttpGet("defective")]
    public Task<IActionResult> GetDefective() =>
        Run(async () => Ok(await _repository.GetDefectivePartsAsync()), "The defective parts could not be loaded.");

    // Bikes With Part Missing (owner 2026-12-31)
    [HttpGet("missing")]
    public Task<IActionResult> GetMissing() =>
        Run(async () => Ok(await _repository.GetMissingPartsAsync()), "The bikes with a part missing could not be loaded.");

    [HttpGet("missing/{claimId:guid}/donors")]
    public Task<IActionResult> GetMissingDonors(Guid claimId, [FromQuery] long except = 0) =>
        Run(async () => Ok(await _repository.GetDonorBikesAsync(claimId, except)), "The stock bikes could not be loaded.");

    [HttpPut("missing/{partId:long}/move")]
    public Task<IActionResult> MoveMissing(long partId, [FromBody] WarrantyMissingMoveDto? dto) =>
        Save("Approve", userId => _repository.MoveMissingAsync(partId, dto ?? new WarrantyMissingMoveDto(), userId), "The part could not be moved.");

    [HttpGet("today")]
    public Task<IActionResult> GetToday() =>
        Run(async () => Ok(new { today = await _repository.TodayAsync() }), "The date could not be loaded.");

    // One history for the claim, its settlement and its parts
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("SalesWarrantyClaims");

    [HttpPut("dispose")]
    public Task<IActionResult> DisposeParts([FromBody] WarrantyStockDisposeDto? dto) =>
        Save("Approve", userId => _repository.DisposeAsync(dto ?? new WarrantyStockDisposeDto(), userId), "The defective parts could not be saved.");
}
