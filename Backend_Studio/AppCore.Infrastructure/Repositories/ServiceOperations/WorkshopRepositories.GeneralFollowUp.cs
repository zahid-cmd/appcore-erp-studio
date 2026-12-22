//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.EnquiryManagement.EnquiryProfiles;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

using ServicePolicyEntity =
    AppCore.Domain.Entities.Settings.ServiceSettings.ServicePolicy;
using ServicePolicyScheduleEntity =
    AppCore.Domain.Entities.Settings.ServiceSettings.ServicePolicySchedule;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// General Service Follow-up (owner 2026-12-05)
//
// A General Service can be taken any time, for any bike : it never
// follows a schedule. After the scheduled services of a sold bike
// end, the customer is followed up for a general service :
//
//   next follow-up = the last General Service taken after the
//                    schedule (a billed job card of Service Type
//                    "General Service"), or else the due date of
//                    the last scheduled service,
//                    + General Service Every (the brand's Service
//                    Policy, days or months)
//
// up to Follow-up Years from the sale date. A general service is
// fully optional : no lapse is counted, a missed follow-up changes
// nothing and stays open (Overdue) until a general service is
// taken or the follow-up years end. Nothing is stored : the list
// is worked out when it is opened, from the policy as it is now.
//
// A bike not sold by us (owner 2026-12-05) is kept from its first
// job card (SaleSource "Outside") and followed the same way : by
// its purchase date; or, when that is not known, from the last
// service the customer told (a General Service : that date + the
// gap, the follow-up years count from that date too).
//===============================================================

public partial class JobCardsRepository
{
    private const string GeneralJob = "General Service";

    private const string OutsideSource = "Outside";


    //===========================================================
    // The scheduled services of the Service Policies : the box
    // Last Service Taken of an outside bike
    //===========================================================

    private static string LastServiceText(int position, string serviceType)
    {
        int tens = position % 100;

        string suffix =
            tens is >= 11 and <= 13
                ? "th"
                : (position % 10) switch { 1 => "st", 2 => "nd", 3 => "rd", _ => "th" };

        string type =
            string.Equals(serviceType, "Paid", StringComparison.OrdinalIgnoreCase) ? "Paid" : "Free";

        return $"{position}{suffix} service - {type}";
    }

    private Task<List<JobCardLastServiceOptionDto>> LastServiceOptionsAsync(long? brandId = null) =>
        LastServiceOptionsAsync(_context, brandId);

    // (the Service Estimate offers the same list : owner 2026-12-17)
    internal static async Task<List<JobCardLastServiceOptionDto>> LastServiceOptionsAsync(AppCore.Infrastructure.Persistence.AppDbContext _context, long? brandId)
    {
        var policies =
            await _context.Set<ServicePolicyEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && (brandId == null || x.BrandManagementId == brandId))
                .Select(x => new { x.ServicePolicyId, x.BrandManagementId })
                .ToListAsync();

        // one policy per brand : the newest
        var live =
            policies.GroupBy(x => x.BrandManagementId)
                .Select(g => g.OrderByDescending(x => x.ServicePolicyId).First())
                .ToList();

        List<long> ids = live.Select(x => x.ServicePolicyId).ToList();

        var positions =
            await _context.Set<ServicePolicyScheduleEntity>().AsNoTracking()
                .Where(x => ids.Contains(x.ServicePolicyId))
                .OrderBy(x => x.SequenceNo)
                .Select(x => new { x.ServicePolicyId, x.SequenceNo, x.ServiceType })
                .ToListAsync();

        List<JobCardLastServiceOptionDto> result = new();

        foreach (var policy in live)
        {
            int position = 0;

            foreach (var row in positions.Where(x => x.ServicePolicyId == policy.ServicePolicyId))
            {
                position++;

                result.Add(
                    new JobCardLastServiceOptionDto
                    {
                        BrandManagementId = policy.BrandManagementId,
                        No = row.SequenceNo,
                        Text = LastServiceText(position, row.ServiceType)
                    });
            }
        }

        return result;
    }

    //===========================================================
    // An outside bike on the New Job page : the schedule it will
    // get, for the Scheduled Service box. The rows are not stored
    // yet : ServiceVehicleScheduleId = -SequenceNo, sent back as
    // OutsideScheduleNo on save.
    //===========================================================

    public async Task<List<JobCardScheduleOptionDto>> PreviewOutsideScheduleAsync
    (
        long brandId,
        string? purchaseDate,
        string? lastServiceDate,
        int? lastServiceNo,
        string? jobDate
    )
    {
        DateOnly day = HrCalendar.ParseDay(jobDate) ?? HrCalendar.Today();

        List<OutsideSchedulePreviewDto> rows =
            await _enquiries.PreviewOutsideScheduleAsync(
                brandId,
                HrCalendar.ParseDay(purchaseDate),
                HrCalendar.ParseDay(lastServiceDate),
                lastServiceNo);

        return rows
            .Select(x =>
            {
                DateOnly open =
                    x.ServiceType == "Free" ? x.DueDate.AddDays(-Math.Max(0, x.GraceDays)) : x.DueDate;

                return new JobCardScheduleOptionDto
                {
                    ServiceVehicleScheduleId = -x.SequenceNo,
                    ScheduledServiceId = x.ScheduledServiceId,
                    ServiceType = x.ServiceType,
                    ServiceName = x.ServiceName,
                    DueDate = HrCalendar.Day(x.DueDate),
                    LastDate = HrCalendar.Day(x.LastDate),
                    StatusText = day > x.LastDate ? "Missed" : day >= open ? "Due" : "Upcoming"
                };
            })
            .ToList();
    }

    private async Task<List<(int No, string Text)>> PolicyPositionsAsync(long brandId)
    {
        return (await LastServiceOptionsAsync(brandId)).Select(x => (x.No, x.Text)).ToList();
    }


    public async Task<List<GeneralServiceFollowUpDto>> GetGeneralFollowUpsAsync()
    {
        List<GeneralServiceFollowUpDto> result = new List<GeneralServiceFollowUpDto>();

        var policies =
            await _context.Set<ServicePolicyEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.GeneralServiceInterval > 0 && x.FollowUpYears > 0)
                .Select(x => new { x.BrandManagementId, x.GeneralServiceInterval, x.GeneralServiceUnit, x.FollowUpYears })
                .ToListAsync();

        if (policies.Count == 0)
        {
            return result;
        }

        var byBrand =
            policies.GroupBy(x => x.BrandManagementId).ToDictionary(g => g.Key, g => g.First());

        List<long> brandIds = byBrand.Keys.ToList();

        var vehicles =
            await _context.Set<ServiceVehicles>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && brandIds.Contains(x.BrandManagementId))
                .Select(x => new
                {
                    x.ServiceVehicleId,
                    x.BrandManagementId,
                    x.CustomerName,
                    x.Mobile,
                    x.BrandName,
                    x.ModelName,
                    x.ChassisNo,
                    x.RegistrationNo,
                    x.BranchName,
                    x.SaleDate,
                    x.SaleSource,
                    x.PurchaseDateKnown,
                    x.OutsideLastServiceNo,
                    x.OutsideLastServiceDate
                })
                .ToListAsync();

        if (vehicles.Count == 0)
        {
            return result;
        }

        // the due date of the last scheduled service, per bike
        var ends =
            (await _context.Set<ServiceVehicleSchedules>().AsNoTracking()
                .Select(x => new { x.ServiceVehicleId, x.DueDate })
                .ToListAsync())
            .GroupBy(x => x.ServiceVehicleId)
            .ToDictionary(g => g.Key, g => g.Max(x => x.DueDate));

        // the general services taken (billed job cards), per bike
        var taken =
            (await Cards.AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.ServiceVehicleId != null
                            && x.JobType == GeneralJob
                            && (x.Status == Ws.Invoiced || x.Status == Ws.Delivered))
                .Select(x => new { x.ServiceVehicleId, x.JobDate, x.JobCardNo })
                .ToListAsync())
            .GroupBy(x => x.ServiceVehicleId!.Value)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.JobDate).ToList());

        DateOnly today = HrCalendar.Today();

        foreach (var v in vehicles)
        {
            var policy = byBrand[v.BrandManagementId];

            DateOnly end =
                ends.TryGetValue(v.ServiceVehicleId, out DateOnly last) ? last : v.SaleDate;

            // only a general service AFTER the schedule counts
            var card =
                taken.TryGetValue(v.ServiceVehicleId, out var cards)
                    ? cards.FirstOrDefault(x => x.JobDate > end)
                    : null;

            DateOnly from = card?.JobDate ?? end;

            // an outside bike : the general service it took before
            // it came to us (told by the customer) counts the same
            DateOnly? told =
                v.OutsideLastServiceNo == 0 && v.OutsideLastServiceDate.HasValue && v.OutsideLastServiceDate.Value >= end
                    ? v.OutsideLastServiceDate
                    : null;

            bool byTold = told.HasValue && told.Value >= from;

            if (byTold)
            {
                from = told!.Value;
            }

            DateOnly next =
                policy.GeneralServiceUnit == "Days"
                    ? from.AddDays(policy.GeneralServiceInterval)
                    : from.AddMonths(policy.GeneralServiceInterval);

            DateOnly until = v.SaleDate.AddYears(policy.FollowUpYears);

            // past the follow-up years : off the list (an overdue
            // one too)
            if (next > until || today > until)
            {
                continue;
            }

            result.Add(new GeneralServiceFollowUpDto
            {
                ServiceVehicleId = v.ServiceVehicleId,
                CustomerName = v.CustomerName,
                Mobile = v.Mobile,
                BrandName = v.BrandName,
                ModelName = v.ModelName,
                ChassisNo = v.ChassisNo,
                RegistrationNo = v.RegistrationNo,
                BranchName = v.BranchName,
                SaleDate = v.PurchaseDateKnown ? v.SaleDate.ToString("yyyy-MM-dd") : string.Empty,
                Outside = v.SaleSource == OutsideSource,
                ScheduleEndDate = end.ToString("yyyy-MM-dd"),
                LastGeneralDate = byTold ? told!.Value.ToString("yyyy-MM-dd") : card == null ? string.Empty : card.JobDate.ToString("yyyy-MM-dd"),
                LastJobCardNo = byTold ? "elsewhere" : card?.JobCardNo ?? string.Empty,
                NextDate = next.ToString("yyyy-MM-dd"),
                FollowUpUntil = until.ToString("yyyy-MM-dd"),
                EveryText = $"{policy.GeneralServiceInterval} {policy.GeneralServiceUnit}",
                Status = next < today ? "Overdue" : next <= today.AddDays(7) ? "Due" : "Upcoming",
                DaysLate = next < today ? today.DayNumber - next.DayNumber : 0
            });
        }

        return result.OrderBy(x => x.NextDate).ThenBy(x => x.CustomerName).ToList();
    }
}
