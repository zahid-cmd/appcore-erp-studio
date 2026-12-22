//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.ServiceOperations.ServiceTools;

using AppCore.Application.Platform.Accounting;

using AppCore.Application.FixedAssetsManagement;

using AppCore.Domain.Entities.FixedAssetsManagement;

using AppCore.Infrastructure.Platform.Accounting;

using AppCore.Domain.Platform.Accounting;

using AppCore.Domain.Entities.HumanResourceManangement.EmployeeManagement;

using AppCore.Domain.Entities.ServiceOperations;

using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations.ServiceTools;


//===============================================================
// Service Tools repository (Service Operations; owner
// 2026-12-13). Hand-written, NO Code Sync.
//
// Tables (Database/ServiceTools_Engine.sql; no entity, plain SQL) :
//   ToolHolders          central tool store / bay / toolbox / technician /
//                        shared pool of a service centre
//   ToolBayAssignments   who held a bay, from / to
//   ServiceTools         the register
//   ServiceToolHistory   every change
//   ToolCounts           periodic counts and bay handovers
//   ToolCountLines       expected / found / damaged
//
// Read only from the rest : Branches (the service centres, as
// Workshop Configuration tells them), WorkshopBays,
// WorkshopTechnicians, HrEmployees, FaAssets. Nothing is written
// to them.
//
// Rules
//   - the central tool store, every bay and its toolbox are made when the
//     setup is read (missing ones only)
//   - a bay's technician is set here once ; then it changes only
//     by a handover count (giver = the bay's technician)
//   - a count compares the register with what is found : a single
//     tool not found becomes Lost, a counted item takes the found
//     quantity, damaged ones turn the condition to Damaged
//   - a tool whose Fixed Asset is disposed, written off or lost
//     shows Retired
//===============================================================

public class ServiceToolsRepository
    : IServiceToolsRepository
{
    private readonly AppDbContext _context;

    private static readonly string[] Conditions =
        { "Good", "Fair", "Damaged" };

    private static readonly string[] Statuses =
        { "In Use", "Under Repair", "Lost", "Retired" };

    // the statuses a count looks for
    private static readonly string[] CountedStatuses =
        { "In Use", "Under Repair" };

    // Fixed Assets statuses that retire the tool
    private static readonly string[] AssetGone =
        { "disposed", "written off", "lost" };

    // TALC-<branch>-<year>-<month>-00001 (allocations)
    private readonly IVoucherNumberService _numbers;

    // a count's shorts on an asset card : written off BY FIXED ASSETS
    // (owner 2026-12-19)
    private readonly IFaMovementsRepository _faMovements;

    private readonly IVoucherLedgerRepository _ledgers;

    public ServiceToolsRepository
    (
        AppDbContext context,
        IVoucherNumberService numbers,
        IFaMovementsRepository faMovements,
        IVoucherLedgerRepository ledgers
    )
    {
        _context = context;

        _numbers = numbers;

        _faMovements = faMovements;

        _ledgers = ledgers;
    }


    //===========================================================
    // Rows (plain SQL)
    //===========================================================

    private sealed class IdRow
    {
        public long Value { get; set; }
    }

    private sealed class HolderRow
    {
        public long ToolHolderId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string Code { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public string HolderType { get; set; } = string.Empty;

        public long BranchId { get; set; }

        public long WorkshopBayId { get; set; }

        public long WorkshopTechnicianId { get; set; }

        public long CustodianEmployeeId { get; set; }

        public long[] MemberBayIds { get; set; } = Array.Empty<long>();

        public string Remarks { get; set; } = string.Empty;

        public bool IsActive { get; set; }
    }

    private sealed class ToolRow
    {
        public long ServiceToolId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string ToolNo { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public string Category { get; set; } = string.Empty;

        public string TrackMode { get; set; } = string.Empty;

        public string SerialNo { get; set; } = string.Empty;

        public int Quantity { get; set; }

        public long BranchId { get; set; }

        public long ToolHolderId { get; set; }

        public string Condition { get; set; } = string.Empty;

        public string Status { get; set; } = string.Empty;

        public long FaAssetId { get; set; }

        public DateOnly? NextCalibrationDate { get; set; }

        public string Remarks { get; set; } = string.Empty;

        public bool IsDeleted { get; set; }

        public decimal UnitCost { get; set; }

        public DateOnly? PurchaseDate { get; set; }

        public string PurchaseNo { get; set; } = string.Empty;

        public long ToolTypeId { get; set; }

        public string StoragePlace { get; set; } = string.Empty;
    }

    private sealed class AssetRow
    {
        public long FaAssetId { get; set; }

        public string AssetNo { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public long BranchId { get; set; }

        public string Status { get; set; } = string.Empty;

        public decimal BookValue { get; set; }
    }

    private sealed class HistoryRow
    {
        public string Action { get; set; } = string.Empty;

        public string Note { get; set; } = string.Empty;

        public long OldHolderId { get; set; }

        public long NewHolderId { get; set; }

        public int OldQty { get; set; }

        public int NewQty { get; set; }

        public string OldStatus { get; set; } = string.Empty;

        public string NewStatus { get; set; } = string.Empty;

        public string CountNo { get; set; } = string.Empty;

        public DateTime ChangedDate { get; set; }
    }

    private sealed class CountRow
    {
        public long ToolCountId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string CountNo { get; set; } = string.Empty;

        public string CountType { get; set; } = string.Empty;

        public DateOnly CountDate { get; set; }

        public long BranchId { get; set; }

        public long ToolHolderId { get; set; }

        public long GiverTechnicianId { get; set; }

        public long ReceiverTechnicianId { get; set; }

        public bool IsSigned { get; set; }

        public DateOnly? SignedDate { get; set; }

        public string Remarks { get; set; } = string.Empty;

        public int LineCount { get; set; }

        public int MissingQty { get; set; }

        public int DamagedQty { get; set; }
    }

    private sealed class CountLineRow
    {
        public long ServiceToolId { get; set; }

        public long ToolHolderId { get; set; }

        public int ExpectedQty { get; set; }

        public int FoundQty { get; set; }

        public int DamagedQty { get; set; }

        public string Note { get; set; } = string.Empty;
    }

    private sealed class CategoryRow
    {
        public string Value { get; set; } = string.Empty;
    }

    private sealed class CountByRow
    {
        public long ToolHolderId { get; set; }

        public int Tools { get; set; }
    }

    // the names the answers show
    private sealed class Names
    {
        public List<ToolLookupDto> Centres { get; init; } = new();

        public Dictionary<long, string> Branches { get; init; } = new();

        public Dictionary<long, ToolLookupDto> Bays { get; init; } = new();

        public Dictionary<long, ToolLookupDto> Technicians { get; init; } = new();

        public Dictionary<long, ToolLookupDto> Employees { get; init; } = new();

        public Dictionary<long, HolderRow> Holders { get; init; } = new();

        public Dictionary<long, AssetRow> Assets { get; init; } = new();

        public string Branch(long id) =>
            Branches.TryGetValue(id, out string? name) ? name : string.Empty;

        public string Technician(long id) =>
            Technicians.TryGetValue(id, out ToolLookupDto? t) ? t.Name : string.Empty;

        public string Employee(long id) =>
            Employees.TryGetValue(id, out ToolLookupDto? e) ? e.Name : string.Empty;

        public string Bay(long id) =>
            Bays.TryGetValue(id, out ToolLookupDto? b) ? b.Name : string.Empty;

        public string Holder(long id) =>
            Holders.TryGetValue(id, out HolderRow? h) ? h.Name : string.Empty;
    }


    //===========================================================
    // Reads
    //===========================================================

    private Task<List<HolderRow>> ReadHoldersAsync() =>
        _context.Database
            .SqlQuery<HolderRow>($@"
                SELECT h.""ToolHolderId""          AS ""ToolHolderId"",
                       h.""PublicId""::text        AS ""PublicId"",
                       h.""Code""                  AS ""Code"",
                       h.""Name""                  AS ""Name"",
                       h.""HolderType""            AS ""HolderType"",
                       h.""BranchId""              AS ""BranchId"",
                       h.""WorkshopBayId""         AS ""WorkshopBayId"",
                       h.""WorkshopTechnicianId""  AS ""WorkshopTechnicianId"",
                       h.""CustodianEmployeeId""   AS ""CustodianEmployeeId"",
                       h.""MemberBayIds""          AS ""MemberBayIds"",
                       h.""Remarks""               AS ""Remarks"",
                       h.""IsActive""              AS ""IsActive""
                FROM   public.""ToolHolders"" h
                WHERE  h.""IsDeleted"" = false")
            .ToListAsync();

    private Task<List<ToolRow>> ReadToolsAsync(bool withDeleted = false) =>
        _context.Database
            .SqlQuery<ToolRow>($@"
                SELECT t.""ServiceToolId""        AS ""ServiceToolId"",
                       t.""PublicId""::text       AS ""PublicId"",
                       t.""ToolNo""               AS ""ToolNo"",
                       t.""Name""                 AS ""Name"",
                       t.""Category""             AS ""Category"",
                       t.""TrackMode""            AS ""TrackMode"",
                       t.""SerialNo""             AS ""SerialNo"",
                       t.""Quantity""             AS ""Quantity"",
                       t.""BranchId""             AS ""BranchId"",
                       t.""ToolHolderId""         AS ""ToolHolderId"",
                       t.""Condition""            AS ""Condition"",
                       t.""Status""               AS ""Status"",
                       t.""FaAssetId""            AS ""FaAssetId"",
                       t.""NextCalibrationDate""  AS ""NextCalibrationDate"",
                       t.""Remarks""              AS ""Remarks"",
                       t.""IsDeleted""            AS ""IsDeleted"",
                       t.""UnitCost""             AS ""UnitCost"",
                       t.""PurchaseDate""         AS ""PurchaseDate"",
                       COALESCE((SELECT p.""PurchaseNo"" FROM public.""ToolPurchases"" p
                                 WHERE  p.""ToolPurchaseId"" = t.""ToolPurchaseId""), '') AS ""PurchaseNo"",
                       t.""ToolTypeId""           AS ""ToolTypeId"",
                       t.""StoragePlace""         AS ""StoragePlace""
                FROM   public.""ServiceTools"" t
                WHERE  t.""IsDeleted"" = false OR {withDeleted}")
            .ToListAsync();

    private async Task<List<AssetRow>> ReadAssetsAsync()
    {
        // the Fixed Assets module may not be set up yet
        List<IdRow> exists =
            await _context.Database
                .SqlQuery<IdRow>($@"SELECT CASE WHEN to_regclass('public.""FaAssets""') IS NULL THEN 0 ELSE 1 END::bigint AS ""Value""")
                .ToListAsync();

        if (exists.Count == 0 || exists[0].Value == 0)
        {
            return new();
        }

        return await _context.Database
            .SqlQuery<AssetRow>($@"
                SELECT a.""FaAssetId""  AS ""FaAssetId"",
                       a.""AssetNo""    AS ""AssetNo"",
                       a.""Name""       AS ""Name"",
                       a.""BranchId""   AS ""BranchId"",
                       a.""Status""     AS ""Status"",
                       (a.""Cost"" + a.""ImprovementCost"" - a.""AccumulatedDepreciation"")::numeric(18,2) AS ""BookValue""
                FROM   public.""FaAssets"" a
                WHERE  a.""IsDeleted"" = false")
            .ToListAsync();
    }

    private async Task<Names> ReadNamesAsync()
    {
        var centres =
            await Ws.BranchesAsync(_context);

        Dictionary<long, string> branches =
            await Ws.BranchNamesAsync(_context);

        var employees =
            await _context.Set<HrEmployees>().AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => new { x.EmployeeId, x.Code, x.FullName, x.BranchId, x.IsActive })
                .ToListAsync();

        Dictionary<long, string> employeeNames =
            employees.ToDictionary(x => x.EmployeeId, x => x.FullName);

        var bays =
            await _context.Set<WorkshopBays>().AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => new { x.WorkshopBayId, x.Code, x.Name, x.BranchId, x.IsActive })
                .ToListAsync();

        var technicians =
            await _context.Set<WorkshopTechnicians>().AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => new { x.WorkshopTechnicianId, x.Code, x.EmployeeId, x.BranchId, x.IsActive })
                .ToListAsync();

        return new Names
        {
            Centres = centres
                .Select(c => new ToolLookupDto { Id = c.Id, Code = c.Code, Name = c.Name, BranchId = c.Id })
                .ToList(),
            Branches = branches,
            Employees = employees
                .ToDictionary(
                    x => x.EmployeeId,
                    x => new ToolLookupDto { Id = x.EmployeeId, Code = x.Code, Name = x.FullName, BranchId = x.BranchId, Note = x.IsActive ? string.Empty : "inactive" }),
            Bays = bays
                .ToDictionary(
                    x => x.WorkshopBayId,
                    x => new ToolLookupDto { Id = x.WorkshopBayId, Code = x.Code, Name = x.Name, BranchId = x.BranchId, Note = x.IsActive ? string.Empty : "inactive" }),
            Technicians = technicians
                .ToDictionary(
                    x => x.WorkshopTechnicianId,
                    x => new ToolLookupDto
                    {
                        Id = x.WorkshopTechnicianId,
                        Code = x.Code,
                        Name = employeeNames.TryGetValue(x.EmployeeId, out string? n) ? n : x.Code,
                        BranchId = x.BranchId,
                        Note = x.IsActive ? string.Empty : "inactive"
                    }),
            Holders = (await ReadHoldersAsync()).ToDictionary(x => x.ToolHolderId),
            Assets = (await ReadAssetsAsync()).ToDictionary(x => x.FaAssetId)
        };
    }

    private async Task<Dictionary<long, int>> ToolCountByHolderAsync()
    {
        List<CountByRow> rows =
            await _context.Database
                .SqlQuery<CountByRow>($@"
                    SELECT t.""ToolHolderId""  AS ""ToolHolderId"",
                           COUNT(*)::int      AS ""Tools""
                    FROM   public.""ServiceTools"" t
                    WHERE  t.""IsDeleted"" = false
                    GROUP  BY t.""ToolHolderId""")
                .ToListAsync();

        return rows.ToDictionary(x => x.ToolHolderId, x => x.Tools);
    }


    //===========================================================
    // Holders made by the system : the tool room of every service
    // centre, every bay and its toolbox (missing ones only)
    //===========================================================

    private async Task EnsureHoldersAsync
    (
        long userId
    )
    {
        var centres =
            await Ws.BranchesAsync(_context);

        HashSet<long> centreIds =
            centres.Select(c => c.Id).ToHashSet();

        List<HolderRow> holders =
            await ReadHoldersAsync();

        HashSet<long> rooms =
            holders.Where(h => h.HolderType == ToolHolderTypes.Room).Select(h => h.BranchId).ToHashSet();

        HashSet<long> bayBoxes =
            holders.Where(h => h.HolderType == ToolHolderTypes.Box && h.WorkshopBayId > 0).Select(h => h.WorkshopBayId).ToHashSet();

        HashSet<string> codes =
            holders.Select(h => h.Code.ToUpperInvariant()).ToHashSet();

        foreach (var centre in centres)
        {
            if (rooms.Contains(centre.Id))
            {
                continue;
            }

            string code =
                Unique($"TRM-{centre.Code}", codes);

            await _context.Database.ExecuteSqlAsync($@"
                INSERT INTO public.""ToolHolders""
                    (""Code"", ""Name"", ""HolderType"", ""BranchId"", ""CreatedBy"", ""CreatedDate"")
                VALUES
                    ({code}, {"Central Tool Store"}, {ToolHolderTypes.Room}, {centre.Id}, {userId}, now())");
        }

        var bays =
            await _context.Set<WorkshopBays>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .Select(x => new { x.WorkshopBayId, x.Code, x.Name, x.BranchId })
                .ToListAsync();

        // a bay is not a holder (owner 2026-12-18) : only its own
        // toolbox is made ; it carries the bay's technician
        foreach (var bay in bays.Where(b => centreIds.Contains(b.BranchId)))
        {
            if (!bayBoxes.Contains(bay.WorkshopBayId))
            {
                string code =
                    Unique($"TBX-{bay.Code}", codes);

                string name =
                    $"{bay.Name} Toolbox";

                await _context.Database.ExecuteSqlAsync($@"
                    INSERT INTO public.""ToolHolders""
                        (""Code"", ""Name"", ""HolderType"", ""BranchId"", ""WorkshopBayId"", ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({code}, {name}, {ToolHolderTypes.Box}, {bay.BranchId}, {bay.WorkshopBayId}, {userId}, now())");
            }
        }
    }

    // a code not yet used (adds -2, -3 ...)
    private static string Unique
    (
        string code,
        HashSet<string> codes
    )
    {
        string clean =
            code.Length > 36 ? code[..36] : code;

        string next =
            clean;

        for (int n = 2; codes.Contains(next.ToUpperInvariant()); n++)
        {
            next = $"{clean}-{n}";
        }

        codes.Add(next.ToUpperInvariant());

        return next;
    }

    // PREFIX-000001 : the next number of a table's code column
    private async Task<string> NextNumberAsync
    (
        string table,
        string column,
        string prefix
    )
    {
        string pattern =
            $"^{prefix}-[0-9]+$";

        string sql =
            $@"SELECT COALESCE(MAX(substring(x.""{column}"" from '[0-9]+$')::bigint), 0) + 1 AS ""Value""
               FROM   public.""{table}"" x
               WHERE  x.""{column}"" ~ @pattern";

        List<IdRow> rows =
            await _context.Database
                .SqlQueryRaw<IdRow>(sql, new Npgsql.NpgsqlParameter("pattern", pattern))
                .ToListAsync();

        long next =
            rows.Count > 0 ? rows[0].Value : 1;

        return $"{prefix}-{next:000000}";
    }


    //===========================================================
    // Holder answers
    //===========================================================

    private static ToolHolderDto HolderDto
    (
        HolderRow h,
        Names names,
        Dictionary<long, int> tools
    )
    {
        string responsible =
            h.HolderType switch
            {
                ToolHolderTypes.Bay => names.Technician(h.WorkshopTechnicianId),
                ToolHolderTypes.Technician => names.Technician(h.WorkshopTechnicianId),
                ToolHolderTypes.Box when h.WorkshopBayId > 0 => names.Technician(h.WorkshopTechnicianId),
                _ => names.Employee(h.CustodianEmployeeId)
            };

        return new ToolHolderDto
        {
            ToolHolderId = h.ToolHolderId,
            PublicId = h.PublicId,
            Code = h.Code,
            Name = h.Name,
            HolderType = h.HolderType,
            HolderTypeText = h.HolderType != ToolHolderTypes.Box
                ? ToolHolderTypes.Text(h.HolderType)
                : h.WorkshopBayId > 0 ? "Bay Toolbox" : "Extra Toolbox",
            BranchId = h.BranchId,
            BranchName = names.Branch(h.BranchId),
            WorkshopBayId = h.WorkshopBayId,
            BayName = names.Bay(h.WorkshopBayId),
            WorkshopTechnicianId = h.WorkshopTechnicianId,
            TechnicianName = names.Technician(h.WorkshopTechnicianId),
            CustodianEmployeeId = h.CustodianEmployeeId,
            CustodianName = names.Employee(h.CustodianEmployeeId),
            MemberBayIds = h.MemberBayIds.ToList(),
            MemberBayNames = string.Join(", ", h.MemberBayIds.Select(names.Bay).Where(x => x.Length > 0)),
            ResponsibleName = responsible,
            Remarks = h.Remarks,
            IsActive = h.IsActive,
            IsSystem = h.HolderType == ToolHolderTypes.Room
                || h.HolderType == ToolHolderTypes.Bay
                || (h.HolderType == ToolHolderTypes.Box && h.WorkshopBayId > 0),
            ToolCount = tools.TryGetValue(h.ToolHolderId, out int n) ? n : 0
        };
    }

    // tool room, bays (each with its box), extra boxes, kits, pools
    private static int HolderOrder(HolderRow h) =>
        h.HolderType switch
        {
            ToolHolderTypes.Room => 0,
            ToolHolderTypes.Bay => 1,
            ToolHolderTypes.Box when h.WorkshopBayId > 0 => 1,
            ToolHolderTypes.Box => 2,
            ToolHolderTypes.Pool => 3,
            _ => 4
        };

    private static List<ToolHolderDto> HolderList
    (
        Names names,
        Dictionary<long, int> tools
    )
    {
        return names.Holders.Values
            .OrderBy(h => names.Branch(h.BranchId))
            .ThenBy(HolderOrder)
            .ThenBy(h => h.WorkshopBayId > 0 ? names.Bay(h.WorkshopBayId) : h.Name)
            .ThenBy(h => h.HolderType == ToolHolderTypes.Box ? 1 : 0)
            .Select(h => HolderDto(h, names, tools))
            .ToList();
    }


    //===========================================================
    // Tool Register : setup
    //===========================================================

    public async Task<ServiceToolSetupDto> GetToolSetupAsync
    (
        long userId
    )
    {
        await EnsureHoldersAsync(userId);

        Names names =
            await ReadNamesAsync();

        Dictionary<long, int> tools =
            await ToolCountByHolderAsync();

        HashSet<long> centreIds =
            names.Centres.Select(c => c.Id).ToHashSet();

        List<CategoryRow> categories =
            await _context.Database
                .SqlQuery<CategoryRow>($@"
                    SELECT DISTINCT t.""Category"" AS ""Value""
                    FROM   public.""ServiceTools"" t
                    WHERE  t.""IsDeleted"" = false AND t.""Category"" <> ''")
                .ToListAsync();

        return new ServiceToolSetupDto
        {
            Centres = names.Centres,
            Bays = names.Bays.Values
                .Where(b => centreIds.Contains(b.BranchId) && b.Note.Length == 0)
                .OrderBy(b => b.Name)
                .ToList(),
            Technicians = names.Technicians.Values
                .Where(t => t.Note.Length == 0)
                .OrderBy(t => t.Name)
                .ToList(),
            Employees = names.Employees.Values
                .Where(e => e.Note.Length == 0)
                .OrderBy(e => e.Name)
                .ToList(),
            Holders = HolderList(names, tools),
            Assets = names.Assets.Values
                .OrderBy(a => a.AssetNo)
                .Select(a => new ToolAssetDto
                {
                    FaAssetId = a.FaAssetId,
                    AssetNo = a.AssetNo,
                    Name = a.Name,
                    BranchId = a.BranchId,
                    Status = a.Status,
                    BookValue = a.BookValue
                })
                .ToList(),
            ToolTypes = await ReadTypeOptionsAsync(),
            Categories = categories
                .Select(c => c.Value)
                .Concat(new[] { "Hand Tool", "Special Tool", "Power Tool", "Diagnostic", "Measuring", "Lift / Stand" })
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(c => c)
                .ToList()
        };
    }


    private sealed class TypeOptionRow
    {
        public long ToolTypeId { get; set; }

        public string Code { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public string TrackMode { get; set; } = string.Empty;

        public long ToolCategoryId { get; set; }

        public string CategoryName { get; set; } = string.Empty;

        public long FaCategoryId { get; set; }

        public decimal UsualCost { get; set; }
    }

    // the catalogue (Tools Setup) : active types of active categories
    private async Task<List<ToolTypeOptionDto>> ReadTypeOptionsAsync() =>
        (await _context.Database
            .SqlQuery<TypeOptionRow>($@"
                SELECT t.""ToolTypeId"", t.""Code"", t.""Name"", t.""TrackMode"", t.""ToolCategoryId"",
                       c.""Name"" AS ""CategoryName"", c.""FaCategoryId"", t.""UsualCost""
                FROM   public.""ToolTypes"" t
                JOIN   public.""ToolCategories"" c ON c.""ToolCategoryId"" = t.""ToolCategoryId""
                WHERE  t.""IsDeleted"" = false AND c.""IsDeleted"" = false
                AND    t.""IsActive"" = true AND c.""IsActive"" = true
                ORDER  BY c.""Name"", t.""Name""")
            .ToListAsync())
        .Select(r => new ToolTypeOptionDto
        {
            ToolTypeId = r.ToolTypeId,
            Code = r.Code,
            Name = r.Name,
            TrackMode = r.TrackMode,
            ToolCategoryId = r.ToolCategoryId,
            CategoryName = r.CategoryName,
            FaCategoryId = r.FaCategoryId,
            Ready = true,
            UsualCost = r.UsualCost
        })
        .ToList();


    //===========================================================
    // Tool answers
    //===========================================================

    private static ServiceToolDto ToolDto
    (
        ToolRow t,
        Names names
    )
    {
        names.Holders.TryGetValue(t.ToolHolderId, out HolderRow? holder);

        names.Assets.TryGetValue(t.FaAssetId, out AssetRow? asset);

        bool assetGone =
            asset is not null && AssetGone.Contains(asset.Status.Trim().ToLowerInvariant());

        string responsible =
            holder is null
                ? string.Empty
                : HolderDto(holder, names, new Dictionary<long, int>()).ResponsibleName;

        DateOnly today =
            DateOnly.FromDateTime(DateTime.Today);

        string status =
            assetGone && t.Status != "Lost" ? "Retired" : t.Status;

        return new ServiceToolDto
        {
            ServiceToolId = t.ServiceToolId,
            PublicId = t.PublicId,
            ToolNo = t.ToolNo,
            StoragePlace = t.StoragePlace,
            Name = t.Name,
            Category = t.Category,
            TrackMode = t.TrackMode,
            SerialNo = t.SerialNo,
            Quantity = t.Quantity,
            BranchId = t.BranchId,
            BranchName = names.Branch(t.BranchId),
            ToolHolderId = t.ToolHolderId,
            HolderCode = holder?.Code ?? string.Empty,
            HolderName = holder?.Name ?? string.Empty,
            HolderType = holder?.HolderType ?? string.Empty,
            ResponsibleName = responsible,
            Condition = t.Condition,
            Status = status,
            FaAssetId = t.FaAssetId,
            AssetNo = asset?.AssetNo ?? string.Empty,
            AssetStatus = asset?.Status ?? string.Empty,
            BookValue = asset?.BookValue ?? 0,
            NextCalibrationDate = t.NextCalibrationDate,
            CalibrationDue = t.NextCalibrationDate.HasValue
                && t.NextCalibrationDate.Value <= today.AddDays(30)
                && (status == "In Use" || status == "Under Repair"),
            Remarks = t.Remarks,
            UnitCost = t.UnitCost,
            PurchaseDate = t.PurchaseDate,
            PurchaseNo = t.PurchaseNo,
            ToolTypeId = t.ToolTypeId
        };
    }


    //===========================================================
    // Tool Register : list
    //===========================================================

    public async Task<ServiceToolListDto> GetToolsAsync
    (
        string? search,
        long branchId,
        long holderId,
        string? status,
        bool dueOnly,
        string? sort,
        string? dir,
        int page,
        int pageSize
    )
    {
        Names names =
            await ReadNamesAsync();

        List<ServiceToolDto> all =
            (await ReadToolsAsync())
                .Where(t => branchId <= 0 || t.BranchId == branchId)
                .Select(t => ToolDto(t, names))
                .ToList();

        // the bay takes its own toolbox
        HashSet<long> holders =
            HolderScope(names, branchId, holderId);

        IEnumerable<ServiceToolDto> rows =
            all.Where(t => holderId <= 0 || holders.Contains(t.ToolHolderId));

        string text =
            (search ?? string.Empty).Trim();

        if (text.Length > 0)
        {
            rows =
                rows.Where
                (
                    t =>
                        t.ToolNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || t.Name.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || t.Category.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || t.SerialNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || t.StoragePlace.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || t.HolderName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || t.ResponsibleName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || t.AssetNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                );
        }

        List<ServiceToolDto> scoped =
            rows.ToList();

        if (!string.IsNullOrWhiteSpace(status))
        {
            rows =
                scoped.Where(t => string.Equals(t.Status, status.Trim(), StringComparison.OrdinalIgnoreCase));
        }

        if (dueOnly)
        {
            rows =
                rows.Where(t => t.CalibrationDue);
        }

        bool desc =
            string.Equals(dir, "desc", StringComparison.OrdinalIgnoreCase);

        Func<ServiceToolDto, object> key =
            (sort ?? string.Empty).ToLowerInvariant() switch
            {
                "name" => t => t.Name,
                "category" => t => t.Category,
                "holder" => t => t.HolderName,
                "quantity" => t => t.Quantity,
                "condition" => t => t.Condition,
                "status" => t => t.Status,
                "calibration" => t => t.NextCalibrationDate ?? DateOnly.MaxValue,
                _ => t => t.ToolNo
            };

        List<ServiceToolDto> ordered =
            (desc ? rows.OrderByDescending(key) : rows.OrderBy(key))
                .ThenBy(t => t.ToolNo)
                .ToList();

        int size =
            pageSize <= 0 ? 10 : Math.Min(pageSize, 500);

        int number =
            page <= 0 ? 1 : page;

        return new ServiceToolListDto
        {
            Items = ordered
                .Skip((number - 1) * size)
                .Take(size)
                .Select(t => (ServiceToolListItemDto)t)
                .ToList(),
            TotalRecords = ordered.Count,
            InUse = scoped.Count(t => t.Status == "In Use"),
            UnderRepair = scoped.Count(t => t.Status == "Under Repair"),
            Lost = scoped.Count(t => t.Status == "Lost"),
            Retired = scoped.Count(t => t.Status == "Retired"),
            Due = scoped.Count(t => t.CalibrationDue)
        };
    }

    // the holders a filter / count covers : one holder, a bay with
    // its own toolbox, or every holder of the centre (0)
    private static HashSet<long> HolderScope
    (
        Names names,
        long branchId,
        long holderId
    )
    {
        if (holderId <= 0)
        {
            return names.Holders.Values
                .Where(h => branchId <= 0 || h.BranchId == branchId)
                .Select(h => h.ToolHolderId)
                .ToHashSet();
        }

        if (!names.Holders.TryGetValue(holderId, out HolderRow? holder))
        {
            return new HashSet<long> { holderId };
        }

        if (holder.HolderType == ToolHolderTypes.Bay)
        {
            return names.Holders.Values
                .Where(h => h.WorkshopBayId == holder.WorkshopBayId
                         && (h.HolderType == ToolHolderTypes.Bay || h.HolderType == ToolHolderTypes.Box))
                .Select(h => h.ToolHolderId)
                .ToHashSet();
        }

        return new HashSet<long> { holderId };
    }


    //===========================================================
    // Tool Register : one tool
    //===========================================================

    private async Task<ToolRow> ReadToolAsync
    (
        Guid publicId
    )
    {
        string id =
            publicId.ToString();

        List<ToolRow> rows =
            (await ReadToolsAsync())
                .Where(t => string.Equals(t.PublicId, id, StringComparison.OrdinalIgnoreCase))
                .ToList();

        return rows.FirstOrDefault()
            ?? throw new KeyNotFoundException("The tool was not found (it may have been deleted).");
    }

    public async Task<ServiceToolDto> GetToolAsync
    (
        Guid publicId
    )
    {
        ToolRow tool =
            await ReadToolAsync(publicId);

        return await ToolWithHistoryAsync(tool.ServiceToolId);
    }

    private async Task<ServiceToolDto> ToolWithHistoryAsync
    (
        long toolId
    )
    {
        Names names =
            await ReadNamesAsync();

        ToolRow tool =
            (await ReadToolsAsync()).FirstOrDefault(t => t.ServiceToolId == toolId)
            ?? throw new KeyNotFoundException("The tool was not found (it may have been deleted).");

        ServiceToolDto dto =
            ToolDto(tool, names);

        // the holders of the history (deleted ones too)
        Dictionary<long, string> holderNames =
            (await _context.Database
                .SqlQuery<HolderRow>($@"
                    SELECT h.""ToolHolderId"", h.""PublicId""::text AS ""PublicId"", h.""Code"", h.""Name"", h.""HolderType"",
                           h.""BranchId"", h.""WorkshopBayId"", h.""WorkshopTechnicianId"", h.""CustodianEmployeeId"",
                           h.""MemberBayIds"", h.""Remarks"", h.""IsActive""
                    FROM   public.""ToolHolders"" h")
                .ToListAsync())
            .ToDictionary(h => h.ToolHolderId, h => h.Name);

        List<HistoryRow> history =
            await _context.Database
                .SqlQuery<HistoryRow>($@"
                    SELECT y.""Action""                     AS ""Action"",
                           y.""Note""                       AS ""Note"",
                           y.""OldHolderId""                AS ""OldHolderId"",
                           y.""NewHolderId""                AS ""NewHolderId"",
                           y.""OldQty""                     AS ""OldQty"",
                           y.""NewQty""                     AS ""NewQty"",
                           y.""OldStatus""                  AS ""OldStatus"",
                           y.""NewStatus""                  AS ""NewStatus"",
                           COALESCE(c.""CountNo"", '')      AS ""CountNo"",
                           y.""ChangedDate""                AS ""ChangedDate""
                    FROM   public.""ServiceToolHistory"" y
                    LEFT   JOIN public.""ToolCounts"" c ON c.""ToolCountId"" = y.""ToolCountId""
                    WHERE  y.""ServiceToolId"" = {toolId}
                    ORDER  BY y.""ChangedDate"" DESC, y.""ServiceToolHistoryId"" DESC")
                .ToListAsync();

        dto.History =
            history
                .Select(y => new ServiceToolHistoryDto
                {
                    Action = y.Action,
                    Note = y.Note,
                    OldHolderName = holderNames.TryGetValue(y.OldHolderId, out string? o) ? o : string.Empty,
                    NewHolderName = holderNames.TryGetValue(y.NewHolderId, out string? n) ? n : string.Empty,
                    OldQty = y.OldQty,
                    NewQty = y.NewQty,
                    OldStatus = y.OldStatus,
                    NewStatus = y.NewStatus,
                    CountNo = y.CountNo,
                    ChangedDate = y.ChangedDate
                })
                .ToList();

        return dto;
    }


    //===========================================================
    // Tool Register : add / change / delete
    //===========================================================

    private sealed class CleanTool
    {
        public string Name { get; init; } = string.Empty;

        public string Category { get; init; } = string.Empty;

        public string TrackMode { get; init; } = string.Empty;

        public string SerialNo { get; init; } = string.Empty;

        public int Quantity { get; init; }

        public long BranchId { get; init; }

        public long HolderId { get; init; }

        public string Condition { get; init; } = string.Empty;

        public string Status { get; init; } = string.Empty;

        public long FaAssetId { get; init; }

        public DateOnly? NextCalibrationDate { get; init; }

        public string Remarks { get; init; } = string.Empty;

        public string Note { get; init; } = string.Empty;

        public long ToolTypeId { get; init; }

        public string StoragePlace { get; init; } = string.Empty;
    }

    private static string Cut(string? text, int max)
    {
        string clean =
            (text ?? string.Empty).Trim();

        return clean.Length > max ? clean[..max] : clean;
    }

    private async Task<CleanTool> CleanToolAsync
    (
        ServiceToolSaveDto input,
        long selfId
    )
    {
        string name =
            Cut(input.Name, 150);

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Give the tool's name.");
        }

        string mode =
            string.Equals(input.TrackMode, ToolTrackModes.Count, StringComparison.OrdinalIgnoreCase)
                ? ToolTrackModes.Count
                : ToolTrackModes.Single;

        int quantity =
            mode == ToolTrackModes.Single ? 1 : input.Quantity;

        if (quantity < 0 || (mode == ToolTrackModes.Count && selfId == 0 && quantity < 1))
        {
            throw new InvalidOperationException("Give how many there are (at least 1).");
        }

        Names names =
            await ReadNamesAsync();

        if (!names.Centres.Any(c => c.Id == input.BranchId))
        {
            throw new InvalidOperationException("Choose the service centre.");
        }

        if (!names.Holders.TryGetValue(input.ToolHolderId, out HolderRow? holder) || holder.BranchId != input.BranchId)
        {
            throw new InvalidOperationException("Choose where the tool is kept (a holder of the same service centre).");
        }

        if (!holder.IsActive)
        {
            throw new InvalidOperationException($"{holder.Name} is inactive : choose another holder.");
        }

        string condition =
            Conditions.FirstOrDefault(c => string.Equals(c, (input.Condition ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("The condition is Good, Fair or Damaged.");

        string status =
            Statuses.FirstOrDefault(s => string.Equals(s, (input.Status ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("The status is In Use, Under Repair, Lost or Retired.");

        long assetId =
            Math.Max(0, input.FaAssetId);

        if (assetId > 0)
        {
            if (!names.Assets.ContainsKey(assetId))
            {
                throw new InvalidOperationException("The fixed asset was not found in the asset register.");
            }

            List<IdRow> linked =
                await _context.Database
                    .SqlQuery<IdRow>($@"
                        SELECT t.""ServiceToolId"" AS ""Value""
                        FROM   public.""ServiceTools"" t
                        WHERE  t.""IsDeleted"" = false
                        AND    t.""FaAssetId"" = {assetId}
                        AND    t.""ServiceToolId"" <> {selfId}")
                    .ToListAsync();

            if (linked.Count > 0)
            {
                throw new InvalidOperationException($"Asset {names.Assets[assetId].AssetNo} is already linked to another tool.");
            }
        }

        return new CleanTool
        {
            Name = name,
            Category = Cut(input.Category, 60),
            TrackMode = mode,
            SerialNo = mode == ToolTrackModes.Single ? Cut(input.SerialNo, 100) : string.Empty,
            Quantity = quantity,
            BranchId = input.BranchId,
            HolderId = holder.ToolHolderId,
            Condition = condition,
            Status = status,
            FaAssetId = assetId,
            NextCalibrationDate = input.NextCalibrationDate,
            Remarks = Cut(input.Remarks, 500),
            Note = Cut(input.Note, 500),
            ToolTypeId = Math.Max(0, input.ToolTypeId),
            StoragePlace = Cut(input.StoragePlace, 100)
        };
    }

    private Task WriteHistoryAsync
    (
        long toolId,
        string action,
        string note,
        long oldHolder,
        long newHolder,
        int oldQty,
        int newQty,
        string oldStatus,
        string newStatus,
        long countId,
        long userId
    ) =>
        _context.Database.ExecuteSqlAsync($@"
            INSERT INTO public.""ServiceToolHistory""
                (""ServiceToolId"", ""Action"", ""Note"", ""OldHolderId"", ""NewHolderId"", ""OldQty"", ""NewQty"",
                 ""OldStatus"", ""NewStatus"", ""ToolCountId"", ""ChangedBy"", ""ChangedDate"")
            VALUES
                ({toolId}, {action}, {Cut(note, 500)}, {oldHolder}, {newHolder}, {oldQty}, {newQty},
                 {oldStatus}, {newStatus}, {countId}, {userId}, now())");

    public async Task<ServiceToolDto> CreateToolAsync
    (
        ServiceToolSaveDto input,
        long userId
    )
    {
        CleanTool save =
            await CleanToolAsync(input, 0);

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        string number =
            await NextNumberAsync("ServiceTools", "ToolNo", "TL");

        List<IdRow> ids =
            await _context.Database
                .SqlQuery<IdRow>($@"
                    INSERT INTO public.""ServiceTools""
                        (""ToolNo"", ""Name"", ""Category"", ""TrackMode"", ""SerialNo"", ""Quantity"", ""BranchId"",
                         ""ToolHolderId"", ""Condition"", ""Status"", ""FaAssetId"", ""NextCalibrationDate"", ""Remarks"",
                         ""ToolTypeId"", ""StoragePlace"", ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({number}, {save.Name}, {save.Category}, {save.TrackMode}, {save.SerialNo}, {save.Quantity}, {save.BranchId},
                         {save.HolderId}, {save.Condition}, {save.Status}, {save.FaAssetId}, {save.NextCalibrationDate}, {save.Remarks},
                         {save.ToolTypeId}, {save.StoragePlace}, {userId}, now())
                    RETURNING ""ServiceToolId"" AS ""Value""")
                .ToListAsync();

        long id =
            ids[0].Value;

        await WriteHistoryAsync(id, "Created", save.Note, 0, save.HolderId, 0, save.Quantity, string.Empty, save.Status, 0, userId);

        await transaction.CommitAsync();

        return await ToolWithHistoryAsync(id);
    }

    public async Task<ServiceToolDto> UpdateToolAsync
    (
        Guid publicId,
        ServiceToolSaveDto input,
        long userId
    )
    {
        ToolRow old =
            await ReadToolAsync(publicId);

        CleanTool save =
            await CleanToolAsync(input, old.ServiceToolId);

        if (save.TrackMode != old.TrackMode)
        {
            throw new InvalidOperationException("A single tool cannot become a counted item (or back) : add it again.");
        }

        if (save.BranchId != old.BranchId && save.HolderId == old.ToolHolderId)
        {
            throw new InvalidOperationException("Choose a holder of the new service centre.");
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ServiceTools""
            SET    ""Name""                = {save.Name},
                   ""Category""            = {save.Category},
                   ""SerialNo""            = {save.SerialNo},
                   ""Quantity""            = {save.Quantity},
                   ""BranchId""            = {save.BranchId},
                   ""ToolHolderId""        = {save.HolderId},
                   ""Condition""           = {save.Condition},
                   ""Status""              = {save.Status},
                   ""FaAssetId""           = {save.FaAssetId},
                   ""NextCalibrationDate"" = {save.NextCalibrationDate},
                   ""Remarks""             = {save.Remarks},
                   ""ToolTypeId""          = {save.ToolTypeId},
                   ""StoragePlace""        = {save.StoragePlace},
                   ""ModifiedBy""          = {userId},
                   ""ModifiedDate""        = now()
            WHERE  ""ServiceToolId"" = {old.ServiceToolId}");

        bool moved =
            save.HolderId != old.ToolHolderId;

        bool changed =
            moved
            || save.Quantity != old.Quantity
            || save.Status != old.Status
            || save.Condition != old.Condition
            || save.Name != old.Name
            || save.SerialNo != old.SerialNo
            || save.FaAssetId != old.FaAssetId
            || save.NextCalibrationDate != old.NextCalibrationDate
            || save.Category != old.Category
            || save.StoragePlace != old.StoragePlace
            || save.Remarks != old.Remarks;

        if (changed)
        {
            List<string> what =
                new();

            if (save.Condition != old.Condition)
            {
                what.Add($"condition {old.Condition} -> {save.Condition}");
            }

            if (save.NextCalibrationDate != old.NextCalibrationDate)
            {
                what.Add($"calibration {old.NextCalibrationDate?.ToString("dd-MMM-yyyy") ?? "-"} -> {save.NextCalibrationDate?.ToString("dd-MMM-yyyy") ?? "-"}");
            }

            if (save.FaAssetId != old.FaAssetId)
            {
                what.Add("fixed asset link");
            }

            string note =
                string.Join("; ", new[] { save.Note, string.Join(", ", what) }.Where(x => x.Length > 0));

            await WriteHistoryAsync(
                old.ServiceToolId,
                moved ? "Moved" : "Changed",
                note,
                old.ToolHolderId,
                save.HolderId,
                old.Quantity,
                save.Quantity,
                old.Status,
                save.Status,
                0,
                userId);
        }

        await transaction.CommitAsync();

        return await ToolWithHistoryAsync(old.ServiceToolId);
    }

    public async Task DeleteToolAsync
    (
        Guid publicId,
        long userId
    )
    {
        ToolRow old =
            await ReadToolAsync(publicId);

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ServiceTools""
            SET    ""IsDeleted""   = true,
                   ""DeletedBy""   = {userId},
                   ""DeletedDate"" = now()
            WHERE  ""ServiceToolId"" = {old.ServiceToolId}");

        await WriteHistoryAsync(old.ServiceToolId, "Deleted", string.Empty, old.ToolHolderId, 0, old.Quantity, 0, old.Status, string.Empty, 0, userId);

        await transaction.CommitAsync();
    }


    //===========================================================
    // Holders : add / change / delete
    //===========================================================

    private async Task<HolderRow> ReadHolderAsync
    (
        Guid publicId
    )
    {
        string id =
            publicId.ToString();

        return (await ReadHoldersAsync())
            .FirstOrDefault(h => string.Equals(h.PublicId, id, StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The holder was not found (it may have been deleted).");
    }

    private async Task<ToolHolderDto> HolderAnswerAsync
    (
        long holderId
    )
    {
        Names names =
            await ReadNamesAsync();

        Dictionary<long, int> tools =
            await ToolCountByHolderAsync();

        return names.Holders.TryGetValue(holderId, out HolderRow? h)
            ? HolderDto(h, names, tools)
            : throw new KeyNotFoundException("The holder was not found.");
    }

    // the pool's bays : two or more bays of the centre
    private static long[] CleanMembers
    (
        ToolHolderSaveDto input,
        Names names,
        long branchId
    )
    {
        long[] members =
            (input.MemberBayIds ?? new List<long>())
                .Where(id => names.Bays.TryGetValue(id, out ToolLookupDto? b) && b.BranchId == branchId)
                .Distinct()
                .ToArray();

        if (members.Length < 2)
        {
            throw new InvalidOperationException("A shared pool needs two or more bays of the service centre.");
        }

        return members;
    }

    private static long CleanCustodian
    (
        long id,
        Names names,
        bool required
    )
    {
        if (id <= 0)
        {
            return required
                ? throw new InvalidOperationException("Choose the pool's custodian.")
                : 0;
        }

        return names.Employees.ContainsKey(id)
            ? id
            : throw new InvalidOperationException("The custodian was not found among the employees.");
    }

    public async Task<ToolHolderDto> CreateHolderAsync
    (
        ToolHolderSaveDto input,
        long userId
    )
    {
        Names names =
            await ReadNamesAsync();

        string type =
            (input.HolderType ?? string.Empty).Trim().ToUpperInvariant();

        if (type != ToolHolderTypes.Box && type != ToolHolderTypes.Technician && type != ToolHolderTypes.Pool)
        {
            throw new InvalidOperationException("Add an extra toolbox, a technician's kit or a shared pool. The central tool store, the bays and their toolboxes come by themselves.");
        }

        if (!names.Centres.Any(c => c.Id == input.BranchId))
        {
            throw new InvalidOperationException("Choose the service centre.");
        }

        string name =
            Cut(input.Name, 120);

        long technician =
            0;

        long custodian =
            0;

        long[] members =
            Array.Empty<long>();

        HashSet<string> codes =
            names.Holders.Values.Select(h => h.Code.ToUpperInvariant()).ToHashSet();

        string code;

        if (type == ToolHolderTypes.Technician)
        {
            if (!names.Technicians.TryGetValue(input.WorkshopTechnicianId, out ToolLookupDto? tech) || tech.BranchId != input.BranchId)
            {
                throw new InvalidOperationException("Choose a technician of the service centre.");
            }

            if (names.Holders.Values.Any(h => h.HolderType == ToolHolderTypes.Technician && h.WorkshopTechnicianId == tech.Id))
            {
                throw new InvalidOperationException($"{tech.Name} already has a kit.");
            }

            technician =
                tech.Id;

            if (name.Length == 0)
            {
                name = $"{tech.Name} Kit";
            }

            code =
                Unique($"KIT-{tech.Code}", codes);
        }
        else if (type == ToolHolderTypes.Pool)
        {
            members =
                CleanMembers(input, names, input.BranchId);

            custodian =
                CleanCustodian(input.CustodianEmployeeId, names, true);

            code =
                await NextNumberAsync("ToolHolders", "Code", "POOL");
        }
        else
        {
            custodian =
                CleanCustodian(input.CustodianEmployeeId, names, false);

            code =
                await NextNumberAsync("ToolHolders", "Code", "TBX");
        }

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Give the name.");
        }

        List<IdRow> ids =
            await _context.Database
                .SqlQuery<IdRow>($@"
                    INSERT INTO public.""ToolHolders""
                        (""Code"", ""Name"", ""HolderType"", ""BranchId"", ""WorkshopTechnicianId"", ""CustodianEmployeeId"",
                         ""MemberBayIds"", ""Remarks"", ""IsActive"", ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({code}, {name}, {type}, {input.BranchId}, {technician}, {custodian},
                         {members}, {Cut(input.Remarks, 500)}, {input.IsActive}, {userId}, now())
                    RETURNING ""ToolHolderId"" AS ""Value""")
                .ToListAsync();

        return await HolderAnswerAsync(ids[0].Value);
    }

    public async Task<ToolHolderDto> UpdateHolderAsync
    (
        Guid publicId,
        ToolHolderSaveDto input,
        long userId
    )
    {
        HolderRow old =
            await ReadHolderAsync(publicId);

        Names names =
            await ReadNamesAsync();

        string name =
            Cut(input.Name, 120);

        long technician =
            old.WorkshopTechnicianId;

        long custodian =
            old.CustodianEmployeeId;

        long[] members =
            old.MemberBayIds;

        bool active =
            input.IsActive;

        switch (old.HolderType)
        {
            case ToolHolderTypes.Box when old.WorkshopBayId > 0:
            {
                // a bay's own toolbox follows the bay ; it carries the
                // bay's technician (owner 2026-12-18)
                active =
                    true;

                long next =
                    Math.Max(0, input.WorkshopTechnicianId);

                if (next != old.WorkshopTechnicianId)
                {
                    if (old.WorkshopTechnicianId > 0)
                    {
                        throw new InvalidOperationException("The bay's technician changes only by a handover count (Tool Counts > Handover), signed by the giver and the receiver.");
                    }

                    if (!names.Technicians.TryGetValue(next, out ToolLookupDto? tech) || tech.BranchId != old.BranchId)
                    {
                        throw new InvalidOperationException("Choose a technician of the service centre.");
                    }

                    technician =
                        next;
                }

                break;
            }

            case ToolHolderTypes.Room:
                active = true;
                custodian = CleanCustodian(input.CustodianEmployeeId, names, false);
                break;

            case ToolHolderTypes.Box:
                custodian = CleanCustodian(input.CustodianEmployeeId, names, false);
                break;

            case ToolHolderTypes.Pool:
                members = CleanMembers(input, names, old.BranchId);
                custodian = CleanCustodian(input.CustodianEmployeeId, names, true);
                break;
        }

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Give the name.");
        }

        if (!active && old.IsActive)
        {
            Dictionary<long, int> tools =
                await ToolCountByHolderAsync();

            if (tools.TryGetValue(old.ToolHolderId, out int n) && n > 0)
            {
                throw new InvalidOperationException($"{old.Name} still holds {n} tool(s) : move them first.");
            }
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolHolders""
            SET    ""Name""                 = {name},
                   ""WorkshopTechnicianId"" = {technician},
                   ""CustodianEmployeeId""  = {custodian},
                   ""MemberBayIds""         = {members},
                   ""Remarks""              = {Cut(input.Remarks, 500)},
                   ""IsActive""             = {active},
                   ""ModifiedBy""           = {userId},
                   ""ModifiedDate""         = now()
            WHERE  ""ToolHolderId"" = {old.ToolHolderId}");

        // the bay's first technician
        if (old.HolderType == ToolHolderTypes.Box && old.WorkshopBayId > 0 && technician != old.WorkshopTechnicianId)
        {
            DateOnly today =
                DateOnly.FromDateTime(DateTime.Today);

            await _context.Database.ExecuteSqlAsync($@"
                INSERT INTO public.""ToolBayAssignments""
                    (""ToolHolderId"", ""WorkshopTechnicianId"", ""FromDate"", ""ToolCountId"", ""CreatedBy"", ""CreatedDate"")
                VALUES
                    ({old.ToolHolderId}, {technician}, {today}, 0, {userId}, now())");
        }

        await transaction.CommitAsync();

        return await HolderAnswerAsync(old.ToolHolderId);
    }

    public async Task DeleteHolderAsync
    (
        Guid publicId,
        long userId
    )
    {
        HolderRow old =
            await ReadHolderAsync(publicId);

        if (old.HolderType == ToolHolderTypes.Room
            || old.HolderType == ToolHolderTypes.Bay
            || (old.HolderType == ToolHolderTypes.Box && old.WorkshopBayId > 0))
        {
            throw new InvalidOperationException("The central tool store, a bay and a bay's own toolbox come with the centre and the bay : they cannot be deleted.");
        }

        Dictionary<long, int> tools =
            await ToolCountByHolderAsync();

        if (tools.TryGetValue(old.ToolHolderId, out int n) && n > 0)
        {
            throw new InvalidOperationException($"{old.Name} still holds {n} tool(s) : move them first.");
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolHolders""
            SET    ""IsDeleted""   = true,
                   ""DeletedBy""   = {userId},
                   ""DeletedDate"" = now()
            WHERE  ""ToolHolderId"" = {old.ToolHolderId}");
    }


    //===========================================================
    // Tool Counts : setup and list
    //===========================================================

    public async Task<ToolCountSetupDto> GetCountSetupAsync
    (
        long userId
    )
    {
        await EnsureHoldersAsync(userId);

        Names names =
            await ReadNamesAsync();

        Dictionary<long, int> tools =
            await ToolCountByHolderAsync();

        return new ToolCountSetupDto
        {
            Centres = names.Centres,
            Holders = HolderList(names, tools).Where(h => h.IsActive).ToList(),
            Technicians = names.Technicians.Values
                .Where(t => t.Note.Length == 0)
                .OrderBy(t => t.Name)
                .ToList()
        };
    }

    private Task<List<CountRow>> ReadCountsAsync() =>
        _context.Database
            .SqlQuery<CountRow>($@"
                SELECT c.""ToolCountId""           AS ""ToolCountId"",
                       c.""PublicId""::text        AS ""PublicId"",
                       c.""CountNo""               AS ""CountNo"",
                       c.""CountType""             AS ""CountType"",
                       c.""CountDate""             AS ""CountDate"",
                       c.""BranchId""              AS ""BranchId"",
                       c.""ToolHolderId""          AS ""ToolHolderId"",
                       c.""GiverTechnicianId""     AS ""GiverTechnicianId"",
                       c.""ReceiverTechnicianId""  AS ""ReceiverTechnicianId"",
                       c.""IsSigned""              AS ""IsSigned"",
                       c.""SignedDate""            AS ""SignedDate"",
                       c.""Remarks""               AS ""Remarks"",
                       COALESCE(l.""Lines"", 0)    AS ""LineCount"",
                       COALESCE(l.""Missing"", 0)  AS ""MissingQty"",
                       COALESCE(l.""Damaged"", 0)  AS ""DamagedQty""
                FROM   public.""ToolCounts"" c
                LEFT   JOIN
                       (
                           SELECT x.""ToolCountId"",
                                  COUNT(*)::int                                              AS ""Lines"",
                                  SUM(GREATEST(x.""ExpectedQty"" - x.""FoundQty"", 0))::int  AS ""Missing"",
                                  SUM(x.""DamagedQty"")::int                                 AS ""Damaged""
                           FROM   public.""ToolCountLines"" x
                           GROUP  BY x.""ToolCountId""
                       ) l ON l.""ToolCountId"" = c.""ToolCountId""")
            .ToListAsync();

    private static ToolCountListItemDto CountItem
    (
        CountRow c,
        Names names,
        Dictionary<long, string> holderNames
    ) =>
        new ToolCountDto
        {
            ToolCountId = c.ToolCountId,
            PublicId = c.PublicId,
            CountNo = c.CountNo,
            CountType = c.CountType,
            CountDate = c.CountDate,
            BranchId = c.BranchId,
            BranchName = names.Branch(c.BranchId),
            ToolHolderId = c.ToolHolderId,
            HolderName = c.ToolHolderId == 0
                ? "Whole service centre"
                : (holderNames.TryGetValue(c.ToolHolderId, out string? h) ? h : string.Empty),
            GiverTechnicianId = c.GiverTechnicianId,
            GiverName = names.Technician(c.GiverTechnicianId),
            ReceiverTechnicianId = c.ReceiverTechnicianId,
            ReceiverName = names.Technician(c.ReceiverTechnicianId),
            LineCount = c.LineCount,
            MissingQty = c.MissingQty,
            DamagedQty = c.DamagedQty,
            IsSigned = c.IsSigned,
            SignedDate = c.SignedDate,
            Remarks = c.Remarks
        };

    private async Task<Dictionary<long, string>> AllHolderNamesAsync() =>
        (await _context.Database
            .SqlQuery<HolderRow>($@"
                SELECT h.""ToolHolderId"", h.""PublicId""::text AS ""PublicId"", h.""Code"", h.""Name"", h.""HolderType"",
                       h.""BranchId"", h.""WorkshopBayId"", h.""WorkshopTechnicianId"", h.""CustodianEmployeeId"",
                       h.""MemberBayIds"", h.""Remarks"", h.""IsActive""
                FROM   public.""ToolHolders"" h")
            .ToListAsync())
        .ToDictionary(h => h.ToolHolderId, h => h.Name);

    public async Task<ToolCountListDto> GetCountsAsync
    (
        string? search,
        long branchId,
        string? type,
        string? signed,
        int page,
        int pageSize
    )
    {
        Names names =
            await ReadNamesAsync();

        Dictionary<long, string> holderNames =
            await AllHolderNamesAsync();

        List<ToolCountListItemDto> all =
            (await ReadCountsAsync())
                .Where(c => branchId <= 0 || c.BranchId == branchId)
                .Select(c => CountItem(c, names, holderNames))
                .ToList();

        IEnumerable<ToolCountListItemDto> rows =
            all;

        string text =
            (search ?? string.Empty).Trim();

        if (text.Length > 0)
        {
            rows =
                rows.Where
                (
                    c =>
                        c.CountNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || c.HolderName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || c.GiverName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || c.ReceiverName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || c.BranchName.Contains(text, StringComparison.OrdinalIgnoreCase)
                );
        }

        if (!string.IsNullOrWhiteSpace(type))
        {
            rows =
                rows.Where(c => string.Equals(c.CountType, type.Trim(), StringComparison.OrdinalIgnoreCase));
        }

        if (string.Equals(signed, "signed", StringComparison.OrdinalIgnoreCase))
        {
            rows = rows.Where(c => c.IsSigned);
        }
        else if (string.Equals(signed, "unsigned", StringComparison.OrdinalIgnoreCase))
        {
            rows = rows.Where(c => !c.IsSigned);
        }

        List<ToolCountListItemDto> ordered =
            rows
                .OrderByDescending(c => c.CountDate)
                .ThenByDescending(c => c.CountNo)
                .ToList();

        int size =
            pageSize <= 0 ? 10 : Math.Min(pageSize, 500);

        int number =
            page <= 0 ? 1 : page;

        return new ToolCountListDto
        {
            Items = ordered.Skip((number - 1) * size).Take(size).ToList(),
            TotalRecords = ordered.Count,
            Unsigned = all.Count(c => !c.IsSigned),
            WithShortage = all.Count(c => c.MissingQty > 0)
        };
    }


    //===========================================================
    // Tool Counts : what the register says is there
    //===========================================================

    private static List<ToolRow> ScopeTools
    (
        List<ToolRow> tools,
        Names names,
        long branchId,
        long holderId
    )
    {
        HashSet<long> holders =
            HolderScope(names, branchId, holderId);

        return tools
            .Where(t => t.BranchId == branchId
                     && holders.Contains(t.ToolHolderId)
                     && CountedStatuses.Contains(t.Status))
            .OrderBy(t => names.Holder(t.ToolHolderId))
            .ThenBy(t => t.Name)
            .ThenBy(t => t.ToolNo)
            .ToList();
    }

    public async Task<List<ToolCountLineDto>> GetCountLinesAsync
    (
        long branchId,
        long holderId
    )
    {
        Names names =
            await ReadNamesAsync();

        return ScopeTools(await ReadToolsAsync(), names, branchId, holderId)
            .Select(t => new ToolCountLineDto
            {
                ServiceToolId = t.ServiceToolId,
                ToolNo = t.ToolNo,
                Name = t.Name,
                TrackMode = t.TrackMode,
                SerialNo = t.SerialNo,
                ToolHolderId = t.ToolHolderId,
                HolderName = names.Holder(t.ToolHolderId),
                ExpectedQty = t.Quantity,
                FoundQty = t.Quantity,
                DamagedQty = 0,
                Note = string.Empty
            })
            .ToList();
    }


    //===========================================================
    // Tool Counts : one count
    //===========================================================

    public async Task<ToolCountDto> GetCountAsync
    (
        Guid publicId
    )
    {
        string id =
            publicId.ToString();

        CountRow count =
            (await ReadCountsAsync())
                .FirstOrDefault(c => string.Equals(c.PublicId, id, StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The count was not found.");

        return await CountAnswerAsync(count.ToolCountId);
    }

    private async Task<ToolCountDto> CountAnswerAsync
    (
        long countId
    )
    {
        Names names =
            await ReadNamesAsync();

        Dictionary<long, string> holderNames =
            await AllHolderNamesAsync();

        CountRow count =
            (await ReadCountsAsync()).FirstOrDefault(c => c.ToolCountId == countId)
            ?? throw new KeyNotFoundException("The count was not found.");

        ToolCountDto dto =
            (ToolCountDto)CountItem(count, names, holderNames);

        Dictionary<long, ToolRow> tools =
            (await ReadToolsAsync(true)).ToDictionary(t => t.ServiceToolId);

        List<CountLineRow> lines =
            await _context.Database
                .SqlQuery<CountLineRow>($@"
                    SELECT x.""ServiceToolId""  AS ""ServiceToolId"",
                           x.""ToolHolderId""   AS ""ToolHolderId"",
                           x.""ExpectedQty""    AS ""ExpectedQty"",
                           x.""FoundQty""       AS ""FoundQty"",
                           x.""DamagedQty""     AS ""DamagedQty"",
                           x.""Note""           AS ""Note""
                    FROM   public.""ToolCountLines"" x
                    WHERE  x.""ToolCountId"" = {countId}
                    ORDER  BY x.""ToolCountLineId""")
                .ToListAsync();

        dto.Lines =
            lines
                .Select(x =>
                {
                    tools.TryGetValue(x.ServiceToolId, out ToolRow? t);

                    return new ToolCountLineDto
                    {
                        ServiceToolId = x.ServiceToolId,
                        ToolNo = t?.ToolNo ?? string.Empty,
                        Name = t?.Name ?? string.Empty,
                        TrackMode = t?.TrackMode ?? string.Empty,
                        SerialNo = t?.SerialNo ?? string.Empty,
                        ToolHolderId = x.ToolHolderId,
                        HolderName = holderNames.TryGetValue(x.ToolHolderId, out string? h) ? h : string.Empty,
                        ExpectedQty = x.ExpectedQty,
                        FoundQty = x.FoundQty,
                        DamagedQty = x.DamagedQty,
                        Note = x.Note
                    };
                })
                .ToList();

        return dto;
    }

    public async Task<ToolCountDto> CreateCountAsync
    (
        ToolCountSaveDto input,
        long userId
    )
    {
        Names names =
            await ReadNamesAsync();

        string type =
            string.Equals(input.CountType, ToolCountTypes.Handover, StringComparison.OrdinalIgnoreCase)
                ? ToolCountTypes.Handover
                : ToolCountTypes.Periodic;

        DateOnly today =
            DateOnly.FromDateTime(DateTime.Today);

        DateOnly date =
            input.CountDate == default ? today : input.CountDate;

        if (date > today)
        {
            throw new InvalidOperationException("The count date cannot be in the future.");
        }

        if (!names.Centres.Any(c => c.Id == input.BranchId))
        {
            throw new InvalidOperationException("Choose the service centre.");
        }

        long holderId =
            Math.Max(0, input.ToolHolderId);

        HolderRow? holder =
            null;

        if (holderId > 0 && (!names.Holders.TryGetValue(holderId, out holder) || holder.BranchId != input.BranchId))
        {
            throw new InvalidOperationException("Choose what is counted (a holder of the service centre).");
        }

        long giver =
            0;

        long receiver =
            0;

        if (type == ToolCountTypes.Handover)
        {
            if (holder is null || holder.HolderType != ToolHolderTypes.Box || holder.WorkshopBayId <= 0)
            {
                throw new InvalidOperationException("A handover is of a bay : choose the bay's toolbox.");
            }

            if (holder.WorkshopTechnicianId <= 0)
            {
                throw new InvalidOperationException($"{holder.Name} has no technician yet : set the first one in Tool Register > Holders.");
            }

            giver =
                holder.WorkshopTechnicianId;

            receiver =
                input.ReceiverTechnicianId;

            if (!names.Technicians.TryGetValue(receiver, out ToolLookupDto? tech) || tech.BranchId != holder.BranchId || tech.Note.Length > 0)
            {
                throw new InvalidOperationException("Choose the receiver : an active technician of the service centre.");
            }

            if (receiver == giver)
            {
                throw new InvalidOperationException("The receiver is the bay's technician already.");
            }
        }

        // what the register says, now
        List<ToolRow> scope =
            ScopeTools(await ReadToolsAsync(), names, input.BranchId, holderId);

        Dictionary<long, ToolCountLineSaveDto> given =
            (input.Lines ?? new List<ToolCountLineSaveDto>())
                .GroupBy(l => l.ServiceToolId)
                .ToDictionary(g => g.Key, g => g.First());

        if (scope.Count == 0)
        {
            throw new InvalidOperationException("There is no tool to count here.");
        }

        if (scope.Count != given.Count || scope.Any(t => !given.ContainsKey(t.ServiceToolId)))
        {
            throw new InvalidOperationException("The register changed since the count was started : load the tools again.");
        }

        foreach (ToolRow tool in scope)
        {
            ToolCountLineSaveDto line =
                given[tool.ServiceToolId];

            if (line.FoundQty < 0 || line.DamagedQty < 0 || line.DamagedQty > line.FoundQty)
            {
                throw new InvalidOperationException($"{tool.ToolNo} {tool.Name} : found is 0 or more, damaged no more than found.");
            }

            if (tool.TrackMode == ToolTrackModes.Single && line.FoundQty > 1)
            {
                throw new InvalidOperationException($"{tool.ToolNo} {tool.Name} is a single tool : found is 0 or 1.");
            }
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        string number =
            await NextNumberAsync("ToolCounts", "CountNo", "TCN");

        List<IdRow> ids =
            await _context.Database
                .SqlQuery<IdRow>($@"
                    INSERT INTO public.""ToolCounts""
                        (""CountNo"", ""CountType"", ""CountDate"", ""BranchId"", ""ToolHolderId"",
                         ""GiverTechnicianId"", ""ReceiverTechnicianId"", ""Remarks"", ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({number}, {type}, {date}, {input.BranchId}, {holderId},
                         {giver}, {receiver}, {Cut(input.Remarks, 500)}, {userId}, now())
                    RETURNING ""ToolCountId"" AS ""Value""")
                .ToListAsync();

        long countId =
            ids[0].Value;

        string who =
            type == ToolCountTypes.Handover ? $"handover {names.Technician(giver)} -> {names.Technician(receiver)}" : "count";

        foreach (ToolRow tool in scope)
        {
            ToolCountLineSaveDto line =
                given[tool.ServiceToolId];

            string note =
                Cut(line.Note, 300);

            await _context.Database.ExecuteSqlAsync($@"
                INSERT INTO public.""ToolCountLines""
                    (""ToolCountId"", ""ServiceToolId"", ""ToolHolderId"", ""ExpectedQty"", ""FoundQty"", ""DamagedQty"", ""Note"")
                VALUES
                    ({countId}, {tool.ServiceToolId}, {tool.ToolHolderId}, {tool.Quantity}, {line.FoundQty}, {line.DamagedQty}, {note})");

            // the register follows what was found
            string status =
                tool.Status;

            int quantity =
                tool.Quantity;

            string condition =
                tool.Condition;

            if (tool.TrackMode == ToolTrackModes.Single)
            {
                if (line.FoundQty == 0)
                {
                    status = "Lost";
                }
            }
            else
            {
                quantity = line.FoundQty;

                if (quantity == 0)
                {
                    status = "Lost";
                }
            }

            if (line.DamagedQty > 0)
            {
                condition = "Damaged";
            }

            if (status == tool.Status && quantity == tool.Quantity && condition == tool.Condition)
            {
                continue;
            }

            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ServiceTools""
                SET    ""Quantity""     = {quantity},
                       ""Status""       = {status},
                       ""Condition""    = {condition},
                       ""ModifiedBy""   = {userId},
                       ""ModifiedDate"" = now()
                WHERE  ""ServiceToolId"" = {tool.ServiceToolId}");

            List<string> what =
                new() { $"{number} ({who})" };

            if (line.DamagedQty > 0)
            {
                what.Add($"{line.DamagedQty} damaged");
            }

            if (note.Length > 0)
            {
                what.Add(note);
            }

            await WriteHistoryAsync(
                tool.ServiceToolId,
                "Counted",
                string.Join("; ", what),
                tool.ToolHolderId,
                tool.ToolHolderId,
                tool.Quantity,
                quantity,
                tool.Status,
                status,
                countId,
                userId);
        }

        // the bay changes hands
        if (type == ToolCountTypes.Handover && holder is not null)
        {
            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ToolBayAssignments""
                SET    ""ToDate"" = {date}
                WHERE  ""ToolHolderId"" = {holder.ToolHolderId}
                AND    ""ToDate"" IS NULL");

            await _context.Database.ExecuteSqlAsync($@"
                INSERT INTO public.""ToolBayAssignments""
                    (""ToolHolderId"", ""WorkshopTechnicianId"", ""FromDate"", ""ToolCountId"", ""CreatedBy"", ""CreatedDate"")
                VALUES
                    ({holder.ToolHolderId}, {receiver}, {date}, {countId}, {userId}, now())");

            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ToolHolders""
                SET    ""WorkshopTechnicianId"" = {receiver},
                       ""ModifiedBy""           = {userId},
                       ""ModifiedDate""         = now()
                WHERE  ""ToolHolderId"" = {holder.ToolHolderId}");
        }

        await transaction.CommitAsync();

        return await CountAnswerAsync(countId);
    }

    public async Task<ToolCountDto> MarkSignedAsync
    (
        Guid publicId,
        ToolCountSignDto input,
        long userId
    )
    {
        ToolCountDto count =
            await GetCountAsync(publicId);

        if (count.IsSigned)
        {
            throw new InvalidOperationException($"{count.CountNo} is marked signed already.");
        }

        DateOnly today =
            DateOnly.FromDateTime(DateTime.Today);

        DateOnly date =
            input.SignedDate == default ? today : input.SignedDate;

        if (date < count.CountDate || date > today)
        {
            throw new InvalidOperationException("The signed date is from the count date to today.");
        }

        // the shorts on asset cards are written off now, BY FIXED
        // ASSETS (a Lost disposal of the part of the card) ; if one
        // fails, the ones made are deleted again
        ToolCountJournalDto journal =
            await WorkCountJournalAsync(count.Lines.Select(l => (l.ServiceToolId, l.ExpectedQty, l.FoundQty)).ToList());

        List<(ToolCountJournalEntryDto Entry, FaDisposalDto Made)> made =
            new();

        try
        {
            foreach (ToolCountJournalEntryDto e in journal.Entries)
            {
                FaDisposalDto disposal =
                    await _faMovements.CreateDisposalAsync(
                        new FaDisposalDto
                        {
                            DisposalDate = date.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture),
                            FaAssetId = e.FaAssetId,
                            Kind = "Lost",
                            Quantity = e.ShortQty,
                            Remarks = Cut($"Short on tool count {count.CountNo} : {e.ToolNos}", 500)
                        },
                        userId);

                made.Add((e, disposal));
            }

            await using var transaction =
                await _context.Database.BeginTransactionAsync();

            foreach (var (e, d) in made)
            {
                await _context.Database.ExecuteSqlAsync($@"
                    INSERT INTO public.""ToolCountPostings""
                        (""ToolCountId"", ""FaAssetId"", ""AssetNo"", ""AssetName"", ""ToolNos"", ""Quantity"", ""CardQuantity"",
                         ""Cost"", ""Accumulated"", ""BookValue"", ""CostLedgerCode"", ""AccumLedgerCode"", ""LossLedgerCode"",
                         ""FaDisposalPublicId"", ""FaDisposalCode"", ""JournalVoucherNo"", ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({count.ToolCountId}, {e.FaAssetId}, {e.AssetNo}, {Cut(e.AssetName, 150)}, {Cut(e.ToolNos, 300)}, {d.Quantity}, {d.CardQuantity},
                         {d.Cost}, {d.Accumulated}, {d.BookValue}, {e.CostLedgerCode}, {e.AccumLedgerCode}, {e.LossLedgerCode},
                         {d.PublicId}, {d.Code}, {d.JournalVoucherNo}, {userId}, now())");
            }

            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ToolCounts""
                SET    ""IsSigned""     = true,
                       ""SignedDate""   = {date},
                       ""SignedBy""     = {userId},
                       ""ModifiedBy""   = {userId},
                       ""ModifiedDate"" = now()
                WHERE  ""ToolCountId"" = {count.ToolCountId}");

            await transaction.CommitAsync();
        }
        catch
        {
            foreach (var (_, d) in made)
            {
                try
                {
                    await _faMovements.DeleteDisposalAsync(d.PublicId, userId, true);
                }
                catch
                {
                    // the first error is the one to show
                }
            }

            throw;
        }

        return await CountAnswerAsync(count.ToolCountId);
    }


    // Unsign (owner 2026-12-19) : Fixed Assets deletes the disposals
    // the signing made (the vouchers are cancelled, the quantity goes
    // back on the cards) ; the count is "not signed" again. The
    // register stays as the count left it ; signing again posts again.
    // A card charged since is refused by Fixed Assets : each card's
    // row goes as soon as its disposal is deleted, so a retry picks
    // up the rest.
    public async Task<ToolCountDto> UnsignCountAsync
    (
        Guid publicId,
        ToolReasonDto input,
        long userId
    )
    {
        ToolCountDto count =
            await GetCountAsync(publicId);

        if (!count.IsSigned)
        {
            throw new InvalidOperationException($"{count.CountNo} is not signed.");
        }

        string reason =
            Cut(input?.Reason, 300);

        if (reason.Length == 0)
        {
            throw new InvalidOperationException("Write why the count is unsigned.");
        }

        List<PostingIdRow> postings =
            await _context.Database
                .SqlQuery<PostingIdRow>($@"
                    SELECT p.""ToolCountPostingId"", p.""FaDisposalPublicId"", p.""FaDisposalCode""
                    FROM   public.""ToolCountPostings"" p
                    WHERE  p.""ToolCountId"" = {count.ToolCountId}
                    ORDER  BY p.""ToolCountPostingId"" DESC")
                .ToListAsync();

        foreach (PostingIdRow p in postings)
        {
            if (p.FaDisposalPublicId is Guid disposal)
            {
                try
                {
                    await _faMovements.DeleteDisposalAsync(disposal, userId, true);
                }
                catch (KeyNotFoundException)
                {
                    // deleted already : only the row goes
                }
                catch (Exception error)
                {
                    throw new InvalidOperationException($"{p.FaDisposalCode} : {error.Message}");
                }
            }

            await _context.Database.ExecuteSqlAsync($@"
                DELETE FROM public.""ToolCountPostings""
                WHERE  ""ToolCountPostingId"" = {p.ToolCountPostingId}");
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolCounts""
            SET    ""IsSigned""       = false,
                   ""SignedDate""     = NULL,
                   ""SignedBy""       = NULL,
                   ""UnsignedReason"" = {reason},
                   ""UnsignedBy""     = {userId},
                   ""UnsignedDate""   = now(),
                   ""ModifiedBy""     = {userId},
                   ""ModifiedDate""   = now()
            WHERE  ""ToolCountId"" = {count.ToolCountId}");

        return await CountAnswerAsync(count.ToolCountId);
    }

    private sealed class PostingIdRow
    {
        public long ToolCountPostingId { get; set; }

        public Guid? FaDisposalPublicId { get; set; }

        public string FaDisposalCode { get; set; } = string.Empty;
    }

    //===========================================================
    // A count's journal (owner 2026-12-19)
    //
    // short = expected - found. A tool on a Fixed Assets card still
    // owned : the short part of the card leaves as Lost when the
    // sheet is marked signed (Fixed Assets' own disposal ; part of a
    // group card in the share of its quantity, in whole taka) :
    //   Dr Accumulated Depreciation   Cr Asset Cost
    //   Dr Asset Disposal Loss        Cr Asset Cost
    // Any other tool was expensed when bought : no journal. Damaged
    // tools : no journal (the condition only).
    //===========================================================

    private static readonly string[] AssetLive =
        { "In Use", "Idle", "Under Repair" };

    private sealed class CountPostingRow
    {
        public long FaAssetId { get; set; }

        public string AssetNo { get; set; } = string.Empty;

        public string AssetName { get; set; } = string.Empty;

        public string ToolNos { get; set; } = string.Empty;

        public decimal Quantity { get; set; }

        public decimal CardQuantity { get; set; }

        public decimal Cost { get; set; }

        public decimal Accumulated { get; set; }

        public decimal BookValue { get; set; }

        public string CostLedgerCode { get; set; } = string.Empty;

        public string AccumLedgerCode { get; set; } = string.Empty;

        public string LossLedgerCode { get; set; } = string.Empty;

        public string FaDisposalCode { get; set; } = string.Empty;

        public string JournalVoucherNo { get; set; } = string.Empty;
    }

    private async Task<bool> FixedAssetsInUseAsync()
    {
        List<IdRow> rows =
            await _context.Database
                .SqlQuery<IdRow>($@"
                    SELECT CASE WHEN to_regclass('public.""FaAssets""') IS NOT NULL
                                 AND EXISTS (SELECT 1 FROM ""NavigationModules"" m
                                             WHERE  lower(m.""RouteKey"") = 'fixed-assets-management'
                                             AND    m.""IsDeleted"" = false
                                             AND    m.""IsActive"" = true)
                                THEN 1 ELSE 0 END::bigint AS ""Value""")
                .ToListAsync();

        return rows.Count > 0 && rows[0].Value == 1;
    }

    private static ToolCountJournalLineDto JournalLine(string side, string code, decimal amount, Dictionary<string, VoucherLedgerDto> names) =>
        new()
        {
            Side = side,
            LedgerCode = code,
            LedgerName = names.TryGetValue(code, out VoucherLedgerDto? l) ? l.LedgerName : (code.Length > 0 ? code : "Not set in Posting Setup"),
            Amount = amount
        };

    // the lines of an entry : the depreciation, then the loss
    private static List<ToolCountJournalLineDto> EntryLines
    (
        string accumCode,
        string costCode,
        string lossCode,
        decimal accumulated,
        decimal bookValue,
        Dictionary<string, VoucherLedgerDto> names
    )
    {
        List<ToolCountJournalLineDto> lines =
            new();

        if (accumulated > 0)
        {
            lines.Add(JournalLine("Debit", accumCode, accumulated, names));
            lines.Add(JournalLine("Credit", costCode, accumulated, names));
        }

        if (bookValue > 0)
        {
            lines.Add(JournalLine("Debit", lossCode, bookValue, names));
            lines.Add(JournalLine("Credit", costCode, bookValue, names));
        }

        return lines;
    }

    private async Task<Dictionary<string, VoucherLedgerDto>> LedgerNamesAsync(IEnumerable<string> codes)
    {
        List<string> list =
            codes.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToList();

        return list.Count > 0
            ? await _ledgers.GetByCodesAsync(list)
            : new Dictionary<string, VoucherLedgerDto>();
    }

    private async Task<ToolCountJournalDto> WorkCountJournalAsync
    (
        List<(long ServiceToolId, int ExpectedQty, int FoundQty)> lines
    )
    {
        ToolCountJournalDto journal =
            new()
            {
                FixedAssetsInUse = await FixedAssetsInUseAsync()
            };

        Dictionary<long, ToolRow> tools =
            (await ReadToolsAsync(true)).ToDictionary(t => t.ServiceToolId);

        List<(ToolRow Tool, int Short)> shorts =
            lines
                .Where(l => tools.ContainsKey(l.ServiceToolId) && l.ExpectedQty - Math.Max(0, l.FoundQty) > 0)
                .Select(l => (tools[l.ServiceToolId], l.ExpectedQty - Math.Max(0, l.FoundQty)))
                .ToList();

        journal.ShortQty =
            shorts.Sum(s => s.Short);

        Dictionary<long, FaAssets> assets =
            new();

        Dictionary<long, FaCategories> categories =
            new();

        if (journal.FixedAssetsInUse)
        {
            List<long> ids =
                shorts.Where(s => s.Tool.FaAssetId > 0).Select(s => s.Tool.FaAssetId).Distinct().ToList();

            if (ids.Count > 0)
            {
                assets =
                    await _context.Set<FaAssets>().AsNoTracking()
                        .Where(a => ids.Contains(a.FaAssetId) && !a.IsDeleted)
                        .ToDictionaryAsync(a => a.FaAssetId);

                List<long> categoryIds =
                    assets.Values.Select(a => a.FaCategoryId).Distinct().ToList();

                categories =
                    await _context.Set<FaCategories>().AsNoTracking()
                        .Where(c => categoryIds.Contains(c.FaCategoryId))
                        .ToDictionaryAsync(c => c.FaCategoryId);
            }
        }

        bool OnCard((ToolRow Tool, int Short) s) =>
            assets.TryGetValue(s.Tool.FaAssetId, out FaAssets? a) && AssetLive.Contains(a.Status) && categories.ContainsKey(a.FaCategoryId);

        journal.Expensed =
            shorts
                .Where(s => !OnCard(s))
                .Select(s => $"{s.Tool.ToolNo} {s.Tool.Name} : {s.Short} short")
                .ToList();

        string defaultLoss =
            (PostingLedgerCodes.TryGet(_context, "ASSET-DISPOSAL-LOSS") ?? string.Empty).Trim();

        List<IGrouping<long, (ToolRow Tool, int Short)>> groups =
            shorts.Where(OnCard).GroupBy(s => s.Tool.FaAssetId).ToList();

        string LossOf(FaCategories c) =>
            string.IsNullOrWhiteSpace(c.LossLedgerCode) ? defaultLoss : c.LossLedgerCode.Trim();

        Dictionary<string, VoucherLedgerDto> names =
            await LedgerNamesAsync(
                groups.SelectMany(g =>
                {
                    FaCategories c = categories[assets[g.Key].FaCategoryId];

                    return new[] { c.CostLedgerCode ?? string.Empty, c.AccumLedgerCode ?? string.Empty, LossOf(c) };
                }));

        foreach (IGrouping<long, (ToolRow Tool, int Short)> g in groups)
        {
            FaAssets a = assets[g.Key];

            FaCategories c = categories[a.FaCategoryId];

            // as Fixed Assets works it out
            decimal cardQty = a.Quantity > 0 ? a.Quantity : 1;

            decimal qty = Math.Min(g.Sum(s => (decimal)s.Short), cardQty);

            bool part = qty < cardQty;

            decimal Share(decimal amount) =>
                part ? decimal.Round(amount * qty / cardQty, 0, MidpointRounding.AwayFromZero) : amount;

            decimal cost = Share(a.Cost) + Share(a.ImprovementCost);

            decimal accumulated = Math.Min(Share(a.AccumulatedDepreciation), cost);

            decimal bookValue = cost - accumulated;

            string costCode = c.CostLedgerCode ?? string.Empty;

            string accumCode = c.AccumLedgerCode ?? string.Empty;

            string lossCode = LossOf(c);

            journal.Entries.Add(new ToolCountJournalEntryDto
            {
                FaAssetId = a.FaAssetId,
                AssetNo = a.AssetNo,
                AssetName = a.Name,
                ToolNos = string.Join(", ", g.Select(s => s.Tool.ToolNo).Distinct()),
                ShortQty = qty,
                CardQty = cardQty,
                IsPart = part,
                Cost = cost,
                Accumulated = accumulated,
                BookValue = bookValue,
                CostLedgerCode = costCode,
                AccumLedgerCode = accumCode,
                LossLedgerCode = lossCode,
                Lines = EntryLines(accumCode, costCode, lossCode, accumulated, bookValue, names)
            });
        }

        journal.TotalLoss =
            journal.Entries.Sum(e => e.BookValue);

        return journal;
    }

    public async Task<ToolCountJournalDto> PreviewCountJournalAsync
    (
        ToolCountJournalAskDto input
    )
    {
        return await WorkCountJournalAsync(
            (input?.Lines ?? new())
                .Where(l => l is not null && l.ServiceToolId > 0)
                .Select(l => (l.ServiceToolId, l.ExpectedQty, l.FoundQty))
                .ToList());
    }

    public async Task<ToolCountJournalDto> GetCountJournalAsync
    (
        Guid publicId
    )
    {
        ToolCountDto count =
            await GetCountAsync(publicId);

        if (!count.IsSigned)
        {
            return await WorkCountJournalAsync(count.Lines.Select(l => (l.ServiceToolId, l.ExpectedQty, l.FoundQty)).ToList());
        }

        // signed : what was posted
        List<CountPostingRow> rows =
            await _context.Database
                .SqlQuery<CountPostingRow>($@"
                    SELECT p.""FaAssetId"", p.""AssetNo"", p.""AssetName"", p.""ToolNos"", p.""Quantity"", p.""CardQuantity"",
                           p.""Cost"", p.""Accumulated"", p.""BookValue"", p.""CostLedgerCode"", p.""AccumLedgerCode"",
                           p.""LossLedgerCode"", p.""FaDisposalCode"", p.""JournalVoucherNo""
                    FROM   public.""ToolCountPostings"" p
                    WHERE  p.""ToolCountId"" = {count.ToolCountId}
                    ORDER  BY p.""ToolCountPostingId""")
                .ToListAsync();

        Dictionary<string, VoucherLedgerDto> names =
            await LedgerNamesAsync(rows.SelectMany(r => new[] { r.CostLedgerCode, r.AccumLedgerCode, r.LossLedgerCode }));

        HashSet<string> postedTools =
            rows.SelectMany(r => r.ToolNos.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)).ToHashSet();

        return new ToolCountJournalDto
        {
            FixedAssetsInUse = await FixedAssetsInUseAsync(),
            Posted = true,
            ShortQty = count.Lines.Sum(l => Math.Max(0, l.ExpectedQty - l.FoundQty)),
            Entries = rows
                .Select(r => new ToolCountJournalEntryDto
                {
                    FaAssetId = r.FaAssetId,
                    AssetNo = r.AssetNo,
                    AssetName = r.AssetName,
                    ToolNos = r.ToolNos,
                    ShortQty = r.Quantity,
                    CardQty = r.CardQuantity,
                    IsPart = r.Quantity < r.CardQuantity,
                    Cost = r.Cost,
                    Accumulated = r.Accumulated,
                    BookValue = r.BookValue,
                    CostLedgerCode = r.CostLedgerCode,
                    AccumLedgerCode = r.AccumLedgerCode,
                    LossLedgerCode = r.LossLedgerCode,
                    FaDisposalCode = r.FaDisposalCode,
                    JournalVoucherNo = r.JournalVoucherNo,
                    Lines = EntryLines(r.AccumLedgerCode, r.CostLedgerCode, r.LossLedgerCode, r.Accumulated, r.BookValue, names)
                })
                .ToList(),
            // the short tools not written off on a card
            Expensed = count.Lines
                .Where(l => l.ExpectedQty - l.FoundQty > 0 && !postedTools.Contains(l.ToolNo))
                .Select(l => $"{l.ToolNo} {l.Name} : {l.ExpectedQty - l.FoundQty} short")
                .ToList(),
            TotalLoss = rows.Sum(r => r.BookValue)
        };
    }


    //===========================================================
    // Tool allocation (owner 2026-12-18)
    //
    // One allocation : a centre, a "from" holder, a "to" holder
    // and the tools. Saved = done :
    //   - a single tool, or all of a counted line : the line moves
    //   - part of a counted line : the line keeps the rest ; the
    //     part joins the same item at the "to" holder (same tool
    //     type / name, condition, status, asset card, unit cost)
    //     or becomes a new line there (a new tool number)
    // Each line's history says "Moved" with the allocation number.
    //===========================================================

    private sealed class AllocationRow
    {
        public long ToolAllocationId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string AllocationNo { get; set; } = string.Empty;

        public DateOnly AllocationDate { get; set; }

        public long BranchId { get; set; }

        public long FromHolderId { get; set; }

        public long ToHolderId { get; set; }

        public string GivenBy { get; set; } = string.Empty;

        public string ReceivedBy { get; set; } = string.Empty;

        public string Remarks { get; set; } = string.Empty;

        public DateTime CreatedDate { get; set; }

        public int LineCount { get; set; }

        public int ToolCount { get; set; }
    }

    private sealed class AllocationLineRow
    {
        public long ToolAllocationId { get; set; }

        public int LineNo { get; set; }

        public long ServiceToolId { get; set; }

        public long NewServiceToolId { get; set; }

        public string ToolNo { get; set; } = string.Empty;

        public string NewToolNo { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public string TrackMode { get; set; } = string.Empty;

        public int Quantity { get; set; }
    }

    private Task<List<AllocationRow>> ReadAllocationsAsync() =>
        _context.Database
            .SqlQuery<AllocationRow>($@"
                SELECT a.""ToolAllocationId"", a.""PublicId""::text AS ""PublicId"", a.""AllocationNo"", a.""AllocationDate"",
                       a.""BranchId"", a.""FromHolderId"", a.""ToHolderId"", a.""GivenBy"", a.""ReceivedBy"", a.""Remarks"",
                       a.""CreatedDate"",
                       COALESCE((SELECT COUNT(*)::int FROM public.""ToolAllocationLines"" l
                                 WHERE l.""ToolAllocationId"" = a.""ToolAllocationId""), 0)            AS ""LineCount"",
                       COALESCE((SELECT SUM(l.""Quantity"")::int FROM public.""ToolAllocationLines"" l
                                 WHERE l.""ToolAllocationId"" = a.""ToolAllocationId""), 0)            AS ""ToolCount""
                FROM   public.""ToolAllocations"" a
                WHERE  a.""IsDeleted"" = false")
            .ToListAsync();

    private static ToolAllocationDto AllocationDto
    (
        AllocationRow a,
        Dictionary<long, string> centres,
        Dictionary<long, string> holders
    ) =>
        new()
        {
            ToolAllocationId = a.ToolAllocationId,
            PublicId = a.PublicId,
            AllocationNo = a.AllocationNo,
            AllocationDate = a.AllocationDate,
            BranchId = a.BranchId,
            BranchName = centres.GetValueOrDefault(a.BranchId) ?? string.Empty,
            FromHolderId = a.FromHolderId,
            FromHolderName = holders.GetValueOrDefault(a.FromHolderId) ?? string.Empty,
            ToHolderId = a.ToHolderId,
            ToHolderName = holders.GetValueOrDefault(a.ToHolderId) ?? string.Empty,
            GivenBy = a.GivenBy,
            ReceivedBy = a.ReceivedBy,
            Remarks = a.Remarks,
            LineCount = a.LineCount,
            ToolCount = a.ToolCount,
            CreatedDate = a.CreatedDate
        };

    // the number a new allocation will take (nothing is reserved)
    public async Task<string> PeekAllocationNoAsync
    (
        long branchId,
        DateOnly date
    )
    {
        if (branchId <= 0)
        {
            return string.Empty;
        }

        try
        {
            return (await _numbers.PeekAsync(VoucherTypes.ToolAllocation, branchId, date)).VoucherNo;
        }
        catch (InvalidOperationException)
        {
            // no open financial year / branch code : shown empty
            return string.Empty;
        }
    }

    // Tools Master types set "not allocatable" : kept in the store
    private async Task<HashSet<long>> NotAllocatableTypesAsync() =>
        (await _context.Database
            .SqlQuery<IdRow>($@"
                SELECT ""ToolTypeId"" AS ""Value""
                FROM   public.""ToolTypes""
                WHERE  ""IsAllocatable"" = false")
            .ToListAsync())
        .Select(x => x.Value)
        .ToHashSet();

    public async Task<List<ToolStockDto>> GetAllocationStockAsync
    (
        long branchId,
        long holderId,
        bool all = false
    )
    {
        // all : what the holder has (the holder's pop up), the
        // not allocatable tools too
        HashSet<long> fixedTypes =
            all ? new HashSet<long>() : await NotAllocatableTypesAsync();

        return (await ReadToolsAsync())
            .Where(t => t.BranchId == branchId
                && t.ToolHolderId == holderId
                && t.Quantity > 0
                && CountedStatuses.Contains(t.Status)
                && !fixedTypes.Contains(t.ToolTypeId))
            .OrderBy(t => t.Name)
            .ThenBy(t => t.ToolNo)
            .Select(t => new ToolStockDto
            {
                ServiceToolId = t.ServiceToolId,
                StoragePlace = t.StoragePlace,
                ToolNo = t.ToolNo,
                Name = t.Name,
                Category = t.Category,
                TrackMode = t.TrackMode,
                SerialNo = t.SerialNo,
                Quantity = t.Quantity,
                Condition = t.Condition,
                Status = t.Status,
                FaAssetId = t.FaAssetId
            })
            .ToList();
    }

    public async Task<ToolAllocationListDto> GetAllocationsAsync
    (
        string? search,
        long branchId,
        int page,
        int pageSize
    )
    {
        Names names =
            await ReadNamesAsync();

        Dictionary<long, string> centres =
            names.Centres.ToDictionary(c => c.Id, c => c.Name);

        Dictionary<long, string> holders =
            await AllHolderNamesAsync();

        List<ToolAllocationDto> rows =
            (await ReadAllocationsAsync())
                .Where(a => branchId <= 0 || a.BranchId == branchId)
                .Select(a => AllocationDto(a, centres, holders))
                .ToList();

        string text =
            (search ?? string.Empty).Trim();

        if (text.Length > 0)
        {
            rows =
                rows.Where(a =>
                        a.AllocationNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || a.FromHolderName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || a.ToHolderName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || a.GivenBy.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || a.ReceivedBy.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || a.BranchName.Contains(text, StringComparison.OrdinalIgnoreCase))
                    .ToList();
        }

        page = Math.Max(1, page);

        pageSize = Math.Clamp(pageSize, 1, 200);

        return new ToolAllocationListDto
        {
            TotalCount = rows.Count,
            Items = rows
                .OrderByDescending(a => a.AllocationDate)
                .ThenByDescending(a => a.ToolAllocationId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToList()
        };
    }

    public async Task<ToolAllocationDto> GetAllocationAsync
    (
        Guid publicId
    )
    {
        AllocationRow a =
            (await ReadAllocationsAsync())
                .FirstOrDefault(x => string.Equals(x.PublicId, publicId.ToString(), StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The allocation was not found.");

        return await AllocationAnswerAsync(a.ToolAllocationId);
    }

    private async Task<ToolAllocationDto> AllocationAnswerAsync
    (
        long allocationId
    )
    {
        AllocationRow a =
            (await ReadAllocationsAsync()).First(x => x.ToolAllocationId == allocationId);

        Names names =
            await ReadNamesAsync();

        ToolAllocationDto answer =
            AllocationDto(a, names.Centres.ToDictionary(c => c.Id, c => c.Name), await AllHolderNamesAsync());

        answer.Lines =
            (await _context.Database
                .SqlQuery<AllocationLineRow>($@"
                    SELECT l.""ToolAllocationId"", l.""LineNo"", l.""ServiceToolId"", l.""NewServiceToolId"", l.""ToolNo"",
                           l.""NewToolNo"", l.""Name"", l.""TrackMode"", l.""Quantity""
                    FROM   public.""ToolAllocationLines"" l
                    WHERE  l.""ToolAllocationId"" = {allocationId}
                    ORDER  BY l.""LineNo""")
                .ToListAsync())
            .Select(l => new ToolAllocationLineDto
            {
                LineNo = l.LineNo,
                ServiceToolId = l.ServiceToolId,
                NewServiceToolId = l.NewServiceToolId,
                ToolNo = l.ToolNo,
                NewToolNo = l.NewToolNo,
                Name = l.Name,
                TrackMode = l.TrackMode,
                Quantity = l.Quantity
            })
            .ToList();

        return answer;
    }

    public async Task<ToolAllocationDto> CreateAllocationAsync
    (
        ToolAllocationSaveDto input,
        long userId
    )
    {
        if (input is null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        List<HolderRow> holders =
            await ReadHoldersAsync();

        HolderRow from =
            holders.FirstOrDefault(h => h.ToolHolderId == input.FromHolderId && h.BranchId == input.BranchId && h.IsActive)
            ?? throw new InvalidOperationException("Choose where the tools are now (an active holder of the service centre).");

        HolderRow to =
            holders.FirstOrDefault(h => h.ToolHolderId == input.ToHolderId && h.BranchId == input.BranchId && h.IsActive)
            ?? throw new InvalidOperationException("Choose who gets the tools (an active holder of the service centre).");

        if (from.ToolHolderId == to.ToolHolderId)
        {
            throw new InvalidOperationException("The tools are given to another holder : choose a different one.");
        }

        // one allocation per toolbox / kit / pool : more tools for it
        // are added by editing that allocation (owner 2026-12-19)
        if (to.HolderType != ToolHolderTypes.Room)
        {
            AllocationRow? taken =
                (await ReadAllocationsAsync()).FirstOrDefault(a => a.ToHolderId == to.ToolHolderId);

            if (taken is not null)
            {
                throw new InvalidOperationException($"{to.Name} already has allocation {taken.AllocationNo} : edit that one to add or remove tools.");
            }
        }

        DateOnly date =
            input.AllocationDate == default ? DateOnly.FromDateTime(DateTime.Today) : input.AllocationDate;

        if (date > DateOnly.FromDateTime(DateTime.Today))
        {
            throw new InvalidOperationException("The allocation date cannot be in the future.");
        }

        List<ToolAllocationLineSaveDto> picks =
            (input.Lines ?? new())
                .Where(l => l is not null && l.ServiceToolId > 0)
                .ToList();

        if (picks.Count == 0)
        {
            throw new InvalidOperationException("Choose the tools to give.");
        }

        if (picks.Select(l => l.ServiceToolId).Distinct().Count() != picks.Count)
        {
            throw new InvalidOperationException("A tool is chosen twice.");
        }

        List<ToolRow> tools =
            await ReadToolsAsync();

        Dictionary<long, ToolRow> byId =
            tools.ToDictionary(t => t.ServiceToolId);

        HashSet<long> fixedTypes =
            await NotAllocatableTypesAsync();

        foreach (ToolAllocationLineSaveDto pick in picks)
        {
            if (byId.TryGetValue(pick.ServiceToolId, out ToolRow? kept) && fixedTypes.Contains(kept.ToolTypeId))
            {
                throw new InvalidOperationException($"{kept.ToolNo} {kept.Name} is set not allocatable in Tools Master : it stays where it is.");
            }

            if (!byId.TryGetValue(pick.ServiceToolId, out ToolRow? tool)
                || tool.BranchId != input.BranchId
                || tool.ToolHolderId != from.ToolHolderId
                || !CountedStatuses.Contains(tool.Status)
                || tool.Quantity <= 0)
            {
                throw new InvalidOperationException("A tool chosen is no longer with that holder : open the allocation again.");
            }

            int qty =
                tool.TrackMode == ToolTrackModes.Count ? pick.Quantity : 1;

            if (qty < 1 || qty > tool.Quantity)
            {
                throw new InvalidOperationException($"{tool.ToolNo} {tool.Name} : give 1 to {tool.Quantity}.");
            }
        }

        string givenBy = Cut(input.GivenBy, 150);
        string receivedBy = Cut(input.ReceivedBy, 150);
        string remarks = Cut(input.Remarks, 500);

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        string number =
            (await _numbers.NextAsync(VoucherTypes.ToolAllocation, input.BranchId, date)).VoucherNo;

        long allocationId =
            (await _context.Database
                .SqlQuery<IdRow>($@"
                    INSERT INTO public.""ToolAllocations""
                        (""AllocationNo"", ""AllocationDate"", ""BranchId"", ""FromHolderId"", ""ToHolderId"",
                         ""GivenBy"", ""ReceivedBy"", ""Remarks"", ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({number}, {date}, {input.BranchId}, {from.ToolHolderId}, {to.ToolHolderId},
                         {givenBy}, {receivedBy}, {remarks}, {userId}, now())
                    RETURNING ""ToolAllocationId"" AS ""Value""")
                .ToListAsync())[0].Value;

        await ApplyAllocationLinesAsync(allocationId, number, from, to, picks, new HashSet<long>(), userId);

        await transaction.CommitAsync();

        return await AllocationAnswerAsync(allocationId);
    }

    //-----------------------------------------------------------
    // Allocation lines : the tools move (a new allocation, or an
    // edited one after its old lines were undone)
    //-----------------------------------------------------------

    private async Task ApplyAllocationLinesAsync
    (
        long allocationId,
        string number,
        HolderRow from,
        HolderRow to,
        List<ToolAllocationLineSaveDto> picks,
        HashSet<long> keepFixed,
        long userId
    )
    {
        if (picks.Count == 0)
        {
            throw new InvalidOperationException("Choose the tools to give.");
        }

        if (picks.Select(l => l.ServiceToolId).Distinct().Count() != picks.Count)
        {
            throw new InvalidOperationException("A tool is chosen twice.");
        }

        List<ToolRow> tools =
            await ReadToolsAsync();

        Dictionary<long, ToolRow> byId =
            tools.ToDictionary(t => t.ServiceToolId);

        HashSet<long> fixedTypes =
            await NotAllocatableTypesAsync();

        foreach (ToolAllocationLineSaveDto pick in picks)
        {
            if (!byId.TryGetValue(pick.ServiceToolId, out ToolRow? tool)
                || tool.BranchId != from.BranchId
                || tool.ToolHolderId != from.ToolHolderId
                || !CountedStatuses.Contains(tool.Status)
                || tool.Quantity <= 0)
            {
                throw new InvalidOperationException("A tool chosen is no longer with that holder : open the allocation again.");
            }

            if (fixedTypes.Contains(tool.ToolTypeId) && !keepFixed.Contains(tool.ServiceToolId))
            {
                throw new InvalidOperationException($"{tool.ToolNo} {tool.Name} is set not allocatable in Tools Master : it stays where it is.");
            }

            int qty =
                tool.TrackMode == ToolTrackModes.Count ? pick.Quantity : 1;

            if (qty < 1 || qty > tool.Quantity)
            {
                throw new InvalidOperationException($"{tool.ToolNo} {tool.Name} : give 1 to {tool.Quantity}.");
            }
        }

        string note =
            Cut($"{number} : {from.Name} to {to.Name}", 500);

        int lineNo =
            0;

        foreach (ToolAllocationLineSaveDto pick in picks)
        {
            ToolRow tool =
                byId[pick.ServiceToolId];

            int qty =
                tool.TrackMode == ToolTrackModes.Count ? pick.Quantity : 1;

            long newId;

            string newNo;

            bool whole =
                qty == tool.Quantity;

            // a counted item joins the same item at the "to" holder
            ToolRow? same =
                tool.TrackMode != ToolTrackModes.Count
                    ? null
                    : tools.FirstOrDefault(t =>
                        t.ServiceToolId != tool.ServiceToolId
                        && t.BranchId == tool.BranchId
                        && t.ToolHolderId == to.ToolHolderId
                        && t.TrackMode == ToolTrackModes.Count
                        && t.Quantity > 0
                        && t.Status == tool.Status
                        && t.Condition == tool.Condition
                        && t.FaAssetId == tool.FaAssetId
                        && t.UnitCost == tool.UnitCost
                        && (tool.ToolTypeId > 0
                            ? t.ToolTypeId == tool.ToolTypeId
                            : t.ToolTypeId == 0 && string.Equals(t.Name, tool.Name, StringComparison.OrdinalIgnoreCase)));

            if (same is null && whole)
            {
                // the whole line moves
                await _context.Database.ExecuteSqlAsync($@"
                    UPDATE public.""ServiceTools""
                    SET    ""ToolHolderId"" = {to.ToolHolderId},
                           ""ModifiedBy""   = {userId},
                           ""ModifiedDate"" = now()
                    WHERE  ""ServiceToolId"" = {tool.ServiceToolId}");

                await WriteHistoryAsync(tool.ServiceToolId, "Moved", note, from.ToolHolderId, to.ToolHolderId,
                    tool.Quantity, tool.Quantity, tool.Status, tool.Status, 0, userId);

                tool.ToolHolderId = to.ToolHolderId;

                newId = tool.ServiceToolId;

                newNo = tool.ToolNo;
            }
            else
            {
                // the "from" line gives qty : what is left stays ; all
                // of it joining another line closes this one
                if (whole)
                {
                    await _context.Database.ExecuteSqlAsync($@"
                        UPDATE public.""ServiceTools""
                        SET    ""Quantity""    = 0,
                               ""IsDeleted""   = true,
                               ""DeletedBy""   = {userId},
                               ""DeletedDate"" = now()
                        WHERE  ""ServiceToolId"" = {tool.ServiceToolId}");

                    await WriteHistoryAsync(tool.ServiceToolId, "Merged", Cut($"{note} : joined {same!.ToolNo}", 500),
                        from.ToolHolderId, to.ToolHolderId, tool.Quantity, 0, tool.Status, tool.Status, 0, userId);
                }
                else
                {
                    await _context.Database.ExecuteSqlAsync($@"
                        UPDATE public.""ServiceTools""
                        SET    ""Quantity""     = ""Quantity"" - {qty},
                               ""ModifiedBy""   = {userId},
                               ""ModifiedDate"" = now()
                        WHERE  ""ServiceToolId"" = {tool.ServiceToolId}");

                    await WriteHistoryAsync(tool.ServiceToolId, "Moved", Cut($"{note} : {qty} of {tool.Quantity}", 500),
                        from.ToolHolderId, from.ToolHolderId, tool.Quantity, tool.Quantity - qty, tool.Status, tool.Status, 0, userId);
                }

                tool.Quantity -= qty;

                if (same is not null)
                {
                    await _context.Database.ExecuteSqlAsync($@"
                        UPDATE public.""ServiceTools""
                        SET    ""Quantity""     = ""Quantity"" + {qty},
                               ""ModifiedBy""   = {userId},
                               ""ModifiedDate"" = now()
                        WHERE  ""ServiceToolId"" = {same.ServiceToolId}");

                    await WriteHistoryAsync(same.ServiceToolId, "Moved", Cut($"{note} : {qty} from {tool.ToolNo}", 500),
                        to.ToolHolderId, to.ToolHolderId, same.Quantity, same.Quantity + qty, same.Status, same.Status, 0, userId);

                    same.Quantity += qty;

                    newId = same.ServiceToolId;

                    newNo = same.ToolNo;
                }
                else
                {
                    newNo =
                        await NextNumberAsync("ServiceTools", "ToolNo", "TL");

                    newId =
                        (await _context.Database
                            .SqlQuery<IdRow>($@"
                                INSERT INTO public.""ServiceTools""
                                    (""ToolNo"", ""Name"", ""Category"", ""TrackMode"", ""SerialNo"", ""Quantity"", ""BranchId"",
                                     ""ToolHolderId"", ""Condition"", ""Status"", ""FaAssetId"", ""NextCalibrationDate"", ""Remarks"",
                                     ""UnitCost"", ""PurchaseDate"", ""ToolPurchaseId"", ""ToolTypeId"", ""CreatedBy"", ""CreatedDate"")
                                SELECT {newNo}, t.""Name"", t.""Category"", t.""TrackMode"", '', {qty}, t.""BranchId"",
                                       {to.ToolHolderId}, t.""Condition"", t.""Status"", t.""FaAssetId"", t.""NextCalibrationDate"", '',
                                       t.""UnitCost"", t.""PurchaseDate"", t.""ToolPurchaseId"", t.""ToolTypeId"", {userId}, now()
                                FROM   public.""ServiceTools"" t
                                WHERE  t.""ServiceToolId"" = {tool.ServiceToolId}
                                RETURNING ""ServiceToolId"" AS ""Value""")
                            .ToListAsync())[0].Value;

                    await WriteHistoryAsync(newId, "Moved", Cut($"{note} : {qty} from {tool.ToolNo}", 500),
                        from.ToolHolderId, to.ToolHolderId, 0, qty, string.Empty, tool.Status, 0, userId);

                    tools.Add(new ToolRow
                    {
                        ServiceToolId = newId,
                        ToolNo = newNo,
                        Name = tool.Name,
                        TrackMode = tool.TrackMode,
                        Quantity = qty,
                        BranchId = tool.BranchId,
                        ToolHolderId = to.ToolHolderId,
                        Condition = tool.Condition,
                        Status = tool.Status,
                        FaAssetId = tool.FaAssetId,
                        UnitCost = tool.UnitCost,
                        ToolTypeId = tool.ToolTypeId
                    });
                }
            }

            lineNo++;

            await _context.Database.ExecuteSqlAsync($@"
                INSERT INTO public.""ToolAllocationLines""
                    (""ToolAllocationId"", ""LineNo"", ""ServiceToolId"", ""NewServiceToolId"", ""ToolNo"", ""NewToolNo"",
                     ""Name"", ""TrackMode"", ""Quantity"")
                VALUES
                    ({allocationId}, {lineNo}, {tool.ServiceToolId}, {newId}, {tool.ToolNo}, {newNo},
                     {Cut(tool.Name, 150)}, {tool.TrackMode}, {qty})");
        }

    }

    //-----------------------------------------------------------
    // Undo an allocation's lines (newest first) : whole lines go
    // back to the "from" holder, parts go back into the lines they
    // came from. write false : only worked out on the rows given
    // (the edit form's stock) ; strict : refuse when a tool moved or
    // changed since
    //-----------------------------------------------------------

    private async Task<List<AllocationLineRow>> ReadAllocationLinesAsync(long allocationId) =>
        await _context.Database
            .SqlQuery<AllocationLineRow>($@"
                SELECT l.""ToolAllocationId"", l.""LineNo"", l.""ServiceToolId"", l.""NewServiceToolId"", l.""ToolNo"",
                       l.""NewToolNo"", l.""Name"", l.""TrackMode"", l.""Quantity""
                FROM   public.""ToolAllocationLines"" l
                WHERE  l.""ToolAllocationId"" = {allocationId}
                ORDER  BY l.""LineNo""")
            .ToListAsync();

    private async Task UndoAllocationLinesAsync
    (
        AllocationRow a,
        List<AllocationLineRow> lines,
        Dictionary<long, ToolRow> all,
        bool write
    )
    {
        foreach (AllocationLineRow l in lines.OrderByDescending(x => x.LineNo))
        {
            if (l.NewServiceToolId == l.ServiceToolId)
            {
                if (!all.TryGetValue(l.ServiceToolId, out ToolRow? whole)
                    || whole.IsDeleted
                    || whole.ToolHolderId != a.ToHolderId)
                {
                    if (write)
                    {
                        throw new InvalidOperationException($"{l.ToolNo} {l.Name} has moved or changed since {a.AllocationNo} : the allocation cannot be edited.");
                    }

                    continue;
                }

                whole.ToolHolderId = a.FromHolderId;

                if (write)
                {
                    await _context.Database.ExecuteSqlAsync($@"
                        UPDATE public.""ServiceTools""
                        SET    ""ToolHolderId"" = {a.FromHolderId},
                               ""ModifiedDate"" = now()
                        WHERE  ""ServiceToolId"" = {l.ServiceToolId}");
                }

                continue;
            }

            if (!all.TryGetValue(l.NewServiceToolId, out ToolRow? target)
                || target.IsDeleted
                || target.ToolHolderId != a.ToHolderId
                || target.Quantity < l.Quantity
                || !all.TryGetValue(l.ServiceToolId, out ToolRow? source)
                || source.ToolHolderId != a.FromHolderId)
            {
                if (write)
                {
                    throw new InvalidOperationException($"{l.NewToolNo} {l.Name} has moved or changed since {a.AllocationNo} : the allocation cannot be edited.");
                }

                continue;
            }

            source.Quantity += l.Quantity;
            source.IsDeleted = false;

            target.Quantity -= l.Quantity;

            if (target.Quantity == 0)
            {
                target.IsDeleted = true;
            }

            if (write)
            {
                await _context.Database.ExecuteSqlAsync($@"
                    UPDATE public.""ServiceTools""
                    SET    ""Quantity""     = ""Quantity"" + {l.Quantity},
                           ""IsDeleted""    = false,
                           ""DeletedBy""    = NULL,
                           ""DeletedDate""  = NULL,
                           ""ModifiedDate"" = now()
                    WHERE  ""ServiceToolId"" = {l.ServiceToolId}");

                await _context.Database.ExecuteSqlAsync($@"
                    UPDATE public.""ServiceTools""
                    SET    ""Quantity""     = ""Quantity"" - {l.Quantity},
                           ""IsDeleted""    = (""Quantity"" - {l.Quantity}) = 0,
                           ""DeletedDate""  = CASE WHEN (""Quantity"" - {l.Quantity}) = 0 THEN now() ELSE ""DeletedDate"" END,
                           ""ModifiedDate"" = now()
                    WHERE  ""ServiceToolId"" = {l.NewServiceToolId}");
            }
        }
    }

    // the "to" holders that already have an allocation (a toolbox gets
    // one allocation ; the Central Tool Store is never taken)
    public async Task<List<long>> GetAllocatedHoldersAsync
    (
        long branchId
    )
    {
        HashSet<long> rooms =
            (await ReadHoldersAsync())
                .Where(h => h.HolderType == ToolHolderTypes.Room)
                .Select(h => h.ToolHolderId)
                .ToHashSet();

        return (await ReadAllocationsAsync())
            .Where(a => (branchId <= 0 || a.BranchId == branchId) && !rooms.Contains(a.ToHolderId))
            .Select(a => a.ToHolderId)
            .Distinct()
            .ToList();
    }

    // the edit form : what the "from" holder would have with this
    // allocation undone (its tools come back to be given again)
    public async Task<List<ToolStockDto>> GetAllocationEditStockAsync
    (
        Guid publicId
    )
    {
        AllocationRow a =
            (await ReadAllocationsAsync())
                .FirstOrDefault(x => string.Equals(x.PublicId, publicId.ToString(), StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The allocation was not found.");

        List<AllocationLineRow> lines =
            await ReadAllocationLinesAsync(a.ToolAllocationId);

        Dictionary<long, ToolRow> all =
            (await ReadToolsAsync(true)).ToDictionary(t => t.ServiceToolId);

        // a whole merged line was deleted : it counts again
        await UndoAllocationLinesAsync(a, lines, all, false);

        HashSet<long> mine =
            lines.Select(l => l.ServiceToolId).ToHashSet();

        HashSet<long> fixedTypes =
            await NotAllocatableTypesAsync();

        return all.Values
            .Where(t => !t.IsDeleted
                && t.BranchId == a.BranchId
                && t.ToolHolderId == a.FromHolderId
                && t.Quantity > 0
                && CountedStatuses.Contains(t.Status)
                && (!fixedTypes.Contains(t.ToolTypeId) || mine.Contains(t.ServiceToolId)))
            .OrderBy(t => t.Name)
            .ThenBy(t => t.ToolNo)
            .Select(t => new ToolStockDto
            {
                ServiceToolId = t.ServiceToolId,
                StoragePlace = t.StoragePlace,
                ToolNo = t.ToolNo,
                Name = t.Name,
                Category = t.Category,
                TrackMode = t.TrackMode,
                SerialNo = t.SerialNo,
                Quantity = t.Quantity,
                Condition = t.Condition,
                Status = t.Status,
                FaAssetId = t.FaAssetId
            })
            .ToList();
    }

    // edit : the tools, who gave / received and the remarks change ;
    // the number, date, centre, from and to stay
    public async Task<ToolAllocationDto> UpdateAllocationAsync
    (
        Guid publicId,
        ToolAllocationSaveDto input,
        long userId
    )
    {
        if (input is null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        AllocationRow a =
            (await ReadAllocationsAsync())
                .FirstOrDefault(x => string.Equals(x.PublicId, publicId.ToString(), StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The allocation was not found.");

        List<HolderRow> holders =
            await ReadHoldersAsync();

        HolderRow from =
            holders.FirstOrDefault(h => h.ToolHolderId == a.FromHolderId)
            ?? throw new InvalidOperationException("The holder the tools came from no longer exists.");

        HolderRow to =
            holders.FirstOrDefault(h => h.ToolHolderId == a.ToHolderId)
            ?? throw new InvalidOperationException("The holder that got the tools no longer exists.");

        List<ToolAllocationLineSaveDto> picks =
            (input.Lines ?? new())
                .Where(l => l is not null && l.ServiceToolId > 0)
                .ToList();

        if (picks.Count == 0)
        {
            throw new InvalidOperationException("An allocation keeps at least one tool.");
        }

        string givenBy = Cut(input.GivenBy, 150);
        string receivedBy = Cut(input.ReceivedBy, 150);
        string remarks = Cut(input.Remarks, 500);

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        List<AllocationLineRow> lines =
            await ReadAllocationLinesAsync(a.ToolAllocationId);

        await UndoAllocationLinesAsync(a, lines, (await ReadToolsAsync(true)).ToDictionary(t => t.ServiceToolId), true);

        // the old moves leave the history ; the new ones are written
        string mark =
            a.AllocationNo + " :%";

        await _context.Database.ExecuteSqlAsync($@"
            DELETE FROM public.""ServiceToolHistory""
            WHERE  ""Action"" IN ('Moved', 'Merged')
            AND    ""Note"" LIKE {mark}");

        await _context.Database.ExecuteSqlAsync($@"
            DELETE FROM public.""ToolAllocationLines""
            WHERE  ""ToolAllocationId"" = {a.ToolAllocationId}");

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolAllocations""
            SET    ""GivenBy""      = {givenBy},
                   ""ReceivedBy""   = {receivedBy},
                   ""Remarks""      = {remarks},
                   ""ModifiedBy""   = {userId},
                   ""ModifiedDate"" = now()
            WHERE  ""ToolAllocationId"" = {a.ToolAllocationId}");

        await ApplyAllocationLinesAsync(a.ToolAllocationId, a.AllocationNo, from, to, picks,
            lines.Select(l => l.ServiceToolId).ToHashSet(), userId);

        await transaction.CommitAsync();

        return await AllocationAnswerAsync(a.ToolAllocationId);
    }
}
