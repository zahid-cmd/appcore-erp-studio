//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    OnDestroy,
    ChangeDetectorRef,
    inject
}
from '@angular/core';

import
{
    MODULE_KEYS,
    ModuleSwitchService
}
from '../../../../../../core/shell/module-switch.service';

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
    FormsModule
}
from '@angular/forms';

import
{
    HttpErrorResponse
}
from '@angular/common/http';

import
{
    Observable,
    defer,
    of,
    timer,
    throwError
}
from 'rxjs';

import
{
    catchError,
    delayWhen,
    map,
    switchMap
}
from 'rxjs/operators';

//===============================================================
// Shared Components
//===============================================================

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
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../../shared/components/layout/page-canvas/page-canvas';



//===============================================================
// Form Controls
//===============================================================

import
{
    TextboxComponent
}
from '../../../../../../shared/components/controls/textbox/textbox';

import
{
    TextareaComponent
}
from '../../../../../../shared/components/controls/textarea/textarea';

import
{
    DropdownComponent
}
from '../../../../../../shared/components/controls/dropdown/dropdown';

import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    DatepickerComponent
}
from '../../../../../../shared/components/controls/datepicker/datepicker';


import
{
    WorkspaceArtComponent
}
from '../../../../../../shared/components/layout/workspace-art/workspace-art';

import
{
    StepTabsComponent
}
from '../../../../../../shared/components/layout/step-tabs/step-tabs';

import
{
    StepNavComponent
}
from '../../../../../../shared/components/layout/step-nav/step-nav';

import
{
    ToggleSwitchComponent
}
from '../../../../../../shared/components/controls/toggle-switch/toggle-switch';

import
{
    NotePadComponent
}
from '../../../../../../shared/components/controls/note-pad/note-pad';

import
{
    LogoStudioComponent
}
from '../../../../../../shared/components/controls/logo-studio/logo-studio';

//===============================================================
// Utilities
//===============================================================

import
{
    ToastComponent
}
from '../../../../../../shared/components/utilities/toast/toast';

import
{
    ToastService
}
from '../../../../../../shared/components/utilities/toast/toast.service';

import
{
    ConfirmDialogService
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    ConfirmDialogComponent
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ProgressDialogComponent
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

//===============================================================
// Models & Services
//===============================================================

import
{
    Customer,
    CreateCustomer,
    UpdateCustomer,
    CustomerType,
    CustomerProfilesDefaults,
    CustomerLocationOption
}
from '../../../models/customer-profiles.model';

import
{
    CustomerProfilesService
}
from '../../../services/customer-profiles.service';

//===============================================================
// Date Helpers (plain dates "YYYY-MM-DD", no time zone)
//===============================================================

// "1990-05-17" -> local Date, '' / invalid -> null
function isoToDate
(
    value:
        string
):
    Date | null
{
    const match =
        /^(\d{4})-(\d{2})-(\d{2})$/.exec(
            (value ?? '').trim()
        );

    if
    (
        !match
    )
    {
        return null;
    }

    const date =
        new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3])
        );

    return isNaN(date.getTime())
        ? null
        : date;
}

// local Date from app-datepicker -> "1990-05-17", else ''
function dateToIso
(
    value:
        Date | null | undefined
):
    string
{
    if
    (
        !(value instanceof Date)
        ||
        isNaN(value.getTime())
    )
    {
        return '';
    }

    return [
        value.getFullYear(),
        String(value.getMonth() + 1).padStart(2, '0'),
        String(value.getDate()).padStart(2, '0')
    ].join('-');
}

//===============================================================
// One tab's draft (add mode : Inbound and Outside are separate)
//===============================================================

interface CustomerDraft
{
    entity:
        Customer;

    creditLimitText:
        string;

    dateOfBirthValue:
        Date | null;

    photoFile:
        File | null;

    photoPreview:
        string;

    localPreviewUrl:
        string;

    permanentEdited:
        boolean;

    registrationEdited:
        boolean;
}

//===============================================================
// Component
//===============================================================

import { SalesEnquiriesService } from '../../../../../enquiry-management/enquiry-profiles/services/sales-enquiries.service';

import { LocationsService } from '../../../../general-settings/services/locations.service';

import { LocationDivisionOption } from '../../../../general-settings/models/locations.model';

import { FormModalComponent } from '../../../../../../shared/components/utilities/form-modal/form-modal';

@Component(
{
    selector:'customer-profiles-form',

    standalone:true,

    imports:
    [
        CommonModule,
        FormsModule,

        //=======================================================
        // Layout
        //=======================================================

        PageHeaderComponent,
        PageToolbarComponent,
        CommandCenterComponent,
        ControlTabsComponent,
        PageCanvasComponent,
        WorkspaceArtComponent,
        StepTabsComponent,
        StepNavComponent,

        //=======================================================
        // Form Controls
        //=======================================================

        TextboxComponent,
        TextareaComponent,
        DropdownComponent,
        SearchDropdownComponent,
        DatepickerComponent,
        ToggleSwitchComponent,
        NotePadComponent,
        LogoStudioComponent,

        //=======================================================
        // Utilities
        //=======================================================

        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        FormModalComponent
    ],

    templateUrl:'./customer-profiles-form.html',

    styleUrls:
    [
        './customer-profiles-form.css'
    ]
})

//===============================================================
// Customer Profiles Form
//===============================================================

export class CustomerProfilesForm
implements OnInit, OnDestroy
{
    private readonly moduleSwitch =
        inject(ModuleSwitchService);

    // Registration Management on for this company
    get registrationOn():
        boolean
    {
        return this.moduleSwitch.isOn(MODULE_KEYS.registration);
    }

    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly customerProfilesService =
        inject(CustomerProfilesService);

    // the enquirer's Location (Enquiry Driven Customer Setup)
    private readonly salesEnquiries =
        inject(SalesEnquiriesService);

    // Location came from the Sales Enquiry : shown, not changed here
    enquiryLocationLocked =
        false;

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly toast =
        inject(ToastService);

    private readonly progressDialog =
        inject(ProgressDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly locationsService =
        inject(LocationsService);

    //===========================================================
    // Progress Configuration
    //===========================================================

    private readonly minimumSaveDurationMs:
        number =
        2000;

    private readonly progressCeiling:
        number =
        90;

    private readonly progressEaseFactor:
        number =
        0.05;

    private readonly progressIntervalMs:
        number =
        100;

    private readonly progressCompleteHoldMs:
        number =
        600;

    //===========================================================
    // Progress State
    //===========================================================

    private progressTimer:
        ReturnType<typeof setInterval> | null =
        null;

    private progressValue:
        number =
        0;

    isSaving:
        boolean =
        false;

    //===========================================================
    // Mode
    //===========================================================

    mode:
        'add' | 'edit' | 'view' =
        'add';

    // Public Id from the link (edit / view); '' in Add mode
    entityId:
        string =
        '';


    //===========================================================
    // Page Header
    //===========================================================

    pageTitle:
        string =
        'Customer Profiles';

    //===========================================================
    // Customer Type Tabs
    //
    // Add  : both tabs; the list opens the form on its tab.
    // Edit : an Outside customer may switch to Inbound
    //        (conversion); an Inbound customer stays Inbound.
    // View : the saved type only.
    //===========================================================

    selectedTab:
        string =
        'inbound';

    // Type as saved (edit / view)
    // The saved customer is tagged Walk-in (the tag can be
    // cleared here, never set)
    savedWalkIn:
        boolean =
        false;

    private savedType:
        CustomerType =
        'Inbound';

    get tabs():
        ControlTab[]
    {
        const inbound:
            ControlTab =
        {
            id:'inbound',
            label:'Inbound Customer'
        };

        const outside:
            ControlTab =
        {
            id:'outside',
            label:'Outside Customer'
        };

        if
        (
            this.isAddMode
        )
        {
            // ?lockType=1 (opened from a job card) : the type of
            // ?type= only, the other tab is not offered
            if (this.route.snapshot.queryParamMap.get('lockType') === '1')
            {
                return this.resolveAddType() === 'Outside'
                    ? [outside]
                    : [inbound];
            }

            return [inbound, outside];
        }

        if
        (
            this.isEditMode
            &&
            this.savedType === 'Outside'
        )
        {
            return [outside, inbound];
        }

        return this.savedType === 'Outside'
            ? [outside]
            : [inbound];
    }

    get isInbound():
        boolean
    {
        return this.entity.CustomerType === 'Inbound';
    }

    //===========================================================
    // Inbound Form Pages
    //
    // Inbound customers have 8 sections on two pages of 4
    // (Next / Back in the page toolbar). Outside customers keep
    // the single page of 4 sections.
    //===========================================================

    formPage:
        1 | 2 | 3 =
        1;

    //===========================================================
    // Workspace layout (2026-11-16) : Inbound has three steps,
    // Outside two (light step tabs + Back / Next), no scrolling
    //===========================================================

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

    private readonly inboundSteps =
    [
        { id:'p1', label:'Customer & Contact' },
        { id:'p2', label:'Addresses & Accounts' },
        { id:'p3', label:'Photo & Remarks' }
    ];

    private readonly outsideSteps =
    [
        { id:'p1', label:'Customer & Contact' },
        { id:'p2', label:'Accounts, Photo & Remarks' }
    ];

    get formSteps():
        { id:string; label:string }[]
    {
        return this.isInbound
            ? this.inboundSteps
            : this.outsideSteps;
    }

    get currentStep():
        string
    {
        return 'p' + this.formPage;
    }

    onStepChange
    (
        stepId:
            string
    ):
        void
    {
        this.formPage =
            stepId === 'p3'
                ? 3
                : stepId === 'p2'
                    ? 2
                    : 1;

        this.cdr.detectChanges();
    }

    get showPager():
        boolean
    {
        return this.isInbound;
    }

    nextPage():
        void
    {
        this.formPage =
            2;

        this.cdr.detectChanges();
    }

    previousPage():
        void
    {
        this.formPage =
            1;

        this.cdr.detectChanges();
    }

    // Edit of an Outside customer switched to Inbound
    get isConverting():
        boolean
    {
        return this.isEditMode
            &&
            this.savedType === 'Outside'
            &&
            this.entity.CustomerType === 'Inbound';
    }

    onTabChange
    (
        tabId:
            string
    ):
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        const type:
            CustomerType =
            tabId === 'outside'
                ? 'Outside'
                : 'Inbound';

        if
        (
            this.isEditMode
            &&
            this.savedType === 'Inbound'
            &&
            type === 'Outside'
        )
        {
            this.selectedTab =
                'inbound';

            return;
        }

        //=======================================================
        // Add : Inbound and Outside are two separate drafts.
        // What is typed on one tab never shows on the other;
        // coming back to a tab shows its own draft again.
        //=======================================================

        if
        (
            this.isAddMode
            &&
            type !== this.entity.CustomerType
        )
        {
            this.switchDraft(
                type
            );

            this.selectedTab =
                tabId;

            this.formPage =
                1;

            this.applyCodePreview();

            this.onValueChange();

            return;
        }

        // Edit : Outside -> Inbound is a conversion of the same
        // customer, so its data is kept
        this.selectedTab =
            tabId;

        this.entity.CustomerType =
            type;

        this.formPage =
            1;

        this.applyCodePreview();

        this.onValueChange();
    }

    //===========================================================
    // Separate drafts per Customer Type (add mode)
    //===========================================================

    private drafts:
        Partial<Record<CustomerType, CustomerDraft>> =
        {};

    private switchDraft
    (
        type:
            CustomerType
    ):
        void
    {
        // keep what was typed on the current tab
        this.drafts[this.entity.CustomerType] =
        {
            entity:
                { ...this.entity },

            creditLimitText:
                this.creditLimitText,

            dateOfBirthValue:
                this.dateOfBirthValue,

            photoFile:
                this.photoFile,

            photoPreview:
                this.photoPreview,

            localPreviewUrl:
                this.localPreviewUrl,

            permanentEdited:
                this.permanentEdited,

            registrationEdited:
                this.registrationEdited
        };

        const draft =
            this.drafts[type];

        if
        (
            draft
        )
        {
            this.entity =
                { ...draft.entity };

            this.creditLimitText =
                draft.creditLimitText;

            this.dateOfBirthValue =
                draft.dateOfBirthValue;

            this.photoFile =
                draft.photoFile;

            this.photoPreview =
                draft.photoPreview;

            this.localPreviewUrl =
                draft.localPreviewUrl;

            this.permanentEdited =
                draft.permanentEdited;

            this.registrationEdited =
                draft.registrationEdited;

            return;
        }

        // first visit of this tab : a blank form of that type
        this.entity =
            this.createEmptyEntity(
                type
            );

        this.syncHelpers();

        this.resetAddressFollow();

        // the other draft's photo preview URL stays alive in its
        // draft; this tab starts without a photo
        this.photoFile =
            null;

        this.photoRemoved =
            false;

        this.photoPreview =
            '';

        this.localPreviewUrl =
            '';
    }

    // Drop both drafts (new form, clear, saved)
    private clearDrafts():
        void
    {
        for
        (
            const draft
            of Object.values(this.drafts)
        )
        {
            if
            (
                draft?.localPreviewUrl
                &&
                draft.localPreviewUrl !== this.localPreviewUrl
            )
            {
                URL.revokeObjectURL(
                    draft.localPreviewUrl
                );
            }
        }

        this.drafts =
            {};
    }

    //===========================================================
    // Dropdown Items
    //===========================================================

    locationItems:
        any[]
        =
        [];

    statusItems:
        any[]
        =
        [
            {
                label:'Active',
                value:true
            },
            {
                label:'Inactive',
                value:false
            }
        ];

    //===========================================================
    // Defaults (next codes, ledger sub group, locations)
    //===========================================================

    private defaults:
        CustomerProfilesDefaults | null =
        null;

    private locations:
        CustomerLocationOption[] =
        [];

    // Saved location (kept in the list even when inactive)
    private savedLocationId:
        number | null =
        null;

    //===========================================================
    // Entity
    //===========================================================

    entity:
        Customer
        =
        this.createEmptyEntity();

    // Typed text of the credit limit ("5000.00")
    creditLimitText:
        string =
        '';

    // Date of Birth for the datepicker
    dateOfBirthValue:
        Date | null =
        null;

    //===========================================================
    // Customer Photo
    //
    // photoFile    : newly picked file, uploaded after save
    // photoRemoved : the saved photo should be deleted on save
    // photoPreview : what the Image Hub shows
    //===========================================================

    private readonly PHOTO_TYPES:
        string[] =
        ['image/jpeg', 'image/png'];

    private readonly PHOTO_MAX_BYTES:
        number =
        2 * 1024 * 1024;

    photoFile:
        File | null =
        null;

    photoRemoved:
        boolean =
        false;

    photoPreview:
        string =
        '';

    private localPreviewUrl:
        string =
        '';

    private photoError:
        string =
        '';

    //===========================================================
    // Form State
    //===========================================================

    private originalEntity:
        string =
        '';

    hasChanges:
        boolean =
        false;

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        this.initializeMode();

        this.loadDefaults();
    }

    //===========================================================
    // Destroy
    //===========================================================

    ngOnDestroy():
        void
    {
        this.clearProgressTimer();

        this.clearDrafts();

        this.releaseLocalPreview();

        if
        (
            this.isSaving
        )
        {
            this.progressDialog.close();
        }
    }

    //===========================================================
    // Create Empty Entity
    //===========================================================

    private createEmptyEntity
    (
        type:
            CustomerType = 'Inbound'
    ):
        Customer
    {
        return {
            CustomerId:0,
            PublicId:'',
            CustomerType:type,
            CustomerCode:'',
            PreviousCode:'',
            CustomerName:'',
            DisplayName:'',
            FatherName:'',
            MotherName:'',
            Gender:'',
            DateOfBirth:'',
            PhotoPath:'',
            Phone1:'',
            Phone2:'',
            Email:'',
            NidNo:'',
            DrivingLicenseNo:'',
            PresentAddress:'',
            PermanentAddress:'',
            RegistrationAddress:'',
            LocationId:null,
            ReceivableLedgerCode:'',
            ReceivableLedgerName:'',
            CreditLimit:0,
            StopSaleOnDue:false,
            Remarks:'',
            IsActive:true,
            IsWalkIn:false,
            IsCorporate:false,
            TinNo:'',
            BinNo:'',
            ContactPersonName:'',
            ContactPersonNid:''
        };
    }

    //===========================================================
    // Initialize Mode
    //===========================================================

    private initializeMode():
        void
    {
        const url =
            this.router.url.toLowerCase();

        if
        (
            url.includes('/view/')
        )
        {
            this.mode =
                'view';
        }
        else if
        (
            url.includes('/edit/')
        )
        {
            this.mode =
                'edit';
        }
        else
        {
            this.mode =
                'add';
        }

        const id =
            this.resolveEntityId();

        if
        (
            id
        )
        {
            this.entityId =
                id;

            this.loadEntity();

            return;
        }

        this.initializeEntity();
    }

    //===========================================================
    // Resolve Entity Id
    //===========================================================

    // The customer's Public Id (uuid) from the link, or ''
    private resolveEntityId():
        string
    {
        let currentRoute:
            ActivatedRoute | null =
            this.route;

        while
        (
            currentRoute
        )
        {
            const id =
                String(
                    currentRoute.snapshot.paramMap.get('id')
                    ??
                    ''
                ).trim();

            if
            (
                id
            )
            {
                return id;
            }

            currentRoute =
                currentRoute.parent;
        }

        return '';
    }

    // ?category=Individual / Corporate (Sales Invoices - MB tab) :
    // the Customer Category of a new Inbound customer, locked;
    // null = free choice
    get lockedCategory():
        boolean | null
    {
        if (!this.isAddMode)
        {
            return null;
        }

        const category =
            String(
                this.route.snapshot.queryParamMap.get('category')
                ??
                ''
            ).toLowerCase();

        return category === 'corporate'
            ? true
            : category === 'individual'
                ? false
                : null;
    }

    // ?type=Outside from the list's Add (default Inbound)
    private resolveAddType():
        CustomerType
    {
        const type =
            String(
                this.route.snapshot.queryParamMap.get('type')
                ??
                ''
            ).toLowerCase();

        return type === 'outside'
            ? 'Outside'
            : 'Inbound';
    }

    //===========================================================
    // Initialize Entity (Add mode)
    //===========================================================

    // type : the tab to start on (Clear keeps the current tab)
    private initializeEntity
    (
        startType?:
            CustomerType
    ):
        void
    {
        const type =
            startType
            ??
            this.resolveAddType();

        this.clearDrafts();

        this.entity =
            this.createEmptyEntity(
                type
            );

        this.savedType =
            type;
        // ?phone= from a sale page (first open only, not Clear)
        if (!startType)
        {
            const phone =
                this.digitsOnly(
                    this.route.snapshot.queryParamMap.get('phone') ?? '',
                    11
                );

            if (/^01[0-9]{9}$/.test(phone))
            {
                this.entity.Phone1 =
                    phone;

                // ?name= : the enquirer of a Sales Enquiry who
                // becomes the customer (Sales Invoices - MB)
                const name =
                    String(this.route.snapshot.queryParamMap.get('name') ?? '').trim().substring(0, 150);

                if (name)
                {
                    this.entity.CustomerName =
                        name;
                
                    // the Location given on the enquiry comes too, and
                    // stays as it is (owner 2026-12-03)
                    this.salesEnquiries
                        .lookupEnquirer(phone)
                        .subscribe
                        ({
                            next:
                                found =>
                                {
                                    const locationId =
                                        Number(found?.LocationId ?? 0);

                                    if (locationId > 0 && !this.entity.LocationId)
                                    {
                                        this.entity.LocationId =
                                            locationId;

                                        this.enquiryLocationLocked =
                                            true;

                                        this.cdr.detectChanges();
                                    }
                                },

                            error:
                                () =>
                                {
                                    // the Location is picked by hand then
                                }
                        });
                }

                this.refreshDisplayName();
            }
        }

        // ?category= from the Individual / Corporate tab of Sales
        // Invoices - MB : preset and locked (Inbound only)
        if (type === 'Inbound' && this.lockedCategory !== null)
        {
            this.entity.IsCorporate =
                this.lockedCategory;
        }

        this.selectedTab =
            type === 'Outside'
                ? 'outside'
                : 'inbound';

        this.savedLocationId =
            null;

        this.formPage =
            1;

        this.syncHelpers();

        this.resetAddressFollow();

        this.applyCodePreview();

        this.resetPhotoState(
            ''
        );

        this.buildLocationItems();

        this.setInitialFormState();
    }

    //===========================================================
    // Load Defaults
    //===========================================================

    private loadDefaults():
        void
    {
        this.customerProfilesService
            .getDefaults()
            .subscribe
            ({
                next:
                (
                    response:
                        CustomerProfilesDefaults
                ):
                    void =>
                {
                    this.defaults =
                        response;

                    this.locations =
                        response.Locations ?? [];

                    this.buildLocationItems();

                    if
                    (
                        response.ReceivableSubGroupMessage
                    )
                    {
                        this.toast.error(
                            'Receivable Sub Group',
                            response.ReceivableSubGroupMessage
                        );
                    }

                    const touched =
                        this.hasChanges;

                    this.applyCodePreview();

                    if
                    (
                        this.isAddMode
                        &&
                        !touched
                    )
                    {
                        this.setInitialFormState();

                        return;
                    }

                    this.checkForChanges();

                    this.cdr.detectChanges();
                },

                error:
                (
                    error:
                        unknown
                ):
                    void =>
                {
                    console.error(
                        'Load Customer Profiles Defaults Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        this.extractErrorMessage(
                            error,
                            'Failed to load customer defaults.'
                        )
                    );

                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Code / Ledger Preview
    //
    // Add : next CIB / COS code and next ledger code.
    // Converting (Outside -> Inbound) : the next CIB code; the
    // ledger stays. Otherwise the saved values never change.
    //===========================================================

    private savedCode:
        string =
        '';

    private applyCodePreview():
        void
    {
        if
        (
            this.isAddMode
        )
        {
            this.entity.CustomerCode =
                this.isInbound
                    ? this.defaults?.NextInboundCode ?? ''
                    : this.defaults?.NextOutsideCode ?? '';

            this.entity.ReceivableLedgerCode =
                this.defaults?.NextLedgerCode ?? '';
        }
        else if
        (
            this.isEditMode
        )
        {
            if
            (
                this.isConverting
            )
            {
                this.entity.CustomerCode =
                    this.defaults?.NextInboundCode ?? '';

                this.entity.PreviousCode =
                    this.savedCode;
            }
            else if
            (
                this.savedType === 'Outside'
            )
            {
                this.entity.CustomerCode =
                    this.savedCode;

                this.entity.PreviousCode =
                    '';
            }
        }

        this.refreshDisplayName();
    }

    //===========================================================
    // Locations (active ones; the saved one kept even if inactive)
    //===========================================================

    private buildLocationItems():
        void
    {
        this.locationItems =
            this.locations
                .filter
                (
                    item =>
                        item.IsActive
                        ||
                        Number(item.LocationId) ===
                        Number(this.savedLocationId)
                )
                .map
                (
                    item =>
                    ({
                        label:
                            item.IsActive
                                ? item.DisplayName
                                : `${item.DisplayName} (inactive)`,

                        value:
                            Number(item.LocationId)
                    })
                );

        this.cdr.detectChanges();
    }

    //===========================================================
    // New Location (owner 2026-12-03, as on Sales Enquiries) : the
    // area is not in the list, it is added in a small pop-up
    // (Settings > General Settings > Locations) and picked at once
    //===========================================================
    get locLocked():
        boolean
    {
        return this.isViewMode
            || this.isSaving
            || (this.enquiryLocationLocked && !!this.entity.LocationId);
    }

    private locErrorText(error: any, fallback: string): string
    {
        const body =
            error?.error;

        const text =
            typeof body === 'string'
                ? body
                : (body?.message ?? body?.Message ?? body?.title ?? '');

        return String(text || '').trim() || fallback;
    }

    locOpen = false;

    locBusy = false;

    locError = '';

    locName = '';

    locDivision = '';

    locDistrict = '';

    locPostal = '';

    private locDivisions:
        LocationDivisionOption[] = [];

    locDivisionItems:
        any[] = [];

    locDistrictItems:
        any[] = [];


    // the last text typed in the Location search
    private locTyped = '';

    onLocationSearch(value: string): void
    {
        if
        (
            String(value ?? '').trim()
        )
        {
            this.locTyped = String(value);
        }
    }


    openNewLocation
    (
        asked?:
            string
    ):
        void
    {
        // from the New Location row in the list : what was typed
        const fromList =
            typeof asked === 'string' && !!asked.trim();

        if
        (
            fromList
        )
        {
            this.locTyped = String(asked);
        }

        if
        (
            this.locLocked
        )
        {
            return;
        }

        this.locOpen = true;

        this.locBusy = false;

        this.locError = '';

        // what was typed in the Location search and matched no
        // area : carried here, every word with a capital
        const typed =
            this.locTyped.trim().replace(/\s+/g, ' ');

        this.locName =
            typed && (fromList || !this.locationItems.some(x => String(x.label).toLowerCase().includes(typed.toLowerCase())))
                ? typed.replace(/(^|\s)(\S)/g, (_m, space, letter) => space + letter.toUpperCase()).substring(0, 100)
                : '';

        this.locPostal = '';

        if
        (
            this.locDivisions.length === 0
        )
        {
            this.locationsService
                .getDefaults()
                .subscribe
                ({
                    next:
                        d =>
                        {
                            this.locDivisions = d.Divisions ?? [];

                            this.locDivisionItems =
                                this.locDivisions.map(x => ({ label:x.Division, value:x.Division }));

                            this.fillLocDistricts();

                            this.cdr.detectChanges();
                        },

                    error:
                        error =>
                        {
                            this.locError =
                                this.locErrorText(error, 'The divisions could not be loaded.');

                            this.cdr.detectChanges();
                        }
                });
        }

        this.cdr.detectChanges();
    }


    closeNewLocation():
        void
    {
        if
        (
            this.locBusy
        )
        {
            return;
        }

        this.locOpen = false;

        this.cdr.detectChanges();
    }


    // Every district (owner 2026-12-03 : District first, the
    // Division follows it)
    private fillLocDistricts():
        void
    {
        const districts =
            this.locDivisions
                .flatMap(x => x.Districts ?? [])
                .filter((x, i, all) => all.indexOf(x) === i)
                .sort((a, b) => a.localeCompare(b));

        this.locDistrictItems =
            districts.map(x => ({ label:x, value:x }));

        if
        (
            !districts.includes(this.locDistrict)
        )
        {
            this.locDistrict = '';

            this.locDivision = '';
        }
    }


    onLocName(value: string | number): void { this.locName = String(value ?? ''); }

    // Saved locations that look like what is being typed (owner
    // 2026-12-07) : one is picked here instead of saving the same
    // area a second time with a small change
    get locMatches():
        any[]
    {
        const flat =
            (text: unknown): string =>
                String(text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

        const typed =
            flat(this.locName);

        if (typed.length < 2)
        {
            return [];
        }

        const words =
            this.locName.toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length >= 2);

        const start =
            typed.length >= 4 ? typed.substring(0, 4) : '';

        return (this.locationItems as any[])
            .filter
            (
                x =>
                {
                    const label =
                        flat(x.label);

                    return label.includes(typed)
                        || (words.length > 0 && words.every(w => label.includes(w)))
                        || (!!start && label.includes(start));
                }
            )
            .slice(0, 8);
    }


    // an area that is saved already : picked, the pop-up closes
    pickLocMatch(item: any): void
    {
        if (this.locBusy)
        {
            return;
        }

        this.locOpen = false;

        this.onLocationChange(item?.value);

        this.locTyped = '';

        this.cdr.detectChanges();
    }

    onLocPostal(value: string | number): void { this.locPostal = String(value ?? '').replace(/\D/g, ''); }

    onLocDistrict(value: any): void
    {
        this.locDistrict = String(value ?? '');

        this.locDivision =
            this.locDivisions.find(x => (x.Districts ?? []).includes(this.locDistrict))?.Division ?? '';

        this.cdr.detectChanges();
    }


    saveNewLocation():
        void
    {
        if
        (
            this.locBusy
        )
        {
            return;
        }

        const name =
            this.locName.trim();

        this.locError =
            !name
                ? 'Location Name is required.'
                : !this.locDistrict
                    ? 'Choose the District.'
                    : !this.locDivision
                        ? 'No Division is set for this District.'
                        : '';

        if
        (
            this.locError
        )
        {
            this.cdr.detectChanges();

            return;
        }

        this.locBusy = true;

        this.cdr.detectChanges();

        const failed =
            (error: unknown): void =>
            {
                this.locBusy = false;

                this.locError =
                    this.locErrorText(error, 'The location could not be saved.');

                this.cdr.detectChanges();
            };

        this.locationsService
            .create(
            {
                LocationCode:'',
                LocationName:name,
                DisplayName:'',
                Division:this.locDivision,
                District:this.locDistrict,
                PostalCode:this.locPostal.trim(),
                Remarks:'',
                IsActive:true
            })
            .subscribe
            ({
                next:
                    publicId =>
                    {
                        // its id, then it is picked
                        this.locationsService
                            .getById(String(publicId))
                            .subscribe
                            ({
                                next:
                                    saved =>
                                    {
                                        this.locBusy = false;

                                        this.locOpen = false;

                                        this.locations =
                                        [
                                            ...this.locations.filter(x => Number(x.LocationId) !== Number(saved.LocationId)),
                                            {
                                                LocationId:Number(saved.LocationId),
                                                DisplayName:saved.DisplayName || saved.LocationName,
                                                IsActive:true
                                            }
                                        ];

                                        this.buildLocationItems();

                                        this.entity.LocationId = Number(saved.LocationId);

                                        this.locTyped = '';

                                        this.onValueChange();

                                        this.toast.success(
                                            'New Location',
                                            `Location ${saved.DisplayName || saved.LocationName} added.`);

                                        this.cdr.detectChanges();
                                    },

                                error:failed
                            });
                    },

                error:failed
            });
    }


    // A dropdown may emit the value or the whole { label, value } item
    private unwrapValue
    (
        value:
            any
    ):
        any
    {
        return value !== null
            &&
            typeof value === 'object'
            &&
            'value' in value
                ? value.value
                : value;
    }

    onLocationChange
    (
        value?:
            any
    ):
        void
    {
        const id =
            Number(this.unwrapValue(value) ?? 0);

        this.entity.LocationId =
            id > 0
                ? id
                : null;

        this.onValueChange();
    }

    //===========================================================
    // Display Name : "<Customer Name> - <Phone 1>"
    //===========================================================

    private cleanText
    (
        value:
            string
    ):
        string
    {
        return (value ?? '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    private refreshDisplayName():
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        const name =
            this.cleanText(
                this.entity.CustomerName
            );

        this.entity.DisplayName =
            name && this.entity.Phone1
                ? `${name} - ${this.entity.Phone1}`
                : name;

        this.entity.ReceivableLedgerName =
            this.entity.DisplayName;
    }

    //===========================================================
    // CAPITAL LETTERS
    //
    // Customer Name, Father's / Mother's Name and the three
    // addresses are kept in capital letters as they are typed
    // (Inbound and Outside). The Display Name and the ledger name
    // follow the Customer Name.
    //===========================================================

    private toUpper
    (
        value:
            string
    ):
        string
    {
        return (value ?? '').toUpperCase();
    }

    onUpperCaseChange
    (
        field:
            'FatherName' | 'MotherName' | 'ContactPersonName' | 'PresentAddress' | 'PermanentAddress' | 'RegistrationAddress'
    ):
        void
    {
        const upper =
            this.toUpper(
                this.entity[field]
            );

        if
        (
            upper !==
            this.entity[field]
        )
        {
            this.cdr.detectChanges();

            this.entity[field] =
                upper;
        }

        if
        (
            field === 'PresentAddress'
        )
        {
            this.followPresentAddress();
        }
        else if
        (
            field === 'PermanentAddress'
            ||
            field === 'RegistrationAddress'
        )
        {
            this.markAddressEdited(
                field
            );
        }

        this.onValueChange();
    }

    //===========================================================
    // Address Follow
    //
    // Typing the Present Address fills the Permanent and the
    // Registration Address with the same text. Both stay
    // editable : once the user types something different in one,
    // that one stops following. Clearing it, or making it equal
    // to the Present Address again, makes it follow again.
    //===========================================================

    private permanentEdited:
        boolean =
        false;

    private registrationEdited:
        boolean =
        false;

    private followPresentAddress():
        void
    {
        const present =
            this.entity.PresentAddress ?? '';

        if
        (
            !this.permanentEdited
        )
        {
            this.entity.PermanentAddress =
                present;
        }

        if
        (
            !this.registrationEdited
        )
        {
            this.entity.RegistrationAddress =
                present;
        }
    }

    private markAddressEdited
    (
        field:
            'PermanentAddress' | 'RegistrationAddress'
    ):
        void
    {
        const value =
            this.entity[field] ?? '';

        const edited =
            value.trim() !== ''
            &&
            value !== (this.entity.PresentAddress ?? '');

        if
        (
            field === 'PermanentAddress'
        )
        {
            this.permanentEdited =
                edited;
        }
        else
        {
            this.registrationEdited =
                edited;
        }
    }

    // New customer : both follow. Saved customer : an address that
    // differs from the Present Address is kept as the user's own.
    private resetAddressFollow():
        void
    {
        const present =
            this.entity.PresentAddress ?? '';

        this.permanentEdited =
            !!this.entity.PermanentAddress
            &&
            this.entity.PermanentAddress !== present;

        this.registrationEdited =
            !!this.entity.RegistrationAddress
            &&
            this.entity.RegistrationAddress !== present;
    }

    onCustomerNameChange():
        void
    {
        const upper =
            this.toUpper(
                this.entity.CustomerName
            );

        if
        (
            upper !==
            this.entity.CustomerName
        )
        {
            this.cdr.detectChanges();

            this.entity.CustomerName =
                upper;
        }

        this.refreshDisplayName();

        this.onValueChange();
    }

    //===========================================================
    // Digits-only inputs (phones, NID)
    //
    // Anything that is not a digit is dropped as it is typed, and
    // the length is capped.
    //===========================================================

    private digitsOnly
    (
        value:
            any,
        maxLength:
            number
    ):
        string
    {
        return String(value ?? '')
            .replace(/[^0-9]/g, '')
            .slice(0, maxLength);
    }

    onPhone1Change
    (
        value:
            any
    ):
        void
    {
        this.entity.Phone1 =
            String(value ?? '');

        this.cdr.detectChanges();

        // set again so the box drops what was refused
        this.entity.Phone1 =
            this.digitsOnly(value, 11);

        this.refreshDisplayName();

        this.onValueChange();
    }

    onPhone2Change
    (
        value:
            any
    ):
        void
    {
        this.entity.Phone2 =
            String(value ?? '');

        this.cdr.detectChanges();

        this.entity.Phone2 =
            this.digitsOnly(value, 11);

        this.onValueChange();
    }

    //===========================================================
    // Corporate / Institution (Inbound only) : TIN / BIN in place
    // of NID, Date of Birth and the parents' names
    //===========================================================

    //===========================================================
    // Bike sale (2026-11-24) : ?bikeSale=1 when a sale page sent
    // the user here; the fields an Inbound customer must hold
    // (the server : BikeSaleCustomerRules)
    //===========================================================

    get bikeSaleMode():
        boolean
    {
        return this.route.snapshot.queryParamMap.get('bikeSale') === '1';
    }

    get bikeSaleGaps():
        string[]
    {
        if (!this.isInbound)
        {
            return [];
        }

        const e =
            this.entity;

        const empty =
            (value: string | null | undefined): boolean =>
                !String(value ?? '').trim();

        const gaps:
            string[] =
            [];

        if (e.IsCorporate)
        {
            if (empty(e.ContactPersonName)) gaps.push('Contact Person');
            if (empty(e.ContactPersonNid)) gaps.push('Contact Person NID');
        }
        else
        {
            if (empty(e.FatherName)) gaps.push('Father\'s Name');
            if (empty(e.MotherName)) gaps.push('Mother\'s Name');
            if (empty(e.Gender)) gaps.push('Sex');
            if (empty(e.NidNo)) gaps.push('NID No');
            if (empty(e.DateOfBirth)) gaps.push('Date of Birth');
        }

        if (empty(e.PresentAddress)) gaps.push('Present Address');
        if (empty(e.RegistrationAddress)) gaps.push('Registration Address');
        if (!e.LocationId) gaps.push('Location');

        return gaps;
    }

    // Sex (2026-11-24) : printed on BRTA Form-17 and the Owner's
    // Particulars sheet
    readonly genderItems:
        any[]
        =
        [
            { label:'Male', value:'Male' },
            { label:'Female', value:'Female' },
            { label:'Third Gender', value:'Third Gender' }
        ];

    readonly categoryItems:
        any[]
        =
        [
            {
                label:'Individual',
                value:false
            },
            {
                label:'Corporate / Institution',
                value:true
            }
        ];

    onCategoryChange
    (
        value:
            any
    ):
        void
    {
        this.entity.IsCorporate =
            value === true || value === 'true';

        this.onValueChange();
    }

    onTinChange
    (
        value:
            any
    ):
        void
    {
        this.entity.TinNo =
            String(value ?? '');

        this.cdr.detectChanges();

        this.entity.TinNo =
            this.digitsOnly(value, 12);

        this.onValueChange();
    }

    onBinChange
    (
        value:
            any
    ):
        void
    {
        this.entity.BinNo =
            String(value ?? '');

        this.cdr.detectChanges();

        this.entity.BinNo =
            this.digitsOnly(value, 13);

        this.onValueChange();
    }

    get tinWarning():
        string
    {
        const tin =
            this.entity.TinNo ?? '';

        return tin && tin.length !== 12
            ? `TIN No must be 12 digits (${tin.length} entered).`
            : '';
    }

    get binWarning():
        string
    {
        const bin =
            this.entity.BinNo ?? '';

        return bin && bin.length !== 9 && bin.length !== 13
            ? `BIN No must be 9 or 13 digits (${bin.length} entered).`
            : '';
    }

    // Corporate : the contact person's NID (optional, not unique)
    onContactNidChange
    (
        value:
            any
    ):
        void
    {
        this.entity.ContactPersonNid =
            String(value ?? '');

        this.cdr.detectChanges();

        this.entity.ContactPersonNid =
            this.digitsOnly(value, 17);

        this.onValueChange();
    }

    get contactNidWarning():
        string
    {
        const nid =
            this.entity.ContactPersonNid ?? '';

        return nid
            &&
            ![10, 13, 17].includes(nid.length)
                ? `Contact Person NID must be 10, 13 or 17 digits (${nid.length} entered).`
                : '';
    }

    onNidChange
    (
        value:
            any
    ):
        void
    {
        this.entity.NidNo =
            String(value ?? '');

        this.cdr.detectChanges();

        this.entity.NidNo =
            this.digitsOnly(value, 17);

        this.onValueChange();
    }

    //===========================================================
    // Phone Warnings ('' when fine)
    //===========================================================

    private phoneProblem
    (
        phone:
            string,
        label:
            string,
        required:
            boolean
    ):
        string
    {
        const value =
            phone ?? '';

        if
        (
            !value
        )
        {
            return required
                ? `${label} is required.`
                : '';
        }

        if
        (
            value.length < 11
        )
        {
            return `${label} must be 11 digits (${value.length} entered).`;
        }

        if
        (
            !value.startsWith('01')
        )
        {
            return `${label} must start with 01 (e.g. 01711223344).`;
        }

        return '';
    }

    // Shown under the box once something is typed
    get phone1Warning():
        string
    {
        return this.entity.Phone1
            ? this.phoneProblem(this.entity.Phone1, 'Phone 1', true)
            : '';
    }

    get phone2Warning():
        string
    {
        return this.phoneProblem(this.entity.Phone2, 'Phone 2', false);
    }

    get nidWarning():
        string
    {
        const nid =
            this.entity.NidNo ?? '';

        return nid
            &&
            ![10, 13, 17].includes(nid.length)
                ? `NID No must be 10, 13 or 17 digits (${nid.length} entered).`
                : '';
    }

    //===========================================================
    // Credit Limit (typed as text) / Date of Birth
    //===========================================================

    private syncHelpers():
        void
    {
        // Always shown, 0.00 by default (0 = cash only)
        this.creditLimitText =
            Number(this.entity.CreditLimit ?? 0).toFixed(2);

        this.dateOfBirthValue =
            isoToDate(
                this.entity.DateOfBirth
            );
    }

    onCreditLimitChange
    (
        value:
            any
    ):
        void
    {
        this.creditLimitText =
            String(value ?? '');

        const text =
            this.creditLimitText
                .replace(/,/g, '')
                .trim();

        // Required : empty is invalid (-1), 0 = cash only
        this.entity.CreditLimit =
            /^\d+(\.\d{0,2})?$/.test(text)
                ? Number(text)
                : -1;

        this.onValueChange();
    }

    onDateOfBirthChange
    (
        value:
            Date | null
    ):
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        this.entity.DateOfBirth =
            dateToIso(
                value
            );

        this.onValueChange();
    }

    //===========================================================
    // Customer Photo : Picked / Removed (Image Hub)
    //===========================================================

    onPhotoChange
    (
        file:
            File | null
    ):
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        if
        (
            !file
        )
        {
            this.releaseLocalPreview();

            this.photoFile =
                null;

            // Only a saved photo needs deleting on the server
            this.photoRemoved =
                !!this.entity.PhotoPath;

            this.photoPreview =
                '';

            this.onValueChange();

            return;
        }

        if
        (
            !this.PHOTO_TYPES.includes(
                file.type
            )
        )
        {
            this.toast.error(
                'Validation',
                'Customer Photo must be a JPG or PNG file.'
            );

            this.cdr.detectChanges();

            return;
        }

        if
        (
            file.size >
            this.PHOTO_MAX_BYTES
        )
        {
            this.toast.error(
                'Validation',
                'Customer Photo cannot be larger than 2 MB.'
            );

            this.cdr.detectChanges();

            return;
        }

        this.releaseLocalPreview();

        this.localPreviewUrl =
            URL.createObjectURL(
                file
            );

        this.photoFile =
            file;

        this.photoRemoved =
            false;

        this.photoPreview =
            this.localPreviewUrl;

        this.onValueChange();
    }

    private resetPhotoState
    (
        savedPath:
            string
    ):
        void
    {
        this.releaseLocalPreview();

        this.photoFile =
            null;

        this.photoRemoved =
            false;

        this.photoPreview =
            this.customerProfilesService.getImageUrl(
                savedPath
            );
    }

    private releaseLocalPreview():
        void
    {
        if
        (
            this.localPreviewUrl
        )
        {
            URL.revokeObjectURL(
                this.localPreviewUrl
            );

            this.localPreviewUrl =
                '';
        }
    }

    //===========================================================
    // Customer Photo : Save After The Customer Is Saved
    //
    // New file -> upload. Removed -> delete. Otherwise nothing.
    // Emits false when the photo step failed; the customer itself
    // is already saved, so that never fails the save.
    //===========================================================

    private savePhoto
    (
        publicId:
            string
    ):
        Observable<boolean>
    {
        let step:
            Observable<unknown> =
            of(undefined);

        if
        (
            this.photoFile
            &&
            publicId
        )
        {
            step =
                this.customerProfilesService.uploadPhoto(
                    publicId,
                    this.photoFile
                );
        }
        else if
        (
            this.photoRemoved
            &&
            publicId
        )
        {
            step =
                this.customerProfilesService.deletePhoto(
                    publicId
                );
        }

        return step.pipe(
            map(
                (): boolean =>
                    true
            ),

            catchError(
                error =>
                {
                    console.error(
                        'Customer Photo Error',
                        error
                    );

                    this.photoError =
                        this.extractErrorMessage(
                            error,
                            'The photo could not be saved.'
                        );

                    return of(
                        false
                    );
                }
            )
        );
    }

    private notifySaved
    (
        verb:
            string,
        photoSaved:
            boolean
    ):
        void
    {
        if
        (
            photoSaved
        )
        {
            this.toast.success(
                'Success',
                `Customer ${verb} successfully.`
            );

            return;
        }

        this.toast.error(
            'Customer Photo Not Saved',
            `The customer was ${verb}, but the photo could not be saved. ${this.photoError}`
        );
    }

    //===========================================================
    // Set Initial Form State
    //===========================================================

    private setInitialFormState():
        void
    {
        this.originalEntity =
            JSON.stringify(
                this.entity
            );

        this.hasChanges =
            false;

        this.cdr.detectChanges();
    }

    //===========================================================
    // Load Entity
    //===========================================================

    private loadEntity():
        void
    {
        this.customerProfilesService
            .getById(
                this.entityId
            )
            .subscribe
            ({
                next:
                (
                    response:
                        Customer
                ): void =>
                {
                    const { LocationName, ...customer } =
                        response;

                    this.entity =
                        customer;

                    this.savedType =
                        this.entity.CustomerType;

                    this.savedWalkIn =
                        !!this.entity.IsWalkIn;

                    this.savedCode =
                        this.entity.CustomerCode;

                    this.selectedTab =
                        this.savedType === 'Outside'
                            ? 'outside'
                            : 'inbound';

                    this.savedLocationId =
                        this.entity.LocationId;

                    this.formPage =
                        1;

                    this.syncHelpers();

                    this.resetAddressFollow();

                    this.resetPhotoState(
                        this.entity.PhotoPath
                    );

                    this.buildLocationItems();

                    this.setInitialFormState();

                    // From a bike sale (?bikeSale=1) : an Outside
                    // customer opens on the Inbound tab (conversion)
                    if (this.bikeSaleMode && this.savedType === 'Outside' && this.isEditMode)
                    {
                        this.onTabChange(
                            'inbound'
                        );
                    }

                    this.cdr.detectChanges();
                },

                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    console.error(
                        'Load Customer Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        'Failed to load Customer.'
                    );

                    this.hasChanges =
                        false;

                    this.onBackToList();
                }
            });
    }

    //===========================================================
    // Track Changes
    //===========================================================

    checkForChanges():
        void
    {
        this.hasChanges =
            JSON.stringify(
                this.entity
            )
            !==
            this.originalEntity
            ||
            this.photoFile !== null
            ||
            this.photoRemoved;
    }

    //===========================================================
    // Save
    //===========================================================

    onSave():
        void
    {
        if
        (
            this.isViewMode
            ||
            this.isSaving
        )
        {
            return;
        }

        //=======================================================
        // Validation (the server checks the same again)
        //=======================================================

        const inbound =
            this.isInbound;

        // page : where the field is on the Inbound form (1 or 2)
        const checks:
            {
                failed:
                    boolean;
                message:
                    string;
                page?:
                    1 | 2;
            }[] =
        [
            {
                failed:
                    !this.cleanText(this.entity.CustomerName),
                message:
                    'Customer Name is required.'
            },
            {
                failed:
                    !!this.phoneProblem(this.entity.Phone1, 'Phone 1', true),
                message:
                    this.phoneProblem(this.entity.Phone1, 'Phone 1', true)
            },
            {
                failed:
                    !!this.phone2Warning,
                message:
                    this.phone2Warning
            },
            {
                failed:
                    !!this.entity.Phone2
                    &&
                    this.entity.Phone2 === this.entity.Phone1,
                message:
                    'Phone 2 cannot be the same as Phone 1.'
            },
            {
                failed:
                    !!this.entity.Email?.trim()
                    &&
                    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.entity.Email.trim()),
                message:
                    'Email is not valid.'
            },
            {
                failed:
                    inbound
                    &&
                    this.entity.IsCorporate
                    &&
                    !!this.tinWarning,
                message:
                    this.tinWarning
            },
            {
                failed:
                    inbound
                    &&
                    this.entity.IsCorporate
                    &&
                    !!this.binWarning,
                message:
                    this.binWarning
            },
            {
                failed:
                    inbound
                    &&
                    !this.entity.IsCorporate
                    &&
                    !this.entity.NidNo,
                message:
                    'NID No is required for Inbound customers.',
                page:
                    1
            },
            // 2026-11-24 : what BRTA Form-17 and a bike sale need
            ...this.bikeSaleGaps
                .filter(gap => gap !== 'NID No')
                .map(gap => ({
                    failed:
                        true,
                    message:
                        `${gap} is required for Inbound customers.`,
                    page:
                        (gap === 'Present Address' || gap === 'Registration Address' || gap === 'Location'
                            ? 2
                            : 1) as 1 | 2
                })),
            {
                failed:
                    inbound
                    &&
                    !this.entity.IsCorporate
                    &&
                    !!this.nidWarning,
                message:
                    this.nidWarning,
                page:
                    1
            },
            {
                failed:
                    inbound
                    &&
                    this.entity.IsCorporate
                    &&
                    !!this.contactNidWarning,
                message:
                    this.contactNidWarning,
                page:
                    1
            },
            {
                failed:
                    inbound
                    &&
                    !this.cleanText(this.entity.PresentAddress),
                message:
                    'Present Address is required for Inbound customers.',
                page:
                    2
            },
            {
                failed:
                    !this.creditLimitText.trim(),
                message:
                    'Credit Limit is required (0 = cash only).',
                page:
                    2
            },
            {
                failed:
                    this.entity.CreditLimit < 0,
                message:
                    'Credit Limit must be an amount of 0 or more (e.g. 0, 5000 or 5000.50).',
                page:
                    2
            },
            {
                failed:
                    !!this.defaults?.ReceivableSubGroupMessage,
                message:
                    this.defaults?.ReceivableSubGroupMessage ?? ''
            }
        ];

        const failed =
            checks.find(
                check =>
                    check.failed
            );

        if
        (
            failed
        )
        {
            // Show the page that holds the field (Inbound)
            if
            (
                inbound
            )
            {
                this.formPage =
                    failed.page ?? 1;

                this.cdr.detectChanges();
            }

            this.toast.error(
                'Validation',
                failed.message
            );

            return;
        }

        if
        (
            this.isAddMode
        )
        {
            this.saveCreate();

            return;
        }

        if
        (
            this.isConverting
        )
        {
            this.confirmDialog.open(
                'Convert to Inbound Customer',
                `${this.cleanText(this.entity.CustomerName)} will become an Inbound customer with a new CIB code. ` +
                `The old code ${this.savedCode} is kept as Previous Code and the ledger stays the same. Continue?`,
                () =>
                {
                    setTimeout(
                        () =>
                            this.saveUpdate()
                    );
                },
                'Convert',
                'Cancel',
                'primary'
            );

            return;
        }

        this.saveUpdate();
    }

    //===========================================================
    // Build Payload
    //===========================================================

    private buildPayload():
        CreateCustomer
    {
        const inbound =
            this.isInbound;

        // Corporate / Institution : no personal identity
        const corporate =
            inbound
            &&
            this.entity.IsCorporate;

        const person =
            inbound
            &&
            !corporate;

        return {
            CustomerType:
                this.entity.CustomerType,

            CustomerCode:
                this.entity.CustomerCode,

            PreviousCode:
                this.entity.PreviousCode,

            CustomerName:
                this.cleanText(this.entity.CustomerName),

            DisplayName:
                this.entity.DisplayName,

            FatherName:
                person ? this.cleanText(this.entity.FatherName) : '',

            MotherName:
                person ? this.cleanText(this.entity.MotherName) : '',

            // Sex : an Inbound individual or an Outside customer, never
            // a Corporate / Institution
            Gender:
                corporate ? '' : (this.entity.Gender ?? ''),

            DateOfBirth:
                person ? this.entity.DateOfBirth : '',

            PhotoPath:
                this.entity.PhotoPath,

            Phone1:
                this.entity.Phone1,

            Phone2:
                this.entity.Phone2,

            Email:
                this.entity.Email?.trim() ?? '',

            NidNo:
                person ? this.entity.NidNo : '',

            DrivingLicenseNo:
                inbound ? this.cleanText(this.entity.DrivingLicenseNo) : '',

            PresentAddress:
                this.entity.PresentAddress?.trim() ?? '',

            PermanentAddress:
                inbound ? this.entity.PermanentAddress?.trim() ?? '' : '',

            RegistrationAddress:
                inbound ? this.entity.RegistrationAddress?.trim() ?? '' : '',

            LocationId:
                this.entity.LocationId,

            ReceivableLedgerCode:
                this.entity.ReceivableLedgerCode,

            ReceivableLedgerName:
                this.entity.ReceivableLedgerName,

            CreditLimit:
                this.entity.CreditLimit,

            StopSaleOnDue:
                !!this.entity.StopSaleOnDue,

            Remarks:
                this.entity.Remarks?.trim() ?? '',

            IsActive:
                this.entity.IsActive,

            // Update : false clears the Walk-in tag, null keeps it;
            // the server clears it when Outside -> Inbound
            IsWalkIn:
                this.isEditMode
                    ? (this.savedWalkIn && !this.entity.IsWalkIn ? false : null)
                    : false,

            IsCorporate:
                corporate,

            TinNo:
                corporate ? this.entity.TinNo ?? '' : '',

            BinNo:
                corporate ? this.entity.BinNo ?? '' : '',

            ContactPersonName:
                corporate ? this.cleanText(this.entity.ContactPersonName) : '',

            ContactPersonNid:
                corporate ? this.entity.ContactPersonNid ?? '' : ''
        };
    }


    //===========================================================
    // Walk-in tag (Outside customers added at a sales counter)
    //===========================================================

    // Shown while the saved customer is tagged and still Outside
    get showWalkIn():
        boolean
    {
        return !this.isAddMode
            &&
            this.savedWalkIn
            &&
            this.entity.CustomerType === 'Outside';
    }

    onClearWalkIn():
        void
    {
        if
        (
            this.isViewMode
            ||
            this.isSaving
        )
        {
            return;
        }

        this.entity.IsWalkIn =
            false;

        this.checkForChanges();

        this.cdr.detectChanges();
    }

    onKeepWalkIn():
        void
    {
        if
        (
            this.isViewMode
            ||
            this.isSaving
        )
        {
            return;
        }

        this.entity.IsWalkIn =
            true;

        this.checkForChanges();

        this.cdr.detectChanges();
    }

    //===========================================================
    // Create (then upload the photo to the new customer)
    //===========================================================

    private saveCreate():
        void
    {
        const model:
            CreateCustomer =
            this.buildPayload();

        const savedPhone =
            this.entity.Phone1;

        this.isSaving =
            true;

        this.startProgress(
            'Saving Customer',
            'Creating the customer and its receivable ledger...'
        );

        this.withMinimumDuration(
            this.customerProfilesService
                .create(
                    model
                )
                .pipe(
                    switchMap(
                        (publicId: string) =>
                            this.savePhoto(
                                publicId
                            )
                    )
                ),
            this.minimumSaveDurationMs
        )
        .subscribe
        ({
            next:
            (
                photoSaved:
                    boolean
            ):
                void =>
            {
                this.completeProgress(
                    'Customer saved successfully.',
                    ():
                        void =>
                    {
                        this.isSaving =
                            false;

                        this.resetPhotoState(
                            ''
                        );

                        this.setInitialFormState();

                        this.notifySaved(
                            'created',
                            photoSaved
                        );

                        // Opened from a sale page : back there with
                        // this customer picked
                        if (this.returnUrl)
                        {
                            this.hasChanges =
                                false;

                            this.leaveToReturnUrl(
                                savedPhone
                            );

                            return;
                        }

                        this.onBackToList();
                    }
                );
            },

            error:
            (
                error:
                    unknown
            ):
                void =>
            {
                console.error(
                    'Create Customer Error',
                    error
                );

                this.failProgress(
                    ():
                        void =>
                    {
                        this.isSaving =
                            false;

                        this.toast.error(
                            'Validation',
                            this.extractErrorMessage(
                                error,
                                'Failed to create Customer.'
                            )
                        );

                        this.cdr.detectChanges();
                    }
                );
            }
        });
    }

    //===========================================================
    // Update (then upload / delete the photo)
    //===========================================================

    private saveUpdate():
        void
    {
        const converting =
            this.isConverting;

        const model:
            UpdateCustomer =
        {
            CustomerId:
                this.entity.CustomerId,

            ...this.buildPayload()
        };

        this.isSaving =
            true;

        this.startProgress(
            converting
                ? 'Converting Customer'
                : 'Updating Customer',
            converting
                ? 'Converting the customer to Inbound...'
                : 'Updating the customer and its receivable ledger...'
        );

        this.withMinimumDuration(
            this.customerProfilesService
                .update(
                    this.entity.PublicId,
                    model
                )
                .pipe(
                    switchMap(
                        () =>
                            this.savePhoto(
                                this.entity.PublicId
                            )
                    )
                ),
            this.minimumSaveDurationMs
        )
        .subscribe
        ({
            next:
            (
                photoSaved:
                    boolean
            ):
                void =>
            {
                this.completeProgress(
                    'Customer updated successfully.',
                    ():
                        void =>
                    {
                        this.isSaving =
                            false;

                        this.resetPhotoState(
                            ''
                        );

                        this.setInitialFormState();

                        this.notifySaved(
                            converting
                                ? 'converted to Inbound'
                                : 'updated',
                            photoSaved
                        );

                        // Opened from a sale page (bike sale check) :
                        // back there with this customer picked
                        if (this.returnUrl)
                        {
                            this.hasChanges =
                                false;

                            this.leaveToReturnUrl(
                                this.entity.Phone1
                            );

                            return;
                        }

                        this.onBackToList();
                    }
                );
            },

            error:
            (
                error:
                    unknown
            ):
                void =>
            {
                console.error(
                    'Update Customer Error',
                    error
                );

                this.failProgress(
                    ():
                        void =>
                    {
                        this.isSaving =
                            false;

                        this.toast.error(
                            'Validation',
                            this.extractErrorMessage(
                                error,
                                'Failed to update Customer.'
                            )
                        );

                        this.cdr.detectChanges();
                    }
                );
            }
        });
    }

    //===========================================================
    // Progress : Start
    //===========================================================

    private startProgress
    (
        title:
            string,
        message:
            string
    ):
        void
    {
        this.clearProgressTimer();

        this.progressValue =
            0;

        this.progressDialog.show(
            title,
            message,
            false
        );

        this.progressDialog.update(
            0,
            message
        );

        this.progressTimer =
            setInterval
            (
                ():
                    void =>
                {
                    const step =
                        Math.max(
                            0.4,
                            (
                                this.progressCeiling -
                                this.progressValue
                            )
                            *
                            this.progressEaseFactor
                        );

                    this.progressValue =
                        Math.min(
                            this.progressCeiling,
                            this.progressValue + step
                        );

                    this.progressDialog.update(
                        Math.round(
                            this.progressValue
                        )
                    );
                },
                this.progressIntervalMs
            );

        this.cdr.detectChanges();
    }

    //===========================================================
    // Progress : Complete
    //===========================================================

    private completeProgress
    (
        message:
            string,
        callback:
            () => void
    ):
        void
    {
        this.clearProgressTimer();

        this.progressValue =
            100;

        this.progressDialog.update(
            100,
            message
        );

        setTimeout
        (
            ():
                void =>
            {
                this.progressDialog.close();

                callback();
            },
            this.progressCompleteHoldMs
        );
    }

    //===========================================================
    // Progress : Fail
    //===========================================================

    private failProgress
    (
        callback:
            () => void
    ):
        void
    {
        this.clearProgressTimer();

        this.progressDialog.close();

        callback();
    }

    //===========================================================
    // Progress : Clear Timer
    //===========================================================

    private clearProgressTimer():
        void
    {
        if
        (
            this.progressTimer !== null
        )
        {
            clearInterval(
                this.progressTimer
            );

            this.progressTimer =
                null;
        }
    }

    //===========================================================
    // Minimum Duration Wrapper
    //===========================================================

    private withMinimumDuration<T>
    (
        source:
            Observable<T>,
        minimumMs:
            number
    ):
        Observable<T>
    {
        return defer
        (
            ():
                Observable<T> =>
            {
                const startedAt =
                    Date.now();

                const remaining =
                    ():
                        number =>
                        Math.max(
                            0,
                            minimumMs -
                            (
                                Date.now() -
                                startedAt
                            )
                        );

                return source.pipe
                (
                    delayWhen
                    (
                        () =>
                            timer(
                                remaining()
                            )
                    ),

                    catchError
                    (
                        error =>
                            timer(
                                remaining()
                            )
                            .pipe
                            (
                                switchMap
                                (
                                    () =>
                                        throwError(
                                            () => error
                                        )
                                )
                            )
                    )
                );
            }
        );
    }

    //===========================================================
    // Extract Error Message
    //===========================================================

    private extractErrorMessage
    (
        error:
            unknown,
        fallback:
            string
    ):
        string
    {
        if
        (
            error instanceof HttpErrorResponse
        )
        {
            if
            (
                typeof error.error === 'string'
                &&
                error.error.trim()
            )
            {
                return error.error;
            }

            if
            (
                error.error?.message
            )
            {
                return error.error.message;
            }

            if
            (
                error.error?.title
            )
            {
                return error.error.title;
            }
        }

        return fallback;
    }

    //===========================================================
    // Clear
    //===========================================================

    onClear():
        void
    {
        if
        (
            this.isSaving
        )
        {
            return;
        }

        if
        (
            this.isEditMode
        )
        {
            this.loadEntity();

            return;
        }

        // Clear : a blank form on the current tab; both drafts go
        this.initializeEntity(
            this.entity.CustomerType
        );

        this.cdr.detectChanges();
    }

    //===========================================================
    // Back To List
    //===========================================================

    //===========================================================
    // Return Url : ?returnUrl=/sales-operations/... when the form
    // is opened from a sale page (internal paths only)
    //===========================================================

    get returnUrl():
        string
    {
        const url =
            String(
                this.route.snapshot.queryParamMap.get('returnUrl')
                ??
                ''
            ).trim();

        return url.startsWith('/') && !url.startsWith('//')
            ? url
            : '';
    }

    // phone : the saved customer's Phone 1 ('' = cancelled)
    private leaveToReturnUrl
    (
        phone:
            string
    ):
        void
    {
        const tree =
            this.router.parseUrl(
                this.returnUrl
            );

        if (phone)
        {
            tree.queryParams =
            {
                ...tree.queryParams,

                customerPhone:
                    phone
            };
        }

        void this.router.navigateByUrl(
            tree
        );
    }

    private goBack():
        void
    {
        if (this.returnUrl)
        {
            this.leaveToReturnUrl(
                ''
            );

            return;
        }

        void this.router.navigate(
            [
                'list'
            ],
            {
                relativeTo:
                    this.route.parent
            }
        );
    }

    onBackToList():
        void
    {
        if
        (
            this.isSaving
        )
        {
            return;
        }

        if
        (
            !this.hasChanges
        )
        {
            this.goBack();

            return;
        }

        this.confirmDialog.open(
            'Cancel Changes',
            'Any unsaved changes will be lost. Do you want to leave this page?',
            () =>
            {
                this.goBack();
            },
            'Leave',
            'Stay',
            'primary'
        );
    }

    //===========================================================
    // Save Button Text
    //===========================================================

    get saveButtonText():
        string
    {
        return this.isEditMode
            ? 'Update'
            : 'Save';
    }

    //===========================================================
    // Mode Helpers
    //===========================================================

    get isViewMode():
        boolean
    {
        return this.mode === 'view';
    }

    get isEditMode():
        boolean
    {
        return this.mode === 'edit';
    }

    get isAddMode():
        boolean
    {
        return this.mode === 'add';
    }


    //===========================================================
    // Value Changed
    //===========================================================

    onValueChange():
        void
    {
        this.checkForChanges();

        this.cdr.detectChanges();
    }
}