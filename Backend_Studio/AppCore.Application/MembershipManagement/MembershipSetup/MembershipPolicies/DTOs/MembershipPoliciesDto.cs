//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.MembershipManagement.MembershipSetup;


//===============================================================
// Membership Policies DTO
//===============================================================

public class MembershipPoliciesDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long MembershipPolicyId
    {
        get;
        set;
    }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId
    {
        get;
        set;
    }


    //===========================================================
    // Policy Information
    //===========================================================

    public string PolicyCode
    {
        get;
        set;
    } = string.Empty;


    public long MembershipCardId
    {
        get;
        set;
    }


    public string CardCode
    {
        get;
        set;
    } = string.Empty;


    public string CardName
    {
        get;
        set;
    } = string.Empty;


    public int CardRank
    {
        get;
        set;
    }


    // The card's look (Silver / Gold / ...), for its picture
    public string CardDesign
    {
        get;
        set;
    } = "Gold";


    public bool CardIsActive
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


    // 0 - 100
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
    // Free Services (fixed windows from the membership start)
    //===========================================================

    // 0 - 99 per validity period (0 = none)
    public int FreeServiceCount
    {
        get;
        set;
    }


    // Length of each window (0 when no free services)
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


    // Grace days after each service's due date (0 - 365)
    public int MissedServiceGraceDays
    {
        get;
        set;
    }


    // Days before each service's due date it may already be taken (0 - 365)
    public int EarlyAllowanceDays
    {
        get;
        set;
    }


    // Not used since 2026-11-30 (always 0)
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