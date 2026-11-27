//===============================================================
// Customer File Dashboard (hand-written page, 2026-11-26; NO Code
// Sync) : Registration Management > Customer File. Read only.
//===============================================================

export type CustomerFileDashboardPeriod =
    'month' | 'fy' | '30d';

export interface CustomerFileDashboardBranch
{
    BranchId: number;
    BranchName: string;
}

export interface CustomerFileDashboardTile
{
    Key: string;
    // Live / the period text
    Step: string;
    Name: string;
    Count: number;
    Note: string;
    // grey / amber / blue / teal / green / red / purple
    Tone: string;
    Link: string;
}

export interface CustomerFileDashboardTodo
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

export interface CustomerFileDashboardMoney
{
    // of the period
    Collected: number;
    CollectedNameTransfer: number;
    CollectedCustody: number;
    // live
    Pending: number;
    PendingCount: number;
    Due: number;
    DueCount: number;
}

export interface CustomerFileDashboardOld
{
    PublicId: string;
    CustomerFileNo: string;
    ChassisNo: string;
    BikeName: string;
    CustomerName: string;
    CustomerPhone: string;
    BranchName: string;
    Status: string;
    StatusText: string;
    FileDate: string;
    Days: number;
    Link: string;
}

export interface CustomerFileDashboardMonth
{
    Label: string;
    Invoice: number;
    Opening: number;
    Delivered: number;
}

export interface CustomerFileDashboard
{
    Today: string;
    Period: CustomerFileDashboardPeriod;
    PeriodFrom: string;
    PeriodTo: string;
    PeriodText: string;
    Branches: CustomerFileDashboardBranch[];
    Tiles: CustomerFileDashboardTile[];
    Todos: CustomerFileDashboardTodo[];
    Money: CustomerFileDashboardMoney;
    Oldest: CustomerFileDashboardOld[];
    Months: CustomerFileDashboardMonth[];
}
