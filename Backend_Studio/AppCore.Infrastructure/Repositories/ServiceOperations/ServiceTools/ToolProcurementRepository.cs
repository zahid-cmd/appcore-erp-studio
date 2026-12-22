//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.VoucherManagement;

using AppCore.Application.FixedAssetsManagement;

using AppCore.Application.Platform.Accounting;

using AppCore.Application.ServiceOperations.ServiceTools;

using AppCore.Domain.Platform.Accounting;

using AppCore.Domain.Entities.ServiceOperations;

using AppCore.Domain.Entities.Settings.ClientSettings;

using AppCore.Infrastructure.Persistence;

using AppCore.Infrastructure.Platform.Accounting;

using AppCore.Infrastructure.Repositories.FixedAssetsManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations.ServiceTools;


//===============================================================
// Tool Purchases & Disposals repository (Service Operations >
// Service Tools; owner 2026-12-14). Hand-written, NO Code Sync.
// Tables : ServiceTools_Procurement.sql (no entity, plain SQL).
//
// PURCHASE (PITP-<branch>-<year>-<month>-00001 ; TPU- before
// 2026-12-17) : Draft -> Posted -> (Unpost) -> Draft
//   Post :
//     1. capitalised lines (an asset group; Fixed Assets in use) :
//        an Asset Acquisition is saved and posted BY FIXED ASSETS
//        (its rules, its voucher, its asset cards)
//     2. expensed lines : one Journal Voucher
//          Dr Service Tools - Tools Expense / Cr the payable ledger
//        and the tools go into the register (a capitalised tool is
//        linked to its asset card). A failure here undoes step 1.
//   Unpost : refused once a tool bought was moved, counted, changed
//     or disposed ; Fixed Assets unposts its acquisition (refused
//     once depreciated), the voucher is cancelled, the tools go.
//
// DISPOSAL (TDS-000001) : Sale / Scrap / Write Off / Lost
//   a tool linked to an asset : the Asset Disposal BY FIXED ASSETS
//   any other tool : a price is booked
//          Dr the receivable ledger / Cr Service Tools - Sale Of Tools
//   Reverse : Fixed Assets deletes its disposal, or the voucher is
//     cancelled ; the tool comes back as it was.
//
// Fixed Assets is "in use" when its module is active and its tables
// exist ; without it every line is an expense.
//===============================================================

public class ToolProcurementRepository
    : IToolProcurementRepository
{
    private readonly AppDbContext _context;

    private readonly IJournalVoucherRepository _journalVouchers;

    private readonly IVoucherLedgerRepository _ledgers;

    private readonly IFaSetupRepository _faSetup;

    private readonly IFaAssetsRepository _faAssets;

    private readonly IFaMovementsRepository _faMovements;

    // PITP-<branch>-<year>-<month>-00001, as the purchase invoices
    private readonly IVoucherNumberService _numbers;

    private const string Draft = "Draft";

    private const string Posted = "Posted";

    private const string GeneralLedger = "General Ledger";

    private static readonly string[] DisposalKinds =
        { "Sale", "Scrap", "Write Off", "Lost" };

    // Fixed Assets statuses still owned
    private static readonly string[] AssetLive =
        { "In Use", "Idle", "Under Repair" };

    public ToolProcurementRepository
    (
        AppDbContext context,
        IJournalVoucherRepository journalVouchers,
        IVoucherLedgerRepository ledgers,
        IFaSetupRepository faSetup,
        IFaAssetsRepository faAssets,
        IFaMovementsRepository faMovements,
        IVoucherNumberService numbers
    )
    {
        _numbers = numbers;

        _context = context;
        _journalVouchers = journalVouchers;
        _ledgers = ledgers;
        _faSetup = faSetup;
        _faAssets = faAssets;
        _faMovements = faMovements;
    }


    //===========================================================
    // Rows (plain SQL)
    //===========================================================

    private sealed class IdRow
    {
        public long Value { get; set; }
    }

    private sealed class TextRow
    {
        public string Value { get; set; } = string.Empty;
    }

    private sealed class PurchaseRow
    {
        public long ToolPurchaseId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string PurchaseNo { get; set; } = string.Empty;

        public DateOnly PurchaseDate { get; set; }

        public long BranchId { get; set; }

        public long SupplierId { get; set; }

        public string SupplierName { get; set; } = string.Empty;

        public string BillNo { get; set; } = string.Empty;

        public string CreditLedgerCode { get; set; } = string.Empty;

        public string CreditLedgerType { get; set; } = string.Empty;

        public string Status { get; set; } = string.Empty;

        public decimal ExpenseAmount { get; set; }

        public decimal CapitalAmount { get; set; }

        public decimal TotalAmount { get; set; }

        public long? JournalVoucherId { get; set; }

        public string JournalVoucherNo { get; set; } = string.Empty;

        public Guid? FaAcquisitionPublicId { get; set; }

        public string FaAcquisitionCode { get; set; } = string.Empty;

        public string Remarks { get; set; } = string.Empty;
    }

    private sealed class PurchaseLineRow
    {
        public long ToolPurchaseLineId { get; set; }

        public long ToolPurchaseId { get; set; }

        public int LineNo { get; set; }

        public long ToolTypeId { get; set; }

        public string Name { get; set; } = string.Empty;

        public string Category { get; set; } = string.Empty;

        public string TrackMode { get; set; } = string.Empty;

        public string SerialNo { get; set; } = string.Empty;

        public int Quantity { get; set; }

        public decimal UnitCost { get; set; }

        public decimal Amount { get; set; }

        public long ToolHolderId { get; set; }

        public long FaCategoryId { get; set; }

        public long FaLocationId { get; set; }

        public long[] ServiceToolIds { get; set; } = Array.Empty<long>();
    }

    private sealed class DisposalRow
    {
        public long ToolDisposalId { get; set; }

        public string PublicId { get; set; } = string.Empty;

        public string DisposalNo { get; set; } = string.Empty;

        public DateOnly DisposalDate { get; set; }

        public long BranchId { get; set; }

        public long ServiceToolId { get; set; }

        public string Kind { get; set; } = string.Empty;

        public int Quantity { get; set; }

        public string BuyerName { get; set; } = string.Empty;

        public decimal SalePrice { get; set; }

        public Guid? FaDisposalPublicId { get; set; }

        public string FaDisposalCode { get; set; } = string.Empty;

        public long? JournalVoucherId { get; set; }

        public string JournalVoucherNo { get; set; } = string.Empty;

        public string PrevStatus { get; set; } = string.Empty;

        public int PrevQuantity { get; set; }

        public string Remarks { get; set; } = string.Empty;
    }

    private sealed class ToolRow
    {
        public long ServiceToolId { get; set; }

        public string ToolNo { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        public string TrackMode { get; set; } = string.Empty;

        public string SerialNo { get; set; } = string.Empty;

        public int Quantity { get; set; }

        public long BranchId { get; set; }

        public long ToolHolderId { get; set; }

        public string Status { get; set; } = string.Empty;

        public decimal UnitCost { get; set; }

        public long FaAssetId { get; set; }

        public bool IsDeleted { get; set; }
    }

    private sealed class HolderRow
    {
        public long ToolHolderId { get; set; }

        public string Name { get; set; } = string.Empty;

        public string HolderType { get; set; } = string.Empty;

        public long BranchId { get; set; }

        public long WorkshopBayId { get; set; }

        public long WorkshopTechnicianId { get; set; }

        public long CustodianEmployeeId { get; set; }

        public bool IsActive { get; set; }
    }

    private sealed class AssetRow
    {
        public long FaAssetId { get; set; }

        public string AssetNo { get; set; } = string.Empty;

        public string Status { get; set; } = string.Empty;

        public decimal BookValue { get; set; }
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

    private static decimal Money(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string MoneyText(decimal value) =>
        value.ToString("#,0.00", System.Globalization.CultureInfo.InvariantCulture);

    private static string DayText(DateOnly date) =>
        date.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);

    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.Today);

    private static string Short(string? voucherNo)
    {
        string text = voucherNo ?? string.Empty;

        return text.Length > 30 ? text[..30] : text;
    }

    private static JournalVoucherLineDto Line(string side, int group, string ledgerType, string ledgerCode, decimal amount, string note) =>
        new()
        {
            Side = side,
            GroupNo = group,
            LedgerType = ledgerType,
            LedgerCode = ledgerCode,
            Amount = amount,
            ShortNotes = note.Length > 200 ? note[..200] : note
        };

    // the number a new purchase will take (nothing is reserved)
    public async Task<string> PeekPurchaseNoAsync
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
            return (await _numbers.PeekAsync(VoucherTypes.PurchaseServiceTools, branchId, date)).VoucherNo;
        }
        catch (InvalidOperationException)
        {
            // no open financial year / branch code : shown empty
            return string.Empty;
        }
    }

    // PREFIX-000001 : the next number of a table's code column
    private async Task<string> NextNumberAsync
    (
        string table,
        string column,
        string prefix
    )
    {
        string sql =
            $@"SELECT COALESCE(MAX(substring(x.""{column}"" from '[0-9]+$')::bigint), 0) + 1 AS ""Value""
               FROM   public.""{table}"" x
               WHERE  x.""{column}"" ~ @pattern";

        List<IdRow> rows =
            await _context.Database
                .SqlQueryRaw<IdRow>(sql, new Npgsql.NpgsqlParameter("pattern", $"^{prefix}-[0-9]+$"))
                .ToListAsync();

        return $"{prefix}-{(rows.Count > 0 ? rows[0].Value : 1):000000}";
    }

    // Fixed Assets in use : the module is active and its tables are
    // there
    private async Task<bool> FixedAssetsInUseAsync()
    {
        List<IdRow> rows =
            await _context.Database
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

    private Task<List<HolderRow>> ReadHoldersAsync() =>
        _context.Database
            .SqlQuery<HolderRow>($@"
                SELECT h.""ToolHolderId"", h.""Name"", h.""HolderType"", h.""BranchId"", h.""WorkshopBayId"",
                       h.""WorkshopTechnicianId"", h.""CustodianEmployeeId"", h.""IsActive""
                FROM   public.""ToolHolders"" h
                WHERE  h.""IsDeleted"" = false")
            .ToListAsync();

    private Task<List<ToolRow>> ReadToolsAsync() =>
        _context.Database
            .SqlQuery<ToolRow>($@"
                SELECT t.""ServiceToolId"", t.""ToolNo"", t.""Name"", t.""TrackMode"", t.""SerialNo"", t.""Quantity"",
                       t.""BranchId"", t.""ToolHolderId"", t.""Status"", t.""UnitCost"", t.""FaAssetId"", t.""IsDeleted""
                FROM   public.""ServiceTools"" t")
            .ToListAsync();

    private async Task<Dictionary<long, AssetRow>> ReadAssetsAsync()
    {
        if (!await FixedAssetsInUseAsync())
        {
            return new();
        }

        return (await _context.Database
                .SqlQuery<AssetRow>($@"
                    SELECT a.""FaAssetId"", a.""AssetNo"", a.""Status"",
                           (a.""Cost"" + a.""ImprovementCost"" - a.""AccumulatedDepreciation"")::numeric(18,2) AS ""BookValue""
                    FROM   public.""FaAssets"" a
                    WHERE  a.""IsDeleted"" = false")
                .ToListAsync())
            .ToDictionary(x => x.FaAssetId);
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

        public string PartNumber { get; set; } = string.Empty;

        public string Unit { get; set; } = string.Empty;

        public string ImagePath { get; set; } = string.Empty;

        public bool IsActive { get; set; }
    }

    // the catalogue (Tools Setup) : with Fixed Assets in use, a type
    // is ready when its category's asset group is active with its
    // depreciation declared
    private async Task<Dictionary<long, ToolTypeOptionDto>> ReadTypeOptionsAsync
    (
        bool fa
    )
    {
        List<TypeOptionRow> rows =
            await _context.Database
                .SqlQuery<TypeOptionRow>($@"
                    SELECT t.""ToolTypeId"", t.""Code"", t.""Name"", t.""TrackMode"", t.""ToolCategoryId"",
                           c.""Name"" AS ""CategoryName"", c.""FaCategoryId"", t.""UsualCost"",
                           t.""PartNumber"", t.""Unit"", t.""ImagePath"",
                           (t.""IsActive"" AND c.""IsActive"") AS ""IsActive""
                    FROM   public.""ToolTypes"" t
                    JOIN   public.""ToolCategories"" c ON c.""ToolCategoryId"" = t.""ToolCategoryId""
                    WHERE  t.""IsDeleted"" = false AND c.""IsDeleted"" = false")
                .ToListAsync();

        Dictionary<long, FaCategoryDto> groups =
            fa ? (await _faSetup.GetLookupsAsync()).Categories.ToDictionary(c => c.FaCategoryId) : new();

        return rows
            .Where(r => r.IsActive)
            .ToDictionary
            (
                r => r.ToolTypeId,
                r =>
                {
                    groups.TryGetValue(r.FaCategoryId, out FaCategoryDto? g);

                    return new ToolTypeOptionDto
                    {
                        ToolTypeId = r.ToolTypeId,
                        Code = r.Code,
                        Name = r.Name,
                        TrackMode = r.TrackMode,
                        ToolCategoryId = r.ToolCategoryId,
                        CategoryName = r.CategoryName,
                        FaCategoryId = r.FaCategoryId,
                        Ready = !fa || (g is not null && g.IsActive && g.IsDeclared),
                        LifeMonths = g?.LifeMonths ?? 0,
                        RuleText = g?.RuleText ?? string.Empty,
                        UsualCost = r.UsualCost,
                        PartNumber = r.PartNumber,
                        Unit = r.Unit,
                        ImagePath = r.ImagePath
                    };
                }
            );
    }

    // the employee who answers for a holder's tools (Fixed Assets'
    // custodian of a capitalised tool)
    private async Task<long> ResponsibleEmployeeAsync
    (
        HolderRow holder,
        List<HolderRow> holders
    )
    {
        long technician =
            holder.HolderType switch
            {
                ToolHolderTypes.Bay => holder.WorkshopTechnicianId,
                ToolHolderTypes.Technician => holder.WorkshopTechnicianId,
                ToolHolderTypes.Box when holder.WorkshopBayId > 0 =>
                    holders.Where(h => h.HolderType == ToolHolderTypes.Bay && h.WorkshopBayId == holder.WorkshopBayId)
                           .Select(h => h.WorkshopTechnicianId)
                           .FirstOrDefault(),
                _ => 0
            };

        if (technician > 0)
        {
            return await _context.Set<WorkshopTechnicians>().AsNoTracking()
                .Where(x => x.WorkshopTechnicianId == technician)
                .Select(x => x.EmployeeId)
                .FirstOrDefaultAsync();
        }

        return holder.CustodianEmployeeId;
    }


    //===========================================================
    // Setup
    //===========================================================

    public async Task<ToolProcurementSetupDto> GetSetupAsync
    (
        long userId
    )
    {
        var centres =
            await Ws.BranchesAsync(_context);

        Dictionary<long, string> branches =
            await Ws.BranchNamesAsync(_context);

        List<HolderRow> holders =
            await ReadHoldersAsync();

        bool fa =
            await FixedAssetsInUseAsync();

        ToolProcurementSetupDto setup =
            new()
            {
                Centres = centres
                    .Select(c => new ToolLookupDto { Id = c.Id, Code = c.Code, Name = c.Name, BranchId = c.Id })
                    .ToList(),
                Holders = holders
                    .Where(h => h.IsActive)
                    .OrderBy(h => h.HolderType == ToolHolderTypes.Room ? 0 : h.HolderType == ToolHolderTypes.Bay || h.HolderType == ToolHolderTypes.Box ? 1 : 2)
                    .ThenBy(h => h.Name)
                    .Select(h => new ToolHolderDto
                    {
                        ToolHolderId = h.ToolHolderId,
                        Name = h.Name,
                        HolderType = h.HolderType,
                        HolderTypeText = h.HolderType == ToolHolderTypes.Box && h.WorkshopBayId == 0 ? "Extra Toolbox" : ToolHolderTypes.Text(h.HolderType),
                        BranchId = h.BranchId,
                        BranchName = branches.TryGetValue(h.BranchId, out string? b) ? b : string.Empty,
                        IsActive = h.IsActive
                    })
                    .ToList(),
                FixedAssetsInUse = fa
            };

        // the suppliers (their payable ledger)
        setup.Payees =
            (await _context.Set<SupplierProfiles>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.PayableLedgerCode != null && x.PayableLedgerCode != "")
                .OrderBy(x => x.SupplierName)
                .Select(x => new { x.SupplierId, x.SupplierName, x.PayableLedgerCode, x.SupplyType })
                .ToListAsync())
            .Select(x => new ToolPayeeDto
            {
                LedgerCode = x.PayableLedgerCode.Trim(),
                Name = x.SupplierName,
                Kind = "Supplier",
                SupplierId = x.SupplierId,
                SupplyType = x.SupplyType ?? string.Empty
            })
            .ToList();

        if (fa)
        {
            FaLookupsDto lookups =
                await _faSetup.GetLookupsAsync();

            setup.AssetLocations =
                lookups.Locations
                    .Select(l => new ToolLookupDto { Id = l.Id, Code = l.Code, Name = l.Name, BranchId = l.BranchId })
                    .ToList();

            // the capital assets payable ledgers too (owner 2026-12-18)
            HashSet<string> taken =
                setup.Payees.Select(p => p.LedgerCode).ToHashSet(StringComparer.OrdinalIgnoreCase);

            setup.Payees.AddRange
            (
                lookups.PayableLedgers
                    .Where(l => !taken.Contains(l.LedgerCode))
                    .Select(l => new ToolPayeeDto
                    {
                        LedgerCode = l.LedgerCode,
                        Name = l.LedgerName,
                        Kind = "Capital Assets Payable"
                    })
            );
        }

        // the shelf : each tool's last price from each payee (posted)
        setup.LastPrices =
            await _context.Database
                .SqlQuery<ToolLastPriceDto>($@"
                    SELECT DISTINCT ON (l.""ToolTypeId"", p.""CreditLedgerCode"")
                           l.""ToolTypeId"", p.""CreditLedgerCode"" AS ""LedgerCode"", l.""UnitCost"", p.""PurchaseNo""
                    FROM   public.""ToolPurchaseLines"" l
                    JOIN   public.""ToolPurchases"" p ON p.""ToolPurchaseId"" = l.""ToolPurchaseId""
                    WHERE  p.""Status"" = 'Posted' AND p.""IsDeleted"" = false AND l.""ToolTypeId"" > 0
                    ORDER  BY l.""ToolTypeId"", p.""CreditLedgerCode"", p.""PurchaseDate"" DESC, p.""ToolPurchaseId"" DESC")
                .ToListAsync();

        // the catalogue (Tools Setup)
        setup.ToolTypes =
            (await ReadTypeOptionsAsync(fa))
                .Values
                .OrderBy(t => t.CategoryName)
                .ThenBy(t => t.Name)
                .ToList();

        Dictionary<long, AssetRow> assets =
            await ReadAssetsAsync();

        Dictionary<long, string> holderNames =
            holders.ToDictionary(h => h.ToolHolderId, h => h.Name);

        setup.Tools =
            (await ReadToolsAsync())
                .Where(t => !t.IsDeleted && t.Status != "Retired" && t.Quantity > 0)
                .OrderBy(t => t.ToolNo)
                .Select(t =>
                {
                    assets.TryGetValue(t.FaAssetId, out AssetRow? a);

                    return new ToolDisposableDto
                    {
                        ServiceToolId = t.ServiceToolId,
                        ToolNo = t.ToolNo,
                        Name = t.Name,
                        TrackMode = t.TrackMode,
                        SerialNo = t.SerialNo,
                        Quantity = t.Quantity,
                        BranchId = t.BranchId,
                        HolderName = holderNames.TryGetValue(t.ToolHolderId, out string? h) ? h : string.Empty,
                        Status = t.Status,
                        UnitCost = t.UnitCost,
                        FaAssetId = a is not null && AssetLive.Contains(a.Status) ? t.FaAssetId : 0,
                        AssetNo = a?.AssetNo ?? string.Empty,
                        BookValue = a?.BookValue ?? 0
                    };
                })
                .ToList();

        setup.Categories =
            (await _context.Database
                .SqlQuery<TextRow>($@"
                    SELECT DISTINCT t.""Category"" AS ""Value""
                    FROM   public.""ServiceTools"" t
                    WHERE  t.""IsDeleted"" = false AND t.""Category"" <> ''")
                .ToListAsync())
            .Select(x => x.Value)
            .Concat(new[] { "Hand Tool", "Special Tool", "Power Tool", "Diagnostic", "Measuring", "Lift / Stand" })
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(x => x)
            .ToList();

        return setup;
    }


    //===========================================================
    // Purchases : read
    //===========================================================

    private Task<List<PurchaseRow>> ReadPurchasesAsync() =>
        _context.Database
            .SqlQuery<PurchaseRow>($@"
                SELECT p.""ToolPurchaseId"", p.""PublicId""::text AS ""PublicId"", p.""PurchaseNo"", p.""PurchaseDate"",
                       p.""BranchId"", p.""SupplierId"", p.""SupplierName"", p.""BillNo"", p.""CreditLedgerCode"",
                       p.""CreditLedgerType"", p.""Status"", p.""ExpenseAmount"", p.""CapitalAmount"", p.""TotalAmount"",
                       p.""JournalVoucherId"", p.""JournalVoucherNo"", p.""FaAcquisitionPublicId"", p.""FaAcquisitionCode"",
                       p.""Remarks""
                FROM   public.""ToolPurchases"" p
                WHERE  p.""IsDeleted"" = false")
            .ToListAsync();

    private Task<List<PurchaseLineRow>> ReadLinesAsync(long purchaseId) =>
        _context.Database
            .SqlQuery<PurchaseLineRow>($@"
                SELECT l.""ToolPurchaseLineId"", l.""ToolPurchaseId"", l.""LineNo"", l.""ToolTypeId"", l.""Name"", l.""Category"", l.""TrackMode"",
                       l.""SerialNo"", l.""Quantity"", l.""UnitCost"", l.""Amount"", l.""ToolHolderId"", l.""FaCategoryId"",
                       l.""FaLocationId"", l.""ServiceToolIds""
                FROM   public.""ToolPurchaseLines"" l
                WHERE  l.""ToolPurchaseId"" = {purchaseId}
                ORDER  BY l.""LineNo"", l.""ToolPurchaseLineId""")
            .ToListAsync();

    private async Task<Dictionary<long, int>> ItemCountsAsync()
    {
        var rows =
            await _context.Database
                .SqlQuery<PurchaseLineRow>($@"
                    SELECT 0::bigint AS ""ToolPurchaseLineId"", l.""ToolPurchaseId"", 0 AS ""LineNo"", 0::bigint AS ""ToolTypeId"", '' AS ""Name"", '' AS ""Category"",
                           '' AS ""TrackMode"", '' AS ""SerialNo"", SUM(l.""Quantity"")::int AS ""Quantity"", 0::numeric AS ""UnitCost"",
                           COUNT(*)::numeric AS ""Amount"", 0::bigint AS ""ToolHolderId"", 0::bigint AS ""FaCategoryId"",
                           0::bigint AS ""FaLocationId"", '{{}}'::bigint[] AS ""ServiceToolIds""
                    FROM   public.""ToolPurchaseLines"" l
                    GROUP  BY l.""ToolPurchaseId""")
                .ToListAsync();

        return rows.ToDictionary(x => x.ToolPurchaseId, x => x.Quantity);
    }

    private static ToolPurchaseDto PurchaseDto
    (
        PurchaseRow p,
        Dictionary<long, string> branches,
        Dictionary<long, int> items
    ) =>
        new()
        {
            ToolPurchaseId = p.ToolPurchaseId,
            PublicId = p.PublicId,
            PurchaseNo = p.PurchaseNo,
            PurchaseDate = p.PurchaseDate,
            BranchId = p.BranchId,
            BranchName = branches.TryGetValue(p.BranchId, out string? b) ? b : string.Empty,
            SupplierId = p.SupplierId,
            SupplierName = p.SupplierName,
            BillNo = p.BillNo,
            CreditLedgerCode = p.CreditLedgerCode,
            Status = p.Status,
            ExpenseAmount = p.ExpenseAmount,
            CapitalAmount = p.CapitalAmount,
            TotalAmount = p.TotalAmount,
            JournalVoucherNo = p.JournalVoucherNo,
            FaAcquisitionCode = p.FaAcquisitionCode,
            Remarks = p.Remarks,
            ItemCount = items.TryGetValue(p.ToolPurchaseId, out int n) ? n : 0
        };

    public async Task<ToolPurchaseListDto> GetPurchasesAsync
    (
        string? search,
        long branchId,
        string? status,
        int page,
        int pageSize
    )
    {
        Dictionary<long, string> branches =
            await Ws.BranchNamesAsync(_context);

        Dictionary<long, int> items =
            await ItemCountsAsync();

        List<ToolPurchaseDto> all =
            (await ReadPurchasesAsync())
                .Where(p => branchId <= 0 || p.BranchId == branchId)
                .Select(p => PurchaseDto(p, branches, items))
                .ToList();

        IEnumerable<ToolPurchaseDto> rows =
            all;

        string text =
            (search ?? string.Empty).Trim();

        if (text.Length > 0)
        {
            rows =
                rows.Where
                (
                    p =>
                        p.PurchaseNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || p.SupplierName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || p.BillNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || p.BranchName.Contains(text, StringComparison.OrdinalIgnoreCase)
                );
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            rows =
                rows.Where(p => string.Equals(p.Status, status.Trim(), StringComparison.OrdinalIgnoreCase));
        }

        List<ToolPurchaseDto> ordered =
            rows.OrderByDescending(p => p.PurchaseDate).ThenByDescending(p => p.PurchaseNo).ToList();

        int size =
            pageSize <= 0 ? 10 : Math.Min(pageSize, 500);

        int number =
            page <= 0 ? 1 : page;

        return new ToolPurchaseListDto
        {
            Items = ordered.Skip((number - 1) * size).Take(size).ToList(),
            TotalRecords = ordered.Count,
            Drafts = all.Count(p => p.Status == Draft),
            Posted = all.Count(p => p.Status == Posted),
            PostedAmount = all.Where(p => p.Status == Posted).Sum(p => p.TotalAmount)
        };
    }

    private async Task<PurchaseRow> ReadPurchaseAsync
    (
        Guid publicId
    )
    {
        string id =
            publicId.ToString();

        return (await ReadPurchasesAsync())
            .FirstOrDefault(p => string.Equals(p.PublicId, id, StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The tool purchase was not found (it may have been deleted).");
    }

    public async Task<ToolPurchaseDto> GetPurchaseAsync
    (
        Guid publicId
    )
    {
        PurchaseRow p =
            await ReadPurchaseAsync(publicId);

        return await PurchaseAnswerAsync(p.ToolPurchaseId);
    }

    private async Task<ToolPurchaseDto> PurchaseAnswerAsync
    (
        long purchaseId
    )
    {
        PurchaseRow p =
            (await ReadPurchasesAsync()).FirstOrDefault(x => x.ToolPurchaseId == purchaseId)
            ?? throw new KeyNotFoundException("The tool purchase was not found.");

        Dictionary<long, string> branches =
            await Ws.BranchNamesAsync(_context);

        List<PurchaseLineRow> lines =
            await ReadLinesAsync(purchaseId);

        Dictionary<long, string> holderNames =
            (await _context.Database
                .SqlQuery<HolderRow>($@"
                    SELECT h.""ToolHolderId"", h.""Name"", h.""HolderType"", h.""BranchId"", h.""WorkshopBayId"",
                           h.""WorkshopTechnicianId"", h.""CustodianEmployeeId"", h.""IsActive""
                    FROM   public.""ToolHolders"" h")
                .ToListAsync())
            .ToDictionary(h => h.ToolHolderId, h => h.Name);

        Dictionary<long, string> toolNos =
            (await ReadToolsAsync()).ToDictionary(t => t.ServiceToolId, t => t.ToolNo);

        Dictionary<long, string> typeCodes =
            (await ReadTypeOptionsAsync(false)).ToDictionary(x => x.Key, x => x.Value.Code);

        Dictionary<long, string> groups =
            new();

        if (lines.Any(l => l.FaCategoryId > 0) && await FixedAssetsInUseAsync())
        {
            groups =
                (await _faSetup.GetLookupsAsync()).Categories
                    .ToDictionary(c => c.FaCategoryId, c => c.Name);
        }

        ToolPurchaseDto dto =
            PurchaseDto(p, branches, new Dictionary<long, int> { [p.ToolPurchaseId] = lines.Sum(l => l.Quantity) });

        dto.CreditLedgerName =
            p.SupplierName;

        dto.LineCount =
            lines.Count;

        dto.Lines =
            lines
                .Select(l => new ToolPurchaseLineDto
                {
                    LineNo = l.LineNo,
                    ToolTypeId = l.ToolTypeId,
                    ToolTypeCode = typeCodes.TryGetValue(l.ToolTypeId, out string? tc) ? tc : string.Empty,
                    Name = l.Name,
                    Category = l.Category,
                    TrackMode = l.TrackMode,
                    SerialNo = l.SerialNo,
                    Quantity = l.Quantity,
                    UnitCost = l.UnitCost,
                    Amount = l.Amount,
                    ToolHolderId = l.ToolHolderId,
                    HolderName = holderNames.TryGetValue(l.ToolHolderId, out string? h) ? h : string.Empty,
                    FaCategoryId = l.FaCategoryId,
                    AssetGroupName = l.FaCategoryId > 0 ? (groups.TryGetValue(l.FaCategoryId, out string? g) ? g : "Asset") : string.Empty,
                    FaLocationId = l.FaLocationId,
                    ToolNos = l.ServiceToolIds
                        .Select(id => toolNos.TryGetValue(id, out string? n) ? n : string.Empty)
                        .Where(n => n.Length > 0)
                        .ToList()
                })
                .ToList();

        return dto;
    }


    //===========================================================
    // Purchases : save (Draft)
    //===========================================================

    private sealed class CleanLine
    {
        public int LineNo { get; init; }

        public long ToolTypeId { get; init; }

        public string Name { get; init; } = string.Empty;

        public string Category { get; init; } = string.Empty;

        public string TrackMode { get; init; } = string.Empty;

        public string SerialNo { get; init; } = string.Empty;

        public int Quantity { get; init; }

        public decimal UnitCost { get; init; }

        public decimal Amount { get; init; }

        public long HolderId { get; init; }

        public long FaCategoryId { get; init; }

        public long FaLocationId { get; init; }
    }

    public async Task<ToolPurchaseDto> SavePurchaseAsync
    (
        Guid? publicId,
        ToolPurchaseSaveDto input,
        long userId
    )
    {
        PurchaseRow? old =
            publicId is null ? null : await ReadPurchaseAsync(publicId.Value);

        if (old is not null && old.Status != Draft)
        {
            throw new InvalidOperationException($"{old.PurchaseNo} is {old.Status} : only a Draft is changed. Unpost it first.");
        }

        DateOnly date =
            input.PurchaseDate == default ? Today() : input.PurchaseDate;

        if (date > Today())
        {
            throw new InvalidOperationException("The purchase date cannot be in the future.");
        }

        var centres =
            await Ws.BranchesAsync(_context);

        if (!centres.Any(c => c.Id == input.BranchId))
        {
            throw new InvalidOperationException("Choose the service centre.");
        }

        // what is bought is payable to a supplier / payable ledger,
        // never cash or bank (the money goes on a Payment Voucher)
        var credit =
            await FaAssetsRepository.PartyLedgerAsync(_context, _ledgers, input.PayeeLedgerCode, "SVT-TOOLS-PAYABLE", "Supplier");

        var supplier =
            await _context.Set<SupplierProfiles>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.PayableLedgerCode == credit.Code)
                .Select(x => new { x.SupplierId, x.SupplierName })
                .FirstOrDefaultAsync();

        List<HolderRow> holders =
            await ReadHoldersAsync();

        bool fa =
            await FixedAssetsInUseAsync();

        Dictionary<long, ToolTypeOptionDto> types =
            await ReadTypeOptionsAsync(fa);

        Dictionary<long, long> locations =
            fa
                ? (await _faSetup.GetLookupsAsync()).Locations.ToDictionary(l => l.Id, l => l.BranchId)
                : new();

        List<CleanLine> lines =
            new();

        int no = 0;

        foreach (ToolPurchaseLineSaveDto row in input.Lines ?? new())
        {
            no++;

            string label =
                $"Line {no}";

            // the catalogue's tool type : name, category, single /
            // counted, its asset group
            if (!types.TryGetValue(row.ToolTypeId, out ToolTypeOptionDto? type))
            {
                throw new InvalidOperationException($"{label} : choose the tool type (Tools Setup).");
            }

            if (fa && !type.Ready)
            {
                throw new InvalidOperationException($"{label} : {type.CategoryName} has no asset group with its months yet : open it on Tools Setup and save it.");
            }

            string mode =
                type.TrackMode == ToolTrackModes.Count ? ToolTrackModes.Count : ToolTrackModes.Single;

            if (row.Quantity < 1 || (mode == ToolTrackModes.Single && row.Quantity > 500))
            {
                throw new InvalidOperationException($"{label} : the quantity is 1 or more (single tools : 500 at most).");
            }

            decimal unit =
                Money(row.UnitCost);

            if (unit <= 0)
            {
                throw new InvalidOperationException($"{label} : give the unit cost.");
            }

            // the tools come into the centre's central tool store ; they are
            // allocated to bays / technicians on the Tool Register
            // (owner 2026-12-17 : no allocation on the purchase)
            HolderRow? holder =
                row.ToolHolderId > 0
                    ? holders.FirstOrDefault(h => h.ToolHolderId == row.ToolHolderId)
                    : holders
                        .Where(h => h.BranchId == input.BranchId && h.IsActive && h.HolderType == ToolHolderTypes.Room)
                        .OrderBy(h => h.ToolHolderId)
                        .FirstOrDefault();

            if (holder is null || holder.BranchId != input.BranchId || !holder.IsActive)
            {
                throw new InvalidOperationException(
                    row.ToolHolderId > 0
                        ? $"{label} : the holder is not an active holder of the service centre."
                        : "The service centre has no active Central Tool Store : open Tool Register once to make it, or set it active on Holders.");
            }

            long location =
                0;

            if (fa && row.FaLocationId > 0)
            {
                if (!locations.TryGetValue(row.FaLocationId, out long locationBranch) || locationBranch != input.BranchId)
                {
                    throw new InvalidOperationException($"{label} : the asset location is not a location of the service centre.");
                }

                location = row.FaLocationId;
            }

            lines.Add(new CleanLine
            {
                LineNo = no,
                ToolTypeId = type.ToolTypeId,
                Name = type.Name,
                Category = type.CategoryName,
                TrackMode = mode,
                SerialNo = mode == ToolTrackModes.Single && row.Quantity == 1 ? Cut(row.SerialNo, 100) : string.Empty,
                Quantity = row.Quantity,
                UnitCost = unit,
                Amount = Money(unit * row.Quantity),
                HolderId = holder.ToolHolderId,
                FaCategoryId = fa ? type.FaCategoryId : 0,
                FaLocationId = location
            });
        }

        if (lines.Count == 0)
        {
            throw new InvalidOperationException("Add at least one tool.");
        }

        decimal capital =
            lines.Where(l => l.FaCategoryId > 0).Sum(l => l.Amount);

        decimal expense =
            lines.Where(l => l.FaCategoryId == 0).Sum(l => l.Amount);

        string supplierName =
            supplier?.SupplierName ?? credit.Name;

        string bill =
            Cut(input.BillNo, 60);

        string remarks =
            Cut(input.Remarks, 500);

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        long id;

        if (old is null)
        {
            string number =
                (await _numbers.NextAsync(VoucherTypes.PurchaseServiceTools, input.BranchId, date)).VoucherNo;

            List<IdRow> ids =
                await _context.Database
                    .SqlQuery<IdRow>($@"
                        INSERT INTO public.""ToolPurchases""
                            (""PurchaseNo"", ""PurchaseDate"", ""BranchId"", ""SupplierId"", ""SupplierName"", ""BillNo"",
                             ""CreditLedgerCode"", ""CreditLedgerType"", ""Status"", ""ExpenseAmount"", ""CapitalAmount"",
                             ""TotalAmount"", ""Remarks"", ""CreatedBy"", ""CreatedDate"")
                        VALUES
                            ({number}, {date}, {input.BranchId}, {supplier?.SupplierId ?? 0}, {supplierName}, {bill},
                             {credit.Code}, {credit.Type}, {Draft}, {expense}, {capital},
                             {expense + capital}, {remarks}, {userId}, now())
                        RETURNING ""ToolPurchaseId"" AS ""Value""")
                    .ToListAsync();

            id = ids[0].Value;
        }
        else
        {
            id = old.ToolPurchaseId;

            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ToolPurchases""
                SET    ""PurchaseDate""     = {date},
                       ""BranchId""         = {input.BranchId},
                       ""SupplierId""       = {supplier?.SupplierId ?? 0},
                       ""SupplierName""     = {supplierName},
                       ""BillNo""           = {bill},
                       ""CreditLedgerCode"" = {credit.Code},
                       ""CreditLedgerType"" = {credit.Type},
                       ""ExpenseAmount""    = {expense},
                       ""CapitalAmount""    = {capital},
                       ""TotalAmount""      = {expense + capital},
                       ""Remarks""          = {remarks},
                       ""ModifiedBy""       = {userId},
                       ""ModifiedDate""     = now()
                WHERE  ""ToolPurchaseId"" = {id}");

            await _context.Database.ExecuteSqlAsync($@"
                DELETE FROM public.""ToolPurchaseLines"" WHERE ""ToolPurchaseId"" = {id}");
        }

        foreach (CleanLine l in lines)
        {
            await _context.Database.ExecuteSqlAsync($@"
                INSERT INTO public.""ToolPurchaseLines""
                    (""ToolPurchaseId"", ""LineNo"", ""ToolTypeId"", ""Name"", ""Category"", ""TrackMode"", ""SerialNo"", ""Quantity"",
                     ""UnitCost"", ""Amount"", ""ToolHolderId"", ""FaCategoryId"", ""FaLocationId"")
                VALUES
                    ({id}, {l.LineNo}, {l.ToolTypeId}, {l.Name}, {l.Category}, {l.TrackMode}, {l.SerialNo}, {l.Quantity},
                     {l.UnitCost}, {l.Amount}, {l.HolderId}, {l.FaCategoryId}, {l.FaLocationId})");
        }

        await transaction.CommitAsync();

        return await PurchaseAnswerAsync(id);
    }

    public async Task DeletePurchaseAsync
    (
        Guid publicId,
        long userId
    )
    {
        PurchaseRow p =
            await ReadPurchaseAsync(publicId);

        if (p.Status != Draft)
        {
            throw new InvalidOperationException($"{p.PurchaseNo} is {p.Status} : unpost it first.");
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolPurchases""
            SET    ""IsDeleted""   = true,
                   ""DeletedBy""   = {userId},
                   ""DeletedDate"" = now()
            WHERE  ""ToolPurchaseId"" = {p.ToolPurchaseId}");
    }


    //===========================================================
    // Purchases : post
    //===========================================================

    public async Task<ToolPurchaseDto> PostPurchaseAsync
    (
        Guid publicId,
        long userId
    )
    {
        PurchaseRow p =
            await ReadPurchaseAsync(publicId);

        if (p.Status != Draft)
        {
            throw new InvalidOperationException($"{p.PurchaseNo} is {p.Status} already.");
        }

        List<PurchaseLineRow> lines =
            await ReadLinesAsync(p.ToolPurchaseId);

        if (lines.Count == 0)
        {
            throw new InvalidOperationException($"{p.PurchaseNo} has no tool.");
        }

        // the mode, now : with Fixed Assets every line is an asset of
        // its tool category's asset group ; without, one voucher
        bool fa =
            await FixedAssetsInUseAsync();

        Dictionary<long, ToolTypeOptionDto> types =
            await ReadTypeOptionsAsync(fa);

        foreach (PurchaseLineRow l in lines)
        {
            if (!fa)
            {
                l.FaCategoryId = 0;

                continue;
            }

            if (!types.TryGetValue(l.ToolTypeId, out ToolTypeOptionDto? type) || !type.Ready)
            {
                throw new InvalidOperationException($"Line {l.LineNo} ({l.Name}) : its tool category has no asset group with its months : open the category on Tools Setup and save it, then post.");
            }

            l.FaCategoryId = type.FaCategoryId;
        }

        List<PurchaseLineRow> capitalLines =
            lines.Where(l => l.FaCategoryId > 0).ToList();

        decimal expense =
            lines.Where(l => l.FaCategoryId == 0).Sum(l => l.Amount);

        // the minimum mode's ledger, checked before anything is posted
        string expenseLedger =
            expense > 0 ? PostingLedgerCodes.Get(_context, "SVT-TOOLS-EXPENSE") : string.Empty;

        List<HolderRow> holders =
            await ReadHoldersAsync();

        // 1. the capitalised lines : Fixed Assets buys them itself
        FaAcquisitionDto? acquisition =
            null;

        if (capitalLines.Count > 0)
        {
            List<FaAcquisitionLineDto> faLines =
                new();

            foreach (PurchaseLineRow l in capitalLines)
            {
                HolderRow? holder =
                    holders.FirstOrDefault(h => h.ToolHolderId == l.ToolHolderId);

                faLines.Add(new FaAcquisitionLineDto
                {
                    FaCategoryId = l.FaCategoryId,
                    Name = l.Name,
                    SerialNo = l.SerialNo,
                    Quantity = l.Quantity,
                    UnitCost = l.UnitCost,
                    CardMode = l.TrackMode == ToolTrackModes.Count ? "Group" : "Each",
                    FaLocationId = l.FaLocationId,
                    CustodianEmployeeId = holder is null ? 0 : await ResponsibleEmployeeAsync(holder, holders),
                    UseDate = DayText(p.PurchaseDate)
                });
            }

            acquisition =
                await _faAssets.SaveAcquisitionAsync(
                    null,
                    new FaAcquisitionDto
                    {
                        AcquisitionDate = DayText(p.PurchaseDate),
                        BranchId = p.BranchId,
                        SupplierName = p.SupplierName,
                        RefNo = p.BillNo.Length > 0 ? $"{p.PurchaseNo} / {p.BillNo}" : p.PurchaseNo,
                        CreditLedgerCode = p.CreditLedgerCode,
                        Remarks = $"Workshop tools bought on Service Tools > Tool Purchases ({p.PurchaseNo}).",
                        Lines = faLines
                    },
                    userId);

            try
            {
                await _faAssets.PostAcquisitionAsync(acquisition.PublicId, userId);
            }
            catch
            {
                // the draft Fixed Assets saved is not left behind
                await _faAssets.DeleteAcquisitionAsync(acquisition.PublicId, userId);

                throw;
            }
        }

        // 2. the expense voucher and the tools
        try
        {
            await PostToolsAsync(p, lines, expense, expenseLedger, acquisition, userId);
        }
        catch
        {
            if (acquisition is not null)
            {
                // undo what Fixed Assets posted for this purchase
                await _faAssets.UnpostAcquisitionAsync(acquisition.PublicId, new FaReasonDto { Reason = $"{p.PurchaseNo} could not be posted." }, userId);

                await _faAssets.DeleteAcquisitionAsync(acquisition.PublicId, userId);
            }

            throw;
        }

        return await PurchaseAnswerAsync(p.ToolPurchaseId);
    }

    private async Task PostToolsAsync
    (
        PurchaseRow p,
        List<PurchaseLineRow> lines,
        decimal expense,
        string expenseLedger,
        FaAcquisitionDto? acquisition,
        long userId
    )
    {
        // the asset cards Fixed Assets made, in the order of its lines
        Queue<long> cards =
            new();

        if (acquisition is not null)
        {
            Guid acquisitionId =
                acquisition.PublicId;

            foreach (IdRow row in await _context.Database
                .SqlQuery<IdRow>($@"
                    SELECT a.""FaAssetId"" AS ""Value""
                    FROM   public.""FaAssets"" a
                    JOIN   public.""FaAcquisitions"" q ON q.""FaAcquisitionId"" = a.""FaAcquisitionId""
                    WHERE  q.""PublicId"" = {acquisitionId}
                    AND    a.""IsDeleted"" = false
                    ORDER  BY a.""FaAssetId""")
                .ToListAsync())
            {
                cards.Enqueue(row.Value);
            }
        }

        // the payee's ledger type now (a draft saved before 2026-12-18
        // may say General for a supplier's ledger)
        string creditType =
            (await FaAssetsRepository.PartyLedgerAsync(_context, _ledgers, p.CreditLedgerCode, "SVT-TOOLS-PAYABLE", "Supplier")).Type;

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        long? voucherId =
            null;

        string voucherNo =
            string.Empty;

        if (expense > 0)
        {
            string note =
                $"Workshop tools bought {p.PurchaseNo}{(p.BillNo.Length > 0 ? " / " + p.BillNo : string.Empty)}";

            JournalVoucherSavedDto voucher =
                await _journalVouchers.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = DayText(p.PurchaseDate),
                        BranchId = p.BranchId,
                        Narration = $"Workshop tools bought{(p.SupplierName.Length > 0 ? " from " + p.SupplierName : string.Empty)} : Tk {MoneyText(expense)} | {p.PurchaseNo}",
                        Lines = new List<JournalVoucherLineDto>
                        {
                            Line("Debit", 1, GeneralLedger, expenseLedger, expense, note),
                            Line("Credit", 1, creditType, p.CreditLedgerCode, expense, note)
                        }
                    },
                    p.PurchaseNo,
                    userId);

            voucherId = voucher.JournalVoucherId;

            voucherNo = Short(voucher.VoucherNo);
        }

        string bought =
            $"Bought {p.PurchaseNo}{(p.BillNo.Length > 0 ? " (bill " + p.BillNo + ")" : string.Empty)}{(p.SupplierName.Length > 0 ? " from " + p.SupplierName : string.Empty)}";

        foreach (PurchaseLineRow l in lines)
        {
            List<long> made =
                new();

            // single tools : one each ; a counted item : one
            int count =
                l.TrackMode == ToolTrackModes.Count ? 1 : l.Quantity;

            for (int i = 0; i < count; i++)
            {
                long asset =
                    l.FaCategoryId > 0 && cards.Count > 0 ? cards.Dequeue() : 0;

                int quantity =
                    l.TrackMode == ToolTrackModes.Count ? l.Quantity : 1;

                string toolNo =
                    await NextNumberAsync("ServiceTools", "ToolNo", "TL");

                List<IdRow> ids =
                    await _context.Database
                        .SqlQuery<IdRow>($@"
                            INSERT INTO public.""ServiceTools""
                                (""ToolNo"", ""Name"", ""Category"", ""TrackMode"", ""SerialNo"", ""Quantity"", ""BranchId"",
                                 ""ToolHolderId"", ""Condition"", ""Status"", ""FaAssetId"", ""UnitCost"", ""PurchaseDate"",
                                 ""ToolPurchaseId"", ""ToolTypeId"", ""CreatedBy"", ""CreatedDate"")
                            VALUES
                                ({toolNo}, {l.Name}, {l.Category}, {l.TrackMode}, {l.SerialNo}, {quantity}, {p.BranchId},
                                 {l.ToolHolderId}, {"Good"}, {"In Use"}, {asset}, {l.UnitCost}, {p.PurchaseDate},
                                 {p.ToolPurchaseId}, {l.ToolTypeId}, {userId}, now())
                            RETURNING ""ServiceToolId"" AS ""Value""")
                        .ToListAsync();

                long toolId =
                    ids[0].Value;

                made.Add(toolId);

                string note =
                    l.FaCategoryId > 0 ? $"{bought}; capitalised ({acquisition?.Code})" : bought;

                await _context.Database.ExecuteSqlAsync($@"
                    INSERT INTO public.""ServiceToolHistory""
                        (""ServiceToolId"", ""Action"", ""Note"", ""OldHolderId"", ""NewHolderId"", ""OldQty"", ""NewQty"",
                         ""OldStatus"", ""NewStatus"", ""ToolCountId"", ""ChangedBy"", ""ChangedDate"")
                    VALUES
                        ({toolId}, {"Created"}, {Cut(note, 500)}, 0, {l.ToolHolderId}, 0, {quantity},
                         '', {"In Use"}, 0, {userId}, now())");
            }

            long[] madeIds =
                made.ToArray();

            await _context.Database.ExecuteSqlAsync($@"
                UPDATE public.""ToolPurchaseLines""
                SET    ""ServiceToolIds"" = {madeIds}
                WHERE  ""ToolPurchaseLineId"" = {l.ToolPurchaseLineId}");
        }

        Guid? faId =
            acquisition?.PublicId;

        string faCode =
            acquisition?.Code ?? string.Empty;

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolPurchases""
            SET    ""Status""                = {Posted},
                   ""JournalVoucherId""      = {voucherId},
                   ""JournalVoucherNo""      = {voucherNo},
                   ""FaAcquisitionPublicId"" = {faId},
                   ""FaAcquisitionCode""     = {faCode},
                   ""PostedBy""              = {userId},
                   ""PostedDate""            = now(),
                   ""ModifiedBy""            = {userId},
                   ""ModifiedDate""          = now()
            WHERE  ""ToolPurchaseId"" = {p.ToolPurchaseId}");

        await transaction.CommitAsync();
    }


    //===========================================================
    // Purchases : unpost
    //===========================================================

    public async Task<ToolPurchaseDto> UnpostPurchaseAsync
    (
        Guid publicId,
        ToolReasonDto input,
        long userId
    )
    {
        PurchaseRow p =
            await ReadPurchaseAsync(publicId);

        if (p.Status != Posted)
        {
            throw new InvalidOperationException($"{p.PurchaseNo} is not posted.");
        }

        string reason =
            Cut(input?.Reason, 300);

        if (reason.Length == 0)
        {
            throw new InvalidOperationException("Write why the purchase is unposted.");
        }

        List<PurchaseLineRow> lines =
            await ReadLinesAsync(p.ToolPurchaseId);

        long[] toolIds =
            lines.SelectMany(l => l.ServiceToolIds).Distinct().ToArray();

        // a tool bought must be untouched
        List<TextRow> touched =
            await _context.Database
                .SqlQuery<TextRow>($@"
                    SELECT DISTINCT t.""ToolNo"" AS ""Value""
                    FROM   public.""ServiceTools"" t
                    WHERE  t.""ServiceToolId"" = ANY({toolIds})
                    AND   (EXISTS (SELECT 1 FROM public.""ServiceToolHistory"" y
                                   WHERE  y.""ServiceToolId"" = t.""ServiceToolId"" AND y.""Action"" <> 'Created')
                        OR EXISTS (SELECT 1 FROM public.""ToolDisposals"" d
                                   WHERE  d.""ServiceToolId"" = t.""ServiceToolId"" AND d.""IsDeleted"" = false))")
                .ToListAsync();

        if (touched.Count > 0)
        {
            throw new InvalidOperationException($"{p.PurchaseNo} cannot be unposted : {string.Join(", ", touched.Select(x => x.Value).Take(5))} was moved, counted, changed or disposed since. Undo that first.");
        }

        // Fixed Assets unposts its acquisition first (refused once
        // a card was depreciated or disposed)
        if (p.FaAcquisitionPublicId is Guid acquisitionId)
        {
            await _faAssets.UnpostAcquisitionAsync(acquisitionId, new FaReasonDto { Reason = $"{p.PurchaseNo} unposted : {reason}" }, userId);

            await _faAssets.DeleteAcquisitionAsync(acquisitionId, userId);
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        if (p.JournalVoucherId is long voucherId)
        {
            await _journalVouchers.CancelAsync(
                voucherId,
                new CancelJournalVoucherDto { CancelDate = DayText(Today()), Reason = $"{p.PurchaseNo} unposted : {reason}" },
                userId);
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ServiceTools""
            SET    ""IsDeleted""   = true,
                   ""DeletedBy""   = {userId},
                   ""DeletedDate"" = now()
            WHERE  ""ServiceToolId"" = ANY({toolIds})");

        await _context.Database.ExecuteSqlAsync($@"
            INSERT INTO public.""ServiceToolHistory""
                (""ServiceToolId"", ""Action"", ""Note"", ""OldHolderId"", ""NewHolderId"", ""OldQty"", ""NewQty"",
                 ""OldStatus"", ""NewStatus"", ""ToolCountId"", ""ChangedBy"", ""ChangedDate"")
            SELECT t.""ServiceToolId"", 'Deleted', {Cut($"{p.PurchaseNo} unposted : {reason}", 500)}, t.""ToolHolderId"", 0,
                   t.""Quantity"", 0, t.""Status"", '', 0, {userId}, now()
            FROM   public.""ServiceTools"" t
            WHERE  t.""ServiceToolId"" = ANY({toolIds})");

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolPurchaseLines""
            SET    ""ServiceToolIds"" = '{{}}'
            WHERE  ""ToolPurchaseId"" = {p.ToolPurchaseId}");

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolPurchases""
            SET    ""Status""                = {Draft},
                   ""JournalVoucherId""      = NULL,
                   ""JournalVoucherNo""      = '',
                   ""FaAcquisitionPublicId"" = NULL,
                   ""FaAcquisitionCode""     = '',
                   ""PostedBy""              = NULL,
                   ""PostedDate""            = NULL,
                   ""Remarks""               = {Cut($"{p.Remarks} [Unposted : {reason}]".Trim(), 500)},
                   ""ModifiedBy""            = {userId},
                   ""ModifiedDate""          = now()
            WHERE  ""ToolPurchaseId"" = {p.ToolPurchaseId}");

        await transaction.CommitAsync();

        return await PurchaseAnswerAsync(p.ToolPurchaseId);
    }


    //===========================================================
    // Disposals : read
    //===========================================================

    private Task<List<DisposalRow>> ReadDisposalsAsync() =>
        _context.Database
            .SqlQuery<DisposalRow>($@"
                SELECT d.""ToolDisposalId"", d.""PublicId""::text AS ""PublicId"", d.""DisposalNo"", d.""DisposalDate"",
                       d.""BranchId"", d.""ServiceToolId"", d.""Kind"", d.""Quantity"", d.""BuyerName"", d.""SalePrice"",
                       d.""FaDisposalPublicId"", d.""FaDisposalCode"", d.""JournalVoucherId"", d.""JournalVoucherNo"",
                       d.""PrevStatus"", d.""PrevQuantity"", d.""Remarks""
                FROM   public.""ToolDisposals"" d
                WHERE  d.""IsDeleted"" = false")
            .ToListAsync();

    private static ToolDisposalDto DisposalDto
    (
        DisposalRow d,
        Dictionary<long, string> branches,
        Dictionary<long, ToolRow> tools
    )
    {
        tools.TryGetValue(d.ServiceToolId, out ToolRow? t);

        return new ToolDisposalDto
        {
            ToolDisposalId = d.ToolDisposalId,
            PublicId = d.PublicId,
            DisposalNo = d.DisposalNo,
            DisposalDate = d.DisposalDate,
            BranchId = d.BranchId,
            BranchName = branches.TryGetValue(d.BranchId, out string? b) ? b : string.Empty,
            ServiceToolId = d.ServiceToolId,
            ToolNo = t?.ToolNo ?? string.Empty,
            ToolName = t?.Name ?? string.Empty,
            Kind = d.Kind,
            Quantity = d.Quantity,
            BuyerName = d.BuyerName,
            SalePrice = d.SalePrice,
            FaDisposalCode = d.FaDisposalCode,
            JournalVoucherNo = d.JournalVoucherNo,
            Remarks = d.Remarks
        };
    }

    // a signed count's shorts (owner 2026-12-19) : shown with the
    // disposals, read only (undone by Unsign on the count). A tool on
    // an asset card shows the Fixed Assets disposal its signing made
    private sealed class CountShortRow
    {
        public long ToolCountId { get; set; }

        public string CountPublicId { get; set; } = string.Empty;

        public string CountNo { get; set; } = string.Empty;

        public DateOnly CountDate { get; set; }

        public DateOnly? SignedDate { get; set; }

        public long BranchId { get; set; }

        public long ServiceToolId { get; set; }

        public int Quantity { get; set; }
    }

    private sealed class CountPostingRow
    {
        public long ToolCountId { get; set; }

        public long FaAssetId { get; set; }

        public string FaDisposalCode { get; set; } = string.Empty;

        public string JournalVoucherNo { get; set; } = string.Empty;
    }

    private async Task<List<ToolDisposalDto>> CountShortsAsync
    (
        Dictionary<long, string> branches,
        Dictionary<long, ToolRow> tools
    )
    {
        List<CountShortRow> shorts =
            await _context.Database
                .SqlQuery<CountShortRow>($@"
                    SELECT c.""ToolCountId"", c.""PublicId""::text AS ""CountPublicId"", c.""CountNo"", c.""CountDate"",
                           c.""SignedDate"", c.""BranchId"", l.""ServiceToolId"",
                           (l.""ExpectedQty"" - l.""FoundQty"") AS ""Quantity""
                    FROM   public.""ToolCountLines"" l
                    JOIN   public.""ToolCounts"" c ON c.""ToolCountId"" = l.""ToolCountId""
                    WHERE  c.""IsSigned"" = true
                    AND    l.""ExpectedQty"" > l.""FoundQty""")
                .ToListAsync();

        if (shorts.Count == 0)
        {
            return new();
        }

        List<IdRow> postingTable =
            await _context.Database
                .SqlQuery<IdRow>($@"SELECT CASE WHEN to_regclass('public.""ToolCountPostings""') IS NULL THEN 0 ELSE 1 END::bigint AS ""Value""")
                .ToListAsync();

        List<CountPostingRow> postings =
            postingTable.Count > 0 && postingTable[0].Value == 1
                ? await _context.Database
                    .SqlQuery<CountPostingRow>($@"
                        SELECT p.""ToolCountId"", p.""FaAssetId"", p.""FaDisposalCode"", p.""JournalVoucherNo""
                        FROM   public.""ToolCountPostings"" p")
                    .ToListAsync()
                : new();

        return shorts
            .Select(s =>
            {
                tools.TryGetValue(s.ServiceToolId, out ToolRow? t);

                CountPostingRow? posted =
                    t is null || t.FaAssetId <= 0
                        ? null
                        : postings.FirstOrDefault(p => p.ToolCountId == s.ToolCountId && p.FaAssetId == t.FaAssetId);

                return new ToolDisposalDto
                {
                    ToolDisposalId = 0,
                    PublicId = $"count-{s.ToolCountId}-{s.ServiceToolId}",
                    DisposalNo = s.CountNo,
                    DisposalDate = s.SignedDate ?? s.CountDate,
                    BranchId = s.BranchId,
                    BranchName = branches.TryGetValue(s.BranchId, out string? b) ? b : string.Empty,
                    ServiceToolId = s.ServiceToolId,
                    ToolNo = t?.ToolNo ?? string.Empty,
                    ToolName = t?.Name ?? string.Empty,
                    Kind = "Lost",
                    Quantity = s.Quantity,
                    BuyerName = string.Empty,
                    SalePrice = 0,
                    FaDisposalCode = posted?.FaDisposalCode ?? string.Empty,
                    JournalVoucherNo = posted?.JournalVoucherNo ?? string.Empty,
                    Remarks = $"Short on tool count {s.CountNo}",
                    Source = "Count",
                    CountPublicId = s.CountPublicId
                };
            })
            .ToList();
    }

    public async Task<ToolDisposalListDto> GetDisposalsAsync
    (
        string? search,
        long branchId,
        int page,
        int pageSize
    )
    {
        Dictionary<long, string> branches =
            await Ws.BranchNamesAsync(_context);

        Dictionary<long, ToolRow> tools =
            (await ReadToolsAsync()).ToDictionary(t => t.ServiceToolId);

        List<ToolDisposalDto> all =
            (await ReadDisposalsAsync())
                .Where(d => branchId <= 0 || d.BranchId == branchId)
                .Select(d => DisposalDto(d, branches, tools))
                .ToList();

        // the signed counts' shorts : read only, with the disposals
        all.AddRange(
            (await CountShortsAsync(branches, tools))
                .Where(d => branchId <= 0 || d.BranchId == branchId));

        IEnumerable<ToolDisposalDto> rows =
            all;

        string text =
            (search ?? string.Empty).Trim();

        if (text.Length > 0)
        {
            rows =
                rows.Where
                (
                    d =>
                        d.DisposalNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || d.ToolNo.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || d.ToolName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || d.BuyerName.Contains(text, StringComparison.OrdinalIgnoreCase)
                        || d.Kind.Contains(text, StringComparison.OrdinalIgnoreCase)
                );
        }

        List<ToolDisposalDto> ordered =
            rows.OrderByDescending(d => d.DisposalDate).ThenByDescending(d => d.DisposalNo).ToList();

        int size =
            pageSize <= 0 ? 10 : Math.Min(pageSize, 500);

        int number =
            page <= 0 ? 1 : page;

        return new ToolDisposalListDto
        {
            Items = ordered.Skip((number - 1) * size).Take(size).ToList(),
            TotalRecords = ordered.Count,
            SaleAmount = all.Sum(d => d.SalePrice)
        };
    }

    public async Task<ToolDisposalDto> GetDisposalAsync
    (
        Guid publicId
    )
    {
        string id =
            publicId.ToString();

        DisposalRow d =
            (await ReadDisposalsAsync()).FirstOrDefault(x => string.Equals(x.PublicId, id, StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The tool disposal was not found (it may have been reversed).");

        return DisposalDto(d, await Ws.BranchNamesAsync(_context), (await ReadToolsAsync()).ToDictionary(t => t.ServiceToolId));
    }


    //===========================================================
    // Disposals : create
    //===========================================================

    public async Task<ToolDisposalDto> CreateDisposalAsync
    (
        ToolDisposalSaveDto input,
        long userId
    )
    {
        ToolRow tool =
            (await ReadToolsAsync()).FirstOrDefault(t => t.ServiceToolId == input.ServiceToolId && !t.IsDeleted)
            ?? throw new InvalidOperationException("Choose the tool.");

        if (tool.Status == "Retired" || tool.Quantity <= 0)
        {
            throw new InvalidOperationException($"{tool.ToolNo} {tool.Name} is retired already.");
        }

        string kind =
            DisposalKinds.FirstOrDefault(k => string.Equals(k, (input.Kind ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("Choose the kind : Sale, Scrap, Write Off or Lost.");

        DateOnly date =
            input.DisposalDate == default ? Today() : input.DisposalDate;

        if (date > Today())
        {
            throw new InvalidOperationException("The disposal date cannot be in the future.");
        }

        int quantity =
            tool.TrackMode == ToolTrackModes.Count ? input.Quantity : 1;

        if (quantity < 1 || quantity > tool.Quantity)
        {
            throw new InvalidOperationException($"{tool.ToolNo} : dispose of 1 to {tool.Quantity}.");
        }

        decimal price =
            kind == "Sale" || kind == "Scrap" ? Money(input.SalePrice) : 0;

        if (price < 0)
        {
            throw new InvalidOperationException("The price cannot be negative.");
        }

        if (kind == "Sale" && price <= 0)
        {
            throw new InvalidOperationException("A sale needs its price. Use Scrap or Write Off for a tool that brings nothing.");
        }

        string buyer =
            Cut(input.BuyerName, 150);

        string remarks =
            Cut(input.Remarks, 500);

        // a tool linked to an asset still owned : Fixed Assets
        // disposes of it itself
        Dictionary<long, AssetRow> assets =
            await ReadAssetsAsync();

        bool linked =
            tool.FaAssetId > 0
            && assets.TryGetValue(tool.FaAssetId, out AssetRow? asset)
            && AssetLive.Contains(asset.Status);

        if (linked && quantity != tool.Quantity)
        {
            throw new InvalidOperationException($"{tool.ToolNo} is one asset card : dispose of all {tool.Quantity}.");
        }

        // a counted item split by allocations keeps one asset card :
        // its lines come back together before the card is disposed
        if (linked)
        {
            List<TextRow> others =
                await _context.Database
                    .SqlQuery<TextRow>($@"
                        SELECT t.""ToolNo"" AS ""Value""
                        FROM   public.""ServiceTools"" t
                        WHERE  t.""FaAssetId"" = {tool.FaAssetId}
                        AND    t.""ServiceToolId"" <> {tool.ServiceToolId}
                        AND    t.""IsDeleted"" = false
                        AND    t.""Quantity"" > 0
                        AND    t.""Status"" <> 'Retired'")
                    .ToListAsync();

            if (others.Count > 0)
            {
                throw new InvalidOperationException(
                    $"{tool.ToolNo} shares its asset card with {string.Join(", ", others.Select(x => x.Value).Take(5))} : allocate them back to one holder first, then dispose of the whole card.");
            }
        }

        FaDisposalDto? faDisposal =
            null;

        if (linked)
        {
            faDisposal =
                await _faMovements.CreateDisposalAsync(
                    new FaDisposalDto
                    {
                        DisposalDate = DayText(date),
                        FaAssetId = tool.FaAssetId,
                        Kind = kind,
                        BuyerName = buyer,
                        SalePrice = price,
                        Remarks = remarks.Length > 0 ? remarks : $"Workshop tool {tool.ToolNo} disposed on Service Tools."
                    },
                    userId);
        }

        try
        {
            long id =
                await SaveDisposalAsync(tool, kind, date, quantity, price, buyer, remarks, faDisposal, userId);

            return DisposalDto(
                (await ReadDisposalsAsync()).First(d => d.ToolDisposalId == id),
                await Ws.BranchNamesAsync(_context),
                (await ReadToolsAsync()).ToDictionary(t => t.ServiceToolId));
        }
        catch
        {
            if (faDisposal is not null)
            {
                // undo what Fixed Assets posted for this disposal
                await _faMovements.DeleteDisposalAsync(faDisposal.PublicId, userId, true);
            }

            throw;
        }
    }

    private async Task<long> SaveDisposalAsync
    (
        ToolRow tool,
        string kind,
        DateOnly date,
        int quantity,
        decimal price,
        string buyer,
        string remarks,
        FaDisposalDto? faDisposal,
        long userId
    )
    {
        // a tool that is not an asset card (Fixed Assets not in use,
        // or bought before) : the register only, no voucher ; its
        // price, if any, is received on a Receipt Voucher
        (string Code, string Type, string Name) debit =
            (string.Empty, GeneralLedger, string.Empty);

        string income =
            string.Empty;

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        string number =
            await NextNumberAsync("ToolDisposals", "DisposalNo", "TDS");

        long? voucherId =
            null;

        string voucherNo =
            faDisposal?.JournalVoucherNo ?? string.Empty;

        if (income.Length > 0)
        {
            string note =
                $"Tool {kind.ToLowerInvariant()} {number} : {tool.ToolNo}";

            JournalVoucherSavedDto voucher =
                await _journalVouchers.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = DayText(date),
                        BranchId = tool.BranchId,
                        Narration = $"{kind} of workshop tool {tool.ToolNo} {tool.Name} x {quantity}{(buyer.Length > 0 ? " to " + buyer : string.Empty)} : Tk {MoneyText(price)} | {number}",
                        Lines = new List<JournalVoucherLineDto>
                        {
                            Line("Debit", 1, debit.Type, debit.Code, price, note),
                            Line("Credit", 1, GeneralLedger, income, price, note)
                        }
                    },
                    number,
                    userId);

            voucherId = voucher.JournalVoucherId;

            voucherNo = Short(voucher.VoucherNo);
        }

        Guid? faId =
            faDisposal?.PublicId;

        string faCode =
            faDisposal?.Code ?? string.Empty;

        List<IdRow> ids =
            await _context.Database
                .SqlQuery<IdRow>($@"
                    INSERT INTO public.""ToolDisposals""
                        (""DisposalNo"", ""DisposalDate"", ""BranchId"", ""ServiceToolId"", ""Kind"", ""Quantity"", ""BuyerName"",
                         ""SalePrice"", ""DebitLedgerCode"", ""DebitLedgerType"", ""FaDisposalPublicId"", ""FaDisposalCode"",
                         ""JournalVoucherId"", ""JournalVoucherNo"", ""PrevStatus"", ""PrevQuantity"", ""Remarks"",
                         ""CreatedBy"", ""CreatedDate"")
                    VALUES
                        ({number}, {date}, {tool.BranchId}, {tool.ServiceToolId}, {kind}, {quantity}, {buyer},
                         {price}, {debit.Code}, {debit.Type}, {faId}, {faCode},
                         {voucherId}, {voucherNo}, {tool.Status}, {tool.Quantity}, {remarks},
                         {userId}, now())
                    RETURNING ""ToolDisposalId"" AS ""Value""")
                .ToListAsync();

        // the tool : all of it goes (Retired / Lost), or a counted
        // item keeps the rest
        bool all =
            quantity >= tool.Quantity;

        string status =
            all ? (kind == "Lost" ? "Lost" : "Retired") : tool.Status;

        // all of it : the record keeps its quantity, the status says
        // it is gone ; part of a counted item : the rest stays
        int left =
            all ? tool.Quantity : tool.Quantity - quantity;

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ServiceTools""
            SET    ""Status""       = {status},
                   ""Quantity""     = {left},
                   ""ModifiedBy""   = {userId},
                   ""ModifiedDate"" = now()
            WHERE  ""ServiceToolId"" = {tool.ServiceToolId}");

        string what =
            $"{number} : {kind.ToLowerInvariant()} of {quantity}{(price > 0 ? ", Tk " + MoneyText(price) : string.Empty)}{(faCode.Length > 0 ? " (asset disposal " + faCode + ")" : string.Empty)}";

        await _context.Database.ExecuteSqlAsync($@"
            INSERT INTO public.""ServiceToolHistory""
                (""ServiceToolId"", ""Action"", ""Note"", ""OldHolderId"", ""NewHolderId"", ""OldQty"", ""NewQty"",
                 ""OldStatus"", ""NewStatus"", ""ToolCountId"", ""ChangedBy"", ""ChangedDate"")
            VALUES
                ({tool.ServiceToolId}, {"Disposed"}, {Cut(what, 500)}, {tool.ToolHolderId}, {tool.ToolHolderId},
                 {tool.Quantity}, {left}, {tool.Status}, {status}, 0, {userId}, now())");

        await transaction.CommitAsync();

        return ids[0].Value;
    }


    //===========================================================
    // Disposals : reverse
    //===========================================================

    public async Task ReverseDisposalAsync
    (
        Guid publicId,
        ToolReasonDto input,
        long userId
    )
    {
        string id =
            publicId.ToString();

        DisposalRow d =
            (await ReadDisposalsAsync()).FirstOrDefault(x => string.Equals(x.PublicId, id, StringComparison.OrdinalIgnoreCase))
            ?? throw new KeyNotFoundException("The tool disposal was not found (it may have been reversed).");

        string reason =
            Cut(input?.Reason, 300);

        if (reason.Length == 0)
        {
            throw new InvalidOperationException("Write why the disposal is reversed.");
        }

        ToolRow tool =
            (await ReadToolsAsync()).FirstOrDefault(t => t.ServiceToolId == d.ServiceToolId && !t.IsDeleted)
            ?? throw new InvalidOperationException("The tool of this disposal was deleted.");

        // the last disposal of the tool only, the tool as it left it
        DisposalRow? later =
            (await ReadDisposalsAsync())
                .Where(x => x.ServiceToolId == d.ServiceToolId && x.ToolDisposalId > d.ToolDisposalId)
                .FirstOrDefault();

        if (later is not null)
        {
            throw new InvalidOperationException($"{later.DisposalNo} came after it : reverse that first.");
        }

        // Fixed Assets deletes its disposal (the asset comes back)
        if (d.FaDisposalPublicId is Guid faDisposal)
        {
            await _faMovements.DeleteDisposalAsync(faDisposal, userId, true);
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        if (d.JournalVoucherId is long voucherId)
        {
            await _journalVouchers.CancelAsync(
                voucherId,
                new CancelJournalVoucherDto { CancelDate = DayText(Today()), Reason = $"{d.DisposalNo} reversed : {reason}" },
                userId);
        }

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ServiceTools""
            SET    ""Status""       = {d.PrevStatus},
                   ""Quantity""     = {d.PrevQuantity},
                   ""ModifiedBy""   = {userId},
                   ""ModifiedDate"" = now()
            WHERE  ""ServiceToolId"" = {tool.ServiceToolId}");

        await _context.Database.ExecuteSqlAsync($@"
            INSERT INTO public.""ServiceToolHistory""
                (""ServiceToolId"", ""Action"", ""Note"", ""OldHolderId"", ""NewHolderId"", ""OldQty"", ""NewQty"",
                 ""OldStatus"", ""NewStatus"", ""ToolCountId"", ""ChangedBy"", ""ChangedDate"")
            VALUES
                ({tool.ServiceToolId}, {"Changed"}, {Cut($"{d.DisposalNo} reversed : {reason}", 500)}, {tool.ToolHolderId}, {tool.ToolHolderId},
                 {tool.Quantity}, {d.PrevQuantity}, {tool.Status}, {d.PrevStatus}, 0, {userId}, now())");

        await _context.Database.ExecuteSqlAsync($@"
            UPDATE public.""ToolDisposals""
            SET    ""IsDeleted""   = true,
                   ""DeletedBy""   = {userId},
                   ""DeletedDate"" = now(),
                   ""Remarks""     = {Cut($"{d.Remarks} [Reversed : {reason}]".Trim(), 500)}
            WHERE  ""ToolDisposalId"" = {d.ToolDisposalId}");

        await transaction.CommitAsync();
    }
}
