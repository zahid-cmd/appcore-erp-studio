//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.EmiManagement.InHouseEmi;
using AppCore.Application.Platform.Accounting;

using AppCore.Domain.Common;
using AppCore.Domain.Entities.EmiManagement.InHouseEmi;

using AppCore.Infrastructure.Persistence;

using JournalVoucherEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.JournalVoucher;

using ReceiptVoucherEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.ReceiptVoucher;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi;

//===============================================================
// EMI Collections Repository (2026-11-24, In-House EMI step 3)
//
// One collection = one EMI agreement. The amount goes to the
// oldest unpaid instalment first, interest before principal.
//
//   Save    a Receipt Voucher is made and posted; its number is
//           the collection's number :
//             Dr  the Cash / Bank / MFS rows of the page
//             Cr  the customer's receivable ledger (principal)
//             Cr  EMI Interest Income (interest; the ledger of
//                 Posting Setup purpose EMI-INTEREST-INCOME)
//             Cr  EMI Penalty Income (the late penalty;
//                 EMI-PENALTY-INCOME)
//           The instalments and the agreement get what was paid;
//           an agreement with nothing left is Closed.
//   Cancel  the Receipt Voucher is cancelled, the instalments
//           give the money back, a Closed agreement is Active
//           again.
//   Delete  a cancelled collection leaves the list; Restore
//           brings the last one back.
//
// The late penalty (step 4) : by the agreement's rule, as of the
// collection date, for the instalments the amount reaches
// (EmiAgreementWriter.Penalty). The page sends what is taken : 0
// (waived) up to that penalty. A waived penalty is not kept as a
// due.
//
// Close Early (step 5) : the collection pays everything that is
// left. The interest of the instalments already due and of the
// running month (the first one not due yet) is paid in full; the
// interest of the later months is rebated by the agreement's
// RebatePercent (the instalment's Interest and the agreement's
// InterestTotal go down; the line keeps the Rebate, given back
// when the collection is cancelled).
//===============================================================

public class EmiCollectionsRepository
    : IEmiCollectionsRepository
{
    public const string HistoryModule = "EMI Management";

    public const string HistoryEntity = "EmiCollections";

    // The payment modes of a collection (the Payment Desk)
    private static readonly string[] DeskModes = { "Cash", "Bank", "MFS" };

    private const string LedgerTypeCustomer = "Customer";

    private const string LedgerTypeGeneral = "General Ledger";

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numbers;

    private readonly IVoucherLedgerRepository _ledgers;

    private readonly IReceiptVoucherRepository _receipts;

    private readonly IJournalVoucherRepository _journals;

    private readonly IPostingLedgerService _postingLedgers;

    public EmiCollectionsRepository(
        AppDbContext context,
        IVoucherNumberService numbers,
        IVoucherLedgerRepository ledgers,
        IReceiptVoucherRepository receipts,
        IJournalVoucherRepository journals,
        IPostingLedgerService postingLedgers)
    {
        _context = context;
        _numbers = numbers;
        _ledgers = ledgers;
        _receipts = receipts;
        _journals = journals;
        _postingLedgers = postingLedgers;
    }

    private DbSet<EmiCollections> Collections => _context.Set<EmiCollections>();

    private DbSet<EmiCollectionLines> Lines => _context.Set<EmiCollectionLines>();

    private DbSet<EmiAgreements> Agreements => _context.Set<EmiAgreements>();

    // A bike sale's EMI is collected only once the bike is delivered
    // (owner 2026-11-27) : the invoices with a delivered bike
    private async Task<HashSet<long>> DeliveredInvoiceIdsAsync(IEnumerable<long> invoiceIds)
    {
        List<long> ids = invoiceIds.Distinct().ToList();

        if (ids.Count == 0)
        {
            return new HashSet<long>();
        }

        List<long> delivered =
            await _context.Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.BikeDeliveries>().AsNoTracking()
                .Where(d => !d.IsDeleted && d.Status == "Delivered" && ids.Contains(d.SalesInvoiceId))
                .Select(d => d.SalesInvoiceId)
                .Distinct()
                .ToListAsync();

        return delivered.ToHashSet();
    }

    private static bool IsBikeSale(EmiAgreements a) =>
        string.Equals(a.InvoicePageType, "MB", StringComparison.OrdinalIgnoreCase);

    private DbSet<EmiAgreementInstalments> Instalments => _context.Set<EmiAgreementInstalments>();

    //===========================================================
    // Helpers
    //===========================================================

    private static string Money(decimal value) => value.ToString("#,0.00", CultureInfo.InvariantCulture);

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    // The business date (Bangladesh time)
    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Limit(string? text, int length)
    {
        string value = (text ?? string.Empty).Trim();

        return value.Length > length ? value.Substring(0, length) : value;
    }

    private static decimal InterestDue(EmiAgreementInstalments x) => Math.Max(0m, x.Interest - x.InterestPaid);

    private static decimal PrincipalDue(EmiAgreementInstalments x) => Math.Max(0m, x.Principal - x.PrincipalPaid);

    private static bool IsOpen(EmiAgreementInstalments x) =>
        x.Status != EmiAgreementWriter.InstalmentCancelled
        && InterestDue(x) + PrincipalDue(x) > 0m;

    // Due / Partly Paid / Paid, from what is paid
    private static void SetStatus(EmiAgreementInstalments x, DateOnly? paidOn)
    {
        decimal paid = x.PrincipalPaid + x.InterestPaid;

        if (InterestDue(x) + PrincipalDue(x) <= 0m)
        {
            x.Status = EmiAgreementWriter.InstalmentPaid;
            x.PaidDate ??= paidOn;
        }
        else
        {
            x.Status = paid > 0m ? EmiAgreementWriter.InstalmentPartlyPaid : EmiAgreementWriter.InstalmentDue;
            x.PaidDate = null;
        }
    }

    private void AddHistory(long id, string type, string title, string description, long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = HistoryEntity,
                EntityId = id,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = Limit(description, 1000),
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }

    private static EmiCollectionDto ToDto(EmiCollections x, IEnumerable<EmiCollectionLines> lines)
    {
        List<EmiCollectionLineDto> rows =
            lines.OrderBy(l => l.InstalmentNo)
                .Select(l => new EmiCollectionLineDto
                {
                    InstalmentNo = l.InstalmentNo,
                    DueDate = Day(l.DueDate),
                    Principal = l.Principal,
                    Interest = l.Interest,
                    Penalty = l.Penalty,
                    Rebate = l.Rebate,
                    Amount = l.Principal + l.Interest + l.Penalty
                })
                .ToList();

        return new EmiCollectionDto
        {
            PublicId = x.PublicId,
            CollectionNo = x.CollectionNo,
            CollectionDate = Day(x.CollectionDate),
            AgreementNo = x.AgreementNo,
            InvoiceNo = x.InvoiceNo,
            CustomerCode = x.CustomerCode,
            CustomerName = x.CustomerName,
            Principal = x.Principal,
            Interest = x.Interest,
            Penalty = x.Penalty,
            Amount = x.Amount,
            IsEarlyClose = x.IsEarlyClose,
            Rebate = x.Rebate,
            ReceivedIn = x.ReceivedIn,
            Remarks = x.Remarks,
            IsCancelled = x.IsCancelled,
            CancelReason = x.CancelReason,
            InstalmentNos = string.Join(", ", rows.Select(l => l.InstalmentNo)),
            Lines = rows
        };
    }

    //===========================================================
    // The page : the collections and the running agreements
    //===========================================================

    public async Task<EmiCollectionsPageDto> GetPageAsync()
    {
        List<EmiCollections> collections =
            await Collections.AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.EmiCollectionId)
                .ToListAsync();

        List<long> collectionIds = collections.Select(x => x.EmiCollectionId).ToList();

        ILookup<long, EmiCollectionLines> lines =
            (await Lines.AsNoTracking()
                .Where(x => collectionIds.Contains(x.EmiCollectionId))
                .ToListAsync())
            .ToLookup(x => x.EmiCollectionId);

        List<EmiAgreements> agreements =
            await Agreements.AsNoTracking()
                .Where(x => x.Status == EmiAgreementWriter.StatusActive)
                .OrderBy(x => x.AgreementNo)
                .ToListAsync();

        // (a bike not delivered yet : its agreement is not offered)
        HashSet<long> deliveredInvoices =
            await DeliveredInvoiceIdsAsync(agreements.Where(IsBikeSale).Select(x => x.InvoiceId));

        agreements = agreements.Where(x => !IsBikeSale(x) || deliveredInvoices.Contains(x.InvoiceId)).ToList();

        List<long> agreementIds = agreements.Select(x => x.EmiAgreementId).ToList();

        ILookup<long, EmiAgreementInstalments> instalments =
            (await Instalments.AsNoTracking()
                .Where(x => agreementIds.Contains(x.EmiAgreementId))
                .ToListAsync())
            .ToLookup(x => x.EmiAgreementId);

        DateOnly today = Today();

        List<EmiCollectionAgreementDto> running = new();

        foreach (EmiAgreements a in agreements)
        {
            List<EmiCollectionOpenInstalmentDto> open =
                instalments[a.EmiAgreementId]
                    .Where(IsOpen)
                    .OrderBy(x => x.InstalmentNo)
                    .Select(x => new EmiCollectionOpenInstalmentDto
                    {
                        InstalmentNo = x.InstalmentNo,
                        DueDate = Day(x.DueDate),
                        InterestDue = InterestDue(x),
                        PrincipalDue = PrincipalDue(x),
                        Balance = InterestDue(x) + PrincipalDue(x),
                        PenaltyPaid = x.PenaltyPaid,
                        DaysLate = x.DueDate < today ? today.DayNumber - x.DueDate.DayNumber : 0
                    })
                    .ToList();

            if (open.Count == 0)
            {
                continue;
            }

            running.Add(
                new EmiCollectionAgreementDto
                {
                    PublicId = a.PublicId,
                    AgreementNo = a.AgreementNo,
                    AgreementDate = Day(a.AgreementDate),
                    InvoiceNo = a.InvoiceNo,
                    CustomerCode = a.CustomerCode,
                    CustomerName = a.CustomerName,
                    CustomerPhone = a.CustomerPhone,
                    PlanName = a.PlanName,
                    PenaltyType = a.PenaltyType,
                    PenaltyValue = a.PenaltyValue,
                    GraceDays = a.GraceDays,
                    RebatePercent = a.RebatePercent,
                    InstalmentAmount = a.InstalmentAmount,
                    Balance = open.Sum(x => x.Balance),
                    DueNow = open.Where(x => string.CompareOrdinal(x.DueDate, Day(today)) <= 0).Sum(x => x.Balance),
                    Instalments = open
                });
        }

        return new EmiCollectionsPageDto
        {
            Today = Day(today),
            Collections = collections.Select(x => ToDto(x, lines[x.EmiCollectionId])).ToList(),
            Agreements = running
        };
    }

    public async Task<EmiCollectionDto> GetAsync(Guid publicId)
    {
        EmiCollections collection =
            await Collections.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The collection was not found.");

        List<EmiCollectionLines> lines =
            await Lines.AsNoTracking()
                .Where(x => x.EmiCollectionId == collection.EmiCollectionId)
                .ToListAsync();

        return ToDto(collection, lines);
    }

    public async Task<string> PeekNoAsync(string date, long branchId)
    {
        if (!DateOnly.TryParseExact((date ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly day))
        {
            return string.Empty;
        }

        try
        {
            return (await _numbers.PeekAsync(AppCore.Domain.Platform.Accounting.VoucherTypes.Receipt, branchId, day)).VoucherNo;
        }
        catch (InvalidOperationException)
        {
            // no open financial year for the date : said on save
            return string.Empty;
        }
    }

    //===========================================================
    // Save : posted at once
    //===========================================================

    public async Task<EmiCollectionDto> CreateAsync(SaveEmiCollectionDto dto, long branchId, long userId)
    {
        if (dto == null)
        {
            throw new InvalidOperationException("Nothing to save.");
        }

        if (!DateOnly.TryParseExact((dto.CollectionDate ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException("Collection date is required.");
        }

        if (date > Today())
        {
            throw new InvalidOperationException("The collection date cannot be in the future.");
        }

        decimal amount = decimal.Round(dto.Amount, 0);

        if (amount <= 0m || amount != dto.Amount)
        {
            throw new InvalidOperationException("The amount must be more than 0, in whole taka (no paisa).");
        }

        decimal penaltyTaken = decimal.Round(dto.Penalty, 0);

        if (penaltyTaken < 0m || penaltyTaken != dto.Penalty)
        {
            throw new InvalidOperationException("The late penalty cannot be less than 0, in whole taka (no paisa).");
        }

        //-------------------------------------------------------
        // How the money came
        //-------------------------------------------------------

        List<ReceiptVoucherDebitDto> debits =
            (dto.Debits ?? new List<ReceiptVoucherDebitDto>()).Where(x => x != null && x.Amount > 0).ToList();

        if (debits.Count == 0)
        {
            throw new InvalidOperationException("Add how the money was received : Cash, Bank or MFS.");
        }

        ReceiptVoucherDebitDto? other =
            debits.FirstOrDefault(x => !DeskModes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

        if (other != null)
        {
            throw new InvalidOperationException($"'{other.Mode}' is not a payment mode of an EMI collection : Cash, Bank or MFS.");
        }

        decimal money = debits.Sum(x => decimal.Round(x.Amount, 2));

        if (money != amount + penaltyTaken)
        {
            throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; the collection is Tk {Money(amount + penaltyTaken)}.");
        }

        // (each account is checked by the Receipt Voucher)
        Dictionary<string, VoucherLedgerDto> found =
            await _ledgers.GetByCodesAsync(debits.Select(x => (x.LedgerCode ?? string.Empty).Trim()).Distinct().ToArray());

        string NameOfLedger(string code) =>
            found.Values.FirstOrDefault(x => string.Equals(x.LedgerCode, code, StringComparison.OrdinalIgnoreCase))?.LedgerName ?? code;

        string receivedIn =
            string.Join(", ", debits.Select(x => NameOfLedger((x.LedgerCode ?? string.Empty).Trim())).Distinct());

        await using var transaction = await _context.Database.BeginTransactionAsync();

        //-------------------------------------------------------
        // The agreement and its instalments
        //-------------------------------------------------------

        EmiAgreements agreement =
            await Agreements.FirstOrDefaultAsync(x => x.PublicId == dto.AgreementPublicId)
            ?? throw new InvalidOperationException("Choose the EMI agreement.");

        if (agreement.Status != EmiAgreementWriter.StatusActive)
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} is {agreement.Status} : nothing can be collected on it.");
        }

        if (IsBikeSale(agreement) && !(await DeliveredInvoiceIdsAsync(new[] { agreement.InvoiceId })).Contains(agreement.InvoiceId))
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} : the bike of invoice {agreement.InvoiceNo} is not delivered yet. Its EMI is collected after the delivery.");
        }

        if (date < agreement.AgreementDate)
        {
            throw new InvalidOperationException($"The collection date cannot be before the agreement ({agreement.AgreementDate:dd-MMM-yyyy}).");
        }

        if (string.IsNullOrWhiteSpace(agreement.ReceivableLedgerCode))
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} : the customer {agreement.CustomerName} has no receivable ledger.");
        }

        List<EmiAgreementInstalments> rows =
            await Instalments
                .Where(x => x.EmiAgreementId == agreement.EmiAgreementId)
                .OrderBy(x => x.InstalmentNo)
                .ToListAsync();

        List<EmiAgreementInstalments> open = rows.Where(IsOpen).ToList();

        //-------------------------------------------------------
        // Close Early : the rebate on the interest of the later
        // months (after the running month)
        //-------------------------------------------------------

        Dictionary<long, decimal> rebates = new();

        decimal rebateTotal = 0m;

        if (dto.EarlyClose)
        {
            bool running = false;

            foreach (EmiAgreementInstalments row in open)
            {
                if (row.DueDate <= date)
                {
                    continue;
                }

                // (the first one not due yet : its interest in full)
                if (!running)
                {
                    running = true;
                    continue;
                }

                decimal rebate =
                    Math.Floor(decimal.Round(InterestDue(row) * Math.Clamp(agreement.RebatePercent, 0m, 100m) / 100m, 2, MidpointRounding.AwayFromZero)); // whole taka, no paisa : rounded down, so what is paid stays whole (owner 2026-11-26)

                if (rebate > 0m)
                {
                    row.Interest -= rebate;
                    row.Amount -= rebate;

                    rebates[row.EmiAgreementInstalmentId] = rebate;
                    rebateTotal += rebate;
                }
            }
        }

        decimal balance = open.Sum(x => InterestDue(x) + PrincipalDue(x));

        if (dto.EarlyClose && amount != balance)
        {
            throw new InvalidOperationException($"To close {agreement.AgreementNo} early on {date:dd-MMM-yyyy}, Tk {Money(balance)} is to be paid (interest rebate Tk {Money(rebateTotal)}).");
        }

        if (amount > balance)
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} has only Tk {Money(balance)} left to collect.");
        }

        //-------------------------------------------------------
        // Oldest instalment first; interest before principal
        //-------------------------------------------------------

        List<EmiCollectionLines> lines = new();

        decimal left = amount;

        // the late penalty of the instalments the amount reaches
        decimal penaltyLeft = penaltyTaken;
        decimal penaltyMost = 0m;

        foreach (EmiAgreementInstalments row in open)
        {
            rebates.TryGetValue(row.EmiAgreementInstalmentId, out decimal rebate);

            if (left <= 0m && rebate <= 0m)
            {
                continue;
            }

            decimal penaltyDue =
                Math.Max(
                    0m,
                    EmiAgreementWriter.Penalty(
                        agreement.PenaltyType, agreement.PenaltyValue, agreement.GraceDays,
                        row.DueDate, date, InterestDue(row) + PrincipalDue(row))
                    - row.PenaltyPaid);

            decimal penalty = Math.Min(penaltyLeft, penaltyDue);

            penaltyMost += penaltyDue;
            penaltyLeft -= penalty;
            row.PenaltyPaid += penalty;

            decimal interest = Math.Min(left, InterestDue(row));
            left -= interest;

            decimal principal = Math.Min(left, PrincipalDue(row));
            left -= principal;

            row.InterestPaid += interest;
            row.PrincipalPaid += principal;

            SetStatus(row, date);

            lines.Add(
                new EmiCollectionLines
                {
                    EmiAgreementInstalmentId = row.EmiAgreementInstalmentId,
                    InstalmentNo = row.InstalmentNo,
                    DueDate = row.DueDate,
                    Principal = principal,
                    Interest = interest,
                    Penalty = penalty,
                    Rebate = rebate
                });
        }

        if (penaltyLeft > 0m)
        {
            throw new InvalidOperationException(
                penaltyMost > 0m
                    ? $"The late penalty of these installments is Tk {Money(penaltyMost)} on {date:dd-MMM-yyyy} : Tk {Money(penaltyTaken)} is more than that."
                    : $"These installments have no late penalty on {date:dd-MMM-yyyy}.");
        }

        decimal principalTotal = lines.Sum(x => x.Principal);
        decimal interestTotal = lines.Sum(x => x.Interest);

        string instalmentNos = string.Join(", ", lines.Select(x => x.InstalmentNo));

        //-------------------------------------------------------
        // The Receipt Voucher : its number is the collection's
        //-------------------------------------------------------

        string against =
            Limit($"EMI installment {instalmentNos} of {agreement.AgreementNo}, invoice {agreement.InvoiceNo}", 250);

        //-------------------------------------------------------
        // The interest and the late penalty are charged to the
        // customer first (Journal Voucher : Dr Customer / Cr EMI
        // Interest Income / Cr EMI Penalty Income). A Receipt
        // Voucher takes one ledger type only, so the receipt then
        // credits the customer with all that is received
        // (owner 2026-11-25 : two vouchers).
        //-------------------------------------------------------

        string customerLedger =
            agreement.ReceivableLedgerCode.Trim();

        decimal charged =
            interestTotal + penaltyTaken;

        string chargeVoucherNo =
            string.Empty;

        if (charged > 0m)
        {
            string chargeOf =
                penaltyTaken > 0m && interestTotal > 0m ? "EMI interest and late penalty"
                : penaltyTaken > 0m ? "EMI late penalty"
                : "EMI interest";

            List<JournalVoucherLineDto> chargeRows =
                new()
                {
                    new JournalVoucherLineDto
                    {
                        Side = "Debit",
                        GroupNo = 1,
                        LedgerType = LedgerTypeCustomer,
                        LedgerCode = customerLedger,
                        Amount = charged,
                        ShortNotes = Limit($"{chargeOf} : {against}", 250)
                    }
                };

            if (interestTotal > 0m)
            {
                // (Posting Setup : EMI Interest Income)
                VoucherLedgerDto income =
                    await _postingLedgers.GetLedgerAsync(PostingPurposes.EmiInterestIncome);

                chargeRows.Add(
                    new JournalVoucherLineDto
                    {
                        Side = "Credit",
                        GroupNo = 1,
                        LedgerType = LedgerTypeGeneral,
                        LedgerCode = income.LedgerCode.Trim(),
                        Amount = interestTotal,
                        ShortNotes = Limit($"EMI interest : {against}", 250)
                    });
            }

            if (penaltyTaken > 0m)
            {
                // (Posting Setup : EMI Penalty Income)
                VoucherLedgerDto penaltyIncome =
                    await _postingLedgers.GetLedgerAsync(PostingPurposes.EmiPenaltyIncome);

                chargeRows.Add(
                    new JournalVoucherLineDto
                    {
                        Side = "Credit",
                        GroupNo = 1,
                        LedgerType = LedgerTypeGeneral,
                        LedgerCode = penaltyIncome.LedgerCode.Trim(),
                        Amount = penaltyTaken,
                        ShortNotes = Limit($"EMI late penalty : {against}", 250)
                    });
            }

            JournalVoucherSavedDto charge =
                await _journals.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = branchId,
                        Narration = Limit($"{chargeOf} charged to {agreement.CustomerName} : Tk {Money(charged)}, installment {instalmentNos} of {agreement.AgreementNo} (invoice {agreement.InvoiceNo})", 500),
                        // the income ledgers come from Posting Setup
                        AllowAutoLedgers = true,
                        Lines = chargeRows
                    },
                    Limit(agreement.AgreementNo, 100),
                    userId);

            chargeVoucherNo = charge.VoucherNo;
        }

        List<ReceiptVoucherCreditDto> credits =
            new()
            {
                new ReceiptVoucherCreditDto
                {
                    LedgerType = LedgerTypeCustomer,
                    LedgerCode = customerLedger,
                    Amount = principalTotal + charged,
                    ShortNotes = against
                }
            };

        foreach (ReceiptVoucherDebitDto row in debits)
        {
            if (string.IsNullOrWhiteSpace(row.ShortNotes))
            {
                row.ShortNotes = against;
            }
        }

        ReceiptVoucherSavedDto receipt =
            await _receipts.CreatePostedAsync(
                new CreateReceiptVoucherDto
                {
                    VoucherDate = Day(date),
                    BranchId = branchId,
                    Narration = Limit($"EMI collection from {agreement.CustomerName} : Tk {Money(amount + penaltyTaken)}{(penaltyTaken > 0m ? $" (late penalty Tk {Money(penaltyTaken)})" : string.Empty)}, installment {instalmentNos} of {agreement.AgreementNo} (invoice {agreement.InvoiceNo}), received in {receivedIn}", 500),
                    Debits = debits,
                    Credits = credits
                },
                Limit(agreement.AgreementNo, 100),
                userId);

        //-------------------------------------------------------
        // The collection; the agreement
        //-------------------------------------------------------

        DateTime now = DateTime.UtcNow;

        EmiCollections collection =
            new()
            {
                CollectionNo = Limit(receipt.VoucherNo, 30),
                ChargeVoucherNo = Limit(chargeVoucherNo, 30),
                CollectionDate = date,
                BranchId = branchId,
                EmiAgreementId = agreement.EmiAgreementId,
                AgreementNo = agreement.AgreementNo,
                InvoiceNo = agreement.InvoiceNo,
                CustomerCode = agreement.CustomerCode,
                CustomerName = agreement.CustomerName,
                Principal = principalTotal,
                Interest = interestTotal,
                Penalty = penaltyTaken,
                Amount = amount + penaltyTaken,
                IsEarlyClose = dto.EarlyClose,
                Rebate = rebateTotal,
                ReceivedIn = Limit(receivedIn, 500),
                Remarks = Limit(dto.Remarks, 500),
                CreatedBy = userId,
                CreatedDate = now
            };

        Collections.Add(collection);

        await _context.SaveChangesAsync();

        foreach (EmiCollectionLines line in lines)
        {
            line.EmiCollectionId = collection.EmiCollectionId;
        }

        Lines.AddRange(lines);

        agreement.PrincipalPaid += principalTotal;
        agreement.InterestPaid += interestTotal;
        agreement.PenaltyPaid += penaltyTaken;

        // (the rebated interest is no longer part of the agreement)
        agreement.InterestTotal -= rebateTotal;
        agreement.InterestRebated += rebateTotal;

        bool closed = !rows.Any(IsOpen);

        if (closed)
        {
            agreement.Status = EmiAgreementWriter.StatusClosed;
        }

        agreement.ModifiedBy = userId;
        agreement.ModifiedDate = now;

        // the Sales Invoice : principal collected is paid there too
        await EmiAgreementWriter.SyncInvoiceAsync(_context, agreement, userId, now);

        AddHistory(collection.EmiCollectionId, "Create", "EMI Collected",
            $"{collection.CollectionNo} : Tk {Money(collection.Amount)} from {agreement.CustomerName} on {agreement.AgreementNo}, installment {instalmentNos} (principal Tk {Money(principalTotal)}, interest Tk {Money(interestTotal)}, late penalty Tk {Money(penaltyTaken)}), received in {receivedIn}."
            + (dto.EarlyClose ? $" Closed early : interest rebate Tk {Money(rebateTotal)}." : string.Empty)
            + (closed ? " The agreement is fully paid : Closed." : string.Empty),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return ToDto(collection, lines);
    }

    //===========================================================
    // Cancel : the voucher is cancelled, the instalments give
    // the money back
    //===========================================================

    public async Task CancelAsync(Guid publicId, CancelEmiCollectionDto dto, long userId)
    {
        EmiCollections collection =
            await Collections.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The collection was not found.");

        if (collection.IsCancelled)
        {
            throw new InvalidOperationException($"{collection.CollectionNo} is already cancelled.");
        }

        string reason = Limit(dto?.Reason, 300);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("Write why the collection is cancelled (at least 5 characters).");
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        EmiAgreements agreement =
            await Agreements.FirstOrDefaultAsync(x => x.EmiAgreementId == collection.EmiAgreementId)
            ?? throw new InvalidOperationException($"The EMI agreement {collection.AgreementNo} was not found.");

        if (agreement.Status == EmiAgreementWriter.StatusCancelled)
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} is cancelled : the collection cannot be cancelled.");
        }

        // (closed early afterwards : that collection goes first)
        if (!collection.IsEarlyClose
            && await Collections.AnyAsync(x =>
                x.EmiAgreementId == agreement.EmiAgreementId
                && x.IsEarlyClose
                && !x.IsCancelled))
        {
            throw new InvalidOperationException($"{agreement.AgreementNo} was closed early : cancel the early close collection first.");
        }

        List<EmiCollectionLines> lines =
            await Lines.AsNoTracking().Where(x => x.EmiCollectionId == collection.EmiCollectionId).ToListAsync();

        List<long> instalmentIds = lines.Select(x => x.EmiAgreementInstalmentId).Distinct().ToList();

        List<EmiAgreementInstalments> rows =
            await Instalments.Where(x => instalmentIds.Contains(x.EmiAgreementInstalmentId)).ToListAsync();

        foreach (EmiAgreementInstalments row in rows)
        {
            // (an early close : the rebated interest is owed again)
            decimal rebate =
                lines.Where(x => x.EmiAgreementInstalmentId == row.EmiAgreementInstalmentId).Sum(x => x.Rebate);

            row.Interest += rebate;
            row.Amount += rebate;

            row.PrincipalPaid =
                Math.Max(0m, row.PrincipalPaid - lines.Where(x => x.EmiAgreementInstalmentId == row.EmiAgreementInstalmentId).Sum(x => x.Principal));

            row.InterestPaid =
                Math.Max(0m, row.InterestPaid - lines.Where(x => x.EmiAgreementInstalmentId == row.EmiAgreementInstalmentId).Sum(x => x.Interest));

            row.PenaltyPaid =
                Math.Max(0m, row.PenaltyPaid - lines.Where(x => x.EmiAgreementInstalmentId == row.EmiAgreementInstalmentId).Sum(x => x.Penalty));

            SetStatus(row, null);
        }

        DateTime now = DateTime.UtcNow;

        agreement.PrincipalPaid = Math.Max(0m, agreement.PrincipalPaid - collection.Principal);
        agreement.InterestPaid = Math.Max(0m, agreement.InterestPaid - collection.Interest);
        agreement.PenaltyPaid = Math.Max(0m, agreement.PenaltyPaid - collection.Penalty);

        agreement.InterestTotal += collection.Rebate;
        agreement.InterestRebated = Math.Max(0m, agreement.InterestRebated - collection.Rebate);

        // (fully paid by this collection : running again)
        if (agreement.Status == EmiAgreementWriter.StatusClosed)
        {
            agreement.Status = EmiAgreementWriter.StatusActive;
        }

        agreement.ModifiedBy = userId;
        agreement.ModifiedDate = now;

        // Its Receipt Voucher is cancelled (a receipt that was
        // already cancelled on its own page is left as it is)
        var receipt =
            await _context.Set<ReceiptVoucherEntity>().AsNoTracking()
                .Where(x => x.VoucherNo == collection.CollectionNo)
                .Select(x => new { x.ReceiptVoucherId, x.Status })
                .FirstOrDefaultAsync();

        if (receipt != null && receipt.Status == AppCore.Domain.Platform.Accounting.VoucherStatuses.Posted)
        {
            await _receipts.CancelAsync(
                receipt.ReceiptVoucherId,
                new CancelReceiptVoucherDto { CancelDate = Day(Today()), Reason = Limit($"EMI collection cancelled : {reason}", 500) },
                userId);
        }

        // ... and the Journal Voucher that charged the interest
        // and the late penalty to the customer
        if (!string.IsNullOrWhiteSpace(collection.ChargeVoucherNo))
        {
            var charge =
                await _context.Set<JournalVoucherEntity>().AsNoTracking()
                    .Where(x => x.VoucherNo == collection.ChargeVoucherNo)
                    .Select(x => new { x.JournalVoucherId, x.Status })
                    .FirstOrDefaultAsync();

            if (charge != null && charge.Status == AppCore.Domain.Platform.Accounting.VoucherStatuses.Posted)
            {
                await _journals.CancelAsync(
                    charge.JournalVoucherId,
                    new CancelJournalVoucherDto { CancelDate = Day(Today()), Reason = Limit($"EMI collection cancelled : {reason}", 500) },
                    userId);
            }
        }

        collection.IsCancelled = true;
        collection.CancelReason = reason;
        collection.CancelledBy = userId;
        collection.CancelledDate = now;

        // the Sales Invoice : its due is back
        await EmiAgreementWriter.SyncInvoiceAsync(_context, agreement, userId, now);

        AddHistory(collection.EmiCollectionId, "Cancel", "EMI Collection Cancelled",
            $"{collection.CollectionNo} : Tk {Money(collection.Amount)} of {collection.CustomerName} on {collection.AgreementNo}, voucher cancelled, installment {string.Join(", ", lines.OrderBy(x => x.InstalmentNo).Select(x => x.InstalmentNo))} open again. Reason : {reason}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    //===========================================================
    // Delete / Restore (as on the other list pages) : a CANCELLED
    // collection only
    //===========================================================

    public async Task DeleteAsync(Guid publicId, long userId)
    {
        EmiCollections collection =
            await Collections.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The collection was not found.");

        if (!collection.IsCancelled)
        {
            throw new InvalidOperationException(
                $"{collection.CollectionNo} is posted : cancel it first, then it can be deleted.");
        }

        collection.IsDeleted = true;
        collection.DeletedBy = userId;
        collection.DeletedDate = DateTime.UtcNow;

        AddHistory(collection.EmiCollectionId, "Delete", "EMI Collection Deleted",
            $"{collection.CollectionNo} : Tk {Money(collection.Amount)} of {collection.CustomerName} (cancelled) taken off the list.",
            userId);

        await _context.SaveChangesAsync();
    }

    public async Task<bool> RestoreAsync(long userId)
    {
        EmiCollections? collection =
            await Collections
                .Where(x => x.IsDeleted)
                .OrderByDescending(x => x.DeletedDate)
                .FirstOrDefaultAsync();

        if (collection == null)
        {
            return false;
        }

        collection.IsDeleted = false;
        collection.DeletedBy = null;
        collection.DeletedDate = null;

        AddHistory(collection.EmiCollectionId, "Restore", "EMI Collection Restored",
            $"{collection.CollectionNo} : Tk {Money(collection.Amount)} of {collection.CustomerName} (cancelled) is on the list again.",
            userId);

        await _context.SaveChangesAsync();

        return true;
    }
}
