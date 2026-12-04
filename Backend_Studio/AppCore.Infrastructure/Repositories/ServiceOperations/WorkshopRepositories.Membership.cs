//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;

using MembershipEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipStatus;

using MembershipUseEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipServiceUses;

using MembershipCardEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipCards;

using MembershipServiceEntity =
    AppCore.Domain.Entities.Settings.ServiceSettings.MembershipServices;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Job Cards : the membership free service (owner 2026-11-30)
//
// Job Card Opening is the gate. The membership of the bike
// (by chassis) offers the free service that can be taken on the
// job date (MembershipFreeServices : due - early .. due + grace).
//
//   Claim               the card takes that service : a row in
//                       MembershipServiceUses (one per card; one
//                       per membership + service no). Service Type
//                       must be "Membership Service"; the card's
//                       membership line (labour, Tk 0) is put on
//                       and kept on by every save.
//   Claim + Convert     the free service pays the bike's PAID
//                       scheduled service (Service Type "Schedule
//                       Paid Service"); no membership line : the
//                       invoice waives the paid line (step 5).
//   Only one free service per visit : no claim with a free brand
//   service or Service Type "Schedule Free Service".
//
// Unclaimed / changed : the row goes in the same save. A cancelled
// or deleted card keeps its row but it does not count; another
// claim of the same service removes it. Opened again / restored :
// it counts again only while its row is still there.
//===============================================================

public partial class JobCardsRepository
{
    private const string MembershipKind = "Membership";

    private const string MembershipJob = "Membership Service";

    private const string PaidJob = "Schedule Paid Service";

    private const string FreeJob = "Schedule Free Service";


    private sealed class MembershipPlan
    {
        public MembershipEntity Membership { get; set; } = null!;
        public MembershipServiceEntity Service { get; set; } = null!;
        public int ServiceNo { get; set; }
        public int TotalServices { get; set; }
        public DateOnly DueDate { get; set; }
        public bool Convert { get; set; }
    }


    private static bool MembershipOn =>
        AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(
            AppCore.Application.Platform.Tenancy.ModuleKeys.Membership);


    // The membership of a chassis : the newest one not cancelled
    private async Task<MembershipEntity?> MembershipOfChassisAsync(string chassis)
    {
        string key = (chassis ?? string.Empty).Trim().ToUpperInvariant();

        if (key.Length == 0)
        {
            return null;
        }

        return
            await _context.Set<MembershipEntity>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status != "Cancelled" && x.ChassisNo.ToUpper() == key)
                .OrderByDescending(x => x.StartDate)
                .ThenByDescending(x => x.MembershipId)
                .FirstOrDefaultAsync();
    }


    // The card's own membership service (one per card)
    private async Task<MembershipServiceEntity?> CardServiceAsync(long membershipCardId) =>
        await _context.Set<MembershipServiceEntity>().AsNoTracking()
            .Where(x => !x.IsDeleted && x.MembershipCardId == membershipCardId)
            .OrderBy(x => x.MembershipServiceId)
            .FirstOrDefaultAsync();


    private static string ServiceDisplay(MembershipServiceEntity s) =>
        string.IsNullOrWhiteSpace(s.DisplayName) ? s.ServiceName : s.DisplayName;


    //===========================================================
    // GET job-cards/membership?chassisNo=&jobDate=&publicId=
    //===========================================================

    public async Task<JobCardMembershipDto?> GetMembershipAsync(string? chassisNo, string? jobDate, Guid? publicId)
    {
        if (!MembershipOn)
        {
            return null;
        }

        MembershipEntity? m = await MembershipOfChassisAsync(chassisNo ?? string.Empty);

        if (m == null)
        {
            return null;
        }

        DateOnly day = HrCalendar.ParseDay(jobDate) ?? HrCalendar.Today();

        long? cardId =
            publicId == null
                ? null
                : await Cards.AsNoTracking().Where(x => x.PublicId == publicId).Select(x => (long?)x.JobCardId).FirstOrDefaultAsync();

        MembershipCardEntity? card =
            await _context.Set<MembershipCardEntity>().AsNoTracking().FirstOrDefaultAsync(x => x.MembershipCardId == m.MembershipCardId);

        MembershipServiceEntity? service = await CardServiceAsync(m.MembershipCardId);

        List<MembershipFreeServices.UseInfo> uses =
            (await MembershipFreeServices.UsesAsync(_context, new List<long> { m.MembershipId }))
                .GetValueOrDefault(m.MembershipId) ?? new List<MembershipFreeServices.UseInfo>();

        MembershipFreeServices.UseInfo? held =
            cardId == null ? null : uses.FirstOrDefault(x => x.JobCardId == cardId);

        List<MembershipFreeServices.ServiceRow> rows =
            MembershipFreeServices.Build(m, uses.Where(x => x != held).ToList(), day);

        JobCardMembershipDto dto = new JobCardMembershipDto
        {
            MembershipId = m.MembershipId,
            MembershipNo = m.MembershipNo,
            Status = m.Status,
            CardName = card?.CardName ?? string.Empty,
            CardDesign = card?.CardDesign ?? string.Empty,
            IsComplimentary = card?.IsComplimentary ?? false,
            ExpiryDate = HrCalendar.Day(m.ExpiryDate),
            TotalServices = rows.Count(x => x.State != MembershipFreeServices.OutOfPeriod),
            ServiceName = service == null ? string.Empty : ServiceDisplay(service),
            Services =
                rows.Where(x => x.State != MembershipFreeServices.OutOfPeriod)
                    .OrderBy(x => x.ServiceNo)
                    .Select(x => new JobCardMembershipServiceDto
                    {
                        ServiceNo = x.ServiceNo,
                        DueDate = HrCalendar.Day(x.DueDate),
                        FromDate = HrCalendar.Day(x.FromDate),
                        ToDate = HrCalendar.Day(x.ToDate),
                        State = x.State,
                        JobCardNo = x.JobCardNo
                    })
                    .ToList()
        };

        if (held != null)
        {
            MembershipFreeServices.ServiceRow? own =
                MembershipFreeServices.Build(m, uses, day).FirstOrDefault(x => x.ServiceNo == held.ServiceNo);

            dto.IsHeld = true;
            dto.Available = true;
            dto.IsConverted = held.IsConverted;
            dto.ServiceNo = held.ServiceNo;
            dto.DueDate = HrCalendar.Day(held.DueDate);
            dto.FromDate = own == null ? string.Empty : HrCalendar.Day(own.FromDate);
            dto.ToDate = own == null ? string.Empty : HrCalendar.Day(own.ToDate);

            return dto;
        }

        (MembershipFreeServices.ServiceRow? row, string reason) = MembershipFreeServices.Claimable(m, rows, day);

        if (row == null)
        {
            dto.Reason = reason;

            MembershipFreeServices.ServiceRow? next =
                rows.FirstOrDefault(x => x.State == MembershipFreeServices.Upcoming || x.State == MembershipFreeServices.InJob);

            if (next != null)
            {
                dto.ServiceNo = next.ServiceNo;
                dto.DueDate = HrCalendar.Day(next.DueDate);
                dto.FromDate = HrCalendar.Day(next.FromDate);
                dto.ToDate = HrCalendar.Day(next.ToDate);
            }

            return dto;
        }

        dto.ServiceNo = row.ServiceNo;
        dto.DueDate = HrCalendar.Day(row.DueDate);
        dto.FromDate = HrCalendar.Day(row.FromDate);
        dto.ToDate = HrCalendar.Day(row.ToDate);

        if (service == null || !service.IsActive || service.ServiceValue <= 0m)
        {
            dto.Reason = "The card's membership service is not ready (Service Settings > Membership Services : set its Service Value).";

            return dto;
        }

        dto.Available = true;

        return dto;
    }


    //===========================================================
    // Save : check the claim (before the transaction)
    //===========================================================

    private async Task<MembershipPlan?> PlanMembershipAsync(JobCards entity, SaveJobCardDto dto, DateOnly jobDate, string jobType)
    {
        ServiceVehicleSchedules? schedule =
            entity.ServiceVehicleScheduleId == null
                ? null
                : await _context.Set<ServiceVehicleSchedules>().AsNoTracking().FirstOrDefaultAsync(x => x.ServiceVehicleScheduleId == entity.ServiceVehicleScheduleId);

        if (!dto.MembershipClaim)
        {
            if (jobType == MembershipJob)
            {
                throw new InvalidOperationException("The Service Type is Membership Service : pick the membership free service of the bike, or change the Service Type.");
            }

            return null;
        }

        if (!MembershipOn)
        {
            throw new InvalidOperationException("Membership Management is off : the membership free service cannot be used.");
        }

        if (jobType == FreeJob || schedule?.ServiceType == "Free")
        {
            throw new InvalidOperationException("Only one free service per visit : the brand free service and the membership free service cannot go on the same job card.");
        }

        if (dto.MembershipConvert)
        {
            if (schedule == null || schedule.ServiceType != "Paid")
            {
                throw new InvalidOperationException("Convert : pick the paid scheduled service of the bike that the membership free service pays.");
            }

            if (jobType != PaidJob)
            {
                throw new InvalidOperationException("Convert : the Service Type is Schedule Paid Service.");
            }
        }
        else if (jobType != MembershipJob)
        {
            throw new InvalidOperationException("The membership free service is picked : the Service Type is Membership Service (or turn Convert on for a paid service).");
        }

        MembershipEntity m =
            await MembershipOfChassisAsync(entity.ChassisNo)
            ?? throw new InvalidOperationException($"No membership was found for chassis {entity.ChassisNo}.");

        MembershipServiceEntity service =
            await CardServiceAsync(m.MembershipCardId)
            ?? throw new InvalidOperationException("The card has no membership service (Service Settings > Membership Services).");

        List<MembershipFreeServices.UseInfo> uses =
            (await MembershipFreeServices.UsesAsync(_context, new List<long> { m.MembershipId }))
                .GetValueOrDefault(m.MembershipId) ?? new List<MembershipFreeServices.UseInfo>();

        // The card holds its service already : it keeps it
        MembershipFreeServices.UseInfo? held =
            entity.JobCardId == 0 ? null : uses.FirstOrDefault(x => x.JobCardId == entity.JobCardId);

        List<MembershipFreeServices.ServiceRow> rows =
            MembershipFreeServices.Build(m, uses.Where(x => x != held).ToList(), jobDate);

        if (held != null)
        {
            return new MembershipPlan
            {
                Membership = m,
                Service = service,
                ServiceNo = held.ServiceNo,
                TotalServices = rows.Count(x => x.State != MembershipFreeServices.OutOfPeriod),
                DueDate = held.DueDate,
                Convert = dto.MembershipConvert
            };
        }

        if (!service.IsActive || service.ServiceValue <= 0m)
        {
            throw new InvalidOperationException($"{ServiceDisplay(service)} is not ready : set its Service Value (Service Settings > Membership Services).");
        }

        (MembershipFreeServices.ServiceRow? row, string reason) = MembershipFreeServices.Claimable(m, rows, jobDate);

        if (row == null)
        {
            throw new InvalidOperationException($"{m.MembershipNo} : {reason}");
        }

        return new MembershipPlan
        {
            Membership = m,
            Service = service,
            ServiceNo = row.ServiceNo,
            TotalServices = rows.Count(x => x.State != MembershipFreeServices.OutOfPeriod),
            DueDate = row.DueDate,
            Convert = dto.MembershipConvert
        };
    }


    // The membership line (labour, Tk 0) of a claim without Convert
    private static JobCardServices MembershipLine(MembershipServiceEntity service, string membershipNo, int serviceNo, int total) =>
        new JobCardServices
        {
            ItemKind = MembershipKind,
            ItemId = service.MembershipServiceId,
            ItemCode = service.ServiceCode,
            ItemName = ServiceDisplay(service),
            Quantity = 1,
            Rate = 0m,
            Amount = 0m,
            IsFree = true,
            Note = $"Free service {serviceNo} of {total} · {membershipNo}"
        };


    // The lines sent never carry a membership line : the server puts
    // the card's own one first (or none)
    private static void SetMembershipLine(List<JobCardServices> lines, JobCardServices? line)
    {
        lines.RemoveAll(x => x.ItemKind == MembershipKind);

        if (line != null)
        {
            lines.Insert(0, line);
        }

        for (int i = 0; i < lines.Count; i++)
        {
            lines[i].LineNo = i + 1;
        }
    }


    private static JobCardServices? PlanLine(MembershipPlan? plan) =>
        plan == null || plan.Convert
            ? null
            : MembershipLine(plan.Service, plan.Membership.MembershipNo, plan.ServiceNo, plan.TotalServices);


    //===========================================================
    // Save : write the claim (inside the transaction, the card
    // has its id)
    //===========================================================

    private async Task ApplyMembershipAsync(JobCards entity, MembershipPlan? plan, long userId)
    {
        List<MembershipUseEntity> mine =
            await _context.Set<MembershipUseEntity>().Where(x => x.JobCardId == entity.JobCardId).ToListAsync();

        MembershipUseEntity? keep =
            plan == null
                ? null
                : mine.FirstOrDefault(x => x.MembershipId == plan.Membership.MembershipId && x.ServiceNo == plan.ServiceNo);

        _context.Set<MembershipUseEntity>().RemoveRange(mine.Where(x => x != keep));

        if (plan == null)
        {
            await _context.SaveChangesAsync();

            return;
        }

        if (keep != null)
        {
            keep.IsConverted = plan.Convert;
            keep.JobCardNo = entity.JobCardNo;

            await _context.SaveChangesAsync();

            return;
        }

        // A row of a cancelled / deleted card on the same service
        // gives way
        List<MembershipUseEntity> same =
            await _context.Set<MembershipUseEntity>()
                .Where(x => x.MembershipId == plan.Membership.MembershipId && x.ServiceNo == plan.ServiceNo && x.JobCardId != entity.JobCardId)
                .ToListAsync();

        foreach (MembershipUseEntity row in same)
        {
            JobCards? other =
                row.JobCardId == null
                    ? null
                    : await Cards.AsNoTracking().FirstOrDefaultAsync(x => x.JobCardId == row.JobCardId);

            if (other != null && (other.IsDeleted || other.Status == Ws.Cancelled))
            {
                _context.Set<MembershipUseEntity>().Remove(row);
            }
            else
            {
                throw new InvalidOperationException($"Free service {plan.ServiceNo} of {plan.Membership.MembershipNo} is on job card {row.JobCardNo} already.");
            }
        }

        await _context.SaveChangesAsync();

        _context.Set<MembershipUseEntity>().Add(
            new MembershipUseEntity
            {
                MembershipId = plan.Membership.MembershipId,
                ServiceNo = plan.ServiceNo,
                DueDate = plan.DueDate,
                UsedDate = entity.JobDate,
                JobCardId = entity.JobCardId,
                JobCardNo = entity.JobCardNo,
                IsConverted = plan.Convert,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            });

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            throw new InvalidOperationException($"Free service {plan.ServiceNo} of {plan.Membership.MembershipNo} was just taken on another job card. Open the job card again.");
        }
    }


    //===========================================================
    // Other saves of the lines (Assignment, Requirements) : the
    // card's membership line stays as the claim says
    //===========================================================

    private async Task KeepMembershipLineAsync(JobCards card, List<JobCardServices> lines)
    {
        MembershipUseEntity? use =
            await _context.Set<MembershipUseEntity>().AsNoTracking().FirstOrDefaultAsync(x => x.JobCardId == card.JobCardId);

        JobCardServices? line = null;

        if (use != null && !use.IsConverted)
        {
            MembershipEntity? m =
                await _context.Set<MembershipEntity>().AsNoTracking().FirstOrDefaultAsync(x => x.MembershipId == use.MembershipId);

            MembershipServiceEntity? service =
                m == null ? null : await CardServiceAsync(m.MembershipCardId);

            if (m != null && service != null)
            {
                int total =
                    MembershipFreeServices.Build(m, null, card.JobDate).Count(x => x.State != MembershipFreeServices.OutOfPeriod);

                line = MembershipLine(service, m.MembershipNo, use.ServiceNo, total);
                line.JobCardId = card.JobCardId;
            }
        }

        SetMembershipLine(lines, line);
    }


    // Opened again / restored : a membership job counts only while
    // its claim row is still there
    private async Task CheckMembershipBackAsync(JobCards card)
    {
        if (card.JobType != MembershipJob)
        {
            return;
        }

        if (!await _context.Set<MembershipUseEntity>().AsNoTracking().AnyAsync(x => x.JobCardId == card.JobCardId))
        {
            throw new InvalidOperationException($"{card.JobCardNo} cannot come back : its membership free service went to another job card.");
        }
    }


    // The card's claim for the page
    private async Task FillMembershipAsync(JobCardDto dto, JobCards card)
    {
        MembershipUseEntity? use =
            await _context.Set<MembershipUseEntity>().AsNoTracking().FirstOrDefaultAsync(x => x.JobCardId == card.JobCardId);

        if (use == null)
        {
            return;
        }

        string membershipNo =
            await _context.Set<MembershipEntity>().AsNoTracking()
                .Where(x => x.MembershipId == use.MembershipId)
                .Select(x => x.MembershipNo)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        dto.MembershipClaim = true;
        dto.MembershipConvert = use.IsConverted;
        dto.MembershipText = $"{membershipNo} · free service {use.ServiceNo}{(use.IsConverted ? " (converts the paid service)" : string.Empty)}";
    }
}
