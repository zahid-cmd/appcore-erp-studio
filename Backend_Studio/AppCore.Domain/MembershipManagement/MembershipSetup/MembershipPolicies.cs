//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.MembershipManagement.MembershipSetup;


//===============================================================
// Membership Policies
//
// The rules of one membership card : validity, fees, member
// discounts and free services. No ledgers here : fees post to the
// card's Fee Ledger and discounts to its Discount Ledger. Enrollment /
// renewal copy these values, so later edits do not change memberships
// already sold.
//===============================================================

public class MembershipPolicies
{
    // The id used in links and API calls (uuid v7)
    public Guid PublicId
    {
        get;
        set;
    } = Guid.CreateVersion7();

    //===========================================================
    // Primary Key
    //===========================================================

    public long MembershipPolicyId
    {
        get;
        set;
    }


    //===========================================================
    // Policy Information
    //===========================================================

    // MSP-001 (central CodeGenerator), assigned on create
    public string PolicyCode
    {
        get;
        set;
    } = string.Empty;


    // One live policy per card; locked after saving
    public long MembershipCardId
    {
        get;
        set;
    }


    // 1 - 120
    public int ValidityMonths
    {
        get;
        set;
    }


    //===========================================================
    // Fees & Discounts
    //===========================================================

    // >= 0
    public decimal EnrollmentFee
    {
        get;
        set;
    }


    // >= 0
    public decimal RenewalFee
    {
        get;
        set;
    }


    // 0 - 100
    public decimal SparePartsDiscountPercent
    {
        get;
        set;
    }


    // 0 - 100 (lubricants; owner 2026-12-06)
    public decimal LubricantDiscountPercent
    {
        get;
        set;
    }


    // 0 - 100
    public decimal AccessoriesDiscountPercent
    {
        get;
        set;
    }


    // 0 - 100
    public decimal ServiceChargeDiscountPercent
    {
        get;
        set;
    }


    //===========================================================
    // Outside customers (owner 2026-11-30) : the same five figures
    // for an Outside customer; the ones above are for Inbound
    //===========================================================

    public decimal OutsideEnrollmentFee
    {
        get;
        set;
    }


    public decimal OutsideRenewalFee
    {
        get;
        set;
    }


    public decimal OutsideSparePartsDiscountPercent
    {
        get;
        set;
    }


    public decimal OutsideLubricantDiscountPercent
    {
        get;
        set;
    }


    public decimal OutsideAccessoriesDiscountPercent
    {
        get;
        set;
    }


    public decimal OutsideServiceChargeDiscountPercent
    {
        get;
        set;
    }


    //===========================================================
    // Free Services (owner 2026-11-30 : no windows; each next one
    // due Interval after the previous one is taken)
    //===========================================================

    // 0 - 99 per validity period (0 = none)
    public int FreeServiceCount
    {
        get;
        set;
    }


    // Days / months between two free services (0 when none)
    public int ServiceInterval
    {
        get;
        set;
    }


    // Days / Months
    public string ServiceIntervalUnit
    {
        get;
        set;
    } = string.Empty;


    // Grace days after each service's due date (0 - 365; owner
    // 2026-11-30 : per service, the column keeps its old name)
    public int MissedServiceGraceDays
    {
        get;
        set;
    }


    // Days before each service's due date it may already be taken
    // (0 - 365)
    public int EarlyAllowanceDays
    {
        get;
        set;
    }


    // Not used since 2026-11-30 (no missed / rescheduled services)
    public int MaxMissedServices
    {
        get;
        set;
    }


    //===========================================================
    // Remarks
    //===========================================================

    public string Remarks
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Status
    //===========================================================

    public bool IsActive
    {
        get;
        set;
    } = true;


    //===========================================================
    // Soft Delete
    //===========================================================

    public bool IsDeleted
    {
        get;
        set;
    } = false;


    public long? DeletedBy
    {
        get;
        set;
    }


    public DateTime? DeletedDate
    {
        get;
        set;
    }


    //===========================================================
    // Audit Information
    //===========================================================

    public long CreatedBy
    {
        get;
        set;
    }


    public DateTime CreatedDate
    {
        get;
        set;
    }


    public long? ModifiedBy
    {
        get;
        set;
    }


    public DateTime? ModifiedDate
    {
        get;
        set;
    }
}