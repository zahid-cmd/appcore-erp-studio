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
// Manufacturer Claims (hand-written, owner 2027-01-01; NEVER run
// Code Sync). A read only statement per brand.
//
//       GET ?from=&to=&find=             one row per brand
//       GET {brandId}?from=&to=&find=    the brand and its claims
//       GET history                      the lines of the claims
//
// The rows are made on Sales Warranty, Service Warranty and
// Warranty Settlement : no Add, no Delete, no Restore.
// Errors : { message } with 400 / 403 / 404 / 500
//===============================================================

[ApiController]
[Route("api/warranty-management/warranty-control/manufacturer-claims")]
public class ManufacturerClaimsController
    : WsControllerBase
{
    private readonly IManufacturerClaimsRepository _repository;

    public ManufacturerClaimsController(IManufacturerClaimsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<ManufacturerClaimsController> logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    protected override string PageRoute => "/warranty-management/%/manufacturer-claims";

    protected override string PageName => "Manufacturer Claims";

    [HttpGet]
    public Task<IActionResult> GetBrands([FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? find) =>
        Run(async () => Ok(await _repository.GetBrandsAsync(from, to, find)), "The manufacturer claims could not be loaded.");

    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("SalesWarrantyClaims");

    [HttpGet("{brandId:long}")]
    public Task<IActionResult> GetStatement(long brandId, [FromQuery] string? from, [FromQuery] string? to, [FromQuery] string? find) =>
        Run(async () => Ok(await _repository.GetStatementAsync(brandId, from, to, find)), "The statement could not be loaded.");
}
