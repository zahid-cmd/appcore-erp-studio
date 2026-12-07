//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.MembershipManagement.MembershipAssignment;

using AppCore.Application.Common.Paging;

using AppCore.Infrastructure.Persistence.Paging;

using MembershipEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipStatus;

using MembershipCardEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipCards;

using MembershipPolicyEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipPolicies;

using CustomerEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using MotorBikeEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;

using SalesInvoiceMbEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb;

using SalesInvoiceMbLineEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMbLines;

using ServiceInvoiceEntity =
    AppCore.Domain.Entities.ServiceOperations.ServiceInvoices;

using JobCardEntity =
    AppCore.Domain.Entities.ServiceOperations.JobCards;

using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.CodeMaster;
using AppCore.Domain.Common;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Status Repository
//
// One row = one membership period of one bike (card per bike) for
// an Inbound or Outside customer.
//
// Enroll : the card's ACTIVE policy is copied onto the row (fee,
// validity, discounts, free-service rules), so later policy edits
// do not change memberships already sold.
//   Expiry = Start + Validity months - 1 day.
//   Status = Pending until Membership Fees Collection collects the
//            fee (Active at once when the fee is 0).
//
// Free services (owner 2026-11-30 : no windows) : worked out every
// time by MembershipFreeServices from the used services
// (MembershipServiceUses, written only by a job card claim).
// Service 1 due on the start date; each can be taken from due -
// Early Allowance to due + Grace days, then it lapses; next due =
// day taken (or the lapsed due) + Interval; none after the expiry.
// Nothing is marked by hand here.
//
// Status : Pending / Active / Expired (automatic after the expiry
// date) / Suspended / Cancelled (reason required) / Renewed /
// Upgraded (set by renewal / upgrade, step 3).
//
// Motor bike : Product Settings > Motor Bikes + Chassis No (one open
// membership per chassis) + Engine No. CustomerVehicleId is a
// placeholder for the Customer Vehicles link.
//
// Assignment (owner 2026-11-30) :
//   Inbound : pick a sold chassis (posted Motor Bike sales invoice,
//             not returned / cancelled); customer, phone, bike,
//             chassis, engine and Purchase Date come from it.
//   Outside : customer + bike + chassis + engine + Purchase Date
//             typed.
//   Complimentary cards : Inbound only, fee 0 (Active at once).
//   Last Service Date : the latest posted service invoice of the
//             chassis, else typed on Add. Purchase / Last Service
//             are kept as saved afterwards.
//   Membership No : <card code>-<00001> per card (MC-01-002-00001).
//===============================================================

public partial class MembershipStatusRepository :
    IMembershipStatusRepository
{
    //===========================================================
    // Constants
    //===========================================================

    public const string Pending = "Pending";
    public const string Active = "Active";
    public const string Expired = "Expired";
    public const string Suspended = "Suspended";
    public const string Cancelled = "Cancelled";
    public const string Renewed = "Renewed";
    public const string Upgraded = "Upgraded";

    public static readonly string[] Statuses =
    {
        Pending, Active, Expired, Suspended, Cancelled, Renewed, Upgraded
    };

    // A chassis can have one membership while Pending / Active /
    // Suspended (checked in EnsureChassisFreeAsync)

    private const string Enrollment = "Enrollment";

    public const string InboundType = "Inbound";
    public const string OutsideType = "Outside";

    private const string PostedInvoice = "Posted";
    private const string CancelledDelivery = "Cancelled";

    private const int MaxChassisLength = 50;


    //===========================================================
    // Private Fields
    //===========================================================

    private readonly AppDbContext _context;


    //===========================================================
    // Constructor
    //===========================================================

    public MembershipStatusRepository(
        AppDbContext context)
    {
        _context = context;
    }


    private static DateOnly Today =>
        DateOnly.FromDateTime(DateTime.Now);


    //===========================================================
    // Expire automatically (on every read)
    //===========================================================

    private async Task SyncExpiredAsync()
    {
        DateOnly today = Today;

        List<MembershipEntity> due =
            await _context
                .Set<MembershipEntity>()
                .Where
                (
                    x =>
                        !x.IsDeleted
                        &&
                        (x.Status == Active || x.Status == Suspended)
                        &&
                        x.ExpiryDate < today
                )
                .ToListAsync();

        if (due.Count == 0)
        {
            return;
        }

        foreach (MembershipEntity item in due)
        {
            item.Status = Expired;
            item.StatusReason = "Expired automatically after the expiry date.";
            item.StatusDate = item.ExpiryDate.AddDays(1);
            item.ModifiedDate = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Get All (live memberships, newest first)
    //===========================================================

    public async Task<List<MembershipStatusDto>> GetAllAsync()
    {
        await SyncExpiredAsync();

        List<MembershipEntity> rows =
            await _context
                .Set<MembershipEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.MembershipId)
                .ToListAsync();

        return await ToDtosAsync(rows, false);
    }


    //===========================================================
    // Get By Id (with its free services)
    //===========================================================

    public async Task<MembershipStatusDto?> GetByIdAsync(
        long id)
    {
        await SyncExpiredAsync();

        MembershipEntity? row =
            await _context
                .Set<MembershipEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.MembershipId == id && !x.IsDeleted);

        if (row == null)
        {
            return null;
        }

        return (await ToDtosAsync(new List<MembershipEntity> { row }, true))
            .FirstOrDefault();
    }


    //===========================================================
    // Map to DTOs
    //===========================================================

    private async Task<List<MembershipStatusDto>> ToDtosAsync(
        List<MembershipEntity> rows,
        bool withServices)
    {
        List<long> ids = rows.Select(x => x.MembershipId).ToList();
        List<long> cardIds = rows.Select(x => x.MembershipCardId).Distinct().ToList();
        List<long> policyIds = rows.Select(x => x.MembershipPolicyId).Distinct().ToList();
        List<long> customerIds = rows.Select(x => x.CustomerId).Distinct().ToList();
        List<long> bikeIds = rows.Select(x => x.MotorBikeId).Distinct().ToList();

        Dictionary<long, MembershipCardEntity> cards =
            await _context.Set<MembershipCardEntity>().AsNoTracking()
                .Where(x => cardIds.Contains(x.MembershipCardId))
                .ToDictionaryAsync(x => x.MembershipCardId);

        Dictionary<long, string> policies =
            await _context.Set<MembershipPolicyEntity>().AsNoTracking()
                .Where(x => policyIds.Contains(x.MembershipPolicyId))
                .ToDictionaryAsync(x => x.MembershipPolicyId, x => x.PolicyCode);

        Dictionary<long, CustomerEntity> customers =
            await _context.Set<CustomerEntity>().AsNoTracking()
                .Where(x => customerIds.Contains(x.CustomerId))
                .ToDictionaryAsync(x => x.CustomerId);

        Dictionary<long, MotorBikeEntity> bikes =
            await _context.Set<MotorBikeEntity>().AsNoTracking()
                .Where(x => bikeIds.Contains(x.MotorBikeId))
                .ToDictionaryAsync(x => x.MotorBikeId);

        Dictionary<long, List<MembershipFreeServices.UseInfo>> uses =
            await MembershipFreeServices.UsesAsync(_context, ids);

        DateOnly today = Today;

        List<MembershipStatusDto> result = new List<MembershipStatusDto>();

        foreach (MembershipEntity x in rows)
        {
            MembershipCardEntity? card = cards.GetValueOrDefault(x.MembershipCardId);
            CustomerEntity? customer = customers.GetValueOrDefault(x.CustomerId);
            MotorBikeEntity? bike = bikes.GetValueOrDefault(x.MotorBikeId);

            List<MembershipFreeServices.ServiceRow> services =
                MembershipFreeServices.Build(x, uses.GetValueOrDefault(x.MembershipId), today);

            MembershipFreeServices.ServiceRow? next =
                services.FirstOrDefault(s =>
                    s.State == MembershipFreeServices.InJob
                    || s.State == MembershipFreeServices.Available
                    || s.State == MembershipFreeServices.Upcoming);

            MembershipStatusDto dto = new MembershipStatusDto
            {
                MembershipId = x.MembershipId,

                PublicId =
                    x.PublicId,
                MembershipNo = x.MembershipNo,
                EntryType = x.EntryType,
                PreviousMembershipId = x.PreviousMembershipId,
                MembershipCardId = x.MembershipCardId,
                MembershipPolicyId = x.MembershipPolicyId,
                CustomerId = x.CustomerId,

                CardCode = card?.CardCode ?? string.Empty,
                CardName = card?.CardName ?? string.Empty,
                PolicyCode = policies.GetValueOrDefault(x.MembershipPolicyId) ?? string.Empty,
                CustomerCode = customer?.CustomerCode ?? string.Empty,
                CustomerName = customer?.DisplayName ?? string.Empty,
                MotorBikeName = bike == null ? string.Empty : $"{bike.ProductCode} - {bike.ProductName}",

                UsedCount = services.Count(s => s.State == MembershipFreeServices.Taken || s.State == MembershipFreeServices.InJob),
                MissedCount = services.Count(s => s.State == MembershipFreeServices.Lapsed),
                RemainingCount = services.Count(s => s.State == MembershipFreeServices.Available || s.State == MembershipFreeServices.Upcoming),
                NextServiceNo = next?.ServiceNo ?? 0,
                NextDueDate = next?.DueDate,
                NextFromDate = next?.FromDate,
                NextToDate = next?.ToDate,
                NextState = next?.State ?? string.Empty,
                IsEditable = x.Status == Pending,
                FreeServices =
                    !withServices
                        ? new List<MembershipFreeServiceDto>()
                        : services.Select(s => new MembershipFreeServiceDto
                        {
                            ServiceNo = s.ServiceNo,
                            DueDate = s.DueDate,
                            FromDate = s.FromDate,
                            ToDate = s.ToDate,
                            State = s.State,
                            IsEstimate = s.IsEstimate,
                            UsedDate = s.UsedDate,
                            JobCardNo = s.JobCardNo,
                            InvoiceNo = s.InvoiceNo,
                            IsConverted = s.IsConverted
                        }).ToList(),

                CustomerVehicleId = x.CustomerVehicleId,
                MotorBikeId = x.MotorBikeId,
                ChassisNo = x.ChassisNo,
                EngineNo = x.EngineNo,

                CustomerType = string.IsNullOrWhiteSpace(x.CustomerType) ? (customer?.CustomerType ?? string.Empty) : x.CustomerType,
                IsComplimentary = x.IsComplimentary,
                GivenWithSale = x.GivenWithSale,
                AwaitingDelivery = x.AwaitingDelivery,
                SalesInvoiceId = x.SalesInvoiceId,
                SalesInvoiceLineId = x.SalesInvoiceLineId,
                SalesInvoiceNo = x.SalesInvoiceNo,
                CustomerPhone = string.IsNullOrWhiteSpace(x.CustomerPhone) ? (customer?.Phone1 ?? string.Empty) : x.CustomerPhone,
                PurchaseDate = x.PurchaseDate,
                PurchaseDateSource = x.PurchaseDateSource,
                LastServiceDate = x.LastServiceDate,
                LastServiceSource = x.LastServiceSource,
                CardDesign = card?.CardDesign ?? "Gold",
                CardRank = card?.CardRank ?? 0,

                EnrollmentDate = x.EnrollmentDate,
                StartDate = x.StartDate,
                ExpiryDate = x.ExpiryDate,
                FeeAmount = x.FeeAmount,
                FeeCollected = x.FeeCollected,
                FeeCollectedDate = x.FeeCollectedDate,

                ValidityMonths = x.ValidityMonths,
                SparePartsDiscountPercent = x.SparePartsDiscountPercent,
                LubricantDiscountPercent = x.LubricantDiscountPercent,
                AccessoriesDiscountPercent = x.AccessoriesDiscountPercent,
                ServiceChargeDiscountPercent = x.ServiceChargeDiscountPercent,
                FreeServiceCount = x.FreeServiceCount,
                CarriedServiceCount = x.CarriedServiceCount,
                ServiceInterval = x.ServiceInterval,
                ServiceIntervalUnit = x.ServiceIntervalUnit,
                MissedServiceGraceDays = x.MissedServiceGraceDays,
                EarlyAllowanceDays = x.EarlyAllowanceDays,
                MaxMissedServices = x.MaxMissedServices,

                Status = x.Status,
                StatusReason = x.StatusReason,
                StatusDate = x.StatusDate,
                Remarks = x.Remarks,

                IsDeleted = x.IsDeleted,
                DeletedBy = x.DeletedBy,
                DeletedDate = x.DeletedDate,
                CreatedBy = x.CreatedBy,
                CreatedDate = x.CreatedDate,
                ModifiedBy = x.ModifiedBy,
                ModifiedDate = x.ModifiedDate
            };

            result.Add(dto);
        }

        return result;
    }


    //===========================================================
    // Get Defaults
    //===========================================================

    public async Task<MembershipStatusDefaultsDto> GetDefaultsAsync()
    {
        List<MembershipCardEntity> cards =
            await _context.Set<MembershipCardEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.CardRank)
                .ToListAsync();

        List<long> cardIds = cards.Select(x => x.MembershipCardId).ToList();

        List<MembershipPolicyEntity> policies =
            await _context.Set<MembershipPolicyEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && cardIds.Contains(x.MembershipCardId))
                .ToListAsync();

        MembershipStatusDefaultsDto result = new MembershipStatusDefaultsDto
        {
            // built from the card on save : <card code>-00001
            NextMembershipNo = string.Empty,
            Today = Today.ToString("yyyy-MM-dd"),
            Statuses = Statuses.ToList()
        };

        foreach (MembershipCardEntity card in cards)
        {
            MembershipPolicyEntity? policy =
                policies.FirstOrDefault(x => x.MembershipCardId == card.MembershipCardId);

            if (policy == null)
            {
                continue;
            }

            result.Cards.Add(new MembershipStatusCardOptionDto
            {
                MembershipCardId = card.MembershipCardId,
                CardCode = card.CardCode,
                CardName = card.CardName,
                CardRank = card.CardRank,
                CardDesign = card.CardDesign,
                IsComplimentary = card.IsComplimentary,
                MembershipPolicyId = policy.MembershipPolicyId,
                PolicyCode = policy.PolicyCode,
                ValidityMonths = policy.ValidityMonths,
                EnrollmentFee = policy.EnrollmentFee,
                SparePartsDiscountPercent = policy.SparePartsDiscountPercent,
                LubricantDiscountPercent = policy.LubricantDiscountPercent,
                AccessoriesDiscountPercent = policy.AccessoriesDiscountPercent,
                ServiceChargeDiscountPercent = policy.ServiceChargeDiscountPercent,
                OutsideEnrollmentFee = policy.OutsideEnrollmentFee,
                OutsideSparePartsDiscountPercent = policy.OutsideSparePartsDiscountPercent,
                OutsideLubricantDiscountPercent = policy.OutsideLubricantDiscountPercent,
                OutsideAccessoriesDiscountPercent = policy.OutsideAccessoriesDiscountPercent,
                OutsideServiceChargeDiscountPercent = policy.OutsideServiceChargeDiscountPercent,
                FreeServiceCount = policy.FreeServiceCount,
                ServiceInterval = policy.ServiceInterval,
                ServiceIntervalUnit = policy.ServiceIntervalUnit,
                MissedServiceGraceDays = policy.MissedServiceGraceDays,
                EarlyAllowanceDays = policy.EarlyAllowanceDays,
                MaxMissedServices = policy.MaxMissedServices
            });
        }

        result.Customers =
            await _context.Set<CustomerEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.DisplayName)
                .Select(x => new MembershipStatusCustomerOptionDto
                {
                    CustomerId = x.CustomerId,
                    CustomerCode = x.CustomerCode,
                    DisplayName = x.DisplayName,
                    CustomerType = x.CustomerType,
                    Phone = x.Phone1
                })
                .ToListAsync();

        // Inbound : sold chassis without an open membership
        List<SoldBike> sold =
            await SoldBikesQuery()
                .OrderByDescending(x => x.InvoiceDate)
                .ThenByDescending(x => x.SalesInvoiceLineId)
                .ToListAsync();

        HashSet<string> openChassis =
            (await _context.Set<MembershipEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && (x.Status == Pending || x.Status == Active || x.Status == Suspended))
                .Select(x => x.ChassisNo)
                .ToListAsync())
            .ToHashSet();

        sold = sold.Where(x => !openChassis.Contains(CleanCode(x.ChassisNo))).ToList();

        Dictionary<string, (DateOnly Date, string InvoiceNo)> services =
            await LastServicesAsync(sold.Select(x => x.ChassisNo).ToList());

        result.SoldBikes =
            sold.Select(x =>
            {
                bool has = services.TryGetValue(x.ChassisNo, out var last);

                return new MembershipStatusSoldBikeDto
                {
                    SalesInvoiceLineId = x.SalesInvoiceLineId,
                    SalesInvoiceId = x.SalesInvoiceId,
                    InvoiceNo = x.InvoiceNo,
                    InvoiceDate = x.InvoiceDate,
                    CustomerId = x.CustomerId,
                    CustomerCode = x.CustomerCode,
                    CustomerName = x.CustomerName,
                    CustomerPhone = x.CustomerPhone,
                    MotorBikeId = x.MotorBikeId,
                    ProductCode = x.ProductCode,
                    ProductName = x.ProductName,
                    ChassisNo = x.ChassisNo,
                    EngineNo = x.EngineNo,
                    LastServiceDate = has ? last.Date : null,
                    LastServiceInvoiceNo = has ? last.InvoiceNo : string.Empty
                };
            })
            .ToList();

        result.MotorBikes =
            await _context.Set<MotorBikeEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderBy(x => x.ProductCode)
                .Select(x => new MembershipStatusMotorBikeOptionDto
                {
                    MotorBikeId = x.MotorBikeId,
                    ProductCode = x.ProductCode,
                    ProductName = x.ProductName
                })
                .ToListAsync();

        return result;
    }


    //===========================================================
    // Next Membership No (highest, deleted included, + 1)
    //===========================================================

    // <card code>-<00001> : counted per card, deleted rows included,
    // never reused (owner 2026-11-30)
    private async Task<string> NextMembershipNoAsync(
        MembershipCardEntity card)
    {
        string prefix = $"{card.CardCode}-";

        List<string> codes =
            await _context.Set<MembershipEntity>().AsNoTracking()
                .Where(x => x.MembershipNo.StartsWith(prefix))
                .Select(x => x.MembershipNo)
                .ToListAsync();

        int highest =
            codes
                .Select(c => int.TryParse(c.Substring(prefix.Length), out int n) ? n : 0)
                .DefaultIfEmpty(0)
                .Max();

        return $"{prefix}{highest + 1:00000}";
    }


    //===========================================================
    // Last service of chassis : the latest posted service invoice
    //===========================================================

    private async Task<Dictionary<string, (DateOnly Date, string InvoiceNo)>> LastServicesAsync(
        List<string> chassisNos)
    {
        List<string> wanted =
            chassisNos.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToList();

        if (wanted.Count == 0)
        {
            return new Dictionary<string, (DateOnly, string)>();
        }

        var rows =
            await (
                from invoice in _context.Set<ServiceInvoiceEntity>().AsNoTracking()
                join card in _context.Set<JobCardEntity>().AsNoTracking()
                    on invoice.JobCardId equals card.JobCardId
                where invoice.Status == PostedInvoice
                      && wanted.Contains(card.ChassisNo)
                select new { card.ChassisNo, invoice.InvoiceDate, invoice.InvoiceNo, invoice.ServiceInvoiceId }
            ).ToListAsync();

        return rows
            .GroupBy(x => x.ChassisNo)
            .ToDictionary(
                g => g.Key,
                g =>
                {
                    var last = g.OrderByDescending(x => x.InvoiceDate).ThenByDescending(x => x.ServiceInvoiceId).First();
                    return (last.InvoiceDate, last.InvoiceNo);
                });
    }


    public async Task<MembershipStatusLastServiceDto> GetLastServiceAsync(
        string chassisNo)
    {
        string chassis = CleanCode(chassisNo);

        Dictionary<string, (DateOnly Date, string InvoiceNo)> found =
            await LastServicesAsync(new List<string> { chassis });

        return found.TryGetValue(chassis, out var last)
            ? new MembershipStatusLastServiceDto { LastServiceDate = last.Date, InvoiceNo = last.InvoiceNo }
            : new MembershipStatusLastServiceDto();
    }


    //===========================================================
    // Sold bikes (Inbound) : one per chassis line
    //===========================================================

    private IQueryable<SoldBike> SoldBikesQuery() =>
        from header in _context.Set<SalesInvoiceMbEntity>().AsNoTracking()
        join line in _context.Set<SalesInvoiceMbLineEntity>().AsNoTracking()
            on header.SalesInvoiceId equals line.SalesInvoiceId
        where !header.IsDeleted
              && header.Status == PostedInvoice
              && line.Quantity > line.ReturnedQuantity
              && line.DeliveryStatus != CancelledDelivery
              && line.ChassisNo != ""
        select new SoldBike
        {
            SalesInvoiceLineId = line.SalesInvoiceLineId,
            SalesInvoiceId = header.SalesInvoiceId,
            InvoiceNo = header.InvoiceNo,
            InvoiceDate = header.InvoiceDate,
            CustomerId = header.CustomerId,
            CustomerCode = header.CustomerCode,
            CustomerName = header.CustomerName,
            CustomerPhone = header.CustomerPhone,
            MotorBikeId = line.ProductId,
            ProductCode = line.ProductCode,
            ProductName = line.ProductName,
            ChassisNo = line.ChassisNo,
            EngineNo = line.EngineNo
        };


    private sealed class SoldBike
    {
        public long SalesInvoiceLineId { get; set; }
        public long SalesInvoiceId { get; set; }
        public string InvoiceNo { get; set; } = string.Empty;
        public DateOnly InvoiceDate { get; set; }
        public long CustomerId { get; set; }
        public string CustomerCode { get; set; } = string.Empty;
        public string CustomerName { get; set; } = string.Empty;
        public string CustomerPhone { get; set; } = string.Empty;
        public long MotorBikeId { get; set; }
        public string ProductCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public string ChassisNo { get; set; } = string.Empty;
        public string EngineNo { get; set; } = string.Empty;
    }


    //===========================================================
    // Validation helpers
    //===========================================================

    private static string CleanCode(
        string? value)
    {
        return string.Join(
                " ",
                (value ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries))
            .ToUpperInvariant();
    }


    private sealed class EnrollContext
    {
        public MembershipCardEntity Card { get; set; } = null!;
        public MembershipPolicyEntity Policy { get; set; } = null!;
        public CustomerEntity Customer { get; set; } = null!;
        public MotorBikeEntity MotorBike { get; set; } = null!;
        public string ChassisNo { get; set; } = string.Empty;
        public string EngineNo { get; set; } = string.Empty;

        // Assignment (2026-11-30)
        public string CustomerType { get; set; } = InboundType;
        public long? SalesInvoiceId { get; set; }
        public long? SalesInvoiceLineId { get; set; }
        public string SalesInvoiceNo { get; set; } = string.Empty;
        public string CustomerPhone { get; set; } = string.Empty;
        public DateOnly? PurchaseDate { get; set; }
        public string PurchaseDateSource { get; set; } = string.Empty;
        public DateOnly? LastServiceDate { get; set; }
        public string LastServiceSource { get; set; } = string.Empty;
    }


    private async Task<EnrollContext> ValidateEnrollAsync(
        CreateMembershipStatusDto dto,
        long excludeId)
    {
        MembershipCardEntity card =
            await _context.Set<MembershipCardEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.MembershipCardId == dto.MembershipCardId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Membership Card is required.");

        if (!card.IsActive)
        {
            throw new InvalidOperationException($"Membership Card '{card.CardName}' is inactive.");
        }

        MembershipPolicyEntity policy =
            await _context.Set<MembershipPolicyEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.MembershipCardId == card.MembershipCardId && !x.IsDeleted)
            ?? throw new InvalidOperationException($"Membership Card '{card.CardName}' has no policy (Membership Setup > Membership Policies).");

        if (!policy.IsActive)
        {
            throw new InvalidOperationException($"The policy {policy.PolicyCode} of '{card.CardName}' is inactive.");
        }

        bool outside =
            string.Equals((dto.CustomerType ?? string.Empty).Trim(), OutsideType, StringComparison.OrdinalIgnoreCase);

        if (outside && card.IsComplimentary)
        {
            throw new InvalidOperationException(
                $"'{card.CardName}' is a Complimentary card : it is given with a bike sold by us (Inbound) only.");
        }

        EnrollContext ctx = new EnrollContext
        {
            Card = card,
            Policy = policy,
            CustomerType = outside ? OutsideType : InboundType
        };

        DateOnly today = Today;

        if (!outside)
        {
            //===================================================
            // Inbound : everything from the sold chassis line
            //===================================================

            long lineId = dto.SalesInvoiceLineId ?? 0;

            SoldBike sold =
                await SoldBikesQuery()
                    .FirstOrDefaultAsync(x => x.SalesInvoiceLineId == lineId)
                ?? throw new InvalidOperationException(
                    "Choose the sold bike (chassis) : a posted Motor Bike sales invoice, not returned or cancelled.");

            ctx.Customer =
                await _context.Set<CustomerEntity>().AsNoTracking()
                    .FirstOrDefaultAsync(x => x.CustomerId == sold.CustomerId && !x.IsDeleted)
                ?? throw new InvalidOperationException($"The customer of {sold.InvoiceNo} was not found.");

            ctx.MotorBike =
                await _context.Set<MotorBikeEntity>().AsNoTracking()
                    .FirstOrDefaultAsync(x => x.MotorBikeId == sold.MotorBikeId)
                ?? throw new InvalidOperationException($"The bike of {sold.InvoiceNo} ({sold.ProductName}) was not found in Motor Bikes.");

            ctx.ChassisNo = CleanCode(sold.ChassisNo);
            ctx.EngineNo = CleanCode(sold.EngineNo);
            ctx.SalesInvoiceId = sold.SalesInvoiceId;
            ctx.SalesInvoiceLineId = sold.SalesInvoiceLineId;
            ctx.SalesInvoiceNo = sold.InvoiceNo;
            ctx.CustomerPhone = sold.CustomerPhone ?? string.Empty;
            ctx.PurchaseDate = sold.InvoiceDate;
            ctx.PurchaseDateSource = sold.InvoiceNo;
        }
        else
        {
            //===================================================
            // Outside : typed
            //===================================================

            ctx.Customer =
                await _context.Set<CustomerEntity>().AsNoTracking()
                    .FirstOrDefaultAsync(x => x.CustomerId == dto.CustomerId && !x.IsDeleted)
                ?? throw new InvalidOperationException("Customer is required.");

            if (!ctx.Customer.IsActive)
            {
                throw new InvalidOperationException($"Customer '{ctx.Customer.DisplayName}' is inactive.");
            }

            ctx.MotorBike =
                await _context.Set<MotorBikeEntity>().AsNoTracking()
                    .FirstOrDefaultAsync(x => x.MotorBikeId == dto.MotorBikeId && !x.IsDeleted)
                ?? throw new InvalidOperationException("Motor Bike is required.");

            ctx.ChassisNo = CleanCode(dto.ChassisNo);
            ctx.EngineNo = CleanCode(dto.EngineNo);
            ctx.CustomerPhone = ctx.Customer.Phone1 ?? string.Empty;

            if (dto.PurchaseDate != null)
            {
                if (dto.PurchaseDate > today)
                {
                    throw new InvalidOperationException("Purchase Date cannot be in the future.");
                }

                ctx.PurchaseDate = dto.PurchaseDate;
                ctx.PurchaseDateSource = EnteredSource;
            }
        }

        if (string.IsNullOrWhiteSpace(ctx.ChassisNo))
        {
            throw new InvalidOperationException("Chassis No is required.");
        }

        if (ctx.ChassisNo.Length > MaxChassisLength || ctx.EngineNo.Length > MaxChassisLength)
        {
            throw new InvalidOperationException($"Chassis No / Engine No cannot be longer than {MaxChassisLength} characters.");
        }

        //=======================================================
        // Last service : the service record, else typed
        //=======================================================

        Dictionary<string, (DateOnly Date, string InvoiceNo)> services =
            await LastServicesAsync(new List<string> { ctx.ChassisNo });

        if (services.TryGetValue(ctx.ChassisNo, out var service))
        {
            ctx.LastServiceDate = service.Date;
            ctx.LastServiceSource = service.InvoiceNo;
        }
        else if (dto.LastServiceDate != null)
        {
            if (dto.LastServiceDate > today)
            {
                throw new InvalidOperationException("Last Service Date cannot be in the future.");
            }

            if (ctx.PurchaseDate != null && dto.LastServiceDate < ctx.PurchaseDate)
            {
                throw new InvalidOperationException("Last Service Date cannot be before the Purchase Date.");
            }

            ctx.LastServiceDate = dto.LastServiceDate;
            ctx.LastServiceSource = EnteredSource;
        }

        await EnsureChassisFreeAsync(ctx.ChassisNo, excludeId);

        return ctx;
    }


    private const string EnteredSource = "Entered";


    // The assignment fields of the context onto the row. On Add
    // everything; later (still Pending) the typed Purchase / Last
    // Service stay as saved (records still refresh them).
    private static void ApplyAssignment(
        MembershipEntity m,
        EnrollContext ctx,
        bool isAdd)
    {
        m.CustomerType = ctx.CustomerType;
        m.IsComplimentary = ctx.Card.IsComplimentary;
        m.SalesInvoiceId = ctx.SalesInvoiceId;
        m.SalesInvoiceLineId = ctx.SalesInvoiceLineId;
        m.SalesInvoiceNo = ctx.SalesInvoiceNo;
        m.CustomerPhone = ctx.CustomerPhone;

        if (isAdd || ctx.PurchaseDateSource != EnteredSource)
        {
            m.PurchaseDate = ctx.PurchaseDate;
            m.PurchaseDateSource = ctx.PurchaseDateSource;
        }

        if (isAdd || (ctx.LastServiceDate != null && ctx.LastServiceSource != EnteredSource))
        {
            m.LastServiceDate = ctx.LastServiceDate;
            m.LastServiceSource = ctx.LastServiceSource;
        }
    }


    private async Task EnsureChassisFreeAsync(
        string chassis,
        long excludeId)
    {
        MembershipEntity? open =
            await _context.Set<MembershipEntity>().AsNoTracking()
                .FirstOrDefaultAsync
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.MembershipId != excludeId
                        &&
                        x.ChassisNo == chassis
                        &&
                        (x.Status == Pending || x.Status == Active || x.Status == Suspended)
                );

        if (open != null)
        {
            throw new InvalidOperationException(
                $"Chassis No {chassis} already has the membership {open.MembershipNo} ({open.Status}).");
        }
    }


    //===========================================================
    // Copy the policy and build the period
    //===========================================================

    // Inbound / Outside (owner 2026-11-30) : the customer's type on
    // the day decides which column of the policy applies

    private static void ApplyPolicy(
        MembershipEntity m,
        MembershipPolicyEntity policy,
        DateOnly startDate,
        bool outside)
    {
        m.MembershipPolicyId = policy.MembershipPolicyId;
        m.ValidityMonths = policy.ValidityMonths;
        m.FeeAmount = outside ? policy.OutsideEnrollmentFee : policy.EnrollmentFee;
        m.SparePartsDiscountPercent = outside ? policy.OutsideSparePartsDiscountPercent : policy.SparePartsDiscountPercent;
        m.LubricantDiscountPercent = outside ? policy.OutsideLubricantDiscountPercent : policy.LubricantDiscountPercent;
        m.AccessoriesDiscountPercent = outside ? policy.OutsideAccessoriesDiscountPercent : policy.AccessoriesDiscountPercent;
        m.ServiceChargeDiscountPercent = outside ? policy.OutsideServiceChargeDiscountPercent : policy.ServiceChargeDiscountPercent;
        m.FreeServiceCount = policy.FreeServiceCount;
        m.CarriedServiceCount = 0;
        m.ServiceInterval = policy.ServiceInterval;
        m.ServiceIntervalUnit = policy.ServiceIntervalUnit;
        m.MissedServiceGraceDays = policy.MissedServiceGraceDays;
        m.EarlyAllowanceDays = policy.EarlyAllowanceDays;
        m.MaxMissedServices = 0;
        m.StartDate = startDate;
        m.ExpiryDate = startDate.AddMonths(policy.ValidityMonths).AddDays(-1);
    }


    private static void ValidateDates(
        DateOnly enrollmentDate,
        DateOnly startDate)
    {
        if (enrollmentDate == default || startDate == default)
        {
            throw new InvalidOperationException("Enrollment Date and Start Date are required.");
        }

        if (startDate < enrollmentDate)
        {
            throw new InvalidOperationException("Start Date cannot be before the Enrollment Date.");
        }
    }


    //===========================================================
    // Create (Enroll)
    //===========================================================

    public async Task<long> CreateAsync(
        CreateMembershipStatusDto dto,
        long userId)
    {
        ValidateDates(dto.EnrollmentDate, dto.StartDate);

        EnrollContext ctx = await ValidateEnrollAsync(dto, 0);

        MembershipEntity m = new MembershipEntity
        {
            MembershipNo = await NextMembershipNoAsync(ctx.Card),
            EntryType = Enrollment,
            MembershipCardId = ctx.Card.MembershipCardId,
            CustomerId = ctx.Customer.CustomerId,
            MotorBikeId = ctx.MotorBike.MotorBikeId,
            ChassisNo = ctx.ChassisNo,
            EngineNo = ctx.EngineNo,
            EnrollmentDate = dto.EnrollmentDate,
            Remarks = dto.Remarks?.Trim() ?? string.Empty,
            StatusReason = string.Empty,
            IsDeleted = false,
            CreatedBy = userId,
            CreatedDate = DateTime.UtcNow
        };

        ApplyPolicy(m, ctx.Policy, dto.StartDate, ctx.CustomerType == OutsideType);

        ApplyAssignment(m, ctx, true);

        // Complimentary : no fee
        if (ctx.Card.IsComplimentary)
        {
            m.FeeAmount = 0;
        }

        // A free card is active at once; otherwise the fee is collected first
        m.Status = m.FeeAmount > 0 ? Pending : Active;
        m.FeeCollected = m.FeeAmount <= 0;
        m.StatusDate = m.FeeAmount > 0 ? null : dto.EnrollmentDate;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        _context.Set<MembershipEntity>().Add(m);

        await _context.SaveChangesAsync();

        AddHistory(m, "Create", "Enrolled", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return m.MembershipId;
    }


    //===========================================================
    // Update
    //
    // Pending : card, customer, bike, chassis, engine, dates (the
    // policy is copied again). Otherwise only Status and
    // Remarks. Status changes by hand :
    //   Pending   -> Cancelled
    //   Active    -> Suspended / Cancelled
    //   Suspended -> Active / Cancelled
    // Pending -> Active happens in Fees Collection; Expired is set
    // automatically; Renewed / Upgraded by renewal / upgrade.
    //===========================================================

    public async Task UpdateAsync(
        UpdateMembershipStatusDto dto,
        long userId)
    {
        MembershipEntity m =
            await _context.Set<MembershipEntity>()
                .FirstOrDefaultAsync(x => x.MembershipId == dto.MembershipId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("Membership not found.");

        string newStatus =
            Statuses.FirstOrDefault(x => string.Equals(x, dto.Status?.Trim(), StringComparison.OrdinalIgnoreCase))
            ?? m.Status;

        string reason = dto.StatusReason?.Trim() ?? string.Empty;

        if (newStatus != m.Status)
        {
            bool allowed =
                (m.Status == Pending && newStatus == Cancelled)
                ||
                (m.Status == Active && (newStatus == Suspended || newStatus == Cancelled))
                ||
                (m.Status == Suspended && (newStatus == Active || newStatus == Cancelled));

            if (!allowed)
            {
                throw new InvalidOperationException(
                    m.Status == Pending && newStatus == Active
                        ? "A Pending membership becomes Active when its fee is collected (Membership Fees Collection)."
                        : $"Status cannot change from {m.Status} to {newStatus}.");
            }

            if ((newStatus == Suspended || newStatus == Cancelled) && string.IsNullOrWhiteSpace(reason))
            {
                throw new InvalidOperationException($"A reason is required to set the membership {newStatus}.");
            }

            if (newStatus == Active && m.ExpiryDate < Today)
            {
                throw new InvalidOperationException("The membership has passed its expiry date. Renew it instead.");
            }
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // (given with a sale, waiting for the delivery : its card,
        // bike and dates belong to the sale; only Remarks change)
        if (m.Status == Pending && newStatus == Pending && !m.AwaitingDelivery)
        {
            ValidateDates(dto.EnrollmentDate, dto.StartDate);

            EnrollContext ctx =
                await ValidateEnrollAsync(
                    new CreateMembershipStatusDto
                    {
                        MembershipCardId = dto.MembershipCardId,
                        CustomerId = dto.CustomerId,
                        MotorBikeId = dto.MotorBikeId,
                        ChassisNo = dto.ChassisNo,
                        EngineNo = dto.EngineNo,
                        EnrollmentDate = dto.EnrollmentDate,
                        StartDate = dto.StartDate,
                        Remarks = dto.Remarks,
                        CustomerType = dto.CustomerType,
                        SalesInvoiceLineId = dto.SalesInvoiceLineId
                    },
                    m.MembershipId);

            // another card : its own number
            if (ctx.Card.MembershipCardId != m.MembershipCardId)
            {
                m.MembershipNo = await NextMembershipNoAsync(ctx.Card);
            }

            m.MembershipCardId = ctx.Card.MembershipCardId;
            m.CustomerId = ctx.Customer.CustomerId;
            m.MotorBikeId = ctx.MotorBike.MotorBikeId;
            m.ChassisNo = ctx.ChassisNo;
            m.EngineNo = ctx.EngineNo;
            m.EnrollmentDate = dto.EnrollmentDate;

            // Still Pending : the card's current policy applies
            ApplyPolicy(m, ctx.Policy, dto.StartDate, ctx.CustomerType == OutsideType);

            ApplyAssignment(m, ctx, false);

            if (ctx.Card.IsComplimentary)
            {
                m.FeeAmount = 0;
            }

            if (m.FeeAmount <= 0)
            {
                m.Status = Active;
                m.FeeCollected = true;
                m.StatusDate = Today;
                m.StatusReason = string.Empty;
            }
        }
        else if (newStatus != m.Status)
        {
            m.Status = newStatus;
            m.StatusReason = reason;
            m.StatusDate = Today;

            if (newStatus == Cancelled)
            {
                m.AwaitingDelivery = false;
            }
        }

        m.Remarks = dto.Remarks?.Trim() ?? string.Empty;
        m.ModifiedBy = userId;
        m.ModifiedDate = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        AddHistory(m, "Update", "Updated", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    //===========================================================
    // Delete (soft) : only while Pending (no fee collected)
    //===========================================================

    public async Task DeleteAsync(
        long id,
        long userId)
    {
        MembershipEntity m =
            await _context.Set<MembershipEntity>()
                .FirstOrDefaultAsync(x => x.MembershipId == id && !x.IsDeleted)
            ?? throw new KeyNotFoundException("Membership not found.");

        // Given with a sale : it belongs to that invoice. Cancel or
        // return the sale (or cancel the membership), never delete
        if (m.GivenWithSale)
        {
            throw new InvalidOperationException(
                $"Membership {m.MembershipNo} was given with the sale {m.SalesInvoiceNo}. It cannot be deleted; cancel it instead.");
        }

        if (m.Status != Pending || m.FeeCollected)
        {
            throw new InvalidOperationException(
                $"Membership {m.MembershipNo} is {m.Status}. Only a Pending membership can be deleted; cancel it instead.");
        }

        m.IsDeleted = true;
        m.DeletedBy = userId;
        m.DeletedDate = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        AddHistory(m, "Delete", "Deleted", userId);

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Restore (most recently deleted)
    //===========================================================

    public async Task<bool> RestoreAsync(
        long userId)
    {
        MembershipEntity? m =
            await _context.Set<MembershipEntity>()
                .Where(x => x.IsDeleted)
                .OrderByDescending(x => x.DeletedDate)
                .FirstOrDefaultAsync();

        if (m == null)
        {
            return false;
        }

        try
        {
            await EnsureChassisFreeAsync(m.ChassisNo, m.MembershipId);
        }
        catch (InvalidOperationException ex)
        {
            throw new InvalidOperationException(
                $"Membership {m.MembershipNo} cannot be restored. {ex.Message}");
        }

        m.IsDeleted = false;
        m.DeletedBy = null;
        m.DeletedDate = null;
        m.ModifiedBy = userId;
        m.ModifiedDate = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        AddHistory(m, "Restore", "Restored", userId);

        await _context.SaveChangesAsync();

        return true;
    }


    //===========================================================
    // Activity History
    //===========================================================

    private void AddHistory(
        MembershipEntity m,
        string activityType,
        string verb,
        long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = "Membership Management",
                EntityName = "Membership Status",
                EntityId = m.MembershipId,
                ActivityType = activityType,
                ActivityTitle = $"Membership {verb}",
                ActivityDescription = $"Membership {m.MembershipNo} ({m.ChassisNo}) {verb.ToLower()}.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }


    //===========================================================
    // Exists
    //===========================================================

    public async Task<bool> ExistsAsync(
        long id)
    {
        return await _context.Set<MembershipEntity>()
            .AnyAsync(x => x.MembershipId == id && !x.IsDeleted);
    }


    //===========================================================
    // Public Id -> internal id (live rows only)
    //===========================================================

    public async Task<long?>
        GetIdByPublicIdAsync
        (
            Guid publicId
        )
    {
        if
        (
            publicId == Guid.Empty
        )
        {
            return null;
        }

        return await _context
            .Set<global::AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipStatus>()
            .AsNoTracking()
            .Where(x => !x.IsDeleted && x.PublicId == publicId)
            .Select(x => (long?)x.MembershipId)
            .FirstOrDefaultAsync();
    }


    //===========================================================
    // Get Paged (list page : tab, card, search, sort and page on
    // the server). Search also matches the card, the customer
    // and the bike.
    // Counts : All / <status> (card + search applied).
    //===========================================================

    private static SortMap<MembershipEntity> PagedSorts()
    {
        return new SortMap<MembershipEntity>("MembershipNo")
            .Add("MembershipNo", x => x.MembershipNo)
            .Add("ChassisNo", x => x.ChassisNo)
            .Add("StartDisplay", x => x.StartDate)
            .Add("ExpiryDisplay", x => x.ExpiryDate)
            .Add("FeeDisplay", x => x.FeeAmount)
            .Add("Status", x => x.Status)
            .Tie(x => x.MembershipId);
    }


    public async Task<PagedResult<MembershipStatusDto>> GetPagedAsync(
        MembershipStatusPageRequest request)
    {
        await SyncExpiredAsync();

        IQueryable<MembershipEntity> query =
            _context
                .Set<MembershipEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted);

        foreach
        (
            string word in request.SafeSearch.Split(' ', StringSplitOptions.RemoveEmptyEntries)
        )
        {
            string like =
                PagingQuery.LikePattern(word);

            query =
                query.Where
                (
                    x =>
                        EF.Functions.ILike(x.MembershipNo ?? string.Empty, like) ||
                        EF.Functions.ILike(x.ChassisNo ?? string.Empty, like) ||
                        EF.Functions.ILike(x.EngineNo ?? string.Empty, like) ||
                        EF.Functions.ILike(x.Status ?? string.Empty, like) ||
                        EF.Functions.ILike(x.Remarks ?? string.Empty, like) ||
                        _context.Set<MembershipCardEntity>().Any
                        (
                            c =>
                                c.MembershipCardId == x.MembershipCardId &&
                                (
                                    EF.Functions.ILike(c.CardCode ?? string.Empty, like) ||
                                    EF.Functions.ILike(c.CardName ?? string.Empty, like)
                                )
                        ) ||
                        _context.Set<CustomerEntity>().Any
                        (
                            c =>
                                c.CustomerId == x.CustomerId &&
                                (
                                    EF.Functions.ILike(c.CustomerCode ?? string.Empty, like) ||
                                    EF.Functions.ILike(c.DisplayName ?? string.Empty, like)
                                )
                        ) ||
                        _context.Set<MotorBikeEntity>().Any
                        (
                            b =>
                                b.MotorBikeId == x.MotorBikeId &&
                                (
                                    EF.Functions.ILike(b.ProductCode ?? string.Empty, like) ||
                                    EF.Functions.ILike(b.ProductName ?? string.Empty, like)
                                )
                        )
                );
        }

        if (request.CardId.HasValue && request.CardId.Value > 0)
        {
            long cardId = request.CardId.Value;

            query = query.Where(x => x.MembershipCardId == cardId);
        }

        // Tab counts (card and search applied)
        var statusCounts =
            await query
                .GroupBy(x => x.Status)
                .Select(g => new { Status = g.Key, Count = g.Count() })
                .ToListAsync();

        string tab =
            (request.Tab ?? string.Empty).Trim();

        if (tab != string.Empty && !string.Equals(tab, "all", StringComparison.OrdinalIgnoreCase))
        {
            string status = tab.ToLower();

            query = query.Where(x => x.Status.ToLower() == status);
        }

        int total =
            await query.CountAsync();

        PagingQuery.FitPage(
            request,
            total);

        IQueryable<MembershipEntity> ordered =
            string.IsNullOrWhiteSpace(request.Sort)
                ? query.OrderByDescending(x => x.MembershipId)
                : PagedSorts().Apply(query, request);

        List<MembershipEntity> rows =
            await ordered
                .Page(request)
                .ToListAsync();

        Dictionary<string, int> counts =
            new()
            {
                ["All"] = statusCounts.Sum(x => x.Count)
            };

        foreach (var row in statusCounts)
        {
            counts[row.Status ?? string.Empty] = row.Count;
        }

        return new PagedResult<MembershipStatusDto>
        {
            Items = await ToDtosAsync(rows, false),
            TotalCount = total,
            Page = request.SafePage,
            PageSize = request.SafePageSize,
            Counts = counts
        };
    }
}
