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
    DashboardPeriod,
    RegistrationDashboard,
    RegistrationDashboardLate,
    RegistrationDashboardStage,
    RegistrationDashboardTodo
}
from '../../models/registration-dashboard.model';

import
{
    RegistrationDashboardService
}
from '../../services/registration-dashboard.service';


// The soft colours of a tone : background, border, ink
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

type StageTile =
    RegistrationDashboardStage
    &
    {
        Bg: string;
        Border: string;
        Ink: string;
    };

type TodoRow =
    RegistrationDashboardTodo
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
    Sold: number;
    DealerPercent: number;
    CustomerPercent: number;
};


//===============================================================
// Registration Dashboard (hand-written page, 2026-11-25; NO Code
// Sync) : Registration Management > Registration Control.
//
// Read only. Branch and Period filters; the stage tiles, the To
// do list and the money held are live, the period counts
// Delivered, surplus, forfeited and the registrations by type.
// Every figure opens the page where the work is done.
//===============================================================

@Component(
{
    selector:'registration-dashboard',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        SearchDropdownComponent,
        ToastComponent
    ],
    templateUrl:'./registration-dashboard.html',
    styleUrl:'./registration-dashboard.css'
})
export class RegistrationDashboardPage
implements OnInit
{
    private readonly service = inject(RegistrationDashboardService);
    private readonly router = inject(Router);
    private readonly toast = inject(ToastService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'Registration Dashboard';
    readonly subtitle = 'Where every sold chassis stands, what is due, and the registration money';
    readonly icon = 'fas fa-gauge-high';

    loading =
        false;

    loadFailed =
        false;

    data:
        RegistrationDashboard | null = null;

    branchId =
        0;

    period:
        DashboardPeriod = 'month';

    readonly periodItems =
    [
        { label:'This month', value:'month' },
        { label:'This financial year', value:'fy' },
        { label:'Last 30 days', value:'30d' }
    ];

    branchItems:
        { label: string; value: number }[] = [{ label:'All Branches', value:0 }];

    stages:
        StageTile[] = [];

    todos:
        TodoRow[] = [];

    moneyBars:
        MoneyBar[] = [];

    months:
        MonthBar[] = [];

    late:
        RegistrationDashboardLate[] = [];

    // (2026-11-26) After-Sales : Tax Token Renewals, Ownership
    // Transfers
    afterTiles:
        StageTile[] = [];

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
                    this.toast.error('Error', error?.error?.message ?? 'The registration dashboard could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private build(page: RegistrationDashboard):
        void
    {
        this.branchItems =
            [
                { label:'All Branches', value:0 },
                ...(page.Branches ?? []).map(x => ({ label:x.BranchName, value:x.BranchId }))
            ];

        this.stages =
            (page.Stages ?? []).map(x =>
            {
                const tone = TONES[x.Tone] ?? TONES['grey'];

                return { ...x, Bg:tone[0], Border:tone[1], Ink:tone[2] };
            });

        this.todos =
            (page.Todos ?? []).map(x => ({ ...x, Dot:DOTS[x.Tone] ?? '#3550c9', Idle:x.Count === 0 }));

        const m = page.Money;

        const bars =
            [
                { Label:'BRTA fees due (Ready for BRTA)', Value:m?.FeesDue ?? 0, Color:'#3550c9', Link:'/registration-management/registration-control/registration-payments/list' },
                { Label:'BRTA tips due (Processing)', Value:m?.TipsDue ?? 0, Color:'#5b74de', Link:'/registration-management/registration-control/registration-payments/list' },
                { Label:'Commission to pay', Value:m?.CommissionDue ?? 0, Color:'#1d8a7a', Link:'/registration-management/registration-control/registration-payments/list' },
                { Label:'Dues to collect', Value:m?.DuesToCollect ?? 0, Color:'#d08a1c', Link:'/registration-management/registration-control/registration-fees/list' },
                { Label:'Cancelled, to refund / forfeit', Value:m?.CancelledBalance ?? 0, Color:'#c23a46', Link:'/registration-management/registration-control/registration-fees/list?tab=Cancellation' }
            ];

        const top =
            Math.max(1, ...bars.map(x => x.Value));

        this.moneyBars =
            bars.map(x => ({ ...x, Percent:x.Value > 0 ? Math.max(3, Math.round(x.Value * 100 / top)) : 0 }));

        const most =
            Math.max(1, ...(page.Months ?? []).map(x => x.Sold));

        this.months =
            (page.Months ?? []).map(x => ({
                Label:x.Label,
                Sold:x.Sold,
                DealerPercent:Math.round(x.ByDealer * 100 / most),
                CustomerPercent:Math.round(x.ByCustomer * 100 / most)
            }));

        this.late = page.Late ?? [];

        const a = page.AfterSales;
        const token = '/registration-management/after-sales-registration/tax-token-renewals/list';
        const owner = '/registration-management/after-sales-registration/ownership-transfers/list';

        const after: RegistrationDashboardStage[] =
            !a?.Ready ? [] :
            [
                { Key:'TokenOverdue', Step:'Tax Token', Name:'Overdue', Count:a.Overdue, Note:'token run out, no renewal', Overdue:0, Tone:'red', Link:`${token}?tab=overdue` },
                { Key:'TokenDue', Step:'Tax Token', Name:'Due soon', Count:a.DueSoon, Note:`within ${a.DueSoonDays} days`, Overdue:0, Tone:'amber', Link:`${token}?tab=due` },
                { Key:'TokenOpen', Step:'Tax Token', Name:'Renewals in process', Count:a.RenewalsOpen, Note:'collected, BRTA paid or renewed', Overdue:0, Tone:'blue', Link:`${token}?tab=process` },
                { Key:'OwnerOpen', Step:'Ownership', Name:'Transfers in process', Count:a.TransfersOpen, Note:'collected, BRTA paid or completed', Overdue:0, Tone:'teal', Link:`${owner}?tab=process` },
                { Key:'Held', Step:'Money', Name:'Held for BRTA', Count:0, Note:'', Overdue:0, Tone:'purple', Link:token },
                { Key:'Earned', Step:page.PeriodText, Name:'Service charge earned', Count:0, Note:`${a.Renewed} renewed · ${a.Transferred} transferred`, Overdue:0, Tone:'green', Link:owner }
            ];

        this.afterTiles =
            after.map(x =>
            {
                const tone = TONES[x.Tone] ?? TONES['grey'];

                return { ...x, Bg:tone[0], Border:tone[1], Ink:tone[2] };
            });
    }

    // the money tiles show Tk, the others a count
    afterCount(s: StageTile): string
    {
        const a = this.data?.AfterSales;

        return s.Key === 'Held' ? 'Tk ' + this.money(a?.Held ?? 0)
            : s.Key === 'Earned' ? 'Tk ' + this.money(a?.Earned ?? 0)
            : String(s.Count);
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

    // A tile, a To do row, a bar or an overdue row : its page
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
        return this.months.reduce((sum, x) => sum + x.Sold, 0);
    }
}
