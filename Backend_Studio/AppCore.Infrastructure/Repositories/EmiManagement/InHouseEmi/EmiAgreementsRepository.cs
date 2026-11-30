//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.EmiManagement.EmiSetup;
using AppCore.Application.EmiManagement.InHouseEmi;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.EmiManagement.EmiSetup;
using AppCore.Domain.Entities.EmiManagement.InHouseEmi;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Infrastructure.Persistence;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi;

//===============================================================
// EMI Agreement Writer (2026-11-24) : called by the Sales Invoice
// (SalesInvoiceRepositoryBase), inside its transaction.
//
//   Post    an invoice with payment term EMI and EMI type InHouse
//           gets its agreement and instalments : the balance left
//           on the invoice (its due) is financed on the EMI Plan
//   Cancel  the agreement is cancelled; refused once anything was
//           collected on it
//
// The schedule (2 decimals; the last instalment takes the
// rounding) :
//   Flat      interest = financed x rate % x months / 12, spread
//             evenly; principal = financed / months
//   Reducing  interest of a month = what is unpaid x rate % / 12
//   None      principal = financed / months
// First due date : one month after the invoice date, then the same
// day every month.
//===============================================================

public static class EmiAgreementWriter
{
    public const string TypeInHouse = "InHouse";

    public const string StatusActive = "Active";
    public const string StatusClosed = "Closed";
    public const string StatusCancelled = "Cancelled";

    public const string InstalmentDue = "Due";
    public const string InstalmentPartlyPaid = "Partly Paid";
    public const string InstalmentPaid = "Paid";
    public const string InstalmentCancelled = "Cancelled";

    // Replaced by new instalments (Reschedule)
    public const string InstalmentRescheduled = "Rescheduled";

    public const string HistoryModule = "EMI Management";
    public const string HistoryEntity = "EmiAgreements";

    private static decimal Round2(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    public static bool IsInHouse(SalesInvoiceHeader invoice) =>
        string.Equals(invoice.PaymentTerm, "EMI", StringComparison.OrdinalIgnoreCase)
        && string.Equals(invoice.EmiType, TypeInHouse, StringComparison.OrdinalIgnoreCase);

    // The late penalty of one instalment as of a date (step 4) :
    // nothing up to the grace days; then
    //   Fixed    the amount, once for the instalment
    //   Percent  % of what is unpaid of the instalment, for every
    //            started 30 days after the due date
    // Whole taka only : rounded UP to the next taka.
    // What was already paid as penalty is taken off by the caller.
    public static decimal Penalty
    (
        string type,
        decimal value,
        int graceDays,
        DateOnly dueDate,
        DateOnly asOf,
        decimal unpaid
    )
    {
        int days = asOf.DayNumber - dueDate.DayNumber;

        if (days <= Math.Max(0, graceDays) || unpaid <= 0 || value <= 0)
        {
            return 0;
        }

        if (type == "Fixed")
        {
            return EmiPlanMath.Taka(value);
        }

        // Fixed, Recurring (owner 2026-11-29) : the Tk for every
        // month late. Every 30 days is a month; of the running
        // month the grace days are free, a day more counts it as a
        // whole month (10 grace days : day 11 = 1, day 40 = 1, day
        // 41 = 2).
        if (type == "FixedMonth")
        {
            int months =
                days / 30 + (days % 30 > Math.Max(0, graceDays) ? 1 : 0);

            return EmiPlanMath.Taka(value) * months;
        }

        if (type == "Percent")
        {
            return EmiPlanMath.Taka(unpaid * value / 100m * (int)Math.Ceiling(days / 30m));
        }

        return 0;
    }

    // The schedule of a financed amount on a plan's rules.
    // Whole taka only : the instalment is rounded UP to the next
    // taka; the last instalment is what is left, a little lower
    // (EmiPlanMath.Rows).
    public static List<EmiAgreementInstalments> Schedule
    (
        string method,
        decimal yearlyRate,
        decimal financed,
        int months,
        DateOnly firstDueDate,
        decimal lumpBase = 0,
        decimal lumpInterest = 0,
        string? lumpBasis = null
    )
    {
        List<EmiAgreementInstalments> rows = new();

        if (financed <= 0 || months <= 0)
        {
            return rows;
        }

        int no = 0;

        foreach ((decimal principal, decimal interest) in EmiPlanMath.Rows(method, yearlyRate, financed, months, lumpBase, lumpInterest, lumpBasis))
        {
            no++;

            rows.Add(
                new EmiAgreementInstalments
                {
                    InstalmentNo = no,
                    DueDate = firstDueDate.AddMonths(no - 1),
                    Principal = principal,
                    Interest = interest,
                    Amount = principal + interest,
                    Status = InstalmentDue
                });
        }

        return rows;
    }

    private static void AddHistory(AppDbContext context, long id, string type, string title, string description, long userId)
    {
        context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = HistoryEntity,
                EntityId = id,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = description.Length > 1000 ? description.Substring(0, 1000) : description,
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }

    //===========================================================
    // The invoice follows the agreement. Owner 2026-11-27 (it
    // replaces the rule of 2026-11-26) : only the PRINCIPAL
    // collected on the installments counts as paid on the Sales
    // Invoice - the interest and the late penalty are income, they
    // do not pay off the bike. Due = financed - principal paid,
    // never below 0; Paid goes up by what Due went down. So the
    // invoice's Outstanding is what is still owed on the bike, the
    // same figure a take-back starts from. Worked out again from
    // the agreement every time, so a cancelled collection puts the
    // due back.
    //===========================================================

    public static async Task SyncInvoiceAsync
    (
        AppDbContext context,
        EmiAgreements agreement,
        long userId,
        DateTime now
    )
    {
        SalesInvoiceHeader? invoice =
            await context.Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb>()
                .FirstOrDefaultAsync(x => x.PageType == agreement.InvoicePageType && x.SalesInvoiceId == agreement.InvoiceId);

        invoice ??=
            await context.Set<AppCore.Domain.Entities.SalesOperations.SparePartsLubricantSales.SalesInvoicesSp>()
                .FirstOrDefaultAsync(x => x.PageType == agreement.InvoicePageType && x.SalesInvoiceId == agreement.InvoiceId);

        invoice ??=
            await context.Set<AppCore.Domain.Entities.SalesOperations.AccessoriesSales.SalesInvoicesAc>()
                .FirstOrDefaultAsync(x => x.PageType == agreement.InvoicePageType && x.SalesInvoiceId == agreement.InvoiceId);

        if (invoice == null)
        {
            return;
        }

        decimal due =
            Math.Max(0m, Round2(agreement.FinancedAmount - agreement.PrincipalPaid));

        if (due == invoice.DueAmount)
        {
            return;
        }

        invoice.PaidAmount = Math.Max(0m, invoice.PaidAmount + (invoice.DueAmount - due));
        invoice.DueAmount = due;
        invoice.ModifiedBy = userId;
        invoice.ModifiedDate = now;
    }

    //===========================================================
    // The agreement paper before the sale (owner 2026-11-26)
    //
    // EMI Configuration "Agreement Paper : Signed Before Approval"
    // ON : an In-House EMI invoice gets its agreement when it is
    // SAVED, as a Draft agreement (not collectable). The salesman
    // fills its paper, prints it, gets the signatures and the
    // checks and presses "Signed and received". Only then the
    // invoice is approved / posted, and the agreement turns
    // Active. OFF : as before, the agreement is made on posting.
    //===========================================================

    public const string StatusDraft = "Draft";

    // EMI Setup > EMI Configuration (EmiAgreementSigned_Engine.sql)
    public const string SwitchPaperBeforeApproval = "CFG-EMI-0021";
    public const string SwitchSignedNeedsPrint = "CFG-EMI-0022";
    public const string SwitchSignedNeedsCheck = "CFG-EMI-0023";
    public const string SwitchSignedNeedsGuarantor = "CFG-EMI-0024";

    // A switch of EMI Configuration ("missing" : it does not exist)
    public static async Task<bool> SwitchOnAsync(AppDbContext context, string code, bool missing)
    {
        bool? on =
            await context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations>().AsNoTracking()
                .Where(x => x.ConfigurationCode == code && !x.IsDeleted)
                .Select(x => (bool?)x.IsEnabled)
                .FirstOrDefaultAsync();

        return on ?? missing;
    }

    // The plan, the financed amount and the schedule of an invoice
    private static async Task<(EmiPlans Plan, decimal Financed, List<EmiAgreementInstalments> Schedule)> TermsAsync
    (
        AppDbContext context,
        SalesInvoiceHeader invoice
    )
    {
        string planCode = (invoice.EmiPlanCode ?? string.Empty).Trim();

        EmiPlans plan =
            await context.Set<EmiPlans>().AsNoTracking()
                .FirstOrDefaultAsync(x => !x.IsDeleted && x.Code == planCode)
            ?? throw new InvalidOperationException($"In-House EMI : the EMI plan '{planCode}' was not found (EMI Setup > EMI Plans).");

        decimal financed = Round2(invoice.DueAmount);

        if (financed <= 0 || invoice.EmiMonths <= 0)
        {
            throw new InvalidOperationException("In-House EMI : nothing is left to finance on the invoice (the balance after the down payment is the financed amount).");
        }

        DateOnly firstDue = invoice.InvoiceDate.AddMonths(1);

        List<EmiAgreementInstalments> schedule =
            Schedule(plan.InterestMethod, plan.InterestRate, financed, invoice.EmiMonths, firstDue, plan.LumpBaseAmount, plan.LumpInterestAmount, plan.LumpBasis);

        return (plan, financed, schedule);
    }

    // EAG-000001 (cancelled ones count, never reused)
    private static async Task<string> NextNoAsync(AppDbContext context)
    {
        int highest = 0;

        foreach (string no in await context.Set<EmiAgreements>().AsNoTracking().Select(x => x.AgreementNo).ToListAsync())
        {
            if (no.StartsWith("EAG-", StringComparison.OrdinalIgnoreCase)
                && int.TryParse(no.Substring(4), out int number)
                && number > highest)
            {
                highest = number;
            }
        }

        return $"EAG-{highest + 1:D6}";
    }

    // What the invoice and the plan say, on the agreement
    private static void Fill
    (
        EmiAgreements agreement,
        SalesInvoiceHeader invoice,
        EmiPlans plan,
        decimal financed,
        List<EmiAgreementInstalments> schedule
    )
    {
        agreement.AgreementDate = invoice.InvoiceDate;
        agreement.BranchId = invoice.BranchId;
        agreement.BranchName = invoice.BranchName ?? string.Empty;
        agreement.InvoicePageType = invoice.PageType;
        agreement.InvoiceId = invoice.SalesInvoiceId;
        agreement.InvoiceNo = invoice.InvoiceNo;
        agreement.CustomerId = invoice.CustomerId;
        agreement.CustomerCode = invoice.CustomerCode ?? string.Empty;
        agreement.CustomerName = invoice.CustomerName ?? string.Empty;
        agreement.CustomerPhone = invoice.CustomerPhone ?? string.Empty;
        agreement.ReceivableLedgerCode = invoice.ReceivableLedgerCode ?? string.Empty;
        agreement.EmiPlanId = plan.EmiPlanId;
        agreement.PlanCode = plan.Code;
        agreement.PlanName = plan.Name;
        agreement.InterestMethod = plan.InterestMethod;
        agreement.InterestRate = plan.InterestRate;
        agreement.LumpBaseAmount = plan.LumpBaseAmount;
        agreement.LumpInterestAmount = plan.LumpInterestAmount;
        agreement.LumpBasis = EmiPlanMath.Basis(plan.LumpBasis);
        agreement.PenaltyType = plan.PenaltyType;
        agreement.PenaltyValue = plan.PenaltyValue;
        agreement.GraceDays = plan.GraceDays;
        agreement.RebatePercent = plan.RebatePercent;
        agreement.InvoiceTotal = invoice.InvoiceTotal;
        agreement.DownPayment = Round2(invoice.InvoiceTotal - financed);
        agreement.FinancedAmount = financed;
        agreement.Months = invoice.EmiMonths;
        agreement.InstalmentAmount = schedule[0].Amount;
        agreement.InterestTotal = schedule.Sum(x => x.Interest);
        agreement.FirstDueDate = schedule[0].DueDate;
        agreement.LastDueDate = schedule[^1].DueDate;
    }

    // What the printed paper says of the agreement : a change of
    // any of these makes a signed paper wrong
    private static string Stamp(EmiAgreements a)
    {
        static string N(decimal value) => value.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture);

        return string.Join(
            "|",
            a.AgreementDate.ToString("yyyy-MM-dd"), a.BranchId, a.InvoiceNo, a.CustomerId, a.CustomerName,
            a.PlanCode, a.InterestMethod, N(a.InterestRate), N(a.LumpBaseAmount), N(a.LumpInterestAmount), a.LumpBasis,
            a.PenaltyType, N(a.PenaltyValue), a.GraceDays, N(a.RebatePercent),
            N(a.InvoiceTotal), N(a.FinancedAmount), a.Months, N(a.InstalmentAmount), N(a.InterestTotal),
            a.FirstDueDate.ToString("yyyy-MM-dd"), a.LastDueDate.ToString("yyyy-MM-dd"));
    }

    private static string HoldText(EmiAgreements agreement) =>
        $"Saved as a draft : In-House EMI. Complete the agreement paper of {agreement.AgreementNo} (EMI Management > In-House EMI > EMI Agreements > Agreement), print it, get it signed and press \"Signed and received\". Then the invoice can be approved and posted.";

    // A draft agreement is no longer wanted (the draft invoice is
    // deleted, or is no longer In-House EMI). A paper that was
    // printed stays as a cancelled agreement, so its number is
    // never used again; otherwise the draft is removed.
    private static async Task RemoveDraftAsync
    (
        AppDbContext context,
        EmiAgreements draft,
        string reason,
        long userId,
        DateTime now
    )
    {
        List<EmiAgreementInstalments> rows =
            await context.Set<EmiAgreementInstalments>()
                .Where(x => x.EmiAgreementId == draft.EmiAgreementId)
                .ToListAsync();

        EmiAgreementPapers? paper =
            await context.Set<EmiAgreementPapers>()
                .FirstOrDefaultAsync(x => x.EmiAgreementId == draft.EmiAgreementId);

        if (paper != null && paper.PrintCount > 0)
        {
            draft.Status = StatusCancelled;
            draft.CancelReason = reason.Length > 500 ? reason.Substring(0, 500) : reason;
            draft.CancelledBy = userId;
            draft.CancelledDate = now;

            paper.IsSigned = false;
            paper.SignedBy = null;
            paper.SignedDate = null;

            foreach (EmiAgreementInstalments row in rows)
            {
                row.Status = InstalmentCancelled;
            }

            AddHistory(
                context, draft.EmiAgreementId, "Cancel", "EMI Agreement Cancelled",
                $"{draft.AgreementNo} : {reason}",
                userId);
        }
        else
        {
            context.Set<EmiAgreementCheques>().RemoveRange(
                await context.Set<EmiAgreementCheques>()
                    .Where(x => x.EmiAgreementId == draft.EmiAgreementId)
                    .ToListAsync());

            if (paper != null)
            {
                context.Set<EmiAgreementPapers>().Remove(paper);
            }

            context.Set<EmiAgreementInstalments>().RemoveRange(rows);

            context.ActivityHistories.RemoveRange(
                await context.ActivityHistories
                    .Where(x => x.EntityName == HistoryEntity && x.EntityId == draft.EmiAgreementId)
                    .ToListAsync());

            context.Set<EmiAgreements>().Remove(draft);
        }

        await context.SaveChangesAsync();
    }

    // The draft invoice is saved : its draft agreement is made, or
    // made again when the figures changed (a signed paper is then
    // no longer signed). Returns what the user is told when the
    // invoice must wait for the paper; null when it need not wait.
    public static async Task<string?> SyncDraftForInvoiceAsync
    (
        AppDbContext context,
        SalesInvoiceHeader invoice,
        long userId,
        DateTime now
    )
    {
        bool control = await SwitchOnAsync(context, SwitchPaperBeforeApproval, false);

        DbSet<EmiAgreements> agreements = context.Set<EmiAgreements>();

        EmiAgreements? draft =
            await agreements.FirstOrDefaultAsync(x =>
                x.InvoicePageType == invoice.PageType
                && x.InvoiceId == invoice.SalesInvoiceId
                && x.Status == StatusDraft);

        if (!control || !IsInHouse(invoice))
        {
            if (draft != null)
            {
                await RemoveDraftAsync(
                    context, draft,
                    control ? $"Invoice {invoice.InvoiceNo} is no longer an In-House EMI sale." : "The agreement paper is no longer needed before approval.",
                    userId, now);
            }

            return null;
        }

        (EmiPlans plan, decimal financed, List<EmiAgreementInstalments> schedule) =
            await TermsAsync(context, invoice);

        if (draft == null)
        {
            draft =
                new EmiAgreements
                {
                    AgreementNo = await NextNoAsync(context),
                    Status = StatusDraft,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            Fill(draft, invoice, plan, financed, schedule);

            agreements.Add(draft);

            await context.SaveChangesAsync();

            foreach (EmiAgreementInstalments row in schedule)
            {
                row.EmiAgreementId = draft.EmiAgreementId;
            }

            context.Set<EmiAgreementInstalments>().AddRange(schedule);

            AddHistory(
                context, draft.EmiAgreementId, "Create", "EMI Agreement Drafted",
                $"{draft.AgreementNo} : {draft.CustomerName}, draft invoice {draft.InvoiceNo}. Tk {financed:#,0.00} financed on {plan.Code} {plan.Name}, {draft.Months} installments of Tk {draft.InstalmentAmount:#,0.00} from {draft.FirstDueDate:dd-MMM-yyyy}. Waiting for the signed agreement paper.",
                userId);

            await context.SaveChangesAsync();

            return HoldText(draft);
        }

        EmiAgreementPapers? paper =
            await context.Set<EmiAgreementPapers>()
                .FirstOrDefaultAsync(x => x.EmiAgreementId == draft.EmiAgreementId);

        string before = Stamp(draft);

        Fill(draft, invoice, plan, financed, schedule);

        if (Stamp(draft) != before)
        {
            context.Set<EmiAgreementInstalments>().RemoveRange(
                await context.Set<EmiAgreementInstalments>()
                    .Where(x => x.EmiAgreementId == draft.EmiAgreementId)
                    .ToListAsync());

            foreach (EmiAgreementInstalments row in schedule)
            {
                row.EmiAgreementId = draft.EmiAgreementId;
            }

            context.Set<EmiAgreementInstalments>().AddRange(schedule);

            bool wasSigned = paper?.IsSigned == true;

            if (paper != null && wasSigned)
            {
                paper.IsSigned = false;
                paper.SignedBy = null;
                paper.SignedDate = null;
            }

            draft.ModifiedBy = userId;
            draft.ModifiedDate = now;

            AddHistory(
                context, draft.EmiAgreementId, "Update", "EMI Agreement Drafted Again",
                $"{draft.AgreementNo} : draft invoice {draft.InvoiceNo} was changed. Tk {financed:#,0.00} financed, {draft.Months} installments of Tk {draft.InstalmentAmount:#,0.00} from {draft.FirstDueDate:dd-MMM-yyyy}."
                + (wasSigned ? " The paper is no longer signed : print it and get it signed again." : string.Empty),
                userId);
        }

        await context.SaveChangesAsync();

        return paper?.IsSigned == true ? null : HoldText(draft);
    }

    // The draft invoice is deleted
    public static async Task RemoveDraftForInvoiceAsync
    (
        AppDbContext context,
        SalesInvoiceHeader invoice,
        long userId,
        DateTime now
    )
    {
        EmiAgreements? draft =
            await context.Set<EmiAgreements>().FirstOrDefaultAsync(x =>
                x.InvoicePageType == invoice.PageType
                && x.InvoiceId == invoice.SalesInvoiceId
                && x.Status == StatusDraft);

        if (draft != null)
        {
            await RemoveDraftAsync(context, draft, $"Draft invoice {invoice.InvoiceNo} was deleted.", userId, now);
        }
    }

    // Approve / Post : the paper of the invoice's agreement must be
    // "Signed and received" (only while the switch is ON)
    public static async Task RequireSignedAsync
    (
        AppDbContext context,
        SalesInvoiceHeader invoice
    )
    {
        if (!IsInHouse(invoice)
            || !await SwitchOnAsync(context, SwitchPaperBeforeApproval, false))
        {
            return;
        }

        var agreement =
            await context.Set<EmiAgreements>().AsNoTracking()
                .Where(x =>
                    x.InvoicePageType == invoice.PageType
                    && x.InvoiceId == invoice.SalesInvoiceId
                    && x.Status != StatusCancelled)
                .Select(x => new { x.EmiAgreementId, x.AgreementNo, x.Status })
                .FirstOrDefaultAsync();

        if (agreement == null)
        {
            throw new InvalidOperationException(
                $"In-House EMI : invoice {invoice.InvoiceNo} has no EMI agreement yet. Open the invoice and save it once; then complete its agreement paper (EMI Agreements > Agreement) and mark it Signed and received.");
        }

        // (posted already : nothing to wait for)
        if (agreement.Status != StatusDraft)
        {
            return;
        }

        bool signed =
            await context.Set<EmiAgreementPapers>().AsNoTracking()
                .AnyAsync(x => x.EmiAgreementId == agreement.EmiAgreementId && x.IsSigned);

        if (!signed)
        {
            throw new InvalidOperationException(
                $"Complete the agreement paper first : {agreement.AgreementNo} of invoice {invoice.InvoiceNo} is not marked \"Signed and received\" (EMI Management > In-House EMI > EMI Agreements > Agreement).");
        }
    }

    //===========================================================
    // The invoice is posted
    //===========================================================

    public static async Task CreateForInvoiceAsync
    (
        AppDbContext context,
        SalesInvoiceHeader invoice,
        long userId,
        DateTime now
    )
    {
        if (!IsInHouse(invoice))
        {
            return;
        }

        DbSet<EmiAgreements> agreements = context.Set<EmiAgreements>();

        bool control = await SwitchOnAsync(context, SwitchPaperBeforeApproval, false);

        EmiAgreements? existing =
            await agreements.FirstOrDefaultAsync(x =>
                x.InvoicePageType == invoice.PageType
                && x.InvoiceId == invoice.SalesInvoiceId
                && x.Status != StatusCancelled);

        if (existing != null)
        {
            // (posted twice : the agreement is there already)
            if (existing.Status != StatusDraft)
            {
                return;
            }

            // the draft agreement of the invoice : running from now
            if (control)
            {
                await RequireSignedAsync(context, invoice);
            }

            existing.Status = StatusActive;
            existing.ModifiedBy = userId;
            existing.ModifiedDate = now;

            AddHistory(
                context, existing.EmiAgreementId, "Activate", "EMI Agreement Active",
                $"{existing.AgreementNo} : invoice {existing.InvoiceNo} is posted. Tk {existing.FinancedAmount:#,0.00} financed, {existing.Months} installments of Tk {existing.InstalmentAmount:#,0.00} from {existing.FirstDueDate:dd-MMM-yyyy}.",
                userId);

            await context.SaveChangesAsync();

            return;
        }

        if (control)
        {
            throw new InvalidOperationException(
                $"In-House EMI : invoice {invoice.InvoiceNo} has no EMI agreement yet. Return it to draft, open it and save it once; then complete its agreement paper (EMI Agreements > Agreement) and mark it Signed and received.");
        }

        (EmiPlans plan, decimal financed, List<EmiAgreementInstalments> schedule) =
            await TermsAsync(context, invoice);

        EmiAgreements agreement =
            new()
            {
                AgreementNo = await NextNoAsync(context),
                Status = StatusActive,
                CreatedBy = userId,
                CreatedDate = now
            };

        Fill(agreement, invoice, plan, financed, schedule);

        agreements.Add(agreement);

        await context.SaveChangesAsync();

        foreach (EmiAgreementInstalments row in schedule)
        {
            row.EmiAgreementId = agreement.EmiAgreementId;
        }

        context.Set<EmiAgreementInstalments>().AddRange(schedule);

        AddHistory(
            context, agreement.EmiAgreementId, "Create", "EMI Agreement Created",
            $"{agreement.AgreementNo} : {agreement.CustomerName}, invoice {agreement.InvoiceNo}. Tk {financed:#,0.00} financed on {plan.Code} {plan.Name}, {agreement.Months} installments of Tk {agreement.InstalmentAmount:#,0.00} from {agreement.FirstDueDate:dd-MMM-yyyy} (interest Tk {agreement.InterestTotal:#,0.00}).",
            userId);

        await context.SaveChangesAsync();
    }

    //===========================================================
    // The sale is returned (owner 2026-11-26) : the running
    // agreement of the invoice is cancelled by the posted Sales
    // Return. What was collected stays (the interest paid is
    // earned : it is not given back); the instalments not paid
    // are cancelled, the interest not yet due is dropped. The
    // checks still in hand stay "In hand" until they are given
    // back (the paper stays open for that).
    // Only a full return : every item of the invoice comes back.
    //===========================================================

    // What is past its due date and not paid on the running
    // agreement of an invoice, as of a day (owner 2026-11-27 : a
    // bike taken back - the customer owes these on top of the
    // principal) : the interest of the overdue instalments and their
    // late penalty. The interest of the instalments not due yet is
    // not in it (it is dropped with the agreement).
    public static async Task<(decimal Interest, decimal Penalty)> OverdueChargesAsync
    (
        AppDbContext context,
        string invoicePageType,
        long invoiceId,
        DateOnly asOf
    )
    {
        EmiAgreements? agreement =
            await context.Set<EmiAgreements>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x =>
                    x.InvoicePageType == invoicePageType
                    && x.InvoiceId == invoiceId
                    && x.Status == StatusActive);

        if (agreement == null)
        {
            return (0m, 0m);
        }

        List<EmiAgreementInstalments> rows =
            await context.Set<EmiAgreementInstalments>()
                .AsNoTracking()
                .Where(x => x.EmiAgreementId == agreement.EmiAgreementId)
                .ToListAsync();

        decimal interest = 0m;

        decimal penalty = 0m;

        foreach (EmiAgreementInstalments row in rows)
        {
            if (row.Status == InstalmentPaid
                || row.Status == InstalmentCancelled
                || row.Status == InstalmentRescheduled
                || row.DueDate >= asOf)
            {
                continue;
            }

            decimal balance = Math.Max(0m, row.Amount - row.PrincipalPaid - row.InterestPaid);

            if (balance <= 0m)
            {
                continue;
            }

            interest += Math.Max(0m, row.Interest - row.InterestPaid);

            penalty +=
                Math.Max(
                    0m,
                    Penalty(agreement.PenaltyType, agreement.PenaltyValue, agreement.GraceDays, row.DueDate, asOf, balance)
                    - row.PenaltyPaid);
        }

        return (interest, penalty);
    }

    public static async Task ReturnForInvoiceAsync
    (
        AppDbContext context,
        SalesInvoiceHeader invoice,
        bool fullReturn,
        string returnNo,
        long userId,
        DateTime now
    )
    {
        if (!IsInHouse(invoice))
        {
            return;
        }

        EmiAgreements? agreement =
            await context.Set<EmiAgreements>()
                .FirstOrDefaultAsync(x =>
                    x.InvoicePageType == invoice.PageType
                    && x.InvoiceId == invoice.SalesInvoiceId
                    && x.Status != StatusCancelled);

        if (agreement == null)
        {
            return;
        }

        // (fully paid : nothing is running, the return is a plain one)
        if (agreement.Status != StatusActive)
        {
            AddHistory(
                context, agreement.EmiAgreementId, "Update", "Sale Returned",
                $"{agreement.AgreementNo} : sales return {returnNo} of invoice {agreement.InvoiceNo}. The agreement was {agreement.Status} already.",
                userId);

            await context.SaveChangesAsync();

            return;
        }

        if (!fullReturn)
        {
            throw new InvalidOperationException(
                $"In-House EMI : invoice {invoice.InvoiceNo} has the running EMI agreement {agreement.AgreementNo}. Return all the items of the invoice together (the agreement is then cancelled).");
        }

        List<EmiAgreementInstalments> rows =
            await context.Set<EmiAgreementInstalments>()
                .Where(x => x.EmiAgreementId == agreement.EmiAgreementId)
                .ToListAsync();

        int open = 0;
        decimal principalLeft = 0m;
        decimal interestLeft = 0m;

        foreach (EmiAgreementInstalments row in rows)
        {
            if (row.Status == InstalmentPaid
                || row.Status == InstalmentCancelled
                || row.Status == InstalmentRescheduled)
            {
                continue;
            }

            open++;
            principalLeft += Math.Max(0m, row.Principal - row.PrincipalPaid);
            interestLeft += Math.Max(0m, row.Interest - row.InterestPaid);

            row.Status = InstalmentCancelled;
        }

        string reason = $"Bike returned : sales return {returnNo}.";

        agreement.Status = StatusCancelled;
        agreement.CancelReason = reason;
        agreement.CancelledBy = userId;
        agreement.CancelledDate = now;

        AddHistory(
            context, agreement.EmiAgreementId, "Cancel", "EMI Agreement Cancelled",
            $"{agreement.AgreementNo} : {reason} {open} unpaid installment(s) cancelled (principal Tk {principalLeft:#,0.00}, interest not due Tk {interestLeft:#,0.00} dropped). Collected and kept : principal Tk {agreement.PrincipalPaid:#,0.00}, interest Tk {agreement.InterestPaid:#,0.00}, penalty Tk {agreement.PenaltyPaid:#,0.00}. Give the checks in hand back to the customer.",
            userId);

        await context.SaveChangesAsync();
    }

    //===========================================================
    // The invoice is cancelled
    //===========================================================

    public static async Task CancelForInvoiceAsync
    (
        AppDbContext context,
        SalesInvoiceHeader invoice,
        string reason,
        long userId,
        DateTime now
    )
    {
        List<EmiAgreements> agreements =
            await context.Set<EmiAgreements>()
                .Where(x =>
                    x.InvoicePageType == invoice.PageType
                    && x.InvoiceId == invoice.SalesInvoiceId
                    && x.Status != StatusCancelled)
                .ToListAsync();

        foreach (EmiAgreements agreement in agreements)
        {
            if (agreement.PrincipalPaid + agreement.InterestPaid + agreement.PenaltyPaid > 0)
            {
                throw new InvalidOperationException(
                    $"Sales invoice {invoice.InvoiceNo} has the EMI agreement {agreement.AgreementNo} with installments collected : cancel its EMI collections first.");
            }

            agreement.Status = StatusCancelled;
            agreement.CancelReason = reason.Length > 500 ? reason.Substring(0, 500) : reason;
            agreement.CancelledBy = userId;
            agreement.CancelledDate = now;

            List<EmiAgreementInstalments> rows =
                await context.Set<EmiAgreementInstalments>()
                    .Where(x => x.EmiAgreementId == agreement.EmiAgreementId)
                    .ToListAsync();

            foreach (EmiAgreementInstalments row in rows)
            {
                row.Status = InstalmentCancelled;
            }

            AddHistory(
                context, agreement.EmiAgreementId, "Cancel", "EMI Agreement Cancelled",
                $"{agreement.AgreementNo} : invoice {agreement.InvoiceNo} was cancelled. {reason}",
                userId);
        }

        if (agreements.Count > 0)
        {
            await context.SaveChangesAsync();
        }
    }
}


//===============================================================
// EMI Agreements Repository : the list and one agreement with its
// instalments (read only : the Sales Invoice makes them).
//===============================================================

public class EmiAgreementsRepository
    : IEmiAgreementsRepository
{
    private readonly AppDbContext _context;

    public EmiAgreementsRepository(
        AppDbContext context)
    {
        _context = context;
    }

    // The business date (Bangladesh time)
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Date(DateOnly value) =>
        value.ToString("yyyy-MM-dd");

    private static EmiAgreementDto ToDto(EmiAgreements a, List<EmiAgreementInstalments> rows, DateOnly today, bool withRows)
    {
        bool live = a.Status == EmiAgreementWriter.StatusActive;

        List<EmiAgreementInstalmentDto> lines =
            rows.OrderBy(x => x.InstalmentNo)
                .Select(x =>
                {
                    decimal paid = x.PrincipalPaid + x.InterestPaid;
                    decimal balance = Math.Max(0, x.Amount - paid);
                    bool open = live && balance > 0 && x.Status != EmiAgreementWriter.InstalmentCancelled;
                    int late = open && x.DueDate < today ? today.DayNumber - x.DueDate.DayNumber : 0;

                    // (as of today, less what was paid as penalty)
                    decimal penalty =
                        open
                            ? Math.Max(0, EmiAgreementWriter.Penalty(a.PenaltyType, a.PenaltyValue, a.GraceDays, x.DueDate, today, balance) - x.PenaltyPaid)
                            : 0;

                    return new EmiAgreementInstalmentDto
                    {
                        InstalmentNo = x.InstalmentNo,
                        DueDate = Date(x.DueDate),
                        Principal = x.Principal,
                        Interest = x.Interest,
                        Amount = x.Amount,
                        Paid = paid,
                        PenaltyPaid = x.PenaltyPaid,
                        PenaltyDue = penalty,
                        Balance = x.Status == EmiAgreementWriter.InstalmentCancelled ? 0 : balance,
                        PaidDate = x.PaidDate.HasValue ? Date(x.PaidDate.Value) : string.Empty,
                        Status = late > 0 ? "Overdue" : x.Status,
                        DaysLate = late
                    };
                })
                .ToList();

        List<EmiAgreementInstalmentDto> overdue = lines.Where(x => x.DaysLate > 0).ToList();

        EmiAgreementInstalmentDto? next =
            live ? lines.FirstOrDefault(x => x.Balance > 0) : null;

        decimal paidTotal = a.PrincipalPaid + a.InterestPaid;
        decimal payable = a.FinancedAmount + a.InterestTotal;

        return new EmiAgreementDto
        {
            PublicId = a.PublicId,
            AgreementNo = a.AgreementNo,
            AgreementDate = Date(a.AgreementDate),
            BranchName = a.BranchName,
            InvoiceNo = a.InvoiceNo,
            CustomerCode = a.CustomerCode,
            CustomerName = a.CustomerName,
            CustomerPhone = a.CustomerPhone,
            PlanCode = a.PlanCode,
            PlanName = a.PlanName,
            InterestMethod = a.InterestMethod,
            InterestRate = a.InterestRate,
            LumpBaseAmount = a.LumpBaseAmount,
            LumpInterestAmount = a.LumpInterestAmount,
            LumpBasis = a.LumpBasis,
            PenaltyType = a.PenaltyType,
            PenaltyValue = a.PenaltyValue,
            GraceDays = a.GraceDays,
            RebatePercent = a.RebatePercent,
            InvoiceTotal = a.InvoiceTotal,
            DownPayment = a.DownPayment,
            FinancedAmount = a.FinancedAmount,
            Months = a.Months,
            InstalmentAmount = a.InstalmentAmount,
            InterestTotal = a.InterestTotal,
            TotalPayable = payable,
            FirstDueDate = Date(a.FirstDueDate),
            LastDueDate = Date(a.LastDueDate),
            Paid = paidTotal,
            PenaltyPaid = a.PenaltyPaid,
            InterestRebated = a.InterestRebated,
            PrincipalBalance = live ? Math.Max(0, a.FinancedAmount - a.PrincipalPaid) : 0,
            Balance = live ? Math.Max(0, payable - paidTotal) : 0,
            OverdueCount = overdue.Count,
            OverdueAmount = overdue.Sum(x => x.Balance),
            MaxDaysLate = overdue.Count > 0 ? overdue.Max(x => x.DaysLate) : 0,
            PenaltyDue = lines.Sum(x => x.PenaltyDue),
            PaidCount = lines.Count(x => x.Status == EmiAgreementWriter.InstalmentPaid),
            NextDueDate = next?.DueDate ?? string.Empty,
            Status = live && overdue.Count > 0 ? "Overdue" : a.Status,
            CancelReason = a.CancelReason,
            Instalments = withRows ? lines : new List<EmiAgreementInstalmentDto>()
        };
    }

    public async Task<List<EmiAgreementDto>> GetListAsync()
    {
        List<EmiAgreements> agreements =
            await _context.Set<EmiAgreements>().AsNoTracking()
                .OrderByDescending(x => x.EmiAgreementId)
                .ToListAsync();

        List<long> ids = agreements.Select(x => x.EmiAgreementId).ToList();

        ILookup<long, EmiAgreementInstalments> rows =
            (await _context.Set<EmiAgreementInstalments>().AsNoTracking()
                .Where(x => ids.Contains(x.EmiAgreementId))
                .ToListAsync())
            .ToLookup(x => x.EmiAgreementId);

        DateOnly today = Today();

        return agreements
            .Select(a => ToDto(a, rows[a.EmiAgreementId].ToList(), today, false))
            .ToList();
    }

    public async Task<EmiAgreementDto> GetAsync(Guid publicId)
    {
        EmiAgreements agreement =
            await _context.Set<EmiAgreements>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The EMI agreement was not found.");

        List<EmiAgreementInstalments> rows =
            await _context.Set<EmiAgreementInstalments>().AsNoTracking()
                .Where(x => x.EmiAgreementId == agreement.EmiAgreementId)
                .ToListAsync();

        return ToDto(agreement, rows, Today(), true);
    }

    //===========================================================
    // Reschedule (step 5) : what is unpaid goes on new
    // instalments.
    //
    //   - the unpaid principal is spread again on the agreement's
    //     interest rule, over the new months, from the new first
    //     due date
    //   - unpaid interest of the instalments already due is added
    //     to the first new instalment
    //   - an old unpaid instalment becomes "Rescheduled" (its
    //     figures : what was paid on it); a partly paid one stays
    //     with what was paid, as Paid
    //   - nothing is posted : interest is income when collected
    // The late penalty of the old instalments is dropped. A
    // reschedule is not undone (reschedule again).
    //===========================================================

    public async Task RescheduleAsync(Guid publicId, RescheduleEmiAgreementDto dto, long userId)
    {
        if (dto == null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        if (dto.Months < 1 || dto.Months > 120)
        {
            throw new InvalidOperationException("The new installments must be 1 to 120.");
        }

        DateOnly today = Today();

        if (!DateOnly.TryParseExact((dto.FirstDueDate ?? string.Empty).Trim(), "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out DateOnly firstDue))
        {
            throw new InvalidOperationException("The first due date is required.");
        }

        if (firstDue < today)
        {
            throw new InvalidOperationException("The first due date cannot be in the past.");
        }

        string reason = (dto.Reason ?? string.Empty).Trim();

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("Write why the agreement is rescheduled (at least 5 characters).");
        }

        if (reason.Length > 300)
        {
            reason = reason.Substring(0, 300);
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        EmiAgreements agreement =
            await _context.Set<EmiAgreements>().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The EMI agreement was not found.");

        if (agreement.Status != EmiAgreementWriter.StatusActive)
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} is {agreement.Status} : it cannot be rescheduled.");
        }

        List<EmiAgreementInstalments> rows =
            await _context.Set<EmiAgreementInstalments>()
                .Where(x => x.EmiAgreementId == agreement.EmiAgreementId)
                .OrderBy(x => x.InstalmentNo)
                .ToListAsync();

        List<EmiAgreementInstalments> open =
            rows.Where(x =>
                    x.Status != EmiAgreementWriter.InstalmentCancelled
                    && (x.Principal - x.PrincipalPaid) + (x.Interest - x.InterestPaid) > 0)
                .ToList();

        decimal principal = open.Sum(x => Math.Max(0, x.Principal - x.PrincipalPaid));

        if (principal <= 0)
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} has no unpaid principal : collect what is left on EMI Collections.");
        }

        // interest of the instalments already due, not paid yet
        decimal arrears =
            open.Where(x => x.DueDate <= today).Sum(x => Math.Max(0, x.Interest - x.InterestPaid));

        string before =
            $"{open.Count} unpaid installment(s), no. {open[0].InstalmentNo} to {open[^1].InstalmentNo}, due {open[0].DueDate:dd-MMM-yyyy} to {open[^1].DueDate:dd-MMM-yyyy}";

        foreach (EmiAgreementInstalments row in open)
        {
            decimal paid = row.PrincipalPaid + row.InterestPaid;

            row.Principal = row.PrincipalPaid;
            row.Interest = row.InterestPaid;
            row.Amount = paid;

            if (paid > 0)
            {
                row.Status = EmiAgreementWriter.InstalmentPaid;
                row.PaidDate ??= today;
            }
            else
            {
                row.Status = EmiAgreementWriter.InstalmentRescheduled;
            }
        }

        List<EmiAgreementInstalments> schedule =
            EmiAgreementWriter.Schedule(agreement.InterestMethod, agreement.InterestRate, principal, dto.Months, firstDue, agreement.LumpBaseAmount, agreement.LumpInterestAmount, agreement.LumpBasis);

        decimal instalment = schedule[0].Amount;

        schedule[0].Interest += arrears;
        schedule[0].Amount += arrears;

        int no = rows.Count == 0 ? 0 : rows.Max(x => x.InstalmentNo);

        foreach (EmiAgreementInstalments row in schedule)
        {
            row.EmiAgreementId = agreement.EmiAgreementId;
            row.InstalmentNo = ++no;
        }

        _context.Set<EmiAgreementInstalments>().AddRange(schedule);

        agreement.Months =
            rows.Count(x =>
                x.Status != EmiAgreementWriter.InstalmentCancelled
                && x.Status != EmiAgreementWriter.InstalmentRescheduled)
            + schedule.Count;

        agreement.InstalmentAmount = instalment;
        agreement.InterestTotal = rows.Sum(x => x.Interest) + schedule.Sum(x => x.Interest);
        agreement.LastDueDate = schedule[^1].DueDate;
        agreement.ModifiedBy = userId;
        agreement.ModifiedDate = DateTime.UtcNow;

        string text =
            $"{agreement.AgreementNo} : {before}. Tk {principal:#,0.00} unpaid principal"
            + (arrears > 0 ? $" and Tk {arrears:#,0.00} interest already due" : string.Empty)
            + $" put on {schedule.Count} new installment(s) of Tk {instalment:#,0.00}, no. {schedule[0].InstalmentNo} to {schedule[^1].InstalmentNo}, from {firstDue:dd-MMM-yyyy}. Reason : {reason}";

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = EmiAgreementWriter.HistoryModule,
                EntityName = EmiAgreementWriter.HistoryEntity,
                EntityId = agreement.EmiAgreementId,
                ActivityType = "Reschedule",
                ActivityTitle = "EMI Agreement Rescheduled",
                ActivityDescription = text.Length > 1000 ? text.Substring(0, 1000) : text,
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
