/* ============================================================
   Membership (Membership Status page)

   One membership period of one bike, for an Inbound or Outside
   customer. The card's active policy is copied at enrollment.
   Pending until Membership Fees Collection collects the fee
   (Active at once when the fee is 0); Expired automatically after
   the expiry date.

   Free services (owner 2026-11-30, no windows) : worked out by the
   server from the services claimed on job cards. Service 1 due on
   the start date; each can be taken from due - Early Allowance to
   due + Grace days, then it lapses; the next one is due Interval
   after the day the previous one was taken. Nothing is marked here.
   Dates are "yyyy-MM-dd".
============================================================ */

export const MEMBERSHIP_STATUSES:
    readonly string[] =
[
    'Pending',
    'Active',
    'Expired',
    'Suspended',
    'Cancelled',
    'Renewed',
    'Upgraded'
];


// One free service of a membership
export interface MembershipFreeService
{
    ServiceNo:
        number;

    DueDate:
        string;

    // Due - Early Allowance
    FromDate:
        string;

    // Due + Grace (then it lapses)
    ToDate:
        string;

    // Taken / In Job / Available / Upcoming / Lapsed / Out of Period
    State:
        string;

    // The dates move with the day an earlier service is taken
    IsEstimate:
        boolean;

    UsedDate:
        string;

    JobCardNo:
        string;

    InvoiceNo:
        string;

    // Paid the job's paid regular service (Convert)
    IsConverted:
        boolean;
}


export interface Membership
{
    // The id used in links and API calls (uuid v7)
    PublicId?:
        string;

    MembershipId:
        number;

    // MEM-000001
    MembershipNo:
        string;

    // Enrollment / Renewal / Upgrade
    EntryType:
        string;

    MembershipCardId:
        number;

    MembershipPolicyId:
        number;

    CustomerId:
        number;

    // Display
    CardCode:
        string;

    CardName:
        string;

    PolicyCode:
        string;

    CustomerCode:
        string;

    CustomerName:
        string;

    CustomerType:
        string;

    MotorBikeName:
        string;

    UsedCount:
        number;

    MissedCount:
        number;

    // Free services left (Available + Upcoming)
    RemainingCount:
        number;

    // The next open free service (0 : none)
    NextServiceNo:
        number;

    NextDueDate:
        string;

    NextFromDate:
        string;

    NextToDate:
        string;

    // Available / Upcoming / In Job ('' : none)
    NextState:
        string;

    // Pending : every field can change
    IsEditable:
        boolean;

    FreeServices:
        MembershipFreeService[];

    // Motor Bike (Customer Vehicle linked later)
    CustomerVehicleId:
        number | null;

    MotorBikeId:
        number;

    ChassisNo:
        string;

    EngineNo:
        string;

    // Period & Fee
    EnrollmentDate:
        string;

    StartDate:
        string;

    ExpiryDate:
        string;

    FeeAmount:
        number;

    FeeCollected:
        boolean;

    // Policy values copied at enrollment
    ValidityMonths:
        number;

    SparePartsDiscountPercent:
        number;

    LubricantDiscountPercent:
        number;

    AccessoriesDiscountPercent:
        number;

    ServiceChargeDiscountPercent:
        number;

    FreeServiceCount:
        number;

    CarriedServiceCount:
        number;

    ServiceInterval:
        number;

    ServiceIntervalUnit:
        string;

    MissedServiceGraceDays:
        number;

    EarlyAllowanceDays:
        number;

    // Status
    Status:
        string;

    StatusReason:
        string;

    StatusDate:
        string;

    Remarks:
        string;

    // Assignment (owner 2026-11-30)
    IsComplimentary:
        boolean;

    // Given with a bike sale; its bike is not delivered yet (no
    // period : Start / Expiry come with the delivery, 2026-12-04)
    GivenWithSale?:
        boolean;

    AwaitingDelivery?:
        boolean;

    SalesInvoiceId:
        number | null;

    SalesInvoiceLineId:
        number | null;

    SalesInvoiceNo:
        string;

    CustomerPhone:
        string;

    PurchaseDate:
        string;

    PurchaseDateSource:
        string;

    LastServiceDate:
        string;

    LastServiceSource:
        string;

    CardDesign:
        string;

    CardRank:
        number;
}


/* ============================================================
   Create (Enroll) / Update
============================================================ */

export interface CreateMembership
{
    MembershipCardId:
        number;

    CustomerId:
        number;

    MotorBikeId:
        number;

    ChassisNo:
        string;

    EngineNo:
        string;

    EnrollmentDate:
        string;

    StartDate:
        string;

    Remarks:
        string;

    // Inbound / Outside (2026-11-30)
    CustomerType:
        string;

    // Inbound : the sold chassis line
    SalesInvoiceLineId:
        number | null;

    // Add only : typed when not from a record ('' = none)
    PurchaseDate:
        string | null;

    LastServiceDate:
        string | null;
}


export interface UpdateMembership
extends CreateMembership
{
    MembershipId:
        number;

    Status:
        string;

    StatusReason:
        string;
}


/* ============================================================
   Options (defaults)
============================================================ */

export interface MembershipCardOption
{
    MembershipCardId:
        number;

    CardCode:
        string;

    CardName:
        string;

    CardRank:
        number;

    MembershipPolicyId:
        number;

    PolicyCode:
        string;

    ValidityMonths:
        number;

    EnrollmentFee:
        number;

    SparePartsDiscountPercent:
        number;

    LubricantDiscountPercent:
        number;

    AccessoriesDiscountPercent:
        number;

    ServiceChargeDiscountPercent:
        number;

    // Outside customers (2026-11-30); the four above are Inbound
    OutsideEnrollmentFee:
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

    CardDesign:
        string;

    // Complimentary : fee 0, Inbound only
    IsComplimentary:
        boolean;
}


// Inbound : a sold bike (one per chassis line)
export interface MembershipSoldBike
{
    SalesInvoiceLineId:
        number;

    SalesInvoiceId:
        number;

    InvoiceNo:
        string;

    InvoiceDate:
        string;

    CustomerId:
        number;

    CustomerCode:
        string;

    CustomerName:
        string;

    CustomerPhone:
        string;

    MotorBikeId:
        number;

    ProductCode:
        string;

    ProductName:
        string;

    ChassisNo:
        string;

    EngineNo:
        string;

    LastServiceDate:
        string;

    LastServiceInvoiceNo:
        string;
}


export interface MembershipLastService
{
    LastServiceDate:
        string;

    InvoiceNo:
        string;
}


export interface MembershipCustomerOption
{
    CustomerId:
        number;

    CustomerCode:
        string;

    DisplayName:
        string;

    CustomerType:
        string;

    Phone:
        string;
}


export interface MembershipMotorBikeOption
{
    MotorBikeId:
        number;

    ProductCode:
        string;

    ProductName:
        string;
}


export interface MembershipStatusDefaults
{
    NextMembershipNo:
        string;

    // Server date "yyyy-MM-dd"
    Today:
        string;

    Cards:
        MembershipCardOption[];

    Customers:
        MembershipCustomerOption[];

    MotorBikes:
        MembershipMotorBikeOption[];

    SoldBikes:
        MembershipSoldBike[];

    Statuses:
        string[];
}