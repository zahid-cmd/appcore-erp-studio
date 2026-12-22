//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.ServiceOperations;
using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe > Purchase Return - Cafe
// (hand-written, owner 2026-12-22 : NEVER run Code Sync; tables and
// page made by ServiceCafe_PurchaseReturns.sql). The service center
// is the working branch of the user.
//
//   api/service-operations/service-cafe/purchase-returns
//       GET ''?from=&to=&search=   the list of the service center
//       GET setup                  the purchases that still hold stock
//       GET next-no                the number a new return gets
//       GET history
//       GET {publicId}
//       POST ''                    saves and posts at once
//       POST {publicId}/cancel
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-cafe/purchase-returns")]
public class CafePurchaseReturnsController
    : WsControllerBase
{
    private readonly ICafePurchaseReturnRepository _repository;

    public CafePurchaseReturnsController(ICafePurchaseReturnRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<CafePurchaseReturnsController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/purchase-return-cafe";

    protected override string PageName => "Purchase Return - Cafe";

    private long BranchId => this.CurrentBranchId() ?? 0;

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? search) =>
        Run(async () => Ok(await _repository.GetListAsync(BranchId, from, to, search)), "The purchase returns could not be loaded.");

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup() =>
        Run(async () => Ok(await _repository.GetSetupAsync(BranchId)), "The purchase return form could not be loaded.");

    [HttpGet("next-no")]
    public Task<IActionResult> NextNo() =>
        Run(async () => Ok(new { ReturnNo = await _repository.PeekNoAsync(BranchId) }), "The next number could not be worked out.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("Purchase Return - Cafe");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> GetOne(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The purchase return could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] CafePurchaseReturnDto? dto)
    {
        long branchId = BranchId;

        return Save("Add", userId => _repository.SaveAsync(dto ?? new CafePurchaseReturnDto(), userId, branchId), "The purchase return could not be posted.");
    }

    [HttpPost("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CafePurchaseReturnCancelDto? dto) =>
        Change("Cancel", userId => _repository.CancelAsync(publicId, dto?.Reason, userId), "The purchase return could not be cancelled.");
}
