//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.SalesOperations.Shared;


//===============================================================
// Create / Update a sales invoice (also the body of POST quote)
//
// The server prices everything again (stock, MRP, discounts, VAT,
// totals) : the page sends only what the user chose.
//===============================================================

public class CreateSalesInvoiceDto
{
    // SP / AC / MB (the controller sets its own)
    public string PageType { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string InvoiceDate { get; set; } = string.Empty;

    // The login branch (the controller sets it from the token)
    public long BranchId { get; set; }

    public long WarehouseId { get; set; }

    // null / 0 = the current user
    public long? SalesPersonId { get; set; }

    public long CustomerId { get; set; }

    public List<CreateSalesInvoiceLineDto> Lines { get; set; } = new();

    // None / Percent / Amount : the special discount on the whole
    // invoice (spread over the lines by value, the last line takes
    // the remainder). Not together with line special discounts.
    public string InvoiceSpecialType { get; set; } = "None";

    // Percent : the %; Amount : Tk
    public decimal InvoiceSpecialValue { get; set; }

    // Fractional discount typed on the invoice (Tk; Allow
    // Fractional Discount ON, at most its Value). Not together
    // with a special discount / price edit (owner 2026-11-11)
    public decimal FractionalDiscount { get; set; }

    // Payment Desk rows (the Receipt Voucher debit rows)
    public List<ReceiptVoucherDebitDto> Payments { get; set; } = new();

    public string Narration { get; set; } = string.Empty;

    // MB : Regular (one chassis) / Corporate (several; switch
    // 0073 and a Corporate / Institution customer). Others : ''
    public string SaleType { get; set; } = string.Empty;

    // Cash (fully paid) / Credit (balance to the receivable :
    // Allow Credit Sale + "Credit Sale" activity) / EMI (MB : the
    // balance collected through EmiAccountCode; "EMI Sale"
    // activity). '' = old rule (balance = credit)
    public string PaymentTerm { get; set; } = string.Empty;

    public string EmiAccountCode { get; set; } = string.Empty;

    // EMI : CreditCard (the only type for now). The EMI account is
    // the one of the EMI row in Payments (EmiAccountCode above is
    // no longer read).
    public string EmiType { get; set; } = string.Empty;

    // In-House EMI (EmiType InHouse) : the EMI Plan (EPL-001) and
    // the instalments; the balance left on the invoice is financed
    public string EmiPlanCode { get; set; } = string.Empty;

    public int EmiMonths { get; set; }

    // In-House EMI : registration in the name of - 'Customer' (it
    // waits until the EMI is paid) / 'Company' (it starts at once;
    // the registration is mandatory on the invoice)
    public string EmiRegistrationIn { get; set; } = string.Empty;

    // Credit : the amount left on credit (the Credit Sale pop-up);
    // 0 = the whole balance (the old rule)
    public decimal CreditAmount { get; set; }

    // MB : registration on the invoice (null = none). Amount per
    // chassis (between the type's minimum and maximum); the
    // chassis registered (MotorBikeUnitId; Regular : its one
    // chassis, sent or not)
    public long? RegistrationTypeId { get; set; }

    public decimal RegistrationAmount { get; set; }

    // MB : partial payment per chassis (0 = the fees in full);
    // less than the type's minimum. The invoice charges it instead
    // of the fees; the due is collected on Registration Fees.
    public decimal RegistrationPartialAmount { get; set; }

    public List<long> RegistrationUnitIds { get; set; } = new();

    // MB : Exchange - the posted Purchase - Used Bikes of the
    // customer taken on the invoice (its value counts as paid)
    public long? ExchangePurchaseId { get; set; }

    // MB : the booking taken on the invoice (Bookings; its advance
    // counts as paid)
    public long? BookingId { get; set; }

    // Several bookings of the customer on one invoice (their
    // advances are added). When given, BookingId is not read.
    public List<long>? BookingIds { get; set; }

    // The Sales Quotation it is made from (Convert to Invoice)
    public long? QuotationId { get; set; }

    // MB, "Enquiry Driven Customer Setup" ON (owner 2026-12-03) :
    // the Sales Enquiry the sale comes from (required then)
    public long? SalesEnquiryId { get; set; }
}


//===============================================================
// A line as entered
//===============================================================

public class CreateSalesInvoiceLineDto
{
    public long ProductId { get; set; }

    public decimal Quantity { get; set; }

    // Price edit (switch Allow Price Edit) : one price for every
    // unit of the line; null / 0 = the batch MRP(s)
    public decimal? UnitPrice { get; set; }

    // Line special discount % (switch Allow Discount + activity
    // "Give Special Discount"); null / 0 = none
    public decimal? SpecialDiscountPercent { get; set; }

    // Line special discount in Tk (owner 2026-11-11 : per line %
    // OR Tk, not both); null / 0 = none
    public decimal? SpecialDiscountTk { get; set; }

    // Sales Invoices - MB : the bike (chassis) sold; quantity 1
    public long? MotorBikeUnitId { get; set; }

    // Sales Invoices - MB : free accessories of this bike to keep
    // Pending on purpose (accessory ids, "4,9"); '' = give all
    public string? GiftHold { get; set; }

    // Sales Invoices - MB : the Membership Card picked for this
    // bike (switch 0122); empty = no card
    public long? MembershipCardId { get; set; }
}


//===============================================================
// Sales Invoices - MB : a free accessory that goes with a bike
// (Bike Accessory Schemes of its model, valid on the date).
//   GET bike-gifts?warehouseId=3&productIds=5,8&date=2026-11-30
// A posted invoice : what was written (Status Issued / Pending).
//===============================================================

public class SalesInvoiceBikeGiftDto
{
    // The bike (before posting); 0 on a posted invoice
    public long ProductId { get; set; }

    // The invoice line (posted invoice); 0 before
    public long SalesInvoiceLineId { get; set; }

    public string SchemeCode { get; set; } = string.Empty;

    public string SchemeKind { get; set; } = string.Empty;

    public long AccessoryId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string AccessoryName { get; set; } = string.Empty;

    // Per bike
    public decimal Quantity { get; set; }

    // On hand in the invoice's branch now
    public decimal OnHand { get; set; }

    // '' = not posted yet; Issued / Pending
    public string Status { get; set; } = string.Empty;
}


//===============================================================
// Update a draft
//===============================================================

public class UpdateSalesInvoiceDto
    : CreateSalesInvoiceDto
{
    public long SalesInvoiceId { get; set; }
}


//===============================================================
// Cancel (reason required, 5 characters or more)
//===============================================================

public class CancelSalesInvoiceDto
{
    public string Reason { get; set; } = string.Empty;
}


//===============================================================
// Due Collection (owner 2026-12-01) : the Receive Payment icon of
// a row on the list. The due of a posted credit invoice, received
// at the invoice's own branch; a posted Receipt Voucher at once.
//===============================================================

public class CollectSalesInvoiceDueDto
{
    // The payment rows (Cash / Bank / MFS); their total is the
    // amount received, never more than the due that is left
    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();

    // The date of the receipt (owner 2026-12-10), yyyy-MM-dd : none
    // = today. Never before the invoice, never in the future.
    public string? VoucherDate { get; set; }
}


public class SalesInvoiceDueCollectedDto
{
    public string InvoiceNo { get; set; } = string.Empty;

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public decimal DueLeft { get; set; }
}


public class SalesInvoiceDueAccessDto
{
    // Receipt Voucher page : Add
    public bool Allowed { get; set; }
}


//===============================================================
// Saved (create / update / post)
//===============================================================

public class SalesInvoiceSavedDto
{
    public long SalesInvoiceId { get; set; }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    // Draft / Approved / Posted / Cancelled
    public string Status { get; set; } = string.Empty;

    public bool Posted { get; set; }

    // The Receipt Voucher made from the payments ('' = none)
    public string ReceiptVoucherNo { get; set; } = string.Empty;

    // Allowed but worth a look (below cost, above credit limit ...)
    public List<string> Warnings { get; set; } = new();
}


//===============================================================
// List row
//===============================================================

public class SalesInvoiceListItemDto
{
    public long SalesInvoiceId { get; set; }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; }

    public string PageType { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string InvoiceDate { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string WarehouseName { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    // Inbound / Outside / Walk-in
    public string CustomerTag { get; set; } = string.Empty;

    // MB : Regular / Corporate; others ''
    public string SaleType { get; set; } = string.Empty;

    // (2026-11-27, the list's invoice type) Cash / Credit / EMI
    // ('' = before the terms), and CreditCard / InHouse for EMI
    public string PaymentTerm { get; set; } = string.Empty;

    public string EmiType { get; set; } = string.Empty;

    public int LineCount { get; set; }

    // The product(s) sold : "REVOO - A12S - Grey" or "... +2 more"
    public string ProductText { get; set; } = string.Empty;

    public decimal InvoiceTotal { get; set; }

    public decimal PaidAmount { get; set; }

    public decimal DueAmount { get; set; }

    // In-House EMI (owner 2026-11-27) : the principal a posted sales
    // return settled (DueAmount is the balance left after it) and
    // the state ('' / Returned for Resale / Returned to Regular Stock)
    public decimal ReturnAdjusted { get; set; }

    public string ReturnState { get; set; } = string.Empty;

    // The list's Adjusted column (owner 2026-11-28) : what lowered
    // the invoice without money collected on it - the booking
    // advance and the exchange value (with ReturnAdjusted).
    // Total - Paid - these - ReturnAdjusted = Due.
    public decimal BookingAdvance { get; set; }

    public decimal ExchangeAmount { get; set; }

    public string Status { get; set; } = string.Empty;

    // MB (owner 2026-11-23) : where the registration fees of the
    // sale stand. '' (no registration) / Collected / Partial /
    // Locked / Cancelled; several chassis : the worst one.
    public string RegistrationCollection { get; set; } = string.Empty;

    // Partial : what is left to collect (all its chassis)
    public decimal RegistrationDue { get; set; }

    // Checks received on this invoice that are not cleared yet
    // (owner 2026-12-02) : inside Paid, but nothing is in the books
    // until they clear. Text : "check 123456 (Tk 5,000)"
    public decimal CheckInHand { get; set; }

    public string CheckNote { get; set; } = string.Empty;

    // The part of the Due that is the recovery charge of a
    // dishonoured check, not the price (owner 2026-12-03) : the sale
    // itself is paid that far, so it is inside Paid too
    public decimal CheckCharge { get; set; }

    // Several chassis that differ : "2 collected, 1 partial"
    public string RegistrationNote { get; set; } = string.Empty;

    // MB (owner 2026-12-04) : bikes of a posted invoice, and how many
    // of them are not handed over yet (Bike Deliveries). 0 / 0 on
    // SP / AC and on invoices that are not Posted.
    public int BikeCount { get; set; }

    public int DeliveryPending { get; set; }

    public DateTime CreatedDate { get; set; }
}


//===============================================================
// One batch slice of a line (FIFO). StockBatchId 0 = the
// unallocated part of a sale without stock.
//===============================================================

public class SalesInvoiceAllocationDto
{
    public long StockBatchId { get; set; }

    public string BatchNo { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    // The batch MRP
    public decimal Mrp { get; set; }

    // The selling price of these units (batch MRP, the line's
    // lowest MRP, or the edited price)
    public decimal UnitPrice { get; set; }

    public decimal UnitCost { get; set; }

    // Cost of these units (the batch's last unit takes the rest)
    public decimal Value { get; set; }

    public decimal VatRate { get; set; }

    // VAT paid at source per unit (base VAT)
    public decimal BaseVatPerUnit { get; set; }
}


//===============================================================
// A priced line (quote and saved invoice)
//===============================================================

public class SalesInvoiceLineDto
{
    public long SalesInvoiceLineId { get; set; }

    public int LineNo { get; set; }

    // Spare Parts / Lubricants
    public string ProductType { get; set; } = string.Empty;

    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    // Lowest MRP of the batches taken
    public decimal Mrp { get; set; }

    // "500.00" or "6 @ 500.00 + 4 @ 550.00"
    public string MrpText { get; set; } = string.Empty;

    // The batches taken have different MRPs ("2 MRPs in stock")
    public bool HasMixedMrp { get; set; }

    public int MrpCount { get; set; }

    // Price edit used (UnitPrice = the price typed)
    public bool PriceEdited { get; set; }

    // Edited price, else Gross / Quantity (4 decimals)
    public decimal UnitPrice { get; set; }

    // Selling value before discounts (VAT inside)
    public decimal GrossAmount { get; set; }

    // None / Campaign / Membership : the better one
    public string DiscountSource { get; set; } = "None";

    // "Membership GOLD 5%" ('' = none)
    public string DiscountLabel { get; set; } = string.Empty;

    public decimal CampaignMembershipPercent { get; set; }

    public decimal CampaignMembershipAmount { get; set; }

    // Line % typed (0 when the invoice special discount is used)
    public decimal SpecialDiscountPercent { get; set; }

    // Line Tk typed
    public decimal SpecialDiscountTk { get; set; }

    public decimal SpecialAmount { get; set; }

    // Gross - campaign / membership - special
    public decimal NetAmount { get; set; }

    // Share of the fractional (whole taka) discount
    public decimal FractionalShare { get; set; }

    // Net - fractional share
    public decimal LineTotal { get; set; }

    public decimal VatRate { get; set; }

    // VAT inside the gross : gross x r / (100 + r) per batch
    public decimal VatInside { get; set; }

    // SP / AC with the switch VAT Included in MRP OFF (owner
    // 2026-12-24) : the VAT added on top of the net; it is inside
    // LineTotal (and equals VatInside). 0 = the VAT is in the price.
    public decimal VatOnTop { get; set; }

    // VAT paid at source of the units sold (credited to VAT)
    public decimal BaseVat { get; set; }

    // FIFO batch cost of the units
    public decimal CostAmount { get; set; }

    // Open Price Adjustment share released by these units
    // (+ increase / - reduction)
    public decimal PriceAdjustmentShare { get; set; }

    // Net excluding the VAT inside it (compared with the cost)
    public decimal NetExclVat { get; set; }

    public bool BelowCost { get; set; }

    public string BelowCostMessage { get; set; } = string.Empty;

    // Stock short of the quantity (sold without stock or refused)
    public bool StockShort { get; set; }

    public decimal OnHand { get; set; }

    public decimal UnallocatedQuantity { get; set; }

    public decimal ReturnedQuantity { get; set; }

    public List<SalesInvoiceAllocationDto> Allocations { get; set; } = new();

    // Sales Invoices - MB : the bike sold
    public long? MotorBikeUnitId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    // Electric : a motor number (label "Motor No")
    public bool IsElectric { get; set; }

    public string ColorName { get; set; } = string.Empty;

    public int? ManufactureYear { get; set; }

    public string CkdStatus { get; set; } = string.Empty;

    // Free accessories kept Pending on purpose (accessory ids)
    public string GiftHold { get; set; } = string.Empty;

    // The Membership Card picked for this bike (empty = none)
    public long? MembershipCardId { get; set; }

    // The fee of that card, in the invoice total (0 = none)
    public decimal MembershipFee { get; set; }

    // Pending / Delivered / Cancelled ('' = not a bike line)
    public string DeliveryStatus { get; set; } = string.Empty;

    public string DeliveredDate { get; set; } = string.Empty;

    // MB : registration taken for this chassis
    public bool IsRegistered { get; set; }
}


//===============================================================
// The customer's active membership used for the discount
//===============================================================

public class SalesInvoiceMembershipDto
{
    public long MembershipId { get; set; }

    public string MembershipNo { get; set; } = string.Empty;

    public string CardName { get; set; } = string.Empty;

    // Discount % of the page's product line (SP : Spare Parts %)
    public decimal SpDiscountPercent { get; set; }

    public string DiscountLedgerCode { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string ExpiryDate { get; set; } = string.Empty;
}


//===============================================================
// Customer lookup by phone (and the walk-in answer)
//===============================================================

public class SalesInvoiceCustomerDto
{
    public bool Found { get; set; }

    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;

    // Inbound / Outside
    public string CustomerType { get; set; } = string.Empty;

    public bool IsWalkIn { get; set; }

    // Inbound / Outside / Walk-in
    public string CustomerTag { get; set; } = string.Empty;

    // Corporate / Institution (Inbound) : may buy on a Corporate
    // sale (MB)
    public bool IsCorporate { get; set; }

    public bool IsActive { get; set; }

    public string ReceivableLedgerCode { get; set; } = string.Empty;

    // Receivable balance : + = Dr (the customer owes), - = Cr
    public decimal Balance { get; set; }

    // Dr / Cr / ''
    public string BalanceSide { get; set; } = string.Empty;

    // Customer Profiles : Stop Sale Until Due Cleared
    public bool StopSaleOnDue { get; set; }

    // 0 = cash only
    public decimal CreditLimit { get; set; }

    public SalesInvoiceMembershipDto? Membership { get; set; }

    // Not found and Allow Walk-in Customers ON
    public bool CanAddWalkIn { get; set; }

    public string Message { get; set; } = string.Empty;
}


//===============================================================
// Add Customer (walk-in) : an Outside customer tagged Walk-in
//===============================================================

public class SalesInvoiceWalkInDto
{
    public string Name { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;
}


//===============================================================
// Product search (code / part no / name / barcode)
//===============================================================

public class SalesInvoiceProductDto
{
    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    // "<Part No> - <Part Name>"
    public string ProductName { get; set; } = string.Empty;

    // Spare Parts / Lubricants
    public string ProductType { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    // Saleable (MRP > 0) on hand in the warehouse
    public decimal OnHand { get; set; }

    // Lowest MRP of the saleable batches on hand (none : the
    // product's current MRP; 0 = not priced)
    public decimal Mrp { get; set; }

    // MRP of the newest saleable batch on hand
    public decimal LatestMrp { get; set; }

    // On hand in batches whose price is not set yet (not saleable) :
    // the shelf shows the item with a "Not Priced" mark
    public decimal UnpricedOnHand { get; set; }

    // An Additional / Promotional accessory while the switch Allow
    // Sale of Gift Accessories is OFF : shown, cannot be sold
    public bool GiftOnly { get; set; }

    public bool HasMixedMrp { get; set; }

    public int MrpCount { get; set; }

    // A barcode was scanned : its batch
    public long? ScannedBatchId { get; set; }

    public bool IsActive { get; set; }

    // Product Shelf : category chips / sub category filter
    public long ProductCategoryId { get; set; }

    public long ProductSubCategoryId { get; set; }

    // Product Shelf card image ('' = icon)
    public string ImagePath { get; set; } = string.Empty;
}


//===============================================================
// The page's switches, resolved
//===============================================================

public class SalesInvoiceSwitchesDto
{
    // ON : Draft -> Approve -> Post ; OFF : saving posts at once
    public bool PostOnApproval { get; set; }

    public bool AllowCreditSale { get; set; }

    public bool EnforceCreditLimit { get; set; }

    // Edit Credit Limit on Sales Invoice (ON) and its Max Limit
    // (Tk; null = not set : no edit)
    public bool AllowEditCreditLimit { get; set; }

    public decimal? MaxCreditLimit { get; set; }

    public bool AllowPriceEdit { get; set; }

    // null = no limit
    public decimal? MaxPriceEditPercent { get; set; }

    public bool AllowDiscount { get; set; }

    // null = no limit
    public decimal? MaxDiscountPercent { get; set; }

    // MB (owner 2026-11-29) : the Special Discount switch Value is a
    // Taka limit for the whole invoice, not a %. null = no limit
    public decimal? MaxDiscountTk { get; set; }

    public bool BlockSaleBelowCost { get; set; }

    public bool AllowSaleWithoutStock { get; set; }

    // AC : Additional / Promotional accessories may be sold
    public bool AllowGiftAccessorySale { get; set; }

    public bool BackDatedSales { get; set; }

    public bool AllowCancelPosted { get; set; }

    // null = any time
    public int? CancelWithinDays { get; set; }

    public bool PrintAfterPosting { get; set; }

    public bool AllowWalkInCustomers { get; set; }

    // Stop Sale While Customer Owes (0123 MB / 0124 SP / 0125 AC)
    public bool StopSaleOnDue { get; set; }

    public bool SellAtBatchMrp { get; set; }

    // Allow Fractional Discount (MB 0018 / SP 0033 / AC 0053) :
    // the Tk typed on the invoice, at most the Value
    public bool AllowFractionalDiscount { get; set; }

    // null = no limit
    public decimal? MaxFractionalDiscount { get; set; }

    // The switch's Default Value (Tk), filled in on a new invoice;
    // null = none (2026-11-11)
    public decimal? DefaultFractionalDiscount { get; set; }

    // MB : 0073 Allow Corporate Sale, with its window (0074 From /
    // 0075 Until, yyyy-MM-dd; '' = open)
    public bool AllowCorporateSale { get; set; }

    public string CorporateSaleFrom { get; set; } = string.Empty;

    public string CorporateSaleUntil { get; set; } = string.Empty;

    // MB : 0013 Registration Fees on Invoice (the Registration
    // button)
    public bool AllowRegistration { get; set; }

    // MB : the two EMI sale types (0015 Allow Credit Card EMI, 0014
    // Allow In-House EMI). False with EMI Management off
    public bool AllowCreditCardEmi { get; set; }

    public bool AllowInHouseEmi { get; set; }
}


//===============================================================
// MB : a registration type usable on the invoice date
//===============================================================

public class SalesInvoiceRegistrationOptionDto
{
    public long RegistrationTypeId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // Fuel / Electric ('' = any)
    public string VehiclePower { get; set; } = string.Empty;

    public bool IsDefault { get; set; }

    // false : no current fee / cost (listed, cannot be taken)
    public bool HasRates { get; set; }

    // Collection per chassis
    public decimal Minimum { get; set; }

    public decimal Maximum { get; set; }
}


//===============================================================
// Defaults (Add form)
//===============================================================

public class SalesInvoiceBranchDto
{
    public long BranchId { get; set; }

    public string BranchCode { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;
}


// Add Items filter : a category, or a sub category (ParentId
// = its category)
public class SalesInvoiceCategoryDto
{
    public long Id { get; set; }

    public long ParentId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;
}


public class SalesInvoiceWarehouseDto
{
    public long WarehouseId { get; set; }

    public string WarehouseCode { get; set; } = string.Empty;

    public string WarehouseName { get; set; } = string.Empty;

    public bool IsDefault { get; set; }

    // Holds saleable stock of the page's products
    public bool HasStock { get; set; }
}


public class SalesInvoicePersonDto
{
    public long UserProfileId { get; set; }

    public string DisplayName { get; set; } = string.Empty;

    public string UserName { get; set; } = string.Empty;
}


//===============================================================
// Customer live search (counter) : one row per match
//===============================================================

public class SalesInvoiceCustomerSearchItemDto
{
    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    public string Phone1 { get; set; } = string.Empty;

    public string Phone2 { get; set; } = string.Empty;

    // Inbound / Outside
    public string CustomerType { get; set; } = string.Empty;

    public bool IsWalkIn { get; set; }

    public bool IsCorporate { get; set; }

    // Phone 1 / Phone 2 / Name / Code : which field matched
    public string MatchedOn { get; set; } = string.Empty;
}

public class SalesInvoiceDefaultsDto
{
    public string PageType { get; set; } = string.Empty;

    // Preview only (nothing reserved; '' with Message when no
    // number can be given for the date)
    public string NextNumberPreview { get; set; } = string.Empty;

    // yyyy-MM-dd (business date)
    public string Today { get; set; } = string.Empty;

    // yyyy-MM-dd : the date the defaults were made for
    public string InvoiceDate { get; set; } = string.Empty;

    public string Message { get; set; } = string.Empty;

    public SalesInvoiceBranchDto Branch { get; set; } = new();

    public long FinancialYearId { get; set; }

    public string FinancialYearName { get; set; } = string.Empty;

    public string FinancialYearCode { get; set; } = string.Empty;

    public List<SalesInvoiceWarehouseDto> Warehouses { get; set; } = new();

    public long? DefaultWarehouseId { get; set; }

    // Business Configuration : the page's business line and
    // whether the branch runs it today (false : no warehouse,
    // the page blocks entry and shows BranchLineMessage)
    public string BusinessLine { get; set; } = string.Empty;

    // Branch Assignment : false = the user is not allotted to
    // the branch : no branch is loaded and the page is blocked
    public bool UserAllottedToBranch { get; set; }

    public bool BranchRunsLine { get; set; }

    public string BranchLineMessage { get; set; } = string.Empty;

    public List<SalesInvoicePersonDto> SalesPersons { get; set; } = new();

    public long DefaultSalesPersonId { get; set; }

    // Categories / sub categories holding the page's active products
    public List<SalesInvoiceCategoryDto> Categories { get; set; } = new();

    public List<SalesInvoiceCategoryDto> SubCategories { get; set; } = new();

    public SalesInvoiceSwitchesDto Switches { get; set; } = new();

    // Page activities of the user (set by the controller)
    public bool CanGiveSpecialDiscount { get; set; }

    // Page action "Edit Credit Limit"
    public bool CanEditCreditLimit { get; set; }

    public bool CanApprove { get; set; }

    public bool CanReturn { get; set; }

    public bool CanPost { get; set; }

    public bool CanCancel { get; set; }

    public bool CanPrint { get; set; }

    // Payment term tabs : the user's "Credit Sale" / "EMI Sale"
    // activities; EmiAvailable = the page takes EMI (MB)
    public bool CanCreditSale { get; set; }

    public bool CanEmiSale { get; set; }

    public bool EmiAvailable { get; set; }

    // Sales VAT Applicable on the date
    public bool VatApplicable { get; set; } = true;

    // yyyy-MM-dd of the change in force ('' = never changed)
    public string VatApplicableSince { get; set; } = string.Empty;

    // true : the VAT of a sale is added on top of the price (switch
    // VAT Included in MRP of the type OFF on the invoice date)
    public bool VatOnTop { get; set; }

    public decimal? MaxPriceEditPercent { get; set; }

    public decimal? MaxDiscountPercent { get; set; }

    // MB (owner 2026-11-29) : the Special Discount switch Value is a
    // Taka limit for the whole invoice, not a %. null = no limit
    public decimal? MaxDiscountTk { get; set; }

    // MB : registration types usable today (Registration
    // Configuration), and the "Reverse Registration" permission
    public List<SalesInvoiceRegistrationOptionDto> RegistrationOptions { get; set; } = new();

    public bool CanReverseRegistration { get; set; }
}


//===============================================================
// Quote : the priced invoice (nothing saved)
//===============================================================

// EMI row of the invoice (2026-11-22) : the bank's deduction, who
// pays it and the EMI Reimbursement Scheme found for it
public class SalesInvoiceEmiSchemeDto
{
    // Card charge + interest : the bank keeps it
    public decimal DeductionAmount { get; set; }

    // The customer's part (on top) / the company's part
    public decimal CustomerAmount { get; set; }

    public decimal CompanyAmount { get; set; }

    // ERS-0001 ('' = no scheme)
    public string SchemeCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public decimal ClaimChargeAmount { get; set; }

    public decimal ClaimInterestAmount { get; set; }

    public decimal ClaimAmount { get; set; }

    // What the bank sends = amount + customer's part - deduction
    public decimal BankAmount { get; set; }

    // One line for the page
    public string Note { get; set; } = string.Empty;

    // The picked scheme (2026-11-22) : its tenure (0 = all), the
    // interest of that tenure and the extra interest of the longer
    // tenure the customer took
    public int SchemeTenureMonths { get; set; }

    public decimal SchemeInterestAmount { get; set; }

    public decimal ExtraInterestAmount { get; set; }

    // The schemes of the bike's brand, valid on the invoice date :
    // the picker of the EMI row
    public List<SalesInvoiceEmiSchemeOptionDto> Schemes { get; set; } = new();
}


public class SalesInvoiceEmiSchemeOptionDto
{
    public string SchemeCode { get; set; } = string.Empty;

    // 0 = all tenures
    public int TenureMonths { get; set; }

    // 0 = not set
    public decimal BankInterestPercent { get; set; }

    // ERS-0001 - 6 months
    public string Label { get; set; } = string.Empty;

    // What the supplier pays back (2026-11-23 : the Payment Desk
    // fills the customer's part from it). Basis : Percent (of the
    // company's part) / Fixed. Cap null = no limit.
    public string SwapBasis { get; set; } = string.Empty;

    public decimal SwapValue { get; set; }

    public decimal? SwapCap { get; set; }

    public string EmiBasis { get; set; } = string.Empty;

    public decimal EmiValue { get; set; }

    public decimal? EmiCap { get; set; }

    public decimal? TotalCap { get; set; }
}


public class SalesInvoiceQuoteDto
{
    // The EMI row (null = no EMI row)
    public SalesInvoiceEmiSchemeDto? Emi { get; set; }

    public List<SalesInvoiceLineDto> Lines { get; set; } = new();

    public decimal TotalQuantity { get; set; }

    public decimal GrossAmount { get; set; }

    public decimal CampaignDiscount { get; set; }

    public decimal MembershipDiscount { get; set; }

    // Campaign + membership
    public decimal CampaignMembershipDiscount { get; set; }

    public decimal SpecialDiscount { get; set; }

    public decimal FractionalDiscount { get; set; }

    public decimal InvoiceTotal { get; set; }

    public decimal TotalVatInside { get; set; }

    public decimal TotalBaseVat { get; set; }

    public decimal CostAmount { get; set; }

    public decimal PaidAmount { get; set; }

    public decimal DueAmount { get; set; }

    public bool VatApplicable { get; set; } = true;

    public SalesInvoiceMembershipDto? Membership { get; set; }

    // The customer's receivable before this invoice (+ = Dr)
    public decimal CustomerBalance { get; set; }

    public decimal CreditLimit { get; set; }

    public List<string> Warnings { get; set; } = new();

    // Anything here stops the save
    public List<string> Errors { get; set; } = new();

    public bool CanSave { get; set; }

    // MB : Fuel / Electric of the bikes on the invoice (the
    // registration types offered follow them)
    public List<string> BikePowers { get; set; } = new();

    // MB : registration priced (in the invoice total)
    public string RegistrationTypeName { get; set; } = string.Empty;

    public decimal RegistrationAmount { get; set; }

    // MB : partial payment per chassis (0 = the fees in full);
    // less than the type's minimum. The invoice charges it instead
    // of the fees; the due is collected on Registration Fees.
    public decimal RegistrationPartialAmount { get; set; }

    public int RegistrationCount { get; set; }

    public decimal RegistrationTotal { get; set; }

    // MB : Membership Fees of the cards picked (in the total)
    public decimal MembershipFeeTotal { get; set; }

    // MB : the booking taken (its advance counts as paid)
    public string BookingNo { get; set; } = string.Empty;

    public decimal BookingAdvance { get; set; }

    // MB : Exchange - the purchase taken, the value counted as paid
    public string ExchangePurchaseNo { get; set; } = string.Empty;

    public decimal ExchangeAmount { get; set; }
}


//===============================================================
// A sales invoice (by id : header, lines, payments)
//===============================================================

public class SalesInvoiceDto
{
    public long SalesInvoiceId { get; set; }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; }

    public string PageType { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string InvoiceDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchCode { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public long FinancialYearId { get; set; }

    public long WarehouseId { get; set; }

    public string WarehouseName { get; set; } = string.Empty;

    public long? SalesPersonId { get; set; }

    public string SalesPersonName { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string CustomerAddress { get; set; } = string.Empty;

    public string CustomerType { get; set; } = string.Empty;

    public bool CustomerIsWalkIn { get; set; }

    public string CustomerTag { get; set; } = string.Empty;

    // MB : Regular / Corporate; others ''
    public string SaleType { get; set; } = string.Empty;

    // Cash / Credit / EMI ('' = before the terms)
    public string PaymentTerm { get; set; } = string.Empty;

    public string EmiAccountCode { get; set; } = string.Empty;

    public string EmiAccountName { get; set; } = string.Empty;

    // CreditCard ('' = not an EMI sale)
    public string EmiType { get; set; } = string.Empty;

    // In-House EMI (EmiType InHouse) : the EMI Plan (EPL-001) and
    // the instalments; the balance left on the invoice is financed
    public string EmiPlanCode { get; set; } = string.Empty;

    public int EmiMonths { get; set; }

    // In-House EMI : registration in the name of - 'Customer' (it
    // waits until the EMI is paid) / 'Company' (it starts at once;
    // the registration is mandatory on the invoice)
    public string EmiRegistrationIn { get; set; } = string.Empty;

    // Credit : the amount left on credit (the Credit Sale pop-up);
    // 0 = the whole balance (the old rule)
    public decimal CreditAmount { get; set; }

    public string ReceivableLedgerCode { get; set; } = string.Empty;

    public long? MembershipId { get; set; }

    public string MembershipNo { get; set; } = string.Empty;

    public string MembershipCardName { get; set; } = string.Empty;

    public decimal MembershipDiscountPercent { get; set; }

    public bool VatApplicable { get; set; }

    // SP : Workshop Configuration, "Show VAT on Prints" (owner
    // 2026-12-18). The customer copy says nothing of VAT when OFF.
    public bool ShowVatOnPrint { get; set; } = true;

    public string InvoiceSpecialType { get; set; } = "None";

    public decimal InvoiceSpecialValue { get; set; }

    public decimal TotalQuantity { get; set; }

    public decimal GrossAmount { get; set; }

    public decimal CampaignDiscount { get; set; }

    public decimal MembershipDiscount { get; set; }

    public decimal CampaignMembershipDiscount { get; set; }

    public decimal SpecialDiscount { get; set; }

    public decimal FractionalDiscount { get; set; }

    public decimal InvoiceTotal { get; set; }

    public decimal TotalVatInside { get; set; }

    public decimal TotalBaseVat { get; set; }

    public decimal CostAmount { get; set; }

    public decimal PaidAmount { get; set; }

    public decimal DueAmount { get; set; }

    // In-House EMI (owner 2026-11-27) : the invoice carries its
    // principal only. A posted sales return settles the principal
    // still due : ReturnAdjusted = the smaller of the return's
    // credit (the take-back value, or the return total less the
    // deduction) and DueAmount. Balance = DueAmount - ReturnAdjusted.
    // ReturnState : '' / Returned for Resale / Returned to Regular
    // Stock. Worked out when read : nothing is stored
    public decimal ReturnAdjusted { get; set; }

    public string ReturnNos { get; set; } = string.Empty;

    public string ReturnState { get; set; } = string.Empty;

    // MB (owner 2026-11-27) : registration fees still to collect
    // that are NOT on this invoice (a partial payment was taken on
    // it). Shown beside the balance, on screen only : the invoice
    // balance and the ledger do not carry it. 0 once collected
    public decimal RegistrationDue { get; set; }

    // Checks received on this invoice that are not cleared yet
    // (owner 2026-12-02) : inside Paid, but nothing is in the books
    // until they clear. Text : "check 123456 (Tk 5,000)"
    public decimal CheckInHand { get; set; }

    public string CheckNote { get; set; } = string.Empty;

    // The part of the Due that is the recovery charge of a
    // dishonoured check, not the price (owner 2026-12-03) : the sale
    // itself is paid that far, so it is inside Paid too
    public decimal CheckCharge { get; set; }

    public string Narration { get; set; } = string.Empty;

    // Draft / Approved / Posted / Cancelled
    public string Status { get; set; } = string.Empty;

    // The journal (posted under the invoice number)
    public string JournalNo { get; set; } = string.Empty;

    public long? ReceiptVoucherId { get; set; }

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public string CreatedByName { get; set; } = string.Empty;

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }

    public long? ApprovedBy { get; set; }

    public string ApprovedByName { get; set; } = string.Empty;

    public DateTime? ApprovedDate { get; set; }

    public long? PostedBy { get; set; }

    public string PostedByName { get; set; } = string.Empty;

    public DateTime? PostedDate { get; set; }

    public long? CancelledBy { get; set; }

    public string CancelledByName { get; set; } = string.Empty;

    public DateTime? CancelledDate { get; set; }

    public List<SalesInvoiceLineDto> Lines { get; set; } = new();

    // The Payment Desk rows saved (CheckStatus / ClearedVoucherNo
    // from the Receipt Voucher once posted)
    public List<ReceiptVoucherDebitDto> Payments { get; set; } = new();

    // MB : registration on the invoice ('' status = none)
    public long? RegistrationTypeId { get; set; }

    public string RegistrationTypeName { get; set; } = string.Empty;

    public decimal RegistrationAmount { get; set; }

    // MB : partial payment per chassis (0 = the fees in full);
    // less than the type's minimum. The invoice charges it instead
    // of the fees; the due is collected on Registration Fees.
    public decimal RegistrationPartialAmount { get; set; }

    public int RegistrationCount { get; set; }

    public decimal RegistrationTotal { get; set; }

    public decimal RegistrationCommission { get; set; }

    // MB : Membership Fees of the cards picked (in the total)
    public decimal MembershipFeeTotal { get; set; }

    // '' / Active / Reversed
    public string RegistrationStatus { get; set; } = string.Empty;

    public string RegistrationReversalNo { get; set; } = string.Empty;

    public DateTime? RegistrationReversedDate { get; set; }

    public string RegistrationReverseReason { get; set; } = string.Empty;

    // MB : Exchange - the purchase taken on the invoice (its value
    // counts as paid)
    public long? ExchangePurchaseId { get; set; }

    public string ExchangePurchaseNo { get; set; } = string.Empty;

    public decimal ExchangeAmount { get; set; }

    // MB : the booking taken on the invoice (its advance counts as
    // paid)
    public long? BookingId { get; set; }

    // Every booking taken (BookingNo = their numbers, BookingAdvance
    // = their total)
    public List<long> BookingIds { get; set; } = new();

    public string BookingNo { get; set; } = string.Empty;

    public decimal BookingAdvance { get; set; }

    // MB : the Sales Enquiry of the sale (Enquiry Driven Customer
    // Setup)
    public long? SalesEnquiryId { get; set; }

    public string SalesEnquiryNo { get; set; } = string.Empty;

    // The Sales Quotation it was made from
    public long? QuotationId { get; set; }

    public string QuotationNo { get; set; } = string.Empty;
}


//===============================================================
// List page : paged request
//---------------------------------------------------------------
// GET .../paged?page=1&pageSize=10&search=&sort=&dir=&tab=
//
// Tab  : all (default) / Draft / Approved / Posted / Cancelled.
// Sort : the list column fields; empty = newest first.
//===============================================================

public class SalesInvoicePageRequest : AppCore.Application.Common.Paging.PagedRequest
{
    public string? Tab { get; set; }

    // Invoice date range (yyyy-MM-dd, both ends included; empty =
    // open). The page sends none while a search text is typed.
    public string? From { get; set; }

    public string? To { get; set; }
}


// One page of the list + the due total of the posted invoices
// that match (tab and search applied)
public class SalesInvoicePagedResult : AppCore.Application.Common.Paging.PagedResult<SalesInvoiceListItemDto>
{
    public decimal DueTotal { get; set; }

    // MB : registration fees still to collect on the posted
    // invoices that match (not part of DueTotal)
    public decimal RegistrationDueTotal { get; set; }

}


//===============================================================
// Sales Invoices - MB : a bike in stock in the warehouse, to pick
// model -> colour -> chassis
//   GET bike-units?warehouseId=3&invoiceId=12
//===============================================================

public class SalesInvoiceBikeUnitDto
{
    public long MotorBikeUnitId { get; set; }

    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    // The model (sub category) and the colour
    public long ProductSubCategoryId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    // Electric : a motor number (label "Motor No")
    public bool IsElectric { get; set; }

    // From the purchase / receiving ('' = not kept)
    public string KeyNo { get; set; } = string.Empty;

    public string BatteryNo { get; set; } = string.Empty;

    public int? ManufactureYear { get; set; }

    // Yes / No
    public string CkdStatus { get; set; } = "No";

    // yyyy-MM-dd : oldest first (Oldest Chassis First)
    public string StockInDate { get; set; } = string.Empty;

    // Sale price of its batch (MRP)
    public decimal Mrp { get; set; }

    // On another open (draft / approved) invoice : its number
    public string OnInvoiceNo { get; set; } = string.Empty;

    // Picture of the model (/uploads/...) : the Motor Bike Shelf
    public string ImagePath { get; set; } = string.Empty;
}


//===============================================================
// Sales Invoices - MB : an active bike (model and colour), with
// or without stock : the Motor Bike Shelf shows the ones that are
// out of stock too (owner 2026-12-02)
//   GET bike-models
//===============================================================

public class SalesInvoiceBikeModelDto
{
    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public long ProductSubCategoryId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    // The price card's MRP today (0 = not priced)
    public decimal Mrp { get; set; }

    public string ImagePath { get; set; } = string.Empty;
}


//===============================================================
// Sales Invoices - MB : the bike's warranty (Warranty Management
// › Warranty Configuration : the policy in force on the date)
//===============================================================

public class SalesInvoiceWarrantyDto
{
    public long ProductId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string PolicyCode { get; set; } = string.Empty;

    public string PolicyName { get; set; } = string.Empty;

    // true : a policy of the bike's model (else the brand's)
    public bool ModelPolicy { get; set; }

    // yyyy-MM-dd ('' To = open-ended)
    public string EffectiveFrom { get; set; } = string.Empty;

    public string EffectiveTo { get; set; } = string.Empty;

    // Whole bike : number + Days / Months / Years, optional km
    // (whichever comes first)
    public int PeriodValue { get; set; }

    public string PeriodUnit { get; set; } = string.Empty;

    public int? KmLimit { get; set; }

    public string Terms { get; set; } = string.Empty;

    public string Exclusions { get; set; } = string.Empty;

    // Part coverages (battery, motor, controller ...)
    public List<SalesInvoiceWarrantyPartDto> Parts { get; set; } = new();
}


public class SalesInvoiceWarrantyPartDto
{
    public string PartName { get; set; } = string.Empty;

    public int PeriodValue { get; set; }

    public string PeriodUnit { get; set; } = string.Empty;

    public int? KmLimit { get; set; }

    public string Notes { get; set; } = string.Empty;
}

//===============================================================
// Credit Sale pop-up : the customer's credit limit, changed from
// the Sales Invoices page
//===============================================================
public class SalesInvoiceCreditLimitDto
{
    public long CustomerId { get; set; }

    public decimal CreditLimit { get; set; }
}


//===============================================================
// Sales Invoices - MB : Enquiry Driven Customer Setup (owner
// 2026-12-03). Driven = the company has Enquiry Management and the
// switch CFG-MOD-010-0042 is ON; then the open Sales Enquiries the
// invoice can be made from.
//   GET enquiry-link?invoiceId=12
//===============================================================

// Membership Card On Bike Sale (switch CFG-MOD-008-0122, owner
// 2026-12-04) : is the pick shown, and the cards it lists
public class SalesInvoiceMembershipCardsDto
{
    public bool On { get; set; }

    public List<SalesInvoiceMembershipCardDto> Cards { get; set; } = new();
}

public class SalesInvoiceMembershipCardDto
{
    public long MembershipCardId { get; set; }

    public string CardCode { get; set; } = string.Empty;

    public string CardName { get; set; } = string.Empty;

    public bool IsComplimentary { get; set; }

    // The enrollment fee of the card's policy (0 : Complimentary).
    // Collected in Membership Fees Collection, never on the invoice
    public decimal FeeAmount { get; set; }

    public int ValidityMonths { get; set; }

    public int FreeServiceCount { get; set; }

    // The facilities of the card's policy, shown beside the card
    // in the pick pop-up (owner 2026-12-04). A sold bike is an
    // Inbound customer : the policy's Inbound figures
    public string CardDesign { get; set; } = string.Empty;

    public int CardRank { get; set; }

    public decimal RenewalFee { get; set; }

    public int ServiceInterval { get; set; }

    public string ServiceIntervalUnit { get; set; } = string.Empty;

    public decimal SparePartsDiscountPercent { get; set; }

    public decimal LubricantDiscountPercent { get; set; }

    public decimal AccessoriesDiscountPercent { get; set; }

    public decimal ServiceChargeDiscountPercent { get; set; }
}

public class SalesInvoiceEnquiryLinkDto
{
    public bool Driven { get; set; }

    public List<SalesInvoiceEnquiryDto> Enquiries { get; set; } = new();
}


// Referrer Sales (Enquiry Management, owner 2026-12-03) : one sale
// a referrer brought
public class ReferrerSaleDto
{
    public long ReferrerEnquiryId { get; set; }

    public string ReferrerEnquiryNo { get; set; } = string.Empty;

    public string ReferrerName { get; set; } = string.Empty;

    public string ReferrerMobile { get; set; } = string.Empty;

    public long SalesInvoiceId { get; set; }

    public string SaleNo { get; set; } = string.Empty;

    public DateOnly? InvoiceDate { get; set; }

    public string Status { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string BikeName { get; set; } = string.Empty;

    public decimal InvoiceTotal { get; set; }

    // the buyer's own enquiry that carries the sale
    public string EnquiryNo { get; set; } = string.Empty;
}


public class SalesInvoiceEnquiryDto
{
    public long SalesEnquiryId { get; set; }

    public string EnquiryNo { get; set; } = string.Empty;

    public DateOnly EnquiryDate { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string EnquirerName { get; set; } = string.Empty;

    public string EnquirerMobile { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string PreferredColor { get; set; } = string.Empty;

    // The enquirer's mobile is a customer's phone already
    public bool IsCustomer { get; set; }

    // Self / Referrer : a referrer is never the buyer and stays
    // free for more sales
    public string EnquiryFor { get; set; } = "Self";

    // The invoice's own enquiry : the referrer who brought the sale
    // ("NAME - mobile - enquiry no"), else ""
    public string ReferredBy { get; set; } = string.Empty;
}


//===============================================================
// Sales Invoices - MB : the service schedule of each bike sold on
// the invoice (owner 2026-12-05 : printed with the invoice so the
// customer knows the maintenance dates). Dates only, no amounts.
//===============================================================

public class SalesInvoiceServiceScheduleDto
{
    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public string PolicyCode { get; set; } = string.Empty;

    public DateOnly SaleDate { get; set; }

    public List<SalesInvoiceServiceScheduleRowDto> Rows { get; set; } = new();
}


public class SalesInvoiceServiceScheduleRowDto
{
    public int SequenceNo { get; set; }

    public string ServiceName { get; set; } = string.Empty;

    // Free / Paid
    public string ServiceType { get; set; } = string.Empty;

    public DateOnly DueDate { get; set; }

    // the last day of the service (due day + grace days)
    public DateOnly LastDate { get; set; }

    public int GraceDays { get; set; }

    public string Status { get; set; } = string.Empty;
}
