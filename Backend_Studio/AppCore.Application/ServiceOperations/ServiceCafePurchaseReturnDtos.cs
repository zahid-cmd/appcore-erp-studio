//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations;


//===============================================================
// Service Cafe > Purchase Return - Cafe (owner 2026-12-22)
//===============================================================

public class CafePurchaseReturnLineDto
{
    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }

    public decimal Amount { get; set; }
}

public class CafePurchaseReturnDto
{
    public long CafePurchaseReturnId { get; set; }

    public Guid PublicId { get; set; }

    public string ReturnNo { get; set; } = string.Empty;

    public string ReturnDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long CafePurchaseId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public int LineCount { get; set; }

    public List<CafePurchaseReturnLineDto> Lines { get; set; } = new();
}

// An item of a purchase, with what can still go back
public class CafePurchaseReturnItemDto
{
    public long CafeItemId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public decimal PurchasedQuantity { get; set; }

    // Already gone back (this page and Day End - Cafe)
    public decimal ReturnedQuantity { get; set; }

    // Still in stock from this purchase : the most that can go back
    public decimal StockQuantity { get; set; }

    public decimal UnitCost { get; set; }
}

// A posted purchase that still holds stock
public class CafePurchaseReturnSourceDto
{
    public long CafePurchaseId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public string PurchaseDate { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string SupplierInvoiceNo { get; set; } = string.Empty;

    public List<CafePurchaseReturnItemDto> Items { get; set; } = new();
}

public class CafePurchaseReturnSetupDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // Why nothing can be posted (not a service center)
    public string Block { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;

    public List<CafePurchaseReturnSourceDto> Purchases { get; set; } = new();
}

public class CafePurchaseReturnCancelDto
{
    public string Reason { get; set; } = string.Empty;
}

public interface ICafePurchaseReturnRepository
{
    Task<List<CafePurchaseReturnDto>> GetListAsync(long branchId, string? from, string? to, string? search);

    Task<CafePurchaseReturnSetupDto> GetSetupAsync(long branchId);

    Task<string> PeekNoAsync(long branchId);

    Task<CafePurchaseReturnDto> GetAsync(Guid publicId);

    Task<CafePurchaseReturnDto> SaveAsync(CafePurchaseReturnDto dto, long userId, long branchId);

    Task CancelAsync(Guid publicId, string? reason, long userId);
}
