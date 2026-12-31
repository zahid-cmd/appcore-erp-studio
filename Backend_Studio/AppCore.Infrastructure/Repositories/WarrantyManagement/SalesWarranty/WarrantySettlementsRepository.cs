//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.WarrantyManagement.SalesWarranty;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Domain.Entities.Procurement.MotorBikePurchase;
using AppCore.Domain.Entities.WarrantyManagement.SalesWarranty;
using AppCore.Domain.Platform.Accounting;
using AppCore.Domain.Platform.Inventory;
using AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;
using AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty;


//===============================================================
// Warranty Settlement (hand-written page, owner 2026-12-30; NEVER
// run Code Sync; columns by WarrantySettlement_Engine.sql).
//
// Owner rules (2026-12-30) :
//   - the warranty is settled INSIDE Warranty Management : no job
//     card, no workshop page reads or writes a claim
//   - a claim sent by Settle on Service Warranty (Processing) is
//     finished here, up to the delivery (Settled)
//   - the manufacturer always sends the part. Replace :
//       Manufacturer : its part is received, then fitted. No stock,
//                      no journal.
//       Own Stock    : the part is given from our stock in advance.
//                      Stock out, oldest batch first, exactly as the
//                      workshop Parts Issue moves it :
//                        Dr Warranty Claim Receivable (Posting Setup
//                           WARRANTY-CLAIM-RECEIVABLE)
//                        Cr inventory, at cost
//                      When the manufacturer's part comes, the stock
//                      is filled back into the same batches at the
//                      same value and the journal is reversed.
//   - Repair / Repaint : own workshop or outside, date, cost (kept
//     for information : nothing is posted)
//   - the manufacturer asks the defective part back, sometimes
//     BEFORE it sends the new one : a defective part is taken into
//     our custody (quantity only, no value), then dispatched to the
//     manufacturer or destroyed, at any time
//===============================================================

public class WarrantySettlementsRepository
    : IWarrantySettlementsRepository
{
    // One history for the claim and its settlement
    private const string Entity = "SalesWarrantyClaims";

    private const string Approved = "Approved";

    private const string Processing = "Processing";

    private const string Settled = "Settled";

    private const string Replace = "Replace";

    private const string FromManufacturer = "Manufacturer";

    private const string FromStock = "Own Stock";

    // Sales Warranty : taken from another bike of the showroom stock
    // (owner 2026-12-31). No stock, no journal : the donor bike is
    // Part Missing until the manufacturer's part is fitted on it.
    private const string FromChassis = "Another Chassis";

    private const string UnitInStock = "InStock";

    private const string OwnWorkshop = "Own Workshop";

    private const string Outside = "Outside";

    private const string InCustody = "In Custody";

    private const string Dispatched = "Dispatched";

    private const string Destroyed = "Destroyed";

    private const string PurposeReceivable = "WARRANTY-CLAIM-RECEIVABLE";

    // The cost of a repair / repaint (owner 2026-12-31)
    private const string PurposeWorkExpense = "WARRANTY-WORK-EXPENSE";

    private const string PurposeWorkPayable = "WARRANTY-WORK-PAYABLE";

    private const string PurposeWorkIncome = "WARRANTY-WORK-INCOME";

    private const string ByManufacturer = "Manufacturer";

    private const string ByCompany = "Company";

    private const string SpareType = "SP";

    // The manufacturer's part received for an issue from our stock :
    // the source of its new batch, and its stock movement (the
    // Product Ledger shows it as "Warranty Part Received")
    private const string BatchSourceWarranty = "Warranty";

    private const string MoveWarrantyReceipt = "WarrantyPartReceived";

    // The manufacturer's own part goes onto the bike : shown on the
    // Product Ledger at zero value (owner 2026-12-31)
    private const string MoveWarrantyFitted = "WarrantyPartFitted";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numberService;

    private readonly IVoucherPostingService _postingService;

    public WarrantySettlementsRepository(AppDbContext context, IVoucherNumberService numberService, IVoucherPostingService postingService)
    {
        _context = context;
        _numberService = numberService;
        _postingService = postingService;
    }

    private DbSet<SalesWarrantyClaims> Claims => _context.Set<SalesWarrantyClaims>();

    private DbSet<SalesWarrantyClaimParts> Parts => _context.Set<SalesWarrantyClaimParts>();

    //-----------------------------------------------------------
    // Reading
    //-----------------------------------------------------------

    private static bool IsDone(SalesWarrantyClaimParts x) =>
        x.Action == Replace ? x.FittedDate != null : x.WorkDate != null;

    private static bool IsStockDue(SalesWarrantyClaimParts x) =>
        (x.Source == FromStock || x.Source == FromChassis) && x.ReceivedDate == null;

    private static bool Touched(SalesWarrantyClaimParts x) =>
        x.Source.Length > 0 || x.WorkDate != null || x.DefectiveStatus.Length > 0;

    private static WarrantySettlementPartDto PartDto(SalesWarrantyClaimParts x, Dictionary<long, string> warehouses) =>
        new WarrantySettlementPartDto
        {
            PartId = x.SalesWarrantyClaimPartId,
            SparePartId = x.SparePartId,
            PartCode = x.PartCode,
            PartNumber = x.PartNumber,
            PartName = x.PartName,
            Unit = x.Unit,
            Quantity = x.Quantity,
            FaultNote = x.FaultNote,
            Action = x.Action,
            Source = x.Source,
            DonorUnitId = x.DonorUnitId,
            DonorChassisNo = x.DonorChassisNo,
            DonorModelName = x.DonorModelName,
            DonorRefitDate = HrCalendar.Day(x.DonorRefitDate),
            ReceivedDate = HrCalendar.Day(x.ReceivedDate),
            ReceivedRef = x.ReceivedRef,
            ReceiptNo = x.ReceiptNo,
            FittedDate = HrCalendar.Day(x.FittedDate),
            IssueNo = x.IssueNo,
            IssueWarehouseName = x.IssueWarehouseId != null && warehouses.TryGetValue(x.IssueWarehouseId.Value, out string? name) ? name : string.Empty,
            IssueCost = x.IssueCost,
            WorkBy = x.WorkBy,
            WorkVendor = x.WorkVendor,
            WorkCost = x.WorkCost,
            WorkDate = HrCalendar.Day(x.WorkDate),
            WorkNote = x.WorkNote,
            WorkBorneBy = x.WorkBorneBy,
            WorkVoucherNo = x.WorkVoucherNo,
            DefectiveStatus = x.DefectiveStatus,
            DefectiveDate = HrCalendar.Day(x.DefectiveDate),
            DisposeDate = HrCalendar.Day(x.DisposeDate),
            DisposeRef = x.DisposeRef,
            DisposeNote = x.DisposeNote,
            Done = IsDone(x),
            StockDue = IsStockDue(x)
        };

    private static WarrantySettlementDto Head(SalesWarrantyClaims x, List<SalesWarrantyClaimParts> parts, Dictionary<long, string> branches) =>
        new WarrantySettlementDto
        {
            Kind = x.Kind,
            SalesInvoiceNo = x.SalesInvoiceNo,
            PublicId = x.PublicId,
            ClaimNo = x.ClaimNo,
            ClaimDate = HrCalendar.Day(x.ClaimDate),
            BranchName = branches.TryGetValue(x.BranchId, out string? name) ? name : string.Empty,
            CustomerName = x.CustomerName,
            CustomerPhone = x.CustomerPhone,
            ChassisNo = x.ChassisNo,
            RegistrationNo = x.RegistrationNo,
            BrandName = x.BrandName,
            ModelName = x.ModelName,
            Problem = x.Problem,
            ManufacturerRef = x.ManufacturerRef,
            DecisionDate = HrCalendar.Day(x.DecisionDate),
            DecisionNote = x.DecisionNote,
            ProcessDate = HrCalendar.Day(x.ProcessDate),
            ProcessNote = x.ProcessNote,
            Status = x.Status,
            SettledDate = HrCalendar.Day(x.SettledDate),
            SettleNote = x.SettleNote,
            PartCount = parts.Count,
            DoneCount = parts.Count(IsDone),
            StockDueCount = parts.Count(IsStockDue),
            CustodyCount = parts.Count(p => p.DefectiveStatus == InCustody),
            PartsText = string.Join(", ", parts.Select(p => p.PartName)),
            Today = HrCalendar.Day(HrCalendar.Today())
        };

    public async Task<List<WarrantySettlementDto>> GetAllAsync()
    {
        Dictionary<long, string> branches = await Ws.BranchNamesAsync(_context);

        List<SalesWarrantyClaims> claims =
            await Claims.AsNoTracking()
                .Where(x => !x.IsDeleted && (x.Status == Processing || x.Status == Settled))
                .OrderByDescending(x => x.ProcessDate)
                .ThenByDescending(x => x.SalesWarrantyClaimId)
                .ToListAsync();

        List<long> ids = claims.Select(x => x.SalesWarrantyClaimId).ToList();

        ILookup<long, SalesWarrantyClaimParts> parts =
            (await Parts.AsNoTracking().Where(x => ids.Contains(x.SalesWarrantyClaimId)).OrderBy(x => x.LineNo).ToListAsync())
            .ToLookup(x => x.SalesWarrantyClaimId);

        return claims.Select(x => Head(x, parts[x.SalesWarrantyClaimId].ToList(), branches)).ToList();
    }

    // The warehouses a claim can take a part from : those of its own
    // branch; a Sales Warranty claim also those of the Service Centers
    // (named with their branch)
    private async Task<List<long>> StockBranchesAsync(SalesWarrantyClaims claim)
    {
        List<long> list = new() { claim.BranchId };

        if (claim.Kind != WarrantyClaimKinds.Sales)
        {
            return list;
        }

        List<long> others =
            await _context.Set<Warehouses>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.BranchId != claim.BranchId)
                .Select(x => x.BranchId)
                .Distinct()
                .ToListAsync();

        foreach (long branchId in others)
        {
            if ((await EnquiryBranch.IssueAsync(_context, branchId, EnquiryBranch.ServiceCenter)).Length == 0)
            {
                list.Add(branchId);
            }
        }

        return list;
    }

    private async Task<Dictionary<long, string>> WarehouseNamesAsync(SalesWarrantyClaims claim, Dictionary<long, string> branches) =>
        (await _context.Set<Warehouses>().AsNoTracking()
            .Where(x => !x.IsDeleted)
            .Select(x => new { x.WarehouseId, x.WarehouseName, x.BranchId })
            .ToListAsync())
        .ToDictionary(
            x => x.WarehouseId,
            x => x.BranchId == claim.BranchId ? x.WarehouseName : $"{branches.GetValueOrDefault(x.BranchId, string.Empty)} : {x.WarehouseName}".Trim(' ', ':'));

    private async Task<WarrantySettlementDto> FullAsync(SalesWarrantyClaims claim)
    {
        List<SalesWarrantyClaimParts> parts =
            await Parts.AsNoTracking()
                .Where(x => x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        Dictionary<long, string> branchNames = await Ws.BranchNamesAsync(_context);

        Dictionary<long, string> warehouses = await WarehouseNamesAsync(claim, branchNames);

        WarrantySettlementDto dto = Head(claim, parts, branchNames);

        dto.Parts = parts.Select(x => PartDto(x, warehouses)).ToList();

        // The stock of the parts still to be replaced, in the active
        // warehouses of the claim's branch
        List<long> open = parts.Where(x => x.Action == Replace && x.Source.Length == 0).Select(x => x.SparePartId).Distinct().ToList();

        if (claim.Status == Processing && open.Count > 0)
        {
            List<long> stockBranches = await StockBranchesAsync(claim);

            // the claim's own warehouses first
            List<long> active =
                await _context.Set<Warehouses>().AsNoTracking()
                    .Where(x => stockBranches.Contains(x.BranchId) && !x.IsDeleted && x.IsActive)
                    .OrderBy(x => x.BranchId == claim.BranchId ? 0 : 1)
                    .ThenBy(x => x.WarehouseName)
                    .Select(x => x.WarehouseId)
                    .ToListAsync();

            var sums =
                await _context.Set<StockMovements>().AsNoTracking()
                    .Where(x => x.ProductType == SpareType && x.Bucket == Wp.BucketOnHand && x.WarehouseId != null && active.Contains(x.WarehouseId.Value) && open.Contains(x.ProductId))
                    .GroupBy(x => new { x.WarehouseId, x.ProductId })
                    .Select(g => new { g.Key.WarehouseId, g.Key.ProductId, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                    .ToListAsync();

            dto.Stock =
                active
                    .SelectMany(w => open.Select(p => new WarrantySettlementStockDto
                    {
                        WarehouseId = w,
                        WarehouseName = warehouses.TryGetValue(w, out string? name) ? name : string.Empty,
                        SparePartId = p,
                        OnHand = sums.FirstOrDefault(s => s.WarehouseId == w && s.ProductId == p)?.Quantity ?? 0m
                    }))
                    .ToList();
        }

        return dto;
    }

    private async Task<SalesWarrantyClaims> ClaimAsync(Guid publicId) =>
        await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted && (x.Status == Processing || x.Status == Settled))
        ?? throw new KeyNotFoundException("The claim was not found in Warranty Settlement.");

    public async Task<WarrantySettlementDto> GetAsync(Guid publicId) =>
        await FullAsync(await ClaimAsync(publicId));

    public Task<string> TodayAsync() =>
        Task.FromResult(HrCalendar.Day(HrCalendar.Today()));

    // Warranty Stock : the parts of the manufacturer that are with
    // us and not on a bike yet (no value, no journal : they belong
    // to their claim, never to our own inventory)
    public async Task<List<WarrantyReceivedPartDto>> GetReceivedPartsAsync()
    {
        Dictionary<long, string> branches = await Ws.BranchNamesAsync(_context);

        DateOnly today = HrCalendar.Today();

        var rows =
            await (from p in Parts.AsNoTracking()
                   join c in Claims.AsNoTracking() on p.SalesWarrantyClaimId equals c.SalesWarrantyClaimId
                   where !c.IsDeleted && p.Source == FromManufacturer && p.ReceivedDate != null && p.FittedDate == null
                   orderby p.ReceivedDate, p.SalesWarrantyClaimPartId
                   select new { p, c.PublicId, c.ClaimNo, c.BranchId, c.CustomerName, c.CustomerPhone, c.ChassisNo, c.BrandName, c.ModelName, c.ManufacturerRef })
                .ToListAsync();

        return rows
            .Select(x => new WarrantyReceivedPartDto
            {
                ClaimPublicId = x.PublicId,
                PartId = x.p.SalesWarrantyClaimPartId,
                ClaimNo = x.ClaimNo,
                BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                CustomerName = x.CustomerName,
                CustomerPhone = x.CustomerPhone,
                ChassisNo = x.ChassisNo,
                BrandName = x.BrandName,
                ModelName = x.ModelName,
                ManufacturerRef = x.ManufacturerRef,
                PartName = x.p.PartName,
                PartNumber = x.p.PartNumber,
                Unit = x.p.Unit,
                Quantity = x.p.Quantity,
                ReceivedDate = HrCalendar.Day(x.p.ReceivedDate),
                ReceivedRef = x.p.ReceivedRef,
                Days = Math.Max(0, today.DayNumber - x.p.ReceivedDate!.Value.DayNumber)
            })
            .ToList();
    }

    // Warranty Stock > Parts In Transit (owner 2026-12-31) : what is
    // still with the manufacturer. A part to be replaced on a claim
    // the manufacturer approved, whose part has not come yet :
    //   Stock Due      given from our stock; value = the cost of the
    //                  issue (it stands on Warranty Claim Receivable)
    //   Awaiting Part  nothing given yet; value = the latest cost of
    //                  the part in our stock (an estimate, no journal)
    public async Task<List<WarrantyTransitPartDto>> GetTransitPartsAsync()
    {
        Dictionary<long, string> branches = await Ws.BranchNamesAsync(_context);

        DateOnly today = HrCalendar.Today();

        string[] live = { Approved, Processing, Settled };

        var rows =
            await (from p in Parts.AsNoTracking()
                   join c in Claims.AsNoTracking() on p.SalesWarrantyClaimId equals c.SalesWarrantyClaimId
                   where !c.IsDeleted
                         && live.Contains(c.Status)
                         && p.Action == Replace
                         && p.ReceivedDate == null
                         && (p.Source == "" || p.Source == FromStock || p.Source == FromChassis)
                   orderby c.ClaimNo, p.LineNo
                   select new { p, c.PublicId, c.ClaimNo, c.BranchId, c.CustomerName, c.CustomerPhone, c.ChassisNo, c.BrandName, c.ModelName, c.ManufacturerRef, c.DecisionDate, c.ClaimDate })
                .ToListAsync();

        // The latest cost of the parts nothing was issued for
        long[] waitingIds = rows.Where(x => x.p.Source != FromStock).Select(x => x.p.SparePartId).Distinct().ToArray();

        Dictionary<long, decimal> costs =
            waitingIds.Length == 0
                ? new Dictionary<long, decimal>()
                : (await _context.Set<StockBatches>().AsNoTracking()
                        .Where(x => x.ProductType == SpareType && waitingIds.Contains(x.ProductId) && x.Status != Wp.BatchCancelled && x.UnitCost > 0m)
                        .Select(x => new { x.ProductId, x.SourceDate, x.StockBatchId, x.UnitCost })
                        .ToListAsync())
                    .GroupBy(x => x.ProductId)
                    .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.SourceDate).ThenByDescending(x => x.StockBatchId).First().UnitCost);

        List<WarrantyTransitPartDto> list =
            rows
                .Select(x =>
                {
                    bool stockDue = x.p.Source == FromStock;

                    bool bikeDue = x.p.Source == FromChassis;

                    DateOnly from = stockDue || bikeDue ? (x.p.FittedDate ?? x.ClaimDate) : (x.DecisionDate ?? x.ClaimDate);

                    return new WarrantyTransitPartDto
                    {
                        ClaimPublicId = x.PublicId,
                        PartId = x.p.SalesWarrantyClaimPartId,
                        ClaimNo = x.ClaimNo,
                        BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                        CustomerName = x.CustomerName,
                        CustomerPhone = x.CustomerPhone,
                        ChassisNo = x.ChassisNo,
                        BrandName = x.BrandName,
                        ModelName = x.ModelName,
                        ManufacturerRef = x.ManufacturerRef,
                        PartName = x.p.PartName,
                        PartNumber = x.p.PartNumber,
                        Unit = x.p.Unit,
                        Quantity = x.p.Quantity,
                        Kind = stockDue ? "Stock Due" : bikeDue ? $"Bike Part Due ({x.p.DonorChassisNo})" : "Awaiting Part",
                        IssueNo = x.p.IssueNo,
                        DueFrom = HrCalendar.Day(from),
                        Days = Math.Max(0, today.DayNumber - from.DayNumber),
                        Value =
                            stockDue
                                ? x.p.IssueCost
                                : decimal.Round(x.p.Quantity * costs.GetValueOrDefault(x.p.SparePartId), 0, MidpointRounding.AwayFromZero),
                        Estimated = !stockDue
                    };
                })
                .ToList();

        foreach (var claim in list.GroupBy(x => x.ClaimPublicId))
        {
            decimal total = claim.Sum(x => x.Value);

            foreach (WarrantyTransitPartDto part in claim)
            {
                part.ClaimValue = total;
            }
        }

        return list;
    }

    // Warranty Stock > Parts Register (owner 2026-12-31) : every part
    // of the claims the manufacturer approved, with its present
    // status. The date range goes by the approval date of the claim,
    // so a part stays in its month whatever happens to it later. A
    // search text looks in the whole data.
    public async Task<List<WarrantyRegisterPartDto>> GetRegisterPartsAsync(string? from, string? to, string? find)
    {
        Dictionary<long, string> branches = await Ws.BranchNamesAsync(_context);

        string[] live = { Approved, Processing, Settled };

        string text = (find ?? string.Empty).Trim().ToLower();

        var query =
            from p in Parts.AsNoTracking()
            join c in Claims.AsNoTracking() on p.SalesWarrantyClaimId equals c.SalesWarrantyClaimId
            where !c.IsDeleted && live.Contains(c.Status)
            select new { p, c };

        if (text.Length > 0)
        {
            query =
                query.Where(x =>
                    x.c.ClaimNo.ToLower().Contains(text)
                    || x.c.CustomerName.ToLower().Contains(text)
                    || x.c.CustomerPhone.ToLower().Contains(text)
                    || x.c.ChassisNo.ToLower().Contains(text)
                    || x.c.ManufacturerRef.ToLower().Contains(text)
                    || x.p.PartName.ToLower().Contains(text)
                    || x.p.PartNumber.ToLower().Contains(text)
                    || x.p.ReceivedRef.ToLower().Contains(text)
                    || x.p.IssueNo.ToLower().Contains(text)
                    || x.p.ReceiptNo.ToLower().Contains(text));
        }
        else
        {
            DateOnly today = HrCalendar.Today();

            DateOnly first = HrCalendar.ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

            DateOnly last = HrCalendar.ParseDay(to) ?? today;

            query = query.Where(x => (x.c.DecisionDate ?? x.c.ClaimDate) >= first && (x.c.DecisionDate ?? x.c.ClaimDate) <= last);
        }

        var rows =
            await query
                .OrderByDescending(x => x.c.DecisionDate ?? x.c.ClaimDate)
                .ThenByDescending(x => x.c.SalesWarrantyClaimId)
                .ThenBy(x => x.p.LineNo)
                .Take(2000)
                .Select(x => new { x.p, x.c.PublicId, x.c.ClaimNo, x.c.BranchId, x.c.CustomerName, x.c.CustomerPhone, x.c.ChassisNo, x.c.BrandName, x.c.ModelName, x.c.ManufacturerRef, x.c.DecisionDate, x.c.ClaimDate })
                .ToListAsync();

        return rows
            .Select(x =>
            {
                SalesWarrantyClaimParts p = x.p;

                string status;

                string note;

                if (p.Action != Replace)
                {
                    status = p.WorkDate == null ? "Work Pending" : (p.Action == "Repaint" ? "Repainted" : "Repaired");

                    note =
                        p.WorkDate == null
                            ? $"Waiting for the {p.Action.ToLowerInvariant()}"
                            : (p.WorkBy == "Outside" ? p.WorkVendor : "Our workshop")
                              + (p.WorkBorneBy.Length > 0 ? $", borne by the {p.WorkBorneBy.ToLowerInvariant()}" : string.Empty);
                }
                else if (p.Source == FromStock)
                {
                    status = p.ReceivedDate == null ? "In Transit" : "Stock Filled Back";

                    note = p.ReceivedDate == null ? "Given from our stock : manufacturer's part due" : "Given from our stock, filled back";
                }
                else if (p.Source == FromChassis)
                {
                    status = p.ReceivedDate == null ? "In Transit" : "Fitted";
                    note =
                        p.ReceivedDate == null
                            ? $"Taken from chassis {p.DonorChassisNo} : manufacturer's part due"
                            : $"Taken from chassis {p.DonorChassisNo}, manufacturer's part fitted back on it";
                }
                else if (p.Source == FromManufacturer)
                {
                    status = p.FittedDate == null ? "Received In Hand" : "Fitted";

                    note = p.FittedDate == null ? "Waiting to go on the bike" : "Manufacturer's part fitted";
                }
                else
                {
                    status = "In Transit";

                    note = "Customer is waiting";
                }

                return new WarrantyRegisterPartDto
                {
                    ClaimPublicId = x.PublicId,
                    PartId = p.SalesWarrantyClaimPartId,
                    ClaimNo = x.ClaimNo,
                    BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                    CustomerName = x.CustomerName,
                    CustomerPhone = x.CustomerPhone,
                    ChassisNo = x.ChassisNo,
                    BrandName = x.BrandName,
                    ModelName = x.ModelName,
                    ManufacturerRef = x.ManufacturerRef,
                    PartName = p.PartName,
                    PartNumber = p.PartNumber,
                    Unit = p.Unit,
                    Quantity = p.Quantity,
                    Action = p.Action,
                    Status = status,
                    StatusNote = note,
                    ApprovedDate = HrCalendar.Day(x.DecisionDate ?? x.ClaimDate),
                    ReceivedDate = HrCalendar.Day(p.ReceivedDate),
                    ReceivedRef = p.ReceivedRef,
                    DoneDate = HrCalendar.Day(p.Action == Replace ? p.FittedDate : p.WorkDate),
                    IssueNo = p.IssueNo,
                    ReceiptNo = p.ReceiptNo,
                    Value = p.Action == Replace ? (p.Source == FromStock ? p.IssueCost : 0m) : p.WorkCost
                };
            })
            .ToList();
    }

    // Warranty Stock : Return To Manufacturer / Destroy of the ticked
    // defective parts. All of them, or none.
    public async Task<WarrantyStockDisposeResultDto> DisposeAsync(WarrantyStockDisposeDto dto, long userId)
    {
        string kind = (dto.Kind ?? string.Empty).Trim().ToLowerInvariant();

        if (kind != "dispatch" && kind != "destroy")
        {
            throw new InvalidOperationException("Choose Return To Manufacturer or Destroy.");
        }

        bool dispatch = kind == "dispatch";

        List<long> ids = (dto.PartIds ?? new List<long>()).Where(x => x > 0).Distinct().ToList();

        if (ids.Count == 0)
        {
            throw new InvalidOperationException("Tick the defective part(s) first.");
        }

        string note = Ws.Clean(dto.Note, 300, dispatch ? "Note" : "Reason");

        if (!dispatch && note.Length == 0)
        {
            throw new InvalidOperationException("Give the reason the part is destroyed.");
        }

        string reference = dispatch ? Ws.Clean(dto.Reference, 100, "Reference") : string.Empty;

        var step = new WarrantySettlementStepDto { Date = dto.Date };

        await using var transaction = await _context.Database.BeginTransactionAsync();

        List<SalesWarrantyClaimParts> parts =
            await Parts.Where(x => ids.Contains(x.SalesWarrantyClaimPartId)).OrderBy(x => x.SalesWarrantyClaimPartId).ToListAsync();

        if (parts.Count != ids.Count)
        {
            throw new InvalidOperationException("A ticked part was not found : refresh the list and try again.");
        }

        List<long> claimIds = parts.Select(x => x.SalesWarrantyClaimId).Distinct().ToList();

        Dictionary<long, SalesWarrantyClaims> claims =
            await Claims.Where(x => claimIds.Contains(x.SalesWarrantyClaimId) && !x.IsDeleted).ToDictionaryAsync(x => x.SalesWarrantyClaimId);

        foreach (SalesWarrantyClaimParts part in parts)
        {
            if (!claims.TryGetValue(part.SalesWarrantyClaimId, out SalesWarrantyClaims? claim))
            {
                throw new InvalidOperationException($"{part.PartName} : its claim was not found.");
            }

            if (part.DefectiveStatus != InCustody)
            {
                throw new InvalidOperationException(
                    part.DefectiveStatus.Length == 0
                        ? $"{claim.ClaimNo} : {part.PartName} : the defective part is not in our custody yet."
                        : $"{claim.ClaimNo} : {part.PartName} : the defective part is already {part.DefectiveStatus}.");
            }

            DateOnly date = DayOf(step, dispatch ? "dispatch" : "destroy", part.DefectiveDate, $"the day {part.PartName} came into our custody");

            part.DefectiveStatus = dispatch ? Dispatched : Destroyed;
            part.DisposeDate = date;
            part.DisposeRef = reference;
            part.DisposeNote = note;

            string text =
                dispatch
                    ? $"{claim.ClaimNo} : defective {QtyName(part)} sent to the manufacturer on {date:dd-MMM-yyyy}" + (reference.Length > 0 ? $", ref {reference}" : string.Empty)
                    : $"{claim.ClaimNo} : defective {QtyName(part)} destroyed on {date:dd-MMM-yyyy}";

            if (note.Length > 0)
            {
                text += $" : {note}";
            }

            claim.ModifiedBy = userId;
            claim.ModifiedDate = DateTime.UtcNow;

            Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Update",
                dispatch ? "Defective Part Dispatched" : "Defective Part Destroyed", Wp.Limit(text, 500), userId);
        }

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return new WarrantyStockDisposeResultDto
        {
            Count = parts.Count,
            Message = dispatch
                ? $"{parts.Count} defective part(s) sent to the manufacturer."
                : $"{parts.Count} defective part(s) destroyed."
        };
    }

    public async Task<List<WarrantyDefectivePartDto>> GetDefectivePartsAsync()
    {
        Dictionary<long, string> branches = await Ws.BranchNamesAsync(_context);

        var rows =
            await (from p in Parts.AsNoTracking()
                   join c in Claims.AsNoTracking() on p.SalesWarrantyClaimId equals c.SalesWarrantyClaimId
                   where !c.IsDeleted && p.DefectiveStatus != ""
                   orderby p.DefectiveDate descending, p.SalesWarrantyClaimPartId descending
                   select new { p, c.PublicId, c.ClaimNo, c.BranchId, c.CustomerName, c.ChassisNo, c.BrandName, c.ModelName })
                .ToListAsync();

        return rows
            .Select(x => new WarrantyDefectivePartDto
            {
                ClaimPublicId = x.PublicId,
                PartId = x.p.SalesWarrantyClaimPartId,
                ClaimNo = x.ClaimNo,
                CustomerName = x.CustomerName,
                ChassisNo = x.ChassisNo,
                BrandName = x.BrandName,
                ModelName = x.ModelName,
                PartName = x.p.PartName,
                PartNumber = x.p.PartNumber,
                Unit = x.p.Unit,
                Quantity = x.p.Quantity,
                BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                FaultNote = x.p.FaultNote,
                Status = x.p.DefectiveStatus,
                DefectiveDate = HrCalendar.Day(x.p.DefectiveDate),
                DisposeDate = HrCalendar.Day(x.p.DisposeDate),
                DisposeRef = x.p.DisposeRef,
                DisposeNote = x.p.DisposeNote
            })
            .ToList();
    }

    //-----------------------------------------------------------
    // The steps of a part
    //-----------------------------------------------------------

    private static DateOnly DayOf(WarrantySettlementStepDto dto, string what, DateOnly? notBefore, string beforeText)
    {
        DateOnly date =
            HrCalendar.ParseDay(dto.Date)
            ?? throw new InvalidOperationException($"Give the {what} date.");

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException($"The {what} date cannot be in the future.");
        }

        if (notBefore != null && date < notBefore.Value)
        {
            throw new InvalidOperationException($"The {what} date cannot be before {beforeText} ({notBefore.Value:dd-MMM-yyyy}).");
        }

        return date;
    }

    // Parts Receiving : the reference no is required (owner 2026-12-31)
    private static string ReceivingRef(WarrantySettlementStepDto dto)
    {
        string reference = Ws.Clean(dto.Reference, 100, "Reference No");

        if (reference.Length == 0)
        {
            throw new InvalidOperationException("Give the reference no of the receiving.");
        }

        return reference;
    }

    private static string QtyName(SalesWarrantyClaimParts part) =>
        $"{part.PartName} x {Wp.Qty(part.Quantity)}";

    // The defective part comes off the bike when the new one goes on
    private static void TakeDefective(SalesWarrantyClaimParts part, DateOnly date)
    {
        if (part.DefectiveStatus.Length == 0)
        {
            part.DefectiveStatus = InCustody;
            part.DefectiveDate = date;
        }
    }

    public async Task<WarrantySettlementDto> StepAsync(Guid publicId, long partId, string step, WarrantySettlementStepDto dto, long userId)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        SalesWarrantyClaims claim = await ClaimAsync(publicId);

        SalesWarrantyClaimParts part =
            await Parts.FirstOrDefaultAsync(x => x.SalesWarrantyClaimPartId == partId && x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId)
            ?? throw new KeyNotFoundException("The part was not found on the claim.");

        step = (step ?? string.Empty).Trim().ToLowerInvariant();

        // After the delivery only the manufacturer's part and the
        // defective part are still open
        bool late = step is "refill" or "take";

        if (claim.Status != Processing && !late)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} : it is delivered, this cannot be changed any more.");
        }

        DateOnly floor = claim.DecisionDate ?? claim.ClaimDate;

        string note = Ws.Clean(dto.Note, 300, "Note");

        string title;

        string text;

        switch (step)
        {
            //---------------------------------------------------
            // One pop-up (owner 2026-12-31) : the new part (of the
            // manufacturer, or from our stock), its fitting and the
            // defective part in one save. "Not fitted yet" saves
            // the receiving only; the same step finishes it later.
            //---------------------------------------------------
            case "replace":
            {
                NeedReplace(part);

                if (part.FittedDate != null)
                {
                    throw new InvalidOperationException($"{part.PartName} is already fitted.");
                }

                bool finishing = part.Source == FromManufacturer;

                if (part.Source.Length > 0 && !finishing)
                {
                    throw new InvalidOperationException($"{part.PartName} : the part is already given from our stock.");
                }

                string source = finishing ? FromManufacturer : (dto.Source ?? string.Empty).Trim();

                if (source != FromManufacturer && source != FromStock && source != FromChassis)
                {
                    throw new InvalidOperationException("New Part From : pick the manufacturer's part, our stock or another chassis.");
                }

                bool takeOld = dto.TakeDefective ?? true;

                // Sales Warranty : the part of another stock bike. No
                // stock moves, no journal; the donor is Part Missing.
                if (source == FromChassis)
                {
                    if (claim.Kind != WarrantyClaimKinds.Sales)
                    {
                        throw new InvalidOperationException("Another Chassis is only for a Sales Warranty claim.");
                    }

                    DateOnly date = DayOf(dto, "fitting", floor, "the manufacturer's approval");

                    MotorBikeUnits donor = await DonorAsync(claim, part, dto.DonorUnitId ?? 0, 0);

                    part.Source = FromChassis;
                    part.FittedDate = date;
                    part.DonorUnitId = donor.MotorBikeUnitId;
                    part.DonorChassisNo = donor.ChassisNo;
                    part.DonorModelName = donor.ProductName;
                    part.DonorRefitDate = null;

                    if (takeOld)
                    {
                        TakeDefective(part, date);
                    }

                    title = "Warranty Part Taken From Another Chassis";
                    text = $"{claim.ClaimNo} : {QtyName(part)} taken from chassis {donor.ChassisNo} and fitted on {claim.ChassisNo} on {date:dd-MMM-yyyy}; {donor.ChassisNo} is Part Missing"
                        + (takeOld ? ", defective part in our custody" : string.Empty);

                    break;
                }

                if (source == FromStock)
                {
                    DateOnly date = DayOf(dto, "fitting", floor, "the manufacturer's approval");

                    await IssueAsync(claim, part, dto.WarehouseId ?? 0, date, userId);

                    part.Source = FromStock;
                    part.FittedDate = date;

                    if (takeOld)
                    {
                        TakeDefective(part, date);
                    }

                    title = "Warranty Part Replaced From Stock";
                    text = $"{claim.ClaimNo} : {QtyName(part)} given from our stock and fitted on {date:dd-MMM-yyyy}, issue {part.IssueNo}, cost {part.IssueCost:0.00}"
                        + (takeOld ? ", defective part in our custody" : string.Empty);

                    break;
                }

                if (!finishing)
                {
                    DateOnly received =
                        HrCalendar.ParseDay(dto.ReceivedDate)
                        ?? throw new InvalidOperationException("Give the received date.");

                    if (received > HrCalendar.Today())
                    {
                        throw new InvalidOperationException("The received date cannot be in the future.");
                    }

                    if (received < floor)
                    {
                        throw new InvalidOperationException($"The received date cannot be before the manufacturer's approval ({floor:dd-MMM-yyyy}).");
                    }

                    part.Source = FromManufacturer;
                    part.ReceivedDate = received;
                }

                if (!finishing && dto.NotFitted == true)
                {
                    title = "Warranty Part Received";
                    text = $"{claim.ClaimNo} : {QtyName(part)} received from the manufacturer on {part.ReceivedDate:dd-MMM-yyyy}, not fitted yet";

                    break;
                }

                DateOnly fitted = DayOf(dto, "fitting", part.ReceivedDate, "the day the part was received");

                part.FittedDate = fitted;

                await PassThroughAsync(claim, part, userId);

                if (takeOld)
                {
                    TakeDefective(part, fitted);
                }

                title = "Warranty Part Replaced";
                text = $"{claim.ClaimNo} : {QtyName(part)} "
                    + (finishing ? string.Empty : $"received {part.ReceivedDate:dd-MMM-yyyy}, ")
                    + $"fitted on {fitted:dd-MMM-yyyy} ({part.ReceiptNo})"
                    + (takeOld ? ", defective part in our custody" : string.Empty);

                break;
            }

            //---------------------------------------------------
            // The manufacturer's part came (it goes to the customer)
            //---------------------------------------------------
            case "receive":
            {
                NeedReplace(part);

                if (part.Source.Length > 0)
                {
                    throw new InvalidOperationException($"{part.PartName} : the part is already {(part.Source == FromStock ? "given from our stock" : "received")}.");
                }

                DateOnly date = DayOf(dto, "receive", floor, "the manufacturer's approval");

                part.Source = FromManufacturer;
                part.ReceivedDate = date;
                part.ReceivedRef = ReceivingRef(dto);

                title = "Warranty Part Received";
                text = $"{claim.ClaimNo} : {QtyName(part)} received from the manufacturer on {date:dd-MMM-yyyy}"
                    + (part.ReceivedRef.Length > 0 ? $", ref {part.ReceivedRef}" : string.Empty);

                break;
            }

            //---------------------------------------------------
            // The received part is fitted to the bike
            //---------------------------------------------------
            case "fit":
            {
                NeedReplace(part);

                if (part.Source != FromManufacturer || part.ReceivedDate == null)
                {
                    throw new InvalidOperationException($"{part.PartName} : receive the manufacturer's part first, or give it from our stock.");
                }

                if (part.FittedDate != null)
                {
                    throw new InvalidOperationException($"{part.PartName} is already fitted.");
                }

                DateOnly date = DayOf(dto, "fitting", part.ReceivedDate, "the day the part was received");

                part.FittedDate = date;

                await PassThroughAsync(claim, part, userId);

                TakeDefective(part, date);

                title = "Warranty Part Fitted";
                text = $"{claim.ClaimNo} : {QtyName(part)} fitted on {date:dd-MMM-yyyy} ({part.ReceiptNo})";

                break;
            }

            //---------------------------------------------------
            // Given from our own stock in advance
            //---------------------------------------------------
            case "issue":
            {
                NeedReplace(part);

                if (part.Source.Length > 0)
                {
                    throw new InvalidOperationException($"{part.PartName} : the part is already {(part.Source == FromStock ? "given from our stock" : "received from the manufacturer")}.");
                }

                DateOnly date = DayOf(dto, "issue", floor, "the manufacturer's approval");

                await IssueAsync(claim, part, dto.WarehouseId ?? 0, date, userId);

                part.Source = FromStock;
                part.FittedDate = date;

                TakeDefective(part, date);

                title = "Warranty Part Issued From Stock";
                text = $"{claim.ClaimNo} : {QtyName(part)} given from our stock on {date:dd-MMM-yyyy}, issue {part.IssueNo}, cost {part.IssueCost:0.00}";

                break;
            }

            //---------------------------------------------------
            // A wrong issue : the part goes back to the stock
            //---------------------------------------------------
            case "undo-issue":
            {
                if (!IsStockDue(part))
                {
                    throw new InvalidOperationException($"{part.PartName} has no open issue from our stock.");
                }

                DateOnly date = DayOf(dto, "return", part.FittedDate, "the day of the issue");

                // Another Chassis : the part goes back on its own bike
                if (part.Source == FromChassis)
                {
                    string donorNo = part.DonorChassisNo;

                    part.Source = string.Empty;
                    part.FittedDate = null;
                    part.DonorUnitId = null;
                    part.DonorChassisNo = string.Empty;
                    part.DonorModelName = string.Empty;
                    part.DonorRefitDate = null;

                    if (part.DefectiveStatus == InCustody)
                    {
                        part.DefectiveStatus = string.Empty;
                        part.DefectiveDate = null;
                    }

                    title = "Warranty Part Back On Its Chassis";
                    text = $"{claim.ClaimNo} : {QtyName(part)} back on chassis {donorNo} on {date:dd-MMM-yyyy}";

                    break;
                }

                string issueNo = part.IssueNo;

                await StockBackAsync(claim, part, date, $"Issue {issueNo} taken back : {claim.ClaimNo}", userId);

                part.Source = string.Empty;
                part.FittedDate = null;
                part.IssueNo = string.Empty;
                part.IssueWarehouseId = null;
                part.IssueCost = 0m;

                if (part.DefectiveStatus == InCustody)
                {
                    part.DefectiveStatus = string.Empty;
                    part.DefectiveDate = null;
                }

                title = "Warranty Part Issue Taken Back";
                text = $"{claim.ClaimNo} : {QtyName(part)} back in the stock on {date:dd-MMM-yyyy}, issue {issueNo} reversed";

                break;
            }

            //---------------------------------------------------
            // The manufacturer's part came : it fills our stock back
            //---------------------------------------------------
            case "refill":
            {
                if (!IsStockDue(part))
                {
                    throw new InvalidOperationException($"{part.PartName} : nothing is due from the manufacturer for our stock.");
                }

                DateOnly date = DayOf(dto, "receive", part.FittedDate, "the day of the issue");

                // A receipt of its own in a new batch (owner 2026-12-31) :
                // the issue is real and stays, it is not reversed
                string reference = ReceivingRef(dto);

                // Another Chassis : the manufacturer's part goes on the
                // donor bike, which is complete again (no stock)
                if (part.Source == FromChassis)
                {
                    part.ReceivedDate = date;
                    part.ReceivedRef = reference;
                    part.DonorRefitDate = date;

                    title = "Warranty Part Fitted Back On Donor Bike";
                    text = $"{claim.ClaimNo} : the manufacturer's {QtyName(part)} received on {date:dd-MMM-yyyy}, ref {reference}, and fitted on chassis {part.DonorChassisNo} : it is complete again";

                    break;
                }

                await ReceiptAsync(claim, part, date, reference, userId);

                part.ReceivedDate = date;
                part.ReceivedRef = reference;

                title = "Warranty Part Received Into Stock";
                text = $"{claim.ClaimNo} : the manufacturer's {QtyName(part)} received on {date:dd-MMM-yyyy}, ref {reference} : receipt {part.ReceiptNo} fills our stock back (issue {part.IssueNo})";

                break;
            }

            //---------------------------------------------------
            // Repair / Repaint
            //---------------------------------------------------
            case "work":
            {
                if (part.Action == Replace)
                {
                    throw new InvalidOperationException($"{part.PartName} is to be replaced, not repaired.");
                }

                if (part.WorkDate != null)
                {
                    throw new InvalidOperationException($"{part.PartName} : the {part.Action.ToLowerInvariant()} is already recorded.");
                }

                string by = (dto.WorkBy ?? string.Empty).Trim();

                if (by != OwnWorkshop && by != Outside)
                {
                    throw new InvalidOperationException("Done By : pick Own Workshop or Outside.");
                }

                string vendor = Ws.Clean(dto.Vendor, 150, "Vendor");

                if (by == Outside && vendor.Length == 0)
                {
                    throw new InvalidOperationException("Give the name of the outside workshop.");
                }

                decimal cost = decimal.Round(dto.Cost ?? 0m, 2);

                if (cost < 0m)
                {
                    throw new InvalidOperationException("The cost cannot be below zero.");
                }

                // Who bears the cost : decided here, on the settlement
                // (owner 2026-12-31). No cost : nobody.
                string borne = (dto.BorneBy ?? string.Empty).Trim();

                if (cost > 0m && borne != ByManufacturer && borne != ByCompany)
                {
                    throw new InvalidOperationException("Cost Borne By : pick Manufacturer or Company.");
                }

                DateOnly date = DayOf(dto, "work", floor, "the manufacturer's approval");

                part.WorkBy = by;
                part.WorkVendor = by == Outside ? vendor : string.Empty;
                part.WorkCost = cost;
                part.WorkDate = date;
                part.WorkNote = note;
                part.WorkBorneBy = cost > 0m ? borne : string.Empty;
                part.WorkVoucherNo = string.Empty;

                await PostWorkCostAsync(claim, part, date, userId);

                title = $"Warranty {part.Action} Done";
                text = $"{claim.ClaimNo} : {part.PartName} {part.Action.ToLowerInvariant()} done on {date:dd-MMM-yyyy} by {(by == Outside ? vendor : "our workshop")}"
                    + (cost > 0m ? $", cost {cost:0.00} borne by the {borne.ToLowerInvariant()}" : string.Empty)
                    + (part.WorkVoucherNo.Length > 0 ? $" ({part.WorkVoucherNo})" : string.Empty);

                break;
            }

            //---------------------------------------------------
            // The defective part
            //---------------------------------------------------
            case "take":
            {
                NeedReplace(part);

                if (part.DefectiveStatus.Length > 0)
                {
                    throw new InvalidOperationException($"{part.PartName} : the defective part is already {part.DefectiveStatus}.");
                }

                DateOnly date = DayOf(dto, "custody", floor, "the manufacturer's approval");

                part.DefectiveStatus = InCustody;
                part.DefectiveDate = date;

                title = "Defective Part Taken Into Custody";
                text = $"{claim.ClaimNo} : defective {QtyName(part)} in our custody from {date:dd-MMM-yyyy}";

                break;
            }

            // Owner 2026-12-31 : the defective parts are returned to
            // the manufacturer or destroyed on Warranty Stock
            case "dispatch":
            case "destroy":
                throw new InvalidOperationException("Return / Destroy of a defective part is done on Warranty Control > Warranty Stock.");

            //---------------------------------------------------
            // A wrong entry : the part starts again (no stock moved)
            //---------------------------------------------------
            case "reset":
            {
                if (part.Source == FromStock || part.Source == FromChassis)
                {
                    throw new InvalidOperationException($"{part.PartName} was given from {(part.Source == FromStock ? "our stock" : "another chassis")} : use Take Back Issue.");
                }

                if (part.DefectiveStatus == Dispatched || part.DefectiveStatus == Destroyed)
                {
                    throw new InvalidOperationException($"{part.PartName} : the defective part is already {part.DefectiveStatus}, the entry cannot be cleared.");
                }

                if (!Touched(part))
                {
                    throw new InvalidOperationException($"{part.PartName} : nothing is recorded yet.");
                }

                // the rows of the manufacturer's part on the Product
                // Ledger go with it
                await PassThroughUndoAsync(claim, part, userId);

                part.Source = string.Empty;
                part.ReceivedDate = null;
                part.ReceivedRef = string.Empty;
                part.ReceiptNo = string.Empty;
                part.FittedDate = null;
                part.WorkBy = string.Empty;
                part.WorkVendor = string.Empty;
                part.WorkCost = 0m;
                part.WorkDate = null;
                part.WorkNote = string.Empty;

                // the journal of the repair / repaint cost goes with it
                if (part.WorkVoucherNo.Length > 0 && await _postingService.IsPostedAsync(part.WorkVoucherNo))
                {
                    DateOnly today = HrCalendar.Today();

                    await _numberService.ResolvePeriodAsync(claim.BranchId, today);

                    await _postingService.ReverseAsync(part.WorkVoucherNo, today, $"Entry cleared : {claim.ClaimNo}, {part.PartName}", userId);
                }

                part.WorkBorneBy = string.Empty;
                part.WorkVoucherNo = string.Empty;
                part.DefectiveStatus = string.Empty;
                part.DefectiveDate = null;

                title = "Warranty Part Entry Cleared";
                text = $"{claim.ClaimNo} : the settlement entry of {part.PartName} was cleared";

                break;
            }

            default:
                throw new InvalidOperationException("The step is not known.");
        }

        if (note.Length > 0 && step != "work")
        {
            text += $" : {note}";
        }

        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Update", title, Wp.Limit(text, 500), userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await FullAsync(claim);
    }

    //-----------------------------------------------------------
    // The journal of a repair / repaint cost (owner 2026-12-31).
    // The ledgers come from Posting Setup, group Warranty Management.
    //   Debit   Manufacturer : Warranty Claim Receivable (the ledger
    //                          picked on the brand first)
    //           Company      : Warranty Work Expense
    //   Credit  Outside      : Warranty Outside Work Payable (Accounts
    //                          pays the workshop from it; cash is never
    //                          touched here)
    //           Own Workshop : Warranty Work Income, only when the
    //                          manufacturer bears it. Our own workshop
    //                          at our own cost moves no money : no
    //                          journal.
    //-----------------------------------------------------------

    private async Task PostWorkCostAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part, DateOnly date, long userId)
    {
        if (part.WorkCost <= 0m)
        {
            return;
        }

        bool manufacturer = part.WorkBorneBy == ByManufacturer;

        bool outside = part.WorkBy == Outside;

        if (!manufacturer && !outside)
        {
            return;
        }

        string debit;

        if (manufacturer)
        {
            debit =
                ((await _context.Set<BrandManagement>().AsNoTracking()
                    .Where(x => x.BrandManagementId == claim.BrandManagementId && !x.IsDeleted)
                    .Select(x => x.WarrantyClaimLedgerCode)
                    .FirstOrDefaultAsync()) ?? string.Empty).Trim();

            if (debit.Length == 0)
            {
                debit = PostingLedgerCodes.TryGet(_context, PurposeReceivable);
            }

            if (debit.Length == 0)
            {
                throw new InvalidOperationException("Select the ledger of Warranty Claim Receivable on Accounts & Finance > Accounts Setup > Posting Setup (group Warranty Management), or on the brand (Brand Management > Brand Ledger).");
            }
        }
        else
        {
            debit = PostingLedgerCodes.TryGet(_context, PurposeWorkExpense);

            if (debit.Length == 0)
            {
                throw new InvalidOperationException("Select the ledger of Warranty Work Expense on Accounts & Finance > Accounts Setup > Posting Setup (group Warranty Management).");
            }
        }

        string credit = PostingLedgerCodes.TryGet(_context, outside ? PurposeWorkPayable : PurposeWorkIncome);

        if (credit.Length == 0)
        {
            throw new InvalidOperationException(
                outside
                    ? "Select the ledger of Warranty Outside Work Payable on Accounts & Finance > Accounts Setup > Posting Setup (group Warranty Management)."
                    : "Select the ledger of Warranty Work Income on Accounts & Finance > Accounts Setup > Posting Setup (group Warranty Management).");
        }

        await _numberService.ResolvePeriodAsync(claim.BranchId, date);

        string voucherNo = (await _numberService.NextAsync(VoucherTypes.WarrantyWorkCost, claim.BranchId, date)).VoucherNo;

        string narration =
            Wp.Limit(
                $"Warranty {part.Action.ToLowerInvariant()} by {(outside ? part.WorkVendor : "our workshop")}, borne by the {part.WorkBorneBy.ToLowerInvariant()} : claim {claim.ClaimNo} ({claim.CustomerName}), {part.PartName}",
                300);

        part.WorkVoucherNo = voucherNo;

        await _context.SaveChangesAsync();

        // debit first
        await _postingService.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.WarrantyWorkCost,
                VoucherId = part.SalesWarrantyClaimPartId,
                VoucherNo = voucherNo,
                VoucherDate = date,
                BranchId = claim.BranchId,
                ReferenceNo = claim.ClaimNo,
                Narration = narration,
                Lines = new List<VoucherPostingLine>
                {
                    new VoucherPostingLine { GroupNo = 1, LedgerCode = debit, Debit = part.WorkCost, Narration = narration },
                    new VoucherPostingLine { GroupNo = 1, LedgerCode = credit, Credit = part.WorkCost, Narration = narration }
                }
            },
            userId);
    }

    // The branch whose stock a part was given from : the branch of the
    // issue's warehouse (a Service Center for a Sales Warranty claim
    // that took its part there), else the branch of the claim
    private async Task<long> StockBranchAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part) =>
        part.IssueWarehouseId == null
            ? claim.BranchId
            : await _context.Set<Warehouses>().AsNoTracking()
                  .Where(x => x.WarehouseId == part.IssueWarehouseId.Value)
                  .Select(x => (long?)x.BranchId)
                  .FirstOrDefaultAsync()
              ?? claim.BranchId;

    //-----------------------------------------------------------
    // Another Chassis (owner 2026-12-31) : any bike in the stock of
    // the claim's branch can give the part, whatever its model or
    // colour
    //-----------------------------------------------------------

    private IQueryable<MotorBikeUnits> DonorUnits(SalesWarrantyClaims claim) =>
        _context.Set<MotorBikeUnits>()
            .Where(x => !x.IsDeleted && x.BranchId == claim.BranchId && x.Status == UnitInStock && x.MotorBikeUnitId != (claim.MotorBikeUnitId ?? 0));

    public async Task<List<WarrantyDonorBikeDto>> GetDonorBikesAsync(Guid publicId, long exceptUnitId = 0)
    {
        SalesWarrantyClaims claim = await ClaimAsync(publicId);

        if (claim.Kind != WarrantyClaimKinds.Sales)
        {
            return new();
        }

        return await DonorUnits(claim).AsNoTracking()
            .Where(x => x.MotorBikeUnitId != exceptUnitId)
            .OrderBy(x => x.ProductName)
            .ThenBy(x => x.ChassisNo)
            .Select(x => new WarrantyDonorBikeDto { MotorBikeUnitId = x.MotorBikeUnitId, ChassisNo = x.ChassisNo, EngineNo = x.EngineNo, ModelName = x.ProductName })
            .ToListAsync();
    }

    private async Task<MotorBikeUnits> DonorAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part, long unitId, long exceptUnitId)
    {
        if (unitId <= 0)
        {
            throw new InvalidOperationException("Pick the chassis the part is taken from.");
        }

        MotorBikeUnits donor =
            await DonorUnits(claim).AsNoTracking().FirstOrDefaultAsync(x => x.MotorBikeUnitId == unitId && x.MotorBikeUnitId != exceptUnitId)
            ?? throw new InvalidOperationException("The chassis the part is taken from must be another bike in the stock of this branch.");

        // a bike cannot give the same part twice
        bool gone =
            await Parts.AsNoTracking()
                .AnyAsync(x => x.SalesWarrantyClaimPartId != part.SalesWarrantyClaimPartId
                               && x.Source == FromChassis
                               && x.ReceivedDate == null
                               && x.DonorUnitId == unitId
                               && x.SparePartId == part.SparePartId);

        if (gone)
        {
            throw new InvalidOperationException($"Chassis {donor.ChassisNo} has already given its {part.PartName} to another bike : pick another chassis.");
        }

        return donor;
    }

    public async Task<List<WarrantyMissingPartDto>> GetMissingPartsAsync()
    {
        Dictionary<long, string> branches = await Ws.BranchNamesAsync(_context);

        DateOnly today = HrCalendar.Today();

        var rows =
            await (from p in Parts.AsNoTracking()
                   join c in Claims.AsNoTracking() on p.SalesWarrantyClaimId equals c.SalesWarrantyClaimId
                   where !c.IsDeleted && p.Source == FromChassis && p.ReceivedDate == null && p.DonorUnitId != null
                   orderby p.FittedDate, c.ClaimNo, p.LineNo
                   select new { p, c.PublicId, c.ClaimNo, c.BranchId, c.ChassisNo, c.ModelName, c.ClaimDate, c.MotorBikeUnitId })
                .ToListAsync();

        if (rows.Count == 0)
        {
            return new();
        }

        List<long> unitIds = rows.Select(x => x.p.DonorUnitId!.Value).Distinct().ToList();

        Dictionary<long, string> states =
            await _context.Set<MotorBikeUnits>().AsNoTracking()
                .Where(x => unitIds.Contains(x.MotorBikeUnitId))
                .ToDictionaryAsync(x => x.MotorBikeUnitId, x => x.Status);

        List<long> branchIds = rows.Select(x => x.BranchId).Distinct().ToList();

        Dictionary<long, int> inStock =
            (await _context.Set<MotorBikeUnits>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == UnitInStock && branchIds.Contains(x.BranchId))
                .GroupBy(x => x.BranchId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Count);

        return rows
            .Select(x =>
            {
                DateOnly from = x.p.FittedDate ?? x.ClaimDate;

                string state = states.GetValueOrDefault(x.p.DonorUnitId!.Value, string.Empty);

                // the donor itself and the bike of the claim cannot take it
                int others = inStock.GetValueOrDefault(x.BranchId) - (state == UnitInStock ? 1 : 0);

                return new WarrantyMissingPartDto
                {
                    ClaimPublicId = x.PublicId,
                    PartId = x.p.SalesWarrantyClaimPartId,
                    ClaimNo = x.ClaimNo,
                    BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                    DonorUnitId = x.p.DonorUnitId!.Value,
                    DonorChassisNo = x.p.DonorChassisNo,
                    DonorModelName = x.p.DonorModelName,
                    DonorStatus = state == UnitInStock ? "In Stock" : state,
                    GivenToChassisNo = x.ChassisNo,
                    GivenToModelName = x.ModelName,
                    PartName = x.p.PartName,
                    PartNumber = x.p.PartNumber,
                    Unit = x.p.Unit,
                    Quantity = x.p.Quantity,
                    TakenDate = HrCalendar.Day(from),
                    Days = Math.Max(0, today.DayNumber - from.DayNumber),
                    OtherBikes = Math.Max(0, others)
                };
            })
            .ToList();
    }

    // The donor bike is being sold : its missing part is taken from
    // another stock bike, which is Part Missing in its place
    public async Task<WarrantyStockDisposeResultDto> MoveMissingAsync(long partId, WarrantyMissingMoveDto dto, long userId)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        SalesWarrantyClaimParts part =
            await Parts.FirstOrDefaultAsync(x => x.SalesWarrantyClaimPartId == partId)
            ?? throw new KeyNotFoundException("The part was not found.");

        if (part.Source != FromChassis || part.ReceivedDate != null || part.DonorUnitId == null)
        {
            throw new InvalidOperationException($"{part.PartName} : no bike is waiting for this part any more.");
        }

        SalesWarrantyClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.SalesWarrantyClaimId == part.SalesWarrantyClaimId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The claim was not found.");

        string note = Ws.Clean(dto.Note, 300, "Note");

        string oldNo = part.DonorChassisNo;

        MotorBikeUnits donor = await DonorAsync(claim, part, dto.DonorUnitId ?? 0, part.DonorUnitId.Value);

        part.DonorUnitId = donor.MotorBikeUnitId;
        part.DonorChassisNo = donor.ChassisNo;
        part.DonorModelName = donor.ProductName;

        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        string text = $"{claim.ClaimNo} : {QtyName(part)} taken from chassis {donor.ChassisNo} and fitted on {oldNo}; {oldNo} is complete again, {donor.ChassisNo} is Part Missing"
            + (note.Length > 0 ? $" : {note}" : string.Empty);

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Update", "Missing Part Moved To Another Chassis", Wp.Limit(text, 500), userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return new WarrantyStockDisposeResultDto { Count = 1, Message = $"{oldNo} is complete again; {donor.ChassisNo} now waits for the {part.PartName}." };
    }

    private static void NeedReplace(SalesWarrantyClaimParts part)
    {
        if (part.Action != Replace)
        {
            throw new InvalidOperationException($"{part.PartName} is to be {(part.Action == "Repaint" ? "repainted" : "repaired")}, not replaced.");
        }
    }

    //-----------------------------------------------------------
    // Stock out : exactly as the workshop Parts Issue moves it
    // (one batch after the other, oldest first; the last units of
    // a batch take the value that is left)
    //-----------------------------------------------------------

    private async Task IssueAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part, long warehouseId, DateOnly date, long userId)
    {
        Warehouses warehouse =
            await _context.Set<Warehouses>().AsNoTracking().FirstOrDefaultAsync(x => x.WarehouseId == warehouseId && !x.IsDeleted && x.IsActive)
            ?? throw new InvalidOperationException("Pick the warehouse the part goes out of.");

        // Sales Warranty (owner 2026-12-31) : the part of a stock bike may
        // also come from a Service Center's stock. The stock, the issue
        // number and the journal then sit in the books of that Service
        // Center (the branch of the warehouse); the claim stays with
        // the showroom.
        if (warehouse.BranchId != claim.BranchId
            && !(claim.Kind == WarrantyClaimKinds.Sales
                 && (await EnquiryBranch.IssueAsync(_context, warehouse.BranchId, EnquiryBranch.ServiceCenter)).Length == 0))
        {
            throw new InvalidOperationException($"{warehouse.WarehouseName} is not a warehouse of the branch of {claim.ClaimNo}.");
        }

        long stockBranch = warehouse.BranchId;

        var item =
            await _context.Set<SpareParts>().AsNoTracking()
                .Where(x => x.SparePartId == part.SparePartId && !x.IsDeleted)
                .Select(x => new { x.InventoryLedgerCode, x.IsActive })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException($"{part.PartName} was not found in Spare Parts.");

        if (!item.IsActive)
        {
            throw new InvalidOperationException($"{part.PartName} is not active.");
        }

        string receivable = await ReceivableAsync(claim);

        // Fails here when the financial year of the date is not open
        await _numberService.ResolvePeriodAsync(stockBranch, date);

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"StockBatches\" WHERE \"ProductType\" = {0} AND \"ProductId\" = {1} FOR UPDATE",
            SpareType,
            part.SparePartId);

        var sums =
            await _context.Set<StockMovements>().AsNoTracking()
                .Where(x => x.ProductType == SpareType && x.Bucket == Wp.BucketOnHand && x.WarehouseId == warehouse.WarehouseId && x.ProductId == part.SparePartId)
                .GroupBy(x => x.StockBatchId)
                .Select(g => new { StockBatchId = g.Key, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync();

        Dictionary<long, decimal> onHand = sums.Where(x => x.Quantity > 0).ToDictionary(x => x.StockBatchId, x => x.Quantity);

        List<long> batchIds = onHand.Keys.ToList();

        List<StockBatches> batches =
            (await _context.Set<StockBatches>().Where(x => batchIds.Contains(x.StockBatchId) && x.Status != Wp.BatchCancelled).ToListAsync())
            .OrderBy(x => x.SourceDate).ThenBy(x => x.StockBatchId)
            .ToList();

        decimal available = batches.Sum(x => onHand[x.StockBatchId]);

        if (part.Quantity > available)
        {
            throw new InvalidOperationException($"{part.PartName} : only {Wp.Qty(available)} in stock in {warehouse.WarehouseName}.");
        }

        DateTime now = DateTime.UtcNow;

        string issueNo = (await _numberService.NextAsync(VoucherTypes.WarrantyPartsIssue, stockBranch, date)).VoucherNo;

        string narration = Wp.Limit($"Warranty part given from stock : claim {claim.ClaimNo} ({claim.CustomerName}), {part.PartName}", 300);

        var credit = new Dictionary<string, decimal>();

        decimal left = part.Quantity;

        decimal total = 0m;

        foreach (StockBatches batch in batches)
        {
            if (left <= 0m)
            {
                break;
            }

            decimal take = Math.Min(left, Math.Min(onHand[batch.StockBatchId], batch.QuantityOnHand));

            if (take <= 0m)
            {
                continue;
            }

            decimal unitsLeft = batch.QuantityOnHand + batch.QuantityInTransit;

            decimal cost =
                take >= unitsLeft
                    ? batch.RemainingValue
                    : Math.Min(decimal.Round(take * batch.UnitCost, 0, MidpointRounding.AwayFromZero), batch.RemainingValue);

            string inventoryLedger =
                string.IsNullOrWhiteSpace(batch.InventoryLedgerCode) ? (item.InventoryLedgerCode ?? string.Empty).Trim() : batch.InventoryLedgerCode.Trim();

            if (inventoryLedger.Length == 0)
            {
                throw new InvalidOperationException($"{part.PartName} has no inventory ledger (Product Settings).");
            }

            _context.Set<StockMovements>().Add(
                new StockMovements
                {
                    StockBatchId = batch.StockBatchId,
                    ProductType = SpareType,
                    ProductId = batch.ProductId,
                    BranchId = stockBranch,
                    WarehouseId = warehouse.WarehouseId,
                    Bucket = Wp.BucketOnHand,
                    MovementType = Wp.MoveIssue,
                    QuantityIn = 0m,
                    QuantityOut = take,
                    UnitCost = batch.UnitCost,
                    Value = cost,
                    DocumentType = VoucherTypes.WarrantyPartsIssue,
                    DocumentId = claim.SalesWarrantyClaimId,
                    DocumentLineId = part.SalesWarrantyClaimPartId,
                    DocumentNo = issueNo,
                    DocumentDate = date,
                    IsReversal = false,
                    Narration = narration,
                    CreatedBy = userId,
                    CreatedDate = now
                });

            _context.Set<StockAllocations>().Add(
                new StockAllocations
                {
                    StockBatchId = batch.StockBatchId,
                    DocumentType = VoucherTypes.WarrantyPartsIssue,
                    DocumentId = claim.SalesWarrantyClaimId,
                    DocumentLineId = part.SalesWarrantyClaimPartId,
                    Quantity = take,
                    UnitCost = batch.UnitCost,
                    Value = cost,
                    IsReversed = false,
                    CreatedBy = userId,
                    CreatedDate = now
                });

            batch.QuantityOnHand -= take;
            batch.QuantityOut += take;
            batch.RemainingValue -= cost;

            if (batch.QuantityOnHand + batch.QuantityInTransit <= 0m)
            {
                batch.Status = Wp.BatchClosed;
            }

            batch.ModifiedBy = userId;
            batch.ModifiedDate = now;

            left -= take;
            total += cost;

            credit[inventoryLedger] = (credit.TryGetValue(inventoryLedger, out decimal c) ? c : 0m) + cost;
        }

        if (left > 0m)
        {
            throw new InvalidOperationException($"{part.PartName} : only {Wp.Qty(part.Quantity - left)} could be taken from the batches in {warehouse.WarehouseName}.");
        }

        part.IssueNo = issueNo;
        part.IssueWarehouseId = warehouse.WarehouseId;
        part.IssueCost = total;

        await _context.SaveChangesAsync();

        // The journal : Dr Warranty Claim Receivable, Cr inventory
        // (debit first; one debit against its inventory ledgers)
        if (total > 0m)
        {
            var lines = new List<VoucherPostingLine>
            {
                new VoucherPostingLine { GroupNo = 1, LedgerCode = receivable, Debit = total, Narration = narration }
            };

            lines.AddRange(credit.Where(x => x.Value > 0m).Select(x => new VoucherPostingLine { GroupNo = 1, LedgerCode = x.Key, Credit = x.Value, Narration = narration }));

            await _postingService.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.WarrantyPartsIssue,
                    VoucherId = part.SalesWarrantyClaimPartId,
                    VoucherNo = issueNo,
                    VoucherDate = date,
                    BranchId = stockBranch,
                    ReferenceNo = claim.ClaimNo,
                    Narration = narration,
                    Lines = lines
                },
                userId);
        }
    }

    // The ledger of Warranty Claim Receivable : the one picked on the
    // brand of the bike (owner 2026-12-31), else the general one of
    // Posting Setup
    private async Task<string> ReceivableAsync(SalesWarrantyClaims claim)
    {
        string receivable =
            ((await _context.Set<BrandManagement>().AsNoTracking()
                .Where(x => x.BrandManagementId == claim.BrandManagementId && !x.IsDeleted)
                .Select(x => x.WarrantyClaimLedgerCode)
                .FirstOrDefaultAsync()) ?? string.Empty).Trim();

        if (receivable.Length == 0)
        {
            receivable = PostingLedgerCodes.TryGet(_context, PurposeReceivable);
        }

        if (receivable.Length == 0)
        {
            throw new InvalidOperationException("Select the ledger of Warranty Claim Receivable on Accounts & Finance > Accounts Setup > Posting Setup (group Warranty Management), or on the brand (Brand Management > Brand Ledger).");
        }

        return receivable;
    }

    //-----------------------------------------------------------
    // Parts Receiving for an issue from our stock (owner 2026-12-31) :
    // the manufacturer's part is a NEW piece. It comes in on a receipt
    // of its own (WPR), in a new batch at the cost of the issue, into
    // the warehouse the issue went out of. The issue (WSI) and its
    // journal stay live.
    //   Journal : Dr inventory, Cr Warranty Claim Receivable (the
    //   same value as the issue : the due of the manufacturer closes)
    //-----------------------------------------------------------

    private async Task ReceiptAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part, DateOnly date, string reference, long userId)
    {
        // the books of the warehouse the issue went out of
        long stockBranch = await StockBranchAsync(claim, part);

        if (part.ReceiptNo.Length > 0)
        {
            throw new InvalidOperationException($"{part.PartName} : the part of the manufacturer is already received ({part.ReceiptNo}).");
        }

        // Fails here when the financial year of the date is not open
        await _numberService.ResolvePeriodAsync(stockBranch, date);

        List<StockAllocations> allocations =
            await _context.Set<StockAllocations>().AsNoTracking()
                .Where(x => x.DocumentType == VoucherTypes.WarrantyPartsIssue && x.DocumentLineId == part.SalesWarrantyClaimPartId && !x.IsReversed)
                .OrderBy(x => x.StockAllocationId)
                .ToListAsync();

        if (allocations.Count == 0)
        {
            throw new InvalidOperationException($"{part.PartName} : the stock of issue {part.IssueNo} was not found.");
        }

        decimal quantity = allocations.Sum(x => x.Quantity);

        decimal value = allocations.Sum(x => x.Value);

        if (quantity <= 0m)
        {
            throw new InvalidOperationException($"{part.PartName} : issue {part.IssueNo} has no quantity.");
        }

        // The batch the issue came out of : the new batch takes its
        // price (MRP), its VAT at source and its ledger
        long fromBatchId = allocations[0].StockBatchId;

        StockBatches from =
            await _context.Set<StockBatches>().AsNoTracking().FirstOrDefaultAsync(x => x.StockBatchId == fromBatchId)
            ?? throw new InvalidOperationException($"{part.PartName} : a batch of issue {part.IssueNo} was not found.");

        string inventoryLedger = (from.InventoryLedgerCode ?? string.Empty).Trim();

        if (inventoryLedger.Length == 0)
        {
            inventoryLedger =
                ((await _context.Set<SpareParts>().AsNoTracking()
                    .Where(x => x.SparePartId == part.SparePartId)
                    .Select(x => x.InventoryLedgerCode)
                    .FirstOrDefaultAsync()) ?? string.Empty).Trim();
        }

        if (inventoryLedger.Length == 0)
        {
            throw new InvalidOperationException($"{part.PartName} has no inventory ledger (Product Settings).");
        }

        string receivable = value > 0m ? await ReceivableAsync(claim) : string.Empty;

        DateTime now = DateTime.UtcNow;

        string receiptNo = (await _numberService.NextAsync(VoucherTypes.WarrantyPartsReceipt, stockBranch, date)).VoucherNo;

        string narration = Wp.Limit($"Warranty part received from the manufacturer : claim {claim.ClaimNo} ({claim.CustomerName}), {part.PartName}, ref {reference}, for issue {part.IssueNo}", 300);

        var batch =
            new StockBatches
            {
                BatchNo = Wp.Limit(receiptNo, 40),
                ProductType = SpareType,
                ProductId = from.ProductId,
                ProductCode = from.ProductCode,
                ProductName = from.ProductName,
                InventoryLedgerCode = inventoryLedger,
                SourceType = BatchSourceWarranty,
                SourceId = claim.SalesWarrantyClaimId,
                SourceLineId = part.SalesWarrantyClaimPartId,
                SourceNo = Wp.Limit(receiptNo, 30),
                SourceDate = date,
                SupplierCode = from.SupplierCode,
                BranchId = stockBranch,
                Quantity = quantity,
                UnitCost = Math.Round(value / quantity, 4, MidpointRounding.AwayFromZero),
                TotalValue = value,
                QuantityInTransit = 0m,
                QuantityOnHand = quantity,
                QuantityOut = 0m,
                RemainingValue = value,
                Mrp = from.Mrp,
                SourceVatRate = from.SourceVatRate,
                SourceVatPerUnit = from.SourceVatPerUnit,
                Status = Wp.BatchOnHand,
                CreatedBy = userId,
                CreatedDate = now
            };

        _context.Set<StockBatches>().Add(batch);

        await _context.SaveChangesAsync();

        _context.Set<StockMovements>().Add(
            new StockMovements
            {
                StockBatchId = batch.StockBatchId,
                ProductType = SpareType,
                ProductId = batch.ProductId,
                BranchId = stockBranch,
                WarehouseId = part.IssueWarehouseId,
                Bucket = Wp.BucketOnHand,
                MovementType = MoveWarrantyReceipt,
                QuantityIn = quantity,
                QuantityOut = 0m,
                UnitCost = batch.UnitCost,
                Value = value,
                DocumentType = VoucherTypes.WarrantyPartsReceipt,
                DocumentId = claim.SalesWarrantyClaimId,
                DocumentLineId = part.SalesWarrantyClaimPartId,
                DocumentNo = receiptNo,
                DocumentDate = date,
                IsReversal = false,
                Narration = narration,
                CreatedBy = userId,
                CreatedDate = now
            });

        part.ReceiptNo = receiptNo;

        await _context.SaveChangesAsync();

        // The journal (debit first) : Dr inventory, Cr Warranty Claim
        // Receivable
        if (value > 0m)
        {
            await _postingService.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.WarrantyPartsReceipt,
                    VoucherId = part.SalesWarrantyClaimPartId,
                    VoucherNo = receiptNo,
                    VoucherDate = date,
                    BranchId = stockBranch,
                    ReferenceNo = claim.ClaimNo,
                    Narration = narration,
                    Lines = new List<VoucherPostingLine>
                    {
                        new VoucherPostingLine { GroupNo = 1, LedgerCode = inventoryLedger, Debit = value, Narration = narration },
                        new VoucherPostingLine { GroupNo = 1, LedgerCode = receivable, Credit = value, Narration = narration }
                    }
                },
                userId);
        }
    }

    //-----------------------------------------------------------
    // The manufacturer's own part, received and fitted (owner
    // 2026-12-31) : it is not ours and has no cost, but the Product
    // Ledger must show the piece. Written when the part is fitted :
    // a stock-in on the received day and a stock-out on the fitting
    // day, on one receipt (WPR), at ZERO value, with NO journal. Its
    // batch is closed at once, so the piece that waits for the bike
    // can never be sold, issued to a job or transferred (until it is
    // fitted it shows on Warranty Stock > Received Parts In Hand).
    //-----------------------------------------------------------

    private async Task PassThroughAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part, long userId)
    {
        if (part.ReceiptNo.Length > 0 || part.ReceivedDate == null || part.FittedDate == null)
        {
            return;
        }

        DateOnly received = part.ReceivedDate.Value;

        DateOnly fitted = part.FittedDate.Value;

        // Fails here when the financial year of a date is not open
        await _numberService.ResolvePeriodAsync(claim.BranchId, received);

        await _numberService.ResolvePeriodAsync(claim.BranchId, fitted);

        var warehouse =
            await _context.Set<Warehouses>().AsNoTracking()
                .Where(x => x.BranchId == claim.BranchId && !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.WarehouseId)
                .Select(x => new { x.WarehouseId })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException($"The branch of {claim.ClaimNo} has no active warehouse : the part cannot be shown on the Product Ledger.");

        var item =
            await _context.Set<SpareParts>().AsNoTracking()
                .Where(x => x.SparePartId == part.SparePartId)
                .Select(x => new { x.ProductCode, x.PartNumber, x.PartName, x.InventoryLedgerCode })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException($"{part.PartName} was not found in Spare Parts.");

        // The name as the other batches of the part carry it
        string productName =
            (await _context.Set<StockBatches>().AsNoTracking()
                .Where(x => x.ProductType == SpareType && x.ProductId == part.SparePartId)
                .OrderByDescending(x => x.StockBatchId)
                .Select(x => x.ProductName)
                .FirstOrDefaultAsync())
            ?? $"{item.PartNumber} - {item.PartName}";

        DateTime now = DateTime.UtcNow;

        string receiptNo = (await _numberService.NextAsync(VoucherTypes.WarrantyPartsReceipt, claim.BranchId, received)).VoucherNo;

        string reference = part.ReceivedRef.Length > 0 ? $", ref {part.ReceivedRef}" : string.Empty;

        var batch =
            new StockBatches
            {
                BatchNo = Wp.Limit(receiptNo, 40),
                ProductType = SpareType,
                ProductId = part.SparePartId,
                ProductCode = Wp.Limit(item.ProductCode ?? string.Empty, 40),
                ProductName = Wp.Limit(productName, 250),
                InventoryLedgerCode = (item.InventoryLedgerCode ?? string.Empty).Trim(),
                SourceType = BatchSourceWarranty,
                SourceId = claim.SalesWarrantyClaimId,
                SourceLineId = part.SalesWarrantyClaimPartId,
                SourceNo = Wp.Limit(receiptNo, 30),
                SourceDate = received,
                SupplierCode = string.Empty,
                BranchId = claim.BranchId,
                Quantity = part.Quantity,
                UnitCost = 0m,
                TotalValue = 0m,
                QuantityInTransit = 0m,
                QuantityOnHand = 0m,
                QuantityOut = part.Quantity,
                RemainingValue = 0m,
                Mrp = 0m,
                SourceVatRate = 0m,
                SourceVatPerUnit = 0m,
                Status = Wp.BatchClosed,
                CreatedBy = userId,
                CreatedDate = now
            };

        _context.Set<StockBatches>().Add(batch);

        await _context.SaveChangesAsync();

        StockMovements Row(bool incoming, DateOnly date, string narration) =>
            new StockMovements
            {
                StockBatchId = batch.StockBatchId,
                ProductType = SpareType,
                ProductId = part.SparePartId,
                BranchId = claim.BranchId,
                WarehouseId = warehouse.WarehouseId,
                Bucket = Wp.BucketOnHand,
                MovementType = incoming ? MoveWarrantyReceipt : MoveWarrantyFitted,
                QuantityIn = incoming ? part.Quantity : 0m,
                QuantityOut = incoming ? 0m : part.Quantity,
                UnitCost = 0m,
                Value = 0m,
                DocumentType = VoucherTypes.WarrantyPartsReceipt,
                DocumentId = claim.SalesWarrantyClaimId,
                DocumentLineId = part.SalesWarrantyClaimPartId,
                DocumentNo = receiptNo,
                DocumentDate = date,
                IsReversal = false,
                Narration = Wp.Limit(narration, 300),
                CreatedBy = userId,
                CreatedDate = now
            };

        _context.Set<StockMovements>().Add(
            Row(true, received, $"Warranty part of the manufacturer received : claim {claim.ClaimNo} ({claim.CustomerName}){reference}, no value"));

        _context.Set<StockMovements>().Add(
            Row(false, fitted, $"Warranty part of the manufacturer fitted to the bike : claim {claim.ClaimNo} ({claim.CustomerName}), {claim.ChassisNo}, no value"));

        part.ReceiptNo = receiptNo;

        await _context.SaveChangesAsync();
    }

    // Clear of such a part : its two rows are reversed and its batch
    // is cancelled (nothing was posted, so no journal)
    private async Task PassThroughUndoAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part, long userId)
    {
        if (part.Source != FromManufacturer || part.ReceiptNo.Length == 0)
        {
            return;
        }

        string receiptNo = part.ReceiptNo;

        List<StockMovements> rows =
            await _context.Set<StockMovements>().AsNoTracking()
                .Where(x => x.DocumentType == VoucherTypes.WarrantyPartsReceipt && x.DocumentNo == receiptNo && x.DocumentLineId == part.SalesWarrantyClaimPartId && !x.IsReversal)
                .OrderBy(x => x.StockMovementId)
                .ToListAsync();

        if (rows.Count == 0)
        {
            return;
        }

        DateTime now = DateTime.UtcNow;

        string narration = Wp.Limit($"Entry cleared : claim {claim.ClaimNo}, {part.PartName}, receipt {receiptNo}", 300);

        foreach (StockMovements row in rows)
        {
            _context.Set<StockMovements>().Add(
                new StockMovements
                {
                    StockBatchId = row.StockBatchId,
                    ProductType = row.ProductType,
                    ProductId = row.ProductId,
                    BranchId = row.BranchId,
                    WarehouseId = row.WarehouseId,
                    Bucket = row.Bucket,
                    MovementType = row.MovementType,
                    QuantityIn = row.QuantityOut,
                    QuantityOut = row.QuantityIn,
                    UnitCost = 0m,
                    Value = 0m,
                    DocumentType = row.DocumentType,
                    DocumentId = row.DocumentId,
                    DocumentLineId = row.DocumentLineId,
                    DocumentNo = row.DocumentNo,
                    DocumentDate = row.DocumentDate,
                    IsReversal = true,
                    Narration = narration,
                    CreatedBy = userId,
                    CreatedDate = now
                });
        }

        long[] batchIds = rows.Select(x => x.StockBatchId).Distinct().ToArray();

        foreach (StockBatches batch in await _context.Set<StockBatches>().Where(x => batchIds.Contains(x.StockBatchId)).ToListAsync())
        {
            batch.Status = Wp.BatchCancelled;
            batch.ModifiedBy = userId;
            batch.ModifiedDate = now;
        }

        await _context.SaveChangesAsync();
    }

    //-----------------------------------------------------------
    // Stock back : the whole issue of the part returns to the same
    // batches at the same value, and its journal is reversed
    //-----------------------------------------------------------

    private async Task StockBackAsync(SalesWarrantyClaims claim, SalesWarrantyClaimParts part, DateOnly date, string reason, long userId)
    {
        // the books of the warehouse the issue went out of
        long stockBranch = await StockBranchAsync(claim, part);

        await _numberService.ResolvePeriodAsync(stockBranch, date);

        List<StockAllocations> allocations =
            await _context.Set<StockAllocations>()
                .Where(x => x.DocumentType == VoucherTypes.WarrantyPartsIssue && x.DocumentLineId == part.SalesWarrantyClaimPartId && !x.IsReversed)
                .OrderBy(x => x.StockAllocationId)
                .ToListAsync();

        if (allocations.Count == 0)
        {
            throw new InvalidOperationException($"{part.PartName} : the stock of issue {part.IssueNo} was not found.");
        }

        long[] batchIds = allocations.Select(x => x.StockBatchId).Distinct().ToArray();

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"StockBatches\" WHERE \"StockBatchId\" = ANY({0}) FOR UPDATE",
            batchIds);

        Dictionary<long, StockBatches> batches =
            (await _context.Set<StockBatches>().Where(x => batchIds.Contains(x.StockBatchId)).ToListAsync())
            .ToDictionary(x => x.StockBatchId);

        DateTime now = DateTime.UtcNow;

        string narration = Wp.Limit(reason, 300);

        foreach (StockAllocations allocation in allocations)
        {
            if (!batches.TryGetValue(allocation.StockBatchId, out StockBatches? batch))
            {
                throw new InvalidOperationException($"{part.PartName} : a batch of issue {part.IssueNo} was not found.");
            }

            _context.Set<StockMovements>().Add(
                new StockMovements
                {
                    StockBatchId = batch.StockBatchId,
                    ProductType = SpareType,
                    ProductId = batch.ProductId,
                    BranchId = stockBranch,
                    WarehouseId = part.IssueWarehouseId,
                    Bucket = Wp.BucketOnHand,
                    MovementType = Wp.MoveReturn,
                    QuantityIn = allocation.Quantity,
                    QuantityOut = 0m,
                    UnitCost = batch.UnitCost,
                    Value = allocation.Value,
                    DocumentType = VoucherTypes.WarrantyPartsIssue,
                    DocumentId = claim.SalesWarrantyClaimId,
                    DocumentLineId = part.SalesWarrantyClaimPartId,
                    DocumentNo = part.IssueNo,
                    DocumentDate = date,
                    IsReversal = true,
                    Narration = narration,
                    CreatedBy = userId,
                    CreatedDate = now
                });

            batch.QuantityOnHand += allocation.Quantity;
            batch.QuantityOut -= allocation.Quantity;
            batch.RemainingValue += allocation.Value;

            if (batch.Status == Wp.BatchClosed)
            {
                batch.Status = batch.QuantityInTransit > 0m ? Wp.BatchInTransit : Wp.BatchOnHand;
            }

            batch.ModifiedBy = userId;
            batch.ModifiedDate = now;

            allocation.IsReversed = true;
        }

        await _context.SaveChangesAsync();

        if (part.IssueNo.Length > 0 && await _postingService.IsPostedAsync(part.IssueNo))
        {
            await _postingService.ReverseAsync(part.IssueNo, date, narration, userId);
        }
    }

    //-----------------------------------------------------------
    // Delivery, and the list
    //-----------------------------------------------------------

    public async Task<WarrantySettlementDto> DeliverAsync(Guid publicId, WarrantySettlementStepDto dto, long userId)
    {
        SalesWarrantyClaims claim = await ClaimAsync(publicId);

        if (claim.Status != Processing)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is already {claim.Status}.");
        }

        List<SalesWarrantyClaimParts> parts = await Parts.AsNoTracking().Where(x => x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId).ToListAsync();

        SalesWarrantyClaimParts? open = parts.OrderBy(x => x.LineNo).FirstOrDefault(x => !IsDone(x));

        if (open != null)
        {
            throw new InvalidOperationException(
                open.Action == Replace
                    ? $"{open.PartName} is not fitted yet."
                    : $"{open.PartName} : the {open.Action.ToLowerInvariant()} is not recorded yet.");
        }

        DateOnly? last = parts.Select(x => x.Action == Replace ? x.FittedDate : x.WorkDate).Max();

        DateOnly date = DayOf(dto, "delivery", last ?? claim.ProcessDate, "the day the work was done");

        string note = Ws.Clean(dto.Note, 500, "Note");

        claim.Status = Settled;
        claim.SettledDate = date;
        claim.SettleNote = note;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        bool sales = claim.Kind == WarrantyClaimKinds.Sales;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Settle", sales ? "Sales Warranty Claim Settled" : "Service Warranty Claim Settled",
            (sales
                ? $"{claim.ClaimNo} : work done, bike {claim.ChassisNo} ready for sale on {date:dd-MMM-yyyy}"
                : $"{claim.ClaimNo} : work done and bike delivered on {date:dd-MMM-yyyy}") + (note.Length > 0 ? $" : {note}" : "."), userId);

        await _context.SaveChangesAsync();

        return await FullAsync(claim);
    }

    public async Task RemoveAsync(Guid publicId, long userId)
    {
        SalesWarrantyClaims claim = await ClaimAsync(publicId);

        if (claim.Status != Processing)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} : it cannot be taken out of the settlement.");
        }

        if (await Parts.AsNoTracking().AnyAsync(x => x.SalesWarrantyClaimId == claim.SalesWarrantyClaimId
                                                    && (x.Source != "" || x.WorkDate != null || x.DefectiveStatus != "")))
        {
            throw new InvalidOperationException($"{claim.ClaimNo} : work is already recorded on its parts. Clear the entries first.");
        }

        claim.Status = Approved;
        claim.SettlementRemoved = true;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Delete", "Warranty Settlement Deleted",
            $"{claim.ClaimNo} : taken out of Warranty Settlement, the claim is Approved again.", userId);

        await _context.SaveChangesAsync();
    }

    public async Task<string?> RestoreAsync(long userId)
    {
        SalesWarrantyClaims? claim =
            await Claims
                .Where(x => !x.IsDeleted && x.SettlementRemoved && x.Status == Approved)
                .OrderByDescending(x => x.ModifiedDate)
                .FirstOrDefaultAsync();

        if (claim == null)
        {
            return null;
        }

        claim.Status = Processing;
        claim.SettlementRemoved = false;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.SalesWarrantyClaimId, "Restore", "Warranty Settlement Restored",
            $"{claim.ClaimNo} : back in Warranty Settlement.", userId);

        await _context.SaveChangesAsync();

        return claim.ClaimNo;
    }
}
