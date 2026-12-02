//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.AccountsFinance.VoucherManagement;


//===============================================================
// Payment Voucher Lines (DEBIT : Pay To)
//
// LedgerType : Customer / Supplier / General Ledger
//   Customer : the customer's receivable ledger (refund /
//              advance return; PartyCode = customer code)
//   Supplier : the supplier's payable ledger (PartyCode =
//              supplier code)
//   General  : any non-money general ledger (PartyCode empty)
//===============================================================

public class PaymentVoucherLines
{
    public long PaymentVoucherLineId { get; set; }

    public long PaymentVoucherId { get; set; }

    public int LineNo { get; set; }

    public string LedgerType { get; set; } = string.Empty;

    public string SubGroupCode { get; set; } = string.Empty;

    public string SubGroupName { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    // Customer / Supplier code; empty for General Ledger
    public string PartyCode { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string ShortNotes { get; set; } = string.Empty;

    // Central payments, part 3 (owner 2026-12-02) : a voucher of a
    // Corporate Office branch pays this row for another branch. The
    // debit is posted in that branch's books (the Inter-Branch
    // Current Account lines come by themselves). Null = the
    // voucher's own branch.
    public long? ForBranchId { get; set; }

    public string ForBranchName { get; set; } = string.Empty;
}