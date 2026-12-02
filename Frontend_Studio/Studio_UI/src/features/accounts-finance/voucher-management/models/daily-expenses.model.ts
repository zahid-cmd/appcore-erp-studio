//===============================================================
// Daily Expenses (hand-written page; owner 2026-12-02)
//
// The small daily costs of a branch : expense heads only, always
// paid from the branch's Petty Cash. Draft -> Posted (Approve
// posts the journal at once) -> Cancelled. Whole taka.
//===============================================================

export interface DailyExpenseLine
{
    LedgerCode:string;

    LedgerName:string;

    Amount:number;

    SpentOn:string;
}

export interface DailyExpenseHead
{
    LedgerCode:string;

    LedgerName:string;

    Label:string;
}

export interface DailyExpenseRow
{
    DailyExpenseId:number;

    ExpenseNo:string;

    // yyyy-MM-dd
    ExpenseDate:string;

    PettyCashName:string;

    TotalAmount:number;

    Narration:string;

    Heads:string;

    // Draft / Posted / Cancelled
    Status:string;

    ApprovedDate:string;

    CancelReason:string;

    CancelledDate:string;

    Lines:DailyExpenseLine[];
}

export interface DailyExpensesPage
{
    Today:string;

    BranchId:number;

    BranchName:string;

    // Not empty : the branch has no Petty Cash account
    BlockMessage:string;

    PettyCashCode:string;

    PettyCashName:string;

    PettyCashBalance:number;

    Heads:DailyExpenseHead[];

    Expenses:DailyExpenseRow[];
}

export interface SaveDailyExpense
{
    ExpenseDate:string;

    Narration:string;

    Lines:{ LedgerCode:string; Amount:number; SpentOn:string }[];
}
