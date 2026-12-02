//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.VoucherManagement.DailyExpenses;


//===============================================================
// Daily Expenses (hand-written page; owner 2026-12-02)
//
// The small daily costs of a branch. Expense heads only; always
// paid from the branch's Petty Cash (Cash Accounts, tick Petty
// Cash). A branch without a Petty Cash account cannot use the
// page. Draft -> Posted (Approve posts the journal at once) ->
// Cancelled. Whole taka.
//   Posting : Dr each expense head / Cr the Petty Cash
//
// Rules broken -> InvalidOperationException (400), missing row ->
// KeyNotFoundException (404).
//===============================================================

public static class DailyExpenseStatuses
{
    public const string Draft = "Draft";

    public const string Posted = "Posted";

    public const string Cancelled = "Cancelled";
}


public static class DailyExpenseHistory
{
    public const string Module = "Accounts & Finance";

    public const string Entity = "DailyExpense";
}


public class DailyExpenseLineDto
{
    public string LedgerCode { get; set; } = string.Empty;

    // Made by the server
    public string LedgerName { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string SpentOn { get; set; } = string.Empty;
}


public class DailyExpenseHeadDto
{
    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    // "Name - code"
    public string Label { get; set; } = string.Empty;
}


public class DailyExpenseRowDto
{
    public long DailyExpenseId { get; set; }

    public Guid PublicId { get; set; }

    public string ExpenseNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string ExpenseDate { get; set; } = string.Empty;

    public string PettyCashName { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    public string Narration { get; set; } = string.Empty;

    // The heads, comma separated (for the list)
    public string Heads { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string ApprovedDate { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public string CancelledDate { get; set; } = string.Empty;

    public List<DailyExpenseLineDto> Lines { get; set; } = new();
}


public class DailyExpensesPageDto
{
    // yyyy-MM-dd
    public string Today { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // Not empty : the page cannot be used (no Petty Cash account)
    public string BlockMessage { get; set; } = string.Empty;

    public string PettyCashCode { get; set; } = string.Empty;

    public string PettyCashName { get; set; } = string.Empty;

    // What is in the Petty Cash now (the books)
    public decimal PettyCashBalance { get; set; }

    public List<DailyExpenseHeadDto> Heads { get; set; } = new();

    public List<DailyExpenseRowDto> Expenses { get; set; } = new();
}


public class SaveDailyExpenseDto
{
    // yyyy-MM-dd
    public string ExpenseDate { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    public List<DailyExpenseLineDto> Lines { get; set; } = new();
}


public class CancelDailyExpenseDto
{
    public string Reason { get; set; } = string.Empty;
}


public interface IDailyExpensesRepository
{
    // The entries of the branch, its Petty Cash, the expense heads
    Task<DailyExpensesPageDto> GetPageAsync(long branchId);

    // The number the next entry of that date would get (nothing is
    // taken; empty when no open financial year covers the date)
    Task<string> PeekNoAsync(long branchId, string? date);

    // A new draft; its id
    Task<long> CreateAsync(SaveDailyExpenseDto dto, long userId, string userName, long branchId);

    // Change a draft
    Task UpdateAsync(long dailyExpenseId, SaveDailyExpenseDto dto, long userId, string userName, long branchId);

    // Delete a draft
    Task DeleteAsync(long dailyExpenseId, long userId, string userName);

    // Draft -> Posted : the journal
    Task ApproveAsync(long dailyExpenseId, long userId, string userName);

    // Posted -> Cancelled : the journal reversed
    Task CancelAsync(long dailyExpenseId, string? reason, long userId, string userName);
}
