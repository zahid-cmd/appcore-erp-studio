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

namespace AppCore.Api.Controllers.RegistrationManagement.RegistrationControl;

//===============================================================
// Registration Management Dashboard (the module's own dashboard,
// opened by a click on the module; owner 2027-01-01). It took the
// place of the menu page Registration Dashboard. Hand-written,
// NEVER run Code Sync. Read only.
//
//       GET ?from=&to=     the whole dashboard
//
// It is not a menu page, so it has no page action of its own :
// a user who can View any page of Registration Management may
// see it.
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/registration-management/dashboard")]
public class RegistrationModuleDashboardController
    : WsControllerBase
{
    private readonly IRegistrationModuleDashboardRepository _repository;

    public RegistrationModuleDashboardController(IRegistrationModuleDashboardRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<RegistrationModuleDashboardController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    // any page of the module
    protected override string PageRoute => "/registration-management/%";

    protected override string PageName => "Registration Management";

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to) =>
        Guarded(
            new[] { "View" },
            async () => Ok(await _repository.GetAsync(from, to, this.CurrentBranchId() ?? 0, this.CurrentUserId())),
            "The registration dashboard could not be loaded.");
}
