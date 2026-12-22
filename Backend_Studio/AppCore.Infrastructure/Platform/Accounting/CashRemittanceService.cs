//===============================================================
// Daily Cash Remittance (owner 2026-12-02) - hand-written (MANUAL)
//
// CashRemittanceRules : where a branch's cash stands (read only,
//   used by the sales pages' guard and by the service).
// CashRemittanceService : the button / pop-up of a sales list and
//   Transfer Now (a Fund Transfer branch cash -> Central Cash).
//
// The figures come from the books (VoucherEntries) and the posted
// Fund Transfers, never from names :
//   branch cash   = active Cash Accounts of the branch that are
//                   Collection accounts and not the Central Cash
//   balance       = debit - credit of those ledgers
//   carried       = the same, of the days before today
//   remitted      = posted Fund Transfers from those ledgers to the
//                   Central Cash, dated today or later
//   unremitted    = carried - remitted (never under 0)
//   blocked       = switch ON and unremitted > the float
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.CashRemittance;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Domain.Common;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using CashAccountsEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.CashAccounts;

using FundTransferEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.FundTransfer;

using FundTransferLinesEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.FundTransferLines;

using SystemConfigurationsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;

using UserProfileEntity =
    AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile;

using SalesInvoicesMbEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb;

using SalesInvoicesSpEntity =
    AppCore.Domain.Entities.SalesOperations.SparePartsLubricantSales.SalesInvoicesSp;

using SalesInvoicesAcEntity =
    AppCore.Domain.Entities.SalesOperations.AccessoriesSales.SalesInvoicesAc;

namespace AppCore.Infrastructure.Platform.Accounting;


//===============================================================
// Where the branch's cash stands
//===============================================================

public class CashRemittancePosition
{
    public string BranchName { get; set; } = string.Empty;

    public bool SwitchOn { get; set; }

    public decimal FloatAmount { get; set; }

    public string CentralCode { get; set; } = string.Empty;

    public string CentralName { get; set; } = string.Empty;

    public List<CashRemittanceAccountDto> Accounts { get; set; } = new();

    public decimal Balance { get; set; }

    public decimal RemittedToday { get; set; }

    public decimal Unremitted { get; set; }

    public DateOnly? UnremittedDate { get; set; }

    public bool Blocked { get; set; }

    public string Message { get; set; } = string.Empty;
}


public static class CashRemittanceRules
{
    private const string DateFormat =
        "yyyy-MM-dd";

    private static readonly TimeZoneInfo BusinessZone =
        FindBusinessZone();


    private static TimeZoneInfo FindBusinessZone()
    {
        foreach (string id in new[] { "Asia/Dhaka", "Bangladesh Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }
        }

        return TimeZoneInfo.Local;
    }


    // Business date (Bangladesh time), as the sales pages use
    public static DateOnly BusinessToday()
    {
        return DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                BusinessZone));
    }


    public static string DateText
    (
        DateOnly date
    )
    {
        return date.ToString(DateFormat, CultureInfo.InvariantCulture);
    }


    private static string Key
    (
        string? text
    )
    {
        return (text ?? string.Empty).Trim().ToUpperInvariant();
    }


    //===========================================================
    // The guard of the sales pages : "" = sell, else the message.
    // Switch OFF : one small read, nothing else.
    //===========================================================

    public static async Task<string> BlockTextAsync
    (
        AppDbContext context,
        long branchId,
        string pageType,
        DateOnly today
    )
    {
        string code =
            CashRemittanceSwitches.For(pageType);

        if (code.Length == 0 || branchId <= 0)
        {
            return string.Empty;
        }

        bool on =
            await context
                .Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .AnyAsync(x => x.ConfigurationCode == code && !x.IsDeleted && x.IsEnabled);

        if (!on)
        {
            return string.Empty;
        }

        CashRemittancePosition position =
            await PositionAsync(context, branchId, pageType, today);

        return position.Blocked
            ? position.Message
            : string.Empty;
    }


    //===========================================================
    // Position
    //===========================================================

    public static async Task<CashRemittancePosition> PositionAsync
    (
        AppDbContext context,
        long branchId,
        string pageType,
        DateOnly today
    )
    {
        CashRemittancePosition result =
            new();

        result.BranchName =
            await context
                .Set<BranchesEntity>()
                .AsNoTracking()
                .Where(x => x.BranchId == branchId)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        //=======================================================
        // The page's switch : ON / OFF, Value = the float (Tk)
        //=======================================================

        string code =
            CashRemittanceSwitches.For(pageType);

        var row =
            code.Length == 0
                ? null
                : await context
                    .Set<SystemConfigurationsEntity>()
                    .AsNoTracking()
                    .Where(x => x.ConfigurationCode == code && !x.IsDeleted)
                    .Select(x => new { x.IsEnabled, x.Value })
                    .FirstOrDefaultAsync();

        result.SwitchOn =
            row != null && row.IsEnabled;

        if (row != null
            && decimal.TryParse(
                (row.Value ?? string.Empty).Trim(),
                NumberStyles.Number,
                CultureInfo.InvariantCulture,
                out decimal tk)
            && tk > 0m)
        {
            result.FloatAmount = decimal.Round(tk, 2, MidpointRounding.AwayFromZero);
        }

        //=======================================================
        // Cash accounts : the Central Cash and the branch's own
        //=======================================================

        var accounts =
            await context
                .Set<CashAccountsEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status)
                .Select(x => new
                {
                    x.CashAccountCode,
                    x.CashAccountName,
                    x.DisplayName,
                    x.Branch,
                    x.CollectionAccount,
                    x.IsCentralCash
                })
                .ToListAsync();

        var central =
            accounts
                .Where(x => x.IsCentralCash)
                .OrderBy(x => x.CashAccountCode)
                .FirstOrDefault();

        if (central != null)
        {
            result.CentralCode = central.CashAccountCode;

            result.CentralName =
                string.IsNullOrWhiteSpace(central.DisplayName)
                    ? central.CashAccountName
                    : central.DisplayName;
        }

        string branchKey =
            Key(result.BranchName);

        var own =
            accounts
                .Where(x => !x.IsCentralCash && x.CollectionAccount && Key(x.Branch) == branchKey)
                .OrderBy(x => x.CashAccountCode)
                .ToList();

        List<string> codes =
            own.Select(x => x.CashAccountCode).ToList();

        if (codes.Count == 0)
        {
            result.Message =
                $"{result.BranchName} has no cash collection account (Cash Accounts).";

            return result;
        }

        //=======================================================
        // The books
        //=======================================================

        var entries =
            await context
                .Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => codes.Contains(x.LedgerCode))
                .GroupBy(x => new { x.LedgerCode, x.VoucherDate })
                .Select(g => new
                {
                    g.Key.LedgerCode,
                    g.Key.VoucherDate,
                    Debit = g.Sum(x => x.Debit),
                    Credit = g.Sum(x => x.Credit)
                })
                .ToListAsync();

        foreach (var account in own)
        {
            decimal balance =
                entries
                    .Where(x => x.LedgerCode == account.CashAccountCode)
                    .Sum(x => x.Debit - x.Credit);

            result.Accounts.Add(
                new CashRemittanceAccountDto
                {
                    LedgerCode = account.CashAccountCode,
                    LedgerName = string.IsNullOrWhiteSpace(account.DisplayName)
                        ? account.CashAccountName
                        : account.DisplayName,
                    Balance = balance
                });
        }

        result.Balance =
            result.Accounts.Sum(x => x.Balance);

        decimal carried =
            entries
                .Where(x => x.VoucherDate < today)
                .Sum(x => x.Debit - x.Credit);

        // The last day cash came in before today (for the message)
        DateOnly? lastDay =
            entries
                .Where(x => x.VoucherDate < today && x.Debit > 0m)
                .Select(x => (DateOnly?)x.VoucherDate)
                .DefaultIfEmpty(null)
                .Max();

        //=======================================================
        // Sent to the Central Cash today or later
        //=======================================================

        decimal remittedSince = 0m;

        if (result.CentralCode.Length > 0)
        {
            string centralCode =
                result.CentralCode;

            var sent =
                await
                (
                    from header in context.Set<FundTransferEntity>().AsNoTracking()
                    join line in context.Set<FundTransferLinesEntity>().AsNoTracking()
                        on header.FundTransferId equals line.FundTransferId
                    where !header.IsDeleted
                          && header.Status == VoucherStatuses.Posted
                          && header.VoucherDate >= today
                          && line.Side == "From"
                          && codes.Contains(line.LedgerCode)
                          && context.Set<FundTransferLinesEntity>().Any(
                              to => to.FundTransferId == header.FundTransferId
                                    && to.Side == "To"
                                    && to.LedgerCode == centralCode)
                    select new { header.VoucherDate, line.Amount }
                )
                .ToListAsync();

            remittedSince =
                sent.Sum(x => x.Amount);

            result.RemittedToday =
                sent.Where(x => x.VoucherDate == today).Sum(x => x.Amount);
        }

        result.Unremitted =
            Math.Max(0m, carried - remittedSince);

        result.UnremittedDate =
            result.Unremitted > 0m ? lastDay : null;

        //=======================================================
        // Blocked ?
        //=======================================================

        if (result.CentralCode.Length == 0)
        {
            result.Message =
                "No Central Cash account yet : tick Central Cash on one cash account (Cash Accounts).";
        }
        else if (result.SwitchOn && result.Unremitted > result.FloatAmount)
        {
            result.Blocked = true;

            string day =
                result.UnremittedDate.HasValue
                    ? result.UnremittedDate.Value.ToString("dd-MMM-yyyy", CultureInfo.InvariantCulture)
                    : "the earlier days";

            result.Message =
                $"Remit the cash of {day} to the Central Cash first ({result.Unremitted:N2} of {result.BranchName} is not sent"
                + (result.FloatAmount > 0m ? $"; {result.FloatAmount:N2} may stay" : string.Empty)
                + "), then start fresh.";
        }

        return result;
    }
}


//===============================================================
// The service
//===============================================================

public class CashRemittanceService : ICashRemittanceService
{
    private readonly AppDbContext _context;

    private readonly IFundTransferRepository _fundTransfers;


    public CashRemittanceService(
        AppDbContext context,
        IFundTransferRepository fundTransfers)
    {
        _context = context;
        _fundTransfers = fundTransfers;
    }


    //===========================================================
    // Status : the button and the pop-up
    //===========================================================

    public async Task<CashRemittanceStatusDto> StatusAsync
    (
        long branchId,
        string pageType
    )
    {
        DateOnly today =
            CashRemittanceRules.BusinessToday();

        CashRemittancePosition position =
            await CashRemittanceRules.PositionAsync(_context, branchId, pageType, today);

        CashRemittanceStatusDto result =
            new()
            {
                BranchId = branchId,
                BranchName = position.BranchName,
                Today = CashRemittanceRules.DateText(today),
                SwitchOn = position.SwitchOn,
                FloatAmount = position.FloatAmount,
                CentralCashCode = position.CentralCode,
                CentralCashName = position.CentralName,
                Accounts = position.Accounts,
                Balance = position.Balance,
                RemittedToday = position.RemittedToday,
                Unremitted = position.Unremitted,
                UnremittedDate = position.UnremittedDate.HasValue
                    ? CashRemittanceRules.DateText(position.UnremittedDate.Value)
                    : string.Empty,
                Blocked = position.Blocked,
                Message = position.Message
            };

        List<string> codes =
            position.Accounts.Select(x => x.LedgerCode).ToList();

        if (codes.Count == 0)
        {
            return result;
        }

        //=======================================================
        // Today's cash : the Receipt Vouchers' debit lines on the
        // branch cash (a receipt cancelled today comes off)
        //=======================================================

        var receipts =
            await _context
                .Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => codes.Contains(x.LedgerCode)
                            && x.VoucherDate == today
                            && x.VoucherType == VoucherTypes.Receipt)
                .Select(x => new { x.ReferenceNo, x.PostedBy, x.Debit, x.Credit, x.IsReversal })
                .ToListAsync();

        var rows =
            receipts
                .Select(x => new
                {
                    Reference = (x.ReferenceNo ?? string.Empty).Trim().ToUpperInvariant(),
                    x.PostedBy,
                    Amount = x.IsReversal ? -x.Credit : x.Debit
                })
                .Where(x => x.Amount != 0m)
                .ToList();

        result.CollectedToday =
            rows.Sum(x => x.Amount);

        if (rows.Count == 0)
        {
            return result;
        }

        // By source (the reference's document type)
        result.BySource =
            rows
                .GroupBy(x => SourceOf(x.Reference))
                .Select(g => new CashRemittancePartDto { Label = g.Key, Amount = g.Sum(x => x.Amount) })
                .Where(x => x.Amount != 0m)
                .OrderByDescending(x => x.Amount)
                .ToList();

        // By the user who took the cash
        List<long> userIds =
            rows.Select(x => x.PostedBy).Distinct().ToList();

        var users =
            await _context
                .Set<UserProfileEntity>()
                .AsNoTracking()
                .Where(x => userIds.Contains(x.UserProfileId))
                .Select(x => new { x.UserProfileId, x.DisplayName, x.FullName, x.UserName })
                .ToListAsync();

        string UserName(long id)
        {
            var user =
                users.FirstOrDefault(x => x.UserProfileId == id);

            return user == null
                ? "User " + id.ToString(CultureInfo.InvariantCulture)
                : !string.IsNullOrWhiteSpace(user.DisplayName)
                    ? user.DisplayName
                    : !string.IsNullOrWhiteSpace(user.FullName)
                        ? user.FullName
                        : user.UserName ?? string.Empty;
        }

        result.ByUser =
            rows
                .GroupBy(x => UserName(x.PostedBy))
                .Select(g => new CashRemittancePartDto { Label = g.Key, Amount = g.Sum(x => x.Amount) })
                .Where(x => x.Amount != 0m)
                .OrderByDescending(x => x.Amount)
                .ToList();

        // By the Sales Person of the invoice (a due collection :
        // the Sales Person of its invoice)
        List<string> references =
            rows.Select(x => x.Reference).Where(x => x.Length > 0).Distinct().ToList();

        Dictionary<string, string> persons =
            new(StringComparer.OrdinalIgnoreCase);

        foreach (var pair in await _context.Set<SalesInvoicesMbEntity>().AsNoTracking()
                     .Where(x => references.Contains(x.InvoiceNo))
                     .Select(x => new { x.InvoiceNo, x.SalesPersonName })
                     .ToListAsync())
        {
            persons[pair.InvoiceNo] = pair.SalesPersonName ?? string.Empty;
        }

        foreach (var pair in await _context.Set<SalesInvoicesSpEntity>().AsNoTracking()
                     .Where(x => references.Contains(x.InvoiceNo))
                     .Select(x => new { x.InvoiceNo, x.SalesPersonName })
                     .ToListAsync())
        {
            persons[pair.InvoiceNo] = pair.SalesPersonName ?? string.Empty;
        }

        foreach (var pair in await _context.Set<SalesInvoicesAcEntity>().AsNoTracking()
                     .Where(x => references.Contains(x.InvoiceNo))
                     .Select(x => new { x.InvoiceNo, x.SalesPersonName })
                     .ToListAsync())
        {
            persons[pair.InvoiceNo] = pair.SalesPersonName ?? string.Empty;
        }

        string PersonOf(string reference)
        {
            if (persons.TryGetValue(reference, out string? name))
            {
                return string.IsNullOrWhiteSpace(name)
                    ? "No Sales Person"
                    : name.Trim();
            }

            return SourceOf(reference) == "Workshop Sale"
                ? "Workshop"
                : SourceOf(reference) == "Cafe Sale"
                    ? "Service Cafe"
                    : "Other Receipts";
        }

        result.BySalesPerson =
            rows
                .GroupBy(x => PersonOf(x.Reference))
                .Select(g => new CashRemittancePartDto { Label = g.Key, Amount = g.Sum(x => x.Amount) })
                .Where(x => x.Amount != 0m)
                .OrderByDescending(x => x.Amount)
                .ToList();

        return result;
    }


    // The document type in front of a reference number
    private static string SourceOf
    (
        string reference
    )
    {
        int dash =
            reference.IndexOf('-');

        string type =
            dash > 0 ? reference.Substring(0, dash) : reference;

        return type switch
        {
            "SIMB" => "Motor Bike Sale",
            "SISP" => "Counter Sale",
            "SVI" => "Workshop Sale",
            "SICF" => "Cafe Sale",
            "SIAC" => "Accessories Sale",
            "BKMB" or "BKSP" or "BKAC" => "Booking Advance",
            _ => "Other Receipts"
        };
    }


    //===========================================================
    // Transfer Now : Fund Transfer branch cash -> Central Cash,
    // saved, approved and posted at once. Never more than the
    // cash ledger's balance.
    //===========================================================

    public async Task<CashRemittedDto> RemitAsync
    (
        RemitCashDto dto,
        long userId
    )
    {
        if (dto == null || dto.BranchId <= 0)
        {
            throw new InvalidOperationException(
                "The branch is required.");
        }

        if (dto.Amount <= 0m || !Taka.IsWhole(dto.Amount))
        {
            throw new InvalidOperationException(
                "The amount must be in whole taka and more than 0.");
        }

        DateOnly today =
            CashRemittanceRules.BusinessToday();

        CashRemittancePosition position =
            await CashRemittanceRules.PositionAsync(_context, dto.BranchId, string.Empty, today);

        if (position.CentralCode.Length == 0)
        {
            throw new InvalidOperationException(
                "No Central Cash account yet : tick Central Cash on one cash account (Cash Accounts).");
        }

        if (position.Accounts.Count == 0)
        {
            throw new InvalidOperationException(
                $"{position.BranchName} has no cash collection account (Cash Accounts).");
        }

        string fromCode =
            (dto.FromLedgerCode ?? string.Empty).Trim();

        CashRemittanceAccountDto? from =
            fromCode.Length == 0
                ? (position.Accounts.Count == 1 ? position.Accounts[0] : null)
                : position.Accounts.FirstOrDefault(
                    x => string.Equals(x.LedgerCode, fromCode, StringComparison.OrdinalIgnoreCase));

        if (from == null)
        {
            throw new InvalidOperationException(
                "Choose the branch cash account to transfer from.");
        }

        if (dto.Amount > from.Balance)
        {
            throw new InvalidOperationException(
                $"Only {from.Balance:N2} is in {from.LedgerName}; {dto.Amount:N2} cannot be transferred.");
        }

        string narration =
            (dto.Narration ?? string.Empty).Trim();

        // The note of the user goes on the journal lines too (the
        // ledger statement shows the line text)
        string lineNote =
            narration.Length == 0
                ? "Daily cash remittance"
                : (narration.Length > 250 ? narration.Substring(0, 250) : narration);

        if (narration.Length == 0)
        {
            narration =
                $"Cash remitted to the Central Cash ({position.BranchName})";
        }

        if (narration.Length > 500)
        {
            narration = narration.Substring(0, 500);
        }

        FundTransferSavedDto saved =
            await _fundTransfers.CreateAsync(
                new CreateFundTransferDto
                {
                    VoucherDate = CashRemittanceRules.DateText(today),
                    BranchId = dto.BranchId,
                    Narration = narration,
                    Lines =
                        new List<FundTransferLineDto>
                        {
                            new FundTransferLineDto
                            {
                                Side = "From",
                                AccountType = "Cash",
                                LedgerCode = from.LedgerCode,
                                Amount = dto.Amount,
                                Method = "Cash",
                                ShortNotes = lineNote
                            },
                            new FundTransferLineDto
                            {
                                Side = "To",
                                AccountType = "Cash",
                                LedgerCode = position.CentralCode,
                                Amount = dto.Amount,
                                ShortNotes = lineNote
                            }
                        }
                },
                userId);

        // Approve (posts by itself when Post Fund Transfer On
        // Approval is ON), then post. A failure takes the draft
        // away again : nothing half-done is left.
        try
        {
            await _fundTransfers.ApproveAsync(saved.FundTransferId, userId);

            FundTransferDto? now =
                await _fundTransfers.GetByIdAsync(saved.FundTransferId);

            if (now != null && now.Status == VoucherStatuses.Approved)
            {
                await _fundTransfers.PostAsync(saved.FundTransferId, userId);
            }
        }
        catch
        {
            try
            {
                FundTransferDto? left =
                    await _fundTransfers.GetByIdAsync(saved.FundTransferId);

                if (left != null && left.Status == VoucherStatuses.Approved)
                {
                    await _fundTransfers.ReturnToDraftAsync(saved.FundTransferId, userId);
                }

                if (left != null && left.Status != VoucherStatuses.Posted)
                {
                    await _fundTransfers.DeleteAsync(saved.FundTransferId, userId);
                }
            }
            catch
            {
                // the first error is the one to show
            }

            throw;
        }

        return new CashRemittedDto
        {
            VoucherNo = saved.VoucherNo,
            Amount = dto.Amount
        };
    }
}
