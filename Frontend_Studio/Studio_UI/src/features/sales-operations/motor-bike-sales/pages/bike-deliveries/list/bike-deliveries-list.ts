//===============================================================
// Imports
//===============================================================

import { plainBikeName } from '../../../../../../shared/print/customer-name';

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

import { PageHeaderComponent } from '../../../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../../shared/components/layout/page-canvas/page-canvas';
import { ControlTabsComponent, ControlTab } from '../../../../../../shared/components/controls/control-tabs/control-tabs';
import { SearchDropdownComponent } from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { SearchBoxComponent } from '../../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../../shared/components/utilities/command-center/command-center';
import { ListTableComponent, ListTableColumn, ListTableRowAction, ListTableRowActionEvent } from '../../../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../../../shared/components/controls/pagination/pagination';
import { HistoryDrawerComponent } from '../../../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../../../shared/components/utilities/toast/toast';
import { SummaryLineComponent, SummaryLineItem } from '../../../../../../shared/components/layout/summary-line/summary-line';
import { ToastService } from '../../../../../../shared/components/utilities/toast/toast.service';
import { DateRange, DateRangeComponent, currentMonthRange, inDateRange } from '../../../../../../shared/components/controls/date-range/date-range';

import { AccessoryDeliveryDialog } from '../accessory-delivery/accessory-delivery-dialog';

import
{
    BikeAccessoryDelivery,
    BikeDeliveryDefaults,
    BikeDeliveryRow
}
from '../../../models/bike-deliveries.model';

import
{
    BikeDeliveriesService
}
from '../../../services/bike-deliveries.service';


type BikeDeliveryListRow =
    BikeDeliveryRow
    &
    {
        InvoiceText: string;
        CustomerText: string;
        BikeText: string;
        NumberText: string;
        DaysText: string;
        DeliveredText: string;
        // Two-line rows (owner 2026-12-01)
        InvoiceDateText: string;
        PhoneText: string;
        ModelText: string;
        DeliveryNoText: string;
        DeliveryDateText: string;
        IsDue: boolean;
        DueTitle: string;
        // Accessories still to hand over : in stock now
        AccReady: boolean;
        AccTitle: string;
    };

// dd-MM-yyyy
function shortDate(iso: string): string
{
    const p = String(iso ?? '').slice(0, 10).split('-');
    return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : '';
}


//===============================================================
// Bike Deliveries List (Sales Operations > Motor Bike Sales)
//
// Pending : sold bikes waiting; Deliver opens the PDI sheet +
// handover. Delivered / Undone : saved deliveries (View, PDI
// sheet and Delivery Challan prints).
//
// Accessories (owner 2026-12-01) : a delivered bike whose free
// accessories are still due stays under Pending too (and under
// Delivered) until all are handed over; its Accessories Delivery
// button opens the pop-up. "Ready" : the stock has come.
//===============================================================

@Component(
{
    selector:'bike-deliveries-list',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        SummaryLineComponent,
        AccessoryDeliveryDialog,
        DateRangeComponent
    ],
    templateUrl:'./bike-deliveries-list.html',
    styleUrl:'./bike-deliveries-list.css'
})
export class BikeDeliveriesList
implements OnInit
{
    private readonly service = inject(BikeDeliveriesService);

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly toast = inject(ToastService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    defaults:
        BikeDeliveryDefaults =
        { DeliveryWithoutPdi:false, DeliveryOnSale:false, CanDeliver:false, CanUndo:false, Today:'' };

    tabs:
        ControlTab[] = this.buildTabs(0, 0, 0);

    // Summary line below the canvas (search applied, all tabs)
    summaryItems:
        SummaryLineItem[] = [];

    selectedTab =
        'Pending';
    // One tab on the left; the status as a dropdown on the right
    // (owner 2026-12-01)
    readonly pageTabs: ControlTab[] = [{ id:'list', label:'Bike Deliveries' }];

    statusFilterItems =
        this.tabs.map(x => ({ label:x.label, value:x.id }));


    // Date range (owner 2026-12-01) : the list opens on the current
    // month; a search looks in all dates; open work always shows
    dateFrom: Date | null = currentMonthRange().from;

    dateTo: Date | null = currentMonthRange().to;

    // (the server's count of the bikes waiting : never by the dates)
    private pendingCount = 0;

    searchText =
        '';

    loading =
        false;

    loadFailed =
        false;

    private all:
        BikeDeliveryListRow[] = [];

    // (all the rows the server gave : before the date range)
    private fetched:
        BikeDeliveryListRow[] = [];

    rows:
        BikeDeliveryListRow[] = [];

    totalRecords =
        0;

    currentPage =
        1;

    pageSize =
        10;

    private searchTimer?:
        number;

    historyOpened =
        false;

    historyTitle =
        'Bike Delivery History';

    historyItems:
        any[] = [];

    // Accessories Delivery pop-up : the bike's delivery ('' = closed)
    accessoryDeliveryId =
        '';

    readonly canvasConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:true,
        reserveFooterSpace:true,
        bodyScrollable:true,
        fixedHeight:true,
        visibleRows:10,
        rowHeight:48,
        headerHeight:36,
        footerHeight:56
    };

    columns:
        ListTableColumn[] = this.buildColumns('Engine / Motor No');

    readonly listActions =
        { view:false, edit:false, delete:false };

    readonly rowActions:
        ListTableRowAction[] =
    [
        {
            key:'deliver',
            icon:'fas fa-truck-ramp-box',
            title:'Deliver : PDI sheet + handover',
            tone:'success',
            visible:(row: BikeDeliveryListRow) => row.Status === 'Pending' && this.defaults.CanDeliver
        },
        {
            key:'view',
            icon:'fas fa-eye',
            title:'View the delivery',
            tone:'default',
            visible:(row: BikeDeliveryListRow) => row.Status !== 'Pending'
        },
        {
            key:'pdi',
            icon:'fas fa-clipboard-check',
            title:'Print the PDI sheet',
            tone:'primary',
            visible:(row: BikeDeliveryListRow) => row.Status !== 'Pending' && row.HasPdi
        },
        {
            key:'challan',
            icon:'fas fa-print',
            title:'Print the Delivery Challan',
            tone:'primary',
            visible:(row: BikeDeliveryListRow) => row.Status !== 'Pending'
        },
        {
            key:'accessories',
            icon:'fas fa-gift',
            title:'Accessories Delivery : hand over the pending accessories',
            tone:'success',
            visible:(row: BikeDeliveryListRow) => row.Status === 'Delivered' && row.AccessoriesPending > 0
        }
    ];

    private buildTabs(pending: number, delivered: number, undone: number):
        ControlTab[]
    {
        return [
            { id:'Pending', label:`Pending (${pending})` },
            { id:'Delivered', label:`Delivered (${delivered})` },
            { id:'Undone', label:`Undone (${undone})` },
            { id:'All', label:'All' }
        ];
    }

    private buildColumns(numberHeader: string):
        ListTableColumn[]
    {
        return [
            { header:'#', field:'serial', type:'serial', width:'46px', align:'center' },
            // Two-line rows (owner 2026-12-01) : the date under the
            // invoice, the phone under the customer, the colour under
            // the model, the motor no under the chassis, the date under
            // the delivery
            { header:'Invoice · Date', field:'SalesInvoiceNo', width:'205px', align:'left', subField:'InvoiceDateText' },
            { header:'Customer · Phone', field:'CustomerName', width:'300px', align:'left', subField:'PhoneText' },
            { header:'Bike · Colour', field:'ModelText', width:'90px', align:'left', subField:'ColorName' },
            { header:`Chassis · ${numberHeader}`, field:'ChassisNo', width:'205px', align:'left', subField:'EngineNo' },
            { header:'Waiting', field:'DaysText', width:'95px', align:'center', flagField:'AccReady', flagText:'Ready', flagTitleField:'AccTitle' },
            { header:'Delivered', field:'DeliveryNoText', width:'135px', align:'left', flagField:'IsDue', flagText:'Due', flagTitleField:'DueTitle', priority:2, subField:'DeliveryDateText' },
            { header:'Status', field:'Status', type:'status', width:'110px', align:'center' },
            { header:'Actions', field:'actions', type:'actions', width:'135px', align:'center' }
        ];
    }

    ngOnInit():
        void
    {
        this.service
            .getDefaults()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:d =>
                {
                    this.defaults = d;
                    this.apply();
                },
                error:() => {}
            });

        this.load();
    }

    private load():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .getList('All', this.searchText.trim())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:data =>
                {
                    this.pendingCount = data.Pending;

                    this.fetched =
                        data.Rows.map(x => ({
                            ...x,
                            InvoiceText:`${x.SalesInvoiceNo} · ${shortDate(x.InvoiceDate)}`,
                            CustomerText:x.CustomerPhone ? `${x.CustomerName} - ${x.CustomerPhone}` : x.CustomerName,
                            BikeText:[x.ModelName || x.ProductName, x.ColorName].filter(v => !!v).join(' · '),
                            NumberText:x.EngineNo,
                            DaysText:
                                x.AccessoriesPending > 0
                                    ? `${x.AccessoriesPending} accessor${x.AccessoriesPending === 1 ? 'y' : 'ies'}`
                                    : `${x.DaysWaiting} day${x.DaysWaiting === 1 ? '' : 's'}`,
                            AccReady:x.AccessoriesPending > 0 && x.AccessoriesReady > 0,
                            AccTitle:
                                x.AccessoriesPending > 0
                                    ? `${x.AccessoriesReady} of ${x.AccessoriesPending} pending accessories are in stock now`
                                    : '',
                            DeliveredText:x.DeliveryNo ? `${x.DeliveryNo} · ${shortDate(x.DeliveryDate)}` : '-',
                            InvoiceDateText:shortDate(x.InvoiceDate),
                            PhoneText:x.CustomerPhone || '',
                            ModelText:plainBikeName(x.ModelName || x.ProductName) || '-',
                            DeliveryNoText:x.DeliveryNo || '-',
                            DeliveryDateText:x.DeliveryNo ? shortDate(x.DeliveryDate) : '',
                            IsDue:x.DueAmount > 0,
                            DueTitle:x.DueAmount > 0 ? `Invoice balance Tk ${x.DueAmount.toFixed(2)} (${x.PaymentTerm || 'Credit'})` : ''
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'Bike deliveries could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private apply():
        void
    {
        // Date range (owner 2026-12-01) : a bike still waiting, or
        // with accessories still due, shows whatever its date; the
        // delivered / undone ones follow the delivery date. Not
        // while searching.
        const searching = !!this.searchText.trim();

        const range = { from:this.dateFrom, to:this.dateTo };

        this.all =
            this.fetched.filter(
                x =>
                    searching
                    || x.Status === 'Pending'
                    || x.AccessoriesPending > 0
                    || inDateRange(x.DeliveryDate, range));

        const delivered = this.all.filter(x => x.Status === 'Delivered').length;

        const undone = this.all.filter(x => x.Status === 'Undone').length;

        const n = (v: number): string => Number(v ?? 0).toLocaleString('en-US');

        this.tabs = this.buildTabs(this.pendingCount, delivered, undone);
        this.statusFilterItems = this.tabs.map(x => ({ label:x.label, value:x.id }));

        this.summaryItems =
        [
            { label:'Total', value:n(this.all.length), tone:'' },
            { label:'Pending', value:n(this.pendingCount), tone:'warn' },
            { label:'Accessories Due', value:n(this.all.filter(x => x.AccessoriesPending > 0).length), tone:'warn' },
            { label:'Delivered', value:n(delivered), tone:'ok' },
            { label:'Undone', value:n(undone), tone:'bad' }
        ];

        const matched =
            this.selectedTab === 'All'
                ? this.all
                : this.selectedTab === 'Pending'
                    // (a delivered bike stays here until its
                    // accessories are all handed over)
                    ? this.all.filter(x => x.Status === 'Pending' || x.AccessoriesPending > 0)
                    : this.all.filter(x => x.Status === this.selectedTab);

        // Mixed list : Engine / Motor No; all one kind : its word
        const electric =
            matched.filter(x => x.IsElectric).length;

        this.columns =
            this.buildColumns(
                matched.length > 0 && electric === matched.length
                    ? 'Motor No'
                    : electric === 0 && matched.length > 0
                        ? 'Engine No'
                        : 'Engine / Motor No');

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
        this.currentPage = 1;
        this.apply();
    }

    onTabChange(tab: string):
        void
    {
        this.selectedTab = tab;
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';

        window.clearTimeout(this.searchTimer);

        this.searchTimer =
            window.setTimeout(() =>
            {
                this.currentPage = 1;
                this.load();
            }, 350);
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

    refresh():
        void
    {
        this.load();
    }

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        const row =
            event.row as BikeDeliveryListRow;

        switch (event.key)
        {
            case 'deliver':
                void this.router.navigate(['../deliver', row.SalesInvoiceLineId], { relativeTo:this.route });
                break;

            case 'view':
                void this.router.navigate(['../view', row.DeliveryPublicId], { relativeTo:this.route });
                break;

            case 'pdi':
                this.openPrint(row.DeliveryPublicId, 'pdi-sheet');
                break;

            case 'challan':
                this.openPrint(row.DeliveryPublicId, 'delivery-challan');
                break;

            case 'accessories':
                this.accessoryDeliveryId = row.DeliveryPublicId;
                this.cdr.detectChanges();
                break;
        }
    }

    closeAccessoryDelivery():
        void
    {
        this.accessoryDeliveryId = '';
        this.cdr.detectChanges();
    }

    // Saved : its challan opens, the list is read again
    onAccessoriesDelivered(result: BikeAccessoryDelivery):
        void
    {
        this.accessoryDeliveryId = '';

        this.toast.success(
            'Delivered',
            `${result.DeliveryNo} : ${result.Items.length} accessor${result.Items.length === 1 ? 'y' : 'ies'} handed over`
                + (result.StillPending.length > 0 ? `, ${result.StillPending.length} still pending.` : '.'));

        this.openPrint(result.PublicId, 'accessories-challan', 'bike-accessory-deliveries');

        this.load();
    }

    private openPrint(id: string, doc: string, source = 'bike-deliveries'):
        void
    {
        if (!id)
        {
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(['/print-viewer', source, id], { queryParams:{ doc } }));

        // Not "noopener" : the new tab keeps this session's login
        if (!window.open(url, '_blank'))
        {
            this.toast.warning('Print', 'The print tab was blocked by the browser. Allow pop-ups for this site and try again.');
        }
    }

    openHistory():
        void
    {
        this.service
            .getHistory()
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems =
                        (Array.isArray(items) ? items : []).map(h => ({
                            title:h.ActivityTitle ?? h.activityTitle,
                            description:h.ActivityDescription ?? h.activityDescription,
                            user:h.PerformedByName ?? h.performedByName ?? 'System',
                            dateTime:new Date(h.PerformedDate ?? h.performedDate).toLocaleString(),
                            badge:h.ActivityType ?? h.activityType
                        }));
                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },
                error:() =>
                    this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }
}
