//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ResaleExchangeShop;


//===============================================================
// Purchase - Used Bikes (Resale & Exchange > Sales & Purchase
// Operation; hand-written page : NEVER run Code Sync for it;
// tables made by UsedBikePurchases_Engine.sql; owner 2026-11-28)
//
// The company buys used bikes from a person. The seller is a
// Customer profile : the purchase goes on the customer's own
// ledger (no payment here; a Payment Voucher pays it later).
//
//   PurchaseNo   RSPI-..., taken when the draft is saved
//   Status       Draft / Posted / Cancelled
//   Cancel       (posted) the journal is reversed, the bikes leave
//                the Used Bikes stock - refused when a bike is sold,
//                has make-ready cost, or the purchase is used as
//                exchange value
//   Posting      Dr Used Bikes Stock / Cr the customer's ledger
//   On Post      each bike (line) comes into the Used Bikes stock
//                (UsedBikes, Source "Purchase") at its price
//===============================================================

public class UsedBikePurchases
{
    public long UsedBikePurchaseId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string PurchaseNo { get; set; } = string.Empty;

    public DateOnly PurchaseDate { get; set; }

    public long BranchId { get; set; }

    // The seller : a Customer profile
    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    // The customer's own ledger (credited on Post)
    public string CustomerLedgerCode { get; set; } = string.Empty;

    public int BikeCount { get; set; }

    public decimal TotalAmount { get; set; }

    public string Narration { get; set; } = string.Empty;

    // Draft / Posted / Cancelled
    public string Status { get; set; } = "Draft";

    public long? PostedBy { get; set; }

    public DateTime? PostedDate { get; set; }

    // Cancelled (UsedBikeCancel_Engine.sql; owner 2026-11-28) : why,
    // by whom, when
    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    // Exchange (UsedBikeExchange_Engine.sql, UsedBikeExchange_Uses
    // .sql) : a purchase can be used on several Sales Invoices - MB
    // (one row each in UsedBikePurchaseExchanges). Here : the LAST
    // invoice (null = not used yet) and ExchangeAmount = the total
    // used so far (left = TotalAmount - ExchangeAmount)
    public long? ExchangeSalesInvoiceId { get; set; }

    public string ExchangeSalesInvoiceNo { get; set; } = string.Empty;

    public decimal ExchangeAmount { get; set; }

    public DateOnly? ExchangeDate { get; set; }

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


// Exchange : one use of a purchase as the exchange value of a
// posted Sales Invoice - MB (UsedBikeExchange_Uses.sql). Made at
// Post of the invoice, removed when that invoice is cancelled.
public class UsedBikePurchaseExchanges
{
    public long UsedBikePurchaseExchangeId { get; set; }

    public long UsedBikePurchaseId { get; set; }

    public long SalesInvoiceId { get; set; }

    public string SalesInvoiceNo { get; set; } = string.Empty;

    // The invoice date
    public DateOnly ExchangeDate { get; set; }

    public decimal Amount { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}


// One bike of a purchase
public class UsedBikePurchaseLines
{
    public long UsedBikePurchaseLineId { get; set; }

    public long UsedBikePurchaseId { get; set; }

    public int LineNo { get; set; }

    public string Brand { get; set; } = string.Empty;

    public string Model { get; set; } = string.Empty;

    public string Color { get; set; } = string.Empty;

    // Brand + Model + Color
    public string ProductName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    // Optional
    public string RegistrationNo { get; set; } = string.Empty;

    public DateOnly? RegistrationDate { get; set; }

    public int? MeterReading { get; set; }

    public decimal PurchasePrice { get; set; }

    // The papers / things that came with the bike : codes, comma
    // separated (SalesInvoice, DeliveryChallan, ...)
    public string Papers { get; set; } = string.Empty;

    // The Used Bikes stock row made on Post
    public long? UsedBikeId { get; set; }
}
