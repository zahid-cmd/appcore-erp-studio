//===============================================================
// Ownership Transfers (hand-written page, 2026-11-25; NO Code
// Sync) : Registration Management > After-Sales Registration.
//
// Collected (Receipt Voucher, from the new owner) -> PaidToBrta
// (Payment Voucher) -> Completed (the new owner everywhere; Journal
// Voucher : the service charge to income) -> HandedOver. Cancelled
// (refund) only while Collected.
//===============================================================

export type OwnershipStatus =
    'Collected' | 'PaidToBrta' | 'Completed' | 'HandedOver' | 'Cancelled';

export interface OwnershipDocument
{
    Key: string;
    Name: string;
}

export interface OwnershipBike
{
    PublicId: string;
    Source: string;
    BranchId: number;
    CustomerId: number;
    CustomerName: string;
    CustomerPhone: string;
    RegistrationNo: string;
    ChassisNo: string;
    ModelName: string;
    TokenExpiry: string;
}

export interface OwnershipTransfer
{
    PublicId: string;
    Code: string;
    BikePublicId: string;
    Status: OwnershipStatus;
    BranchId: number;
    BranchName: string;
    RegistrationNo: string;
    ChassisNo: string;
    ModelName: string;
    TransferDate: string;
    FromCustomerName: string;
    FromCustomerPhone: string;
    ToCustomerName: string;
    ToCustomerPhone: string;
    // keys, comma separated
    Documents: string;
    BrtaFee: number;
    ServiceCharge: number;
    Amount: number;
    PaymentModes: string;
    ReceiptVoucherNo: string;
    ReceiptVoucherPublicId: string | null;
    BrtaDate: string;
    BrtaModes: string;
    BrtaVoucherNo: string;
    BrtaVoucherPublicId: string | null;
    CompletedDate: string;
    ReferenceNo: string;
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

export interface OwnershipPage
{
    Today: string;
    ServiceCharge: number;
    Documents: OwnershipDocument[];
    Transfers: OwnershipTransfer[];
    Bikes: OwnershipBike[];
}

export function ownershipStatusText(status: string): string
{
    return status === 'PaidToBrta' ? 'BRTA paid'
        : status === 'HandedOver' ? 'Handed over'
        : status;
}
