//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe : item categories, item sub
// categories and cafe items (hand-written, owner 2026-12-19; NEVER
// run Code Sync).
//===============================================================

public class CafeCategoryDto
{
    public long CafeCategoryId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string InventoryGroupCode { get; set; } = string.Empty;

    public string CogsGroupCode { get; set; } = string.Empty;

    public string SalesGroupCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    // read only
    public int SubCategoryCount { get; set; }
}


public class CafeSubCategoryDto
{
    public long CafeSubCategoryId { get; set; }

    public Guid PublicId { get; set; }

    public long CafeCategoryId { get; set; }

    public string CategoryCode { get; set; } = string.Empty;

    public string CategoryName { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string InventorySubGroupCode { get; set; } = string.Empty;

    public string CogsSubGroupCode { get; set; } = string.Empty;

    public string SalesSubGroupCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    // read only
    public int ItemCount { get; set; }
}


public class CafeItemDto
{
    public long CafeItemId { get; set; }

    public Guid PublicId { get; set; }

    public long CafeCategoryId { get; set; }

    public long CafeSubCategoryId { get; set; }

    public string CategoryName { get; set; } = string.Empty;

    public string SubCategoryName { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    // The price (VAT inside)
    public decimal SalePrice { get; set; }

    public decimal VatPercent { get; set; }

    public bool IsStockItem { get; set; } = true;

    public bool IsWelcomeDrink { get; set; }

    public bool IsOneDayValidity { get; set; }

    public string InventoryLedgerCode { get; set; } = string.Empty;

    public string CogsLedgerCode { get; set; } = string.Empty;

    public string SalesLedgerCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}


public class CafeItemsSetupDto
{
    public List<CafeItemDto> Items { get; set; } = new();

    public List<CafeCategoryDto> Categories { get; set; } = new();

    public List<CafeSubCategoryDto> SubCategories { get; set; } = new();
}


// Price Setup tab : the new sale price of one item
public class CafeItemPriceDto
{
    public Guid PublicId { get; set; }

    public decimal SalePrice { get; set; }
}


public class CafeNextCodeDto
{
    public string Code { get; set; } = string.Empty;
}


public interface ICafeItemsRepository
{
    // The page : the three lists
    Task<CafeItemsSetupDto> GetSetupAsync();

    // The code a new record will get. kind : category | sub-category
    // (parent : the category) | item (parent : the sub category)
    Task<CafeNextCodeDto> NextCodeAsync(string kind, Guid? parentPublicId);

    Task<CafeCategoryDto> SaveCategoryAsync(Guid? publicId, CafeCategoryDto dto, long userId);

    Task DeleteCategoryAsync(Guid publicId, long userId);

    Task<CafeSubCategoryDto> SaveSubCategoryAsync(Guid? publicId, CafeSubCategoryDto dto, long userId);

    Task DeleteSubCategoryAsync(Guid publicId, long userId);

    Task<CafeItemDto> SaveAsync(Guid? publicId, CafeItemDto dto, long userId);

    Task DeleteAsync(Guid publicId, long userId);

    // Price Setup tab : the changed sale prices; returns how many
    // items changed
    Task<int> SavePricesAsync(List<CafeItemPriceDto> prices, long userId);
}
