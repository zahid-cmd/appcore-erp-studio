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
from '../../../environments/environment';

import { PageHeaderComponent } from '../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../shared/components/layout/page-toolbar/page-toolbar';
import { CommandCenterComponent } from '../../../shared/components/utilities/command-center/command-center';
import { ToastComponent } from '../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../shared/components/utilities/toast/toast.service';
import { OrbitLoaderComponent } from '../../../shared/components/utilities/orbit-loader/orbit-loader';
import { ModuleDashboardService } from '../../../core/shell/module-dashboard.service';
import { DateRange, DateRangeComponent } from '../../../shared/components/controls/date-range/date-range';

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

// The pages the cards and the rows open
const PAGES: Record<string, string> =
{
    'invoices':'/sales-operations/motor-bike-sales/sales-invoices-mb',
    'deliveries':'/sales-operations/motor-bike-sales/bike-deliveries',
    'returns':'/sales-operations/motor-bike-sales/sales-returns-mb',
    'quotations':'/sales-operations/motor-bike-sales/sales-quotations-mb',
    'bookings':'/sales-operations/booking-management/bookings',
    'dues':'/accounts-finance/accounting-registers/receivable-against-sales'
};

const KIND_LABELS: Record<string, string> =
{
    'Unposted':'Not posted',
    'Waiting':'Not delivered',
    'Due':'Customer due',
    'Return':'Returned'
};

const KIND_COLORS: Record<string, string> =
{
    'Unposted':'#b45309',
    'Waiting':'#6d28d9',
    'Due':'#dc2626',
    'Return':'#64748b'
};

interface Tile
{
    label: string;
    value: string;
    note: string;
    icon: string;
    title: string;
    page: string;
}

//===============================================================
// Sales Operations Dashboard (the module's own dashboard : a
// click on the module in the sidebar opens it; owner 2027-01-01)
//
// One screen, read only, no page scroll.
//   four figure cards   today and the date range
//   Sales Pipeline      quotation -> booking -> invoiced, not
//                       delivered -> delivered
//   Sales By Type / Top Models / Needs Attention
// Motor bike showroom sales only. The figures are of the working
// branch; a Corporate Office branch sees every branch together.
// Hand-written page : NEVER run Code Sync.
//===============================================================

@Component(
{
    selector:'sales-dashboard',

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

    templateUrl:'./sales-dashboard.html',

    styleUrl:'./sales-dashboard.css'
})
export class SalesDashboardPage
implements OnInit
{
    private readonly http = inject(HttpClient);

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly dashboards = inject(ModuleDashboardService);

    private readonly toast = inject(ToastService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    private readonly api =
        `${environment.apiUrl}/sales-operations/dashboard`;

    data:
        any = null;

    loading =
        false;

    figures:
        Tile[] = [];

    stages:
        Tile[] = [];

    // the longest bar of Sales By Type
    maxUnits =
        1;

    totalUnits =
        0;

    dateFrom:
        Date | null = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    dateTo:
        Date | null = new Date();

    readonly money =
        (n: number): string => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits:0 });

    readonly count =
        (n: number): string => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits:2 });

    readonly width =
        (n: number): number => Math.round((Number(n || 0) / this.maxUnits) * 100);

    readonly initial =
        (name: string): string => (name ?? '').trim().charAt(0).toUpperCase() || '?';

    // the colour of the days badge : fresh, getting old, late
    readonly age =
        (days: number): string => days >= 7 ? 'late' : days >= 3 ? 'old' : 'fresh';

    readonly kindLabel =
        (kind: string): string => KIND_LABELS[kind] ?? kind;

    readonly kindColor =
        (kind: string): string => KIND_COLORS[kind] ?? '#64748b';

    ngOnInit():
        void
    {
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

                    this.maxUnits =
                        Math.max(1, ...(d?.types ?? []).map((x: any) => Number(x.units || 0)));

                    this.totalUnits =
                        (d?.types ?? []).reduce((sum: number, x: any) => sum + Number(x.units || 0), 0);

                    this.figures = this.buildFigures(d);

                    this.stages = this.buildStages(d);

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;

                    this.toast.error('Error', error?.error?.message ?? 'The sales dashboard could not be loaded.');

                    this.cdr.detectChanges();
                }
            });
    }

    private buildFigures(d: any): Tile[]
    {
        const returned =
            Number(d.returnedRange || 0) > 0 ? ` : ${this.count(d.returnedRange)} returned` : '';

        const cashNote =
            d.cashKnown
                ? `Collected today ${this.money(d.cashCollectedToday)} : remitted ${this.money(d.cashRemittedToday)} : bikes ${this.money(d.cashMotorBikeToday)}`
                : d.allBranches
                    ? 'Told for one branch : work in a showroom to see it'
                    : 'No collection cash account for this branch';

        return [
            {
                label:'Bikes Sold',
                value:this.count(d.soldRange),
                note:`Today ${this.count(d.soldToday)} : ${d.lastMonthLabel} ${this.count(d.soldLastMonth)}${returned}`,
                icon:'fas fa-motorcycle',
                title:'Bikes on posted invoices of the period. Returns are told apart; a take-back is not a return. Opens Sales Invoices - Motor Bikes.',
                page:'invoices'
            },
            {
                label:'Sales Value (Tk)',
                value:this.money(d.valueRange),
                note:`Today ${this.money(d.valueToday)} : bike value, fees left out`,
                icon:'fas fa-sack-dollar',
                title:'Posted invoice totals of the period, with VAT, less registration and membership fees. Opens Sales Invoices - Motor Bikes.',
                page:'invoices'
            },
            {
                label:'Collected (Tk)',
                value:this.money(d.collectedRange),
                note:`Today ${this.money(d.collectedToday)} : by receipt voucher`,
                icon:'fas fa-hand-holding-dollar',
                title:'Receipt vouchers that carry a motor bike invoice or booking number. Uncleared cheques, In-House EMI instalments and receipts with no reference are not in it. Opens Sales Invoices - Motor Bikes.',
                page:'invoices'
            },
            {
                label:'Branch Cash To Remit (Tk)',
                value:d.cashKnown ? this.money(d.cashInHand) : '-',
                note:cashNote,
                icon:'fas fa-vault',
                title:'The cash of the branch from every source, as on the Cash button of the sales lists. Opens Sales Invoices - Motor Bikes.',
                page:'invoices'
            }
        ];
    }

    private buildStages(d: any): Tile[]
    {
        return [
            {
                label:'Open Quotations',
                value:String(d.openQuotations),
                note:d.expiredQuotations > 0 ? `${d.expiredQuotations} past their date` : 'Not invoiced yet',
                icon:'',
                title:'Quotations still open. Opens Sales Quotations - Motor Bikes.',
                page:'quotations'
            },
            {
                label:'Open Bookings',
                value:String(d.openBookings),
                note:d.openBookings > 0 ? `Advance ${this.money(d.bookingAdvance)}` : 'None waiting',
                icon:'',
                title:'Bookings not invoiced yet, with the advance held. Opens Bookings.',
                page:'bookings'
            },
            {
                label:'Invoiced, Not Delivered',
                value:String(d.pendingDelivery),
                note:d.pendingDelivery > 0 ? 'Bikes sold, still with us' : 'Every sold bike is delivered',
                icon:'',
                title:'Bikes on posted invoices, not handed over yet. Opens Bike Deliveries.',
                page:'deliveries'
            },
            {
                label:'Delivered',
                value:String(d.deliveredRange),
                note:'In the period',
                icon:'',
                title:'Bikes handed over in the period. Opens Bike Deliveries.',
                page:'deliveries'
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
    // Open : the list page of the card or the row
    //-----------------------------------------------------------

    open(page: string):
        void
    {
        const address =
            PAGES[page];

        if (address)
        {
            // the page shows Back to Dashboard (the shared button
            // at the right of the breadcrumb), with these dates
            this.dashboards.opened(
                `/sales-operations/dashboard?from=${iso(this.dateFrom)}&to=${iso(this.dateTo)}`,
                address);

            void this.router.navigateByUrl(address);
        }
    }
}
