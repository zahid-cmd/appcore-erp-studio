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
    HttpClient,
    HttpParams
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
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import
{
    environment
}
from '../../../../../environments/environment';

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../../shared/components/controls/control-tabs/control-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../shared/components/layout/page-canvas/page-canvas';
import { TextboxComponent } from '../../../../../shared/components/controls/textbox/textbox';
import { TextareaComponent } from '../../../../../shared/components/controls/textarea/textarea';
import { DatepickerComponent } from '../../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { FormModalComponent } from '../../../../../shared/components/utilities/form-modal/form-modal';
import { ListTableColumn, ListTableComponent } from '../../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ProgressDialogComponent } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { ProgressDialogService } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';
import { ProgressRunner } from '../../../../../shared/components/utilities/progress-dialog/progress-runner';
import { HistoryDrawerComponent } from '../../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { wsDay } from '../../../../service-operations/shared/ws.models';
import { DateRange, DateRangeComponent } from '../../../../../shared/components/controls/date-range/date-range';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { openWarrantyStockPrint } from './warranty-stock.print';


//===============================================================
// Model (the API answers in camelCase)
//===============================================================

type DisposeKind =
    'dispatch' | 'destroy';

function statusColor(status: string): string
{
    switch (status)
    {
        case 'Dispatched':
            return '#0f766e';

        case 'In Custody':
            return '#d97706';

        case 'Destroyed':
            return '#dc2626';

        default:
            return '#64748b';
    }
}

// Date <-> yyyy-MM-dd (local day)
function iso(date: Date | null | undefined): string
{
    if (!date || isNaN(date.getTime()))
    {
        return '';
    }

    const two = (n: number): string => String(n).padStart(2, '0');

    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function toDate(text: string | null | undefined): Date | null
{
    const parts = (text ?? '').substring(0, 10).split('-').map(Number);

    return parts.length === 3 && parts.every(x => !isNaN(x)) && parts[0] > 0
        ? new Date(parts[0], parts[1] - 1, parts[2])
        : null;
}


//===============================================================
// Warranty Stock (Warranty Management > Warranty Control)
//
// Owner 2026-12-31 : the two stocks of the warranty work on their
// own page, by quantity only (no value, no journal) :
//   Received Parts In Hand   parts of the manufacturer received on
//                            Warranty Settlement, not fitted yet
//   Defective Parts          taken off the bikes; the ticked ones
//                            are returned to the manufacturer or
//                            destroyed here (one save for many)
// The rows are made on Warranty Settlement : only History here, no
// Delete and no Restore.
// Hand-written page : NEVER run Code Sync.
//===============================================================

@Component(
{
    selector:'warranty-stock',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        TextboxComponent,
        TextareaComponent,
        DatepickerComponent,
        DateRangeComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        FormModalComponent,
        ListTableComponent,
        PaginationComponent,
        ToastComponent,
        HistoryDrawerComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./warranty-stock.html',
    styleUrl:'./warranty-stock.css'
})
export class WarrantyStockPage
implements OnInit
{
    private readonly http = inject(HttpClient);

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly toast = inject(ToastService);

    private readonly progressDialog = inject(ProgressDialogService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    // The save runs behind the progress dialog
    private readonly runner =
        new ProgressRunner(this.progressDialog, () => this.cdr.detectChanges());

    private readonly api =
        `${environment.apiUrl}/warranty-management/warranty-control/warranty-stock`;

    loading =
        false;

    loadFailed =
        false;

    // The day of the server (the dates cannot be after it)
    today =
        iso(new Date());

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
        { id:'received', label:'Warranty Parts in Hand' },
        { id:'defective', label:'Defective Parts' },
        { id:'transit', label:'Warranty Parts in Transit' },
        { id:'register', label:'Warranty Parts Record' },
        { id:'missing', label:'Bikes With Part Missing' }
    ];

    //-----------------------------------------------------------
    // Bikes With Part Missing (Sales Warranty > Another Chassis,
    // owner 2026-12-31) : a stock bike that gave a part to another
    // bike, until the part of the manufacturer is fitted on it
    //-----------------------------------------------------------

    private missing:
        any[] = [];

    missingInfo =
        '';

    readonly missingColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Bike With Part Missing', field:'donorChassisNo', subField:'donorModelText', width:'270px', align:'left' },
        { header:'Part', field:'partName', subField:'partNumber', width:'250px', align:'left' },
        { header:'Qty', field:'qtyText', width:'80px', align:'left' },
        { header:'Part Went On', field:'givenToChassisNo', subField:'givenToModelName', width:'250px', align:'left' },
        { header:'Claim No', field:'claimNo', subField:'branchName', width:'220px', align:'left' },
        { header:'Missing Since', field:'fromText', subField:'daysLine', width:'150px', align:'left' },
        { header:'Bike Is', field:'donorStatus', subField:'moveLine', width:'200px', align:'left', dotField:'stateColor' },
        { header:'Actions', field:'actions', type:'actions', width:'110px', align:'center' }
    ];

    readonly missingRowActions =
    [
        {
            key:'move',
            icon:'fas fa-right-left',
            title:'Take the part from another bike in stock : this bike is complete again',
            disabled:(row: any) => !(row.otherBikes > 0),
            disabledTitle:'No other bike is left in the stock to take the part from'
        }
    ];

    get missingTab(): boolean
    {
        return this.selectedTab === 'missing';
    }

    private loadMissing():
        void
    {
        this.http
            .get<any[]>(`${this.api}/missing`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    this.missing =
                        (list ?? []).map(x => ({
                            ...x,
                            qtyText:`${x.quantity} ${x.unit ?? ''}`.trim(),
                            donorModelText:String(x.donorModelName ?? '').replace('Motor Bikes - ', ''),
                            fromText:wsDay(x.takenDate),
                            daysLine:x.days > 0 ? `${x.days} day(s)` : 'Today',
                            moveLine:x.otherBikes > 0 ? `${x.otherBikes} other bike(s) in stock` : 'No other bike in stock',
                            stateColor:x.donorStatus === 'In Stock' ? '#2563eb' : '#dc2626'
                        }));

                    const bikes = new Set(this.missing.map(x => x.donorUnitId)).size;

                    this.missingInfo =
                        this.missing.length === 0
                            ? 'Every stock bike is complete'
                            : `${bikes} bike(s) wait for ${this.missing.length} part(s) of the manufacturer : not delivered while a part is missing`;

                    this.apply();
                },
                error:error => this.failed(error, 'The bikes with a part missing could not be loaded.')
            });
    }

    onRowAction(event: { key: string; row: any }):
        void
    {
        if (event?.key === 'move')
        {
            this.openMove(event.row);
        }
    }

    // Take From Another Bike : one pop-up
    moveOpen =
        false;

    moveRow:
        any = null;

    moveDonorId:
        number | null = null;

    moveNote =
        '';

    moveItems:
        { label:string; value:number }[] = [];

    openMove(row: any):
        void
    {
        if (this.runner.busy || !row)
        {
            return;
        }

        this.moveRow = row;
        this.moveDonorId = null;
        this.moveNote = '';
        this.moveItems = [];

        this.http
            .get<any[]>(`${this.api}/missing/${row.claimPublicId}/donors`, { params:new HttpParams().set('except', row.donorUnitId) })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:bikes =>
                {
                    this.moveItems =
                        (bikes ?? []).map(x => ({ label:`${x.chassisNo} : ${String(x.modelName ?? '').replace('Motor Bikes - ', '')}`, value:x.motorBikeUnitId }));

                    this.moveOpen = true;

                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The stock bikes could not be loaded.')
            });
    }

    closeMove():
        void
    {
        this.moveOpen = false;

        this.cdr.detectChanges();
    }

    saveMove():
        void
    {
        const row = this.moveRow;

        if (this.runner.busy || !row)
        {
            return;
        }

        if (!this.moveDonorId)
        {
            this.toast.warning('Chassis', 'Pick the chassis the part is taken from.');

            return;
        }

        const body =
            { donorUnitId:this.moveDonorId, note:this.moveNote.trim() };

        this.moveOpen = false;

        this.cdr.detectChanges();

        setTimeout(() =>
            this.runner
                .run<{ count: number; message: string }>(
                    'Take From Another Bike',
                    `Please wait while the part of ${row.donorChassisNo} is being saved...`,
                    'Saved.',
                    this.http.put<{ count: number; message: string }>(`${this.api}/missing/${row.partId}/move`, body))
                .subscribe(
                {
                    next:saved =>
                    {
                        this.toast.success('Saved', saved?.message ?? 'Saved.');

                        this.load();
                    },
                    error:error =>
                    {
                        this.moveOpen = true;

                        this.failed(error, 'The part could not be moved.');
                    }
                }));
    }

    // Parts Register (owner 2026-12-31) : every part with its status,
    // by the approval date of its claim; opens on the current month
    dateFrom:
        Date | null = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    dateTo:
        Date | null = new Date();

    readonly registerStatuses =
    [
        { label:'All status', value:'' },
        { label:'In Transit', value:'In Transit' },
        { label:'Received In Hand', value:'Received In Hand' },
        { label:'Fitted', value:'Fitted' },
        { label:'Stock Filled Back', value:'Stock Filled Back' },
        { label:'Work Pending', value:'Work Pending' },
        { label:'Repaired', value:'Repaired' },
        { label:'Repainted', value:'Repainted' }
    ];

    registerStatus =
        '';

    private register:
        any[] = [];

    registerLoading =
        false;

    private registerTimer:
        any = null;

    readonly registerColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Part', field:'partName', subField:'partNumber', width:'210px', align:'left' },
        { header:'Qty', field:'qtyText', width:'70px', align:'left' },
        { header:'Claim No', field:'claimNo', subField:'customerName', width:'210px', align:'left' },
        { header:'Bike', field:'bikeText', subField:'chassisNo', width:'200px', align:'left' },
        { header:'Approved', field:'approvedText', subField:'action', width:'110px', align:'left' },
        { header:'Received', field:'receivedText', subField:'refLine', width:'120px', align:'left' },
        { header:'Fitted / Done', field:'doneText', subField:'docLine', width:'170px', align:'left' },
        { header:'Value', field:'valueText', width:'90px', align:'right' },
        { header:'Status', field:'status', subField:'statusNote', width:'260px', align:'left', dotField:'statusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    get registerTab(): boolean
    {
        return this.selectedTab === 'register';
    }

    selectedTab =
        'received';

    // Defective Parts : which of them
    readonly filters =
    [
        { id:'In Custody', label:'In Custody' },
        { id:'Dispatched', label:'Returned' },
        { id:'Destroyed', label:'Destroyed' },
        { id:'', label:'All' }
    ];

    filter =
        'In Custody';

    readonly receivedColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Part', field:'partName', subField:'partNumber', width:'270px', align:'left' },
        { header:'Qty', field:'qtyText', width:'90px', align:'left' },
        { header:'Claim No', field:'claimNo', subField:'refLine', width:'220px', align:'left' },
        { header:'Customer', field:'customerName', subField:'customerPhone', width:'200px', align:'left' },
        { header:'Bike', field:'bikeText', subField:'chassisNo', width:'240px', align:'left' },
        { header:'Received', field:'fromText', subField:'daysLine', width:'170px', align:'left' },
        { header:'Branch', field:'branchName', width:'190px', align:'left' },
        { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
    ];

    // Parts In Transit (owner 2026-12-31) : still with the manufacturer
    readonly transitColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Part', field:'partName', subField:'partNumber', width:'230px', align:'left' },
        { header:'Qty', field:'qtyText', width:'80px', align:'left' },
        { header:'Claim No', field:'claimNo', subField:'refLine', width:'220px', align:'left' },
        { header:'Customer', field:'customerName', subField:'customerPhone', width:'180px', align:'left' },
        { header:'Bike', field:'bikeText', subField:'chassisNo', width:'200px', align:'left' },
        { header:'Due Since', field:'fromText', subField:'daysLine', width:'150px', align:'left' },
        { header:'Value', field:'valueText', subField:'valueLine', width:'170px', align:'right' },
        { header:'Status', field:'kind', subField:'kindLine', width:'230px', align:'left', dotField:'kindColor' },
        { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
    ];

    readonly defectiveColumns:
        ListTableColumn[] =
    [
        { header:'', field:'pick', type:'template', width:'64px', align:'center' },
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Part', field:'partName', subField:'partNumber', width:'260px', align:'left' },
        { header:'Qty', field:'qtyText', width:'80px', align:'left' },
        { header:'Claim No', field:'claimNo', subField:'customerName', width:'220px', align:'left' },
        { header:'Bike', field:'bikeText', subField:'chassisNo', width:'230px', align:'left' },
        { header:'In Custody From', field:'fromText', subField:'branchName', width:'190px', align:'left' },
        { header:'Returned / Destroyed', field:'goneText', subField:'goneLine', width:'220px', align:'left' },
        { header:'Status', field:'statusText', width:'120px', align:'left', dotField:'statusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
    ];

    readonly rowActions =
        { view:true, edit:false, delete:false };

    private received:
        any[] = [];

    private defective:
        any[] = [];

    private transit:
        any[] = [];

    // Parts In Transit : the balance with the manufacturer
    transitInfo =
        '';

    rows:
        any[] = [];

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    // The ticked defective parts (part ids), kept across the pages
    private readonly picked =
        new Set<number>();

    get defectiveTab(): boolean
    {
        return this.selectedTab === 'defective';
    }

    get transitTab(): boolean
    {
        return this.selectedTab === 'transit';
    }

    get pickedCount(): number
    {
        return this.picked.size;
    }

    get pickedRows(): any[]
    {
        return this.defective.filter(x => this.picked.has(x.partId));
    }

    get custodyCount(): number
    {
        return this.defective.filter(x => x.status === 'In Custody').length;
    }

    asDate(text: string): Date | null
    {
        return toDate(text);
    }

    ngOnInit():
        void
    {
        // a card of Warranty Dashboard opens its tab (?tab=transit)
        const tab = this.route.snapshot.queryParamMap.get('tab') ?? '';

        if (this.tabs.some(x => x.id === tab))
        {
            this.selectedTab = tab;
        }

        this.load();
    }

    private failed(error: any, fallback: string):
        void
    {
        this.toast.error('Error', error?.error?.message ?? fallback);
        this.cdr.detectChanges();
    }

    //-----------------------------------------------------------
    // List
    //-----------------------------------------------------------

    load():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.picked.clear();
        this.cdr.detectChanges();

        this.http
            .get<{ today: string }>(`${this.api}/today`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:x => this.today = x?.today || this.today,
                error:() => undefined
            });

        this.http
            .get<any[]>(`${this.api}/received`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    this.received =
                        (list ?? []).map(x => ({
                            ...x,
                            qtyText:`${x.quantity} ${x.unit ?? ''}`.trim(),
                            bikeText:`${x.brandName} ${x.modelName}`.trim(),
                            refLine:x.manufacturerRef ? `Ref ${x.manufacturerRef}` : '',
                            fromText:wsDay(x.receivedDate),
                            daysLine:(x.receivedRef ? `Ref ${x.receivedRef} : ` : '') + (x.days > 0 ? `${x.days} day(s) with us` : 'Today')
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'The received parts could not be loaded.');
                }
            });

        this.loadRegister();

        this.loadMissing();

        this.http
            .get<any[]>(`${this.api}/transit`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    const money = (n: number): string => Number(n || 0).toLocaleString('en-US');

                    this.transit =
                        (list ?? []).map(x => ({
                            ...x,
                            qtyText:`${x.quantity} ${x.unit ?? ''}`.trim(),
                            bikeText:`${x.brandName} ${x.modelName}`.trim(),
                            refLine:x.manufacturerRef ? `Ref ${x.manufacturerRef}` : '',
                            fromText:wsDay(x.dueFrom),
                            daysLine:x.days > 0 ? `${x.days} day(s)` : 'Today',
                            valueText:x.value > 0 ? money(x.value) + (x.estimated ? ' (est.)' : '') : 'No cost found',
                            valueLine:`Claim total ${money(x.claimValue)}`,
                            // the chassis that gave the part goes on the small line (the
                            // status itself stays short : it was cut to "...")
                            kind:String(x.kind).startsWith('Bike Part Due') ? 'Bike Part Due' : x.kind,
                            kindLine:x.kind === 'Stock Due' ? `Given from our stock ${x.issueNo}` : String(x.kind).startsWith('Bike Part Due') ? 'Taken from ' + String(x.kind).replace(/^Bike Part Due \(|\)$/g, '') : 'Customer is waiting',
                            kindColor:x.kind === 'Stock Due' || String(x.kind).startsWith('Bike Part Due') ? '#d97706' : '#2563eb'
                        }));

                    const claims = new Set(this.transit.map(x => x.claimPublicId)).size;

                    const total = this.transit.reduce((sum, x) => sum + Number(x.value || 0), 0);

                    this.transitInfo =
                        this.transit.length === 0
                            ? 'Nothing is with the manufacturer'
                            : `${this.transit.length} part(s) on ${claims} claim(s) : value ${money(total)} still with the manufacturer`;

                    this.apply();
                },
                error:error => this.failed(error, 'The parts in transit could not be loaded.')
            });

        this.http
            .get<any[]>(`${this.api}/defective`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    this.defective =
                        (list ?? []).map(x => ({
                            ...x,
                            qtyText:`${x.quantity} ${x.unit ?? ''}`.trim(),
                            bikeText:`${x.brandName} ${x.modelName}`.trim(),
                            fromText:wsDay(x.defectiveDate),
                            goneText:x.disposeDate ? `${x.status === 'Dispatched' ? 'Returned' : x.status} ${wsDay(x.disposeDate)}` : 'Still with us',
                            goneLine:[x.disposeRef ? `Ref ${x.disposeRef}` : '', x.disposeNote].filter(v => v).join(' : '),
                            statusText:x.status === 'Dispatched' ? 'Returned' : x.status,
                            statusColor:statusColor(x.status)
                        }));

                    this.apply();
                },
                error:error => this.failed(error, 'The defective parts could not be loaded.')
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        // the search looks in every status
        const source =
            this.defectiveTab
                ? this.defective.filter(x => !!find || !this.filter || x.status === this.filter)
                : this.transitTab
                    ? this.transit
                    : this.missingTab
                        ? this.missing
                    : this.registerTab
                        ? this.register.filter(x => !!find || !this.registerStatus || x.status === this.registerStatus)
                        : this.received;

        const matched =
            source.filter(x =>
                !find
                || [x.claimNo, x.customerName, x.customerPhone, x.bikeText, x.chassisNo, x.partName, x.partNumber, x.manufacturerRef, x.disposeRef, x.branchName, x.donorChassisNo, x.donorModelName, x.givenToChassisNo]
                    .some(v => String(v ?? '').toLowerCase().includes(find)));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        // a new array and new rows : the ticks are drawn again
        this.rows = matched.slice(start, start + this.pageSize).map(x => ({ ...x, picked:this.picked.has(x.partId) }));

        this.cdr.detectChanges();
    }

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'received';
        this.currentPage = 1;
        this.apply();
    }

    setFilter(value: string):
        void
    {
        this.filter = value;
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.apply();

        // Parts Register : a search looks in the whole data, so the
        // server answers it (the dates are not used meanwhile)
        clearTimeout(this.registerTimer);

        this.registerTimer = setTimeout(() => this.loadRegister(), 350);
    }

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
        this.currentPage = 1;
        this.loadRegister();
    }

    onRegisterStatus(value: any):
        void
    {
        this.registerStatus = value ?? '';
        this.currentPage = 1;
        this.apply();
    }

    loadRegister():
        void
    {
        const find = this.searchText.trim();

        let params = new HttpParams();

        params = find ? params.set('find', find) : params.set('from', iso(this.dateFrom)).set('to', iso(this.dateTo));

        this.registerLoading = true;

        this.http
            .get<any[]>(`${this.api}/register`, { params })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    const money = (n: number): string => Number(n || 0).toLocaleString('en-US');

                    const colors: Record<string, string> =
                    {
                        'In Transit':'#d97706',
                        'Received In Hand':'#2563eb',
                        'Work Pending':'#d97706',
                        'Fitted':'#15803d',
                        'Stock Filled Back':'#15803d',
                        'Repaired':'#0f766e',
                        'Repainted':'#0f766e'
                    };

                    this.register =
                        (list ?? []).map(x => ({
                            ...x,
                            qtyText:`${x.quantity} ${x.unit ?? ''}`.trim(),
                            bikeText:`${x.brandName} ${x.modelName}`.trim(),
                            approvedText:wsDay(x.approvedDate),
                            receivedText:x.receivedDate ? wsDay(x.receivedDate) : '-',
                            refLine:x.receivedRef ? `Ref ${x.receivedRef}` : '',
                            doneText:x.doneDate ? wsDay(x.doneDate) : '-',
                            docLine:[x.issueNo, x.receiptNo].filter(v => v).join(', '),
                            valueText:x.value > 0 ? money(x.value) : '-',
                            statusColor:colors[x.status] ?? '#64748b'
                        }));

                    this.registerLoading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.registerLoading = false;
                    this.failed(error, 'The parts register could not be loaded.');
                }
            });
    }

    // Clear (owner 2026-12-31) : the search, the status filters and
    // the dates go back to how the page opens; the open tab stays
    clearFilters():
        void
    {
        clearTimeout(this.registerTimer);

        this.searchText = '';
        this.filter = 'In Custody';
        this.registerStatus = '';
        this.dateFrom = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        this.dateTo = new Date();
        this.currentPage = 1;

        this.load();
    }

    // The list of the open tab, every row of it (not only this page)
    print():
        void
    {
        const filter =
            this.defectiveTab ? this.filter : this.registerTab ? this.registerStatus : '';

        const blocked =
            openWarrantyStockPrint(this.router, this.selectedTab, filter, iso(this.dateFrom), iso(this.dateTo), this.searchText.trim());

        if (blocked)
        {
            this.toast.warning('Print', blocked);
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

    // The claim of the part, on Warranty Settlement
    view(row: any):
        void
    {
        void this.router.navigate(['../../warranty-settlement/view', row.claimPublicId], { relativeTo:this.route });
    }

    //-----------------------------------------------------------
    // Ticks (only a part in our custody can be ticked)
    //-----------------------------------------------------------

    togglePick(row: any):
        void
    {
        if (row.status !== 'In Custody')
        {
            return;
        }

        if (this.picked.has(row.partId))
        {
            this.picked.delete(row.partId);
        }
        else
        {
            this.picked.add(row.partId);
        }

        this.apply();
    }

    clearPicks():
        void
    {
        this.picked.clear();
        this.apply();
    }

    // Every part in custody that the list shows now (all its pages)
    pickAll():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        this.defective
            .filter(x => x.status === 'In Custody')
            .filter(x =>
                !find
                || [x.claimNo, x.customerName, x.bikeText, x.chassisNo, x.partName, x.partNumber, x.branchName]
                    .some(v => String(v ?? '').toLowerCase().includes(find)))
            .forEach(x => this.picked.add(x.partId));

        this.apply();
    }

    //-----------------------------------------------------------
    // Return To Manufacturer / Destroy : one pop-up, one save for
    // every ticked part
    //-----------------------------------------------------------

    disposeOpen =
        false;

    disposeKind:
        DisposeKind = 'dispatch';

    disposeDate =
        '';

    disposeRef =
        '';

    disposeNote =
        '';

    openDispose():
        void
    {
        if (this.runner.busy)
        {
            return;
        }

        if (this.picked.size === 0)
        {
            this.toast.info('Return / Destroy', 'Tick the defective part(s) in our custody first.');
            return;
        }

        this.disposeKind = 'dispatch';
        this.disposeDate = this.today;
        this.disposeRef = '';
        this.disposeNote = '';
        this.disposeOpen = true;
        this.cdr.detectChanges();
    }

    closeDispose():
        void
    {
        this.disposeOpen = false;
        this.cdr.detectChanges();
    }

    onDisposeDate(date: Date):
        void
    {
        this.disposeDate = iso(date);
    }

    saveDispose():
        void
    {
        if (this.runner.busy)
        {
            return;
        }

        const kind = this.disposeKind;

        if (!this.disposeDate)
        {
            this.toast.warning('Date', 'Give the date.');
            return;
        }

        if (kind === 'destroy' && !this.disposeNote.trim())
        {
            this.toast.warning('Reason', 'Give the reason the part is destroyed.');
            return;
        }

        const body =
        {
            kind,
            partIds:[...this.picked],
            date:this.disposeDate,
            reference:this.disposeRef.trim(),
            note:this.disposeNote.trim()
        };

        const count = body.partIds.length;

        const title =
            kind === 'dispatch' ? 'Return To Manufacturer' : 'Destroy The Defective Part';

        this.disposeOpen = false;
        this.cdr.detectChanges();

        setTimeout(() =>
            this.runner
                .run<{ count: number; message: string }>(
                    title,
                    `Please wait while ${count} defective part(s) are being saved...`,
                    kind === 'dispatch' ? 'Returned to the manufacturer.' : 'Destroyed.',
                    this.http.put<{ count: number; message: string }>(`${this.api}/dispose`, body))
                .subscribe(
                {
                    next:saved =>
                    {
                        this.toast.success('Saved', saved?.message ?? 'Saved.');

                        // back on the list, with what changed
                        this.load();
                    },
                    error:error =>
                    {
                        // The pop-up comes back with what was typed
                        this.disposeOpen = true;
                        this.failed(error, 'The defective parts could not be saved.');
                    }
                }));
    }

    //-----------------------------------------------------------
    // History (the lines of the claims and their parts)
    //-----------------------------------------------------------

    historyOpened =
        false;

    historyItems:
        any[] = [];

    openHistory():
        void
    {
        this.http
            .get<any[]>(`${this.api}/history`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    this.historyItems =
                        (list ?? [])
                            .map(h =>
                            ({
                                title:h.activityTitle ?? h.ActivityTitle,
                                description:h.activityDescription ?? h.ActivityDescription,
                                user:h.performedByName ?? h.PerformedByName ?? 'System',
                                dateTime:new Date(h.performedDate ?? h.PerformedDate).toLocaleString(),
                                badge:h.activityType ?? h.ActivityType
                            }))
                            // only what moved a part in or out of the two stocks
                            .filter(h => /part/i.test(String(h.title ?? '')));

                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }
}
