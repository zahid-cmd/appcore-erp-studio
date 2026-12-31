//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ServiceOperations;
using AppCore.Application.WarrantyManagement.SalesWarranty;
using AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Domain.Entities.Procurement.MotorBikePurchase;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.WarrantyManagement.SalesWarranty;
using AppCore.Domain.Entities.WarrantyManagement.WarrantyControl;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;
using AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty;


//===============================================================
// Sales Warranty Claims (hand-written page, owner 2026-12-30;
// NEVER run Code Sync).
//
// Owner rules (2026-12-30) :
//   - simple : the customer, the bike, the part or parts under
//     warranty. No preset parts or services.
//   - the warranty is counted from the SALE DATE, for a bike we sold
//     and for a bike bought from another showroom alike
//   - no claim without a sale date; a sale date outside the warranty
//     coverage : the claim is refused
//   - a bike served on an estimated purchase date (counted back from
//     its last service) can still claim, but the real sale date is
//     given here and written to the bike
//   - Pending until the manufacturer answers, then Approved (or
//     Rejected). Nothing is posted and no stock moves here : the
//     warranty job and the parts issue follow an Approved claim.
//===============================================================

public class SalesWarrantyClaimsRepository
    : ISalesWarrantyClaimsRepository
{
    private const string Entity = "SalesWarrantyClaims";

    private const string Pending = "Pending";

    private const string Approved = "Approved";

    private const string Rejected = "Rejected";

    private const string Cancelled = "Cancelled";

    // Owner 2026-12-30 : Pending -> Emailed -> Approved / Rejected ->
    // Processing (Settle : the claim goes to the warranty job) ->
    // Settled (the warranty job closed)
    private const string Emailed = "Emailed";

    private const string Processing = "Processing";

    private static readonly string[] PartActions = { "Replace", "Repair", "Repaint" };

    private static string PartAction(string? action)
    {
        string text = (action ?? string.Empty).Trim();

        if (text.Length == 0)
        {
            return PartActions[0];
        }

        return PartActions.FirstOrDefault(x => string.Equals(x, text, StringComparison.OrdinalIgnoreCase))
               ?? throw new InvalidOperationException("The action of a part is Replace, Repair or Repaint.");
    }

    private const string OutsideSource = "Outside";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numberService;

    private readonly IJobCardsRepository _cards;

    public SalesWarrantyClaimsRepository(AppDbContext context, IVoucherNumberService numberService, IJobCardsRepository cards)
    {
        _context = context;
        _numberService = numberService;
        _cards = cards;
    }

    private DbSet<SalesWarrantyClaims> Claims => _context.Set<SalesWarrantyClaims>();

    private DbSet<SalesWarrantyClaimParts> Parts => _context.Set<SalesWarrantyClaimParts>();

    private DbSet<SalesWarrantyClaimImages> Images => _context.Set<SalesWarrantyClaimImages>();

    // Pictures of the defective parts : 12 boxes a claim, each
    // shrunk on the screen (1.5 MB is far above a shrunk picture)
    private const int ImageSlots = 12;

    private const int ImageMaxBytes = 1_500_000;

    private static readonly string[] ImageTypes = { "image/jpeg", "image/png", "image/webp" };

    //-----------------------------------------------------------
    // Reading
    //-----------------------------------------------------------

    private static SalesWarrantyClaimDto Head(SalesWarrantyClaims x, Dictionary<long, string> branches) =>
        new SalesWarrantyClaimDto
        {
            Id = x.SalesWarrantyClaimId,
            PublicId = x.PublicId,
            Kind = x.Kind,
            MotorBikeUnitId = x.MotorBikeUnitId,
            SalesInvoiceNo = x.SalesInvoiceNo,
            ClaimNo = x.ClaimNo,
            ClaimDate = HrCalendar.Day(x.ClaimDate),
            BranchId = x.BranchId,
            BranchName = branches.TryGetValue(x.BranchId, out string? name) ? name : string.Empty,
            CustomerId = x.CustomerId,
            CustomerName = x.CustomerName,
            CustomerPhone = x.CustomerPhone,
            ServiceVehicleId = x.ServiceVehicleId,
            ChassisNo = x.ChassisNo,
            EngineNo = x.EngineNo,
            RegistrationNo = x.RegistrationNo,
            BrandManagementId = x.BrandManagementId,
            BrandName = x.BrandName,
            ModelName = x.ModelName,
            OurSale = x.OurSale,
            SaleDate = HrCalendar.Day(x.SaleDate),
            PolicyName = x.PolicyName,
            WarrantyUntil = HrCalendar.Day(x.WarrantyUntil),
            KmLimit = x.KmLimit,
            OdometerKm = x.OdometerKm,
            Problem = x.Problem,
            Status = x.Status,
            ManufacturerRef = x.ManufacturerRef,
            DecisionDate = x.DecisionDate == null ? string.Empty : HrCalendar.Day(x.DecisionDate.Value),
            DecisionNote = x.DecisionNote,
            EmailDate = x.EmailDate == null ? string.Empty : HrCalendar.Day(x.EmailDate.Value),
            EmailNote = x.EmailNote,
            ProcessDate = x.ProcessDate == null ? string.Empty : HrCalendar.Day(x.ProcessDate.Value),
            ProcessNote = x.ProcessNote,
            SettledDate = x.SettledDate == null ? string.Empty : HrCalendar.Day(x.SettledDate.Value),
            Remarks = x.Remarks
        };

    private static SalesWarrantyClaimPartDto PartDto(SalesWarrantyClaimParts x) =>
        new SalesWarrantyClaimPartDto
        {
            SparePartId = x.SparePartId,
            PartCode = x.PartCode,
            PartNumber = x.PartNumber,
            PartName = x.PartName,
            Unit = x.Unit,
            Quantity = x.Quantity,
            FaultNote = x.FaultNote,
            Action = x.Action
        };

    public async Task<List<SalesWarrantyClaimDto>> GetAllAsync(string kind = WarrantyClaimKinds.Service)
    {
        Dictionary<long, string> branches = await Ws.BranchNamesAsync(_context);

        List<SalesWarrantyClaims> claims =
            await Claims.AsNoTracking().Where(x => !x.IsDeleted && x.Kind == kind).OrderByDescending(x => x.SalesWarrantyClaimId).ToListAsync();

        List<long> ids = claims.Select(x => x.SalesWarrantyClaimId).ToList();

        var parts =
            (await Parts.AsNoTracking()
                .Where(x => ids.Contains(x.SalesWarrantyClaimId))
                .OrderBy(x => x.LineNo)
                .Select(x => new { x.SalesWarrantyClaimId, x.PartName })
                .ToListAsync())
            .ToLookup(x => x.SalesWarrantyClaimId, x => x.PartName);

        return claims
            .Select(x =>
            {
                SalesWarrantyClaimDto dto = Head(x, branches);

                List<string> names = parts[x.SalesWarrantyClaimId].ToList();

                dto.PartCount = names.Count;

                dto.PartsText = string.Join(", ", names);

                return dto;
            })
            .ToList();
    }

    private async Task<SalesWarrantyClaimDto> FullAsync(SalesWarrantyClaims claim)
    {
        SalesWarrantyClaimDto dto = Head(claim, await Ws.BranchNamesAsync(_context));

        dto.Parts =
            (await Parts.AsNoTracking()
                .Where(x => x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId)
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .Select(PartDto)
            .ToList();

        dto.PartCount = dto.Parts.Count;

        dto.PartsText = string.Join(", ", dto.Parts.Select(x => x.PartName));

        dto.ImageCount = await Images.CountAsync(x => x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId);

        return dto;
    }

    public async Task<List<SalesWarrantyClaimImageDto>> GetImagesAsync(Guid publicId)
    {
        long id =
            await Claims.AsNoTracking().Where(x => x.PublicId == publicId && !x.IsDeleted).Select(x => (long?)x.SalesWarrantyClaimId).FirstOrDefaultAsync()
            ?? throw new KeyNotFoundException("The warranty claim was not found.");

        return
            (await Images.AsNoTracking().Where(x => x.SalesWarrantyClaimId == id).OrderBy(x => x.SlotNo).ToListAsync())
            .Select(x => new SalesWarrantyClaimImageDto
            {
                SlotNo = x.SlotNo,
                Caption = x.Caption,
                DataUrl = $"data:{x.ContentType};base64,{Convert.ToBase64String(x.Content)}"
            })
            .ToList();
    }

    // The pictures as they stand on the form : a new picture replaces
    // the one in its box, an empty DataUrl keeps it (caption written),
    // a box left out is emptied. Returns the pictures kept.
    private async Task<int> SaveImagesAsync(long claimId, List<SalesWarrantyClaimImageDto> sent, long userId)
    {
        List<SalesWarrantyClaimImages> kept = await Images.Where(x => x.SalesWarrantyClaimId == claimId).ToListAsync();

        if (sent.Any(x => x.SlotNo < 1 || x.SlotNo > ImageSlots) || sent.GroupBy(x => x.SlotNo).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException($"A claim has {ImageSlots} picture boxes, one picture a box.");
        }

        Images.RemoveRange(kept.Where(x => sent.All(y => y.SlotNo != x.SlotNo)));

        int count = 0;

        foreach (SalesWarrantyClaimImageDto item in sent)
        {
            SalesWarrantyClaimImages? row = kept.FirstOrDefault(x => x.SlotNo == item.SlotNo);

            string caption = Ws.Clean(item.Caption, 150, "Picture caption");

            string data = (item.DataUrl ?? string.Empty).Trim();

            if (data.Length == 0)
            {
                // the picture already in the box stays
                if (row != null)
                {
                    row.Caption = caption;

                    count++;
                }

                continue;
            }

            int comma = data.IndexOf(',');

            string head = comma > 0 ? data[..comma] : string.Empty;

            string type = head.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && head.EndsWith(";base64", StringComparison.OrdinalIgnoreCase)
                ? head[5..^7].ToLowerInvariant()
                : string.Empty;

            if (!ImageTypes.Contains(type))
            {
                throw new InvalidOperationException($"Picture {item.SlotNo} : only a JPG, PNG or WEBP picture is kept.");
            }

            byte[] content;

            try
            {
                content = Convert.FromBase64String(data[(comma + 1)..]);
            }
            catch (FormatException)
            {
                throw new InvalidOperationException($"Picture {item.SlotNo} could not be read. Pick it again.");
            }

            if (content.Length == 0 || content.Length > ImageMaxBytes)
            {
                throw new InvalidOperationException($"Picture {item.SlotNo} is too large. Pick it again.");
            }

            if (row == null)
            {
                row = new SalesWarrantyClaimImages { SalesWarrantyClaimId = claimId, SlotNo = item.SlotNo };

                Images.Add(row);
            }

            row.Caption = caption;
            row.ContentType = type;
            row.Content = content;
            row.SizeBytes = content.Length;
            row.CreatedBy = userId;
            row.CreatedDate = DateTime.UtcNow;

            count++;
        }

        return count;
    }

    public async Task<SalesWarrantyClaimDto> GetAsync(Guid publicId)
    {
        SalesWarrantyClaims claim =
            await Claims.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty claim was not found.");

        return await FullAsync(claim);
    }

    // A Service Warranty claim is made, and settled, in a Service
    // Center branch (owner 2026-12-31) : its parts sit in the
    // warehouse of the service center. The same rule, by wing CODE,
    // as the Service Enquiry.
    private const string ClaimPages = "Service Warranty claims";

    // A Sales Warranty claim is for a bike of the showroom stock
    // (PDI / delivery) : made in a Sales Center branch
    private const string SalesClaimPages = "Sales Warranty claims";

    private static bool IsSales(string kind) => kind == WarrantyClaimKinds.Sales;

    private static string KindLabel(string kind) => IsSales(kind) ? "Sales Warranty Claim" : "Service Warranty Claim";

    public async Task<SalesWarrantyClaimLookupsDto> GetLookupsAsync(long branchId = 0, string kind = WarrantyClaimKinds.Service) =>
        new SalesWarrantyClaimLookupsDto
        {
            Today = HrCalendar.Day(HrCalendar.Today()),
            BranchIssue =
                branchId > 0
                    ? await EnquiryBranch.IssueAsync(_context, branchId, IsSales(kind) ? EnquiryBranch.SalesCenter : EnquiryBranch.ServiceCenter, IsSales(kind) ? SalesClaimPages : ClaimPages)
                    : string.Empty,
            Brands =
                await _context.Set<BrandManagement>().AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderBy(x => x.BrandName)
                    .Select(x => new SalesWarrantyOptionDto { Id = x.BrandManagementId, Code = x.BrandCode, Name = x.BrandName })
                    .ToListAsync()
        };

    // The workshop's own finder : Service Vehicles first, then the
    // bikes typed on earlier job cards, then customers with no bike
    public async Task<List<SalesWarrantyBikeDto>> FindBikesAsync(string? find, string kind = WarrantyClaimKinds.Service, long branchId = 0) =>
        IsSales(kind)
            ? await FindStockBikesAsync(find, branchId)
            : await FindServiceBikesAsync(find);

    //-----------------------------------------------------------
    // Sales Warranty : the bikes of the showroom stock. A bike in
    // stock, or invoiced and not delivered yet (after the delivery
    // it is the customer's bike : Service Warranty).
    //-----------------------------------------------------------

    private const string UnitInStock = "InStock";

    private const string UnitSold = "Sold";

    private sealed class StockBike
    {
        public long UnitId;

        public string ChassisNo = string.Empty;

        public string EngineNo = string.Empty;

        public string ProductName = string.Empty;

        public long BrandId;

        public string BrandName = string.Empty;

        // '' = in stock
        public string InvoiceNo = string.Empty;

        public long? CustomerId;

        public string CustomerName = string.Empty;

        public string Mobile = string.Empty;
    }

    // unitId : that one bike (whatever the text); otherwise the
    // bikes of the branch that match the text
    private async Task<List<StockBike>> StockBikesAsync(long branchId, string text, long? unitId)
    {
        var units =
            await
            (
                from u in _context.Set<MotorBikeUnits>().AsNoTracking()
                join b in _context.Set<MotorBikes>().AsNoTracking() on u.ProductId equals b.MotorBikeId
                join c in _context.Set<ProductCategory>().AsNoTracking() on b.ProductCategoryId equals c.ProductCategoryId
                where !u.IsDeleted
                      && u.BranchId == branchId
                      && (u.Status == UnitInStock || u.Status == UnitSold)
                      && (unitId == null
                          ? (text == string.Empty
                             || u.ChassisNo.ToLower().Contains(text)
                             || u.EngineNo.ToLower().Contains(text)
                             || u.ProductName.ToLower().Contains(text))
                          : u.MotorBikeUnitId == unitId.Value)
                orderby u.Status, u.ChassisNo
                select new { u.MotorBikeUnitId, u.ChassisNo, u.EngineNo, u.ProductName, u.Status, c.BrandManagementId }
            )
            .Take(60)
            .ToListAsync();

        List<long> soldIds = units.Where(x => x.Status == UnitSold).Select(x => x.MotorBikeUnitId).ToList();

        // Invoiced, not handed over yet
        var invoiced =
            soldIds.Count == 0
                ? new()
                : (await
                  (
                      from l in _context.Set<SalesInvoicesMbLines>().AsNoTracking()
                      join h in _context.Set<SalesInvoicesMb>().AsNoTracking() on l.SalesInvoiceId equals h.SalesInvoiceId
                      where !h.IsDeleted
                            && h.Status == "Posted"
                            && l.DeliveryStatus == "Pending"
                            && l.MotorBikeUnitId != null
                            && soldIds.Contains(l.MotorBikeUnitId.Value)
                      select new { UnitId = l.MotorBikeUnitId!.Value, h.InvoiceNo, h.CustomerId, h.CustomerName, h.CustomerPhone }
                  )
                  .ToListAsync())
                  .GroupBy(x => x.UnitId)
                  .ToDictionary(g => g.Key, g => g.First());

        List<long> brandIds = units.Where(x => x.BrandManagementId != null).Select(x => x.BrandManagementId!.Value).Distinct().ToList();

        Dictionary<long, string> brands =
            await _context.Set<BrandManagement>().AsNoTracking()
                .Where(x => brandIds.Contains(x.BrandManagementId))
                .ToDictionaryAsync(x => x.BrandManagementId, x => x.BrandName);

        List<StockBike> list = new();

        foreach (var u in units)
        {
            invoiced.TryGetValue(u.MotorBikeUnitId, out var sale);

            // Sold with no waiting delivery : handed over already
            if (u.Status == UnitSold && sale == null)
            {
                continue;
            }

            list.Add(
                new StockBike
                {
                    UnitId = u.MotorBikeUnitId,
                    ChassisNo = u.ChassisNo,
                    EngineNo = u.EngineNo,
                    ProductName = u.ProductName,
                    BrandId = u.BrandManagementId ?? 0,
                    BrandName = u.BrandManagementId != null ? brands.GetValueOrDefault(u.BrandManagementId.Value, string.Empty) : string.Empty,
                    InvoiceNo = sale?.InvoiceNo ?? string.Empty,
                    CustomerId = sale?.CustomerId,
                    CustomerName = sale?.CustomerName ?? string.Empty,
                    Mobile = sale?.CustomerPhone ?? string.Empty
                });
        }

        return list;
    }

    // The Stock Bike Shelf : the same bikes, every one of the branch,
    // with what the shelf shows (model, colour, picture, key, year)
    public async Task<List<SalesWarrantyShelfBikeDto>> GetStockShelfAsync(long branchId)
    {
        if (branchId <= 0)
        {
            return new();
        }

        List<MotorBikeUnits> units =
            await _context.Set<MotorBikeUnits>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.BranchId == branchId && (x.Status == UnitInStock || x.Status == UnitSold))
                .OrderBy(x => x.StockInDate)
                .ThenBy(x => x.MotorBikeUnitId)
                .ToListAsync();

        if (units.Count == 0)
        {
            return new();
        }

        List<long> soldIds = units.Where(x => x.Status == UnitSold).Select(x => x.MotorBikeUnitId).ToList();

        var invoiced =
            (await
            (
                from l in _context.Set<SalesInvoicesMbLines>().AsNoTracking()
                join h in _context.Set<SalesInvoicesMb>().AsNoTracking() on l.SalesInvoiceId equals h.SalesInvoiceId
                where !h.IsDeleted
                      && h.Status == "Posted"
                      && l.DeliveryStatus == "Pending"
                      && l.MotorBikeUnitId != null
                      && soldIds.Contains(l.MotorBikeUnitId.Value)
                select new { UnitId = l.MotorBikeUnitId!.Value, h.InvoiceNo, h.CustomerId, h.CustomerName, h.CustomerPhone }
            )
            .ToListAsync())
            .GroupBy(x => x.UnitId)
            .ToDictionary(g => g.Key, g => g.First());

        List<long> productIds = units.Select(x => x.ProductId).Distinct().ToList();

        var products =
            await
            (
                from b in _context.Set<MotorBikes>().AsNoTracking()
                where productIds.Contains(b.MotorBikeId)
                join c in _context.Set<ProductCategory>().AsNoTracking() on b.ProductCategoryId equals c.ProductCategoryId
                join s in _context.Set<ProductSubCategory>().AsNoTracking() on b.ProductSubCategoryId equals s.ProductSubCategoryId into subs
                from s in subs.DefaultIfEmpty()
                join k in _context.Set<ColorManagement>().AsNoTracking() on b.ColorManagementId equals k.ColorManagementId into colors
                from k in colors.DefaultIfEmpty()
                select new
                {
                    b.MotorBikeId,
                    b.ProductCode,
                    b.ProductSubCategoryId,
                    b.ImagePath,
                    c.BrandManagementId,
                    ModelName = s != null ? s.SubCategoryName : string.Empty,
                    ColorName = k != null ? k.ColorName : string.Empty
                }
            )
            .ToDictionaryAsync(x => x.MotorBikeId);

        List<long> brandIds = products.Values.Where(x => x.BrandManagementId != null).Select(x => x.BrandManagementId!.Value).Distinct().ToList();

        Dictionary<long, string> brands =
            await _context.Set<BrandManagement>().AsNoTracking()
                .Where(x => brandIds.Contains(x.BrandManagementId))
                .ToDictionaryAsync(x => x.BrandManagementId, x => x.BrandName);

        List<SalesWarrantyShelfBikeDto> list = new();

        foreach (MotorBikeUnits u in units)
        {
            invoiced.TryGetValue(u.MotorBikeUnitId, out var sale);

            // Sold with no waiting delivery : handed over already
            if ((u.Status == UnitSold && sale == null) || !products.TryGetValue(u.ProductId, out var product))
            {
                continue;
            }

            list.Add(
                new SalesWarrantyShelfBikeDto
                {
                    MotorBikeUnitId = u.MotorBikeUnitId,
                    ProductId = u.ProductId,
                    ProductCode = product.ProductCode,
                    ProductName = u.ProductName,
                    ProductSubCategoryId = product.ProductSubCategoryId,
                    ModelName = product.ModelName,
                    ColorName = product.ColorName,
                    ChassisNo = u.ChassisNo,
                    EngineNo = u.EngineNo,
                    KeyNo = u.KeyNo,
                    BatteryNo = u.BatteryNo,
                    ManufactureYear = u.ManufactureYear,
                    CkdStatus = u.CkdStatus,
                    StockInDate = u.StockInDate == null ? string.Empty : HrCalendar.Day(u.StockInDate.Value),
                    ImagePath = product.ImagePath ?? string.Empty,
                    StockNote = sale != null ? $"Invoiced {sale.InvoiceNo}" : "In Stock",
                    BrandManagementId = product.BrandManagementId,
                    BrandName = product.BrandManagementId != null ? brands.GetValueOrDefault(product.BrandManagementId.Value, string.Empty) : string.Empty,
                    CustomerId = sale?.CustomerId,
                    CustomerName = sale?.CustomerName ?? string.Empty,
                    Mobile = sale?.CustomerPhone ?? string.Empty
                });
        }

        return list;
    }

    private async Task<List<SalesWarrantyBikeDto>> FindStockBikesAsync(string? find, long branchId) =>
        branchId <= 0
            ? new()
            : (await StockBikesAsync(branchId, (find ?? string.Empty).Trim().ToLower(), null))
                .Select(x => new SalesWarrantyBikeDto
                {
                    MotorBikeUnitId = x.UnitId,
                    StockNote = x.InvoiceNo.Length > 0 ? $"Invoiced {x.InvoiceNo}" : "In Stock",
                    CustomerId = x.CustomerId,
                    CustomerName = x.CustomerName,
                    Mobile = x.Mobile,
                    ChassisNo = x.ChassisNo,
                    EngineNo = x.EngineNo,
                    BrandManagementId = x.BrandId > 0 ? x.BrandId : null,
                    BrandName = x.BrandName,
                    ModelName = x.ProductName,
                    OurSale = true,
                    Label = $"{x.ChassisNo} - {x.ProductName}"
                })
                .ToList();

    // The stock bike of a claim, checked again on the save
    private async Task<StockBike> StockBikeAsync(long unitId, long branchId)
    {
        if (unitId <= 0)
        {
            throw new InvalidOperationException("Find the stock bike of the claim.");
        }

        StockBike? bike = (await StockBikesAsync(branchId, string.Empty, unitId)).FirstOrDefault();

        if (bike == null)
        {
            var unit =
                await _context.Set<MotorBikeUnits>().AsNoTracking()
                    .Where(x => x.MotorBikeUnitId == unitId && !x.IsDeleted)
                    .Select(x => new { x.ChassisNo, x.BranchId, x.Status })
                    .FirstOrDefaultAsync()
                ?? throw new InvalidOperationException("The stock bike was not found. Find it again.");

            throw new InvalidOperationException(
                unit.BranchId != branchId
                    ? $"{unit.ChassisNo} is not in the stock of this branch."
                    : unit.Status == UnitSold
                        ? $"{unit.ChassisNo} is delivered to its customer already : make a Service Warranty claim for it."
                        : $"{unit.ChassisNo} is not in stock any more.");
        }

        if (bike.BrandId <= 0)
        {
            throw new InvalidOperationException($"{bike.ProductName} has no brand on its product category. Set the brand there first.");
        }

        return bike;
    }

    private async Task<List<SalesWarrantyBikeDto>> FindServiceBikesAsync(string? find) =>
        (await _cards.FindBikesAsync(find))
            .Select(x =>
            {
                bool bike = !x.CustomerOnly && !string.IsNullOrWhiteSpace(x.ChassisNo);

                return new SalesWarrantyBikeDto
                {
                    ServiceVehicleId = x.ServiceVehicleId,
                    CustomerOnly = !bike,
                    CustomerId = x.CustomerId,
                    CustomerName = x.CustomerName,
                    Mobile = x.Mobile,
                    ChassisNo = bike ? x.ChassisNo : string.Empty,
                    EngineNo = bike ? x.EngineNo : string.Empty,
                    RegistrationNo = bike ? x.RegistrationNo : string.Empty,
                    BrandManagementId = bike ? x.BrandManagementId : null,
                    BrandName = bike ? x.BrandName : string.Empty,
                    ModelName = bike ? x.ModelName : string.Empty,
                    SaleDate = bike ? x.SaleDate : string.Empty,
                    OurSale = bike && x.ServiceVehicleId != null && !x.Outside,
                    Label =
                        bike
                            ? $"{x.ChassisNo} - {x.ModelName} - {x.CustomerName} {x.Mobile}".Trim()
                            : $"{x.CustomerName} {x.Mobile} - no bike here yet".Trim()
                };
            })
            .ToList();

    // Spare parts of the brand (the brand of their product category)
    public async Task<List<SalesWarrantyOptionDto>> GetPartsAsync(long brandManagementId) =>
        await
        (
            from p in _context.Set<SpareParts>().AsNoTracking()
            join c in _context.Set<ProductCategory>().AsNoTracking() on p.ProductCategoryId equals c.ProductCategoryId
            where !p.IsDeleted && p.IsActive && c.BrandManagementId == brandManagementId
            orderby p.PartName
            select new SalesWarrantyOptionDto
            {
                Id = p.SparePartId,
                Code = p.ProductCode,
                Name = p.PartName,
                PartNumber = p.PartNumber,
                Unit = p.Unit
            }
        )
        .ToListAsync();

    //-----------------------------------------------------------
    // The warranty : the policy of the brand (the bike's model
    // first) in force on the SALE DATE; it runs from that date.
    //-----------------------------------------------------------

    private sealed class Coverage
    {
        public bool Covered;

        public string Message = string.Empty;

        public long? PolicyId;

        public string PolicyName = string.Empty;

        public DateOnly Until;

        public int? KmLimit;
    }

    // The same count as the warranty record of a delivered bike
    private static DateOnly? EndOf(DateOnly start, int value, string unit)
    {
        if (value <= 0)
        {
            return null;
        }

        DateOnly end =
            unit switch
            {
                "Days" => start.AddDays(value),
                "Months" => start.AddMonths(value),
                "Years" => start.AddYears(value),
                _ => start
            };

        return end.AddDays(-1);
    }

    private async Task<Coverage> CoverageAsync(long brandManagementId, long? serviceVehicleId, DateOnly saleDate, DateOnly claimDate)
    {
        string brandName =
            await _context.Set<BrandManagement>().AsNoTracking()
                .Where(x => x.BrandManagementId == brandManagementId)
                .Select(x => x.BrandName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        if (brandName.Length == 0)
        {
            return new Coverage { Message = "Pick the brand of the bike." };
        }

        if (saleDate > claimDate)
        {
            return new Coverage { Message = "The sale date cannot be after the claim date." };
        }

        // The model of a bike of the Service Vehicles list
        long? modelId = null;

        if (serviceVehicleId != null)
        {
            long subCategoryId =
                await _context.Set<ServiceVehicles>().AsNoTracking()
                    .Where(x => x.ServiceVehicleId == serviceVehicleId.Value)
                    .Select(x => x.ModelId)
                    .FirstOrDefaultAsync();

            modelId =
                await _context.Set<ProductSubCategory>().AsNoTracking()
                    .Where(x => x.ProductSubCategoryId == subCategoryId)
                    .Select(x => x.BikeModelId)
                    .FirstOrDefaultAsync();
        }

        WarrantyPolicies? policy =
            await _context.Set<WarrantyPolicies>().AsNoTracking()
                .Where(x => x.BrandManagementId == brandManagementId
                         && !x.IsDeleted
                         && x.IsActive
                         && x.EffectiveFrom <= saleDate
                         && (x.EffectiveTo == null || x.EffectiveTo >= saleDate)
                         && (x.BikeModelId == null || x.BikeModelId == modelId))
                .OrderByDescending(x => x.BikeModelId != null)
                .ThenByDescending(x => x.EffectiveFrom)
                .FirstOrDefaultAsync();

        if (policy == null)
        {
            return new Coverage
            {
                Message = $"No warranty policy of {brandName} covers a bike sold on {saleDate:dd-MMM-yyyy} (Warranty Configuration) : no warranty can be given."
            };
        }

        DateOnly? until = EndOf(saleDate, policy.PeriodValue, policy.PeriodUnit);

        if (until == null)
        {
            return new Coverage { Message = $"The warranty policy {policy.Name} has no period (Warranty Configuration)." };
        }

        var coverage =
            new Coverage
            {
                PolicyId = policy.WarrantyPolicyId,
                PolicyName = policy.Name,
                Until = until.Value,
                KmLimit = policy.KmLimit
            };

        if (claimDate > until.Value)
        {
            coverage.Message = $"The warranty of this bike ended on {until.Value:dd-MMM-yyyy} (sold on {saleDate:dd-MMM-yyyy}, {policy.Name}) : no warranty can be given.";

            return coverage;
        }

        coverage.Covered = true;

        return coverage;
    }

    public async Task<SalesWarrantyCoverageDto> GetCoverageAsync(long brandManagementId, long? serviceVehicleId, string? saleDate, string? claimDate)
    {
        DateOnly? sold = HrCalendar.ParseDay(saleDate);

        if (sold == null)
        {
            return new SalesWarrantyCoverageDto { Message = "Give the sale date of the bike : no warranty without it." };
        }

        Coverage coverage =
            await CoverageAsync(brandManagementId, serviceVehicleId, sold.Value, HrCalendar.ParseDay(claimDate) ?? HrCalendar.Today());

        return new SalesWarrantyCoverageDto
        {
            Covered = coverage.Covered,
            Message = coverage.Message,
            PolicyName = coverage.PolicyName,
            WarrantyUntil = coverage.PolicyId == null ? string.Empty : HrCalendar.Day(coverage.Until),
            KmLimit = coverage.KmLimit
        };
    }

    public async Task<string> PeekNoAsync(long branchId, string? claimDate, string kind = WarrantyClaimKinds.Service)
    {
        if (branchId <= 0)
        {
            return string.Empty;
        }

        return (await _numberService.PeekAsync(IsSales(kind) ? VoucherTypes.StockWarrantyClaim : VoucherTypes.SalesWarrantyClaim, branchId, HrCalendar.ParseDay(claimDate) ?? HrCalendar.Today())).VoucherNo;
    }

    //-----------------------------------------------------------
    // Saving (a new claim, or a Pending one changed)
    //-----------------------------------------------------------

    public async Task<SalesWarrantyClaimDto> SaveAsync(Guid? publicId, SaveSalesWarrantyClaimDto dto, long userId, string kind = WarrantyClaimKinds.Service)
    {
        bool sales = IsSales(kind);

        DateOnly today = HrCalendar.Today();

        DateOnly claimDate =
            HrCalendar.ParseDay(dto.ClaimDate)
            ?? throw new InvalidOperationException("Give the date of the claim.");

        if (claimDate > today)
        {
            throw new InvalidOperationException("The date of a claim cannot be in the future.");
        }

        // Sales Warranty : the bike of the showroom stock. Its chassis,
        // brand and model come from the stock; the customer only when
        // the bike is invoiced already (for information). No warranty
        // period is checked : a bike not delivered yet is covered.
        StockBike? stock = null;

        if (sales)
        {
            long claimBranch =
                publicId == null
                    ? dto.BranchId
                    : await Claims.AsNoTracking()
                          .Where(x => x.PublicId == publicId.Value && !x.IsDeleted)
                          .Select(x => (long?)x.BranchId)
                          .FirstOrDefaultAsync()
                      ?? throw new KeyNotFoundException("The warranty claim was not found.");

            stock = await StockBikeAsync(dto.MotorBikeUnitId ?? 0, claimBranch);

            dto.ServiceVehicleId = null;
            dto.CustomerId = stock.CustomerId;
            dto.CustomerName = stock.CustomerName;
            dto.CustomerPhone = stock.Mobile;
            dto.ChassisNo = stock.ChassisNo;
            dto.EngineNo = stock.EngineNo;
            dto.RegistrationNo = string.Empty;
            dto.BrandManagementId = stock.BrandId;
            dto.ModelName = stock.ProductName;
            dto.SaleDate = HrCalendar.Day(claimDate);
        }

        string customerName = Ws.Clean(dto.CustomerName, 200, "Customer");

        if (!sales && customerName.Length == 0)
        {
            throw new InvalidOperationException("Pick or type the customer.");
        }

        string phone = Ws.Clean(dto.CustomerPhone, 20, "Mobile");

        if (!sales && phone.Length == 0)
        {
            throw new InvalidOperationException("Give the mobile number of the customer.");
        }

        string chassis = Ws.Clean(dto.ChassisNo, 50, "Chassis No").ToUpperInvariant();

        if (chassis.Length == 0)
        {
            throw new InvalidOperationException("Give the chassis number of the bike.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // The bike of the Service Vehicles list : the one picked, or
        // the one with this chassis number (a typed bike that is here)
        ServiceVehicles? vehicle =
            sales
                ? null
                : dto.ServiceVehicleId != null
                ? await _context.Set<ServiceVehicles>().FirstOrDefaultAsync(x => x.ServiceVehicleId == dto.ServiceVehicleId.Value && !x.IsDeleted)
                : await _context.Set<ServiceVehicles>().FirstOrDefaultAsync(x => !x.IsDeleted && x.ChassisNo.ToUpper() == chassis);

        if (dto.ServiceVehicleId != null && vehicle == null)
        {
            throw new InvalidOperationException("The bike was not found. Find it again.");
        }

        long brandId = vehicle?.BrandManagementId > 0 ? vehicle.BrandManagementId : dto.BrandManagementId;

        string brandName =
            await _context.Set<BrandManagement>().AsNoTracking()
                .Where(x => x.BrandManagementId == brandId)
                .Select(x => x.BrandName)
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("Pick the brand of the bike.");

        string modelName = vehicle != null && vehicle.ModelName.Length > 0 ? vehicle.ModelName : Ws.Clean(dto.ModelName, 150, "Model");

        if (modelName.Length == 0)
        {
            throw new InvalidOperationException("Give the model of the bike.");
        }

        bool ourSale = sales || (vehicle != null && vehicle.SaleSource != OutsideSource);

        // The sale date : of our own record when it is known there;
        // otherwise given here (no warranty without it)
        bool dateKnown = vehicle != null && vehicle.PurchaseDateKnown;

        DateOnly saleDate =
            dateKnown
                ? vehicle!.SaleDate
                : HrCalendar.ParseDay(dto.SaleDate)
                  ?? throw new InvalidOperationException("Give the sale date of the bike : no warranty can be saved without it.");

        if (saleDate > today)
        {
            throw new InvalidOperationException("The sale date cannot be in the future.");
        }

        Coverage coverage =
            sales
                ? new Coverage { Covered = true, PolicyName = "Before Delivery", Until = claimDate }
                : await CoverageAsync(brandId, vehicle?.ServiceVehicleId, saleDate, claimDate);

        if (!coverage.Covered)
        {
            throw new InvalidOperationException(coverage.Message);
        }

        // The parts
        List<SalesWarrantyClaimPartDto> lines = dto.Parts ?? new();

        if (lines.Count == 0)
        {
            throw new InvalidOperationException("Add the part or parts under warranty.");
        }

        if (lines.GroupBy(x => x.SparePartId).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException("A part is on the claim twice : keep one line a part.");
        }

        List<long> partIds = lines.Select(x => x.SparePartId).ToList();

        var catalogue =
            await
            (
                from p in _context.Set<SpareParts>().AsNoTracking()
                join c in _context.Set<ProductCategory>().AsNoTracking() on p.ProductCategoryId equals c.ProductCategoryId
                where partIds.Contains(p.SparePartId) && !p.IsDeleted
                select new { p.SparePartId, p.ProductCode, p.PartNumber, p.PartName, p.Unit, c.BrandManagementId }
            )
            .ToDictionaryAsync(x => x.SparePartId);

        SalesWarrantyClaims claim;

        if (publicId == null)
        {
            if (!await _context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.Branches>().AsNoTracking().AnyAsync(x => x.BranchId == dto.BranchId && !x.IsDeleted && x.IsActive))
            {
                throw new InvalidOperationException("The branch of the claim was not found.");
            }

            await EnquiryBranch.RequireAsync(_context, dto.BranchId, sales ? EnquiryBranch.SalesCenter : EnquiryBranch.ServiceCenter, sales ? SalesClaimPages : ClaimPages);

            // One open claim a bike
            string? open =
                await Claims.AsNoTracking()
                    .Where(x => !x.IsDeleted && (x.Status == Pending || x.Status == Emailed) && x.ChassisNo == chassis)
                    .Select(x => x.ClaimNo)
                    .FirstOrDefaultAsync();

            if (open != null)
            {
                throw new InvalidOperationException($"This bike has a claim waiting for the manufacturer already ({open}). Change that one, or wait for the manufacturer's answer.");
            }

            await _numberService.ResolvePeriodAsync(dto.BranchId, claimDate);

            claim =
                new SalesWarrantyClaims
                {
                    ClaimNo = (await _numberService.NextAsync(sales ? VoucherTypes.StockWarrantyClaim : VoucherTypes.SalesWarrantyClaim, dto.BranchId, claimDate)).VoucherNo,
                    BranchId = dto.BranchId,
                    Kind = kind,
                    Status = Pending,
                    CreatedBy = userId,
                    CreatedDate = DateTime.UtcNow
                };

            Claims.Add(claim);
        }
        else
        {
            claim =
                await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId.Value && !x.IsDeleted)
                ?? throw new KeyNotFoundException("The warranty claim was not found.");

            if (claim.Status != Pending)
            {
                throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} : only a Pending claim can be changed.");
            }

            if (claim.Kind != kind)
            {
                throw new InvalidOperationException($"{claim.ClaimNo} is a {claim.Kind} Warranty claim : change it on its own page.");
            }

            claim.ModifiedBy = userId;
            claim.ModifiedDate = DateTime.UtcNow;
        }

        claim.ClaimDate = claimDate;
        claim.CustomerId = vehicle?.CustomerId ?? dto.CustomerId;
        claim.CustomerName = customerName;
        claim.CustomerPhone = phone;
        claim.ServiceVehicleId = vehicle?.ServiceVehicleId;
        claim.MotorBikeUnitId = stock?.UnitId;
        claim.SalesInvoiceNo = Wp.Limit(stock?.InvoiceNo ?? string.Empty, 40);
        claim.ChassisNo = vehicle != null ? Wp.Limit(vehicle.ChassisNo, 50) : chassis;
        claim.EngineNo = vehicle != null && vehicle.EngineNo.Length > 0 ? Wp.Limit(vehicle.EngineNo, 50) : Ws.Clean(dto.EngineNo, 50, "Engine No").ToUpperInvariant();
        claim.RegistrationNo = vehicle != null && vehicle.RegistrationNo.Length > 0 ? Wp.Limit(vehicle.RegistrationNo, 30) : Ws.Clean(dto.RegistrationNo, 30, "Registration No");
        claim.BrandManagementId = brandId;
        claim.BrandName = Wp.Limit(brandName, 100);
        claim.ModelName = Wp.Limit(modelName, 150);
        claim.OurSale = ourSale;
        claim.SaleDate = saleDate;
        claim.WarrantyPolicyId = coverage.PolicyId;
        claim.PolicyName = Wp.Limit(coverage.PolicyName, 100);
        claim.WarrantyUntil = coverage.Until;
        claim.KmLimit = coverage.KmLimit;
        claim.OdometerKm = dto.OdometerKm > 0 ? dto.OdometerKm : null;
        claim.Problem = Ws.Clean(dto.Problem, 500, "Problem");
        claim.Remarks = Ws.Clean(dto.Remarks, 500, "Remarks");

        await _context.SaveChangesAsync();

        Parts.RemoveRange(await Parts.Where(x => x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId).ToListAsync());

        int lineNo = 0;

        foreach (SalesWarrantyClaimPartDto line in lines)
        {
            if (!catalogue.TryGetValue(line.SparePartId, out var part))
            {
                throw new InvalidOperationException("A part on the claim was not found in Spare Parts. Pick it again.");
            }

            // Owner 2026-12-12 : another brand's part never goes onto a job
            if (part.BrandManagementId != null && part.BrandManagementId != brandId)
            {
                throw new InvalidOperationException($"{part.PartName} is not a part of {brandName}.");
            }

            if (line.Quantity <= 0m)
            {
                throw new InvalidOperationException($"{part.PartName} : give the quantity.");
            }

            Parts.Add(
                new SalesWarrantyClaimParts
                {
                    SalesWarrantyClaimId = claim.SalesWarrantyClaimId,
                    LineNo = ++lineNo,
                    SparePartId = part.SparePartId,
                    PartCode = Wp.Limit(part.ProductCode, 60),
                    PartNumber = Wp.Limit(part.PartNumber, 100),
                    PartName = Wp.Limit(part.PartName, 250),
                    Unit = Wp.Limit(part.Unit, 30),
                    Quantity = Math.Round(line.Quantity, 2),
                    FaultNote = Ws.Clean(line.FaultNote, 300, "Fault"),
                    Action = PartAction(line.Action)
                });
        }

        // A bike served on a counted-back purchase date : the real
        // sale date given on the claim is written to the bike
        if (vehicle != null && !vehicle.PurchaseDateKnown)
        {
            vehicle.SaleDate = saleDate;
            vehicle.PurchaseDateKnown = true;
            vehicle.WarrantyUntil = vehicle.WarrantyYears > 0 ? saleDate.AddYears(vehicle.WarrantyYears) : null;
            vehicle.ModifiedBy = userId;
            vehicle.ModifiedDate = DateTime.UtcNow;
        }

        // The pictures of the defective parts (null = not touched)
        int pictures = dto.Images == null ? -1 : await SaveImagesAsync(claim.SalesWarrantyClaimId, dto.Images, userId);

        Ws.AddHistory(
            _context,
            Entity,
            claim.SalesWarrantyClaimId,
            publicId == null ? "Create" : "Update",
            publicId == null ? $"{KindLabel(kind)} Created" : $"{KindLabel(kind)} Changed",
            (sales
                ? $"{claim.ClaimNo} : stock bike {claim.ChassisNo}, {claim.ModelName}, {(claim.SalesInvoiceNo.Length > 0 ? $"invoiced {claim.SalesInvoiceNo} to {claim.CustomerName}" : "in stock")}, {lineNo} part(s)."
                : $"{claim.ClaimNo} : {claim.CustomerName}, {claim.ChassisNo}, {lineNo} part(s), sold {saleDate:dd-MMM-yyyy}, warranty until {coverage.Until:dd-MMM-yyyy}.")
            + (pictures >= 0 ? $" Pictures : {pictures}." : string.Empty),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await FullAsync(claim);
    }

    //-----------------------------------------------------------
    // The manufacturer's answer : Approved or Rejected
    //-----------------------------------------------------------

    public async Task<SalesWarrantyClaimDto> DecideAsync(Guid publicId, bool approve, DecideSalesWarrantyClaimDto dto, long userId)
    {
        SalesWarrantyClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty claim was not found.");

        if (claim.Status == Pending)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is not mailed to the manufacturer yet : press Email first.");
        }

        if (claim.Status != Emailed)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} already.");
        }

        DateOnly date =
            HrCalendar.ParseDay(dto.DecisionDate)
            ?? throw new InvalidOperationException("Give the date of the manufacturer's answer.");

        if (claim.EmailDate.HasValue && date < claim.EmailDate.Value)
        {
            throw new InvalidOperationException("The answer cannot be before the email date.");
        }

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException("The date of the answer cannot be in the future.");
        }

        if (date < claim.ClaimDate)
        {
            throw new InvalidOperationException("The answer cannot be before the claim date.");
        }

        string reference = Ws.Clean(dto.ManufacturerRef, 60, "Manufacturer reference");

        string note = Ws.Clean(dto.Note, 500, "Note");

        if (approve && reference.Length == 0)
        {
            throw new InvalidOperationException("Give the manufacturer's confirmation reference : a claim is approved on it.");
        }

        if (!approve && note.Length == 0)
        {
            throw new InvalidOperationException("Give the reason of the rejection.");
        }

        // Approve : the action the manufacturer confirmed for each part
        string actionsText = string.Empty;

        if (approve)
        {
            List<SalesWarrantyClaimParts> lines =
                await Parts.Where(x => x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId).OrderBy(x => x.LineNo).ToListAsync();

            foreach (SalesWarrantyClaimParts line in lines)
            {
                SalesWarrantyClaimPartDto? told = dto.Parts?.FirstOrDefault(x => x.SparePartId == line.SparePartId);

                if (told != null)
                {
                    line.Action = PartAction(told.Action);
                }
            }

            actionsText = " Parts : " + string.Join(", ", lines.Select(x => $"{x.PartName} - {x.Action}")) + ".";
        }

        claim.Status = approve ? Approved : Rejected;
        claim.ManufacturerRef = reference;
        claim.DecisionDate = date;
        claim.DecisionNote = note;
        claim.DecidedBy = userId;
        claim.DecidedDate = DateTime.UtcNow;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(
            _context,
            Entity,
            claim.SalesWarrantyClaimId,
            approve ? "Approve" : "Reject",
            approve ? "Service Warranty Claim Approved" : "Service Warranty Claim Rejected",
            $"{claim.ClaimNo} : {(approve ? "approved" : "rejected")} on {date:dd-MMM-yyyy}"
            + (reference.Length > 0 ? $", reference {reference}" : string.Empty)
            + (note.Length > 0 ? $" : {note}" : ".")
            + actionsText,
            userId);

        await _context.SaveChangesAsync();

        return await FullAsync(claim);
    }

    //-----------------------------------------------------------
    // Email : mailed to the manufacturer (Pending -> Emailed)
    // Settle : the claim goes to the warranty job (Approved ->
    //          Processing); the job closed makes it Settled
    //-----------------------------------------------------------

    private static (DateOnly Date, string Note) StepOf(StepSalesWarrantyClaimDto dto, string what, DateOnly notBefore, string beforeText)
    {
        DateOnly date =
            HrCalendar.ParseDay(dto.Date)
            ?? throw new InvalidOperationException($"Give the {what} date.");

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException($"The {what} date cannot be in the future.");
        }

        if (date < notBefore)
        {
            throw new InvalidOperationException($"The {what} date cannot be before {beforeText}.");
        }

        return (date, Ws.Clean(dto.Note, 500, "Note"));
    }

    public async Task<SalesWarrantyClaimDto> EmailAsync(Guid publicId, StepSalesWarrantyClaimDto dto, long userId)
    {
        SalesWarrantyClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty claim was not found.");

        if (claim.Status != Pending)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} : only a saved claim is mailed.");
        }

        (DateOnly date, string note) = StepOf(dto, "email", claim.ClaimDate, "the claim date");

        claim.Status = Emailed;
        claim.EmailDate = date;
        claim.EmailNote = note;
        claim.EmailedBy = userId;
        claim.EmailedDate = DateTime.UtcNow;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Email", $"{KindLabel(claim.Kind)} Emailed",
            $"{claim.ClaimNo} : mailed to the manufacturer on {date:dd-MMM-yyyy}" + (note.Length > 0 ? $" : {note}" : "."), userId);

        await _context.SaveChangesAsync();

        return await FullAsync(claim);
    }

    public async Task<SalesWarrantyClaimDto> SettleAsync(Guid publicId, StepSalesWarrantyClaimDto dto, long userId)
    {
        SalesWarrantyClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty claim was not found.");

        if (claim.Status != Approved)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} : only an Approved claim is sent for settlement.");
        }

        (DateOnly date, string note) = StepOf(dto, "settle", claim.DecisionDate ?? claim.ClaimDate, "the manufacturer's approval");

        claim.Status = Processing;

        claim.SettlementRemoved = false;
        claim.ProcessDate = date;
        claim.ProcessNote = note;
        claim.ProcessBy = userId;
        claim.ProcessedDate = DateTime.UtcNow;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Settle", $"{KindLabel(claim.Kind)} Processing",
            $"{claim.ClaimNo} : sent to Warranty Settlement on {date:dd-MMM-yyyy}" + (note.Length > 0 ? $" : {note}" : "."), userId);

        await _context.SaveChangesAsync();

        return await FullAsync(claim);
    }

    public async Task<SalesWarrantyClaimDto> CancelAsync(Guid publicId, long userId)
    {
        SalesWarrantyClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty claim was not found.");

        if (claim.Status != Pending && claim.Status != Emailed)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} : a claim is cancelled only before the manufacturer answers.");
        }

        claim.Status = Cancelled;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Cancel", $"{KindLabel(claim.Kind)} Cancelled", $"{claim.ClaimNo} : cancelled.", userId);

        await _context.SaveChangesAsync();

        return await FullAsync(claim);
    }

    //-----------------------------------------------------------
    // Delete (a Pending or a Cancelled claim) and Restore (the most
    // recently deleted one), as on every list page
    //-----------------------------------------------------------

    public async Task DeleteAsync(Guid publicId, long userId)
    {
        SalesWarrantyClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty claim was not found.");

        if (claim.Status != Pending && claim.Status != Cancelled)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} : only a Pending or a Cancelled claim can be deleted.");
        }

        claim.IsDeleted = true;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Delete", $"{KindLabel(claim.Kind)} Deleted", $"{claim.ClaimNo} : {claim.CustomerName}, {claim.ChassisNo}.", userId);

        await _context.SaveChangesAsync();
    }

    public async Task<string?> RestoreAsync(long userId, string kind = WarrantyClaimKinds.Service)
    {
        // the delete wrote ModifiedDate : the last deleted is the last changed
        SalesWarrantyClaims? claim =
            await Claims.Where(x => x.IsDeleted && x.Kind == kind).OrderByDescending(x => x.ModifiedDate).ThenByDescending(x => x.SalesWarrantyClaimId).FirstOrDefaultAsync();

        if (claim == null)
        {
            return null;
        }

        if (claim.Status == Pending)
        {
            string? open =
                await Claims.AsNoTracking()
                    .Where(x => !x.IsDeleted && (x.Status == Pending || x.Status == Emailed) && x.ChassisNo == claim.ChassisNo)
                    .Select(x => x.ClaimNo)
                    .FirstOrDefaultAsync();

            if (open != null)
            {
                throw new InvalidOperationException($"{claim.ClaimNo} cannot come back : its bike has claim {open} waiting for the manufacturer.");
            }
        }

        claim.IsDeleted = false;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Restore", $"{KindLabel(claim.Kind)} Restored", $"{claim.ClaimNo} : {claim.CustomerName}, {claim.ChassisNo}.", userId);

        await _context.SaveChangesAsync();

        return claim.ClaimNo;
    }
}
