//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ResaleExchangeShop.UsedBikes;
using AppCore.Application.ResaleExchangeShop.UsedBikeSales;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.Settings.ClientSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikes;

using UsedBikesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikes;

using UsedBikeSalesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikeSales;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikeSales;


//===============================================================
// Used Bike Sales Repository (hand-written page; owner 2026-11-26)
//
// One used bike per sale. Draft -> Posted. Whole taka, no VAT.
// Posting (number UBS, taken when the sale is posted) :
//   group 1 : Dr cash / bank (received now)
//             Dr the customer's receivable (the rest, his due)
//             Cr Used Bike Sales (the sale price)
//   group 2 : Dr Cost of Used Bikes Sold
//             Cr Used Bikes Stock (take-back value + make-ready)
// The bike becomes Sold. A posted sale is not undone here.
//===============================================================

public class UsedBikeSalesRepository
    : IUsedBikeSalesRepository
{
    private const string PartyCustomer = "Customer";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherLedgerRepository _ledgers;

    private readonly IVoucherPostingService _posting;

    public UsedBikeSalesRepository(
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

    private static decimal Whole(decimal value) =>
        Math.Round(value, 0, MidpointRounding.AwayFromZero);

    private static string OneLine(string? text, int length)
    {
        string clean = string.Join(" ", (text ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        return clean.Length > length ? clean.Substring(0, length) : clean;
    }

    private void AddHistory
    (
        UsedBikeSalesEntity sale,
        string type,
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
                EntityName = UsedBikeHistory.SaleEntity,
                EntityId = sale.UsedBikeSaleId,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = description,
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = DateTime.UtcNow
            });
    }

    private async Task<UsedBikeSalesEntity> SaleAsync(long usedBikeSaleId, string status, string what)
    {
        UsedBikeSalesEntity sale =
            await _context.Set<UsedBikeSalesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikeSaleId == usedBikeSaleId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The used bike sale was not found.");

        if (sale.Status != status)
        {
            throw new InvalidOperationException(
                status == UsedBikeSaleStatuses.Draft
                    ? $"This sale is already posted ({sale.SaleNo}) : it cannot be {what}."
                    : $"This sale is still a draft : it cannot be {what}.");
        }

        return sale;
    }

    public async Task<UsedBikeSalesPageDto> GetPageAsync()
    {
        List<UsedBikeSalesEntity> sales =
            await _context.Set<UsedBikeSalesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.SaleDate)
                .ThenByDescending(x => x.UsedBikeSaleId)
                .ToListAsync();

        List<UsedBikesEntity> bikes =
            await _context.Set<UsedBikesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == UsedBikeStatuses.InStock)
                .OrderBy(x => x.ChassisNo)
                .ToListAsync();

        Dictionary<long, decimal> costNow =
            bikes.ToDictionary(x => x.UsedBikeId, x => x.AcquiredValue + x.MakeReadyCost);

        var customers =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.CustomerName)
                .Select(x => new { x.CustomerId, x.CustomerName, x.Phone1, x.IsWalkIn })
                .ToListAsync();

        return new UsedBikeSalesPageDto
        {
            Today = Day(Today()),
            Accounts = await UsedBikesRepository.AccountsAsync(_ledgers),
            Customers =
                customers
                    .Select(
                        x =>
                            new UsedBikeSaleCustomerDto
                            {
                                CustomerId = x.CustomerId,
                                Label = string.IsNullOrWhiteSpace(x.Phone1) ? x.CustomerName : $"{x.CustomerName} - {x.Phone1}",
                                IsWalkIn = x.IsWalkIn
                            })
                    .ToList(),
            Bikes =
                bikes
                    .Select(
                        x =>
                            new UsedBikeSaleBikeDto
                            {
                                UsedBikeId = x.UsedBikeId,
                                Label = $"{x.ChassisNo} - {x.ProductName}",
                                ChassisNo = x.ChassisNo,
                                EngineNo = x.EngineNo,
                                ProductName = x.ProductName,
                                TotalCost = x.AcquiredValue + x.MakeReadyCost,
                                ResalePrice = x.ResalePrice
                            })
                    .ToList(),
            Sales =
                sales
                    .Select(
                        x =>
                            new UsedBikeSaleRowDto
                            {
                                UsedBikeSaleId = x.UsedBikeSaleId,
                                SaleNo = x.SaleNo,
                                SaleDate = Day(x.SaleDate),
                                UsedBikeId = x.UsedBikeId,
                                ChassisNo = x.ChassisNo,
                                EngineNo = x.EngineNo,
                                ProductName = x.ProductName,
                                CustomerId = x.CustomerId,
                                CustomerName = x.CustomerName,
                                CustomerPhone = x.CustomerPhone,
                                SalePrice = x.SalePrice,
                                CostAmount =
                                    x.Status == UsedBikeSaleStatuses.Posted
                                        ? x.CostAmount
                                        : costNow.GetValueOrDefault(x.UsedBikeId, 0m),
                                ReceivedAmount = x.ReceivedAmount,
                                ReceivedLedgerCode = x.ReceivedLedgerCode,
                                ReceivedLedgerName = x.ReceivedLedgerName,
                                DueAmount = x.DueAmount,
                                Note = x.Note,
                                TransferStatus = x.TransferStatus,
                                TransferDate = x.TransferDate.HasValue ? Day(x.TransferDate.Value) : string.Empty,
                                Status = x.Status
                            })
                    .ToList()
        };
    }

    // Checks what was typed and fills the draft
    private async Task FillAsync(UsedBikeSalesEntity sale, SaveUsedBikeSaleDto dto)
    {
        if (!DateOnly.TryParseExact(
                (dto.SaleDate ?? string.Empty).Trim(),
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateOnly date))
        {
            throw new InvalidOperationException("Choose the sale date.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The sale date cannot be after today.");
        }

        UsedBikesEntity bike =
            await _context.Set<UsedBikesEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UsedBikeId == dto.UsedBikeId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Choose the used bike.");

        if (bike.Status != UsedBikeStatuses.InStock)
        {
            throw new InvalidOperationException($"Chassis {bike.ChassisNo} is not in the Used Bikes stock any more.");
        }

        if (date < bike.SourceDate)
        {
            throw new InvalidOperationException(
                $"The sale date cannot be before the bike came into the Used Bikes stock ({bike.SourceDate:dd-MMM-yyyy}).");
        }

        bool inAnotherDraft =
            await _context.Set<UsedBikeSalesEntity>()
                .AnyAsync(
                    x =>
                        !x.IsDeleted
                        && x.UsedBikeId == bike.UsedBikeId
                        && x.UsedBikeSaleId != sale.UsedBikeSaleId);

        if (inAnotherDraft)
        {
            throw new InvalidOperationException($"Chassis {bike.ChassisNo} is already on another used bike sale.");
        }

        var customer =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == dto.CustomerId && !x.IsDeleted && x.IsActive)
                .Select(x => new { x.CustomerId, x.CustomerCode, x.CustomerName, x.Phone1, x.ReceivableLedgerCode, x.IsWalkIn })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("Choose the customer.");

        decimal price = Whole(dto.SalePrice);

        decimal received = Whole(dto.ReceivedAmount);

        if (price <= 0m)
        {
            throw new InvalidOperationException("Type the sale price.");
        }

        if (received < 0m)
        {
            throw new InvalidOperationException("The amount received cannot be negative.");
        }

        if (received > price)
        {
            throw new InvalidOperationException(
                $"The amount received (Tk {Taka(received)}) cannot be more than the sale price (Tk {Taka(price)}).");
        }

        decimal due = price - received;

        if (due > 0m && customer.IsWalkIn)
        {
            throw new InvalidOperationException(
                "A walk-in customer pays in full. Choose a customer with a profile to keep a due.");
        }

        string ledgerCode = (dto.ReceivedLedgerCode ?? string.Empty).Trim();

        string ledgerName = string.Empty;

        if (received > 0m)
        {
            if (ledgerCode.Length == 0)
            {
                throw new InvalidOperationException("Choose the cash / bank account the money was received in.");
            }

            VoucherLedgerDto account =
                (await _ledgers.GetByCodesAsync(new[] { ledgerCode })).Values
                    .FirstOrDefault(x => string.Equals(x.LedgerCode, ledgerCode, StringComparison.OrdinalIgnoreCase) && x.IsMoneyLedger && x.IsActive)
                ?? throw new InvalidOperationException("The account the money was received in is not an active cash / bank account.");

            ledgerCode = account.LedgerCode;
            ledgerName = OneLine(account.LedgerName, 200);
        }
        else
        {
            ledgerCode = string.Empty;
        }

        sale.SaleDate = date;
        sale.BranchId = bike.BranchId;
        sale.UsedBikeId = bike.UsedBikeId;
        sale.ChassisNo = bike.ChassisNo;
        sale.EngineNo = bike.EngineNo;
        sale.ProductName = OneLine(bike.ProductName, 250);
        sale.CustomerId = customer.CustomerId;
        sale.CustomerCode = customer.CustomerCode ?? string.Empty;
        sale.CustomerName = OneLine(customer.CustomerName, 200);
        sale.CustomerPhone = OneLine(customer.Phone1, 30);
        sale.ReceivableLedgerCode = (customer.ReceivableLedgerCode ?? string.Empty).Trim();
        sale.SalePrice = price;
        sale.ReceivedAmount = received;
        sale.ReceivedLedgerCode = ledgerCode;
        sale.ReceivedLedgerName = ledgerName;
        sale.DueAmount = due;
        sale.Note = OneLine(dto.Note, 300);
    }

    public async Task<long> CreateAsync
    (
        SaveUsedBikeSaleDto dto,
        long userId,
        string userName
    )
    {
        dto ??= new SaveUsedBikeSaleDto();

        UsedBikeSalesEntity sale =
            new()
            {
                Status = UsedBikeSaleStatuses.Draft,
                TransferStatus = UsedBikeSaleStatuses.TransferPending,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        await FillAsync(sale, dto);

        _context.Set<UsedBikeSalesEntity>().Add(sale);

        await _context.SaveChangesAsync();

        AddHistory(
            sale,
            "Create",
            "Used Bike Sale Created",
            $"Draft : chassis {sale.ChassisNo} to {sale.CustomerName}, price Tk {Taka(sale.SalePrice)}, received Tk {Taka(sale.ReceivedAmount)}, due Tk {Taka(sale.DueAmount)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        return sale.UsedBikeSaleId;
    }

    public async Task UpdateAsync
    (
        long usedBikeSaleId,
        SaveUsedBikeSaleDto dto,
        long userId,
        string userName
    )
    {
        dto ??= new SaveUsedBikeSaleDto();

        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Draft, "changed");

        await FillAsync(sale, dto);

        sale.ModifiedBy = userId;
        sale.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            sale,
            "Update",
            "Used Bike Sale Changed",
            $"Draft : chassis {sale.ChassisNo} to {sale.CustomerName}, price Tk {Taka(sale.SalePrice)}, received Tk {Taka(sale.ReceivedAmount)}, due Tk {Taka(sale.DueAmount)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }

    public async Task DeleteAsync
    (
        long usedBikeSaleId,
        long userId,
        string userName
    )
    {
        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Draft, "deleted");

        sale.IsDeleted = true;
        sale.ModifiedBy = userId;
        sale.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            sale,
            "Delete",
            "Used Bike Sale Deleted",
            $"Draft of chassis {sale.ChassisNo} to {sale.CustomerName} deleted.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }

    public async Task PostAsync
    (
        long usedBikeSaleId,
        long userId,
        string userName
    )
    {
        // The ledgers first : a clear Posting Setup message
        string salesLedger = PostingLedgerCodes.Get(_context, "USED-BIKE-SALES");

        string costLedger = PostingLedgerCodes.Get(_context, "USED-BIKE-COST-OF-SALES");

        string stockLedger = PostingLedgerCodes.Get(_context, PostingPurposes.UsedBikesStock);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Draft, "posted again");

        UsedBikesEntity bike =
            await _context.Set<UsedBikesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikeId == sale.UsedBikeId && !x.IsDeleted)
            ?? throw new InvalidOperationException("The used bike of this sale was not found.");

        if (bike.Status != UsedBikeStatuses.InStock)
        {
            throw new InvalidOperationException($"Chassis {bike.ChassisNo} is not in the Used Bikes stock any more.");
        }

        if (sale.SalePrice <= 0m)
        {
            throw new InvalidOperationException("The sale has no price.");
        }

        if (sale.ReceivedAmount > 0m && string.IsNullOrWhiteSpace(sale.ReceivedLedgerCode))
        {
            throw new InvalidOperationException("Choose the cash / bank account the money was received in.");
        }

        // The customer's receivable ledger as it is now
        if (sale.DueAmount > 0m)
        {
            sale.ReceivableLedgerCode =
                ((await _context.Set<CustomerProfiles>()
                    .AsNoTracking()
                    .Where(x => x.CustomerId == sale.CustomerId)
                    .Select(x => x.ReceivableLedgerCode)
                    .FirstOrDefaultAsync()) ?? string.Empty).Trim();

            if (sale.ReceivableLedgerCode.Length == 0)
            {
                throw new InvalidOperationException(
                    $"{sale.CustomerName} has no receivable ledger : set it on the customer profile, or receive the full price.");
            }
        }

        DateTime now = DateTime.UtcNow;

        decimal cost = bike.AcquiredValue + bike.MakeReadyCost;

        VoucherNumberDto number = await _numbers.NextAsync(VoucherTypes.UsedBikeSale, sale.BranchId, sale.SaleDate);

        string narration = OneLine($"Used bike sale : chassis {sale.ChassisNo} ({sale.ProductName}) to {sale.CustomerName}", 500);

        List<VoucherPostingLine> lines = new();

        if (sale.ReceivedAmount > 0m)
        {
            lines.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = sale.ReceivedLedgerCode, Debit = sale.ReceivedAmount, Narration = narration });
        }

        if (sale.DueAmount > 0m)
        {
            lines.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = sale.ReceivableLedgerCode,
                    Debit = sale.DueAmount,
                    Narration = narration,
                    PartyType = PartyCustomer,
                    PartyCode = sale.CustomerCode
                });
        }

        lines.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = salesLedger, Credit = sale.SalePrice, Narration = narration });

        if (cost > 0m)
        {
            string costNarration = OneLine($"Cost of used bike sold : chassis {sale.ChassisNo} ({sale.ProductName})", 500);

            lines.Add(new VoucherPostingLine { GroupNo = 2, LedgerCode = costLedger, Debit = cost, Narration = costNarration });
            lines.Add(new VoucherPostingLine { GroupNo = 2, LedgerCode = stockLedger, Credit = cost, Narration = costNarration });
        }

        sale.SaleNo = number.VoucherNo;
        sale.CostAmount = cost;
        sale.Status = UsedBikeSaleStatuses.Posted;
        sale.PostedBy = userId;
        sale.PostedDate = now;
        sale.ModifiedBy = userId;
        sale.ModifiedDate = now;

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.UsedBikeSale,
                VoucherId = sale.UsedBikeSaleId,
                VoucherNo = sale.SaleNo,
                VoucherDate = sale.SaleDate,
                BranchId = sale.BranchId,
                PartyType = PartyCustomer,
                PartyCode = sale.CustomerCode,
                ReferenceNo = OneLine(sale.ChassisNo, 50),
                Narration = narration,
                Lines = lines
            },
            userId);

        bike.Status = UsedBikeStatuses.Sold;
        bike.ModifiedBy = userId;
        bike.ModifiedDate = now;

        AddHistory(
            sale,
            "Post",
            "Used Bike Sale Posted",
            $"{sale.SaleNo} : chassis {sale.ChassisNo} to {sale.CustomerName}, price Tk {Taka(sale.SalePrice)}, received Tk {Taka(sale.ReceivedAmount)}{(sale.ReceivedAmount > 0m ? " in " + sale.ReceivedLedgerName : string.Empty)}, due Tk {Taka(sale.DueAmount)}; cost Tk {Taka(cost)}, {(sale.SalePrice >= cost ? "gain" : "loss")} Tk {Taka(Math.Abs(sale.SalePrice - cost))}.",
            userId,
            userName);

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = UsedBikeHistory.Module,
                EntityName = UsedBikeHistory.Entity,
                EntityId = bike.UsedBikeId,
                ActivityType = "Update",
                ActivityTitle = "Sold",
                ActivityDescription = $"Chassis {bike.ChassisNo} sold to {sale.CustomerName} on {sale.SaleNo} for Tk {Taka(sale.SalePrice)} (cost Tk {Taka(cost)}).",
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = now
            });

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task TransferDoneAsync
    (
        long usedBikeSaleId,
        long userId,
        string userName
    )
    {
        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Posted, "marked as transferred");

        if (sale.TransferStatus == UsedBikeSaleStatuses.TransferDone)
        {
            return;
        }

        sale.TransferStatus = UsedBikeSaleStatuses.TransferDone;
        sale.TransferDate = Today();
        sale.ModifiedBy = userId;
        sale.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            sale,
            "Update",
            "Ownership Transfer Done",
            $"{sale.SaleNo} : the ownership of chassis {sale.ChassisNo} is transferred to {sale.CustomerName}.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }
}
