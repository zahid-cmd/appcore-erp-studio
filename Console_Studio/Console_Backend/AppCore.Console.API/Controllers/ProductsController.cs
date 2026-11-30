//===============================================================
// Products (industries) : api/products
//===============================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

using AppCore.Console.API.Data;

namespace AppCore.Console.API.Controllers;


[ApiController]
[Authorize]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly ControlDbContext _db;

    public ProductsController(ControlDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> List()
    {
        var tenants =
            await _db.Tenants
                .GroupBy(x => x.ProductId)
                .Select(g => new { ProductId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.ProductId, x => x.Count);

        var modules =
            await _db.ProductModules
                .GroupBy(x => x.ProductId)
                .Select(g => new { ProductId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.ProductId, x => x.Count);

        var products =
            await _db.Products
                .OrderBy(x => x.DisplayOrder)
                .ToListAsync();

        return Ok(products.Select(x => new
        {
            x.PublicId,
            x.ProductCode,
            x.ProductName,
            x.Industry,
            x.Description,
            x.Status,
            Tenants = tenants.GetValueOrDefault(x.ProductId),
            Modules = modules.GetValueOrDefault(x.ProductId)
        }));
    }

    //===========================================================
    // The packages of a product, side by side (2026-11-28) :
    // api/products/{code}/packages. Read only (set by
    // 17_Packages_Basic_Modules.sql). Level per package : Full,
    // Basic or '' (not in it).
    //===========================================================

    [HttpGet("{productCode}/packages")]
    public async Task<IActionResult> Packages(string productCode)
    {
        Product? product = await _db.Products.AsNoTracking().FirstOrDefaultAsync(x => x.ProductCode == productCode);

        if (product is null)
        {
            return NotFound();
        }

        var packages = await _db.ProductPackages.AsNoTracking()
            .Where(x => x.ProductId == product.ProductId)
            .OrderBy(x => x.DisplayOrder)
            .ToListAsync();

        var modules = await _db.ProductModules.AsNoTracking()
            .Where(x => x.ProductId == product.ProductId)
            .OrderBy(x => x.DisplayOrder).ThenBy(x => x.ModuleName)
            .ToListAsync();

        List<long> ids = packages.Select(x => x.ProductPackageId).ToList();

        var links = await _db.ProductPackageModules.AsNoTracking()
            .Where(x => ids.Contains(x.ProductPackageId))
            .ToListAsync();

        return Ok(new
        {
            product.ProductCode,
            product.ProductName,
            Packages = packages.Select(p => new { p.PackageCode, p.PackageName, p.Description, p.MaxUsers, p.MaxBranches }),
            Modules = modules.Select(m => new
            {
                m.ModuleCode,
                m.ModuleName,
                m.IsCore,
                m.HasBasic,
                m.NeverOff,
                Levels = packages.ToDictionary(
                    p => p.PackageCode,
                    p => links.FirstOrDefault(l => l.ProductPackageId == p.ProductPackageId && l.ProductModuleId == m.ProductModuleId)?.Level ?? string.Empty)
            })
        });
    }
}
