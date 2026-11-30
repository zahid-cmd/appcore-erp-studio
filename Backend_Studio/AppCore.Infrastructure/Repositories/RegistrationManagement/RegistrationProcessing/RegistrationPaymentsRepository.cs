//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.AccountsFinance.VoucherManagement;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Sales;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Payments (hand-written page, 2026-11-23; NEVER run
// Code Sync for it; RegistrationPayments_Engine.sql).
//
// A payment is of ONE type, for one or many Registration Profiles
// of one branch :
//   Fees   Registration Fees : the BRTA fees and the submission
//          charges of Pending profiles the customer has fully
//          paid. Saving moves them to Processing.
//   Tips   BRTA Tips of profiles in Processing (fees paid). Saving
//          moves them to Submitted To BRTA.
//          (stage rule : owner 2026-11-23)
//   Commission  Registration Commission of profiles Registration
//          Completed or Delivered (owner 2026-11-23). The stage
//          does not move. (The sale no longer posts the commission,
//          owner 2026-11-23 : Registration Completed moves it to the
//          Registration Commission Account, and it is paid from
//          there, never more than what was moved.)
// A profile is paid once per type (a cancelled payment does not
// count). What is paid of a profile, fees and tips together, is
// never more than what was charged to the customer.
//
// Numbered as a voucher : REG-010101-2627-11-00001 (branch,
// financial year, month, serial of the month).
//
// Saving writes ONE Payment Voucher, posted at once :
//     Dr  Registration Fees Collection Account (Posting Setup),
//         one row per profile (a commission : Registration
//         Commission Account, where the completion - or a sale
//         posted before 2026-11-23 - put it)
//     Cr  the cash / bank / MFS accounts of the Payment Desk
// The voucher carries "Registration Payment" and the payment's
// number : on Payment Voucher it is read only. Cancelling the
// payment cancels the voucher (a Fees payment : its profiles go
// back to Processing); a payment is never edited.
//===============================================================

public class RegistrationPaymentsRepository
    : IRegistrationPaymentsRepository
{
    public const string Fees = "Fees";

    public const string Tips = "Tips";

    public const string Commission = "Commission";

    private const string SourceName = "Registration Payment";

    private const string HistoryModule = "Registration Management";

    private const string HistoryEntity = "RegistrationPayments";

    private const string ProfileHistoryEntity = "RegistrationProfile";

    private static readonly string[] Modes = { "Cash", "Bank", "MFS" };

    private readonly AppDbContext _context;

    private readonly IPaymentVoucherRepository _paymentVouchers;

    private readonly IVoucherNumberService _numbers;


    public RegistrationPaymentsRepository(
        AppDbContext context,
        IPaymentVoucherRepository paymentVouchers,
        IVoucherNumberService numbers)
    {
        _context = context;
        _paymentVouchers = paymentVouchers;
        _numbers = numbers;
    }

    private DbSet<RegistrationPayments> Payments => _context.Set<RegistrationPayments>();

    private DbSet<RegistrationPaymentLines> PaymentLines => _context.Set<RegistrationPaymentLines>();

    private DbSet<RegistrationProfiles> Profiles => _context.Set<RegistrationProfiles>();


    //===========================================================
    // Helpers
    //===========================================================

    private static string TypeOf(string? type)
    {
        string value = (type ?? string.Empty).Trim();

        return string.Equals(value, Fees, StringComparison.OrdinalIgnoreCase) ? Fees
            : string.Equals(value, Tips, StringComparison.OrdinalIgnoreCase) ? Tips
            : string.Equals(value, Commission, StringComparison.OrdinalIgnoreCase) ? Commission
            : throw new InvalidOperationException("Pick the payment type : Registration Fees, BRTA Tips or Registration Commission.");
    }

    private static string TypeText(string type) =>
        type == Tips ? "BRTA Tips"
        : type == Commission ? "Registration Commission"
        : "Registration Fees";

    // The stages a payment of the type can pay
    private static string[] StagesOf(string type) =>
        type == Tips
            ? new[] { RegistrationStages.Processing }
        : type == Commission
            ? new[] { RegistrationStages.RegistrationCompleted, RegistrationStages.Delivered }
            : new[] { RegistrationStages.Pending };

    private static string Money(decimal value) => value.ToString("#,0.00", CultureInfo.InvariantCulture);

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static bool IsMoney(decimal value) => value >= 0m && decimal.Round(value, 2) == value;

    private static string Limit(string text, int length) =>
        text.Length > length ? text.Substring(0, length) : text;

    private void AddHistory(string entity, long id, string type, string title, string description, long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = entity,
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

    // voucher id -> its public id (to open the print of the voucher)
    private async Task<Dictionary<long, Guid>> VoucherIdsAsync(IEnumerable<long?> ids)
    {
        List<long> wanted = ids.Where(x => x != null).Select(x => x!.Value).Distinct().ToList();

        return (await _context.Set<PaymentVoucher>().AsNoTracking()
                .Where(x => wanted.Contains(x.PaymentVoucherId))
                .Select(x => new { x.PaymentVoucherId, x.PublicId })
                .ToListAsync())
            .ToDictionary(x => x.PaymentVoucherId, x => x.PublicId);
    }

    // profile -> what the payments that are not cancelled paid of
    // it, by type
    private async Task<List<(long ProfileId, string Type, decimal Amount)>> PaidAsync(List<long> profileIds) =>
        (await (
            from p in Payments.AsNoTracking()
            where !p.IsCancelled
            join l in PaymentLines.AsNoTracking() on p.PaymentId equals l.PaymentId
            where profileIds.Contains(l.RegistrationProfileId)
            select new { l.RegistrationProfileId, p.PaymentType, l.Amount })
        .ToListAsync())
        .Select(x => (x.RegistrationProfileId, x.PaymentType, x.Amount))
        .ToList();

    private static void Fill(RegistrationPaymentListItemDto dto, RegistrationPayments x, Dictionary<long, string> branches, Dictionary<long, Guid> vouchers)
    {
        dto.PublicId = x.PublicId;
        dto.Code = x.Code;
        dto.PaymentType = x.PaymentType;
        dto.PaymentTypeText = TypeText(x.PaymentType);
        dto.BranchId = x.BranchId;
        dto.BranchName = branches.TryGetValue(x.BranchId, out string? name) ? name : string.Empty;
        dto.PaymentDate = Day(x.PaymentDate);
        dto.TotalAmount = x.TotalAmount;
        dto.ProfileCount = x.ProfileCount;
        dto.PaymentModes = x.PaymentModes;
        dto.PaymentVoucherNo = x.PaymentVoucherNo;
        dto.PaymentVoucherPublicId =
            x.PaymentVoucherId != null && vouchers.TryGetValue(x.PaymentVoucherId.Value, out Guid id) ? id : null;
        dto.IsCancelled = x.IsCancelled;
        dto.CancelReason = x.CancelReason;
        dto.Remarks = x.Remarks;
    }


    //===========================================================
    // Read
    //===========================================================

    public async Task<List<RegistrationPaymentListItemDto>> GetListAsync()
    {
        List<RegistrationPayments> rows =
            await Payments.AsNoTracking()
                .OrderByDescending(x => x.PaymentDate).ThenByDescending(x => x.PaymentId)
                .ToListAsync();

        Dictionary<long, string> branches = await BranchNamesAsync();

        Dictionary<long, Guid> vouchers = await VoucherIdsAsync(rows.Select(x => x.PaymentVoucherId));

        return rows
            .Select(x =>
            {
                RegistrationPaymentListItemDto dto = new();

                Fill(dto, x, branches, vouchers);

                return dto;
            })
            .ToList();
    }

    public async Task<RegistrationPaymentDto> GetAsync(Guid publicId)
    {
        RegistrationPayments x =
            await Payments.AsNoTracking().FirstOrDefaultAsync(p => p.PublicId == publicId)
            ?? throw new KeyNotFoundException("The payment was not found.");

        List<RegistrationPaymentLines> rows =
            await PaymentLines.AsNoTracking().Where(l => l.PaymentId == x.PaymentId).OrderBy(l => l.PaymentLineId).ToListAsync();

        List<long> profileIds = rows.Select(l => l.RegistrationProfileId).ToList();

        List<RegistrationProfiles> profiles =
            await Profiles.AsNoTracking().Where(p => profileIds.Contains(p.RegistrationProfileId)).ToListAsync();

        Dictionary<long, string> branches = await BranchNamesAsync();

        RegistrationPaymentDto dto = new();

        Fill(dto, x, branches, await VoucherIdsAsync(new[] { x.PaymentVoucherId }));

        dto.Lines =
            rows
                .Select(l =>
                {
                    RegistrationProfiles? p = profiles.FirstOrDefault(v => v.RegistrationProfileId == l.RegistrationProfileId);

                    return new RegistrationPaymentLineDto
                    {
                        RegistrationProfileId = l.RegistrationProfileId,
                        ProfileNo = l.ProfileNo,
                        BranchId = x.BranchId,
                        BranchName = dto.BranchName,
                        CustomerName = p?.CustomerName ?? string.Empty,
                        ModelName = p?.ModelName ?? string.Empty,
                        ChassisNo = p?.ChassisNo ?? string.Empty,
                        RegistrationTypeName = p?.RegistrationTypeName ?? string.Empty,
                        Charged = p?.Amount ?? 0m,
                        BrtaFees = l.BrtaFees,
                        SubmissionCharges = l.SubmissionCharges,
                        BrtaTips = l.BrtaTips,
                        RegistrationCommission = l.RegistrationCommission,
                        Amount = l.Amount
                    };
                })
                .ToList();

        return dto;
    }

    // The profiles a payment of the type can still pay : in a stage
    // of the type, not paid yet by a payment of that type
    public async Task<List<RegistrationPaymentLineDto>> GetPayablesAsync(string type)
    {
        string kind = TypeOf(type);

        string[] stages = StagesOf(kind);

        List<RegistrationProfiles> profiles =
            await Profiles.AsNoTracking()
                .Where(x => !x.IsDeleted && stages.Contains(x.Status))
                .OrderBy(x => x.ProfileDate).ThenBy(x => x.RegistrationProfileId)
                .ToListAsync();

        // (fees : only once the registration is fully collected -
        // not Locked, not Partially Collected)
        if (kind == Fees)
        {
            Dictionary<long, RegistrationHold.Info> hold =
                await RegistrationHold.ForAsync(_context, profiles);

            profiles =
                profiles.Where(x => hold[x.RegistrationProfileId].IsReleased).ToList();
        }

        var paid = await PaidAsync(profiles.Select(x => x.RegistrationProfileId).ToList());

        Dictionary<long, string> branches = await BranchNamesAsync();

        Dictionary<long, decimal> accrued =
            kind == Commission
                ? await AccruedAsync(profiles.Select(x => x.RegistrationProfileId).ToList())
                : new Dictionary<long, decimal>();

        List<RegistrationPaymentLineDto> result = new();

        foreach (RegistrationProfiles x in profiles)
        {
            if (paid.Any(p => p.ProfileId == x.RegistrationProfileId && p.Type == kind))
            {
                continue;
            }

            decimal fees = kind == Fees ? x.BrtaFees : 0m;

            decimal charges = kind == Fees ? x.SubmissionCharges : 0m;

            decimal tips = kind == Tips ? x.BrtaTips : 0m;

            decimal commission = kind == Commission ? x.RegistrationCommission : 0m;

            // (the commission its completion moved to the Commission
            //  Account)
            if (kind == Commission && accrued.TryGetValue(x.RegistrationProfileId, out decimal moved))
            {
                commission = moved;
            }

            if (fees + charges + tips + commission <= 0m)
            {
                continue;
            }

            result.Add(
                new RegistrationPaymentLineDto
                {
                    RegistrationProfileId = x.RegistrationProfileId,
                    ProfileNo = x.ProfileNo,
                    BranchId = x.BranchId,
                    BranchName = branches.TryGetValue(x.BranchId, out string? name) ? name : string.Empty,
                    CustomerName = x.CustomerName,
                    ModelName = x.ModelName,
                    ChassisNo = x.ChassisNo,
                    RegistrationTypeName = x.RegistrationTypeName,
                    // (what is left of what the customer was charged)
                    Charged =
                        kind == Commission && accrued.TryGetValue(x.RegistrationProfileId, out decimal most)
                            ? most
                            : Math.Max(0m, x.Amount - paid.Where(p => p.ProfileId == x.RegistrationProfileId).Sum(p => p.Amount)),
                    BrtaFees = fees,
                    SubmissionCharges = charges,
                    BrtaTips = tips,
                    RegistrationCommission = commission,
                    Amount = fees + charges + tips + commission
                });
        }

        return result;
    }


    // The number the next payment would get (a preview : nothing
    // is reserved; '' when the branch or the date is not usable)
    public async Task<string> GetNextCodeAsync(long branchId, string paymentDate)
    {
        if (branchId <= 0
            || !DateOnly.TryParseExact((paymentDate ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            return string.Empty;
        }

        try
        {
            return await NextCodeAsync(branchId, date);
        }
        catch (InvalidOperationException)
        {
            // (no financial year / period for the date)
            return string.Empty;
        }
    }


    //===========================================================
    // Pay
    //===========================================================

    public async Task<RegistrationPaymentDto> CreateAsync(CreateRegistrationPaymentDto dto, long userId)
    {
        string type = TypeOf(dto.PaymentType);

        if (!DateOnly.TryParseExact((dto.PaymentDate ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException("Payment Date is required.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The payment date cannot be in the future.");
        }

        string remarks = (dto.Remarks ?? string.Empty).Trim();

        if (remarks.Length > 500)
        {
            throw new InvalidOperationException("Remarks : 500 characters at most.");
        }

        List<CreateRegistrationPaymentLineDto> asked = dto.Lines ?? new List<CreateRegistrationPaymentLineDto>();

        if (asked.Count == 0)
        {
            throw new InvalidOperationException("Tick at least one registration profile.");
        }

        if (asked.Select(x => x.RegistrationProfileId).Distinct().Count() != asked.Count)
        {
            throw new InvalidOperationException("A registration profile is on the payment twice.");
        }

        List<long> profileIds = asked.Select(x => x.RegistrationProfileId).ToList();

        List<RegistrationProfiles> profiles =
            await Profiles.Where(x => !x.IsDeleted && profileIds.Contains(x.RegistrationProfileId)).ToListAsync();

        var paid = await PaidAsync(profileIds);

        Dictionary<long, decimal> accrued =
            type == Commission ? await AccruedAsync(profileIds) : new Dictionary<long, decimal>();

        string[] stages = StagesOf(type);

        List<(RegistrationProfiles Profile, RegistrationPaymentLines Line)> lines = new();

        foreach (CreateRegistrationPaymentLineDto row in asked)
        {
            RegistrationProfiles profile =
                profiles.FirstOrDefault(x => x.RegistrationProfileId == row.RegistrationProfileId)
                ?? throw new InvalidOperationException("A registration profile of the payment was not found. Refresh the page.");

            if (profile.BranchId != dto.BranchId)
            {
                throw new InvalidOperationException($"{profile.ProfileNo} is of another branch : a payment is for the profiles of one branch.");
            }

            if (!stages.Contains(profile.Status))
            {
                throw new InvalidOperationException(
                    type == Fees
                        ? $"{profile.ProfileNo} is {profile.Status} : Registration Fees are paid for a Pending profile."
                    : type == Commission
                        ? $"{profile.ProfileNo} is {profile.Status} : the Registration Commission is paid once the registration is completed (Registration Completed or Delivered)."
                        : $"{profile.ProfileNo} is {profile.Status} : BRTA Tips are paid after the Registration Fees (a profile in Processing).");
            }

            if (type == Fees && !(await RegistrationHold.OfAsync(_context, profile)).IsReleased)
            {
                throw new InvalidOperationException($"{profile.ProfileNo} : the registration is not fully collected yet (locked, or partially collected).");
            }

            if (paid.Any(p => p.ProfileId == profile.RegistrationProfileId && p.Type == type))
            {
                throw new InvalidOperationException($"{TypeText(type)} of {profile.ProfileNo} : paid already.");
            }

            decimal fees = type == Fees ? row.BrtaFees : 0m;

            decimal charges = type == Fees ? row.SubmissionCharges : 0m;

            decimal tips = type == Tips ? row.BrtaTips : 0m;

            decimal commission = type == Commission ? row.RegistrationCommission : 0m;

            if (!IsMoney(fees) || !IsMoney(charges) || !IsMoney(tips) || !IsMoney(commission)
                || !Taka.IsWhole(fees) || !Taka.IsWhole(charges) || !Taka.IsWhole(tips) || !Taka.IsWhole(commission))
            {
                throw new InvalidOperationException($"{profile.ProfileNo} : an amount cannot be less than 0, in whole taka (no paisa).");
            }

            decimal amount = fees + charges + tips + commission;

            if (amount <= 0m)
            {
                throw new InvalidOperationException($"{profile.ProfileNo} : type the amount to pay.");
            }

            // A commission its completion moved to the Commission
            // Account : never more than that
            if (type == Commission && accrued.TryGetValue(profile.RegistrationProfileId, out decimal moved))
            {
                if (amount > moved)
                {
                    throw new InvalidOperationException(
                        $"{profile.ProfileNo} : Tk {Money(amount)} is more than the commission kept for it when the registration was completed (Tk {Money(moved)}).");
                }

                lines.Add(
                    (profile,
                     new RegistrationPaymentLines
                     {
                         RegistrationProfileId = profile.RegistrationProfileId,
                         ProfileNo = profile.ProfileNo,
                         RegistrationCommission = commission,
                         Amount = amount
                     }));

                continue;
            }

            decimal left =
                profile.Amount - paid.Where(p => p.ProfileId == profile.RegistrationProfileId).Sum(p => p.Amount);

            if (amount > left)
            {
                throw new InvalidOperationException(
                    $"{profile.ProfileNo} : Tk {Money(amount)} is more than what is left of the amount charged to the customer (Tk {Money(Math.Max(0m, left))}).");
            }

            lines.Add(
                (profile,
                 new RegistrationPaymentLines
                 {
                     RegistrationProfileId = profile.RegistrationProfileId,
                     ProfileNo = profile.ProfileNo,
                     BrtaFees = fees,
                     SubmissionCharges = charges,
                     BrtaTips = tips,
                     RegistrationCommission = commission,
                     Amount = amount
                 }));
        }

        decimal total = lines.Sum(x => x.Line.Amount);

        // The money : cash / bank / MFS only
        List<PaymentVoucherCreditDto> credits =
            (dto.Credits ?? new List<PaymentVoucherCreditDto>()).Where(x => x.Amount > 0).ToList();

        PaymentVoucherCreditDto? other =
            credits.FirstOrDefault(x => !Modes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

        if (other != null)
        {
            throw new InvalidOperationException($"A registration payment is paid by Cash, Bank or MFS only ({other.Mode} is not allowed).");
        }

        decimal money = credits.Sum(x => Math.Round(x.Amount, 2));

        if (money != total)
        {
            throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; the payment is Tk {Money(total)}.");
        }

        // The ledger each profile is debited to (Posting Setup)
        string collectionLedger = RegistrationOnInvoice.CollectionLedger(_context);

        string commissionLedger = RegistrationOnInvoice.CommissionLedger(_context);

        Dictionary<long, string> ledgers = new();

        foreach ((RegistrationProfiles profile, RegistrationPaymentLines _) in lines)
        {
            ledgers[profile.RegistrationProfileId] =
                type == Commission
                && (accrued.ContainsKey(profile.RegistrationProfileId) || await CommissionAtSaleAsync(profile.SalesInvoiceNo))
                    ? commissionLedger
                    : collectionLedger;
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        RegistrationPayments entity = new()
        {
            Code = await NextCodeAsync(dto.BranchId, date),
            PaymentType = type,
            BranchId = dto.BranchId,
            PaymentDate = date,
            TotalAmount = total,
            ProfileCount = lines.Count,
            PaymentModes = Limit(string.Join(", ", credits.Select(x => (x.Mode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct()), 60),
            Remarks = remarks,
            IsCancelled = false,
            CreatedBy = userId,
            CreatedDate = DateTime.UtcNow
        };

        Payments.Add(entity);

        await _context.SaveChangesAsync();

        foreach ((RegistrationProfiles _, RegistrationPaymentLines line) in lines)
        {
            line.PaymentId = entity.PaymentId;

            PaymentLines.Add(line);
        }

        // A Payment Voucher is one group : several debits with ONE
        // credit, or ONE debit with several credits. One payment
        // mode : a debit row per profile. Several modes : one debit
        // row (the profiles in its note).
        List<PaymentVoucherDebitDto> debits =
            credits.Count == 1
                ? lines
                    .Select(x => new PaymentVoucherDebitDto
                    {
                        LedgerType = "General Ledger",
                        LedgerCode = ledgers[x.Profile.RegistrationProfileId],
                        Amount = x.Line.Amount,
                        ShortNotes = Limit($"{TypeText(type)} : {x.Profile.ProfileNo}, chassis {x.Profile.ChassisNo}", 250)
                    })
                    .ToList()
                : lines
                    .GroupBy(x => ledgers[x.Profile.RegistrationProfileId])
                    .Select(g => new PaymentVoucherDebitDto
                    {
                        LedgerType = "General Ledger",
                        LedgerCode = g.Key,
                        Amount = g.Sum(x => x.Line.Amount),
                        ShortNotes = Limit($"{TypeText(type)} : {string.Join(", ", g.Select(x => x.Profile.ProfileNo))}", 250)
                    })
                    .ToList();

        // (commissions of old and new invoices together, paid by
        //  several modes : two debit ledgers and several credits)
        if (debits.Count > 1 && credits.Count > 1)
        {
            throw new InvalidOperationException(
                "These commissions are posted to two accounts : pay them with one payment mode, or in two payments.");
        }

        string narration =
            $"{TypeText(type)} paid to BRTA : {lines.Count} registration(s), Tk {Money(total)} | {entity.Code}{(remarks.Length > 0 ? " | " + remarks : string.Empty)}";

        PaymentVoucherSavedDto voucher =
            await _paymentVouchers.CreatePostedAsync(
                new CreatePaymentVoucherDto
                {
                    VoucherDate = Day(date),
                    BranchId = dto.BranchId,
                    Narration = Limit(narration, 500),
                    Debits = debits,
                    Credits = credits
                },
                SourceName,
                entity.Code,
                userId);

        entity.PaymentVoucherId = voucher.PaymentVoucherId;
        entity.PaymentVoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);

        AddHistory(HistoryEntity, entity.PaymentId, "Create", "Registration Payment Saved",
            $"{entity.Code} : {TypeText(type)}, {lines.Count} registration(s), Tk {Money(total)}, {entity.PaymentModes}. Payment Voucher {entity.PaymentVoucherNo}.", userId);

        foreach ((RegistrationProfiles profile, RegistrationPaymentLines line) in lines)
        {
            // Registration Fees paid : Processing. BRTA Tips paid :
            // the profile is with BRTA.
            if (type == Fees || type == Tips)
            {
                profile.Status = type == Fees ? RegistrationStages.Processing : RegistrationStages.SubmittedToBrta;
                profile.StatusDate = date;
                profile.ModifiedBy = userId;
                profile.ModifiedDate = DateTime.UtcNow;
            }

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update",
                $"{TypeText(type)} Paid",
                $"{profile.ProfileNo} : {TypeText(type)} Tk {Money(line.Amount)} paid by {entity.Code} (Payment Voucher {entity.PaymentVoucherNo}){(type == Fees ? "; Processing" : type == Tips ? "; Submitted To BRTA" : string.Empty)}.", userId);
        }

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(entity.PublicId);
    }

    // The commission the completion's Journal Voucher moved to the
    // Registration Commission Account, per profile (no row : the
    // profile has no such voucher - completed before 2026-11-23's
    // posting, or nothing was left)
    private async Task<Dictionary<long, decimal>> AccruedAsync(List<long> profileIds) =>
        (await _context.Set<RegistrationCompletions>().AsNoTracking()
            .Where(x => x.JournalVoucherId != null && profileIds.Contains(x.RegistrationProfileId))
            .Select(x => new { x.RegistrationProfileId, x.CommissionAmount })
            .ToListAsync())
        .GroupBy(x => x.RegistrationProfileId)
        .ToDictionary(g => g.Key, g => g.First().CommissionAmount);

    // The journal of the sale credited the Registration Commission
    // Account (invoices posted before 2026-11-23); later invoices
    // put all the registration in the Collection Account
    private async Task<bool> CommissionAtSaleAsync(string invoiceNo)
    {
        if (invoiceNo.Length == 0)
        {
            return false;
        }

        List<string> commissionLedgers =
            RegistrationOnInvoice.CommissionLedgers(_context);

        return await _context
            .Set<AppCore.Domain.Platform.Accounting.VoucherEntries>()
            .AsNoTracking()
            .AnyAsync(
                x =>
                    x.VoucherNo == invoiceNo
                    &&
                    !x.IsReversal
                    &&
                    commissionLedgers.Contains(x.LedgerCode)
                    &&
                    x.Credit > 0m);
    }

    // REG-010101-2627-11-00001 : as a voucher number (branch,
    // financial year, month of the payment date, serial of that
    // month)
    private async Task<string> NextCodeAsync(long branchId, DateOnly date)
    {
        VoucherPeriodDto period = await _numbers.ResolvePeriodAsync(branchId, date);

        string start =
            $"REG-{period.BranchDigits}-{period.FinancialYearCode}-{period.PeriodMonth:D2}-";

        List<string> codes =
            await Payments.AsNoTracking().Where(x => x.Code.StartsWith(start)).Select(x => x.Code).ToListAsync();

        int highest = 0;

        foreach (string code in codes)
        {
            if (int.TryParse(code.Substring(start.Length), out int number) && number > highest)
            {
                highest = number;
            }
        }

        return $"{start}{highest + 1:D5}";
    }


    //===========================================================
    // Cancel
    //===========================================================

    public async Task CancelAsync(Guid publicId, CancelRegistrationPaymentDto dto, long userId)
    {
        string reason = (dto?.Reason ?? string.Empty).Trim();

        if (reason.Length == 0)
        {
            throw new InvalidOperationException("Write why the payment is cancelled.");
        }

        if (reason.Length > 300)
        {
            throw new InvalidOperationException("Reason : 300 characters at most.");
        }

        RegistrationPayments entity =
            await Payments.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The payment was not found.");

        if (entity.IsCancelled)
        {
            throw new InvalidOperationException($"{entity.Code} is cancelled already.");
        }

        List<long> profileIds =
            await PaymentLines.AsNoTracking().Where(x => x.PaymentId == entity.PaymentId).Select(x => x.RegistrationProfileId).ToListAsync();

        List<RegistrationProfiles> profiles =
            await Profiles.Where(x => profileIds.Contains(x.RegistrationProfileId)).ToListAsync();

        // A Fees payment : its profiles go back to Pending; not once
        // their BRTA Tips are paid (cancel that payment first)
        if (entity.PaymentType == Fees)
        {
            RegistrationProfiles? moved =
                profiles.FirstOrDefault(
                    x => x.Status != RegistrationStages.Processing && x.Status != RegistrationStages.Pending);

            if (moved != null)
            {
                throw new InvalidOperationException(
                    $"{moved.ProfileNo} is {moved.Status} : cancel the payment of its BRTA Tips first.");
            }
        }

        // A Tips payment : its profiles go back to Processing; not
        // once a registration is completed
        if (entity.PaymentType == Tips)
        {
            RegistrationProfiles? moved =
                profiles.FirstOrDefault(
                    x => x.Status == RegistrationStages.RegistrationCompleted || x.Status == RegistrationStages.Delivered);

            if (moved != null)
            {
                throw new InvalidOperationException(
                    $"{moved.ProfileNo} is {moved.Status} : the payment of its BRTA Tips cannot be cancelled.");
            }
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        if (entity.PaymentVoucherId != null)
        {
            await _paymentVouchers.CancelBySourceAsync(
                entity.PaymentVoucherId.Value,
                new CancelPaymentVoucherDto { CancelDate = Day(Today()), Reason = $"{entity.Code} cancelled : {reason}" },
                userId);
        }

        entity.IsCancelled = true;
        entity.CancelReason = reason;
        entity.CancelledBy = userId;
        entity.CancelledDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.PaymentId, "Cancel", "Registration Payment Cancelled",
            $"{entity.Code} : {TypeText(entity.PaymentType)}, Tk {Money(entity.TotalAmount)}. Payment Voucher {entity.PaymentVoucherNo} cancelled. Reason : {reason}", userId);

        foreach (RegistrationProfiles profile in profiles)
        {
            string? back =
                entity.PaymentType == Fees && profile.Status == RegistrationStages.Processing ? RegistrationStages.Pending
                : entity.PaymentType == Tips && profile.Status == RegistrationStages.SubmittedToBrta ? RegistrationStages.Processing
                : null;

            if (back != null)
            {
                profile.Status = back;
                profile.StatusDate = Today();
                profile.ModifiedBy = userId;
                profile.ModifiedDate = DateTime.UtcNow;
            }

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update",
                $"{TypeText(entity.PaymentType)} Payment Cancelled",
                $"{profile.ProfileNo} : {entity.Code} cancelled ({reason}){(back != null ? "; back to " + back : string.Empty)}.", userId);
        }

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
