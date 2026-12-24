//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Service Cafe > Token Serve (hand-written, owner 2026-12-19, built
// 2026-12-22; NEVER run Code Sync; tables made by
// ServiceCafe_TokenServe.sql)
//
//   - the token : the Welcome Drink token of a job card ("W-017"),
//     of today, of this service center, served once
//   - the drink : one active item ticked Welcome Drink on Cafe
//     Items, quantity 1, free
//   - a stock item goes out oldest batch first (FIFO), at batch
//     cost :  Dr Welcome Drink Expense / Cr its Inventory ledger
//     (voucher TSCF). An item made at the counter : no journal.
//   - a wrong serve is cancelled : journal reversed, stock back,
//     the token waits again
//===============================================================

public class CafeTokenServeRepository
    : ICafeTokenServeRepository
{
    private const string Entity = "Token Serve";

    public const string PurposeExpense = "WELCOME-DRINK-EXPENSE";

    private const string Waiting = "Waiting";

    private const string Expired = "Expired";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    public CafeTokenServeRepository(AppDbContext context, IVoucherNumberService numbers, IVoucherPostingService posting)
    {
        _context = context;
        _numbers = numbers;
        _posting = posting;
    }

    private DbSet<CafeTokenServes> Serves => _context.Set<CafeTokenServes>();

    private DbSet<CafeTokenServeBatches> Taken => _context.Set<CafeTokenServeBatches>();

    private DbSet<CafeStockBatches> Batches => _context.Set<CafeStockBatches>();

    private DbSet<JobCards> Cards => _context.Set<JobCards>();

    // Business date : Bangladesh time
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Day(DateOnly date) =>
        date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateOnly? ParseDay(string? text) =>
        DateOnly.TryParseExact((text ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date)
            ? date
            : null;

    private async Task<(string Name, string Block)> CenterAsync(long branchId)
    {
        WsLookupDto? center = (await Ws.BranchesAsync(_context)).FirstOrDefault(x => x.Id == branchId);

        return center == null
            ? (string.Empty, "Token Serve works in a service center. Choose a service center as the working branch.")
            : (center.Name, string.Empty);
    }

    private static CafeTokenRowDto ToRow(JobCards card, CafeTokenServes? serve, DateOnly today) =>
        new CafeTokenRowDto
        {
            JobCardId = card.JobCardId,
            TokenNo = card.WelcomeTokenNo,
            JobCardNo = card.JobCardNo,
            JobDate = Day(card.JobDate),
            CustomerName = card.CustomerName,
            Mobile = card.Mobile,
            RegistrationNo = card.RegistrationNo,
            ModelName = card.ModelName,
            Status = serve != null ? CafeTokenServeStatuses.Served : card.JobDate == today ? Waiting : Expired,
            ServePublicId = serve?.PublicId,
            ServeNo = serve?.ServeNo ?? string.Empty,
            ItemName = serve?.ItemName ?? string.Empty,
            CostAmount = serve?.CostAmount ?? 0m
        };

    //===========================================================
    // Read : the tokens of the job cards of the date range
    //===========================================================

    public async Task<CafeTokenListDto> GetListAsync(long branchId, string? from, string? to, string? search)
    {
        (string name, string block) = await CenterAsync(branchId);

        DateOnly today = Today();

        string find = (search ?? string.Empty).Trim().ToLower();

        IQueryable<JobCards> query =
            Cards.AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsDeleted && x.WelcomeTokenNo != "" && x.Status != JobCardStageRules.Cancelled);

        if (find.Length > 0)
        {
            // a search looks at every date
            query =
                query.Where(x =>
                    x.WelcomeTokenNo.ToLower().Contains(find)
                    || x.JobCardNo.ToLower().Contains(find)
                    || x.CustomerName.ToLower().Contains(find)
                    || x.Mobile.Contains(find)
                    || x.RegistrationNo.ToLower().Contains(find));
        }
        else
        {
            DateOnly first = ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

            DateOnly last = ParseDay(to) ?? first.AddMonths(1).AddDays(-1);

            query = query.Where(x => x.JobDate >= first && x.JobDate <= last);
        }

        List<JobCards> cards =
            await query.OrderByDescending(x => x.JobDate).ThenByDescending(x => x.TokenSerial).Take(2000).ToListAsync();

        List<long> ids = cards.Select(x => x.JobCardId).ToList();

        Dictionary<long, CafeTokenServes> serves =
            (await Serves.AsNoTracking()
                .Where(x => ids.Contains(x.JobCardId) && x.Status == CafeTokenServeStatuses.Served)
                .ToListAsync())
            .GroupBy(x => x.JobCardId)
            .ToDictionary(g => g.Key, g => g.First());

        Dictionary<long, decimal> stock =
            (await Batches.AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsCancelled && x.QuantityIn > x.QuantityOut)
                .GroupBy(x => x.CafeItemId)
                .Select(g => new { g.Key, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Quantity);

        List<CafeTokenDrinkDto> drinks =
            (await _context.Set<CafeItems>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.IsWelcomeDrink)
                .OrderBy(x => x.Name)
                .ToListAsync())
            .Select(x => new CafeTokenDrinkDto
            {
                CafeItemId = x.CafeItemId,
                Code = x.Code,
                Name = x.Name,
                UnitName = x.UnitName,
                IsStockItem = x.IsStockItem,
                StockQuantity = stock.GetValueOrDefault(x.CafeItemId)
            })
            .ToList();

        return new CafeTokenListDto
        {
            BranchId = branchId,
            BranchName = name,
            Block = block,
            Today = Day(today),
            Rows = cards.Select(x => ToRow(x, serves.GetValueOrDefault(x.JobCardId), today)).ToList(),
            Drinks = drinks
        };
    }

    //===========================================================
    // Serve : one drink, once
    //===========================================================

    public async Task<CafeTokenRowDto> ServeAsync(CafeTokenServeDto dto, long userId, long branchId)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        DateOnly today = Today();

        JobCards card =
            await Cards.AsNoTracking().FirstOrDefaultAsync(x => x.JobCardId == dto.JobCardId && !x.IsDeleted)
            ?? throw new InvalidOperationException("The job card of the token was not found. Refresh the page.");

        string token = (card.WelcomeTokenNo ?? string.Empty).Trim();

        if (token.Length == 0)
        {
            throw new InvalidOperationException($"Job card {card.JobCardNo} has no Welcome Drink token.");
        }

        if (card.BranchId != branchId)
        {
            throw new InvalidOperationException($"Token {token} belongs to another service center.");
        }

        if (card.Status == JobCardStageRules.Cancelled)
        {
            throw new InvalidOperationException($"Job card {card.JobCardNo} is cancelled : its token is not served.");
        }

        if (card.JobDate != today)
        {
            throw new InvalidOperationException($"Token {token} is of {card.JobDate:dd-MM-yyyy} : only a token of today is served.");
        }

        CafeItems item =
            await _context.Set<CafeItems>().AsNoTracking().FirstOrDefaultAsync(x => x.CafeItemId == dto.CafeItemId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Pick the drink.");

        string label = $"{item.Code} {item.Name}";

        if (!item.IsActive || !item.IsWelcomeDrink)
        {
            throw new InvalidOperationException($"{label} is not a Welcome Drink (Cafe Items).");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        if (await Serves.AnyAsync(x => x.JobCardId == card.JobCardId && x.Status == CafeTokenServeStatuses.Served))
        {
            throw new InvalidOperationException($"Token {token} is served already.");
        }

        // the financial year of the date must be open
        await _numbers.ResolvePeriodAsync(branchId, today);

        CafeTokenServes serve =
            new CafeTokenServes
            {
                ServeNo = (await _numbers.NextAsync(VoucherTypes.CafeTokenServe, branchId, today)).VoucherNo,
                ServeDate = today,
                BranchId = branchId,
                JobCardId = card.JobCardId,
                JobCardNo = card.JobCardNo,
                TokenNo = token,
                CustomerName = card.CustomerName.Length <= 200 ? card.CustomerName : card.CustomerName[..200],
                RegistrationNo = card.RegistrationNo,
                CafeItemId = item.CafeItemId,
                ItemCode = item.Code,
                ItemName = item.Name,
                UnitName = item.UnitName,
                IsStockItem = item.IsStockItem,
                Status = CafeTokenServeStatuses.Served,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        Serves.Add(serve);

        await _context.SaveChangesAsync();

        //-------------------------------------------------------
        // The stock : one piece, oldest batch first
        //-------------------------------------------------------

        if (item.IsStockItem)
        {
            List<CafeStockBatches> open =
                await Batches
                    .Where(x => x.BranchId == branchId && x.CafeItemId == item.CafeItemId && !x.IsCancelled && x.QuantityIn > x.QuantityOut)
                    .OrderBy(x => x.ReceivedDate)
                    .ThenBy(x => x.CafeStockBatchId)
                    .ToListAsync();

            if (open.Sum(x => x.QuantityIn - x.QuantityOut) < 1m)
            {
                throw new InvalidOperationException($"{label} is out of stock. Pick another drink.");
            }

            decimal left = 1m;

            Dictionary<string, decimal> byLedger = new();

            decimal vatOut = 0m;

            foreach (CafeStockBatches batch in open)
            {
                if (left <= 0m)
                {
                    break;
                }

                decimal take = Math.Min(left, batch.QuantityIn - batch.QuantityOut);

                batch.QuantityOut += take;

                left -= take;

                decimal cost = Ws.Round(take * batch.UnitCost);

                string ledger = string.IsNullOrWhiteSpace(batch.InventoryLedgerCode) ? (item.InventoryLedgerCode ?? string.Empty).Trim() : batch.InventoryLedgerCode.Trim();

                byLedger[ledger] = byLedger.GetValueOrDefault(ledger) + cost;

                serve.CostAmount += cost;

                // owner 2026-12-23 : the input VAT of the stock given away
                // is no credit any more; it goes to the expense with the cost
                decimal vat = Ws.Round(take * batch.UnitVat);

                if (vat > 0m)
                {
                    string vatLedger = PostingLedgerCodes.Get(_context, PostingPurposes.VatServiceCafe);

                    byLedger[vatLedger] = byLedger.GetValueOrDefault(vatLedger) + vat;

                    serve.CostAmount += vat;

                    vatOut += vat;
                }

                Taken.Add(
                    new CafeTokenServeBatches
                    {
                        CafeTokenServeId = serve.CafeTokenServeId,
                        CafeStockBatchId = batch.CafeStockBatchId,
                        Quantity = take,
                        UnitCost = batch.UnitCost
                    });
            }

            //---------------------------------------------------
            // Dr Welcome Drink Expense / Cr Inventory
            //---------------------------------------------------

            if (serve.CostAmount > 0m)
            {
                // by code, never by name
                string expense = PostingLedgerCodes.Get(_context, PurposeExpense);

                string narration = $"Welcome drink {item.Name} for token {token} ({card.JobCardNo}, {card.CustomerName})";

                List<VoucherPostingLine> lines =
                    new()
                    {
                        new VoucherPostingLine { GroupNo = 1, LedgerCode = expense, Debit = serve.CostAmount, Narration = narration }
                    };

                string vatCode = vatOut > 0m ? PostingLedgerCodes.Get(_context, PostingPurposes.VatServiceCafe) : "-";

                foreach (KeyValuePair<string, decimal> part in byLedger.Where(x => x.Value > 0m))
                {
                    if (part.Key.Length == 0)
                    {
                        throw new InvalidOperationException($"{label} has no Inventory ledger. Update the item once.");
                    }

                    lines.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = part.Key, Credit = part.Value, Narration = part.Key == vatCode ? $"Input VAT of {item.Name} given by token" : $"{item.Name} out of stock" });
                }

                await _posting.PostAsync(
                    new VoucherPostingRequest
                    {
                        VoucherType = VoucherTypes.CafeTokenServe,
                        VoucherId = serve.CafeTokenServeId,
                        VoucherNo = serve.ServeNo,
                        VoucherDate = today,
                        BranchId = branchId,
                        PartyType = string.Empty,
                        PartyCode = string.Empty,
                        ReferenceNo = card.JobCardNo,
                        Narration = narration.Length <= 500 ? narration : narration[..500],
                        Lines = lines
                    },
                    userId);
            }
        }

        Ws.AddHistory(
            _context,
            Entity,
            serve.CafeTokenServeId,
            "Create",
            "Welcome Drink Served",
            $"{serve.ServeNo} : {item.Name} for token {token} of {card.JobCardNo} ({card.CustomerName}).",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return ToRow(card, serve, today);
    }

    //===========================================================
    // Cancel : a wrong serve
    //===========================================================

    public async Task CancelAsync(Guid publicId, long userId)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafeTokenServes serve =
            await Serves.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The serve was not found.");

        if (serve.Status != CafeTokenServeStatuses.Served)
        {
            throw new InvalidOperationException($"{serve.ServeNo} is cancelled already.");
        }

        DateOnly today = Today();

        if (await _posting.IsPostedAsync(serve.ServeNo))
        {
            await _posting.ReverseAsync(serve.ServeNo, today < serve.ServeDate ? serve.ServeDate : today, "Wrong serve", userId);
        }

        // the stock goes back into the batches it came from
        List<CafeTokenServeBatches> taken = await Taken.Where(x => x.CafeTokenServeId == serve.CafeTokenServeId).ToListAsync();

        List<long> batchIds = taken.Select(x => x.CafeStockBatchId).Distinct().ToList();

        Dictionary<long, CafeStockBatches> batches =
            (await Batches.Where(x => batchIds.Contains(x.CafeStockBatchId)).ToListAsync()).ToDictionary(x => x.CafeStockBatchId);

        foreach (CafeTokenServeBatches part in taken)
        {
            if (batches.TryGetValue(part.CafeStockBatchId, out CafeStockBatches? batch))
            {
                batch.QuantityOut = Math.Max(0m, batch.QuantityOut - part.Quantity);
            }
        }

        serve.Status = CafeTokenServeStatuses.Cancelled;
        serve.CancelledBy = userId;
        serve.CancelledDate = DateTime.UtcNow;

        Ws.AddHistory(
            _context,
            Entity,
            serve.CafeTokenServeId,
            "Cancel",
            "Welcome Drink Serve Cancelled",
            $"{serve.ServeNo} ({serve.ItemName}, token {serve.TokenNo} of {serve.JobCardNo}) cancelled : the stock is back, the token waits again.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
