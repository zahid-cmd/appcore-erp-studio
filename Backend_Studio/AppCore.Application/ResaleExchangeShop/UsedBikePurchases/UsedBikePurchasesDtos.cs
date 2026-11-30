//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ResaleExchangeShop.UsedBikePurchases;


//===============================================================
// Purchase - Used Bikes (hand-written page; owner 2026-11-28)
//
// The company buys used bikes from a person (a Customer profile).
// Draft -> Posted. Whole taka, no VAT, no payment on the page :
//   Posting : Dr Used Bikes Stock / Cr the customer's ledger
//   (a Payment Voucher pays the customer later)
// On Post each bike comes into the Used Bikes stock at its price.
//
// Rules broken -> InvalidOperationException (400), missing row ->
// KeyNotFoundException (404).
//===============================================================

public static class UsedBikePurchaseStatuses
{
    public const string Draft = "Draft";

    public const string Posted = "Posted";

    // A posted purchase cancelled (owner 2026-11-28)
    public const string Cancelled = "Cancelled";
}

public static class UsedBikePurchaseHistory
{
    public const string Entity = "UsedBikePurchase";
}

// The papers / things that can come with a bought bike
public static class UsedBikePurchasePapers
{
    public static readonly string[] All =
    {
        "SalesInvoice",
        "DeliveryChallan",
        "RegistrationPapers",
        "TaxToken",
        "FitnessInsurance",
        "SellerNid",
        "Key",
        "SpareKey"
    };
}

public class UsedBikePurchaseLineDto
{
    public string Brand { get; set; } = string.Empty;

    public string Model { get; set; } = string.Empty;

    public string Color { get; set; } = string.Empty;

    // Brand + Model + Color (made by the server)
    public string ProductName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    // Optional
    public string RegistrationNo { get; set; } = string.Empty;

    // yyyy-MM-dd, '' = not given
    public string RegistrationDate { get; set; } = string.Empty;

    // km, null = not given
    public int? MeterReading { get; set; }

    public decimal PurchasePrice { get; set; }

    // Codes of UsedBikePurchasePapers
    public List<string> Papers { get; set; } = new();

    // The Used Bikes stock row (a posted purchase)
    public long? UsedBikeId { get; set; }
}

public class UsedBikePurchaseRowDto
{
    public long UsedBikePurchaseId { get; set; }

    public Guid PublicId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string PurchaseDate { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public int BikeCount { get; set; }

    public decimal TotalAmount { get; set; }

    public string Narration { get; set; } = string.Empty;

    // Draft / Posted / Cancelled
    public string Status { get; set; } = string.Empty;

    // yyyy-MM-dd, '' = not posted
    public string PostedDate { get; set; } = string.Empty;

    // Cancelled : why, and when (yyyy-MM-dd)
    public string CancelReason { get; set; } = string.Empty;

    public string CancelledDate { get; set; } = string.Empty;

    // Exchange : the LAST Sales Invoice - MB it was used on ('' =
    // not used), the total used so far, the last invoice date
    public string ExchangeInvoiceNo { get; set; } = string.Empty;

    public decimal ExchangeAmount { get; set; }

    // yyyy-MM-dd
    public string ExchangeDate { get; set; } = string.Empty;

    // Every use (a purchase can be used on several invoices)
    public List<UsedBikeExchangeUseDto> ExchangeUses { get; set; } = new();

    public List<UsedBikePurchaseLineDto> Lines { get; set; } = new();
}

// Exchange : one use of a purchase on a posted Sales Invoice - MB
public class UsedBikeExchangeUseDto
{
    public string InvoiceNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string Date { get; set; } = string.Empty;

    public decimal Amount { get; set; }
}

// Exchange : a posted purchase of a customer that can be taken on
// a Sales Invoice - MB (the pop-up of the invoice page)
public class UsedBikeExchangeChoiceDto
{
    public long UsedBikePurchaseId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string PurchaseDate { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public int BikeCount { get; set; }

    // "Brand Model Color (chassis)" of every bike
    public string Bikes { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    // Used on posted invoices + held by other draft invoices
    public decimal UsedAmount { get; set; }

    // What can be used now : the rest of the purchase, never more
    // than what the company owes the customer on his ledger
    public decimal LeftAmount { get; set; }
}

// The seller : a Customer profile
public class UsedBikePurchaseSellerDto
{
    public long CustomerId { get; set; }

    // Name - phone
    public string Label { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;
}

public class UsedBikePurchasesPageDto
{
    public List<UsedBikePurchaseRowDto> Purchases { get; set; } = new();

    public List<UsedBikePurchaseSellerDto> Sellers { get; set; } = new();

    // yyyy-MM-dd
    public string Today { get; set; } = string.Empty;

    // The working branch of the page (core business rule) : the
    // purchases are this branch's only. BlockMessage : why the
    // branch cannot buy ('' = it can)
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string BlockMessage { get; set; } = string.Empty;
}

// Cancel of a posted purchase
public class CancelUsedBikePurchaseDto
{
    public string Reason { get; set; } = string.Empty;
}

public class SaveUsedBikePurchaseDto
{
    // yyyy-MM-dd
    public string PurchaseDate { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string Narration { get; set; } = string.Empty;

    public List<UsedBikePurchaseLineDto> Lines { get; set; } = new();
}


public interface IUsedBikePurchasesRepository
{
    // The purchases of the branch, the sellers, today
    Task<UsedBikePurchasesPageDto> GetPageAsync(long branchId);

    // A new draft; its id
    Task<long> CreateAsync(SaveUsedBikePurchaseDto dto, long userId, string userName, long branchId);

    // Change a draft
    Task UpdateAsync(long usedBikePurchaseId, SaveUsedBikePurchaseDto dto, long userId, string userName, long branchId);

    // Delete a draft
    Task DeleteAsync(long usedBikePurchaseId, long userId, string userName);

    // Draft -> Posted : the journal, the bikes into the stock
    Task PostAsync(long usedBikePurchaseId, long userId, string userName);

    // Posted -> Cancelled : the journal reversed, the bikes out of
    // the Used Bikes stock
    Task CancelAsync(long usedBikePurchaseId, string? reason, long userId, string userName);

    // Exchange : the posted purchases of a customer (every branch)
    // with something left to use (invoiceNo : the invoice being
    // edited - what it holds itself counts as left)
    Task<List<UsedBikeExchangeChoiceDto>> GetOpenForExchangeAsync(long customerId, string? invoiceNo);
}
