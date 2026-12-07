//===============================================================
// Purchase Returns - MB / SP / AC : shared models (the API's
// PurchaseReturnDtos). Dates travel as yyyy-MM-dd text.
//===============================================================

export type PurchaseReturnPageType =
    'MB' | 'SP' | 'AC';

export type PurchaseReturnStatus =
    'Draft' | 'Approved' | 'Posted' | 'Cancelled';


export interface PurchaseReturnSwitches
{
    PostOnApproval:boolean;
    BranchId:number;
    BranchName:string;
    Today:string;

    // The branch does not run this page's business line ('' = it does)
    BranchProblem:string;
}


// A posted purchase that still has something to return
export interface PurchaseReturnSource
{
    PublicId:string;
    PurchaseNo:string;
    PurchaseDate:string;
    SupplierName:string;
    SupplierInvoiceNo:string;
    MushakNo:string;
    TotalPayable:number;
    Returnable:number;
}


export interface PurchaseReturnUnit
{
    MotorBikeUnitId:number;
    ChassisNo:string;
    EngineNo:string;
    Status:string;
    Returnable:boolean;
    Note:string;
}


export interface PurchaseReturnSourceLine
{
    PurchaseLineId:number;
    LineNo:number;
    ProductCode:string;
    ProductName:string;
    Unit:string;
    Purchased:number;
    Returned:number;
    Pending:number;
    OnHand:number;
    InTransit:number;
    Returnable:number;
    UnitCost:number;
    VatRate:number;
    VatPerUnit:number;
    Note:string;
    Units:PurchaseReturnUnit[];
}


export interface PurchaseReturnSourceDetail
{
    PublicId:string;
    PurchaseNo:string;
    PurchaseDate:string;
    SupplierCode:string;
    SupplierName:string;
    SupplierInvoiceNo:string;
    MushakNo:string;
    BranchName:string;
    TotalPayable:number;
    VatCharged:boolean;
    Lines:PurchaseReturnSourceLine[];
}


export interface SavePurchaseReturnLine
{
    PurchaseLineId:number;
    Quantity:number;
    UnitIds:number[];
    ShortNotes:string;
}


export interface SavePurchaseReturn
{
    PurchasePublicId:string;
    ReturnDate:string;
    Reason:string;
    CreditNoteNo:string;
    CreditNoteDate:string;
    Lines:SavePurchaseReturnLine[];
}


export interface PurchaseReturnSaved
{
    PurchaseReturnId:number;
    PublicId:string;
    ReturnNo:string;
    Status:PurchaseReturnStatus;
}


export interface PurchaseReturnLine
{
    PurchaseReturnLineId:number;
    LineNo:number;
    PurchaseLineId:number;
    PurchaseLineNo:number;
    ProductCode:string;
    ProductName:string;
    Unit:string;
    PurchasedQuantity:number;
    Quantity:number;
    UnitCost:number;
    CostAmount:number;
    VatRate:number;
    VatAmount:number;
    VatClaimed:number;
    LineTotal:number;
    CampaignAmount:number;
    UnitIds:number[];
    ChassisNos:string;
    ShortNotes:string;
}


// A return (list row and view)
export interface PurchaseReturn
{
    PurchaseReturnId:number;
    PublicId:string;
    PageType:string;
    ReturnNo:string;
    ReturnDate:string;
    BranchId:number;
    BranchName:string;
    PurchasePublicId:string;
    PurchaseNo:string;
    PurchaseDate:string;
    SupplierCode:string;
    SupplierName:string;
    SupplierInvoiceNo:string;
    MushakNo:string;
    CreditNoteNo:string;
    CreditNoteDate:string;
    Reason:string;
    TotalQuantity:number;
    TotalCost:number;
    TotalVat:number;
    TotalAmount:number;
    TotalCampaign:number;
    Status:PurchaseReturnStatus;
    VoucherNo:string;
    CancelReason:string;
    CreatedByName:string;
    CreatedDate:string;
    PostedByName:string;
    PostedDate:string;
    LineCount:number;
    Lines:PurchaseReturnLine[];
}


//===============================================================
// Date helpers (yyyy-MM-dd <-> Date, local)
//===============================================================

export function prToIso(value: Date | null | undefined): string
{
    if (!value || isNaN(value.getTime()))
    {
        return '';
    }

    const pad =
        (n: number): string => String(n).padStart(2, '0');

    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}


export function prFromIso(value: string | null | undefined): Date | null
{
    const m =
        /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');

    return m
        ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
        : null;
}


const PR_MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 2026-01-05 -> 05-Jan-2026
export function prDateText(value: string | null | undefined): string
{
    const v = value ?? '';

    if (!/^\d{4}-\d{2}-\d{2}/.test(v))
    {
        return v ? v : '-';
    }

    return `${v.substring(8, 10)}-${PR_MONTHS[Number(v.substring(5, 7)) - 1]}-${v.substring(0, 4)}`;
}
