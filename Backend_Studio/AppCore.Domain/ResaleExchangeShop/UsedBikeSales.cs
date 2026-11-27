//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ResaleExchangeShop;


//===============================================================
// Resale & Exchange Shop (hand-written pages : NEVER run Code Sync
// for them; tables made by UsedBikeSales_Engine.sql; owner
// 2026-11-26)
//
//   UsedBikeCosts  one row per make-ready cost of a used bike.
//                  Manual : typed on the Used Bikes page and posted
//                  at once (Dr Used Bikes Stock / Cr cash / bank,
//                  number UBC). JobCard : kept for the workshop.
//   UsedBikeSales  one used bike per sale. Draft -> Posted (number
//                  UBS) : cash / bank now, the rest as the
//                  customer's due; no VAT. The ownership transfer
//                  to the buyer is marked Pending / Done.
//===============================================================

public class UsedBikeCosts
{
    public long UsedBikeCostId { get; set; }

    public long UsedBikeId { get; set; }

    public string CostNo { get; set; } = string.Empty;

    public DateOnly CostDate { get; set; }

    // Manual / JobCard
    public string Source { get; set; } = "Manual";

    public string SourceNo { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string Note { get; set; } = string.Empty;

    public string PaidFromLedgerCode { get; set; } = string.Empty;

    public string PaidFromLedgerName { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public string CreatedByName { get; set; } = string.Empty;

    public DateTime CreatedDate { get; set; }
}

public class UsedBikeSales
{
    public long UsedBikeSaleId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string SaleNo { get; set; } = string.Empty;

    public DateOnly SaleDate { get; set; }

    public long BranchId { get; set; }

    public long UsedBikeId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ReceivableLedgerCode { get; set; } = string.Empty;

    public decimal SalePrice { get; set; }

    // The bike's cost when the sale was posted
    public decimal CostAmount { get; set; }

    public decimal ReceivedAmount { get; set; }

    public string ReceivedLedgerCode { get; set; } = string.Empty;

    public string ReceivedLedgerName { get; set; } = string.Empty;

    // SalePrice - ReceivedAmount
    public decimal DueAmount { get; set; }

    public string Note { get; set; } = string.Empty;

    // Ownership transfer to the buyer : Pending / Done
    public string TransferStatus { get; set; } = "Pending";

    public DateOnly? TransferDate { get; set; }

    // Draft / Posted
    public string Status { get; set; } = "Draft";

    public long? PostedBy { get; set; }

    public DateTime? PostedDate { get; set; }

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}
