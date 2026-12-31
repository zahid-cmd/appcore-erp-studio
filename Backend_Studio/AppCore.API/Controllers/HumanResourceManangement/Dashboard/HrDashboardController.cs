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

namespace AppCore.Api.Controllers.HumanResourceManangement.Dashboard;

//===============================================================
// Human Resource Management Dashboard (the module's own
// dashboard, opened by a click on the module; owner 2027-01-01).
// Hand-written, NEVER run Code Sync. Read only.
//
//       GET ?from=&to=     the whole dashboard
//
// It is not a menu page, so it has no page action of its own :
// a user who can View any page of Human Resource Management may
// see it. The payroll and advance amounts are given only to a
// user who can View Salary Sheets (owner 2027-01-01).
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/human-resource-manangement/dashboard")]
public class HrDashboardController
    : WsControllerBase
{
    private readonly IHrDashboardRepository _repository;

    private readonly IEffectiveAccessRepository _access;

    public HrDashboardController(IHrDashboardRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<HrDashboardController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
        _access = effectiveAccess;
    }

    // any page of the module
    protected override string PageRoute => "/human-resource-manangement/%";

    protected override string PageName => "Human Resource Management";

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to) =>
        Guarded(
            new[] { "View" },
            async () =>
            {
                bool pay =
                    await _access.HasActivityAsync(this.CurrentUserId(), "/human-resource-manangement/%/salary-sheets", "View");

                return Ok(await _repository.GetAsync(from, to, this.CurrentBranchId() ?? 0, pay));
            },
            "The human resource dashboard could not be loaded.");
}
