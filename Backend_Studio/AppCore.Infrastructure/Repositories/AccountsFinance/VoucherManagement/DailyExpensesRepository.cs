//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement.DailyExpenses;
using AppCore.Application.Platform.Accounting;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.Settings.AccountSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;

using DailyExpensesEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.DailyExpenses;

using DailyExpenseLinesEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.DailyExpenseLines;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.AccountsFinance.VoucherManagement;


//===============================================================
// Daily Expenses (hand-written page, owner 2026-12-02; NEVER run
// Code Sync; tables made by DailyExpenses_Engine.sql)
//
// The small daily costs of a branch :
//   - expense heads only : General Ledgers whose Account Class has
//     the Statement Type Expense (by setting, never by name)
//   - always paid from the branch's Petty Cash : the cash account
//     of the branch with the Petty Cash tick (Cash Accounts). A
//     branch without one cannot use the page.
//   - Draft -> Posted : Approve posts the journal at once
//       Dr each expense head (debit lines first)
//       Cr the Petty Cash (one line)
//   - an entry cannot spend more than is in the Petty Cash
//   - Cancel (posted) : the journal is reversed
// Whole taka.
//===============================================================

public class DailyExpensesRepository
    : IDailyExpensesRepository
{
    // The most heads on one entry
    private const int MaxLines = 30;

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    public DailyExpensesRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherPostingService posting)
    {
        _context = context;
        _numbers = numbers;
        _posting = posting;
    }

    private static string Taka(decimal value) =>
        value.ToString("#,0", CultureInfo.InvariantCulture);

    private static string Day(DateOnly date) =>
        date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    // Business date : Bangladesh time
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static decimal Whole(decimal value) =>
        Math.Round(value, 0, MidpointRounding.AwayFromZero);

    // One line, the first letter capital (owner 2026-11-27)
    private static string Sentence(string? text, int length)
    {
        string clean = string.Join(" ", (text ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        if (clean.Length > length)
        {
            clean = clean.Substring(0, length);
        }

        return clean.Length > 0 && char.IsLower(clean[0])
            ? char.ToUpper(clean[0], CultureInfo.InvariantCulture) + clean.Substring(1)
            : clean;
    }

    private void AddHistory
    (
        DailyExpensesEntity expense,
        string type,
        string title,
        string description,
        long userId,
        string userName
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = DailyExpenseHistory.Module,
                EntityName = DailyExpenseHistory.Entity,
                EntityId = expense.DailyExpenseId,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = description,
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = DateTime.UtcNow
            });
    }

    private async Task<DailyExpensesEntity> DraftAsync(long dailyExpenseId, string what)
    {
        DailyExpensesEntity expense =
            await _context.Set<DailyExpensesEntity>()
                .FirstOrDefaultAsync(x => x.DailyExpenseId == dailyExpenseId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The expense entry was not found.");

        if (expense.Status != DailyExpenseStatuses.Draft)
        {
            throw new InvalidOperationException(
                expense.Status == DailyExpenseStatuses.Cancelled
                    ? $"{expense.ExpenseNo} is cancelled : it cannot be {what}."
                    : $"{expense.ExpenseNo} is already approved and posted : it cannot be {what}.");
        }

        return expense;
    }


    //===========================================================
    // The Petty Cash of a branch : the active cash account of the
    // branch with the Petty Cash tick. Block : why the page
    // cannot be used.
    //===========================================================

    private sealed record PettyCash(string BranchName, string Code, string Name, string Block);

    private async Task<PettyCash> PettyCashAsync(long branchId)
    {
        string branchName =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsDeleted)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        if (branchName.Length == 0)
        {
            return new PettyCash(string.Empty, string.Empty, string.Empty, "The working branch was not found : choose the branch again.");
        }

        string key = branchName.Trim().ToUpper();

        var account =
            await _context.Set<CashAccounts>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status && x.IsPettyCash && (x.Branch ?? string.Empty).Trim().ToUpper() == key)
                .OrderBy(x => x.CashAccountCode)
                .Select(x => new { x.CashAccountCode, x.CashAccountName, x.DisplayName })
                .FirstOrDefaultAsync();

        if (account == null)
        {
            return new PettyCash(
                branchName,
                string.Empty,
                string.Empty,
                $"{branchName} has no Petty Cash account : Daily Expenses cannot be used. Tick Petty Cash on one cash account of the branch (Settings > Cash Accounts).");
        }

        return new PettyCash(
            branchName,
            account.CashAccountCode,
            string.IsNullOrWhiteSpace(account.DisplayName) ? account.CashAccountName : account.DisplayName,
            string.Empty);
    }

    // What is in a ledger now (the books)
    private async Task<decimal> BalanceAsync(string ledgerCode)
    {
        if (ledgerCode.Length == 0)
        {
            return 0m;
        }

        return
            await _context.Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => x.LedgerCode == ledgerCode)
                .SumAsync(x => (decimal?)(x.Debit - x.Credit))
            ?? 0m;
    }


    //===========================================================
    // Expense heads : active General Ledgers of an Account Class
    // whose Statement Type is Expense
    //===========================================================

    private async Task<List<DailyExpenseHeadDto>> HeadsAsync()
    {
        var rows =
            await
            (
                from ledger in _context.Set<GeneralLedgers>().AsNoTracking()
                join accountClass in _context.Set<AccountClass>().AsNoTracking()
                    on ledger.AccountClassId equals accountClass.AccountClassId
                where !ledger.IsDeleted
                      && ledger.IsActive
                      && !accountClass.IsDeleted
                      && accountClass.StatementType == StatementTypes.Expense
                orderby ledger.LedgerName
                select new { ledger.LedgerCode, ledger.LedgerName }
            )
            .ToListAsync();

        return rows
            .Select(x => new DailyExpenseHeadDto
            {
                LedgerCode = x.LedgerCode,
                LedgerName = x.LedgerName,
                Label = $"{x.LedgerName} - {x.LedgerCode}"
            })
            .ToList();
    }


    //===========================================================
    // The page
    //===========================================================

    // Shown on the Add form before the save (owner 2026-12-02) :
    // nothing is reserved, the number taken on save may be higher
    // when another computer saves first
    public async Task<string> PeekNoAsync(long branchId, string? date)
    {
        if (!DateOnly.TryParseExact((date ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly day))
        {
            day = Today();
        }

        try
        {
            return (await _numbers.PeekAsync(VoucherTypes.DailyExpense, branchId, day)).VoucherNo;
        }
        catch (InvalidOperationException)
        {
            // no open financial year for the date : said on save
            return string.Empty;
        }
    }

    public async Task<DailyExpensesPageDto> GetPageAsync(long branchId)
    {
        PettyCash petty = await PettyCashAsync(branchId);

        List<DailyExpensesEntity> expenses =
            await _context.Set<DailyExpensesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.BranchId == branchId)
                .OrderByDescending(x => x.ExpenseDate)
                .ThenByDescending(x => x.DailyExpenseId)
                .ToListAsync();

        List<long> ids = expenses.Select(x => x.DailyExpenseId).ToList();

        ILookup<long, DailyExpenseLinesEntity> linesOf =
            (await _context.Set<DailyExpenseLinesEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.DailyExpenseId))
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .ToLookup(x => x.DailyExpenseId);

        return new DailyExpensesPageDto
        {
            Today = Day(Today()),
            BranchId = branchId,
            BranchName = petty.BranchName,
            BlockMessage = petty.Block,
            PettyCashCode = petty.Code,
            PettyCashName = petty.Name,
            PettyCashBalance = await BalanceAsync(petty.Code),
            Heads = await HeadsAsync(),
            Expenses =
                expenses
                    .Select(
                        x =>
                            new DailyExpenseRowDto
                            {
                                DailyExpenseId = x.DailyExpenseId,
                                PublicId = x.PublicId,
                                ExpenseNo = x.ExpenseNo,
                                ExpenseDate = Day(x.ExpenseDate),
                                PettyCashName = x.PettyCashName,
                                TotalAmount = x.TotalAmount,
                                Narration = x.Narration,
                                Heads = string.Join(", ", linesOf[x.DailyExpenseId].Select(l => l.LedgerName).Distinct()),
                                Status = x.Status,
                                ApprovedDate =
                                    x.ApprovedDate is DateTime approved
                                        ? Day(DateOnly.FromDateTime(approved.AddHours(6)))
                                        : string.Empty,
                                CancelReason = x.CancelReason,
                                CancelledDate =
                                    x.CancelledDate is DateTime cancelled
                                        ? Day(DateOnly.FromDateTime(cancelled.AddHours(6)))
                                        : string.Empty,
                                Lines =
                                    linesOf[x.DailyExpenseId]
                                        .Select(l => new DailyExpenseLineDto
                                        {
                                            LedgerCode = l.LedgerCode,
                                            LedgerName = l.LedgerName,
                                            Amount = l.Amount,
                                            SpentOn = l.SpentOn
                                        })
                                        .ToList()
                            })
                    .ToList()
        };
    }


    //===========================================================
    // What the form gave -> the entry and its lines (checked)
    //===========================================================

    private async Task<List<DailyExpenseLinesEntity>> FillAsync
    (
        DailyExpensesEntity expense,
        SaveDailyExpenseDto dto,
        long branchId
    )
    {
        if (branchId <= 0)
        {
            throw new InvalidOperationException("Choose the working branch first.");
        }

        PettyCash petty = await PettyCashAsync(branchId);

        if (petty.Block.Length > 0)
        {
            throw new InvalidOperationException(petty.Block);
        }

        if (!DateOnly.TryParseExact(dto.ExpenseDate ?? string.Empty, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException("Give the date of the expense.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The date cannot be in the future.");
        }

        // Fails here when the financial year of the date is not open
        await _numbers.ResolvePeriodAsync(branchId, date);

        List<DailyExpenseLineDto> given =
            (dto.Lines ?? new List<DailyExpenseLineDto>())
                .Where(x => !string.IsNullOrWhiteSpace(x.LedgerCode) || x.Amount != 0m)
                .ToList();

        if (given.Count == 0)
        {
            throw new InvalidOperationException("Add at least one expense head with its amount.");
        }

        if (given.Count > MaxLines)
        {
            throw new InvalidOperationException($"One entry can have {MaxLines} expense heads at most.");
        }

        Dictionary<string, string> heads =
            (await HeadsAsync()).ToDictionary(x => x.LedgerCode, x => x.LedgerName, StringComparer.OrdinalIgnoreCase);

        List<DailyExpenseLinesEntity> lines = new();

        int lineNo = 0;

        foreach (DailyExpenseLineDto row in given)
        {
            lineNo++;

            string code = (row.LedgerCode ?? string.Empty).Trim();

            if (code.Length == 0)
            {
                throw new InvalidOperationException($"Line {lineNo} : pick the expense head.");
            }

            if (!heads.TryGetValue(code, out string? name))
            {
                throw new InvalidOperationException($"Line {lineNo} : {code} is not an active expense head. Only expense heads can be used on Daily Expenses.");
            }

            if (row.Amount != Whole(row.Amount))
            {
                throw new InvalidOperationException($"Line {lineNo} ({name}) : the amount must be in whole taka.");
            }

            if (row.Amount <= 0m)
            {
                throw new InvalidOperationException($"Line {lineNo} ({name}) : give the amount.");
            }

            string spentOn = Sentence(row.SpentOn, 200);

            if (spentOn.Length == 0)
            {
                throw new InvalidOperationException($"Line {lineNo} ({name}) : write what the money was spent on.");
            }

            lines.Add(
                new DailyExpenseLinesEntity
                {
                    LineNo = lineNo,
                    LedgerCode = code,
                    LedgerName = name,
                    Amount = row.Amount,
                    SpentOn = spentOn
                });
        }

        expense.ExpenseDate = date;
        expense.BranchId = branchId;
        expense.PettyCashCode = petty.Code;
        expense.PettyCashName = petty.Name;
        expense.TotalAmount = lines.Sum(x => x.Amount);
        expense.Narration = Sentence(dto.Narration, 500);

        return lines;
    }

    private static string Summary(DailyExpensesEntity expense, int heads) =>
        $"{heads} {(heads == 1 ? "head" : "heads")}, total Tk {Taka(expense.TotalAmount)} from {expense.PettyCashName}";


    //===========================================================
    // Draft : add / change / delete
    //===========================================================

    public async Task<long> CreateAsync
    (
        SaveDailyExpenseDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new SaveDailyExpenseDto();

        DailyExpensesEntity expense =
            new()
            {
                Status = DailyExpenseStatuses.Draft,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        List<DailyExpenseLinesEntity> lines = await FillAsync(expense, dto, branchId);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // The number is taken when the draft is saved
        expense.ExpenseNo = (await _numbers.NextAsync(VoucherTypes.DailyExpense, expense.BranchId, expense.ExpenseDate)).VoucherNo;

        _context.Set<DailyExpensesEntity>().Add(expense);

        await _context.SaveChangesAsync();

        foreach (DailyExpenseLinesEntity line in lines)
        {
            line.DailyExpenseId = expense.DailyExpenseId;
        }

        _context.Set<DailyExpenseLinesEntity>().AddRange(lines);

        AddHistory(
            expense,
            "Create",
            "Daily Expense Created",
            $"Draft {expense.ExpenseNo} : {Summary(expense, lines.Count)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return expense.DailyExpenseId;
    }

    public async Task UpdateAsync
    (
        long dailyExpenseId,
        SaveDailyExpenseDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new SaveDailyExpenseDto();

        DailyExpensesEntity expense = await DraftAsync(dailyExpenseId, "changed");

        if (expense.BranchId != branchId)
        {
            throw new InvalidOperationException($"{expense.ExpenseNo} belongs to another branch : it cannot be changed from here.");
        }

        DateOnly oldDate = expense.ExpenseDate;

        List<DailyExpenseLinesEntity> lines = await FillAsync(expense, dto, branchId);

        // The number carries the month : a draft keeps its month
        if (oldDate.Year != expense.ExpenseDate.Year || oldDate.Month != expense.ExpenseDate.Month)
        {
            throw new InvalidOperationException($"{expense.ExpenseNo} is of {oldDate:MMM yyyy} : the date must stay in that month. For another month delete this draft and add a new entry.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        _context.Set<DailyExpenseLinesEntity>().RemoveRange(
            await _context.Set<DailyExpenseLinesEntity>()
                .Where(x => x.DailyExpenseId == expense.DailyExpenseId)
                .ToListAsync());

        foreach (DailyExpenseLinesEntity line in lines)
        {
            line.DailyExpenseId = expense.DailyExpenseId;
        }

        _context.Set<DailyExpenseLinesEntity>().AddRange(lines);

        expense.ModifiedBy = userId;
        expense.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            expense,
            "Update",
            "Daily Expense Changed",
            $"Draft {expense.ExpenseNo} : {Summary(expense, lines.Count)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task DeleteAsync
    (
        long dailyExpenseId,
        long userId,
        string userName
    )
    {
        DailyExpensesEntity expense = await DraftAsync(dailyExpenseId, "deleted");

        expense.IsDeleted = true;
        expense.ModifiedBy = userId;
        expense.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            expense,
            "Delete",
            "Daily Expense Deleted",
            $"Draft {expense.ExpenseNo} (total Tk {Taka(expense.TotalAmount)}) deleted.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Approve : Draft -> Posted, the journal at once
    //   Dr each expense head / Cr the Petty Cash
    //===========================================================

    public async Task ApproveAsync
    (
        long dailyExpenseId,
        long userId,
        string userName
    )
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        DailyExpensesEntity expense = await DraftAsync(dailyExpenseId, "approved again");

        // The Petty Cash of the branch as it is today
        PettyCash petty = await PettyCashAsync(expense.BranchId);

        if (petty.Block.Length > 0)
        {
            throw new InvalidOperationException(petty.Block);
        }

        expense.PettyCashCode = petty.Code;
        expense.PettyCashName = petty.Name;

        List<DailyExpenseLinesEntity> lines =
            await _context.Set<DailyExpenseLinesEntity>()
                .Where(x => x.DailyExpenseId == expense.DailyExpenseId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        if (lines.Count == 0)
        {
            throw new InvalidOperationException($"{expense.ExpenseNo} has no expense head.");
        }

        // Every head is still an active expense head
        HashSet<string> heads =
            (await HeadsAsync()).Select(x => x.LedgerCode).ToHashSet(StringComparer.OrdinalIgnoreCase);

        DailyExpenseLinesEntity? gone = lines.FirstOrDefault(x => !heads.Contains(x.LedgerCode));

        if (gone != null)
        {
            throw new InvalidOperationException($"{gone.LedgerName} ({gone.LedgerCode}) is not an active expense head any more : change the draft.");
        }

        decimal total = lines.Sum(x => x.Amount);

        expense.TotalAmount = total;

        // The Petty Cash cannot be overspent
        decimal balance = await BalanceAsync(petty.Code);

        if (total > balance)
        {
            throw new InvalidOperationException(
                $"{petty.Name} has Tk {Taka(balance)} only; Tk {Taka(total)} cannot be spent. Send money to the Petty Cash first (Fund Transfer).");
        }

        // Fails here when the financial year of the date is not open
        await _numbers.ResolvePeriodAsync(expense.BranchId, expense.ExpenseDate);

        string narration =
            expense.Narration.Length > 0
                ? expense.Narration
                : $"Daily expenses paid from {petty.Name}";

        // Debit lines first, then the one credit (n : 1)
        List<VoucherPostingLine> posting =
            lines
                .Select(x => new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = x.LedgerCode,
                    Debit = x.Amount,
                    Narration = x.SpentOn
                })
                .ToList();

        posting.Add(
            new VoucherPostingLine
            {
                GroupNo = 1,
                LedgerCode = petty.Code,
                Credit = total,
                Narration = narration
            });

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.DailyExpense,
                VoucherId = expense.DailyExpenseId,
                VoucherNo = expense.ExpenseNo,
                VoucherDate = expense.ExpenseDate,
                BranchId = expense.BranchId,
                Narration = narration,
                Lines = posting
            },
            userId);

        DateTime now = DateTime.UtcNow;

        expense.Status = DailyExpenseStatuses.Posted;
        expense.ApprovedBy = userId;
        expense.ApprovedDate = now;
        expense.ModifiedBy = userId;
        expense.ModifiedDate = now;

        AddHistory(
            expense,
            "Approve",
            "Daily Expense Approved",
            $"{expense.ExpenseNo} approved and posted : {Summary(expense, lines.Count)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    //===========================================================
    // Cancel of a posted entry : the journal is reversed
    //===========================================================

    public async Task CancelAsync
    (
        long dailyExpenseId,
        string? reason,
        long userId,
        string userName
    )
    {
        string why = Sentence(reason, 300);

        if (why.Length == 0)
        {
            throw new InvalidOperationException("Give the reason.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        DailyExpensesEntity expense =
            await _context.Set<DailyExpensesEntity>()
                .FirstOrDefaultAsync(x => x.DailyExpenseId == dailyExpenseId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The expense entry was not found.");

        if (expense.Status != DailyExpenseStatuses.Posted)
        {
            throw new InvalidOperationException(
                expense.Status == DailyExpenseStatuses.Cancelled
                    ? $"{expense.ExpenseNo} is cancelled already."
                    : $"{expense.ExpenseNo} is a draft : delete it instead.");
        }

        DateOnly today = Today();

        DateOnly date = today < expense.ExpenseDate ? expense.ExpenseDate : today;

        if (await _posting.IsPostedAsync(expense.ExpenseNo))
        {
            await _posting.ReverseAsync(expense.ExpenseNo, date, why, userId);
        }

        DateTime now = DateTime.UtcNow;

        expense.Status = DailyExpenseStatuses.Cancelled;
        expense.CancelReason = why;
        expense.CancelledBy = userId;
        expense.CancelledDate = now;
        expense.ModifiedBy = userId;
        expense.ModifiedDate = now;

        AddHistory(
            expense,
            "Cancel",
            "Daily Expense Cancelled",
            $"{expense.ExpenseNo} (total Tk {Taka(expense.TotalAmount)}) cancelled : the journal is reversed, the money is back in {expense.PettyCashName}. {why}",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
