//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Free Service Claims (hand-written page, 2026-11-16; NEVER run
// Code Sync; table made by ServiceOperations_Billing_Engine.sql)
//
// A free scheduled service on a service invoice left what the brand
// pays back on the claim ledger of its Service Policy (Dr claim
// ledger / Cr service income, posted with the invoice). A claim
// collects those lines of one brand. When the brand pays or adjusts
// it, the claim is settled under its own voucher number (FSC) :
//   Dr the ledger the money went to   Cr the claim ledger(s)
//===============================================================

public class FreeServiceClaimsRepository
    : IFreeServiceClaimsRepository
{
    private const string Entity = "FreeServiceClaims";


    private const string Open = "Open";

    private const string Settled = "Settled";

    // a part received or cut, a balance still due (owner 2026-12-11)
    private const string PartlySettled = "Partly Settled";

    private const string Cancelled = "Cancelled";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numberService;

    private readonly IVoucherPostingService _postingService;

    private readonly IVoucherLedgerRepository _ledgers;

    // Money of the brand comes in by a Receipt Voucher (owner
    // 2026-12-30 : every collection shows on the Receipt Voucher page)
    private readonly IReceiptVoucherRepository _receipts;

    public FreeServiceClaimsRepository(AppDbContext context, IVoucherNumberService numberService, IVoucherPostingService postingService, IVoucherLedgerRepository ledgers, IReceiptVoucherRepository receipts)
    {
        _receipts = receipts;
        _ledgers = ledgers;
        _context = context;
        _numberService = numberService;
        _postingService = postingService;
    }

    private DbSet<FreeServiceClaims> Claims => _context.Set<FreeServiceClaims>();

    private DbSet<ServiceInvoiceLines> Lines => _context.Set<ServiceInvoiceLines>();

    // Free services of posted invoices with a brand reimbursement
    private IQueryable<ServiceInvoiceLines> Claimable() =>
        from line in Lines
        join invoice in _context.Set<ServiceInvoices>() on line.ServiceInvoiceId equals invoice.ServiceInvoiceId
        where invoice.Status == Sb.Posted && line.ClaimAmount > 0m && line.BrandManagementId != null
        select line;

    private async Task<List<FreeServiceClaimLineDto>> LineDtosAsync(List<ServiceInvoiceLines> lines)
    {
        List<long> invoiceIds = lines.Select(x => x.ServiceInvoiceId).Distinct().ToList();

        Dictionary<long, ServiceInvoices> invoices =
            (await _context.Set<ServiceInvoices>().AsNoTracking().Where(x => invoiceIds.Contains(x.ServiceInvoiceId)).ToListAsync()).ToDictionary(x => x.ServiceInvoiceId);

        List<long> cardIds = invoices.Values.Select(x => x.JobCardId).Distinct().ToList();

        Dictionary<long, JobCards> cards =
            (await _context.Set<JobCards>().AsNoTracking().Where(x => cardIds.Contains(x.JobCardId)).ToListAsync()).ToDictionary(x => x.JobCardId);

        return lines
            .Select(x =>
            {
                invoices.TryGetValue(x.ServiceInvoiceId, out ServiceInvoices? invoice);

                JobCards? card = invoice != null && cards.TryGetValue(invoice.JobCardId, out JobCards? found) ? found : null;

                return new FreeServiceClaimLineDto
                {
                    LineId = x.ServiceInvoiceLineId,
                    InvoiceNo = invoice?.InvoiceNo ?? string.Empty,
                    InvoiceDate = invoice == null ? string.Empty : HrCalendar.Day(invoice.InvoiceDate),
                    JobDate = card == null ? string.Empty : HrCalendar.Day(card.JobDate),
                    JobCardNo = card?.JobCardNo ?? string.Empty,
                    CustomerName = invoice?.CustomerName ?? string.Empty,
                    ChassisNo = card?.ChassisNo ?? string.Empty,
                    ModelName = card?.ModelName ?? string.Empty,
                    ServiceName = x.ItemName,
                    Amount = x.ClaimAmount
                };
            })
            .OrderBy(x => x.JobDate).ThenBy(x => x.InvoiceNo)
            .ToList();
    }

    //-----------------------------------------------------------
    // The number of a claim (owner 2026-12-11) :
    // FSC-Brand-MM-YYYY-001 - the brand, the month and the year of
    // the claim date, a serial of the brand in that month.
    //-----------------------------------------------------------

    private async Task<string> NextNoAsync(string brandName, DateOnly date)
    {
        // the brand : its letters and digits, capital, 12 at most
        string brand = new string((brandName ?? string.Empty).ToUpperInvariant().Where(char.IsLetterOrDigit).Take(12).ToArray());

        string prefix = $"FSC-{(brand.Length > 0 ? brand : "BRAND")}-{date:MM}-{date:yyyy}-";

        List<string> taken =
            await Claims.AsNoTracking()
                .Where(x => x.ClaimNo.StartsWith(prefix))
                .Select(x => x.ClaimNo)
                .ToListAsync();

        int highest =
            taken.Select(x => int.TryParse(x.Substring(prefix.Length), out int serial) ? serial : 0)
                .DefaultIfEmpty(0)
                .Max();

        return prefix + (highest + 1).ToString("000");
    }

    public async Task<string> NextClaimNoAsync(long brandManagementId, string? claimDate)
    {
        string? brandName =
            await _context.Set<AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement>().AsNoTracking()
                .Where(x => x.BrandManagementId == brandManagementId)
                .Select(x => x.BrandName)
                .FirstOrDefaultAsync();

        return brandName == null
            ? string.Empty
            : await NextNoAsync(brandName, HrCalendar.ParseDay(claimDate) ?? HrCalendar.Today());
    }

    public async Task<FreeServiceClaimLookupsDto> GetLookupsAsync()
    {
        var open =
            await Claimable().AsNoTracking()
                .Where(x => x.FreeServiceClaimId == null)
                .GroupBy(x => x.BrandManagementId!.Value)
                .Select(g => new { BrandManagementId = g.Key, Count = g.Count(), Amount = g.Sum(x => x.ClaimAmount) })
                .ToListAsync();

        List<long> brandIds = open.Select(x => x.BrandManagementId).ToList();

        Dictionary<long, string> names =
            (await _context.Set<AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement>().AsNoTracking()
                .Where(x => brandIds.Contains(x.BrandManagementId))
                .Select(x => new { x.BrandManagementId, x.BrandName })
                .ToListAsync())
            .ToDictionary(x => x.BrandManagementId, x => x.BrandName);

        return new FreeServiceClaimLookupsDto
        {
            Today = HrCalendar.Day(HrCalendar.Today()),
            NextClaimNo = "Pick the brand",
            Brands =
                open.Select(x => new FreeServiceBrandDto
                {
                    BrandManagementId = x.BrandManagementId,
                    BrandName = names.TryGetValue(x.BrandManagementId, out string? name) ? name : $"Brand {x.BrandManagementId}",
                    ServiceCount = x.Count,
                    Amount = x.Amount
                })
                .OrderBy(x => x.BrandName)
                .ToList()
        };
    }

    // The free services of a brand that are on no claim yet
    public async Task<List<FreeServiceClaimLineDto>> GetOpenLinesAsync(long brandManagementId) =>
        await LineDtosAsync(
            await Claimable().AsNoTracking().Where(x => x.FreeServiceClaimId == null && x.BrandManagementId == brandManagementId).ToListAsync());

    private static FreeServiceClaimDto Head(FreeServiceClaims x, int count) =>
        new()
        {
            Id = x.FreeServiceClaimId,
            PublicId = x.PublicId,
            ClaimNo = x.ClaimNo,
            ClaimDate = HrCalendar.Day(x.ClaimDate),
            BrandManagementId = x.BrandManagementId,
            BrandName = x.BrandName,
            ServiceCount = count,
            TotalAmount = x.TotalAmount,
            Status = x.Status,
            SettledDate = x.SettledDate == null ? string.Empty : HrCalendar.Day(x.SettledDate.Value),
            SettledLedgerCode = x.SettledLedgerCode,
            SettledLedgerName = x.SettledLedgerName,
            SettlementNo = x.SettlementNo,
            SettlementRef = x.SettlementRef,
            ReceivedAmount = x.ReceivedAmount,
            CutAmount = x.CutAmount,
            DueAmount = x.Status == Cancelled ? 0m : Math.Max(0m, x.TotalAmount - x.ReceivedAmount - x.CutAmount),
            Remarks = x.Remarks
        };

    public async Task<List<FreeServiceClaimDto>> GetAllAsync()
    {
        List<FreeServiceClaims> rows = await Claims.AsNoTracking().OrderByDescending(x => x.FreeServiceClaimId).ToListAsync();

        Dictionary<long, int> counts =
            (await Lines.AsNoTracking().Where(x => x.FreeServiceClaimId != null).GroupBy(x => x.FreeServiceClaimId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToListAsync())
            .ToDictionary(x => x.Key, x => x.Count);

        return rows.Select(x => Head(x, counts.TryGetValue(x.FreeServiceClaimId, out int count) ? count : 0)).ToList();
    }

    private async Task<FreeServiceClaimDto> FullAsync(FreeServiceClaims claim)
    {
        List<ServiceInvoiceLines> lines = await Lines.AsNoTracking().Where(x => x.FreeServiceClaimId == claim.FreeServiceClaimId).ToListAsync();

        FreeServiceClaimDto dto = Head(claim, lines.Count);

        dto.Lines = await LineDtosAsync(lines);

        dto.Receipts =
            (await _context.Set<FreeServiceClaimReceipts>().AsNoTracking()
                .Where(x => x.FreeServiceClaimId == claim.FreeServiceClaimId)
                .OrderBy(x => x.FreeServiceClaimReceiptId)
                .ToListAsync())
            .Select(x => new FreeServiceClaimReceiptDto
            {
                ReceiptDate = HrCalendar.Day(x.ReceiptDate),
                Mode = x.Mode,
                LedgerCode = x.LedgerCode,
                LedgerName = x.LedgerName,
                Amount = x.Amount,
                CutAmount = x.CutAmount,
                CutReason = x.CutReason,
                VoucherNo = x.VoucherNo,
                Reference = x.Reference
            })
            .ToList();

        dto.SettlementMode =
            dto.Receipts.LastOrDefault(x => x.Mode == ModeMoney || x.Mode == ModeJournal)?.Mode ?? string.Empty;

        if (claim.Status == Open || claim.Status == PartlySettled)
        {
            dto.MoneyAccounts = await MoneyAccountsAsync();
            dto.SupplierAccounts = await SupplierAccountsAsync(claim.BrandManagementId);

            (dto.CutLedgerCode, dto.CutLedgerName) = await CutLedgerAsync(claim.BrandManagementId);
        }

        return dto;
    }

    //-----------------------------------------------------------
    // The accounts a claim is settled with (owner 2026-12-11) - by
    // the kind of the account, not by its name :
    //   Money   : the cash and bank collection accounts
    //   Journal : the payable accounts of the suppliers of the brand
    //-----------------------------------------------------------

    // The account a cut goes to : Claim Cut Account of the Service
    // Policy of the brand (by the setting, not by a name)
    private async Task<(string Code, string Name)> CutLedgerAsync(long brandManagementId)
    {
        var policy =
            await _context.Set<AppCore.Domain.Entities.Settings.ServiceSettings.ServicePolicy>().AsNoTracking()
                .Where(x => x.BrandManagementId == brandManagementId && !x.IsDeleted)
                .OrderByDescending(x => x.IsActive)
                .Select(x => new { x.ClaimCutLedgerCode, x.ClaimCutLedgerName })
                .FirstOrDefaultAsync();

        return ((policy?.ClaimCutLedgerCode ?? string.Empty).Trim(), (policy?.ClaimCutLedgerName ?? string.Empty).Trim());
    }

    private const string ModeCut = "Cut";

    private const string ModeMoney = "Money";

    private const string ModeJournal = "Journal";

    private static readonly string[] MoneyTypes = { "Cash", "Bank" };

    private async Task<List<FreeServiceClaimAccountDto>> MoneyAccountsAsync() =>
        (await _ledgers.GetAllAsync(true))
            .Where(x => x.IsMoneyLedger && x.CollectionAccount && MoneyTypes.Contains(x.LedgerType, StringComparer.OrdinalIgnoreCase))
            .OrderBy(x => x.LedgerType)
            .ThenBy(x => x.LedgerName)
            .Select(x => new FreeServiceClaimAccountDto { LedgerCode = x.LedgerCode, LedgerName = x.LedgerName, LedgerType = x.LedgerType })
            .ToList();

    private async Task<List<FreeServiceClaimAccountDto>> SupplierAccountsAsync(long brandManagementId)
    {
        string brandSupplier =
            ((await _context.Set<AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement>().AsNoTracking()
                .Where(x => x.BrandManagementId == brandManagementId)
                .Select(x => x.MotorBikesSupplierCode)
                .FirstOrDefaultAsync()) ?? string.Empty).Trim();

        var suppliers =
            await _context.Set<AppCore.Domain.Entities.Settings.ClientSettings.SupplierProfiles>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.PayableLedgerCode != ""
                    && (x.BrandManagementId == brandManagementId || (brandSupplier != "" && x.SupplierCode == brandSupplier)))
                .OrderBy(x => x.SupplierName)
                .Select(x => new { x.PayableLedgerCode, x.PayableLedgerName, x.SupplierName })
                .ToListAsync();

        return suppliers
            .GroupBy(x => x.PayableLedgerCode.Trim())
            .Select(g => new FreeServiceClaimAccountDto
            {
                LedgerCode = g.Key,
                LedgerName = string.IsNullOrWhiteSpace(g.First().PayableLedgerName) ? g.First().SupplierName : g.First().PayableLedgerName,
                LedgerType = "Supplier"
            })
            .ToList();
    }

    public async Task<FreeServiceClaimDto> GetAsync(Guid publicId) =>
        await FullAsync(
            await Claims.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The claim was not found."));

    public async Task<FreeServiceClaimDto> CreateAsync(SaveFreeServiceClaimDto dto, long userId)
    {
        DateOnly date =
            HrCalendar.ParseDay(dto.ClaimDate)
            ?? throw new InvalidOperationException("Give the date of the claim.");

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException("The date of a claim cannot be in the future.");
        }

        List<long> ids = (dto.LineIds ?? new()).Distinct().ToList();

        if (ids.Count == 0)
        {
            throw new InvalidOperationException("Tick the free services that go on the claim.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        List<ServiceInvoiceLines> lines =
            await Claimable().Where(x => ids.Contains(x.ServiceInvoiceLineId) && x.FreeServiceClaimId == null && x.BrandManagementId == dto.BrandManagementId).ToListAsync();

        if (lines.Count != ids.Count)
        {
            throw new InvalidOperationException("Some of the free services are on another claim already, or are not of this brand. Open the form again.");
        }

        string brandName =
            await _context.Set<AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement>().AsNoTracking()
                .Where(x => x.BrandManagementId == dto.BrandManagementId)
                .Select(x => x.BrandName)
                .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("Pick the brand.");

        // The claim is numbered on the service center with the most of it
        List<long> invoiceIds = lines.Select(x => x.ServiceInvoiceId).Distinct().ToList();

        Dictionary<long, long> invoiceBranches =
            await _context.Set<ServiceInvoices>().AsNoTracking()
                .Where(x => invoiceIds.Contains(x.ServiceInvoiceId))
                .ToDictionaryAsync(x => x.ServiceInvoiceId, x => x.BranchId);

        long claimBranchId =
            lines.GroupBy(x => invoiceBranches[x.ServiceInvoiceId])
                .OrderByDescending(g => g.Sum(x => x.ClaimAmount))
                .First().Key;

        var claim =
            new FreeServiceClaims
            {
                ClaimNo = await NextNoAsync(brandName, date),
                ClaimDate = date,
                BrandManagementId = dto.BrandManagementId,
                BrandName = Wp.Limit(brandName, 100),
                TotalAmount = lines.Sum(x => x.ClaimAmount),
                Status = Open,
                Remarks = Ws.Clean(dto.Remarks, 500, "Remarks"),
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        Claims.Add(claim);

        await _context.SaveChangesAsync();

        foreach (ServiceInvoiceLines line in lines)
        {
            line.FreeServiceClaimId = claim.FreeServiceClaimId;
        }

        Ws.AddHistory(_context, Entity, claim.FreeServiceClaimId, "Create", "Free Service Claim Created", $"{claim.ClaimNo} : {claim.BrandName}, {lines.Count} free service(s), {claim.TotalAmount:N2}.", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await FullAsync(claim);
    }

    private async Task<FreeServiceClaims> OpenClaimAsync(Guid publicId)
    {
        FreeServiceClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The claim was not found.");

        if (claim.Status == PartlySettled)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} has receipts already : it cannot be cancelled.");
        }

        if (claim.Status != Open)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} already.");
        }

        return claim;
    }

    // The free services are free for another claim again
    public async Task<FreeServiceClaimDto> CancelAsync(Guid publicId, long userId)
    {
        FreeServiceClaims claim = await OpenClaimAsync(publicId);

        foreach (ServiceInvoiceLines line in await Lines.Where(x => x.FreeServiceClaimId == claim.FreeServiceClaimId).ToListAsync())
        {
            line.FreeServiceClaimId = null;
        }

        claim.Status = Cancelled;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(_context, Entity, claim.FreeServiceClaimId, "Status", "Free Service Claim Cancelled", $"{claim.ClaimNo} ({claim.BrandName}, {claim.TotalAmount:N2}) was cancelled.", userId);

        await _context.SaveChangesAsync();

        return await FullAsync(claim);
    }

    // The brand paid (or adjusted) the claim
    //-----------------------------------------------------------
    // Settle (owner 2026-12-11) : of the balance of the claim, the
    // brand agrees to an amount (Settled); the rest is cut, with a
    // reason, to the Claim Cut Account of the Service Policy. What
    // comes now (Received) is posted; what is settled but not yet
    // received stays due, and the claim is Partly Settled until
    // nothing is due.
    //   Group 1 : Dr cash / bank or the supplier of the brand
    //             Cr the claim receivable            (received)
    //   Group 2 : Dr Claim Cut Account
    //             Cr the claim receivable            (cut)
    //-----------------------------------------------------------

    public async Task<FreeServiceClaimDto> SettleAsync(Guid publicId, SettleFreeServiceClaimDto dto, long userId)
    {
        DateOnly date =
            HrCalendar.ParseDay(dto.SettledDate)
            ?? throw new InvalidOperationException("Give the date the brand settled the claim.");

        if (date > HrCalendar.Today())
        {
            throw new InvalidOperationException("The settlement date cannot be in the future.");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        FreeServiceClaims claim =
            await Claims.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The claim was not found.");

        if (claim.Status != Open && claim.Status != PartlySettled)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} is {claim.Status} already.");
        }

        if (date < claim.ClaimDate)
        {
            throw new InvalidOperationException($"The settlement cannot be dated before the claim ({HrCalendar.Day(claim.ClaimDate)}).");
        }

        var lines =
            await (from line in Lines.AsNoTracking()
                   join invoice in _context.Set<ServiceInvoices>().AsNoTracking() on line.ServiceInvoiceId equals invoice.ServiceInvoiceId
                   where line.FreeServiceClaimId == claim.FreeServiceClaimId
                   select new { line.ClaimLedgerCode, line.ClaimAmount, invoice.BranchId })
                .ToListAsync();

        decimal total = lines.Sum(x => x.ClaimAmount);

        if (total <= 0m)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} has no free services.");
        }

        decimal balance = Ws.Round(total - claim.ReceivedAmount - claim.CutAmount);

        if (balance <= 0m)
        {
            throw new InvalidOperationException($"{claim.ClaimNo} has nothing due.");
        }

        decimal settled = Ws.Round(dto.SettledAmount ?? balance);

        if (settled < 0m || settled > balance)
        {
            throw new InvalidOperationException($"The settled amount must be between 0 and the balance of the claim ({balance:N2}).");
        }

        decimal cut = Ws.Round(balance - settled);

        decimal received = Ws.Round(dto.ReceivedAmount ?? settled);

        if (received < 0m || received > settled)
        {
            throw new InvalidOperationException($"The received amount must be between 0 and the settled amount ({settled:N2}).");
        }

        if (received <= 0m && cut <= 0m)
        {
            throw new InvalidOperationException("Give the amount received, or the amount the brand cut.");
        }

        // the money, or the supplier account : only an account of the kind
        string mode = ModeCut;

        string ledger = string.Empty;

        string ledgerName = string.Empty;

        if (received > 0m)
        {
            mode = (dto.Mode ?? string.Empty).Trim();

            if (mode != ModeMoney && mode != ModeJournal)
            {
                throw new InvalidOperationException("Say how the claim is settled : by cash / bank, or by journal with the supplier account of the brand.");
            }

            ledger = (dto.LedgerCode ?? string.Empty).Trim();

            if (ledger.Length == 0)
            {
                throw new InvalidOperationException(
                    mode == ModeMoney
                        ? "Pick the cash or bank account the money of the brand came into."
                        : "Pick the supplier account of the brand the claim is adjusted with.");
            }

            FreeServiceClaimAccountDto account =
                (mode == ModeMoney ? await MoneyAccountsAsync() : await SupplierAccountsAsync(claim.BrandManagementId))
                    .FirstOrDefault(x => x.LedgerCode == ledger)
                ?? throw new InvalidOperationException(
                    mode == ModeMoney
                        ? "The account is not a cash or bank collection account : pick again."
                        : $"The account is not a supplier account of {claim.BrandName} : pick again.");

            ledgerName = account.LedgerName;
        }

        // the cut : a reason, and the account of the Service Policy
        string cutReason = string.Empty;

        string cutLedger = string.Empty;

        string cutLedgerName = string.Empty;

        if (cut > 0m)
        {
            cutReason = Ws.Clean(dto.CutReason, 300, "Cut Reason");

            if (cutReason.Length == 0)
            {
                throw new InvalidOperationException($"The brand cut {cut:N2} : write the reason of the cut.");
            }

            (cutLedger, cutLedgerName) = await CutLedgerAsync(claim.BrandManagementId);

            if (cutLedger.Length == 0)
            {
                throw new InvalidOperationException($"The Service Policy of {claim.BrandName} has no Claim Cut Account : pick it there first (Settings > Service Settings > Service Policy).");
            }
        }

        // The branch with the most of the claim carries the voucher
        long branchId = lines.GroupBy(x => x.BranchId).OrderByDescending(g => g.Sum(x => x.ClaimAmount)).First().Key;

        await _numberService.ResolvePeriodAsync(branchId, date);

        // Money : a Receipt Voucher carries it (its number is the
        // receipt's number). The claim's own voucher is made only for
        // a journal with the supplier account, and for a cut.
        bool byReceipt = received > 0m && mode == ModeMoney;

        string voucherNo =
            !byReceipt || cut > 0m
                ? (await _numberService.NextAsync(VoucherTypes.FreeServiceClaim, branchId, date)).VoucherNo
                : string.Empty;

        var receipt =
            new FreeServiceClaimReceipts
            {
                FreeServiceClaimId = claim.FreeServiceClaimId,
                ReceiptDate = date,
                Mode = mode,
                LedgerCode = Wp.Limit(ledger, 40),
                LedgerName = Wp.Limit(ledgerName, 250),
                Amount = received,
                CutAmount = cut,
                CutReason = cutReason,
                CutLedgerCode = Wp.Limit(cutLedger, 40),
                CutLedgerName = Wp.Limit(cutLedgerName, 250),
                VoucherNo = voucherNo,
                Reference = Ws.Clean(dto.Reference, 100, "Reference"),
                BranchId = branchId,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        _context.Set<FreeServiceClaimReceipts>().Add(receipt);

        await _context.SaveChangesAsync();

        // the claim receivable of each ledger, by its share of the claim
        var ledgerShares =
            lines.GroupBy(x => x.ClaimLedgerCode.Trim())
                .Select(g => new { Code = g.Key, Amount = g.Sum(x => x.ClaimAmount) })
                .Where(x => x.Amount > 0m)
                .ToList();

        List<(string Code, decimal Amount)> Share(decimal amount)
        {
            var result = new List<(string Code, decimal Amount)>();

            decimal left = amount;

            for (int i = 0; i < ledgerShares.Count; i++)
            {
                decimal part = i == ledgerShares.Count - 1 ? left : Ws.Round(amount * ledgerShares[i].Amount / total);

                left -= part;

                if (part > 0m)
                {
                    result.Add((ledgerShares[i].Code, part));
                }
            }

            return result;
        }

        var postingLines = new List<VoucherPostingLine>();

        string narration = string.Empty;

        if (received > 0m)
        {
            narration =
                Wp.Limit(
                    mode == ModeJournal
                        ? $"Free service claim {claim.ClaimNo} adjusted with the supplier account of {claim.BrandName}"
                        : $"Free service claim {claim.ClaimNo} received from {claim.BrandName}",
                    300);

            if (!byReceipt)
            {
                postingLines.Add(new VoucherPostingLine { GroupNo = 1, LedgerCode = ledger, Debit = received, Narration = narration });

                postingLines.AddRange(Share(received).Select(x => new VoucherPostingLine { GroupNo = 1, LedgerCode = x.Code, Credit = x.Amount, Narration = narration }));
            }
        }

        // Money : Dr the cash / bank account, Cr the claim receivable
        // of each ledger, as a posted Receipt Voucher
        string receiptNo = string.Empty;

        if (byReceipt)
        {
            string moneyMode =
                (await MoneyAccountsAsync()).First(x => x.LedgerCode == ledger).LedgerType;

            string against = Wp.Limit($"Free service claim {claim.ClaimNo} : {claim.BrandName}", 250);

            ReceiptVoucherSavedDto saved =
                await _receipts.CreatePostedAsync(
                    new CreateReceiptVoucherDto
                    {
                        VoucherDate = HrCalendar.Day(date),
                        BranchId = branchId,
                        Narration = narration,
                        // the claim ledger is an auto ledger of this module
                        AllowAutoLedgers = true,
                        Debits =
                            new List<ReceiptVoucherDebitDto>
                            {
                                new ReceiptVoucherDebitDto
                                {
                                    Mode = moneyMode,
                                    LedgerCode = ledger,
                                    Amount = received,
                                    TransactionRef = Wp.Limit(receipt.Reference, 100),
                                    ShortNotes = against
                                }
                            },
                        Credits =
                            Share(received)
                                .Select(x => new ReceiptVoucherCreditDto
                                {
                                    LedgerType = "General Ledger",
                                    LedgerCode = x.Code,
                                    Amount = x.Amount,
                                    ShortNotes = against
                                })
                                .ToList()
                    },
                    claim.ClaimNo,
                    userId);

            receiptNo = saved.VoucherNo;

            receipt.VoucherNo = Wp.Limit(receiptNo, 30);
        }

        if (cut > 0m)
        {
            string cutNarration = Wp.Limit($"Free service claim {claim.ClaimNo} cut by {claim.BrandName} : {cutReason}", 300);

            int group = postingLines.Count > 0 ? 2 : 1;

            postingLines.Add(new VoucherPostingLine { GroupNo = group, LedgerCode = cutLedger, Debit = cut, Narration = cutNarration });

            postingLines.AddRange(Share(cut).Select(x => new VoucherPostingLine { GroupNo = group, LedgerCode = x.Code, Credit = x.Amount, Narration = cutNarration }));

            // with a receipt, the claim's own voucher holds only the cut
            if (narration.Length == 0 || byReceipt)
            {
                narration = cutNarration;
            }
        }

        if (postingLines.Count > 0)
        await _postingService.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = VoucherTypes.FreeServiceClaim,
                VoucherId = receipt.FreeServiceClaimReceiptId,
                VoucherNo = voucherNo,
                VoucherDate = date,
                BranchId = branchId,
                ReferenceNo = claim.ClaimNo,
                Narration = narration,
                Lines = postingLines
            },
            userId);

        claim.TotalAmount = total;
        claim.ReceivedAmount = Ws.Round(claim.ReceivedAmount + received);
        claim.CutAmount = Ws.Round(claim.CutAmount + cut);

        decimal due = Ws.Round(total - claim.ReceivedAmount - claim.CutAmount);

        claim.Status = due <= 0m ? Settled : PartlySettled;
        claim.SettledDate = date;

        if (received > 0m)
        {
            claim.SettledLedgerCode = Wp.Limit(ledger, 40);
            claim.SettledLedgerName = Wp.Limit(ledgerName, 250);
        }

        claim.SettlementNo = byReceipt ? receiptNo : voucherNo;
        claim.SettlementRef = receipt.Reference;
        claim.ModifiedBy = userId;
        claim.ModifiedDate = DateTime.UtcNow;

        Ws.AddHistory(
            _context,
            Entity,
            claim.FreeServiceClaimId,
            "Status",
            due <= 0m ? "Free Service Claim Settled" : "Free Service Claim Partly Settled",
            $"{claim.ClaimNo} ({claim.BrandName}) : "
            + (received > 0m ? $"{received:N2} {(mode == ModeJournal ? "adjusted with" : "received in")} {ledgerName} {ledger}" : "nothing received")
            + (cut > 0m ? $", {cut:N2} cut ({cutReason})" : string.Empty)
            + $", due {due:N2}, "
            + (byReceipt
                ? $"receipt {receiptNo}" + (voucherNo.Length > 0 ? $", cut voucher {voucherNo}." : ".")
                : $"voucher {voucherNo}."),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await FullAsync(claim);
    }
}
