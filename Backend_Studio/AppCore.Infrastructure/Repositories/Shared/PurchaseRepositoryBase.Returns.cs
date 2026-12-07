//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.Platform.Accounting;

using AppCore.Application.Procurement.Shared;

using AppCore.Domain.Common;

using AppCore.Domain.Entities.Procurement.Shared;

using static AppCore.Infrastructure.Repositories.Procurement.Shared.PurchaseOrderPricing;

using PostingLedgerCodes =
    AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes;

using SupplierProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.SupplierProfiles;

using MotorBikeUnitsEntity =
    AppCore.Domain.Entities.Procurement.MotorBikePurchase.MotorBikeUnits;

using StockBatchesEntity =
    AppCore.Domain.Platform.Inventory.StockBatches;

using StockMovementsEntity =
    AppCore.Domain.Platform.Inventory.StockMovements;

using VatRegisterEntity =
    AppCore.Domain.Platform.Inventory.VatRegister;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.Procurement.Shared;


//===============================================================
// Purchase Returns - MB / SP / AC (owner 2026-12-07; hand-written
// pages, NO Code Sync). Tables : PurchaseReturns_Engine.sql.
//
// One return = one POSTED purchase of the page's type. A line
// takes a quantity of a purchase line (MB : whole chassis) :
//   returnable = purchased (+ free) - returned - on other
//                returns not posted yet, and never more than the
//                purchase batch still has ON HAND in the
//                purchase's branch (stock in transit, sold,
//                issued or transferred away cannot be returned).
//
// Draft -> Approved -> Posted, or Cancelled (a posted return is
// final). Post On Approval of the purchase page posts at once.
//
// Posting, under the return number (PRMB / PRSP / PRAC), dated
// the Return Date :
//   Stock    out of the purchase's own batch at the batch's cost
//            in whole taka (the last pieces take what is left of
//            its value), movement "PurchaseReturn" per warehouse.
//   Journal  group 1 (one : many, debit first)
//              Dr Supplier            cost + claimed VAT
//              Cr Inventory           cost, per line
//              Cr VAT ledger          the claimed VAT
//            group 2, MB only : the campaign discount given back
//              Dr Campaign Discount / Cr Supplier
//            The bike's price card allowance needs no line : the
//            batch already carries the cost less the allowance.
//   VAT      a reversal row on the VAT register per VAT line.
//   Purchase ReturnedQuantity of the line goes up (the purchase
//            can no longer be cancelled).
//   Bikes    the chassis becomes "Returned".
// The return only lowers the supplier's due; money back from the
// supplier is a Receipt Voucher.
//===============================================================

public abstract partial class PurchaseRepositoryBase<THeader, TLine, TPoHeader, TPoLine>
{
    //===========================================================
    // Constants
    //===========================================================

    private const string ReturnEntityName =
        "PurchaseReturn";

    private const string MoveReturn =
        "PurchaseReturn";

    private const string UnitReturned =
        "Returned";

    private const string BatchClosedOut =
        "Closed";

    private string ReturnPrefix =>
        "PR" + Page.PageType;

    private string ReturnTitle =>
        "Purchase Return";


    //===========================================================
    // What is left of one purchase line
    //===========================================================

    private sealed class ReturnSourceLine
    {
        public TLine Line { get; set; } = new();

        public StockBatchesEntity? Batch { get; set; }

        public decimal Purchased { get; set; }

        public decimal Pending { get; set; }

        // On hand of the batch in the purchase's branch, by warehouse
        public Dictionary<long, decimal> OnHand { get; set; } = new();

        public decimal OnHandTotal =>
            OnHand.Values.Where(x => x > 0m).Sum();

        public decimal Returnable { get; set; }

        public string Note { get; set; } = string.Empty;

        // MB : the bikes of the line and the ones on other returns
        public List<MotorBikeUnitsEntity> Units { get; set; } = new();

        public HashSet<long> PendingUnits { get; set; } = new();
    }


    private static List<long> IdsOf
    (
        string? text
    )
    {
        return (text ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => long.TryParse(x, NumberStyles.None, CultureInfo.InvariantCulture, out long id) ? id : 0)
            .Where(x => x > 0)
            .Distinct()
            .ToList();
    }


    private static string DayText
    (
        DateOnly? date
    )
    {
        return date.HasValue
            ? date.Value.ToString(DateFormat, CultureInfo.InvariantCulture)
            : string.Empty;
    }


    private static DateOnly? DayOf
    (
        string? text
    )
    {
        return DateOnly.TryParseExact((text ?? string.Empty).Trim(), DateFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly day)
            ? day
            : null;
    }


    private bool UnitReturnable
    (
        MotorBikeUnitsEntity unit,
        THeader purchase
    )
    {
        return unit.Status == UnitInStock && unit.BranchId == purchase.BranchId && unit.WarehouseId.HasValue;
    }


    private async Task<List<ReturnSourceLine>>
        ReturnSourceAsync
        (
            THeader purchase,
            List<TLine> lines,
            long exceptReturnId,
            bool tracked
        )
    {
        IQueryable<StockBatchesEntity> batchQuery =
            _context
                .Set<StockBatchesEntity>()
                .Where
                (
                    x =>
                        x.SourceType == SourcePurchase
                        &&
                        x.SourceId == purchase.PurchaseId
                        &&
                        x.ProductType == Page.PageType
                );

        List<StockBatchesEntity> batches =
            tracked
                ? await batchQuery.ToListAsync()
                : await batchQuery.AsNoTracking().ToListAsync();

        List<long> batchIds =
            batches.Select(x => x.StockBatchId).ToList();

        var onHand =
            await _context
                .Set<StockMovementsEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        batchIds.Contains(x.StockBatchId)
                        &&
                        x.Bucket == BatchOnHand
                        &&
                        x.BranchId == purchase.BranchId
                        &&
                        x.WarehouseId != null
                )
                .GroupBy(x => new { x.StockBatchId, x.WarehouseId })
                .Select
                (
                    g =>
                        new
                        {
                            g.Key.StockBatchId,
                            g.Key.WarehouseId,
                            Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut)
                        }
                )
                .ToListAsync();

        var pending =
            await
            (
                from l in _context.PurchaseReturnLineRows.AsNoTracking()
                join r in _context.PurchaseReturnRows.AsNoTracking()
                    on l.PurchaseReturnId equals r.PurchaseReturnId
                where
                    r.PurchaseId == purchase.PurchaseId
                    &&
                    r.PageType == Page.PageType
                    &&
                    !r.IsDeleted
                    &&
                    (r.Status == StatusDraft || r.Status == StatusApproved)
                    &&
                    r.PurchaseReturnId != exceptReturnId
                select new { l.PurchaseLineId, l.Quantity, l.UnitIds }
            )
            .ToListAsync();

        List<MotorBikeUnitsEntity> units =
            new();

        if (Page.PageType == "MB")
        {
            IQueryable<MotorBikeUnitsEntity> unitQuery =
                _context
                    .Set<MotorBikeUnitsEntity>()
                    .Where(x => x.PurchaseId == purchase.PurchaseId && !x.IsDeleted);

            units =
                tracked
                    ? await unitQuery.ToListAsync()
                    : await unitQuery.AsNoTracking().ToListAsync();
        }

        List<ReturnSourceLine> result =
            new();

        foreach (TLine line in lines)
        {
            StockBatchesEntity? batch =
                batches.FirstOrDefault(x => x.SourceLineId == line.PurchaseLineId);

            ReturnSourceLine row =
                new()
                {
                    Line = line,
                    Batch = batch,
                    Purchased = line.Quantity + line.FreeQuantity,
                    Pending = pending.Where(x => x.PurchaseLineId == line.PurchaseLineId).Sum(x => x.Quantity),
                    Units = units.Where(x => x.PurchaseLineId == line.PurchaseLineId).OrderBy(x => x.ChassisNo).ToList(),
                    PendingUnits = pending.Where(x => x.PurchaseLineId == line.PurchaseLineId).SelectMany(x => IdsOf(x.UnitIds)).ToHashSet()
                };

            if (batch != null)
            {
                row.OnHand =
                    onHand
                        .Where(x => x.StockBatchId == batch.StockBatchId && x.WarehouseId.HasValue)
                        .ToDictionary(x => x.WarehouseId!.Value, x => x.Quantity);
            }

            decimal left =
                Math.Max(row.Purchased - line.ReturnedQuantity - row.Pending, 0m);

            decimal here =
                batch == null
                    ? 0m
                    : Math.Max(Math.Min(row.OnHandTotal, batch.QuantityOnHand), 0m);

            if (Page.PageType == "MB")
            {
                here =
                    Math.Min(
                        here,
                        row.Units.Count(x => UnitReturnable(x, purchase) && !row.PendingUnits.Contains(x.MotorBikeUnitId)));
            }

            row.Returnable =
                Math.Min(left, here);

            if (row.Returnable <= 0m)
            {
                row.Note =
                    left <= 0m
                        ? (row.Pending > 0m ? "On another return not posted yet" : "Fully returned")
                        : batch == null
                            ? "No stock batch"
                            : batch.QuantityInTransit > 0m && batch.QuantityOnHand <= 0m
                                ? "Not received yet"
                                : "Not on hand in this branch";
            }

            result.Add(row);
        }

        return result;
    }


    //===========================================================
    // Figures of one return line
    //   cost      : the exact share of what the purchase put into
    //               stock, by quantity, running (owner 2026-12-07 :
    //               2 of 10 bought at 4,545 go back at 909, not at
    //               2 x 455); the last pieces take what is left of
    //               the batch's value
    //   VAT       : the purchase line's VAT by quantity, running
    //               (the last piece takes the rest)
    //===========================================================

    private static decimal RunningShare
    (
        decimal total,
        decimal before,
        decimal quantity,
        decimal units
    )
    {
        if (total == 0m || !(units > 0m))
        {
            return 0m;
        }

        int digits =
            total == decimal.Truncate(total) ? 0 : 2;

        decimal done =
            before >= units
                ? total
                : decimal.Round(total * before / units, digits, MidpointRounding.AwayFromZero);

        decimal upTo =
            before + quantity >= units
                ? total
                : decimal.Round(total * (before + quantity) / units, digits, MidpointRounding.AwayFromZero);

        return Math.Max(upTo - done, 0m);
    }


    private static decimal ReturnCost
    (
        StockBatchesEntity batch,
        decimal returnedBefore,
        decimal quantity,
        decimal purchased
    )
    {
        decimal left =
            batch.QuantityOnHand + batch.QuantityInTransit;

        decimal value =
            Math.Max(batch.RemainingValue, 0m);

        return quantity >= left
            ? value
            : Math.Min(RunningShare(batch.TotalValue, returnedBefore, quantity, purchased), value);
    }


    // What one piece came into stock at (shown; the value is exact)
    private static decimal ExactUnitCost
    (
        StockBatchesEntity batch,
        decimal purchased
    )
    {
        return purchased > 0m
            ? decimal.Round(batch.TotalValue / purchased, 4, MidpointRounding.AwayFromZero)
            : batch.UnitCost;
    }


    private void FigureReturnLine
    (
        THeader purchase,
        ReturnSourceLine source,
        PurchaseReturnLines line
    )
    {
        TLine p =
            source.Line;

        StockBatchesEntity batch =
            source.Batch!;

        line.UnitCost = ExactUnitCost(batch, source.Purchased);

        line.CostAmount = ReturnCost(batch, p.ReturnedQuantity, line.Quantity, source.Purchased);

        line.VatRate = purchase.VatCharged ? p.VatRate : 0m;

        line.VatAmount =
            purchase.VatCharged
                ? RunningShare(p.VatAmount, p.ReturnedQuantity, line.Quantity, source.Purchased)
                : 0m;

        line.VatClaimed =
            p.VatClaimable ? line.VatAmount : 0m;

        line.LineTotal =
            line.CostAmount + line.VatClaimed;

        line.CampaignAmount =
            Page.PageType == "MB"
                ? Money(p.CampaignDiscount * line.Quantity)
                : 0m;

        line.StockBatchId = batch.StockBatchId;
    }


    private static void TotalReturn
    (
        PurchaseReturns entity,
        List<PurchaseReturnLines> lines
    )
    {
        entity.TotalQuantity = lines.Sum(x => x.Quantity);
        entity.TotalCost = lines.Sum(x => x.CostAmount);
        entity.TotalVat = lines.Sum(x => x.VatClaimed);
        entity.TotalAmount = lines.Sum(x => x.LineTotal);
        entity.TotalCampaign = lines.Sum(x => x.CampaignAmount);
    }


    //===========================================================
    // Normalise a save : date, reason and lines against what is
    // left of the purchase
    //===========================================================

    private sealed class ReturnInput
    {
        public DateOnly ReturnDate { get; set; }

        public VoucherPeriodDto Period { get; set; } = new();

        public string Reason { get; set; } = string.Empty;

        public string CreditNoteNo { get; set; } = string.Empty;

        public DateOnly? CreditNoteDate { get; set; }

        public List<PurchaseReturnLines> Lines { get; set; } = new();
    }


    private async Task<ReturnInput>
        NormalizeReturnAsync
        (
            SavePurchaseReturnDto dto,
            THeader purchase,
            long exceptReturnId,
            DateOnly? savedDate
        )
    {
        if (purchase.Status != StatusPosted)
        {
            throw new InvalidOperationException(
                $"Purchase {purchase.PurchaseNo} is {purchase.Status}; only a Posted purchase can be returned.");
        }

        DateOnly date =
            DayOf(dto.ReturnDate)
            ??
            throw new InvalidOperationException(
                "Return Date is required.");

        if (date < purchase.PurchaseDate)
        {
            throw new InvalidOperationException(
                $"The Return Date cannot be before the purchase date ({purchase.PurchaseDate:dd-MMM-yyyy}).");
        }

        await EnsureDateAllowedAsync(date, savedDate);

        ReturnInput input =
            new()
            {
                ReturnDate = date,
                Reason = Limit(dto.Reason, 500),
                CreditNoteNo = Limit(dto.CreditNoteNo, 100),
                CreditNoteDate = DayOf(dto.CreditNoteDate)
            };

        if (input.Reason.Length == 0)
        {
            throw new InvalidOperationException(
                "Reason of the return is required.");
        }

        input.Period =
            await _numberService.ResolvePeriodAsync(
                purchase.BranchId,
                date);

        await RequireBranchLineAsync(purchase.BranchId);

        List<SavePurchaseReturnLineDto> rows =
            (dto.Lines ?? new())
                .Where(x => x != null && (x.Quantity > 0m || (x.UnitIds != null && x.UnitIds.Count > 0)))
                .ToList();

        if (rows.Count == 0)
        {
            throw new InvalidOperationException(
                "Enter the quantity to return on at least one line.");
        }

        if (rows.GroupBy(x => x.PurchaseLineId).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException(
                "A purchase line is on the return twice.");
        }

        List<TLine> purchaseLines =
            await LinesOfAsync(purchase.PurchaseId);

        List<ReturnSourceLine> source =
            await ReturnSourceAsync(purchase, purchaseLines, exceptReturnId, false);

        int lineNo = 0;

        foreach (SavePurchaseReturnLineDto row in rows.OrderBy(x => purchaseLines.FindIndex(l => l.PurchaseLineId == x.PurchaseLineId)))
        {
            ReturnSourceLine? s =
                source.FirstOrDefault(x => x.Line.PurchaseLineId == row.PurchaseLineId);

            if (s == null)
            {
                throw new InvalidOperationException(
                    $"A line of the return is not on purchase {purchase.PurchaseNo}. Pick the purchase again.");
            }

            string label =
                $"Line {s.Line.LineNo} ({s.Line.ProductName})";

            decimal quantity =
                row.Quantity;

            List<long> unitIds =
                new();

            string chassis =
                string.Empty;

            if (Page.PageType == "MB")
            {
                unitIds =
                    (row.UnitIds ?? new()).Where(x => x > 0).Distinct().ToList();

                if (unitIds.Count == 0)
                {
                    throw new InvalidOperationException(
                        $"{label} : tick the chassis to return.");
                }

                List<MotorBikeUnitsEntity> picked =
                    s.Units.Where(x => unitIds.Contains(x.MotorBikeUnitId)).ToList();

                if (picked.Count != unitIds.Count)
                {
                    throw new InvalidOperationException(
                        $"{label} : a ticked chassis is not of this purchase line.");
                }

                foreach (MotorBikeUnitsEntity unit in picked)
                {
                    if (!UnitReturnable(unit, purchase))
                    {
                        throw new InvalidOperationException(
                            $"{label} : chassis {unit.ChassisNo} is {unit.Status}; only a bike in stock in this branch can be returned.");
                    }

                    if (s.PendingUnits.Contains(unit.MotorBikeUnitId))
                    {
                        throw new InvalidOperationException(
                            $"{label} : chassis {unit.ChassisNo} is on another return that is not posted yet.");
                    }
                }

                quantity = picked.Count;

                chassis = string.Join(", ", picked.Select(x => x.ChassisNo));
            }
            else if (!(quantity > 0m) || !IsMoney(quantity))
            {
                throw new InvalidOperationException(
                    $"{label} : the quantity must be more than 0 with at most 2 decimals.");
            }

            if (quantity > s.Returnable)
            {
                throw new InvalidOperationException(
                    s.Returnable > 0m
                        ? $"{label} : only {s.Returnable:0.##} {s.Line.Unit} can be returned (purchased {s.Purchased:0.##}, returned {s.Line.ReturnedQuantity:0.##}, on other returns {s.Pending:0.##}, on hand here {s.OnHandTotal:0.##})."
                        : $"{label} : nothing can be returned. {s.Note}.");
            }

            lineNo++;

            PurchaseReturnLines line =
                new()
                {
                    LineNo = lineNo,
                    PurchaseLineId = s.Line.PurchaseLineId,
                    PurchaseLineNo = s.Line.LineNo,
                    ProductType = s.Line.ProductType,
                    ProductId = s.Line.ProductId,
                    ProductCode = s.Line.ProductCode,
                    ProductName = s.Line.ProductName,
                    Unit = s.Line.Unit,
                    PurchasedQuantity = s.Purchased,
                    Quantity = quantity,
                    TakenFrom = string.Empty,
                    UnitIds = string.Join(",", unitIds),
                    ChassisNos = chassis,
                    ShortNotes = Limit(row.ShortNotes, 200)
                };

            FigureReturnLine(purchase, s, line);

            input.Lines.Add(line);
        }

        return input;
    }


    //===========================================================
    // Load / history
    //===========================================================

    private async Task<PurchaseReturns>
        LoadReturnAsync
        (
            Guid publicId
        )
    {
        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"PurchaseReturns\" WHERE \"PublicId\" = {0} FOR UPDATE",
            publicId);

        return await _context
            .PurchaseReturnRows
            .FirstOrDefaultAsync
            (
                x =>
                    x.PublicId == publicId
                    &&
                    x.PageType == Page.PageType
                    &&
                    !x.IsDeleted
            )
            ??
            throw new KeyNotFoundException(
                "Purchase return not found.");
    }


    private static void RequireReturnStatus
    (
        PurchaseReturns entity,
        string action,
        params string[] statuses
    )
    {
        if (!statuses.Contains(entity.Status))
        {
            throw new InvalidOperationException(
                $"Return {entity.ReturnNo} is {entity.Status}; only a {string.Join(" or ", statuses)} return can be {action}.");
        }
    }


    private void AddReturnHistory
    (
        PurchaseReturns entity,
        string activityType,
        string verb,
        long userId,
        DateTime now,
        string extra = ""
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ModuleName,
                EntityName = $"{ReturnEntityName}{entity.PageType}",
                EntityId = entity.PurchaseReturnId,
                ActivityType = activityType,
                ActivityTitle = $"{ReturnTitle} {verb}",
                ActivityDescription =
                    $"{ReturnTitle} {entity.ReturnNo} (purchase {entity.PurchaseNo}, {entity.SupplierName}, {entity.TotalAmount:N2}) {verb.ToLowerInvariant()}.{(string.IsNullOrWhiteSpace(extra) ? string.Empty : " " + extra)}",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }


    private void ApplyReturn
    (
        PurchaseReturns entity,
        THeader purchase,
        ReturnInput input
    )
    {
        entity.PageType = Page.PageType;
        entity.ReturnDate = input.ReturnDate;
        entity.BranchId = input.Period.BranchId;
        entity.BranchCode = input.Period.BranchCode;
        entity.BranchName = input.Period.BranchName;
        entity.FinancialYearId = input.Period.FinancialYearId;
        entity.PurchaseId = purchase.PurchaseId;
        entity.PurchaseNo = purchase.PurchaseNo;
        entity.PurchaseDate = purchase.PurchaseDate;
        entity.SupplierCode = purchase.SupplierCode;
        entity.SupplierName = purchase.SupplierName;
        entity.SupplierInvoiceNo = purchase.SupplierInvoiceNo;
        entity.MushakNo = purchase.MushakNo;
        entity.CreditNoteNo = input.CreditNoteNo;
        entity.CreditNoteDate = input.CreditNoteDate;
        entity.Reason = input.Reason;

        TotalReturn(entity, input.Lines);
    }


    private async Task
        ReplaceReturnLinesAsync
        (
            PurchaseReturns entity,
            ReturnInput input
        )
    {
        List<PurchaseReturnLines> old =
            await _context
                .PurchaseReturnLineRows
                .Where(x => x.PurchaseReturnId == entity.PurchaseReturnId)
                .ToListAsync();

        _context.PurchaseReturnLineRows.RemoveRange(old);

        foreach (PurchaseReturnLines line in input.Lines)
        {
            line.PurchaseReturnId = entity.PurchaseReturnId;

            _context.PurchaseReturnLineRows.Add(line);
        }
    }


    private static PurchaseReturnSavedDto SavedOf
    (
        PurchaseReturns entity
    )
    {
        return new PurchaseReturnSavedDto
        {
            PurchaseReturnId = entity.PurchaseReturnId,
            PublicId = entity.PublicId,
            ReturnNo = entity.ReturnNo,
            Status = entity.Status
        };
    }


    //===========================================================
    // Reads
    //===========================================================

    public async Task<PurchaseReturnSwitchesDto>
        GetReturnSwitchesAsync
        (
            long branchId
        )
    {
        string branchName =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x => x.BranchId == branchId)
                .OrderByDescending(x => x.PurchaseId)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        return new PurchaseReturnSwitchesDto
        {
            PostOnApproval = await IsSwitchOnAsync(Page.SwitchPostOnApproval, false),
            BranchId = branchId,
            BranchName = branchName,
            Today = DayText(BusinessToday()),
            BranchProblem = await BranchLineProblemAsync(branchId) ?? string.Empty
        };
    }


    public async Task<List<PurchaseReturnSourceDto>>
        FindReturnPurchasesAsync
        (
            string? search,
            long branchId
        )
    {
        string text =
            (search ?? string.Empty).Trim();

        IQueryable<THeader> query =
            _context
                .Set<THeader>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.Status == StatusPosted
                        &&
                        x.BranchId == branchId
                        &&
                        _context.Set<TLine>().Any(l => l.PurchaseId == x.PurchaseId && l.Quantity + l.FreeQuantity > l.ReturnedQuantity)
                );

        if (text.Length > 0)
        {
            string like =
                $"%{text}%";

            query =
                query.Where
                (
                    x =>
                        EF.Functions.ILike(x.PurchaseNo, like)
                        ||
                        EF.Functions.ILike(x.SupplierName, like)
                        ||
                        EF.Functions.ILike(x.SupplierInvoiceNo, like)
                        ||
                        EF.Functions.ILike(x.MushakNo, like)
                );
        }

        var rows =
            await query
                .OrderByDescending(x => x.PurchaseDate)
                .ThenByDescending(x => x.PurchaseId)
                .Take(50)
                .Select
                (
                    x =>
                        new
                        {
                            x.PublicId,
                            x.PurchaseNo,
                            x.PurchaseDate,
                            x.SupplierName,
                            x.SupplierInvoiceNo,
                            x.MushakNo,
                            x.TotalPayable,
                            Left = _context.Set<TLine>().Where(l => l.PurchaseId == x.PurchaseId).Sum(l => l.Quantity + l.FreeQuantity - l.ReturnedQuantity)
                        }
                )
                .ToListAsync();

        return rows
            .Select
            (
                x =>
                    new PurchaseReturnSourceDto
                    {
                        PublicId = x.PublicId,
                        PurchaseNo = x.PurchaseNo,
                        PurchaseDate = DayText(x.PurchaseDate),
                        SupplierName = x.SupplierName,
                        SupplierInvoiceNo = x.SupplierInvoiceNo,
                        MushakNo = x.MushakNo,
                        TotalPayable = x.TotalPayable,
                        Returnable = x.Left
                    }
            )
            .ToList();
    }


    public async Task<PurchaseReturnSourceDetailDto>
        GetReturnPurchaseAsync
        (
            Guid purchasePublicId,
            Guid? exceptReturn
        )
    {
        THeader purchase =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.PublicId == purchasePublicId && !x.IsDeleted)
            ??
            throw new KeyNotFoundException(
                "Purchase not found.");

        long exceptId =
            exceptReturn.HasValue
                ? await _context
                    .PurchaseReturnRows
                    .AsNoTracking()
                    .Where(x => x.PublicId == exceptReturn.Value)
                    .Select(x => x.PurchaseReturnId)
                    .FirstOrDefaultAsync()
                : 0;

        List<TLine> lines =
            await _context
                .Set<TLine>()
                .AsNoTracking()
                .Where(x => x.PurchaseId == purchase.PurchaseId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        List<ReturnSourceLine> source =
            await ReturnSourceAsync(purchase, lines, exceptId, false);

        return new PurchaseReturnSourceDetailDto
        {
            PublicId = purchase.PublicId,
            PurchaseNo = purchase.PurchaseNo,
            PurchaseDate = DayText(purchase.PurchaseDate),
            SupplierCode = purchase.SupplierCode,
            SupplierName = purchase.SupplierName,
            SupplierInvoiceNo = purchase.SupplierInvoiceNo,
            MushakNo = purchase.MushakNo,
            BranchName = purchase.BranchName,
            TotalPayable = purchase.TotalPayable,
            VatCharged = purchase.VatCharged,
            Lines =
                source
                    .Select
                    (
                        s =>
                            new PurchaseReturnSourceLineDto
                            {
                                PurchaseLineId = s.Line.PurchaseLineId,
                                LineNo = s.Line.LineNo,
                                ProductCode = s.Line.ProductCode,
                                ProductName = s.Line.ProductName,
                                Unit = s.Line.Unit,
                                Purchased = s.Purchased,
                                Returned = s.Line.ReturnedQuantity,
                                Pending = s.Pending,
                                OnHand = s.OnHandTotal,
                                InTransit = s.Batch?.QuantityInTransit ?? 0m,
                                Returnable = s.Returnable,
                                UnitCost = s.Batch == null ? 0m : ExactUnitCost(s.Batch, s.Purchased),
                                VatRate = purchase.VatCharged ? s.Line.VatRate : 0m,
                                VatPerUnit =
                                    purchase.VatCharged && s.Line.VatClaimable && s.Purchased > 0m
                                        ? decimal.Round(s.Line.VatAmount / s.Purchased, 4, MidpointRounding.AwayFromZero)
                                        : 0m,
                                Note = s.Note,
                                Units =
                                    s.Units
                                        .Select
                                        (
                                            u =>
                                                new PurchaseReturnUnitDto
                                                {
                                                    MotorBikeUnitId = u.MotorBikeUnitId,
                                                    ChassisNo = u.ChassisNo,
                                                    EngineNo = u.EngineNo,
                                                    Status = u.Status,
                                                    Returnable = UnitReturnable(u, purchase) && !s.PendingUnits.Contains(u.MotorBikeUnitId),
                                                    Note =
                                                        s.PendingUnits.Contains(u.MotorBikeUnitId)
                                                            ? "On another return"
                                                            : UnitReturnable(u, purchase)
                                                                ? string.Empty
                                                                : u.Status == UnitInStock ? "Not in this branch" : u.Status
                                                }
                                        )
                                        .ToList()
                            }
                    )
                    .ToList()
        };
    }


    private static PurchaseReturnDto ReturnDtoOf
    (
        PurchaseReturns x,
        Guid purchasePublicId,
        int lineCount
    )
    {
        return new PurchaseReturnDto
        {
            PurchaseReturnId = x.PurchaseReturnId,
            PublicId = x.PublicId,
            PageType = x.PageType,
            ReturnNo = x.ReturnNo,
            ReturnDate = DayText(x.ReturnDate),
            BranchId = x.BranchId,
            BranchName = x.BranchName,
            PurchasePublicId = purchasePublicId,
            PurchaseNo = x.PurchaseNo,
            PurchaseDate = DayText(x.PurchaseDate),
            SupplierCode = x.SupplierCode,
            SupplierName = x.SupplierName,
            SupplierInvoiceNo = x.SupplierInvoiceNo,
            MushakNo = x.MushakNo,
            CreditNoteNo = x.CreditNoteNo,
            CreditNoteDate = DayText(x.CreditNoteDate),
            Reason = x.Reason,
            TotalQuantity = x.TotalQuantity,
            TotalCost = x.TotalCost,
            TotalVat = x.TotalVat,
            TotalAmount = x.TotalAmount,
            TotalCampaign = x.TotalCampaign,
            Status = x.Status,
            VoucherNo = x.VoucherNo,
            CancelReason = x.CancelReason,
            CreatedDate = x.CreatedDate.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture),
            PostedDate = x.PostedDate.HasValue ? x.PostedDate.Value.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture) : string.Empty,
            LineCount = lineCount
        };
    }


    public async Task<List<PurchaseReturnDto>>
        GetReturnsAsync
        (
            long branchId,
            string? from,
            string? to,
            string? search
        )
    {
        string text =
            (search ?? string.Empty).Trim();

        IQueryable<PurchaseReturns> query =
            _context
                .PurchaseReturnRows
                .AsNoTracking()
                .Where(x => x.PageType == Page.PageType && !x.IsDeleted && x.BranchId == branchId);

        if (text.Length > 0)
        {
            // A search looks through every date
            string like =
                $"%{text}%";

            query =
                query.Where
                (
                    x =>
                        EF.Functions.ILike(x.ReturnNo, like)
                        ||
                        EF.Functions.ILike(x.PurchaseNo, like)
                        ||
                        EF.Functions.ILike(x.SupplierName, like)
                        ||
                        EF.Functions.ILike(x.CreditNoteNo, like)
                        ||
                        EF.Functions.ILike(x.Reason, like)
                );
        }
        else
        {
            DateOnly? fromDay = DayOf(from);

            DateOnly? toDay = DayOf(to);

            if (fromDay.HasValue)
            {
                query = query.Where(x => x.Status == StatusDraft || x.ReturnDate >= fromDay.Value);
            }

            if (toDay.HasValue)
            {
                query = query.Where(x => x.Status == StatusDraft || x.ReturnDate <= toDay.Value);
            }
        }

        var rows =
            await query
                .OrderByDescending(x => x.ReturnDate)
                .ThenByDescending(x => x.PurchaseReturnId)
                .Take(1000)
                .Select
                (
                    x =>
                        new
                        {
                            Row = x,
                            Lines = _context.PurchaseReturnLineRows.Count(l => l.PurchaseReturnId == x.PurchaseReturnId),
                            PurchasePublicId = _context.Set<THeader>().Where(p => p.PurchaseId == x.PurchaseId).Select(p => p.PublicId).FirstOrDefault()
                        }
                )
                .ToListAsync();

        return rows
            .Select(x => ReturnDtoOf(x.Row, x.PurchasePublicId, x.Lines))
            .ToList();
    }


    public async Task<PurchaseReturnDto?>
        GetReturnAsync
        (
            Guid publicId
        )
    {
        PurchaseReturns? entity =
            await _context
                .PurchaseReturnRows
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.PublicId == publicId && x.PageType == Page.PageType && !x.IsDeleted);

        if (entity == null)
        {
            return null;
        }

        List<PurchaseReturnLines> lines =
            await _context
                .PurchaseReturnLineRows
                .AsNoTracking()
                .Where(x => x.PurchaseReturnId == entity.PurchaseReturnId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        Guid purchasePublicId =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x => x.PurchaseId == entity.PurchaseId)
                .Select(x => x.PublicId)
                .FirstOrDefaultAsync();

        PurchaseReturnDto dto =
            ReturnDtoOf(entity, purchasePublicId, lines.Count);

        // Who entered and who posted it (the view shows the names)
        List<long> userIds =
            new[] { (long?)entity.CreatedBy, entity.PostedBy }
                .Where(x => x.HasValue && x.Value > 0)
                .Select(x => x!.Value)
                .Distinct()
                .ToList();

        Dictionary<long, string> users =
            (await _context.Set<AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile>()
                .AsNoTracking()
                .Where(u => userIds.Contains(u.UserProfileId))
                .Select(u => new { u.UserProfileId, u.DisplayName, u.FullName, u.UserName })
                .ToListAsync())
            .ToDictionary(
                u => u.UserProfileId,
                u => !string.IsNullOrWhiteSpace(u.DisplayName)
                    ? u.DisplayName!
                    : !string.IsNullOrWhiteSpace(u.FullName)
                        ? u.FullName!
                        : u.UserName ?? string.Empty);

        dto.CreatedByName =
            users.GetValueOrDefault(entity.CreatedBy, string.Empty);

        dto.PostedByName =
            entity.PostedBy.HasValue
                ? users.GetValueOrDefault(entity.PostedBy.Value, string.Empty)
                : string.Empty;

        dto.Lines =
            lines
                .Select
                (
                    x =>
                        new PurchaseReturnLineDto
                        {
                            PurchaseReturnLineId = x.PurchaseReturnLineId,
                            LineNo = x.LineNo,
                            PurchaseLineId = x.PurchaseLineId,
                            PurchaseLineNo = x.PurchaseLineNo,
                            ProductCode = x.ProductCode,
                            ProductName = x.ProductName,
                            Unit = x.Unit,
                            PurchasedQuantity = x.PurchasedQuantity,
                            Quantity = x.Quantity,
                            UnitCost = x.UnitCost,
                            CostAmount = x.CostAmount,
                            VatRate = x.VatRate,
                            VatAmount = x.VatAmount,
                            VatClaimed = x.VatClaimed,
                            LineTotal = x.LineTotal,
                            CampaignAmount = x.CampaignAmount,
                            UnitIds = IdsOf(x.UnitIds),
                            ChassisNos = x.ChassisNos,
                            ShortNotes = x.ShortNotes
                        }
                )
                .ToList();

        return dto;
    }


    //===========================================================
    // Create / Update (Draft)
    //===========================================================

    public async Task<PurchaseReturnSavedDto>
        CreateReturnAsync
        (
            SavePurchaseReturnDto dto,
            long branchId,
            long userId
        )
    {
        long purchaseId =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x => x.PublicId == dto.PurchasePublicId && !x.IsDeleted)
                .Select(x => x.PurchaseId)
                .FirstOrDefaultAsync();

        if (purchaseId <= 0)
        {
            throw new InvalidOperationException(
                "Pick the purchase to return from.");
        }

        PurchaseReturns entity =
            new()
            {
                Status = StatusDraft,
                VoucherNo = string.Empty,
                CancelReason = string.Empty,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        await InTransactionAsync(
            async () =>
            {
                THeader purchase =
                    await LoadAsync(purchaseId);

                if (purchase.BranchId != branchId)
                {
                    throw new InvalidOperationException(
                        $"Purchase {purchase.PurchaseNo} is of {purchase.BranchName}. Switch to that branch to return it.");
                }

                ReturnInput input =
                    await NormalizeReturnAsync(dto, purchase, 0, null);

                ApplyReturn(entity, purchase, input);

                VoucherNumberDto number =
                    await _numberService.NextAsync(
                        ReturnPrefix,
                        input.Period.BranchId,
                        input.ReturnDate);

                entity.ReturnNo =
                    number.VoucherNo;

                _context.PurchaseReturnRows.Add(entity);

                await _context.SaveChangesAsync();

                await ReplaceReturnLinesAsync(entity, input);

                AddReturnHistory(entity, "Create", "Created", userId, entity.CreatedDate);

                await _context.SaveChangesAsync();
            });

        return SavedOf(entity);
    }


    public async Task<PurchaseReturnSavedDto>
        UpdateReturnAsync
        (
            Guid publicId,
            SavePurchaseReturnDto dto,
            long userId
        )
    {
        PurchaseReturns? saved = null;

        await InTransactionAsync(
            async () =>
            {
                PurchaseReturns entity =
                    await LoadReturnAsync(publicId);

                RequireReturnStatus(entity, "edited", StatusDraft);

                THeader purchase =
                    await LoadAsync(entity.PurchaseId);

                ReturnInput input =
                    await NormalizeReturnAsync(dto, purchase, entity.PurchaseReturnId, entity.ReturnDate);

                string expectedStart =
                    $"{ReturnPrefix}-{input.Period.BranchDigits}-{input.Period.FinancialYearCode}-{input.Period.PeriodMonth:D2}-";

                if (!entity.ReturnNo.StartsWith(expectedStart, StringComparison.Ordinal))
                {
                    VoucherNumberDto number =
                        await _numberService.NextAsync(
                            ReturnPrefix,
                            input.Period.BranchId,
                            input.ReturnDate);

                    entity.ReturnNo =
                        number.VoucherNo;
                }

                ApplyReturn(entity, purchase, input);

                DateTime now =
                    DateTime.UtcNow;

                entity.ModifiedBy = userId;
                entity.ModifiedDate = now;

                await ReplaceReturnLinesAsync(entity, input);

                AddReturnHistory(entity, "Update", "Updated", userId, now);

                await _context.SaveChangesAsync();

                saved = entity;
            });

        return SavedOf(saved!);
    }


    //===========================================================
    // Approve / Return to Draft / Post / Cancel / Delete
    //===========================================================

    public async Task<PurchaseReturnSavedDto>
        ApproveReturnAsync
        (
            Guid publicId,
            long userId
        )
    {
        PurchaseReturns? saved = null;

        await InTransactionAsync(
            async () =>
            {
                PurchaseReturns entity =
                    await LoadReturnAsync(publicId);

                RequireReturnStatus(entity, "approved", StatusDraft);

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = StatusApproved;
                entity.ApprovedBy = userId;
                entity.ApprovedDate = now;
                entity.ModifiedBy = userId;
                entity.ModifiedDate = now;

                if (await IsSwitchOnAsync(Page.SwitchPostOnApproval, false))
                {
                    await PostReturnCoreAsync(entity, userId, now, "Approved and posted");
                }
                else
                {
                    // What is left is checked now as well (it is
                    // checked again on posting)
                    await CheckReturnLeftAsync(entity);

                    AddReturnHistory(entity, "Approve", "Approved", userId, now);
                }

                await _context.SaveChangesAsync();

                saved = entity;
            });

        return SavedOf(saved!);
    }


    public async Task
        ReturnToDraftReturnAsync
        (
            Guid publicId,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                PurchaseReturns entity =
                    await LoadReturnAsync(publicId);

                RequireReturnStatus(entity, "sent back to draft", StatusApproved);

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = StatusDraft;
                entity.ApprovedBy = null;
                entity.ApprovedDate = null;
                entity.ModifiedBy = userId;
                entity.ModifiedDate = now;

                AddReturnHistory(entity, "Return", "Returned to draft", userId, now);

                await _context.SaveChangesAsync();
            });
    }


    public async Task<PurchaseReturnSavedDto>
        PostReturnAsync
        (
            Guid publicId,
            long userId
        )
    {
        PurchaseReturns? saved = null;

        await InTransactionAsync(
            async () =>
            {
                PurchaseReturns entity =
                    await LoadReturnAsync(publicId);

                RequireReturnStatus(entity, "posted", StatusApproved);

                await PostReturnCoreAsync(entity, userId, DateTime.UtcNow, "Posted");

                await _context.SaveChangesAsync();

                saved = entity;
            });

        return SavedOf(saved!);
    }


    public async Task
        CancelReturnAsync
        (
            Guid publicId,
            CancelPurchaseReturnDto dto,
            long userId
        )
    {
        string reason =
            Limit(dto.Reason, 500);

        if (reason.Length == 0)
        {
            throw new InvalidOperationException(
                "Cancel reason is required.");
        }

        await InTransactionAsync(
            async () =>
            {
                PurchaseReturns entity =
                    await LoadReturnAsync(publicId);

                if (entity.Status == StatusPosted)
                {
                    throw new InvalidOperationException(
                        $"Return {entity.ReturnNo} is posted : a posted purchase return is final. Buy the goods again on a new purchase.");
                }

                RequireReturnStatus(entity, "cancelled", StatusDraft, StatusApproved);

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = StatusCancelled;
                entity.CancelReason = reason;
                entity.CancelledBy = userId;
                entity.CancelledDate = now;
                entity.ModifiedBy = userId;
                entity.ModifiedDate = now;

                AddReturnHistory(entity, "Cancel", "Cancelled", userId, now, $"Reason : {reason}");

                await _context.SaveChangesAsync();
            });
    }


    public async Task
        DeleteReturnAsync
        (
            Guid publicId,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                PurchaseReturns entity =
                    await LoadReturnAsync(publicId);

                RequireReturnStatus(entity, "deleted", StatusDraft);

                DateTime now =
                    DateTime.UtcNow;

                entity.IsDeleted = true;
                entity.DeletedBy = userId;
                entity.DeletedDate = now;

                AddReturnHistory(entity, "Delete", "Deleted", userId, now);

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // What is left, for an approve without posting
    //===========================================================

    private async Task
        CheckReturnLeftAsync
        (
            PurchaseReturns entity
        )
    {
        THeader purchase =
            await LoadAsync(entity.PurchaseId);

        if (purchase.Status != StatusPosted)
        {
            throw new InvalidOperationException(
                $"Purchase {purchase.PurchaseNo} is {purchase.Status}; the return cannot go on.");
        }

        List<TLine> purchaseLines =
            await LinesOfAsync(purchase.PurchaseId);

        List<ReturnSourceLine> source =
            await ReturnSourceAsync(purchase, purchaseLines, entity.PurchaseReturnId, false);

        List<PurchaseReturnLines> lines =
            await _context
                .PurchaseReturnLineRows
                .AsNoTracking()
                .Where(x => x.PurchaseReturnId == entity.PurchaseReturnId)
                .ToListAsync();

        foreach (PurchaseReturnLines line in lines)
        {
            ReturnSourceLine? s =
                source.FirstOrDefault(x => x.Line.PurchaseLineId == line.PurchaseLineId);

            if (s == null || line.Quantity > s.Returnable)
            {
                throw new InvalidOperationException(
                    $"Line {line.LineNo} ({line.ProductName}) : only {(s?.Returnable ?? 0m):0.##} {line.Unit} can be returned now. Send the return back to draft and correct it.");
            }
        }
    }


    //===========================================================
    // Post : stock out of the purchase's batch, journal, VAT
    // register, purchase line, bikes. Runs inside the caller's
    // transaction; the caller saves.
    //===========================================================

    private async Task
        PostReturnCoreAsync
        (
            PurchaseReturns entity,
            long userId,
            DateTime now,
            string verb
        )
    {
        THeader purchase =
            await LoadAsync(entity.PurchaseId);

        if (purchase.Status != StatusPosted)
        {
            throw new InvalidOperationException(
                $"Purchase {purchase.PurchaseNo} is {purchase.Status}; only a Posted purchase can be returned.");
        }

        await RequireBranchLineAsync(entity.BranchId);

        // The year must still be open on the Return Date
        await _numberService.ResolvePeriodAsync(
            entity.BranchId,
            entity.ReturnDate);

        List<PurchaseReturnLines> lines =
            await _context
                .PurchaseReturnLineRows
                .Where(x => x.PurchaseReturnId == entity.PurchaseReturnId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        if (lines.Count == 0)
        {
            throw new InvalidOperationException(
                $"Return {entity.ReturnNo} has no lines.");
        }

        List<TLine> purchaseLines =
            await LinesOfAsync(purchase.PurchaseId);

        List<ReturnSourceLine> source =
            await ReturnSourceAsync(purchase, purchaseLines, entity.PurchaseReturnId, true);

        SupplierProfilesEntity supplier =
            await _context
                .Set<SupplierProfilesEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.SupplierCode == entity.SupplierCode)
            ??
            throw new InvalidOperationException(
                $"Supplier {entity.SupplierCode} was not found.");

        string payableLedger =
            (supplier.PayableLedgerCode ?? string.Empty).Trim();

        if (payableLedger.Length == 0)
        {
            throw new InvalidOperationException(
                $"Supplier '{supplier.DisplayName}' has no payable ledger (Supplier Profiles).");
        }

        string narration =
            Limit(
                WithTyped(
                    $"Purchase return to {entity.SupplierName}, purchase {entity.PurchaseNo}"
                    + (entity.CreditNoteNo.Length > 0 ? $", credit note {entity.CreditNoteNo}" : string.Empty),
                    entity.Reason),
                500);

        List<VoucherPostingLine> credits =
            new();

        Dictionary<string, decimal> vatByLedger =
            new(StringComparer.OrdinalIgnoreCase);

        foreach (PurchaseReturnLines line in lines)
        {
            ReturnSourceLine? s =
                source.FirstOrDefault(x => x.Line.PurchaseLineId == line.PurchaseLineId);

            string label =
                $"Line {line.LineNo} ({line.ProductName})";

            if (s == null || s.Batch == null)
            {
                throw new InvalidOperationException(
                    $"{label} : its purchase line or stock batch was not found.");
            }

            if (line.Quantity > s.Returnable)
            {
                throw new InvalidOperationException(
                    $"{label} : only {s.Returnable:0.##} {line.Unit} can be returned now (on hand here {s.OnHandTotal:0.##}). Send the return back to draft and correct it.");
            }

            StockBatchesEntity batch =
                s.Batch;

            //===================================================
            // Where the stock leaves from
            //===================================================

            List<(long WarehouseId, decimal Quantity)> takes =
                new();

            List<MotorBikeUnitsEntity> bikes =
                new();

            if (Page.PageType == "MB")
            {
                List<long> unitIds =
                    IdsOf(line.UnitIds);

                bikes =
                    s.Units.Where(x => unitIds.Contains(x.MotorBikeUnitId)).ToList();

                if (bikes.Count != unitIds.Count || bikes.Count != line.Quantity)
                {
                    throw new InvalidOperationException(
                        $"{label} : the ticked chassis do not match the quantity. Send the return back to draft and save it again.");
                }

                foreach (MotorBikeUnitsEntity bike in bikes)
                {
                    if (!UnitReturnable(bike, purchase))
                    {
                        throw new InvalidOperationException(
                            $"{label} : chassis {bike.ChassisNo} is {bike.Status}; only a bike in stock in this branch can be returned.");
                    }
                }

                takes =
                    bikes
                        .GroupBy(x => x.WarehouseId!.Value)
                        .Select(g => (g.Key, (decimal)g.Count()))
                        .ToList();

                foreach ((long warehouseId, decimal quantity) in takes)
                {
                    if (s.OnHand.GetValueOrDefault(warehouseId) < quantity)
                    {
                        throw new InvalidOperationException(
                            $"{label} : the stock of the warehouse does not hold the ticked bikes. Check the Motor Bike Stock.");
                    }
                }
            }
            else
            {
                decimal need =
                    line.Quantity;

                foreach (KeyValuePair<long, decimal> place in s.OnHand.Where(x => x.Value > 0m).OrderByDescending(x => x.Value))
                {
                    if (need <= 0m)
                    {
                        break;
                    }

                    decimal take =
                        Math.Min(need, place.Value);

                    takes.Add((place.Key, take));

                    need -= take;
                }

                if (need > 0m)
                {
                    throw new InvalidOperationException(
                        $"{label} : {need:0.##} {line.Unit} are not on hand in this branch.");
                }
            }

            //===================================================
            // Figures (again, as of now) and stock out
            //===================================================

            FigureReturnLine(purchase, s, line);

            line.TakenFrom =
                "[" + string.Join(",", takes.Select(x => $"{{\"w\":{x.WarehouseId},\"q\":{x.Quantity.ToString(CultureInfo.InvariantCulture)}}}")) + "]";

            decimal valueLeft =
                line.CostAmount;

            decimal quantityLeft =
                line.Quantity;

            foreach ((long warehouseId, decimal quantity) in takes)
            {
                quantityLeft -= quantity;

                decimal value =
                    quantityLeft <= 0m
                        ? valueLeft
                        : Math.Min(decimal.Round(quantity * batch.UnitCost, 0, MidpointRounding.AwayFromZero), valueLeft);

                valueLeft -= value;

                _context.Set<StockMovementsEntity>().Add(
                    new StockMovementsEntity
                    {
                        StockBatchId = batch.StockBatchId,
                        ProductType = batch.ProductType,
                        ProductId = batch.ProductId,
                        BranchId = entity.BranchId,
                        WarehouseId = warehouseId,
                        Bucket = BatchOnHand,
                        MovementType = MoveReturn,
                        QuantityIn = 0m,
                        QuantityOut = quantity,
                        UnitCost = batch.UnitCost,
                        Value = value,
                        DocumentType = ReturnPrefix,
                        DocumentId = entity.PurchaseReturnId,
                        DocumentLineId = line.PurchaseReturnLineId,
                        DocumentNo = entity.ReturnNo,
                        DocumentDate = entity.ReturnDate,
                        IsReversal = false,
                        Narration = Limit(narration, 300),
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }

            batch.QuantityOnHand -= line.Quantity;
            batch.QuantityOut += line.Quantity;
            batch.RemainingValue -= line.CostAmount;

            if (batch.QuantityOnHand + batch.QuantityInTransit <= 0m)
            {
                batch.Status = BatchClosedOut;
            }

            batch.ModifiedBy = userId;
            batch.ModifiedDate = now;

            // Running figures of the next line of the same purchase
            // line are not needed : one purchase line is on a return
            // once. The purchase line remembers what went back.
            decimal returnedBefore =
                s.Line.ReturnedQuantity;

            s.Line.ReturnedQuantity += line.Quantity;

            foreach (MotorBikeUnitsEntity bike in bikes)
            {
                bike.Status = UnitReturned;
                bike.ModifiedBy = userId;
                bike.ModifiedDate = now;
            }

            //===================================================
            // Journal credits and the VAT register
            //===================================================

            if (line.CostAmount > 0m)
            {
                if (string.IsNullOrWhiteSpace(batch.InventoryLedgerCode))
                {
                    throw new InvalidOperationException(
                        $"{label} : the stock batch has no inventory ledger.");
                }

                credits.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = 1,
                        LedgerCode = batch.InventoryLedgerCode,
                        Debit = 0m,
                        Credit = line.CostAmount,
                        Narration = Limit(
                            WithTyped(
                                $"{line.Quantity:0.##} {line.Unit} returned"
                                + (line.ChassisNos.Length > 0 ? $" : {line.ChassisNos}" : string.Empty),
                                line.ShortNotes),
                            500)
                    });
            }

            if (line.VatAmount != 0m)
            {
                string vatLedger =
                    PostingLedgerCodes.Get(
                        _context,
                        PostingPurposes.VatForVatType(s.Line.ProductType));

                if (line.VatClaimed > 0m)
                {
                    vatByLedger[vatLedger] =
                        vatByLedger.GetValueOrDefault(vatLedger) + line.VatClaimed;
                }

                _context.Set<VatRegisterEntity>().Add(
                    new VatRegisterEntity
                    {
                        Direction = "Purchase",
                        DocumentType = ReturnPrefix,
                        DocumentId = entity.PurchaseReturnId,
                        DocumentLineId = line.PurchaseReturnLineId,
                        DocumentNo = entity.ReturnNo,
                        DocumentDate = entity.ReturnDate,
                        MushakNo = entity.CreditNoteNo.Length > 0 ? Limit(entity.CreditNoteNo, 100) : purchase.MushakNo,
                        MushakDate = entity.CreditNoteNo.Length > 0 ? (entity.CreditNoteDate ?? entity.ReturnDate) : purchase.MushakDate,
                        PartyType = "Supplier",
                        PartyCode = entity.SupplierCode,
                        PartyName = Limit(entity.SupplierName, 200),
                        PartyBin = Limit(supplier.BinNo, 30),
                        BranchId = entity.BranchId,
                        ProductType = Page.PageType,
                        ProductId = line.ProductId,
                        ProductCode = line.ProductCode,
                        ProductName = Limit(line.ProductName, 250),
                        Quantity = line.Quantity,
                        TaxableValue = RunningShare(s.Line.Amount, returnedBefore, line.Quantity, s.Purchased),
                        VatRate = line.VatRate,
                        VatAmount = line.VatAmount,
                        VatClaimable = line.VatClaimed,
                        VatLedgerCode = vatLedger,
                        IsReversal = true,
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }
        }

        TotalReturn(entity, lines);

        //=======================================================
        // Journal : debit first, one : many
        //=======================================================

        foreach (KeyValuePair<string, decimal> vat in vatByLedger)
        {
            credits.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = vat.Key,
                    Debit = 0m,
                    Credit = vat.Value,
                    Narration = "Input VAT reversed"
                });
        }

        List<VoucherPostingLine> journal =
            new();

        decimal total =
            credits.Sum(x => x.Credit);

        if (total != entity.TotalAmount)
        {
            throw new InvalidOperationException(
                $"Return {entity.ReturnNo} does not balance (lines {total:N2}, supplier {entity.TotalAmount:N2}). Send it back to draft and save it again.");
        }

        if (total > 0m)
        {
            journal.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = payableLedger,
                    Debit = total,
                    Credit = 0m,
                    Narration = narration,
                    PartyType = "Supplier",
                    PartyCode = entity.SupplierCode
                });

            journal.AddRange(credits);
        }

        if (entity.TotalCampaign > 0m)
        {
            string campaignLedger =
                PostingLedgerCodes.Get(
                    _context,
                    PurposeCampaignDiscountMb);

            string campaignText =
                Limit($"Campaign discount given back : purchase {entity.PurchaseNo}", 500);

            journal.Add(
                new VoucherPostingLine
                {
                    GroupNo = 2,
                    LedgerCode = campaignLedger,
                    Debit = entity.TotalCampaign,
                    Credit = 0m,
                    Narration = campaignText
                });

            journal.Add(
                new VoucherPostingLine
                {
                    GroupNo = 2,
                    LedgerCode = payableLedger,
                    Debit = 0m,
                    Credit = entity.TotalCampaign,
                    Narration = campaignText,
                    PartyType = "Supplier",
                    PartyCode = entity.SupplierCode
                });
        }

        // The stock rows are saved before the journal, as on a
        // purchase the journal is saved by the posting service
        await _context.SaveChangesAsync();

        if (journal.Count > 0)
        {
            await _postingService.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = ReturnPrefix,
                    VoucherId = entity.PurchaseReturnId,
                    VoucherNo = entity.ReturnNo,
                    VoucherDate = entity.ReturnDate,
                    BranchId = entity.BranchId,
                    PartyType = "Supplier",
                    PartyCode = entity.SupplierCode,
                    ReferenceNo = Limit(entity.CreditNoteNo.Length > 0 ? entity.CreditNoteNo : entity.PurchaseNo, 100),
                    Narration = narration,
                    Lines = journal
                },
                userId);

            entity.VoucherNo = entity.ReturnNo;
        }

        entity.Status = StatusPosted;
        entity.PostedBy = userId;
        entity.PostedDate = now;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = now;

        AddReturnHistory(entity, "Post", verb, userId, now);
    }
}
