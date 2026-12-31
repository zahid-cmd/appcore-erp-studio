//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.VATManagement.VATBooksReturns;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.VATManagement.VATBooksReturns;
using AppCore.Domain.Platform.Accounting;

using PostingLedgerCodes =
    AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes;

using BranchEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using WingEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Wings;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.VATManagement.VATBooksReturns;


//===============================================================
// VAT Payment - Spare Parts & Lubricants (SP) / Accessories (AC)
// (hand-written, owner 2026-12-15; NO Code Sync)
//
// The sale (counter sale and workshop bill) credits the VAT on the
// value addition to VAT Payable - SP / AC and debits a shortfall
// to VAT Reimbursement - SP / AC, in the books of its branch.
// There is no chassis here : the VAT is paid by the BALANCE of the
// VAT Payable ledger of each branch.
//
// Pay    : one challan, an amount to pay and an amount to adjust
//   typed against each branch. A part payment is allowed : pay +
//   adjust <= the VAT Payable balance of the branch; adjust <= its
//   VAT Reimbursement balance. Paid by Cash or Bank only.
//     Payment Voucher (paid)        Dr VAT Payable (of the branch,
//                                   as its Associate Branch)
//                                   Cr Cash / Bank
//     Journal Voucher, one a branch Dr VAT Payable
//     (adjusted)                    Cr VAT Reimbursement
// Central : when the company has a Head Office (Corporate Office
//   branch, wing 00) VAT is paid from there only, for every branch
//   (all three types, MB too). Without one a branch pays its own.
// Cancel : the shared Cancel (the Payment Voucher and every Journal
//   Voucher of the challan are cancelled).
//
// Service charges (owner 2027-01-01) : the workshop bill carries
//   parts and service charges, and both are deposited by the same
//   challan. So the Spare Parts & Lubricants payment also pays the
//   balance of VAT Payable - Service Charges (VAT-SV) of each
//   branch : a second amount on the branch, in the same Payment
//   Voucher (Dr VAT Payable - Service Charges). Services carry no
//   input VAT : nothing is adjusted against it. The two ledgers
//   stay separate. VatChallanBranches.ServiceAmount keeps the
//   service part of the money paid.
//===============================================================

public partial class VatPaymentRepository
{
    private const string ProductSp = "SP";

    private const string ProductAc = "AC";

    // Service Cafe (owner 2026-12-23) : paid the same way
    private const string ProductCf = "CF";

    private DbSet<VatChallanBranches> ChallanBranches =>
        _context.Set<VatChallanBranches>();

    private sealed record PartsKind(string Type, string Name, string PurposePayable, string PurposeReimbursement, string Prefix);

    // the VAT on service charges : paid with the spare parts
    private const string PurposeService = "VAT-SV";

    // '' : the type has no service charges, the purpose has no
    // ledger, or it is the parts ledger itself (never counted twice)
    private string ServiceCodeOf(PartsKind kind, string payableCode)
    {
        if (kind.Type != ProductSp)
        {
            return string.Empty;
        }

        string code = PostingLedgerCodes.TryGet(_context, PurposeService);

        return string.Equals(code, payableCode, StringComparison.OrdinalIgnoreCase) ? string.Empty : code;
    }

    private static PartsKind KindOf(string? productType)
    {
        string type = (productType ?? string.Empty).Trim().ToUpperInvariant();

        return type switch
        {
            ProductSp => new PartsKind(ProductSp, "Spare Parts & Lubricants", "VAT-PAYABLE-SP", "VAT-REIMB-SP", "VP-SP-"),
            ProductAc => new PartsKind(ProductAc, "Accessories", "VAT-PAYABLE-AC", "VAT-REIMB-AC", "VP-AC-"),
            ProductCf => new PartsKind(ProductCf, "Service Cafe", "VAT-PAYABLE-CF", "VAT-REIMB-CF", "VP-CF-"),
            _ => throw new InvalidOperationException("Choose Spare Parts & Lubricants, Accessories or Service Cafe.")
        };
    }


    //===========================================================
    // Head Office : VAT is paid centrally (owner 2026-12-15)
    //===========================================================

    private sealed record HeadOffice(bool Exists, bool IsHeadOffice, long CompanyId, string Names);

    // WNG-<company>-00 : the Corporate Office wing
    private static bool IsCorporateWing(string? wingCode)
    {
        string[] parts = (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3 && int.TryParse(parts[2], out int number) && number == 0;
    }

    private async Task<HeadOffice> HeadOfficeAsync(long branchId)
    {
        var rows =
            await
            (
                from b in _context.Set<BranchEntity>().AsNoTracking()
                join w in _context.Set<WingEntity>().AsNoTracking() on b.WingId equals w.WingId
                where !b.IsDeleted
                select new { b.BranchId, b.BranchName, b.CompanyId, b.IsActive, w.WingCode }
            )
            .ToListAsync();

        var own = rows.FirstOrDefault(x => x.BranchId == branchId);

        if (own == null)
        {
            return new HeadOffice(false, false, 0, string.Empty);
        }

        List<string> offices =
            rows.Where(x => x.CompanyId == own.CompanyId && x.IsActive && IsCorporateWing(x.WingCode))
                .Select(x => x.BranchName)
                .ToList();

        return new HeadOffice(offices.Count > 0, IsCorporateWing(own.WingCode), own.CompanyId, string.Join(" / ", offices));
    }

    // '' : the branch can pay
    private static string HeadOfficeNote(HeadOffice head) =>
        head.Exists && !head.IsHeadOffice
            ? $"VAT is paid centrally from the Head Office ({head.Names}). Switch to that branch (top bar) to pay."
            : string.Empty;


    //===========================================================
    // Balances of a ledger, by branch (every posted entry,
    // reversals included)
    //===========================================================

    private async Task<Dictionary<long, decimal>> BalanceByBranchAsync(string ledgerCode, bool creditBalance)
    {
        if (ledgerCode.Length == 0)
        {
            return new Dictionary<long, decimal>();
        }

        string upper = ledgerCode.ToUpperInvariant();

        var rows =
            await _context.Set<VoucherEntries>().AsNoTracking()
                .Where(x => x.LedgerCode == ledgerCode || x.LedgerCode == upper)
                .GroupBy(x => x.BranchId)
                .Select(g => new { BranchId = g.Key, Debit = g.Sum(x => x.Debit), Credit = g.Sum(x => x.Credit) })
                .ToListAsync();

        return rows.ToDictionary(x => x.BranchId, x => Math.Round(creditBalance ? x.Credit - x.Debit : x.Debit - x.Credit, 2));
    }


    //===========================================================
    // Page
    //===========================================================

    public async Task<VatPartsPageDto> GetPartsPageAsync(string? productType, long branchId)
    {
        PartsKind kind = KindOf(productType);

        string payableCode = PostingLedgerCodes.TryGet(_context, kind.PurposePayable);

        string reimbursementCode = PostingLedgerCodes.TryGet(_context, kind.PurposeReimbursement);

        string serviceCode = ServiceCodeOf(kind, payableCode);

        Dictionary<string, VoucherLedgerDto> ledgers =
            await _ledgers.GetByCodesAsync(new[] { payableCode, reimbursementCode, serviceCode }.Where(x => x.Length > 0));

        string NameOf(string code) =>
            code.Length > 0 && ledgers.TryGetValue(code, out VoucherLedgerDto? ledger) ? ledger.LedgerName : string.Empty;

        HeadOffice head = await HeadOfficeAsync(branchId);

        Dictionary<long, string> branches =
            await _context.Set<BranchEntity>().AsNoTracking()
                .Where(x => x.CompanyId == head.CompanyId && !x.IsDeleted)
                .ToDictionaryAsync(x => x.BranchId, x => x.BranchName);

        Dictionary<long, decimal> payable = await BalanceByBranchAsync(payableCode, true);

        Dictionary<long, decimal> reimbursement = await BalanceByBranchAsync(reimbursementCode, false);

        Dictionary<long, decimal> service = await BalanceByBranchAsync(serviceCode, true);

        List<VatPartsBranchDto> rows =
            branches.Keys
                .Where(id => payable.GetValueOrDefault(id) != 0m || reimbursement.GetValueOrDefault(id) != 0m || service.GetValueOrDefault(id) != 0m)
                .Select(id => new VatPartsBranchDto
                {
                    BranchId = id,
                    BranchName = branches[id],
                    Payable = payable.GetValueOrDefault(id),
                    Reimbursement = reimbursement.GetValueOrDefault(id),
                    ServicePayable = service.GetValueOrDefault(id),
                    CanPay = (payable.GetValueOrDefault(id) > 0m || service.GetValueOrDefault(id) > 0m) && (head.Exists ? head.IsHeadOffice : id == branchId)
                })
                .OrderBy(x => x.BranchName)
                .ToList();

        //-------------------------------------------------------
        // The postings behind the balances (the latest 300)
        //-------------------------------------------------------

        List<string> codes =
            new[] { payableCode, reimbursementCode, serviceCode, payableCode.ToUpperInvariant(), reimbursementCode.ToUpperInvariant(), serviceCode.ToUpperInvariant() }
                .Where(x => x.Length > 0)
                .Distinct()
                .ToList();

        List<long> branchIds = branches.Keys.ToList();

        List<VoucherEntries> entries =
            codes.Count == 0
                ? new List<VoucherEntries>()
                : await _context.Set<VoucherEntries>().AsNoTracking()
                    .Where(x => codes.Contains(x.LedgerCode) && branchIds.Contains(x.BranchId))
                    .OrderByDescending(x => x.VoucherDate)
                    .ThenByDescending(x => x.VoucherEntryId)
                    .Take(300)
                    .ToListAsync();

        //-------------------------------------------------------
        // The challans of the type
        //-------------------------------------------------------

        List<VatChallans> challans =
            await Challans.AsNoTracking()
                .Where(x => x.ProductType == kind.Type)
                .OrderByDescending(x => x.ChallanDate)
                .ThenByDescending(x => x.VatChallanId)
                .ToListAsync();

        List<long> challanIds = challans.Select(x => x.VatChallanId).ToList();

        Dictionary<long, string> copies =
            await ChallanFiles.AsNoTracking()
                .Where(x => challanIds.Contains(x.VatChallanId))
                .ToDictionaryAsync(x => x.VatChallanId, x => x.FileName);

        ILookup<long, VatChallanBranches> paidFor =
            (await ChallanBranches.AsNoTracking()
                .Where(x => challanIds.Contains(x.VatChallanId))
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .ToLookup(x => x.VatChallanId);

        string setupNote =
            payableCode.Length == 0
                ? $"Posting Setup : choose the ledger of \"VAT Payable - {kind.Name}\" ({kind.PurposePayable}) before paying."
                : reimbursementCode.Length == 0
                    ? $"Posting Setup : \"VAT Reimbursement - {kind.Name}\" ({kind.PurposeReimbursement}) has no ledger : no adjustment is possible until it is chosen."
                    : string.Empty;

        if (setupNote.Length == 0 && kind.Type == ProductSp && serviceCode.Length == 0)
        {
            setupNote = $"Posting Setup : \"VAT - Service Charges\" ({PurposeService}) has no ledger of its own : the VAT on service charges cannot be paid here until it is chosen.";
        }

        return new VatPartsPageDto
        {
            ProductType = kind.Type,
            ProductName = kind.Name,
            Today = DateText(Today),
            BranchId = branchId,
            BranchName = branches.GetValueOrDefault(branchId, string.Empty),
            HeadOfficeExists = head.Exists,
            IsHeadOffice = head.IsHeadOffice,
            PayNote = HeadOfficeNote(head),
            PayableLedgerCode = payableCode,
            PayableLedgerName = NameOf(payableCode),
            ReimbursementLedgerCode = reimbursementCode,
            ReimbursementLedgerName = NameOf(reimbursementCode),
            WithService = kind.Type == ProductSp,
            ServiceLedgerCode = serviceCode,
            ServiceLedgerName = NameOf(serviceCode),
            SetupNote = setupNote,
            Branches = rows,
            Entries =
                entries.Select(x => new VatPartsEntryDto
                {
                    VoucherDate = DateText(x.VoucherDate),
                    VoucherNo = x.VoucherNo,
                    BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                    Ledger =
                        string.Equals(x.LedgerCode, payableCode, StringComparison.OrdinalIgnoreCase) ? "Payable"
                        : serviceCode.Length > 0 && string.Equals(x.LedgerCode, serviceCode, StringComparison.OrdinalIgnoreCase) ? "Service"
                        : "Reimbursement",
                    Narration = x.Narration,
                    Debit = x.Debit,
                    Credit = x.Credit
                }).ToList(),
            Challans =
                challans.Select(x => new VatChallanRowDto
                {
                    VatChallanId = x.VatChallanId,
                    PublicId = x.PublicId,
                    PaymentNo = x.PaymentNo,
                    ChallanNo = x.ChallanNo,
                    ChallanDate = DateText(x.ChallanDate),
                    BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                    ChassisCount = x.ChassisCount,
                    VatPayable = x.VatPayable,
                    Adjustment = x.Adjustment,
                    PaidAmount = x.PaidAmount,
                    PayMode = x.PayMode,
                    PayLedgerName = x.PayLedgerName,
                    BankReference = x.BankReference,
                    PaymentVoucherNo = x.PaymentVoucherNo,
                    JournalVoucherNo = x.JournalVoucherNo,
                    HasCopy = copies.ContainsKey(x.VatChallanId),
                    CopyFileName = copies.GetValueOrDefault(x.VatChallanId, string.Empty),
                    Status = x.Status,
                    CancelReason = x.CancelReason,
                    Narration = x.Narration,
                    BranchText = string.Join(", ", paidFor[x.VatChallanId].Select(b => $"{b.BranchName} {Money(b.VatPayable)}")),
                    BranchLines =
                        paidFor[x.VatChallanId]
                            .Select(b => new VatChallanBranchLineDto
                            {
                                BranchId = b.BranchId,
                                BranchName = b.BranchName,
                                VatPayable = b.VatPayable,
                                Adjustment = b.Adjustment,
                                PaidAmount = b.PaidAmount,
                                ServiceAmount = b.ServiceAmount
                            })
                            .ToList()
                }).ToList()
        };
    }


    //===========================================================
    // Pay
    //===========================================================

    public async Task<VatPaymentResultDto> PayPartsAsync(PayPartsVatDto dto, long branchId, long userId)
    {
        dto ??= new PayPartsVatDto();

        PartsKind kind = KindOf(dto.ProductType);

        if (branchId <= 0)
        {
            throw new InvalidOperationException("Choose your branch (top bar) before paying.");
        }

        HeadOffice head = await HeadOfficeAsync(branchId);

        string headOfficeNote = HeadOfficeNote(head);

        if (headOfficeNote.Length > 0)
        {
            throw new InvalidOperationException(headOfficeNote);
        }

        // (owner 2026-12-15) the challan comes after the money is
        // paid : '' = entered later from the Challans tab. The date
        // is the payment date (the date of the vouchers).
        string challanNo = Limit(dto.ChallanNo, 60);

        DateOnly challanDate = ParseDate(dto.ChallanDate, "Payment Date");

        if (challanDate > Today)
        {
            throw new InvalidOperationException("Payment Date cannot be in the future.");
        }

        List<PayPartsVatRowDto> typed =
            (dto.Rows ?? new List<PayPartsVatRowDto>())
                .Where(x => x.BranchId > 0 && (x.Pay != 0m || x.Adjust != 0m || x.ServicePay != 0m))
                .ToList();

        if (typed.Count == 0)
        {
            throw new InvalidOperationException("Type the amount to pay (or to adjust) against at least one branch.");
        }

        if (typed.Select(x => x.BranchId).Distinct().Count() != typed.Count)
        {
            throw new InvalidOperationException("A branch is on the payment twice.");
        }

        foreach (PayPartsVatRowDto row in typed)
        {
            if (row.Pay < 0m || row.Adjust < 0m || row.ServicePay < 0m
                || !Taka.IsWhole(row.Pay) || !Taka.IsWhole(row.Adjust) || !Taka.IsWhole(row.ServicePay))
            {
                throw new InvalidOperationException("Pay and Adjust must be 0 or more, in whole taka (no paisa).");
            }

            if (row.ServicePay > 0m && kind.Type != ProductSp)
            {
                throw new InvalidOperationException("The VAT on service charges is paid on the Spare Parts & Lubricants payment only.");
            }
        }

        // the service charges part of the money (SP only)
        decimal servicePaid = typed.Sum(x => x.ServicePay);

        // the whole money : parts + service charges
        decimal paid = typed.Sum(x => x.Pay) + servicePaid;

        decimal adjustment = typed.Sum(x => x.Adjust);

        decimal settled = paid + adjustment;

        string payableCode = PostingLedgerCodes.Get(_context, kind.PurposePayable);

        string serviceCode = ServiceCodeOf(kind, payableCode);

        if (servicePaid > 0m && serviceCode.Length == 0)
        {
            throw new InvalidOperationException(
                $"Posting Setup : choose the ledger of \"VAT - Service Charges\" ({PurposeService}) before paying the VAT on service charges.");
        }

        string reimbursementCode =
            adjustment > 0m
                ? PostingLedgerCodes.Get(_context, kind.PurposeReimbursement)
                : PostingLedgerCodes.TryGet(_context, kind.PurposeReimbursement);

        // the branches this branch may pay for
        Dictionary<long, string> allowed =
            head.IsHeadOffice
                ? (await _paymentVouchers.GetForBranchesAsync(branchId)).ToDictionary(x => x.BranchId, x => x.BranchName)
                : new Dictionary<long, string>();

        string ownName =
            await _context.Set<BranchEntity>().AsNoTracking()
                .Where(x => x.BranchId == branchId)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        allowed[branchId] = ownName;

        VatPaymentResultDto result = new();

        await InTransactionAsync(
            async () =>
            {
                await LockAsync();

                //===================================================
                // Each branch : pay + adjust <= its VAT payable;
                // adjust <= its VAT reimbursement
                //===================================================

                Dictionary<long, decimal> payable = await BalanceByBranchAsync(payableCode, true);

                Dictionary<long, decimal> reimbursement = await BalanceByBranchAsync(reimbursementCode, false);

                Dictionary<long, decimal> service = await BalanceByBranchAsync(serviceCode, true);

                foreach (PayPartsVatRowDto row in typed)
                {
                    if (!allowed.TryGetValue(row.BranchId, out string? name))
                    {
                        throw new InvalidOperationException(
                            head.IsHeadOffice
                                ? "A branch on the payment is not a branch of this company the Head Office pays for."
                                : "This branch can pay its own VAT only.");
                    }

                    decimal owed = Math.Max(0m, payable.GetValueOrDefault(row.BranchId));

                    if (row.Pay + row.Adjust > owed)
                    {
                        throw new InvalidOperationException(
                            $"{name} : pay {Money(row.Pay)} + adjust {Money(row.Adjust)} is more than its VAT payable ({Money(owed)}).");
                    }

                    decimal open = Math.Max(0m, reimbursement.GetValueOrDefault(row.BranchId));

                    if (row.Adjust > open)
                    {
                        throw new InvalidOperationException(
                            $"{name} : the adjustment ({Money(row.Adjust)}) is more than its open VAT Reimbursement balance ({Money(open)}).");
                    }

                    decimal serviceOwed = Math.Max(0m, service.GetValueOrDefault(row.BranchId));

                    if (row.ServicePay > serviceOwed)
                    {
                        throw new InvalidOperationException(
                            $"{name} : service charges {Money(row.ServicePay)} is more than its VAT payable on service charges ({Money(serviceOwed)}).");
                    }
                }

                //===================================================
                // Payment Desk : Cash / Bank only, one mode
                //===================================================

                List<PaymentVoucherCreditDto> credits =
                    paid > 0m
                        ? (dto.Credits ?? new List<PaymentVoucherCreditDto>())
                        : new List<PaymentVoucherCreditDto>();

                string payMode = ModeAdjusted;

                string payLedgerCode = string.Empty;

                string payLedgerName = string.Empty;

                string bankReference = string.Empty;

                if (paid > 0m)
                {
                    if (credits.Count == 0)
                    {
                        throw new InvalidOperationException($"Add the payment of {Money(paid)} (Cash or Bank).");
                    }

                    foreach (PaymentVoucherCreditDto credit in credits)
                    {
                        string mode = (credit.Mode ?? string.Empty).Trim();

                        if (!string.Equals(mode, ModeCash, StringComparison.OrdinalIgnoreCase)
                            && !string.Equals(mode, ModeBank, StringComparison.OrdinalIgnoreCase))
                        {
                            throw new InvalidOperationException(
                                "VAT is paid by Cash (deposited at the bank) or Bank (online challan) only : never cheque, MFS, POS or EMI.");
                        }

                        credit.Mode = string.Equals(mode, ModeCash, StringComparison.OrdinalIgnoreCase) ? ModeCash : ModeBank;

                        credit.ShortNotes = Limit($"Challan {challanNo}", 250);

                        credit.CheckNo = string.Empty;
                        credit.CheckDate = string.Empty;
                        credit.PayeeName = string.Empty;
                        credit.PayeeAccount = string.Empty;
                        credit.ChargePercent = 0m;
                        credit.ChargeAmount = 0m;
                        credit.ChargeBorneBy = string.Empty;

                        if (credit.Mode == ModeCash)
                        {
                            credit.TransactionRef = string.Empty;
                        }
                    }

                    if (credits.Select(x => x.Mode).Distinct().Count() > 1)
                    {
                        throw new InvalidOperationException("One payment mode per challan : Cash or Bank.");
                    }

                    decimal desk = credits.Sum(x => x.Amount);

                    if (desk != paid)
                    {
                        throw new InvalidOperationException(
                            $"The payment ({Money(desk)}) must equal the amount to pay ({Money(paid)}).");
                    }

                    payMode = credits[0].Mode;

                    List<string> payCodes =
                        credits.Select(x => (x.LedgerCode ?? string.Empty).Trim()).Distinct().ToList();

                    Dictionary<string, VoucherLedgerDto> accounts = await _ledgers.GetByCodesAsync(payCodes);

                    payLedgerCode = Limit(string.Join(", ", payCodes), 40);

                    payLedgerName =
                        Limit(string.Join(", ", payCodes.Select(c => accounts.TryGetValue(c, out VoucherLedgerDto? a) ? a.LedgerName : c)), 250);

                    bankReference =
                        Limit(string.Join(", ", credits.Select(x => (x.TransactionRef ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct()), 100);
                }

                //===================================================
                // Challan No : one live challan per number
                //===================================================

                string challanKey = challanNo.ToLowerInvariant();

                if (challanNo.Length > 0 && await Challans.AsNoTracking().AnyAsync(x => x.Status == Paid && x.ChallanNo.ToLower() == challanKey))
                {
                    throw new InvalidOperationException($"Challan No {challanNo} is already on another VAT payment.");
                }

                string paymentNo = await NextPaymentNoAsync(branchId, challanDate);

                string branchText =
                    typed.Count <= 3
                        ? string.Join(", ", typed.Select(x => allowed[x.BranchId]))
                        : $"{string.Join(", ", typed.Take(2).Select(x => allowed[x.BranchId]))} + {typed.Count - 2} more";

                string narration =
                    string.IsNullOrWhiteSpace(dto.Narration)
                        ? $"VAT payment {paymentNo} ({kind.Name}) : {ChallanText(challanNo)}, paid {challanDate:dd-MMM-yyyy}, {branchText}, VAT payable {Money(settled)}"
                          + (servicePaid > 0m ? $" (service charges {Money(servicePaid)})" : string.Empty)
                          + (adjustment > 0m ? $", adjusted {Money(adjustment)} from VAT Reimbursement" : string.Empty)
                          + (paid > 0m ? $", paid {Money(paid)} by {payMode}" : string.Empty)
                        : dto.Narration.Trim();

                narration = Limit(narration, 500);

                //===================================================
                // Vouchers (same transaction)
                //===================================================

                PaymentVoucherSavedDto? payment = null;

                if (paid > 0m)
                {
                    payment =
                        await _paymentVouchers.CreatePostedAsync(
                            new CreatePaymentVoucherDto
                            {
                                VoucherDate = DateText(challanDate),
                                BranchId = branchId,
                                Narration = narration,
                                Debits =
                                    typed.Where(x => x.Pay > 0m)
                                        .Select(x => new PaymentVoucherDebitDto
                                        {
                                            LedgerType = LedgerTypeGeneral,
                                            LedgerCode = payableCode,
                                            Amount = x.Pay,
                                            ShortNotes = Limit($"{paymentNo} Challan {challanNo} : {allowed[x.BranchId]}", 250),
                                            // (the Head Office pays for the branch : the
                                            // debit lands in the books of that branch)
                                            ForBranchId = x.BranchId != branchId ? x.BranchId : null,
                                            ForBranchName = x.BranchId != branchId ? allowed[x.BranchId] : string.Empty
                                        })
                                        // the service charges of the branch : its own ledger
                                        .Concat(
                                            typed.Where(x => x.ServicePay > 0m)
                                                .Select(x => new PaymentVoucherDebitDto
                                                {
                                                    LedgerType = LedgerTypeGeneral,
                                                    LedgerCode = serviceCode,
                                                    Amount = x.ServicePay,
                                                    ShortNotes = Limit($"{paymentNo} Challan {challanNo} : service charges, {allowed[x.BranchId]}", 250),
                                                    ForBranchId = x.BranchId != branchId ? x.BranchId : null,
                                                    ForBranchName = x.BranchId != branchId ? allowed[x.BranchId] : string.Empty
                                                }))
                                        .ToList(),
                                Credits = credits
                            },
                            SourceType,
                            paymentNo,
                            userId);
                }

                var journals = new Dictionary<long, JournalVoucherSavedDto>();

                foreach (PayPartsVatRowDto row in typed.Where(x => x.Adjust > 0m))
                {
                    string notes = Limit($"{paymentNo} Challan {challanNo} : adjustment, {allowed[row.BranchId]}", 250);

                    journals[row.BranchId] =
                        await _journalVouchers.CreatePostedAsync(
                            new CreateJournalVoucherDto
                            {
                                VoucherDate = DateText(challanDate),
                                // (both sides in the books of the branch)
                                BranchId = row.BranchId,
                                Narration = narration,
                                Lines =
                                    new List<JournalVoucherLineDto>
                                    {
                                        new JournalVoucherLineDto
                                        {
                                            Side = "Debit",
                                            GroupNo = 1,
                                            LedgerType = LedgerTypeGeneral,
                                            LedgerCode = payableCode,
                                            Amount = row.Adjust,
                                            ShortNotes = notes
                                        },
                                        new JournalVoucherLineDto
                                        {
                                            Side = "Credit",
                                            GroupNo = 1,
                                            LedgerType = LedgerTypeGeneral,
                                            LedgerCode = reimbursementCode,
                                            Amount = row.Adjust,
                                            ShortNotes = notes
                                        }
                                    }
                            },
                            Limit($"{SourceType} {paymentNo}", 100),
                            userId);
                }

                //===================================================
                // Challan + its branches
                //===================================================

                string journalNos =
                    journals.Count == 0
                        ? string.Empty
                        : journals.Count == 1
                            ? journals.Values.First().VoucherNo
                            : $"{journals.Values.First().VoucherNo} + {journals.Count - 1} more";

                VatChallans challan =
                    new()
                    {
                        PaymentNo = paymentNo,
                        ProductType = kind.Type,
                        ChallanNo = challanNo,
                        ChallanDate = challanDate,
                        BranchId = branchId,
                        ChassisCount = typed.Count,
                        VatPayable = settled,
                        Adjustment = adjustment,
                        PaidAmount = paid,
                        PayMode = payMode,
                        PayLedgerCode = payLedgerCode,
                        PayLedgerName = payLedgerName,
                        BankReference = bankReference,
                        PayableLedgerCode = Limit(payableCode, 40),
                        ReimbursementLedgerCode = Limit(adjustment > 0m ? reimbursementCode : string.Empty, 40),
                        Narration = narration,
                        PaymentVoucherId = payment?.PaymentVoucherId,
                        PaymentVoucherNo = Limit(payment?.VoucherNo, 50),
                        // (the Journal Vouchers are kept on the branches)
                        JournalVoucherId = null,
                        JournalVoucherNo = Limit(journalNos, 50),
                        Status = Paid,
                        CreatedBy = userId,
                        CreatedDate = DateTime.UtcNow
                    };

                Challans.Add(challan);

                await _context.SaveChangesAsync();

                int lineNo = 0;

                foreach (PayPartsVatRowDto row in typed)
                {
                    journals.TryGetValue(row.BranchId, out JournalVoucherSavedDto? journal);

                    ChallanBranches.Add(
                        new VatChallanBranches
                        {
                            VatChallanId = challan.VatChallanId,
                            LineNo = ++lineNo,
                            BranchId = row.BranchId,
                            BranchName = Limit(allowed[row.BranchId], 200),
                            VatPayable = row.Pay + row.ServicePay + row.Adjust,
                            Adjustment = row.Adjust,
                            PaidAmount = row.Pay + row.ServicePay,
                            ServiceAmount = row.ServicePay,
                            JournalVoucherId = journal?.JournalVoucherId,
                            JournalVoucherNo = Limit(journal?.VoucherNo, 50)
                        });
                }

                string vouchers =
                    string.Join(" + ", new[] { payment?.VoucherNo }.Concat(journals.Values.Select(x => x.VoucherNo)).Where(x => !string.IsNullOrEmpty(x)));

                AddHistory(challan.VatChallanId, "Create", "VAT Paid",
                    $"{paymentNo} ({kind.Name}) : {ChallanText(challanNo)} ({challanDate:dd-MMM-yyyy}), {branchText}, VAT payable {Money(settled)}, adjustment {Money(adjustment)}, paid {Money(paid)}{(servicePaid > 0m ? $" (service charges {Money(servicePaid)})" : string.Empty)}. Vouchers : {vouchers}.",
                    userId);

                try
                {
                    await _context.SaveChangesAsync();
                }
                catch (DbUpdateException ex) when (ex.GetBaseException().Message.Contains("UX_VatChallan", StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidOperationException("The challan number is already on another VAT payment. Refresh the page and try again.");
                }

                result.PublicId = challan.PublicId;
                result.PaymentNo = paymentNo;
                result.ChallanNo = challanNo;
                result.ChassisCount = typed.Count;
                result.VatPayable = settled;
                result.Adjustment = adjustment;
                result.PaidAmount = paid;
                result.PaymentVoucherNo = challan.PaymentVoucherNo;
                result.JournalVoucherNo = challan.JournalVoucherNo;
            });

        return result;
    }
}
