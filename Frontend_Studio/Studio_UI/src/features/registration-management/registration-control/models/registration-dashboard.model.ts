//===============================================================
// Registration Dashboard (hand-written page, 2026-11-25; NO Code
// Sync) : Registration Management > Registration Control.
// Read only.
//===============================================================

export type DashboardPeriod =
    'month' | 'fy' | '30d';

export interface RegistrationDashboardBranch
{
    BranchId: number;
    BranchName: string;
}

// One tile of the pipeline
export interface RegistrationDashboardStage
{
    Key: string;
    Step: string;
    Name: string;
    Count: number;
    Note: string;
    // past the Expected Days of Stage Timings
    Overdue: number;
    // grey / amber / blue / teal / green / red
    Tone: string;
    Link: string;
}

export interface RegistrationDashboardTodo
{
    Key: string;
    Title: string;
    Note: string;
    Count: number;
    // 0 : no money
    Amount: number;
    PageName: string;
    Link: string;
    Tone: string;
}

export interface RegistrationDashboardMoney
{
    Held: number;
    HeldChassis: number;
    FeesDue: number;
    TipsDue: number;
    CommissionDue: number;
    DuesToCollect: number;
    CancelledBalance: number;
    // of the period
    Surplus: number;
    Forfeited: number;
}

export interface RegistrationDashboardLate
{
    ProfilePublicId: string;
    ProfileNo: string;
    ChassisNo: string;
    CustomerName: string;
    StageName: string;
    Days: number;
    Expected: number;
    NextStep: string;
    Link: string;
}

export interface RegistrationDashboardMonth
{
    Label: string;
    Sold: number;
    ByDealer: number;
    ByCustomer: number;
}

export interface RegistrationDashboardType
{
    Name: string;
    Count: number;
}

// (2026-11-26) Tax Token Renewals and Ownership Transfers
export interface RegistrationDashboardAfterSales
{
    // false : the After-Sales tables are not there yet
    Ready: boolean;
    DueSoonDays: number;
    DueSoon: number;
    Overdue: number;
    RenewalsOpen: number;
    TransfersOpen: number;
    Held: number;
    // of the period
    Earned: number;
    Renewed: number;
    Transferred: number;
}

export interface RegistrationDashboard
{
    Today: string;
    Period: DashboardPeriod;
    PeriodFrom: string;
    PeriodTo: string;
    PeriodText: string;
    Branches: RegistrationDashboardBranch[];
    Stages: RegistrationDashboardStage[];
    Todos: RegistrationDashboardTodo[];
    Money: RegistrationDashboardMoney;
    Late: RegistrationDashboardLate[];
    Months: RegistrationDashboardMonth[];
    Types: RegistrationDashboardType[];
    AfterSales: RegistrationDashboardAfterSales;
}
