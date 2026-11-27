//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EmiManagement.EmiControl;

//===============================================================
// EMI Dashboard (EMI Management > EMI Control, hand-written page,
// read only) : In-House EMI now (running agreements, what is
// overdue, what falls due, what was collected this month) and the
// EMI claims the suppliers still owe.
//===============================================================

// An agreement with overdue instalments
public class EmiDashboardOverdueDto
{
    public Guid PublicId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public int Instalments { get; set; }

    public decimal Amount { get; set; }

    // The oldest overdue instalment : days after its due date
    public int DaysLate { get; set; }

    // The late penalty as of today
    public decimal Penalty { get; set; }
}

// An instalment that falls due soon
public class EmiDashboardDueDto
{
    public Guid PublicId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public int InstalmentNo { get; set; }

    public string DueDate { get; set; } = string.Empty;

    public decimal Amount { get; set; }
}

public class EmiDashboardDto
{
    // The business date (yyyy-MM-dd)
    public string Today { get; set; } = string.Empty;

    //-----------------------------------------------------------
    // In-House EMI
    //-----------------------------------------------------------

    public int RunningAgreements { get; set; }

    public int ClosedAgreements { get; set; }

    // Everything left to collect on the running agreements
    public decimal Balance { get; set; }

    public int OverdueAgreements { get; set; }

    public int OverdueInstalments { get; set; }

    public decimal OverdueAmount { get; set; }

    public decimal PenaltyDue { get; set; }

    // Unpaid instalments whose due date is in this month
    public int DueThisMonthCount { get; set; }

    public decimal DueThisMonth { get; set; }

    // Collections of this month (not cancelled)
    public int CollectionsThisMonth { get; set; }

    public decimal CollectedThisMonth { get; set; }

    public decimal InterestThisMonth { get; set; }

    public decimal PenaltyThisMonth { get; set; }

    //-----------------------------------------------------------
    // Credit Card EMI : the claims on the suppliers
    //-----------------------------------------------------------

    // Submitted, not approved yet
    public int ClaimsWaitingCount { get; set; }

    public decimal ClaimsWaiting { get; set; }

    // Approved, money not received in full
    public int ClaimsToReceiveCount { get; set; }

    public decimal ClaimsToReceive { get; set; }

    // The oldest overdue first (20 at most)
    public List<EmiDashboardOverdueDto> Overdue { get; set; } = new();

    // Unpaid instalments due in the next 7 days (20 at most)
    public List<EmiDashboardDueDto> DueSoon { get; set; } = new();
}

public interface IEmiDashboardRepository
{
    Task<EmiDashboardDto> GetAsync();
}
