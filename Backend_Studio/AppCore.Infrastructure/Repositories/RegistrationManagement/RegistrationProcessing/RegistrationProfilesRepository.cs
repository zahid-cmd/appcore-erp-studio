//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationControl;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Infrastructure.Persistence;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Profiles repository (read; RegistrationOnSale_
// Engine.sql). Days in status / overdue from the Stage Timings'
// Expected Days.
//===============================================================

public class RegistrationProfilesRepository
    : IRegistrationProfilesRepository
{
    private readonly AppDbContext _context;


    public RegistrationProfilesRepository(
        AppDbContext context)
    {
        _context = context;
    }


    private static string DateText(DateOnly? date) =>
        date.HasValue
            ? date.Value.ToString("yyyy-MM-dd")
            : string.Empty;


    public async Task<RegistrationProfilesListDto>
        GetListAsync
        (
            long branchId
        )
    {
        IQueryable<RegistrationProfiles> query =
            _context.Set<RegistrationProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted);

        if (branchId > 0)
        {
            query = query.Where(x => x.BranchId == branchId);
        }

        List<RegistrationProfiles> rows =
            await query
                .OrderByDescending(x => x.ProfileDate)
                .ThenByDescending(x => x.RegistrationProfileId)
                .ToListAsync();

        // (owner 2026-11-23) A registration that is Locked (credit
        // sale) or Partially Collected is NOT here : it is on
        // Customer Files until it is fully collected.
        Dictionary<long, AppCore.Infrastructure.Platform.Sales.RegistrationHold.Info> hold =
            await AppCore.Infrastructure.Platform.Sales.RegistrationHold.ForAsync(_context, rows);

        rows =
            rows.Where(x => !hold[x.RegistrationProfileId].IsHeld).ToList();

        List<RegistrationStageTimings> stages =
            await _context.Set<RegistrationStageTimings>()
                .AsNoTracking()
                .OrderBy(x => x.StageOrder)
                .ToListAsync();

        Dictionary<string, int?> expected =
            stages
                .GroupBy(x => x.StageKey, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(g => g.Key, g => g.First().ExpectedDays, StringComparer.OrdinalIgnoreCase);

        List<long> branchIds =
            rows.Select(x => x.BranchId).Distinct().ToList();

        Dictionary<long, string> branches =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .Where(x => branchIds.Contains(x.BranchId))
                .ToDictionaryAsync(x => x.BranchId, x => x.BranchName);

        DateOnly today =
            DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

        // In the name of the company : the transfer to the customer is
        // due once the EMI Agreement of the invoice is Closed
        HashSet<long> emiClosed = await ClosedEmiInvoicesAsync(
            rows.Where(x => x.InCompanyName && x.SalesInvoiceId.HasValue).Select(x => x.SalesInvoiceId!.Value).Distinct().ToList());

        // Registration Completed : the number and date BRTA gave.
        // (RegistrationDelivery_Engine.sql not run yet : the list
        // still loads, without them.)
        Dictionary<long, RegistrationCompletions> completions = new();

        try
        {
            completions =
                (await _context.Set<RegistrationCompletions>().AsNoTracking().ToListAsync())
                .GroupBy(x => x.RegistrationProfileId)
                .ToDictionary(g => g.Key, g => g.First());
        }
        catch (Exception)
        {
            completions = new();
        }

        // CKD documents per chassis : the bike record; a chassis
        // without one uses its opening customer file
        List<string> chassisList =
            rows.Select(x => (x.ChassisNo ?? string.Empty).ToUpper()).Where(x => x.Length > 0).Distinct().ToList();

        Dictionary<string, string> ckdByChassis =
            (await _context.Set<AppCore.Domain.Entities.Procurement.MotorBikePurchase.MotorBikeUnits>().AsNoTracking()
                .Where(x => !x.IsDeleted && chassisList.Contains(x.ChassisNo.ToUpper()))
                .Select(x => new { Chassis = x.ChassisNo.ToUpper(), x.CkdStatus })
                .ToListAsync())
            .GroupBy(x => x.Chassis)
            .ToDictionary(g => g.Key, g => g.Any(x => x.CkdStatus == "Yes") ? "Yes" : "No");

        Dictionary<string, string> ckdByFile =
            (await _context.Set<AppCore.Domain.Entities.RegistrationManagement.CustomerFile.CustomerFiles>().AsNoTracking()
                .Where(x => !x.IsDeleted && chassisList.Contains(x.ChassisNo.ToUpper()))
                .Select(x => new { Chassis = x.ChassisNo.ToUpper(), x.CkdStatus })
                .ToListAsync())
            .GroupBy(x => x.Chassis)
            .ToDictionary(g => g.Key, g => g.Any(x => x.CkdStatus == "Yes") ? "Yes" : "No");
        RegistrationProfilesListDto result =
            new()
            {
                Stages =
                    stages
                        .Select
                        (
                            x =>
                                new RegistrationProfileStageDto
                                {
                                    StageKey = x.StageKey,
                                    StageName = x.StageName,
                                    ExpectedDays = x.ExpectedDays,
                                    ColorCode = x.ColorCode ?? string.Empty
                                }
                        )
                        .ToList()
            };

        foreach (RegistrationProfiles x in rows)
        {
            int days =
                x.StatusDate.HasValue
                    ? Math.Max(0, today.DayNumber - x.StatusDate.Value.DayNumber)
                    : 0;

            int? limit =
                expected.GetValueOrDefault(x.Status);

            bool open =
                x.Status != RegistrationStages.Delivered
                && x.Status != RegistrationStages.Cancelled;

            result.Rows.Add(
                new RegistrationProfileRowDto
                {
                    RegistrationProfileId = x.RegistrationProfileId,
                    PublicId = x.PublicId,
                    ProfileNo = x.ProfileNo,
                    ProfileDate = DateText(x.ProfileDate),
                    BranchId = x.BranchId,
                    BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                    SalesInvoiceNo = x.SalesInvoiceNo,
                    SalesInvoiceDate = DateText(x.SalesInvoiceDate),
                    CustomerFileNo = x.CustomerFileNo,
                    CustomerCode = x.CustomerCode,
                    CustomerName = x.CustomerName,
                    CustomerPhone = x.CustomerPhone,
                    SalesmanName = x.SalesmanName,
                    ModelName = x.ModelName,
                    ChassisNo = x.ChassisNo,
                    CkdStatus =
                        ckdByChassis.GetValueOrDefault(
                            (x.ChassisNo ?? string.Empty).ToUpper(),
                            ckdByFile.GetValueOrDefault((x.ChassisNo ?? string.Empty).ToUpper(), "No")),
                    EngineNo = x.EngineNo,
                    ColorName = x.ColorName,
                    VehiclePower = x.VehiclePower,
                    RegistrationTypeName = x.RegistrationTypeName,
                    RegistrationPlan = x.RegistrationPlan,
                    RegistrationMode = x.RegistrationMode,
                    ValidityYears = x.ValidityYears,
                    Amount = x.Amount,
                    CollectedAmount = hold[x.RegistrationProfileId].Collected,
                    BrtaFees = x.BrtaFees,
                    SubmissionCharges = x.SubmissionCharges,
                    BrtaTips = x.BrtaTips,
                    RegistrationCommission = x.RegistrationCommission,
                    TotalCost = x.BrtaFees + x.SubmissionCharges + x.BrtaTips + x.RegistrationCommission,
                    Surplus = x.Surplus,
                    Status = x.Status,
                    StatusDate = DateText(x.StatusDate),
                    DaysInStatus = days,
                    Overdue = open && limit.HasValue && limit.Value > 0 && days > limit.Value,
                    CancelReason = x.CancelReason,
                    RegistrationNo = completions.TryGetValue(x.RegistrationProfileId, out RegistrationCompletions? done) ? done.RegistrationNo : string.Empty,
                    RegistrationDate = completions.TryGetValue(x.RegistrationProfileId, out RegistrationCompletions? doneOn) ? DateText(doneOn.RegistrationDate) : string.Empty,
                    InCompanyName = x.InCompanyName,
                    TransferDue =
                        x.InCompanyName
                        && !x.CustomerTransferDate.HasValue
                        && x.Status != RegistrationStages.Cancelled
                        && x.SalesInvoiceId.HasValue
                        && emiClosed.Contains(x.SalesInvoiceId.Value),
                    CustomerTransferDate = DateText(x.CustomerTransferDate),
                    CreatedDate = x.CreatedDate.ToString("yyyy-MM-ddTHH:mm:ss")
                });
        }

        return result;
    }


    // Of the MB invoices given : those whose EMI Agreement is Closed
    // (all paid)
    private async Task<HashSet<long>> ClosedEmiInvoicesAsync(List<long> invoiceIds)
    {
        if (invoiceIds.Count == 0)
        {
            return new HashSet<long>();
        }

        return (await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreements>()
                .AsNoTracking()
                .Where(x => x.InvoicePageType == "MB" && invoiceIds.Contains(x.InvoiceId) && x.Status == "Closed")
                .Select(x => x.InvoiceId)
                .ToListAsync())
            .ToHashSet();
    }

    //===========================================================
    // In the name of the company : transferred to the customer
    //===========================================================

    public async Task MarkCustomerTransferAsync(Guid publicId, long userId)
    {
        RegistrationProfiles profile =
            await _context.Set<RegistrationProfiles>()
                .FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The registration profile was not found.");

        if (!profile.InCompanyName)
        {
            throw new InvalidOperationException($"{profile.ProfileNo} is not registered in the name of the company.");
        }

        if (profile.Status == RegistrationStages.Cancelled)
        {
            throw new InvalidOperationException($"{profile.ProfileNo} is cancelled.");
        }

        if (profile.CustomerTransferDate.HasValue)
        {
            throw new InvalidOperationException($"{profile.ProfileNo} was transferred to the customer on {profile.CustomerTransferDate.Value:dd-MMM-yyyy}.");
        }

        if (!profile.SalesInvoiceId.HasValue
            || (await ClosedEmiInvoicesAsync(new List<long> { profile.SalesInvoiceId.Value })).Count == 0)
        {
            throw new InvalidOperationException($"{profile.ProfileNo} : the EMI of {profile.CustomerName} is not fully paid yet (the EMI Agreement is not Closed).");
        }

        DateTime now = DateTime.UtcNow;

        profile.CustomerTransferDate = DateOnly.FromDateTime(now.AddHours(6));
        profile.CustomerTransferBy = userId;
        profile.ModifiedBy = userId;
        profile.ModifiedDate = now;

        _context.ActivityHistories.Add(
            new AppCore.Domain.Common.ActivityHistory
            {
                Module = "Registration Management",
                EntityName = "RegistrationProfile",
                EntityId = profile.RegistrationProfileId,
                ActivityType = "Update",
                ActivityTitle = "Transferred To The Customer",
                ActivityDescription = $"{profile.ProfileNo} : registered in the name of the company, transferred to {profile.CustomerName} after the EMI was paid.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });

        await _context.SaveChangesAsync();
    }

    //===========================================================
    // One profile : from the sale to the delivery
    //===========================================================

    public async Task<RegistrationProfileDetailDto>
        GetDetailAsync
        (
            Guid publicId
        )
    {
        RegistrationProfileRowDto profile =
            (await GetListAsync(0)).Rows.FirstOrDefault(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The registration profile was not found.");

        long id = profile.RegistrationProfileId;

        RegistrationProfileDetailDto result = new() { Profile = profile };

        // Payments (not cancelled), this profile's share
        var payments =
            await (
                from p in _context.Set<RegistrationPayments>().AsNoTracking()
                where !p.IsCancelled
                join l in _context.Set<RegistrationPaymentLines>().AsNoTracking() on p.PaymentId equals l.PaymentId
                where l.RegistrationProfileId == id
                orderby p.PaymentDate, p.PaymentId
                select new { p.PublicId, p.Code, p.PaymentType, p.PaymentDate, l.Amount, p.PaymentModes, p.PaymentVoucherNo })
            .ToListAsync();

        static string TypeText(string type) =>
            type == RegistrationPaymentsRepository.Fees ? "Registration Fees"
            : type == RegistrationPaymentsRepository.Tips ? "BRTA Tips"
            : type == RegistrationPaymentsRepository.Commission ? "Registration Commission"
            : type;

        result.Payments =
            payments
                .Select(x => new RegistrationProfilePaymentDto
                {
                    PublicId = x.PublicId,
                    Code = x.Code,
                    PaymentType = x.PaymentType,
                    PaymentTypeText = TypeText(x.PaymentType),
                    PaymentDate = DateText(x.PaymentDate),
                    Amount = x.Amount,
                    PaymentModes = x.PaymentModes,
                    PaymentVoucherNo = x.PaymentVoucherNo
                })
                .ToList();

        RegistrationCompletions? done =
            await _context.Set<RegistrationCompletions>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.RegistrationProfileId == id);

        if (done != null)
        {
            result.Completion =
                new RegistrationProfileCompletionDto
                {
                    RegistrationNo = done.RegistrationNo,
                    RegistrationDate = DateText(done.RegistrationDate),
                    Remarks = done.Remarks,
                    JournalVoucherNo = done.JournalVoucherId != null ? done.JournalVoucherNo : string.Empty,
                    CommissionAmount = done.CommissionAmount,
                    SurplusAmount = done.SurplusAmount
                };
        }

        RegistrationDeliveries? given =
            await _context.Set<RegistrationDeliveries>().AsNoTracking()
                .Where(x => !x.IsCancelled && x.RegistrationProfileId == id)
                .OrderByDescending(x => x.DeliveryId)
                .FirstOrDefaultAsync();

        if (given != null)
        {
            result.Delivery =
                new RegistrationProfileDeliveryDto
                {
                    PublicId = given.PublicId,
                    Code = given.Code,
                    DeliveryDate = DateText(given.DeliveryDate),
                    ReceivedBy = given.ReceivedBy,
                    ReceivedByName = given.ReceivedByName,
                    ReceivedByPhone = given.ReceivedByPhone,
                    Remarks = given.Remarks
                };
        }

        return result;
    }
}
