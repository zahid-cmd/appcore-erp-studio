//===============================================================
// Tax Token Renewals (hand-written page, 2026-11-25; NO Code
// Sync) : Registration Management > After-Sales Registration.
//
// A renewal : Collected (Receipt Voucher) -> PaidToBrta (Payment
// Voucher) -> Renewed (new expiry; Journal Voucher : the service
// charge to income) -> HandedOver. Cancelled (refund) only while
// Collected.
//===============================================================

export type TaxTokenStatus =
    'Collected' | 'PaidToBrta' | 'Renewed' | 'HandedOver' | 'Cancelled';

export const TAX_TOKEN_CALL_RESULTS:
    string[] =
    ['Will come', 'No answer', 'Wrong number', 'Renewed elsewhere', 'Not interested'];

export interface TaxTokenBike
{
    PublicId: string;
    // Ours / Outside
    Source: string;
    ProfileNo: string;
    BranchId: number;
    BranchName: string;
    CustomerName: string;
    CustomerPhone: string;
    RegistrationNo: string;
    ChassisNo: string;
    EngineNo: string;
    ModelName: string;
    RegistrationTypeName: string;
    ValidityYears: number;
    // yyyy-MM-dd
    TokenExpiry: string;
    // negative : late
    DaysLeft: number;
    // DueSoon / Overdue / InProcess / Later
    State: string;
    OpenRenewalPublicId: string | null;
    OpenRenewalCode: string;
    OpenRenewalStatus: string;
    LastCall: string;
    Remarks: string;
}

export interface TaxTokenRenewal
{
    PublicId: string;
    Code: string;
    BikePublicId: string;
    Status: TaxTokenStatus;
    BranchId: number;
    BranchName: string;
    CustomerName: string;
    CustomerPhone: string;
    RegistrationNo: string;
    ChassisNo: string;
    RenewalDate: string;
    Years: number;
    OldExpiry: string;
    NewExpiry: string;
    TokenNo: string;
    BrtaFee: number;
    LateFine: number;
    ServiceCharge: number;
    Amount: number;
    PaymentModes: string;
    ReceiptVoucherNo: string;
    ReceiptVoucherPublicId: string | null;
    BrtaDate: string;
    BrtaModes: string;
    BrtaVoucherNo: string;
    BrtaVoucherPublicId: string | null;
    RenewedDate: string;
    JournalVoucherNo: string;
    JournalVoucherPublicId: string | null;
    HandedOverDate: string;
    HandedTo: string;
    HandedToName: string;
    HandedToPhone: string;
    RefundVoucherNo: string;
    RefundVoucherPublicId: string | null;
    CancelReason: string;
    Remarks: string;
}

export interface TaxTokenCall
{
    CallDate: string;
    Result: string;
    Notes: string;
    NextDate: string;
    CalledByName: string;
}

export interface TaxTokenPage
{
    Today: string;
    DueSoonDays: number;
    ServiceCharge: number;
    Bikes: TaxTokenBike[];
    Renewals: TaxTokenRenewal[];
    Types: { RegistrationTypeId: number; Name: string; ValidityYears: number }[];
    Branches: { BranchId: number; BranchName: string }[];
}

export interface TaxTokenBikeDetail
{
    Bike: TaxTokenBike;
    RegisteredDate: string;
    Renewals: TaxTokenRenewal[];
    Calls: TaxTokenCall[];
}

export function taxTokenStatusText(status: string): string
{
    return status === 'PaidToBrta' ? 'BRTA paid'
        : status === 'HandedOver' ? 'Handed over'
        : status;
}
