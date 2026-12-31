//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using Npgsql;

using AppCore.Application.Procurement.PurchaseAnalysis;

using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.Procurement.PurchaseAnalysis;


//===============================================================
// Lifting repository (Procurement > Purchase Analysis; owner
// 2026-12-08, list / form redesign). Hand-written, NO Code Sync.
//
// Tables (Database/Lifting_Engine.sql; no entity, plain SQL) :
//   Liftings        one target year of a brand + distributor /
//                   supplier, or of a service centre
//   LiftingLines    its months (model / segment split)
//   LiftingHistory  every change (who, when, old -> new)
//
// Target year = 12 months from the start month (the
// distributor's year; not the company's financial year).
// Two liftings of the same brand + supplier / centre cannot
// share a month.
//
// Actual = POSTED purchases less POSTED purchase returns of the
// page type, by the purchase / return date; value = line total.
//   MB  units = quantity + free quantity ; per brand : every
//       supplier counts (the distributor is for reference).
//       Brand : MotorBikes -> ProductSubCategories.BikeModelId ->
//       BikeModels.BrandManagementId (else the category's)
//   SP  brand + supplier, or the service centre (branch) with
//       spare parts / lubricant (category type Lubricants) apart
//   AC  brand + supplier
//===============================================================

public class LiftingRepository
    : ILiftingRepository
{
    private readonly AppDbContext _context;

    private const string PageMotorBikes = "MB";

    private const string PageSpareParts = "SP";

    private const string PageAccessories = "AC";

    private const string StatusPosted = "Posted";

    private const string KindMotorBike = "MotorBike";

    private const string SegmentParts = "SP";

    private const string SegmentLubricant = "LUB";

    public LiftingRepository
    (
        AppDbContext context
    )
    {
        _context = context;
    }


    //===========================================================
    // Plain rows read with SqlQuery (column names = property names)
    //===========================================================

    private sealed class BrandRow
    {
        public long BrandId { get; set; }

        public string BrandCode { get; set; } = string.Empty;

        public string BrandName { get; set; } = string.Empty;

        public string SupplierCode { get; set; } = string.Empty;

        public string SupplierName { get; set; } = string.Empty;
    }

    private sealed class ModelRow
    {
        public long BrandId { get; set; }

        public long ModelId { get; set; }

        public string ModelName { get; set; } = string.Empty;
    }

    private sealed class SupplierRow
    {
        public string SupplierCode { get; set; } = string.Empty;

        public string SupplierName { get; set; } = string.Empty;

        public string SupplyType { get; set; } = string.Empty;

        public long BrandId { get; set; }

        public bool IsActive { get; set; }
    }

    private sealed class CentreRow
    {
        public long BranchId { get; set; }

        public string BranchName { get; set; } = string.Empty;
    }

    private sealed class HeadRow
    {
        public long LiftingId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string LiftingNo { get; set; } = string.Empty;

        public string TargetKind { get; set; } = string.Empty;

        public long BrandId { get; set; }

        public string SupplierCode { get; set; } = string.Empty;

        public long BranchId { get; set; }

        public DateOnly StartMonth { get; set; }

        public string Remarks { get; set; } = string.Empty;

        public DateTime? CreatedDate { get; set; }

        public DateTime? ModifiedDate { get; set; }
    }

    private sealed class LineRow
    {
        public long LiftingId { get; set; }

        public long ModelId { get; set; }

        public string Segment { get; set; } = string.Empty;

        public DateOnly MonthStart { get; set; }

        public decimal Qty { get; set; }

        public decimal Amount { get; set; }
    }

    private sealed class ActualRow
    {
        public long BrandId { get; set; }

        public long ModelId { get; set; }

        public long BranchId { get; set; }

        public string Segment { get; set; } = string.Empty;

        public string SupplierCode { get; set; } = string.Empty;

        public DateOnly MonthStart { get; set; }

        public decimal Qty { get; set; }

        public decimal Amount { get; set; }
    }

    private sealed class ExistsRow
    {
        public bool Value { get; set; }
    }

    private sealed class NumberRow
    {
        public long Value { get; set; }
    }

    // the most recently deleted lifting of a page
    private sealed class DeletedRow
    {
        public long LiftingId { get; set; }
        public string LiftingNo { get; set; } = string.Empty;
        public string TargetKind { get; set; } = string.Empty;
        public long BrandId { get; set; }
        public string SupplierCode { get; set; } = string.Empty;
        public long BranchId { get; set; }
        public DateOnly StartMonth { get; set; }
    }

    private sealed class HistoryRow
    {
        public string LiftingNo { get; set; } = string.Empty;
        public string Action { get; set; } = string.Empty;
        public string UserName { get; set; } = string.Empty;
        public DateTime ChangedDate { get; set; }
        public int Lines { get; set; }
    }

    // a line of a lifting
    private readonly record struct LineKey
    (
        long Model,
        string Segment,
        DateOnly Month
    );

    // the names the answers carry
    private sealed class Names
    {
        public Dictionary<long, BrandRow> Brands { get; init; } = new();

        public Dictionary<long, string> Models { get; init; } = new();

        public Dictionary<string, string> Suppliers { get; init; } = new(StringComparer.OrdinalIgnoreCase);

        public Dictionary<long, string> Branches { get; init; } = new();
    }


    //===========================================================
    // Page type, tables, months
    //===========================================================

    private static string CleanPage
    (
        string pageType
    )
    {
        string page =
            (pageType ?? string.Empty).Trim().ToUpperInvariant();

        if (page != PageMotorBikes && page != PageSpareParts && page != PageAccessories)
        {
            throw new InvalidOperationException(
                $"Lifting is not available for \"{pageType}\".");
        }

        return page;
    }

    // the purchase tables and the product read of a page type
    private static (string Header, string Lines, string Products) TablesOf
    (
        string page
    )
    {
        return page switch
        {
            PageMotorBikes =>
            (
                "PurchasesMb",
                "PurchasesMbLines",
                @"SELECT mb.""MotorBikeId""                                               AS ""ProductId"",
                         COALESCE(bm.""BrandManagementId"", pc.""BrandManagementId"", 0)  AS ""BrandId"",
                         COALESCE(psc.""BikeModelId"", 0)                                 AS ""ModelId"",
                         ''::text                                                         AS ""Segment""
                  FROM   public.""MotorBikes"" mb
                  LEFT   JOIN public.""ProductSubCategories"" psc ON psc.""ProductSubCategoryId"" = mb.""ProductSubCategoryId""
                  LEFT   JOIN public.""BikeModels""           bm  ON bm.""BikeModelId""           = psc.""BikeModelId""
                  LEFT   JOIN public.""ProductCategories""    pc  ON pc.""ProductCategoryId""     = mb.""ProductCategoryId"""
            ),
            PageSpareParts =>
            (
                "PurchasesSp",
                "PurchasesSpLines",
                @"SELECT sp.""SparePartId""                          AS ""ProductId"",
                         COALESCE(pc.""BrandManagementId"", 0)       AS ""BrandId"",
                         0::bigint                                   AS ""ModelId"",
                         CASE WHEN lower(COALESCE(pc.""CategoryType"", '')) LIKE '%lubric%'
                              THEN 'LUB' ELSE 'SP' END               AS ""Segment""
                  FROM   public.""SpareParts"" sp
                  LEFT   JOIN public.""ProductCategories"" pc ON pc.""ProductCategoryId"" = sp.""ProductCategoryId"""
            ),
            _ =>
            (
                "PurchasesAc",
                "PurchasesAcLines",
                @"SELECT ac.""AccessoryId""                          AS ""ProductId"",
                         COALESCE(pc.""BrandManagementId"", 0)       AS ""BrandId"",
                         0::bigint                                   AS ""ModelId"",
                         ''::text                                    AS ""Segment""
                  FROM   public.""Accessories"" ac
                  LEFT   JOIN public.""ProductCategories"" pc ON pc.""ProductCategoryId"" = ac.""ProductCategoryId"""
            )
        };
    }

    private static DateOnly FirstOf
    (
        DateOnly day
    )
    {
        return new DateOnly(day.Year, day.Month, 1);
    }

    private static DateOnly ThisMonth()
    {
        return FirstOf(DateOnly.FromDateTime(DateTime.Today));
    }

    private static DateOnly EndOf
    (
        DateOnly startMonth
    )
    {
        return startMonth.AddMonths(11);
    }

    private static string MonthText
    (
        DateOnly month
    )
    {
        return month.ToString("MMM yyyy", CultureInfo.InvariantCulture);
    }

    private static string YearText
    (
        DateOnly startMonth
    )
    {
        return $"{MonthText(startMonth)} - {MonthText(EndOf(startMonth))}";
    }

    private static List<DateOnly> MonthsFrom
    (
        DateOnly startMonth
    )
    {
        return Enumerable.Range(0, 12).Select(i => startMonth.AddMonths(i)).ToList();
    }

    // a Closed target year (its 12 months are over) is locked :
    // no change, no delete (owner 2027-01-01 ; the targets back
    // the HR incentive)
    private static void RequireOpen
    (
        HeadRow head,
        string doing
    )
    {
        if (StatusOf(head.StartMonth) == "Closed")
        {
            throw new InvalidOperationException(
                $"{head.LiftingNo} ({YearText(head.StartMonth)}) is Closed : a closed target year cannot be {doing}.");
        }
    }

    private static string StatusOf
    (
        DateOnly startMonth
    )
    {
        DateOnly now =
            ThisMonth();

        return now < startMonth
            ? "Upcoming"
            : now > EndOf(startMonth) ? "Closed" : "Running";
    }


    //===========================================================
    // Brands, suppliers, service centres
    //===========================================================

    private async Task<List<LiftingBrandDto>> ReadBrandsAsync
    (
        string page
    )
    {
        if (page != PageMotorBikes)
        {
            (string first, string second) =
                page == PageSpareParts
                    ? ("%spare%", "%lubric%")
                    : ("%accessor%", "%accessor%");

            List<BrandRow> rows =
                await _context.Database
                    .SqlQuery<BrandRow>($@"
                        SELECT b.""BrandManagementId""               AS ""BrandId"",
                               COALESCE(b.""BrandCode"", '')         AS ""BrandCode"",
                               COALESCE(b.""BrandName"", '')         AS ""BrandName"",
                               ''                                    AS ""SupplierCode"",
                               ''                                    AS ""SupplierName""
                        FROM   public.""BrandManagements"" b
                        WHERE  b.""IsDeleted"" = false
                        AND    EXISTS (SELECT 1 FROM public.""ProductCategories"" pc
                                       WHERE  pc.""BrandManagementId"" = b.""BrandManagementId""
                                       AND    pc.""IsDeleted"" = false
                                       AND    (   lower(COALESCE(pc.""CategoryType"", '')) LIKE {first}
                                               OR lower(COALESCE(pc.""CategoryType"", '')) LIKE {second}))")
                    .OrderBy(x => x.BrandName)
                    .ToListAsync();

            // the lubricant is open to every brand (owner 2026-12-12) :
            // a brand can have electric and petrol bikes alike
            HashSet<long> electric =
                new();

            return rows
                .Select(b => new LiftingBrandDto
                {
                    BrandId = b.BrandId,
                    BrandCode = b.BrandCode,
                    BrandName = b.BrandName,
                    IsElectric = electric.Contains(b.BrandId)
                })
                .ToList();
        }

        List<BrandRow> brands =
            await _context.Database
                .SqlQuery<BrandRow>($@"
                    SELECT b.""BrandManagementId""                       AS ""BrandId"",
                           COALESCE(b.""BrandCode"", '')                 AS ""BrandCode"",
                           COALESCE(b.""BrandName"", '')                 AS ""BrandName"",
                           COALESCE(b.""MotorBikesSupplierCode"", '')    AS ""SupplierCode"",
                           COALESCE(s.""SupplierName"", '')              AS ""SupplierName""
                    FROM   public.""BrandManagements"" b
                    LEFT   JOIN LATERAL
                           (
                               SELECT x.""SupplierName""
                               FROM   public.""SupplierProfiles"" x
                               WHERE  x.""SupplierCode"" = b.""MotorBikesSupplierCode""
                               AND    x.""IsDeleted"" = false
                               LIMIT  1
                           ) s ON true
                    WHERE  b.""IsDeleted"" = false
                    AND    b.""Status"" = true
                    AND    COALESCE(b.""BrandKind"", {KindMotorBike}) = {KindMotorBike}")
                .OrderBy(x => x.BrandName)
                .ToListAsync();

        List<ModelRow> models =
            await ReadModelsAsync();

        // the lubricant is open to every brand (owner 2026-12-12)
        HashSet<long> electricBrands =
            new();

        return brands
            .Select(b => new LiftingBrandDto
            {
                BrandId = b.BrandId,
                BrandCode = b.BrandCode,
                BrandName = b.BrandName,
                IsElectric = electricBrands.Contains(b.BrandId),
                SupplierCode = b.SupplierCode.Trim(),
                SupplierName = b.SupplierName,
                Models = models
                    .Where(m => m.BrandId == b.BrandId)
                    .Select(m => new LiftingModelDto
                    {
                        ModelId = m.ModelId,
                        ModelName = m.ModelName
                    })
                    .ToList()
            })
            .ToList();
    }

    // brands whose every bike model is electric : Bike Type
    // Electric, or its specification's Fuel Type Electric
    private async Task<HashSet<long>> ReadElectricBrandsAsync()
    {
        List<NumberRow> rows =
            await _context.Database
                .SqlQuery<NumberRow>($@"
                    SELECT m.""BrandManagementId"" AS ""Value""
                    FROM   public.""BikeModels"" m
                    LEFT   JOIN LATERAL
                           (
                               SELECT s.""FuelType""
                               FROM   public.""MotorBikeSpecifications"" s
                               WHERE  s.""BikeModelId"" = m.""BikeModelId""
                               ORDER  BY s.""MotorBikeSpecificationId"" DESC
                               LIMIT  1
                           ) s ON true
                    WHERE  m.""IsDeleted"" = false
                    GROUP  BY m.""BrandManagementId""
                    HAVING bool_and(   lower(COALESCE(m.""BikeType"", '')) = 'electric'
                                    OR lower(COALESCE(s.""FuelType"", '')) = 'electric')")
                .ToListAsync();

        return rows.Select(x => x.Value).ToHashSet();
    }

    private async Task<List<ModelRow>> ReadModelsAsync()
    {
        return await _context.Database
            .SqlQuery<ModelRow>($@"
                SELECT m.""BrandManagementId""          AS ""BrandId"",
                       m.""BikeModelId""                AS ""ModelId"",
                       COALESCE(m.""ModelName"", '')    AS ""ModelName""
                FROM   public.""BikeModels"" m
                WHERE  m.""IsDeleted"" = false")
            .OrderBy(x => x.ModelName)
            .ToListAsync();
    }

    private async Task<List<LiftingSupplierDto>> ReadSuppliersAsync()
    {
        List<SupplierRow> rows =
            await _context.Database
                .SqlQuery<SupplierRow>($@"
                    SELECT COALESCE(s.""SupplierCode"", '')         AS ""SupplierCode"",
                           COALESCE(s.""SupplierName"", '')         AS ""SupplierName"",
                           COALESCE(s.""SupplyType"", '')           AS ""SupplyType"",
                           COALESCE(s.""BrandManagementId"", 0)     AS ""BrandId"",
                           s.""IsActive""                           AS ""IsActive""
                    FROM   public.""SupplierProfiles"" s
                    WHERE  s.""IsDeleted"" = false")
                .OrderBy(x => x.SupplierName)
                .ToListAsync();

        return rows
            .Where(x => x.SupplierCode.Trim().Length > 0)
            .Select(x => new LiftingSupplierDto
            {
                SupplierCode = x.SupplierCode.Trim(),
                SupplierName = x.SupplierName,
                SupplyType = x.SupplyType,
                BrandId = x.BrandId,
                IsActive = x.IsActive
            })
            .ToList();
    }

    // active branches of a wing that runs Spare Parts or Services;
    // none set up that way : every active branch
    private async Task<List<LiftingCentreDto>> ReadCentresAsync()
    {
        List<CentreRow> rows =
            await _context.Database
                .SqlQuery<CentreRow>($@"
                    SELECT br.""BranchId""                    AS ""BranchId"",
                           COALESCE(br.""BranchName"", '')    AS ""BranchName""
                    FROM   public.""Branches"" br
                    WHERE  br.""IsDeleted"" = false
                    AND    br.""IsActive"" = true
                    AND    EXISTS (SELECT 1 FROM public.""WingBusinessLines"" w
                                   WHERE  w.""WingId"" = br.""WingId""
                                   AND    w.""BusinessLine"" IN ('Spare Parts', 'Services'))")
                .OrderBy(x => x.BranchName)
                .ToListAsync();

        if (rows.Count == 0)
        {
            rows =
                await _context.Database
                    .SqlQuery<CentreRow>($@"
                        SELECT br.""BranchId""                    AS ""BranchId"",
                               COALESCE(br.""BranchName"", '')    AS ""BranchName""
                        FROM   public.""Branches"" br
                        WHERE  br.""IsDeleted"" = false
                        AND    br.""IsActive"" = true")
                    .OrderBy(x => x.BranchName)
                    .ToListAsync();
        }

        return rows
            .Select(x => new LiftingCentreDto
            {
                BranchId = x.BranchId,
                BranchName = x.BranchName
            })
            .ToList();
    }

    // every name (deleted ones too : an old lifting keeps its name)
    private async Task<Names> ReadNamesAsync()
    {
        List<BrandRow> brands =
            await _context.Database
                .SqlQuery<BrandRow>($@"
                    SELECT b.""BrandManagementId""          AS ""BrandId"",
                           COALESCE(b.""BrandCode"", '')    AS ""BrandCode"",
                           COALESCE(b.""BrandName"", '')    AS ""BrandName"",
                           ''                               AS ""SupplierCode"",
                           ''                               AS ""SupplierName""
                    FROM   public.""BrandManagements"" b")
                .ToListAsync();

        List<SupplierRow> suppliers =
            await _context.Database
                .SqlQuery<SupplierRow>($@"
                    SELECT COALESCE(s.""SupplierCode"", '')         AS ""SupplierCode"",
                           COALESCE(s.""SupplierName"", '')         AS ""SupplierName"",
                           ''                                       AS ""SupplyType"",
                           0::bigint                                AS ""BrandId"",
                           true                                     AS ""IsActive""
                    FROM   public.""SupplierProfiles"" s")
                .ToListAsync();

        List<CentreRow> branches =
            await _context.Database
                .SqlQuery<CentreRow>($@"
                    SELECT br.""BranchId""                    AS ""BranchId"",
                           COALESCE(br.""BranchName"", '')    AS ""BranchName""
                    FROM   public.""Branches"" br")
                .ToListAsync();

        List<ModelRow> models =
            await _context.Database
                .SqlQuery<ModelRow>($@"
                    SELECT m.""BrandManagementId""          AS ""BrandId"",
                           m.""BikeModelId""                AS ""ModelId"",
                           COALESCE(m.""ModelName"", '')    AS ""ModelName""
                    FROM   public.""BikeModels"" m")
                .ToListAsync();

        Names names =
            new()
            {
                Brands = brands.GroupBy(x => x.BrandId).ToDictionary(g => g.Key, g => g.First()),
                Models = models.GroupBy(x => x.ModelId).ToDictionary(g => g.Key, g => g.First().ModelName),
                Branches = branches.GroupBy(x => x.BranchId).ToDictionary(g => g.Key, g => g.First().BranchName)
            };

        foreach (SupplierRow s in suppliers)
        {
            string code =
                s.SupplierCode.Trim();

            if (code.Length > 0)
            {
                names.Suppliers.TryAdd(code, s.SupplierName);
            }
        }

        return names;
    }


    //===========================================================
    // Setup
    //===========================================================

    public async Task<LiftingSetupDto> GetSetupAsync
    (
        string pageType
    )
    {
        string page =
            CleanPage(pageType);

        LiftingSetupDto setup =
            new()
            {
                PageType = page,
                Brands = await ReadBrandsAsync(page),
                UnitsAllowed = page == PageMotorBikes
            };

        // brand + supplier on every page (owner 2026-12-11)
        setup.Suppliers =
            await ReadSuppliersAsync();

        setup.Taken =
            (await ReadHeadsAsync(page))
                .Select(h => new LiftingTakenDto
                {
                    PublicId = h.PublicId,
                    LiftingNo = h.LiftingNo,
                    Kind = h.TargetKind,
                    BrandId = h.BrandId,
                    SupplierCode = h.SupplierCode.Trim(),
                    BranchId = h.BranchId,
                    StartMonth = h.StartMonth
                })
                .ToList();

        if (page == PageSpareParts)
        {
            setup.Centres =
                await ReadCentresAsync();
        }

        return setup;
    }


    //===========================================================
    // Liftings and their lines
    //===========================================================

    private async Task<List<HeadRow>> ReadHeadsAsync
    (
        string page
    )
    {
        return await _context.Database
            .SqlQuery<HeadRow>($@"
                SELECT l.""LiftingId""                         AS ""LiftingId"",
                       l.""PublicId""::text                    AS ""PublicId"",
                       l.""LiftingNo""                         AS ""LiftingNo"",
                       l.""TargetKind""                        AS ""TargetKind"",
                       l.""BrandManagementId""                 AS ""BrandId"",
                       l.""SupplierCode""                      AS ""SupplierCode"",
                       l.""BranchId""                          AS ""BranchId"",
                       l.""StartMonth""                        AS ""StartMonth"",
                       COALESCE(l.""Remarks"", '')             AS ""Remarks"",
                       l.""CreatedDate""                       AS ""CreatedDate"",
                       l.""ModifiedDate""                      AS ""ModifiedDate""
                FROM   public.""Liftings"" l
                WHERE  l.""PageType"" = {page}
                AND    l.""IsDeleted"" = false")
            .ToListAsync();
    }

    private async Task<HeadRow> ReadHeadAsync
    (
        string page,
        string publicId
    )
    {
        string id =
            (publicId ?? string.Empty).Trim();

        HeadRow? head =
            (await ReadHeadsAsync(page))
                .FirstOrDefault(x => string.Equals(x.PublicId, id, StringComparison.OrdinalIgnoreCase));

        return head ?? throw new KeyNotFoundException("The lifting was not found (it may have been deleted).");
    }

    private async Task<List<LineRow>> ReadLinesAsync
    (
        string page
    )
    {
        return await _context.Database
            .SqlQuery<LineRow>($@"
                SELECT x.""LiftingId""          AS ""LiftingId"",
                       x.""BikeModelId""        AS ""ModelId"",
                       x.""Segment""            AS ""Segment"",
                       x.""MonthStart""         AS ""MonthStart"",
                       x.""TargetQty""          AS ""Qty"",
                       x.""TargetAmount""       AS ""Amount""
                FROM   public.""LiftingLines"" x
                JOIN   public.""Liftings"" l ON l.""LiftingId"" = x.""LiftingId""
                WHERE  l.""PageType"" = {page}
                AND    l.""IsDeleted"" = false")
            .ToListAsync();
    }

    private async Task<List<LineRow>> ReadLinesOfAsync
    (
        long liftingId
    )
    {
        return await _context.Database
            .SqlQuery<LineRow>($@"
                SELECT x.""LiftingId""          AS ""LiftingId"",
                       x.""BikeModelId""        AS ""ModelId"",
                       x.""Segment""            AS ""Segment"",
                       x.""MonthStart""         AS ""MonthStart"",
                       x.""TargetQty""          AS ""Qty"",
                       x.""TargetAmount""       AS ""Amount""
                FROM   public.""LiftingLines"" x
                WHERE  x.""LiftingId"" = {liftingId}")
            .ToListAsync();
    }

    // the lifting's total of a month : MB the brand's own figure,
    // else its models' ; the others every line
    private static (decimal Qty, decimal Amount) TotalOfMonth
    (
        IEnumerable<LineRow> lines,
        DateOnly month
    )
    {
        List<LineRow> rows =
            lines.Where(x => x.MonthStart == month).ToList();

        decimal ownQty =
            rows.Where(x => x.ModelId == 0).Sum(x => x.Qty);

        decimal ownAmount =
            rows.Where(x => x.ModelId == 0).Sum(x => x.Amount);

        decimal splitQty =
            rows.Where(x => x.ModelId != 0).Sum(x => x.Qty);

        decimal splitAmount =
            rows.Where(x => x.ModelId != 0).Sum(x => x.Amount);

        return
        (
            ownQty > 0 ? ownQty : splitQty,
            ownAmount > 0 ? ownAmount : splitAmount
        );
    }

    private static void Name
    (
        Names names,
        long brandId,
        string supplierCode,
        long branchId,
        out string brandName,
        out string supplierName,
        out string branchName
    )
    {
        brandName =
            brandId == 0
                ? string.Empty
                : (names.Brands.TryGetValue(brandId, out BrandRow? b) ? b.BrandName : $"Brand #{brandId}");

        supplierName =
            supplierCode.Length == 0
                ? string.Empty
                : (names.Suppliers.TryGetValue(supplierCode, out string? s) ? s : supplierCode);

        branchName =
            branchId == 0
                ? string.Empty
                : (names.Branches.TryGetValue(branchId, out string? r) ? r : $"Branch #{branchId}");
    }


    //===========================================================
    // Actual : net purchases per brand, model, branch, segment,
    // supplier and month between two dates
    //===========================================================

    private async Task<bool> ReturnsTableExistsAsync()
    {
        List<ExistsRow> rows =
            await _context.Database
                .SqlQuery<ExistsRow>($@"
                    SELECT (to_regclass('public.""PurchaseReturns""') IS NOT NULL
                            AND to_regclass('public.""PurchaseReturnLines""') IS NOT NULL) AS ""Value""")
                .ToListAsync();

        return rows.Count > 0 && rows[0].Value;
    }

    private async Task<List<ActualRow>> ReadActualAsync
    (
        string page,
        DateOnly from,
        DateOnly to
    )
    {
        (string header, string lines, string products) =
            TablesOf(page);

        string moves =
            $@"SELECT COALESCE(p.""SupplierCode"", '')                       AS ""SupplierCode"",
                      p.""BranchId""                                         AS ""BranchId"",
                      date_trunc('month', p.""PurchaseDate"")::date           AS ""MonthStart"",
                      l.""ProductId""                                         AS ""ProductId"",
                      (l.""Quantity"" + l.""FreeQuantity"")                   AS ""Qty"",
                      l.""LineTotal""                                         AS ""Amount""
               FROM   public.""{header}"" p
               JOIN   public.""{lines}"" l ON l.""PurchaseId"" = p.""PurchaseId""
               WHERE  p.""Status"" = @posted
               AND    p.""IsDeleted"" = false
               AND    p.""PurchaseDate"" BETWEEN @from AND @to";

        if (await ReturnsTableExistsAsync())
        {
            // value WITH VAT on both sides (owner 2027-01-01) : a
            // return takes back its share of the purchase line's
            // own total (the supplier payable), not the stock
            // cost, so a purchase returned in full nets to zero
            moves +=
                $@"
               UNION ALL
               SELECT COALESCE(r.""SupplierCode"", '')                       AS ""SupplierCode"",
                      r.""BranchId""                                         AS ""BranchId"",
                      date_trunc('month', r.""ReturnDate"")::date             AS ""MonthStart"",
                      rl.""ProductId""                                        AS ""ProductId"",
                      -rl.""Quantity""                                        AS ""Qty"",
                      -COALESCE(
                          ROUND(pl.""LineTotal"" * rl.""Quantity""
                                / NULLIF(pl.""Quantity"" + pl.""FreeQuantity"", 0), 2),
                          rl.""LineTotal"")                                   AS ""Amount""
               FROM   public.""PurchaseReturns"" r
               JOIN   public.""PurchaseReturnLines"" rl ON rl.""PurchaseReturnId"" = r.""PurchaseReturnId""
               LEFT   JOIN public.""{lines}"" pl ON pl.""PurchaseLineId"" = rl.""PurchaseLineId""
               WHERE  r.""PageType"" = @page
               AND    r.""Status"" = @posted
               AND    r.""IsDeleted"" = false
               AND    r.""ReturnDate"" BETWEEN @from AND @to";
        }

        string sql =
            $@"SELECT pr.""BrandId""                 AS ""BrandId"",
                      pr.""ModelId""                 AS ""ModelId"",
                      m.""BranchId""                 AS ""BranchId"",
                      pr.""Segment""                 AS ""Segment"",
                      m.""SupplierCode""             AS ""SupplierCode"",
                      m.""MonthStart""               AS ""MonthStart"",
                      SUM(m.""Qty"")                 AS ""Qty"",
                      SUM(m.""Amount"")              AS ""Amount""
               FROM   ({moves}) m
               JOIN   ({products}) pr ON pr.""ProductId"" = m.""ProductId""
               GROUP  BY pr.""BrandId"", pr.""ModelId"", m.""BranchId"", pr.""Segment"", m.""SupplierCode"", m.""MonthStart""";

        return await _context.Database
            .SqlQueryRaw<ActualRow>(
                sql,
                new NpgsqlParameter("posted", StatusPosted),
                new NpgsqlParameter("page", page),
                new NpgsqlParameter("from", from),
                new NpgsqlParameter("to", to.AddMonths(1).AddDays(-1)))
            .ToListAsync();
    }

    // the actual rows of a lifting, keyed by its line (model /
    // segment) ; other = MB bikes of the brand from another
    // supplier
    private static List<(LineKey Key, decimal Qty, decimal Amount, bool Other)> ActualOf
    (
        string page,
        HeadRow head,
        IEnumerable<ActualRow> actual
    )
    {
        List<(LineKey, decimal, decimal, bool)> rows =
            new();

        string supplier =
            (head.SupplierCode ?? string.Empty).Trim();

        foreach (ActualRow a in actual)
        {
            string aSupplier =
                (a.SupplierCode ?? string.Empty).Trim();

            if (head.TargetKind == LiftingKinds.Centre)
            {
                if (a.BranchId == head.BranchId)
                {
                    rows.Add((new LineKey(0, (a.Segment ?? string.Empty).Trim().ToUpperInvariant(), a.MonthStart), a.Qty, a.Amount, false));
                }

                continue;
            }

            if (a.BrandId != head.BrandId)
            {
                continue;
            }

            bool fromSupplier =
                supplier.Length == 0
                || string.Equals(aSupplier, supplier, StringComparison.OrdinalIgnoreCase);

            // MB : brand + supplier, as SP / AC (owner 2026-12-11) ;
            // bikes of the brand from other suppliers are told apart
            if (page == PageMotorBikes)
            {
                rows.Add((new LineKey(a.ModelId, string.Empty, a.MonthStart), a.Qty, a.Amount, !fromSupplier));
            }
            else if (fromSupplier)
            {
                // SP : spare parts and lubricant apart ; AC : one line
                rows.Add((new LineKey(0, page == PageSpareParts ? (a.Segment ?? string.Empty).Trim().ToUpperInvariant() : string.Empty, a.MonthStart), a.Qty, a.Amount, false));
            }
        }

        return rows;
    }


    //===========================================================
    // List
    //===========================================================

    public async Task<LiftingListDto> GetListAsync
    (
        string pageType,
        string? search,
        string? status,
        string? sort,
        string? dir,
        int page,
        int pageSize
    )
    {
        string pageCode =
            CleanPage(pageType);

        List<HeadRow> heads =
            await ReadHeadsAsync(pageCode);

        List<LineRow> lines =
            await ReadLinesAsync(pageCode);

        Names names =
            await ReadNamesAsync();

        DateOnly now =
            ThisMonth();

        List<ActualRow> actual =
            heads.Count == 0
                ? new()
                : await ReadActualAsync(
                    pageCode,
                    heads.Min(h => h.StartMonth),
                    heads.Max(h => EndOf(h.StartMonth)));

        List<LiftingListItemDto> items =
            new();

        foreach (HeadRow h in heads)
        {
            List<LineRow> own =
                lines.Where(x => x.LiftingId == h.LiftingId).ToList();

            DateOnly end =
                EndOf(h.StartMonth);

            DateOnly upTo =
                now < end ? now : end;

            List<DateOnly> months =
                MonthsFrom(h.StartMonth);

            decimal targetQty = 0m, targetAmount = 0m, toDateQty = 0m, toDateAmount = 0m;

            foreach (DateOnly m in months)
            {
                (decimal q, decimal a) =
                    TotalOfMonth(own, m);

                targetQty += q;

                targetAmount += a;

                if (m <= upTo)
                {
                    toDateQty += q;

                    toDateAmount += a;
                }
            }

            decimal actualQty = 0m, actualAmount = 0m;

            foreach (var a in ActualOf(pageCode, h, actual))
            {
                if (a.Other || a.Key.Month < h.StartMonth || a.Key.Month > upTo)
                {
                    continue;
                }

                actualQty += a.Qty;

                actualAmount += a.Amount;
            }

            decimal baseTarget =
                pageCode == PageMotorBikes ? toDateQty : toDateAmount;

            decimal baseActual =
                pageCode == PageMotorBikes ? actualQty : actualAmount;

            Name(names, h.BrandId, h.SupplierCode.Trim(), h.BranchId, out string brandName, out string supplierName, out string branchName);

            items.Add(new LiftingListItemDto
            {
                LiftingId = h.LiftingId,
                PublicId = h.PublicId,
                LiftingNo = h.LiftingNo,
                TargetKind = h.TargetKind,
                BrandId = h.BrandId,
                BrandName = brandName,
                SupplierCode = h.SupplierCode.Trim(),
                SupplierName = supplierName,
                BranchId = h.BranchId,
                BranchName = branchName,
                StartMonth = h.StartMonth,
                EndMonth = end,
                TargetYearText = YearText(h.StartMonth),
                TargetQty = targetQty,
                TargetAmount = targetAmount,
                ActualQty = now < h.StartMonth ? 0m : actualQty,
                ActualAmount = now < h.StartMonth ? 0m : actualAmount,
                ToDateTargetQty = now < h.StartMonth ? 0m : toDateQty,
                ToDateTargetAmount = now < h.StartMonth ? 0m : toDateAmount,
                AchievementPct = now < h.StartMonth || baseTarget <= 0
                    ? null
                    : decimal.Round(baseActual / baseTarget * 100m, 1),
                Status = StatusOf(h.StartMonth)
            });
        }

        LiftingListDto result =
            new()
            {
                Running = items.Count(x => x.Status == "Running"),
                Upcoming = items.Count(x => x.Status == "Upcoming"),
                Closed = items.Count(x => x.Status == "Closed")
            };

        IEnumerable<LiftingListItemDto> query =
            items;

        string text =
            (search ?? string.Empty).Trim();

        if (text.Length > 0)
        {
            query =
                query.Where(x =>
                    x.LiftingNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                    || x.BrandName.Contains(text, StringComparison.OrdinalIgnoreCase)
                    || x.SupplierName.Contains(text, StringComparison.OrdinalIgnoreCase)
                    || x.SupplierCode.Contains(text, StringComparison.OrdinalIgnoreCase)
                    || x.BranchName.Contains(text, StringComparison.OrdinalIgnoreCase)
                    || x.TargetYearText.Contains(text, StringComparison.OrdinalIgnoreCase));
        }

        string wanted =
            (status ?? string.Empty).Trim();

        if (wanted.Length > 0)
        {
            query =
                query.Where(x => string.Equals(x.Status, wanted, StringComparison.OrdinalIgnoreCase));
        }

        bool desc =
            string.Equals(dir, "desc", StringComparison.OrdinalIgnoreCase);

        Func<LiftingListItemDto, object> key =
            (sort ?? string.Empty).Trim().ToLowerInvariant() switch
            {
                "liftingno" => x => x.LiftingNo,
                "brandname" or "name" => x => x.BrandName + " " + x.BranchName,
                "suppliername" => x => x.SupplierName,
                "targetqty" => x => x.TargetQty,
                "targetamount" => x => x.TargetAmount,
                "actualqty" => x => x.ActualQty,
                "actualamount" => x => x.ActualAmount,
                "achievementpct" => x => x.AchievementPct ?? -1m,
                "status" => x => x.Status,
                _ => x => x.StartMonth
            };

        List<LiftingListItemDto> sorted =
            string.IsNullOrWhiteSpace(sort)
                // newest target year first, then the name
                ? query.OrderByDescending(x => x.StartMonth).ThenBy(x => x.BrandName).ThenBy(x => x.BranchName).ToList()
                : (desc ? query.OrderByDescending(key) : query.OrderBy(key)).ToList();

        int size =
            pageSize < 1 ? 10 : Math.Min(pageSize, 500);

        int number =
            page < 1 ? 1 : page;

        result.TotalRecords =
            sorted.Count;

        result.Items =
            sorted.Skip((number - 1) * size).Take(size).ToList();

        return result;
    }


    //===========================================================
    // One lifting
    //===========================================================

    public async Task<LiftingDto> GetAsync
    (
        string pageType,
        string publicId
    )
    {
        string page =
            CleanPage(pageType);

        HeadRow head =
            await ReadHeadAsync(page, publicId);

        return await ToDtoAsync(page, head);
    }

    private async Task<LiftingDto> ToDtoAsync
    (
        string page,
        HeadRow head
    )
    {
        Names names =
            await ReadNamesAsync();

        Name(names, head.BrandId, head.SupplierCode.Trim(), head.BranchId, out string brandName, out string supplierName, out string branchName);

        return new LiftingDto
        {
            LiftingId = head.LiftingId,
            PublicId = head.PublicId,
            LiftingNo = head.LiftingNo,
            PageType = page,
            TargetKind = head.TargetKind,
            BrandId = head.BrandId,
            BrandName = brandName,
            SupplierCode = head.SupplierCode.Trim(),
            SupplierName = supplierName,
            BranchId = head.BranchId,
            BranchName = branchName,
            StartMonth = head.StartMonth,
            EndMonth = EndOf(head.StartMonth),
            TargetYearText = YearText(head.StartMonth),
            Remarks = head.Remarks,
            CreatedDate = head.CreatedDate,
            ModifiedDate = head.ModifiedDate,
            Lines = (await ReadLinesOfAsync(head.LiftingId))
                .OrderBy(x => x.ModelId)
                .ThenBy(x => x.Segment)
                .ThenBy(x => x.MonthStart)
                .Select(x => new LiftingLineDto
                {
                    ModelId = x.ModelId,
                    Segment = x.Segment.Trim(),
                    MonthStart = x.MonthStart,
                    Qty = x.Qty,
                    Amount = x.Amount
                })
                .ToList()
        };
    }


    //===========================================================
    // One lifting : month by month
    //===========================================================

    public async Task<LiftingRecordAnalysisDto> GetRecordAnalysisAsync
    (
        string pageType,
        string publicId
    )
    {
        string page =
            CleanPage(pageType);

        HeadRow head =
            await ReadHeadAsync(page, publicId);

        List<LineRow> lines =
            await ReadLinesOfAsync(head.LiftingId);

        List<DateOnly> months =
            MonthsFrom(head.StartMonth);

        HashSet<DateOnly> monthSet =
            months.ToHashSet();

        Dictionary<LineKey, LiftingFigureDto> rows =
            new();

        LiftingFigureDto RowOf
        (
            LineKey k
        )
        {
            if (!rows.TryGetValue(k, out LiftingFigureDto? row))
            {
                row = new LiftingFigureDto
                {
                    ModelId = k.Model,
                    Segment = k.Segment,
                    MonthStart = k.Month
                };

                rows[k] = row;
            }

            return row;
        }

        foreach (LineRow l in lines)
        {
            LiftingFigureDto row =
                RowOf(new LineKey(l.ModelId, l.Segment.Trim().ToUpperInvariant(), l.MonthStart));

            row.TargetQty += l.Qty;

            row.TargetAmount += l.Amount;
        }

        decimal other = 0m;

        List<ActualRow> actual =
            await ReadActualAsync(page, head.StartMonth.AddYears(-1), EndOf(head.StartMonth));

        foreach (var a in ActualOf(page, head, actual))
        {
            bool thisYear =
                a.Key.Month >= head.StartMonth;

            DateOnly month =
                thisYear ? a.Key.Month : a.Key.Month.AddYears(1);

            if (!monthSet.Contains(month))
            {
                continue;
            }

            if (a.Other)
            {
                if (thisYear)
                {
                    other += a.Qty;
                }

                continue;
            }

            LiftingFigureDto row =
                RowOf(a.Key with { Month = month });

            if (thisYear)
            {
                row.ActualQty += a.Qty;

                row.ActualAmount += a.Amount;
            }
            else
            {
                row.LastYearQty += a.Qty;

                row.LastYearAmount += a.Amount;
            }
        }

        return new LiftingRecordAnalysisDto
        {
            LiftingId = head.LiftingId,
            Months = months
                .Select(m => new LiftingMonthDto { MonthStart = m, Label = MonthText(m) })
                .ToList(),
            Rows = rows.Values
                .OrderBy(x => x.ModelId)
                .ThenBy(x => x.Segment)
                .ThenBy(x => x.MonthStart)
                .ToList(),
            OtherSupplierQty = other
        };
    }


    //===========================================================
    // Save
    //===========================================================

    private sealed class CleanSave
    {
        public string Kind { get; init; } = LiftingKinds.Brand;

        public long BrandId { get; init; }

        public string SupplierCode { get; init; } = string.Empty;

        public long BranchId { get; init; }

        public DateOnly StartMonth { get; init; }

        public string Remarks { get; init; } = string.Empty;

        public Dictionary<LineKey, (decimal Qty, decimal Amount)> Lines { get; init; } = new();
    }

    private async Task<CleanSave> CleanAsync
    (
        string page,
        LiftingSaveDto input,
        long selfId
    )
    {
        if (input is null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        string kind =
            (input.TargetKind ?? string.Empty).Trim().ToUpperInvariant();

        if (kind.Length == 0)
        {
            kind = LiftingKinds.Brand;
        }

        if (kind != LiftingKinds.Brand && !(kind == LiftingKinds.Centre && page == PageSpareParts))
        {
            throw new InvalidOperationException("The target is for a brand (or, on Spare Parts, a service centre).");
        }

        if (input.StartMonth == default)
        {
            throw new InvalidOperationException("Set the target year : choose its first month.");
        }

        DateOnly start =
            FirstOf(input.StartMonth);

        long brandId = 0, branchId = 0;

        string supplier = string.Empty;

        List<LiftingModelDto> models =
            new();

        // SP : an electric brand takes no lubricant target
        bool electric = false;

        if (kind == LiftingKinds.Centre)
        {
            branchId =
                input.BranchId;

            if (!(await ReadCentresAsync()).Any(c => c.BranchId == branchId))
            {
                throw new InvalidOperationException("Choose the service centre.");
            }
        }
        else
        {
            List<LiftingBrandDto> brands =
                await ReadBrandsAsync(page);

            LiftingBrandDto? brand =
                brands.FirstOrDefault(b => b.BrandId == input.BrandId);

            if (brand is null)
            {
                throw new InvalidOperationException(
                    page == PageMotorBikes
                        ? "Choose the brand (an active motor bike brand)."
                        : "Choose the brand.");
            }

            brandId =
                brand.BrandId;

            electric =
                brand.IsElectric;

            if (page == PageMotorBikes)
            {
                models =
                    brand.Models;
            }

            // brand + supplier on every page (owner 2026-12-11)
            {
                supplier =
                    (input.SupplierCode ?? string.Empty).Trim();

                LiftingSupplierDto? found =
                    (await ReadSuppliersAsync())
                        .FirstOrDefault(s => string.Equals(s.SupplierCode, supplier, StringComparison.OrdinalIgnoreCase));

                if (found is null)
                {
                    throw new InvalidOperationException("Choose the supplier.");
                }

                supplier =
                    found.SupplierCode;
            }
        }

        // a month of the same brand + supplier / centre cannot be
        // in two liftings
        DateOnly end =
            EndOf(start);

        HeadRow? overlap =
            (await ReadHeadsAsync(page))
                .FirstOrDefault(h =>
                    h.LiftingId != selfId
                    && h.TargetKind == kind
                    && h.BrandId == brandId
                    && h.BranchId == branchId
                    && string.Equals(h.SupplierCode.Trim(), supplier, StringComparison.OrdinalIgnoreCase)
                    && h.StartMonth <= end
                    && EndOf(h.StartMonth) >= start);

        if (overlap is not null)
        {
            throw new InvalidOperationException(
                $"{overlap.LiftingNo} ({YearText(overlap.StartMonth)}) already covers some of these months.");
        }

        HashSet<DateOnly> months =
            MonthsFrom(start).ToHashSet();

        Dictionary<LineKey, (decimal Qty, decimal Amount)> lines =
            new();

        foreach (LiftingLineDto l in input.Lines ?? new())
        {
            DateOnly month =
                FirstOf(l.MonthStart);

            if (!months.Contains(month))
            {
                throw new InvalidOperationException(
                    $"{MonthText(month)} is not a month of the target year {YearText(start)}.");
            }

            if (l.Qty < 0 || l.Amount < 0)
            {
                throw new InvalidOperationException("A target cannot be below 0.");
            }

            string segment =
                (l.Segment ?? string.Empty).Trim().ToUpperInvariant();

            long model =
                l.ModelId;

            decimal qty =
                decimal.Round(l.Qty, 2);

            decimal amount =
                decimal.Round(l.Amount, 2);

            if (kind == LiftingKinds.Centre)
            {
                if (segment != SegmentParts && segment != SegmentLubricant)
                {
                    throw new InvalidOperationException("A service centre target is Spare Parts or Lubricant.");
                }

                model = 0;

                qty = 0m;
            }
            else if (page == PageSpareParts)
            {
                // a brand + supplier : spare parts and lubricant apart
                // (an old line without a segment is spare parts)
                if (segment.Length == 0)
                {
                    segment = SegmentParts;
                }

                if (segment != SegmentParts && segment != SegmentLubricant)
                {
                    throw new InvalidOperationException("A spare parts target is Spare Parts or Lubricant.");
                }

                model = 0;

                qty = 0m;
            }
            else
            {
                segment = string.Empty;

                if (page == PageMotorBikes)
                {
                    if (model != 0 && !models.Any(m => m.ModelId == model))
                    {
                        throw new InvalidOperationException("A model of the targets does not belong to the brand.");
                    }

                    if (qty != decimal.Truncate(qty))
                    {
                        throw new InvalidOperationException("Motor bike targets are whole units.");
                    }
                }
                else
                {
                    model = 0;

                    qty = 0m;
                }
            }

            if (qty == 0 && amount == 0)
            {
                continue;
            }

            LineKey key =
                new(model, segment, month);

            lines[key] =
                lines.TryGetValue(key, out var had)
                    ? (had.Qty + qty, had.Amount + amount)
                    : (qty, amount);
        }

        if (lines.Count == 0)
        {
            throw new InvalidOperationException("Enter the target of at least one month.");
        }

        return new CleanSave
        {
            Kind = kind,
            BrandId = brandId,
            SupplierCode = supplier,
            BranchId = branchId,
            StartMonth = start,
            Remarks = (input.Remarks ?? string.Empty).Trim(),
            Lines = lines
        };
    }

    // the name part of the lifting no : the brand's (or the
    // service centre's) name, letters and digits, in capitals
    public static string NumberToken
    (
        string name
    )
    {
        string token =
            new string((name ?? string.Empty)
                .ToUpperInvariant()
                .Where(char.IsLetterOrDigit)
                .ToArray());

        // LFT- + 12 + -yyyy-yyyy = 26 : "-2" ... "-999" still fits
        // the column (character varying(30))
        if (token.Length > 12)
        {
            token = token[..12];
        }

        return token.Length == 0 ? "NA" : token;
    }

    // LFT-<BRAND>-<first year>-<last year> of the target year,
    // e.g. LFT-REVOO-2026-2027 (Dec 2026 - Nov 2027) ; taken by
    // another lifting (a deleted one too, or another supplier of
    // the brand) : -2, -3 ... after it (owner 2026-12-08)
    private async Task<string> NumberForAsync
    (
        CleanSave save,
        long selfId
    )
    {
        Names names =
            await ReadNamesAsync();

        string name =
            save.Kind == LiftingKinds.Centre
                ? (names.Branches.TryGetValue(save.BranchId, out string? b) ? b : $"BRANCH{save.BranchId}")
                : (names.Brands.TryGetValue(save.BrandId, out BrandRow? r) ? r.BrandName : $"BRAND{save.BrandId}");

        string number =
            $"LFT-{NumberToken(name)}-{save.StartMonth.Year}-{EndOf(save.StartMonth).Year}";

        List<NumberRow> taken =
            await _context.Database
                .SqlQuery<NumberRow>($@"
                    SELECT l.""LiftingId"" AS ""Value""
                    FROM   public.""Liftings"" l
                    WHERE  l.""LiftingNo"" = {number}")
                .ToListAsync();

        if (taken.All(x => x.Value == selfId))
        {
            return number;
        }

        for (int n = 2; n < 1000; n++)
        {
            string next =
                $"{number}-{n}";

            List<NumberRow> used =
                await _context.Database
                    .SqlQuery<NumberRow>($@"
                        SELECT l.""LiftingId"" AS ""Value""
                        FROM   public.""Liftings"" l
                        WHERE  l.""LiftingNo"" = {next}")
                    .ToListAsync();

            if (used.All(x => x.Value == selfId))
            {
                return next;
            }
        }

        throw new InvalidOperationException("No lifting no is free for this brand and target year.");
    }

    public async Task<LiftingDto> CreateAsync
    (
        string pageType,
        LiftingSaveDto input,
        long userId
    )
    {
        string page =
            CleanPage(pageType);

        CleanSave save =
            await CleanAsync(page, input, 0);

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        string number =
            await NumberForAsync(save, 0);

        List<NumberRow> ids =
            await _context.Database
                .SqlQuery<NumberRow>($@"
                    INSERT INTO public.""Liftings""
                        (""LiftingNo"", ""PageType"", ""TargetKind"", ""BrandManagementId"", ""SupplierCode"", ""BranchId"",
                         ""StartMonth"", ""Remarks"", ""IsDeleted"", ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({number}, {page}, {save.Kind}, {save.BrandId}, {save.SupplierCode}, {save.BranchId},
                         {save.StartMonth}, {save.Remarks}, false, {userId}, now())
                    RETURNING ""LiftingId"" AS ""Value""")
                .ToListAsync();

        long id =
            ids[0].Value;

        await WriteLinesAsync(id, new Dictionary<LineKey, (decimal Qty, decimal Amount)>(), save.Lines, "Created", userId);

        await transaction.CommitAsync();

        return await GetByIdAsync(page, id);
    }

    public async Task<LiftingDto> UpdateAsync
    (
        string pageType,
        string publicId,
        LiftingSaveDto input,
        long userId
    )
    {
        string page =
            CleanPage(pageType);

        HeadRow head =
            await ReadHeadAsync(page, publicId);

        RequireOpen(head, "changed");

        CleanSave save =
            await CleanAsync(page, input, head.LiftingId);

        Dictionary<LineKey, (decimal Qty, decimal Amount)> current =
            (await ReadLinesOfAsync(head.LiftingId))
                .GroupBy(x => new LineKey(x.ModelId, x.Segment.Trim().ToUpperInvariant(), x.MonthStart))
                .ToDictionary(g => g.Key, g => (g.Sum(x => x.Qty), g.Sum(x => x.Amount)));

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        long id =
            head.LiftingId;

        // the no follows the brand / centre and the target year
        string number =
            await NumberForAsync(save, id);

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""Liftings""
            SET    ""LiftingNo""         = {number},
                   ""TargetKind""        = {save.Kind},
                   ""BrandManagementId"" = {save.BrandId},
                   ""SupplierCode""      = {save.SupplierCode},
                   ""BranchId""          = {save.BranchId},
                   ""StartMonth""        = {save.StartMonth},
                   ""Remarks""           = {save.Remarks},
                   ""ModifiedBy""        = {userId},
                   ""ModifiedDate""      = now()
            WHERE  ""LiftingId"" = {id}");

        // the target year moved : the old months go, with history
        await WriteLinesAsync(id, current, save.Lines, "Changed", userId);

        await transaction.CommitAsync();

        return await GetByIdAsync(page, id);
    }

    private async Task<LiftingDto> GetByIdAsync
    (
        string page,
        long id
    )
    {
        HeadRow head =
            (await ReadHeadsAsync(page)).First(x => x.LiftingId == id);

        return await ToDtoAsync(page, head);
    }

    // brings the lines from current to wanted, history for each
    private async Task WriteLinesAsync
    (
        long id,
        Dictionary<LineKey, (decimal Qty, decimal Amount)> current,
        Dictionary<LineKey, (decimal Qty, decimal Amount)> wanted,
        string action,
        long userId
    )
    {
        foreach (var pair in wanted)
        {
            LineKey k =
                pair.Key;

            (decimal qty, decimal amount) =
                pair.Value;

            bool had =
                current.TryGetValue(k, out var old);

            if (had && old.Qty == qty && old.Amount == amount)
            {
                continue;
            }

            await _context.Database.ExecuteSqlAsync($@"
                INSERT INTO public.""LiftingLines""
                    (""LiftingId"", ""BikeModelId"", ""Segment"", ""MonthStart"", ""TargetQty"", ""TargetAmount"")
                VALUES
                    ({id}, {k.Model}, {k.Segment}, {k.Month}, {qty}, {amount})
                ON CONFLICT (""LiftingId"", ""BikeModelId"", ""Segment"", ""MonthStart"")
                DO UPDATE SET ""TargetQty""    = EXCLUDED.""TargetQty"",
                              ""TargetAmount"" = EXCLUDED.""TargetAmount""");

            await WriteHistoryAsync(id, action, k, had ? old.Qty : 0m, qty, had ? old.Amount : 0m, amount, userId);
        }

        foreach (var pair in current)
        {
            if (wanted.ContainsKey(pair.Key))
            {
                continue;
            }

            LineKey k =
                pair.Key;

            await _context.Database.ExecuteSqlAsync($@"
                DELETE FROM public.""LiftingLines""
                WHERE  ""LiftingId"" = {id}
                AND    ""BikeModelId"" = {k.Model}
                AND    ""Segment"" = {k.Segment}
                AND    ""MonthStart"" = {k.Month}");

            await WriteHistoryAsync(id, action, k, pair.Value.Qty, 0m, pair.Value.Amount, 0m, userId);
        }
    }

    private async Task WriteHistoryAsync
    (
        long id,
        string action,
        LineKey k,
        decimal oldQty,
        decimal newQty,
        decimal oldAmount,
        decimal newAmount,
        long userId
    )
    {
        await _context.Database.ExecuteSqlAsync($@"
            INSERT INTO public.""LiftingHistory""
                (""LiftingId"", ""Action"", ""BikeModelId"", ""Segment"", ""MonthStart"",
                 ""OldQty"", ""NewQty"", ""OldAmount"", ""NewAmount"", ""ChangedBy"", ""ChangedDate"")
            VALUES
                ({id}, {action}, {k.Model}, {k.Segment}, {k.Month},
                 {oldQty}, {newQty}, {oldAmount}, {newAmount}, {userId}, now())");
    }

    public async Task DeleteAsync
    (
        string pageType,
        string publicId,
        long userId
    )
    {
        string page =
            CleanPage(pageType);

        HeadRow head =
            await ReadHeadAsync(page, publicId);

        RequireOpen(head, "deleted");

        long id =
            head.LiftingId;

        DateOnly month =
            head.StartMonth;

        string empty =
            string.Empty;

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""Liftings""
            SET    ""IsDeleted""    = true,
                   ""DeletedBy""    = {userId},
                   ""DeletedDate""  = now()
            WHERE  ""LiftingId"" = {id}");

        await _context.Database.ExecuteSqlAsync($@"
            INSERT INTO public.""LiftingHistory""
                (""LiftingId"", ""Action"", ""BikeModelId"", ""Segment"", ""MonthStart"",
                 ""OldQty"", ""NewQty"", ""OldAmount"", ""NewAmount"", ""ChangedBy"", ""ChangedDate"")
            VALUES
                ({id}, 'Deleted', 0, {empty}, {month}, 0, 0, 0, 0, {userId}, now())");

        await transaction.CommitAsync();
    }


    //===========================================================
    // Restore : the page's most recently deleted lifting
    //===========================================================

    public async Task<LiftingRestoredDto> RestoreLastAsync
    (
        string pageType,
        long userId
    )
    {
        string page =
            CleanPage(pageType);

        DeletedRow? last =
            (await _context.Database
                .SqlQuery<DeletedRow>($@"
                    SELECT l.""LiftingId""            AS ""LiftingId"",
                           l.""LiftingNo""            AS ""LiftingNo"",
                           l.""TargetKind""           AS ""TargetKind"",
                           l.""BrandManagementId""    AS ""BrandId"",
                           l.""SupplierCode""         AS ""SupplierCode"",
                           l.""BranchId""             AS ""BranchId"",
                           l.""StartMonth""           AS ""StartMonth""
                    FROM   public.""Liftings"" l
                    WHERE  l.""PageType"" = {page}
                    AND    l.""IsDeleted"" = true
                    ORDER  BY l.""DeletedDate"" DESC NULLS LAST, l.""LiftingId"" DESC
                    LIMIT  1")
                .ToListAsync())
            .FirstOrDefault();

        if (last is null)
        {
            throw new KeyNotFoundException("There is no deleted lifting to restore.");
        }

        // the same rule as a save : a month of the same brand +
        // supplier / centre cannot be in two liftings
        DateOnly end =
            EndOf(last.StartMonth);

        HeadRow? overlap =
            (await ReadHeadsAsync(page))
                .FirstOrDefault(h =>
                    h.TargetKind == last.TargetKind
                    && h.BrandId == last.BrandId
                    && h.BranchId == last.BranchId
                    && string.Equals(h.SupplierCode.Trim(), last.SupplierCode.Trim(), StringComparison.OrdinalIgnoreCase)
                    && h.StartMonth <= end
                    && EndOf(h.StartMonth) >= last.StartMonth);

        if (overlap is not null)
        {
            throw new InvalidOperationException(
                $"{last.LiftingNo} ({YearText(last.StartMonth)}) cannot be restored : {overlap.LiftingNo} ({YearText(overlap.StartMonth)}) already covers some of its months.");
        }

        long id =
            last.LiftingId;

        DateOnly month =
            last.StartMonth;

        string empty =
            string.Empty;

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""Liftings""
            SET    ""IsDeleted""    = false,
                   ""DeletedBy""    = NULL,
                   ""DeletedDate""  = NULL,
                   ""ModifiedBy""   = {userId},
                   ""ModifiedDate"" = now()
            WHERE  ""LiftingId"" = {id}");

        await _context.Database.ExecuteSqlAsync($@"
            INSERT INTO public.""LiftingHistory""
                (""LiftingId"", ""Action"", ""BikeModelId"", ""Segment"", ""MonthStart"",
                 ""OldQty"", ""NewQty"", ""OldAmount"", ""NewAmount"", ""ChangedBy"", ""ChangedDate"")
            VALUES
                ({id}, 'Restored', 0, {empty}, {month}, 0, 0, 0, 0, {userId}, now())");

        await transaction.CommitAsync();

        return new LiftingRestoredDto
        {
            Code = last.LiftingNo
        };
    }


    //===========================================================
    // History of the page : LiftingHistory keeps one row per
    // month figure ; the rows of one save are told as one line
    //===========================================================

    public async Task<List<LiftingHistoryItemDto>> GetHistoryAsync
    (
        string pageType
    )
    {
        string page =
            CleanPage(pageType);

        List<HistoryRow> rows =
            await _context.Database
                .SqlQuery<HistoryRow>($@"
                    SELECT l.""LiftingNo""                          AS ""LiftingNo"",
                           h.""Action""                             AS ""Action"",
                           COALESCE(MAX(u.""FullName""), 'System')  AS ""UserName"",
                           MAX(h.""ChangedDate"")                   AS ""ChangedDate"",
                           COUNT(*)::int                            AS ""Lines""
                    FROM   public.""LiftingHistory"" h
                    JOIN   public.""Liftings"" l ON l.""LiftingId"" = h.""LiftingId""
                    LEFT   JOIN public.""UserProfiles"" u ON u.""UserProfileId"" = h.""ChangedBy""
                    WHERE  l.""PageType"" = {page}
                    GROUP  BY l.""LiftingNo"", h.""LiftingId"", h.""Action"", h.""ChangedBy"",
                              date_trunc('second', h.""ChangedDate"")
                    ORDER  BY MAX(h.""ChangedDate"") DESC, h.""LiftingId"" DESC
                    LIMIT  300")
                .ToListAsync();

        return rows
            .Select(r => new LiftingHistoryItemDto
            {
                ActivityType = r.Action,
                ActivityTitle = $"{r.LiftingNo} {r.Action.ToLowerInvariant()}",
                ActivityDescription =
                    r.Action == "Created" ? $"Target year added with {r.Lines} month figure(s)."
                    : r.Action == "Changed" ? $"{r.Lines} month figure(s) changed."
                    : r.Action == "Deleted" ? "Target year deleted."
                    : r.Action == "Restored" ? "Target year restored."
                    : $"{r.Lines} month figure(s).",
                PerformedByName = string.IsNullOrWhiteSpace(r.UserName) ? "System" : r.UserName,
                PerformedDate = r.ChangedDate
            })
            .ToList();
    }


    //===========================================================
    // The page's Analysis : every lifting running in the month
    //===========================================================

    public async Task<LiftingAnalysisDto> GetAnalysisAsync
    (
        string pageType,
        DateOnly? monthStart
    )
    {
        string page =
            CleanPage(pageType);

        List<HeadRow> heads =
            await ReadHeadsAsync(page);

        // no month asked : this month when a lifting runs in it,
        // else the nearest month one runs in - the latest before
        // today, else the first to come (owner 2027-01-01 : the
        // tab must not open empty)
        DateOnly month =
            FirstOf(monthStart ?? ThisMonth());

        if (monthStart is null
            && heads.Count > 0
            && !heads.Any(h => h.StartMonth <= month && EndOf(h.StartMonth) >= month))
        {
            List<DateOnly> before =
                heads.Select(h => EndOf(h.StartMonth)).Where(m => m < month).ToList();

            month =
                before.Count > 0
                    ? before.Max()
                    : heads.Min(h => h.StartMonth);
        }

        // the picker : every month any lifting covers
        SortedSet<DateOnly> covered =
            new();

        foreach (HeadRow h in heads)
        {
            foreach (DateOnly m in MonthsFrom(h.StartMonth))
            {
                covered.Add(m);
            }
        }

        covered.Add(ThisMonth());

        LiftingAnalysisDto result =
            new()
            {
                MonthStart = month,
                MonthLabel = MonthText(month),
                Months = covered
                    .Reverse()
                    .Select(m => new LiftingMonthDto { MonthStart = m, Label = MonthText(m) })
                    .ToList()
            };

        List<HeadRow> running =
            heads.Where(h => h.StartMonth <= month && EndOf(h.StartMonth) >= month).ToList();

        if (running.Count == 0)
        {
            return result;
        }

        List<LineRow> lines =
            await ReadLinesAsync(page);

        Names names =
            await ReadNamesAsync();

        List<ActualRow> actual =
            await ReadActualAsync(page, running.Min(h => h.StartMonth).AddYears(-1), month);

        foreach (HeadRow h in running)
        {
            List<LineRow> own =
                lines.Where(x => x.LiftingId == h.LiftingId).ToList();

            List<DateOnly> months =
                MonthsFrom(h.StartMonth);

            Name(names, h.BrandId, h.SupplierCode.Trim(), h.BranchId, out string brandName, out string supplierName, out string branchName);

            LiftingAnalysisLineDto Blank
            (
                long model,
                string segment
            )
            {
                return new LiftingAnalysisLineDto
                {
                    LiftingId = h.LiftingId,
                    PublicId = h.PublicId,
                    LiftingNo = h.LiftingNo,
                    TargetKind = h.TargetKind,
                    BrandId = h.BrandId,
                    BrandName = brandName,
                    SupplierCode = h.SupplierCode.Trim(),
                    SupplierName = supplierName,
                    BranchId = h.BranchId,
                    BranchName = branchName,
                    ModelId = model,
                    ModelName = model == 0
                        ? (segment.Length == 0
                            ? (page == PageMotorBikes ? "Other (no model)" : string.Empty)
                            : (segment == SegmentLubricant ? "Lubricant" : "Spare Parts"))
                        : (names.Models.TryGetValue(model, out string? n) ? n : $"Model #{model}"),
                    Segment = segment,
                    StartMonth = h.StartMonth,
                    EndMonth = EndOf(h.StartMonth),
                    TargetYearText = YearText(h.StartMonth)
                };
            }

            // the lifting's total line, then its model / segment lines
            LiftingAnalysisLineDto total =
                Blank(0, string.Empty);

            total.IsTotal = true;

            total.ModelName = string.Empty;

            Dictionary<(long, string), LiftingAnalysisLineDto> parts =
                new();

            LiftingAnalysisLineDto PartOf
            (
                long model,
                string segment
            )
            {
                if (!parts.TryGetValue((model, segment), out LiftingAnalysisLineDto? p))
                {
                    p = Blank(model, segment);

                    parts[(model, segment)] = p;
                }

                return p;
            }

            bool split =
                page == PageMotorBikes || page == PageSpareParts || h.TargetKind == LiftingKinds.Centre;

            foreach (DateOnly m in months)
            {
                (decimal q, decimal a) =
                    TotalOfMonth(own, m);

                total.YearTargetQty += q;

                total.YearTargetAmount += a;

                if (m <= month)
                {
                    total.YtdTargetQty += q;

                    total.YtdTargetAmount += a;
                }

                if (m == month)
                {
                    total.MonthTargetQty += q;

                    total.MonthTargetAmount += a;
                }
            }

            if (split)
            {
                foreach (LineRow l in own)
                {
                    // MB : the brand's own figure is not a model's
                    if (page == PageMotorBikes && l.ModelId == 0)
                    {
                        continue;
                    }

                    LiftingAnalysisLineDto p =
                        PartOf(l.ModelId, l.Segment.Trim().ToUpperInvariant());

                    p.YearTargetQty += l.Qty;

                    p.YearTargetAmount += l.Amount;

                    if (l.MonthStart <= month)
                    {
                        p.YtdTargetQty += l.Qty;

                        p.YtdTargetAmount += l.Amount;
                    }

                    if (l.MonthStart == month)
                    {
                        p.MonthTargetQty += l.Qty;

                        p.MonthTargetAmount += l.Amount;
                    }
                }
            }

            DateOnly lastStart =
                h.StartMonth.AddYears(-1);

            DateOnly lastMonth =
                month.AddYears(-1);

            foreach (var a in ActualOf(page, h, actual))
            {
                if (a.Other)
                {
                    continue;
                }

                bool thisYear =
                    a.Key.Month >= h.StartMonth && a.Key.Month <= month;

                bool lastYear =
                    a.Key.Month >= lastStart && a.Key.Month <= lastMonth;

                if (!thisYear && !lastYear)
                {
                    continue;
                }

                List<LiftingAnalysisLineDto> targets =
                    new() { total };

                if (split)
                {
                    targets.Add(PartOf(a.Key.Model, a.Key.Segment));
                }

                foreach (LiftingAnalysisLineDto t in targets)
                {
                    if (thisYear)
                    {
                        t.YtdActualQty += a.Qty;

                        t.YtdActualAmount += a.Amount;

                        if (a.Key.Month == month)
                        {
                            t.MonthActualQty += a.Qty;

                            t.MonthActualAmount += a.Amount;
                        }
                    }
                    else
                    {
                        t.YtdLastQty += a.Qty;

                        t.YtdLastAmount += a.Amount;

                        if (a.Key.Month == lastMonth)
                        {
                            t.MonthLastQty += a.Qty;

                            t.MonthLastAmount += a.Amount;
                        }
                    }
                }
            }

            result.Lines.Add(total);

            result.Lines.AddRange(
                parts.Values
                    .Where(p => p.YearTargetQty != 0 || p.YearTargetAmount != 0
                        || p.YtdActualQty != 0 || p.YtdActualAmount != 0
                        || p.YtdLastQty != 0 || p.YtdLastAmount != 0)
                    .OrderBy(p => p.ModelId == 0 && p.Segment.Length == 0 ? 1 : 0)
                    .ThenBy(p => p.Segment)
                    .ThenBy(p => p.ModelName));
        }

        // brand / centre order, the totals first within a lifting
        result.Lines =
            result.Lines
                .OrderBy(x => x.TargetKind)
                .ThenBy(x => x.BrandName)
                .ThenBy(x => x.BranchName)
                .ThenBy(x => x.SupplierName)
                .ThenBy(x => x.LiftingId)
                .ThenBy(x => x.IsTotal ? 0 : 1)
                .ToList();

        return result;
    }
}
