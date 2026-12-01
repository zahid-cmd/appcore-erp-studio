//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using MembershipEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipStatus;

using UseEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipServiceUses;

using JobCardEntity =
    AppCore.Domain.Entities.ServiceOperations.JobCards;

using ServiceInvoiceEntity =
    AppCore.Domain.Entities.ServiceOperations.ServiceInvoices;

using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Free Services (owner 2026-11-30 : no windows)
//
// The free services of one membership, worked out every time from
// the membership and its used services (MembershipServiceUses) :
//
//   Service 1 is due on the Start Date.
//   A service can be taken from  Due - Early Allowance days
//                          to    Due + Grace days;
//   after that it LAPSES (lost).
//   Next due = the day the previous one was taken + Interval;
//              when it lapsed, its Due + Interval.
//   A service due after the Expiry Date does not exist
//   ("Out of Period"). Days / months only, no KM.
//
// States : Taken (posted service invoice) / In Job (claimed on an
// open job card) / Available / Upcoming / Lapsed / Out of Period.
// A use on a cancelled job card does not count. Dates after the
// first open service are estimates (they move with the day it is
// taken).
//
// Shared by Membership Status (schedule tab, list counts) and the
// workshop (Job Card Opening claims the Available service).
//===============================================================

public static class MembershipFreeServices
{
    public const string Taken = "Taken";
    public const string InJob = "In Job";
    public const string Available = "Available";
    public const string Upcoming = "Upcoming";
    public const string Lapsed = "Lapsed";
    public const string OutOfPeriod = "Out of Period";

    private const string Months = "Months";
    private const string PostedInvoice = "Posted";
    public const string CancelledJob = "Cancelled";


    //===========================================================
    // One used service, as read from the job card / invoice
    //===========================================================

    public sealed class UseInfo
    {
        public long MembershipServiceUseId { get; set; }
        public long MembershipId { get; set; }
        public int ServiceNo { get; set; }
        public DateOnly DueDate { get; set; }
        public DateOnly UsedDate { get; set; }
        public long? JobCardId { get; set; }
        public string JobCardNo { get; set; } = string.Empty;
        public string JobCardStatus { get; set; } = string.Empty;
        public string InvoiceNo { get; set; } = string.Empty;
        public bool IsConverted { get; set; }
    }


    //===========================================================
    // One free service of the membership
    //===========================================================

    public sealed class ServiceRow
    {
        public int ServiceNo { get; set; }
        public DateOnly DueDate { get; set; }
        public DateOnly FromDate { get; set; }
        public DateOnly ToDate { get; set; }
        public string State { get; set; } = string.Empty;
        // The dates move with the day an earlier service is taken
        public bool IsEstimate { get; set; }
        public DateOnly? UsedDate { get; set; }
        public long? JobCardId { get; set; }
        public string JobCardNo { get; set; } = string.Empty;
        public string InvoiceNo { get; set; } = string.Empty;
        public bool IsConverted { get; set; }
    }


    //===========================================================
    // Read the used services of memberships (cancelled job cards
    // left out)
    //===========================================================

    public static async Task<Dictionary<long, List<UseInfo>>> UsesAsync(
        AppDbContext context,
        List<long> membershipIds)
    {
        if (membershipIds.Count == 0)
        {
            return new Dictionary<long, List<UseInfo>>();
        }

        List<UseEntity> rows =
            await context.Set<UseEntity>().AsNoTracking()
                .Where(x => membershipIds.Contains(x.MembershipId))
                .ToListAsync();

        List<long> jobIds =
            rows.Where(x => x.JobCardId != null).Select(x => x.JobCardId!.Value).Distinct().ToList();

        Dictionary<long, string> jobStatus =
            jobIds.Count == 0
                ? new Dictionary<long, string>()
                : await context.Set<JobCardEntity>().AsNoTracking()
                    .Where(x => jobIds.Contains(x.JobCardId))
                    .ToDictionaryAsync(x => x.JobCardId, x => x.IsDeleted ? CancelledJob : x.Status);

        Dictionary<long, string> invoices =
            jobIds.Count == 0
                ? new Dictionary<long, string>()
                : (await context.Set<ServiceInvoiceEntity>().AsNoTracking()
                    .Where(x => jobIds.Contains(x.JobCardId) && x.Status == PostedInvoice)
                    .Select(x => new { x.JobCardId, x.InvoiceNo })
                    .ToListAsync())
                  .GroupBy(x => x.JobCardId)
                  .ToDictionary(g => g.Key, g => g.First().InvoiceNo);

        Dictionary<long, List<UseInfo>> result = new Dictionary<long, List<UseInfo>>();

        foreach (UseEntity x in rows)
        {
            string status =
                x.JobCardId == null
                    ? string.Empty
                    : jobStatus.GetValueOrDefault(x.JobCardId.Value) ?? CancelledJob;

            // A cancelled, deleted (or missing) job card does not use
            // the service : its row stays until another card claims
            // the same service (then it is removed)
            if (status == CancelledJob)
            {
                continue;
            }

            if (!result.TryGetValue(x.MembershipId, out List<UseInfo>? list))
            {
                list = new List<UseInfo>();
                result[x.MembershipId] = list;
            }

            list.Add(new UseInfo
            {
                MembershipServiceUseId = x.MembershipServiceUseId,
                MembershipId = x.MembershipId,
                ServiceNo = x.ServiceNo,
                DueDate = x.DueDate,
                UsedDate = x.UsedDate,
                JobCardId = x.JobCardId,
                JobCardNo = x.JobCardNo,
                JobCardStatus = status,
                InvoiceNo = x.JobCardId == null ? string.Empty : invoices.GetValueOrDefault(x.JobCardId.Value) ?? string.Empty,
                IsConverted = x.IsConverted
            });
        }

        return result;
    }


    //===========================================================
    // Work out the free services of one membership
    //===========================================================

    public static DateOnly AddInterval(
        MembershipEntity m,
        DateOnly date)
    {
        return m.ServiceIntervalUnit == Months
            ? date.AddMonths(m.ServiceInterval)
            : date.AddDays(m.ServiceInterval);
    }


    public static List<ServiceRow> Build(
        MembershipEntity m,
        List<UseInfo>? uses,
        DateOnly today)
    {
        List<ServiceRow> rows = new List<ServiceRow>();

        int total = m.FreeServiceCount + m.CarriedServiceCount;

        if (total <= 0 || m.ServiceInterval <= 0)
        {
            return rows;
        }

        Dictionary<int, UseInfo> used =
            (uses ?? new List<UseInfo>())
                .GroupBy(x => x.ServiceNo)
                .ToDictionary(g => g.Key, g => g.First());

        DateOnly due = m.StartDate;
        bool estimate = false;

        for (int no = 1; no <= total; no++)
        {
            ServiceRow row = new ServiceRow
            {
                ServiceNo = no,
                DueDate = due,
                FromDate = due.AddDays(-Math.Max(0, m.EarlyAllowanceDays)),
                ToDate = due.AddDays(Math.Max(0, m.MissedServiceGraceDays)),
                IsEstimate = estimate
            };

            if (used.TryGetValue(no, out UseInfo? use))
            {
                row.State = use.InvoiceNo.Length > 0 || use.JobCardId == null ? Taken : InJob;
                row.UsedDate = use.UsedDate;
                row.JobCardId = use.JobCardId;
                row.JobCardNo = use.JobCardNo;
                row.InvoiceNo = use.InvoiceNo;
                row.IsConverted = use.IsConverted;
                row.IsEstimate = false;

                rows.Add(row);

                due = AddInterval(m, use.UsedDate);
                estimate = false;

                continue;
            }

            if (due > m.ExpiryDate)
            {
                row.State = OutOfPeriod;
            }
            else if (!estimate && today > row.ToDate)
            {
                row.State = Lapsed;
            }
            else if (!estimate && today >= row.FromDate)
            {
                row.State = Available;
            }
            else
            {
                row.State = Upcoming;
            }

            rows.Add(row);

            // From an open service on, the later dates are estimates
            // (as if it were taken on its due date)
            if (row.State == Available || row.State == Upcoming)
            {
                estimate = true;
            }

            due = AddInterval(m, due);
        }

        return rows;
    }


    //===========================================================
    // The service that can be claimed today (null : none), with the
    // reason when none
    //===========================================================

    public static (ServiceRow? Row, string Reason) Claimable(
        MembershipEntity m,
        List<ServiceRow> rows,
        DateOnly today)
    {
        ServiceRow? open =
            rows.FirstOrDefault(x => x.State == Available || x.State == Upcoming || x.State == InJob);

        if (rows.Count == 0)
        {
            return (null, "The membership has no free services.");
        }

        if (open == null)
        {
            return (null, rows.Any(x => x.State == OutOfPeriod)
                ? "No free service is left within the membership period."
                : "All free services are used or lapsed.");
        }

        if (open.State == InJob)
        {
            return (null, $"Free service {open.ServiceNo} is on job card {open.JobCardNo}.");
        }

        if (open.State == Upcoming)
        {
            return (null, $"Free service {open.ServiceNo} is due on {open.DueDate:dd-MMM-yyyy} (from {open.FromDate:dd-MMM-yyyy}).");
        }

        // The membership must be Active (or Expired with the last
        // service still inside its grace days)
        bool statusOk =
            m.Status == "Active"
            ||
            (m.Status == "Expired" && open.DueDate <= m.ExpiryDate && today <= open.ToDate);

        if (!statusOk)
        {
            return (null, $"The membership is {m.Status}.");
        }

        return (open, string.Empty);
    }
}
