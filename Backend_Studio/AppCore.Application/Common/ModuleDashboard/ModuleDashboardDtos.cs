//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Common.ModuleDashboard;

//===============================================================
// Module Dashboard (owner 2027-01-01) : the one shape every
// module dashboard answers in, drawn by one shared screen
// (shared\components\layout\module-dashboard). A new module
// dashboard needs its API only. Read only. Hand-written, NEVER
// run Code Sync.
//
// The texts are ready to show (the server formats the figures).
// Page : the address the card or the row opens ('' : nothing).
//===============================================================

// A figure card (row 1) or a stage of the pipeline (row 2)
public class ModuleDashboardTileDto
{
    public string Label { get; set; } = string.Empty;

    public string Value { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    // Font Awesome class (figure cards only)
    public string Icon { get; set; } = string.Empty;

    // the tip : what is counted
    public string Tip { get; set; } = string.Empty;

    public string Page { get; set; } = string.Empty;
}

// One line of a panel
public class ModuleDashboardLineDto
{
    public string Label { get; set; } = string.Empty;

    // the bar : 0 - 100
    public int Share { get; set; }

    public string Value { get; set; } = string.Empty;

    public string Value2 { get; set; } = string.Empty;

    public bool Zero { get; set; }
}

// A panel of row 3 : a list with bars
public class ModuleDashboardPanelDto
{
    public string Title { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    public string Icon { get; set; } = string.Empty;

    // the headers of Value and Value2
    public string Header { get; set; } = string.Empty;

    public string Header2 { get; set; } = string.Empty;

    public List<ModuleDashboardLineDto> Lines { get; set; } = new();

    public string FootLabel { get; set; } = string.Empty;

    public string FootValue { get; set; } = string.Empty;
}

// Needs Attention : one row
public class ModuleDashboardAttentionDto
{
    // the pill at the right and its colour
    public string Kind { get; set; } = string.Empty;

    public string Color { get; set; } = "#64748b";

    public string Title { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    // -1 : no days to tell (a stock alert) : a mark is shown
    public int Days { get; set; }

    public string Page { get; set; } = string.Empty;
}

public class ModuleDashboardDto
{
    public string From { get; set; } = string.Empty;

    public string To { get; set; } = string.Empty;

    // the branch the figures are of ; "All Branches" for a
    // Corporate Office branch
    public string BranchName { get; set; } = string.Empty;

    public bool AllBranches { get; set; }

    // the line at the right of the date range
    public string Info { get; set; } = string.Empty;

    public List<ModuleDashboardTileDto> Figures { get; set; } = new();

    public string PipelineTitle { get; set; } = string.Empty;

    public string PipelineNote { get; set; } = string.Empty;

    // a link at the right of the pipeline header ('' : none)
    public string PipelineLink { get; set; } = string.Empty;

    public string PipelineLinkPage { get; set; } = string.Empty;

    public List<ModuleDashboardTileDto> Stages { get; set; } = new();

    public List<ModuleDashboardPanelDto> Panels { get; set; } = new();

    public string AttentionNote { get; set; } = string.Empty;

    public List<ModuleDashboardAttentionDto> Attention { get; set; } = new();
}

// The Service Operations dashboard
public interface IServiceDashboardRepository
{
    // from / to : yyyy-MM-dd ('' : this month to today) ;
    // workBranchId : the working branch of the user (0 : not told)
    Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId);
}

// The Accessories Operations dashboard
public interface IAccessoriesDashboardRepository
{
    Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId);
}

// The Resale & Exchange dashboard
public interface IResaleDashboardRepository
{
    Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId);
}

// The Registration Management dashboard (the user : the Documents
// Portal rows he may see)
public interface IRegistrationModuleDashboardRepository
{
    Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId, long userId);
}

// The Inventory Management dashboard (cost* : the user has View
// Cost on that type's Inventory Status page)
public interface IInventoryDashboardRepository
{
    Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId, bool costMb, bool costSp, bool costAc);
}

// The Human Resource Management dashboard (canSeePay : the user
// can View Salary Sheets, so the amounts may show)
public interface IHrDashboardRepository
{
    Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId, bool canSeePay);
}
