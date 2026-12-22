//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.FixedAssetsManagement;

using AppCore.Application.ServiceOperations.ServiceTools;

using AppCore.Domain.Common;

using AppCore.Infrastructure.Persistence;

using AppCore.Infrastructure.Platform.Accounting;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations.ServiceTools;


//===============================================================
// Tools Setup repository (Service Operations > Service Tools;
// owner 2026-12-14). Hand-written, NO Code Sync. Tables :
// ServiceTools_Setup.sql (plain SQL).
//
// A tool category, with Fixed Assets in use, is a dedicated asset
// group made / renamed / re-ruled BY FIXED ASSETS ITSELF (its own
// rules : the PPE / ACD ledgers, the depreciation) : straight line
// over the category's life in months, residual 0. Without Fixed
// Assets it is a plain category.
//===============================================================

public class ToolSetupRepository
    : IToolSetupRepository
{
    private readonly AppDbContext _context;

    private readonly IFaSetupRepository _faSetup;

    public ToolSetupRepository
    (
        AppDbContext context,
        IFaSetupRepository faSetup
    )
    {
        _context = context;
        _faSetup = faSetup;
    }


    //===========================================================
    // Rows
    //===========================================================

    private sealed class IdRow
    {
        public long Value { get; set; }
    }

    private sealed class CategoryRow
    {
        public long ToolCategoryId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string Code { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public long FaCategoryId { get; set; }

        public int LifeMonths { get; set; }

        public string Remarks { get; set; } = string.Empty;

        public bool IsActive { get; set; }
    }

    private sealed class TypeRow
    {
        public long ToolTypeId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string Code { get; set; } = string.Empty;

        public string PartNumber { get; set; } = string.Empty;

        public string Unit { get; set; } = string.Empty;

        public string ImagePath { get; set; } = string.Empty;

        public bool IsAllocatable { get; set; } = true;

        public string Name { get; set; } = string.Empty;

        public long ToolCategoryId { get; set; }

        public string TrackMode { get; set; } = string.Empty;

        public long BrandManagementId { get; set; }

        public decimal UsualCost { get; set; }

        public int CalibrationMonths { get; set; }

        public string Remarks { get; set; } = string.Empty;

        public bool IsActive { get; set; }
    }

    private sealed class BrandRow
    {
        public long BrandId { get; set; }

        public string BrandCode { get; set; } = string.Empty;

        public string BrandName { get; set; } = string.Empty;
    }

    private sealed class CountRow
    {
        public long Id { get; set; }

        public int Count { get; set; }
    }


    //===========================================================
    // Helpers
    //===========================================================

    private static string Cut(string? text, int max)
    {
        string clean =
            (text ?? string.Empty).Trim();

        return clean.Length > max ? clean[..max] : clean;
    }

    // Fixed Assets in use : its module is active and its tables are
    // there
    internal static async Task<bool> FixedAssetsInUseAsync
    (
        AppDbContext context
    )
    {
        List<IdRow> rows =
            await context.Database
                .SqlQuery<IdRow>($@"
                    SELECT CASE WHEN to_regclass('public.""FaCategories""') IS NOT NULL
                                 AND EXISTS (SELECT 1 FROM ""NavigationModules"" m
                                             WHERE  lower(m.""RouteKey"") = 'fixed-assets-management'
                                             AND    m.""IsDeleted"" = false
                                             AND    m.""IsActive"" = true)
                                THEN 1 ELSE 0 END::bigint AS ""Value""")
                .ToListAsync();

        return rows.Count > 0 && rows[0].Value == 1;
    }

    private async Task<string> NextCodeAsync
    (
        string table,
        string prefix,
        int digits
    )
    {
        string sql =
            $@"SELECT COALESCE(MAX(substring(x.""Code"" from '[0-9]+$')::bigint), 0) + 1 AS ""Value""
               FROM   public.""{table}"" x
               WHERE  x.""Code"" ~ @pattern";

        List<IdRow> rows =
            await _context.Database
                .SqlQueryRaw<IdRow>(sql, new Npgsql.NpgsqlParameter("pattern", $"^{prefix}-[0-9]+$"))
                .ToListAsync();

        long next =
            rows.Count > 0 ? rows[0].Value : 1;

        return $"{prefix}-{next.ToString().PadLeft(digits, '0')}";
    }

    private Task<List<CategoryRow>> ReadCategoriesAsync() =>
        _context.Database
            .SqlQuery<CategoryRow>($@"
                SELECT c.""ToolCategoryId"", c.""PublicId""::text AS ""PublicId"", c.""Code"", c.""Name"",
                       c.""FaCategoryId"", c.""LifeMonths"", c.""Remarks"", c.""IsActive""
                FROM   public.""ToolCategories"" c
                WHERE  c.""IsDeleted"" = false")
            .ToListAsync();

    private Task<List<TypeRow>> ReadTypesAsync() =>
        _context.Database
            .SqlQuery<TypeRow>($@"
                SELECT t.""ToolTypeId"", t.""PublicId""::text AS ""PublicId"", t.""Code"", t.""PartNumber"", t.""Unit"",
                       t.""ImagePath"", t.""IsAllocatable"", t.""Name"", t.""ToolCategoryId"",
                       t.""TrackMode"", t.""BrandManagementId"", t.""UsualCost"", t.""CalibrationMonths"", t.""Remarks"",
                       t.""IsActive""
                FROM   public.""ToolTypes"" t
                WHERE  t.""IsDeleted"" = false")
            .ToListAsync();

    private async Task<Dictionary<long, FaCategoryDto>> AssetGroupsAsync() =>
        AssetGroups(await LookupsAsync());

    // the Fixed Assets lookups (null : Fixed Assets not in use)
    private async Task<FaLookupsDto?> LookupsAsync() =>
        await FixedAssetsInUseAsync(_context) ? await _faSetup.GetLookupsAsync() : null;

    private static Dictionary<long, FaCategoryDto> AssetGroups(FaLookupsDto? lookups) =>
        lookups?.Categories.ToDictionary(c => c.FaCategoryId) ?? new();

    // the Posting Setup ledger of a purpose, "code  name" (empty :
    // not set)
    private string DefaultLedger
    (
        string purpose,
        FaLookupsDto lookups
    )
    {
        string code;

        try
        {
            code = (PostingLedgerCodes.TryGet(_context, purpose) ?? string.Empty).Trim();
        }
        catch
        {
            code = string.Empty;
        }

        if (code.Length == 0)
        {
            return string.Empty;
        }

        FaLedgerDto? ledger =
            lookups.Ledgers.FirstOrDefault(x => string.Equals(x.LedgerCode, code, StringComparison.OrdinalIgnoreCase));

        return ledger is null ? code : $"{code}  {ledger.LedgerName}";
    }

    private sealed class GuidRow
    {
        public Guid Value { get; set; }
    }

    // one asset group, active or not, as Fixed Assets tells it
    private async Task<FaCategoryDto?> GroupAsync
    (
        long faCategoryId
    )
    {
        List<GuidRow> rows =
            await _context.Database
                .SqlQuery<GuidRow>($@"
                    SELECT c.""PublicId"" AS ""Value""
                    FROM   public.""FaCategories"" c
                    WHERE  c.""FaCategoryId"" = {faCategoryId}
                    AND    c.""IsDeleted"" = false")
                .ToListAsync();

        return rows.Count == 0 ? null : await _faSetup.GetCategoryAsync(rows[0].Value);
    }

    private async Task<List<BrandRow>> ReadBrandsAsync()
    {
        List<IdRow> exists =
            await _context.Database
                .SqlQuery<IdRow>($@"SELECT CASE WHEN to_regclass('public.""BrandManagements""') IS NULL THEN 0 ELSE 1 END::bigint AS ""Value""")
                .ToListAsync();

        if (exists.Count == 0 || exists[0].Value == 0)
        {
            return new();
        }

        return await _context.Database
            .SqlQuery<BrandRow>($@"
                SELECT b.""BrandManagementId""        AS ""BrandId"",
                       COALESCE(b.""BrandCode"", '')  AS ""BrandCode"",
                       COALESCE(b.""BrandName"", '')  AS ""BrandName""
                FROM   public.""BrandManagements"" b
                WHERE  b.""IsDeleted"" = false
                ORDER  BY b.""BrandName""")
            .ToListAsync();
    }

    private static ToolCategoryDto CategoryDto
    (
        CategoryRow c,
        Dictionary<long, FaCategoryDto> groups,
        Dictionary<long, int> typeCounts
    )
    {
        groups.TryGetValue(c.FaCategoryId, out FaCategoryDto? g);

        return new ToolCategoryDto
        {
            ToolCategoryId = c.ToolCategoryId,
            PublicId = c.PublicId,
            Code = c.Code,
            Name = c.Name,
            FaCategoryId = c.FaCategoryId,
            AssetGroupCode = g?.Code ?? string.Empty,
            CostLedgerCode = g?.CostLedgerCode ?? string.Empty,
            CostLedgerName = g?.CostLedgerName ?? string.Empty,
            AccumLedgerCode = g?.AccumLedgerCode ?? string.Empty,
            AccumLedgerName = g?.AccumLedgerName ?? string.Empty,
            Method = g?.Method ?? "StraightLine",
            RatePercent = g?.RatePercent ?? 0,
            ResidualPercent = g?.ResidualPercent ?? 0,
            ExpenseLedgerCode = g?.ExpenseLedgerCode ?? string.Empty,
            GainLedgerCode = g?.GainLedgerCode ?? string.Empty,
            LossLedgerCode = g?.LossLedgerCode ?? string.Empty,
            AssetCount = g?.AssetCount ?? 0,
            LifeMonths = g is not null && g.LifeMonths > 0 ? g.LifeMonths : c.LifeMonths,
            RuleText = g?.RuleText ?? string.Empty,
            IsDeclared = g?.IsDeclared ?? false,
            ToolTypeCount = typeCounts.TryGetValue(c.ToolCategoryId, out int n) ? n : 0,
            Remarks = c.Remarks,
            IsActive = c.IsActive
        };
    }


    //===========================================================
    // Setup
    //===========================================================

    public async Task<ToolSetupDto> GetSetupAsync()
    {
        bool fa =
            await FixedAssetsInUseAsync(_context);

        FaLookupsDto? lookups =
            fa ? await _faSetup.GetLookupsAsync() : null;

        Dictionary<long, FaCategoryDto> groups =
            AssetGroups(lookups);

        List<CategoryRow> categories =
            await ReadCategoriesAsync();

        List<TypeRow> types =
            await ReadTypesAsync();

        List<BrandRow> brands =
            await ReadBrandsAsync();

        Dictionary<long, int> toolCounts =
            (await _context.Database
                .SqlQuery<CountRow>($@"
                    SELECT t.""ToolTypeId"" AS ""Id"", COUNT(*)::int AS ""Count""
                    FROM   public.""ServiceTools"" t
                    WHERE  t.""IsDeleted"" = false AND t.""ToolTypeId"" > 0
                    GROUP  BY t.""ToolTypeId""")
                .ToListAsync())
            .ToDictionary(x => x.Id, x => x.Count);

        Dictionary<long, int> typeCounts =
            types.GroupBy(t => t.ToolCategoryId).ToDictionary(g => g.Key, g => g.Count());

        Dictionary<long, string> categoryNames =
            categories.ToDictionary(c => c.ToolCategoryId, c => c.Name);

        Dictionary<long, string> brandNames =
            brands.ToDictionary(b => b.BrandId, b => b.BrandName);

        HashSet<long> linked =
            categories.Select(c => c.FaCategoryId).Where(id => id > 0).ToHashSet();

        string nextCategoryCode =
            await NextCodeAsync("ToolCategories", "TCT", 4);

        string nextTypeCode =
            await NextCodeAsync("ToolTypes", "TTY", 5);

        return new ToolSetupDto
        {
            FixedAssetsInUse = fa,
            NextCategoryCode = nextCategoryCode,
            NextTypeCode = nextTypeCode,
            PpeSubGroup = lookups?.PpeSubGroup ?? string.Empty,
            AcdSubGroup = lookups?.AcdSubGroup ?? string.Empty,
            Ledgers = (lookups?.Ledgers ?? new())
                .Where(x => x.LedgerType == "General")
                .Select(x => new ToolLedgerDto { LedgerCode = x.LedgerCode, LedgerName = x.LedgerName })
                .ToList(),
            DefaultExpenseLedger = lookups is null ? string.Empty : DefaultLedger("ASSET-DEPRECIATION-EXPENSE", lookups),
            DefaultGainLedger = lookups is null ? string.Empty : DefaultLedger("ASSET-DISPOSAL-GAIN", lookups),
            DefaultLossLedger = lookups is null ? string.Empty : DefaultLedger("ASSET-DISPOSAL-LOSS", lookups),
            Categories = categories
                .OrderBy(c => c.Name)
                .Select(c => CategoryDto(c, groups, typeCounts))
                .ToList(),
            Types = types
                .OrderBy(t => categoryNames.TryGetValue(t.ToolCategoryId, out string? n) ? n : string.Empty)
                .ThenBy(t => t.Name)
                .Select(t => new ToolTypeDto
                {
                    ToolTypeId = t.ToolTypeId,
                    PublicId = t.PublicId,
                    Code = t.Code,
                    PartNumber = t.PartNumber,
                    Unit = t.Unit,
                    ImagePath = t.ImagePath,
                    IsAllocatable = t.IsAllocatable,
                    Name = t.Name,
                    ToolCategoryId = t.ToolCategoryId,
                    CategoryName = categoryNames.TryGetValue(t.ToolCategoryId, out string? n) ? n : string.Empty,
                    TrackMode = t.TrackMode,
                    BrandManagementId = t.BrandManagementId,
                    BrandName = brandNames.TryGetValue(t.BrandManagementId, out string? b) ? b : string.Empty,
                    UsualCost = t.UsualCost,
                    CalibrationMonths = t.CalibrationMonths,
                    Remarks = t.Remarks,
                    IsActive = t.IsActive,
                    ToolCount = toolCounts.TryGetValue(t.ToolTypeId, out int c) ? c : 0
                })
                .ToList(),
            Brands = brands
                .Select(b => new ToolLookupDto { Id = b.BrandId, Code = b.BrandCode, Name = b.BrandName })
                .ToList(),
            FreeAssetGroups = groups.Values
                .Where(g => g.IsActive && !linked.Contains(g.FaCategoryId))
                .OrderBy(g => g.Name)
                .Select(g => new ToolAssetGroupDto
                {
                    FaCategoryId = g.FaCategoryId,
                    Code = g.Code,
                    Name = g.Name,
                    CapitalThreshold = g.CapitalThreshold,
                    AllowGroupCard = g.AllowGroupCard,
                    RuleText = g.RuleText,
                    Method = g.Method,
                    RatePercent = g.RatePercent,
                    LifeMonths = g.LifeMonths,
                    ResidualPercent = g.ResidualPercent,
                    CostLedgerCode = g.CostLedgerCode,
                    CostLedgerName = g.CostLedgerName,
                    AccumLedgerCode = g.AccumLedgerCode,
                    AccumLedgerName = g.AccumLedgerName,
                    ExpenseLedgerCode = g.ExpenseLedgerCode,
                    GainLedgerCode = g.GainLedgerCode,
                    LossLedgerCode = g.LossLedgerCode,
                    AssetCount = g.AssetCount
                })
                .ToList()
        };
    }


    //===========================================================
    // Tool categories
    //===========================================================

    public async Task<ToolCategoryDto> SaveCategoryAsync
    (
        Guid? publicId,
        ToolCategorySaveDto input,
        long userId
    )
    {
        List<CategoryRow> categories =
            await ReadCategoriesAsync();

        CategoryRow? old =
            publicId is null
                ? null
                : categories.FirstOrDefault(c => string.Equals(c.PublicId, publicId.Value.ToString(), StringComparison.OrdinalIgnoreCase))
                  ?? throw new KeyNotFoundException("The tool category was not found (it may have been deleted).");

        string name =
            Cut(input.Name, 90);

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Give the category's name.");
        }

        if (categories.Any(c => c.ToolCategoryId != (old?.ToolCategoryId ?? 0) && string.Equals(c.Name, name, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException($"A tool category named \"{name}\" exists already.");
        }

        string remarks =
            Cut(input.Remarks, 500);

        bool fa =
            await FixedAssetsInUseAsync(_context);

        int months =
            input.LifeMonths;

        long faCategoryId =
            old?.FaCategoryId ?? 0;

        // the method, as Depreciation of Fixed Assets
        string method =
            new[] { "StraightLine", "ReducingBalance", "None" }
                .FirstOrDefault(x => string.Equals(x, (input.Method ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? "StraightLine";

        decimal rate =
            Math.Round(input.RatePercent, 3);

        if (fa)
        {
            if (method == "StraightLine" && (months < 1 || months > 1200))
            {
                throw new InvalidOperationException("Give the life its tools are depreciated over : 1 to 1200 months.");
            }

            if (method == "ReducingBalance" && (rate <= 0 || rate > 100))
            {
                throw new InvalidOperationException("Give the reducing balance rate : above 0 to 100 % a year.");
            }

            if (method != "None" && (input.ResidualPercent < 0 || input.ResidualPercent >= 100))
            {
                throw new InvalidOperationException("The residual value must be 0 to below 100 %.");
            }

            // only straight line is over months ; the others keep none
            if (method != "StraightLine")
            {
                months = 0;
            }

            if (method != "ReducingBalance")
            {
                rate = 0;
            }

            // a new category : an asset group already there, or a new
            // one made by Fixed Assets
            if (faCategoryId == 0 && input.LinkFaCategoryId > 0)
            {
                if (await GroupAsync(input.LinkFaCategoryId) is null)
                {
                    throw new InvalidOperationException("The asset group was not found.");
                }

                if (categories.Any(c => c.FaCategoryId == input.LinkFaCategoryId))
                {
                    throw new InvalidOperationException("That asset group is a tool category already.");
                }

                faCategoryId = input.LinkFaCategoryId;
            }

            FaCategoryDto group;

            if (faCategoryId == 0)
            {
                group =
                    await _faSetup.SaveCategoryAsync(
                        null,
                        new FaCategoryDto
                        {
                            Name = name,
                            AllowGroupCard = true,
                            IsActive = input.IsActive,
                            Remarks = $"Workshop tools (Service Tools > Tools Setup){(remarks.Length > 0 ? " : " + remarks : string.Empty)}"
                        },
                        userId);

                faCategoryId = group.FaCategoryId;
            }
            else
            {
                group =
                    await GroupAsync(faCategoryId)
                    ?? throw new InvalidOperationException("The category's asset group was not found in Fixed Assets.");

                // the name and the state follow the category
                if (!string.Equals(group.Name, name, StringComparison.Ordinal) || group.IsActive != input.IsActive)
                {
                    group.Name = name;
                    group.IsActive = input.IsActive;
                    group.AllowGroupCard = true;

                    group =
                        await _faSetup.SaveCategoryAsync(group.PublicId, group, userId);
                }
            }

            // the depreciation, as Depreciation of Fixed Assets :
            // straight line over the months, the residual and the
            // expense / gain / loss ledgers (Fixed Assets checks them)
            FaCategoryDto rule =
                await _faSetup.GetCategoryAsync(group.PublicId);

            decimal residual =
                method == "None" ? 0 : Math.Round(input.ResidualPercent, 3);

            string expense = method == "None" ? string.Empty : (input.ExpenseLedgerCode ?? string.Empty).Trim();
            string gain = (input.GainLedgerCode ?? string.Empty).Trim();
            string loss = (input.LossLedgerCode ?? string.Empty).Trim();

            if (rule.Method != method || rule.LifeMonths != months || rule.LifeYears != 0 || rule.RatePercent != rate
                || rule.ResidualPercent != residual
                || !string.Equals(rule.ExpenseLedgerCode ?? string.Empty, expense, StringComparison.OrdinalIgnoreCase)
                || !string.Equals(rule.GainLedgerCode ?? string.Empty, gain, StringComparison.OrdinalIgnoreCase)
                || !string.Equals(rule.LossLedgerCode ?? string.Empty, loss, StringComparison.OrdinalIgnoreCase))
            {
                rule.Method = method;
                rule.LifeMonths = months;
                rule.LifeYears = 0;
                rule.RatePercent = rate;
                rule.ResidualPercent = residual;
                rule.ExpenseLedgerCode = expense;
                rule.GainLedgerCode = gain;
                rule.LossLedgerCode = loss;

                await _faSetup.SaveDepreciationAsync(group.PublicId, rule, userId);
            }
        }
        else
        {
            months =
                Math.Max(0, Math.Min(1200, months));
        }

        long id;

        if (old is null)
        {
            string code =
                await NextCodeAsync("ToolCategories", "TCT", 4);

            List<IdRow> ids =
                await _context.Database
                    .SqlQuery<IdRow>($@"
                        INSERT INTO public.""ToolCategories""
                            (""Code"", ""Name"", ""FaCategoryId"", ""LifeMonths"", ""Remarks"", ""IsActive"", ""CreatedBy"", ""CreatedDate"")
                        VALUES
                            ({code}, {name}, {faCategoryId}, {months}, {remarks}, {input.IsActive}, {userId}, now())
                        RETURNING ""ToolCategoryId"" AS ""Value""")
                    .ToListAsync();

            id = ids[0].Value;
        }
        else
        {
            id = old.ToolCategoryId;

            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ToolCategories""
                SET    ""Name""         = {name},
                       ""FaCategoryId"" = {faCategoryId},
                       ""LifeMonths""   = {months},
                       ""Remarks""      = {remarks},
                       ""IsActive""     = {input.IsActive},
                       ""ModifiedBy""   = {userId},
                       ""ModifiedDate"" = now()
                WHERE  ""ToolCategoryId"" = {id}");
        }

        CategoryRow saved =
            (await ReadCategoriesAsync()).First(c => c.ToolCategoryId == id);

        await AddHistoryAsync(CategoryEntity, id, old is null ? "Create" : "Update", old is null ? "Tool Category Created" : "Tool Category Updated",
            $"Tool category '{saved.Name}' ({saved.Code}) {(old is null ? "created" : "updated")}.", userId);

        Dictionary<long, int> typeCounts =
            (await ReadTypesAsync()).GroupBy(t => t.ToolCategoryId).ToDictionary(g => g.Key, g => g.Count());

        return CategoryDto(saved, await AssetGroupsAsync(), typeCounts);
    }

    public async Task DeleteCategoryAsync
    (
        Guid publicId,
        long userId
    )
    {
        CategoryRow c =
            (await ReadCategoriesAsync())
                .FirstOrDefault(x => string.Equals(x.PublicId, publicId.ToString(), StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The tool category was not found.");

        int types =
            (await ReadTypesAsync()).Count(t => t.ToolCategoryId == c.ToolCategoryId);

        if (types > 0)
        {
            throw new InvalidOperationException($"{c.Name} has {types} tool type(s) : delete or move them first.");
        }

        // its asset group stays in Fixed Assets (its ledgers, any
        // card) ; it is no longer a tool category
        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolCategories""
            SET    ""IsDeleted""   = true,
                   ""DeletedBy""   = {userId},
                   ""DeletedDate"" = now()
            WHERE  ""ToolCategoryId"" = {c.ToolCategoryId}");

        await AddHistoryAsync(CategoryEntity, c.ToolCategoryId, "Delete", "Tool Category Deleted",
            $"Tool category '{c.Name}' ({c.Code}) deleted.", userId);
    }


    //===========================================================
    // Tool types
    //===========================================================

    public async Task<ToolTypeDto> SaveTypeAsync
    (
        Guid? publicId,
        ToolTypeSaveDto input,
        long userId
    )
    {
        List<TypeRow> types =
            await ReadTypesAsync();

        TypeRow? old =
            publicId is null
                ? null
                : types.FirstOrDefault(t => string.Equals(t.PublicId, publicId.Value.ToString(), StringComparison.OrdinalIgnoreCase))
                  ?? throw new KeyNotFoundException("The tool type was not found (it may have been deleted).");

        string name =
            Cut(input.Name, 150);

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Give the tool's name.");
        }

        if (types.Any(t => t.ToolTypeId != (old?.ToolTypeId ?? 0) && string.Equals(t.Name, name, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException($"A tool named \"{name}\" exists already.");
        }

        string partNumber =
            Cut(input.PartNumber, 60);

        if (partNumber.Length > 0
            && types.Any(t => t.ToolTypeId != (old?.ToolTypeId ?? 0) && string.Equals(t.PartNumber, partNumber, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException($"Part number {partNumber} is used by another tool.");
        }

        string unit =
            Cut(input.Unit, 20);

        if (unit.Length == 0)
        {
            unit = "Pcs";
        }

        CategoryRow category =
            (await ReadCategoriesAsync()).FirstOrDefault(c => c.ToolCategoryId == input.ToolCategoryId)
            ?? throw new InvalidOperationException("Choose the tool category.");

        if (!category.IsActive && category.ToolCategoryId != old?.ToolCategoryId)
        {
            throw new InvalidOperationException($"{category.Name} is inactive : choose another category.");
        }

        string mode =
            string.Equals(input.TrackMode, ToolTrackModes.Count, StringComparison.OrdinalIgnoreCase)
                ? ToolTrackModes.Count
                : ToolTrackModes.Single;

        if (old is not null && old.TrackMode != mode)
        {
            List<CountRow> used =
                await _context.Database
                    .SqlQuery<CountRow>($@"
                        SELECT 0::bigint AS ""Id"", COUNT(*)::int AS ""Count""
                        FROM   public.""ServiceTools"" t
                        WHERE  t.""IsDeleted"" = false AND t.""ToolTypeId"" = {old.ToolTypeId}")
                    .ToListAsync();

            if (used.Count > 0 && used[0].Count > 0)
            {
                throw new InvalidOperationException("Tools of this type are in the register : it cannot change from single to counted (or back).");
            }
        }

        decimal cost =
            Math.Round(input.UsualCost, 2, MidpointRounding.AwayFromZero);

        if (cost < 0)
        {
            throw new InvalidOperationException("The usual cost cannot be negative.");
        }

        if (input.CalibrationMonths < 0 || input.CalibrationMonths > 120)
        {
            throw new InvalidOperationException("Calibrated every 0 to 120 months.");
        }

        long brand =
            Math.Max(0, input.BrandManagementId);

        if (brand > 0 && !(await ReadBrandsAsync()).Any(b => b.BrandId == brand))
        {
            throw new InvalidOperationException("The brand was not found.");
        }

        string remarks =
            Cut(input.Remarks, 500);

        long id;

        if (old is null)
        {
            string code =
                await NextCodeAsync("ToolTypes", "TTY", 5);

            List<IdRow> ids =
                await _context.Database
                    .SqlQuery<IdRow>($@"
                        INSERT INTO public.""ToolTypes""
                            (""Code"", ""PartNumber"", ""Unit"", ""Name"", ""ToolCategoryId"", ""TrackMode"", ""BrandManagementId"", ""UsualCost"",
                             ""CalibrationMonths"", ""Remarks"", ""IsActive"", ""IsAllocatable"", ""CreatedBy"", ""CreatedDate"")
                        VALUES
                            ({code}, {partNumber}, {unit}, {name}, {category.ToolCategoryId}, {mode}, {brand}, {cost},
                             {input.CalibrationMonths}, {remarks}, {input.IsActive}, {input.IsAllocatable}, {userId}, now())
                        RETURNING ""ToolTypeId"" AS ""Value""")
                    .ToListAsync();

            id = ids[0].Value;
        }
        else
        {
            id = old.ToolTypeId;

            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ToolTypes""
                SET    ""Name""              = {name},
                       ""PartNumber""        = {partNumber},
                       ""Unit""              = {unit},
                       ""ToolCategoryId""    = {category.ToolCategoryId},
                       ""TrackMode""         = {mode},
                       ""BrandManagementId"" = {brand},
                       ""UsualCost""         = {cost},
                       ""CalibrationMonths"" = {input.CalibrationMonths},
                       ""Remarks""           = {remarks},
                       ""IsActive""          = {input.IsActive},
                       ""IsAllocatable""     = {input.IsAllocatable},
                       ""ModifiedBy""        = {userId},
                       ""ModifiedDate""      = now()
                WHERE  ""ToolTypeId"" = {id}");
        }

        await AddHistoryAsync(TypeEntity, id, old is null ? "Create" : "Update", old is null ? "Tool Created" : "Tool Updated",
            $"Tool '{name}' ({old?.Code ?? (await ReadTypesAsync()).First(t => t.ToolTypeId == id).Code}) {(old is null ? "created" : "updated")}.", userId);

        return (await GetSetupAsync()).Types.First(t => t.ToolTypeId == id);
    }

    public async Task DeleteTypeAsync
    (
        Guid publicId,
        long userId
    )
    {
        TypeRow t =
            (await ReadTypesAsync())
                .FirstOrDefault(x => string.Equals(x.PublicId, publicId.ToString(), StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The tool type was not found.");

        List<CountRow> used =
            await _context.Database
                .SqlQuery<CountRow>($@"
                    SELECT 0::bigint AS ""Id"", COUNT(*)::int AS ""Count""
                    FROM   public.""ServiceTools"" s
                    WHERE  s.""IsDeleted"" = false AND s.""ToolTypeId"" = {t.ToolTypeId}")
                .ToListAsync();

        if (used.Count > 0 && used[0].Count > 0)
        {
            throw new InvalidOperationException($"{t.Name} has {used[0].Count} tool(s) in the register : make it inactive instead.");
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolTypes""
            SET    ""IsDeleted""   = true,
                   ""DeletedBy""   = {userId},
                   ""DeletedDate"" = now()
            WHERE  ""ToolTypeId"" = {t.ToolTypeId}");

        await AddHistoryAsync(TypeEntity, t.ToolTypeId, "Delete", "Tool Deleted",
            $"Tool '{t.Name}' ({t.Code}) deleted.", userId);
    }


    //===========================================================
    // Restore : the most recently deleted one (as Accessories)
    //===========================================================

    private sealed class DeletedRow
    {
        public long Id { get; set; }

        public string Code { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public string PartNumber { get; set; } = string.Empty;

        public long ParentId { get; set; }
    }

    public async Task<ToolTypeDto> RestoreTypeAsync
    (
        long userId
    )
    {
        DeletedRow d =
            (await _context.Database
                .SqlQuery<DeletedRow>($@"
                    SELECT t.""ToolTypeId"" AS ""Id"", t.""Code"", t.""Name"", t.""PartNumber"", t.""ToolCategoryId"" AS ""ParentId""
                    FROM   public.""ToolTypes"" t
                    WHERE  t.""IsDeleted"" = true
                    ORDER  BY t.""DeletedDate"" DESC NULLS LAST, t.""ToolTypeId"" DESC
                    LIMIT  1")
                .ToListAsync())
            .FirstOrDefault()
            ?? throw new KeyNotFoundException("There is no deleted tool to restore.");

        if (!(await ReadCategoriesAsync()).Any(c => c.ToolCategoryId == d.ParentId))
        {
            throw new InvalidOperationException($"{d.Name} : its tool category is deleted ; restore the category first.");
        }

        List<TypeRow> live =
            await ReadTypesAsync();

        if (live.Any(t => string.Equals(t.Name, d.Name, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException($"A tool named \"{d.Name}\" exists already : {d.Name} cannot be restored.");
        }

        if (d.PartNumber.Length > 0 && live.Any(t => string.Equals(t.PartNumber, d.PartNumber, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException($"Part number {d.PartNumber} is used by another tool : {d.Name} cannot be restored.");
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolTypes""
            SET    ""IsDeleted""    = false,
                   ""DeletedBy""    = NULL,
                   ""DeletedDate""  = NULL,
                   ""ModifiedBy""   = {userId},
                   ""ModifiedDate"" = now()
            WHERE  ""ToolTypeId"" = {d.Id}");

        await AddHistoryAsync(TypeEntity, d.Id, "Restore", "Tool Restored",
            $"Tool '{d.Name}' ({d.Code}) restored.", userId);

        return (await GetSetupAsync()).Types.First(t => t.ToolTypeId == d.Id);
    }

    public async Task<ToolCategoryDto> RestoreCategoryAsync
    (
        long userId
    )
    {
        DeletedRow d =
            (await _context.Database
                .SqlQuery<DeletedRow>($@"
                    SELECT c.""ToolCategoryId"" AS ""Id"", c.""Code"", c.""Name"", ''::text AS ""PartNumber"", c.""FaCategoryId"" AS ""ParentId""
                    FROM   public.""ToolCategories"" c
                    WHERE  c.""IsDeleted"" = true
                    ORDER  BY c.""DeletedDate"" DESC NULLS LAST, c.""ToolCategoryId"" DESC
                    LIMIT  1")
                .ToListAsync())
            .FirstOrDefault()
            ?? throw new KeyNotFoundException("There is no deleted tool category to restore.");

        List<CategoryRow> live =
            await ReadCategoriesAsync();

        if (live.Any(c => string.Equals(c.Name, d.Name, StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException($"A tool category named \"{d.Name}\" exists already : {d.Name} cannot be restored.");
        }

        if (d.ParentId > 0 && live.Any(c => c.FaCategoryId == d.ParentId))
        {
            throw new InvalidOperationException($"{d.Name} : its asset group is used by another tool category now.");
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolCategories""
            SET    ""IsDeleted""    = false,
                   ""DeletedBy""    = NULL,
                   ""DeletedDate""  = NULL,
                   ""ModifiedBy""   = {userId},
                   ""ModifiedDate"" = now()
            WHERE  ""ToolCategoryId"" = {d.Id}");

        await AddHistoryAsync(CategoryEntity, d.Id, "Restore", "Tool Category Restored",
            $"Tool category '{d.Name}' ({d.Code}) restored.", userId);

        CategoryRow saved =
            (await ReadCategoriesAsync()).First(c => c.ToolCategoryId == d.Id);

        Dictionary<long, int> typeCounts =
            (await ReadTypesAsync()).GroupBy(t => t.ToolCategoryId).ToDictionary(g => g.Key, g => g.Count());

        return CategoryDto(saved, await AssetGroupsAsync(), typeCounts);
    }


    //===========================================================
    // Activity history (the list page's History drawer)
    //===========================================================

    public const string HistoryModule = "Service Tools";

    public const string TypeEntity = "Tools Master";

    public const string CategoryEntity = "Tool Categories";

    private async Task AddHistoryAsync
    (
        string entity,
        long id,
        string type,
        string title,
        string description,
        long userId
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = entity,
                EntityId = id,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = description.Length > 1000 ? description[..1000] : description,
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });

        await _context.SaveChangesAsync();
    }

    //===========================================================
    // The tool's photo (the controller keeps the file)
    //===========================================================

    public async Task<string?> GetTypeCodeAsync
    (
        Guid publicId
    )
    {
        TypeRow? t =
            (await ReadTypesAsync())
                .FirstOrDefault(x => string.Equals(x.PublicId, publicId.ToString(), StringComparison.OrdinalIgnoreCase));

        return t?.Code;
    }

    public async Task<string> SetTypeImageAsync
    (
        Guid publicId,
        string imagePath,
        long userId
    )
    {
        TypeRow t =
            (await ReadTypesAsync())
                .FirstOrDefault(x => string.Equals(x.PublicId, publicId.ToString(), StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The tool was not found.");

        string path =
            Cut(imagePath, 300);

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolTypes""
            SET    ""ImagePath""    = {path},
                   ""ModifiedBy""   = {userId},
                   ""ModifiedDate"" = now()
            WHERE  ""ToolTypeId"" = {t.ToolTypeId}");

        return t.ImagePath;
    }
}
