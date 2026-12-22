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
// Service Operations > Service Cafe > Purchase - Cafe (hand-written,
// owner 2026-12-20 : NEVER run Code Sync; tables and page made by
// ServiceCafe_Purchases.sql). The service center is the working
// branch of the user.
//
//   api/service-operations/service-cafe/purchases
//       GET ''?from=&to=&search=   the list of the service center
//       GET setup                  suppliers (General), stock items
//       GET next-no?date=          the number a new purchase gets
//       GET history
//       GET {publicId}
//       POST ''                    PUT / DELETE {publicId}   (draft)
//       POST {publicId}/post       POST {publicId}/cancel
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-cafe/purchases")]
public class CafePurchasesController
    : WsControllerBase
{
    private readonly ICafePurchasesRepository _repository;

    public CafePurchasesController(ICafePurchasesRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<CafePurchasesController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/purchase-cafe";

    protected override string PageName => "Purchase - Cafe";

    private long BranchId => this.CurrentBranchId() ?? 0;

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? search) =>
        Run(async () => Ok(await _repository.GetListAsync(BranchId, from, to, search)), "The cafe purchases could not be loaded.");

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup() =>
        Run(async () => Ok(await _repository.GetSetupAsync(BranchId)), "The purchase form could not be loaded.");

    [HttpGet("next-no")]
    public Task<IActionResult> NextNo([FromQuery] string? date) =>
        Run(async () => Ok(new { PurchaseNo = await _repository.PeekNoAsync(BranchId, date) }), "The next number could not be worked out.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("Cafe Purchase");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> GetOne(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The cafe purchase could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] CafePurchaseDto? dto)
    {
        long branchId = BranchId;

        return Save("Add", userId => _repository.SaveAsync(null, dto ?? new CafePurchaseDto(), userId, branchId), "The cafe purchase could not be saved.");
    }

    [HttpPut("{publicId:guid}")]
    public Task<IActionResult> Update(Guid publicId, [FromBody] CafePurchaseDto? dto)
    {
        long branchId = BranchId;

        return Save("Update", userId => _repository.SaveAsync(publicId, dto ?? new CafePurchaseDto(), userId, branchId), "The cafe purchase could not be updated.");
    }

    [HttpDelete("{publicId:guid}")]
    public Task<IActionResult> Delete(Guid publicId) =>
        Change("Delete", userId => _repository.DeleteAsync(publicId, userId), "The cafe purchase could not be deleted.");

    [HttpPost("{publicId:guid}/post")]
    public Task<IActionResult> Post(Guid publicId) =>
        Change("Post", userId => _repository.PostAsync(publicId, userId), "The cafe purchase could not be posted.");

    [HttpPost("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CafePurchaseCancelDto? dto) =>
        Change("Cancel", userId => _repository.CancelAsync(publicId, dto?.Reason, userId), "The cafe purchase could not be cancelled.");
}
