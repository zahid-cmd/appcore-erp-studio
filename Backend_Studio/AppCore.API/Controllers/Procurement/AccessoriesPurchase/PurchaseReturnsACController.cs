//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Application.Procurement.AccessoriesPurchase;

using AppCore.Api.Controllers.Procurement.Shared;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Procurement.AccessoriesPurchase;


//===============================================================
// Purchase Returns - AC (hand-written page, NO Code Sync;
// owner 2026-12-07). The endpoints are PurchaseReturnControllerBase;
// the engine is the Purchases - AC repository
// (PurchaseRepositoryBase.Returns.cs).
//===============================================================

[ApiController]

[Route("api/procurement/accessories-purchase/purchase-returns-ac")]

public class PurchaseReturnsAcController
    : PurchaseReturnControllerBase
{
    public PurchaseReturnsAcController(
        IPurchasesAcRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<PurchaseReturnsAcController> logger)
        : base(
            repository,
            activityHistoryRepository,
            effectiveAccess,
            logger)
    {
    }


    protected override string PageType =>
        "AC";

    protected override string PageRoute =>
        "/procurement/%/purchase-returns-ac";
}
