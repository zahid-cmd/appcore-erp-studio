//===============================================================
// Using
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.MembershipManagement.MembershipAssignment;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Domain.Entities.Settings.ServiceSettings;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;

//===============================================================
// Job Card Requirements : the discount a line is expected to take
// on the job bill (owner 2026-12-15). Read only, nothing is saved.
//
// The same rules as the bill (ServiceInvoicesRepository) :
//   * the customer's active membership : its rate by line
//   * the Service Campaign of the bike on the job date : its free
//     service, its works and its parts rows (own brand only)
//   * a line takes the better of the two, never both; the same
//     amount from both : the card wins
// A free line takes none. The bill counts again on its own date.
//===============================================================

public partial class JobCardsRepository
{
    public async Task<JobRequirementProjectionDto> GetRequirementProjectionAsync(Guid publicId, SaveJobRequirementDto dto)
    {
        JobCards card = await LoadAsync(publicId);

        JobRequirementProjectionDto result = await ProjectAsync(_context, card, dto.Parts ?? new(), dto.Services ?? new());

        // The Estimate Charge paid on the estimate of this job : it
        // comes off the bill when the job is on the day of the
        // estimate (owner 2026-12-18), so it is shown here too
        var paid = await Est.PaidChargeAsync(_context, card.JobCardId, card.JobDate);

        if (paid.Estimate != null && paid.SameDay && card.JobType != Ws.Internal)
        {
            result.EstimateChargeLess = paid.Estimate.ChargeTotal;
            result.EstimateChargeText = $"{paid.Estimate.ChargeName} paid on {Est.Name(paid.Estimate.EstimateNo, paid.Estimate.Version)}";
        }

        return result;
    }

    // The same count for a card that is not made yet : the Service
    // Estimate sends its customer, bike, date and lines (owner
    // 2026-12-17). Of the card only CustomerId, JobDate, BranchId,
    // BrandManagementId and ModelId are read.
    internal static async Task<JobRequirementProjectionDto> ProjectAsync(AppCore.Infrastructure.Persistence.AppDbContext _context, JobCards card, List<JobCardPartDto> parts, List<JobCardServiceDto> services)
    {
        var result = new JobRequirementProjectionDto();

        decimal[] partAmount = parts.Select(x => Ws.Round(x.Quantity * x.Rate)).ToArray();
        decimal[] serviceAmount = services.Select(x => x.IsFree ? 0m : Ws.Round(x.Quantity * x.Rate)).ToArray();

        decimal[] partMember = new decimal[parts.Count];
        decimal[] serviceMember = new decimal[services.Count];

        //-------------------------------------------------------
        // The places of the spare parts (category, sub category,
        // the category's brand and type)
        //-------------------------------------------------------
        List<long> spareIds =
            parts.Where(x => x.ItemKind == Wp.SparePart && x.ItemId != null).Select(x => x.ItemId!.Value).Distinct().ToList();

        var places =
            spareIds.Count == 0
                ? new()
                : (await _context.Set<SpareParts>().AsNoTracking()
                        .Where(x => spareIds.Contains(x.SparePartId))
                        .Select(x => new { x.SparePartId, x.ProductCategoryId, x.ProductSubCategoryId })
                        .ToListAsync())
                    .ToDictionary(x => x.SparePartId);

        List<long> categoryIds = places.Values.Select(x => x.ProductCategoryId).Distinct().ToList();

        var categories =
            (await _context.Set<ProductCategory>().AsNoTracking()
                .Where(x => categoryIds.Contains(x.ProductCategoryId))
                .Select(x => new { x.ProductCategoryId, x.BrandManagementId, x.CategoryType })
                .ToListAsync())
            .ToDictionary(x => x.ProductCategoryId);

        bool Lubricant(JobCardPartDto x) =>
            x.ItemKind == Wp.SparePart && x.ItemId != null
            && places.TryGetValue(x.ItemId.Value, out var place)
            && categories.TryGetValue(place.ProductCategoryId, out var category)
            && (category.CategoryType ?? string.Empty).Trim() == Sb.Lubricants;

        //-------------------------------------------------------
        // The membership discount
        //-------------------------------------------------------
        if (card.CustomerId != null
            && !AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOff(AppCore.Application.Platform.Tenancy.ModuleKeys.Membership))
        {
            DateOnly date = card.JobDate;

            var members =
                await _context.Set<MembershipStatus>().AsNoTracking()
                    .Where(x => x.CustomerId == card.CustomerId && !x.IsDeleted && x.Status == Sb.MembershipActive && x.StartDate <= date && x.ExpiryDate >= date)
                    .Select(x => new
                    {
                        x.MembershipId,
                        x.MembershipNo,
                        x.MembershipCardId,
                        x.ExpiryDate,
                        Service = x.ServiceChargeDiscountPercent,
                        Spare = x.SparePartsDiscountPercent,
                        Lubricant = x.LubricantDiscountPercent,
                        Accessory = x.AccessoriesDiscountPercent
                    })
                    .ToListAsync();

            decimal Share(decimal amount, decimal percent) =>
                amount <= 0m || percent <= 0m ? 0m : decimal.Round(amount * Math.Min(percent, 100m) / 100m, 0, MidpointRounding.AwayFromZero);

            decimal PartRate(JobCardPartDto x, decimal spare, decimal lubricant, decimal accessory) =>
                x.ItemKind == Wp.Accessory ? accessory : Lubricant(x) ? lubricant : spare;

            // (a line a membership free service pays takes none)
            decimal ServiceRate(JobCardServiceDto x, decimal service) =>
                x.IsFree || x.ItemKind == "Membership" ? 0m : service;

            var member =
                members
                    .Select(m => new
                    {
                        Row = m,
                        Gives =
                            parts.Select((x, i) => Share(partAmount[i], PartRate(x, m.Spare, m.Lubricant, m.Accessory))).Sum()
                            + services.Select((x, i) => Share(serviceAmount[i], ServiceRate(x, m.Service))).Sum()
                    })
                    .Where(x => x.Gives > 0m)
                    .OrderByDescending(x => x.Gives)
                    .ThenByDescending(x => x.Row.ExpiryDate)
                    .ThenBy(x => x.Row.MembershipId)
                    .Select(x => x.Row)
                    .FirstOrDefault();

            if (member != null)
            {
                result.MembershipNo = member.MembershipNo ?? string.Empty;

                result.MembershipCardName =
                    await _context.Set<AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipCards>().AsNoTracking()
                        .Where(x => x.MembershipCardId == member.MembershipCardId)
                        .Select(x => x.CardName)
                        .FirstOrDefaultAsync() ?? string.Empty;

                for (int i = 0; i < parts.Count; i++)
                {
                    partMember[i] = Share(partAmount[i], PartRate(parts[i], member.Spare, member.Lubricant, member.Accessory));
                }

                for (int i = 0; i < services.Count; i++)
                {
                    serviceMember[i] = Share(serviceAmount[i], ServiceRate(services[i], member.Service));
                }
            }
        }

        //-------------------------------------------------------
        // The Service Campaign of the bike on the job date
        //-------------------------------------------------------
        decimal[] partCampaign = new decimal[parts.Count];
        decimal[] serviceCampaign = new decimal[services.Count];

        LiveServiceCampaign? campaign = await ServiceCampaigns.FindAsync(_context, card);

        if (campaign != null)
        {
            result.CampaignNo = campaign.OfferNo;
            result.CampaignName = campaign.Name;

            bool Package(JobCardServiceDto x) =>
                x.ItemKind == "Customized" || (x.ItemKind == "Other" && Sb.IsOpeningService(x.ItemCode));

            List<long> otherIds =
                services
                    .Where(x => Package(x) && x.ItemId != null && x.ItemId != campaign.FreeServiceId)
                    .Select(x => x.ItemId!.Value)
                    .Distinct()
                    .ToList();

            Dictionary<long, List<long>> otherWorks =
                campaign.FreeServiceId == null || otherIds.Count == 0
                    ? new Dictionary<long, List<long>>()
                    : (await _context.Set<CustomizedServiceChecklists>().AsNoTracking()
                            .Where(x => otherIds.Contains(x.CustomizedServiceId))
                            .Select(x => new { x.CustomizedServiceId, x.LaborChartId })
                            .ToListAsync())
                        .GroupBy(x => x.CustomizedServiceId)
                        .ToDictionary(g => g.Key, g => g.Select(x => x.LaborChartId).ToList());

            for (int i = 0; i < services.Count; i++)
            {
                JobCardServiceDto x = services[i];
                decimal amount = serviceAmount[i];

                if (amount <= 0m || x.IsFree || x.ItemKind == "Membership" || x.ItemId == null || campaign.FreeServiceId == null)
                {
                    continue;
                }

                decimal give = 0m;

                if (x.ItemKind == "LaborChart" && campaign.Works.ContainsKey(x.ItemId.Value))
                {
                    give = amount;
                }
                else if (Package(x) && x.ItemId == campaign.FreeServiceId)
                {
                    give = amount;
                }
                else if (Package(x) && otherWorks.TryGetValue(x.ItemId.Value, out List<long>? works))
                {
                    decimal common = works.Where(campaign.Works.ContainsKey).Distinct().Sum(w => campaign.Works[w]);

                    give = Math.Min(amount, Math.Min(Ws.Round(common), Ws.Round(campaign.FreeServiceCharge)));
                }

                serviceCampaign[i] = Math.Min(give, amount);
            }

            for (int i = 0; i < parts.Count; i++)
            {
                JobCardPartDto x = parts[i];
                decimal amount = partAmount[i];

                if (amount <= 0m || campaign.Parts.Count == 0 || x.ItemKind != Wp.SparePart || x.ItemId == null
                    || !places.TryGetValue(x.ItemId.Value, out var place))
                {
                    continue;
                }

                bool known = categories.TryGetValue(place.ProductCategoryId, out var category);

                decimal give =
                    campaign.PartDiscount(
                        x.ItemId.Value,
                        place.ProductCategoryId,
                        place.ProductSubCategoryId,
                        known ? (category!.CategoryType ?? string.Empty).Trim() : string.Empty,
                        known ? category!.BrandManagementId : null,
                        x.Quantity,
                        amount);

                partCampaign[i] = Math.Min(give, amount);
            }
        }

        //-------------------------------------------------------
        // The better of the two, never both (the same : the card)
        //-------------------------------------------------------
        // The rate to show : the discount is in whole taka, so its
        // share of the amount reads 5.02; the simplest rate (5, 2.5,
        // ...) that gives the same taka is the rate that was used
        decimal Rate(decimal amount, decimal discount)
        {
            if (amount <= 0m || discount <= 0m)
            {
                return 0m;
            }

            decimal exact = discount * 100m / amount;

            decimal[] tries =
            {
                Math.Round(exact, 0, MidpointRounding.AwayFromZero),
                Math.Round(exact * 2m, 0, MidpointRounding.AwayFromZero) / 2m,
                Math.Round(exact * 4m, 0, MidpointRounding.AwayFromZero) / 4m,
                Math.Round(exact, 1, MidpointRounding.AwayFromZero)
            };

            foreach (decimal rate in tries)
            {
                if (rate > 0m && decimal.Round(amount * rate / 100m, 0, MidpointRounding.AwayFromZero) == discount)
                {
                    return rate;
                }
            }

            return Math.Round(exact, 2, MidpointRounding.AwayFromZero);
        }

        JobRequirementDiscountDto Line(decimal amount, decimal member, decimal offer)
        {
            bool byCampaign = offer > 0m && offer > member;
            decimal discount = byCampaign ? offer : member;

            return new JobRequirementDiscountDto
            {
                Discount = discount,
                Source = discount <= 0m ? string.Empty : byCampaign ? "Campaign" : "Member",
                Percent = Rate(amount, discount),
                IsFree = discount > 0m && discount >= amount
            };
        }

        for (int i = 0; i < parts.Count; i++)
        {
            result.Parts.Add(Line(partAmount[i], partMember[i], partCampaign[i]));
        }

        for (int i = 0; i < services.Count; i++)
        {
            result.Services.Add(Line(serviceAmount[i], serviceMember[i], serviceCampaign[i]));
        }

        return result;
    }
}
