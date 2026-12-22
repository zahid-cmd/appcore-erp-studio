//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    DoCheck,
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
    forkJoin,
    of
}
from 'rxjs';

import { plainBikeName, plainCustomerName } from '../../../../shared/print/customer-name';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { StepTabsComponent, StepTabsStep } from '../../../../shared/components/layout/step-tabs/step-tabs';
import { WorkspaceArtComponent } from '../../../../shared/components/layout/workspace-art/workspace-art';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { DropdownComponent } from '../../../../shared/components/controls/dropdown/dropdown';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { ToggleSwitchComponent } from '../../../../shared/components/controls/toggle-switch/toggle-switch';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { DateRange, DateRangeComponent, currentMonthRange, inDateRange } from '../../../../shared/components/controls/date-range/date-range';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent, ListTableRowAction, ListTableRowActionEvent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { WsStartQueueComponent, WsStartQueueSignal } from '../../shared/start-queue/ws-start-queue';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { AppProgressService as HrProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import { textToDate as hrToDate, dateToText as hrToText } from '../../../../shared/utils/date-text';

import { WsService } from '../../shared/ws.service';

import { openJobCardPrint, openJobCardTokensPrint } from '../../print/job-card.print';

import
{
    JobCard,
    JobRequirementDiscount,
    SaveJobRequirement,
    JobCardBike,
    JobCardMotorBike,
    JobCardLookups,
    JobCardPart,
    JobCardService,
    JobCardScheduleOption,
    JobCardMembership,
    JobCardCampaign,
    JobCardAccess,
    JobCardStatusLine,
    JobCardWorkEntry,
    OutsourcedPart,
    OutsourcedParts,
    WorkshopOutsideWork,
    SaveJobCard,
    WsPartOption,
    WsServiceItem,
    wsDateTime,
    wsDay,
    wsModelText,
    wsMinutes,
    wsMoney,
    wsStatusColor,
    wsJobStatus
}
from '../../shared/ws.models';


//===============================================================
// Model
//===============================================================

type Mode =
    'list' | 'add' | 'edit' | 'view';

type Section =
    'complaints' | 'services' | 'parts' | 'checklist' | 'assign' | 'work' | 'status';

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
}

interface CheckLine
{
    WorkshopChecklistItemId: number;
    ItemName: string;
    Result: string;
    Note: string;
}

interface Option
{
    label: string;
    value: any;
}


//===============================================================
// Job Cards (Service Operations > Workshop Management)
//
// One page : the list, and the form of one job card (add / edit /
// view). The form : left the bike, the customer and the check-in;
// right the complaints, the labour, the parts needed, the check-in
// checklist, the technician time stamps and the status.
//
// A saved card is worked on from its edit page : technicians start
// and stop (time stamped), the status moves Open > In Progress >
// Work Done > Ready. Invoicing and delivery come with Service
// Invoices.
//===============================================================

// A row of the customer search : a customer and the bikes the
// service center knows of him
interface CustomerHit
{
    key: string;
    customerId: number | null;
    name: string;
    mobile: string;
    bikes: JobCardBike[];
}

@Component(
{
    selector:'job-cards',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        OrbitLoaderComponent,
        StepTabsComponent,
        WorkspaceArtComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        DropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        ToggleSwitchComponent,
        SearchBoxComponent,
        DateRangeComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        WsStartQueueComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./job-cards.html',
    styleUrl:'./job-cards.css'
})
export class JobCardsPage
implements OnInit, DoCheck
{
    private readonly ws = inject(WsService);

    // Waiting to Start (owner 2026-12-08) : the pop-up, and the
    // word that Work Done was pressed (the list opens it)
    private readonly startSignal = inject(WsStartQueueSignal);

    @ViewChild('startQueue')
    private startQueue?: WsStartQueueComponent;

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

    readonly minutes = wsMinutes;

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

    get isView(): boolean
    {
        return this.mode === 'view';
    }

    // The fields can be changed : a new card, or a card still open.
    // A stage is a page action : the opening desk changes a card
    // while it is Open, the work desk afterwards.
    get canEdit(): boolean
    {
        // the assignment desk only assigns
        if (this.desk === 'assignment')
        {
            return false;
        }

        if (this.mode === 'add')
        {
            return this.access.CanOpen;
        }

        if (this.mode !== 'edit' || !this.card?.CanEdit)
        {
            return false;
        }

        return this.card.Status === 'Open' ? this.access.CanEditOpen : this.access.CanWork;
    }

    // What the user may do (all, until the lists are read)
    get access(): JobCardAccess
    {
        return this.lookups?.Access ?? { CanOpen:true, CanEditOpen:true, CanAssign:true, CanWork:true };
    }

    // Job Card Assignment can be saved
    get canAssign(): boolean
    {
        return this.mode === 'edit' && !!this.card?.CanAssign && this.access.CanAssign;
    }

    // Work can be started, stopped and removed
    get canWork(): boolean
    {
        return this.mode === 'edit' && !!this.card?.CanWorkOn && this.access.CanWork;
    }

    // The statuses the user may move the card to
    get nextStatuses(): string[]
    {
        const current = this.card?.Status ?? '';

        return (this.card?.NextStatuses ?? []).filter(target =>
            current === 'Assigned' && target === 'Open' ? this.access.CanAssign
            : current === 'Open' || current === 'Cancelled' ? this.access.CanEditOpen
            : this.access.CanWork);
    }

    // The stages of a job card, strictly in order
    readonly stages =
        ['Opening', 'Assignment', 'Work', 'Closing', 'Billing', 'Delivery'];

    get stageNo(): number
    {
        return Number(this.card?.StageNo) || 0;
    }

    // The labour and the parts can be changed : not while the card
    // follows an approved estimate
    get canEditLines(): boolean
    {
        return this.canEdit && !this.card?.LinesLocked;
    }

    // The estimate the card was made from opens
    openEstimate():
        void
    {
        if (this.card?.EstimatePublicId)
        {
            void this.router.navigate(['../../../service-estimates/view', this.card.EstimatePublicId], { relativeTo:this.route });
        }
    }

    // The desk this page is opened as : '' the Job Cards page (all
    // the stages), or the page of one stage (its own menu entry)
    desk:
        '' | 'opening' | 'assignment' = '';

    get listTitle(): string
    {
        return this.desk === 'opening' ? 'Job Card Opening' : this.desk === 'assignment' ? 'Job Card Assignment' : 'Job Cards';
    }

    get listSubtitle(): string
    {
        return this.desk === 'opening'
            ? 'Stage 1 : receive the bike, open the job card, print the tokens of the customer'
            : this.desk === 'assignment'
                ? 'Stage 2 : give an opened job card its service engineer, bay and technicians'
                : 'The bikes in the workshop : check-in, work and technician time';
    }

    get listIcon(): string
    {
        return this.desk === 'opening' ? 'fas fa-door-open' : this.desk === 'assignment' ? 'fas fa-user-check' : 'fas fa-clipboard-list';
    }

    // The simple page (route data) : only what opens a job card -
    // date, numbers, customer, bike, check-in. No labour, no parts,
    // no tabs. The full form stays in this page, on no route for now.
    simple =
        false;

    // The New Job page : one light step, the workspace layout
    readonly openSteps:
        StepTabsStep[] =
    [
        { id:'open', label:'Job Opening' },
        { id:'observations', label:'Observations' },
        // the check-in checklist (owner 2026-12-05) : it was on the
        // full form only
        { id:'checklist', label:'Checklist' }
    ];

    openTab =
        'open';

    // An assigned job (owner 2026-12-06) : what was done on it is
    // seen before Work Done - its parts, its service charges and a
    // summary, read only (they are changed on Job Card Requirements
    // and Parts Issues)
    private readonly workSteps:
        StepTabsStep[] =
    [
        ...this.openSteps,
        { id:'parts', label:'Parts' },
        { id:'services', label:'Services' },
        // the outside works and the parts bought outside, read only
        // (owner 2026-12-06) : they are entered on Job Outsourcing
        { id:'outsourcing', label:'Outsourcing' },
        { id:'summary', label:'Summary' }
    ];

    // The posted outsourcing of the job : what the customer is billed
    // for it (a cancelled entry does not count)
    private outPosted(rows: OutsourcedPart[]):
        OutsourcedPart[]
    {
        return rows.filter(x => x.Status === 'Posted');
    }

    get workOutWorksTotal():
        number
    {
        return this.outPosted(this.outWorkRows).reduce((total, x) => total + (Number(x.SellAmount) || 0), 0);
    }

    get workOutPartsTotal():
        number
    {
        return this.outPosted(this.outPartRows).reduce((total, x) => total + (Number(x.SellAmount) || 0), 0);
    }

    get workOutTotal():
        number
    {
        return this.workOutWorksTotal + this.workOutPartsTotal;
    }

    // the live (not cancelled) lines of each group
    get workOutWorksCount():
        number
    {
        return this.outPosted(this.outWorkRows).length;
    }

    get workOutPartsCount():
        number
    {
        return this.outPosted(this.outPartRows).length;
    }

    get workOutCount():
        number
    {
        return this.outPosted(this.outWorkRows).length + this.outPosted(this.outPartRows).length;
    }

    get showWork():
        boolean
    {
        return !!this.card && !['Open', 'Cancelled'].includes(this.card.Status);
    }

    get stepsShown():
        StepTabsStep[]
    {
        return this.showWork ? this.workSteps : this.openSteps;
    }

    get workParts():
        JobCardPart[]
    {
        return this.card?.Parts ?? [];
    }

    get workServices():
        JobCardService[]
    {
        return this.card?.Services ?? [];
    }

    //===========================================================
    // View Job : the discount each line is expected to take on the
    // job bill (owner 2026-12-15), as Job Card Requirements shows it :
    // the better of the Service Campaign and the membership card,
    // never both. Counted by the API; shown only.
    //===========================================================

    private workDiscountCard: JobCard | null =
        null;

    private workDiscountCall =
        0;

    private workPartDiscounts: (JobRequirementDiscount | null)[] =
        [];

    private workServiceDiscounts: (JobRequirementDiscount | null)[] =
        [];

    workMemberText =
        '';

    ngDoCheck():
        void
    {
        const card = this.mode === 'add' ? null : this.card;

        if (card === this.workDiscountCard)
        {
            return;
        }

        this.workDiscountCard = card;
        this.workPartDiscounts = [];
        this.workServiceDiscounts = [];
        this.workMemberText = '';

        const call = ++this.workDiscountCall;

        if (!card?.PublicId || ((card.Parts ?? []).length === 0 && (card.Services ?? []).length === 0))
        {
            return;
        }

        this.ws
            .getJobRequirementProjection(
                card.PublicId,
                {
                    EstimatePublicId:null,
                    Parts:card.Parts ?? [],
                    Services:card.Services ?? [],
                    Note:''
                } as SaveJobRequirement)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:result =>
                {
                    if (call !== this.workDiscountCall)
                    {
                        return;
                    }

                    this.workPartDiscounts = (result?.Parts ?? []).map(x => x && x.Discount > 0 ? x : null);
                    this.workServiceDiscounts = (result?.Services ?? []).map(x => x && x.Discount > 0 ? x : null);
                    this.workMemberText = result?.MembershipNo ? `${result.MembershipCardName || 'Membership'} - ${result.MembershipNo}` : '';
                    this.cdr.detectChanges();
                },
                // (the projection only : the page works without it)
                error:() => undefined
            });
    }

    workDiscount(kind: 'parts' | 'services', index: number): number
    {
        return (kind === 'parts' ? this.workPartDiscounts : this.workServiceDiscounts)[index]?.Discount ?? 0;
    }

    workDiscountSource(kind: 'parts' | 'services', index: number): string
    {
        return (kind === 'parts' ? this.workPartDiscounts : this.workServiceDiscounts)[index]?.Source ?? '';
    }

    // "Campaign 2%" / "Member 5%" / "Campaign Free"
    workDiscountNote(kind: 'parts' | 'services', index: number): string
    {
        const d = (kind === 'parts' ? this.workPartDiscounts : this.workServiceDiscounts)[index];

        return d ? `${d.Source} ${d.IsFree ? 'Free' : d.Percent + '%'}` : '';
    }

    private workDiscountSum(kind: 'parts' | 'services' | 'all', source: string): number
    {
        const rows =
            kind === 'parts' ? this.workPartDiscounts
            : kind === 'services' ? this.workServiceDiscounts
            : [...this.workPartDiscounts, ...this.workServiceDiscounts];

        return Math.round(rows.reduce((sum, x) => sum + (x && (!source || x.Source === source) ? x.Discount : 0), 0) * 100) / 100;
    }

    get workPartsDiscount(): number
    {
        return this.workDiscountSum('parts', '');
    }

    get workServicesDiscount(): number
    {
        return this.workDiscountSum('services', '');
    }

    get workCampaignDiscount(): number
    {
        return this.workDiscountSum('all', 'Campaign');
    }

    get workMemberDiscount(): number
    {
        return this.workDiscountSum('all', 'Member');
    }

    // of a part : what is still not issued (a typed part is not issued)
    notIssued(part: JobCardPart):
        number
    {
        return part.ItemId == null ? 0 : Math.max(0, (Number(part.Quantity) || 0) - (Number(part.Issued) || 0));
    }

    get notIssuedCount():
        number
    {
        return this.workParts.filter(x => this.notIssued(x) > 0).length;
    }

    get workPartsTotal():
        number
    {
        return Number(this.card?.PartsTotal) || 0;
    }

    get workServicesTotal():
        number
    {
        return Number(this.card?.LabourTotal) || 0;
    }

    // The bike : bought, serviced last (yyyy-MM-dd). A bike sold by
    // us : from the records, not changed here. A bike of another
    // showroom : asked from the customer.
    purchaseDate =
        '';

    lastServiceDate =
        '';

    // A bike of another showroom, first time here (owner 2026-12-05) :
    // which service that last one was. 0 : General Service; 1.. : that
    // scheduled service of the brand's Service Policy; null : not told.
    lastServiceTakenNo:
        number | null = null;

    // The scheduled services of the bike's brand, then General Service
    // (a brand with no Service Policy : nothing, the box is not shown)
    get lastServiceItems():
        { label:string; value:number }[]
    {
        const rows =
            (this.lookups?.LastServices ?? []).filter(x => x.BrandManagementId === this.brandManagementId);

        return rows.length === 0
            ? []
            : [...rows.map(x => ({ label:x.Text, value:x.No })), { label:'General Service', value:0 }];
    }

    // A saved card of an outside bike : the service that was told,
    // shown read only ('' : nothing was told)
    get lastServiceTakenText():
        string
    {
        const no = this.lastServiceTakenNo;

        return no === null || no === undefined || !this.card
            ? ''
            : no === 0 ? 'General Service'
            : this.card.LastServiceTaken
                || this.lastServiceItems.find(x => x.value === no)?.label
                || '';
    }

    // the model of a bike that is not typed : "REVOO - A04"
    get modelShown():
        string
    {
        return wsModelText(this.brandName, this.modelName);
    }

    // Asked for a typed bike with a last service date; needed when
    // the purchase date is not given
    get lastServiceTakenOff():
        boolean
    {
        return !this.canEdit || !!this.serviceVehicleId || !this.lastServiceDate || this.bikeKnownHere;
    }

    // the bike picked was on an earlier job card here (not kept as
    // a Service Vehicle) : the last service is known, nothing asked
    bikeKnownHere = false;

    // A bike not sold by us has no schedule until its first card is
    // saved : the schedule it WILL get is read from its dates and put
    // in the Scheduled Service box, so the service of today goes on
    // this first card (owner 2026-12-05). The rows are not stored
    // yet : their id is -SequenceNo, sent as OutsideScheduleNo.
    private outsideNo = 0;

    // The scheduled service the page picked by itself (not the
    // user) : picked again when the dates or the last service taken
    // change (owner 2026-12-06)
    private outsideAutoId:
        number | null = null;

    private loadOutsideSchedule():
        void
    {
        if (!this.simple || this.mode !== 'add' || this.serviceVehicleId)
        {
            return;
        }

        const no = ++this.outsideNo;

        const brand = this.brandManagementId;

        // by the purchase date; or from the scheduled service told
        const known =
            !!brand
            && this.lastServiceItems.length > 0
            && (!!this.purchaseDate || (!!this.lastServiceDate && (this.lastServiceTakenNo ?? 0) > 0));

        if (!known)
        {
            this.putOutsideSchedule([]);
            return;
        }

        this.ws.getOutsideSchedule(brand!, this.purchaseDate, this.lastServiceDate, this.lastServiceDate ? this.lastServiceTakenNo : null, this.jobDate).subscribe(
        {
            next:rows =>
            {
                if (no === this.outsideNo && !this.serviceVehicleId)
                {
                    this.putOutsideSchedule(rows ?? []);
                }
            },
            // the card is saved without a scheduled service then
            error:() => undefined
        });
    }

    private putOutsideSchedule(rows: JobCardBike['Schedules']):
        void
    {
        const had = this.scheduleId;

        this.putSchedules(rows ?? []);

        // the one picked is not on the schedule any more; or the page
        // picked it by itself : the due one is found again below
        if (had
            && (had === this.outsideAutoId
                || !(rows ?? []).some(x => x.ServiceVehicleScheduleId === had)))
        {
            this.onSchedule(null);
        }

        this.outsideAutoId = null;

        // The service that is due now comes by itself, and the Service
        // Type with it (owner 2026-12-05) : the first Due one that this
        // job can take. None due : General Service stays.
        if (!this.scheduleId)
        {
            const due =
                (rows ?? []).find(x =>
                    x.StatusText === 'Due'
                    && !!x.ScheduledServiceId
                    && (x.ServiceType !== 'Free'
                        || (this.logicalFree !== 'membership'
                            && !(this.jobDate && this.openDay(x) && this.jobDate < this.openDay(x)))));

            if (due)
            {
                this.onSchedule(due.ServiceVehicleScheduleId);
                this.outsideAutoId = this.scheduleId;
            }
        }

        this.cdr.detectChanges();
    }

    onLastServiceTaken(value: any):
        void
    {
        this.lastServiceTakenNo = value === null || value === undefined || value === '' ? null : Number(value);
        this.loadOutsideSchedule();
        this.cdr.detectChanges();
    }

    // The observations of the opening desk : picked from the list
    // of Workshop Configuration. One at least; a customer with no
    // complaint gets the fixed one.
    static readonly NO_COMPLAINT =
        'No complaint or problem';

    openObs:
        { key: number; WorkshopObservationId: number | null; Observation: string; Note: string }[] = [];

    observationItems:
        { label: string; value: number }[] = [];

    observationPick:
        number | null = null;

    // The Observation list (owner 2026-12-11) : one that is on the
    // job already is not offered again. Kept until the list or the
    // observations of the job change.
    private observationChoicesKey =
        '';

    private observationChoicesList:
        { label: string; value: number }[] = [];

    get observationChoices():
        { label: string; value: number }[]
    {
        const onJob = this.openObs.map(x => x.WorkshopObservationId).filter(x => x != null);

        const key = `${this.observationItems.length}|${onJob.join(',')}`;

        if (key !== this.observationChoicesKey)
        {
            this.observationChoicesKey = key;
            this.observationChoicesList = this.observationItems.filter(x => !onJob.includes(x.value));
        }

        return this.observationChoicesList;
    }

    get noComplaint(): boolean
    {
        return this.openObs.some(x => x.WorkshopObservationId === null && x.Observation === JobCardsPage.NO_COMPLAINT);
    }

    // The default observation of Workshop Configuration : a new job
    // starts with it
    private defaultObservationId:
        number | null = null;

    private putDefaultObservation():
        void
    {
        const item = this.observationItems.find(x => x.value === this.defaultObservationId);

        if (this.mode === 'add' && item && this.openObs.length === 0)
        {
            this.openObs = [{ key:this.nextKey++, WorkshopObservationId:item.value, Observation:item.label, Note:'' }];
        }
    }

    private loadObservationList():
        void
    {
        this.ws.getEstimateObservationLists().subscribe(
        {
            next:lists =>
            {
                this.observationItems =
                    (lists?.Observations ?? [])
                        .filter(x => x.IsActive !== false)
                        .map(x => ({ label:x.Name, value:x.WorkshopObservationId }));

                this.defaultObservationId =
                    (lists?.Observations ?? []).find(x => x.IsDefault === true && x.IsActive !== false)?.WorkshopObservationId ?? null;

                this.canAddObservation = lists?.CanAdd === true;

                this.putDefaultObservation();

                this.cdr.detectChanges();
            },
            error:error => this.failed(error, 'The observations could not be loaded.')
        });
    }

    onObservationPick(value: any):
        void
    {
        const id = Number(value) || 0;

        const item = this.observationItems.find(x => x.value === id);

        this.observationPick = null;

        if (item && !this.openObs.some(x => x.WorkshopObservationId === id))
        {
            // a problem is seen : "no complaint" goes
            this.openObs =
                [
                    ...this.openObs.filter(x => x.WorkshopObservationId !== null),
                    { key:this.nextKey++, WorkshopObservationId:id, Observation:item.label, Note:'' }
                ];
        }

        this.cdr.detectChanges();
    }

    // New Observation (owner 2026-12-05) : one that is not in the
    // list is typed here; it goes to the list of Workshop
    // Configuration and onto this job. The same page action as on the
    // estimate : Add Observation (Service Estimates).
    canAddObservation = false;

    newObsOpen = false;

    newObsText = '';

    newObsSaving = false;

    openNewObservation():
        void
    {
        this.newObsOpen = !this.newObsOpen;
        this.newObsText = '';
        this.cdr.detectChanges();

        if (this.newObsOpen)
        {
            setTimeout(() => (document.querySelector('.jc-obs-new input') as HTMLInputElement | null)?.focus());
        }
    }

    onNewObsText(value: any):
        void
    {
        this.newObsText = String(value ?? '');

        this.cdr.detectChanges();
    }

    // While a new observation is typed (owner 2026-12-12) : the ones
    // in the list already that match it are shown under the box, so
    // the same observation is not added twice. A click puts the
    // one of the list onto the job. Every typed word must be in the
    // name; the ones that start with the text come first.
    get newObsMatches():
        { id: number; label: string; onJob: boolean }[]
    {
        const text = this.newObsText.trim().toLowerCase();

        if (text.length < 2)
        {
            return [];
        }

        const words = text.split(/\s+/).filter(x => !!x);

        return this.observationItems
            .filter(x => words.every(w => String(x.label ?? '').toLowerCase().includes(w)))
            .sort((a, b) =>
                Number(String(b.label).toLowerCase().startsWith(text)) - Number(String(a.label).toLowerCase().startsWith(text))
                || String(a.label).localeCompare(String(b.label)))
            .slice(0, 12)
            .map(x => (
                {
                    id:Number(x.value),
                    label:String(x.label),
                    onJob:this.openObs.some(o => o.WorkshopObservationId === Number(x.value))
                }));
    }

    pickNewObsMatch(id: number):
        void
    {
        this.onObservationPick(id);

        this.newObsOpen = false;
        this.newObsText = '';

        this.cdr.detectChanges();
    }

    addNewObservation():
        void
    {
        const name = this.newObsText.trim();

        if (!this.canAddObservation || this.newObsSaving)
        {
            return;
        }

        if (!name)
        {
            this.toast.error('Observation', 'Type the new observation, then press Add.');
            return;
        }

        // in the list already (same name) : that one goes onto the
        // job, no second one is made
        const same =
            this.observationItems.find(x => String(x.label ?? '').trim().toLowerCase() === name.toLowerCase());

        if (same)
        {
            this.pickNewObsMatch(Number(same.value));

            return;
        }

        this.newObsSaving = true;
        this.cdr.detectChanges();

        this.ws.addEstimateObservation(name).subscribe(
        {
            next:observation =>
            {
                this.newObsSaving = false;
                this.newObsOpen = false;
                this.newObsText = '';

                // into the list (it may be there already : the same name)
                if (!this.observationItems.some(x => x.value === observation.WorkshopObservationId))
                {
                    this.observationItems =
                        [...this.observationItems, { label:observation.Name, value:observation.WorkshopObservationId }]
                            .sort((a, b) => a.label.localeCompare(b.label));
                }

                // ... and onto the job
                this.onObservationPick(observation.WorkshopObservationId);
            },
            error:error =>
            {
                this.newObsSaving = false;
                this.failed(error, 'The observation could not be added.');
                this.cdr.detectChanges();
            }
        });
    }

    // The customer has no complaint : the only observation
    setNoComplaint():
        void
    {
        this.openObs =
            [{ key:this.nextKey++, WorkshopObservationId:null, Observation:JobCardsPage.NO_COMPLAINT, Note:'' }];

        this.cdr.detectChanges();
    }

    removeObservation(row: { key: number }):
        void
    {
        this.openObs = this.openObs.filter(x => x.key !== row.key);
        this.cdr.detectChanges();
    }

    onObsNote(row: { Note: string }, event: Event):
        void
    {
        row.Note = (event.target as HTMLInputElement).value;
    }

    // Clear (the New Job page) : the form as it opens
    clearForm():
        void
    {
        if (!this.simple || this.mode !== 'add' || this.isSaving)
        {
            return;
        }

        // the customer, the bike, the search
        this.changeCustomer();

        this.jobDate = (this.lookups?.Today ?? '').substring(0, 10) || hrToText(new Date());
        this.jobType = (this.lookups?.JobTypes ?? [])[0] ?? '';
        this.previewNo();
        this.kmReading = '';
        this.fuelLevel = '';
        this.basicRequirement = '';
        this.remarks = '';
        this.purchaseDate = '';
        this.lastServiceDate = '';
        this.lastServiceTakenNo = null;
        this.checklist = this.checklist.map(x => ({ ...x, Result:'', Note:'' }));
        this.openObs = [];
        this.putDefaultObservation();
        this.observationPick = null;
        this.newObsOpen = false;
        this.newObsText = '';
        this.openTab = 'open';

        this.cdr.detectChanges();
    }

    onPurchaseDate(date: Date | null):
        void
    {
        this.purchaseDate = date ? hrToText(date) : '';
        this.loadOutsideSchedule();
        this.cdr.detectChanges();
    }

    onLastServiceDate(date: Date | null):
        void
    {
        this.lastServiceDate = date ? hrToText(date) : '';

        if (!this.lastServiceDate)
        {
            this.lastServiceTakenNo = null;
        }

        this.loadOutsideSchedule();
        this.cdr.detectChanges();
    }

    readonly openConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:false,
        reserveFooterSpace:false,
        bodyScrollable:true,
        fixedHeight:true
    };

    get openBranchName(): string
    {
        return this.branchItems.find(x => x.value === this.branchId)?.label ?? '';
    }

    // The New Job page : the customer is never typed. He is found
    // by the search; when nobody is found, Add sends the user to
    // Customer Profiles (Outside customer) and brings him back here
    // with the saved customer on the card.
    searchedNone =
        false;

    // The matches of the toolbar search open right under its box :
    // the same left edge, the same width
    toolBox =
        { left:0, top:0, width:0 };

    private placeResults():
        void
    {
        const box = document.querySelector('.jc-tool-search .se-cust-search');

        if (box)
        {
            const rect = box.getBoundingClientRect();

            this.toolBox = { left:rect.left, top:rect.bottom, width:rect.width };
        }
    }

    // The search holds a whole mobile number : 11 digits
    get fullMobileTyped(): boolean
    {
        return /^[0-9]{11}$/.test((this.customerQuery ?? '').trim());
    }

    // Add opens only when a whole mobile number (11 digits) was
    // searched and nobody has it (owner 2026-11-18)
    get canAddCustomer(): boolean
    {
        return this.mode === 'add' && !this.customerPicked && this.searchedNone && this.fullMobileTyped && this.access.CanOpen;
    }

    addCustomer():
        void
    {
        if (!this.canAddCustomer)
        {
            return;
        }

        const typed = this.customerQuery.trim();

        void this.router.navigate(
            ['/settings/client-settings/customer-profiles/add'],
            {
                queryParams:
                {
                    type:'Outside',
                    lockType:'1',
                    returnUrl:this.router.url.split('?')[0],
                    // a phone number typed in the search goes with him
                    phone:/^[0-9+][0-9 -]{5,19}$/.test(typed) ? typed : null
                }
            });
    }

    // Back from Customer Profiles (?customerPhone=) : the saved
    // customer comes onto the card
    private pickReturnedCustomer():
        void
    {
        const phone = (this.route.snapshot.queryParamMap.get('customerPhone') ?? '').trim();

        if (!phone || this.mode !== 'add')
        {
            return;
        }

        void this.router.navigate([], { relativeTo:this.route, queryParams:{ customerPhone:null }, queryParamsHandling:'merge', replaceUrl:true });

        this.ws.findBikes(phone).subscribe(
        {
            next:bikes =>
            {
                const hits = this.toHits(bikes ?? []);

                const hit = hits.find(x => (x.mobile || '').trim() === phone) ?? (hits.length === 1 ? hits[0] : null);

                if (hit)
                {
                    this.pickHit(hit);
                    return;
                }

                // several, none exactly : the user chooses
                this.customerQuery = phone;
                this.hits = hits;
                this.hitActive = 0;
                this.hitsOpen = hits.length > 0;
                this.placeResults();
                this.searchedNone = hits.length === 0;
                this.cdr.detectChanges();
            },
            error:error => this.failed(error, 'The saved customer could not be loaded : search the phone number.')
        });
    }

    // A new card : the number it will get (today, this service
    // center), shown before saving; otherwise "Given when it is saved"
    private previewNo():
        void
    {
        if (this.card || this.mode !== 'add')
        {
            return;
        }

        const today = (this.lookups?.Today ?? '').substring(0, 10);

        this.jobCardNo =
            (this.jobDate === today ? this.lookups?.NextJobCardNos?.[this.branchId] : '')
            || this.lookups?.NextJobCardNo
            || '';
    }

    // The token, big, on the New Job page : the one of the saved
    // card; before saving, the one the card will get (today, this
    // service center); '-' when it cannot be told or there is none
    get tokenBig(): string
    {
        if (this.card)
        {
            return this.tokenNo || '-';
        }

        const today = (this.lookups?.Today ?? '').substring(0, 10);

        if (this.jobType === 'Internal' || !this.branchId || !today || this.jobDate !== today)
        {
            return '-';
        }

        return jobToken('W-' + String(this.lookups?.NextTokens?.[this.branchId] ?? 1).padStart(3, '0'), this.jobDate);
    }

    // The big token in two parts : "1118" (regular) and "001" (big)
    // mmdd001 (no hyphen, owner 2026-11-18) : the first four are
    // the month and the day, the rest the serial
    get tokenPrefix(): string
    {
        return /^[0-9]{7,}$/.test(this.tokenBig) ? this.tokenBig.substring(0, 4) : '';
    }

    get tokenSerial(): string
    {
        return /^[0-9]{7,}$/.test(this.tokenBig) ? this.tokenBig.substring(4) : this.tokenBig;
    }

    get tokenNote(): string
    {
        if (this.card)
        {
            return this.tokenNo ? 'The serial token of this job card' : 'This job card has no serial token';
        }

        return this.jobType === 'Internal'
            ? 'An internal job has no serial token'
            : this.tokenBig === '-'
                ? 'Given when the job card is saved'
                : 'The next serial token : given when the job card is saved';
    }

    // The day-wise serial of the card : 001, 002 ...
    get tokenNo(): string
    {
        return jobToken(this.card?.WelcomeTokenNo, this.card?.JobDate);
    }

    // The card has the tokens of the customer
    get hasTokens(): boolean
    {
        return !!this.card?.WelcomeTokenNo || !!this.card?.DeliveryTokenNo;
    }

    get pageTitle(): string
    {
        if (this.desk === 'assignment')
        {
            return this.mode === 'edit' ? 'Assign Job Card' : 'View Job Card';
        }

        if (this.simple)
        {
            return this.mode === 'add' ? 'New Job' : this.mode === 'edit' ? 'Update Job' : 'View Job';
        }

        return this.mode === 'add' ? 'Add Job Card' : this.mode === 'edit' ? 'Update Job Card' : 'View Job Card';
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

    tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Open', label:'Open' },
        { id:'Assigned', label:'Assigned' },
        { id:'Allocated', label:'Allocated' },
        { id:'In Progress', label:'In Progress' },
        { id:'Waiting Parts', label:'Waiting Parts' },
        { id:'Work Done', label:'Work Done' },
        { id:'Ready', label:'Ready' },
        { id:'Invoiced', label:'Closed' },
        { id:'Delivered', label:'Delivered' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    // the statuses sit in a dropdown on the right (one tab : the page)
    readonly statusFilterItems = this.tabs.map(x => ({ label:x.id === 'all' ? 'All Statuses' : x.label, value:x.id }));

    selectedTab =
        'all';

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        // balanced (owner 2026-11-19) : fewer, wider columns - the
        // date || the serial token under the job card no, the mobile
        // under the customer, the bike no under the model
        { header:'Job Card', field:'JobCardNo', width:'250px', align:'left', subField:'DateText', subFigureField:'TokenText' },
        { header:'Customer', field:'CustomerName', width:'200px', align:'left', subField:'Mobile' },
        { header:'Model', field:'ModelText', width:'210px', align:'left', subField:'BikeText' },
        { header:'Job Type', field:'JobType', width:'160px', align:'left' },
        // the technician the job was assigned to, his bay under the
        // name (owner 2026-12-11)
        { header:'Technician / Bay', field:'TechnicianText', width:'190px', align:'left', subField:'BayText' },
        { header:'Working Now', field:'WorkingNow', width:'150px', align:'left' },
        { header:'Status', field:'StatusText', width:'175px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'250px', align:'center' }
    ];

    //===========================================================
    // Daily Cash Remittance (owner 2026-12-13 : "same rule for all
    // job list pages, control on the list page only") : while the
    // cash of an earlier day is not remitted (switch ON) the list
    // shows the message, its command and its working icons are
    // greyed. '' = not blocked.
    //===========================================================

    cashBlock = '';

    private loadCashBlock():
        void
    {
        this.ws.getCashBlock().subscribe(text =>
        {
            this.cashBlock = text;

            // a new list : the table reads the icons again
            this.rowActions = [...this.rowActions];

            this.cdr.detectChanges();
        });
    }

    // true : stopped, the message was shown
    private cashStopped():
        boolean
    {
        if (!this.cashBlock)
        {
            return false;
        }

        this.toast.error('Blocked : Cash Not Remitted', this.cashBlock);

        return true;
    }

    rowActions:
        ListTableRowAction[] =
    [
        // (no stage button on a row, owner 2026-11-18 : a job is
        // assigned on the Job Card Assignment page, closed on its own
        // page)
        // ... but Work Done (owner 2026-12-05) : the foreman takes the
        // bike back from the technician. The icon opens the job card,
        // so the job is seen first; Work Done is pressed there.
        // Start (owner 2026-12-08) : an assigned job that has not
        // started, its technician and its bay free
        { key:'start', icon:'fas fa-play', title:'Start Now : the work of the job starts', tone:'success', visible:row => !!row?.WaitingToStart && !row?.StartBlock, disabled:() => !!this.cashBlock, disabledTitle:'Blocked : the cash of an earlier day is not remitted' },
        { key:'workDone', icon:'fas fa-flag-checkered', title:'Work Done : open the job card to mark its work done', tone:'success', visible:row => !!row?.CanWorkDone, disabled:() => !!this.cashBlock, disabledTitle:'Blocked : the cash of an earlier day is not remitted' },
        { key:'tokens', icon:'fas fa-ticket', title:'Print the tokens', tone:'primary' },
        { key:'print', icon:'fas fa-print', title:'Print the job card', tone:'primary' }
    ];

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

    historyOpened =
        false;

    historyItems:
        any[] = [];

    //===========================================================
    // Form : lists
    //===========================================================

    lookups:
        JobCardLookups | null = null;

    card:
        JobCard | null = null;

    branchItems:
        Option[] = [];

    modelItems:
        Option[] = [];

    // New Job page : the Motor Bikes (one model in one colour)
    motorBikeItems:
        Option[] = [];

    advisorItems:
        Option[] = [];

    fuelItems:
        Option[] = [];

    jobTypeItems:
        Option[] = [];

    serviceItems:
        Option[] = [];

    partItems:
        Option[] = [];

    technicianItems:
        Option[] = [];

    bayItems:
        Option[] = [];

    scheduleItems:
        Option[] = [];

    private schedules:
        JobCardScheduleOption[] = [];

    //===========================================================
    // The membership free service (owner 2026-11-30) : the bike's
    // membership offers the service due on the job date; the job
    // takes it (claim), or it pays the paid scheduled service
    // (Convert). One free service per visit.
    //===========================================================

    membership:
        JobCardMembership | null = null;

    // The Service Campaign the bike falls under on the job date
    // (owner 2026-12-11) : told under the bike. The job bill gives
    // it by itself (Job Card Closing)
    campaign:
        JobCardCampaign | null = null;

    private campaignKey =
        '';

    loadCampaign():
        void
    {
        if (!this.branchId || !this.jobDate || this.jobType === 'Internal')
        {
            this.campaign = null;
            this.campaignKey = '';

            return;
        }

        const key =
            `${this.branchId}|${this.modelId ?? ''}|${this.jobDate}`;

        if (key === this.campaignKey)
        {
            return;
        }

        this.campaignKey = key;

        this.ws.getJobCardCampaign(this.branchId, this.modelId, this.jobDate, null).subscribe(
        {
            next:found =>
            {
                if (key !== this.campaignKey)
                {
                    return;
                }

                this.campaign = found && found.OfferNo ? found : null;

                this.cdr.detectChanges();
            },
            error:() =>
            {
                if (key === this.campaignKey)
                {
                    this.campaign = null;
                    this.campaignKey = '';
                }
            }
        });
    }

    // The line under the bike : the campaign, what it gives, and the
    // choice a card holder has (owner : offer both, the user picks)
    // The notice block of the campaign (owner 2026-12-12) : what it
    // gives, one chip each
    get campaignGives():
        string[]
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

    get campaignNote():
        string
    {
        const c = this.campaign;

        return c?.FreeServiceName && this.membership?.Available && !this.membershipClaim
            ? 'Given on the bill by itself. The membership free service is also open : take it in the Membership Service box, or leave it and the campaign applies.'
            : 'Given on the bill by itself.';
    }

    get campaignHint():
        string
    {
        const c = this.campaign;

        if (!c || this.jobType === 'Internal')
        {
            return '';
        }

        const works = (c.Works ?? []).length;

        const gives =
            [
                c.FreeServiceName ? `${c.FreeServiceName} free (${works} ${works === 1 ? 'work' : 'works'})` : '',
                c.PartsText ? `parts : ${c.PartsText}` : ''
            ]
            .filter(x => !!x)
            .join(' · ');

        const both =
            c.FreeServiceName && this.membership?.Available && !this.membershipClaim
                ? ' The membership free service is also open : take it in the Membership Service box, or leave it and the campaign waives its works.'
                : '';

        return `Campaign ${c.OfferNo} · ${c.Name} · ${c.Period} : ${gives || 'no benefit set'}. Given on the bill by itself.${both}`;
    }

    membershipClaim =
        false;

    membershipConvert =
        false;

    membershipItems:
        Option[] = [];

    private membershipKey =
        '';

    private parts:
        WsPartOption[] | null = null;

    //===========================================================
    // Form : the head
    //===========================================================

    jobCardNo =
        '';

    jobDate =
        '';

    branchId =
        0;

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

    private brandManagementId:
        number | null = null;

    colorName =
        '';

    customerId:
        number | null = null;

    customerName =
        '';

    mobile =
        '';

    kmReading =
        '';

    fuelLevel =
        '';

    jobType =
        '';

    scheduleId:
        number | null = null;

    // Special Service (owner 2026-12-11) : the job is opened for one
    // Customized Service of the brand of the bike (a Master Service
    // ...), with no scheduled and no General Service. The services
    // that are a General Service of a Service Policy are not offered.
    specialId:
        number | null = null;

    get isSpecial():
        boolean
    {
        return this.jobType === 'Special Service';
    }

    get specialItems():
        { label: string; value: number }[]
    {
        const brand = this.brandManagementId;
        const general = this.lookups?.GeneralServiceIds ?? [];

        return (this.lookups?.ServiceItems ?? [])
            .filter(x => x.Kind === 'Customized' && !general.includes(x.Id))
            .filter(x => !brand || !x.BrandManagementId || x.BrandManagementId === brand)
            .map(x => ({ label:`${x.Name}  -  ${wsMoney(x.Rate)}`, value:x.Id }));
    }

    onSpecial(value: any):
        void
    {
        this.specialId = Number(value) || null;
        this.cdr.detectChanges();
    }

    scheduleName =
        '';

    enquiryId:
        number | null = null;

    advisorId:
        number | null = null;

    promisedDate =
        '';

    promisedTime =
        '';

    pickupDrop =
        false;

    basicRequirement =
        '';

    remarks =
        '';

    // What the found bike says (warranty, sale date, last km)
    bikeInfo =
        '';

    // A new card made from an estimate : its public id and its name
    fromEstimate =
        '';

    fromEstimateNo =
        '';

    //===========================================================
    // Form : the customer search (as on the sales invoice)
    //===========================================================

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

    //===========================================================
    // Form : the lines
    //===========================================================

    readonly sectionTabs:
        ControlTab[] =
    [
        { id:'complaints', label:'Complaints' },
        { id:'services', label:'Service / Labour' },
        { id:'parts', label:'Parts Needed' },
        { id:'checklist', label:'Checklist' },
        { id:'assign', label:'Assignment' },
        { id:'work', label:'Technician Time' },
        { id:'status', label:'Status' }
    ];

    // The tabs a card shows : only those of the stages it has
    // reached. A new card : what the opening desk writes; an Open
    // card : also its assignment and status; technician time once
    // it is assigned.
    shownTabs:
        ControlTab[] = this.sectionTabs.slice(0, 4);

    private setTabs():
        void
    {
        this.shownTabs =
            !this.card
                ? this.sectionTabs.slice(0, 4)
                : this.card.Status === 'Open'
                    ? this.sectionTabs.filter(x => x.id !== 'work')
                    : this.sectionTabs;
    }

    section:
        Section = 'complaints';

    private nextKey =
        1;

    complaints:
        { key: number; text: string }[] = [];

    services:
        Line[] = [];

    partLines:
        Line[] = [];

    checklist:
        CheckLine[] = [];

    workEntries:
        JobCardWorkEntry[] = [];

    statusHistory:
        JobCardStatusLine[] = [];

    readonly results =
        ['OK', 'Not OK', 'N/A'];

    servicePick:
        any = null;

    partPick:
        any = null;

    // Job Card Assignment
    engineerItems:
        Option[] = [];

    assignEngineerId:
        number | null = null;

    assignBayId:
        number | null = null;

    // the first : the lead
    assignTechnicianIds:
        number[] = [];

    assignPick:
        any = null;

    assignNote =
        '';

    // Starting work
    workTechnicianId:
        number | null = null;

    workBayId:
        number | null = null;

    workNote =
        '';

    // The note of a status change (needed to cancel)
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

    get statusColor(): string
    {
        return wsStatusColor(this.card?.Status ?? 'Open');
    }

    // "Invoiced" is shown as "Closed" (owner 2026-12-06)
    readonly statusShown = wsJobStatus;

    // Header ribbon (2026-11-17 : the layout of the Service Estimate)
    get branchName(): string
    {
        return this.branchItems.find(x => Number(x.value) === Number(this.branchId))?.label ?? '';
    }

    // The count at the right of the tabs
    get sectionCount(): string
    {
        const count =
            (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

        switch (this.section)
        {
            case 'complaints':
                return count(this.complaints.length, 'complaint', 'complaints');
            case 'services':
                return count(this.services.length, 'line', 'lines');
            case 'parts':
                return count(this.partLines.length, 'line', 'lines');
            case 'checklist':
                return count(this.checklist.length, 'item', 'items');
            case 'assign':
                return count(this.assignTechnicianIds.length, 'technician', 'technicians');
            case 'work':
                return count(this.workEntries.length, 'entry', 'entries');
            default:
                return count(this.statusHistory.length, 'change', 'changes');
        }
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

        this.simple =
            this.route.snapshot.data?.['simple'] === true;

        if (this.simple && this.router.url.toLowerCase().includes('/list') === false)
        {
            this.loadObservationList();
        }

        this.desk =
            url.includes('/job-card-opening/') ? 'opening' : url.includes('/job-card-assignment/') ? 'assignment' : '';

        // a desk lists what waits for it
        if (this.desk === 'opening')
        {
            this.tabs =
            [
                { id:'Open', label:'Open' },
                { id:'today', label:'Opened Today' },
                { id:'all', label:'All' }
            ];

            this.selectedTab = 'Open';

        }

        if (this.desk === 'assignment')
        {
            this.tabs =
            [
                { id:'Open', label:'To Assign' },
                { id:'Assigned', label:'Assigned' }
            ];

            this.selectedTab = 'Open';
            this.section = 'assign';
        }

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
        this.cdr.detectChanges();
    }

    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loadCashBlock();

        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.ws
            .getJobCards()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:cards =>
                {
                    this.all =
                        (cards ?? []).map(x => ({
                            ...x,
                            ModelText:wsModelText(x.BrandName, x.ModelName),
                            DateText:wsDay(x.JobDate),
                            TokenText:jobToken(x.WelcomeTokenNo, x.JobDate),
                            // a later job of a busy technician : it waits
                            // (owner 2026-12-08) a job that has not started waits
                            StatusText:x.WaitingBehind || x.WaitingToStart ? `${x.Status} - Waiting` : x.Status === 'Open' ? 'Pending' : wsJobStatus(x.Status),
                            BikeText:x.RegistrationNo || x.ChassisNo || x.EngineNo,
                            TechnicianText:x.TechnicianName ?? '',
                            // assigned with no bay : the job is done outside the bays
                            BayText:x.BayName || (x.TechnicianName ? 'Outside Bay' : ''),
                            StatusColor:x.WaitingBehind || x.WaitingToStart ? '#d97706' : wsStatusColor(x.Status),
                            WorkingNow:x.WorkingNow || (x.WaitingBehind ? `After ${x.WaitingBehind.slice(-5)}` : x.WaitingToStart ? (x.StartBlock ? 'Waits for the bay' : 'Not started') : '')
                        }));

                    this.loading = false;
                    this.apply();

                    // Work Done was pressed : the bays and the jobs
                    // that can start now (owner 2026-12-08)
                    const center = this.startSignal.take();

                    if (center !== undefined)
                    {
                        setTimeout(() => this.startQueue?.show(center, true));
                    }
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'Job cards could not be loaded.');
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const today =
            hrToText(new Date());

        const range: DateRange =
            { from:this.dateFrom, to:this.dateTo };

        // in the date range, or searched, or still open
        const shown =
            (x: any): boolean =>
                !!find
                || this.selectedTab === 'today'
                || !['Delivered', 'Cancelled'].includes(x.Status)
                || inDateRange(String(x.JobDate ?? ''), range);

        const matched =
            this.all.filter(shown).filter(x =>
                (this.selectedTab === 'all'
                    || (this.selectedTab === 'today'
                        ? String(x.JobDate ?? '').substring(0, 10) === today
                        : x.Status === this.selectedTab))
                && (!find
                    || [x.JobCardNo, x.CustomerName, x.Mobile, x.ModelName, x.ChassisNo, x.EngineNo, x.RegistrationNo, x.JobType, x.Status]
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
        if (this.cashStopped())
        {
            return;
        }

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
        if (this.cashStopped())
        {
            return;
        }

        // An assigned job : its assignment is what is changed (the
        // Job Cards list; the assignment desk has it on edit/:id)
        if (this.desk === '' && row?.Status === 'Assigned')
        {
            void this.router.navigate(['../assign', row.PublicId], { relativeTo:this.route });
            return;
        }

        void this.router.navigate(['../edit', row.PublicId], { relativeTo:this.route });
    }

    goToList():
        void
    {
        // opened from the Workshop Dashboard (owner 2026-11-19) : Back
        // returns to it, on the tab it was opened from
        if (this.mode !== 'add' && this.route.snapshot.queryParamMap.get('from') === 'dashboard')
        {
            const tab = this.route.snapshot.queryParamMap.get('tab');

            void this.router.navigate(['../../../workshop-dashboard'], { relativeTo:this.route, queryParams:tab ? { tab } : {} });
            return;
        }

        // opened from Job Card Closing, tab Closed (owner 2026-12-11) :
        // Back returns to it
        if (this.mode !== 'add' && this.route.snapshot.queryParamMap.get('from') === 'closing')
        {
            void this.router.navigate(['/service-operations/workshop-management/job-closing/list'], { queryParams:{ tab:'closed' } });
            return;
        }

        void this.router.navigate([this.mode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
    }

    // The toolbar of the list : Job Assignment opens the page of
    // the jobs waiting to be assigned; Job Closing its own page
    // (built after the work stage)
    // Waiting to Start (owner 2026-12-08) : the toolbar button
    // opens the pop-up of the bays and the waiting jobs
    get waitingStartCount():
        number
    {
        return (this.all ?? []).filter((x: any) => x.WaitingToStart).length;
    }

    openStartQueue():
        void
    {
        this.startQueue?.show(null);
    }

    goToStage(stage: 'assignment' | 'closing'):
        void
    {
        if (this.cashStopped())
        {
            return;
        }

        if (stage === 'assignment')
        {
            // the form at once : the job is picked on it
            void this.router.navigate(['../assign'], { relativeTo:this.route });
            return;
        }

        // its own page : the jobs in work, priced and billed
        void this.router.navigate(['../../job-closing'], { relativeTo:this.route });
    }

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        if (event.key === 'print')
        {
            this.print(event.row?.PublicId);
        }

        if (event.key === 'tokens')
        {
            this.print(event.row?.PublicId, true);
        }

        // Start Now (asked first); the list is read again after it
        if (event.key === 'start' && event.row?.PublicId)
        {
            this.startQueue?.start(event.row);
        }

        // the job card opens; Work Done is on its command center
        if (event.key === 'workDone')
        {
            this.view(event.row);
        }
    }

    // Work Done on the command center : a saved job whose work has
    // started, for a user with the Job Card Work Done permission
    get canWorkDone():
        boolean
    {
        return this.mode !== 'add' && this.mode !== 'list' && !!this.card?.CanWorkDone && this.lookups?.Access?.CanWorkDone === true;
    }

    // Reopen Work (owner 2026-12-06) : a job marked Work Done goes
    // back to work before it is closed - the reason is asked
    get canReopenWork():
        boolean
    {
        return this.mode !== 'add' && this.mode !== 'list' && !!this.card?.CanReopenWork && this.lookups?.Access?.CanReopenWork === true;
    }

    reopenOpen =
        false;

    reopenReason =
        '';

    reopenBusy =
        false;

    openReopen():
        void
    {
        this.reopenReason = '';
        this.reopenBusy = false;
        this.reopenOpen = true;
    }

    closeReopen():
        void
    {
        if (!this.reopenBusy)
        {
            this.reopenOpen = false;
        }
    }

    onReopenReason(value: any):
        void
    {
        this.reopenReason = String(value ?? '');
    }

    saveReopen():
        void
    {
        const card = this.card;

        const reason = this.reopenReason.trim();

        if (!card?.PublicId)
        {
            return;
        }

        if (!reason)
        {
            this.toast.error('Reopen Work', 'Say why the work is reopened.');

            return;
        }

        this.reopenBusy = true;

        // the progress dialog, like every save (owner 2026-12-06)
        this.reopenOpen = false;
        this.cdr.detectChanges();

        this.progress.show('Reopen Work', `Reopening the work of ${card.JobCardNo}...`);

        this.ws.reopenWork(card.PublicId, reason).subscribe(
        {
            next:saved =>
                this.progress.finish(() =>
                {
                    this.reopenBusy = false;

                    this.toast.success('Reopen Work', `${saved.JobCardNo} is back in work : change its parts and services in Job Card Requirements.`);

                    // back to the list : the job is in work again
                    this.goToList();
                }),
            error:error =>
            {
                this.progress.fail();

                // the pop-up comes back with the reason typed
                this.reopenBusy = false;
                this.reopenOpen = true;
                this.failed(error, 'The work of the job could not be reopened.');
                this.cdr.detectChanges();
            }
        });
    }

    // Work Done : asked first. The time of the work is closed, the
    // technician and the bay are free, the next waiting job of the
    // technician starts. Job Closing comes later.
    workDone():
        void
    {
        const row = this.card;

        if (!row?.PublicId || this.isSaving)
        {
            return;
        }

        // the date and the time are asked (owner 2026-12-11)
        const today = (this.lookups?.Today ?? '').substring(0, 10) || hrToText(new Date());

        const base = (row.RequirementDate || row.AssignDate || row.JobDate || '').substring(0, 10);

        const now = new Date();

        this.doneDate = base && base < today ? base : today;
        this.doneTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        this.doneOpen = true;
        this.cdr.detectChanges();
    }

    doneOpen =
        false;

    // yyyy-MM-dd, HH:mm
    doneDate =
        '';

    doneTime =
        '';

    onDoneDate(date: any):
        void
    {
        this.doneDate = date ? hrToText(date) : '';
        this.cdr.detectChanges();
    }

    onDoneTime(value: string):
        void
    {
        this.doneTime = (value ?? '').substring(0, 5);
    }

    closeDone():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.doneOpen = false;
        this.cdr.detectChanges();
    }

    saveDone():
        void
    {
        const row = this.card;

        if (!row?.PublicId || this.isSaving)
        {
            return;
        }

        const when = this.doneDate && /^\d{2}:\d{2}$/.test(this.doneTime) ? new Date(`${this.doneDate}T${this.doneTime}:00`) : null;

        if (!when || isNaN(when.getTime()))
        {
            this.toast.error('Work Done', 'Give the date and the time the work was done.');
            return;
        }

        if (when.getTime() > Date.now() + 5 * 60000)
        {
            this.toast.error('Work Done', 'The date and time of Work Done cannot be in the future.');
            return;
        }

        this.doneOpen = false;

        this.runWorkDone(row, when.toISOString());
    }

    private runWorkDone(row: JobCard, doneAt: string):
        void
    {
        // the progress dialog, like every save (owner 2026-12-06)
        this.progress.show('Work Done', `Marking the work of ${row.JobCardNo} done...`);

        this.ws.workDone(row.PublicId, doneAt).subscribe(
        {
            next:card =>
                this.progress.finish(() =>
                {
                    this.toast.success('Work Done', `${card.JobCardNo} : the work is done.`);

                    // the technician and the bay are free : the
                    // list shows the jobs that can start now
                    this.startSignal.ask(card.BranchId ? Number(card.BranchId) : null);

                    // back to the list (owner 2026-12-06) : the job
                    // waits there for Job Card Closing
                    this.goToList();
                }),
            error:error =>
            {
                this.progress.fail();
                this.failed(error, 'The job could not be marked Work Done.');
            }
        });
    }

    // The times of the job on the panel : entry, start, work done
    // and the time taken
    get entryTimeText():
        string
    {
        return this.card?.CheckInAt ? wsDateTime(this.card.CheckInAt) : '';
    }

    get startTimeText():
        string
    {
        const card = this.card;

        return !card ? ''
            : card.WorkStartedAt ? wsDateTime(card.WorkStartedAt)
            : card.AssignedAt && ['Assigned', 'Allocated'].includes(card.Status) ? 'Waiting'
            : '';
    }

    get doneTimeText():
        string
    {
        const done = this.card?.WorkDoneOn || this.card?.WorkDoneAt;

        return done ? wsDateTime(done) : '';
    }

    get timeTakenText():
        string
    {
        const card = this.card;

        return !card || card.WorkMinutes == null ? ''
            : wsMinutes(card.WorkMinutes) + (card.WorkDoneAt ? '' : ' so far');
    }

    print(publicId?: string, tokens = false):
        void
    {
        const id = publicId || this.card?.PublicId || '';

        if (!id)
        {
            return;
        }

        const problem = tokens ? openJobCardTokensPrint(this.router, id) : openJobCardPrint(this.router, id);

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    delete(row: any):
        void
    {
        this.confirmDialog.open(
            'Delete Job Card',
            `Delete ${row.JobCardNo}? Only an Open or a Cancelled job card with no technician time can be deleted.`,
            () =>
            {
                // the progress dialog, like every save (owner 2026-12-06)
                this.progress.show('Deleting', `Deleting ${row.JobCardNo}...`);

                this.ws.deleteJobCard(row.PublicId).subscribe(
                {
                    next:() =>
                        this.progress.finish(() =>
                        {
                            this.toast.success('Deleted', `${row.JobCardNo} was deleted.`);
                            this.loadList();
                        }),
                    error:error =>
                    {
                        this.progress.fail();
                        this.failed(error, 'The job card could not be deleted.');
                    }
                });
            },
            'Delete',
            'Keep',
            'danger');
    }

    // Asks first, then brings back the job card deleted last
    restore():
        void
    {
        this.confirmDialog.open(
            'Restore Job Card',
            'Bring back the job card that was deleted last?',
            () =>
                this.ws.restoreJobCard().subscribe(
                {
                    next:result =>
                    {
                        this.toast.success('Restored', result?.Message ?? 'The job card was restored.');
                        this.loadList();
                    },
                    error:error => this.failed(error, 'The job card could not be restored.')
                }),
            'Restore',
            'Cancel',
            'primary');
    }

    openHistory():
        void
    {
        this.ws
            .getHistory('workshop-management/job-cards')
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems = items;
                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Form : load
    //===========================================================

    private loadForm():
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        const card$: Observable<JobCard | null> =
            this.mode === 'add' ? of(null) : this.ws.getJobCard(this.entityId);

        forkJoin({ lookups:this.ws.getJobCardLookups(this.mode === 'add'), card:card$ })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:({ lookups, card }) =>
                {
                    this.lookups = lookups;

                    this.branchItems = (lookups.Branches ?? []).map(x => ({ label:x.Name, value:x.Id }));
                    this.buildMotorBikeItems();
                    this.brandItems = (lookups.Brands ?? []).map(x => ({ label:x.Name, value:x.Id }));
                    this.colorItems = (lookups.Colors ?? []).map(x => ({ label:x.Name, value:x.Id }));
                    this.modelItems = (lookups.Models ?? []).map(x => ({ label:[x.BrandName, x.Name].filter(v => !!v).join('  '), value:x.Id }));
                    this.advisorItems = (lookups.Employees ?? []).map(x => ({ label:`${x.Code}  ${x.Name}`, value:x.Id }));
                    this.engineerItems = (lookups.Engineers ?? lookups.Employees ?? []).map(x => ({ label:`${x.Code}  ${x.Name}`, value:x.Id }));
                    this.fuelItems = (lookups.FuelLevels ?? []).map(x => ({ label:x, value:x }));
                    this.jobTypeItems = (lookups.JobTypes ?? []).map(x => ({ label:x, value:x }));

                    if (card)
                    {
                        // a card that can no longer be changed is only shown
                        if (this.mode === 'edit' && !card.CanEdit && (card.NextStatuses ?? []).length === 0)
                        {
                            void this.router.navigate(['../../view', card.PublicId], { relativeTo:this.route });
                            return;
                        }

                        this.fill(card);
                    }
                    else
                    {
                        this.jobCardNo = lookups.NextJobCardNo ?? '';
                        this.jobDate = (lookups.Today ?? '').substring(0, 10) || hrToText(new Date());
                        this.branchId = (lookups.Branches ?? []).length === 1 ? lookups.Branches[0].Id : 0;
                        this.jobType = (lookups.JobTypes ?? [])[0] ?? '';
                        this.previewNo();
                        this.checklist = (lookups.Checklist ?? []).map(x => ({ ...x, Result:x.Result ?? '', Note:x.Note ?? '' }));

                        // opened from an estimate (Create Job Card) : its
                        // customer, bike, labour and parts come here
                        const estimate = this.route.snapshot.queryParamMap.get('estimate') ?? '';

                        if (estimate)
                        {
                            this.startFromEstimate(estimate);
                        }
                        else if (this.simple)
                        {
                            this.pickReturnedCustomer();
                        }
                    }

                    this.buildServiceItems();
                    this.buildWorkItems();

                    this.loading = false;
                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'The job card could not be loaded.');
                }
            });
    }

    // A new card : what the estimate has comes onto the form. The
    // card is not saved yet
    private startFromEstimate(estimatePublicId: string):
        void
    {
        this.ws.getJobCardFromEstimate(estimatePublicId).subscribe(
        {
            next:draft =>
            {
                this.fromEstimate = estimatePublicId;
                this.fromEstimateNo = draft.EstimateNo ?? '';

                this.branchId = Number(draft.BranchId) || this.branchId;
                this.serviceVehicleId = draft.ServiceVehicleId ?? null;
                this.chassisNo = draft.ChassisNo ?? '';
                this.engineNo = draft.EngineNo ?? '';
                this.registrationNo = draft.RegistrationNo ?? '';
                this.modelId = draft.ModelId ?? null;
                this.modelName = draft.ModelName ?? '';
                this.brandName = draft.BrandName ?? '';
                this.brandManagementId = draft.BrandManagementId ?? null;
                this.colorName = draft.ColorName ?? '';
                this.customerId = draft.CustomerId ?? null;
                this.customerName = draft.CustomerName ?? '';
                this.mobile = draft.Mobile ?? '';
                this.kmReading = draft.KmReading === null || draft.KmReading === undefined ? '' : String(draft.KmReading);
                this.basicRequirement = draft.BasicRequirement ?? '';

                // the boxes of Job Card Opening the estimate carries
                // (owner 2026-12-17 : the job is a copy of the estimate)
                if (draft.FuelLevel)
                {
                    this.fuelLevel = draft.FuelLevel;
                }

                if (draft.JobType)
                {
                    this.setJobType(draft.JobType);
                }

                if (!this.serviceVehicleId)
                {
                    this.purchaseDate = (draft.PurchaseDate ?? '').substring(0, 10);
                    this.lastServiceDate = (draft.LastServiceDate ?? '').substring(0, 10);
                    this.lastServiceTakenNo = this.lastServiceDate ? (draft.LastServiceTakenNo ?? null) : null;
                }

                this.services =
                    (draft.Services ?? []).map(x => ({
                        key:this.nextKey++,
                        ItemKind:x.ItemKind,
                        ItemId:x.ItemId ?? null,
                        ItemCode:x.ItemCode ?? '',
                        ItemName:x.ItemName ?? '',
                        Quantity:String(x.Quantity ?? 1),
                        Rate:String(x.Rate ?? 0),
                        IsFree:!!x.IsFree,
                        Note:x.Note ?? ''
                    }));

                this.partLines =
                    (draft.Parts ?? []).map(x => ({
                        key:this.nextKey++,
                        ItemKind:x.ItemKind,
                        ItemId:x.ItemId ?? null,
                        ItemCode:x.ItemCode ?? '',
                        ItemName:x.ItemName ?? '',
                        Quantity:String(x.Quantity ?? 1),
                        Rate:String(x.Rate ?? 0),
                        IsFree:false,
                        Note:x.Note ?? ''
                    }));

                this.buildServiceItems();
                this.buildWorkItems();

                // an outside bike : the schedule its dates give
                this.loadOutsideSchedule();
                this.cdr.detectChanges();
            },
            error:error => this.failed(error, 'The estimate could not be read.')
        });
    }

    // The whole card on the form
    private fill(card: JobCard):
        void
    {
        this.card = card;

        this.purchaseDate = (card.PurchaseDate ?? '').substring(0, 10);
        this.lastServiceDate = (card.LastServiceDate ?? '').substring(0, 10);
        this.lastServiceTakenNo = card.LastServiceTakenNo ?? null;

        this.openObs =
            (card.Observations ?? []).map(x => ({
                key:this.nextKey++,
                WorkshopObservationId:x.WorkshopObservationId ?? null,
                Observation:x.Observation ?? '',
                Note:x.Note ?? ''
            }));

        this.setTabs();

        this.fillAssignment(card);

        this.out = null;
        this.outOpen = false;
        this.outCancel = '';

        this.outPartRows = [];
        this.outWorkRows = [];

        // (the step Outsourcing of an assigned job needs them too)
        if (this.section === 'parts' || this.section === 'services'
            || (this.simple && !['Open', 'Cancelled'].includes(card.Status)))
        {
            this.loadOutsourced();
        }

        this.jobCardNo = card.JobCardNo ?? '';
        this.jobDate = (card.JobDate ?? '').substring(0, 10);
        this.branchId = Number(card.BranchId) || 0;
        this.serviceVehicleId = card.ServiceVehicleId ?? null;
        this.chassisNo = card.ChassisNo ?? '';
        this.engineNo = card.EngineNo ?? '';
        this.registrationNo = card.RegistrationNo ?? '';
        this.modelId = card.ModelId ?? null;
        this.modelName = card.ModelName ?? '';
        this.brandName = card.BrandName ?? '';
        this.brandManagementId = card.BrandManagementId ?? null;
        this.colorName = card.ColorName ?? '';
        this.customerId = card.CustomerId ?? null;
        this.customerName = card.CustomerName ?? '';
        this.mobile = card.Mobile ?? '';
        this.kmReading = card.KmReading === null || card.KmReading === undefined ? '' : String(card.KmReading);
        this.fuelLevel = card.FuelLevel ?? '';
        this.jobType = card.JobType ?? '';
        this.scheduleId = card.ServiceVehicleScheduleId ?? null;
        this.specialId = card.SpecialCustomizedServiceId ?? null;
        this.scheduleName = card.ScheduleName ?? '';
        this.loadCardSchedules(card);
        this.membershipClaim = !!card.MembershipClaim;
        this.membershipConvert = !!card.MembershipConvert;
        this.membershipKey = '';
        this.loadMembership(true);
        this.enquiryId = card.ServiceEnquiryId ?? null;
        this.advisorId = card.AdvisorEmployeeId ?? null;
        this.pickupDrop = !!card.PickupDrop;
        this.basicRequirement = card.BasicRequirement ?? '';
        this.remarks = card.Remarks ?? '';

        const promised =
            card.PromisedAt ? new Date(card.PromisedAt) : null;

        if (promised && !Number.isNaN(promised.getTime()))
        {
            const pad = (n: number): string => String(n).padStart(2, '0');

            this.promisedDate = `${promised.getFullYear()}-${pad(promised.getMonth() + 1)}-${pad(promised.getDate())}`;
            this.promisedTime = `${pad(promised.getHours())}:${pad(promised.getMinutes())}`;
        }
        else
        {
            this.promisedDate = '';
            this.promisedTime = '';
        }

        this.complaints = (card.Complaints ?? []).map(x => ({ key:this.nextKey++, text:x.Complaint ?? '' }));

        this.services =
            (card.Services ?? []).map(x => ({
                key:this.nextKey++,
                ItemKind:x.ItemKind,
                ItemId:x.ItemId ?? null,
                ItemCode:x.ItemCode ?? '',
                ItemName:x.ItemName ?? '',
                Quantity:String(x.Quantity ?? 1),
                Rate:String(x.Rate ?? 0),
                IsFree:!!x.IsFree,
                Note:x.Note ?? ''
            }));

        this.partLines =
            (card.Parts ?? []).map(x => ({
                key:this.nextKey++,
                ItemKind:x.ItemKind,
                ItemId:x.ItemId ?? null,
                ItemCode:x.ItemCode ?? '',
                ItemName:x.ItemName ?? '',
                Quantity:String(x.Quantity ?? 1),
                Rate:String(x.Rate ?? 0),
                IsFree:false,
                Note:x.Note ?? ''
            }));

        this.checklist = (card.Checklist ?? []).map(x => ({ ...x, Result:x.Result ?? '', Note:x.Note ?? '' }));

        this.applyState(card);
    }

    // What a status change or a time stamp changes (the fields being
    // typed stay as they are)
    private applyState(card: JobCard):
        void
    {
        if (this.card)
        {
            this.card =
            {
                ...this.card,
                Status:card.Status,
                StatusDate:card.StatusDate,
                CancelReason:card.CancelReason,
                CanEdit:card.CanEdit,
                NextStatuses:card.NextStatuses ?? [],
                EstimateNo:card.EstimateNo ?? '',
                EstimateStatus:card.EstimateStatus ?? '',
                EstimatePublicId:card.EstimatePublicId ?? null,
                LinesLocked:!!card.LinesLocked,
                WorkingNow:card.WorkingNow,
                StageNo:card.StageNo,
                ServiceEngineerEmployeeId:card.ServiceEngineerEmployeeId,
                ServiceEngineerName:card.ServiceEngineerName,
                WorkshopBayId:card.WorkshopBayId,
                BayName:card.BayName,
                AssignedAt:card.AssignedAt,
                Technicians:card.Technicians ?? [],
                TechnicianNames:card.TechnicianNames,
                CanAssign:card.CanAssign,
                CanWorkOn:card.CanWorkOn
            };
        }

        this.fillAssignment(card);

        this.workEntries = card.WorkEntries ?? [];
        this.statusHistory = card.StatusHistory ?? [];
    }

    // The assignment of the card on the form
    private fillAssignment(card: JobCard):
        void
    {
        this.assignEngineerId = card.ServiceEngineerEmployeeId ?? null;
        this.assignBayId = card.WorkshopBayId ?? null;
        this.assignTechnicianIds = (card.Technicians ?? []).map(x => x.WorkshopTechnicianId);
        this.assignPick = null;
        this.assignNote = '';
    }

    // The services the bike can get : of its brand, and the dealer's
    // own (any brand)
    private buildServiceItems():
        void
    {
        const brand = this.brandManagementId;

        this.serviceItems =
            (this.lookups?.ServiceItems ?? [])
                .filter(x => !brand || !x.BrandManagementId || x.BrandManagementId === brand)
                .map(x => ({
                    label:`${x.Code}  ${x.Name}  (${x.IsFree ? 'Free' : wsMoney(x.Rate)})`,
                    value:`${x.Kind}:${x.Id}`
                }));
    }

    // Technicians and bays of the service center of the card
    private buildWorkItems():
        void
    {
        const here =
            (x: { BranchId: number }): boolean => !this.branchId || !x.BranchId || x.BranchId === this.branchId;

        this.technicianItems =
            (this.lookups?.Technicians ?? []).filter(here).map(x => ({ label:`${x.Code}  ${x.Name}`, value:x.Id }));

        this.bayItems =
            (this.lookups?.Bays ?? []).filter(here).map(x => ({ label:`${x.Code}  ${x.Name}`, value:x.Id }));
    }

    //===========================================================
    // Form : the head
    //===========================================================

    onText(field: 'chassisNo' | 'engineNo' | 'registrationNo' | 'colorName' | 'customerName' | 'mobile' | 'kmReading' | 'promisedTime' | 'basicRequirement' | 'remarks' | 'workNote' | 'statusNote' | 'modelName', value: any):
        void
    {
        this[field] = String(value ?? '');
    }

    onDate(date: Date | null):
        void
    {
        this.jobDate = date ? hrToText(date) : '';
        this.previewNo();

        // the schedule and the warranty are told on the new date
        // (owner 2026-12-08)
        this.onJobDateSchedules();

        this.loadMembership();
        this.loadOutsideSchedule();
        this.cdr.detectChanges();
    }

    // The Job Card date changed : the Scheduled Service list and the
    // warranty line are told on it. A free service that is not open
    // on the new date is taken off; with none picked, the one that
    // is due on the new date comes by itself.
    private onJobDateSchedules():
        void
    {
        this.putBikeInfo();

        if (this.scheduleRows.length === 0)
        {
            return;
        }

        this.putSchedules(this.scheduleRows);

        const picked =
            this.schedules.find(x => x.ServiceVehicleScheduleId === this.scheduleId);

        if (picked && picked.ServiceType === 'Free' && ['Upcoming', 'Missed'].includes(picked.StatusText))
        {
            this.onSchedule(null);
        }

        if (!this.scheduleId && this.logicalFree !== 'membership')
        {
            const due =
                this.schedules.find(x => x.StatusText === 'Due' && !!x.ScheduledServiceId);

            if (due)
            {
                this.onSchedule(due.ServiceVehicleScheduleId);
            }
        }
    }

    onPromisedDate(date: Date | null):
        void
    {
        this.promisedDate = date ? hrToText(date) : '';
        this.cdr.detectChanges();
    }

    onBranch(value: any):
        void
    {
        this.branchId = Number(value) || 0;
        this.loadCampaign();
        this.previewNo();
        this.buildWorkItems();

        // the parts follow the business lines of the service center
        this.parts = null;
        this.partItems = [];

        if (this.section === 'parts')
        {
            this.onSection('parts');
        }

        this.cdr.detectChanges();
    }

    // The list : our Motor Bikes (P + id) and the bikes we do not
    // sell, added here (S + id)
    private buildMotorBikeItems():
        void
    {
        this.motorBikeItems =
            (this.lookups?.MotorBikes ?? []).map(x => ({ label:x.Name, value:bikeKey(x) }));

        // on top : the way to Add (the list is looked through first)
        if (this.mode === 'add')
        {
            this.motorBikeItems.unshift({ label:'Bike not found', value:BIKE_NOT_FOUND });
        }
    }

    // "Bike not found" was picked in the list : Add of the Bike
    // section opens
    bikeNotFound =
        false;

    // New Job page : the Motor Bike the model and the colour of the
    // card stand for (nothing more is kept on the card)
    get pickedMotorBike(): JobCardMotorBike | null
    {
        const same = (a?: string | null, b?: string | null) =>
            (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

        if (!this.colorName.trim())
        {
            return null;
        }

        return (this.lookups?.MotorBikes ?? []).find(x =>
            same(x.ColorName, this.colorName)
            && (x.ServiceOnly
                ? !this.modelId && same(x.ModelName, this.modelName) && same(x.BrandName, this.brandName)
                : !!this.modelId && x.ModelId === this.modelId)) ?? null;
    }

    get motorBikeId(): string | null
    {
        if (this.bikeNotFound)
        {
            return BIKE_NOT_FOUND;
        }

        const bike = this.pickedMotorBike;

        return bike ? bikeKey(bike) : null;
    }

    // New Job page : a Motor Bike is picked - its model and its
    // colour go on the card (the colour is never typed there)
    onMotorBike(value: any):
        void
    {
        const bike =
            (this.lookups?.MotorBikes ?? []).find(x => bikeKey(x) === value);

        this.bikeNotFound = value === BIKE_NOT_FOUND;

        if (this.bikeNotFound && !this.canAddBike)
        {
            this.bikeNotFound = false;
            this.toast.error('Bike', 'A bike can be added only for a picked customer who has no saved bike.');
        }

        this.colorName = bike?.ColorName ?? '';
        this.onModel(bike && !bike.ServiceOnly ? bike.ModelId : null);

        // a bike we do not sell : no model of ours, its own names
        if (bike?.ServiceOnly)
        {
            this.modelName = bike.ModelName ?? '';
            this.brandName = bike.BrandName ?? '';
            this.brandManagementId = bike.BrandManagementId ?? null;
            this.buildServiceItems();
            this.cdr.detectChanges();
        }
    }

    // ---- Add of the Bike section : a bike we do not sell ----------

    brandItems:
        Option[] = [];

    colorItems:
        Option[] = [];

    bikeAddOpen =
        false;

    bikeAddBusy =
        false;

    bikeAddBrand:
        number | null = null;

    bikeAddModel =
        '';

    bikeAddColor:
        number | null = null;

    // Add of the Bike section opens only for a picked customer who
    // has no saved bike (owner 2026-11-18)
    get canAddBike(): boolean
    {
        return this.mode === 'add' && this.customerPicked && this.customerBikes.length === 0 && this.access.CanOpen;
    }

    // ... and only after "Bike not found" was picked in the list
    get canOpenBikeAdd(): boolean
    {
        return this.canAddBike && this.bikeNotFound;
    }

    // Add Bike : the bikes of the list that look like what is being
    // typed (letters and digits only) - one of them is picked
    // instead of adding it again
    get bikeAddLike(): JobCardMotorBike[]
    {
        const plain = (text?: string | null) => (text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const typed = plain(this.bikeAddModel);

        if (typed.length < 2)
        {
            return [];
        }

        return (this.lookups?.MotorBikes ?? []).filter(x => plain(x.Name).includes(typed)).slice(0, 6);
    }

    pickBikeAddLike(bike: JobCardMotorBike):
        void
    {
        this.bikeAddOpen = false;
        this.onMotorBike(bikeKey(bike));
    }

    openBikeAdd():
        void
    {
        if (!this.canOpenBikeAdd)
        {
            return;
        }

        this.bikeAddBrand = null;
        this.bikeAddModel = '';
        this.bikeAddColor = null;
        this.bikeAddOpen = true;
        this.cdr.detectChanges();
    }

    closeBikeAdd():
        void
    {
        if (!this.bikeAddBusy)
        {
            this.bikeAddOpen = false;
            this.cdr.detectChanges();
        }
    }

    onBikeAdd(field: 'brand' | 'model' | 'color', value: any):
        void
    {
        if (field === 'model')
        {
            this.bikeAddModel = String(value ?? '');
        }
        else if (field === 'brand')
        {
            this.bikeAddBrand = Number(value) || null;
        }
        else
        {
            this.bikeAddColor = Number(value) || null;
        }

        this.cdr.detectChanges();
    }

    saveBikeAdd():
        void
    {
        const model = this.bikeAddModel.trim();

        if (!this.bikeAddBrand || !model || !this.bikeAddColor)
        {
            this.toast.error('Add Bike', 'Pick the brand, type the model and pick the colour.');
            return;
        }

        this.bikeAddBusy = true;

        this.ws.addServiceBike({ BrandManagementId:this.bikeAddBrand, ModelName:model, ColorManagementId:this.bikeAddColor })
            .subscribe(
            {
                next:bike =>
                {
                    this.bikeAddBusy = false;
                    this.bikeAddOpen = false;

                    if (this.lookups)
                    {
                        const list = this.lookups.MotorBikes ?? [];

                        if (!list.some(x => bikeKey(x) === bikeKey(bike)))
                        {
                            list.push(bike);
                        }

                        this.lookups.MotorBikes = list;
                        this.buildMotorBikeItems();
                    }

                    this.onMotorBike(bikeKey(bike));
                    this.toast.success('Add Bike', `${bike.Name} is in the list and picked.`);
                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.bikeAddBusy = false;
                    this.toast.error('Add Bike', error?.error?.message ?? 'The bike could not be added. (Was ServiceOperations_JobCard_ServiceBikes.sql run and the API restarted ?)');
                    this.cdr.detectChanges();
                }
            });
    }

    onModel(value: any):
        void
    {
        this.modelId = Number(value) || null;

        this.loadCampaign();

        const model =
            (this.lookups?.Models ?? []).find(x => x.Id === this.modelId);

        this.modelName = model?.Name ?? '';
        this.brandName = model?.BrandName ?? '';
        this.brandManagementId = model?.BrandManagementId ?? null;

        // the services of another brand's policy
        this.lastServiceTakenNo = null;

        this.loadOutsideSchedule();
        this.buildServiceItems();
        this.cdr.detectChanges();
    }

    onPick(field: 'fuelLevel' | 'jobType', value: any):
        void
    {
        const before = this[field];

        this[field] = String(value ?? '');

        // Schedule Free / Paid Service and Membership Service are set
        // by their own boxes (owner 2026-12-05) : not picked by hand
        // without the service
        if (field === 'jobType')
        {
            const picked = this.pickedSchedule?.ServiceType ?? '';

            const refuse =
                this.jobType === 'Schedule Free Service' && picked !== 'Free' ? 'Pick the free service of the bike in the Scheduled Service box : the Service Type is set from it.'
                : this.jobType === 'Schedule Paid Service' && picked !== 'Paid' ? 'Pick the paid service of the bike in the Scheduled Service box : the Service Type is set from it.'
                : this.jobType === 'Membership Service' && !this.membershipClaim ? 'Use the membership free service in the Membership Service box : the Service Type is set from it.'
                : (this.jobType === 'Special Service' || this.jobType === 'Quick Service') && this.membershipClaim ? 'The membership free service is picked on this job : clear the Membership Service box first.'
                : '';

            if (refuse)
            {
                this.toast.error('Service Type', refuse);

                // the box shows the pick already : it is told the
                // value first, then put back
                this.cdr.detectChanges();

                this.jobType = before;
            }
            else if (this.jobType === 'Special Service')
            {
                // a Special Service takes no scheduled service : the
                // one picked goes, with its line
                if (this.scheduleId)
                {
                    this.onSchedule(null);
                }

                this.services = this.services.filter(x => x.ItemKind !== 'Scheduled');
                this.jobType = 'Special Service';
            }

            else if (this.jobType === 'Quick Service')
            {
                // Quick Service (owner 2026-12-12) : a small job, no
                // scheduled service and no General Service charge;
                // its works are picked from the Labor Chart
                if (this.scheduleId)
                {
                    this.onSchedule(null);
                }

                this.services = this.services.filter(x => x.ItemKind !== 'Scheduled');

                this.jobType = 'Quick Service';

                if (before !== 'Quick Service')
                {
                    this.toast.info('Quick Service', 'No General Service charge : add its works (one or more, Labor Chart) on Job Card Requirements.');
                }
            }

            if (this.jobType !== 'Special Service')
            {
                this.specialId = null;
            }
        }

        this.cdr.detectChanges();
    }

    onAdvisor(value: any):
        void
    {
        this.advisorId = Number(value) || null;
        this.cdr.detectChanges();
    }

    onPickup(event: Event):
        void
    {
        this.pickupDrop = (event.target as HTMLInputElement).checked;
        this.cdr.detectChanges();
    }

    // A schedule position of the bike (2nd Free Service ...) : its
    // service goes on the labour lines
    onSchedule(value: any):
        void
    {
        this.scheduleId = Number(value) || null;

        let schedule =
            this.schedules.find(x => x.ServiceVehicleScheduleId === this.scheduleId);

        // A free service that cannot be taken on this job is not
        // picked (owner 2026-12-05) : lapsed, or the membership free
        // service is the one to use first
        const refuse =
            schedule?.ServiceType !== 'Free' ? ''
            : schedule.StatusText === 'Missed' ? `${schedule.ServiceName} lapsed${schedule.LastDate ? ' on ' + wsDay(schedule.LastDate) : ''} : it cannot be taken.`
            : this.jobDate && this.openDay(schedule) && this.jobDate < this.openDay(schedule) ? `${schedule.ServiceName} is due on ${wsDay(schedule.DueDate)} : it can be taken from ${wsDay(this.openDay(schedule))}.`
            : this.logicalFree === 'membership' ? `Use the membership free service ${this.membership?.ServiceNo ?? ''} first : it is open now${this.membership?.ToDate ? ' till ' + wsDay(this.membership.ToDate) : ''}.`
            : '';

        if (refuse)
        {
            this.toast.error('Scheduled Service', refuse);

            // the box shows the pick already : it is told the value
            // first, then emptied, so it clears on screen
            this.cdr.detectChanges();

            this.scheduleId = null;

            schedule = undefined;
        }

        this.scheduleName = schedule?.ServiceName ?? '';
        this.enquiryId = schedule?.ServiceEnquiryId ?? null;

        if (schedule?.ScheduledServiceId)
        {
            this.addService(`Scheduled:${schedule.ScheduledServiceId}`, false);

            this.setJobType(`Schedule ${schedule.ServiceType} Service`);
        }
        else if (this.jobType.startsWith('Schedule '))
        {
            // no scheduled service on the job any more
            this.setJobType('General Service');
        }

        // One free service per visit : a brand free service drops the
        // membership one; Convert needs a paid service
        if (this.membershipClaim)
        {
            if (schedule?.ServiceType === 'Free')
            {
                this.membershipClaim = false;
                this.membershipConvert = false;
                this.toast.info('Membership', 'One free service per visit : the membership free service is not used on this job.');
            }
            else if (schedule?.ServiceType !== 'Paid')
            {
                this.membershipConvert = false;
                this.setJobType('Membership Service');
            }
            else if (!this.membershipConvert)
            {
                this.setJobType('Membership Service');
            }
        }

        this.cdr.detectChanges();
    }


    //===========================================================
    // The membership free service
    //===========================================================

    private setJobType(value: string):
        void
    {
        if (this.jobTypeItems.some(x => x.value === value))
        {
            this.jobType = value;
        }
    }

    private get pickedSchedule():
        JobCardScheduleOption | null
    {
        return this.schedules.find(x => x.ServiceVehicleScheduleId === this.scheduleId) ?? null;
    }

    // Convert : the membership free service pays the paid
    // scheduled service picked
    get canConvert():
        boolean
    {
        return this.membershipClaim && this.pickedSchedule?.ServiceType === 'Paid';
    }

    //-----------------------------------------------------------
    // Which free service to use (owner 2026-12-05) : the two never
    // go together, and only the logical one can be picked - the one
    // that lapses earlier when both are open on the job date
    //-----------------------------------------------------------

    // The first day a FREE schedule service can be taken : grace
    // days before its due date, the same days it has after it
    // (owner 2026-12-05 : "grace days both sides"). yyyy-MM-dd
    private openDay(schedule: JobCardScheduleOption):
        string
    {
        const due = (schedule.DueDate || '').slice(0, 10);

        const last = (schedule.LastDate || '').slice(0, 10);

        if (!due)
        {
            return '';
        }

        const day = (text: string): number =>
            Date.UTC(Number(text.slice(0, 4)), Number(text.slice(5, 7)) - 1, Number(text.slice(8, 10)));

        const grace =
            last && last > due ? day(last) - day(due) : 0;

        return new Date(day(due) - grace).toISOString().slice(0, 10);
    }

    // The brand free service due now that lapses first
    private get brandDue():
        JobCardScheduleOption | null
    {
        return this.schedules
            .filter(x => x.ServiceType === 'Free' && x.StatusText === 'Due' && !!x.LastDate)
            .sort((a, b) => a.LastDate.localeCompare(b.LastDate))[0] ?? null;
    }

    get logicalFree():
        'brand' | 'membership' | ''
    {
        const brand = this.brandDue;

        const open = !!this.membership?.Available;

        if (brand && open)
        {
            return brand.LastDate <= (this.membership?.ToDate || '9999')
                ? 'brand'
                : 'membership';
        }

        return brand ? 'brand' : open ? 'membership' : '';
    }

    get scheduleBlocked():
        boolean
    {
        return this.scheduleItems.length === 0;
    }

    get schedulePlaceholder():
        string
    {
        return this.scheduleItems.length > 0 ? 'Which service of the schedule?'
            : this.serviceVehicleId ? 'No service left on the schedule'
            // a bike not sold by us, of a brand with a Service Policy :
            // its schedule comes from the dates given below
            : this.lastServiceItems.length > 0 ? 'Give the bike dates'
            : 'No schedule : not a bike sold by us';
    }

    get membershipBlocked():
        boolean
    {
        // (owner 2026-12-05) the box is open whenever the bike has a
        // membership : a service that cannot be taken on this job is
        // refused with its reason when it is picked (membershipRefuse)
        return !this.membership;
    }

    // Why the membership free service cannot be taken on this job
    // ('' : it can)
    private get membershipRefuse():
        string
    {
        const m = this.membership;

        if (!m)
        {
            return 'No membership on this bike.';
        }

        if (!m.Available)
        {
            return m.Reason || 'The membership free service is not open on the job date.';
        }

        if (this.pickedSchedule?.ServiceType === 'Free')
        {
            return `One free service per visit : ${this.pickedSchedule.ServiceName} is on this job.`;
        }

        // Convert (owner 2026-11-30, said again 2026-12-05) : a PAID
        // scheduled service, due or early, can be waived by the
        // membership free service - never refused by the rule below
        if (this.pickedSchedule?.ServiceType === 'Paid')
        {
            return '';
        }

        return this.logicalFree === 'brand'
            ? `Use ${this.brandDue?.ServiceName ?? 'the brand free service'} first : it lapses earlier.`
            : '';
    }

    // Why this free service of the membership cannot be taken on the
    // job ('' : it is the one that can)
    private membershipServiceRefuse(serviceNo: number):
        string
    {
        const m = this.membership;

        if (!m)
        {
            return 'No membership on this bike.';
        }

        if (serviceNo === m.ServiceNo)
        {
            return this.membershipRefuse;
        }

        const row =
            (m.Services ?? []).find(x => x.ServiceNo === serviceNo);

        const name =
            `Free service ${serviceNo}`;

        return !row ? `${name} is not on this membership.`
            : row.State === 'Taken' ? `${name} is taken already${row.JobCardNo ? ' (' + row.JobCardNo + ')' : ''}.`
            : row.State === 'In Job' ? `${name} is on job card ${row.JobCardNo}.`
            : row.State === 'Lapsed' ? `${name} lapsed${row.ToDate ? ' on ' + wsDay(row.ToDate) : ''} : it cannot be taken.`
            : m.Available ? `Take free service ${m.ServiceNo} first : it is open now.`
            : `${name} is due on ${wsDay(row.DueDate)} : it can be taken from ${wsDay(row.FromDate)}.`;
    }

    // A refused pick, for one screen pass : the box is told the
    // value first, then it is put back
    private membershipPick:
        number | null = null;

    // null : the box shows its placeholder
    get membershipValue():
        number | null
    {
        return this.membershipPick
            ?? (this.membershipClaim && this.membership?.ServiceNo ? this.membership.ServiceNo : null);
    }

    get membershipPlaceholder():
        string
    {
        return !this.membership ? 'No membership on this bike' : 'Which free service?';
    }

    private clearMembership():
        void
    {
        this.membership = null;
        this.membershipItems = [];
        this.membershipKey = '';

        if (!this.card)
        {
            this.membershipClaim = false;
            this.membershipConvert = false;
        }
    }

    // Read the bike's membership for the chassis and the job date
    loadMembership(force: boolean = false):
        void
    {
        this.loadCampaign();

        const chassis =
            (this.chassisNo ?? '').trim().toUpperCase();

        if (!chassis || !this.jobDate || !this.lookups?.JobTypes?.includes('Membership Service'))
        {
            this.clearMembership();
            this.cdr.detectChanges();
            return;
        }

        const key =
            `${chassis}|${this.jobDate}|${this.card?.PublicId ?? ''}`;

        if (!force && key === this.membershipKey)
        {
            return;
        }

        this.membershipKey = key;

        this.ws.getJobCardMembership(chassis, this.jobDate, this.card?.PublicId ?? null).subscribe(
        {
            next:found =>
            {
                if (key !== this.membershipKey)
                {
                    return;
                }

                this.membership = found && Number(found.MembershipId) > 0 ? found : null;

                const m = this.membership;

                // (owner 2026-12-05) every free service of the
                // membership is listed, like the schedule; one that
                // cannot be taken is refused with the reason
                const card =
                    m ? `${m.CardName}${m.IsComplimentary ? ' (Complimentary)' : ''}` : '';

                const services =
                    m?.Services ?? [];

                this.membershipItems =
                    !m ? []
                    : services.length > 0
                        ? services.map(x => (
                            {
                                label:[
                                    `Free service ${x.ServiceNo} of ${m.TotalServices}`,
                                    x.DueDate ? `due ${wsDay(x.DueDate)}` : '',
                                    x.FromDate && x.ToDate ? `open ${wsDay(x.FromDate)} to ${wsDay(x.ToDate)}` : '',
                                    x.State === 'In Job' && x.JobCardNo ? `In Job ${x.JobCardNo}` : x.State
                                ].filter(v => !!v).join('  |  '),
                                value:x.ServiceNo
                            }))
                        : m.ServiceNo
                            ? [
                                {
                                    label:[
                                        `Free service ${m.ServiceNo} of ${m.TotalServices} - ${card}`,
                                        m.Available ? (m.ToDate ? `till ${wsDay(m.ToDate)}` : '') : 'not open'
                                    ].filter(v => !!v).join('  |  '),
                                    value:m.ServiceNo
                                }
                              ]
                            : [];

                // Not available (any more) : a new job cannot take it
                if (!m || (!m.Available && !m.IsHeld))
                {
                    this.membershipClaim = false;
                    this.membershipConvert = false;
                }

                this.cdr.detectChanges();
            },
            error:() =>
            {
                this.membership = null;
                this.membershipItems = [];
                this.cdr.detectChanges();
            }
        });
    }

    onChassisDone():
        void
    {
        if (!this.serviceVehicleId)
        {
            this.loadMembership();
        }
    }

    onMembership(value: any):
        void
    {
        const serviceNo =
            Number(value) || 0;

        const refuse =
            serviceNo > 0 ? this.membershipServiceRefuse(serviceNo) : '';

        this.membershipClaim = serviceNo > 0 && !refuse;

        if (refuse)
        {
            this.toast.error('Membership Service', refuse);

            // the box shows the pick already : it is told the value
            // first, then put back
            this.membershipPick = serviceNo;
            this.cdr.detectChanges();
            this.membershipPick = null;
        }

        if (this.membershipClaim)
        {
            if (this.pickedSchedule?.ServiceType === 'Free')
            {
                this.scheduleId = null;
                this.scheduleName = '';
                this.enquiryId = null;
                this.toast.info('Membership', 'One free service per visit : the brand free service is taken off this job.');
            }

            this.setJobType(this.membershipConvert && this.canConvert ? 'Schedule Paid Service' : 'Membership Service');
        }
        else
        {
            this.membershipConvert = false;

            if (this.jobType === 'Membership Service')
            {
                this.jobType = '';

                this.setJobType(this.pickedSchedule ? `Schedule ${this.pickedSchedule.ServiceType} Service` : 'General Service');
            }
        }

        this.cdr.detectChanges();
    }

    onConvert(value: any):
        void
    {
        const on = !!value;

        if (on && !this.canConvert)
        {
            this.membershipConvert = false;
            this.toast.error('Convert', 'Pick the paid scheduled service of the bike first : the membership free service pays it.');
            this.cdr.detectChanges();
            return;
        }

        this.membershipConvert = on;
        this.setJobType(on ? 'Schedule Paid Service' : 'Membership Service');
        this.cdr.detectChanges();
    }

    // The line under the bike : the membership, why not, and which
    // free service to use first (the one that lapses earlier)
    get membershipHint():
        string
    {
        const m = this.membership;

        if (!m)
        {
            return '';
        }

        const head =
            `${m.MembershipNo} · ${m.CardName}${m.IsComplimentary ? ' (Complimentary)' : ''} · ${m.Status}`;

        if (!m.Available)
        {
            return `${head} : ${m.Reason}`;
        }

        if (this.membershipClaim)
        {
            return this.membershipConvert
                ? `${head} : free service ${m.ServiceNo} pays the paid service ${this.scheduleName}.`
                : `${head} : free service ${m.ServiceNo} is used on this job.`;
        }

        // A brand free service due as well : the one that lapses
        // earlier first (owner 2026-11-30)
        const brand =
            this.schedules
                .filter(x => x.ServiceType === 'Free' && x.StatusText === 'Due' && !!x.LastDate)
                .sort((a, b) => a.LastDate.localeCompare(b.LastDate))[0];

        if (brand)
        {
            return brand.LastDate <= m.ToDate
                ? `${head} : use ${brand.ServiceName} first (it lapses ${wsDay(brand.LastDate)}; the membership service lapses ${wsDay(m.ToDate)}).`
                : `${head} : use membership free service ${m.ServiceNo} first (it lapses ${wsDay(m.ToDate)}; ${brand.ServiceName} lapses ${wsDay(brand.LastDate)}).`;
        }

        return `${head} : free service ${m.ServiceNo} can be used until ${wsDay(m.ToDate)}.`;
    }

    //===========================================================
    // Form : the customer search (as on the sales invoice)
    //
    // Mobile or name first (registration, chassis and engine no work
    // too). The list opens while typing : Up / Down, Enter picks, Esc
    // closes. A customer comes with the bikes the service center
    // knows of him : one bike comes at once, several are listed to
    // choose from.
    //===========================================================

    get customerBoxText(): string
    {
        if (this.customerPicked)
        {
            return [this.customerName, this.mobile].filter(x => !!x).join('  ·  ');
        }

        return this.customerQuery;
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
        this.searchedNone = false;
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
        this.searchedNone = false;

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
            this.cdr.detectChanges();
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
        this.cdr.detectChanges();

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
                this.hits = this.toHits(bikes ?? []);
                this.hitActive = 0;
                this.hitsOpen = true;
                this.placeResults();

                // nobody : Add (on the Customer card) opens
                this.searchedNone = this.hits.length === 0;
                this.cdr.detectChanges();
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

    // The found bikes by customer
    private toHits(bikes: JobCardBike[]): CustomerHit[]
    {
        const hits: CustomerHit[] = [];

        for (const bike of bikes)
        {
            const key =
                bike.CustomerId ? `c${bike.CustomerId}` : `m${(bike.Mobile || '').trim()}|${(bike.CustomerName || '').trim().toLowerCase()}`;

            let hit = hits.find(x => x.key === key);

            if (!hit)
            {
                hit = { key, customerId:bike.CustomerId ?? null, name:plainCustomerName(bike.CustomerName, bike.Mobile), mobile:bike.Mobile ?? '', bikes:[] };
                hits.push(hit);
            }

            if (bike.CustomerOnly)
            {
                continue;
            }

            hit.bikes.push(bike);
        }

        return hits;
    }

    // "REVOO - A04" : no "Motor Bikes - " in front, the brand once
    private bikeLabel(bike: JobCardBike): string
    {
        const model =
            plainBikeName(bike.ModelName).trim();

        const brand =
            String(bike.BrandName ?? '').trim();

        return brand && !model.toLowerCase().startsWith(brand.toLowerCase())
            ? `${brand} ${model}`.trim()
            : model;
    }

    hitBikeText(hit: CustomerHit): string
    {
        const bike = hit.bikes[0];

        if (!bike)
        {
            return 'no bike here yet';
        }

        const text =
            [bike.RegistrationNo || bike.ChassisNo, this.bikeLabel(bike)].filter(x => !!x).join(' · ');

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
                this.cdr.detectChanges();
            }
        }
        else if (event.key === 'Escape')
        {
            event.preventDefault();
            this.hitsOpen = false;
            this.cdr.detectChanges();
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
                this.cdr.detectChanges();
            }
        }, 150);
    }

    // The customer comes onto the card : with his bike when the
    // service center knows one only (and it has no open job card),
    // with the list to choose from otherwise
    pickHit(hit: CustomerHit):
        void
    {
        this.clearBike();
        this.emptyBike();

        this.customerId = hit.customerId;
        this.customerName = hit.name;
        this.mobile = hit.mobile;
        this.customerPicked = true;
        this.customerBikes = hit.bikes;

        this.buildBikePick();

        this.resetSearch();

        if (hit.bikes.length === 1 && !hit.bikes[0].OpenJobCardNo)
        {
            this.bikeChoices = [];
            this.pickBike(hit.bikes[0]);
            return;
        }

        this.bikeChoices = hit.bikes;

        this.buildServiceItems();
        this.cdr.detectChanges();
    }

    // Another customer : the search opens again
    changeCustomer():
        void
    {
        this.customerPicked = false;
        this.clearBike();
        this.emptyBike();

        this.customerId = null;
        this.customerName = '';
        this.mobile = '';
        this.customerBikes = [];
        this.bikeChoices = [];
        this.bikePickItems = [];
        this.bikePickValue = null;

        this.resetSearch();
        this.buildServiceItems();
        this.cdr.detectChanges();
    }

    private emptyBike():
        void
    {
        this.purchaseDate = '';
        this.lastServiceDate = '';
        this.lastServiceTakenNo = null;
        this.bikeKnownHere = false;
        this.chassisNo = '';
        this.engineNo = '';
        this.registrationNo = '';
        this.modelId = null;
        this.modelName = '';
        this.brandName = '';
        this.brandManagementId = null;
        this.colorName = '';
        this.bikeNotFound = false;
    }

    // ---- the bike dropdown of the Bike header (owner 2026-12-09) ----
    // The customer has several bikes (or his only bike has an open
    // job card) : one is chosen from the header, the last line is
    // a bike typed by hand.
    bikePickItems:
        { label: string; value: number }[] = [];

    bikePickValue:
        number | null = null;

    get showBikePick(): boolean
    {
        return this.mode === 'add'
            && this.customerPicked
            && (this.customerBikes.length > 1 || (this.customerBikes.length === 1 && !!this.customerBikes[0].OpenJobCardNo));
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

        if (bike.OpenJobCardNo)
        {
            // (the toast is told by pickBike) the box keeps its old pick
            const old = this.bikePickValue;

            this.bikePickValue = index;
            this.cdr.detectChanges();

            this.bikePickValue = old;
            this.pickBike(bike);
            this.cdr.detectChanges();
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
        this.bikePickValue = null;
        this.cdr.detectChanges();
    }

    // A bike of the customer the service center does not know : typed
    otherBike():
        void
    {
        this.bikeChoices = [];
        this.clearBike();
        this.emptyBike();
        this.buildServiceItems();
        this.cdr.detectChanges();
    }

    bikeLine(bike: JobCardBike): string
    {
        return [bike.RegistrationNo, bike.ChassisNo, wsModelText(bike.BrandName, bike.ModelName), bike.ColorName]
            .filter(x => !!x)
            .join('  |  ');
    }

    pickBike(bike: JobCardBike):
        void
    {
        if (bike.OpenJobCardNo)
        {
            this.toast.error('Find Bike', `This bike already has an open job card : ${bike.OpenJobCardNo}.`);
            return;
        }

        this.serviceVehicleId = bike.ServiceVehicleId ?? null;
        this.chassisNo = bike.ChassisNo ?? '';
        this.engineNo = bike.EngineNo ?? '';
        this.registrationNo = bike.RegistrationNo ?? '';
        this.modelId = bike.ModelId ?? null;
        this.modelName = bike.ModelName ?? '';
        this.brandName = bike.BrandName ?? '';
        this.brandManagementId = bike.BrandManagementId ?? null;
        this.colorName = bike.ColorName ?? '';
        this.customerId = bike.CustomerId ?? null;
        // a sold bike keeps its customer as "NAME - mobile" : the
        // mobile has its own box here (owner 2026-12-05)
        this.customerName = plainCustomerName(bike.CustomerName, bike.Mobile);
        this.mobile = bike.Mobile ?? '';

        this.purchaseDate = (bike.PurchaseDate || bike.SaleDate || '').substring(0, 10);
        this.lastServiceDate = (bike.LastServiceDate ?? '').substring(0, 10);
        this.lastServiceTakenNo = null;
        this.bikeKnownHere = !bike.ServiceVehicleId && !bike.CustomerOnly && !!bike.LastServiceDate;

        this.bikeFacts = bike;

        this.putBikeInfo();

        this.putSchedules(bike.Schedules ?? []);

        this.scheduleId = null;
        this.scheduleName = '';
        this.enquiryId = null;

        this.bikeChoices = [];

        // a bike of an earlier card, not kept yet : by its dates
        this.loadOutsideSchedule();

        this.buildServiceItems();
        this.loadMembership(true);
        this.cdr.detectChanges();
    }

    // The scheduled services of the bike, in the Scheduled Service box
    // The picked bike : its line under the Bike card is told again
    // when the Job Card date changes
    private bikeFacts:
        JobCardBike | null = null;

    // The schedule rows as the server sent them (their status is
    // told on today there)
    private scheduleRows:
        JobCardScheduleOption[] = [];

    // The line under the Bike card. The warranty goes by the Job
    // Card date, not by today (owner 2026-12-08 : a back-dated job
    // said "Out of warranty").
    private putBikeInfo():
        void
    {
        const bike = this.bikeFacts;

        if (!bike)
        {
            return;
        }

        const until = (bike.WarrantyUntil ?? '').substring(0, 10);

        const inWarranty =
            until && this.jobDate ? this.jobDate <= until : bike.InWarranty;

        this.bikeInfo =
            [
                bike.Outside
                    ? (bike.SaleDate ? `Not sold by us, bought ${wsDay(bike.SaleDate)}` : 'Not sold by us')
                    : bike.SaleDate ? `Sold ${wsDay(bike.SaleDate)}` : 'Not sold by us',
                bike.SaleDate ? (inWarranty ? 'In warranty' : 'Out of warranty') : '',
                bike.LastKm ? `Last ${bike.LastKm} km` : ''
            ]
            .filter(x => !!x)
            .join('  |  ');
    }

    // Upcoming / Due / Missed of a FREE scheduled service on the Job
    // Card date (owner 2026-12-08 : the list read today, so a job
    // dated in January showed every service as Missed). The other
    // statuses (Taken, Enquired, Stopped ...) are not about the date
    // and stay as the server said.
    private statusOnJobDate(row: JobCardScheduleOption):
        string
    {
        const told = row.StatusText ?? '';

        const last = (row.LastDate || '').slice(0, 10);

        const open = this.openDay(row);

        if (row.ServiceType !== 'Free'
            || !this.jobDate
            || !last
            || !open
            || !['Upcoming', 'Due', 'Missed'].includes(told))
        {
            return told;
        }

        return this.jobDate < open ? 'Upcoming'
            : this.jobDate <= last ? 'Due'
            : 'Missed';
    }

    private putSchedules(rows: JobCardBike['Schedules']):
        void
    {
        this.scheduleRows = rows ?? [];

        this.schedules =
            this.scheduleRows.map(x => ({ ...x, StatusText:this.statusOnJobDate(x) }));

        this.scheduleItems =
            this.schedules.map(x => ({
                label:[x.ServiceName, x.ServiceType, x.DueDate ? `due ${wsDay(x.DueDate)}` : '', x.ServiceType === 'Free' && x.LastDate && this.openDay(x) ? `open ${wsDay(this.openDay(x))} to ${wsDay(x.LastDate)}` : x.LastDate ? `till ${wsDay(x.LastDate)}` : '', x.StatusText, x.EnquiryNo].filter(v => !!v).join('  |  '),
                value:x.ServiceVehicleScheduleId
            }));
    }

    // A saved card that can still be changed : the scheduled services
    // of its bike are read, so one can be put on it (owner 2026-12-05 :
    // an outside bike gets its schedule when its first card is saved)
    private loadCardSchedules(card: JobCard):
        void
    {
        const vehicleId = card.ServiceVehicleId ?? null;

        const chassis = (card.ChassisNo ?? '').trim();

        if (!vehicleId || chassis.length < 3 || !this.canEdit)
        {
            return;
        }

        this.ws.findBikes(chassis).subscribe(
        {
            next:bikes =>
            {
                if (this.card?.PublicId !== card.PublicId || this.serviceVehicleId !== vehicleId)
                {
                    return;
                }

                const bike = (bikes ?? []).find(x => x.ServiceVehicleId === vehicleId);

                if (bike)
                {
                    this.putSchedules(bike.Schedules ?? []);
                    this.cdr.detectChanges();
                }
            },
            // the card works without them
            error:() => undefined
        });
    }

    // The bike is typed again (a bike not sold by us)
    clearBike():
        void
    {
        this.serviceVehicleId = null;

        if (!this.customerPicked)
        {
            this.customerId = null;
        }

        this.bikeInfo = '';
        this.bikeFacts = null;
        this.scheduleRows = [];
        this.schedules = [];
        this.scheduleItems = [];
        this.scheduleId = null;
        this.scheduleName = '';
        this.enquiryId = null;
        this.clearMembership();
        this.cdr.detectChanges();
    }

    //===========================================================
    // Parts Outsourcing : a part bought from a local vendor for this
    // job card (no purchase order, no stock). The part is one of the
    // product lists or typed; the vendor is a supplier or typed.
    // Saved and posted at once : Dr Workshop WIP, Cr the vendor. The
    // service invoice bills it at its selling rate.
    //===========================================================

    out:
        OutsourcedParts | null = null;

    outOpen =
        false;

    outSaving =
        false;

    outSupplierItems:
        Option[] = [];

    // the part : picked ("Kind:Id") or typed
    outTyped =
        false;

    outPick:
        string | null = null;

    outCode =
        '';

    outName =
        '';

    // the vendor : a supplier or typed
    outVendorTyped =
        false;

    outSupplierId:
        number | null = null;

    outVendor =
        '';

    outDate =
        '';

    outBill =
        '';

    outQty =
        '1';

    outCost =
        '';

    outSell =
        '';

    outNote =
        '';

    // OUTSIDE WORKS : the same entry for a work done by a vendor. The
    // work is picked from the list of Workshop Configuration (never
    // typed); the vendor is credited at once. It is listed on the
    // tab Service / Labour.
    outWork =
        false;

    private works:
        WorkshopOutsideWork[] = [];

    workItems:
        Option[] = [];

    outWorkId:
        number | null = null;

    // the entries of the card : the parts, the works
    outPartRows:
        OutsourcedPart[] = [];

    outWorkRows:
        OutsourcedPart[] = [];

    // the entry being cancelled, and why
    outCancel =
        '';

    outReason =
        '';

    readonly day = wsDay;

    private loadOutsourced():
        void
    {
        const publicId = this.card?.PublicId;

        if (!publicId)
        {
            return;
        }

        this.ws.getOutsourcedParts(publicId).subscribe(
        {
            next:out => this.setOutsourced(out),
            // the table is made by ServiceOperations_Outsourced_Parts.sql :
            // before it is run the tab works without it
            error:() =>
            {
                this.out = null;
                this.cdr.detectChanges();
            }
        });
    }

    private setOutsourced(out: OutsourcedParts | null):
        void
    {
        this.out = out;

        this.outPartRows = (out?.Lines ?? []).filter(x => x.ItemKind !== 'OutsideWork');
        this.outWorkRows = (out?.Lines ?? []).filter(x => x.ItemKind === 'OutsideWork');

        this.outSupplierItems =
            (out?.Suppliers ?? []).map(x => ({ label:[x.Name, x.Code].filter(v => !!v).join('  '), value:x.SupplierId }));

        this.cdr.detectChanges();
    }

    // The price of Price Setup of the picked part
    get outMrp(): number | null
    {
        if (this.outWork || this.outTyped || !this.outPick)
        {
            return null;
        }

        const part = (this.parts ?? []).find(x => `${x.Kind}:${x.Id}` === this.outPick);

        return part?.Price ?? null;
    }

    get outAboveMrp(): boolean
    {
        const mrp = this.outMrp;

        return mrp !== null && mrp > 0 && (Number(this.outSell) || 0) > mrp;
    }

    // billed below what it cost
    get outLoss(): boolean
    {
        return this.outSell !== '' && (Number(this.outSell) || 0) < (Number(this.outCost) || 0);
    }

    get outSummary(): string
    {
        const quantity = Number(this.outQty) || 0;
        const cost = quantity * (Number(this.outCost) || 0);
        const sell = quantity * (Number(this.outSell) || 0);
        const mrp = this.outMrp;

        return [
            mrp !== null ? `Price ${wsMoney(mrp)}` : '',
            `Cost ${wsMoney(cost)}`,
            `Billed ${wsMoney(sell)}`,
            `${sell >= cost ? 'Margin' : 'Loss'} ${wsMoney(Math.abs(sell - cost))}`,
            this.outAboveMrp ? (this.out?.CanAboveMrp ? 'above the price' : 'above the price : needs Sell Above MRP') : ''
        ]
        .filter(x => !!x)
        .join('  ·  ');
    }

    openOutsource():
        void
    {
        if (!this.card?.PublicId)
        {
            this.toast.error('Parts Outsourcing', 'Save the job card first : an outsourced part is posted to the accounts under the job card.');
            return;
        }

        if (!this.out)
        {
            this.toast.error('Parts Outsourcing', 'Parts Outsourcing is not ready : run ServiceOperations_Outsourced_Parts.sql and restart the API.');
            return;
        }

        if (!this.out.CanAdd)
        {
            this.toast.error('Parts Outsourcing', `${this.out.JobCardNo} is closed for parts.`);
            return;
        }

        this.outOpen = true;
        this.outWork = false;
        this.outWorkId = null;
        this.outTyped = false;
        this.outPick = null;
        this.outCode = '';
        this.outName = '';
        this.outVendorTyped = false;
        this.outSupplierId = null;
        this.outVendor = '';
        this.outDate = this.out.Today || '';
        this.outBill = '';
        this.outQty = '1';
        this.outCost = '';
        this.outSell = '';
        this.outNote = '';

        this.cdr.detectChanges();
    }

    // What is posted of some entries (the cancelled ones do not count)
    outSum(rows: OutsourcedPart[], field: 'CostAmount' | 'SellAmount'): number
    {
        return (rows ?? []).filter(x => x.Status === 'Posted').reduce((sum, x) => sum + (Number(x[field]) || 0), 0);
    }

    // Outside Works (tab Service / Labour) : the same entry, for a
    // work of the list
    openOutsideWork():
        void
    {
        this.outOpen = false;

        this.openOutsource();

        if (!this.outOpen)
        {
            return;
        }

        this.outWork = true;

        this.ws.getOutsideWorks('card').subscribe(
        {
            next:works =>
            {
                this.works = works ?? [];

                this.workItems =
                    this.works.map(x => ({ label:`${x.Code}  ${x.Name}${x.Rate > 0 ? `  (${wsMoney(x.Rate)})` : ''}`, value:x.WorkshopOutsideWorkId }));

                this.cdr.detectChanges();
            },
            error:() =>
            {
                this.outOpen = false;
                this.toast.error('Outside Works', 'The list of outside works is not ready : run ServiceOperations_Outside_Works.sql and restart the API.');
                this.cdr.detectChanges();
            }
        });

        this.cdr.detectChanges();
    }

    // The customer charge starts at the usual charge of the work
    onOutWork(value: any):
        void
    {
        this.outWorkId = Number(value) || null;

        const work = this.works.find(x => x.WorkshopOutsideWorkId === this.outWorkId);

        this.outSell = work && work.Rate > 0 ? String(work.Rate) : '';

        this.cdr.detectChanges();
    }

    // A work that is not in the list : it is added in Workshop
    // Configuration, never typed here
    newWork():
        void
    {
        this.confirmDialog.open(
            'Outside Works',
            'A new outside work is added in Workshop Configuration (tab Outside Works). Open it? What is not saved on this job card will be lost.',
            () => void this.router.navigate(['/service-operations/service-setup/workshop-configuration'], { queryParams:{ tab:'outsideworks' } }),
            'Open',
            'Stay',
            'primary');
    }

    closeOutsource():
        void
    {
        this.outOpen = false;
        this.cdr.detectChanges();
    }

    onOutTyped(typed: boolean):
        void
    {
        this.outTyped = typed;
        this.outPick = null;
        this.outCode = '';
        this.outName = '';
        this.cdr.detectChanges();
    }

    onOutVendorTyped(typed: boolean):
        void
    {
        this.outVendorTyped = typed;
        this.outSupplierId = null;
        this.outVendor = '';
        this.cdr.detectChanges();
    }

    // The selling rate starts at the price of Price Setup
    onOutPick(value: any):
        void
    {
        this.outPick = value ? String(value) : null;

        const mrp = this.outMrp;

        this.outSell = mrp !== null && mrp > 0 ? String(mrp) : '';

        this.cdr.detectChanges();
    }

    onOutSupplier(value: any):
        void
    {
        this.outSupplierId = Number(value) || null;
        this.cdr.detectChanges();
    }

    onOutDate(date: Date | null):
        void
    {
        this.outDate = date ? hrToText(date) : '';
        this.cdr.detectChanges();
    }

    onOutText(field: 'outCode' | 'outName' | 'outVendor' | 'outBill' | 'outQty' | 'outCost' | 'outSell' | 'outNote' | 'outReason', value: any):
        void
    {
        this[field] = String(value ?? '');
        this.cdr.detectChanges();
    }

    saveOutsource():
        void
    {
        const publicId = this.card?.PublicId;

        if (!publicId || this.outSaving)
        {
            return;
        }

        const work = this.outWork;

        const title = work ? 'Outside Works' : 'Parts Outsourcing';

        const [kind, id] = (this.outPick ?? '').split(':');

        const listed = this.works.find(x => x.WorkshopOutsideWorkId === this.outWorkId);

        if (work && !listed)
        {
            this.toast.error(title, 'Pick the outside work.');
            return;
        }

        if (!work && !this.outTyped && !this.outPick)
        {
            this.toast.error(title, 'Pick the part, or type it.');
            return;
        }

        if (!work && this.outTyped && !this.outName.trim())
        {
            this.toast.error(title, 'Type the part.');
            return;
        }

        if (!this.outVendorTyped && !this.outSupplierId)
        {
            this.toast.error(title, 'Pick the supplier, or type the vendor.');
            return;
        }

        if (this.outVendorTyped && !this.outVendor.trim())
        {
            this.toast.error(title, 'Type the vendor.');
            return;
        }

        if (!this.outDate)
        {
            this.toast.error(title, 'Give the date.');
            return;
        }

        if (!((Number(this.outQty) || 0) > 0))
        {
            this.toast.error(title, 'Give the quantity.');
            return;
        }

        if (!((Number(this.outCost) || 0) > 0))
        {
            this.toast.error(title, work ? 'Give the vendor charge : what the vendor takes for the work.' : 'Give the purchase rate : what the vendor charges for one.');
            return;
        }

        if (this.outSell.trim() === '' || (Number(this.outSell) || 0) < 0)
        {
            this.toast.error(title, work ? 'Give the customer charge (0 when it is not charged).' : 'Give the selling rate : what the customer pays for one (0 when it is not charged).');
            return;
        }

        if (this.outAboveMrp && !this.out?.CanAboveMrp)
        {
            this.toast.error(title, `The price is ${wsMoney(this.outMrp ?? 0)} : selling above it needs the page action Sell Above MRP.`);
            return;
        }

        this.outSaving = true;

        this.progress.show('Saving', work ? 'Posting the outside work...' : 'Posting the outsourced part...');

        this.ws.addOutsourcedPart(
            publicId,
            {
                PurchaseDate:this.outDate,
                ItemKind:work ? 'OutsideWork' : this.outTyped ? 'Other' : kind,
                ItemId:work ? this.outWorkId : this.outTyped ? null : Number(id) || null,
                ItemCode:this.outTyped ? this.outCode.trim() : '',
                ItemName:this.outTyped ? this.outName.trim() : '',
                SupplierId:this.outVendorTyped ? null : this.outSupplierId,
                VendorName:this.outVendorTyped ? this.outVendor.trim() : '',
                BillNo:this.outBill.trim(),
                Quantity:Number(this.outQty) || 0,
                CostRate:Number(this.outCost) || 0,
                SellRate:Number(this.outSell) || 0,
                Note:this.outNote.trim()
            })
            .subscribe(
            {
                next:out =>
                    this.progress.finish(() =>
                    {
                        this.outSaving = false;
                        this.outOpen = false;
                        this.toast.success('Success', work ? 'The outside work was posted to the job card.' : 'The outsourced part was posted to the job card.');

                        // the line of the same work that came from the
                        // estimate : the entry replaces it
                        if (work && listed)
                        {
                            this.services = this.services.filter(x => !(x.ItemKind === 'Other' && x.ItemCode === listed.Code));
                        }

                        this.setOutsourced(out);
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.outSaving = false;
                    this.failed(error, work ? 'The outside work could not be saved.' : 'The outsourced part could not be saved.');
                }
            });
    }

    startCancelOut(row: OutsourcedPart):
        void
    {
        this.outCancel = this.outCancel === row.PublicId ? '' : row.PublicId;
        this.outReason = '';
        this.cdr.detectChanges();
    }

    cancelOut(row: OutsourcedPart):
        void
    {
        const publicId = this.card?.PublicId;

        if (!publicId || this.outSaving)
        {
            return;
        }

        if (!this.outReason.trim())
        {
            this.toast.error('Parts Outsourcing', 'Give the reason.');
            return;
        }

        this.outSaving = true;

        // the progress dialog, like every save (owner 2026-12-06)
        this.progress.show('Cancelling', `Cancelling ${row.PurchaseNo}...`);

        this.ws.cancelOutsourcedPart(publicId, row.PublicId, this.outReason.trim()).subscribe(
        {
            next:out =>
                this.progress.finish(() =>
                {
                    this.outSaving = false;
                    this.outCancel = '';
                    this.toast.success('Success', `${row.PurchaseNo} was cancelled.`);
                    this.setOutsourced(out);
                }),
            error:error =>
            {
                this.progress.fail();
                this.outSaving = false;
                this.failed(error, 'The outsourced part could not be cancelled.');
            }
        });
    }

    //===========================================================
    // Form : the lines
    //===========================================================

    onSection(value: string):
        void
    {
        this.section = (value || 'complaints') as Section;

        // the parts bought outside for the card
        if ((this.section === 'parts' || this.section === 'services') && this.out === null)
        {
            this.loadOutsourced();
        }

        // the parts of the business lines the service center runs
        // (Business Configuration); read again when it changes
        if (this.section === 'parts' && this.parts === null && this.canEditLines && this.branchId)
        {
            this.parts = [];

            const branchId = this.branchId;

            this.ws.getParts(branchId).subscribe(
            {
                next:parts =>
                {
                    if (branchId !== this.branchId)
                    {
                        // the service center changed meanwhile
                        return;
                    }

                    this.parts = parts ?? [];

                    this.partItems =
                        this.parts.map(x => ({
                            label:`${x.PartNumber || x.Code}  ${x.Name}  (${x.Price === null || x.Price === undefined ? 'no price' : wsMoney(x.Price)}, stock ${x.OnHand})`,
                            value:`${x.Kind}:${x.Id}`
                        }));

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.parts = null;
                    this.failed(error, 'The parts could not be loaded.');
                }
            });
        }

        this.cdr.detectChanges();
    }

    addComplaint():
        void
    {
        this.complaints = [...this.complaints, { key:this.nextKey++, text:'' }];
        this.cdr.detectChanges();
    }

    onComplaint(row: { text: string }, event: Event):
        void
    {
        row.text = (event.target as HTMLInputElement).value;
    }

    removeComplaint(row: { key: number }):
        void
    {
        this.complaints = this.complaints.filter(x => x.key !== row.key);
        this.cdr.detectChanges();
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
        this.addService(String(value), true);

        setTimeout(() =>
        {
            this.servicePick = null;
            this.cdr.detectChanges();
        });
    }

    private addService(key: string, warn: boolean):
        void
    {
        const item: WsServiceItem | undefined =
            (this.lookups?.ServiceItems ?? []).find(x => `${x.Kind}:${x.Id}` === key);

        if (!item)
        {
            return;
        }

        if (this.services.some(x => x.ItemKind === item.Kind && x.ItemId === item.Id))
        {
            if (warn)
            {
                this.toast.error('Service', `${item.Name} is already on the job card.`);
            }

            return;
        }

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

        this.cdr.detectChanges();
    }

    // A labour line that is not in the catalogue : name and charge
    // are typed
    addOtherService():
        void
    {
        this.services =
            [...this.services, { key:this.nextKey++, ItemKind:'Other', ItemId:null, ItemCode:'', ItemName:'', Quantity:'1', Rate:'', IsFree:false, Note:'' }];

        this.cdr.detectChanges();
    }

    // The membership free service line belongs to the claim (the
    // Membership Service field) : not edited or removed by hand
    isMemberLine(line: { ItemKind: string }):
        boolean
    {
        return line.ItemKind === 'Membership';
    }

    removeService(line: Line):
        void
    {
        if (this.isMemberLine(line))
        {
            this.toast.error('Services', 'The membership free service follows the Membership Service field of the bike.');
            return;
        }

        this.services = this.services.filter(x => x.key !== line.key);
        this.cdr.detectChanges();
    }

    onPartPick(value: any):
        void
    {
        if (!value)
        {
            return;
        }

        this.partPick = value;

        const part =
            (this.parts ?? []).find(x => `${x.Kind}:${x.Id}` === String(value));

        if (part)
        {
            if (this.partLines.some(x => x.ItemKind === part.Kind && x.ItemId === part.Id))
            {
                this.toast.error('Parts', `${part.Name} is already on the job card : change its quantity.`);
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
            this.cdr.detectChanges();
        });
    }

    addOtherPart():
        void
    {
        this.partLines =
            [...this.partLines, { key:this.nextKey++, ItemKind:'Other', ItemId:null, ItemCode:'', ItemName:'', Quantity:'1', Rate:'', IsFree:false, Note:'' }];

        this.cdr.detectChanges();
    }

    removePart(line: Line):
        void
    {
        this.partLines = this.partLines.filter(x => x.key !== line.key);
        this.cdr.detectChanges();
    }

    onLine(line: Line, field: 'ItemName' | 'Quantity' | 'Rate' | 'Note', event: Event):
        void
    {
        line[field] = (event.target as HTMLInputElement).value;
        this.cdr.detectChanges();
    }

    onResult(row: CheckLine, result: string):
        void
    {
        // pressed again : not marked
        row.Result = row.Result === result ? '' : result;
        this.cdr.detectChanges();
    }

    onCheckNote(row: CheckLine, event: Event):
        void
    {
        row.Note = (event.target as HTMLInputElement).value;
    }

    // The New Job page, step Checklist : how many are marked
    get checkedCount(): number
    {
        return this.checklist.filter(x => !!x.Result).length;
    }

    get notOkCount(): number
    {
        return this.checklist.filter(x => x.Result === 'Not OK').length;
    }

    // The note of an item : shown for a Not OK item, for one that
    // has a note, and for one opened with its note button
    private readonly checkNotesOpen = new Set<number>();

    checkNoteShown(row: CheckLine): boolean
    {
        return row.Result === 'Not OK' || !!(row.Note ?? '').trim() || this.checkNotesOpen.has(row.WorkshopChecklistItemId);
    }

    toggleCheckNote(row: CheckLine):
        void
    {
        if (this.checkNotesOpen.has(row.WorkshopChecklistItemId))
        {
            this.checkNotesOpen.delete(row.WorkshopChecklistItemId);
        }
        else
        {
            this.checkNotesOpen.add(row.WorkshopChecklistItemId);
        }

        this.cdr.detectChanges();
    }

    // Every item is marked
    get allChecked(): boolean
    {
        return this.checklist.length > 0 && this.checkedCount === this.checklist.length;
    }

    // All OK : every item not marked yet becomes OK (the marked ones
    // stay as they are). Pressed again, when every item is marked :
    // all the marks are taken off (owner 2026-12-05); the notes stay.
    markAllOk():
        void
    {
        const clear = this.allChecked;

        for (const row of this.checklist)
        {
            if (clear)
            {
                row.Result = '';
            }
            else if (!row.Result)
            {
                row.Result = 'OK';
            }
        }

        this.cdr.detectChanges();
    }

    //===========================================================
    // Save
    //===========================================================

    private body(): SaveJobCard | null
    {
        if (!this.jobDate)
        {
            this.toast.error('Validation', 'Choose the date.');
            return null;
        }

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

        if (this.isSpecial && !this.specialId)
        {
            this.toast.error('Validation', 'Pick the Special Service of the job.');
            return null;
        }

        if (!this.serviceVehicleId && !this.chassisNo.trim() && !this.registrationNo.trim() && !this.engineNo.trim())
        {
            this.toast.error('Validation', 'Find the bike, or type its chassis, engine or registration no.');
            return null;
        }

        if (!this.customerName.trim())
        {
            this.toast.error('Validation', 'Give the name of the customer.');
            return null;
        }

        const km =
            this.kmReading.trim() === '' ? null : Math.round(Number(this.kmReading));

        if (km !== null && (!Number.isFinite(km) || km < 0))
        {
            this.toast.error('Validation', 'The KM reading is not a number.');
            return null;
        }

        if (km === null && this.lookups?.Switches?.RequireKm !== false)
        {
            this.toast.error('Validation', 'Give the KM reading of the bike.');
            return null;
        }

        let promisedAt: string | null = null;

        if (this.promisedDate)
        {
            const time =
                /^\d{1,2}:\d{2}$/.test(this.promisedTime.trim()) ? this.promisedTime.trim().padStart(5, '0') : '18:00';

            const promised =
                new Date(`${this.promisedDate}T${time}:00`);

            if (Number.isNaN(promised.getTime()))
            {
                this.toast.error('Validation', 'The promised time is not a time (like 17:30).');
                return null;
            }

            promisedAt = promised.toISOString();
        }

        const lines =
            (rows: Line[], what: string): any[] | null =>
            {
                const result: any[] = [];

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

        if (this.simple)
        {
            // a bike of another showroom : serviced last, or (a new
            // bike, never serviced) bought
            if (!this.serviceVehicleId && this.jobType !== 'Internal' && !this.lastServiceDate && !this.purchaseDate)
            {
                this.openTab = 'open';
                this.toast.error('Validation', 'Give the purchase date or the last service date of the bike : one of the two is needed.');
                return null;
            }

            // no purchase date : which service the last one was
            // (a brand with a Service Policy only)
            if (!this.serviceVehicleId && this.jobType !== 'Internal' && !this.purchaseDate && this.lastServiceDate
                && this.lastServiceTakenNo === null && this.lastServiceItems.length > 0 && !this.bikeKnownHere)
            {
                this.openTab = 'open';
                this.toast.error('Validation', 'Pick the Last Service Taken : which service the bike took on the last service date. It is needed when the purchase date is not given.');
                this.cdr.detectChanges();
                return null;
            }

            if (this.openObs.length === 0)
            {
                this.openTab = 'observations';
                this.toast.error('Validation', 'Pick one observation at least. The customer has no complaint : press No complaint or problem.');
                this.cdr.detectChanges();
                return null;
            }

            // the check-in checklist is compulsory (owner 2026-12-06) :
            // every item marked OK, Not OK or N/A
            if (this.checklist.length > 0 && !this.allChecked)
            {
                const left = this.checklist.length - this.checkedCount;

                this.openTab = 'checklist';
                this.toast.error('Validation', `The checklist is not complete : ${left} ${left === 1 ? 'item is' : 'items are'} not marked. Mark every item OK, Not OK or N/A (step Checklist).`);
                this.cdr.detectChanges();
                return null;
            }
        }

        return {
            PurchaseDate:this.simple ? this.purchaseDate : null,
            LastServiceDate:this.simple ? this.lastServiceDate : null,
            LastServiceTakenNo:this.simple && !this.serviceVehicleId ? this.lastServiceTakenNo : null,
            Observations:this.simple
                ? this.openObs.map(x => ({ WorkshopObservationId:x.WorkshopObservationId, Observation:x.Observation, Note:x.Note.trim() }))
                : null,
            JobDate:this.jobDate,
            BranchId:this.branchId,
            ServiceVehicleId:this.serviceVehicleId,
            ChassisNo:this.chassisNo.trim(),
            EngineNo:this.engineNo.trim(),
            RegistrationNo:this.registrationNo.trim(),
            ServiceBikeId:this.simple && this.pickedMotorBike?.ServiceOnly ? this.pickedMotorBike.Id : null,
            ModelId:this.modelId,
            ModelName:this.modelName.trim(),
            BrandName:this.brandName.trim(),
            ColorName:this.colorName.trim(),
            CustomerId:this.customerId,
            CustomerName:this.customerName.trim(),
            Mobile:this.mobile.trim(),
            KmReading:km,
            FuelLevel:this.fuelLevel,
            JobType:this.jobType,
            // below zero : a service of an outside bike's preview
            ServiceVehicleScheduleId:!this.isSpecial && this.jobType !== 'Quick Service' && this.scheduleId && this.scheduleId > 0 ? this.scheduleId : null,
            OutsideScheduleNo:!this.isSpecial && this.jobType !== 'Quick Service' && this.scheduleId && this.scheduleId < 0 ? -this.scheduleId : null,
            SpecialCustomizedServiceId:this.isSpecial ? this.specialId : null,
            MembershipClaim:this.membershipClaim,
            MembershipConvert:this.membershipClaim && this.membershipConvert,
            ServiceEnquiryId:this.enquiryId,
            AdvisorEmployeeId:this.advisorId,
            BasicRequirement:this.basicRequirement.trim(),
            PromisedAt:promisedAt,
            PickupDrop:this.pickupDrop,
            Remarks:this.remarks.trim(),
            EstimatePublicId:this.mode === 'add' && this.fromEstimate ? this.fromEstimate : null,
            Complaints:this.complaints.map(x => ({ Complaint:x.text.trim() })).filter(x => !!x.Complaint),
            Services:services,
            Parts:parts,
            Checklist:this.checklist.map(x => ({ WorkshopChecklistItemId:x.WorkshopChecklistItemId, ItemName:x.ItemName, Result:x.Result, Note:(x.Note ?? '').trim() }))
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

        // A new job with the default observation alone : the user is
        // asked before the save. Save - the job is saved as it is;
        // Add Observation - back to the observations (owner
        // 2026-11-18; buttons reworded 2026-12-16)
        if (this.simple && this.mode === 'add' && this.defaultObservationId != null
            && this.openObs.length > 0 && this.openObs.every(x => x.WorkshopObservationId === this.defaultObservationId))
        {
            this.confirmDialog.open(
                'Only The Default Observation',
                'Only the default observation is on this job. Save it as it is, or add other observations first.',
                () => this.saveBody(body),
                'Save',
                'Add Observation',
                'primary',
                () =>
                {
                    this.openTab = 'observations';
                    this.cdr.detectChanges();
                });

            this.confirmDialog.plain.set(true);

            return;
        }

        this.saveBody(body);
    }

    private saveBody(body: NonNullable<ReturnType<JobCardsPage['body']>>):
        void
    {
        this.isSaving = true;

        this.progress.show(this.mode === 'edit' ? 'Updating' : 'Saving', 'Saving the job card...');

        this.ws.saveJobCard(this.mode === 'edit' ? this.entityId : '', body).subscribe(
        {
            next:saved =>
                // the bar fills, then the page carries on
                this.progress.finish(() =>
                {
                    this.isSaving = false;
                    const token = jobToken(saved?.WelcomeTokenNo, saved?.JobDate);

                    this.toast.success('Success', `${saved?.JobCardNo ?? 'The job card'} was saved.${token ? ' Serial token ' + token + '.' : ''}`);

                    // the simple page : back to the list, the card waits under Open
                    if (this.simple)
                    {
                        void this.router.navigate([this.mode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
                        return;
                    }

                    if (this.mode === 'add')
                    {
                        // the tokens of the customer print at once
                        if (saved?.WelcomeTokenNo || saved?.DeliveryTokenNo)
                        {
                            if (openJobCardTokensPrint(this.router, saved.PublicId))
                            {
                                this.toast.info('Tokens', 'The browser blocked the print tab : use the Tokens button.');
                            }
                        }

                        // the saved card opens : technicians start from there
                        void this.router.navigate(['../edit', saved.PublicId], { relativeTo:this.route });
                        return;
                    }

                    this.fill(saved);
                    this.cdr.detectChanges();
                }),
            error:error =>
            {
                this.progress.fail();
                this.isSaving = false;
                this.failed(error, 'The job card could not be saved.');
            }
        });
    }

    //===========================================================
    // Status and technician time (a saved card)
    //===========================================================

    statusIcon(status: string): string
    {
        return status === 'Cancelled' ? 'fas fa-ban'
            : status === 'Ready' ? 'fas fa-flag-checkered'
            : status === 'Work Done' ? 'fas fa-check'
            : status === 'Waiting Parts' ? 'fas fa-hourglass-half'
            : status === 'Open' ? 'fas fa-rotate-left'
            : 'fas fa-play';
    }

    //===========================================================
    // Job Card Assignment (stage 2) : the service engineer, the
    // bay and the technicians. An Open card becomes Assigned.
    //===========================================================

    technicianName(id: number): string
    {
        const row = (this.lookups?.Technicians ?? []).find(x => x.Id === id);

        return row ? `${row.Code}  ${row.Name}` : (this.card?.Technicians ?? []).find(x => x.WorkshopTechnicianId === id)?.TechnicianName ?? String(id);
    }

    // Only a technician of the assignment starts work on the card
    get startTechnicianItems(): Option[]
    {
        const assigned = (this.card?.Technicians ?? []).map(x => x.WorkshopTechnicianId);

        return this.technicianItems.filter(x => assigned.includes(Number(x.value)));
    }

    onAssignEngineer(value: any):
        void
    {
        this.assignEngineerId = Number(value) || null;
        this.cdr.detectChanges();
    }

    onAssignBay(value: any):
        void
    {
        this.assignBayId = Number(value) || null;
        this.cdr.detectChanges();
    }

    onAssignNote(value: any):
        void
    {
        this.assignNote = String(value ?? '');
    }

    onAssignTechnician(value: any):
        void
    {
        const id = Number(value) || 0;

        if (id && !this.assignTechnicianIds.includes(id))
        {
            this.assignTechnicianIds = [...this.assignTechnicianIds, id];
        }

        this.assignPick = null;
        this.cdr.detectChanges();
    }

    removeAssignTechnician(id: number):
        void
    {
        this.assignTechnicianIds = this.assignTechnicianIds.filter(x => x !== id);
        this.cdr.detectChanges();
    }

    // The technician becomes the lead (the first of the list)
    leadAssignTechnician(id: number):
        void
    {
        this.assignTechnicianIds = [id, ...this.assignTechnicianIds.filter(x => x !== id)];
        this.cdr.detectChanges();
    }

    saveAssignment():
        void
    {
        if (!this.card || this.isSaving)
        {
            return;
        }

        if (!this.assignEngineerId)
        {
            this.toast.error('Assignment', 'Pick the service engineer.');
            return;
        }

        if (!this.assignBayId)
        {
            this.toast.error('Assignment', 'Pick the bay.');
            return;
        }

        if (this.assignTechnicianIds.length === 0)
        {
            this.toast.error('Assignment', 'Pick the technician (the first is the lead).');
            return;
        }

        this.isSaving = true;

        this.progress.show('Saving', 'Assigning the job card...');

        this.ws.assignJobCard(this.card.PublicId, this.assignEngineerId, this.assignBayId, this.assignTechnicianIds, this.assignNote.trim()).subscribe(
        {
            next:card =>
            {
                this.progress.finish(() =>
                {
                    this.isSaving = false;
                    this.applyState(card);
                    this.toast.success('Assignment', `${card.JobCardNo} is assigned : ${card.BayName}, ${card.TechnicianNames}.`);
                    this.cdr.detectChanges();
                });
            },
            error:error =>
            {
                this.progress.fail();
                this.isSaving = false;
                this.failed(error, 'The job card could not be assigned.');
            }
        });
    }

    changeStatus(status: string):
        void
    {
        if (!this.card || this.isSaving)
        {
            return;
        }

        const note = this.statusNote.trim();

        if (status === 'Cancelled' && !note)
        {
            this.section = 'status';
            this.toast.error('Cancel', 'Write in the note why the job card is cancelled, then press Cancelled again.');
            this.cdr.detectChanges();
            return;
        }

        const run =
            (): void =>
            {
                this.isSaving = true;

                this.ws.changeJobCardStatus(this.card!.PublicId, status, note).subscribe(
                {
                    next:card =>
                    {
                        this.isSaving = false;
                        this.statusNote = '';
                        this.applyState(card);
                        this.toast.success('Status', `${card.JobCardNo} is now ${card.Status}.`);
                        this.cdr.detectChanges();
                    },
                    error:error =>
                    {
                        this.isSaving = false;
                        this.failed(error, 'The status could not be changed.');
                    }
                });
            };

        if (status === 'Cancelled')
        {
            this.confirmDialog.open('Cancel Job Card', `Cancel ${this.card.JobCardNo}?`, run, 'Cancel it', 'Keep', 'danger');
        }
        else
        {
            run();
        }
    }

    onWorkTechnician(value: any):
        void
    {
        this.workTechnicianId = Number(value) || null;
        this.cdr.detectChanges();
    }

    onWorkBay(value: any):
        void
    {
        this.workBayId = Number(value) || null;
        this.cdr.detectChanges();
    }

    startWork():
        void
    {
        if (!this.card || this.isSaving)
        {
            return;
        }

        if (!this.workTechnicianId)
        {
            this.toast.error('Technician Time', 'Choose the technician.');
            return;
        }

        this.isSaving = true;

        // the progress dialog, like every save (owner 2026-12-06)
        this.progress.show('Start Work', 'Starting the work...');

        this.ws.startWork(this.card.PublicId, this.workTechnicianId, this.workBayId, this.workNote.trim()).subscribe(
        {
            next:card =>
                this.progress.finish(() =>
                {
                    this.isSaving = false;
                    this.workTechnicianId = null;
                    this.workNote = '';
                    this.applyState(card);
                    this.toast.success('Technician Time', 'The work has started.');
                    this.cdr.detectChanges();
                }),
            error:error =>
            {
                this.progress.fail();
                this.isSaving = false;
                this.failed(error, 'The work could not be started.');
            }
        });
    }

    stopWork(entry: JobCardWorkEntry):
        void
    {
        if (!this.card || this.isSaving)
        {
            return;
        }

        this.isSaving = true;

        // the progress dialog, like every save (owner 2026-12-06)
        this.progress.show('Stop Work', 'Stopping the work...');

        this.ws.stopWork(this.card.PublicId, entry.JobCardWorkEntryId).subscribe(
        {
            next:card =>
                this.progress.finish(() =>
                {
                    this.isSaving = false;
                    this.applyState(card);
                    this.cdr.detectChanges();
                }),
            error:error =>
            {
                this.progress.fail();
                this.isSaving = false;
                this.failed(error, 'The work could not be stopped.');
            }
        });
    }

    removeWork(entry: JobCardWorkEntry):
        void
    {
        if (!this.card)
        {
            return;
        }

        const card = this.card;

        this.confirmDialog.open(
            'Remove Time Stamp',
            `Remove the time of ${entry.TechnicianName}?`,
            () =>
            {
                // the progress dialog, like every save (owner 2026-12-06)
                this.progress.show('Removing', `Removing the time of ${entry.TechnicianName}...`);

                this.ws.deleteWork(card.PublicId, entry.JobCardWorkEntryId).subscribe(
                {
                    next:result =>
                        this.progress.finish(() =>
                        {
                            this.applyState(result);
                            this.cdr.detectChanges();
                        }),
                    error:error =>
                    {
                        this.progress.fail();
                        this.failed(error, 'The work entry could not be removed.');
                    }
                });
            },
            'Remove',
            'Keep',
            'danger');
    }
}

// The serial token of a job card, with its date : W-017 of 18
// November -> 1118017 (mmdd + serial, no hyphen). The serial starts from 001
// every day, so a bike still in the workshop from another day is
// told apart by the date in front (owner, 2026-11-18).
// The value of a Motor Bike in the list : ours (P) or one we do
// not sell (S)
const BIKE_NOT_FOUND = 'NONE';

function bikeKey(bike: JobCardMotorBike): string
{
    return (bike.ServiceOnly ? 'S' : 'P') + bike.Id;
}

function jobToken(welcomeTokenNo: string | null | undefined, jobDate?: string | null): string
{
    const serial = (welcomeTokenNo ?? '').replace(/^W-/, '');

    const date = (jobDate ?? '').substring(0, 10);

    const day = date.length === 10 ? date.substring(5, 7) + date.substring(8, 10) : '';

    return serial && day ? `${day}${serial}` : serial;
}
