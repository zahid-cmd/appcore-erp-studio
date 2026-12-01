//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.SalesOperations.Shared;


//===============================================================
// Sales Returns - MB / SP / AC : DTOs
//
// One return = one posted invoice. The page first finds the
// invoice (SalesReturnInvoiceItemDto), loads it with what can
// still be returned (SalesReturnInvoiceDto), then saves the
// quantities (SaveSalesReturnDto).
//===============================================================

// Switches of the page (Post on Approval, Return Window)
public class SalesReturnSwitchesDto
{
    public bool PostOnApproval { get; set; }

    // null = any time
    public int? ReturnWindowDays { get; set; }

    public string PostOnApprovalCode { get; set; } = string.Empty;

    public string ReturnWindowCode { get; set; } = string.Empty;

    // The user's login branch (the invoices of this branch)
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;
}


// A posted invoice found for a return
public class SalesReturnInvoiceItemDto
{
    public long SalesInvoiceId { get; set; }

    public Guid PublicId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    public string InvoiceDate { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    // MB : the chassis; SP / AC : the first items
    public string ItemsText { get; set; } = string.Empty;

    public decimal InvoiceTotal { get; set; }

    public decimal SoldQuantity { get; set; }

    public decimal ReturnedQuantity { get; set; }

    public decimal ReturnableQuantity { get; set; }

    // Days since the invoice; OutsideWindow = past the Return Window
    public int AgeDays { get; set; }

    public bool OutsideWindow { get; set; }
}


// One invoice line with what can still be returned
public class SalesReturnInvoiceLineDto
{
    public long SalesInvoiceLineId { get; set; }

    public int LineNo { get; set; }

    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public long? MotorBikeUnitId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public decimal SoldQuantity { get; set; }

    // Posted returns
    public decimal ReturnedQuantity { get; set; }

    // On other draft / approved returns
    public decimal PendingQuantity { get; set; }

    public decimal ReturnableQuantity { get; set; }

    public decimal UnitPrice { get; set; }

    public decimal GrossAmount { get; set; }

    public decimal DiscountAmount { get; set; }

    public decimal LineTotal { get; set; }

    // LineTotal / SoldQuantity (the page's preview)
    public decimal NetPerUnit { get; set; }

    public decimal VatInside { get; set; }

    // MB : the registration fee refunded with the chassis
    public decimal RegistrationRefund { get; set; }

    // MB : why the chassis cannot be returned ('' = it can)
    public string Blocked { get; set; } = string.Empty;

    // MB : why it cannot go back to the REGULAR stock ('' = it can).
    // It can still be taken back to the Used Bikes stock
    public string BlockedRegular { get; set; } = string.Empty;
}


// MB (owner 2026-12-01) : an accessory given with a bike of the
// invoice. The return page ticks the ones the customer brings
// back with the bike
public class SalesReturnGiftDto
{
    public long BikeGiftIssueId { get; set; }

    public long SalesInvoiceLineId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string AccessoryName { get; set; } = string.Empty;

    public string SchemeKind { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public decimal CostAmount { get; set; }

    // Given    : handed over to the customer (the page's tick box)
    // NotGiven : out of stock for the invoice but still in the
    //            showroom - goes back to stock with the return
    // Pending  : never taken out of stock - cancelled with the return
    public string State { get; set; } = string.Empty;

    public string GivenDate { get; set; } = string.Empty;
}


public class SalesReturnInvoiceDto
{
    // True : the figures kept when the return was posted (the view
    // of a posted return), not the live ones
    public bool FromSnapshot { get; set; }

    public long SalesInvoiceId { get; set; }

    public Guid PublicId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    public string InvoiceDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string WarehouseName { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string CustomerAddress { get; set; } = string.Empty;

    public string SalesPersonName { get; set; } = string.Empty;

    public string PaymentTerm { get; set; } = string.Empty;

    public decimal InvoiceTotal { get; set; }

    public decimal PaidAmount { get; set; }

    public decimal DueAmount { get; set; }

    // Paid so far, in its parts (owner 2026-11-27) : the booking
    // advance, the payment on the invoice, the principal collected
    // on the EMI installments
    public decimal BookingAdvance { get; set; }

    // MB : the exchange value (the customer's old bike) taken on
    // the invoice, and its purchase number
    public decimal ExchangeAmount { get; set; }

    public string ExchangePurchaseNo { get; set; } = string.Empty;

    public decimal PaidOnInvoice { get; set; }

    public decimal PaidOnEmi { get; set; }

    // The bill (owner 2026-11-26 : the page shows everything of
    // the invoice) : goods before discounts, the discounts, the
    // registration collected with the bikes (MB)
    public decimal GrossAmount { get; set; }

    public decimal DiscountAmount { get; set; }

    public decimal RegistrationAmount { get; set; }

    // EMI : CreditCard / InHouse ('' = not an EMI sale)
    public string EmiType { get; set; } = string.Empty;

    // Credit Card EMI : the bank / scheme account
    public string EmiAccountName { get; set; } = string.Empty;

    public string EmiPlanCode { get; set; } = string.Empty;

    public int EmiMonths { get; set; }

    // In-House EMI : the agreement of the invoice ('' = none)
    public string AgreementNo { get; set; } = string.Empty;

    public string AgreementStatus { get; set; } = string.Empty;

    public decimal FinancedAmount { get; set; }

    public decimal InstalmentAmount { get; set; }

    public int InstalmentsPaid { get; set; }

    public int InstalmentsLeft { get; set; }

    // Collected on the agreement (principal + interest + penalty)
    public decimal EmiCollected { get; set; }

    // Of it (owner 2026-11-27) : the principal, interest and late
    // penalty paid on the agreement
    public decimal EmiPrincipalPaid { get; set; }

    public decimal EmiInterestPaid { get; set; }

    public decimal EmiPenaltyPaid { get; set; }

    // Still to pay on the agreement (principal + interest)
    public decimal EmiBalance { get; set; }

    // Take-back (a registered In-House EMI bike) : the return page
    // asks the take-back value; TakeBackDue = what the customer
    // still owes on the agreement (principal), its most
    public bool TakeBack { get; set; }

    public decimal TakeBackDue { get; set; }

    // Take-back : the branches that run Resale & Exchange today -
    // the bike lands in the Used Bikes stock of one of them (one :
    // picked by itself; several : the page asks; none : no
    // take-back)
    public List<SalesReturnResaleBranchDto> ResaleBranches { get; set; } = new();

    // Inside TakeBackDue (owner 2026-11-27) : the interest of the
    // overdue instalments and their late penalty, as of today
    public decimal TakeBackInterest { get; set; }

    public decimal TakeBackPenalty { get; set; }

    // MB : a bike of the invoice is registered in the name of the
    // company - it can only go to the Used Bikes stock (the switch
    // Take Back to Regular Stock is locked off)
    public bool CompanyRegistered { get; set; }

    public int AgeDays { get; set; }

    // '' = can be returned from; else the reason it cannot
    public string Blocked { get; set; } = string.Empty;

    // MB : why nothing of it can go back to the REGULAR stock (the
    // return window); the Used Bikes stock stays open
    public string BlockedRegular { get; set; } = string.Empty;

    public List<SalesReturnInvoiceLineDto> Lines { get; set; } = new();

    // MB : the accessories given with the bikes of the invoice
    public List<SalesReturnGiftDto> Gifts { get; set; } = new();
}


// Save : the invoice and the quantities
public class SaveSalesReturnLineDto
{
    public long SalesInvoiceLineId { get; set; }

    public decimal Quantity { get; set; }

    public string Reason { get; set; } = string.Empty;
}


public class SaveSalesReturnDto
{
    // Create : the invoice (public id); Update keeps its invoice
    public Guid InvoicePublicId { get; set; }

    public string Reason { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    // Kept back from the customer's credit (0 = nothing)
    public decimal DeductionAmount { get; set; }

    public string DeductionReason { get; set; } = string.Empty;

    // Take-back of a registered In-House EMI bike : the value the
    // customer is credited (the bike's value in the Used Bikes stock)
    public bool IsTakeBack { get; set; }

    public decimal TakeBackValue { get; set; }

    // MB (owner 2026-11-27) : the switch Take Back to Regular Stock.
    // Off (the default) : the bike goes to the Used Bikes stock at
    // TakeBackValue. On : a plain return, back to the regular stock
    public bool ToRegularStock { get; set; }

    // Take-back : the resale branch the bike lands in (0 = the
    // only one)
    public long ResaleBranchId { get; set; }

    // MB : the accessories of the returned bikes the customer
    // brings back (BikeGiftIssues ids). Not listed : he keeps it
    public List<long> ReturnedGiftIds { get; set; } = new();

    public List<SaveSalesReturnLineDto> Lines { get; set; } = new();
}

public class SalesReturnResaleBranchDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;
}


public class CancelSalesReturnDto
{
    public string Reason { get; set; } = string.Empty;
}


public class SalesReturnSavedDto
{
    public long SalesReturnId { get; set; }

    public Guid PublicId { get; set; }

    public string ReturnNo { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public decimal ReturnTotal { get; set; }

    public List<string> Warnings { get; set; } = new();
}


public class SalesReturnListItemDto
{
    public long SalesReturnId { get; set; }

    public Guid PublicId { get; set; }

    public string ReturnNo { get; set; } = string.Empty;

    public string ReturnDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public string SalesInvoiceDate { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ItemsText { get; set; } = string.Empty;

    public decimal TotalQuantity { get; set; }

    public decimal ReturnTotal { get; set; }

    // Kept back from the customer's credit
    public decimal DeductionAmount { get; set; }

    public string Reason { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;
}


public class SalesReturnLineDto
{
    public long SalesReturnLineId { get; set; }

    public int LineNo { get; set; }

    public long SalesInvoiceLineId { get; set; }

    public int InvoiceLineNo { get; set; }

    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public long? MotorBikeUnitId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public decimal SoldQuantity { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public decimal GrossAmount { get; set; }

    public decimal DiscountAmount { get; set; }

    public decimal LineTotal { get; set; }

    public decimal VatRate { get; set; }

    public decimal VatInside { get; set; }

    public decimal BaseVat { get; set; }

    public decimal RegistrationRefund { get; set; }

    public decimal CostAmount { get; set; }

    public string Reason { get; set; } = string.Empty;
}


public class SalesReturnDto
{
    public long SalesReturnId { get; set; }

    public Guid PublicId { get; set; }

    public string ProductType { get; set; } = string.Empty;

    public string ReturnNo { get; set; } = string.Empty;

    public string ReturnDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string WarehouseName { get; set; } = string.Empty;

    public long SalesInvoiceId { get; set; }

    public Guid InvoicePublicId { get; set; }

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public string SalesInvoiceDate { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string CustomerAddress { get; set; } = string.Empty;

    public string Reason { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    public decimal TotalQuantity { get; set; }

    public decimal GrossAmount { get; set; }

    public decimal DiscountAmount { get; set; }

    public decimal ItemsAmount { get; set; }

    public decimal RegistrationRefund { get; set; }

    public decimal ReturnTotal { get; set; }

    // Kept back from the customer's credit : the customer gets
    // ReturnTotal - DeductionAmount
    public decimal DeductionAmount { get; set; }

    public string DeductionReason { get; set; } = string.Empty;

    // Take-back of a registered In-House EMI bike : the value the
    // customer is credited (the bike's value in the Used Bikes stock)
    public bool IsTakeBack { get; set; }

    public decimal TakeBackValue { get; set; }

    // Take-back : the resale branch the bike lands in
    public long ResaleBranchId { get; set; }

    public string ResaleBranchName { get; set; } = string.Empty;

    public decimal TotalVatInside { get; set; }

    public decimal TotalBaseVat { get; set; }

    public decimal CostAmount { get; set; }

    public string Status { get; set; } = string.Empty;

    public string VoucherNo { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public string CreatedByName { get; set; } = string.Empty;

    public DateTime CreatedDate { get; set; }

    public string ApprovedByName { get; set; } = string.Empty;

    public string PostedByName { get; set; } = string.Empty;

    public DateTime? PostedDate { get; set; }

    // MB : the accessories that come back with the bike
    public List<long> ReturnedGiftIds { get; set; } = new();

    // (the same, with their names : the printed return)
    public List<SalesReturnGiftDto> ReturnedGifts { get; set; } = new();

    public List<SalesReturnLineDto> Lines { get; set; } = new();
}


//===============================================================
// Snapshot backfill (AppCore Admin, one time) : the posted returns
// without an invoice snapshot get the figures worked out again as
// they stood before the posting
//===============================================================

public class SalesReturnSnapshotBackfillDto
{
    // true : nothing was saved (what would be filled)
    public bool Preview { get; set; }

    public int Total { get; set; }

    public int Ready { get; set; }

    public int Skipped { get; set; }

    public List<SalesReturnSnapshotBackfillItemDto> Items { get; set; } = new();
}

public class SalesReturnSnapshotBackfillItemDto
{
    public string ReturnNo { get; set; } = string.Empty;

    public string ReturnDate { get; set; } = string.Empty;

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public bool IsTakeBack { get; set; }

    public decimal TakeBackValue { get; set; }

    public decimal ReturnTotal { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string AgreementStatus { get; set; } = string.Empty;

    // The outstanding of the invoice before the return
    public decimal Outstanding { get; set; }

    public decimal TakeBackDue { get; set; }

    public decimal EmiBalance { get; set; }

    // Ready (preview) / Filled / Skipped
    public string Result { get; set; } = string.Empty;

    public string Problem { get; set; } = string.Empty;
}
