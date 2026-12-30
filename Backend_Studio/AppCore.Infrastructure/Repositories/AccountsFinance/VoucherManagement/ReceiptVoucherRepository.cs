//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.Settings.AccountSettings;
using AppCore.Application.Settings.AccountSettings.AutoAccounts.DTOs;

using AppCore.Domain.Common;
using AppCore.Domain.Entities.AccountsFinance.AccountsReconciliation;
using AppCore.Domain.Entities.AccountsFinance.VoucherManagement;
using AppCore.Domain.Platform.Accounting;

using AppCore.Infrastructure.CodeMaster;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Persistence.Paging;
using AppCore.Application.Common.Paging;

using PostingLedgerCodes =
    AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes;

using CustomerProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using SupplierProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.SupplierProfiles;

using SystemConfigurationsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Configurations.AccountsFinance.VoucherManagement;


//===============================================================
// Receipt Voucher Repository
//
// One receipt mode per voucher (every debit row uses it).
// One group per voucher :
//   Debits  (Receipt Mode)    : Cash / Bank / Check / MFS / POS / EMI
//   Credits (Account Details) : Customer / Supplier / General Ledger
//   n Debits : 1 Credit   or   1 Debit : n Credits
//
// Draft    : Create / Update / Delete / Restore. The number is
//            taken on the first save (RV-<branch>-<FY>-<MM>-n).
// Approve  : Draft → Approved (locked)
// Return   : Approved → Draft
// Post     : Approved → Posted
//              Dr money account   (amount + charge the customer
//                                  bears)
//              Cr recovery income (charges the customer bears)
//              Cr the credit rows (up to the non-check total)
//            Check rows post nothing : CheckStatus = Pending for
//            Check Reconciliation (RRV later).
// Cancel   : Posted → Cancelled, reversing entries. Blocked
//            while a check is worked on in Check Reconciliation
//            or an MFS / card receipt is Settled / Rejected in MFS /
//            POS Reconciliation.
//
// Receipts of other documents (Sales Invoices : the Payment Desk
// rows) : ValidateAsync checks the rows with the same rules;
// CreatePostedAsync saves, approves and posts in one go. Both run
// inside the caller's transaction when there is one (so the
// document and its receipt commit together), as Cancel does.
//===============================================================

public class ReceiptVoucherRepository : IReceiptVoucherRepository
{
    //===========================================================
    // Constants
    //===========================================================

    private const string ModuleName =
        "Accounts Finance";

    private const string EntityName =
        "ReceiptVoucher";

    private const string DateFormat =
        "yyyy-MM-dd";

    // Settings › System Configuration switches (read by code)
    //   0001 Multi Mode Receipt Voucher : several receipt modes
    //   0003 Post Receipt Voucher On Approval : Approve also posts
    private const string MultiModeSwitch =
        "CFG-MOD-004-0001";

    private const string PostOnApprovalSwitch =
        "CFG-MOD-004-0003";

    //   0033 Receipt Voucher : Max Lines (Value = most debit +
    //        credit rows; OFF = no limit)
    private const string MaxLinesSwitch =
        "CFG-MOD-004-0033";

    // Voucher date window (Value = most days back / ahead)
    private const string BackDatedSwitch =
        "CFG-MOD-004-0037";

    private const string PostDatedSwitch =
        "CFG-MOD-004-0038";

    private const string CheckMode =
        "Check";

    // Charge recovery income (charge borne by the customer),
    // ledger codes from Posting Setup
    private string MfsRecoveryLedger =>
        PostingLedgerCodes.Get(_context, PostingPurposes.MfsRecovery);

    private string PosRecoveryLedger =>
        PostingLedgerCodes.Get(_context, PostingPurposes.PosRecovery);

    private string EmiRecoveryLedger =>
        PostingLedgerCodes.Get(_context, PostingPurposes.EmiRecovery);

    // EMI Charges (expense) : the bank's deduction of an EMI sale,
    // posted at the sale (2026-11-22)
    private string EmiChargesLedger =>
        PostingLedgerCodes.Get(_context, PostingPurposes.EmiCharges);

    // MFS / POS charge accrual (owner 2026-11-29, matching rule) :
    // on the receipt day the expected charge is booked as an
    // expense against a payable; the settlement clears it with the
    // real fee. '' payable ledger in Posting Setup = no accrual
    // (the settlement books the fee as before).
    private string ChargeExpenseLedgerOf(string mode) =>
        mode == "MFS"
            ? PostingLedgerCodes.Get(_context, PostingPurposes.MfsCharges)
            : PostingLedgerCodes.Get(_context, PostingPurposes.PosCharges);

    private string ChargePayableLedgerOf(string mode) =>
        mode == "MFS"
            ? PostingLedgerCodes.TryGet(_context, PostingPurposes.MfsChargesPayable)
            : PostingLedgerCodes.TryGet(_context, PostingPurposes.PosChargesPayable);

    // Credit side ledger types
    private static readonly string[] CreditLedgerTypes =
    {
        "Customer",
        "Supplier",
        "General Ledger"
    };

    // Receipt mode → ledger type of its account
    private static readonly Dictionary<string, string> ModeLedgerTypes =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["Cash"] = "Cash",
            ["Bank"] = "Bank",
            ["Check"] = "Bank",
            ["MFS"] = "MFS",
            ["POS"] = "POS",
            ["EMI"] = "EMI"
        };


    //===========================================================
    // Private Fields
    //===========================================================

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numberService;

    private readonly IVoucherLedgerRepository _ledgerRepository;

    private readonly IVoucherPostingService _postingService;

    // Auto-created inventory / financial ledgers (posted only by
    // their own modules)
    private readonly IAutoAccountsRepository _autoAccounts;


    //===========================================================
    // Constructor
    //===========================================================

    public ReceiptVoucherRepository(
        AppDbContext context,
        IVoucherNumberService numberService,
        IVoucherLedgerRepository ledgerRepository,
        IVoucherPostingService postingService,
        IAutoAccountsRepository autoAccounts)
    {
        _context = context;

        _autoAccounts = autoAccounts;

        _numberService = numberService;

        _ledgerRepository = ledgerRepository;

        _postingService = postingService;
    }


    //===========================================================
    // Normalized Input
    //===========================================================

    private sealed class RvInput
    {
        public DateOnly VoucherDate { get; set; }

        public VoucherPeriodDto Period { get; set; } = new();

        public string LedgerType { get; set; } = string.Empty;

        public string PartyName { get; set; } = string.Empty;

        public string Narration { get; set; } = string.Empty;

        public decimal TotalAmount { get; set; }

        public decimal CustomerCharges { get; set; }

        // Credits
        public List<ReceiptVoucherLines> Lines { get; set; } = new();

        // Debits
        public List<ReceiptVoucherPayments> Payments { get; set; } = new();
    }


    //===========================================================
    // Get All (list : header + receipt modes)
    //===========================================================

    public async Task<List<ReceiptVoucherDto>>
        GetAllAsync()
    {
        List<ReceiptVoucher> rows =
            await _context
                .Set<ReceiptVoucher>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.VoucherDate)
                .ThenByDescending(x => x.VoucherNo)
                .ToListAsync();

        List<long> ids =
            rows.Select(x => x.ReceiptVoucherId).ToList();

        var modes =
            await _context
                .Set<ReceiptVoucherPayments>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.ReceiptVoucherId))
                .Select(x => new { x.ReceiptVoucherId, x.Mode, x.LineNo })
                .ToListAsync();

        Dictionary<long, string> modeText =
            modes
                .GroupBy(x => x.ReceiptVoucherId)
                .ToDictionary
                (
                    g => g.Key,
                    g => string.Join(
                        ", ",
                        g.OrderBy(x => x.LineNo)
                         .Select(x => x.Mode)
                         .Distinct())
                );

        return rows
            .Select
            (
                x =>
                {
                    ReceiptVoucherDto dto =
                        ToDto(x);

                    dto.ReceiptModes =
                        modeText.TryGetValue(x.ReceiptVoucherId, out string? text)
                            ? text
                            : string.Empty;

                    return dto;
                }
            )
            .ToList();
    }


    //===========================================================
    // Get Paged (the list page)
    //
    // Type filter and search on the header (and its modes), the
    // status counts for the summary line, then the tab, the total
    // and one page (newest first unless a column is sorted).
    //===========================================================

    private static SortMap<ReceiptVoucher> ListSorts()
    {
        return new SortMap<ReceiptVoucher>("VoucherDateText", defaultDescending: true)
            .Add("VoucherNo", x => x.VoucherNo)
            .Add("VoucherDateText", x => x.VoucherDate)
            .Add("BranchName", x => x.BranchName)
            .Add("PartyText", x => x.PartyName)
            .Add("TotalAmountText", x => x.TotalAmount)
            .Add("Status", x => x.Status)
            .Tie(x => x.VoucherNo, followDirection: true);
    }

    // "25-10-2026" or "2026-10-25" -> that date (else null)
    private static DateOnly? SearchDate
    (
        string text
    )
    {
        string[] formats =
            { "dd-MM-yyyy", "d-M-yyyy", "dd/MM/yyyy", "d/M/yyyy", "yyyy-MM-dd" };

        return DateOnly.TryParseExact(
                text,
                formats,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateOnly date)
            ? date
            : null;
    }

    public async Task<PagedResult<ReceiptVoucherDto>>
        GetPagedAsync
        (
            VoucherPageRequest request
        )
    {
        IQueryable<ReceiptVoucher> query =
            _context
                .Set<ReceiptVoucher>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted);

        //-------------------------------------------------------
        // Type filter
        //-------------------------------------------------------

        string ledgerType =
            (request.LedgerType ?? string.Empty).Trim();

        if
        (
            ledgerType.Length > 0
        )
        {
            query =
                query.Where(x => x.LedgerType == ledgerType);
        }

        //-------------------------------------------------------
        // Voucher date range (Draft and Approved vouchers are
        // still open : they show whatever their date)
        //-------------------------------------------------------

        if
        (
            DateOnly.TryParseExact(
                (request.From ?? string.Empty).Trim(),
                "yyyy-MM-dd",
                System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None,
                out DateOnly fromDay)
        )
        {
            query =
                query.Where(x => x.Status == "Draft" || x.Status == "Approved" || x.VoucherDate >= fromDay);
        }

        if
        (
            DateOnly.TryParseExact(
                (request.To ?? string.Empty).Trim(),
                "yyyy-MM-dd",
                System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None,
                out DateOnly toDay)
        )
        {
            query =
                query.Where(x => x.Status == "Draft" || x.Status == "Approved" || x.VoucherDate <= toDay);
        }

        //-------------------------------------------------------
        // Search (case-insensitive "contains"; a typed date finds
        // that voucher date)
        //-------------------------------------------------------

        string search =
            request.SafeSearch;

        if
        (
            search.Length > 0
        )
        {
            string like =
                PagingQuery.LikePattern(search);

            DateOnly? date =
                SearchDate(search);

            query =
                query.Where
                (
                    x =>
                        (date != null && x.VoucherDate == date) ||
                        EF.Functions.ILike(x.VoucherNo, like) ||
                        EF.Functions.ILike(x.BranchName, like) ||
                        EF.Functions.ILike(x.LedgerType, like) ||
                        EF.Functions.ILike(x.PartyName, like) ||
                        EF.Functions.ILike(x.Narration, like) ||
                        EF.Functions.ILike(x.Status, like) ||
                        _context
                            .Set<ReceiptVoucherPayments>()
                            .Any
                            (
                                m =>
                                    m.ReceiptVoucherId == x.ReceiptVoucherId &&
                                    EF.Functions.ILike(m.Mode, like)
                            )
                );
        }

        //-------------------------------------------------------
        // Summary counts : Total / Draft / Approved / Posted /
        // Cancelled (type filter and search applied; not the tab)
        //-------------------------------------------------------

        var byStatus =
            await query
                .GroupBy(x => x.Status)
                .Select(g => new { Status = g.Key, Count = g.Count() })
                .ToListAsync();

        Dictionary<string, int> summaryCounts =
            new()
            {
                ["Total"] = byStatus.Sum(x => x.Count)
            };

        foreach (string status in new[] { "Draft", "Approved", "Posted", "Cancelled" })
        {
            summaryCounts[status] =
                byStatus.Where(x => x.Status == status).Sum(x => x.Count);
        }

        //-------------------------------------------------------
        // Status (the tab)
        //-------------------------------------------------------

        string tab =
            (request.Status ?? string.Empty).Trim();

        if
        (
            tab.Length > 0 &&
            !string.Equals(tab, "all", StringComparison.OrdinalIgnoreCase)
        )
        {
            query =
                query.Where(x => x.Status == tab);
        }

        //-------------------------------------------------------
        // Total, then the page
        //-------------------------------------------------------

        int total =
            await query.CountAsync();

        PagingQuery.FitPage(
            request,
            total);

        List<ReceiptVoucher> rows =
            await ListSorts()
                .Apply(query, request)
                .Page(request)
                .ToListAsync();

        List<long> ids =
            rows.Select(x => x.ReceiptVoucherId).ToList();

        var modes =
            await _context
                .Set<ReceiptVoucherPayments>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.ReceiptVoucherId))
                .Select(x => new { x.ReceiptVoucherId, x.Mode, x.LineNo })
                .ToListAsync();

        Dictionary<long, string> modeText =
            modes
                .GroupBy(x => x.ReceiptVoucherId)
                .ToDictionary
                (
                    g => g.Key,
                    g => string.Join(
                        ", ",
                        g.OrderBy(x => x.LineNo)
                         .Select(x => x.Mode)
                         .Distinct())
                );

        Dictionary<long, string> sources =
            await SourceTextsAsync(ids);

        List<ReceiptVoucherDto> items =
            rows
                .Select
                (
                    x =>
                    {
                        ReceiptVoucherDto dto =
                            ToDto(x);

                        dto.ReceiptModes =
                            modeText.TryGetValue(x.ReceiptVoucherId, out string? text)
                                ? text
                                : string.Empty;

                        dto.SourceText =
                            sources.TryGetValue(x.ReceiptVoucherId, out string? source)
                                ? source
                                : string.Empty;

                        return dto;
                    }
                )
                .ToList();

        return new PagedResult<ReceiptVoucherDto>
        {
            Items = items,
            TotalCount = total,
            Page = request.SafePage,
            PageSize = request.SafePageSize,
            Counts = summaryCounts
        };
    }


    //===========================================================
    // List : the record of another page that made each receipt
    // (owner 2026-12-30), "Sales Invoice - AC : SIAC-...".
    // Read only; a receipt no page points to has no entry (it was
    // entered on the Receipt Voucher page itself).
    //===========================================================

    private async Task<Dictionary<long, string>> SourceTextsAsync
    (
        List<long> ids
    )
    {
        Dictionary<long, string> result = new();

        if (ids.Count == 0)
        {
            return result;
        }

        void Take(IEnumerable<(long? Id, string Text)> rows)
        {
            foreach ((long? id, string text) in rows)
            {
                if (id.HasValue && !result.ContainsKey(id.Value))
                {
                    result[id.Value] = text;
                }
            }
        }

        Take((await _context.Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value) && !x.IsDeleted)
                .Select(x => new { x.ReceiptVoucherId, No = x.InvoiceNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Sales Invoice - MB : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.SalesOperations.SparePartsLubricantSales.SalesInvoicesSp>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value) && !x.IsDeleted)
                .Select(x => new { x.ReceiptVoucherId, No = x.InvoiceNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Sales Invoice - SP : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.SalesOperations.AccessoriesSales.SalesInvoicesAc>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value) && !x.IsDeleted)
                .Select(x => new { x.ReceiptVoucherId, No = x.InvoiceNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Sales Invoice - AC : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.ResaleExchangeShop.UsedBikeSales>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value) && !x.IsDeleted)
                .Select(x => new { x.ReceiptVoucherId, No = x.SaleNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Sale - Used Bikes : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.ServiceOperations.ServiceInvoices>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value))
                .Select(x => new { x.ReceiptVoucherId, No = x.InvoiceNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Service Invoice : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.ServiceOperations.CafeSales>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value))
                .Select(x => new { x.ReceiptVoucherId, No = x.SaleNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Cafe Sale : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.ServiceOperations.ServiceEstimates>().AsNoTracking()
                .Where(x => x.ChargeReceiptVoucherId != null && ids.Contains(x.ChargeReceiptVoucherId.Value))
                .Select(x => new { ReceiptVoucherId = x.ChargeReceiptVoucherId, No = x.EstimateNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Service Estimate : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.SalesOperations.BookingManagement.BookingCollections>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value))
                .Join(
                    _context.Set<AppCore.Domain.Entities.SalesOperations.BookingManagement.Bookings>().AsNoTracking(),
                    c => c.BookingId,
                    b => b.BookingId,
                    (c, b) => new { c.ReceiptVoucherId, b.ProductType, No = b.BookingNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Bookings - {x.ProductType} : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipFeesCollection>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value))
                .Select(x => new { x.ReceiptVoucherId, No = x.FeeNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Membership Fee : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.RegistrationManagement.CustomerFile.CustomerFileFees>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value))
                .Select(x => new { x.ReceiptVoucherId, No = x.FeeNo })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Registration Fee : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration.OwnershipTransfers>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value))
                .Select(x => new { x.ReceiptVoucherId, No = x.Code })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Ownership Transfer : {x.No}")));

        Take((await _context.Set<AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration.TaxTokenRenewals>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId != null && ids.Contains(x.ReceiptVoucherId.Value))
                .Select(x => new { x.ReceiptVoucherId, No = x.Code })
                .ToListAsync())
            .Select(x => (x.ReceiptVoucherId, $"Tax Token Renewal : {x.No}")));

        //-------------------------------------------------------
        // The rest : receipts another page posted without keeping
        // their id. In-House EMI and EMI claim collections carry
        // the receipt's own number; every other one (a due collected
        // later by Receive Payment, ...) is known by the reference
        // number on its ledger entries, which a receipt entered on
        // this page never has.
        //-------------------------------------------------------
        List<long> left = ids.Where(x => !result.ContainsKey(x)).ToList();

        if (left.Count == 0)
        {
            return result;
        }

        var leftRows =
            await _context.Set<ReceiptVoucher>().AsNoTracking()
                .Where(x => left.Contains(x.ReceiptVoucherId))
                .Select(x => new { x.ReceiptVoucherId, x.VoucherNo, x.Narration })
                .ToListAsync();

        List<string> leftNos = leftRows.Select(x => x.VoucherNo).ToList();

        var emi =
            await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiCollections>().AsNoTracking()
                .Where(x => leftNos.Contains(x.CollectionNo))
                .Select(x => new { x.CollectionNo, x.AgreementNo })
                .ToListAsync();

        List<string> claimNos =
            await _context.Set<AppCore.Domain.Entities.EmiManagement.EmiClaims.EmiClaimCollections>().AsNoTracking()
                .Where(x => leftNos.Contains(x.CollectionNo))
                .Select(x => x.CollectionNo)
                .ToListAsync();

        var claims =
            await _context.Set<AppCore.Domain.Entities.ServiceOperations.FreeServiceClaimReceipts>().AsNoTracking()
                .Where(x => leftNos.Contains(x.VoucherNo))
                .Join(
                    _context.Set<AppCore.Domain.Entities.ServiceOperations.FreeServiceClaims>().AsNoTracking(),
                    r => r.FreeServiceClaimId,
                    c => c.FreeServiceClaimId,
                    (r, c) => new { r.VoucherNo, c.ClaimNo })
                .ToListAsync();

        var references =
            await _context.Set<AppCore.Domain.Platform.Accounting.VoucherEntries>().AsNoTracking()
                .Where(x => x.VoucherType == AppCore.Domain.Platform.Accounting.VoucherTypes.Receipt
                            && left.Contains(x.VoucherId)
                            && !x.IsReversal
                            && x.ReferenceNo != "")
                .Select(x => new { x.VoucherId, x.ReferenceNo })
                .Distinct()
                .ToListAsync();

        foreach (var row in leftRows)
        {
            string? agreement = emi.FirstOrDefault(x => x.CollectionNo == row.VoucherNo)?.AgreementNo;

            if (agreement != null)
            {
                result[row.ReceiptVoucherId] = $"EMI Collection : {agreement}";

                continue;
            }

            if (claimNos.Contains(row.VoucherNo))
            {
                result[row.ReceiptVoucherId] = "EMI Claim Collection";

                continue;
            }

            string? claim = claims.FirstOrDefault(x => x.VoucherNo == row.VoucherNo)?.ClaimNo;

            if (claim != null)
            {
                result[row.ReceiptVoucherId] = $"Free Service Claim : {claim}";

                continue;
            }

            string? reference =
                references
                    .Where(x => x.VoucherId == row.ReceiptVoucherId && x.ReferenceNo != row.VoucherNo)
                    .Select(x => x.ReferenceNo)
                    .FirstOrDefault();

            if (!string.IsNullOrWhiteSpace(reference))
            {
                result[row.ReceiptVoucherId] =
                    (row.Narration ?? string.Empty).StartsWith("Due collection", StringComparison.OrdinalIgnoreCase)
                        ? $"Due Collection : {reference}"
                        : $"Reference : {reference}";
            }
        }

        return result;
    }


    //===========================================================
    // Get Defaults (Add form) : next voucher number
    //
    // Sequence = the higher of
    //   • VoucherSequences.LastNumber (numbers already taken)
    //   • the highest RV number saved for the same branch / FY /
    //     month (deleted drafts included)
    // + 1, formatted by CodeGenerator.GenerateVoucherNo.
    // Nothing is reserved.
    //===========================================================

    public async Task<ReceiptVoucherDefaultsDto>
        GetDefaultsAsync
        (
            long branchId,
            DateOnly voucherDate
        )
    {
        VoucherPeriodDto period;

        try
        {
            period =
                await _numberService.ResolvePeriodAsync(
                    branchId,
                    voucherDate);
        }
        catch (InvalidOperationException ex)
        {
            return new ReceiptVoucherDefaultsDto
            {
                BranchId = branchId,
                Message = ex.Message
            };
        }

        string prefix =
            CodeGenerator.GenerateVoucherNoPrefix(
                VoucherTypes.Receipt,
                period.BranchDigits,
                period.FinancialYearCode,
                period.PeriodMonth);

        int taken =
            await _context
                .Set<VoucherSequences>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.Prefix == VoucherTypes.Receipt
                        &&
                        x.BranchDigits == period.BranchDigits
                        &&
                        x.FinancialYearCode == period.FinancialYearCode
                        &&
                        x.PeriodMonth == period.PeriodMonth
                )
                .Select(x => x.LastNumber)
                .FirstOrDefaultAsync();

        List<string> saved =
            await _context
                .Set<ReceiptVoucher>()
                .AsNoTracking()
                .Where(x => x.VoucherNo.StartsWith(prefix))
                .Select(x => x.VoucherNo)
                .ToListAsync();

        int highest =
            saved
                .Select(x => CodeGenerator.ParseVoucherSequence(x))
                .DefaultIfEmpty(0)
                .Max();

        int next =
            Math.Max(taken, highest) + 1;

        if (next > 99999)
        {
            return new ReceiptVoucherDefaultsDto
            {
                BranchId = period.BranchId,
                BranchName = period.BranchName,
                FinancialYearId = period.FinancialYearId,
                FinancialYearName = period.FinancialYearName,
                FinancialYearCode = period.FinancialYearCode,
                PeriodMonth = period.PeriodMonth,
                Message = $"RV numbers for {period.FinancialYearCode}-{period.PeriodMonth:D2} are exhausted (99999)."
            };
        }

        return new ReceiptVoucherDefaultsDto
        {
            VoucherNo =
                CodeGenerator.GenerateVoucherNo(
                    VoucherTypes.Receipt,
                    period.BranchDigits,
                    period.FinancialYearCode,
                    period.PeriodMonth,
                    next),
            BranchId = period.BranchId,
            BranchName = period.BranchName,
            FinancialYearId = period.FinancialYearId,
            FinancialYearName = period.FinancialYearName,
            FinancialYearCode = period.FinancialYearCode,
            PeriodMonth = period.PeriodMonth
        };
    }


    //===========================================================
    // Get By Id (header + debits + credits)
    //===========================================================

    public async Task<ReceiptVoucherDto?>
        GetByIdAsync
        (
            long id
        )
    {
        ReceiptVoucher? row =
            await _context
                .Set<ReceiptVoucher>()
                .AsNoTracking()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.ReceiptVoucherId == id
                        &&
                        !x.IsDeleted
                );

        if (row == null)
        {
            return null;
        }

        ReceiptVoucherDto dto =
            ToDto(row);

        dto.Credits =
            await _context
                .Set<ReceiptVoucherLines>()
                .AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id)
                .OrderBy(x => x.LineNo)
                .Select
                (
                    x =>
                        new ReceiptVoucherCreditDto
                        {
                            LedgerType = x.LedgerType,
                            SubGroupCode = x.SubGroupCode,
                            SubGroupName = x.SubGroupName,
                            LedgerCode = x.LedgerCode,
                            LedgerName = x.LedgerName,
                            PartyCode = x.PartyCode,
                            Amount = x.Amount,
                            ShortNotes = x.ShortNotes,
                            ForBranchId = x.ForBranchId,
                            ForBranchName = x.ForBranchName
                        }
                )
                .ToListAsync();

        List<ReceiptVoucherPayments> payments =
            await _context
                .Set<ReceiptVoucherPayments>()
                .AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        dto.Debits =
            payments
                .Select
                (
                    x =>
                        new ReceiptVoucherDebitDto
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
                            EmiSchemeCode = x.EmiSchemeCode,
                            EmiClaimChargeAmount = x.EmiClaimChargeAmount,
                            EmiClaimInterestAmount = x.EmiClaimInterestAmount,
                            EmiClaimLedgerCode = x.EmiClaimLedgerCode,
                            EmiDeductionAmount = x.EmiDeductionAmount,
                            EmiSchemeTenureMonths = x.EmiSchemeTenureMonths,
                            EmiSchemeInterestAmount = x.EmiSchemeInterestAmount,
                            CheckNo = x.CheckNo,
                            CheckDate = x.CheckDate?.ToString(DateFormat, CultureInfo.InvariantCulture) ?? string.Empty,
                            CheckBank = x.CheckBank,
                            CheckStatus = x.CheckStatus,
                            ClearedVoucherNo = x.ClearedVoucherNo
                        }
                )
                .ToList();

        dto.ReceiptModes =
            string.Join(
                ", ",
                payments.Select(x => x.Mode).Distinct());

        // The record of another page that made it : the form then
        // offers no Cancel (owner 2026-12-30)
        dto.SourceText =
            (await SourceTextsAsync(new List<long> { id }))
                .GetValueOrDefault(id, string.Empty);

        return dto;
    }


    private static ReceiptVoucherDto ToDto
    (
        ReceiptVoucher x
    )
    {
        return new ReceiptVoucherDto
        {
            ReceiptVoucherId = x.ReceiptVoucherId,
            PublicId = x.PublicId,
            VoucherNo = x.VoucherNo,
            VoucherDate = x.VoucherDate.ToString(DateFormat, CultureInfo.InvariantCulture),
            BranchId = x.BranchId,
            BranchCode = x.BranchCode,
            BranchName = x.BranchName,
            FinancialYearId = x.FinancialYearId,
            LedgerType = x.LedgerType,
            PartyName = x.PartyName,
            Narration = x.Narration,
            TotalAmount = x.TotalAmount,
            CustomerCharges = x.CustomerCharges,
            Status = x.Status,
            CancelReason = x.CancelReason,
            CancelDate = x.CancelDate?.ToString(DateFormat, CultureInfo.InvariantCulture) ?? string.Empty,
            ApprovedDate = x.ApprovedDate,
            PostedDate = x.PostedDate,
            CancelledDate = x.CancelledDate,
            CreatedDate = x.CreatedDate,
            ModifiedDate = x.ModifiedDate
        };
    }


    //===========================================================
    // Parse a yyyy-MM-dd date
    //===========================================================

    private static DateOnly ParseDate
    (
        string? text,
        string label
    )
    {
        if (DateOnly.TryParseExact(
                (text ?? string.Empty).Trim(),
                DateFormat,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out DateOnly date))
        {
            return date;
        }

        throw new InvalidOperationException(
            $"{label} is required (yyyy-MM-dd).");
    }

    private static string Limit
    (
        string? value,
        int maxLength
    )
    {
        string text =
            (value ?? string.Empty).Trim();

        return text.Length <= maxLength
            ? text
            : text.Substring(0, maxLength);
    }

    // Typed amounts : whole taka, no paisa (owner 2026-11-28)
    private static bool IsMoney
    (
        decimal value
    )
    {
        return decimal.Truncate(value) == value;
    }


    //===========================================================
    // Normalize & Validate (Create / Update)
    //===========================================================

    private async Task<RvInput>
        NormalizeAsync
        (
            CreateReceiptVoucherDto dto
        )
    {
        RvInput input =
            new();

        //=======================================================
        // Date / branch / open financial year
        //=======================================================

        input.VoucherDate =
            ParseDate(dto.VoucherDate, "Voucher date");

        input.Period =
            await _numberService.ResolvePeriodAsync(
                dto.BranchId,
                input.VoucherDate);

        input.Narration =
            Limit(dto.Narration, 500);

        // Detail Narration is required on every voucher
        if (input.Narration.Length == 0)
        {
            throw new InvalidOperationException(
                "Detail Narration is required.");
        }

        //=======================================================
        // One group : n debits : 1 credit or 1 debit : n credits
        //=======================================================

        List<ReceiptVoucherDebitDto> debits =
            dto.Debits ?? new List<ReceiptVoucherDebitDto>();

        List<ReceiptVoucherCreditDto> credits =
            dto.Credits ?? new List<ReceiptVoucherCreditDto>();

        if (debits.Count == 0)
        {
            throw new InvalidOperationException(
                "Add at least one Receipt Mode (debit) row.");
        }

        if (credits.Count == 0)
        {
            throw new InvalidOperationException(
                "Add at least one Account Details (credit) row.");
        }

        // One receipt mode per voucher, unless the switch
        // "Multi Mode Receipt Voucher" is ON
        // (an EMI sale's receipt : the EMI row beside the down
        // payment's mode does not count, 2026-11-22)
        if (debits
                .Select(x => (x.Mode ?? string.Empty).Trim())
                .Where(x => !(dto.FromSalesInvoice && string.Equals(x, "EMI", StringComparison.OrdinalIgnoreCase)))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Count() > 1
            && !await IsSwitchOnAsync(MultiModeSwitch, false))
        {
            throw new InvalidOperationException(
                "One receipt mode per voucher : every Receipt Mode row must use the same mode.");
        }

        // Setting "Receipt Voucher : Max Lines"
        int maxLines =
            await SwitchNumberAsync(MaxLinesSwitch);

        if (maxLines > 0 && debits.Count + credits.Count > maxLines)
        {
            throw new InvalidOperationException(
                $"Maximum {maxLines} lines per voucher; this voucher has {debits.Count + credits.Count}.");
        }

        if (debits.Count > 1 && credits.Count > 1)
        {
            throw new InvalidOperationException(
                "One group per voucher : several debits need a single credit, or a single debit can have several credits.");
        }

        //=======================================================
        // Ledger type of the credit side (one per voucher)
        //=======================================================

        List<string> types =
            credits
                .Select(x => (x.LedgerType ?? string.Empty).Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

        if (types.Count != 1)
        {
            throw new InvalidOperationException(
                "Every Account Details row must have the same Ledger Type.");
        }

        input.LedgerType =
            CreditLedgerTypes.FirstOrDefault
            (
                x =>
                    string.Equals(x, types[0], StringComparison.OrdinalIgnoreCase)
            )
            ??
            throw new InvalidOperationException(
                "Ledger Type must be Customer, Supplier or General Ledger.");

        //=======================================================
        // Ledgers used by both sides
        //=======================================================

        List<string> creditCodes =
            credits
                .Select(x => (x.LedgerCode ?? string.Empty).Trim())
                .Where(x => x.Length > 0)
                .ToList();

        Dictionary<string, VoucherLedgerDto> ledgers =
            await _ledgerRepository.GetByCodesAsync(
                creditCodes.Concat(
                    debits.Select(x => x.LedgerCode ?? string.Empty)));

        //=======================================================
        // Party ledgers (customers / suppliers) of the credits
        //=======================================================

        // Codes as sent + upper case (ledger codes are stored
        // upper case; no function on the column keeps the index)
        List<string> upperCodes =
            creditCodes
                .Concat(creditCodes.Select(x => x.ToUpperInvariant()))
                .Distinct()
                .ToList();

        var customers =
            await _context
                .Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        !x.IsDeleted
                        &&
                        upperCodes.Contains(x.ReceivableLedgerCode)
                )
                .Select
                (
                    x =>
                        new
                        {
                            Code = x.CustomerCode,
                            Name = x.DisplayName == null || x.DisplayName == ""
                                ? x.CustomerName
                                : x.DisplayName,
                            Ledger = x.ReceivableLedgerCode
                        }
                )
                .ToListAsync();

        var suppliers =
            await _context
                .Set<SupplierProfilesEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        !x.IsDeleted
                        &&
                        upperCodes.Contains(x.PayableLedgerCode)
                )
                .Select
                (
                    x =>
                        new
                        {
                            Code = x.SupplierCode,
                            Name = x.DisplayName == null || x.DisplayName == ""
                                ? x.SupplierName
                                : x.DisplayName,
                            Ledger = x.PayableLedgerCode
                        }
                )
                .ToListAsync();

        // Ledger code (UPPER) → (party code, party name)
        Dictionary<string, (string Code, string Name)> customerByLedger =
            customers
                .GroupBy(x => x.Ledger.Trim().ToUpperInvariant())
                .ToDictionary(g => g.Key, g => (g.First().Code, g.First().Name));

        Dictionary<string, (string Code, string Name)> supplierByLedger =
            suppliers
                .GroupBy(x => x.Ledger.Trim().ToUpperInvariant())
                .ToDictionary(g => g.Key, g => (g.First().Code, g.First().Name));

        //=======================================================
        // Credits (Account Details)
        //=======================================================

        // General Ledger rows may not use the auto-created
        // inventory / financial ledgers
        HashSet<string> autoLedgerCodes =
            new(StringComparer.OrdinalIgnoreCase);

        if (input.LedgerType == "General Ledger")
        {
            AutoAccountCodesDto auto =
                await _autoAccounts.GetCodesAsync();

            autoLedgerCodes.UnionWith(
                auto.InventoryLedgerCodes
                    .Concat(auto.FinancialLedgerCodes)
                    .Where(x => !string.IsNullOrWhiteSpace(x))
                    .Select(x => x.Trim()));
        }

        // Central collection : loaded when a row names a branch
        List<PaymentVoucherForBranchDto>? forBranches =
            null;

        int lineNo = 0;

        foreach (ReceiptVoucherCreditDto credit in credits)
        {
            lineNo++;

            string code =
                (credit.LedgerCode ?? string.Empty).Trim();

            string key =
                code.ToUpperInvariant();

            if (!ledgers.TryGetValue(code, out VoucherLedgerDto? ledger))
            {
                throw new InvalidOperationException(
                    $"Credit {lineNo} : ledger '{code}' was not found.");
            }

            if (!ledger.IsActive)
            {
                throw new InvalidOperationException(
                    $"Credit {lineNo} : ledger '{ledger.LedgerCode} - {ledger.LedgerName}' is inactive.");
            }

            if (ledger.IsMoneyLedger)
            {
                throw new InvalidOperationException(
                    $"Credit {lineNo} : a cash / bank / MFS / POS / EMI ledger cannot be credited here. Use Fund Transfer.");
            }

            string partyCode =
                string.Empty;

            string ledgerName =
                ledger.LedgerName;

            switch (input.LedgerType)
            {
                case "Customer":

                    if (!customerByLedger.TryGetValue(key, out var customer))
                    {
                        throw new InvalidOperationException(
                            $"Credit {lineNo} : '{ledger.LedgerName}' is not a customer ledger.");
                    }

                    partyCode = customer.Code;

                    ledgerName = customer.Name;

                    break;

                case "Supplier":

                    if (!supplierByLedger.TryGetValue(key, out var supplier))
                    {
                        throw new InvalidOperationException(
                            $"Credit {lineNo} : '{ledger.LedgerName}' is not a supplier ledger.");
                    }

                    partyCode = supplier.Code;

                    ledgerName = supplier.Name;

                    break;

                default:

                    if (customerByLedger.ContainsKey(key) || supplierByLedger.ContainsKey(key))
                    {
                        throw new InvalidOperationException(
                            $"Credit {lineNo} : '{ledger.LedgerName}' belongs to a customer / supplier. Choose that Ledger Type.");
                    }

                    // (its own module may : dto.AllowAutoLedgers)
                    if (!dto.AllowAutoLedgers && autoLedgerCodes.Contains(ledger.LedgerCode.Trim()))
                    {
                        throw new InvalidOperationException(
                            $"Credit {lineNo} : '{ledger.LedgerName}' is an auto-generated ledger and is posted only by its own module.");
                    }

                    break;
            }

            if (!(credit.Amount > 0) || !IsMoney(credit.Amount))
            {
                throw new InvalidOperationException(
                    $"Credit {lineNo} : amount must be more than 0 in whole taka (no paisa).");
            }

            // Associate Branch (central collection, owner 2026-12-02)
            long forBranchId =
                credit.ForBranchId.GetValueOrDefault() == input.Period.BranchId
                    ? 0
                    : credit.ForBranchId.GetValueOrDefault();

            string forBranchName =
                string.Empty;

            if (forBranchId > 0)
            {
                if (input.LedgerType != "Customer")
                {
                    throw new InvalidOperationException(
                        $"Credit {lineNo} : Associate Branch is for a customer's due only.");
                }

                forBranches ??=
                    await GetForBranchesAsync(input.Period.BranchId);

                if (forBranches.Count == 0)
                {
                    throw new InvalidOperationException(
                        $"Credit {lineNo} : Associate Branch can be used in a Corporate Office branch only.");
                }

                PaymentVoucherForBranchDto? target =
                    forBranches.FirstOrDefault(x => x.BranchId == forBranchId);

                if (target == null)
                {
                    throw new InvalidOperationException(
                        $"Credit {lineNo} : the Associate Branch was not found (it may be inactive).");
                }

                forBranchName = target.BranchName;
            }

            input.Lines.Add(
                new ReceiptVoucherLines
                {
                    LineNo = lineNo,
                    LedgerType = input.LedgerType,
                    SubGroupCode = Limit(ledger.SubGroupCode, 40),
                    SubGroupName = Limit(ledger.SubGroupName, 200),
                    LedgerCode = ledger.LedgerCode,
                    LedgerName = Limit(ledgerName, 250),
                    PartyCode = Limit(partyCode, 40),
                    Amount = credit.Amount,
                    ShortNotes = Limit(credit.ShortNotes, 250),
                    ForBranchId = forBranchId > 0 ? forBranchId : null,
                    ForBranchName = Limit(forBranchName, 200)
                });
        }

        //=======================================================
        // Debits (Receipt Mode)
        //=======================================================

        string branchKey =
            input.Period.BranchName.Trim().ToUpperInvariant();

        int debitNo = 0;

        foreach (ReceiptVoucherDebitDto debit in debits)
        {
            debitNo++;

            string mode =
                ModeLedgerTypes.Keys.FirstOrDefault
                (
                    x =>
                        string.Equals(
                            x,
                            (debit.Mode ?? string.Empty).Trim(),
                            StringComparison.OrdinalIgnoreCase)
                )
                ??
                throw new InvalidOperationException(
                    $"Debit {debitNo} : unknown receipt mode '{debit.Mode}'.");

            // EMI comes only from the Sales Invoice (2026-11-22) : its
            // own receipt carries the EMI row; no other page takes EMI
            if (mode == "EMI" && !dto.FromSalesInvoice)
            {
                throw new InvalidOperationException(
                    $"Debit {debitNo} : EMI is taken only on the Sales Invoice (payment term EMI), not here.");
            }

            string ledgerType =
                ModeLedgerTypes[mode];

            string code =
                (debit.LedgerCode ?? string.Empty).Trim();

            if (!ledgers.TryGetValue(code, out VoucherLedgerDto? account))
            {
                throw new InvalidOperationException(
                    $"Debit {debitNo} : account '{code}' was not found.");
            }

            if (!string.Equals(account.LedgerType, ledgerType, StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    $"Debit {debitNo} : '{account.LedgerName}' is not a {ledgerType} account.");
            }

            if (!account.IsActive || !account.CollectionAccount)
            {
                throw new InvalidOperationException(
                    $"Debit {debitNo} : '{account.LedgerName}' is inactive or not a collection account.");
            }

            string accountBranch =
                (account.Branch ?? string.Empty).Trim().ToUpperInvariant();

            bool branchOk =
                account.LedgerType == "Cash"
                    ? accountBranch == branchKey
                    : !account.BranchExclusive || accountBranch == branchKey;

            if (!branchOk)
            {
                throw new InvalidOperationException(
                    $"Debit {debitNo} : '{account.LedgerName}' belongs to another branch.");
            }

            if (!(debit.Amount > 0) || !IsMoney(debit.Amount))
            {
                throw new InvalidOperationException(
                    $"Debit {debitNo} : amount must be more than 0 in whole taka (no paisa).");
            }

            ReceiptVoucherPayments row =
                new()
                {
                    LineNo = debitNo,
                    Mode = mode,
                    LedgerType = account.LedgerType,
                    SubGroupCode = Limit(account.SubGroupCode, 40),
                    SubGroupName = Limit(account.SubGroupName, 200),
                    LedgerCode = account.LedgerCode,
                    LedgerName = Limit(account.LedgerName, 250),
                    AccountId = account.AccountId,
                    Amount = debit.Amount,
                    ShortNotes = Limit(debit.ShortNotes, 250),
                    ChargeBorneBy = string.Empty,
                    CardName = string.Empty,
                    TransactionRef = string.Empty,
                    CheckNo = string.Empty,
                    CheckBank = string.Empty,
                    CheckStatus = string.Empty,
                    ClearedVoucherNo = string.Empty
                };

            //===================================================
            // Step 2 details
            //===================================================

            string label =
                $"Debit {debitNo} ({mode})";

            switch (mode)
            {
                case "Check":

                    row.CheckNo = Limit(debit.CheckNo, 50);

                    if (row.CheckNo.Length == 0)
                    {
                        throw new InvalidOperationException(
                            $"{label} : Check No is required.");
                    }

                    row.CheckDate =
                        ParseDate(debit.CheckDate, $"{label} : Check Date");

                    row.CheckBank = Limit(debit.CheckBank, 200);

                    if (row.CheckBank.Length == 0)
                    {
                        throw new InvalidOperationException(
                            $"{label} : Issuing Bank is required.");
                    }

                    break;

                case "MFS":

                    row.TransactionRef = Limit(debit.TransactionRef, 100);

                    if (row.TransactionRef.Length == 0)
                    {
                        throw new InvalidOperationException(
                            $"{label} : Transaction ID is required.");
                    }

                    ApplyCharge(row, debit, label);

                    break;

                case "POS":

                    RequireCard(row, debit, label);

                    // Card Number : the last four digits (required)
                    row.TransactionRef = Limit(debit.TransactionRef, 100);

                    if (row.TransactionRef.Length != 4 || !row.TransactionRef.All(char.IsAsciiDigit))
                    {
                        throw new InvalidOperationException(
                            $"{label} : Card Number (last four digits) is required : 4 digits.");
                    }

                    ApplyCharge(row, debit, label);

                    break;

                case "EMI":

                    RequireCard(row, debit, label);

                    if (!(debit.TenureMonths > 0) || debit.TenureMonths > 120)
                    {
                        throw new InvalidOperationException(
                            $"{label} : tenure must be 1 to 120 months.");
                    }

                    if (debit.InterestPercent < 0 || debit.InterestPercent > 100
                        || debit.InterestAmount < 0 || debit.TotalCharged < 0)
                    {
                        throw new InvalidOperationException(
                            $"{label} : interest % must be 0 to 100 and amounts cannot be negative.");
                    }

                    row.TenureMonths = debit.TenureMonths;

                    row.InterestPercent = decimal.Round(debit.InterestPercent, 2);

                    row.InterestAmount = decimal.Round(debit.InterestAmount, 2);

                    row.TotalCharged = decimal.Round(debit.TotalCharged, 2);

                    ApplyCharge(row, debit, label);

                    ApplyEmiAtSale(row, debit, label);

                    break;
            }

            input.Payments.Add(row);
        }

        //=======================================================
        // Balance : debits = credits
        //=======================================================

        decimal totalDebit =
            input.Payments.Sum(x => x.Amount);

        decimal totalCredit =
            input.Lines.Sum(x => x.Amount);

        if (totalDebit != totalCredit)
        {
            throw new InvalidOperationException(
                $"Debit ({totalDebit:N2}) and credit ({totalCredit:N2}) must be equal.");
        }

        input.TotalAmount =
            totalDebit;

        input.CustomerCharges =
            input.Payments
                .Sum(x => x.CustomerOnTop());

        input.PartyName =
            Limit(
                input.Lines.Count == 1
                    ? input.Lines[0].LedgerName
                    : $"{input.Lines[0].LedgerName} + {input.Lines.Count - 1} more",
                250);

        return input;
    }


    //===========================================================
    // Card (POS / EMI)
    //===========================================================

    private static void RequireCard
    (
        ReceiptVoucherPayments row,
        ReceiptVoucherDebitDto debit,
        string label
    )
    {
        if (!(debit.CardSetupId > 0))
        {
            throw new InvalidOperationException(
                $"{label} : Card is required.");
        }

        row.CardSetupId = debit.CardSetupId;

        row.CardName = Limit(debit.CardName, 200);
    }


    //===========================================================
    // EMI settled at the sale (2026-11-22)
    //
    // The customer's part of the card charge and of the interest
    // (on top, swiped with the price); the rest is the company's.
    // The bank's whole deduction (card charge + interest) is
    // posted with the receipt; the scheme and its claim come from
    // the Sales Invoice.
    //===========================================================

    private static void ApplyEmiAtSale
    (
        ReceiptVoucherPayments row,
        ReceiptVoucherDebitDto debit,
        string label
    )
    {
        decimal customerCharge =
            debit.CustomerChargeAmount;

        decimal customerInterest =
            debit.CustomerInterestAmount;

        if (customerCharge < 0 || !IsMoney(customerCharge) || customerCharge > row.ChargeAmount)
        {
            throw new InvalidOperationException(
                $"{label} : the charge paid by the customer must be 0 to {row.ChargeAmount:N2}.");
        }

        if (customerInterest < 0 || !IsMoney(customerInterest) || customerInterest > row.InterestAmount)
        {
            throw new InvalidOperationException(
                $"{label} : the interest paid by the customer must be 0 to {row.InterestAmount:N2}.");
        }

        row.CustomerChargeAmount = customerCharge;

        row.CustomerInterestAmount = customerInterest;

        row.EmiDeductionAmount =
            row.ChargeAmount + row.InterestAmount;

        if (row.EmiDeductionAmount > row.Amount + row.CustomerOnTop())
        {
            throw new InvalidOperationException(
                $"{label} : the card charge and interest ({row.EmiDeductionAmount:N2}) are more than what is swiped on the card ({row.Amount + row.CustomerOnTop():N2}).");
        }

        // Scheme and claim : never more than the company's part
        decimal claimCharge =
            decimal.Round(debit.EmiClaimChargeAmount, 2);

        decimal claimInterest =
            decimal.Round(debit.EmiClaimInterestAmount, 2);

        if (claimCharge < 0 || claimCharge > row.ChargeAmount - customerCharge
            || claimInterest < 0 || claimInterest > row.InterestAmount - customerInterest)
        {
            throw new InvalidOperationException(
                $"{label} : the reimbursement claim is more than the company's part of the charges.");
        }

        // The picked scheme stays on the row even when it gives no
        // claim; its tenure and the interest of that tenure with it
        row.EmiSchemeCode =
            Limit(debit.EmiSchemeCode, 20);

        decimal schemeInterest =
            decimal.Round(debit.EmiSchemeInterestAmount, 2);

        if (schemeInterest < 0 || schemeInterest > row.InterestAmount)
        {
            throw new InvalidOperationException(
                $"{label} : the scheme interest must be 0 to {row.InterestAmount:N2}.");
        }

        // (0 = a receipt saved before the scheme interest was kept)
        if (row.EmiSchemeCode.Length > 0 && schemeInterest > 0 && claimInterest > schemeInterest)
        {
            throw new InvalidOperationException(
                $"{label} : the interest claim ({claimInterest:N2}) is more than the scheme interest ({schemeInterest:N2}).");
        }

        row.EmiSchemeTenureMonths =
            row.EmiSchemeCode.Length > 0
                ? Math.Max(debit.EmiSchemeTenureMonths, 0)
                : 0;

        row.EmiSchemeInterestAmount =
            row.EmiSchemeCode.Length > 0
                ? schemeInterest
                : 0m;

        row.EmiClaimChargeAmount = claimCharge;

        row.EmiClaimInterestAmount = claimInterest;

        row.EmiClaimLedgerCode =
            claimCharge + claimInterest > 0
                ? Limit(debit.EmiClaimLedgerCode, 40)
                : string.Empty;

        if (claimCharge + claimInterest > 0 && row.EmiClaimLedgerCode.Length == 0)
        {
            throw new InvalidOperationException(
                $"{label} : the brand has no EMI Claim Receivable ledger (Brand Management) for scheme {row.EmiSchemeCode}.");
        }

        // Kept for the pages that read it : who pays on top
        row.ChargeBorneBy =
            row.CustomerOnTop() > 0
                ? "Customer"
                : (row.EmiDeductionAmount > 0 ? "Company" : string.Empty);
    }


    //===========================================================
    // Charge (MFS / POS / EMI)
    //===========================================================

    private static void ApplyCharge
    (
        ReceiptVoucherPayments row,
        ReceiptVoucherDebitDto debit,
        string label
    )
    {
        decimal percent =
            debit.ChargePercent;

        decimal amount =
            debit.ChargeAmount;

        if (percent < 0 || percent > 100)
        {
            throw new InvalidOperationException(
                $"{label} : charge % must be between 0 and 100.");
        }

        if (amount < 0 || !IsMoney(amount) || amount > row.Amount)
        {
            throw new InvalidOperationException(
                $"{label} : charge amount must be between 0 and the amount.");
        }

        // Charge amount and % must agree (the page keeps them in
        // step; the amount is whole taka, so allow half a taka)
        decimal expected =
            row.Amount * percent / 100m;

        decimal tolerance =
            0.5m + row.Amount * 0.00005m;

        if (Math.Abs(amount - expected) > tolerance)
        {
            throw new InvalidOperationException(
                $"{label} : charge amount {amount:N2} does not match {percent:0.##}% of {row.Amount:N2}.");
        }

        row.ChargePercent = decimal.Round(percent, 2);

        row.ChargeAmount = amount;

        row.ChargeBorneBy =
            amount > 0
                ? (string.Equals(debit.ChargeBorneBy, "Customer", StringComparison.OrdinalIgnoreCase)
                    ? "Customer"
                    : "Company")
                : string.Empty;
    }


    //===========================================================
    // Apply header values
    //===========================================================

    private static void ApplyHeader
    (
        ReceiptVoucher entity,
        RvInput input
    )
    {
        entity.VoucherDate = input.VoucherDate;
        entity.BranchId = input.Period.BranchId;
        entity.BranchCode = input.Period.BranchCode;
        entity.BranchName = input.Period.BranchName;
        entity.FinancialYearId = input.Period.FinancialYearId;
        entity.LedgerType = input.LedgerType;
        entity.PartyName = input.PartyName;
        entity.Narration = input.Narration;
        entity.TotalAmount = input.TotalAmount;
        entity.CustomerCharges = input.CustomerCharges;
    }

    private async Task ReplaceDetailsAsync
    (
        long voucherId,
        RvInput input
    )
    {
        List<ReceiptVoucherLines> oldLines =
            await _context
                .Set<ReceiptVoucherLines>()
                .Where(x => x.ReceiptVoucherId == voucherId)
                .ToListAsync();

        List<ReceiptVoucherPayments> oldPayments =
            await _context
                .Set<ReceiptVoucherPayments>()
                .Where(x => x.ReceiptVoucherId == voucherId)
                .ToListAsync();

        _context.Set<ReceiptVoucherLines>().RemoveRange(oldLines);

        _context.Set<ReceiptVoucherPayments>().RemoveRange(oldPayments);

        foreach (ReceiptVoucherLines line in input.Lines)
        {
            line.ReceiptVoucherId = voucherId;
        }

        foreach (ReceiptVoucherPayments payment in input.Payments)
        {
            payment.ReceiptVoucherId = voucherId;
        }

        _context.Set<ReceiptVoucherLines>().AddRange(input.Lines);

        _context.Set<ReceiptVoucherPayments>().AddRange(input.Payments);
    }


    //===========================================================
    // History
    //===========================================================

    private void AddHistory
    (
        ReceiptVoucher entity,
        string activityType,
        string verb,
        long userId,
        DateTime now,
        string extra = ""
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ModuleName,
                EntityName = EntityName,
                EntityId = entity.ReceiptVoucherId,
                ActivityType = activityType,
                ActivityTitle = $"Receipt Voucher {verb}",
                ActivityDescription =
                    $"Receipt Voucher {entity.VoucherNo} ({entity.PartyName}, {entity.TotalAmount:N2}) {verb.ToLowerInvariant()}.{(string.IsNullOrWhiteSpace(extra) ? string.Empty : " " + extra)}",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }


    //===========================================================
    // Load a live voucher for change
    //
    // Called inside the transaction : the header row is locked
    // (SELECT ... FOR UPDATE) first, so two requests (e.g. Post
    // and Update, or Cancel and Check Reconciliation) never
    // act on the same voucher at the same time, and the status
    // read here is the committed one.
    //===========================================================

    private async Task<ReceiptVoucher>
        LoadAsync
        (
            long id
        )
    {
        await _context.Database.ExecuteSqlInterpolatedAsync(
            $@"SELECT 1 FROM ""ReceiptVoucher"" WHERE ""ReceiptVoucherId"" = {id} FOR UPDATE");

        ReceiptVoucher? entity =
            await _context
                .Set<ReceiptVoucher>()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.ReceiptVoucherId == id
                        &&
                        !x.IsDeleted
                );

        return entity
            ??
            throw new KeyNotFoundException(
                "Receipt Voucher not found.");
    }

    private static void RequireStatus
    (
        ReceiptVoucher entity,
        string status,
        string action
    )
    {
        if (!string.Equals(entity.Status, status, StringComparison.Ordinal))
        {
            throw new InvalidOperationException(
                $"Receipt Voucher {entity.VoucherNo} is {entity.Status}; only a {status} voucher can be {action}.");
        }
    }


    //===========================================================
    // Run in one transaction (the caller's when there is one :
    // a sales invoice posts its receipt and cancels it inside its
    // own transaction; the caller commits or rolls back)
    //===========================================================

    private async Task InTransactionAsync
    (
        Func<Task> work
    )
    {
        if (_context.Database.CurrentTransaction != null)
        {
            await work();

            return;
        }

        await using IDbContextTransaction transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            await work();

            await transaction.CommitAsync();
        }
        catch
        {
            await transaction.RollbackAsync();

            throw;
        }
    }


    //===========================================================
    // Create (Draft)
    //===========================================================

    public async Task<ReceiptVoucherSavedDto>
        CreateAsync
        (
            CreateReceiptVoucherDto dto,
            long userId
        )
    {
        RvInput input =
            await NormalizeAsync(dto);

        await EnsureDateAllowedAsync(
            input.VoucherDate,
            null);

        ReceiptVoucher entity =
            new()
            {
                Status = VoucherStatuses.Draft,
                CancelReason = string.Empty,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        ApplyHeader(entity, input);

        await InTransactionAsync(
            async () =>
            {
                VoucherNumberDto number =
                    await _numberService.NextAsync(
                        VoucherTypes.Receipt,
                        input.Period.BranchId,
                        input.VoucherDate);

                entity.VoucherNo =
                    number.VoucherNo;

                _context.Set<ReceiptVoucher>().Add(entity);

                await _context.SaveChangesAsync();

                await ReplaceDetailsAsync(
                    entity.ReceiptVoucherId,
                    input);

                AddHistory(entity, "Create", "Created", userId, entity.CreatedDate);

                await _context.SaveChangesAsync();
            });

        return new ReceiptVoucherSavedDto
        {
            ReceiptVoucherId = entity.ReceiptVoucherId,
            PublicId = entity.PublicId,
            VoucherNo = entity.VoucherNo
        };
    }


    //===========================================================
    // Update (Draft)
    //
    // A new number is taken when the branch, financial year or
    // month changes (the old number is left as a gap).
    //===========================================================

    public async Task
        UpdateAsync
        (
            UpdateReceiptVoucherDto dto,
            long userId
        )
    {
        RvInput input =
            await NormalizeAsync(dto);

        await InTransactionAsync(
            async () =>
            {
                ReceiptVoucher entity =
                    await LoadAsync(dto.ReceiptVoucherId);

                RequireStatus(entity, VoucherStatuses.Draft, "edited");

                // An older draft keeps its saved date
                await EnsureDateAllowedAsync(
                    input.VoucherDate,
                    entity.VoucherDate);

                string expectedStart =
                    $"{VoucherTypes.Receipt}-{input.Period.BranchDigits}-{input.Period.FinancialYearCode}-{input.Period.PeriodMonth:D2}-";

                if (!entity.VoucherNo.StartsWith(expectedStart, StringComparison.Ordinal))
                {
                    VoucherNumberDto number =
                        await _numberService.NextAsync(
                            VoucherTypes.Receipt,
                            input.Period.BranchId,
                            input.VoucherDate);

                    entity.VoucherNo =
                        number.VoucherNo;
                }

                ApplyHeader(entity, input);

                entity.ModifiedBy = userId;

                entity.ModifiedDate = DateTime.UtcNow;

                await ReplaceDetailsAsync(
                    entity.ReceiptVoucherId,
                    input);

                AddHistory(entity, "Update", "Updated", userId, entity.ModifiedDate.Value);

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Delete (Draft only, soft)
    //===========================================================

    public async Task
        DeleteAsync
        (
            long id,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                ReceiptVoucher entity =
                    await LoadAsync(id);

                RequireStatus(entity, VoucherStatuses.Draft, "deleted");

                DateTime now =
                    DateTime.UtcNow;

                entity.IsDeleted = true;

                entity.DeletedBy = userId;

                entity.DeletedDate = now;

                AddHistory(entity, "Delete", "Deleted", userId, now);

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Restore (most recently deleted draft)
    //===========================================================

    public async Task<bool>
        RestoreAsync
        (
            long userId
        )
    {
        ReceiptVoucher? entity =
            await _context
                .Set<ReceiptVoucher>()
                .Where(x => x.IsDeleted)
                .OrderByDescending(x => x.DeletedDate)
                .FirstOrDefaultAsync();

        if (entity == null)
        {
            return false;
        }

        DateTime now =
            DateTime.UtcNow;

        entity.IsDeleted = false;

        entity.DeletedBy = null;

        entity.DeletedDate = null;

        entity.ModifiedBy = userId;

        entity.ModifiedDate = now;

        AddHistory(entity, "Restore", "Restored", userId, now);

        await _context.SaveChangesAsync();

        return true;
    }


    //===========================================================
    // Approve (Draft → Approved)
    //===========================================================

    public async Task
        ApproveAsync
        (
            long id,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                ReceiptVoucher entity =
                    await LoadAsync(id);

                RequireStatus(entity, VoucherStatuses.Draft, "approved");

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = VoucherStatuses.Approved;

                entity.ApprovedBy = userId;

                entity.ApprovedDate = now;

                AddHistory(entity, "Approve", "Approved", userId, now);

                // Post in the same transaction (all or nothing) when
                //   - switch "Post Receipt Voucher On Approval" is ON, or
                //   - every payment line is a check : posting would
                //     write nothing (the check part posts at Check
                //     Reconciliation), so the voucher goes straight to
                //     Posted and its checks to reconciliation
                if (await IsCheckOnlyAsync(entity.ReceiptVoucherId)
                    || await IsSwitchOnAsync(PostOnApprovalSwitch, false))
                {
                    await PostCoreAsync(entity, userId);
                }

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Validate a receipt of another document (Sales Invoices :
    // the Payment Desk rows) with the same rules as a save, without
    // saving anything. The voucher date window (Back / Post Dated
    // Entry) is not applied : the document's own date rules have
    // been checked by its page.
    //===========================================================

    public async Task
        ValidateAsync
        (
            CreateReceiptVoucherDto dto
        )
    {
        await NormalizeAsync(dto);
    }


    //===========================================================
    // Create a receipt of another document and post it at once
    // (Draft -> Approved -> Posted in one go, same checks and
    // posting as the RV page). referenceNo = the document number
    // (written as the Reference No of the journal rows). Runs in
    // the caller's transaction when there is one.
    //===========================================================

    public async Task<ReceiptVoucherSavedDto>
        CreatePostedAsync
        (
            CreateReceiptVoucherDto dto,
            string referenceNo,
            long userId
        )
    {
        RvInput input =
            await NormalizeAsync(dto);

        DateTime now =
            DateTime.UtcNow;

        ReceiptVoucher entity =
            new()
            {
                Status = VoucherStatuses.Draft,
                CancelReason = string.Empty,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = now
            };

        ApplyHeader(entity, input);

        await InTransactionAsync(
            async () =>
            {
                VoucherNumberDto number =
                    await _numberService.NextAsync(
                        VoucherTypes.Receipt,
                        input.Period.BranchId,
                        input.VoucherDate);

                entity.VoucherNo =
                    number.VoucherNo;

                _context.Set<ReceiptVoucher>().Add(entity);

                await _context.SaveChangesAsync();

                await ReplaceDetailsAsync(
                    entity.ReceiptVoucherId,
                    input);

                AddHistory(entity, "Create", "Created", userId, now, $"Reference : {Limit(referenceNo, 100)}.");

                await _context.SaveChangesAsync();

                entity.Status = VoucherStatuses.Approved;

                entity.ApprovedBy = userId;

                entity.ApprovedDate = now;

                AddHistory(entity, "Approve", "Approved", userId, now);

                await PostCoreAsync(entity, userId, referenceNo);

                await _context.SaveChangesAsync();
            });

        return new ReceiptVoucherSavedDto
        {
            ReceiptVoucherId = entity.ReceiptVoucherId,
            PublicId = entity.PublicId,
            VoucherNo = entity.VoucherNo
        };
    }


    // Every payment line is a check (none = false)
    private async Task<bool>
        IsCheckOnlyAsync
        (
            long id
        )
    {
        List<string> modes =
            await _context
                .Set<ReceiptVoucherPayments>()
                .AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id)
                .Select(x => x.Mode)
                .ToListAsync();

        return modes.Count > 0
            && modes.All(mode => string.Equals((mode ?? string.Empty).Trim(), CheckMode, StringComparison.OrdinalIgnoreCase));
    }


    //===========================================================
    // Return to Draft (Approved → Draft)
    //===========================================================

    public async Task
        ReturnToDraftAsync
        (
            long id,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                ReceiptVoucher entity =
                    await LoadAsync(id);

                RequireStatus(entity, VoucherStatuses.Approved, "returned to draft");

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = VoucherStatuses.Draft;

                entity.ApprovedBy = null;

                entity.ApprovedDate = null;

                entity.ModifiedBy = userId;

                entity.ModifiedDate = now;

                AddHistory(entity, "ReturnToDraft", "Returned To Draft", userId, now);

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Post (Approved → Posted)
    //===========================================================

    public async Task
        PostAsync
        (
            long id,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                ReceiptVoucher entity =
                    await LoadAsync(id);

                RequireStatus(entity, VoucherStatuses.Approved, "posted");

                await PostCoreAsync(entity, userId);

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Post core (Approved → Posted; the caller saves and holds
    // the transaction). Used by Post and by Approve when the
    // switch "Post Receipt Voucher On Approval" is ON.
    //===========================================================

    private async Task
        PostCoreAsync
        (
            ReceiptVoucher entity,
            long userId,
            string referenceNo = ""
        )
    {
        long id =
            entity.ReceiptVoucherId;

        List<ReceiptVoucherLines> lines =
            await _context
                .Set<ReceiptVoucherLines>()
                .AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        List<ReceiptVoucherPayments> payments =
            await _context
                .Set<ReceiptVoucherPayments>()
                .Where(x => x.ReceiptVoucherId == id)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        List<VoucherPostingLine> posting =
            BuildPostingLines(entity, lines, payments);

        // All-check receipt : nothing to post until the
        // checks clear (RRV)
        if (posting.Count > 0)
        {
            await _postingService.PostAsync(
                new VoucherPostingRequest
                {
                    VoucherType = VoucherTypes.Receipt,
                    VoucherId = entity.ReceiptVoucherId,
                    VoucherNo = entity.VoucherNo,
                    VoucherDate = entity.VoucherDate,
                    BranchId = entity.BranchId,
                    // Each credit line carries its own party; money and
                    // charge lines have none (keeps party statements
                    // clean)
                    PartyType = string.Empty,
                    PartyCode = string.Empty,
                    // The source document (sales invoice) of a
                    // receipt made by another page; '' for the RV page
                    ReferenceNo = Limit(referenceNo, 100),
                    Narration = string.IsNullOrWhiteSpace(entity.Narration)
                        ? $"Received from {entity.PartyName}"
                        : entity.Narration,
                    Lines = posting
                },
                userId);
        }

        foreach (ReceiptVoucherPayments check in payments.Where(x => x.Mode == CheckMode))
        {
            check.CheckStatus = "Pending";
        }

        DateTime now =
            DateTime.UtcNow;

        entity.Status = VoucherStatuses.Posted;

        entity.PostedBy = userId;

        entity.PostedDate = now;

        AddHistory(entity, "Post", "Posted", userId, now);
    }


    //===========================================================
    // Business date (Bangladesh time, whatever the server clock)
    //===========================================================

    private static readonly TimeZoneInfo BusinessZone =
        FindBusinessZone();

    private static TimeZoneInfo FindBusinessZone()
    {
        foreach (string id in new[] { "Asia/Dhaka", "Bangladesh Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }
        }

        return TimeZoneInfo.Local;
    }

    private static DateOnly BusinessToday()
    {
        return DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                BusinessZone));
    }


    //===========================================================
    // Back Dated / Post Dated Entry (settings 0037 / 0038)
    //
    //   ON  : earlier / later dates allowed; Value = most days
    //         back / ahead (empty = no limit)
    //   OFF : nothing before / after today
    // An unchanged date of an existing draft is not checked.
    //===========================================================

    private async Task
        EnsureDateAllowedAsync
        (
            DateOnly date,
            DateOnly? savedDate
        )
    {
        if (savedDate.HasValue && savedDate.Value == date)
        {
            return;
        }

        DateOnly today =
            BusinessToday();

        (bool backOn, int backDays) =
            await SwitchStateAsync(BackDatedSwitch);

        (bool postOn, int postDays) =
            await SwitchStateAsync(PostDatedSwitch);

        if (date < today)
        {
            if (!backOn)
            {
                throw new InvalidOperationException(
                    "Back dated entry is not allowed : the voucher date cannot be before today.");
            }

            if (backDays > 0 && date < today.AddDays(-backDays))
            {
                throw new InvalidOperationException(
                    $"Back dated entry is allowed up to {today.AddDays(-backDays):dd-MMM-yyyy} only.");
            }
        }

        if (date > today)
        {
            if (!postOn)
            {
                throw new InvalidOperationException(
                    "Post dated entry is not allowed : the voucher date cannot be after today.");
            }

            if (postDays > 0 && date > today.AddDays(postDays))
            {
                throw new InvalidOperationException(
                    $"Post dated entry is allowed up to {today.AddDays(postDays):dd-MMM-yyyy} only.");
            }
        }
    }

    // On / off (missing = ON) and the whole-number Value (0 = none)
    private async Task<(bool IsOn, int Number)>
        SwitchStateAsync
        (
            string code
        )
    {
        var row =
            await _context
                .Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => x.ConfigurationCode == code && !x.IsDeleted)
                .Select(x => new { x.IsEnabled, x.Value })
                .FirstOrDefaultAsync();

        if (row == null)
        {
            return (true, 0);
        }

        int number =
            int.TryParse((row.Value ?? string.Empty).Trim(), out int parsed) && parsed > 0
                ? parsed
                : 0;

        return (row.IsEnabled, number);
    }


    //===========================================================
    // System Configuration switch (by code; fallback when the
    // switch does not exist)
    //===========================================================

    private async Task<bool>
        IsSwitchOnAsync
        (
            string code,
            bool fallback
        )
    {
        bool? value =
            await _context
                .Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => x.ConfigurationCode == code && !x.IsDeleted)
                .Select(x => (bool?)x.IsEnabled)
                .FirstOrDefaultAsync();

        return value ?? fallback;
    }

    // Whole-number setting : the Value when the switch is ON and
    // the Value is a positive whole number, otherwise 0
    private async Task<int>
        SwitchNumberAsync
        (
            string code
        )
    {
        var row =
            await _context
                .Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => x.ConfigurationCode == code && !x.IsDeleted)
                .Select(x => new { x.IsEnabled, x.Value })
                .FirstOrDefaultAsync();

        if (row == null || !row.IsEnabled)
        {
            return 0;
        }

        return int.TryParse((row.Value ?? string.Empty).Trim(), out int number) && number > 0
            ? number
            : 0;
    }


    //===========================================================
    // Build posting lines
    //
    // Dr each non-check debit : amount (+ the charge when the
    //    customer bears it)
    // Cr charge recovery income (charges the customer bears)
    // Cr the credit rows in order, up to the non-check total
    //    (the check part is credited later by the RRV)
    //===========================================================

    private List<VoucherPostingLine> BuildPostingLines
    (
        ReceiptVoucher entity,
        List<ReceiptVoucherLines> lines,
        List<ReceiptVoucherPayments> payments
    )
    {
        List<VoucherPostingLine> result =
            new();

        List<ReceiptVoucherPayments> received =
            payments
                .Where(x => x.Mode != CheckMode)
                .ToList();

        //=======================================================
        // Debits : money accounts
        //=======================================================

        // Journal groups in the owner's format (2026-11-29) :
        //   group 1   : the money received : the credited rows
        //               (many debits : one credit, or one : many)
        //   group 2.. : each charge the customer pays on top, its
        //               own pair : Dr the money account / Cr its
        //               recovery ledger (one : one)
        // Totals of every ledger are the same as before.
        List<VoucherPostingLine> chargePairs =
            new();

        int chargeGroup = 1;

        foreach (ReceiptVoucherPayments payment in received)
        {
            decimal customerCharge =
                payment.CustomerOnTop();

            if (customerCharge > 0)
            {
                chargeGroup++;

                string recovery =
                    payment.Mode switch
                    {
                        "MFS" => MfsRecoveryLedger,
                        "POS" => PosRecoveryLedger,
                        // EMI (2026-11-23) : the customer's part goes
                        // against EMI Charges itself, so that ledger
                        // shows the company's net cost (bank's
                        // deduction - supplier claim - customer's
                        // part), not to EMI Charges Recovery
                        "EMI" => EmiChargesLedger,
                        _ => throw new InvalidOperationException(
                            $"No charge recovery ledger for {payment.Mode}.")
                    };

                chargePairs.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = chargeGroup,
                        LedgerCode = payment.LedgerCode,
                        Debit = customerCharge,
                        Credit = 0,
                        Narration = $"{payment.Mode} charges paid by the customer ({entity.PartyName})"
                    });

                chargePairs.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = chargeGroup,
                        LedgerCode = recovery,
                        Debit = 0,
                        Credit = customerCharge,
                        Narration = payment.Mode == "EMI"
                            ? $"EMI charges paid by the customer ({entity.PartyName})"
                            : $"{payment.Mode} charges recovered from {entity.PartyName}"
                    });
            }

            string reference =
                string.IsNullOrWhiteSpace(payment.TransactionRef)
                    ? string.Empty
                    : $" ({payment.TransactionRef})";

            result.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = payment.LedgerCode,
                    Debit = payment.Amount,
                    Credit = 0,
                    Narration = string.IsNullOrWhiteSpace(payment.ShortNotes)
                        ? $"{payment.Mode} received from {entity.PartyName}{reference}"
                        : payment.ShortNotes
                });
        }

        //=======================================================
        // Credits : the credit rows, up to what was received now
        //=======================================================

        decimal remaining =
            received.Sum(x => x.Amount);

        foreach (ReceiptVoucherLines line in lines)
        {
            if (remaining <= 0)
            {
                break;
            }

            decimal take =
                Math.Min(line.Amount, remaining);

            result.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = line.LedgerCode,
                    Debit = 0,
                    Credit = take,
                    Narration = string.IsNullOrWhiteSpace(line.ShortNotes)
                        ? $"Received from {line.LedgerName}"
                        : line.ShortNotes,

                    // Each customer / supplier keeps its own code
                    // (a 1 debit : n customers receipt)
                    PartyType = string.IsNullOrWhiteSpace(line.PartyCode)
                        ? string.Empty
                        : line.LedgerType,

                    PartyCode = line.PartyCode,

                    // central collection : the customer is credited
                    // in the books of the branch that holds the due
                    BranchId = line.ForBranchId
                });

            remaining -= take;
        }

        //=======================================================
        // Credits : charge recovery (customer bears), one pair
        // per charge, after the money group
        //=======================================================

        result.AddRange(chargePairs);

        //=======================================================
        // MFS / POS : the expected charge accrued on the receipt
        // day (owner 2026-11-29), its own group per row :
        //   Dr MFS / POS Charges  /  Cr MFS / POS Charges Payable
        // whoever bears it (the customer's part is the recovery
        // above). Saved on the row (AccruedCharge) : the MFS / POS
        // settlement clears the payable with the real fee; 0 = a
        // row posted before (or no payable ledger) : the fee goes
        // straight to expense as before. EMI is not accrued (its
        // bank charges are booked on the sale).
        //=======================================================

        int accrualGroup =
            result.Count > 0 ? result.Max(x => x.GroupNo) : 0;

        foreach (ReceiptVoucherPayments payment in payments)
        {
            payment.AccruedCharge = 0;
        }

        foreach (ReceiptVoucherPayments payment in received.Where(x => (x.Mode == "MFS" || x.Mode == "POS") && x.ChargeAmount > 0))
        {
            string payable =
                ChargePayableLedgerOf(payment.Mode);

            if (payable.Length == 0)
            {
                continue;
            }

            accrualGroup++;

            string reference =
                string.IsNullOrWhiteSpace(payment.TransactionRef)
                    ? string.Empty
                    : $" ({payment.TransactionRef})";

            string text =
                $"{payment.Mode} charge expected on {payment.LedgerName}{reference}, {entity.PartyName}";

            result.Add(
                new VoucherPostingLine
                {
                    GroupNo = accrualGroup,
                    LedgerCode = ChargeExpenseLedgerOf(payment.Mode),
                    Debit = payment.ChargeAmount,
                    Credit = 0,
                    Narration = text
                });

            result.Add(
                new VoucherPostingLine
                {
                    GroupNo = accrualGroup,
                    LedgerCode = payable,
                    Debit = 0,
                    Credit = payment.ChargeAmount,
                    Narration = text
                });

            payment.AccruedCharge = payment.ChargeAmount;
        }

        // EMI settled at the sale : the bank's deduction (Dr EMI
        // Charges / Cr EMI account) and the scheme's claim (Dr EMI
        // Claim Receivable / Cr EMI Charges) are posted by the Sales
        // Invoice's journal (2026-11-23), not here. The receipt keeps
        // the money : Dr EMI account (amount + the customer's part).

        // Whatever is still many : many in the money group (several
        // modes against several rows) is split by the shaper
        return AppCore.Infrastructure.Platform.Accounting.JournalGroupShaper.Shape(result);
    }


    //===========================================================
    // Cancel (Posted → Cancelled)
    //===========================================================

    public async Task
        CancelAsync
        (
            long id,
            CancelReceiptVoucherDto dto,
            long userId
        )
    {
        string reason =
            Limit(dto?.Reason, 500);

        if (string.IsNullOrWhiteSpace(reason))
        {
            throw new InvalidOperationException(
                "A reason is required to cancel a posted voucher.");
        }

        DateOnly cancelDate =
            string.IsNullOrWhiteSpace(dto?.CancelDate)
                ? BusinessToday()
                : ParseDate(dto!.CancelDate, "Cancel date");

        await InTransactionAsync(
            async () =>
            {
                ReceiptVoucher entity =
                    await LoadAsync(id);

                RequireStatus(entity, VoucherStatuses.Posted, "cancelled");

                if (cancelDate < entity.VoucherDate)
                {
                    throw new InvalidOperationException(
                        $"Cancel date cannot be before the voucher date ({entity.VoucherDate:dd-MM-yyyy}).");
                }

                // Open financial year for the cancel date (throws
                // when there is none), also for all-check vouchers
                // that reverse nothing
                await _numberService.ResolvePeriodAsync(
                    entity.BranchId,
                    cancelDate);

                List<ReceiptVoucherPayments> payments =
                    await _context
                        .Set<ReceiptVoucherPayments>()
                        .Where(x => x.ReceiptVoucherId == id)
                        .ToListAsync();

                // A check already worked on in Check Reconciliation
                // (deposited, cleared or dishonoured) must be undone
                // there first
                ReceiptVoucherPayments? busyCheck =
                    payments.FirstOrDefault
                    (
                        x =>
                            x.Mode == CheckMode
                            &&
                            (x.CheckStatus == "Deposited" || x.CheckStatus == "Cleared" || x.CheckStatus == "Dishonoured")
                    );

                if (busyCheck != null)
                {
                    throw new InvalidOperationException(
                        $"Receipt Voucher {entity.VoucherNo} has check {busyCheck.CheckNo} {busyCheck.CheckStatus.ToLowerInvariant()} in Check Reconciliation. Undo it there first.");
                }

                // An MFS receipt already settled or rejected in MFS
                // Reconciliation must be undone there first
                var busyMfs =
                    await _context
                        .Set<MfsReconciliations>()
                        .AsNoTracking()
                        .Where
                        (
                            x =>
                                x.SourceVoucherType == "RV"
                                &&
                                x.SourceVoucherId == id
                                &&
                                (x.Status == "Settled" || x.Status == "Rejected")
                        )
                        .Select(x => new { x.TransactionRef, x.Status })
                        .FirstOrDefaultAsync();

                if (busyMfs != null)
                {
                    string what =
                        string.IsNullOrWhiteSpace(busyMfs.TransactionRef)
                            ? "an MFS receipt"
                            : $"MFS Txn {busyMfs.TransactionRef}";

                    throw new InvalidOperationException(
                        $"Receipt Voucher {entity.VoucherNo} has {what} {busyMfs.Status.ToLowerInvariant()} in MFS Reconciliation. Undo it there first.");
                }

                // A card (POS) receipt already settled or rejected in
                // POS Reconciliation must be undone there first
                var busyPos =
                    await _context
                        .Set<PosReconciliations>()
                        .AsNoTracking()
                        .Where
                        (
                            x =>
                                x.SourceVoucherType == "RV"
                                &&
                                x.SourceVoucherId == id
                                &&
                                (x.Status == "Settled" || x.Status == "Rejected")
                        )
                        .Select(x => new { x.TransactionRef, x.Status })
                        .FirstOrDefaultAsync();

                if (busyPos != null)
                {
                    string what =
                        string.IsNullOrWhiteSpace(busyPos.TransactionRef)
                            ? "a card receipt"
                            : $"card {busyPos.TransactionRef}";

                    throw new InvalidOperationException(
                        $"Receipt Voucher {entity.VoucherNo} has {what} {busyPos.Status.ToLowerInvariant()} in POS Reconciliation. Undo it there first.");
                }

                // An EMI receipt already settled or rejected in EMI
                // Reconciliation must be undone there first (2026-11-22)
                var busyEmi =
                    await _context
                        .Set<EmiReconciliations>()
                        .AsNoTracking()
                        .Where
                        (
                            x =>
                                x.SourceVoucherType == "RV"
                                &&
                                x.SourceVoucherId == id
                                &&
                                (x.Status == "Settled" || x.Status == "Rejected")
                        )
                        .Select(x => new { x.TransactionRef, x.Status })
                        .FirstOrDefaultAsync();

                if (busyEmi != null)
                {
                    string what =
                        string.IsNullOrWhiteSpace(busyEmi.TransactionRef)
                            ? "an EMI receipt"
                            : $"EMI {busyEmi.TransactionRef}";

                    throw new InvalidOperationException(
                        $"Receipt Voucher {entity.VoucherNo} has {what} {busyEmi.Status.ToLowerInvariant()} in EMI Reconciliation. Undo it there first.");
                }

                if (await _postingService.IsPostedAsync(entity.VoucherNo))
                {
                    await _postingService.ReverseAsync(
                        entity.VoucherNo,
                        cancelDate,
                        reason,
                        userId);
                }

                foreach (ReceiptVoucherPayments check in payments.Where(x => x.Mode == CheckMode))
                {
                    check.CheckStatus = "Cancelled";
                }

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = VoucherStatuses.Cancelled;

                entity.CancelledBy = userId;

                entity.CancelledDate = now;

                entity.CancelDate = cancelDate;

                entity.CancelReason = reason;

                AddHistory(entity, "Cancel", "Cancelled", userId, now, $"Reason : {reason}");

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Exists
    //===========================================================
    // The posted sale that made this receipt, or null. A receipt
    // of a live sale is not cancelled on the Receipt Voucher page :
    // the sale would stay "paid" with its money reversed
    // (2026-12-27). A cancelled sale keeps its receipt, so that
    // one may still be cancelled here.
    //===========================================================
    public async Task<string?>
        GetOwningSaleAsync
        (
            long id
        )
    {
        const string posted = "Posted";

        string? no =
            await _context.Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id && !x.IsDeleted && x.Status == posted)
                .Select(x => x.InvoiceNo)
                .FirstOrDefaultAsync();

        if (no != null)
        {
            return $"Sales Invoice - MB {no}";
        }

        no =
            await _context.Set<AppCore.Domain.Entities.SalesOperations.SparePartsLubricantSales.SalesInvoicesSp>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id && !x.IsDeleted && x.Status == posted)
                .Select(x => x.InvoiceNo)
                .FirstOrDefaultAsync();

        if (no != null)
        {
            return $"Sales Invoice - SP {no}";
        }

        no =
            await _context.Set<AppCore.Domain.Entities.SalesOperations.AccessoriesSales.SalesInvoicesAc>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id && !x.IsDeleted && x.Status == posted)
                .Select(x => x.InvoiceNo)
                .FirstOrDefaultAsync();

        if (no != null)
        {
            return $"Sales Invoice - AC {no}";
        }

        no =
            await _context.Set<AppCore.Domain.Entities.ResaleExchangeShop.UsedBikeSales>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id && !x.IsDeleted && x.Status == posted)
                .Select(x => x.SaleNo)
                .FirstOrDefaultAsync();

        if (no != null)
        {
            return $"Sale - Used Bikes {no}";
        }

        no =
            await _context.Set<AppCore.Domain.Entities.ServiceOperations.ServiceInvoices>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id && x.Status == posted)
                .Select(x => x.InvoiceNo)
                .FirstOrDefaultAsync();

        if (no != null)
        {
            return $"Service Invoice {no}";
        }

        no =
            await _context.Set<AppCore.Domain.Entities.ServiceOperations.CafeSales>().AsNoTracking()
                .Where(x => x.ReceiptVoucherId == id && x.Status == posted)
                .Select(x => x.SaleNo)
                .FirstOrDefaultAsync();

        return no != null ? $"Cafe Sale {no}" : null;
    }


    //===========================================================

    public async Task<bool>
        ExistsAsync
        (
            long id
        )
    {
        return await _context
            .Set<ReceiptVoucher>()
            .AnyAsync
            (
                x =>
                    x.ReceiptVoucherId == id
                    &&
                    !x.IsDeleted
            );
    }


    //===========================================================
    // Receipt Voucher page only (owner 2026-12-02) : what a
    // customer owes in each branch of the voucher's company. A
    // customer has one ledger; the books of each branch hold their
    // own part of it.
    //===========================================================

    public async Task<List<ReceiptVoucherBranchDueDto>>
        GetCustomerBranchDuesAsync
        (
            long branchId,
            string ledgerCode
        )
    {
        string code =
            (ledgerCode ?? string.Empty).Trim();

        if (branchId <= 0 || code.Length == 0)
        {
            return new();
        }

        long companyId =
            await _context
                .Set<AppCore.Domain.Entities.Settings.GeneralSettings.Branches>()
                .AsNoTracking()
                .Where(x => x.BranchId == branchId)
                .Select(x => x.CompanyId)
                .FirstOrDefaultAsync();

        if (companyId <= 0)
        {
            return new();
        }

        var branches =
            await _context
                .Set<AppCore.Domain.Entities.Settings.GeneralSettings.Branches>()
                .AsNoTracking()
                .Where(x => x.CompanyId == companyId && !x.IsDeleted)
                .OrderBy(x => x.BranchCode)
                .Select(x => new { x.BranchId, x.BranchName, x.IsActive })
                .ToListAsync();

        List<long> ids =
            branches
                .Select(x => x.BranchId)
                .ToList();

        var sums =
            await _context
                .Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => x.LedgerCode == code && ids.Contains(x.BranchId))
                .GroupBy(x => x.BranchId)
                .Select(g => new { BranchId = g.Key, Due = g.Sum(x => x.Debit - x.Credit) })
                .ToListAsync();

        Dictionary<long, decimal> inHand =
            await GetChecksInHandAsync(
                code,
                ids);

        return branches
            .Select(x => new
            {
                x.IsActive,
                Row =
                    new ReceiptVoucherBranchDueDto
                    {
                        BranchId = x.BranchId,
                        BranchName = x.BranchName,
                        Due = sums.FirstOrDefault(y => y.BranchId == x.BranchId)?.Due ?? 0m,
                        CheckInHand = inHand.GetValueOrDefault(x.BranchId)
                    }
            })
            .Where(x => x.IsActive || x.Row.Due != 0m || x.Row.CheckInHand != 0m || x.Row.BranchId == branchId)
            .Select(x => x.Row)
            .ToList();
    }


    //===========================================================
    // Checks in hand (owner 2026-12-02) : a received check posts
    // nothing until it clears, so the customer's due still holds
    // it. Per branch (the row's Associate Branch, else the
    // voucher's own) : the customer's part of the checks of posted
    // Receipt Vouchers that are Pending or Deposited. Dishonoured
    // checks are not in hand.
    //===========================================================
    private async Task<Dictionary<long, decimal>>
        GetChecksInHandAsync
        (
            string ledgerCode,
            List<long> branchIds
        )
    {
        Dictionary<long, decimal> result =
            new();

        var vouchers =
            await
            (
                from v in _context.Set<ReceiptVoucher>().AsNoTracking()
                where !v.IsDeleted
                    && v.Status == VoucherStatuses.Posted
                    && branchIds.Contains(v.BranchId)
                    && _context.Set<ReceiptVoucherLines>().Any(l => l.ReceiptVoucherId == v.ReceiptVoucherId && l.LedgerCode == ledgerCode)
                    && _context.Set<ReceiptVoucherPayments>().Any(
                        p =>
                            p.ReceiptVoucherId == v.ReceiptVoucherId
                            && p.Mode == CheckMode
                            && (p.CheckStatus == "Pending" || p.CheckStatus == "Deposited"))
                select new { v.ReceiptVoucherId, v.BranchId }
            )
            .ToListAsync();

        if (vouchers.Count == 0)
        {
            return result;
        }

        List<long> voucherIds =
            vouchers
                .Select(x => x.ReceiptVoucherId)
                .ToList();

        List<ReceiptVoucherLines> lines =
            await _context
                .Set<ReceiptVoucherLines>()
                .AsNoTracking()
                .Where(x => voucherIds.Contains(x.ReceiptVoucherId))
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        List<ReceiptVoucherPayments> payments =
            await _context
                .Set<ReceiptVoucherPayments>()
                .AsNoTracking()
                .Where(x => voucherIds.Contains(x.ReceiptVoucherId))
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        foreach (var voucher in vouchers)
        {
            List<ReceiptVoucherPayments> own =
                payments
                    .Where(x => x.ReceiptVoucherId == voucher.ReceiptVoucherId)
                    .ToList();

            Dictionary<long, List<AppCore.Infrastructure.Configurations.AccountsFinance.AccountsReconciliation.CheckReconciliationsRepository.PartySlice>> allocation;

            try
            {
                // the same split the Check Reconciliation uses
                allocation =
                    AppCore.Infrastructure.Configurations.AccountsFinance.AccountsReconciliation.CheckReconciliationsRepository.Allocate(
                        lines
                            .Where(x => x.ReceiptVoucherId == voucher.ReceiptVoucherId)
                            .Select(
                                x =>
                                    new AppCore.Infrastructure.Configurations.AccountsFinance.AccountsReconciliation.CheckReconciliationsRepository.PartySlice
                                    {
                                        LedgerType = x.LedgerType,
                                        LedgerCode = x.LedgerCode,
                                        LedgerName = x.LedgerName,
                                        SubGroupName = x.SubGroupName,
                                        PartyCode = x.PartyCode,
                                        Amount = x.Amount,
                                        BranchId = x.ForBranchId
                                    })
                            .ToList(),
                        own
                            .Select(x => (x.ReceiptVoucherPaymentId, x.Mode == CheckMode, x.Amount))
                            .ToList());
            }
            catch (InvalidOperationException)
            {
                // an old voucher whose rows do not cover its checks
                continue;
            }

            foreach (ReceiptVoucherPayments check in own)
            {
                if
                (
                    check.Mode != CheckMode
                    ||
                    (check.CheckStatus != "Pending" && check.CheckStatus != "Deposited")
                    ||
                    !allocation.TryGetValue(check.ReceiptVoucherPaymentId, out var slices)
                )
                {
                    continue;
                }

                foreach (var slice in slices.Where(x => x.LedgerCode == ledgerCode))
                {
                    long branch =
                        slice.BranchId ?? voucher.BranchId;

                    result[branch] =
                        result.GetValueOrDefault(branch) + slice.Amount;
                }
            }
        }

        return result;
    }

    //===========================================================
    // Central collection (owner 2026-12-02) : a Receipt Voucher of
    // a Corporate Office branch receives a customer's due of the
    // other branches of the company (the mirror of the central
    // payments of the Payment Voucher). Empty in every other
    // branch.
    //===========================================================

    // WNG-<company>-00 : the Corporate Office wing
    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && int.TryParse(parts[2], out int number)
            && number == 0;
    }

    public async Task<List<PaymentVoucherForBranchDto>>
        GetForBranchesAsync
        (
            long branchId
        )
    {
        var rows =
            await
            (
                from b in _context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.Branches>().AsNoTracking()
                join w in _context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.Wings>().AsNoTracking()
                    on b.WingId equals w.WingId
                where !b.IsDeleted
                orderby b.BranchCode
                select new { b.BranchId, b.BranchName, b.CompanyId, b.IsActive, w.WingCode }
            )
            .ToListAsync();

        var own =
            rows.FirstOrDefault(x => x.BranchId == branchId);

        if (own == null || !IsCorporateWing(own.WingCode))
        {
            return new List<PaymentVoucherForBranchDto>();
        }

        // the other Corporate Office branches are not received for
        return rows
            .Where(x => x.CompanyId == own.CompanyId && x.BranchId != branchId && x.IsActive && !IsCorporateWing(x.WingCode))
            .Select(x => new PaymentVoucherForBranchDto { BranchId = x.BranchId, BranchName = x.BranchName })
            .ToList();
    }

    // The refusals of the Receipt Voucher page :
    //   a branch            : no due here, a due in another branch
    //   a Corporate Office  : the row must name the branch that
    //                         holds the due (Associate Branch); a
    //                         named branch must really be owed
    // No due anywhere (advance, booking money) and a due here both
    // pass.
    public async Task
        EnsureCustomerDueBranchAsync
        (
            CreateReceiptVoucherDto dto
        )
    {
        List<PaymentVoucherForBranchDto>? forBranches =
            null;

        int lineNo =
            0;

        foreach (ReceiptVoucherCreditDto row in dto.Credits ?? new())
        {
            lineNo++;

            string code =
                (row.LedgerCode ?? string.Empty).Trim();

            if
            (
                code.Length == 0
                ||
                !string.Equals(row.LedgerType, "Customer", StringComparison.OrdinalIgnoreCase)
            )
            {
                continue;
            }

            List<ReceiptVoucherBranchDueDto> dues =
                await GetCustomerBranchDuesAsync(
                    dto.BranchId,
                    code);

            long forBranchId =
                row.ForBranchId.GetValueOrDefault() == dto.BranchId
                    ? 0
                    : row.ForBranchId.GetValueOrDefault();

            // Associate Branch : that branch must be owed
            if (forBranchId > 0)
            {
                ReceiptVoucherBranchDueDto? target =
                    dues.FirstOrDefault(x => x.BranchId == forBranchId);

                if (target == null || Math.Round(target.Due) <= 0m)
                {
                    throw new InvalidOperationException(
                        $"Credit {lineNo} : this customer has no due in {(target?.BranchName ?? "the Associate Branch")}. Choose the branch that holds the due.");
                }

                continue;
            }

            decimal here =
                dues
                    .Where(x => x.BranchId == dto.BranchId)
                    .Select(x => x.Due)
                    .FirstOrDefault();

            if (Math.Round(here) > 0m)
            {
                continue;
            }

            List<string> others =
                dues
                    .Where(x => x.BranchId != dto.BranchId && Math.Round(x.Due) > 0m)
                    .Select(x => $"{x.BranchName} (Tk {Math.Round(x.Due).ToString("N0", CultureInfo.InvariantCulture)})")
                    .ToList();

            if (others.Count > 0)
            {
                forBranches ??=
                    await GetForBranchesAsync(dto.BranchId);

                throw new InvalidOperationException(
                    forBranches.Count > 0
                        ? $"Credit {lineNo} : this customer's due is in {string.Join(", ", others)}. Choose it as the Associate Branch."
                        : $"Credit {lineNo} : this customer's due is in {string.Join(", ", others)}. Receive it there.");
            }
        }
    }


    //===========================================================
    // Public Id -> internal id (live rows only)
    //===========================================================

    public async Task<long?>
        GetIdByPublicIdAsync
        (
            Guid publicId
        )
    {
        if
        (
            publicId == Guid.Empty
        )
        {
            return null;
        }

        return await _context
            .Set<ReceiptVoucher>()
            .AsNoTracking()
            .Where(x => !x.IsDeleted && x.PublicId == publicId)
            .Select(x => (long?)x.ReceiptVoucherId)
            .FirstOrDefaultAsync();
    }
}
