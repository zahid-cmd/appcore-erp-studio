// PAGE-CLONED : Wings -> Cash Accounts
//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.AccountSettings.CashAccounts.DTOs;


//===============================================================
// Update CashAccount DTO
//===============================================================

public class UpdateCashAccountDto
{
    //===============================================================
    // Primary Key
    //===============================================================

    public long CashAccountId { get; set; }

    //===============================================================
    // Account Sub Groups Id
    //===============================================================

    public long AccountSubGroupsId { get; set; }

    //===============================================================
    // Cash Account Code
    //===============================================================

    public string CashAccountCode { get; set; } = string.Empty;

    //===============================================================
    // Cash Account Name
    //===============================================================

    public string CashAccountName { get; set; } = string.Empty;

    //===============================================================
    // Remarks
    //===============================================================

    public string Remarks { get; set; } = string.Empty;

    //===============================================================
    // Status
    //===============================================================

    public bool Status { get; set; }

    //===============================================================
    // Branch
    //===============================================================

    public string Branch { get; set; } = string.Empty;

    //===============================================================
    // Display Name
    //===============================================================

    public string DisplayName { get; set; } = string.Empty;

    //===============================================================
    // Collection Account
    //===============================================================

    public bool CollectionAccount { get; set; }

    //===============================================================
    // Payment Account
    //===============================================================

    public bool PaymentAccount { get; set; }

    // Central Cash (Daily Cash Remittance) : one account only
    public bool IsCentralCash { get; set; }

    // Petty Cash (Daily Expenses) : one account per branch
    public bool IsPettyCash { get; set; }

    // The most cash the Petty Cash may hold (0 = no limit)
    public decimal PettyCashLimit { get; set; }
}