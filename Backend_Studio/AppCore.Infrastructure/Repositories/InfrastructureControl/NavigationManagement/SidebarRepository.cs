//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.InfrastructureControl.NavigationManagement.Sidebar.DTOs;
using AppCore.Application.InfrastructureControl.NavigationManagement.Sidebar.Interfaces;

using AppCore.Infrastructure.Persistence;

using AppCore.Application.Platform.Tenancy;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.InfrastructureControl.NavigationManagement;

//===============================================================
// Sidebar Repository
//===============================================================

public class SidebarRepository : ISidebarRepository
{
    //===============================================================
    // Private Fields
    //===============================================================

    private readonly AppDbContext _context;

    // On a company's address (Tenancy Mode Host) Infrastructure
    // Control is not shown : it is AppCore's own (2026-11-20).
    private readonly ITenantContext _tenant;

    // Modules switched off in the Console for this client
    // (2026-11-20) are not shown either
    private readonly ITenantLimits _limits;

    private const string AppCoreOnlyModule = "infrastructure-control";

    //===============================================================
    // Constructor
    //===============================================================

    public SidebarRepository(AppDbContext context, ITenantContext tenant, ITenantLimits limits)
    {
        _context = context;

        _tenant = tenant;

        _limits = limits;
    }

    //===============================================================
    // Get Sidebar
    //===============================================================

    public async Task<List<SidebarModuleDto>> GetSidebarAsync()
    {
        bool companyAddress =
            _tenant.Enabled;

        TenantLimits? limits =
            await _limits.GetAsync();

        List<string> off =
            (limits?.OffModules ?? new HashSet<string>())
                .ToList();

        // (2026-11-28, packages) modules set Basic : their basic
        // pages only
        List<string> basic =
            (limits?.BasicSet ?? new HashSet<string>())
                .ToList();

        // pages inside other modules that only show an off module's
        // data (2026-11-20)
        List<string> offPages =
            AppCore.Application.Platform.Tenancy.ModuleSwitch.OffPages(off);

        // (2026-11-27) a module shown with its basic pages only : set
        // Basic (VAT : Sales / Purchase VAT; HR : Department,
        // Designation, Employee Profiles; EMI : Credit Card EMI), or
        // VAT / HR switched off
        List<string> partlyOn =
            AppCore.Application.Platform.Tenancy.ModuleSwitch.PartlyOn(off, basic);

        List<string> keptPages =
            partlyOn
                .SelectMany(AppCore.Application.Platform.Tenancy.ModuleSwitch.KeptPagesOf)
                .Distinct()
                .ToList();

        List<string> fullyOff =
            off.Where(x => !partlyOn.Contains(x.ToLower())).ToList();

        List<SidebarModuleDto> modules =
            await _context.NavigationModules

            .AsNoTracking()

            .Where(module =>
                !module.IsDeleted
                &&
                module.IsActive
                &&
                !(companyAddress && module.RouteKey.ToLower() == AppCoreOnlyModule)
                &&
                !fullyOff.Contains(module.RouteKey.ToLower()))

            .OrderBy(module =>
                module.DisplayOrder)

            .ThenBy(module =>
                module.Name)

            .Select(module => new SidebarModuleDto
            {
                Id = module.Id,

                Code = module.Code,

                Name = module.Name,

                Icon = module.Icon,

                DisplayOrder = module.DisplayOrder,

                Menus = module.Menus

                    .Where(menu =>
                        !menu.IsDeleted
                        &&
                        menu.IsActive)

                    .OrderBy(menu =>
                        menu.DisplayOrder)

                    .ThenBy(menu =>
                        menu.Name)

                    .Select(menu => new SidebarMenuDto
                    {
                        Id = menu.Id,

                        Code = menu.Code,

                        Name = menu.Name,

                        Icon = menu.Icon,

                        Route = menu.Route,

                        DisplayOrder = menu.DisplayOrder,

                        Submenus = menu.Submenus

                            .Where(submenu =>
                                !submenu.IsDeleted
                                &&
                                submenu.IsActive
                                &&
                                !offPages.Contains(submenu.RouteKey.ToLower())
                                &&
                                (
                                    !partlyOn.Contains(module.RouteKey.ToLower())
                                    ||
                                    keptPages.Contains(submenu.RouteKey.ToLower())
                                ))

                            .OrderBy(submenu =>
                                submenu.DisplayOrder)

                            .ThenBy(submenu =>
                                submenu.Name)

                            .Select(submenu => new SidebarSubmenuDto
                            {
                                Id = submenu.Id,

                                Code = submenu.Code,

                                Name = submenu.Name,

                                Icon = submenu.Icon,

                                Route = submenu.Route,

                                DisplayOrder = submenu.DisplayOrder
                            })

                            .ToList()

                    })

                    .ToList()

            })

            .ToListAsync();

        // a partly-on module : only the menus that still have a page
        if (partlyOn.Count > 0)
        {
            HashSet<long> partlyOnIds =
                (await _context.NavigationModules
                    .AsNoTracking()
                    .Where(module => partlyOn.Contains(module.RouteKey.ToLower()))
                    .Select(module => module.Id)
                    .ToListAsync())
                .ToHashSet();

            foreach (SidebarModuleDto module in modules.Where(x => partlyOnIds.Contains(x.Id)))
            {
                module.Menus =
                    module.Menus
                        .Where(menu => menu.Submenus.Count > 0)
                        .ToList();
            }
        }

        return modules;
    }
}
