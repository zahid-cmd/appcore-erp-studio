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
// Registration Completed and Delivery Acknowledgements (hand-
// written pages, 2026-11-23; NEVER run Code Sync for them;
// RegistrationDelivery_Engine.sql).
//
// Registration Completed (Registration Profiles) :
//   a profile Submitted To BRTA gets the number and date BRTA
//   gave and moves to Registration Completed. Taken back (to
//   Submitted To BRTA) until it is Delivered.
//
//   Its Journal Voucher (owner 2026-11-23), dated the
//   Registration Date : what is left of the registration money
//   after the Registration Fees and the BRTA Tips leaves the
//   Collection Account :
//       Dr  Registration Fees Collection Account  (REG-COLLECTION)
//       Cr  Registration Commission Account   (REG-COMMISSION :
//                                              the commission, to
//                                              be paid on
//                                              Registration Payments)
//       Cr  Registration Surplus              (Posting Setup,
//                                              REG-SURPLUS : income)
//   A sale posted before 2026-11-23 credited the commission
//   itself : only the surplus is posted. Taking the completion
//   back cancels the voucher. The delivery has no accounting.
//
// Delivery Acknowledgement (RDA-010101-2627-11-00001, numbered
// as a voucher) :
//   the Registration Acknowledgement Slip of a Registration
//   Completed profile is handed over (owner 2026-11-23 : only the
//   slip), to the customer or a nominee; the profile moves to
//   Delivered. Never edited :
//   cancelling it sends the profile back to Registration
//   Completed.
//===============================================================

public class RegistrationDeliveriesRepository
    : IRegistrationDeliveriesRepository
{
    private const string HistoryModule = "Registration Management";

    private const string HistoryEntity = "RegistrationDeliveries";

    private const string ProfileHistoryEntity = "RegistrationProfile";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IJournalVoucherRepository _journalVouchers;

    private readonly IPostingLedgerService _postingLedgers;


    public RegistrationDeliveriesRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IJournalVoucherRepository journalVouchers,
        IPostingLedgerService postingLedgers)
    {
        _context = context;
        _numbers = numbers;
        _journalVouchers = journalVouchers;
        _postingLedgers = postingLedgers;
    }

    private DbSet<RegistrationCompletions> Completions => _context.Set<RegistrationCompletions>();

    private DbSet<RegistrationDeliveries> Deliveries => _context.Set<RegistrationDeliveries>();

    private DbSet<RegistrationProfiles> Profiles => _context.Set<RegistrationProfiles>();


    //===========================================================
    // Helpers
    //===========================================================

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Limit(string text, int length) =>
        text.Length > length ? text.Substring(0, length) : text;

    private static DateOnly DateOf(string? text, string label)
    {
        if (!DateOnly.TryParseExact((text ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException($"{label} is required.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException($"{label} cannot be after today.");
        }

        return date;
    }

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

    private void Move(RegistrationProfiles profile, string status, DateOnly date, long userId)
    {
        profile.Status = status;
        profile.StatusDate = date;
        profile.ModifiedBy = userId;
        profile.ModifiedDate = DateTime.UtcNow;
    }


    //===========================================================
    // Registration Completed
    //===========================================================

    public async Task CompleteAsync(Guid profilePublicId, CompleteRegistrationDto dto, long userId)
    {
        string number = (dto?.RegistrationNo ?? string.Empty).Trim();

        string remarks = (dto?.Remarks ?? string.Empty).Trim();

        if (number.Length == 0)
        {
            throw new InvalidOperationException("Type the Registration No BRTA gave.");
        }

        if (number.Length > 60)
        {
            throw new InvalidOperationException("Registration No : 60 characters at most.");
        }

        if (remarks.Length > 300)
        {
            throw new InvalidOperationException("Remarks : 300 characters at most.");
        }

        DateOnly date = DateOf(dto?.RegistrationDate, "Registration Date");

        RegistrationProfiles profile =
            await Profiles.FirstOrDefaultAsync(x => !x.IsDeleted && x.PublicId == profilePublicId)
            ?? throw new KeyNotFoundException("The registration profile was not found.");

        if (profile.Status != RegistrationStages.SubmittedToBrta)
        {
            throw new InvalidOperationException(
                $"{profile.ProfileNo} is {profile.Status} : only a profile Submitted To BRTA can be marked Registration Completed.");
        }

        if (date < profile.ProfileDate)
        {
            throw new InvalidOperationException($"Registration Date cannot be before the profile's date ({Day(profile.ProfileDate)}).");
        }

        string upper = number.ToUpperInvariant();

        RegistrationCompletions? same =
            await Completions.AsNoTracking()
                .FirstOrDefaultAsync(x => x.RegistrationNo.ToUpper() == upper && x.RegistrationProfileId != profile.RegistrationProfileId);

        if (same != null)
        {
            throw new InvalidOperationException($"Registration No {number} is on another registration profile already.");
        }

        // What the journal moves out of the Collection Account :
        // charged - Registration Fees paid - BRTA Tips paid (- the
        // commission, when the sale credited it itself)
        decimal paid =
            await (
                from p in _context.Set<RegistrationPayments>().AsNoTracking()
                where !p.IsCancelled
                      && (p.PaymentType == RegistrationPaymentsRepository.Fees || p.PaymentType == RegistrationPaymentsRepository.Tips)
                join l in _context.Set<RegistrationPaymentLines>().AsNoTracking() on p.PaymentId equals l.PaymentId
                where l.RegistrationProfileId == profile.RegistrationProfileId
                select (decimal?)l.Amount)
            .SumAsync() ?? 0m;

        bool atSale = await CommissionAtSaleAsync(profile.SalesInvoiceNo);

        decimal left =
            profile.Amount - paid - (atSale ? profile.RegistrationCommission : 0m);

        decimal commission =
            atSale ? 0m : Math.Min(Math.Max(0m, profile.RegistrationCommission), Math.Max(0m, left));

        // (less than 0 : the costs were more than what was charged)
        decimal surplus = left - commission;

        // The ledgers : Posting Setup (REG-COLLECTION,
        // REG-COMMISSION, REG-SURPLUS)
        string collectionLedger = RegistrationOnInvoice.CollectionLedger(_context);

        string commissionLedger = RegistrationOnInvoice.CommissionLedger(_context);

        string surplusLedger =
            surplus != 0m
                ? (await _postingLedgers.GetLedgerAsync(PostingPurposes.RegistrationSurplus)).LedgerCode
                : string.Empty;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        RegistrationCompletions? row =
            await Completions.FirstOrDefaultAsync(x => x.RegistrationProfileId == profile.RegistrationProfileId);

        if (row == null)
        {
            row = new RegistrationCompletions
            {
                RegistrationProfileId = profile.RegistrationProfileId,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

            Completions.Add(row);
        }

        row.RegistrationNo = number;
        row.RegistrationDate = date;
        row.Remarks = remarks;
        row.CommissionAmount = commission;
        row.SurplusAmount = surplus;
        row.JournalVoucherId = null;
        row.JournalVoucherNo = string.Empty;

        if (commission != 0m || surplus != 0m)
        {
            string note =
                Limit($"{profile.ProfileNo} registration completed ({number}), chassis {profile.ChassisNo}", 250);

            List<JournalVoucherLineDto> lines = new();

            void Line(int group, string side, string ledger, decimal amount)
            {
                if (amount > 0m)
                {
                    lines.Add(
                        new JournalVoucherLineDto
                        {
                            Side = side,
                            GroupNo = group,
                            LedgerType = "General Ledger",
                            LedgerCode = ledger,
                            Amount = amount,
                            ShortNotes = note
                        });
                }
            }

            // Journal groups in the owner's format (2026-11-29) :
            //   surplus (or none) : Dr Collection / Cr Commission
            //                       + Cr Surplus (one : many)
            //   shortfall         : group 1 Dr Collection / Cr
            //                       Commission; group 2 Dr Surplus /
            //                       Cr Collection (one : one each)
            if (surplus >= 0m)
            {
                Line(1, "Debit", collectionLedger, commission + surplus);
                Line(1, "Credit", commissionLedger, commission);
                Line(1, "Credit", surplusLedger, surplus);
            }
            else
            {
                int shortGroup = 1;

                if (commission > 0m)
                {
                    Line(1, "Debit", collectionLedger, commission);
                    Line(1, "Credit", commissionLedger, commission);

                    shortGroup = 2;
                }

                Line(shortGroup, "Debit", surplusLedger, -surplus);
                Line(shortGroup, "Credit", collectionLedger, -surplus);
            }

            JournalVoucherSavedDto voucher =
                await _journalVouchers.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = profile.BranchId,
                        Narration = Limit($"Registration completed : {profile.ProfileNo} ({profile.CustomerName}), Registration No {number} | commission Tk {commission:N2}, surplus Tk {surplus:N2}", 500),
                        Lines = lines
                    },
                    profile.ProfileNo,
                    userId);

            row.JournalVoucherId = voucher.JournalVoucherId;
            row.JournalVoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);
        }

        Move(profile, RegistrationStages.RegistrationCompleted, date, userId);

        AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", "Registration Completed",
            $"{profile.ProfileNo} : Registration No {number}, dated {Day(date)}{(remarks.Length > 0 ? " | " + remarks : string.Empty)}."
            + (row.JournalVoucherId != null
                ? $" Journal Voucher {row.JournalVoucherNo} : commission Tk {commission:N2}, surplus Tk {surplus:N2}."
                : string.Empty),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task UndoCompleteAsync(Guid profilePublicId, long userId)
    {
        RegistrationProfiles profile =
            await Profiles.FirstOrDefaultAsync(x => !x.IsDeleted && x.PublicId == profilePublicId)
            ?? throw new KeyNotFoundException("The registration profile was not found.");

        if (profile.Status != RegistrationStages.RegistrationCompleted)
        {
            throw new InvalidOperationException(
                profile.Status == RegistrationStages.Delivered
                    ? $"{profile.ProfileNo} is Delivered : cancel its Delivery Acknowledgement first."
                    : $"{profile.ProfileNo} is {profile.Status} : it is not Registration Completed.");
        }

        // Its commission is paid (payable only once completed) :
        // that payment is cancelled first
        string? commission =
            await (
                from p in _context.Set<RegistrationPayments>().AsNoTracking()
                where !p.IsCancelled && p.PaymentType == RegistrationPaymentsRepository.Commission
                join l in _context.Set<RegistrationPaymentLines>().AsNoTracking() on p.PaymentId equals l.PaymentId
                where l.RegistrationProfileId == profile.RegistrationProfileId
                select p.Code)
            .FirstOrDefaultAsync();

        if (commission != null)
        {
            throw new InvalidOperationException(
                $"{profile.ProfileNo} : its Registration Commission is paid ({commission}). Cancel that payment first.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        List<RegistrationCompletions> rows =
            await Completions.Where(x => x.RegistrationProfileId == profile.RegistrationProfileId).ToListAsync();

        string number = rows.FirstOrDefault()?.RegistrationNo ?? string.Empty;

        // Its Journal Voucher (commission and surplus) is cancelled
        string vouchers = string.Empty;

        foreach (RegistrationCompletions done in rows.Where(x => x.JournalVoucherId != null))
        {
            await _journalVouchers.CancelAsync(
                done.JournalVoucherId!.Value,
                new CancelJournalVoucherDto
                {
                    CancelDate = string.Empty,
                    Reason = Limit($"{profile.ProfileNo} : Registration Completed taken back", 500)
                },
                userId);

            vouchers += $" Journal Voucher {done.JournalVoucherNo} cancelled.";
        }

        Completions.RemoveRange(rows);

        Move(profile, RegistrationStages.SubmittedToBrta, Today(), userId);

        AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", "Registration Completed Taken Back",
            $"{profile.ProfileNo} : back to Submitted To BRTA (Registration No {number} removed).{vouchers}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    // The journal of the sale credited the Registration Commission
    // Account (invoices posted before 2026-11-23)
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

    public async Task<Dictionary<long, (string No, string Date)>> GetCompletionsAsync() =>
        (await Completions.AsNoTracking()
            .Select(x => new { x.RegistrationProfileId, x.RegistrationNo, x.RegistrationDate })
            .ToListAsync())
        .GroupBy(x => x.RegistrationProfileId)
        .ToDictionary(g => g.Key, g => (g.First().RegistrationNo, Day(g.First().RegistrationDate)));


    //===========================================================
    // Delivery Acknowledgements : read
    //===========================================================

    private static void FillProfile
    (
        RegistrationDeliveryDto dto,
        RegistrationProfiles? p,
        Dictionary<long, string> branches,
        Dictionary<long, (string No, string Date)> completions
    )
    {
        if (p == null)
        {
            return;
        }

        dto.RegistrationProfileId = p.RegistrationProfileId;
        dto.ProfileNo = p.ProfileNo;
        dto.BranchId = p.BranchId;
        dto.BranchName = branches.TryGetValue(p.BranchId, out string? name) ? name : string.Empty;
        dto.SalesInvoiceNo = p.SalesInvoiceNo;
        dto.CustomerName = p.CustomerName;
        dto.CustomerPhone = p.CustomerPhone;
        dto.ModelName = p.ModelName;
        dto.ChassisNo = p.ChassisNo;
        dto.EngineNo = p.EngineNo;
        dto.ColorName = p.ColorName;
        dto.RegistrationTypeName = p.RegistrationTypeName;

        if (completions.TryGetValue(p.RegistrationProfileId, out (string No, string Date) done))
        {
            dto.RegistrationNo = done.No;
            dto.RegistrationDate = done.Date;
        }
    }

    private async Task<List<RegistrationDeliveryDto>> ToDtosAsync(List<RegistrationDeliveries> rows)
    {
        List<long> profileIds = rows.Select(x => x.RegistrationProfileId).Distinct().ToList();

        List<RegistrationProfiles> profiles =
            await Profiles.AsNoTracking().Where(x => profileIds.Contains(x.RegistrationProfileId)).ToListAsync();

        Dictionary<long, string> branches = await BranchNamesAsync();

        Dictionary<long, (string No, string Date)> completions = await GetCompletionsAsync();

        return rows
            .Select(x =>
            {
                RegistrationDeliveryDto dto = new();

                FillProfile(dto, profiles.FirstOrDefault(p => p.RegistrationProfileId == x.RegistrationProfileId), branches, completions);

                dto.PublicId = x.PublicId;
                dto.Code = x.Code;
                dto.BranchId = x.BranchId;
                dto.BranchName = branches.TryGetValue(x.BranchId, out string? name) ? name : string.Empty;
                dto.DeliveryDate = Day(x.DeliveryDate);
                dto.RegistrationProfileId = x.RegistrationProfileId;
                dto.ProfileNo = x.ProfileNo;

                // (the number as it was when the slip was handed over)
                dto.RegistrationNo = x.RegistrationNo;
                dto.ReceivedBy = x.ReceivedBy;
                dto.ReceivedByName = x.ReceivedByName;
                dto.ReceivedByPhone = x.ReceivedByPhone;
                dto.Remarks = x.Remarks;
                dto.IsCancelled = x.IsCancelled;
                dto.CancelReason = x.CancelReason;

                return dto;
            })
            .ToList();
    }

    public async Task<List<RegistrationDeliveryDto>> GetListAsync() =>
        await ToDtosAsync(
            await Deliveries.AsNoTracking()
                .OrderByDescending(x => x.DeliveryDate).ThenByDescending(x => x.DeliveryId)
                .ToListAsync());

    public async Task<RegistrationDeliveryDto> GetAsync(Guid publicId)
    {
        RegistrationDeliveries row =
            await Deliveries.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The delivery acknowledgement was not found.");

        return (await ToDtosAsync(new List<RegistrationDeliveries> { row }))[0];
    }

    public async Task<List<RegistrationDeliveryDto>> GetDeliverablesAsync()
    {
        List<RegistrationProfiles> profiles =
            await Profiles.AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == RegistrationStages.RegistrationCompleted)
                .OrderBy(x => x.StatusDate).ThenBy(x => x.RegistrationProfileId)
                .ToListAsync();

        Dictionary<long, string> branches = await BranchNamesAsync();

        Dictionary<long, (string No, string Date)> completions = await GetCompletionsAsync();

        return profiles
            .Select(p =>
            {
                RegistrationDeliveryDto dto = new();

                FillProfile(dto, p, branches, completions);

                // (the customer, unless somebody else receives it)
                dto.ReceivedByName = p.CustomerName;
                dto.ReceivedByPhone = p.CustomerPhone;

                return dto;
            })
            .ToList();
    }

    // The number the next acknowledgement would get (a preview :
    // nothing is reserved; '' when the branch or the date is not
    // usable)
    public async Task<string> GetNextCodeAsync(long branchId, string deliveryDate)
    {
        if (branchId <= 0
            || !DateOnly.TryParseExact((deliveryDate ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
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

    // RDA-010101-2627-11-00001 : as a voucher number (branch,
    // financial year, month of the delivery date, serial of that
    // month)
    private async Task<string> NextCodeAsync(long branchId, DateOnly date)
    {
        VoucherPeriodDto period = await _numbers.ResolvePeriodAsync(branchId, date);

        string start =
            $"RDA-{period.BranchDigits}-{period.FinancialYearCode}-{period.PeriodMonth:D2}-";

        List<string> codes =
            await Deliveries.AsNoTracking().Where(x => x.Code.StartsWith(start)).Select(x => x.Code).ToListAsync();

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
    // Delivery Acknowledgements : save / cancel
    //===========================================================

    public async Task<RegistrationDeliveryDto> CreateAsync(CreateRegistrationDeliveryDto dto, long userId)
    {
        if (dto == null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        string name = (dto.ReceivedByName ?? string.Empty).Trim();

        string phone = (dto.ReceivedByPhone ?? string.Empty).Trim();

        string remarks = (dto.Remarks ?? string.Empty).Trim();

        // Customer, or a nominee (as on Bike Deliveries : the
        // nominee's name and an 11 digit phone starting 01)
        bool nominee =
            string.Equals((dto.ReceivedBy ?? string.Empty).Trim(), "Nominee", StringComparison.OrdinalIgnoreCase);

        if (nominee)
        {
            if (name.Length == 0)
            {
                throw new InvalidOperationException("Write the nominee's name.");
            }

            if (!System.Text.RegularExpressions.Regex.IsMatch(phone, "^01[0-9]{9}$"))
            {
                throw new InvalidOperationException("The nominee's phone must be 11 digits starting 01.");
            }
        }

        if (name.Length > 150 || phone.Length > 30 || remarks.Length > 300)
        {
            throw new InvalidOperationException("Received By : 150 characters, Phone : 30, Remarks : 300 at most.");
        }

        DateOnly date = DateOf(dto.DeliveryDate, "Delivery Date");

        RegistrationProfiles profile =
            await Profiles.FirstOrDefaultAsync(x => !x.IsDeleted && x.RegistrationProfileId == dto.RegistrationProfileId)
            ?? throw new InvalidOperationException("Pick the customer / invoice to deliver.");

        if (!nominee)
        {
            name = Limit(profile.CustomerName, 150);
            phone = Limit(profile.CustomerPhone, 30);
        }

        if (profile.Status != RegistrationStages.RegistrationCompleted)
        {
            throw new InvalidOperationException(
                $"{profile.ProfileNo} is {profile.Status} : only a Registration Completed profile is delivered.");
        }

        RegistrationCompletions? done =
            await Completions.AsNoTracking().FirstOrDefaultAsync(x => x.RegistrationProfileId == profile.RegistrationProfileId);

        if (done != null && date < done.RegistrationDate)
        {
            throw new InvalidOperationException($"Delivery Date cannot be before the Registration Date ({Day(done.RegistrationDate)}).");
        }

        if (await Deliveries.AnyAsync(x => !x.IsCancelled && x.RegistrationProfileId == profile.RegistrationProfileId))
        {
            throw new InvalidOperationException($"{profile.ProfileNo} has a Delivery Acknowledgement already.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        RegistrationDeliveries entity = new()
        {
            Code = await NextCodeAsync(profile.BranchId, date),
            BranchId = profile.BranchId,
            DeliveryDate = date,
            RegistrationProfileId = profile.RegistrationProfileId,
            ProfileNo = profile.ProfileNo,
            RegistrationNo = done?.RegistrationNo ?? string.Empty,
            ReceivedBy = nominee ? "Nominee" : "Customer",
            ReceivedByName = name,
            ReceivedByPhone = phone,
            Remarks = remarks,
            IsCancelled = false,
            CreatedBy = userId,
            CreatedDate = DateTime.UtcNow
        };

        Deliveries.Add(entity);

        await _context.SaveChangesAsync();

        Move(profile, RegistrationStages.Delivered, date, userId);

        AddHistory(HistoryEntity, entity.DeliveryId, "Create", "Delivery Acknowledgement Saved",
            $"{entity.Code} : {profile.ProfileNo}, Registration No {entity.RegistrationNo}; the Registration Acknowledgement Slip received by {name}{(nominee ? " (nominee)" : string.Empty)}{(phone.Length > 0 ? " (" + phone + ")" : string.Empty)}.", userId);

        AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", "Delivered",
            $"{profile.ProfileNo} : Registration Acknowledgement Slip handed over to {name}{(nominee ? " (nominee)" : string.Empty)} by {entity.Code}; Delivered.", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(entity.PublicId);
    }

    public async Task CancelAsync(Guid publicId, CancelRegistrationDeliveryDto dto, long userId)
    {
        string reason = (dto?.Reason ?? string.Empty).Trim();

        if (reason.Length == 0)
        {
            throw new InvalidOperationException("Write why the delivery acknowledgement is cancelled.");
        }

        if (reason.Length > 300)
        {
            throw new InvalidOperationException("Reason : 300 characters at most.");
        }

        RegistrationDeliveries entity =
            await Deliveries.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The delivery acknowledgement was not found.");

        if (entity.IsCancelled)
        {
            throw new InvalidOperationException($"{entity.Code} is cancelled already.");
        }

        RegistrationProfiles? profile =
            await Profiles.FirstOrDefaultAsync(x => x.RegistrationProfileId == entity.RegistrationProfileId);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        entity.IsCancelled = true;
        entity.CancelReason = reason;
        entity.CancelledBy = userId;
        entity.CancelledDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.DeliveryId, "Cancel", "Delivery Acknowledgement Cancelled",
            $"{entity.Code} : {entity.ProfileNo}. Reason : {reason}", userId);

        if (profile != null && profile.Status == RegistrationStages.Delivered)
        {
            Move(profile, RegistrationStages.RegistrationCompleted, Today(), userId);

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", "Delivery Acknowledgement Cancelled",
                $"{profile.ProfileNo} : {entity.Code} cancelled ({reason}); back to Registration Completed.", userId);
        }

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
