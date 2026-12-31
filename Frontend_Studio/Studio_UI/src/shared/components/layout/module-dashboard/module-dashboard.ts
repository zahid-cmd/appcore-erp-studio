//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    DestroyRef,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import
{
    HttpClient,
    HttpParams
}
from '@angular/common/http';

import
{
    ActivatedRoute,
    Router
}
from '@angular/router';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import
{
    environment
}
from '../../../../environments/environment';

import { PageHeaderComponent } from '../page-header/page-header';
import { PageToolbarComponent } from '../page-toolbar/page-toolbar';
import { CommandCenterComponent } from '../../utilities/command-center/command-center';
import { ToastComponent } from '../../utilities/toast/toast';
import { ToastService } from '../../utilities/toast/toast.service';
import { OrbitLoaderComponent } from '../../utilities/orbit-loader/orbit-loader';
import { DateRange, DateRangeComponent } from '../../controls/date-range/date-range';
import { ModuleDashboardService } from '../../../../core/shell/module-dashboard.service';

//===============================================================
// Helpers
//===============================================================

function iso(date: Date | null | undefined): string
{
    if (!date || isNaN(date.getTime()))
    {
        return '';
    }

    const two = (n: number): string => String(n).padStart(2, '0');

    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// yyyy-MM-dd of the address -> a day (null : not a day)
function dayOf(text: string | null): Date | null
{
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? '');

    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

//===============================================================
// Module Dashboard (owner 2027-01-01) : the one screen every
// module dashboard is drawn by. A click on a module in the
// sidebar opens its dashboard.
//
// One screen, read only, no page scroll.
//   figure cards   today and the date range
//   pipeline       linked stages, as of now
//   two panels and Needs Attention
// The API answers in the shape of ModuleDashboardDto; the route
// tells which one :
//   data : { dashboardApi, dashboardTitle, dashboardSubtitle }
// A new module dashboard needs its API and its route only.
// Hand-written : NEVER run Code Sync.
//===============================================================

@Component(
{
    selector:'app-module-dashboard',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        DateRangeComponent,
        CommandCenterComponent,
        OrbitLoaderComponent,
        ToastComponent
    ],

    templateUrl:'./module-dashboard.html',

    styleUrl:'./module-dashboard.css'
})
export class ModuleDashboardPage
implements OnInit
{
    private readonly http = inject(HttpClient);

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly dashboards = inject(ModuleDashboardService);

    private readonly toast = inject(ToastService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    title =
        '';

    subtitle =
        '';

    private api =
        '';

    data:
        any = null;

    loading =
        false;

    dateFrom:
        Date | null = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    dateTo:
        Date | null = new Date();

    readonly initial =
        (name: string): string => (name ?? '').trim().charAt(0).toUpperCase() || '?';

    // the colour of the days badge : fresh, getting old, late
    readonly age =
        (days: number): string => days >= 7 ? 'late' : days >= 3 ? 'old' : 'fresh';

    ngOnInit():
        void
    {
        const data = this.route.snapshot.data;

        this.title = data['dashboardTitle'] ?? 'Dashboard';

        this.subtitle = data['dashboardSubtitle'] ?? '';

        this.api = `${environment.apiUrl}/${data['dashboardApi'] ?? ''}`;

        // back from a page a card opened : the dates it had
        const from = dayOf(this.route.snapshot.queryParamMap.get('from'));

        const to = dayOf(this.route.snapshot.queryParamMap.get('to'));

        if (from && to)
        {
            this.dateFrom = from;

            this.dateTo = to;
        }

        this.load();
    }

    load():
        void
    {
        this.loading = true;

        this.cdr.detectChanges();

        const params =
            new HttpParams().set('from', iso(this.dateFrom)).set('to', iso(this.dateTo));

        this.http
            .get<any>(this.api, { params })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:d =>
                {
                    this.loading = false;

                    this.data = d;

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;

                    this.toast.error('Error', error?.error?.message ?? 'The dashboard could not be loaded.');

                    this.cdr.detectChanges();
                }
            });
    }

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;

        this.dateTo = range.to;

        this.load();
    }

    //-----------------------------------------------------------
    // Open : the page of the card or the row. The page shows Back
    // to Dashboard (the shared button at the right of the
    // breadcrumb), with these dates.
    //-----------------------------------------------------------

    open(address: string):
        void
    {
        if (!address)
        {
            return;
        }

        const here =
            this.router.url.split('?')[0];

        this.dashboards.opened(
            `${here}?from=${iso(this.dateFrom)}&to=${iso(this.dateTo)}`,
            address);

        void this.router.navigateByUrl(address);
    }
}
