//===============================================================
// Imports
//===============================================================

using Microsoft.AspNetCore.Mvc;
using AppCore.Api.Controllers.ServiceOperations;
using AppCore.Application.Common.ActivityHistory.Interfaces;
using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.WarrantyManagement.SalesWarranty;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.WarrantyManagement.SalesWarranty;


//===============================================================
// Warranty Dashboard (hand-written, owner 2027-01-01; NEVER run
// Code Sync). Read only.
//
//       GET ?from=&to=     the whole dashboard
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/warranty-management/warranty-control/warranty-dashboard")]
public class WarrantyDashboardController
    : WsControllerBase
{
    private readonly IWarrantyDashboardRepository _repository;

    public WarrantyDashboardController(IWarrantyDashboardRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<WarrantyDashboardController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/warranty-management/%/warranty-dashboard";

    protected override string PageName => "Warranty Dashboard";

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to) =>
        Run(async () => Ok(await _repository.GetAsync(from, to)), "The warranty dashboard could not be loaded.");
}
