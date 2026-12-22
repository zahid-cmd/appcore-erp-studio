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

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { textToDate, dateToText } from '../../../../shared/utils/date-text';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { SummaryLineComponent, SummaryLineItem } from '../../../../shared/components/layout/summary-line/summary-line';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';

import
{
    PARTY_DUES,
    PartyDuesColumn,
    PartyDuesFigure,
    PartyDuesReport,
    PartyDuesService,
    partyDuesDay
}
from './party-dues.service';

export { partyDuesDay };

import { openPartyDuesPrint } from './party-dues.print';


//===============================================================
// Model
//===============================================================

interface Option
{
    label: string;
    value: any;
}


//===============================================================
// Receivable Against Sales / Accounts Payable (Accounts & Finance
// > Accounting Registers; owner 2026-12-09)
//
// One component for the two pages. The server sends the columns
// and the rows as ready text; the page picks the tab, the branch,
// the type and a search text, and shows them. Read-only.
//===============================================================

@Component(
{
    selector:'party-dues',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        DatepickerComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        SummaryLineComponent,
        ToastComponent
    ],
    templateUrl:'./party-dues.html',
    styleUrl:'./party-dues.css'
})
export class PartyDuesPage
implements OnInit
{
    private readonly service = inject(PartyDuesService);

    private readonly router = inject(Router);

    private readonly toast = inject(ToastService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    words =
        PARTY_DUES['receivable-against-sales'];

    view =
        'invoice';

    // The tabs of the page, for the shared tab control
    tabItems:
        ControlTab[] = [];

    loading =
        false;

    loadFailed =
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
        // room for the small second line of a cell
        rowHeight:38,
        headerHeight:36,
        footerHeight:56
    };

    readonly listActions =
        { view:false, edit:false, delete:false };

    columns:
        ListTableColumn[] = [];

    private all:
        any[] = [];

    rows:
        any[] = [];

    figures:
        PartyDuesFigure[] = [];

    // The same figures as the summary line under the list (owner
    // 2026-12-23 : no card beside the list). The total comes first.
    summaryItems:
        SummaryLineItem[] = [];

    // Party tabs : the bills of the row that is open (a click on
    // the row opens / closes them)
    detailColumns:
        PartyDuesColumn[] = [];

    openId:
        number | null = null;

    detailData:
        { rows: string[][] } = { rows:[] };

    get hasDetails(): boolean
    {
        return this.detailColumns.length > 0;
    }

    readonly asDate = textToDate;

    // The day of the figures, as the server tells it (yyyy-MM-dd)
    asOn =
        '';

    // The back date asked ('' : today)
    private asked =
        '';

    canPrint =
        false;

    branchId:
        number | null = null;

    branchLocked =
        false;

    branchItems:
        Option[] = [];

    type =
        '';

    typeItems:
        Option[] = [];

    searchText =
        '';

    private searchTimer:
        any = null;

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    // The last load asked for : an older answer is dropped
    private run =
        0;

    get tab()
    {
        return this.words.tabs.find(x => x.view === this.view) ?? this.words.tabs[0];
    }

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase().split('?')[0];

        this.words =
            PARTY_DUES[Object.keys(PARTY_DUES).find(x => url.includes('/' + x)) ?? 'receivable-against-sales'];

        this.view =
            this.words.tabs[0].view;

        this.tabItems =
            this.words.tabs.map(x => ({ id:x.view, label:x.label }));

        this.load();
    }

    load():
        void
    {
        const run = ++this.run;

        this.loading = true;

        this.loadFailed = false;

        this.cdr.detectChanges();

        this.service
            .get(this.words.key, this.view, this.branchId, this.tab.typed ? this.type : '', this.searchText.trim(), this.asked)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:report =>
                {
                    if (run !== this.run)
                    {
                        return;
                    }

                    this.loading = false;

                    this.show(report);
                },
                error:error =>
                {
                    if (run !== this.run)
                    {
                        return;
                    }

                    this.loading = false;

                    this.loadFailed = true;

                    this.toast.error('Error', error?.error?.message ?? `${this.words.title} could not be loaded.`);

                    this.cdr.detectChanges();
                }
            });
    }

    private show(report: PartyDuesReport):
        void
    {
        this.asOn = (report.AsOn ?? '').substring(0, 10);

        this.canPrint = !!report.CanPrint;

        this.branchLocked = !!report.BranchLocked;

        this.branchId = report.BranchId ?? null;

        this.branchItems = (report.Branches ?? []).map(x => ({ label:x.Name, value:x.Id }));

        this.typeItems = (report.Types ?? []).map(x => ({ label:x.Label, value:x.Value }));

        this.figures = report.Figures ?? [];

        this.summaryItems =
            this.figures.length === 0
                ? []
                : [
                    { label:this.figures[this.figures.length - 1].Label, value:this.figures[this.figures.length - 1].Value, icon:'fas fa-sack-dollar' },
                    ...this.figures
                        .slice(0, -1)
                        .map(x => ({ label:x.Label, value:x.Value, share:false } as SummaryLineItem))
                ];

        const columns = report.Columns ?? [];

        this.columns =
            [
                { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
                // a column "under" another one is its small second line
                ...columns
                    .map((x, i) =>
                    {
                        const sub = columns.some(y => (y.Under ?? -1) === i);

                        return {
                            header:x.Header,
                            field:'c' + i,
                            width:x.Width,
                            align:x.Align,
                            // party tabs : the name opens the bills
                            ...(i === 0 && (report.DetailColumns ?? []).length > 0 ? { link:true, linkSub:true, linkTitle:'Show / hide the bills' } : {}),
                            ...(sub ? { subField:'s' + i } : {}),
                            own:(x.Under ?? -1) < 0
                        };
                    })
                    .filter(x => x.own)
                    .map(({ own, ...x }) => x as ListTableColumn)
            ];

        this.detailColumns = report.DetailColumns ?? [];

        this.openId = null;

        this.detailData = { rows:[] };

        this.all =
            (report.Rows ?? []).map((cells, n) =>
            {
                const row: Record<string, any> = {};

                row['_id'] = n + 1;

                row['_bills'] =
                    ((report.Details ?? [])[n] ?? [])
                        .map(bill => bill.map(value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? partyDuesDay(value) : value));

                // a date reads 10-Jan-2026
                cells.forEach((value, i) => row['c' + i] = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? partyDuesDay(value) : value);

                columns.forEach((x, i) =>
                {
                    const under = x.Under ?? -1;

                    if (under >= 0 && row['c' + i])
                    {
                        row['s' + under] = row['s' + under] ? `${row['s' + under]}  ||  ${row['c' + i]}` : row['c' + i];
                    }
                });

                return row;
            });

        this.currentPage = 1;

        this.apply();
    }

    private apply():
        void
    {
        this.totalRecords = this.all.length;

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = this.all.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    // Party tabs : a click on the row (or on the name) opens its
    // bills under it; a second click closes them
    onRow(row: any):
        void
    {
        if (!this.hasDetails || !row)
        {
            return;
        }

        if (this.openId === row['_id'])
        {
            this.openId = null;

            this.detailData = { rows:[] };
        }
        else
        {
            this.openId = row['_id'];

            this.detailData = { rows:row['_bills'] ?? [] };
        }

        this.cdr.detectChanges();
    }

    onTab(view: string):
        void
    {
        if (view === this.view)
        {
            return;
        }

        this.view = view;

        this.load();
    }

    // The search goes to the server (a moment after typing)
    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';

        clearTimeout(this.searchTimer);

        this.searchTimer = setTimeout(() => this.load(), 500);
    }

    onBranch(value: any):
        void
    {
        if (this.branchLocked)
        {
            return;
        }

        this.branchId = value ? Number(value) : null;

        this.load();
    }

    // A back date : the dues as they stood on that day. Cleared :
    // today.
    onAsOn(date: Date | null):
        void
    {
        this.asked = date ? dateToText(date) : '';

        this.load();
    }

    onType(value: any):
        void
    {
        this.type = value ? String(value) : '';

        this.load();
    }

    // The paper shows what the page shows : the same tab, branch,
    // type and search
    print():
        void
    {
        const problem =
            openPartyDuesPrint(this.router, this.words.key, this.view, this.branchId, this.tab.typed ? this.type : '', this.asked, this.searchText.trim());

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    onPageChange(page: number):
        void
    {
        this.currentPage = page;

        this.openId = null;

        this.apply();
    }

    onPageSizeChange(size: number):
        void
    {
        this.pageSize = size;

        this.currentPage = 1;

        this.apply();
    }
}
