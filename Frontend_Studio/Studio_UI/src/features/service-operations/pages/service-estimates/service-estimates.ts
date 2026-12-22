//===============================================================
// Imports
//===============================================================

import
{
    Component,
    DoCheck,
    OnInit,
    ChangeDetectorRef,
    DestroyRef,
    ViewChild,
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
    Observable,
    catchError,
    forkJoin,
    of,
    switchMap
}
from 'rxjs';

import
{
    DocumentTermsComponent
}
from '../../../../shared/components/utilities/document-terms/document-terms';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { StepTabsComponent, StepTabsStep } from '../../../../shared/components/layout/step-tabs/step-tabs';
import { WorkspaceArtComponent } from '../../../../shared/components/layout/workspace-art/workspace-art';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { DateRange, DateRangeComponent, currentMonthRange, inDateRange } from '../../../../shared/components/controls/date-range/date-range';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent, ListTableRowAction, ListTableRowActionEvent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { SummaryLineComponent, SummaryLineItem } from '../../../../shared/components/layout/summary-line/summary-line';
import { AppProgressService as HrProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';
import { textToDate as hrToDate, dateToText as hrToText } from '../../../../shared/utils/date-text';

import { WsService } from '../../shared/ws.service';
import { openServiceEstimatePrint } from '../../print/service-estimate.print';

import
{
    EstimateObservationLists,
    JobCardBike,
    JobCardCampaign,
    SaveServiceEstimate,
    ServiceEstimate,
    ServiceEstimateLine,
    ServiceEstimatePricing,
    ServiceEstimateLookups,
    WorkshopDiagnosis,
    WorkshopObservation,
    WorkshopOutsideWork,
    WsCustomerOption,
    WsLedger,
    WsPartOption,
    WsServiceItem,
    wsDateTime,
    wsDay,
    wsEstimateName,
    wsMoney,
    wsStatusColor
}
from '../../shared/ws.models';


//===============================================================
// Model
//===============================================================

type Mode =
    'list' | 'add' | 'edit' | 'view';

// The steps of the form (owner 2026-12-17 : the estimate is made
// like a full job card)
type Section =
    'open' | 'observations' | 'parts' | 'services' | 'outsourcing' | 'charge' | 'summary';

// What the job bill is expected to make of a line
interface LinePrice
{
    Discount: number;
    Source: string;
    Percent: number;
    VatRate: number;
    Vat: number;
    Total: number;
}

// A labour line or a part line of the form
interface Line
{
    key: number;
    ItemKind: string;
    ItemId: number | null;
    ItemCode: string;
    ItemName: string;
    Quantity: string;
    Rate: string;
    IsFree: boolean;
    Note: string;
    // the line of the Service Type : made by the API, not changed
    // or removed here (owner 2026-12-18)
    locked?: boolean;
}

interface Option
{
    label: string;
    value: any;
}

// An observation of the estimate (a problem of the bike) with
// what was found
interface ObservationRow
{
    key: number;
    WorkshopObservationId: number | null;
    Observation: string;
    WorkshopDiagnosisId: number | null;
    Diagnosis: string;
    Note: string;
    // the diagnoses that can be picked for it
    items: Option[];
    // a new diagnosis is being typed
    typing: boolean;
    typed: string;
}

// A collection line of the Estimate Charge
interface PayLine
{
    key: number;
    Mode: string;
    LedgerCode: string;
    Amount: string;
    TransactionRef: string;
}

const MODES: Option[] =
[
    { label:'Cash', value:'Cash' },
    { label:'Bank', value:'Bank' },
    { label:'MFS', value:'MFS' }
];


//===============================================================
// Service Estimates (Service Operations > Workshop Management)
//
// One page : the list, and the form of one estimate (add / edit /
// view). An estimate is made for a customer and a bike (found, or
// typed) : it is not made for a job card. A job card can be made
// from it (Create Job Card) : the estimate is Converted then.
//
// Draft > Sent > Approved / Rejected. Revise makes a new version (a
// Draft) and the old one becomes Revised.
//
// The Estimate Charge (the service selected in Workshop
// Configuration) is collected on the estimate when the customer
// does not take the service. The estimate is printed only when the
// charge was collected or a job card was made from it.
//
// The observations (the problems of the bike) are picked from the
// list of Workshop Configuration, each with its diagnosis. With
// the switch on, a picked diagnosis puts its labour and parts on
// the estimate. Users with the page action Add Observation can add
// a new observation or diagnosis to the lists from here. They go
// to the job card as its complaints.
//
// The list and the form follow the voucher pages (Receipt / Payment
// Voucher) : a summary line under the list; on the form a ribbon in
// the header, floating cards, and the lines in the card on the
// right. The form never scrolls : only the lines do.
//===============================================================

// A row of the customer search : a customer and the bikes the
// service center knows of him
interface CustomerHit
{
    key: string;
    customerId: number | null;
    name: string;
    mobile: string;
    code: string;
    bikes: JobCardBike[];
}

import { DueCollectionDebit, DueCollectionDialogComponent, DueCollectionTarget } from '../../../sales-operations/shared/sales-invoice/due-collection/due-collection-dialog';

@Component(
{
    selector:'service-estimates',

    standalone:true,

    imports:
    [
        CommonModule,
        DocumentTermsComponent,
        DueCollectionDialogComponent,
        PageHeaderComponent,
        PageToolbarComponent,
        StepTabsComponent,
        WorkspaceArtComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        SearchBoxComponent,
        DateRangeComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        OrbitLoaderComponent,
        SummaryLineComponent
    ],

    templateUrl:'./service-estimates.html',

    styleUrl:'./service-estimates.css'
})

export class ServiceEstimatesPage
implements OnInit, DoCheck
{
    private readonly ws = inject(WsService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progress = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly asDate = hrToDate;
    readonly money = wsMoney;
    readonly dateTime = wsDateTime;

    mode:
        Mode = 'list';

    entityId =
        '';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    // Terms & Conditions button (2026-11-21) : the lines the estimate
    // prints. Its choice is saved right after the estimate.
    @ViewChild('documentTerms')
    documentTerms?:
        DocumentTermsComponent;

    // Saved even when the terms choice is not (it then prints the
    // full set)
    private async saveTerms(publicId: string): Promise<void>
    {
        const saved =
            await (this.documentTerms?.saveFor(publicId) ?? Promise.resolve(true));

        if (!saved)
        {
            this.toast.warning(
                'Terms & Conditions',
                'The estimate is saved, but its terms choice could not be saved : it prints the full set.');
        }
    }

    // The fields can be changed : a new estimate, or a Draft
    get canEdit(): boolean
    {
        return this.mode === 'add' || (this.mode === 'edit' && !!this.estimate?.CanEdit);
    }

    get pageTitle(): string
    {
        return this.mode === 'add' ? 'Add Service Estimate' : this.mode === 'edit' ? 'Update Service Estimate' : 'View Service Estimate';
    }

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


    //===========================================================
    // List
    //===========================================================

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Draft', label:'Draft' },
        { id:'Sent', label:'Sent' },
        { id:'Approved', label:'Approved' },
        { id:'Converted', label:'Converted' },
        { id:'Rejected', label:'Rejected' },
        { id:'Revised', label:'Revised' }
    ];

    // the statuses sit in a dropdown on the right (one tab : the page)
    readonly statusFilterItems = this.tabs.map(x => ({ label:x.id === 'all' ? 'All Statuses' : x.label, value:x.id }));

    selectedTab =
        'all';

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Estimate', field:'NameText', width:'125px', align:'center' },
        { header:'Date', field:'DateText', width:'105px', align:'center' },
        { header:'Customer', field:'CustomerName', width:'180px', align:'left' },
        { header:'Mobile', field:'Mobile', width:'115px', align:'left' },
        { header:'Model', field:'ModelName', width:'150px', align:'left' },
        { header:'Bike', field:'BikeText', width:'150px', align:'left' },
        { header:'Total', field:'TotalText', width:'115px', align:'right' },
        { header:'Est. Charge', field:'ChargeText', width:'105px', align:'center' },
        { header:'Job Card', field:'JobCardNo', width:'150px', align:'center' },
        { header:'Status', field:'Status', width:'105px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'130px', align:'center' }
    ];

    readonly rowActions:
        ListTableRowAction[] =
    [
        // Receive Payment (owner 2026-12-18) : the Estimate Charge is
        // collected from the row, on the shared pop-up of the lists
        { key:'collect', icon:'fas fa-hand-holding-dollar', title:'Receive Payment : the Estimate Charge', tone:'success', visible:(row: any) => !!row?.CanCollect },
        // (printed once the charge is collected or a job card is made)
        { key:'print', icon:'fas fa-print', title:'Print the estimate', tone:'primary', visible:(row: any) => !!row?.CanPrint }
    ];

    collectTarget:
        DueCollectionTarget | null = null;

    // the Receipt Date picked on the pop-up
    private pendingDate =
        '';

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

    // Under the list : how many of each status (the search applied,
    // not the tab)
    summaryItems:
        SummaryLineItem[] = [];

    historyOpened =
        false;

    historyItems:
        any[] = [];


    //===========================================================
    // Form
    //===========================================================

    lookups:
        ServiceEstimateLookups | null = null;

    // The saved estimate (null : a new one)
    estimate:
        ServiceEstimate | null = null;

    branchItems:
        Option[] = [];

    modelItems:
        Option[] = [];

    customerItems:
        Option[] = [];

    private customers:
        WsCustomerOption[] = [];

    serviceItems:
        Option[] = [];

    partItems:
        Option[] = [];

    private parts:
        WsPartOption[] | null = null;

    estimateName =
        '';

    estimateDate =
        '';

    validUntil =
        '';

    branchId =
        0;

    // The bike : found (serviceVehicleId) or typed
    serviceVehicleId:
        number | null = null;

    chassisNo =
        '';

    engineNo =
        '';

    registrationNo =
        '';

    modelId:
        number | null = null;

    modelName =
        '';

    brandName =
        '';

    brandManagementId:
        number | null = null;

    colorName =
        '';

    // The customer : of the customer profiles (customerId) or typed
    customerId:
        number | null = null;

    customerName =
        '';

    mobile =
        '';

    kmReading =
        '';

    basicRequirement =
        '';

    remarks =
        '';

    // The customer search (as on the sales invoice) : the list opens
    // while typing; a customer comes with the bikes the service
    // center knows of him
    customerQuery =
        '';

    finding =
        false;

    hits:
        CustomerHit[] = [];

    hitsOpen =
        false;

    hitActive =
        0;

    // a customer was picked from the list : name and mobile are locked
    customerPicked =
        false;

    // the bikes of the picked customer, and the list to choose from
    customerBikes:
        JobCardBike[] = [];

    bikeChoices:
        JobCardBike[] = [];

    private searchTimer:
        any = null;

    private searchNo =
        0;

    // The collection of the Estimate Charge
    readonly modeItems = MODES;

    readonly day = wsDay;

    private ledgers:
        WsLedger[] = [];

    private ledgersAsked =
        false;

    payments:
        PayLine[] = [];

    collectDate =
        '';

    // The steps, as on the job card (owner 2026-12-17). No Checklist
    // and no Serial Token : the bike is not received yet.
    readonly steps:
        StepTabsStep[] =
    [
        { id:'open', label:'Estimate Opening' },
        { id:'observations', label:'Observations' },
        { id:'parts', label:'Parts' },
        { id:'services', label:'Services' },
        { id:'outsourcing', label:'Outsourcing' },
        { id:'charge', label:'Estimate Charge' },
        { id:'summary', label:'Summary' }
    ];

    section:
        Section = 'open';

    //-----------------------------------------------------------
    // The boxes of Job Card Opening the estimate carries : the job
    // card made from it starts with them
    //-----------------------------------------------------------

    // yyyy-MM-dd
    purchaseDate =
        '';

    lastServiceDate =
        '';

    // 0 : General Service; 1.. : that scheduled service of the brand
    lastServiceTakenNo:
        number | null = null;

    fuelLevel =
        '';

    jobType =
        '';

    fuelItems:
        Option[] = [];

    jobTypeItems:
        Option[] = [];

    // The scheduled services of the bike's brand, then General Service
    get lastServiceItems(): Option[]
    {
        const rows =
            (this.lookups?.LastServices ?? []).filter(x => x.BrandManagementId === this.brandManagementId);

        return rows.length === 0
            ? []
            : [...rows.map(x => ({ label:x.Text, value:x.No })), { label:'General Service', value:0 }];
    }

    get lastServiceTakenText(): string
    {
        const no = this.lastServiceTakenNo;

        return no === null || no === undefined ? ''
            : no === 0 ? 'General Service'
            : this.lastServiceItems.find(x => x.value === no)?.label ?? '';
    }

    // a bike the service center knows : its dates come from the records
    get bikeDatesOff(): boolean
    {
        return !this.canEdit || !!this.serviceVehicleId;
    }

    onBikeDate(field: 'purchaseDate' | 'lastServiceDate', date: Date | null):
        void
    {
        this[field] = date ? hrToText(date) : '';

        if (!this.lastServiceDate)
        {
            this.lastServiceTakenNo = null;
        }

        this.paint();
    }

    onPick(field: 'fuelLevel' | 'jobType', value: any):
        void
    {
        this[field] = String(value ?? '');
        this.paint();
    }

    onLastServiceTaken(value: any):
        void
    {
        this.lastServiceTakenNo = value === null || value === undefined || value === '' ? null : Number(value);
        this.paint();
    }

    //-----------------------------------------------------------
    // The lines by step : the parts of the stock, the services of
    // the charts, and the typed ones (outside works, parts bought
    // outside) under Outsourcing
    //-----------------------------------------------------------

    get partRows(): Line[]
    {
        return this.partLines.filter(x => x.ItemKind !== 'Other');
    }

    get serviceRows(): Line[]
    {
        return this.services.filter(x => x.ItemKind !== 'Other' || !!x.locked);
    }

    get outWorkRows(): Line[]
    {
        return this.services.filter(x => x.ItemKind === 'Other' && !x.locked);
    }

    get outPartRows(): Line[]
    {
        return this.partLines.filter(x => x.ItemKind === 'Other');
    }

    get outRows(): Line[]
    {
        return [...this.outWorkRows, ...this.outPartRows];
    }

    sum(rows: Line[], what: 'Amount' | 'Discount' | 'Vat' | 'Total'): number
    {
        return rows.reduce((total, x) => total + (what === 'Amount' ? this.amount(x) : this.price(x)[what]), 0);
    }

    //-----------------------------------------------------------
    // What the customer will pay (owner 2026-12-17 : VAT is on the
    // estimate) : the API counts the lines as the job bill will -
    // the campaign or member discount, then the VAT. Asked again a
    // moment after the customer, the bike, the date or a line
    // changes; a saved estimate that cannot be changed shows what
    // was saved.
    //-----------------------------------------------------------

    private prices =
        new Map<number, LinePrice>();

    pricing:
        ServiceEstimatePricing | null = null;

    private priceKey =
        '';

    private priceTimer:
        any = null;

    private priceNo = 0;

    // Why the Service Type put no line on (from the API)
    openingNote = '';

    price(line: Line): LinePrice
    {
        return this.prices.get(line.key)
            ?? { Discount:0, Source:'', Percent:0, VatRate:0, Vat:0, Total:this.amount(line) };
    }

    discountText(line: Line): string
    {
        const p = this.price(line);

        return p.Discount <= 0 ? ''
            : p.Discount >= this.amount(line) ? `${p.Source} : free`
            : `${p.Source} ${p.Percent}%`;
    }

    get grossTotal(): number
    {
        return this.labourTotal + this.partsTotal;
    }

    get discountTotal(): number
    {
        return this.sum(this.services, 'Discount') + this.sum(this.partLines, 'Discount');
    }

    get vatTotal(): number
    {
        return this.sum(this.services, 'Vat') + this.sum(this.partLines, 'Vat');
    }

    get payableTotal(): number
    {
        return this.sum(this.services, 'Total') + this.sum(this.partLines, 'Total');
    }

    // VAT added on top of the prices (0 : it is inside them)
    get vatOnTop(): number
    {
        return Math.max(0, Math.round((this.payableTotal - (this.grossTotal - this.discountTotal)) * 100) / 100);
    }

    get campaign(): JobCardCampaign | null
    {
        return (this.canEdit ? this.pricing?.Campaign : this.estimate?.Campaign) ?? null;
    }

    get campaignGives(): string[]
    {
        const c = this.campaign;

        if (!c)
        {
            return [];
        }

        const works = (c.Works ?? []).length;

        const gives =
            [
                c.FreeServiceName ? `Free ${c.FreeServiceName} (${works} ${works === 1 ? 'work' : 'works'})` : '',
                ...(c.PartsText ?? '').split('|').map(x => x.trim())
            ]
            .filter(x => !!x);

        return gives.length > 0 ? gives : ['No benefit set'];
    }

    get memberText(): string
    {
        const no = (this.canEdit ? this.pricing?.MembershipNo : this.estimate?.MembershipNo) ?? '';
        const card = (this.canEdit ? this.pricing?.MembershipCardName : this.estimate?.MembershipCardName) ?? '';

        return [card, no].filter(x => !!x).join(' · ');
    }

    // "Discount : POSV-0001, Gold Card" (what gave it)
    get discountLabel(): string
    {
        const by =
            this.discountTotal <= 0
                ? ''
                : [this.campaign && this.sourceUsed('Campaign') ? this.campaign.OfferNo : '', this.sourceUsed('Member') ? this.memberText : '']
                    .filter(x => !!x)
                    .join(', ');

        return by ? `Discount : ${by}` : 'Discount';
    }

    // The campaign date rules (owner 2026-12-18) : a discount of the
    // estimate is given on the bill only if it is still in force on
    // the day the service is taken. Said plainly, so nobody argues.
    get holdsNote(): string
    {
        const notes: string[] = [];

        if (this.campaign && this.sourceUsed('Campaign'))
        {
            notes.push(`The Service Campaign discount (${this.campaign.OfferNo}) holds only if the service is taken within the campaign period : ${this.campaign.Period}.`);
        }

        if (this.sourceUsed('Member'))
        {
            notes.push('The member discount holds only if the membership card is valid on the day the service is taken.');
        }

        return notes.join(' ');
    }

    private sourceUsed(source: string): boolean
    {
        return [...this.services, ...this.partLines].some(x => this.price(x).Source === source && this.price(x).Discount > 0);
    }

    // the lines the API counts : the ones it would keep on a save
    private priceLines(rows: Line[], part: boolean): Line[]
    {
        return rows.filter(x => !x.locked && !!x.ItemName.trim() && (Number(x.Rate) || 0) >= 0 && (!part || (Number(x.Quantity) || 0) > 0));
    }

    private toPriceLine(x: Line): ServiceEstimateLine
    {
        return {
            ItemKind:x.ItemKind,
            ItemId:x.ItemId,
            ItemCode:x.ItemCode,
            ItemName:x.ItemName.trim(),
            Quantity:Number(x.Quantity) || 0,
            Rate:Number(x.Rate) || 0,
            Amount:this.amount(x),
            IsFree:x.IsFree,
            Note:''
        };
    }

    ngDoCheck():
        void
    {
        this.checkPrices();
    }

    // Every repaint of the page also looks at the lines. ngDoCheck
    // alone is not enough : a line added from an answer of the API
    // repaints only this page, the hook does not run, and discount
    // and VAT came only on the next click (owner 2026-12-18)
    private paint():
        void
    {
        this.cdr.detectChanges();
        this.checkPrices();
    }

    private checkPrices():
        void
    {
        if (this.mode === 'list' || this.loading || !this.canEdit || !this.branchId)
        {
            return;
        }

        const key =
            JSON.stringify(
                [
                    this.branchId, this.estimateDate, this.customerId, this.serviceVehicleId, this.modelId,
                    this.jobType, this.lastServiceDate, this.lastServiceTakenNo, this.serviceVehicleId ? '' : this.chassisNo,
                    this.services.filter(x => !x.locked).map(x => [x.ItemKind, x.ItemId, !!x.ItemName.trim(), x.Quantity, x.Rate, x.IsFree]),
                    this.partLines.map(x => [x.ItemKind, x.ItemId, !!x.ItemName.trim(), x.Quantity, x.Rate])
                ]);

        if (key === this.priceKey)
        {
            return;
        }

        this.priceKey = key;

        clearTimeout(this.priceTimer);

        this.priceTimer = setTimeout(() => this.askPrices(), 450);
    }

    private askPrices():
        void
    {
        const services = this.priceLines(this.services, false);
        const parts = this.priceLines(this.partLines, true);

        const no = ++this.priceNo;

        if (services.length + parts.length === 0 && !this.customerId && !this.modelId && !this.serviceVehicleId)
        {
            this.services = this.services.filter(x => !x.locked);
            this.openingNote = '';
            this.prices.clear();
            this.pricing = null;
            this.paint();
            return;
        }

        this.ws.priceEstimate(
            {
                BranchId:this.branchId,
                EstimateDate:this.estimateDate,
                ValidUntil:'',
                CustomerId:this.customerId,
                CustomerName:'',
                Mobile:'',
                ServiceVehicleId:this.serviceVehicleId,
                ChassisNo:this.chassisNo,
                EngineNo:'',
                RegistrationNo:'',
                ModelId:this.modelId,
                ModelName:'',
                BrandName:'',
                ColorName:'',
                KmReading:null,
                PurchaseDate:'',
                FuelLevel:'',
                JobType:this.jobType,
                LastServiceDate:this.lastServiceDate,
                LastServiceTakenNo:this.lastServiceDate ? this.lastServiceTakenNo : null,
                BasicRequirement:'',
                Remarks:'',
                Services:services.map(x => this.toPriceLine(x)),
                Parts:parts.map(x => this.toPriceLine(x)),
                Observations:[]
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:result =>
                {
                    if (no !== this.priceNo)
                    {
                        return;
                    }

                    this.pricing = result;
                    this.prices.clear();
                    this.openingNote = result.OpeningNote ?? '';

                    // The line of the Service Type (owner 2026-12-18) :
                    // the API made it; it goes first, locked
                    const opening = (result.Services ?? []).find(x => !!x.IsOpening) ?? null;
                    const counted = (result.Services ?? []).filter(x => !x.IsOpening);

                    const before = this.services.find(x => !!x.locked) ?? null;

                    let locked: Line | null = null;

                    if (opening)
                    {
                        locked = this.toLine(opening);

                        if (before && before.ItemKind === locked.ItemKind && before.ItemId === locked.ItemId)
                        {
                            locked.key = before.key;
                        }

                        this.prices.set(locked.key, this.toPrice(opening));
                    }

                    if (opening || before)
                    {
                        this.services = [...(locked ? [locked] : []), ...this.services.filter(x => !x.locked)];
                    }

                    // a line the API left out breaks the order : the
                    // lines then show their plain amounts
                    if (counted.length === services.length && (result.Parts ?? []).length === parts.length)
                    {
                        services.forEach((x, i) => this.prices.set(x.key, this.toPrice(counted[i])));
                        parts.forEach((x, i) => this.prices.set(x.key, this.toPrice(result.Parts[i])));
                    }

                    this.paint();
                },
                error:() =>
                {
                    if (no === this.priceNo)
                    {
                        this.prices.clear();
                        this.pricing = null;
                        this.paint();
                    }
                }
            });
    }

    private toPrice(x: ServiceEstimateLine): LinePrice
    {
        return {
            Discount:Number(x.Discount) || 0,
            Source:x.DiscountSource ?? '',
            Percent:Number(x.DiscountPercent) || 0,
            VatRate:Number(x.VatRate) || 0,
            Vat:Number(x.VatAmount) || 0,
            Total:Number(x.Total ?? x.Amount) || 0
        };
    }

    // The model is typed (not in the list)
    typeModel =
        false;

    // The form as it was loaded or saved : what "Unsaved" compares
    private snapshot =
        '';

    private nextKey =
        1;

    services:
        Line[] = [];

    partLines:
        Line[] = [];

    // The observations and diagnoses of Workshop Configuration
    // (null : not loaded, or their script was not run yet)
    private lists:
        EstimateObservationLists | null = null;

    observationItems:
        Option[] = [];

    observationPick:
        any = null;

    // A new observation typed here (page action Add Observation)
    newObservation =
        '';

    observations:
        ObservationRow[] = [];

    get canAddObservation(): boolean
    {
        return this.canEdit && !!this.lists?.CanAdd;
    }

    get observationHint(): string
    {
        return !this.canEdit ? 'The observations go to the job card as its complaints.'
            : 'Pick the problems of the bike and note what was found. They go to the job card as its complaints.';
    }

    servicePick:
        any = null;

    partPick:
        any = null;

    // The note of a status change (needed to reject)
    statusNote =
        '';

    get labourTotal(): number
    {
        return this.services.reduce((sum, x) => sum + this.amount(x), 0);
    }

    get partsTotal(): number
    {
        return this.partLines.reduce((sum, x) => sum + this.amount(x), 0);
    }

    get branchName(): string
    {
        return this.estimate?.BranchName || (this.branchItems.find(x => x.value === this.branchId)?.label ?? '');
    }

    // The pill of the header ribbon
    get statusClass(): string
    {
        return `se-status se-status-${(this.estimate?.Status ?? 'new').toLowerCase()}`;
    }

    // What Save would send, as text
    private state(): string
    {
        const lines =
            (rows: Line[]): any[] => rows.map(x => [x.ItemKind, x.ItemId, x.ItemName, x.Quantity, x.Rate, x.Note]);

        return JSON.stringify(
            [
                this.branchId, this.estimateDate, this.validUntil,
                this.serviceVehicleId, this.chassisNo, this.engineNo, this.registrationNo, this.modelId, this.modelName, this.colorName,
                this.customerId, this.customerName, this.mobile, this.kmReading, this.basicRequirement, this.remarks,
                this.purchaseDate, this.lastServiceDate, this.lastServiceTakenNo, this.fuelLevel, this.jobType,
                lines(this.services), lines(this.partLines),
                this.observations.map(x => [x.WorkshopObservationId, x.Observation, x.WorkshopDiagnosisId, x.Diagnosis, x.Note])
            ]);
    }

    get hasChanges(): boolean
    {
        return this.canEdit && !!this.snapshot && this.state() !== this.snapshot;
    }

    get statusColor(): string
    {
        return wsStatusColor(this.estimate?.Status ?? 'Draft');
    }

    // The Estimate Charge the page shows : of the saved estimate, or
    // as Workshop Configuration has it for a new one
    get charge(): { isSet: boolean; name: string; amount: number; vatRate: number; vat: number; total: number }
    {
        const e = this.estimate;

        if (e)
        {
            return {
                isSet:!!e.ChargeName || e.ChargeTotal > 0,
                name:e.ChargeName || 'Estimate Charge',
                amount:e.ChargeAmount ?? 0,
                vatRate:e.ChargeVatRate ?? 0,
                vat:e.ChargeVatAmount ?? 0,
                total:e.ChargeTotal ?? 0
            };
        }

        const c = this.lookups?.Charge;

        return {
            isSet:!!c?.IsSet,
            name:c?.Name || 'Estimate Charge',
            amount:c?.Amount ?? 0,
            vatRate:c?.VatRate ?? 0,
            vat:c?.VatAmount ?? 0,
            total:c?.Total ?? 0
        };
    }

    amount(line: Line): number
    {
        return line.IsFree ? 0 : Math.round((Number(line.Quantity) || 0) * (Number(line.Rate) || 0) * 100) / 100;
    }


    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/') ? 'view' : url.includes('/edit/') ? 'edit' : url.includes('/add') ? 'add' : 'list';

        this.entityId =
            this.route.snapshot.paramMap.get('id') ?? '';

        if (this.mode === 'list')
        {
            this.loadList();
        }
        else
        {
            this.loadForm();
        }
    }

    private failed(error: any, fallback: string):
        void
    {
        this.toast.error('Error', error?.error?.message ?? fallback);
        this.paint();
    }


    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.paint();

        this.ws
            .getEstimates()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:estimates =>
                {
                    this.all =
                        (estimates ?? []).map(x => ({
                            ...x,
                            NameText:wsEstimateName(x),
                            DateText:wsDay(x.EstimateDate),
                            ValidText:wsDay(x.ValidUntil),
                            BikeText:x.RegistrationNo || x.ChassisNo || x.EngineNo,
                            ChargeText:x.ChargeCollected ? 'Collected' : (x.ChargeTotal > 0 && !x.JobCardNo ? wsMoney(x.ChargeTotal) : ''),
                            // what the customer pays (discount and VAT counted : owner 2026-12-17)
                            TotalText:wsMoney(x.PayableTotal || x.GrandTotal),
                            StatusColor:wsStatusColor(x.Status)
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'Estimates could not be loaded.');
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const range: DateRange =
            { from:this.dateFrom, to:this.dateTo };

        // in the date range, or searched, or still open
        const shown =
            (x: any): boolean =>
                !!find
                || ['Draft', 'Sent', 'Approved'].includes(x.Status)
                || inDateRange(String(x.EstimateDate ?? ''), range);

        const matched =
            this.all.filter(shown).filter(x =>
                (this.selectedTab === 'all' || x.Status === this.selectedTab)
                && (!find
                    || [x.NameText, x.JobCardNo, x.CustomerName, x.Mobile, x.ModelName, x.ChassisNo, x.EngineNo, x.RegistrationNo, x.Status]
                        .some(v => String(v ?? '').toLowerCase().includes(find))));

        this.totalRecords = matched.length;

        const found =
            this.all.filter(shown).filter(x =>
                !find
                || [x.NameText, x.JobCardNo, x.CustomerName, x.Mobile, x.ModelName, x.ChassisNo, x.EngineNo, x.RegistrationNo, x.Status]
                    .some(v => String(v ?? '').toLowerCase().includes(find)));

        const count =
            (status: string): string => found.filter(x => x.Status === status).length.toLocaleString('en-US');

        this.summaryItems =
            this.all.length === 0
                ? []
                : [
                    { label:'Total', value:found.length.toLocaleString('en-US'), tone:'' },
                    { label:'Draft', value:count('Draft'), tone:'' },
                    { label:'Sent', value:count('Sent'), tone:'warn' },
                    { label:'Approved', value:count('Approved'), tone:'ok' },
                    { label:'Converted', value:count('Converted'), tone:'ok' },
                    { label:'Rejected', value:count('Rejected'), tone:'bad' }
                ];

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        this.paint();
    }

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'all';
        this.currentPage = 1;
        this.apply();
    }

    // the list opens on the current calendar month; a search text
    // looks in all the data, and open work always shows (owner
    // 2026-12-01)
    dateFrom:
        Date | null = currentMonthRange().from;

    dateTo:
        Date | null = currentMonthRange().to;

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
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

    onSort(_event: any):
        void
    {
        // Newest first
    }

    add():
        void
    {
        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    view(row: any):
        void
    {
        void this.router.navigate(['../view', row.PublicId], { relativeTo:this.route });
    }

    edit(row: any):
        void
    {
        void this.router.navigate(['../edit', row.PublicId], { relativeTo:this.route });
    }

    goToList():
        void
    {
        void this.router.navigate([this.mode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
    }

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        if (event.key === 'print')
        {
            this.print(event.row);
        }

        if (event.key === 'collect')
        {
            this.openCollect(event.row);
        }
    }

    //-----------------------------------------------------------
    // Receive Payment of a row (owner 2026-12-18) : the Estimate
    // Charge is collected on the shared pop-up of the lists, in
    // the accounts of the service center of the estimate. The
    // whole charge at once; the API posts its journal and the
    // Receipt Voucher as before.
    //-----------------------------------------------------------

    private openCollect(row: any):
        void
    {
        if (!row?.PublicId || !row.CanCollect || this.isSaving)
        {
            return;
        }

        this.pendingDate = '';

        this.collectTarget =
        {
            PublicId:row.PublicId,
            InvoiceNo:`${wsEstimateName(row)} : ${row.ChargeName || 'Estimate Charge'}`,
            CustomerText:[row.CustomerName, row.Mobile].filter(x => !!x).join(' : '),
            BranchName:row.BranchName ?? '',
            Due:Number(row.ChargeTotal) || 0,
            InvoiceDate:String(row.EstimateDate ?? '').substring(0, 10)
        };

        this.paint();
    }

    onReceiptDate(value: string):
        void
    {
        this.pendingDate = value ?? '';
    }

    closeCollect():
        void
    {
        this.collectTarget = null;
        this.paint();
    }

    onCollectCharge(debits: DueCollectionDebit[]):
        void
    {
        const target = this.collectTarget;

        if (!target || this.isSaving)
        {
            return;
        }

        const rows = (debits ?? []).filter(x => (Number(x.Amount) || 0) > 0);

        // the charge is taken in money that is in hand
        const other = rows.find(x => !['Cash', 'Bank', 'MFS'].includes(String(x.Mode)));

        if (other)
        {
            this.toast.error('Validation', `The Estimate Charge is collected by Cash, Bank or MFS, not by ${other.Mode}.`);
            return;
        }

        const paid = Math.round(rows.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0) * 100) / 100;

        if (paid !== target.Due)
        {
            this.toast.error('Validation', `The Estimate Charge is ${wsMoney(target.Due)} : collect exactly that (the lines add up to ${wsMoney(paid)}).`);
            return;
        }

        this.collectTarget = null;
        this.isSaving = true;

        this.progress.show('Receiving Payment', `Collecting the Estimate Charge of ${target.InvoiceNo}...`);

        this.ws
            .collectEstimateCharge(
                target.PublicId,
                {
                    CollectDate:this.pendingDate,
                    Payments:rows.map(x => ({ Mode:String(x.Mode), LedgerCode:x.LedgerCode, LedgerName:x.LedgerName ?? '', Amount:Number(x.Amount) || 0, TransactionRef:x.TransactionRef ?? '' }))
                })
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Payment Received', `${wsEstimateName(saved)} : Tk ${wsMoney(saved.ChargeTotal)} received by ${saved.ChargeReceiptVoucherNo}. The estimate can be printed now.`);
                        this.loadList();
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.failed(error, 'The Estimate Charge could not be collected.');
                    this.loadList();
                }
            });
    }

    // Printed only when the Estimate Charge was collected or a job
    // card was made from the estimate
    print(row?: any):
        void
    {
        const estimate = row ?? this.estimate;

        if (!estimate?.PublicId)
        {
            return;
        }

        if (!estimate.CanPrint)
        {
            this.toast.error('Print', 'The estimate is printed only when its Estimate Charge is collected, or a job card is made from it.');
            return;
        }

        const problem = openServiceEstimatePrint(this.router, estimate.PublicId);

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    delete(row: any):
        void
    {
        this.confirmDialog.open(
            'Delete Estimate',
            `Delete ${row.NameText}? Only a Draft that is not a revision can be deleted.`,
            () =>
                this.ws.deleteEstimate(row.PublicId).subscribe(
                {
                    next:() =>
                    {
                        this.toast.success('Deleted', `${row.NameText} was deleted.`);
                        this.loadList();
                    },
                    error:error => this.failed(error, 'The estimate could not be deleted.')
                }),
            'Delete',
            'Keep',
            'danger');
    }

    restore():
        void
    {
        this.ws.restoreEstimate().subscribe(
        {
            next:result =>
            {
                this.toast.success('Restored', result?.Message ?? 'The estimate was restored.');
                this.loadList();
            },
            error:error => this.failed(error, 'The estimate could not be restored.')
        });
    }

    openHistory():
        void
    {
        this.ws
            .getHistory('workshop-management/service-estimates')
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems = items;
                    this.historyOpened = true;
                    this.paint();
                },
                error:() => this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.paint();
    }


    //===========================================================
    // Form : load
    //===========================================================

    private loadForm():
        void
    {
        this.loading = true;
        this.paint();

        const estimate$: Observable<ServiceEstimate | null> =
            this.mode === 'add' ? of(null) : this.ws.getEstimate(this.entityId);

        // the customer profiles : to pick the customer (not on a view)
        const customers$: Observable<WsCustomerOption[]> =
            this.mode === 'view' ? of([]) : this.ws.getCustomers().pipe(catchError(() => of([] as WsCustomerOption[])));

        // the observations and diagnoses to pick (not on a view; none
        // until their script was run)
        const lists$: Observable<EstimateObservationLists | null> =
            this.mode === 'view' ? of(null) : this.ws.getEstimateObservationLists().pipe(catchError(() => of(null)));

        forkJoin({ lookups:this.ws.getEstimateLookups(), estimate:estimate$, customers:customers$, lists:lists$ })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:({ lookups, estimate, customers, lists }) =>
                {
                    this.lookups = lookups;
                    this.lists = lists;
                    this.buildObservationItems();
                    this.customers = customers ?? [];

                    this.branchItems = (lookups.Branches ?? []).map(x => ({ label:x.Name, value:x.Id }));
                    this.modelItems = (lookups.Models ?? []).map(x => ({ label:[x.BrandName, x.Name].filter(v => !!v).join('  '), value:x.Id }));
                    this.customerItems = this.customers.map(x => ({ label:[x.CustomerCode, x.Name, x.Mobile].filter(v => !!v).join('  '), value:x.CustomerId }));

                    this.collectDate = (lookups.Today ?? '').substring(0, 10) || hrToText(new Date());

                    this.fuelItems = (lookups.FuelLevels ?? []).map(x => ({ label:x, value:x }));
                    this.jobTypeItems = (lookups.JobTypes ?? []).map(x => ({ label:x, value:x }));

                    this.loading = false;

                    if (estimate)
                    {
                        // an estimate nothing can be done with is only shown
                        // (owner 2026-12-18 : its buttons are on the view page)
                        if (this.mode === 'edit' && !estimate.CanEdit)
                        {
                            void this.router.navigate(['../../view', estimate.PublicId], { relativeTo:this.route });
                            return;
                        }

                        this.fill(estimate, true);
                    }
                    else
                    {
                        this.estimateName = '';
                        this.estimateDate = (lookups.Today ?? '').substring(0, 10) || hrToText(new Date());
                        this.validUntil = (lookups.ValidUntil ?? '').substring(0, 10);

                        // as a new job : the first Service Type
                        this.jobType = (lookups.JobTypes ?? [])[0] ?? '';

                        this.buildServiceItems();
                        this.loadParts();

                        if ((lookups.Branches ?? []).length === 1)
                        {
                            this.onBranch(lookups.Branches[0].Id);
                        }

                        // a new estimate starts with the default
                        // observation of Workshop Configuration
                        const first =
                            (lists?.Observations ?? []).find(x => x.IsDefault === true && x.IsActive !== false);

                        if (first)
                        {
                            this.putObservation(first);
                        }

                        this.snapshot = this.state();
                    }

                    this.paint();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'The estimate could not be loaded.');
                }
            });
    }

    private toLine(x: ServiceEstimateLine): Line
    {
        return {
            key:this.nextKey++,
            ItemKind:x.ItemKind,
            ItemId:x.ItemId ?? null,
            ItemCode:x.ItemCode ?? '',
            ItemName:x.ItemName ?? '',
            Quantity:String(x.Quantity ?? 1),
            Rate:String(x.Rate ?? 0),
            IsFree:!!x.IsFree,
            Note:x.Note ?? '',
            locked:!!x.IsOpening
        };
    }

    // A saved estimate on the form
    private fill(estimate: ServiceEstimate, _saved: boolean):
        void
    {
        this.estimate = estimate;

        this.estimateName = wsEstimateName(estimate);
        this.estimateDate = (estimate.EstimateDate ?? '').substring(0, 10);
        this.validUntil = (estimate.ValidUntil ?? '').substring(0, 10);
        this.branchId = Number(estimate.BranchId) || 0;

        this.serviceVehicleId = estimate.ServiceVehicleId ?? null;
        this.chassisNo = estimate.ChassisNo ?? '';
        this.engineNo = estimate.EngineNo ?? '';
        this.registrationNo = estimate.RegistrationNo ?? '';
        this.modelId = estimate.ModelId ?? null;
        this.modelName = estimate.ModelName ?? '';
        this.brandName = estimate.BrandName ?? '';
        this.brandManagementId = estimate.BrandManagementId ?? null;
        this.colorName = estimate.ColorName ?? '';

        this.customerId = estimate.CustomerId ?? null;
        this.customerName = estimate.CustomerName ?? '';
        this.mobile = estimate.Mobile ?? '';
        this.kmReading = estimate.KmReading === null || estimate.KmReading === undefined ? '' : String(estimate.KmReading);
        this.basicRequirement = estimate.BasicRequirement ?? '';
        this.remarks = estimate.Remarks ?? '';

        this.purchaseDate = (estimate.PurchaseDate ?? '').substring(0, 10);
        this.lastServiceDate = (estimate.LastServiceDate ?? '').substring(0, 10);
        this.lastServiceTakenNo = estimate.LastServiceTakenNo ?? null;
        this.fuelLevel = estimate.FuelLevel ?? '';
        this.jobType = estimate.JobType ?? '';

        // an estimate of before : its type is shown as it is
        if (this.jobType && !this.jobTypeItems.some(x => x.value === this.jobType))
        {
            this.jobTypeItems = [...this.jobTypeItems, { label:this.jobType, value:this.jobType }];
        }

        this.resetSearch();
        this.customerPicked = !!this.customerId;
        this.customerBikes = [];
        this.bikeChoices = [];

        this.services = (estimate.Services ?? []).map(x => this.toLine(x));
        this.partLines = (estimate.Parts ?? []).map(x => this.toLine({ ...x, IsFree:false }));

        // what was saved : shown until the lines are counted again
        this.prices.clear();
        this.pricing = null;
        this.priceKey = '';

        (estimate.Services ?? []).forEach((x, i) => this.prices.set(this.services[i].key, this.toPrice(x)));
        (estimate.Parts ?? []).forEach((x, i) => this.prices.set(this.partLines[i].key, this.toPrice(x)));

        this.observations =
            (estimate.Observations ?? []).map(x => this.toObservation(x.WorkshopObservationId ?? null, x.Observation ?? '', x.WorkshopDiagnosisId ?? null, x.Diagnosis ?? '', x.Note ?? ''));

        this.typeModel = !this.serviceVehicleId && !this.modelId && !!this.modelName;

        this.buildServiceItems();
        this.resetPayments();
        this.loadParts();

        if (this.section === 'charge')
        {
            this.loadLedgers();
        }

        this.snapshot = this.state();
    }

    // The services the bike can get : of its brand, and the dealer's
    // own (any brand)
    private buildServiceItems():
        void
    {
        const brand = this.brandManagementId;

        this.serviceItems =
            (this.lookups?.ServiceItems ?? [])
                .filter(x => x.Kind !== 'Scheduled' && x.Kind !== 'Membership')
                .filter(x => !brand || !x.BrandManagementId || x.BrandManagementId === brand)
                .map(x => ({
                    label:`${x.Code}  ${x.Name}  (${x.IsFree ? 'Free' : wsMoney(x.Rate)})`,
                    value:`${x.Kind}:${x.Id}`
                }));
    }


    //===========================================================
    // Form : the head
    //===========================================================

    // A new estimate : the number the service center would give it
    private peekNo():
        void
    {
        if (this.mode !== 'add' || !this.branchId || !this.estimateDate)
        {
            return;
        }

        this.ws.getEstimateNextNo(this.branchId, this.estimateDate).subscribe(
        {
            next:result =>
            {
                this.estimateName = result?.EstimateNo ?? '';
                this.paint();
            },
            error:() =>
            {
                this.estimateName = '';
                this.paint();
            }
        });
    }

    onBranch(value: any):
        void
    {
        if (this.mode !== 'add')
        {
            return;
        }

        this.branchId = Number(value) || 0;
        this.estimateName = '';
        this.peekNo();

        // the parts follow the business lines of the service center
        this.parts = null;
        this.partItems = [];
        this.loadParts();
        this.paint();
    }

    onText(field: 'remarks' | 'statusNote' | 'chassisNo' | 'engineNo' | 'registrationNo' | 'colorName' | 'modelName' | 'customerName' | 'mobile' | 'kmReading' | 'basicRequirement', value: any):
        void
    {
        this[field] = String(value ?? '');
    }

    onDate(field: 'estimateDate' | 'validUntil', date: Date | null):
        void
    {
        this[field] = date ? hrToText(date) : '';

        if (field === 'estimateDate')
        {
            // the number carries the month of the date
            this.peekNo();
        }

        this.paint();
    }

    onModel(value: any):
        void
    {
        this.modelId = Number(value) || null;

        const model =
            (this.lookups?.Models ?? []).find(x => x.Id === this.modelId);

        this.modelName = model?.Name ?? '';
        this.brandName = model?.BrandName ?? '';
        this.brandManagementId = model?.BrandManagementId ?? null;

        this.buildServiceItems();
        this.paint();
    }

    // A customer of the customer profiles : the name and the mobile
    // come from the profile
    onCustomer(value: any):
        void
    {
        this.customerId = Number(value) || null;

        const customer =
            this.customers.find(x => x.CustomerId === this.customerId);

        if (customer)
        {
            this.customerName = customer.Name || this.customerName;
            this.mobile = customer.Mobile || this.mobile;
        }

        this.paint();
    }


    //===========================================================
    // Form : the customer search (as on the sales invoice)
    //
    // Mobile or name first (registration, chassis and engine no work
    // too). The list opens while typing : Up / Down, Enter picks, Esc
    // closes. A customer comes with the bikes the service center
    // knows of him : one bike comes at once, several are listed in
    // the Bike card to choose from.
    //===========================================================

    get customerBoxText(): string
    {
        if (this.customerPicked)
        {
            return [this.customerName, this.mobile].filter(x => !!x).join('  ·  ');
        }

        return this.customerQuery;
    }

    // The customer profile of the estimate, as text
    get profileText(): string
    {
        if (!this.customerId)
        {
            return '';
        }

        const customer = this.customers.find(x => x.CustomerId === this.customerId);

        return customer
            ? [customer.CustomerCode, customer.Name].filter(x => !!x).join('  ')
            : (this.estimate?.CustomerCode || 'Linked');
    }

    private resetSearch():
        void
    {
        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }

        this.searchNo++;
        this.customerQuery = '';
        this.finding = false;
        this.hits = [];
        this.hitsOpen = false;
        this.hitActive = 0;
    }

    onCustomerQuery(value: any):
        void
    {
        if (this.customerPicked)
        {
            return;
        }

        const text = String(value ?? '').substring(0, 60);

        this.customerQuery = text;

        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }

        if (text.trim().length < 3)
        {
            this.searchNo++;
            this.finding = false;
            this.hits = [];
            this.hitsOpen = false;
            this.paint();
            return;
        }

        this.searchTimer = setTimeout(() => this.search(text.trim()), 300);
    }

    private search(text: string):
        void
    {
        const no = ++this.searchNo;

        this.searchTimer = null;
        this.finding = true;
        this.paint();

        this.ws.findBikes(text).subscribe(
        {
            next:bikes =>
            {
                if (no !== this.searchNo)
                {
                    // typed on meanwhile
                    return;
                }

                this.finding = false;
                this.hits = this.toHits(bikes ?? [], text);
                this.hitActive = 0;
                this.hitsOpen = true;
                this.paint();
            },
            error:error =>
            {
                if (no !== this.searchNo)
                {
                    return;
                }

                this.finding = false;
                this.failed(error, 'The customers could not be searched.');
            }
        });
    }

    // The found bikes by customer, then the customers of the Customer
    // Profiles that match and have no bike on record
    private toHits(bikes: JobCardBike[], text: string): CustomerHit[]
    {
        const hits: CustomerHit[] = [];

        for (const bike of bikes)
        {
            const key =
                bike.CustomerId ? `c${bike.CustomerId}` : `m${(bike.Mobile || '').trim()}|${(bike.CustomerName || '').trim().toLowerCase()}`;

            let hit = hits.find(x => x.key === key);

            if (!hit)
            {
                const profile = bike.CustomerId ? this.customers.find(x => x.CustomerId === bike.CustomerId) : undefined;

                hit = { key, customerId:bike.CustomerId ?? null, name:bike.CustomerName ?? '', mobile:bike.Mobile ?? '', code:profile?.CustomerCode ?? '', bikes:[] };
                hits.push(hit);
            }

            hit.bikes.push(bike);
        }

        const low = text.toLowerCase();

        for (const customer of this.customers)
        {
            if (hits.length >= 30)
            {
                break;
            }

            if (hits.some(x => x.customerId === customer.CustomerId))
            {
                continue;
            }

            if ([customer.Mobile, customer.Name, customer.CustomerCode].some(v => (v ?? '').toLowerCase().includes(low)))
            {
                hits.push({ key:`c${customer.CustomerId}`, customerId:customer.CustomerId, name:customer.Name ?? '', mobile:customer.Mobile ?? '', code:customer.CustomerCode ?? '', bikes:[] });
            }
        }

        return hits;
    }

    hitBikes(hit: CustomerHit): string
    {
        return hit.bikes.length === 0 ? 'No bike on record' : hit.bikes.length === 1 ? '1 bike' : `${hit.bikes.length} bikes`;
    }

    hitBikeText(hit: CustomerHit): string
    {
        const bike = hit.bikes[0];

        if (!bike)
        {
            return '';
        }

        const text =
            [bike.RegistrationNo || bike.ChassisNo, [bike.BrandName, bike.ModelName].filter(x => !!x).join(' ')].filter(x => !!x).join(' · ');

        return hit.bikes.length > 1 ? `${text} ...` : text;
    }

    onHitKey(event: KeyboardEvent):
        void
    {
        if (!this.hitsOpen)
        {
            return;
        }

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp')
        {
            event.preventDefault();

            const count = this.hits.length;

            if (count)
            {
                this.hitActive = (this.hitActive + (event.key === 'ArrowDown' ? 1 : count - 1)) % count;
                this.paint();
            }
        }
        else if (event.key === 'Escape')
        {
            event.preventDefault();
            this.hitsOpen = false;
            this.paint();
        }
    }

    onHitEnter():
        void
    {
        if (this.customerPicked)
        {
            return;
        }

        if (this.hitsOpen && this.hits[this.hitActive])
        {
            this.pickHit(this.hits[this.hitActive]);
            return;
        }

        const text = this.customerQuery.trim();

        if (text.length < 3)
        {
            this.toast.error('Customer', 'Type 3 letters at least : mobile or customer name, registration or chassis no.');
            return;
        }

        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
        }

        this.search(text);
    }

    onHitBlur():
        void
    {
        // a click on a row comes first (mousedown)
        setTimeout(() =>
        {
            if (this.hitsOpen)
            {
                this.hitsOpen = false;
                this.paint();
            }
        }, 150);
    }

    // The customer comes onto the estimate : with his bike when the
    // service center knows one only, with the list to choose from
    // when it knows several
    pickHit(hit: CustomerHit):
        void
    {
        this.customerId = hit.customerId;
        this.customerName = hit.name;
        this.mobile = hit.mobile;
        this.customerPicked = true;
        this.customerBikes = hit.bikes;

        this.buildBikePick();

        this.resetSearch();

        if (hit.bikes.length === 1)
        {
            this.bikeChoices = [];
            this.pickBike(hit.bikes[0]);
            return;
        }

        // the bike of the customer before does not stay
        this.emptyBike();
        this.bikeChoices = hit.bikes;

        this.buildServiceItems();
        this.paint();
    }

    // Another customer : the search opens again
    changeCustomer():
        void
    {
        this.customerPicked = false;
        this.customerId = null;
        this.customerName = '';
        this.mobile = '';
        this.customerBikes = [];
        this.bikeChoices = [];
        this.bikePickItems = [];
        this.bikePickValue = null;

        if (this.serviceVehicleId)
        {
            this.emptyBike();
            this.buildServiceItems();
        }

        this.resetSearch();
        this.paint();
    }

    private emptyBike():
        void
    {
        this.serviceVehicleId = null;
        this.typeModel = false;
        this.chassisNo = '';
        this.engineNo = '';
        this.registrationNo = '';
        this.modelId = null;
        this.modelName = '';
        this.brandName = '';
        this.brandManagementId = null;
        this.colorName = '';
        this.kmReading = '';
        this.purchaseDate = '';
        this.lastServiceDate = '';
        this.lastServiceTakenNo = null;
    }

    // ---- the bike dropdown of the Bike header (owner 2026-12-17 :
    // the same as on the job card) ----
    // The customer has several bikes : one is chosen from the header,
    // the last line is a bike typed by hand.
    bikePickItems:
        { label: string; value: number }[] = [];

    bikePickValue:
        number | null = null;

    get showBikePick(): boolean
    {
        return this.canEdit && this.customerPicked && this.customerBikes.length > 1;
    }

    // Nothing chosen yet : the box is marked, the save waits
    get bikePickWaiting(): boolean
    {
        return this.showBikePick && this.bikeChoices.length > 0;
    }

    private buildBikePick():
        void
    {
        this.bikePickItems =
            [
                ...this.customerBikes.map((bike, index) => ({
                    label:this.bikeLine(bike) + (bike.OpenJobCardNo ? `  -  open job card ${bike.OpenJobCardNo}` : ''),
                    value:index
                })),
                { label:'Another bike : type it', value:-1 }
            ];

        this.bikePickValue = null;
    }

    onBikePick(value: any):
        void
    {
        if (value === null || value === undefined || value === '')
        {
            return;
        }

        const index = Number(value);

        if (index === -1)
        {
            this.bikePickValue = -1;
            this.otherBike();
            return;
        }

        const bike = this.customerBikes[index];

        if (!bike)
        {
            return;
        }

        this.bikePickValue = index;
        this.pickBike(bike);
    }

    // The list of the customer's bikes again
    chooseBike():
        void
    {
        this.bikeChoices = this.customerBikes;
        this.paint();
    }

    // A bike of the customer the service center does not know : typed
    otherBike():
        void
    {
        this.bikeChoices = [];
        this.emptyBike();
        this.buildServiceItems();
        this.paint();
    }

    bikeLine(bike: JobCardBike): string
    {
        return [bike.RegistrationNo, bike.ChassisNo, [bike.BrandName, bike.ModelName].filter(x => !!x).join(' '), bike.ColorName]
            .filter(x => !!x)
            .join('  |  ');
    }

    // The model is typed instead of chosen (and back)
    onTypeModel(typed: boolean):
        void
    {
        this.typeModel = typed;
        this.modelId = null;
        this.modelName = '';
        this.brandName = '';
        this.brandManagementId = null;

        this.buildServiceItems();
        this.paint();
    }

    // The chosen bike of the customer comes onto the estimate
    pickBike(bike: JobCardBike):
        void
    {
        this.typeModel = false;
        this.serviceVehicleId = bike.ServiceVehicleId ?? null;
        this.chassisNo = bike.ChassisNo ?? '';
        this.engineNo = bike.EngineNo ?? '';
        this.registrationNo = bike.RegistrationNo ?? '';
        this.modelId = bike.ModelId ?? null;
        this.modelName = bike.ModelName ?? '';
        this.brandName = bike.BrandName ?? '';
        this.brandManagementId = bike.BrandManagementId ?? null;
        this.colorName = bike.ColorName ?? '';

        this.kmReading = bike.LastKm ? String(bike.LastKm) : '';

        // its dates come from the records (as on the job card)
        this.purchaseDate = (bike.PurchaseDate ?? '').substring(0, 10);
        this.lastServiceDate = (bike.LastServiceDate ?? '').substring(0, 10);
        this.lastServiceTakenNo = null;

        this.bikeChoices = [];

        this.buildServiceItems();
        this.paint();
    }

    // The bike is typed again (a bike the service center does not
    // know)
    clearBike():
        void
    {
        this.serviceVehicleId = null;
        this.typeModel = !this.modelId && !!this.modelName;
        this.paint();
    }


    //===========================================================
    // Form : the lines
    //===========================================================

    // The parts the service center can put on an estimate : the
    // ones of its business lines (Business Configuration). Read
    // again when the service center changes
    private loadParts():
        void
    {
        if (this.parts !== null || !this.canEdit || !this.branchId)
        {
            return;
        }

        this.parts = [];

        const branchId = this.branchId;

        this.ws.getEstimateParts(branchId).subscribe(
        {
            next:parts =>
            {
                if (branchId !== this.branchId)
                {
                    // the service center changed meanwhile
                    return;
                }

                this.parts = parts ?? [];

                this.buildPartItems();

                this.paint();
            },
            error:error =>
            {
                this.parts = null;
                this.failed(error, 'The parts could not be loaded.');
            }
        });
    }

    // The part list, narrowed by the two buttons of the Parts step
    // (owner 2026-12-18 : as on Job Card Requirements). They only
    // narrow what is offered : a line already on the estimate stays.
    hideZeroStock =
        false;

    excludeAccessories =
        false;

    toggleZeroStock():
        void
    {
        this.hideZeroStock = !this.hideZeroStock;
        this.buildPartItems();
        this.paint();
    }

    toggleAccessories():
        void
    {
        this.excludeAccessories = !this.excludeAccessories;
        this.buildPartItems();
        this.paint();
    }

    private buildPartItems():
        void
    {
        this.partItems =
            (this.parts ?? [])
                .filter(x => !this.hideZeroStock || (Number(x.OnHand) || 0) > 0)
                .filter(x => !this.excludeAccessories || x.Kind !== 'Accessory')
                .map(x => ({
                    label:`${x.PartNumber || x.Code}  ${x.Name}  (${x.Price === null || x.Price === undefined ? 'no price' : wsMoney(x.Price)}, stock ${x.OnHand})`,
                    value:`${x.Kind}:${x.Id}`
                }));

        if (this.partPick && !this.partItems.some(x => x.value === this.partPick))
        {
            this.partPick = null;
        }
    }

    //===========================================================
    // Form : the observations
    //===========================================================

    private buildObservationItems():
        void
    {
        this.observationItems =
            (this.lists?.Observations ?? []).map(x => ({ label:x.Name, value:x.WorkshopObservationId }));
    }

    // The diagnoses of an observation : its own and the ones for any
    // observation (and the saved one, when the list lost it)
    private diagnosisItems(observationId: number | null, diagnosisId: number | null, diagnosis: string): Option[]
    {
        const items: Option[] =
            (this.lists?.Diagnoses ?? [])
                .filter(x => !x.WorkshopObservationId || x.WorkshopObservationId === observationId)
                .map(x => ({ label:x.Name, value:x.WorkshopDiagnosisId }));

        if (diagnosisId && !items.some(x => x.value === diagnosisId))
        {
            items.unshift({ label:diagnosis, value:diagnosisId });
        }

        return items;
    }

    private toObservation(observationId: number | null, observation: string, diagnosisId: number | null, diagnosis: string, note: string): ObservationRow
    {
        return {
            key:this.nextKey++,
            WorkshopObservationId:observationId,
            Observation:observation,
            WorkshopDiagnosisId:diagnosisId,
            Diagnosis:diagnosis,
            Note:note,
            items:this.diagnosisItems(observationId, diagnosisId, diagnosis),
            typing:false,
            typed:''
        };
    }

    private putObservation(observation: WorkshopObservation):
        void
    {
        if (this.observations.some(x => x.WorkshopObservationId === observation.WorkshopObservationId))
        {
            this.toast.error('Observation', `${observation.Name} is already on the estimate.`);
            return;
        }

        this.observations =
            [...this.observations, this.toObservation(observation.WorkshopObservationId, observation.Name ?? '', null, '', '')];
    }

    // The picker : an observation of the list goes on the estimate
    onObservationPick(value: any):
        void
    {
        if (!value)
        {
            return;
        }

        this.observationPick = value;

        const observation =
            (this.lists?.Observations ?? []).find(x => x.WorkshopObservationId === Number(value));

        if (observation)
        {
            this.putObservation(observation);
        }

        setTimeout(() =>
        {
            this.observationPick = null;
            this.paint();
        });
    }

    onNewObservation(event: Event):
        void
    {
        this.newObservation = (event.target as HTMLInputElement).value;

        this.paint();
    }

    // While a new observation is typed (owner 2026-12-12) : the ones
    // in the list already that match it show under the box, so the
    // same observation is not added twice. A click puts the one of
    // the list onto the estimate. Every typed word must be in the
    // name (any part of it); the ones that start with the text first.
    get newObservationMatches():
        { id: number; label: string; onIt: boolean }[]
    {
        const text = this.newObservation.trim().toLowerCase();

        if (text.length < 2)
        {
            return [];
        }

        const words = text.split(/\s+/).filter(x => !!x);

        return (this.lists?.Observations ?? [])
            .filter(x => words.every(w => String(x.Name ?? '').toLowerCase().includes(w)))
            .sort((a, b) =>
                Number(String(b.Name).toLowerCase().startsWith(text)) - Number(String(a.Name).toLowerCase().startsWith(text))
                || String(a.Name).localeCompare(String(b.Name)))
            .slice(0, 12)
            .map(x => (
                {
                    id:x.WorkshopObservationId,
                    label:String(x.Name ?? ''),
                    onIt:this.observations.some(o => o.WorkshopObservationId === x.WorkshopObservationId)
                }));
    }

    pickObservationMatch(id: number):
        void
    {
        const observation =
            (this.lists?.Observations ?? []).find(x => x.WorkshopObservationId === id);

        if (observation)
        {
            this.putObservation(observation);
        }

        this.newObservation = '';

        this.paint();
    }

    // Add : a new observation goes to the list of Workshop
    // Configuration and onto the estimate (page action Add
    // Observation)
    addObservation():
        void
    {
        const name = this.newObservation.trim();

        if (!this.canAddObservation || this.isSaving)
        {
            return;
        }

        if (!name)
        {
            this.toast.error('Observation', 'Type the new observation, then press Add.');
            return;
        }

        // in the list already (same name) : that one goes onto the
        // estimate, no second one is made
        const same =
            (this.lists?.Observations ?? []).find(x => String(x.Name ?? '').trim().toLowerCase() === name.toLowerCase());

        if (same)
        {
            this.pickObservationMatch(same.WorkshopObservationId);

            return;
        }

        this.isSaving = true;

        this.ws.addEstimateObservation(name).subscribe(
        {
            next:observation =>
            {
                this.isSaving = false;
                this.newObservation = '';

                if (this.lists && !this.lists.Observations.some(x => x.WorkshopObservationId === observation.WorkshopObservationId))
                {
                    this.lists.Observations = [...this.lists.Observations, observation].sort((a, b) => a.Name.localeCompare(b.Name));
                    this.buildObservationItems();
                }

                this.putObservation(observation);
                this.paint();
            },
            error:error =>
            {
                this.isSaving = false;
                this.failed(error, 'The observation could not be added.');
            }
        });
    }

    removeObservation(row: ObservationRow):
        void
    {
        this.observations = this.observations.filter(x => x.key !== row.key);
        this.paint();
    }

    onObservationNote(row: ObservationRow, event: Event):
        void
    {
        row.Note = (event.target as HTMLInputElement).value;
        this.paint();
    }

    // What was found. With the switch on, the labour and the parts
    // the diagnosis suggests come onto the estimate
    onDiagnosis(row: ObservationRow, value: any):
        void
    {
        const id = Number(value) || null;

        if (id === row.WorkshopDiagnosisId)
        {
            return;
        }

        const diagnosis =
            id ? (this.lists?.Diagnoses ?? []).find(x => x.WorkshopDiagnosisId === id) : undefined;

        row.WorkshopDiagnosisId = diagnosis ? id : null;
        row.Diagnosis = diagnosis?.Name ?? '';

        if (diagnosis && this.lists?.Suggest)
        {
            this.suggest(diagnosis);
        }

        this.paint();
    }

    // The labour and the parts of a diagnosis, at their own rates;
    // what the estimate has already is left as it is
    private suggest(diagnosis: WorkshopDiagnosis):
        void
    {
        let labour = 0;
        let parts = 0;
        let missing = 0;

        for (const item of diagnosis.Items ?? [])
        {
            if (item.LineType === 'Service')
            {
                const service =
                    (this.lookups?.ServiceItems ?? []).find(x => x.Kind === item.ItemKind && x.Id === item.ItemId);

                if (!service)
                {
                    missing++;
                    continue;
                }

                if (this.services.some(x => x.ItemKind === service.Kind && x.ItemId === service.Id))
                {
                    continue;
                }

                this.services =
                    [...this.services, { key:this.nextKey++, ItemKind:service.Kind, ItemId:service.Id, ItemCode:service.Code ?? '', ItemName:service.Name ?? '', Quantity:'1', Rate:String(service.Rate ?? 0), IsFree:!!service.IsFree, Note:'' }];

                labour++;
            }
            else
            {
                const part =
                    (this.parts ?? []).find(x => x.Kind === item.ItemKind && x.Id === item.ItemId);

                if (!part)
                {
                    missing++;
                    continue;
                }

                if (this.partLines.some(x => x.ItemKind === part.Kind && x.ItemId === part.Id))
                {
                    continue;
                }

                this.partLines =
                    [...this.partLines, { key:this.nextKey++, ItemKind:part.Kind, ItemId:part.Id, ItemCode:part.PartNumber || part.Code || '', ItemName:part.Name ?? '', Quantity:String(item.Quantity || 1), Rate:String(part.Price ?? 0), IsFree:false, Note:'' }];

                parts++;
            }
        }

        if (labour + parts > 0)
        {
            this.toast.success('Diagnosis', `${diagnosis.Name} : ${labour} labour and ${parts} part line${parts === 1 ? '' : 's'} were put on the estimate (Labour & Parts).`);
        }

        if (missing > 0)
        {
            this.toast.error('Diagnosis', `${missing} suggested line${missing === 1 ? ' is' : 's are'} not in the service charts or the parts any more : add ${missing === 1 ? 'it' : 'them'} by hand.`);
        }
    }

    // A new diagnosis is typed in the row (page action Add
    // Observation)
    startDiagnosis(row: ObservationRow):
        void
    {
        row.typing = true;
        row.typed = '';
        this.paint();
    }

    cancelDiagnosis(row: ObservationRow):
        void
    {
        row.typing = false;
        this.paint();
    }

    onTypedDiagnosis(row: ObservationRow, event: Event):
        void
    {
        row.typed = (event.target as HTMLInputElement).value;
    }

    saveDiagnosis(row: ObservationRow):
        void
    {
        const name = row.typed.trim();

        if (!this.canAddObservation || this.isSaving)
        {
            return;
        }

        if (!name)
        {
            this.toast.error('Diagnosis', 'Type the new diagnosis.');
            return;
        }

        this.isSaving = true;

        this.ws.addEstimateDiagnosis(name, row.WorkshopObservationId).subscribe(
        {
            next:diagnosis =>
            {
                this.isSaving = false;

                if (this.lists && !this.lists.Diagnoses.some(x => x.WorkshopDiagnosisId === diagnosis.WorkshopDiagnosisId))
                {
                    this.lists.Diagnoses = [...this.lists.Diagnoses, diagnosis].sort((a, b) => a.Name.localeCompare(b.Name));
                }

                row.typing = false;
                row.typed = '';

                // every row can pick it now
                for (const x of this.observations)
                {
                    x.items = this.diagnosisItems(x.WorkshopObservationId, x.WorkshopDiagnosisId, x.Diagnosis);
                }

                this.onDiagnosis(row, diagnosis.WorkshopDiagnosisId);
                this.paint();
            },
            error:error =>
            {
                this.isSaving = false;
                this.failed(error, 'The diagnosis could not be added.');
            }
        });
    }


    onSection(value: string):
        void
    {
        this.section = (value || 'open') as Section;

        if (this.section === 'charge')
        {
            this.loadLedgers();
        }

        this.paint();
    }

    // The picker : a service of the catalogue goes on a line
    onServicePick(value: any):
        void
    {
        if (!value)
        {
            return;
        }

        this.servicePick = value;
        this.section = 'services';

        const item: WsServiceItem | undefined =
            (this.lookups?.ServiceItems ?? []).find(x => `${x.Kind}:${x.Id}` === String(value));

        if (item)
        {
            if (this.services.some(x => x.ItemKind === item.Kind && x.ItemId === item.Id))
            {
                this.toast.error('Service', `${item.Name} is already on the estimate.`);
            }
            else
            {
                this.services =
                [
                    ...this.services,
                    {
                        key:this.nextKey++,
                        ItemKind:item.Kind,
                        ItemId:item.Id,
                        ItemCode:item.Code ?? '',
                        ItemName:item.Name ?? '',
                        Quantity:'1',
                        Rate:String(item.Rate ?? 0),
                        IsFree:!!item.IsFree,
                        Note:''
                    }
                ];
            }
        }

        setTimeout(() =>
        {
            this.servicePick = null;
            this.paint();
        });
    }

    //===========================================================
    // Outside Works : the work is picked from the list of Workshop
    // Configuration (never typed here). It goes on the estimate as a
    // labour line with the code of the work; the charge can be
    // changed on the line. A work that is not in the list is added
    // in Workshop Configuration (New Work goes there).
    //===========================================================

    private works:
        WorkshopOutsideWork[] = [];

    workItems:
        Option[] = [];

    workPickOpen =
        false;

    workPick:
        any = null;

    toggleWorkPick():
        void
    {
        this.workPickOpen = !this.workPickOpen;

        if (this.workPickOpen)
        {
            this.ws.getOutsideWorks('estimate').subscribe(
            {
                next:works =>
                {
                    this.works = works ?? [];

                    this.workItems =
                        this.works.map(x => ({ label:`${x.Code}  ${x.Name}${x.Rate > 0 ? `  (${wsMoney(x.Rate)})` : ''}`, value:x.WorkshopOutsideWorkId }));

                    if (this.works.length === 0)
                    {
                        this.toast.error('Outside Works', 'The list is empty : add the works in Workshop Configuration (New Work).');
                    }

                    this.paint();
                },
                error:() =>
                {
                    this.workPickOpen = false;
                    this.toast.error('Outside Works', 'The list of outside works is not ready : run ServiceOperations_Outside_Works.sql and restart the API.');
                    this.paint();
                }
            });
        }

        this.paint();
    }

    onWorkPick(value: any):
        void
    {
        const work = this.works.find(x => x.WorkshopOutsideWorkId === Number(value));

        if (!work)
        {
            return;
        }

        if (this.services.some(x => x.ItemKind === 'Other' && x.ItemCode === work.Code))
        {
            this.toast.error('Outside Works', `${work.Name} is already on the estimate.`);
        }
        else
        {
            this.section = 'outsourcing';

            this.services =
                [...this.services, { key:this.nextKey++, ItemKind:'Other', ItemId:null, ItemCode:work.Code, ItemName:work.Name, Quantity:'1', Rate:work.Rate > 0 ? String(work.Rate) : '', IsFree:false, Note:'' }];

            this.workPickOpen = false;
        }

        this.workPick = value;

        setTimeout(() =>
        {
            this.workPick = null;
            this.paint();
        });

        this.paint();
    }

    // New Work : the list is kept in Workshop Configuration
    newWork():
        void
    {
        this.confirmDialog.open(
            'Outside Works',
            'A new outside work is added in Workshop Configuration (tab Outside Works). Open it? What is not saved on this estimate will be lost.',
            () => void this.router.navigate(['/service-operations/service-setup/workshop-configuration'], { queryParams:{ tab:'outsideworks' } }),
            'Open',
            'Stay',
            'primary');
    }

    // A labour line that is not in the catalogue : name and charge
    // are typed
    addOtherService():
        void
    {
        this.section = 'outsourcing';

        this.services =
            [...this.services, { key:this.nextKey++, ItemKind:'Other', ItemId:null, ItemCode:'', ItemName:'', Quantity:'1', Rate:'', IsFree:false, Note:'' }];

        this.paint();
    }

    removeService(line: Line):
        void
    {
        this.services = this.services.filter(x => x.key !== line.key);
        this.paint();
    }

    onPartPick(value: any):
        void
    {
        if (!value)
        {
            return;
        }

        this.partPick = value;
        this.section = 'parts';

        const part =
            (this.parts ?? []).find(x => `${x.Kind}:${x.Id}` === String(value));

        if (part)
        {
            if (this.partLines.some(x => x.ItemKind === part.Kind && x.ItemId === part.Id))
            {
                this.toast.error('Parts', `${part.Name} is already on the estimate : change its quantity.`);
            }
            else
            {
                this.partLines =
                [
                    ...this.partLines,
                    {
                        key:this.nextKey++,
                        ItemKind:part.Kind,
                        ItemId:part.Id,
                        ItemCode:part.PartNumber || part.Code || '',
                        ItemName:part.Name ?? '',
                        Quantity:'1',
                        Rate:String(part.Price ?? 0),
                        IsFree:false,
                        Note:''
                    }
                ];
            }
        }

        setTimeout(() =>
        {
            this.partPick = null;
            this.paint();
        });
    }

    addOtherPart():
        void
    {
        this.section = 'outsourcing';

        this.partLines =
            [...this.partLines, { key:this.nextKey++, ItemKind:'Other', ItemId:null, ItemCode:'', ItemName:'', Quantity:'1', Rate:'', IsFree:false, Note:'' }];

        this.paint();
    }

    removePart(line: Line):
        void
    {
        this.partLines = this.partLines.filter(x => x.key !== line.key);
        this.paint();
    }

    onLine(line: Line, field: 'ItemName' | 'Quantity' | 'Rate' | 'Note', event: Event):
        void
    {
        line[field] = (event.target as HTMLInputElement).value;
        this.paint();
    }


    //===========================================================
    // Save
    //===========================================================

    private body(): SaveServiceEstimate | null
    {
        if (!this.branchId)
        {
            this.toast.error('Validation', 'Choose the service center.');
            return null;
        }

        if (this.bikePickWaiting)
        {
            this.toast.error('Validation', "Select the customer's bike first : the box on the Bike header.");
            return null;
        }

        if (!this.serviceVehicleId && !this.modelId && !this.modelName.trim())
        {
            this.toast.error('Validation', 'Find the bike, or choose its model.');
            return null;
        }

        if (!this.customerName.trim() || !this.mobile.trim())
        {
            this.toast.error('Validation', 'Give the name and the mobile no of the customer.');
            return null;
        }

        const km =
            this.kmReading.trim() === '' ? null : Math.round(Number(this.kmReading));

        if (km !== null && (!Number.isFinite(km) || km < 0))
        {
            this.toast.error('Validation', 'The KM reading is not a number.');
            return null;
        }

        if (!this.estimateDate)
        {
            this.toast.error('Validation', 'Choose the date.');
            return null;
        }

        if (this.validUntil && this.validUntil < this.estimateDate)
        {
            this.toast.error('Validation', 'Valid Until cannot be before the date of the estimate.');
            return null;
        }

        if (!this.jobType)
        {
            this.toast.error('Validation', 'Choose the Service Type (step Estimate Opening).');
            return null;
        }

        const lines =
            (rows: Line[], what: string): ServiceEstimateLine[] | null =>
            {
                const result: ServiceEstimateLine[] = [];

                for (const x of rows)
                {
                    const quantity = Number(x.Quantity) || 0;
                    const rate = Number(x.Rate) || 0;

                    if (!x.ItemName.trim())
                    {
                        this.toast.error('Validation', `Give every ${what} line a name, or remove the empty line.`);
                        return null;
                    }

                    if (quantity <= 0 || rate < 0)
                    {
                        this.toast.error('Validation', `${x.ItemName} : the quantity must be more than 0 and the rate cannot be less than 0.`);
                        return null;
                    }

                    result.push({
                        ItemKind:x.ItemKind,
                        ItemId:x.ItemId,
                        ItemCode:x.ItemCode,
                        ItemName:x.ItemName.trim(),
                        Quantity:quantity,
                        Rate:rate,
                        Amount:this.amount(x),
                        IsFree:x.IsFree,
                        Note:x.Note.trim()
                    });
                }

                return result;
            };

        const services = lines(this.services, 'labour');

        if (!services)
        {
            return null;
        }

        const parts = lines(this.partLines, 'part');

        if (!parts)
        {
            return null;
        }

        if (services.length + parts.length === 0)
        {
            this.toast.error('Validation', 'Put one labour or part line on the estimate at least.');
            return null;
        }

        return {
            BranchId:this.branchId,
            EstimateDate:this.estimateDate,
            ValidUntil:this.validUntil,
            CustomerId:this.customerId,
            CustomerName:this.customerName.trim(),
            Mobile:this.mobile.trim(),
            ServiceVehicleId:this.serviceVehicleId,
            ChassisNo:this.chassisNo.trim(),
            EngineNo:this.engineNo.trim(),
            RegistrationNo:this.registrationNo.trim(),
            ModelId:this.modelId,
            ModelName:this.modelName.trim(),
            BrandName:this.brandName.trim(),
            ColorName:this.colorName.trim(),
            KmReading:km,
            PurchaseDate:this.purchaseDate,
            FuelLevel:this.fuelLevel,
            JobType:this.jobType,
            LastServiceDate:this.lastServiceDate,
            LastServiceTakenNo:this.lastServiceDate ? this.lastServiceTakenNo : null,
            BasicRequirement:this.basicRequirement.trim(),
            Remarks:this.remarks.trim(),
            Services:services,
            Parts:parts,
            Observations:
                this.observations.map(x => ({
                    WorkshopObservationId:x.WorkshopObservationId,
                    Observation:x.Observation,
                    WorkshopDiagnosisId:x.WorkshopDiagnosisId,
                    Diagnosis:x.Diagnosis,
                    Note:x.Note.trim()
                }))
        };
    }

    onSave():
        void
    {
        if (this.isSaving || this.loading || !this.canEdit)
        {
            return;
        }

        const body = this.body();

        if (!body)
        {
            return;
        }

        this.isSaving = true;

        this.progress.show(this.mode === 'edit' ? 'Updating' : 'Saving', 'Saving the estimate...');

        this.ws.saveEstimate(this.mode === 'edit' ? this.entityId : '', body)
            .pipe(
                // then the terms choice of the estimate
                switchMap(
                    saved =>
                        this.saveTerms(saved?.PublicId ?? '').then(() => saved)))
            .subscribe(
        {
            next:saved =>
                // the bar fills, then the page carries on
                this.progress.finish(() =>
                {
                    this.isSaving = false;
                    this.toast.success('Success', `${wsEstimateName(saved)} was saved.`);

                    // Save and Update go back to the list (owner
                    // 2026-12-18) : the estimate is opened from
                    // there to be sent and approved
                    void this.router.navigate([this.mode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
                }),
            error:error =>
            {
                this.progress.fail();
                this.isSaving = false;
                this.failed(error, 'The estimate could not be saved.');
            }
        });
    }


    //===========================================================
    // Status (a saved estimate)
    //===========================================================

    // What each button of the Status card is for (owner
    // 2026-12-18) : only the buttons the estimate shows
    get buttonGuide(): { name: string; icon: string; tone: string; text: string }[]
    {
        const e = this.estimate;

        if (!e)
        {
            return [];
        }

        const text: Record<string, string> =
        {
            Sent:'The estimate was given to the customer. It waits for the answer; it can still be approved, rejected or revised.',
            Approved:'The customer agreed to the work and the price.',
            Rejected:'The customer does not want the work. Write the reason in Note first.'
        };

        const rows =
            (e.NextStatuses ?? []).map(x => ({ name:x, icon:this.statusIcon(x), tone:x === 'Rejected' ? 'danger' : 'primary', text:text[x] ?? '' }));

        if (e.CanRevise)
        {
            rows.push({ name:'Revise', icon:'fas fa-code-branch', tone:'light', text:'More work or another price : a new version of this estimate to change and send again. This one is kept for the record.' });
        }

        if (e.CanConvert)
        {
            rows.push({ name:'Create Job Card', icon:'fas fa-clipboard-list', tone:'light', text:'The customer takes the service now : Job Card Opening starts with the bike, the parts and the services of this estimate.' });
        }

        return rows;
    }

    // the names of those buttons, for the note on the edit page
    get buttonNames(): string
    {
        return this.buttonGuide.map(x => x.name).join(', ');
    }

    statusIcon(status: string): string
    {
        return status === 'Rejected' ? 'fas fa-ban'
            : status === 'Approved' ? 'fas fa-check'
            : 'fas fa-paper-plane';
    }

    changeStatus(status: string):
        void
    {
        if (!this.estimate || this.isSaving)
        {
            return;
        }

        const note = this.statusNote.trim();
        const name = wsEstimateName(this.estimate);

        if (status === 'Rejected' && !note)
        {
            this.toast.error('Reject', 'Write in the note why the customer rejected the estimate, then press Rejected again.');
            return;
        }

        const run =
            (): void =>
            {
                this.isSaving = true;

                this.ws.changeEstimateStatus(this.estimate!.PublicId, status, note).subscribe(
                {
                    next:estimate =>
                    {
                        this.isSaving = false;
                        this.statusNote = '';
                        this.fill(estimate, true);
                        this.toast.success('Status', `${name} is now ${estimate.Status}.`);
                        this.paint();
                    },
                    error:error =>
                    {
                        this.isSaving = false;
                        this.failed(error, 'The status could not be changed.');
                    }
                });
            };

        if (status === 'Approved')
        {
            this.confirmDialog.open(
                'Approve Estimate',
                `The customer approved ${name}?`,
                run,
                'Approved',
                'Not yet',
                'primary');
        }
        else if (status === 'Rejected')
        {
            this.confirmDialog.open('Reject Estimate', `The customer rejected ${name}?`, run, 'Rejected', 'Keep', 'danger');
        }
        else
        {
            run();
        }
    }

    // A new version : this one becomes Revised, the new Draft opens
    revise():
        void
    {
        if (!this.estimate || this.isSaving)
        {
            return;
        }

        const name = wsEstimateName(this.estimate);

        this.confirmDialog.open(
            'Revise Estimate',
            `Make a new version of ${name}? ${name} becomes Revised and cannot be used any more.`,
            () =>
            {
                this.isSaving = true;

                this.ws.reviseEstimate(this.estimate!.PublicId).subscribe(
                {
                    next:next =>
                    {
                        this.isSaving = false;
                        this.statusNote = '';

                        // from the view page : the edit page of the new
                        // version loads itself (its lists are not here)
                        if (this.mode === 'view')
                        {
                            void this.router.navigate(['../../edit', next.PublicId], { relativeTo:this.route });
                            return;
                        }

                        this.entityId = next.PublicId;
                        this.mode = 'edit';
                        this.parts = this.parts && this.parts.length > 0 ? this.parts : null;
                        this.fill(next, true);
                        this.toast.success('Revised', `${wsEstimateName(next)} is a Draft now : change it and send it again.`);
                        this.paint();

                        // the address follows the new version
                        void this.router.navigate(['../../edit', next.PublicId], { relativeTo:this.route, replaceUrl:true });
                    },
                    error:error =>
                    {
                        this.isSaving = false;
                        this.failed(error, 'The estimate could not be revised.');
                    }
                });
            },
            'Revise',
            'Keep',
            'primary');
    }

    openJobCard():
        void
    {
        if (this.estimate?.JobCardPublicId)
        {
            void this.router.navigate(['../../../job-cards/edit', this.estimate.JobCardPublicId], { relativeTo:this.route });
        }
    }

    // The customer takes the service : a new job card opens with the
    // customer, the bike, the labour and the parts of this estimate.
    // The estimate becomes Converted when that job card is saved
    createJobCard():
        void
    {
        if (!this.estimate?.CanConvert || this.isSaving)
        {
            return;
        }

        const estimate = this.estimate;

        this.confirmDialog.open(
            'Create Job Card',
            `Make a job card from ${wsEstimateName(estimate)}?${estimate.ChargeCollected ? ' The collected Estimate Charge comes off the service invoice only if the job card is on the day of the estimate.' : ''}`,
            () => void this.router.navigate(['../../../job-cards/add'], { relativeTo:this.route, queryParams:{ estimate:estimate.PublicId } }),
            'Create Job Card',
            'Not yet',
            'primary');
    }


    //===========================================================
    // The Estimate Charge : its collection
    //===========================================================

    // The accounts of the service center of the estimate only
    // (owner 2026-12-18 : every branch's cash account was offered).
    // Cash : its own cash account, never another branch's. Other
    // modes : its own and the ones of no branch; if there is none
    // of those, all of them, so a company-wide bank can be picked.
    ledgerItems(mode: string): Option[]
    {
        const all = this.ledgers.filter(x => x.CollectionAccount && x.LedgerType === mode);

        const branch = this.branchName.trim().toLowerCase();

        const own = all.filter(x => !!branch && (x.Branch ?? '').trim().toLowerCase() === branch);
        const open = all.filter(x => !(x.Branch ?? '').trim());

        const rows =
            !branch ? all
                : mode === 'Cash' ? (own.length > 0 ? own : open)
                : own.length + open.length > 0 ? [...own, ...open]
                : all;

        return rows
            .map(x => ({ label:`${x.LedgerName}  (${x.LedgerCode})${x.Branch ? '  |  ' + x.Branch : ''}`, value:x.LedgerCode }));
    }

    // The accounts money is collected in (asked once, when the charge
    // can be collected)
    private loadLedgers():
        void
    {
        if (this.ledgersAsked || !this.estimate?.CanCollect)
        {
            return;
        }

        this.ledgersAsked = true;

        this.ws.getLedgers().subscribe(
        {
            next:ledgers =>
            {
                this.ledgers = ledgers ?? [];
                this.resetPayments();
                this.paint();
            },
            error:error =>
            {
                this.ledgersAsked = false;
                this.failed(error, 'The collection accounts could not be loaded.');
            }
        });
    }

    // One Cash line of the whole charge
    private resetPayments():
        void
    {
        const cash = this.ledgerItems('Cash');
        const total = this.estimate?.ChargeTotal ?? 0;

        this.payments =
            this.estimate?.CanCollect
                ? [{ key:this.nextKey++, Mode:'Cash', LedgerCode:cash.length === 1 ? cash[0].value : '', Amount:total > 0 ? String(total) : '', TransactionRef:'' }]
                : [];
    }

    onCollectDate(date: Date | null):
        void
    {
        this.collectDate = date ? hrToText(date) : '';
        this.paint();
    }

    addPayment():
        void
    {
        const cash = this.ledgerItems('Cash');

        this.payments =
            [...this.payments, { key:this.nextKey++, Mode:'Cash', LedgerCode:cash.length === 1 ? cash[0].value : '', Amount:'', TransactionRef:'' }];

        this.paint();
    }

    onPayMode(line: PayLine, value: any):
        void
    {
        line.Mode = value ? String(value) : 'Cash';

        const items = this.ledgerItems(line.Mode);

        line.LedgerCode = items.length === 1 ? items[0].value : '';
        line.TransactionRef = '';

        this.paint();
    }

    onPayLedger(line: PayLine, value: any):
        void
    {
        line.LedgerCode = value ? String(value) : '';
        this.paint();
    }

    onPay(line: PayLine, field: 'Amount' | 'TransactionRef', event: Event):
        void
    {
        const input = event.target as HTMLInputElement;

        if (field === 'Amount')
        {
            const clean = input.value.replace(/[^0-9.]/g, '');

            if (clean !== input.value)
            {
                input.value = clean;
            }
        }

        line[field] = input.value;

        this.paint();
    }

    removePayment(line: PayLine):
        void
    {
        this.payments = this.payments.filter(x => x !== line);
        this.paint();
    }

    // The charge is collected : its journal and a Receipt Voucher are
    // posted, and the estimate can be printed
    collect():
        void
    {
        if (!this.estimate?.CanCollect || this.isSaving)
        {
            return;
        }

        const estimate = this.estimate;
        const name = wsEstimateName(estimate);

        if (!this.collectDate)
        {
            this.toast.error('Validation', 'Choose the date of the collection.');
            return;
        }

        if (!estimate.CustomerId)
        {
            this.toast.error('Validation', 'Pick the Customer Profile on the estimate and save it first : the charge is posted to the customer\'s ledger.');
            return;
        }

        const payments =
            this.payments
                .filter(x => (Number(x.Amount) || 0) > 0 || !!x.LedgerCode)
                .map(x => ({
                    Mode:x.Mode,
                    LedgerCode:x.LedgerCode,
                    LedgerName:this.ledgers.find(l => l.LedgerCode === x.LedgerCode)?.LedgerName ?? '',
                    Amount:Math.round((Number(x.Amount) || 0) * 100) / 100,
                    TransactionRef:x.Mode === 'MFS' ? x.TransactionRef.trim() : ''
                }));

        for (const pay of payments)
        {
            if (!pay.LedgerCode)
            {
                this.toast.error('Validation', `Choose the ${pay.Mode} account the money goes to.`);
                return;
            }

            if (pay.Amount <= 0)
            {
                this.toast.error('Validation', `${pay.Mode} : give the amount collected.`);
                return;
            }

            if (pay.Mode === 'MFS' && !pay.TransactionRef)
            {
                this.toast.error('Validation', 'MFS : give the transaction ID.');
                return;
            }
        }

        const paid =
            Math.round(payments.reduce((sum, x) => sum + x.Amount, 0) * 100) / 100;

        if (paid !== Math.round(estimate.ChargeTotal * 100) / 100)
        {
            this.toast.error('Validation', `The Estimate Charge is ${wsMoney(estimate.ChargeTotal)} : collect exactly that (the lines add up to ${wsMoney(paid)}).`);
            return;
        }

        this.confirmDialog.open(
            'Collect Estimate Charge',
            `Collect ${wsMoney(estimate.ChargeTotal)} from ${estimate.CustomerName} for ${name}? A Receipt Voucher is posted.`,
            () =>
            {
                this.isSaving = true;

                this.progress.show('Collecting', 'Posting the Estimate Charge...');

                this.ws.collectEstimateCharge(estimate.PublicId, { CollectDate:this.collectDate, Payments:payments }).subscribe(
                {
                    next:saved =>
                        this.progress.finish(() =>
                        {
                            this.isSaving = false;
                            this.fill(saved, true);
                            this.toast.success('Collected', `${saved.ChargeReceiptVoucherNo || 'The Receipt Voucher'} was posted. ${name} can be printed now.`);
                            this.paint();
                        }),
                    error:error =>
                    {
                        this.progress.fail();
                        this.isSaving = false;
                        this.failed(error, 'The Estimate Charge could not be collected.');
                    }
                });
            },
            'Collect',
            'Not yet',
            'primary');
    }
}
