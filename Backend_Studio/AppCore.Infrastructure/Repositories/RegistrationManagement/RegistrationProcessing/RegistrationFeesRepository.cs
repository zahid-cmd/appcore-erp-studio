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
using AppCore.Domain.Entities.RegistrationManagement.CustomerFile;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Sales;

using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;

using CustomerProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Fees (hand-written page, owner 2026-11-23; NEVER
// run Code Sync for it; RegistrationFees_Engine.sql).
//
// One entry, of one type, for ONE Registration Profile :
//
//   Collection    a Pending profile that is Partially Collected
//                 (partial payment on the sale). Any amount up to
//                 its due, as many times as needed. Receipt
//                 Voucher, posted at once :
//                     Dr  cash / bank / ... (Payment Desk)
//                     Cr  Registration Fees Collection Account
//                 When nothing is due the profile shows on
//                 Registration Profiles by itself.
//   Cancellation  a Pending profile (no payment made to BRTA yet).
//                 The profile is Cancelled, its Customer File goes
//                 back to Registration By Customer. No voucher :
//                 the money waits for a Refund or a Forfeiture.
//   Refund        a Cancelled profile with money held. Payment
//                 Voucher, posted at once :
//                     Dr  Registration Fees Collection Account
//                     Cr  cash / bank / MFS (Payment Desk)
//   Forfeiture    a Cancelled profile with money held. Journal
//                 Voucher, posted at once :
//                     Dr  Registration Fees Collection Account
//                     Cr  Registration Fees Forfeited
//                         (Posting Setup, REG-FORFEIT)
//
// Money held = what was received (RegistrationHold) - refunded -
// forfeited. Ledgers by Posting Setup, never by name.
//
// Numbered as a voucher : RGF-010101-2627-11-00001. An entry is
// never edited : cancelled (its voucher too). A Cancellation is
// not taken back.
//===============================================================

public class RegistrationFeesRepository
    : IRegistrationFeesRepository
{
    private const string SourceName = "Registration Fees";

    private const string HistoryModule = "Registration Management";

    private const string HistoryEntity = "RegistrationFeeEntries";

    private const string ProfileHistoryEntity = "RegistrationProfile";

    private const string FileHistoryEntity = "CustomerFile";

    private static readonly string[] Modes = { "Cash", "Bank", "MFS" };


    private readonly AppDbContext _context;

    private readonly IReceiptVoucherRepository _receiptVouchers;

    private readonly IPaymentVoucherRepository _paymentVouchers;

    private readonly IJournalVoucherRepository _journalVouchers;

    private readonly IVoucherNumberService _numbers;

    private readonly IPostingLedgerService _postingLedgers;


    public RegistrationFeesRepository(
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


    private DbSet<RegistrationFeeEntries> Entries => _context.Set<RegistrationFeeEntries>();

    private DbSet<RegistrationProfiles> Profiles => _context.Set<RegistrationProfiles>();


    //===========================================================
    // Helpers
    //===========================================================

    private static string TypeOf(string? type)
    {
        string value = (type ?? string.Empty).Trim();

        foreach (string known in new[]
                 {
                     RegistrationFeeTypes.Collection,
                     RegistrationFeeTypes.Cancellation,
                     RegistrationFeeTypes.Refund,
                     RegistrationFeeTypes.Forfeiture
                 })
        {
            if (string.Equals(value, known, StringComparison.OrdinalIgnoreCase))
            {
                return known;
            }
        }

        throw new InvalidOperationException("Pick the type : Collection, Cancellation, Refund or Forfeiture.");
    }

    private static string Money(decimal value) => value.ToString("#,0.00", CultureInfo.InvariantCulture);

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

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

    //-----------------------------------------------------------
    // (2026-11-24) The money of the profiles read live from their
    // entries that are not cancelled; the stored totals of the
    // profiles are set from it (they can be stale : a voucher
    // cancelled elsewhere, an older build)
    //-----------------------------------------------------------

    private async Task LiveTotalsAsync(IReadOnlyCollection<RegistrationProfiles> profiles)
    {
        if (profiles.Count == 0)
        {
            return;
        }

        List<long> ids =
            profiles.Select(x => x.RegistrationProfileId).Distinct().ToList();

        var sums =
            await Entries.AsNoTracking()
                .Where(x => ids.Contains(x.RegistrationProfileId) && !x.IsCancelled)
                .GroupBy(x => new { x.RegistrationProfileId, x.EntryType })
                .Select(g => new { g.Key.RegistrationProfileId, g.Key.EntryType, Amount = g.Sum(x => x.Amount) })
                .ToListAsync();

        foreach (RegistrationProfiles profile in profiles)
        {
            decimal Sum(string type) =>
                sums.Where(x => x.RegistrationProfileId == profile.RegistrationProfileId && x.EntryType == type)
                    .Sum(x => x.Amount);

            profile.FeesCollected = Sum(RegistrationFeeTypes.Collection);
            profile.FeesRefunded = Sum(RegistrationFeeTypes.Refund);
            profile.FeesForfeited = Sum(RegistrationFeeTypes.Forfeiture);
        }
    }

    private static RegistrationFeeEntryDto ToDto(
        RegistrationFeeEntries x,
        RegistrationProfiles? profile,
        Dictionary<long, string> branches,
        RegistrationHold.Info? info = null) =>
        new()
        {
            PublicId = x.PublicId,
            Code = x.Code,
            EntryType = x.EntryType,
            BranchId = x.BranchId,
            BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
            EntryDate = Day(x.EntryDate),
            ProfilePublicId = profile?.PublicId ?? Guid.Empty,
            ProfileNo = x.ProfileNo,
            SalesInvoiceNo = profile?.SalesInvoiceNo ?? string.Empty,
            CustomerName = profile?.CustomerName ?? string.Empty,
            CustomerPhone = profile?.CustomerPhone ?? string.Empty,
            ModelName = profile?.ModelName ?? string.Empty,
            ChassisNo = profile?.ChassisNo ?? string.Empty,
            RegistrationTypeName = profile?.RegistrationTypeName ?? string.Empty,
            Amount = x.Amount,
            PaymentModes = x.PaymentModes,
            VoucherType = x.VoucherType,
            VoucherNo = x.VoucherNo,
            VoucherPublicId = x.VoucherPublicId,
            Remarks = x.Remarks,
            IsCancelled = x.IsCancelled,
            CancelReason = x.CancelReason,
            CreatedDate = x.CreatedDate.ToString("yyyy-MM-ddTHH:mm:ss"),
            ProfileStatus = profile?.Status ?? string.Empty,
            ProfileAmount = profile?.Amount ?? 0m,
            Received = info?.Collected ?? 0m,
            Refunded = profile?.FeesRefunded ?? 0m,
            Forfeited = profile?.FeesForfeited ?? 0m,
            Held = info?.Held ?? 0m
        };


    //===========================================================
    // The page : every entry
    //===========================================================

    public async Task<RegistrationFeesPageDto> GetPageAsync()
    {
        List<RegistrationFeeEntries> rows =
            await Entries.AsNoTracking()
                .OrderByDescending(x => x.EntryDate)
                .ThenByDescending(x => x.FeeEntryId)
                .ToListAsync();

        List<long> profileIds =
            rows.Select(x => x.RegistrationProfileId).Distinct().ToList();

        Dictionary<long, RegistrationProfiles> profiles =
            await Profiles.AsNoTracking()
                .Where(x => profileIds.Contains(x.RegistrationProfileId))
                .ToDictionaryAsync(x => x.RegistrationProfileId);

        Dictionary<long, string> branches = await BranchNamesAsync();

        // the money of each registration, live (2026-11-24)
        await LiveTotalsAsync(profiles.Values.ToList());

        Dictionary<long, RegistrationHold.Info> hold =
            await RegistrationHold.ForAsync(_context, profiles.Values.ToList());

        return new RegistrationFeesPageDto
        {
            Today = Day(Today()),
            Entries =
                rows
                    .Select(x => ToDto(
                        x,
                        profiles.GetValueOrDefault(x.RegistrationProfileId),
                        branches,
                        hold.GetValueOrDefault(x.RegistrationProfileId)))
                    .ToList()
        };
    }


    //===========================================================
    // The profiles an entry of the type can be made for
    //===========================================================

    // (0 : not possible)
    private static decimal MaxOf(string type, RegistrationProfiles profile, RegistrationHold.Info info) =>
        type == RegistrationFeeTypes.Collection
            ? profile.Status == RegistrationStages.Pending && info.State == RegistrationHoldStates.PartiallyCollected
                ? Math.Max(0m, profile.Amount - info.Collected)
                : 0m
        : type == RegistrationFeeTypes.Cancellation
            ? 0m
            : profile.Status == RegistrationStages.Cancelled
                ? info.Held
                : 0m;

    public async Task<List<RegistrationFeeCandidateDto>> GetCandidatesAsync(string type)
    {
        string kind = TypeOf(type);

        string stage =
            kind == RegistrationFeeTypes.Collection || kind == RegistrationFeeTypes.Cancellation
                ? RegistrationStages.Pending
                : RegistrationStages.Cancelled;

        List<RegistrationProfiles> profiles =
            await Profiles.AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == stage)
                .OrderBy(x => x.ProfileDate)
                .ThenBy(x => x.RegistrationProfileId)
                .ToListAsync();

        // the money held, live (2026-11-24) : a registration fully
        // refunded / forfeited leaves Refund and Forfeiture
        await LiveTotalsAsync(profiles);

        Dictionary<long, RegistrationHold.Info> hold =
            await RegistrationHold.ForAsync(_context, profiles);

        Dictionary<long, string> branches = await BranchNamesAsync();

        List<RegistrationFeeCandidateDto> result = new();

        foreach (RegistrationProfiles x in profiles)
        {
            RegistrationHold.Info info = hold[x.RegistrationProfileId];

            decimal max = MaxOf(kind, x, info);

            if (kind != RegistrationFeeTypes.Cancellation && max <= 0m)
            {
                continue;
            }

            // (owner 2026-11-25) Cancellation : registrations with
            // money collected
            if (kind == RegistrationFeeTypes.Cancellation && info.Collected <= 0m)
            {
                continue;
            }

            result.Add(
                new RegistrationFeeCandidateDto
                {
                    RegistrationProfileId = x.RegistrationProfileId,
                    PublicId = x.PublicId,
                    ProfileNo = x.ProfileNo,
                    BranchId = x.BranchId,
                    BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                    SalesInvoiceNo = x.SalesInvoiceNo,
                    SalesInvoiceDate = x.SalesInvoiceDate.HasValue ? Day(x.SalesInvoiceDate.Value) : string.Empty,
                    CustomerName = x.CustomerName,
                    CustomerPhone = x.CustomerPhone,
                    ModelName = x.ModelName,
                    ChassisNo = x.ChassisNo,
                    RegistrationTypeName = x.RegistrationTypeName,
                    HoldState = info.State,
                    RegistrationTypeId = x.RegistrationTypeId,
                    Amount = x.Amount,
                    Collected = info.Collected,
                    Due = Math.Max(0m, x.Amount - info.Collected),
                    Held = info.Held,
                    MaxAmount = max
                });
        }

        if (kind == RegistrationFeeTypes.Collection)
        {
            result.AddRange(await NewCandidatesAsync(branches));
        }

        return result;
    }


    //===========================================================
    // Collection for a bike with no registration yet (owner
    // 2026-11-23) : its Customer File is Open and Not Collected.
    // The first collection fixes the registration type and the
    // fees, and makes the Registration Profile. A credit sale
    // whose customer still owes (Locked) is left out.
    //===========================================================

    private async Task<List<RegistrationFeeCandidateDto>> NewCandidatesAsync(Dictionary<long, string> branches)
    {
        List<long> taken =
            await Profiles.AsNoTracking()
                .Where(x => !x.IsDeleted && x.CustomerFileId != null && x.Status != RegistrationStages.Cancelled)
                .Select(x => x.CustomerFileId!.Value)
                .ToListAsync();

        List<CustomerFiles> files =
            (await _context.Set<CustomerFiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == "Open" && x.SalesInvoiceId != null)
                .OrderBy(x => x.FileDate)
                .ThenBy(x => x.CustomerFileId)
                .ToListAsync())
            .Where(x => !taken.Contains(x.CustomerFileId))
            .ToList();

        if (files.Count == 0)
        {
            return new List<RegistrationFeeCandidateDto>();
        }

        List<long> invoiceIds =
            files.Select(x => x.SalesInvoiceId!.Value).Distinct().ToList();

        HashSet<long> locked =
            await RegistrationHold.OwingInvoicesAsync(_context, invoiceIds);

        var lines =
            await _context.Set<SalesInvoicesMbLines>()
                .AsNoTracking()
                .Where(x => invoiceIds.Contains(x.SalesInvoiceId))
                .Select(x => new { x.SalesInvoiceId, x.ChassisNo, x.ProductName })
                .ToListAsync();

        List<long> customerIds =
            files.Select(x => x.CurrentCustomerId).Distinct().ToList();

        var customers =
            await _context.Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where(x => customerIds.Contains(x.CustomerId))
                .Select(x => new { x.CustomerId, x.CustomerName, x.Phone1 })
                .ToListAsync();

        List<RegistrationFeeCandidateDto> result = new();

        foreach (CustomerFiles x in files)
        {
            if (locked.Contains(x.SalesInvoiceId!.Value))
            {
                continue;
            }

            var customer = customers.FirstOrDefault(c => c.CustomerId == x.CurrentCustomerId);

            string chassis = (x.ChassisNo ?? string.Empty).Trim();

            result.Add(
                new RegistrationFeeCandidateDto
                {
                    IsNew = true,
                    CustomerFilePublicId = x.PublicId,
                    ProfileNo = x.CustomerFileNo,
                    BranchId = x.BranchId,
                    BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                    SalesInvoiceNo = x.SalesInvoiceNo,
                    SalesInvoiceDate = x.SalesInvoiceDate.HasValue ? Day(x.SalesInvoiceDate.Value) : string.Empty,
                    CustomerName = customer?.CustomerName ?? string.Empty,
                    CustomerPhone = customer?.Phone1 ?? string.Empty,
                    ModelName =
                        lines.FirstOrDefault(
                            l => l.SalesInvoiceId == x.SalesInvoiceId
                                 && string.Equals((l.ChassisNo ?? string.Empty).Trim(), chassis, StringComparison.OrdinalIgnoreCase))
                            ?.ProductName ?? string.Empty,
                    ChassisNo = chassis,
                    RegistrationTypeName = string.Empty,
                    HoldState = "NotCollected",
                    VehiclePower = x.VehiclePower ?? string.Empty
                });
        }

        return result;
    }


    public async Task<List<RegistrationFeeTypeOptionDto>> GetTypeOptionsAsync(string date)
    {
        if (!DateOnly.TryParseExact((date ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly day))
        {
            day = Today();
        }

        return (await RegistrationOnInvoice.OptionsAsync(_context, day))
            .Select(
                x => new RegistrationFeeTypeOptionDto
                {
                    RegistrationTypeId = x.RegistrationTypeId,
                    Name = x.Name,
                    VehiclePower = x.VehiclePower,
                    Minimum = x.Minimum,
                    Maximum = x.Maximum
                })
            .ToList();
    }


    // The Registration Profile of a first collection : built here,
    // saved with the entry
    private async Task<(RegistrationProfiles Profile, CustomerFiles File, RegistrationOnInvoice.Option Option)>
        NewProfileAsync(CreateRegistrationFeeEntryDto dto, DateOnly date, long userId)
    {
        CustomerFiles file =
            await _context.Set<CustomerFiles>()
                .FirstOrDefaultAsync(x => x.PublicId == dto.CustomerFilePublicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The customer file was not found. Refresh the page.");

        if (file.Status != "Open" || !file.SalesInvoiceId.HasValue)
        {
            throw new InvalidOperationException($"File {file.CustomerFileNo} is not open : a registration cannot be taken for it.");
        }

        if (file.SalesInvoiceDate.HasValue && date < file.SalesInvoiceDate.Value)
        {
            throw new InvalidOperationException($"The date cannot be before the sale ({Day(file.SalesInvoiceDate.Value)}).");
        }

        if (await Profiles.AnyAsync(
                x => !x.IsDeleted && x.CustomerFileId == file.CustomerFileId && x.Status != RegistrationStages.Cancelled))
        {
            throw new InvalidOperationException($"File {file.CustomerFileNo} has a registration already. Refresh the page.");
        }

        if ((await RegistrationHold.OwingInvoicesAsync(_context, new[] { file.SalesInvoiceId.Value })).Count > 0)
        {
            throw new InvalidOperationException(
                $"File {file.CustomerFileNo} is locked : the customer still has a due on the sale. Collect that due first (Receipt Voucher).");
        }

        RegistrationOnInvoice.Option option =
            (await RegistrationOnInvoice.OptionsAsync(_context, date))
                .FirstOrDefault(x => x.RegistrationTypeId == dto.RegistrationTypeId)
            ?? throw new InvalidOperationException(
                "Pick the registration type (it needs a current fee and cost on the date : Registration Configuration).");

        decimal fees = dto.RegistrationAmount;

        if (!(fees > 0m) || decimal.Round(fees, 2) != fees)
        {
            throw new InvalidOperationException("The registration fees must be more than 0 with at most 2 decimals.");
        }

        if (fees < option.Minimum || fees > option.Maximum)
        {
            throw new InvalidOperationException(
                $"{option.Name} is collected between {Money(option.Minimum)} and {Money(option.Maximum)} ({Money(fees)} typed).");
        }

        string power = (file.VehiclePower ?? string.Empty).Trim();

        if (option.VehiclePower.Length > 0 && power.Length > 0
            && !string.Equals(option.VehiclePower, power, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"{option.Name} is for {option.VehiclePower} bikes; this bike is {power}.");
        }

        string chassis = (file.ChassisNo ?? string.Empty).Trim();

        var line =
            (await _context.Set<SalesInvoicesMbLines>()
                .AsNoTracking()
                .Where(x => x.SalesInvoiceId == file.SalesInvoiceId.Value)
                .Select(x => new { x.MotorBikeUnitId, x.ChassisNo, x.ProductName, x.ColorName })
                .ToListAsync())
            .FirstOrDefault(x => string.Equals((x.ChassisNo ?? string.Empty).Trim(), chassis, StringComparison.OrdinalIgnoreCase));

        var customer =
            await _context.Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where(x => x.CustomerId == file.CurrentCustomerId)
                .Select(x => new { x.CustomerCode, x.CustomerName, x.Phone1 })
                .FirstOrDefaultAsync();

        // REG-<file no>; registered again after a cancellation : -R2, -R3
        string baseNo = $"REG-{file.CustomerFileNo}";

        int before =
            await Profiles.CountAsync(x => x.ProfileNo == baseNo || x.ProfileNo.StartsWith(baseNo + "-R"));

        RegistrationProfiles profile =
            new()
            {
                ProfileNo = before == 0 ? baseNo : $"{baseNo}-R{before + 1}",
                ProfileDate = date,
                BranchId = file.BranchId,
                Source = "Invoice",
                SalesInvoiceId = file.SalesInvoiceId,
                SalesInvoiceNo = file.SalesInvoiceNo,
                SalesInvoiceDate = file.SalesInvoiceDate,
                CustomerFileId = file.CustomerFileId,
                CustomerFileNo = file.CustomerFileNo,
                CustomerId = file.CurrentCustomerId,
                CustomerCode = customer?.CustomerCode ?? string.Empty,
                CustomerName = customer?.CustomerName ?? string.Empty,
                CustomerPhone = customer?.Phone1 ?? string.Empty,
                SalesmanName = file.SalesmanName ?? string.Empty,
                MotorBikeUnitId = line?.MotorBikeUnitId,
                MotorBikeId = file.MotorBikeId,
                ModelName = line?.ProductName ?? string.Empty,
                ChassisNo = chassis,
                EngineNo = (file.EngineNo ?? string.Empty).Trim(),
                ColorName = line?.ColorName ?? string.Empty,
                VehiclePower = power.Length > 0 ? power : RegistrationVehiclePowers.Fuel,
                RegistrationTypeId = option.RegistrationTypeId,
                RegistrationTypeName = option.Name,
                RegistrationPlan = option.Plan,
                RegistrationMode = option.Mode,
                ValidityYears = option.ValidityYears,
                Amount = fees,
                CollectedAmount = 0m,
                // (nothing was charged on the invoice)
                InvoiceAmount = 0m,
                BrtaFees = option.BrtaFees,
                SubmissionCharges = option.SubmissionCharges,
                BrtaTips = option.BrtaTips,
                RegistrationCommission = option.Commission,
                Surplus = fees - option.TotalCost,
                Status = RegistrationStages.Pending,
                StatusDate = date,
                Remarks = string.Empty,
                CancelReason = string.Empty,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        return (profile, file, option);
    }


    //===========================================================
    // Save
    //===========================================================

    public async Task<RegistrationFeeEntryDto> CreateAsync(CreateRegistrationFeeEntryDto dto, long userId)
    {
        string type = TypeOf(dto.EntryType);

        if (!DateOnly.TryParseExact((dto.EntryDate ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException("Date is required.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The date cannot be in the future.");
        }

        string remarks = (dto.Remarks ?? string.Empty).Trim();

        if (remarks.Length > 500)
        {
            throw new InvalidOperationException("Remarks : 500 characters at most.");
        }

        // Collection for a bike with no registration yet : the
        // profile is made with the entry (owner 2026-11-23)
        bool fresh =
            type == RegistrationFeeTypes.Collection
            && dto.ProfilePublicId == Guid.Empty
            && dto.CustomerFilePublicId.HasValue
            && dto.CustomerFilePublicId.Value != Guid.Empty;

        CustomerFiles? freshFile = null;

        RegistrationProfiles profile;

        if (fresh)
        {
            (profile, freshFile, _) = await NewProfileAsync(dto, date, userId);
        }
        else
        {
            profile =
                await Profiles.FirstOrDefaultAsync(x => x.PublicId == dto.ProfilePublicId && !x.IsDeleted)
                ?? throw new KeyNotFoundException("The registration was not found. Refresh the page.");
        }

        if (date < profile.ProfileDate)
        {
            throw new InvalidOperationException($"The date cannot be before the sale ({Day(profile.ProfileDate)}).");
        }

        // the money of the registration, live (2026-11-24) : only
        // the balance held can be refunded / forfeited
        if (!fresh)
        {
            await LiveTotalsAsync(new[] { profile });
        }

        RegistrationHold.Info info =
            await RegistrationHold.OfAsync(_context, profile);

        decimal amount = dto.Amount;

        // What each type needs
        if (type == RegistrationFeeTypes.Cancellation)
        {
            if (profile.Status == RegistrationStages.Cancelled)
            {
                throw new InvalidOperationException($"{profile.ProfileNo} is cancelled already.");
            }

            if (profile.Status != RegistrationStages.Pending)
            {
                throw new InvalidOperationException(
                    $"{profile.ProfileNo} is {profile.Status} : a registration is cancelled only before its Registration Fees are paid to BRTA. Cancel its Registration Payments first.");
            }

            if (remarks.Length < 5)
            {
                throw new InvalidOperationException("Why is the registration cancelled? (at least 5 characters)");
            }

            amount = 0m;
        }
        else
        {
            if (!(amount > 0m) || decimal.Round(amount, 2) != amount)
            {
                throw new InvalidOperationException("The amount must be more than 0 with at most 2 decimals.");
            }

            decimal max = MaxOf(type, profile, info);

            if (type == RegistrationFeeTypes.Collection)
            {
                if (profile.Status != RegistrationStages.Pending)
                {
                    throw new InvalidOperationException($"{profile.ProfileNo} is {profile.Status} : nothing is to be collected.");
                }

                if (info.State == RegistrationHoldStates.Locked)
                {
                    throw new InvalidOperationException(
                        $"{profile.ProfileNo} is locked : the customer still has a due on the sale. Collect that due first (Receipt Voucher).");
                }

                if (max <= 0m)
                {
                    throw new InvalidOperationException($"{profile.ProfileNo} : the registration fees are fully collected.");
                }

                if (amount > max)
                {
                    throw new InvalidOperationException($"{profile.ProfileNo} : only Tk {Money(max)} is due (Tk {Money(amount)} typed).");
                }
            }
            else
            {
                if (profile.Status != RegistrationStages.Cancelled)
                {
                    throw new InvalidOperationException(
                        $"{profile.ProfileNo} is {profile.Status} : cancel the registration first (Cancellation), then refund or forfeit its money.");
                }

                if (amount > max)
                {
                    throw new InvalidOperationException(
                        max > 0m
                            ? $"{profile.ProfileNo} : only Tk {Money(max)} is held (Tk {Money(amount)} typed)."
                            : $"{profile.ProfileNo} : no money is held for this registration.");
                }

                if (remarks.Length < 5)
                {
                    throw new InvalidOperationException(
                        type == RegistrationFeeTypes.Refund
                            ? "Why is the money refunded? (at least 5 characters)"
                            : "Why is the money forfeited? (at least 5 characters)");
                }
            }
        }

        string collectionLedger = RegistrationOnInvoice.CollectionLedger(_context);

        // The money of the Payment Desk
        List<ReceiptVoucherDebitDto> debits = new();

        List<PaymentVoucherCreditDto> credits = new();

        string modes = string.Empty;

        if (type == RegistrationFeeTypes.Collection)
        {
            debits = (dto.Debits ?? new List<ReceiptVoucherDebitDto>()).Where(x => x.Amount > 0).ToList();

            if (debits.Count == 0)
            {
                throw new InvalidOperationException("Add the payment (Payment Desk).");
            }

            decimal money = debits.Sum(x => Math.Round(x.Amount, 2));

            if (money != amount)
            {
                throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; the collection is Tk {Money(amount)}.");
            }

            modes = string.Join(", ", debits.Select(x => (x.Mode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct());
        }
        else if (type == RegistrationFeeTypes.Refund)
        {
            credits = (dto.Credits ?? new List<PaymentVoucherCreditDto>()).Where(x => x.Amount > 0).ToList();

            PaymentVoucherCreditDto? other =
                credits.FirstOrDefault(x => !Modes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

            if (other != null)
            {
                throw new InvalidOperationException($"A refund is paid by Cash, Bank or MFS only ({other.Mode} is not allowed).");
            }

            if (credits.Count == 0)
            {
                throw new InvalidOperationException("Add the payment (Payment Desk).");
            }

            decimal money = credits.Sum(x => Math.Round(x.Amount, 2));

            if (money != amount)
            {
                throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; the refund is Tk {Money(amount)}.");
            }

            modes = string.Join(", ", credits.Select(x => (x.Mode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct());
        }

        string forfeitLedger =
            type == RegistrationFeeTypes.Forfeiture
                ? (await _postingLedgers.GetLedgerAsync(PostingPurposes.RegistrationForfeit)).LedgerCode
                : string.Empty;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        DateTime now = DateTime.UtcNow;

        if (fresh && freshFile != null)
        {
            Profiles.Add(profile);

            freshFile.RegistrationBy = "Dealer";
            freshFile.RegistrationTypeId = profile.RegistrationTypeId;
            freshFile.RegistrationFileNo = profile.ProfileNo;
            freshFile.ModifiedBy = userId;
            freshFile.ModifiedDate = now;

            await _context.SaveChangesAsync();

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Create", "Registration Profile Created",
                $"{profile.ProfileNo} : taken on Registration Fees for Sales Invoice - MB {profile.SalesInvoiceNo}, chassis {profile.ChassisNo}, {profile.RegistrationTypeName}, fees {Money(profile.Amount)}.",
                userId);

            AddHistory(FileHistoryEntity, freshFile.CustomerFileId, "Update", "Registration By Dealer",
                $"{freshFile.CustomerFileNo} : registration taken on Registration Fees ({profile.RegistrationTypeName}, {Money(profile.Amount)}).",
                userId);
        }

        RegistrationFeeEntries entity = new()
        {
            Code = await NextCodeAsync(profile.BranchId, date),
            EntryType = type,
            BranchId = profile.BranchId,
            EntryDate = date,
            RegistrationProfileId = profile.RegistrationProfileId,
            ProfileNo = profile.ProfileNo,
            Amount = amount,
            PaymentModes = Limit(modes, 60),
            VoucherType = string.Empty,
            VoucherNo = string.Empty,
            Remarks = remarks,
            IsCancelled = false,
            CancelReason = string.Empty,
            CreatedBy = userId,
            CreatedDate = now
        };

        Entries.Add(entity);

        await _context.SaveChangesAsync();

        string who =
            $"{profile.ProfileNo} ({profile.CustomerName}), chassis {profile.ChassisNo}";

        if (type == RegistrationFeeTypes.Collection)
        {
            ReceiptVoucherSavedDto voucher =
                await _receiptVouchers.CreatePostedAsync(
                    new CreateReceiptVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = profile.BranchId,
                        Narration = Limit($"Registration fees collected : {who}, Tk {Money(amount)} | {entity.Code}{(remarks.Length > 0 ? " | " + remarks : string.Empty)}", 500),
                        Debits = debits,
                        Credits =
                            new List<ReceiptVoucherCreditDto>
                            {
                                new()
                                {
                                    LedgerType = "General Ledger",
                                    LedgerCode = collectionLedger,
                                    Amount = amount,
                                    ShortNotes = Limit($"Registration fees : {profile.ProfileNo}, chassis {profile.ChassisNo}", 250)
                                }
                            }
                    },
                    entity.Code,
                    userId);

            entity.VoucherType = "Receipt";
            entity.VoucherId = voucher.ReceiptVoucherId;
            entity.VoucherPublicId = voucher.PublicId;
            entity.VoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);

            profile.FeesCollected += amount;

            bool full = info.Collected + amount >= profile.Amount;

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", "Registration Fees Collected",
                $"{profile.ProfileNo} : Tk {Money(amount)} collected by {entity.Code} (Receipt Voucher {entity.VoucherNo}). "
                + (full
                    ? "Fully collected : the profile is on Registration Profiles now."
                    : $"Due : Tk {Money(profile.Amount - info.Collected - amount)}."),
                userId);
        }
        else if (type == RegistrationFeeTypes.Cancellation)
        {
            profile.Status = RegistrationStages.Cancelled;
            profile.StatusDate = date;
            profile.CancelReason = Limit(remarks, 500);
            profile.CancelledBy = userId;
            profile.CancelledDate = now;

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Cancel", "Registration Cancelled",
                $"{profile.ProfileNo} : cancelled by {entity.Code}. Money held : Tk {Money(info.Held)} (refund or forfeit it on Registration Fees). Reason : {remarks}",
                userId);

            // Its Customer File : Registration By Customer again
            if (profile.CustomerFileId.HasValue)
            {
                CustomerFiles? file =
                    await _context.Set<CustomerFiles>()
                        .FirstOrDefaultAsync(x => x.CustomerFileId == profile.CustomerFileId.Value && !x.IsDeleted);

                if (file != null && file.RegistrationFileNo == profile.ProfileNo)
                {
                    file.RegistrationBy = "Customer";
                    file.RegistrationTypeId = null;
                    file.RegistrationFileNo = string.Empty;
                    file.ModifiedBy = userId;
                    file.ModifiedDate = now;

                    AddHistory(FileHistoryEntity, file.CustomerFileId, "Update", "Registration By Customer",
                        $"{file.CustomerFileNo} : the registration {profile.ProfileNo} was cancelled on Registration Fees ({remarks}).",
                        userId);
                }
            }
        }
        else if (type == RegistrationFeeTypes.Refund)
        {
            PaymentVoucherSavedDto voucher =
                await _paymentVouchers.CreatePostedAsync(
                    new CreatePaymentVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = profile.BranchId,
                        Narration = Limit($"Registration fees refunded : {who}, Tk {Money(amount)} | {entity.Code} | {remarks}", 500),
                        Debits =
                            new List<PaymentVoucherDebitDto>
                            {
                                new()
                                {
                                    LedgerType = "General Ledger",
                                    LedgerCode = collectionLedger,
                                    Amount = amount,
                                    ShortNotes = Limit($"Registration fees refunded : {profile.ProfileNo}, chassis {profile.ChassisNo}", 250)
                                }
                            },
                        Credits = credits
                    },
                    SourceName,
                    entity.Code,
                    userId);

            entity.VoucherType = "Payment";
            entity.VoucherId = voucher.PaymentVoucherId;
            entity.VoucherPublicId = voucher.PublicId;
            entity.VoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);

            profile.FeesRefunded += amount;

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", "Registration Fees Refunded",
                $"{profile.ProfileNo} : Tk {Money(amount)} refunded by {entity.Code} (Payment Voucher {entity.VoucherNo}). Still held : Tk {Money(info.Held - amount)}. Reason : {remarks}",
                userId);
        }
        else
        {
            string note =
                Limit($"Registration fees forfeited : {profile.ProfileNo}, chassis {profile.ChassisNo}", 250);

            JournalVoucherSavedDto voucher =
                await _journalVouchers.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = profile.BranchId,
                        Narration = Limit($"Registration fees forfeited : {who}, Tk {Money(amount)} | {entity.Code} | {remarks}", 500),
                        Lines =
                            new List<JournalVoucherLineDto>
                            {
                                new()
                                {
                                    Side = "Debit",
                                    GroupNo = 1,
                                    LedgerType = "General Ledger",
                                    LedgerCode = collectionLedger,
                                    Amount = amount,
                                    ShortNotes = note
                                },
                                new()
                                {
                                    Side = "Credit",
                                    GroupNo = 1,
                                    LedgerType = "General Ledger",
                                    LedgerCode = forfeitLedger,
                                    Amount = amount,
                                    ShortNotes = note
                                }
                            }
                    },
                    entity.Code,
                    userId);

            entity.VoucherType = "Journal";
            entity.VoucherId = voucher.JournalVoucherId;
            entity.VoucherPublicId = voucher.PublicId;
            entity.VoucherNo = Limit(voucher.VoucherNo ?? string.Empty, 30);

            profile.FeesForfeited += amount;

            AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", "Registration Fees Forfeited",
                $"{profile.ProfileNo} : Tk {Money(amount)} forfeited by {entity.Code} (Journal Voucher {entity.VoucherNo}). Still held : Tk {Money(info.Held - amount)}. Reason : {remarks}",
                userId);
        }

        profile.ModifiedBy = userId;
        profile.ModifiedDate = now;

        AddHistory(HistoryEntity, entity.FeeEntryId, "Create", $"Registration Fees : {type}",
            $"{entity.Code} : {type}, {who}{(amount > 0m ? ", Tk " + Money(amount) : string.Empty)}{(entity.VoucherNo.Length > 0 ? $". {entity.VoucherType} Voucher {entity.VoucherNo}" : string.Empty)}.{(remarks.Length > 0 ? " " + remarks : string.Empty)}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return ToDto(entity, profile, await BranchNamesAsync());
    }


    // RGF-010101-2627-11-00001 : as a voucher number (branch,
    // financial year, month of the date, serial of that month)
    private async Task<string> NextCodeAsync(long branchId, DateOnly date)
    {
        VoucherPeriodDto period = await _numbers.ResolvePeriodAsync(branchId, date);

        string start =
            $"RGF-{period.BranchDigits}-{period.FinancialYearCode}-{period.PeriodMonth:D2}-";

        List<string> codes =
            await Entries.AsNoTracking().Where(x => x.Code.StartsWith(start)).Select(x => x.Code).ToListAsync();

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
    // Cancel an entry (its voucher too). A Cancellation is not
    // taken back.
    //===========================================================

    public async Task CancelAsync(Guid publicId, CancelRegistrationFeeEntryDto dto, long userId)
    {
        string reason = (dto.Reason ?? string.Empty).Trim();

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("Why is it cancelled? (at least 5 characters)");
        }

        if (reason.Length > 300)
        {
            throw new InvalidOperationException("Reason : 300 characters at most.");
        }

        RegistrationFeeEntries entity =
            await Entries.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The entry was not found. Refresh the page.");

        if (entity.IsCancelled)
        {
            throw new InvalidOperationException($"{entity.Code} is cancelled already.");
        }

        if (entity.EntryType == RegistrationFeeTypes.Cancellation)
        {
            throw new InvalidOperationException(
                $"{entity.Code} : a cancelled registration is not taken back. Take the registration again on a new sale, or refund / forfeit its money.");
        }

        RegistrationProfiles profile =
            await Profiles.FirstOrDefaultAsync(x => x.RegistrationProfileId == entity.RegistrationProfileId)
            ?? throw new KeyNotFoundException($"The registration of {entity.Code} was not found.");

        RegistrationHold.Info info =
            await RegistrationHold.OfAsync(_context, profile);

        //-------------------------------------------------------
        // (2026-11-24) The money of the profile read live from its
        // entries that are not cancelled : the stored totals
        // (FeesCollected / FeesRefunded / FeesForfeited) can be
        // stale (a voucher cancelled elsewhere, an older build), and
        // a stale refund total blocked cancelling a collection
        // although nothing was refunded. The stored totals are
        // corrected here too.
        //-------------------------------------------------------

        var live =
            await Entries.AsNoTracking()
                .Where(x => x.RegistrationProfileId == profile.RegistrationProfileId && !x.IsCancelled)
                .GroupBy(x => x.EntryType)
                .Select(g => new { Type = g.Key, Amount = g.Sum(x => x.Amount) })
                .ToListAsync();

        decimal liveCollected =
            live.Where(x => x.Type == RegistrationFeeTypes.Collection).Sum(x => x.Amount);

        decimal liveRefunded =
            live.Where(x => x.Type == RegistrationFeeTypes.Refund).Sum(x => x.Amount);

        decimal liveForfeited =
            live.Where(x => x.Type == RegistrationFeeTypes.Forfeiture).Sum(x => x.Amount);

        // the sale's part (0 while a credit sale is still owed)
        decimal invoicePart =
            Math.Max(0m, info.Collected - profile.FeesCollected);

        decimal received =
            invoicePart + liveCollected;

        decimal held =
            Math.Max(0m, received - liveRefunded - liveForfeited);

        profile.FeesCollected = liveCollected;
        profile.FeesRefunded = liveRefunded;
        profile.FeesForfeited = liveForfeited;

        if (entity.EntryType == RegistrationFeeTypes.Collection)
        {
            // (owner 2026-11-25) a collection is never cancelled on its
            // own : the registration is cancelled (all its collections),
            // then the money is refunded or forfeited
            throw new InvalidOperationException(
                $"{entity.Code} : a collection is not cancelled on its own. Cancel the registration of {profile.ChassisNo} (Cancel on the Collection row), then refund or forfeit the money.");
        }

        if (entity.EntryType == RegistrationFeeTypes.Collection)
        {
            if (profile.Status == RegistrationStages.Cancelled)
            {
                throw new InvalidOperationException(
                    $"{profile.ProfileNo} is cancelled : its money is settled on Refund / Forfeiture.");
            }

            if (profile.Status != RegistrationStages.Pending)
            {
                throw new InvalidOperationException(
                    $"{profile.ProfileNo} is {profile.Status} : its collection {entity.Code} can no longer be cancelled.");
            }

            if (profile.Status == RegistrationStages.Cancelled && held < entity.Amount)
            {
                // (2026-11-24) say how much is still held and which
                // refund / forfeiture entries took the rest
                List<string> given =
                    await Entries.AsNoTracking()
                        .Where(x => x.RegistrationProfileId == profile.RegistrationProfileId
                                    && !x.IsCancelled
                                    && (x.EntryType == RegistrationFeeTypes.Refund || x.EntryType == RegistrationFeeTypes.Forfeiture))
                        .OrderBy(x => x.FeeEntryId)
                        .Select(x => x.Code + " (" + x.EntryType + ")")
                        .ToListAsync();

                throw new InvalidOperationException(
                    $"{entity.Code} cannot be cancelled : {profile.ProfileNo} still holds only Tk {Money(held)} "
                    + $"(received Tk {Money(received)}{(invoicePart > 0m ? $" incl. Tk {Money(invoicePart)} on the sale" : string.Empty)}, "
                    + $"refunded Tk {Money(liveRefunded)}, forfeited Tk {Money(liveForfeited)}), "
                    + $"less than this collection of Tk {Money(entity.Amount)}. "
                    + (given.Count > 0
                        ? $"Cancel {string.Join(", ", given)} first (Refund / Forfeiture tab), then cancel this collection."
                        : "Cancel the refund / forfeiture first, then cancel this collection."));
            }
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        DateTime now = DateTime.UtcNow;

        string note = $"{entity.Code} cancelled : {reason}";

        if (entity.VoucherId != null)
        {
            if (entity.VoucherType == "Receipt")
            {
                await _receiptVouchers.CancelAsync(
                    entity.VoucherId.Value,
                    new CancelReceiptVoucherDto { CancelDate = Day(Today()), Reason = note },
                    userId);
            }
            else if (entity.VoucherType == "Payment")
            {
                await _paymentVouchers.CancelBySourceAsync(
                    entity.VoucherId.Value,
                    new CancelPaymentVoucherDto { CancelDate = Day(Today()), Reason = note },
                    userId);
            }
            else if (entity.VoucherType == "Journal")
            {
                await _journalVouchers.CancelAsync(
                    entity.VoucherId.Value,
                    new CancelJournalVoucherDto { CancelDate = string.Empty, Reason = note },
                    userId);
            }
        }

        // (the totals were set from the live entries above)
        if (entity.EntryType == RegistrationFeeTypes.Collection)
        {
            profile.FeesCollected = Math.Max(0m, profile.FeesCollected - entity.Amount);
        }
        else if (entity.EntryType == RegistrationFeeTypes.Refund)
        {
            profile.FeesRefunded = Math.Max(0m, profile.FeesRefunded - entity.Amount);
        }
        else
        {
            profile.FeesForfeited = Math.Max(0m, profile.FeesForfeited - entity.Amount);
        }

        profile.ModifiedBy = userId;
        profile.ModifiedDate = now;

        entity.IsCancelled = true;
        entity.CancelReason = reason;
        entity.CancelledBy = userId;
        entity.CancelledDate = now;

        AddHistory(HistoryEntity, entity.FeeEntryId, "Cancel", $"Registration Fees : {entity.EntryType} Cancelled",
            $"{entity.Code} : {entity.EntryType}, Tk {Money(entity.Amount)}{(entity.VoucherNo.Length > 0 ? $". {entity.VoucherType} Voucher {entity.VoucherNo} cancelled" : string.Empty)}. Reason : {reason}",
            userId);

        AddHistory(ProfileHistoryEntity, profile.RegistrationProfileId, "Update", $"Registration Fees : {entity.EntryType} Cancelled",
            $"{profile.ProfileNo} : {entity.EntryType} {entity.Code} (Tk {Money(entity.Amount)}) cancelled. Reason : {reason}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
