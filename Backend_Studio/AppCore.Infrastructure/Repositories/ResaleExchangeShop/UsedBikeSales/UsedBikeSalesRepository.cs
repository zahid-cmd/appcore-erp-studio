//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;

using AppCore.Application.ResaleExchangeShop.UsedBikes;
using AppCore.Application.ResaleExchangeShop.UsedBikeSales;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.Settings.AccountSettings;
using AppCore.Domain.Entities.Settings.ClientSettings;

using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Platform.Accounting;
using AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikes;

using UsedBikesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikes;

using UsedBikeSalesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikeSales;
using UsedBikeSalePaymentsEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikeSalePayments;

using SystemConfigurationsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;



//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ResaleExchangeShop.UsedBikeSales;


//===============================================================
// Used Bike Sales Repository (hand-written page; owner 2026-11-26)
//
// One used bike per sale. Draft -> Posted. Whole taka, no VAT.
// Posting (invoice number RSMB, taken when the sale is posted) :
//   group 1 : Dr cash / bank (received now)
//             Dr the customer's receivable (the rest, his due)
//             Cr Used Bike Sales (the sale price)
//   group 2 : Dr Cost of Used Bikes Sold
//             Cr Used Bikes Stock (take-back value + make-ready)
// The bike becomes Sold. A posted sale is not undone here.
//
// Payment Desk (owner 2026-11-27) : the same desk as the Sales
// Invoice - MB. The whole price goes on the customer :
//   group 1 : Dr the customer's receivable / Cr Used Bike Sales
// and the Payment Desk rows become a posted Receipt Voucher of
// the sale (Dr cash / bank / EMI account ... / Cr the customer).
// Credit Card EMI : the EMI row carries the card charge, the
// interest and who pays them (customer on top / company), as on
// the invoice - only the EMI Reimbursement Schemes are left out
// (no scheme, no supplier, no claim) :
//   group 3 : Dr EMI Charges / Cr the EMI account (what the bank
//             keeps : card charge + interest)
// Credit : the rules of the Sales Invoice - MB (its switches).
//===============================================================
public class UsedBikeSalesRepository
    : IUsedBikeSalesRepository
{
    private const string PartyCustomer = "Customer";

    private const string TermCash = "Cash";

    private const string TermCredit = "Credit";

    private const string TermCardEmi = "CardEmi";

    private const string LedgerTypeEmi = "EMI";


    // Resale & Exchange Configuration : Discount on a Used Bike Sale
    private const string SwitchDiscount = "CFG-RES-0001";

    // Credit : the switches of the Sales Invoice - MB (owner
    // 2026-11-27 : the same rule as the regular MB sale)
    private const string SwitchAllowCreditSale = "CFG-MOD-008-0002";
    private const string SwitchEnforceCreditLimit = "CFG-MOD-008-0003";
    private const string SwitchEditCreditLimit = "CFG-MOD-008-0107";

    // Receipt modes of the Payment Desk (EMI : Credit Card EMI only)
    private static readonly string[] PaymentModes = { "Cash", "Bank", "Check", "MFS", "POS" };


    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherLedgerRepository _ledgers;

    private readonly IVoucherPostingService _posting;

    // Card EMI : the receipt of the sale
    private readonly IReceiptVoucherRepository _receiptVouchers;

    public UsedBikeSalesRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherLedgerRepository ledgers,
        IVoucherPostingService posting,
        IReceiptVoucherRepository receiptVouchers)
    {
        _context = context;
        _numbers = numbers;
        _ledgers = ledgers;
        _posting = posting;
        _receiptVouchers = receiptVouchers;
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

    private void AddHistory
    (
        UsedBikeSalesEntity sale,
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
                EntityName = UsedBikeHistory.SaleEntity,
                EntityId = sale.UsedBikeSaleId,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = description,
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = DateTime.UtcNow
            });
    }

    private async Task<UsedBikeSalesEntity> SaleAsync(long usedBikeSaleId, string status, string what)
    {
        UsedBikeSalesEntity sale =
            await _context.Set<UsedBikeSalesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikeSaleId == usedBikeSaleId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The used bike sale was not found.");

        if (sale.Status != status)
        {
            throw new InvalidOperationException(
                sale.Status == UsedBikeSaleStatuses.Cancelled
                    ? $"This sale is cancelled ({sale.SaleNo}) : it cannot be {what}."
                    : status == UsedBikeSaleStatuses.Draft
                        ? $"This sale is already posted ({sale.SaleNo}) : it cannot be {what}."
                        : $"This sale is still a draft : it cannot be {what}.");
        }

        return sale;
    }

    // The discount switch : (allowed, the most % of the resale price).
    // No row (the script not run yet) : no discount.
    private async Task<(bool Allowed, decimal MaxPercent)> DiscountRuleAsync()
    {
        var row =
            await _context.Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => x.ConfigurationCode == SwitchDiscount && !x.IsDeleted)
                .Select(x => new { x.IsEnabled, x.Value })
                .FirstOrDefaultAsync();

        if (row == null || !row.IsEnabled)
        {
            return (false, 0m);
        }

        decimal percent =
            decimal.TryParse((row.Value ?? string.Empty).Trim(), NumberStyles.Number, CultureInfo.InvariantCulture, out decimal typed)
            && typed > 0m
                ? Math.Min(typed, 100m)
                : 100m;

        return (true, percent);
    }

    // The most discount on one bike, in whole taka
    private static decimal MaxDiscount(decimal listPrice, decimal maxPercent) =>
        Math.Floor(listPrice * maxPercent / 100m);

    //===========================================================
    // Core business rule (owner 2026-11-27) : like the other sale
    // pages, a used bike is sold in a branch that runs the Resale
    // & Exchange business line today (the core business of its
    // wing, or an Extra Business grant), and from that branch's
    // own used bikes.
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
                : $"{branchName} does not run Resale & Exchange sales (Business Configuration). Switch to a branch that does.");
    }

    //===========================================================
    // Payment Desk rows (owner 2026-11-27 : as the Sales Invoice
    // - MB, without the EMI Reimbursement Schemes)
    //===========================================================

    private static ReceiptVoucherDebitDto ToDebitDto(UsedBikeSalePaymentsEntity x)
    {
        return new ReceiptVoucherDebitDto
        {
            Mode = x.Mode,
            LedgerType = x.LedgerType,
            SubGroupCode = x.SubGroupCode,
            SubGroupName = x.SubGroupName,
            LedgerCode = x.LedgerCode,
            LedgerName = x.LedgerName,
            AccountId = x.AccountId,
            Amount = x.Amount,
            ShortNotes = x.ShortNotes,
            ChargePercent = x.ChargePercent,
            ChargeAmount = x.ChargeAmount,
            ChargeBorneBy = x.ChargeBorneBy,
            CardSetupId = x.CardSetupId,
            CardName = x.CardName,
            TransactionRef = x.TransactionRef,
            TenureMonths = x.TenureMonths,
            InterestPercent = x.InterestPercent,
            InterestAmount = x.InterestAmount,
            TotalCharged = x.TotalCharged,
            CustomerChargeAmount = x.CustomerChargeAmount,
            CustomerInterestAmount = x.CustomerInterestAmount,
            // no scheme, no claim on a used bike
            EmiSchemeCode = string.Empty,
            EmiClaimChargeAmount = 0m,
            EmiClaimInterestAmount = 0m,
            EmiClaimLedgerCode = string.Empty,
            EmiDeductionAmount = x.EmiDeductionAmount,
            EmiSchemeTenureMonths = 0,
            EmiSchemeInterestAmount = 0m,
            CheckNo = x.CheckNo,
            CheckDate = x.CheckDate.HasValue ? Day(x.CheckDate.Value) : string.Empty,
            CheckBank = x.CheckBank,
            CheckStatus = string.Empty,
            ClearedVoucherNo = string.Empty
        };
    }

    // The receipt of the sale : debits = the payment rows, credit =
    // the customer's receivable for the amount paid
    private static CreateReceiptVoucherDto ReceiptOf
    (
        DateOnly date,
        long branchId,
        string saleNo,
        string customerName,
        string receivableLedgerCode,
        decimal paid,
        IEnumerable<UsedBikeSalePaymentsEntity> payments
    )
    {
        string against =
            saleNo.Length > 0
                ? $"Against {saleNo}"
                : "Against this used bike sale";

        return new CreateReceiptVoucherDto
        {
            VoucherDate = Day(date),
            BranchId = branchId,
            Narration = OneLine($"{against} ({customerName}) : used bike", 500),
            // (the receipt of a sale : the one that takes EMI)
            FromSalesInvoice = true,
            Debits = payments.Select(x => ToDebitDto(x)).ToList(),
            Credits =
                new List<ReceiptVoucherCreditDto>
                {
                    new ReceiptVoucherCreditDto
                    {
                        LedgerType = PartyCustomer,
                        LedgerCode = receivableLedgerCode,
                        Amount = paid,
                        ShortNotes = OneLine(against, 250)
                    }
                }
        };
    }

    // The rows of the page, checked. EMI : only with Credit Card
    // EMI, one row; its figures are priced here (no scheme) :
    //   the customer's part  = what he pays on top (never more than
    //                          the charge / the interest)
    //   the bank's deduction = card charge + interest
    private static List<UsedBikeSalePaymentsEntity> PaymentRows
    (
        List<ReceiptVoucherDebitDto>? typed,
        string term
    )
    {
        List<ReceiptVoucherDebitDto> rows = typed ?? new List<ReceiptVoucherDebitDto>();

        List<UsedBikeSalePaymentsEntity> result = new();

        for (int i = 0; i < rows.Count; i++)
        {
            ReceiptVoucherDebitDto row = rows[i] ?? new ReceiptVoucherDebitDto();

            int no = i + 1;

            string typedMode = (row.Mode ?? string.Empty).Trim();

            bool emiRow = string.Equals(typedMode, LedgerTypeEmi, StringComparison.OrdinalIgnoreCase);

            if (emiRow && term != TermCardEmi)
            {
                throw new InvalidOperationException(
                    $"Payment {no} : EMI is taken only on a Credit Card EMI sale.");
            }

            string mode =
                emiRow
                    ? LedgerTypeEmi
                    : PaymentModes.FirstOrDefault(x => string.Equals(x, typedMode, StringComparison.OrdinalIgnoreCase))
                      ?? throw new InvalidOperationException($"Payment {no} : unknown receipt mode '{row.Mode}'.");

            if (!(row.Amount > 0m) || !AppCore.Domain.Common.Taka.IsWhole(row.Amount) || row.Amount > 999_999_999_999m)
            {
                throw new InvalidOperationException(
                    $"Payment {no} ({mode}) : amount must be more than 0, in whole taka (no paisa).");
            }

            DateOnly? checkDate = null;

            if (mode == "Check")
            {
                if (!DateOnly.TryParseExact(
                        (row.CheckDate ?? string.Empty).Trim(),
                        "yyyy-MM-dd",
                        CultureInfo.InvariantCulture,
                        DateTimeStyles.None,
                        out DateOnly parsed))
                {
                    throw new InvalidOperationException($"Payment {no} (Check) : Check Date is required.");
                }

                checkDate = parsed;
            }

            decimal charge = Math.Max(row.ChargeAmount, 0m);

            decimal interest = emiRow ? Math.Max(row.InterestAmount, 0m) : 0m;

            result.Add(
                new UsedBikeSalePaymentsEntity
                {
                    LineNo = result.Count + 1,
                    Mode = mode,
                    LedgerType = OneLine(row.LedgerType, 20),
                    SubGroupCode = OneLine(row.SubGroupCode, 40),
                    SubGroupName = OneLine(row.SubGroupName, 200),
                    LedgerCode = OneLine(row.LedgerCode, 30),
                    LedgerName = OneLine(row.LedgerName, 250),
                    AccountId = row.AccountId,
                    Amount = row.Amount,
                    ShortNotes = OneLine(row.ShortNotes, 250),
                    ChargePercent = row.ChargePercent,
                    ChargeAmount = row.ChargeAmount,
                    ChargeBorneBy = OneLine(row.ChargeBorneBy, 20),
                    CardSetupId = row.CardSetupId,
                    CardName = OneLine(row.CardName, 200),
                    TransactionRef = OneLine(row.TransactionRef, 100),
                    TenureMonths = emiRow ? row.TenureMonths : 0,
                    InterestPercent = emiRow ? row.InterestPercent : 0m,
                    InterestAmount = emiRow ? row.InterestAmount : 0m,
                    TotalCharged = emiRow ? row.TotalCharged : 0m,
                    CustomerChargeAmount =
                        emiRow
                            ? Math.Min(Math.Max(decimal.Round(row.CustomerChargeAmount, 2), 0m), charge)
                            : 0m,
                    CustomerInterestAmount =
                        emiRow
                            ? Math.Min(Math.Max(decimal.Round(row.CustomerInterestAmount, 2), 0m), interest)
                            : 0m,
                    EmiDeductionAmount = emiRow ? charge + interest : 0m,
                    CheckNo = OneLine(row.CheckNo, 50),
                    CheckDate = checkDate,
                    CheckBank = OneLine(row.CheckBank, 200)
                });
        }

        if (result.Count(x => x.Mode == LedgerTypeEmi) > 1)
        {
            throw new InvalidOperationException("Payment : only one EMI row on a sale.");
        }

        return result;
    }

    //===========================================================
    // Credit : the rules of the Sales Invoice - MB (owner
    // 2026-11-27), read from its switches
    //===========================================================

    private sealed class CreditRules
    {
        public bool Allow { get; set; }

        public bool Enforce { get; set; }

        public bool AllowEdit { get; set; }

        public decimal? MaxLimit { get; set; }
    }

    private async Task<CreditRules> CreditRulesAsync()
    {
        string[] codes = { SwitchAllowCreditSale, SwitchEnforceCreditLimit, SwitchEditCreditLimit };

        var rows =
            await _context.Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => codes.Contains(x.ConfigurationCode) && !x.IsDeleted)
                .Select(x => new { x.ConfigurationCode, x.IsEnabled, x.Value })
                .ToListAsync();

        bool On(string code, bool fallback)
        {
            var row = rows.FirstOrDefault(x => string.Equals(x.ConfigurationCode, code, StringComparison.OrdinalIgnoreCase));

            return row == null ? fallback : row.IsEnabled;
        }

        bool allow = On(SwitchAllowCreditSale, false);

        bool edit = allow && On(SwitchEditCreditLimit, false);

        decimal? max = null;

        if (edit)
        {
            string text =
                rows.FirstOrDefault(x => string.Equals(x.ConfigurationCode, SwitchEditCreditLimit, StringComparison.OrdinalIgnoreCase))?.Value
                ?? string.Empty;

            if (decimal.TryParse(text.Trim(), NumberStyles.Number, CultureInfo.InvariantCulture, out decimal tk) && tk > 0m)
            {
                max = tk;
            }
        }

        return new CreditRules
        {
            Allow = allow,
            Enforce = allow && On(SwitchEnforceCreditLimit, true),
            AllowEdit = edit,
            MaxLimit = max
        };
    }

    // What the customer owes now (Dr - Cr of the receivable)
    private async Task<decimal> BalanceAsync(string? ledgerCode)
    {
        string code = (ledgerCode ?? string.Empty).Trim();

        if (code.Length == 0)
        {
            return 0m;
        }

        return await _context.Set<VoucherEntries>()
                   .AsNoTracking()
                   .Where(x => x.LedgerCode == code)
                   .SumAsync(x => (decimal?)(x.Debit - x.Credit))
               ?? 0m;
    }

    // A due is kept : not a walk-in, credit sales allowed, inside
    // the credit limit (Enforce Credit Limit ON)
    private async Task CreditCheckAsync(long customerId, decimal due, decimal price)
    {
        var customer =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == customerId)
                .Select(x => new { x.CustomerName, x.IsWalkIn, x.CreditLimit, x.ReceivableLedgerCode })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("Choose the customer.");

        if (customer.IsWalkIn)
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' is a walk-in customer : cash only. Collect the full Tk {Taka(price)}.");
        }

        CreditRules rules = await CreditRulesAsync();

        if (!rules.Allow)
        {
            throw new InvalidOperationException(
                $"Credit sale is not allowed (System Configuration > Allow Credit Sale is OFF) : collect the full Tk {Taka(price)}.");
        }

        if (!rules.Enforce)
        {
            return;
        }

        decimal after = Math.Max(0m, await BalanceAsync(customer.ReceivableLedgerCode)) + due;

        if (customer.CreditLimit <= 0m)
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' has no credit limit (0 = cash only). System Configuration > Enforce Credit Limit is ON.");
        }

        if (after > customer.CreditLimit)
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' would owe Tk {Taka(after)}, above the credit limit Tk {Taka(customer.CreditLimit)}. System Configuration > Enforce Credit Limit is ON.");
        }
    }

    public async Task<UsedBikeSaleCreditDto> GetCustomerCreditAsync(long customerId)
    {
        var customer =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == customerId && !x.IsDeleted)
                .Select(x => new { x.CustomerId, x.CreditLimit, x.ReceivableLedgerCode })
                .FirstOrDefaultAsync()
            ?? throw new KeyNotFoundException("Customer not found.");

        return new UsedBikeSaleCreditDto
        {
            CustomerId = customer.CustomerId,
            CreditLimit = customer.CreditLimit,
            Balance = await BalanceAsync(customer.ReceivableLedgerCode)
        };
    }

    public async Task<UsedBikeSaleCreditDto> SetCreditLimitAsync(long customerId, decimal creditLimit, long userId)
    {
        CreditRules rules = await CreditRulesAsync();

        if (!rules.Allow)
        {
            throw new InvalidOperationException(
                "Credit sale is not allowed (System Configuration > Allow Credit Sale is OFF).");
        }

        if (!rules.AllowEdit)
        {
            throw new InvalidOperationException(
                "The credit limit is not changed here (System Configuration > Edit Credit Limit on Sales Invoice is OFF). Change it on Customer Profiles.");
        }

        if (rules.MaxLimit is not decimal max)
        {
            throw new InvalidOperationException(
                "System Configuration > Edit Credit Limit on Sales Invoice has no Max Limit : the admin sets it first.");
        }

        CustomerProfiles customer =
            await _context.Set<CustomerProfiles>()
                .FirstOrDefaultAsync(x => x.CustomerId == customerId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Customer not found.");

        if (customer.IsWalkIn)
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' is a walk-in customer : cash only, no credit limit.");
        }

        if (!customer.IsActive)
        {
            throw new InvalidOperationException($"Customer '{customer.CustomerName}' is inactive.");
        }

        decimal limit = decimal.Round(creditLimit, 2, MidpointRounding.AwayFromZero);

        decimal used = Math.Max(0m, await BalanceAsync(customer.ReceivableLedgerCode));

        if (limit < 0m)
        {
            throw new InvalidOperationException("The credit limit cannot be negative.");
        }

        if (limit < used)
        {
            throw new InvalidOperationException(
                $"'{customer.CustomerName}' already owes Tk {Taka(used)} : the credit limit cannot be less.");
        }

        if (limit > max)
        {
            throw new InvalidOperationException(
                $"The credit limit cannot be above Tk {Taka(max)} (System Configuration > Edit Credit Limit on Sales Invoice, Max Limit).");
        }

        customer.CreditLimit = limit;
        customer.ModifiedBy = userId;
        customer.ModifiedDate = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return new UsedBikeSaleCreditDto
        {
            CustomerId = customer.CustomerId,
            CreditLimit = limit,
            Balance = await BalanceAsync(customer.ReceivableLedgerCode)
        };
    }

    public async Task<UsedBikeSalesPageDto> GetPageAsync(long branchId)
    {
        (bool allowDiscount, decimal maxDiscountPercent) = await DiscountRuleAsync();

        (string branchName, string block) = await BranchRuleAsync(branchId);

        CreditRules credit = await CreditRulesAsync();

        List<UsedBikeSalesEntity> sales =
            await _context.Set<UsedBikeSalesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.BranchId == branchId)
                .OrderByDescending(x => x.SaleDate)
                .ThenByDescending(x => x.UsedBikeSaleId)
                .ToListAsync();

        List<long> saleIds = sales.Select(x => x.UsedBikeSaleId).ToList();

        ILookup<long, UsedBikeSalePaymentsEntity> paymentsOf =
            (await _context.Set<UsedBikeSalePaymentsEntity>()
                .AsNoTracking()
                .Where(x => saleIds.Contains(x.UsedBikeSaleId))
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .ToLookup(x => x.UsedBikeSaleId);

        List<UsedBikesEntity> bikes =
            await _context.Set<UsedBikesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == UsedBikeStatuses.InStock && x.BranchId == branchId)
                .OrderBy(x => x.ChassisNo)
                .ToListAsync();

        Dictionary<long, decimal> costNow =
            bikes.ToDictionary(x => x.UsedBikeId, x => x.AcquiredValue + x.MakeReadyCost);

        var customers =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.CustomerName)
                .Select(x => new { x.CustomerId, x.CustomerCode, x.CustomerName, x.Phone1, x.PresentAddress, x.IsWalkIn, x.CreditLimit })
                .ToListAsync();

        var cards =
            await _context.Set<CardSetup>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status)
                .OrderBy(x => x.CardName)
                .Select(x => new { x.CardSetupId, x.CardName })
                .ToListAsync();

        return new UsedBikeSalesPageDto
        {
            Today = Day(Today()),
            BranchId = branchId,
            BranchName = branchName,
            BlockMessage = block,
            AllowCreditSale = credit.Allow,
            EnforceCreditLimit = credit.Enforce,
            AllowEditCreditLimit = credit.AllowEdit,
            MaxCreditLimit = credit.MaxLimit ?? 0m,
            AllowDiscount = allowDiscount,
            MaxDiscountPercent = maxDiscountPercent,
            EmiAccounts =
                (await _ledgers.GetAllAsync(true))
                    .Where(x => x.LedgerType == LedgerTypeEmi && x.IsActive && x.CollectionAccount)
                    .OrderBy(x => x.LedgerName)
                    .Select(x => new UsedBikeAccountDto { LedgerCode = x.LedgerCode, LedgerName = x.LedgerName })
                    .ToList(),
            Cards =
                cards
                    .Select(x => new UsedBikeSaleCardDto { CardSetupId = x.CardSetupId, CardName = x.CardName })
                    .ToList(),


            Accounts = await UsedBikesRepository.AccountsAsync(_ledgers),
            Customers =
                customers
                    .Select(
                        x =>
                            new UsedBikeSaleCustomerDto
                            {
                                CustomerId = x.CustomerId,
                                Label = string.IsNullOrWhiteSpace(x.Phone1) ? x.CustomerName : $"{x.CustomerName} - {x.Phone1}",
                                CustomerCode = x.CustomerCode ?? string.Empty,
                                CustomerName = x.CustomerName ?? string.Empty,
                                Phone = x.Phone1 ?? string.Empty,
                                Address = x.PresentAddress ?? string.Empty,
                                IsWalkIn = x.IsWalkIn,
                                CreditLimit = x.CreditLimit

                            })
                    .ToList(),
            Bikes =
                bikes
                    .Select(
                        x =>
                            new UsedBikeSaleBikeDto
                            {
                                UsedBikeId = x.UsedBikeId,
                                Label = $"{x.ChassisNo} - {x.ProductName}",
                                ChassisNo = x.ChassisNo,
                                EngineNo = x.EngineNo,
                                ProductName = x.ProductName,
                                TotalCost = x.AcquiredValue + x.MakeReadyCost,
                                ResalePrice = x.ResalePrice
                            })
                    .ToList(),
            Sales =
                sales
                    .Select(
                        x =>
                            new UsedBikeSaleRowDto
                            {
                                UsedBikeSaleId = x.UsedBikeSaleId,
                                SaleNo = x.SaleNo,
                                SaleDate = Day(x.SaleDate),
                                UsedBikeId = x.UsedBikeId,
                                ChassisNo = x.ChassisNo,
                                EngineNo = x.EngineNo,
                                ProductName = x.ProductName,
                                CustomerId = x.CustomerId,
                                CustomerName = x.CustomerName,
                                CustomerPhone = x.CustomerPhone,
                                CustomerCode = x.CustomerCode,
                                ListPrice = x.ListPrice > 0m ? x.ListPrice : x.SalePrice + x.DiscountAmount,
                                DiscountAmount = x.DiscountAmount,
                                PaymentTerm = string.IsNullOrWhiteSpace(x.PaymentTerm) ? TermCash : x.PaymentTerm,
                                EmiAccountCode = x.EmiAccountCode,
                                EmiAccountName = x.EmiAccountName,
                                CardSetupId = x.CardSetupId,
                                CardName = x.CardName,
                                EmiMonths = x.EmiMonths,
                                EmiTransactionRef = x.EmiTransactionRef,
                                ReceiptVoucherNo = x.ReceiptVoucherNo,

                                SalePrice = x.SalePrice,
                                CostAmount =

                                    x.Status != UsedBikeSaleStatuses.Draft
                                        ? x.CostAmount
                                        : costNow.GetValueOrDefault(x.UsedBikeId, 0m),
                                ReceivedAmount = x.ReceivedAmount,
                                ReceivedLedgerCode = x.ReceivedLedgerCode,
                                ReceivedLedgerName = x.ReceivedLedgerName,
                                DueAmount = x.DueAmount,
                                CreditAmount = x.CreditAmount,
                                Payments = paymentsOf[x.UsedBikeSaleId].Select(p => ToDebitDto(p)).ToList(),
                                Note = x.Note,
                                TransferStatus = x.TransferStatus,
                                TransferDate = x.TransferDate.HasValue ? Day(x.TransferDate.Value) : string.Empty,
                                Status = x.Status,
                                CancelReason = x.CancelReason,
                                CancelledDate =
                                    x.CancelledDate is DateTime cancelled
                                        ? Day(DateOnly.FromDateTime(cancelled.AddHours(6)))
                                        : string.Empty
                            })
                    .ToList()
        };
    }

    // Checks what was typed and fills the draft
    private async Task<List<UsedBikeSalePaymentsEntity>> FillAsync(UsedBikeSalesEntity sale, SaveUsedBikeSaleDto dto, long branchId)
    {
        // Core business rule : the branch runs Resale & Exchange
        (_, string block) = await BranchRuleAsync(branchId);

        if (block.Length > 0)
        {
            throw new InvalidOperationException(block);
        }

        if (!DateOnly.TryParseExact(
                (dto.SaleDate ?? string.Empty).Trim(),
                "yyyy-MM-dd",
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateOnly date))
        {
            throw new InvalidOperationException("Choose the sale date.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The sale date cannot be after today.");
        }

        UsedBikesEntity bike =
            await _context.Set<UsedBikesEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UsedBikeId == dto.UsedBikeId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Choose the used bike.");

        if (bike.Status != UsedBikeStatuses.InStock)
        {
            throw new InvalidOperationException($"Chassis {bike.ChassisNo} is not in the Used Bikes stock any more.");
        }

        if (date < bike.SourceDate)
        {
            throw new InvalidOperationException(
                $"The sale date cannot be before the bike came into the Used Bikes stock ({bike.SourceDate:dd-MMM-yyyy}).");
        }

        bool inAnotherDraft =
            await _context.Set<UsedBikeSalesEntity>()
                .AnyAsync(
                    x =>
                        !x.IsDeleted
                        && x.Status != UsedBikeSaleStatuses.Cancelled
                        && x.UsedBikeId == bike.UsedBikeId
                        && x.UsedBikeSaleId != sale.UsedBikeSaleId);

        if (inAnotherDraft)
        {
            throw new InvalidOperationException($"Chassis {bike.ChassisNo} is already on another used bike sale.");
        }

        var customer =
            await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == dto.CustomerId && !x.IsDeleted && x.IsActive)
                .Select(x => new { x.CustomerId, x.CustomerCode, x.CustomerName, x.Phone1, x.ReceivableLedgerCode, x.IsWalkIn })
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("Choose the customer.");

        // The price is the bike's resale price (Used Bikes page),
        // never typed here (owner 2026-11-27)
        decimal listPrice = Whole(bike.ResalePrice);

        if (listPrice <= 0m)
        {
            throw new InvalidOperationException(
                $"Chassis {bike.ChassisNo} has no resale price : set it on Inventory & Pricing > Pricing & Costing - Used Bikes first.");
        }

        // The discount of the page : only when the switch allows it
        decimal discount = Whole(dto.DiscountAmount);

        if (discount < 0m)
        {
            throw new InvalidOperationException("The discount cannot be negative.");
        }

        if (discount > 0m)
        {
            (bool allowed, decimal maxPercent) = await DiscountRuleAsync();

            if (!allowed)
            {
                throw new InvalidOperationException(
                    "Resale & Exchange Configuration > Discount on a Used Bike Sale is OFF : the bike is sold at its resale price.");
            }

            decimal most = MaxDiscount(listPrice, maxPercent);

            if (discount > most)
            {
                throw new InvalidOperationException(
                    $"The discount (Tk {Taka(discount)}) is more than the limit : {maxPercent:0.##}% of Tk {Taka(listPrice)} = Tk {Taka(most)} (Resale & Exchange Configuration).");
            }
        }

        decimal price = listPrice - discount;

        string typedTerm = (dto.PaymentTerm ?? string.Empty).Trim();

        string term =
            string.Equals(typedTerm, TermCredit, StringComparison.OrdinalIgnoreCase)
                ? TermCredit
                : string.Equals(typedTerm, TermCardEmi, StringComparison.OrdinalIgnoreCase)
                    ? TermCardEmi
                    : TermCash;

        if (price <= 0m)
        {
            throw new InvalidOperationException("The sale has no price left after the discount.");
        }

        // The Payment Desk rows (Checkout)
        List<UsedBikeSalePaymentsEntity> payments = PaymentRows(dto.Payments, term);

        UsedBikeSalePaymentsEntity? emi = payments.FirstOrDefault(x => x.Mode == LedgerTypeEmi);

        decimal received = payments.Sum(x => x.Amount);

        if (received > price)
        {
            throw new InvalidOperationException(
                $"Paid (Tk {Taka(received)}) is more than the sale total (Tk {Taka(price)}); no change is given.");
        }

        decimal due = price - received;

        decimal creditAmount = 0m;

        if (term == TermCash && due > 0m)
        {
            throw new InvalidOperationException(
                $"Cash sale : collect the full Tk {Taka(price)} through Checkout (Tk {Taka(due)} left), or choose Credit.");
        }

        if (term == TermCardEmi)
        {
            if (customer.IsWalkIn)
            {
                throw new InvalidOperationException(
                    "Credit Card EMI : choose a customer with a profile (not a walk-in).");
            }

            if (emi == null)
            {
                throw new InvalidOperationException(
                    "Credit Card EMI : add the EMI row on Checkout.");
            }

            if (due > 0m)
            {
                throw new InvalidOperationException(
                    $"Credit Card EMI : the sale is fully paid on Checkout - the EMI row and the down payment, if any (Tk {Taka(due)} left).");
            }
        }

        if (term == TermCredit)
        {
            if (due <= 0m)
            {
                throw new InvalidOperationException(
                    "A credit sale keeps a due : the amount received now must be less than the price. For a full payment choose Cash.");
            }

            creditAmount = Whole(Math.Max(0m, dto.CreditAmount));

            if (creditAmount > 0m && due > creditAmount)
            {
                throw new InvalidOperationException(
                    $"Credit sale : Tk {Taka(creditAmount)} is on credit - collect Tk {Taka(price - creditAmount)} on Checkout (Tk {Taka(due - creditAmount)} left).");
            }

            // walk-in, Allow Credit Sale, the credit limit
            await CreditCheckAsync(customer.CustomerId, due, price);
        }

        // The whole price goes through the customer's ledger; the
        // payments are its receipt
        string receivable = (customer.ReceivableLedgerCode ?? string.Empty).Trim();

        if (receivable.Length == 0)
        {
            throw new InvalidOperationException(
                $"{customer.CustomerName} has no receivable ledger : set it on the customer profile first.");
        }

        // The Receipt Voucher rules for each row (accounts, modes,
        // check / MFS / POS / EMI details, charges)
        if (received > 0m)
        {
            try
            {
                await _receiptVouchers.ValidateAsync(
                    ReceiptOf(date, bike.BranchId, string.Empty, customer.CustomerName ?? string.Empty, receivable, received, payments));
            }
            catch (InvalidOperationException ex)
            {
                throw new InvalidOperationException($"Payment : {ex.Message}");
            }
        }

        // (for the list : the first account, the EMI row)
        UsedBikeSalePaymentsEntity? first = payments.FirstOrDefault(x => x.Mode != LedgerTypeEmi);

        // ... and sells its own used bikes
        if (bike.BranchId != branchId)
        {
            throw new InvalidOperationException(
                $"Chassis {bike.ChassisNo} is in the used bike stock of another branch. Switch to that branch to sell it.");
        }

        sale.SaleDate = date;
        sale.BranchId = bike.BranchId;
        sale.UsedBikeId = bike.UsedBikeId;
        sale.ChassisNo = bike.ChassisNo;
        sale.EngineNo = bike.EngineNo;
        sale.ProductName = OneLine(bike.ProductName, 250);
        sale.CustomerId = customer.CustomerId;
        sale.CustomerCode = customer.CustomerCode ?? string.Empty;
        sale.CustomerName = OneLine(customer.CustomerName, 200);
        sale.CustomerPhone = OneLine(customer.Phone1, 30);
        sale.ReceivableLedgerCode = (customer.ReceivableLedgerCode ?? string.Empty).Trim();
        sale.ListPrice = listPrice;
        sale.DiscountAmount = discount;
        sale.PaymentTerm = term;
        sale.SalePrice = price;
        sale.ReceivedAmount = received;
        sale.ReceivedLedgerCode = first?.LedgerCode ?? string.Empty;
        sale.ReceivedLedgerName = OneLine(first?.LedgerName, 200);
        sale.DueAmount = due;
        sale.CreditAmount = creditAmount;
        sale.EmiAccountCode = emi?.LedgerCode ?? string.Empty;
        sale.EmiAccountName = OneLine(emi?.LedgerName, 250);
        sale.CardSetupId = emi?.CardSetupId ?? 0;
        sale.CardName = OneLine(emi?.CardName, 200);
        sale.EmiMonths = emi?.TenureMonths ?? 0;
        sale.EmiTransactionRef = OneLine(emi?.TransactionRef, 100);
        sale.Note = OneLine(dto.Note, 300);

        return payments;
    }

    // A draft keeps its invoice number. It gets a new one only when
    // it has none, or its date moved to another month / financial
    // year (the number carries them), as on the Sales Invoice.
    private async Task RenumberAsync(UsedBikeSalesEntity sale)
    {
        string next = (await _numbers.PeekAsync(VoucherTypes.UsedBikeSale, sale.BranchId, sale.SaleDate)).VoucherNo ?? string.Empty;

        int cut = next.LastIndexOf('-');

        string start = cut > 0 ? next.Substring(0, cut + 1) : string.Empty;

        if (sale.SaleNo.Length > 0 && start.Length > 0 && sale.SaleNo.StartsWith(start, StringComparison.Ordinal))
        {
            return;
        }

        sale.SaleNo = (await _numbers.NextAsync(VoucherTypes.UsedBikeSale, sale.BranchId, sale.SaleDate)).VoucherNo;
    }

    public async Task<long> CreateAsync
    (
        SaveUsedBikeSaleDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new SaveUsedBikeSaleDto();

        UsedBikeSalesEntity sale =
            new()
            {
                Status = UsedBikeSaleStatuses.Draft,
                TransferStatus = UsedBikeSaleStatuses.TransferPending,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        List<UsedBikeSalePaymentsEntity> payments = await FillAsync(sale, dto, branchId);

        // (a voucher number is only given inside the transaction
        // that saves the voucher)
        await using var transaction = await _context.Database.BeginTransactionAsync();

        // The invoice number is taken when the draft is saved, as on
        // the Sales Invoice (owner 2026-11-28)
        sale.SaleNo = (await _numbers.NextAsync(VoucherTypes.UsedBikeSale, sale.BranchId, sale.SaleDate)).VoucherNo;

        _context.Set<UsedBikeSalesEntity>().Add(sale);

        await _context.SaveChangesAsync();

        foreach (UsedBikeSalePaymentsEntity payment in payments)
        {
            payment.UsedBikeSaleId = sale.UsedBikeSaleId;
        }

        _context.Set<UsedBikeSalePaymentsEntity>().AddRange(payments);


        AddHistory(
            sale,
            "Create",
            "Used Bike Sale Created",
            $"Draft ({sale.PaymentTerm}) : chassis {sale.ChassisNo} to {sale.CustomerName}, resale price Tk {Taka(sale.ListPrice)}{(sale.DiscountAmount > 0m ? ", discount Tk " + Taka(sale.DiscountAmount) : string.Empty)}, to pay Tk {Taka(sale.SalePrice)}, received Tk {Taka(sale.ReceivedAmount)}, due Tk {Taka(sale.DueAmount)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return sale.UsedBikeSaleId;
    }

    public async Task UpdateAsync
    (
        long usedBikeSaleId,
        SaveUsedBikeSaleDto dto,
        long userId,
        string userName,
        long branchId
    )
    {
        dto ??= new SaveUsedBikeSaleDto();

        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Draft, "changed");

        List<UsedBikeSalePaymentsEntity> payments = await FillAsync(sale, dto, branchId);

        // (a voucher number is only given inside the transaction
        // that saves the voucher)
        await using var transaction = await _context.Database.BeginTransactionAsync();

        await RenumberAsync(sale);

        _context.Set<UsedBikeSalePaymentsEntity>().RemoveRange(
            await _context.Set<UsedBikeSalePaymentsEntity>()
                .Where(x => x.UsedBikeSaleId == sale.UsedBikeSaleId)
                .ToListAsync());

        foreach (UsedBikeSalePaymentsEntity payment in payments)
        {
            payment.UsedBikeSaleId = sale.UsedBikeSaleId;
        }

        _context.Set<UsedBikeSalePaymentsEntity>().AddRange(payments);


        sale.ModifiedBy = userId;
        sale.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            sale,
            "Update",
            "Used Bike Sale Changed",
            $"Draft ({sale.PaymentTerm}) : chassis {sale.ChassisNo} to {sale.CustomerName}, resale price Tk {Taka(sale.ListPrice)}{(sale.DiscountAmount > 0m ? ", discount Tk " + Taka(sale.DiscountAmount) : string.Empty)}, to pay Tk {Taka(sale.SalePrice)}, received Tk {Taka(sale.ReceivedAmount)}, due Tk {Taka(sale.DueAmount)}.",
            userId,
            userName);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task DeleteAsync
    (
        long usedBikeSaleId,
        long userId,
        string userName
    )
    {
        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Draft, "deleted");

        sale.IsDeleted = true;
        sale.ModifiedBy = userId;
        sale.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            sale,
            "Delete",
            "Used Bike Sale Deleted",
            $"Draft of chassis {sale.ChassisNo} to {sale.CustomerName} deleted.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }

    public async Task PostAsync
    (
        long usedBikeSaleId,
        long userId,
        string userName
    )
    {
        // The ledgers first : a clear Posting Setup message
        string salesLedger = PostingLedgerCodes.Get(_context, "USED-BIKE-SALES");

        string costLedger = PostingLedgerCodes.Get(_context, "USED-BIKE-COST-OF-SALES");

        string stockLedger = PostingLedgerCodes.Get(_context, PostingPurposes.UsedBikesStock);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Draft, "posted again");

        UsedBikesEntity bike =
            await _context.Set<UsedBikesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikeId == sale.UsedBikeId && !x.IsDeleted)
            ?? throw new InvalidOperationException("The used bike of this sale was not found.");

        if (bike.Status != UsedBikeStatuses.InStock)
        {
            throw new InvalidOperationException($"Chassis {bike.ChassisNo} is not in the Used Bikes stock any more.");
        }

        if (sale.SalePrice <= 0m)
        {
            throw new InvalidOperationException("The sale has no price.");
        }

        // The Payment Desk rows of the draft
        List<UsedBikeSalePaymentsEntity> payments =
            await _context.Set<UsedBikeSalePaymentsEntity>()
                .AsNoTracking()
                .Where(x => x.UsedBikeSaleId == sale.UsedBikeSaleId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        decimal paid = payments.Sum(x => x.Amount);

        if (paid != sale.ReceivedAmount)
        {
            throw new InvalidOperationException(
                "This draft was saved before the Payment Desk : open it, take the payment again on Checkout and save, then post.");
        }

        // The whole price goes through the customer's ledger (the
        // receivable as it is now); the payments are its receipt
        sale.ReceivableLedgerCode =
            ((await _context.Set<CustomerProfiles>()
                .AsNoTracking()
                .Where(x => x.CustomerId == sale.CustomerId)
                .Select(x => x.ReceivableLedgerCode)
                .FirstOrDefaultAsync()) ?? string.Empty).Trim();

        if (sale.ReceivableLedgerCode.Length == 0)
        {
            throw new InvalidOperationException(
                $"{sale.CustomerName} has no receivable ledger : set it on the customer profile first.");
        }

        // A due is kept : the credit rules as they are now
        if (sale.DueAmount > 0m)
        {
            await CreditCheckAsync(sale.CustomerId, sale.DueAmount, sale.SalePrice);
        }

        // Credit Card EMI : what the bank keeps (card charge + interest)
        string emiChargesLedger =
            payments.Any(x => x.Mode == LedgerTypeEmi && x.EmiDeductionAmount > 0m)
                ? PostingLedgerCodes.Get(_context, PostingPurposes.EmiCharges)
                : string.Empty;

        DateTime now = DateTime.UtcNow;

        decimal cost = bike.AcquiredValue + bike.MakeReadyCost;

        // The number of the draft (a draft saved before the numbers
        // were taken on save, or its date moved : a new one)
        await RenumberAsync(sale);

        string narration = OneLine($"Used bike sale : chassis {sale.ChassisNo} ({sale.ProductName}) to {sale.CustomerName}", 500);

        List<VoucherPostingLine> lines = new();

        lines.Add(
            new VoucherPostingLine
            {
                GroupNo = 1,
                LedgerCode = sale.ReceivableLedgerCode,
                Debit = sale.SalePrice,
                Narration = narration,
                PartyType = PartyCustomer,
                PartyCode = sale.CustomerCode
            });

        lines.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = salesLedger, Credit = sale.SalePrice, Narration = narration });

        if (cost > 0m)
        {
            string costNarration = OneLine($"Cost of used bike sold : chassis {sale.ChassisNo} ({sale.ProductName})", 500);

            lines.Add(new VoucherPostingLine { GroupNo = 2, LedgerCode = costLedger, Debit = cost, Narration = costNarration });
            lines.Add(new VoucherPostingLine { GroupNo = 2, LedgerCode = stockLedger, Credit = cost, Narration = costNarration });
        }

        // Credit Card EMI : Dr EMI Charges / Cr the EMI account,
        // the bank's whole deduction (card charge + interest), so
        // the EMI account shows what the bank sends. The customer's
        // part on top comes in with the Receipt Voucher.
        // Group 3 in the owner's format (2026-11-29) : ONE debit of
        // EMI Charges (the total) against each EMI account (one :
        // many); group 3 is read back by the cancel (the bank's cut)
        List<UsedBikeSalePaymentsEntity> emiCuts =
            payments.Where(x => x.Mode == LedgerTypeEmi && x.EmiDeductionAmount > 0m).ToList();

        if (emiCuts.Count > 0)
        {
            lines.Add(
                new VoucherPostingLine
                {
                    GroupNo = 3,
                    LedgerCode = emiChargesLedger,
                    Debit = emiCuts.Sum(x => x.EmiDeductionAmount),
                    Narration = OneLine(
                        emiCuts.Count == 1
                            ? $"EMI charges of the bank ({emiCuts[0].CardName} {emiCuts[0].TenureMonths} months : card charge {emiCuts[0].ChargeAmount:N2}, interest {emiCuts[0].InterestAmount:N2})"
                            : $"EMI charges of the bank ({emiCuts.Count} EMI payments)",
                        500)
                });
        }

        foreach (UsedBikeSalePaymentsEntity payment in emiCuts)
        {
            string detail =
                $"{payment.CardName} {payment.TenureMonths} months : card charge {payment.ChargeAmount:N2}, interest {payment.InterestAmount:N2}";

            lines.Add(
                new VoucherPostingLine
                {
                    GroupNo = 3,
                    LedgerCode = payment.LedgerCode,
                    Credit = payment.EmiDeductionAmount,
                    Narration = OneLine($"EMI charges kept by the bank ({detail})", 500)
                });
        }

        sale.CostAmount = cost;
        sale.Status = UsedBikeSaleStatuses.Posted;
        sale.PostedBy = userId;
        sale.PostedDate = now;
        sale.ModifiedBy = userId;
        sale.ModifiedDate = now;

        await _posting.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.UsedBikeSale,
                VoucherId = sale.UsedBikeSaleId,
                VoucherNo = sale.SaleNo,
                VoucherDate = sale.SaleDate,
                BranchId = sale.BranchId,
                PartyType = PartyCustomer,
                PartyCode = sale.CustomerCode,
                ReferenceNo = OneLine(sale.ChassisNo, 50),
                Narration = narration,
                Lines = lines
            },
            userId);

        // The payments : a posted Receipt Voucher of the sale (Dr
        // the accounts of the rows / Cr the customer; the charges
        // the customer pays on top by the Receipt Voucher rules)
        if (paid > 0m)
        {
            ReceiptVoucherSavedDto receipt =
                await _receiptVouchers.CreatePostedAsync(
                    ReceiptOf(sale.SaleDate, sale.BranchId, sale.SaleNo, sale.CustomerName, sale.ReceivableLedgerCode, paid, payments),
                    sale.SaleNo,
                    userId);

            sale.ReceiptVoucherId = receipt.ReceiptVoucherId;
            sale.ReceiptVoucherNo = receipt.VoucherNo;
        }

        bike.Status = UsedBikeStatuses.Sold;

        bike.ModifiedBy = userId;
        bike.ModifiedDate = now;

        AddHistory(
            sale,
            "Post",
            "Used Bike Sale Posted",
            $"{sale.SaleNo} : chassis {sale.ChassisNo} to {sale.CustomerName}, price Tk {Taka(sale.SalePrice)}, {(sale.PaymentTerm == TermCardEmi ? $"card EMI ({sale.CardName}, {sale.EmiMonths} months) to {sale.EmiAccountName}, " : string.Empty)}received Tk {Taka(sale.ReceivedAmount)}{(paid > 0m ? ", receipt " + sale.ReceiptVoucherNo : string.Empty)}, due Tk {Taka(sale.DueAmount)}; cost Tk {Taka(cost)}, {(sale.SalePrice >= cost ? "gain" : "loss")} Tk {Taka(Math.Abs(sale.SalePrice - cost))}.",
            userId,
            userName);

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = UsedBikeHistory.Module,
                EntityName = UsedBikeHistory.Entity,
                EntityId = bike.UsedBikeId,
                ActivityType = "Update",
                ActivityTitle = "Sold",
                ActivityDescription = $"Chassis {bike.ChassisNo} sold to {sale.CustomerName} on {sale.SaleNo} for Tk {Taka(sale.SalePrice)} (cost Tk {Taka(cost)}).",
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = now
            });

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    //===========================================================
    // Cancel of a posted sale (owner 2026-11-28 : a used bike is
    // never "returned" - the sale is cancelled).
    //   - the sale journal is reversed under the same number
    //   - the bike is In Stock again at the same value
    //   - the money received (the sale's Receipt Voucher) stays on
    //     the customer's ledger : refunded by a Payment Voucher
    // Card EMI (owner 2026-11-28, "option 1") : the bank does not
    // undo the card transaction - it still sends the money less its
    // cut. So the bank's cut stays the company's expense and the EMI
    // account is not touched : the sale journal is reversed as a
    // whole (a voucher is cancelled as a whole in the statements),
    // then the cut (group 3 : Dr EMI Charges / Cr the EMI account)
    // is posted again under <sale no>-BC.
    //===========================================================
    public async Task CancelAsync
    (
        long usedBikeSaleId,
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

        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Posted, "cancelled");

        // Card EMI : the bank's cut as it was posted (group 3)
        List<VoucherEntries> bankCut =
            await _context.Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => x.VoucherNo == sale.SaleNo && !x.IsReversal && x.GroupNo == 3)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        decimal bankCutAmount = bankCut.Sum(x => x.Debit);

        string bankCutNo = sale.SaleNo + "-BC";

        if (bankCutAmount > 0m && bankCutNo.Length > 40)
        {
            throw new InvalidOperationException("The invoice number is too long to keep the bank's EMI charge : the sale cannot be cancelled.");
        }

        UsedBikesEntity bike =
            await _context.Set<UsedBikesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikeId == sale.UsedBikeId && !x.IsDeleted)
            ?? throw new InvalidOperationException("The used bike of this sale was not found.");

        if (bike.Status != UsedBikeStatuses.Sold)
        {
            throw new InvalidOperationException($"Chassis {bike.ChassisNo} is not marked as sold : the sale cannot be cancelled.");
        }

        DateTime now = DateTime.UtcNow;

        DateOnly cancelDate = Today() < sale.SaleDate ? sale.SaleDate : Today();

        await _posting.ReverseAsync(sale.SaleNo, cancelDate, why, userId);

        // Card EMI : the bank's cut stays the company's expense
        if (bankCutAmount > 0m)
        {
            string cutNarration =
                OneLine($"EMI charges of the bank kept on cancelled sale {sale.SaleNo} (chassis {sale.ChassisNo}, {sale.CustomerName})", 500);

            await _posting.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.UsedBikeSale,
                    VoucherId = sale.UsedBikeSaleId,
                    VoucherNo = bankCutNo,
                    VoucherDate = cancelDate,
                    BranchId = sale.BranchId,
                    PartyType = PartyCustomer,
                    PartyCode = sale.CustomerCode,
                    ReferenceNo = OneLine(sale.SaleNo, 50),
                    Narration = cutNarration,
                    // (one line per ledger and side : a sale posted
                    // before 2026-11-29 with two EMI rows had two EMI
                    // Charges debits; summed here so the group stays
                    // one : many)
                    Lines =
                        bankCut
                            .GroupBy(x => new { Ledger = x.LedgerCode.Trim(), IsDebit = x.Debit > 0m })
                            .Select(
                                g =>
                                    new VoucherPostingLine
                                    {
                                        GroupNo = 1,
                                        LedgerCode = g.Key.Ledger,
                                        Debit = g.Sum(x => x.Debit),
                                        Credit = g.Sum(x => x.Credit),
                                        Narration = cutNarration
                                    })
                            .ToList()
                },
                userId);
        }

        sale.Status = UsedBikeSaleStatuses.Cancelled;
        sale.CancelReason = why;
        sale.CancelledBy = userId;
        sale.CancelledDate = now;
        sale.ModifiedBy = userId;
        sale.ModifiedDate = now;

        bike.Status = UsedBikeStatuses.InStock;
        bike.ModifiedBy = userId;
        bike.ModifiedDate = now;

        AddHistory(
            sale,
            "Cancel",
            "Used Bike Sale Cancelled",
            $"{sale.SaleNo} : chassis {sale.ChassisNo} to {sale.CustomerName}, price Tk {Taka(sale.SalePrice)} - journal reversed, the bike is in the Used Bikes stock again at Tk {Taka(sale.CostAmount)}."
            + (sale.ReceivedAmount > 0m ? $" Received Tk {Taka(sale.ReceivedAmount)}{(sale.ReceiptVoucherNo.Length > 0 ? " (" + sale.ReceiptVoucherNo + ")" : string.Empty)} stays on the customer's ledger (refund by Payment Voucher)." : string.Empty)
            + (bankCutAmount > 0m ? $" Card EMI : the bank's charge Tk {bankCutAmount:N2} stays as the company's expense ({bankCutNo}); the EMI account is not changed." : string.Empty)
            + (sale.TransferStatus == UsedBikeSaleStatuses.TransferDone ? " The ownership was already transferred to the buyer." : string.Empty)
            + $" Reason : {why}",
            userId,
            userName);

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = UsedBikeHistory.Module,
                EntityName = UsedBikeHistory.Entity,
                EntityId = bike.UsedBikeId,
                ActivityType = "Update",
                ActivityTitle = "Sale Cancelled",
                ActivityDescription = $"Chassis {bike.ChassisNo} : sale {sale.SaleNo} to {sale.CustomerName} cancelled, the bike is in stock again. Reason : {why}",
                PerformedBy = userId,
                PerformedByName = string.IsNullOrWhiteSpace(userName) ? "System" : userName,
                PerformedDate = now
            });

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task TransferDoneAsync
    (
        long usedBikeSaleId,
        long userId,
        string userName
    )
    {
        UsedBikeSalesEntity sale = await SaleAsync(usedBikeSaleId, UsedBikeSaleStatuses.Posted, "marked as transferred");

        if (sale.TransferStatus == UsedBikeSaleStatuses.TransferDone)
        {
            return;
        }

        sale.TransferStatus = UsedBikeSaleStatuses.TransferDone;
        sale.TransferDate = Today();
        sale.ModifiedBy = userId;
        sale.ModifiedDate = DateTime.UtcNow;

        AddHistory(
            sale,
            "Update",
            "Ownership Transfer Done",
            $"{sale.SaleNo} : the ownership of chassis {sale.ChassisNo} is transferred to {sale.CustomerName}.",
            userId,
            userName);

        await _context.SaveChangesAsync();
    }
}
