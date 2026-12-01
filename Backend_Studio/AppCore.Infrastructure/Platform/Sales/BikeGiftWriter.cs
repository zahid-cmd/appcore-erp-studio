//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.SalesOperations.Shared;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;

using StockBatchesEntity =
    AppCore.Domain.Platform.Inventory.StockBatches;

using StockMovementsEntity =
    AppCore.Domain.Platform.Inventory.StockMovements;

using StockAllocationsEntity =
    AppCore.Domain.Platform.Inventory.StockAllocations;

using SchemesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeAccessorySchemes;

using SchemeModelsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeAccessorySchemeModels;

using SchemeItemsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeAccessorySchemeItems;

using AccessoriesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.Accessories;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Bike Gift Writer (owner 2026-11-30) : the gifts a Sales Invoice
// - MB gives with a bike (Bike Accessory Schemes of its model,
// valid on the invoice date).
//
//   Post    : per bike line and scheme item, one BikeGiftIssues
//             row. Stock in the invoice's branch : taken out FIFO
//             (the invoice's warehouse first), movement GiftIssue,
//             allocation "SIMB-GF"; the cost goes into the
//             invoice's OWN journal as one group :
//               Dr Promotional Expenses (PROMOTIONAL-EXPENSES)
//               Cr the accessory stock ledger(s)
//             A supplier's free item costs 0 : stock out, no line.
//             Not enough stock : the row is Pending, nothing is
//             taken or posted (given later on Bike Delivery).
//   Cancel  : the invoice's voucher is reversed by the invoice
//             (the gift lines are inside it); here the stock goes
//             back to the same batches and the rows are Cancelled.
//   Return  : (owner 2026-12-01) the Sales Return page ticks the
//             gifts the customer brings back with the bike : they
//             go back to the same batches at their cost and the
//             return's journal takes the expense back (Dr stock /
//             Cr Promotional Expenses). A gift not ticked stays
//             with the customer and stays the company's expense.
//
// The allocation type is NOT the invoice's ("SIMB"), so the
// invoice's own cancel / return code never touches a gift batch.
//===============================================================

public static class BikeGiftWriter
{
    public const string StatusIssued = "Issued";

    public const string StatusPending = "Pending";

    public const string StatusCancelled = "Cancelled";

    public const string DocumentType = "SIMB-GF";

    public const string MoveGiftIssue = "GiftIssue";

    public const string MoveGiftIssueCancel = "GiftIssueCancel";

    // The journal group of the gifts inside the invoice's voucher
    public const int JournalGroup = 70;

    // The stock tables say "AC" (not the product type name)
    private const string TypeAccessories = "AC";

    private const string BucketOnHand = "OnHand";

    private const string BatchOnHand = "OnHand";

    private const string BatchClosed = "Closed";

    private const string BatchInTransit = "InTransit";

    private const string BatchCancelled = "Cancelled";


    private static decimal Money(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);


    private static string Limit(string? value, int length)
    {
        string text =
            (value ?? string.Empty).Trim();

        return text.Length > length ? text.Substring(0, length) : text;
    }


    //===========================================================
    // The accessory ids kept Pending on purpose ("4,9")
    //===========================================================

    public static HashSet<long> HeldIds(string? text) =>
        (text ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => long.TryParse(x, out long id) ? id : 0)
            .Where(x => x > 0)
            .ToHashSet();

    public static string CleanHold(string? text) =>
        Limit(string.Join(",", HeldIds(text).OrderBy(x => x).Take(25)), 200);


    //===========================================================
    // The scheme items owed to a bike model on a date
    //===========================================================

    private sealed class SchemeItem
    {
        public long SchemeId { get; set; }

        public string SchemeCode { get; set; } = string.Empty;

        public string SchemeName { get; set; } = string.Empty;

        public string SchemeKind { get; set; } = string.Empty;

        public string SchemeSource { get; set; } = string.Empty;

        public long AccessoryId { get; set; }

        public string ProductCode { get; set; } = string.Empty;

        public string AccessoryName { get; set; } = string.Empty;

        public decimal QuantityPerBike { get; set; }
    }

    private static async Task<List<SchemeItem>>
        SchemeItemsAsync
        (
            AppDbContext context,
            long modelId,
            DateOnly date
        )
    {
        return
            await
            (
                from sm in context.Set<SchemeModelsEntity>().AsNoTracking()
                join s in context.Set<SchemesEntity>().AsNoTracking()
                    on sm.BikeAccessorySchemeId equals s.BikeAccessorySchemeId
                join i in context.Set<SchemeItemsEntity>().AsNoTracking()
                    on s.BikeAccessorySchemeId equals i.BikeAccessorySchemeId
                join a in context.Set<AccessoriesEntity>().AsNoTracking()
                    on i.AccessoryId equals a.AccessoryId
                where sm.BikeModelId == modelId
                      && !s.IsDeleted
                      && s.Status
                      && s.ValidFrom <= date
                      && (s.ValidTo == null || s.ValidTo >= date)
                orderby s.SchemeKind, s.SchemeCode, i.LineNo
                select new SchemeItem
                {
                    SchemeId = s.BikeAccessorySchemeId,
                    SchemeCode = s.SchemeCode,
                    SchemeName = s.SchemeName,
                    SchemeKind = s.SchemeKind,
                    SchemeSource = s.SchemeSource,
                    AccessoryId = i.AccessoryId,
                    ProductCode = a.ProductCode,
                    AccessoryName = a.AccessoryName,
                    QuantityPerBike = i.QuantityPerBike
                }
            )
            .ToListAsync();
    }


    //===========================================================
    // For the invoice screen : what goes with the bikes (before
    // posting, with the branch's stock) or, once posted, what was
    // given / is pending. Reads only.
    //===========================================================

    public static async Task<List<SalesInvoiceBikeGiftDto>>
        PreviewAsync
        (
            AppDbContext context,
            long branchId,
            List<long> bikeProductIds,
            DateOnly date,
            long invoiceId
        )
    {
        List<SalesInvoiceBikeGiftDto> result =
            new();

        if (invoiceId > 0)
        {
            List<BikeGiftIssues> written =
                await context
                    .Set<BikeGiftIssues>()
                    .AsNoTracking()
                    .Where(x => x.SalesInvoiceId == invoiceId && x.Status != StatusCancelled)
                    .OrderBy(x => x.BikeGiftIssueId)
                    .ToListAsync();

            if (written.Count > 0)
            {
                return
                    written
                        .Select
                        (
                            x =>
                                new SalesInvoiceBikeGiftDto
                                {
                                    SalesInvoiceLineId = x.SalesInvoiceLineId,
                                    SchemeCode = x.SchemeCode,
                                    SchemeKind = x.SchemeKind,
                                    AccessoryId = x.AccessoryId,
                                    ProductCode = x.ProductCode,
                                    AccessoryName = x.ProductName,
                                    Quantity = x.Quantity,
                                    Status = x.Status
                                }
                        )
                        .ToList();
            }
        }

        foreach (long productId in bikeProductIds)
        {
            BikeDeliveryWriter.BikeModelInfo info =
                await BikeDeliveryWriter.BikeModelAsync(context, productId);

            if (!info.BikeModelId.HasValue)
            {
                continue;
            }

            foreach (SchemeItem item in (await SchemeItemsAsync(context, info.BikeModelId.Value, date)).Where(x => x.QuantityPerBike > 0))
            {
                result.Add(
                    new SalesInvoiceBikeGiftDto
                    {
                        ProductId = productId,
                        SchemeCode = item.SchemeCode,
                        SchemeKind = item.SchemeKind,
                        AccessoryId = item.AccessoryId,
                        ProductCode = item.ProductCode,
                        AccessoryName = item.AccessoryName,
                        Quantity = item.QuantityPerBike
                    });
            }
        }

        List<long> accessoryIds =
            result.Select(x => x.AccessoryId).Distinct().ToList();

        if (accessoryIds.Count > 0)
        {
            Dictionary<long, decimal> onHand =
                (await context
                    .Set<StockMovementsEntity>()
                    .AsNoTracking()
                    .Where
                    (
                        x =>
                            x.ProductType == TypeAccessories
                            && x.Bucket == BucketOnHand
                            && x.BranchId == branchId
                            && x.WarehouseId != null
                            && accessoryIds.Contains(x.ProductId)
                    )
                    .GroupBy(x => x.ProductId)
                    .Select(g => new { ProductId = g.Key, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                    .ToListAsync())
                .ToDictionary(x => x.ProductId, x => x.Quantity);

            foreach (SalesInvoiceBikeGiftDto row in result)
            {
                row.OnHand = Math.Max(onHand.GetValueOrDefault(row.AccessoryId), 0m);
            }
        }

        return result;
    }


    //===========================================================
    // Invoice posted : the gift rows, the stock out and the
    // journal lines to add to the invoice's voucher (empty : no
    // gift with a cost). The caller saves and posts the voucher.
    //===========================================================

    public static async Task<List<VoucherPostingLine>>
        IssueForInvoiceAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            IEnumerable<SalesInvoiceLine> bikeLines,
            long userId,
            DateTime now
        )
    {
        List<VoucherPostingLine> journal =
            new();

        List<SalesInvoiceLine> lines =
            bikeLines.ToList();

        if (lines.Count == 0)
        {
            return journal;
        }

        // Posted twice (a retry) : never twice the gifts
        bool done =
            await context
                .Set<BikeGiftIssues>()
                .AnyAsync(x => x.SalesInvoiceId == header.SalesInvoiceId && x.Status != StatusCancelled);

        if (done)
        {
            return journal;
        }

        //=======================================================
        // What each bike line is owed : the schemes of its model
        //=======================================================

        List<BikeGiftIssues> rows =
            new();

        foreach (SalesInvoiceLine line in lines)
        {
            BikeDeliveryWriter.BikeModelInfo info =
                await BikeDeliveryWriter.BikeModelAsync(context, line.ProductId);

            if (!info.BikeModelId.HasValue)
            {
                continue;
            }

            long modelId =
                info.BikeModelId.Value;

            DateOnly date =
                header.InvoiceDate;

            List<SchemeItem> items =
                await SchemeItemsAsync(context, modelId, date);

            foreach (var item in items.Where(x => x.QuantityPerBike > 0))
            {
                rows.Add(
                    new BikeGiftIssues
                    {
                        SalesInvoiceId = header.SalesInvoiceId,
                        SalesInvoiceNo = header.InvoiceNo ?? string.Empty,
                        SalesInvoiceDate = header.InvoiceDate,
                        SalesInvoiceLineId = line.SalesInvoiceLineId,
                        BranchId = header.BranchId,
                        SchemeId = item.SchemeId,
                        SchemeCode = Limit(item.SchemeCode, 30),
                        SchemeName = Limit(item.SchemeName, 200),
                        SchemeKind = Limit(item.SchemeKind, 20),
                        SchemeSource = Limit(item.SchemeSource, 20),
                        AccessoryId = item.AccessoryId,
                        ProductCode = Limit(item.ProductCode, 50),
                        ProductName = Limit(item.AccessoryName, 300),
                        Quantity = item.QuantityPerBike * Math.Max(decimal.Truncate(line.Quantity), 1m),
                        Status = StatusPending,
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }
        }

        if (rows.Count == 0)
        {
            return journal;
        }

        context.Set<BikeGiftIssues>().AddRange(rows);

        // (the row ids are the allocation's line ids)
        await context.SaveChangesAsync();

        // Kept Pending on purpose (the invoice's check box) : the
        // row stays Pending, given later on Bike Delivery
        Dictionary<long, HashSet<long>> held =
            lines
                .Where(x => x is IMotorBikeSaleLine)
                .ToDictionary(x => x.SalesInvoiceLineId, x => HeldIds(((IMotorBikeSaleLine)x).GiftHold));

        List<BikeGiftIssues> give =
            rows
                .Where(x => !(held.TryGetValue(x.SalesInvoiceLineId, out HashSet<long>? ids) && ids.Contains(x.AccessoryId)))
                .ToList();

        journal.AddRange(
            await IssueRowsAsync(context, header, give, header.InvoiceDate, header.InvoiceNo ?? string.Empty, userId, now));

        return journal;
    }


    //===========================================================
    // Stock out of the Pending rows that the branch can fill now
    // (all of a row or nothing), and the journal lines of their
    // cost : one debit to Promotional Expenses, the stock ledgers
    // credited (debit first; never many to many)
    //===========================================================

    public static async Task<List<VoucherPostingLine>>
        IssueRowsAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            List<BikeGiftIssues> rows,
            DateOnly date,
            string voucherNo,
            long userId,
            DateTime now
        )
    {
        List<VoucherPostingLine> journal =
            new();

        List<BikeGiftIssues> open =
            rows.Where(x => x.Status == StatusPending && x.Quantity > 0m).ToList();

        if (open.Count == 0)
        {
            return journal;
        }

        List<long> productIds =
            open.Select(x => x.AccessoryId).Distinct().ToList();

        // On hand per batch and warehouse, in the invoice's branch
        var sums =
            await context
                .Set<StockMovementsEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.ProductType == TypeAccessories
                        && x.Bucket == BucketOnHand
                        && x.BranchId == header.BranchId
                        && x.WarehouseId != null
                        && productIds.Contains(x.ProductId)
                )
                .GroupBy(x => new { x.StockBatchId, x.WarehouseId })
                .Select(g => new { g.Key.StockBatchId, g.Key.WarehouseId, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync();

        var stock =
            sums.Where(x => x.Quantity > 0m).ToList();

        List<long> batchIds =
            stock.Select(x => x.StockBatchId).Distinct().ToList();

        if (batchIds.Count > 0)
        {
            await context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"StockBatches\" WHERE \"StockBatchId\" = ANY({0}) FOR UPDATE",
                batchIds.ToArray());
        }

        Dictionary<long, StockBatchesEntity> batches =
            await context
                .Set<StockBatchesEntity>()
                .Where(x => batchIds.Contains(x.StockBatchId) && x.ProductType == TypeAccessories)
                .ToDictionaryAsync(x => x.StockBatchId);

        // The pieces to take from : the invoice's warehouse first,
        // then the oldest batch (FIFO)
        var pieces =
            stock
                .Where(x => batches.ContainsKey(x.StockBatchId) && batches[x.StockBatchId].Status != BatchCancelled)
                .Select
                (
                    x =>
                        new Piece
                        {
                            Batch = batches[x.StockBatchId],
                            WarehouseId = x.WarehouseId!.Value,
                            Left = Math.Min(x.Quantity, batches[x.StockBatchId].QuantityOnHand)
                        }
                )
                .Where(x => x.Left > 0m)
                .OrderBy(x => x.WarehouseId == header.WarehouseId ? 0 : 1)
                .ThenBy(x => x.Batch.SourceDate)
                .ThenBy(x => x.Batch.StockBatchId)
                .ToList();

        Dictionary<long, string> productLedgers =
            await context
                .Set<AccessoriesEntity>()
                .AsNoTracking()
                .Where(x => productIds.Contains(x.AccessoryId))
                .ToDictionaryAsync(x => x.AccessoryId, x => (x.InventoryLedgerCode ?? string.Empty).Trim());

        // Stock ledger -> the cost credited to it
        Dictionary<string, decimal> credits =
            new(StringComparer.OrdinalIgnoreCase);

        List<string> names =
            new();

        foreach (BikeGiftIssues row in open)
        {
            List<Piece> own =
                pieces.Where(x => x.Batch.ProductId == row.AccessoryId && x.Left > 0m).ToList();

            // All of the row or nothing : a part of a gift is not
            // a gift given
            if (own.Sum(x => x.Left) < row.Quantity)
            {
                continue;
            }

            decimal need =
                row.Quantity;

            decimal rowCost = 0m;

            foreach (Piece piece in own)
            {
                if (need <= 0m)
                {
                    break;
                }

                StockBatchesEntity batch =
                    piece.Batch;

                decimal take =
                    Math.Min(need, piece.Left);

                // The batch's last units take the rest of its value
                decimal cost =
                    take >= batch.QuantityOnHand && batch.QuantityInTransit <= 0m
                        ? batch.RemainingValue
                        : Math.Min(
                            Math.Round(take * batch.UnitCost, 0, MidpointRounding.AwayFromZero),
                            batch.RemainingValue);

                cost = Math.Max(Money(cost), 0m);

                context.Set<StockMovementsEntity>().Add(
                    new StockMovementsEntity
                    {
                        StockBatchId = batch.StockBatchId,
                        ProductType = TypeAccessories,
                        ProductId = batch.ProductId,
                        BranchId = header.BranchId,
                        WarehouseId = piece.WarehouseId,
                        Bucket = BucketOnHand,
                        MovementType = MoveGiftIssue,
                        QuantityIn = 0m,
                        QuantityOut = take,
                        UnitCost = batch.UnitCost,
                        Value = cost,
                        DocumentType = DocumentType,
                        DocumentId = header.SalesInvoiceId,
                        DocumentLineId = row.BikeGiftIssueId,
                        DocumentNo = header.InvoiceNo ?? string.Empty,
                        DocumentDate = date,
                        IsReversal = false,
                        Narration = Limit($"Gift with the bike : {row.ProductName} ({row.SchemeCode}), invoice {header.InvoiceNo}", 300),
                        CreatedBy = userId,
                        CreatedDate = now
                    });

                context.Set<StockAllocationsEntity>().Add(
                    new StockAllocationsEntity
                    {
                        StockBatchId = batch.StockBatchId,
                        DocumentType = DocumentType,
                        DocumentId = header.SalesInvoiceId,
                        DocumentLineId = row.BikeGiftIssueId,
                        Quantity = take,
                        UnitCost = batch.UnitCost,
                        Value = cost,
                        IsReversed = false,
                        CreatedBy = userId,
                        CreatedDate = now
                    });

                batch.QuantityOnHand -= take;
                batch.QuantityOut += take;
                batch.RemainingValue -= cost;

                if (batch.QuantityOnHand + batch.QuantityInTransit <= 0m)
                {
                    batch.Status = BatchClosed;
                }

                batch.ModifiedBy = userId;
                batch.ModifiedDate = now;

                piece.Left -= take;

                need -= take;

                rowCost += cost;

                row.WarehouseId ??= piece.WarehouseId;

                if (cost > 0m)
                {
                    string ledger =
                        (batch.InventoryLedgerCode ?? string.Empty).Trim();

                    if (ledger.Length == 0)
                    {
                        ledger = productLedgers.GetValueOrDefault(row.AccessoryId) ?? string.Empty;
                    }

                    if (ledger.Length == 0)
                    {
                        throw new InvalidOperationException(
                            $"Gift {row.ProductName} : the accessory has no Inventory ledger, so its cost cannot be posted.");
                    }

                    credits[ledger] = credits.GetValueOrDefault(ledger) + cost;
                }
            }

            row.IssuedQuantity = row.Quantity;
            row.CostAmount = Money(rowCost);
            row.IssuedDate = date;
            row.Status = StatusIssued;
            row.VoucherNo = rowCost > 0m ? Limit(voucherNo, 60) : string.Empty;
            row.ModifiedBy = userId;
            row.ModifiedDate = now;

            if (rowCost > 0m)
            {
                names.Add($"{row.ProductName} x {row.Quantity:0.##}");
            }
        }

        decimal total =
            Money(credits.Values.Sum());

        if (total <= 0m)
        {
            return journal;
        }

        string text =
            Limit($"Gifts with the bike : {string.Join(", ", names.Distinct())}", 300);

        journal.Add(
            new VoucherPostingLine
            {
                GroupNo = JournalGroup,
                LedgerCode = PostingLedgerCodes.Get(context, DirectSellingLedgers.PromotionalExpenses),
                Debit = total,
                Credit = 0m,
                Narration = text
            });

        foreach (KeyValuePair<string, decimal> credit in credits.OrderBy(x => x.Key))
        {
            journal.Add(
                new VoucherPostingLine
                {
                    GroupNo = JournalGroup,
                    LedgerCode = credit.Key,
                    Debit = 0m,
                    Credit = Money(credit.Value),
                    Narration = text
                });
        }

        return journal;
    }


    //===========================================================
    // Invoice cancelled : the gift stock back to the same batches
    // at its cost, the rows Cancelled (caller saves). The cost
    // lines are inside the invoice's voucher, which the invoice
    // reverses.
    //===========================================================

    public static async Task<List<string>>
        CancelForInvoiceAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            DateOnly today,
            string reason,
            long userId,
            DateTime now
        )
    {
        List<BikeGiftIssues> rows =
            await context
                .Set<BikeGiftIssues>()
                .Where(x => x.SalesInvoiceId == header.SalesInvoiceId && x.Status != StatusCancelled)
                .ToListAsync();

        if (rows.Count == 0)
        {
            return new List<string>();
        }

        // The vouchers of gifts given after the invoice (GFI) : the
        // caller reverses them (the invoice's own voucher carries
        // the others)
        List<string> later =
            rows
                .Select(x => (x.VoucherNo ?? string.Empty).Trim())
                .Where(x => x.Length > 0 && x != header.InvoiceNo && x != header.VoucherNo)
                .Distinct()
                .ToList();

        List<StockAllocationsEntity> allocations =
            await context
                .Set<StockAllocationsEntity>()
                .Where
                (
                    x =>
                        x.DocumentType == DocumentType
                        && x.DocumentId == header.SalesInvoiceId
                        && !x.IsReversed
                )
                .ToListAsync();

        List<long> batchIds =
            allocations.Select(x => x.StockBatchId).Distinct().ToList();

        if (batchIds.Count > 0)
        {
            await context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"StockBatches\" WHERE \"StockBatchId\" = ANY({0}) FOR UPDATE",
                batchIds.ToArray());
        }

        Dictionary<long, StockBatchesEntity> batches =
            await context
                .Set<StockBatchesEntity>()
                .Where(x => batchIds.Contains(x.StockBatchId))
                .ToDictionaryAsync(x => x.StockBatchId);

        Dictionary<long, BikeGiftIssues> byId =
            rows.ToDictionary(x => x.BikeGiftIssueId);

        foreach (StockAllocationsEntity allocation in allocations)
        {
            StockBatchesEntity batch =
                batches[allocation.StockBatchId];

            long? warehouseId =
                byId.GetValueOrDefault(allocation.DocumentLineId)?.WarehouseId ?? header.WarehouseId;

            context.Set<StockMovementsEntity>().Add(
                new StockMovementsEntity
                {
                    StockBatchId = batch.StockBatchId,
                    ProductType = TypeAccessories,
                    ProductId = batch.ProductId,
                    BranchId = header.BranchId,
                    WarehouseId = warehouseId,
                    Bucket = BucketOnHand,
                    MovementType = MoveGiftIssueCancel,
                    QuantityIn = allocation.Quantity,
                    QuantityOut = 0m,
                    UnitCost = allocation.UnitCost,
                    Value = allocation.Value,
                    DocumentType = DocumentType,
                    DocumentId = header.SalesInvoiceId,
                    DocumentLineId = allocation.DocumentLineId,
                    DocumentNo = header.InvoiceNo ?? string.Empty,
                    DocumentDate = today,
                    IsReversal = true,
                    Narration = Limit($"Invoice cancelled, gift back in stock : {reason}", 300),
                    CreatedBy = userId,
                    CreatedDate = now
                });

            batch.QuantityOnHand += allocation.Quantity;
            batch.QuantityOut -= allocation.Quantity;
            batch.RemainingValue += allocation.Value;

            if (batch.Status == BatchClosed)
            {
                batch.Status =
                    batch.QuantityInTransit > 0m
                        ? BatchInTransit
                        : BatchOnHand;
            }

            batch.ModifiedBy = userId;
            batch.ModifiedDate = now;

            allocation.IsReversed = true;
        }

        foreach (BikeGiftIssues row in rows)
        {
            row.Status = StatusCancelled;
            row.CancelReason = Limit(reason, 300);
            row.ModifiedBy = userId;
            row.ModifiedDate = now;
        }

        return later;
    }


    //===========================================================
    // Sales Return - MB (owner 2026-12-01) : the gifts of the
    // returned bikes.
    //
    //   ticked (the customer brought it back), or out of stock for
    //   the invoice but never handed over : back to the same
    //   batches at its cost, the row Cancelled;
    //   Pending (never taken out of stock) : the row Cancelled;
    //   given and not ticked : nothing - the customer keeps it.
    //
    // Returns the journal lines for the return's voucher, one group :
    // the stock ledgers debited, Promotional Expenses credited (debit
    // first; many to one). Empty : nothing with a cost came back.
    // Caller saves.
    //===========================================================

    public static HashSet<long> GiftIds(string? text) =>
        HeldIds(text);

    public static async Task<List<VoucherPostingLine>>
        ReturnForLinesAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            List<long> salesInvoiceLineIds,
            HashSet<long> returnedGiftIds,
            string returnNo,
            int groupNo,
            DateOnly today,
            long userId,
            DateTime now
        )
    {
        List<VoucherPostingLine> journal =
            new();

        List<BikeGiftIssues> rows =
            await context
                .Set<BikeGiftIssues>()
                .Where
                (
                    x =>
                        x.SalesInvoiceId == header.SalesInvoiceId
                        && salesInvoiceLineIds.Contains(x.SalesInvoiceLineId)
                        && x.Status != StatusCancelled
                )
                .ToListAsync();

        if (rows.Count == 0)
        {
            return journal;
        }

        string reason =
            Limit($"Bike returned : sales return {returnNo}", 300);

        // Back into stock : ticked, or never handed over
        List<BikeGiftIssues> back =
            rows
                .Where(x => x.Status == StatusIssued && (x.GivenQuantity < x.Quantity || returnedGiftIds.Contains(x.BikeGiftIssueId)))
                .ToList();

        List<long> backIds =
            back.Select(x => x.BikeGiftIssueId).ToList();

        List<StockAllocationsEntity> allocations =
            backIds.Count == 0
                ? new List<StockAllocationsEntity>()
                : await context
                    .Set<StockAllocationsEntity>()
                    .Where
                    (
                        x =>
                            x.DocumentType == DocumentType
                            && x.DocumentId == header.SalesInvoiceId
                            && backIds.Contains(x.DocumentLineId)
                            && !x.IsReversed
                    )
                    .ToListAsync();

        List<long> batchIds =
            allocations.Select(x => x.StockBatchId).Distinct().ToList();

        if (batchIds.Count > 0)
        {
            await context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"StockBatches\" WHERE \"StockBatchId\" = ANY({0}) FOR UPDATE",
                batchIds.ToArray());
        }

        Dictionary<long, StockBatchesEntity> batches =
            await context
                .Set<StockBatchesEntity>()
                .Where(x => batchIds.Contains(x.StockBatchId))
                .ToDictionaryAsync(x => x.StockBatchId);

        List<long> productIds =
            back.Select(x => x.AccessoryId).Distinct().ToList();

        Dictionary<long, string> productLedgers =
            await context
                .Set<AccessoriesEntity>()
                .AsNoTracking()
                .Where(x => productIds.Contains(x.AccessoryId))
                .ToDictionaryAsync(x => x.AccessoryId, x => (x.InventoryLedgerCode ?? string.Empty).Trim());

        Dictionary<long, BikeGiftIssues> byId =
            back.ToDictionary(x => x.BikeGiftIssueId);

        // Stock ledger -> the cost debited to it
        Dictionary<string, decimal> debits =
            new(StringComparer.OrdinalIgnoreCase);

        foreach (StockAllocationsEntity allocation in allocations)
        {
            StockBatchesEntity batch =
                batches[allocation.StockBatchId];

            BikeGiftIssues row =
                byId[allocation.DocumentLineId];

            context.Set<StockMovementsEntity>().Add(
                new StockMovementsEntity
                {
                    StockBatchId = batch.StockBatchId,
                    ProductType = TypeAccessories,
                    ProductId = batch.ProductId,
                    BranchId = header.BranchId,
                    WarehouseId = row.WarehouseId ?? header.WarehouseId,
                    Bucket = BucketOnHand,
                    MovementType = MoveGiftIssueCancel,
                    QuantityIn = allocation.Quantity,
                    QuantityOut = 0m,
                    UnitCost = allocation.UnitCost,
                    Value = allocation.Value,
                    DocumentType = DocumentType,
                    DocumentId = header.SalesInvoiceId,
                    DocumentLineId = allocation.DocumentLineId,
                    DocumentNo = returnNo,
                    DocumentDate = today,
                    IsReversal = true,
                    Narration = Limit($"Bike returned ({returnNo}), accessory back in stock : {row.ProductName}, invoice {header.InvoiceNo}", 300),
                    CreatedBy = userId,
                    CreatedDate = now
                });

            batch.QuantityOnHand += allocation.Quantity;
            batch.QuantityOut -= allocation.Quantity;
            batch.RemainingValue += allocation.Value;

            if (batch.Status == BatchClosed)
            {
                batch.Status =
                    batch.QuantityInTransit > 0m
                        ? BatchInTransit
                        : BatchOnHand;
            }

            batch.ModifiedBy = userId;
            batch.ModifiedDate = now;

            allocation.IsReversed = true;

            if (allocation.Value > 0m)
            {
                string ledger =
                    (batch.InventoryLedgerCode ?? string.Empty).Trim();

                if (ledger.Length == 0)
                {
                    ledger = productLedgers.GetValueOrDefault(row.AccessoryId) ?? string.Empty;
                }

                if (ledger.Length == 0)
                {
                    throw new InvalidOperationException(
                        $"Accessory {row.ProductName} : it has no Inventory ledger, so its cost cannot be posted.");
                }

                debits[ledger] = debits.GetValueOrDefault(ledger) + allocation.Value;
            }
        }

        // (a gift the customer keeps stays as it is)
        foreach (BikeGiftIssues row in rows.Where(x => x.Status == StatusPending || backIds.Contains(x.BikeGiftIssueId)))
        {
            row.Status = StatusCancelled;
            row.CancelReason = reason;
            row.ModifiedBy = userId;
            row.ModifiedDate = now;
        }

        decimal total =
            Money(debits.Values.Sum());

        if (total <= 0m)
        {
            return journal;
        }

        string text =
            Limit($"Accessories returned with the bike : {string.Join(", ", back.Where(x => x.CostAmount > 0m).Select(x => $"{x.ProductName} x {x.Quantity:0.##}").Distinct())}", 300);

        foreach (KeyValuePair<string, decimal> debit in debits.OrderBy(x => x.Key))
        {
            journal.Add(
                new VoucherPostingLine
                {
                    GroupNo = groupNo,
                    LedgerCode = debit.Key,
                    Debit = Money(debit.Value),
                    Credit = 0m,
                    Narration = text
                });
        }

        journal.Add(
            new VoucherPostingLine
            {
                GroupNo = groupNo,
                LedgerCode = PostingLedgerCodes.Get(context, DirectSellingLedgers.PromotionalExpenses),
                Debit = 0m,
                Credit = total,
                Narration = text
            });

        return journal;
    }


    //===========================================================
    // Bike Delivery : the gifts of the bike that are out of stock
    // (Issued) are handed to the customer now (caller saves)
    //===========================================================

    public static async Task<int>
        MarkGivenAsync
        (
            AppDbContext context,
            long salesInvoiceLineId,
            long bikeDeliveryId,
            DateOnly date,
            long userId,
            DateTime now
        )
    {
        List<BikeGiftIssues> rows =
            await context
                .Set<BikeGiftIssues>()
                .Where(x => x.SalesInvoiceLineId == salesInvoiceLineId && x.Status != StatusCancelled)
                .ToListAsync();

        int given = 0;

        foreach (BikeGiftIssues row in rows.Where(x => x.Status == StatusIssued && x.GivenQuantity < x.Quantity))
        {
            row.GivenQuantity = row.Quantity;
            row.GivenDate = date;
            row.BikeDeliveryId = bikeDeliveryId;
            row.ModifiedBy = userId;
            row.ModifiedDate = now;

            given++;
        }

        return given;
    }


    public sealed class GiveResult
    {
        // Rows handed over now
        public int Given { get; set; }

        // Rows still waiting for stock
        public int Pending { get; set; }

        // The voucher of the gifts taken out of stock now ("" : none)
        public string VoucherNo { get; set; } = string.Empty;
    }


    //===========================================================
    // Bike Delivery (the day of the delivery, or later for a gift
    // that was still Pending) :
    //   a Pending gift the branch has now goes out of stock; its
    //   cost is a voucher of its own (GFI, ReferenceNo = the
    //   invoice : Dr Promotional Expenses / Cr the stock);
    //   every gift out of stock is marked Given.
    // Caller saves, inside its transaction.
    //===========================================================

    public static async Task<GiveResult>
        GiveForDeliveryAsync
        (
            AppDbContext context,
            IVoucherNumberService numbers,
            IVoucherPostingService posting,
            SalesInvoiceHeader header,
            long salesInvoiceLineId,
            long bikeDeliveryId,
            DateOnly date,
            long userId,
            DateTime now
        )
    {
        GiveResult result =
            new();

        List<BikeGiftIssues> rows =
            await context
                .Set<BikeGiftIssues>()
                .Where(x => x.SalesInvoiceLineId == salesInvoiceLineId && x.Status != StatusCancelled)
                .ToListAsync();

        if (rows.Count == 0)
        {
            return result;
        }

        List<BikeGiftIssues> waiting =
            rows.Where(x => x.Status == StatusPending).ToList();

        if (waiting.Count > 0)
        {
            List<VoucherPostingLine> journal =
                await IssueRowsAsync(context, header, waiting, date, string.Empty, userId, now);

            if (journal.Count > 0)
            {
                VoucherNumberDto number =
                    await numbers.NextAsync(AppCore.Domain.Platform.Accounting.VoucherTypes.BikeGiftIssue, header.BranchId, date);

                List<BikeGiftIssues> costed =
                    waiting.Where(x => x.Status == StatusIssued && x.CostAmount > 0m).ToList();

                foreach (BikeGiftIssues row in costed)
                {
                    row.VoucherNo = Limit(number.VoucherNo, 60);
                }

                await posting.PostAsync(
                    new VoucherPostingRequest
                    {
                        VoucherType = AppCore.Domain.Platform.Accounting.VoucherTypes.BikeGiftIssue,
                        VoucherId = costed[0].BikeGiftIssueId,
                        VoucherNo = number.VoucherNo,
                        VoucherDate = date,
                        BranchId = header.BranchId,
                        ReferenceNo = header.InvoiceNo ?? string.Empty,
                        Narration = Limit($"Gifts with the bike given after the invoice, sales invoice {header.InvoiceNo}", 300),
                        Lines = journal
                    },
                    userId);

                result.VoucherNo = number.VoucherNo;
            }
        }

        foreach (BikeGiftIssues row in rows.Where(x => x.Status == StatusIssued && x.GivenQuantity < x.Quantity))
        {
            row.GivenQuantity = row.Quantity;
            row.GivenDate = date;
            row.BikeDeliveryId = bikeDeliveryId;
            row.ModifiedBy = userId;
            row.ModifiedDate = now;

            result.Given++;
        }

        result.Pending = rows.Count(x => x.Status == StatusPending);

        return result;
    }


    //===========================================================
    // Accessories Delivery (owner 2026-12-01) : the chosen gifts
    // of a delivered bike are handed over on a date. A chosen
    // gift that is still Pending goes out of stock now (its cost :
    // a GFI voucher, as above); a chosen gift the branch cannot
    // fill refuses the whole hand-over. Caller saves, inside its
    // transaction.
    //===========================================================

    public static async Task<GiveResult>
        GiveSelectedAsync
        (
            AppDbContext context,
            IVoucherNumberService numbers,
            IVoucherPostingService posting,
            SalesInvoiceHeader header,
            long salesInvoiceLineId,
            long bikeDeliveryId,
            long accessoryDeliveryId,
            List<long> giftIssueIds,
            DateOnly date,
            long userId,
            DateTime now
        )
    {
        GiveResult result =
            new();

        List<BikeGiftIssues> all =
            await context
                .Set<BikeGiftIssues>()
                .Where(x => x.SalesInvoiceLineId == salesInvoiceLineId && x.Status != StatusCancelled)
                .OrderBy(x => x.BikeGiftIssueId)
                .ToListAsync();

        List<BikeGiftIssues> chosen =
            all
                .Where(x => giftIssueIds.Contains(x.BikeGiftIssueId) && x.GivenQuantity < x.Quantity)
                .ToList();

        if (chosen.Count == 0)
        {
            return result;
        }

        List<BikeGiftIssues> waiting =
            chosen.Where(x => x.Status == StatusPending).ToList();

        if (waiting.Count > 0)
        {
            List<VoucherPostingLine> journal =
                await IssueRowsAsync(context, header, waiting, date, string.Empty, userId, now);

            List<string> short_ =
                waiting.Where(x => x.Status == StatusPending).Select(x => x.ProductName).Distinct().ToList();

            if (short_.Count > 0)
            {
                throw new InvalidOperationException(
                    $"Not enough stock in the branch : {string.Join(", ", short_)}. Receive or transfer the stock first, or leave it out of this delivery.");
            }

            if (journal.Count > 0)
            {
                VoucherNumberDto number =
                    await numbers.NextAsync(AppCore.Domain.Platform.Accounting.VoucherTypes.BikeGiftIssue, header.BranchId, date);

                List<BikeGiftIssues> costed =
                    waiting.Where(x => x.Status == StatusIssued && x.CostAmount > 0m).ToList();

                foreach (BikeGiftIssues row in costed)
                {
                    row.VoucherNo = Limit(number.VoucherNo, 60);
                }

                await posting.PostAsync(
                    new VoucherPostingRequest
                    {
                        VoucherType = AppCore.Domain.Platform.Accounting.VoucherTypes.BikeGiftIssue,
                        VoucherId = costed[0].BikeGiftIssueId,
                        VoucherNo = number.VoucherNo,
                        VoucherDate = date,
                        BranchId = header.BranchId,
                        ReferenceNo = header.InvoiceNo ?? string.Empty,
                        Narration = Limit($"Gifts with the bike given after the invoice, sales invoice {header.InvoiceNo}", 300),
                        Lines = journal
                    },
                    userId);

                result.VoucherNo = number.VoucherNo;
            }
        }

        foreach (BikeGiftIssues row in chosen)
        {
            row.GivenQuantity = row.Quantity;
            row.GivenDate = date;
            row.BikeDeliveryId = bikeDeliveryId;
            row.AccessoryDeliveryId = accessoryDeliveryId;
            row.ModifiedBy = userId;
            row.ModifiedDate = now;

            result.Given++;
        }

        result.Pending = all.Count(x => x.GivenQuantity < x.Quantity);

        return result;
    }


    //===========================================================
    // Delivery undone : the hand-over is taken back (the gift is
    // still out of stock for the invoice; it is given again with
    // the next delivery). Caller saves.
    //===========================================================

    public static async Task
        UngiveForDeliveryAsync
        (
            AppDbContext context,
            long bikeDeliveryId,
            long userId,
            DateTime now
        )
    {
        List<BikeGiftIssues> rows =
            await context
                .Set<BikeGiftIssues>()
                .Where(x => x.BikeDeliveryId == bikeDeliveryId && x.Status != StatusCancelled)
                .ToListAsync();

        foreach (BikeGiftIssues row in rows)
        {
            row.GivenQuantity = 0m;
            row.GivenDate = null;
            row.BikeDeliveryId = null;
            row.AccessoryDeliveryId = null;
            row.ModifiedBy = userId;
            row.ModifiedDate = now;
        }
    }


    private sealed class Piece
    {
        public StockBatchesEntity Batch { get; init; } = null!;

        public long WarehouseId { get; init; }

        public decimal Left { get; set; }
    }
}
