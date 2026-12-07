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
// Lifting - Accessories (Procurement > Purchase Analysis; owner 2026-12-08).
// Hand-written, NO Code Sync. The actions : LiftingControllerBase
//   setup, list, analysis, one lifting, add, change, delete
//   (see LiftingControllerBase)
//===============================================================

[ApiController]

[Route("api/procurement/purchase-analysis/lifting-ac")]

public class LiftingACController
    : LiftingControllerBase
{
    protected override string PageRoute => "/procurement/%/lifting-ac";

    protected override string PageType => "AC";

    protected override string PageName => "Lifting - Accessories";

    public LiftingACController(
        ILiftingRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<LiftingACController> logger)
        : base(repository, effectiveAccess, logger)
    {
    }
}
