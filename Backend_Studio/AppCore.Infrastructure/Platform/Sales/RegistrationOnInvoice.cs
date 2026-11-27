//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.RegistrationManagement.CustomerFile;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Registration on the Sales Invoice - MB (2026-11-11)
//
//   The invoice takes one registration : a Registration Type
//   (Registration Configuration : an active type with a current
//   fee and cost row on the invoice date, of the bikes' power)
//   and an amount per chassis between the type's Minimum and
//   Maximum Collection. Regular sale : its one chassis; Corporate
//   sale : the chassis ticked in the modal.
//
//   Invoice total += amount x chassis. Posting credits :
//     Registration Fees Collection Account, all of it; no VAT, no
//     discount. (2026-11-23 : the commission is no longer posted
//     with the sale; it is to be posted when the registration is
//     completed. Invoices posted earlier credited the commission
//     share to the Registration Commission Account.)
//   Posting also makes one Registration Profile per chassis
//   (Processing when the invoice is fully paid, else Pending) and
//   marks its Customer File : Registration By Dealer.
//   Cancel (invoice cancelled or registration reversed) : the
//   profiles are Cancelled (refused once one was submitted to
//   BRTA) and the files go back to Registration By Customer.
//===============================================================

public static class RegistrationOnInvoice
{
    // The two registration ledgers : Posting Setup (purposes
    // REG-COLLECTION and REG-COMMISSION; owner 2026-11-23). The
    // codes below are what the code used until then : still used
    // while the purpose has no row / no ledger
    // (RegistrationDelivery_Engine.sql not run yet), and to find
    // what was posted before a ledger was changed.
    private const string OldLedgerCollection = "GLR-003-003-001-00001";

    private const string OldLedgerCommission = "GLR-003-003-001-00004";

    private static string LedgerOf(AppDbContext context, string purpose, string old)
    {
        string code =
            AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes.TryGet(context, purpose);

        return code.Length > 0 ? code : old;
    }

    // Registration Fees Collection Account
    public static string CollectionLedger(AppDbContext context) =>
        LedgerOf(context, AppCore.Application.Platform.Accounting.PostingPurposes.RegistrationCollection, OldLedgerCollection);

    // Registration Commission Account
    public static string CommissionLedger(AppDbContext context) =>
        LedgerOf(context, AppCore.Application.Platform.Accounting.PostingPurposes.RegistrationCommission, OldLedgerCommission);

    // The Commission Account now, and the one of before (to tell
    // whether a sale credited the commission itself)
    public static List<string> CommissionLedgers(AppDbContext context) =>
        new[] { CommissionLedger(context), OldLedgerCommission }.Distinct().ToList();

    // Invoice registration status
    public const string StatusActive = "Active";

    public const string StatusReversed = "Reversed";

    private const string HistoryModule = "Registration Management";

    private const string HistoryEntity = "RegistrationProfile";

    private const string FileHistoryEntity = "CustomerFile";

    private const string ByDealer = "Dealer";

    private const string ByCustomer = "Customer";


    //===========================================================
    // A usable registration type on a date
    //===========================================================

    public sealed class Option
    {
        public long RegistrationTypeId { get; set; }

        public string Code { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public string Plan { get; set; } = string.Empty;

        public string Mode { get; set; } = string.Empty;

        public int ValidityYears { get; set; }

        // Fuel / Electric ('' = any)
        public string VehiclePower { get; set; } = string.Empty;

        public bool IsDefault { get; set; }

        // A current fee and cost row on the date (false : listed
        // only, cannot be taken)
        public bool HasRates { get; set; } = true;

        public decimal Minimum { get; set; }

        public decimal Maximum { get; set; }

        public decimal BrtaFees { get; set; }

        public decimal SubmissionCharges { get; set; }

        public decimal BrtaTips { get; set; }

        public decimal Commission { get; set; }

        public decimal TotalCost =>
            BrtaFees + SubmissionCharges + BrtaTips + Commission;
    }


    //===========================================================
    // The registration chosen on an invoice
    //===========================================================

    public sealed class Chosen
    {
        public Option Type { get; set; } = new();

        // Per chassis : the registration fees
        public decimal Amount { get; set; }

        // Per chassis : the partial payment (0 = the fees in full;
        // owner 2026-11-23)
        public decimal Partial { get; set; }

        // Per chassis : what the invoice charges
        public decimal Charged =>
            Partial > 0m ? Partial : Amount;

        // The chassis registered (MotorBikeUnitId)
        public List<long> UnitIds { get; set; } = new();

        public int Count =>
            UnitIds.Count;

        // In the invoice total
        public decimal Total =>
            Money(Charged * Count);

        public decimal Commission =>
            Money(Type.Commission * Count);

        // To the Registration Fees Collection Account
        public decimal Collection =>
            Total - Commission;
    }


    private static decimal Money(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);


    //===========================================================
    // Usable types on a date : active type, current active fee
    // and cost rows (latest Effective From on or before the date).
    // withoutRates : also the active types with no rates yet
    // (HasRates false; the invoice lists them, cannot take them)
    //===========================================================

    public static async Task<List<Option>>
        OptionsAsync
        (
            AppDbContext context,
            DateOnly date,
            bool withoutRates = false
        )
    {
        List<RegistrationTypes> types =
            await context.Set<RegistrationTypes>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.DisplayOrder)
                .ThenBy(x => x.Name)
                .ToListAsync();

        if (types.Count == 0)
        {
            return new List<Option>();
        }

        List<long> ids =
            types.Select(x => x.RegistrationTypeId).ToList();

        List<RegistrationFees> fees =
            await context.Set<RegistrationFees>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.RegistrationTypeId) && !x.IsDeleted && x.IsActive && x.EffectiveFrom <= date)
                .ToListAsync();

        List<RegistrationCosts> costs =
            await context.Set<RegistrationCosts>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.RegistrationTypeId) && !x.IsDeleted && x.IsActive && x.EffectiveFrom <= date)
                .ToListAsync();

        List<Option> result =
            new();

        foreach (RegistrationTypes type in types)
        {
            RegistrationFees? fee =
                fees
                    .Where(x => x.RegistrationTypeId == type.RegistrationTypeId)
                    .OrderByDescending(x => x.EffectiveFrom)
                    .ThenByDescending(x => x.RegistrationFeeId)
                    .FirstOrDefault();

            RegistrationCosts? cost =
                costs
                    .Where(x => x.RegistrationTypeId == type.RegistrationTypeId)
                    .OrderByDescending(x => x.EffectiveFrom)
                    .ThenByDescending(x => x.RegistrationCostId)
                    .FirstOrDefault();

            if (fee == null || cost == null)
            {
                if (withoutRates)
                {
                    result.Add(
                        new Option
                        {
                            RegistrationTypeId = type.RegistrationTypeId,
                            Code = type.Code,
                            Name = type.Name,
                            Plan = type.RegistrationPlan,
                            Mode = type.RegistrationMode,
                            ValidityYears = type.ValidityYears,
                            VehiclePower = type.VehiclePower ?? string.Empty,
                            IsDefault = type.IsDefault,
                            HasRates = false
                        });
                }

                continue;
            }

            result.Add(
                new Option
                {
                    RegistrationTypeId = type.RegistrationTypeId,
                    Code = type.Code,
                    Name = type.Name,
                    Plan = type.RegistrationPlan,
                    Mode = type.RegistrationMode,
                    ValidityYears = type.ValidityYears,
                    VehiclePower = type.VehiclePower ?? string.Empty,
                    IsDefault = type.IsDefault,
                    Minimum = fee.MinimumCollection,
                    Maximum = fee.MaximumCollection,
                    BrtaFees = cost.BrtaFees,
                    SubmissionCharges = cost.SubmissionCharges,
                    BrtaTips = cost.BrtaTips,
                    Commission = cost.RegistrationCommission
                });
        }

        return result;
    }


    //===========================================================
    // Fuel / Electric of bike products (their model's
    // specification; same rule as the Customer Files)
    //===========================================================

    public static async Task<Dictionary<long, string>>
        PowersAsync
        (
            AppDbContext context,
            IEnumerable<long> productIds
        )
    {
        List<long> ids =
            productIds.Distinct().ToList();

        if (ids.Count == 0)
        {
            return new Dictionary<long, string>();
        }

        var specs =
            await
            (
                from b in context.Set<MotorBikes>().AsNoTracking()
                where ids.Contains(b.MotorBikeId)
                join s in context.Set<ProductSubCategory>().AsNoTracking()
                    on b.ProductSubCategoryId equals s.ProductSubCategoryId
                join p in context.Set<MotorBikeSpecifications>().AsNoTracking()
                    on s.BikeModelId equals (long?)p.BikeModelId
                where !p.IsDeleted
                select new { b.MotorBikeId, p.FuelType }
            )
            .ToListAsync();

        return ids.ToDictionary(
            id => id,
            id => RegistrationVehiclePowers.OfFuelType(
                specs.FirstOrDefault(x => x.MotorBikeId == id)?.FuelType));
    }


    //===========================================================
    // Price : the registration typed on the invoice (null = none;
    // problems go to errors)
    //   bikes : (MotorBikeUnitId, ProductId) of the bike lines
    //===========================================================

    public static async Task<Chosen?>
        ChooseAsync
        (
            AppDbContext context,
            long? typeId,
            decimal amount,
            decimal partial,
            IReadOnlyCollection<long>? requestedUnits,
            IReadOnlyList<(long UnitId, long ProductId)> bikes,
            bool corporate,
            bool allowed,
            DateOnly date,
            List<string> errors
        )
    {
        if (!typeId.HasValue || typeId.Value <= 0)
        {
            return null;
        }

        if (!allowed)
        {
            errors.Add("Registration cannot be taken on the invoice (System Configuration › Registration Fees on Invoice is OFF).");

            return null;
        }

        if (bikes.Count == 0)
        {
            errors.Add("Registration : add the bike (chassis) first.");

            return null;
        }

        List<long> onInvoice =
            bikes.Select(x => x.UnitId).Distinct().ToList();

        List<long> units;

        if (!corporate)
        {
            units = onInvoice;
        }
        else
        {
            units =
                (requestedUnits ?? Array.Empty<long>())
                    .Where(x => x > 0)
                    .Distinct()
                    .ToList();

            if (units.Count == 0)
            {
                errors.Add("Registration : tick at least one chassis.");

                return null;
            }

            if (units.Any(x => !onInvoice.Contains(x)))
            {
                errors.Add("Registration : a ticked chassis is not on this invoice. Open the Registration again.");

                return null;
            }
        }

        Option? option =
            (await OptionsAsync(context, date))
                .FirstOrDefault(x => x.RegistrationTypeId == typeId.Value);

        if (option == null)
        {
            errors.Add("Registration : the type is not usable on the invoice date (inactive, or no current fee / cost in Registration Configuration).");

            return null;
        }

        if (!(amount > 0m) || decimal.Round(amount, 2) != amount)
        {
            errors.Add("Registration : the amount must be more than 0 with at most 2 decimals.");

            return null;
        }

        if (amount < option.Minimum || amount > option.Maximum)
        {
            errors.Add($"Registration : {option.Name} is collected between {option.Minimum:N2} and {option.Maximum:N2} per chassis ({amount:N2} typed).");

            return null;
        }

        // Partial payment : less than the type's minimum (owner
        // 2026-11-23)
        if (partial != 0m)
        {
            if (partial < 0m || decimal.Round(partial, 2) != partial)
            {
                errors.Add("Registration : the partial payment must be more than 0 with at most 2 decimals.");

                return null;
            }

            if (partial >= option.Minimum)
            {
                errors.Add($"Registration : a partial payment must be less than the minimum of {option.Name} ({option.Minimum:N2}); {partial:N2} typed. Take the registration fees in full instead.");

                return null;
            }
        }

        if (option.VehiclePower.Length > 0)
        {
            Dictionary<long, string> powers =
                await PowersAsync(
                    context,
                    bikes.Where(x => units.Contains(x.UnitId)).Select(x => x.ProductId));

            string? other =
                powers.Values.FirstOrDefault(
                    x => !string.Equals(x, option.VehiclePower, StringComparison.OrdinalIgnoreCase));

            if (other != null)
            {
                errors.Add($"Registration : {option.Name} is for {option.VehiclePower} bikes; a chosen bike is {other}.");

                return null;
            }
        }

        return new Chosen
        {
            Type = option,
            Amount = amount,
            Partial = partial,
            UnitIds = units
        };
    }


    //===========================================================
    // Post : one Registration Profile per registered chassis; its
    // Customer File : Registration By Dealer
    //===========================================================

    public static async Task
        CreateProfilesAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            IEnumerable<SalesInvoiceLine> lines,
            long userId,
            DateTime now
        )
    {
        if (header is not IMotorBikeSaleHeader bikeHeader
            || bikeHeader.RegistrationStatus != StatusActive
            || !bikeHeader.RegistrationTypeId.HasValue
            || bikeHeader.RegistrationCount <= 0)
        {
            return;
        }

        // Same order as the Customer Files (suffix /n)
        List<(SalesInvoiceLine Line, IMotorBikeSaleLine Bike)> bikes =
            lines
                .Where(x => x is IMotorBikeSaleLine b && (b.MotorBikeUnitId ?? 0) > 0)
                .OrderBy(x => x.LineNo)
                .ThenBy(x => x.SalesInvoiceLineId)
                .Select(x => (x, (IMotorBikeSaleLine)x))
                .ToList();

        Option? option =
            (await OptionsAsync(context, header.InvoiceDate))
                .FirstOrDefault(x => x.RegistrationTypeId == bikeHeader.RegistrationTypeId.Value);

        if (option == null)
        {
            throw new InvalidOperationException(
                $"Registration : {bikeHeader.RegistrationTypeName} has no current fee / cost on {header.InvoiceDate:dd-MMM-yyyy} (Registration Configuration).");
        }

        Dictionary<long, string> powers =
            await PowersAsync(context, bikes.Select(x => x.Line.ProductId));

        bool paid =
            header.DueAmount <= 0m;

        DateOnly today =
            DateOnly.FromDateTime(now.AddHours(6));

        decimal amount =
            bikeHeader.RegistrationAmount;

        // What the invoice charged per chassis (the partial
        // payment, else the fees)
        decimal charged =
            bikeHeader.RegistrationPartialAmount > 0m
                ? bikeHeader.RegistrationPartialAmount
                : amount;

        decimal surplus =
            amount - option.TotalCost;

        List<RegistrationProfiles> created =
            new();

        for (int n = 0; n < bikes.Count; n++)
        {
            (SalesInvoiceLine line, IMotorBikeSaleLine bike) = bikes[n];

            if (!bike.IsRegistered)
            {
                continue;
            }

            string fileNo =
                $"{header.InvoiceNo}/{n + 1}";

            string profileNo =
                $"REG-{fileNo}";

            // Posted again after a failure : it is there already
            if (await context.Set<RegistrationProfiles>().AnyAsync(x => x.ProfileNo == profileNo))
            {
                continue;
            }

            CustomerFiles? file =
                await context.Set<CustomerFiles>()
                    .FirstOrDefaultAsync(x => !x.IsDeleted && x.CustomerFileNo == fileNo);

            RegistrationProfiles profile =
                new()
                {
                    ProfileNo = profileNo,
                    ProfileDate = header.InvoiceDate,
                    BranchId = header.BranchId,
                    Source = "Invoice",
                    SalesInvoiceId = header.SalesInvoiceId,
                    SalesInvoiceNo = header.InvoiceNo,
                    SalesInvoiceDate = header.InvoiceDate,
                    CustomerFileId = file?.CustomerFileId,
                    CustomerFileNo = file?.CustomerFileNo ?? string.Empty,
                    CustomerId = header.CustomerId,
                    CustomerCode = header.CustomerCode ?? string.Empty,
                    CustomerName = header.CustomerName ?? string.Empty,
                    CustomerPhone = header.CustomerPhone ?? string.Empty,
                    SalesmanName = header.SalesPersonName ?? string.Empty,
                    MotorBikeUnitId = bike.MotorBikeUnitId,
                    MotorBikeId = line.ProductId,
                    ModelName = line.ProductName ?? string.Empty,
                    ChassisNo = (bike.ChassisNo ?? string.Empty).Trim(),
                    EngineNo = (bike.EngineNo ?? string.Empty).Trim(),
                    ColorName = bike.ColorName ?? string.Empty,
                    VehiclePower = powers.GetValueOrDefault(line.ProductId, RegistrationVehiclePowers.Fuel),
                    RegistrationTypeId = option.RegistrationTypeId,
                    RegistrationTypeName = option.Name,
                    RegistrationPlan = option.Plan,
                    RegistrationMode = option.Mode,
                    ValidityYears = option.ValidityYears,
                    Amount = amount,
                    CollectedAmount = paid ? charged : 0m,
                    InvoiceAmount = charged,
                    BrtaFees = option.BrtaFees,
                    SubmissionCharges = option.SubmissionCharges,
                    BrtaTips = option.BrtaTips,
                    RegistrationCommission = option.Commission,
                    Surplus = surplus,
                    // In-House EMI, registration in the name of the
                    // company : not held while the customer owes
                    InCompanyName =
                        string.Equals(header.EmiType, "InHouse", StringComparison.OrdinalIgnoreCase)
                        && string.Equals(header.EmiRegistrationIn, "Company", StringComparison.OrdinalIgnoreCase),
                    // Always Pending (owner 2026-11-23) : Registration
                    // Fees paid -> Processing, BRTA Tips paid ->
                    // Submitted To BRTA (Registration Payments)
                    Status = RegistrationStages.Pending,
                    StatusDate = today,
                    Remarks = string.Empty,
                    CancelReason = string.Empty,
                    IsDeleted = false,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            context.Set<RegistrationProfiles>().Add(profile);

            created.Add(profile);

            if (file != null)
            {
                file.RegistrationBy = ByDealer;
                file.RegistrationTypeId = option.RegistrationTypeId;
                file.RegistrationFileNo = profileNo;
                file.ModifiedBy = userId;
                file.ModifiedDate = now;

                AddHistory(context, FileHistoryEntity, file.CustomerFileId, "Update", "Registration By Dealer",
                    $"{file.CustomerFileNo} : registration taken on Sales Invoice - MB {header.InvoiceNo} ({option.Name}, {amount:N2}{(charged < amount ? $", partial payment {charged:N2}" : string.Empty)}); Registration Profile {profileNo}.",
                    userId, now);
            }
        }

        if (created.Count == 0)
        {
            return;
        }

        await context.SaveChangesAsync();

        foreach (RegistrationProfiles profile in created)
        {
            AddHistory(context, HistoryEntity, profile.RegistrationProfileId, "Create", "Registration Profile Created",
                $"{profile.ProfileNo} : Sales Invoice - MB {profile.SalesInvoiceNo}, chassis {profile.ChassisNo}, {profile.RegistrationTypeName}, {profile.Amount:N2} ({(profile.InvoiceAmount < profile.Amount ? $"partial payment {profile.InvoiceAmount:N2}" : paid ? "collected" : "credit sale")} : Pending).",
                userId, now);
        }
    }


    //===========================================================
    // Cancel : the invoice's profiles Cancelled (refused once one
    // was submitted to BRTA); their files back to Registration By
    // Customer. motorBikeUnitId (Sales Returns - MB) : only that
    // chassis's profile and file.
    //===========================================================

    public static async Task
        CancelForInvoiceAsync
        (
            AppDbContext context,
            long salesInvoiceId,
            string invoiceNo,
            string reason,
            long userId,
            DateTime now,
            long? motorBikeUnitId = null,
            bool keepCompanyRegistered = false,
            bool keepRunning = false
        )
    {
        List<RegistrationProfiles> profiles =
            await context.Set<RegistrationProfiles>()
                .Where(x => !x.IsDeleted
                            && x.SalesInvoiceId == salesInvoiceId
                            && x.Status != RegistrationStages.Cancelled
                            && (motorBikeUnitId == null || x.MotorBikeUnitId == motorBikeUnitId))
                .ToListAsync();

        // Sales return of a bike registered in the name of the
        // company (owner 2026-11-26) : the registration is the
        // company's own - it stays with the bike, nothing is
        // refunded and nothing is cancelled. At any stage, Pending
        // too (owner 2026-11-27)
        if (keepCompanyRegistered)
        {
            foreach (RegistrationProfiles kept in profiles.Where(x => x.InCompanyName).ToList())
            {
                AddHistory(context, HistoryEntity, kept.RegistrationProfileId, "Update", "Bike Returned",
                    $"{kept.ProfileNo} : {reason}. The registration is in the name of the company : it stays with the bike, its fee is not refunded.",
                    userId, now);

                profiles.Remove(kept);
            }
        }

        // Bike taken back to the Used Bikes stock (owner 2026-11-27) :
        // a registration that is running or done carries on, in
        // whoever's name it is - the customer file is in the company's
        // hand until the bike is paid. Only one that never started
        // (Pending) is cancelled below
        if (keepRunning)
        {
            foreach (RegistrationProfiles kept in profiles.Where(x => x.Status != RegistrationStages.Pending).ToList())
            {
                AddHistory(context, HistoryEntity, kept.RegistrationProfileId, "Update", "Bike Returned",
                    $"{kept.ProfileNo} : {reason}. The bike was taken back to the Used Bikes stock : the registration carries on, its fee is not refunded.",
                    userId, now);

                profiles.Remove(kept);
            }
        }

        RegistrationProfiles? moved =
            profiles.FirstOrDefault(
                x => x.Status != RegistrationStages.Pending);

        // (with Registration Management off for this company the
        // profile is cancelled whatever its stage : nobody can open
        // Registration Processing to take it back)
        if (moved != null
            && AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(AppCore.Application.Platform.Tenancy.ModuleKeys.Registration))
        {
            throw new InvalidOperationException(
                $"Registration Profile {moved.ProfileNo} is {moved.Status} (its registration fees are paid) : the registration cannot be cancelled. Cancel its Registration Payments first.");
        }

        // Cancelled before on Registration Fees : the part charged
        // on the invoice goes back through the invoice now, unless
        // it was refunded or forfeited there already
        List<RegistrationProfiles> cancelledOnFees =
            await context.Set<RegistrationProfiles>()
                .Where(x => !x.IsDeleted
                            && x.SalesInvoiceId == salesInvoiceId
                            && x.Status == RegistrationStages.Cancelled
                            && x.InvoiceAmount > 0m
                            && (motorBikeUnitId == null || x.MotorBikeUnitId == motorBikeUnitId))
                .ToListAsync();

        foreach (RegistrationProfiles profile in cancelledOnFees)
        {
            if (profile.FeesRefunded + profile.FeesForfeited > profile.FeesCollected)
            {
                throw new InvalidOperationException(
                    $"Registration {profile.ProfileNo} was cancelled on Registration Fees and its money was refunded or forfeited there : the registration of this invoice cannot be given back again.");
            }

            profile.InvoiceAmount = 0m;
            profile.ModifiedBy = userId;
            profile.ModifiedDate = now;
        }

        DateOnly today =
            DateOnly.FromDateTime(now.AddHours(6));

        foreach (RegistrationProfiles profile in profiles)
        {
            // (the invoice gives its part back : reversal / return)
            profile.InvoiceAmount = 0m;
            profile.Status = RegistrationStages.Cancelled;
            profile.StatusDate = today;
            profile.CancelReason = (reason ?? string.Empty).Length > 500 ? reason!.Substring(0, 500) : (reason ?? string.Empty);
            profile.CancelledBy = userId;
            profile.CancelledDate = now;
            profile.ModifiedBy = userId;
            profile.ModifiedDate = now;

            AddHistory(context, HistoryEntity, profile.RegistrationProfileId, "Cancel", "Registration Profile Cancelled",
                $"{profile.ProfileNo} : {reason}",
                userId, now);
        }

        List<long> profileFileIds =
            profiles
                .Where(x => x.CustomerFileId.HasValue)
                .Select(x => x.CustomerFileId!.Value)
                .ToList();

        List<CustomerFiles> files =
            await context.Set<CustomerFiles>()
                .Where(x => !x.IsDeleted
                            && x.SalesInvoiceId == salesInvoiceId
                            && x.RegistrationBy == ByDealer
                            && (motorBikeUnitId == null || profileFileIds.Contains(x.CustomerFileId)))
                .ToListAsync();

        foreach (CustomerFiles file in files)
        {
            file.RegistrationBy = ByCustomer;
            file.RegistrationTypeId = null;
            file.RegistrationFileNo = string.Empty;
            file.ModifiedBy = userId;
            file.ModifiedDate = now;

            AddHistory(context, FileHistoryEntity, file.CustomerFileId, "Update", "Registration By Customer",
                $"{file.CustomerFileNo} : the registration on Sales Invoice - MB {invoiceNo} was cancelled ({reason}).",
                userId, now);
        }
    }


    private static void AddHistory
    (
        AppDbContext context,
        string entityName,
        long entityId,
        string activityType,
        string title,
        string description,
        long userId,
        DateTime now
    )
    {
        context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = entityName,
                EntityId = entityId,
                ActivityType = activityType,
                ActivityTitle = title,
                ActivityDescription = description.Length > 1000 ? description.Substring(0, 1000) : description,
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }
}
