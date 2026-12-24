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
    forkJoin,
    of
}
from 'rxjs';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { StepTabsComponent, StepTabsStep } from '../../../../shared/components/layout/step-tabs/step-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { ToggleSwitchComponent } from '../../../../shared/components/controls/toggle-switch/toggle-switch';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { SummaryLineComponent, SummaryLineItem } from '../../../../shared/components/layout/summary-line/summary-line';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { WorkspaceArtComponent } from '../../../../shared/components/layout/workspace-art/workspace-art';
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
    CafeDayEnd,
    CafeDayEndSetup,
    CafeService
}
from '../cafe.service';

import { openCafePrint } from '../service-cafe.print';


//===============================================================
// Day End - Cafe (Service Operations > Service Cafe; owner
// 2026-12-19, answers 2026-12-22 : any item, return at purchase
// cost in full, no block on the next day's sale)
//
// At closing time : per item with stock, a quantity to Dispose
// (thrown away) and a quantity to Return (back to the supplier it
// was bought from). The rest stays in stock. Post Day End posts at
// once; a wrong one is cancelled with a reason.
//
// One component for the list and for the add / view form (the mode
// comes from the route).
//===============================================================

interface Line
{
    CafeItemId: number;
    Code: string;
    Name: string;
    UnitName: string;
    CategoryName: string;
    IsOneDayValidity: boolean;
    stock: number;
    value: number;
    returnable: number;
    dispose: string;
    back: string;
}

const BASE =
    '/service-operations/service-cafe/day-end-cafe';

@Component(
{
    selector:'day-end-cafe',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        StepTabsComponent,
        PageCanvasComponent,
        TextboxComponent,
        ToggleSwitchComponent,
        DateRangeComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        SummaryLineComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        OrbitLoaderComponent,
        WorkspaceArtComponent,
        FormModalComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./day-end-cafe.html',
    styleUrl:'./day-end-cafe.css'
})
export class DayEndCafePage
implements OnInit
{
    private readonly cafe = inject(CafeService);

    private readonly ws = inject(WsService);

    private readonly toast = inject(ToastService);

    private readonly confirmDialog = inject(ConfirmDialogService);

    private readonly progress = inject(AppProgressService);

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    mode:
        'list' | 'add' | 'view' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly steps:
        StepTabsStep[] = [{ id:'form', label:'Day End' }];

    readonly formConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:false,
        reserveFooterSpace:false,
        bodyScrollable:true,
        fixedHeight:true
    };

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

    //===========================================================
    // List
    //===========================================================

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Day End No', field:'DayEndNo', width:'220px', align:'center' },
        { header:'Date', field:'DateText', width:'120px', align:'center' },
        { header:'Items', field:'LineCount', width:'80px', align:'center' },
        { header:'Disposed', field:'DisposeText', width:'130px', align:'right' },
        { header:'Returned', field:'ReturnText', width:'130px', align:'right' },
        { header:'Remarks', field:'Remarks', width:'260px', align:'left' },
        { header:'Status', field:'Status', type:'status', width:'110px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Posted', label:'Posted' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    selectedTab =
        'all';

    summaryItems:
        SummaryLineItem[] = [];

    readonly rowActions:
        ListTableActions = { view:true, edit:false, delete:false };

    private dayEnds:
        CafeDayEnd[] = [];

    rows:
        any[] = [];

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

    //===========================================================
    // Form
    //===========================================================

    setup:
        CafeDayEndSetup | null = null;

    // the posted day end (view)
    dayEnd:
        CafeDayEnd | null = null;

    nextNo =
        '';

    remarks =
        '';

    lines:
        Line[] = [];

    // Which items the form lists (owner 2026-12-22) : the One Day
    // Validity items only (default), or every item with stock
    readonly showTabs:
        ControlTab[] =
    [
        { id:'day', label:'Day End Products' },
        { id:'all', label:'All Products' }
    ];

    show =
        'day';

    get shown(): Line[]
    {
        return this.show === 'all' ? this.lines : this.lines.filter(x => x.IsOneDayValidity);
    }

    // a hidden item never keeps a typed quantity
    onShow(value: string):
        void
    {
        this.show = value === 'all' ? 'all' : 'day';

        if (this.show === 'day')
        {
            for (const line of this.lines)
            {
                if (!line.IsOneDayValidity)
                {
                    line.dispose = '';
                    line.back = '';
                }
            }
        }

        this.cdr.detectChanges();
    }

    // Cancel (pop-up)
    cancelOpened =
        false;

    cancelReason =
        '';

    ngOnInit():
        void
    {
        this.route.data
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(data =>
            {
                this.mode = data['mode'] ?? 'list';
                this.start();
            });

        this.route.paramMap
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.start());
    }

    private startKey =
        '';

    private start():
        void
    {
        const id = this.route.snapshot.paramMap.get('id') ?? '';

        const key = `${this.mode}|${id}`;

        if (key === this.startKey)
        {
            return;
        }

        this.startKey = key;

        if (this.mode === 'list')
        {
            this.loadList();
        }
        else
        {
            this.loadForm(id);
        }
    }

    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        const search = this.searchText.trim();

        const query = rangeForQuery(search, this.range);

        this.cafe
            .getDayEnds(query.from, query.to, search)
            .subscribe(
            {
                next:rows =>
                {
                    this.dayEnds = rows ?? [];
                    this.loading = false;
                    this.apply();
                },
                error:() =>
                {
                    this.dayEnds = [];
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
                ? this.dayEnds
                : this.dayEnds.filter(x => x.Status === this.selectedTab);

        this.totalRecords = matched.length;

        const posted = this.dayEnds.filter(x => x.Status === 'Posted');

        const sum = (pick: (x: CafeDayEnd) => number) => posted.reduce((a, x) => a + (Number(pick(x)) || 0), 0);

        this.summaryItems =
        [
            { label:'Day Ends', value:this.dayEnds.length },
            { label:'Posted', value:posted.length, tone:'ok' },
            { label:'Cancelled', value:this.dayEnds.length - posted.length, tone:'bad' },
            { label:'Disposed (Tk)', value:wsMoney(sum(x => x.DisposeAmount)), icon:'fas fa-trash-can', tone:'warn', share:false },
            { label:'Returned (Tk)', value:wsMoney(sum(x => x.ReturnAmount)), icon:'fas fa-truck-ramp-box', share:false }
        ];

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows =
            matched
                .slice(start, start + this.pageSize)
                .map(x => ({
                    ...x,
                    DateText:this.dayText(x.DayEndDate),
                    DisposeText:this.money(x.DisposeAmount),
                    ReturnText:this.money(x.ReturnAmount)
                }));

        this.cdr.detectChanges();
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

    qty(value: number): string
    {
        return Number(value) > 0 ? String(Math.round(Number(value) * 100) / 100) : '–';
    }

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'all';
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.loadList();
    }

    onRange(range: DateRange):
        void
    {
        this.range = range;
        this.currentPage = 1;
        this.loadList();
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

    add():
        void
    {
        this.router.navigate([`${BASE}/add`]);
    }

    view(row: any):
        void
    {
        this.router.navigate([`${BASE}/view`, row.PublicId]);
    }

    back():
        void
    {
        this.router.navigate([`${BASE}/list`]);
    }

    //===========================================================
    // Form : load
    //===========================================================

    private loadForm(id: string):
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.dayEnd = null;
        this.setup = null;
        this.cdr.detectChanges();

        forkJoin(
        {
            setup:id ? of(null) : this.cafe.getDayEndSetup(),
            nextNo:id ? of('') : this.cafe.getDayEndNextNo(),
            dayEnd:id ? this.cafe.getDayEnd(id) : of(null)
        })
        .subscribe(
        {
            next:data =>
            {
                this.setup = data.setup;
                this.nextNo = data.nextNo ?? '';
                this.dayEnd = data.dayEnd;
                this.clear();
                this.loading = false;
                this.cdr.detectChanges();
            },
            error:() =>
            {
                this.loading = false;
                this.loadFailed = true;
                this.cdr.detectChanges();
            }
        });
    }

    // nothing typed : every item stays in stock
    clear():
        void
    {
        this.remarks = '';
        this.disposeOn = false;

        this.lines =
            (this.setup?.Items ?? []).map(x => ({
                CafeItemId:x.CafeItemId,
                Code:x.Code,
                Name:x.Name,
                UnitName:x.UnitName,
                CategoryName:x.CategoryName,
                IsOneDayValidity:x.IsOneDayValidity,
                stock:Number(x.StockQuantity) || 0,
                value:Number(x.StockValue) || 0,
                returnable:Number(x.ReturnableQuantity) || 0,
                dispose:'',
                back:''
            }));

        this.cdr.detectChanges();
    }

    //===========================================================
    // Form : state
    //===========================================================

    get locked(): boolean
    {
        return this.mode === 'view';
    }

    get block(): string
    {
        return this.mode === 'add' ? (this.setup?.Block ?? '') : '';
    }

    get pageTitle(): string
    {
        return this.mode === 'add' ? 'New Day End' : 'View Day End';
    }

    get noText(): string
    {
        return this.dayEnd?.DayEndNo || this.nextNo || 'Given on Post';
    }

    get dateText(): string
    {
        return this.dayText(this.dayEnd?.DayEndDate || this.setup?.Today || '');
    }

    get centerName(): string
    {
        return this.dayEnd?.BranchName || this.setup?.BranchName || '';
    }

    get status(): string
    {
        return this.dayEnd?.Status ?? 'New';
    }

    get statusTone(): string
    {
        return this.status === 'Posted' ? 'ok' : this.status === 'Cancelled' ? 'danger' : 'info';
    }

    get canCancel(): boolean
    {
        return this.mode === 'view' && this.dayEnd?.Status === 'Posted';
    }

    amount(text: string): number
    {
        const value = Number(String(text ?? '').trim() || 0);

        return Number.isFinite(value) ? value : NaN;
    }

    stays(line: Line): string
    {
        const left = line.stock - (this.amount(line.dispose) || 0) - (this.amount(line.back) || 0);

        return String(Math.round(left * 100) / 100);
    }

    over(line: Line): boolean
    {
        return (this.amount(line.dispose) || 0) + (this.amount(line.back) || 0) > line.stock;
    }

    get disposeQty(): string
    {
        const total =
            this.dayEnd
                ? this.dayEnd.Lines.reduce((sum, x) => sum + (Number(x.DisposeQuantity) || 0), 0)
                : this.lines.reduce((sum, x) => sum + (this.amount(x.dispose) || 0), 0);

        return String(Math.round(total * 100) / 100);
    }

    get returnQty(): string
    {
        const total =
            this.dayEnd
                ? this.dayEnd.Lines.reduce((sum, x) => sum + (Number(x.ReturnQuantity) || 0), 0)
                : this.lines.reduce((sum, x) => sum + (this.amount(x.back) || 0), 0);

        return String(Math.round(total * 100) / 100);
    }

    get touched(): number
    {
        return this.lines.filter(x => (this.amount(x.dispose) || 0) > 0 || (this.amount(x.back) || 0) > 0).length;
    }

    //===========================================================
    // Form : events
    //===========================================================

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    onQty(line: Line, field: 'dispose' | 'back', event: Event):
        void
    {
        line[field] = (event.target as HTMLInputElement).value.replace(/[^0-9.]/g, '');
        this.cdr.detectChanges();
    }

    // ON : every One Day Validity item, the whole stock to Dispose.
    // OFF : those boxes are emptied again.
    disposeOn =
        false;

    onDisposeOneDay(on: boolean):
        void
    {
        this.disposeOn = !!on;

        for (const line of this.lines)
        {
            if (line.IsOneDayValidity)
            {
                line.dispose = this.disposeOn ? String(line.stock) : '';
                line.back = '';
            }
        }

        this.cdr.detectChanges();
    }

    get hasOneDay(): boolean
    {
        return this.lines.some(x => x.IsOneDayValidity);
    }

    //===========================================================
    // Post
    //===========================================================

    private problem(): string
    {
        if (this.block)
        {
            return this.block;
        }

        for (const line of this.lines)
        {
            const dispose = this.amount(line.dispose);

            const back = this.amount(line.back);

            if (Number.isNaN(dispose) || Number.isNaN(back) || Math.round(dispose * 100) !== dispose * 100 || Math.round(back * 100) !== back * 100)
            {
                return `${line.Name} : give quantities with up to 2 decimals.`;
            }

            if (dispose + back > line.stock)
            {
                return `${line.Name} : only ${line.stock} ${line.UnitName} in stock.`;
            }

            if (back > line.returnable)
            {
                return `${line.Name} : only ${line.returnable} ${line.UnitName} came from a purchase and can go back.`;
            }
        }

        if (this.touched === 0)
        {
            return 'Give a quantity to dispose or to return on at least one item.';
        }

        return '';
    }

    post():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        const problem = this.problem();

        if (problem)
        {
            this.toast.warning('Day End - Cafe', problem);
            return;
        }

        this.confirmDialog.open(
            'Post Day End',
            `Dispose ${this.disposeQty} and return ${this.returnQty} piece(s) of ${this.touched} item(s)? The stock goes out and the journal is posted at once.`,
            () => this.save(),
            'Post Day End',
            'Back',
            'primary');
    }

    private save():
        void
    {
        const body: any =
        {
            Remarks:this.remarks.trim(),
            Lines:
                this.lines
                    .filter(x => (this.amount(x.dispose) || 0) > 0 || (this.amount(x.back) || 0) > 0)
                    .map(x => ({
                        CafeItemId:x.CafeItemId,
                        DisposeQuantity:this.amount(x.dispose) || 0,
                        ReturnQuantity:this.amount(x.back) || 0
                    }))
        };

        this.isSaving = true;
        this.progress.show('Posting', 'Posting the day end...');

        this.cafe
            .saveDayEnd(body)
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Day End - Cafe', `${saved.DayEndNo} posted : disposed Tk ${wsMoney(saved.DisposeAmount)}, returned Tk ${wsMoney(saved.ReturnAmount)}.`);
                        void this.router.navigate([`${BASE}/list`]);
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error('Day End - Cafe', error?.error?.message ?? error?.error?.Message ?? 'The day end could not be posted.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Print (the A4 paper, in the Print Engine viewer)
    //===========================================================

    print():
        void
    {
        const id = this.dayEnd?.PublicId ?? '';

        if (!id)
        {
            return;
        }

        const problem = openCafePrint(this.router, 'cafe-day-end', id);

        if (problem)
        {
            this.toast.warning('Day End - Cafe', problem);
        }
    }

    //===========================================================
    // Cancel
    //===========================================================

    openCancel():
        void
    {
        this.cancelReason = '';
        this.cancelOpened = true;
        this.cdr.detectChanges();
    }

    closeCancel():
        void
    {
        this.cancelOpened = false;
        this.cdr.detectChanges();
    }

    onCancelReason(value: any):
        void
    {
        this.cancelReason = String(value ?? '');
    }

    confirmCancel():
        void
    {
        const dayEnd = this.dayEnd;

        if (!dayEnd || this.isSaving)
        {
            return;
        }

        if (!this.cancelReason.trim())
        {
            this.toast.warning('Cancel Day End', 'Give the reason.');
            return;
        }

        this.isSaving = true;
        this.progress.show('Cancelling', `Cancelling ${dayEnd.DayEndNo}...`);

        this.cafe
            .cancelDayEnd(dayEnd.PublicId, this.cancelReason.trim())
            .subscribe(
            {
                next:() =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.cancelOpened = false;
                        this.toast.success('Day End - Cafe', `${dayEnd.DayEndNo} cancelled : the stock is back.`);
                        this.startKey = '';
                        this.start();
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? error?.error?.Message ?? 'The day end could not be cancelled.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // History
    //===========================================================

    openHistory():
        void
    {
        this.ws
            .getHistory('service-cafe/day-end')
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
