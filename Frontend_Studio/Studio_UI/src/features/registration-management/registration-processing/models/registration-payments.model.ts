//===============================================================
// Registration Payments (hand-written page, NO Code Sync).
//
// A payment is of one type, for one or many Registration Profiles
// of one branch :
//   Fees   Registration Fees : BRTA fees + submission charges of
//          Pending profiles (they move to Processing)
//   Tips   BRTA Tips of profiles in Processing (they move to
//          Submitted To BRTA)
// paid by Cash / Bank / MFS. Every payment writes a Payment
// Voucher (posted at once). Dates : yyyy-MM-dd.
//===============================================================

//   Commission  Registration Commission of profiles Submitted To
//          BRTA or later
export type RegistrationPaymentType =
    'Fees' | 'Tips' | 'Commission';

export const REGISTRATION_PAYMENT_TYPES:
    { label: string; value: RegistrationPaymentType }[] =
[
    { label:'Registration Fees', value:'Fees' },
    { label:'BRTA Tips', value:'Tips' },
    { label:'Registration Commission', value:'Commission' }
];

export interface RegistrationPaymentListItem
{
    PublicId: string;
    // REG-010101-2627-11-00001
    Code: string;
    PaymentType: string;
    PaymentTypeText: string;
    BranchId: number;
    BranchName: string;
    PaymentDate: string;
    TotalAmount: number;
    ProfileCount: number;
    PaymentModes: string;
    PaymentVoucherNo: string;
    // (to open the print of the voucher; '' : none)
    PaymentVoucherPublicId: string;
    IsCancelled: boolean;
    CancelReason: string;
    Remarks: string;
}

// A profile that can be paid (the costs of the profile) / a profile
// of a payment (what was paid)
export interface RegistrationPaymentLine
{
    RegistrationProfileId: number;
    ProfileNo: string;
    BranchId: number;
    BranchName: string;
    CustomerName: string;
    ModelName: string;
    ChassisNo: string;
    RegistrationTypeName: string;
    // What is left of the amount charged to the customer
    Charged: number;
    BrtaFees: number;
    SubmissionCharges: number;
    BrtaTips: number;
    RegistrationCommission: number;
    Amount: number;
}

export interface RegistrationPayment
extends RegistrationPaymentListItem
{
    Lines: RegistrationPaymentLine[];
}

// 12,500.00
export function regPayMoney(value: number): string
{
    return (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}

// yyyy-MM-dd -> 23 Nov 2026
export function regPayDay(value: string): string
{
    const m =
        /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

    const months =
        ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return m ? `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}` : '';
}

const dates =
    new Map<string, Date>();

// '2026-11-23' : the Date (null for ''). The same text gives the
// same Date object, so the date picker does not see a new value on
// every check.
export function regPayToDate(text: string | null | undefined): Date | null
{
    const value =
        String(text ?? '').substring(0, 10);

    const m =
        /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

    if (!m)
    {
        return null;
    }

    let date =
        dates.get(value);

    if (!date)
    {
        date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

        if (dates.size > 200)
        {
            dates.clear();
        }

        dates.set(value, date);
    }

    return date;
}

// The Date : '2026-11-23' ('' for none)
export function regPayToText(date: Date | null | undefined): string
{
    if (!(date instanceof Date) || isNaN(date.getTime()))
    {
        return '';
    }

    const two =
        (value: number): string => String(value).padStart(2, '0');

    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
