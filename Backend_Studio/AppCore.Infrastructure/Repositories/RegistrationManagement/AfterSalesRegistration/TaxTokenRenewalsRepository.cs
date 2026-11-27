//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.RegistrationManagement.AfterSalesRegistration;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Infrastructure.Persistence;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using CustomerEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using SystemConfigEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;

using WingsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Wings;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Tax Token Renewals (hand-written page, owner 2026-11-25; NEVER
// run Code Sync for it; TaxTokenRenewals_Engine.sql).
//
// The bikes :
//   Ours     a Registration Profile Registration Completed (or
//            Delivered) : expiry = the Registration Date + the
//            plan's years. Made by the page itself (every load).
//   Outside  added by hand (a chassis we sold is refused).
//   A renewal's new expiry, or a call "Renewed elsewhere" with a
//   date, moves the bike's expiry.
//
// A renewal (one in process per bike) :
//   Collect   Receipt Voucher, posted :
//                 Dr  cash / bank / MFS (Payment Desk)
//                 Cr  Tax Token Collection Account (all of it)
//   Pay BRTA  Payment Voucher, posted :
//                 Dr  Tax Token Collection Account (BRTA fee +
//                     late fine)
//                 Cr  cash / bank / MFS
//   Renewed   new expiry + token no; Journal Voucher, posted :
//                 Dr  Tax Token Collection Account
//                 Cr  Tax Token Renewal Income  (service charge)
//   Handed over : no accounting.
//   Cancel    only while Collected : the money refunded by a
//             Payment Voucher (Dr Collection Account, Cr cash ...).
//   Undo      one step back; the step's voucher is cancelled.
// Ledgers : Posting Setup (TAXTOKEN-COLLECTION, TAXTOKEN-INCOME).
// Numbered as a voucher : TTR-010101-2627-11-00001.
//===============================================================

public class TaxTokenRenewalsRepository
    : ITaxTokenRenewalsRepository
{
    private const string SourceName = "Tax Token Renewals";

    private const string HistoryModule = "Registration Management";

    private const string HistoryEntity = "TaxTokenRenewal";

    private const string BikeHistoryEntity = "TaxTokenBike";

    // System Configuration (by name : TaxTokenRenewals_Engine.sql)
    public const string ServiceChargeSwitch = "Tax Token : Service Charge";

    public const string DueSoonSwitch = "Tax Token : Due Soon Days";

    private static readonly string[] Modes = { "Cash", "Bank", "MFS" };

    public static readonly string[] CallResults =
        { "Will come", "No answer", "Wrong number", "Renewed elsewhere", "Not interested" };


    private readonly AppDbContext _context;

    private readonly IReceiptVoucherRepository _receiptVouchers;

    private readonly IPaymentVoucherRepository _paymentVouchers;

    private readonly IJournalVoucherRepository _journalVouchers;

    private readonly IVoucherNumberService _numbers;

    private readonly IPostingLedgerService _postingLedgers;


    public TaxTokenRenewalsRepository(
        AppDbContext context,
        IReceiptVoucherRepository receiptVouchers,
        IPaymentVoucherRepository paymentVouchers,
        IJournalVoucherRepository journalVouchers,
        IVoucherNumberService numbers,
        IPostingLedgerService postingLedgers)
    {
        _context = context;
        _receiptVouchers = receiptVouchers;
        _paymentVouchers = paymentVouchers;
        _journalVouchers = journalVouchers;
        _numbers = numbers;
        _postingLedgers = postingLedgers;
    }


    private DbSet<TaxTokenBikes> Bikes => _context.Set<TaxTokenBikes>();

    private DbSet<TaxTokenRenewals> Renewals => _context.Set<TaxTokenRenewals>();

    private DbSet<TaxTokenCalls> Calls => _context.Set<TaxTokenCalls>();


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
            catch (Exception)
            {
                // try the next name
            }
        }

        return TimeZoneInfo.CreateCustomTimeZone("BST+6", TimeSpan.FromHours(6), "Bangladesh", "Bangladesh");
    }

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Day(DateOnly? date) => date.HasValue ? Day(date.Value) : string.Empty;

    private static string Show(DateOnly date) => date.ToString("dd MMM yyyy", CultureInfo.InvariantCulture);

    private static string Money(decimal value) => value.ToString("#,0.00", CultureInfo.InvariantCulture);

    private static string Limit(string text, int length) =>
        (text ?? string.Empty).Length > length ? text!.Substring(0, length) : (text ?? string.Empty);

    private static DateOnly DateOf(string? text, string name)
    {
        if (!DateOnly.TryParseExact((text ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException($"{name} is required.");
        }

        return date;
    }

    private static string Upper(string? value) => (value ?? string.Empty).Trim().ToUpperInvariant();

    private static bool IsOpen(string status) =>
        status == TaxTokenStates.Collected || status == TaxTokenStates.PaidToBrta || status == TaxTokenStates.Renewed;

    private static string StatusText(string status) =>
        status == TaxTokenStates.PaidToBrta ? "BRTA paid"
        : status == TaxTokenStates.HandedOver ? "Handed over"
        : status;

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

    // (owner 2026-11-25) Tax token renewal is a service of the
    // motor bike showrooms only : the branches of wing 01 (Sales
    // Center). The wing number is the 3rd part of the wing code
    // WNG-<company>-<wing>, else of the branch code
    // BRN-<company>-<wing>-<n> (as the working branch rule).
    private static string WingNo(string? code)
    {
        string[] parts = (code ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3 ? parts[2] : string.Empty;
    }

    private async Task<Dictionary<long, string>> ShowroomsAsync()
    {
        var branches =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .Select(x => new { x.BranchId, x.BranchName, x.BranchCode, x.WingId })
                .ToListAsync();

        Dictionary<long, string> wings =
            await _context.Set<WingsEntity>()
                .AsNoTracking()
                .ToDictionaryAsync(x => x.WingId, x => x.WingCode);

        return branches
            .Where(x =>
            {
                string no = WingNo(wings.GetValueOrDefault(x.WingId));

                return (no.Length > 0 ? no : WingNo(x.BranchCode)) == "01";
            })
            .ToDictionary(x => x.BranchId, x => x.BranchName);
    }

    // A number switch of the page (ON with a number : the number,
    // else the fallback)
    private async Task<decimal> SettingAsync(string name, decimal fallback)
    {
        var row =
            await _context.Set<SystemConfigEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.ConfigurationName == name)
                .Select(x => new { x.IsEnabled, x.Value })
                .FirstOrDefaultAsync();

        if (row == null || !row.IsEnabled)
        {
            return row == null ? fallback : 0m;
        }

        return decimal.TryParse((row.Value ?? string.Empty).Trim(), NumberStyles.Number, CultureInfo.InvariantCulture, out decimal value) && value >= 0m
            ? value
            : fallback;
    }

    private async Task<string> NextCodeAsync(long branchId, DateOnly date)
    {
        VoucherPeriodDto period = await _numbers.ResolvePeriodAsync(branchId, date);

        string start = $"TTR-{period.BranchDigits}-{period.FinancialYearCode}-{period.PeriodMonth:D2}-";

        List<string> codes =
            await Renewals.AsNoTracking().Where(x => x.Code.StartsWith(start)).Select(x => x.Code).ToListAsync();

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
    // Our bikes : a row for every completed registration (made or
    // refreshed on each load). A row with no renewal follows its
    // profile (number, date, expiry); one whose registration is no
    // longer completed and has no renewal is taken off.
    //===========================================================

    private async Task SyncOursAsync()
    {
        var completed =
            await (
                from p in _context.Set<RegistrationProfiles>().AsNoTracking()
                join c in _context.Set<RegistrationCompletions>().AsNoTracking() on p.RegistrationProfileId equals c.RegistrationProfileId
                where !p.IsDeleted
                      && (p.Status == RegistrationStages.RegistrationCompleted || p.Status == RegistrationStages.Delivered)
                select new { Profile = p, c.RegistrationNo, c.RegistrationDate })
            .ToListAsync();

        List<TaxTokenBikes> ours =
            await Bikes.Where(x => x.Source == "Ours" && x.RegistrationProfileId != null).ToListAsync();

        HashSet<long> renewed =
            (await Renewals.AsNoTracking().Select(x => x.TaxTokenBikeId).Distinct().ToListAsync()).ToHashSet();

        bool changed = false;

        DateTime now = DateTime.UtcNow;

        foreach (var x in completed)
        {
            RegistrationProfiles p = x.Profile;

            int years = p.ValidityYears > 0 ? p.ValidityYears : 1;

            DateOnly expiry = x.RegistrationDate.AddYears(years);

            TaxTokenBikes? bike = ours.FirstOrDefault(b => b.RegistrationProfileId == p.RegistrationProfileId);

            if (bike == null)
            {
                Bikes.Add(
                    new TaxTokenBikes
                    {
                        Source = "Ours",
                        RegistrationProfileId = p.RegistrationProfileId,
                        BranchId = p.BranchId,
                        CustomerId = p.CustomerId,
                        CustomerName = Limit(p.CustomerName, 200),
                        CustomerPhone = Limit(p.CustomerPhone, 30),
                        RegistrationNo = Limit(x.RegistrationNo, 60),
                        ChassisNo = Limit(p.ChassisNo, 60),
                        EngineNo = Limit(p.EngineNo, 60),
                        ModelName = Limit(p.ModelName, 200),
                        RegistrationTypeId = p.RegistrationTypeId,
                        RegistrationTypeName = Limit(p.RegistrationTypeName, 150),
                        ValidityYears = years,
                        RegisteredDate = x.RegistrationDate,
                        TokenExpiry = expiry,
                        Remarks = string.Empty,
                        IsDeleted = false,
                        CreatedBy = 1,
                        CreatedDate = now
                    });

                changed = true;
            }
            else if (!renewed.Contains(bike.TaxTokenBikeId)
                     && !bike.IsDeleted
                     && (bike.RegistrationNo != Limit(x.RegistrationNo, 60) || bike.RegisteredDate != x.RegistrationDate))
            {
                bike.RegistrationNo = Limit(x.RegistrationNo, 60);
                bike.RegisteredDate = x.RegistrationDate;
                bike.TokenExpiry = expiry;
                bike.ModifiedDate = now;
                changed = true;
            }
            else if (bike.IsDeleted)
            {
                bike.IsDeleted = false;
                bike.ModifiedDate = now;
                changed = true;
            }
        }

        HashSet<long> live =
            completed.Select(x => x.Profile.RegistrationProfileId).ToHashSet();

        foreach (TaxTokenBikes bike in ours.Where(b => !b.IsDeleted && !live.Contains(b.RegistrationProfileId!.Value) && !renewed.Contains(b.TaxTokenBikeId)))
        {
            bike.IsDeleted = true;
            bike.ModifiedDate = now;
            changed = true;
        }

        if (changed)
        {
            await _context.SaveChangesAsync();
        }
    }


    //===========================================================
    // Rows
    //===========================================================

    private static TaxTokenRenewalRowDto RenewalRow(TaxTokenRenewals r, TaxTokenBikes? bike, Dictionary<long, string> branches) =>
        new()
        {
            PublicId = r.PublicId,
            Code = r.Code,
            BikePublicId = bike?.PublicId ?? Guid.Empty,
            Status = r.Status,
            BranchId = r.BranchId,
            BranchName = branches.GetValueOrDefault(r.BranchId, string.Empty),
            CustomerName = bike?.CustomerName ?? string.Empty,
            CustomerPhone = bike?.CustomerPhone ?? string.Empty,
            RegistrationNo = bike?.RegistrationNo ?? string.Empty,
            ChassisNo = bike?.ChassisNo ?? string.Empty,
            RenewalDate = Day(r.RenewalDate),
            Years = r.Years,
            OldExpiry = Day(r.OldExpiry),
            NewExpiry = Day(r.NewExpiry),
            TokenNo = r.TokenNo,
            BrtaFee = r.BrtaFee,
            LateFine = r.LateFine,
            ServiceCharge = r.ServiceCharge,
            Amount = r.Amount,
            PaymentModes = r.PaymentModes,
            ReceiptVoucherNo = r.ReceiptVoucherNo,
            ReceiptVoucherPublicId = r.ReceiptVoucherPublicId,
            BrtaDate = Day(r.BrtaDate),
            BrtaModes = r.BrtaModes,
            BrtaVoucherNo = r.BrtaVoucherNo,
            BrtaVoucherPublicId = r.BrtaVoucherPublicId,
            RenewedDate = Day(r.RenewedDate),
            JournalVoucherNo = r.JournalVoucherNo,
            JournalVoucherPublicId = r.JournalVoucherPublicId,
            HandedOverDate = Day(r.HandedOverDate),
            HandedTo = r.HandedTo,
            HandedToName = r.HandedToName,
            HandedToPhone = r.HandedToPhone,
            RefundVoucherNo = r.RefundVoucherNo,
            RefundVoucherPublicId = r.RefundVoucherPublicId,
            CancelReason = r.CancelReason,
            Remarks = r.Remarks
        };

    private static TaxTokenBikeRowDto BikeRow(
        TaxTokenBikes b,
        TaxTokenRenewals? open,
        TaxTokenCalls? lastCall,
        string profileNo,
        Dictionary<long, string> branches,
        DateOnly today,
        int dueSoonDays)
    {
        int days = b.TokenExpiry.DayNumber - today.DayNumber;

        string state =
            open != null ? "InProcess"
            : days < 0 ? "Overdue"
            : days <= dueSoonDays ? "DueSoon"
            : "Later";

        return new TaxTokenBikeRowDto
        {
            PublicId = b.PublicId,
            Source = b.Source,
            ProfileNo = profileNo,
            BranchId = b.BranchId,
            BranchName = branches.GetValueOrDefault(b.BranchId, string.Empty),
            CustomerName = b.CustomerName,
            CustomerPhone = b.CustomerPhone,
            RegistrationNo = b.RegistrationNo,
            ChassisNo = b.ChassisNo,
            EngineNo = b.EngineNo,
            ModelName = b.ModelName,
            RegistrationTypeName = b.RegistrationTypeName,
            ValidityYears = b.ValidityYears,
            TokenExpiry = Day(b.TokenExpiry),
            DaysLeft = days,
            State = state,
            OpenRenewalPublicId = open?.PublicId,
            OpenRenewalCode = open?.Code ?? string.Empty,
            OpenRenewalStatus = open == null ? string.Empty : StatusText(open.Status),
            LastCall =
                lastCall == null
                    ? string.Empty
                    : TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(lastCall.CallDate, DateTimeKind.Utc), BusinessZone)
                          .ToString("dd MMM", CultureInfo.InvariantCulture) + ", " + lastCall.Result,
            Remarks = b.Remarks
        };
    }


    //===========================================================
    // The page
    //===========================================================

    public async Task<TaxTokenPageDto> GetPageAsync()
    {
        await SyncOursAsync();

        DateOnly today = Today();

        int dueSoon = (int)await SettingAsync(DueSoonSwitch, 30m);

        if (dueSoon <= 0)
        {
            dueSoon = 30;
        }

        List<TaxTokenBikes> bikes =
            await Bikes.AsNoTracking().Where(x => !x.IsDeleted).OrderBy(x => x.TokenExpiry).ToListAsync();

        List<TaxTokenRenewals> renewals =
            await Renewals.AsNoTracking().OrderByDescending(x => x.RenewalDate).ThenByDescending(x => x.RenewalId).ToListAsync();

        Dictionary<long, TaxTokenCalls> lastCalls =
            (await Calls.AsNoTracking().ToListAsync())
                .GroupBy(x => x.TaxTokenBikeId)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.CallDate).First());

        List<long> profileIds =
            bikes.Where(x => x.RegistrationProfileId != null).Select(x => x.RegistrationProfileId!.Value).ToList();

        Dictionary<long, string> profileNos =
            await _context.Set<RegistrationProfiles>()
                .AsNoTracking()
                .Where(x => profileIds.Contains(x.RegistrationProfileId))
                .ToDictionaryAsync(x => x.RegistrationProfileId, x => x.ProfileNo);

        Dictionary<long, string> branches = await BranchNamesAsync();

        Dictionary<long, TaxTokenBikes> bikeById =
            (await Bikes.AsNoTracking().ToListAsync()).ToDictionary(x => x.TaxTokenBikeId);

        return new TaxTokenPageDto
        {
            Today = Day(today),
            DueSoonDays = dueSoon,
            ServiceCharge = await SettingAsync(ServiceChargeSwitch, 500m),
            Bikes =
                bikes
                    .Select(b => BikeRow(
                        b,
                        renewals.FirstOrDefault(r => r.TaxTokenBikeId == b.TaxTokenBikeId && IsOpen(r.Status)),
                        lastCalls.GetValueOrDefault(b.TaxTokenBikeId),
                        b.RegistrationProfileId.HasValue ? profileNos.GetValueOrDefault(b.RegistrationProfileId.Value, string.Empty) : string.Empty,
                        branches,
                        today,
                        dueSoon))
                    .ToList(),
            Renewals =
                renewals
                    .Select(r => RenewalRow(r, bikeById.GetValueOrDefault(r.TaxTokenBikeId), branches))
                    .ToList(),
            Types =
                await _context.Set<RegistrationTypes>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.IsActive)
                    .OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name)
                    .Select(x => new TaxTokenTypeDto { RegistrationTypeId = x.RegistrationTypeId, Name = x.Name, ValidityYears = x.ValidityYears })
                    .ToListAsync(),
            Branches =
                (await ShowroomsAsync())
                    .OrderBy(x => x.Value)
                    .Select(x => new TaxTokenBranchDto { BranchId = x.Key, BranchName = x.Value })
                    .ToList()
        };
    }


    public async Task<TaxTokenBikeDetailDto> GetBikeAsync(Guid bikePublicId)
    {
        TaxTokenBikes bike =
            await Bikes.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == bikePublicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike was not found. Refresh the page.");

        DateOnly today = Today();

        int dueSoon = (int)await SettingAsync(DueSoonSwitch, 30m);

        List<TaxTokenRenewals> renewals =
            await Renewals.AsNoTracking()
                .Where(x => x.TaxTokenBikeId == bike.TaxTokenBikeId)
                .OrderByDescending(x => x.RenewalDate).ThenByDescending(x => x.RenewalId)
                .ToListAsync();

        List<TaxTokenCalls> calls =
            await Calls.AsNoTracking()
                .Where(x => x.TaxTokenBikeId == bike.TaxTokenBikeId)
                .OrderByDescending(x => x.CallDate)
                .ToListAsync();

        string profileNo =
            bike.RegistrationProfileId.HasValue
                ? await _context.Set<RegistrationProfiles>().AsNoTracking()
                      .Where(x => x.RegistrationProfileId == bike.RegistrationProfileId.Value)
                      .Select(x => x.ProfileNo)
                      .FirstOrDefaultAsync() ?? string.Empty
                : string.Empty;

        Dictionary<long, string> branches = await BranchNamesAsync();

        return new TaxTokenBikeDetailDto
        {
            Bike = BikeRow(bike, renewals.FirstOrDefault(r => IsOpen(r.Status)), calls.FirstOrDefault(), profileNo, branches, today, dueSoon <= 0 ? 30 : dueSoon),
            RegisteredDate = Day(bike.RegisteredDate),
            Renewals = renewals.Select(r => RenewalRow(r, bike, branches)).ToList(),
            Calls =
                calls
                    .Select(
                        c => new TaxTokenCallDto
                        {
                            CallDate =
                                TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(c.CallDate, DateTimeKind.Utc), BusinessZone)
                                    .ToString("yyyy-MM-ddTHH:mm", CultureInfo.InvariantCulture),
                            Result = c.Result,
                            Notes = c.Notes,
                            NextDate = Day(c.NextDate),
                            CalledByName = c.CalledByName
                        })
                    .ToList()
        };
    }


    //===========================================================
    // Outside bikes
    //===========================================================

    public async Task<TaxTokenBikeRowDto> AddBikeAsync(SaveTaxTokenBikeDto dto, long userId)
    {
        string regNo = Upper(dto.RegistrationNo);
        string chassis = Upper(dto.ChassisNo);

        if (regNo.Length == 0)
        {
            throw new InvalidOperationException("Registration No is required.");
        }

        if (chassis.Length == 0)
        {
            throw new InvalidOperationException("Chassis No is required.");
        }

        if (regNo.Length > 60 || chassis.Length > 60)
        {
            throw new InvalidOperationException("Registration No / Chassis No : 60 characters at most.");
        }

        CustomerEntity customer =
            await _context.Set<CustomerEntity>().AsNoTracking().FirstOrDefaultAsync(x => x.CustomerId == dto.CustomerId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Pick the customer.");

        if (!(await ShowroomsAsync()).ContainsKey(dto.BranchId))
        {
            throw new InvalidOperationException("Pick the showroom : tax token renewal is a service of the motor bike showrooms only.");
        }

        RegistrationTypes type =
            await _context.Set<RegistrationTypes>().AsNoTracking().FirstOrDefaultAsync(x => x.RegistrationTypeId == dto.RegistrationTypeId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Pick the registration type.");

        DateOnly expiry = DateOf(dto.TokenExpiry, "Token expires");

        // a chassis we sold comes in by itself
        if (await _context.Set<RegistrationProfiles>().AsNoTracking().AnyAsync(x => !x.IsDeleted && x.ChassisNo.ToUpper() == chassis && x.Status != RegistrationStages.Cancelled))
        {
            throw new InvalidOperationException($"Chassis {chassis} was registered by us : it comes to this page by itself once its registration is completed.");
        }

        if (await Bikes.AsNoTracking().AnyAsync(x => !x.IsDeleted && (x.ChassisNo.ToUpper() == chassis || x.RegistrationNo.ToUpper() == regNo)))
        {
            throw new InvalidOperationException($"{regNo} / {chassis} is on the page already.");
        }

        DateTime now = DateTime.UtcNow;

        TaxTokenBikes bike =
            new()
            {
                Source = "Outside",
                BranchId = dto.BranchId,
                CustomerId = customer.CustomerId,
                CustomerName = Limit(customer.CustomerName, 200),
                CustomerPhone = Limit(customer.Phone1 ?? string.Empty, 30),
                RegistrationNo = regNo,
                ChassisNo = chassis,
                EngineNo = Limit(Upper(dto.EngineNo), 60),
                ModelName = Limit((dto.ModelName ?? string.Empty).Trim(), 200),
                RegistrationTypeId = type.RegistrationTypeId,
                RegistrationTypeName = Limit(type.Name, 150),
                ValidityYears = type.ValidityYears > 0 ? type.ValidityYears : 1,
                TokenExpiry = expiry,
                Remarks = Limit((dto.Remarks ?? string.Empty).Trim(), 500),
                CreatedBy = userId,
                CreatedDate = now
            };

        Bikes.Add(bike);

        await _context.SaveChangesAsync();

        AddHistory(BikeHistoryEntity, bike.TaxTokenBikeId, "Create", "Outside Bike Added",
            $"{regNo} ({chassis}), {bike.CustomerName} : token expires {Show(expiry)}.", userId);

        await _context.SaveChangesAsync();

        return BikeRow(bike, null, null, string.Empty, await BranchNamesAsync(), Today(), (int)await SettingAsync(DueSoonSwitch, 30m));
    }

    public async Task RemoveBikeAsync(Guid bikePublicId, long userId)
    {
        TaxTokenBikes bike =
            await Bikes.FirstOrDefaultAsync(x => x.PublicId == bikePublicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike was not found. Refresh the page.");

        if (bike.Source != "Outside")
        {
            throw new InvalidOperationException("Only an outside bike can be removed : ours follows its registration.");
        }

        if (await Renewals.AnyAsync(x => x.TaxTokenBikeId == bike.TaxTokenBikeId && x.Status != TaxTokenStates.Cancelled))
        {
            throw new InvalidOperationException($"{bike.RegistrationNo} has renewals : it is not removed.");
        }

        bike.IsDeleted = true;
        bike.ModifiedBy = userId;
        bike.ModifiedDate = DateTime.UtcNow;

        AddHistory(BikeHistoryEntity, bike.TaxTokenBikeId, "Delete", "Outside Bike Removed", $"{bike.RegistrationNo} ({bike.ChassisNo}) removed.", userId);

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Calls
    //===========================================================

    public async Task AddCallAsync(SaveTaxTokenCallDto dto, long userId, string userName)
    {
        TaxTokenBikes bike =
            await Bikes.FirstOrDefaultAsync(x => x.PublicId == dto.BikePublicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike was not found. Refresh the page.");

        string result =
            CallResults.FirstOrDefault(x => string.Equals(x, (dto.Result ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("Pick the result of the call.");

        string notes = Limit((dto.Notes ?? string.Empty).Trim(), 300);

        DateOnly? next = null;

        if (!string.IsNullOrWhiteSpace(dto.NextDate))
        {
            next = DateOf(dto.NextDate, "The date");
        }

        if (result == "Renewed elsewhere")
        {
            if (next == null)
            {
                throw new InvalidOperationException("Renewed elsewhere : the new expiry date of the token is required.");
            }

            if (next.Value <= bike.TokenExpiry)
            {
                throw new InvalidOperationException($"The new expiry must be after the current one ({Show(bike.TokenExpiry)}).");
            }

            if (await Renewals.AnyAsync(x => x.TaxTokenBikeId == bike.TaxTokenBikeId
                                             && (x.Status == TaxTokenStates.Collected || x.Status == TaxTokenStates.PaidToBrta || x.Status == TaxTokenStates.Renewed)))
            {
                throw new InvalidOperationException("A renewal of this bike is in process here : finish or cancel it first.");
            }

            AddHistory(BikeHistoryEntity, bike.TaxTokenBikeId, "Update", "Renewed Elsewhere",
                $"{bike.RegistrationNo} : renewed elsewhere, token expires {Show(next.Value)} (was {Show(bike.TokenExpiry)}).", userId);

            bike.TokenExpiry = next.Value;
            bike.ModifiedBy = userId;
            bike.ModifiedDate = DateTime.UtcNow;
        }

        Calls.Add(
            new TaxTokenCalls
            {
                TaxTokenBikeId = bike.TaxTokenBikeId,
                CallDate = DateTime.UtcNow,
                Result = result,
                Notes = notes,
                NextDate = next,
                CalledBy = userId,
                CalledByName = Limit(userName ?? string.Empty, 150)
            });

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Collect
    //===========================================================

    private static decimal Amount2(decimal value, string name)
    {
        if (value < 0m || decimal.Round(value, 2) != value)
        {
            throw new InvalidOperationException($"{name} : 0 or more, at most 2 decimals.");
        }

        return value;
    }

    public async Task<TaxTokenRenewalRowDto> CollectAsync(CollectTaxTokenDto dto, long userId)
    {
        TaxTokenBikes bike =
            await Bikes.FirstOrDefaultAsync(x => x.PublicId == dto.BikePublicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike was not found. Refresh the page.");

        if (await Renewals.AnyAsync(x => x.TaxTokenBikeId == bike.TaxTokenBikeId
                                         && (x.Status == TaxTokenStates.Collected || x.Status == TaxTokenStates.PaidToBrta || x.Status == TaxTokenStates.Renewed)))
        {
            throw new InvalidOperationException($"{bike.RegistrationNo} has a renewal in process already.");
        }

        DateOnly date = DateOf(dto.RenewalDate, "Date");

        if (date > Today())
        {
            throw new InvalidOperationException("The date cannot be in the future.");
        }

        if (dto.Years < 1 || dto.Years > 10)
        {
            throw new InvalidOperationException("Renew for : 1 to 10 years.");
        }

        decimal brta = Amount2(dto.BrtaFee, "BRTA fee");
        decimal fine = Amount2(dto.LateFine, "Late fine");
        decimal service = Amount2(dto.ServiceCharge, "Service charge");

        if (brta <= 0m)
        {
            throw new InvalidOperationException("BRTA fee is required (from BRTA's assessment).");
        }

        decimal amount = brta + fine + service;

        List<ReceiptVoucherDebitDto> debits =
            (dto.Debits ?? new List<ReceiptVoucherDebitDto>()).Where(x => x.Amount > 0).ToList();

        if (debits.Count == 0)
        {
            throw new InvalidOperationException("Add the payment (Payment Desk).");
        }

        ReceiptVoucherDebitDto? other =
            debits.FirstOrDefault(x => !Modes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

        if (other != null)
        {
            throw new InvalidOperationException($"Received by Cash, Bank or MFS only ({other.Mode} is not allowed).");
        }

        decimal money = debits.Sum(x => Math.Round(x.Amount, 2));

        if (money != amount)
        {
            throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; the renewal is Tk {Money(amount)}.");
        }

        string collection = (await _postingLedgers.GetLedgerAsync(TaxTokenPurposes.Collection)).LedgerCode;

        // (checked now : the Renewed step needs it)
        await _postingLedgers.GetLedgerAsync(TaxTokenPurposes.Income);

        string remarks = Limit((dto.Remarks ?? string.Empty).Trim(), 500);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        DateTime now = DateTime.UtcNow;

        TaxTokenRenewals entity =
            new()
            {
                Code = await NextCodeAsync(bike.BranchId, date),
                TaxTokenBikeId = bike.TaxTokenBikeId,
                BranchId = bike.BranchId,
                Status = TaxTokenStates.Collected,
                RenewalDate = date,
                Years = dto.Years,
                OldExpiry = bike.TokenExpiry,
                BrtaFee = brta,
                LateFine = fine,
                ServiceCharge = service,
                Amount = amount,
                PaymentModes = Limit(string.Join(", ", debits.Select(x => (x.Mode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct()), 60),
                Remarks = remarks,
                CreatedBy = userId,
                CreatedDate = now
            };

        Renewals.Add(entity);

        await _context.SaveChangesAsync();

        string who = $"{bike.RegistrationNo} ({bike.CustomerName}), chassis {bike.ChassisNo}";

        ReceiptVoucherSavedDto voucher =
            await _receiptVouchers.CreatePostedAsync(
                new CreateReceiptVoucherDto
                {
                    VoucherDate = Day(date),
                    BranchId = bike.BranchId,
                    Narration = Limit($"Tax token renewal collected : {who}, Tk {Money(amount)} (BRTA {Money(brta)}, fine {Money(fine)}, service {Money(service)}) | {entity.Code}{(remarks.Length > 0 ? " | " + remarks : string.Empty)}", 500),
                    Debits = debits,
                    Credits =
                        new List<ReceiptVoucherCreditDto>
                        {
                            new()
                            {
                                LedgerType = "General Ledger",
                                LedgerCode = collection,
                                Amount = amount,
                                ShortNotes = Limit($"Tax token renewal : {bike.RegistrationNo}, chassis {bike.ChassisNo}", 250)
                            }
                        }
                },
                entity.Code,
                userId);

        entity.ReceiptVoucherId = voucher.ReceiptVoucherId;
        entity.ReceiptVoucherPublicId = voucher.PublicId;
        entity.ReceiptVoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);

        AddHistory(HistoryEntity, entity.RenewalId, "Create", "Tax Token Renewal Collected",
            $"{entity.Code} : {who}, {dto.Years} year(s), Tk {Money(amount)} collected (Receipt Voucher {entity.ReceiptVoucherNo}).", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return RenewalRow(entity, bike, await BranchNamesAsync());
    }


    //===========================================================
    // The money out (Pay BRTA / refund) : Payment Voucher
    //===========================================================

    private static List<PaymentVoucherCreditDto> CreditsOf(PayTaxTokenDto dto, decimal amount, string what)
    {
        List<PaymentVoucherCreditDto> credits =
            (dto.Credits ?? new List<PaymentVoucherCreditDto>()).Where(x => x.Amount > 0).ToList();

        if (credits.Count == 0)
        {
            throw new InvalidOperationException("Add the payment (Payment Desk).");
        }

        PaymentVoucherCreditDto? other =
            credits.FirstOrDefault(x => !Modes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

        if (other != null)
        {
            throw new InvalidOperationException($"Paid by Cash, Bank or MFS only ({other.Mode} is not allowed).");
        }

        decimal money = credits.Sum(x => Math.Round(x.Amount, 2));

        if (money != amount)
        {
            throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; {what} is Tk {Money(amount)}.");
        }

        return credits;
    }

    private async Task<PaymentVoucherSavedDto> PayOutAsync(
        TaxTokenRenewals entity,
        TaxTokenBikes bike,
        DateOnly date,
        decimal amount,
        List<PaymentVoucherCreditDto> credits,
        string narration,
        long userId)
    {
        string collection = (await _postingLedgers.GetLedgerAsync(TaxTokenPurposes.Collection)).LedgerCode;

        return await _paymentVouchers.CreatePostedAsync(
            new CreatePaymentVoucherDto
            {
                VoucherDate = Day(date),
                BranchId = entity.BranchId,
                Narration = Limit(narration, 500),
                Debits =
                    new List<PaymentVoucherDebitDto>
                    {
                        new()
                        {
                            LedgerType = "General Ledger",
                            LedgerCode = collection,
                            Amount = amount,
                            ShortNotes = Limit($"Tax token renewal : {bike.RegistrationNo}, chassis {bike.ChassisNo} | {entity.Code}", 250)
                        }
                    },
                Credits = credits
            },
            SourceName,
            entity.Code,
            userId);
    }

    private async Task<(TaxTokenRenewals Renewal, TaxTokenBikes Bike)> LoadAsync(Guid publicId)
    {
        TaxTokenRenewals entity =
            await Renewals.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The renewal was not found. Refresh the page.");

        TaxTokenBikes bike =
            await Bikes.FirstOrDefaultAsync(x => x.TaxTokenBikeId == entity.TaxTokenBikeId)
            ?? throw new KeyNotFoundException($"The bike of {entity.Code} was not found.");

        return (entity, bike);
    }

    private static DateOnly StepDate(string? text, DateOnly notBefore, string what)
    {
        DateOnly date = DateOf(text, "Date");

        if (date > Today())
        {
            throw new InvalidOperationException("The date cannot be in the future.");
        }

        if (date < notBefore)
        {
            throw new InvalidOperationException($"The date cannot be before {what} ({Show(notBefore)}).");
        }

        return date;
    }

    public async Task PayBrtaAsync(Guid renewalPublicId, PayTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(renewalPublicId);

        if (entity.Status != TaxTokenStates.Collected)
        {
            throw new InvalidOperationException($"{entity.Code} is {StatusText(entity.Status)} : BRTA is paid once, after the collection.");
        }

        DateOnly date = StepDate(dto.Date, entity.RenewalDate, "the collection");

        decimal amount = entity.BrtaFee + entity.LateFine;

        List<PaymentVoucherCreditDto> credits = CreditsOf(dto, amount, "the BRTA payment");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        PaymentVoucherSavedDto voucher =
            await PayOutAsync(entity, bike, date, amount, credits,
                $"Tax token renewal paid to BRTA : {bike.RegistrationNo} ({bike.CustomerName}), Tk {Money(amount)} (fee {Money(entity.BrtaFee)}, fine {Money(entity.LateFine)}) | {entity.Code}",
                userId);

        entity.Status = TaxTokenStates.PaidToBrta;
        entity.BrtaDate = date;
        entity.BrtaModes = Limit(string.Join(", ", credits.Select(x => (x.Mode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct()), 60);
        entity.BrtaVoucherId = voucher.PaymentVoucherId;
        entity.BrtaVoucherPublicId = voucher.PublicId;
        entity.BrtaVoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.RenewalId, "Update", "Tax Token : BRTA Paid",
            $"{entity.Code} : Tk {Money(amount)} paid to BRTA (Payment Voucher {entity.BrtaVoucherNo}).", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    //===========================================================
    // Renewed : the new expiry; the service charge to income
    //===========================================================

    public async Task RenewAsync(Guid renewalPublicId, RenewTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(renewalPublicId);

        if (entity.Status != TaxTokenStates.PaidToBrta)
        {
            throw new InvalidOperationException($"{entity.Code} is {StatusText(entity.Status)} : it is renewed after BRTA is paid.");
        }

        DateOnly date = StepDate(dto.Date, entity.BrtaDate ?? entity.RenewalDate, "the BRTA payment");

        DateOnly expiry = DateOf(dto.NewExpiry, "New expiry");

        if (expiry <= entity.OldExpiry)
        {
            throw new InvalidOperationException($"The new expiry must be after the old one ({Show(entity.OldExpiry)}).");
        }

        string tokenNo = Limit(Upper(dto.TokenNo), 60);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        if (entity.ServiceCharge > 0m)
        {
            string collection = (await _postingLedgers.GetLedgerAsync(TaxTokenPurposes.Collection)).LedgerCode;
            string income = (await _postingLedgers.GetLedgerAsync(TaxTokenPurposes.Income)).LedgerCode;

            string note = Limit($"Tax token renewal service charge : {bike.RegistrationNo}, chassis {bike.ChassisNo} | {entity.Code}", 250);

            JournalVoucherSavedDto voucher =
                await _journalVouchers.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = entity.BranchId,
                        Narration = Limit($"Tax token renewed : {bike.RegistrationNo} ({bike.CustomerName}), expires {Show(expiry)}; service charge Tk {Money(entity.ServiceCharge)} | {entity.Code}", 500),
                        Lines =
                            new List<JournalVoucherLineDto>
                            {
                                new() { Side = "Debit", GroupNo = 1, LedgerType = "General Ledger", LedgerCode = collection, Amount = entity.ServiceCharge, ShortNotes = note },
                                new() { Side = "Credit", GroupNo = 1, LedgerType = "General Ledger", LedgerCode = income, Amount = entity.ServiceCharge, ShortNotes = note }
                            }
                    },
                    entity.Code,
                    userId);

            entity.JournalVoucherId = voucher.JournalVoucherId;
            entity.JournalVoucherPublicId = voucher.PublicId;
            entity.JournalVoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);
        }

        entity.Status = TaxTokenStates.Renewed;
        entity.RenewedDate = date;
        entity.NewExpiry = expiry;
        entity.TokenNo = tokenNo;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        bike.TokenExpiry = expiry;
        bike.ModifiedBy = userId;
        bike.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.RenewalId, "Update", "Tax Token Renewed",
            $"{entity.Code} : renewed, token {tokenNo}, expires {Show(expiry)}"
            + (entity.JournalVoucherNo.Length > 0 ? $"; service charge to income (Journal Voucher {entity.JournalVoucherNo})." : "."),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    public async Task HandOverAsync(Guid renewalPublicId, HandOverTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(renewalPublicId);

        if (entity.Status != TaxTokenStates.Renewed)
        {
            throw new InvalidOperationException($"{entity.Code} is {StatusText(entity.Status)} : the token is handed over once it is renewed.");
        }

        DateOnly date = StepDate(dto.Date, entity.RenewedDate ?? entity.RenewalDate, "the renewal");

        string to = string.Equals((dto.HandedTo ?? string.Empty).Trim(), "Nominee", StringComparison.OrdinalIgnoreCase) ? "Nominee" : "Customer";

        string name = Limit((dto.Name ?? string.Empty).Trim(), 150);
        string phone = Limit((dto.Phone ?? string.Empty).Trim(), 30);

        if (to == "Nominee" && name.Length == 0)
        {
            throw new InvalidOperationException("The nominee's name is required.");
        }

        entity.Status = TaxTokenStates.HandedOver;
        entity.HandedOverDate = date;
        entity.HandedTo = to;
        entity.HandedToName = to == "Customer" && name.Length == 0 ? Limit(bike.CustomerName, 150) : name;
        entity.HandedToPhone = to == "Customer" && phone.Length == 0 ? Limit(bike.CustomerPhone, 30) : phone;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.RenewalId, "Update", "Tax Token Handed Over",
            $"{entity.Code} : the token handed over to {entity.HandedToName} ({to}) on {Show(date)}.", userId);

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Cancel (refund) : only while Collected
    //===========================================================

    public async Task CancelAsync(Guid renewalPublicId, PayTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(renewalPublicId);

        if (entity.Status != TaxTokenStates.Collected)
        {
            throw new InvalidOperationException(
                entity.Status == TaxTokenStates.Cancelled
                    ? $"{entity.Code} is cancelled already."
                    : $"{entity.Code} is {StatusText(entity.Status)} : BRTA is paid, the renewal is no longer cancelled (take the BRTA payment back first).");
        }

        string reason = (dto.Reason ?? string.Empty).Trim();

        if (reason.Length < 5 || reason.Length > 300)
        {
            throw new InvalidOperationException("Why is it cancelled? (5 to 300 characters)");
        }

        DateOnly date = StepDate(dto.Date, entity.RenewalDate, "the collection");

        List<PaymentVoucherCreditDto> credits = CreditsOf(dto, entity.Amount, "the refund");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        PaymentVoucherSavedDto voucher =
            await PayOutAsync(entity, bike, date, entity.Amount, credits,
                $"Tax token renewal refunded : {bike.RegistrationNo} ({bike.CustomerName}), Tk {Money(entity.Amount)} | {entity.Code} | {reason}",
                userId);

        entity.Status = TaxTokenStates.Cancelled;
        entity.RefundVoucherId = voucher.PaymentVoucherId;
        entity.RefundVoucherPublicId = voucher.PublicId;
        entity.RefundVoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);
        entity.CancelReason = Limit(reason, 300);
        entity.CancelledBy = userId;
        entity.CancelledDate = DateTime.UtcNow;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.RenewalId, "Cancel", "Tax Token Renewal Cancelled",
            $"{entity.Code} : cancelled, Tk {Money(entity.Amount)} refunded (Payment Voucher {entity.RefundVoucherNo}). Reason : {reason}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    //===========================================================
    // Undo : one step back, the step's voucher cancelled
    //===========================================================

    public async Task UndoAsync(Guid renewalPublicId, UndoTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(renewalPublicId);

        string reason = (dto.Reason ?? string.Empty).Trim();

        if (reason.Length < 5 || reason.Length > 300)
        {
            throw new InvalidOperationException("Why is the step taken back? (5 to 300 characters)");
        }

        string note = $"{entity.Code} : {reason}";

        await using var transaction = await _context.Database.BeginTransactionAsync();

        string title;
        string text;

        if (entity.Status == TaxTokenStates.HandedOver)
        {
            entity.Status = TaxTokenStates.Renewed;
            entity.HandedOverDate = null;
            entity.HandedTo = string.Empty;
            entity.HandedToName = string.Empty;
            entity.HandedToPhone = string.Empty;

            title = "Tax Token : Handover Taken Back";
            text = $"{entity.Code} : the handover is taken back. Reason : {reason}";
        }
        else if (entity.Status == TaxTokenStates.Renewed)
        {
            if (entity.JournalVoucherId != null)
            {
                await _journalVouchers.CancelAsync(
                    entity.JournalVoucherId.Value,
                    new CancelJournalVoucherDto { CancelDate = string.Empty, Reason = Limit(note, 500) },
                    userId);
            }

            // the bike's expiry goes back, unless something moved it
            // since
            if (entity.NewExpiry.HasValue && bike.TokenExpiry == entity.NewExpiry.Value)
            {
                bike.TokenExpiry = entity.OldExpiry;
                bike.ModifiedBy = userId;
                bike.ModifiedDate = DateTime.UtcNow;
            }

            title = "Tax Token : Renewal Taken Back";
            text = $"{entity.Code} : the renewal (expiry {Show(entity.NewExpiry ?? entity.OldExpiry)}) is taken back"
                   + (entity.JournalVoucherNo.Length > 0 ? $", Journal Voucher {entity.JournalVoucherNo} cancelled" : string.Empty)
                   + $". Reason : {reason}";

            entity.Status = TaxTokenStates.PaidToBrta;
            entity.RenewedDate = null;
            entity.NewExpiry = null;
            entity.TokenNo = string.Empty;
            entity.JournalVoucherId = null;
            entity.JournalVoucherPublicId = null;
            entity.JournalVoucherNo = string.Empty;
        }
        else if (entity.Status == TaxTokenStates.PaidToBrta)
        {
            if (entity.BrtaVoucherId != null)
            {
                await _paymentVouchers.CancelBySourceAsync(
                    entity.BrtaVoucherId.Value,
                    new CancelPaymentVoucherDto { CancelDate = Day(Today()), Reason = Limit(note, 500) },
                    userId);
            }

            title = "Tax Token : BRTA Payment Taken Back";
            text = $"{entity.Code} : the BRTA payment is taken back (Payment Voucher {entity.BrtaVoucherNo} cancelled). Reason : {reason}";

            entity.Status = TaxTokenStates.Collected;
            entity.BrtaDate = null;
            entity.BrtaModes = string.Empty;
            entity.BrtaVoucherId = null;
            entity.BrtaVoucherPublicId = null;
            entity.BrtaVoucherNo = string.Empty;
        }
        else
        {
            throw new InvalidOperationException(
                entity.Status == TaxTokenStates.Collected
                    ? $"{entity.Code} is only collected : cancel it (the money refunded) instead."
                    : $"{entity.Code} is cancelled : nothing to take back.");
        }

        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.RenewalId, "Update", title, text, userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
