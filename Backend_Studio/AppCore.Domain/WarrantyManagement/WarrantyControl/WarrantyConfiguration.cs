//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.WarrantyManagement.WarrantyControl;


//===============================================================
// Warranty Configuration (hand-written page, NO Code
// Synchronization; tables made by WarrantyConfiguration_
// Tables.sql). Three tabs, three tables :
//
//   WarrantyParts       WPT-001  Battery, Motor, Controller ...
//   WarrantyPolicies    WPO-001  per brand (optional model) :
//                                From / To, whole-bike period +
//                                km, terms, exclusions
//   WarrantyCoverages   WCV-001  part-level warranty of a policy
//===============================================================


//===============================================================
// Warranty Parts : the parts a coverage can name
//===============================================================

public class WarrantyParts
{
    public long WarrantyPartId { get; set; }

    public Guid PublicId { get; set; }

    // WPT-001 (deleted rows count, never reused)
    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public int DisplayOrder { get; set; }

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


//===============================================================
// Warranty Policies : the warranty of a brand (or one model)
// for a date range; holds the whole-bike period
//===============================================================

public class WarrantyPolicies
{
    public long WarrantyPolicyId { get; set; }

    public Guid PublicId { get; set; }

    // WPO-001
    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public long BrandManagementId { get; set; }

    // Empty = every model of the brand
    public long? BikeModelId { get; set; }

    public DateOnly EffectiveFrom { get; set; }

    // Empty = open-ended
    public DateOnly? EffectiveTo { get; set; }

    // The whole-bike warranty (optional, 2026-12-01 : 0 + '' =
    // not given; the parts carry the warranty)
    public int PeriodValue { get; set; }

    // '' / Days / Months / Years
    public string PeriodUnit { get; set; } = string.Empty;

    public int? KmLimit { get; set; }

    // The brand's warranty contact (2026-12-01), e.g. the hotline
    // "+880 1335-067080" and "9:00 AM - 6:00 PM"
    public string ContactPhone { get; set; } = string.Empty;

    public string ContactHours { get; set; } = string.Empty;

    public string Terms { get; set; } = string.Empty;

    public string Exclusions { get; set; } = string.Empty;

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


//===============================================================
// Warranty Coverages : the warranty of one part under a policy
//===============================================================

public class WarrantyCoverages
{
    public long WarrantyCoverageId { get; set; }

    public Guid PublicId { get; set; }

    // WCV-001
    public string Code { get; set; } = string.Empty;

    public long WarrantyPolicyId { get; set; }

    public long WarrantyPartId { get; set; }

    public int PeriodValue { get; set; }

    // Days / Months / Years
    public string PeriodUnit { get; set; } = string.Empty;

    public int? KmLimit { get; set; }

    public string Notes { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

//===============================================================
// (2026-12-01, WarrantyConfiguration_Rework.sql)
//
// Warranty Coverage Models : the models a coverage row is for. No
// row = every model of the policy. A row for a model wins over the
// all-models row of the same part.
//===============================================================

public class WarrantyCoverageModels
{
    public long WarrantyCoverageModelId { get; set; }

    public long WarrantyCoverageId { get; set; }

    public long BikeModelId { get; set; }
}


//===============================================================
// Warranty Benefits (WBN-001) : the after-sales benefits of a
// policy - Free Services (count from the brand's Service Policy),
// Home Service, Post-Repair Warranty, Roadside Help, Other
//===============================================================

public class WarrantyBenefits
{
    public long WarrantyBenefitId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public long WarrantyPolicyId { get; set; }

    public string BenefitType { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    // How long it lasts (0 + '' = not timed); '' / Hours / Days /
    // Months / Years
    public int PeriodValue { get; set; }

    public string PeriodUnit { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;

    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


//===============================================================
// Warranty Conditions (WCN-001) : Eligibility (must be met for any
// claim) or Exclusion (voids the parts named, or all)
//===============================================================

public class WarrantyConditions
{
    public long WarrantyConditionId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public long WarrantyPolicyId { get; set; }

    // Eligibility / Exclusion
    public string Kind { get; set; } = string.Empty;

    public string RuleText { get; set; } = string.Empty;

    public string Impact { get; set; } = string.Empty;

    // true : the whole warranty; false : the parts in
    // WarrantyConditionParts
    public bool VoidsAllParts { get; set; } = true;

    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class WarrantyConditionParts
{
    public long WarrantyConditionPartId { get; set; }

    public long WarrantyConditionId { get; set; }

    public long WarrantyPartId { get; set; }
}
