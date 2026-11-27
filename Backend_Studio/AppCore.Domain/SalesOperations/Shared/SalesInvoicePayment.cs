//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.SalesOperations.Shared;


//===============================================================
// Sales invoice payment : one Payment Desk row (the debit row of
// the Receipt Voucher made when the invoice is posted). Shared by
// Sales Invoices - SP / AC / MB.
//===============================================================

public abstract class SalesInvoicePayment
{
    public long SalesInvoicePaymentId { get; set; }
    public long SalesInvoiceId { get; set; }
    public int LineNo { get; set; }
    // Cash / Bank / Check / MFS / POS / EMI
    public string Mode { get; set; } = string.Empty;
    public string LedgerType { get; set; } = string.Empty;
    public string SubGroupCode { get; set; } = string.Empty;
    public string SubGroupName { get; set; } = string.Empty;
    public string LedgerCode { get; set; } = string.Empty;
    public string LedgerName { get; set; } = string.Empty;
    public long AccountId { get; set; }
    public decimal Amount { get; set; }
    public string ShortNotes { get; set; } = string.Empty;
    public decimal ChargePercent { get; set; }
    public decimal ChargeAmount { get; set; }
    // Customer / Company
    public string ChargeBorneBy { get; set; } = string.Empty;
    public long CardSetupId { get; set; }
    public string CardName { get; set; } = string.Empty;
    public string TransactionRef { get; set; } = string.Empty;
    public int TenureMonths { get; set; }
    public decimal InterestPercent { get; set; }
    public decimal InterestAmount { get; set; }
    public decimal TotalCharged { get; set; }

    // EMI settled at the sale (2026-11-22;
    // SalesInvoices_EmiAtSale.sql) : the customer's part of the
    // card charge / interest (on top), the EMI Reimbursement
    // Scheme and its claim, the bank's deduction posted at the sale
    public decimal CustomerChargeAmount { get; set; }

    public decimal CustomerInterestAmount { get; set; }

    public string EmiSchemeCode { get; set; } = string.Empty;

    public decimal EmiClaimChargeAmount { get; set; }

    public decimal EmiClaimInterestAmount { get; set; }

    public string EmiClaimLedgerCode { get; set; } = string.Empty;

    public decimal EmiDeductionAmount { get; set; }

    // The picked scheme's tenure and the interest of that tenure
    public int EmiSchemeTenureMonths { get; set; }

    public decimal EmiSchemeInterestAmount { get; set; }
    public string CheckNo { get; set; } = string.Empty;
    public DateOnly? CheckDate { get; set; }
    public string CheckBank { get; set; } = string.Empty;
}
