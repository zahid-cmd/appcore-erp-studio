//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.FinancialStatements;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;

using FinancialYearsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.FinancialYears;

using AccountGroupEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.AccountGroup;

using AccountSubGroupEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.AccountSubGroup;

using ProductCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductCategory;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.AccountsFinance.FinancialStatements;


//===============================================================
// Final Accounts repository (read only)
//
// Built on the Trial Balance engine (ITrialBalanceRepository) :
// the same ledgers, branch check, cancelled rule and income /
// expense rule. Nothing new is posted or stored.
//
// Profit & Loss (From - To)
//   Income / expense ledgers, their period Dr / Cr only.
//   Section by class :
//     COGS-... class (or "cost of")        cogs
//     income / revenue / sale + "other"    other-income
//     income / revenue / sale              sales
//     anything else                        expense
//   Business line : sales by the class name (bike / spare parts
//   / accessories / service); cost of goods sold by the product
//   category whose COGS group the ledger sits in (CategoryType).
//
// Balance Sheet (as on a date)
//   Trial Balance with From = To = the date. Balance-sheet
//   ledgers by their closing; the income / expense closings (from
//   the year start) make the Profit for the year to date.
//   Assets - (Liabilities + Equity + Profit to date) = the Trial
//   Balance difference (0 when the books balance).
//===============================================================

public class FinalAccountsRepository
    : IFinalAccountsRepository
{
    private readonly AppDbContext _context;

    private readonly ITrialBalanceRepository _trialBalance;


    //===========================================================
    // Constants
    //===========================================================

    private const string DateFormat = "yyyy-MM-dd";

    private const string Cr = "Cr";

    // Business lines
    private const string LineBikes = "mb";

    private const string LineParts = "sp";

    private const string LineAccessories = "ac";

    private const string LineService = "service";

    // Resale & Exchange (used bikes)
    private const string LineResale = "rx";


    public FinalAccountsRepository(
        AppDbContext context,
        ITrialBalanceRepository trialBalance)
    {
        _context = context;

        _trialBalance = trialBalance;
    }


    //===========================================================
    // Helpers
    //===========================================================

    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));


    private static string DateText(DateOnly date) =>
        date.ToString(DateFormat, CultureInfo.InvariantCulture);


    private static DateOnly? ParseDate(string? text) =>
        DateOnly.TryParseExact(
            (text ?? string.Empty).Trim(),
            DateFormat,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out DateOnly date)
            ? date
            : null;


    private static decimal Money(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);


    private static string Clean(string? value) =>
        (value ?? string.Empty).Trim();


    private static bool IsLastDayOfMonth(DateOnly date) =>
        date.Day == DateTime.DaysInMonth(date.Year, date.Month);


    // Financial year that holds the date (latest start wins)
    private async Task<(DateOnly Start, DateOnly End)?> YearOfAsync
    (
        DateOnly date
    )
    {
        var years =
            await _context
                .Set<FinancialYearsEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.StartDate <= date && x.EndDate >= date)
                .Select(x => new { x.StartDate, x.EndDate })
                .ToListAsync();

        if (years.Count == 0)
        {
            return null;
        }

        var year =
            years
                .OrderByDescending(x => x.StartDate)
                .First();

        return (year.StartDate, year.EndDate);
    }


    // Business line of a row : the setting of the ledger, else of
    // its Account Class (MB / SP / AC / SV), as the key the report
    // uses ("" = none). Never from a name.
    private static string LineKey
    (
        string? businessLine
    ) =>
        BusinessLines.Normalize(businessLine) switch
        {
            BusinessLines.MotorBikes => LineBikes,
            BusinessLines.SpareParts => LineParts,
            BusinessLines.Accessories => LineAccessories,
            BusinessLines.Service => LineService,
            BusinessLines.Resale => LineResale,
            _ => string.Empty
        };


    // COGS account group → business line (Product Categories)
    private async Task<Dictionary<string, string>> CogsLinesAsync()
    {
        var categories =
            await _context
                .Set<ProductCategoryEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => new { x.CogsGroupCode, x.CategoryType })
                .ToListAsync();

        Dictionary<string, string> lines =
            new(StringComparer.OrdinalIgnoreCase);

        foreach (var category in categories)
        {
            string code =
                Clean(category.CogsGroupCode);

            string line =
                LineKey(BusinessLines.OfCategoryType(category.CategoryType));

            if (code.Length > 0 && line.Length > 0 && !lines.ContainsKey(code))
            {
                lines[code] = line;
            }
        }

        return lines;
    }


    // What a ledger is : the Statement Type of its Account Class
    // (Trial Balance). Not in the chart : by its normal side.
    // Never from a name.
    private static string TypeOf
    (
        TrialBalanceRowDto row
    ) =>
        StatementTypes.Resolve(null, row.StatementType, row.Mode);


    // Section of an income / expense ledger
    private static string ProfitLossSection
    (
        TrialBalanceRowDto row
    ) =>
        TypeOf(row) switch
        {
            StatementTypes.Cogs => FinalAccountsSections.Cogs,
            StatementTypes.Income => FinalAccountsSections.Sales,
            StatementTypes.OtherIncome => FinalAccountsSections.OtherIncome,
            _ => FinalAccountsSections.Expense
        };


    // Section of a balance-sheet ledger
    private static string BalanceSheetSection
    (
        TrialBalanceRowDto row
    )
    {
        if (row.IsRetainedEarnings)
        {
            return FinalAccountsSections.Equity;
        }

        return TypeOf(row) switch
        {
            StatementTypes.Equity => FinalAccountsSections.Equity,
            StatementTypes.Liability => FinalAccountsSections.Liability,
            _ => FinalAccountsSections.Asset
        };
    }


    private static int SectionRank
    (
        string section
    ) =>
        section switch
        {
            FinalAccountsSections.Sales => 0,
            FinalAccountsSections.Cogs => 1,
            FinalAccountsSections.DirectSelling => 2,
            FinalAccountsSections.OtherIncome => 3,
            FinalAccountsSections.Expense => 4,
            FinalAccountsSections.Asset => 5,
            FinalAccountsSections.Liability => 6,
            FinalAccountsSections.Equity => 7,
            _ => 9
        };


    private static bool IsIncome
    (
        string section
    ) =>
        section == FinalAccountsSections.Sales
        || section == FinalAccountsSections.OtherIncome;


    private static FinalAccountsRowDto NewRow
    (
        TrialBalanceRowDto row,
        string section
    ) =>
        new()
        {
            LedgerCode = row.LedgerCode,
            LedgerName = row.LedgerName,
            LedgerType = row.LedgerType,
            ClassCode = row.ClassCode,
            ClassName = row.ClassName,
            GroupCode = row.GroupCode,
            GroupName = row.GroupName,
            SubGroupCode = row.SubGroupCode,
            SubGroupName = row.SubGroupName,
            IsActive = row.IsActive,
            IsRetainedEarnings = row.IsRetainedEarnings,
            BusinessLine = row.BusinessLine,
            Section = section
        };


    // Rows of the current and the comparison report, matched by
    // ledger code; a ledger posted in only one of them still shows
    private static List<FinalAccountsRowDto> Merge
    (
        TrialBalanceDto current,
        TrialBalanceDto? compare,
        Func<TrialBalanceRowDto, bool> take,
        Func<TrialBalanceRowDto, string> section,
        Func<TrialBalanceRowDto, string, decimal> amount
    )
    {
        Dictionary<string, FinalAccountsRowDto> byCode =
            new(StringComparer.OrdinalIgnoreCase);

        List<FinalAccountsRowDto> rows =
            new();

        // Retained Earnings always comes (the Balance Sheet shows
        // the profit / loss for the year to date inside it)
        foreach (TrialBalanceRowDto row in current.Rows)
        {
            if ((!row.HasEntries && !row.IsRetainedEarnings) || !take(row))
            {
                continue;
            }

            string code =
                Clean(row.LedgerCode);

            if (code.Length == 0 || byCode.ContainsKey(code))
            {
                continue;
            }

            FinalAccountsRowDto item =
                NewRow(row, section(row));

            item.Amount =
                Money(amount(row, item.Section));

            byCode[code] = item;

            rows.Add(item);
        }

        if (compare != null)
        {
            foreach (TrialBalanceRowDto row in compare.Rows)
            {
                if ((!row.HasEntries && !row.IsRetainedEarnings) || !take(row))
                {
                    continue;
                }

                string code =
                    Clean(row.LedgerCode);

                if (code.Length == 0)
                {
                    continue;
                }

                if (!byCode.TryGetValue(code, out FinalAccountsRowDto? item))
                {
                    item =
                        NewRow(row, section(row));

                    byCode[code] = item;

                    rows.Add(item);
                }

                item.CompareAmount =
                    Money(amount(row, item.Section));
            }
        }

        return rows
            .OrderBy(x => SectionRank(x.Section))
            .ThenBy(x => x.ClassCode)
            .ThenBy(x => x.GroupCode)
            .ThenBy(x => x.SubGroupCode)
            .ThenBy(x => x.LedgerCode)
            .ToList();
    }


    private static string JoinMessages
    (
        params string?[] messages
    ) =>
        string.Join(
            " ",
            messages
                .Select(Clean)
                .Where(x => x.Length > 0)
                .Distinct());


    //===========================================================
    // Financial year of a date
    //===========================================================

    public async Task<FinalAccountsYearDto> GetYearAsync
    (
        string? date
    )
    {
        DateOnly day =
            ParseDate(date) ?? Today();

        var year =
            await YearOfAsync(day);

        return new FinalAccountsYearDto
        {
            Date = DateText(day),
            YearStart = year.HasValue ? DateText(year.Value.Start) : string.Empty,
            YearEnd = year.HasValue ? DateText(year.Value.End) : string.Empty
        };
    }


    //===========================================================
    // Profit & Loss
    //===========================================================

    public async Task<ProfitLossDto> GetProfitLossAsync
    (
        long userId,
        string? from,
        string? to,
        long branchId,
        bool showCancelled,
        string? compare
    )
    {
        DateOnly end =
            ParseDate(to) ?? Today();

        DateOnly start =
            ParseDate(from)
            ?? (await YearOfAsync(end))?.Start
            ?? new DateOnly(end.Year, 1, 1);

        if (start > end)
        {
            (start, end) = (end, start);
        }

        TrialBalanceDto current =
            await _trialBalance.GetTrialBalanceAsync(
                userId,
                DateText(start),
                DateText(end),
                branchId,
                showCancelled);

        //=======================================================
        // Comparison period
        //=======================================================

        string mode =
            Clean(compare).ToLowerInvariant();

        DateOnly? compareStart = null;

        DateOnly? compareEnd = null;

        string compareLabel = string.Empty;

        if (mode == FinalAccountsCompare.LastYear)
        {
            compareStart = start.AddYears(-1);

            compareEnd = end.AddYears(-1);

            compareLabel = "Same period last year";
        }
        else if (mode == FinalAccountsCompare.Previous)
        {
            if (start.Day == 1 && IsLastDayOfMonth(end))
            {
                // Whole months : the same number of months before
                int months =
                    (end.Year - start.Year) * 12 + end.Month - start.Month + 1;

                DateOnly first =
                    start.AddMonths(-months);

                compareStart = first;

                compareEnd = start.AddDays(-1);
            }
            else
            {
                int days =
                    end.DayNumber - start.DayNumber + 1;

                compareEnd = start.AddDays(-1);

                compareStart = compareEnd.Value.AddDays(-(days - 1));
            }

            compareLabel = "Previous period";
        }
        else
        {
            mode = FinalAccountsCompare.None;
        }

        TrialBalanceDto? previous =
            compareStart.HasValue && compareEnd.HasValue
                ? await _trialBalance.GetTrialBalanceAsync(
                    userId,
                    DateText(compareStart.Value),
                    DateText(compareEnd.Value),
                    branchId,
                    showCancelled)
                : null;

        //=======================================================
        // Rows : income / expense ledgers, period Dr / Cr
        //=======================================================

        Dictionary<string, string> cogsLines =
            await CogsLinesAsync();

        // Direct Selling Expenses (owner 2026-11-30) : the expense
        // ledgers of the company's own invoice discounts, by their
        // Posting Setup purpose - never by a name
        HashSet<string> directSelling =
            await AppCore.Infrastructure.Platform.Accounting.DirectSellingLedgers.CodesAsync(_context);

        string SectionOfRow(TrialBalanceRowDto row)
        {
            string section =
                ProfitLossSection(row);

            return section == FinalAccountsSections.Expense
                   && directSelling.Contains(Clean(row.LedgerCode))
                ? FinalAccountsSections.DirectSelling
                : section;
        }

        List<FinalAccountsRowDto> rows =
            Merge(
                current,
                previous,
                row => row.IsNominal,
                SectionOfRow,
                (row, section) =>
                    IsIncome(section)
                        ? row.Credit - row.Debit
                        : row.Debit - row.Credit);

        foreach (FinalAccountsRowDto row in rows)
        {
            if (row.Section == FinalAccountsSections.Sales)
            {
                row.Line =
                    LineKey(row.BusinessLine);
            }
            else if (row.Section == FinalAccountsSections.Cogs)
            {
                row.Line =
                    cogsLines.GetValueOrDefault(Clean(row.GroupCode))
                    ?? cogsLines.GetValueOrDefault(Clean(row.SubGroupCode))
                    ?? LineKey(row.BusinessLine);
            }
        }

        // A period across two financial years : both added up
        var startYear =
            await YearOfAsync(start);

        var endYear =
            await YearOfAsync(end);

        bool acrossYears =
            startYear.HasValue
            && endYear.HasValue
            && startYear.Value.Start != endYear.Value.Start;

        ProfitLossDto result =
            new()
            {
                From = DateText(start),
                To = DateText(end),
                BranchId = branchId,
                BranchName = current.BranchName,
                ShowCancelled = showCancelled,
                Compare = mode,
                CompareFrom = compareStart.HasValue ? DateText(compareStart.Value) : string.Empty,
                CompareTo = compareEnd.HasValue ? DateText(compareEnd.Value) : string.Empty,
                CompareLabel = compareLabel,
                YearStart = current.YearStart,
                Message =
                    JoinMessages(
                        acrossYears
                            ? "The period runs across two financial years : the figures are the total of both."
                            : string.Empty),
                Totals = ProfitLossTotals(rows, x => x.Amount),
                CompareTotals = ProfitLossTotals(rows, x => x.CompareAmount),
                Rows = rows
            };

        return result;
    }


    private static ProfitLossTotalsDto ProfitLossTotals
    (
        List<FinalAccountsRowDto> rows,
        Func<FinalAccountsRowDto, decimal> value
    )
    {
        decimal Sum(string section) =>
            Money(rows.Where(x => x.Section == section).Sum(value));

        ProfitLossTotalsDto totals =
            new()
            {
                Sales = Sum(FinalAccountsSections.Sales),
                Cogs = Sum(FinalAccountsSections.Cogs),
                DirectSelling = Sum(FinalAccountsSections.DirectSelling),
                OtherIncome = Sum(FinalAccountsSections.OtherIncome),
                Expenses = Sum(FinalAccountsSections.Expense)
            };

        totals.GrossProfit =
            Money(totals.Sales - totals.Cogs);

        totals.ProfitAfterDirect =
            Money(totals.GrossProfit - totals.DirectSelling);

        totals.NetProfit =
            Money(totals.ProfitAfterDirect + totals.OtherIncome - totals.Expenses);

        return totals;
    }


    //===========================================================
    // Balance Sheet
    //===========================================================

    public async Task<BalanceSheetDto> GetBalanceSheetAsync
    (
        long userId,
        string? asOn,
        long branchId,
        bool showCancelled,
        string? compare
    )
    {
        DateOnly date =
            ParseDate(asOn) ?? Today();

        TrialBalanceDto current =
            await _trialBalance.GetTrialBalanceAsync(
                userId,
                DateText(date),
                DateText(date),
                branchId,
                showCancelled);

        //=======================================================
        // Comparison date
        //=======================================================

        string mode =
            Clean(compare).ToLowerInvariant();

        DateOnly? compareDate = null;

        string compareLabel = string.Empty;

        string compareMessage = string.Empty;

        if (mode == FinalAccountsCompare.LastYear)
        {
            compareDate = date.AddYears(-1);

            compareLabel = "Same date last year";
        }
        else if (mode == FinalAccountsCompare.YearEnd)
        {
            var year =
                await YearOfAsync(date);

            if (year.HasValue)
            {
                compareDate = year.Value.Start.AddDays(-1);

                compareLabel = "End of the previous financial year";
            }
            else
            {
                mode = FinalAccountsCompare.None;

                compareMessage =
                    $"No financial year holds {DateText(date)} : the end of the previous year is not known, so there is no comparison (Settings > General Settings > Financial Years).";
            }
        }
        else
        {
            mode = FinalAccountsCompare.None;
        }

        TrialBalanceDto? previous =
            compareDate.HasValue
                ? await _trialBalance.GetTrialBalanceAsync(
                    userId,
                    DateText(compareDate.Value),
                    DateText(compareDate.Value),
                    branchId,
                    showCancelled)
                : null;

        //=======================================================
        // Rows : balance-sheet ledgers by their closing
        //=======================================================

        List<FinalAccountsRowDto> rows =
            Merge(
                current,
                previous,
                row => !row.IsNominal,
                BalanceSheetSection,
                (row, section) =>
                    section == FinalAccountsSections.Asset
                        ? row.Closing
                        : -row.Closing);

        //=======================================================
        // Term : non-current asset / liability groups (Account
        // Group setting); the rest are current
        //=======================================================

        HashSet<string> nonCurrent =
            (await _context
                .Set<AccountGroupEntity>()
                .AsNoTracking()
                .Where(x => x.IsNonCurrent && !x.IsDeleted)
                .Select(x => x.GroupCode)
                .ToListAsync())
            .Select(Clean)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        foreach (FinalAccountsRowDto row in rows)
        {
            row.IsNonCurrent =
                (row.Section == FinalAccountsSections.Asset || row.Section == FinalAccountsSections.Liability)
                && nonCurrent.Contains(Clean(row.GroupCode));
        }

        BalanceSheetDto result =
            new()
            {
                AsOn = DateText(date),
                BranchId = branchId,
                BranchName = current.BranchName,
                ShowCancelled = showCancelled,
                Compare = mode,
                CompareAsOn = compareDate.HasValue ? DateText(compareDate.Value) : string.Empty,
                CompareLabel = compareLabel,
                YearStart = current.YearStart,
                RetainedEarningsCode = current.RetainedEarningsCode,
                RetainedEarningsName = current.RetainedEarningsName,
                PriorYearsResult = current.PriorYearsResult,
                Message = JoinMessages(current.Message, compareMessage),
                Totals = BalanceSheetTotals(rows, current, x => x.Amount),
                CompareTotals =
                    previous != null
                        ? BalanceSheetTotals(rows, previous, x => x.CompareAmount)
                        : new BalanceSheetTotalsDto(),
                Rows = rows
            };

        return result;
    }


    private static BalanceSheetTotalsDto BalanceSheetTotals
    (
        List<FinalAccountsRowDto> rows,
        TrialBalanceDto report,
        Func<FinalAccountsRowDto, decimal> value
    )
    {
        decimal Sum(string section) =>
            Money(rows.Where(x => x.Section == section).Sum(value));

        BalanceSheetTotalsDto totals =
            new()
            {
                Assets = Sum(FinalAccountsSections.Asset),
                Liabilities = Sum(FinalAccountsSections.Liability),
                Equity = Sum(FinalAccountsSections.Equity),

                // Income - expense not yet closed (credit = profit)
                ProfitToDate =
                    Money(-report.Rows.Where(x => x.IsNominal).Sum(x => x.Closing))
            };

        totals.LiabilitiesAndEquity =
            Money(totals.Liabilities + totals.Equity + totals.ProfitToDate);

        totals.Difference =
            Money(totals.Assets - totals.LiabilitiesAndEquity);

        return totals;
    }


    //===========================================================
    // Return on Investment
    //
    //   This period (and, compare = last-year, the same dates a
    //   year earlier) : net profit and finance costs from the
    //   Profit & Loss, the investment from the Balance Sheet on
    //   the day before From and on To, gross profit and stock by
    //   business line. The page works out the averages and the
    //   ratios.
    //===========================================================

    public async Task<ReturnOnInvestmentDto> GetReturnOnInvestmentAsync
    (
        long userId,
        string? from,
        string? to,
        long branchId,
        bool showCancelled,
        string? compare
    )
    {
        DateOnly end =
            ParseDate(to) ?? Today();

        DateOnly start =
            ParseDate(from)
            ?? (await YearOfAsync(end))?.Start
            ?? new DateOnly(end.Year, 1, 1);

        if (start > end)
        {
            (start, end) = (end, start);
        }

        // Sub groups marked Finance cost (Account Sub Group)
        var finance =
            await _context
                .Set<AccountSubGroupEntity>()
                .AsNoTracking()
                .Where(x => x.IsFinanceCost && !x.IsDeleted)
                .OrderBy(x => x.SubGroupCode)
                .Select(x => new { x.SubGroupCode, x.SubGroupName })
                .ToListAsync();

        HashSet<string> financeCodes =
            finance
                .Select(x => Clean(x.SubGroupCode))
                .Where(x => x.Length > 0)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

        Dictionary<string, string> stockLines =
            await StockLinesAsync();

        var current =
            await RoiFiguresAsync(userId, start, end, branchId, showCancelled, financeCodes, stockLines);

        string mode =
            Clean(compare).ToLowerInvariant() == FinalAccountsCompare.LastYear
                ? FinalAccountsCompare.LastYear
                : FinalAccountsCompare.None;

        RoiFiguresDto? previous =
            mode == FinalAccountsCompare.LastYear
                ? (await RoiFiguresAsync(
                    userId,
                    start.AddYears(-1),
                    end.AddYears(-1),
                    branchId,
                    showCancelled,
                    financeCodes,
                    stockLines)).Figures
                : null;

        return new ReturnOnInvestmentDto
        {
            BranchId = branchId,
            BranchName = current.BranchName,
            ShowCancelled = showCancelled,
            Compare = mode,
            CompareLabel = mode == FinalAccountsCompare.LastYear ? "Same period last year" : string.Empty,
            Message = current.Message,
            FinanceSubGroups =
                finance
                    .Select(x => $"{Clean(x.SubGroupCode)} {Clean(x.SubGroupName)}".Trim())
                    .ToList(),
            Current = current.Figures,
            Previous = previous
        };
    }


    // Inventory / work in progress account group → business line
    // (Product Categories, by code)
    private async Task<Dictionary<string, string>> StockLinesAsync()
    {
        var categories =
            await _context
                .Set<ProductCategoryEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => new { x.InventoryGroupCode, x.WipGroupCode, x.CategoryType })
                .ToListAsync();

        Dictionary<string, string> lines =
            new(StringComparer.OrdinalIgnoreCase);

        foreach (var category in categories)
        {
            string line =
                LineKey(BusinessLines.OfCategoryType(category.CategoryType));

            if (line.Length == 0)
            {
                continue;
            }

            foreach (string code in new[] { Clean(category.InventoryGroupCode), Clean(category.WipGroupCode) })
            {
                if (code.Length > 0 && !lines.ContainsKey(code))
                {
                    lines[code] = line;
                }
            }
        }

        return lines;
    }


    private async Task<(RoiFiguresDto Figures, string BranchName, string Message)> RoiFiguresAsync
    (
        long userId,
        DateOnly start,
        DateOnly end,
        long branchId,
        bool showCancelled,
        HashSet<string> financeCodes,
        Dictionary<string, string> stockLines
    )
    {
        ProfitLossDto profitLoss =
            await GetProfitLossAsync(
                userId,
                DateText(start),
                DateText(end),
                branchId,
                showCancelled,
                FinalAccountsCompare.None);

        DateOnly openingDate =
            start.AddDays(-1);

        BalanceSheetDto opening =
            await GetBalanceSheetAsync(
                userId,
                DateText(openingDate),
                branchId,
                showCancelled,
                FinalAccountsCompare.None);

        BalanceSheetDto closing =
            await GetBalanceSheetAsync(
                userId,
                DateText(end),
                branchId,
                showCancelled,
                FinalAccountsCompare.None);

        decimal financeCosts =
            Money(
                profitLoss.Rows
                    .Where(x => x.Section == FinalAccountsSections.Expense
                        && financeCodes.Contains(Clean(x.SubGroupCode)))
                    .Sum(x => x.Amount));

        decimal netProfit =
            profitLoss.Totals.NetProfit;

        // Business lines : gross profit (sales − cost of goods sold
        // of the line) and stock on both dates
        decimal LineSum(string line, string section) =>
            Money(
                profitLoss.Rows
                    .Where(x => x.Section == section && x.Line == line)
                    .Sum(x => x.Amount));

        // (Resale & Exchange : the Used Bikes Stock ledger is not a
        // Product Category group - it carries the line itself)
        string StockLine(FinalAccountsRowDto row) =>
            stockLines.GetValueOrDefault(Clean(row.GroupCode))
            ?? stockLines.GetValueOrDefault(Clean(row.SubGroupCode))
            ?? (LineKey(row.BusinessLine) == LineResale ? LineResale : string.Empty);

        decimal Stock(BalanceSheetDto sheet, string line) =>
            Money(
                sheet.Rows
                    .Where(x => x.Section == FinalAccountsSections.Asset && StockLine(x) == line)
                    .Sum(x => x.Amount));

        List<RoiLineDto> lines =
            new[] { LineBikes, LineParts, LineAccessories, LineService, LineResale }
                .Select
                (
                    line =>
                    {
                        decimal sales =
                            LineSum(line, FinalAccountsSections.Sales);

                        return new RoiLineDto
                        {
                            Line = line,
                            Sales = sales,
                            GrossProfit = Money(sales - LineSum(line, FinalAccountsSections.Cogs)),
                            OpeningStock = Stock(opening, line),
                            ClosingStock = Stock(closing, line)
                        };
                    }
                )
                .ToList();

        RoiFiguresDto figures =
            new()
            {
                From = DateText(start),
                To = DateText(end),
                NetProfit = netProfit,
                FinanceCosts = financeCosts,
                ProfitBeforeInterest = Money(netProfit + financeCosts),
                Opening = RoiBase(opening),
                Closing = RoiBase(closing),
                Lines = lines
            };

        return (figures, profitLoss.BranchName, JoinMessages(profitLoss.Message));
    }


    // The investment on the Balance Sheet date
    private static RoiBaseDto RoiBase
    (
        BalanceSheetDto sheet
    )
    {
        BalanceSheetTotalsDto t =
            sheet.Totals;

        decimal nonCurrent =
            Money(
                sheet.Rows
                    .Where(x => x.Section == FinalAccountsSections.Liability && x.IsNonCurrent)
                    .Sum(x => x.Amount));

        decimal equity =
            Money(t.Equity + t.ProfitToDate);

        return new RoiBaseDto
        {
            Date = sheet.AsOn,
            Equity = equity,
            NonCurrentLiabilities = nonCurrent,
            CurrentLiabilities = Money(t.Liabilities - nonCurrent),
            TotalAssets = t.Assets,
            CapitalEmployed = Money(equity + nonCurrent)
        };
    }
}
