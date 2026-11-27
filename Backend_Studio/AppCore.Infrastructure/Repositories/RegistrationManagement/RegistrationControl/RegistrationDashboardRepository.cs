//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration;
using AppCore.Domain.Entities.RegistrationManagement.CustomerFile;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Sales;
using AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using SystemConfigEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationControl;


//===============================================================
// Registration Dashboard repository (read only, 2026-11-25).
//
// The figures come from the same rules the pages use :
//   stage of a profile    : its Status; a Pending one is
//                           Collecting (Locked / Partially
//                           Collected, RegistrationHold) or Ready
//                           for BRTA (fully collected)
//   Not taken             : an Open Customer File with no live
//                           registration (Registration By Customer)
//   to pay BRTA / tips /  : Registration Payments' payables
//   commission
//   overdue               : days since the stage's date over the
//                           Expected Days of Stage Timings
//   money held            : received - fees and tips paid to BRTA
//                           - refunded - forfeited, of the
//                           registrations not completed yet
//   document set          : Document Printing's standard set
//===============================================================

public class RegistrationDashboardRepository
    : IRegistrationDashboardRepository
{
    private readonly AppDbContext _context;

    private readonly IRegistrationPaymentsRepository _payments;

    private readonly IDocumentsPortalRepository _portal;


    public RegistrationDashboardRepository(
        AppDbContext context,
        IRegistrationPaymentsRepository payments,
        IDocumentsPortalRepository portal)
    {
        _context = context;
        _payments = payments;
        _portal = portal;
    }


    private const string Base = "/registration-management/registration-control";

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);


    // The period : this month (default), this financial year (from
    // 1 July) or the last 30 days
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


    public async Task<RegistrationDashboardDto> GetAsync(long branchId, string period, long userId)
    {
        DateOnly today = Today();

        var (key, from, to, text) = PeriodOf(period, today);

        bool InBranch(long id) => branchId <= 0 || id == branchId;

        RegistrationDashboardDto result =
            new()
            {
                Today = Day(today),
                Period = key,
                PeriodFrom = Day(from),
                PeriodTo = Day(to),
                PeriodText = text
            };

        result.Branches =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .OrderBy(x => x.BranchName)
                .Select(x => new RegistrationDashboardBranchDto { BranchId = x.BranchId, BranchName = x.BranchName })
                .ToListAsync();

        //-------------------------------------------------------
        // The profiles and their money, live
        //-------------------------------------------------------

        List<RegistrationProfiles> profiles =
            (await _context.Set<RegistrationProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .ToListAsync())
            .Where(x => InBranch(x.BranchId))
            .ToList();

        List<long> ids =
            profiles.Select(x => x.RegistrationProfileId).ToList();

        // the fee entries not cancelled (the stored totals can be
        // stale : read them live, as Registration Fees does)
        var entries =
            await _context.Set<RegistrationFeeEntries>()
                .AsNoTracking()
                .Where(x => !x.IsCancelled)
                .Select(x => new { x.RegistrationProfileId, x.EntryType, x.Amount, x.EntryDate, x.BranchId })
                .ToListAsync();

        foreach (RegistrationProfiles x in profiles)
        {
            decimal Sum(string type) =>
                entries.Where(e => e.RegistrationProfileId == x.RegistrationProfileId && e.EntryType == type).Sum(e => e.Amount);

            x.FeesCollected = Sum(RegistrationFeeTypes.Collection);
            x.FeesRefunded = Sum(RegistrationFeeTypes.Refund);
            x.FeesForfeited = Sum(RegistrationFeeTypes.Forfeiture);
        }

        Dictionary<long, RegistrationHold.Info> hold =
            await RegistrationHold.ForAsync(_context, profiles);

        // fees and tips paid to BRTA (payments not cancelled)
        var paid =
            await (
                from l in _context.Set<RegistrationPaymentLines>().AsNoTracking()
                join p in _context.Set<RegistrationPayments>().AsNoTracking() on l.PaymentId equals p.PaymentId
                where !p.IsCancelled && ids.Contains(l.RegistrationProfileId)
                select new { l.RegistrationProfileId, p.PaymentType, l.Amount })
            .ToListAsync();

        decimal PaidOut(long id) =>
            paid.Where(p => p.RegistrationProfileId == id
                            && (p.PaymentType == RegistrationPaymentsRepository.Fees || p.PaymentType == RegistrationPaymentsRepository.Tips))
                .Sum(p => p.Amount);

        // Expected Days per stage key
        Dictionary<string, int?> expected =
            (await _context.Set<RegistrationStageTimings>().AsNoTracking().ToListAsync())
                .GroupBy(x => x.StageKey, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(g => g.Key, g => g.First().ExpectedDays, StringComparer.OrdinalIgnoreCase);

        int DaysIn(RegistrationProfiles x) =>
            Math.Max(0, today.DayNumber - (x.StatusDate ?? x.ProfileDate).DayNumber);

        int? Limit(RegistrationProfiles x) => expected.GetValueOrDefault(x.Status);

        bool Late(RegistrationProfiles x) =>
            Limit(x) is int limit && limit > 0 && DaysIn(x) > limit;

        List<RegistrationProfiles> pending = profiles.Where(x => x.Status == RegistrationStages.Pending).ToList();

        List<RegistrationProfiles> collecting = pending.Where(x => hold[x.RegistrationProfileId].IsHeld).ToList();

        List<RegistrationProfiles> locked = collecting.Where(x => hold[x.RegistrationProfileId].State == RegistrationHoldStates.Locked).ToList();

        List<RegistrationProfiles> partial = collecting.Where(x => hold[x.RegistrationProfileId].State == RegistrationHoldStates.PartiallyCollected).ToList();

        List<RegistrationProfiles> ready = pending.Where(x => !hold[x.RegistrationProfileId].IsHeld).ToList();

        List<RegistrationProfiles> processing = profiles.Where(x => x.Status == RegistrationStages.Processing).ToList();

        List<RegistrationProfiles> submitted = profiles.Where(x => x.Status == RegistrationStages.SubmittedToBrta).ToList();

        List<RegistrationProfiles> completed = profiles.Where(x => x.Status == RegistrationStages.RegistrationCompleted).ToList();

        List<RegistrationProfiles> delivered =
            profiles.Where(x => x.Status == RegistrationStages.Delivered && x.StatusDate >= from && x.StatusDate <= to).ToList();

        // a cancelled registration with money still held
        List<RegistrationProfiles> cancelled =
            profiles.Where(x => x.Status == RegistrationStages.Cancelled && hold[x.RegistrationProfileId].Held > 0m).ToList();

        decimal cancelledBalance = cancelled.Sum(x => hold[x.RegistrationProfileId].Held);

        decimal dues =
            partial.Sum(x => Math.Max(0m, x.Amount - hold[x.RegistrationProfileId].Collected));

        //-------------------------------------------------------
        // Not taken : Open Customer Files with no live
        // registration
        //-------------------------------------------------------

        HashSet<long> takenFiles =
            (await _context.Set<RegistrationProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.CustomerFileId != null && x.Status != RegistrationStages.Cancelled)
                .Select(x => x.CustomerFileId!.Value)
                .ToListAsync())
            .ToHashSet();

        List<CustomerFiles> files =
            (await _context.Set<CustomerFiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .ToListAsync())
            .Where(x => InBranch(x.BranchId))
            .ToList();

        int notTaken =
            files.Count(x => x.Status == "Open" && !takenFiles.Contains(x.CustomerFileId));

        //-------------------------------------------------------
        // Payables of Registration Payments
        //-------------------------------------------------------

        List<RegistrationPaymentLineDto> feesDue =
            (await _payments.GetPayablesAsync(RegistrationPaymentsRepository.Fees)).Where(x => InBranch(x.BranchId)).ToList();

        List<RegistrationPaymentLineDto> tipsDue =
            (await _payments.GetPayablesAsync(RegistrationPaymentsRepository.Tips)).Where(x => InBranch(x.BranchId)).ToList();

        List<RegistrationPaymentLineDto> commissionDue =
            (await _payments.GetPayablesAsync(RegistrationPaymentsRepository.Commission)).Where(x => InBranch(x.BranchId)).ToList();

        //-------------------------------------------------------
        // Document Printing : the standard set, never printed;
        // Form-17 data of dealer registrations
        //-------------------------------------------------------

        int printReady = 0;
        int form17Gaps = 0;

        try
        {
            DocumentsPortalPageDto portal = await _portal.GetPageAsync(userId);

            HashSet<string> lettered =
                portal.Brands
                    .Where(b => !string.IsNullOrWhiteSpace(b.CurrentLetterPublicId))
                    .Select(b => b.BrandId.ToString(CultureInfo.InvariantCulture))
                    .ToHashSet();

            // chassis -> branch (its Customer File)
            Dictionary<string, long> branchOf =
                files
                    .GroupBy(x => (x.ChassisNo ?? string.Empty).Trim().ToUpperInvariant())
                    .ToDictionary(g => g.Key, g => g.First().BranchId);

            bool Mine(PortalChassisRowDto c) =>
                branchId <= 0
                || (branchOf.TryGetValue((c.ChassisNo ?? string.Empty).Trim().ToUpperInvariant(), out long b) && b == branchId);

            foreach (PortalChassisRowDto c in portal.Chassis.Where(c => !string.IsNullOrEmpty(c.InvoiceNo) && !string.IsNullOrEmpty(c.InvoicePublicId) && c.SalesInvoiceLineId > 0))
            {
                if (!Mine(c))
                {
                    continue;
                }

                bool complete =
                    !c.Locked
                    && c.CkdStatus == "Yes"
                    && !string.IsNullOrEmpty(c.OurMushakId)
                    && c.HasMushak
                    && c.HasChallan
                    && lettered.Contains(c.BrandId.ToString(CultureInfo.InvariantCulture))
                    && string.IsNullOrEmpty(c.Form17Missing);

                if (complete && c.PrintCount == 0)
                {
                    printReady++;
                }

                if (!string.IsNullOrEmpty(c.RegistrationProfileNo)
                    && c.RegistrationStatus != RegistrationStages.Delivered
                    && c.RegistrationStatus != RegistrationStages.Cancelled
                    && (!string.IsNullOrEmpty(c.Form17Missing) || c.CkdStatus != "Yes"))
                {
                    form17Gaps++;
                }
            }
        }
        catch (Exception)
        {
            // (Documents Portal not set up : the two lines show 0)
        }

        //-------------------------------------------------------
        // The tiles
        //-------------------------------------------------------

        string pendingLink = $"{Base}/registration-fees/list";

        result.Stages =
            new List<RegistrationDashboardStageDto>
            {
                new() { Key = "NotTaken", Step = "Sold", Name = "Not taken", Count = notTaken, Note = "registration by customer", Tone = "grey", Link = "/registration-management/customer-file/customer-files" },
                new() { Key = "Collecting", Step = "Step 1", Name = "Collecting", Count = collecting.Count, Note = $"partial {partial.Count}, locked {locked.Count}", Overdue = collecting.Count(Late), Tone = "amber", Link = pendingLink },
                new() { Key = "ReadyForBrta", Step = "Step 2", Name = "Ready for BRTA", Count = ready.Count, Note = "fully collected, fees not paid", Overdue = ready.Count(Late), Tone = "blue", Link = $"{Base}/registration-payments/list" },
                new() { Key = RegistrationStages.Processing, Step = "Step 3", Name = "Processing", Count = processing.Count, Note = "BRTA fees paid, tips due", Overdue = processing.Count(Late), Tone = "blue", Link = $"{Base}/registration-payments/list" },
                new() { Key = RegistrationStages.SubmittedToBrta, Step = "Step 4", Name = "Submitted To BRTA", Count = submitted.Count, Note = "waiting for the number", Overdue = submitted.Count(Late), Tone = "teal", Link = $"{Base}/registration-profiles" },
                new() { Key = RegistrationStages.RegistrationCompleted, Step = "Step 5", Name = "Completed", Count = completed.Count, Note = "slip to hand over", Overdue = completed.Count(Late), Tone = "green", Link = $"{Base}/registration-profiles" },
                new() { Key = RegistrationStages.Delivered, Step = "Done", Name = "Delivered", Count = delivered.Count, Note = text, Tone = "green", Link = $"{Base}/registration-profiles" },
                new() { Key = RegistrationStages.Cancelled, Step = "Stopped", Name = "Cancelled", Count = cancelled.Count, Note = cancelled.Count > 0 ? $"Tk {cancelledBalance.ToString("#,0", CultureInfo.InvariantCulture)} to settle" : "nothing to settle", Tone = "red", Link = $"{Base}/registration-fees/list?tab=Cancellation" }
            };

        //-------------------------------------------------------
        // To do
        //-------------------------------------------------------

        string payments = $"{Base}/registration-payments/list";

        result.Todos =
            new List<RegistrationDashboardTodoDto>
            {
                new() { Key = "fees", Title = "Pay Registration Fees to BRTA", Note = "Ready for BRTA : fees + submission charges", Count = feesDue.Count, Amount = feesDue.Sum(x => x.Amount), PageName = "Registration Payments", Link = payments, Tone = "blue" },
                new() { Key = "tips", Title = "Pay BRTA Tips", Note = "Processing : fees paid, tips not yet", Count = tipsDue.Count, Amount = tipsDue.Sum(x => x.Amount), PageName = "Registration Payments", Link = payments, Tone = "blue" },
                new() { Key = "number", Title = "Enter the BRTA number", Note = "Submitted To BRTA : mark Registration Completed", Count = submitted.Count, PageName = "Registration Profiles", Link = $"{Base}/registration-profiles", Tone = "teal" },
                new() { Key = "slip", Title = "Hand over the slip", Note = "Registration Completed : the Delivery", Count = completed.Count, PageName = "Registration Profiles", Link = $"{Base}/registration-profiles", Tone = "green" },
                new() { Key = "commission", Title = "Pay Registration Commission", Note = "Completed / Delivered, commission unpaid", Count = commissionDue.Count, Amount = commissionDue.Sum(x => x.Amount), PageName = "Registration Payments", Link = payments, Tone = "green" },
                new() { Key = "dues", Title = "Collect registration dues", Note = "Partially collected on the sale", Count = partial.Count, Amount = dues, PageName = "Registration Fees", Link = $"{Base}/registration-fees/list", Tone = "amber" },
                new() { Key = "locked", Title = "Locked : sale due unpaid", Note = "Credit sale, the customer still owes", Count = locked.Count, PageName = "Customer Files", Link = "/registration-management/customer-file/customer-files", Tone = "amber" },
                new() { Key = "cancelled", Title = "Settle cancelled balance", Note = "Refund or forfeit", Count = cancelled.Count, Amount = cancelledBalance, PageName = "Registration Fees", Link = $"{Base}/registration-fees/list?tab=Cancellation", Tone = "red" },
                new() { Key = "print", Title = "Print the document set", Note = "Complete, never printed (standard set)", Count = printReady, PageName = "Document Printing", Link = $"{Base}/document-printing/list", Tone = "purple" },
                new() { Key = "form17", Title = "Form-17 data missing", Note = "Dealer registrations : customer details or CKD No", Count = form17Gaps, PageName = "Documents Portal", Link = "/registration-management/registration-setup/documents-portal/list", Tone = "purple" }
            };

        //-------------------------------------------------------
        // Money
        //-------------------------------------------------------

        List<RegistrationProfiles> holding =
            profiles.Where(x => x.Status == RegistrationStages.Pending
                                || x.Status == RegistrationStages.Processing
                                || x.Status == RegistrationStages.SubmittedToBrta
                                || x.Status == RegistrationStages.Cancelled)
                .ToList();

        decimal HeldOf(RegistrationProfiles x) =>
            Math.Max(0m, hold[x.RegistrationProfileId].Held - PaidOut(x.RegistrationProfileId));

        HashSet<long> done =
            profiles.Where(x => x.Status == RegistrationStages.RegistrationCompleted || x.Status == RegistrationStages.Delivered)
                .Select(x => x.RegistrationProfileId)
                .ToHashSet();

        decimal surplus =
            (await _context.Set<RegistrationCompletions>()
                .AsNoTracking()
                .Where(x => x.RegistrationDate >= from && x.RegistrationDate <= to)
                .Select(x => new { x.RegistrationProfileId, x.SurplusAmount })
                .ToListAsync())
            .Where(x => done.Contains(x.RegistrationProfileId))
            .Sum(x => x.SurplusAmount);

        result.Money =
            new RegistrationDashboardMoneyDto
            {
                Held = holding.Sum(x => HeldOf(x)),
                HeldChassis = holding.Count(x => HeldOf(x) > 0m),
                FeesDue = feesDue.Sum(x => x.Amount),
                TipsDue = tipsDue.Sum(x => x.Amount),
                CommissionDue = commissionDue.Sum(x => x.Amount),
                DuesToCollect = dues,
                CancelledBalance = cancelledBalance,
                Surplus = surplus,
                Forfeited =
                    entries.Where(e => e.EntryType == RegistrationFeeTypes.Forfeiture && e.EntryDate >= from && e.EntryDate <= to && InBranch(e.BranchId))
                        .Sum(e => e.Amount)
            };

        //-------------------------------------------------------
        // Overdue chassis : the longest past their Expected Days
        //-------------------------------------------------------

        string StageName(RegistrationProfiles x) =>
            x.Status == RegistrationStages.Pending
                ? (hold[x.RegistrationProfileId].IsHeld
                    ? (hold[x.RegistrationProfileId].State == RegistrationHoldStates.Locked ? "Collecting (locked)" : "Collecting (partial)")
                    : "Ready for BRTA")
            : x.Status == RegistrationStages.SubmittedToBrta ? "Submitted To BRTA"
            : x.Status == RegistrationStages.RegistrationCompleted ? "Completed"
            : x.Status;

        string NextOf(RegistrationProfiles x) =>
            x.Status == RegistrationStages.Pending
                ? (hold[x.RegistrationProfileId].IsHeld
                    ? (hold[x.RegistrationProfileId].State == RegistrationHoldStates.Locked ? "Collect the sale due" : "Collect the registration due")
                    : "Pay BRTA fees")
            : x.Status == RegistrationStages.Processing ? "Pay BRTA tips"
            : x.Status == RegistrationStages.SubmittedToBrta ? "Registration Completed"
            : "Hand over the slip";

        string LinkOf(RegistrationProfiles x) =>
            x.Status == RegistrationStages.Pending && hold[x.RegistrationProfileId].IsHeld
                ? $"{Base}/registration-fees/list"
            : x.Status == RegistrationStages.Pending || x.Status == RegistrationStages.Processing
                ? payments
            : $"{Base}/registration-profiles/view/{x.PublicId}";

        result.Late =
            profiles
                .Where(x => x.Status == RegistrationStages.Pending
                            || x.Status == RegistrationStages.Processing
                            || x.Status == RegistrationStages.SubmittedToBrta
                            || x.Status == RegistrationStages.RegistrationCompleted)
                .Where(Late)
                .OrderByDescending(x => DaysIn(x) - (Limit(x) ?? 0))
                .Take(10)
                .Select(
                    x => new RegistrationDashboardLateDto
                    {
                        ProfilePublicId = x.PublicId,
                        ProfileNo = x.ProfileNo,
                        ChassisNo = x.ChassisNo,
                        CustomerName = x.CustomerName,
                        StageName = StageName(x),
                        Days = DaysIn(x),
                        Expected = Limit(x) ?? 0,
                        NextStep = NextOf(x),
                        Link = LinkOf(x)
                    })
                .ToList();

        //-------------------------------------------------------
        // The last 6 months : sold (Customer Files of a sale) vs
        // registered by the dealer (live profiles)
        //-------------------------------------------------------

        DateOnly first = new DateOnly(today.Year, today.Month, 1).AddMonths(-5);

        for (int i = 0; i < 6; i++)
        {
            DateOnly start = first.AddMonths(i);
            DateOnly end = start.AddMonths(1).AddDays(-1);

            int sold =
                files.Count(x => x.Status != "Cancelled"
                                 && x.SalesInvoiceId != null
                                 && (x.SalesInvoiceDate ?? x.FileDate) >= start
                                 && (x.SalesInvoiceDate ?? x.FileDate) <= end);

            int dealer =
                profiles.Count(x => x.Status != RegistrationStages.Cancelled && x.ProfileDate >= start && x.ProfileDate <= end);

            result.Months.Add(
                new RegistrationDashboardMonthDto
                {
                    Label = start.ToString("MMM yyyy", CultureInfo.InvariantCulture),
                    Sold = Math.Max(sold, dealer),
                    ByDealer = dealer,
                    ByCustomer = Math.Max(0, sold - dealer)
                });
        }

        //-------------------------------------------------------
        // The period's registrations by type
        //-------------------------------------------------------

        result.Types =
            profiles
                .Where(x => x.Status != RegistrationStages.Cancelled && x.ProfileDate >= from && x.ProfileDate <= to)
                .GroupBy(x => string.IsNullOrWhiteSpace(x.RegistrationTypeName) ? "(no type)" : x.RegistrationTypeName)
                .Select(g => new RegistrationDashboardTypeDto { Name = g.Key, Count = g.Count() })
                .OrderByDescending(x => x.Count)
                .ThenBy(x => x.Name)
                .ToList();

        //-------------------------------------------------------
        // After-Sales (2026-11-26) : Tax Token Renewals and
        // Ownership Transfers
        //-------------------------------------------------------

        result.AfterSales = await AfterSalesAsync(branchId, today, from, to);

        return result;
    }


    // Tax Token Renewals and Ownership Transfers, by the rules of
    // their pages. The tables come with TaxTokenRenewals_Engine.sql
    // and OwnershipTransfers_Engine.sql : before they are run, the
    // section says so (Ready false).
    private async Task<RegistrationDashboardAfterSalesDto> AfterSalesAsync(long branchId, DateOnly today, DateOnly from, DateOnly to)
    {
        RegistrationDashboardAfterSalesDto after = new();

        bool InBranch(long id) => branchId <= 0 || id == branchId;

        bool InPeriod(DateOnly? date) => date != null && date >= from && date <= to;

        try
        {
            var setting =
                await _context.Set<SystemConfigEntity>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.ConfigurationName == "Tax Token : Due Soon Days")
                    .Select(x => new { x.IsEnabled, x.Value })
                    .FirstOrDefaultAsync();

            int dueSoonDays =
                setting != null
                && setting.IsEnabled
                && int.TryParse((setting.Value ?? string.Empty).Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out int days)
                && days > 0
                    ? days
                    : 30;

            List<TaxTokenBikes> bikes =
                (await _context.Set<TaxTokenBikes>().AsNoTracking().Where(x => !x.IsDeleted).ToListAsync())
                    .Where(x => InBranch(x.BranchId))
                    .ToList();

            List<TaxTokenRenewals> renewals =
                (await _context.Set<TaxTokenRenewals>().AsNoTracking().ToListAsync())
                    .Where(x => InBranch(x.BranchId))
                    .ToList();

            List<OwnershipTransfers> transfers =
                (await _context.Set<OwnershipTransfers>().AsNoTracking().ToListAsync())
                    .Where(x => InBranch(x.BranchId))
                    .ToList();

            bool RenewalOpen(string s) => s == "Collected" || s == "PaidToBrta" || s == "Renewed";

            bool TransferOpen(string s) => s == "Collected" || s == "PaidToBrta" || s == "Completed";

            HashSet<long> inProcess =
                renewals.Where(x => RenewalOpen(x.Status)).Select(x => x.TaxTokenBikeId).ToHashSet();

            int Left(TaxTokenBikes b) => b.TokenExpiry.DayNumber - today.DayNumber;

            after.Ready = true;
            after.DueSoonDays = dueSoonDays;
            after.Overdue = bikes.Count(b => !inProcess.Contains(b.TaxTokenBikeId) && Left(b) < 0);
            after.DueSoon = bikes.Count(b => !inProcess.Contains(b.TaxTokenBikeId) && Left(b) >= 0 && Left(b) <= dueSoonDays);
            after.RenewalsOpen = renewals.Count(x => RenewalOpen(x.Status));
            after.TransfersOpen = transfers.Count(x => TransferOpen(x.Status));

            after.Held =
                renewals.Where(x => x.Status == "Collected").Sum(x => x.Amount)
                + renewals.Where(x => x.Status == "PaidToBrta").Sum(x => x.Amount - x.BrtaFee - x.LateFine)
                + transfers.Where(x => x.Status == "Collected").Sum(x => x.Amount)
                + transfers.Where(x => x.Status == "PaidToBrta").Sum(x => x.Amount - x.BrtaFee);

            List<TaxTokenRenewals> renewed =
                renewals.Where(x => (x.Status == "Renewed" || x.Status == "HandedOver") && InPeriod(x.RenewedDate)).ToList();

            List<OwnershipTransfers> moved =
                transfers.Where(x => (x.Status == "Completed" || x.Status == "HandedOver") && InPeriod(x.CompletedDate)).ToList();

            after.Renewed = renewed.Count;
            after.Transferred = moved.Count;
            after.Earned = renewed.Sum(x => x.ServiceCharge) + moved.Sum(x => x.ServiceCharge);
        }
        catch (Exception)
        {
            // (the After-Sales tables are not there yet)
            after = new RegistrationDashboardAfterSalesDto { Ready = false };
        }

        return after;
    }
}
