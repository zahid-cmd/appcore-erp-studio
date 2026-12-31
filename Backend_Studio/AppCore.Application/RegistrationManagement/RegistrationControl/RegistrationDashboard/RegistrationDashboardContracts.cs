//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationControl;


//===============================================================
// Registration Dashboard (hand-written page, 2026-11-25; NEVER
// run Code Sync for it). Read only : where every sold chassis
// stands, what waits on someone, the registration money, the
// overdue chassis and the trend. Every figure links to the page
// where the work is done.
//
// Live (now) : the stage tiles, the To do list, the money held.
// Of the period : Delivered, surplus, forfeited, registrations by
// type. The trend : the last 6 months.
//===============================================================

public class RegistrationDashboardDto
{
    // yyyy-MM-dd (Bangladesh time)
    public string Today { get; set; } = string.Empty;

    // the period asked : month / fy / 30d, and its dates
    public string Period { get; set; } = "month";

    public string PeriodFrom { get; set; } = string.Empty;

    public string PeriodTo { get; set; } = string.Empty;

    public string PeriodText { get; set; } = string.Empty;

    // branches for the filter (id, name)
    public List<RegistrationDashboardBranchDto> Branches { get; set; } = new();

    public List<RegistrationDashboardStageDto> Stages { get; set; } = new();

    public List<RegistrationDashboardTodoDto> Todos { get; set; } = new();

    public RegistrationDashboardMoneyDto Money { get; set; } = new();

    public List<RegistrationDashboardLateDto> Late { get; set; } = new();

    public List<RegistrationDashboardMonthDto> Months { get; set; } = new();

    public List<RegistrationDashboardTypeDto> Types { get; set; } = new();

    // (2026-11-26) Tax Token Renewals and Ownership Transfers
    public RegistrationDashboardAfterSalesDto AfterSales { get; set; } = new();
}


// After-Sales Registration (showrooms) : live, except Earned /
// Renewed / Transferred (of the period)
public class RegistrationDashboardAfterSalesDto
{
    // false : the After-Sales tables are not there yet (run the
    // two Engine scripts)
    public bool Ready { get; set; }

    public int DueSoonDays { get; set; } = 30;

    // tokens running out within DueSoonDays, no renewal open
    public int DueSoon { get; set; }

    // tokens already run out, no renewal open
    public int Overdue { get; set; }

    // renewals collected, BRTA paid or renewed (not handed over)
    public int RenewalsOpen { get; set; }

    // transfers collected, BRTA paid or completed (not handed over)
    public int TransfersOpen { get; set; }

    // still in the two Collection Accounts : collected - paid to
    // BRTA - moved to income, of the open jobs
    public decimal Held { get; set; }

    // service charges moved to income in the period
    public decimal Earned { get; set; }

    public int Renewed { get; set; }

    public int Transferred { get; set; }
}


public class RegistrationDashboardBranchDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;
}


// One tile of the pipeline
public class RegistrationDashboardStageDto
{
    // NotTaken / Collecting / ReadyForBrta / Processing /
    // SubmittedToBrta / RegistrationCompleted / Delivered /
    // Cancelled
    public string Key { get; set; } = string.Empty;

    public string Step { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public int Count { get; set; }

    public string Note { get; set; } = string.Empty;

    // past the Expected Days of Stage Timings
    public int Overdue { get; set; }

    // grey / amber / blue / teal / green / red
    public string Tone { get; set; } = "grey";

    // the page the tile opens
    public string Link { get; set; } = string.Empty;
}


public class RegistrationDashboardTodoDto
{
    public string Key { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    public int Count { get; set; }

    // 0 : no money
    public decimal Amount { get; set; }

    public string PageName { get; set; } = string.Empty;

    public string Link { get; set; } = string.Empty;

    // blue / teal / green / amber / red / purple
    public string Tone { get; set; } = "blue";
}


public class RegistrationDashboardMoneyDto
{
    // still with the company for registrations not completed :
    // received - paid to BRTA (fees, tips) - refunded - forfeited
    public decimal Held { get; set; }

    public int HeldChassis { get; set; }

    public decimal FeesDue { get; set; }

    public decimal TipsDue { get; set; }

    public decimal CommissionDue { get; set; }

    public decimal DuesToCollect { get; set; }

    public decimal CancelledBalance { get; set; }

    // of the period
    public decimal Surplus { get; set; }

    public decimal Forfeited { get; set; }
}


public class RegistrationDashboardLateDto
{
    public Guid ProfilePublicId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string StageName { get; set; } = string.Empty;

    public int Days { get; set; }

    public int Expected { get; set; }

    public string NextStep { get; set; } = string.Empty;

    public string Link { get; set; } = string.Empty;
}


public class RegistrationDashboardMonthDto
{
    // Jun 2026
    public string Label { get; set; } = string.Empty;

    public int Sold { get; set; }

    public int ByDealer { get; set; }

    public int ByCustomer { get; set; }
}


public class RegistrationDashboardTypeDto
{
    public string Name { get; set; } = string.Empty;

    public int Count { get; set; }
}


public interface IRegistrationDashboardRepository
{
    // branchId 0 = all; period : month (default) / fy / 30d
    Task<RegistrationDashboardDto> GetAsync(long branchId, DateOnly from, DateOnly to, long userId);
}
