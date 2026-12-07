//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.MembershipManagement.MembershipSetup;


//===============================================================
// Update Membership Policies DTO
//
// Policy Code and Membership Card are locked.
//===============================================================

public class UpdateMembershipPoliciesDto
{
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

    public long MembershipCardId
    {
        get;
        set;
    }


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
}