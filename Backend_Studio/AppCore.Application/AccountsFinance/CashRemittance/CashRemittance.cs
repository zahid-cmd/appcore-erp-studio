//===============================================================
// Daily Cash Remittance (owner 2026-12-02) - hand-written (MANUAL)
//
// Every branch sends the cash it collected to the Central Cash
// account (Settings > Cash Accounts, tick "Central Cash") by a
// Fund Transfer. With the page's switch "Daily Cash Remittance
// Required" ON, a new sale is refused while cash of an earlier
// day (above the switch's Value : the float) is still in the
// branch's cash.
//
//   Sales Invoices - MB : CFG-MOD-008-0113
//   Sales Invoices - SP : CFG-MOD-008-0114
//   Sales Invoices - AC : CFG-MOD-008-0115
//===============================================================

namespace AppCore.Application.AccountsFinance.CashRemittance;


public static class CashRemittanceSwitches
{
    public static string For
    (
        string pageType
    )
    {
        return (pageType ?? string.Empty).Trim().ToUpperInvariant() switch
        {
            "MB" => "CFG-MOD-008-0113",
            "SP" => "CFG-MOD-008-0114",
            "AC" => "CFG-MOD-008-0115",
            _ => string.Empty
        };
    }
}


// One branch cash account (collection account, not the central one)
public class CashRemittanceAccountDto
{
    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public decimal Balance { get; set; }
}


// One row of a breakdown (by source / by user / by sales person)
public class CashRemittancePartDto
{
    public string Label { get; set; } = string.Empty;

    public decimal Amount { get; set; }
}


// The button and the pop-up of a sales list
public class CashRemittanceStatusDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // yyyy-MM-dd (the business day)
    public string Today { get; set; } = string.Empty;

    // The page's switch and its float (Tk)
    public bool SwitchOn { get; set; }

    public decimal FloatAmount { get; set; }

    public string CentralCashCode { get; set; } = string.Empty;

    public string CentralCashName { get; set; } = string.Empty;

    public List<CashRemittanceAccountDto> Accounts { get; set; } = new();

    // Cash in the branch's cash accounts now
    public decimal Balance { get; set; }

    // Cash received today (Receipt Vouchers), sent to central today
    public decimal CollectedToday { get; set; }

    public decimal RemittedToday { get; set; }

    // Cash of the days before today that is still not sent
    public decimal Unremitted { get; set; }

    // yyyy-MM-dd : the last day cash was received before today
    public string UnremittedDate { get; set; } = string.Empty;

    public bool Blocked { get; set; }

    // Why sales are blocked, or what is missing ('' = nothing)
    public string Message { get; set; } = string.Empty;

    // Today's cash : by source, by the user who took it, by the
    // Sales Person of the invoice
    public List<CashRemittancePartDto> BySource { get; set; } = new();

    public List<CashRemittancePartDto> ByUser { get; set; } = new();

    public List<CashRemittancePartDto> BySalesPerson { get; set; } = new();

    // The user may use Transfer Now (Fund Transfer : Add)
    public bool CanTransfer { get; set; }
}


public class RemitCashDto
{
    public long BranchId { get; set; }

    // The branch cash account ('' = the branch's only one)
    public string FromLedgerCode { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string Narration { get; set; } = string.Empty;
}


public class CashRemittedDto
{
    public string VoucherNo { get; set; } = string.Empty;

    public decimal Amount { get; set; }
}


public interface ICashRemittanceService
{
    Task<CashRemittanceStatusDto> StatusAsync(
        long branchId,
        string pageType);

    // Fund Transfer : branch cash -> Central Cash, saved, approved
    // and posted at once
    Task<CashRemittedDto> RemitAsync(
        RemitCashDto dto,
        long userId);
}
