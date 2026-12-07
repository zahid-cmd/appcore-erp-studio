//===============================================================
// Imports
//===============================================================

import { plainBikeName } from '../../../../../../shared/print/customer-name';

import
{
    ChangeDetectorRef,
    Component,
    DestroyRef,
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
    Subscription
}
from 'rxjs';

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
    ControlTabsComponent,
    ControlTab
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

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
    ListTableColumn,
    ListTableRowAction,
    ListTableRowActionEvent
}
from '../../../../../../shared/components/layout/list-table/list-table';

import
{
    PaginationComponent
}
from '../../../../../../shared/components/controls/pagination/pagination';

import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    TextboxComponent
}
from '../../../../../../shared/components/controls/textbox/textbox';

import
{
    DatepickerComponent
}
from '../../../../../../shared/components/controls/datepicker/datepicker';

import
{
    regPayToDate,
    regPayToText
}
from '../../../models/registration-payments.model';

import
{
    ConfirmDialogComponent
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    AppProgressService
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-bar.service';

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

import
{
    formatMoney
}
from '../../../../../../shared/components/accounting/accounting.models';

import
{
    SummaryLineComponent,
    SummaryLineItem
}
from '../../../../../../shared/components/layout/summary-line/summary-line';

import
{
    REGISTRATION_STAGE_NAMES,
    RegistrationProfileRow,
    RegistrationProfileStage
}
from '../../../models/registration-profiles.model';

import
{
    RegistrationProfilesService
}
from '../../../services/registration-profiles.service';

import
{
    DeliveryAcknowledgementsService
}
from '../../../services/delivery-acknowledgements.service';


import
{
    CkdStatusDialogComponent
}
from '../../../../shared/ckd-status-dialog/ckd-status-dialog';
//===============================================================
// Table rows (display values added)
//===============================================================

type ProfileRow =
    RegistrationProfileRow
    &
    {
        ProfileDateText:string;
        AmountText:string;
        AmountTitle:string;
        CostText:string;
        SurplusText:string;
        StatusText:string;
        DaysText:string;
        // CKD documents : Yes / No and its dot
        CkdText:string;
        CkdDot:string;
    };


//===============================================================
// Registration Profiles (Registration Management > Registration
// Processing). Hand-written page, NO Code Synchronization.
//
// One row per chassis the dealer registers (made by a posted
// Sales Invoice - MB with a registration). Tabs by status, branch
// filter, search; the eye opens the profile's full page view. A profile Submitted
// To BRTA is marked Registration Completed by its row button (a
// small pop-up : the number and date BRTA gave); the payments are on Registration Payments, the
// delivery is the Deliver row button (and its take back) : the
// page Delivery Acknowledgements is removed (owner 2026-11-23).
//===============================================================

@Component(
{
    selector:'registration-profiles-list',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        SearchDropdownComponent,
        SummaryLineComponent,
        TextboxComponent,
        DatepickerComponent,
        CkdStatusDialogComponent,
        ConfirmDialogComponent,
        ToastComponent
    ],

    templateUrl:'./registration-profiles-list.html',

    styleUrl:'./registration-profiles-list.css'
})

export class RegistrationProfilesList
    implements OnInit
{
    private readonly service =
        inject(RegistrationProfilesService);

    private readonly deliveries =
        inject(DeliveryAcknowledgementsService);

    private readonly toast =
        inject(ToastService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly progress =
        inject(AppProgressService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    private readonly destroyRef =
        inject(DestroyRef);

    private request?:
        Subscription;

    //===========================================================
    // State
    //===========================================================

    rows:
        ProfileRow[] =
        [];

    stages:
        RegistrationProfileStage[] =
        [];

    filteredRows:
        ProfileRow[] =
        [];

    pagedRows:
        ProfileRow[] =
        [];

    loading:
        boolean =
        false;

    loadFailed:
        boolean =
        false;

    searchText:
        string =
        '';

    selectedTab:
        string =
        'all';

    branchId:
        number =
        0;

    branchItems:
        { label:string; value:number }[] =
        [{ label:'All Branches', value:0 }];

    currentPage:
        number =
        1;

    pageSize:
        number =
        10;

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
        rowHeight:32,
        headerHeight:36,
        footerHeight:56
    };

    readonly columns:
        ListTableColumn[] =
    [
        // balanced widths, one scheme for every list
        { header:'#', field:'serial', type:'serial', width:'52px', align:'center' },
        // two lines per row : the date under the profile, the phone
        // under the customer, the colour under the model, the engine /
        // motor number under the chassis
        { header:'Profile No / Date', field:'ProfileNo', width:'240px', align:'left', sortable:true, subField:'ProfileDateText' },
        { header:'Customer', field:'CustomerName', align:'left', sortable:true, subField:'CustomerSub' },
        { header:'Model', field:'ModelName', width:'225px', align:'left', sortable:true, priority:2, subField:'ColorName' },
        { header:'Chassis / Engine No', field:'ChassisNo', width:'190px', align:'left', sortable:true, subField:'EngineNo' },
        { header:'CKD', field:'CkdText', width:'64px', align:'left', sortable:true, link:true, linkTitle:'Click to change the CKD documents status : Yes / No' },
        // hover : the registration type (no column of its own)
        { header:'Amount', field:'AmountText', width:'105px', align:'right', sortable:true, titleField:'AmountTitle' },
        { header:'Days', field:'DaysText', width:'56px', align:'center', sortable:true, priority:3 },
        { header:'Status', field:'StatusText', type:'status', width:'150px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'150px', align:'center' }
    ];

    // Row buttons : Registration Completed (a profile Submitted To
    // BRTA), and taking it back (a completed one)
    readonly rowActions:
        ListTableRowAction[] =
    [
        {
            key:'ckd',
            icon:'fas fa-file-shield',
            title:'CKD documents : Yes / No',
            visible:(row: any) => row?.Status !== 'Cancelled'
        },
        {
            key:'complete',
            icon:'fas fa-circle-check',
            title:'Registration Completed : type the number and date BRTA gave',
            tone:'primary',
            visible:(row: any) => row?.Status === 'SubmittedToBrta'
        },
        {
            key:'deliver',
            icon:'fas fa-handshake',
            title:'Deliver : hand over the Registration Acknowledgement Slip',
            tone:'primary',
            visible:(row: any) => row?.Status === 'RegistrationCompleted'
        },
        {
            key:'undo',
            icon:'fas fa-rotate-left',
            title:'Back to Submitted To BRTA (takes the Registration No off)',
            visible:(row: any) => row?.Status === 'RegistrationCompleted'
        },
        {
            key:'undeliver',
            icon:'fas fa-rotate-left',
            title:'Take the delivery back (back to Registration Completed)',
            visible:(row: any) => row?.Status === 'Delivered'
        }
    ];

    // The profile of the Registration Completed pop-up (null = closed)
    doneRow:
        ProfileRow | null =
        null;

    // CKD documents of a profile's chassis (the pop-up; null = closed)
    ckdRow:
        ProfileRow | null =
        null;

    // A click on the CKD cell opens the same pop-up as the button
    onCellClick
    (
        event:
            { field:string; row:any }
    ):
        void
    {
        if (event?.field !== 'CkdText' || event.row?.Status === 'Cancelled')
        {
            return;
        }

        this.ckdRow = event.row;
        this.cdr.detectChanges();
    }

    closeCkd():
        void
    {
        this.ckdRow = null;
        this.cdr.detectChanges();
    }

    onCkdSaved
    (
        status:
            string
    ):
        void
    {
        const row =
            this.ckdRow;

        this.ckdRow = null;

        this.toast.success('CKD Documents', `Chassis ${row?.ChassisNo ?? ''} : CKD documents ${status}.`);

        this.refresh();
    }

    onRowAction
    (
        event:
            ListTableRowActionEvent
    ):
        void
    {
        const row =
            this.rows.find(x => x.RegistrationProfileId === Number(event.row?.RegistrationProfileId)) ?? null;

        if
        (
            !row
        )
        {
            return;
        }

        if (event.key === 'ckd')
        {
            this.ckdRow = row;
            this.cdr.detectChanges();
            return;
        }

        if
        (
            event.key === 'complete'
        )
        {
            this.doneNo =
                '';

            this.doneDate =
                regPayToText(new Date());

            this.doneRow =
                row;

            this.cdr.detectChanges();
        }
        else if
        (
            event.key === 'deliver'
        )
        {
            // (the customer, unless a nominee receives it)
            this.giveBy =
                'Customer';

            this.giveName =
                row.CustomerName;

            this.givePhone =
                row.CustomerPhone;

            this.giveDate =
                regPayToText(new Date());

            this.giveRemarks =
                '';

            this.giveRow =
                row;

            this.cdr.detectChanges();
        }
        else if
        (
            event.key === 'undo'
        )
        {
            this.undoCompleted(row);
        }
        else if
        (
            event.key === 'undeliver'
        )
        {
            this.undoDelivered(row);
        }
    }

    //-----------------------------------------------------------
    // Deliver (a Registration Completed profile) : the Registration
    // Acknowledgement Slip is handed over. Saves a Delivery
    // Acknowledgement (its page lists, prints and cancels them).
    //-----------------------------------------------------------

    giveRow:
        ProfileRow | null =
        null;

    giveDate:
        string =
        regPayToText(new Date());

    // Customer, or a nominee (as on Bike Deliveries)
    giveBy:
        'Customer' | 'Nominee' =
        'Customer';

    setGiveBy
    (
        value:
            'Customer' | 'Nominee'
    ):
        void
    {
        this.giveBy =
            value;

        this.giveName =
            value === 'Customer' ? (this.giveRow?.CustomerName ?? '') : '';

        this.givePhone =
            value === 'Customer' ? (this.giveRow?.CustomerPhone ?? '') : '';

        this.cdr.detectChanges();
    }

    giveName:
        string =
        '';

    givePhone:
        string =
        '';

    giveRemarks:
        string =
        '';

    onGiveDate
    (
        date:
            Date | null
    ):
        void
    {
        this.giveDate =
            regPayToText(date);
    }

    onGiveName
    (
        value:
            any
    ):
        void
    {
        this.giveName =
            String(value ?? '');
    }

    onGivePhone
    (
        value:
            any
    ):
        void
    {
        // (digits only, as on Bike Deliveries)
        this.givePhone =
            String(value ?? '').replace(/[^0-9]/g, '').substring(0, 11);

        this.cdr.detectChanges();
    }

    onGiveRemarks
    (
        value:
            any
    ):
        void
    {
        this.giveRemarks =
            String(value ?? '');
    }

    closeGive():
        void
    {
        this.giveRow =
            null;

        this.cdr.detectChanges();
    }

    saveDelivery():
        void
    {
        const row =
            this.giveRow;

        if
        (
            !row || this.stepSaving
        )
        {
            return;
        }

        if
        (
            !this.giveDate
        )
        {
            this.toast.error('Registration Profile', 'Delivery Date is required.');
            return;
        }

        if
        (
            row.RegistrationDate && this.giveDate < row.RegistrationDate
        )
        {
            this.toast.error('Registration Profile', `Delivery Date cannot be before the Registration Date (${this.dateText(row.RegistrationDate)}).`);
            return;
        }

        if
        (
            this.giveBy === 'Nominee'
        )
        {
            if
            (
                !this.giveName.trim()
            )
            {
                this.toast.error('Registration Profile', 'Write the nominee\'s name.');
                return;
            }

            if
            (
                !/^01[0-9]{9}$/.test(this.givePhone)
            )
            {
                this.toast.error('Registration Profile', 'The nominee\'s phone must be 11 digits starting 01.');
                return;
            }
        }

        this.stepSaving =
            true;

        // progress bar while it saves (owner 2026-12-08)
        this.progress.show('Saving', 'Saving the delivery...', false);

        this.deliveries
            .create(
            {
                RegistrationProfileId:row.RegistrationProfileId,
                DeliveryDate:this.giveDate,
                ReceivedBy:this.giveBy,
                ReceivedByName:this.giveName.trim(),
                ReceivedByPhone:this.givePhone.trim(),
                Remarks:this.giveRemarks.trim()
            })
            .subscribe
            ({
                next:
                    saved =>
                        this.progress.finish(
                            () =>
                            {
                                this.giveRow =
                                    null;

                                this.stepDone(`${row.ProfileNo} : Delivered (${saved.Code}). Print it from the profile's view (the eye).`);
                            }),

                error:
                    error =>
                    {
                        this.progress.fail();

                        this.stepFailed(error, 'The delivery could not be saved.');
                    }
            });
    }

    closeDone():
        void
    {
        this.doneRow =
            null;

        this.cdr.detectChanges();
    }

    //===========================================================
    // Tabs (status with counts)
    //===========================================================

    get tabs():
        ControlTab[]
    {
        const count =
            (key: string) =>
                this.branchRows.filter(x => x.Status === key).length;

        return [
            { id:'all', label:`All (${this.branchRows.length})` },
            ...Object.keys(REGISTRATION_STAGE_NAMES)
                .map(key => ({ id:key, label:`${this.stageName(key)} (${count(key)})` }))
        ];
    }

    //===========================================================
    // Summary Line (the branch's profiles; cached, so the binding
    // keeps its reference). Gives the page the same full-height
    // layout as the other list pages.
    //===========================================================

    private summaryCache:
        { key:string; items:SummaryLineItem[] } =
        { key:'', items:[] };

    get summaryItems():
        SummaryLineItem[]
    {
        const rows =
            this.branchRows;

        const live =
            rows.filter(x => x.Status !== 'Cancelled');

        const open =
            live.filter(x => x.Status !== 'Delivered');

        const sum =
            (pick: (x: ProfileRow) => number) =>
                live.reduce((total, x) => total + (Number(pick(x)) || 0), 0);

        const v: string[] =
        [
            String(rows.length),
            String(open.length),
            String(open.filter(x => x.Overdue).length),
            formatMoney(sum(x => x.Amount))
        ];

        const key =
            v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Profiles', value:v[0] },
                    { label:'In progress', value:v[1], share:false, icon:'fas fa-hourglass-half' },
                    { label:'Overdue', value:v[2], share:false, icon:'fas fa-triangle-exclamation', tone:'warn' },
                    { label:'Amount', value:v[3], share:false, icon:'fas fa-coins' }
                ]
            };
        }

        return this.summaryCache.items;
    }

    get totalRecords():
        number
    {
        return this.filteredRows.length;
    }

    private get branchRows():
        ProfileRow[]
    {
        return this.branchId > 0
            ? this.rows.filter(x => x.BranchId === this.branchId)
            : this.rows;
    }

    stageName
    (
        key:
            string
    ):
        string
    {
        return this.stages.find(x => x.StageKey === key)?.StageName
            || REGISTRATION_STAGE_NAMES[key]
            || key;
    }

    money
    (
        value:
            number
    ):
        string
    {
        return formatMoney(Number(value) || 0);
    }

    dateText
    (
        value:
            string
    ):
        string
    {
        if
        (
            !/^\d{4}-\d{2}-\d{2}/.test(value || '')
        )
        {
            return value || '-';
        }

        const months =
            ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        return `${value.substring(8, 10)}-${months[Number(value.substring(5, 7)) - 1]}-${value.substring(0, 4)}`;
    }

    //===========================================================
    // Load
    //===========================================================

    ngOnInit():
        void
    {
        this.load();
    }

    refresh():
        void
    {
        this.load();
    }

    private load():
        void
    {
        this.request?.unsubscribe();

        this.loading =
            true;

        this.loadFailed =
            false;

        this.cdr.detectChanges();

        this.request =
            this.service
                .getList(0)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe
                ({
                    next:
                        result =>
                        {
                            this.loading =
                                false;

                            this.stages =
                                result.Stages;

                            this.rows =
                                result.Rows.map(x => this.toRow(x));

                            const branches =
                                new Map<number, string>();

                            this.rows.forEach(x => branches.set(x.BranchId, x.BranchName || `Branch ${x.BranchId}`));

                            this.branchItems =
                            [
                                { label:'All Branches', value:0 },
                                ...Array.from(branches.entries())
                                    .sort((a, b) => a[1].localeCompare(b[1]))
                                    .map(([value, label]) => ({ label, value }))
                            ];

                            this.applyFilters();
                        },

                    error:
                        error =>
                        {
                            this.loading =
                                false;

                            this.loadFailed =
                                true;

                            this.rows =
                                [];

                            this.applyFilters();

                            this.toast.error(
                                'Load Failed',
                                error?.error?.message
                                ||
                                (typeof error?.error === 'string' ? error.error : '')
                                ||
                                'The registration profiles could not be loaded.'
                            );
                        }
                });
    }

    private toRow
    (
        x:
            RegistrationProfileRow
    ):
        ProfileRow
    {
        const open =
            x.Status !== 'Delivered'
            &&
            x.Status !== 'Cancelled';

        return {
            ...x,
            ModelName:plainBikeName(x.ModelName),
            ProfileDateText:this.dateText(x.ProfileDate),
            AmountText:formatMoney(x.Amount),
            AmountTitle:x.RegistrationTypeName ? `Registration type : ${x.RegistrationTypeName}` : '',
            CostText:formatMoney(x.TotalCost),
            SurplusText:formatMoney(x.Surplus),
            StatusText:x.Status === 'RegistrationCompleted' ? 'Reg Completed' : this.stageName(x.Status),
            DaysText:open ? `${x.DaysInStatus}${x.Overdue ? ' !' : ''}` : '-'
            ,CkdText:x.CkdStatus === 'Yes' ? 'Yes' : 'No',
            CkdDot:x.CkdStatus === 'Yes' ? '#059669' : '#be123c'
        };
    }

    //===========================================================
    // Filters, paging, sort
    //===========================================================

    private applyFilters():
        void
    {
        const text =
            this.searchText.trim().toLowerCase();

        this.filteredRows =
            this.branchRows
                .filter(x => this.selectedTab === 'all' || x.Status === this.selectedTab)
                .filter
                (
                    x =>
                        !text
                        ||
                        [x.ProfileNo, x.CustomerName, x.CustomerPhone, x.CustomerCode, x.ChassisNo, x.EngineNo, x.ModelName, x.SalesInvoiceNo, x.CustomerFileNo, x.RegistrationTypeName]
                            .some(value => String(value ?? '').toLowerCase().includes(text))
                );

        const pages =
            Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));

        if
        (
            this.currentPage > pages
        )
        {
            this.currentPage =
                pages;
        }

        this.paginate();
    }

    private paginate():
        void
    {
        const start =
            (this.currentPage - 1) * this.pageSize;

        this.pagedRows =
            this.filteredRows.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onTabChange
    (
        tab:
            string
    ):
        void
    {
        this.selectedTab =
            tab;

        this.currentPage =
            1;

        this.applyFilters();
    }

    onSearch
    (
        text:
            string
    ):
        void
    {
        this.searchText =
            text ?? '';

        this.currentPage =
            1;

        this.applyFilters();
    }

    onBranchChange
    (
        value:
            any
    ):
        void
    {
        this.branchId =
            Number(value) || 0;

        this.currentPage =
            1;

        this.applyFilters();
    }

    onPageChange
    (
        page:
            number
    ):
        void
    {
        this.currentPage =
            page;

        this.paginate();
    }

    onPageSizeChange
    (
        size:
            number
    ):
        void
    {
        this.pageSize =
            size;

        this.currentPage =
            1;

        this.paginate();
    }

    onSort
    (
        event:
        {
            field:string;
            direction:'asc' | 'desc';
        }
    ):
        void
    {
        const raw:
            Record<string, string> =
        {
            ProfileDateText:'ProfileDate',
            AmountText:'Amount',
            CostText:'TotalCost',
            SurplusText:'Surplus',
            DaysText:'DaysInStatus'
        };

        const field =
            raw[event.field] ?? event.field;

        const direction =
            event.direction === 'asc' ? 1 : -1;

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

    //-----------------------------------------------------------
    // Registration Completed (a profile Submitted To BRTA) : the
    // number and date BRTA gave. Taken back until Delivered.
    //-----------------------------------------------------------

    doneNo:
        string =
        '';

    doneDate:
        string =
        regPayToText(new Date());

    stepSaving:
        boolean =
        false;

    readonly asDate =
        regPayToDate;

    onDoneNo
    (
        value:
            any
    ):
        void
    {
        this.doneNo =
            String(value ?? '');
    }

    onDoneDate
    (
        date:
            Date | null
    ):
        void
    {
        this.doneDate =
            regPayToText(date);
    }

    private stepDone
    (
        message:
            string
    ):
        void
    {
        this.stepSaving =
            false;

        this.doneRow =
            null;

        this.toast.success('Registration Profile', message);

        this.load();
    }

    private stepFailed
    (
        error:
            any,
        fallback:
            string
    ):
        void
    {
        this.stepSaving =
            false;

        this.toast.error('Registration Profile', error?.error?.message || fallback);

        this.cdr.detectChanges();
    }

    markCompleted():
        void
    {
        const row =
            this.doneRow;

        if
        (
            !row || this.stepSaving
        )
        {
            return;
        }

        if
        (
            !this.doneNo.trim()
        )
        {
            this.toast.error('Registration Profile', 'Type the Registration No BRTA gave.');
            return;
        }

        if
        (
            !this.doneDate
        )
        {
            this.toast.error('Registration Profile', 'Registration Date is required.');
            return;
        }

        this.stepSaving =
            true;

        // progress bar while it saves (owner 2026-12-08)
        this.progress.show('Saving', 'Saving the Registration No...', false);

        this.service
            .complete(row.PublicId, { RegistrationNo:this.doneNo.trim(), RegistrationDate:this.doneDate, Remarks:'' })
            .subscribe
            ({
                next:
                    () =>
                        this.progress.finish(
                            () => this.stepDone(`${row.ProfileNo} : Registration Completed (${this.doneNo.trim()}).`)),

                error:
                    error =>
                    {
                        this.progress.fail();

                        this.stepFailed(error, 'The registration could not be marked completed.');
                    }
            });
    }

    undoCompleted
    (
        row:
            ProfileRow
    ):
        void
    {
        if
        (
            this.stepSaving
        )
        {
            return;
        }

        this.confirmDialog.open(
            'Registration Profile',
            `${row.ProfileNo} : take Registration Completed back? Registration No ${row.RegistrationNo} is removed and the profile goes back to Submitted To BRTA.`,
            () => this.undoNow(row),
            'Take Back',
            'Cancel',
            'primary');
    }

    private undoNow
    (
        row:
            ProfileRow
    ):
        void
    {
        if
        (
            this.stepSaving
        )
        {
            return;
        }

        this.stepSaving =
            true;

        this.service
            .undoComplete(row.PublicId)
            .subscribe
            ({
                next:
                    () => this.stepDone(`${row.ProfileNo} : back to Submitted To BRTA.`),

                error:
                    error => this.stepFailed(error, 'The completion could not be taken back.')
            });
    }

    //-----------------------------------------------------------
    // Delivered : taken back (the acknowledgement is cancelled, the
    // profile goes back to Registration Completed). It was on the
    // page Delivery Acknowledgements, which is removed.
    //-----------------------------------------------------------

    undoDelivered
    (
        row:
            ProfileRow
    ):
        void
    {
        if
        (
            this.stepSaving
        )
        {
            return;
        }

        this.confirmDialog.open(
            'Registration Profile',
            `${row.ProfileNo} : take the delivery back? Its Delivery Acknowledgement is cancelled and the profile goes back to Registration Completed.`,
            () => this.undoDeliveredNow(row),
            'Take Back',
            'Cancel',
            'primary');
    }

    private undoDeliveredNow
    (
        row:
            ProfileRow
    ):
        void
    {
        if
        (
            this.stepSaving
        )
        {
            return;
        }

        this.stepSaving =
            true;

        // (the acknowledgement of the profile, then its cancel)
        this.service
            .getDetail(row.PublicId)
            .subscribe
            ({
                next:
                    detail =>
                    {
                        if
                        (
                            !detail.Delivery
                        )
                        {
                            this.stepFailed(null, 'The delivery of this profile was not found. Refresh the list.');

                            return;
                        }

                        this.deliveries
                            .cancel(detail.Delivery.PublicId, 'Taken back on Registration Profiles')
                            .subscribe
                            ({
                                next:
                                    () => this.stepDone(`${row.ProfileNo} : back to Registration Completed.`),

                                error:
                                    error => this.stepFailed(error, 'The delivery could not be taken back.')
                            });
                    },

                error:
                    error => this.stepFailed(error, 'The delivery could not be taken back.')
            });
    }

    //===========================================================
    // View : the profile's full page (sale, processing, delivery)
    //===========================================================

    openView
    (
        row:
            any
    ):
        void
    {
        const found =
            this.rows.find(x => x.RegistrationProfileId === Number(row?.RegistrationProfileId));

        if
        (
            found
        )
        {
            void this.router.navigate(['../view', found.PublicId], { relativeTo:this.route });
        }
    }
}
