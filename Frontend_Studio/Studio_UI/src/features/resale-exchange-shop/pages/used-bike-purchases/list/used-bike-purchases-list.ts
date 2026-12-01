//===============================================================
// Purchase - Used Bikes : the list (hand-written; owner
// 2026-11-28)
//
// Resale & Exchange > Sales & Purchase Operation. The purchases
// of the working branch : Draft / Posted. Add, View, Edit open
// the purchase page; Post is on the View page (owner : not a row
// action). A posted purchase prints its Purchase Invoice.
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
    ActivatedRoute,
    Router
}
from '@angular/router';

import
{
    UsedBikePurchaseRow
}
from '../../../models/used-bike-purchases.model';

import
{
    UsedBikePurchasesService
}
from '../../../services/used-bike-purchases.service';

import
{
    openResalePurchaseInvoicePrint
}
from '../../../print/resale-purchase-invoice.print';

import
{
    PageHeaderComponent
}
from '../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    SearchBoxComponent
}
from '../../../../../shared/components/utilities/search-box/search-box';

import
{
    CommandCenterComponent
}
from '../../../../../shared/components/utilities/command-center/command-center';

import
{
    ListTableComponent,
    ListTableColumn,
    ListTableRowAction,
    ListTableRowActionEvent
}
from '../../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent
}
from '../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../shared/components/controls/pagination/pagination';

import
{
    HistoryDrawerComponent
}
from '../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    ProgressDialogComponent
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    DateRange,
    DateRangeComponent,
    currentMonthRange,
    inDateRange
}
from '../../../../../shared/components/controls/date-range/date-range';

import
{
    ProgressDialogService
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    ProgressRunner
}
from '../../../../../shared/components/utilities/progress-dialog/progress-runner';

import
{
    ConfirmDialogComponent
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../../shared/components/utilities/toast/toast';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../shared/components/controls/control-tabs/control-tabs';

import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';



//===============================================================
// Row with display texts
//===============================================================

type PurchaseRow =
    UsedBikePurchaseRow
    &
    {
        DateText:string;
        BikesText:string;
        BikesSub:string;
        TotalText:string;

        // 'danger' on a cancelled purchase : the status is red
        StatusTone:string;
        ExchangeText:string;
    };

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Whole taka (owner : no paisa)
const taka =
    (value: number): string =>
        Math.round(Number(value) || 0).toLocaleString('en-IN');


@Component(
{
    selector:'used-bike-purchases-list',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        SummaryLineComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        DateRangeComponent
    ],

    templateUrl:'./used-bike-purchases-list.html',

    // The look of the Sales - Used Bikes list
    styleUrl:'../../used-bike-sales/list/used-bike-sales-list.css'
})
export class UsedBikePurchasesList
    implements OnInit
{
    private readonly service =
        inject(UsedBikePurchasesService);

    private readonly toast =
        inject(ToastService);

    private readonly confirm =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    loading = false;

    loadFailed = false;

    rows: PurchaseRow[] = [];

    filteredRows: PurchaseRow[] = [];

    pagedRows: PurchaseRow[] = [];

    searchText = '';

    // Date range (owner 2026-12-01) : the list opens on the current
    // month; a search looks in all dates; open work always shows
    dateFrom: Date | null = currentMonthRange().from;

    dateTo: Date | null = currentMonthRange().to;

    statusFilter = 'all';

    currentPage = 1;

    pageSize = 10;

    readonly tabs: ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'draft', label:'Draft' },
        { id:'posted', label:'Posted' },
        { id:'cancelled', label:'Cancelled' }
    ];

    // One tab (the page); the statuses sit in a dropdown on the right
    readonly pageTabs: ControlTab[] = [{ id:'list', label:'Used Bike Purchases' }];

    readonly statusFilterItems = this.tabs.map(x => ({ label:x.id === 'all' ? 'All Statuses' : x.label, value:x.id }));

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

    readonly columns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Invoice No', field:'PurchaseNo', subField:'DateText', width:'210px', align:'left', sortable:true },
        { header:'Customer', field:'CustomerName', subField:'CustomerPhone', width:'230px', align:'left', sortable:true },
        { header:'Bikes', field:'BikesText', subField:'BikesSub', width:'280px', align:'left', sortable:true, priority:2 },
        { header:'Total (Tk)', field:'TotalText', width:'125px', align:'right', sortable:true },
        { header:'Status', field:'Status', width:'90px', align:'center', sortable:true, toneField:'StatusTone' },
        { header:'Exchanged On', field:'ExchangeInvoiceNo', subField:'ExchangeText', width:'200px', align:'left', sortable:true, priority:3 },
        { header:'Actions', field:'actions', type:'actions', width:'180px', align:'center' }
    ];

    readonly rowActions: ListTableRowAction[] =
    [
        { key:'view', icon:'fas fa-eye', title:'View the purchase', tone:'default' },
        { key:'edit', icon:'fas fa-pen', title:'Edit the draft', tone:'primary', visible:(r: PurchaseRow) => r.Status === 'Draft' },
        { key:'delete', icon:'fa-regular fa-trash-can', title:'Delete the draft', tone:'danger', visible:(r: PurchaseRow) => r.Status === 'Draft' },
        { key:'print', icon:'fas fa-print', title:'Print Purchase Invoice', tone:'default', visible:(r: PurchaseRow) => r.Status === 'Posted' },
        { key:'history', icon:'fas fa-clock-rotate-left', title:'History', tone:'default' }
    ];

    readonly tableActions =
        { view:false, edit:false, delete:false };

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
        // (the purchase page comes back here with what it did)
        const notice =
            String(history.state?.ubpNotice ?? '');

        if (notice)
        {
            setTimeout(() => this.toast.success('Purchase - Used Bikes', notice));
        }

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
            .getPage()
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.loading = false;

                        // Core business rule : the branch does not run
                        // Resale & Exchange (told once per load)
                        if (page.BlockMessage)
                        {
                            this.toast.warning('Purchase - Used Bikes', page.BlockMessage);
                        }

                        this.rows =
                            page.Purchases.map
                            (
                                x =>
                                ({
                                    ...x,
                                    DateText:this.dateText(x.PurchaseDate),
                                    BikesText:
                                        x.Lines.length === 1
                                            ? x.Lines[0].ProductName
                                            : `${x.Lines.length} bikes`,
                                    BikesSub:
                                        x.Lines.map(l => l.ChassisNo).join(', '),
                                    TotalText:taka(x.TotalAmount),
                                    StatusTone:x.Status === 'Cancelled' ? 'danger' : '',
                                    ExchangeText:
                                        x.ExchangeInvoiceNo
                                            ? `Used Tk ${taka(x.ExchangeAmount)}` + (x.TotalAmount > x.ExchangeAmount ? ` · left Tk ${taka(x.TotalAmount - x.ExchangeAmount)}` : '')
                                            : ''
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

                        this.toast.error('Load Failed', this.errorText(error, 'The purchases could not be loaded.'));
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

        const tab: Record<string, (x: PurchaseRow) => boolean> =
        {
            all:() => true,
            draft:x => x.Status === 'Draft',
            posted:x => x.Status === 'Posted',
            cancelled:x => x.Status === 'Cancelled'
        };

        const range = { from:this.dateFrom, to:this.dateTo };

        this.filteredRows =
            this.rows
                .filter(tab[this.statusFilter] ?? tab['all'])
                // (a draft is open work : it shows whatever its date)
                .filter(x => !!text || x.Status === 'Draft' || inDateRange(x.PurchaseDate, range))
                .filter
                (
                    x =>
                        !text
                        ||
                        [
                            x.PurchaseNo,
                            x.CustomerName,
                            x.CustomerCode,
                            x.CustomerPhone,
                            ...x.Lines.flatMap(l => [l.ChassisNo, l.EngineNo, l.ProductName, l.RegistrationNo])
                        ]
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

    onRangeChange(range: DateRange): void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
        this.currentPage = 1;
        this.applyFilters();
    }

    onTabChange(value: string): void
    {
        this.statusFilter = String(value || 'all');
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
            TotalText:'TotalAmount',
            BikesText:'BikeCount'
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

    onRowAction(event: ListTableRowActionEvent): void
    {
        const row = event.row as PurchaseRow;

        switch (event.key)
        {
            case 'view':
                void this.router.navigate(['../view', row.UsedBikePurchaseId], { relativeTo:this.route });
                break;

            case 'edit':
                void this.router.navigate(['../edit', row.UsedBikePurchaseId], { relativeTo:this.route });
                break;

            case 'delete':
                this.remove(row);
                break;

            case 'print':
                this.printInvoice(row.UsedBikePurchaseId);
                break;

            case 'history':
                this.showHistory(row);
                break;
        }
    }

    //===========================================================
    // Print : the Purchase Invoice of a posted purchase (Print
    // Engine, a new tab)
    //===========================================================

    printInvoice(purchaseId: number): void
    {
        const blocked =
            openResalePurchaseInvoicePrint(this.router, purchaseId);

        if (blocked)
        {
            this.toast.warning('Print', blocked);
        }
    }

    //===========================================================
    // A new purchase : its own page
    //===========================================================

    add(): void
    {
        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    //===========================================================
    // Delete a draft
    //===========================================================

    private remove(row: PurchaseRow): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.confirm.open(
            'Delete Purchase',
            `Delete the draft purchase ${row.PurchaseNo} from ${row.CustomerName}?`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Deleting Purchase',
                                `Please wait while ${row.PurchaseNo} is deleted...`,
                                'Draft deleted.',
                                this.service.remove(row.UsedBikePurchaseId) as any)
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        this.toast.success('Delete Purchase', `${row.PurchaseNo} : draft deleted.`);
                                        this.load();
                                    },

                                error:
                                    error =>
                                        this.toast.error('Delete Purchase Failed', this.errorText(error, 'The purchase could not be deleted.'))
                            }));
            },
            'Delete',
            'Close',
            'danger' as any
        );
    }

    //===========================================================
    // History
    //===========================================================

    historyOpened = false;

    historyTitle = '';

    historyItems: any[] = [];

    private showHistory(row: PurchaseRow): void
    {
        this.service
            .getHistory(row.UsedBikePurchaseId)
            .subscribe
            ({
                next:
                    (response: any[]) =>
                    {
                        this.historyTitle = `${row.PurchaseNo} · History`;

                        this.historyItems =
                            (response ?? []).map
                            (
                                h =>
                                ({
                                    title:h.activityTitle ?? h.ActivityTitle,
                                    description:h.activityDescription ?? h.ActivityDescription,
                                    user:h.performedByName ?? h.PerformedByName ?? 'System',
                                    dateTime:new Date(h.performedDate ?? h.PerformedDate).toLocaleString(),
                                    badge:h.activityType ?? h.ActivityType
                                })
                            );

                        this.historyOpened = true;
                        this.cdr.detectChanges();
                    },

                error:
                    () => this.toast.error('History', 'The history could not be loaded.')
            });
    }

    closeHistory(): void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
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
        const posted = this.rows.filter(x => x.Status === 'Posted');

        const v: string[] =
        [
            String(posted.length),
            String(this.rows.filter(x => x.Status === 'Draft').length),
            String(posted.reduce((sum, x) => sum + x.BikeCount, 0)),
            taka(posted.reduce((sum, x) => sum + x.TotalAmount, 0))
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Posted', value:v[0], tone:'' },
                    { label:'Drafts', value:v[1], tone:'warn' },
                    { label:'Bikes bought', value:v[2], tone:'' },
                    { label:'Purchases', value:v[3], tone:'ok' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
