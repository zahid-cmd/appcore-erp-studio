//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;

using AppCore.Application.ResaleExchangeShop.UsedBikes;
using AppCore.Application.ResaleExchangeShop.UsedBikePurchases;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.Settings.ClientSettings;

using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;

using UsedBikesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikes;

using SalesInvoicesMbEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb;

using UsedBikePurchaseExchangesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikePurchaseExchanges;

using UsedBikePurchasesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikePurchases;

using UsedBikePurchaseLinesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikePurchaseLines;



//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikePurchases;


//===============================================================
// Used Bike Purchases Repository (hand-written page; owner
// 2026-11-28)
//
// The company buys used bikes from a person. The seller is a
// Customer profile. One or more bikes per invoice. Draft ->
// Posted. Whole taka, no VAT, no payment on the page.
//
// Invoice number RSPI, taken when the draft is saved.
// Posting :
//   Dr Used Bikes Stock (each bike at its purchase price)
//   Cr the customer's own ledger (the whole invoice)
// A Payment Voucher pays the customer later.
// On Post each bike comes into the Used Bikes stock (UsedBikes,
// Source "Purchase") of the branch.
// Cancel (owner 2026-11-28) : a posted purchase is cancelled as a
// whole - the journal reversed, its bikes out of the stock. Refused
// when a bike is sold or on a sale, has make-ready cost on it (the
// company has put money in it), or the purchase is used / held as
// exchange value on a Sales Invoice - MB.
//===============================================================

public class UsedBikePurchasesRepository
    : IUsedBikePurchasesRepository
{
    private const string PartyCustomer = "Customer";

    private const string SourcePurchase = "Purchase";

    // The most bikes on one invoice
    private const int MaxLines = 50;


    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    public UsedBikePurchasesRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherPostingService posting)
    {
        _context = context;
        _numbers = numbers;
        _posting = posting;
    }


    private static string Taka(decimal value) =>
        value.ToString("#,0", CultureInfo.InvariantCulture);

    private static string Day(DateOnly date) =>
        date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    // Business date : Bangladesh time
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static decimal Whole(decimal value) =>
        Math.Round(value, 0, MidpointRounding.AwayFromZero);

    private static string OneLine(string? text, int length)
    {
        string clean = string.Join(" ", (text ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        return clean.Length > length ? clean.Substring(0, length) : clean;
    }

    // Free text : the first letter capital (owner 2026-11-27)
    private static string Sentence(string text) =>
        text.Length > 0 && char.IsLower(text[0])
            ? char.ToUpper(text[0], CultureInfo.InvariantCulture) + text.Substring(1)
            : text;

    private static string Code(string? text, int length) =>
        OneLine(text, length).ToUpperInvariant();

    private static List<string> PapersOf(string? papers) =>
        (papers ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();

    private void AddHistory
    (
        UsedBikePurchasesEntity purchase,
        string type,
        string title,
        string description,
        long userId,
        string userName
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = UsedBikeHistory.Module,
                EntityName = UsedBikePurchaseHistory.Entity,
                EntityId = purchase.UsedBikePurchaseId,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = description,
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = DateTime.UtcNow
            });
    }

    private async Task<UsedBikePurchasesEntity> DraftAsync(long usedBikePurchaseId, string what)
    {
        UsedBikePurchasesEntity purchase =
            await _context.Set<UsedBikePurchasesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikePurchaseId == usedBikePurchaseId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The purchase was not found.");

        if (purchase.Status != UsedBikePurchaseStatuses.Draft)
        {
            throw new InvalidOperationException(
                purchase.Status == UsedBikePurchaseStatuses.Cancelled
                    ? $"This purchase is cancelled ({purchase.PurchaseNo}) : it cannot be {what}."
                    : $"This purchase is already posted ({purchase.PurchaseNo}) : it cannot be {what}.");
        }

        return purchase;
    }

    //===========================================================
    // Core business rule : like the other pages of the module, a
    // used bike is bought in a branch that runs the Resale &
    // Exchange business line today, and comes into that branch's
    // Used Bikes stock.
    //===========================================================

    private async Task<(string BranchName, string Block)> BranchRuleAsync(long branchId)
    {
        string branchName =
            await _context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.Branches>()
                .AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsDeleted)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        if (branchId <= 0 || branchName.Length == 0)
        {
            return (branchName, "The working branch is not known. Log in again.");
        }

        Dictionary<long, HashSet<string>> lines =
            await AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.ActiveLinesByBranchAsync(
                _context,
                AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.Today());

        bool runs =
            lines.TryGetValue(branchId, out HashSet<string>? own)
            && own.Contains(AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.ResaleExchange);

        return (
            branchName,
            runs
                ? string.Empty
                : $"{branchName} does not run Resale & Exchange (Business Configuration). Switch to a branch that does.");
    }

    private static UsedBikePurchaseLineDto ToDto(UsedBikePurchaseLinesEntity x)
    {
        return new UsedBikePurchaseLineDto
        {
            Brand = x.Brand,
            Model = x.Model,
            Color = x.Color,
            ProductName = x.ProductName,
            ChassisNo = x.ChassisNo,
            EngineNo = x.EngineNo,
            RegistrationNo = x.RegistrationNo,
            RegistrationDate = x.RegistrationDate is DateOnly date ? Day(date) : string.Empty,
            MeterReading = x.MeterReading,
            PurchasePrice = x.PurchasePrice,
            Papers = PapersOf(x.Papers),
            UsedBikeId = x.UsedBikeId
        };
    }

    public async Task<UsedBikePurchasesPageDto> GetPageAsync(long branchId)
    {
        (string branchName, string block) = await BranchRuleAsync(branchId);

        List<UsedBikePurchasesEntity> purchases =
            await _context.Set<UsedBikePurchasesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.BranchId == branchId)
                .OrderByDescending(x => x.PurchaseDate)
                .ThenByDescending(x => x.UsedBikePurchaseId)
                .ToListAsync();

        List<long> ids = purchases.Select(x => x.UsedBikePurchaseId).ToList();

        ILookup<long, UsedBikePurchaseLinesEntity> linesOf =
            (await _context.Set<UsedBikePurchaseLinesEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.UsedBikePurchaseId))
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .ToLookup(x => x.UsedBikePurchaseId);

        // Exchange : the uses of each purchase
        ILookup<long, UsedBikePurchaseExchangesEntity> usesOf =
            (await _context.Set<UsedBikePurchaseExchangesEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.UsedBikePurchaseId))
                .OrderBy(x => x.ExchangeDate)
                .ThenBy(x => x.UsedBikePurchaseExchangeId)
                .ToListAsync())
            .ToLookup(x => x.UsedBikePurchaseId);

        // (a walk-in customer has no ledger of his own : not a seller)
        var sellers =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && !x.IsWalkIn)
                .OrderBy(x => x.CustomerName)
                .Select(x => new { x.CustomerId, x.CustomerCode, x.CustomerName, x.Phone1, x.PresentAddress })
                .ToListAsync();

        return new UsedBikePurchasesPageDto
        {
            Today = Day(Today()),
            BranchId = branchId,
            BranchName = branchName,
            BlockMessage = block,
            Purchases =
                purchases
                    .Select(
                        x =>
                            new UsedBikePurchaseRowDto
                            {
                                UsedBikePurchaseId = x.UsedBikePurchaseId,
                                PublicId = x.PublicId,
                                PurchaseNo = x.PurchaseNo,
                                PurchaseDate = Day(x.PurchaseDate),
                                CustomerId = x.CustomerId,
                                CustomerCode = x.CustomerCode,
                                CustomerName = x.CustomerName,
                                CustomerPhone = x.CustomerPhone,
                                BikeCount = x.BikeCount,
                                TotalAmount = x.TotalAmount,
                                Narration = x.Narration,
                                Status = x.Status,
                                PostedDate =
                                    x.PostedDate is DateTime posted
                                        ? Day(DateOnly.FromDateTime(posted.AddHours(6)))
                                        : string.Empty,
                                CancelReason = x.CancelReason,
                                CancelledDate =
                                    x.CancelledDate is DateTime cancelled
                                        ? Day(DateOnly.FromDateTime(cancelled.AddHours(6)))
                                        : string.Empty,
                                ExchangeInvoiceNo = x.ExchangeSalesInvoiceId != null ? x.ExchangeSalesInvoiceNo : string.Empty,
                                ExchangeAmount = x.ExchangeSalesInvoiceId != null ? x.ExchangeAmount : 0m,
                                ExchangeDate = x.ExchangeSalesInvoiceId != null && x.ExchangeDate is DateOnly exchanged ? Day(exchanged) : string.Empty,
                                ExchangeUses =
                                    usesOf[x.UsedBikePurchaseId]
                                        .Select(u => new UsedBikeExchangeUseDto { InvoiceNo = u.SalesInvoiceNo, Date = Day(u.ExchangeDate), Amount = u.Amount })
                                        .ToList(),
                                Lines = linesOf[x.UsedBikePurchaseId].Select(ToDto).ToList()
                            })
                    .ToList(),
            Sellers =
                sellers
                    .Select(
                        x =>
                            new UsedBikePurchaseSellerDto
                            {
                                CustomerId = x.CustomerId,
                                CustomerCode = x.CustomerCode ?? string.Empty,
                                CustomerName = x.CustomerName ?? string.Empty,
                                Phone = x.Phone1 ?? string.Empty,
                                Address = x.PresentAddress ?? string.Empty,
                                Label =
                                    string.IsNullOrWhiteSpace(x.Phone1)
                                        ? $"{x.CustomerName}"
                                        : $"{x.CustomerName} - {x.Phone1}"
                            })
                    .ToList()
        };
    }

    //===========================================================
    // Exchange : the posted purchases of a customer that can be
    // taken on a Sales Invoice - MB (UsedBikeExchange_Engine.sql).
    // Every branch : the customer's ledger is one for the company.
    //===========================================================

    public async Task<List<UsedBikeExchangeChoiceDto>> GetOpenForExchangeAsync
    (
        long customerId,
        string? invoiceNo
    )
    {
        if (customerId <= 0)
        {
            return new List<UsedBikeExchangeChoiceDto>();
        }

        string current = (invoiceNo ?? string.Empty).Trim();

        List<UsedBikePurchasesEntity> purchases =
            await _context.Set<UsedBikePurchasesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.CustomerId == customerId
                            && x.Status == UsedBikePurchaseStatuses.Posted)
                .OrderByDescending(x => x.PurchaseDate)
                .ThenByDescending(x => x.UsedBikePurchaseId)
                .ToListAsync();

        if (purchases.Count == 0)
        {
            return new List<UsedBikeExchangeChoiceDto>();
        }

        List<long> ids = purchases.Select(x => x.UsedBikePurchaseId).ToList();

        // Used on posted invoices (not the one being edited)
        Dictionary<long, decimal> usedOf =
            (await _context.Set<UsedBikePurchaseExchangesEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.UsedBikePurchaseId) && x.SalesInvoiceNo != current)
                .Select(x => new { x.UsedBikePurchaseId, x.Amount })
                .ToListAsync())
            .GroupBy(x => x.UsedBikePurchaseId)
            .ToDictionary(g => g.Key, g => g.Sum(x => x.Amount));

        // Held by other draft / approved invoices
        var heldRows =
            await _context.Set<SalesInvoicesMbEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.ExchangePurchaseId != null
                            && ids.Contains(x.ExchangePurchaseId.Value)
                            && (x.Status == "Draft" || x.Status == "Approved")
                            && x.InvoiceNo != current)
                .Select(x => new { PurchaseId = x.ExchangePurchaseId!.Value, x.ExchangeAmount })
                .ToListAsync();

        Dictionary<long, decimal> heldOf =
            heldRows
                .GroupBy(x => x.PurchaseId)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.ExchangeAmount));

        // What the company owes the customer on his ledger (a refund
        // by Payment Voucher lowers it) : never more than that
        string ledgerCode =
            (await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == customerId)
                .Select(x => x.ReceivableLedgerCode)
                .FirstOrDefaultAsync()
            ?? string.Empty).Trim();

        decimal inFavour = decimal.MaxValue;

        if (ledgerCode.Length > 0)
        {
            decimal balance =
                await _context.Set<VoucherEntries>()
                    .AsNoTracking()
                    .Where(x => x.LedgerCode == ledgerCode)
                    .SumAsync(x => (decimal?)(x.Debit - x.Credit))
                ?? 0m;

            inFavour = Math.Max(0m, -balance - heldRows.Sum(x => x.ExchangeAmount));
        }

        ILookup<long, UsedBikePurchaseLinesEntity> linesOf =
            (await _context.Set<UsedBikePurchaseLinesEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.UsedBikePurchaseId))
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .ToLookup(x => x.UsedBikePurchaseId);

        List<long> branchIds = purchases.Select(x => x.BranchId).Distinct().ToList();

        Dictionary<long, string> branchNames =
            await _context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.Branches>()
                .AsNoTracking()
                .Where(x => branchIds.Contains(x.BranchId))
                .ToDictionaryAsync(x => x.BranchId, x => x.BranchName ?? string.Empty);

        return purchases
            .Select(
                x =>
                {
                    decimal used =
                        usedOf.GetValueOrDefault(x.UsedBikePurchaseId) + heldOf.GetValueOrDefault(x.UsedBikePurchaseId);

                    return new UsedBikeExchangeChoiceDto
                    {
                        UsedBikePurchaseId = x.UsedBikePurchaseId,
                        PurchaseNo = x.PurchaseNo,
                        PurchaseDate = Day(x.PurchaseDate),
                        BranchName = branchNames.GetValueOrDefault(x.BranchId, string.Empty),
                        BikeCount = x.BikeCount,
                        Bikes =
                            string.Join(
                                "; ",
                                linesOf[x.UsedBikePurchaseId]
                                    .Select(l => string.IsNullOrWhiteSpace(l.ChassisNo) ? l.ProductName : $"{l.ProductName} ({l.ChassisNo})")),
                        TotalAmount = x.TotalAmount,
                        UsedAmount = Math.Min(x.TotalAmount, used),
                        LeftAmount = Math.Min(Math.Max(0m, x.TotalAmount - used), inFavour)
                    };
                })
            .Where(x => x.LeftAmount > 0m)
            .ToList();
    }

    //===========================================================
    // What is typed -> the purchase and its bikes (checked)
    //===========================================================

    private async Task<List<UsedBikePurchaseLinesEntity>> FillAsync
    (
        UsedBikePurchasesEntity purchase,
        SaveUsedBikePurchaseDto dto,
        long branchId
    )
    {
        // Core business rule : the branch runs Resale & Exchange
        (_, string block) = await BranchRuleAsync(branchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        if (!DateOnly.TryParseExact(
                (dto.PurchaseDate ?? string.Empty).Trim(),
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateOnly date))
        {
            throw new InvalidOperationException("Choose the purchase date.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The purchase date cannot be after today.");
        }

        var customer =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == dto.CustomerId && !x.IsDeleted && x.IsActive)
                .Select(x => new { x.CustomerId, x.CustomerCode, x.CustomerName, x.Phone1, x.ReceivableLedgerCode, x.IsWalkIn })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("Choose the customer the bikes are bought from.");

        if (customer.IsWalkIn)
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' is a walk-in customer : the purchase goes on the customer's own ledger, so choose (or add) the seller's own customer profile.");
        }

        if (string.IsNullOrWhiteSpace(customer.ReceivableLedgerCode))
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' has no ledger : open the customer on Customer Profiles and save it once.");
        }

        List<UsedBikePurchaseLineDto> typed = dto.Lines ?? new List<UsedBikePurchaseLineDto>();

        if (typed.Count == 0)
        {
            throw new InvalidOperationException("Add at least one bike.");
        }

        if (typed.Count > MaxLines)
        {
            throw new InvalidOperationException($"One purchase takes up to {MaxLines} bikes.");
        }

        List<UsedBikePurchaseLinesEntity> lines = new();

        int lineNo = 0;

        foreach (UsedBikePurchaseLineDto row in typed)
        {
            lineNo++;

            string at = $"Bike {lineNo}";

            string brand = OneLine(row.Brand, 80);
            string model = OneLine(row.Model, 80);
            string color = OneLine(row.Color, 50);
            string chassis = Code(row.ChassisNo, 50);
            string engine = Code(row.EngineNo, 50);

            if (brand.Length == 0)
            {
                throw new InvalidOperationException($"{at} : type the brand.");
            }

            if (model.Length == 0)
            {
                throw new InvalidOperationException($"{at} : type the model.");
            }

            if (color.Length == 0)
            {
                throw new InvalidOperationException($"{at} : type the color.");
            }

            if (chassis.Length == 0)
            {
                throw new InvalidOperationException($"{at} : type the chassis no.");
            }

            if (engine.Length == 0)
            {
                throw new InvalidOperationException($"{at} : type the engine no.");
            }

            decimal price = Whole(row.PurchasePrice);

            if (price <= 0m)
            {
                throw new InvalidOperationException($"{at} (chassis {chassis}) : type the purchase price.");
            }

            DateOnly? registered = null;

            string registeredText = (row.RegistrationDate ?? string.Empty).Trim();

            if (registeredText.Length > 0)
            {
                if (!DateOnly.TryParseExact(
                        registeredText,
                        "yyyy-MM-dd",
                        CultureInfo.InvariantCulture,
                        DateTimeStyles.None,
                        out DateOnly parsed))
                {
                    throw new InvalidOperationException($"{at} (chassis {chassis}) : the registration date is not a date.");
                }

                if (parsed > Today())
                {
                    throw new InvalidOperationException($"{at} (chassis {chassis}) : the registration date cannot be after today.");
                }

                registered = parsed;
            }

            if (row.MeterReading is int meter && (meter < 0 || meter > 9_999_999))
            {
                throw new InvalidOperationException($"{at} (chassis {chassis}) : the meter reading is not right.");
            }

            if (lines.Any(x => x.ChassisNo == chassis))
            {
                throw new InvalidOperationException($"Chassis {chassis} is on this purchase twice.");
            }

            List<string> papers =
                UsedBikePurchasePapers.All
                    .Where(code => (row.Papers ?? new List<string>()).Contains(code, StringComparer.OrdinalIgnoreCase))
                    .ToList();

            lines.Add(
                new UsedBikePurchaseLinesEntity
                {
                    LineNo = lineNo,
                    Brand = brand,
                    Model = model,
                    Color = color,
                    ProductName = OneLine($"{brand} {model} {color}", 250),
                    ChassisNo = chassis,
                    EngineNo = engine,
                    RegistrationNo = Code(row.RegistrationNo, 50),
                    RegistrationDate = registered,
                    MeterReading = row.MeterReading,
                    PurchasePrice = price,
                    Papers = string.Join(",", papers)
                });
        }

        await ChassisFreeAsync(lines.Select(x => x.ChassisNo).ToList(), purchase.UsedBikePurchaseId);

        purchase.PurchaseDate = date;
        purchase.BranchId = branchId;
        purchase.CustomerId = customer.CustomerId;
        purchase.CustomerCode = customer.CustomerCode ?? string.Empty;
        purchase.CustomerName = customer.CustomerName ?? string.Empty;
        purchase.CustomerPhone = customer.Phone1 ?? string.Empty;
        purchase.CustomerLedgerCode = customer.ReceivableLedgerCode ?? string.Empty;
        purchase.BikeCount = lines.Count;
        purchase.TotalAmount = lines.Sum(x => x.PurchasePrice);
        purchase.Narration = Sentence(OneLine(dto.Narration, 1000));

        return lines;
    }

    // A chassis is bought once : not in the Used Bikes stock now,
    // and not on another draft purchase
    private async Task ChassisFreeAsync(List<string> chassisNos, long ownPurchaseId)
    {
        string? inStock =
            await _context.Set<UsedBikesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == UsedBikeStatuses.InStock && chassisNos.Contains(x.ChassisNo.ToUpper()))
                .Select(x => x.ChassisNo)
                .FirstOrDefaultAsync();

        if (inStock != null)
        {
            throw new InvalidOperationException($"Chassis {inStock} is already in the Used Bikes stock.");
        }

        var other =
            await (
                from line in _context.Set<UsedBikePurchaseLinesEntity>().AsNoTracking()
                join head in _context.Set<UsedBikePurchasesEntity>().AsNoTracking()
                    on line.UsedBikePurchaseId equals head.UsedBikePurchaseId
                where !head.IsDeleted
                      && head.Status == UsedBikePurchaseStatuses.Draft
                      && head.UsedBikePurchaseId != ownPurchaseId
                      && chassisNos.Contains(line.ChassisNo.ToUpper())
                select new { line.ChassisNo, head.PurchaseNo }
            ).FirstOrDefaultAsync();

        if (other != null)
        {
            throw new InvalidOperationException($"Chassis {other.ChassisNo} is already on another draft purchase ({other.PurchaseNo}).");
        }
    }

    // A draft keeps its invoice number. It gets a new one only when
    // it has none, or its date moved to another month / financial
    // year (the number carries them), as on the Sales Invoice.
    private async Task RenumberAsync(UsedBikePurchasesEntity purchase)
    {
        string next = (await _numbers.PeekAsync(VoucherTypes.UsedBikePurchase, purchase.BranchId, purchase.PurchaseDate)).VoucherNo ?? string.Empty;

        int cut = next.LastIndexOf('-');

        string start = cut > 0 ? next.Substring(0, cut + 1) : string.Empty;

        if (purchase.PurchaseNo.Length > 0 && start.Length > 0 && purchase.PurchaseNo.StartsWith(start, StringComparison.Ordinal))
        {
            return;
        }

        purchase.PurchaseNo = (await _numbers.NextAsync(VoucherTypes.UsedBikePurchase, purchase.BranchId, purchase.PurchaseDate)).VoucherNo;
    }

    private static string Summary(UsedBikePurchasesEntity purchase) =>
        $"{purchase.BikeCount} {(purchase.BikeCount == 1 ? "bike" : "bikes")} from {purchase.CustomerName}, total Tk {Taka(purchase.TotalAmount)}";

    public async Task<long> CreateAsync
    (
        SaveUsedBikePurchaseDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new SaveUsedBikePurchaseDto();

        UsedBikePurchasesEntity purchase =
            new()
            {
                Status = UsedBikePurchaseStatuses.Draft,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        List<UsedBikePurchaseLinesEntity> lines = await FillAsync(purchase, dto, branchId);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // The invoice number is taken when the draft is saved, as on
        // the Sales Invoice
        purchase.PurchaseNo = (await _numbers.NextAsync(VoucherTypes.UsedBikePurchase, purchase.BranchId, purchase.PurchaseDate)).VoucherNo;

        _context.Set<UsedBikePurchasesEntity>().Add(purchase);

        await _context.SaveChangesAsync();

        foreach (UsedBikePurchaseLinesEntity line in lines)
        {
            line.UsedBikePurchaseId = purchase.UsedBikePurchaseId;
        }

        _context.Set<UsedBikePurchaseLinesEntity>().AddRange(lines);

        AddHistory(
            purchase,
            "Create",
            "Used Bike Purchase Created",
            $"Draft {purchase.PurchaseNo} : {Summary(purchase)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return purchase.UsedBikePurchaseId;
    }

    public async Task UpdateAsync
    (
        long usedBikePurchaseId,
        SaveUsedBikePurchaseDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new SaveUsedBikePurchaseDto();

        UsedBikePurchasesEntity purchase = await DraftAsync(usedBikePurchaseId, "changed");

        List<UsedBikePurchaseLinesEntity> lines = await FillAsync(purchase, dto, branchId);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        await RenumberAsync(purchase);

        _context.Set<UsedBikePurchaseLinesEntity>().RemoveRange(
            await _context.Set<UsedBikePurchaseLinesEntity>()
                .Where(x => x.UsedBikePurchaseId == purchase.UsedBikePurchaseId)
                .ToListAsync());

        foreach (UsedBikePurchaseLinesEntity line in lines)
        {
            line.UsedBikePurchaseId = purchase.UsedBikePurchaseId;
        }

        _context.Set<UsedBikePurchaseLinesEntity>().AddRange(lines);

        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            purchase,
            "Update",
            "Used Bike Purchase Changed",
            $"Draft {purchase.PurchaseNo} : {Summary(purchase)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task DeleteAsync
    (
        long usedBikePurchaseId,
        long userId,
        string userName
    )
    {
        UsedBikePurchasesEntity purchase = await DraftAsync(usedBikePurchaseId, "deleted");

        purchase.IsDeleted = true;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            purchase,
            "Delete",
            "Used Bike Purchase Deleted",
            $"Draft {purchase.PurchaseNo} ({Summary(purchase)}) deleted.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }

    public async Task PostAsync
    (
        long usedBikePurchaseId,
        long userId,
        string userName
    )
    {
        // The ledger first : a clear Posting Setup message
        string stockLedger = PostingLedgerCodes.Get(_context, PostingPurposes.UsedBikesStock);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        UsedBikePurchasesEntity purchase = await DraftAsync(usedBikePurchaseId, "posted again");

        // Core business rule : the branch still runs Resale & Exchange
        (_, string block) = await BranchRuleAsync(purchase.BranchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        List<UsedBikePurchaseLinesEntity> lines =
            await _context.Set<UsedBikePurchaseLinesEntity>()
                .Where(x => x.UsedBikePurchaseId == purchase.UsedBikePurchaseId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        if (lines.Count == 0)
        {
            throw new InvalidOperationException("The purchase has no bike.");
        }

        if (lines.Any(x => x.PurchasePrice <= 0m))
        {
            throw new InvalidOperationException("A bike of the purchase has no price.");
        }

        // The customer's ledger as it is today
        var customer =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == purchase.CustomerId && !x.IsDeleted)
                .Select(x => new { x.CustomerCode, x.CustomerName, x.ReceivableLedgerCode, x.IsWalkIn })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("The customer of this purchase was not found.");

        if (customer.IsWalkIn || string.IsNullOrWhiteSpace(customer.ReceivableLedgerCode))
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' has no ledger of his own : the purchase cannot be posted on it.");
        }

        await ChassisFreeAsync(lines.Select(x => x.ChassisNo).ToList(), purchase.UsedBikePurchaseId);

        DateTime now = DateTime.UtcNow;

        decimal total = lines.Sum(x => x.PurchasePrice);

        string narration =
            OneLine(
                $"Purchase of {lines.Count} used {(lines.Count == 1 ? "bike" : "bikes")} from {purchase.CustomerName} ({purchase.PurchaseNo})"
                + (purchase.Narration.Length > 0 ? " : " + purchase.Narration : string.Empty),
                500);

        List<VoucherPostingLine> posting = new();

        foreach (UsedBikePurchaseLinesEntity line in lines)
        {
            posting.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = stockLedger,
                    Debit = line.PurchasePrice,
                    Narration = OneLine($"Used bike bought : chassis {line.ChassisNo} ({line.ProductName}) from {purchase.CustomerName}", 500)
                });
        }

        posting.Add(
            new VoucherPostingLine
            {
                GroupNo = 1,
                LedgerCode = customer.ReceivableLedgerCode,
                Credit = total,
                Narration = narration,
                PartyType = PartyCustomer,
                PartyCode = purchase.CustomerCode
            });

        purchase.CustomerLedgerCode = customer.ReceivableLedgerCode;
        purchase.TotalAmount = total;
        purchase.BikeCount = lines.Count;
        purchase.Status = UsedBikePurchaseStatuses.Posted;
        purchase.PostedBy = userId;
        purchase.PostedDate = now;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = now;

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.UsedBikePurchase,
                VoucherId = purchase.UsedBikePurchaseId,
                VoucherNo = purchase.PurchaseNo,
                VoucherDate = purchase.PurchaseDate,
                BranchId = purchase.BranchId,
                PartyType = PartyCustomer,
                PartyCode = purchase.CustomerCode,
                ReferenceNo = OneLine(lines.Count == 1 ? lines[0].ChassisNo : $"{lines.Count} bikes", 50),
                Narration = narration,
                Lines = posting
            },
            userId);

        // The bikes come into the Used Bikes stock of the branch
        List<(UsedBikePurchaseLinesEntity Line, UsedBikesEntity Bike)> made = new();

        foreach (UsedBikePurchaseLinesEntity line in lines)
        {
            UsedBikesEntity bike =
                new()
                {
                    MotorBikeUnitId = null,
                    ProductId = 0,
                    ProductCode = string.Empty,
                    ProductName = line.ProductName,
                    ChassisNo = line.ChassisNo,
                    EngineNo = line.EngineNo,
                    ManufactureYear = null,
                    BranchId = purchase.BranchId,
                    WarehouseId = null,
                    Source = SourcePurchase,
                    SourceNo = purchase.PurchaseNo,
                    SourceDate = purchase.PurchaseDate,
                    CustomerCode = purchase.CustomerCode,
                    CustomerName = purchase.CustomerName,
                    AcquiredValue = line.PurchasePrice,
                    Status = UsedBikeStatuses.InStock,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            _context.Set<UsedBikesEntity>().Add(bike);

            made.Add((line, bike));
        }

        await _context.SaveChangesAsync();

        foreach ((UsedBikePurchaseLinesEntity line, UsedBikesEntity bike) in made)
        {
            line.UsedBikeId = bike.UsedBikeId;

            _context.ActivityHistories.Add(
                new ActivityHistory
                {
                    Module = UsedBikeHistory.Module,
                    EntityName = UsedBikeHistory.Entity,
                    EntityId = bike.UsedBikeId,
                    ActivityType = "Create",
                    ActivityTitle = "Bought",
                    ActivityDescription = $"Chassis {bike.ChassisNo} ({bike.ProductName}) bought from {purchase.CustomerName} on {purchase.PurchaseNo} for Tk {Taka(line.PurchasePrice)}.",
                    PerformedBy = userId,
                    PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                    PerformedDate = now
                });
        }

        AddHistory(
            purchase,
            "Post",
            "Used Bike Purchase Posted",
            $"{purchase.PurchaseNo} : {Summary(purchase)}. The amount is on the customer's ledger (paid later by a Payment Voucher); the bikes are in the Used Bikes stock.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    //===========================================================
    // Cancel of a posted purchase (the whole invoice)
    //===========================================================
    public async Task CancelAsync
    (
        long usedBikePurchaseId,
        string? reason,
        long userId,
        string userName
    )
    {
        string why = OneLine(reason, 300);

        if (why.Length == 0)
        {
            throw new InvalidOperationException("Write the reason of the cancel.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        UsedBikePurchasesEntity purchase =
            await _context.Set<UsedBikePurchasesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikePurchaseId == usedBikePurchaseId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The purchase was not found.");

        if (purchase.Status != UsedBikePurchaseStatuses.Posted)
        {
            throw new InvalidOperationException(
                purchase.Status == UsedBikePurchaseStatuses.Cancelled
                    ? $"This purchase is already cancelled ({purchase.PurchaseNo})."
                    : "This purchase is still a draft : delete it instead.");
        }

        // Exchange : used on a posted invoice, or held by a draft
        List<string> usedOn =
            await _context.Set<UsedBikePurchaseExchangesEntity>()
                .AsNoTracking()
                .Where(x => x.UsedBikePurchaseId == purchase.UsedBikePurchaseId)
                .Select(x => x.SalesInvoiceNo)
                .ToListAsync();

        if (usedOn.Count > 0)
        {
            throw new InvalidOperationException(
                $"{purchase.PurchaseNo} is used as exchange value on Sales Invoice - MB {string.Join(", ", usedOn)} : it cannot be cancelled.");
        }

        var held =
            await _context.Set<SalesInvoicesMbEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.ExchangePurchaseId == purchase.UsedBikePurchaseId
                            && (x.Status == "Draft" || x.Status == "Approved"))
                .Select(x => new { x.InvoiceNo })
                .FirstOrDefaultAsync();

        if (held != null)
        {
            throw new InvalidOperationException(
                $"{purchase.PurchaseNo} is taken as exchange value on a Sales Invoice - MB that is not posted yet{(string.IsNullOrWhiteSpace(held.InvoiceNo) ? string.Empty : " (" + held.InvoiceNo + ")")} : remove it there first.");
        }

        List<UsedBikePurchaseLinesEntity> lines =
            await _context.Set<UsedBikePurchaseLinesEntity>()
                .AsNoTracking()
                .Where(x => x.UsedBikePurchaseId == purchase.UsedBikePurchaseId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        List<long> bikeIds =
            lines
                .Where(x => x.UsedBikeId is > 0)
                .Select(x => x.UsedBikeId!.Value)
                .ToList();

        List<UsedBikesEntity> bikes =
            await _context.Set<UsedBikesEntity>()
                .Where(x => bikeIds.Contains(x.UsedBikeId) && !x.IsDeleted)
                .ToListAsync();

        if (bikes.Count != lines.Count)
        {
            throw new InvalidOperationException(
                "A bike of this purchase was not found in the Used Bikes stock : the purchase cannot be cancelled.");
        }

        foreach (UsedBikesEntity bike in bikes)
        {
            if (bike.Status != UsedBikeStatuses.InStock)
            {
                throw new InvalidOperationException(
                    $"Chassis {bike.ChassisNo} is already sold : cancel its sale first.");
            }

            // Money was put in the bike : the purchase stays
            if (bike.MakeReadyCost > 0m)
            {
                throw new InvalidOperationException(
                    $"Chassis {bike.ChassisNo} has make-ready cost of Tk {Taka(bike.MakeReadyCost)} on it : the purchase cannot be cancelled.");
            }
        }

        // On a sale that is not posted yet
        string? onDraftSale =
            await _context.Set<AppCore.Domain.Entities.ResaleExchangeShop.UsedBikeSales>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == "Draft" && bikeIds.Contains(x.UsedBikeId))
                .Select(x => x.ChassisNo)
                .FirstOrDefaultAsync();

        if (onDraftSale != null)
        {
            throw new InvalidOperationException(
                $"Chassis {onDraftSale} is on a draft of Sales - Used Bikes : delete that draft first.");
        }

        DateTime now = DateTime.UtcNow;

        DateOnly cancelDate = Today() < purchase.PurchaseDate ? purchase.PurchaseDate : Today();

        await _posting.ReverseAsync(purchase.PurchaseNo, cancelDate, why, userId);

        purchase.Status = UsedBikePurchaseStatuses.Cancelled;
        purchase.CancelReason = why;
        purchase.CancelledBy = userId;
        purchase.CancelledDate = now;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = now;

        // The bikes leave the Used Bikes stock
        foreach (UsedBikesEntity bike in bikes)
        {
            bike.IsDeleted = true;
            bike.ModifiedBy = userId;
            bike.ModifiedDate = now;

            _context.ActivityHistories.Add(
                new ActivityHistory
                {
                    Module = UsedBikeHistory.Module,
                    EntityName = UsedBikeHistory.Entity,
                    EntityId = bike.UsedBikeId,
                    ActivityType = "Delete",
                    ActivityTitle = "Purchase Cancelled",
                    ActivityDescription = $"Chassis {bike.ChassisNo} ({bike.ProductName}) : purchase {purchase.PurchaseNo} from {purchase.CustomerName} cancelled, the bike is out of the Used Bikes stock. Reason : {why}",
                    PerformedBy = userId,
                    PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                    PerformedDate = now
                });
        }

        AddHistory(
            purchase,
            "Cancel",
            "Used Bike Purchase Cancelled",
            $"{purchase.PurchaseNo} : {Summary(purchase)} - journal reversed, the bikes are out of the Used Bikes stock. If the customer was already paid, he owes that money back. Reason : {why}",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
