//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.EmiManagement.EmiClaims;
using AppCore.Application.Platform.Accounting;

using AppCore.Domain.Common;
using AppCore.Domain.Entities.EmiManagement.EmiClaims;

using AppCore.Infrastructure.Persistence;

using BrandManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using JournalVoucherEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.JournalVoucher;

using ReceiptVoucherEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.ReceiptVoucher;

using SupplierProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.SupplierProfiles;

using UserProfileEntity =
    AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.EmiManagement.EmiClaims;

//===============================================================
// What is still to come on a sheet, per EMI Claim Receivable
// ledger (the ledger each sale debited; almost always ONE per
// sheet) : the approved amounts less the live collections. Used
// by a collection and by Close Balance, so that every ledger is
// credited with exactly what it still carries.
//===============================================================

internal static class EmiClaimOutstanding
{
    public static async Task<List<KeyValuePair<string, decimal>>> ByLedgerAsync
    (
        AppDbContext context,
        long sheetId,
        string brandLedgerCode
    )
    {
        // a line without a ledger : the brand's ledger of today
        string Ledger(string? code)
        {
            string value = (code ?? string.Empty).Trim();

            return value.Length > 0 ? value : (brandLedgerCode ?? string.Empty).Trim();
        }

        var approved =
            await context.Set<EmiClaimSheetLines>().AsNoTracking()
                .Where(x => x.EmiClaimSheetId == sheetId && x.IsActive)
                .OrderBy(x => x.LineNo)
                .Select(x => new { x.ClaimLedgerCode, x.ApprovedAmount })
                .ToListAsync();

        var collected =
            await
            (
                from l in context.Set<EmiClaimCollectionLines>().AsNoTracking()
                join c in context.Set<EmiClaimCollections>().AsNoTracking() on l.EmiClaimCollectionId equals c.EmiClaimCollectionId
                where l.EmiClaimSheetId == sheetId && !c.IsCancelled
                select new { l.ClaimLedgerCode, l.Amount }
            )
            .ToListAsync();

        List<KeyValuePair<string, decimal>> result = new();

        foreach (var group in approved.GroupBy(x => Ledger(x.ClaimLedgerCode), StringComparer.OrdinalIgnoreCase))
        {
            decimal left =
                group.Sum(x => x.ApprovedAmount)
                - collected
                    .Where(x => string.Equals(Ledger(x.ClaimLedgerCode), group.Key, StringComparison.OrdinalIgnoreCase))
                    .Sum(x => x.Amount);

            if (left > 0m)
            {
                result.Add(new KeyValuePair<string, decimal>(group.Key, left));
            }
        }

        // what was written off (the cut of a collection) : off the
        // last ledgers first
        decimal off =
            await context.Set<EmiClaimSheets>().AsNoTracking()
                .Where(x => x.EmiClaimSheetId == sheetId)
                .Select(x => x.WrittenOffTotal)
                .FirstOrDefaultAsync();

        for (int i = result.Count - 1; i >= 0 && off > 0m; i--)
        {
            decimal take = Math.Min(off, result[i].Value);

            off -= take;

            if (result[i].Value - take > 0m)
            {
                result[i] = new KeyValuePair<string, decimal>(result[i].Key, result[i].Value - take);
            }
            else
            {
                result.RemoveAt(i);
            }
        }

        return result;
    }
}

//===============================================================
// The History drawer of the EMI Claims pages : the lines of one
// page (newest first), with the name of who did it.
//===============================================================

internal static class EmiClaimHistory
{
    public static async Task<List<EmiClaimHistoryDto>> GetAsync
    (
        AppDbContext context,
        string module,
        string entityName
    )
    {
        var rows =
            await context.ActivityHistories
                .AsNoTracking()
                .Where(x => x.Module == module && x.EntityName == entityName)
                .OrderByDescending(x => x.PerformedDate)
                .ThenByDescending(x => x.Id)
                .Take(500)
                .Select(x => new { x.ActivityTitle, x.ActivityDescription, x.PerformedBy, x.PerformedByName, x.PerformedDate })
                .ToListAsync();

        // (the lines are saved as "System" : the name of the user)
        List<long> ids =
            rows.Select(x => x.PerformedBy).Where(x => x > 0).Distinct().ToList();

        Dictionary<long, string> names =
            ids.Count == 0
                ? new()
                : (await context.Set<UserProfileEntity>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.UserProfileId))
                    .Select(x => new { x.UserProfileId, x.FullName, x.DisplayName, x.UserName })
                    .ToListAsync())
                    .ToDictionary(
                        x => x.UserProfileId,
                        x => !string.IsNullOrWhiteSpace(x.FullName) ? x.FullName : !string.IsNullOrWhiteSpace(x.DisplayName) ? x.DisplayName : x.UserName);

        return rows
            .Select(
                x => new EmiClaimHistoryDto
                {
                    Title = x.ActivityTitle ?? string.Empty,
                    Description = x.ActivityDescription ?? string.Empty,
                    UserName =
                        !string.IsNullOrWhiteSpace(x.PerformedByName) && x.PerformedByName != "System"
                            ? x.PerformedByName
                            : names.GetValueOrDefault(x.PerformedBy) ?? "System",
                    // Bangladesh time
                    DateTime = x.PerformedDate.AddHours(6).ToString("dd-MMM-yyyy hh:mm tt", CultureInfo.InvariantCulture)
                })
            .ToList();
    }
}

//===============================================================
// EMI Claim Collections (hand-written page, owner 2026-11-24;
// NEVER run Code Sync for it; EmiClaimCollections_Engine.sql).
//
// What the supplier of ONE brand gave against the approved EMI
// Claim Sheets (several sheets in one collection), in ONE way :
//
//   Money       Dr the bank / cash account
//   Adjustment  Dr the supplier's payable (the brand's motor
//               bikes supplier, Brand Management; party Supplier)
//               Cr the EMI Claim Receivable ledger of each sheet
//
// Saved and posted at once, in the working branch :
//   Money       a RECEIPT VOUCHER (owner 2026-11-24) : its number
//               is the collection's number (RV-...). The claim
//               ledger is an auto ledger, so the receipt is made
//               with AllowAutoLedgers.
//   Adjustment  no money : a JOURNAL VOUCHER (owner 2026-11-24) :
//               its number is the collection's number (JV-...);
//               the supplier row carries the supplier (party).
// Ledgers by code, never by name. No cheque.
//
// SETTLED, CUT, COLLECTED (owner 2026-11-24), per sheet :
//   Settled    what the supplier agreed to pay of the balance
//   Cut        balance - settled : written off at once (Dr EMI
//              Charges / Cr EMI Claim Receivable, journal ECA-...)
//   Collected  what is received now (<= settled); the rest of
//              the settled amount stays as the sheet's balance
// A sheet with nothing left after a cut is Closed. A sheet is cut
// once; its close reason is CutMark + the collection no, so
// cancelling that collection takes the write-off back too.
//
// The sheets : CollectedTotal grows; Partly Collected, then
// Collected when nothing is left.
//
// Never edited. Cancel (with a reason) : the journal is reversed,
// the sheets go back. A collection of a sheet that was closed
// afterwards (Close Balance) is not cancelled.
//===============================================================

public class EmiClaimCollectionsRepository
    : IEmiClaimCollectionsRepository
{
    private const string HistoryModule = "EMI Management";

    private const string HistoryEntity = "EmiClaimCollections";

    private const string VoucherType = AppCore.Domain.Platform.Accounting.VoucherTypes.EmiClaimCollection;

    private const string PartySupplier = "Supplier";

    // The journal of a write-off (as Close Balance)
    private const string CutType = AppCore.Domain.Platform.Accounting.VoucherTypes.EmiClaimAdjustment;

    // The close reason of a sheet cut by a collection : + its no
    private const string CutMark = "Cut on collection ";

    // The ledger types money can be received in
    private static readonly string[] MoneyTypes = { "Cash", "Bank" };

    // The payment modes of a collection (the Payment Desk)
    private static readonly string[] DeskModes = { "Cash", "Bank", "MFS" };

    private const string LedgerTypeGeneral = "General Ledger";


    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    private readonly IVoucherLedgerRepository _ledgers;

    private readonly IReceiptVoucherRepository _receipts;

    private readonly IJournalVoucherRepository _journals;

    private readonly IPostingLedgerService _postingLedgers;


    public EmiClaimCollectionsRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherPostingService posting,
        IVoucherLedgerRepository ledgers,
        IReceiptVoucherRepository receipts,
        IJournalVoucherRepository journals,
        IPostingLedgerService postingLedgers)
    {
        _postingLedgers = postingLedgers;
        _journals = journals;
        _context = context;
        _numbers = numbers;
        _posting = posting;
        _ledgers = ledgers;
        _receipts = receipts;
    }


    private DbSet<EmiClaimCollections> Collections => _context.Set<EmiClaimCollections>();

    private DbSet<EmiClaimCollectionLines> Lines => _context.Set<EmiClaimCollectionLines>();

    private DbSet<EmiClaimSheets> Sheets => _context.Set<EmiClaimSheets>();


    //===========================================================
    // Helpers
    //===========================================================

    private static string Money(decimal value) => value.ToString("#,0.00", CultureInfo.InvariantCulture);

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Day(DateOnly? date) => date.HasValue ? Day(date.Value) : string.Empty;

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Limit(string? text, int length)
    {
        string value = (text ?? string.Empty).Trim();

        return value.Length > length ? value.Substring(0, length) : value;
    }

    private static bool Same(string? a, string? b) =>
        string.Equals((a ?? string.Empty).Trim(), (b ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase);

    private static bool IsOpen(EmiClaimSheets x) =>
        x.Status == EmiClaimSheetStatuses.Approved || x.Status == EmiClaimSheetStatuses.PartlyCollected;

    private static decimal BalanceOf(EmiClaimSheets x) =>
        Math.Max(0m, x.ApprovedTotal - x.CollectedTotal - x.WrittenOffTotal);

    private void AddHistory(long id, string type, string title, string description, long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = HistoryEntity,
                EntityId = id,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = Limit(description, 1000),
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }

    private static string AccountOf(EmiClaimCollections x) =>
        x.ReceiveMode == EmiClaimReceiveModes.Adjustment
            ? x.SupplierName
            : x.DebitLedgerName;

    private static void Fill(EmiClaimCollectionRowDto row, EmiClaimCollections x, IEnumerable<string> sheetNos)
    {
        row.PublicId = x.PublicId;
        row.CollectionNo = x.CollectionNo;
        row.CollectionDate = Day(x.CollectionDate);
        row.BrandId = x.BrandId;
        row.BrandName = x.BrandName;
        row.ReceiveMode = x.ReceiveMode;
        row.AccountName = AccountOf(x);
        row.ReferenceNo = x.ReferenceNo;
        row.Amount = x.Amount;
        row.SheetCount = x.SheetCount;
        row.SheetNos = string.Join(", ", sheetNos.Distinct());
        row.Remarks = x.Remarks;
        row.IsCancelled = x.IsCancelled;
        row.CancelReason = x.CancelReason;
    }

    // The supplier of a brand (Brand Management : the motor bikes
    // supplier); null : none
    private async Task<SupplierProfilesEntity?> SupplierAsync(BrandManagementEntity brand)
    {
        string code = (brand.MotorBikesSupplierCode ?? string.Empty).Trim();

        if (code.Length == 0)
        {
            return null;
        }

        return await _context.Set<SupplierProfilesEntity>().AsNoTracking()
            .FirstOrDefaultAsync(x => x.SupplierCode == code && !x.IsDeleted);
    }

    private static string NameOf(SupplierProfilesEntity x) =>
        string.IsNullOrWhiteSpace(x.DisplayName) ? x.SupplierName : x.DisplayName;


    public Task<List<EmiClaimHistoryDto>> GetHistoryAsync() =>
        EmiClaimHistory.GetAsync(_context, HistoryModule, HistoryEntity);


    //===========================================================
    // The page : the collections, the sheets that wait for money,
    // their brands, the bank / cash accounts
    //===========================================================

    public async Task<EmiClaimCollectionsPageDto> GetPageAsync()
    {
        List<EmiClaimCollections> collections =
            await Collections.AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.EmiClaimCollectionId)
                .ToListAsync();

        var lines =
            await Lines.AsNoTracking()
                .OrderBy(x => x.LineNo)
                .Select(x => new { x.EmiClaimCollectionId, x.SheetNo })
                .ToListAsync();

        Dictionary<long, List<string>> sheetNos =
            lines.GroupBy(x => x.EmiClaimCollectionId).ToDictionary(g => g.Key, g => g.Select(x => x.SheetNo).ToList());

        List<EmiClaimSheets> open =
            (await Sheets.AsNoTracking()
                .Where(x => x.Status == EmiClaimSheetStatuses.Approved || x.Status == EmiClaimSheetStatuses.PartlyCollected)
                .OrderBy(x => x.EmiClaimSheetId)
                .ToListAsync())
            .Where(x => BalanceOf(x) > 0m)
            .ToList();

        EmiClaimCollectionsPageDto page =
            new()
            {
                Today = Day(Today())
            };

        foreach (EmiClaimCollections collection in collections)
        {
            EmiClaimCollectionRowDto row = new();

            Fill(row, collection, sheetNos.GetValueOrDefault(collection.EmiClaimCollectionId) ?? new List<string>());

            page.Collections.Add(row);
        }

        page.OpenSheets =
            open.Select(x => new EmiClaimOpenSheetDto
            {
                PublicId = x.PublicId,
                SheetNo = x.SheetNo,
                SheetDate = Day(x.SheetDate),
                BrandId = x.BrandId,
                PeriodFrom = Day(x.PeriodFrom),
                PeriodTo = Day(x.PeriodTo),
                ApprovalDate = Day(x.ApprovalDate),
                ClaimTotal = x.ClaimTotal,
                CutTotal = x.CutTotal,
                ApprovedTotal = x.ApprovedTotal,
                CollectedTotal = x.CollectedTotal,
                Balance = BalanceOf(x)
            })
            .ToList();

        List<long> brandIds = open.Select(x => x.BrandId).Distinct().ToList();

        List<BrandManagementEntity> brands =
            await _context.Set<BrandManagementEntity>().AsNoTracking()
                .Where(x => brandIds.Contains(x.BrandManagementId))
                .OrderBy(x => x.BrandName)
                .ToListAsync();

        foreach (BrandManagementEntity brand in brands)
        {
            SupplierProfilesEntity? supplier = await SupplierAsync(brand);

            page.Brands.Add(
                new EmiClaimCollectionBrandDto
                {
                    BrandId = brand.BrandManagementId,
                    BrandName = brand.BrandName,
                    ClaimLedgerCode = brand.EmiClaimLedgerCode,
                    ClaimLedgerName = brand.EmiClaimLedgerName,
                    SupplierCode = supplier?.SupplierCode ?? string.Empty,
                    SupplierName = supplier == null ? string.Empty : NameOf(supplier),
                    PayableLedgerCode = supplier?.PayableLedgerCode ?? string.Empty,
                    PayableLedgerName = supplier?.PayableLedgerName ?? string.Empty
                });
        }

        page.Accounts =
            (await _ledgers.GetAllAsync(true))
                .Where(x => x.IsMoneyLedger && x.CollectionAccount && MoneyTypes.Contains(x.LedgerType, StringComparer.OrdinalIgnoreCase))
                .OrderBy(x => x.LedgerType)
                .ThenBy(x => x.LedgerName)
                .Select(x => new EmiClaimMoneyAccountDto
                {
                    LedgerCode = x.LedgerCode,
                    LedgerName = x.LedgerName,
                    LedgerType = x.LedgerType
                })
                .ToList();

        return page;
    }


    //===========================================================
    // One collection
    //===========================================================

    private async Task<EmiClaimCollectionDto> ToDtoAsync(EmiClaimCollections collection)
    {
        List<EmiClaimCollectionLines> lines =
            await Lines.AsNoTracking()
                .Where(x => x.EmiClaimCollectionId == collection.EmiClaimCollectionId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        List<long> sheetIds = lines.Select(x => x.EmiClaimSheetId).Distinct().ToList();

        Dictionary<long, EmiClaimSheets> sheets =
            (await Sheets.AsNoTracking().Where(x => sheetIds.Contains(x.EmiClaimSheetId)).ToListAsync())
            .ToDictionary(x => x.EmiClaimSheetId, x => x);

        string branchName =
            await _context.Set<BranchesEntity>().AsNoTracking()
                .Where(x => x.BranchId == collection.BranchId)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        EmiClaimCollectionDto dto = new();

        Fill(dto, collection, lines.Select(x => x.SheetNo));

        dto.BranchName = branchName;
        dto.DebitLedgerCode = collection.DebitLedgerCode;
        dto.DebitLedgerName = collection.DebitLedgerName;
        dto.SupplierName = collection.SupplierName;

        // one row per sheet (a sheet with two claim ledgers has
        // two lines)
        dto.Lines =
            lines
                .GroupBy(x => x.EmiClaimSheetId)
                .Select(g =>
                {
                    EmiClaimSheets? sheet = sheets.GetValueOrDefault(g.Key);

                    return new EmiClaimCollectionLineDto
                    {
                        SheetNo = g.First().SheetNo,
                        SheetDate = sheet == null ? string.Empty : Day(sheet.SheetDate),
                        Period = sheet == null ? string.Empty : $"{sheet.PeriodFrom:dd-MM-yyyy} to {sheet.PeriodTo:dd-MM-yyyy}",
                        BalanceBefore = g.Max(x => x.BalanceBefore),
                        Amount = g.Sum(x => x.Amount),
                        // (the sheet's close reason names the collection that cut it)
                        Cut =
                            sheet != null
                            && !collection.IsCancelled
                            && string.Equals(sheet.CloseReason, Limit($"{CutMark}{collection.CollectionNo}", 300), StringComparison.Ordinal)
                                ? sheet.WrittenOffTotal
                                : 0m,
                        SheetStatus = sheet?.Status ?? string.Empty
                    };
                })
                .ToList();

        return dto;
    }

    public async Task<EmiClaimCollectionDto> GetAsync(Guid publicId)
    {
        EmiClaimCollections collection =
            await Collections.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The collection was not found.");

        return await ToDtoAsync(collection);
    }


    //===========================================================
    // The number the next collection will get (a preview)
    //===========================================================

    public async Task<string> PeekNoAsync(string mode, string date, long branchId)
    {
        if (!DateOnly.TryParseExact((date ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly day))
        {
            return string.Empty;
        }

        string prefix =
            Same(mode, EmiClaimReceiveModes.Adjustment)
                ? AppCore.Domain.Platform.Accounting.VoucherTypes.Journal
                : AppCore.Domain.Platform.Accounting.VoucherTypes.Receipt;

        try
        {
            return (await _numbers.PeekAsync(prefix, branchId, day)).VoucherNo;
        }
        catch (InvalidOperationException)
        {
            // no open financial year for the date : said on save
            return string.Empty;
        }
    }


    //===========================================================
    // Save : posted at once
    //===========================================================

    public async Task<EmiClaimCollectionDto> CreateAsync(SaveEmiClaimCollectionDto dto, long branchId, long userId)
    {
        if (dto == null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        BrandManagementEntity brand =
            await _context.Set<BrandManagementEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.BrandManagementId == dto.BrandId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Choose the brand.");

        if (!DateOnly.TryParseExact((dto.CollectionDate ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException("Collection date is required.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The collection date cannot be in the future.");
        }

        string mode =
            Same(dto.ReceiveMode, EmiClaimReceiveModes.Adjustment) ? EmiClaimReceiveModes.Adjustment
            : Same(dto.ReceiveMode, EmiClaimReceiveModes.Money) ? EmiClaimReceiveModes.Money
            : throw new InvalidOperationException("Choose how the claim was received : Bank / Cash, or Adjust with supplier.");

        // the amounts, one per sheet
        Dictionary<Guid, decimal> wanted =
            (dto.Lines ?? new List<SaveEmiClaimCollectionLineDto>())
                .Where(x => x != null && decimal.Round(x.Amount, 2) != 0m)
                .GroupBy(x => x.SheetPublicId)
                .ToDictionary(g => g.Key, g => g.Sum(x => decimal.Round(x.Amount, 2)));

        // what the supplier agreed to pay, per sheet
        Dictionary<Guid, decimal> settledBy =
            (dto.Lines ?? new List<SaveEmiClaimCollectionLineDto>())
                .Where(x => x != null && x.Settled.HasValue)
                .GroupBy(x => x.SheetPublicId)
                .ToDictionary(g => g.Key, g => decimal.Round(g.First().Settled!.Value, 2));

        if (wanted.Count == 0)
        {
            throw new InvalidOperationException("Write the amount received against at least one sheet.");
        }

        //-------------------------------------------------------
        // The account debited
        //-------------------------------------------------------

        string debitCode;

        string debitName;

        // Money : the payment mode rows of the Receipt Voucher
        List<ReceiptVoucherDebitDto> debits = new();

        string supplierCode = string.Empty;

        string supplierName = string.Empty;

        if (mode == EmiClaimReceiveModes.Money)
        {
            debits = (dto.Debits ?? new List<ReceiptVoucherDebitDto>()).Where(x => x != null && x.Amount > 0).ToList();

            if (debits.Count == 0)
            {
                throw new InvalidOperationException("Add how the money was received : Cash, Bank or MFS.");
            }

            ReceiptVoucherDebitDto? other =
                debits.FirstOrDefault(x => !DeskModes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

            if (other != null)
            {
                throw new InvalidOperationException($"'{other.Mode}' is not a payment mode of a claim collection : Cash, Bank or MFS.");
            }

            // (each account is checked by the Receipt Voucher)
            Dictionary<string, VoucherLedgerDto> found =
                await _ledgers.GetByCodesAsync(debits.Select(x => (x.LedgerCode ?? string.Empty).Trim()).Distinct().ToArray());

            string NameOfLedger(string code) =>
                found.Values.FirstOrDefault(x => Same(x.LedgerCode, code))?.LedgerName ?? code;

            debitCode = (debits[0].LedgerCode ?? string.Empty).Trim();

            debitName =
                string.Join(
                    ", ",
                    debits.Select(x => NameOfLedger((x.LedgerCode ?? string.Empty).Trim())).Distinct());
        }
        else
        {
            SupplierProfilesEntity supplier =
                await SupplierAsync(brand)
                ?? throw new InvalidOperationException(
                    $"{brand.BrandName} has no supplier : set the motor bikes supplier of the brand in Brand Management first.");

            if (string.IsNullOrWhiteSpace(supplier.PayableLedgerCode))
            {
                throw new InvalidOperationException($"The supplier {NameOf(supplier)} has no payable ledger.");
            }

            debitCode = supplier.PayableLedgerCode.Trim();
            debitName = string.IsNullOrWhiteSpace(supplier.PayableLedgerName) ? NameOf(supplier) : supplier.PayableLedgerName;
            supplierCode = supplier.SupplierCode;
            supplierName = NameOf(supplier);
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        //-------------------------------------------------------
        // The sheets
        //-------------------------------------------------------

        List<Guid> ids = wanted.Keys.ToList();

        List<EmiClaimSheets> sheets =
            await Sheets.Where(x => ids.Contains(x.PublicId)).OrderBy(x => x.EmiClaimSheetId).ToListAsync();

        if (sheets.Count != ids.Count)
        {
            throw new InvalidOperationException("A claim sheet was not found. Open the page again.");
        }

        string brandLedger = (brand.EmiClaimLedgerCode ?? string.Empty).Trim();

        List<EmiClaimCollectionLines> lines = new();

        // The cut : per sheet, what its claim ledgers still carry
        // after this collection (written off below)
        List<(EmiClaimSheets Sheet, List<KeyValuePair<string, decimal>> Parts)> cuts = new();

        List<VoucherPostingLine> credits = new();

        int no = 0;

        foreach (EmiClaimSheets sheet in sheets)
        {
            decimal amount = wanted[sheet.PublicId];

            if (sheet.BrandId != brand.BrandManagementId)
            {
                throw new InvalidOperationException($"{sheet.SheetNo} is of {sheet.BrandName}, not {brand.BrandName}.");
            }

            if (!IsOpen(sheet))
            {
                throw new InvalidOperationException($"{sheet.SheetNo} is {sheet.Status} : nothing can be collected against it.");
            }

            if (sheet.ApprovalDate.HasValue && date < sheet.ApprovalDate.Value)
            {
                throw new InvalidOperationException(
                    $"The collection date is before the approval of {sheet.SheetNo} ({sheet.ApprovalDate.Value:dd-MM-yyyy}).");
            }

            decimal balance = BalanceOf(sheet);

            if (amount <= 0m || amount > balance)
            {
                throw new InvalidOperationException(
                    $"{sheet.SheetNo} : the amount must be above 0 and not above its balance (Tk {Money(balance)}).");
            }

            // across the claim ledgers of the sheet (almost
            // always one)
            List<KeyValuePair<string, decimal>> outstanding =
                await EmiClaimOutstanding.ByLedgerAsync(_context, sheet.EmiClaimSheetId, brandLedger);

            decimal left = amount;

            foreach (KeyValuePair<string, decimal> part in outstanding)
            {
                if (left <= 0m)
                {
                    break;
                }

                if (part.Key.Length == 0)
                {
                    throw new InvalidOperationException(
                        $"{sheet.SheetNo} has a sale without an EMI Claim Receivable ledger, and {brand.BrandName} has none either : set it in Brand Management.");
                }

                decimal take = Math.Min(left, part.Value);

                left -= take;

                lines.Add(
                    new EmiClaimCollectionLines
                    {
                        LineNo = ++no,
                        EmiClaimSheetId = sheet.EmiClaimSheetId,
                        SheetNo = sheet.SheetNo,
                        BalanceBefore = balance,
                        Amount = take,
                        ClaimLedgerCode = Limit(part.Key, 40)
                    });

                credits.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = 1,
                        LedgerCode = part.Key,
                        Debit = 0m,
                        Credit = take,
                        BranchId = sheet.BranchId,
                        Narration = Limit($"EMI claim received : {brand.BrandName}, sheet {sheet.SheetNo}", 250)
                    });
            }

            if (left > 0m)
            {
                throw new InvalidOperationException(
                    $"{sheet.SheetNo} : only Tk {Money(amount - left)} is still open on its claim ledgers. Open the page again.");
            }

            sheet.CollectedTotal += amount;

            // Settled : what the supplier agreed to pay of the
            // balance; the rest of the balance is the cut
            decimal settled =
                settledBy.TryGetValue(sheet.PublicId, out decimal agreed) ? agreed : amount;

            if (settled < amount || settled > balance)
            {
                throw new InvalidOperationException(
                    $"{sheet.SheetNo} : the settled amount (Tk {Money(settled)}) must be between the collection amount (Tk {Money(amount)}) and the balance (Tk {Money(balance)}).");
            }

            decimal cut = balance - settled;

            // what the claim ledgers still carry after this collection
            List<KeyValuePair<string, decimal>> rest = new();

            decimal taken = amount;

            foreach (KeyValuePair<string, decimal> part in outstanding)
            {
                decimal take = Math.Min(taken, part.Value);

                taken -= take;

                if (part.Value - take > 0m)
                {
                    rest.Add(new KeyValuePair<string, decimal>(part.Key, part.Value - take));
                }
            }

            if (rest.Sum(x => x.Value) != BalanceOf(sheet))
            {
                throw new InvalidOperationException(
                    $"{sheet.SheetNo} : its balance (Tk {Money(BalanceOf(sheet))}) does not match its collections (Tk {Money(rest.Sum(x => x.Value))} open). Nothing was saved.");
            }

            if (cut > 0m)
            {
                if (sheet.WrittenOffTotal > 0m)
                {
                    throw new InvalidOperationException(
                        $"{sheet.SheetNo} was already cut once : settle its whole balance (Tk {Money(balance)}), or close the rest with Close Balance on the claim sheet.");
                }

                // off the last ledgers first (as EmiClaimOutstanding)
                List<KeyValuePair<string, decimal>> parts = new();

                decimal open = cut;

                for (int i = rest.Count - 1; i >= 0 && open > 0m; i--)
                {
                    decimal take = Math.Min(open, rest[i].Value);

                    open -= take;

                    parts.Insert(0, new KeyValuePair<string, decimal>(rest[i].Key, take));
                }

                if (parts.Any(x => x.Key.Length == 0))
                {
                    throw new InvalidOperationException(
                        $"{sheet.SheetNo} has a sale without an EMI Claim Receivable ledger, and {brand.BrandName} has none either : set it in Brand Management.");
                }

                cuts.Add((sheet, parts));
            }

            sheet.Status =
                BalanceOf(sheet) > 0m
                    ? EmiClaimSheetStatuses.PartlyCollected
                    : EmiClaimSheetStatuses.Collected;

            sheet.ModifiedBy = userId;
            sheet.ModifiedDate = DateTime.UtcNow;
        }

        decimal total = lines.Sum(x => x.Amount);

        string sheetNos = string.Join(", ", sheets.Select(x => x.SheetNo));

        string narration =
            Limit(
                $"EMI claim of {brand.BrandName} "
                + (mode == EmiClaimReceiveModes.Adjustment ? $"adjusted with the supplier {supplierName}" : $"received from the supplier in {debitName}")
                + $" : Tk {Money(total)}, sheet(s) {sheetNos}",
                500);

        //-------------------------------------------------------
        // Money : a Receipt Voucher (Dr the account / Cr EMI Claim
        // Receivable); its number is the collection's number
        //-------------------------------------------------------

        string collectionNo;

        if (mode == EmiClaimReceiveModes.Money)
        {
            decimal money = debits.Sum(x => decimal.Round(x.Amount, 2));

            if (money != total)
            {
                throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; the claim sheets add up to Tk {Money(total)}.");
            }

            foreach (ReceiptVoucherDebitDto row in debits)
            {
                if (string.IsNullOrWhiteSpace(row.ShortNotes))
                {
                    row.ShortNotes = Limit($"EMI claim of {brand.BrandName} : {sheetNos}", 250);
                }
            }

            ReceiptVoucherSavedDto receipt =
                await _receipts.CreatePostedAsync(
                    new CreateReceiptVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = branchId,
                        Narration = narration,
                        // the claim ledger is an auto ledger of this module
                        AllowAutoLedgers = true,
                        Debits = debits,
                        Credits =
                            credits
                                .GroupBy(x => x.LedgerCode.Trim(), StringComparer.OrdinalIgnoreCase)
                                .Select(g => new ReceiptVoucherCreditDto
                                {
                                    LedgerType = LedgerTypeGeneral,
                                    LedgerCode = g.Key,
                                    Amount = g.Sum(x => x.Credit),
                                    ShortNotes = Limit($"EMI claim received : {brand.BrandName}, {sheetNos}", 250)
                                })
                                .ToList()
                    },
                    Limit(sheetNos, 100),
                    userId);

            collectionNo = receipt.VoucherNo;
        }
        else
        {
            //---------------------------------------------------
            // Adjustment : no money, a Journal Voucher :
            // Dr the supplier's payable (the supplier's own
            // account) / Cr EMI Claim Receivable
            //---------------------------------------------------

            List<JournalVoucherLineDto> rows =
                new()
                {
                    new JournalVoucherLineDto
                    {
                        Side = "Debit",
                        GroupNo = 1,
                        LedgerType = PartySupplier,
                        LedgerCode = debitCode,
                        Amount = total,
                        ShortNotes = Limit($"EMI claim of {brand.BrandName} adjusted : {sheetNos}", 250)
                    }
                };

            rows.AddRange(
                credits
                    .GroupBy(x => x.LedgerCode.Trim(), StringComparer.OrdinalIgnoreCase)
                    .Select(g => new JournalVoucherLineDto
                    {
                        Side = "Credit",
                        GroupNo = 1,
                        LedgerType = LedgerTypeGeneral,
                        LedgerCode = g.Key,
                        Amount = g.Sum(x => x.Credit),
                        ShortNotes = Limit($"EMI claim adjusted with the supplier : {brand.BrandName}, {sheetNos}", 250)
                    }));

            JournalVoucherSavedDto voucher =
                await _journals.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = branchId,
                        Narration = narration,
                        // the claim ledger is an auto ledger of this module
                        AllowAutoLedgers = true,
                        Lines = rows
                    },
                    Limit(sheetNos, 100),
                    userId);

            collectionNo = voucher.VoucherNo;
        }

        EmiClaimCollections collection =
            new()
            {
                CollectionNo = Limit(collectionNo, 30),
                CollectionDate = date,
                BranchId = branchId,
                BrandId = brand.BrandManagementId,
                BrandCode = Limit(brand.BrandCode, 30),
                BrandName = Limit(brand.BrandName, 200),
                ReceiveMode = mode,
                DebitLedgerCode = Limit(debitCode, 40),
                DebitLedgerName = Limit(debitName, 250),
                SupplierCode = Limit(supplierCode, 40),
                SupplierName = Limit(supplierName, 250),
                ReferenceNo = Limit(dto.ReferenceNo, 60),
                Amount = total,
                SheetCount = sheets.Count,
                Remarks = Limit(dto.Remarks, 500),
                IsCancelled = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        Collections.Add(collection);

        await _context.SaveChangesAsync();

        foreach (EmiClaimCollectionLines line in lines)
        {
            line.EmiClaimCollectionId = collection.EmiClaimCollectionId;

            Lines.Add(line);
        }

        //-------------------------------------------------------
        // The cut : written off (Dr EMI Charges / Cr EMI Claim
        // Receivable), the sheet is Closed
        //-------------------------------------------------------

        decimal cutTotal = 0m;

        if (cuts.Count > 0)
        {
            string emiCharges =
                (await _postingLedgers.GetLedgerAsync(PostingPurposes.EmiCharges)).LedgerCode;

            foreach ((EmiClaimSheets sheet, List<KeyValuePair<string, decimal>> parts) in cuts)
            {
                decimal cut = parts.Sum(x => x.Value);

                string why = Limit($"{CutMark}{collection.CollectionNo}", 300);

                List<VoucherPostingLine> writeOff =
                    new()
                    {
                        new VoucherPostingLine
                        {
                            GroupNo = 1,
                            LedgerCode = emiCharges,
                            Debit = cut,
                            Credit = 0m,
                            BranchId = sheet.BranchId,
                            Narration = Limit($"EMI claim cut by the supplier : {sheet.BrandName}, sheet {sheet.SheetNo}", 250)
                        }
                    };

                foreach (KeyValuePair<string, decimal> part in parts)
                {
                    writeOff.Add(
                        new VoucherPostingLine
                        {
                            GroupNo = 1,
                            LedgerCode = part.Key,
                            Debit = 0m,
                            Credit = part.Value,
                            BranchId = sheet.BranchId,
                            Narration = Limit($"EMI claim balance cut : sheet {sheet.SheetNo}, collection {collection.CollectionNo}", 250)
                        });
                }

                // ECA-... : numbered by the collection date
                string cutNo =
                    (await _numbers.NextAsync(CutType, sheet.BranchId, date)).VoucherNo;

                await _posting.PostAsync(
                    new VoucherPostingRequest
                    {
                        VoucherType = CutType,
                        VoucherId = sheet.EmiClaimSheetId,
                        VoucherNo = cutNo,
                        VoucherDate = date,
                        BranchId = sheet.BranchId,
                        PartyType = string.Empty,
                        PartyCode = string.Empty,
                        ReferenceNo = sheet.SheetNo,
                        Narration = Limit($"EMI Claim Sheet {sheet.SheetNo} cut : {sheet.BrandName}, approved Tk {Money(sheet.ApprovedTotal)}, collected Tk {Money(sheet.CollectedTotal)}, cut Tk {Money(cut)} on collection {collection.CollectionNo}", 500),
                        Lines = writeOff
                    },
                    userId);

                sheet.WrittenOffTotal += cut;
                sheet.CloseDate = date;
                sheet.CloseReason = why;
                sheet.CloseVoucherNo = Limit(cutNo, 30);
                sheet.ClosedBy = userId;
                sheet.ClosedDate = DateTime.UtcNow;

                // (settled but not all collected yet : still open)
                sheet.Status =
                    BalanceOf(sheet) > 0m
                        ? EmiClaimSheetStatuses.PartlyCollected
                        : EmiClaimSheetStatuses.Closed;

                cutTotal += cut;
            }
        }

        AddHistory(collection.EmiClaimCollectionId, "Create", "EMI Claim Collected",
            $"{collection.CollectionNo} : {brand.BrandName}, Tk {Money(total)} "
            + (mode == EmiClaimReceiveModes.Adjustment ? $"adjusted with the supplier {supplierName}" : $"received in {debitName}")
            + $" against {sheetNos} (Dr {debitCode} / Cr EMI Claim Receivable)."
            + (cutTotal > 0m ? $" Cut Tk {Money(cutTotal)} written off to EMI Charges; sheet(s) cut : {string.Join(", ", cuts.Select(x => x.Sheet.SheetNo))}." : string.Empty),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await ToDtoAsync(collection);
    }


    //===========================================================
    // Delete / Restore (as on the other list pages) : a CANCELLED
    // collection leaves the list; nothing is removed. A posted
    // one is cancelled first (its voucher, the sheets).
    //===========================================================

    public async Task DeleteAsync(Guid publicId, long userId)
    {
        EmiClaimCollections collection =
            await Collections.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The collection was not found.");

        if (!collection.IsCancelled)
        {
            throw new InvalidOperationException(
                $"{collection.CollectionNo} is posted : cancel it first, then it can be deleted.");
        }

        collection.IsDeleted = true;
        collection.DeletedBy = userId;
        collection.DeletedDate = DateTime.UtcNow;

        AddHistory(collection.EmiClaimCollectionId, "Delete", "EMI Claim Collection Deleted",
            $"{collection.CollectionNo} : Tk {Money(collection.Amount)} of {collection.BrandName} (cancelled) taken off the list.",
            userId);

        await _context.SaveChangesAsync();
    }

    public async Task<bool> RestoreAsync(long userId)
    {
        EmiClaimCollections? collection =
            await Collections
                .Where(x => x.IsDeleted)
                .OrderByDescending(x => x.DeletedDate)
                .FirstOrDefaultAsync();

        if (collection == null)
        {
            return false;
        }

        collection.IsDeleted = false;
        collection.DeletedBy = null;
        collection.DeletedDate = null;

        AddHistory(collection.EmiClaimCollectionId, "Restore", "EMI Claim Collection Restored",
            $"{collection.CollectionNo} : Tk {Money(collection.Amount)} of {collection.BrandName} (cancelled) is on the list again.",
            userId);

        await _context.SaveChangesAsync();

        return true;
    }


    //===========================================================
    // Cancel : the journal is reversed, the sheets go back
    //===========================================================

    public async Task CancelAsync(Guid publicId, CancelEmiClaimCollectionDto dto, long userId)
    {
        EmiClaimCollections collection =
            await Collections.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The collection was not found.");

        if (collection.IsCancelled)
        {
            throw new InvalidOperationException($"{collection.CollectionNo} is already cancelled.");
        }

        string reason = Limit(dto?.Reason, 300);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("Write why the collection is cancelled (at least 5 characters).");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        List<EmiClaimCollectionLines> lines =
            await Lines.AsNoTracking().Where(x => x.EmiClaimCollectionId == collection.EmiClaimCollectionId).ToListAsync();

        List<long> sheetIds = lines.Select(x => x.EmiClaimSheetId).Distinct().ToList();

        List<EmiClaimSheets> sheets =
            await Sheets.Where(x => sheetIds.Contains(x.EmiClaimSheetId)).ToListAsync();

        DateTime now = DateTime.UtcNow;

        foreach (EmiClaimSheets sheet in sheets)
        {
            // cut by this very collection : the write-off is taken
            // back with it
            bool cutHere =
                string.Equals(sheet.CloseReason, Limit($"{CutMark}{collection.CollectionNo}", 300), StringComparison.Ordinal);

            if (sheet.Status == EmiClaimSheetStatuses.Closed && !cutHere)
            {
                throw new InvalidOperationException(
                    $"{sheet.SheetNo} was closed after this collection (its balance was written off) : the collection cannot be cancelled.");
            }

            if (cutHere)
            {
                if (sheet.CloseVoucherNo.Length > 0 && await _posting.IsPostedAsync(sheet.CloseVoucherNo))
                {
                    await _posting.ReverseAsync(sheet.CloseVoucherNo, Today(), reason, userId);
                }

                sheet.WrittenOffTotal = 0m;
                sheet.CloseDate = null;
                sheet.CloseReason = string.Empty;
                sheet.CloseVoucherNo = string.Empty;
                sheet.ClosedBy = null;
                sheet.ClosedDate = null;
            }

            decimal amount = lines.Where(x => x.EmiClaimSheetId == sheet.EmiClaimSheetId).Sum(x => x.Amount);

            sheet.CollectedTotal = Math.Max(0m, sheet.CollectedTotal - amount);

            sheet.Status =
                sheet.CollectedTotal > 0m
                    ? EmiClaimSheetStatuses.PartlyCollected
                    : EmiClaimSheetStatuses.Approved;

            sheet.ModifiedBy = userId;
            sheet.ModifiedDate = now;
        }

        // Money : its Receipt Voucher is cancelled (a receipt that
        // was already cancelled on its own page is left as it is)
        string cancelNote = Limit($"EMI claim collection cancelled : {reason}", 500);

        var receipt =
            await _context.Set<ReceiptVoucherEntity>().AsNoTracking()
                .Where(x => x.VoucherNo == collection.CollectionNo)
                .Select(x => new { x.ReceiptVoucherId, x.Status })
                .FirstOrDefaultAsync();

        // Adjustment : its Journal Voucher, the same way
        var journalVoucher =
            receipt != null
                ? null
                : await _context.Set<JournalVoucherEntity>().AsNoTracking()
                    .Where(x => x.VoucherNo == collection.CollectionNo)
                    .Select(x => new { x.JournalVoucherId, x.Status })
                    .FirstOrDefaultAsync();

        if (receipt != null)
        {
            if (receipt.Status == AppCore.Domain.Platform.Accounting.VoucherStatuses.Posted)
            {
                await _receipts.CancelAsync(
                    receipt.ReceiptVoucherId,
                    new CancelReceiptVoucherDto { CancelDate = Day(Today()), Reason = cancelNote },
                    userId);
            }
        }
        else if (journalVoucher != null)
        {
            if (journalVoucher.Status == AppCore.Domain.Platform.Accounting.VoucherStatuses.Posted)
            {
                await _journals.CancelAsync(
                    journalVoucher.JournalVoucherId,
                    new CancelJournalVoucherDto { CancelDate = Day(Today()), Reason = cancelNote },
                    userId);
            }
        }
        else if (await _posting.IsPostedAsync(collection.CollectionNo))
        {
            // (a collection posted on its own, ECC-... : before the
            // vouchers)
            await _posting.ReverseAsync(collection.CollectionNo, Today(), reason, userId);
        }

        collection.IsCancelled = true;
        collection.CancelReason = reason;
        collection.CancelledBy = userId;
        collection.CancelledDate = now;

        AddHistory(collection.EmiClaimCollectionId, "Cancel", "EMI Claim Collection Cancelled",
            $"{collection.CollectionNo} : Tk {Money(collection.Amount)} of {collection.BrandName}, journal reversed, sheet(s) {string.Join(", ", sheets.Select(x => x.SheetNo))} open again. Reason : {reason}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
