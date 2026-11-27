//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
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
}
