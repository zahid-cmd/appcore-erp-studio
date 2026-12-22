//===============================================================
// Using
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Domain.Entities.Settings.ServiceSettings;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;

//===============================================================
// Job cards : the Service Campaign of a bike (owner 2026-12-11).
// Read only : the job bill applies it (ServiceInvoicesRepository,
// ServiceCampaigns). A saved job card : by its own branch, brand,
// model and job date.
//===============================================================

public partial class JobCardsRepository
{
    public async Task<JobCardCampaignDto?> GetCampaignAsync(long? branchId, long? brandId, long? modelId, string? jobDate, Guid? publicId)
    {
        LiveServiceCampaign? campaign;

        if (publicId != null)
        {
            JobCards? card = await Cards.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted);

            if (card == null || card.JobType == Ws.Internal)
            {
                return null;
            }

            campaign = await ServiceCampaigns.FindAsync(_context, card);
        }
        else
        {
            if (branchId == null || branchId <= 0)
            {
                return null;
            }

            // (the brand of the model, when the page did not tell it)
            if (brandId == null && modelId != null)
            {
                brandId =
                    await (
                        from s in _context.Set<ProductSubCategory>().AsNoTracking()
                        join c in _context.Set<ProductCategory>().AsNoTracking() on s.ProductCategoryId equals c.ProductCategoryId
                        where s.ProductSubCategoryId == modelId
                        select c.BrandManagementId
                    ).FirstOrDefaultAsync();
            }

            campaign =
                await ServiceCampaigns.FindAsync(
                    _context,
                    branchId.Value,
                    HrCalendar.ParseDay(jobDate) ?? HrCalendar.Today(),
                    brandId,
                    modelId);
        }

        return CampaignDto(campaign);
    }

    // A job card opened for reading : its campaign, and the checklist
    // of its own Customized Service (the General / Special Service
    // line, else the first Customized line) for the job card print
    private async Task FillCampaignAsync(JobCardDto dto, JobCards card)
    {
        if (card.JobType != Ws.Internal)
        {
            dto.Campaign = CampaignDto(await ServiceCampaigns.FindAsync(_context, card));
        }

        var lines =
            await _context.Set<JobCardServices>().AsNoTracking()
                .Where(x => x.JobCardId == card.JobCardId && x.ItemId != null && (x.ItemKind == "Other" || x.ItemKind == "Customized"))
                .OrderBy(x => x.LineNo)
                .Select(x => new { x.ItemKind, x.ItemId, x.ItemCode, x.ItemName })
                .ToListAsync();

        var own =
            lines.FirstOrDefault(x => x.ItemKind == "Other" && Sb.IsOpeningService(x.ItemCode))
            ?? lines.FirstOrDefault(x => x.ItemKind == "Customized");

        if (own == null)
        {
            return;
        }

        dto.ServiceChecklistName = own.ItemName;

        dto.ServiceWorks =
            (await (
                from c in _context.Set<CustomizedServiceChecklists>().AsNoTracking()
                join l in _context.Set<LaborChart>().AsNoTracking() on c.LaborChartId equals l.LaborChartId
                where c.CustomizedServiceId == own.ItemId && !l.IsDeleted
                orderby c.SortOrder, c.CustomizedServiceChecklistId
                select new { l.LaborChartId, l.LaborCode, l.OperationName, l.Section, l.StandardMinutes, l.ServiceCharge }
            ).ToListAsync())
            .Select(x => new JobCardCampaignWorkDto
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

    // Job Card Requirements (owner 2026-12-12) : a Labor Chart work
    // that is on the checklist of a service of the job (its General /
    // Special Service line, or a Customized Service on it) is covered
    // by that service. Entered again it would be charged twice, so
    // the requirement is refused. The page does not offer such a
    // work; this is the lock behind it.
    private async Task RefuseCoveredWorksAsync(List<JobCardServices> services)
    {
        var own =
            services
                .Where(x => x.ItemId != null
                            && (x.ItemKind == "Customized" || (x.ItemKind == "Other" && Sb.IsOpeningService(x.ItemCode))))
                .Select(x => new { Id = x.ItemId!.Value, x.ItemName })
                .ToList();

        List<long> works =
            services.Where(x => x.ItemKind == "LaborChart" && x.ItemId != null).Select(x => x.ItemId!.Value).Distinct().ToList();

        if (own.Count == 0 || works.Count == 0)
        {
            return;
        }

        List<long> ownIds = own.Select(x => x.Id).Distinct().ToList();

        var hit =
            await _context.Set<CustomizedServiceChecklists>().AsNoTracking()
                .Where(x => ownIds.Contains(x.CustomizedServiceId) && works.Contains(x.LaborChartId))
                .OrderBy(x => x.CustomizedServiceChecklistId)
                .Select(x => new { x.CustomizedServiceId, x.LaborChartId })
                .FirstOrDefaultAsync();

        if (hit == null)
        {
            return;
        }

        string work = services.First(x => x.ItemKind == "LaborChart" && x.ItemId == hit.LaborChartId).ItemName;

        string service = own.First(x => x.Id == hit.CustomizedServiceId).ItemName;

        throw new InvalidOperationException($"{work} is covered by {service} : it is on the checklist of that service. Take it off the requirement, it cannot be entered a second time.");
    }

    internal static JobCardCampaignDto? CampaignDto(LiveServiceCampaign? campaign)
    {
        if (campaign == null)
        {
            return null;
        }

        return new JobCardCampaignDto
        {
            OfferNo = campaign.OfferNo,
            Name = campaign.Name,
            Period = campaign.Period,
            FundedBy = campaign.FundedBy,
            FreeServiceName = campaign.FreeServiceName,
            FreeServiceCharge = campaign.FreeServiceCharge,
            PartsText = campaign.PartsText,
            Works =
                campaign.WorkRows
                    .Select(x => new JobCardCampaignWorkDto
                    {
                        LaborChartId = x.LaborChartId,
                        LaborCode = x.LaborCode,
                        Name = x.Name,
                        Section = x.Section,
                        Minutes = x.Minutes,
                        Charge = x.Charge
                    })
                    .ToList()
        };
    }
}
