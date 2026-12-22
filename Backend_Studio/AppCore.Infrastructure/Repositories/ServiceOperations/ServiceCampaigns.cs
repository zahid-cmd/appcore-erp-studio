//===============================================================
// Using
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.ServiceSettings;
using AppCore.Infrastructure.Persistence;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;

//===============================================================
// Service Campaign on a job (owner 2026-12-11 / 12).
//
// The campaign of a job card : a Service Campaign of Promotional
// Offers - Service that is Active, the JOB DATE inside its dates,
// the branch of the job in its branches, the brand of the bike its
// brand (a campaign with no brand : every brand) and the model of
// the bike among its bikes (no model on the campaign : every bike;
// an Exception model is left out).
//
// What it gives on the job bill (ServiceInvoicesRepository) :
//   * its free Customized Service, and every Labor Chart work on
//     that service's checklist : waived in full, on every visit
//   * its parts / lubricant discount rows
// Several campaigns fit : the one with a free service first, then
// the newest.
//===============================================================

internal sealed class LiveServiceCampaign
{
    public long Id { get; init; }

    public string OfferNo { get; init; } = string.Empty;

    public string Name { get; init; } = string.Empty;

    public string FundedBy { get; init; } = string.Empty;

    public string LedgerCode { get; init; } = string.Empty;

    public string Period { get; init; } = string.Empty;

    public long? BrandId { get; init; }

    public long? FreeServiceId { get; init; }

    public string FreeServiceName { get; init; } = string.Empty;

    public decimal FreeServiceCharge { get; init; }

    // The checklist of the free service : Labor Chart id -> its charge
    public Dictionary<long, decimal> Works { get; init; } = new();

    // (in the order of the checklist, for the screens and the prints)
    public List<LiveServiceCampaignWork> WorkRows { get; init; } = new();

    public string DiscountType { get; init; } = "Percent";

    public decimal DiscountValue { get; init; }

    // The parts rows (every target that is not a bike model)
    public List<PromotionalOfferTargets> Parts { get; init; } = new();

    public string PartsText { get; init; } = string.Empty;

    // Service Campaign "ProductType" rows : 1 = all Spare Parts,
    // 2 = all Lubricants (the category type)
    private static string ProductTypeOf(long id) =>
        id switch
        {
            1 => "Spare Parts",
            2 => "Lubricants",
            _ => "?"
        };

    // The discount of one part line : the most specific row (part >
    // sub category > category > product type > all); an Exception
    // row leaves the part out
    public decimal PartDiscount(long partId, long categoryId, long subCategoryId, string categoryType, long? partBrandId, decimal quantity, decimal gross)
    {
        if (gross <= 0m || Parts.Count == 0)
        {
            return 0m;
        }

        // Parts and lubricants are brand wide (owner 2026-12-12) : one
        // of another brand's category is not of the campaign. Such a
        // part does not get onto the job at all (Job Card Requirements).
        if (BrandId.HasValue && partBrandId.HasValue && partBrandId != BrandId)
        {
            return 0m;
        }

        bool Fits(PromotionalOfferTargets t) =>
            (t.TargetType == "Product" && t.TargetId == partId)
            || (t.TargetType == "SubCategory" && t.TargetId == subCategoryId)
            || (t.TargetType == "Category" && t.TargetId == categoryId)
            || (t.TargetType == "ProductType" && ProductTypeOf(t.TargetId) == categoryType);

        if (Parts.Any(t => t.IsExcluded && Fits(t)))
        {
            return 0m;
        }

        PromotionalOfferTargets? target =
            Parts.FirstOrDefault(t => !t.IsExcluded && t.TargetType == "Product" && t.TargetId == partId)
            ?? Parts.FirstOrDefault(t => !t.IsExcluded && t.TargetType == "SubCategory" && t.TargetId == subCategoryId)
            ?? Parts.FirstOrDefault(t => !t.IsExcluded && t.TargetType == "Category" && t.TargetId == categoryId)
            ?? Parts.FirstOrDefault(t => !t.IsExcluded && t.TargetType == "ProductType" && ProductTypeOf(t.TargetId) == categoryType)
            ?? Parts.FirstOrDefault(t => !t.IsExcluded && t.TargetType == "All");

        if (target == null)
        {
            return 0m;
        }

        string type = string.IsNullOrWhiteSpace(target.DiscountType) ? DiscountType : target.DiscountType!;

        decimal value = target.DiscountValue ?? DiscountValue;

        if (value <= 0m)
        {
            return 0m;
        }

        return type == "Amount"
            ? decimal.Round(Math.Min(value * quantity, gross), 0, MidpointRounding.AwayFromZero)
            : decimal.Round(gross * Math.Min(value, 100m) / 100m, 0, MidpointRounding.AwayFromZero);
    }
}

internal sealed class LiveServiceCampaignWork
{
    public long LaborChartId { get; init; }

    public string LaborCode { get; init; } = string.Empty;

    public string Name { get; init; } = string.Empty;

    public string Section { get; init; } = string.Empty;

    public int Minutes { get; init; }

    public decimal Charge { get; init; }
}

internal static class ServiceCampaigns
{
    public const string Channel = "ServiceCenter";

    public const string OfferType = "Service Campaign";

    public static Task<LiveServiceCampaign?> FindAsync(AppDbContext context, JobCards card) =>
        FindAsync(context, card.BranchId, card.JobDate, card.BrandManagementId, card.ModelId);

    public static async Task<LiveServiceCampaign?> FindAsync(AppDbContext context, long branchId, DateOnly date, long? brandId, long? modelId)
    {
        List<PromotionalOffers> offers =
            await context.Set<PromotionalOffers>().AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.Channel == Channel
                            && x.OfferType == OfferType
                            && x.Status == "Active"
                            && x.StartDate <= date
                            && x.EndDate >= date)
                .ToListAsync();

        string branch = branchId.ToString(System.Globalization.CultureInfo.InvariantCulture);

        offers =
            offers
                .Where(x => x.AllBranches
                            || (x.BranchIds ?? string.Empty)
                                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                                .Contains(branch))
                .Where(x => !x.BrandManagementId.HasValue || x.BrandManagementId == brandId)
                .ToList();

        if (offers.Count == 0)
        {
            return null;
        }

        List<long> ids = offers.Select(x => x.PromotionalOfferId).ToList();

        List<PromotionalOfferTargets> targets =
            await context.Set<PromotionalOfferTargets>().AsNoTracking()
                .Where(x => ids.Contains(x.PromotionalOfferId))
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        bool ForBike(PromotionalOffers o)
        {
            List<PromotionalOfferTargets> models =
                targets.Where(t => t.PromotionalOfferId == o.PromotionalOfferId && t.TargetType == "Model").ToList();

            if (models.Count == 0)
            {
                return true;
            }

            if (modelId == null || models.Any(t => t.IsExcluded && t.TargetId == modelId))
            {
                return false;
            }

            List<PromotionalOfferTargets> chosen = models.Where(t => !t.IsExcluded).ToList();

            return chosen.Count == 0 || chosen.Any(t => t.TargetId == modelId);
        }

        PromotionalOffers? offer =
            offers
                .Where(ForBike)
                .OrderByDescending(x => x.FreeCustomizedServiceId.HasValue)
                .ThenByDescending(x => x.PromotionalOfferId)
                .FirstOrDefault();

        if (offer == null)
        {
            return null;
        }

        decimal charge = 0m;

        var workRows = new List<LiveServiceCampaignWork>();

        if (offer.FreeCustomizedServiceId != null)
        {
            charge =
                await context.Set<CustomizedServices>().AsNoTracking()
                    .Where(x => x.CustomizedServiceId == offer.FreeCustomizedServiceId)
                    .Select(x => x.ServiceCharge)
                    .FirstOrDefaultAsync();

            workRows =
                (await (
                    from c in context.Set<CustomizedServiceChecklists>().AsNoTracking()
                    join l in context.Set<LaborChart>().AsNoTracking() on c.LaborChartId equals l.LaborChartId
                    where c.CustomizedServiceId == offer.FreeCustomizedServiceId && !l.IsDeleted
                    orderby c.SortOrder, c.CustomizedServiceChecklistId
                    select new { l.LaborChartId, l.LaborCode, l.OperationName, l.Section, l.StandardMinutes, l.ServiceCharge }
                ).ToListAsync())
                .Select(x => new LiveServiceCampaignWork
                {
                    LaborChartId = x.LaborChartId,
                    LaborCode = x.LaborCode ?? string.Empty,
                    Name = x.OperationName ?? string.Empty,
                    Section = x.Section ?? string.Empty,
                    Minutes = x.StandardMinutes,
                    Charge = x.ServiceCharge
                })
                .ToList();
        }

        List<PromotionalOfferTargets> parts =
            targets.Where(t => t.PromotionalOfferId == offer.PromotionalOfferId && t.TargetType != "Model").ToList();

        string Text(PromotionalOfferTargets t)
        {
            string type = string.IsNullOrWhiteSpace(t.DiscountType) ? offer.DiscountType : t.DiscountType!;

            decimal value = t.DiscountValue ?? offer.DiscountValue;

            string give = type == "Amount" ? $"Tk {value:0.##}" : $"{value:0.##}%";

            string name = t.TargetType == "All" ? "All parts" : t.TargetName;

            return t.IsExcluded ? $"{name} : none" : $"{name} : {give}";
        }

        return new LiveServiceCampaign
        {
            Id = offer.PromotionalOfferId,
            OfferNo = offer.OfferNo,
            Name = offer.OfferName,
            FundedBy = offer.FundedBy,
            LedgerCode = (offer.LedgerCode ?? string.Empty).Trim(),
            Period = $"{offer.StartDate:dd-MMM-yyyy} to {offer.EndDate:dd-MMM-yyyy}",
            BrandId = offer.BrandManagementId,
            FreeServiceId = offer.FreeCustomizedServiceId,
            FreeServiceName = offer.FreeServiceName ?? string.Empty,
            FreeServiceCharge = charge,
            Works = workRows.GroupBy(x => x.LaborChartId).ToDictionary(g => g.Key, g => g.First().Charge),
            WorkRows = workRows,
            DiscountType = offer.DiscountType,
            DiscountValue = offer.DiscountValue,
            Parts = parts,
            PartsText = string.Join(" | ", parts.Select(Text))
        };
    }
}
