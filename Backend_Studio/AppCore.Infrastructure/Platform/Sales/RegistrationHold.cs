//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.RegistrationManagement.RegistrationControl;
using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Entities.AccountsFinance.VoucherManagement;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;

using CustomerProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Registration Hold (owner 2026-11-23)
//
// Where the registration of a sale stands before the company
// works on it. Read live, never stored :
//
//   Released            fully collected : on Registration Profiles
//                       (and every profile past Pending)
//   Locked              credit sale : the invoice was saved with a
//                       due AND a part of what the customer owes is
//                       still that invoice's own (owner 2026-12-09 :
//                       lock by invoice - his balance is given to his
//                       invoices with a due, the newest first). Shown
//                       on Customer Files; no name transfer, no
//                       document printing.
//   PartiallyCollected  partial payment on the sale : a due of the
//                       registration fees is left. Shown on
//                       Customer Files; no name transfer. The due
//                       is received on Registration Fees.
//   Cancelled           the profile is cancelled
//
// Check sale (owner 2026-12-02) : a check received on the invoice
// posts nothing until it clears, so the invoice shows no due. While
// such a check is not cleared (Pending / Deposited / Dishonoured)
// AND the customer still owes, the sale is held like a credit sale
// (Locked). The bike delivery is not held : the papers are.
//
// Money of a profile :
//   InvoiceAmount   charged on the Sales Invoice (the fees, or the
//                   partial amount); counted as received once the
//                   customer owes nothing
//   FeesCollected   received on Registration Fees
//   FeesRefunded / FeesForfeited   given back / kept, of a
//                   cancelled registration
//
// (A due of a credit sale is collected by a Receipt Voucher to the
//  customer's ledger, not invoice by invoice : so the customer's
//  balance decides.)
//===============================================================

public static class RegistrationHold
{
    public sealed class Info
    {
        // Credit sale, the customer still owes
        public bool InvoiceDue { get; set; }

        // Received so far (the sale's part + the collections)
        public decimal Collected { get; set; }

        // Still with the company (received - refunded - forfeited)
        public decimal Held { get; set; }

        public string State { get; set; } = RegistrationHoldStates.Released;

        public bool IsReleased =>
            State == RegistrationHoldStates.Released;

        public bool IsHeld =>
            State == RegistrationHoldStates.Locked
            || State == RegistrationHoldStates.PartiallyCollected;
    }


    // Of the invoices given : those saved with a due whose
    // customer still owes the company (receivable ledger balance
    // above 0)
    public static async Task<HashSet<long>>
        OwingInvoicesAsync
        (
            AppDbContext context,
            IReadOnlyCollection<long> invoiceIds
        )
    {
        if (invoiceIds.Count == 0)
        {
            return new HashSet<long>();
        }

        var credit =
            await context.Set<SalesInvoicesMb>()
                .AsNoTracking()
                .Where(
                    x =>
                        invoiceIds.Contains(x.SalesInvoiceId)
                        &&
                        (
                            x.DueAmount > 0m
                            ||
                            // paid by a check that is not cleared yet
                            (
                                x.ReceiptVoucherId != null
                                &&
                                context.Set<ReceiptVoucherPayments>().Any(
                                    p =>
                                        p.ReceiptVoucherId == x.ReceiptVoucherId
                                        && p.Mode == "Check"
                                        && (p.CheckStatus == "Pending" || p.CheckStatus == "Deposited" || p.CheckStatus == "Dishonoured"))
                            )
                        ))
                .Select(x => new { x.SalesInvoiceId, x.CustomerId })
                .ToListAsync();

        if (credit.Count == 0)
        {
            return new HashSet<long>();
        }

        List<long> customerIds =
            credit.Select(x => x.CustomerId).Distinct().ToList();

        var ledgers =
            await context.Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where(x => customerIds.Contains(x.CustomerId))
                .Select(x => new { x.CustomerId, x.ReceivableLedgerCode })
                .ToListAsync();

        List<string> codes =
            ledgers
                .Select(x => (x.ReceivableLedgerCode ?? string.Empty).Trim())
                .Where(x => x.Length > 0)
                .Distinct()
                .ToList();

        var balances =
            await context.Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => codes.Contains(x.LedgerCode))
                .GroupBy(x => x.LedgerCode)
                .Select(g => new { Code = g.Key, Balance = g.Sum(x => x.Debit - x.Credit) })
                .ToListAsync();

        Dictionary<long, decimal> owes =
            ledgers
                .Select(
                    x => new
                    {
                        x.CustomerId,
                        Balance =
                            balances.FirstOrDefault(
                                b => b.Code == (x.ReceivableLedgerCode ?? string.Empty).Trim())?.Balance ?? 0m
                    })
                .Where(x => x.Balance > 0m)
                .GroupBy(x => x.CustomerId)
                .ToDictionary(g => g.Key, g => g.First().Balance);

        if (owes.Count == 0)
        {
            return new HashSet<long>();
        }

        //-------------------------------------------------------
        // Lock by invoice (owner 2026-12-09) : what the customer
        // owes now is given to his posted invoices that were saved
        // with a due (or paid by a check not cleared yet), the
        // newest first - the same way the sales list works out the
        // Due of each row. An invoice is held only while a part of
        // that due is still its own : a fully paid invoice is not
        // held again by a later credit sale. (EMI invoices keep the
        // old rule : held while the customer owes anything.)
        //-------------------------------------------------------

        List<long> owingCustomers =
            owes.Keys.ToList();

        var open =
            await context.Set<SalesInvoicesMb>()
                .AsNoTracking()
                .Where(
                    x =>
                        !x.IsDeleted
                        && x.Status == "Posted"
                        && owingCustomers.Contains(x.CustomerId)
                        && (x.DueAmount > 0m || x.ReceiptVoucherId != null))
                // the invoice made last first, not the latest date
                // (owner 2026-12-13, as on the sales list)
                .OrderByDescending(x => x.SalesInvoiceId)
                .Select(x => new { x.SalesInvoiceId, x.CustomerId, x.DueAmount, x.ReceiptVoucherId, x.PaymentTerm })
                .ToListAsync();

        Dictionary<long, CheckHold> checks =
            await ChecksOfReceiptsAsync(
                context,
                open.Where(x => x.ReceiptVoucherId != null)
                    .Select(x => x.ReceiptVoucherId!.Value)
                    .Distinct()
                    .ToList());

        HashSet<long> held = new();

        foreach (long customerId in owingCustomers)
        {
            decimal left =
                owes[customerId];

            foreach (var invoice in open.Where(x => x.CustomerId == customerId && x.PaymentTerm != "EMI"))
            {
                decimal own =
                    invoice.DueAmount
                    + (invoice.ReceiptVoucherId != null && checks.TryGetValue(invoice.ReceiptVoucherId.Value, out CheckHold? check)
                        ? check.Amount
                        : 0m);

                decimal due =
                    Math.Min(left, own);

                left -= due;

                if (due > 0m)
                {
                    held.Add(invoice.SalesInvoiceId);
                }
            }

            foreach (var invoice in open.Where(x => x.CustomerId == customerId && x.PaymentTerm == "EMI"))
            {
                held.Add(invoice.SalesInvoiceId);
            }
        }

        return credit
            .Where(x => held.Contains(x.SalesInvoiceId))
            .Select(x => x.SalesInvoiceId)
            .ToHashSet();
    }


    // The checks of Receipt Vouchers that are not cleared yet, by
    // ReceiptVoucherId : their total and "check 123456 (Tk 5,000)"
    public sealed class CheckHold
    {
        public decimal Amount { get; set; }

        public string Text { get; set; } = string.Empty;

        // Every one of them was dishonoured (none is in hand) : the
        // money can come another way, then nothing is held any more
        public bool AllDishonoured { get; set; }
    }

    public static async Task<Dictionary<long, CheckHold>>
        ChecksOfReceiptsAsync
        (
            AppDbContext context,
            IReadOnlyCollection<long> receiptVoucherIds
        )
    {
        Dictionary<long, CheckHold> result = new();

        if (receiptVoucherIds.Count == 0)
        {
            return result;
        }

        var checks =
            await context.Set<ReceiptVoucherPayments>()
                .AsNoTracking()
                .Where(
                    p =>
                        receiptVoucherIds.Contains(p.ReceiptVoucherId)
                        && p.Mode == "Check"
                        && (p.CheckStatus == "Pending" || p.CheckStatus == "Deposited" || p.CheckStatus == "Dishonoured"))
                .OrderBy(p => p.LineNo)
                .Select(p => new { p.ReceiptVoucherId, p.CheckNo, p.Amount, p.CheckStatus })
                .ToListAsync();

        foreach (var group in checks.GroupBy(x => x.ReceiptVoucherId))
        {
            result[group.Key] =
                new CheckHold
                {
                    Amount = group.Sum(x => x.Amount),
                    AllDishonoured = group.All(x => x.CheckStatus == "Dishonoured"),
                    Text =
                        string.Join(
                            ", ",
                            group.Select(
                                x =>
                                    $"check {x.CheckNo} (Tk {Math.Round(x.Amount).ToString("N0", System.Globalization.CultureInfo.InvariantCulture)}"
                                    // (the stage of each check : the sales
                                    // invoice status reads it, owner 2026-12-03)
                                    + (x.CheckStatus == "Dishonoured" ? ", dishonoured)"
                                        : x.CheckStatus == "Deposited" ? ", deposited)"
                                        : ")")))
                };
        }

        return result;
    }

    // Of the invoices given : those held for a check that is not
    // cleared (the customer still owes), with the text of the checks
    public static async Task<Dictionary<long, string>>
        CheckHeldInvoicesAsync
        (
            AppDbContext context,
            IReadOnlyCollection<long> invoiceIds
        )
    {
        Dictionary<long, string> result = new();

        HashSet<long> owing =
            await OwingInvoicesAsync(context, invoiceIds);

        if (owing.Count == 0)
        {
            return result;
        }

        var receipts =
            await context.Set<SalesInvoicesMb>()
                .AsNoTracking()
                .Where(x => owing.Contains(x.SalesInvoiceId) && x.ReceiptVoucherId != null)
                .Select(x => new { x.SalesInvoiceId, ReceiptVoucherId = x.ReceiptVoucherId!.Value })
                .ToListAsync();

        Dictionary<long, CheckHold> checks =
            await ChecksOfReceiptsAsync(
                context,
                receipts.Select(x => x.ReceiptVoucherId).Distinct().ToList());

        foreach (var x in receipts)
        {
            if (checks.TryGetValue(x.ReceiptVoucherId, out CheckHold? found))
            {
                result[x.SalesInvoiceId] = found.Text;
            }
        }

        return result;
    }

    // By RegistrationProfileId
    public static async Task<Dictionary<long, Info>>
        ForAsync
        (
            AppDbContext context,
            IReadOnlyCollection<RegistrationProfiles> profiles
        )
    {
        List<long> invoiceIds =
            profiles
                .Where(x => x.SalesInvoiceId.HasValue && x.InvoiceAmount > 0m)
                .Select(x => x.SalesInvoiceId!.Value)
                .Distinct()
                .ToList();

        // Invoices saved with a due, whose customer still owes
        HashSet<long> dueInvoices =
            await OwingInvoicesAsync(context, invoiceIds);

        Dictionary<long, Info> result = new();

        foreach (RegistrationProfiles x in profiles)
        {
            // (In-House EMI, registration in the name of the company :
            // never held for the customer's dues - owner 2026-11-26)
            bool due =
                !x.InCompanyName
                && x.SalesInvoiceId.HasValue && dueInvoices.Contains(x.SalesInvoiceId.Value);

            decimal collected =
                (due ? 0m : x.InvoiceAmount) + x.FeesCollected;

            string state =
                x.Status == RegistrationStages.Cancelled ? RegistrationHoldStates.Cancelled
                : x.Status != RegistrationStages.Pending ? RegistrationHoldStates.Released
                : due ? RegistrationHoldStates.Locked
                : collected < x.Amount ? RegistrationHoldStates.PartiallyCollected
                : RegistrationHoldStates.Released;

            result[x.RegistrationProfileId] =
                new Info
                {
                    InvoiceDue = due,
                    Collected = collected,
                    Held = Math.Max(0m, collected - x.FeesRefunded - x.FeesForfeited),
                    State = state
                };
        }

        return result;
    }


    // The registration of a Sales Invoice - MB, for its list :
    // Collected / Partial / Locked / Cancelled (several chassis :
    // the worst one), the due of the partial ones, and a note when
    // the chassis differ. An invoice without registration is not in
    // the result.
    public sealed class InvoiceSummary
    {
        public string State { get; set; } = string.Empty;

        public decimal Due { get; set; }

        public string Note { get; set; } = string.Empty;
    }


    public static async Task<Dictionary<long, InvoiceSummary>>
        OfInvoicesAsync
        (
            AppDbContext context,
            IReadOnlyCollection<long> invoiceIds
        )
    {
        Dictionary<long, InvoiceSummary> result = new();

        if (invoiceIds.Count == 0)
        {
            return result;
        }

        List<RegistrationProfiles> profiles =
            await context.Set<RegistrationProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.SalesInvoiceId.HasValue && invoiceIds.Contains(x.SalesInvoiceId!.Value))
                .ToListAsync();

        if (profiles.Count == 0)
        {
            return result;
        }

        Dictionary<long, Info> hold =
            await ForAsync(context, profiles);

        foreach (IGrouping<long, RegistrationProfiles> group in profiles.GroupBy(x => x.SalesInvoiceId!.Value))
        {
            int locked = 0, partial = 0, collected = 0, cancelled = 0;
            decimal due = 0m;

            foreach (RegistrationProfiles x in group)
            {
                Info info = hold[x.RegistrationProfileId];

                // (registered again after a cancellation : the new one
                // counts)
                if (info.State == RegistrationHoldStates.Cancelled
                    && group.Any(
                        o => o.MotorBikeUnitId == x.MotorBikeUnitId
                             && o.RegistrationProfileId != x.RegistrationProfileId
                             && o.Status != RegistrationStages.Cancelled))
                {
                    continue;
                }

                if (info.State == RegistrationHoldStates.Cancelled)
                {
                    cancelled++;
                }
                else if (info.State == RegistrationHoldStates.Locked)
                {
                    locked++;
                }
                else if (info.State == RegistrationHoldStates.PartiallyCollected)
                {
                    partial++;
                    due += Math.Max(0m, x.Amount - info.Collected);
                }
                else
                {
                    collected++;
                }
            }

            List<string> parts = new();

            if (locked > 0) parts.Add($"{locked} locked");
            if (partial > 0) parts.Add($"{partial} partial");
            if (collected > 0) parts.Add($"{collected} collected");
            if (cancelled > 0) parts.Add($"{cancelled} cancelled");

            result[group.Key] =
                new InvoiceSummary
                {
                    State =
                        locked > 0 ? "Locked"
                        : partial > 0 ? "Partial"
                        : collected > 0 ? "Collected"
                        : "Cancelled",
                    Due = due,
                    Note = parts.Count > 1 ? string.Join(", ", parts) : string.Empty
                };
        }

        return result;
    }


    public static async Task<Info>
        OfAsync
        (
            AppDbContext context,
            RegistrationProfiles profile
        ) =>
        (await ForAsync(context, new[] { profile }))[profile.RegistrationProfileId];
}
