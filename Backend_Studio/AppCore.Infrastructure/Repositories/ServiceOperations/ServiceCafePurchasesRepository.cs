//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.ClientSettings;
using AppCore.Domain.Entities.VatManagement.VatSetup;
using AppCore.Domain.Platform.Inventory;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Service Cafe > Purchase - Cafe (hand-written, owner 2026-12-20;
// NEVER run Code Sync; tables made by ServiceCafe_Purchases.sql)
//
// The purchase engine of Motor Bikes / Spare Parts / Accessories
// takes only its own three product tables, so the cafe has its own
// small purchase, with the same rules :
//
//   - a service center buys; the stock is of that service center
//   - supplier : an active Supplier Profile of Supply Type General,
//     linked by its code and its Payable Ledger, like the others
//   - only items with the Stock Item tick
//   - cost per piece in whole taka
//   - Draft -> Posted : Post makes the journal at once
//       Dr the Inventory ledger of each item (debit lines first)
//       Cr the supplier (one line, party Supplier)
//     and one stock batch per line. Paid later by Payment Voucher.
//   - stock goes out oldest batch first (FIFO), like Spare Parts
//   - Cancel (posted) : only while nothing of its batches went out;
//     the journal is reversed, the batches are no stock any more
//   - VAT Bill tick (owner 2026-12-23) : the VAT is inside the unit
//     costs; it leaves the stock cost and is debited to the VAT
//     Current Account of the cafe (VAT-CF)
//===============================================================

public class CafePurchasesRepository
    : ICafePurchasesRepository
{
    private const string Entity = "Cafe Purchase";

    private const string SupplyType = "General";

    private const int MaxLines = 50;

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    private readonly IVatApplicabilityService _vat;

    // Purchase VAT type of the cafe (VAT Management > Purchase VAT)
    private const string VatType = "Service Cafe";

    public CafePurchasesRepository(AppDbContext context, IVoucherNumberService numbers, IVoucherPostingService posting, IVatApplicabilityService vat)
    {
        _vat = vat;
        _context = context;
        _numbers = numbers;
        _posting = posting;
    }

    private DbSet<CafePurchases> Purchases => _context.Set<CafePurchases>();

    private DbSet<CafePurchaseLines> Lines => _context.Set<CafePurchaseLines>();

    private DbSet<CafeStockBatches> Batches => _context.Set<CafeStockBatches>();

    //===========================================================
    // Helpers
    //===========================================================

    // Business date : Bangladesh time
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Day(DateOnly date) =>
        date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateOnly? ParseDay(string? text) =>
        DateOnly.TryParseExact((text ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date)
            ? date
            : null;

    private static string Taka(decimal value) =>
        value.ToString("#,0.##", CultureInfo.InvariantCulture);

    // The input VAT rate of a VAT Bill on a date : the switch
    // "Purchase VAT Applicable : Service Cafe" ON and a Service Cafe
    // rate with input credit on Purchase VAT. 0 : none.
    private async Task<decimal> VatRateAsync(DateOnly date)
    {
        if (!(await _vat.GetAsync("CF", date)).PurchaseVatApplicable)
        {
            return 0m;
        }

        PurchaseVat? rule =
            await _context.Set<PurchaseVat>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status && x.VatType == VatType && x.EffectiveFrom <= date && x.ValidTo >= date)
                .OrderByDescending(x => x.EffectiveFrom)
                .FirstOrDefaultAsync();

        return rule == null || !rule.InputCreditAllowed || rule.VatRate <= 0m ? 0m : rule.VatRate;
    }

    // Workshop Configuration : Cafe Purchase Cost In Fraction
    private async Task<bool> CostFractionAsync() =>
        await _context.Set<WorkshopConfiguration>().AsNoTracking()
            .OrderBy(x => x.WorkshopConfigurationId)
            .Select(x => x.CafeCostFraction)
            .FirstOrDefaultAsync();

    // the VAT inside one unit cost
    private static decimal UnitVat(decimal unitCost, decimal rate) =>
        rate > 0m ? Ws.Round(unitCost * rate / (100m + rate)) : 0m;

    // Works out the VAT inside the lines of a VAT Bill
    private async Task ApplyVatAsync(CafePurchases purchase, List<CafePurchaseLines> lines)
    {
        decimal rate = purchase.IsVatBill ? await VatRateAsync(purchase.PurchaseDate) : 0m;

        if (purchase.IsVatBill && rate <= 0m)
        {
            throw new InvalidOperationException("VAT Bill : no input VAT for the Service Cafe on this date. Add the Service Cafe rate on VAT Management > Purchase VAT (switch Purchase VAT Applicable : Service Cafe ON), or take the VAT Bill tick off.");
        }

        foreach (CafePurchaseLines line in lines)
        {
            line.VatAmount = Ws.Round(line.Quantity * UnitVat(line.UnitCost, rate));
        }

        purchase.VatRate = rate;
        purchase.VatAmount = lines.Sum(x => x.VatAmount);
    }

    // The service center of the user; Block : why the page cannot
    // be used on this branch
    private async Task<(string Name, string Block)> CenterAsync(long branchId)
    {
        WsLookupDto? center = (await Ws.BranchesAsync(_context)).FirstOrDefault(x => x.Id == branchId);

        return center == null
            ? (string.Empty, "Purchase - Cafe works in a service center. Choose a service center as the working branch.")
            : (center.Name, string.Empty);
    }

    private async Task<CafePurchases> FindAsync(Guid publicId) =>
        await Purchases.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
        ?? throw new KeyNotFoundException("The cafe purchase was not found.");

    private static void MustBeDraft(CafePurchases purchase, string what)
    {
        if (purchase.Status != CafePurchaseStatuses.Draft)
        {
            throw new InvalidOperationException(
                purchase.Status == CafePurchaseStatuses.Cancelled
                    ? $"{purchase.PurchaseNo} is cancelled : it cannot be {what}."
                    : $"{purchase.PurchaseNo} is posted already : it cannot be {what}.");
        }
    }

    private static CafePurchaseDto ToDto(CafePurchases x, string branchName, List<CafePurchaseLines>? lines, int lineCount) =>
        new CafePurchaseDto
        {
            CafePurchaseId = x.CafePurchaseId,
            PublicId = x.PublicId,
            PurchaseNo = x.PurchaseNo,
            PurchaseDate = Day(x.PurchaseDate),
            BranchId = x.BranchId,
            BranchName = branchName,
            SupplierCode = x.SupplierCode,
            SupplierName = x.SupplierName,
            SupplierInvoiceNo = x.SupplierInvoiceNo,
            Remarks = x.Remarks,
            TotalAmount = x.TotalAmount,
            IsVatBill = x.IsVatBill,
            VatRate = x.VatRate,
            VatAmount = x.VatAmount,
            Status = x.Status,
            CancelReason = x.CancelReason,
            LineCount = lineCount,
            Lines =
                (lines ?? new List<CafePurchaseLines>())
                    .OrderBy(l => l.LineNo)
                    .Select(l => new CafePurchaseLineDto
                    {
                        CafeItemId = l.CafeItemId,
                        ItemCode = l.ItemCode,
                        ItemName = l.ItemName,
                        UnitName = l.UnitName,
                        Quantity = l.Quantity,
                        UnitCost = l.UnitCost,
                        Amount = l.Amount
                    })
                    .ToList()
        };

    //===========================================================
    // Read
    //===========================================================

    public async Task<List<CafePurchaseDto>> GetListAsync(long branchId, string? from, string? to, string? search)
    {
        string find = (search ?? string.Empty).Trim().ToLower();

        IQueryable<CafePurchases> query =
            Purchases.AsNoTracking().Where(x => !x.IsDeleted && x.BranchId == branchId);

        if (find.Length > 0)
        {
            // a search looks at every date
            query =
                query.Where(x =>
                    x.PurchaseNo.ToLower().Contains(find)
                    || x.SupplierName.ToLower().Contains(find)
                    || x.SupplierInvoiceNo.ToLower().Contains(find));
        }
        else
        {
            DateOnly today = Today();

            DateOnly first = ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

            DateOnly last = ParseDay(to) ?? first.AddMonths(1).AddDays(-1);

            query = query.Where(x => x.PurchaseDate >= first && x.PurchaseDate <= last);
        }

        List<CafePurchases> rows =
            await query.OrderByDescending(x => x.PurchaseDate).ThenByDescending(x => x.CafePurchaseId).Take(1000).ToListAsync();

        List<long> ids = rows.Select(x => x.CafePurchaseId).ToList();

        Dictionary<long, int> counts =
            (await Lines.AsNoTracking()
                .Where(x => ids.Contains(x.CafePurchaseId))
                .GroupBy(x => x.CafePurchaseId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Count);

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return rows
            .Select(x => ToDto(x, names.GetValueOrDefault(x.BranchId) ?? string.Empty, null, counts.GetValueOrDefault(x.CafePurchaseId)))
            .ToList();
    }

    public async Task<CafePurchaseSetupDto> GetSetupAsync(long branchId)
    {
        (string name, string block) = await CenterAsync(branchId);

        List<CafePurchaseSupplierDto> suppliers =
            await _context.Set<SupplierProfiles>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.SupplyType == SupplyType)
                .OrderBy(x => x.DisplayName)
                .Select(x => new CafePurchaseSupplierDto { Code = x.SupplierCode, Name = x.DisplayName })
                .ToListAsync();

        Dictionary<long, decimal> stock =
            (await Batches.AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsCancelled)
                .GroupBy(x => x.CafeItemId)
                .Select(g => new { g.Key, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Quantity);

        Dictionary<long, string> categoryNames =
            await _context.Set<CafeCategories>().AsNoTracking().ToDictionaryAsync(x => x.CafeCategoryId, x => x.Name);

        Dictionary<long, string> subCategoryNames =
            await _context.Set<CafeSubCategories>().AsNoTracking().ToDictionaryAsync(x => x.CafeSubCategoryId, x => x.Name);

        List<CafePurchaseItemDto> items =
            (await _context.Set<CafeItems>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.IsStockItem && x.CafeSubCategoryId > 0)
                .OrderBy(x => x.Name)
                .Select(x => new { x.CafeItemId, x.Code, x.Name, x.UnitName, x.CafeCategoryId, x.CafeSubCategoryId })
                .ToListAsync())
            .Select(x => new CafePurchaseItemDto
            {
                CafeItemId = x.CafeItemId,
                Code = x.Code,
                Name = x.Name,
                UnitName = x.UnitName,
                CafeCategoryId = x.CafeCategoryId,
                CategoryName = categoryNames.GetValueOrDefault(x.CafeCategoryId) ?? string.Empty,
                CafeSubCategoryId = x.CafeSubCategoryId,
                SubCategoryName = subCategoryNames.GetValueOrDefault(x.CafeSubCategoryId) ?? string.Empty,
                StockQuantity = stock.GetValueOrDefault(x.CafeItemId)
            })
            .ToList();

        return new CafePurchaseSetupDto
        {
            BranchId = branchId,
            BranchName = name,
            Block = block,
            VatRate = await VatRateAsync(Today()),
            AllowCostFraction = await CostFractionAsync(),
            Suppliers = suppliers,
            Items = items
        };
    }

    public async Task<string> PeekNoAsync(long branchId, string? date)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            return string.Empty;
        }

        return (await _numbers.PeekAsync(VoucherTypes.PurchaseCafe, branchId, ParseDay(date) ?? Today())).VoucherNo;
    }

    public async Task<CafePurchaseDto> GetAsync(Guid publicId)
    {
        CafePurchases purchase =
            await Purchases.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The cafe purchase was not found.");

        List<CafePurchaseLines> lines =
            await Lines.AsNoTracking().Where(x => x.CafePurchaseId == purchase.CafePurchaseId).ToListAsync();

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return ToDto(purchase, names.GetValueOrDefault(purchase.BranchId) ?? string.Empty, lines, lines.Count);
    }

    //===========================================================
    // Cafe Stock (read only)
    //===========================================================

    public async Task<CafeStockDto> GetStockAsync(long branchId)
    {
        (string name, string block) = await CenterAsync(branchId);

        var held =
            (await Batches.AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsCancelled)
                .GroupBy(x => x.CafeItemId)
                .Select(g => new
                {
                    g.Key,
                    In = g.Sum(x => x.QuantityIn),
                    Out = g.Sum(x => x.QuantityOut),
                    Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut),
                    Value = g.Sum(x => (x.QuantityIn - x.QuantityOut) * x.UnitCost),
                    Count = g.Count(x => x.QuantityIn > x.QuantityOut)
                })
                .ToListAsync())
            .ToDictionary(x => x.Key);

        Dictionary<long, string> categoryNames =
            await _context.Set<CafeCategories>().AsNoTracking().ToDictionaryAsync(x => x.CafeCategoryId, x => x.Name);

        Dictionary<long, string> subCategoryNames =
            await _context.Set<CafeSubCategories>().AsNoTracking().ToDictionaryAsync(x => x.CafeSubCategoryId, x => x.Name);

        // every stock item; an inactive one only while it holds stock
        List<CafeStockRowDto> items =
            (await _context.Set<CafeItems>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsStockItem)
                .OrderBy(x => x.Name)
                .ToListAsync())
            .Where(x => x.IsActive || (held.TryGetValue(x.CafeItemId, out var h) && h.Quantity > 0m))
            .Select(x =>
            {
                held.TryGetValue(x.CafeItemId, out var stock);

                return new CafeStockRowDto
                {
                    CafeItemId = x.CafeItemId,
                    Code = x.Code,
                    Name = x.Name,
                    CategoryName = categoryNames.GetValueOrDefault(x.CafeCategoryId) ?? string.Empty,
                    SubCategoryName = subCategoryNames.GetValueOrDefault(x.CafeSubCategoryId) ?? string.Empty,
                    UnitName = x.UnitName,
                    IsOneDayValidity = x.IsOneDayValidity,
                    IsWelcomeDrink = x.IsWelcomeDrink,
                    IsActive = x.IsActive,
                    StockQuantity = stock?.Quantity ?? 0m,
                    QuantityIn = stock?.In ?? 0m,
                    QuantityOut = stock?.Out ?? 0m,
                    StockValue = Ws.Round(stock?.Value ?? 0m),
                    BatchCount = stock?.Count ?? 0,
                    SalePrice = x.SalePrice
                };
            })
            .ToList();

        return new CafeStockDto
        {
            BranchId = branchId,
            BranchName = name,
            Block = block,
            Items = items
        };
    }

    public async Task<List<CafeStockBatchDto>> GetStockBatchesAsync(long branchId, long cafeItemId) =>
        (await Batches.AsNoTracking()
            .Where(x => x.BranchId == branchId && x.CafeItemId == cafeItemId && !x.IsCancelled)
            .OrderBy(x => x.ReceivedDate)
            .ThenBy(x => x.CafeStockBatchId)
            .ToListAsync())
        .Select(x => new CafeStockBatchDto
        {
            BatchNo = x.BatchNo,
            SourceType = x.SourceType,
            SourceNo = x.SourceNo,
            ReceivedDate = Day(x.ReceivedDate),
            QuantityIn = x.QuantityIn,
            QuantityOut = x.QuantityOut,
            Balance = x.QuantityIn - x.QuantityOut,
            UnitCost = x.UnitCost,
            Value = Ws.Round((x.QuantityIn - x.QuantityOut) * x.UnitCost)
        })
        .ToList();

    //===========================================================
    // Draft : add / change / delete
    //===========================================================

    // The supplier of the page : active, Supply Type General, with
    // its Payable Ledger
    private async Task<SupplierProfiles> SupplierAsync(string? code)
    {
        string supplierCode = (code ?? string.Empty).Trim();

        if (supplierCode.Length == 0)
        {
            throw new InvalidOperationException("Choose the supplier.");
        }

        SupplierProfiles supplier =
            await _context.Set<SupplierProfiles>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.SupplierCode == supplierCode && !x.IsDeleted)
            ?? throw new InvalidOperationException($"Supplier {supplierCode} was not found.");

        if (!supplier.IsActive)
        {
            throw new InvalidOperationException($"Supplier {supplier.DisplayName} is inactive.");
        }

        if (supplier.SupplyType != SupplyType)
        {
            throw new InvalidOperationException($"Supplier {supplier.DisplayName} supplies {supplier.SupplyType}; this page takes {SupplyType} suppliers.");
        }

        if (string.IsNullOrWhiteSpace(supplier.PayableLedgerCode))
        {
            throw new InvalidOperationException($"Supplier {supplier.DisplayName} has no Payable Ledger. Save the Supplier Profile again to make it.");
        }

        return supplier;
    }

    // The lines as they will be saved : checked, in the order given
    private async Task<List<CafePurchaseLines>> LinesAsync(CafePurchaseDto dto)
    {
        List<CafePurchaseLineDto> given = (dto.Lines ?? new List<CafePurchaseLineDto>()).Where(x => x.CafeItemId > 0).ToList();

        bool costFraction = await CostFractionAsync();

        if (given.Count == 0)
        {
            throw new InvalidOperationException("Add at least one item.");
        }

        if (given.Count > MaxLines)
        {
            throw new InvalidOperationException($"One purchase takes up to {MaxLines} items.");
        }

        if (given.GroupBy(x => x.CafeItemId).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException("An item is on the purchase twice : keep one line of it.");
        }

        List<long> ids = given.Select(x => x.CafeItemId).ToList();

        Dictionary<long, CafeItems> items =
            (await _context.Set<CafeItems>().AsNoTracking().Where(x => ids.Contains(x.CafeItemId) && !x.IsDeleted).ToListAsync())
            .ToDictionary(x => x.CafeItemId);

        List<CafePurchaseLines> lines = new();

        foreach (CafePurchaseLineDto line in given)
        {
            if (!items.TryGetValue(line.CafeItemId, out CafeItems? item))
            {
                throw new InvalidOperationException("A cafe item of the purchase was not found. Refresh the page.");
            }

            string label = $"{item.Code} {item.Name}";

            if (!item.IsActive)
            {
                throw new InvalidOperationException($"{label} is inactive.");
            }

            if (!item.IsStockItem)
            {
                throw new InvalidOperationException($"{label} is not a stock item : it is not bought here.");
            }

            if (string.IsNullOrWhiteSpace(item.InventoryLedgerCode))
            {
                throw new InvalidOperationException($"{label} has no Inventory ledger. Update the item once with its category and sub category.");
            }

            if (line.Quantity <= 0m || line.Quantity != Math.Round(line.Quantity, 2))
            {
                throw new InvalidOperationException($"{label} : give a quantity above zero, with up to 2 decimals.");
            }

            // whole taka per piece (owner 2026-12-07)
            if (line.UnitCost <= 0m || line.UnitCost != Math.Round(line.UnitCost, costFraction ? 2 : 0))
            {
                throw new InvalidOperationException($"{label} : give the cost per {item.UnitName} in whole taka.");
            }

            lines.Add(
                new CafePurchaseLines
                {
                    LineNo = lines.Count + 1,
                    CafeItemId = item.CafeItemId,
                    ItemCode = item.Code,
                    ItemName = item.Name,
                    UnitName = item.UnitName,
                    Quantity = line.Quantity,
                    UnitCost = line.UnitCost,
                    Amount = Ws.Round(line.Quantity * line.UnitCost)
                });
        }

        return lines;
    }

    public async Task<CafePurchaseDto> SaveAsync(Guid? publicId, CafePurchaseDto dto, long userId, long branchId)
    {
        DateOnly date =
            ParseDay(dto.PurchaseDate)
            ?? throw new InvalidOperationException("Give the purchase date.");

        if (date > Today())
        {
            throw new InvalidOperationException("The purchase date cannot be after today.");
        }

        SupplierProfiles supplier = await SupplierAsync(dto.SupplierCode);

        List<CafePurchaseLines> lines = await LinesAsync(dto);

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafePurchases purchase;

        if (publicId == null)
        {
            (_, string block) = await CenterAsync(branchId);

            if (block.Length > 0)
            {
                throw new InvalidOperationException(block);
            }

            purchase =
                new CafePurchases
                {
                    BranchId = branchId,
                    Status = CafePurchaseStatuses.Draft,
                    CreatedBy = userId,
                    CreatedDate = now,

                    // the number is taken when the draft is saved
                    PurchaseNo = (await _numbers.NextAsync(VoucherTypes.PurchaseCafe, branchId, date)).VoucherNo
                };

            Purchases.Add(purchase);
        }
        else
        {
            purchase = await FindAsync(publicId.Value);

            MustBeDraft(purchase, "changed");

            // the number holds the month
            if (date.Year != purchase.PurchaseDate.Year || date.Month != purchase.PurchaseDate.Month)
            {
                throw new InvalidOperationException($"{purchase.PurchaseNo} belongs to {purchase.PurchaseDate:MMMM yyyy} : keep the date in that month, or delete the draft and make a new one.");
            }

            purchase.ModifiedBy = userId;
            purchase.ModifiedDate = now;

            Lines.RemoveRange(await Lines.Where(x => x.CafePurchaseId == purchase.CafePurchaseId).ToListAsync());
        }

        purchase.PurchaseDate = date;
        purchase.SupplierCode = supplier.SupplierCode;
        purchase.SupplierName = supplier.DisplayName;
        purchase.SupplierInvoiceNo = Ws.Clean(dto.SupplierInvoiceNo, 50, "Supplier invoice no");
        purchase.Remarks = Ws.Clean(dto.Remarks, 500, "Remarks");
        purchase.TotalAmount = lines.Sum(x => x.Amount);
        purchase.IsVatBill = dto.IsVatBill;

        await ApplyVatAsync(purchase, lines);

        await _context.SaveChangesAsync();

        foreach (CafePurchaseLines line in lines)
        {
            line.CafePurchaseId = purchase.CafePurchaseId;
        }

        Lines.AddRange(lines);

        Ws.AddHistory(
            _context,
            Entity,
            purchase.CafePurchaseId,
            publicId == null ? "Create" : "Update",
            publicId == null ? "Cafe Purchase Created" : "Cafe Purchase Updated",
            $"Draft {purchase.PurchaseNo} : {lines.Count} {(lines.Count == 1 ? "item" : "items")}, total Tk {Taka(purchase.TotalAmount)} from {purchase.SupplierName}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(purchase.PublicId);
    }

    public async Task DeleteAsync(Guid publicId, long userId)
    {
        CafePurchases purchase = await FindAsync(publicId);

        MustBeDraft(purchase, "deleted");

        purchase.IsDeleted = true;
        purchase.DeletedBy = userId;
        purchase.DeletedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, purchase.CafePurchaseId, "Delete", "Cafe Purchase Deleted", $"Draft {purchase.PurchaseNo} deleted.", userId);

        await _context.SaveChangesAsync();
    }

    //===========================================================
    // Post : the journal and the stock batches
    //===========================================================

    public async Task PostAsync(Guid publicId, long userId)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafePurchases purchase = await FindAsync(publicId);

        MustBeDraft(purchase, "posted again");

        SupplierProfiles supplier = await SupplierAsync(purchase.SupplierCode);

        List<CafePurchaseLines> lines =
            await Lines.Where(x => x.CafePurchaseId == purchase.CafePurchaseId).OrderBy(x => x.LineNo).ToListAsync();

        if (lines.Count == 0)
        {
            throw new InvalidOperationException($"{purchase.PurchaseNo} has no item.");
        }

        List<long> ids = lines.Select(x => x.CafeItemId).ToList();

        Dictionary<long, CafeItems> items =
            (await _context.Set<CafeItems>().AsNoTracking().Where(x => ids.Contains(x.CafeItemId) && !x.IsDeleted).ToListAsync())
            .ToDictionary(x => x.CafeItemId);

        // the financial year of the date must be open
        await _numbers.ResolvePeriodAsync(purchase.BranchId, purchase.PurchaseDate);

        string narration = $"Purchase - Cafe {purchase.PurchaseNo} from {purchase.SupplierName}";

        DateTime now = DateTime.UtcNow;

        // VAT Bill : the VAT of the purchase date, inside the costs
        await ApplyVatAsync(purchase, lines);

        string vatLedger = purchase.VatAmount > 0m ? PostingLedgerCodes.Get(_context, PostingPurposes.VatServiceCafe) : string.Empty;

        List<VoucherPostingLine> posting = new();

        foreach (CafePurchaseLines line in lines)
        {
            if (!items.TryGetValue(line.CafeItemId, out CafeItems? item) || !item.IsActive || !item.IsStockItem)
            {
                throw new InvalidOperationException($"{line.ItemCode} {line.ItemName} is deleted, inactive or no stock item any more : take it off the purchase.");
            }

            if (string.IsNullOrWhiteSpace(item.InventoryLedgerCode))
            {
                throw new InvalidOperationException($"{line.ItemCode} {line.ItemName} has no Inventory ledger.");
            }

            // debit lines first
            posting.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = item.InventoryLedgerCode.Trim(),
                    Debit = line.Amount - line.VatAmount,
                    Narration = $"{line.ItemName} : {Taka(line.Quantity)} {line.UnitName} x Tk {Taka(line.UnitCost)}"
                });

            decimal unitVat = UnitVat(line.UnitCost, purchase.VatRate);

            Batches.Add(
                new CafeStockBatches
                {
                    CafeItemId = item.CafeItemId,
                    BranchId = purchase.BranchId,
                    BatchNo = $"{purchase.PurchaseNo}-{line.LineNo:D3}",
                    SourceType = "Purchase",
                    SourceId = purchase.CafePurchaseId,
                    SourceNo = purchase.PurchaseNo,
                    ReceivedDate = purchase.PurchaseDate,
                    QuantityIn = line.Quantity,
                    QuantityOut = 0m,
                    UnitCost = line.UnitCost - unitVat,
                    UnitVat = unitVat,
                    InventoryLedgerCode = item.InventoryLedgerCode.Trim(),
                    IsCancelled = false,
                    CreatedBy = userId,
                    CreatedDate = now
                });
        }

        decimal total = lines.Sum(x => x.Amount);

        if (purchase.VatAmount > 0m)
        {
            // the input VAT : a debit, before the supplier's credit
            posting.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = vatLedger, Debit = purchase.VatAmount, Narration = $"Input VAT {Taka(purchase.VatRate)}% inside {purchase.PurchaseNo}" });

            // VAT register : one Purchase row of the bill
            _context.Set<VatRegister>().Add(
                new VatRegister
                {
                    Direction = "Purchase",
                    DocumentType = VoucherTypes.PurchaseCafe,
                    DocumentId = purchase.CafePurchaseId,
                    DocumentLineId = null,
                    DocumentNo = purchase.PurchaseNo,
                    DocumentDate = purchase.PurchaseDate,
                    MushakNo = string.Empty,
                    MushakDate = null,
                    PartyType = "Supplier",
                    PartyCode = supplier.SupplierCode,
                    PartyName = purchase.SupplierName,
                    PartyBin = string.Empty,
                    BranchId = purchase.BranchId,
                    ProductType = "CF",
                    ProductId = null,
                    ProductCode = string.Empty,
                    ProductName = "Service Cafe",
                    Quantity = lines.Sum(x => x.Quantity),
                    TaxableValue = total - purchase.VatAmount,
                    VatRate = purchase.VatRate,
                    VatAmount = purchase.VatAmount,
                    VatClaimable = purchase.VatAmount,
                    VatLedgerCode = vatLedger.Length > 30 ? vatLedger[..30] : vatLedger,
                    IsReversal = false,
                    CreatedBy = userId,
                    CreatedDate = now
                });
        }

        posting.Add(
            new VoucherPostingLine
            {
                GroupNo = 1,
                LedgerCode = supplier.PayableLedgerCode.Trim(),
                Credit = total,
                Narration = narration,
                PartyType = "Supplier",
                PartyCode = supplier.SupplierCode
            });

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.PurchaseCafe,
                VoucherId = purchase.CafePurchaseId,
                VoucherNo = purchase.PurchaseNo,
                VoucherDate = purchase.PurchaseDate,
                BranchId = purchase.BranchId,
                PartyType = "Supplier",
                PartyCode = supplier.SupplierCode,
                ReferenceNo = purchase.SupplierInvoiceNo,
                Narration = narration,
                Lines = posting
            },
            userId);

        purchase.TotalAmount = total;
        purchase.Status = CafePurchaseStatuses.Posted;
        purchase.PostedBy = userId;
        purchase.PostedDate = now;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = now;

        Ws.AddHistory(
            _context,
            Entity,
            purchase.CafePurchaseId,
            "Post",
            "Cafe Purchase Posted",
            $"{purchase.PurchaseNo} posted : {lines.Count} {(lines.Count == 1 ? "item" : "items")} into stock, Tk {Taka(total)} payable to {purchase.SupplierName}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    //===========================================================
    // Cancel of a posted purchase : only while nothing went out
    //===========================================================

    public async Task CancelAsync(Guid publicId, string? reason, long userId)
    {
        string why = Ws.Clean(reason, 300, "Reason");

        if (why.Length == 0)
        {
            throw new InvalidOperationException("Give the reason.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafePurchases purchase = await FindAsync(publicId);

        if (purchase.Status != CafePurchaseStatuses.Posted)
        {
            throw new InvalidOperationException(
                purchase.Status == CafePurchaseStatuses.Cancelled
                    ? $"{purchase.PurchaseNo} is cancelled already."
                    : $"{purchase.PurchaseNo} is a draft : delete it instead.");
        }

        List<CafeStockBatches> batches =
            await Batches.Where(x => x.SourceType == "Purchase" && x.SourceId == purchase.CafePurchaseId && !x.IsCancelled).ToListAsync();

        CafeStockBatches? used = batches.FirstOrDefault(x => x.QuantityOut > 0m);

        if (used != null)
        {
            throw new InvalidOperationException($"{purchase.PurchaseNo} cannot be cancelled : stock of batch {used.BatchNo} has gone out already.");
        }

        DateOnly today = Today();

        if (await _posting.IsPostedAsync(purchase.PurchaseNo))
        {
            await _posting.ReverseAsync(purchase.PurchaseNo, today < purchase.PurchaseDate ? purchase.PurchaseDate : today, why, userId);
        }

        // the VAT register : the purchase row is reversed
        foreach (VatRegister row in await _context.Set<VatRegister>().AsNoTracking()
                     .Where(x => x.DocumentType == VoucherTypes.PurchaseCafe && x.DocumentId == purchase.CafePurchaseId && !x.IsReversal)
                     .ToListAsync())
        {
            row.VatRegisterId = 0;
            row.DocumentDate = today < purchase.PurchaseDate ? purchase.PurchaseDate : today;
            row.IsReversal = true;
            row.CreatedBy = userId;
            row.CreatedDate = DateTime.UtcNow;

            _context.Set<VatRegister>().Add(row);
        }

        foreach (CafeStockBatches batch in batches)
        {
            batch.IsCancelled = true;
        }

        DateTime now = DateTime.UtcNow;

        purchase.Status = CafePurchaseStatuses.Cancelled;
        purchase.CancelReason = why;
        purchase.CancelledBy = userId;
        purchase.CancelledDate = now;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = now;

        Ws.AddHistory(
            _context,
            Entity,
            purchase.CafePurchaseId,
            "Cancel",
            "Cafe Purchase Cancelled",
            $"{purchase.PurchaseNo} (Tk {Taka(purchase.TotalAmount)}) cancelled : the journal is reversed, its stock is taken out. {why}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
