//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.SalesOperations.MotorBikeSales;
using AppCore.Application.Settings.ServiceSettings;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.Settings.ServiceSettings;
using AppCore.Domain.Entities.WarrantyManagement.WarrantyControl;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Inventory;
using AppCore.Infrastructure.Platform.Sales;
using MotorBikesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;
using BikeModelsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeModels;
using BrandManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement;
using AccessoriesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.Accessories;
using SchemesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeAccessorySchemes;
using SchemeModelsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeAccessorySchemeModels;
using SchemeItemsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeAccessorySchemeItems;
using SystemConfigurationsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;


//===============================================================
// Namespace (kept : DependencyInjection's AUTO block uses it)
//===============================================================

namespace AppCore.Infrastructure.Configurations.SalesOperations.MotorBikeSales;


//===============================================================
// Bike Deliveries Repository (hand-written page, 2026-11-10;
// replaces the generated one). Decisions :
// claude/decisions-bike-deliveries-pdi.md
//
//   Pending  : bikes of posted Sales Invoices - MB whose line is
//              DeliveryStatus Pending.
//   Save     : final. The PDI sheet of the bike's model must be
//              filled (every required item; Not OK needs a
//              remark; Reading = a number) unless "Delivery
//              without PDI" (CFG-MOD-008-0081) is ON. Payment
//              balance and CKD status are not checked.
//              -> the line Delivered, the Sales Warranty record
//              made (Warranty Management policy on the delivery
//              date, start = delivery date).
//   Undo     : admin (activity "Undo Delivery"), reason required;
//              the line back to Pending, the warranty Void.
//===============================================================

public class BikeDeliveriesRepository
    : IBikeDeliveriesRepository
{
    private const string HistoryModule = "Sales Operations";

    private const string HistoryEntity = "BikeDeliveries";

    private const string SwitchDeliveryOnSale = "CFG-MOD-008-0011";

    private const string SwitchDeliveryWithoutPdi = "CFG-MOD-008-0081";

    private const string LinePending = "Pending";

    private const string LineDelivered = "Delivered";

    private const string InvoicePosted = "Posted";

    private static readonly string[] CheckAnswers = { "OK", "Not OK", "N/A" };

    private readonly AppDbContext _context;

    // Gifts with a bike : a Pending gift given on / after the
    // delivery posts a voucher of its own (GFI)
    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    public BikeDeliveriesRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherPostingService posting)
    {
        _context = context;
        _numbers = numbers;
        _posting = posting;
    }

    private static DateOnly Today => DateOnly.FromDateTime(DateTime.Now);

    private static string Iso(DateOnly? date) =>
        date.HasValue ? date.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : string.Empty;

    private static string Clean(string? value) =>
        string.Join(" ", (value ?? string.Empty).Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries));

    private static string Limited(string? value, int max, string label)
    {
        string text = Clean(value);

        if (text.Length > max)
        {
            throw new InvalidOperationException($"{label} cannot be longer than {max} characters.");
        }

        return text;
    }

    private static DateOnly? ParseDate(string? text)
    {
        string value = (text ?? string.Empty).Trim();

        if (value.Length >= 10)
        {
            value = value.Substring(0, 10);
        }

        return DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date)
            ? date
            : null;
    }

    private async Task<bool> SwitchOnAsync(string code, bool fallback)
    {
        var row =
            await _context.Set<SystemConfigurationsEntity>().AsNoTracking()
                .Where(x => x.ConfigurationCode == code && !x.IsDeleted)
                .Select(x => new { x.IsEnabled })
                .FirstOrDefaultAsync();

        return row?.IsEnabled ?? fallback;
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
                ActivityDescription = description.Length > 1000 ? description.Substring(0, 1000) : description,
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }


    //===========================================================
    // Defaults
    //===========================================================

    public async Task<BikeDeliveryDefaultsDto> GetDefaultsAsync()
    {
        return new BikeDeliveryDefaultsDto
        {
            DeliveryWithoutPdi = await SwitchOnAsync(SwitchDeliveryWithoutPdi, false),
            DeliveryOnSale = await SwitchOnAsync(SwitchDeliveryOnSale, false),
            Today = Iso(Today),
            // HR Management : the active employees of the Service
            // Center wing only (owner, 2026-11-22) - the same list the
            // workshop picks its technicians from
            // (owner 2026-12-08) only the technicians : the people
            // whose designation has the Technician tick (Designation
            // page > Workshop Role). No name is matched. Nobody has
            // the tick yet : all of them, as before.
            Technicians =
                PdiTechnicians(await global::AppCore.Infrastructure.Repositories.ServiceOperations.Ws.TechnicianEmployeesAsync(_context))
                    .OrderBy(x => x.Name)
                    .Select(x => new BikeDeliveryPersonDto { Code = x.Code, Name = x.Name })
                    .ToList()
        };
    }

    // The people of the PDI box : the ones with the Technician tick
    // on their designation; none ticked : everybody of the list
    private static List<global::AppCore.Application.ServiceOperations.WsLookupDto> PdiTechnicians(
        List<global::AppCore.Application.ServiceOperations.WsLookupDto> people) =>
        people.Any(x => x.CanTechnician) ? people.Where(x => x.CanTechnician).ToList() : people;


    //===========================================================
    // List
    //===========================================================

    private static bool Matches(BikeDeliveryRowDto row, string search)
    {
        if (search.Length == 0)
        {
            return true;
        }

        return new[]
        {
            row.SalesInvoiceNo, row.CustomerName, row.CustomerPhone, row.ProductName,
            row.ModelName, row.ColorName, row.ChassisNo, row.EngineNo, row.DeliveryNo, row.Status
        }
        .Any(x => (x ?? string.Empty).Contains(search, StringComparison.OrdinalIgnoreCase));
    }

    public async Task<BikeDeliveryListDto> GetListAsync(long? branchId, string tab, string search)
    {
        string find = Clean(search);

        DateOnly today = Today;

        var pending =
            await
            (
                from l in _context.Set<SalesInvoicesMbLines>().AsNoTracking()
                join h in _context.Set<SalesInvoicesMb>().AsNoTracking() on l.SalesInvoiceId equals h.SalesInvoiceId
                where !h.IsDeleted
                      && h.Status == InvoicePosted
                      && l.DeliveryStatus == LinePending
                      && (l.MotorBikeUnitId ?? 0) > 0
                      && (branchId == null || h.BranchId == branchId)
                select new
                {
                    l.SalesInvoiceLineId,
                    l.ProductId,
                    l.ProductName,
                    l.ColorName,
                    l.ChassisNo,
                    l.EngineNo,
                    h.PublicId,
                    h.InvoiceNo,
                    h.InvoiceDate,
                    h.CustomerName,
                    h.CustomerPhone,
                    h.DueAmount,
                    h.PaymentTerm
                }
            )
            .ToListAsync();

        List<BikeDeliveries> delivered =
            await _context.Set<BikeDeliveries>().AsNoTracking()
                .Where(x => !x.IsDeleted && (branchId == null || x.BranchId == branchId))
                .OrderByDescending(x => x.DeliveryDate).ThenByDescending(x => x.BikeDeliveryId)
                .ToListAsync();

        List<long> productIds = pending.Select(x => x.ProductId).Distinct().ToList();

        HashSet<long> electric = await MotorBikePower.ElectricAsync(_context, productIds);

        var models =
            await
            (
                from b in _context.Set<MotorBikesEntity>().AsNoTracking()
                join s in _context.Set<AppCore.Domain.Entities.Settings.ProductSettings.ProductSubCategory>().AsNoTracking()
                    on b.ProductSubCategoryId equals s.ProductSubCategoryId
                join m in _context.Set<BikeModelsEntity>().AsNoTracking() on s.BikeModelId equals (long?)m.BikeModelId
                where productIds.Contains(b.MotorBikeId)
                select new { b.MotorBikeId, m.ModelName }
            )
            .ToListAsync();

        List<long> invoiceIds = delivered.Select(x => x.SalesInvoiceId).Distinct().ToList();

        var invoices =
            await _context.Set<SalesInvoicesMb>().AsNoTracking()
                .Where(x => invoiceIds.Contains(x.SalesInvoiceId))
                .Select(x => new { x.SalesInvoiceId, x.PublicId, x.DueAmount, x.PaymentTerm })
                .ToListAsync();

        List<BikeDeliveryRowDto> rows =
            pending
                .Select(x => new BikeDeliveryRowDto
                {
                    Key = "L" + x.SalesInvoiceLineId.ToString(CultureInfo.InvariantCulture),
                    Status = LinePending,
                    SalesInvoiceLineId = x.SalesInvoiceLineId,
                    InvoicePublicId = x.PublicId,
                    SalesInvoiceNo = x.InvoiceNo,
                    InvoiceDate = Iso(x.InvoiceDate),
                    CustomerName = x.CustomerName,
                    CustomerPhone = x.CustomerPhone,
                    ProductName = x.ProductName,
                    ModelName = models.FirstOrDefault(m => m.MotorBikeId == x.ProductId)?.ModelName ?? string.Empty,
                    ColorName = x.ColorName,
                    ChassisNo = x.ChassisNo,
                    EngineNo = x.EngineNo,
                    IsElectric = electric.Contains(x.ProductId),
                    DaysWaiting = Math.Max(0, today.DayNumber - x.InvoiceDate.DayNumber),
                    DueAmount = x.DueAmount,
                    PaymentTerm = x.PaymentTerm
                })
                .OrderBy(x => x.InvoiceDate).ThenBy(x => x.SalesInvoiceNo)
                .ToList();

        rows.AddRange(
            delivered.Select(x =>
            {
                var inv = invoices.FirstOrDefault(i => i.SalesInvoiceId == x.SalesInvoiceId);

                return new BikeDeliveryRowDto
                {
                    Key = x.PublicId.ToString(),
                    Status = x.Status,
                    SalesInvoiceLineId = x.SalesInvoiceLineId,
                    InvoicePublicId = inv?.PublicId,
                    SalesInvoiceNo = x.SalesInvoiceNo,
                    InvoiceDate = Iso(x.SalesInvoiceDate),
                    CustomerName = x.CustomerName,
                    CustomerPhone = x.CustomerPhone,
                    ProductName = x.ProductName,
                    ModelName = x.ModelName,
                    ColorName = x.ColorName,
                    ChassisNo = x.ChassisNo,
                    EngineNo = x.EngineNo,
                    IsElectric = x.IsElectric,
                    DaysWaiting = Math.Max(0, x.DeliveryDate.DayNumber - x.SalesInvoiceDate.DayNumber),
                    DueAmount = inv?.DueAmount ?? 0,
                    PaymentTerm = inv?.PaymentTerm ?? string.Empty,
                    DeliveryPublicId = x.PublicId,
                    DeliveryNo = x.DeliveryNo,
                    DeliveryDate = Iso(x.DeliveryDate),
                    HasPdi = x.PdiTemplateId != null
                };
            }));

        // Delivered bikes : the free accessories not handed over yet
        // (the bike came back on a return : none is owed any more)
        Dictionary<long, long> openLines =
            delivered
                .Where(x => x.Status == BikeDeliveryWriter.StatusDelivered && string.IsNullOrWhiteSpace(x.UndoReason))
                .GroupBy(x => x.SalesInvoiceLineId)
                .ToDictionary(g => g.Key, g => g.First().BranchId);

        List<long> openLineIds = openLines.Keys.ToList();

        List<BikeGiftIssues> owed =
            openLineIds.Count == 0
                ? new List<BikeGiftIssues>()
                : await _context.Set<BikeGiftIssues>().AsNoTracking()
                    .Where(x => openLineIds.Contains(x.SalesInvoiceLineId)
                                && x.Status != BikeGiftWriter.StatusCancelled
                                && x.GivenQuantity < x.Quantity)
                    .ToListAsync();

        Dictionary<(long, long), decimal> stock =
            await AccessoryStockAsync(owed.Where(x => x.Status == BikeGiftWriter.StatusPending).Select(x => x.AccessoryId).Distinct().ToList());

        foreach (BikeDeliveryRowDto row in rows.Where(x => x.Status == BikeDeliveryWriter.StatusDelivered && openLines.ContainsKey(x.SalesInvoiceLineId)))
        {
            long branch = openLines[row.SalesInvoiceLineId];

            List<BikeGiftIssues> own = owed.Where(x => x.SalesInvoiceLineId == row.SalesInvoiceLineId).ToList();

            row.AccessoriesPending = own.Count;

            row.AccessoriesReady =
                own.Count(x => x.Status == BikeGiftWriter.StatusIssued
                               || stock.GetValueOrDefault((branch, x.AccessoryId)) >= x.Quantity);
        }

        List<BikeDeliveryRowDto> found = rows.Where(x => Matches(x, find)).ToList();

        string wanted = (tab ?? string.Empty).Trim();

        return new BikeDeliveryListDto
        {
            // Pending (owner 2026-12-01) : a bike stays here until it is
            // fully cleared - the bike AND its free accessories. A
            // delivered bike with accessories still to hand over shows
            // here too (and stays under Delivered as well).
            Pending = found.Count(x => x.Status == LinePending || x.AccessoriesPending > 0),
            Delivered = found.Count(x => x.Status == BikeDeliveryWriter.StatusDelivered),
            Undone = found.Count(x => x.Status == BikeDeliveryWriter.StatusUndone),
            Accessories = found.Count(x => x.AccessoriesPending > 0),
            Rows = wanted.Length == 0 || wanted.Equals("All", StringComparison.OrdinalIgnoreCase)
                ? found
                : wanted.Equals(LinePending, StringComparison.OrdinalIgnoreCase)
                    ? found.Where(x => x.Status == LinePending || x.AccessoriesPending > 0).ToList()
                    : found.Where(x => x.Status.Equals(wanted, StringComparison.OrdinalIgnoreCase)).ToList()
        };
    }

    // On hand per (branch, accessory) : the stock tables say "AC"
    private async Task<Dictionary<(long, long), decimal>> AccessoryStockAsync(List<long> accessoryIds)
    {
        if (accessoryIds.Count == 0)
        {
            return new Dictionary<(long, long), decimal>();
        }

        var sums =
            await _context.Set<AppCore.Domain.Platform.Inventory.StockMovements>().AsNoTracking()
                .Where(x => x.ProductType == "AC"
                            && x.Bucket == "OnHand"
                            && x.WarehouseId != null
                            && accessoryIds.Contains(x.ProductId))
                .GroupBy(x => new { x.BranchId, x.ProductId })
                .Select(g => new { g.Key.BranchId, g.Key.ProductId, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync();

        return sums.ToDictionary(x => (x.BranchId, x.ProductId), x => Math.Max(x.Quantity, 0m));
    }


    //===========================================================
    // The bike of an invoice line
    //===========================================================

    private sealed class LineRow
    {
        public SalesInvoicesMbLines Line = null!;
        public SalesInvoicesMb Header = null!;
    }

    private async Task<LineRow> LineAsync(long lineId, bool track)
    {
        IQueryable<SalesInvoicesMbLines> lines = _context.Set<SalesInvoicesMbLines>();
        IQueryable<SalesInvoicesMb> heads = _context.Set<SalesInvoicesMb>();

        if (!track)
        {
            lines = lines.AsNoTracking();
            heads = heads.AsNoTracking();
        }

        SalesInvoicesMbLines line =
            await lines.FirstOrDefaultAsync(x => x.SalesInvoiceLineId == lineId)
            ?? throw new KeyNotFoundException("The sold bike (invoice line) was not found.");

        SalesInvoicesMb header =
            await heads.FirstOrDefaultAsync(x => x.SalesInvoiceId == line.SalesInvoiceId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The sales invoice of the bike was not found.");

        return new LineRow { Line = line, Header = header };
    }

    private async Task<BikeDeliveryBikeDto> BikeAsync(SalesInvoicesMb h, SalesInvoicesMbLines l)
    {
        BikeDeliveryWriter.BikeModelInfo info = await BikeDeliveryWriter.BikeModelAsync(_context, l.ProductId);

        string brand =
            info.BrandManagementId.HasValue
                ? await _context.Set<BrandManagementEntity>().AsNoTracking()
                    .Where(x => x.BrandManagementId == info.BrandManagementId.Value)
                    .Select(x => x.BrandName).FirstOrDefaultAsync() ?? string.Empty
                : string.Empty;

        string image =
            await _context.Set<MotorBikesEntity>().AsNoTracking()
                .Where(x => x.MotorBikeId == l.ProductId)
                .Select(x => x.ImagePath).FirstOrDefaultAsync() ?? string.Empty;

        HashSet<long> electric = await MotorBikePower.ElectricAsync(_context, new[] { l.ProductId });

        return new BikeDeliveryBikeDto
        {
            SalesInvoiceLineId = l.SalesInvoiceLineId,
            SalesInvoiceId = h.SalesInvoiceId,
            InvoicePublicId = h.PublicId,
            SalesInvoiceNo = h.InvoiceNo,
            InvoiceDate = Iso(h.InvoiceDate),
            BranchName = h.BranchName,
            CustomerCode = h.CustomerCode,
            CustomerName = h.CustomerName,
            CustomerPhone = h.CustomerPhone,
            CustomerAddress = h.CustomerAddress,
            ProductCode = l.ProductCode,
            ProductName = l.ProductName,
            ModelName = info.ModelName,
            BrandName = brand,
            ColorName = l.ColorName,
            ChassisNo = l.ChassisNo,
            EngineNo = l.EngineNo,
            ManufactureYear = l.ManufactureYear,
            IsElectric = electric.Contains(l.ProductId),
            ImagePath = image,
            InvoiceTotal = h.InvoiceTotal,
            DueAmount = h.DueAmount,
            PaymentTerm = h.PaymentTerm,
            SalesPersonName = h.SalesPersonName
        };
    }

    // The active template of a model
    private async Task<PdiTemplateDto?> TemplateOfAsync(long? modelId)
    {
        if (!modelId.HasValue)
        {
            return null;
        }

        long id = modelId.Value;

        PdiTemplates? template =
            await
            (
                from m in _context.Set<PdiTemplateModels>().AsNoTracking()
                join t in _context.Set<PdiTemplates>().AsNoTracking() on m.PdiTemplateId equals t.PdiTemplateId
                where m.BikeModelId == id && !t.IsDeleted && t.IsActive
                orderby t.PdiTemplateId
                select t
            )
            .FirstOrDefaultAsync();

        return template == null ? null : await AppCore.Infrastructure.Configurations.Settings.ServiceSettings.PdiTemplatesRepository.ReadAsync(_context, template);
    }

    // The gifts of the bike : the invoice's own gift records
    // (BikeGiftIssues : what it really owes, in stock or Pending,
    // given or not); an invoice from before those records shows
    // the Bike Accessory Schemes valid on its date for the model
    private async Task<List<BikeDeliveryAccessoryDto>> AccessoriesAsync(long salesInvoiceLineId, long? modelId, DateOnly date)
    {
        List<BikeGiftIssues> gifts =
            await _context
                .Set<BikeGiftIssues>()
                .AsNoTracking()
                .Where(x => x.SalesInvoiceLineId == salesInvoiceLineId && x.Status != BikeGiftWriter.StatusCancelled)
                .OrderBy(x => x.SchemeKind)
                .ThenBy(x => x.SchemeCode)
                .ThenBy(x => x.BikeGiftIssueId)
                .ToListAsync();

        if (gifts.Count > 0)
        {
            List<long> ids = gifts.Select(x => x.AccessoryId).Distinct().ToList();

            Dictionary<long, string> units =
                await _context
                    .Set<AccessoriesEntity>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.AccessoryId))
                    .ToDictionaryAsync(x => x.AccessoryId, x => x.Unit ?? string.Empty);

            List<long> laterIds =
                gifts.Where(x => x.AccessoryDeliveryId.HasValue).Select(x => x.AccessoryDeliveryId!.Value).Distinct().ToList();

            Dictionary<long, string> laterNos =
                laterIds.Count == 0
                    ? new Dictionary<long, string>()
                    : await _context.Set<BikeAccessoryDeliveries>().AsNoTracking()
                        .Where(x => laterIds.Contains(x.BikeAccessoryDeliveryId))
                        .ToDictionaryAsync(x => x.BikeAccessoryDeliveryId, x => x.DeliveryNo);

            return gifts
                .Select(
                    x =>
                        new BikeDeliveryAccessoryDto
                        {
                            AccessoryDeliveryNo = x.AccessoryDeliveryId.HasValue ? laterNos.GetValueOrDefault(x.AccessoryDeliveryId.Value) ?? string.Empty : string.Empty,
                            SchemeCode = x.SchemeCode,
                            SchemeName = x.SchemeName,
                            SchemeKind = x.SchemeKind,
                            ProductCode = x.ProductCode,
                            AccessoryName = x.ProductName,
                            Unit = units.GetValueOrDefault(x.AccessoryId) ?? string.Empty,
                            Quantity = (int)x.Quantity,
                            GiftStatus = x.Status,
                            Given = x.GivenQuantity >= x.Quantity && x.Quantity > 0m,
                            GivenDate = Iso(x.GivenDate)
                        })
                .ToList();
        }

        if (!modelId.HasValue)
        {
            return new List<BikeDeliveryAccessoryDto>();
        }

        long id = modelId.Value;

        var rows =
            await
            (
                from sm in _context.Set<SchemeModelsEntity>().AsNoTracking()
                join s in _context.Set<SchemesEntity>().AsNoTracking() on sm.BikeAccessorySchemeId equals s.BikeAccessorySchemeId
                join i in _context.Set<SchemeItemsEntity>().AsNoTracking() on s.BikeAccessorySchemeId equals i.BikeAccessorySchemeId
                join a in _context.Set<AccessoriesEntity>().AsNoTracking() on i.AccessoryId equals a.AccessoryId
                where sm.BikeModelId == id
                      && !s.IsDeleted && s.Status
                      && s.ValidFrom <= date
                      && (s.ValidTo == null || s.ValidTo >= date)
                orderby s.SchemeKind, s.SchemeCode, i.LineNo
                select new BikeDeliveryAccessoryDto
                {
                    SchemeCode = s.SchemeCode,
                    SchemeName = s.SchemeName,
                    SchemeKind = s.SchemeKind,
                    ProductCode = a.ProductCode,
                    AccessoryName = a.AccessoryName,
                    Unit = a.Unit,
                    Quantity = i.QuantityPerBike
                }
            )
            .ToListAsync();

        return rows;
    }

    public async Task<BikeDeliverySheetDto> GetSheetAsync(long salesInvoiceLineId, long? branchId)
    {
        LineRow row = await LineAsync(salesInvoiceLineId, false);

        CheckDeliverable(row, branchId);

        BikeDeliveryWriter.BikeModelInfo info = await BikeDeliveryWriter.BikeModelAsync(_context, row.Line.ProductId);

        return new BikeDeliverySheetDto
        {
            Bike = await BikeAsync(row.Header, row.Line),
            Template = await TemplateOfAsync(info.BikeModelId),
            Accessories = await AccessoriesAsync(row.Line.SalesInvoiceLineId, info.BikeModelId, row.Header.InvoiceDate),
            Defaults = await GetDefaultsAsync(),
            DeliveryBlock =
                await AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.WarrantyPartMissing
                    .ReasonAsync(_context, row.Line.MotorBikeUnitId ?? 0, row.Line.ChassisNo)
        };
    }

    private static void CheckDeliverable(LineRow row, long? branchId)
    {
        if (row.Header.Status != InvoicePosted)
        {
            throw new InvalidOperationException($"Sales invoice {row.Header.InvoiceNo} is {row.Header.Status}; only a posted invoice's bike can be delivered.");
        }

        if (branchId.HasValue && branchId.Value > 0 && row.Header.BranchId != branchId.Value)
        {
            throw new InvalidOperationException($"Sales invoice {row.Header.InvoiceNo} belongs to {row.Header.BranchName}. Switch to that branch to deliver the bike.");
        }

        if ((row.Line.MotorBikeUnitId ?? 0) <= 0)
        {
            throw new InvalidOperationException("This invoice line has no chassis.");
        }

        if (row.Line.DeliveryStatus != LinePending)
        {
            throw new InvalidOperationException($"Chassis {row.Line.ChassisNo} is {row.Line.DeliveryStatus}, not waiting for delivery.");
        }
    }


    //===========================================================
    // One saved delivery
    //===========================================================

    public async Task<BikeDeliveryDto> GetAsync(Guid publicId)
    {
        BikeDeliveries d =
            await _context.Set<BikeDeliveries>().AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike delivery was not found.");

        LineRow row = await LineAsync(d.SalesInvoiceLineId, false);

        BikeDeliveryBikeDto bike = await BikeAsync(row.Header, row.Line);

        // The delivery's own copy wins (the bike may change later)
        bike.ChassisNo = d.ChassisNo;
        bike.EngineNo = d.EngineNo;
        bike.ColorName = d.ColorName;
        bike.IsElectric = d.IsElectric;

        if (d.ModelName.Length > 0)
        {
            bike.ModelName = d.ModelName;
        }

        PdiTemplates? template =
            d.PdiTemplateId.HasValue
                ? await _context.Set<PdiTemplates>().AsNoTracking().FirstOrDefaultAsync(x => x.PdiTemplateId == d.PdiTemplateId.Value)
                : null;

        List<BikeDeliveryAnswerDto> answers =
            await _context.Set<BikeDeliveryAnswers>().AsNoTracking()
                .Where(x => x.BikeDeliveryId == d.BikeDeliveryId)
                .OrderBy(x => x.SectionOrder).ThenBy(x => x.ItemOrder)
                .Select(x => new BikeDeliveryAnswerDto
                {
                    SectionOrder = x.SectionOrder,
                    SectionTitle = x.SectionTitle,
                    SectionTitleBn = x.SectionTitleBn,
                    HasComments = x.HasComments,
                    ItemOrder = x.ItemOrder,
                    ItemText = x.ItemText,
                    ItemTextBn = x.ItemTextBn,
                    ItemType = x.ItemType,
                    Unit = x.Unit,
                    IsRequired = x.IsRequired,
                    Answer = x.Answer,
                    Remark = x.Remark,
                    TechnicianComment = x.TechnicianComment,
                    QcComment = x.QcComment
                })
                .ToListAsync();

        SalesWarrantyRecords? warranty =
            await _context.Set<SalesWarrantyRecords>().AsNoTracking()
                .Where(x => x.SourceType == BikeDeliveryWriter.SourceBikeDelivery && x.SourceId == d.BikeDeliveryId && !x.IsDeleted)
                .OrderByDescending(x => x.SalesWarrantyRecordId)
                .FirstOrDefaultAsync();

        BikeDeliveryWarrantyDto? warrantyDto = null;

        if (warranty != null)
        {
            List<BikeDeliveryWarrantyPartDto> parts =
                (await _context.Set<SalesWarrantyRecordParts>().AsNoTracking()
                    .Where(x => x.SalesWarrantyRecordId == warranty.SalesWarrantyRecordId)
                    .OrderBy(x => x.SalesWarrantyRecordPartId)
                    .ToListAsync())
                .Select(x => new BikeDeliveryWarrantyPartDto
                {
                    PartName = x.PartName,
                    ExpiryDate = Iso(x.ExpiryDate),
                    KmLimit = x.KmLimit,
                    Notes = x.Notes
                })
                .ToList();

            warrantyDto = new BikeDeliveryWarrantyDto
            {
                Code = warranty.Code,
                PolicyCode = warranty.PolicyCode,
                PolicyName = warranty.PolicyName,
                StartDate = Iso(warranty.StartDate),
                ExpiryDate = Iso(warranty.ExpiryDate),
                KmLimit = warranty.KmLimit,
                Status = warranty.Status,
                Parts = parts
            };
        }

        List<BikeDeliveryAccessoryDto> accessories =
            await AccessoriesAsync(d.SalesInvoiceLineId, d.BikeModelId, d.SalesInvoiceDate);

        return new BikeDeliveryDto
        {
            BikeDeliveryId = d.BikeDeliveryId,
            PublicId = d.PublicId,
            DeliveryNo = d.DeliveryNo,
            Status = d.Status,
            DeliveryDate = Iso(d.DeliveryDate),
            ReceivedBy = d.ReceivedBy,
            ReceiverName = d.ReceiverName,
            ReceiverPhone = d.ReceiverPhone,
            OdometerKm = d.OdometerKm,
            Remarks = d.Remarks,
            PdiTemplateCode = d.PdiTemplateCode,
            PdiTemplateName = d.PdiTemplateName,
            SheetTitle = template?.SheetTitle ?? string.Empty,
            SheetTitleBn = template?.SheetTitleBn ?? string.Empty,
            FooterNote = template?.FooterNote ?? string.Empty,
            FooterNoteBn = template?.FooterNoteBn ?? string.Empty,
            PdiDate = Iso(d.PdiDate),
            TechnicianName = d.TechnicianName,
            ProblemsFound = d.ProblemsFound,
            PdiRemarks = d.PdiRemarks,
            UndoReason = d.UndoReason,
            UndoneDate = d.UndoneDate.HasValue ? d.UndoneDate.Value.ToLocalTime().ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture) : string.Empty,
            CreatedDate = d.CreatedDate.ToLocalTime().ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
            Bike = bike,
            Answers = answers,
            Accessories = accessories,
            Warranty = warrantyDto,
            CanGiveGifts =
                d.Status == BikeDeliveryWriter.StatusDelivered
                && string.IsNullOrWhiteSpace(d.UndoReason)
                && accessories.Any(x => x.GiftStatus.Length > 0 && !x.Given),
            AccessoryDeliveries = await AccessoryDeliveryRefsAsync(d.BikeDeliveryId)
        };
    }

    private async Task<List<BikeAccessoryDeliveryRefDto>> AccessoryDeliveryRefsAsync(long bikeDeliveryId)
    {
        List<BikeAccessoryDeliveries> heads =
            await _context.Set<BikeAccessoryDeliveries>().AsNoTracking()
                .Where(x => x.BikeDeliveryId == bikeDeliveryId)
                .OrderBy(x => x.BikeAccessoryDeliveryId)
                .ToListAsync();

        if (heads.Count == 0)
        {
            return new List<BikeAccessoryDeliveryRefDto>();
        }

        List<long> ids = heads.Select(x => x.BikeAccessoryDeliveryId).ToList();

        var counts =
            await _context.Set<BikeGiftIssues>().AsNoTracking()
                .Where(x => x.AccessoryDeliveryId != null && ids.Contains(x.AccessoryDeliveryId.Value))
                .GroupBy(x => x.AccessoryDeliveryId!.Value)
                .Select(g => new { Id = g.Key, Count = g.Count() })
                .ToListAsync();

        // (a hand-over taken back by an undone delivery has no item)
        return heads
            .Select(x => new BikeAccessoryDeliveryRefDto
            {
                PublicId = x.PublicId,
                DeliveryNo = x.DeliveryNo,
                DeliveryDate = Iso(x.DeliveryDate),
                Items = counts.FirstOrDefault(c => c.Id == x.BikeAccessoryDeliveryId)?.Count ?? 0
            })
            .Where(x => x.Items > 0)
            .ToList();
    }


    //===========================================================
    // Save (final)
    //===========================================================

    private static List<BikeDeliveryAnswers> CheckSheet(PdiTemplateDto template, SaveBikeDeliveryDto dto)
    {
        List<BikeDeliveryAnswers> answers = new();

        Dictionary<(int, int), SaveBikeDeliveryAnswerDto> given =
            (dto.Answers ?? new())
                .GroupBy(x => (x.SectionIndex, x.ItemIndex))
                .ToDictionary(g => g.Key, g => g.Last());

        for (int s = 0; s < template.Sections.Count; s++)
        {
            PdiTemplateSectionDto section = template.Sections[s];

            for (int i = 0; i < section.Items.Count; i++)
            {
                PdiTemplateItemDto item = section.Items[i];

                given.TryGetValue((s, i), out SaveBikeDeliveryAnswerDto? a);

                string answer = Clean(a?.Answer);
                string remark = Limited(a?.Remark, 500, $"Remark of \"{item.Text}\"");
                string label = $"\"{item.Text}\" ({section.Title})";

                if (item.ItemType == "Check")
                {
                    string? match = CheckAnswers.FirstOrDefault(x => string.Equals(x, answer, StringComparison.OrdinalIgnoreCase));

                    if (answer.Length > 0 && match == null)
                    {
                        throw new InvalidOperationException($"{label} : the answer must be OK, Not OK or N/A.");
                    }

                    answer = match ?? string.Empty;

                    if (answer == "Not OK" && remark.Length == 0)
                    {
                        throw new InvalidOperationException($"{label} is Not OK : write a remark (what is wrong / what was agreed).");
                    }
                }
                else if (item.ItemType == "Reading")
                {
                    if (answer.Length > 0 && !decimal.TryParse(answer, NumberStyles.Number, CultureInfo.InvariantCulture, out _))
                    {
                        throw new InvalidOperationException($"{label} : the reading must be a number.");
                    }
                }

                if (answer.Length > 200)
                {
                    throw new InvalidOperationException($"{label} : the answer is too long.");
                }

                if (item.IsRequired && answer.Length == 0)
                {
                    throw new InvalidOperationException($"{label} is not filled. Fill every item of the PDI sheet.");
                }

                answers.Add(new BikeDeliveryAnswers
                {
                    SectionOrder = s + 1,
                    SectionTitle = section.Title,
                    SectionTitleBn = section.TitleBn,
                    HasComments = section.HasComments,
                    ItemOrder = i + 1,
                    ItemText = item.Text,
                    ItemTextBn = item.TextBn,
                    ItemType = item.ItemType,
                    Unit = item.Unit,
                    IsRequired = item.IsRequired,
                    Answer = answer,
                    Remark = remark,
                    TechnicianComment = section.HasComments ? Limited(a?.TechnicianComment, 500, $"Technician's comment of \"{item.Text}\"") : string.Empty,
                    QcComment = section.HasComments ? Limited(a?.QcComment, 500, $"QC In-charge's comment of \"{item.Text}\"") : string.Empty
                });
            }
        }

        return answers;
    }

    public async Task<BikeDeliveryDto> CreateAsync(SaveBikeDeliveryDto dto, long? branchId, long userId)
    {
        if (dto.SalesInvoiceLineId <= 0)
        {
            throw new InvalidOperationException("Pick the sold bike to deliver.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // One delivery at a time per invoice line
        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"SalesInvoicesMbLines\" WHERE \"SalesInvoiceLineId\" = {0} FOR UPDATE",
            dto.SalesInvoiceLineId);

        LineRow row = await LineAsync(dto.SalesInvoiceLineId, true);

        CheckDeliverable(row, branchId);

        // Sales Warranty : a bike that gave a part to another bike is
        // not handed over while the part is missing (owner 2026-12-31)
        await AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.WarrantyPartMissing
            .RequireCompleteAsync(_context, row.Line.MotorBikeUnitId ?? 0, row.Line.ChassisNo);

        DateOnly date =
            ParseDate(dto.DeliveryDate)
            ?? throw new InvalidOperationException("Delivery Date is required (a valid date).");

        if (date < row.Header.InvoiceDate)
        {
            throw new InvalidOperationException($"Delivery Date cannot be before the invoice date ({row.Header.InvoiceDate:dd-MMM-yyyy}).");
        }

        if (date > Today)
        {
            throw new InvalidOperationException("Delivery Date cannot be in the future.");
        }

        string receivedBy =
            string.Equals((dto.ReceivedBy ?? string.Empty).Trim(), "Nominee", StringComparison.OrdinalIgnoreCase) ? "Nominee" : "Customer";

        string receiverName = Limited(dto.ReceiverName, 150, "Received by (name)");
        string receiverPhone = Regex.Replace(dto.ReceiverPhone ?? string.Empty, "[^0-9]", string.Empty);

        if (receivedBy == "Nominee")
        {
            if (receiverName.Length == 0)
            {
                throw new InvalidOperationException("Write the nominee's name.");
            }

            if (!Regex.IsMatch(receiverPhone, "^01[0-9]{9}$"))
            {
                throw new InvalidOperationException("The nominee's phone must be 11 digits starting 01.");
            }
        }
        else
        {
            receiverName = row.Header.CustomerName;
            receiverPhone = row.Header.CustomerPhone;
        }

        bool withoutPdi = await SwitchOnAsync(SwitchDeliveryWithoutPdi, false);

        BikeDeliveryWriter.BikeModelInfo info = await BikeDeliveryWriter.BikeModelAsync(_context, row.Line.ProductId);

        PdiTemplateDto? template = await TemplateOfAsync(info.BikeModelId);

        bool anyAnswer =
            (dto.Answers ?? new()).Any(x => Clean(x.Answer).Length > 0)
            || Clean(dto.TechnicianName).Length > 0;

        bool usePdi = template != null && (!withoutPdi || anyAnswer);

        if (!withoutPdi && template == null)
        {
            throw new InvalidOperationException(
                $"Model {(info.ModelName.Length > 0 ? info.ModelName : row.Line.ProductName)} has no PDI template. Add it on Settings > Service Settings > PDI Templates (or turn ON \"Delivery without PDI\").");
        }

        List<BikeDeliveryAnswers> answers = new();
        DateOnly? pdiDate = null;
        string technician = string.Empty;

        if (usePdi)
        {
            technician = Limited(dto.TechnicianName, 150, "Technician Name");

            if (technician.Length == 0)
            {
                throw new InvalidOperationException("Write the Technician's name (PDI sheet).");
            }

            pdiDate = ParseDate(dto.PdiDate) ?? date;

            if (pdiDate > date)
            {
                throw new InvalidOperationException("PDI Date cannot be after the Delivery Date.");
            }

            answers = CheckSheet(template!, dto);
        }

        HashSet<long> electric = await MotorBikePower.ElectricAsync(_context, new[] { row.Line.ProductId });

        DateTime now = DateTime.UtcNow;

        BikeDeliveries delivery =
            new()
            {
                DeliveryNo = await BikeDeliveryWriter.NextDeliveryNoAsync(_context),
                BranchId = row.Header.BranchId,
                BranchName = row.Header.BranchName,
                SalesInvoiceId = row.Header.SalesInvoiceId,
                SalesInvoiceNo = row.Header.InvoiceNo,
                SalesInvoiceDate = row.Header.InvoiceDate,
                SalesInvoiceLineId = row.Line.SalesInvoiceLineId,
                CustomerId = row.Header.CustomerId,
                CustomerCode = row.Header.CustomerCode,
                CustomerName = row.Header.CustomerName,
                CustomerPhone = row.Header.CustomerPhone,
                ProductId = row.Line.ProductId,
                ProductCode = row.Line.ProductCode,
                ProductName = row.Line.ProductName,
                BikeModelId = info.BikeModelId,
                ModelName = info.ModelName,
                MotorBikeUnitId = row.Line.MotorBikeUnitId,
                ChassisNo = row.Line.ChassisNo,
                EngineNo = row.Line.EngineNo,
                ColorName = row.Line.ColorName,
                IsElectric = electric.Contains(row.Line.ProductId),
                DeliveryDate = date,
                ReceivedBy = receivedBy,
                ReceiverName = receiverName.Length > 150 ? receiverName.Substring(0, 150) : receiverName,
                ReceiverPhone = receiverPhone.Length > 20 ? receiverPhone.Substring(0, 20) : receiverPhone,
                OdometerKm = 0,
                Remarks = Limited(dto.Remarks, 1000, "Remarks"),
                PdiTemplateId = usePdi ? template!.PdiTemplateId : null,
                PdiTemplateCode = usePdi ? template!.Code : string.Empty,
                PdiTemplateName = usePdi ? template!.Name : string.Empty,
                PdiDate = pdiDate,
                TechnicianName = technician,
                ProblemsFound = usePdi ? Limited(dto.ProblemsFound, 2000, "Problems found at delivery") : string.Empty,
                PdiRemarks = usePdi ? Limited(dto.PdiRemarks, 1000, "PDI Remarks") : string.Empty,
                Status = BikeDeliveryWriter.StatusDelivered,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = now
            };

        _context.Set<BikeDeliveries>().Add(delivery);

        await _context.SaveChangesAsync();

        foreach (BikeDeliveryAnswers answer in answers)
        {
            answer.BikeDeliveryId = delivery.BikeDeliveryId;
            _context.Set<BikeDeliveryAnswers>().Add(answer);
        }

        row.Line.DeliveryStatus = LineDelivered;
        row.Line.DeliveredDate = date;

        // The membership given with this bike starts today (owner
        // 2026-12-04) : Active when its fee is settled
        await MembershipSaleLink.DeliveredAsync(_context, row.Line.SalesInvoiceLineId, date, userId);

        SalesWarrantyRecords? warranty = await BikeDeliveryWriter.CreateWarrantyAsync(_context, delivery, userId, now);

        // Gifts with the bike : handed over now; a gift that was
        // Pending goes out of stock now when the branch has it
        BikeGiftWriter.GiveResult gifts =
            await BikeGiftWriter.GiveForDeliveryAsync(
                _context,
                _numbers,
                _posting,
                row.Header,
                row.Line.SalesInvoiceLineId,
                delivery.BikeDeliveryId,
                date,
                userId,
                now);

        int notOk = answers.Count(x => x.Answer == "Not OK");

        AddHistory(
            delivery.BikeDeliveryId,
            "Create",
            "Bike Delivered",
            $"{delivery.DeliveryNo} : chassis {delivery.ChassisNo}, invoice {delivery.SalesInvoiceNo}, {delivery.CustomerName}. "
                + (usePdi ? $"PDI {delivery.PdiTemplateCode} by {technician}{(notOk > 0 ? $", {notOk} Not OK" : string.Empty)}. " : "Without PDI. ")
                + (warranty != null ? $"Warranty {warranty.Code} until {Iso(warranty.ExpiryDate)}." : "No warranty policy on that date.")
                + (gifts.Given > 0 ? $" Gifts given : {gifts.Given}." : string.Empty)
                + (gifts.Pending > 0 ? $" Gifts pending (no stock) : {gifts.Pending}." : string.Empty),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(delivery.PublicId);
    }


    //===========================================================
    // Undo (admin)
    //===========================================================

    public async Task UndoAsync(Guid publicId, string reason, long userId)
    {
        string why = Limited(reason, 500, "Reason");

        if (why.Length == 0)
        {
            throw new InvalidOperationException("Write the reason for undoing the delivery.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        BikeDeliveries d =
            await _context.Set<BikeDeliveries>().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike delivery was not found.");

        if (d.Status != BikeDeliveryWriter.StatusDelivered)
        {
            throw new InvalidOperationException($"Delivery {d.DeliveryNo} is already {d.Status}.");
        }

        // Delivered with a reason = the bike came back on a sales
        // return : the delivery stays as it happened
        if (!string.IsNullOrWhiteSpace(d.UndoReason))
        {
            throw new InvalidOperationException($"Delivery {d.DeliveryNo} : the bike was returned ({d.UndoReason}). It cannot be undone.");
        }

        LineRow row = await LineAsync(d.SalesInvoiceLineId, true);

        if (row.Header.Status != InvoicePosted)
        {
            throw new InvalidOperationException($"Sales invoice {row.Header.InvoiceNo} is {row.Header.Status}; the delivery cannot be undone.");
        }

        DateTime now = DateTime.UtcNow;

        d.Status = BikeDeliveryWriter.StatusUndone;
        d.UndoneBy = userId;
        d.UndoneDate = now;
        d.UndoReason = why;
        d.ModifiedBy = userId;
        d.ModifiedDate = now;

        row.Line.DeliveryStatus = LinePending;
        row.Line.DeliveredDate = null;

        // The membership given with this bike waits again
        await MembershipSaleLink.UndeliveredAsync(_context, row.Line.SalesInvoiceLineId, userId);

        await BikeDeliveryWriter.VoidWarrantyAsync(_context, d.BikeDeliveryId, $"Delivery {d.DeliveryNo} undone : {why}", userId, now);

        // The gifts are not handed over any more (still out of
        // stock for the invoice : given again with the next delivery)
        await BikeGiftWriter.UngiveForDeliveryAsync(_context, d.BikeDeliveryId, userId, now);

        AddHistory(d.BikeDeliveryId, "Undo", "Delivery Undone", $"{d.DeliveryNo} : chassis {d.ChassisNo} back to Pending. Reason : {why}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    //===========================================================
    // Give Pending Gifts : a gift the showroom did not have at the
    // delivery, given now (dated today)
    //===========================================================

    public async Task<BikeDeliveryDto> GiveGiftsAsync(Guid publicId, long userId)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        BikeDeliveries d =
            await _context.Set<BikeDeliveries>().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike delivery was not found.");

        if (d.Status != BikeDeliveryWriter.StatusDelivered)
        {
            throw new InvalidOperationException($"Delivery {d.DeliveryNo} is {d.Status}; its gifts cannot be given.");
        }

        if (!string.IsNullOrWhiteSpace(d.UndoReason))
        {
            throw new InvalidOperationException($"Delivery {d.DeliveryNo} : the bike was returned ({d.UndoReason}). No gift is given now.");
        }

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"SalesInvoicesMbLines\" WHERE \"SalesInvoiceLineId\" = {0} FOR UPDATE",
            d.SalesInvoiceLineId);

        LineRow row = await LineAsync(d.SalesInvoiceLineId, true);

        if (row.Header.Status != InvoicePosted)
        {
            throw new InvalidOperationException($"Sales invoice {row.Header.InvoiceNo} is {row.Header.Status}; its gifts cannot be given.");
        }

        DateTime now = DateTime.UtcNow;

        BikeGiftWriter.GiveResult gifts =
            await BikeGiftWriter.GiveForDeliveryAsync(
                _context,
                _numbers,
                _posting,
                row.Header,
                d.SalesInvoiceLineId,
                d.BikeDeliveryId,
                Today,
                userId,
                now);

        if (gifts.Given == 0)
        {
            throw new InvalidOperationException(
                gifts.Pending > 0
                    ? "The branch still has no stock of the pending gift. Receive or transfer the stock first."
                    : "This bike has no gift waiting to be given.");
        }

        AddHistory(
            d.BikeDeliveryId,
            "Update",
            "Pending Gifts Given",
            $"{d.DeliveryNo} : {gifts.Given} gift(s) given."
                + (gifts.VoucherNo.Length > 0 ? $" Voucher {gifts.VoucherNo}." : string.Empty)
                + (gifts.Pending > 0 ? $" Still pending : {gifts.Pending}." : string.Empty),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(publicId);
    }


    //===========================================================
    // Accessories Delivery (owner 2026-12-01) : the free
    // accessories that were Pending when the bike was delivered
    // are handed over under control - chosen item by item, with a
    // date and the receiver. Every hand-over is a record of its own
    // (ADL-000001) with its own challan.
    //===========================================================

    private async Task<BikeDeliveries> DeliveredAsync(Guid publicId, bool track)
    {
        IQueryable<BikeDeliveries> set = _context.Set<BikeDeliveries>();

        if (!track)
        {
            set = set.AsNoTracking();
        }

        BikeDeliveries d =
            await set.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike delivery was not found.");

        if (d.Status != BikeDeliveryWriter.StatusDelivered)
        {
            throw new InvalidOperationException($"Delivery {d.DeliveryNo} is {d.Status}; its accessories cannot be delivered.");
        }

        if (!string.IsNullOrWhiteSpace(d.UndoReason))
        {
            throw new InvalidOperationException($"Delivery {d.DeliveryNo} : the bike was returned ({d.UndoReason}). No accessory is delivered now.");
        }

        return d;
    }

    public async Task<BikeAccessorySheetDto> GetAccessorySheetAsync(Guid publicId)
    {
        BikeDeliveries d = await DeliveredAsync(publicId, false);

        LineRow row = await LineAsync(d.SalesInvoiceLineId, false);

        List<BikeGiftIssues> gifts =
            await _context.Set<BikeGiftIssues>().AsNoTracking()
                .Where(x => x.SalesInvoiceLineId == d.SalesInvoiceLineId
                            && x.Status != BikeGiftWriter.StatusCancelled
                            && x.GivenQuantity < x.Quantity)
                .OrderBy(x => x.SchemeKind).ThenBy(x => x.SchemeCode).ThenBy(x => x.BikeGiftIssueId)
                .ToListAsync();

        List<long> ids = gifts.Select(x => x.AccessoryId).Distinct().ToList();

        Dictionary<long, string> units =
            await _context.Set<AccessoriesEntity>().AsNoTracking()
                .Where(x => ids.Contains(x.AccessoryId))
                .ToDictionaryAsync(x => x.AccessoryId, x => x.Unit ?? string.Empty);

        Dictionary<(long, long), decimal> stock = await AccessoryStockAsync(ids);

        return new BikeAccessorySheetDto
        {
            DeliveryPublicId = d.PublicId,
            DeliveryNo = d.DeliveryNo,
            BikeDeliveryDate = Iso(d.DeliveryDate),
            Today = Iso(Today),
            Bike = await BikeAsync(row.Header, row.Line),
            Rows = gifts
                .Select(x => new BikeAccessorySheetRowDto
                {
                    BikeGiftIssueId = x.BikeGiftIssueId,
                    SchemeCode = x.SchemeCode,
                    SchemeKind = x.SchemeKind,
                    ProductCode = x.ProductCode,
                    AccessoryName = x.ProductName,
                    Unit = units.GetValueOrDefault(x.AccessoryId) ?? string.Empty,
                    AccessoryId = x.AccessoryId,
                    Quantity = x.Quantity,
                    OnHand = stock.GetValueOrDefault((d.BranchId, x.AccessoryId)),
                    Reserved = x.Status == BikeGiftWriter.StatusIssued
                })
                .ToList()
        };
    }

    public async Task<BikeAccessoryDeliveryDto> GiveAccessoriesAsync(Guid publicId, GiveBikeAccessoriesDto dto, long userId)
    {
        List<long> chosen =
            (dto.GiftIssueIds ?? new List<long>()).Where(x => x > 0).Distinct().ToList();

        if (chosen.Count == 0)
        {
            throw new InvalidOperationException("Tick at least one accessory to deliver.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        BikeDeliveries d = await DeliveredAsync(publicId, true);

        DateOnly date =
            ParseDate(dto.DeliveryDate)
            ?? throw new InvalidOperationException("The delivery date is required.");

        if (date > Today)
        {
            throw new InvalidOperationException("The delivery date cannot be after today.");
        }

        if (date < d.DeliveryDate)
        {
            throw new InvalidOperationException($"The delivery date cannot be before the bike's delivery ({d.DeliveryDate:dd-MMM-yyyy}).");
        }

        string receivedBy =
            string.Equals(Clean(dto.ReceivedBy), "Nominee", StringComparison.OrdinalIgnoreCase) ? "Nominee" : "Customer";

        string receiverName = Limited(dto.ReceiverName, 150, "Receiver's name");

        string receiverPhone = Limited(dto.ReceiverPhone, 20, "Receiver's phone");

        if (receivedBy == "Customer")
        {
            receiverName = d.CustomerName;
            receiverPhone = d.CustomerPhone;
        }
        else if (receiverName.Length == 0 || receiverPhone.Length == 0)
        {
            throw new InvalidOperationException("Nominee : the receiver's name and phone are required.");
        }

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"SalesInvoicesMbLines\" WHERE \"SalesInvoiceLineId\" = {0} FOR UPDATE",
            d.SalesInvoiceLineId);

        LineRow row = await LineAsync(d.SalesInvoiceLineId, true);

        if (row.Header.Status != InvoicePosted)
        {
            throw new InvalidOperationException($"Sales invoice {row.Header.InvoiceNo} is {row.Header.Status}; its accessories cannot be delivered.");
        }

        DateTime now = DateTime.UtcNow;

        // (the number : ADL-000001, next after the highest)
        List<string> codes =
            await _context.Set<BikeAccessoryDeliveries>().AsNoTracking().Select(x => x.DeliveryNo).ToListAsync();

        int last =
            codes
                .Select(x => x.StartsWith("ADL-", StringComparison.OrdinalIgnoreCase) && int.TryParse(x.Substring(4), out int n) ? n : 0)
                .DefaultIfEmpty(0)
                .Max();

        BikeAccessoryDeliveries head =
            new()
            {
                PublicId = Guid.NewGuid(),
                DeliveryNo = "ADL-" + (last + 1).ToString("000000", CultureInfo.InvariantCulture),
                DeliveryDate = date,
                BranchId = d.BranchId,
                BikeDeliveryId = d.BikeDeliveryId,
                SalesInvoiceId = d.SalesInvoiceId,
                SalesInvoiceNo = d.SalesInvoiceNo,
                SalesInvoiceLineId = d.SalesInvoiceLineId,
                ReceivedBy = receivedBy,
                ReceiverName = receiverName,
                ReceiverPhone = receiverPhone,
                Remarks = Limited(dto.Remarks, 1000, "Remarks"),
                CreatedBy = userId,
                CreatedDate = now
            };

        _context.Set<BikeAccessoryDeliveries>().Add(head);

        // (its id goes on the gift rows)
        await _context.SaveChangesAsync();

        BikeGiftWriter.GiveResult gifts =
            await BikeGiftWriter.GiveSelectedAsync(
                _context,
                _numbers,
                _posting,
                row.Header,
                d.SalesInvoiceLineId,
                d.BikeDeliveryId,
                head.BikeAccessoryDeliveryId,
                chosen,
                date,
                userId,
                now);

        if (gifts.Given == 0)
        {
            throw new InvalidOperationException("None of the chosen accessories is waiting any more. Open the list again.");
        }

        head.VoucherNo = gifts.VoucherNo;

        AddHistory(
            d.BikeDeliveryId,
            "Update",
            "Accessories Delivered",
            $"{head.DeliveryNo} ({date:dd-MMM-yyyy}) with {d.DeliveryNo} : {gifts.Given} accessory item(s) delivered to {receiverName}."
                + (gifts.VoucherNo.Length > 0 ? $" Voucher {gifts.VoucherNo}." : string.Empty)
                + (gifts.Pending > 0 ? $" Still pending : {gifts.Pending}." : string.Empty),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAccessoryDeliveryAsync(head.PublicId);
    }

    public async Task<BikeAccessoryDeliveryDto> GetAccessoryDeliveryAsync(Guid publicId)
    {
        BikeAccessoryDeliveries head =
            await _context.Set<BikeAccessoryDeliveries>().AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The accessories delivery was not found.");

        BikeDeliveries d =
            await _context.Set<BikeDeliveries>().AsNoTracking().FirstOrDefaultAsync(x => x.BikeDeliveryId == head.BikeDeliveryId)
            ?? throw new KeyNotFoundException("The bike delivery of this accessories delivery was not found.");

        LineRow row = await LineAsync(head.SalesInvoiceLineId, false);

        List<BikeGiftIssues> gifts =
            await _context.Set<BikeGiftIssues>().AsNoTracking()
                .Where(x => x.SalesInvoiceLineId == head.SalesInvoiceLineId && x.Status != BikeGiftWriter.StatusCancelled)
                .OrderBy(x => x.SchemeKind).ThenBy(x => x.SchemeCode).ThenBy(x => x.BikeGiftIssueId)
                .ToListAsync();

        List<long> ids = gifts.Select(x => x.AccessoryId).Distinct().ToList();

        Dictionary<long, string> units =
            await _context.Set<AccessoriesEntity>().AsNoTracking()
                .Where(x => ids.Contains(x.AccessoryId))
                .ToDictionaryAsync(x => x.AccessoryId, x => x.Unit ?? string.Empty);

        BikeDeliveryAccessoryDto Map(BikeGiftIssues x) =>
            new()
            {
                SchemeCode = x.SchemeCode,
                SchemeName = x.SchemeName,
                SchemeKind = x.SchemeKind,
                ProductCode = x.ProductCode,
                AccessoryName = x.ProductName,
                Unit = units.GetValueOrDefault(x.AccessoryId) ?? string.Empty,
                Quantity = (int)x.Quantity,
                GiftStatus = x.Status,
                Given = x.GivenQuantity >= x.Quantity && x.Quantity > 0m,
                GivenDate = Iso(x.GivenDate),
                AccessoryDeliveryNo = x.AccessoryDeliveryId == head.BikeAccessoryDeliveryId ? head.DeliveryNo : string.Empty
            };

        return new BikeAccessoryDeliveryDto
        {
            PublicId = head.PublicId,
            DeliveryNo = head.DeliveryNo,
            DeliveryDate = Iso(head.DeliveryDate),
            ReceivedBy = head.ReceivedBy,
            ReceiverName = head.ReceiverName,
            ReceiverPhone = head.ReceiverPhone,
            Remarks = head.Remarks,
            VoucherNo = head.VoucherNo,
            BikeDeliveryNo = d.DeliveryNo,
            BikeDeliveryDate = Iso(d.DeliveryDate),
            Bike = await BikeAsync(row.Header, row.Line),
            Items = gifts.Where(x => x.AccessoryDeliveryId == head.BikeAccessoryDeliveryId).Select(Map).ToList(),
            StillPending = gifts.Where(x => x.GivenQuantity < x.Quantity).Select(Map).ToList()
        };
    }
}
