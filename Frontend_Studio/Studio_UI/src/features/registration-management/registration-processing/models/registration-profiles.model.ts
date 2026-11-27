//===============================================================
// Registration Profiles (Registration Management > Registration
// Control). One per chassis the dealer registers : made by a
// posted Sales Invoice - MB with a registration. Stages : the
// payments (Registration Payments), Registration Completed (the
// pop-up of this page), Delivered (the Deliver pop-up of this page).
//===============================================================

export interface RegistrationProfileRow
{
    RegistrationProfileId:
        number;
    PublicId:
        string;
    ProfileNo:
        string;
    // yyyy-MM-dd
    ProfileDate:
        string;
    BranchId:
        number;
    BranchName:
        string;
    SalesInvoiceNo:
        string;
    SalesInvoiceDate:
        string;
    CustomerFileNo:
        string;
    CustomerCode:
        string;
    CustomerName:
        string;
    CustomerPhone:
        string;
    SalesmanName:
        string;
    ModelName:
        string;
    // CKD documents of the chassis : Yes / No
    CkdStatus:
        string;
    ChassisNo:
        string;
    EngineNo:
        string;
    ColorName:
        string;
    VehiclePower:
        string;
    RegistrationTypeName:
        string;
    RegistrationPlan:
        string;
    RegistrationMode:
        string;
    ValidityYears:
        number;
    Amount:
        number;
    CollectedAmount:
        number;
    BrtaFees:
        number;
    SubmissionCharges:
        number;
    BrtaTips:
        number;
    RegistrationCommission:
        number;
    TotalCost:
        number;
    Surplus:
        number;
    // Pending / Processing / SubmittedToBrta / RegistrationCompleted
    // / Delivered / Cancelled
    Status:
        string;
    StatusDate:
        string;
    DaysInStatus:
        number;
    Overdue:
        boolean;
    CancelReason:
        string;
    // Registration Completed : the number and date BRTA gave
    RegistrationNo:
        string;
    RegistrationDate:
        string;

    // In-House EMI, registration in the name of the company : the
    // transfer to the customer is due once the EMI is fully paid
    // (CustomerTransferDate '' = not transferred yet)
    InCompanyName:
        boolean;

    TransferDue:
        boolean;

    CustomerTransferDate:
        string;

    // the phone, and the company-name mark (the list's second line)
    CustomerSub:
        string;

    CreatedDate:
        string;
}

export interface RegistrationProfileStage
{
    StageKey:
        string;
    StageName:
        string;
    ExpectedDays:
        number | null;
    ColorCode:
        string;
}

export interface RegistrationProfilesList
{
    Rows:
        RegistrationProfileRow[];
    Stages:
        RegistrationProfileStage[];
}

// One profile, from the sale to the delivery (the full page view
// and its print)
export interface RegistrationProfilePayment
{
    PublicId:
        string;
    Code:
        string;
    // Fees / Tips / Commission
    PaymentType:
        string;
    PaymentTypeText:
        string;
    PaymentDate:
        string;
    // Of this profile
    Amount:
        number;
    PaymentModes:
        string;
    PaymentVoucherNo:
        string;
}

export interface RegistrationProfileCompletion
{
    RegistrationNo:
        string;
    RegistrationDate:
        string;
    Remarks:
        string;
    // '' : nothing was posted
    JournalVoucherNo:
        string;
    CommissionAmount:
        number;
    SurplusAmount:
        number;
}

export interface RegistrationProfileDelivery
{
    PublicId:
        string;
    Code:
        string;
    DeliveryDate:
        string;
    // Customer / Nominee
    ReceivedBy:
        string;
    ReceivedByName:
        string;
    ReceivedByPhone:
        string;
    Remarks:
        string;
}

export interface RegistrationProfileDetail
{
    Profile:
        RegistrationProfileRow;
    Payments:
        RegistrationProfilePayment[];
    Completion:
        RegistrationProfileCompletion | null;
    Delivery:
        RegistrationProfileDelivery | null;
}

// Display names of the stage keys (fallback when Stage Timings
// has no row)
export const REGISTRATION_STAGE_NAMES:
    Record<string, string> =
{
    Pending:'Pending',
    Processing:'Processing',
    SubmittedToBrta:'Submitted To BRTA',
    RegistrationCompleted:'Registration Completed',
    Delivered:'Delivered',
    Cancelled:'Cancelled'
};
