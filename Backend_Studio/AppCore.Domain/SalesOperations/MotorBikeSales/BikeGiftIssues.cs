//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.SalesOperations.MotorBikeSales;


//===============================================================
// Gifts with a bike (owner 2026-11-30)
//
// One row per accessory a posted Sales Invoice - MB owes with a
// bike, from the Bike Accessory Schemes valid for its model on the
// invoice date (Additional / Promotional, Supplier / Company).
//
//   Issued     taken out of the accessory stock when the invoice
//              was posted (FIFO); its cost is in the invoice's own
//              journal : Dr Promotional Expenses / Cr the accessory
//              stock ledger. A supplier's free item costs 0 : stock
//              out only, no journal line.
//   Pending    the showroom had no stock : nothing taken, nothing
//              posted; given later (Bike Delivery).
//   Cancelled  the invoice was cancelled : stock back.
//
// The physical hand-over (GivenQuantity / GivenDate) is recorded
// on Bike Delivery. A sales return leaves the gift with the
// customer : it stays the company's expense.
//
// Table : BikeGiftIssues_Engine.sql (hand-written, no Code Sync)
//===============================================================

public class BikeGiftIssues
{
    public long BikeGiftIssueId { get; set; }

    public long SalesInvoiceId { get; set; }

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public DateOnly SalesInvoiceDate { get; set; }

    public long SalesInvoiceLineId { get; set; }

    public long BranchId { get; set; }

    // The warehouse the stock was taken from (Issued)
    public long? WarehouseId { get; set; }

    public long SchemeId { get; set; }

    public string SchemeCode { get; set; } = string.Empty;

    public string SchemeName { get; set; } = string.Empty;

    // Additional / Promotional
    public string SchemeKind { get; set; } = string.Empty;

    // Supplier / Company
    public string SchemeSource { get; set; } = string.Empty;

    public long AccessoryId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    // Owed with the bike (the scheme's quantity per bike)
    public decimal Quantity { get; set; }

    // Taken out of stock
    public decimal IssuedQuantity { get; set; }

    // FIFO cost of the issued quantity (0 : a supplier's free item)
    public decimal CostAmount { get; set; }

    // The voucher that carries the cost ("" : no cost)
    public string VoucherNo { get; set; } = string.Empty;

    public DateOnly? IssuedDate { get; set; }

    // Handed to the customer (Bike Delivery)
    public decimal GivenQuantity { get; set; }

    public DateOnly? GivenDate { get; set; }

    public long? BikeDeliveryId { get; set; }

    // Handed over after the bike's delivery : the Accessories
    // Delivery it went with (null : with the bike itself)
    public long? AccessoryDeliveryId { get; set; }

    // Issued / Pending / Cancelled
    public string Status { get; set; } = "Pending";

    public string CancelReason { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}
