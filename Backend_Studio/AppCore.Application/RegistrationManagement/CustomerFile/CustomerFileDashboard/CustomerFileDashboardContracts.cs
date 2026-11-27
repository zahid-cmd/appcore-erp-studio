//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.CustomerFile;


//===============================================================
// Customer File Dashboard (hand-written page, 2026-11-26; NEVER
// run Code Sync for it). Read only : where the Customer Files
// stand, what waits on someone, the file fees and the trend.
// Every figure opens Customer Files on the right tab.
//
// Live (now) : Open, Ready for Delivery, the To do list, the fees
// pending / due, the oldest open files. Of the period : new
// files, delivered, name transfers, fees collected. The trend :
// the last 6 months.
//===============================================================

public class CustomerFileDashboardDto
{
    // yyyy-MM-dd (Bangladesh time)
    public string Today { get; set; } = string.Empty;

    // month / fy / 30d, and its dates
    public string Period { get; set; } = "month";

    public string PeriodFrom { get; set; } = string.Empty;

    public string PeriodTo { get; set; } = string.Empty;

    public string PeriodText { get; set; } = string.Empty;

    public List<CustomerFileDashboardBranchDto> Branches { get; set; } = new();

    public List<CustomerFileDashboardTileDto> Tiles { get; set; } = new();

    public List<CustomerFileDashboardTodoDto> Todos { get; set; } = new();

    public CustomerFileDashboardMoneyDto Money { get; set; } = new();

    public List<CustomerFileDashboardOldDto> Oldest { get; set; } = new();

    public List<CustomerFileDashboardMonthDto> Months { get; set; } = new();
}


public class CustomerFileDashboardBranchDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;
}


public class CustomerFileDashboardTileDto
{
    public string Key { get; set; } = string.Empty;

    // live / the period text
    public string Step { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public int Count { get; set; }

    public string Note { get; set; } = string.Empty;

    // grey / amber / blue / teal / green / red / purple
    public string Tone { get; set; } = "grey";

    public string Link { get; set; } = string.Empty;
}


public class CustomerFileDashboardTodoDto
{
    public string Key { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    public int Count { get; set; }

    // 0 : no money
    public decimal Amount { get; set; }

    public string PageName { get; set; } = string.Empty;

    public string Link { get; set; } = string.Empty;

    public string Tone { get; set; } = "blue";
}


public class CustomerFileDashboardMoneyDto
{
    // collected in the period (Paid, by its paid date)
    public decimal Collected { get; set; }

    public decimal CollectedNameTransfer { get; set; }

    public decimal CollectedCustody { get; set; }

    // live : waiting to be collected (Pending)
    public decimal Pending { get; set; }

    public int PendingCount { get; set; }

    // live : booked as the customer's due, not collected yet
    public decimal Due { get; set; }

    public int DueCount { get; set; }
}


public class CustomerFileDashboardOldDto
{
    public Guid PublicId { get; set; }

    public string CustomerFileNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string BikeName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    // Open / ReadyForDelivery
    public string Status { get; set; } = string.Empty;

    public string StatusText { get; set; } = string.Empty;

    public string FileDate { get; set; } = string.Empty;

    public int Days { get; set; }

    public string Link { get; set; } = string.Empty;
}


public class CustomerFileDashboardMonthDto
{
    // Jun 2026
    public string Label { get; set; } = string.Empty;

    // files of a sales invoice
    public int Invoice { get; set; }

    // opening files (sold before the system)
    public int Opening { get; set; }

    public int Delivered { get; set; }
}


public interface ICustomerFileDashboardRepository
{
    // branchId 0 = all; period : month (default) / fy / 30d
    Task<CustomerFileDashboardDto> GetAsync(long branchId, string period);
}
