//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.Common.ModuleDashboard;
using AppCore.Application.InventoryManagement.InventoryStatus;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

using MotorBikeUnitsEntity =
    AppCore.Domain.Entities.Procurement.MotorBikePurchase.MotorBikeUnits;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.InventoryManagement.Dashboard;

//===============================================================
// Inventory Management Dashboard (the module's own dashboard,
// opened by a click on the module; owner 2027-01-01).
// Hand-written, NEVER run Code Sync. Read only.
//
// Branch : the working branch ; a Corporate Office branch
// (WNG-<company>-00) sees every branch together.
//
// One rule in one place : the stock, its value, its status
// (Out of Stock / Critical / Low Stock) and the movement of the
// period all come from IInventoryStatusRepository.GetStockAsync,
// the list of the Inventory Status pages. The stock is as of the
// To date. The value is given only to a user who has View Cost on
// that type's stock page (the caller says so).
//===============================================================

public class InventoryDashboardRepository
    : IInventoryDashboardRepository
{
    private const string Base = "/inventory-management";

    private const string OpeningPage = Base + "/store-setup/opening-stock";

    private const int AttentionEach = 3;

    private const int BikesShown = 8;

    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private readonly AppDbContext _context;

    private readonly IInventoryStatusRepository _status;

    public InventoryDashboardRepository(AppDbContext context, IInventoryStatusRepository status)
    {
        _context = context;
        _status = status;
    }

    // One product type : its name and its pages
    private sealed record Kind(string Type, string Name, string StockPage, string Suffix, bool Cost);

    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && int.TryParse(parts[2], out int number)
            && number == 0;
    }

    private static string Short(string? name)
    {
        string text = (name ?? string.Empty).Trim().TrimStart('-', ' ');

        const string lead = "Motor Bikes - ";

        return text.StartsWith(lead, StringComparison.OrdinalIgnoreCase)
            ? text[lead.Length..].Trim()
            : text;
    }

    private static string Money(decimal value) =>
        value.ToString("N0", Inv);

    private static string Count(decimal value) =>
        value.ToString("0.##", Inv);

    private static int Share(decimal value, decimal max) =>
        max <= 0m ? 0 : (int)Math.Round(value / max * 100m);

    public async Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId, bool costMb, bool costSp, bool costAc)
    {
        DateOnly today =
            CashRemittanceRules.BusinessToday();

        DateOnly first =
            HrCalendar.ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

        DateOnly last =
            HrCalendar.ParseDay(to) ?? today;

        if (last < first)
        {
            (first, last) = (last, first);
        }

        ModuleDashboardDto result =
            new()
            {
                From = HrCalendar.Day(first),
                To = HrCalendar.Day(last)
            };

        //=======================================================
        // Branch
        //=======================================================

        var branches =
            await
            (
                from b in _context.Set<Branches>().AsNoTracking()
                join w in _context.Set<Wings>().AsNoTracking()
                    on b.WingId equals w.WingId
                where !b.IsDeleted
                select new { b.BranchId, b.BranchName, w.WingCode }
            )
            .ToListAsync();

        var own =
            branches.FirstOrDefault(x => x.BranchId == workBranchId);

        bool all =
            own == null || IsCorporateWing(own.WingCode);

        long branchId =
            all ? 0 : workBranchId;

        result.AllBranches = all;

        result.BranchName =
            all ? "All Branches" : own!.BranchName;

        result.Info =
            $"{result.BranchName} : stock is as of the To date, movement is of the dates";

        //=======================================================
        // The stock of the three product types
        //=======================================================

        Kind[] kinds =
        {
            new("MB", "Motor Bikes", Base + "/inventory-status/motor-bike-stock", "motor-bikes", costMb),
            new("SP", "Spare Parts & Lubricants", Base + "/inventory-status/spare-parts-lubricants-stock", "spare-parts", costSp),
            new("AC", "Accessories", Base + "/inventory-status/accessories-stock", "accessories", costAc)
        };

        Dictionary<string, List<InventoryStockRowDto>> rowsOf = new();

        foreach (Kind kind in kinds)
        {
            rowsOf[kind.Type] =
                (await _status.GetStockAsync(kind.Type, branchId, 0, kind.Cost, false, first, last)).Rows;
        }

        Kind KindOf(string? type) =>
            kinds.FirstOrDefault(x => x.Type == (type ?? string.Empty).Trim().ToUpperInvariant()) ?? kinds[1];

        //=======================================================
        // Transfers on the way to this branch
        //=======================================================

        var onTheWay =
            await _context.ProductTransfers
                .AsNoTracking()
                .Where(t => !t.IsDeleted
                            && t.Status == "In Transit"
                            && (branchId == 0 || t.ToBranchId == branchId))
                .OrderBy(t => t.TransferDate)
                .Select(t => new { t.TransferNo, t.TransferDate, t.PageType, t.TotalQuantity, t.FromBranchId })
                .ToListAsync();

        //=======================================================
        // Row 1 : stock in hand
        //=======================================================

        string[] icons =
        {
            "fas fa-motorcycle",
            "fas fa-gears",
            "fas fa-helmet-safety"
        };

        result.Figures =
            kinds
                .Select((kind, i) =>
                {
                    List<InventoryStockRowDto> rows = rowsOf[kind.Type];

                    int products = rows.Count(x => x.OnHand > 0m);

                    return new ModuleDashboardTileDto
                    {
                        Label = kind.Name,
                        Value = Count(rows.Sum(x => x.OnHand)),
                        Note = kind.Cost
                            ? $"Value Tk {Money(rows.Sum(x => x.StockValue))} : {products} product(s)"
                            : $"{products} product(s) in hand",
                        Icon = icons[i],
                        Tip = $"{kind.Name} on hand as of the To date (in transit not counted). The value shows only with the View Cost permission. Opens its Inventory Status page.",
                        Page = kind.StockPage
                    };
                })
                .ToList();

        result.Figures.Add(new ModuleDashboardTileDto
        {
            Label = "In Transit",
            Value = Count(rowsOf.Values.Sum(rows => rows.Sum(x => x.InTransit))),
            Note = onTheWay.Count > 0 ? $"{onTheWay.Count} transfer(s) to receive" : "No transfer on the way",
            Icon = "fas fa-truck-fast",
            Tip = "Quantity sent by another branch and not received yet, all product types. Opens Product Transfer.",
            Page = $"{Base}/product-transfer/product-transfer-{KindOf(onTheWay.FirstOrDefault()?.PageType).Suffix}"
        });

        //=======================================================
        // Row 2 : stock alerts (active products, all types)
        //=======================================================

        var statusRows =
            kinds
                .SelectMany(kind => rowsOf[kind.Type].Where(x => x.IsActive).Select(x => new { Kind = kind, Row = x }))
                .ToList();

        ModuleDashboardTileDto Alert(string status, string note, string tip)
        {
            var rows =
                statusRows.Where(x => x.Row.StockStatus == status).ToList();

            // opens the stock page of the type that has the most
            Kind page =
                rows.GroupBy(x => x.Kind)
                    .OrderByDescending(g => g.Count())
                    .Select(g => g.Key)
                    .FirstOrDefault() ?? kinds[1];

            string split =
                string.Join(" : ", kinds.Select(k => $"{k.Type} {rows.Count(x => x.Kind == k)}"));

            return new ModuleDashboardTileDto
            {
                Label = status,
                Value = rows.Count.ToString(Inv),
                Note = rows.Count > 0 ? split : note,
                Tip = $"{tip} Opens the Inventory Status page of the type with the most.",
                Page = page.StockPage
            };
        }

        result.PipelineTitle = "Stock Alerts";

        result.PipelineNote = "products by stock status, all types";

        result.Stages =
            new()
            {
                Alert("Out of Stock", "Nothing is out", "Products with no stock in hand or on the way."),
                Alert("Critical", "Nothing is critical", "Stock at or below the red level."),
                Alert("Low Stock", "Nothing is low", "Stock at or below the reorder level."),
                Alert("In Stock", "No product in stock", "Stock above its levels.")
            };

        //=======================================================
        // Row 3a : Movement Of The Period
        //=======================================================

        var moves =
            kinds
                .Select(kind =>
                {
                    List<InventoryStockRowDto> rows = rowsOf[kind.Type];

                    return new
                    {
                        kind.Name,
                        In = rows.Sum(x => x.PurchaseQty + x.InQty),
                        Out = rows.Sum(x => x.SalesQty + x.OutQty),
                        Opening = rows.Sum(x => x.OpeningQty),
                        Closing = rows.Sum(x => x.Total)
                    };
                })
                .ToList();

        decimal maxMove =
            moves.Max(x => Math.Max(x.In, x.Out));

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Movement Of The Period",
            Note = "quantity in and out, by product type",
            Icon = "fas fa-right-left",
            Header = "In",
            Header2 = "Out",
            Lines =
                moves
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Name,
                        Share = Share(Math.Max(x.In, x.Out), maxMove),
                        Value = Count(x.In),
                        Value2 = Count(x.Out),
                        Zero = x.In == 0m && x.Out == 0m
                    })
                    .ToList(),
            FootLabel = $"Opening {Count(moves.Sum(x => x.Opening))} : closing (with in transit)",
            FootValue = Count(moves.Sum(x => x.Closing))
        });

        //=======================================================
        // Row 3b : Bikes Longest In Stock (as of now)
        //=======================================================

        var bikes =
            await _context.Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(u => !u.IsDeleted
                            && u.Status == "InStock"
                            && u.StockInDate != null
                            && (branchId == 0 || u.BranchId == branchId))
                .OrderBy(u => u.StockInDate)
                .Select(u => new { u.ProductName, u.ChassisNo, u.StockInDate })
                .Take(BikesShown)
                .ToListAsync();

        int bikesInStock =
            await _context.Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .CountAsync(u => !u.IsDeleted
                                 && u.Status == "InStock"
                                 && (branchId == 0 || u.BranchId == branchId));

        var aged =
            bikes
                .Select(x => new { x.ProductName, x.ChassisNo, Days = Math.Max(0, today.DayNumber - x.StockInDate!.Value.DayNumber) })
                .ToList();

        int maxDays =
            aged.Count == 0 ? 0 : aged.Max(x => x.Days);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Bikes Longest In Stock",
            Note = "the oldest chassis in hand now",
            Icon = "fas fa-hourglass-half",
            Header = "Days",
            Header2 = string.Empty,
            Lines =
                aged
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = $"{Short(x.ProductName)} : {x.ChassisNo}",
                        Share = Share(x.Days, maxDays),
                        Value = x.Days.ToString(Inv),
                        Value2 = string.Empty
                    })
                    .ToList(),
            FootLabel = "Bikes in stock now",
            FootValue = bikesInStock.ToString(Inv)
        });

        //=======================================================
        // Needs attention
        //=======================================================

        List<ModuleDashboardAttentionDto> attention =
            new();

        // a. critical, then low stock (they can still be saved)
        attention.AddRange(
            statusRows
                .Where(x => x.Row.StockStatus == "Critical" || x.Row.StockStatus == "Low Stock")
                .OrderBy(x => x.Row.StockStatus == "Critical" ? 0 : 1)
                .ThenBy(x => x.Row.Total)
                .Take(AttentionEach * 2)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = x.Row.StockStatus,
                    Color = x.Row.StockStatus == "Critical" ? "#dc2626" : "#b45309",
                    Title = $"{Short(x.Row.ProductName)} : {Count(x.Row.Total)} left",
                    Note = $"{x.Kind.Name} : red level {x.Row.RedLevel}, reorder level {x.Row.ReorderLevel}",
                    Days = -1,
                    Page = x.Kind.StockPage
                }));

        Dictionary<long, string> branchName =
            branches.ToDictionary(x => x.BranchId, x => x.BranchName);

        // b. transfers on the way, the oldest first
        attention.AddRange(
            onTheWay
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "To receive",
                    Color = "#0369a1",
                    Title = $"{x.TransferNo} is in transit",
                    Note = $"{KindOf(x.PageType).Name} : {Count(x.TotalQuantity)} from {branchName.GetValueOrDefault(x.FromBranchId, "another branch")}",
                    Days = Math.Max(0, today.DayNumber - x.TransferDate.DayNumber),
                    Page = $"{Base}/product-transfer/product-transfer-{KindOf(x.PageType).Suffix}"
                }));

        // c. saved, not posted
        var draftTransfers =
            await _context.ProductTransfers
                .AsNoTracking()
                .Where(t => !t.IsDeleted && t.Status == "Draft" && (branchId == 0 || t.FromBranchId == branchId))
                .OrderBy(t => t.TransferDate)
                .Select(t => new { No = t.TransferNo, Date = t.TransferDate, t.PageType })
                .Take(AttentionEach)
                .ToListAsync();

        attention.AddRange(draftTransfers.Select(x => new ModuleDashboardAttentionDto
        {
            Kind = "Transfer draft",
            Color = "#6d28d9",
            Title = $"{x.No} is Draft, not sent",
            Note = $"Product Transfer : {KindOf(x.PageType).Name}",
            Days = Math.Max(0, today.DayNumber - x.Date.DayNumber),
            Page = $"{Base}/product-transfer/product-transfer-{KindOf(x.PageType).Suffix}"
        }));

        var draftOpenings =
            await _context.OpeningStocks
                .AsNoTracking()
                .Where(t => !t.IsDeleted && t.Status == "Draft" && (branchId == 0 || t.BranchId == branchId))
                .OrderBy(t => t.OpeningDate)
                .Select(t => new { No = t.OpeningNo, Date = t.OpeningDate, t.PageType })
                .Take(AttentionEach)
                .ToListAsync();

        attention.AddRange(draftOpenings.Select(x => new ModuleDashboardAttentionDto
        {
            Kind = "Opening draft",
            Color = "#6d28d9",
            Title = $"{x.No} is Draft, not posted",
            Note = $"Opening Stock : {KindOf(x.PageType).Name}",
            Days = Math.Max(0, today.DayNumber - x.Date.DayNumber),
            Page = OpeningPage
        }));

        var draftStorings =
            await _context.MassStorings
                .AsNoTracking()
                .Where(t => !t.IsDeleted && t.Status == "Draft" && (branchId == 0 || t.BranchId == branchId))
                .OrderBy(t => t.StoringDate)
                .Select(t => new { No = t.StoringNo, Date = t.StoringDate, t.PageType })
                .Take(AttentionEach)
                .ToListAsync();

        attention.AddRange(draftStorings.Select(x => new ModuleDashboardAttentionDto
        {
            Kind = "Storing draft",
            Color = "#6d28d9",
            Title = $"{x.No} is Draft, not posted",
            Note = $"Mass Storing : {KindOf(x.PageType).Name}",
            Days = Math.Max(0, today.DayNumber - x.Date.DayNumber),
            // Mass Storing has no Motor Bikes page
            Page = $"{Base}/mass-storing/mass-storing-{(KindOf(x.PageType).Type == "AC" ? "accessories" : "spare-parts")}"
        }));

        var draftPrices =
            await _context.PriceAdjustments
                .AsNoTracking()
                .Where(t => !t.IsDeleted && t.Status == "Draft" && (branchId == 0 || t.BranchId == branchId))
                .OrderBy(t => t.CutOffDate)
                .Select(t => new { No = t.AdjustmentNo, Date = t.CutOffDate, t.PageType })
                .Take(AttentionEach)
                .ToListAsync();

        attention.AddRange(draftPrices.Select(x => new ModuleDashboardAttentionDto
        {
            Kind = "Price draft",
            Color = "#6d28d9",
            Title = $"{x.No} is Draft, not posted",
            Note = $"Price & Stock Adjustment : {KindOf(x.PageType).Name}",
            Days = Math.Max(0, today.DayNumber - x.Date.DayNumber),
            Page = $"{Base}/price-stock-adjustment/price-stock-adjustment-{KindOf(x.PageType).Suffix}"
        }));

        // stock alerts first, then the oldest
        result.Attention =
            attention
                .OrderBy(x => x.Days < 0 ? 0 : 1)
                .ThenByDescending(x => x.Days)
                .ToList();

        int outOf =
            statusRows.Count(x => x.Row.StockStatus == "Out of Stock");

        result.AttentionNote =
            outOf > 0 ? $"{outOf} product(s) out of stock" : "stock alerts, then the oldest";

        return result;
    }
}
