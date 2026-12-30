//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Receipt Voucher DTO (list : header only; view : + debits and
// credits)
//===============================================================

public class ReceiptVoucherDto
{
    public long ReceiptVoucherId { get; set; }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; }

    public string VoucherNo { get; set; } = string.Empty;

    // List only (2026-12-30) : the record of another page that made
    // this receipt, "Sales Invoice - AC : SIAC-..." ; '' = entered
    // on the Receipt Voucher page itself
    public string SourceText { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string VoucherDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchCode { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public long FinancialYearId { get; set; }

    // Customer / Supplier / General Ledger
    public string LedgerType { get; set; } = string.Empty;

    // Credited party / ledger ("+ n more" when several)
    public string PartyName { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    public decimal CustomerCharges { get; set; }

    // "Cash, Check" (list)
    public string ReceiptModes { get; set; } = string.Empty;

    // Draft / Approved / Posted / Cancelled
    public string Status { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string CancelDate { get; set; } = string.Empty;

    public DateTime? ApprovedDate { get; set; }

    public DateTime? PostedDate { get; set; }

    public DateTime? CancelledDate { get; set; }

    public DateTime CreatedDate { get; set; }

    public DateTime? ModifiedDate { get; set; }

    // Receipt Mode rows
    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();

    // Account Details rows
    public List<ReceiptVoucherCreditDto> Credits { get; set; } = new();
}


//===============================================================
// Debit (Receipt Mode row + step 2 details)
//===============================================================

public class ReceiptVoucherDebitDto
{
    // Cash / Bank / Check / MFS / POS / EMI
    public string Mode { get; set; } = string.Empty;

    // Cash / Bank / MFS / POS / EMI (server sets it)
    public string LedgerType { get; set; } = string.Empty;

    public string SubGroupCode { get; set; } = string.Empty;

    public string SubGroupName { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public long AccountId { get; set; }

    public decimal Amount { get; set; }

    public string ShortNotes { get; set; } = string.Empty;

    // MFS / POS / EMI
    public decimal ChargePercent { get; set; }

    public decimal ChargeAmount { get; set; }

    // Customer / Company
    public string ChargeBorneBy { get; set; } = string.Empty;

    // POS / EMI
    public long CardSetupId { get; set; }

    public string CardName { get; set; } = string.Empty;

    // MFS transaction id / POS approval code or last 4
    public string TransactionRef { get; set; } = string.Empty;

    // EMI
    public int TenureMonths { get; set; }

    public decimal InterestPercent { get; set; }

    public decimal InterestAmount { get; set; }

    public decimal TotalCharged { get; set; }

    // EMI settled at the sale (2026-11-22) : the customer's part
    // of the card charge / interest (on top of the amount)
    public decimal CustomerChargeAmount { get; set; }

    public decimal CustomerInterestAmount { get; set; }

    // Set by the server (the Sales Invoice) : the EMI
    // Reimbursement Scheme, its claim, the brand's EMI Claim
    // Receivable and the bank's deduction posted at the sale
    public string EmiSchemeCode { get; set; } = string.Empty;

    public decimal EmiClaimChargeAmount { get; set; }

    public decimal EmiClaimInterestAmount { get; set; }

    public string EmiClaimLedgerCode { get; set; } = string.Empty;

    public decimal EmiDeductionAmount { get; set; }

    // The scheme is PICKED on the EMI row (EmiSchemeCode); the
    // interest of the scheme's tenure may be typed (0 = worked out
    // from the scheme's Bank interest %)
    public int EmiSchemeTenureMonths { get; set; }

    public decimal EmiSchemeInterestAmount { get; set; }

    // Check
    public string CheckNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string CheckDate { get; set; } = string.Empty;

    public string CheckBank { get; set; } = string.Empty;

    // Read only (set by Check Reconciliation)
    public string CheckStatus { get; set; } = string.Empty;

    public string ClearedVoucherNo { get; set; } = string.Empty;
}


//===============================================================
// Credit (Account Details row)
//===============================================================

public class ReceiptVoucherCreditDto
{
    // Customer / Supplier / General Ledger
    public string LedgerType { get; set; } = string.Empty;

    public string SubGroupCode { get; set; } = string.Empty;

    public string SubGroupName { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    // Customer / Supplier code (server sets it)
    public string PartyCode { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string ShortNotes { get; set; } = string.Empty;

    // Central collection : the branch whose due this row receives
    // (a Corporate Office branch only). Null = the voucher's own
    // branch.
    public long? ForBranchId { get; set; }

    public string ForBranchName { get; set; } = string.Empty;
}


//===============================================================
// Create result (the number actually taken)
//===============================================================

public class ReceiptVoucherSavedDto
{
    public long ReceiptVoucherId { get; set; }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; }

    public string VoucherNo { get; set; } = string.Empty;
}


//===============================================================
// Receipt Voucher page : what a customer owes in each branch of
// the company (owner 2026-12-02 : a due is received in the branch
// that holds it)
//===============================================================

public class ReceiptVoucherBranchDueDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // Debit - Credit of the customer's ledger in that branch
    // (below zero : the customer holds an advance there)
    public decimal Due { get; set; }

    // Checks of this customer received for that branch and not
    // cleared yet (Pending / Deposited) : they post nothing until
    // they clear, so Due still holds them (owner 2026-12-02)
    public decimal CheckInHand { get; set; }
}
