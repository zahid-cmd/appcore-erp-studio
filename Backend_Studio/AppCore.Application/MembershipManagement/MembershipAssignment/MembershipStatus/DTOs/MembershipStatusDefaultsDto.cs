//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Status Defaults DTO
//===============================================================

public class MembershipStatusDefaultsDto
{
    public string NextMembershipNo
    {
        get;
        set;
    } = string.Empty;


    // yyyy-MM-dd (server date)
    public string Today
    {
        get;
        set;
    } = string.Empty;


    // Active cards with an active policy
    public List<MembershipStatusCardOptionDto> Cards
    {
        get;
        set;
    } = new();


    // Active customer profiles
    public List<MembershipStatusCustomerOptionDto> Customers
    {
        get;
        set;
    } = new();


    // Live motor bikes
    public List<MembershipStatusMotorBikeOptionDto> MotorBikes
    {
        get;
        set;
    } = new();


    // Inbound : the sold bikes, one per chassis (posted Motor Bike
    // sales invoices, not returned / cancelled, no open membership)
    public List<MembershipStatusSoldBikeDto> SoldBikes
    {
        get;
        set;
    } = new();


    public List<string> Statuses
    {
        get;
        set;
    } = new();
}


//===============================================================
// Card with its active policy
//===============================================================

public class MembershipStatusCardOptionDto
{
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


    public string CardDesign
    {
        get;
        set;
    } = "Gold";


    // Complimentary : fee 0, Inbound only
    public bool IsComplimentary
    {
        get;
        set;
    }


    public long MembershipPolicyId
    {
        get;
        set;
    }


    public string PolicyCode
    {
        get;
        set;
    } = string.Empty;


    public int ValidityMonths
    {
        get;
        set;
    }


    public decimal EnrollmentFee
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


    // Outside customers (2026-11-30)
    public decimal OutsideEnrollmentFee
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


    public int FreeServiceCount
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
}


//===============================================================
// Customer option
//===============================================================

public class MembershipStatusSoldBikeDto
{
    public long SalesInvoiceLineId
    {
        get;
        set;
    }


    public long SalesInvoiceId
    {
        get;
        set;
    }


    public string InvoiceNo
    {
        get;
        set;
    } = string.Empty;


    public DateOnly InvoiceDate
    {
        get;
        set;
    }


    public long CustomerId
    {
        get;
        set;
    }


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


    public string CustomerPhone
    {
        get;
        set;
    } = string.Empty;


    public long MotorBikeId
    {
        get;
        set;
    }


    public string ProductCode
    {
        get;
        set;
    } = string.Empty;


    public string ProductName
    {
        get;
        set;
    } = string.Empty;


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


    public DateOnly? LastServiceDate
    {
        get;
        set;
    }


    public string LastServiceInvoiceNo
    {
        get;
        set;
    } = string.Empty;
}


// The latest posted service invoice of a chassis (null = none)
public class MembershipStatusLastServiceDto
{
    public DateOnly? LastServiceDate
    {
        get;
        set;
    }


    public string InvoiceNo
    {
        get;
        set;
    } = string.Empty;
}


public class MembershipStatusCustomerOptionDto
{
    public long CustomerId
    {
        get;
        set;
    }


    public string CustomerCode
    {
        get;
        set;
    } = string.Empty;


    public string DisplayName
    {
        get;
        set;
    } = string.Empty;


    public string CustomerType
    {
        get;
        set;
    } = string.Empty;


    public string Phone
    {
        get;
        set;
    } = string.Empty;
}


//===============================================================
// Motor bike option
//===============================================================

public class MembershipStatusMotorBikeOptionDto
{
    public long MotorBikeId
    {
        get;
        set;
    }


    public string ProductCode
    {
        get;
        set;
    } = string.Empty;


    public string ProductName
    {
        get;
        set;
    } = string.Empty;
}