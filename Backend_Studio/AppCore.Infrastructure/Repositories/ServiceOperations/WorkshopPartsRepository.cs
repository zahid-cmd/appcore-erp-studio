//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.HumanResourceManangement.EmployeeManagement;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Domain.Platform.Inventory;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// What the parts documents and the job cards share (hand-written
// pages, 2026-11-16; NEVER run Code Sync for them; tables made by
// ServiceOperations_Parts_Engine.sql)
//===============================================================

internal static class Wp
{
    //-----------------------------------------------------------
    // Requisition statuses
    //-----------------------------------------------------------

    public const string Open = "Open";

    public const string PartlyIssued = "Partly Issued";

    public const string Issued = "Issued";

    // The rest is not needed any more
    public const string Closed = "Closed";

    public const string Cancelled = "Cancelled";

    // Still waiting for parts
    public static readonly string[] Waiting = { Open, PartlyIssued };

    public const string Posted = "Posted";

    //-----------------------------------------------------------
    // Items : the kinds of the job card and the product types of
    // the stock ledger (lubricants are spare parts there)
    //-----------------------------------------------------------

    public const string SparePart = "SparePart";

    public const string Accessory = "Accessory";

    public static string ProductType(string kind) =>
        kind == Accessory ? "AC" : "SP";

    //-----------------------------------------------------------
    // Stock ledger words (as the sales invoices write them)
    //-----------------------------------------------------------

    public const string BucketOnHand = "OnHand";

    public const string BatchOnHand = "OnHand";

    public const string BatchClosed = "Closed";

    public const string BatchInTransit = "InTransit";

    public const string BatchCancelled = "Cancelled";

    public const string MoveIssue = "PartsIssue";

    public const string MoveReturn = "PartsReturn";

    public const string PurposeWip = "WORKSHOP-WIP";

    public static string Qty(decimal value) => value.ToString("0.##");

    public static string Limit(string? value, int max)
    {
        string text = (value ?? string.Empty).Trim();

        return text.Length > max ? text.Substring(0, max) : text;
    }

    // Parts issued to a job card and not returned (quantity)
    public static async Task<decimal> NetIssuedAsync(AppDbContext context, long jobCardId)
    {
        List<long> issueIds =
            await context.Set<PartsIssues>().AsNoTracking().Where(x => x.JobCardId == jobCardId).Select(x => x.PartsIssueId).ToListAsync();

        if (issueIds.Count == 0)
        {
            return 0m;
        }

        return await context.Set<PartsIssueLines>().AsNoTracking()
            .Where(x => issueIds.Contains(x.PartsIssueId))
            .SumAsync(x => x.Quantity - x.ReturnedQuantity);
    }

    // The same, part by part : "Kind:Id" -> issued less returned
    public static async Task<Dictionary<string, decimal>> IssuedByItemAsync(AppDbContext context, long jobCardId)
    {
        List<long> issueIds =
            await context.Set<PartsIssues>().AsNoTracking().Where(x => x.JobCardId == jobCardId).Select(x => x.PartsIssueId).ToListAsync();

        if (issueIds.Count == 0)
        {
            return new Dictionary<string, decimal>();
        }

        return (await context.Set<PartsIssueLines>().AsNoTracking()
                .Where(x => issueIds.Contains(x.PartsIssueId))
                .GroupBy(x => new { x.ItemKind, x.ItemId })
                .Select(g => new { g.Key.ItemKind, g.Key.ItemId, Quantity = g.Sum(x => x.Quantity - x.ReturnedQuantity) })
                .ToListAsync())
            .ToDictionary(x => $"{x.ItemKind}:{x.ItemId}", x => x.Quantity);
    }

    // What came back of each part of the job by Parts Returns (the
    // job card shows it in its own column, owner 2026-12-09)
    public static async Task<Dictionary<string, decimal>> ReturnedByItemAsync(AppDbContext context, long jobCardId)
    {
        List<long> issueIds =
            await context.Set<PartsIssues>().AsNoTracking().Where(x => x.JobCardId == jobCardId).Select(x => x.PartsIssueId).ToListAsync();

        if (issueIds.Count == 0)
        {
            return new Dictionary<string, decimal>();
        }

        return (await context.Set<PartsIssueLines>().AsNoTracking()
                .Where(x => issueIds.Contains(x.PartsIssueId) && x.ReturnedQuantity > 0)
                .GroupBy(x => new { x.ItemKind, x.ItemId })
                .Select(g => new { g.Key.ItemKind, g.Key.ItemId, Quantity = g.Sum(x => x.ReturnedQuantity) })
                .ToListAsync())
            .ToDictionary(x => $"{x.ItemKind}:{x.ItemId}", x => x.Quantity);
    }
}


//===============================================================
// Parts Requisitions, Parts Issues, Parts Returns, Parts Back-
// Orders
//
// Stock : exactly as the sales invoices move it. One batch per
// purchase line with its cost; a warehouse's stock is the sum of
// its OnHand movements. An issue takes the oldest batches first
// (FIFO), writes a movement and an allocation per batch slice and
// lowers the batch; a return puts the quantity back into the
// slices the issue took, at their cost.
//
// Accounting : through the voucher posting engine, under the
// number of the document (WPI / WPR).
//   Issue  : Dr Workshop WIP        Cr inventory (FIFO cost)
//   Return : Dr inventory           Cr Workshop WIP
// Workshop WIP : the ledger of Posting Setup (WORKSHOP-WIP) when
// one is selected, else the WIP ledger of the item.
//===============================================================

public class WorkshopPartsRepository
    : IWorkshopPartsRepository
{
    // The number a requisition would get (nothing is taken); a
    // text when no open financial year covers the date
    private async Task<string> PeekRequisitionNoAsync(long branchId, DateOnly date)
    {
        try
        {
            return (await _numberService.PeekAsync(VoucherTypes.PartsRequisition, branchId, date)).VoucherNo;
        }
        catch (InvalidOperationException)
        {
            return "Given when it is saved";
        }
    }

    private const string RequisitionEntity = "PartsRequisitions";

    private const string IssueEntity = "PartsIssues";

    private const string ReturnEntity = "PartsReturns";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numberService;

    private readonly IVoucherPostingService _postingService;

    public WorkshopPartsRepository(
        AppDbContext context,
        IVoucherNumberService numberService,
        IVoucherPostingService postingService)
    {
        _context = context;
        _numberService = numberService;
        _postingService = postingService;
    }

    private DbSet<JobCards> Cards => _context.Set<JobCards>();

    private DbSet<PartsRequisitions> Requisitions => _context.Set<PartsRequisitions>();

    private DbSet<PartsRequisitionLines> RequisitionLines => _context.Set<PartsRequisitionLines>();

    private DbSet<PartsIssues> Issues => _context.Set<PartsIssues>();

    private DbSet<PartsIssueLines> IssueLines => _context.Set<PartsIssueLines>();

    private DbSet<PartsReturns> Returns => _context.Set<PartsReturns>();

    private DbSet<PartsReturnLines> ReturnLines => _context.Set<PartsReturnLines>();


    //===========================================================
    // Items (spare parts, lubricants, accessories)
    //===========================================================

    private sealed class Item
    {
        public string Kind { get; init; } = string.Empty;

        public long Id { get; init; }

        public string Code { get; init; } = string.Empty;

        public string Name { get; init; } = string.Empty;

        public string InventoryLedgerCode { get; init; } = string.Empty;

        public string WipLedgerCode { get; init; } = string.Empty;

        public bool IsActive { get; init; }
    }

    private static string Key(string kind, long id) => $"{kind}:{id}";

    private async Task<Dictionary<string, Item>> ItemsAsync(IEnumerable<PartsLineDto> lines)
    {
        List<long> spareIds = lines.Where(x => x.ItemKind == Wp.SparePart).Select(x => x.ItemId).Distinct().ToList();
        List<long> accessoryIds = lines.Where(x => x.ItemKind == Wp.Accessory).Select(x => x.ItemId).Distinct().ToList();

        var items = new Dictionary<string, Item>();

        if (spareIds.Count > 0)
        {
            foreach (var x in await _context.Set<SpareParts>().AsNoTracking()
                         .Where(x => spareIds.Contains(x.SparePartId) && !x.IsDeleted)
                         .Select(x => new { x.SparePartId, x.PartNumber, x.ProductCode, x.PartName, x.InventoryLedgerCode, x.WipLedgerCode, x.IsActive })
                         .ToListAsync())
            {
                items[Key(Wp.SparePart, x.SparePartId)] =
                    new Item
                    {
                        Kind = Wp.SparePart,
                        Id = x.SparePartId,
                        Code = Wp.Limit(string.IsNullOrWhiteSpace(x.PartNumber) ? x.ProductCode : x.PartNumber, 40),
                        Name = Wp.Limit(x.PartName, 200),
                        InventoryLedgerCode = (x.InventoryLedgerCode ?? string.Empty).Trim(),
                        WipLedgerCode = (x.WipLedgerCode ?? string.Empty).Trim(),
                        IsActive = x.IsActive
                    };
            }
        }

        if (accessoryIds.Count > 0)
        {
            foreach (var x in await _context.Set<Accessories>().AsNoTracking()
                         .Where(x => accessoryIds.Contains(x.AccessoryId) && !x.IsDeleted)
                         .Select(x => new { x.AccessoryId, x.PartNumber, x.ProductCode, x.AccessoryName, x.InventoryLedgerCode, x.WipLedgerCode, x.IsActive })
                         .ToListAsync())
            {
                items[Key(Wp.Accessory, x.AccessoryId)] =
                    new Item
                    {
                        Kind = Wp.Accessory,
                        Id = x.AccessoryId,
                        Code = Wp.Limit(string.IsNullOrWhiteSpace(x.PartNumber) ? x.ProductCode : x.PartNumber, 40),
                        Name = Wp.Limit(x.AccessoryName, 200),
                        InventoryLedgerCode = (x.InventoryLedgerCode ?? string.Empty).Trim(),
                        WipLedgerCode = (x.WipLedgerCode ?? string.Empty).Trim(),
                        IsActive = x.IsActive
                    };
            }
        }

        return items;
    }

    // The parts of a document belong to business lines the service
    // center runs (Business Configuration)
    private async Task CheckBusinessLinesAsync(long branchId, List<PartsLineDto> lines)
    {
        HashSet<string> own = await Ws.BranchLinesAsync(_context, branchId);

        foreach (string line in lines.Select(x => Ws.PartLine(x.ItemKind)).Distinct())
        {
            if (!own.Contains(line))
            {
                throw new InvalidOperationException($"{line} is not a business line of this service center (Settings > Business Configuration) : remove those lines.");
            }
        }
    }

    // The lines of a document as they are sent : every line a known
    // item, a quantity, no item twice
    private async Task<Dictionary<string, Item>> CheckLinesAsync(List<PartsLineDto> lines)
    {
        if (lines.Count == 0)
        {
            throw new InvalidOperationException("Put one part on the document at least.");
        }

        foreach (PartsLineDto line in lines)
        {
            line.ItemKind = (line.ItemKind ?? string.Empty).Trim();

            if (line.ItemKind != Wp.SparePart && line.ItemKind != Wp.Accessory)
            {
                throw new InvalidOperationException("Only spare parts, lubricants and accessories of the product lists can be on a parts document.");
            }

            line.Quantity = Ws.Round(line.Quantity);
        }

        Dictionary<string, Item> items = await ItemsAsync(lines);

        var seen = new HashSet<string>();

        foreach (PartsLineDto line in lines)
        {
            string key = Key(line.ItemKind, line.ItemId);

            if (!items.TryGetValue(key, out Item? item))
            {
                throw new InvalidOperationException("A part of the document was not found in the product lists.");
            }

            if (line.Quantity <= 0)
            {
                throw new InvalidOperationException($"{item.Name} : give the quantity.");
            }

            if (!seen.Add(key))
            {
                throw new InvalidOperationException($"{item.Name} is on the document twice : put it on one line.");
            }
        }

        return items;
    }


    //===========================================================
    // Names
    //===========================================================

    private sealed class Names
    {
        public Dictionary<long, string> Branches { get; init; } = new();

        public Dictionary<long, string> Warehouses { get; init; } = new();

        public Dictionary<long, string> Employees { get; init; } = new();

        // technician id : the employee's name
        public Dictionary<long, string> Technicians { get; init; } = new();

        public Dictionary<long, JobCards> Cards { get; init; } = new();

        public static string Of(Dictionary<long, string> names, long? id) =>
            id != null && names.TryGetValue(id.Value, out string? name) ? name : string.Empty;
    }

    private static List<WsLookupDto> IssuedToPeople(List<WsLookupDto> people) =>
        people.Any(x => x.CanTechnician) ? people.Where(x => x.CanTechnician).ToList() : people;

    private async Task<Names> NamesAsync(IEnumerable<long> cardIds)
    {
        List<long> ids = cardIds.Distinct().ToList();

        Dictionary<long, string> employees =
            (await _context.Set<HrEmployees>().AsNoTracking().Select(x => new { x.EmployeeId, x.FullName }).ToListAsync())
            .ToDictionary(x => x.EmployeeId, x => x.FullName);

        return new Names
        {
            Branches = await Ws.BranchNamesAsync(_context),
            Warehouses =
                (await _context.Set<Warehouses>().AsNoTracking().Select(x => new { x.WarehouseId, x.WarehouseName }).ToListAsync())
                .ToDictionary(x => x.WarehouseId, x => x.WarehouseName),
            Employees = employees,
            Technicians =
                (await _context.Set<WorkshopTechnicians>().AsNoTracking().Select(x => new { x.WorkshopTechnicianId, x.EmployeeId, x.Code }).ToListAsync())
                .ToDictionary(x => x.WorkshopTechnicianId, x => employees.TryGetValue(x.EmployeeId, out string? name) ? name : x.Code),
            Cards =
                (await Cards.AsNoTracking().Where(x => ids.Contains(x.JobCardId)).ToListAsync())
                .ToDictionary(x => x.JobCardId)
        };
    }

    private static void FillCard(PartsDocumentDto dto, long jobCardId, Names names)
    {
        if (!names.Cards.TryGetValue(jobCardId, out JobCards? card))
        {
            return;
        }

        dto.JobCardPublicId = card.PublicId;
        dto.JobCardNo = card.JobCardNo;
        dto.JobCardStatus = card.Status;
        dto.CustomerName = card.CustomerName;
        dto.Mobile = card.Mobile;
        dto.ModelName = card.ModelName;
        dto.BikeNo = card.RegistrationNo.Length > 0 ? card.RegistrationNo : card.ChassisNo;
    }

    private static string CardText(JobCards x) =>
        string.Join("  |  ", new[] { x.JobCardNo, x.CustomerName, x.ModelName, x.RegistrationNo.Length > 0 ? x.RegistrationNo : x.ChassisNo }.Where(v => !string.IsNullOrWhiteSpace(v)));


    //===========================================================
    // Lookups
    //===========================================================

    public async Task<PartsLookupsDto> GetLookupsAsync()
    {
        List<JobCards> cards =
            await Cards.AsNoTracking()
                .Where(x => !x.IsDeleted && Ws.Workable.Contains(x.Status))
                .OrderByDescending(x => x.JobCardId)
                .ToListAsync();

        Dictionary<long, JobCards> allCards =
            (await Cards.AsNoTracking().Where(x => !x.IsDeleted).Select(x => new JobCards { JobCardId = x.JobCardId, PublicId = x.PublicId, JobCardNo = x.JobCardNo, CustomerName = x.CustomerName, Status = x.Status }).ToListAsync())
            .ToDictionary(x => x.JobCardId);

        List<PartsRequisitions> requisitions =
            await Requisitions.AsNoTracking()
                .Where(x => !x.IsDeleted && Wp.Waiting.Contains(x.Status))
                .OrderByDescending(x => x.PartsRequisitionId)
                .ToListAsync();

        // Issues something can still come back of (the job is not
        // invoiced yet)
        List<long> returnable =
            await IssueLines.AsNoTracking()
                .Where(x => x.Quantity > x.ReturnedQuantity)
                .Select(x => x.PartsIssueId)
                .Distinct()
                .ToListAsync();

        List<PartsIssues> issues =
            await Issues.AsNoTracking()
                .Where(x => returnable.Contains(x.PartsIssueId))
                .OrderByDescending(x => x.PartsIssueId)
                .ToListAsync();

        Dictionary<long, string> employees =
            (await _context.Set<HrEmployees>().AsNoTracking().Select(x => new { x.EmployeeId, x.FullName }).ToListAsync())
            .ToDictionary(x => x.EmployeeId, x => x.FullName);

        return new PartsLookupsDto
        {
            Today = HrCalendar.Day(HrCalendar.Today()),
            NextRequisitionNo = "Given when it is saved",
            JobCards =
                cards.Select(x => new PartsOptionDto { PublicId = x.PublicId, No = x.JobCardNo, Text = CardText(x), BranchId = x.BranchId, JobCardPublicId = x.PublicId }).ToList(),
            Requisitions =
                requisitions
                    .Where(x => allCards.TryGetValue(x.JobCardId, out JobCards? card) && Ws.Workable.Contains(card.Status))
                    .Select(x => new PartsOptionDto
                    {
                        PublicId = x.PublicId,
                        No = x.RequisitionNo,
                        Text = $"{x.RequisitionNo}  |  {allCards[x.JobCardId].JobCardNo}  |  {allCards[x.JobCardId].CustomerName}  |  {x.Status}",
                        BranchId = x.BranchId,
                        JobCardPublicId = allCards[x.JobCardId].PublicId
                    })
                    .ToList(),
            Issues =
                issues
                    .Where(x => allCards.TryGetValue(x.JobCardId, out JobCards? card) && card.Status != Ws.Invoiced && card.Status != Ws.Delivered)
                    .Select(x => new PartsOptionDto
                    {
                        PublicId = x.PublicId,
                        No = x.IssueNo,
                        Text = $"{x.IssueNo}  |  {allCards[x.JobCardId].JobCardNo}  |  {allCards[x.JobCardId].CustomerName}",
                        BranchId = x.BranchId,
                        JobCardPublicId = allCards[x.JobCardId].PublicId
                    })
                    .ToList(),
            Warehouses =
                await _context.Set<Warehouses>().AsNoTracking()
                    .Where(x => !x.IsDeleted && x.IsActive)
                    .OrderByDescending(x => x.IsDefault).ThenBy(x => x.WarehouseName)
                    .Select(x => new WsLookupDto { Id = x.WarehouseId, Code = x.WarehouseCode, Name = x.WarehouseName, BranchId = x.BranchId })
                    .ToListAsync(),
            Employees = await Ws.EmployeesAsync(_context),
            Technicians =
                (await _context.Set<WorkshopTechnicians>().AsNoTracking()
                    .Where(x => !x.IsDeleted && x.IsActive)
                    .OrderBy(x => x.Code)
                    .ToListAsync())
                .Select(x => new WsLookupDto
                {
                    Id = x.WorkshopTechnicianId,
                    Code = x.Code,
                    Name = employees.TryGetValue(x.EmployeeId, out string? name) ? name : x.Code,
                    BranchId = x.BranchId
                })
                .ToList(),
            IssueWithoutRequisition = (await Ws.SwitchesAsync(_context)).IssueWithoutRequisition
        };
    }

    // What a warehouse holds now, item by item
    public async Task<List<PartsStockDto>> GetStockAsync(long warehouseId)
    {
        var sums =
            await _context.Set<StockMovements>().AsNoTracking()
                .Where(x => x.Bucket == Wp.BucketOnHand && x.WarehouseId == warehouseId && (x.ProductType == "SP" || x.ProductType == "AC"))
                .GroupBy(x => new { x.ProductType, x.ProductId })
                .Select(g => new { g.Key.ProductType, g.Key.ProductId, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync();

        return sums
            .Where(x => x.Quantity > 0)
            .Select(x => new PartsStockDto { ItemKind = x.ProductType == "AC" ? Wp.Accessory : Wp.SparePart, ItemId = x.ProductId, OnHand = x.Quantity })
            .ToList();
    }

    private async Task<JobCards> OpenCardAsync(Guid jobCardPublicId, string what)
    {
        JobCards card =
            await Cards.FirstOrDefaultAsync(x => x.PublicId == jobCardPublicId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Pick the job card.");

        // The stages go in order : parts for an assigned card only
        if (!Ws.Workable.Contains(card.Status))
        {
            throw new InvalidOperationException(card.Status == Ws.Open ? Ws.NotWorkable(card.JobCardNo, card.Status) : $"{card.JobCardNo} is {card.Status} : {what}.");
        }

        return card;
    }


    //===========================================================
    // Parts Requisitions
    //===========================================================

    private static List<string> NextOf(string status) =>
        status switch
        {
            Wp.Open => new List<string> { Wp.Cancelled },
            Wp.PartlyIssued => new List<string> { Wp.Closed },
            _ => new List<string>()
        };

    private static PartsDocumentDto Head(PartsRequisitions x, Names names)
    {
        var dto =
            new PartsDocumentDto
            {
                Id = x.PartsRequisitionId,
                PublicId = x.PublicId,
                DocumentNo = x.RequisitionNo,
                DocumentDate = HrCalendar.Day(x.RequisitionDate),
                BranchId = x.BranchId,
                BranchName = Names.Of(names.Branches, x.BranchId),
                PersonId = x.RequestedByEmployeeId,
                PersonName = Names.Of(names.Employees, x.RequestedByEmployeeId),
                Status = x.Status,
                Remarks = x.Remarks,
                CanEdit = x.Status == Wp.Open,
                NextStatuses = NextOf(x.Status)
            };

        FillCard(dto, x.JobCardId, names);

        return dto;
    }

    public async Task<List<PartsDocumentDto>> GetRequisitionsAsync()
    {
        List<PartsRequisitions> rows =
            await Requisitions.AsNoTracking().Where(x => !x.IsDeleted).OrderByDescending(x => x.PartsRequisitionId).ToListAsync();

        Names names = await NamesAsync(rows.Select(x => x.JobCardId));

        var totals =
            (await RequisitionLines.AsNoTracking()
                .GroupBy(x => x.PartsRequisitionId)
                .Select(g => new { g.Key, Quantity = g.Sum(x => x.Quantity) })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Quantity);

        return rows
            .Select(x =>
            {
                PartsDocumentDto dto = Head(x, names);

                dto.TotalQuantity = totals.TryGetValue(x.PartsRequisitionId, out decimal quantity) ? quantity : 0m;

                return dto;
            })
            .ToList();
    }

    private async Task<PartsDocumentDto> FullAsync(PartsRequisitions requisition)
    {
        PartsDocumentDto dto = Head(requisition, await NamesAsync(new[] { requisition.JobCardId }));

        dto.Lines =
            (await RequisitionLines.AsNoTracking()
                .Where(x => x.PartsRequisitionId == requisition.PartsRequisitionId)
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .Select(x => new PartsLineDto
            {
                LineId = x.PartsRequisitionLineId,
                ItemKind = x.ItemKind,
                ItemId = x.ItemId,
                ItemCode = x.ItemCode,
                ItemName = x.ItemName,
                Quantity = x.Quantity,
                IssuedQuantity = x.IssuedQuantity,
                Note = x.Note
            })
            .ToList();

        dto.TotalQuantity = dto.Lines.Sum(x => x.Quantity);

        return dto;
    }

    public async Task<PartsDocumentDto> GetRequisitionAsync(Guid publicId)
    {
        PartsRequisitions requisition =
            await Requisitions.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The requisition was not found.");

        return await FullAsync(requisition);
    }

    // A new requisition, not saved yet : the parts the job card
    // needs that no requisition asked for yet
    public async Task<PartsDocumentDto> GetRequisitionDraftAsync(Guid jobCardPublicId)
    {
        JobCards card = await OpenCardAsync(jobCardPublicId, "parts cannot be asked for it");

        var names = await NamesAsync(new[] { card.JobCardId });

        var dto =
            new PartsDocumentDto
            {
                DocumentNo = await PeekRequisitionNoAsync(card.BranchId, HrCalendar.Today()),
                DocumentDate = HrCalendar.Day(HrCalendar.Today()),
                BranchId = card.BranchId,
                BranchName = Names.Of(names.Branches, card.BranchId),
                Status = Wp.Open,
                CanEdit = true
            };

        FillCard(dto, card.JobCardId, names);

        // What live requisitions of the card ask for already
        List<long> liveIds =
            await Requisitions.AsNoTracking()
                .Where(x => x.JobCardId == card.JobCardId && !x.IsDeleted && x.Status != Wp.Cancelled)
                .Select(x => x.PartsRequisitionId)
                .ToListAsync();

        var asked =
            (await RequisitionLines.AsNoTracking().Where(x => liveIds.Contains(x.PartsRequisitionId)).ToListAsync())
            .GroupBy(x => Key(x.ItemKind, x.ItemId))
            .ToDictionary(x => x.Key, x => x.Sum(y => y.Quantity));

        foreach (JobCardParts part in await _context.Set<JobCardParts>().AsNoTracking().Where(x => x.JobCardId == card.JobCardId).OrderBy(x => x.LineNo).ToListAsync())
        {
            if (part.ItemId == null || (part.ItemKind != Wp.SparePart && part.ItemKind != Wp.Accessory))
            {
                continue;
            }

            decimal left = part.Quantity - (asked.TryGetValue(Key(part.ItemKind, part.ItemId.Value), out decimal done) ? done : 0m);

            if (left <= 0)
            {
                continue;
            }

            dto.Lines.Add(
                new PartsLineDto
                {
                    ItemKind = part.ItemKind,
                    ItemId = part.ItemId.Value,
                    ItemCode = part.ItemCode,
                    ItemName = part.ItemName,
                    Quantity = left,
                    Note = part.Note
                });
        }

        dto.TotalQuantity = dto.Lines.Sum(x => x.Quantity);

        return dto;
    }

    public async Task<PartsDocumentDto> SaveRequisitionAsync(Guid? publicId, SavePartsRequisitionDto dto, long userId)
    {
        DateOnly date =
            HrCalendar.ParseDay(dto.RequisitionDate)
            ?? throw new InvalidOperationException("Give the date of the requisition.");

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException("The date of a requisition cannot be in the future.");
        }

        if (dto.RequestedByEmployeeId != null
            && !await _context.Set<HrEmployees>().AsNoTracking().AnyAsync(x => x.EmployeeId == dto.RequestedByEmployeeId))
        {
            throw new InvalidOperationException("The employee who asks was not found.");
        }

        List<PartsLineDto> lines = dto.Lines ?? new();

        Dictionary<string, Item> items = await CheckLinesAsync(lines);

        PartsRequisitions entity;

        if (publicId == null)
        {
            JobCards card = await OpenCardAsync(dto.JobCardPublicId, "parts cannot be asked for it");

            entity =
                new PartsRequisitions
                {
                    RequisitionNo = string.Empty,
                    BranchId = card.BranchId,
                    JobCardId = card.JobCardId,
                    Status = Wp.Open,
                    StatusDate = DateTime.UtcNow,
                    IsDeleted = false,
                    CreatedBy = userId,
                    CreatedDate = DateTime.UtcNow
                };
        }
        else
        {
            entity =
                await Requisitions.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
                ?? throw new KeyNotFoundException("The requisition was not found.");

            if (entity.Status != Wp.Open)
            {
                throw new InvalidOperationException($"{entity.RequisitionNo} is {entity.Status} : it cannot be changed. Make another requisition for more parts.");
            }

            entity.ModifiedBy = userId;
            entity.ModifiedDate = DateTime.UtcNow;
        }

        await CheckBusinessLinesAsync(entity.BranchId, lines);

        entity.RequisitionDate = date;
        entity.RequestedByEmployeeId = dto.RequestedByEmployeeId;
        entity.Remarks = Ws.Clean(dto.Remarks, 500, "Remarks");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        bool isNew = publicId == null;

        if (isNew)
        {
            entity.RequisitionNo = (await _numberService.NextAsync(VoucherTypes.PartsRequisition, entity.BranchId, date)).VoucherNo;

            Requisitions.Add(entity);
        }

        await _context.SaveChangesAsync();

        long id = entity.PartsRequisitionId;

        if (!isNew)
        {
            RequisitionLines.RemoveRange(await RequisitionLines.Where(x => x.PartsRequisitionId == id).ToListAsync());
        }

        int lineNo = 0;

        foreach (PartsLineDto line in lines)
        {
            Item item = items[Key(line.ItemKind, line.ItemId)];

            RequisitionLines.Add(
                new PartsRequisitionLines
                {
                    PartsRequisitionId = id,
                    LineNo = ++lineNo,
                    ItemKind = item.Kind,
                    ItemId = item.Id,
                    ItemCode = item.Code,
                    ItemName = item.Name,
                    Quantity = line.Quantity,
                    IssuedQuantity = 0m,
                    Note = Ws.Clean(line.Note, 200, "Note")
                });
        }

        Ws.AddHistory(_context, RequisitionEntity, id, isNew ? "Create" : "Update", isNew ? "Parts Requisition Created" : "Parts Requisition Updated", $"{entity.RequisitionNo} : {lines.Count} part(s), quantity {Wp.Qty(lines.Sum(x => x.Quantity))}.", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await FullAsync(entity);
    }

    // Cancelled (nothing issued) / Closed (the rest is not needed)
    public async Task<PartsDocumentDto> ChangeRequisitionStatusAsync(Guid publicId, PartsStatusChangeDto dto, long userId)
    {
        PartsRequisitions entity =
            await Requisitions.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The requisition was not found.");

        string status = (dto.Status ?? string.Empty).Trim();

        if (!NextOf(entity.Status).Contains(status))
        {
            throw new InvalidOperationException($"{entity.RequisitionNo} is {entity.Status} : it cannot be made {(status.Length > 0 ? status : "that")}.");
        }

        entity.Status = status;
        entity.StatusDate = DateTime.UtcNow;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, RequisitionEntity, entity.PartsRequisitionId, "Status", $"Parts Requisition {status}", $"{entity.RequisitionNo} is {status}.", userId);

        await _context.SaveChangesAsync();

        return await FullAsync(entity);
    }

    // After an issue or a return : what the requisition still waits for
    private static void SetRequisitionStatus(PartsRequisitions requisition, List<PartsRequisitionLines> lines, long userId)
    {
        if (requisition.Status is Wp.Cancelled or Wp.Closed)
        {
            return;
        }

        string status =
            lines.All(x => x.IssuedQuantity >= x.Quantity) ? Wp.Issued
            : lines.Any(x => x.IssuedQuantity > 0) ? Wp.PartlyIssued
            : Wp.Open;

        if (status != requisition.Status)
        {
            requisition.Status = status;
            requisition.StatusDate = DateTime.UtcNow;
            requisition.ModifiedBy = userId;
            requisition.ModifiedDate = DateTime.UtcNow;
        }
    }


    //===========================================================
    // Parts Issues
    //===========================================================

    private static PartsDocumentDto Head(PartsIssues x, Names names, Dictionary<long, PartsRequisitions> requisitions)
    {
        var dto =
            new PartsDocumentDto
            {
                Id = x.PartsIssueId,
                PublicId = x.PublicId,
                DocumentNo = x.IssueNo,
                MisNo = x.MisNo,
                DocumentDate = HrCalendar.Day(x.IssueDate),
                BranchId = x.BranchId,
                BranchName = Names.Of(names.Branches, x.BranchId),
                WarehouseId = x.WarehouseId,
                WarehouseName = Names.Of(names.Warehouses, x.WarehouseId),
                PersonId = x.IssuedToEmployeeId ?? x.WorkshopTechnicianId,
                PersonName = x.IssuedToEmployeeId != null
                    ? Names.Of(names.Employees, x.IssuedToEmployeeId)
                    : Names.Of(names.Technicians, x.WorkshopTechnicianId),
                Status = x.Status,
                TotalCost = x.TotalCost,
                Remarks = x.Remarks
            };

        if (x.PartsRequisitionId != null && requisitions.TryGetValue(x.PartsRequisitionId.Value, out PartsRequisitions? requisition))
        {
            dto.SourcePublicId = requisition.PublicId;
            dto.SourceNo = requisition.RequisitionNo;
        }

        FillCard(dto, x.JobCardId, names);

        return dto;
    }

    private async Task<Dictionary<long, PartsRequisitions>> RequisitionsOfAsync(IEnumerable<PartsIssues> issues)
    {
        List<long> ids = issues.Where(x => x.PartsRequisitionId != null).Select(x => x.PartsRequisitionId!.Value).Distinct().ToList();

        return ids.Count == 0
            ? new Dictionary<long, PartsRequisitions>()
            : (await Requisitions.AsNoTracking().Where(x => ids.Contains(x.PartsRequisitionId)).ToListAsync()).ToDictionary(x => x.PartsRequisitionId);
    }

    public async Task<List<PartsDocumentDto>> GetIssuesAsync()
    {
        List<PartsIssues> rows = await Issues.AsNoTracking().OrderByDescending(x => x.PartsIssueId).ToListAsync();

        Names names = await NamesAsync(rows.Select(x => x.JobCardId));

        Dictionary<long, PartsRequisitions> requisitions = await RequisitionsOfAsync(rows);

        var totals =
            (await IssueLines.AsNoTracking()
                .GroupBy(x => x.PartsIssueId)
                .Select(g => new { g.Key, Quantity = g.Sum(x => x.Quantity), Returned = g.Sum(x => x.ReturnedQuantity) })
                .ToListAsync())
            .ToDictionary(x => x.Key);

        return rows
            .Select(x =>
            {
                PartsDocumentDto dto = Head(x, names, requisitions);

                if (totals.TryGetValue(x.PartsIssueId, out var total))
                {
                    dto.TotalQuantity = total.Quantity;
                    dto.CanReturn = total.Quantity > total.Returned && dto.JobCardStatus != Ws.Invoiced && dto.JobCardStatus != Ws.Delivered;
                }

                return dto;
            })
            .ToList();
    }

    private async Task<PartsDocumentDto> FullAsync(PartsIssues issue)
    {
        PartsDocumentDto dto = Head(issue, await NamesAsync(new[] { issue.JobCardId }), await RequisitionsOfAsync(new[] { issue }));

        dto.Lines =
            (await IssueLines.AsNoTracking().Where(x => x.PartsIssueId == issue.PartsIssueId).OrderBy(x => x.LineNo).ToListAsync())
            .Select(x => new PartsLineDto
            {
                LineId = x.PartsIssueLineId,
                SourceLineId = x.PartsRequisitionLineId,
                ItemKind = x.ItemKind,
                ItemId = x.ItemId,
                ItemCode = x.ItemCode,
                ItemName = x.ItemName,
                Quantity = x.Quantity,
                ReturnedQuantity = x.ReturnedQuantity,
                Cost = x.Cost,
                Note = x.Note
            })
            .ToList();

        dto.TotalQuantity = dto.Lines.Sum(x => x.Quantity);
        dto.CanReturn = dto.Lines.Any(x => x.Quantity > x.ReturnedQuantity) && dto.JobCardStatus != Ws.Invoiced && dto.JobCardStatus != Ws.Delivered;

        return dto;
    }

    public async Task<PartsDocumentDto> GetIssueAsync(Guid publicId)
    {
        PartsIssues issue =
            await Issues.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The parts issue was not found.");

        return await FullAsync(issue);
    }

    // A batch with what the warehouse holds of it
    private sealed class Held
    {
        public StockBatches Batch { get; init; } = null!;

        public decimal OnHand { get; set; }
    }

    // The batches of the items in the warehouse, oldest first
    // (tracked : they are changed). The caller locked them.
    private async Task<Dictionary<long, List<Held>>> FifoAsync(string productType, long warehouseId, List<long> productIds)
    {
        var sums =
            await _context.Set<StockMovements>().AsNoTracking()
                .Where(x => x.ProductType == productType && x.Bucket == Wp.BucketOnHand && x.WarehouseId == warehouseId && productIds.Contains(x.ProductId))
                .GroupBy(x => x.StockBatchId)
                .Select(g => new { StockBatchId = g.Key, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync();

        Dictionary<long, decimal> onHand = sums.Where(x => x.Quantity > 0).ToDictionary(x => x.StockBatchId, x => x.Quantity);

        List<long> batchIds = onHand.Keys.ToList();

        List<StockBatches> batches =
            (await _context.Set<StockBatches>().Where(x => batchIds.Contains(x.StockBatchId) && x.Status != Wp.BatchCancelled).ToListAsync())
            .OrderBy(x => x.SourceDate).ThenBy(x => x.StockBatchId)
            .ToList();

        return batches
            .GroupBy(x => x.ProductId)
            .ToDictionary(x => x.Key, x => x.Select(b => new Held { Batch = b, OnHand = onHand[b.StockBatchId] }).ToList());
    }

    public async Task<PartsDocumentDto> PostIssueAsync(PostPartsIssueDto dto, long userId)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        PartsIssues issue = await IssueAsync(dto, userId, string.Empty);

        await transaction.CommitAsync();

        return await FullAsync(issue);
    }

    // One issue : the parts of one job card go out (inside the
    // transaction of the caller). misNo : the slip it is on (the
    // parts were allocated : no requisition is asked for)
    private async Task<PartsIssues> IssueAsync(PostPartsIssueDto dto, long userId, string misNo)
    {
        DateOnly date =
            HrCalendar.ParseDay(dto.IssueDate)
            ?? throw new InvalidOperationException("Give the date of the issue.");

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException("The date of an issue cannot be in the future.");
        }

        JobCards card = await OpenCardAsync(dto.JobCardPublicId, "parts cannot be issued to it");

        // Parts do not go out before the job is assigned (owner
        // 2026-12-11); an earlier card with no assign date : not
        // before the job card
        if (date < (card.AssignDate ?? card.JobDate))
        {
            throw new InvalidOperationException(
                card.AssignDate != null
                    ? $"Parts cannot be issued before the Assign Date of the job : {card.JobCardNo} was assigned on {card.AssignDate:dd-MMM-yyyy}."
                    : $"Parts cannot be issued before the date of the job card : {card.JobCardNo} is dated {card.JobDate:dd-MMM-yyyy}.");
        }

        WorkshopSwitchesDto switches = await Ws.SwitchesAsync(_context);

        // (owner 2026-11-18 : the switch Estimate Driven Job Card
        // blocks nothing any more)

        Warehouses warehouse =
            await _context.Set<Warehouses>().AsNoTracking().FirstOrDefaultAsync(x => x.WarehouseId == dto.WarehouseId && !x.IsDeleted && x.IsActive)
            ?? throw new InvalidOperationException("Pick the warehouse the parts go out of.");

        if (warehouse.BranchId != card.BranchId)
        {
            throw new InvalidOperationException($"{warehouse.WarehouseName} is not a warehouse of the service center of {card.JobCardNo}.");
        }

        if (dto.WorkshopTechnicianId != null
            && !await _context.Set<WorkshopTechnicians>().AsNoTracking().AnyAsync(x => x.WorkshopTechnicianId == dto.WorkshopTechnicianId && !x.IsDeleted))
        {
            throw new InvalidOperationException("The technician was not found.");
        }

        if (dto.IssuedToEmployeeId != null
            && !await _context.Set<HrEmployees>().AsNoTracking().AnyAsync(x => x.EmployeeId == dto.IssuedToEmployeeId && !x.IsDeleted))
        {
            throw new InvalidOperationException("Issued To : the employee was not found.");
        }

        List<PartsLineDto> lines = dto.Lines ?? new();

        Dictionary<string, Item> items = await CheckLinesAsync(lines);

        // Fails here when the financial year of the date is not open
        await _numberService.ResolvePeriodAsync(card.BranchId, date);

        await CheckBusinessLinesAsync(card.BranchId, lines);

        string wipOfSetup = PostingLedgerCodes.TryGet(_context, Wp.PurposeWip);

        //-------------------------------------------------------
        // The requisition
        //-------------------------------------------------------

        PartsRequisitions? requisition = null;

        var requisitionLines = new List<PartsRequisitionLines>();

        if (dto.RequisitionPublicId != null)
        {
            requisition =
                await Requisitions.FirstOrDefaultAsync(x => x.PublicId == dto.RequisitionPublicId && !x.IsDeleted)
                ?? throw new InvalidOperationException("The requisition was not found.");

            if (requisition.JobCardId != card.JobCardId)
            {
                throw new InvalidOperationException($"{requisition.RequisitionNo} is not a requisition of {card.JobCardNo}.");
            }

            if (!Wp.Waiting.Contains(requisition.Status))
            {
                throw new InvalidOperationException($"{requisition.RequisitionNo} is {requisition.Status} : nothing can be issued for it.");
            }

            requisitionLines = await RequisitionLines.Where(x => x.PartsRequisitionId == requisition.PartsRequisitionId).ToListAsync();
        }
        else if (misNo.Length == 0 && !switches.IssueWithoutRequisition)
        {
            throw new InvalidOperationException("Parts are issued against a requisition only (Workshop Configuration, switch Issue without Requisition). Pick the requisition.");
        }

        foreach (PartsLineDto line in lines)
        {
            Item item = items[Key(line.ItemKind, line.ItemId)];

            if (!item.IsActive)
            {
                throw new InvalidOperationException($"{item.Name} is not active.");
            }

            if (requisition == null)
            {
                line.SourceLineId = null;
                continue;
            }

            PartsRequisitionLines asked =
                requisitionLines.FirstOrDefault(x => x.ItemKind == item.Kind && x.ItemId == item.Id)
                ?? throw new InvalidOperationException($"{item.Name} is not on {requisition.RequisitionNo}.");

            decimal left = asked.Quantity - asked.IssuedQuantity;

            if (line.Quantity > left)
            {
                throw new InvalidOperationException($"{item.Name} : {requisition.RequisitionNo} still waits for {Wp.Qty(Math.Max(0m, left))} only.");
            }

            line.SourceLineId = asked.PartsRequisitionLineId;
        }

        //-------------------------------------------------------
        // The batches : locked, then split oldest first
        //-------------------------------------------------------

        var fifo = new Dictionary<string, Dictionary<long, List<Held>>>();

        foreach (string type in lines.Select(x => Wp.ProductType(x.ItemKind)).Distinct().OrderBy(x => x))
        {
            List<long> ids = lines.Where(x => Wp.ProductType(x.ItemKind) == type).Select(x => x.ItemId).Distinct().ToList();

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"StockBatches\" WHERE \"ProductType\" = {0} AND \"ProductId\" = ANY({1}) FOR UPDATE",
                type,
                ids.ToArray());

            fifo[type] = await FifoAsync(type, warehouse.WarehouseId, ids);
        }

        //-------------------------------------------------------
        // The document
        //-------------------------------------------------------

        DateTime now = DateTime.UtcNow;

        string issueNo = (await _numberService.NextAsync(VoucherTypes.WorkshopPartsIssue, card.BranchId, date)).VoucherNo;

        var issue =
            new PartsIssues
            {
                IssueNo = issueNo,
                MisNo = misNo,
                IssueDate = date,
                BranchId = card.BranchId,
                WarehouseId = warehouse.WarehouseId,
                JobCardId = card.JobCardId,
                PartsRequisitionId = requisition?.PartsRequisitionId,
                WorkshopTechnicianId = dto.WorkshopTechnicianId,
                IssuedToEmployeeId = dto.IssuedToEmployeeId,
                Status = Wp.Posted,
                Remarks = Ws.Clean(dto.Remarks, 500, "Remarks"),
                CreatedBy = userId,
                CreatedDate = now
            };

        Issues.Add(issue);

        await _context.SaveChangesAsync();

        var debit = new Dictionary<string, decimal>();
        var credit = new Dictionary<string, decimal>();

        // Journal groups in the owner's format (2026-11-29) : one
        // group per Workshop WIP ledger, against its inventory
        // ledgers (one : many)
        var pairs = new Dictionary<string, Dictionary<string, decimal>>();

        void Pair(string wip, string inventory, decimal amount)
        {
            if (!pairs.TryGetValue(wip, out Dictionary<string, decimal>? inner))
            {
                inner = new Dictionary<string, decimal>();

                pairs[wip] = inner;
            }

            inner[inventory] = (inner.TryGetValue(inventory, out decimal sofar) ? sofar : 0m) + amount;
        }

        int lineNo = 0;

        string narration = Wp.Limit($"Parts issued to job card {card.JobCardNo} ({card.CustomerName})", 300);

        foreach (PartsLineDto line in lines)
        {
            Item item = items[Key(line.ItemKind, line.ItemId)];

            string type = Wp.ProductType(item.Kind);

            List<Held> held = fifo[type].TryGetValue(item.Id, out List<Held>? list) ? list : new List<Held>();

            decimal available = held.Sum(x => x.OnHand);

            if (line.Quantity > available)
            {
                throw new InvalidOperationException($"{item.Name} : only {Wp.Qty(available)} in stock in {warehouse.WarehouseName}.");
            }

            string wipLedger = wipOfSetup.Length > 0 ? wipOfSetup : item.WipLedgerCode;

            if (wipLedger.Length == 0)
            {
                throw new InvalidOperationException($"{item.Name} has no WIP ledger. Select the Workshop WIP ledger on Settings > Account Settings > Posting Setup (group Service Operations).");
            }

            var saved =
                new PartsIssueLines
                {
                    PartsIssueId = issue.PartsIssueId,
                    LineNo = ++lineNo,
                    PartsRequisitionLineId = line.SourceLineId,
                    ItemKind = item.Kind,
                    ItemId = item.Id,
                    ItemCode = item.Code,
                    ItemName = item.Name,
                    Quantity = line.Quantity,
                    WipLedgerCode = wipLedger,
                    Note = Ws.Clean(line.Note, 200, "Note")
                };

            IssueLines.Add(saved);

            await _context.SaveChangesAsync();

            decimal left = line.Quantity;
            decimal lineCost = 0m;

            foreach (Held slice in held)
            {
                if (left <= 0m)
                {
                    break;
                }

                StockBatches batch = slice.Batch;

                decimal take = Math.Min(left, Math.Min(slice.OnHand, batch.QuantityOnHand));

                if (take <= 0m)
                {
                    continue;
                }

                // The last units of a batch take the value that is
                // left, so the batch closes at exactly 0.00
                decimal unitsLeft = batch.QuantityOnHand + batch.QuantityInTransit;

                decimal cost =
                    take >= unitsLeft
                        ? batch.RemainingValue
                        : Math.Min(decimal.Round(take * batch.UnitCost, 0, MidpointRounding.AwayFromZero), batch.RemainingValue);

                string inventoryLedger =
                    string.IsNullOrWhiteSpace(batch.InventoryLedgerCode) ? item.InventoryLedgerCode : batch.InventoryLedgerCode.Trim();

                if (inventoryLedger.Length == 0)
                {
                    throw new InvalidOperationException($"{item.Name} has no inventory ledger (Product Settings).");
                }

                _context.Set<StockMovements>().Add(
                    new StockMovements
                    {
                        StockBatchId = batch.StockBatchId,
                        ProductType = type,
                        ProductId = batch.ProductId,
                        BranchId = issue.BranchId,
                        WarehouseId = issue.WarehouseId,
                        Bucket = Wp.BucketOnHand,
                        MovementType = Wp.MoveIssue,
                        QuantityIn = 0m,
                        QuantityOut = take,
                        UnitCost = batch.UnitCost,
                        Value = cost,
                        DocumentType = VoucherTypes.WorkshopPartsIssue,
                        DocumentId = issue.PartsIssueId,
                        DocumentLineId = saved.PartsIssueLineId,
                        DocumentNo = issue.IssueNo,
                        DocumentDate = issue.IssueDate,
                        IsReversal = false,
                        Narration = narration,
                        CreatedBy = userId,
                        CreatedDate = now
                    });

                _context.Set<StockAllocations>().Add(
                    new StockAllocations
                    {
                        StockBatchId = batch.StockBatchId,
                        DocumentType = VoucherTypes.WorkshopPartsIssue,
                        DocumentId = issue.PartsIssueId,
                        DocumentLineId = saved.PartsIssueLineId,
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

                slice.OnHand -= take;
                left -= take;
                lineCost += cost;

                credit[inventoryLedger] = (credit.TryGetValue(inventoryLedger, out decimal c) ? c : 0m) + cost;

                Pair(wipLedger, inventoryLedger, cost);
            }

            if (left > 0m)
            {
                throw new InvalidOperationException($"{item.Name} : only {Wp.Qty(line.Quantity - left)} could be taken from the batches in {warehouse.WarehouseName}.");
            }

            saved.Cost = lineCost;

            debit[wipLedger] = (debit.TryGetValue(wipLedger, out decimal d) ? d : 0m) + lineCost;

            PartsRequisitionLines? asked = requisitionLines.FirstOrDefault(x => x.PartsRequisitionLineId == line.SourceLineId);

            if (asked != null)
            {
                asked.IssuedQuantity += line.Quantity;
            }
        }

        issue.TotalCost = debit.Values.Sum();

        if (requisition != null)
        {
            SetRequisitionStatus(requisition, requisitionLines, userId);
        }

        Ws.AddHistory(_context, IssueEntity, issue.PartsIssueId, "Create", "Parts Issued", $"{(misNo.Length > 0 ? misNo + " / " : string.Empty)}{issue.IssueNo} : {lines.Count} part(s), quantity {Wp.Qty(lines.Sum(x => x.Quantity))}, cost {issue.TotalCost:0.00}, to {card.JobCardNo} from {warehouse.WarehouseName}.", userId);

        await _context.SaveChangesAsync();

        //-------------------------------------------------------
        // The journal : Dr Workshop WIP, Cr inventory
        //-------------------------------------------------------

        if (issue.TotalCost > 0m)
        {
            var postingLines = new List<VoucherPostingLine>();

            // one group per WIP ledger : Dr WIP / Cr its inventory ledgers
            int group = 0;

            foreach (KeyValuePair<string, Dictionary<string, decimal>> pair in pairs)
            {
                List<KeyValuePair<string, decimal>> parts = pair.Value.Where(x => x.Value > 0m).ToList();

                if (parts.Count == 0)
                {
                    continue;
                }

                group++;

                postingLines.Add(new VoucherPostingLine { GroupNo = group, LedgerCode = pair.Key, Debit = parts.Sum(x => x.Value), Narration = narration });

                postingLines.AddRange(parts.Select(x => new VoucherPostingLine { GroupNo = group, LedgerCode = x.Key, Credit = x.Value, Narration = narration }));
            }

            await _postingService.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.WorkshopPartsIssue,
                    VoucherId = issue.PartsIssueId,
                    VoucherNo = issue.IssueNo,
                    VoucherDate = issue.IssueDate,
                    BranchId = issue.BranchId,
                    ReferenceNo = card.JobCardNo,
                    Narration = narration,
                    Lines = postingLines
                },
                userId);
        }

        return issue;
    }


    //===========================================================
    // Material Issue Slips (MIS) : the parts allocated to a job
    // card (Job Card Requirements) are issued, to one job card or
    // to several on one slip (switch Parts Issue To Multiple Job
    // Cards). Every job card keeps its own issue (WPI : stock,
    // cost, journal, returns); the slip is their common number.
    //===========================================================

    private static string BikeNo(JobCards x) =>
        x.RegistrationNo.Length > 0 ? x.RegistrationNo : x.ChassisNo;

    // 1118004 : the month and the day of the job, then the serial
    // of its welcome token (W-004)
    private static string SerialToken(JobCards card)
    {
        string serial = (card.WelcomeTokenNo ?? string.Empty).Trim();

        if (serial.StartsWith("W-", StringComparison.OrdinalIgnoreCase))
        {
            serial = serial.Substring(2);
        }

        return serial.Length == 0 ? string.Empty : card.JobDate.ToString("MMdd") + serial;
    }

    //===========================================================
    // Location Chart (owner 2026-11-18) : the rack, the shelf and
    // the bin (Rack Management) of the parts allocated to a job,
    // in the default warehouse of its service center. Read only.
    //===========================================================

    public async Task<LocationChartDto> GetLocationChartAsync(Guid jobCardPublicId)
    {
        JobCards card =
            await Cards.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == jobCardPublicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The job card was not found.");

        long branchId = card.BranchId;

        // the default warehouse of the service center
        Warehouses? store =
            await _context.Set<Warehouses>().AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsDeleted && x.IsActive)
                .OrderByDescending(x => x.IsDefault).ThenBy(x => x.WarehouseId)
                .FirstOrDefaultAsync();

        long warehouseId = store?.WarehouseId ?? 0;

        // the bins of the warehouse : spare parts (and lubricants),
        // accessories
        var spareBins =
            await _context.Set<SparePartLocations>().AsNoTracking()
                .Where(x => x.WarehouseId == warehouseId)
                .Select(x => new { ItemId = x.SparePartId, x.RackManagementId, x.ShelfNumber, x.BinNumber })
                .ToListAsync();

        var accessoryBins =
            await _context.Set<AccessoryLocations>().AsNoTracking()
                .Where(x => x.WarehouseId == warehouseId)
                .Select(x => new { ItemId = x.AccessoryId, x.RackManagementId, x.ShelfNumber, x.BinNumber })
                .ToListAsync();

        var bins =
            spareBins.Select(x => new { Kind = Wp.SparePart, x.ItemId, x.RackManagementId, x.ShelfNumber, x.BinNumber })
                .Concat(accessoryBins.Select(x => new { Kind = Wp.Accessory, x.ItemId, x.RackManagementId, x.ShelfNumber, x.BinNumber }))
                .ToList();

        List<long> rackIds = bins.Select(x => x.RackManagementId).Distinct().ToList();

        var racks =
            await _context.Set<RackManagement>().AsNoTracking()
                .Where(x => rackIds.Contains(x.RackManagementId))
                .Select(x => new { x.RackManagementId, x.RackCode, x.RackName, x.RackZoneId })
                .ToDictionaryAsync(x => x.RackManagementId);

        Dictionary<long, string> zones =
            await _context.Set<RackZones>().AsNoTracking()
                .Where(x => x.WarehouseId == warehouseId)
                .ToDictionaryAsync(x => x.RackZoneId, x => x.ZoneName ?? string.Empty);

        List<PartPlaceDto> places =
            bins
                .Where(x => racks.ContainsKey(x.RackManagementId))
                .OrderBy(x => racks[x.RackManagementId].RackName).ThenBy(x => x.ShelfNumber).ThenBy(x => x.BinNumber)
                .GroupBy(x => new { x.Kind, x.ItemId })
                .Select(g =>
                {
                    var first = racks[g.First().RackManagementId];

                    return new PartPlaceDto
                    {
                        ItemKind = g.Key.Kind,
                        ItemId = g.Key.ItemId,
                        Zone = first.RackZoneId.HasValue ? zones.GetValueOrDefault(first.RackZoneId.Value, string.Empty) : string.Empty,
                        Rack = string.Join(", ", g.Select(x => racks[x.RackManagementId].RackName).Distinct()),
                        Bins =
                            g.Select(x =>
                            {
                                var rack = racks[x.RackManagementId];

                                return new PartBinDto
                                {
                                    Zone = rack.RackZoneId.HasValue ? zones.GetValueOrDefault(rack.RackZoneId.Value, string.Empty) : string.Empty,
                                    Rack = rack.RackName ?? string.Empty,
                                    Shelf = x.ShelfNumber > 0 ? AppCore.Infrastructure.Repositories.Settings.ProductSettings.RackLabels.Shelf(rack.RackName, x.ShelfNumber) : string.Empty,
                                    Bin = x.ShelfNumber > 0 ? x.BinNumber.ToString("00") : string.Empty,
                                    Code = x.ShelfNumber > 0
                                        ? AppCore.Infrastructure.Repositories.Settings.ProductSettings.RackLabels.BinCode(rack.RackName, x.ShelfNumber, x.BinNumber)
                                        : rack.RackCode ?? string.Empty
                                };
                            })
                            .ToList(),
                        Location =
                            string.Join(
                                ", ",
                                g.Select(x =>
                                    x.ShelfNumber > 0
                                        ? AppCore.Infrastructure.Repositories.Settings.ProductSettings.RackLabels.BinCode(racks[x.RackManagementId].RackName, x.ShelfNumber, x.BinNumber)
                                        : racks[x.RackManagementId].RackCode ?? string.Empty)
                                 .Where(x => x.Length > 0)
                                 .Distinct())
                    };
                })
                .ToList();

        Dictionary<string, PartPlaceDto> placeOf = places.ToDictionary(x => $"{x.ItemKind}:{x.ItemId}");

        // the parts allocated to the job
        List<JobCardParts> allocated =
            await _context.Set<JobCardParts>().AsNoTracking()
                .Where(x => x.JobCardId == card.JobCardId && x.ItemId != null && (x.ItemKind == Wp.SparePart || x.ItemKind == Wp.Accessory))
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        Dictionary<string, decimal> issued = await Wp.IssuedByItemAsync(_context, card.JobCardId);

        Dictionary<string, decimal> stock =
            warehouseId > 0
                ? (await GetStockAsync(warehouseId)).ToDictionary(x => $"{x.ItemKind}:{x.ItemId}", x => x.OnHand)
                : new Dictionary<string, decimal>();

        List<LocationChartLineDto> lines =
            allocated
                .GroupBy(x => new { x.ItemKind, ItemId = x.ItemId!.Value })
                .Select(g =>
                {
                    string key = $"{g.Key.ItemKind}:{g.Key.ItemId}";
                    decimal quantity = g.Sum(x => x.Quantity);
                    decimal done = issued.GetValueOrDefault(key, 0m);
                    PartPlaceDto? place = placeOf.GetValueOrDefault(key);

                    return new LocationChartLineDto
                    {
                        ItemKind = g.Key.ItemKind,
                        ItemId = g.Key.ItemId,
                        ItemCode = g.First().ItemCode,
                        ItemName = g.First().ItemName,
                        Zone = place?.Zone ?? string.Empty,
                        Rack = place?.Rack ?? string.Empty,
                        Location = place?.Location ?? string.Empty,
                        Bins = place?.Bins ?? new List<PartBinDto>(),
                        Allocated = quantity,
                        Issued = done,
                        Waiting = Math.Max(0m, quantity - done),
                        Stock = stock.GetValueOrDefault(key, 0m)
                    };
                })
                // the walk through the store; no place : last
                .OrderBy(x => x.Location.Length == 0 ? 1 : 0)
                .ThenBy(x => x.Zone).ThenBy(x => x.Location).ThenBy(x => x.ItemName)
                .ToList();

        string technician =
            card.TechnicianEmployeeId.HasValue
                ? await _context.Set<HrEmployees>().AsNoTracking()
                      .Where(x => x.EmployeeId == card.TechnicianEmployeeId.Value)
                      .Select(x => x.FullName)
                      .FirstOrDefaultAsync() ?? string.Empty
                : string.Empty;

        return new LocationChartDto
        {
            PublicId = card.PublicId,
            JobCardNo = card.JobCardNo,
            SerialToken = SerialToken(card),
            JobDate = HrCalendar.Day(card.JobDate),
            Status = card.Status,
            BranchId = card.BranchId,
            BranchName = Names.Of(await Ws.BranchNamesAsync(_context), card.BranchId),
            WarehouseName = store?.WarehouseName ?? string.Empty,
            CustomerName = card.CustomerName,
            Mobile = card.Mobile,
            ModelName = card.ModelName,
            BikeNo = BikeNo(card),
            TechnicianName = technician,
            Lines = lines,
            Places = places
        };
    }

    public async Task<MisLookupsDto> GetMisLookupsAsync()
    {
        List<JobCards> cards =
            await Cards.AsNoTracking()
                .Where(x => !x.IsDeleted && Ws.Workable.Contains(x.Status))
                .OrderBy(x => x.JobCardId)
                .ToListAsync();

        List<long> cardIds = cards.Select(x => x.JobCardId).ToList();

        List<JobCardParts> allocated =
            await _context.Set<JobCardParts>().AsNoTracking()
                .Where(x => cardIds.Contains(x.JobCardId) && x.ItemId != null && (x.ItemKind == Wp.SparePart || x.ItemKind == Wp.Accessory))
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        // issued less returned : job card, part
        var issued =
            (await (from line in IssueLines.AsNoTracking()
                    join issue in Issues.AsNoTracking() on line.PartsIssueId equals issue.PartsIssueId
                    where cardIds.Contains(issue.JobCardId)
                    group line by new { issue.JobCardId, line.ItemKind, line.ItemId } into g
                    select new { g.Key.JobCardId, g.Key.ItemKind, g.Key.ItemId, Quantity = g.Sum(x => x.Quantity - x.ReturnedQuantity) })
                .ToListAsync())
            .ToDictionary(x => $"{x.JobCardId}:{x.ItemKind}:{x.ItemId}", x => x.Quantity);

        Dictionary<long, string> branchNames = await Ws.BranchNamesAsync(_context);

        // where the parts sit (shown on the row, owner 2026-11-19)
        Dictionary<string, string> placeOf = await PlacesAsync(cards.Select(x => x.BranchId));

        var jobs = new List<MisJobDto>();

        foreach (JobCards card in cards)
        {
            List<MisPartDto> parts =
                allocated
                    .Where(x => x.JobCardId == card.JobCardId)
                    .GroupBy(x => new { x.ItemKind, ItemId = x.ItemId!.Value })
                    .Select(g =>
                    {
                        decimal quantity = g.Sum(x => x.Quantity);

                        decimal done = issued.TryGetValue($"{card.JobCardId}:{g.Key.ItemKind}:{g.Key.ItemId}", out decimal value) ? value : 0m;

                        return new MisPartDto
                        {
                            ItemKind = g.Key.ItemKind,
                            ItemId = g.Key.ItemId,
                            ItemCode = g.First().ItemCode,
                            ItemName = g.First().ItemName,
                            Allocated = quantity,
                            Issued = done,
                            Remaining = Math.Max(0m, quantity - done),
                            Note = g.First().Note,
                            Location = placeOf.GetValueOrDefault($"{card.BranchId}:{g.Key.ItemKind}:{g.Key.ItemId}", string.Empty)
                        };
                    })
                    .Where(x => x.Remaining > 0m)
                    .ToList();

            if (parts.Count == 0)
            {
                continue;
            }

            jobs.Add(
                new MisJobDto
                {
                    PublicId = card.PublicId,
                    BranchId = card.BranchId,
                    BranchName = Names.Of(branchNames, card.BranchId),
                    JobCardNo = card.JobCardNo,
                    Status = card.Status,
                    CustomerName = card.CustomerName,
                    Mobile = card.Mobile,
                    ModelName = card.ModelName,
                    BikeNo = BikeNo(card),
                    SerialToken = SerialToken(card),
                    Parts = parts
                });
        }

        // The parts go out of the default warehouse of the service
        // center (owner 2026-11-18) : one a service center
        List<WsLookupDto> warehouses =
            (await _context.Set<Warehouses>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .OrderByDescending(x => x.IsDefault).ThenBy(x => x.WarehouseId)
                .Select(x => new WsLookupDto { Id = x.WarehouseId, Code = x.WarehouseCode, Name = x.WarehouseName, BranchId = x.BranchId })
                .ToListAsync())
            .GroupBy(x => x.BranchId)
            .Select(g => g.First())
            .ToList();

        Dictionary<long, string> employees =
            (await _context.Set<HrEmployees>().AsNoTracking().Select(x => new { x.EmployeeId, x.FullName }).ToListAsync())
            .ToDictionary(x => x.EmployeeId, x => x.FullName);

        DateOnly today = HrCalendar.Today();

        WorkshopSwitchesDto switches = await Ws.SwitchesAsync(_context);

        var nextNos = new List<WsLookupDto>();

        // the service centers (one : the page shows it at once)
        foreach (long branchId in (await Ws.BranchesAsync(_context)).Select(x => x.Id))
        {
            string no;

            try
            {
                no = (await _numberService.PeekAsync(VoucherTypes.MaterialIssueSlip, branchId, today)).VoucherNo;
            }
            catch (InvalidOperationException)
            {
                no = "Given when it is posted";
            }

            nextNos.Add(new WsLookupDto { Id = branchId, Code = Names.Of(branchNames, branchId), Name = no, BranchId = branchId });
        }

        return new MisLookupsDto
        {
            Today = HrCalendar.Day(today),
            NextNos = nextNos,
            Jobs = jobs,
            Warehouses = warehouses,
            // Issued To : the people the Job Card Assignment offers as
            // technician (the Technician tick of the designation; all
            // the Service Center people while no designation has it) -
            // owner 2026-12-09 : the job's own technician was not here
            Technicians = IssuedToPeople(await Ws.TechnicianEmployeesAsync(_context)),
            MultipleJobs = switches.IssueToMultipleJobs,
            BulkPerJob = switches.IssueBulkPerJob
        };
    }

    // The slip of the issues (all of one MIS No, or one issue of
    // before the slips)
    private static MisDto Slip(List<PartsDocumentDto> issues)
    {
        PartsDocumentDto first = issues[0];

        return new MisDto
        {
            PublicId = first.PublicId,
            MisNo = first.MisNo.Length > 0 ? first.MisNo : first.DocumentNo,
            DocumentDate = first.DocumentDate,
            BranchId = first.BranchId,
            BranchName = first.BranchName,
            WarehouseName = first.WarehouseName,
            PersonName = first.PersonName,
            Remarks = first.Remarks,
            JobCount = issues.Count,
            JobText = string.Join(", ", issues.Select(x => x.JobCardNo).Distinct()),
            CustomerText = string.Join(", ", issues.Select(x => x.CustomerName).Where(x => x.Length > 0).Distinct()),
            TotalQuantity = issues.Sum(x => x.TotalQuantity),
            TotalCost = issues.Sum(x => x.TotalCost),
            Status = first.Status,
            Jobs = issues
        };
    }

    public async Task<List<MisDto>> GetMisListAsync()
    {
        List<PartsDocumentDto> issues = await GetIssuesAsync();

        // newest first (GetIssuesAsync) : a slip stands where its
        // newest issue stands
        return issues
            .GroupBy(x => x.MisNo.Length > 0 ? x.MisNo : x.DocumentNo)
            .Select(g => Slip(g.OrderBy(x => x.Id).ToList()))
            .ToList();
    }

    public async Task<MisDto> GetMisAsync(Guid issuePublicId)
    {
        PartsIssues issue =
            await Issues.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == issuePublicId)
            ?? throw new KeyNotFoundException("The issue slip was not found.");

        List<PartsIssues> all =
            issue.MisNo.Length == 0
                ? new List<PartsIssues> { issue }
                : await Issues.AsNoTracking().Where(x => x.MisNo == issue.MisNo).OrderBy(x => x.PartsIssueId).ToListAsync();

        var full = new List<PartsDocumentDto>();

        foreach (PartsIssues one in all)
        {
            full.Add(await FullAsync(one));
        }

        return Slip(full);
    }

    public async Task<MisDto> PostMisAsync(PostMisDto dto, long userId)
    {
        // a job card with nothing to issue is not on the slip
        List<PostMisJobDto> jobs =
            (dto.Jobs ?? new())
                .Select(x => new PostMisJobDto { JobCardPublicId = x.JobCardPublicId, Lines = (x.Lines ?? new()).Where(l => l.Quantity > 0m).ToList() })
                .Where(x => x.Lines.Count > 0)
                .ToList();

        if (jobs.Count == 0)
        {
            throw new InvalidOperationException("Pick a job card and give the quantity to issue of a part at least.");
        }

        if (jobs.Select(x => x.JobCardPublicId).Distinct().Count() != jobs.Count)
        {
            throw new InvalidOperationException("A job card is on the slip twice.");
        }

        if (jobs.Count > 1 && !(await Ws.SwitchesAsync(_context)).IssueToMultipleJobs)
        {
            throw new InvalidOperationException("One job card a slip (Workshop Configuration, switch Parts Issue To Multiple Job Cards).");
        }

        DateOnly date =
            HrCalendar.ParseDay(dto.IssueDate)
            ?? throw new InvalidOperationException("Give the date of the issue.");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        string misNo = string.Empty;

        long? branchId = null;

        PartsIssues? first = null;

        foreach (PostMisJobDto job in jobs)
        {
            JobCards card = await OpenCardAsync(job.JobCardPublicId, "parts cannot be issued to it");

            if (branchId != null && card.BranchId != branchId)
            {
                throw new InvalidOperationException("The job cards of a slip are of one service center.");
            }

            branchId = card.BranchId;

            //---------------------------------------------------
            // Only what is allocated to the job card and not
            // issued yet (Job Card Requirements)
            //---------------------------------------------------

            List<JobCardParts> allocated =
                await _context.Set<JobCardParts>().AsNoTracking()
                    .Where(x => x.JobCardId == card.JobCardId && x.ItemId != null)
                    .ToListAsync();

            Dictionary<string, decimal> issued = await Wp.IssuedByItemAsync(_context, card.JobCardId);

            foreach (PartsLineDto line in job.Lines)
            {
                string kind = (line.ItemKind ?? string.Empty).Trim();

                List<JobCardParts> asked = allocated.Where(x => x.ItemKind == kind && x.ItemId == line.ItemId).ToList();

                string name = asked.FirstOrDefault()?.ItemName ?? Ws.Clean(line.ItemName, 200, "Part");

                if (asked.Count == 0)
                {
                    throw new InvalidOperationException($"{name} is not allocated to {card.JobCardNo} : add it on Job Card Requirements first.");
                }

                decimal left = asked.Sum(x => x.Quantity) - (issued.TryGetValue(Key(kind, line.ItemId), out decimal done) ? done : 0m);

                if (line.Quantity > left)
                {
                    throw new InvalidOperationException($"{name} : {card.JobCardNo} still waits for {Wp.Qty(Math.Max(0m, left))} only.");
                }
            }

            if (misNo.Length == 0)
            {
                misNo = (await _numberService.NextAsync(VoucherTypes.MaterialIssueSlip, card.BranchId, date)).VoucherNo;

                // The parts go out of the default warehouse of the
                // service center (the one set with the branch)
                long cardBranchId = card.BranchId;

                Warehouses store =
                    await _context.Set<Warehouses>().AsNoTracking()
                        .Where(x => x.BranchId == cardBranchId && !x.IsDeleted && x.IsActive)
                        .OrderByDescending(x => x.IsDefault).ThenBy(x => x.WarehouseId)
                        .FirstOrDefaultAsync()
                    ?? throw new InvalidOperationException("The service center has no active warehouse (Settings > General Settings > Warehouses).");

                dto.WarehouseId = store.WarehouseId;
            }

            PartsIssues issue =
                await IssueAsync(
                    new PostPartsIssueDto
                    {
                        JobCardPublicId = card.PublicId,
                        RequisitionPublicId = null,
                        WarehouseId = dto.WarehouseId,
                        IssueDate = dto.IssueDate,
                        WorkshopTechnicianId = dto.WorkshopTechnicianId,
                        IssuedToEmployeeId = dto.IssuedToEmployeeId,
                        Remarks = dto.Remarks,
                        Lines = job.Lines
                    },
                    userId,
                    misNo);

            first ??= issue;

            // The first parts : the job is in work
            if (card.Status == Ws.Allocated)
            {
                DateTime now = DateTime.UtcNow;

                card.Status = Ws.InProgress;
                card.StatusDate = now;
                card.ModifiedBy = userId;
                card.ModifiedDate = now;

                _context.Set<JobCardStatusHistory>().Add(
                    new JobCardStatusHistory { JobCardId = card.JobCardId, Status = Ws.InProgress, Note = Wp.Limit($"Parts issued : {misNo}", 300), ChangedBy = userId, ChangedAt = now });

                Ws.AddHistory(_context, "JobCards", card.JobCardId, "Status", $"Job Card {Ws.InProgress}", $"{card.JobCardNo} is {Ws.InProgress} : parts issued on {misNo}.", userId);
            }

            await _context.SaveChangesAsync();
        }

        await transaction.CommitAsync();

        return await GetMisAsync(first!.PublicId);
    }


    //===========================================================
    // Parts Returns
    //===========================================================

    private static PartsDocumentDto Head(PartsReturns x, Names names, Dictionary<long, PartsIssues> issues)
    {
        var dto =
            new PartsDocumentDto
            {
                Id = x.PartsReturnId,
                PublicId = x.PublicId,
                DocumentNo = x.ReturnNo,
                DocumentDate = HrCalendar.Day(x.ReturnDate),
                BranchId = x.BranchId,
                BranchName = Names.Of(names.Branches, x.BranchId),
                WarehouseId = x.WarehouseId,
                WarehouseName = Names.Of(names.Warehouses, x.WarehouseId),
                Status = x.Status,
                TotalCost = x.TotalCost,
                Remarks = x.Remarks
            };

        if (issues.TryGetValue(x.PartsIssueId, out PartsIssues? issue))
        {
            dto.SourcePublicId = issue.PublicId;
            dto.SourceNo = issue.IssueNo;
        }

        FillCard(dto, x.JobCardId, names);

        return dto;
    }

    private async Task<Dictionary<long, PartsIssues>> IssuesOfAsync(IEnumerable<PartsReturns> returns)
    {
        List<long> ids = returns.Select(x => x.PartsIssueId).Distinct().ToList();

        return (await Issues.AsNoTracking().Where(x => ids.Contains(x.PartsIssueId)).ToListAsync()).ToDictionary(x => x.PartsIssueId);
    }

    public async Task<List<PartsDocumentDto>> GetReturnsAsync()
    {
        List<PartsReturns> rows = await Returns.AsNoTracking().OrderByDescending(x => x.PartsReturnId).ToListAsync();

        Names names = await NamesAsync(rows.Select(x => x.JobCardId));

        Dictionary<long, PartsIssues> issues = await IssuesOfAsync(rows);

        var totals =
            (await ReturnLines.AsNoTracking()
                .GroupBy(x => x.PartsReturnId)
                .Select(g => new { g.Key, Quantity = g.Sum(x => x.Quantity) })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Quantity);

        return rows
            .Select(x =>
            {
                PartsDocumentDto dto = Head(x, names, issues);

                dto.TotalQuantity = totals.TryGetValue(x.PartsReturnId, out decimal quantity) ? quantity : 0m;

                return dto;
            })
            .ToList();
    }

    private async Task<PartsDocumentDto> FullAsync(PartsReturns entity)
    {
        PartsDocumentDto dto = Head(entity, await NamesAsync(new[] { entity.JobCardId }), await IssuesOfAsync(new[] { entity }));

        dto.Lines =
            (await ReturnLines.AsNoTracking().Where(x => x.PartsReturnId == entity.PartsReturnId).OrderBy(x => x.LineNo).ToListAsync())
            .Select(x => new PartsLineDto
            {
                LineId = x.PartsReturnLineId,
                SourceLineId = x.PartsIssueLineId,
                ItemKind = x.ItemKind,
                ItemId = x.ItemId,
                ItemCode = x.ItemCode,
                ItemName = x.ItemName,
                Quantity = x.Quantity,
                Cost = x.Cost,
                Note = x.Note
            })
            .ToList();

        dto.TotalQuantity = dto.Lines.Sum(x => x.Quantity);

        return dto;
    }

    public async Task<PartsDocumentDto> GetReturnAsync(Guid publicId)
    {
        PartsReturns entity =
            await Returns.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The parts return was not found.");

        return await FullAsync(entity);
    }

    public async Task<PartsDocumentDto> PostReturnAsync(PostPartsReturnDto dto, long userId)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        PartsDocumentDto result = await PostReturnCoreAsync(dto, userId);

        await transaction.CommitAsync();

        return result;
    }

    //-----------------------------------------------------------
    // Parts Return by job (owner 2026-11-19)
    //-----------------------------------------------------------

    // The jobs not invoiced yet that have parts on them
    public async Task<ReturnLookupsDto> GetReturnLookupsAsync()
    {
        List<JobCards> cards =
            await Cards.AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status != Ws.Invoiced && x.Status != Ws.Delivered)
                .OrderBy(x => x.JobCardId)
                .ToListAsync();

        List<long> cardIds = cards.Select(x => x.JobCardId).ToList();

        var onJobs =
            await (from line in IssueLines.AsNoTracking()
                   join issue in Issues.AsNoTracking() on line.PartsIssueId equals issue.PartsIssueId
                   where cardIds.Contains(issue.JobCardId)
                   group line by new { issue.JobCardId, line.ItemKind, line.ItemId } into g
                   select new
                   {
                       g.Key.JobCardId, g.Key.ItemKind, g.Key.ItemId,
                       ItemCode = g.Max(x => x.ItemCode),
                       ItemName = g.Max(x => x.ItemName),
                       Issued = g.Sum(x => x.Quantity),
                       Returned = g.Sum(x => x.ReturnedQuantity),
                       Cost = g.Sum(x => x.Cost),
                       ReturnedCost = g.Sum(x => x.ReturnedCost)
                   })
                .ToListAsync();

        var allocated =
            (await _context.Set<JobCardParts>().AsNoTracking()
                .Where(x => cardIds.Contains(x.JobCardId) && x.ItemId != null && (x.ItemKind == Wp.SparePart || x.ItemKind == Wp.Accessory))
                .GroupBy(x => new { x.JobCardId, x.ItemKind, x.ItemId })
                .Select(g => new { g.Key.JobCardId, g.Key.ItemKind, g.Key.ItemId, Quantity = g.Sum(x => x.Quantity) })
                .ToListAsync())
            .ToDictionary(x => $"{x.JobCardId}:{x.ItemKind}:{x.ItemId}", x => x.Quantity);

        Dictionary<long, string> branchNames = await Ws.BranchNamesAsync(_context);

        // where the parts sit (shown on the row)
        Dictionary<string, string> placeOf = await PlacesAsync(cards.Select(x => x.BranchId));

        var jobs = new List<ReturnJobDto>();

        foreach (JobCards card in cards)
        {
            List<ReturnPartDto> parts =
                onJobs
                    .Where(x => x.JobCardId == card.JobCardId && x.Issued - x.Returned > 0m)
                    .OrderBy(x => x.ItemName)
                    .Select(x => new ReturnPartDto
                    {
                        ItemKind = x.ItemKind,
                        ItemId = x.ItemId,
                        ItemCode = x.ItemCode,
                        ItemName = x.ItemName,
                        Allocated = allocated.GetValueOrDefault($"{card.JobCardId}:{x.ItemKind}:{x.ItemId}", 0m),
                        Issued = x.Issued,
                        Returned = x.Returned,
                        OnJob = x.Issued - x.Returned,
                        Rate = Math.Round((x.Cost - x.ReturnedCost) / (x.Issued - x.Returned), 2),
                        Location = placeOf.GetValueOrDefault($"{card.BranchId}:{x.ItemKind}:{x.ItemId}", string.Empty)
                    })
                    .ToList();

            if (parts.Count == 0)
            {
                continue;
            }

            jobs.Add(
                new ReturnJobDto
                {
                    PublicId = card.PublicId,
                    BranchId = card.BranchId,
                    BranchName = Names.Of(branchNames, card.BranchId),
                    JobCardNo = card.JobCardNo,
                    Status = card.Status,
                    CustomerName = card.CustomerName,
                    ModelName = card.ModelName,
                    BikeNo = BikeNo(card),
                    SerialToken = SerialToken(card),
                    Parts = parts
                });
        }

        return new ReturnLookupsDto
        {
            Today = HrCalendar.Day(HrCalendar.Today()),
            Jobs = jobs
        };
    }

    // Where the parts sit (owner 2026-11-19) : rack - shelf - bin
    // (Rack Management) in the default warehouse of the service
    // centers, as the Location Chart has it.
    // Key : "branchId:itemKind:itemId".
    private async Task<Dictionary<string, string>> PlacesAsync(IEnumerable<long> branches)
    {
        List<long> branchIds = branches.Distinct().ToList();

        var result = new Dictionary<string, string>();

        if (branchIds.Count == 0)
        {
            return result;
        }

        // the default warehouse of a service center
        Dictionary<long, long> branchOf =
            (await _context.Set<Warehouses>().AsNoTracking()
                .Where(x => branchIds.Contains(x.BranchId) && !x.IsDeleted && x.IsActive)
                .OrderByDescending(x => x.IsDefault).ThenBy(x => x.WarehouseId)
                .Select(x => new { x.BranchId, x.WarehouseId })
                .ToListAsync())
            .GroupBy(x => x.BranchId)
            .ToDictionary(g => g.First().WarehouseId, g => g.Key);

        List<long> warehouseIds = branchOf.Keys.ToList();

        var spareBins =
            await _context.Set<SparePartLocations>().AsNoTracking()
                .Where(x => warehouseIds.Contains(x.WarehouseId))
                .Select(x => new { x.WarehouseId, ItemId = x.SparePartId, x.RackManagementId, x.ShelfNumber, x.BinNumber })
                .ToListAsync();

        var accessoryBins =
            await _context.Set<AccessoryLocations>().AsNoTracking()
                .Where(x => warehouseIds.Contains(x.WarehouseId))
                .Select(x => new { x.WarehouseId, ItemId = x.AccessoryId, x.RackManagementId, x.ShelfNumber, x.BinNumber })
                .ToListAsync();

        var bins =
            spareBins.Select(x => new { Kind = Wp.SparePart, x.WarehouseId, x.ItemId, x.RackManagementId, x.ShelfNumber, x.BinNumber })
                .Concat(accessoryBins.Select(x => new { Kind = Wp.Accessory, x.WarehouseId, x.ItemId, x.RackManagementId, x.ShelfNumber, x.BinNumber }))
                .ToList();

        List<long> rackIds = bins.Select(x => x.RackManagementId).Distinct().ToList();

        var racks =
            await _context.Set<RackManagement>().AsNoTracking()
                .Where(x => rackIds.Contains(x.RackManagementId))
                .Select(x => new { x.RackManagementId, x.RackCode, x.RackName, x.RackZoneId })
                .ToDictionaryAsync(x => x.RackManagementId);

        Dictionary<long, string> zones =
            await _context.Set<RackZones>().AsNoTracking()
                .Where(x => warehouseIds.Contains(x.WarehouseId))
                .ToDictionaryAsync(x => x.RackZoneId, x => x.ZoneName ?? string.Empty);

        foreach (var g in bins
            .Where(x => racks.ContainsKey(x.RackManagementId))
            .OrderBy(x => racks[x.RackManagementId].RackName).ThenBy(x => x.ShelfNumber).ThenBy(x => x.BinNumber)
            .GroupBy(x => new { x.WarehouseId, x.Kind, x.ItemId }))
        {
            // in full (owner 2026-11-19) : zone, rack, shelf and bin -
            // a bin a line
            string location =
                string.Join(
                    "\n",
                    g.Select(x =>
                    {
                        var rack = racks[x.RackManagementId];

                        string zone = rack.RackZoneId.HasValue ? zones.GetValueOrDefault(rack.RackZoneId.Value, string.Empty) : string.Empty;

                        var parts = new List<string>();

                        if (zone.Length > 0)
                        {
                            parts.Add($"Zone : {zone}");
                        }

                        parts.Add($"Rack : {rack.RackName ?? rack.RackCode ?? string.Empty}");

                        if (x.ShelfNumber > 0)
                        {
                            parts.Add($"Shelf : {AppCore.Infrastructure.Repositories.Settings.ProductSettings.RackLabels.Shelf(rack.RackName, x.ShelfNumber)}");
                            parts.Add($"Bin : {x.BinNumber:00}");
                        }

                        return string.Join("   |   ", parts);
                    })
                    .Distinct());

            result[$"{branchOf[g.Key.WarehouseId]}:{g.Key.Kind}:{g.Key.ItemId}"] = location;
        }

        return result;
    }

    // The parts of the jobs come back : of the issues of the job,
    // the newest first. A return (its own number) a parts issue it
    // touches; all of them in one transaction.
    public async Task<List<PartsDocumentDto>> PostJobReturnsAsync(PostJobReturnsDto dto, long userId)
    {
        List<PostJobReturnDto> jobs =
            (dto.Jobs ?? new()).Where(x => (x.Lines ?? new()).Any(l => l.Quantity > 0)).ToList();

        if (jobs.Count == 0)
        {
            throw new InvalidOperationException("Give the quantity that comes back of one part at least.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        var result = new List<PartsDocumentDto>();

        foreach (PostJobReturnDto job in jobs)
        {
            JobCards card =
                await Cards.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == job.JobCardPublicId && !x.IsDeleted)
                ?? throw new InvalidOperationException("A job card of the return was not found.");

            var rows =
                await (from line in IssueLines.AsNoTracking()
                       join issue in Issues.AsNoTracking() on line.PartsIssueId equals issue.PartsIssueId
                       where issue.JobCardId == card.JobCardId
                       orderby issue.PartsIssueId descending, line.LineNo
                       select new { IssuePublicId = issue.PublicId, line.PartsIssueLineId, line.ItemKind, line.ItemId, line.ItemName, Room = line.Quantity - line.ReturnedQuantity })
                    .ToListAsync();

            // the returns of the job : one a parts issue
            var byIssue = new List<PostPartsReturnDto>();

            foreach (var asked in job.Lines.Where(x => x.Quantity > 0).GroupBy(x => new { x.ItemKind, x.ItemId }))
            {
                decimal need = Ws.Round(asked.Sum(x => x.Quantity));

                var lines = rows.Where(x => x.ItemKind == asked.Key.ItemKind && x.ItemId == asked.Key.ItemId && x.Room > 0m).ToList();

                decimal room = lines.Sum(x => x.Room);

                if (need > room)
                {
                    string name = rows.FirstOrDefault(x => x.ItemKind == asked.Key.ItemKind && x.ItemId == asked.Key.ItemId)?.ItemName ?? "A part";

                    throw new InvalidOperationException($"{name} : only {Wp.Qty(Math.Max(0m, room))} of {card.JobCardNo} can still come back.");
                }

                foreach (var line in lines)
                {
                    if (need <= 0m)
                    {
                        break;
                    }

                    decimal take = Math.Min(line.Room, need);

                    PostPartsReturnDto? target = byIssue.FirstOrDefault(x => x.IssuePublicId == line.IssuePublicId);

                    if (target == null)
                    {
                        target = new PostPartsReturnDto { IssuePublicId = line.IssuePublicId, ReturnDate = dto.ReturnDate, Remarks = dto.Remarks };

                        byIssue.Add(target);
                    }

                    target.Lines.Add(new PartsLineDto { SourceLineId = line.PartsIssueLineId, ItemKind = line.ItemKind, ItemId = line.ItemId, Quantity = take });

                    need -= take;
                }
            }

            foreach (PostPartsReturnDto one in byIssue)
            {
                result.Add(await PostReturnCoreAsync(one, userId));
            }
        }

        await transaction.CommitAsync();

        return result;
    }

    // The return of the parts of ONE issue (inside the transaction
    // of the caller)
    private async Task<PartsDocumentDto> PostReturnCoreAsync(PostPartsReturnDto dto, long userId)
    {
        DateOnly date =
            HrCalendar.ParseDay(dto.ReturnDate)
            ?? throw new InvalidOperationException("Give the date of the return.");

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException("The date of a return cannot be in the future.");
        }

        PartsIssues issue =
            await Issues.FirstOrDefaultAsync(x => x.PublicId == dto.IssuePublicId)
            ?? throw new InvalidOperationException("Pick the parts issue the parts come back of.");

        if (date < issue.IssueDate)
        {
            throw new InvalidOperationException($"The return cannot be dated before {issue.IssueNo} ({HrCalendar.Day(issue.IssueDate)}).");
        }

        JobCards card =
            await Cards.AsNoTracking().FirstOrDefaultAsync(x => x.JobCardId == issue.JobCardId)
            ?? throw new InvalidOperationException("The job card of the issue was not found.");

        if (card.Status == Ws.Invoiced || card.Status == Ws.Delivered)
        {
            throw new InvalidOperationException($"{card.JobCardNo} is {card.Status} : its parts are billed. Use a Service Return.");
        }

        Warehouses warehouse =
            await _context.Set<Warehouses>().AsNoTracking().FirstOrDefaultAsync(x => x.WarehouseId == issue.WarehouseId)
            ?? throw new InvalidOperationException("The warehouse of the issue was not found.");

        List<PartsLineDto> lines = (dto.Lines ?? new()).Where(x => x.Quantity > 0).ToList();

        if (lines.Count == 0)
        {
            throw new InvalidOperationException("Give the quantity that comes back on one line at least.");
        }

        List<PartsIssueLines> issueLines = await IssueLines.Where(x => x.PartsIssueId == issue.PartsIssueId).ToListAsync();

        if (lines.GroupBy(x => x.SourceLineId).Any(x => x.Count() > 1))
        {
            throw new InvalidOperationException("A line of the issue is on the return twice.");
        }

        await _numberService.ResolvePeriodAsync(issue.BranchId, date);

        // The slices the issue took, and what earlier returns put back
        List<long> issueLineIds = issueLines.Select(x => x.PartsIssueLineId).ToList();

        List<StockAllocations> allocations =
            await _context.Set<StockAllocations>()
                .Where(x => x.DocumentType == VoucherTypes.WorkshopPartsIssue && x.DocumentId == issue.PartsIssueId && issueLineIds.Contains(x.DocumentLineId) && !x.IsReversed)
                .OrderBy(x => x.StockAllocationId)
                .ToListAsync();

        List<long> allocationIds = allocations.Select(x => x.StockAllocationId).ToList();

        var back =
            (await _context.Set<PartsReturnAllocations>().AsNoTracking()
                .Where(x => allocationIds.Contains(x.StockAllocationId))
                .GroupBy(x => x.StockAllocationId)
                .Select(g => new { g.Key, Quantity = g.Sum(x => x.Quantity), Value = g.Sum(x => x.Value) })
                .ToListAsync())
            .ToDictionary(x => x.Key);

        long[] batchIds = allocations.Select(x => x.StockBatchId).Distinct().ToArray();

        if (batchIds.Length > 0)
        {
            await _context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"StockBatches\" WHERE \"StockBatchId\" = ANY({0}) FOR UPDATE",
                batchIds);
        }

        Dictionary<long, StockBatches> batches =
            (await _context.Set<StockBatches>().Where(x => batchIds.Contains(x.StockBatchId)).ToListAsync())
            .ToDictionary(x => x.StockBatchId);

        Dictionary<string, Item> items =
            await ItemsAsync(issueLines.Select(x => new PartsLineDto { ItemKind = x.ItemKind, ItemId = x.ItemId }));

        DateTime now = DateTime.UtcNow;

        string returnNo = (await _numberService.NextAsync(VoucherTypes.WorkshopPartsReturn, issue.BranchId, date)).VoucherNo;

        var entity =
            new PartsReturns
            {
                ReturnNo = returnNo,
                ReturnDate = date,
                BranchId = issue.BranchId,
                WarehouseId = issue.WarehouseId,
                JobCardId = issue.JobCardId,
                PartsIssueId = issue.PartsIssueId,
                Status = Wp.Posted,
                Remarks = Ws.Clean(dto.Remarks, 500, "Remarks"),
                CreatedBy = userId,
                CreatedDate = now
            };

        Returns.Add(entity);

        await _context.SaveChangesAsync();

        var debit = new Dictionary<string, decimal>();
        var credit = new Dictionary<string, decimal>();

        // Journal groups in the owner's format (2026-11-29) : one
        // group per Workshop WIP ledger, against its inventory
        // ledgers (one : many)
        var pairs = new Dictionary<string, Dictionary<string, decimal>>();

        void Pair(string wip, string inventory, decimal amount)
        {
            if (!pairs.TryGetValue(wip, out Dictionary<string, decimal>? inner))
            {
                inner = new Dictionary<string, decimal>();

                pairs[wip] = inner;
            }

            inner[inventory] = (inner.TryGetValue(inventory, out decimal sofar) ? sofar : 0m) + amount;
        }

        string narration = Wp.Limit($"Parts returned from job card {card.JobCardNo} ({card.CustomerName}), issue {issue.IssueNo}", 300);

        // what comes back of each part with this return ("kind:id")
        var cameBack = new Dictionary<string, decimal>();

        PartsRequisitions? requisition =
            issue.PartsRequisitionId == null ? null : await Requisitions.FirstOrDefaultAsync(x => x.PartsRequisitionId == issue.PartsRequisitionId);

        List<PartsRequisitionLines> requisitionLines =
            requisition == null ? new() : await RequisitionLines.Where(x => x.PartsRequisitionId == requisition.PartsRequisitionId).ToListAsync();

        int lineNo = 0;

        foreach (PartsLineDto line in lines)
        {
            PartsIssueLines source =
                issueLines.FirstOrDefault(x => x.PartsIssueLineId == line.SourceLineId)
                ?? throw new InvalidOperationException($"A line of the return is not a line of {issue.IssueNo}.");

            decimal quantity = Ws.Round(line.Quantity);

            decimal room = source.Quantity - source.ReturnedQuantity;

            if (quantity > room)
            {
                throw new InvalidOperationException($"{source.ItemName} : only {Wp.Qty(Math.Max(0m, room))} of {issue.IssueNo} can still come back.");
            }

            items.TryGetValue(Key(source.ItemKind, source.ItemId), out Item? item);

            var saved =
                new PartsReturnLines
                {
                    PartsReturnId = entity.PartsReturnId,
                    LineNo = ++lineNo,
                    PartsIssueLineId = source.PartsIssueLineId,
                    ItemKind = source.ItemKind,
                    ItemId = source.ItemId,
                    ItemCode = source.ItemCode,
                    ItemName = source.ItemName,
                    Quantity = quantity,
                    Note = Ws.Clean(line.Note, 200, "Note")
                };

            ReturnLines.Add(saved);

            await _context.SaveChangesAsync();

            decimal need = quantity;
            decimal lineCost = 0m;

            foreach (StockAllocations allocation in allocations.Where(x => x.DocumentLineId == source.PartsIssueLineId))
            {
                if (need <= 0m)
                {
                    break;
                }

                decimal backQuantity = back.TryGetValue(allocation.StockAllocationId, out var done) ? done.Quantity : 0m;
                decimal backValue = done?.Value ?? 0m;

                decimal sliceRoom = allocation.Quantity - backQuantity;

                if (sliceRoom <= 0m)
                {
                    continue;
                }

                decimal take = Math.Min(sliceRoom, need);

                // The last units of a slice take the value that is left
                decimal value =
                    take == sliceRoom
                        ? allocation.Value - backValue
                        : Math.Min(decimal.Round(take * allocation.UnitCost, 0, MidpointRounding.AwayFromZero), allocation.Value - backValue);

                if (!batches.TryGetValue(allocation.StockBatchId, out StockBatches? batch))
                {
                    throw new InvalidOperationException($"{source.ItemName} : a batch of {issue.IssueNo} was not found.");
                }

                string inventoryLedger =
                    string.IsNullOrWhiteSpace(batch.InventoryLedgerCode) ? (item?.InventoryLedgerCode ?? string.Empty) : batch.InventoryLedgerCode.Trim();

                if (inventoryLedger.Length == 0)
                {
                    throw new InvalidOperationException($"{source.ItemName} has no inventory ledger (Product Settings).");
                }

                _context.Set<StockMovements>().Add(
                    new StockMovements
                    {
                        StockBatchId = batch.StockBatchId,
                        ProductType = Wp.ProductType(source.ItemKind),
                        ProductId = batch.ProductId,
                        BranchId = entity.BranchId,
                        WarehouseId = entity.WarehouseId,
                        Bucket = Wp.BucketOnHand,
                        MovementType = Wp.MoveReturn,
                        QuantityIn = take,
                        QuantityOut = 0m,
                        UnitCost = batch.UnitCost,
                        Value = value,
                        DocumentType = VoucherTypes.WorkshopPartsReturn,
                        DocumentId = entity.PartsReturnId,
                        DocumentLineId = saved.PartsReturnLineId,
                        DocumentNo = entity.ReturnNo,
                        DocumentDate = entity.ReturnDate,
                        IsReversal = false,
                        Narration = narration,
                        CreatedBy = userId,
                        CreatedDate = now
                    });

                _context.Set<PartsReturnAllocations>().Add(
                    new PartsReturnAllocations
                    {
                        PartsReturnLineId = saved.PartsReturnLineId,
                        StockAllocationId = allocation.StockAllocationId,
                        StockBatchId = batch.StockBatchId,
                        Quantity = take,
                        Value = value
                    });

                batch.QuantityOnHand += take;
                batch.QuantityOut -= take;
                batch.RemainingValue += value;

                if (batch.Status == Wp.BatchClosed)
                {
                    batch.Status = batch.QuantityInTransit > 0m ? Wp.BatchInTransit : Wp.BatchOnHand;
                }

                batch.ModifiedBy = userId;
                batch.ModifiedDate = now;

                need -= take;
                lineCost += value;

                debit[inventoryLedger] = (debit.TryGetValue(inventoryLedger, out decimal d) ? d : 0m) + value;

                Pair(source.WipLedgerCode.Trim(), inventoryLedger, value);
            }

            if (need > 0m)
            {
                throw new InvalidOperationException($"{source.ItemName} : the batches of {issue.IssueNo} have no room for {Wp.Qty(need)} more.");
            }

            saved.Cost = lineCost;

            source.ReturnedQuantity += quantity;
            source.ReturnedCost += lineCost;

            string wipLedger = source.WipLedgerCode.Trim();

            if (wipLedger.Length == 0)
            {
                throw new InvalidOperationException($"{source.ItemName} : the WIP ledger of {issue.IssueNo} is not known.");
            }

            credit[wipLedger] = (credit.TryGetValue(wipLedger, out decimal c) ? c : 0m) + lineCost;

            PartsRequisitionLines? asked = requisitionLines.FirstOrDefault(x => x.PartsRequisitionLineId == source.PartsRequisitionLineId);

            if (asked != null)
            {
                asked.IssuedQuantity = Math.Max(0m, asked.IssuedQuantity - quantity);

                // A returned part is not needed (owner 2026-12-09) : the
                // requirement comes down with it, the job does not wait
                // for it any more
                asked.Quantity = Math.Max(asked.IssuedQuantity, asked.Quantity - quantity);
            }

            if (source.ItemId != null)
            {
                string backKey = $"{source.ItemKind}:{source.ItemId}";

                cameBack[backKey] = (cameBack.TryGetValue(backKey, out decimal soFarBack) ? soFarBack : 0m) + quantity;
            }
        }

        // The job card follows (owner 2026-12-09) : its part line, its
        // amount and its Parts total come down by what came back, so
        // the bill charges what is used. A part that came back in full
        // leaves the card.
        if (cameBack.Count > 0)
        {
            List<JobCardParts> cardParts =
                await _context.Set<JobCardParts>().Where(x => x.JobCardId == card.JobCardId).OrderByDescending(x => x.LineNo).ToListAsync();

            Dictionary<string, decimal> stillIssued = await Wp.IssuedByItemAsync(_context, card.JobCardId);

            foreach (KeyValuePair<string, decimal> came in cameBack)
            {
                // (the issue lines are not saved yet : what the job still
                // holds is the saved figure less this return)
                decimal holds = Math.Max(0m, stillIssued.GetValueOrDefault(came.Key) - came.Value);

                decimal left = came.Value;

                foreach (JobCardParts part in cardParts.Where(x => x.ItemId != null && $"{x.ItemKind}:{x.ItemId}" == came.Key))
                {
                    if (left <= 0m)
                    {
                        break;
                    }

                    decimal take = Math.Min(left, part.Quantity);

                    part.Quantity -= take;
                    part.Amount = Math.Round(part.Quantity * part.Rate, 2);

                    left -= take;
                }

                // never below what the job still holds
                decimal onCard = cardParts.Where(x => x.ItemId != null && $"{x.ItemKind}:{x.ItemId}" == came.Key).Sum(x => x.Quantity);

                if (onCard < holds)
                {
                    JobCardParts? first = cardParts.LastOrDefault(x => x.ItemId != null && $"{x.ItemKind}:{x.ItemId}" == came.Key);

                    if (first != null)
                    {
                        first.Quantity += holds - onCard;
                        first.Amount = Math.Round(first.Quantity * first.Rate, 2);
                    }
                }
            }

            List<JobCardParts> gone = cardParts.Where(x => x.ItemId != null && x.Quantity <= 0m && cameBack.ContainsKey($"{x.ItemKind}:{x.ItemId}")).ToList();

            if (gone.Count > 0)
            {
                _context.Set<JobCardParts>().RemoveRange(gone);
            }

            JobCards? cardRow = await Cards.FirstOrDefaultAsync(x => x.JobCardId == card.JobCardId);

            if (cardRow != null)
            {
                cardRow.PartsTotal = cardParts.Except(gone).Sum(x => x.Amount);
                cardRow.ModifiedBy = userId;
                cardRow.ModifiedDate = DateTime.UtcNow;
            }
        }

        entity.TotalCost = debit.Values.Sum();

        if (requisition != null)
        {
            SetRequisitionStatus(requisition, requisitionLines, userId);
        }

        Ws.AddHistory(_context, ReturnEntity, entity.PartsReturnId, "Create", "Parts Returned", $"{entity.ReturnNo} : {lines.Count} part(s), quantity {Wp.Qty(lines.Sum(x => x.Quantity))}, cost {entity.TotalCost:0.00}, back to {warehouse.WarehouseName} from {card.JobCardNo} ({issue.IssueNo}).", userId);

        await _context.SaveChangesAsync();

        //-------------------------------------------------------
        // The journal : Dr inventory, Cr Workshop WIP
        //-------------------------------------------------------

        if (entity.TotalCost > 0m)
        {
            var postingLines = new List<VoucherPostingLine>();

            // one group per WIP ledger : Dr its inventory ledgers / Cr WIP
            int group = 0;

            foreach (KeyValuePair<string, Dictionary<string, decimal>> pair in pairs)
            {
                List<KeyValuePair<string, decimal>> parts = pair.Value.Where(x => x.Value > 0m).ToList();

                if (parts.Count == 0)
                {
                    continue;
                }

                group++;

                postingLines.AddRange(parts.Select(x => new VoucherPostingLine { GroupNo = group, LedgerCode = x.Key, Debit = x.Value, Narration = narration }));

                postingLines.Add(new VoucherPostingLine { GroupNo = group, LedgerCode = pair.Key, Credit = parts.Sum(x => x.Value), Narration = narration });
            }

            await _postingService.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.WorkshopPartsReturn,
                    VoucherId = entity.PartsReturnId,
                    VoucherNo = entity.ReturnNo,
                    VoucherDate = entity.ReturnDate,
                    BranchId = entity.BranchId,
                    ReferenceNo = issue.IssueNo,
                    Narration = narration,
                    Lines = postingLines
                },
                userId);
        }

        return await FullAsync(entity);
    }


    //===========================================================
    // Parts Back-Orders : requisition lines still waiting that the
    // service center has not enough stock for (oldest first)
    //===========================================================

    public async Task<List<PartsBackOrderDto>> GetBackOrdersAsync()
    {
        List<PartsRequisitions> requisitions =
            await Requisitions.AsNoTracking()
                .Where(x => !x.IsDeleted && Wp.Waiting.Contains(x.Status))
                .OrderBy(x => x.RequisitionDate).ThenBy(x => x.PartsRequisitionId)
                .ToListAsync();

        if (requisitions.Count == 0)
        {
            return new List<PartsBackOrderDto>();
        }

        List<long> ids = requisitions.Select(x => x.PartsRequisitionId).ToList();

        List<PartsRequisitionLines> lines =
            await RequisitionLines.AsNoTracking()
                .Where(x => ids.Contains(x.PartsRequisitionId) && x.Quantity > x.IssuedQuantity)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        Names names = await NamesAsync(requisitions.Select(x => x.JobCardId));

        // Stock by branch (through the warehouse of the movement)
        Dictionary<long, long> warehouseBranch =
            (await _context.Set<Warehouses>().AsNoTracking().Select(x => new { x.WarehouseId, x.BranchId }).ToListAsync())
            .ToDictionary(x => x.WarehouseId, x => x.BranchId);

        var stock =
            await _context.Set<StockMovements>().AsNoTracking()
                .Where(x => x.Bucket == Wp.BucketOnHand && x.WarehouseId != null && (x.ProductType == "SP" || x.ProductType == "AC"))
                .GroupBy(x => new { x.ProductType, x.ProductId, x.WarehouseId })
                .Select(g => new { g.Key.ProductType, g.Key.ProductId, g.Key.WarehouseId, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync();

        // item : branch : quantity
        var here = new Dictionary<string, Dictionary<long, decimal>>();

        foreach (var row in stock.Where(x => x.Quantity > 0))
        {
            string key = Key(row.ProductType == "AC" ? Wp.Accessory : Wp.SparePart, row.ProductId);

            long branchId = warehouseBranch.TryGetValue(row.WarehouseId!.Value, out long branch) ? branch : 0;

            if (!here.TryGetValue(key, out Dictionary<long, decimal>? byBranch))
            {
                here[key] = byBranch = new Dictionary<long, decimal>();
            }

            byBranch[branchId] = (byBranch.TryGetValue(branchId, out decimal q) ? q : 0m) + row.Quantity;
        }

        var result = new List<PartsBackOrderDto>();

        foreach (PartsRequisitions requisition in requisitions)
        {
            names.Cards.TryGetValue(requisition.JobCardId, out JobCards? card);

            foreach (PartsRequisitionLines line in lines.Where(x => x.PartsRequisitionId == requisition.PartsRequisitionId))
            {
                string key = Key(line.ItemKind, line.ItemId);

                here.TryGetValue(key, out Dictionary<long, decimal>? byBranch);

                decimal available = byBranch != null && byBranch.TryGetValue(requisition.BranchId, out decimal q) ? q : 0m;

                decimal waiting = line.Quantity - line.IssuedQuantity;

                decimal covered = Math.Min(available, waiting);

                // the next requisition sees what this one leaves
                if (byBranch != null && covered > 0m)
                {
                    byBranch[requisition.BranchId] = available - covered;
                }

                if (waiting - covered <= 0m)
                {
                    continue;
                }

                result.Add(
                    new PartsBackOrderDto
                    {
                        RequisitionNo = requisition.RequisitionNo,
                        RequisitionPublicId = requisition.PublicId,
                        RequisitionDate = HrCalendar.Day(requisition.RequisitionDate),
                        BranchId = requisition.BranchId,
                        BranchName = Names.Of(names.Branches, requisition.BranchId),
                        JobCardNo = card?.JobCardNo ?? string.Empty,
                        CustomerName = card?.CustomerName ?? string.Empty,
                        ItemKind = line.ItemKind,
                        ItemId = line.ItemId,
                        ItemCode = line.ItemCode,
                        ItemName = line.ItemName,
                        Requested = line.Quantity,
                        Issued = line.IssuedQuantity,
                        Waiting = waiting,
                        Available = covered,
                        Short = waiting - covered,
                        ElsewhereOnHand = byBranch == null ? 0m : byBranch.Where(x => x.Key != requisition.BranchId).Sum(x => x.Value)
                    });
            }
        }

        return result;
    }
}
