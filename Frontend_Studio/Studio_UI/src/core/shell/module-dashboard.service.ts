//===============================================================
// Imports
//===============================================================

import
{
    Injectable
}
from '@angular/core';

//===============================================================
// Module Dashboards (owner 2027-01-01) : the modules that have a
// dashboard of their own, by the first part of their addresses.
// One list in one place : the sidebar (a click on the module
// opens it), the breadcrumb (the module name opens it) and the
// Back to Dashboard button all read it.
//===============================================================

export const MODULE_DASHBOARDS:
    Record<string, string> =
{
    'sales-operations':'/sales-operations/dashboard',

    'service-operations':'/service-operations/dashboard',

    'accessories-operations':'/accessories-operations/dashboard',

    'resale-exchange-shop':'/resale-exchange-shop/dashboard',

    'registration-management':'/registration-management/dashboard',

    'inventory-management':'/inventory-management/dashboard',

    'human-resource-manangement':'/human-resource-manangement/dashboard'
};

const pathOf =
    (url: string): string => (url || '').split('?')[0].split('#')[0];

//===============================================================
// Module Dashboard Service
//
// Back to Dashboard (owner 2027-01-01) : a page opened from a
// dashboard card shows a Dashboard button at the right of the
// breadcrumb, built once here for every page and every module
// dashboard. A dashboard tells what it opens (opened); the
// breadcrumb asks where to go back (returnFor). The way back is
// kept while the user stays on that page (its list, its form);
// any other page forgets it.
//===============================================================

@Injectable(
{
    providedIn:'root'
})
export class ModuleDashboardService
{
    private origin:
        { returnUrl: string; base: string } | null = null;

    // The dashboard of the module an address belongs to ('' :
    // the module has none yet)
    dashboardOf(url: string): string
    {
        return MODULE_DASHBOARDS[pathOf(url).split('/')[1] ?? ''] ?? '';
    }

    isDashboard(url: string): boolean
    {
        const path = pathOf(url);

        return path.length > 0 && this.dashboardOf(path) === path;
    }

    // A dashboard opens a page : returnUrl is the dashboard as it
    // stands (its dates in the address), target the page opened
    opened(returnUrl: string, target: string): void
    {
        this.origin =
        {
            returnUrl,
            base:pathOf(target)
        };
    }

    // Where the Dashboard button of this address goes ('' : no
    // button)
    returnFor(url: string): string
    {
        if (!this.origin)
        {
            return '';
        }

        const path = pathOf(url);

        if
        (
            !this.isDashboard(path)
            &&
            (path === this.origin.base || path.startsWith(this.origin.base + '/'))
        )
        {
            return this.origin.returnUrl;
        }

        this.origin = null;

        return '';
    }
}
