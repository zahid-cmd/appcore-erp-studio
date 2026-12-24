//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe > Cafe Sale (hand-written,
// owner 2026-12-22; NEVER run Code Sync; tables made by
// ServiceCafe_Sales.sql)
//
// The counter sale of the cafe : posted at once (no draft), paid in
// full through a Receipt Voucher. Stock items go out of the stock
// batches of the service center, oldest first; CafeSaleBatches
// keeps what each line took, so a cancel puts it back.
//===============================================================

public static class CafeSaleStatuses
{
    public const string Posted = "Posted";

    public const string Cancelled = "Cancelled";
}

public class CafeSales
{
    public long CafeSaleId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // SICF-<branch>-<year>-<month>-00001
    public string SaleNo { get; set; } = string.Empty;

    public DateOnly SaleDate { get; set; }

    // The service center that sells
    public long BranchId { get; set; }

    // null : a walk-in customer (no discount)
    public long? CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public decimal GrossAmount { get; set; }

    public decimal DiscountPercent { get; set; }

    public decimal DiscountAmount { get; set; }

    public decimal NetAmount { get; set; }

    // VAT inside the net amount (Sales VAT : Service Cafe); 0 : none
    public decimal VatRate { get; set; }

    public decimal VatAmount { get; set; }

    // true : the VAT is inside the prices; false : added on top (the
    // net amount then holds it)
    public bool VatIncluded { get; set; } = true;

    // the batch cost of the stock items sold
    public decimal CostAmount { get; set; }

    // "Cash 120.00" / "MFS 80.00 + Cash 40.00"
    public string PaymentText { get; set; } = string.Empty;

    public long? ReceiptVoucherId { get; set; }

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public string Status { get; set; } = CafeSaleStatuses.Posted;

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

public class CafeSaleLines
{
    public long CafeSaleLineId { get; set; }

    public long CafeSaleId { get; set; }

    public int LineNo { get; set; }

    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public bool IsStockItem { get; set; }

    public decimal Quantity { get; set; }

    // the Price Setup price on the sale date
    public decimal UnitPrice { get; set; }

    public decimal Amount { get; set; }

    public decimal CostAmount { get; set; }
}

public class CafeSaleBatches
{
    public long CafeSaleBatchId { get; set; }

    public long CafeSaleId { get; set; }

    public int LineNo { get; set; }

    public long CafeStockBatchId { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }
}
