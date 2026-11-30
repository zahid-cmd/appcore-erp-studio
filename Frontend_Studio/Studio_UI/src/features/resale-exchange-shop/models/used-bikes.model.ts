//===============================================================
// Used Bikes (hand-written page; owner 2026-11-26) : a registered
// bike taken back from an In-House EMI customer on a Sales Return -
// MB, kept apart from the regular stock.
//
//   Take-back Value : typed on the sales return
//   Make-ready Cost : spent to make the bike saleable, entry by
//                     entry; each entry is posted at once
//   Total Cost      : Take-back Value + Make-ready Cost
//   Resale Price    : the asking price of this chassis (0 = not set)
//===============================================================

import
{
    VoucherDebitLine
}
from '../../../shared/components/accounting/accounting.models';


export interface UsedBikeRow
{
    UsedBikeId:number;

    ChassisNo:string;

    EngineNo:string;

    ProductCode:string;

    ProductName:string;

    ManufactureYear:number | null;

    BranchId:number;

    BranchName:string;

    // yyyy-MM-dd ('' = not known)
    TakeBackDate:string;

    TakeBackReturnNo:string;

    CustomerName:string;

    TakeBackValue:number;

    MakeReadyCost:number;

    TotalCost:number;

    ResalePrice:number;

    // InStock / Sold
    Status:string;
}

// A cash / bank account
export interface UsedBikeAccount
{
    LedgerCode:string;

    LedgerName:string;
}

export interface UsedBikesPage
{
    Bikes:UsedBikeRow[];

    Accounts:UsedBikeAccount[];

    // Core business rule : not empty = the working branch does not
    // run Resale & Exchange (no bikes are listed)
    BlockMessage:string;
}

// One make-ready cost of a bike
export interface UsedBikeCost
{
    UsedBikeCostId:number;

    CostNo:string;

    // yyyy-MM-dd
    CostDate:string;

    // Manual / JobCard
    Source:string;

    Amount:number;

    Note:string;

    // The short note of the line
    Remarks:string;

    PaidFromLedgerName:string;

    CreatedByName:string;
}

export interface SaveUsedBike
{
    ResalePrice:number;
}

export interface AddUsedBikeCost
{
    Amount:number;

    Note:string;

    Remarks:string;
}


//===============================================================
// Used Bike Sales : one used bike per sale. Draft -> Posted.
// Whole taka, no VAT. Received now goes to a cash / bank account;
// the rest stays as the customer's due.
//===============================================================

export interface UsedBikeSaleRow
{
    UsedBikeSaleId:number;

    // '' while a draft
    SaleNo:string;

    // yyyy-MM-dd
    SaleDate:string;

    UsedBikeId:number;

    ChassisNo:string;

    EngineNo:string;

    ProductName:string;

    CustomerId:number;

    CustomerName:string;

    CustomerPhone:string;

    CustomerCode:string;

    // The resale price of the bike (Used Bikes page)
    ListPrice:number;

    DiscountAmount:number;

    // Cash / Credit / CardEmi
    PaymentTerm:string;

    // Card EMI : the EMI account, the card, the months, the bank's
    // approval no
    EmiAccountCode:string;

    EmiAccountName:string;

    CardSetupId:number;

    CardName:string;

    EmiMonths:number;

    EmiTransactionRef:string;

    // Card EMI, posted : the receipt of the sale
    ReceiptVoucherNo:string;

    // ListPrice - DiscountAmount

    SalePrice:number;

    CostAmount:number;


    ReceivedAmount:number;

    ReceivedLedgerCode:string;

    ReceivedLedgerName:string;

    DueAmount:number;

    // Credit sale : the part left on credit (Credit Sale pop-up)
    CreditAmount:number;

    // The Payment Desk rows (as on a Sales Invoice; no scheme)
    Payments:VoucherDebitLine[];

    Note:string;

    // Pending / Done
    TransferStatus:string;

    TransferDate:string;

    // Draft / Posted / Cancelled
    Status:string;

    // Cancelled : why, and when (yyyy-MM-dd)
    CancelReason:string;

    CancelledDate:string;
}

export interface UsedBikeSaleBike
{
    UsedBikeId:number;

    Label:string;

    ChassisNo:string;

    EngineNo:string;

    ProductName:string;

    TotalCost:number;

    ResalePrice:number;

    // Shown at the right of the bike in the list of Sales - Used
    // Bikes : "Tk 50,000", or "No price" (such a bike cannot be
    // picked - owner 2026-11-30)
    PriceText?:string;

    // 'good' (has a price, green) / 'bad' (no price, red)
    PriceTone?:string;
}


export interface UsedBikeSaleCustomer
{
    CustomerId:number;

    Label:string;

    CustomerCode:string;

    CustomerName:string;

    Phone:string;

    Address:string;

    IsWalkIn:boolean;

    CreditLimit:number;
}

// Credit Sale pop-up : the customer's limit and what is owed now
export interface UsedBikeSaleCredit
{
    CustomerId:number;

    CreditLimit:number;

    Balance:number;
}

export interface UsedBikeSalesPage
{
    Sales:UsedBikeSaleRow[];

    Bikes:UsedBikeSaleBike[];

    Customers:UsedBikeSaleCustomer[];

    Accounts:UsedBikeAccount[];

    // yyyy-MM-dd
    Today:string;

    // Resale & Exchange Configuration : Discount on a Used Bike
    // Sale. OFF : no discount on the page. ON : up to
    // MaxDiscountPercent of the bike's resale price
    AllowDiscount:boolean;

    MaxDiscountPercent:number;

    // Card EMI : the EMI accounts that collect, and the cards
    EmiAccounts:UsedBikeAccount[];

    Cards:UsedBikeSaleCard[];

    // The working branch of the page (core business rule) : the
    // sales and the bikes are this branch's only. BlockMessage :
    // why the branch cannot sell ('' = it can)
    BranchId:number;

    BranchName:string;

    BlockMessage:string;

    // Credit : the rules of the Sales Invoice - MB (its switches)
    AllowCreditSale:boolean;

    EnforceCreditLimit:boolean;

    AllowEditCreditLimit:boolean;

    MaxCreditLimit:number;
}

export interface UsedBikeSaleCard
{
    CardSetupId:number;

    CardName:string;
}



export interface SaveUsedBikeSale
{
    SaleDate:string;

    UsedBikeId:number;

    CustomerId:number;

    // (not read by the server : the price is the bike's resale price)
    SalePrice:number;

    DiscountAmount:number;

    // Cash / Credit / CardEmi
    PaymentTerm:string;

    // Card EMI : the EMI account, the card, the months, the bank's
    // approval no
    EmiAccountCode:string;

    EmiAccountName:string;

    CardSetupId:number;

    CardName:string;

    EmiMonths:number;

    EmiTransactionRef:string;

    ReceivedAmount:number;


    ReceivedLedgerCode:string;

    // The Payment Desk rows (Checkout); the fields above are not
    // read by the server any more
    Payments:any[];

    // Credit sale : the part left on credit
    CreditAmount:number;

    Note:string;
}

