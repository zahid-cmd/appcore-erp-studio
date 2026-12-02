//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.AccountsFinance.VoucherManagement;


//===============================================================
// Daily Expenses (Accounts & Finance > Voucher Management;
// hand-written page : NEVER run Code Sync for it; tables made by
// DailyExpenses_Engine.sql; owner 2026-12-02)
//
// The small daily costs of a branch, paid from the branch's own
// Petty Cash (the cash account with the Petty Cash tick). Only
// expense heads can be used (ledgers whose Account Class has the
// Statement Type Expense).
//
//   ExpenseNo    DEX-..., taken when the draft is saved
//   Status       Draft / Posted / Cancelled
//   Approve      (draft) posts the journal at once :
//                Dr each expense head / Cr the Petty Cash
//   Cancel       (posted) the journal is reversed
//===============================================================

public class DailyExpenses
{
    public long DailyExpenseId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string ExpenseNo { get; set; } = string.Empty;

    public DateOnly ExpenseDate { get; set; }

    public long BranchId { get; set; }

    // The Petty Cash of the branch when the entry was saved
    public string PettyCashCode { get; set; } = string.Empty;

    public string PettyCashName { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    public string Narration { get; set; } = string.Empty;

    // Draft / Posted / Cancelled
    public string Status { get; set; } = "Draft";

    public long? ApprovedBy { get; set; }

    public DateTime? ApprovedDate { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


// One expense head of an entry
public class DailyExpenseLines
{
    public long DailyExpenseLineId { get; set; }

    public long DailyExpenseId { get; set; }

    public int LineNo { get; set; }

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string SpentOn { get; set; } = string.Empty;
}
