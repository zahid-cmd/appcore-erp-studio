//===============================================================
// Used Bike Sales : list (hand-written page; owner 2026-11-26).
// A sale is made, changed and viewed on its own page (the form folder :
// 2026-11-27)
//
// One used bike per sale. Draft -> Posted. Whole taka, no VAT.
// Received now goes to a cash / bank account; the rest stays as
// the customer's due. After posting, the ownership transfer to
// the buyer is marked done here.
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
    ActivatedRoute,
    Router
}
from '@angular/router';


import
{
    UsedBikeAccount,
    UsedBikeSaleBike,
    UsedBikeSaleCustomer,
    UsedBikeSaleRow
}
from '../../../models/used-bikes.model';

import
{
    UsedBikeSalesService
}
from '../../../services/used-bikes.service';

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
    openResaleSalesInvoicePrint
}
from '../../../print/resale-sales-invoice.print';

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

type SaleRow =
    UsedBikeSaleRow
    &
    {
        NoText:string;
        DateText:string;
        PriceText:string;
        ReceivedText:string;
        DueText:string;

        // 'danger' while the sale has a due : the figure is red
        DueTone:string;

        // 'danger' on a cancelled sale : the status is red
        StatusTone:string;
        TransferText:string;
    };

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Whole taka (owner : no paisa)
const taka =
    (value: number): string =>
        Math.round(Number(value) || 0).toLocaleString('en-IN');

const two =
    (value: number): string =>
        String(value).padStart(2, '0');

const isoOf =
    (date: Date): string =>
        `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

const dateOf =
    (iso: string): Date =>
        /^\d{4}-\d{2}-\d{2}/.test(iso || '')
            ? new Date(Number(iso.substring(0, 4)), Number(iso.substring(5, 7)) - 1, Number(iso.substring(8, 10)))
            : new Date();

@Component(
{
    selector:'used-bike-sales-list',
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
    templateUrl:'./used-bike-sales-list.html',
    styleUrl:'./used-bike-sales-list.css'
})
export class UsedBikeSalesList
    implements OnInit
{
    private readonly service =
        inject(UsedBikeSalesService);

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

    rows: SaleRow[] = [];

    bikes: UsedBikeSaleBike[] = [];

    customers: UsedBikeSaleCustomer[] = [];

    accounts: UsedBikeAccount[] = [];

    today = '';

    filteredRows: SaleRow[] = [];

    pagedRows: SaleRow[] = [];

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
        { id:'transfer', label:'Transfer Pending' },
        { id:'cancelled', label:'Cancelled' }
    ];

    // One tab (the page); the statuses sit in a dropdown on the right
    readonly pageTabs: ControlTab[] = [{ id:'list', label:'Used Bike Sales' }];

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
        { header:'Invoice No', field:'NoText', subField:'DateText', width:'200px', align:'left', sortable:true },
        { header:'Chassis No', field:'ChassisNo', subField:'ProductName', width:'230px', align:'left', sortable:true },
        { header:'Customer', field:'CustomerName', subField:'CustomerPhone', width:'220px', align:'left', sortable:true },
        { header:'Price (Tk)', field:'PriceText', width:'115px', align:'right', sortable:true },
        { header:'Received (Tk)', field:'ReceivedText', width:'120px', align:'right', sortable:true, priority:2 },
        { header:'Due (Tk)', field:'DueText', width:'110px', align:'right', sortable:true, toneField:'DueTone' },
        { header:'Status', field:'Status', width:'90px', align:'center', sortable:true, toneField:'StatusTone' },
        { header:'Transfer', field:'TransferText', width:'100px', align:'center', sortable:true, priority:3 },
        { header:'Actions', field:'actions', type:'actions', width:'200px', align:'center' }

    ];

    readonly rowActions: ListTableRowAction[] =
    [
        { key:'view', icon:'fas fa-eye', title:'View the sale', tone:'default' },
        { key:'edit', icon:'fas fa-pen', title:'Edit the draft', tone:'primary', visible:(r: SaleRow) => r.Status === 'Draft' },

        { key:'delete', icon:'fa-regular fa-trash-can', title:'Delete the draft', tone:'danger', visible:(r: SaleRow) => r.Status === 'Draft' },
        { key:'print', icon:'fas fa-print', title:'Print Sales Invoice', tone:'default', visible:(r: SaleRow) => r.Status === 'Posted' },
        { key:'transfer', icon:'fas fa-id-card', title:'Ownership transfer to the buyer is done', tone:'primary', visible:(r: SaleRow) => r.Status === 'Posted' && r.TransferStatus !== 'Done' },
        { key:'history', icon:'fas fa-clock-rotate-left', title:'History', tone:'default' }
    ];

    readonly tableActions =
        { view:false, edit:false, delete:false };

    //===========================================================
    // Helpers
    //===========================================================

    money(value: number): string
    {
        return taka(value);
    }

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
        // (the sale page comes back here with what it did)
        const notice =
            String(history.state?.ubsNotice ?? '');

        if (notice)
        {
            setTimeout(() => this.toast.success('Used Bike Sales', notice));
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

                        this.bikes = page.Bikes;
                        this.customers = page.Customers;
                        this.accounts = page.Accounts;
                        this.today = page.Today;

                        // Core business rule : the branch does not run
                        // Resale & Exchange (told once per load)
                        if (page.BlockMessage)
                        {
                            this.toast.warning('Used Bike Sales', page.BlockMessage);
                        }

                        this.rows =
                            page.Sales.map
                            (
                                x =>
                                ({
                                    ...x,
                                    NoText:x.SaleNo || '(draft)',
                                    DateText:this.dateText(x.SaleDate),
                                    PriceText:taka(x.SalePrice),
                                    ReceivedText:taka(x.ReceivedAmount),
                                    DueText:x.DueAmount > 0 ? taka(x.DueAmount) : '-',
                                    DueTone:x.DueAmount > 0 ? 'danger' : '',
                                    StatusTone:x.Status === 'Cancelled' ? 'danger' : '',
                                    TransferText:x.Status === 'Posted' ? x.TransferStatus : '-'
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
                        this.toast.error('Load Failed', this.errorText(error, 'The used bike sales could not be loaded.'));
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

        const tab: Record<string, (x: SaleRow) => boolean> =
        {
            all:() => true,
            draft:x => x.Status === 'Draft',
            posted:x => x.Status === 'Posted',
            transfer:x => x.Status === 'Posted' && x.TransferStatus !== 'Done',
            cancelled:x => x.Status === 'Cancelled'
        };

        const range = { from:this.dateFrom, to:this.dateTo };

        // (open work shows whatever its date : a draft, and a sold
        // bike whose ownership transfer is not done)
        const open =
            (x: SaleRow) =>
                x.Status === 'Draft'
                ||
                (x.Status === 'Posted' && x.TransferStatus !== 'Done');

        this.filteredRows =
            this.rows
                .filter(tab[this.statusFilter] ?? tab['all'])
                .filter(x => !!text || open(x) || inDateRange(x.SaleDate, range))
                .filter
                (
                    x =>
                        !text
                        ||
                        [x.SaleNo, x.ChassisNo, x.EngineNo, x.ProductName, x.CustomerName, x.CustomerPhone]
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
            NoText:'SaleNo',
            PriceText:'SalePrice',
            ReceivedText:'ReceivedAmount',
            DueText:'DueAmount',
            TransferText:'TransferStatus'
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
        const row = event.row as SaleRow;

        switch (event.key)
        {
            case 'view':
                void this.router.navigate(['../view', row.UsedBikeSaleId], { relativeTo:this.route });
                break;

            case 'edit':
                void this.router.navigate(['../edit', row.UsedBikeSaleId], { relativeTo:this.route });
                break;


            case 'delete':
                this.act(row, 'delete');
                break;

            case 'transfer':
                this.act(row, 'transfer');
                break;

            case 'print':
                this.printInvoice(row.UsedBikeSaleId);
                break;

            case 'history':
                this.showHistory(row);
                break;
        }
    }

    //===========================================================
    // Print : the Sales Invoice of a posted sale (Print Engine,
    // a new tab)
    //===========================================================

    printInvoice(saleId: number): void
    {
        const blocked =
            openResaleSalesInvoicePrint(this.router, saleId);

        if (blocked)
        {
            this.toast.warning('Print', blocked);
        }
    }

    //===========================================================
    // A new sale : its own page
    //===========================================================

    add(): void
    {
        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    //===========================================================
    // Post, delete, ownership transfer done
    //===========================================================

    private act(row: SaleRow, action: 'post' | 'delete' | 'transfer'): void
    {
        if (this.progress.busy)
        {
            return;
        }

        const money =
            row.DueAmount > 0
                ? `Tk ${taka(row.ReceivedAmount)} received, Tk ${taka(row.DueAmount)} stays as ${row.CustomerName}'s due`
                : `Tk ${taka(row.ReceivedAmount)} received in full`;

        const steps =
        {
            post:
            {
                title:'Post Sale',
                message:`Post the sale of chassis ${row.ChassisNo} to ${row.CustomerName} for Tk ${taka(row.SalePrice)}? ${money}. The bike leaves the Used Bikes stock. A posted sale is final.`,
                ok:'Post',
                tone:'primary',
                busy:'Posting Sale',
                done:'Sale posted.',
                call:() => this.service.post(row.UsedBikeSaleId)
            },
            delete:
            {
                title:'Delete Sale',
                message:`Delete the draft sale of chassis ${row.ChassisNo} to ${row.CustomerName}?`,
                ok:'Delete',
                tone:'danger',
                busy:'Deleting Sale',
                done:'Draft deleted.',
                call:() => this.service.remove(row.UsedBikeSaleId)
            },
            transfer:
            {
                title:'Ownership Transfer',
                message:`Mark the ownership of chassis ${row.ChassisNo} as transferred to ${row.CustomerName}? Do this after the transfer papers are done.`,
                ok:'Transfer Done',
                tone:'primary',
                busy:'Saving',
                done:'Ownership transfer marked as done.',
                call:() => this.service.transferDone(row.UsedBikeSaleId)
            }
        }[action];

        this.confirm.open(
            steps.title,
            steps.message,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                steps.busy,
                                `Please wait while chassis ${row.ChassisNo} is processed...`,
                                steps.done,
                                steps.call() as any)
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        this.toast.success(steps.title, `Chassis ${row.ChassisNo} : ${steps.done}`);

                                        this.load();
                                    },
                                error:
                                    error =>
                                        this.toast.error(`${steps.title} Failed`, this.errorText(error, 'The sale could not be processed.'))
                            }));
            },
            steps.ok,
            'Close',
            steps.tone as any
        );
    }

    //===========================================================
    // History
    //===========================================================

    historyOpened = false;

    historyTitle = '';

    historyItems: any[] = [];

    private showHistory(row: SaleRow): void
    {
        this.service
            .getHistory(row.UsedBikeSaleId)
            .subscribe
            ({
                next:
                    (response: any[]) =>
                    {
                        this.historyTitle = `${row.SaleNo || row.ChassisNo} · History`;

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
            taka(posted.reduce((sum, x) => sum + x.SalePrice, 0)),
            taka(posted.reduce((sum, x) => sum + x.SalePrice - x.CostAmount, 0)),
            String(posted.filter(x => x.TransferStatus !== 'Done').length)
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
                    { label:'Sales', value:v[2], tone:'ok' },
                    { label:'Gain over cost', value:v[3], tone:'' },
                    { label:'Transfer pending', value:v[4], tone:'warn' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
