//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.ClientSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Service Cafe > Purchase Return - Cafe (hand-written, owner
// 2026-12-22 : "we need here purchase return also"; NEVER run Code
// Sync; tables made by ServiceCafe_PurchaseReturns.sql)
//
//   - one return is against ONE posted Purchase - Cafe
//   - only what is still in stock from that purchase can go back
//     (its batches : SourceType "Purchase", SourceId the purchase)
//   - at the cost of that purchase; no cash : it only reduces what
//     is owed to the supplier
//   - posted at once (no draft); a wrong one is cancelled with a
//     reason : journal reversed, stock back
//
// Journal (PRCF), debit first, one : many :
//   Dr the supplier (payable) / Cr the Inventory ledgers
//===============================================================

public class CafePurchaseReturnRepository
    : ICafePurchaseReturnRepository
{
    private const string Entity = "Purchase Return - Cafe";

    private const string PartySupplier = "Supplier";

    private const string SourcePurchase = "Purchase";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    public CafePurchaseReturnRepository(AppDbContext context, IVoucherNumberService numbers, IVoucherPostingService posting)
    {
        _context = context;
        _numbers = numbers;
        _posting = posting;
    }

    private DbSet<CafePurchaseReturns> Returns => _context.Set<CafePurchaseReturns>();

    private DbSet<CafePurchaseReturnLines> Lines => _context.Set<CafePurchaseReturnLines>();

    private DbSet<CafePurchaseReturnBatches> Taken => _context.Set<CafePurchaseReturnBatches>();

    private DbSet<CafeStockBatches> Batches => _context.Set<CafeStockBatches>();

    //===========================================================
    // Helpers
    //===========================================================

    // Business date : Bangladesh time
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Day(DateOnly date) =>
        date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateOnly? ParseDay(string? text) =>
        DateOnly.TryParseExact((text ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date)
            ? date
            : null;

    private static string Taka(decimal value) =>
        value.ToString("#,0.##", CultureInfo.InvariantCulture);

    private async Task<(string Name, string Block)> CenterAsync(long branchId)
    {
        WsLookupDto? center = (await Ws.BranchesAsync(_context)).FirstOrDefault(x => x.Id == branchId);

        return center == null
            ? (string.Empty, "Purchase Return - Cafe works in a service center. Choose a service center as the working branch.")
            : (center.Name, string.Empty);
    }

    private static CafePurchaseReturnDto ToDto(CafePurchaseReturns x, string branchName, List<CafePurchaseReturnLines>? lines, int lineCount) =>
        new CafePurchaseReturnDto
        {
            CafePurchaseReturnId = x.CafePurchaseReturnId,
            PublicId = x.PublicId,
            ReturnNo = x.ReturnNo,
            ReturnDate = Day(x.ReturnDate),
            BranchId = x.BranchId,
            BranchName = branchName,
            CafePurchaseId = x.CafePurchaseId,
            PurchaseNo = x.PurchaseNo,
            SupplierCode = x.SupplierCode,
            SupplierName = x.SupplierName,
            TotalAmount = x.TotalAmount,
            Remarks = x.Remarks,
            Status = x.Status,
            CancelReason = x.CancelReason,
            LineCount = lineCount,
            Lines =
                (lines ?? new List<CafePurchaseReturnLines>())
                    .OrderBy(l => l.LineNo)
                    .Select(l => new CafePurchaseReturnLineDto
                    {
                        CafeItemId = l.CafeItemId,
                        ItemCode = l.ItemCode,
                        ItemName = l.ItemName,
                        UnitName = l.UnitName,
                        Quantity = l.Quantity,
                        UnitCost = l.UnitCost,
                        Amount = l.Amount
                    })
                    .ToList()
        };

    //===========================================================
    // Read
    //===========================================================

    public async Task<List<CafePurchaseReturnDto>> GetListAsync(long branchId, string? from, string? to, string? search)
    {
        string find = (search ?? string.Empty).Trim().ToLower();

        IQueryable<CafePurchaseReturns> query = Returns.AsNoTracking().Where(x => x.BranchId == branchId);

        if (find.Length > 0)
        {
            // a search looks at every date
            query =
                query.Where(x =>
                    x.ReturnNo.ToLower().Contains(find)
                    || x.PurchaseNo.ToLower().Contains(find)
                    || x.SupplierName.ToLower().Contains(find)
                    || x.SupplierCode.ToLower().Contains(find));
        }
        else
        {
            DateOnly today = Today();

            DateOnly first = ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

            DateOnly last = ParseDay(to) ?? first.AddMonths(1).AddDays(-1);

            query = query.Where(x => x.ReturnDate >= first && x.ReturnDate <= last);
        }

        List<CafePurchaseReturns> rows =
            await query.OrderByDescending(x => x.ReturnDate).ThenByDescending(x => x.CafePurchaseReturnId).Take(2000).ToListAsync();

        List<long> ids = rows.Select(x => x.CafePurchaseReturnId).ToList();

        Dictionary<long, int> counts =
            (await Lines.AsNoTracking()
                .Where(x => ids.Contains(x.CafePurchaseReturnId))
                .GroupBy(x => x.CafePurchaseReturnId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Count);

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return rows
            .Select(x => ToDto(x, names.GetValueOrDefault(x.BranchId) ?? string.Empty, null, counts.GetValueOrDefault(x.CafePurchaseReturnId)))
            .ToList();
    }

    // The posted purchases of the service center that still hold
    // stock, each with its items
    public async Task<CafePurchaseReturnSetupDto> GetSetupAsync(long branchId)
    {
        (string name, string block) = await CenterAsync(branchId);

        List<CafeStockBatches> batches =
            await Batches.AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsCancelled && x.SourceType == SourcePurchase)
                .ToListAsync();

        // only the purchases with something left
        HashSet<long> open =
            batches.Where(x => x.QuantityIn > x.QuantityOut).Select(x => x.SourceId).ToHashSet();

        batches = batches.Where(x => open.Contains(x.SourceId)).ToList();

        List<long> purchaseIds = open.ToList();

        List<CafePurchases> purchases =
            await _context.Set<CafePurchases>().AsNoTracking()
                .Where(x => purchaseIds.Contains(x.CafePurchaseId) && x.Status == CafePurchaseStatuses.Posted && !x.IsDeleted)
                .OrderByDescending(x => x.PurchaseDate)
                .ThenByDescending(x => x.CafePurchaseId)
                .Take(500)
                .ToListAsync();

        List<long> batchIds = batches.Select(x => x.CafeStockBatchId).ToList();

        // what went back already : this page ...
        var byReturn =
            await (from taken in Taken.AsNoTracking()
                   join header in Returns.AsNoTracking() on taken.CafePurchaseReturnId equals header.CafePurchaseReturnId
                   where batchIds.Contains(taken.CafeStockBatchId) && header.Status == CafePurchaseReturnStatuses.Posted
                   select new { taken.CafeStockBatchId, taken.Quantity })
                .ToListAsync();

        // ... and the Return box of Day End - Cafe
        var byDayEnd =
            await (from taken in _context.Set<CafeDayEndBatches>().AsNoTracking()
                   join header in _context.Set<CafeDayEnds>().AsNoTracking() on taken.CafeDayEndId equals header.CafeDayEndId
                   where batchIds.Contains(taken.CafeStockBatchId)
                         && taken.Kind == CafeDayEndKinds.Return
                         && header.Status == CafeDayEndStatuses.Posted
                   select new { taken.CafeStockBatchId, taken.Quantity })
                .ToListAsync();

        Dictionary<long, decimal> returned =
            byReturn.Concat(byDayEnd)
                .GroupBy(x => x.CafeStockBatchId)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));

        List<long> itemIds = batches.Select(x => x.CafeItemId).Distinct().ToList();

        Dictionary<long, CafeItems> items =
            (await _context.Set<CafeItems>().AsNoTracking().Where(x => itemIds.Contains(x.CafeItemId)).ToListAsync())
            .ToDictionary(x => x.CafeItemId);

        ILookup<long, CafeStockBatches> byPurchase = batches.ToLookup(x => x.SourceId);

        return new CafePurchaseReturnSetupDto
        {
            BranchId = branchId,
            BranchName = name,
            Block = block,
            Today = Day(Today()),
            Purchases =
                purchases
                    .Select(p => new CafePurchaseReturnSourceDto
                    {
                        CafePurchaseId = p.CafePurchaseId,
                        PurchaseNo = p.PurchaseNo,
                        PurchaseDate = Day(p.PurchaseDate),
                        SupplierCode = p.SupplierCode,
                        SupplierName = p.SupplierName,
                        SupplierInvoiceNo = p.SupplierInvoiceNo,
                        Items =
                            byPurchase[p.CafePurchaseId]
                                .GroupBy(b => b.CafeItemId)
                                .Select(g =>
                                {
                                    items.TryGetValue(g.Key, out CafeItems? item);

                                    decimal purchased = g.Sum(b => b.QuantityIn);

                                    return new CafePurchaseReturnItemDto
                                    {
                                        CafeItemId = g.Key,
                                        Code = item?.Code ?? string.Empty,
                                        Name = item?.Name ?? string.Empty,
                                        UnitName = item?.UnitName ?? string.Empty,
                                        PurchasedQuantity = purchased,
                                        ReturnedQuantity = g.Sum(b => returned.GetValueOrDefault(b.CafeStockBatchId)),
                                        StockQuantity = g.Sum(b => b.QuantityIn - b.QuantityOut),
                                        UnitCost = purchased > 0m ? Ws.Round(g.Sum(b => b.QuantityIn * (b.UnitCost + b.UnitVat)) / purchased) : 0m
                                    };
                                })
                                .OrderBy(i => i.Name)
                                .ToList()
                    })
                    .ToList()
        };
    }

    public async Task<string> PeekNoAsync(long branchId)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            return string.Empty;
        }

        return (await _numbers.PeekAsync(VoucherTypes.PurchaseReturnCafe, branchId, Today())).VoucherNo;
    }

    public async Task<CafePurchaseReturnDto> GetAsync(Guid publicId)
    {
        CafePurchaseReturns header =
            await Returns.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The purchase return was not found.");

        List<CafePurchaseReturnLines> lines =
            await Lines.AsNoTracking().Where(x => x.CafePurchaseReturnId == header.CafePurchaseReturnId).ToListAsync();

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return ToDto(header, names.GetValueOrDefault(header.BranchId) ?? string.Empty, lines, lines.Count);
    }

    //===========================================================
    // Save : posts at once
    //===========================================================

    public async Task<CafePurchaseReturnDto> SaveAsync(CafePurchaseReturnDto dto, long userId, long branchId)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        DateOnly date = Today();

        CafePurchases purchase =
            await _context.Set<CafePurchases>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.CafePurchaseId == dto.CafePurchaseId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Choose the purchase.");

        if (purchase.BranchId != branchId)
        {
            throw new InvalidOperationException($"{purchase.PurchaseNo} belongs to another service center.");
        }

        if (purchase.Status != CafePurchaseStatuses.Posted)
        {
            throw new InvalidOperationException($"{purchase.PurchaseNo} is {purchase.Status} : only a posted purchase can be returned.");
        }

        List<CafePurchaseReturnLineDto> given =
            (dto.Lines ?? new List<CafePurchaseReturnLineDto>())
                .Where(x => x.CafeItemId > 0 && x.Quantity != 0m)
                .ToList();

        if (given.Count == 0)
        {
            throw new InvalidOperationException("Give a return quantity on at least one item.");
        }

        if (given.GroupBy(x => x.CafeItemId).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException("An item is on the return twice.");
        }

        SupplierProfiles supplier =
            await _context.Set<SupplierProfiles>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.SupplierCode == purchase.SupplierCode && !x.IsDeleted)
            ?? throw new InvalidOperationException($"Supplier {purchase.SupplierCode} was not found.");

        if (string.IsNullOrWhiteSpace(supplier.PayableLedgerCode))
        {
            throw new InvalidOperationException($"Supplier {supplier.DisplayName} has no Payable Ledger. Save the Supplier Profile again to make it.");
        }

        List<long> itemIds = given.Select(x => x.CafeItemId).ToList();

        Dictionary<long, CafeItems> items =
            (await _context.Set<CafeItems>().AsNoTracking().Where(x => itemIds.Contains(x.CafeItemId)).ToListAsync())
            .ToDictionary(x => x.CafeItemId);

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // the financial year of the date must be open
        await _numbers.ResolvePeriodAsync(branchId, date);

        CafePurchaseReturns header =
            new CafePurchaseReturns
            {
                ReturnNo = (await _numbers.NextAsync(VoucherTypes.PurchaseReturnCafe, branchId, date)).VoucherNo,
                ReturnDate = date,
                BranchId = branchId,
                CafePurchaseId = purchase.CafePurchaseId,
                PurchaseNo = purchase.PurchaseNo,
                SupplierCode = supplier.SupplierCode,
                SupplierName = string.IsNullOrWhiteSpace(purchase.SupplierName) ? (supplier.DisplayName ?? string.Empty) : purchase.SupplierName,
                Remarks = Ws.Clean(dto.Remarks, 300, "Remarks"),
                Status = CafePurchaseReturnStatuses.Posted,
                CreatedBy = userId,
                CreatedDate = now
            };

        Returns.Add(header);

        await _context.SaveChangesAsync();

        // the stock of this purchase, oldest first
        List<CafeStockBatches> stock =
            await Batches
                .Where(x => x.SourceType == SourcePurchase && x.SourceId == purchase.CafePurchaseId && !x.IsCancelled && itemIds.Contains(x.CafeItemId))
                .OrderBy(x => x.CafeStockBatchId)
                .ToListAsync();

        List<CafePurchaseReturnLines> lines = new();

        // Cr Inventory, by ledger
        Dictionary<string, decimal> byLedger = new();

        foreach (CafePurchaseReturnLineDto request in given)
        {
            if (!items.TryGetValue(request.CafeItemId, out CafeItems? item))
            {
                throw new InvalidOperationException("A cafe item of the return was not found. Refresh the page.");
            }

            string label = $"{item.Code} {item.Name}";

            if (request.Quantity < 0m || request.Quantity != Math.Round(request.Quantity, 2))
            {
                throw new InvalidOperationException($"{label} : give a quantity above zero, with up to 2 decimals.");
            }

            List<CafeStockBatches> own = stock.Where(x => x.CafeItemId == item.CafeItemId).ToList();

            decimal onHand = own.Sum(x => x.QuantityIn - x.QuantityOut);

            if (own.Count == 0)
            {
                throw new InvalidOperationException($"{label} is not on {purchase.PurchaseNo}.");
            }

            if (onHand < request.Quantity)
            {
                throw new InvalidOperationException($"{label} : only {Taka(onHand)} {item.UnitName} of {purchase.PurchaseNo} is still in stock, the return asks {Taka(request.Quantity)}.");
            }

            CafePurchaseReturnLines line =
                new CafePurchaseReturnLines
                {
                    CafePurchaseReturnId = header.CafePurchaseReturnId,
                    LineNo = lines.Count + 1,
                    CafeItemId = item.CafeItemId,
                    ItemCode = item.Code,
                    ItemName = item.Name,
                    UnitName = item.UnitName,
                    Quantity = request.Quantity
                };

            decimal left = request.Quantity;

            foreach (CafeStockBatches batch in own)
            {
                if (left <= 0m)
                {
                    break;
                }

                decimal take = Math.Min(left, batch.QuantityIn - batch.QuantityOut);

                if (take <= 0m)
                {
                    continue;
                }

                string ledger = string.IsNullOrWhiteSpace(batch.InventoryLedgerCode) ? (item.InventoryLedgerCode ?? string.Empty).Trim() : batch.InventoryLedgerCode.Trim();

                if (ledger.Length == 0)
                {
                    throw new InvalidOperationException($"{label} has no Inventory ledger. Update the item once.");
                }

                batch.QuantityOut += take;

                left -= take;

                decimal cost = Ws.Round(take * batch.UnitCost);

                byLedger[ledger] = byLedger.GetValueOrDefault(ledger) + cost;

                // a VAT Bill : the input VAT of the returned quantity
                // goes back with it (Cr the VAT Current Account)
                decimal vat = Ws.Round(take * batch.UnitVat);

                if (vat > 0m)
                {
                    string vatLedger = PostingLedgerCodes.Get(_context, PostingPurposes.VatServiceCafe);

                    byLedger[vatLedger] = byLedger.GetValueOrDefault(vatLedger) + vat;
                }

                line.Amount += cost + vat;

                Taken.Add(
                    new CafePurchaseReturnBatches
                    {
                        CafePurchaseReturnId = header.CafePurchaseReturnId,
                        LineNo = line.LineNo,
                        CafeStockBatchId = batch.CafeStockBatchId,
                        Quantity = take,
                        UnitCost = batch.UnitCost
                    });
            }

            line.UnitCost = line.Quantity > 0m ? Ws.Round(line.Amount / line.Quantity) : 0m;

            lines.Add(line);
        }

        Lines.AddRange(lines);

        header.TotalAmount = lines.Sum(x => x.Amount);

        //-------------------------------------------------------
        // The journal : Dr the supplier / Cr Inventory
        //-------------------------------------------------------

        if (header.TotalAmount > 0m)
        {
            string narration = $"Purchase Return - Cafe {header.ReturnNo} against {purchase.PurchaseNo}";

            List<VoucherPostingLine> posting =
                new()
                {
                    new VoucherPostingLine
                    {
                        GroupNo = 1,
                        LedgerCode = supplier.PayableLedgerCode.Trim(),
                        Debit = header.TotalAmount,
                        Narration = narration,
                        PartyType = PartySupplier,
                        PartyCode = supplier.SupplierCode
                    }
                };

            foreach (KeyValuePair<string, decimal> part in byLedger.Where(x => x.Value > 0m))
            {
                posting.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = part.Key, Credit = part.Value, Narration = $"Cafe stock returned to {supplier.DisplayName}" });
            }

            await _posting.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.PurchaseReturnCafe,
                    VoucherId = header.CafePurchaseReturnId,
                    VoucherNo = header.ReturnNo,
                    VoucherDate = date,
                    BranchId = branchId,
                    PartyType = PartySupplier,
                    PartyCode = supplier.SupplierCode,
                    ReferenceNo = purchase.PurchaseNo,
                    Narration = narration,
                    Lines = posting
                },
                userId);
        }

        Ws.AddHistory(
            _context,
            Entity,
            header.CafePurchaseReturnId,
            "Create",
            "Purchase Return Posted",
            $"{header.ReturnNo} against {purchase.PurchaseNo} : {lines.Count} {(lines.Count == 1 ? "item" : "items")}, Tk {Taka(header.TotalAmount)} back to {header.SupplierName}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(header.PublicId);
    }

    //===========================================================
    // Cancel : with a reason
    //===========================================================

    public async Task CancelAsync(Guid publicId, string? reason, long userId)
    {
        string why = Ws.Clean(reason, 300, "Reason");

        if (why.Length == 0)
        {
            throw new InvalidOperationException("Give the reason.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafePurchaseReturns header =
            await Returns.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The purchase return was not found.");

        if (header.Status != CafePurchaseReturnStatuses.Posted)
        {
            throw new InvalidOperationException($"{header.ReturnNo} is cancelled already.");
        }

        DateOnly today = Today();

        if (await _posting.IsPostedAsync(header.ReturnNo))
        {
            await _posting.ReverseAsync(header.ReturnNo, today < header.ReturnDate ? header.ReturnDate : today, why, userId);
        }

        // the stock goes back into the batches it came from
        List<CafePurchaseReturnBatches> taken = await Taken.Where(x => x.CafePurchaseReturnId == header.CafePurchaseReturnId).ToListAsync();

        List<long> batchIds = taken.Select(x => x.CafeStockBatchId).Distinct().ToList();

        Dictionary<long, CafeStockBatches> batches =
            (await Batches.Where(x => batchIds.Contains(x.CafeStockBatchId)).ToListAsync()).ToDictionary(x => x.CafeStockBatchId);

        foreach (CafePurchaseReturnBatches part in taken)
        {
            if (batches.TryGetValue(part.CafeStockBatchId, out CafeStockBatches? batch))
            {
                batch.QuantityOut = Math.Max(0m, batch.QuantityOut - part.Quantity);
            }
        }

        header.Status = CafePurchaseReturnStatuses.Cancelled;
        header.CancelReason = why;
        header.CancelledBy = userId;
        header.CancelledDate = DateTime.UtcNow;

        Ws.AddHistory(
            _context,
            Entity,
            header.CafePurchaseReturnId,
            "Cancel",
            "Purchase Return Cancelled",
            $"{header.ReturnNo} cancelled : the journal is reversed, the stock is back. {why}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
