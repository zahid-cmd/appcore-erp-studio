//===============================================================
// EMI Claim Sheets (hand-written page, NO Code Sync) : the
// statement sent to the supplier of ONE brand : the EMI sales of
// a period with their claims. Dates are yyyy-MM-dd texts.
//===============================================================

export type EmiClaimSheetStatus =
    'Draft' | 'Submitted' | 'Approved' | 'Partly Collected' | 'Collected' | 'Closed' | 'Cancelled';

export const EMI_CLAIM_SHEET_STATUSES:
    EmiClaimSheetStatus[] =
    ['Draft', 'Submitted', 'Approved', 'Partly Collected', 'Collected', 'Closed', 'Cancelled'];

// The dot of a status on the list
export const EMI_CLAIM_STATUS_COLORS:
    Record<string, string> =
{
    'Draft':'#64748b',
    'Submitted':'#1d4ed8',
    'Approved':'#7c3aed',
    'Partly Collected':'#b45309',
    'Collected':'#047857',
    // Close Balance : the unpaid balance was written off
    'Closed':'#475569',
    'Cancelled':'#b4232c'
};

// A row of the list
export interface EmiClaimSheetRow
{
    PublicId: string;
    SheetNo: string;
    SheetDate: string;
    BrandId: number;
    BrandName: string;
    PeriodFrom: string;
    PeriodTo: string;
    SaleCount: number;
    ClaimTotal: number;
    ApprovedTotal: number;
    CutTotal: number;
    CollectedTotal: number;
    // Close Balance : what the supplier will not pay
    WrittenOffTotal: number;
    Balance: number;
    Status: string;
    Remarks: string;
    CutVoucherNos: string;
    CancelReason: string;
    CloseDate: string;
    CloseReason: string;
    CloseVoucherNo: string;
}

// A brand a sheet can be made for
export interface EmiClaimBrand
{
    BrandId: number;
    BrandCode: string;
    BrandName: string;
    ClaimLedgerCode: string;
    ClaimLedgerName: string;
}

export interface EmiClaimSheetsPage
{
    Today: string;
    Sheets: EmiClaimSheetRow[];
    Brands: EmiClaimBrand[];
}

// One EMI row of a sales invoice : a sale that waits for a sheet
// (LineId 0) or a line of a sheet
export interface EmiClaimSale
{
    LineId: number;
    // MB / SP / AC
    Source: string;
    PaymentId: number;
    InvoiceNo: string;
    InvoiceDate: string;
    BranchName: string;
    CustomerName: string;
    CustomerPhone: string;
    ItemText: string;
    CardName: string;
    TenureMonths: number;
    SchemeCode: string;
    ClaimCharge: number;
    ClaimInterest: number;
    ClaimAmount: number;
    ApprovedAmount: number;
    CutReason: string;
    CutVoucherNo: string;
}

// A sheet with its lines (the form, the print)
export interface EmiClaimSheet
    extends EmiClaimSheetRow
{
    BrandCode: string;
    BranchName: string;
    ClaimCharge: number;
    ClaimInterest: number;
    ApprovalDate: string;
    Lines: EmiClaimSale[];
}

export function emiClaimSaleKey(x: { Source: string; PaymentId: number }): string
{
    return `${x.Source}:${x.PaymentId}`;
}

// 12,500.00
export function emiClaimMoney(value: number): string
{
    return (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}

// yyyy-MM-dd -> 23 Nov 2026
export function emiClaimDay(value: string): string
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
export function emiClaimToDate(text: string | null | undefined): Date | null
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
export function emiClaimToText(date: Date | null | undefined): string
{
    if (!(date instanceof Date) || isNaN(date.getTime()))
    {
        return '';
    }

    const two =
        (value: number): string => String(value).padStart(2, '0');

    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
