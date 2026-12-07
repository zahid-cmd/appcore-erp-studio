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
// Lifting - Spare Parts (Procurement > Purchase Analysis; owner 2026-12-08).
// Hand-written, NO Code Sync. The actions : LiftingControllerBase
//   setup, list, analysis, one lifting, add, change, delete
//   (see LiftingControllerBase)
//===============================================================

[ApiController]

[Route("api/procurement/purchase-analysis/lifting-sp")]

public class LiftingSPController
    : LiftingControllerBase
{
    protected override string PageRoute => "/procurement/%/lifting-sp";

    protected override string PageType => "SP";

    protected override string PageName => "Lifting - Spare Parts";

    public LiftingSPController(
        ILiftingRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<LiftingSPController> logger)
        : base(repository, effectiveAccess, logger)
    {
    }
}
