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
// Service Operations > Service Cafe > Cafe Stock (hand-written,
// owner 2026-12-20 : NEVER run Code Sync; page made by
// ServiceCafe_Stock.sql). Read only : what the service center (the
// working branch of the user) holds, from the stock batches.
//
//   api/service-operations/service-cafe/stock
//       GET ''                 every stock item with its quantity
//       GET {cafeItemId}       the batches of one item, oldest first
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/service-operations/service-cafe/stock")]
public class CafeStockController
    : WsControllerBase
{
    private readonly ICafePurchasesRepository _repository;

    public CafeStockController(ICafePurchasesRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<CafeStockController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/service-operations/%/cafe-stock";

    protected override string PageName => "Cafe Stock";

    private long BranchId => this.CurrentBranchId() ?? 0;

    [HttpGet]
    public Task<IActionResult> Get() =>
        Run(async () => Ok(await _repository.GetStockAsync(BranchId)), "The cafe stock could not be loaded.");

    [HttpGet("{cafeItemId:long}")]
    public Task<IActionResult> GetBatches(long cafeItemId) =>
        Run(async () => Ok(await _repository.GetStockBatchesAsync(BranchId, cafeItemId)), "The batches could not be loaded.");
}
