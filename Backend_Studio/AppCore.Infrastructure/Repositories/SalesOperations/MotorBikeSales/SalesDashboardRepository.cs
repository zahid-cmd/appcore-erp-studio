//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.AccountingRegisters;
using AppCore.Application.AccountsFinance.CashRemittance;
using AppCore.Application.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.Procurement.MotorBikePurchase;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.SalesOperations.MotorBikeSales;

//===============================================================
// Sales Operations Dashboard (the module's own dashboard; owner
// 2027-01-01). Hand-written, NEVER run Code Sync. Read only.
//
// Branch : the working branch ; a Corporate Office branch
// (WNG-<company>-00) sees every branch added together - the rule
// of Receivable Against Sales.
//
// One rule in one place :
//   Customers with a due   IPartyDuesRepository (Receivable Against
//                          Sales, Motor Bikes, by invoice)
//   Branch cash            ICashRemittanceService (the Cash button
//                          of the sales lists)
//   Waiting for delivery   the rule of Bike Deliveries (a posted
//                          invoice line still Pending)
//
// Collected : the Receipt Vouchers that carry a motor bike invoice
// (SIMB-) or booking (BKMB-) number. A cheque counts when it has
// cleared under such a receipt ; In-House EMI instalments and
// receipts typed by hand with no reference are not in it.
//===============================================================

public class SalesDashboardRepository
    : ISalesDashboardRepository
{
    private const string Mb = "MB";

    private const string Posted = "Posted";

    private const int TopModels = 5;

    private const int AttentionEach = 3;

    private const int WaitingDays = 3;

    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private readonly AppDbContext _context;

    private readonly IPartyDuesRepository _dues;

    private readonly ICashRemittanceService _cash;

    public SalesDashboardRepository(
        AppDbContext context,
        IPartyDuesRepository dues,
        ICashRemittanceService cash)
    {
        _context = context;
        _dues = dues;
        _cash = cash;
    }

    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && int.TryParse(parts[2], out int number)
            && number == 0;
    }

    // "Motor Bikes - REVOO - A12S" : the product type in front
    // says nothing on a motor bike dashboard
    private static string Short(string? name)
    {
        string text = (name ?? string.Empty).Trim();

        const string lead = "Motor Bikes - ";

        return text.StartsWith(lead, StringComparison.OrdinalIgnoreCase)
            ? text[lead.Length..].Trim()
            : text;
    }

    private static string TypeLabel(string? term, string? emiType)
    {
        string t = (term ?? string.Empty).Trim();

        string e = (emiType ?? string.Empty).Trim();

        if (t == "Credit")
        {
            return "Credit";
        }

        if (t == "EMI")
        {
            return e == "InHouse" ? "In-House EMI" : "Credit Card EMI";
        }

        // old rows saved before the sale types carry ''
        return "Cash";
    }

    public async Task<SalesDashboardDto> GetAsync(string? from, string? to, long workBranchId)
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

        DateOnly lastMonthStart =
            new DateOnly(last.Year, last.Month, 1).AddMonths(-1);

        DateOnly lastMonthEnd =
            lastMonthStart.AddMonths(1).AddDays(-1);

        SalesDashboardDto result =
            new()
            {
                From = HrCalendar.Day(first),
                To = HrCalendar.Day(last),
                Today = HrCalendar.Day(today),
                LastMonthLabel = lastMonthStart.ToString("MMM yyyy", Inv)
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

        //=======================================================
        // Posted invoices : today, the range and the month before
        //=======================================================

        DateOnly low =
            new[] { first, lastMonthStart, today }.Min();

        DateOnly high =
            new[] { last, today }.Max();

        var invoices =
            await _context.SalesInvoicesMbs
                .AsNoTracking()
                .Where(h => !h.IsDeleted
                            && h.Status == Posted
                            && h.InvoiceDate >= low
                            && h.InvoiceDate <= high
                            && (branchId == null || h.BranchId == branchId))
                .Select(h => new
                {
                    h.SalesInvoiceId,
                    h.InvoiceDate,
                    h.TotalQuantity,
                    Value = h.InvoiceTotal - h.RegistrationTotal - h.MembershipFeeTotal,
                    h.PaymentTerm,
                    h.EmiType
                })
                .ToListAsync();

        var inRange =
            invoices.Where(x => x.InvoiceDate >= first && x.InvoiceDate <= last).ToList();

        var ofToday =
            invoices.Where(x => x.InvoiceDate == today).ToList();

        result.SoldToday = ofToday.Sum(x => x.TotalQuantity);

        result.SoldRange = inRange.Sum(x => x.TotalQuantity);

        result.SoldLastMonth =
            invoices
                .Where(x => x.InvoiceDate >= lastMonthStart && x.InvoiceDate <= lastMonthEnd)
                .Sum(x => x.TotalQuantity);

        result.ValueToday = ofToday.Sum(x => x.Value);

        result.ValueRange = inRange.Sum(x => x.Value);

        string[] typeOrder =
            { "Cash", "Credit", "Credit Card EMI", "In-House EMI" };

        result.Types =
            typeOrder
                .Select(label =>
                {
                    var rows =
                        inRange.Where(x => TypeLabel(x.PaymentTerm, x.EmiType) == label).ToList();

                    return new SalesDashboardTypeDto
                    {
                        Label = label,
                        Units = rows.Sum(x => x.TotalQuantity),
                        Value = rows.Sum(x => x.Value)
                    };
                })
                .ToList();

        //=======================================================
        // Returns in the range (a take-back keeps the old sale a
        // sale : it is not counted as a return)
        //=======================================================

        var returns =
            await _context.SalesReturnRows
                .AsNoTracking()
                .Where(r => !r.IsDeleted
                            && r.ProductType == Mb
                            && r.Status == Posted
                            && !r.IsTakeBack
                            && r.ReturnDate >= first
                            && r.ReturnDate <= last
                            && (branchId == null || r.BranchId == branchId))
                .OrderByDescending(r => r.ReturnDate)
                .Select(r => new { r.ReturnNo, r.ReturnDate, r.CustomerName, r.TotalQuantity, r.SalesInvoiceNo })
                .ToListAsync();

        result.ReturnedRange = returns.Sum(x => x.TotalQuantity);

        //=======================================================
        // Collected : Receipt Vouchers of motor bike invoices and
        // bookings (a receipt reversed comes off)
        //=======================================================

        var receipts =
            await _context.VoucherEntryRows
                .AsNoTracking()
                .Where(x => x.VoucherType == VoucherTypes.Receipt
                            && x.VoucherDate >= (first < today ? first : today)
                            && x.VoucherDate <= high
                            && (x.ReferenceNo.StartsWith("SIMB-") || x.ReferenceNo.StartsWith("BKMB-"))
                            && (branchId == null || x.BranchId == branchId))
                .Select(x => new { x.VoucherDate, x.Debit, x.Credit, x.IsReversal })
                .ToListAsync();

        decimal Money(bool reversal, decimal debit, decimal credit) =>
            reversal ? -credit : debit;

        result.CollectedToday =
            receipts
                .Where(x => x.VoucherDate == today)
                .Sum(x => Money(x.IsReversal, x.Debit, x.Credit));

        result.CollectedRange =
            receipts
                .Where(x => x.VoucherDate >= first && x.VoucherDate <= last)
                .Sum(x => Money(x.IsReversal, x.Debit, x.Credit));

        //=======================================================
        // Branch cash : one branch only (the Cash button's figures)
        //=======================================================

        if (branchId is > 0)
        {
            try
            {
                CashRemittanceStatusDto cash =
                    await _cash.StatusAsync(branchId.Value, Mb);

                result.CashKnown = true;

                result.CashInHand = cash.Balance;

                result.CashCollectedToday = cash.CollectedToday;

                result.CashRemittedToday = cash.RemittedToday;

                result.CashMotorBikeToday =
                    cash.BySource
                        .Where(x => x.Label == "Motor Bike Sale")
                        .Sum(x => x.Amount);
            }
            catch (InvalidOperationException)
            {
                // no cash account for the branch yet : the card says so
                result.CashKnown = false;
            }
        }

        //=======================================================
        // Pipeline
        //=======================================================

        var quotations =
            await _context.SalesQuotationRows
                .AsNoTracking()
                .Where(q => !q.IsDeleted
                            && q.ProductType == Mb
                            && q.Status == "Open"
                            && (branchId == null || q.BranchId == branchId))
                .Select(q => q.ValidUntil)
                .ToListAsync();

        result.OpenQuotations = quotations.Count;

        result.ExpiredQuotations =
            quotations.Count(v => v.HasValue && v.Value < today);

        var bookings =
            await _context.BookingRows
                .AsNoTracking()
                .Where(b => !b.IsDeleted
                            && b.ProductType == Mb
                            && b.Status == "Open"
                            && (branchId == null || b.BranchId == branchId))
                .Select(b => b.AdvanceAmount)
                .ToListAsync();

        result.OpenBookings = bookings.Count;

        result.BookingAdvance = bookings.Sum();

        // the rule of Bike Deliveries : a posted invoice line with a
        // chassis, still Pending
        var waiting =
            await
            (
                from l in _context.SalesInvoicesMbLineRows.AsNoTracking()
                join h in _context.SalesInvoicesMbs.AsNoTracking()
                    on l.SalesInvoiceId equals h.SalesInvoiceId
                where !h.IsDeleted
                      && h.Status == Posted
                      && l.DeliveryStatus == "Pending"
                      && l.MotorBikeUnitId > 0
                      && (branchId == null || h.BranchId == branchId)
                orderby h.InvoiceDate
                select new { h.InvoiceNo, h.InvoiceDate, h.CustomerName, l.ProductName, l.ChassisNo }
            )
            .ToListAsync();

        result.PendingDelivery = waiting.Count;

        result.DeliveredRange =
            await _context.BikeDeliveriess
                .AsNoTracking()
                .CountAsync(d => !d.IsDeleted
                                 && d.Status == "Delivered"
                                 && d.DeliveryDate >= first
                                 && d.DeliveryDate <= last
                                 && (branchId == null || d.BranchId == branchId));

        //=======================================================
        // Top models : by bike model (every colour together), with
        // the stock in hand now
        //=======================================================

        var productModels =
            await
            (
                from p in _context.MotorBikess.AsNoTracking()
                join s in _context.ProductSubCategorys.AsNoTracking()
                    on p.ProductSubCategoryId equals s.ProductSubCategoryId
                select new { p.MotorBikeId, s.SubCategoryName }
            )
            .ToListAsync();

        Dictionary<long, string> modelOf =
            productModels
                .GroupBy(x => x.MotorBikeId)
                .ToDictionary(g => g.Key, g => Short(g.First().SubCategoryName));

        List<long> rangeIds =
            inRange.Select(x => x.SalesInvoiceId).ToList();

        var soldLines =
            rangeIds.Count == 0
                ? new()
                : await _context.SalesInvoicesMbLineRows
                    .AsNoTracking()
                    .Where(l => rangeIds.Contains(l.SalesInvoiceId))
                    .Select(l => new { l.ProductId, l.Quantity, l.ProductName })
                    .ToListAsync();

        var stock =
            await _context.Set<MotorBikeUnits>()
                .AsNoTracking()
                .Where(u => !u.IsDeleted
                            && u.Status == "InStock"
                            && (branchId == null || u.BranchId == branchId))
                .GroupBy(u => u.ProductId)
                .Select(g => new { ProductId = g.Key, Count = g.Count() })
                .ToListAsync();

        Dictionary<string, int> stockByModel =
            stock
                .GroupBy(x => modelOf.GetValueOrDefault(x.ProductId) ?? string.Empty)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Count));

        result.Models =
            soldLines
                .GroupBy(l =>
                {
                    string name =
                        modelOf.GetValueOrDefault(l.ProductId) ?? string.Empty;

                    return name.Length > 0 ? name : Short(l.ProductName);
                })
                .Select(g => new SalesDashboardModelDto
                {
                    Name = g.Key,
                    Units = g.Sum(x => x.Quantity),
                    Stock = stockByModel.GetValueOrDefault(g.Key)
                })
                .OrderByDescending(x => x.Units)
                .ThenBy(x => x.Name)
                .Take(TopModels)
                .ToList();

        //=======================================================
        // Needs attention
        //=======================================================

        List<SalesDashboardAttentionDto> attention =
            new();

        // a. saved, not posted yet
        var unposted =
            await _context.SalesInvoicesMbs
                .AsNoTracking()
                .Where(h => !h.IsDeleted
                            && (h.Status == "Draft" || h.Status == "Approved")
                            && (branchId == null || h.BranchId == branchId))
                .OrderBy(h => h.InvoiceDate)
                .Select(h => new { h.InvoiceNo, h.InvoiceDate, h.CustomerName, h.Status })
                .Take(AttentionEach)
                .ToListAsync();

        attention.AddRange(unposted.Select(x => new SalesDashboardAttentionDto
        {
            Kind = "Unposted",
            Title = $"{x.InvoiceNo} is {x.Status}, not posted",
            Note = x.CustomerName,
            Days = today.DayNumber - x.InvoiceDate.DayNumber,
            Page = "invoices"
        }));

        // b. invoiced, the bike still with us after 3 days
        attention.AddRange(
            waiting
                .Where(x => today.DayNumber - x.InvoiceDate.DayNumber > WaitingDays)
                .Take(AttentionEach)
                .Select(x => new SalesDashboardAttentionDto
                {
                    Kind = "Waiting",
                    Title = $"{Short(x.ProductName)} waiting for delivery",
                    Note = $"{x.CustomerName} : {x.InvoiceNo}",
                    Days = today.DayNumber - x.InvoiceDate.DayNumber,
                    Page = "deliveries"
                }));

        // c. customers with a due : Receivable Against Sales, Motor
        //    Bikes, by invoice (the oldest first)
        try
        {
            PartyDuesReportDto dues =
                await _dues.GetReceivableAsync("invoice", branchId, Mb, null, null, workBranchId);

            result.DueInvoices = dues.Rows.Count;

            result.DueTotal =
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

                attention.Add(new SalesDashboardAttentionDto
                {
                    Kind = "Due",
                    Title = $"{row[4]} owes Tk {row[8]}",
                    Note = row[0],
                    Days = days,
                    Page = "dues"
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
                .Select(x => new SalesDashboardAttentionDto
                {
                    Kind = "Return",
                    Title = $"{x.ReturnNo} : bike returned",
                    Note = $"{x.CustomerName} : {x.SalesInvoiceNo}",
                    Days = today.DayNumber - x.ReturnDate.DayNumber,
                    Page = "returns"
                }));

        result.Attention =
            attention
                .OrderByDescending(x => x.Days)
                .ToList();

        return result;
    }
}
