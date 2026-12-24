//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations;


//===============================================================
// Service Cafe > Purchase - Cafe (owner 2026-12-20)
//===============================================================

public class CafePurchaseLineDto
{
    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }

    public decimal Amount { get; set; }
}


public class CafePurchaseDto
{
    public long CafePurchaseId { get; set; }

    public Guid PublicId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string PurchaseDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string SupplierInvoiceNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    // VAT Bill : VAT inside the unit costs
    public bool IsVatBill { get; set; }

    public decimal VatRate { get; set; }

    public decimal VatAmount { get; set; }

    public string Status { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public int LineCount { get; set; }

    public List<CafePurchaseLineDto> Lines { get; set; } = new();
}


public class CafePurchaseSupplierDto
{
    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;
}


public class CafePurchaseItemDto
{
    public long CafeItemId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    // for the filters of the product shelf
    public long CafeCategoryId { get; set; }

    public string CategoryName { get; set; } = string.Empty;

    public long CafeSubCategoryId { get; set; }

    public string SubCategoryName { get; set; } = string.Empty;

    // what the service center holds now
    public decimal StockQuantity { get; set; }
}


// What the form needs : the General suppliers, the stock items and
// the service center of the user
public class CafePurchaseSetupDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // why the page cannot be used here ('' : it can)
    public string Block { get; set; } = string.Empty;

    // Workshop Configuration : Cafe Purchase Cost In Fraction
    public bool AllowCostFraction { get; set; }

    // Purchase VAT : Service Cafe, in force today (0 : no VAT Bill
    // can be made)
    public decimal VatRate { get; set; }

    public List<CafePurchaseSupplierDto> Suppliers { get; set; } = new();

    public List<CafePurchaseItemDto> Items { get; set; } = new();
}


public class CafePurchaseCancelDto
{
    public string Reason { get; set; } = string.Empty;
}


// Cafe Stock (read only) : one stock item in the service center
public class CafeStockRowDto
{
    public long CafeItemId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string CategoryName { get; set; } = string.Empty;

    public string SubCategoryName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public bool IsOneDayValidity { get; set; }

    public bool IsWelcomeDrink { get; set; }

    public bool IsActive { get; set; }

    // what the service center holds now, in its open batches
    public decimal StockQuantity { get; set; }

    // all that came in and went out, over every batch
    public decimal QuantityIn { get; set; }

    public decimal QuantityOut { get; set; }

    public decimal StockValue { get; set; }

    public int BatchCount { get; set; }

    public decimal SalePrice { get; set; }
}

// One batch of an item : oldest first (the order stock goes out)
public class CafeStockBatchDto
{
    public string BatchNo { get; set; } = string.Empty;

    public string SourceType { get; set; } = string.Empty;

    public string SourceNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string ReceivedDate { get; set; } = string.Empty;

    public decimal QuantityIn { get; set; }

    public decimal QuantityOut { get; set; }

    public decimal Balance { get; set; }

    public decimal UnitCost { get; set; }

    public decimal Value { get; set; }
}

public class CafeStockDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // why the page cannot be used on this branch ('' : it can)
    public string Block { get; set; } = string.Empty;

    public List<CafeStockRowDto> Items { get; set; } = new();
}

public interface ICafePurchasesRepository
{
    // Cafe Stock : every stock item of the cafe with what the
    // service center holds; the batches of one item, oldest first
    Task<CafeStockDto> GetStockAsync(long branchId);

    Task<List<CafeStockBatchDto>> GetStockBatchesAsync(long branchId, long cafeItemId);

    // from / to : yyyy-MM-dd; a search ignores the range
    Task<List<CafePurchaseDto>> GetListAsync(long branchId, string? from, string? to, string? search);

    Task<CafePurchaseSetupDto> GetSetupAsync(long branchId);

    Task<string> PeekNoAsync(long branchId, string? date);

    Task<CafePurchaseDto> GetAsync(Guid publicId);

    Task<CafePurchaseDto> SaveAsync(Guid? publicId, CafePurchaseDto dto, long userId, long branchId);

    Task DeleteAsync(Guid publicId, long userId);

    Task PostAsync(Guid publicId, long userId);

    Task CancelAsync(Guid publicId, string? reason, long userId);
}
