//===============================================================
// Namespaces
//===============================================================

using AppCore.Domain.Entities.SalesOperations.Shared;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.SalesOperations.MotorBikeSales;


//===============================================================
// Sales Invoices - MB line, table SalesInvoicesMbLines : one bike
// (chassis) per line, quantity 1.
//===============================================================

public class SalesInvoicesMbLines
    : SalesInvoiceLine,
      IMotorBikeSaleLine
{
    public long? MotorBikeUnitId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    // Year of manufacture (BRTA Form-17)
    public int? ManufactureYear { get; set; }

    // CKD documents of the chassis when sold : Yes / No
    public string CkdStatus { get; set; } = "No";

    // Pending (sold, not handed over) / Delivered / Cancelled
    public string DeliveryStatus { get; set; } = "Pending";

    public DateOnly? DeliveredDate { get; set; }

    // Registration taken on the invoice for this chassis
    public bool IsRegistered { get; set; }

    // VAT payable of this chassis (VAT Payable - MB, 2026-11-11)
    public decimal VatPayable { get; set; }

    // Free accessories kept Pending on purpose (accessory ids,
    // "4,9"). Column : SalesInvoicesMbLines_GiftHold.sql
    public string GiftHold { get; set; } = string.Empty;

    // The Membership Card picked for this bike (owner 2026-12-04).
    // Column : Membership_OnSale.sql
    public long? MembershipCardId { get; set; }

    // The fee of that card, charged on this invoice (owner
    // 2026-12-04 : Membership Fees in the invoice total, like the
    // registration). 0 = a Complimentary card / no card.
    // Column : Membership_FeeOnInvoice.sql
    public decimal MembershipFee { get; set; }
}
