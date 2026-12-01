//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;

using AppCore.Application.InventoryManagement.StockMovement;

using AppCore.Application.Platform.EffectiveAccess.Interfaces;

using AppCore.Api.Extensions;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.InventoryManagement.StockMovement;


//===============================================================
// Product Transfer
//
//   GET ?type=MB|SP|AC          documents (type '' = all; deleted
//                               drafts included)
//   GET defaults?type=          next no, warehouses, brands, login
//                               branch
//   GET stock?type=&warehouseId=
//                               products on hand in a warehouse
//                               (batches FIFO, MB bikes)
//   GET places?type=&warehouseId=&productIds=1,2,3
//                               saved places + racks / free shelves
//   GET {id}
//   POST                        save draft → new id    (Add)
//   PUT {id}                    change draft           (Update)
//   DELETE {id}                 delete draft           (Delete)
//   PUT {id}/restore            restore a deleted draft (Restore)
//   POST {id}/post              same branch → Completed,
//                               other branch → In Transit (Post)
//   POST {id}/receive           { ReceiveDate } (Receive; the To
//                               branch only)
//   POST {id}/cancel            { Reason }             (Cancel)
//   GET history / GET {id}/history
//
// Errors : { message } with 400 (input or rule broken), 403 (no
// permission / not the receiving branch), 404 (not found)
//===============================================================

[ApiController]

[Route("api/inventory-management/stock-movement/product-transfer")]

public class ProductTransferController
    : ControllerBase
{
    // One page per product type (owner 2026-12-01) : each checks
    // its own page's permission. An unknown type = any of them.
    private const string PageRoute =
        "/inventory-management/%/product-transfer-";

    private static string RouteOf(string? type)
    {
        switch ((type ?? string.Empty).Trim().ToUpperInvariant())
        {
            case "MB": return PageRoute + "motor-bikes";
            case "SP": return PageRoute + "spare-parts";
            case "AC": return PageRoute + "accessories";
            default: return PageRoute + "%";
        }
    }

    private static string PageNameOf(string? type)
    {
        switch ((type ?? string.Empty).Trim().ToUpperInvariant())
        {
            case "MB": return "Product Transfer - Motor Bikes";
            case "SP": return "Product Transfer - Spare Parts";
            case "AC": return "Product Transfer - Accessories";
            default: return "Product Transfer";
        }
    }

    private readonly IProductTransferRepository _repository;

    private readonly IEffectiveAccessRepository _effectiveAccess;

    private readonly ILogger<ProductTransferController> _logger;

    // Logged-in user (token)
    private long UserId => this.CurrentUserId();

    // Branch selected at login (0 = none)
    private long BranchId => this.CurrentBranchId() ?? 0;

    public ProductTransferController(
        IProductTransferRepository repository,
        IEffectiveAccessRepository effectiveAccess,
        ILogger<ProductTransferController> logger)
    {
        _repository = repository;

        _effectiveAccess = effectiveAccess;

        _logger = logger;
    }


    //===========================================================
    // Answers : { message }
    //===========================================================

    private ObjectResult Fail
    (
        int statusCode,
        string message
    )
    {
        return StatusCode(
            statusCode,
            new { message });
    }


    //===========================================================
    // Permission : null when allowed, else the 403 answer
    //===========================================================

    private async Task<IActionResult?> DenyAsync
    (
        string activity,
        string? type
    )
    {
        bool allowed =
            await _effectiveAccess.HasActivityAsync(
                UserId,
                RouteOf(type),
                activity);

        return allowed
            ? null
            : Fail(
                StatusCodes.Status403Forbidden,
                $"You do not have the \"{activity}\" permission on {PageNameOf(type)}.");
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
            return Fail(StatusCodes.Status404NotFound, ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Fail(StatusCodes.Status403Forbidden, ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Fail(StatusCodes.Status400BadRequest, ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "{Failure}", failure);

            // The database connection dropped (PostgreSQL restarted, a
            // dead pooled connection) : one plain line, nothing was
            // saved (owner 2026-12-01 : the page showed the whole
            // technical text)
            Exception root =
                ex.GetBaseException();

            if (root is System.Net.Sockets.SocketException
                || root is System.IO.IOException
                || root is TimeoutException)
            {
                return Fail(
                    StatusCodes.Status503ServiceUnavailable,
                    "The server lost its database connection. Nothing was saved. Please try again.");
            }

            // The reason on the page too (the database's own message),
            // so a failure can be fixed without searching the console
            return Fail(
                StatusCodes.Status500InternalServerError,
                $"{failure} {root.Message}");
        }
    }

    private async Task<IActionResult> Guarded
    (
        string activity,
        string? type,
        Func<Task<IActionResult>> action,
        string failure
    )
    {
        // (the permission check reads the database too : inside Run,
        // so its failure gets the same plain answer)
        return await Run(
            async () =>
            {
                IActionResult? denied =
                    await DenyAsync(activity, type);

                return denied ?? await action();
            },
            failure);
    }


    //===========================================================
    // Read
    //===========================================================

    [HttpGet]
    public Task<IActionResult> GetAll(
        [FromQuery] string? type)
    {
        return Run(
            async () => Ok(await _repository.GetAllAsync(type)),
            "Failed to load the product transfers.");
    }

    [HttpGet("paged")]
    public Task<IActionResult> GetPaged(
        [FromQuery] ProductTransferPageRequest request)
    {
        return Run(
            async () => Ok(await _repository.GetPagedAsync(request ?? new ProductTransferPageRequest())),
            "Failed to load the product transfers.");
    }

    [HttpGet("defaults")]
    public Task<IActionResult> GetDefaults(
        [FromQuery] string? type)
    {
        long branchId = BranchId;

        return Run(
            async () => Ok(await _repository.GetDefaultsAsync(type ?? string.Empty, branchId)),
            "Failed to load the product transfer defaults.");
    }

    [HttpGet("stock")]
    public Task<IActionResult> GetStock(
        [FromQuery] string? type,
        [FromQuery] long warehouseId)
    {
        return Run(
            async () => Ok(await _repository.GetStockAsync(type ?? string.Empty, warehouseId)),
            "Failed to load the stock of the warehouse.");
    }

    [HttpGet("places")]
    public Task<IActionResult> GetPlaces(
        [FromQuery] string? type,
        [FromQuery] long warehouseId,
        [FromQuery] string? productIds)
    {
        return Run(
            async () => Ok(await _repository.GetPlacesAsync(type ?? string.Empty, warehouseId, productIds)),
            "Failed to load the racks of the warehouse.");
    }

    [HttpGet("{publicId:guid}")]
    public async Task<IActionResult> GetById(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        long branchId = BranchId;

        return await Run(
            async () =>
            {
                ProductTransferDto? item =
                    await _repository.GetByIdAsync(id, branchId);

                return item == null
                    ? Fail(StatusCodes.Status404NotFound, "Product transfer not found.")
                    : Ok(item);
            },
            "Failed to load the product transfer.");
    }


    //===========================================================
    // Draft : save / change / delete / restore
    //===========================================================

    [HttpPost]
    public Task<IActionResult> Create(
        [FromBody] CreateProductTransferDto? dto)
    {
        long userId = UserId;

        return Guarded(
            "Add",
            dto?.Type,
            async () =>
            {
                long id =
                    await _repository.CreateAsync(dto ?? new CreateProductTransferDto(), userId);

                // The uuid comes back too : save-and-post goes on by uuid
                var saved =
                    await _repository.GetByIdAsync(id, BranchId);

                return Ok(new { Id = id, PublicId = saved?.PublicId });
            },
            "Failed to save the product transfer.");
    }

    [HttpPut("{publicId:guid}")]
    public async Task<IActionResult> Update(
        Guid publicId,
        [FromBody] UpdateProductTransferDto? dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Product transfer not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        return await Guarded(
            "Update",
            await _repository.GetPageTypeAsync(id),
            async () =>
            {
                await _repository.UpdateAsync(id, dto ?? new UpdateProductTransferDto(), userId);

                return NoContent();
            },
            "Failed to save the product transfer.");
    }

    [HttpDelete("{publicId:guid}")]
    public async Task<IActionResult> Delete(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound();
        }

        long id =
            foundId.Value;

        long userId = UserId;

        return await Guarded(
            "Delete",
            await _repository.GetPageTypeAsync(id),
            async () =>
            {
                await _repository.DeleteAsync(id, userId);

                return NoContent();
            },
            "Failed to delete the product transfer.");
    }

    [HttpPut("{publicId:guid}/restore")]
    public async Task<IActionResult> Restore(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Product transfer not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        return await Guarded(
            "Restore",
            await _repository.GetPageTypeAsync(id),
            async () =>
            {
                await _repository.RestoreAsync(id, userId);

                return NoContent();
            },
            "Failed to restore the product transfer.");
    }


    //===========================================================
    // Post (Send) / Receive / Cancel
    //===========================================================

    [HttpPost("{publicId:guid}/post")]
    public async Task<IActionResult> Post(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Product transfer not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        return await Guarded(
            "Post",
            await _repository.GetPageTypeAsync(id),
            async () =>
            {
                string status =
                    await _repository.PostAsync(id, userId);

                return Ok(new { Status = status });
            },
            "Failed to post the product transfer.");
    }

    [HttpPost("{publicId:guid}/receive")]
    public async Task<IActionResult> Receive(
        Guid publicId,
        [FromBody] ReceiveProductTransferDto? dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Product transfer not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        long branchId = BranchId;

        return await Guarded(
            "Receive",
            await _repository.GetPageTypeAsync(id),
            async () =>
            {
                await _repository.ReceiveAsync(id, dto ?? new ReceiveProductTransferDto(), branchId, userId);

                return NoContent();
            },
            "Failed to receive the product transfer.");
    }

    [HttpPost("{publicId:guid}/cancel")]
    public async Task<IActionResult> Cancel(
        Guid publicId,
        [FromBody] CancelProductTransferDto? dto)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Product transfer not found.");
        }

        long id =
            foundId.Value;

        long userId = UserId;

        return await Guarded(
            "Cancel",
            await _repository.GetPageTypeAsync(id),
            async () =>
            {
                await _repository.CancelAsync(id, dto ?? new CancelProductTransferDto(), userId);

                return NoContent();
            },
            "Failed to cancel the product transfer.");
    }


    //===========================================================
    // History
    //===========================================================

    [HttpGet("history")]
    public Task<IActionResult> GetHistory(
        [FromQuery] string? type)
    {
        return Run(
            async () => Ok(await _repository.GetHistoryAsync(type)),
            "Failed to load the product transfer history.");
    }

    [HttpGet("{publicId:guid}/history")]
    public async Task<IActionResult> GetEntityHistory(
        Guid publicId)
    {
        long? foundId =
            await _repository.GetIdByPublicIdAsync(publicId);

        if (foundId == null)
        {
            return NotFound("Product transfer not found.");
        }

        long id =
            foundId.Value;

        return await Run(
            async () => Ok(await _repository.GetEntityHistoryAsync(id)),
            "Failed to load the product transfer history.");
    }
}
