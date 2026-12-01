//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.SalesOperations.MotorBikeSales;


//===============================================================
// Accessories Delivery (owner 2026-12-01)
//
// One hand-over of free accessories that were Pending when the
// bike was delivered : chosen item by item, with a date and the
// receiver. Its own number (ADL-000001) and its own Accessories
// Delivery Challan. The items are the BikeGiftIssues rows that
// carry this record's id (AccessoryDeliveryId).
//
// Table : BikeAccessoryDeliveries_Engine.sql (hand-written, no
// Code Sync)
//===============================================================

public class BikeAccessoryDeliveries
{
    public long BikeAccessoryDeliveryId { get; set; }

    public Guid PublicId { get; set; }

    public string DeliveryNo { get; set; } = string.Empty;

    public DateOnly DeliveryDate { get; set; }

    public long BranchId { get; set; }

    // The bike's own delivery
    public long BikeDeliveryId { get; set; }

    public long SalesInvoiceId { get; set; }

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public long SalesInvoiceLineId { get; set; }

    // Customer / Nominee
    public string ReceivedBy { get; set; } = "Customer";

    public string ReceiverName { get; set; } = string.Empty;

    public string ReceiverPhone { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    // The voucher of the cost of the gifts taken out of stock now
    // ("" : no cost)
    public string VoucherNo { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
