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
// Service Operations > Service Cafe > Cafe Sale (hand-written,
// owner 2026-12-22 : NEVER run Code Sync; tables and page made by
// ServiceCafe_Sales.sql). The service center is the working branch
// of the user.
//
//   api/service-operations/service-cafe/sales
//       GET ''?from=&to=&search=   the list of the service center
//       GET setup                  items with price and stock,
//                                  customers, max discount %
//       GET next-no                the number a new sale gets
//       GET history
//       GET {publicId}
//       POST ''                    saves and posts at once
//       POST walk-in               a new walk-in customer
//       POST {publicId}/cancel
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-cafe/sales")]
public class CafeSalesController
    : WsControllerBase
{
    private readonly ICafeSalesRepository _repository;

    public CafeSalesController(ICafeSalesRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<CafeSalesController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/cafe-sale";

    protected override string PageName => "Cafe Sale";

    private long BranchId => this.CurrentBranchId() ?? 0;

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? search) =>
        Run(async () => Ok(await _repository.GetListAsync(BranchId, from, to, search)), "The cafe sales could not be loaded.");

    [HttpGet("setup")]
    public Task<IActionResult> GetSetup() =>
        Run(async () => Ok(await _repository.GetSetupAsync(BranchId)), "The sale form could not be loaded.");

    [HttpGet("next-no")]
    public Task<IActionResult> NextNo() =>
        Run(async () => Ok(new { SaleNo = await _repository.PeekNoAsync(BranchId) }), "The next number could not be worked out.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("Cafe Sale");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> GetOne(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The cafe sale could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] CafeSaleDto? dto)
    {
        long branchId = BranchId;

        return Save("Add", userId => _repository.SaveAsync(dto ?? new CafeSaleDto(), userId, branchId), "The cafe sale could not be saved.");
    }

    // a new walk-in customer (name + phone), as on the SP / AC sales
    [HttpPost("walk-in")]
    public Task<IActionResult> CreateWalkIn([FromBody] CafeSaleWalkInDto? dto) =>
        Save("Add", userId => _repository.CreateWalkInAsync(dto ?? new CafeSaleWalkInDto(), userId), "The walk-in customer could not be added.");

    [HttpPost("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId, [FromBody] CafeSaleCancelDto? dto) =>
        Change("Cancel", userId => _repository.CancelAsync(publicId, dto?.Reason, userId), "The cafe sale could not be cancelled.");
}
