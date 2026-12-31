//===============================================================
// Sales Invoices model (shared by Sales Invoices - SP / AC / MB)
//
// Field names = the API (PascalCase, CONTRACT.md section 7).
// The server is the single source of every figure : the page
// sends quantities / price edits / discounts and shows the quote.
//===============================================================

import
{
    VoucherDebitLine
}
from '../../../../shared/components/accounting/accounting.models';

import
{
    EmiSchemeOption
}
from '../../../../shared/components/accounting/accounting.models';


export type SalesInvoicePageType =
    'SP'
    |
    'AC'
    |
    'MB';

// Draft -> Approved -> Posted ; Cancelled
export type SalesInvoiceStatus =
    'Draft'
    |
    'Approved'
    |
    'Posted'
    |
    'Cancelled';

// Special discount on the whole invoice
export type SalesInvoiceSpecialType =
    'None'
    |
    'Percent'
    |
    'Amount';


//===============================================================
// A batch a line takes its units from (FIFO)
//===============================================================

export interface SalesInvoiceAllocation
{
    // 0 = unallocated (sold without stock)
    StockBatchId:
        number;
    BatchNo:
        string;
    Quantity:
        number;
    // Batch MRP
    Mrp:
        number;
    // Selling price of these units
    UnitPrice:
        number;
    UnitCost:
        number;
    // Cost of these units
    Value:
        number;
    VatRate:
        number;
    BaseVatPerUnit:
        number;
}


//===============================================================
// A priced line (quote / saved invoice)
//===============================================================

export interface SalesInvoiceLine
{
    // 0 in a quote
    SalesInvoiceLineId:
        number;
    LineNo:
        number;
    // Spare Parts / Lubricants
    ProductType:
        string;
    ProductId:
        number;
    ProductCode:
        string;
    PartNumber:
        string;
    // "<Part No> - <Part Name>"
    ProductName:
        string;
    Unit:
        string;
    Quantity:
        number;
    // Lowest MRP of the batches taken
    Mrp:
        number;
    // "500.00" or "6 @ 500.00 + 4 @ 550.00"
    MrpText:
        string;
    HasMixedMrp:
        boolean;
    MrpCount:
        number;
    PriceEdited:
        boolean;
    // Edited price, else Gross / Quantity
    UnitPrice:
        number;
    GrossAmount:
        number;
    // None / Campaign / Membership
    DiscountSource:
        string;
    // e.g. "Membership GOLD 5%"
    DiscountLabel:
        string;
    CampaignMembershipPercent:
        number;
    CampaignMembershipAmount:
        number;
    // The line % typed
    SpecialDiscountPercent:
        number;
    // The line Tk typed (per line % OR Tk)
    SpecialDiscountTk:
        number;
    // Line % or its share of the invoice special
    SpecialAmount:
        number;
    NetAmount:
        number;
    FractionalShare:
        number;
    // Net - FractionalShare
    LineTotal:
        number;
    VatRate:
        number;
    VatInside:
        number;
    // VAT added on top of the net (in LineTotal); 0 = inside the price
    VatOnTop:
        number;
    BaseVat:
        number;
    CostAmount:
        number;
    PriceAdjustmentShare:
        number;
    NetExclVat:
        number;
    BelowCost:
        boolean;
    BelowCostMessage:
        string;
    StockShort:
        boolean;
    // Saleable on hand in the warehouse
    OnHand:
        number;
    UnallocatedQuantity:
        number;
    ReturnedQuantity:
        number;
    Allocations:
        SalesInvoiceAllocation[];
    // MB : the bike sold (null / '' on SP / AC lines)
    MotorBikeUnitId?:
        number | null;
    ChassisNo?:
        string;
    EngineNo?:
        string;
    // Electric : a motor number ("Motor No")
    IsElectric?:
        boolean;
    ColorName?:
        string;
    ManufactureYear?:
        number | null;
    CkdStatus?:
        string;
    // MB : free accessories kept Pending on purpose (accessory ids, "4,9")
    GiftHold?:
        string;
    // MB : the Membership Card picked for this bike (null = none)
    MembershipCardId?:
        number | null;
    // MB : the fee of that card, in the invoice total (0 = none)
    MembershipFee?:
        number;
    // Pending / Delivered / Cancelled
    DeliveryStatus?:
        string;
    DeliveredDate?:
        string;
    // MB : registration taken for this chassis
    IsRegistered?:
        boolean;
}


//===============================================================
// The customer's active membership
//===============================================================

export interface SalesInvoiceMembership
{
    MembershipId:
        number;
    MembershipNo:
        string;
    CardName:
        string;
    SpDiscountPercent:
        number;
    DiscountLedgerCode:
        string;
    // yyyy-MM-dd
    ExpiryDate:
        string;
}


//===============================================================
// Customer look-up (by phone) / walk-in created
//===============================================================

// Customer live search : one match (phone 1 / 2, name or code)
export interface SalesInvoiceCustomerSearchItem
{
    CustomerId:
        number;
    CustomerCode:
        string;
    CustomerName:
        string;
    DisplayName:
        string;
    Phone1:
        string;
    Phone2:
        string;
    CustomerType:
        string;
    IsWalkIn:
        boolean;
    // Corporate / Institution (Inbound)
    IsCorporate:
        boolean;
    MatchedOn:
        string;
}

export interface SalesInvoiceCustomer
{
    Found:
        boolean;
    CustomerId:
        number;
    CustomerCode:
        string;
    DisplayName:
        string;
    Name:
        string;
    Phone:
        string;
    Address:
        string;
    // Inbound / Outside
    CustomerType:
        string;
    IsWalkIn:
        boolean;
    // Inbound / Outside / Walk-in
    CustomerTag:
        string;
    // Corporate / Institution (Inbound) : may buy on a Corporate sale
    IsCorporate:
        boolean;
    IsActive:
        boolean;
    ReceivableLedgerCode:
        string;
    // + Dr (owes us) / - Cr
    Balance:
        number;
    // Dr / Cr / ''
    BalanceSide:
        string;
    // 0 = cash only
    CreditLimit:
        number;
    // Customer Profiles : Stop Sale Until Due Cleared
    StopSaleOnDue?:
        boolean;
    Membership:
        SalesInvoiceMembership | null;
    CanAddWalkIn:
        boolean;
    Message:
        string;
}


//===============================================================
// A product found by the search box / a scanned barcode
//===============================================================

export interface SalesInvoiceProduct
{
    ProductId:
        number;
    ProductCode:
        string;
    PartNumber:
        string;
    PartName:
        string;
    ProductName:
        string;
    // Spare Parts / Lubricants
    ProductType:
        string;
    Unit:
        string;
    OnHand:
        number;
    // Lowest saleable MRP (else current MRP; 0 = not priced)
    Mrp:
        number;
    LatestMrp:
        number;
    // On hand in batches whose price is not set yet (not saleable)
    UnpricedOnHand?:
        number;
    // A gift accessory (Additional / Promotional) : cannot be sold
    GiftOnly?:
        boolean;
    HasMixedMrp:
        boolean;
    MrpCount:
        number;
    // Set when a batch barcode was scanned
    ScannedBatchId:
        number | null;
    IsActive:
        boolean;
    // Product Shelf : category chips / sub category filter
    ProductCategoryId:
        number;
    ProductSubCategoryId:
        number;
    // Full URL of the product image ('' = icon)
    ImageUrl:
        string;
}


//===============================================================
// Page switches (resolved by the server)
//===============================================================

export interface SalesInvoiceSwitches
{
    // 0021
    PostOnApproval:
        boolean;
    // 0022
    AllowCreditSale:
        boolean;
    // Edit Credit Limit on Sales Invoice (0107 / 0108 / 0109) and
    // its Max Limit (Tk; null = not set)
    AllowEditCreditLimit?:
        boolean;

    MaxCreditLimit?:
        number | null;
    // 0023 (only with 0022)
    EnforceCreditLimit:
        boolean;
    // 0024
    AllowPriceEdit:
        boolean;
    // 0024 Value; null = no limit
    MaxPriceEditPercent:
        number | null;
    // 0025
    AllowDiscount:
        boolean;
    // 0025 Value; null = no limit
    MaxDiscountPercent:
        number | null;
    // MB : Taka limit of the special discount on the invoice
    MaxDiscountTk:
        number | null;
    // 0026
    BlockSaleBelowCost:
        boolean;
    // 0027
    AllowSaleWithoutStock:
        boolean;
    // 0028
    BackDatedSales:
        boolean;
    // 0029
    AllowCancelPosted:
        boolean;
    // 0029 Value; null = any time
    CancelWithinDays:
        number | null;
    // 0030
    PrintAfterPosting:
        boolean;
    // 0031
    AllowWalkInCustomers:
        boolean;
    // 0123 MB / 0124 SP / 0125 AC : Stop Sale While Customer Owes
    StopSaleOnDue?:
        boolean;
    // 0032
    SellAtBatchMrp:
        boolean;
    // Allow Fractional Discount (MB 0018 / SP 0033 / AC 0053) :
    // Tk typed on the invoice, at most MaxFractionalDiscount
    AllowFractionalDiscount:
        boolean;
    // null = no limit
    MaxFractionalDiscount:
        number | null;
    // The switch's Default Value (Tk) : filled in on a new
    // invoice; null = none
    DefaultFractionalDiscount?:
        number | null;
    // MB 0073 Allow Corporate Sale, window 0074 / 0075
    // (yyyy-MM-dd; '' = open)
    AllowCorporateSale:
        boolean;
    CorporateSaleFrom:
        string;
    CorporateSaleUntil:
        string;
    // MB 0013 Registration Fees on Invoice (the Registration button)
    AllowRegistration:
        boolean;
    // MB : the two EMI sale types (0015 / 0014; false with EMI
    // Management off)
    AllowCreditCardEmi:
        boolean;
    AllowInHouseEmi:
        boolean;
}


//===============================================================
// MB : a registration type usable on the invoice date
// (Registration Configuration : current fee and cost)
//===============================================================

export interface SalesInvoiceRegistrationOption
{
    RegistrationTypeId:
        number;
    Code:
        string;
    Name:
        string;
    // Fuel / Electric ('' = any)
    VehiclePower:
        string;
    IsDefault:
        boolean;
    // false : no current fee / cost today (listed, cannot be taken)
    HasRates:
        boolean;
    // Collection per chassis
    Minimum:
        number;
    Maximum:
        number;
}


//===============================================================
// Defaults
//===============================================================

export interface SalesInvoiceBranch
{
    BranchId:
        number;
    BranchCode:
        string;
    BranchName:
        string;
}

// Add Items filter : category, or sub category (ParentId = category)
export interface SalesInvoiceCategory
{
    Id:
        number;
    ParentId:
        number;
    Code:
        string;
    Name:
        string;
}

export interface SalesInvoiceWarehouse
{
    WarehouseId:
        number;
    WarehouseCode:
        string;
    WarehouseName:
        string;
    IsDefault:
        boolean;
    HasStock:
        boolean;
}

export interface SalesInvoicePerson
{
    UserProfileId:
        number;
    DisplayName:
        string;
    UserName:
        string;
}

export interface SalesInvoiceDefaults
{
    PageType:
        string;
    // '' when no number can be given (Message says why)
    NextNumberPreview:
        string;
    // yyyy-MM-dd
    Today:
        string;
    InvoiceDate:
        string;
    Message:
        string;
    Branch:
        SalesInvoiceBranch;
    FinancialYearId:
        number;
    FinancialYearName:
        string;
    FinancialYearCode:
        string;
    // Default first
    Warehouses:
        SalesInvoiceWarehouse[];
    DefaultWarehouseId:
        number | null;
    // Business Configuration / Branch Assignment : false = the
    // page is blocked here (BranchLineMessage says why)
    BusinessLine:
        string;
    UserAllottedToBranch:
        boolean;
    BranchRunsLine:
        boolean;
    BranchLineMessage:
        string;
    SalesPersons:
        SalesInvoicePerson[];
    // Current user
    DefaultSalesPersonId:
        number;
    Categories:
        SalesInvoiceCategory[];
    SubCategories:
        SalesInvoiceCategory[];
    Switches:
        SalesInvoiceSwitches;
    // Page activity "Give Special Discount" (0025 is separate)
    CanGiveSpecialDiscount:
        boolean;
    CanApprove:
        boolean;
    CanReturn:
        boolean;
    CanPost:
        boolean;
    CanCancel:
        boolean;
    CanPrint:
        boolean;
    // Page action "Edit Credit Limit" (the Credit Sale pop-up)
    CanEditCreditLimit?:
        boolean;
    // Payment term tabs : "Credit Sale" / "EMI Sale" activities;
    // EmiAvailable = the page takes EMI (MB)
    CanCreditSale?:
        boolean;
    CanEmiSale?:
        boolean;
    EmiAvailable?:
        boolean;
    VatApplicable:
        boolean;
    VatApplicableSince:
        string;
    MaxPriceEditPercent:
        number | null;
    MaxDiscountPercent:
        number | null;
    // MB : Taka limit of the special discount on the invoice
    MaxDiscountTk:
        number | null;
    // MB : registration types usable on the date, and the "Reverse
    // Registration" permission
    RegistrationOptions?:
        SalesInvoiceRegistrationOption[];
    CanReverseRegistration?:
        boolean;
}


//===============================================================
// Quote (server pricing of the page's lines)
//===============================================================

// EMI row of the invoice (2026-11-22) : the bank's deduction, who
// pays it and the EMI Reimbursement Scheme found for it
export interface SalesInvoiceEmiScheme
{
    DeductionAmount: number;
    CustomerAmount: number;
    CompanyAmount: number;
    SchemeCode: string;
    BrandName: string;
    ClaimChargeAmount: number;
    ClaimInterestAmount: number;
    ClaimAmount: number;
    BankAmount: number;
    Note: string;

    // The picked scheme : its tenure (0 = all), the interest of
    // that tenure, the extra interest of the longer tenure
    SchemeTenureMonths: number;
    SchemeInterestAmount: number;
    ExtraInterestAmount: number;

    // The picker of the EMI row : the schemes of the bike's brand,
    // valid on the invoice date
    Schemes: EmiSchemeOption[];
}


export interface SalesInvoiceQuote
{
    // The EMI row (null = no EMI row)
    Emi?:
        SalesInvoiceEmiScheme | null;

    // In the order sent (LineNo 1..n)
    Lines:
        SalesInvoiceLine[];
    TotalQuantity:
        number;
    GrossAmount:
        number;
    CampaignDiscount:
        number;
    MembershipDiscount:
        number;
    CampaignMembershipDiscount:
        number;
    SpecialDiscount:
        number;
    FractionalDiscount:
        number;
    InvoiceTotal:
        number;
    TotalVatInside:
        number;
    TotalBaseVat:
        number;
    CostAmount:
        number;
    PaidAmount:
        number;
    DueAmount:
        number;
    VatApplicable:
        boolean;
    Membership:
        SalesInvoiceMembership | null;
    // Receivable before this invoice, + = Dr
    CustomerBalance:
        number;
    CreditLimit:
        number;
    // Save allowed
    Warnings:
        string[];
    // Save would refuse
    Errors:
        string[];
    CanSave:
        boolean;
    // MB : Fuel / Electric of the bikes on the invoice
    BikePowers?:
        string[];
    // MB : registration priced (in InvoiceTotal)
    RegistrationTypeName?:
        string;
    RegistrationAmount?:
        number;

    // MB : partial payment per chassis (0 = the fees in full)
    RegistrationPartialAmount?:
        number;
    RegistrationCount?:
        number;
    RegistrationTotal?:
        number;
    // MB : Membership Fees of the cards picked (in the total)
    MembershipFeeTotal?:
        number;
    // MB : booking taken (its advance is paid already)
    BookingNo?:
        string;
    BookingAdvance?:
        number;
    // MB : Exchange - the purchase taken, the value counted as paid
    ExchangePurchaseNo?:
        string;
    ExchangeAmount?:
        number;
}


// Exchange (MB) : a posted Purchase - Used Bikes of the customer
// that can be taken on the invoice (its value counts as paid)
export interface ExchangeChoice
{
    UsedBikePurchaseId:
        number;
    PurchaseNo:
        string;
    // yyyy-MM-dd
    PurchaseDate:
        string;
    BranchName:
        string;
    BikeCount:
        number;
    Bikes:
        string;
    TotalAmount:
        number;
    // used on other invoices; what can be used now
    UsedAmount:
        number;
    LeftAmount:
        number;
}


//===============================================================
// List row
//===============================================================

export interface SalesInvoiceListItem
{
    // The id used in links and API calls (uuid v7)
    PublicId?:
        string;

    SalesInvoiceId:
        number;
    PageType:
        string;
    InvoiceNo:
        string;
    // yyyy-MM-dd
    InvoiceDate:
        string;
    BranchName:
        string;
    WarehouseName:
        string;
    CustomerCode:
        string;
    // The customer's Display Name
    CustomerName:
        string;
    CustomerPhone:
        string;
    // Inbound / Outside / Walk-in
    CustomerTag:
        string;
    // MB : Regular / Corporate; others ''
    SaleType:
        string;
    // (2026-11-27) Cash / Credit / EMI ('' = before the terms) and
    // CreditCard / InHouse for EMI : the list's invoice type
    PaymentTerm?:
        string;
    EmiType?:
        string;
    LineCount:
        number;
    InvoiceTotal:
        number;
    PaidAmount:
        number;
    DueAmount:
        number;
    // In-House EMI : the principal a posted return settled, and the
    // state (Returned for Resale / Returned to Regular Stock)
    ReturnAdjusted:
        number;
    // the booking advance and the exchange value (Adjusted column)
    BookingAdvance?:
        number;
    ExchangeAmount?:
        number;
    ReturnState:
        string;
    Status:
        string;
    // MB : '' / Collected / Partial / Locked / Cancelled
    RegistrationCollection:
        string;
    RegistrationDue:
        number;
    // checks received on the invoice, not cleared yet (inside Paid)
    CheckInHand?:
        number;
    CheckNote?:
        string;
    // the part of the Due that is the recovery charge of a
    // dishonoured check, not the price
    CheckCharge?:
        number;
    // several chassis that differ : "2 collected, 1 partial"
    RegistrationNote:
        string;
    // MB : bikes of a posted invoice, and how many still wait for
    // their delivery
    BikeCount?:
        number;
    DeliveryPending?:
        number;
    // The product(s) sold (list : under the customer)
    ProductText?:
        string;
    CreatedDate:
        string;
}


//===============================================================
// One invoice (by id)
//===============================================================

export interface SalesInvoice
{
    // The id used in links and API calls (uuid v7)
    PublicId?:
        string;

    SalesInvoiceId:
        number;
    PageType:
        string;
    InvoiceNo:
        string;
    // yyyy-MM-dd
    InvoiceDate:
        string;
    BranchId:
        number;
    BranchCode:
        string;
    BranchName:
        string;
    FinancialYearId:
        number;
    WarehouseId:
        number;
    WarehouseName:
        string;
    SalesPersonId:
        number | null;
    SalesPersonName:
        string;
    CustomerId:
        number;
    CustomerCode:
        string;
    CustomerName:
        string;
    CustomerPhone:
        string;
    CustomerAddress:
        string;
    CustomerType:
        string;
    CustomerIsWalkIn:
        boolean;
    CustomerTag:
        string;
    // MB : Regular / Corporate; others ''
    SaleType:
        string;
    // Cash / Credit / EMI ('' = before the terms)
    PaymentTerm?:
        string;
    EmiAccountCode?:
        string;
    EmiAccountName?:
        string;
    // Credit : the amount left on credit (0 = the whole balance)
    CreditAmount?:
        number;
    // In-House EMI (EmiType InHouse) : the EMI Plan and the months
    EmiPlanCode?:
        string;

    EmiMonths?:
        number;

    // In-House EMI : registration in the name of - 'Customer' /
    // 'Company' (the registration is then mandatory on the invoice)
    EmiRegistrationIn?:
        string;

    // CreditCard / InHouse ('' = not an EMI sale)
    EmiType?:
        string;
    ReceivableLedgerCode:
        string;
    MembershipId:
        number | null;
    MembershipNo:
        string;
    MembershipCardName:
        string;
    MembershipDiscountPercent:
        number;
    VatApplicable:
        boolean;
    // SP : Workshop Configuration, "Show VAT on Prints"
    ShowVatOnPrint?:
        boolean;
    InvoiceSpecialType:
        SalesInvoiceSpecialType;
    InvoiceSpecialValue:
        number;
    TotalQuantity:
        number;
    GrossAmount:
        number;
    CampaignDiscount:
        number;
    MembershipDiscount:
        number;
    CampaignMembershipDiscount:
        number;
    SpecialDiscount:
        number;
    FractionalDiscount:
        number;
    InvoiceTotal:
        number;
    TotalVatInside:
        number;
    TotalBaseVat:
        number;
    CostAmount:
        number;
    PaidAmount:
        number;
    DueAmount:
        number;
    // In-House EMI : the principal settled by a posted return, the
    // return number(s) and the state ('' / Returned for Resale /
    // Returned to Regular Stock)
    ReturnAdjusted:
        number;
    ReturnNos:
        string;
    ReturnState:
        string;
    // MB : registration fees still to collect, not on the invoice
    RegistrationDue:
        number;
    // checks received on the invoice, not cleared yet (inside Paid)
    CheckInHand?:
        number;
    CheckNote?:
        string;
    // the part of the Due that is the recovery charge of a
    // dishonoured check, not the price
    CheckCharge?:
        number;
    Narration:

        string;
    Status:
        string;
    // '' until posted
    JournalNo:
        string;
    ReceiptVoucherId:
        number | null;
    ReceiptVoucherNo:
        string;
    CancelReason:
        string;
    CreatedBy:
        number;
    CreatedByName:
        string;
    CreatedDate:
        string;
    ModifiedBy:
        number | null;
    ModifiedDate:
        string;
    ApprovedBy:
        number | null;
    ApprovedByName:
        string;
    ApprovedDate:
        string;
    PostedBy:
        number | null;
    PostedByName:
        string;
    PostedDate:
        string;
    CancelledBy:
        number | null;
    CancelledByName:
        string;
    CancelledDate:
        string;
    Lines:
        SalesInvoiceLine[];
    // Payment Desk rows saved (= the Receipt Voucher debit rows)
    Payments:
        VoucherDebitLine[];
    // MB : registration on the invoice (status '' = none, Active,
    // Reversed)
    RegistrationTypeId?:
        number | null;
    RegistrationTypeName?:
        string;
    RegistrationAmount?:
        number;

    // MB : partial payment per chassis (0 = the fees in full)
    RegistrationPartialAmount?:
        number;
    RegistrationCount?:
        number;
    RegistrationTotal?:
        number;
    // MB : Membership Fees of the cards picked (in the total)
    MembershipFeeTotal?:
        number;
    RegistrationCommission?:
        number;
    RegistrationStatus?:
        string;
    RegistrationReversalNo?:
        string;
    RegistrationReversedDate?:
        string;
    RegistrationReverseReason?:
        string;
    // MB : Exchange - the purchase taken (its value is paid already)
    ExchangePurchaseId?:
        number | null;
    ExchangePurchaseNo?:
        string;
    ExchangeAmount?:
        number;
    // MB : booking converted by the invoice (advance paid already)
    BookingId?:
        number | null;
    // every booking taken (BookingNo = the numbers, BookingAdvance
    // = the total)
    BookingIds?:
        number[];
    BookingNo?:
        string;
    BookingAdvance?:
        number;
    // MB : the Sales Enquiry of the sale (Enquiry Driven Customer
    // Setup)
    SalesEnquiryId?:
        number | null;
    SalesEnquiryNo?:
        string;
    // The Sales Quotation it was made from
    QuotationId?:
        number | null;
    QuotationNo?:
        string;
}


//===============================================================
// Requests
//===============================================================

// A line sent (quote / create / update)
export interface CreateSalesInvoiceLine
{
    // SparePartId (SP)
    ProductId:
        number;
    Quantity:
        number;
    // Price edit; null = batch MRP(s)
    UnitPrice:
        number | null;
    // null = none
    SpecialDiscountPercent:
        number | null;
    // Tk on the line (per line % OR Tk); null = none
    SpecialDiscountTk?:
        number | null;
    // MB : the bike (chassis) sold; quantity 1
    MotorBikeUnitId?:
        number | null;
}

// A Payment Desk row sent (= ReceiptVoucherDebitDto)
export interface SalesInvoicePaymentRow
{
    Mode:
        string;
    LedgerType:
        string;
    SubGroupCode:
        string;
    SubGroupName:
        string;
    LedgerCode:
        string;
    LedgerName:
        string;
    AccountId:
        number;
    Amount:
        number;
    ShortNotes:
        string;
    ChargePercent:
        number;
    ChargeAmount:
        number;
    ChargeBorneBy:
        string;
    CardSetupId:
        number;
    CardName:
        string;
    TransactionRef:
        string;
    TenureMonths:
        number;
    InterestPercent:
        number;
    InterestAmount:
        number;
    TotalCharged:
        number;
    // EMI : the customer's part of the card charge / interest
    CustomerChargeAmount?:
        number;
    CustomerInterestAmount?:
        number;
    // EMI : the picked scheme, the interest of its tenure
    EmiSchemeCode?:
        string;
    EmiSchemeInterestAmount?:
        number;
    CheckNo:
        string;
    // yyyy-MM-dd
    CheckDate:
        string;
    CheckBank:
        string;
    CheckStatus:
        string;
    ClearedVoucherNo:
        string;
}

export interface CreateSalesInvoice
{
    // Ignored by the server (the controller's own)
    PageType:
        SalesInvoicePageType;
    // yyyy-MM-dd
    InvoiceDate:
        string;
    // Ignored when the token has a branch
    BranchId:
        number;
    WarehouseId:
        number;
    // null = current user
    SalesPersonId:
        number | null;
    CustomerId:
        number;
    Lines:
        CreateSalesInvoiceLine[];
    InvoiceSpecialType:
        SalesInvoiceSpecialType;
    // % or Tk
    InvoiceSpecialValue:
        number;
    // Fractional discount typed on the invoice (Tk)
    FractionalDiscount:
        number;
    Payments:
        SalesInvoicePaymentRow[];
    // Single line, at most 500
    Narration:
        string;
    // MB : Regular / Corporate; others ''
    SaleType:
        string;
    // Cash / Credit / EMI ; EMI : the EMI account
    PaymentTerm?:
        string;
    EmiAccountCode?:
        string;
    // Credit : the amount left on credit (the Credit Sale pop-up)
    CreditAmount?:
        number;
    // In-House EMI (EmiType InHouse) : the EMI Plan and the months;
    // the balance left on the invoice is financed
    EmiPlanCode?:
        string;

    EmiMonths?:
        number;

    // In-House EMI : registration in the name of - 'Customer' /
    // 'Company' (the registration is then mandatory on the invoice)
    EmiRegistrationIn?:
        string;

    // EMI : CreditCard (the account is the EMI row's, on Checkout)
    // or InHouse
    EmiType?:
        string;
    // MB : registration (null = none); amount per chassis; the
    // chassis registered (MotorBikeUnitId)
    RegistrationTypeId?:
        number | null;
    RegistrationAmount?:
        number;

    // MB : partial payment per chassis (0 = the fees in full)
    RegistrationPartialAmount?:
        number;
    RegistrationUnitIds?:
        number[];
    // MB : Exchange - the customer's posted purchase taken (null = none)
    ExchangePurchaseId?:
        number | null;
    // MB : the customer's open booking taken (null = none)
    BookingId?:
        number | null;
    // several bookings of the customer (advances add up)
    BookingIds?:
        number[];
    // MB, Enquiry Driven Customer Setup ON : the Sales Enquiry
    // the sale comes from (required then)
    SalesEnquiryId?:
        number | null;
    // The Sales Quotation it is made from (Convert to Invoice)
    QuotationId?:
        number | null;
}

export interface UpdateSalesInvoice
    extends CreateSalesInvoice
{
    SalesInvoiceId:
        number;
}

export interface SalesInvoiceWalkIn
{
    Name:
        string;
    Phone:
        string;
    Address:
        string;
}


//===============================================================
// Saved (create / update / post)
//===============================================================

export interface SalesInvoiceSaved
{
    // The id used in links and API calls (uuid v7)
    PublicId?:
        string;

    SalesInvoiceId:
        number;
    InvoiceNo:
        string;
    Status:
        string;
    Posted:
        boolean;
    // '' = no payment
    ReceiptVoucherNo:
        string;
    Warnings:
        string[];
}


//===============================================================
// Notice the form leaves for the list (router state) after Save /
// Post / Approve / Return / Cancel : shown inline (no toasts)
//===============================================================

export type SalesInvoiceNoticeTone =
    'ok'
    |
    'warn'
    |
    'error';

export interface SalesInvoiceListNotice
{
    siNotice:
        string;
    siTone:
        SalesInvoiceNoticeTone;
    // A printable invoice : the list offers Print / Receipt links
    // (a print tab opened after a save may be blocked)
    // (the invoice's uuid)
    siPrintId?:
        string;
    // In-House EMI saved as a draft (2026-11-29) : the list shows
    // the notice, then offers to go to EMI Agreements (the invoice
    // no)
    siEmiAgreement?:
        string;
}


//===============================================================
// Helpers
//===============================================================

// Phone of a customer : 11 digits starting 01
export function isCustomerPhone
(
    value:
        string
):
    boolean
{
    return /^01\d{9}$/.test(
        (value ?? '').trim()
    );
}

// Text sent to the server : the database is UTF8 (2026-11-13),
// so Bangla and every language are kept; arrows, dashes and
// quotes still become their plain forms and control characters
// are dropped
export function toAsciiText
(
    value:
        string | null | undefined
):
    string
{
    return String(value ?? '')
        .replace(/\u2192/g, '->')
        .replace(/\u2190/g, '<-')
        .replace(/[\u2013\u2014\u2212]/g, '-')
        .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
        .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
        .replace(/\u2026/g, '...')
        .replace(/[\u00A0\u2007\u202F]/g, ' ')
        .replace(/\u00B7/g, '-')
        .replace(/\u00D7/g, 'x')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}


//===============================================================
// MB : a free accessory that goes with a bike (Bike Accessory
// Schemes of its model). Before posting : ProductId (the bike)
// and the branch's stock; posted : SalesInvoiceLineId + Status.
//===============================================================

export interface SalesInvoiceBikeGift
{
    ProductId:
        number;
    SalesInvoiceLineId:
        number;
    SchemeCode:
        string;
    SchemeKind:
        string;
    AccessoryId:
        number;
    ProductCode:
        string;
    AccessoryName:
        string;
    Quantity:
        number;
    OnHand:
        number;
    // '' = not posted yet; Issued / Pending
    Status:
        string;
}


//===============================================================
// MB : an active bike (model and colour), with or without stock :
// the Motor Bike Shelf shows the ones out of stock too
//===============================================================

export interface SalesInvoiceBikeModel
{
    ProductId:
        number;
    ProductCode:
        string;
    ProductName:
        string;
    ProductSubCategoryId:
        number;
    ModelName:
        string;
    ColorName:
        string;
    // 0 = not priced
    Mrp:
        number;
    ImageUrl:
        string;
}


//===============================================================
// MB : a bike in stock (model -> colour -> chassis picker)
//===============================================================

export interface SalesInvoiceBikeUnit
{
    MotorBikeUnitId:
        number;
    ProductId:
        number;
    ProductCode:
        string;
    ProductName:
        string;
    ProductSubCategoryId:
        number;
    ModelName:
        string;
    ColorName:
        string;
    ChassisNo:
        string;
    EngineNo:
        string;
    // Electric : a motor number ("Motor No")
    IsElectric?:
        boolean;
    // From the purchase / receiving ('' = not kept)
    KeyNo?:
        string;
    BatteryNo?:
        string;
    ManufactureYear:
        number | null;
    // Yes / No
    CkdStatus:
        string;
    // yyyy-MM-dd
    StockInDate:
        string;
    Mrp:
        number;
    // On another open (draft / approved) invoice
    OnInvoiceNo:
        string;
    // Picture of the model (full URL; '' = none) : the shelf
    ImageUrl:
        string;
    // The shelf in its pick-one form (Sales Warranty) : "In Stock" /
    // "Invoiced <no>"
    Note?:
        string;
}


// MB : the bike's warranty (Warranty Management › Warranty
// Configuration : the policy in force on the date)
export interface SalesInvoiceWarrantyPart
{
    PartName:
        string;
    PeriodValue:
        number;
    // Days / Months / Years
    PeriodUnit:
        string;
    KmLimit:
        number | null;
    Notes:
        string;
}

export interface SalesInvoiceWarranty
{
    ProductId:
        number;
    BrandName:
        string;
    PolicyCode:
        string;
    PolicyName:
        string;
    // true : the model's own policy (else the brand's)
    ModelPolicy:
        boolean;
    EffectiveFrom:
        string;
    EffectiveTo:
        string;
    PeriodValue:
        number;
    PeriodUnit:
        string;
    KmLimit:
        number | null;
    Terms:
        string;
    Exclusions:
        string;
    Parts:
        SalesInvoiceWarrantyPart[];
}


//===============================================================
// Sales Quotations - MB / SP / AC (the invoice page in quotation
// mode)
//===============================================================

export interface SaveSalesQuotation
    extends CreateSalesInvoice
{
    // A prospect when CustomerId is 0
    ProspectName:
        string;
    ProspectPhone:
        string;
    ProspectAddress:
        string;
    Terms:
        string;
    // MB : the exact bikes are named (one per quantity)
    SpecificUnits:
        boolean;
    Units:
        SalesQuotationUnit[];
}

// MB Specific unit : one bike of a quotation line
export interface SalesQuotationUnit
{
    // The model (MotorBikeId)
    ProductId:
        number;
    MotorBikeUnitId:
        number;
    ChassisNo:
        string;
    EngineNo:
        string;
    ColorName:
        string;
}

export interface SalesQuotationLine
{
    LineNo:
        number;
    ProductId:
        number;
    ProductCode:
        string;
    PartNumber:
        string;
    ProductName:
        string;
    Unit:
        string;
    Quantity:
        number;
    TypedPrice:
        number | null;
    TypedSpecialPercent:
        number | null;
    TypedSpecialTk:
        number | null;
    Mrp:
        number;
    UnitPrice:
        number;
    GrossAmount:
        number;
    DiscountLabel:
        string;
    DiscountAmount:
        number;
    NetAmount:
        number;
    VatInside:
        number;
    // MB Specific unit : the bikes of the line
    Units:
        SalesQuotationUnit[];
}

export interface SalesQuotation
{
    SalesQuotationId:
        number;
    PublicId:
        string;
    ProductType:
        SalesInvoicePageType;
    QuotationNo:
        string;
    // yyyy-MM-dd
    QuotationDate:
        string;
    ValidUntil:
        string;
    IsExpired:
        boolean;
    BranchId:
        number;
    BranchName:
        string;
    WarehouseId:
        number;
    SalesPersonId:
        number | null;
    SalesPersonName:
        string;
    CustomerId:
        number | null;
    IsProspect:
        boolean;
    CustomerCode:
        string;
    CustomerName:
        string;
    CustomerPhone:
        string;
    CustomerAddress:
        string;
    SaleType:
        string;
    InvoiceSpecialType:
        'None' | 'Percent' | 'Amount';
    InvoiceSpecialValue:
        number;
    FractionalDiscount:
        number;
    TotalQuantity:
        number;
    GrossAmount:
        number;
    DiscountAmount:
        number;
    QuotationTotal:
        number;
    TotalVatInside:
        number;
    Narration:
        string;
    Terms:
        string;
    // MB : the exact bikes are named on the lines
    SpecificUnits:
        boolean;
    // Open / Converted / Cancelled
    Status:
        string;
    SalesInvoiceNo:
        string;
    ConvertedDate:
        string;
    // A draft / approved invoice made from it
    HeldByInvoiceNo:
        string;
    CancelReason:
        string;
    CreatedByName:
        string;
    CreatedDate:
        string;
    Lines:
        SalesQuotationLine[];
}

export interface SalesQuotationListItem
{
    SalesQuotationId:
        number;
    PublicId:
        string;
    QuotationNo:
        string;
    QuotationDate:
        string;
    ValidUntil:
        string;
    IsExpired:
        boolean;
    BranchId:
        number;
    BranchName:
        string;
    IsProspect:
        boolean;
    CustomerName:
        string;
    CustomerPhone:
        string;
    ItemsText:
        string;
    TotalQuantity:
        number;
    QuotationTotal:
        number;
    SalesPersonName:
        string;
    Status:
        string;
    SalesInvoiceNo:
        string;
    HeldByInvoiceNo:
        string;
}

export interface SalesQuotationSaved
{
    PublicId:
        string;
    QuotationNo:
        string;
}


//===============================================================
// The stage of the checks of a sale that are not cleared yet, read
// from the check note "check 123 (Tk 5,000, deposited), ..." (owner
// 2026-12-03) :
//   Dishonoured : one of them was dishonoured
//   Pending     : one of them is still in hand (not deposited)
//   Deposited   : every one is deposited, waiting in clearing
//   ''          : no check is held
//===============================================================

export function checkStageOf
(
    note:
        string | null | undefined
):
    '' | 'Dishonoured' | 'Pending' | 'Deposited'
{
    const text =
        (note ?? '').toLowerCase();

    if (!text.includes('check '))
    {
        return '';
    }

    if (text.includes('dishonoured'))
    {
        return 'Dishonoured';
    }

    const checks =
        text.split('check ').length - 1;

    const deposited =
        text.split('deposited').length - 1;

    return deposited >= checks ? 'Deposited' : 'Pending';
}


//===============================================================
// Sales Invoices - MB : Enquiry Driven Customer Setup (owner
// 2026-12-03). Driven = the company has Enquiry Management and the
// switch CFG-MOD-010-0042 is ON; then the open Sales Enquiries the
// invoice can be made from.
//===============================================================

export interface SalesInvoiceEnquiry
{
    SalesEnquiryId:
        number;
    EnquiryNo:
        string;
    EnquiryDate:
        string;
    BranchName:
        string;
    EnquirerName:
        string;
    EnquirerMobile:
        string;
    ModelName:
        string;
    PreferredColor:
        string;
    // the enquirer's mobile is a customer's phone already
    IsCustomer:
        boolean;

    // Self / Referrer : a referrer is never the buyer, he stays
    // free for more sales
    EnquiryFor:
        string;

    // the invoice's own enquiry : the referrer who brought the sale
    ReferredBy:
        string;
}

// Membership Card On Bike Sale (switch CFG-MOD-008-0122, owner
// 2026-12-04) : is the pick shown, and the cards it lists
export interface SalesInvoiceMembershipCard
{
    MembershipCardId:
        number;
    CardCode:
        string;
    CardName:
        string;
    IsComplimentary:
        boolean;
    // 0 : Complimentary. Collected in Membership Fees Collection
    FeeAmount:
        number;
    ValidityMonths:
        number;
    FreeServiceCount:
        number;
    // The facilities of the card's policy (the pick pop-up)
    CardDesign:
        string;
    CardRank:
        number;
    RenewalFee:
        number;
    ServiceInterval:
        number;
    ServiceIntervalUnit:
        string;
    SparePartsDiscountPercent:
        number;
    LubricantDiscountPercent:
        number;
    AccessoriesDiscountPercent:
        number;
    ServiceChargeDiscountPercent:
        number;
}

export interface SalesInvoiceMembershipCards
{
    On:
        boolean;
    Cards:
        SalesInvoiceMembershipCard[];
}

export interface SalesInvoiceEnquiryLink
{
    Driven:
        boolean;
    Enquiries:
        SalesInvoiceEnquiry[];
}


//===============================================================
// Sales Invoices - MB : the service schedule of a bike sold on the
// invoice (owner 2026-12-05 : printed with the invoice; dates only)
//===============================================================

export interface SalesInvoiceServiceScheduleRow
{
    SequenceNo:
        number;
    ServiceName:
        string;
    // Free / Paid
    ServiceType:
        string;
    DueDate:
        string;
    // the last day of the service (due day + grace days)
    LastDate:
        string;
    GraceDays:
        number;
    Status:
        string;
}

export interface SalesInvoiceServiceSchedule
{
    ChassisNo:
        string;
    EngineNo:
        string;
    ModelName:
        string;
    BrandName:
        string;
    ColorName:
        string;
    PolicyCode:
        string;
    SaleDate:
        string;
    Rows:
        SalesInvoiceServiceScheduleRow[];
}
