//===============================================================
// Imports
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.Common.ModuleDashboard;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.PayrollManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.HumanResourceManangement.Dashboard;

//===============================================================
// Human Resource Management Dashboard (the module's own
// dashboard, opened by a click on the module; owner 2027-01-01).
// Hand-written, NEVER run Code Sync. Read only.
//
// Branch : the working branch ; a Corporate Office branch
// (WNG-<company>-00) sees every branch together. A sheet belongs
// to its own branch, everything else to the employee's branch.
//
// The rules of the HR pages, not rules of its own :
//   today              HrCalendar.Today()
//   due to work today  active, joined, not on the weekly holiday
//                      (the employee's own, else everyone's) and
//                      no public holiday (HrCalendar)
//   attendance marks   P Present, L Late, H Half Day, A Absent,
//                      LV Leave ; no row = not marked
//   advance left       Amount - SalaryAdvancesRepository
//                      .RecoveredAsync
//
// Money (payroll, advances) is given only to a user who can View
// Salary Sheets (the caller says so) : the others see the counts.
//===============================================================

public class HrDashboardRepository
    : IHrDashboardRepository
{
    private const string Base = "/human-resource-manangement";

    private const string EmployeesPage = Base + "/human-resource-setup/employees";

    private const string MovementsPage = Base + "/employee-management/employee-movements";

    private const string AttendancePage = Base + "/attendance-management/daily-attendance";

    private const string LeavePage = Base + "/attendance-management/leave-applications";

    private const string SheetsPage = Base + "/payroll-management/salary-sheets";

    private const string AdvancesPage = Base + "/payroll-management/salary-advances";

    private const string EncashPage = Base + "/payroll-management/leave-encashments";

    private const string PaymentsPage = Base + "/payroll-management/payroll-payments";

    private const int AttentionEach = 3;

    private static readonly CultureInfo Inv =
        CultureInfo.InvariantCulture;

    private readonly AppDbContext _context;

    public HrDashboardRepository(AppDbContext context)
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
        value.ToString("N0", Inv);

    private static string Count(decimal value) =>
        value.ToString("0.##", Inv);

    private static int Share(decimal value, decimal max) =>
        max <= 0m ? 0 : (int)Math.Round(value / max * 100m);

    private static string MonthName(int year, int month) =>
        new DateOnly(year, Math.Clamp(month, 1, 12), 1).ToString("MMM yyyy", Inv);

    public async Task<ModuleDashboardDto> GetAsync(string? from, string? to, long workBranchId, bool canSeePay)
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

        long branchId =
            all ? 0 : workBranchId;

        result.AllBranches = all;

        result.BranchName =
            all ? "All Branches" : own!.BranchName;

        result.Info =
            $"{result.BranchName} : today and what waits are as of now, the rest is of the dates";

        //=======================================================
        // The employees
        //=======================================================

        var staff =
            await _context.HrEmployeeRows
                .AsNoTracking()
                .Where(e => !e.IsDeleted && (branchId == 0 || e.BranchId == branchId))
                .Select(e => new
                {
                    e.EmployeeId,
                    e.Code,
                    e.FullName,
                    e.DepartmentId,
                    e.WeeklyOffDays,
                    e.EmploymentType,
                    e.JoiningDate,
                    e.IsActive
                })
                .ToListAsync();

        var active =
            staff.Where(x => x.IsActive).ToList();

        HashSet<long> staffIds =
            staff.Select(x => x.EmployeeId).ToHashSet();

        Dictionary<long, string> nameOf =
            staff.ToDictionary(x => x.EmployeeId, x => x.FullName);

        int joined =
            staff.Count(x => x.JoiningDate >= first && x.JoiningDate <= last);

        int separated =
            await _context.HrEmployeeMovementRows
                .AsNoTracking()
                .CountAsync(m => m.MovementType == "Separation"
                                 && m.EffectiveDate >= first
                                 && m.EffectiveDate <= last
                                 && (branchId == 0 || m.OldBranchId == branchId));

        //=======================================================
        // Today : who is due to work, and the marks
        //=======================================================

        string everyone =
            await HrCalendar.DefaultOffDaysAsync(_context);

        bool holiday =
            (await HrCalendar.HolidaysAsync(_context, today, today)).ContainsKey(today);

        var due =
            holiday
                ? active.Take(0).ToList()
                : active
                    .Where(x => x.JoiningDate <= today
                                && !HrCalendar.IsWeeklyOff(HrCalendar.OffDays(x.WeeklyOffDays, everyone), today))
                    .ToList();

        DateOnly low =
            first < today ? first : today;

        DateOnly high =
            last > today ? last : today;

        var marks =
            (await _context.HrAttendanceRows
                .AsNoTracking()
                .Where(a => a.AttendanceDate >= low && a.AttendanceDate <= high)
                .Select(a => new { a.EmployeeId, a.AttendanceDate, a.Status })
                .ToListAsync())
            .Where(a => staffIds.Contains(a.EmployeeId))
            .ToList();

        var todayMarks =
            marks.Where(x => x.AttendanceDate == today).ToList();

        HashSet<long> markedToday =
            todayMarks.Select(x => x.EmployeeId).ToHashSet();

        int presentToday =
            todayMarks.Count(x => x.Status == "P" || x.Status == "L" || x.Status == "H");

        int lateToday =
            todayMarks.Count(x => x.Status == "L");

        int absentToday =
            todayMarks.Count(x => x.Status == "A");

        var notMarked =
            due.Where(x => !markedToday.Contains(x.EmployeeId)).ToList();

        //=======================================================
        // Leave
        //=======================================================

        var leaves =
            (await _context.HrLeaveApplicationRows
                .AsNoTracking()
                .Where(l => !l.IsDeleted
                            && (l.Status == "Pending"
                                || (l.Status == "Approved" && l.FromDate <= today && l.ToDate >= today)))
                .Select(l => new { l.Code, l.EmployeeId, l.FromDate, l.ToDate, l.Days, l.Status, l.CreatedDate })
                .ToListAsync())
            .Where(l => staffIds.Contains(l.EmployeeId))
            .ToList();

        var pendingLeaves =
            leaves.Where(x => x.Status == "Pending").OrderBy(x => x.CreatedDate).ToList();

        int onLeaveToday =
            leaves.Where(x => x.Status == "Approved").Select(x => x.EmployeeId).Distinct().Count();

        //=======================================================
        // Payroll
        //=======================================================

        var sheets =
            await _context.HrSalarySheetRows
                .AsNoTracking()
                .Where(s => !s.IsDeleted && (branchId == 0 || s.BranchId == branchId))
                .Select(s => new { s.SalarySheetId, s.Code, s.Year, s.Month, s.Status, s.EmployeeCount, s.TotalNet, s.CreatedDate })
                .ToListAsync();

        var latest =
            sheets.OrderByDescending(x => x.Year).ThenByDescending(x => x.Month).FirstOrDefault();

        var latestSheets =
            latest == null
                ? sheets.Take(0).ToList()
                : sheets.Where(x => x.Year == latest.Year && x.Month == latest.Month).ToList();

        var notPosted =
            sheets.Where(x => x.Status != "Posted").OrderBy(x => x.Year).ThenBy(x => x.Month).ToList();

        List<long> postedIds =
            sheets.Where(x => x.Status == "Posted").Select(x => x.SalarySheetId).ToList();

        var unpaid =
            postedIds.Count == 0
                ? new()
                : await _context.HrSalarySheetLineRows
                    .AsNoTracking()
                    .Where(l => postedIds.Contains(l.SalarySheetId) && !l.IsPaid && l.NetPay > 0m)
                    .Select(l => new { l.SalarySheetId, l.NetPay })
                    .ToListAsync();

        var encash =
            (await _context.HrLeaveEncashmentRows
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == "Pending" && (branchId == 0 || x.BranchId == branchId))
                .OrderBy(x => x.EncashDate)
                .Select(x => new { x.Code, x.EmployeeId, x.EncashDate, x.Amount })
                .ToListAsync());

        // advances and loans still to recover
        var advances =
            (await _context.HrSalaryAdvanceRows
                .AsNoTracking()
                .Where(a => !a.IsDeleted && !a.IsClosed)
                .Select(a => new { a.AdvanceId, a.Code, a.EmployeeId, a.AdvanceType, a.AdvanceDate, a.Amount })
                .ToListAsync())
            .Where(a => staffIds.Contains(a.EmployeeId))
            .ToList();

        Dictionary<long, decimal> recovered =
            advances.Count == 0
                ? new()
                : await SalaryAdvancesRepository.RecoveredAsync(_context, advances.Select(x => x.AdvanceId).ToList());

        var owing =
            advances
                .Select(a => new { a.Code, a.EmployeeId, a.AdvanceType, a.AdvanceDate, Left = a.Amount - recovered.GetValueOrDefault(a.AdvanceId) })
                .Where(a => a.Left > 0m)
                .OrderBy(a => a.AdvanceDate)
                .ToList();

        //=======================================================
        // Row 1 : the figures
        //=======================================================

        string payValue =
            latest == null ? "-"
            : canSeePay ? Money(latestSheets.Sum(x => x.TotalNet))
            : latestSheets.Sum(x => x.EmployeeCount).ToString(Inv);

        string payNote =
            latest == null ? "No salary sheet yet"
            : latestSheets.Count == 1 ? $"{MonthName(latest.Year, latest.Month)} : {latestSheets[0].Status} : {latestSheets[0].EmployeeCount} staff"
            : $"{MonthName(latest.Year, latest.Month)} : {latestSheets.Count} sheets, {latestSheets.Count(x => x.Status == "Posted")} posted";

        result.Figures =
            new()
            {
                new()
                {
                    Label = "Employees",
                    Value = active.Count.ToString(Inv),
                    Note = $"Joined {joined} : separated {separated} in the period",
                    Icon = "fas fa-users",
                    Tip = "Active employees now, with the joinings and separations of the period. Opens Employee Profiles.",
                    Page = EmployeesPage
                },
                new()
                {
                    Label = "Present Today",
                    Value = presentToday.ToString(Inv),
                    Note = holiday
                        ? "Today is a public holiday"
                        : $"Of {due.Count} due : late {lateToday} : absent {absentToday} : not marked {notMarked.Count}",
                    Icon = "fas fa-user-check",
                    Tip = "Present, late and half day marks of today, out of the staff due to work (not on the weekly holiday). Opens Daily Attendance.",
                    Page = AttendancePage
                },
                new()
                {
                    Label = "On Leave Today",
                    Value = onLeaveToday.ToString(Inv),
                    Note = pendingLeaves.Count > 0 ? $"{pendingLeaves.Count} application(s) pending" : "No application pending",
                    Icon = "fas fa-umbrella-beach",
                    Tip = "Staff on an approved leave today. Opens Leave Applications.",
                    Page = LeavePage
                },
                new()
                {
                    Label = canSeePay ? "Payroll Of The Month (Tk)" : "Payroll Of The Month (Staff)",
                    Value = payValue,
                    Note = payNote,
                    Icon = "fas fa-money-check-dollar",
                    Tip = "The net pay of the latest salary sheet month. The amount shows only to a user who can view Salary Sheets. Opens Salary Sheets.",
                    Page = SheetsPage
                }
            };

        //=======================================================
        // Row 2 : what waits
        //=======================================================

        result.PipelineTitle = "What Waits";

        result.PipelineNote = "as of now";

        result.Stages =
            new()
            {
                new()
                {
                    Label = "Leave Pending",
                    Value = pendingLeaves.Count.ToString(Inv),
                    Note = pendingLeaves.Count > 0 ? $"{Count(pendingLeaves.Sum(x => x.Days))} day(s) asked" : "Nothing to approve",
                    Tip = "Leave applications waiting for a decision. Opens Leave Applications.",
                    Page = LeavePage
                },
                new()
                {
                    Label = "Sheets Not Posted",
                    Value = notPosted.Count.ToString(Inv),
                    Note = notPosted.Count > 0
                        ? $"Draft {notPosted.Count(x => x.Status == "Draft")} : approved {notPosted.Count(x => x.Status == "Approved")}"
                        : "Every sheet is posted",
                    Tip = "Salary sheets still Draft or Approved. Opens Salary Sheets.",
                    Page = SheetsPage
                },
                new()
                {
                    Label = "Salary Not Paid",
                    Value = unpaid.Count.ToString(Inv),
                    Note = unpaid.Count == 0 ? "Every posted salary is paid"
                        : canSeePay ? $"Tk {Money(unpaid.Sum(x => x.NetPay))} on posted sheets"
                        : "staff on posted sheets",
                    Tip = "Staff lines of posted salary sheets not paid yet. Opens Payroll Payments.",
                    Page = PaymentsPage
                },
                new()
                {
                    Label = "Encashments Pending",
                    Value = encash.Count.ToString(Inv),
                    Note = encash.Count == 0 ? "Nothing to approve"
                        : canSeePay ? $"Tk {Money(encash.Sum(x => x.Amount))}"
                        : "Leave encashments",
                    Tip = "Leave encashments waiting for approval. Opens Leave Encashments.",
                    Page = EncashPage
                }
            };

        //=======================================================
        // Row 3a : Attendance Of The Period
        //=======================================================

        var inRange =
            marks.Where(x => x.AttendanceDate >= first && x.AttendanceDate <= last).ToList();

        var attendance =
            new (string Code, string Label)[]
            {
                ("P", "Present"),
                ("L", "Late"),
                ("H", "Half Day"),
                ("A", "Absent"),
                ("LV", "Leave")
            }
            .Select(x => new { x.Label, Days = inRange.Count(m => m.Status == x.Code) })
            .ToList();

        int maxDays =
            attendance.Max(x => x.Days);

        int totalDays =
            attendance.Sum(x => x.Days);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Attendance Of The Period",
            Note = "marks of the dates, in staff days",
            Icon = "fas fa-calendar-check",
            Header = "Days",
            Header2 = "Share",
            Lines =
                attendance
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Label,
                        Share = Share(x.Days, maxDays),
                        Value = x.Days.ToString(Inv),
                        Value2 = totalDays > 0 ? $"{Math.Round(x.Days * 100m / totalDays)}%" : "-",
                        Zero = x.Days == 0
                    })
                    .ToList(),
            FootLabel = "Staff days marked in the period",
            FootValue = totalDays.ToString(Inv)
        });

        //=======================================================
        // Row 3b : Staff By Department
        //=======================================================

        Dictionary<long, string> departments =
            await _context.Departments
                .AsNoTracking()
                .ToDictionaryAsync(x => x.DepartmentId, x => x.DepartmentName);

        var byDepartment =
            active
                .GroupBy(x => x.DepartmentId)
                .Select(g => new { Name = departments.GetValueOrDefault(g.Key, "(no department)"), Staff = g.Count() })
                .OrderByDescending(x => x.Staff)
                .ThenBy(x => x.Name)
                .ToList();

        int maxStaff =
            byDepartment.Count == 0 ? 0 : byDepartment.Max(x => x.Staff);

        result.Panels.Add(new ModuleDashboardPanelDto
        {
            Title = "Staff By Department",
            Note = "active employees now",
            Icon = "fas fa-sitemap",
            Header = "Staff",
            Header2 = string.Empty,
            Lines =
                byDepartment
                    .Select(x => new ModuleDashboardLineDto
                    {
                        Label = x.Name,
                        Share = Share(x.Staff, maxStaff),
                        Value = x.Staff.ToString(Inv),
                        Value2 = string.Empty
                    })
                    .ToList(),
            FootLabel = "Active employees",
            FootValue = active.Count.ToString(Inv)
        });

        //=======================================================
        // Needs attention
        //=======================================================

        List<ModuleDashboardAttentionDto> attention =
            new();

        // a. attendance not marked today
        if (notMarked.Count > 0)
        {
            attention.Add(new ModuleDashboardAttentionDto
            {
                Kind = "Attendance",
                Color = "#dc2626",
                Title = $"Attendance not marked today : {notMarked.Count} staff",
                Note = string.Join(", ", notMarked.Take(3).Select(x => x.FullName)) + (notMarked.Count > 3 ? " ..." : string.Empty),
                Days = -1,
                Page = AttendancePage
            });
        }

        // b. leave waiting for a decision, the oldest first
        attention.AddRange(
            pendingLeaves
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "Leave pending",
                    Color = "#b45309",
                    Title = $"{nameOf.GetValueOrDefault(x.EmployeeId, "An employee")} asked {Count(x.Days)} day(s) leave",
                    Note = $"{x.Code} : {x.FromDate.ToString("dd-MMM-yyyy", Inv)} to {x.ToDate.ToString("dd-MMM-yyyy", Inv)}",
                    Days = Math.Max(0, today.DayNumber - DateOnly.FromDateTime(x.CreatedDate.AddHours(6)).DayNumber),
                    Page = LeavePage
                }));

        // c. salary sheets not posted
        attention.AddRange(
            notPosted
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = x.Status == "Approved" ? "To post" : "Sheet draft",
                    Color = "#6d28d9",
                    Title = $"{x.Code} is {x.Status}, not posted",
                    Note = $"Salary of {MonthName(x.Year, x.Month)} : {x.EmployeeCount} staff",
                    Days = Math.Max(0, today.DayNumber - DateOnly.FromDateTime(x.CreatedDate.AddHours(6)).DayNumber),
                    Page = SheetsPage
                }));

        // d. on probation the longest
        attention.AddRange(
            active
                .Where(x => x.EmploymentType == "Probation")
                .OrderBy(x => x.JoiningDate)
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = "Probation",
                    Color = "#0369a1",
                    Title = $"{x.FullName} is on probation",
                    Note = $"{x.Code} : joined {x.JoiningDate.ToString("dd-MMM-yyyy", Inv)}",
                    Days = Math.Max(0, today.DayNumber - x.JoiningDate.DayNumber),
                    Page = MovementsPage
                }));

        // e. advances and loans still to recover
        attention.AddRange(
            owing
                .Take(AttentionEach)
                .Select(x => new ModuleDashboardAttentionDto
                {
                    Kind = x.AdvanceType == "Loan" ? "Loan" : "Advance",
                    Color = "#64748b",
                    Title = canSeePay
                        ? $"{nameOf.GetValueOrDefault(x.EmployeeId, "An employee")} owes Tk {Money(x.Left)}"
                        : $"{nameOf.GetValueOrDefault(x.EmployeeId, "An employee")} has an {x.AdvanceType.ToLowerInvariant()} to recover",
                    Note = $"{x.Code} : given {x.AdvanceDate.ToString("dd-MMM-yyyy", Inv)}",
                    Days = Math.Max(0, today.DayNumber - x.AdvanceDate.DayNumber),
                    Page = AdvancesPage
                }));

        // the mark of today first, then the oldest
        result.Attention =
            attention
                .OrderBy(x => x.Days < 0 ? 0 : 1)
                .ThenByDescending(x => x.Days)
                .ToList();

        result.AttentionNote =
            owing.Count > 0
                ? canSeePay
                    ? $"{owing.Count} advance(s) to recover : Tk {Money(owing.Sum(x => x.Left))}"
                    : $"{owing.Count} advance(s) to recover"
                : "the oldest first";

        return result;
    }
}
