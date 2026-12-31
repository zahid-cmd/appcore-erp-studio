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

import { dataUrlBytes, makeZip } from './claim-zip';
import { BikeShelfComponent } from '../../../../sales-operations/shared/bike-shelf/bike-shelf';
import { SalesInvoiceBikeUnit } from '../../../../sales-operations/shared/sales-invoice/sales-invoice.model';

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
    forkJoin,
    timer
}
from 'rxjs';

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
import { StepTabsComponent, StepTabsStep } from '../../../../../shared/components/layout/step-tabs/step-tabs';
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
import { WorkBranchService } from '../../../../../core/authentication/work-branch.service';
import { AuthenticationStorageService } from '../../../../../core/authentication/authentication-storage.service';
import { wsDay } from '../../../../service-operations/shared/ws.models';


//===============================================================
// Model (the API answers in camelCase)
//===============================================================

type Mode =
    'list' | 'add' | 'edit' | 'view';

interface ClaimPart
{
    sparePartId: number;
    partCode: string;
    partNumber: string;
    partName: string;
    unit: string;
    quantity: number;
    faultNote: string;

    // Replace / Repair / Repaint
    action: string;
}

interface Claim
{
    id: number;
    publicId: string;
    claimNo: string;
    claimDate: string;
    branchId: number;
    branchName: string;
    customerId: number | null;
    customerName: string;
    customerPhone: string;
    serviceVehicleId: number | null;
    chassisNo: string;
    engineNo: string;
    registrationNo: string;
    brandManagementId: number;
    brandName: string;
    modelName: string;
    ourSale: boolean;
    saleDate: string;

    // Service / Sales; Sales : the stock bike and its invoice
    kind: string;
    motorBikeUnitId: number | null;
    salesInvoiceNo: string;
    policyName: string;
    warrantyUntil: string;
    kmLimit: number | null;
    odometerKm: number | null;
    problem: string;
    status: string;
    manufacturerRef: string;
    decisionDate: string;
    decisionNote: string;

    emailDate: string;

    emailNote: string;

    processDate: string;

    processNote: string;

    settledDate: string;

    remarks: string;
    partCount: number;
    partsText: string;
    parts: ClaimPart[];
}

// A bike found for a claim, or a customer with no bike here yet
interface FoundBike
{
    serviceVehicleId: number | null;
    customerOnly: boolean;
    customerId: number | null;
    customerName: string;
    mobile: string;
    chassisNo: string;
    engineNo: string;
    registrationNo: string;
    brandManagementId: number | null;
    brandName: string;
    modelName: string;
    saleDate: string;
    ourSale: boolean;
    label: string;

    // Sales Warranty : a bike of the showroom stock
    motorBikeUnitId?: number | null;
    stockNote?: string;
}

interface Coverage
{
    covered: boolean;
    message: string;
    policyName: string;
    warrantyUntil: string;
    kmLimit: number | null;
}

interface Option
{
    id: number;
    code: string;
    name: string;
    partNumber: string;
    unit: string;
}

function statusColor(status: string): string
{
    switch (status)
    {
        case 'Approved':
            return '#16a34a';

        case 'Emailed':
            return '#2563eb';

        case 'Processing':
            return '#7c3aed';

        case 'Settled':
            return '#0f766e';

        case 'Pending':
            return '#d97706';

        case 'Rejected':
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
// Service Warranty Claims (Warranty Management > Service Warranty)
// Owner 2026-12-30 : this is the SERVICE warranty page (a sold bike,
// ours or another showroom's). Save does the claim; after it the
// claim is followed by actions : Email -> Approve / Reject (the
// manufacturer's answer, the action of every part confirmed) ->
// Settle (Processing : open for the warranty job) -> Settled when
// the warranty job is closed.
//
// Owner 2026-12-30 : kept simple. A claim = the customer, the bike
// and the part or parts under warranty. The warranty is counted
// from the sale date (our sale or another showroom's alike); no
// sale date or a sale date outside the coverage : no claim. Pending
// until the manufacturer answers, then Approved or Rejected. The
// warranty job and the parts issue follow an Approved claim.
//===============================================================

@Component(
{
    selector:'service-warranty-claims',
    standalone:true,
    imports:
    [
        BikeShelfComponent,
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        StepTabsComponent,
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
    templateUrl:'./service-warranty-claims.html',
    styleUrl:'./service-warranty-claims.css'
})
export class ServiceWarrantyClaimsPage
implements OnInit
{
    private readonly http = inject(HttpClient);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progressDialog = inject(ProgressDialogService);

    // Delete / Restore run behind the progress dialog
    private readonly runner =
        new ProgressRunner(this.progressDialog, () => this.cdr.detectChanges());
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);
    private readonly workBranch = inject(WorkBranchService);
    private readonly authStorage = inject(AuthenticationStorageService);

    // Sales Warranty (owner 2026-12-31) : the same page for a bike of
    // the showroom stock, found defective at PDI or at delivery. The
    // route says which of the two it is (data kind 'Sales').
    readonly sales =
        this.route.snapshot.data?.['kind'] === 'Sales';

    readonly pageName =
        this.sales ? 'Sales Warranty' : 'Service Warranty';

    private readonly api =
        `${environment.apiUrl}/warranty-management/`
        + (this.sales ? 'sales-warranty/sales-warranty-claims' : 'service-warranty/service-warranty-claims');

    readonly day = wsDay;
    readonly color = statusColor;

    mode:
        Mode = 'list';

    loading =
        false;

    loadFailed =
        false;

    saving =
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

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Pending', label:'Pending' },
        { id:'Emailed', label:'Emailed' },
        { id:'Approved', label:'Approved' },
        { id:'Processing', label:'Processing' },
        { id:'Settled', label:'Settled' },
        { id:'Rejected', label:'Rejected' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    selectedTab =
        'all';

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        // Two lines a row (owner 2026-12-30) : the second line is small
        { header:'Claim No', field:'claimNo', subField:'dateText', width:'215px', align:'left' },
        ...(this.sales
            ? [
                { header:'Bike', field:'bikeText', subField:'chassisNo', width:'280px', align:'left' },
                { header:'Stock', field:'stockText', subField:'stockLine', width:'220px', align:'left' }
              ] as ListTableColumn[]
            : [
                { header:'Customer', field:'customerName', subField:'customerPhone', width:'190px', align:'left' },
                { header:'Bike', field:'bikeText', subField:'chassisNo', width:'250px', align:'left' },
                { header:'Sold On', field:'saleText', subField:'untilLine', width:'170px', align:'left' }
              ] as ListTableColumn[]),
        { header:'Parts', field:'partsText', subField:'partsLine', width:'250px', align:'left' },
        { header:'Follow Up', field:'followText', subField:'followLine', width:'200px', align:'left' },
        { header:'Status', field:'status', width:'120px', align:'left', dotField:'statusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
    ];

    readonly listActions =
        { view:true, edit:true, delete:true };

    private all:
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
    // Form
    //-----------------------------------------------------------

    // The form in steps, like the job card pages : no scrolling
    readonly steps:
        StepTabsStep[] =
    [
        { id:'bike', label:this.sales ? 'Stock Bike' : 'Customer & Bike' },
        { id:'parts', label:'Problem & Parts' },
        { id:'images', label:'Parts & Document Image' }
    ];

    step =
        'bike';

    doc:
        Claim | null = null;

    today =
        '';

    brands:
        Option[] = [];

    brandItems:
        { label:string; value:number }[] = [];

    claimNo =
        '';

    claimDate =
        '';

    // Finding the bike
    findText =
        '';

    finding =
        false;

    found:
        FoundBike[] | null = null;

    // The customer and the bike of the claim
    customerId:
        number | null = null;

    customerName =
        '';

    customerPhone =
        '';

    serviceVehicleId:
        number | null = null;

    // Sales Warranty : the stock bike; "In Stock" / "Invoiced <no>"
    motorBikeUnitId:
        number | null = null;

    stockNote =
        '';

    chassisNo =
        '';

    engineNo =
        '';

    registrationNo =
        '';

    brandId =
        0;

    modelName =
        '';

    ourSale =
        false;

    saleDate =
        '';

    // The sale date comes from our record : not typed here
    saleDateFixed =
        false;

    odometer =
        '';

    problem =
        '';

    remarks =
        '';

    coverage:
        Coverage | null = null;

    // Parts
    partOptions:
        Option[] = [];

    partItems:
        { label:string; value:number }[] = [];

    pickPartId:
        number | null = null;

    pickQty =
        '1';

    pickFault =
        '';

    // What is to be done with the part
    readonly partActions =
        ['Replace', 'Repair', 'Repaint'];

    pickAction =
        'Replace';

    // Pictures of the defective parts (step 3) : 12 boxes. A picture
    // is shrunk here before it is sent; changed = picked in this visit
    images:
        { slotNo:number; caption:string; dataUrl:string; changed:boolean }[] = this.emptyPics();

    // false while a saved claim's pictures are still being read : a
    // Save then leaves the pictures untouched
    imagesReady =
        true;

    private imagesFor =
        '';

    previewUrl =
        '';

    get picCount(): number
    {
        return this.images.filter(x => x.dataUrl).length;
    }

    private emptyPics(): { slotNo:number; caption:string; dataUrl:string; changed:boolean }[]
    {
        return Array.from({ length:12 }, (_, i) => ({ slotNo:i + 1, caption:'', dataUrl:'', changed:false }));
    }

    readonly actionItems =
        this.partActions.map(x => ({ label:x, value:x }));

    parts:
        ClaimPart[] = [];

    // The manufacturer's answer (pop-up)
    decideOpen =
        false;

    decideApprove =
        true;

    decideRef =
        '';

    decideDate =
        '';

    decideNote =
        '';

    // Approve : the action the manufacturer confirmed for each part
    decideParts:
        ClaimPart[] = [];

    // Email / Settle (pop-up) : a date and a note
    stepOpen =
        false;

    stepKind:
        'email' | 'settle' = 'email';

    stepDate =
        '';

    stepNote =
        '';

    get isView(): boolean
    {
        return this.mode === 'view';
    }

    get isPending(): boolean
    {
        return this.doc?.status === 'Pending';
    }

    get isEmailed(): boolean
    {
        return this.doc?.status === 'Emailed';
    }

    get isApproved(): boolean
    {
        return this.doc?.status === 'Approved';
    }

    // The follow up of a saved claim, one line per step done
    get track(): { icon:string; label:string; date:string; text:string }[]
    {
        const doc = this.doc;

        if (!doc)
        {
            return [];
        }

        const lines:
            { icon:string; label:string; date:string; text:string }[] = [];

        if (doc.emailDate)
        {
            lines.push({ icon:'fas fa-envelope', label:'Emailed', date:doc.emailDate, text:doc.emailNote });
        }

        if (doc.decisionDate)
        {
            lines.push(
            {
                icon:doc.status === 'Rejected' ? 'fas fa-circle-xmark' : 'fas fa-circle-check',
                label:doc.status === 'Rejected' ? 'Rejected By Manufacturer' : 'Approved By Manufacturer',
                date:doc.decisionDate,
                text:[doc.manufacturerRef ? `Ref ${doc.manufacturerRef}` : '', doc.decisionNote].filter(x => x).join(' : ')
            });
        }

        if (doc.processDate)
        {
            lines.push({ icon:'fas fa-screwdriver-wrench', label:'Sent For Settlement', date:doc.processDate, text:doc.processNote });
        }

        if (doc.settledDate)
        {
            lines.push({ icon:'fas fa-flag-checkered', label:'Settled', date:doc.settledDate, text:'' });
        }

        return lines;
    }

    // The bike comes from our list : its boxes are not typed
    get bikeLocked(): boolean
    {
        return this.isView || this.sales || this.serviceVehicleId !== null;
    }

    asDate(text: string): Date | null
    {
        return toDate(text);
    }

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/') ? 'view'
            : url.includes('/edit/') ? 'edit'
            : url.includes('/add') ? 'add'
            : 'list';

        if (this.mode === 'list')
        {
            this.loadList();

            return;
        }

        this.loadLookups();

        if (this.mode === 'add')
        {
            return;
        }

        this.loadClaim(this.route.snapshot.paramMap.get('id') ?? '');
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
            .get<Claim[]>(this.api)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:claims =>
                {
                    this.all =
                        (claims ?? []).map(x => ({
                            ...x,
                            dateText:wsDay(x.claimDate),
                            saleText:wsDay(x.saleDate),
                            untilText:wsDay(x.warrantyUntil),
                            bikeText:`${x.brandName} ${x.modelName}`.trim(),
                            untilLine:x.warrantyUntil ? `Warranty until ${wsDay(x.warrantyUntil)}` : '',
                            stockText:x.salesInvoiceNo ? `Invoiced ${x.salesInvoiceNo}` : 'In Stock',
                            stockLine:x.salesInvoiceNo ? `${x.customerName} ${x.customerPhone}`.trim() : 'Not sold yet',
                            partsLine:`${x.partCount} part(s)`,
                            followText:
                                x.settledDate ? `Settled ${wsDay(x.settledDate)}`
                                : x.processDate ? `In settlement ${wsDay(x.processDate)}`
                                : x.decisionDate ? `${x.status === 'Rejected' ? 'Rejected' : 'Approved'} ${wsDay(x.decisionDate)}`
                                : x.emailDate ? `Emailed ${wsDay(x.emailDate)}`
                                : 'Not emailed yet',
                            followLine:x.manufacturerRef ? `Ref ${x.manufacturerRef}` : '',
                            statusColor:statusColor(x.status)
                        }));

                    this.loading = false;

                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;

                    this.failed(error, 'Warranty claims could not be loaded.');
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const matched =
            this.all.filter(x =>
                (this.selectedTab === 'all' || x.status === this.selectedTab)
                && (!find
                    || [x.claimNo, x.customerName, x.customerPhone, x.bikeText, x.chassisNo, x.engineNo, x.partsText, x.manufacturerRef, x.status]
                        .some(v => String(v ?? '').toLowerCase().includes(find))));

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

    add():
        void
    {
        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    //-----------------------------------------------------------
    // Sales Warranty : the Stock Bike Shelf (owner 2026-12-31), the
    // Motor Bike Shelf of the sales invoice in its pick-one form
    //-----------------------------------------------------------

    shelfOpen =
        false;

    shelfLoading =
        false;

    shelfUnits:
        SalesInvoiceBikeUnit[] = [];

    private shelfBikes:
        any[] = [];

    openShelf():
        void
    {
        if (this.shelfLoading)
        {
            return;
        }

        this.shelfLoading = true;

        this.cdr.detectChanges();

        const branchId =
            this.mode === 'add' ? this.branchId() : this.doc?.branchId ?? this.branchId();

        // the pictures are served beside the API
        const root =
            environment.apiUrl.replace(/\/+$/, '').replace(/\/api$/i, '');

        this.http
            .get<any[]>(`${this.api}/shelf`, { params:new HttpParams().set('branchId', branchId) })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:bikes =>
                {
                    this.shelfBikes = bikes ?? [];

                    this.shelfUnits =
                        this.shelfBikes.map(x =>
                        {
                            const path = ('' + (x.imagePath ?? '')).trim();

                            return {
                                MotorBikeUnitId:x.motorBikeUnitId,
                                ProductId:x.productId,
                                ProductCode:x.productCode,
                                ProductName:x.productName,
                                ProductSubCategoryId:x.productSubCategoryId,
                                ModelName:x.modelName,
                                ColorName:x.colorName,
                                ChassisNo:x.chassisNo,
                                EngineNo:x.engineNo,
                                KeyNo:x.keyNo,
                                BatteryNo:x.batteryNo,
                                ManufactureYear:x.manufactureYear ?? null,
                                CkdStatus:x.ckdStatus,
                                StockInDate:x.stockInDate,
                                Mrp:0,
                                OnInvoiceNo:'',
                                ImageUrl:!path || /^(https?:|blob:|data:)/i.test(path) ? path : `${root}/${path.replace(/^\/+/, '')}`,
                                Note:x.stockNote
                            };
                        });

                    this.shelfLoading = false;
                    this.shelfOpen = true;

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.shelfLoading = false;

                    this.failed(error, 'The stock bikes could not be loaded.');
                }
            });
    }

    closeShelf():
        void
    {
        this.shelfOpen = false;

        this.cdr.detectChanges();
    }

    onShelfPick(unitIds: number[]):
        void
    {
        const bike =
            this.shelfBikes.find(x => x.motorBikeUnitId === (unitIds ?? [])[0]);

        this.shelfOpen = false;

        if (!bike)
        {
            this.cdr.detectChanges();

            return;
        }

        this.pickBike(
        {
            serviceVehicleId:null,
            customerOnly:false,
            customerId:bike.customerId ?? null,
            customerName:bike.customerName ?? '',
            mobile:bike.mobile ?? '',
            chassisNo:bike.chassisNo,
            engineNo:bike.engineNo,
            registrationNo:'',
            brandManagementId:bike.brandManagementId ?? null,
            brandName:bike.brandName ?? '',
            modelName:bike.productName,
            saleDate:'',
            ourSale:true,
            label:bike.chassisNo,
            motorBikeUnitId:bike.motorBikeUnitId,
            stockNote:bike.stockNote
        });

        this.cdr.detectChanges();
    }

    // Sales Warranty : the warranty records of the delivered bikes
    openRecords():
        void
    {
        void this.router.navigate(['../records'], { relativeTo:this.route });
    }

    view(row: any):
        void
    {
        void this.router.navigate(['../view', row.publicId], { relativeTo:this.route });
    }

    edit(row: any):
        void
    {
        // Only a Pending claim is changed; the others open to view
        void this.router.navigate([row.status === 'Pending' ? '../edit' : '../view', row.publicId], { relativeTo:this.route });
    }

//-----------------------------------------------------------
    // List : Delete (row), Restore and History (command bar), as on
    // every list page
    //-----------------------------------------------------------

    deleteClaim(row: any):
        void
    {
        if (this.runner.busy)
        {
            return;
        }

        if (row.status !== 'Pending' && row.status !== 'Cancelled')
        {
            this.toast.info('Delete Not Allowed', `${row.claimNo} is ${row.status} : only a Pending or a Cancelled claim can be deleted.`);

            return;
        }

        this.confirmDialog.open(
            `Delete ${this.pageName} Claim`,
            `Are you sure you want to delete ${row.claimNo} of ${this.sales ? row.chassisNo : row.customerName} ?`,
            (): void =>
            {
                setTimeout(() =>
                    this.runner
                        .run(
                            'Deleting The Claim',
                            `Please wait while ${row.claimNo} is being deleted...`,
                            'Claim deleted.',
                            this.http.delete(`${this.api}/${row.publicId}`))
                        .subscribe(
                        {
                            next:() =>
                            {
                                this.toast.success('Delete Successful', `${row.claimNo} deleted.`);

                                this.loadList();
                            },
                            error:error => this.failed(error, 'The warranty claim could not be deleted.')
                        }));
            });
    }

    restore():
        void
    {
        if (this.runner.busy)
        {
            return;
        }

        this.confirmDialog.open(
            `Restore ${this.pageName} Claim`,
            'Restore the most recently deleted claim ?',
            (): void =>
            {
                setTimeout(() =>
                    this.runner
                        .run<any>(
                            'Restoring',
                            'Please wait while the most recently deleted claim is being restored...',
                            'Claim restored.',
                            this.http.put(`${this.api}/restore`, {}))
                        .subscribe(
                        {
                            next:answer =>
                            {
                                this.toast.success('Restore Successful', `${answer?.code ?? answer?.Code ?? 'The claim'} has been restored.`);

                                this.loadList();
                            },
                            error:error =>
                            {
                                if (error?.status === 404)
                                {
                                    this.toast.info('No Data to Restore', 'There is no deleted claim to restore.');

                                    return;
                                }

                                this.failed(error, 'The warranty claim could not be restored.');
                            }
                        }));
            },
            'Restore',
            'Cancel',
            'primary');
    }

    historyOpened =
        false;

    historyTitle =
        `${this.pageName} · History`;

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
                        (list ?? []).map(h =>
                        ({
                            title:h.activityTitle ?? h.ActivityTitle,
                            description:h.activityDescription ?? h.ActivityDescription,
                            user:h.performedByName ?? h.PerformedByName ?? 'System',
                            dateTime:new Date(h.performedDate ?? h.PerformedDate).toLocaleString(),
                            badge:h.activityType ?? h.ActivityType
                        }));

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

    goToList():
        void
    {
        void this.router.navigate([this.mode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
    }

    // The Back arrow. A claim opened from Manufacturer Claims goes
    // back to that brand's statement (owner 2027-01-01); a saved
    // update still leads to the claim list (goToList).
    goBack():
        void
    {
        const query = this.route.snapshot.queryParamMap;

        const brand = Number(query.get('mfc')) || 0;

        if (brand > 0 && this.mode !== 'add')
        {
            void this.router.navigate(
                ['../../..', 'manufacturer-claims', 'view', brand],
                { relativeTo:this.route, queryParams:{ from:query.get('from'), to:query.get('to'), dash:query.get('dash') } });

            return;
        }

        // opened from Warranty Dashboard : back to it
        if (query.get('dash') && this.mode !== 'add')
        {
            void this.router.navigate(['../../..', 'warranty-dashboard', 'list'], { relativeTo:this.route });

            return;
        }

        this.goToList();
    }

    //-----------------------------------------------------------
    // Form : loading
    //-----------------------------------------------------------

    // Add : the working branch is not a Service Center (owner
    // 2026-12-31) : said on the form, Save is refused
    branchIssue = '';

    private loadLookups():
        void
    {
        this.http
            .get<{ today:string; branchIssue:string; brands:Option[] }>(
                `${this.api}/lookups`,
                { params:new HttpParams().set('branchId', this.branchId()) })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:lookups =>
                {
                    this.today = lookups?.today ?? '';
                    this.branchIssue = lookups?.branchIssue ?? '';
                    this.brands = lookups?.brands ?? [];
                    this.brandItems = this.brands.map(x => ({ label:x.name, value:x.id }));

                    if (this.mode === 'add')
                    {
                        this.claimDate = this.today;

                        this.peekNo();
                    }

                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The claim lists could not be loaded.')
            });
    }

    private branchId():
        number
    {
        // the branch the user works in (the top bar)
        return this.workBranch.branchIdOr(Number((this.authStorage.getUser() as any)?.branchId) || 0);
    }

    private peekNo():
        void
    {
        const params =
            new HttpParams().set('branchId', this.branchId()).set('date', this.claimDate);

        this.http
            .get<{ claimNo:string }>(`${this.api}/next-no`, { params })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:x =>
                {
                    this.claimNo = x?.claimNo ?? '';

                    this.cdr.detectChanges();
                },
                // the number is only a preview : the save gives the real one
                error:() => undefined
            });
    }

    private loadClaim(publicId: string):
        void
    {
        this.loading = true;

        this.cdr.detectChanges();

        this.http
            .get<Claim>(`${this.api}/${publicId}`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:claim =>
                {
                    this.loading = false;

                    this.fill(claim);
                },
                error:error =>
                {
                    this.loading = false;

                    this.failed(error, 'The warranty claim could not be loaded.');
                }
            });
    }

    //-----------------------------------------------------------
    // Form : the pictures of the defective parts
    //-----------------------------------------------------------

    private loadPics(claim: Claim):
        void
    {
        if (this.imagesFor === claim.publicId)
        {
            return;
        }

        this.imagesFor = claim.publicId;

        this.images = this.emptyPics();

        this.imagesReady = false;

        this.http
            .get<{ slotNo:number; caption:string; dataUrl:string }[]>(`${this.api}/${claim.publicId}/images`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:list =>
                {
                    for (const item of list ?? [])
                    {
                        const box = this.images.find(x => x.slotNo === item.slotNo);

                        if (box)
                        {
                            box.caption = item.caption ?? '';

                            box.dataUrl = item.dataUrl ?? '';
                        }
                    }

                    this.imagesReady = true;

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    // not ready : a Save leaves the pictures as they are
                    this.imagesFor = '';

                    this.failed(error, 'The pictures could not be loaded.');
                }
            });
    }

    onPick(pic: { slotNo:number; caption:string; dataUrl:string; changed:boolean }, event: Event):
        void
    {
        const input = event.target as HTMLInputElement;

        const file = input.files?.[0];

        input.value = '';

        if (!file)
        {
            return;
        }

        if (!file.type.startsWith('image/'))
        {
            this.toast.warning('Picture', 'Pick a picture file.');

            return;
        }

        this.shrink(file)
            .then(dataUrl =>
            {
                pic.dataUrl = dataUrl;

                pic.changed = true;

                this.cdr.detectChanges();
            })
            .catch(() => this.toast.warning('Picture', 'The picture could not be read. Pick another one.'));
    }

    removePic(pic: { slotNo:number; caption:string; dataUrl:string; changed:boolean }):
        void
    {
        pic.dataUrl = '';

        pic.caption = '';

        pic.changed = false;

        this.cdr.detectChanges();
    }

    // The longest side comes down to 1600 px, kept as JPEG : a phone
    // picture of several MB becomes a few hundred KB
    private shrink(file: File): Promise<string>
    {
        return new Promise((resolve, reject) =>
        {
            const url = URL.createObjectURL(file);

            const img = new Image();

            img.onload = () =>
            {
                URL.revokeObjectURL(url);

                const scale = Math.min(1, 1600 / Math.max(img.width, img.height));

                const canvas = document.createElement('canvas');

                canvas.width = Math.max(1, Math.round(img.width * scale));

                canvas.height = Math.max(1, Math.round(img.height * scale));

                const context = canvas.getContext('2d');

                if (!context)
                {
                    reject(new Error('canvas'));

                    return;
                }

                context.fillStyle = '#ffffff';

                context.fillRect(0, 0, canvas.width, canvas.height);

                context.drawImage(img, 0, 0, canvas.width, canvas.height);

                let dataUrl = canvas.toDataURL('image/jpeg', 0.82);

                // still heavy (a very detailed picture) : press it harder
                if (dataUrl.length > 1_300_000)
                {
                    dataUrl = canvas.toDataURL('image/jpeg', 0.6);
                }

                resolve(dataUrl);
            };

            img.onerror = () =>
            {
                URL.revokeObjectURL(url);

                reject(new Error('image'));
            };

            img.src = url;
        });
    }

    // All the pictures to the PC, named by the claim : ready to be
    // attached to the mail to the manufacturer
    downloadAll():
        void
    {
        const name = (this.doc?.claimNo || this.claimNo || 'Claim').replace(/[^A-Za-z0-9-]/g, '');

        this.images
            .filter(x => x.dataUrl)
            .forEach((pic, index) =>
            {
                setTimeout(() =>
                {
                    const link = document.createElement('a');

                    link.href = pic.dataUrl;

                    link.download = `${name}-${String(pic.slotNo).padStart(2, '0')}.${pic.dataUrl.startsWith('data:image/png') ? 'png' : 'jpg'}`;

                    document.body.appendChild(link);

                    link.click();

                    link.remove();
                }, index * 350);
            });
    }

    // The same pictures in ONE zip file, named by the claim (owner
    // 2026-12-31) : one attachment for the mail
    downloadZip():
        void
    {
        const name = (this.doc?.claimNo || this.claimNo || 'Claim').replace(/[^A-Za-z0-9-]/g, '');

        const pics = this.images.filter(x => x.dataUrl);

        if (pics.length === 0)
        {
            return;
        }

        try
        {
            const blob =
                makeZip(
                    pics.map(pic =>
                    ({
                        name:`${name}-${String(pic.slotNo).padStart(2, '0')}.${pic.dataUrl.startsWith('data:image/png') ? 'png' : 'jpg'}`,
                        data:dataUrlBytes(pic.dataUrl)
                    })));

            const url = URL.createObjectURL(blob);

            const link = document.createElement('a');

            link.href = url;

            link.download = `${name}.zip`;

            document.body.appendChild(link);

            link.click();

            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 2000);
        }
        catch
        {
            this.toast.error('Download Zip', 'The zip file could not be made.');
        }
    }

    private fill(claim: Claim):
        void
    {
        // An edit of a claim that is not Pending any more : view it
        if (this.mode === 'edit' && claim.status !== 'Pending')
        {
            this.mode = 'view';
        }

        this.doc = claim;

        this.loadPics(claim);

        this.claimNo = claim.claimNo;
        this.claimDate = claim.claimDate;
        this.customerId = claim.customerId;
        this.customerName = claim.customerName;
        this.customerPhone = claim.customerPhone;
        this.serviceVehicleId = claim.serviceVehicleId;
        this.motorBikeUnitId = claim.motorBikeUnitId ?? null;
        this.stockNote = claim.salesInvoiceNo ? `Invoiced ${claim.salesInvoiceNo}` : 'In Stock';
        this.chassisNo = claim.chassisNo;
        this.engineNo = claim.engineNo;
        this.registrationNo = claim.registrationNo;
        this.brandId = claim.brandManagementId;
        this.modelName = claim.modelName;
        this.ourSale = claim.ourSale;
        this.saleDate = claim.saleDate;
        this.saleDateFixed = claim.serviceVehicleId !== null;
        this.odometer = claim.odometerKm ? String(claim.odometerKm) : '';
        this.problem = claim.problem;
        this.remarks = claim.remarks;
        this.parts = (claim.parts ?? []).map(x => ({ ...x }));

        this.coverage =
        {
            covered:true,
            message:'',
            policyName:claim.policyName,
            warrantyUntil:claim.warrantyUntil,
            kmLimit:claim.kmLimit
        };

        if (this.mode === 'edit')
        {
            this.loadParts();
        }

        this.cdr.detectChanges();
    }

    //-----------------------------------------------------------
    // Form : the bike
    //-----------------------------------------------------------

    // The list comes while typing (from 3 letters), like a search
    // box : no need to press Find
    private findTimer:
        any = null;

    private findSeq =
        0;

    // the search on its way : a new one stops it, so the server
    // never works on a word that is typed over already
    private findCall:
        { unsubscribe(): void } | null = null;

    onFindText(value: any):
        void
    {
        this.findText = '' + (value ?? '');

        clearTimeout(this.findTimer);

        if (this.findText.trim().length < 3)
        {
            this.findCall?.unsubscribe();
            this.findCall = null;
            this.findSeq++;
            this.finding = false;
            this.found = null;

            this.cdr.detectChanges();

            return;
        }

        this.findTimer = setTimeout(() => this.findBikes(), 400);
    }

    findBikes():
        void
    {
        clearTimeout(this.findTimer);

        const find =
            this.findText.trim();

        if (find.length < 3)
        {
            this.toast.warning(
                'Find the bike',
                this.sales
                    ? 'Type at least 3 letters or digits : chassis, engine no or model.'
                    : 'Type at least 3 letters or digits : chassis, engine, registration no, mobile or name.');

            return;
        }

        this.finding = true;

        // only the answer of the last search is shown
        const seq = ++this.findSeq;

        this.findCall?.unsubscribe();

        this.cdr.detectChanges();

        this.findCall =
        this.http
            .get<FoundBike[]>(
                `${this.api}/bikes`,
                {
                    params:
                        new HttpParams()
                            .set('find', find)
                            .set('branchId', this.mode === 'add' ? this.branchId() : this.doc?.branchId ?? this.branchId())
                })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:bikes =>
                {
                    if (seq !== this.findSeq)
                    {
                        return;
                    }

                    this.finding = false;
                    this.found = bikes ?? [];

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.finding = false;

                    this.failed(error, 'The bikes could not be searched.');
                }
            });
    }

    pickBike(bike: FoundBike):
        void
    {
        this.found = null;
        this.findText = '';

        this.motorBikeUnitId = bike.motorBikeUnitId ?? null;
        this.stockNote = bike.stockNote ?? '';

        this.customerId = bike.customerId;
        this.customerPhone = bike.mobile ?? '';

        // the finder gives "name - mobile" : the name alone is kept
        const name = (bike.customerName ?? '').trim();
        const tail = ` - ${this.customerPhone}`;

        this.customerName =
            this.customerPhone && name.endsWith(tail)
                ? name.substring(0, name.length - tail.length).trim()
                : name;

        this.serviceVehicleId = bike.customerOnly ? null : bike.serviceVehicleId;
        this.chassisNo = bike.chassisNo;
        this.engineNo = bike.engineNo;
        this.registrationNo = bike.registrationNo;
        this.modelName = bike.modelName;
        this.ourSale = bike.ourSale;
        this.saleDate = bike.saleDate;

        // our list knows the date : it is not typed again
        this.saleDateFixed = this.serviceVehicleId !== null && !!bike.saleDate;

        // a stock bike : no sale yet, the day of the claim stands for it
        if (this.sales)
        {
            this.saleDate = this.claimDate;
            this.saleDateFixed = true;
        }

        this.setBrand(bike.brandManagementId ?? 0);

        this.checkCoverage();
    }

    // Change : the customer and the bike are taken away, the
    // find box is ready for another one
    changeCustomer():
        void
    {
        this.customerId = null;
        this.customerName = '';
        this.customerPhone = '';
        this.findText = '';

        this.clearBike();
    }

    // A bike that is not in our lists : everything is typed
    clearBike():
        void
    {
        this.found = null;
        this.serviceVehicleId = null;
        this.motorBikeUnitId = null;
        this.stockNote = '';
        this.chassisNo = '';
        this.engineNo = '';
        this.registrationNo = '';
        this.modelName = '';
        this.ourSale = false;
        this.saleDate = '';
        this.saleDateFixed = false;
        this.coverage = null;

        this.setBrand(0);

        this.cdr.detectChanges();
    }

    onBrand(value: any):
        void
    {
        this.setBrand(Number(value) || 0);

        this.checkCoverage();
    }

    // The parts are of the brand : another brand empties them
    private setBrand(brandId: number):
        void
    {
        if (brandId === this.brandId)
        {
            return;
        }

        this.brandId = brandId;
        this.parts = [];
        this.pickPartId = null;

        this.loadParts();
    }

    private loadParts():
        void
    {
        this.partOptions = [];
        this.partItems = [];

        if (!this.brandId)
        {
            this.cdr.detectChanges();

            return;
        }

        this.http
            .get<Option[]>(`${this.api}/parts`, { params:new HttpParams().set('brandId', this.brandId) })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:parts =>
                {
                    this.partOptions = parts ?? [];

                    this.partItems =
                        this.partOptions.map(x => ({
                            label:[x.name, x.partNumber, x.code].filter(v => !!v).join(' - '),
                            value:x.id
                        }));

                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The parts could not be loaded.')
            });
    }

    onClaimDate(date: Date):
        void
    {
        this.claimDate = iso(date);

        if (this.mode === 'add')
        {
            this.peekNo();
        }

        this.checkCoverage();
    }

    onSaleDate(date: Date):
        void
    {
        this.saleDate = iso(date);

        this.checkCoverage();
    }

    // In warranty until ... / why no warranty can be given
    private checkCoverage():
        void
    {
        this.coverage = null;

        // a bike not delivered yet is covered : no period to check
        if (this.sales)
        {
            return;
        }

        if (!this.brandId || !this.saleDate)
        {
            this.cdr.detectChanges();

            return;
        }

        let params =
            new HttpParams()
                .set('brandId', this.brandId)
                .set('saleDate', this.saleDate)
                .set('claimDate', this.claimDate);

        if (this.serviceVehicleId !== null)
        {
            params = params.set('serviceVehicleId', this.serviceVehicleId);
        }

        this.http
            .get<Coverage>(`${this.api}/coverage`, { params })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:coverage =>
                {
                    this.coverage = coverage;

                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The warranty could not be checked.')
            });
    }

    //-----------------------------------------------------------
    // Form : the parts
    //-----------------------------------------------------------

    addPart():
        void
    {
        const part =
            this.partOptions.find(x => x.id === this.pickPartId);

        if (!part)
        {
            this.toast.warning('Part', 'Pick the part under warranty.');

            return;
        }

        const quantity =
            Number(this.pickQty);

        if (!(quantity > 0))
        {
            this.toast.warning('Part', 'Give the quantity.');

            return;
        }

        if (this.parts.some(x => x.sparePartId === part.id))
        {
            this.toast.warning('Part', `${part.name} is on the claim already.`);

            return;
        }

        this.parts =
        [
            ...this.parts,
            {
                sparePartId:part.id,
                partCode:part.code,
                partNumber:part.partNumber,
                partName:part.name,
                unit:part.unit,
                quantity,
                faultNote:this.pickFault.trim(),
                action:this.pickAction
            }
        ];

        this.pickPartId = null;

        this.pickQty = '1';

        this.pickFault = '';

        this.pickAction = 'Replace';

        this.cdr.detectChanges();
    }

    removePart(index: number):
        void
    {
        this.parts = this.parts.filter((_, i) => i !== index);

        this.cdr.detectChanges();
    }

    //-----------------------------------------------------------
    // Form : save, the manufacturer's answer, cancel
    //-----------------------------------------------------------

    private problemStep =
        'bike';

    private problemText():
        string
    {
        this.problemStep = 'bike';

        if (this.sales)
        {
            if (!this.motorBikeUnitId)
            {
                return 'Find the stock bike of the claim.';
            }

            this.problemStep = 'parts';

            return this.parts.length === 0 ? 'Add the defective part or parts.' : '';
        }

        if (!this.customerName.trim())
        {
            return 'Find the customer, or type the name.';
        }

        if (!this.customerPhone.trim())
        {
            return 'Give the mobile number of the customer.';
        }

        if (!this.chassisNo.trim())
        {
            return 'Give the chassis number of the bike.';
        }

        if (!this.brandId)
        {
            return 'Pick the brand of the bike.';
        }

        if (!this.modelName.trim())
        {
            return 'Give the model of the bike.';
        }

        if (!this.saleDate)
        {
            return 'Give the sale date of the bike : no warranty can be saved without it.';
        }

        if (this.coverage && !this.coverage.covered)
        {
            return this.coverage.message;
        }

        this.problemStep = 'parts';

        if (this.parts.length === 0)
        {
            return 'Add the part or parts under warranty.';
        }

        return '';
    }

    save():
        void
    {
        if (this.saving || this.isView)
        {
            return;
        }

        if (this.mode === 'add' && this.branchIssue)
        {
            this.toast.warning('Not Saved', this.branchIssue);

            return;
        }

        const problem =
            this.problemText();

        if (problem)
        {
            this.step = this.problemStep;

            this.toast.warning('Not Saved', problem);

            this.cdr.detectChanges();

            return;
        }

        const body =
        {
            claimDate:this.claimDate,
            branchId:this.mode === 'add' ? this.branchId() : this.doc?.branchId ?? 0,
            customerId:this.customerId,
            customerName:this.customerName.trim(),
            customerPhone:this.customerPhone.trim(),
            serviceVehicleId:this.serviceVehicleId,
            motorBikeUnitId:this.motorBikeUnitId,
            chassisNo:this.chassisNo.trim(),
            engineNo:this.engineNo.trim(),
            registrationNo:this.registrationNo.trim(),
            brandManagementId:this.brandId,
            modelName:this.modelName.trim(),
            saleDate:this.saleDate,
            odometerKm:Number(this.odometer) > 0 ? Math.round(Number(this.odometer)) : null,
            problem:this.problem.trim(),
            remarks:this.remarks.trim(),
            parts:this.parts,

            // null = the pictures are not touched (they were not read)
            images:
                this.imagesReady
                    ? this.images.filter(x => x.dataUrl).map(x => ({ slotNo:x.slotNo, caption:x.caption.trim(), dataUrl:x.changed ? x.dataUrl : '' }))
                    : null
        };

        this.saving = true;

        this.cdr.detectChanges();

        const adding =
            this.mode === 'add';

        const request =
            adding
                ? this.http.post<Claim>(this.api, body)
                : this.http.put<Claim>(`${this.api}/${this.doc?.publicId}`, body);

        this.startProgress(this.mode === 'edit' ? 'Updating The Claim' : 'Saving The Claim', 'Please wait...');

        // the timer keeps the dialog open at least MIN_PROGRESS_MS
        forkJoin(
        {
            claim:request,
            wait:timer(this.MIN_PROGRESS_MS)
        })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:({ claim }) =>
                {
                    this.stopProgressTimer();

                    this.progressDialog.update(100, 'Saved.');

                    setTimeout(() =>
                    {
                        this.progressDialog.close();

                        this.saving = false;

                        this.toast.success('Saved', `${claim.claimNo} is saved as Pending.`);

                        // back to the list (owner 2026-12-30)
                        void this.router.navigate([adding ? '../list' : '../../list'], { relativeTo:this.route });
                    }, 600);
                },
                error:error =>
                {
                    this.stopProgressTimer();

                    this.progressDialog.close();

                    this.saving = false;

                    this.failed(error, 'The warranty claim could not be saved.');
                }
            });
    }

    //-----------------------------------------------------------
    // Save progress (as on the voucher pages) : the bar climbs to
    // 90 % while the server works, stays open at least 3 seconds,
    // shows 100 % briefly, then closes
    //-----------------------------------------------------------

    private readonly MIN_PROGRESS_MS = 3000;

    private progressValue = 0;

    private progressTimer:
        ReturnType<typeof setInterval> | null = null;

    private startProgress(title: string, message: string):
        void
    {
        this.stopProgressTimer();

        this.progressValue = 0;

        this.progressDialog.show(title, message, false);

        this.progressTimer =
            setInterval(() =>
            {
                this.progressValue =
                    Math.min(90, this.progressValue + Math.max(0.4, (90 - this.progressValue) * 0.06));

                this.progressDialog.update(Math.round(this.progressValue));
            }, 100);
    }

    private stopProgressTimer():
        void
    {
        if (this.progressTimer)
        {
            clearInterval(this.progressTimer);

            this.progressTimer = null;
        }
    }

    openDecide(approve: boolean):
        void
    {
        this.decideApprove = approve;
        this.decideRef = '';
        this.decideNote = '';
        this.decideDate = this.today;

        this.decideParts = this.parts.map(x => ({ ...x, action:x.action || 'Replace' }));

        this.decideOpen = true;

        this.cdr.detectChanges();
    }

    closeDecide():
        void
    {
        this.decideOpen = false;

        this.cdr.detectChanges();
    }

    onDecideDate(date: Date):
        void
    {
        this.decideDate = iso(date);
    }

    decide():
        void
    {
        if (this.saving || !this.doc)
        {
            return;
        }

        if (this.decideApprove && !this.decideRef.trim())
        {
            this.toast.warning('Approve', "Give the manufacturer's confirmation reference.");

            return;
        }

        if (!this.decideApprove && !this.decideNote.trim())
        {
            this.toast.warning('Reject', 'Give the reason of the rejection.');

            return;
        }

        this.saving = true;

        this.cdr.detectChanges();

        this.http
            .put<Claim>(
                `${this.api}/${this.doc.publicId}/${this.decideApprove ? 'approve' : 'reject'}`,
                {
                    manufacturerRef:this.decideRef.trim(),
                    decisionDate:this.decideDate,

                    note:this.decideNote.trim(),

                    parts:this.decideApprove ? this.decideParts : null
                })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:claim =>
                {
                    this.saving = false;
                    this.decideOpen = false;

                    this.toast.success(claim.status, `${claim.claimNo} is ${claim.status}.`);

                    // every operational update leads back to the list (owner 2026-12-30)
                    this.goToList();
                },
                error:error =>
                {
                    this.saving = false;

                    this.failed(error, 'The answer could not be saved.');
                }
            });
    }

    setDecideAction(part: ClaimPart, action: string):
        void
    {
        part.action = action;

        this.cdr.detectChanges();
    }

    //-----------------------------------------------------------
    // Email (mailed to the manufacturer) and Settle (the claim is
    // open for the warranty job) : a date and a note
    //-----------------------------------------------------------

    openStep(kind: 'email' | 'settle'):
        void
    {
        this.stepKind = kind;

        this.stepDate = this.today;

        this.stepNote = '';

        this.stepOpen = true;

        this.cdr.detectChanges();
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
        if (this.saving || !this.doc)
        {
            return;
        }

        if (!this.stepDate)
        {
            this.toast.warning('Date', 'Give the date.');

            return;
        }

        const kind = this.stepKind;

        this.saving = true;

        this.cdr.detectChanges();

        this.http
            .put<Claim>(`${this.api}/${this.doc.publicId}/${kind}`, { date:this.stepDate, note:this.stepNote.trim() })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:claim =>
                {
                    this.saving = false;

                    this.stepOpen = false;

                    this.toast.success(
                        claim.status,
                        kind === 'email'
                            ? `${claim.claimNo} is marked as mailed to the manufacturer.`
                            : `${claim.claimNo} is sent to Warranty Settlement.`);

                    // every operational update leads back to the list (owner 2026-12-30)
                    this.goToList();
                },
                error:error =>
                {
                    this.saving = false;

                    this.failed(error, kind === 'email' ? 'The email could not be recorded.' : 'The claim could not be sent for settlement.');
                }
            });
    }

    // The main button of an open claim goes by its status
    mainAction():
        void
    {
        if (this.isPending)
        {
            this.openStep('email');
        }
        else if (this.isEmailed)
        {
            this.openDecide(true);
        }
        else if (this.isApproved)
        {
            this.openStep('settle');
        }
    }

    // Second button : Edit while Pending, Reject once mailed
    secondAction():
        void
    {
        if (this.isPending)
        {
            this.editClaim();
        }
        else if (this.isEmailed)
        {
            this.openDecide(false);
        }
    }

    editClaim():
        void
    {
        if (this.doc)
        {
            void this.router.navigate(['../../edit', this.doc.publicId], { relativeTo:this.route });
        }
    }

    // Asked twice : the second click within a few seconds cancels
    private cancelArmed =
        false;

    cancelClaim():
        void
    {
        if (this.saving || !this.doc)
        {
            return;
        }

        if (!this.cancelArmed)
        {
            this.cancelArmed = true;

            this.toast.warning('Cancel the claim ?', `Press Cancel Claim again to cancel ${this.doc.claimNo}.`);

            setTimeout(() => this.cancelArmed = false, 6000);

            return;
        }

        this.cancelArmed = false;
        this.saving = true;

        this.cdr.detectChanges();

        this.http
            .put<Claim>(`${this.api}/${this.doc.publicId}/cancel`, {})
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:claim =>
                {
                    this.saving = false;

                    this.toast.success('Cancelled', `${claim.claimNo} is cancelled.`);

                    // every operational update leads back to the list (owner 2026-12-30)
                    this.goToList();
                },
                error:error =>
                {
                    this.saving = false;

                    this.failed(error, 'The warranty claim could not be cancelled.');
                }
            });
    }
}
