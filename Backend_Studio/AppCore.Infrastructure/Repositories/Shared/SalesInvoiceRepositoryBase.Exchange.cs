//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Accounting;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Platform.Accounting;

using UsedBikePurchasesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikePurchases;

using UsedBikePurchaseExchangesEntity =
    AppCore.Domain.Entities.ResaleExchangeShop.UsedBikePurchaseExchanges;



//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.SalesOperations.Shared;


//===============================================================
// Exchange on the Sales Invoice - MB (owner 2026-11-28;
// UsedBikeExchange_Engine.sql, UsedBikeExchange_Uses.sql)
//
// A customer gives his old bike and takes another. Two works :
//   1. Resale & Exchange > Purchase - Used Bikes : the old bike
//      is bought without payment - its value goes on the
//      customer's own ledger (the company owes him).
//   2. Sales Invoice - MB : that posted purchase is picked on the
//      invoice (Exchange). Its value counts as paid, like a
//      booking advance : no receipt, no new journal - the invoice
//      debits the same ledger, so the two meet there.
//
//   Price  : the purchase is Posted, of this customer, dated on
//            or before the invoice.
//            Exchange value = the smallest of
//              - what is LEFT on the purchase (its total, less the
//                uses on posted invoices, less what other draft /
//                approved invoices hold),
//              - what the company owes the customer on his ledger
//                (so a refund by Payment Voucher is not used
//                twice),
//              - what is left of the invoice.
//            The rest of a dearer old bike stays for the customer's
//            next invoice, or is refunded by a Payment Voucher.
//   Post   : one use row (UsedBikePurchaseExchanges); the purchase
//            keeps the total used and the last invoice.
//   Cancel : (posted invoice) its use is taken back.
//   Another branch (owner 2026-11-28 : "it may happen so we get
//            prepared") : the old bike was bought in branch R and
//            the new bike is sold in branch S. The customer's ledger
//            is one for the company, so it nets by itself - but
//            branch by branch R shows a payable and S a receivable.
//            The invoice's journal gets a group of its own (5) :
//              Dr the customer in R / Cr the customer in S
//            and the posting engine adds the Inter-Branch Current
//            Account lines (R owes S). Cancel of the invoice
//            reverses it with the voucher. A Sales Return moves the
//            freed part back (voucher <return no>-EX).
//   Return : (Sales Return posted; owner 2026-11-28) the returned
//            share of the exchange value is free again on the
//            purchase - for the customer's next invoice, or a
//            refund by Payment Voucher. The old bike stays in the
//            Used Bikes stock; the return's journal is unchanged
//            (it credits the customer's ledger with the goods).
//
// All sale types (Cash / Credit / Card EMI / In-House EMI : it
// counts in the down payment).
//===============================================================

public abstract partial class SalesInvoiceRepositoryBase<THeader, TLine, TPayment>
{
    private const string ExchangeModule =
        "Resale & Exchange Shop";

    private const string ExchangeEntity =
        "UsedBikePurchase";

    private async Task
        PriceExchangeAsync
        (
            long purchaseId,
            PricedInvoice result,
            PriceOptions options
        )
    {
        if (Page.PageType != "MB")
        {
            result.Errors.Add("Exchange : only on a Sales Invoice - MB.");

            return;
        }

        UsedBikePurchasesEntity? purchase =
            await _context
                .Set<UsedBikePurchasesEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UsedBikePurchaseId == purchaseId && !x.IsDeleted);

        if (purchase == null)
        {
            result.Errors.Add("Exchange : the purchase was not found (pick it again).");

            return;
        }

        if (purchase.Status != "Posted")
        {
            result.Errors.Add($"Exchange : purchase {purchase.PurchaseNo} is not posted yet (Resale & Exchange > Purchase - Used Bikes).");

            return;
        }

        if (result.Customer != null && result.Customer.CustomerId != purchase.CustomerId)
        {
            result.Errors.Add($"Exchange : purchase {purchase.PurchaseNo} is from {purchase.CustomerName} ({purchase.CustomerCode}), not from this customer.");

            return;
        }

        if (purchase.PurchaseDate > result.InvoiceDate)
        {
            result.Errors.Add($"Exchange : purchase {purchase.PurchaseNo} was made on {purchase.PurchaseDate:dd-MMM-yyyy} : the invoice date cannot be before it.");

            return;
        }

        string current =
            (options.InvoiceNo ?? string.Empty).Trim();

        // Used on posted invoices (not this one)
        decimal used =
            await _context
                .Set<UsedBikePurchaseExchangesEntity>()
                .AsNoTracking()
                .Where(x => x.UsedBikePurchaseId == purchaseId && x.SalesInvoiceNo != current)
                .SumAsync(x => (decimal?)x.Amount)
            ?? 0m;

        // Held by other draft / approved invoices
        decimal held =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.ExchangePurchaseId == purchaseId
                            && (x.Status == StatusDraft || x.Status == StatusApproved)
                            && x.InvoiceNo != current)
                .SumAsync(x => (decimal?)x.ExchangeAmount)
            ?? 0m;

        decimal left =
            Math.Max(0m, purchase.TotalAmount - used - held);

        if (left <= 0m)
        {
            result.Errors.Add($"Exchange : nothing is left on purchase {purchase.PurchaseNo} ({Amount(purchase.TotalAmount)}) - it is used on other invoices already. Take the exchange off this invoice.");

            return;
        }

        // What the company owes the customer on his ledger : a
        // refund by Payment Voucher (or an older due of his) lowers
        // it - never more than that
        decimal usable = left;

        if (result.Customer != null && !string.IsNullOrWhiteSpace(result.Customer.ReceivableLedgerCode))
        {
            string ledgerCode =
                result.Customer.ReceivableLedgerCode.Trim();

            decimal balance =
                await _context
                    .Set<VoucherEntries>()
                    .AsNoTracking()
                    .Where(x => x.LedgerCode == ledgerCode)
                    .SumAsync(x => (decimal?)(x.Debit - x.Credit))
                ?? 0m;

            // (what other draft invoices hold will be taken from it)
            decimal inFavour =
                Math.Max(0m, -balance - held);

            if (inFavour <= 0m)
            {
                result.Errors.Add($"Exchange : the company owes nothing to this customer on his ledger now - the value of purchase {purchase.PurchaseNo} was refunded (Payment Voucher) or set against his due. Take the exchange off this invoice.");

                return;
            }

            if (inFavour < usable)
            {
                result.Warnings.Add($"Exchange : {Amount(left)} is left on purchase {purchase.PurchaseNo}, but the customer's ledger holds only {Amount(inFavour)} in his favour (a refund, or an older due of his) - only {Amount(inFavour)} can be used.");

                usable = inFavour;
            }
        }

        // Never more than what is left of the invoice after the
        // booking advance
        decimal room =
            Math.Max(0m, result.InvoiceTotal - result.BookingAdvance);

        decimal value =
            Math.Min(usable, room);

        result.ExchangePurchaseId = purchase.UsedBikePurchaseId;
        result.ExchangePurchaseNo = purchase.PurchaseNo;
        result.ExchangeAmount = value;

        if (value > 0m && usable > value)
        {
            result.Warnings.Add($"Exchange : {Amount(value)} of purchase {purchase.PurchaseNo} is used on this invoice - the other {Amount(usable - value)} stays for the customer's next invoice, or refund it by a Payment Voucher.");
        }
    }


    // Post : the use is written; the purchase keeps the total used
    private async Task
        MarkExchangeAsync
        (
            THeader entity,
            long userId,
            DateTime now
        )
    {
        if (entity.ExchangePurchaseId is not > 0 || entity.ExchangeAmount <= 0m)
        {
            return;
        }

        UsedBikePurchasesEntity purchase =
            await _context
                .Set<UsedBikePurchasesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikePurchaseId == entity.ExchangePurchaseId && !x.IsDeleted)
            ?? throw new InvalidOperationException($"Exchange : purchase {entity.ExchangePurchaseNo} was not found.");

        if (purchase.Status != "Posted")
        {
            throw new InvalidOperationException($"Exchange : purchase {purchase.PurchaseNo} is not posted : take it off the invoice first.");
        }

        List<UsedBikePurchaseExchangesEntity> uses =
            await _context
                .Set<UsedBikePurchaseExchangesEntity>()
                .Where(x => x.UsedBikePurchaseId == purchase.UsedBikePurchaseId)
                .ToListAsync();

        // (posting the same invoice again : its own row is replaced)
        List<UsedBikePurchaseExchangesEntity> own =
            uses.Where(x => x.SalesInvoiceId == entity.SalesInvoiceId).ToList();

        decimal usedElsewhere =
            uses.Where(x => x.SalesInvoiceId != entity.SalesInvoiceId).Sum(x => x.Amount);

        if (entity.ExchangeAmount > purchase.TotalAmount - usedElsewhere)
        {
            throw new InvalidOperationException(
                $"Exchange : only {Math.Max(0m, purchase.TotalAmount - usedElsewhere):N2} is left on purchase {purchase.PurchaseNo} (invoice {entity.ExchangeAmount:N2}) : open the invoice and save it again.");
        }

        if (own.Count > 0)
        {
            _context.Set<UsedBikePurchaseExchangesEntity>().RemoveRange(own);
        }

        _context.Set<UsedBikePurchaseExchangesEntity>().Add(
            new UsedBikePurchaseExchangesEntity
            {
                UsedBikePurchaseId = purchase.UsedBikePurchaseId,
                SalesInvoiceId = entity.SalesInvoiceId,
                SalesInvoiceNo = Limit(entity.InvoiceNo, 50),
                ExchangeDate = entity.InvoiceDate,
                Amount = entity.ExchangeAmount,
                CreatedBy = userId,
                CreatedDate = now
            });

        decimal usedNow =
            usedElsewhere + entity.ExchangeAmount;

        purchase.ExchangeSalesInvoiceId = entity.SalesInvoiceId;
        purchase.ExchangeSalesInvoiceNo = Limit(entity.InvoiceNo, 50);
        purchase.ExchangeAmount = usedNow;
        purchase.ExchangeDate = entity.InvoiceDate;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = now;

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ExchangeModule,
                EntityName = ExchangeEntity,
                EntityId = purchase.UsedBikePurchaseId,
                ActivityType = "Update",
                ActivityTitle = "Exchanged",
                ActivityDescription = $"{purchase.PurchaseNo} : {entity.ExchangeAmount:N2} used as the exchange value on Sales Invoice - {Page.PageType} {entity.InvoiceNo} ({entity.CustomerName}); left {Math.Max(0m, purchase.TotalAmount - usedNow):N2}.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });

        // (2026-11-29) saved here : nothing after it in the post
        // saves for a plain invoice (no quotation, no In-House EMI),
        // so the mark was lost
        await _context.SaveChangesAsync();
    }


    // Cancel (posted invoice) : its use is taken back
    private async Task
        ReopenExchangeAsync
        (
            THeader entity,
            long userId,
            DateTime now
        )
    {
        if (entity.ExchangePurchaseId is not > 0)
        {
            return;
        }

        List<UsedBikePurchaseExchangesEntity> uses =
            await _context
                .Set<UsedBikePurchaseExchangesEntity>()
                .Where(x => x.UsedBikePurchaseId == entity.ExchangePurchaseId)
                .ToListAsync();

        List<UsedBikePurchaseExchangesEntity> own =
            uses.Where(x => x.SalesInvoiceId == entity.SalesInvoiceId).ToList();

        if (own.Count == 0)
        {
            return;
        }

        UsedBikePurchasesEntity? purchase =
            await _context
                .Set<UsedBikePurchasesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikePurchaseId == entity.ExchangePurchaseId && !x.IsDeleted);

        _context.Set<UsedBikePurchaseExchangesEntity>().RemoveRange(own);

        if (purchase == null)
        {
            return;
        }

        // The purchase : the total still used, the last invoice left
        UsedBikePurchaseExchangesEntity? last =
            uses
                .Where(x => x.SalesInvoiceId != entity.SalesInvoiceId)
                .OrderByDescending(x => x.ExchangeDate)
                .ThenByDescending(x => x.UsedBikePurchaseExchangeId)
                .FirstOrDefault();

        purchase.ExchangeSalesInvoiceId = last?.SalesInvoiceId;
        purchase.ExchangeSalesInvoiceNo = last?.SalesInvoiceNo ?? string.Empty;
        purchase.ExchangeAmount = uses.Where(x => x.SalesInvoiceId != entity.SalesInvoiceId).Sum(x => x.Amount);
        purchase.ExchangeDate = last?.ExchangeDate;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = now;

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ExchangeModule,
                EntityName = ExchangeEntity,
                EntityId = purchase.UsedBikePurchaseId,
                ActivityType = "Update",
                ActivityTitle = "Exchange Undone",
                ActivityDescription = $"{purchase.PurchaseNo} : {own.Sum(x => x.Amount):N2} is free again - Sales Invoice - {Page.PageType} {entity.InvoiceNo} was cancelled.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }


    // Sales Return posted : the returned share of the exchange
    // value is free again on the purchase (every posted return of
    // the invoice counts; a full return frees all of it)
    private async Task
        FreeExchangeOnReturnAsync
        (
            SalesReturns row,
            THeader invoice,
            long userId,
            DateTime now
        )
    {
        if (invoice.ExchangePurchaseId is not > 0 || invoice.ExchangeAmount <= 0m)
        {
            return;
        }

        List<UsedBikePurchaseExchangesEntity> uses =
            await _context
                .Set<UsedBikePurchaseExchangesEntity>()
                .Where(x => x.UsedBikePurchaseId == invoice.ExchangePurchaseId)
                .ToListAsync();

        UsedBikePurchaseExchangesEntity? own =
            uses.FirstOrDefault(x => x.SalesInvoiceId == invoice.SalesInvoiceId);

        if (own == null || own.Amount <= 0m)
        {
            return;
        }

        // Returned so far (the other posted returns + this one)
        decimal before =
            await _context
                .Set<SalesReturns>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.ProductType == Page.PageType
                            && x.SalesInvoiceId == invoice.SalesInvoiceId
                            && x.Status == StatusPosted
                            && x.SalesReturnId != row.SalesReturnId)
                .SumAsync(x => (decimal?)x.ReturnTotal)
            ?? 0m;

        decimal returned =
            before + row.ReturnTotal;

        // What the invoice still holds of the exchange value
        decimal keep =
            invoice.InvoiceTotal <= 0m || returned >= invoice.InvoiceTotal
                ? 0m
                : Math.Round(invoice.ExchangeAmount * (1m - returned / invoice.InvoiceTotal), 2, MidpointRounding.AwayFromZero);

        if (keep >= own.Amount)
        {
            return;
        }

        decimal freed =
            own.Amount - keep;

        if (keep <= 0m)
        {
            _context.Set<UsedBikePurchaseExchangesEntity>().Remove(own);

            uses.Remove(own);
        }
        else
        {
            own.Amount = keep;
        }

        UsedBikePurchasesEntity? purchase =
            await _context
                .Set<UsedBikePurchasesEntity>()
                .FirstOrDefaultAsync(x => x.UsedBikePurchaseId == invoice.ExchangePurchaseId && !x.IsDeleted);

        if (purchase == null)
        {
            return;
        }

        UsedBikePurchaseExchangesEntity? last =
            uses
                .OrderByDescending(x => x.ExchangeDate)
                .ThenByDescending(x => x.UsedBikePurchaseExchangeId)
                .FirstOrDefault();

        purchase.ExchangeSalesInvoiceId = last?.SalesInvoiceId;
        purchase.ExchangeSalesInvoiceNo = last?.SalesInvoiceNo ?? string.Empty;
        purchase.ExchangeAmount = uses.Sum(x => x.Amount);
        purchase.ExchangeDate = last?.ExchangeDate;
        purchase.ModifiedBy = userId;
        purchase.ModifiedDate = now;

        // Another branch : the freed part moves back (only when the
        // invoice's journal moved it - group 5)
        await ExchangeBranchBackAsync(row, invoice, purchase, freed, userId);

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ExchangeModule,
                EntityName = ExchangeEntity,
                EntityId = purchase.UsedBikePurchaseId,
                ActivityType = "Update",
                ActivityTitle = "Exchange Value Freed",
                ActivityDescription = $"{purchase.PurchaseNo} : {freed:N2} is free again - Sales Return {row.ReturnNo} on Sales Invoice - {Page.PageType} {invoice.InvoiceNo}; left {Math.Max(0m, purchase.TotalAmount - purchase.ExchangeAmount):N2} (next invoice, or refund by Payment Voucher).",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }


    //===========================================================
    // Another branch (owner 2026-11-28)
    //===========================================================

    // The journal group of an invoice whose exchange purchase was
    // posted in another branch
    // (50 since 2026-11-29 : the groups of the invoice's journal
    // are numbered 10, 20, 30, 40, 50; older invoices have 5)
    private const int ExchangeBranchGroup = 50;

    private const int ExchangeBranchGroupOld = 5;

    // (owner 2026-11-29 : never many debits to many credits) the
    // invoice's own branch has a group of its own
    private const int ExchangeBranchGroupOwn = 55;

    // Post of the invoice, one entry per branch :
    //   the purchase's branch : Dr the customer / Cr Inter-Branch
    //                           Current Account
    //   the invoice's branch  : Dr Inter-Branch Current Account /
    //                           Cr the customer
    // Nothing when both are the same branch.
    private async Task<List<VoucherPostingLine>>
        ExchangeBranchLinesAsync
        (
            THeader entity,
            string receivable
        )
    {
        List<VoucherPostingLine> lines =
            new();

        if (entity.ExchangePurchaseId is not > 0 || entity.ExchangeAmount <= 0m)
        {
            return lines;
        }

        var bought =
            await _context
                .Set<UsedBikePurchasesEntity>()
                .AsNoTracking()
                .Where(x => x.UsedBikePurchaseId == entity.ExchangePurchaseId && !x.IsDeleted)
                .Select(x => new { x.BranchId, x.PurchaseNo, x.CustomerLedgerCode })
                .FirstOrDefaultAsync();

        if (bought == null || bought.BranchId <= 0 || bought.BranchId == entity.BranchId)
        {
            return lines;
        }

        string theirLedger =
            string.IsNullOrWhiteSpace(bought.CustomerLedgerCode)
                ? receivable
                : bought.CustomerLedgerCode.Trim();

        string text =
            Limit($"Exchange value of purchase {bought.PurchaseNo} (bought in another branch) taken on this invoice", 500);

        // Inter-Branch Current Account (Posting Setup : set, or a
        // message)
        string interBranch =
            AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes.Get(
                _context,
                PostingPurposes.InterBranch);

        lines.Add(
            new VoucherPostingLine
            {
                GroupNo = ExchangeBranchGroup,
                LedgerCode = theirLedger,
                Debit = entity.ExchangeAmount,
                Credit = 0m,
                Narration = text,
                PartyType = PartyCustomer,
                PartyCode = entity.CustomerCode,
                BranchId = bought.BranchId
            });

        lines.Add(
            new VoucherPostingLine
            {
                GroupNo = ExchangeBranchGroup,
                LedgerCode = interBranch,
                Debit = 0m,
                Credit = entity.ExchangeAmount,
                Narration = Limit($"Inter-branch : exchange value of purchase {bought.PurchaseNo} taken on invoice {entity.InvoiceNo}", 500),
                BranchId = bought.BranchId
            });

        lines.Add(
            new VoucherPostingLine
            {
                GroupNo = ExchangeBranchGroupOwn,
                LedgerCode = interBranch,
                Debit = entity.ExchangeAmount,
                Credit = 0m,
                Narration = Limit($"Inter-branch : exchange value of purchase {bought.PurchaseNo} taken on invoice {entity.InvoiceNo}", 500),
                BranchId = entity.BranchId
            });

        lines.Add(
            new VoucherPostingLine
            {
                GroupNo = ExchangeBranchGroupOwn,
                LedgerCode = receivable,
                Debit = 0m,
                Credit = entity.ExchangeAmount,
                Narration = text,
                PartyType = PartyCustomer,
                PartyCode = entity.CustomerCode,
                BranchId = entity.BranchId
            });

        return lines;
    }


    // Sales Return posted : the freed part of the exchange value
    // moves back between the two branches (voucher <return no>-EX),
    // only when the invoice's journal has the group
    private async Task
        ExchangeBranchBackAsync
        (
            SalesReturns row,
            THeader invoice,
            UsedBikePurchasesEntity purchase,
            decimal freed,
            long userId
        )
    {
        if (freed <= 0m || purchase.BranchId <= 0 || purchase.BranchId == invoice.BranchId)
        {
            return;
        }

        // Inter-Branch Current Account : its lines carry the
        // customer too (the voucher's party), so they are left out
        // of the search for the customer's own lines
        string interBranch =
            AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes.Get(
                _context,
                PostingPurposes.InterBranch);

        List<VoucherEntries> moved =
            await _context
                .Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => x.VoucherNo == invoice.InvoiceNo
                            && !x.IsReversal
                            && x.LedgerCode != interBranch
                            && (x.GroupNo == ExchangeBranchGroup || x.GroupNo == ExchangeBranchGroupOwn || x.GroupNo == ExchangeBranchGroupOld)
                            && x.PartyCode == invoice.CustomerCode)
                .ToListAsync();

        string theirLedger =
            moved.Where(x => x.Debit > 0m).Select(x => x.LedgerCode).FirstOrDefault() ?? string.Empty;

        string ownLedger =
            moved.Where(x => x.Credit > 0m).Select(x => x.LedgerCode).FirstOrDefault() ?? string.Empty;

        // (an invoice posted before the two branches were linked)
        if (theirLedger.Length == 0 || ownLedger.Length == 0)
        {
            return;
        }

        string number =
            row.ReturnNo + "-EX";

        if (number.Length > 40)
        {
            throw new InvalidOperationException("The return number is too long to move the exchange value back between the branches.");
        }

        string text =
            Limit($"Exchange value of purchase {purchase.PurchaseNo} free again : Sales Return {row.ReturnNo} on invoice {invoice.InvoiceNo}", 500);

        // One entry per branch (owner 2026-11-29), like the invoice
        string interText =
            Limit($"Inter-branch : exchange value of purchase {purchase.PurchaseNo} free again, Sales Return {row.ReturnNo}", 500);

        await _postingService.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = ReturnPrefix,
                VoucherId = row.SalesReturnId,
                VoucherNo = number,
                VoucherDate = row.ReturnDate,
                BranchId = invoice.BranchId,
                PartyType = PartyCustomer,
                PartyCode = invoice.CustomerCode,
                ReferenceNo = Limit(row.ReturnNo, 50),
                Narration = text,
                Lines =
                    new List<VoucherPostingLine>
                    {
                        new()
                        {
                            GroupNo = 1,
                            LedgerCode = ownLedger,
                            Debit = freed,
                            Credit = 0m,
                            Narration = text,
                            PartyType = PartyCustomer,
                            PartyCode = invoice.CustomerCode,
                            BranchId = invoice.BranchId
                        },
                        new()
                        {
                            GroupNo = 1,
                            LedgerCode = interBranch,
                            Debit = 0m,
                            Credit = freed,
                            Narration = interText,
                            BranchId = invoice.BranchId
                        },
                        new()
                        {
                            GroupNo = 2,
                            LedgerCode = interBranch,
                            Debit = freed,
                            Credit = 0m,
                            Narration = interText,
                            BranchId = purchase.BranchId
                        },
                        new()
                        {
                            GroupNo = 2,
                            LedgerCode = theirLedger,
                            Debit = 0m,
                            Credit = freed,
                            Narration = text,
                            PartyType = PartyCustomer,
                            PartyCode = invoice.CustomerCode,
                            BranchId = purchase.BranchId
                        }
                    }
            },
            userId);
    }
}
