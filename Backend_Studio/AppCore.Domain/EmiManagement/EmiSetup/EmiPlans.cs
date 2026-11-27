//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.EmiManagement.EmiSetup;

//===============================================================
// EMI Plans (EMI Management > EMI Setup, hand-written page :
// NEVER run Code Sync for it; table made by EmiPlans_Engine.sql)
//
//   EmiPlans  EPL-001  the rules of the company's own instalments
//                      (In-House EMI). Picked on the Sales Invoice.
//
//   Interest  Flat      on the whole financed amount for the whole
//                       time
//             Reducing  on what is still unpaid each month
//             None      the amount is only divided
//   Penalty   None / Fixed (Tk for each late instalment) / Percent
//             (percent a month on the late instalment), after the
//             grace days
//===============================================================

public class EmiPlans
{
    public long EmiPlanId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // Flat / Reducing / LumpSum / None
    public string InterestMethod { get; set; } = "Flat";

    // Percent a year
    public decimal InterestRate { get; set; }

    // Lump Sum : Tk LumpInterestAmount a month for each Tk
    // LumpBaseAmount; Proportionate / FullSlab
    public decimal LumpBaseAmount { get; set; }

    public decimal LumpInterestAmount { get; set; }

    public string LumpBasis { get; set; } = "Proportionate";

    // The instalments a sale may take
    public int MinMonths { get; set; } = 3;

    public int MaxMonths { get; set; } = 12;

    // The least down payment, of the price
    public decimal MinDownPaymentPercent { get; set; }

    // Percent (of the price) / Fixed (Tk)
    public string DownPaymentType { get; set; } = "Percent";

    // The least down payment in Tk, when the type is Fixed
    public decimal MinDownPaymentAmount { get; set; }

    // None / Fixed / Percent
    public string PenaltyType { get; set; } = "None";

    // Fixed : Tk for each late instalment; Percent : a month
    public decimal PenaltyValue { get; set; }

    // Days after the due date before the penalty
    public int GraceDays { get; set; }

    // Early closing : percent of the interest not yet due given up
    public decimal RebatePercent { get; set; } = 100;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}
