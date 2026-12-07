//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Status DTO
//===============================================================

public class MembershipStatusDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long MembershipId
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
    // Display
    //===========================================================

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


    public string PolicyCode
    {
        get;
        set;
    } = string.Empty;


    public string CustomerCode
    {
        get;
        set;
    } = string.Empty;


    public string CustomerName
    {
        get;
        set;
    } = string.Empty;


    public string CustomerType
    {
        get;
        set;
    } = string.Empty;


    public string MotorBikeName
    {
        get;
        set;
    } = string.Empty;


    public int UsedCount
    {
        get;
        set;
    }


    // Lapsed free services
    public int MissedCount
    {
        get;
        set;
    }


    // Free services left (Available + Upcoming)
    public int RemainingCount
    {
        get;
        set;
    }


    // The next open free service (0 : none)
    public int NextServiceNo
    {
        get;
        set;
    }


    public DateOnly? NextDueDate
    {
        get;
        set;
    }


    public DateOnly? NextFromDate
    {
        get;
        set;
    }


    public DateOnly? NextToDate
    {
        get;
        set;
    }


    // Available / Upcoming / In Job ("" : none)
    public string NextState
    {
        get;
        set;
    } = string.Empty;


    // Pending : every field; otherwise remarks / status only
    public bool IsEditable
    {
        get;
        set;
    }


    // Only filled by Get By Id
    public List<MembershipFreeServiceDto> FreeServices
    {
        get;
        set;
    } = new();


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

    // The card was Complimentary (fee 0; Inbound only)
    public bool IsComplimentary
    {
        get;
        set;
    }


    // Given with a bike sale; its bike is not delivered yet (no
    // period : Start / Expiry come with the delivery, 2026-12-04)
    public bool GivenWithSale
    {
        get;
        set;
    }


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


    // The card picture
    public string CardDesign
    {
        get;
        set;
    } = "Gold";


    public int CardRank
    {
        get;
        set;
    }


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


    // Start + validity - 1 day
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


    public int MissedServiceGraceDays
    {
        get;
        set;
    }


    public int EarlyAllowanceDays
    {
        get;
        set;
    }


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


//===============================================================
// One free service (owner 2026-11-30 : no windows; worked out from
// the used services, see MembershipFreeServices)
//===============================================================

public class MembershipFreeServiceDto
{
    public int ServiceNo
    {
        get;
        set;
    }


    public DateOnly DueDate
    {
        get;
        set;
    }


    // Due - Early Allowance
    public DateOnly FromDate
    {
        get;
        set;
    }


    // Due + Grace (then it lapses)
    public DateOnly ToDate
    {
        get;
        set;
    }


    // Taken / In Job / Available / Upcoming / Lapsed / Out of Period
    public string State
    {
        get;
        set;
    } = string.Empty;


    // The dates move with the day an earlier service is taken
    public bool IsEstimate
    {
        get;
        set;
    }


    public DateOnly? UsedDate
    {
        get;
        set;
    }


    public string JobCardNo
    {
        get;
        set;
    } = string.Empty;


    public string InvoiceNo
    {
        get;
        set;
    } = string.Empty;


    // Paid the job's paid regular service (Convert)
    public bool IsConverted
    {
        get;
        set;
    }
}
