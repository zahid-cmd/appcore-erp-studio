//===============================================================
// Module Switch Service (2026-11-20)
// --------------------------------------------------------------
// Blueprint : claude\blueprint-module-isolation.md
//
// A module switched off for the company in the Console disappears
// from the pages of the OTHER modules too. A page asks :
//
//     readonly modules = inject(ModuleSwitchService);
//     @if (modules.isOn('warranty-management')) { ... }
//
// The off modules come with the shell context
// (api/platform/shell/context) after sign-in. Until it has
// loaded, every module counts as on; the API refuses and skips
// an off module by itself, so nothing wrong can be saved.
//===============================================================

import
{
    Injectable,
    computed,
    inject
}
from '@angular/core';

import
{
    ShellService
}
from './shell.service';


// The switchable modules' route keys (as in the sidebar address)
export const MODULE_KEYS =
{
    procurement: 'procurement',
    sales: 'sales-operations',
    service: 'service-operations',
    accessories: 'accessories-operations',
    enquiry: 'enquiry-management',
    registration: 'registration-management',
    membership: 'membership-management',
    humanResource: 'human-resource-manangement',
    warranty: 'warranty-management',
    vat: 'vat-management',
    fixedAssets: 'fixed-assets-management',
    emi: 'emi-management',
    resaleExchange: 'resale-exchange-shop'
} as const;


// The BASIC pages of a module (the same list as
// ModuleSwitch.BasicPages in the API; 2026-11-27, VAT and EMI
// 2026-11-28). A module set Basic shows only these; set Read-only,
// these still work and the rest is view and print only.
export const KEPT_PAGES:
    Record<string, string[]> =
{
    'human-resource-manangement': ['department', 'designation', 'employees'],
    'vat-management': ['sales-vat', 'purchase-vat'],
    'emi-management':
    [
        'emi-reimbursement-schemes', 'emi-claim-sheets', 'emi-claim-collections',
        'credit-card-emi-sales', 'credit-card-emi-settlements'
    ]
};

// The modules that are never off (VAT, HR) : off reads as Basic
const NEVER_OFF =
    new Set<string>(['human-resource-manangement', 'vat-management']);


@Injectable(
{
    providedIn:
        'root'
})
export class ModuleSwitchService
{
    private readonly shell =
        inject(ShellService);

    private readonly off =
        computed(
            () =>
            {
                const row =
                    this.shell.context() as unknown as Record<string, unknown> | null;

                const list =
                    (row?.['offModules'] ?? row?.['OffModules'] ?? []) as string[];

                return new Set<string>(
                    (Array.isArray(list) ? list : [])
                        .map(x => String(x).toLowerCase()));
            });

    // (2026-11-27) set READ-ONLY in the Console : seen and printed,
    // nothing new saved (the API refuses); the layout shows an amber
    // line on its pages
    private readonly readOnly =
        computed(
            () =>
            {
                const row =
                    this.shell.context() as unknown as Record<string, unknown> | null;

                const list =
                    (row?.['readOnlyModules'] ?? row?.['ReadOnlyModules'] ?? []) as string[];

                return new Set<string>(
                    (Array.isArray(list) ? list : [])
                        .map(x => String(x).toLowerCase()));
            });

    // (2026-11-28, packages) set BASIC in the Console : only the
    // module's basic pages; the sidebar shows a Basic badge
    private readonly basic =
        computed(
            () =>
            {
                const row =
                    this.shell.context() as unknown as Record<string, unknown> | null;

                const list =
                    (row?.['basicModules'] ?? row?.['BasicModules'] ?? []) as string[];

                return new Set<string>(
                    (Array.isArray(list) ? list : [])
                        .map(x => String(x).toLowerCase()));
            });

    isReadOnly
    (
        routeKey:
            string
    ):
        boolean
    {
        return this.readOnly().has(routeKey.toLowerCase());
    }

    // only the basic pages (VAT / HR off also counts)
    isBasic
    (
        routeKey:
            string
    ):
        boolean
    {
        const key =
            routeKey.toLowerCase();

        return this.basic().has(key) || (NEVER_OFF.has(key) && this.isOff(key));
    }

    // the whole module is there (on or read-only, not basic)
    isFull
    (
        routeKey:
            string
    ):
        boolean
    {
        return !this.isOff(routeKey) && !this.isBasic(routeKey);
    }

    // the whole module is there and new work may be done in all of it
    isFullWorking
    (
        routeKey:
            string
    ):
        boolean
    {
        return this.isFull(routeKey) && !this.isReadOnly(routeKey);
    }

    // The sidebar badge of a module (by any of its page addresses) :
    // 'Basic', 'Read-only' or ''
    badgeOf
    (
        url:
            string
    ):
        string
    {
        const module =
            ((url ?? '').split('?')[0].split('/').filter(x => !!x)[0] ?? '').toLowerCase();

        if (!module)
        {
            return '';
        }

        return this.isReadOnly(module) ? 'Read-only' : this.isBasic(module) ? 'Basic' : '';
    }

    // on and not read-only : new work may be done in it
    isWorking
    (
        routeKey:
            string
    ):
        boolean
    {
        return !this.isOff(routeKey) && !this.isReadOnly(routeKey);
    }

    // The read-only module of a page address, or '' : the pages a
    // module keeps while it is off or read-only stay normal
    // (ModuleSwitch.KeptPages in the API)
    readOnlyModuleOf
    (
        url:
            string
    ):
        string
    {
        const parts =
            (url ?? '').split('?')[0].split('#')[0].split('/').filter(x => !!x).map(x => x.toLowerCase());

        const module =
            parts[0] ?? '';

        if (!module || !this.isReadOnly(module))
        {
            return '';
        }

        const kept =
            KEPT_PAGES[module] ?? [];

        return parts.some(x => kept.includes(x)) ? '' : module;
    }

    isOff
    (
        routeKey:
            string
    ):
        boolean
    {
        return this.off().has(routeKey.toLowerCase());
    }

    isOn
    (
        routeKey:
            string
    ):
        boolean
    {
        return !this.isOff(routeKey);
    }
}
