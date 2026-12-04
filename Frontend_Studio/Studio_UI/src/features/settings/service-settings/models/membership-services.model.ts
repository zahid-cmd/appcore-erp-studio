/* ============================================================
   Membership Service

   One complimentary service (labour) per membership card,
   ADDED on this page since 2026-11-30 (pick a card without one);
   renamed / (de)activated with the card; deleted with the card
   or here while no job card used it.
   Billed on the invoice at the Service Value, then discounted :
   income ledger + expense ledger, each
   "<Sub Group Name> - <Card Name>".
============================================================ */

export interface MembershipService
{
    MembershipServiceId:
        number;
    // The id used in links and API calls (uuid v7)
    PublicId?: string;

    // MSC-002-001-00001
    ServiceCode:
        string;

    // Sub Category (display)
    ServiceSubCategoryId:
        number;

    SubCategoryCode?:
        string;

    SubCategoryName?:
        string;

    // The card that created the row
    MembershipCardId:
        number | null;

    CardCode?:
        string;

    CardRank?:
        number;

    // The card's look (its picture)
    CardDesign?:
        string;

    // The card name
    MembershipType:
        string;

    // The sub category name
    ServiceName:
        string;

    // "<Service Name> - <Card Name>"
    DisplayName:
        string;

    // Value of the free service; 0 = Pending
    ServiceValue:
        number;

    // Pending (no Service Value yet) / Ready
    Readiness:
        string;

    // Income Ledger (billed on the invoice at the Service Value)
    IncomeSubGroupCode?:
        string;

    IncomeLedgerCode:
        string;

    IncomeLedgerName:
        string;

    // Expense Ledger (SUB-004-002-001 : the discount)
    ExpenseSubGroupCode?:
        string;

    ExpenseLedgerCode:
        string;

    ExpenseLedgerName:
        string;

    Remarks:
        string;

    IsActive:
        boolean;
}


/* ============================================================
   Configure (Update) Membership Service
============================================================ */

export interface UpdateMembershipService
{
    MembershipServiceId:
        number;

    // > 0
    ServiceValue:
        number;

    Remarks:
        string;

    IsActive:
        boolean;
}


/* ============================================================
   Filter options
============================================================ */

export interface MembershipServiceCardOption
{
    MembershipCardId:
        number;

    CardCode:
        string;

    CardName:
        string;

    CardRank:
        number;

    CardDesign?:
        string;

    IsActive:
        boolean;
}


export interface MembershipServiceSubCategoryOption
{
    ServiceSubCategoryId:
        number;

    SubCategoryCode:
        string;

    SubCategoryName:
        string;
}


/* ============================================================
   Membership Services Defaults
============================================================ */

export interface MembershipServicesDefaults
{
    Cards:
        MembershipServiceCardOption[];

    SubCategories:
        MembershipServiceSubCategoryOption[];

    // SUB-004-002-001 (display)
    ExpenseSubGroupCode:
        string;

    ExpenseSubGroupName:
        string;

    // Add (2026-11-30)
    AvailableCards:
        MembershipServiceCardOption[];

    NextSubCategoryId:
        number;

    NextSubCategoryCode:
        string;

    NextSubCategoryName:
        string;

    NextServiceCode:
        string;

    // The ledger codes a new service gets on Save
    NextIncomeLedgerCode:
        string;

    NextExpenseLedgerCode:
        string;

    IncomeSubGroupCode:
        string;

    IncomeSubGroupName:
        string;

    // Why a service cannot be added yet ('' = fine)
    SetupMessage:
        string;
}


/* ============================================================
   Create Membership Service (2026-11-30)
============================================================ */

export interface CreateMembershipService
{
    MembershipCardId:
        number;

    // whole taka, > 0
    ServiceValue:
        number;

    Remarks:
        string;

    IsActive:
        boolean;
}