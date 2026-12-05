//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.EnquiryManagement.EnquiryProfiles;
using ServiceVehiclesEntity =
    AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles.ServiceVehicles;
using ServiceVehicleSchedulesEntity =
    AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles.ServiceVehicleSchedules;
using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;


//===============================================================
// Namespace (as registered by Code Synchronization)
//===============================================================

namespace AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;


//===============================================================
// Outside bikes (owner 2026-12-05)
//
// A bike not sold by us comes to the workshop : on its first job
// card the purchase date or the last service date is given. The
// bike is kept with the sold bikes (SaleSource "Outside"), so it
// gets the free services of its brand and the general service
// follow-up like our own bikes.
//
//   Purchase date given : the schedule of the brand's Service
//       Policy from that date (SaleDate = the purchase date).
//
//   Last service date only :
//       that service was scheduled service N : SaleDate is counted
//           back (last service date - the gaps up to N), so service
//           N falls on the last service date and the later ones
//           follow by the policy gaps. Services 1..N are Taken.
//       that service was a General Service (or the brand has no
//           policy) : no schedule; SaleDate = the last service
//           date, the general service follow-up counts from it.
//       PurchaseDateKnown = false : no warranty is counted.
//
// With a purchase date AND a scheduled service N told : the
// schedule is by the purchase date, services 1..N are Taken.
//
// Runs inside the job card's transaction.
//===============================================================

public partial class ServiceEnquiriesRepository
{
    public const string OutsideSource = "Outside";

    // The scheduled service told, when the policy has it (0 : a
    // General Service, or not told)
    private static int OutsideLastNo
    (
        PolicyPlan? plan,
        int? told
    )
    {
        return told.HasValue
               && told.Value > 0
               && plan != null
               && plan.Positions.Any(x => x.SequenceNo == told.Value)
            ? told.Value
            : 0;
    }


    // The date the schedule is counted from (kept as SaleDate) :
    // the purchase date; or the last service date less the gaps up
    // to that scheduled service; or the last service date itself
    private static DateOnly OutsideAnchor
    (
        PolicyPlan? plan,
        DateOnly? purchaseDate,
        DateOnly? lastServiceDate,
        int lastNo
    )
    {
        if (purchaseDate.HasValue)
        {
            return purchaseDate.Value;
        }

        if (lastNo > 0)
        {
            int days =
                plan!.Positions
                    .Where(x => x.SequenceNo <= lastNo)
                    .Sum(x => Math.Max(0, x.IntervalDays));

            return lastServiceDate!.Value.AddDays(-days);
        }

        return lastServiceDate!.Value;
    }


    // The schedule the bike WILL get when its first job card is
    // saved (nothing is stored) : the New Job page offers it in the
    // Scheduled Service box, so the service of today is put on the
    // first card itself. The services up to the one told are left
    // out (taken already).
    public async Task<List<OutsideSchedulePreviewDto>> PreviewOutsideScheduleAsync
    (
        long brandId,
        DateOnly? purchaseDate,
        DateOnly? lastServiceDate,
        int? lastServiceNo
    )
    {
        List<OutsideSchedulePreviewDto> result = new();

        if (!purchaseDate.HasValue && !lastServiceDate.HasValue)
        {
            return result;
        }

        PolicyPlan? plan = await PolicyOfBrandAsync(brandId);

        if (plan == null)
        {
            return result;
        }

        int lastNo = lastServiceDate.HasValue ? OutsideLastNo(plan, lastServiceNo) : 0;

        // a General Service was the last one, purchase date not known :
        // the scheduled services are over
        if (!purchaseDate.HasValue && lastNo == 0)
        {
            return result;
        }

        ServiceVehiclesEntity shell =
            new ServiceVehiclesEntity
            {
                SaleDate = OutsideAnchor(plan, purchaseDate, lastServiceDate, lastNo)
            };

        List<ServiceVehicleSchedulesEntity> rows = BuildRows(plan, 0);

        Recalculate(shell, rows);

        return rows
            .Where(x => x.SequenceNo > lastNo)
            .OrderBy(x => x.SequenceNo)
            .Select(x => new OutsideSchedulePreviewDto
            {
                SequenceNo = x.SequenceNo,
                ServiceType = x.ServiceType,
                ServiceName = x.ServiceName,
                ScheduledServiceId = x.ScheduledServiceId,
                GraceDays = x.GraceDays,
                DueDate = x.DueDate,
                LastDate = x.LastDate
            })
            .ToList();
    }


    public async Task<long> RegisterOutsideBikeAsync
    (
        OutsideBikeInput input
    )
    {
        string chassis = CleanPlate(input.ChassisNo, 50).Replace(" ", string.Empty);

        if (chassis.Length == 0)
        {
            throw new InvalidOperationException("The bike has no chassis no.");
        }

        // Known already (sold by us, added by hand, or kept from an
        // earlier job card) : that one, as it is
        long? known =
            await Vehicles.AsNoTracking()
                .Where(x => !x.IsDeleted && x.ChassisNo == chassis)
                .Select(x => (long?)x.ServiceVehicleId)
                .FirstOrDefaultAsync();

        if (known.HasValue)
        {
            return known.Value;
        }

        if (!input.PurchaseDate.HasValue && !input.LastServiceDate.HasValue)
        {
            throw new InvalidOperationException("Give the purchase date or the last service date of the bike.");
        }

        BranchesEntity branch = await RequireBranchAsync(input.BranchId);

        (string modelName, long? brandId, string brand) =
            await RequireModelAsync(input.ModelId, input.ModelId);

        PolicyPlan? plan =
            brandId.HasValue ? await PolicyOfBrandAsync(brandId.Value) : null;

        int lastNo = OutsideLastNo(plan, input.LastServiceNo);

        bool purchaseKnown = input.PurchaseDate.HasValue;

        DateOnly anchor = OutsideAnchor(plan, input.PurchaseDate, input.LastServiceDate, lastNo);

        string mobile = CleanPhone(input.Mobile);

        string lastText =
            !input.LastServiceDate.HasValue
                ? string.Empty
                : lastNo > 0
                    ? $"scheduled service {lastNo} on {input.LastServiceDate.Value:dd-MMM-yyyy}"
                    : $"a general service on {input.LastServiceDate.Value:dd-MMM-yyyy}";

        ServiceVehiclesEntity vehicle =
            new ServiceVehiclesEntity
            {
                ChassisNo = chassis,
                EngineNo = CleanPlate(input.EngineNo, 50).Replace(" ", string.Empty),
                RegistrationNo = CleanPlate(input.RegistrationNo, 30),
                ModelId = input.ModelId,
                ModelName = modelName,
                BrandManagementId = brandId ?? 0,
                BrandName = brand,
                ColorName = Cut(Squeeze(input.ColorName), 50),
                SaleDate = anchor,
                SaleSource = OutsideSource,
                SaleDocType = "Job Card",
                SaleDocId = null,
                SaleDocNo = Cut(input.JobCardNo, 40),
                PurchaseDateKnown = purchaseKnown,
                OutsideLastServiceNo = input.LastServiceDate.HasValue && input.LastServiceNo.HasValue ? lastNo : null,
                OutsideLastServiceDate = input.LastServiceDate,
                CustomerId = input.CustomerId ?? (IsValidMobile(mobile) ? await CustomerOfMobileAsync(mobile) : null),
                CustomerName = Cut(Squeeze(input.CustomerName), 150),
                Mobile = mobile,
                BranchId = branch.BranchId,
                BranchName = branch.BranchName,
                IsActive = true,
                Remarks =
                    Cut(
                        "Not sold by us."
                        + (purchaseKnown ? string.Empty : " Purchase date not known.")
                        + (lastText.Length > 0 ? $" Last serviced elsewhere : {lastText}." : string.Empty)
                        + (plan == null ? $" {brand} has no Service Policy : no schedule." : string.Empty),
                        500),
                CreatedBy = input.UserId,
                CreatedDate = DateTime.UtcNow
            };

        ApplyPolicy(vehicle, plan);

        // the purchase date is a guess : no warranty is counted on it
        if (!purchaseKnown)
        {
            vehicle.WarrantyUntil = null;
        }

        Vehicles.Add(vehicle);

        await _context.SaveChangesAsync();

        // General Service was the last one and the purchase date is
        // not known : the scheduled services are over, no rows
        List<ServiceVehicleSchedulesEntity> rows =
            plan == null || (!purchaseKnown && lastNo == 0)
                ? new List<ServiceVehicleSchedulesEntity>()
                : BuildRows(plan, input.UserId);

        Recalculate(vehicle, rows);

        foreach (ServiceVehicleSchedulesEntity row in rows)
        {
            row.ServiceVehicleId = vehicle.ServiceVehicleId;

            if (lastNo > 0 && row.SequenceNo <= lastNo)
            {
                row.Status = "Taken";
                row.TakenDate = row.SequenceNo == lastNo ? input.LastServiceDate : null;
                row.TakenDocType = OutsideSource;
                row.TakenDocNo = string.Empty;
                row.Note = "Taken before the bike came to us (told by the customer).";
            }

            Schedules.Add(row);
        }

        AddVehicleHistory(
            vehicle,
            "Create",
            "Added",
            DescribeVehicle(vehicle, $"kept from job card {vehicle.SaleDocNo} (not sold by us); {rows.Count(x => x.Status != "Taken")} scheduled services to come"),
            input.UserId);

        await _context.SaveChangesAsync();

        return vehicle.ServiceVehicleId;
    }
}
