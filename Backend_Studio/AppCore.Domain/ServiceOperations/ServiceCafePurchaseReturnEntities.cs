//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Cafe > Purchase Return - Cafe (owner 2026-12-22; tables
// made by ServiceCafe_PurchaseReturns.sql)
//
// Stock of one posted Purchase - Cafe goes back to its supplier at
// the purchase cost.
//===============================================================

public static class CafePurchaseReturnStatuses
{
    public const string Posted = "Posted";

    public const string Cancelled = "Cancelled";
}

public class CafePurchaseReturns
{
    public long CafePurchaseReturnId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // PRCF-<branch>-<year>-<month>-00001
    public string ReturnNo { get; set; } = string.Empty;

    public DateOnly ReturnDate { get; set; }

    public long BranchId { get; set; }

    // The purchase the stock came from
    public long CafePurchaseId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public string Status { get; set; } = CafePurchaseReturnStatuses.Posted;

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;
}

public class CafePurchaseReturnLines
{
    public long CafePurchaseReturnLineId { get; set; }

    public long CafePurchaseReturnId { get; set; }

    public int LineNo { get; set; }

    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }

    public decimal Amount { get; set; }
}

// The stock batches a line took from (a cancel puts it back)
public class CafePurchaseReturnBatches
{
    public long CafePurchaseReturnBatchId { get; set; }

    public long CafePurchaseReturnId { get; set; }

    public int LineNo { get; set; }

    public long CafeStockBatchId { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }
}
