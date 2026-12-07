//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Status (one membership period of one bike)
//
// Enrolled here; activated by Membership Fees Collection (or at
// once when the fee is 0). Free services : fixed windows in
// MembershipServiceWindows.
//===============================================================

public class MembershipStatus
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

    public long MembershipId
    {
        get;
        set;
    }


    //===========================================================
    // Membership
    //===========================================================

    // MEM-000001 (central CodeGenerator), assigned on create
    public string MembershipNo
    {
        get;
        set;
    } = string.Empty;


    // Enrollment / Renewal / Upgrade
    public string EntryType
    {
        get;
        set;
    } = string.Empty;


    // The membership renewed / upgraded (renewal / upgrade)
    public long? PreviousMembershipId
    {
        get;
        set;
    }


    public long MembershipCardId
    {
        get;
        set;
    }


    // The card's policy at enrollment
    public long MembershipPolicyId
    {
        get;
        set;
    }


    // Customer Profiles (Inbound or Outside)
    public long CustomerId
    {
        get;
        set;
    }


    //===========================================================
    // Motor Bike
    //===========================================================

    // Placeholder : linked when Customer Vehicles is built
    public long? CustomerVehicleId
    {
        get;
        set;
    }


    // Product Settings > Motor Bikes
    public long MotorBikeId
    {
        get;
        set;
    }


    // UPPERCASE; one open membership per chassis
    public string ChassisNo
    {
        get;
        set;
    } = string.Empty;


    public string EngineNo
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Assignment (owner 2026-11-30)
    //===========================================================

    // Inbound (sold by us : from the sales invoice) / Outside (typed)
    public string CustomerType
    {
        get;
        set;
    } = "Inbound";


    // The card was Complimentary (fee 0; Inbound only)
    public bool IsComplimentary
    {
        get;
        set;
    }


    // Given with a bike sale (the card picked on the Sales Invoice
    // - MB, owner 2026-12-04; Membership_OnSale.sql)
    public bool GivenWithSale
    {
        get;
        set;
    }


    // ... and its bike is not delivered yet : no period. Start and
    // Expiry are set on the delivery date; never Active before it
    public bool AwaitingDelivery
    {
        get;
        set;
    }


    // Inbound : the Motor Bike sales invoice and its chassis line
    public long? SalesInvoiceId
    {
        get;
        set;
    }


    public long? SalesInvoiceLineId
    {
        get;
        set;
    }


    public string SalesInvoiceNo
    {
        get;
        set;
    } = string.Empty;


    public string CustomerPhone
    {
        get;
        set;
    } = string.Empty;


    // Inbound : the invoice date; Outside : typed on Add
    public DateOnly? PurchaseDate
    {
        get;
        set;
    }


    // "SI-000123" / "Entered"
    public string PurchaseDateSource
    {
        get;
        set;
    } = string.Empty;


    // The latest posted service invoice of the chassis, else typed on Add
    public DateOnly? LastServiceDate
    {
        get;
        set;
    }


    // "SVI-000045" / "Entered"
    public string LastServiceSource
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Period & Fee
    //===========================================================

    public DateOnly EnrollmentDate
    {
        get;
        set;
    }


    public DateOnly StartDate
    {
        get;
        set;
    }


    // Start + validity - 1 day (+ carried-over windows on upgrade)
    public DateOnly ExpiryDate
    {
        get;
        set;
    }


    // Enrollment / renewal / upgrade fee copied from the policy
    public decimal FeeAmount
    {
        get;
        set;
    }


    // Set by Membership Fees Collection
    public bool FeeCollected
    {
        get;
        set;
    }


    public DateOnly? FeeCollectedDate
    {
        get;
        set;
    }


    //===========================================================
    // Policy values copied at enrollment (later policy edits do not change them)
    //===========================================================

    public int ValidityMonths
    {
        get;
        set;
    }


    public decimal SparePartsDiscountPercent
    {
        get;
        set;
    }


    public decimal LubricantDiscountPercent
    {
        get;
        set;
    }


    public decimal AccessoriesDiscountPercent
    {
        get;
        set;
    }


    public decimal ServiceChargeDiscountPercent
    {
        get;
        set;
    }


    public int FreeServiceCount
    {
        get;
        set;
    }


    // Unused services carried over on upgrade
    public int CarriedServiceCount
    {
        get;
        set;
    }


    public int ServiceInterval
    {
        get;
        set;
    }


    public string ServiceIntervalUnit
    {
        get;
        set;
    } = string.Empty;


    // Grace days after each service's due date (owner 2026-11-30 :
    // per service; the column keeps its old name)
    public int MissedServiceGraceDays
    {
        get;
        set;
    }


    // Days before each service's due date it may already be taken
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
    // Status
    //===========================================================

    // Pending / Active / Expired / Suspended / Cancelled / Renewed / Upgraded
    public string Status
    {
        get;
        set;
    } = string.Empty;


    public string StatusReason
    {
        get;
        set;
    } = string.Empty;


    public DateOnly? StatusDate
    {
        get;
        set;
    }


    public string Remarks
    {
        get;
        set;
    } = string.Empty;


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