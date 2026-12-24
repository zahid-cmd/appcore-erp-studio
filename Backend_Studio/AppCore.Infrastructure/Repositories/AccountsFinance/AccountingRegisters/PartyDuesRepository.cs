//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.AccountingRegisters;
using AppCore.Domain.Entities.AccountsFinance.VoucherManagement;
using AppCore.Domain.Entities.EmiManagement.InHouseEmi;
using AppCore.Domain.Entities.Procurement.AccessoriesPurchase;
using AppCore.Domain.Entities.Procurement.MotorBikePurchase;
using AppCore.Domain.Entities.Procurement.Shared;
using AppCore.Domain.Entities.Procurement.SparePartsLubricantPurchase;
using AppCore.Domain.Entities.ResaleExchangeShop;
using AppCore.Domain.Entities.SalesOperations.AccessoriesSales;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Entities.SalesOperations.SparePartsLubricantSales;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

using CustomerProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using SupplierProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.SupplierProfiles;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.AccountsFinance.AccountingRegisters;


//===============================================================
// Party dues reports (owner 2026-12-09; hand-written, read-only)
//
// Receivable Against Sales
//   A receipt only credits the customer's ledger, it is not tied
//   to one invoice. So what the customer owes now (the balance of
//   his receivable ledger) is given to his posted invoices that
//   were saved with a due - the five business lines together
//   (Motor Bikes, Spare Parts, Accessories, Service, Resale &
//   Exchange : used bike sales) - the newest first : the oldest invoice
//   is the one paid first (owner 2026-12-09). Never more than the
//   due saved on the invoice.
//   The principal still due of his In-House EMI agreements is
//   taken off the balance first : it is shown on the EMI tab.
//   What is left of the balance after the invoices (an opening
//   balance, a charge ...) is "Other" on the customer tab.
//
// Accounts Payable
//   The same way for the purchases : the credit balance of the
//   supplier's payable ledger is given to his posted purchases,
//   the newest first. Resale & Exchange : a used bike is bought
//   from a customer, so it is the credit balance of his ledger,
//   given to his posted Purchases - Used Bikes.
//
// As of today, or of a back date (owner 2026-12-09) : only the
// ledger entries and the documents dated up to that day count;
// the EMI figures are worked out from the EMI Collections up to
// that day. Read as they are today, whatever the date : a
// document cancelled later (it is not listed) and the stage of a
// check. Nothing is stored.
//===============================================================

public class PartyDuesRepository
    : IPartyDuesRepository
{
    private readonly AppDbContext _context;

    private const string Posted = "Posted";

    private const string TermEmi = "EMI";

    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    // The types, in the order they are shown (code, name)
    // (receivable : the spare parts invoices go with Service, one
    // line "Service & Spare Parts" - owner 2026-12-09)
    private static readonly (string Code, string Name)[] SaleTypes =
    {
        ("MB", "Motor Bikes"),
        ("SV", "Service & Spare Parts"),
        ("AC", "Accessories"),
        ("RX", "Resale & Exchange")
    };

    private static readonly (string Code, string Name)[] PurchaseTypes =
    {
        ("MB", "Motor Bikes"),
        ("SP", "Spare Parts"),
        ("AC", "Accessories"),
        ("CF", "Service Cafe"),
        ("FA", "Assets & Tools"),
        ("RX", "Resale & Exchange")
    };

    public PartyDuesRepository(AppDbContext context)
    {
        _context = context;
    }


    //===========================================================
    // One open document (invoice / purchase)
    //===========================================================

    private sealed class Open
    {
        public string Type { get; set; } = string.Empty;

        public long Id { get; set; }

        public string No { get; set; } = string.Empty;

        public DateOnly Date { get; set; }

        // when the document was made : the balance goes to the one
        // made last first (owner 2026-12-13), not by its date
        public DateTime Made { get; set; }

        public long BranchId { get; set; }

        public string PartyCode { get; set; } = string.Empty;

        public string PartyName { get; set; } = string.Empty;

        public string Phone { get; set; } = string.Empty;

        public string Ledger { get; set; } = string.Empty;

        public string Reference { get; set; } = string.Empty;

        public decimal Total { get; set; }

        // Purchases : what the purchase's own voucher took off the
        // supplier (the price card allowance ...). Not a payment.
        public decimal Less { get; set; }

        // The due saved on the document
        public decimal Saved { get; set; }

        // The due left now
        public decimal Due { get; set; }

        // Purchases : what was sent back to the supplier against this
        // purchase (a return debits his ledger like a payment does;
        // it is shown apart from "Paid" - owner 2026-12-23)
        public decimal Returned { get; set; }
    }

    private static string Money(decimal value) =>
        value.ToString("N2", Inv);

    private static string TypeName((string Code, string Name)[] types, string code) =>
        types.FirstOrDefault(x => x.Code == code).Name ?? code;


    //===========================================================
    // Branches : a Corporate Office branch (WNG-<company>-00) sees
    // every branch; any other branch sees itself only
    //===========================================================

    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && int.TryParse(parts[2], out int number)
            && number == 0;
    }

    // The day asked : never after today
    private static DateOnly DayOf(string? asOn)
    {
        DateOnly today = HrCalendar.Today();

        DateOnly day = HrCalendar.ParseDay(asOn) ?? today;

        return day > today ? today : day;
    }

    private async Task<Dictionary<long, string>> ScopeAsync(PartyDuesReportDto result, long? branchId, long workBranchId, DateOnly day)
    {
        var rows =
            await
            (
                from b in _context.Set<Branches>().AsNoTracking()
                join w in _context.Set<Wings>().AsNoTracking()
                    on b.WingId equals w.WingId
                where !b.IsDeleted
                orderby b.BranchName
                select new { b.BranchId, b.BranchName, b.IsActive, w.WingCode }
            )
            .ToListAsync();

        var own =
            rows.FirstOrDefault(x => x.BranchId == workBranchId);

        bool all =
            own == null || IsCorporateWing(own.WingCode);

        result.BranchLocked = !all;

        result.Branches =
            rows
                .Where(x => all ? x.IsActive : x.BranchId == workBranchId)
                .Select(x => new PartyDuesLookupDto { Id = x.BranchId, Name = x.BranchName })
                .ToList();

        result.BranchId =
            all
                ? (branchId is > 0 ? branchId : null)
                : workBranchId;

        result.AsOn = HrCalendar.Day(day);

        return rows.ToDictionary(x => x.BranchId, x => x.BranchName);
    }

    private async Task<Dictionary<string, decimal>> BalancesAsync(IReadOnlyCollection<string> ledgers, DateOnly day)
    {
        if (ledgers.Count == 0)
        {
            return new Dictionary<string, decimal>();
        }

        return
            (
                await _context.Set<VoucherEntries>()
                    .AsNoTracking()
                    .Where(x => ledgers.Contains(x.LedgerCode) && x.VoucherDate <= day)
                    .GroupBy(x => x.LedgerCode)
                    .Select(g => new { Code = g.Key, Balance = g.Sum(x => x.Debit - x.Credit) })
                    .ToListAsync()
            )
            .ToDictionary(x => x.Code, x => x.Balance);
    }

    // Gives the balance of every ledger to its documents, the one
    // made last first (owner 2026-12-13 : a back-dated bill looked
    // paid and its due sat on a later-dated bill that was received
    // in full). Answers what is left of each balance.
    private static Dictionary<string, decimal> Allocate(List<Open> open, Dictionary<string, decimal> owed)
    {
        Dictionary<string, decimal> left = new();

        foreach (IGrouping<string, Open> group in open.GroupBy(x => x.Ledger))
        {
            if (group.Key.Length == 0)
            {
                // no ledger of its own : the due saved on it stands
                foreach (Open x in group)
                {
                    x.Due = x.Saved;
                }

                continue;
            }

            decimal rest =
                Math.Max(0m, owed.GetValueOrDefault(group.Key));

            foreach (Open x in group.OrderByDescending(x => x.Made).ThenByDescending(x => x.Date).ThenByDescending(x => x.Type).ThenByDescending(x => x.Id))
            {
                x.Due = Math.Min(rest, x.Saved);

                rest -= x.Due;
            }

            left[group.Key] = rest;
        }

        return left;
    }

    private static bool Matches(Open x, string find) =>
        find.Length == 0
        || x.No.ToLower().Contains(find)
        || x.PartyName.ToLower().Contains(find)
        || x.PartyCode.ToLower().Contains(find)
        || x.Phone.ToLower().Contains(find)
        || x.Reference.ToLower().Contains(find);


    //===========================================================
    // Receivable Against Sales
    //===========================================================

    private async Task<List<Open>> SalesAsync<T>(string type, DateOnly day)
        where T : SalesInvoiceHeader
    {
        var rows =
            await _context.Set<T>()
                .AsNoTracking()
                .Where(x =>
                    !x.IsDeleted
                    && x.Status == Posted
                    && x.InvoiceDate <= day
                    && x.PaymentTerm != TermEmi
                    && (x.DueAmount > 0m || x.ReceiptVoucherId != null))
                .Select(x => new
                {
                    x.SalesInvoiceId,
                    x.InvoiceNo,
                    x.InvoiceDate,
                    x.CreatedDate,
                    x.BranchId,
                    x.CustomerCode,
                    x.CustomerName,
                    x.CustomerPhone,
                    x.ReceivableLedgerCode,
                    x.InvoiceTotal,
                    x.DueAmount,
                    x.ReceiptVoucherId
                })
                .ToListAsync();

        // a dishonoured check of the invoice's own receipt is due
        // again (the same as on the sales list)
        List<long> receipts =
            rows.Where(x => x.ReceiptVoucherId != null).Select(x => x.ReceiptVoucherId!.Value).Distinct().ToList();

        Dictionary<long, decimal> bounced =
            receipts.Count == 0
                ? new Dictionary<long, decimal>()
                : (await _context.Set<ReceiptVoucherPayments>()
                        .AsNoTracking()
                        .Where(p => receipts.Contains(p.ReceiptVoucherId) && p.Mode == "Check" && p.CheckStatus == "Dishonoured")
                        .Select(p => new { p.ReceiptVoucherId, p.Amount })
                        .ToListAsync())
                    .GroupBy(p => p.ReceiptVoucherId)
                    .ToDictionary(g => g.Key, g => g.Sum(p => p.Amount));

        return rows
            .Select(x => new Open
            {
                Type = type,
                Id = x.SalesInvoiceId,
                No = x.InvoiceNo,
                Date = x.InvoiceDate,
                Made = x.CreatedDate,
                BranchId = x.BranchId,
                PartyCode = x.CustomerCode ?? string.Empty,
                PartyName = x.CustomerName ?? string.Empty,
                Phone = x.CustomerPhone ?? string.Empty,
                Ledger = (x.ReceivableLedgerCode ?? string.Empty).Trim(),
                Total = x.InvoiceTotal,
                Saved = x.DueAmount + (x.ReceiptVoucherId != null ? bounced.GetValueOrDefault(x.ReceiptVoucherId.Value) : 0m)
            })
            .Where(x => x.Saved > 0m)
            .ToList();
    }

    private async Task<List<Open>> ServiceAsync(DateOnly day)
    {
        return
            (
                await _context.Set<ServiceInvoices>()
                    .AsNoTracking()
                    .Where(x => x.Status == Posted && x.InvoiceDate <= day && x.GrandTotal - x.PaidAmount > 0m)
                    .Select(x => new
                    {
                        x.ServiceInvoiceId,
                        x.InvoiceNo,
                        x.InvoiceDate,
                        x.CreatedDate,
                        x.BranchId,
                        x.CustomerCode,
                        x.CustomerName,
                        x.Mobile,
                        x.ReceivableLedgerCode,
                        x.GrandTotal,
                        x.PaidAmount
                    })
                    .ToListAsync()
            )
            .Select(x => new Open
            {
                Type = "SV",
                Id = x.ServiceInvoiceId,
                No = x.InvoiceNo,
                Date = x.InvoiceDate,
                Made = x.CreatedDate,
                BranchId = x.BranchId,
                PartyCode = x.CustomerCode ?? string.Empty,
                PartyName = x.CustomerName ?? string.Empty,
                Phone = x.Mobile ?? string.Empty,
                Ledger = (x.ReceivableLedgerCode ?? string.Empty).Trim(),
                Total = x.GrandTotal,
                Saved = x.GrandTotal - x.PaidAmount
            })
            .ToList();
    }

    // Resale & Exchange : the used bike sales saved with a due
    private async Task<List<Open>> UsedSalesAsync(DateOnly day)
    {
        return
            (
                await _context.Set<UsedBikeSales>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.Status == Posted && x.SaleDate <= day && x.DueAmount > 0m)
                    .Select(x => new
                    {
                        x.UsedBikeSaleId,
                        x.SaleNo,
                        x.SaleDate,
                        x.CreatedDate,
                        x.BranchId,
                        x.CustomerCode,
                        x.CustomerName,
                        x.CustomerPhone,
                        x.ReceivableLedgerCode,
                        x.SalePrice,
                        x.DueAmount
                    })
                    .ToListAsync()
            )
            .Select(x => new Open
            {
                Type = "RX",
                Id = x.UsedBikeSaleId,
                No = x.SaleNo,
                Date = x.SaleDate,
                Made = x.CreatedDate,
                BranchId = x.BranchId,
                PartyCode = x.CustomerCode ?? string.Empty,
                PartyName = x.CustomerName ?? string.Empty,
                Phone = x.CustomerPhone ?? string.Empty,
                Ledger = (x.ReceivableLedgerCode ?? string.Empty).Trim(),
                Total = x.SalePrice,
                Saved = x.DueAmount
            })
            .ToList();
    }

    public async Task<PartyDuesReportDto> GetReceivableAsync(string view, long? branchId, string? type, string? text, string? asOn, long workBranchId)
    {
        PartyDuesReportDto result = new();

        DateOnly today = DayOf(asOn);

        Dictionary<long, string> branchNames =
            await ScopeAsync(result, branchId, workBranchId, today);

        result.Types =
            SaleTypes.Select(x => new PartyDuesFigureDto { Label = x.Name, Value = x.Code }).ToList();

        string find = (text ?? string.Empty).Trim().ToLower();

        string kind = (type ?? string.Empty).Trim().ToUpperInvariant();

        // The In-House EMI agreements with a principal still due
        List<Emi> agreements =
            await AgreementsAsync(today);

        if (view == "emi")
        {
            EmiRows(result, agreements, branchNames, find, today);

            return result;
        }

        List<Open> open = new();

        open.AddRange(await SalesAsync<SalesInvoicesMb>("MB", today));
        open.AddRange(await SalesAsync<SalesInvoicesSp>("SV", today));
        open.AddRange(await SalesAsync<SalesInvoicesAc>("AC", today));
        open.AddRange(await ServiceAsync(today));
        open.AddRange(await UsedSalesAsync(today));

        Dictionary<string, decimal> owed =
            await BalancesAsync(open.Select(x => x.Ledger).Where(x => x.Length > 0).Distinct().ToList(), today);

        // the EMI principal still due is not the due of an invoice
        foreach (var group in agreements.GroupBy(x => (x.Agreement.ReceivableLedgerCode ?? string.Empty).Trim()))
        {
            if (group.Key.Length > 0 && owed.ContainsKey(group.Key))
            {
                owed[group.Key] -= group.Sum(x => x.Outstanding);
            }
        }

        Dictionary<string, decimal> left =
            Allocate(open, owed);

        List<Open> shown =
            open
                .Where(x => x.Due > 0m)
                .Where(x => result.BranchId == null || x.BranchId == result.BranchId)
                .Where(x => kind.Length == 0 || x.Type == kind)
                .Where(x => Matches(x, find))
                .ToList();

        foreach ((string code, string name) in SaleTypes)
        {
            result.Figures.Add(new PartyDuesFigureDto { Label = name, Value = Money(shown.Where(x => x.Type == code).Sum(x => x.Due)) });
        }

        if (view == "customer")
        {
            // "Other" has no branch and no type : only when neither
            // is picked
            bool other = result.BranchId == null && kind.Length == 0;

            result.Columns = new List<PartyDuesColumnDto>
            {
                new() { Header = "Customer", Width = "300px" },
                new() { Header = "Code", Under = 0 },
                new() { Header = "Mobile", Under = 0 },
                new() { Header = "Invoices", Width = "80px", Align = "center" },
                new() { Header = "Motor Bikes", Width = "120px", Align = "right" },
                new() { Header = "Service & Spare Parts", Width = "160px", Align = "right" },
                new() { Header = "Accessories", Width = "120px", Align = "right" },
                new() { Header = "Resale & Exchange", Width = "140px", Align = "right" },
                new() { Header = "Other", Width = "105px", Align = "right" },
                new() { Header = "Total Due", Width = "125px", Align = "right" },
                new() { Header = "Oldest", Width = "90px", Align = "right" }
            };

            decimal otherTotal = 0m, grand = 0m;

            result.DetailColumns = BillColumns("Invoice No", "Reference", "Invoice Total", "Received", "Due");

            foreach (var group in shown
                         .GroupBy(x => x.Ledger.Length > 0 ? x.Ledger : "~" + x.PartyCode + "~" + x.PartyName)
                         .Select(g => new
                         {
                             First = g.OrderByDescending(x => x.Date).First(),
                             Rows = g.ToList(),
                             Other = other && !g.Key.StartsWith('~') ? left.GetValueOrDefault(g.Key) : 0m
                         })
                         .OrderByDescending(g => g.Rows.Sum(x => x.Due) + g.Other))
            {
                decimal total = group.Rows.Sum(x => x.Due) + group.Other;

                otherTotal += group.Other;

                grand += total;

                result.Rows.Add(new List<string>
                {
                    group.First.PartyName,
                    group.First.PartyCode,
                    group.First.Phone,
                    group.Rows.Count.ToString(Inv),
                    Cell(group.Rows.Where(x => x.Type == "MB").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "SV").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "AC").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "RX").Sum(x => x.Due)),
                    Cell(group.Other),
                    Money(total),
                    $"{today.DayNumber - group.Rows.Min(x => x.Date).DayNumber} days"
                });

                result.Details.Add(Bills(group.Rows, SaleTypes, branchNames, today));
            }

            if (other)
            {
                result.Figures.Add(new PartyDuesFigureDto { Label = "Other", Value = Money(otherTotal) });
            }

            result.Figures.Add(new PartyDuesFigureDto { Label = "Total", Value = Money(grand) });

            return result;
        }

        result.Columns = new List<PartyDuesColumnDto>
        {
            new() { Header = "Invoice No / Date", Width = "200px" },
            new() { Header = "Date", Under = 0 },
            new() { Header = "Type", Width = "120px" },
            new() { Header = "Branch", Width = "180px" },
            new() { Header = "Customer", Width = "auto" },
            new() { Header = "Mobile", Under = 4 },
            new() { Header = "Invoice Total", Width = "135px", Align = "right" },
            new() { Header = "Received", Width = "135px", Align = "right" },
            new() { Header = "Due", Width = "135px", Align = "right" },
            new() { Header = "Outstanding", Width = "105px", Align = "right" }
        };

        // the oldest first : the ones to collect first
        foreach (Open x in shown.OrderBy(x => x.Date).ThenBy(x => x.No))
        {
            result.Rows.Add(new List<string>
            {
                x.No,
                HrCalendar.Day(x.Date),
                TypeName(SaleTypes, x.Type),
                branchNames.GetValueOrDefault(x.BranchId) ?? string.Empty,
                x.PartyName,
                x.Phone,
                Money(x.Total),
                Money(x.Total - x.Due),
                Money(x.Due),
                $"{today.DayNumber - x.Date.DayNumber} days"
            });
        }

        result.Figures.Add(new PartyDuesFigureDto { Label = "Total", Value = Money(shown.Sum(x => x.Due)) });

        return result;
    }

    private static string Cell(decimal value) =>
        value == 0m ? "-" : Money(value);

    // The bills under a party row (by customer / by supplier), the
    // oldest first
    // less : the head of the allowance column (purchases); '' : none
    private static List<PartyDuesColumnDto> BillColumns(string no, string reference, string total, string paid, string due, string less = "", string back = "")
    {
        List<PartyDuesColumnDto> columns =
            new()
            {
                new() { Header = no, Width = "210px" },
                new() { Header = "Date", Width = "110px" },
                new() { Header = "Business Line", Width = "150px" },
                new() { Header = "Branch", Width = "180px" },
                new() { Header = reference, Width = "auto" },
                new() { Header = total, Width = "130px", Align = "right" }
            };

        if (less.Length > 0)
        {
            columns.Add(new() { Header = less, Width = "115px", Align = "right" });
        }

        // back : the head of the returned column (purchases); '' : none
        if (back.Length > 0)
        {
            columns.Add(new() { Header = back, Width = "110px", Align = "right" });
        }

        columns.Add(new() { Header = paid, Width = "120px", Align = "right" });
        columns.Add(new() { Header = due, Width = "130px", Align = "right" });
        columns.Add(new() { Header = "Outstanding", Width = "105px", Align = "right" });

        return columns;
    }

    private static List<List<string>> Bills(IEnumerable<Open> rows, (string Code, string Name)[] types, Dictionary<long, string> branchNames, DateOnly day, bool less = false) =>
        rows
            .OrderBy(x => x.Date)
            .ThenBy(x => x.No)
            .Select(x =>
            {
                List<string> cells =
                    new()
                    {
                        x.No,
                        HrCalendar.Day(x.Date),
                        TypeName(types, x.Type),
                        branchNames.GetValueOrDefault(x.BranchId) ?? string.Empty,
                        x.Reference,
                        Money(x.Total)
                    };

                if (less)
                {
                    cells.Add(Cell(x.Less));
                    cells.Add(Cell(x.Returned));
                }

                cells.Add(Money(x.Total - x.Less - x.Due - x.Returned));
                cells.Add(Money(x.Due));
                cells.Add($"{day.DayNumber - x.Date.DayNumber} days");

                return cells;
            })
            .ToList();


    //===========================================================
    // In-House EMI (the tab of Receivable Against Sales)
    //   Outstanding = the principal still due of the agreement.
    //   Overdue     = the instalments whose day has come and are
    //                 not paid in full (principal + interest).
    //===========================================================

    // An agreement as of the day : its principal paid and still
    // due, and what is left of each instalment not paid in full
    private sealed class Emi
    {
        public EmiAgreements Agreement { get; set; } = new();

        public decimal Paid { get; set; }

        public decimal Outstanding { get; set; }

        public List<(DateOnly DueDate, decimal Left)> Instalments { get; set; } = new();
    }

    // Today : the figures kept on the agreement and its schedule.
    // A back date : the agreements made up to that day (not the
    // cancelled ones), with the EMI Collections up to that day.
    private async Task<List<Emi>> AgreementsAsync(DateOnly day)
    {
        bool past = day < HrCalendar.Today();

        List<EmiAgreements> agreements =
            await _context.Set<EmiAgreements>()
                .AsNoTracking()
                .Where(x => past
                    ? x.Status != "Cancelled" && x.Status != "Draft" && x.AgreementDate <= day
                    : x.Status == "Active")
                .OrderBy(x => x.AgreementDate)
                .ThenBy(x => x.EmiAgreementId)
                .ToListAsync();

        List<long> ids =
            agreements.Select(x => x.EmiAgreementId).ToList();

        if (ids.Count == 0)
        {
            return new List<Emi>();
        }

        var schedule =
            await _context.Set<EmiAgreementInstalments>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.EmiAgreementId) && x.Status != "Cancelled" && (past || x.Status == "Due" || x.Status == "Partly Paid"))
                .Select(x => new { x.EmiAgreementInstalmentId, x.EmiAgreementId, x.DueDate, x.Amount, x.PrincipalPaid, x.InterestPaid })
                .ToListAsync();

        // a back date : what the collections up to that day paid
        var collected =
            !past
                ? new()
                : await
                (
                    from c in _context.Set<EmiCollections>().AsNoTracking()
                    join l in _context.Set<EmiCollectionLines>().AsNoTracking()
                        on c.EmiCollectionId equals l.EmiCollectionId
                    where ids.Contains(c.EmiAgreementId) && !c.IsCancelled && !c.IsDeleted && c.CollectionDate <= day
                    select new { c.EmiAgreementId, l.EmiAgreementInstalmentId, l.Principal, l.Interest, l.Rebate }
                )
                .ToListAsync();

        List<Emi> result = new();

        foreach (EmiAgreements x in agreements)
        {
            decimal paid =
                past
                    ? collected.Where(c => c.EmiAgreementId == x.EmiAgreementId).Sum(c => c.Principal)
                    : x.PrincipalPaid;

            Emi one =
                new()
                {
                    Agreement = x,
                    Paid = paid,
                    Outstanding = Math.Max(0m, x.FinancedAmount - paid)
                };

            foreach (var i in schedule.Where(i => i.EmiAgreementId == x.EmiAgreementId))
            {
                decimal left =
                    past
                        ? i.Amount - collected.Where(c => c.EmiAgreementInstalmentId == i.EmiAgreementInstalmentId).Sum(c => c.Principal + c.Interest + c.Rebate)
                        : i.Amount - i.PrincipalPaid - i.InterestPaid;

                if (left > 0m)
                {
                    one.Instalments.Add((i.DueDate, left));
                }
            }

            if (one.Outstanding > 0m)
            {
                result.Add(one);
            }
        }

        return result;
    }

    private static void EmiRows(PartyDuesReportDto result, List<Emi> all, Dictionary<long, string> branchNames, string find, DateOnly today)
    {
        List<Emi> agreements =
            all
                .Where(x => result.BranchId == null || x.Agreement.BranchId == result.BranchId)
                .Where(x =>
                    find.Length == 0
                    || x.Agreement.AgreementNo.ToLower().Contains(find)
                    || x.Agreement.InvoiceNo.ToLower().Contains(find)
                    || x.Agreement.CustomerName.ToLower().Contains(find)
                    || x.Agreement.CustomerCode.ToLower().Contains(find)
                    || x.Agreement.CustomerPhone.ToLower().Contains(find))
                .ToList();

        result.Columns = new List<PartyDuesColumnDto>
        {
            new() { Header = "Agreement / Date", Width = "170px" },
            new() { Header = "Date", Under = 0 },
            new() { Header = "Invoice No", Width = "200px" },
            new() { Header = "Branch", Under = 2 },
            new() { Header = "Customer", Width = "auto" },
            new() { Header = "Mobile", Under = 4 },
            new() { Header = "Financed", Width = "130px", Align = "right" },
            new() { Header = "Principal Paid", Width = "130px", Align = "right" },
            new() { Header = "Outstanding", Width = "130px", Align = "right" },
            new() { Header = "Overdue", Width = "130px", Align = "right" },
            new() { Header = "Instalments Overdue", Under = 9 },
            new() { Header = "Next Due", Width = "115px", Align = "center" }
        };

        decimal outstanding = 0m, overdue = 0m;

        foreach (Emi one in agreements)
        {
            EmiAgreements x = one.Agreement;

            var mine = one.Instalments;

            var late =
                mine.Where(i => i.DueDate <= today).ToList();

            decimal due = one.Outstanding;

            decimal lateAmount = late.Sum(i => i.Left);

            outstanding += due;

            overdue += lateAmount;

            DateOnly? next =
                mine.Where(i => i.DueDate > today).OrderBy(i => i.DueDate).Select(i => (DateOnly?)i.DueDate).FirstOrDefault();

            result.Rows.Add(new List<string>
            {
                x.AgreementNo,
                HrCalendar.Day(x.AgreementDate),
                x.InvoiceNo,
                branchNames.GetValueOrDefault(x.BranchId) ?? x.BranchName,
                x.CustomerName,
                x.CustomerPhone,
                Money(x.FinancedAmount),
                Money(one.Paid),
                Money(due),
                Cell(lateAmount),
                late.Count == 0 ? string.Empty : $"{late.Count} instalment{(late.Count == 1 ? string.Empty : "s")}",
                next == null ? "-" : HrCalendar.Day(next.Value)
            });
        }

        result.Figures.Add(new PartyDuesFigureDto { Label = "Agreements", Value = agreements.Count.ToString(Inv) });
        result.Figures.Add(new PartyDuesFigureDto { Label = "Outstanding", Value = Money(outstanding) });
        result.Figures.Add(new PartyDuesFigureDto { Label = "Overdue", Value = Money(overdue) });
    }


    //===========================================================
    // Accounts Payable : the liability for purchases
    //===========================================================

    private async Task<List<Open>> PurchasesAsync<T>(string type, DateOnly day)
        where T : PurchaseHeader
    {
        return
            (
                await _context.Set<T>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.Status == Posted && x.PurchaseDate <= day && x.TotalPayable > 0m)
                    .Select(x => new
                    {
                        x.PurchaseId,
                        x.PurchaseNo,
                        x.PurchaseDate,
                        x.CreatedDate,
                        x.BranchId,
                        x.SupplierCode,
                        x.SupplierName,
                        x.SupplierInvoiceNo,
                        x.TotalPayable
                    })
                    .ToListAsync()
            )
            .Select(x => new Open
            {
                Type = type,
                Id = x.PurchaseId,
                No = x.PurchaseNo,
                Date = x.PurchaseDate,
                Made = x.CreatedDate,
                BranchId = x.BranchId,
                PartyCode = (x.SupplierCode ?? string.Empty).Trim(),
                PartyName = x.SupplierName ?? string.Empty,
                Reference = x.SupplierInvoiceNo ?? string.Empty,
                Total = x.TotalPayable,
                Saved = x.TotalPayable
            })
            .ToList();
    }

    // Service Cafe (owner 2026-12-23) : the posted Purchase - Cafe
    // of a General supplier. A Purchase Return - Cafe and the Return
    // box of Day End - Cafe debit the same supplier ledger, so they
    // come off the balance like a payment.
    private async Task<List<Open>> CafePurchasesAsync(DateOnly day)
    {
        return
            (
                await _context.Set<CafePurchases>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.Status == Posted && x.PurchaseDate <= day && x.TotalAmount > 0m)
                    .Select(x => new
                    {
                        x.CafePurchaseId,
                        x.PurchaseNo,
                        x.PurchaseDate,
                        x.CreatedDate,
                        x.BranchId,
                        x.SupplierCode,
                        x.SupplierName,
                        x.SupplierInvoiceNo,
                        x.TotalAmount
                    })
                    .ToListAsync()
            )
            .Select(x => new Open
            {
                Type = "CF",
                Id = x.CafePurchaseId,
                No = x.PurchaseNo,
                Date = x.PurchaseDate,
                Made = x.CreatedDate,
                BranchId = x.BranchId,
                PartyCode = (x.SupplierCode ?? string.Empty).Trim(),
                PartyName = x.SupplierName ?? string.Empty,
                Reference = x.SupplierInvoiceNo ?? string.Empty,
                Total = x.TotalAmount,
                Saved = x.TotalAmount
            })
            .ToList();
    }

    // Assets & Tools (owner 2026-12-23) : the posted Asset
    // Acquisitions bought on a supplier's credit (Buy Tools of the
    // workshop goes through one too). The supplier's payable ledger
    // is on the acquisition itself. Before, this money showed under
    // "Other".
    private async Task<List<Open>> AssetPurchasesAsync(DateOnly day)
    {
        var rows =
            await _context.Set<AppCore.Domain.Entities.FixedAssetsManagement.FaAcquisitions>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.Status == Posted
                            && x.AcquisitionDate <= day
                            && x.TotalAmount > 0m
                            && x.CreditLedgerType == "Supplier"
                            && x.CreditLedgerCode != "")
                .Select(x => new
                {
                    x.FaAcquisitionId,
                    x.Code,
                    x.AcquisitionDate,
                    x.CreatedDate,
                    x.BranchId,
                    x.SupplierName,
                    x.RefNo,
                    x.CreditLedgerCode,
                    x.TotalAmount
                })
                .ToListAsync();

        List<string> ledgers =
            rows.Select(x => (x.CreditLedgerCode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct().ToList();

        var suppliers =
            ledgers.Count == 0
                ? new()
                : await _context.Set<SupplierProfilesEntity>()
                    .AsNoTracking()
                    .Where(x => ledgers.Contains(x.PayableLedgerCode))
                    .Select(x => new { x.SupplierCode, x.DisplayName, x.PayableLedgerCode, x.Phone1 })
                    .ToListAsync();

        return rows
            .Select(x =>
            {
                string ledger = (x.CreditLedgerCode ?? string.Empty).Trim();

                var supplier =
                    suppliers.FirstOrDefault(s => (s.PayableLedgerCode ?? string.Empty).Trim() == ledger);

                return new Open
                {
                    Type = "FA",
                    Id = x.FaAcquisitionId,
                    No = x.Code,
                    Date = x.AcquisitionDate,
                    Made = x.CreatedDate,
                    BranchId = x.BranchId,
                    PartyCode = (supplier?.SupplierCode ?? string.Empty).Trim(),
                    PartyName = !string.IsNullOrWhiteSpace(supplier?.DisplayName) ? supplier!.DisplayName! : x.SupplierName ?? string.Empty,
                    Phone = supplier?.Phone1 ?? string.Empty,
                    Ledger = ledger,
                    Reference = x.RefNo ?? string.Empty,
                    Total = x.TotalAmount,
                    Saved = x.TotalAmount
                };
            })
            .ToList();
    }

    // The posted returns against each purchase, by "<type>~<purchase
    // id>" : Purchase Returns (MB / SP / AC), Purchase Return - Cafe
    // and the Return box of Day End - Cafe.
    private async Task<Dictionary<string, decimal>> ReturnedAsync(DateOnly day)
    {
        Dictionary<string, decimal> result = new();

        void Add(string type, long id, decimal amount)
        {
            string key = type + "~" + id;

            result[key] = result.GetValueOrDefault(key) + amount;
        }

        foreach (var x in await _context.Set<PurchaseReturns>()
                     .AsNoTracking()
                     .Where(x => x.Status == Posted && x.ReturnDate <= day)
                     .Select(x => new { x.PageType, x.PurchaseId, x.TotalAmount })
                     .ToListAsync())
        {
            Add((x.PageType ?? string.Empty).Trim().ToUpperInvariant(), x.PurchaseId, x.TotalAmount);
        }

        foreach (var x in await _context.Set<CafePurchaseReturns>()
                     .AsNoTracking()
                     .Where(x => x.Status == Posted && x.ReturnDate <= day)
                     .Select(x => new { x.CafePurchaseId, x.TotalAmount })
                     .ToListAsync())
        {
            Add("CF", x.CafePurchaseId, x.TotalAmount);
        }

        // Day End - Cafe, the returned part : by the purchase its
        // batch came from
        var dayEnd =
            await (
                from b in _context.Set<CafeDayEndBatches>().AsNoTracking()
                join d in _context.Set<CafeDayEnds>().AsNoTracking() on b.CafeDayEndId equals d.CafeDayEndId
                join s in _context.Set<CafeStockBatches>().AsNoTracking() on b.CafeStockBatchId equals s.CafeStockBatchId
                where b.Kind == "Return"
                      && d.Status == Posted
                      && d.DayEndDate <= day
                      && s.SourceType == "Purchase"
                select new { s.SourceId, b.Quantity, UnitCost = b.UnitCost + s.UnitVat }
            ).ToListAsync();

        foreach (var g in dayEnd.GroupBy(x => x.SourceId))
        {
            Add("CF", g.Key, Math.Round(g.Sum(x => x.Quantity * x.UnitCost), 0, MidpointRounding.AwayFromZero));
        }

        return result;
    }

    // Resale & Exchange : the used bikes bought from customers. The
    // money is owed on the customer's own ledger.
    private async Task<List<Open>> UsedPurchasesAsync(DateOnly day)
    {
        return
            (
                await _context.Set<UsedBikePurchases>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.Status == Posted && x.PurchaseDate <= day && x.TotalAmount > 0m)
                    .Select(x => new
                    {
                        x.UsedBikePurchaseId,
                        x.PurchaseNo,
                        x.PurchaseDate,
                        x.CreatedDate,
                        x.BranchId,
                        x.CustomerCode,
                        x.CustomerName,
                        x.CustomerPhone,
                        x.CustomerLedgerCode,
                        x.ExchangeSalesInvoiceNo,
                        x.TotalAmount
                    })
                    .ToListAsync()
            )
            .Select(x => new Open
            {
                Type = "RX",
                Id = x.UsedBikePurchaseId,
                No = x.PurchaseNo,
                Date = x.PurchaseDate,
                Made = x.CreatedDate,
                BranchId = x.BranchId,
                PartyCode = (x.CustomerCode ?? string.Empty).Trim(),
                PartyName = x.CustomerName ?? string.Empty,
                Phone = x.CustomerPhone ?? string.Empty,
                Ledger = (x.CustomerLedgerCode ?? string.Empty).Trim(),
                Reference = x.ExchangeSalesInvoiceNo ?? string.Empty,
                Total = x.TotalAmount,
                Saved = x.TotalAmount
            })
            .ToList();
    }

    public async Task<PartyDuesReportDto> GetPayableAsync(string view, long? branchId, string? type, string? text, string? asOn, long workBranchId)
    {
        PartyDuesReportDto result = new();

        DateOnly today = DayOf(asOn);

        Dictionary<long, string> branchNames =
            await ScopeAsync(result, branchId, workBranchId, today);

        result.Types =
            PurchaseTypes.Select(x => new PartyDuesFigureDto { Label = x.Name, Value = x.Code }).ToList();

        string find = (text ?? string.Empty).Trim().ToLower();

        string kind = (type ?? string.Empty).Trim().ToUpperInvariant();

        List<Open> open = new();

        open.AddRange(await PurchasesAsync<PurchasesMb>("MB", today));
        open.AddRange(await PurchasesAsync<PurchasesSp>("SP", today));
        open.AddRange(await PurchasesAsync<PurchasesAc>("AC", today));
        open.AddRange(await CafePurchasesAsync(today));

        // the payable ledger of every supplier, by his code
        List<string> codes =
            open.Select(x => x.PartyCode).Where(x => x.Length > 0).Distinct().ToList();

        var suppliers =
            codes.Count == 0
                ? new()
                : await _context.Set<SupplierProfilesEntity>()
                    .AsNoTracking()
                    .Where(x => codes.Contains(x.SupplierCode))
                    .Select(x => new { x.SupplierCode, x.PayableLedgerCode, x.Phone1 })
                    .ToListAsync();

        foreach (Open x in open)
        {
            var supplier =
                suppliers.FirstOrDefault(s => (s.SupplierCode ?? string.Empty).Trim() == x.PartyCode);

            x.Ledger = (supplier?.PayableLedgerCode ?? string.Empty).Trim();

            x.Phone = supplier?.Phone1 ?? string.Empty;
        }

        // The purchase's own voucher may debit the supplier as well
        // (the price card allowance : 6.3 above the card DP ...). That
        // is not a payment : the purchase is payable for the net its
        // voucher left on the supplier's ledger (owner 2026-12-09 :
        // "no payment was made but it shows paid").
        List<string> purchaseNos =
            open.Where(x => x.Ledger.Length > 0).Select(x => x.No).Distinct().ToList();

        List<string> purchaseLedgers =
            open.Select(x => x.Ledger).Where(x => x.Length > 0).Distinct().ToList();

        var ownNet =
            purchaseNos.Count == 0
                ? new()
                : await _context.Set<VoucherEntries>()
                    .AsNoTracking()
                    .Where(x => purchaseNos.Contains(x.VoucherNo) && purchaseLedgers.Contains(x.LedgerCode))
                    .GroupBy(x => new { x.VoucherNo, x.LedgerCode })
                    .Select(g => new { g.Key.VoucherNo, g.Key.LedgerCode, Net = g.Sum(x => x.Credit - x.Debit) })
                    .ToListAsync();

        foreach (Open x in open)
        {
            var own =
                ownNet.FirstOrDefault(n => n.VoucherNo == x.No && n.LedgerCode == x.Ledger);

            if (own != null && own.Net > 0m && own.Net < x.Total)
            {
                x.Less = x.Total - own.Net;

                x.Saved = own.Net;
            }
        }

        // (after the suppliers : a used bike is bought from a
        // customer, its ledger is on the purchase)
        open.AddRange(await UsedPurchasesAsync(today));

        // (its supplier ledger is on the acquisition)
        open.AddRange(await AssetPurchasesAsync(today));

        // a payable ledger : credit balance = what is owed
        Dictionary<string, decimal> owed =
            (await BalancesAsync(open.Select(x => x.Ledger).Where(x => x.Length > 0).Distinct().ToList(), today))
            .ToDictionary(x => x.Key, x => -x.Value);

        // a purchase whose supplier has no ledger : nothing is told
        // of what was paid, so it is not listed as a due
        open = open.Where(x => x.Ledger.Length > 0).ToList();

        Dictionary<string, decimal> left =
            Allocate(open, owed);

        // what was returned against each purchase, out of what its
        // supplier's ledger settled of it
        Dictionary<string, decimal> returned =
            await ReturnedAsync(today);

        foreach (Open x in open)
        {
            x.Returned =
                Math.Max(0m, Math.Min(returned.GetValueOrDefault(x.Type + "~" + x.Id), x.Total - x.Less - x.Due));
        }

        List<Open> shown =
            open
                .Where(x => x.Due > 0m)
                .Where(x => result.BranchId == null || x.BranchId == result.BranchId)
                .Where(x => kind.Length == 0 || x.Type == kind)
                .Where(x => Matches(x, find))
                .ToList();

        foreach ((string code, string name) in PurchaseTypes)
        {
            result.Figures.Add(new PartyDuesFigureDto { Label = name, Value = Money(shown.Where(x => x.Type == code).Sum(x => x.Due)) });
        }

        if (view == "supplier")
        {
            bool other = result.BranchId == null && kind.Length == 0;

            result.Columns = new List<PartyDuesColumnDto>
            {
                // (the list shares the width by these sizes : the
                // supplier is the widest - owner 2026-12-23)
                new() { Header = "Supplier", Width = "330px" },
                // (the small second line under the name : his mobile
                // number and the types he is owed for - owner 2026-12-23)
                new() { Header = "Mobile", Under = 0 },
                new() { Header = "Types", Under = 0 },
                new() { Header = "Purchases", Width = "88px", Align = "center" },
                new() { Header = "Motor Bikes", Width = "115px", Align = "right" },
                new() { Header = "Spare Parts", Width = "105px", Align = "right" },
                new() { Header = "Accessories", Width = "105px", Align = "right" },
                new() { Header = "Service Cafe", Width = "108px", Align = "right" },
                new() { Header = "Assets & Tools", Width = "120px", Align = "right" },
                new() { Header = "Resale & Exchange", Width = "145px", Align = "right" },
                new() { Header = "Other", Width = "100px", Align = "right" },
                new() { Header = "Total Payable", Width = "130px", Align = "right" },
                new() { Header = "Oldest", Width = "80px", Align = "right" }
            };

            decimal otherTotal = 0m, grand = 0m;

            result.DetailColumns = BillColumns("Purchase No", "Supplier Invoice", "Purchase Total", "Paid", "Payable", "Allowance", "Returned");

            foreach (var group in shown
                         .GroupBy(x => x.Ledger)
                         .Select(g => new
                         {
                             First = g.OrderByDescending(x => x.Date).First(),
                             Rows = g.ToList(),
                             // (a customer's other credit, a booking
                             // advance ..., is not a purchase liability)
                             Other = other && g.All(x => x.Type != "RX") ? left.GetValueOrDefault(g.Key) : 0m
                         })
                         .OrderByDescending(g => g.Rows.Sum(x => x.Due) + g.Other))
            {
                decimal total = group.Rows.Sum(x => x.Due) + group.Other;

                otherTotal += group.Other;

                grand += total;

                result.Rows.Add(new List<string>
                {
                    group.First.PartyName,
                    group.Rows.Select(x => x.Phone).FirstOrDefault(x => !string.IsNullOrWhiteSpace(x)) ?? string.Empty,
                    string.Join(", ", PurchaseTypes.Where(p => group.Rows.Any(x => x.Type == p.Code)).Select(p => p.Name)),
                    group.Rows.Count.ToString(Inv),
                    Cell(group.Rows.Where(x => x.Type == "MB").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "SP").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "AC").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "CF").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "FA").Sum(x => x.Due)),
                    Cell(group.Rows.Where(x => x.Type == "RX").Sum(x => x.Due)),
                    Cell(group.Other),
                    Money(total),
                    $"{today.DayNumber - group.Rows.Min(x => x.Date).DayNumber} days"
                });

                result.Details.Add(Bills(group.Rows, PurchaseTypes, branchNames, today, true));
            }

            if (other)
            {
                result.Figures.Add(new PartyDuesFigureDto { Label = "Other", Value = Money(otherTotal) });
            }

            result.Figures.Add(new PartyDuesFigureDto { Label = "Total", Value = Money(grand) });

            return result;
        }

        result.Columns = new List<PartyDuesColumnDto>
        {
            new() { Header = "Purchase No / Date", Width = "200px" },
            new() { Header = "Date", Under = 0 },
            new() { Header = "Type", Width = "120px" },
            new() { Header = "Branch", Width = "180px" },
            new() { Header = "Supplier", Width = "auto" },
            new() { Header = "Supplier Invoice", Under = 4 },
            new() { Header = "Purchase Total", Width = "135px", Align = "right" },
            new() { Header = "Allowance", Width = "115px", Align = "right" },
            new() { Header = "Returned", Width = "110px", Align = "right" },
            new() { Header = "Paid", Width = "120px", Align = "right" },
            new() { Header = "Payable", Width = "135px", Align = "right" },
            new() { Header = "Outstanding", Width = "105px", Align = "right" }
        };

        foreach (Open x in shown.OrderBy(x => x.Date).ThenBy(x => x.No))
        {
            result.Rows.Add(new List<string>
            {
                x.No,
                HrCalendar.Day(x.Date),
                TypeName(PurchaseTypes, x.Type),
                branchNames.GetValueOrDefault(x.BranchId) ?? string.Empty,
                x.PartyName,
                x.Reference,
                Money(x.Total),
                Cell(x.Less),
                Cell(x.Returned),
                Money(x.Total - x.Less - x.Due - x.Returned),
                Money(x.Due),
                $"{today.DayNumber - x.Date.DayNumber} days"
            });
        }

        result.Figures.Add(new PartyDuesFigureDto { Label = "Total", Value = Money(shown.Sum(x => x.Due)) });

        return result;
    }
}
