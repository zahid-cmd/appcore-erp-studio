//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.VATManagement.VATBooksReturns.VatBooks;
using AppCore.Domain.Entities.ResaleExchangeShop;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Domain.Entities.VATManagement.VATBooksReturns;
using AppCore.Domain.Platform.Inventory;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.VATManagement.VATBooksReturns;

//===============================================================
// VAT books (VAT Management > VAT Books & Returns; owner
// 2027-01-01). Hand-written, read only, NO Code Sync.
//
// Purchase Book (Mushak 6.1) : the Purchase rows of the VAT
// register, one row per purchased item :
//   a purchase with VAT (MB / SP / AC / Service Cafe),
//   a purchase return or a cancelled purchase (a reversal : shown
//     as minus, on its own date),
//   opening stock with VAT (party "Opening"; left out on demand).
// A register of purchases : it carries no stock balance.
//
// Sales Book (Mushak 6.2) : the Sale rows of the VAT register,
// one row per item sold :
//   Sales Invoices MB / SP / AC (SIMB / SISP / SIAC),
//   Service Invoices (SVI : the parts of the job and the service
//     charges), the charge of a Service Estimate (EST),
//   Service Cafe sales (SICF),
//   a Sales Return (SRMB / SRSP / SRAC) or a cancelled document
//     (a reversal : shown as minus, on its own date).
//   VAT = the whole VAT in the customer's price ; VAT at source is
//   kept for the MB / SP / AC counter sales only (0 elsewhere) ;
//   their difference is the VAT on the value addition.
//   A used bike sale carries no VAT : it writes no row.
//
// Purchase Sales Book (Mushak 6.2.1; owner 2027-01-01) : the
// Purchase and the Sale rows of one kind of goods (MB / SP / AC)
// in one list, in date order, with the stock balance of the
// product before and after each row.
//   The balance is counted from the VAT register itself (opening
//   stock + purchases - sales, from the first row ever), so the
//   three books agree. It is NOT the stock ledger : goods that
//   move without VAT (transfers, adjustments, gifts, used bikes)
//   are not in it.
//   Balance value = value without VAT. A sale takes the average
//   purchase value of the product out (not its sale price) ; a
//   sales return puts the same average back.
//   One branch : the balance of the product in that branch. All
//   branches (Corporate Office) : the company balance.
//   Service Cafe is left out : its sale rows carry no product.
//
// Monthly VAT Return (Mushak 9.1; owner 2027-01-01) : a WORKSHEET
// of one month (last month when no date is given), read only. The
// return itself is filed on the NBR system ; this page gives the
// figures to key in, counted from the VAT register and the VAT
// payments, so it agrees with the three books.
//   1 Supplies (output VAT) by kind and rate
//   2 Purchases (input VAT) by kind and rate ; opening stock and
//     used bike sales (no VAT) on lines of their own
//   3 Adjustments that increase VAT (purchase returns / cancels)
//   4 Adjustments that decrease VAT (sales returns / cancels)
//   5 Net VAT of the month, with the company's own split (VAT at
//     source, VAT payable on value addition, reimbursement)
//   6 Treasury deposits : the VAT payments dated in the month
//   7 Balance (brought forward, month, deposits, carried)
//   The official note numbers are NOT printed : the mapping is the
//   VAT consultant's.
//
// Dates   : the month of today when none is given. A search text
//           is looked for in every period (list date range rule).
// Branch  : the working branch ; a Corporate Office branch
//           (WNG-<company>-00) sees the branches of its company
//           and may pick one.
//===============================================================

public class VatBooksRepository
    : IVatBooksRepository
{
    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private static readonly (string Code, string Name)[] Types =
    {
        ("MB", "Motor Bikes"),
        ("SP", "Spare Parts & Lubricants"),
        ("AC", "Accessories"),
        ("CF", "Service Cafe")
    };

    private static readonly (string Code, string Name)[] SaleTypes =
    {
        ("MB", "Motor Bikes"),
        ("SP", "Spare Parts & Lubricants"),
        ("AC", "Accessories"),
        ("SV", "Service Charges"),
        ("CF", "Service Cafe")
    };

    private readonly AppDbContext _context;

    public VatBooksRepository(AppDbContext context)
    {
        _context = context;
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
        value.ToString("N2", Inv);

    private static string Qty(decimal value) =>
        value.ToString("0.##", Inv);

    private static string Day(DateOnly value) =>
        value.ToString("yyyy-MM-dd", Inv);

    private static DateOnly? ParseDay(string? value) =>
        DateOnly.TryParseExact((value ?? string.Empty).Trim(), "yyyy-MM-dd", Inv, DateTimeStyles.None, out DateOnly day)
            ? day
            : null;

    private static string TypeName(string code) =>
        SaleTypes.FirstOrDefault(x => x.Code == code).Name ?? code;

    // What a sale row is, by the document that wrote it
    private static string SaleKind(VatRegister x)
    {
        string type = (x.DocumentType ?? string.Empty).ToUpperInvariant();

        if (type.StartsWith("SR", StringComparison.Ordinal))
        {
            return "Sales Return";
        }

        if (x.IsReversal)
        {
            return "Cancelled";
        }

        return type switch
        {
            "SVI" => "Service Invoice",
            "EST" => "Service Estimate",
            "SICF" => "Cafe Sale",
            _ => "Sale"
        };
    }

    //===========================================================
    // Monthly VAT Return (worksheet)
    //===========================================================

    public async Task<VatBookReportDto> GetVatReturnAsync(string? from, string? to, long? branchId, long workBranchId)
    {
        DateOnly today =
            CashRemittanceRules.BusinessToday();

        // last month, unless told
        DateOnly monthStart =
            new DateOnly(today.Year, today.Month, 1).AddMonths(-1);

        DateOnly first =
            ParseDay(from) ?? monthStart;

        DateOnly last =
            ParseDay(to) ?? new DateOnly(first.Year, first.Month, 1).AddMonths(1).AddDays(-1);

        if (last < first)
        {
            (first, last) = (last, first);
        }

        var all =
            await
            (
                from b in _context.Set<Branches>().AsNoTracking()
                join w in _context.Set<Wings>().AsNoTracking()
                    on b.WingId equals w.WingId
                where !b.IsDeleted
                select new { b.BranchId, b.BranchName, b.CompanyId, w.WingCode }
            )
            .ToListAsync();

        var own =
            all.FirstOrDefault(x => x.BranchId == workBranchId);

        if (own == null)
        {
            throw new InvalidOperationException("Choose your branch (top bar) first.");
        }

        bool central =
            IsCorporateWing(own.WingCode);

        var company =
            all.Where(x => x.CompanyId == own.CompanyId).OrderBy(x => x.BranchName).ToList();

        long? picked =
            central
                ? (branchId.HasValue && company.Any(x => x.BranchId == branchId.Value) ? branchId : null)
                : workBranchId;

        List<long> branchIds =
            picked.HasValue
                ? new List<long> { picked.Value }
                : company.Select(x => x.BranchId).ToList();

        // the register up to the last day : the month, and what
        // came before it (the balance brought forward)
        var register =
            await _context.Set<VatRegister>()
                .AsNoTracking()
                .Where(x => branchIds.Contains(x.BranchId) && x.DocumentDate <= last)
                .Select(x => new
                {
                    x.Direction,
                    x.DocumentDate,
                    x.PartyType,
                    x.ProductType,
                    x.TaxableValue,
                    x.VatRate,
                    x.VatAmount,
                    x.VatAtSource,
                    x.VatClaimable,
                    x.IsReversal
                })
                .ToListAsync();

        var month =
            register.Where(x => x.DocumentDate >= first).ToList();

        // the VAT payments (Pay VAT) up to the last day
        var challans =
            await _context.Set<VatChallans>()
                .AsNoTracking()
                .Where(x => x.Status == "Paid" && x.ChallanDate <= last)
                .Select(x => new { x.VatChallanId, x.PaymentNo, x.ProductType, x.ChallanNo, x.ChallanDate, x.BranchId, x.PaidAmount, x.PayLedgerName })
                .ToListAsync();

        HashSet<long> companyIds =
            company.Select(x => x.BranchId).ToHashSet();

        challans =
            challans.Where(x => companyIds.Contains(x.BranchId)).ToList();

        Dictionary<long, decimal> paidOf =
            challans.ToDictionary(x => x.VatChallanId, x => x.PaidAmount);

        if (picked.HasValue)
        {
            // one branch : its own share of each payment
            List<long> ids =
                challans.Select(x => x.VatChallanId).ToList();

            var shares =
                await _context.Set<VatChallanBranches>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.VatChallanId))
                    .Select(x => new { x.VatChallanId, x.BranchId, x.PaidAmount })
                    .ToListAsync();

            var chassis =
                await _context.Set<VatChallanLines>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.VatChallanId) && !x.IsCancelled)
                    .Select(x => new { x.VatChallanId, x.InvoiceBranchId, x.VatPayable })
                    .ToListAsync();

            foreach (long id in ids)
            {
                paidOf[id] =
                    shares.Any(x => x.VatChallanId == id)
                        ? shares.Where(x => x.VatChallanId == id && x.BranchId == picked.Value).Sum(x => x.PaidAmount)
                        : chassis.Where(x => x.VatChallanId == id && x.InvoiceBranchId == picked.Value).Sum(x => x.VatPayable);
            }
        }

        // used bike sales : no VAT, value only
        decimal usedBikes =
            await _context.Set<UsedBikeSales>()
                .AsNoTracking()
                .Where(x => x.Status == "Posted" && branchIds.Contains(x.BranchId) && x.SaleDate >= first && x.SaleDate <= last)
                .SumAsync(x => (decimal?)x.SalePrice) ?? 0m;

        VatBookReportDto report =
            new()
            {
                From = Day(first),
                To = Day(last),
                BranchId = picked,
                BranchLocked = !central,
                Branches = company.Select(x => new VatBookOptionDto { Id = x.BranchId, Name = x.BranchName }).ToList(),
                Columns =
                    new()
                    {
                        new() { Header = "Section", Width = "250px" },
                        new() { Header = "Particulars", Width = "auto" },
                        new() { Header = "Detail", Under = 1 },
                        new() { Header = "Rate %", Width = "80px", Align = "right" },
                        new() { Header = "Value (Tk)", Width = "150px", Align = "right" },
                        new() { Header = "VAT (Tk)", Width = "140px", Align = "right" },
                        new() { Header = "Claimable / Paid (Tk)", Width = "170px", Align = "right" }
                    }
            };

        void Line(string section, string particulars, string detail, string rate, decimal? value, decimal? vat, decimal? third, bool minus = false)
        {
            if (minus)
            {
                report.Minus.Add(report.Rows.Count);
            }

            report.Rows.Add(
                new List<string>
                {
                    section,
                    particulars,
                    detail,
                    rate,
                    value.HasValue ? Money(value.Value) : string.Empty,
                    vat.HasValue ? Money(vat.Value) : string.Empty,
                    third.HasValue ? Money(third.Value) : string.Empty
                });
        }

        //-------------------------------------------------------
        // 1. Supplies
        //-------------------------------------------------------

        const string s1 = "1. Supplies (output VAT)";

        var sales =
            month.Where(x => x.Direction == "Sale" && !x.IsReversal).ToList();

        foreach (var g in sales.GroupBy(x => (x.ProductType, x.VatRate)).OrderBy(x => Array.FindIndex(SaleTypes, t => t.Code == x.Key.ProductType)).ThenByDescending(x => x.Key.VatRate))
        {
            Line(s1, TypeName(g.Key.ProductType), $"{g.Count()} line(s)", Qty(g.Key.VatRate), g.Sum(x => x.TaxableValue), g.Sum(x => x.VatAmount), null);
        }

        decimal outValue = sales.Sum(x => x.TaxableValue), outVat = sales.Sum(x => x.VatAmount);

        if (usedBikes != 0m)
        {
            Line(s1, "Sales without VAT (used bikes)", "value only", string.Empty, usedBikes, 0m, null);
        }

        Line(s1, "Total supplies", string.Empty, string.Empty, outValue + usedBikes, outVat, null);

        //-------------------------------------------------------
        // 2. Purchases
        //-------------------------------------------------------

        const string s2 = "2. Purchases (input VAT)";

        var buys =
            month.Where(x => x.Direction == "Purchase" && !x.IsReversal && x.PartyType != "Opening").ToList();

        foreach (var g in buys.GroupBy(x => (x.ProductType, x.VatRate)).OrderBy(x => Array.FindIndex(SaleTypes, t => t.Code == x.Key.ProductType)).ThenByDescending(x => x.Key.VatRate))
        {
            Line(s2, TypeName(g.Key.ProductType), $"{g.Count()} line(s)", Qty(g.Key.VatRate), g.Sum(x => x.TaxableValue), g.Sum(x => x.VatAmount), g.Sum(x => x.VatClaimable));
        }

        decimal inValue = buys.Sum(x => x.TaxableValue), inVat = buys.Sum(x => x.VatAmount), inClaim = buys.Sum(x => x.VatClaimable);

        Line(s2, "Total purchases", string.Empty, string.Empty, inValue, inVat, inClaim);

        var openings =
            month.Where(x => x.Direction == "Purchase" && !x.IsReversal && x.PartyType == "Opening").ToList();

        if (openings.Count > 0)
        {
            Line(s2, "Opening stock with VAT", "not in the total : not bought in this month", string.Empty, openings.Sum(x => x.TaxableValue), openings.Sum(x => x.VatAmount), openings.Sum(x => x.VatClaimable));
        }

        //-------------------------------------------------------
        // 3. / 4. Adjustments
        //-------------------------------------------------------

        const string s3 = "3. Adjustments that increase VAT";

        var buyBack =
            month.Where(x => x.Direction == "Purchase" && x.IsReversal).ToList();

        foreach (var g in buyBack.GroupBy(x => x.ProductType).OrderBy(x => Array.FindIndex(SaleTypes, t => t.Code == x.Key)))
        {
            Line(s3, "Purchase returns / cancels : " + TypeName(g.Key), $"{g.Count()} line(s)", string.Empty, g.Sum(x => x.TaxableValue), g.Sum(x => x.VatAmount), g.Sum(x => x.VatClaimable));
        }

        decimal upClaim = buyBack.Sum(x => x.VatClaimable);

        Line(s3, "Total increasing adjustments", "input VAT given back", string.Empty, buyBack.Sum(x => x.TaxableValue), buyBack.Sum(x => x.VatAmount), upClaim);

        const string s4 = "4. Adjustments that decrease VAT";

        var sellBack =
            month.Where(x => x.Direction == "Sale" && x.IsReversal).ToList();

        foreach (var g in sellBack.GroupBy(x => x.ProductType).OrderBy(x => Array.FindIndex(SaleTypes, t => t.Code == x.Key)))
        {
            Line(s4, "Sales returns / cancels : " + TypeName(g.Key), $"{g.Count()} line(s)", string.Empty, g.Sum(x => x.TaxableValue), g.Sum(x => x.VatAmount), null);
        }

        decimal downVat = sellBack.Sum(x => x.VatAmount);

        Line(s4, "Total decreasing adjustments", "output VAT taken back", string.Empty, sellBack.Sum(x => x.TaxableValue), downVat, null);

        //-------------------------------------------------------
        // 5. Net VAT of the month
        //-------------------------------------------------------

        const string s5 = "5. Net VAT of the month";

        decimal netOut = outVat - downVat;

        decimal netIn = inClaim - upClaim;

        decimal net = netOut - netIn;

        Line(s5, "Output VAT after adjustments", "section 1 less section 4", string.Empty, null, netOut, null);

        Line(s5, "Claimable input VAT after adjustments", "section 2 less section 3", string.Empty, null, null, netIn);

        Line(s5, "Net VAT of the month", net < 0m ? "input VAT is higher : carried forward" : "output less claimable input", string.Empty, null, net, null, net < 0m);

        // the company's own split of the output VAT (as the sale
        // posts it) : a return takes its own side back
        decimal source = 0m, payable = 0m, reimbursement = 0m;

        foreach (var x in month.Where(x => x.Direction == "Sale"))
        {
            decimal sign = x.IsReversal ? -1m : 1m;

            source += sign * x.VatAtSource;

            decimal addition = x.VatAmount - x.VatAtSource;

            if (addition >= 0m)
            {
                payable += sign * addition;
            }
            else
            {
                reimbursement += sign * -addition;
            }
        }

        Line(s5, "Of the output VAT : paid at source", "already paid with the purchase", string.Empty, null, source, null);

        Line(s5, "Of the output VAT : payable on value addition", "paid on Pay VAT", string.Empty, null, payable, null);

        Line(s5, "VAT reimbursement", "sale VAT below the VAT at source", string.Empty, null, reimbursement, null);

        //-------------------------------------------------------
        // 6. Treasury deposits
        //-------------------------------------------------------

        const string s6 = "6. Treasury deposits";

        decimal deposits = 0m;

        foreach (var c in challans.Where(x => x.ChallanDate >= first).OrderBy(x => x.ChallanDate).ThenBy(x => x.PaymentNo))
        {
            decimal paid = paidOf.GetValueOrDefault(c.VatChallanId);

            if (paid == 0m)
            {
                continue;
            }

            deposits += paid;

            Line(
                s6,
                $"{c.PaymentNo}  |  {TypeName(c.ProductType)}",
                string.Join("  |  ", new[] { c.ChallanDate.ToString("dd-MMM-yyyy", Inv), c.ChallanNo.Length > 0 ? "Challan " + c.ChallanNo : "Challan not entered", c.PayLedgerName }.Where(t => t.Length > 0)),
                string.Empty,
                null,
                null,
                paid);
        }

        Line(s6, "Total deposits", string.Empty, string.Empty, null, null, deposits);

        //-------------------------------------------------------
        // 7. Balance
        //-------------------------------------------------------

        const string s7 = "7. Balance";

        decimal before = 0m;

        foreach (var x in register.Where(x => x.DocumentDate < first))
        {
            decimal sign = x.IsReversal ? -1m : 1m;

            before += x.Direction == "Sale" ? sign * x.VatAmount : -sign * x.VatClaimable;
        }

        decimal paidBefore =
            challans.Where(x => x.ChallanDate < first).Sum(x => paidOf.GetValueOrDefault(x.VatChallanId));

        decimal forward = before - paidBefore;

        decimal carried = forward + net - deposits;

        Line(s7, "Brought forward", "by these books : output less claimable input less deposits, before the month", string.Empty, null, forward, null, forward < 0m);

        Line(s7, "Net VAT of the month", string.Empty, string.Empty, null, net, null, net < 0m);

        Line(s7, "Less deposits of the month", string.Empty, string.Empty, null, null, deposits);

        Line(s7, "Carried forward", carried < 0m ? "in the company's favour" : "still to pay", string.Empty, null, carried, null, carried < 0m);

        report.Figures =
            new()
            {
                new() { Label = "Output VAT", Value = Money(netOut) },
                new() { Label = "Claimable input VAT", Value = Money(netIn) },
                new() { Label = "VAT payable", Value = Money(payable) },
                new() { Label = "Reimbursement", Value = Money(reimbursement) },
                new() { Label = "Deposits", Value = Money(deposits) },
                new() { Label = "Net VAT of the month", Value = Money(net) }
            };

        return report;
    }

    //===========================================================
    // Purchase Sales Book
    //===========================================================

    private sealed class Stock
    {
        public decimal Qty;

        public decimal Value;

        // the last average value of one piece (kept for a sales
        // return that comes back to an empty stock)
        public decimal Average;

        public bool Shown;

        public decimal OpeningQty;

        public decimal OpeningValue;
    }

    public async Task<VatBookReportDto> GetPurchaseSalesBookAsync(string? from, string? to, string? type, long? branchId, string? text, long workBranchId)
    {
        DateOnly today =
            CashRemittanceRules.BusinessToday();

        DateOnly first =
            ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

        DateOnly last =
            ParseDay(to) ?? today;

        if (last < first)
        {
            (first, last) = (last, first);
        }

        string kind =
            (type ?? string.Empty).Trim().ToUpperInvariant();

        if (kind != "MB" && kind != "SP" && kind != "AC")
        {
            kind = "MB";
        }

        string search =
            (text ?? string.Empty).Trim().ToLowerInvariant();

        var all =
            await
            (
                from b in _context.Set<Branches>().AsNoTracking()
                join w in _context.Set<Wings>().AsNoTracking()
                    on b.WingId equals w.WingId
                where !b.IsDeleted
                select new { b.BranchId, b.BranchName, b.CompanyId, w.WingCode }
            )
            .ToListAsync();

        var own =
            all.FirstOrDefault(x => x.BranchId == workBranchId);

        if (own == null)
        {
            throw new InvalidOperationException("Choose your branch (top bar) first.");
        }

        bool central =
            IsCorporateWing(own.WingCode);

        var company =
            all.Where(x => x.CompanyId == own.CompanyId).OrderBy(x => x.BranchName).ToList();

        long? picked =
            central
                ? (branchId.HasValue && company.Any(x => x.BranchId == branchId.Value) ? branchId : null)
                : workBranchId;

        List<long> branchIds =
            picked.HasValue
                ? new List<long> { picked.Value }
                : company.Select(x => x.BranchId).ToList();

        Dictionary<long, string> branchName =
            company.ToDictionary(x => x.BranchId, x => x.BranchName);

        // every row of the kind, from the first one ever : the
        // balance is counted from the start
        IQueryable<VatRegister> query =
            _context.Set<VatRegister>()
                .AsNoTracking()
                .Where(x => x.ProductType == kind && branchIds.Contains(x.BranchId));

        if (search.Length == 0)
        {
            query = query.Where(x => x.DocumentDate <= last);
        }

        List<VatRegister> rows =
            (await query.ToListAsync())
                .OrderBy(x => x.DocumentDate)
                // of one day : what came in before what went out
                .ThenBy(x => x.Direction == "Purchase" ? 0 : 1)
                .ThenBy(x => x.VatRegisterId)
                .ToList();

        VatBookReportDto report =
            new()
            {
                From = Day(first),
                To = Day(last),
                Type = kind,
                BranchId = picked,
                BranchLocked = !central,
                Branches = company.Select(x => new VatBookOptionDto { Id = x.BranchId, Name = x.BranchName }).ToList(),
                Searched = search.Length > 0,
                Columns =
                    new()
                    {
                        new() { Header = "Date", Width = "100px" },
                        new() { Header = "Document No", Width = "180px" },
                        new() { Header = "Kind", Under = 1 },
                        new() { Header = "Party", Width = "auto" },
                        new() { Header = "BIN", Under = 3 },
                        new() { Header = "Product", Width = "auto" },
                        new() { Header = "Code", Under = 5 },
                        new() { Header = "Opening", Width = "96px", Align = "right" },
                        new() { Header = "Opening Value", Under = 7 },
                        new() { Header = "Pur. Qty", Width = "76px", Align = "right" },
                        new() { Header = "Purchase (Tk)", Width = "108px", Align = "right" },
                        new() { Header = "VAT (Tk)", Width = "92px", Align = "right" },
                        new() { Header = "Sale Qty", Width = "64px", Align = "right" },
                        new() { Header = "Sale (Tk)", Width = "108px", Align = "right" },
                        new() { Header = "VAT (Tk)", Width = "92px", Align = "right" },
                        new() { Header = "Closing", Width = "96px", Align = "right" },
                        new() { Header = "Closing Value", Under = 15 }
                    }
            };

        Dictionary<string, Stock> stock = new();

        decimal buyQty = 0m, buyValue = 0m, buyVat = 0m, sellQty = 0m, sellValue = 0m, sellVat = 0m;

        foreach (VatRegister x in rows)
        {
            string key =
                x.ProductId.HasValue ? x.ProductId.Value.ToString(Inv) : "C:" + x.ProductCode;

            if (!stock.TryGetValue(key, out Stock? s))
            {
                s = new Stock();

                stock[key] = s;
            }

            bool purchase = x.Direction == "Purchase";

            bool opening = purchase && x.PartyType == "Opening";

            // a reversal takes the figures back
            decimal sign = x.IsReversal ? -1m : 1m;

            decimal beforeQty = s.Qty, beforeValue = s.Value;

            if (purchase)
            {
                s.Qty += sign * x.Quantity;

                s.Value += sign * x.TaxableValue;
            }
            else
            {
                // out (or back in) at the average value of a piece
                decimal average =
                    s.Qty > 0m ? s.Value / s.Qty : s.Average;

                s.Qty -= sign * x.Quantity;

                s.Value -= sign * Math.Round(average * x.Quantity, 2, MidpointRounding.AwayFromZero);
            }

            if (s.Qty > 0m)
            {
                s.Average = s.Value / s.Qty;
            }
            else if (s.Qty == 0m)
            {
                // nothing left : no value left (rounding)
                s.Value = 0m;
            }

            bool show =
                search.Length > 0
                    ? x.DocumentNo.ToLower().Contains(search)
                        || x.PartyName.ToLower().Contains(search)
                        || x.PartyBin.ToLower().Contains(search)
                        || x.ProductName.ToLower().Contains(search)
                        || x.ProductCode.ToLower().Contains(search)
                    : x.DocumentDate >= first;

            if (!show)
            {
                continue;
            }

            if (!s.Shown)
            {
                s.Shown = true;

                s.OpeningQty = beforeQty;

                s.OpeningValue = beforeValue;
            }

            string what =
                purchase
                    ? opening ? "Opening Stock"
                        : !x.IsReversal ? "Purchase"
                        : x.DocumentType.StartsWith("PR", StringComparison.OrdinalIgnoreCase) ? "Purchase Return"
                        : "Purchase Cancelled"
                    : x.DocumentType.StartsWith("SR", StringComparison.OrdinalIgnoreCase) ? "Sales Return"
                        : x.IsReversal ? "Sale Cancelled"
                        : SaleKind(x);

            string place =
                picked.HasValue ? string.Empty : branchName.GetValueOrDefault(x.BranchId, string.Empty);

            if (x.IsReversal)
            {
                report.Minus.Add(report.Rows.Count);
            }

            report.Rows.Add(
                new List<string>
                {
                    Day(x.DocumentDate),
                    x.DocumentNo,
                    string.Join("  |  ", new[] { what, place }.Where(t => t.Length > 0)),
                    opening ? "Opening Stock" : x.PartyName,
                    x.PartyBin.Length > 0 ? "BIN " + x.PartyBin : string.Empty,
                    x.ProductName,
                    x.ProductCode,
                    Qty(beforeQty),
                    Money(beforeValue),
                    purchase ? Qty(sign * x.Quantity) : string.Empty,
                    purchase ? Money(sign * x.TaxableValue) : string.Empty,
                    purchase ? Money(sign * x.VatAmount) : string.Empty,
                    purchase ? string.Empty : Qty(sign * x.Quantity),
                    purchase ? string.Empty : Money(sign * x.TaxableValue),
                    purchase ? string.Empty : Money(sign * x.VatAmount),
                    Qty(s.Qty),
                    Money(s.Value)
                });

            if (purchase)
            {
                buyQty += sign * x.Quantity;

                buyValue += sign * x.TaxableValue;

                buyVat += sign * x.VatAmount;
            }
            else
            {
                sellQty += sign * x.Quantity;

                sellValue += sign * x.TaxableValue;

                sellVat += sign * x.VatAmount;
            }
        }

        // The stock at the two ends : every product of the kind ; a
        // search counts the products it found only. A product with
        // no row in the dates stood still : opening = closing.
        List<Stock> counted =
            (search.Length > 0 ? stock.Values.Where(x => x.Shown) : stock.Values).ToList();

        decimal openQty = counted.Sum(x => x.Shown ? x.OpeningQty : x.Qty);

        decimal openValue = counted.Sum(x => x.Shown ? x.OpeningValue : x.Value);

        decimal closeQty = counted.Sum(x => x.Qty);

        decimal closeValue = counted.Sum(x => x.Value);

        report.Totals =
            new()
            {
                string.Empty,
                "Total",
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                Qty(openQty),
                Money(openValue),
                Qty(buyQty),
                Money(buyValue),
                Money(buyVat),
                Qty(sellQty),
                Money(sellValue),
                Money(sellVat),
                Qty(closeQty),
                Money(closeValue)
            };

        report.Figures =
            new()
            {
                new() { Label = "Opening stock", Value = $"{Qty(openQty)} pcs | {Money(openValue)}" },
                new() { Label = "Purchases", Value = Money(buyValue) },
                new() { Label = "Purchase VAT", Value = Money(buyVat) },
                new() { Label = "Sales", Value = Money(sellValue) },
                new() { Label = "Sales VAT", Value = Money(sellVat) },
                new() { Label = "Closing stock", Value = $"{Qty(closeQty)} pcs | {Money(closeValue)}" }
            };

        return report;
    }

    //===========================================================
    // Sales Book
    //===========================================================

    public async Task<VatBookReportDto> GetSalesBookAsync(string? from, string? to, string? type, long? branchId, string? text, long workBranchId)
    {
        DateOnly today =
            CashRemittanceRules.BusinessToday();

        DateOnly first =
            ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

        DateOnly last =
            ParseDay(to) ?? today;

        if (last < first)
        {
            (first, last) = (last, first);
        }

        string kind =
            (type ?? string.Empty).Trim().ToUpperInvariant();

        if (!SaleTypes.Any(x => x.Code == kind))
        {
            kind = string.Empty;
        }

        string search =
            (text ?? string.Empty).Trim().ToLowerInvariant();

        var all =
            await
            (
                from b in _context.Set<Branches>().AsNoTracking()
                join w in _context.Set<Wings>().AsNoTracking()
                    on b.WingId equals w.WingId
                where !b.IsDeleted
                select new { b.BranchId, b.BranchName, b.CompanyId, w.WingCode }
            )
            .ToListAsync();

        var own =
            all.FirstOrDefault(x => x.BranchId == workBranchId);

        if (own == null)
        {
            throw new InvalidOperationException("Choose your branch (top bar) first.");
        }

        bool central =
            IsCorporateWing(own.WingCode);

        var company =
            all.Where(x => x.CompanyId == own.CompanyId).OrderBy(x => x.BranchName).ToList();

        long? picked =
            central
                ? (branchId.HasValue && company.Any(x => x.BranchId == branchId.Value) ? branchId : null)
                : workBranchId;

        List<long> branchIds =
            picked.HasValue
                ? new List<long> { picked.Value }
                : company.Select(x => x.BranchId).ToList();

        Dictionary<long, string> branchName =
            company.ToDictionary(x => x.BranchId, x => x.BranchName);

        IQueryable<VatRegister> query =
            _context.Set<VatRegister>()
                .AsNoTracking()
                .Where(x => x.Direction == "Sale" && branchIds.Contains(x.BranchId));

        if (kind.Length > 0)
        {
            query = query.Where(x => x.ProductType == kind);
        }

        if (search.Length > 0)
        {
            query =
                query.Where(x =>
                    x.DocumentNo.ToLower().Contains(search)
                    || x.PartyName.ToLower().Contains(search)
                    || x.PartyCode.ToLower().Contains(search)
                    || x.PartyBin.ToLower().Contains(search)
                    || x.ProductName.ToLower().Contains(search)
                    || x.ProductCode.ToLower().Contains(search));
        }
        else
        {
            query = query.Where(x => x.DocumentDate >= first && x.DocumentDate <= last);
        }

        List<VatRegister> rows =
            await query
                .OrderBy(x => x.DocumentDate)
                .ThenBy(x => x.DocumentNo)
                .ThenBy(x => x.VatRegisterId)
                .ToListAsync();

        VatBookReportDto report =
            new()
            {
                From = Day(first),
                To = Day(last),
                Type = kind,
                BranchId = picked,
                BranchLocked = !central,
                Branches = company.Select(x => new VatBookOptionDto { Id = x.BranchId, Name = x.BranchName }).ToList(),
                Searched = search.Length > 0,
                Columns =
                    new()
                    {
                        new() { Header = "Date", Width = "100px" },
                        new() { Header = "Invoice No", Width = "185px" },
                        new() { Header = "Kind", Under = 1 },
                        new() { Header = "Customer", Width = "auto" },
                        new() { Header = "BIN", Under = 3 },
                        new() { Header = "Product / Service", Width = "auto" },
                        new() { Header = "Code", Under = 5 },
                        new() { Header = "Qty", Width = "56px", Align = "right" },
                        new() { Header = "Value (Tk)", Width = "110px", Align = "right" },
                        new() { Header = "Rate %", Width = "62px", Align = "right" },
                        new() { Header = "VAT (Tk)", Width = "98px", Align = "right" },
                        new() { Header = "At Source (Tk)", Width = "108px", Align = "right" },
                        new() { Header = "Value Addition (Tk)", Width = "128px", Align = "right" },
                        new() { Header = "Total (Tk)", Width = "112px", Align = "right" }
                    }
            };

        decimal value = 0m, vat = 0m, source = 0m, backVat = 0m, quantity = 0m;

        // the value addition, split as the sale posts it (owner
        // 2027-01-01) : above the VAT at source it is VAT Payable,
        // below it is VAT Reimbursement. A return takes its own
        // side back.
        decimal payable = 0m, reimbursement = 0m;

        foreach (VatRegister x in rows)
        {
            // a reversal takes the figures back
            decimal sign = x.IsReversal ? -1m : 1m;

            string place =
                picked.HasValue ? string.Empty : branchName.GetValueOrDefault(x.BranchId, string.Empty);

            if (x.IsReversal)
            {
                report.Minus.Add(report.Rows.Count);
            }

            report.Rows.Add(
                new List<string>
                {
                    Day(x.DocumentDate),
                    x.DocumentNo,
                    string.Join("  |  ", new[] { SaleKind(x), TypeName(x.ProductType), place }.Where(t => t.Length > 0)),
                    x.PartyName,
                    x.PartyBin.Length > 0 ? "BIN " + x.PartyBin : string.Empty,
                    x.ProductName,
                    x.ProductCode,
                    Qty(sign * x.Quantity),
                    Money(sign * x.TaxableValue),
                    Qty(x.VatRate),
                    Money(sign * x.VatAmount),
                    Money(sign * x.VatAtSource),
                    Money(sign * (x.VatAmount - x.VatAtSource)),
                    Money(sign * (x.TaxableValue + x.VatAmount))
                });

            quantity += sign * x.Quantity;

            value += sign * x.TaxableValue;

            vat += sign * x.VatAmount;

            source += sign * x.VatAtSource;

            decimal addition = x.VatAmount - x.VatAtSource;

            if (addition >= 0m)
            {
                payable += sign * addition;
            }
            else
            {
                reimbursement += sign * -addition;
            }

            if (x.IsReversal)
            {
                backVat += x.VatAmount;
            }
        }

        report.Totals =
            new()
            {
                string.Empty,
                "Total",
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                Qty(quantity),
                Money(value),
                string.Empty,
                Money(vat),
                Money(source),
                Money(vat - source),
                Money(value + vat)
            };

        int invoices =
            rows.Where(x => !x.IsReversal).Select(x => (x.DocumentType, x.DocumentNo)).Distinct().Count();

        report.Figures =
            new()
            {
                new() { Label = "Invoices", Value = invoices.ToString(Inv) },
                new() { Label = "Value without VAT", Value = Money(value) },
                new() { Label = "VAT at source", Value = Money(source) },
                new() { Label = "VAT payable", Value = Money(payable) },
                new() { Label = "Reimbursement", Value = Money(reimbursement) },
                new() { Label = "Returns VAT", Value = Money(backVat) },
                new() { Label = "VAT on sales (net)", Value = Money(vat) }
            };

        return report;
    }

    //===========================================================
    // Purchase Book
    //===========================================================

    public async Task<VatBookReportDto> GetPurchaseBookAsync(string? from, string? to, string? type, long? branchId, bool withOpening, string? text, long workBranchId)
    {
        DateOnly today =
            CashRemittanceRules.BusinessToday();

        DateOnly first =
            ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

        DateOnly last =
            ParseDay(to) ?? today;

        if (last < first)
        {
            (first, last) = (last, first);
        }

        string kind =
            (type ?? string.Empty).Trim().ToUpperInvariant();

        if (!Types.Any(x => x.Code == kind))
        {
            kind = string.Empty;
        }

        string search =
            (text ?? string.Empty).Trim().ToLowerInvariant();

        //=======================================================
        // Branch
        //=======================================================

        var all =
            await
            (
                from b in _context.Set<Branches>().AsNoTracking()
                join w in _context.Set<Wings>().AsNoTracking()
                    on b.WingId equals w.WingId
                where !b.IsDeleted
                select new { b.BranchId, b.BranchName, b.CompanyId, w.WingCode }
            )
            .ToListAsync();

        var own =
            all.FirstOrDefault(x => x.BranchId == workBranchId);

        if (own == null)
        {
            throw new InvalidOperationException("Choose your branch (top bar) first.");
        }

        bool central =
            IsCorporateWing(own.WingCode);

        var company =
            all.Where(x => x.CompanyId == own.CompanyId).OrderBy(x => x.BranchName).ToList();

        long? picked =
            central
                ? (branchId.HasValue && company.Any(x => x.BranchId == branchId.Value) ? branchId : null)
                : workBranchId;

        List<long> branchIds =
            picked.HasValue
                ? new List<long> { picked.Value }
                : company.Select(x => x.BranchId).ToList();

        Dictionary<long, string> branchName =
            company.ToDictionary(x => x.BranchId, x => x.BranchName);

        //=======================================================
        // The rows
        //=======================================================

        IQueryable<VatRegister> query =
            _context.Set<VatRegister>()
                .AsNoTracking()
                .Where(x => x.Direction == "Purchase" && branchIds.Contains(x.BranchId));

        if (kind.Length > 0)
        {
            query = query.Where(x => x.ProductType == kind);
        }

        if (!withOpening)
        {
            query = query.Where(x => x.PartyType != "Opening");
        }

        if (search.Length > 0)
        {
            query =
                query.Where(x =>
                    x.DocumentNo.ToLower().Contains(search)
                    || x.MushakNo.ToLower().Contains(search)
                    || x.PartyName.ToLower().Contains(search)
                    || x.PartyBin.ToLower().Contains(search)
                    || x.ProductName.ToLower().Contains(search)
                    || x.ProductCode.ToLower().Contains(search));
        }
        else
        {
            query = query.Where(x => x.DocumentDate >= first && x.DocumentDate <= last);
        }

        List<VatRegister> rows =
            await query
                .OrderBy(x => x.DocumentDate)
                .ThenBy(x => x.DocumentNo)
                .ThenBy(x => x.VatRegisterId)
                .ToListAsync();

        VatBookReportDto report =
            new()
            {
                From = Day(first),
                To = Day(last),
                Type = kind,
                BranchId = picked,
                BranchLocked = !central,
                Branches = company.Select(x => new VatBookOptionDto { Id = x.BranchId, Name = x.BranchName }).ToList(),
                WithOpening = withOpening,
                Searched = search.Length > 0,
                Columns =
                    new()
                    {
                        new() { Header = "Date", Width = "100px" },
                        new() { Header = "Purchase No", Width = "185px" },
                        new() { Header = "Kind", Under = 1 },
                        new() { Header = "Mushak 6.3", Width = "115px" },
                        new() { Header = "Mushak Date", Under = 3 },
                        new() { Header = "Supplier", Width = "auto" },
                        new() { Header = "BIN", Under = 5 },
                        new() { Header = "Product", Width = "auto" },
                        new() { Header = "Code", Under = 7 },
                        new() { Header = "Qty", Width = "56px", Align = "right" },
                        new() { Header = "Value (Tk)", Width = "110px", Align = "right" },
                        new() { Header = "Rate %", Width = "62px", Align = "right" },
                        new() { Header = "VAT (Tk)", Width = "98px", Align = "right" },
                        new() { Header = "Claimable (Tk)", Width = "112px", Align = "right" },
                        new() { Header = "Total (Tk)", Width = "112px", Align = "right" }
                    }
            };

        decimal value = 0m, vat = 0m, claim = 0m, backVat = 0m, quantity = 0m;

        foreach (VatRegister x in rows)
        {
            // a reversal takes the figures back
            decimal sign = x.IsReversal ? -1m : 1m;

            bool opening = x.PartyType == "Opening";

            string what =
                opening ? "Opening Stock"
                : !x.IsReversal ? "Purchase"
                : x.DocumentType.StartsWith("PR", StringComparison.OrdinalIgnoreCase) ? "Purchase Return"
                : "Cancelled";

            string place =
                picked.HasValue ? string.Empty : branchName.GetValueOrDefault(x.BranchId, string.Empty);

            if (x.IsReversal)
            {
                report.Minus.Add(report.Rows.Count);
            }

            report.Rows.Add(
                new List<string>
                {
                    Day(x.DocumentDate),
                    x.DocumentNo,
                    string.Join("  |  ", new[] { what, TypeName(x.ProductType), place }.Where(t => t.Length > 0)),
                    x.MushakNo,
                    x.MushakDate.HasValue ? Day(x.MushakDate.Value) : string.Empty,
                    opening ? "Opening Stock" : x.PartyName,
                    x.PartyBin.Length > 0 ? "BIN " + x.PartyBin : string.Empty,
                    x.ProductName,
                    x.ProductCode,
                    Qty(sign * x.Quantity),
                    Money(sign * x.TaxableValue),
                    Qty(x.VatRate),
                    Money(sign * x.VatAmount),
                    Money(sign * x.VatClaimable),
                    Money(sign * (x.TaxableValue + x.VatAmount))
                });

            quantity += sign * x.Quantity;

            value += sign * x.TaxableValue;

            vat += sign * x.VatAmount;

            claim += sign * x.VatClaimable;

            if (x.IsReversal)
            {
                backVat += x.VatAmount;
            }
        }

        // the total line of the paper, under the same columns
        report.Totals =
            new()
            {
                string.Empty,
                "Total",
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                string.Empty,
                Qty(quantity),
                Money(value),
                string.Empty,
                Money(vat),
                Money(claim),
                Money(value + vat)
            };

        int bills =
            rows.Where(x => !x.IsReversal).Select(x => (x.DocumentType, x.DocumentNo)).Distinct().Count();

        report.Figures =
            new()
            {
                new() { Label = "Bills", Value = bills.ToString(Inv) },
                new() { Label = "Value without VAT", Value = Money(value) },
                new() { Label = "Claimable VAT", Value = Money(claim) },
                new() { Label = "Not claimable VAT", Value = Money(vat - claim) },
                new() { Label = "Returns VAT", Value = Money(backVat) },
                new() { Label = "VAT on purchases (net)", Value = Money(vat) }
            };

        return report;
    }
}
