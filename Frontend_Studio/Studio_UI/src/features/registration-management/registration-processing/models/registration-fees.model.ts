//===============================================================
// Registration Fees (hand-written page, NO Code Sync) :
// Registration Management > Registration Control.
//
// The entries of the registration money of a sale :
//   Collection    the due of a partial payment is received
//                 (Receipt Voucher)
//   Cancellation  the registration is cancelled, before it is
//                 submitted to BRTA (no voucher)
//   Refund        money of a cancelled registration is given
//                 back (Payment Voucher)
//   Forfeiture    money of a cancelled registration is kept by
//                 the company (Journal Voucher)
//===============================================================

export type RegistrationFeeType =
    'Collection' | 'Cancellation' | 'Refund' | 'Forfeiture';


export const REGISTRATION_FEE_TYPES:
    RegistrationFeeType[] =
    ['Collection', 'Cancellation', 'Refund', 'Forfeiture'];


export interface RegistrationFeeEntry
{
    PublicId: string;
    Code: string;
    EntryType: RegistrationFeeType;
    BranchId: number;
    BranchName: string;
    // yyyy-MM-dd
    EntryDate: string;
    ProfilePublicId: string;
    ProfileNo: string;
    SalesInvoiceNo: string;
    CustomerName: string;
    CustomerPhone: string;
    ModelName: string;
    ChassisNo: string;
    RegistrationTypeName: string;
    Amount: number;
    PaymentModes: string;
    // Receipt / Payment / Journal ('' : none)
    VoucherType: string;
    VoucherNo: string;
    VoucherPublicId: string | null;
    Remarks: string;
    IsCancelled: boolean;
    CancelReason: string;
    CreatedDate: string;

    // (2026-11-24) the registration of the entry, read live
    // Pending / Cancelled / ...
    ProfileStatus: string;
    // the registration fees fixed on the sale
    ProfileAmount: number;
    // received : the sale's part + the collections
    Received: number;
    Refunded: number;
    Forfeited: number;
    // still with the company
    Held: number;
}


// A registration an entry of the type can be made for
export interface RegistrationFeeCandidate
{
    RegistrationProfileId: number;
    PublicId: string;
    ProfileNo: string;
    BranchId: number;
    BranchName: string;
    SalesInvoiceNo: string;
    SalesInvoiceDate: string;
    CustomerName: string;
    CustomerPhone: string;
    ModelName: string;
    ChassisNo: string;
    RegistrationTypeName: string;
    // Released / Locked / PartiallyCollected / Cancelled
    HoldState: string;
    // The registration fees fixed on the sale
    Amount: number;
    // Received so far
    Collected: number;
    // Amount - Collected
    Due: number;
    // Money of a cancelled registration still with the company
    Held: number;
    // The most an entry of the type can take
    MaxAmount: number;
    // Collection : a sold bike with no registration yet. The type
    // and the fees are fixed on the first collection.
    IsNew: boolean;
    // (0 : a new one)
    RegistrationTypeId: number;
    CustomerFilePublicId: string;
    // Fuel / Electric
    VehiclePower: string;
}


// A registration type a first collection can fix
export interface RegistrationFeeTypeOption
{
    RegistrationTypeId: number;
    Name: string;
    // Fuel / Electric ('' : any)
    VehiclePower: string;
    Minimum: number;
    Maximum: number;
}


export interface RegistrationFeesPage
{
    Today: string;
    Entries: RegistrationFeeEntry[];
}


export function regFeeHoldText(state: string): string
{
    return state === 'PartiallyCollected' ? 'Partially Collected'
        : state === 'Locked' ? 'Locked (the customer has a due)'
        : state === 'Cancelled' ? 'Cancelled'
        : state === 'Released' ? 'Fully Collected'
        : state === 'NotCollected' ? 'Not taken on the sale'
        : state;
}
