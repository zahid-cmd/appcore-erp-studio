//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ServiceSettings;


//===============================================================
// Update Service Policy DTO
//===============================================================

public class UpdateServicePolicyDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long ServicePolicyId
    {
        get;
        set;
    }


    //===========================================================
    // Basic Information
    //===========================================================

    // SVP-nnn (preview only, built by the server)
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

    // Number of Free rows (preview only)
    public int FreeServiceCount
    {
        get;
        set;
    }


    // Number of Paid rows (preview only)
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


    // GLR-ccc-ggg-sss-nnnnn, General Ledger pattern (preview only)
    public string AssociatedLedgerCode
    {
        get;
        set;
    } = string.Empty;


    // "<Sub Group Name> - <Brand Name>" (preview only)
    public string AssociatedLedgerName
    {
        get;
        set;
    } = string.Empty;


    // Claim Cut Account (owner 2026-12-11) : what the brand cuts off
    // a free service claim is posted to it ('' : not set)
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
    // Service Schedule (in order; row 1 is due after purchase)
    //===========================================================

    public List<ServicePolicyScheduleDto> Schedules
    {
        get;
        set;
    } = new();
}