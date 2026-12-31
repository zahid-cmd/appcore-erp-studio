//===============================================================
// Imports
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Domain.Entities.WarrantyManagement.SalesWarranty;
using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty;


//===============================================================
// Sales Warranty > Another Chassis (owner 2026-12-31) : a stock
// bike that gave a part to another bike is Part Missing until the
// part of the manufacturer is fitted on it. It can be sold; it is
// not handed over while the part is missing : the part is first
// taken from another stock bike (Warranty Stock > Bikes With Part
// Missing > Take From Another Bike). One rule, in one place.
//===============================================================

public static class WarrantyPartMissing
{
    public static async Task RequireCompleteAsync(AppDbContext context, long unitId, string chassisNo)
    {
        string reason = await ReasonAsync(context, unitId, chassisNo);

        if (reason.Length > 0)
        {
            throw new InvalidOperationException(reason);
        }
    }

    // '' = the bike is complete; else why it cannot be delivered.
    // Bike Delivery reads it with the sheet, so the page can say it
    // at once (owner 2027-01-01), before anything is saved.
    public static async Task<string> ReasonAsync(AppDbContext context, long unitId, string chassisNo)
    {
        if (unitId <= 0)
        {
            return string.Empty;
        }

        var missing =
            await (from p in context.Set<SalesWarrantyClaimParts>().AsNoTracking()
                   join c in context.Set<SalesWarrantyClaims>().AsNoTracking() on p.SalesWarrantyClaimId equals c.SalesWarrantyClaimId
                   where !c.IsDeleted && p.Source == "Another Chassis" && p.ReceivedDate == null && p.DonorUnitId == unitId
                   orderby p.SalesWarrantyClaimPartId
                   select new { p.PartName, c.ClaimNo })
                .ToListAsync();

        if (missing.Count == 0)
        {
            return string.Empty;
        }

        string parts = string.Join(", ", missing.Select(x => $"{x.PartName} ({x.ClaimNo})"));

        return
            $"Chassis {chassisNo} cannot be delivered : a part of it was given to another bike and is still missing : {parts}. "
            + "Take the part from another bike in stock (Warranty Stock > Bikes With Part Missing), or wait for the part of the manufacturer.";
    }
}
