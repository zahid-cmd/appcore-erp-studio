// PAGE-CLONED : Wings -> Cash Accounts
//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.AccountSettings;


//===============================================================
// CashAccounts
//===============================================================

public class CashAccounts
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long CashAccountId
    {
        get;
        set;
    }


    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; } = Guid.CreateVersion7();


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

    //===============================================================
    // Central Cash (owner 2026-12-02) : the one cash account the
    // branches remit their daily cash to (Daily Cash Remittance)
    //===============================================================

    public bool IsCentralCash { get; set; }


    //===============================================================
    // Petty Cash (owner 2026-12-02) : the one cash account of the
    // branch that Daily Expenses pays from
    //===============================================================

    public bool IsPettyCash { get; set; }

    // Petty Cash Limit (owner 2026-12-02) : the most cash the Petty
    // Cash may hold; a Fund Transfer that would take it above is
    // refused. 0 = no limit. Used only with the Petty Cash tick.
    public decimal PettyCashLimit { get; set; }

    //===========================================================
    // Soft Delete
    //===========================================================

    public bool IsDeleted
    {
        get;
        set;
    } = false;


    public long? DeletedBy
    {
        get;
        set;
    }


    public DateTime? DeletedDate
    {
        get;
        set;
    }


    //===========================================================
    // Audit Information
    //===========================================================

    public long CreatedBy
    {
        get;
        set;
    }


    public DateTime CreatedDate
    {
        get;
        set;
    }


    public long? ModifiedBy
    {
        get;
        set;
    }


    public DateTime? ModifiedDate
    {
        get;
        set;
    }
}