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

public class ReceiptVoucherDefaultsDto
{
    public string VoucherNo { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long FinancialYearId { get; set; }

    public string FinancialYearName { get; set; } = string.Empty;

    public string FinancialYearCode { get; set; } = string.Empty;

    public int PeriodMonth { get; set; }

    public string Message { get; set; } = string.Empty;

    // Central collection (owner 2026-12-02) : the branches a
    // Corporate Office branch can receive a customer's due for.
    // Empty = the Associate Branch box is not shown.
    public List<PaymentVoucherForBranchDto> ForBranches { get; set; } = new();
}