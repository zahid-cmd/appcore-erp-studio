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

    PaidFromLedgerCode:string;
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

    SalePrice:number;

    CostAmount:number;

    ReceivedAmount:number;

    ReceivedLedgerCode:string;

    ReceivedLedgerName:string;

    DueAmount:number;

    Note:string;

    // Pending / Done
    TransferStatus:string;

    TransferDate:string;

    // Draft / Posted
    Status:string;
}

export interface UsedBikeSaleBike
{
    UsedBikeId:number;

    Label:string;

    ChassisNo:string;

    ProductName:string;

    TotalCost:number;

    ResalePrice:number;
}

export interface UsedBikeSaleCustomer
{
    CustomerId:number;

    Label:string;

    IsWalkIn:boolean;
}

export interface UsedBikeSalesPage
{
    Sales:UsedBikeSaleRow[];

    Bikes:UsedBikeSaleBike[];

    Customers:UsedBikeSaleCustomer[];

    Accounts:UsedBikeAccount[];

    // yyyy-MM-dd
    Today:string;
}

export interface SaveUsedBikeSale
{
    SaleDate:string;

    UsedBikeId:number;

    CustomerId:number;

    SalePrice:number;

    ReceivedAmount:number;

    ReceivedLedgerCode:string;

    Note:string;
}
