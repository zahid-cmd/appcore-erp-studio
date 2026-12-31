//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.Common.ModuleDashboard;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;

//===============================================================
// Service Operations Dashboard (the module's own dashboard; owner
// 2027-01-01). Hand-written, NEVER run Code Sync. Read only.
//
// The whole service center on one screen : workshop jobs, the
// workshop bills, counter sales, the cafe and the services due.
// The bays and the technicians stay on the Workshop Dashboard
// (Workshop Management) : the pipeline header links to it.
//
// Branch : the working branch (the service center) ; a Corporate
// Office branch (WNG-<company>-00) sees every branch together.
//
// One rule in one place :
//   Bills with a due   IServiceInvoicesRepository.GetAllAsync, the
//                      very list of Service Invoices (the due is
//                      read from the customer ledger there)
//   Services due       the rule of the Service Due List report
//                      (Upcoming / Enquired, due date reached)
//===============================================================

public class ServiceDashboardRepository
    : IServiceDashboardRepository
{
    private const string Base = "/service-operations";

    private const string JobsPage = Base + "/workshop-management/job-cards";

    private const string AssignPage = Base + "/workshop-management/job-card-assignment";

    private const string ClosingPage = Base + "/workshop-management/job-closing";

    private const string EstimatesPage = Base + "/workshop-management/service-estimates";

    private const string WorkshopPage = Base + "/workshop-management/workshop-dashboard";

    private const string InvoicesPage = Base + "/service-billing/service-invoices";

    private const string CounterPage = Base + "/spare-parts-lubricant-sales/sales-invoices-sp";

    private const string CafePage = Base + "/service-cafe/cafe-sale";

    private const string DuePage = Base + "/service-reports/service-due-list";

    private const int AttentionEach = 3;

    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private readonly AppDbContext _context;

    private readonly IServiceInvoicesRepository _invoices;

    public ServiceDashboardRepository(AppDbContext context, IServiceInvoicesRepository invoices)
    {
        _context = context;
        _invoices = invoices;
    }

    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && int.TryParse(parts[2], out int number)
            && number == 0;
    }

    // "Motor Bikes - REVOO - A09" : the product type in front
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

    private static string Count(decimal value) =>
        value.ToString("0.##", Inv);

    private static int Share(decimal value, decimal max) =>
        max <= 0m ? 0 : (int)Math.Round(value / max * 100m);

    public async Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId)
    {
        DateOnly today =
            HrCalendar.Today();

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
        // Job cards : the ones in the workshop now, and the ones
        // opened today / in the range
        //=======================================================

        var cards =
            await _context.JobCardRows
                .AsNoTracking()
                .Where(c => !c.IsDeleted
                            && c.Status != Ws.Cancelled
                            && (branchId == null || c.BranchId == branchId)
                            && ((c.Status != Ws.Delivered)
                                || (c.JobDate >= low && c.JobDate <= high)))
                .Select(c => new
                {
                    c.JobCardNo,
                    c.JobDate,
                    c.JobType,
                    c.Status,
                    c.StatusDate,
                    c.CustomerName,
                    c.ModelName,
                    c.WorkStartedAt,
                    c.PromisedAt
                })
                .ToListAsync();

        var openedRange =
            cards.Where(c => c.JobDate >= first && c.JobDate <= last).ToList();

        int openedToday =
            cards.Count(c => c.JobDate == today);

        //=======================================================
        // Workshop bills : the list of Service Invoices itself
        //=======================================================

        List<ServiceInvoiceDto> bills =
            (await _invoices.GetAllAsync())
                .Where(x => x.Status == Sb.Posted
                            && (branchId == null || x.BranchId == branchId))
                .ToList();

        var billDays =
            bills
                .Select(x => new { Bill = x, Day = HrCalendar.ParseDay(x.InvoiceDate) })
                .Where(x => x.Day != null)
                .Select(x => new { x.Bill, Day = x.Day!.Value })
                .ToList();

        var billsRange =
            billDays.Where(x => x.Day >= first && x.Day <= last).Select(x => x.Bill).ToList();

        decimal billedToday =
            billDays.Where(x => x.Day == today).Sum(x => x.Bill.GrandTotal);

        decimal billedRange =
            billsRange.Sum(x => x.GrandTotal);

        // delivered in the range : by the day the bike was handed over
        DateTime rangeStart =
            DateTime.SpecifyKind(first.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc).AddHours(-6);

        DateTime rangeEnd =
            DateTime.SpecifyKind(last.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc).AddHours(-6);

        int deliveredRange =
            bills.Count(x => x.IsDelivered && x.DeliveredAt != null && x.DeliveredAt >= rangeStart && x.DeliveredAt < rangeEnd);

        //=======================================================
        // Counter sales and the cafe
        //=======================================================

        var counter =
            await _context.SalesInvoicesSps
                .AsNoTracking()
                .Where(h => !h.IsDeleted
                            && h.Status == "Posted"
                            && h.InvoiceDate >= low
                            && h.InvoiceDate <= high
                            && (branchId == null || h.BranchId == branchId))
                .Select(h => new { h.InvoiceDate, h.InvoiceTotal })
                .ToListAsync();

        var counterRange =
            counter.Where(x => x.InvoiceDate >= first && x.InvoiceDate <= last).ToList();

        var cafe =
            await _context.CafeSaleRows
                .AsNoTracking()
                .Where(s => s.Status == CafeSaleStatuses.Posted
                            && s.SaleDate >= low
                            && s.SaleDate <= high
                            && (branchId == null || s.BranchId == branchId))
                .Select(s => new { s.SaleDate, s.NetAmount })
                .ToListAsync();

        var cafeRange =
            cafe.Where(x => x.SaleDate >= first && x.SaleDate <= last).ToList();

        //=======================================================
        // Row 1 : the figures
        //=======================================================

        result.Figures =
            new()
            {
                new()
                {
                    Label = "Jobs Opened",
                    Value = openedRange.Count.ToString(Inv),
                    Note = $"Today {openedToday} : {deliveredRange} delivered in the period",
                    Icon = "fas fa-clipboard-list",
                    Tip = "Job cards opened in the period (cancelled ones left out), and the bikes handed over in it. Opens Job Cards.",
                    Page = JobsPage
                },
                new()
                {
                    Label = "Service Billing (Tk)",
                    Value = Money(billedRange),
                    Note = $"Today {Money(billedToday)} : {billsRange.Count} bill(s)",
                    Icon = "fas fa-file-invoice-dollar",
                    Tip = "Posted workshop bills of the period, with VAT (returned bills left out). Opens Service Invoices.",
                    Page = InvoicesPage
                },
                new()
                {
                    Label = "Counter Sales (Tk)",
                    Value = Money(counterRange.Sum(x => x.InvoiceTotal)),
                    Note = $"Today {Money(counter.Where(x => x.InvoiceDate == today).Sum(x => x.InvoiceTotal))} : {counterRange.Count} invoice(s)",
                    Icon = "fas fa-cash-register",
                    Tip = "Posted spare parts and lubricant counter sales of the period. Opens Sales Invoices - Spare Parts.",
                    Page = CounterPage
                },
                new()
                {
                    Label = "Cafe Sales (Tk)",
                    Value = Money(cafeRange.Sum(x => x.NetAmount)),
                    Note = $"Today {Money(cafe.Where(x => x.SaleDate == today).Sum(x => x.NetAmount))} : {cafeRange.Count} sale(s)",
                    Icon = "fas fa-mug-hot",
                    Tip = "Posted cafe sales of the period. Opens Cafe Sale.",
                    Page = CafePage
                }
            };

        //=======================================================
        // Row 2 : the jobs in the workshop now, stage by stage
        //=======================================================

        bool Waiting(string status, DateTime? started) =>
            status == Ws.Assigned
            || status == Ws.Allocated
            || (status == Ws.InProgress && started == null);

        int open =
            cards.Count(c => c.Status == Ws.Open);

        int waitingStart =
            cards.Count(c => Waiting(c.Status, c.WorkStartedAt));

        int waitingParts =
            cards.Count(c => c.Status == Ws.WaitingParts);

        int working =
            cards.Count(c => c.Status == Ws.InProgress && c.WorkStartedAt != null) + waitingParts;

        int done =
            cards.Count(c => c.Status == Ws.WorkDone || c.Status == Ws.Ready);

        int billed =
            cards.Count(c => c.Status == Ws.Invoiced);

        result.PipelineTitle = "Job Pipeline";

        result.PipelineNote = "bikes in the service center now, stage by stage";

        result.PipelineLink = "Workshop Dashboard";

        result.PipelineLinkPage = WorkshopPage;

        result.Stages =
            new()
            {
                new()
                {
                    Label = "Open",
                    Value = open.ToString(Inv),
                    Note = open > 0 ? "Not assigned yet" : "Every job is assigned",
                    Tip = "Job cards opened, no technician and bay given yet. Opens Job Card Assignment.",
                    Page = AssignPage
                },
                new()
                {
                    Label = "Waiting To Start",
                    Value = waitingStart.ToString(Inv),
                    Note = "Assigned, work not started",
                    Tip = "Assigned jobs the technician has not started. Opens Job Cards.",
                    Page = JobsPage
                },
                new()
                {
                    Label = "In Progress",
                    Value = working.ToString(Inv),
                    Note = waitingParts > 0 ? $"{waitingParts} waiting for parts" : "None waits for parts",
                    Tip = "Jobs in work, with the ones waiting for parts. Opens Job Cards.",
                    Page = JobsPage
                },
                new()
                {
                    Label = "Work Done",
                    Value = done.ToString(Inv),
                    Note = "Not billed yet",
                    Tip = "Work finished, the bill is not made yet. Opens Job Closing.",
                    Page = ClosingPage
                },
                new()
                {
                    Label = "Billed, Not Delivered",
                    Value = billed.ToString(Inv),
                    Note = "Bike still with us",
                    Tip = "Billed jobs, the bike not handed over yet. Opens Service Invoices.",
                    Page = InvoicesPage
                }
            };

        //=======================================================
        // Row 3a : Jobs By Type (opened in the range, and what
        // was billed in it)
        //=======================================================

        var types =
            openedRange
                .Select(c => c.JobType)
                .Concat(billsRange.Select(b => b.JobType))
                .Select(t => (t ?? string.Empty).Trim())
                .Where(t => t.Length > 0)
                .Distinct()
                .Select(t => new
                {
                    Type = t,
                    Jobs = openedRange.Count(c => (c.JobType ?? string.Empty).Trim() == t),
                    Billed = billsRange.Where(b => (b.JobType ?? string.Empty).Trim() == t).Sum(b => b.GrandTotal)
                })
                .OrderByDescending(x => x.Jobs)
                .ThenByDescending(x => x.Billed)
                .ToList();

        int maxJobs =
            types.Count == 0 ? 0 : types.Max(x => x.Jobs);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Jobs By Type",
            Note = "opened and billed in the period",
            Icon = "fas fa-chart-simple",
            Header = "Jobs",
            Header2 = "Billed",
            Lines =
                types
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Type,
                        Share = Share(x.Jobs, maxJobs),
                        Value = x.Jobs.ToString(Inv),
                        Value2 = x.Billed > 0m ? Money(x.Billed) : "-",
                        Zero = x.Jobs == 0
                    })
                    .ToList(),
            FootLabel = "Jobs opened in the period",
            FootValue = openedRange.Count.ToString(Inv)
        });

        //=======================================================
        // Row 3b : Billing Split of the bills of the range (as
        // charged : before discount and VAT)
        //=======================================================

        List<long> rangeBillIds =
            billsRange.Select(x => x.Id).ToList();

        decimal lubricants =
            rangeBillIds.Count == 0
                ? 0m
                : await _context.ServiceInvoiceLineRows
                    .AsNoTracking()
                    .Where(l => rangeBillIds.Contains(l.ServiceInvoiceId)
                                && l.LineType == Sb.Part
                                && l.IsLubricant)
                    .SumAsync(l => l.Amount);

        decimal labour =
            billsRange.Sum(x => x.LabourTotal);

        decimal parts =
            billsRange.Sum(x => x.PartsTotal) - lubricants;

        decimal outside =
            billsRange.Sum(x => x.OutsideTotal);

        var split =
            new[]
            {
                (Label: "Service Charges", Amount: labour),
                (Label: "Spare Parts", Amount: parts),
                (Label: "Lubricants", Amount: lubricants),
                (Label: "Outside Works", Amount: outside)
            };

        decimal splitTotal =
            split.Sum(x => x.Amount);

        decimal splitMax =
            split.Max(x => x.Amount);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Billing Split",
            Note = "as charged, before discount and VAT",
            Icon = "fas fa-layer-group",
            Header = "Share",
            Header2 = "Amount",
            Lines =
                split
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Label,
                        Share = Share(x.Amount, splitMax),
                        Value = splitTotal > 0m ? $"{Math.Round(x.Amount / splitTotal * 100m)}%" : "0%",
                        Value2 = x.Amount > 0m ? Money(x.Amount) : "-",
                        Zero = x.Amount <= 0m
                    })
                    .ToList(),
            FootLabel = "Charged in the period",
            FootValue = Money(splitTotal)
        });

        //=======================================================
        // Needs attention
        //=======================================================

        List<ModuleDashboardAttentionDto> attention =
            new();

        DateTime now =
            DateTime.UtcNow;

        // a. past the promised time, the bike not billed yet
        string[] inWork =
            { Ws.Open, Ws.Assigned, Ws.Allocated, Ws.InProgress, Ws.WaitingParts, Ws.WorkDone, Ws.Ready };

        attention.AddRange(
            cards
                .Where(c => inWork.Contains(c.Status) && c.PromisedAt != null && c.PromisedAt < now)
                .OrderBy(c => c.PromisedAt)
                .Take(AttentionEach)
                .Select(c => new ModuleDashboardAttentionDto
                {
                    Kind = "Late",
                    Color = "#dc2626",
                    Title = $"{c.JobCardNo} is past its promised time",
                    Note = $"{c.CustomerName} : {Short(c.ModelName)} : {c.Status}",
                    Days = Math.Max(0, (int)(now - c.PromisedAt!.Value).TotalDays),
                    Page = JobsPage
                }));

        // b. waiting for parts
        attention.AddRange(
            cards
                .Where(c => c.Status == Ws.WaitingParts)
                .OrderBy(c => c.StatusDate)
                .Take(AttentionEach)
                .Select(c => new ModuleDashboardAttentionDto
                {
                    Kind = "Waiting parts",
                    Color = "#b45309",
                    Title = $"{c.JobCardNo} waits for parts",
                    Note = $"{c.CustomerName} : {Short(c.ModelName)}",
                    Days = Math.Max(0, (int)(now - c.StatusDate).TotalDays),
                    Page = JobsPage
                }));

        // c. bills with a due (the due of the Service Invoices list)
        var dueBills =
            billDays
                .Where(x => x.Bill.DueAmount > 0m)
                .OrderBy(x => x.Day)
                .ToList();

        attention.AddRange(
            dueBills
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "Bill due",
                    Color = "#be123c",
                    Title = $"{x.Bill.CustomerName} owes Tk {Money(x.Bill.DueAmount)}",
                    Note = x.Bill.InvoiceNo,
                    Days = Math.Max(0, today.DayNumber - x.Day.DayNumber),
                    Page = InvoicesPage
                }));

        // d. free services due or missed (the rule of the Service
        //    Due List report)
        var services =
            await
            (
                from schedule in _context.Set<ServiceVehicleSchedules>().AsNoTracking()
                join vehicle in _context.Set<ServiceVehicles>().AsNoTracking()
                    on schedule.ServiceVehicleId equals vehicle.ServiceVehicleId
                where !vehicle.IsDeleted
                      && vehicle.IsActive
                      && schedule.ServiceType == "Free"
                      && (schedule.Status == "Upcoming" || schedule.Status == "Enquired")
                      && schedule.DueDate <= today
                      && (branchId == null || vehicle.BranchId == branchId)
                orderby schedule.DueDate
                select new
                {
                    schedule.DueDate,
                    schedule.LastDate,
                    schedule.ServiceName,
                    schedule.SequenceNo,
                    vehicle.CustomerName,
                    vehicle.ModelName
                }
            )
            .ToListAsync();

        int missed =
            services.Count(x => x.LastDate < today);

        // the ones that can still be taken come first : they can be saved
        attention.AddRange(
            services
                .OrderBy(x => x.LastDate < today)
                .ThenBy(x => x.DueDate)
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = x.LastDate < today ? "Service missed" : "Service due",
                    Color = x.LastDate < today ? "#64748b" : "#0369a1",
                    Title = $"{(x.ServiceName.Length > 0 ? x.ServiceName : $"Service {x.SequenceNo}")} is due",
                    Note = $"{x.CustomerName} : {Short(x.ModelName)}",
                    Days = Math.Max(0, today.DayNumber - x.DueDate.DayNumber),
                    Page = DuePage
                }));

        // e. estimates sent, the customer has not answered
        var estimates =
            await _context.ServiceEstimateRows
                .AsNoTracking()
                .Where(e => !e.IsDeleted
                            && e.Status == "Sent"
                            && (branchId == null || e.BranchId == branchId))
                .OrderBy(e => e.EstimateDate)
                .Select(e => new { e.EstimateNo, e.EstimateDate, e.CustomerName })
                .Take(AttentionEach)
                .ToListAsync();

        attention.AddRange(estimates.Select(e => new ModuleDashboardAttentionDto
        {
            Kind = "Estimate",
            Color = "#6d28d9",
            Title = $"{e.EstimateNo} sent, not answered",
            Note = e.CustomerName,
            Days = Math.Max(0, today.DayNumber - e.EstimateDate.DayNumber),
            Page = EstimatesPage
        }));

        result.Attention =
            attention.OrderByDescending(x => x.Days).ToList();

        List<string> notes =
            new();

        if (dueBills.Count > 0)
        {
            notes.Add($"{dueBills.Count} bill(s) due : Tk {Money(dueBills.Sum(x => x.Bill.DueAmount))}");
        }

        if (services.Count > 0)
        {
            notes.Add($"{services.Count - missed} free service(s) due, {missed} missed");
        }

        result.AttentionNote =
            notes.Count > 0 ? string.Join(" : ", notes) : "the oldest first";

        return result;
    }
}
