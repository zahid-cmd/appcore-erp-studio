//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Operations > Service Cafe > Purchase - Cafe (hand-written,
// owner 2026-12-20; NEVER run Code Sync; tables made by
// ServiceCafe_Purchases.sql)
//
//   CafePurchases       PICF-<branch>-<year>-<month>-00001
//                       Draft -> Posted -> Cancelled
//   CafePurchaseLines   item, quantity, cost per piece (whole taka)
//   CafeStockBatches    one batch per posted line, of the service
//                       center; stock goes out oldest batch first
//                       (FIFO), like Spare Parts
//===============================================================

public static class CafePurchaseStatuses
{
    public const string Draft = "Draft";

    public const string Posted = "Posted";

    public const string Cancelled = "Cancelled";
}


public class CafePurchases
{
    public long CafePurchaseId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string PurchaseNo { get; set; } = string.Empty;

    public DateOnly PurchaseDate { get; set; }

    // the service center
    public long BranchId { get; set; }

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    // the supplier's bill / memo number
    public string SupplierInvoiceNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    // VAT Bill : the supplier's bill holds VAT, INSIDE the unit costs
    // (Purchase VAT : Service Cafe). The VAT is taken out of the stock
    // cost into the VAT Current Account.
    public bool IsVatBill { get; set; }

    public decimal VatRate { get; set; }

    public decimal VatAmount { get; set; }

    public string Status { get; set; } = CafePurchaseStatuses.Draft;

    public long? PostedBy { get; set; }

    public DateTime? PostedDate { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class CafePurchaseLines
{
    public long CafePurchaseLineId { get; set; }

    public long CafePurchaseId { get; set; }

    public int LineNo { get; set; }

    public long CafeItemId { get; set; }

    // as they were on the day
    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    // whole taka per piece
    public decimal UnitCost { get; set; }

    public decimal Amount { get; set; }

    // the VAT inside Amount (0 : no VAT bill)
    public decimal VatAmount { get; set; }
}


public class CafeStockBatches
{
    public long CafeStockBatchId { get; set; }

    public long CafeItemId { get; set; }

    // the service center that holds the stock
    public long BranchId { get; set; }

    // <purchase no>-<line no : 3 digits>
    public string BatchNo { get; set; } = string.Empty;

    public string SourceType { get; set; } = "Purchase";

    public long SourceId { get; set; }

    public string SourceNo { get; set; } = string.Empty;

    // FIFO : the oldest date goes out first, then the lowest id
    public DateOnly ReceivedDate { get; set; }

    public decimal QuantityIn { get; set; }

    public decimal QuantityOut { get; set; }

    // the cost WITHOUT the input VAT
    public decimal UnitCost { get; set; }

    // the input VAT per unit (0 : none); a return to the supplier
    // gives it back
    public decimal UnitVat { get; set; }

    public string InventoryLedgerCode { get; set; } = string.Empty;

    // the purchase was cancelled : the batch is no stock any more
    public bool IsCancelled { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
