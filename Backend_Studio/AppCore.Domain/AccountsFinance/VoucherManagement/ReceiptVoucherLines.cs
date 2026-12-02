//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.AccountsFinance.VoucherManagement;


//===============================================================
// Receipt Voucher Lines (CREDIT : Account Details)
//
// LedgerType : Customer / Supplier / General Ledger
//   Customer : the customer's receivable ledger (PartyCode =
//              customer code)
//   Supplier : the supplier's payable ledger (PartyCode =
//              supplier code)
//   General  : any non-money general ledger (PartyCode empty)
//===============================================================

public class ReceiptVoucherLines
{
    public long ReceiptVoucherLineId { get; set; }

    public long ReceiptVoucherId { get; set; }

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

    // Central collection (owner 2026-12-02) : a Receipt Voucher of
    // a Corporate Office branch receives a customer's due of
    // another branch. The credit is posted in that branch's books
    // (the Inter-Branch Current Account lines come by themselves).
    // Null = the voucher's own branch.
    public long? ForBranchId { get; set; }

    public string ForBranchName { get; set; } = string.Empty;
}