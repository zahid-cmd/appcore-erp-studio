//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ClientSettings;


//===============================================================
// Update Customer Profiles DTO
//
// CustomerType Outside -> Inbound converts the customer (new CIB
// code, old code kept); Inbound -> Outside is refused.
//===============================================================

public class UpdateCustomerProfilesDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long CustomerId
    {
        get;
        set;
    }


    //===========================================================
    // Customer Information
    //===========================================================

    // Inbound (our bike customers) / Outside (service only)
    public string CustomerType
    {
        get;
        set;
    } = "Inbound";


    // CIB-000001 (Inbound) / COS-000001 (Outside), central CodeGenerator
    public string CustomerCode
    {
        get;
        set;
    } = string.Empty;


    // The COS code of an Outside customer converted to Inbound, else ''
    public string PreviousCode
    {
        get;
        set;
    } = string.Empty;


    // Typed, single spaces
    public string CustomerName
    {
        get;
        set;
    } = string.Empty;


    // "<Customer Name> - <Phone 1>" : shown everywhere, the ledger's name
    public string DisplayName
    {
        get;
        set;
    } = string.Empty;


    // Inbound only
    public string FatherName
    {
        get;
        set;
    } = string.Empty;


    // Inbound only
    public string MotherName
    {
        get;
        set;
    } = string.Empty;


    // Sex (owner 2026-11-24) : Male / Female / Third Gender, '' = not
    // given; Inbound individual and Outside (not Corporate). Printed
    // on BRTA Form-17 (10) and the Owner's Particulars sheet (7)
    public string Gender
    {
        get;
        set;
    } = string.Empty;


    // "YYYY-MM-DD" or ''
    public string DateOfBirth
    {
        get;
        set;
    } = string.Empty;


    // /uploads/customer-photos/... ('' when none)
    public string PhotoPath
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Contact
    //===========================================================

    // 11 digits starting 01, digits only; unique among live customers
    public string Phone1
    {
        get;
        set;
    } = string.Empty;


    // Optional, same format, not unique
    public string Phone2
    {
        get;
        set;
    } = string.Empty;


    // Optional
    public string Email
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Identity & Address
    //===========================================================

    // Inbound : required, 10 / 13 / 17 digits, unique among live Inbound customers
    public string NidNo
    {
        get;
        set;
    } = string.Empty;


    // Inbound only, optional
    public string DrivingLicenseNo
    {
        get;
        set;
    } = string.Empty;


    // Inbound : required; Outside : optional
    public string PresentAddress
    {
        get;
        set;
    } = string.Empty;


    // Inbound only
    public string PermanentAddress
    {
        get;
        set;
    } = string.Empty;


    // Inbound only (bike registration)
    public string RegistrationAddress
    {
        get;
        set;
    } = string.Empty;


    // Optional, a Location (General Settings)
    public long? LocationId
    {
        get;
        set;
    }


    //===========================================================
    // Accounts
    //===========================================================

    // GLR-ccc-ggg-sss-nnnnn under SUB-002-002-005 Trade Receivables
    public string ReceivableLedgerCode
    {
        get;
        set;
    } = string.Empty;


    // Always equal to the Display Name
    public string ReceivableLedgerName
    {
        get;
        set;
    } = string.Empty;


    // 0 = cash only
    public decimal CreditLimit
    {
        get;
        set;
    }


    // Stop Sale Until Due Cleared (owner 2026-12-01) : while the
    // customer owes anything, no sale at all (cash too), at any
    // branch. OFF : only new credit is refused while he owes.
    // null (an older page, a sales page) : kept as it is
    public bool? StopSaleOnDue
    {
        get;
        set;
    }


    // Walk-in tag : can only be cleared here (false); null = keep
    // it as it is; converting to Inbound clears it
    public bool? IsWalkIn
    {
        get;
        set;
    }

    // Corporate / Institution (Inbound only) : no NID, Date of
    // Birth, Father's / Mother's Name; TIN and BIN instead
    // (optional). Such a customer may buy on a Corporate sale (MB).
    public bool IsCorporate
    {
        get;
        set;
    }


    // Corporate only, optional : 12 digits
    public string TinNo
    {
        get;
        set;
    } = string.Empty;


    // Corporate only, optional : 9 or 13 digits
    public string BinNo
    {
        get;
        set;
    } = string.Empty;


    // Corporate only : the company's contact person (CAPITAL
    // LETTERS) and that person's NID (optional, 10 / 13 / 17
    // digits, not unique)
    public string ContactPersonName
    {
        get;
        set;
    } = string.Empty;


    public string ContactPersonNid
    {
        get;
        set;
    } = string.Empty;



    //===========================================================
    // Remarks & Status
    //===========================================================

    public string Remarks
    {
        get;
        set;
    } = string.Empty;


    public bool IsActive
    {
        get;
        set;
    } = true;
}