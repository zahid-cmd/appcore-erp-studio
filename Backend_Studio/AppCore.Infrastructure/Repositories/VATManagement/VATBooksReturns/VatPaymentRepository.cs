//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.VATManagement.VATBooksReturns;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.VATManagement.VATBooksReturns;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.CodeMaster;
using AppCore.Infrastructure.Persistence;

using PostingLedgerCodes =
    AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes;

using SalesInvoicesMbEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb;

using SalesInvoicesMbLinesEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMbLines;

using BranchEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.VATManagement.VATBooksReturns;


//===============================================================
// VAT Payment - MB Repository (hand-written, owner 2026-11-22;
// NO Code Sync)
//
// Pending  : every chassis of a posted, not deleted Sales Invoice
//   - MB with VatPayable > 0, not returned, not on a live challan.
// Pay      : one challan for the ticked chassis (all cleared in
//   full). VAT payable = their sum; adjustment = part of the open
//   VAT Reimbursement - MB balance (0 .. balance, 0 .. payable);
//   paid = the rest, by Cash or Bank only (never cheque, MFS, POS,
//   EMI). Vouchers, both carrying the payment number :
//     Payment Voucher (paid > 0)       Dr VAT Payable - MB
//                                      Cr Cash / Bank
//     Journal Voucher (adjustment > 0) Dr VAT Payable - MB
//                                      Cr VAT Reimbursement - MB
//   Together : Dr VAT Payable (whole) / Cr Reimbursement (adjusted)
//   / Cr Cash or Bank (paid), the owner's journal.
// Cancel   : both vouchers cancelled (reversing entries), the
//   challan Cancelled, its chassis pending again.
// Copy     : the challan copy (PDF / JPG / PNG, 10 MB) kept in the
//   database; a new upload replaces it.
// One pay / cancel at a time (transaction advisory lock) : the
// reimbursement balance and the chassis cannot be used twice.
//===============================================================

public partial class VatPaymentRepository
    : IVatPaymentRepository
{
    private const string Paid = "Paid";

    private const string Cancelled = "Cancelled";

    private const string Pending = "Pending";

    private const string ModeCash = "Cash";

    private const string ModeBank = "Bank";

    private const string ModeAdjusted = "Adjusted";

    private const string ProductMb = "MB";

    private const string PaymentPrefix = "VP-MB-";

    private const string SourceType = "VAT Payment";

    private const string HistoryModule = "VAT Management";

    private const string HistoryEntity = "VAT Payment";

    private const string LedgerTypeGeneral = "General Ledger";

    // Posting Setup purposes (SalesInvoicesMB_VatPayable.sql)
    private const string PurposeVatPayableMb = "VAT-PAYABLE-MB";

    private const string PurposeVatReimbursementMb = "VAT-REIMB-MB";

    // Transaction lock of VAT Payment (key 7301022)
    private const string LockSql = "SELECT pg_advisory_xact_lock(7301022)";

    private const int MaxChassis = 500;

    private const long MaxCopyBytes = 10L * 1024 * 1024;

    // a PDF cannot be made smaller by the page (owner 2026-12-16);
    // pictures are shrunk by the page before they come here
    private const long MaxPdfBytes = 2L * 1024 * 1024;

    // Registration Management > Documents Portal, critical, default OFF
    // (DocumentCopies_ReuploadAfterPrint.sql) : ON = the challan
    // copy may be replaced / removed after a document set that
    // holds it was printed
    private const string SwitchChallanReupload = "CFG-MOD-013-0006";

    // the name the print log (Document Printing) keeps for it
    private const string ChallanPrintTitle = "A-Challan copy";

    // Printed already : one challan serves every chassis paid by
    // it, so once a set with it is printed the copy changes only
    // while the critical switch is ON
    private async Task<bool> CopyPrintLockedAsync(long challanId)
    {
        List<string> chassis =
            await ChallanLines.AsNoTracking()
                .Where(x => x.VatChallanId == challanId && !x.IsCancelled && x.ChassisNo != "")
                .Select(x => x.ChassisNo)
                .Distinct()
                .ToListAsync();

        if (chassis.Count == 0)
        {
            return false;
        }

        bool printed =
            await _context.Set<AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing.DocumentPrintLogs>()
                .AsNoTracking()
                .AnyAsync(x => chassis.Contains(x.ChassisNo) && x.Documents.Contains(ChallanPrintTitle));

        return printed
            && !await _context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations>()
                .AsNoTracking()
                .AnyAsync(x => x.ConfigurationCode == SwitchChallanReupload && !x.IsDeleted && x.IsEnabled);
    }

    private async Task EnsureCopyNotPrintedAsync(VatChallans challan, string doing)
    {
        if (await CopyPrintLockedAsync(challan.VatChallanId))
        {
            throw new InvalidOperationException(
                $"{challan.PaymentNo} : a document set with this challan copy is already printed, so the copy cannot be {doing}. "
                + "An admin must turn ON the switch \"Allow VAT Challan Re-upload After Print\" (Registration Management > Documents Portal) first.");
        }
    }

    // The pop-up shows the lock before a file is chosen : true =
    // the payment has a copy, it is printed, the switch is OFF
    public async Task<bool> IsCopyLockedAsync(Guid publicId)
    {
        long id =
            await Challans.AsNoTracking()
                .Where(x => x.PublicId == publicId)
                .Select(x => x.VatChallanId)
                .FirstOrDefaultAsync();

        if (id == 0 || !await ChallanFiles.AsNoTracking().AnyAsync(x => x.VatChallanId == id))
        {
            return false;
        }

        return await CopyPrintLockedAsync(id);
    }

    private static readonly Dictionary<string, string> CopyTypes =
        new(StringComparer.OrdinalIgnoreCase)
        {
            [".pdf"] = "application/pdf",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png"
        };


    private readonly AppDbContext _context;

    private readonly IPaymentVoucherRepository _paymentVouchers;

    private readonly IJournalVoucherRepository _journalVouchers;

    private readonly IVoucherLedgerRepository _ledgers;

    private readonly IVoucherNumberService _numberService;


    public VatPaymentRepository(
        AppDbContext context,
        IPaymentVoucherRepository paymentVouchers,
        IJournalVoucherRepository journalVouchers,
        IVoucherLedgerRepository ledgers,
        IVoucherNumberService numberService)
    {
        _numberService = numberService;
        _context = context;
        _paymentVouchers = paymentVouchers;
        _journalVouchers = journalVouchers;
        _ledgers = ledgers;
    }


    private DbSet<VatChallans> Challans =>
        _context.Set<VatChallans>();

    private DbSet<VatChallanLines> ChallanLines =>
        _context.Set<VatChallanLines>();

    private DbSet<VatChallanFiles> ChallanFiles =>
        _context.Set<VatChallanFiles>();


    //===========================================================
    // Helpers
    //===========================================================

    private static readonly TimeZoneInfo BusinessZone = FindZone();

    private static TimeZoneInfo FindZone()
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

        return TimeZoneInfo.CreateCustomTimeZone("BDT", TimeSpan.FromHours(6), "BDT", "BDT");
    }

    private static DateOnly Today =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, BusinessZone));

    private static string DateText(DateOnly date) =>
        date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Money(decimal value) =>
        value.ToString("N2", CultureInfo.InvariantCulture);

    private static string Limit(string? value, int max)
    {
        string text = (value ?? string.Empty).Replace("\r", " ").Replace("\n", " ").Trim();

        return text.Length > max ? text.Substring(0, max) : text;
    }

    private static DateOnly ParseDate(string? text, string label)
    {
        if (DateOnly.TryParseExact((text ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            return date;
        }

        throw new InvalidOperationException($"{label} is not a valid date.");
    }

    private async Task InTransactionAsync(Func<Task> work)
    {
        if (_context.Database.CurrentTransaction != null)
        {
            await work();

            return;
        }

        await using IDbContextTransaction transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            await work();

            await transaction.CommitAsync();
        }
        catch
        {
            await transaction.RollbackAsync();

            throw;
        }
    }

    // One pay / cancel at a time (released at commit / rollback)
    private Task LockAsync() =>
        _context.Database.ExecuteSqlRawAsync(LockSql);

    private void AddHistory(long challanId, string type, string title, string description, long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = HistoryEntity,
                EntityId = challanId,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = Limit(description, 1000),
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }

    // (owner 2026-12-15) VAT Payment No : one series for Motor Bikes,
    // Spare Parts & Lubricants and Accessories, made like a voucher
    // number : PVAT-010101-2627-12-00001 (branch, year, month, serial)
    private const string PaymentNoPrefix = "PVAT";

    private async Task<string> NextPaymentNoAsync(long branchId, DateOnly date)
    {
        VoucherPeriodDto period =
            await _numberService.ResolvePeriodAsync(branchId, date);

        string prefix =
            CodeGenerator.GenerateVoucherNoPrefix(
                PaymentNoPrefix,
                period.BranchDigits,
                period.FinancialYearCode,
                period.PeriodMonth);

        List<string> nos =
            await Challans.AsNoTracking()
                .Where(x => x.PaymentNo.StartsWith(prefix))
                .Select(x => x.PaymentNo)
                .ToListAsync();

        int max =
            nos.Select(x => int.TryParse(x.Substring(prefix.Length), NumberStyles.Integer, CultureInfo.InvariantCulture, out int n) ? n : 0)
                .DefaultIfEmpty(0)
                .Max();

        if (max >= 99999)
        {
            throw new InvalidOperationException($"VAT Payment numbers for {period.FinancialYearCode}-{period.PeriodMonth:D2} are exhausted (99999).");
        }

        return $"{prefix}{max + 1:D5}";
    }

    public async Task<string> GetNextPaymentNoAsync(long branchId, string? date)
    {
        DateOnly day =
            DateOnly.TryParseExact((date ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly parsed)
                ? parsed
                : Today;

        try
        {
            return await NextPaymentNoAsync(branchId, day);
        }
        catch (InvalidOperationException)
        {
            // no open year for the date : the save says why
            return string.Empty;
        }
    }

    // "VAT Challan 1234" / "challan pending"
    private static string ChallanText(string challanNo) =>
        challanNo.Length > 0 ? $"VAT Challan {challanNo}" : "challan pending";

    // The challan no and date of a paid payment : entered (or
    // corrected) after the money is paid
    public async Task<VatPaymentResultDto> SaveChallanAsync(Guid publicId, VatChallanEntryDto dto, long userId)
    {
        dto ??= new VatChallanEntryDto();

        string challanNo = Limit(dto.ChallanNo, 60);

        if (challanNo.Length == 0)
        {
            throw new InvalidOperationException("Challan No is required.");
        }

        DateOnly challanDate = ParseDate(dto.ChallanDate, "Challan Date");

        if (challanDate > Today)
        {
            throw new InvalidOperationException("Challan Date cannot be in the future.");
        }

        VatChallans challan =
            await Challans.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The VAT payment was not found (refresh the page).");

        if (challan.Status != Paid)
        {
            throw new InvalidOperationException($"{challan.PaymentNo} is {challan.Status}.");
        }

        string challanKey = challanNo.ToLowerInvariant();

        bool taken =
            await Challans.AsNoTracking()
                .AnyAsync(x => x.Status == Paid && x.VatChallanId != challan.VatChallanId && x.ChallanNo.ToLower() == challanKey);

        if (taken)
        {
            throw new InvalidOperationException($"Challan No {challanNo} is already on another VAT payment.");
        }

        string before = challan.ChallanNo;

        challan.ChallanNo = challanNo;
        challan.ChallanDate = challanDate;
        challan.ModifiedBy = userId;
        challan.ModifiedDate = DateTime.UtcNow;

        AddHistory(challan.VatChallanId, "Update", before.Length == 0 ? "VAT Challan Entered" : "VAT Challan Corrected",
            before.Length == 0
                ? $"{challan.PaymentNo} : VAT Challan {challanNo} dated {challanDate:dd-MMM-yyyy}."
                : $"{challan.PaymentNo} : VAT Challan {before} changed to {challanNo} dated {challanDate:dd-MMM-yyyy}.",
            userId);

        await _context.SaveChangesAsync();

        return new VatPaymentResultDto
        {
            PublicId = challan.PublicId,
            PaymentNo = challan.PaymentNo,
            ChallanNo = challan.ChallanNo
        };
    }

    private Task<string> NextPaymentNoAsync() =>
        NextPaymentNoAsync(PaymentPrefix);

    private async Task<string> NextPaymentNoAsync(string prefix)
    {
        List<string> nos =
            await Challans.AsNoTracking()
                .Where(x => x.PaymentNo.StartsWith(prefix))
                .Select(x => x.PaymentNo)
                .ToListAsync();

        int max =
            nos.Select(x => int.TryParse(x.Substring(prefix.Length), NumberStyles.Integer, CultureInfo.InvariantCulture, out int n) ? n : 0)
                .DefaultIfEmpty(0)
                .Max();

        return $"{prefix}{max + 1:000000}";
    }

    // The open VAT Reimbursement - MB balance : debits - credits of
    // every posted entry (reversals included), never below 0
    private async Task<decimal> ReimbursementBalanceAsync(string ledgerCode)
    {
        if (ledgerCode.Length == 0)
        {
            return 0m;
        }

        string upper = ledgerCode.ToUpperInvariant();

        decimal balance =
            await _context.Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => x.LedgerCode == ledgerCode || x.LedgerCode == upper)
                .SumAsync(x => (decimal?)(x.Debit - x.Credit)) ?? 0m;

        return Math.Max(0m, Math.Round(balance, 2));
    }

    // Chassis still to pay : posted MB sale lines with VAT payable,
    // not returned, not on a live challan
    private IQueryable<PendingLine> PendingQuery()
    {
        IQueryable<long> onChallan =
            ChallanLines.Where(x => !x.IsCancelled).Select(x => x.SalesInvoiceLineId);

        return
            from l in _context.Set<SalesInvoicesMbLinesEntity>().AsNoTracking()
            join h in _context.Set<SalesInvoicesMbEntity>().AsNoTracking()
                on l.SalesInvoiceId equals h.SalesInvoiceId
            where h.Status == "Posted"
                  && !h.IsDeleted
                  && l.VatPayable > 0m
                  && l.ReturnedQuantity < l.Quantity
                  && !onChallan.Contains(l.SalesInvoiceLineId)
            select new PendingLine
            {
                SalesInvoiceLineId = l.SalesInvoiceLineId,
                SalesInvoiceId = h.SalesInvoiceId,
                InvoiceNo = h.InvoiceNo,
                InvoiceDate = h.InvoiceDate,
                BranchId = h.BranchId,
                BranchName = h.BranchName,
                CustomerCode = h.CustomerCode,
                CustomerName = h.CustomerName,
                ModelName = l.ProductName,
                ChassisNo = l.ChassisNo,
                EngineNo = l.EngineNo,
                VatPayable = l.VatPayable,
                LineNo = l.LineNo
            };
    }

    private sealed class PendingLine
    {
        public long SalesInvoiceLineId { get; set; }

        public long SalesInvoiceId { get; set; }

        public string InvoiceNo { get; set; } = string.Empty;

        public DateOnly InvoiceDate { get; set; }

        public long BranchId { get; set; }

        public string BranchName { get; set; } = string.Empty;

        public string CustomerCode { get; set; } = string.Empty;

        public string CustomerName { get; set; } = string.Empty;

        public string ModelName { get; set; } = string.Empty;

        public string ChassisNo { get; set; } = string.Empty;

        public string EngineNo { get; set; } = string.Empty;

        public decimal VatPayable { get; set; }

        public int LineNo { get; set; }
    }


    //===========================================================
    // Page
    //===========================================================

    public async Task<VatPaymentPageDto> GetPageAsync(long branchId)
    {
        string payableCode = PostingLedgerCodes.TryGet(_context, PurposeVatPayableMb);

        string reimbursementCode = PostingLedgerCodes.TryGet(_context, PurposeVatReimbursementMb);

        Dictionary<string, VoucherLedgerDto> ledgers =
            await _ledgers.GetByCodesAsync(new[] { payableCode, reimbursementCode }.Where(x => x.Length > 0));

        string NameOf(string code) =>
            code.Length > 0 && ledgers.TryGetValue(code, out VoucherLedgerDto? ledger) ? ledger.LedgerName : string.Empty;

        List<PendingLine> pending =
            await PendingQuery()
                .OrderByDescending(x => x.InvoiceDate)
                .ThenByDescending(x => x.SalesInvoiceId)
                .ThenBy(x => x.LineNo)
                .ToListAsync();

        List<VatChallans> challans =
            await Challans.AsNoTracking()
                .Where(x => x.ProductType == ProductMb)
                .OrderByDescending(x => x.ChallanDate)
                .ThenByDescending(x => x.VatChallanId)
                .ToListAsync();

        List<long> paidIds = challans.Where(x => x.Status == Paid).Select(x => x.VatChallanId).ToList();

        List<VatChallanLines> paidLines =
            await ChallanLines.AsNoTracking()
                .Where(x => !x.IsCancelled && paidIds.Contains(x.VatChallanId))
                .OrderBy(x => x.VatChallanId)
                .ThenBy(x => x.LineNo)
                .ToListAsync();

        List<long> challanIds = challans.Select(x => x.VatChallanId).ToList();

        Dictionary<long, string> copies =
            await ChallanFiles.AsNoTracking()
                .Where(x => challanIds.Contains(x.VatChallanId))
                .ToDictionaryAsync(x => x.VatChallanId, x => x.FileName);

        List<long> branchIds =
            challans.Select(x => x.BranchId)
                .Concat(paidLines.Select(x => x.InvoiceBranchId))
                .Append(branchId)
                .Distinct()
                .ToList();

        Dictionary<long, string> branches =
            await _context.Set<BranchEntity>()
                .AsNoTracking()
                .Where(x => branchIds.Contains(x.BranchId))
                .ToDictionaryAsync(x => x.BranchId, x => x.BranchName);

        Dictionary<long, VatChallans> challanById = challans.ToDictionary(x => x.VatChallanId);

        List<VatChassisRowDto> chassis =
            pending.Select(
                    x => new VatChassisRowDto
                    {
                        SalesInvoiceLineId = x.SalesInvoiceLineId,
                        SalesInvoiceId = x.SalesInvoiceId,
                        InvoiceNo = x.InvoiceNo,
                        InvoiceDate = DateText(x.InvoiceDate),
                        BranchId = x.BranchId,
                        BranchName = x.BranchName,
                        CustomerCode = x.CustomerCode,
                        CustomerName = x.CustomerName,
                        ModelName = x.ModelName,
                        ChassisNo = x.ChassisNo,
                        EngineNo = x.EngineNo,
                        VatPayable = x.VatPayable,
                        Status = Pending
                    })
                .ToList();

        foreach (VatChallanLines line in paidLines)
        {
            VatChallans c = challanById[line.VatChallanId];

            chassis.Add(
                new VatChassisRowDto
                {
                    SalesInvoiceLineId = line.SalesInvoiceLineId,
                    SalesInvoiceId = line.SalesInvoiceId,
                    InvoiceNo = line.InvoiceNo,
                    InvoiceDate = DateText(line.InvoiceDate),
                    BranchId = line.InvoiceBranchId,
                    BranchName = branches.GetValueOrDefault(line.InvoiceBranchId, string.Empty),
                    CustomerCode = line.CustomerCode,
                    CustomerName = line.CustomerName,
                    ModelName = line.ModelName,
                    ChassisNo = line.ChassisNo,
                    EngineNo = line.EngineNo,
                    VatPayable = line.VatPayable,
                    Status = Paid,
                    ChallanPublicId = c.PublicId.ToString(),
                    PaymentNo = c.PaymentNo,
                    ChallanNo = c.ChallanNo,
                    ChallanDate = DateText(c.ChallanDate)
                });
        }

        List<VatChallanRowDto> rows =
            challans.Select(
                    x => new VatChallanRowDto
                    {
                        VatChallanId = x.VatChallanId,
                        PublicId = x.PublicId,
                        PaymentNo = x.PaymentNo,
                        ChallanNo = x.ChallanNo,
                        ChallanDate = DateText(x.ChallanDate),
                        BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                        ChassisCount = x.ChassisCount,
                        VatPayable = x.VatPayable,
                        Adjustment = x.Adjustment,
                        PaidAmount = x.PaidAmount,
                        PayMode = x.PayMode,
                        PayLedgerName = x.PayLedgerName,
                        BankReference = x.BankReference,
                        PaymentVoucherNo = x.PaymentVoucherNo,
                        JournalVoucherNo = x.JournalVoucherNo,
                        HasCopy = copies.ContainsKey(x.VatChallanId),
                        CopyFileName = copies.GetValueOrDefault(x.VatChallanId, string.Empty),
                        Status = x.Status,
                        CancelReason = x.CancelReason,
                        Narration = x.Narration
                    })
                .ToList();

        string setupNote =
            payableCode.Length == 0
                ? "Posting Setup : choose the ledger of \"VAT Payable - Motor Bikes\" (VAT-PAYABLE-MB) before paying."
                : reimbursementCode.Length == 0
                    ? "Posting Setup : \"VAT Reimbursement - Motor Bikes\" (VAT-REIMB-MB) has no ledger : no adjustment is possible until it is chosen."
                    : string.Empty;

        return new VatPaymentPageDto
        {
            Today = DateText(Today),
            BranchId = branchId,
            BranchName = branches.GetValueOrDefault(branchId, string.Empty),
            PayableLedgerCode = payableCode,
            PayableLedgerName = NameOf(payableCode),
            ReimbursementLedgerCode = reimbursementCode,
            ReimbursementLedgerName = NameOf(reimbursementCode),
            ReimbursementBalance = await ReimbursementBalanceAsync(reimbursementCode),
            SetupNote = setupNote,
            PayNote = HeadOfficeNote(await HeadOfficeAsync(branchId)),
            Chassis = chassis,
            Challans = rows
        };
    }


    //===========================================================
    // Pay
    //===========================================================

    public async Task<VatPaymentResultDto> PayAsync(
        PayVatDto dto,
        long branchId,
        long userId)
    {
        dto ??= new PayVatDto();

        if (branchId <= 0)
        {
            throw new InvalidOperationException("Choose your branch (top bar) before paying.");
        }

        // (owner 2026-12-15) VAT is paid centrally from the Head
        // Office when the company has one
        string headOfficeNote = HeadOfficeNote(await HeadOfficeAsync(branchId));

        if (headOfficeNote.Length > 0)
        {
            throw new InvalidOperationException(headOfficeNote);
        }

        // (owner 2026-12-15) the challan comes after the money is
        // paid : '' = entered later from the Challans tab. The date
        // is the payment date (the date of the vouchers).
        string challanNo = Limit(dto.ChallanNo, 60);

        DateOnly challanDate = ParseDate(dto.ChallanDate, "Payment Date");

        if (challanDate > Today)
        {
            throw new InvalidOperationException("Payment Date cannot be in the future.");
        }

        List<long> lineIds = (dto.LineIds ?? new List<long>()).Where(x => x > 0).Distinct().ToList();

        if (lineIds.Count == 0)
        {
            throw new InvalidOperationException("Tick at least one chassis to pay.");
        }

        if (lineIds.Count > MaxChassis)
        {
            throw new InvalidOperationException($"At most {MaxChassis} chassis per challan.");
        }

        decimal adjustment = dto.Adjustment;

        if (adjustment < 0m || !Taka.IsWhole(adjustment))
        {
            throw new InvalidOperationException("Adjustment must be 0 or more, in whole taka (no paisa).");
        }

        string payableCode = PostingLedgerCodes.Get(_context, PurposeVatPayableMb);

        string reimbursementCode =
            adjustment > 0m
                ? PostingLedgerCodes.Get(_context, PurposeVatReimbursementMb)
                : PostingLedgerCodes.TryGet(_context, PurposeVatReimbursementMb);

        VatPaymentResultDto result = new();

        await InTransactionAsync(
            async () =>
            {
                await LockAsync();

                //===================================================
                // The ticked chassis : all still pending
                //===================================================

                List<PendingLine> lines =
                    await PendingQuery()
                        .Where(x => lineIds.Contains(x.SalesInvoiceLineId))
                        .OrderBy(x => x.InvoiceDate)
                        .ThenBy(x => x.SalesInvoiceId)
                        .ThenBy(x => x.LineNo)
                        .ToListAsync();

                if (lines.Count != lineIds.Count)
                {
                    int gone = lineIds.Count - lines.Count;

                    throw new InvalidOperationException(
                        $"{gone} of the ticked chassis {(gone == 1 ? "is" : "are")} no longer pending (paid on another challan, returned or the sale cancelled). Refresh the page and tick again.");
                }

                decimal vatPayable = lines.Sum(x => x.VatPayable);

                //===================================================
                // Adjustment : <= open balance, <= VAT payable
                //===================================================

                if (adjustment > vatPayable)
                {
                    throw new InvalidOperationException(
                        $"The adjustment ({Money(adjustment)}) cannot be more than the VAT payable ({Money(vatPayable)}).");
                }

                if (adjustment > 0m)
                {
                    decimal balance = await ReimbursementBalanceAsync(reimbursementCode);

                    if (adjustment > balance)
                    {
                        throw new InvalidOperationException(
                            $"The adjustment ({Money(adjustment)}) is more than the open VAT Reimbursement - MB balance ({Money(balance)}).");
                    }
                }

                decimal paid = vatPayable - adjustment;

                //===================================================
                // Payment Desk : Cash / Bank only, one mode
                //===================================================

                List<PaymentVoucherCreditDto> credits =
                    paid > 0m
                        ? (dto.Credits ?? new List<PaymentVoucherCreditDto>())
                        : new List<PaymentVoucherCreditDto>();

                string payMode = ModeAdjusted;

                string payLedgerCode = string.Empty;

                string payLedgerName = string.Empty;

                string bankReference = string.Empty;

                if (paid > 0m)
                {
                    if (credits.Count == 0)
                    {
                        throw new InvalidOperationException(
                            $"Add the payment of {Money(paid)} on the Payment Desk (Cash or Bank).");
                    }

                    foreach (PaymentVoucherCreditDto credit in credits)
                    {
                        string mode = (credit.Mode ?? string.Empty).Trim();

                        if (!string.Equals(mode, ModeCash, StringComparison.OrdinalIgnoreCase)
                            && !string.Equals(mode, ModeBank, StringComparison.OrdinalIgnoreCase))
                        {
                            throw new InvalidOperationException(
                                "VAT is paid by Cash (deposited at the bank) or Bank (online challan) only : never cheque, MFS, POS or EMI.");
                        }

                        credit.Mode = string.Equals(mode, ModeCash, StringComparison.OrdinalIgnoreCase) ? ModeCash : ModeBank;

                        credit.ShortNotes = Limit($"A-Challan {challanNo}", 250);

                        credit.CheckNo = string.Empty;
                        credit.CheckDate = string.Empty;
                        credit.PayeeName = string.Empty;
                        credit.PayeeAccount = string.Empty;
                        credit.ChargePercent = 0m;
                        credit.ChargeAmount = 0m;
                        credit.ChargeBorneBy = string.Empty;

                        if (credit.Mode == ModeCash)
                        {
                            credit.TransactionRef = string.Empty;
                        }
                    }

                    if (credits.Select(x => x.Mode).Distinct().Count() > 1)
                    {
                        throw new InvalidOperationException("One payment mode per challan : Cash or Bank.");
                    }

                    decimal desk = credits.Sum(x => x.Amount);

                    if (desk != paid)
                    {
                        throw new InvalidOperationException(
                            $"The payment ({Money(desk)}) must equal the amount to pay ({Money(paid)} = VAT payable {Money(vatPayable)} - adjustment {Money(adjustment)}).");
                    }

                    payMode = credits[0].Mode;

                    List<string> codes =
                        credits.Select(x => (x.LedgerCode ?? string.Empty).Trim()).Distinct().ToList();

                    Dictionary<string, VoucherLedgerDto> accounts =
                        await _ledgers.GetByCodesAsync(codes);

                    payLedgerCode = Limit(string.Join(", ", codes), 40);

                    payLedgerName =
                        Limit(
                            string.Join(", ", codes.Select(c => accounts.TryGetValue(c, out VoucherLedgerDto? a) ? a.LedgerName : c)),
                            250);

                    bankReference =
                        Limit(
                            string.Join(", ", credits.Select(x => (x.TransactionRef ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct()),
                            100);
                }

                //===================================================
                // Challan No : one live challan per number
                //===================================================

                string challanKey = challanNo.ToLowerInvariant();

                bool taken =
                    challanNo.Length > 0
                    &&
                    await Challans.AsNoTracking()
                        .AnyAsync(x => x.Status == Paid && x.ChallanNo.ToLower() == challanKey);

                if (taken)
                {
                    throw new InvalidOperationException($"Challan No {challanNo} is already on another VAT payment.");
                }

                string paymentNo = await NextPaymentNoAsync(branchId, challanDate);

                string chassisText =
                    lines.Count <= 3
                        ? string.Join(", ", lines.Select(x => x.ChassisNo))
                        : $"{string.Join(", ", lines.Take(2).Select(x => x.ChassisNo))} + {lines.Count - 2} more";

                string narration =
                    string.IsNullOrWhiteSpace(dto.Narration)
                        ? $"VAT payment {paymentNo} : {ChallanText(challanNo)}, paid {challanDate:dd-MMM-yyyy}, {lines.Count} chassis ({chassisText}), VAT payable {Money(vatPayable)}"
                          + (adjustment > 0m ? $", adjusted {Money(adjustment)} from VAT Reimbursement - MB" : string.Empty)
                          + (paid > 0m ? $", paid {Money(paid)} by {payMode}" : string.Empty)
                        : dto.Narration.Trim();

                narration = Limit(narration, 500);

                //===================================================
                // Vouchers (same transaction)
                //===================================================

                PaymentVoucherSavedDto? payment = null;

                JournalVoucherSavedDto? journal = null;

                if (paid > 0m)
                {
                    payment =
                        await _paymentVouchers.CreatePostedAsync(
                            new CreatePaymentVoucherDto
                            {
                                VoucherDate = DateText(challanDate),
                                BranchId = branchId,
                                Narration = narration,
                                Debits =
                                    new List<PaymentVoucherDebitDto>
                                    {
                                        new PaymentVoucherDebitDto
                                        {
                                            LedgerType = LedgerTypeGeneral,
                                            LedgerCode = payableCode,
                                            Amount = paid,
                                            ShortNotes = Limit($"{paymentNo} A-Challan {challanNo} : {lines.Count} chassis", 250)
                                        }
                                    },
                                Credits = credits
                            },
                            SourceType,
                            paymentNo,
                            userId);
                }

                if (adjustment > 0m)
                {
                    string notes = Limit($"{paymentNo} A-Challan {challanNo} : adjustment", 250);

                    journal =
                        await _journalVouchers.CreatePostedAsync(
                            new CreateJournalVoucherDto
                            {
                                VoucherDate = DateText(challanDate),
                                BranchId = branchId,
                                Narration = narration,
                                Lines =
                                    new List<JournalVoucherLineDto>
                                    {
                                        new JournalVoucherLineDto
                                        {
                                            Side = "Debit",
                                            GroupNo = 1,
                                            LedgerType = LedgerTypeGeneral,
                                            LedgerCode = payableCode,
                                            Amount = adjustment,
                                            ShortNotes = notes
                                        },
                                        new JournalVoucherLineDto
                                        {
                                            Side = "Credit",
                                            GroupNo = 1,
                                            LedgerType = LedgerTypeGeneral,
                                            LedgerCode = reimbursementCode,
                                            Amount = adjustment,
                                            ShortNotes = notes
                                        }
                                    }
                            },
                            Limit($"{SourceType} {paymentNo}", 100),
                            userId);
                }

                //===================================================
                // Challan + chassis
                //===================================================

                DateTime now = DateTime.UtcNow;

                VatChallans challan =
                    new()
                    {
                        PaymentNo = paymentNo,
                        ProductType = ProductMb,
                        ChallanNo = challanNo,
                        ChallanDate = challanDate,
                        BranchId = branchId,
                        ChassisCount = lines.Count,
                        VatPayable = vatPayable,
                        Adjustment = adjustment,
                        PaidAmount = paid,
                        PayMode = payMode,
                        PayLedgerCode = payLedgerCode,
                        PayLedgerName = payLedgerName,
                        BankReference = bankReference,
                        PayableLedgerCode = Limit(payableCode, 40),
                        ReimbursementLedgerCode = Limit(adjustment > 0m ? reimbursementCode : string.Empty, 40),
                        Narration = narration,
                        PaymentVoucherId = payment?.PaymentVoucherId,
                        PaymentVoucherNo = Limit(payment?.VoucherNo, 50),
                        JournalVoucherId = journal?.JournalVoucherId,
                        JournalVoucherNo = Limit(journal?.VoucherNo, 50),
                        Status = Paid,
                        CreatedBy = userId,
                        CreatedDate = now
                    };

                Challans.Add(challan);

                await _context.SaveChangesAsync();

                int lineNo = 0;

                foreach (PendingLine line in lines)
                {
                    ChallanLines.Add(
                        new VatChallanLines
                        {
                            VatChallanId = challan.VatChallanId,
                            LineNo = ++lineNo,
                            SalesInvoiceId = line.SalesInvoiceId,
                            SalesInvoiceLineId = line.SalesInvoiceLineId,
                            InvoiceNo = Limit(line.InvoiceNo, 60),
                            InvoiceDate = line.InvoiceDate,
                            InvoiceBranchId = line.BranchId,
                            CustomerCode = Limit(line.CustomerCode, 40),
                            CustomerName = Limit(line.CustomerName, 200),
                            ModelName = Limit(line.ModelName, 250),
                            ChassisNo = Limit(line.ChassisNo, 60),
                            EngineNo = Limit(line.EngineNo, 60),
                            VatPayable = line.VatPayable,
                            IsCancelled = false
                        });
                }

                string vouchers =
                    string.Join(" + ", new[] { payment?.VoucherNo, journal?.VoucherNo }.Where(x => !string.IsNullOrEmpty(x)));

                AddHistory(challan.VatChallanId, "Create", "VAT Paid",
                    $"{paymentNo} : {ChallanText(challanNo)} ({challanDate:dd-MMM-yyyy}), {lines.Count} chassis, VAT payable {Money(vatPayable)}, adjustment {Money(adjustment)}, paid {Money(paid)}{(paid > 0m ? $" by {payMode}" : string.Empty)}; {vouchers}.",
                    userId);

                try
                {
                    await _context.SaveChangesAsync();
                }
                catch (DbUpdateException ex) when (ex.GetBaseException().Message.Contains("UX_VatChallan", StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidOperationException(
                        "A ticked chassis or the challan number is already on another VAT payment. Refresh the page and try again.");
                }

                result.PublicId = challan.PublicId;
                result.PaymentNo = paymentNo;
                result.ChallanNo = challanNo;
                result.ChassisCount = lines.Count;
                result.VatPayable = vatPayable;
                result.Adjustment = adjustment;
                result.PaidAmount = paid;
                result.PaymentVoucherNo = challan.PaymentVoucherNo;
                result.JournalVoucherNo = challan.JournalVoucherNo;
            });

        return result;
    }


    //===========================================================
    // Cancel
    //===========================================================

    public async Task<VatPaymentResultDto> CancelAsync(
        Guid publicId,
        VatPaymentReasonDto dto,
        long userId)
    {
        string reason = Limit(dto?.Reason, 500);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("A reason (at least 5 characters) is required to cancel a VAT payment.");
        }

        VatPaymentResultDto result = new();

        await InTransactionAsync(
            async () =>
            {
                await LockAsync();

                VatChallans challan =
                    await Challans.FirstOrDefaultAsync(x => x.PublicId == publicId)
                    ?? throw new KeyNotFoundException("The VAT payment was not found (refresh the page).");

                if (challan.Status != Paid)
                {
                    throw new InvalidOperationException($"{challan.PaymentNo} is {challan.Status}.");
                }

                string why = Limit($"VAT payment {challan.PaymentNo} (A-Challan {challan.ChallanNo}) cancelled : {reason}", 500);

                if (challan.PaymentVoucherId.HasValue)
                {
                    await _paymentVouchers.CancelBySourceAsync(
                        challan.PaymentVoucherId.Value,
                        new CancelPaymentVoucherDto { CancelDate = string.Empty, Reason = why },
                        userId);
                }

                if (challan.JournalVoucherId.HasValue)
                {
                    await _journalVouchers.CancelAsync(
                        challan.JournalVoucherId.Value,
                        new CancelJournalVoucherDto { CancelDate = string.Empty, Reason = why },
                        userId);
                }

                // SP / AC : the adjustment Journal Voucher of each branch
                List<long> branchJournals =
                    await ChallanBranches.AsNoTracking()
                        .Where(x => x.VatChallanId == challan.VatChallanId && x.JournalVoucherId != null)
                        .Select(x => x.JournalVoucherId!.Value)
                        .ToListAsync();

                foreach (long journalId in branchJournals)
                {
                    await _journalVouchers.CancelAsync(
                        journalId,
                        new CancelJournalVoucherDto { CancelDate = string.Empty, Reason = why },
                        userId);
                }

                List<VatChallanLines> lines =
                    await ChallanLines.Where(x => x.VatChallanId == challan.VatChallanId && !x.IsCancelled).ToListAsync();

                foreach (VatChallanLines line in lines)
                {
                    line.IsCancelled = true;
                }

                DateTime now = DateTime.UtcNow;

                challan.Status = Cancelled;
                challan.CancelReason = reason;
                challan.CancelledBy = userId;
                challan.CancelledDate = now;
                challan.ModifiedBy = userId;
                challan.ModifiedDate = now;

                AddHistory(challan.VatChallanId, "Cancel", "VAT Payment Cancelled",
                    challan.ProductType == ProductMb
                        ? $"{challan.PaymentNo} (A-Challan {challan.ChallanNo}) cancelled; {lines.Count} chassis pending again : {reason}"
                        : $"{challan.PaymentNo} (Challan {challan.ChallanNo}) cancelled; the VAT payable of its branches is open again : {reason}",
                    userId);

                await _context.SaveChangesAsync();

                result.PublicId = challan.PublicId;
                result.PaymentNo = challan.PaymentNo;
                result.ChallanNo = challan.ChallanNo;
                result.ChassisCount = lines.Count;
                result.VatPayable = challan.VatPayable;
                result.Adjustment = challan.Adjustment;
                result.PaidAmount = challan.PaidAmount;
                result.PaymentVoucherNo = challan.PaymentVoucherNo;
                result.JournalVoucherNo = challan.JournalVoucherNo;
            });

        return result;
    }


    //===========================================================
    // Challan copy
    //===========================================================

    public async Task SaveCopyAsync(
        Guid publicId,
        string fileName,
        string contentType,
        byte[] content,
        long userId)
    {
        content ??= Array.Empty<byte>();

        if (content.Length == 0)
        {
            throw new InvalidOperationException("The file is empty.");
        }

        if (content.Length > MaxCopyBytes)
        {
            throw new InvalidOperationException("The challan copy can be at most 10 MB.");
        }

        string name = Path.GetFileName(fileName ?? string.Empty).Trim();

        string extension = Path.GetExtension(name);

        if (!CopyTypes.TryGetValue(extension, out string? type))
        {
            throw new InvalidOperationException("The challan copy must be a PDF, JPG or PNG file.");
        }

        if (type == "application/pdf" && content.Length > MaxPdfBytes)
        {
            throw new InvalidOperationException("A PDF challan copy can be at most 2 MB. Scan it smaller, or upload a picture (JPG / PNG) instead.");
        }

        if (name.Length > 255)
        {
            name = name.Substring(name.Length - 255);
        }

        VatChallans challan =
            await Challans.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The VAT payment was not found (refresh the page).");

        VatChallanFiles? file =
            await ChallanFiles.FirstOrDefaultAsync(x => x.VatChallanId == challan.VatChallanId);

        bool replaced = file != null;

        if (replaced)
        {
            await EnsureCopyNotPrintedAsync(challan, "replaced");
        }

        if (file == null)
        {
            file = new VatChallanFiles { VatChallanId = challan.VatChallanId };

            ChallanFiles.Add(file);
        }

        file.FileName = name;
        file.ContentType = type;
        file.Length = content.LongLength;
        file.Content = content;
        file.UploadedBy = userId;
        file.UploadedDate = DateTime.UtcNow;

        AddHistory(challan.VatChallanId, "Update", replaced ? "Challan Copy Replaced" : "Challan Copy Uploaded",
            $"{challan.PaymentNo} (A-Challan {challan.ChallanNo}) : {name} ({Math.Max(1, content.Length / 1024)} KB).", userId);

        await _context.SaveChangesAsync();
    }

    public async Task RemoveCopyAsync(
        Guid publicId,
        long userId)
    {
        VatChallans challan =
            await Challans.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The VAT payment was not found (refresh the page).");

        if (!string.Equals(challan.Status, "Paid", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("The copy of a cancelled VAT payment cannot be removed.");
        }

        VatChallanFiles? file =
            await ChallanFiles.FirstOrDefaultAsync(x => x.VatChallanId == challan.VatChallanId);

        if (file == null)
        {
            return;
        }

        await EnsureCopyNotPrintedAsync(challan, "removed");

        string name = file.FileName;

        ChallanFiles.Remove(file);

        AddHistory(challan.VatChallanId, "Update", "Challan Copy Removed",
            $"{challan.PaymentNo} : {name} removed.", userId);

        await _context.SaveChangesAsync();
    }


    public async Task<VatChallanCopyDto?> GetCopyAsync(Guid publicId)
    {
        long challanId =
            await Challans.AsNoTracking()
                .Where(x => x.PublicId == publicId)
                .Select(x => x.VatChallanId)
                .FirstOrDefaultAsync();

        if (challanId == 0)
        {
            throw new KeyNotFoundException("The VAT payment was not found (refresh the page).");
        }

        return await ChallanFiles.AsNoTracking()
            .Where(x => x.VatChallanId == challanId)
            .Select(x => new VatChallanCopyDto { FileName = x.FileName, ContentType = x.ContentType, Content = x.Content })
            .FirstOrDefaultAsync();
    }
}
