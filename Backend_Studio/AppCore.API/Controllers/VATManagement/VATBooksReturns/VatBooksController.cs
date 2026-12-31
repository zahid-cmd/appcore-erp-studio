//===============================================================
// Imports
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;
using AppCore.Application.VATManagement.VATBooksReturns.VatBooks;
using AppCore.Api.Extensions;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.VATManagement.VATBooksReturns;

//===============================================================
// VAT books (VAT Management > VAT Books & Returns; owner
// 2027-01-01). Hand-written, read only, NO Code Sync.
//
//   GET api/vat-management/vat-books-returns/purchase-book
//         ?from= &to= &type= &branchId= &opening= &text=
//   GET api/vat-management/vat-books-returns/sales-book
//         ?from= &to= &type= &branchId= &text=
//   GET api/vat-management/vat-books-returns/purchase-sales-book
//         ?from= &to= &type= &branchId= &text=
//   GET api/vat-management/vat-books-returns/vat-returns
//         ?from= &to= &branchId=
//
// "View" on the page; CanPrint tells the page about "Print".
// 400 : input ; 403 : no permission ; 500 : anything else
//===============================================================

[ApiController]
[Route("api/vat-management/vat-books-returns")]
public class VatBooksController
    : ControllerBase
{
    private readonly IVatBooksRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<VatBooksController> _logger;

    public VatBooksController(IVatBooksRepository repository, IEffectiveAccessRepository effectiveAccess, ILogger<VatBooksController> logger)
    {
        _repository = repository;
        _effectiveAccess = effectiveAccess;
        _logger = logger;
    }

    [HttpGet("purchase-book")]
    public Task<IActionResult> PurchaseBook(
        [FromQuery] string? from = null,
        [FromQuery] string? to = null,
        [FromQuery] string? type = null,
        [FromQuery] long? branchId = null,
        [FromQuery] bool opening = true,
        [FromQuery] string? text = null) =>
        Report(
            "/vat-management/%/purchase-book",
            "Purchase Book",
            () => _repository.GetPurchaseBookAsync(from, to, type, branchId, opening, text, this.CurrentBranchId() ?? 0));

    [HttpGet("vat-returns")]
    public Task<IActionResult> VatReturn(
        [FromQuery] string? from = null,
        [FromQuery] string? to = null,
        [FromQuery] long? branchId = null) =>
        Report(
            "/vat-management/%/vat-returns",
            "VAT Returns",
            () => _repository.GetVatReturnAsync(from, to, branchId, this.CurrentBranchId() ?? 0));

    [HttpGet("purchase-sales-book")]
    public Task<IActionResult> PurchaseSalesBook(
        [FromQuery] string? from = null,
        [FromQuery] string? to = null,
        [FromQuery] string? type = null,
        [FromQuery] long? branchId = null,
        [FromQuery] string? text = null) =>
        Report(
            "/vat-management/%/purchase-sales-book",
            "Purchase & Sale Book",
            () => _repository.GetPurchaseSalesBookAsync(from, to, type, branchId, text, this.CurrentBranchId() ?? 0));

    [HttpGet("sales-book")]
    public Task<IActionResult> SalesBook(
        [FromQuery] string? from = null,
        [FromQuery] string? to = null,
        [FromQuery] string? type = null,
        [FromQuery] long? branchId = null,
        [FromQuery] string? text = null) =>
        Report(
            "/vat-management/%/sales-book",
            "Sales Book",
            () => _repository.GetSalesBookAsync(from, to, type, branchId, text, this.CurrentBranchId() ?? 0));

    private async Task<IActionResult> Report(string pageRoute, string pageName, Func<Task<VatBookReportDto>> load)
    {
        long userId = this.CurrentUserId();

        if (!await _effectiveAccess.HasActivityAsync(userId, pageRoute, "View"))
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new { message = $"You do not have the \"View\" permission on {pageName}." });
        }

        try
        {
            VatBookReportDto report = await load();

            report.CanPrint = await _effectiveAccess.HasActivityAsync(userId, pageRoute, "Print");

            return Ok(report);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "{Page} could not be loaded.", pageName);

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                new { message = $"{pageName} could not be loaded. {ex.GetBaseException().Message}" });
        }
    }
}
