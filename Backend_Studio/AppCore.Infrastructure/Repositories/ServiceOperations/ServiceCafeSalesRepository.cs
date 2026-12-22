//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ServiceOperations;
using AppCore.Application.Settings.ClientSettings;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;

using CustomerEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Service Cafe > Cafe Sale (hand-written, owner 2026-12-22; NEVER
// run Code Sync; tables made by ServiceCafe_Sales.sql)
//
//   - a service center sells; Save posts at once (no draft)
//   - customer : always a Customer Profile, as on the SP / AC
//     counter sales (owner 2026-12-22 : "make it like sp and ac
//     sale. it will be shown on customer ledger"). A new person is
//     added here as a walk-in customer (name + phone). Only a
//     customer who is not a walk-in can get a discount (typed as %
//     or as amount, whole taka), up to Cafe Sale Max Discount %
//     (Workshop Configuration)
//   - price : the Price Setup price of the item
//   - stock items go out oldest batch first (FIFO), at batch cost;
//     the sale is refused when the stock is short. An item without
//     stock (a cup of tea) is sold with no stock and no cost
//   - paid in full, through a Receipt Voucher : Cash / Bank / Check
//     / MFS / POS (no EMI), money accounts of the own branch
//   - no VAT here (owner : declared elsewhere), no member discount,
//     no campaign, no credit
//
// Journal of the sale (SICF), debit first, never many : many :
//   group 1    Dr the customer (gross)
//              Cr the Sales ledger of each item
//   group 2    Dr Cafe Sale Discount / Cr the customer
//   group 10+  Dr the COGS ledger of the item
//              Cr the Inventory ledger of its batches
// Receipt Voucher : Dr the money accounts / Cr the customer (net).
//
// Cancel (any day, with a reason) : the Receipt Voucher is
// cancelled, the journal reversed, the stock put back.
//===============================================================

public class CafeSalesRepository
    : ICafeSalesRepository
{
    private const string Entity = "Cafe Sale";

    public const string PurposeDiscount = "CAFE-SALE-DISCOUNT";

    private const string PartyCustomer = "Customer";

    private static readonly Regex PhonePattern =
        new("^01[0-9]{9}$", RegexOptions.CultureInvariant);

    private const int MaxLines = 50;

    private static readonly string[] Modes = { "Cash", "Bank", "Check", "MFS", "POS" };

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherPostingService _posting;

    private readonly IReceiptVoucherRepository _receiptVouchers;

    // a walk-in customer is created exactly as Customer Profiles
    private readonly ICustomerProfilesRepository _customers;

    public CafeSalesRepository(AppDbContext context, IVoucherNumberService numbers, IVoucherPostingService posting, IReceiptVoucherRepository receiptVouchers, ICustomerProfilesRepository customers)
    {
        _customers = customers;
        _context = context;
        _numbers = numbers;
        _posting = posting;
        _receiptVouchers = receiptVouchers;
    }

    private DbSet<CafeSales> Sales => _context.Set<CafeSales>();

    private DbSet<CafeSaleLines> Lines => _context.Set<CafeSaleLines>();

    private DbSet<CafeSaleBatches> Taken => _context.Set<CafeSaleBatches>();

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

    private static string Limit(string text, int max) =>
        text.Length <= max ? text : text[..max];

    private async Task<(string Name, string Block)> CenterAsync(long branchId)
    {
        WsLookupDto? center = (await Ws.BranchesAsync(_context)).FirstOrDefault(x => x.Id == branchId);

        if (center == null)
        {
            return (string.Empty, "Cafe Sale works in a service center. Choose a service center as the working branch.");
        }

        // Daily Cash Remittance (owner 2026-12-23) : the cafe sells in
        // the service center, so it follows the service center's
        // switch (Sales Invoices - SP) : no new sale while cash of an
        // earlier day is not sent to the Central Cash. Switch OFF :
        // one small read.
        string cashBlock =
            await AppCore.Infrastructure.Platform.Accounting.CashRemittanceRules.BlockTextAsync(_context, branchId, "SP", Today());

        return (center.Name, cashBlock);
    }

    private async Task<decimal> MaxDiscountAsync()
    {
        WorkshopConfiguration? row =
            await _context.Set<WorkshopConfiguration>().AsNoTracking().OrderBy(x => x.WorkshopConfigurationId).FirstOrDefaultAsync();

        return Math.Clamp(row?.CafeMaxDiscountPercent ?? 10m, 0m, 100m);
    }

    private static CafeSaleDto ToDto(CafeSales x, string branchName, List<CafeSaleLines>? lines, int lineCount) =>
        new CafeSaleDto
        {
            CafeSaleId = x.CafeSaleId,
            PublicId = x.PublicId,
            SaleNo = x.SaleNo,
            SaleDate = Day(x.SaleDate),
            BranchId = x.BranchId,
            BranchName = branchName,
            CustomerId = x.CustomerId,
            CustomerCode = x.CustomerCode,
            CustomerName = x.CustomerName,
            CustomerPhone = x.CustomerPhone,
            GrossAmount = x.GrossAmount,
            DiscountPercent = x.DiscountPercent,
            DiscountAmount = x.DiscountAmount,
            NetAmount = x.NetAmount,
            PaymentText = x.PaymentText,
            ReceiptVoucherNo = x.ReceiptVoucherNo,
            Remarks = x.Remarks,
            Status = x.Status,
            CancelReason = x.CancelReason,
            LineCount = lineCount,
            Lines =
                (lines ?? new List<CafeSaleLines>())
                    .OrderBy(l => l.LineNo)
                    .Select(l => new CafeSaleLineDto
                    {
                        CafeItemId = l.CafeItemId,
                        ItemCode = l.ItemCode,
                        ItemName = l.ItemName,
                        UnitName = l.UnitName,
                        IsStockItem = l.IsStockItem,
                        Quantity = l.Quantity,
                        UnitPrice = l.UnitPrice,
                        Amount = l.Amount
                    })
                    .ToList()
        };

    //===========================================================
    // Read
    //===========================================================

    public async Task<List<CafeSaleDto>> GetListAsync(long branchId, string? from, string? to, string? search)
    {
        string find = (search ?? string.Empty).Trim().ToLower();

        IQueryable<CafeSales> query = Sales.AsNoTracking().Where(x => x.BranchId == branchId);

        if (find.Length > 0)
        {
            // a search looks at every date
            query =
                query.Where(x =>
                    x.SaleNo.ToLower().Contains(find)
                    || x.CustomerName.ToLower().Contains(find)
                    || x.CustomerPhone.Contains(find)
                    || x.ReceiptVoucherNo.ToLower().Contains(find));
        }
        else
        {
            DateOnly today = Today();

            DateOnly first = ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

            DateOnly last = ParseDay(to) ?? first.AddMonths(1).AddDays(-1);

            query = query.Where(x => x.SaleDate >= first && x.SaleDate <= last);
        }

        List<CafeSales> rows =
            await query.OrderByDescending(x => x.SaleDate).ThenByDescending(x => x.CafeSaleId).Take(2000).ToListAsync();

        List<long> ids = rows.Select(x => x.CafeSaleId).ToList();

        Dictionary<long, int> counts =
            (await Lines.AsNoTracking()
                .Where(x => ids.Contains(x.CafeSaleId))
                .GroupBy(x => x.CafeSaleId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Count);

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return rows
            .Select(x => ToDto(x, names.GetValueOrDefault(x.BranchId) ?? string.Empty, null, counts.GetValueOrDefault(x.CafeSaleId)))
            .ToList();
    }

    public async Task<CafeSaleSetupDto> GetSetupAsync(long branchId)
    {
        (string name, string block) = await CenterAsync(branchId);

        Dictionary<long, decimal> stock =
            (await Batches.AsNoTracking()
                .Where(x => x.BranchId == branchId && !x.IsCancelled && x.QuantityIn > x.QuantityOut)
                .GroupBy(x => x.CafeItemId)
                .Select(g => new { g.Key, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => x.Quantity);

        Dictionary<long, string> categoryNames =
            await _context.Set<CafeCategories>().AsNoTracking().ToDictionaryAsync(x => x.CafeCategoryId, x => x.Name);

        Dictionary<long, string> subCategoryNames =
            await _context.Set<CafeSubCategories>().AsNoTracking().ToDictionaryAsync(x => x.CafeSubCategoryId, x => x.Name);

        // only what can be sold : active, with a price
        List<CafeSaleItemDto> items =
            (await _context.Set<CafeItems>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.CafeSubCategoryId > 0 && x.SalePrice > 0m)
                .OrderBy(x => x.Name)
                .ToListAsync())
            .Select(x => new CafeSaleItemDto
            {
                CafeItemId = x.CafeItemId,
                Code = x.Code,
                Name = x.Name,
                UnitName = x.UnitName,
                CafeCategoryId = x.CafeCategoryId,
                CategoryName = categoryNames.GetValueOrDefault(x.CafeCategoryId) ?? string.Empty,
                CafeSubCategoryId = x.CafeSubCategoryId,
                SubCategoryName = subCategoryNames.GetValueOrDefault(x.CafeSubCategoryId) ?? string.Empty,
                IsStockItem = x.IsStockItem,
                SalePrice = x.SalePrice,
                StockQuantity = stock.GetValueOrDefault(x.CafeItemId)
            })
            .ToList();

        List<CafeSaleCustomerDto> customers =
            (await _context.Set<CustomerEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.CustomerName)
                .Select(x => new { x.CustomerId, x.CustomerCode, x.CustomerName, x.DisplayName, x.Phone1, x.IsWalkIn })
                .ToListAsync())
            .Select(x => new CafeSaleCustomerDto
            {
                CustomerId = x.CustomerId,
                Code = x.CustomerCode,
                Name = string.IsNullOrWhiteSpace(x.DisplayName) ? x.CustomerName : x.DisplayName,
                Phone = x.Phone1 ?? string.Empty,
                IsWalkIn = x.IsWalkIn
            })
            .ToList();

        return new CafeSaleSetupDto
        {
            BranchId = branchId,
            BranchName = name,
            Block = block,
            Today = Day(Today()),
            MaxDiscountPercent = await MaxDiscountAsync(),
            Items = items,
            Customers = customers
        };
    }

    public async Task<string> PeekNoAsync(long branchId)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            return string.Empty;
        }

        return (await _numbers.PeekAsync(VoucherTypes.SalesCafe, branchId, Today())).VoucherNo;
    }

    public async Task<CafeSaleDto> GetAsync(Guid publicId)
    {
        CafeSales sale =
            await Sales.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The cafe sale was not found.");

        List<CafeSaleLines> lines =
            await Lines.AsNoTracking().Where(x => x.CafeSaleId == sale.CafeSaleId).ToListAsync();

        Dictionary<long, string> names = await Ws.BranchNamesAsync(_context);

        return ToDto(sale, names.GetValueOrDefault(sale.BranchId) ?? string.Empty, lines, lines.Count);
    }

    //===========================================================
    // New walk-in customer (name + phone), as on the SP / AC
    // counter sales : an Outside customer tagged Walk-in
    //===========================================================

    public async Task<CafeSaleCustomerDto> CreateWalkInAsync(CafeSaleWalkInDto dto, long userId)
    {
        string phone = (dto?.Phone ?? string.Empty).Trim();

        if (!PhonePattern.IsMatch(phone))
        {
            throw new InvalidOperationException("Phone must be 11 digits starting with 01 (e.g. 01711223344).");
        }

        string name = Ws.Clean(dto?.Name, 150, "Name");

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Name is required.");
        }

        CustomerEntity? taken =
            await _context.Set<CustomerEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => !x.IsDeleted && x.Phone1 == phone);

        if (taken != null)
        {
            throw new InvalidOperationException($"Phone {phone} already belongs to {taken.CustomerName} ({taken.CustomerCode}). Pick that customer.");
        }

        long customerId =
            await _customers.CreateAsync(
                new CreateCustomerProfilesDto
                {
                    CustomerType = "Outside",
                    CustomerName = name,
                    Phone1 = phone,
                    CreditLimit = 0m,
                    IsWalkIn = true,
                    IsActive = true,
                    Remarks = "Walk-in customer added on Cafe Sale."
                },
                userId);

        CustomerEntity created =
            await _context.Set<CustomerEntity>().AsNoTracking().FirstAsync(x => x.CustomerId == customerId);

        return new CafeSaleCustomerDto
        {
            CustomerId = created.CustomerId,
            Code = created.CustomerCode,
            Name = string.IsNullOrWhiteSpace(created.DisplayName) ? created.CustomerName : created.DisplayName,
            Phone = created.Phone1 ?? string.Empty,
            IsWalkIn = true
        };
    }

    //===========================================================
    // Save : posts at once
    //===========================================================

    public async Task<CafeSaleDto> SaveAsync(CafeSaleDto dto, long userId, long branchId)
    {
        (_, string block) = await CenterAsync(branchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        // a counter sale is of today
        DateOnly date = Today();

        //-------------------------------------------------------
        // The lines
        //-------------------------------------------------------

        List<CafeSaleLineDto> given = (dto.Lines ?? new List<CafeSaleLineDto>()).Where(x => x.CafeItemId > 0).ToList();

        if (given.Count == 0)
        {
            throw new InvalidOperationException("Add at least one item.");
        }

        if (given.Count > MaxLines)
        {
            throw new InvalidOperationException($"One slip takes up to {MaxLines} items.");
        }

        if (given.GroupBy(x => x.CafeItemId).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException("An item is on the slip twice : keep one line of it.");
        }

        List<long> ids = given.Select(x => x.CafeItemId).ToList();

        Dictionary<long, CafeItems> items =
            (await _context.Set<CafeItems>().AsNoTracking().Where(x => ids.Contains(x.CafeItemId) && !x.IsDeleted).ToListAsync())
            .ToDictionary(x => x.CafeItemId);

        List<CafeSaleLines> lines = new();

        foreach (CafeSaleLineDto line in given)
        {
            if (!items.TryGetValue(line.CafeItemId, out CafeItems? item))
            {
                throw new InvalidOperationException("A cafe item of the slip was not found. Refresh the page.");
            }

            string label = $"{item.Code} {item.Name}";

            if (!item.IsActive)
            {
                throw new InvalidOperationException($"{label} is inactive.");
            }

            if (item.SalePrice <= 0m)
            {
                throw new InvalidOperationException($"{label} has no sale price. Set it on Cafe Items > Price Setup.");
            }

            if (string.IsNullOrWhiteSpace(item.SalesLedgerCode))
            {
                throw new InvalidOperationException($"{label} has no Sales ledger. Update the item once with its category and sub category.");
            }

            if (item.IsStockItem && (string.IsNullOrWhiteSpace(item.CogsLedgerCode) || string.IsNullOrWhiteSpace(item.InventoryLedgerCode)))
            {
                throw new InvalidOperationException($"{label} has no Cost of Goods Sold or Inventory ledger. Update the item once.");
            }

            if (line.Quantity <= 0m || line.Quantity != Math.Round(line.Quantity, 2))
            {
                throw new InvalidOperationException($"{label} : give a quantity above zero, with up to 2 decimals.");
            }

            lines.Add(
                new CafeSaleLines
                {
                    LineNo = lines.Count + 1,
                    CafeItemId = item.CafeItemId,
                    ItemCode = item.Code,
                    ItemName = item.Name,
                    UnitName = item.UnitName,
                    IsStockItem = item.IsStockItem,
                    Quantity = line.Quantity,
                    UnitPrice = item.SalePrice,
                    Amount = Ws.Round(line.Quantity * item.SalePrice)
                });
        }

        decimal gross = lines.Sum(x => x.Amount);

        //-------------------------------------------------------
        // The customer and the discount
        //-------------------------------------------------------

        if (!dto.CustomerId.HasValue || dto.CustomerId.Value <= 0)
        {
            throw new InvalidOperationException("Pick the customer, or add a new walk-in customer.");
        }

        CustomerEntity customer =
            await _context.Set<CustomerEntity>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.CustomerId == dto.CustomerId.Value && !x.IsDeleted)
            ?? throw new InvalidOperationException("The customer was not found. Refresh the page.");

        if (!customer.IsActive)
        {
            throw new InvalidOperationException($"Customer {customer.CustomerCode} is inactive.");
        }

        // the sale and its receipt go to the customer's own ledger
        string receivable = (customer.ReceivableLedgerCode ?? string.Empty).Trim();

        if (receivable.Length == 0)
        {
            throw new InvalidOperationException($"Customer '{customer.CustomerName}' has no receivable ledger (Customer Profiles).");
        }

        // whole taka (owner : both boxes; the amount is what counts)
        decimal discount = dto.DiscountAmount;

        if (discount < 0m || discount != Math.Round(discount, 0))
        {
            throw new InvalidOperationException("Give the discount in whole taka.");
        }

        decimal percent = 0m;

        if (discount > 0m)
        {
            if (customer.IsWalkIn)
            {
                throw new InvalidOperationException("A walk-in customer gets no discount. Take the discount off.");
            }

            if (discount >= gross)
            {
                throw new InvalidOperationException("The discount must be less than the slip total.");
            }

            decimal max = await MaxDiscountAsync();

            // 0.005 : the taka amount is rounded from the percent
            if (discount > Math.Ceiling(gross * max / 100m))
            {
                throw new InvalidOperationException($"The discount is above {Taka(max)}% of the slip (Cafe Sale Max Discount %, Workshop Configuration) : at most Tk {Taka(Math.Floor(gross * max / 100m))}.");
            }

            percent = Math.Round(discount * 100m / gross, 4);
        }

        decimal net = gross - discount;

        //-------------------------------------------------------
        // The payment : in full, no EMI
        //-------------------------------------------------------

        List<ReceiptVoucherDebitDto> debits = (dto.Debits ?? new List<ReceiptVoucherDebitDto>()).Where(x => x.Amount > 0m).ToList();

        if (debits.Count == 0)
        {
            throw new InvalidOperationException("Add the payment.");
        }

        ReceiptVoucherDebitDto? wrong = debits.FirstOrDefault(x => !Modes.Contains((x.Mode ?? string.Empty).Trim()));

        if (wrong != null)
        {
            throw new InvalidOperationException($"The cafe takes Cash, Bank, Check, MFS and POS : not {wrong.Mode}.");
        }

        decimal paid = Math.Round(debits.Sum(x => x.Amount), 2);

        if (paid != net)
        {
            throw new InvalidOperationException($"The payment (Tk {Taka(paid)}) must equal the amount to pay (Tk {Taka(net)}).");
        }

        // by code, never by name
        string discountLedger = discount > 0m ? PostingLedgerCodes.Get(_context, PurposeDiscount) : string.Empty;

        string customerName = string.IsNullOrWhiteSpace(customer.DisplayName) ? customer.CustomerName : customer.DisplayName;

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        // the financial year of the date must be open
        await _numbers.ResolvePeriodAsync(branchId, date);

        CafeSales sale =
            new CafeSales
            {
                SaleNo = (await _numbers.NextAsync(VoucherTypes.SalesCafe, branchId, date)).VoucherNo,
                SaleDate = date,
                BranchId = branchId,
                CustomerId = customer.CustomerId,
                CustomerCode = customer.CustomerCode,
                CustomerName = Limit(customerName, 200),
                CustomerPhone = Limit(customer.Phone1 ?? string.Empty, 30),
                GrossAmount = gross,
                DiscountPercent = percent,
                DiscountAmount = discount,
                NetAmount = net,
                PaymentText = Limit(string.Join(" + ", debits.Select(x => $"{x.Mode} {Taka(x.Amount)}")), 200),
                Remarks = Ws.Clean(dto.Remarks, 300, "Remarks"),
                Status = CafeSaleStatuses.Posted,
                CreatedBy = userId,
                CreatedDate = now
            };

        Sales.Add(sale);

        await _context.SaveChangesAsync();

        string narration = $"Cafe Sale {sale.SaleNo} to {customerName}";

        List<VoucherPostingLine> posting = new();

        //-------------------------------------------------------
        // group 1 : Dr the customer / Cr Sales
        //-------------------------------------------------------

        posting.Add(
            new VoucherPostingLine
            {
                GroupNo = 1,
                LedgerCode = receivable,
                Debit = gross,
                Narration = narration,
                PartyType = PartyCustomer,
                PartyCode = customer.CustomerCode
            });

        foreach (var sales in lines.GroupBy(x => items[x.CafeItemId].SalesLedgerCode.Trim()))
        {
            posting.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = sales.Key,
                    Credit = sales.Sum(x => x.Amount),
                    Narration = Limit(string.Join(", ", sales.Select(x => $"{x.ItemName} {Taka(x.Quantity)} {x.UnitName}")), 250)
                });
        }

        //-------------------------------------------------------
        // group 2 : Dr Cafe Sale Discount / Cr the customer
        //-------------------------------------------------------

        if (discount > 0m)
        {
            posting.Add(new VoucherPostingLine { GroupNo = 2, LedgerCode = discountLedger, Debit = discount, Narration = $"Discount {Taka(percent)}% on {sale.SaleNo}" });

            posting.Add(new VoucherPostingLine { GroupNo = 2, LedgerCode = receivable, Credit = discount, Narration = $"Discount on {sale.SaleNo}", PartyType = PartyCustomer, PartyCode = customer.CustomerCode });
        }

        //-------------------------------------------------------
        // The stock : oldest batch first; group 10+ : Dr COGS / Cr
        // Inventory
        //-------------------------------------------------------

        int group = 10;

        foreach (CafeSaleLines line in lines.Where(x => x.IsStockItem))
        {
            CafeItems item = items[line.CafeItemId];

            List<CafeStockBatches> open =
                await Batches
                    .Where(x => x.BranchId == branchId && x.CafeItemId == line.CafeItemId && !x.IsCancelled && x.QuantityIn > x.QuantityOut)
                    .OrderBy(x => x.ReceivedDate)
                    .ThenBy(x => x.CafeStockBatchId)
                    .ToListAsync();

            decimal onHand = open.Sum(x => x.QuantityIn - x.QuantityOut);

            if (onHand < line.Quantity)
            {
                throw new InvalidOperationException($"{line.ItemCode} {line.ItemName} : only {Taka(onHand)} {line.UnitName} in stock, the slip asks {Taka(line.Quantity)}.");
            }

            decimal left = line.Quantity;

            Dictionary<string, decimal> byLedger = new();

            foreach (CafeStockBatches batch in open)
            {
                if (left <= 0m)
                {
                    break;
                }

                decimal take = Math.Min(left, batch.QuantityIn - batch.QuantityOut);

                batch.QuantityOut += take;

                left -= take;

                decimal cost = Ws.Round(take * batch.UnitCost);

                string ledger = string.IsNullOrWhiteSpace(batch.InventoryLedgerCode) ? item.InventoryLedgerCode.Trim() : batch.InventoryLedgerCode.Trim();

                byLedger[ledger] = byLedger.GetValueOrDefault(ledger) + cost;

                line.CostAmount += cost;

                Taken.Add(
                    new CafeSaleBatches
                    {
                        CafeSaleId = sale.CafeSaleId,
                        LineNo = line.LineNo,
                        CafeStockBatchId = batch.CafeStockBatchId,
                        Quantity = take,
                        UnitCost = batch.UnitCost
                    });
            }

            if (line.CostAmount > 0m)
            {
                posting.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = group,
                        LedgerCode = item.CogsLedgerCode.Trim(),
                        Debit = line.CostAmount,
                        Narration = $"Cost of {line.ItemName} : {Taka(line.Quantity)} {line.UnitName}"
                    });

                foreach (KeyValuePair<string, decimal> part in byLedger.Where(x => x.Value > 0m))
                {
                    posting.Add(new VoucherPostingLine { GroupNo = group, LedgerCode = part.Key, Credit = part.Value, Narration = $"{line.ItemName} out of stock" });
                }

                group++;
            }
        }

        sale.CostAmount = lines.Sum(x => x.CostAmount);

        foreach (CafeSaleLines line in lines)
        {
            line.CafeSaleId = sale.CafeSaleId;
        }

        Lines.AddRange(lines);

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.SalesCafe,
                VoucherId = sale.CafeSaleId,
                VoucherNo = sale.SaleNo,
                VoucherDate = date,
                BranchId = branchId,
                PartyType = PartyCustomer,
                PartyCode = customer.CustomerCode,
                ReferenceNo = sale.SaleNo,
                Narration = narration,
                Lines = posting
            },
            userId);

        //-------------------------------------------------------
        // The receipt : Dr the money accounts / Cr the customer.
        // Same rules and posting as the RV page.
        //-------------------------------------------------------

        ReceiptVoucherSavedDto receipt =
            await _receiptVouchers.CreatePostedAsync(
                new CreateReceiptVoucherDto
                {
                    VoucherDate = Day(date),
                    BranchId = branchId,
                    Narration = Limit($"Against {sale.SaleNo} ({customerName})", 500),
                    Debits = debits,
                    Credits =
                        new List<ReceiptVoucherCreditDto>
                        {
                            new ReceiptVoucherCreditDto
                            {
                                LedgerType = PartyCustomer,
                                LedgerCode = receivable,
                                Amount = net,
                                ShortNotes = $"Against {sale.SaleNo}"
                            }
                        }
                },
                sale.SaleNo,
                userId);

        sale.ReceiptVoucherId = receipt.ReceiptVoucherId;
        sale.ReceiptVoucherNo = receipt.VoucherNo;

        Ws.AddHistory(
            _context,
            Entity,
            sale.CafeSaleId,
            "Create",
            "Cafe Sale Posted",
            $"{sale.SaleNo} : {lines.Count} {(lines.Count == 1 ? "item" : "items")}, Tk {Taka(gross)}{(discount > 0m ? $", discount Tk {Taka(discount)}" : string.Empty)}, paid Tk {Taka(net)} ({sale.PaymentText}) by {customerName}; receipt {receipt.VoucherNo}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(sale.PublicId);
    }

    //===========================================================
    // Cancel : any day, with a reason
    //===========================================================

    public async Task CancelAsync(Guid publicId, string? reason, long userId)
    {
        string why = Ws.Clean(reason, 300, "Reason");

        if (why.Length == 0)
        {
            throw new InvalidOperationException("Give the reason.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafeSales sale =
            await Sales.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The cafe sale was not found.");

        if (sale.Status != CafeSaleStatuses.Posted)
        {
            throw new InvalidOperationException($"{sale.SaleNo} is cancelled already.");
        }

        // the receipt first : a cleared check or a reconciled row
        // stops the cancel there, with its own message
        if (sale.ReceiptVoucherId.HasValue)
        {
            await _receiptVouchers.CancelAsync(
                sale.ReceiptVoucherId.Value,
                new CancelReceiptVoucherDto
                {
                    CancelDate = string.Empty,
                    Reason = Limit($"Cafe Sale {sale.SaleNo} cancelled : {why}", 500)
                },
                userId);
        }

        DateOnly today = Today();

        if (await _posting.IsPostedAsync(sale.SaleNo))
        {
            await _posting.ReverseAsync(sale.SaleNo, today < sale.SaleDate ? sale.SaleDate : today, why, userId);
        }

        // the stock goes back into the batches it came from
        List<CafeSaleBatches> taken = await Taken.Where(x => x.CafeSaleId == sale.CafeSaleId).ToListAsync();

        List<long> batchIds = taken.Select(x => x.CafeStockBatchId).Distinct().ToList();

        Dictionary<long, CafeStockBatches> batches =
            (await Batches.Where(x => batchIds.Contains(x.CafeStockBatchId)).ToListAsync()).ToDictionary(x => x.CafeStockBatchId);

        foreach (CafeSaleBatches part in taken)
        {
            if (batches.TryGetValue(part.CafeStockBatchId, out CafeStockBatches? batch))
            {
                batch.QuantityOut = Math.Max(0m, batch.QuantityOut - part.Quantity);
            }
        }

        DateTime now = DateTime.UtcNow;

        sale.Status = CafeSaleStatuses.Cancelled;
        sale.CancelReason = why;
        sale.CancelledBy = userId;
        sale.CancelledDate = now;
        sale.ModifiedBy = userId;
        sale.ModifiedDate = now;

        Ws.AddHistory(
            _context,
            Entity,
            sale.CafeSaleId,
            "Cancel",
            "Cafe Sale Cancelled",
            $"{sale.SaleNo} (Tk {Taka(sale.NetAmount)}) cancelled : the receipt {sale.ReceiptVoucherNo} is cancelled, the journal reversed, the stock put back. {why}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
