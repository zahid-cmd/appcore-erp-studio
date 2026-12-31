//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.SalesOperations.MotorBikeSales;

//===============================================================
// Sales Operations Dashboard (the module's own dashboard; owner
// 2027-01-01). Hand-written, NEVER run Code Sync. Read only.
// Motor bike showroom sales only : spare parts and accessories
// sales belong to the dashboards of their own modules.
//===============================================================

// Sales By Type : Cash / Credit / Credit Card EMI / In-House EMI
public class SalesDashboardTypeDto
{
    public string Label { get; set; } = string.Empty;

    public decimal Units { get; set; }

    public decimal Value { get; set; }
}

// Top Models : sold in the range, with the stock in hand now
public class SalesDashboardModelDto
{
    public string Name { get; set; } = string.Empty;

    public decimal Units { get; set; }

    public int Stock { get; set; }
}

// Needs Attention : one row, opens the list page of its kind
public class SalesDashboardAttentionDto
{
    // Unposted / Waiting / Due / Return
    public string Kind { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    public int Days { get; set; }

    // invoices / deliveries / dues / returns
    public string Page { get; set; } = string.Empty;
}

public class SalesDashboardDto
{
    public string From { get; set; } = string.Empty;

    public string To { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;

    // the branch the figures are of ; "All Branches" for a
    // Corporate Office branch
    public string BranchName { get; set; } = string.Empty;

    public bool AllBranches { get; set; }

    //-----------------------------------------------------------
    // Row 1
    //-----------------------------------------------------------

    public decimal SoldToday { get; set; }

    public decimal SoldRange { get; set; }

    // the calendar month before the month of To
    public decimal SoldLastMonth { get; set; }

    public string LastMonthLabel { get; set; } = string.Empty;

    // posted returns in the range (a take-back is not a return)
    public decimal ReturnedRange { get; set; }

    // bike value : invoice total less registration and
    // membership fees (VAT inside)
    public decimal ValueToday { get; set; }

    public decimal ValueRange { get; set; }

    // Receipt Vouchers that carry a motor bike invoice or booking
    // number
    public decimal CollectedToday { get; set; }

    public decimal CollectedRange { get; set; }

    // Branch cash (every source), told for one branch only
    public bool CashKnown { get; set; }

    public decimal CashInHand { get; set; }

    public decimal CashCollectedToday { get; set; }

    public decimal CashRemittedToday { get; set; }

    public decimal CashMotorBikeToday { get; set; }

    //-----------------------------------------------------------
    // Row 2 : the pipeline
    //-----------------------------------------------------------

    public int OpenQuotations { get; set; }

    public int ExpiredQuotations { get; set; }

    public int OpenBookings { get; set; }

    public decimal BookingAdvance { get; set; }

    public int PendingDelivery { get; set; }

    public int DeliveredRange { get; set; }

    //-----------------------------------------------------------
    // Row 3
    //-----------------------------------------------------------

    public List<SalesDashboardTypeDto> Types { get; set; } = new();

    public List<SalesDashboardModelDto> Models { get; set; } = new();

    public List<SalesDashboardAttentionDto> Attention { get; set; } = new();

    // Receivable Against Sales, Motor Bikes (text, as that page)
    public string DueTotal { get; set; } = string.Empty;

    public int DueInvoices { get; set; }
}

public interface ISalesDashboardRepository
{
    // from / to : yyyy-MM-dd ('' : this month to today) ;
    // workBranchId : the working branch of the user (0 : not told)
    Task<SalesDashboardDto> GetAsync(string? from, string? to, long workBranchId);
}
