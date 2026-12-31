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
from '../../../../../environments/environment';

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../../shared/components/layout/page-toolbar/page-toolbar';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { OrbitLoaderComponent } from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { DateRange, DateRangeComponent } from '../../../../../shared/components/controls/date-range/date-range';
import { wsDay } from '../../../../service-operations/shared/ws.models';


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

const STATUS_COLORS: Record<string, string> =
{
    'Pending':'#64748b',
    'Emailed':'#2563eb',
    'Approved':'#0f766e',
    'Processing':'#7c3aed',
    'Settled':'#15803d',
    'Rejected':'#dc2626',
    'Cancelled':'#94a3b8'
};

// What an open claim waits for
const WAITS: Record<string, string> =
{
    'Pending':'Not emailed yet',
    'Emailed':'Waiting for the answer',
    'Approved':'Waiting to be settled',
    'Processing':'In settlement'
};

interface Tile
{
    label: string;
    value: string;
    note: string;
    icon: string;
    tone: '' | 'ok' | 'warn' | 'bad';
    title: string;

    // the page under Warranty Control, and its tab
    page: string;
    tab?: string;
}


//===============================================================
// Warranty Dashboard (Warranty Management > Warranty Control)
//
// Owner 2027-01-01 : one screen, read only, no page scroll.
//   six cards   as of now; a click opens the page of the card
//   Claims By Status / Manufacturers   claims of the date range
//   Needs Attention   the ten open claims waiting the longest
// The figures come from the same lists as the pages the cards
// open, so they always agree with them.
// Hand-written page : NEVER run Code Sync.
//===============================================================

@Component(
{
    selector:'warranty-dashboard',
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
    templateUrl:'./warranty-dashboard.html',
    styleUrl:'./warranty-dashboard.css'
})
export class WarrantyDashboardPage
implements OnInit
{
    private readonly http = inject(HttpClient);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    private readonly api =
        `${environment.apiUrl}/warranty-management/warranty-control/warranty-dashboard`;

    data:
        any = null;

    loading =
        false;

    tiles:
        Tile[] = [];

    // the first three cards are the stages of a claim (the pipeline),
    // the last three are the stock cards
    get stages(): Tile[]
    {
        return this.tiles.slice(0, 3);
    }

    get stock(): Tile[]
    {
        return this.tiles.slice(3);
    }

    // the longest bar of Claims By Status
    maxStatus =
        1;

    readonly width =
        (n: number): number => Math.round((Number(n || 0) / this.maxStatus) * 100);

    readonly initial =
        (name: string): string => (name ?? '').trim().charAt(0).toUpperCase() || '?';

    // the colour of the days badge : fresh, getting old, late
    readonly age =
        (days: number): string => days >= 7 ? 'late' : days >= 3 ? 'old' : 'fresh';

    totalSales =
        0;

    totalService =
        0;

    dateFrom:
        Date | null = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    dateTo:
        Date | null = new Date();

    readonly day = wsDay;

    readonly money =
        (n: number): string => Number(n || 0).toLocaleString('en-US');

    readonly color =
        (status: string): string => STATUS_COLORS[status] ?? '#64748b';

    readonly waits =
        (status: string): string => WAITS[status] ?? status;

    ngOnInit():
        void
    {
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

                    this.totalSales = (d?.statuses ?? []).reduce((sum: number, x: any) => sum + Number(x.sales || 0), 0);
                    this.totalService = (d?.statuses ?? []).reduce((sum: number, x: any) => sum + Number(x.service || 0), 0);

                    this.maxStatus =
                        Math.max(1, ...(d?.statuses ?? []).map((x: any) => Number(x.sales || 0) + Number(x.service || 0)));

                    this.tiles = this.build(d);

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;

                    this.toast.error('Error', error?.error?.message ?? 'The warranty dashboard could not be loaded.');

                    this.cdr.detectChanges();
                }
            });
    }

    private build(d: any): Tile[]
    {
        const split =
            (all: number, sales: number): string => all > 0 ? `${sales} sales : ${all - sales} service` : 'None';

        return [
            {
                label:'Waiting For Answer',
                value:String(d.waiting),
                note:split(d.waiting, d.waitingSales),
                icon:'fas fa-hourglass-half',
                tone:d.waiting > 0 ? 'warn' : 'ok',
                title:'Claims saved or emailed, the manufacturer has not answered yet. Opens Manufacturer Claims.',
                page:'manufacturer-claims'
            },
            {
                label:'Approved To Settle',
                value:String(d.approved),
                note:split(d.approved, d.approvedSales),
                icon:'fas fa-circle-check',
                tone:d.approved > 0 ? 'warn' : 'ok',
                title:'Approved claims not sent to Warranty Settlement yet (Settle on the claim). Opens Manufacturer Claims.',
                page:'manufacturer-claims'
            },
            {
                label:'In Settlement',
                value:String(d.processing),
                note:split(d.processing, d.processingSales),
                icon:'fas fa-screwdriver-wrench',
                tone:'',
                title:'Claims on Warranty Settlement, not settled yet. Opens Warranty Settlement.',
                page:'warranty-settlement',
                tab:'open'
            },
            {
                label:'Parts In Transit',
                value:String(d.transitParts),
                note:d.transitParts > 0 ? `Value ${this.money(d.transitValue)}` + (d.transitEstimated ? ' (est.)' : '') : 'Nothing with the manufacturer',
                icon:'fas fa-truck-fast',
                tone:d.transitParts > 0 ? 'warn' : 'ok',
                title:'Approved parts the manufacturer has not sent yet. Opens Warranty Stock.',
                page:'warranty-stock',
                tab:'transit'
            },
            {
                label:'Bikes With Part Missing',
                value:String(d.missingBikes),
                note:d.missingBikes > 0 ? `${d.missingParts} part(s) given to other bikes` : 'Every stock bike is complete',
                icon:'fas fa-motorcycle',
                tone:d.missingBikes > 0 ? 'bad' : 'ok',
                title:'Stock bikes that gave a part to another bike; they cannot be delivered. Opens Warranty Stock.',
                page:'warranty-stock',
                tab:'missing'
            },
            {
                label:'Defective Parts With Us',
                value:String(d.defectiveInCustody),
                note:d.defectiveInCustody > 0 ? 'To return or destroy' : 'None in our custody',
                icon:'fas fa-box-archive',
                tone:'',
                title:'Defective parts in our custody. Opens Warranty Stock.',
                page:'warranty-stock',
                tab:'defective'
            }
        ];
    }

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;

        this.load();
    }


    //-----------------------------------------------------------
    // Open
    //-----------------------------------------------------------

    open(tile: Tile):
        void
    {
        void this.router.navigate(
            ['../..', tile.page, 'list'],
            { relativeTo:this.route, queryParams:tile.tab ? { tab:tile.tab } : {} });
    }

    openClaim(row: any):
        void
    {
        void this.router.navigate(
            ['../..', row.kind === 'Sales' ? 'sales-warranty' : 'service-warranty', 'view', row.publicId],
            { relativeTo:this.route, queryParams:{ dash:1 } });
    }

    openBrand(row: any):
        void
    {
        void this.router.navigate(
            ['../..', 'manufacturer-claims', 'view', row.brandManagementId],
            { relativeTo:this.route, queryParams:{ from:iso(this.dateFrom), to:iso(this.dateTo), dash:1 } });
    }
}
