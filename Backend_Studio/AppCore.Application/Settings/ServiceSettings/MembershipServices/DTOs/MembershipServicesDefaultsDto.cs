//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ServiceSettings;


//===============================================================
// Membership Services Defaults DTO
//===============================================================

public class MembershipServicesDefaultsDto
{
    //===========================================================
    // List filters
    //===========================================================

    public List<MembershipServicesCardOptionDto> Cards
    {
        get;
        set;
    } = new();


    public List<MembershipServicesSubCategoryOptionDto> SubCategories
    {
        get;
        set;
    } = new();


    //===========================================================
    // Add (2026-11-30)
    //===========================================================

    // Live cards without a live service (one service per card)
    public List<MembershipServicesCardOptionDto> AvailableCards
    {
        get;
        set;
    } = new();


    // The sub category a new service goes under
    public long NextSubCategoryId
    {
        get;
        set;
    }


    public string NextSubCategoryCode
    {
        get;
        set;
    } = string.Empty;


    public string NextSubCategoryName
    {
        get;
        set;
    } = string.Empty;


    public string NextServiceCode
    {
        get;
        set;
    } = string.Empty;


    // The ledger codes a new service gets on Save (owner 2026-12-05 :
    // shown on the form before saving)
    public string NextIncomeLedgerCode
    {
        get;
        set;
    } = string.Empty;


    public string NextExpenseLedgerCode
    {
        get;
        set;
    } = string.Empty;


    public string IncomeSubGroupCode
    {
        get;
        set;
    } = string.Empty;


    public string IncomeSubGroupName
    {
        get;
        set;
    } = string.Empty;


    // Why a service cannot be added yet ('' = fine)
    public string SetupMessage
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Expense sub group (display)
    //===========================================================

    public string ExpenseSubGroupCode
    {
        get;
        set;
    } = string.Empty;


    public string ExpenseSubGroupName
    {
        get;
        set;
    } = string.Empty;
}


//===============================================================
// Membership card (filter option)
//===============================================================

public class MembershipServicesCardOptionDto
{
    public long MembershipCardId
    {
        get;
        set;
    }


    public string CardCode
    {
        get;
        set;
    } = string.Empty;


    public string CardName
    {
        get;
        set;
    } = string.Empty;


    public int CardRank
    {
        get;
        set;
    }


    public string CardDesign
    {
        get;
        set;
    } = "Gold";


    public bool IsActive
    {
        get;
        set;
    }
}


//===============================================================
// Membership Services sub category (filter option)
//===============================================================

public class MembershipServicesSubCategoryOptionDto
{
    public long ServiceSubCategoryId
    {
        get;
        set;
    }


    public string SubCategoryCode
    {
        get;
        set;
    } = string.Empty;


    public string SubCategoryName
    {
        get;
        set;
    } = string.Empty;
}