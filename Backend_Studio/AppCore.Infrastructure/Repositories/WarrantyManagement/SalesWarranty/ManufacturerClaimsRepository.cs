//===============================================================
// Imports
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.WarrantyManagement.SalesWarranty;
using AppCore.Domain.Entities.Settings.AccountSettings;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Domain.Entities.WarrantyManagement.SalesWarranty;
using AppCore.Domain.Platform.Accounting;
using AppCore.Domain.Platform.Inventory;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;
using AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty;


//===============================================================
// Manufacturer Claims (hand-written, owner 2027-01-01; NEVER run
// Code Sync). Read only : nothing is saved and nothing is posted
// here. The figures are read from the claims and their parts
// exactly as Warranty Settlement left them :
//   Parts Due        Replace, not received : nothing given yet,
//                    given from our stock, or taken from another
//                    chassis
//   Stock Value Due  given from our stock, not filled back : the
//                    cost of the issue (WSI, posted)
//   Work Cost        repair / repaint borne by the manufacturer
//                    (WWC, posted)
//   Ledger Balance   the books : Warranty Claim Receivable of the
//                    brand, else the general one of Posting Setup
//                    (then shared by the brands)
//===============================================================

public class ManufacturerClaimsRepository
    : IManufacturerClaimsRepository
{
    private const string Pending = "Pending";

    private const string Emailed = "Emailed";

    private const string Approved = "Approved";

    private const string Processing = "Processing";

    private const string Settled = "Settled";

    private const string Rejected = "Rejected";

    private const string Cancelled = "Cancelled";

    private const string Replace = "Replace";

    private const string FromStock = "Own Stock";

    private const string FromManufacturer = "Manufacturer";

    private const string ByManufacturer = "Manufacturer";

    private const string InCustody = "In Custody";

    private const string PurposeReceivable = "WARRANTY-CLAIM-RECEIVABLE";

    private const string SpareType = "SP";

    private readonly AppDbContext _context;

    public ManufacturerClaimsRepository(AppDbContext context)
    {
        _context = context;
    }

    private static bool Live(string status) =>
        status == Approved || status == Processing || status == Settled;

    // Everything of the claims, weighed once
    private sealed class Loaded
    {
        public List<SalesWarrantyClaims> Claims = new();

        public ILookup<long, SalesWarrantyClaimParts> Parts = Enumerable.Empty<SalesWarrantyClaimParts>().ToLookup(x => 0L);

        public Dictionary<long, decimal> Costs = new();

        public Dictionary<long, string> Branches = new();
    }

    private async Task<Loaded> LoadAsync(long? brandId)
    {
        IQueryable<SalesWarrantyClaims> query =
            _context.Set<SalesWarrantyClaims>().AsNoTracking().Where(x => !x.IsDeleted);

        if (brandId != null)
        {
            query = query.Where(x => x.BrandManagementId == brandId.Value);
        }

        List<SalesWarrantyClaims> claims =
            await query.OrderByDescending(x => x.ClaimDate).ThenByDescending(x => x.SalesWarrantyClaimId).ToListAsync();

        List<long> ids = claims.Select(x => x.SalesWarrantyClaimId).ToList();

        List<SalesWarrantyClaimParts> parts =
            ids.Count == 0
                ? new()
                : await _context.Set<SalesWarrantyClaimParts>().AsNoTracking()
                      .Where(x => ids.Contains(x.SalesWarrantyClaimId))
                      .OrderBy(x => x.LineNo)
                      .ToListAsync();

        // The latest cost of the parts no stock was issued for
        long[] waiting =
            parts.Where(x => x.Action == Replace && x.ReceivedDate == null && x.Source != FromStock && x.Source != FromManufacturer)
                .Select(x => x.SparePartId).Distinct().ToArray();

        Dictionary<long, decimal> costs =
            waiting.Length == 0
                ? new()
                : (await _context.Set<StockBatches>().AsNoTracking()
                        .Where(x => x.ProductType == SpareType && waiting.Contains(x.ProductId) && x.Status != Wp.BatchCancelled && x.UnitCost > 0m)
                        .Select(x => new { x.ProductId, x.SourceDate, x.StockBatchId, x.UnitCost })
                        .ToListAsync())
                    .GroupBy(x => x.ProductId)
                    .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.SourceDate).ThenByDescending(x => x.StockBatchId).First().UnitCost);

        return new Loaded
        {
            Claims = claims,
            Parts = parts.ToLookup(x => x.SalesWarrantyClaimId),
            Costs = costs,
            Branches = await Ws.BranchNamesAsync(_context)
        };
    }

    private static ManufacturerClaimRowDto Row(SalesWarrantyClaims c, Loaded data)
    {
        List<SalesWarrantyClaimParts> parts = data.Parts[c.SalesWarrantyClaimId].ToList();

        ManufacturerClaimRowDto row =
            new ManufacturerClaimRowDto
            {
                PublicId = c.PublicId,
                ClaimNo = c.ClaimNo,
                Kind = c.Kind,
                ClaimDate = HrCalendar.Day(c.ClaimDate),
                Status = c.Status,
                BranchName = data.Branches.GetValueOrDefault(c.BranchId, string.Empty),
                CustomerName = c.CustomerName,
                ChassisNo = c.ChassisNo,
                ModelName = c.ModelName,
                ManufacturerRef = c.ManufacturerRef,
                EmailDate = HrCalendar.Day(c.EmailDate),
                DecisionDate = HrCalendar.Day(c.DecisionDate),
                SettledDate = HrCalendar.Day(c.SettledDate),
                PartCount = parts.Count,
                PartsText = string.Join(", ", parts.Select(p => p.PartName))
            };

        // Only a claim the manufacturer approved can have a due
        if (!Live(c.Status))
        {
            return row;
        }

        foreach (SalesWarrantyClaimParts p in parts)
        {
            if (p.Action == Replace && p.ReceivedDate == null && p.Source != FromManufacturer)
            {
                row.PartsDue++;

                if (p.Source == FromStock)
                {
                    row.PartsDueValue += p.IssueCost;
                    row.StockValueDue += p.IssueCost;
                }
                else
                {
                    row.PartsDueValue += decimal.Round(p.Quantity * data.Costs.GetValueOrDefault(p.SparePartId), 0, MidpointRounding.AwayFromZero);
                }
            }

            if (p.WorkBorneBy == ByManufacturer && p.WorkVoucherNo.Length > 0)
            {
                row.WorkCostClaimed += p.WorkCost;
            }

            if (p.DefectiveStatus == InCustody)
            {
                row.DefectiveInCustody++;
            }
        }

        return row;
    }

    private static bool HasDue(ManufacturerClaimRowDto x) =>
        x.PartsDue > 0 || x.StockValueDue > 0m || x.WorkCostClaimed > 0m || x.DefectiveInCustody > 0;

    private static bool Matches(SalesWarrantyClaims c, string find) =>
        new[] { c.ClaimNo, c.BrandName, c.ChassisNo, c.CustomerName, c.CustomerPhone, c.ManufacturerRef, c.ModelName, c.SalesInvoiceNo }
            .Any(v => (v ?? string.Empty).Contains(find, StringComparison.OrdinalIgnoreCase));

    // The claims counted in the period : by the claim date, or every
    // date when a search text is given
    private static Func<SalesWarrantyClaims, bool> InPeriod(string? from, string? to, string find)
    {
        if (find.Length > 0)
        {
            return c => Matches(c, find);
        }

        DateOnly today = HrCalendar.Today();

        DateOnly first = HrCalendar.ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

        DateOnly last = HrCalendar.ParseDay(to) ?? today;

        return c => c.ClaimDate >= first && c.ClaimDate <= last;
    }

    private async Task<ManufacturerClaimBrandDto> BrandAsync(long brandId, string brandName, List<SalesWarrantyClaims> counted, List<ManufacturerClaimRowDto> all, Dictionary<long, string> brandLedgers, string general)
    {
        string own = brandLedgers.GetValueOrDefault(brandId, string.Empty);

        string ledger = own.Length > 0 ? own : general;

        ManufacturerClaimBrandDto dto =
            new ManufacturerClaimBrandDto
            {
                BrandManagementId = brandId,
                BrandName = brandName,
                Claims = counted.Count,
                Waiting = counted.Count(x => x.Status == Pending || x.Status == Emailed),
                Approved = counted.Count(x => Live(x.Status)),
                Rejected = counted.Count(x => x.Status == Rejected),
                Cancelled = counted.Count(x => x.Status == Cancelled),
                PartsDue = all.Sum(x => x.PartsDue),
                PartsDueValue = all.Sum(x => x.PartsDueValue),
                StockValueDue = all.Sum(x => x.StockValueDue),
                WorkCostClaimed = all.Sum(x => x.WorkCostClaimed),
                DefectiveInCustody = all.Sum(x => x.DefectiveInCustody),
                LedgerCode = ledger,
                LedgerShared = own.Length == 0 && ledger.Length > 0
            };

        dto.PartsDueEstimated = dto.PartsDueValue != dto.StockValueDue;

        if (ledger.Length > 0)
        {
            dto.LedgerName =
                await _context.Set<GeneralLedgers>().AsNoTracking()
                    .Where(x => x.LedgerCode == ledger)
                    .Select(x => x.LedgerName)
                    .FirstOrDefaultAsync()
                ?? string.Empty;

            dto.LedgerBalance =
                await _context.Set<VoucherEntries>().AsNoTracking()
                    .Where(x => x.LedgerCode == ledger)
                    .SumAsync(x => (decimal?)(x.Debit - x.Credit))
                ?? 0m;
        }

        return dto;
    }

    private async Task<Dictionary<long, string>> BrandLedgersAsync() =>
        (await _context.Set<BrandManagement>().AsNoTracking()
            .Where(x => !x.IsDeleted)
            .Select(x => new { x.BrandManagementId, x.WarrantyClaimLedgerCode })
            .ToListAsync())
        .ToDictionary(x => x.BrandManagementId, x => (x.WarrantyClaimLedgerCode ?? string.Empty).Trim());

    public async Task<List<ManufacturerClaimBrandDto>> GetBrandsAsync(string? from, string? to, string? find)
    {
        string text = (find ?? string.Empty).Trim();

        Loaded data = await LoadAsync(null);

        Func<SalesWarrantyClaims, bool> counted = InPeriod(from, to, text);

        Dictionary<long, string> ledgers = await BrandLedgersAsync();

        string general = PostingLedgerCodes.TryGet(_context, PurposeReceivable);

        List<ManufacturerClaimBrandDto> list = new();

        foreach (var brand in data.Claims.GroupBy(x => x.BrandManagementId))
        {
            List<SalesWarrantyClaims> inPeriod = brand.Where(counted).ToList();

            List<ManufacturerClaimRowDto> rows = brand.Select(c => Row(c, data)).ToList();

            // a search shows only the brands it finds; else a brand shows
            // when it has a claim in the period or still owes something
            if (inPeriod.Count == 0 && (text.Length > 0 || !rows.Any(HasDue)))
            {
                continue;
            }

            // the name as the latest claim holds it
            list.Add(await BrandAsync(brand.Key, brand.First().BrandName, inPeriod, rows, ledgers, general));
        }

        return list.OrderBy(x => x.BrandName).ToList();
    }

    public async Task<ManufacturerClaimStatementDto> GetStatementAsync(long brandManagementId, string? from, string? to, string? find)
    {
        string text = (find ?? string.Empty).Trim();

        Loaded data = await LoadAsync(brandManagementId);

        if (data.Claims.Count == 0)
        {
            throw new KeyNotFoundException("No warranty claim was found for this brand.");
        }

        Func<SalesWarrantyClaims, bool> counted = InPeriod(from, to, text);

        List<SalesWarrantyClaims> inPeriod = data.Claims.Where(counted).ToList();

        HashSet<Guid> shown = inPeriod.Select(x => x.PublicId).ToHashSet();

        List<ManufacturerClaimRowDto> rows = data.Claims.Select(c => Row(c, data)).ToList();

        return new ManufacturerClaimStatementDto
        {
            Brand = await BrandAsync(brandManagementId, data.Claims[0].BrandName, inPeriod, rows, await BrandLedgersAsync(), PostingLedgerCodes.TryGet(_context, PurposeReceivable)),

            // of the period, and (without a search) every older claim
            // the manufacturer still owes something for
            Claims = rows.Where(x => shown.Contains(x.PublicId) || (text.Length == 0 && HasDue(x))).ToList()
        };
    }
}
