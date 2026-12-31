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
    HttpClient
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
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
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
import { ConfirmDialogComponent } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { OrbitLoaderComponent } from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { wsDay } from '../../../../service-operations/shared/ws.models';


//===============================================================
// Model (the API answers in camelCase)
//===============================================================

interface SettlementPart
{
    partId: number;
    sparePartId: number;
    partCode: string;
    partNumber: string;
    partName: string;
    unit: string;
    quantity: number;
    faultNote: string;
    // Replace / Repair / Repaint
    action: string;
    // '' / Manufacturer / Own Stock / Another Chassis
    source: string;
    // Another Chassis : the stock bike the part was taken from
    donorChassisNo: string;
    donorModelName: string;
    donorRefitDate: string;
    receivedDate: string;
    receivedRef: string;
    receiptNo: string;
    fittedDate: string;
    issueNo: string;
    issueWarehouseName: string;
    issueCost: number;
    workBy: string;
    workVendor: string;
    workCost: number;
    workDate: string;
    workNote: string;

    // the cost is borne by : Manufacturer / Company, and its journal
    workBorneBy: string;

    workVoucherNo: string;
    // '' / In Custody / Dispatched / Destroyed
    defectiveStatus: string;
    defectiveDate: string;
    disposeDate: string;
    disposeRef: string;
    disposeNote: string;
    done: boolean;
    stockDue: boolean;
}

interface SettlementStock
{
    warehouseId: number;
    warehouseName: string;
    sparePartId: number;
    onHand: number;
}

interface Settlement
{
    // Service (a customer's bike) / Sales (a bike of the showroom stock)
    kind: string;
    salesInvoiceNo: string;
    publicId: string;
    claimNo: string;
    claimDate: string;
    branchName: string;
    customerName: string;
    customerPhone: string;
    chassisNo: string;
    registrationNo: string;
    brandName: string;
    modelName: string;
    problem: string;
    manufacturerRef: string;
    decisionDate: string;
    decisionNote: string;
    processDate: string;
    processNote: string;
    status: string;
    settledDate: string;
    settleNote: string;
    partCount: number;
    doneCount: number;
    stockDueCount: number;
    custodyCount: number;
    partsText: string;
    today: string;
    parts: SettlementPart[];
    stock: SettlementStock[];
}

// A step of a part (the last part of the API address), or the delivery
type StepKind =
    'replace' | 'receive' | 'fit' | 'issue' | 'undo-issue' | 'refill' | 'work' | 'take' | 'deliver';

interface StepText
{
    title: string;
    subtitle: string;
    icon: string;
    dateLabel: string;
    save: string;
    done: string;
}

const STEP_TEXT:
    Record<StepKind, StepText> =
{
    'replace':{ title:'Parts Replacement', subtitle:'The new part goes on the bike, the defective part comes into our custody', icon:'fas fa-arrows-rotate', dateLabel:'Issue Date', save:'Issue', done:'Part issued, defective part in custody.' },
    'receive':{ title:'Parts Receiving', subtitle:'The part the manufacturer sent for this claim', icon:'fas fa-truck-ramp-box', dateLabel:'Received Date', save:'Save', done:'Part received.' },
    'fit':{ title:'Fit The Part', subtitle:'The received part is fitted to the customer bike', icon:'fas fa-screwdriver-wrench', dateLabel:'Fitting Date', save:'Save', done:'Part fitted.' },
    'issue':{ title:'Give From Our Stock', subtitle:'In advance : the stock goes out now, the part of the manufacturer fills it back later', icon:'fas fa-boxes-stacked', dateLabel:'Issue Date', save:'Issue', done:'Part issued from stock.' },
    'undo-issue':{ title:'Take Back The Issue', subtitle:'A wrong issue : the part returns to our stock and the entry is reversed', icon:'fas fa-rotate-left', dateLabel:'Return Date', save:'Take Back', done:'Issue taken back.' },
    'refill':{ title:'Parts Receiving', subtitle:'The part of the manufacturer fills our stock back', icon:'fas fa-truck-ramp-box', dateLabel:'Received Date', save:'Save', done:'Stock filled back.' },
    'work':{ title:'Record The Work', subtitle:'Repair or repaint of the part', icon:'fas fa-paint-roller', dateLabel:'Work Done Date', save:'Save', done:'Work recorded.' },
    'take':{ title:'Defective Part Taken', subtitle:'The defective part comes into our custody', icon:'fas fa-box-archive', dateLabel:'Taken Date', save:'Save', done:'Defective part in custody.' },
    'deliver':{ title:'Work Done And Delivered', subtitle:'The bike goes back to the customer : the claim is Settled', icon:'fas fa-flag-checkered', dateLabel:'Delivery Date', save:'Deliver', done:'Claim settled.' }
};

function statusColor(status: string): string
{
    switch (status)
    {
        case 'Settled':
        case 'Dispatched':
            return '#0f766e';

        case 'Processing':
            return '#7c3aed';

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
// Warranty Settlement (Warranty Management > Warranty Control)
//
// Owner 2026-12-30 : the warranty is settled inside Warranty
// Management, on its own page. A claim sent by Settle on Service
// Warranty shows here and is finished up to the delivery :
//   Replace          the part of the manufacturer is received and
//                    fitted, or the part is given from our stock in
//                    advance and the manufacturer fills it back
//   Repair / Repaint own workshop or outside
//   Defective part   in our custody; returned or destroyed on
//                    Warranty Stock (owner 2026-12-31)
// Hand-written page : NEVER run Code Sync.
//===============================================================

@Component(
{
    selector:'warranty-settlement',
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
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        FormModalComponent,
        ListTableComponent,
        PaginationComponent,
        ToastComponent,
        HistoryDrawerComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        OrbitLoaderComponent
    ],
    templateUrl:'./warranty-settlement.html',
    styleUrl:'./warranty-settlement.css'
})

export class WarrantySettlementPage
implements OnInit
{
    private readonly http = inject(HttpClient);

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly toast = inject(ToastService);

    private readonly confirmDialog = inject(ConfirmDialogService);

    private readonly progressDialog = inject(ProgressDialogService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    // Every save runs behind the progress dialog
    private readonly runner =
        new ProgressRunner(this.progressDialog, () => this.cdr.detectChanges());

    private readonly api =
        `${environment.apiUrl}/warranty-management/warranty-control/warranty-settlement`;

    readonly day = wsDay;

    readonly color = statusColor;

    mode:
        'list' | 'view' = 'list';

    loading =
        false;

    loadFailed =
        false;

    //-----------------------------------------------------------
    // List
    //-----------------------------------------------------------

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

    readonly viewConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:false,
        reserveFooterSpace:false,
        bodyScrollable:true,
        fixedHeight:true
    };

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'open', label:'In Process' },
        { id:'due', label:'Part Due From Manufacturer' },
        { id:'done', label:'Delivered / Ready' }
    ];

    selectedTab =
        'all';

    // The claims sent for settlement (two lines a row)
    readonly claimColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Claim No', field:'claimNo', subField:'sentLine', width:'215px', align:'left' },
        { header:'Customer / Stock', field:'whoText', subField:'whoLine', width:'190px', align:'left' },
        { header:'Bike', field:'bikeText', subField:'chassisNo', width:'240px', align:'left' },
        { header:'Parts', field:'partsText', subField:'partsLine', width:'260px', align:'left' },
        { header:'Manufacturer', field:'refText', subField:'dueLine', width:'210px', align:'left' },
        { header:'Delivery', field:'deliveryText', subField:'custodyLine', width:'190px', align:'left' },
        { header:'Status', field:'statusText', width:'120px', align:'left', dotField:'statusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
    ];

    readonly claimActions =
        { view:true, edit:false, delete:false };

    private claims:
        any[] = [];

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

    //-----------------------------------------------------------
    // One settlement
    //-----------------------------------------------------------

    doc:
        Settlement | null = null;

    // The pop-up of a step
    stepOpen =
        false;

    stepKind:
        StepKind = 'receive';

    stepPart:
        SettlementPart | null = null;

    stepDate =
        '';

    stepNote =
        '';

    stepWarehouseId:
        number | null = null;

    stepWorkBy =
        'Own Workshop';

    stepVendor =
        '';

    stepCost =
        '';

    // Repair / repaint cost : who bears it (owner 2026-12-31)
    stepBorneBy =
        'Manufacturer';

    get stepCostValue(): number
    {
        return Number(String(this.stepCost).replace(/,/g, '')) || 0;
    }

    stepRef =
        '';

    warehouseItems:
        { label:string; value:number }[] = [];

    // Replace The Part (owner 2026-12-31) : one pop-up, one save
    stepSource =
        'Manufacturer';

    // Sales Warranty : the stock bike the part is taken from
    stepDonorId:
        number | null = null;

    donorItems:
        { label:string; value:number }[] = [];

    stepReceived =
        '';

    stepNotFitted =
        false;

    stepTakeOld =
        true;

    // The manufacturer's part was received earlier, "not fitted
    // yet" : the pop-up only finishes the fitting
    get stepFinishing(): boolean
    {
        return this.stepKind === 'replace' && this.stepPart?.source === 'Manufacturer';
    }

    // the part is fitted on this save
    get stepFits(): boolean
    {
        return this.stepKind !== 'replace' || this.stepSource === 'Own Stock' || this.stepSource === 'Another Chassis' || this.stepFinishing || !this.stepNotFitted;
    }

    setStepSource(source: string):
        void
    {
        this.stepSource = source;

        if (source === 'Own Stock' || source === 'Another Chassis')
        {
            this.stepNotFitted = false;
        }

        if (source === 'Another Chassis')
        {
            this.loadDonors();
        }
    }

    onStepReceived(date: Date):
        void
    {
        this.stepReceived = iso(date);
    }

    get stepText(): StepText
    {
        // Sales Warranty : the bike goes back to the stock, not to a customer
        if (this.sales && this.stepKind === 'deliver')
        {
            return { ...STEP_TEXT['deliver'], title:'Work Done : Ready For Sale', subtitle:'The bike goes back to the showroom stock : the claim is Settled', dateLabel:'Ready Date', save:'Save' };
        }

        if (this.sales && this.stepKind === 'fit')
        {
            return { ...STEP_TEXT['fit'], subtitle:'The received part is fitted to the stock bike' };
        }

        return STEP_TEXT[this.stepKind];
    }

    // A Sales Warranty claim : a bike of the showroom stock
    get sales(): boolean
    {
        return this.doc?.kind === 'Sales';
    }

    get doneWord(): string
    {
        return this.sales ? 'Ready For Sale' : 'Delivered';
    }

    // The name on the claim : the customer, or the stock bike
    get whoName(): string
    {
        return this.sales ? (this.doc?.modelName || 'Stock Bike') : (this.doc?.customerName ?? '');
    }

    get whoLine(): string
    {
        return !this.sales
            ? (this.doc?.customerPhone || 'No mobile')
            : this.doc?.salesInvoiceNo ? `Invoiced ${this.doc.salesInvoiceNo} : ${this.doc.customerName}`
            : 'Stock bike : not sold yet';
    }

    get isOpen(): boolean
    {
        return this.doc?.status === 'Processing';
    }

    get allDone(): boolean
    {
        return !!this.doc && this.doc.parts.length > 0 && this.doc.parts.every(x => x.done);
    }

    asDate(text: string): Date | null
    {
        return toDate(text);
    }

    ngOnInit():
        void
    {
        this.mode =
            this.router.url.toLowerCase().includes('/view/') ? 'view' : 'list';

        if (this.mode === 'list')
        {
            // a card of Warranty Dashboard opens its tab (?tab=open)
            const tab = this.route.snapshot.queryParamMap.get('tab') ?? '';

            if (['open', 'due', 'done'].includes(tab))
            {
                this.selectedTab = tab;
            }

            this.loadList();

            return;
        }

        this.loadDoc(this.route.snapshot.paramMap.get('id') ?? '');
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

    loadList():
        void
    {
        this.loading = true;
        this.loadFailed = false;

        this.cdr.detectChanges();

        this.http
            .get<Settlement[]>(this.api)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    this.claims =
                        (list ?? []).map(x => ({
                            ...x,
                            // Sales Warranty : a stock bike, no customer of its own
                            sentLine:`${x.kind === 'Sales' ? 'Sales' : 'Service'}${x.processDate ? ` : sent ${wsDay(x.processDate)}` : ''}`,
                            whoText:x.kind === 'Sales' ? 'Stock Bike' : x.customerName,
                            whoLine:
                                x.kind !== 'Sales' ? x.customerPhone
                                : x.salesInvoiceNo ? `Invoiced ${x.salesInvoiceNo} : ${x.customerName}`
                                : 'In stock',
                            bikeText:`${x.brandName} ${x.modelName}`.trim(),
                            partsLine:`${x.doneCount} of ${x.partCount} part(s) done`,
                            refText:x.manufacturerRef ? `Ref ${x.manufacturerRef}` : 'No reference',
                            dueLine:x.stockDueCount > 0 ? `${x.stockDueCount} part(s) due for our stock` : '',
                            deliveryText:
                                x.kind === 'Sales'
                                    ? (x.settledDate ? `Ready for sale ${wsDay(x.settledDate)}` : 'Not ready yet')
                                    : (x.settledDate ? `Delivered ${wsDay(x.settledDate)}` : 'Not delivered yet'),
                            custodyLine:x.custodyCount > 0 ? `${x.custodyCount} defective part(s) in custody` : '',
                            statusText:x.status !== 'Settled' ? 'In Process' : x.kind === 'Sales' ? 'Ready For Sale' : 'Delivered',
                            statusColor:statusColor(x.status)
                        }));

                    this.loading = false;

                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;

                    this.failed(error, 'The settlements could not be loaded.');
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const tab =
            this.selectedTab;

        const source =
            this.claims.filter(x =>
                tab === 'all'
                || (tab === 'open' && x.status === 'Processing')
                || (tab === 'due' && x.stockDueCount > 0)
                || (tab === 'done' && x.status === 'Settled'));

        const matched =
            source.filter(x =>
                !find
                || [x.claimNo, x.customerName, x.customerPhone, x.bikeText, x.chassisNo, x.partsText, x.partName, x.partNumber, x.manufacturerRef, x.disposeRef, x.salesInvoiceNo, x.kind]
                    .some(v => String(v ?? '').toLowerCase().includes(find)));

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

        this.apply();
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

    view(row: any):
        void
    {
        void this.router.navigate(['../view', row.publicId], { relativeTo:this.route });
    }

    goToList():
        void
    {
        void this.router.navigate(['../../list'], { relativeTo:this.route });
    }

    //-----------------------------------------------------------
    // History. No Delete and no Restore here (owner 2026-12-30) : a
    // settlement is not made on this page, it comes from the claim.
    //-----------------------------------------------------------

    historyOpened =
        false;

    historyTitle =
        'Warranty Settlement - History';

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
                    const claimNo =
                        this.mode === 'view' ? (this.doc?.claimNo ?? '') : '';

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
                            // On one settlement : only the lines of its claim
                            .filter(h => !claimNo || String(h.description ?? '').includes(claimNo));

                    this.historyTitle =
                        claimNo ? `${claimNo} - History` : 'Warranty Settlement - History';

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

    //-----------------------------------------------------------
    // One settlement
    //-----------------------------------------------------------

    private loadDoc(publicId: string):
        void
    {
        this.loading = true;

        this.cdr.detectChanges();

        this.http
            .get<Settlement>(`${this.api}/${publicId}`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:doc =>
                {
                    this.loading = false;

                    this.fill(doc);
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;

                    this.failed(error, 'The settlement could not be loaded.');
                }
            });
    }

    private fill(doc: Settlement):
        void
    {
        this.doc = doc;

        this.cdr.detectChanges();
    }

    // What is in the stock of a part, per warehouse
    stockOf(part: SettlementPart): SettlementStock[]
    {
        return (this.doc?.stock ?? []).filter(x => x.sparePartId === part.sparePartId);
    }

    stockTotal(part: SettlementPart): number
    {
        return this.stockOf(part).reduce((sum, x) => sum + x.onHand, 0);
    }

    // One line that says where the part stands
    stateOf(part: SettlementPart): string
    {
        if (part.action !== 'Replace')
        {
            return part.workDate
                ? `${part.action} done ${wsDay(part.workDate)} by ${part.workBy === 'Outside' ? part.workVendor : 'our workshop'}`
                    + (part.workCost > 0 ? `, cost ${part.workCost}` + (part.workBorneBy ? ` borne by the ${part.workBorneBy.toLowerCase()}` : ' (not posted)') : '')
                    + (part.workVoucherNo ? ` (${part.workVoucherNo})` : '')
                : `Waiting for the ${part.action.toLowerCase()}`;
        }

        if (part.source === 'Own Stock')
        {
            return `Given from our stock ${wsDay(part.fittedDate)} (${part.issueNo}, ${part.issueWarehouseName}, cost ${part.issueCost}) : `
                + (part.receivedDate ? `manufacturer filled it back ${wsDay(part.receivedDate)}` + ([part.receiptNo, part.receivedRef ? `ref ${part.receivedRef}` : ''].filter(x => x).length ? ` (${[part.receiptNo, part.receivedRef ? `ref ${part.receivedRef}` : ''].filter(x => x).join(', ')})` : '') : 'the part of the manufacturer is still due');
        }

        if (part.source === 'Another Chassis')
        {
            return `Taken from chassis ${part.donorChassisNo} ${wsDay(part.fittedDate)} : `
                + (part.receivedDate
                    ? `manufacturer's part fitted back on it ${wsDay(part.receivedDate)}` + (part.receivedRef ? ` (ref ${part.receivedRef})` : '')
                    : `${part.donorChassisNo} is Part Missing, the part of the manufacturer is still due`);
        }

        if (part.source === 'Manufacturer')
        {
            return `Received ${wsDay(part.receivedDate)}` + (part.receivedRef ? ` (ref ${part.receivedRef})` : '') + ' : '
                + (part.fittedDate ? `fitted ${wsDay(part.fittedDate)}` + (part.receiptNo ? ` (${part.receiptNo})` : '') : 'not fitted yet');
        }

        return 'Waiting for the part of the manufacturer';
    }

    // The icon of the row : what is done to the part
    iconOf(part: SettlementPart): string
    {
        if (part.done)
        {
            return 'fas fa-check';
        }

        switch (part.action)
        {
            case 'Repair':
                return 'fas fa-screwdriver-wrench';

            case 'Repaint':
                return 'fas fa-paint-roller';

            default:
                return 'fas fa-arrows-rotate';
        }
    }

    // The small steps under the part name : on (done), half (on
    // the way), off (not yet)
    stepsOf(part: SettlementPart): { label: string; state: string }[]
    {
        if (part.action !== 'Replace')
        {
            return [
                { label:part.action + ' Done', state:part.workDate ? 'on' : 'off' }
            ];
        }

        const left =
            part.defectiveStatus === 'Dispatched' || part.defectiveStatus === 'Destroyed';

        return [
            {
                label:part.source === 'Own Stock' ? 'Part From Our Stock' : part.source === 'Another Chassis' ? 'Part From Another Chassis' : 'Part Received',
                state:part.source ? 'on' : 'off'
            },
            {
                label:'Fitted',
                state:part.fittedDate ? 'on' : 'off'
            },
            {
                label:part.defectiveStatus === 'Destroyed'
                    ? 'Defective Part Destroyed'
                    : part.defectiveStatus === 'Dispatched'
                        ? 'Defective Part Dispatched'
                        : part.defectiveStatus === 'In Custody'
                            ? 'Defective Part In Custody'
                            : 'Defective Part',
                state:left ? 'on' : part.defectiveStatus === 'In Custody' ? 'half' : 'off'
            }
        ];
    }

    defectiveOf(part: SettlementPart): string
    {
        switch (part.defectiveStatus)
        {
            case 'In Custody':
                return `Defective part in our custody from ${wsDay(part.defectiveDate)}`;

            case 'Dispatched':
                return `Defective part sent to the manufacturer ${wsDay(part.disposeDate)}` + (part.disposeRef ? `, ref ${part.disposeRef}` : '');

            case 'Destroyed':
                return `Defective part destroyed ${wsDay(part.disposeDate)}` + (part.disposeNote ? ` : ${part.disposeNote}` : '');

            default:
                return part.action === 'Replace' ? 'Defective part still on the bike' : '';
        }
    }

    // A wrong entry can be cleared while no stock moved and the
    // defective part did not leave
    canClear(part: SettlementPart): boolean
    {
        return this.isOpen
            && part.source !== 'Own Stock'
            && part.source !== 'Another Chassis'
            && part.defectiveStatus !== 'Dispatched'
            && part.defectiveStatus !== 'Destroyed'
            && (part.source !== '' || !!part.workDate || part.defectiveStatus !== '');
    }

    openStep(kind: StepKind, part: SettlementPart | null):
        void
    {
        if (this.runner.busy || !this.doc)
        {
            return;
        }

        this.stepKind = kind;
        this.stepPart = part;
        this.stepDate = this.doc.today;
        this.stepNote = '';
        this.stepWorkBy = 'Own Workshop';
        this.stepVendor = '';
        this.stepCost = '';
        this.stepBorneBy = 'Manufacturer';
        this.stepRef = '';
        this.stepWarehouseId = null;

        // Issue The Part (owner 2026-12-31) : the received part of
        // the manufacturer, else from our own stock. The receiving
        // stays its own step.
        this.stepSource = part?.source === 'Manufacturer' ? 'Manufacturer' : 'Own Stock';
        this.stepDonorId = null;
        this.stepReceived = this.doc.today;
        this.stepNotFitted = false;
        this.stepTakeOld = true;

        if ((kind === 'issue' || kind === 'replace') && part)
        {
            const stock =
                this.stockOf(part);

            this.warehouseItems =
                stock.map(x => ({ label:`${x.warehouseName} : ${x.onHand} in stock`, value:x.warehouseId }));

            // The warehouse that can give it, when there is only one
            const able =
                stock.filter(x => x.onHand >= part.quantity);

            this.stepWarehouseId =
                able.length === 1 ? able[0].warehouseId : null;
        }

        this.stepOpen = true;

        this.cdr.detectChanges();
    }

    // Sales Warranty : the bikes in the stock of the showroom (any
    // model, any colour) a part can be taken from
    private loadDonors():
        void
    {
        const doc = this.doc;

        if (!doc)
        {
            return;
        }

        this.http
            .get<any[]>(`${this.api}/${doc.publicId}/donors`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:bikes =>
                {
                    this.donorItems =
                        (bikes ?? []).map(x => ({ label:`${x.chassisNo} : ${('' + (x.modelName ?? '')).replace('Motor Bikes - ', '')}`, value:x.motorBikeUnitId }));

                    this.cdr.detectChanges();
                },
                error:() =>
                {
                    this.donorItems = [];

                    this.toast.error('Another Chassis', 'The stock bikes could not be loaded.');
                }
            });
    }

    closeStep():
        void
    {
        this.stepOpen = false;

        this.cdr.detectChanges();
    }

    onStepDate(date: Date):
        void
    {
        this.stepDate = iso(date);
    }

    saveStep():
        void
    {
        const doc = this.doc;

        if (this.runner.busy || !doc)
        {
            return;
        }

        const kind = this.stepKind;

        const part = this.stepPart;

        const fromStock =
            kind === 'replace' && this.stepSource === 'Own Stock' && !this.stepFinishing;

        if (kind === 'replace' && !this.stepFinishing && !fromStock && !this.stepReceived)
        {
            this.toast.warning('Received Date', 'Give the day the part of the manufacturer came.');

            return;
        }

        if (this.stepFits && !this.stepDate)
        {
            this.toast.warning('Date', 'Give the date.');

            return;
        }

        if (kind === 'replace' && !this.stepFinishing && this.stepSource === 'Another Chassis' && !this.stepDonorId)
        {
            this.toast.warning('Chassis', 'Pick the chassis the part is taken from.');

            return;
        }

        if ((kind === 'issue' || fromStock) && !this.stepWarehouseId)
        {
            this.toast.warning('Warehouse', 'Pick the warehouse the part goes out of.');

            return;
        }

        if ((kind === 'receive' || kind === 'refill') && !this.stepRef.trim())
        {
            this.toast.warning('Reference No', 'Give the reference no of the receiving.');

            return;
        }

        if (kind === 'work' && this.stepWorkBy === 'Outside' && !this.stepVendor.trim())
        {
            this.toast.warning('Outside Workshop', 'Give the name of the outside workshop.');

            return;
        }

        const cost = Number(String(this.stepCost).replace(/,/g, '')) || 0;

        const body =
        {
            date:this.stepDate,
            note:this.stepNote.trim(),
            warehouseId:this.stepWarehouseId,
            workBy:this.stepWorkBy,
            vendor:this.stepVendor.trim(),
            cost,
            borneBy:this.stepBorneBy,
            reference:this.stepRef.trim(),
            source:this.stepSource,
            donorUnitId:this.stepDonorId,
            receivedDate:this.stepReceived,
            notFitted:this.stepNotFitted,
            takeDefective:this.stepTakeOld
        };

        const url =
            kind === 'deliver' || !part
                ? `${this.api}/${doc.publicId}/deliver`
                : `${this.api}/${doc.publicId}/parts/${part.partId}/${kind}`;

        const text = this.stepText;

        this.stepOpen = false;

        this.cdr.detectChanges();

        setTimeout(() =>
            this.runner
                .run<Settlement>(
                    text.title,
                    `Please wait while ${doc.claimNo} is being saved...`,
                    text.done,
                    this.http.put<Settlement>(url, body))
                .subscribe(
                {
                    next:saved =>
                    {
                        this.toast.success('Saved', `${doc.claimNo} : ${text.done}`);

                        // The delivery ends the settlement : back to the
                        // list (owner 2026-12-30 : every operational update
                        // leads to the list). A step of a part keeps the
                        // settlement open : its other parts follow.
                        if (kind === 'deliver')
                        {
                            this.goToList();

                            return;
                        }

                        this.fill(saved);
                    },
                    error:error =>
                    {
                        // The pop-up comes back with what was typed
                        this.stepOpen = true;

                        this.failed(error, 'The step could not be saved.');
                    }
                }));
    }

    clearPart(part: SettlementPart):
        void
    {
        const doc = this.doc;

        if (this.runner.busy || !doc)
        {
            return;
        }

        this.confirmDialog.open(
            'Clear The Entry',
            `Clear what is recorded for ${part.partName} ? The part starts again.`,
            (): void =>
            {
                setTimeout(() =>
                    this.runner
                        .run<Settlement>(
                            'Clearing The Entry',
                            `Please wait while ${part.partName} is being cleared...`,
                            'Entry cleared.',
                            this.http.put<Settlement>(`${this.api}/${doc.publicId}/parts/${part.partId}/reset`, {}))
                        .subscribe(
                        {
                            next:saved =>
                            {
                                this.toast.success('Cleared', `${part.partName} starts again.`);

                                this.fill(saved);
                            },
                            error:error => this.failed(error, 'The entry could not be cleared.')
                        }));
            },
            'Clear',
            'Cancel');
    }

    deliver():
        void
    {
        if (!this.allDone)
        {
            this.toast.info('Not Ready', 'Finish every part first : a replaced part is fitted, a repair or a repaint is recorded.');

            return;
        }

        this.openStep('deliver', null);
    }
}
