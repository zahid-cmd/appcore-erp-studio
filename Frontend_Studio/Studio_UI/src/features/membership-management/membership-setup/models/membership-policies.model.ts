/* ============================================================
   Membership Policy

   The rules of one membership card (one live policy per card) :
   validity, fees, member discounts and free services. No ledgers
   here : fees post to the card's Fee Ledger, discounts to its
   Discount Ledger.

   Free services (owner 2026-11-30, no windows) : service 1 due on
   the membership start; each can be taken from due - Early
   Allowance to due + Grace days (MissedServiceGraceDays), then it
   lapses; the next one is due Service Interval after the day the
   previous one was taken (or after its due date when it lapsed).
============================================================ */

export const INTERVAL_UNITS:
    readonly string[] =
[
    'Days',
    'Months'
];


export interface MembershipPolicy
{
    // The id used in links and API calls (uuid v7)
    PublicId?:
        string;

    MembershipPolicyId:
        number;

    // MSP-001
    PolicyCode:
        string;

    // Locked after saving
    MembershipCardId:
        number;

    CardCode:
        string;

    CardName:
        string;

    CardRank:
        number;

    // The card's look, for its picture
    CardDesign?:
        string;

    CardIsActive:
        boolean;

    // 1 - 120
    ValidityMonths:
        number;

    // Fees (>= 0)
    EnrollmentFee:
        number;

    RenewalFee:
        number;

    // Discounts (0 - 100)
    SparePartsDiscountPercent:
        number;

    LubricantDiscountPercent:
        number;

    AccessoriesDiscountPercent:
        number;

    ServiceChargeDiscountPercent:
        number;

    // Outside customers (2026-11-30); the five above are Inbound
    OutsideEnrollmentFee:
        number;
    OutsideRenewalFee:
        number;
    OutsideSparePartsDiscountPercent:
        number;
    OutsideLubricantDiscountPercent:
        number;
    OutsideAccessoriesDiscountPercent:
        number;
    OutsideServiceChargeDiscountPercent:
        number;

    // Free Services
    FreeServiceCount:
        number;

    ServiceInterval:
        number;

    // Days / Months ('' when no free services)
    ServiceIntervalUnit:
        string;

    MissedServiceGraceDays:
        number;

    EarlyAllowanceDays:
        number;

    Remarks:
        string;

    IsActive:
        boolean;
}


/* ============================================================
   Create / Update Membership Policy
============================================================ */

export interface CreateMembershipPolicy
{
    MembershipCardId:
        number;

    ValidityMonths:
        number;

    EnrollmentFee:
        number;

    RenewalFee:
        number;

    SparePartsDiscountPercent:
        number;

    LubricantDiscountPercent:
        number;

    AccessoriesDiscountPercent:
        number;

    ServiceChargeDiscountPercent:
        number;

    // Outside customers (2026-11-30); the five above are Inbound
    OutsideEnrollmentFee:
        number;
    OutsideRenewalFee:
        number;
    OutsideSparePartsDiscountPercent:
        number;
    OutsideLubricantDiscountPercent:
        number;
    OutsideAccessoriesDiscountPercent:
        number;
    OutsideServiceChargeDiscountPercent:
        number;

    FreeServiceCount:
        number;

    ServiceInterval:
        number;

    ServiceIntervalUnit:
        string;

    MissedServiceGraceDays:
        number;

    EarlyAllowanceDays:
        number;

    Remarks:
        string;

    IsActive:
        boolean;
}


export interface UpdateMembershipPolicy
extends CreateMembershipPolicy
{
    MembershipPolicyId:
        number;
}


/* ============================================================
   Membership card option (cards without a live policy)
============================================================ */

export interface MembershipPolicyCardOption
{
    MembershipCardId:
        number;

    CardCode:
        string;

    CardName:
        string;

    CardRank:
        number;

    // The card's look, for its picture
    CardDesign?:
        string;

    IsActive:
        boolean;
}


/* ============================================================
   Membership Policies Defaults
============================================================ */

export interface MembershipPoliciesDefaults
{
    NextPolicyCode:
        string;

    Cards:
        MembershipPolicyCardOption[];

    IntervalUnits:
        string[];
}