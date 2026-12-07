//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Procurement.PurchaseAnalysis;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Procurement.PurchaseAnalysis;


//===============================================================
// Lifting - Motor Bikes (Procurement > Purchase Analysis; owner 2026-12-08).
// Hand-written, NO Code Sync. The actions : LiftingControllerBase
//   setup, list, analysis, one lifting, add, change, delete
//   (see LiftingControllerBase)
//===============================================================

[ApiController]

[Route("api/procurement/purchase-analysis/lifting-mb")]

public class LiftingMBController
    : LiftingControllerBase
{
    protected override string PageRoute => "/procurement/%/lifting-mb";

    protected override string PageType => "MB";

    protected override string PageName => "Lifting - Motor Bikes";

    public LiftingMBController(
        ILiftingRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<LiftingMBController> logger)
        : base(repository, effectiveAccess, logger)
    {
    }
}
