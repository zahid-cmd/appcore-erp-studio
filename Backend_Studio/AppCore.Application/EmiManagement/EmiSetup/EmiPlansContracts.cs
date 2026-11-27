//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EmiManagement.EmiSetup;

//===============================================================
// EMI Plans (EMI Management > EMI Setup, hand-written page) : the
// rules of the company's own instalments (In-House EMI).
//===============================================================

// Read and save (PublicId and Code are ignored on save)
public class EmiPlanDto
{
    public long EmiPlanId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // Flat / Reducing / LumpSum / None
    public string InterestMethod { get; set; } = "Flat";

    // Percent a year (Flat, Reducing)
    public decimal InterestRate { get; set; }

    // Lump Sum : Tk LumpInterestAmount a month for each Tk
    // LumpBaseAmount
    public decimal LumpBaseAmount { get; set; }

    public decimal LumpInterestAmount { get; set; }

    // Proportionate / FullSlab
    public string LumpBasis { get; set; } = "Proportionate";

    public int MinMonths { get; set; } = 3;

    public int MaxMonths { get; set; } = 12;

    // The least down payment, of the price
    public decimal MinDownPaymentPercent { get; set; }

    // Percent (of the price) / Fixed (Tk)
    public string DownPaymentType { get; set; } = "Percent";

    // The least down payment in Tk, when the type is Fixed
    public decimal MinDownPaymentAmount { get; set; }

    // None / Fixed / Percent
    public string PenaltyType { get; set; } = "None";

    public decimal PenaltyValue { get; set; }

    public int GraceDays { get; set; }

    // Early closing : percent of the interest not yet due given up
    public decimal RebatePercent { get; set; } = 100;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}

public class EmiPlanDefaultsDto
{
    // (the next Flat plan : kept for older pages)
    public string NextCode { get; set; } = string.Empty;

    // The code and the name the next plan of each interest method
    // will get
    public List<EmiPlanNextDto> Next { get; set; } = new();
}

public class EmiPlanNextDto
{
    // Flat / Reducing / LumpSum / None
    public string InterestMethod { get; set; } = string.Empty;

    // EPF-001 / EPR-001 / EPX-001 / EPN-001
    public string Code { get; set; } = string.Empty;

    // Plan 1 - Flat Rate
    public string Name { get; set; } = string.Empty;
}


//===============================================================
// The instalment of a plan (the same rule on the page) :
//   Flat      interest = amount x rate % x months / 12
//             instalment = (amount + interest) / months
//   Reducing  instalment = amount x i / (1 - (1 + i) ^ -months),
//             i = rate % / 12
//   LumpSum   interest = units x interest of a base x months,
//             units = amount / base (Proportionate) or the next
//             whole number of it (FullSlab : a part of a base
//             counts as a full base); spread like Flat
//   None      instalment = amount / months
//
// Whole taka only (owner 2026-11-25) : the instalment is rounded
// UP to the next taka, no paisa. The interest stays what the rate
// gives (Flat 10% a year on 80,000 for 12 months = 8,000), so the
// LAST instalment is what is left : a little lower than the
// others.
//===============================================================

public static class EmiPlanMath
{
    public const string Flat = "Flat";
    public const string Reducing = "Reducing";
    public const string LumpSum = "LumpSum";
    public const string None = "None";

    // Lump Sum : how a part of a base amount is counted
    public const string LumpProportionate = "Proportionate";
    public const string LumpFullSlab = "FullSlab";

    // The methods, in the order of the page
    public static readonly string[] Methods = { Flat, Reducing, LumpSum, None };

    // Whatever was sent -> one of the methods (Flat when unknown)
    public static string Method(string? value) =>
        Methods.FirstOrDefault(x => string.Equals(x, (value ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase)) ?? Flat;

    public static string Basis(string? value) =>
        string.Equals((value ?? string.Empty).Trim(), LumpFullSlab, StringComparison.OrdinalIgnoreCase) ? LumpFullSlab : LumpProportionate;

    // The code of a plan is by its interest method (owner
    // 2026-11-25) : EPF-001 Flat, EPR-001 Reducing, EPX-001 Lump
    // Sum, EPN-001 None
    public static string CodePrefix(string method) =>
        method == Reducing ? "EPR" : method == LumpSum ? "EPX" : method == None ? "EPN" : "EPF";

    // Flat Rate / Reducing Balance / Lump Sum / No Interest
    public static string MethodLabel(string method) =>
        method == Reducing ? "Reducing Balance" : method == LumpSum ? "Fixed Interest" : method == None ? "No Interest" : "Flat Rate";

    // The whole interest of a Lump Sum plan on an amount
    public static decimal LumpInterest(decimal amount, int months, decimal lumpBase, decimal lumpInterest, string? lumpBasis)
    {
        if (amount <= 0 || months <= 0 || lumpBase <= 0 || lumpInterest <= 0)
        {
            return 0;
        }

        decimal units = amount / lumpBase;

        if (Basis(lumpBasis) == LumpFullSlab)
        {
            units = Math.Ceiling(units);
        }

        return Taka(units * lumpInterest * months);
    }

    public const string DownPercent = "Percent";
    public const string DownFixed = "Fixed";

    // Up to the next whole taka (12.00 stays 12, 12.01 is 13)
    public static decimal Taka(decimal value) =>
        value <= 0 ? 0 : Math.Ceiling(Math.Round(value, 2, MidpointRounding.AwayFromZero));

    // The least down payment of a plan on an invoice total
    public static decimal LeastDown(string type, decimal percent, decimal fixedAmount, decimal total) =>
        type == DownFixed
            ? Math.Max(0, fixedAmount)
            : Math.Round(total * percent / 100m, 2, MidpointRounding.AwayFromZero);

    // The instalments of an amount, one row a month. The two
    // parts of an instalment are whole taka too (owner
    // 2026-11-26 : no paisa on vouchers) : the interest of a month
    // is whole, the principal is the rest of the instalment, and
    // the last instalment takes what is left of both, so the
    // totals stay exactly the amount and the whole interest.
    public static List<(decimal Principal, decimal Interest)> Rows
    (
        string method,
        decimal yearlyRate,
        decimal amount,
        int months,
        decimal lumpBase = 0,
        decimal lumpInterest = 0,
        string? lumpBasis = null
    )
    {
        List<(decimal Principal, decimal Interest)> rows = new();

        if (amount <= 0 || months <= 0)
        {
            return rows;
        }

        static decimal Round2(decimal value) =>
            Math.Round(value, 2, MidpointRounding.AwayFromZero);

        bool flat = method == Flat && yearlyRate > 0;
        bool reducing = method == Reducing && yearlyRate > 0;

        bool lump = method == LumpSum && lumpBase > 0 && lumpInterest > 0;

        // Flat and Lump Sum : the whole interest is known at the
        // start, in whole taka, and is spread over the months
        bool spread = flat || lump;

        decimal flatInterest =
            flat ? Taka(amount * yearlyRate / 100m * months / 12m)
            : lump ? LumpInterest(amount, months, lumpBase, lumpInterest, lumpBasis)
            : 0;

        decimal instalment;

        if (spread)
        {
            instalment = Taka((amount + flatInterest) / months);
        }
        else if (reducing)
        {
            double i = (double)yearlyRate / 1200d;

            instalment = Taka((decimal)((double)amount * i / (1d - Math.Pow(1d + i, -months))));
        }
        else
        {
            instalment = Taka(amount / months);
        }

        // Flat and Lump Sum : the interest of a month, whole taka
        decimal evenInterest = Math.Floor(flatInterest / months);
        decimal monthRate = yearlyRate / 1200m;

        decimal balance = amount;
        decimal interestLeft = flatInterest;

        for (int no = 1; no <= months; no++)
        {
            bool last = no == months;

            decimal interest;
            decimal principal;

            if (reducing)
            {
                // (whole taka, to the nearest)
                interest = Math.Round(balance * monthRate, 0, MidpointRounding.AwayFromZero);

                if (last)
                {
                    // what is left, up to the next taka
                    principal = balance;
                    interest = Math.Max(0, Taka(principal + interest) - principal);
                }
                else
                {
                    principal = Math.Min(balance, Math.Max(0, instalment - interest));
                }
            }
            else if (spread)
            {
                if (last)
                {
                    principal = balance;
                    interest = Math.Max(0, interestLeft);
                }
                else
                {
                    interest = Math.Min(evenInterest, Math.Max(0, interestLeft));
                    principal = Math.Min(balance, Math.Max(0, instalment - interest));
                }
            }
            else
            {
                principal = last ? balance : Math.Min(balance, instalment);
                interest = 0;
            }

            balance -= principal;
            interestLeft -= interest;

            rows.Add((principal, interest));
        }

        return rows;
    }

    // The instalment of a month (the last one may be lower) and
    // the whole interest
    public static (decimal Instalment, decimal Interest) Instalment
    (
        string method,
        decimal yearlyRate,
        decimal amount,
        int months,
        decimal lumpBase = 0,
        decimal lumpInterest = 0,
        string? lumpBasis = null
    )
    {
        List<(decimal Principal, decimal Interest)> rows = Rows(method, yearlyRate, amount, months, lumpBase, lumpInterest, lumpBasis);

        return rows.Count == 0
            ? (0, 0)
            : (rows[0].Principal + rows[0].Interest, rows.Sum(x => x.Interest));
    }
}


//===============================================================
// EMI Plans repository
//===============================================================

public interface IEmiPlansRepository
{
    Task<List<EmiPlanDto>> GetListAsync();

    Task<EmiPlanDto> GetAsync(Guid publicId);

    Task<EmiPlanDefaultsDto> GetDefaultsAsync();

    Task<EmiPlanDto> CreateAsync(EmiPlanDto dto, long userId);

    Task UpdateAsync(Guid publicId, EmiPlanDto dto, long userId);

    Task DeleteAsync(Guid publicId, long userId);

    // The most recently deleted plan back : its code; null = none
    Task<string?> RestoreAsync(long userId);
}
