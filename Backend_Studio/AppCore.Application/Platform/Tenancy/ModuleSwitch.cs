//===============================================================
// Module switch (2026-11-20)
//===============================================================
//
// Blueprint : claude\blueprint-module-isolation.md
//
// A module switched off for a company in the Console disappears
// from the OTHER modules too : its fields are not offered, its
// amounts are not calculated or posted, no record is written to
// its tables. Code anywhere asks :
//
//     if (ModuleSwitch.IsOff(ModuleKeys.Warranty)) { ... skip ... }
//
// The answer belongs to the running request : the module gate
// (AppCore.API\Platform\Tenancy\ModuleGate.cs) sets it for every
// API request from the company's limits. It travels with the
// request (AsyncLocal), so static helpers and base classes can ask
// without a new constructor parameter.
//
// Outside a request (a background job) nothing is set : every
// module counts as ON. A job that works company by company sets
// it itself with ModuleSwitch.Set(...).
//
// Rules (the same in every module) :
//   - OFF : nothing NEW of that module is offered, used or written.
//   - Documents saved before keep their figures; cancel, return
//     and print of an old document keep working.
//
//===============================================================

namespace AppCore.Application.Platform.Tenancy;


// The switchable modules' route keys (NavigationModules.RouteKey,
// as the Console saves them). Core modules are never off.
public static class ModuleKeys
{
    public const string Procurement = "procurement";

    public const string Sales = "sales-operations";

    public const string Service = "service-operations";

    public const string Accessories = "accessories-operations";

    public const string Enquiry = "enquiry-management";

    public const string Registration = "registration-management";

    public const string Membership = "membership-management";

    // (spelled as the route key is)
    public const string HumanResource = "human-resource-manangement";

    public const string Warranty = "warranty-management";

    public const string Vat = "vat-management";

    public const string FixedAssets = "fixed-assets-management";

    public const string Emi = "emi-management";

    public const string ResaleExchange = "resale-exchange-shop";
}


public static class ModuleSwitch
{
    private static readonly AsyncLocal<HashSet<string>?> Current = new();

    // (2026-11-28, packages) modules set BASIC in the Console : only
    // their basic pages (BasicPages below) are there; the rest of
    // the module is not part of the package
    private static readonly AsyncLocal<HashSet<string>?> CurrentBasic = new();

    // (2026-11-27) modules set READ-ONLY in the Console : their old
    // documents are seen and printed, nothing new is saved (the
    // module gate refuses the saves; a job skips them)
    private static readonly AsyncLocal<HashSet<string>?> CurrentReadOnly = new();

    // the off modules of the company now being served (null or
    // empty = everything on)
    public static void Set(HashSet<string>? offModules)
    {
        CurrentReadOnly.Value = null;

        CurrentBasic.Value = null;

        Current.Value =
            offModules is { Count: > 0 }
                ? new HashSet<string>(offModules, StringComparer.OrdinalIgnoreCase)
                : null;
    }

    // the off and the read-only modules of the company now being
    // served (2026-11-27)
    public static void Set(HashSet<string>? offModules, HashSet<string>? readOnlyModules)
    {
        Set(offModules);

        CurrentReadOnly.Value =
            readOnlyModules is { Count: > 0 }
                ? new HashSet<string>(readOnlyModules, StringComparer.OrdinalIgnoreCase)
                : null;
    }

    // the off, the read-only and the basic modules of the company
    // now being served (2026-11-28)
    public static void Set(HashSet<string>? offModules, HashSet<string>? readOnlyModules, HashSet<string>? basicModules)
    {
        Set(offModules, readOnlyModules);

        CurrentBasic.Value =
            basicModules is { Count: > 0 }
                ? new HashSet<string>(basicModules, StringComparer.OrdinalIgnoreCase)
                : null;
    }

    // (2026-11-28) basic : only the module's basic pages are there
    // (VAT : Sales / Purchase VAT; HR : Department, Designation,
    // Employee Profiles; EMI : Credit Card EMI). A module that may
    // never be off (VAT, HR) and is off counts as basic.
    public static bool IsBasic(string routeKey) =>
        (CurrentBasic.Value is { } basic && basic.Contains(routeKey))
        || (NeverOff.Contains(routeKey) && IsOff(routeKey));

    // the whole module is there (on or read-only, not basic)
    public static bool IsFull(string routeKey) => !IsOff(routeKey) && !IsBasic(routeKey);

    // the whole module is there and new work may be done in all of it
    public static bool IsFullWorking(string routeKey) => IsFull(routeKey) && !IsReadOnly(routeKey);

    public static List<string> BasicModules =>
        CurrentBasic.Value is { } basic
            ? basic.OrderBy(x => x).ToList()
            : new List<string>();

    // read-only : the module is not off, but nothing new is saved
    // in it (a job leaves it alone; a page shows, does not offer new)
    public static bool IsReadOnly(string routeKey) =>
        CurrentReadOnly.Value is { } ro && ro.Contains(routeKey);

    // on and not read-only : new work may be done in it
    public static bool IsWorking(string routeKey) => !IsOff(routeKey) && !IsReadOnly(routeKey);

    public static List<string> ReadOnlyModules =>
        CurrentReadOnly.Value is { } ro
            ? ro.OrderBy(x => x).ToList()
            : new List<string>();

    public static bool IsOff(string routeKey) =>
        Current.Value is { } off && off.Contains(routeKey);

    public static bool IsOn(string routeKey) => !IsOff(routeKey);

    public static List<string> OffModules =>
        Current.Value is { } off
            ? off.OrderBy(x => x).ToList()
            : new List<string>();

    // A page that sits in the menu of ONE module but only shows
    // the data of ANOTHER : page route key -> the module it needs.
    // The sidebar leaves it out while that module is off.
    private static readonly Dictionary<string, string> PageNeeds =
        new(StringComparer.OrdinalIgnoreCase)
        {
            // Service Operations > Service Reports : the bikes whose
            // next service falls due come from Enquiry Management
            ["service-due-list"] = ModuleKeys.Enquiry
        };

    // The other way round (2026-11-27) : a view-only page in a CORE
    // module that stands in for a module while that module is off.
    // page route key -> the module it replaces. The sidebar leaves
    // it out while that module is ON.
    private static readonly Dictionary<string, string> PageReplaces =
        new(StringComparer.OrdinalIgnoreCase)
        {
            // Inventory Management > Inventory Status : the bikes taken
            // back from In-House EMI customers, when there is no Resale
            // & Exchange Shop to work on them
            ["used-bikes-on-hand"] = ModuleKeys.ResaleExchange
        };

    // (2026-11-27; 2026-11-28 packages) The BASIC pages of a module :
    // module route key -> page route keys (NavigationSubmenus.RouteKey).
    // A module set Basic (or VAT / HR switched off) shows these pages
    // only; the permissions keep them; the module gate lets them
    // save. A module set Read-only keeps them working (the rest is
    // view and print only).
    //
    //   Human Resource Management > Human Resource Setup :
    //   Department, Designation, Employee Profiles - used by the
    //   whole ERP (technicians, custodians, users)
    //   VAT Management > VAT Setup : Sales VAT, Purchase VAT - the
    //   rates every invoice and purchase uses
    //   EMI Management : Credit Card EMI - EMI Reimbursement Schemes,
    //   EMI Claims (Claim Sheets, Claim Collections), the Credit
    //   Card EMI menu
    private static readonly Dictionary<string, string[]> BasicPages =
        new(StringComparer.OrdinalIgnoreCase)
        {
            [ModuleKeys.HumanResource] = ["department", "designation", "employees"],

            [ModuleKeys.Vat] = ["sales-vat", "purchase-vat"],

            [ModuleKeys.Emi] =
            [
                "emi-reimbursement-schemes", "emi-claim-sheets", "emi-claim-collections",
                "credit-card-emi-sales", "credit-card-emi-settlements"
            ]
        };

    // The modules that are never off (the rest of the ERP needs
    // their basic pages) : Off is read as Basic
    private static readonly HashSet<string> NeverOff =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ModuleKeys.HumanResource,
            ModuleKeys.Vat
        };

    public static bool HasBasic(string routeKey) =>
        BasicPages.ContainsKey(routeKey ?? string.Empty);

    // the basic page route keys (lower case) of a module; empty =
    // the module has no basic part
    public static List<string> KeptPagesOf(string moduleRouteKey) =>
        BasicPages.TryGetValue(moduleRouteKey ?? string.Empty, out string[]? pages)
            ? pages.Select(x => x.ToLowerInvariant()).ToList()
            : new List<string>();

    public static List<string> BasicPagesOf(string moduleRouteKey) => KeptPagesOf(moduleRouteKey);

    // the modules (lower case) shown with their basic pages only :
    // the basic ones, and VAT / HR when off
    public static List<string> PartlyOn(IEnumerable<string> offModules, IEnumerable<string>? basicModules = null) =>
        offModules
            .Where(x => NeverOff.Contains(x))
            .Concat(basicModules ?? Enumerable.Empty<string>())
            .Where(x => BasicPages.ContainsKey(x))
            .Select(x => x.ToLowerInvariant())
            .Distinct()
            .ToList();

    // the page route keys (lower case) hidden for these off modules
    public static List<string> OffPages(IEnumerable<string> offModules)
    {
        HashSet<string> off =
            new(offModules, StringComparer.OrdinalIgnoreCase);

        return PageNeeds
            .Where(x => off.Contains(x.Value))
            .Select(x => x.Key.ToLowerInvariant())
            .Concat(
                PageReplaces
                    .Where(x => !off.Contains(x.Value))
                    .Select(x => x.Key.ToLowerInvariant()))
            .ToList();
    }
}
