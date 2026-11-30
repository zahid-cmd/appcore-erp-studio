//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.AccountsFinance.VoucherManagement;


//===============================================================
// Receipt Voucher Payments (DEBIT : Receipt Mode, money in)
//
// Mode : Cash / Bank / Check / MFS / POS / EMI
//   Cash, Bank : complete on step 1
//   Check      : Check No / Date / Issuing Bank (step 2); the
//                ledger is the deposit bank. Posts nothing with
//                the voucher : CheckStatus Pending → Cleared (RRV)
//                / Dishonoured, set by Check Reconciliation.
//   MFS        : Transaction ID + charge (step 2)
//   POS        : Card + approval / last 4 + charge (step 2)
//   EMI        : Card + tenure + interest + charge (step 2)
//===============================================================

public class ReceiptVoucherPayments
{
    public long ReceiptVoucherPaymentId { get; set; }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public long ReceiptVoucherId { get; set; }

    public int LineNo { get; set; }

    public string Mode { get; set; } = string.Empty;


    //===========================================================
    // Money account (the deposit bank for a check)
    //===========================================================

    // Cash / Bank / MFS / POS / EMI
    public string LedgerType { get; set; } = string.Empty;

    public string SubGroupCode { get; set; } = string.Empty;

    public string SubGroupName { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public long AccountId { get; set; }

    public decimal Amount { get; set; }

    public string ShortNotes { get; set; } = string.Empty;


    //===========================================================
    // Platform charge (MFS / POS / EMI)
    //===========================================================

    public decimal ChargePercent { get; set; }

    public decimal ChargeAmount { get; set; }

    // Customer / Company ('' when no charge)
    public string ChargeBorneBy { get; set; } = string.Empty;

    // MFS / POS : the charge accrued on the receipt day (Dr MFS /
    // POS Charges / Cr MFS / POS Charges Payable, owner 2026-11-29).
    // The settlement clears the payable with it. 0 = no accrual
    // (posted before the change, or no payable ledger) : the
    // settlement books the whole fee as expense, as before.
    public decimal AccruedCharge { get; set; }


    //===========================================================
    // Card (POS / EMI)
    //===========================================================

    public long CardSetupId { get; set; }

    public string CardName { get; set; } = string.Empty;

    // MFS transaction id / POS approval code or last 4
    public string TransactionRef { get; set; } = string.Empty;


    //===========================================================
    // EMI (information only, not posted)
    //===========================================================

    public int TenureMonths { get; set; }

    public decimal InterestPercent { get; set; }

    public decimal InterestAmount { get; set; }

    public decimal TotalCharged { get; set; }


    //===========================================================
    // EMI settled at the sale (2026-11-22;
    // SalesInvoices_EmiAtSale.sql)
    //
    // The EMI row of a Sales Invoice posts at the sale :
    //   Dr EMI account (Amount + the customer's part, on top)
    //   Cr EMI Charges (the customer's part; 2026-11-23 : no
    //      longer EMI Charges Recovery)
    //   Dr EMI Charges / Cr EMI account : EmiDeductionAmount
    //      (card charge + interest : the bank's whole deduction)
    //   Dr EmiClaimLedgerCode / Cr EMI Charges : the claim of the
    //      EMI Reimbursement Scheme
    // EmiDeductionAmount = 0 : an EMI receipt made before this
    // (the charge is posted by EMI Reconciliation, as it was).
    //===========================================================

    // The customer's part of the card charge / of the interest
    // (swiped on the card with the price)
    public decimal CustomerChargeAmount { get; set; }

    public decimal CustomerInterestAmount { get; set; }

    // ERS-0001 ('' = no scheme)
    public string EmiSchemeCode { get; set; } = string.Empty;

    public decimal EmiClaimChargeAmount { get; set; }

    public decimal EmiClaimInterestAmount { get; set; }

    // The brand's EMI Claim Receivable (Brand Management)
    public string EmiClaimLedgerCode { get; set; } = string.Empty;

    public decimal EmiDeductionAmount { get; set; }

    // The picked scheme's tenure (0 = all tenures / no scheme) and
    // the interest of that tenure : the most that is claimed when
    // the customer takes a longer tenure (2026-11-22)
    public int EmiSchemeTenureMonths { get; set; }

    public decimal EmiSchemeInterestAmount { get; set; }

    // What the customer pays on top of the amount. EMI : the two
    // parts above; MFS / POS : the whole charge when the customer
    // bears it.
    public decimal CustomerOnTop() =>
        Mode == "EMI"
            ? CustomerChargeAmount + CustomerInterestAmount
            : (ChargeBorneBy == "Customer" ? ChargeAmount : 0);

    public decimal EmiClaimAmount() =>
        EmiClaimChargeAmount + EmiClaimInterestAmount;


    //===========================================================
    // Check
    //===========================================================

    public string CheckNo { get; set; } = string.Empty;

    public DateOnly? CheckDate { get; set; }

    // Issuing bank (Bank Setup)
    public string CheckBank { get; set; } = string.Empty;

    // '' / Pending / Cleared / Dishonoured / Cancelled
    public string CheckStatus { get; set; } = string.Empty;

    public string ClearedVoucherNo { get; set; } = string.Empty;

    public DateOnly? ClearedDate { get; set; }
}