using AppCore.Application.Platform.Accounting;
using AppCore.Domain.Common;

namespace AppCore.Infrastructure.Platform.Accounting;

//===============================================================
// Journal groups in the owner's format (2026-11-29) :
//   one debit  : many credits
//   many debits : one credit
//   one debit  : one credit
// never many debits against many credits in one group.
//
// Shape() takes the lines of a journal as they were built and
// splits every mixed group :
//   - the main line stays in the group : the party's line
//     (customer, supplier), else the biggest line;
//   - every other line of the main line's side (a discount, a
//     deduction) becomes a group of its own, against the part it
//     takes from the other side - first a line of the very same
//     amount, then the "absorber" ledgers (the sales ledgers, in
//     proportion), then whatever is left;
//   - what is left of the other side stays with the main line.
// A ledger of the other side can so show as two lines (Sales :
// the customer's part, the discount's part). The totals of every
// ledger are the same as before; only the grouping changes.
//===============================================================

public static class JournalGroupShaper
{
    public static List<VoucherPostingLine> Shape
    (
        List<VoucherPostingLine> journal,
        ICollection<string>? absorbers = null,
        // (owner 2026-12-15) a discount given on certain items only
        // (a campaign, a membership discount) : the ledgers it is
        // taken from first, with the amount of each - the sales
        // ledger of its OWN items, not a share of every item
        IDictionary<VoucherPostingLine, List<(string LedgerCode, decimal Amount)>>? own = null
    )
    {
        HashSet<string> absorb =
            new(absorbers ?? Array.Empty<string>(), StringComparer.OrdinalIgnoreCase);

        HashSet<int> used =
            journal.Select(x => x.GroupNo).ToHashSet();

        List<VoucherPostingLine> result = new();

        foreach (var group in journal.GroupBy(x => x.GroupNo).OrderBy(g => g.Key))
        {
            List<VoucherPostingLine> debits = group.Where(x => x.Debit > 0m).ToList();

            List<VoucherPostingLine> credits = group.Where(x => x.Credit > 0m).ToList();

            if (debits.Count <= 1 || credits.Count <= 1)
            {
                result.AddRange(group);

                continue;
            }

            // The main line : the party's, else the biggest
            VoucherPostingLine main =
                group
                    .OrderByDescending(x => string.IsNullOrWhiteSpace(x.PartyCode) ? 0 : 1)
                    .ThenByDescending(x => x.Debit + x.Credit)
                    .First();

            bool mainIsDebit = main.Debit > 0m;

            List<VoucherPostingLine> minors =
                (mainIsDebit ? debits : credits).Where(x => !ReferenceEquals(x, main)).ToList();

            // The other side, with what is left of each line
            List<(VoucherPostingLine Line, decimal Left)> other =
                (mainIsDebit ? credits : debits)
                    .Select(x => (x, x.Debit + x.Credit))
                    .ToList();

            List<List<VoucherPostingLine>> split = new();

            foreach (VoucherPostingLine minor in minors)
            {
                decimal need = minor.Debit + minor.Credit;

                List<VoucherPostingLine> mine = new() { minor };

                void Take(int index, decimal amount)
                {
                    if (amount <= 0m)
                    {
                        return;
                    }

                    VoucherPostingLine source = other[index].Line;

                    mine.Add(Piece(source, amount, !mainIsDebit));

                    other[index] = (source, other[index].Left - amount);

                    need -= amount;
                }

                // 0. its own items first (when the caller says which)
                if (own != null && own.TryGetValue(minor, out List<(string LedgerCode, decimal Amount)>? mineFirst))
                {
                    foreach ((string ledgerCode, decimal amount) in mineFirst)
                    {
                        int at =
                            other.FindIndex(x => x.Left > 0m && string.Equals(x.Line.LedgerCode, ledgerCode, StringComparison.OrdinalIgnoreCase));

                        if (at >= 0 && need > 0m)
                        {
                            Take(at, Math.Min(Math.Min(amount, need), other[at].Left));
                        }
                    }
                }

                // 1. a line of the very same amount (its own pair)
                int same =
                    need > 0m
                        ? other.FindIndex(x => x.Left == need && !absorb.Contains(x.Line.LedgerCode))
                        : -1;

                if (same >= 0)
                {
                    Take(same, need);
                }

                // 2. the absorbers, in proportion of what they have left
                if (need > 0m)
                {
                    List<int> pool =
                        Enumerable.Range(0, other.Count)
                            .Where(i => other[i].Left > 0m && absorb.Contains(other[i].Line.LedgerCode))
                            .ToList();

                    decimal poolTotal = pool.Sum(i => other[i].Left);

                    if (poolTotal > 0m)
                    {
                        decimal want = Math.Min(need, poolTotal);

                        decimal given = 0m;

                        for (int k = 0; k < pool.Count; k++)
                        {
                            int i = pool[k];

                            // A whole taka amount is shared in whole
                            // taka (owner 2026-12-01) : 20 over two
                            // sales ledgers is 10 + 10, not 9.68 + 10.32
                            decimal share = want * other[i].Left / poolTotal;

                            decimal part =
                                k == pool.Count - 1
                                    ? want - given
                                    : Taka.IsWhole(want)
                                        ? Taka.Whole(share)
                                        : decimal.Round(share, 2, MidpointRounding.AwayFromZero);

                            part = Math.Min(part, want - given);

                            part = Math.Min(part, other[i].Left);

                            given += part;

                            Take(i, part);
                        }
                    }
                }

                // 3. whatever is left, line by line
                for (int i = 0; i < other.Count && need > 0m; i++)
                {
                    Take(i, Math.Min(need, other[i].Left));
                }

                split.Add(mine);
            }

            // The main line with what is left of the other side
            result.Add(main);

            for (int i = 0; i < other.Count; i++)
            {
                if (other[i].Left > 0m)
                {
                    result.Add(
                        other[i].Left == other[i].Line.Debit + other[i].Line.Credit
                            ? other[i].Line
                            : Piece(other[i].Line, other[i].Left, !mainIsDebit, group.Key));
                }
            }

            // Each of the others in the next free group number
            int next = group.Key;

            foreach (List<VoucherPostingLine> mine in split)
            {
                do
                {
                    next++;
                }
                while (used.Contains(next));

                used.Add(next);

                foreach (VoucherPostingLine line in mine)
                {
                    line.GroupNo = next;

                    result.Add(line);
                }
            }
        }

        return result;
    }

    private static VoucherPostingLine Piece
    (
        VoucherPostingLine source,
        decimal amount,
        bool debit,
        int? groupNo = null
    )
    {
        return new VoucherPostingLine
        {
            GroupNo = groupNo ?? source.GroupNo,
            LedgerCode = source.LedgerCode,
            Debit = debit ? amount : 0m,
            Credit = debit ? 0m : amount,
            Narration = source.Narration,
            PartyType = source.PartyType,
            PartyCode = source.PartyCode,
            BranchId = source.BranchId
        };
    }
}
