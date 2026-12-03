//===============================================================
// Namespaces
//===============================================================

using AppCore.Domain.Entities.SalesOperations.Shared;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.SalesOperations.MotorBikeSales;


//===============================================================
// Sales Invoices - MB (header), table SalesInvoicesMb. The
// columns are in SalesInvoiceHeader (shared by SP / AC / MB) plus
// the Sale Type (MB only).
//===============================================================

public class SalesInvoicesMb
    : SalesInvoiceHeader, IMotorBikeSaleHeader
{
    // Regular (one chassis) / Corporate (several chassis)
    public string SaleType { get; set; } = "Regular";

    // Registration on the invoice (RegistrationOnSale_Engine.sql)
    public long? RegistrationTypeId { get; set; }

    public string RegistrationTypeName { get; set; } = string.Empty;

    // Per chassis
    public decimal RegistrationAmount { get; set; }

    // Partial payment (owner 2026-11-23) : what is charged on the
    // invoice per chassis instead of the fees (0 = the fees in
    // full). RegistrationTotal = what is charged x count.
    public decimal RegistrationPartialAmount { get; set; }

    public int RegistrationCount { get; set; }

    public decimal RegistrationTotal { get; set; }

    // Membership Fees of the cards picked for the bikes, in the
    // invoice total (Membership_FeeOnInvoice.sql)
    public decimal MembershipFeeTotal { get; set; }

    // Commission share (Registration Costs) of the total
    public decimal RegistrationCommission { get; set; }

    // '' / Active / Reversed
    public string RegistrationStatus { get; set; } = string.Empty;

    // The reversal Journal Voucher
    public long? RegistrationReversalId { get; set; }

    public string RegistrationReversalNo { get; set; } = string.Empty;

    public long? RegistrationReversedBy { get; set; }

    public DateTime? RegistrationReversedDate { get; set; }

    public string RegistrationReverseReason { get; set; } = string.Empty;
}
