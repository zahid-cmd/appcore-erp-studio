//===============================================================
// Imports
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Api.Controllers.ServiceOperations;
using AppCore.Api.Extensions;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Common.ModuleDashboard;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.ResaleExchangeShop;

//===============================================================
// Resale & Exchange Dashboard (the module's own dashboard, opened
// by a click on the module; owner 2027-01-01). Hand-written,
// NEVER run Code Sync. Read only.
//
//       GET ?from=&to=     the whole dashboard
//
// It is not a menu page, so it has no page action of its own :
// a user who can View any page of Resale & Exchange may see it.
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/resale-exchange-shop/dashboard")]
public class ResaleDashboardController
    : WsControllerBase
{
    private readonly IResaleDashboardRepository _repository;

    public ResaleDashboardController(IResaleDashboardRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<ResaleDashboardController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    // any page of the module
    protected override string PageRoute => "/resale-exchange-shop/%";

    protected override string PageName => "Resale & Exchange";

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to) =>
        Guarded(
            new[] { "View" },
            async () => Ok(await _repository.GetAsync(from, to, this.CurrentBranchId() ?? 0)),
            "The resale dashboard could not be loaded.");
}
