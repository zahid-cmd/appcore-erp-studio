//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe > Cafe Sale (hand-written,
// owner 2026-12-22; NEVER run Code Sync)
//===============================================================

public class CafeSaleLineDto
{
    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public bool IsStockItem { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public decimal Amount { get; set; }
}

public class CafeSaleDto
{
    public long CafeSaleId { get; set; }

    public Guid PublicId { get; set; }

    public string SaleNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string SaleDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // null : a walk-in customer
    public long? CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public decimal GrossAmount { get; set; }

    public decimal DiscountPercent { get; set; }

    public decimal DiscountAmount { get; set; }

    public decimal NetAmount { get; set; }

    // VAT inside the net amount; 0 : none
    public decimal VatRate { get; set; }

    public decimal VatAmount { get; set; }

    // true : VAT inside the prices; false : added on top
    public bool VatIncluded { get; set; } = true;

    public string PaymentText { get; set; } = string.Empty;

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public int LineCount { get; set; }

    public List<CafeSaleLineDto> Lines { get; set; } = new();

    // New sale only : the payment rows (the Payment Desk), as on a
    // Receipt Voucher. Their total must equal the net amount.
    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();
}

public class CafeSaleItemDto
{
    public long CafeItemId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public long CafeCategoryId { get; set; }

    public string CategoryName { get; set; } = string.Empty;

    public long CafeSubCategoryId { get; set; }

    public string SubCategoryName { get; set; } = string.Empty;

    public bool IsStockItem { get; set; }

    public decimal SalePrice { get; set; }

    // what the service center holds now (stock items)
    public decimal StockQuantity { get; set; }
}

public class CafeSaleCustomerDto
{
    public bool IsWalkIn { get; set; }

    public long CustomerId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;
}

public class CafeSaleSetupDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // why the page cannot be used on this branch ('' : it can)
    public string Block { get; set; } = string.Empty;

    // yyyy-MM-dd : the business date a sale gets
    public string Today { get; set; } = string.Empty;

    // Workshop Configuration : Cafe Sale Max Discount %
    public decimal MaxDiscountPercent { get; set; }

    // Sales VAT : Service Cafe, in force today (0 : no VAT). It is
    // inside the sale price or on top of it (VatIncluded).
    public decimal VatRate { get; set; }

    // VAT Included in MRP : Service Cafe, in force today
    public bool VatIncluded { get; set; } = true;

    public List<CafeSaleItemDto> Items { get; set; } = new();

    public List<CafeSaleCustomerDto> Customers { get; set; } = new();
}

// A new walk-in customer, added on the sale form
public class CafeSaleWalkInDto
{
    public string Name { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;
}

public class CafeSaleCancelDto
{
    public string Reason { get; set; } = string.Empty;
}

public interface ICafeSalesRepository
{
    // from / to : yyyy-MM-dd; a search ignores the range
    Task<List<CafeSaleDto>> GetListAsync(long branchId, string? from, string? to, string? search);

    Task<CafeSaleSetupDto> GetSetupAsync(long branchId);

    Task<string> PeekNoAsync(long branchId);

    Task<CafeSaleDto> GetAsync(Guid publicId);

    // Saves and posts at once
    Task<CafeSaleDto> SaveAsync(CafeSaleDto dto, long userId, long branchId);

    Task<CafeSaleCustomerDto> CreateWalkInAsync(CafeSaleWalkInDto dto, long userId);


    Task CancelAsync(Guid publicId, string? reason, long userId);
}
