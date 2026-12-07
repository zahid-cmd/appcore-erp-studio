//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using WingsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Wings;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using DepartmentEntity =
    AppCore.Domain.Entities.HumanResourceManangement.HumanResourceSetup.Department;

using HrEmployeesEntity =
    AppCore.Domain.Entities.HumanResourceManangement.EmployeeManagement.HrEmployees;

using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.Settings.GeneralSettings;


//===============================================================
// The people an operation page offers (owner 2026-12-08) :
// a department belongs to a wing (Head Office, Sales Center,
// Service Center, Accessory Shop, Resale & Exchange), and a page
// of a branch offers the employees of the departments of that
// branch's wing, with the Head Office ones (they work for every
// wing). A showroom page does not load Service Center employees.
//
// Nobody is left out when the rule cannot be told :
//   - the branch is a Head Office (Corporate Office) one, or its
//     wing is not known;
//   - no active employee sits in a department of the wing yet
//     (Employee Profiles not filled, Human Resource switched off);
//   - for the user lists (Sales Person, Executive) : no employee
//     of the wing is linked to a user yet.
//===============================================================

public sealed class WingPeopleScope
{
    // true : everybody is offered (see above)
    public bool AllEmployees { get; init; } = true;

    public bool AllUsers { get; init; } = true;

    public HashSet<long> EmployeeIds { get; init; } = new();

    public HashSet<long> UserIds { get; init; } = new();

    public bool AllowsEmployee(long employeeId) =>
        AllEmployees || EmployeeIds.Contains(employeeId);

    public bool AllowsUser(long userProfileId) =>
        AllUsers || UserIds.Contains(userProfileId);
}


public static class WingPeople
{
    // The wing numbers of the codes (WNG-<company>-<wing>)
    public const int HeadOfficeWingNo = 0;

    public const int ServiceCenterWingNo = 2;


    // The people of the wing of a branch
    public static async Task<WingPeopleScope>
        ForBranchAsync
        (
            AppDbContext context,
            long branchId
        )
    {
        if (branchId <= 0)
        {
            return new WingPeopleScope();
        }

        long wingId =
            await context
                .Set<BranchesEntity>()
                .AsNoTracking()
                .Where(x => x.BranchId == branchId)
                .Select(x => x.WingId)
                .FirstOrDefaultAsync();

        return await ForWingsAsync(context, x => x.WingId == wingId);
    }


    // The people of a wing by its number (2 : Service Center)
    public static Task<WingPeopleScope>
        ForWingNoAsync
        (
            AppDbContext context,
            int wingNo
        ) =>
        ForWingsAsync(context, x => x.No == wingNo);


    private static async Task<WingPeopleScope>
        ForWingsAsync
        (
            AppDbContext context,
            Func<(long WingId, int? No), bool> own
        )
    {
        List<(long WingId, int? No)> wings =
            (
                await context
                    .Set<WingsEntity>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .Select(x => new { x.WingId, x.WingCode })
                    .ToListAsync()
            )
            .Select(x => (x.WingId, WingNo(x.WingCode)))
            .ToList();

        HashSet<long> ownWings =
            wings
                .Where(own)
                .Where(x => x.No != HeadOfficeWingNo)
                .Select(x => x.WingId)
                .ToHashSet();

        // a Head Office branch, or a wing that is not known
        if (ownWings.Count == 0)
        {
            return new WingPeopleScope();
        }

        HashSet<long> headOfficeWings =
            wings
                .Where(x => x.No == HeadOfficeWingNo)
                .Select(x => x.WingId)
                .ToHashSet();

        var departments =
            await context
                .Set<DepartmentEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.WingId != null)
                .Select(x => new { x.DepartmentId, WingId = x.WingId!.Value })
                .ToListAsync();

        HashSet<long> ownDepartments =
            departments
                .Where(x => ownWings.Contains(x.WingId))
                .Select(x => x.DepartmentId)
                .ToHashSet();

        HashSet<long> headOfficeDepartments =
            departments
                .Where(x => headOfficeWings.Contains(x.WingId))
                .Select(x => x.DepartmentId)
                .ToHashSet();

        var employees =
            await context
                .Set<HrEmployeesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .Select(x => new { x.EmployeeId, x.DepartmentId, x.UserProfileId })
                .ToListAsync();

        var ownPeople =
            employees
                .Where(x => ownDepartments.Contains(x.DepartmentId))
                .ToList();

        // Employee Profiles are not filled for this wing yet
        if (ownPeople.Count == 0)
        {
            return new WingPeopleScope();
        }

        var offered =
            employees
                .Where(x => ownDepartments.Contains(x.DepartmentId)
                         || headOfficeDepartments.Contains(x.DepartmentId))
                .ToList();

        return new WingPeopleScope
        {
            AllEmployees = false,

            EmployeeIds =
                offered
                    .Select(x => x.EmployeeId)
                    .ToHashSet(),

            // the user lists : only when the wing's own employees
            // are linked to users
            AllUsers =
                !ownPeople.Any(x => x.UserProfileId.HasValue && x.UserProfileId.Value > 0),

            UserIds =
                offered
                    .Where(x => x.UserProfileId.HasValue && x.UserProfileId.Value > 0)
                    .Select(x => x.UserProfileId!.Value)
                    .ToHashSet()
        };
    }


    // WNG-<company>-<wing> : the wing number; null = not told
    public static int? WingNo(string? wingCode)
    {
        string[] parts =
            (wingCode ?? string.Empty).Trim().Split('-');

        return parts.Length >= 3
            && parts[2].Length > 0
            && parts[2].All(char.IsDigit)
            && int.TryParse(parts[2], out int no)
                ? no
                : null;
    }
}
