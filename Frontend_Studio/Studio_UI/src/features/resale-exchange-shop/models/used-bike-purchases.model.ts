//===============================================================
// Purchase - Used Bikes (Resale & Exchange > Sales & Purchase
// Operation; owner 2026-11-28)
//
// The company buys used bikes from a person (a Customer profile).
// Draft -> Posted. Whole taka, no VAT, no payment on the page :
// the amount goes on the customer's own ledger and a Payment
// Voucher pays it later. On Post each bike comes into the Used
// Bikes stock.
//===============================================================


// The papers / things that can come with a bought bike
export const USED_BIKE_PURCHASE_PAPERS:
    { code:string; label:string }[] =
[
    { code:'SalesInvoice', label:'Sales Invoice' },
    { code:'DeliveryChallan', label:'Delivery Challan' },
    { code:'RegistrationPapers', label:'Registration Papers' },
    { code:'TaxToken', label:'Tax Token' },
    { code:'FitnessInsurance', label:'Fitness / Insurance' },
    { code:'SellerNid', label:"Seller's NID Copy" },
    { code:'Key', label:'Key' },
    { code:'SpareKey', label:'Spare Key' }
];


export interface UsedBikePurchaseLine
{
    Brand:string;

    Model:string;

    Color:string;

    // Brand + Model + Color
    ProductName:string;

    ChassisNo:string;

    EngineNo:string;

    // Optional
    RegistrationNo:string;

    // yyyy-MM-dd, '' = not given
    RegistrationDate:string;

    // km, null = not given
    MeterReading:number | null;

    PurchasePrice:number;

    // Codes of USED_BIKE_PURCHASE_PAPERS
    Papers:string[];

    // The Used Bikes stock row (a posted purchase)
    UsedBikeId:number | null;
}


export interface UsedBikePurchaseRow
{
    UsedBikePurchaseId:number;

    PurchaseNo:string;

    // yyyy-MM-dd
    PurchaseDate:string;

    CustomerId:number;

    CustomerCode:string;

    CustomerName:string;

    CustomerPhone:string;

    BikeCount:number;

    TotalAmount:number;

    Narration:string;

    // Draft / Posted / Cancelled
    Status:string;

    // yyyy-MM-dd, '' = not posted
    PostedDate:string;

    // Cancelled : why, and when (yyyy-MM-dd)
    CancelReason:string;

    CancelledDate:string;

    // Exchange : the LAST Sales Invoice - MB it was used on ('' =
    // not used), the total used so far, the last invoice date
    ExchangeInvoiceNo:string;

    ExchangeAmount:number;

    ExchangeDate:string;

    // Every use (a purchase can be used on several invoices)
    ExchangeUses:{ InvoiceNo:string; Date:string; Amount:number }[];

    Lines:UsedBikePurchaseLine[];
}


// The seller : a Customer profile
export interface UsedBikePurchaseSeller
{
    CustomerId:number;

    // Name - phone
    Label:string;

    CustomerCode:string;

    CustomerName:string;

    Phone:string;

    Address:string;
}


export interface UsedBikePurchasesPage
{
    Purchases:UsedBikePurchaseRow[];

    Sellers:UsedBikePurchaseSeller[];

    // yyyy-MM-dd
    Today:string;

    // The working branch of the page (core business rule) : the
    // purchases are this branch's only. BlockMessage : why the
    // branch cannot buy ('' = it can)
    BranchId:number;

    BranchName:string;

    BlockMessage:string;
}


export interface SaveUsedBikePurchase
{
    // yyyy-MM-dd
    PurchaseDate:string;

    CustomerId:number;

    Narration:string;

    Lines:UsedBikePurchaseLine[];
}
