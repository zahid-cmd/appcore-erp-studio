//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Common;


//===============================================================
// Whole taka (owner 2026-11-28)
//
// Every amount of money is whole taka : typed amounts may not
// carry paisa (they are refused on save), and amounts the system
// works out are rounded to whole taka (half away from zero).
// Percentages, rates, unit costs and quantities keep decimals.
//===============================================================

public static class Taka
{
    // Rounded to whole taka, half away from zero
    public static decimal Whole(decimal value) =>
        decimal.Round(value, 0, MidpointRounding.AwayFromZero);

    public static bool IsWhole(decimal value) =>
        decimal.Truncate(value) == value;

    // Refuses an amount with paisa : "<label> must be whole taka
    // (no paisa)."
    public static decimal Check(decimal value, string label)
    {
        if (!IsWhole(value))
        {
            throw new InvalidOperationException($"{label} must be whole taka (no paisa).");
        }

        return value;
    }

    public static decimal? Check(decimal? value, string label) =>
        value.HasValue ? Check(value.Value, label) : null;
}
