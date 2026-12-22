//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.ServiceSettings;


//===============================================================
// Service Policy
//
// One policy per brand, declared FIRST : only brands with a policy
// can get a Brand Services category. It holds the warranty limit
// for free services (years or km, whichever comes first) and the
// template of free and paid services (ServicePolicySchedule rows,
// required). After a sale, each vehicle's own schedule will be
// built from it, starting at the sale date; a service taken late
// moves the later services forward from that date.
//
// Saving it creates the brand's Associated Ledger (free service
// claim receivable, "<Sub Group Name> - <Brand Name>") under the
// Associated Sub Group, which is the same for every policy.
// Warranty claims themselves belong to Warranty Management.
//===============================================================

public class ServicePolicy
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long ServicePolicyId
    {
        get;
        set;
    }


    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; } = Guid.CreateVersion7();


    //===========================================================
    // Basic Information
    //===========================================================

    // SVP-nnn
    public string PolicyCode
    {
        get;
        set;
    } = string.Empty;


    // One policy per brand
    public long BrandManagementId
    {
        get;
        set;
    }


    //===========================================================
    // Warranty Limit : every FREE service must be taken within
    // this period or this km, whichever comes first
    //===========================================================

    // Warranty period in years (industry standard), e.g. 3
    public int WarrantyYears
    {
        get;
        set;
    }


    // e.g. 40000
    public int WarrantyKm
    {
        get;
        set;
    }


    //===========================================================
    // General Service (owner 2026-12-05) : after the scheduled
    // services end, the customer is followed up for a general
    // service every this long, up to FollowUpYears from the sale
    // date. 0 : no general service follow-up for the brand
    //===========================================================

    public int GeneralServiceInterval
    {
        get;
        set;
    }


    // Days / Months
    public string GeneralServiceUnit
    {
        get;
        set;
    } = "Months";


    // Total follow-up years, counted from the sale date
    public int FollowUpYears
    {
        get;
        set;
    }


    // The charge of a General Service of the brand (owner
    // 2026-12-06) : put on the job by Job Card Opening. 0 : none
    public decimal GeneralServiceCharge
    {
        get;
        set;
    }


    // The General Service of the brand (owner 2026-12-10) : one
    // Customized Service. Job Card Opening puts it on a General
    // Service job; its rate, standard time and income ledger are
    // the service's. It replaces the typed charge above (kept for
    // the old rows, not used). null : none
    public long? GeneralCustomizedServiceId
    {
        get;
        set;
    }


    //===========================================================
    // Schedule Summary (counted from the schedule rows)
    //===========================================================

    // Number of Free rows
    public int FreeServiceCount
    {
        get;
        set;
    }


    // Number of Paid rows
    public int PaidServiceCount
    {
        get;
        set;
    }


    //===========================================================
    // Associated Ledger (the brand's free service claim receivable)
    //===========================================================

    // Associated Sub Group : one for ALL policies (fixed by the first policy)
    public long AssociatedSubGroupId
    {
        get;
        set;
    }


    // GLR-ccc-ggg-sss-nnnnn, General Ledger pattern
    public string AssociatedLedgerCode
    {
        get;
        set;
    } = string.Empty;


    // "<Sub Group Name> - <Brand Name>" (built live from the current names)
    public string AssociatedLedgerName
    {
        get;
        set;
    } = string.Empty;


    // Claim Cut Account (owner 2026-12-11) : the account that takes
    // what the brand cuts off a free service claim. Picked here, so
    // the posting goes by the setting, not by a name. '' : not set
    public string ClaimCutLedgerCode
    {
        get;
        set;
    } = string.Empty;

    public string ClaimCutLedgerName
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Configuration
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