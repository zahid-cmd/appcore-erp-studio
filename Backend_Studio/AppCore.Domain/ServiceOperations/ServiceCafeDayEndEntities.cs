//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Cafe > Day End - Cafe (owner 2026-12-19, built
// 2026-12-22; tables made by ServiceCafe_DayEnd.sql)
//
// Unsold cafe stock at closing : disposed, or returned to the
// supplier it was bought from at the purchase cost.
//===============================================================

public static class CafeDayEndStatuses
{
    public const string Posted = "Posted";

    public const string Cancelled = "Cancelled";
}

public static class CafeDayEndKinds
{
    public const string Dispose = "Dispose";

    public const string Return = "Return";
}

public class CafeDayEnds
{
    public long CafeDayEndId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // DECF-<branch>-<year>-<month>-00001
    public string DayEndNo { get; set; } = string.Empty;

    public DateOnly DayEndDate { get; set; }

    public long BranchId { get; set; }

    // Batch cost of what was thrown away / given back
    public decimal DisposeAmount { get; set; }

    public decimal ReturnAmount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public string Status { get; set; } = CafeDayEndStatuses.Posted;

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;
}

public class CafeDayEndLines
{
    public long CafeDayEndLineId { get; set; }

    public long CafeDayEndId { get; set; }

    public int LineNo { get; set; }

    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public decimal DisposeQuantity { get; set; }

    public decimal ReturnQuantity { get; set; }

    public decimal DisposeAmount { get; set; }

    public decimal ReturnAmount { get; set; }
}

// The stock batches a line took from (a cancel puts it back). A
// returned part keeps the supplier of its purchase.
public class CafeDayEndBatches
{
    public long CafeDayEndBatchId { get; set; }

    public long CafeDayEndId { get; set; }

    public int LineNo { get; set; }

    public string Kind { get; set; } = CafeDayEndKinds.Dispose;

    public long CafeStockBatchId { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }

    public string SupplierCode { get; set; } = string.Empty;
}
