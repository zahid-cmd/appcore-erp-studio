//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

using ServicePolicyEntity =
    AppCore.Domain.Entities.Settings.ServiceSettings.ServicePolicy;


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
// up to Follow-up Years from the sale date. A missed follow-up
// stays open (Overdue) until a general service is taken : no new
// one is made every interval. Nothing is stored : the list is
// worked out when it is opened, from the policy as it is now.
// Bikes not sold by us have no sale date : no follow-up.
//===============================================================

public partial class JobCardsRepository
{
    private const string GeneralJob = "General Service";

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
                    x.SaleDate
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

            DateOnly next =
                policy.GeneralServiceUnit == "Days"
                    ? from.AddDays(policy.GeneralServiceInterval)
                    : from.AddMonths(policy.GeneralServiceInterval);

            DateOnly until = v.SaleDate.AddYears(policy.FollowUpYears);

            if (next > until)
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
                SaleDate = v.SaleDate.ToString("yyyy-MM-dd"),
                ScheduleEndDate = end.ToString("yyyy-MM-dd"),
                LastGeneralDate = card == null ? string.Empty : card.JobDate.ToString("yyyy-MM-dd"),
                LastJobCardNo = card?.JobCardNo ?? string.Empty,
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
