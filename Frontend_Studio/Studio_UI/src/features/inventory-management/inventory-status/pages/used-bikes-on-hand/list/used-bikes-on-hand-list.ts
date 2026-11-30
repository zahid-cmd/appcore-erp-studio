//===============================================================
// Used Bikes On Hand : read-only list (hand-written page; owner
// 2026-11-27)
//
// Registered bikes taken back from In-House EMI customers on a
// Sales Return - MB. They are kept apart from the regular stock.
// This page is in the sidebar only while the Resale & Exchange
// Shop module is OFF for the company : the bikes still land here,
// but nothing can be done with them (no costs, no price, no sale).
// With the module on, the same bikes are worked on in that module.
//===============================================================

//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    OnInit,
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
    HttpErrorResponse
}
from '@angular/common/http';

import
{
    RouterLink
}
from '@angular/router';

import
{
    UsedBikeRow
}
from '../../../../../resale-exchange-shop/models/used-bikes.model';

import
{
    UsedBikesService
}
from '../../../../../resale-exchange-shop/services/used-bikes.service';

import
{
    MODULE_KEYS,
    ModuleSwitchService
}
from '../../../../../../core/shell/module-switch.service';

import
{
    PageHeaderComponent
}
from '../../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    SearchBoxComponent
}
from '../../../../../../shared/components/utilities/search-box/search-box';

import
{
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

import
{
    ListTableComponent,
    ListTableColumn
}
from '../../../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent
}
from '../../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../../shared/components/controls/pagination/pagination';

import
{
    ToastService
}
from '../../../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../../../shared/components/utilities/toast/toast';


//===============================================================
// Row with display texts
//===============================================================

type BikeRow =
    UsedBikeRow
    &
    {
        DateText:string;
        BikeSub:string;
        TakeBackText:string;
        TotalText:string;
    };

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Whole taka (owner : no paisa)
const taka =
    (value: number): string =>
        Math.round(Number(value) || 0).toLocaleString('en-IN');

@Component(
{
    selector:'used-bikes-on-hand-list',
    standalone:true,
    imports:
    [
        CommonModule,
        RouterLink,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        SummaryLineComponent,
        ToastComponent
    ],
    templateUrl:'./used-bikes-on-hand-list.html',
    styleUrl:'./used-bikes-on-hand-list.css'
})
export class UsedBikesOnHandList
    implements OnInit
{
    private readonly service =
        inject(UsedBikesService);

    private readonly modules =
        inject(ModuleSwitchService);

    private readonly toast =
        inject(ToastService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    loading = false;

    loadFailed = false;

    rows: BikeRow[] = [];

    filteredRows: BikeRow[] = [];

    pagedRows: BikeRow[] = [];

    searchText = '';

    currentPage = 1;

    pageSize = 10;

    readonly canvasConfig: PageCanvasConfig =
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

    // Read only : no actions column
    readonly columns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Chassis No', field:'ChassisNo', subField:'BikeSub', width:'230px', align:'left', sortable:true },
        { header:'Model', field:'ProductName', width:'260px', align:'left', sortable:true },
        { header:'Taken Back From', field:'CustomerName', subField:'TakeBackReturnNo', width:'240px', align:'left', sortable:true },
        { header:'Date', field:'DateText', width:'120px', align:'center', sortable:true, priority:2 },
        { header:'Take-back (Tk)', field:'TakeBackText', width:'140px', align:'right', sortable:true },
        { header:'Stock Value (Tk)', field:'TotalText', width:'150px', align:'right', sortable:true }
    ];

    readonly tableActions =
        { view:false, edit:false, delete:false };

    // The module is on : these bikes are worked on there
    get moduleOn(): boolean
    {
        return this.modules.isOn(MODULE_KEYS.resaleExchange);
    }

    //===========================================================
    // Helpers
    //===========================================================

    private dateText(value: string): string
    {
        if (!/^\d{4}-\d{2}-\d{2}/.test(value || ''))
        {
            return value ? value : '-';
        }

        return `${value.substring(8, 10)}-${MONTHS[Number(value.substring(5, 7)) - 1]}-${value.substring(0, 4)}`;
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message
            || (typeof e?.error === 'string' ? e.error : '')
            || fallback;
    }

    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        this.load();
    }

    refresh(): void
    {
        this.load();
    }

    private load(): void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .getPage(false, true)
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.loading = false;

                        this.rows =
                            page.Bikes.map
                            (
                                x =>
                                ({
                                    ...x,
                                    DateText:this.dateText(x.TakeBackDate),
                                    BikeSub:[x.EngineNo ? `Engine ${x.EngineNo}` : '', x.BranchName].filter(v => v.length > 0).join(' · '),
                                    TakeBackText:taka(x.TakeBackValue),
                                    TotalText:taka(x.TotalCost)
                                })
                            );

                        this.applyFilters();
                    },
                error:
                    error =>
                    {
                        this.loading = false;
                        this.loadFailed = true;
                        this.applyFilters();
                        this.toast.error('Load Failed', this.errorText(error, 'The used bikes could not be loaded.'));
                    }
            });
    }

    //===========================================================
    // Filters, paging, sort
    //===========================================================

    get totalRecords(): number
    {
        return this.filteredRows.length;
    }

    private applyFilters(): void
    {
        const text = this.searchText.trim().toLowerCase();

        this.filteredRows =
            this.rows.filter
            (
                x =>
                    !text
                    ||
                    [x.ChassisNo, x.EngineNo, x.ProductName, x.ProductCode, x.CustomerName, x.TakeBackReturnNo, x.BranchName]
                        .some(v => String(v ?? '').toLowerCase().includes(text))
            );

        const pages = Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        this.paginate();
    }

    private paginate(): void
    {
        const start = (this.currentPage - 1) * this.pageSize;

        this.pagedRows = this.filteredRows.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onSearch(text: string): void
    {
        this.searchText = text ?? '';
        this.currentPage = 1;
        this.applyFilters();
    }

    onPageChange(page: number): void
    {
        this.currentPage = page;
        this.paginate();
    }

    onPageSizeChange(size: number): void
    {
        this.pageSize = size;
        this.currentPage = 1;
        this.paginate();
    }

    onSort(event: { field:string; direction:'asc' | 'desc' }): void
    {
        const raw: Record<string, string> =
        {
            DateText:'TakeBackDate',
            TakeBackText:'TakeBackValue',
            TotalText:'TotalCost'
        };

        const field = raw[event.field] ?? event.field;

        const direction = event.direction === 'asc' ? 1 : -1;

        this.filteredRows =
            [...this.filteredRows].sort
            (
                (a: any, b: any) =>
                    typeof a[field] === 'number' && typeof b[field] === 'number'
                        ? (a[field] - b[field]) * direction
                        : String(a[field] ?? '').localeCompare(String(b[field] ?? ''), undefined, { numeric:true }) * direction
            );

        this.paginate();
    }

    //===========================================================
    // Summary Line items (cached, so the binding keeps its reference)
    //===========================================================

    private summaryCache:
        { key:string; items:{ label:string; value:string; tone:'' | 'ok' | 'bad' | 'warn' }[] } =
        { key:'', items:[] };

    get summaryItems():
        { label:string; value:string; tone:'' | 'ok' | 'bad' | 'warn' }[]
    {
        const v: string[] =
        [
            String(this.rows.length),
            taka(this.rows.reduce((sum, x) => sum + x.TotalCost, 0))
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Bikes', value:v[0], tone:'' },
                    { label:'Stock value', value:v[1], tone:'' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
