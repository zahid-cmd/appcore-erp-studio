//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { DropdownComponent } from '../../../../shared/components/controls/dropdown/dropdown';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { SummaryLineComponent, SummaryLineItem } from '../../../../shared/components/layout/summary-line/summary-line';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { FormModalComponent } from '../../../../shared/components/utilities/form-modal/form-modal';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { AppProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import
{
    DateRange,
    DateRangeComponent,
    currentMonthRange,
    rangeForQuery
}
from '../../../../shared/components/controls/date-range/date-range';

import { WsService } from '../../shared/ws.service';

import
{
    wsMoney
}
from '../../shared/ws.models';

import
{
    CafeService,
    CafeTokenDrink,
    CafeTokenRow
}
from '../cafe.service';


//===============================================================
// Token Serve (Service Operations > Service Cafe; owner 2026-12-19,
// built 2026-12-22)
//
// The free welcome drink of a job card. The list shows the Welcome
// Drink tokens of the job cards of this service center :
//
//   Waiting : a token of today, not served yet -> Serve (pick one
//             Welcome Drink item; one piece goes out of Cafe Stock)
//   Served  : the drink it got; a wrong serve is cancelled and the
//             token waits again
//   Expired : a token of an older day, never served
//===============================================================

@Component(
{
    selector:'token-serve',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        PageCanvasComponent,
        DropdownComponent,
        DateRangeComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        SummaryLineComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        OrbitLoaderComponent,
        FormModalComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./token-serve.html',
    styleUrl:'./token-serve.css'
})
export class TokenServePage
implements OnInit
{
    private readonly cafe = inject(CafeService);

    private readonly ws = inject(WsService);

    private readonly toast = inject(ToastService);

    private readonly confirmDialog = inject(ConfirmDialogService);

    private readonly progress = inject(AppProgressService);

    private readonly cdr = inject(ChangeDetectorRef);

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly listConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:true,
        reserveFooterSpace:true,
        bodyScrollable:true,
        fixedHeight:true,
        visibleRows:10,
        rowHeight:32,
        headerHeight:36,
        footerHeight:56
    };

    readonly tabs:
        ControlTab[] =
    [
        { id:'Waiting', label:'Waiting' },
        { id:'Served', label:'Served' },
        { id:'all', label:'All' }
    ];

    selectedTab =
        'Waiting';

    summaryItems:
        SummaryLineItem[] = [];

    block =
        '';

    centerName =
        '';

    private all:
        CafeTokenRow[] = [];

    rows:
        CafeTokenRow[] = [];

    drinks:
        CafeTokenDrink[] = [];

    searchText =
        '';

    range:
        DateRange = currentMonthRange();

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    historyOpened =
        false;

    historyItems:
        any[] = [];

    // Serve (pop-up)
    serveRow:
        CafeTokenRow | null = null;

    drinkId:
        number | null = null;

    drinkItems:
        { label: string; value: number }[] = [];

    ngOnInit():
        void
    {
        this.load();
    }

    load():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        const search = this.searchText.trim();

        const query = rangeForQuery(search, this.range);

        this.cafe
            .getTokens(query.from, query.to, search)
            .subscribe(
            {
                next:data =>
                {
                    this.all = data?.Rows ?? [];
                    this.drinks = data?.Drinks ?? [];
                    this.block = data?.Block ?? '';
                    this.centerName = data?.BranchName ?? '';
                    this.loading = false;
                    this.apply();
                },
                error:() =>
                {
                    this.all = [];
                    this.loading = false;
                    this.loadFailed = true;
                    this.apply();
                }
            });
    }

    private apply():
        void
    {
        const matched =
            this.selectedTab === 'all'
                ? this.all
                : this.all.filter(x => x.Status === this.selectedTab);

        this.totalRecords = matched.length;

        const served = this.all.filter(x => x.Status === 'Served');

        this.summaryItems =
        [
            { label:'Tokens', value:this.all.length },
            { label:'Waiting', value:this.all.filter(x => x.Status === 'Waiting').length, tone:'warn' },
            { label:'Served', value:served.length, tone:'ok' },
            { label:'Expired', value:this.all.filter(x => x.Status === 'Expired').length, tone:'bad' },
            { label:'Drink Cost (Tk)', value:wsMoney(served.reduce((sum, x) => sum + (Number(x.CostAmount) || 0), 0)), icon:'fas fa-coins', share:false }
        ];

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    get serialOffset(): number
    {
        return (this.currentPage - 1) * this.pageSize;
    }

    // 2026-12-20 -> 20-12-2026
    dayText(day: string): string
    {
        const parts = String(day ?? '').slice(0, 10).split('-');

        return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : '';
    }

    money(value: number): string
    {
        return Number(value) > 0 ? wsMoney(value) : '–';
    }

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'Waiting';
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;

        // a search looks at every status
        if (this.searchText.trim())
        {
            this.selectedTab = 'all';
        }

        this.load();
    }

    onRange(range: DateRange):
        void
    {
        this.range = range;
        this.currentPage = 1;
        this.load();
    }

    onPageChange(page: number):
        void
    {
        this.currentPage = page;
        this.apply();
    }

    onPageSizeChange(size: number):
        void
    {
        this.pageSize = size;
        this.currentPage = 1;
        this.apply();
    }

    //===========================================================
    // Serve
    //===========================================================

    openServe(row: CafeTokenRow):
        void
    {
        if (this.block)
        {
            this.toast.warning('Token Serve', this.block);
            return;
        }

        // a drink out of stock is not offered
        const ready = this.drinks.filter(x => !x.IsStockItem || Number(x.StockQuantity) >= 1);

        if (ready.length === 0)
        {
            this.toast.warning(
                'Token Serve',
                this.drinks.length === 0
                    ? 'No Welcome Drink yet : tick Welcome Drink on a cafe item (Cafe Items).'
                    : 'Every Welcome Drink is out of stock.');
            return;
        }

        this.drinkItems =
            ready.map(x => ({
                label:x.IsStockItem ? `${x.Name} · Stock ${x.StockQuantity} ${x.UnitName}` : `${x.Name} · Made at the counter`,
                value:x.CafeItemId
            }));

        this.drinkId = ready.length === 1 ? ready[0].CafeItemId : null;
        this.serveRow = row;
        this.cdr.detectChanges();
    }

    closeServe():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.serveRow = null;
        this.cdr.detectChanges();
    }

    onDrink(value: any):
        void
    {
        this.drinkId = Number(value) || null;
    }

    serve():
        void
    {
        const row = this.serveRow;

        if (!row || this.isSaving)
        {
            return;
        }

        if (!this.drinkId)
        {
            this.toast.warning('Token Serve', 'Pick the drink.');
            return;
        }

        this.isSaving = true;
        this.progress.show('Serving', `Serving token ${row.TokenNo}...`);

        this.cafe
            .serveToken(row.JobCardId, this.drinkId)
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.serveRow = null;
                        this.toast.success('Token Serve', `${saved.ItemName} served for token ${saved.TokenNo}.`);
                        this.load();
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error('Token Serve', error?.error?.message ?? error?.error?.Message ?? 'The drink could not be served.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Cancel : a wrong serve
    //===========================================================

    cancelServe(row: CafeTokenRow):
        void
    {
        if (!row.ServePublicId || this.isSaving)
        {
            return;
        }

        this.confirmDialog.open(
            'Cancel Serve',
            `Cancel ${row.ItemName} of token ${row.TokenNo} (${row.JobCardNo})? The stock goes back and the token waits again.`,
            () =>
            {
                this.isSaving = true;
                this.progress.show('Cancelling', `Cancelling ${row.ServeNo}...`);

                this.cafe.cancelTokenServe(row.ServePublicId as string).subscribe(
                {
                    next:() =>
                        this.progress.finish(() =>
                        {
                            this.isSaving = false;
                            this.toast.success('Token Serve', `${row.ServeNo} cancelled.`);
                            this.load();
                        }),
                    error:error =>
                    {
                        this.progress.fail();
                        this.isSaving = false;
                        this.toast.error('Token Serve', error?.error?.message ?? error?.error?.Message ?? 'The serve could not be cancelled.');
                        this.cdr.detectChanges();
                    }
                });
            },
            'Cancel Serve',
            'Keep',
            'danger');
    }

    //===========================================================
    // History
    //===========================================================

    openHistory():
        void
    {
        this.ws
            .getHistory('service-cafe/token-serve')
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems = items;
                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }
}
