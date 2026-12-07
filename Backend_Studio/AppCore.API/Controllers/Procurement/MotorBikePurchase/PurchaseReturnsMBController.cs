//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Application.Procurement.MotorBikePurchase;

using AppCore.Api.Controllers.Procurement.Shared;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Procurement.MotorBikePurchase;


//===============================================================
// Purchase Returns - MB (hand-written page, NO Code Sync;
// owner 2026-12-07). The endpoints are PurchaseReturnControllerBase;
// the engine is the Purchases - MB repository
// (PurchaseRepositoryBase.Returns.cs).
//===============================================================

[ApiController]

[Route("api/procurement/motor-bike-purchase/purchase-returns-mb")]

public class PurchaseReturnsMbController
    : PurchaseReturnControllerBase
{
    public PurchaseReturnsMbController(
        IPurchasesMbRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<PurchaseReturnsMbController> logger)
        : base(
            repository,
            activityHistoryRepository,
            effectiveAccess,
            logger)
    {
    }


    protected override string PageType =>
        "MB";

    protected override string PageRoute =>
        "/procurement/%/purchase-returns-mb";
}
