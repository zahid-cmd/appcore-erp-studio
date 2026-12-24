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
// Service Cafe > Day End - Cafe (hand-written, owner 2026-12-19,
// answers 2026-12-22 : any item, return at purchase cost in full,
// no block on the next day's sale; NEVER run Code Sync; tables made
// by ServiceCafe_DayEnd.sql)
//
//   - any cafe item with stock; per item a quantity to Dispose and
//     a quantity to Return; the rest stays in stock
//   - stock goes out oldest batch first (FIFO), at batch cost : the
//     returned part first, then the disposed part
//   - Return : only stock that came from a Purchase - Cafe; it goes
//     back to the supplier of that purchase, at the purchase cost
//   - posted at once (no draft); a wrong one is cancelled with a
//     reason : journal reversed, stock back
//
// Journal (DECF), debit first, never many : many :
//   group 1    Dr Cafe Wastage / Cr the Inventory ledgers
//   group 10+  per supplier : Dr the supplier (payable)
//              Cr the Inventory ledgers
//===============================================================

public class CafeDayEndRepository
    : ICafeDayEndRepository
{
    private const string Entity = "Day End - Cafe";

    public const string PurposeWastage = "CAFE-WASTAGE";

    private const string PartySupplier = "Supplier";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    public CafeDayEndRepository(AppDbContext context, IVoucherNumberService numbers, IVoucherPostingService posting)
    {
        _context = context;
        _numbers = numbers;
        _posting = posting;
    }

    private DbSet<CafeDayEnds> DayEnds => _context.Set<CafeDayEnds>();

    private DbSet<CafeDayEndLines> Lines => _context.Set<CafeDayEndLines>();

    private DbSet<CafeDayEndBatches> Taken => _context.Set<CafeDayEndBatches>();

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

    private static string Limit(string text, int max) =>
        text.Length <= max ? text : text[..max];

    private async Task<(string Name, string Block)> CenterAsync(long branchId)
    {
        WsLookupDto? center = (await Ws.BranchesAsync(_context)).FirstOrDefault(x => x.Id == branchId);

        return center == null
            ? (string.Empty, "Day End - Cafe works in a service center. Choose a service center as the working branch.")
            : (center.Name, string.Empty);
    }

    private static CafeDayEndDto ToDto(CafeDayEnds x, string branchName, List<CafeDayEndLines>? lines, int lineCount, Dictionary<int, string>? returnedTo = null) =>
        new CafeDayEndDto
        {
            CafeDayEndId = x.CafeDayEndId,
            PublicId = x.PublicId,
            DayEndNo = x.DayEndNo,
            DayEndDate = Day(x.DayEndDate),
            BranchId = x.BranchId,
            BranchName = branchName,
            DisposeAmount = x.DisposeAmount,
            ReturnAmount = x.ReturnAmount,
            Remarks = x.Remarks,
            Status = x.Status,
            CancelReason = x.CancelReason,
            LineCount = lineCount,
            Lines =
                (lines ?? new List<CafeDayEndLines>())
                    .OrderBy(l => l.LineNo)
                    .Select(l => new CafeDayEndLineDto
                    {
                        CafeItemId = l.CafeItemId,
                        ItemCode = l.ItemCode,
                        ItemName = l.ItemName,
                        UnitName = l.UnitName,
                        DisposeQuantity = l.DisposeQuantity,
                        ReturnQuantity = l.ReturnQuantity,
                        DisposeAmount = l.DisposeAmount,
                        ReturnAmount = l.ReturnAmount,
                        ReturnedTo = returnedTo?.GetValueOrDefault(l.LineNo) ?? string.Empty
                    })
                    .ToList()
        };

    //===========================================================
    // Read
    //===========================================================

    public async Task<List<CafeDayEndDto>> GetListAsync(long branchId, string? from, string? to, string? search)
    {
        string find = (search ?? string.Empty).Trim().ToLower();

        IQueryable<CafeDayEnds> query = DayEnds.AsNoTracking().Where(x => x.BranchId == branchId);

        if (find.Length > 0)
        {
            // a search looks at every date
            query = query.Where(x => x.DayEndNo.ToLower().Contains(find) || x.Remarks.ToLower().Contains(find));
        }
        else
        {
            DateOnly today = Today();

            DateOnly first = ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

            DateOnly last = ParseDay(to) ?? first.AddMonths(1).AddDays(-1);

            query = query.Where(x => x.DayEndDate >= first && x.DayEndDate <= last);
        }

        List<CafeDayEnds> rows =
            await query.OrderByDescending(x => x.DayEndDate).ThenByDescending(x => x.CafeDayEndId).Take(2000).ToListAsync();

        List<long> ids = rows.Select(x => x.CafeDayEndId).ToList();

        Dictionary<long, int> counts =
            (await Lines.AsNoTracking()
                .Where(x => ids.Contains(x.CafeDayEndId))
                .GroupBy(x => x.CafeDayEndId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Count);

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return rows
            .Select(x => ToDto(x, names.GetValueOrDefault(x.BranchId) ?? string.Empty, null, counts.GetValueOrDefault(x.CafeDayEndId)))
            .ToList();
    }

    public async Task<CafeDayEndSetupDto> GetSetupAsync(long branchId)
    {
        (string name, string block) = await CenterAsync(branchId);

        var stock =
            (await Batches.AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsCancelled && x.QuantityIn > x.QuantityOut)
                .Select(x => new { x.CafeItemId, Left = x.QuantityIn - x.QuantityOut, x.UnitCost, x.SourceType })
                .ToListAsync())
            .GroupBy(x => x.CafeItemId)
            .ToDictionary(
                g => g.Key,
                g => new
                {
                    Quantity = g.Sum(x => x.Left),
                    Value = g.Sum(x => Ws.Round(x.Left * x.UnitCost)),
                    Returnable = g.Where(x => x.SourceType == "Purchase").Sum(x => x.Left)
                });

        List<long> ids = stock.Keys.ToList();

        Dictionary<long, string> categoryNames =
            await _context.Set<CafeCategories>().AsNoTracking().ToDictionaryAsync(x => x.CafeCategoryId, x => x.Name);

        // every item holding stock (an inactive one too : it must
        // still be cleared), One Day Validity first
        List<CafeDayEndItemDto> items =
            (await _context.Set<CafeItems>().AsNoTracking()
                .Where(x => ids.Contains(x.CafeItemId) && !x.IsDeleted)
                .ToListAsync())
            .OrderByDescending(x => x.IsOneDayValidity)
            .ThenBy(x => x.Name)
            .Select(x => new CafeDayEndItemDto
            {
                CafeItemId = x.CafeItemId,
                Code = x.Code,
                Name = x.Name,
                UnitName = x.UnitName,
                CategoryName = categoryNames.GetValueOrDefault(x.CafeCategoryId) ?? string.Empty,
                IsOneDayValidity = x.IsOneDayValidity,
                StockQuantity = stock[x.CafeItemId].Quantity,
                StockValue = stock[x.CafeItemId].Value,
                ReturnableQuantity = stock[x.CafeItemId].Returnable
            })
            .ToList();

        return new CafeDayEndSetupDto
        {
            BranchId = branchId,
            BranchName = name,
            Block = block,
            Today = Day(Today()),
            Items = items
        };
    }

    public async Task<string> PeekNoAsync(long branchId)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            return string.Empty;
        }

        return (await _numbers.PeekAsync(VoucherTypes.CafeDayEnd, branchId, Today())).VoucherNo;
    }

    public async Task<CafeDayEndDto> GetAsync(Guid publicId)
    {
        CafeDayEnds dayEnd =
            await DayEnds.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The day end was not found.");

        List<CafeDayEndLines> lines =
            await Lines.AsNoTracking().Where(x => x.CafeDayEndId == dayEnd.CafeDayEndId).ToListAsync();

        // the suppliers the returned parts went back to
        var returned =
            await Taken.AsNoTracking()
                .Where(x => x.CafeDayEndId == dayEnd.CafeDayEndId && x.Kind == CafeDayEndKinds.Return)
                .Select(x => new { x.LineNo, x.SupplierCode })
                .ToListAsync();

        List<string> codes = returned.Select(x => x.SupplierCode).Distinct().ToList();

        Dictionary<string, string> supplierNames =
            (await _context.Set<SupplierProfiles>().AsNoTracking()
                .Where(x => codes.Contains(x.SupplierCode))
                .Select(x => new { x.SupplierCode, x.DisplayName })
                .ToListAsync())
            .GroupBy(x => x.SupplierCode)
            .ToDictionary(g => g.Key, g => g.First().DisplayName ?? g.Key);

        Dictionary<int, string> returnedTo =
            returned
                .GroupBy(x => x.LineNo)
                .ToDictionary(
                    g => g.Key,
                    g => string.Join(", ", g.Select(x => supplierNames.GetValueOrDefault(x.SupplierCode) ?? x.SupplierCode).Distinct()));

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return ToDto(dayEnd, names.GetValueOrDefault(dayEnd.BranchId) ?? string.Empty, lines, lines.Count, returnedTo);
    }

    //===========================================================
    // Save : posts at once
    //===========================================================

    public async Task<CafeDayEndDto> SaveAsync(CafeDayEndDto dto, long userId, long branchId)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        DateOnly date = Today();

        List<CafeDayEndLineDto> given =
            (dto.Lines ?? new List<CafeDayEndLineDto>())
                .Where(x => x.CafeItemId > 0 && (x.DisposeQuantity != 0m || x.ReturnQuantity != 0m))
                .ToList();

        if (given.Count == 0)
        {
            throw new InvalidOperationException("Give a quantity to dispose or to return on at least one item.");
        }

        if (given.GroupBy(x => x.CafeItemId).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException("An item is on the day end twice.");
        }

        List<long> ids = given.Select(x => x.CafeItemId).ToList();

        Dictionary<long, CafeItems> items =
            (await _context.Set<CafeItems>().AsNoTracking().Where(x => ids.Contains(x.CafeItemId) && !x.IsDeleted).ToListAsync())
            .ToDictionary(x => x.CafeItemId);

        foreach (CafeDayEndLineDto line in given)
        {
            if (!items.TryGetValue(line.CafeItemId, out CafeItems? item))
            {
                throw new InvalidOperationException("A cafe item of the day end was not found. Refresh the page.");
            }

            if (line.DisposeQuantity < 0m || line.ReturnQuantity < 0m
                || line.DisposeQuantity != Math.Round(line.DisposeQuantity, 2)
                || line.ReturnQuantity != Math.Round(line.ReturnQuantity, 2))
            {
                throw new InvalidOperationException($"{item.Code} {item.Name} : give quantities of zero or more, with up to 2 decimals.");
            }
        }

        // by code, never by name
        string wastageLedger =
            given.Any(x => x.DisposeQuantity > 0m) ? PostingLedgerCodes.Get(_context, PurposeWastage) : string.Empty;

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // the financial year of the date must be open
        await _numbers.ResolvePeriodAsync(branchId, date);

        CafeDayEnds dayEnd =
            new CafeDayEnds
            {
                DayEndNo = (await _numbers.NextAsync(VoucherTypes.CafeDayEnd, branchId, date)).VoucherNo,
                DayEndDate = date,
                BranchId = branchId,
                Remarks = Ws.Clean(dto.Remarks, 300, "Remarks"),
                Status = CafeDayEndStatuses.Posted,
                CreatedBy = userId,
                CreatedDate = now
            };

        DayEnds.Add(dayEnd);

        await _context.SaveChangesAsync();

        List<CafeDayEndLines> lines = new();

        // Cr Inventory of the disposed parts, by ledger
        Dictionary<string, decimal> disposedByLedger = new();

        string disposedVatLedger = "-";

        // supplier code -> (Inventory ledger -> cost) of the returned parts
        Dictionary<string, Dictionary<string, decimal>> returnedBySupplier = new();

        // purchase id -> supplier code
        Dictionary<long, string> purchaseSuppliers = new();

        foreach (CafeDayEndLineDto request in given)
        {
            CafeItems item = items[request.CafeItemId];

            string label = $"{item.Code} {item.Name}";

            CafeDayEndLines line =
                new CafeDayEndLines
                {
                    CafeDayEndId = dayEnd.CafeDayEndId,
                    LineNo = lines.Count + 1,
                    CafeItemId = item.CafeItemId,
                    ItemCode = item.Code,
                    ItemName = item.Name,
                    UnitName = item.UnitName,
                    DisposeQuantity = request.DisposeQuantity,
                    ReturnQuantity = request.ReturnQuantity
                };

            List<CafeStockBatches> open =
                await Batches
                    .Where(x => x.BranchId == branchId && x.CafeItemId == item.CafeItemId && !x.IsCancelled && x.QuantityIn > x.QuantityOut)
                    .OrderBy(x => x.ReceivedDate)
                    .ThenBy(x => x.CafeStockBatchId)
                    .ToListAsync();

            decimal onHand = open.Sum(x => x.QuantityIn - x.QuantityOut);

            if (onHand < request.DisposeQuantity + request.ReturnQuantity)
            {
                throw new InvalidOperationException($"{label} : only {Taka(onHand)} {item.UnitName} in stock, the day end asks {Taka(request.DisposeQuantity + request.ReturnQuantity)}.");
            }

            string InventoryOf(CafeStockBatches batch)
            {
                string ledger = string.IsNullOrWhiteSpace(batch.InventoryLedgerCode) ? (item.InventoryLedgerCode ?? string.Empty).Trim() : batch.InventoryLedgerCode.Trim();

                if (ledger.Length == 0)
                {
                    throw new InvalidOperationException($"{label} has no Inventory ledger. Update the item once.");
                }

                return ledger;
            }

            //---------------------------------------------------
            // The returned part first : only purchase batches,
            // oldest first, back to the supplier of the purchase
            //---------------------------------------------------

            decimal left = request.ReturnQuantity;

            if (left > 0m)
            {
                List<CafeStockBatches> bought = open.Where(x => x.SourceType == "Purchase").ToList();

                if (bought.Sum(x => x.QuantityIn - x.QuantityOut) < left)
                {
                    throw new InvalidOperationException($"{label} : only {Taka(bought.Sum(x => x.QuantityIn - x.QuantityOut))} {item.UnitName} came from a purchase and can go back to a supplier.");
                }

                List<long> missing = bought.Select(x => x.SourceId).Where(x => !purchaseSuppliers.ContainsKey(x)).Distinct().ToList();

                if (missing.Count > 0)
                {
                    foreach (var purchase in await _context.Set<CafePurchases>().AsNoTracking()
                                 .Where(x => missing.Contains(x.CafePurchaseId))
                                 .Select(x => new { x.CafePurchaseId, x.SupplierCode })
                                 .ToListAsync())
                    {
                        purchaseSuppliers[purchase.CafePurchaseId] = (purchase.SupplierCode ?? string.Empty).Trim();
                    }
                }

                foreach (CafeStockBatches batch in bought)
                {
                    if (left <= 0m)
                    {
                        break;
                    }

                    decimal take = Math.Min(left, batch.QuantityIn - batch.QuantityOut);

                    string supplierCode = purchaseSuppliers.GetValueOrDefault(batch.SourceId) ?? string.Empty;

                    if (supplierCode.Length == 0)
                    {
                        throw new InvalidOperationException($"{label} : the supplier of batch {batch.BatchNo} ({batch.SourceNo}) was not found. Dispose it instead.");
                    }

                    batch.QuantityOut += take;

                    left -= take;

                    decimal cost = Ws.Round(take * batch.UnitCost);

                    if (!returnedBySupplier.TryGetValue(supplierCode, out Dictionary<string, decimal>? byLedger))
                    {
                        byLedger = new Dictionary<string, decimal>();

                        returnedBySupplier[supplierCode] = byLedger;
                    }

                    string ledger = InventoryOf(batch);

                    byLedger[ledger] = byLedger.GetValueOrDefault(ledger) + cost;

                    // a VAT Bill : the input VAT goes back with it
                    decimal vat = Ws.Round(take * batch.UnitVat);

                    if (vat > 0m)
                    {
                        string vatLedger = PostingLedgerCodes.Get(_context, PostingPurposes.VatServiceCafe);

                        byLedger[vatLedger] = byLedger.GetValueOrDefault(vatLedger) + vat;
                    }

                    line.ReturnAmount += cost + vat;

                    Taken.Add(
                        new CafeDayEndBatches
                        {
                            CafeDayEndId = dayEnd.CafeDayEndId,
                            LineNo = line.LineNo,
                            Kind = CafeDayEndKinds.Return,
                            CafeStockBatchId = batch.CafeStockBatchId,
                            Quantity = take,
                            UnitCost = batch.UnitCost,
                            SupplierCode = supplierCode
                        });
                }
            }

            //---------------------------------------------------
            // The disposed part : what is left, oldest first
            //---------------------------------------------------

            left = request.DisposeQuantity;

            foreach (CafeStockBatches batch in open)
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

                batch.QuantityOut += take;

                left -= take;

                decimal cost = Ws.Round(take * batch.UnitCost);

                string ledger = InventoryOf(batch);

                disposedByLedger[ledger] = disposedByLedger.GetValueOrDefault(ledger) + cost;

                line.DisposeAmount += cost;

                // owner 2026-12-23 : the input VAT of the stock disposed
                // is no credit any more; it goes to Cafe Wastage with the cost
                decimal disposedVat = Ws.Round(take * batch.UnitVat);

                if (disposedVat > 0m)
                {
                    disposedVatLedger = PostingLedgerCodes.Get(_context, PostingPurposes.VatServiceCafe);

                    disposedByLedger[disposedVatLedger] = disposedByLedger.GetValueOrDefault(disposedVatLedger) + disposedVat;

                    line.DisposeAmount += disposedVat;
                }

                Taken.Add(
                    new CafeDayEndBatches
                    {
                        CafeDayEndId = dayEnd.CafeDayEndId,
                        LineNo = line.LineNo,
                        Kind = CafeDayEndKinds.Dispose,
                        CafeStockBatchId = batch.CafeStockBatchId,
                        Quantity = take,
                        UnitCost = batch.UnitCost
                    });
            }

            lines.Add(line);
        }

        Lines.AddRange(lines);

        dayEnd.DisposeAmount = lines.Sum(x => x.DisposeAmount);
        dayEnd.ReturnAmount = lines.Sum(x => x.ReturnAmount);

        //-------------------------------------------------------
        // The journal
        //-------------------------------------------------------

        List<VoucherPostingLine> posting = new();

        string narration = $"Day End - Cafe {dayEnd.DayEndNo}";

        // group 1 : Dr Cafe Wastage / Cr Inventory
        if (dayEnd.DisposeAmount > 0m)
        {
            posting.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = wastageLedger,
                    Debit = dayEnd.DisposeAmount,
                    Narration = Limit("Disposed : " + string.Join(", ", lines.Where(x => x.DisposeQuantity > 0m).Select(x => $"{x.ItemName} {Taka(x.DisposeQuantity)} {x.UnitName}")), 250)
                });

            foreach (KeyValuePair<string, decimal> part in disposedByLedger.Where(x => x.Value > 0m))
            {
                posting.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = part.Key, Credit = part.Value, Narration = part.Key == disposedVatLedger ? "Input VAT of the cafe stock disposed" : "Cafe stock disposed" });
            }
        }

        // group 10+ : per supplier, Dr the supplier / Cr Inventory
        int group = 10;

        foreach (KeyValuePair<string, Dictionary<string, decimal>> supplierPart in returnedBySupplier)
        {
            decimal total = supplierPart.Value.Values.Sum();

            if (total <= 0m)
            {
                continue;
            }

            SupplierProfiles supplier =
                await _context.Set<SupplierProfiles>().AsNoTracking()
                    .FirstOrDefaultAsync(x => x.SupplierCode == supplierPart.Key && !x.IsDeleted)
                ?? throw new InvalidOperationException($"Supplier {supplierPart.Key} was not found : dispose its stock instead of returning it.");

            if (string.IsNullOrWhiteSpace(supplier.PayableLedgerCode))
            {
                throw new InvalidOperationException($"Supplier {supplier.DisplayName} has no Payable Ledger. Save the Supplier Profile again to make it.");
            }

            posting.Add(
                new VoucherPostingLine
                {
                    GroupNo = group,
                    LedgerCode = supplier.PayableLedgerCode.Trim(),
                    Debit = total,
                    Narration = $"Unsold cafe stock returned to {supplier.DisplayName}",
                    PartyType = PartySupplier,
                    PartyCode = supplier.SupplierCode
                });

            foreach (KeyValuePair<string, decimal> part in supplierPart.Value.Where(x => x.Value > 0m))
            {
                posting.Add(new VoucherPostingLine { GroupNo = group, LedgerCode = part.Key, Credit = part.Value, Narration = $"Cafe stock returned to {supplier.DisplayName}" });
            }

            group++;
        }

        if (posting.Count > 0)
        {
            await _posting.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.CafeDayEnd,
                    VoucherId = dayEnd.CafeDayEndId,
                    VoucherNo = dayEnd.DayEndNo,
                    VoucherDate = date,
                    BranchId = branchId,
                    PartyType = string.Empty,
                    PartyCode = string.Empty,
                    ReferenceNo = dayEnd.DayEndNo,
                    Narration = narration,
                    Lines = posting
                },
                userId);
        }

        Ws.AddHistory(
            _context,
            Entity,
            dayEnd.CafeDayEndId,
            "Create",
            "Day End Posted",
            $"{dayEnd.DayEndNo} : {lines.Count} {(lines.Count == 1 ? "item" : "items")}, disposed Tk {Taka(dayEnd.DisposeAmount)}, returned Tk {Taka(dayEnd.ReturnAmount)}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(dayEnd.PublicId);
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

        CafeDayEnds dayEnd =
            await DayEnds.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The day end was not found.");

        if (dayEnd.Status != CafeDayEndStatuses.Posted)
        {
            throw new InvalidOperationException($"{dayEnd.DayEndNo} is cancelled already.");
        }

        DateOnly today = Today();

        if (await _posting.IsPostedAsync(dayEnd.DayEndNo))
        {
            await _posting.ReverseAsync(dayEnd.DayEndNo, today < dayEnd.DayEndDate ? dayEnd.DayEndDate : today, why, userId);
        }

        // the stock goes back into the batches it came from
        List<CafeDayEndBatches> taken = await Taken.Where(x => x.CafeDayEndId == dayEnd.CafeDayEndId).ToListAsync();

        List<long> batchIds = taken.Select(x => x.CafeStockBatchId).Distinct().ToList();

        Dictionary<long, CafeStockBatches> batches =
            (await Batches.Where(x => batchIds.Contains(x.CafeStockBatchId)).ToListAsync()).ToDictionary(x => x.CafeStockBatchId);

        foreach (CafeDayEndBatches part in taken)
        {
            if (batches.TryGetValue(part.CafeStockBatchId, out CafeStockBatches? batch))
            {
                batch.QuantityOut = Math.Max(0m, batch.QuantityOut - part.Quantity);
            }
        }

        dayEnd.Status = CafeDayEndStatuses.Cancelled;
        dayEnd.CancelReason = why;
        dayEnd.CancelledBy = userId;
        dayEnd.CancelledDate = DateTime.UtcNow;

        Ws.AddHistory(
            _context,
            Entity,
            dayEnd.CafeDayEndId,
            "Cancel",
            "Day End Cancelled",
            $"{dayEnd.DayEndNo} cancelled : the journal is reversed, the stock is back. {why}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
