//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Defaults (Add form) : next voucher number for branch + date
//
// Preview only : nothing is reserved. The number actually taken
// on save may be higher when another computer saves first.
// Message is set (and VoucherNo empty) when vouchers are not
// allowed for the date (no open financial year, inactive branch,
// ...).
//===============================================================

public class PaymentVoucherDefaultsDto
{
    public string VoucherNo { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long FinancialYearId { get; set; }

    public string FinancialYearName { get; set; } = string.Empty;

    public string FinancialYearCode { get; set; } = string.Empty;

    public int PeriodMonth { get; set; }

    public string Message { get; set; } = string.Empty;

    // Switch "Supplier And Customer Payments From Corporate Branch
    // Only" is ON and this is not a Corporate Office branch : the
    // voucher pays General Ledger heads only (owner 2026-12-02)
    public bool GeneralLedgerOnly { get; set; }

    // The voucher's branch is a Corporate Office branch : its Pay To
    // rows can be paid for these branches (empty otherwise)
    public List<PaymentVoucherForBranchDto> ForBranches { get; set; } = new();
}


public class PaymentVoucherForBranchDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;
}


// Central payments : which branch a supplier / customer row is
// most likely paid for (owner 2026-12-02). Dues = what each branch
// owes on the ledger; SuggestedBranchId = the branch the form
// selects by itself (null = the user chooses).
public class PaymentVoucherBranchHintDto
{
    public List<PaymentVoucherBranchDueDto> Dues { get; set; } = new();

    public long? SuggestedBranchId { get; set; }

    // Supplier only : Motor Bikes / Spare Parts / Accessories / General
    public string SupplyType { get; set; } = string.Empty;
}


public class PaymentVoucherBranchDueDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // Credit - Debit of the ledger in this branch (payable)
    public decimal Owed { get; set; }

    // The branch runs the supplier's Supply Type
    public bool Matches { get; set; }
}
