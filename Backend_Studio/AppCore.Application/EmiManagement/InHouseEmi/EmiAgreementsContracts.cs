//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EmiManagement.InHouseEmi;

//===============================================================
// EMI Agreements (EMI Management > In-House EMI, hand-written
// page) : the agreement of an In-House EMI sale and its
// instalments. Made by posting the Sales Invoice : the page only
// reads.
//===============================================================

public class EmiAgreementInstalmentDto
{
    public int InstalmentNo { get; set; }

    public string DueDate { get; set; } = string.Empty;

    public decimal Principal { get; set; }

    public decimal Interest { get; set; }

    public decimal Amount { get; set; }

    // Principal + interest collected
    public decimal Paid { get; set; }

    public decimal PenaltyPaid { get; set; }

    public decimal Balance { get; set; }

    public string PaidDate { get; set; } = string.Empty;

    // Due / Overdue / Partly Paid / Paid / Cancelled
    public string Status { get; set; } = string.Empty;

    // Days after the due date (0 = not late)
    public int DaysLate { get; set; }

    // The late penalty as of today, not collected yet
    public decimal PenaltyDue { get; set; }
}

public class EmiAgreementDto
{
    public Guid PublicId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string AgreementDate { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string PlanCode { get; set; } = string.Empty;

    public string PlanName { get; set; } = string.Empty;

    public string InterestMethod { get; set; } = string.Empty;

    public decimal InterestRate { get; set; }

    // Lump Sum : Tk LumpInterestAmount a month for each Tk
    // LumpBaseAmount; Proportionate / FullSlab
    public decimal LumpBaseAmount { get; set; }

    public decimal LumpInterestAmount { get; set; }

    public string LumpBasis { get; set; } = string.Empty;

    public string PenaltyType { get; set; } = string.Empty;

    public decimal PenaltyValue { get; set; }

    public int GraceDays { get; set; }

    public decimal RebatePercent { get; set; }

    public decimal InvoiceTotal { get; set; }

    public decimal DownPayment { get; set; }

    public decimal FinancedAmount { get; set; }

    public int Months { get; set; }

    public decimal InstalmentAmount { get; set; }

    public decimal InterestTotal { get; set; }

    // Financed + interest
    public decimal TotalPayable { get; set; }

    public string FirstDueDate { get; set; } = string.Empty;

    public string LastDueDate { get; set; } = string.Empty;

    // Principal + interest collected, and what is left of them
    public decimal Paid { get; set; }

    public decimal PenaltyPaid { get; set; }

    public decimal Balance { get; set; }

    // Instalments past their due date and not fully paid
    public int OverdueCount { get; set; }

    public decimal OverdueAmount { get; set; }

    // Interest given up by an early close
    public decimal InterestRebated { get; set; }

    // The principal not collected yet (what a reschedule spreads)
    public decimal PrincipalBalance { get; set; }

    // The oldest overdue instalment : days after its due date
    public int MaxDaysLate { get; set; }

    // The late penalty as of today, not collected yet
    public decimal PenaltyDue { get; set; }

    public int PaidCount { get; set; }

    // The next instalment that waits ('' = none)
    public string NextDueDate { get; set; } = string.Empty;

    // Active / Overdue / Closed / Cancelled
    public string Status { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    // Filled on one agreement only
    public List<EmiAgreementInstalmentDto> Instalments { get; set; } = new();
}

// Reschedule (step 5) : what is unpaid goes on new instalments
public class RescheduleEmiAgreementDto
{
    // The new instalments
    public int Months { get; set; }

    // yyyy-MM-dd : the due date of the first new instalment
    public string FirstDueDate { get; set; } = string.Empty;

    public string Reason { get; set; } = string.Empty;
}

public interface IEmiAgreementsRepository
{
    Task<List<EmiAgreementDto>> GetListAsync();

    Task<EmiAgreementDto> GetAsync(Guid publicId);

    // The unpaid instalments are replaced by new ones
    Task RescheduleAsync(Guid publicId, RescheduleEmiAgreementDto dto, long userId);
}
