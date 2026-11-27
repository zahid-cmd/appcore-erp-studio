//===============================================================
// Namespace
//===============================================================

using System.Linq;

namespace AppCore.Domain.Common;


//===============================================================
// HS code (Harmonized System) as printed on the Mushak 6.3
// (2026-11-23). Digits and dots only, at most 20 (8711.20.00);
// "" = none.
//===============================================================

public static class HsCodes
{
    public static string Clean(string? value)
    {
        string clean =
            new string((value ?? string.Empty).Where(c => char.IsDigit(c) || c == '.').ToArray()).Trim('.');

        if (clean.Length > 20)
        {
            throw new InvalidOperationException("The HS code can be at most 20 characters (e.g. 8711.20.00).");
        }

        if (clean.Length > 0 && clean.Count(char.IsDigit) < 4)
        {
            throw new InvalidOperationException("The HS code needs at least 4 digits (e.g. 8711.20.00).");
        }

        return clean;
    }
}
