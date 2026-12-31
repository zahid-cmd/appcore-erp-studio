//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.AccountingRegisters;
using AppCore.Application.AccountsFinance.CashRemittance;
using AppCore.Application.Common.ModuleDashboard;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.SalesOperations;

//===============================================================
// Accessories Operations Dashboard (the module's own dashboard;
// owner 2027-01-01). Hand-written, NEVER run Code Sync. Read only.
//
// Branch : the working branch (the accessory shop) ; a Corporate
// Office branch (WNG-<company>-00) sees every branch together.
//
// One rule in one place :
//   Customers with a due   IPartyDuesRepository (Receivable Against
//                          Sales, Accessories, by invoice)
//   Branch cash            ICashRemittanceService (the Cash button
//                          of the sales lists)
//   Stock alerts           the rule of Inventory Status : on hand
//                          + in transit ; 0 Out of Stock, at the
//                          Red Level Critical, at the Reorder
//                          Level Low Stock. For Sale items only.
//
// Collected : the Receipt Vouchers that carry an accessories
// invoice (SIAC-) or booking (BKAC-) number.
// The free accessories owed to bike buyers are not here : they
// are handed over by the showroom (Bike and Accessories Delivery).
//===============================================================

public class AccessoriesDashboardRepository
    : IAccessoriesDashboardRepository
{
    private const string Ac = "AC";

    private const string Posted = "Posted";

    private const string Base = "/accessories-operations";

    private const string InvoicesPage = Base + "/accessories-sales/sales-invoices-ac";

    private const string QuotationsPage = Base + "/accessories-sales/sales-quotations-ac";

    private const string ReturnsPage = Base + "/accessories-sales/sales-returns-ac";

    private const string BookingsPage = Base + "/booking-management/bookings-ac";

    private const string ProductsPage = Base + "/product-setup/accessories";

    private const string DuesPage = "/accounts-finance/accounting-registers/receivable-against-sales";

    private const int Top = 5;

    private const int AttentionEach = 3;

    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private readonly AppDbContext _context;

    private readonly IPartyDuesRepository _dues;

    private readonly ICashRemittanceService _cash;

    private readonly AppCore.Application.InventoryManagement.InventoryStatus.IInventoryStatusRepository _stock;

    public AccessoriesDashboardRepository(AppDbContext context, IPartyDuesRepository dues, ICashRemittanceService cash, AppCore.Application.InventoryManagement.InventoryStatus.IInventoryStatusRepository stock)
    {
        _context = context;
        _dues = dues;
        _cash = cash;
        _stock = stock;
    }

    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && int.TryParse(parts[2], out int number)
            && number == 0;
    }

    private static string Money(decimal value) =>
        value.ToString("N0", Inv);

    private static string Count(decimal value) =>
        value.ToString("0.##", Inv);

    private static int Share(decimal value, decimal max) =>
        max <= 0m ? 0 : (int)Math.Round(value / max * 100m);

    private static string TypeLabel(string? term) =>
        (term ?? string.Empty).Trim() switch
        {
            "Credit" => "Credit",
            "EMI" => "Credit Card EMI",
            // old rows saved before the sale types carry ''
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
        // Posted invoices : today and the range
        //=======================================================

        var invoices =
            await _context.SalesInvoicesAcs
                .AsNoTracking()
                .Where(h => !h.IsDeleted
                            && h.Status == Posted
                            && h.InvoiceDate >= low
                            && h.InvoiceDate <= high
                            && (branchId == null || h.BranchId == branchId))
                .Select(h => new { h.SalesInvoiceId, h.InvoiceDate, h.TotalQuantity, h.InvoiceTotal, h.PaymentTerm })
                .ToListAsync();

        var inRange =
            invoices.Where(x => x.InvoiceDate >= first && x.InvoiceDate <= last).ToList();

        var ofToday =
            invoices.Where(x => x.InvoiceDate == today).ToList();

        //=======================================================
        // Returns in the range
        //=======================================================

        var returns =
            await _context.SalesReturnRows
                .AsNoTracking()
                .Where(r => !r.IsDeleted
                            && r.ProductType == Ac
                            && r.Status == Posted
                            && r.ReturnDate >= first
                            && r.ReturnDate <= last
                            && (branchId == null || r.BranchId == branchId))
                .OrderByDescending(r => r.ReturnDate)
                .Select(r => new { r.ReturnNo, r.ReturnDate, r.CustomerName, r.TotalQuantity, r.SalesInvoiceNo })
                .ToListAsync();

        decimal returned =
            returns.Sum(x => x.TotalQuantity);

        //=======================================================
        // Collected : Receipt Vouchers of accessories invoices and
        // bookings (a receipt reversed comes off)
        //=======================================================

        var receipts =
            await _context.VoucherEntryRows
                .AsNoTracking()
                .Where(x => x.VoucherType == VoucherTypes.Receipt
                            && x.VoucherDate >= low
                            && x.VoucherDate <= high
                            && (x.ReferenceNo.StartsWith("SIAC-") || x.ReferenceNo.StartsWith("BKAC-"))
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
        // Branch cash : one branch only (the Cash button's figures)
        //=======================================================

        string cashValue = "-";

        string cashNote =
            all
                ? "Told for one branch : work in an accessory shop to see it"
                : "No collection cash account for this branch";

        if (branchId is > 0)
        {
            try
            {
                CashRemittanceStatusDto cash =
                    await _cash.StatusAsync(branchId.Value, Ac);

                decimal accessories =
                    cash.BySource
                        .Where(x => x.Label == "Accessories Sale")
                        .Sum(x => x.Amount);

                cashValue = Money(cash.Balance);

                cashNote =
                    $"Collected today {Money(cash.CollectedToday)} : remitted {Money(cash.RemittedToday)} : accessories {Money(accessories)}";
            }
            catch (InvalidOperationException)
            {
                // no cash account for the branch yet : the card says so
            }
        }

        //=======================================================
        // Row 1 : the figures
        //=======================================================

        result.Figures =
            new()
            {
                new()
                {
                    Label = "Items Sold",
                    Value = Count(inRange.Sum(x => x.TotalQuantity)),
                    Note = $"Today {Count(ofToday.Sum(x => x.TotalQuantity))} : {inRange.Count} invoice(s)"
                           + (returned > 0m ? $" : {Count(returned)} returned" : string.Empty),
                    Icon = "fas fa-helmet-safety",
                    Tip = "Pieces on posted invoices of the period. Returns are told apart. Opens Sales Invoices - Accessories.",
                    Page = InvoicesPage
                },
                new()
                {
                    Label = "Sales Value (Tk)",
                    Value = Money(inRange.Sum(x => x.InvoiceTotal)),
                    Note = $"Today {Money(ofToday.Sum(x => x.InvoiceTotal))} : with VAT",
                    Icon = "fas fa-sack-dollar",
                    Tip = "Posted invoice totals of the period, with VAT. Opens Sales Invoices - Accessories.",
                    Page = InvoicesPage
                },
                new()
                {
                    Label = "Collected (Tk)",
                    Value = Money(collectedRange),
                    Note = $"Today {Money(collectedToday)} : by receipt voucher",
                    Icon = "fas fa-hand-holding-dollar",
                    Tip = "Receipt vouchers that carry an accessories invoice or booking number. Uncleared cheques and receipts with no reference are not in it. Opens Sales Invoices - Accessories.",
                    Page = InvoicesPage
                },
                new()
                {
                    Label = "Branch Cash To Remit (Tk)",
                    Value = cashValue,
                    Note = cashNote,
                    Icon = "fas fa-vault",
                    Tip = "The cash of the branch from every source, as on the Cash button of the sales lists. Opens Sales Invoices - Accessories.",
                    Page = InvoicesPage
                }
            };

        //=======================================================
        // Row 2 : the pipeline
        //=======================================================

        var quotations =
            await _context.SalesQuotationRows
                .AsNoTracking()
                .Where(q => !q.IsDeleted
                            && q.ProductType == Ac
                            && q.Status == "Open"
                            && (branchId == null || q.BranchId == branchId))
                .Select(q => q.ValidUntil)
                .ToListAsync();

        int expired =
            quotations.Count(v => v.HasValue && v.Value < today);

        var bookings =
            await _context.BookingRows
                .AsNoTracking()
                .Where(b => !b.IsDeleted
                            && b.ProductType == Ac
                            && b.Status == "Open"
                            && (branchId == null || b.BranchId == branchId))
                .Select(b => b.AdvanceAmount)
                .ToListAsync();

        var unposted =
            await _context.SalesInvoicesAcs
                .AsNoTracking()
                .Where(h => !h.IsDeleted
                            && (h.Status == "Draft" || h.Status == "Approved")
                            && (branchId == null || h.BranchId == branchId))
                .OrderBy(h => h.InvoiceDate)
                .Select(h => new { h.InvoiceNo, h.InvoiceDate, h.CustomerName, h.Status })
                .ToListAsync();

        result.PipelineTitle = "Sales Pipeline";

        result.PipelineNote = "from quotation to posted invoice";

        result.Stages =
            new()
            {
                new()
                {
                    Label = "Open Quotations",
                    Value = quotations.Count.ToString(Inv),
                    Note = expired > 0 ? $"{expired} past their date" : "Not invoiced yet",
                    Tip = "Quotations still open. Opens Sales Quotations - Accessories.",
                    Page = QuotationsPage
                },
                new()
                {
                    Label = "Open Bookings",
                    Value = bookings.Count.ToString(Inv),
                    Note = bookings.Count > 0 ? $"Advance {Money(bookings.Sum())}" : "None waiting",
                    Tip = "Bookings not invoiced yet, with the advance held. Opens Bookings - Accessories.",
                    Page = BookingsPage
                },
                new()
                {
                    Label = "Invoices Not Posted",
                    Value = unposted.Count.ToString(Inv),
                    Note = unposted.Count > 0 ? "Draft or Approved" : "Every invoice is posted",
                    Tip = "Invoices saved, not posted yet. Opens Sales Invoices - Accessories.",
                    Page = InvoicesPage
                },
                new()
                {
                    Label = "Posted",
                    Value = inRange.Count.ToString(Inv),
                    Note = "In the period",
                    Tip = "Invoices posted in the period. Opens Sales Invoices - Accessories.",
                    Page = InvoicesPage
                }
            };

        //=======================================================
        // Row 3a : Sales By Type
        //=======================================================

        var types =
            new[] { "Cash", "Credit", "Credit Card EMI" }
                .Select(label =>
                {
                    var rows =
                        inRange.Where(x => TypeLabel(x.PaymentTerm) == label).ToList();

                    return new { Label = label, Units = rows.Sum(x => x.TotalQuantity), Value = rows.Sum(x => x.InvoiceTotal) };
                })
                .ToList();

        decimal maxUnits =
            types.Max(x => x.Units);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Sales By Type",
            Note = "pieces and value of the period",
            Icon = "fas fa-chart-simple",
            Header = "Pieces",
            Header2 = "Value",
            Lines =
                types
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Label,
                        Share = Share(x.Units, maxUnits),
                        Value = Count(x.Units),
                        Value2 = x.Units > 0m ? Money(x.Value) : "-",
                        Zero = x.Units <= 0m
                    })
                    .ToList(),
            FootLabel = "Pieces sold in the period",
            FootValue = Count(inRange.Sum(x => x.TotalQuantity))
        });

        //=======================================================
        // Stock in hand (+ in transit) per accessory
        //=======================================================

        // by the list of Inventory Status - Accessories Stock (stock
        // by its movements : a batch keeps its first branch after a
        // transfer, so the batches cannot tell a branch's stock)
        Dictionary<long, decimal> stockOf =
            (await _stock.GetStockAsync(Ac, branchId ?? 0, 0, false)).Rows
                .GroupBy(x => x.ProductId)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Total));

        //=======================================================
        // Row 3b : Top Accessories
        //=======================================================

        List<long> rangeIds =
            inRange.Select(x => x.SalesInvoiceId).ToList();

        var sold =
            rangeIds.Count == 0
                ? new()
                : await _context.SalesInvoicesAcLineRows
                    .AsNoTracking()
                    .Where(l => rangeIds.Contains(l.SalesInvoiceId))
                    .GroupBy(l => new { l.ProductId, l.ProductName })
                    .Select(g => new { g.Key.ProductId, g.Key.ProductName, Quantity = g.Sum(x => x.Quantity) })
                    .ToListAsync();

        var top =
            sold
                .GroupBy(x => x.ProductId)
                .Select(g => new { ProductId = g.Key, Name = (g.First().ProductName ?? string.Empty).TrimStart('-', ' '), Quantity = g.Sum(x => x.Quantity) })
                .OrderByDescending(x => x.Quantity)
                .ThenBy(x => x.Name)
                .Take(Top)
                .ToList();

        decimal maxSold =
            top.Count == 0 ? 0m : top.Max(x => x.Quantity);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Top Accessories",
            Note = "sold in the period, stock in hand now",
            Icon = "fas fa-ranking-star",
            Header = "Sold",
            Header2 = "In Stock",
            Lines =
                top
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Name,
                        Share = Share(x.Quantity, maxSold),
                        Value = Count(x.Quantity),
                        Value2 = Count(stockOf.GetValueOrDefault(x.ProductId))
                    })
                    .ToList(),
            FootLabel = "Different accessories sold",
            FootValue = sold.Select(x => x.ProductId).Distinct().Count().ToString(Inv)
        });

        //=======================================================
        // Needs attention
        //=======================================================

        List<ModuleDashboardAttentionDto> attention =
            new();

        // a. stock alerts (the rule of Inventory Status; For Sale
        //    items only)
        var products =
            await _context.Accessoriess
                .AsNoTracking()
                .Where(a => !a.IsDeleted && a.IsActive && a.AccessoryUse == "For Sale")
                .Select(a => new { a.AccessoryId, a.AccessoryName, a.ReorderLevel, a.RedLevel })
                .ToListAsync();

        var alerts =
            products
                .Select(p =>
                {
                    decimal total = stockOf.GetValueOrDefault(p.AccessoryId);

                    string state =
                        total <= 0m ? "Out of stock"
                        : p.RedLevel > 0 && total <= p.RedLevel ? "Critical stock"
                        : p.ReorderLevel > 0 && total <= p.ReorderLevel ? "Low stock"
                        : string.Empty;

                    return new { p.AccessoryName, Total = total, State = state };
                })
                .Where(x => x.State.Length > 0)
                .ToList();

        int outOf = alerts.Count(x => x.State == "Out of stock");

        int critical = alerts.Count(x => x.State == "Critical stock");

        int lowStock = alerts.Count(x => x.State == "Low stock");

        // the ones still in hand come first : they can still be saved
        attention.AddRange(
            alerts
                .OrderBy(x => x.State == "Critical stock" ? 0 : x.State == "Low stock" ? 1 : 2)
                .ThenBy(x => x.AccessoryName)
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = x.State,
                    Color = x.State == "Low stock" ? "#b45309" : "#dc2626",
                    Title = x.AccessoryName,
                    Note = x.Total > 0m ? $"{Count(x.Total)} in hand" : "None in hand",
                    Days = -1,
                    Page = ProductsPage
                }));

        // b. saved, not posted yet
        attention.AddRange(
            unposted
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "Not posted",
                    Color = "#6d28d9",
                    Title = $"{x.InvoiceNo} is {x.Status}, not posted",
                    Note = x.CustomerName,
                    Days = Math.Max(0, today.DayNumber - x.InvoiceDate.DayNumber),
                    Page = InvoicesPage
                }));

        // c. customers with a due : Receivable Against Sales,
        //    Accessories, by invoice (the oldest first)
        int dueCount = 0;

        string dueTotal = string.Empty;

        try
        {
            PartyDuesReportDto dues =
                await _dues.GetReceivableAsync("invoice", branchId, Ac, null, null, workBranchId);

            dueCount = dues.Rows.Count;

            dueTotal =
                dues.Figures.LastOrDefault(x => x.Label == "Total")?.Value ?? string.Empty;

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

        // d. returns of the range
        attention.AddRange(
            returns
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "Returned",
                    Color = "#64748b",
                    Title = $"{x.ReturnNo} : accessories returned",
                    Note = $"{x.CustomerName} : {x.SalesInvoiceNo}",
                    Days = Math.Max(0, today.DayNumber - x.ReturnDate.DayNumber),
                    Page = ReturnsPage
                }));

        // the stock alerts first, then the oldest
        result.Attention =
            attention
                .OrderBy(x => x.Days < 0 ? 0 : 1)
                .ThenByDescending(x => x.Days)
                .ToList();

        List<string> notes =
            new();

        if (alerts.Count > 0)
        {
            notes.Add($"stock : {outOf} out, {critical} critical, {lowStock} low");
        }

        if (dueCount > 0)
        {
            notes.Add($"{dueCount} invoice(s) due : Tk {dueTotal}");
        }

        result.AttentionNote =
            notes.Count > 0 ? string.Join(" : ", notes) : "the oldest first";

        return result;
    }
}
