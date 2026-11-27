//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.RegistrationManagement.CustomerFile;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Entities.RegistrationManagement.CustomerFile;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Infrastructure.Persistence;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using CustomerEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using MotorBikesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.CustomerFile;


//===============================================================
// Customer File Dashboard repository (read only, 2026-11-26).
//
// The figures come from the rules of Customer Files :
//   file status   Open -> ReadyForDelivery -> Delivered;
//                 Cancelled (sales return / invoice cancel)
//   name transfer Completed, or FeePending (waits for its fee)
//   fee           Pending (to collect) / Due (booked as the
//                 customer's due) / Paid / Cancelled;
//                 NameTransfer or Custody
//   not taken     an Open file with no live registration profile
//                 (the same rule as the Registration Dashboard)
//===============================================================

public class CustomerFileDashboardRepository
    : ICustomerFileDashboardRepository
{
    private readonly AppDbContext _context;


    public CustomerFileDashboardRepository(AppDbContext context)
    {
        _context = context;
    }


    private const string Page = "/registration-management/customer-file/customer-files/list";

    private const string Open = "Open";

    private const string Ready = "ReadyForDelivery";

    private const string Delivered = "Delivered";

    private const string Cancelled = "Cancelled";

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Link(string tab, string status = "") =>
        string.IsNullOrEmpty(status) ? $"{Page}?tab={tab}" : $"{Page}?tab={tab}&status={status}";


    // this month (default), this financial year (from 1 July) or
    // the last 30 days
    private static (string Key, DateOnly From, DateOnly To, string Text) PeriodOf(string? period, DateOnly today)
    {
        string key = (period ?? string.Empty).Trim().ToLowerInvariant();

        if (key == "fy")
        {
            int startYear = today.Month >= 7 ? today.Year : today.Year - 1;

            return ("fy", new DateOnly(startYear, 7, 1), today, $"FY {startYear}-{startYear + 1}");
        }

        if (key == "30d")
        {
            return ("30d", today.AddDays(-29), today, "Last 30 days");
        }

        return ("month", new DateOnly(today.Year, today.Month, 1), today, today.ToString("MMMM yyyy", CultureInfo.InvariantCulture));
    }


    public async Task<CustomerFileDashboardDto> GetAsync(long branchId, string period)
    {
        DateOnly today = Today();

        var (key, from, to, text) = PeriodOf(period, today);

        bool InBranch(long id) => branchId <= 0 || id == branchId;

        bool InPeriod(DateOnly? date) => date != null && date >= from && date <= to;

        CustomerFileDashboardDto result =
            new()
            {
                Today = Day(today),
                Period = key,
                PeriodFrom = Day(from),
                PeriodTo = Day(to),
                PeriodText = text
            };

        Dictionary<long, string> branchNames =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .ToDictionaryAsync(x => x.BranchId, x => x.BranchName);

        //-------------------------------------------------------
        // The files, transfers and fees
        //-------------------------------------------------------

        List<CustomerFiles> files =
            (await _context.Set<CustomerFiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .ToListAsync())
            .Where(x => InBranch(x.BranchId))
            .ToList();

        // (the branches that have files, for the filter)
        HashSet<long> withFiles =
            (await _context.Set<CustomerFiles>().AsNoTracking().Where(x => !x.IsDeleted).Select(x => x.BranchId).Distinct().ToListAsync())
                .ToHashSet();

        result.Branches =
            branchNames
                .Where(x => withFiles.Contains(x.Key))
                .OrderBy(x => x.Value)
                .Select(x => new CustomerFileDashboardBranchDto { BranchId = x.Key, BranchName = x.Value })
                .ToList();

        Dictionary<long, CustomerFiles> fileById =
            files.ToDictionary(x => x.CustomerFileId);

        List<CustomerFileNameTransfers> transfers =
            (await _context.Set<CustomerFileNameTransfers>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .ToListAsync())
            .Where(x => fileById.ContainsKey(x.CustomerFileId))
            .ToList();

        List<CustomerFileFees> fees =
            (await _context.Set<CustomerFileFees>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status != Cancelled)
                .ToListAsync())
            .Where(x => InBranch(x.BranchId))
            .ToList();

        HashSet<long> taken =
            (await _context.Set<RegistrationProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.CustomerFileId != null && x.Status != RegistrationStages.Cancelled)
                .Select(x => x.CustomerFileId!.Value)
                .ToListAsync())
            .ToHashSet();

        List<CustomerFiles> open = files.Where(x => x.Status == Open).ToList();

        List<CustomerFiles> ready = files.Where(x => x.Status == Ready).ToList();

        List<CustomerFiles> newFiles = files.Where(x => x.Status != Cancelled && InPeriod(x.FileDate)).ToList();

        List<CustomerFiles> delivered = files.Where(x => x.Status == Delivered && InPeriod(x.CollectedDate)).ToList();

        List<CustomerFileNameTransfers> transfersDone =
            transfers.Where(x => x.Status == "Completed" && InPeriod(x.TransferDate)).ToList();

        List<CustomerFileNameTransfers> transfersWaiting =
            transfers.Where(x => x.Status == "FeePending").ToList();

        List<CustomerFileFees> pending = fees.Where(x => x.Status == "Pending").ToList();

        List<CustomerFileFees> due = fees.Where(x => x.Status == "Due").ToList();

        List<CustomerFileFees> paid = fees.Where(x => x.Status == "Paid" && InPeriod(x.PaidDate)).ToList();

        int cancelled = files.Count(x => x.Status == Cancelled);

        List<CustomerFiles> notTaken = open.Where(x => !taken.Contains(x.CustomerFileId)).ToList();

        int ReadyDays(CustomerFiles x) =>
            Math.Max(0, today.DayNumber - (x.FileReadyDate ?? x.FileDate).DayNumber);

        int oldestReady = ready.Count == 0 ? 0 : ready.Max(ReadyDays);

        string Tk(decimal value) => value.ToString("#,0", CultureInfo.InvariantCulture);

        //-------------------------------------------------------
        // The tiles
        //-------------------------------------------------------

        result.Tiles =
            new List<CustomerFileDashboardTileDto>
            {
                new() { Key = "New", Step = text, Name = "New files", Count = newFiles.Count, Note = $"sale {newFiles.Count(x => x.SalesInvoiceId != null)} · opening {newFiles.Count(x => x.SalesInvoiceId == null)}", Tone = "blue", Link = Link("FileRegister") },
                new() { Key = Open, Step = "Live", Name = "Open", Count = open.Count, Note = $"{notTaken.Count} with no registration", Tone = "grey", Link = Link("FileRegister", Open) },
                new() { Key = Ready, Step = "Live", Name = "Ready for Delivery", Count = ready.Count, Note = ready.Count > 0 ? $"oldest {oldestReady} day(s) waiting" : "nothing waiting", Tone = "amber", Link = Link("FileRegister", Ready) },
                new() { Key = Delivered, Step = text, Name = "Delivered", Count = delivered.Count, Note = "files handed to the customer", Tone = "green", Link = Link("FileRegister", Delivered) },
                new() { Key = "Transfers", Step = text, Name = "Name transfers", Count = transfersDone.Count, Note = $"{transfersWaiting.Count} waiting for the fee", Tone = "teal", Link = Link("NameTransfer") },
                new() { Key = "Fees", Step = "Live", Name = "Fees to collect", Count = pending.Count + due.Count, Note = $"Tk {Tk(pending.Sum(x => x.Amount) + due.Sum(x => x.Amount))}", Tone = "purple", Link = Link("FeesCollection", "Open") },
                new() { Key = Cancelled, Step = "All", Name = "Cancelled", Count = cancelled, Note = "sales return / invoice cancel", Tone = "red", Link = Link("FileRegister", Cancelled) }
            };

        //-------------------------------------------------------
        // To do
        //-------------------------------------------------------

        result.Todos =
            new List<CustomerFileDashboardTodoDto>
            {
                new() { Key = "pending", Title = "Collect the pending fees", Note = "Name transfer fees and custody charges, not collected", Count = pending.Count, Amount = pending.Sum(x => x.Amount), PageName = "Fees Collection", Link = Link("FeesCollection", "Pending"), Tone = "amber" },
                new() { Key = "due", Title = "Collect the fees booked as due", Note = "Given without payment : on the customer's ledger", Count = due.Count, Amount = due.Sum(x => x.Amount), PageName = "Fees Collection", Link = Link("FeesCollection", "Due"), Tone = "red" },
                new() { Key = "transfers", Title = "Name transfers waiting for the fee", Note = "Take effect when the fee is collected", Count = transfersWaiting.Count, Amount = transfersWaiting.Sum(x => x.FeeAmount), PageName = "Name Transfer", Link = Link("NameTransfer"), Tone = "teal" },
                new() { Key = "ready", Title = "Hand over the ready files", Note = "Ready for Delivery : the customer to collect", Count = ready.Count, PageName = "File Register", Link = Link("FileRegister", Ready), Tone = "blue" },
                new() { Key = "nottaken", Title = "Registration not taken", Note = "Open files with no registration profile", Count = notTaken.Count, PageName = "File Register", Link = Link("FileRegister", Open), Tone = "purple" }
            };

        //-------------------------------------------------------
        // Money
        //-------------------------------------------------------

        result.Money =
            new CustomerFileDashboardMoneyDto
            {
                Collected = paid.Sum(x => x.Amount),
                CollectedNameTransfer = paid.Where(x => x.FeeType == "NameTransfer").Sum(x => x.Amount),
                CollectedCustody = paid.Where(x => x.FeeType == "Custody").Sum(x => x.Amount),
                Pending = pending.Sum(x => x.Amount),
                PendingCount = pending.Count,
                Due = due.Sum(x => x.Amount),
                DueCount = due.Count
            };

        //-------------------------------------------------------
        // The oldest open files (Open / Ready for Delivery)
        //-------------------------------------------------------

        List<CustomerFiles> oldest =
            files.Where(x => x.Status == Open || x.Status == Ready)
                .OrderBy(x => x.FileDate)
                .ThenBy(x => x.CustomerFileId)
                .Take(10)
                .ToList();

        HashSet<long> customerIds = oldest.Select(x => x.CurrentCustomerId).ToHashSet();

        HashSet<long> bikeIds = oldest.Select(x => x.MotorBikeId).ToHashSet();

        var customers =
            await _context.Set<CustomerEntity>()
                .AsNoTracking()
                .Where(x => customerIds.Contains(x.CustomerId))
                .Select(x => new { x.CustomerId, x.CustomerName, x.Phone1 })
                .ToDictionaryAsync(x => x.CustomerId);

        Dictionary<long, string> bikes =
            await _context.Set<MotorBikesEntity>()
                .AsNoTracking()
                .Where(x => bikeIds.Contains(x.MotorBikeId))
                .ToDictionaryAsync(x => x.MotorBikeId, x => x.ProductName);

        result.Oldest =
            oldest.Select(
                x => new CustomerFileDashboardOldDto
                {
                    PublicId = x.PublicId,
                    CustomerFileNo = x.CustomerFileNo,
                    ChassisNo = x.ChassisNo,
                    BikeName = bikes.GetValueOrDefault(x.MotorBikeId, string.Empty),
                    CustomerName = customers.TryGetValue(x.CurrentCustomerId, out var c) ? c.CustomerName : string.Empty,
                    CustomerPhone = customers.TryGetValue(x.CurrentCustomerId, out var p) ? (p.Phone1 ?? string.Empty) : string.Empty,
                    BranchName = branchNames.GetValueOrDefault(x.BranchId, string.Empty),
                    Status = x.Status,
                    StatusText = x.Status == Ready ? "Ready for Delivery" : "Open",
                    FileDate = Day(x.FileDate),
                    Days = Math.Max(0, today.DayNumber - x.FileDate.DayNumber),
                    Link = Link("FileRegister", x.Status)
                })
            .ToList();

        //-------------------------------------------------------
        // The last 6 months : new files (sale / opening) and
        // delivered
        //-------------------------------------------------------

        DateOnly first = new DateOnly(today.Year, today.Month, 1).AddMonths(-5);

        for (int i = 0; i < 6; i++)
        {
            DateOnly start = first.AddMonths(i);
            DateOnly end = start.AddMonths(1).AddDays(-1);

            bool InMonth(DateOnly? date) => date != null && date >= start && date <= end;

            result.Months.Add(
                new CustomerFileDashboardMonthDto
                {
                    Label = start.ToString("MMM yyyy", CultureInfo.InvariantCulture),
                    Invoice = files.Count(x => x.Status != Cancelled && x.SalesInvoiceId != null && InMonth(x.FileDate)),
                    Opening = files.Count(x => x.Status != Cancelled && x.SalesInvoiceId == null && InMonth(x.FileDate)),
                    Delivered = files.Count(x => x.Status == Delivered && InMonth(x.CollectedDate))
                });
        }

        return result;
    }
}
