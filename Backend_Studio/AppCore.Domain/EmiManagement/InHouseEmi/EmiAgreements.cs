//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.EmiManagement.InHouseEmi;

//===============================================================
// EMI Agreements (EMI Management > In-House EMI, hand-written
// page : NEVER run Code Sync for it; tables made by
// EmiAgreements_Engine.sql)
//
//   EmiAgreements            EAG-000001  one per In-House EMI
//                            Sales Invoice, made when it is posted
//   EmiAgreementInstalments  its schedule, one row a month
//
// The rules of the EMI Plan are copied to the agreement. Interest
// is not posted at the sale : it is income when an instalment is
// collected.
//===============================================================

public class EmiAgreements
{
    public long EmiAgreementId { get; set; }

    public Guid PublicId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public DateOnly AgreementDate { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // The invoice
    public string InvoicePageType { get; set; } = "MB";

    public long InvoiceId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    // The customer (as on the invoice)
    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ReceivableLedgerCode { get; set; } = string.Empty;

    // The plan and its rules, copied
    public long EmiPlanId { get; set; }

    public string PlanCode { get; set; } = string.Empty;

    public string PlanName { get; set; } = string.Empty;

    public string InterestMethod { get; set; } = "Flat";

    public decimal InterestRate { get; set; }

    // Lump Sum : Tk LumpInterestAmount a month for each Tk
    // LumpBaseAmount; Proportionate / FullSlab
    public decimal LumpBaseAmount { get; set; }

    public decimal LumpInterestAmount { get; set; }

    public string LumpBasis { get; set; } = "Proportionate";

    public string PenaltyType { get; set; } = "None";

    public decimal PenaltyValue { get; set; }

    public int GraceDays { get; set; }

    public decimal RebatePercent { get; set; } = 100;

    // The figures
    public decimal InvoiceTotal { get; set; }

    public decimal DownPayment { get; set; }

    public decimal FinancedAmount { get; set; }

    public int Months { get; set; }

    public decimal InstalmentAmount { get; set; }

    public decimal InterestTotal { get; set; }

    public DateOnly FirstDueDate { get; set; }

    public DateOnly LastDueDate { get; set; }

    // What is collected (EMI Collections)
    public decimal PrincipalPaid { get; set; }

    public decimal InterestPaid { get; set; }

    public decimal PenaltyPaid { get; set; }

    // Interest given up by an early close (already taken off
    // InterestTotal)
    public decimal InterestRebated { get; set; }

    // Active / Closed / Cancelled
    public string Status { get; set; } = "Active";

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

public class EmiAgreementInstalments
{
    public long EmiAgreementInstalmentId { get; set; }

    public long EmiAgreementId { get; set; }

    public int InstalmentNo { get; set; }

    public DateOnly DueDate { get; set; }

    public decimal Principal { get; set; }

    public decimal Interest { get; set; }

    // Principal + Interest
    public decimal Amount { get; set; }

    public decimal PrincipalPaid { get; set; }

    public decimal InterestPaid { get; set; }

    public decimal PenaltyPaid { get; set; }

    public DateOnly? PaidDate { get; set; }

    // Due / Partly Paid / Paid / Cancelled / Rescheduled (replaced
    // by new instalments : its figures are what was paid on it)
    public string Status { get; set; } = "Due";
}
