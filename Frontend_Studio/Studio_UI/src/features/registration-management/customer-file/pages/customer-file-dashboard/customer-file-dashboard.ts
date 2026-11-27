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
    Router
}
from '@angular/router';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    CustomerFileDashboard,
    CustomerFileDashboardOld,
    CustomerFileDashboardPeriod,
    CustomerFileDashboardTile,
    CustomerFileDashboardTodo
}
from '../../models/customer-file-dashboard.model';

import
{
    CustomerFileDashboardService
}
from '../../services/customer-file-dashboard.service';


// The soft colours of a tone : background, border, ink (the same
// as the Registration Dashboard)
const TONES:
    Record<string, [string, string, string]> =
{
    grey:['#f6f7fa', '#e3e7ef', '#55607e'],
    amber:['#fff8ec', '#f6e2bd', '#8a5a08'],
    blue:['#f1f5ff', '#d9e2fb', '#2b3f9e'],
    teal:['#eefaf8', '#cdece6', '#1d6b62'],
    green:['#eefaf3', '#cdeedb', '#1f6b43'],
    red:['#fff3f4', '#f6d3d7', '#a3202a'],
    purple:['#f6f2ff', '#e2d8fb', '#5b3fb0']
};

const DOTS:
    Record<string, string> =
{
    blue:'#3550c9',
    teal:'#1d8a7a',
    green:'#1f8a4c',
    amber:'#d08a1c',
    red:'#c23a46',
    purple:'#7a5fd0'
};

const FEES =
    '/registration-management/customer-file/customer-files/list?tab=FeesCollection';

type Tile =
    CustomerFileDashboardTile
    &
    {
        Bg: string;
        Border: string;
        Ink: string;
    };

type TodoRow =
    CustomerFileDashboardTodo
    &
    {
        Dot: string;
        Idle: boolean;
    };

type MoneyBar =
{
    Label: string;
    Value: number;
    Percent: number;
    Color: string;
    Link: string;
};

type MonthBar =
{
    Label: string;
    Total: number;
    Delivered: number;
    InvoicePercent: number;
    OpeningPercent: number;
};


//===============================================================
// Customer File Dashboard (hand-written page, 2026-11-26; NO Code
// Sync) : Registration Management > Customer File.
//
// Read only. Branch and Period filters; Open, Ready for Delivery,
// the To do list and the fees to collect are live; new files,
// delivered, name transfers and the fees collected are of the
// period. Every figure opens Customer Files on its tab.
//===============================================================

@Component(
{
    selector:'customer-file-dashboard',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        SearchDropdownComponent,
        ToastComponent
    ],
    templateUrl:'./customer-file-dashboard.html',
    styleUrl:'./customer-file-dashboard.css'
})
export class CustomerFileDashboardPage
implements OnInit
{
    private readonly service = inject(CustomerFileDashboardService);
    private readonly router = inject(Router);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'Customer File Dashboard';
    readonly subtitle = 'Where the customer files stand, what waits, and the file fees';
    readonly icon = 'fas fa-folder-open';

    loading =
        false;

    loadFailed =
        false;

    data:
        CustomerFileDashboard | null = null;

    branchId =
        0;

    period:
        CustomerFileDashboardPeriod = 'month';

    readonly periodItems =
    [
        { label:'This month', value:'month' },
        { label:'This financial year', value:'fy' },
        { label:'Last 30 days', value:'30d' }
    ];

    branchItems:
        { label: string; value: number }[] = [{ label:'All Branches', value:0 }];

    tiles:
        Tile[] = [];

    todos:
        TodoRow[] = [];

    moneyBars:
        MoneyBar[] = [];

    months:
        MonthBar[] = [];

    oldest:
        CustomerFileDashboardOld[] = [];

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        this.load();
    }

    money(value: number): string
    {
        return (Number(value) || 0).toLocaleString('en-IN', { minimumFractionDigits:2, maximumFractionDigits:2 });
    }

    day(text: string): string
    {
        const d = text ? new Date(text + 'T00:00:00') : null;

        return d && !isNaN(d.getTime())
            ? d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }).replace(/ /g, '-')
            : '';
    }

    load():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .get(this.branchId, this.period)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:page =>
                {
                    this.data = page;
                    this.build(page);
                    this.loading = false;
                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The customer file dashboard could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private build(page: CustomerFileDashboard):
        void
    {
        this.branchItems =
            [
                { label:'All Branches', value:0 },
                ...(page.Branches ?? []).map(x => ({ label:x.BranchName, value:x.BranchId }))
            ];

        this.tiles =
            (page.Tiles ?? []).map(x =>
            {
                const tone = TONES[x.Tone] ?? TONES['grey'];

                return { ...x, Bg:tone[0], Border:tone[1], Ink:tone[2] };
            });

        this.todos =
            (page.Todos ?? []).map(x => ({ ...x, Dot:DOTS[x.Tone] ?? '#3550c9', Idle:x.Count === 0 }));

        const m = page.Money;

        const bars =
            [
                { Label:`Name transfer fees · ${page.PeriodText}`, Value:m?.CollectedNameTransfer ?? 0, Color:'#1d8a7a', Link:`${FEES}&status=Paid` },
                { Label:`Custody charges · ${page.PeriodText}`, Value:m?.CollectedCustody ?? 0, Color:'#3550c9', Link:`${FEES}&status=Paid` },
                { Label:`Pending to collect (${m?.PendingCount ?? 0})`, Value:m?.Pending ?? 0, Color:'#d08a1c', Link:`${FEES}&status=Pending` },
                { Label:`Booked as due (${m?.DueCount ?? 0})`, Value:m?.Due ?? 0, Color:'#c23a46', Link:`${FEES}&status=Due` }
            ];

        const top =
            Math.max(1, ...bars.map(x => x.Value));

        this.moneyBars =
            bars.map(x => ({ ...x, Percent:x.Value > 0 ? Math.max(3, Math.round(x.Value * 100 / top)) : 0 }));

        const most =
            Math.max(1, ...(page.Months ?? []).map(x => x.Invoice + x.Opening));

        this.months =
            (page.Months ?? []).map(x => ({
                Label:x.Label,
                Total:x.Invoice + x.Opening,
                Delivered:x.Delivered,
                InvoicePercent:Math.round(x.Invoice * 100 / most),
                OpeningPercent:Math.round(x.Opening * 100 / most)
            }));

        this.oldest = page.Oldest ?? [];
    }

    onBranch(value: any):
        void
    {
        this.branchId = Number(value) || 0;
        this.load();
    }

    onPeriod(value: any):
        void
    {
        const v = String(value ?? 'month');

        this.period = (v === 'fy' || v === '30d' ? v : 'month');
        this.load();
    }

    // A tile, a To do row, a bar or a file row : its page
    open(link: string):
        void
    {
        if (link)
        {
            void this.router.navigateByUrl(link);
        }
    }

    get monthTotal(): number
    {
        return this.months.reduce((sum, x) => sum + x.Total, 0);
    }

    get monthDelivered(): number
    {
        return this.months.reduce((sum, x) => sum + x.Delivered, 0);
    }
}
