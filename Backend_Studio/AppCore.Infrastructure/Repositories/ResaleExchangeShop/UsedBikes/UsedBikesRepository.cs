//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ResaleExchangeShop.UsedBikes;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.ResaleExchangeShop;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;

using UsedBikesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikes;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikes;


//===============================================================
// Used Bikes Repository (hand-written page; owner 2026-11-26)
//
// The module's own stock (table UsedBikes) : one row per bike
// taken back on a Sales Return - MB. Whole taka.
//
// Make-ready cost : entry by entry (UsedBikeCosts). An entry is
// posted at once, number UBC :
//   Dr Used Bikes Stock / Cr Make-Ready Payable (Posting Setup
//   USED-BIKE-MAKE-READY). No payment here (owner 2026-11-27) : the
//   cost is typed after the work is done, a payment voucher pays
//   the payable later.
// and a wrong entry is removed or changed until the bike is sold
// (the journal is reversed; a changed one is posted again). The
// bike's MakeReadyCost is the sum of its entries. The resale price
// is kept on the bike. Every change goes to the history.
//===============================================================

public class UsedBikesRepository
    : IUsedBikesRepository
{
    public const string CostPrefix = "UBC";

    private const string SourceManual = "Manual";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherLedgerRepository _ledgers;

    private readonly IVoucherPostingService _posting;

    public UsedBikesRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherLedgerRepository ledgers,
        IVoucherPostingService posting)
    {
        _context = context;
        _numbers = numbers;
        _ledgers = ledgers;
        _posting = posting;
    }

    private static string Taka(decimal value) =>
        value.ToString("#,0", CultureInfo.InvariantCulture);

    private static string Day(DateOnly date) =>
        date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    // Business date : Bangladesh time
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string OneLine(string? text, int length)
    {
        string clean = string.Join(" ", (text ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        return clean.Length > length ? clean.Substring(0, length) : clean;
    }

    // One line, first letter a capital (owner 2026-11-27 : Spent On
    // and Short Note of a make-ready cost)
    private static string Capital(string? text, int length)
    {
        string clean = OneLine(text, length);

        return clean.Length == 0 ? clean : char.ToUpperInvariant(clean[0]) + clean.Substring(1);
    }

    private void AddHistory
    (
        UsedBikesEntity bike,
        string title,
        string description,
        long userId,
        string userName
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = UsedBikeHistory.Module,
                EntityName = UsedBikeHistory.Entity,
                EntityId = bike.UsedBikeId,
                ActivityType = "Update",
                ActivityTitle = title,
                ActivityDescription = description,
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = DateTime.UtcNow
            });
    }

    //===========================================================
    // Core business rule (owner 2026-11-28) : like Sales and
    // Purchase - Used Bikes, the stock pages work in a branch that
    // runs the Resale & Exchange business line today, on that
    // branch's bikes only.
    //===========================================================
    private async Task<string> BranchBlockAsync(long branchId)
    {
        string branchName =
            await _context.Set<Branches>()
                .AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsDeleted)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        if (branchId <= 0 || branchName.Length == 0)
        {
            return "The working branch is not known. Log in again.";
        }

        Dictionary<long, HashSet<string>> lines =
            await AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.ActiveLinesByBranchAsync(
                _context,
                AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.Today());

        bool runs =
            lines.TryGetValue(branchId, out HashSet<string>? own)
            && own.Contains(AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.ResaleExchange);

        return runs
            ? string.Empty
            : $"{branchName} does not run Resale & Exchange (Business Configuration). Switch to a branch that does.";
    }

    // A change : the working branch runs the line and the bike is its own
    private async Task OwnBikeAsync(UsedBikesEntity bike, long branchId)
    {
        string block = await BranchBlockAsync(branchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        if (bike.BranchId != branchId)
        {
            throw new InvalidOperationException(
                $"Chassis {bike.ChassisNo} is in the Used Bikes stock of another branch : switch to that branch to change it.");
        }
    }

    private async Task<UsedBikesEntity> BikeInStockAsync(long usedBikeId)
    {
        UsedBikesEntity bike =
            await _context.Set<UsedBikesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikeId == usedBikeId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The used bike was not found.");

        if (bike.Status != UsedBikeStatuses.InStock)
        {
            throw new InvalidOperationException(
                $"Chassis {bike.ChassisNo} is not in the Used Bikes stock any more ({bike.Status}).");
        }

        return bike;
    }

    // The cash / bank accounts (money ledgers)
    public static async Task<List<UsedBikeAccountDto>> AccountsAsync(IVoucherLedgerRepository ledgers)
    {
        return (await ledgers.GetAllAsync(true))
            .Where(x => x.IsMoneyLedger)
            .OrderBy(x => x.LedgerName)
            .Select(x => new UsedBikeAccountDto { LedgerCode = x.LedgerCode, LedgerName = x.LedgerName })
            .ToList();
    }

    public async Task<UsedBikesPageDto> GetPageAsync(long branchId, bool withSold = false, bool everyBranch = false)
    {
        // The working branch does not run Resale & Exchange : no bikes
        string block = everyBranch ? string.Empty : await BranchBlockAsync(branchId);

        if (block.Length > 0)
        {
            return new UsedBikesPageDto { BlockMessage = block };
        }

        List<UsedBikesEntity> bikes =
            await _context.Set<UsedBikesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && (withSold || x.Status == UsedBikeStatuses.InStock)
                            && (everyBranch || x.BranchId == branchId))
                .OrderByDescending(x => x.SourceDate)
                .ThenBy(x => x.ChassisNo)
                .ToListAsync();

        Dictionary<long, string> branches =
            await _context.Set<Branches>()
                .AsNoTracking()
                .ToDictionaryAsync(x => x.BranchId, x => x.BranchName);

        return new UsedBikesPageDto
        {
            Accounts = await AccountsAsync(_ledgers),
            Bikes =
                bikes
                    .Select(
                        x =>
                            new UsedBikeRowDto
                            {
                                UsedBikeId = x.UsedBikeId,
                                PublicId = x.PublicId,
                                ChassisNo = x.ChassisNo,
                                EngineNo = x.EngineNo,
                                ProductCode = x.ProductCode,
                                ProductName = x.ProductName,
                                ManufactureYear = x.ManufactureYear,
                                BranchId = x.BranchId,
                                BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                                Source = x.Source,
                                TakeBackDate = Day(x.SourceDate),
                                TakeBackReturnNo = x.SourceNo,
                                CustomerName = x.CustomerName,
                                TakeBackValue = x.AcquiredValue,
                                MakeReadyCost = x.MakeReadyCost,
                                TotalCost = x.AcquiredValue + x.MakeReadyCost,
                                ResalePrice = x.ResalePrice,
                                Status = x.Status
                            })
                    .ToList()
        };
    }

    public async Task SaveAsync
    (
        long usedBikeId,
        SaveUsedBikeDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new SaveUsedBikeDto();

        UsedBikesEntity bike = await BikeInStockAsync(usedBikeId);

        await OwnBikeAsync(bike, branchId);

        // Whole taka (owner : no paisa)
        decimal price = Math.Round(dto.ResalePrice, 0, MidpointRounding.AwayFromZero);

        if (price < 0m)
        {
            throw new InvalidOperationException("The resale price cannot be negative.");
        }

        if (price == bike.ResalePrice)
        {
            return;
        }

        decimal before = bike.ResalePrice;

        bike.ResalePrice = price;
        bike.ModifiedBy = userId;
        bike.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            bike,
            "Resale Price Set",
            $"Chassis {bike.ChassisNo} : resale price Tk {Taka(price)} (before Tk {Taka(before)}); total cost Tk {Taka(bike.AcquiredValue + bike.MakeReadyCost)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }

    public async Task<List<UsedBikeCostDto>> GetCostsAsync(long usedBikeId)
    {
        return (await _context.Set<UsedBikeCosts>()
                .AsNoTracking()
                .Where(x => x.UsedBikeId == usedBikeId && !x.IsCancelled)
                .OrderBy(x => x.UsedBikeCostId)
                .ToListAsync())
            .Select(
                x =>
                    new UsedBikeCostDto
                    {
                        UsedBikeCostId = x.UsedBikeCostId,
                        CostNo = x.CostNo,
                        CostDate = Day(x.CostDate),
                        Source = x.Source,
                        Amount = x.Amount,
                        Note = x.Note,
                        Remarks = x.Remarks,
                        PaidFromLedgerName = x.PaidFromLedgerName,
                        CreatedByName = x.CreatedByName
                    })
            .ToList();
    }

    // A cost entry is changed in the branch of its bike
    private async Task OwnCostAsync(long usedBikeCostId, long branchId)
    {
        long bikeId =
            await _context.Set<UsedBikeCosts>()
                .AsNoTracking()
                .Where(x => x.UsedBikeCostId == usedBikeCostId && !x.IsCancelled)
                .Select(x => (long?)x.UsedBikeId)
                .FirstOrDefaultAsync()
            ?? throw new KeyNotFoundException("The make-ready cost was not found.");

        await OwnBikeAsync(await BikeInStockAsync(bikeId), branchId);
    }

    private async Task<decimal> CostTotalAsync(long usedBikeId) =>
        await _context.Set<UsedBikeCosts>()
            .Where(x => x.UsedBikeId == usedBikeId && !x.IsCancelled)
            .SumAsync(x => (decimal?)x.Amount) ?? 0m;

    public async Task AddCostAsync
    (
        long usedBikeId,
        AddUsedBikeCostDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        await OwnBikeAsync(await BikeInStockAsync(usedBikeId), branchId);

        await AddCoreAsync(usedBikeId, dto, userId, userName);

        await transaction.CommitAsync();
    }

    public async Task RemoveCostAsync
    (
        long usedBikeCostId,
        long userId,
        string userName,
        long branchId
    )
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        await OwnCostAsync(usedBikeCostId, branchId);

        await RemoveCoreAsync(usedBikeCostId, "Make-ready cost removed (wrong entry)", userId, userName);

        await transaction.CommitAsync();
    }

    // An entry changed (owner 2026-11-27 : a cost can be corrected
    // until the bike is sold) : its journal is reversed and the
    // corrected entry is posted in its place, in one go
    public async Task UpdateCostAsync
    (
        long usedBikeCostId,
        AddUsedBikeCostDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new AddUsedBikeCostDto();

        await using var transaction = await _context.Database.BeginTransactionAsync();

        await OwnCostAsync(usedBikeCostId, branchId);

        UsedBikeCosts cost =
            await _context.Set<UsedBikeCosts>()
                .FirstOrDefaultAsync(x => x.UsedBikeCostId == usedBikeCostId && !x.IsCancelled)
            ?? throw new KeyNotFoundException("The make-ready cost was not found.");

        // The figures as they are : nothing posted; only the short
        // note of the line is kept (it is not in the journal)
        if (Math.Round(dto.Amount, 0, MidpointRounding.AwayFromZero) == cost.Amount
            && Capital(dto.Note, 300) == cost.Note)
        {
            string remarks = Capital(dto.Remarks, 200);

            if (remarks != cost.Remarks)
            {
                await BikeInStockAsync(cost.UsedBikeId);

                cost.Remarks = remarks;

                await _context.SaveChangesAsync();

                await transaction.CommitAsync();
            }

            return;
        }

        await RemoveCoreAsync(usedBikeCostId, "Make-ready cost changed", userId, userName);

        await AddCoreAsync(cost.UsedBikeId, dto, userId, userName);

        await transaction.CommitAsync();
    }

    private async Task AddCoreAsync
    (
        long usedBikeId,
        AddUsedBikeCostDto dto,
        long userId,
        string userName
    )
    {
        dto ??= new AddUsedBikeCostDto();

        decimal amount = Math.Round(dto.Amount, 0, MidpointRounding.AwayFromZero);

        string note = Capital(dto.Note, 300);

        if (amount <= 0m)
        {
            throw new InvalidOperationException("Type the amount of the make-ready cost.");
        }

        if (note.Length < 3)
        {
            throw new InvalidOperationException("Write what the make-ready cost was spent on.");
        }

        // The other side : what the company owes for the work (the
        // columns PaidFromLedger* of the entry keep this ledger)
        string payable = PostingLedgerCodes.Get(_context, PostingPurposes.UsedBikeMakeReady);

        VoucherLedgerDto account =
            (await _ledgers.GetByCodesAsync(new[] { payable })).Values
                .FirstOrDefault(x => string.Equals(x.LedgerCode, payable, StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("The ledger of Used Bike Make-Ready Payable on Posting Setup was not found.");

        string stockLedger = PostingLedgerCodes.Get(_context, PostingPurposes.UsedBikesStock);

        UsedBikesEntity bike = await BikeInStockAsync(usedBikeId);

        DateOnly today = Today();

        DateTime now = DateTime.UtcNow;

        VoucherNumberDto number = await _numbers.NextAsync(CostPrefix, bike.BranchId, today);

        UsedBikeCosts cost =
            new()
            {
                UsedBikeId = bike.UsedBikeId,
                CostNo = number.VoucherNo,
                CostDate = today,
                Source = SourceManual,
                SourceNo = string.Empty,
                Amount = amount,
                Note = note,
                Remarks = Capital(dto.Remarks, 200),
                PaidFromLedgerCode = account.LedgerCode,
                PaidFromLedgerName = OneLine(account.LedgerName, 200),
                CreatedBy = userId,
                CreatedByName = OneLine(string.IsNullOrWhiteSpace(userName) ? "System" : userName, 150),
                CreatedDate = now
            };

        _context.Set<UsedBikeCosts>().Add(cost);

        await _context.SaveChangesAsync();

        string narration = OneLine($"Make-ready cost of used bike {bike.ChassisNo} ({bike.ProductName}) : {note}", 500);

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = CostPrefix,
                VoucherId = cost.UsedBikeCostId,
                VoucherNo = cost.CostNo,
                VoucherDate = today,
                BranchId = bike.BranchId,
                ReferenceNo = OneLine(bike.ChassisNo, 50),
                Narration = narration,
                Lines =
                    new List<VoucherPostingLine>
                    {
                        new() { GroupNo = 1, LedgerCode = stockLedger, Debit = amount, Credit = 0m, Narration = narration },
                        new() { GroupNo = 1, LedgerCode = account.LedgerCode, Debit = 0m, Credit = amount, Narration = narration }
                    }
            },
            userId);

        bike.MakeReadyCost = await CostTotalAsync(bike.UsedBikeId);
        bike.MakeReadyNote = note;
        bike.ModifiedBy = userId;
        bike.ModifiedDate = now;

        AddHistory(
            bike,
            "Make-ready Cost Added",
            $"Chassis {bike.ChassisNo} : {cost.CostNo}, Tk {Taka(amount)} for {note}, payable on {account.LedgerName}. Make-ready cost now Tk {Taka(bike.MakeReadyCost)}, total cost Tk {Taka(bike.AcquiredValue + bike.MakeReadyCost)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }

    private async Task RemoveCoreAsync
    (
        long usedBikeCostId,
        string why,
        long userId,
        string userName
    )
    {
        UsedBikeCosts cost =
            await _context.Set<UsedBikeCosts>()
                .FirstOrDefaultAsync(x => x.UsedBikeCostId == usedBikeCostId && !x.IsCancelled)
            ?? throw new KeyNotFoundException("The make-ready cost was not found.");

        if (cost.Source != SourceManual)
        {
            throw new InvalidOperationException($"{cost.CostNo} came from {cost.Source} {cost.SourceNo} : it is corrected there.");
        }

        UsedBikesEntity bike = await BikeInStockAsync(cost.UsedBikeId);

        DateTime now = DateTime.UtcNow;

        await _posting.ReverseAsync(cost.CostNo, Today(), why, userId);

        cost.IsCancelled = true;
        cost.CancelledBy = userId;
        cost.CancelledDate = now;

        await _context.SaveChangesAsync();

        bike.MakeReadyCost = await CostTotalAsync(bike.UsedBikeId);
        bike.ModifiedBy = userId;
        bike.ModifiedDate = now;

        AddHistory(
            bike,
            "Make-ready Cost Removed",
            $"Chassis {bike.ChassisNo} : {cost.CostNo}, Tk {Taka(cost.Amount)} ({cost.Note}) removed; its journal is reversed. Make-ready cost now Tk {Taka(bike.MakeReadyCost)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }
}
