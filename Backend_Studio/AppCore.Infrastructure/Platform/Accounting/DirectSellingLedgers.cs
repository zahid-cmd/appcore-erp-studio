//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.Platform.Accounting;
using AppCore.Infrastructure.Persistence;

using Microsoft.EntityFrameworkCore;

using PostingSetupsEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.PostingSetups;

using MembershipCardsEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipCards;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Accounting;


//===============================================================
// Direct Selling Expenses (owner 2026-11-30)
//
// The expense ledgers that are clearly the cost of ONE invoice :
// the company's own discounts given on it. The Profit & Loss shows
// them under Gross Profit ("Direct Selling Expenses", then "Profit
// after Direct Selling Expenses"), and the Invoice-wise Profit &
// Loss takes its Discount from the same ledgers, so the two
// statements agree at that level.
//
// By code, never by a name : the ledger chosen on Posting Setup for
//   CAMPAIGN-DISCOUNT-MB / -SP / -AC
//   SPECIAL-DISCOUNT-MB / -SP / -AC      (special and line)
//   FRACTIONAL-DISCOUNT-MB / -SP / -AC
//   PROMOTIONAL-EXPENSES                 (gifts given with a bike)
// and the Discount ledger of every membership card.
//
// NOT in the list :
//   - a distributor's campaign : a receivable, not an expense
//   - PRICE-RED-EXPENSE : Price Adjustment posts to the same ledger
//     with no invoice, so the two statements could not agree
//   - EMI / MFS / POS / bank charges : not an invoice's own cost
//===============================================================

public static class DirectSellingLedgers
{
    // Gifts given with a bike : the cost of the company's own
    // accessories (owner 2026-11-30)
    public const string PromotionalExpenses = "PROMOTIONAL-EXPENSES";

    private static readonly string[] Purposes =
    {
        PromotionalExpenses,
        "CAMPAIGN-DISCOUNT-MB",
        "SPECIAL-DISCOUNT-MB",
        "FRACTIONAL-DISCOUNT-MB",
        PostingPurposes.CampaignDiscountSpareParts,
        PostingPurposes.SpecialDiscountSpareParts,
        PostingPurposes.FractionalDiscountSpareParts,
        PostingPurposes.CampaignDiscountAccessories,
        PostingPurposes.SpecialDiscountAccessories,
        PostingPurposes.FractionalDiscountAccessories
    };


    // The ledger codes (empty : nothing chosen yet)
    public static async Task<HashSet<string>> CodesAsync(
        AppDbContext context)
    {
        List<string?> setup =
            await context
                .Set<PostingSetupsEntity>()
                .AsNoTracking()
                .Where(x => Purposes.Contains(x.PurposeCode))
                .Select(x => x.LedgerCode)
                .ToListAsync();

        List<string?> cards =
            await context
                .Set<MembershipCardsEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => x.DiscountLedgerCode)
                .ToListAsync();

        return setup
            .Concat(cards)
            .Select(x => (x ?? string.Empty).Trim())
            .Where(x => x.Length > 0)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
    }
}
