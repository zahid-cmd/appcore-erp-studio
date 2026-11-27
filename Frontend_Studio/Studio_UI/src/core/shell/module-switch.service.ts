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


// The pages a module keeps while it is off or read-only (the same
// list as ModuleSwitch.KeptPages in the API, 2026-11-27)
export const KEPT_PAGES:
    Record<string, string[]> =
{
    'human-resource-manangement': ['department', 'designation', 'employees']
};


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

    isReadOnly
    (
        routeKey:
            string
    ):
        boolean
    {
        return this.readOnly().has(routeKey.toLowerCase());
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
