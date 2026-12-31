//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.Common.ModuleDashboard;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationControl;

//===============================================================
// Registration Management Dashboard (the module's own dashboard,
// opened by a click on the module; owner 2027-01-01). It took the
// place of the menu page Registration Dashboard. Hand-written,
// NEVER run Code Sync. Read only.
//
// One rule in one place : every figure comes from
// RegistrationDashboardRepository (the rules of the old page :
// stages, to-dos, money held, late files, after-sales). This file
// only lays them out in the shared module dashboard shape.
//
// Branch : the working branch ; a Corporate Office branch
// (WNG-<company>-00) sees every branch together.
//===============================================================

public class RegistrationModuleDashboardRepository
    : IRegistrationModuleDashboardRepository
{
    private const string Base = "/registration-management/registration-control";

    private const string ProfilesPage = Base + "/registration-profiles";

    private const string FeesPage = Base + "/registration-fees/list";

    private const string PaymentsPage = Base + "/registration-payments/list";

    private const string RenewalsPage = "/registration-management/after-sales-registration/tax-token-renewals";

    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private readonly AppDbContext _context;

    private readonly IRegistrationDashboardRepository _rules;

    public RegistrationModuleDashboardRepository(AppDbContext context, IRegistrationDashboardRepository rules)
    {
        _context = context;
        _rules = rules;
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

    private static int Share(decimal value, decimal max) =>
        max <= 0m ? 0 : (int)Math.Round(value / max * 100m);

    private static string ColorOf(string tone) =>
        tone switch
        {
            "amber" => "#b45309",
            "green" => "#15803d",
            "teal" => "#0f766e",
            "red" => "#dc2626",
            "purple" => "#6d28d9",
            _ => "#0369a1"
        };

    public async Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId, long userId)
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

        result.AllBranches = all;

        result.BranchName =
            all ? "All Branches" : own!.BranchName;

        result.Info =
            $"{result.BranchName} : the steps are as of now, the rest is of the dates";

        //=======================================================
        // The figures, by the registration rules
        //=======================================================

        RegistrationDashboardDto d =
            await _rules.GetAsync(all ? 0 : workBranchId, first, last, userId);

        RegistrationDashboardStageDto Stage(string key) =>
            d.Stages.FirstOrDefault(x => x.Key == key) ?? new RegistrationDashboardStageDto();

        int taken =
            d.Types.Sum(x => x.Count);

        RegistrationDashboardStageDto notTaken = Stage("NotTaken");

        RegistrationDashboardStageDto completed = Stage(RegistrationStages.RegistrationCompleted);

        RegistrationDashboardStageDto delivered = Stage(RegistrationStages.Delivered);

        decimal toPay =
            d.Money.FeesDue + d.Money.TipsDue + d.Money.CommissionDue;

        //=======================================================
        // Row 1 : the figures
        //=======================================================

        result.Figures =
            new()
            {
                new()
                {
                    Label = "Registrations Taken",
                    Value = taken.ToString(Inv),
                    Note = $"Not taken {notTaken.Count} : registration by customer",
                    Icon = "fas fa-id-card",
                    Tip = "Registration profiles opened in the period (cancelled ones left out), and the sold bikes whose customer registers himself. Opens Registration Profiles.",
                    Page = ProfilesPage
                },
                new()
                {
                    Label = "Slips Delivered",
                    Value = delivered.Count.ToString(Inv),
                    Note = $"{completed.Count} completed, to hand over",
                    Icon = "fas fa-file-signature",
                    Tip = "Registrations handed over to the customer in the period. Opens Registration Profiles.",
                    Page = ProfilesPage
                },
                new()
                {
                    Label = "Customer Money Held (Tk)",
                    Value = Money(d.Money.Held),
                    Note = $"{d.Money.HeldChassis} chassis : surplus {Money(d.Money.Surplus)} : forfeited {Money(d.Money.Forfeited)}",
                    Icon = "fas fa-vault",
                    Tip = "Received for registration, less what was paid to BRTA, refunded or forfeited, on the registrations not completed yet. Surplus and forfeited are of the period. Opens Registration Fees.",
                    Page = FeesPage
                },
                new()
                {
                    Label = "To Pay (Tk)",
                    Value = Money(toPay),
                    Note = $"Fees {Money(d.Money.FeesDue)} : tips {Money(d.Money.TipsDue)} : commission {Money(d.Money.CommissionDue)}",
                    Icon = "fas fa-building-columns",
                    Tip = "BRTA fees, tips and registration commission waiting to be paid, as of now. Opens Registration Payments.",
                    Page = PaymentsPage
                }
            };

        //=======================================================
        // Row 2 : the steps
        //=======================================================

        result.PipelineTitle = "Registration Steps";

        result.PipelineNote = "from the sale to the slip, as of now";

        result.Stages =
            new[] { "Collecting", "ReadyForBrta", RegistrationStages.Processing, RegistrationStages.SubmittedToBrta, RegistrationStages.RegistrationCompleted }
                .Select(Stage)
                .Select(x => new ModuleDashboardTileDto
                {
                    Label = x.Name,
                    Value = x.Count.ToString(Inv),
                    Note = x.Overdue > 0 ? $"{x.Overdue} late : {x.Note}" : x.Note,
                    Tip = $"{x.Step} : {x.Note}. Late = over the Expected Days of Stage Timings.",
                    Page = x.Link
                })
                .ToList();

        //=======================================================
        // Row 3a : Registrations By Type
        //=======================================================

        int maxType =
            d.Types.Count == 0 ? 0 : d.Types.Max(x => x.Count);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Registrations By Type",
            Note = "profiles opened in the period",
            Icon = "fas fa-chart-simple",
            Header = "Profiles",
            Header2 = string.Empty,
            Lines =
                d.Types
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Name,
                        Share = Share(x.Count, maxType),
                        Value = x.Count.ToString(Inv),
                        Value2 = string.Empty,
                        Zero = x.Count == 0
                    })
                    .ToList(),
            FootLabel = "Registrations taken in the period",
            FootValue = taken.ToString(Inv)
        });

        //=======================================================
        // Row 3b : After-Sales Registration
        //=======================================================

        RegistrationDashboardAfterSalesDto a = d.AfterSales;

        var after =
            new (string Label, int Count)[]
            {
                ($"Tax tokens due in {a.DueSoonDays} days", a.DueSoon),
                ("Tax tokens overdue", a.Overdue),
                ("Renewals open", a.RenewalsOpen),
                ("Ownership transfers open", a.TransfersOpen),
                ("Renewed in the period", a.Renewed),
                ("Transferred in the period", a.Transferred)
            };

        int maxAfter =
            after.Max(x => x.Count);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "After-Sales Registration",
            Note = a.Ready ? "tax tokens and ownership transfers" : "not set up on this database",
            Icon = "fas fa-calendar-check",
            Header = "Count",
            Header2 = string.Empty,
            Lines =
                !a.Ready
                    ? new()
                    : after
                        .Select(x => new ModuleDashboardLineDto
                        {
                            Label = x.Label,
                            Share = Share(x.Count, maxAfter),
                            Value = x.Count.ToString(Inv),
                            Value2 = string.Empty,
                            Zero = x.Count == 0
                        })
                        .ToList(),
            FootLabel = $"Money held Tk {Money(a.Held)} : earned in the period Tk",
            FootValue = Money(a.Earned)
        });

        //=======================================================
        // Needs attention : the work to do now, then the files
        // past their expected days
        //=======================================================

        List<ModuleDashboardAttentionDto> attention =
            d.Todos
                .Where(x => x.Count > 0)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = x.PageName,
                    Color = ColorOf(x.Tone),
                    Title = $"{x.Title} : {x.Count}",
                    Note = x.Amount > 0m ? $"{x.Note} : Tk {Money(x.Amount)}" : x.Note,
                    Days = -1,
                    Page = x.Link
                })
                .ToList();

        if (a.Ready && a.Overdue > 0)
        {
            attention.Add(new ModuleDashboardAttentionDto
            {
                Kind = "Tax Token Renewals",
                Color = ColorOf("red"),
                Title = $"Tax tokens overdue : {a.Overdue}",
                Note = "The renewal date has passed",
                Days = -1,
                Page = RenewalsPage
            });
        }

        attention.AddRange(
            d.Late
                .OrderByDescending(x => x.Days - x.Expected)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "Late",
                    Color = ColorOf("red"),
                    Title = $"{x.ProfileNo} : {x.NextStep}",
                    Note = $"{x.CustomerName} : {x.ChassisNo} : {x.StageName}, expected {x.Expected} day(s)",
                    Days = x.Days,
                    Page = x.Link
                }));

        result.Attention = attention;

        result.AttentionNote = "the work to do now, then the late files";

        return result;
    }
}
