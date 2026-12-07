//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Common.ActivityHistory.Interfaces;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Application.Procurement.SparePartsLubricantPurchase;

using AppCore.Api.Controllers.Procurement.Shared;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Procurement.SparePartsLubricantPurchase;


//===============================================================
// Purchase Returns - SP (hand-written page, NO Code Sync;
// owner 2026-12-07). The endpoints are PurchaseReturnControllerBase;
// the engine is the Purchases - SP repository
// (PurchaseRepositoryBase.Returns.cs).
//===============================================================

[ApiController]

[Route("api/procurement/spare-parts-lubricant-purchase/purchase-returns-sp")]

public class PurchaseReturnsSpController
    : PurchaseReturnControllerBase
{
    public PurchaseReturnsSpController(
        IPurchasesSpRepository repository,
        IActivityHistoryRepository activityHistoryRepository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<PurchaseReturnsSpController> logger)
        : base(
            repository,
            activityHistoryRepository,
            effectiveAccess,
            logger)
    {
    }


    protected override string PageType =>
        "SP";

    protected override string PageRoute =>
        "/procurement/%/purchase-returns-sp";
}
