//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.AccountingRegisters;
using AppCore.Application.Common.ModuleDashboard;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ResaleExchangeShop;

//===============================================================
// Resale & Exchange Dashboard (the module's own dashboard; owner
// 2027-01-01). Hand-written, NEVER run Code Sync. Read only.
//
// Branch : the working branch (the resale shop) ; a Corporate
// Office branch (WNG-<company>-00) sees every branch together.
//
// One rule in one place :
//   Customers with a due   IPartyDuesRepository, Receivable
//                          Against Sales, type RX, by invoice
//   Sellers we owe         IPartyDuesRepository, Accounts Payable,
//                          type RX, by invoice
//
// Cost of a bike : what it was taken for (purchase or take-back
// value) + its make-ready cost. Gross profit : the sale price less
// the cost saved on the sale when it was posted.
// Collected : the Receipt Vouchers that carry a used bike sale
// number (RSMB-, UBS- on the old ones).
// Source : Take-Back (an In-House EMI bike returned), Exchange (a
// purchase used on a Motor Bike invoice), Purchase (the rest).
// The daily cash remittance rule has no used bike page, so the
// branch cash is not shown here.
//===============================================================

public class ResaleDashboardRepository
    : IResaleDashboardRepository
{
    private const string Rx = "RX";

    private const string Posted = "Posted";

    private const string Base = "/resale-exchange-shop";

    private const string SalesPage = Base + "/resale/used-bike-sales";

    private const string PurchasesPage = Base + "/resale/used-bike-purchases";

    private const string StockPage = Base + "/used-bike-stock/used-bikes";

    private const string PricingPage = Base + "/used-bike-stock/used-bike-pricing";

    private const string DuesPage = "/accounts-finance/accounting-registers/receivable-against-sales";

    private const string PayablePage = "/accounts-finance/accounting-registers/accounts-payable";

    private const int AttentionEach = 3;

    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private readonly AppDbContext _context;

    private readonly IPartyDuesRepository _dues;

    public ResaleDashboardRepository(AppDbContext context, IPartyDuesRepository dues)
    {
        _context = context;
        _dues = dues;
    }

    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && int.TryParse(parts[2], out int number)
            && number == 0;
    }

    // "Motor Bikes - SUZUKI - GIXXER" : the product type in front
    // says nothing here
    private static string Short(string? name)
    {
        string text = (name ?? string.Empty).Trim();

        const string lead = "Motor Bikes - ";

        return text.StartsWith(lead, StringComparison.OrdinalIgnoreCase)
            ? text[lead.Length..].Trim()
            : text;
    }

    private static string Money(decimal value) =>
        value.ToString("N0", Inv);

    private static int Share(decimal value, decimal max) =>
        max <= 0m ? 0 : (int)Math.Round(value / max * 100m);

    private static string TypeLabel(string? term) =>
        (term ?? string.Empty).Trim() switch
        {
            "Credit" => "Credit",
            "CardEmi" => "Card EMI",
            _ => "Cash"
        };

    public async Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId)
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

        DateOnly low =
            first < today ? first : today;

        DateOnly high =
            last > today ? last : today;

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

        long? branchId =
            all ? null : workBranchId;

        result.AllBranches = all;

        result.BranchName =
            all ? "All Branches" : own!.BranchName;

        result.Info =
            $"{result.BranchName} : the pipeline is as of now, the rest is of the dates";

        //=======================================================
        // Posted sales : today and the range
        //=======================================================

        var sales =
            await _context.UsedBikeSaleRows
                .AsNoTracking()
                .Where(s => !s.IsDeleted
                            && s.Status == Posted
                            && s.SaleDate >= low
                            && s.SaleDate <= high
                            && (branchId == null || s.BranchId == branchId))
                .Select(s => new { s.SaleDate, s.SalePrice, s.CostAmount, s.PaymentTerm })
                .ToListAsync();

        var inRange =
            sales.Where(x => x.SaleDate >= first && x.SaleDate <= last).ToList();

        var ofToday =
            sales.Where(x => x.SaleDate == today).ToList();

        decimal valueRange =
            inRange.Sum(x => x.SalePrice);

        decimal profitRange =
            inRange.Sum(x => x.SalePrice - x.CostAmount);

        //=======================================================
        // Purchases posted in the range
        //=======================================================

        var bought =
            await _context.UsedBikePurchaseRows
                .AsNoTracking()
                .Where(p => !p.IsDeleted
                            && p.Status == Posted
                            && p.PurchaseDate >= first
                            && p.PurchaseDate <= last
                            && (branchId == null || p.BranchId == branchId))
                .Select(p => new { p.BikeCount, p.TotalAmount })
                .ToListAsync();

        //=======================================================
        // Collected : Receipt Vouchers of used bike sales (a
        // receipt reversed comes off)
        //=======================================================

        var receipts =
            await _context.VoucherEntryRows
                .AsNoTracking()
                .Where(x => x.VoucherType == VoucherTypes.Receipt
                            && x.VoucherDate >= low
                            && x.VoucherDate <= high
                            && (x.ReferenceNo.StartsWith("RSMB-") || x.ReferenceNo.StartsWith("UBS-"))
                            && (branchId == null || x.BranchId == branchId))
                .Select(x => new { x.VoucherDate, x.Debit, x.Credit, x.IsReversal })
                .ToListAsync();

        decimal collectedToday =
            receipts
                .Where(x => x.VoucherDate == today)
                .Sum(x => x.IsReversal ? -x.Credit : x.Debit);

        decimal collectedRange =
            receipts
                .Where(x => x.VoucherDate >= first && x.VoucherDate <= last)
                .Sum(x => x.IsReversal ? -x.Credit : x.Debit);

        //=======================================================
        // Row 1 : the figures
        //=======================================================

        result.Figures =
            new()
            {
                new()
                {
                    Label = "Used Bikes Sold",
                    Value = inRange.Count.ToString(Inv),
                    Note = $"Today {ofToday.Count} : {bought.Sum(x => x.BikeCount)} bought in the period",
                    Icon = "fas fa-motorcycle",
                    Tip = "Posted used bike sales of the period, and the bikes on posted purchases of it. Opens Sales - Used Bikes.",
                    Page = SalesPage
                },
                new()
                {
                    Label = "Sales Value (Tk)",
                    Value = Money(valueRange),
                    Note = $"Today {Money(ofToday.Sum(x => x.SalePrice))} : after discount",
                    Icon = "fas fa-sack-dollar",
                    Tip = "The sale prices of the period, after discount. Opens Sales - Used Bikes.",
                    Page = SalesPage
                },
                new()
                {
                    Label = "Gross Profit (Tk)",
                    Value = Money(profitRange),
                    Note = valueRange > 0m
                        ? $"{Math.Round(profitRange / valueRange * 100m)}% of the sales : cost {Money(inRange.Sum(x => x.CostAmount))}"
                        : "No sale in the period",
                    Icon = "fas fa-chart-line",
                    Tip = "Sale price less the cost of the bike (what it was taken for, and its make-ready cost), on the bikes sold in the period. Opens Sales - Used Bikes.",
                    Page = SalesPage
                },
                new()
                {
                    Label = "Collected (Tk)",
                    Value = Money(collectedRange),
                    Note = $"Today {Money(collectedToday)} : by receipt voucher",
                    Icon = "fas fa-hand-holding-dollar",
                    Tip = "Receipt vouchers that carry a used bike sale number. Uncleared cheques and receipts with no reference are not in it. Opens Sales - Used Bikes.",
                    Page = SalesPage
                }
            };

        //=======================================================
        // The stock in hand
        //=======================================================

        var stock =
            await _context.UsedBikeRows
                .AsNoTracking()
                .Where(b => !b.IsDeleted
                            && b.Status == "InStock"
                            && (branchId == null || b.BranchId == branchId))
                .Select(b => new
                {
                    b.UsedBikeId,
                    b.ProductName,
                    b.ChassisNo,
                    b.Source,
                    b.SourceDate,
                    b.ResalePrice,
                    Cost = b.AcquiredValue + b.MakeReadyCost
                })
                .ToListAsync();

        List<long> stockIds =
            stock.Select(x => x.UsedBikeId).ToList();

        // the purchased bikes that came by an exchange
        HashSet<long> exchanged =
            stockIds.Count == 0
                ? new()
                : (await
                    (
                        from line in _context.UsedBikePurchaseLineRows.AsNoTracking()
                        join head in _context.UsedBikePurchaseRows.AsNoTracking()
                            on line.UsedBikePurchaseId equals head.UsedBikePurchaseId
                        where line.UsedBikeId != null
                              && stockIds.Contains(line.UsedBikeId.Value)
                              && (head.ExchangeSalesInvoiceId != null || head.ExchangeAmount > 0m)
                        select line.UsedBikeId!.Value
                    )
                    .ToListAsync())
                    .ToHashSet();

        string SourceOf(long id, string source) =>
            source == "TakeBack" ? "Take-Back"
            : exchanged.Contains(id) ? "Exchange"
            : "Purchase";

        int notPriced =
            stock.Count(x => x.ResalePrice <= 0m);

        //=======================================================
        // Row 2 : the pipeline
        //=======================================================

        var drafts =
            await _context.UsedBikeSaleRows
                .AsNoTracking()
                .Where(s => !s.IsDeleted
                            && s.Status == "Draft"
                            && (branchId == null || s.BranchId == branchId))
                .OrderBy(s => s.SaleDate)
                .Select(s => new { s.SaleNo, s.SaleDate, s.CustomerName, s.ProductName })
                .ToListAsync();

        int notTransferred =
            await _context.UsedBikeSaleRows
                .AsNoTracking()
                .CountAsync(s => !s.IsDeleted
                                 && s.Status == Posted
                                 && s.TransferStatus == "Pending"
                                 && (branchId == null || s.BranchId == branchId));

        result.PipelineTitle = "Stock And Sales";

        result.PipelineNote = "from stock to ownership transfer";

        result.Stages =
            new()
            {
                new()
                {
                    Label = "In Stock",
                    Value = stock.Count.ToString(Inv),
                    Note = stock.Count > 0 ? $"Cost {Money(stock.Sum(x => x.Cost))}" : "No used bike in hand",
                    Tip = "Used bikes in hand, with what they cost us. Opens Inventory - Used Bikes.",
                    Page = StockPage
                },
                new()
                {
                    Label = "Not Priced",
                    Value = notPriced.ToString(Inv),
                    Note = notPriced > 0 ? "No resale price set" : "Every bike has a price",
                    Tip = "Bikes in stock with no resale price. Opens Pricing & Costing - Used Bikes.",
                    Page = PricingPage
                },
                new()
                {
                    Label = "Sales Not Posted",
                    Value = drafts.Count.ToString(Inv),
                    Note = drafts.Count > 0 ? "Draft" : "Every sale is posted",
                    Tip = "Sales saved as Draft. Opens Sales - Used Bikes.",
                    Page = SalesPage
                },
                new()
                {
                    Label = "Sold, Not Transferred",
                    Value = notTransferred.ToString(Inv),
                    Note = "Ownership transfer pending",
                    Tip = "Posted sales whose ownership transfer is still pending. Opens Sales - Used Bikes.",
                    Page = SalesPage
                }
            };

        //=======================================================
        // Row 3a : Stock By Source
        //=======================================================

        var sources =
            new[] { "Purchase", "Exchange", "Take-Back" }
                .Select(label =>
                {
                    var rows =
                        stock.Where(x => SourceOf(x.UsedBikeId, x.Source) == label).ToList();

                    return new { Label = label, Bikes = rows.Count, Cost = rows.Sum(x => x.Cost) };
                })
                .ToList();

        int maxBikes =
            sources.Max(x => x.Bikes);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Stock By Source",
            Note = "bikes in hand now, and their cost",
            Icon = "fas fa-warehouse",
            Header = "Bikes",
            Header2 = "Cost",
            Lines =
                sources
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Label,
                        Share = Share(x.Bikes, maxBikes),
                        Value = x.Bikes.ToString(Inv),
                        Value2 = x.Bikes > 0 ? Money(x.Cost) : "-",
                        Zero = x.Bikes == 0
                    })
                    .ToList(),
            FootLabel = "Used bikes in stock",
            FootValue = stock.Count.ToString(Inv)
        });

        //=======================================================
        // Row 3b : Sales By Type
        //=======================================================

        var types =
            new[] { "Cash", "Credit", "Card EMI" }
                .Select(label =>
                {
                    var rows =
                        inRange.Where(x => TypeLabel(x.PaymentTerm) == label).ToList();

                    return new { Label = label, Bikes = rows.Count, Value = rows.Sum(x => x.SalePrice) };
                })
                .ToList();

        int maxSold =
            types.Max(x => x.Bikes);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Sales By Type",
            Note = "bikes and value of the period",
            Icon = "fas fa-chart-simple",
            Header = "Bikes",
            Header2 = "Value",
            Lines =
                types
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Label,
                        Share = Share(x.Bikes, maxSold),
                        Value = x.Bikes.ToString(Inv),
                        Value2 = x.Bikes > 0 ? Money(x.Value) : "-",
                        Zero = x.Bikes == 0
                    })
                    .ToList(),
            FootLabel = "Bikes sold in the period",
            FootValue = inRange.Count.ToString(Inv)
        });

        //=======================================================
        // Needs attention
        //=======================================================

        List<ModuleDashboardAttentionDto> attention =
            new();

        // a. in stock the longest
        attention.AddRange(
            stock
                .OrderBy(x => x.SourceDate)
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = x.ResalePrice <= 0m ? "No price" : "In stock",
                    Color = x.ResalePrice <= 0m ? "#dc2626" : "#b45309",
                    Title = $"{Short(x.ProductName)} is in stock",
                    Note = $"{x.ChassisNo} : {SourceOf(x.UsedBikeId, x.Source)} : cost {Money(x.Cost)}",
                    Days = Math.Max(0, today.DayNumber - x.SourceDate.DayNumber),
                    Page = x.ResalePrice <= 0m ? PricingPage : StockPage
                }));

        // b. sales saved, not posted
        attention.AddRange(
            drafts
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "Not posted",
                    Color = "#6d28d9",
                    Title = $"{x.SaleNo} is Draft, not posted",
                    Note = $"{x.CustomerName} : {Short(x.ProductName)}",
                    Days = Math.Max(0, today.DayNumber - x.SaleDate.DayNumber),
                    Page = SalesPage
                }));

        // c. purchases saved, not posted
        var draftPurchases =
            await _context.UsedBikePurchaseRows
                .AsNoTracking()
                .Where(p => !p.IsDeleted
                            && p.Status == "Draft"
                            && (branchId == null || p.BranchId == branchId))
                .OrderBy(p => p.PurchaseDate)
                .Select(p => new { p.PurchaseNo, p.PurchaseDate, p.CustomerName })
                .Take(AttentionEach)
                .ToListAsync();

        attention.AddRange(draftPurchases.Select(x => new ModuleDashboardAttentionDto
        {
            Kind = "Purchase draft",
            Color = "#0369a1",
            Title = $"{x.PurchaseNo} is Draft, not posted",
            Note = x.CustomerName,
            Days = Math.Max(0, today.DayNumber - x.PurchaseDate.DayNumber),
            Page = PurchasesPage
        }));

        List<string> notes =
            new();

        // d. customers with a due (Receivable Against Sales, RX)
        try
        {
            PartyDuesReportDto dues =
                await _dues.GetReceivableAsync("invoice", branchId, Rx, null, null, workBranchId);

            if (dues.Rows.Count > 0)
            {
                notes.Add($"{dues.Rows.Count} sale(s) due : Tk {dues.Figures.LastOrDefault(x => x.Label == "Total")?.Value}");
            }

            foreach (List<string> row in dues.Rows.Take(AttentionEach))
            {
                // Invoice No, Date, Type, Branch, Customer, Mobile,
                // Invoice Total, Received, Due, Outstanding ("n days")
                if (row.Count < 10)
                {
                    continue;
                }

                int.TryParse(row[9].Split(' ')[0], NumberStyles.Integer, Inv, out int days);

                attention.Add(new ModuleDashboardAttentionDto
                {
                    Kind = "Customer due",
                    Color = "#be123c",
                    Title = $"{row[4]} owes Tk {row[8]}",
                    Note = row[0],
                    Days = days,
                    Page = DuesPage
                });
            }
        }
        catch (InvalidOperationException)
        {
            // the receivable ledger is not set up yet : no due rows
        }

        // e. sellers we still owe (Accounts Payable, RX)
        try
        {
            PartyDuesReportDto owed =
                await _dues.GetPayableAsync("invoice", branchId, Rx, null, null, workBranchId);

            if (owed.Rows.Count > 0)
            {
                notes.Add($"{owed.Rows.Count} purchase(s) to pay : Tk {owed.Figures.LastOrDefault(x => x.Label == "Total")?.Value}");
            }

            foreach (List<string> row in owed.Rows.Take(AttentionEach))
            {
                // Purchase No, Date, Type, Branch, Supplier, Supplier
                // Invoice, Purchase Total, Allowance, Returned, Paid,
                // Payable, Outstanding ("n days")
                if (row.Count < 12)
                {
                    continue;
                }

                int.TryParse(row[11].Split(' ')[0], NumberStyles.Integer, Inv, out int days);

                attention.Add(new ModuleDashboardAttentionDto
                {
                    Kind = "To pay",
                    Color = "#64748b",
                    Title = $"We owe {row[4]} Tk {row[10]}",
                    Note = row[0],
                    Days = days,
                    Page = PayablePage
                });
            }
        }
        catch (InvalidOperationException)
        {
            // the payable ledger is not set up yet : no rows
        }

        result.Attention =
            attention.OrderByDescending(x => x.Days).ToList();

        result.AttentionNote =
            notes.Count > 0 ? string.Join(" : ", notes) : "the oldest first";

        return result;
    }
}
