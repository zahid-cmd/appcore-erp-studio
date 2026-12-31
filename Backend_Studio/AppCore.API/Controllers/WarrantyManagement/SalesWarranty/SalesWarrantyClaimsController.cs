//===============================================================
// Namespaces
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
// Warranty Management > Sales Warranty > Sales Warranty Claims
// (hand-written page, owner 2026-12-30 : NEVER run Code Sync)
//
//   api/warranty-management/service-warranty/service-warranty-claims
//       GET ''   lookups   bikes?find=   parts?brandId=
//       GET coverage?brandId=&serviceVehicleId=&saleDate=&claimDate=
//       GET next-no?branchId=&date=
//       GET {publicId}
//       POST ''                  a new claim (Pending)
//       PUT  {publicId}          a Pending claim changed
//       PUT  {publicId}/approve  the manufacturer confirmed
//       PUT  {publicId}/reject   the manufacturer refused
//       PUT  {publicId}/cancel
//
// Errors : { message } with 400 / 403 / 404 / 409 / 500
//===============================================================

[ApiController]
[Route("api/warranty-management/service-warranty/service-warranty-claims")]
public class SalesWarrantyClaimsController
    : WarrantyClaimsControllerBase
{
    public SalesWarrantyClaimsController(ISalesWarrantyClaimsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<SalesWarrantyClaimsController> logger)
        : base(repository, history, effectiveAccess, logger)
    {
    }

    protected override string Kind => WarrantyClaimKinds.Service;

    protected override string PageRoute => "/warranty-management/%/service-warranty";

    protected override string PageName => "Service Warranty";
}


//===============================================================
// Warranty Management > Warranty Control > Sales Warranty : the
// claims for a bike of the showroom stock, found defective at PDI
// or at delivery (owner 2026-12-31). The same claim, the same
// steps; the bike comes from the stock of the Sales Center.
//
//   api/warranty-management/sales-warranty/sales-warranty-claims
//       the same calls as the Service Warranty claims above;
//       bikes?find=&branchId=  the bikes in stock, and the
//                              invoiced ones not delivered yet
//===============================================================

[ApiController]
[Route("api/warranty-management/sales-warranty/sales-warranty-claims")]
public class SalesStockWarrantyClaimsController
    : WarrantyClaimsControllerBase
{
    public SalesStockWarrantyClaimsController(ISalesWarrantyClaimsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger<SalesStockWarrantyClaimsController> logger)
        : base(repository, history, effectiveAccess, logger)
    {
    }

    protected override string Kind => WarrantyClaimKinds.Sales;

    protected override string PageRoute => "/warranty-management/%/sales-warranty";

    protected override string PageName => "Sales Warranty";
}


// The calls of the two claim pages (Service / Sales)
public abstract class WarrantyClaimsControllerBase
    : WsControllerBase
{
    private readonly ISalesWarrantyClaimsRepository _repository;

    protected WarrantyClaimsControllerBase(ISalesWarrantyClaimsRepository repository, IActivityHistoryRepository history, IEffectiveAccessRepository effectiveAccess, ILogger logger)
        : base(history, effectiveAccess, logger)
    {
        _repository = repository;
    }

    // Service / Sales
    protected abstract string Kind { get; }

    [HttpGet]
    public Task<IActionResult> GetAll() =>
        Run(async () => Ok(await _repository.GetAllAsync(Kind)), "Warranty claims could not be loaded.");

    [HttpGet("lookups")]
    public Task<IActionResult> GetLookups([FromQuery] long branchId = 0) =>
        Run(async () => Ok(await _repository.GetLookupsAsync(branchId, Kind)), "The claim lists could not be loaded.");

    [HttpGet("bikes")]
    public Task<IActionResult> FindBikes([FromQuery] string? find, [FromQuery] long branchId = 0) =>
        Run(async () => Ok(await _repository.FindBikesAsync(find, Kind, branchId)), "The bikes could not be searched.");

    // Sales Warranty : the Stock Bike Shelf (nothing for Service Warranty)
    [HttpGet("shelf")]
    public Task<IActionResult> GetShelf([FromQuery] long branchId = 0) =>
        Run(async () => Ok(Kind == WarrantyClaimKinds.Sales ? await _repository.GetStockShelfAsync(branchId) : new List<SalesWarrantyShelfBikeDto>()), "The stock bikes could not be loaded.");

    [HttpGet("parts")]
    public Task<IActionResult> GetParts([FromQuery] long brandId) =>
        Run(async () => Ok(await _repository.GetPartsAsync(brandId)), "The parts could not be loaded.");

    [HttpGet("coverage")]
    public Task<IActionResult> GetCoverage([FromQuery] long brandId, [FromQuery] long? serviceVehicleId, [FromQuery] string? saleDate, [FromQuery] string? claimDate) =>
        Run(async () => Ok(await _repository.GetCoverageAsync(brandId, serviceVehicleId, saleDate, claimDate)), "The warranty could not be checked.");

    [HttpGet("next-no")]
    public Task<IActionResult> GetNextNo([FromQuery] long branchId, [FromQuery] string? date) =>
        Run(async () => Ok(new { ClaimNo = await _repository.PeekNoAsync(branchId, date, Kind) }), "The claim number could not be read.");

    // The history of the page (every claim : made, changed, mailed,
    // approved, rejected, settled, cancelled, deleted, restored)
    [HttpGet("history")]
    public Task<IActionResult> GetHistory() => History("SalesWarrantyClaims");

    [HttpGet("{publicId:guid}")]
    public Task<IActionResult> Get(Guid publicId) =>
        Run(async () => Ok(await _repository.GetAsync(publicId)), "The warranty claim could not be loaded.");

    // The pictures of the defective parts (read on their own : they are heavy)
    [HttpGet("{publicId:guid}/images")]
    public Task<IActionResult> GetImages(Guid publicId) =>
        Run(async () => Ok(await _repository.GetImagesAsync(publicId)), "The pictures could not be loaded.");

    [HttpPost]
    public Task<IActionResult> Create([FromBody] SaveSalesWarrantyClaimDto? dto) =>
        Save("Add", userId => _repository.SaveAsync(null, dto ?? new SaveSalesWarrantyClaimDto(), userId, Kind), "The warranty claim could not be saved.");

    [HttpPut("{publicId:guid}")]
    public Task<IActionResult> Update(Guid publicId, [FromBody] SaveSalesWarrantyClaimDto? dto) =>
        Save("Update", userId => _repository.SaveAsync(publicId, dto ?? new SaveSalesWarrantyClaimDto(), userId, Kind), "The warranty claim could not be saved.");

    [HttpPut("{publicId:guid}/approve")]
    public Task<IActionResult> Approve(Guid publicId, [FromBody] DecideSalesWarrantyClaimDto? dto) =>
        Save("Approve", userId => _repository.DecideAsync(publicId, true, dto ?? new DecideSalesWarrantyClaimDto(), userId), "The warranty claim could not be approved.");

    [HttpPut("{publicId:guid}/reject")]
    public Task<IActionResult> Reject(Guid publicId, [FromBody] DecideSalesWarrantyClaimDto? dto) =>
        Save("Approve", userId => _repository.DecideAsync(publicId, false, dto ?? new DecideSalesWarrantyClaimDto(), userId), "The warranty claim could not be rejected.");

    // Mailed to the manufacturer
    [HttpPut("{publicId:guid}/email")]
    public Task<IActionResult> Email(Guid publicId, [FromBody] StepSalesWarrantyClaimDto? dto) =>
        Save("Update", userId => _repository.EmailAsync(publicId, dto ?? new StepSalesWarrantyClaimDto(), userId), "The email could not be recorded.");

    // The claim goes to the warranty job (Processing)
    [HttpPut("{publicId:guid}/settle")]
    public Task<IActionResult> Settle(Guid publicId, [FromBody] StepSalesWarrantyClaimDto? dto) =>
        Save("Approve", userId => _repository.SettleAsync(publicId, dto ?? new StepSalesWarrantyClaimDto(), userId), "The claim could not be sent for settlement.");

    [HttpPut("{publicId:guid}/cancel")]
    public Task<IActionResult> Cancel(Guid publicId) =>
        Save("Cancel", userId => _repository.CancelAsync(publicId, userId), "The warranty claim could not be cancelled.");

    [HttpDelete("{publicId:guid}")]
    public Task<IActionResult> Delete(Guid publicId) =>
        Change("Delete", userId => _repository.DeleteAsync(publicId, userId), "The warranty claim could not be deleted.");

    [HttpPut("restore")]
    public Task<IActionResult> Restore()
    {
        long userId = UserId;

        return Guarded(
            new[] { "Restore" },
            async () =>
            {
                string? no = await _repository.RestoreAsync(userId, Kind);

                return no == null
                    ? Fail(StatusCodes.Status404NotFound, "There is no deleted warranty claim to restore.")
                    : Ok(new { Code = no, message = $"{no} restored." });
            },
            "The warranty claim could not be restored.",
            Conflict409);
    }
}
