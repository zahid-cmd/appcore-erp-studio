//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.EmiManagement.EmiClaims;
using AppCore.Application.Platform.Accounting;

using AppCore.Domain.Common;
using AppCore.Domain.Entities.EmiManagement.EmiClaims;
using AppCore.Domain.Entities.SalesOperations.AccessoriesSales;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Entities.SalesOperations.SparePartsLubricantSales;

using AppCore.Infrastructure.Persistence;

using BrandManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using SchemesEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.EmiReimbursementSchemes;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.EmiManagement.EmiClaims;

//===============================================================
// EMI Claim Sheets (hand-written page, owner 2026-11-24; NEVER
// run Code Sync for it; EmiClaimSheets_Engine.sql).
//
// The statement sent to the supplier of ONE brand : the EMI rows
// of the posted sales invoices (MB / SP / AC) of a period that
// have a claim (EMI Reimbursement Scheme). The brand of a row is
// the brand of its scheme.
//
// The claim was posted with the sale :
//     Dr  the brand's EMI Claim Receivable
//     Cr  EMI Charges
// so a sheet posts nothing until it is approved. Approve : each
// line gets its approved amount; what the supplier cut goes back
// to the company's cost, in a journal of its own (ECA-...,
// dated the approval) :
//     Dr  EMI Charges (Posting Setup, EMI-CHARGES)
//     Cr  the EMI Claim Receivable ledger the sale debited
// (posted directly : the claim ledger is an auto ledger a manual
// Journal Voucher may not use). Ledgers by code, never by name.
//
//   Draft            the sales can be changed
//   Submitted        sent to the supplier, locked
//   Approved         the approved amounts are confirmed
//   Partly Collected / Collected : EMI Claim Collections
//   Closed           Close Balance : the supplier will not pay the
//                    rest; the unpaid balance goes back to the
//                    company's cost (Dr EMI Charges / Cr EMI Claim
//                    Receivable, a journal ECA-...)
//   Cancelled        from Draft / Submitted : its sales are free
//
// A sale is on ONE live sheet only. A sale with a sales return is
// listed like any other (owner 2026-11-26). Numbered as a voucher : ECS-010101-2627-11-00001
// (a number only; the sheet itself is never posted).
//===============================================================

public class EmiClaimSheetsRepository
    : IEmiClaimSheetsRepository
{
    private const string HistoryModule = "EMI Management";

    private const string HistoryEntity = "EmiClaimSheets";

    // The number of a sheet (never posted) / the journal of a cut
    private const string SheetType = AppCore.Domain.Platform.Accounting.VoucherTypes.EmiClaimSheet;

    private const string CutType = AppCore.Domain.Platform.Accounting.VoucherTypes.EmiClaimAdjustment;

    private const string InvoicePosted = "Posted";

    private const string ModeEmi = "EMI";


    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    private readonly IPostingLedgerService _postingLedgers;


    public EmiClaimSheetsRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherPostingService posting,
        IPostingLedgerService postingLedgers)
    {
        _context = context;
        _numbers = numbers;
        _posting = posting;
        _postingLedgers = postingLedgers;
    }


    private DbSet<EmiClaimSheets> Sheets => _context.Set<EmiClaimSheets>();

    private DbSet<EmiClaimSheetLines> Lines => _context.Set<EmiClaimSheetLines>();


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

    private static DateOnly ParseDay(string? text, string label)
    {
        if (DateOnly.TryParseExact(
                (text ?? string.Empty).Trim(),
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateOnly date))
        {
            return date;
        }

        throw new InvalidOperationException($"{label} is required.");
    }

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

    private async Task<Dictionary<long, string>> BranchNamesAsync() =>
        (await _context.Set<BranchesEntity>().AsNoTracking().Select(x => new { x.BranchId, x.BranchName }).ToListAsync())
        .ToDictionary(x => x.BranchId, x => x.BranchName);

    private static string Key(string source, long paymentId) => $"{source}:{paymentId}";

    // What is still to come : the approved amount (the claim until
    // the approval) less what was collected and what was written
    // off (Close Balance)
    private static decimal BalanceOf(EmiClaimSheets x) =>
        x.Status == EmiClaimSheetStatuses.Cancelled
            ? 0m
            : Math.Max(0m, x.ApprovedTotal - x.CollectedTotal - x.WrittenOffTotal);

    private static void Fill(EmiClaimSheetRowDto row, EmiClaimSheets x)
    {
        row.PublicId = x.PublicId;
        row.SheetNo = x.SheetNo;
        row.SheetDate = Day(x.SheetDate);
        row.BrandId = x.BrandId;
        row.BrandName = x.BrandName;
        row.PeriodFrom = Day(x.PeriodFrom);
        row.PeriodTo = Day(x.PeriodTo);
        row.SaleCount = x.SaleCount;
        row.ClaimTotal = x.ClaimTotal;
        row.ApprovedTotal = x.ApprovedTotal;
        row.CutTotal = x.CutTotal;
        row.CollectedTotal = x.CollectedTotal;
        row.WrittenOffTotal = x.WrittenOffTotal;
        row.Balance = BalanceOf(x);
        row.Status = x.Status;
        row.Remarks = x.Remarks;
        row.CutVoucherNos = x.CutVoucherNos;
        row.CancelReason = x.CancelReason;
        row.CloseDate = Day(x.CloseDate);
        row.CloseReason = x.CloseReason;
        row.CloseVoucherNo = x.CloseVoucherNo;
    }


    //===========================================================
    // The EMI rows of the sales invoices that carry a claim
    //===========================================================

    private sealed class Sale
    {
        public string Source = string.Empty;

        public long PaymentId;

        public long InvoiceId;

        public Guid InvoicePublicId;

        public string InvoiceNo = string.Empty;

        public DateOnly InvoiceDate;

        public long BranchId;

        public string CustomerName = string.Empty;

        public string CustomerPhone = string.Empty;

        public string ItemText = string.Empty;

        public string CardName = string.Empty;

        public int TenureMonths;

        public string SchemeCode = string.Empty;

        public string ClaimLedgerCode = string.Empty;

        public decimal ClaimCharge;

        public decimal ClaimInterest;

        public decimal ClaimAmount => ClaimCharge + ClaimInterest;
    }

    // One sales invoice page. paymentIds given : those rows, any
    // date; otherwise the rows of the period. A sale with a sales
    // return is listed too.
    private async Task<List<Sale>> SalesOfAsync<THeader, TLine, TPayment>
    (
        string source,
        DateOnly from,
        DateOnly to,
        List<long>? paymentIds
    )
        where THeader : SalesInvoiceHeader
        where TLine : SalesInvoiceLine
        where TPayment : SalesInvoicePayment
    {
        var query =
            from p in _context.Set<TPayment>().AsNoTracking()
            join h in _context.Set<THeader>().AsNoTracking() on p.SalesInvoiceId equals h.SalesInvoiceId
            where p.Mode == ModeEmi
                  && (p.EmiClaimChargeAmount + p.EmiClaimInterestAmount) > 0m
                  && h.Status == InvoicePosted
                  && !h.IsDeleted
            select new
            {
                p.SalesInvoicePaymentId,
                p.CardName,
                p.TenureMonths,
                p.EmiSchemeCode,
                p.EmiClaimLedgerCode,
                p.EmiClaimChargeAmount,
                p.EmiClaimInterestAmount,
                h.SalesInvoiceId,
                h.PublicId,
                h.InvoiceNo,
                h.InvoiceDate,
                h.BranchId,
                h.CustomerName,
                h.CustomerPhone
            };

        query =
            paymentIds != null
                ? query.Where(x => paymentIds.Contains(x.SalesInvoicePaymentId))
                : query.Where(x => x.InvoiceDate >= from && x.InvoiceDate <= to);

        var rows = await query.ToListAsync();

        if (rows.Count == 0)
        {
            return new List<Sale>();
        }

        List<long> invoiceIds = rows.Select(x => x.SalesInvoiceId).Distinct().ToList();

        List<TLine> lines =
            await _context.Set<TLine>()
                .AsNoTracking()
                .Where(x => invoiceIds.Contains(x.SalesInvoiceId))
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        Dictionary<long, List<TLine>> linesByInvoice =
            lines.GroupBy(x => x.SalesInvoiceId).ToDictionary(g => g.Key, g => g.ToList());

        List<Sale> result = new();

        foreach (var row in rows)
        {
            List<TLine> own = linesByInvoice.GetValueOrDefault(row.SalesInvoiceId) ?? new List<TLine>();

            // (a sale with a sales return is still claimed : the
            // bank took its EMI charge all the same, owner 2026-11-26)

            // the bikes with their chassis; else the products
            List<string> bikes =
                own
                    .Where(x => x is IMotorBikeSaleLine bike && !string.IsNullOrWhiteSpace(bike.ChassisNo))
                    .Select(x => $"{x.ProductName} : {((IMotorBikeSaleLine)x).ChassisNo}")
                    .ToList();

            string items =
                bikes.Count > 0
                    ? string.Join("; ", bikes)
                    : string.Join("; ", own.Select(x => x.ProductName).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct());

            result.Add(
                new Sale
                {
                    Source = source,
                    PaymentId = row.SalesInvoicePaymentId,
                    InvoiceId = row.SalesInvoiceId,
                    InvoicePublicId = row.PublicId,
                    InvoiceNo = row.InvoiceNo,
                    InvoiceDate = row.InvoiceDate,
                    BranchId = row.BranchId,
                    CustomerName = row.CustomerName,
                    CustomerPhone = row.CustomerPhone,
                    ItemText = Limit(items, 400),
                    CardName = row.CardName,
                    TenureMonths = row.TenureMonths,
                    SchemeCode = (row.EmiSchemeCode ?? string.Empty).Trim(),
                    ClaimLedgerCode = (row.EmiClaimLedgerCode ?? string.Empty).Trim(),
                    ClaimCharge = row.EmiClaimChargeAmount,
                    ClaimInterest = row.EmiClaimInterestAmount
                });
        }

        return result;
    }

    // The claimable EMI rows of a brand : of the period, or the
    // given rows (keys). The brand of a row : the brand of its
    // scheme; a row without a known scheme : the brand whose EMI
    // Claim Receivable ledger the sale debited.
    private async Task<List<Sale>> BrandSalesAsync
    (
        BrandManagementEntity brand,
        DateOnly from,
        DateOnly to,
        List<EmiClaimSaleKeyDto>? keys
    )
    {
        List<long>? Ids(string source) =>
            keys?.Where(x => string.Equals((x.Source ?? string.Empty).Trim(), source, StringComparison.OrdinalIgnoreCase))
                .Select(x => x.PaymentId)
                .Distinct()
                .ToList();

        List<Sale> all = new();

        foreach (string source in new[] { "MB", "SP", "AC" })
        {
            List<long>? ids = Ids(source);

            if (ids != null && ids.Count == 0)
            {
                continue;
            }

            all.AddRange(
                source == "MB"
                    ? await SalesOfAsync<SalesInvoicesMb, SalesInvoicesMbLines, SalesInvoicesMbPayments>(source, from, to, ids)
                : source == "SP"
                    ? await SalesOfAsync<SalesInvoicesSp, SalesInvoicesSpLines, SalesInvoicesSpPayments>(source, from, to, ids)
                    : await SalesOfAsync<SalesInvoicesAc, SalesInvoicesAcLines, SalesInvoicesAcPayments>(source, from, to, ids));
        }

        if (all.Count == 0)
        {
            return all;
        }

        Dictionary<string, string> brandOfScheme =
            (await _context.Set<SchemesEntity>().AsNoTracking()
                .Select(x => new { x.SchemeCode, x.BrandCode })
                .ToListAsync())
            .GroupBy(x => (x.SchemeCode ?? string.Empty).Trim().ToUpperInvariant())
            .ToDictionary(g => g.Key, g => (g.First().BrandCode ?? string.Empty).Trim());

        string brandCode = (brand.BrandCode ?? string.Empty).Trim();

        string brandLedger = (brand.EmiClaimLedgerCode ?? string.Empty).Trim();

        return all
            .Where(x =>
                brandOfScheme.TryGetValue(x.SchemeCode.ToUpperInvariant(), out string? code)
                    ? string.Equals(code, brandCode, StringComparison.OrdinalIgnoreCase)
                    : brandLedger.Length > 0 && string.Equals(x.ClaimLedgerCode, brandLedger, StringComparison.OrdinalIgnoreCase))
            .OrderBy(x => x.InvoiceDate)
            .ThenBy(x => x.InvoiceNo)
            .ThenBy(x => x.PaymentId)
            .ToList();
    }

    // The sales already on a live sheet (other than the given one)
    private async Task<HashSet<string>> TakenAsync(long exceptSheetId)
    {
        var rows =
            await Lines.AsNoTracking()
                .Where(x => x.IsActive && x.EmiClaimSheetId != exceptSheetId)
                .Select(x => new { x.Source, x.SalesInvoicePaymentId })
                .ToListAsync();

        return rows.Select(x => Key(x.Source, x.SalesInvoicePaymentId)).ToHashSet();
    }

    private async Task<BrandManagementEntity> BrandAsync(long brandId) =>
        await _context.Set<BrandManagementEntity>().AsNoTracking()
            .FirstOrDefaultAsync(x => x.BrandManagementId == brandId && !x.IsDeleted)
        ?? throw new InvalidOperationException("Choose the brand.");

    private static EmiClaimSaleDto ToDto(Sale x, Dictionary<long, string> branches) =>
        new()
        {
            LineId = 0,
            Source = x.Source,
            PaymentId = x.PaymentId,
            InvoiceNo = x.InvoiceNo,
            InvoiceDate = Day(x.InvoiceDate),
            BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
            CustomerName = x.CustomerName,
            CustomerPhone = x.CustomerPhone,
            ItemText = x.ItemText,
            CardName = x.CardName,
            TenureMonths = x.TenureMonths,
            SchemeCode = x.SchemeCode,
            ClaimCharge = x.ClaimCharge,
            ClaimInterest = x.ClaimInterest,
            ClaimAmount = x.ClaimAmount,
            ApprovedAmount = x.ClaimAmount
        };

    private static EmiClaimSaleDto ToDto(EmiClaimSheetLines x, Dictionary<long, string> branches) =>
        new()
        {
            LineId = x.EmiClaimSheetLineId,
            Source = x.Source,
            PaymentId = x.SalesInvoicePaymentId,
            InvoiceNo = x.InvoiceNo,
            InvoiceDate = Day(x.InvoiceDate),
            BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
            CustomerName = x.CustomerName,
            CustomerPhone = x.CustomerPhone,
            ItemText = x.ItemText,
            CardName = x.CardName,
            TenureMonths = x.TenureMonths,
            SchemeCode = x.SchemeCode,
            ClaimCharge = x.ClaimCharge,
            ClaimInterest = x.ClaimInterest,
            ClaimAmount = x.ClaimAmount,
            ApprovedAmount = x.ApprovedAmount,
            CutReason = x.CutReason,
            CutVoucherNo = x.CutVoucherNo
        };


    public Task<List<EmiClaimHistoryDto>> GetHistoryAsync() =>
        EmiClaimHistory.GetAsync(_context, HistoryModule, HistoryEntity);


    //===========================================================
    // The page : the sheets, the brands
    //===========================================================

    public async Task<EmiClaimSheetsPageDto> GetPageAsync()
    {
        List<EmiClaimSheets> sheets =
            await Sheets.AsNoTracking()
                .OrderByDescending(x => x.EmiClaimSheetId)
                .ToListAsync();

        List<string> schemeBrands =
            await _context.Set<SchemesEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => x.BrandCode)
                .Distinct()
                .ToListAsync();

        List<BrandManagementEntity> brands =
            await _context.Set<BrandManagementEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderBy(x => x.BrandName)
                .ToListAsync();

        EmiClaimSheetsPageDto page =
            new()
            {
                Today = Day(Today())
            };

        foreach (EmiClaimSheets sheet in sheets)
        {
            EmiClaimSheetRowDto row = new();

            Fill(row, sheet);

            page.Sheets.Add(row);
        }

        page.Brands =
            brands
                .Where(x =>
                    !string.IsNullOrWhiteSpace(x.EmiClaimLedgerCode)
                    || schemeBrands.Any(code => string.Equals((code ?? string.Empty).Trim(), (x.BrandCode ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase)))
                .Select(x => new EmiClaimBrandDto
                {
                    BrandId = x.BrandManagementId,
                    BrandCode = x.BrandCode,
                    BrandName = x.BrandName,
                    ClaimLedgerCode = x.EmiClaimLedgerCode,
                    ClaimLedgerName = x.EmiClaimLedgerName
                })
                .ToList();

        return page;
    }


    //===========================================================
    // The sales that wait for a sheet
    //===========================================================

    public async Task<List<EmiClaimSaleDto>> GetCandidatesAsync(long brandId, string from, string to, Guid? sheetPublicId)
    {
        BrandManagementEntity brand = await BrandAsync(brandId);

        DateOnly fromDate = ParseDay(from, "From date");

        DateOnly toDate = ParseDay(to, "To date");

        if (toDate < fromDate)
        {
            throw new InvalidOperationException("The To date is before the From date.");
        }

        long sheetId =
            sheetPublicId.HasValue
                ? await Sheets.AsNoTracking().Where(x => x.PublicId == sheetPublicId.Value).Select(x => x.EmiClaimSheetId).FirstOrDefaultAsync()
                : 0;

        HashSet<string> taken = await TakenAsync(sheetId);

        Dictionary<long, string> branches = await BranchNamesAsync();

        return (await BrandSalesAsync(brand, fromDate, toDate, null))
            .Where(x => !taken.Contains(Key(x.Source, x.PaymentId)))
            .Select(x => ToDto(x, branches))
            .ToList();
    }


    //===========================================================
    // One sheet
    //===========================================================

    private async Task<EmiClaimSheets> LoadAsync(Guid publicId) =>
        await Sheets.FirstOrDefaultAsync(x => x.PublicId == publicId)
        ?? throw new KeyNotFoundException("The claim sheet was not found.");

    private async Task<EmiClaimSheetDto> ToSheetDtoAsync(EmiClaimSheets sheet)
    {
        List<EmiClaimSheetLines> lines =
            await Lines.AsNoTracking()
                .Where(x => x.EmiClaimSheetId == sheet.EmiClaimSheetId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        Dictionary<long, string> branches = await BranchNamesAsync();

        EmiClaimSheetDto dto = new();

        Fill(dto, sheet);

        dto.BrandCode = sheet.BrandCode;
        dto.BranchName = branches.GetValueOrDefault(sheet.BranchId, string.Empty);
        dto.ClaimCharge = sheet.ClaimCharge;
        dto.ClaimInterest = sheet.ClaimInterest;
        dto.ApprovalDate = Day(sheet.ApprovalDate);
        dto.Lines = lines.Select(x => ToDto(x, branches)).ToList();

        return dto;
    }

    public async Task<EmiClaimSheetDto> GetAsync(Guid publicId)
    {
        EmiClaimSheets sheet =
            await Sheets.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The claim sheet was not found.");

        return await ToSheetDtoAsync(sheet);
    }


    //===========================================================
    // Save a Draft (new or changed)
    //===========================================================

    private sealed class Input
    {
        public BrandManagementEntity Brand = null!;

        public DateOnly SheetDate;

        public DateOnly From;

        public DateOnly To;

        public string Remarks = string.Empty;

        public List<Sale> Sales = new();
    }

    private async Task<Input> ReadAsync(SaveEmiClaimSheetDto dto, long sheetId)
    {
        if (dto == null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        Input input =
            new()
            {
                Brand = await BrandAsync(dto.BrandId),
                SheetDate = ParseDay(dto.SheetDate, "Sheet date"),
                From = ParseDay(dto.PeriodFrom, "From date"),
                To = ParseDay(dto.PeriodTo, "To date"),
                Remarks = Limit(dto.Remarks, 500)
            };

        if (input.To < input.From)
        {
            throw new InvalidOperationException("The To date is before the From date.");
        }

        if (input.SheetDate > Today())
        {
            throw new InvalidOperationException("The sheet date cannot be in the future.");
        }

        List<EmiClaimSaleKeyDto> keys =
            (dto.Sales ?? new List<EmiClaimSaleKeyDto>())
                .Where(x => x != null && x.PaymentId > 0)
                .GroupBy(x => Key((x.Source ?? string.Empty).Trim().ToUpperInvariant(), x.PaymentId))
                .Select(g => g.First())
                .ToList();

        if (keys.Count == 0)
        {
            throw new InvalidOperationException("Tick at least one sale for the sheet.");
        }

        input.Sales = await BrandSalesAsync(input.Brand, input.From, input.To, keys);

        if (input.Sales.Count != keys.Count)
        {
            throw new InvalidOperationException(
                "Some ticked sales can no longer be claimed (cancelled or of another brand). Load the sales again.");
        }

        Sale? outside =
            input.Sales.FirstOrDefault(x => x.InvoiceDate < input.From || x.InvoiceDate > input.To);

        if (outside != null)
        {
            throw new InvalidOperationException(
                $"{outside.InvoiceNo} ({outside.InvoiceDate:dd-MM-yyyy}) is outside the period of the sheet.");
        }

        HashSet<string> taken = await TakenAsync(sheetId);

        Sale? used =
            input.Sales.FirstOrDefault(x => taken.Contains(Key(x.Source, x.PaymentId)));

        if (used != null)
        {
            throw new InvalidOperationException(
                $"{used.InvoiceNo} is already on another claim sheet. Load the sales again.");
        }

        return input;
    }

    private static EmiClaimSheetLines NewLine(Sale x) =>
        new()
        {
            Source = x.Source,
            SalesInvoicePaymentId = x.PaymentId,
            SalesInvoiceId = x.InvoiceId,
            InvoicePublicId = x.InvoicePublicId,
            InvoiceNo = Limit(x.InvoiceNo, 40),
            InvoiceDate = x.InvoiceDate,
            BranchId = x.BranchId,
            CustomerName = Limit(x.CustomerName, 250),
            CustomerPhone = Limit(x.CustomerPhone, 40),
            ItemText = Limit(x.ItemText, 400),
            CardName = Limit(x.CardName, 150),
            TenureMonths = x.TenureMonths,
            SchemeCode = Limit(x.SchemeCode, 20),
            ClaimLedgerCode = Limit(x.ClaimLedgerCode, 40),
            ClaimCharge = x.ClaimCharge,
            ClaimInterest = x.ClaimInterest,
            ClaimAmount = x.ClaimAmount,
            ApprovedAmount = x.ClaimAmount,
            IsActive = true
        };

    private static void ApplyHeader(EmiClaimSheets sheet, Input input)
    {
        sheet.SheetDate = input.SheetDate;
        sheet.BrandId = input.Brand.BrandManagementId;
        sheet.BrandCode = Limit(input.Brand.BrandCode, 30);
        sheet.BrandName = Limit(input.Brand.BrandName, 200);
        sheet.PeriodFrom = input.From;
        sheet.PeriodTo = input.To;
        sheet.Remarks = input.Remarks;
        sheet.SaleCount = input.Sales.Count;
        sheet.ClaimCharge = input.Sales.Sum(x => x.ClaimCharge);
        sheet.ClaimInterest = input.Sales.Sum(x => x.ClaimInterest);
        sheet.ClaimTotal = input.Sales.Sum(x => x.ClaimAmount);
        sheet.ApprovedTotal = sheet.ClaimTotal;
        sheet.CutTotal = 0m;
    }

    public async Task<EmiClaimSheetDto> CreateAsync(SaveEmiClaimSheetDto dto, long userId)
    {
        Input input = await ReadAsync(dto, 0);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // the branch of the number : of the first sale
        long branchId = input.Sales[0].BranchId;

        EmiClaimSheets sheet =
            new()
            {
                // ECS-010101-2627-11-00001 : branch, financial year,
                // month of the sheet date, serial of that month
                SheetNo = (await _numbers.NextAsync(SheetType, branchId, input.SheetDate)).VoucherNo,
                BranchId = branchId,
                Status = EmiClaimSheetStatuses.Draft,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        ApplyHeader(sheet, input);

        Sheets.Add(sheet);

        await _context.SaveChangesAsync();

        int no = 0;

        foreach (Sale sale in input.Sales)
        {
            EmiClaimSheetLines line = NewLine(sale);

            line.EmiClaimSheetId = sheet.EmiClaimSheetId;
            line.LineNo = ++no;

            Lines.Add(line);
        }

        AddHistory(sheet.EmiClaimSheetId, "Create", "EMI Claim Sheet Created",
            $"{sheet.SheetNo} : {sheet.BrandName}, {sheet.PeriodFrom:dd-MM-yyyy} to {sheet.PeriodTo:dd-MM-yyyy}, {sheet.SaleCount} sale(s), claim Tk {Money(sheet.ClaimTotal)}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await ToSheetDtoAsync(sheet);
    }

    public async Task<EmiClaimSheetDto> UpdateAsync(Guid publicId, SaveEmiClaimSheetDto dto, long userId)
    {
        EmiClaimSheets sheet = await LoadAsync(publicId);

        if (sheet.Status != EmiClaimSheetStatuses.Draft)
        {
            throw new InvalidOperationException($"{sheet.SheetNo} is {sheet.Status} : only a Draft sheet can be changed.");
        }

        Input input = await ReadAsync(dto, sheet.EmiClaimSheetId);

        if (input.Brand.BrandManagementId != sheet.BrandId)
        {
            throw new InvalidOperationException("The brand of a sheet is not changed : cancel it and make a new one.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        List<EmiClaimSheetLines> old =
            await Lines.Where(x => x.EmiClaimSheetId == sheet.EmiClaimSheetId).ToListAsync();

        Dictionary<string, EmiClaimSheetLines> oldByKey =
            old.GroupBy(x => Key(x.Source, x.SalesInvoicePaymentId)).ToDictionary(g => g.Key, g => g.First());

        HashSet<string> wanted =
            input.Sales.Select(x => Key(x.Source, x.PaymentId)).ToHashSet();

        // the sales that left the sheet
        Lines.RemoveRange(old.Where(x => !wanted.Contains(Key(x.Source, x.SalesInvoicePaymentId))));

        int no = 0;

        foreach (Sale sale in input.Sales)
        {
            if (oldByKey.TryGetValue(Key(sale.Source, sale.PaymentId), out EmiClaimSheetLines? line))
            {
                // (the claim as the sale has it now)
                line.ClaimCharge = sale.ClaimCharge;
                line.ClaimInterest = sale.ClaimInterest;
                line.ClaimAmount = sale.ClaimAmount;
                line.ApprovedAmount = sale.ClaimAmount;
                line.ClaimLedgerCode = Limit(sale.ClaimLedgerCode, 40);
                line.ItemText = Limit(sale.ItemText, 400);
            }
            else
            {
                line = NewLine(sale);

                line.EmiClaimSheetId = sheet.EmiClaimSheetId;

                Lines.Add(line);
            }

            line.LineNo = ++no;
        }

        ApplyHeader(sheet, input);

        sheet.ModifiedBy = userId;
        sheet.ModifiedDate = DateTime.UtcNow;

        AddHistory(sheet.EmiClaimSheetId, "Update", "EMI Claim Sheet Changed",
            $"{sheet.SheetNo} : {sheet.PeriodFrom:dd-MM-yyyy} to {sheet.PeriodTo:dd-MM-yyyy}, {sheet.SaleCount} sale(s), claim Tk {Money(sheet.ClaimTotal)}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await ToSheetDtoAsync(sheet);
    }


    //===========================================================
    // Submit (Draft -> Submitted) : sent to the supplier, locked
    //===========================================================

    public async Task SubmitAsync(Guid publicId, long userId)
    {
        EmiClaimSheets sheet = await LoadAsync(publicId);

        if (sheet.Status != EmiClaimSheetStatuses.Draft)
        {
            throw new InvalidOperationException($"{sheet.SheetNo} is {sheet.Status} : only a Draft sheet is submitted.");
        }

        List<EmiClaimSheetLines> lines =
            await Lines.AsNoTracking().Where(x => x.EmiClaimSheetId == sheet.EmiClaimSheetId).OrderBy(x => x.LineNo).ToListAsync();

        if (lines.Count == 0)
        {
            throw new InvalidOperationException($"{sheet.SheetNo} has no sale.");
        }

        // every sale must still stand as it was saved
        BrandManagementEntity brand = await BrandAsync(sheet.BrandId);

        Dictionary<string, Sale> live =
            (await BrandSalesAsync(
                brand,
                sheet.PeriodFrom,
                sheet.PeriodTo,
                lines.Select(x => new EmiClaimSaleKeyDto { Source = x.Source, PaymentId = x.SalesInvoicePaymentId }).ToList()))
            .ToDictionary(x => Key(x.Source, x.PaymentId), x => x);

        foreach (EmiClaimSheetLines line in lines)
        {
            if (!live.TryGetValue(Key(line.Source, line.SalesInvoicePaymentId), out Sale? sale))
            {
                throw new InvalidOperationException(
                    $"{line.InvoiceNo} can no longer be claimed (cancelled). Open the sheet, remove it and save.");
            }

            if (sale.ClaimAmount != line.ClaimAmount)
            {
                throw new InvalidOperationException(
                    $"{line.InvoiceNo} : the claim is now Tk {Money(sale.ClaimAmount)} (the sheet has Tk {Money(line.ClaimAmount)}). Open the sheet and save it again.");
            }
        }

        DateTime now = DateTime.UtcNow;

        sheet.Status = EmiClaimSheetStatuses.Submitted;
        sheet.SubmittedBy = userId;
        sheet.SubmittedDate = now;
        sheet.ModifiedBy = userId;
        sheet.ModifiedDate = now;

        AddHistory(sheet.EmiClaimSheetId, "Submit", "EMI Claim Sheet Submitted",
            $"{sheet.SheetNo} : {sheet.BrandName}, {sheet.SaleCount} sale(s), claim Tk {Money(sheet.ClaimTotal)} sent to the supplier.",
            userId);

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Approve (Submitted -> Approved) : what the supplier agreed
    // to pay per sale. The cut goes back to the company's cost :
    //     Dr EMI Charges / Cr the EMI Claim Receivable of the sale
    // posted as a journal of its own (ECA-...), per branch of the
    // sale.
    //===========================================================

    public async Task<EmiClaimSheetDto> ApproveAsync(Guid publicId, ApproveEmiClaimSheetDto dto, long userId)
    {
        EmiClaimSheets sheet = await LoadAsync(publicId);

        if (sheet.Status != EmiClaimSheetStatuses.Submitted)
        {
            throw new InvalidOperationException($"{sheet.SheetNo} is {sheet.Status} : only a Submitted sheet is approved.");
        }

        DateOnly date =
            string.IsNullOrWhiteSpace(dto?.ApprovalDate)
                ? Today()
                : ParseDay(dto!.ApprovalDate, "Approval date");

        if (date < sheet.SheetDate)
        {
            throw new InvalidOperationException($"The approval date cannot be before the sheet date ({sheet.SheetDate:dd-MM-yyyy}).");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The approval date cannot be in the future.");
        }

        List<EmiClaimSheetLines> lines =
            await Lines.Where(x => x.EmiClaimSheetId == sheet.EmiClaimSheetId).OrderBy(x => x.LineNo).ToListAsync();

        Dictionary<long, ApproveEmiClaimLineDto> given =
            (dto?.Lines ?? new List<ApproveEmiClaimLineDto>())
                .Where(x => x != null)
                .GroupBy(x => x.LineId)
                .ToDictionary(g => g.Key, g => g.First());

        foreach (EmiClaimSheetLines line in lines)
        {
            // a line not sent : approved in full
            decimal approved =
                given.TryGetValue(line.EmiClaimSheetLineId, out ApproveEmiClaimLineDto? row)
                    ? decimal.Round(row.ApprovedAmount, 2)
                    : line.ClaimAmount;

            if (approved < 0m || approved > line.ClaimAmount)
            {
                throw new InvalidOperationException(
                    $"{line.InvoiceNo} : the approved amount must be between 0 and the claim (Tk {Money(line.ClaimAmount)}).");
            }

            string reason = Limit(row?.CutReason, 200);

            if (approved < line.ClaimAmount && reason.Length < 3)
            {
                throw new InvalidOperationException(
                    $"{line.InvoiceNo} : write why the supplier cut Tk {Money(line.ClaimAmount - approved)}.");
            }

            line.ApprovedAmount = approved;
            line.CutReason = approved < line.ClaimAmount ? reason : string.Empty;
        }

        List<EmiClaimSheetLines> cut =
            lines.Where(x => x.ClaimAmount > x.ApprovedAmount).ToList();

        decimal cutTotal = cut.Sum(x => x.ClaimAmount - x.ApprovedAmount);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        string cutVoucherNo = string.Empty;

        if (cutTotal > 0m)
        {
            EmiClaimSheetLines? noLedger = cut.FirstOrDefault(x => string.IsNullOrWhiteSpace(x.ClaimLedgerCode));

            if (noLedger != null)
            {
                throw new InvalidOperationException(
                    $"{noLedger.InvoiceNo} has no EMI Claim Receivable ledger : its claim cannot be cut.");
            }

            string emiCharges =
                (await _postingLedgers.GetLedgerAsync(PostingPurposes.EmiCharges)).LedgerCode;

            List<VoucherPostingLine> journal = new();

            int group = 0;

            // per branch of the sales, then per claim ledger
            foreach (var byBranch in cut.GroupBy(x => x.BranchId).OrderBy(g => g.Key))
            {
                group++;

                decimal branchCut = byBranch.Sum(x => x.ClaimAmount - x.ApprovedAmount);

                journal.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = group,
                        LedgerCode = emiCharges,
                        Debit = branchCut,
                        Credit = 0m,
                        BranchId = byBranch.Key,
                        Narration = Limit($"EMI claim not approved by the supplier : {sheet.BrandName}, sheet {sheet.SheetNo}", 250)
                    });

                foreach (var byLedger in byBranch.GroupBy(x => x.ClaimLedgerCode.Trim()))
                {
                    journal.Add(
                        new VoucherPostingLine
                        {
                            GroupNo = group,
                            LedgerCode = byLedger.Key,
                            Debit = 0m,
                            Credit = byLedger.Sum(x => x.ClaimAmount - x.ApprovedAmount),
                            BranchId = byBranch.Key,
                            Narration = Limit($"EMI claim cut by the supplier : {string.Join(", ", byLedger.Select(x => x.InvoiceNo))}", 250)
                        });
                }
            }

            // ECA-... : numbered by the approval date
            cutVoucherNo =
                (await _numbers.NextAsync(CutType, sheet.BranchId, date)).VoucherNo;

            await _posting.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = CutType,
                    VoucherId = sheet.EmiClaimSheetId,
                    VoucherNo = cutVoucherNo,
                    VoucherDate = date,
                    BranchId = sheet.BranchId,
                    PartyType = string.Empty,
                    PartyCode = string.Empty,
                    ReferenceNo = sheet.SheetNo,
                    Narration = Limit($"EMI Claim Sheet {sheet.SheetNo} approved : {sheet.BrandName}, claim Tk {Money(sheet.ClaimTotal)}, cut by the supplier Tk {Money(cutTotal)}", 500),
                    Lines = journal
                },
                userId);

            foreach (EmiClaimSheetLines line in cut)
            {
                line.CutVoucherId = sheet.EmiClaimSheetId;
                line.CutVoucherNo = Limit(cutVoucherNo, 30);
            }
        }

        DateTime now = DateTime.UtcNow;

        sheet.ApprovedTotal = lines.Sum(x => x.ApprovedAmount);
        sheet.CutTotal = cutTotal;
        sheet.CutVoucherNos = Limit(cutVoucherNo, 200);
        sheet.ApprovalDate = date;
        sheet.ApprovedBy = userId;
        sheet.ApprovedDate = now;
        sheet.ModifiedBy = userId;
        sheet.ModifiedDate = now;

        // nothing approved : nothing is left to collect
        sheet.Status =
            sheet.ApprovedTotal > 0m
                ? EmiClaimSheetStatuses.Approved
                : EmiClaimSheetStatuses.Collected;

        AddHistory(sheet.EmiClaimSheetId, "Approve", "EMI Claim Sheet Approved",
            $"{sheet.SheetNo} : claim Tk {Money(sheet.ClaimTotal)}, approved Tk {Money(sheet.ApprovedTotal)}{(cutTotal > 0m ? $", cut Tk {Money(cutTotal)} (Dr EMI Charges / Cr EMI Claim Receivable, journal {cutVoucherNo})" : string.Empty)}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await ToSheetDtoAsync(sheet);
    }


    //===========================================================
    // Cancel (Draft / Submitted) : its sales are free again
    //===========================================================

    public async Task CancelAsync(Guid publicId, CancelEmiClaimSheetDto dto, long userId)
    {
        EmiClaimSheets sheet = await LoadAsync(publicId);

        if (sheet.Status != EmiClaimSheetStatuses.Draft && sheet.Status != EmiClaimSheetStatuses.Submitted)
        {
            throw new InvalidOperationException(
                $"{sheet.SheetNo} is {sheet.Status} : only a Draft or Submitted sheet can be cancelled.");
        }

        string reason = Limit(dto?.Reason, 300);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("Write why the sheet is cancelled (at least 5 characters).");
        }

        List<EmiClaimSheetLines> lines =
            await Lines.Where(x => x.EmiClaimSheetId == sheet.EmiClaimSheetId).ToListAsync();

        foreach (EmiClaimSheetLines line in lines)
        {
            line.IsActive = false;
        }

        DateTime now = DateTime.UtcNow;

        sheet.Status = EmiClaimSheetStatuses.Cancelled;
        sheet.CancelReason = reason;
        sheet.CancelledBy = userId;
        sheet.CancelledDate = now;
        sheet.ModifiedBy = userId;
        sheet.ModifiedDate = now;

        AddHistory(sheet.EmiClaimSheetId, "Cancel", "EMI Claim Sheet Cancelled",
            $"{sheet.SheetNo} : {sheet.SaleCount} sale(s), claim Tk {Money(sheet.ClaimTotal)}, free for another sheet. Reason : {reason}",
            userId);

        await _context.SaveChangesAsync();
    }

    //===========================================================
    // Close Balance (Approved / Partly Collected -> Closed) : the
    // supplier will not pay the rest. The unpaid balance goes back
    // to the company's cost :
    //     Dr EMI Charges / Cr the EMI Claim Receivable of the sheet
    // a journal of its own (ECA-...). Not taken back.
    //===========================================================

    public async Task<EmiClaimSheetDto> CloseAsync(Guid publicId, CloseEmiClaimSheetDto dto, long userId)
    {
        EmiClaimSheets sheet = await LoadAsync(publicId);

        if (sheet.Status != EmiClaimSheetStatuses.Approved && sheet.Status != EmiClaimSheetStatuses.PartlyCollected)
        {
            throw new InvalidOperationException(
                $"{sheet.SheetNo} is {sheet.Status} : only an Approved or Partly Collected sheet is closed.");
        }

        decimal balance = BalanceOf(sheet);

        if (balance <= 0m)
        {
            throw new InvalidOperationException($"{sheet.SheetNo} has no balance to close.");
        }

        string reason = Limit(dto?.Reason, 300);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("Write why the balance is closed (at least 5 characters).");
        }

        DateOnly date =
            string.IsNullOrWhiteSpace(dto?.CloseDate)
                ? Today()
                : ParseDay(dto!.CloseDate, "Close date");

        if (sheet.ApprovalDate.HasValue && date < sheet.ApprovalDate.Value)
        {
            throw new InvalidOperationException($"The close date cannot be before the approval ({sheet.ApprovalDate.Value:dd-MM-yyyy}).");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The close date cannot be in the future.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        string brandLedger =
            await _context.Set<BrandManagementEntity>().AsNoTracking()
                .Where(x => x.BrandManagementId == sheet.BrandId)
                .Select(x => x.EmiClaimLedgerCode)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        // what each claim ledger of the sheet still carries
        List<KeyValuePair<string, decimal>> outstanding =
            await EmiClaimOutstanding.ByLedgerAsync(_context, sheet.EmiClaimSheetId, brandLedger);

        if (outstanding.Sum(x => x.Value) != balance)
        {
            throw new InvalidOperationException(
                $"{sheet.SheetNo} : its balance (Tk {Money(balance)}) does not match its collections (Tk {Money(outstanding.Sum(x => x.Value))} open). Nothing was closed.");
        }

        if (outstanding.Any(x => x.Key.Length == 0))
        {
            throw new InvalidOperationException(
                $"{sheet.SheetNo} has a sale without an EMI Claim Receivable ledger, and {sheet.BrandName} has none either : set it in Brand Management.");
        }

        string emiCharges =
            (await _postingLedgers.GetLedgerAsync(PostingPurposes.EmiCharges)).LedgerCode;

        List<VoucherPostingLine> journal =
            new()
            {
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = emiCharges,
                    Debit = balance,
                    Credit = 0m,
                    BranchId = sheet.BranchId,
                    Narration = Limit($"EMI claim not paid by the supplier : {sheet.BrandName}, sheet {sheet.SheetNo}", 250)
                }
            };

        foreach (KeyValuePair<string, decimal> part in outstanding)
        {
            journal.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = part.Key,
                    Debit = 0m,
                    Credit = part.Value,
                    BranchId = sheet.BranchId,
                    Narration = Limit($"EMI claim balance closed : sheet {sheet.SheetNo}. {reason}", 250)
                });
        }

        // ECA-... : numbered by the close date
        string voucherNo =
            (await _numbers.NextAsync(CutType, sheet.BranchId, date)).VoucherNo;

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = CutType,
                VoucherId = sheet.EmiClaimSheetId,
                VoucherNo = voucherNo,
                VoucherDate = date,
                BranchId = sheet.BranchId,
                PartyType = string.Empty,
                PartyCode = string.Empty,
                ReferenceNo = sheet.SheetNo,
                Narration = Limit($"EMI Claim Sheet {sheet.SheetNo} closed : {sheet.BrandName}, approved Tk {Money(sheet.ApprovedTotal)}, collected Tk {Money(sheet.CollectedTotal)}, written off Tk {Money(balance)}. {reason}", 500),
                Lines = journal
            },
            userId);

        DateTime now = DateTime.UtcNow;

        // (on top of a cut made by a collection)
        sheet.WrittenOffTotal += balance;
        sheet.CloseDate = date;
        sheet.CloseReason = reason;
        sheet.CloseVoucherNo = Limit(voucherNo, 30);
        sheet.ClosedBy = userId;
        sheet.ClosedDate = now;
        sheet.Status = EmiClaimSheetStatuses.Closed;
        sheet.ModifiedBy = userId;
        sheet.ModifiedDate = now;

        AddHistory(sheet.EmiClaimSheetId, "Close", "EMI Claim Sheet Closed",
            $"{sheet.SheetNo} : approved Tk {Money(sheet.ApprovedTotal)}, collected Tk {Money(sheet.CollectedTotal)}, written off Tk {Money(balance)} (Dr EMI Charges / Cr EMI Claim Receivable, journal {voucherNo}). Reason : {reason}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await ToSheetDtoAsync(sheet);
    }
}
