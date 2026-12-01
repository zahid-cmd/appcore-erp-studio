//===============================================================
// Sales Returns - MB / SP / AC : models (API shapes, PascalCase)
//
// One return = one posted invoice : the page finds the invoice
// (SalesReturnInvoiceItem), loads what can still be returned
// (SalesReturnInvoice), then saves the quantities
// (SaveSalesReturn).
//===============================================================

export type SalesReturnPageType =
    'MB' | 'SP' | 'AC';

export type SalesReturnStatus =
    'Draft' | 'Approved' | 'Posted' | 'Cancelled';


export interface SalesReturnSwitches
{
    PostOnApproval:boolean;
    // null = any time
    ReturnWindowDays:number | null;
    PostOnApprovalCode:string;
    ReturnWindowCode:string;
    BranchId:number;
    BranchName:string;
    Today:string;
}


export interface SalesReturnInvoiceItem
{
    SalesInvoiceId:number;
    PublicId:string;
    InvoiceNo:string;
    InvoiceDate:string;
    CustomerCode:string;
    CustomerName:string;
    CustomerPhone:string;
    ItemsText:string;
    InvoiceTotal:number;
    SoldQuantity:number;
    ReturnedQuantity:number;
    ReturnableQuantity:number;
    AgeDays:number;
    OutsideWindow:boolean;
}


// MB (owner 2026-12-01) : an accessory given with a bike of the
// invoice. State : 'Given' (handed over : the page's tick box),
// 'NotGiven' (still in the showroom : back to stock by itself),
// 'Pending' (never taken out of stock : cancelled)
export interface SalesReturnGift
{
    BikeGiftIssueId:number;
    SalesInvoiceLineId:number;
    ProductCode:string;
    AccessoryName:string;
    SchemeKind:string;
    Quantity:number;
    CostAmount:number;
    State:string;
    GivenDate:string;
}


export interface SalesReturnInvoiceLine
{
    SalesInvoiceLineId:number;
    LineNo:number;
    ProductId:number;
    ProductCode:string;
    PartNumber:string;
    ProductName:string;
    Unit:string;
    MotorBikeUnitId:number | null;
    ChassisNo:string;
    EngineNo:string;
    ColorName:string;
    SoldQuantity:number;
    ReturnedQuantity:number;
    PendingQuantity:number;
    ReturnableQuantity:number;
    UnitPrice:number;
    GrossAmount:number;
    DiscountAmount:number;
    LineTotal:number;
    NetPerUnit:number;
    VatInside:number;
    RegistrationRefund:number;
    Blocked:string;

    // MB : why it cannot go back to the regular stock ('' = it can);
    // the Used Bikes stock takes it all the same
    BlockedRegular:string;
}


export interface SalesReturnInvoice
{
    SalesInvoiceId:number;
    PublicId:string;
    InvoiceNo:string;
    InvoiceDate:string;
    BranchId:number;
    BranchName:string;
    WarehouseName:string;
    CustomerId:number;
    CustomerCode:string;
    CustomerName:string;
    CustomerPhone:string;
    CustomerAddress:string;
    SalesPersonName:string;
    PaymentTerm:string;
    InvoiceTotal:number;
    PaidAmount:number;
    DueAmount:number;

    // The bill : goods before discounts, the discounts, the
    // registration collected with the bikes (MB)
    GrossAmount:number;
    DiscountAmount:number;
    RegistrationAmount:number;

    // EMI : 'CreditCard' / 'InHouse' ('' = not an EMI sale)
    EmiType:string;
    EmiAccountName:string;
    EmiPlanCode:string;
    EmiMonths:number;

    // In-House EMI : the agreement of the invoice ('' = none)
    AgreementNo:string;
    AgreementStatus:string;
    FinancedAmount:number;
    InstalmentAmount:number;
    InstalmentsPaid:number;
    InstalmentsLeft:number;
    EmiCollected:number;
    // of it : principal, interest, late penalty
    EmiPrincipalPaid:number;
    EmiInterestPaid:number;
    EmiPenaltyPaid:number;
    EmiBalance:number;

    // Take-back (a bike registered in the name of the company) : the
    // page asks the take-back value; TakeBackDue = what the customer
    // still owes (its most)
    TakeBack:boolean;

    TakeBackDue:number;

    // Take-back : the branches that run Resale & Exchange today (the
    // bike lands in the Used Bikes stock of one of them)
    ResaleBranches:{ BranchId:number; BranchName:string }[];

    // MB : a bike registered in the name of the company (the switch
    // Take Back to Regular Stock is locked off); BlockedRegular : why
    // nothing of the invoice can go to the regular stock (the window)
    CompanyRegistered:boolean;
    BlockedRegular:string;

    // Paid so far, in its parts
    BookingAdvance:number;
    ExchangeAmount:number;
    ExchangePurchaseNo:string;
    PaidOnInvoice:number;
    PaidOnEmi:number;

    // Inside TakeBackDue : overdue EMI interest and late penalty
    TakeBackInterest:number;
    TakeBackPenalty:number;
    // the figures kept when the return was posted (view)
    FromSnapshot:boolean;

    AgeDays:number;
    Blocked:string;
    Lines:SalesReturnInvoiceLine[];

    // MB : the accessories given with the bikes of the invoice
    Gifts:SalesReturnGift[];
}


export interface SaveSalesReturnLine
{
    SalesInvoiceLineId:number;
    Quantity:number;
    Reason:string;
}


export interface SaveSalesReturn
{
    InvoicePublicId:string;
    Reason:string;
    Narration:string;

    // Kept back from the customer's credit (0 = nothing)
    DeductionAmount:number;
    DeductionReason:string;

    // Take-back value of a registered bike (0 = a plain return)
    TakeBackValue:number;

    // MB : the switch Take Back to Regular Stock (off = Used Bikes)
    ToRegularStock:boolean;

    // Take-back : the resale branch the bike lands in (0 = the only one)
    ResaleBranchId:number;

    // MB : the accessories the customer brings back with the bike
    ReturnedGiftIds:number[];

    Lines:SaveSalesReturnLine[];
}


export interface SalesReturnSaved
{
    SalesReturnId:number;
    PublicId:string;
    ReturnNo:string;
    Status:string;
    ReturnTotal:number;
    Warnings:string[];
}


export interface SalesReturnListItem
{
    SalesReturnId:number;
    PublicId:string;
    ReturnNo:string;
    ReturnDate:string;
    BranchId:number;
    BranchName:string;
    SalesInvoiceNo:string;
    SalesInvoiceDate:string;
    CustomerName:string;
    CustomerPhone:string;
    ItemsText:string;
    TotalQuantity:number;
    ReturnTotal:number;

    // Kept back from the customer's credit
    DeductionAmount:number;
    Reason:string;
    Status:SalesReturnStatus;
}


export interface SalesReturnLine
{
    SalesReturnLineId:number;
    LineNo:number;
    SalesInvoiceLineId:number;
    InvoiceLineNo:number;
    ProductId:number;
    ProductCode:string;
    PartNumber:string;
    ProductName:string;
    Unit:string;
    MotorBikeUnitId:number | null;
    ChassisNo:string;
    EngineNo:string;
    ColorName:string;
    SoldQuantity:number;
    Quantity:number;
    UnitPrice:number;
    GrossAmount:number;
    DiscountAmount:number;
    LineTotal:number;
    VatRate:number;
    VatInside:number;
    BaseVat:number;
    RegistrationRefund:number;
    CostAmount:number;
    Reason:string;
}


export interface SalesReturn
{
    SalesReturnId:number;
    PublicId:string;
    ProductType:SalesReturnPageType;
    ReturnNo:string;
    ReturnDate:string;
    BranchId:number;
    BranchName:string;
    WarehouseName:string;
    SalesInvoiceId:number;
    InvoicePublicId:string;
    SalesInvoiceNo:string;
    SalesInvoiceDate:string;
    CustomerId:number;
    CustomerCode:string;
    CustomerName:string;
    CustomerPhone:string;
    CustomerAddress:string;
    Reason:string;
    Narration:string;
    TotalQuantity:number;
    GrossAmount:number;
    DiscountAmount:number;
    ItemsAmount:number;
    RegistrationRefund:number;
    ReturnTotal:number;

    // Kept back from the customer's credit : the customer gets
    // ReturnTotal - DeductionAmount
    DeductionAmount:number;
    DeductionReason:string;

    // Take-back of a registered In-House EMI bike (ReturnTotal is
    // then the take-back value)
    IsTakeBack:boolean;

    TakeBackValue:number;

    // Take-back : the resale branch the bike lands in
    ResaleBranchId:number;

    ResaleBranchName:string;

    TotalVatInside:number;
    TotalBaseVat:number;
    CostAmount:number;
    Status:SalesReturnStatus;
    VoucherNo:string;
    CancelReason:string;
    CreatedByName:string;
    CreatedDate:string;
    ApprovedByName:string;
    PostedByName:string;
    PostedDate:string;

    // MB : the accessories that come back with the bike
    ReturnedGiftIds:number[];
    ReturnedGifts:SalesReturnGift[];

    Lines:SalesReturnLine[];
}
