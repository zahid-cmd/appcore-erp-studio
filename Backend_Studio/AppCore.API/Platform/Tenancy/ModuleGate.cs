//===============================================================
// Module gate (2026-11-20)
//===============================================================
//
// A module switched off for a company in the Console is hidden in
// the sidebar and left out of the permissions. This gate makes the
// API refuse it too : a signed-in user of that company can no
// longer SAVE, CHANGE or DELETE anything through the module's
// address (403).
//
// Reading stays allowed on purpose : pages of modules that are on
// look things up in other modules (a purchase reads the VAT setup,
// a user profile reads the designations), and a module that was
// never used holds nothing to read.
//
// The address group is the first part after /api. Most groups
// belong to one module. Sales Operations' addresses also serve the
// Service Operations and Accessories Operations pages (they were
// split out of Sales and kept their API). There the document type
// decides (2026-11-20) : motor bike documents belong to Sales,
// spare parts to Service, accessories to Accessories. Anything
// else under that group is refused only when all three are off.
//
// The gate also tells the rest of the code which modules are off
// for this request (ModuleSwitch, AppCore.Application\Platform\
// Tenancy) : other modules ask it before they offer, use or write
// anything of an off module.
//
// Core modules (Settings, Security & Permission, Accounts &
// Finance, Inventory Management) can never be off in the Console,
// so their groups are not listed.
//
// (2026-11-28, packages) A module set BASIC keeps only its basic
// pages (ModuleSwitch.BasicPages) : their addresses save as usual,
// the rest of the module is refused like an off module. A module
// with a basic part set READ-ONLY keeps its basic pages working;
// the rest is refused as read-only. VAT and HR are never off : off
// counts as basic.
//
// Program.cs : app.UseModuleGate();   (right after UseTenantTokenCheck)
//
//===============================================================

using AppCore.Application.Platform.Tenancy;

namespace AppCore.Api.Platform.Tenancy;


public static class ModuleGateExtensions
{
    public static IApplicationBuilder UseModuleGate(this IApplicationBuilder app)
        => app.UseMiddleware<ModuleGateMiddleware>();
}


public sealed class ModuleGateMiddleware
{
    // address group -> the modules (route keys) whose pages use it
    // for saving
    private static readonly Dictionary<string, string[]> Owners =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["procurement"] = ["procurement"],
            ["sales-operations"] = ["sales-operations", "service-operations", "accessories-operations"],
            ["service-operations"] = ["service-operations"],
            ["enquiry-management"] = ["enquiry-management"],
            ["registration-management"] = ["registration-management"],
            ["membership-management"] = ["membership-management"],
            ["human-resource-manangement"] = ["human-resource-manangement"],
            ["warranty-management"] = ["warranty-management"],
            ["vat-management"] = ["vat-management"],
            ["emi-management"] = ["emi-management"],
            ["fixed-assets-management"] = ["fixed-assets-management"],
            ["resale-exchange-shop"] = ["resale-exchange-shop"]
        };

    private readonly RequestDelegate _next;

    public ModuleGateMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, ITenantLimits limits)
    {
        HttpRequest request = context.Request;

        if (request.Path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase, out PathString rest))
        {
            TenantLimits? tenant =
                await limits.GetAsync(context.RequestAborted);

            HashSet<string> off =
                tenant?.OffModules ?? new HashSet<string>();

            // (2026-11-27) set read-only in the Console : seen, not
            // saved
            HashSet<string> readOnly =
                tenant?.ReadOnlySet ?? new HashSet<string>();

            // (2026-11-28) set Basic in the Console : the basic pages
            // only
            HashSet<string> basic =
                tenant?.BasicSet ?? new HashSet<string>();

            // for every repository and helper of this request
            ModuleSwitch.Set(off, readOnly, basic);

            if ((off.Count > 0 || readOnly.Count > 0 || basic.Count > 0) && !IsReading(request))
            {
                string[] parts =
                    (rest.Value ?? string.Empty).Trim('/').ToLowerInvariant().Split('/');

                string[]? owners = OwnersOf(parts);

                // a basic page's address (VAT Setup, EMI Claims) :
                // refused only while its module is truly off
                if (owners is not null && IsBasicAddress(parts))
                {
                    owners = owners.All(x => off.Contains(x) && !ModuleSwitch.IsBasic(x)) ? owners : null;

                    if (owners is not null)
                    {
                        context.Response.StatusCode = StatusCodes.Status403Forbidden;
                        context.Response.Headers.CacheControl = "no-store";

                        await context.Response.WriteAsJsonAsync(
                            new { message = "This module is not part of your package. Contact AppCore to switch it on." });

                        return;
                    }
                }

                // the rest of a basic module : not part of the package
                if (owners is not null
                    && owners.All(x => off.Contains(x) || ModuleSwitch.IsBasic(x))
                    && owners.Any(ModuleSwitch.IsBasic))
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    context.Response.Headers.CacheControl = "no-store";

                    await context.Response.WriteAsJsonAsync(
                        new { message = "Only the Basic part of this module is in your package. Contact AppCore for the full module." });

                    return;
                }

                // every module that saves through this address is
                // off or read-only, and at least one is read-only
                if (owners is not null
                    && readOnly.Count > 0
                    && owners.All(x => off.Contains(x) || readOnly.Contains(x))
                    && owners.Any(readOnly.Contains))
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    context.Response.Headers.CacheControl = "no-store";

                    await context.Response.WriteAsJsonAsync(
                        new { message = "This module is read-only for your company : its records can be seen and printed, nothing new can be saved. Contact AppCore." });

                    return;
                }

                if (owners is not null && owners.All(off.Contains))
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    context.Response.Headers.CacheControl = "no-store";

                    await context.Response.WriteAsJsonAsync(
                        new { message = "This module is not part of your package. Contact AppCore to switch it on." });

                    return;
                }
            }
        }

        await _next(context);
    }

    // the modules whose pages save through this address; null =
    // a core address, never refused
    private static string[]? OwnersOf(string[] parts)
    {
        string group = parts[0];

        // pages of a switchable module whose API sits under Settings
        if (group == "settings" && parts.Length > 2
            && parts[1] == "service-settings" && parts[2] == "membership-services")
        {
            return [ModuleKeys.Membership];
        }

        // Employees, departments and designations are used by the
        // whole ERP (Settings > Employee Setup, 2026-11-20) : their
        // addresses stay under Human Resource but always save
        if (group == ModuleKeys.HumanResource && parts.Length > 2
            && ((parts[1] == "human-resource-setup" && parts[2] is "department" or "designation")
                || (parts[1] == "employee-management" && parts[2] == "employees")))
        {
            return null;
        }

        if (group == ModuleKeys.Sales && parts.Length > 1)
        {
            string? type =
                parts[1] switch
                {
                    "motor-bike-sales" => "mb",
                    "spare-parts-lubricant-sales" => "sp",
                    "accessories-sales" => "ac",

                    // .../booking-management/bookings/{type}
                    "booking-management" when parts.Length > 3 => parts[3],

                    // .../business-promotions/promotional-offers-<channel>
                    "business-promotions" when parts.Length > 2 =>
                        parts[2] switch
                        {
                            "promotional-offers-sales-center" => "mb",
                            "promotional-offers-service-center" => "sp",
                            "promotional-offers-accessory-shop" => "ac",
                            _ => null
                        },

                    _ => null
                };

            switch (type)
            {
                case "mb": return [ModuleKeys.Sales];
                case "sp": return [ModuleKeys.Service];
                case "ac": return [ModuleKeys.Accessories];
            }
        }

        return Owners.TryGetValue(group, out string[]? owners) ? owners : null;
    }

    // (2026-11-28) the addresses of a module's basic pages
    // (ModuleSwitch.BasicPages) : VAT Management > VAT Setup, EMI
    // Management > EMI Claims (EMI Reimbursement Schemes saves under
    // Settings, a core address). HR's basic pages are handled in
    // OwnersOf (always saved).
    private static bool IsBasicAddress(string[] parts)
    {
        if (parts.Length < 2)
        {
            return false;
        }

        return (parts[0] == ModuleKeys.Vat && parts[1] == "vat-setup")
               || (parts[0] == ModuleKeys.Emi && (parts[1] == "emi-claims" || parts[1] == "credit-card-emi"));
    }

    private static bool IsReading(HttpRequest r)
        => HttpMethods.IsGet(r.Method) || HttpMethods.IsHead(r.Method) || HttpMethods.IsOptions(r.Method);
}
