//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.ServiceSettings;


//===============================================================
// Customized Services
//
// A dealer-level service (any brand) at one fixed charge, under a
// "Customized Services" Service Sub Category of a Differential
// Services category. Owns one income General Ledger, created /
// renamed / (de)activated / deleted / restored with it.
//===============================================================

public class CustomizedServices
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long CustomizedServiceId
    {
        get;
        set;
    }


    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; } = Guid.CreateVersion7();


    //===========================================================
    // Basic Information
    //===========================================================

    // OCS-001-001-00001 (central CodeGenerator), assigned on create
    public string ServiceCode
    {
        get;
        set;
    } = string.Empty;


    // A Customized Services sub category (locked after saving)
    public long ServiceSubCategoryId
    {
        get;
        set;
    }


    // The motorbike brand of the service (owner 2026-12-10) : a
    // must, locked after saving. The Service Name is built from the
    // sub category and the brand, never typed. null : a row made
    // before that
    public long? BrandManagementId
    {
        get;
        set;
    }


    // Typed, unique among live rows (no brand : dealer level)
    public string ServiceName
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Rate & Time
    //===========================================================

    // Standard Time (Minutes), 1 - 1440
    public int StandardMinutes
    {
        get;
        set;
    }


    // Fixed charge for the service
    public decimal ServiceCharge
    {
        get;
        set;
    }


    //===========================================================
    // Income Ledger (General Ledger under the sub category's sub group)
    //===========================================================

    // GLR-ccc-ggg-sss-nnnnn, created on create
    public string IncomeLedgerCode
    {
        get;
        set;
    } = string.Empty;


    // Always equal to the Service Name
    public string IncomeLedgerName
    {
        get;
        set;
    } = string.Empty;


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