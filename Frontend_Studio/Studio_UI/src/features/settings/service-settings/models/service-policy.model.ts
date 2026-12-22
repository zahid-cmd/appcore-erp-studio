/* ============================================================
   Constants
============================================================ */

export const SERVICE_TYPES:
    readonly string[] =
[
    'Free',
    'Paid'
];

// Warranty is kept in years (industry standard); 1 year = 365
// days, as the server uses for the free service check
export const DAYS_PER_YEAR:
    number =
    365;


/* ============================================================
   Service Policy Schedule (one service position)
   Due IntervalDays after the previous service (row 1 : after
   the sale date). Km is reference only.
============================================================ */

export interface ServicePolicySchedule
{
    ServicePolicyScheduleId:
        number;

    SequenceNo:
        number;

    // Free / Paid
    ServiceType:
        string;

    ServiceTypeNo:
        number;

    // e.g. "4th Free Service"
    ServiceName:
        string;

    IntervalDays:
        number;

    IntervalKm:
        number;

    GraceDays:
        number;

    // Owner 2026-12-04 : the price is set on the policy.
    // Free -> Brand Reimbursement, Paid -> Customer Charge
    Amount:
        number;
}


/* ============================================================
   Service Policy
   One policy per brand, declared first (only brands with a
   policy can get a Brand Services category). Holds the warranty
   limit for free services and the required schedule template.
============================================================ */

export interface ServicePolicy
{
    ServicePolicyId:
        number;
    // The id used in links and API calls (uuid v7)
    PublicId?: string;

    PolicyCode:
        string;

    //===========================================================
    // Brand
    //===========================================================

    BrandManagementId:
        number;

    BrandName?:
        string;

    //===========================================================
    // Warranty Limit (free services only)
    //===========================================================

    // Years (industry standard)
    WarrantyYears:
        number;

    WarrantyKm:
        number;

    // General Service follow-up (owner 2026-12-05) : every this
    // long after the schedule ends, for FollowUpYears from the sale
    GeneralServiceInterval:
        number;

    // Days / Months
    GeneralServiceUnit:
        string;

    FollowUpYears:
        number;

    // The charge of a General Service of the brand (owner
    // 2026-12-06) : put on the job by Job Card Opening. 0 : none
    GeneralServiceCharge:
        number;

    // The General Service of the brand (owner 2026-12-10) : one
    // Customized Service, put on a General Service job by Job Card
    // Opening at its Service Charge. It replaces the typed charge
    // above. 0 / null : none
    GeneralCustomizedServiceId?:
        number | null;

    //===========================================================
    // Schedule (+ counts taken from it)
    //===========================================================

    FreeServiceCount:
        number;

    PaidServiceCount:
        number;

    Schedules:
        ServicePolicySchedule[];

    //===========================================================
    // Associated Ledger (free service claim receivable)
    // Name = "<Sub Group Name> - <Brand Name>", built live
    //===========================================================

    AssociatedSubGroupId:
        number;

    AssociatedSubGroupCode?:
        string;

    AssociatedSubGroupName?:
        string;

    AssociatedLedgerCode:
        string;

    AssociatedLedgerName:
        string;

    // Claim Cut Account (owner 2026-12-11) : what the brand cuts off
    // a free service claim is posted to it
    ClaimCutLedgerCode?:
        string;

    ClaimCutLedgerName?:
        string;

    //===========================================================
    // Configuration / Status
    //===========================================================

    Remarks:
        string;

    IsActive:
        boolean;
}


/* ============================================================
   Create / Update
============================================================ */

export interface CreateServicePolicy
{
    PolicyCode:
        string;

    BrandManagementId:
        number;

    WarrantyYears:
        number;

    WarrantyKm:
        number;

    // General Service follow-up (owner 2026-12-05) : every this
    // long after the schedule ends, for FollowUpYears from the sale
    GeneralServiceInterval:
        number;

    // Days / Months
    GeneralServiceUnit:
        string;

    FollowUpYears:
        number;

    // The charge of a General Service of the brand (owner
    // 2026-12-06) : put on the job by Job Card Opening. 0 : none
    GeneralServiceCharge:
        number;

    // The General Service of the brand (owner 2026-12-10) : one
    // Customized Service, put on a General Service job by Job Card
    // Opening at its Service Charge. It replaces the typed charge
    // above. 0 / null : none
    GeneralCustomizedServiceId?:
        number | null;

    FreeServiceCount:
        number;

    PaidServiceCount:
        number;

    Schedules:
        ServicePolicySchedule[];

    AssociatedSubGroupId:
        number;

    AssociatedLedgerCode:
        string;

    AssociatedLedgerName:
        string;

    // Claim Cut Account (owner 2026-12-11) : what the brand cuts off
    // a free service claim is posted to it
    ClaimCutLedgerCode?:
        string;

    ClaimCutLedgerName?:
        string;

    Remarks:
        string;

    IsActive:
        boolean;
}


export interface UpdateServicePolicy
extends CreateServicePolicy
{
    ServicePolicyId:
        number;
}


/* ============================================================
   Defaults
============================================================ */

export interface ServicePolicySubGroupOption
{
    AccountSubGroupId:
        number;

    SubGroupCode:
        string;

    SubGroupName:
        string;

    GroupName:
        string;

    ClassName:
        string;
}


export interface ServicePolicyBrandOption
{
    BrandManagementId:
        number;

    BrandName:
        string;

    BrandActive:
        boolean;

    // Set when the brand already has a policy
    ServicePolicyId:
        number | null;
}


export interface ServicePolicyDefaults
{
    Code:
        string;

    DefaultSubGroupId:
        number;

    // True once a policy exists : every policy uses the same
    // Associated Sub Group
    IsSubGroupFixed:
        boolean;

    // Next Associated Ledger Code under DefaultSubGroupId
    NextLedgerCode:
        string;

    SubGroups:
        ServicePolicySubGroupOption[];

    Brands:
        ServicePolicyBrandOption[];

    // The Customized Services the General Service is picked from
    GeneralServices?:
        ServicePolicyGeneralServiceOption[];
}

export interface ServicePolicyGeneralServiceOption
{
    // The brand of the service; null : a row made before brands
    BrandManagementId?:
        number | null;

    CustomizedServiceId:
        number;

    ServiceCode:
        string;

    ServiceName:
        string;

    ServiceCharge:
        number;

    StandardMinutes:
        number;

    IsActive:
        boolean;
}