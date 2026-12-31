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
import { PageToolbarComponent } from '../../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../shared/components/layout/page-canvas/page-canvas';
import { ControlTab, ControlTabsComponent } from '../../../../../shared/components/controls/control-tabs/control-tabs';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { DatepickerComponent } from '../../../../../shared/components/controls/datepicker/datepicker';
import { textToDate, dateToText } from '../../../../../shared/utils/date-text';
import { SearchBoxComponent } from '../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent } from '../../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../../shared/components/controls/pagination/pagination';
import { SummaryLineComponent, SummaryLineItem } from '../../../../../shared/components/layout/summary-line/summary-line';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    VAT_BOOKS,
    VatBookReport,
    VatBookService,
    vatBookDay
}
from './vat-book.service';

import { openVatBookPrint } from './vat-book.print';

//===============================================================
// Model
//===============================================================

interface Option
{
    label: string;
    value: any;
}

//===============================================================
// VAT books (VAT Management > VAT Books & Returns; owner
// 2027-01-01) : Purchase Book.
//
// One component for the books : the last part of the address
// tells which one. The server sends the columns and the rows as
// ready text; the page picks the type, the dates, the branch and
// a search text. Read only : nothing is added, changed or deleted
// here, so the list has no Delete, Restore or History.
//===============================================================

@Component(
{
    selector:'vat-book',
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
    templateUrl:'./vat-book.html',
    styleUrl:'./vat-book.css'
})
export class VatBookPage
implements OnInit
{
    private readonly service = inject(VatBookService);

    private readonly router = inject(Router);

    private readonly toast = inject(ToastService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    words =
        VAT_BOOKS['purchase-book'];

    tabItems:
        ControlTab[] = [];

    type =
        '';

    get tabId(): string
    {
        return this.type || 'ALL';
    }

    // (a book without tabs shows its period in their place)
    get periodText(): string
    {
        return this.from && this.to ? `${vatBookDay(this.from)} to ${vatBookDay(this.to)}` : '';
    }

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

    // The total of the whole list, pinned under the rows (owner
    // 2027-01-01)
    footerRows:
        any[] = [];

    summaryItems:
        SummaryLineItem[] = [];

    readonly asDate = textToDate;

    // The dates of the figures, as the server tells them (yyyy-MM-dd)
    from =
        '';

    to =
        '';

    // The dates asked ('' : the month of today)
    private askedFrom =
        '';

    private askedTo =
        '';

    // a search text is looked for in every period
    searched =
        false;

    canPrint =
        false;

    branchId:
        number | null = null;

    branchLocked =
        false;

    branchItems:
        Option[] = [];

    opening =
        true;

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

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase().split('?')[0];

        this.words =
            VAT_BOOKS[Object.keys(VAT_BOOKS).find(x => url.includes('/' + x)) ?? 'purchase-book'];

        this.tabItems =
            this.words.types.map(x => ({ id:x.id || 'ALL', label:x.label }));

        // (a book without an "All" tab opens on its first kind)
        this.type =
            this.words.types[0]?.id ?? '';

        this.load();
    }

    private get ask()
    {
        return {
            from:this.askedFrom,
            to:this.askedTo,
            type:this.type,
            branchId:this.branchId,
            opening:this.opening,
            text:this.searchText.trim()
        };
    }

    load():
        void
    {
        const run = ++this.run;

        this.loading = true;

        this.loadFailed = false;

        this.cdr.detectChanges();

        this.service
            .get(this.words.key, this.ask)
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

    private show(report: VatBookReport):
        void
    {
        this.from = (report.From ?? '').substring(0, 10);

        this.to = (report.To ?? '').substring(0, 10);

        this.searched = !!report.Searched;

        this.canPrint = !!report.CanPrint;

        this.branchLocked = !!report.BranchLocked;

        this.branchId = report.BranchId ?? null;

        this.branchItems = (report.Branches ?? []).map(x => ({ label:x.Name, value:x.Id }));

        const figures = report.Figures ?? [];

        // the main figure (the last one) comes first
        this.summaryItems =
            figures.length === 0
                ? []
                : [
                    { label:figures[figures.length - 1].Label, value:figures[figures.length - 1].Value, icon:'fas fa-percent' },
                    ...figures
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
                            // a return or a cancel reads red
                            toneField:'tone',
                            ...(sub ? { subField:'s' + i } : {}),
                            own:(x.Under ?? -1) < 0
                        };
                    })
                    .filter(x => x.own)
                    .map(({ own, ...x }) => x as ListTableColumn)
            ];

        const minus = new Set<number>(report.Minus ?? []);

        const totals = report.Totals ?? [];

        const foot: Record<string, any> = { grand:true };

        totals.forEach((value, i) => foot['c' + i] = value ?? '');

        this.footerRows =
            totals.some(x => !!x) && (report.Rows ?? []).length > 0 ? [foot] : [];

        this.all =
            (report.Rows ?? []).map((cells, n) =>
            {
                const row: Record<string, any> = {};

                row['_id'] = n + 1;

                row['tone'] = minus.has(n) ? 'danger' : '';

                // a date reads 10-Jan-2026
                cells.forEach((value, i) => row['c' + i] = /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? vatBookDay(value) : value);

                columns.forEach((x, i) =>
                {
                    const under = x.Under ?? -1;

                    if (under >= 0 && row['c' + i])
                    {
                        row['s' + under] = row['s' + under] ? `${row['s' + under]}  |  ${row['c' + i]}` : row['c' + i];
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

    onTab(id: string):
        void
    {
        const type = id === 'ALL' ? '' : id;

        if (type === this.type)
        {
            return;
        }

        this.type = type;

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

    // A cleared date goes back to the month of today
    onFrom(date: Date | null):
        void
    {
        this.askedFrom = date ? dateToText(date) : '';

        if (!this.askedTo)
        {
            this.askedTo = date ? this.to : '';
        }

        this.load();
    }

    onTo(date: Date | null):
        void
    {
        this.askedTo = date ? dateToText(date) : '';

        if (!this.askedFrom)
        {
            this.askedFrom = date ? this.from : '';
        }

        this.load();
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

    onOpening(value: boolean):
        void
    {
        this.opening = !!value;

        this.load();
    }

    // The paper shows what the page shows
    print():
        void
    {
        const problem =
            openVatBookPrint(this.router, this.words.key, { ...this.ask, from:this.from, to:this.to });

        if (problem)
        {
            this.toast.error('Print', problem);
        }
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
}
