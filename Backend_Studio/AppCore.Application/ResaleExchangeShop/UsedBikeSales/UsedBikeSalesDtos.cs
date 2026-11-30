//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.ResaleExchangeShop.UsedBikes;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ResaleExchangeShop.UsedBikeSales;


//===============================================================
// Used Bike Sales (hand-written page; owner 2026-11-26;
// UsedBikeSales_Engine.sql) : Resale & Exchange Shop > Resale
//
// One used bike per sale. Draft -> Posted. Whole taka, no VAT.
//   Sale Price     : agreed with the buyer
//   Received Now   : cash / bank, into the chosen account
//   Due            : Sale Price - Received Now, on the customer
// Posting (invoice number RSMB) :
//   Dr cash / bank (received), Dr the customer (due),
//   Cr Used Bike Sales (price);
//   Dr Cost of Used Bikes Sold / Cr Used Bikes Stock (the bike's
//   take-back value + make-ready cost)
// and the bike leaves the Used Bikes stock (Sold).
//
// Rules broken -> InvalidOperationException (400), missing row ->
// KeyNotFoundException (404).
//===============================================================

public static class UsedBikeSaleStatuses
{
    public const string Draft = "Draft";

    public const string Posted = "Posted";

    // A posted sale cancelled (owner 2026-11-28) : its journal is
    // reversed, the bike is In Stock again
    public const string Cancelled = "Cancelled";

    public const string TransferPending = "Pending";

    public const string TransferDone = "Done";
}

public class UsedBikeSaleRowDto
{
    public long UsedBikeSaleId { get; set; }

    public string SaleNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string SaleDate { get; set; } = string.Empty;

    public long UsedBikeId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    // The resale price of the bike (Used Bikes page)
    public decimal ListPrice { get; set; }

    public decimal DiscountAmount { get; set; }

    // Cash / Credit / CardEmi
    public string PaymentTerm { get; set; } = string.Empty;

    // Card EMI : the EMI account, the card, the months, the bank's
    // approval no
    public string EmiAccountCode { get; set; } = string.Empty;

    public string EmiAccountName { get; set; } = string.Empty;

    public long CardSetupId { get; set; }

    public string CardName { get; set; } = string.Empty;

    public int EmiMonths { get; set; }

    public string EmiTransactionRef { get; set; } = string.Empty;

    // Card EMI, posted : the receipt of the sale
    public string ReceiptVoucherNo { get; set; } = string.Empty;

    // ListPrice - DiscountAmount

    public decimal SalePrice { get; set; }

    // Posted : the cost at posting. Draft : the bike's cost now.

    public decimal CostAmount { get; set; }

    public decimal ReceivedAmount { get; set; }

    public string ReceivedLedgerCode { get; set; } = string.Empty;

    public string ReceivedLedgerName { get; set; } = string.Empty;

    public decimal DueAmount { get; set; }

    // Credit sale : the part left on credit (Credit Sale pop-up)
    public decimal CreditAmount { get; set; }

    // The Payment Desk rows (as on a Sales Invoice; no scheme)
    public List<ReceiptVoucherDebitDto> Payments { get; set; } = new();

    public string Note { get; set; } = string.Empty;

    // Pending / Done
    public string TransferStatus { get; set; } = string.Empty;

    // yyyy-MM-dd or empty
    public string TransferDate { get; set; } = string.Empty;

    // Draft / Posted / Cancelled
    public string Status { get; set; } = string.Empty;

    // Cancelled : why, and when (yyyy-MM-dd)
    public string CancelReason { get; set; } = string.Empty;

    public string CancelledDate { get; set; } = string.Empty;
}

// Cancel of a posted sale
public class CancelUsedBikeSaleDto
{
    public string Reason { get; set; } = string.Empty;
}

// A bike that can be sold (in the Used Bikes stock)
public class UsedBikeSaleBikeDto
{
    public long UsedBikeId { get; set; }

    // Chassis - model
    public string Label { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public decimal TotalCost { get; set; }

    public decimal ResalePrice { get; set; }
}

public class UsedBikeSaleCustomerDto
{
    public long CustomerId { get; set; }

    // Name - phone
    public string Label { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;

    public bool IsWalkIn { get; set; }

    public decimal CreditLimit { get; set; }
}

// Credit Sale pop-up : the customer's limit and what is owed now
public class UsedBikeSaleCreditDto
{
    public long CustomerId { get; set; }

    public decimal CreditLimit { get; set; }

    // The receivable now (Dr - Cr)
    public decimal Balance { get; set; }
}

public class SetUsedBikeSaleCreditLimitDto
{
    public decimal CreditLimit { get; set; }
}

public class UsedBikeSalesPageDto
{
    public List<UsedBikeSaleRowDto> Sales { get; set; } = new();

    public List<UsedBikeSaleBikeDto> Bikes { get; set; } = new();

    public List<UsedBikeSaleCustomerDto> Customers { get; set; } = new();

    public List<UsedBikeAccountDto> Accounts { get; set; } = new();

    // yyyy-MM-dd
    public string Today { get; set; } = string.Empty;

    // Resale & Exchange Configuration : Discount on a Used Bike
    // Sale (CFG-RES-0001). OFF : no discount on the page. ON : up
    // to MaxDiscountPercent of the bike's resale price
    public bool AllowDiscount { get; set; }

    public decimal MaxDiscountPercent { get; set; }

    // Card EMI : the EMI accounts that collect, and the cards
    public List<UsedBikeAccountDto> EmiAccounts { get; set; } = new();

    public List<UsedBikeSaleCardDto> Cards { get; set; } = new();

    // The working branch of the page (core business rule, owner
    // 2026-11-27) : the sales and the bikes are this branch's only.
    // BlockMessage : why the branch cannot sell ('' = it can) : it
    // does not run the Resale & Exchange business line today
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string BlockMessage { get; set; } = string.Empty;

    // Credit : the rules of the Sales Invoice - MB (its switches
    // Allow Credit Sale, Enforce Credit Limit, Edit Credit Limit
    // on Sales Invoice with its Max Limit)
    public bool AllowCreditSale { get; set; }

    public bool EnforceCreditLimit { get; set; }

    public bool AllowEditCreditLimit { get; set; }

    public decimal MaxCreditLimit { get; set; }
}

public class UsedBikeSaleCardDto
{
    public long CardSetupId { get; set; }

    public string CardName { get; set; } = string.Empty;
}



public class SaveUsedBikeSaleDto
{
    // yyyy-MM-dd
    public string SaleDate { get; set; } = string.Empty;

    public long UsedBikeId { get; set; }

    public long CustomerId { get; set; }

    // (not read any more : the price is the bike's resale price)
    public decimal SalePrice { get; set; }

    // Whole taka, within the switch's limit
    public decimal DiscountAmount { get; set; }

    // Cash (paid in full) / Credit (a due is kept) / CardEmi (the
    // whole price on the customer's credit card EMI)
    public string PaymentTerm { get; set; } = string.Empty;

    // Card EMI : the EMI account, the card, the months, the bank's
    // approval no
    public string EmiAccountCode { get; set; } = string.Empty;

    public string EmiAccountName { get; set; } = string.Empty;

    public long CardSetupId { get; set; }

    public string CardName { get; set; } = string.Empty;

    public int EmiMonths { get; set; }

    public string EmiTransactionRef { get; set; } = string.Empty;

    public decimal ReceivedAmount { get; set; }


    public string ReceivedLedgerCode { get; set; } = string.Empty;

    // The Payment Desk rows (Checkout). The fields above (EMI
    // account, card, months, received) are not read any more.
    public List<ReceiptVoucherDebitDto>? Payments { get; set; }

    // Credit sale : the part left on credit (0 = the whole balance)
    public decimal CreditAmount { get; set; }

    public string Note { get; set; } = string.Empty;
}


public interface IUsedBikeSalesRepository
{
    // branchId : the working branch of the page
    Task<UsedBikeSalesPageDto> GetPageAsync(long branchId);

    // A new draft : returns its id
    Task<long> CreateAsync(SaveUsedBikeSaleDto dto, long userId, string userName, long branchId);

    // A draft only
    Task UpdateAsync(long usedBikeSaleId, SaveUsedBikeSaleDto dto, long userId, string userName, long branchId);

    // A draft only
    Task DeleteAsync(long usedBikeSaleId, long userId, string userName);

    // Draft -> Posted : the journal, the bike becomes Sold
    Task PostAsync(long usedBikeSaleId, long userId, string userName);

    // Posted -> Cancelled : the journal reversed, the bike In
    // Stock again (the money received stays on the customer's
    // ledger)
    Task CancelAsync(long usedBikeSaleId, string? reason, long userId, string userName);

    // The ownership transfer to the buyer is done
    Task TransferDoneAsync(long usedBikeSaleId, long userId, string userName);

    // Credit Sale pop-up : the customer's limit and receivable
    Task<UsedBikeSaleCreditDto> GetCustomerCreditAsync(long customerId);

    // ... and the limit changed there (the MB invoice's switch)
    Task<UsedBikeSaleCreditDto> SetCreditLimitAsync(long customerId, decimal creditLimit, long userId);
}
