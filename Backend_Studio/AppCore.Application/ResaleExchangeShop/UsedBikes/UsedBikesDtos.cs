//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ResaleExchangeShop.UsedBikes;


//===============================================================
// Used Bikes (hand-written page; owner 2026-11-26;
// UsedBikes_Engine.sql, UsedBikeSales_Engine.sql) : Resale &
// Exchange Shop > Used Bike Stock
//
// The module's own stock (table UsedBikes), kept apart from the
// regular bike stock. A bike comes in when a bike registered in
// the name of the company (In-House EMI) is taken back on a Sales
// Return - MB :
//   Take-back Value : typed on the sales return (what the bike
//                     cleared of the customer's dues)
//   Make-ready Cost : spent to make the bike saleable, entry by
//                     entry (UsedBikeCosts), typed after the work
//                     is done : each entry is posted
//                     Dr Used Bikes Stock / Cr Make-Ready Payable
//                     (a payment voucher pays it later)
//   Total Cost      : Take-back Value + Make-ready Cost
//   Resale Price    : the asking price of this bike (the model's
//                     MRP is not touched)
//
// Rules broken -> InvalidOperationException (400), missing row ->
// KeyNotFoundException (404).
//===============================================================

public static class UsedBikeHistory
{
    public const string Module = "Resale & Exchange Shop";

    public const string Entity = "UsedBike";

    public const string SaleEntity = "UsedBikeSale";
}

public static class UsedBikeStatuses
{
    public const string InStock = "InStock";

    public const string Sold = "Sold";
}

public class UsedBikeRowDto
{
    public long UsedBikeId { get; set; }

    public Guid PublicId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public int? ManufactureYear { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // TakeBack
    public string Source { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string TakeBackDate { get; set; } = string.Empty;

    public string TakeBackReturnNo { get; set; } = string.Empty;

    // The customer the bike was taken back from
    public string CustomerName { get; set; } = string.Empty;

    public decimal TakeBackValue { get; set; }

    public decimal MakeReadyCost { get; set; }

    // TakeBackValue + MakeReadyCost
    public decimal TotalCost { get; set; }

    // 0 = not set yet
    public decimal ResalePrice { get; set; }

    public string Status { get; set; } = string.Empty;
}

// A cash / bank account money is paid from or received in
public class UsedBikeAccountDto
{
    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;
}

public class UsedBikesPageDto
{
    public List<UsedBikeRowDto> Bikes { get; set; } = new();

    public List<UsedBikeAccountDto> Accounts { get; set; } = new();

    // Core business rule (owner 2026-11-28) : the pages of the
    // module work in a branch that runs Resale & Exchange and show
    // that branch's bikes only. Not empty = the working branch does
    // not run it (no bikes are listed).
    public string BlockMessage { get; set; } = string.Empty;
}

public class UsedBikeCostDto
{
    public long UsedBikeCostId { get; set; }

    public string CostNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string CostDate { get; set; } = string.Empty;

    // Manual / JobCard
    public string Source { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string Note { get; set; } = string.Empty;

    // The short note of the line
    public string Remarks { get; set; } = string.Empty;

    public string PaidFromLedgerName { get; set; } = string.Empty;

    public string CreatedByName { get; set; } = string.Empty;
}

public class SaveUsedBikeDto
{
    public decimal ResalePrice { get; set; }
}

public class AddUsedBikeCostDto
{
    public decimal Amount { get; set; }

    public string Note { get; set; } = string.Empty;

    // The short note of the line (optional)
    public string Remarks { get; set; } = string.Empty;
}

public interface IUsedBikesRepository
{
    // The Used Bikes stock of the working branch (a branch that
    // runs Resale & Exchange) + the cash / bank accounts
    // withSold (Inventory - Used Bikes) : the sold bikes too
    // everyBranch (Used Bikes On Hand, the view-only page shown
    // while the module is off) : every branch, no branch rule
    Task<UsedBikesPageDto> GetPageAsync(long branchId, bool withSold = false, bool everyBranch = false);

    // The resale price of a bike (of the working branch)
    Task SaveAsync(long usedBikeId, SaveUsedBikeDto dto, long userId, string userName, long branchId);

    // The make-ready costs of a bike (not the removed ones)
    Task<List<UsedBikeCostDto>> GetCostsAsync(long usedBikeId);

    // A make-ready cost : posted at once
    Task AddCostAsync(long usedBikeId, AddUsedBikeCostDto dto, long userId, string userName, long branchId);

    // A wrong entry : its journal is reversed
    Task RemoveCostAsync(long usedBikeCostId, long userId, string userName, long branchId);

    // An entry changed before the bike is sold : reversed and posted
    // again with the new figures
    Task UpdateCostAsync(long usedBikeCostId, AddUsedBikeCostDto dto, long userId, string userName, long branchId);
}
