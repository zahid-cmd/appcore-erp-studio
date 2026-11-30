//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.FinancialStatements;


//===============================================================
// Daily statements (Accounts & Finance › Financial Statements)
//
//   Daily Collection Statement : every voucher of the period that
//   brought money into a Cash / Bank / MFS / POS / EMI ledger
//   (POS / EMI on the sale day), and the refunds paid back to
//   customers.
//   Invoice-wise Daily Profit & Loss : every posted sales invoice
//   and sales return of Motor Bikes / Spare Parts & Lubricants /
//   Accessories, its figures read from its own journal.
//===============================================================

//===============================================================
// Daily Collection
//===============================================================

public class DailyCollectionRowDto
{
    // yyyy-MM-dd (voucher date)
    public string Date { get; set; } = string.Empty;

    // HH:mm (posting time, Bangladesh time)
    public string Time { get; set; } = string.Empty;

    public string VoucherNo { get; set; } = string.Empty;

    // RV / SIMB / ... (the voucher's type)
    public string VoucherType { get; set; } = string.Empty;

    // The source document (the voucher's reference, else the
    // voucher itself) and its kind : "Sales Invoice - MB", ...
    public string DocumentNo { get; set; } = string.Empty;

    public string DocumentType { get; set; } = string.Empty;

    // mb / sp / ac / service / customer (no invoice) / other
    public string Line { get; set; } = "other";

    public string Customer { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    // Cash / Bank / MFS / POS / EMI ledgers the money went to
    public string Accounts { get; set; } = string.Empty;

    // Money in by mode (negative on a refund)
    public decimal Cash { get; set; }

    public decimal Bank { get; set; }

    public decimal Mfs { get; set; }

    public decimal Pos { get; set; }

    public decimal Emi { get; set; }

    public decimal Total { get; set; }

    // Money paid back to a customer (sales return, refund)
    public bool IsRefund { get; set; }

    // The user who saved (posted) the voucher
    public long CollectedById { get; set; }

    public string CollectedBy { get; set; } = string.Empty;
}


public class DailyCollectionUserDto
{
    public long Id { get; set; }

    public string Name { get; set; } = string.Empty;
}


public class DailyCollectionDto
{
    public string From { get; set; } = string.Empty;

    public string To { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public bool ShowCancelled { get; set; }

    public string Message { get; set; } = string.Empty;

    // Users who collected in the period (filter list)
    public List<DailyCollectionUserDto> Users { get; set; } = new();

    public List<DailyCollectionRowDto> Rows { get; set; } = new();
}


//===============================================================
// Invoice-wise Daily Profit & Loss
//===============================================================

public class InvoiceProfitLineDto
{
    public int LineNo { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    // MB : chassis / engine / colour
    public string ChassisNo { get; set; } = string.Empty;

    public string Detail { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public decimal Gross { get; set; }

    // The company's own discounts (an offer the distributor pays
    // is not in it : see OfferClaim)
    public decimal Discount { get; set; }

    // Owner 2026-11-29 : the offer amount the distributor pays
    // back (a receivable, not a discount)
    public decimal OfferClaim { get; set; }

    // After the company's discounts, without the VAT inside the
    // price (the distributor's offer claim stays in it)
    public decimal Net { get; set; }

    public decimal UnitCost { get; set; }

    public decimal Cost { get; set; }

    public decimal Profit { get; set; }
}


public class InvoiceProfitRowDto
{
    // mb / sp / ac
    public string Line { get; set; } = string.Empty;

    // invoice / return
    public string Kind { get; set; } = "invoice";

    // yyyy-MM-dd (voucher date)
    public string Date { get; set; } = string.Empty;

    public string DocumentNo { get; set; } = string.Empty;

    // Return : the invoice it came from
    public string InvoiceNo { get; set; } = string.Empty;

    public string Customer { get; set; } = string.Empty;

    public string SalesPerson { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    // MB : the chassis numbers
    public string Chassis { get; set; } = string.Empty;

    // From the journal (income positive; a return is negative) :
    //   Sales      sales-class ledgers, Cr - Dr (without VAT)
    //   Discount   expense ledgers on it, Dr - Cr (discounts,
    //              price reduction)
    //   Other      other-income ledgers on it, Cr - Dr (price
    //              increase, commission)
    //   NetSales   Sales - Discount + Other
    //   Cost       cost of goods sold, Dr - Cr (FIFO)
    //   Profit     NetSales - Cost
    public decimal Sales { get; set; }

    public decimal Discount { get; set; }

    public decimal Other { get; set; }

    public decimal NetSales { get; set; }

    public decimal Cost { get; set; }

    public decimal Profit { get; set; }

    // Owner 2026-11-30 : one flat row, nothing to open. From the
    // document itself (a return : negative) :
    //   Product       the product (one line) or "5 items"
    //   Price         the price with VAT, before any discount
    //   OfferClaim    the campaign discount the distributor pays
    //                 back (reimbursable : it does not lower the
    //                 profit, shown before the gross profit)
    //   Vat           the VAT inside the price
    //   Disc...       the company's own discounts on the document :
    //                 the breakdown shown on the Discount figure
    //   OtherNote     the other-income ledgers on it, with amounts
    public string Product { get; set; } = string.Empty;

    public decimal Price { get; set; }

    public decimal OfferClaim { get; set; }

    public decimal Vat { get; set; }

    public decimal DiscCampaign { get; set; }

    public decimal DiscMembership { get; set; }

    public decimal DiscSpecial { get; set; }

    public decimal DiscLine { get; set; }

    public decimal DiscFraction { get; set; }

    // The cost of the gifts given with the bike (Promotional
    // Expenses) : a part of Discount, shown on its own in the
    // breakdown
    public decimal Gift { get; set; }

    public string OtherNote { get; set; } = string.Empty;

    // Other vouchers under this invoice's number added to it
    // (free accessories' promotional expense, registration
    // reversal ...)
    public int LinkedVouchers { get; set; }

    public List<InvoiceProfitLineDto> Lines { get; set; } = new();
}


public class InvoiceProfitDto
{
    public string From { get; set; } = string.Empty;

    public string To { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public bool ShowCancelled { get; set; }

    public string Message { get; set; } = string.Empty;

    // The Profit & Loss of the same period by business line
    // (mb / sp / ac) : the page compares the invoices with it
    public List<InvoiceProfitCheckDto> Checks { get; set; } = new();

    // The Direct Selling Expenses of the Profit & Loss of the same
    // period (all lines) : the Discount of the All tab agrees with it
    public decimal DirectSelling { get; set; }

    public List<InvoiceProfitRowDto> Rows { get; set; } = new();
}


public class InvoiceProfitCheckDto
{
    // mb / sp / ac
    public string Line { get; set; } = string.Empty;

    // Sales classes, Cr - Dr
    public decimal Sales { get; set; }

    // Cost of goods sold, Dr - Cr
    public decimal Cost { get; set; }
}
