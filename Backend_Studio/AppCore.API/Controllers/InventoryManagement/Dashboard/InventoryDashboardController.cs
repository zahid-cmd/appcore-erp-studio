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

namespace AppCore.Api.Controllers.InventoryManagement.Dashboard;

//===============================================================
// Inventory Management Dashboard (the module's own dashboard,
// opened by a click on the module; owner 2027-01-01).
// Hand-written, NEVER run Code Sync. Read only.
//
//       GET ?from=&to=     the whole dashboard
//
// It is not a menu page, so it has no page action of its own :
// a user who can View any page of Inventory Management may see
// it. The stock value of a product type is given only to a user
// who has View Cost on that type's Inventory Status page.
//
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/inventory-management/dashboard")]
public class InventoryDashboardController
    : WsControllerBase
{
    private const string ViewCost = "View Cost";

    private readonly IInventoryDashboardRepository _repository;

    private readonly IEffectiveAccessRepository _access;

    public InventoryDashboardController(IInventoryDashboardRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<InventoryDashboardController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
        _access = effectiveAccess;
    }

    // any page of the module
    protected override string PageRoute => "/inventory-management/%";

    protected override string PageName => "Inventory Management";

    [HttpGet]
    public Task<IActionResult> Get([FromQuery] string? from, [FromQuery] string? to) =>
        Guarded(
            new[] { "View" },
            async () =>
            {
                long userId = this.CurrentUserId();

                // the same routes the three stock pages ask with
                bool mb = await _access.HasActivityAsync(userId, "/inventory-management/%/motor-bike-stock", ViewCost);

                bool sp = await _access.HasActivityAsync(userId, "/inventory-management/%/spare-parts-lubricants-stock", ViewCost);

                bool ac = await _access.HasActivityAsync(userId, "/inventory-management/%/accessories-stock", ViewCost);

                return Ok(await _repository.GetAsync(from, to, this.CurrentBranchId() ?? 0, mb, sp, ac));
            },
            "The inventory dashboard could not be loaded.");
}
