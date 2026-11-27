//===============================================================
// Namespaces
//===============================================================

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
// Posting (number UBS) :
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

    public decimal SalePrice { get; set; }

    // Posted : the cost at posting. Draft : the bike's cost now.
    public decimal CostAmount { get; set; }

    public decimal ReceivedAmount { get; set; }

    public string ReceivedLedgerCode { get; set; } = string.Empty;

    public string ReceivedLedgerName { get; set; } = string.Empty;

    public decimal DueAmount { get; set; }

    public string Note { get; set; } = string.Empty;

    // Pending / Done
    public string TransferStatus { get; set; } = string.Empty;

    // yyyy-MM-dd or empty
    public string TransferDate { get; set; } = string.Empty;

    // Draft / Posted
    public string Status { get; set; } = string.Empty;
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

    public bool IsWalkIn { get; set; }
}

public class UsedBikeSalesPageDto
{
    public List<UsedBikeSaleRowDto> Sales { get; set; } = new();

    public List<UsedBikeSaleBikeDto> Bikes { get; set; } = new();

    public List<UsedBikeSaleCustomerDto> Customers { get; set; } = new();

    public List<UsedBikeAccountDto> Accounts { get; set; } = new();

    // yyyy-MM-dd
    public string Today { get; set; } = string.Empty;
}

public class SaveUsedBikeSaleDto
{
    // yyyy-MM-dd
    public string SaleDate { get; set; } = string.Empty;

    public long UsedBikeId { get; set; }

    public long CustomerId { get; set; }

    public decimal SalePrice { get; set; }

    public decimal ReceivedAmount { get; set; }

    public string ReceivedLedgerCode { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;
}

public interface IUsedBikeSalesRepository
{
    Task<UsedBikeSalesPageDto> GetPageAsync();

    // A new draft : returns its id
    Task<long> CreateAsync(SaveUsedBikeSaleDto dto, long userId, string userName);

    // A draft only
    Task UpdateAsync(long usedBikeSaleId, SaveUsedBikeSaleDto dto, long userId, string userName);

    // A draft only
    Task DeleteAsync(long usedBikeSaleId, long userId, string userName);

    // Draft -> Posted : the journal, the bike becomes Sold
    Task PostAsync(long usedBikeSaleId, long userId, string userName);

    // The ownership transfer to the buyer is done
    Task TransferDoneAsync(long usedBikeSaleId, long userId, string userName);
}
