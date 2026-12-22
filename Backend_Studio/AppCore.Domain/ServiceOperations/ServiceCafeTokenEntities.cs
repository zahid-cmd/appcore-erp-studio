//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Cafe > Token Serve (owner 2026-12-19, built 2026-12-22;
// tables made by ServiceCafe_TokenServe.sql)
//
// The free welcome drink of a job card : the Welcome Drink token
// of today, of this service center, served once.
//===============================================================

public static class CafeTokenServeStatuses
{
    public const string Served = "Served";

    public const string Cancelled = "Cancelled";
}

public class CafeTokenServes
{
    public long CafeTokenServeId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // TSCF-<branch>-<year>-<month>-00001
    public string ServeNo { get; set; } = string.Empty;

    public DateOnly ServeDate { get; set; }

    public long BranchId { get; set; }

    // The job card of the token (kept as text too)
    public long JobCardId { get; set; }

    public string JobCardNo { get; set; } = string.Empty;

    public string TokenNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    // The drink : one item ticked Welcome Drink, quantity 1
    public long CafeItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public string UnitName { get; set; } = string.Empty;

    public bool IsStockItem { get; set; } = true;

    // Batch cost of the drink (0 : made at the counter)
    public decimal CostAmount { get; set; }

    public string Status { get; set; } = CafeTokenServeStatuses.Served;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;
}

// The stock batches the drink took from (a cancel puts it back)
public class CafeTokenServeBatches
{
    public long CafeTokenServeBatchId { get; set; }

    public long CafeTokenServeId { get; set; }

    public long CafeStockBatchId { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }
}
