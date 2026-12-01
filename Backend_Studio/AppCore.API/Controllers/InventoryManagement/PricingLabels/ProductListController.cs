//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.InventoryManagement.PricingLabels;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.InventoryManagement.PricingLabels;


//===============================================================
// Product List (read only; owner 2026-12-01) : the product
// catalogue of one type for print / Excel
//
//   GET ?type=MB|SP|AC            every product of the type with
//                                 its category, brand, unit,
//                                 status and current MRP
//   GET ?type=&print=true         the same for the Print Viewer
//                                 (needs "Print")
//
// The same read as the Price List, but the stock and the cost
// never leave the server here (a catalogue may be handed out).
//
// 400 : input or rule broken ; 403 : no permission
//===============================================================

[ApiController]

[Route("api/settings/product-settings/product-list")]

public class ProductListController
    : ControllerBase
{
    // Settings > Product Settings > Product List
    private const string PageRoute =
        "/settings/%/product-list";

    private readonly IProductPricingRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<ProductListController> _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();

    public ProductListController(
        IProductPricingRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<ProductListController> logger)
    {
        _repository = repository;

        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }


    //===========================================================
    // Permission : null when allowed, else the 403 answer
    //===========================================================

    private async Task<IActionResult?> DenyAsync
    (
        string activity
    )
    {
        bool allowed =
            await _effectiveAccess.HasActivityAsync(
                UserId,
                PageRoute,
                activity);

        return allowed
            ? null
            : StatusCode(
                StatusCodes.Status403Forbidden,
                $"You do not have the \"{activity}\" permission on Product List.");
    }


    //===========================================================
    // Run an action with the standard error answers
    //===========================================================

    private async Task<IActionResult> Run
    (
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        try
        {
            return await action();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "{Failure}", failure);

            return StatusCode(
                StatusCodes.Status500InternalServerError,
                failure);
        }
    }

    private async Task<IActionResult> Guarded
    (
        string activity,
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        IActionResult? denied =
            await DenyAsync(activity);

        return denied ?? await Run(action, failure);
    }


    //===========================================================
    // Read (plain read : no activity, like the Product Ledgers;
    // the print copy needs "Print")
    //===========================================================

    [HttpGet]
    public Task<IActionResult> Get(
        [FromQuery] string? type,
        [FromQuery] bool print = false)
    {
        Func<Task<IActionResult>> action =
            async () =>
            {
                PriceListDto list =
                    await _repository.GetPriceListAsync(type ?? string.Empty);

                // A catalogue : no stock, no cost, no markup basis
                list.ProfitOnSale = false;

                list.SalesVatRules = new();

                foreach (PriceListRowDto row in list.Rows)
                {
                    row.InStock = 0m;

                    row.AvgCost = 0m;

                    row.LastCost = 0m;

                    row.MrpSourceNo = string.Empty;

                    row.BatchCount = 0;

                    row.UnpricedBatches = 0;
                }

                return Ok(list);
            };

        const string failure =
            "Failed to load the product list.";

        return print
            ? Guarded("Print", action, failure)
            : Run(action, failure);
    }
}
