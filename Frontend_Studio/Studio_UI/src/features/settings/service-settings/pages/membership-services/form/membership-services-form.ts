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
    timer,
    throwError
}
from 'rxjs';

import
{
    catchError,
    delayWhen,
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

import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    MembershipCardFaceComponent,
    membershipCardPicture
}
from '../../../../../../shared/components/membership/membership-card-face/membership-card-face';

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
    FormGridComponent
}
from '../../../../../../shared/components/layout/form-grid/form-grid';

import
{
    FormSectionComponent
}
from '../../../../../../shared/components/layout/form-section/form-section';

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
    MembershipService,
    UpdateMembershipService,
    CreateMembershipService,
    MembershipServicesDefaults,
    MembershipServiceCardOption
}
from '../../../models/membership-services.model';

import
{
    MembershipServicesService
}
from '../../../services/membership-services.service';

//===============================================================
// Component
//===============================================================

@Component(
{
    selector:'membership-services-form',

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
        PageCanvasComponent,
        MembershipCardFaceComponent,
        SearchDropdownComponent,
        StepTabsComponent,
        StepNavComponent,
        ToggleSwitchComponent,
        NotePadComponent,

        //=======================================================
        // Form Controls
        //=======================================================

        TextboxComponent,

        //=======================================================
        // Utilities
        //=======================================================

        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./membership-services-form.html',

    styleUrls:
    [
        './membership-services-form.css'
    ]
})

//===============================================================
// Membership Services Form
//
// Add (2026-11-30) : pick a card without a service, set its Service
// Value (whole taka); the server builds the code, names and the two
// ledgers. Edit : Service Value, Status and Remarks only.
//===============================================================

export class MembershipServicesForm
implements OnInit, OnDestroy
{
    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly membershipServicesService =
        inject(MembershipServicesService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly toast =
        inject(ToastService);

    private readonly progressDialog =
        inject(ProgressDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    //===========================================================
    // Progress Configuration
    //===========================================================

    private readonly minimumSaveDurationMs:
        number =
        5000;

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
        'edit';


    //===========================================================
    // Add : the cards without a service (2026-11-30)
    //===========================================================

    defaults:
        MembershipServicesDefaults | null =
        null;

    cardItems:
        any[] =
        [];

    // Why a service cannot be added yet ('' = fine)
    setupMessage:
        string =
        '';

    entityId:
        string =
        '';


    //===========================================================
    // Page Header
    //===========================================================

    pageTitle:
        string =
        'Membership Services';

    entityName:
        string =
        'Membership Services';

    //===========================================================
    // Tabs
    //===========================================================

    selectedTab:
        string =
        'general';

    // Workspace layout : the canvas body scrolls inside, never the page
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

    // More than one screen, no scrolling
    readonly formSteps =
    [
        { id:'general', label:'Service' },
        { id:'value', label:'Value & Ledgers' }
    ];

    onTabChange
    (
        tabId:
            string
    ):
        void
    {
        this.selectedTab =
            tabId;
    }

    get tabs():
        ControlTab[]
    {
        return [
            {
                id:'general',
                label:this.tabTitle
            }
        ];
    }

    get tabTitle():
        string
    {
        switch
        (
            this.mode
        )
        {
            case 'edit':
                return `Configure ${this.entityName}`;

            case 'view':
                return `View ${this.entityName}`;

            default:
                return this.entityName;
        }
    }

    //===========================================================
    // Dropdown Items
    //===========================================================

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
    // Entity
    //===========================================================

    entity:
        MembershipService
        =
        this.createEmptyEntity();


    //===========================================================
    // Read-only displays
    //===========================================================

    // "MCD-001 - GOLD CARD"
    cardDisplay:
        string =
        '';

    // "DRS-002-001 - Complimentary Membership Services"
    subCategoryDisplay:
        string =
        '';

    // "SUB-007-005-001"
    incomeSubGroupDisplay:
        string =
        '';

    // "SUB-004-002-001"
    expenseSubGroupDisplay:
        string =
        '';



    // Service Value as typed ("300", "300.00")
    serviceValueText:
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
    }



    //===========================================================
    // Destroy
    //===========================================================

    ngOnDestroy():
        void
    {
        this.clearProgressTimer();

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

    private createEmptyEntity():
        MembershipService
    {
        return {
            MembershipServiceId:0,
            ServiceCode:'',
            ServiceSubCategoryId:0,
            MembershipCardId:null,
            ServiceName:'',
            MembershipType:'',
            DisplayName:'',
            ServiceValue:0,
            Readiness:'Pending',
            IncomeLedgerCode:'',
            IncomeLedgerName:'',
            ExpenseLedgerCode:'',
            ExpenseLedgerName:'',
            Remarks:'',
            IsActive:true
        };
    }


    //===========================================================
    // Initialize Mode (edit / view only; rows come from cards)
    //===========================================================

    private initializeMode():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/')
                ? 'view'
                : url.includes('/add')
                    ? 'add'
                    : 'edit';

        if
        (
            this.isAddMode
        )
        {
            this.loadDefaults();

            return;
        }

        const id =
            this.resolveEntityId();

        if
        (
            !!id
        )
        {
            this.entityId =
                id;

            this.loadEntity();

            return;
        }

        this.onBackToList();
    }



    //===========================================================
    // Resolve Entity Id
    //===========================================================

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
                (currentRoute.snapshot.paramMap.get('id') ?? '').trim();

            if
            (
                !!id
            )
            {
                return id;
            }

            currentRoute =
                currentRoute.parent;
        }

        return '';
    }

    //===========================================================
    // Service Value (typed as text)
    //===========================================================

    private syncNumberTexts():
        void
    {
        this.serviceValueText =
            this.entity.ServiceValue > 0
                ? String(Math.round(Number(this.entity.ServiceValue)))
                : '';
    }


    onServiceValueChange
    (
        value:
            any
    ):
        void
    {
        // whole taka : digits only (2026-11-30)
        this.serviceValueText =
            String(value ?? '');

        this.cdr.detectChanges();

        this.serviceValueText =
            String(value ?? '')
                .split('.')[0]
                .replace(/[^0-9]/g, '')
                .slice(0, 8);

        this.entity.ServiceValue =
            this.serviceValueText
                ? Number(this.serviceValueText)
                : 0;

        this.onValueChange();
    }


    // Pending until a Service Value is saved
    get readinessDisplay():
        string
    {
        return this.entity.Readiness === 'Ready'
            ? 'Ready (invoiceable while active)'
            : 'Pending (set the Service Value)';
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
        this.membershipServicesService
            .getById(
                this.entityId
            )
            .subscribe
            ({
                next:
                (
                    response:
                        MembershipService
                ): void =>
                {
                    this.entity =
                    {
                        ...response,

                        ServiceValue:
                            Number(response.ServiceValue ?? 0)
                    };

                    this.cardDisplay =
                        [
                            response.CardCode,
                            response.MembershipType
                        ]
                        .filter(
                            value =>
                                !!value
                        )
                        .join(' - ');

                    this.subCategoryDisplay =
                        [
                            response.SubCategoryCode,
                            response.SubCategoryName
                        ]
                        .filter(
                            value =>
                                !!value
                        )
                        .join(' - ');

                    this.incomeSubGroupDisplay =
                        response.IncomeSubGroupCode
                        ??
                        '';

                    this.expenseSubGroupDisplay =
                        response.ExpenseSubGroupCode
                        ??
                        '';

                    this.syncNumberTexts();

                    this.setInitialFormState();
                },

                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    console.error(
                        'Load Membership Service Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        'Failed to load Membership Service.'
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
            this.originalEntity;
    }

    //===========================================================
    // Save (configure)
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

        if
        (
            this.isAddMode
            &&
            this.setupMessage
        )
        {
            this.toast.error(
                'Membership Services',
                this.setupMessage
            );

            return;
        }

        if
        (
            this.isAddMode
            &&
            !(Number(this.entity.MembershipCardId) > 0)
        )
        {
            this.toast.error(
                'Validation',
                'Membership Card is required.'
            );

            return;
        }

        if
        (
            !(this.entity.ServiceValue > 0)
            ||
            this.entity.ServiceValue !== Math.floor(this.entity.ServiceValue)
        )
        {
            this.toast.error(
                'Validation',
                'Service Value must be whole taka, more than 0 (e.g. 500).'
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

        this.saveUpdate();
    }



    //===========================================================
    // Update
    //===========================================================

    private saveUpdate():
        void
    {
        const model:
            UpdateMembershipService =
        {
            MembershipServiceId:
                this.entity.MembershipServiceId,

            ServiceValue:
                this.entity.ServiceValue,

            Remarks:
                this.entity.Remarks?.trim()
                ??
                '',

            IsActive:
                this.entity.IsActive
        };

        this.isSaving =
            true;

        this.startProgress(
            'Configuring Membership Service',
            'Saving the service value and status...'
        );

        this.withMinimumDuration(
            this.membershipServicesService.update(
                this.entityId,

model
            ),
            this.minimumSaveDurationMs
        )
        .subscribe
        ({
            next:
            ():
                void =>
            {
                this.completeProgress(
                    'Membership Service configured successfully.',
                    ():
                        void =>
                    {
                        this.isSaving =
                            false;

                        this.originalEntity =
                            JSON.stringify(
                                this.entity
                            );

                        this.hasChanges =
                            false;

                        this.toast.success(
                            'Success',
                            'Membership Service configured successfully.'
                        );

                        this.cdr.detectChanges();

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
                    'Update Membership Service Error',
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
                                'Failed to update Membership Service.'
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
    // Clear (back to the saved values)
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
            this.isAddMode
        )
        {
            this.entity =
                this.createEmptyEntity();

            this.serviceValueText =
                '';

            this.cardDisplay =
                '';

            this.applyDefaults();

            this.setInitialFormState();

            return;
        }

        this.loadEntity();
    }



    //===========================================================
    // Back To List
    //===========================================================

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
            void this.router.navigate(
                [
                    'list'
                ],
                {
                    relativeTo:
                        this.route.parent
                }
            );

            return;
        }

        this.confirmDialog.open(
            'Cancel Changes',
            'Any unsaved changes will be lost. Do you want to leave this page?',
            () =>
            {
                void this.router.navigate(
                    [
                        'list'
                    ],
                    {
                        relativeTo:
                            this.route.parent
                    }
                );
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
        return this.isAddMode
            ? 'Save'
            : 'Update';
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
    // Add (2026-11-30)
    //===========================================================

    private loadDefaults():
        void
    {
        this.membershipServicesService
            .getDefaults()
            .subscribe
            ({
                next:
                    (response: MembershipServicesDefaults): void =>
                    {
                        this.defaults =
                            response;

                        this.setupMessage =
                            response.SetupMessage
                            ||
                            (
                                response.AvailableCards.length === 0
                                    ? 'Every membership card already has its service.'
                                    : ''
                            );

                        this.cardItems =
                            response.AvailableCards.map(
                                card =>
                                ({
                                    label:
                                        `${card.CardCode} - ${card.CardName}${card.IsActive ? '' : ' (inactive)'}`,

                                    value:
                                        Number(card.MembershipCardId),

                                    picture:
                                        membershipCardPicture(card.CardDesign)
                                })
                            );

                        if
                        (
                            this.setupMessage
                        )
                        {
                            this.toast.info(
                                'Membership Services',
                                this.setupMessage
                            );
                        }

                        this.applyDefaults();

                        this.setInitialFormState();
                    },

                error:
                    (error: unknown): void =>
                    {
                        console.error(
                            'Load Membership Services Defaults Error',
                            error
                        );

                        this.toast.error(
                            'Error',
                            this.extractErrorMessage(
                                error,
                                'Failed to load the membership cards.'
                            )
                        );
                    }
            });
    }


    // The previews of a new service (the server builds the real ones)
    private applyDefaults():
        void
    {
        const d =
            this.defaults;

        if
        (
            !d
        )
        {
            return;
        }

        this.entity.ServiceCode =
            d.NextServiceCode;

        // the ledger codes Save will give (owner 2026-12-05)
        this.entity.IncomeLedgerCode =
            d.NextIncomeLedgerCode;

        this.entity.ExpenseLedgerCode =
            d.NextExpenseLedgerCode;

        this.entity.ServiceSubCategoryId =
            d.NextSubCategoryId;

        this.subCategoryDisplay =
            [
                d.NextSubCategoryCode,
                d.NextSubCategoryName
            ]
            .filter(
                value =>
                    !!value
            )
            .join(' - ');

        this.incomeSubGroupDisplay =
            d.IncomeSubGroupCode;

        this.expenseSubGroupDisplay =
            d.ExpenseSubGroupCode;

        this.refreshNames();
    }


    private get selectedCard():
        MembershipServiceCardOption | null
    {
        return (this.defaults?.AvailableCards ?? [])
            .find(
                card =>
                    Number(card.MembershipCardId) === Number(this.entity.MembershipCardId)
            )
            ??
            null;
    }


    onCardChange
    (
        value:
            any
    ):
        void
    {
        const raw =
            value && typeof value === 'object'
                ? value.value
                : value;

        this.entity.MembershipCardId =
            Number(raw ?? 0) || null;

        const card =
            this.selectedCard;

        this.entity.MembershipType =
            card?.CardName ?? '';

        this.entity.CardCode =
            card?.CardCode ?? '';

        this.entity.CardRank =
            card?.CardRank ?? 0;

        this.entity.CardDesign =
            card?.CardDesign ?? '';

        // an inactive card gets an inactive service
        this.entity.IsActive =
            card ? card.IsActive : true;

        this.cardDisplay =
            card
                ? `${card.CardCode} - ${card.CardName}`
                : '';

        this.refreshNames();

        this.onValueChange();
    }


    // "<Sub Category> - <Card>", "<Sub Group> - <Card>"
    private refreshNames():
        void
    {
        const d =
            this.defaults;

        const cardName =
            this.entity.MembershipType;

        const join =
            (first: string | undefined): string =>
                cardName && first
                    ? `${first} - ${cardName}`
                    : '';

        this.entity.ServiceName =
            d?.NextSubCategoryName ?? '';

        this.entity.DisplayName =
            join(d?.NextSubCategoryName);

        this.entity.IncomeLedgerName =
            join(d?.IncomeSubGroupName);

        this.entity.ExpenseLedgerName =
            join(d?.ExpenseSubGroupName);
    }


    private saveCreate():
        void
    {
        const model:
            CreateMembershipService =
        {
            MembershipCardId:
                Number(this.entity.MembershipCardId),

            ServiceValue:
                this.entity.ServiceValue,

            Remarks:
                this.entity.Remarks?.trim()
                ??
                '',

            IsActive:
                this.entity.IsActive
        };

        this.isSaving =
            true;

        this.startProgress(
            'Saving Membership Service',
            'Creating the service and its two ledgers...'
        );

        this.withMinimumDuration(
            this.membershipServicesService.create(
                model
            ),
            this.minimumSaveDurationMs
        )
        .subscribe
        ({
            next:
                (): void =>
                {
                    this.completeProgress(
                        'Membership Service saved successfully.',
                        (): void =>
                        {
                            this.isSaving =
                                false;

                            this.hasChanges =
                                false;

                            this.toast.success(
                                'Success',
                                'Membership Service saved successfully.'
                            );

                            this.cdr.detectChanges();

                            this.onBackToList();
                        }
                    );
                },

            error:
                (error: unknown): void =>
                {
                    console.error(
                        'Create Membership Service Error',
                        error
                    );

                    this.failProgress(
                        (): void =>
                        {
                            this.isSaving =
                                false;

                            this.toast.error(
                                'Validation',
                                this.extractErrorMessage(
                                    error,
                                    'Failed to save Membership Service.'
                                )
                            );

                            this.cdr.detectChanges();
                        }
                    );
                }
        });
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