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

import
{
    DropdownComponent
}
from '../../../../../../shared/components/controls/dropdown/dropdown';

//===============================================================
import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    membershipCardPicture
}
from '../../../../../../shared/components/membership/membership-card-face/membership-card-face';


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
    MembershipPolicy,
    CreateMembershipPolicy,
    UpdateMembershipPolicy,
    MembershipPoliciesDefaults,
    MembershipPolicyCardOption,
    INTERVAL_UNITS
}
from '../../../models/membership-policies.model';

import
{
    MembershipPoliciesService
}
from '../../../services/membership-policies.service';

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

//===============================================================
// Component
//===============================================================

@Component(
{
    selector:'membership-policies-form',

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
        NotePadComponent,
        ToggleSwitchComponent,
        StepNavComponent,
        StepTabsComponent,
        WorkspaceArtComponent,

        //=======================================================
        // Form Controls
        //=======================================================

        TextboxComponent,
        DropdownComponent,
        SearchDropdownComponent,

        //=======================================================
        // Utilities
        //=======================================================

        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./membership-policies-form.html',

    styleUrls:
    [
        './membership-policies-form.css'
    ]
})

//===============================================================
// Membership Policies Form
//===============================================================

export class MembershipPoliciesForm
implements OnInit, OnDestroy
{
    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly membershipPoliciesService =
        inject(MembershipPoliciesService);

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
        'add';

    // uuid from the address bar (the record is loaded by it)
    routePublicId:
        string =
        '';

    entityId:
        number =
        0;


    //===========================================================
    // Page Header
    //===========================================================

    pageTitle:
        string =
        'Membership Policies';

    entityName:
        string =
        'Membership Policy';

    //===========================================================
    // Tabs
    //===========================================================

    selectedTab:
        string =
        'general';

    onTabChange(tabId: string): void
    {
        this.selectedTab = tabId;
    }

    // Workspace layout : the canvas body scrolls inside, never the
    // page (2026-11-16)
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

    // More than one screen, no scrolling (2026-11-16) : the first id
    // is the page's own first tab, so the form opens on it
    readonly formSteps =
    [
        { id:'general', label:'Policy Information' },
        { id:'step2', label:'Free Services' }
    ];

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
            case 'add':
                return `Add ${this.entityName}`;

            case 'edit':
                return `Update ${this.entityName}`;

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

    unitItems:
        any[]
        =
        INTERVAL_UNITS.map(
            unit =>
            ({
                label:unit,
                value:unit
            })
        );

    // Add : live cards without a policy. Edit / View : its own card.
    cardItems:
        any[]
        =
        [];

    private cards:
        MembershipPolicyCardOption[]
        =
        [];

    private nextPolicyCode:
        string =
        '';


    //===========================================================
    // Entity
    //===========================================================

    entity:
        MembershipPolicy
        =
        this.createEmptyEntity();

    // Card Rank (display)
    cardRankText:
        string =
        '';


    //===========================================================
    // Numbers as typed (the entity keeps the parsed values)
    //===========================================================

    texts:
        Record<NumberField, string>
        =
        this.emptyTexts();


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
        MembershipPolicy
    {
        return {
            MembershipPolicyId:0,
            PolicyCode:'',
            MembershipCardId:0,
            CardCode:'',
            CardName:'',
            CardRank:0,
            CardIsActive:true,
            ValidityMonths:12,
            EnrollmentFee:0,
            RenewalFee:0,
            SparePartsDiscountPercent:0,
            LubricantDiscountPercent:0,
            AccessoriesDiscountPercent:0,
            ServiceChargeDiscountPercent:0,
            OutsideEnrollmentFee:0,
            OutsideRenewalFee:0,
            OutsideSparePartsDiscountPercent:0,
            OutsideLubricantDiscountPercent:0,
            OutsideAccessoriesDiscountPercent:0,
            OutsideServiceChargeDiscountPercent:0,
            FreeServiceCount:0,
            ServiceInterval:0,
            ServiceIntervalUnit:'',
            MissedServiceGraceDays:0,
            EarlyAllowanceDays:0,
            Remarks:'',
            IsActive:true
        };
    }


    private emptyTexts():
        Record<NumberField, string>
    {
        return {
            ValidityMonths:'',
            EnrollmentFee:'',
            RenewalFee:'',
            SparePartsDiscountPercent:'',
            LubricantDiscountPercent:'',
            AccessoriesDiscountPercent:'',
            ServiceChargeDiscountPercent:'',
            OutsideEnrollmentFee:'',
            OutsideRenewalFee:'',
            OutsideSparePartsDiscountPercent:'',
            OutsideLubricantDiscountPercent:'',
            OutsideAccessoriesDiscountPercent:'',
            OutsideServiceChargeDiscountPercent:'',
            FreeServiceCount:'',
            ServiceInterval:'',
            MissedServiceGraceDays:'',
            EarlyAllowanceDays:''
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
            id !== ''
        )
        {
            this.routePublicId =
                id;

            this.loadEntity();

            return;
        }

        this.initializeEntity();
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
                currentRoute.snapshot.paramMap.get('id')
                ?? '';

            if
            (
                id !== ''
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
    // Initialize Entity (Add mode)
    //===========================================================

    private initializeEntity():
        void
    {
        this.entity =
            this.createEmptyEntity();

        this.entity.PolicyCode =
            this.nextPolicyCode;

        this.cardRankText =
            '';

        this.syncTexts();

        this.buildCardItems();

        this.setInitialFormState();
    }


    //===========================================================
    // Load Defaults (next code + cards without a policy)
    //===========================================================

    private loadDefaults():
        void
    {
        this.membershipPoliciesService
            .getDefaults()
            .subscribe
            ({
                next:
                (
                    response:
                        MembershipPoliciesDefaults
                ):
                    void =>
                {
                    this.cards =
                        response.Cards ?? [];

                    this.nextPolicyCode =
                        response.NextPolicyCode;

                    if
                    (
                        (response.IntervalUnits ?? []).length > 0
                    )
                    {
                        this.unitItems =
                            response.IntervalUnits.map(
                                unit =>
                                ({
                                    label:unit,
                                    value:unit
                                })
                            );
                    }

                    if
                    (
                        this.isAddMode
                    )
                    {
                        const touched =
                            this.hasChanges;

                        this.entity.PolicyCode =
                            this.nextPolicyCode;

                        this.buildCardItems();

                        if
                        (
                            this.cards.length === 0
                        )
                        {
                            this.toast.info(
                                'No Membership Card',
                                'Every membership card already has a policy, or no card exists yet.'
                            );
                        }

                        if
                        (
                            !touched
                        )
                        {
                            this.setInitialFormState();

                            return;
                        }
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
                        'Load Membership Policies Defaults Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        this.extractErrorMessage(
                            error,
                            'Failed to load the membership policy defaults.'
                        )
                    );

                    this.cdr.detectChanges();
                }
            });
    }


    //===========================================================
    // Card Items
    //
    // Add : cards without a policy. Edit / View : its own card
    // (locked).
    //===========================================================

    private buildCardItems():
        void
    {
        if
        (
            this.isAddMode
        )
        {
            this.cardItems =
                this.cards.map(
                    card =>
                    ({
                        label:
                            `${card.CardCode} - ${card.CardName}${card.IsActive ? '' : ' (inactive)'}`,

                        value:
                            Number(card.MembershipCardId),

                        // the card's picture at the right (2026-11-30)
                        picture:
                            membershipCardPicture(card.CardDesign)
                    })
                );

            return;
        }

        this.cardItems =
            this.entity.MembershipCardId > 0
                ? [
                    {
                        label:
                            `${this.entity.CardCode} - ${this.entity.CardName}`,

                        value:
                            Number(this.entity.MembershipCardId),

                        picture:
                            membershipCardPicture(this.entity.CardDesign)
                    }
                ]
                : [];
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


    //===========================================================
    // Card Change (Add mode)
    //===========================================================

    onCardChange
    (
        value:
            any
    ):
        void
    {
        this.entity.MembershipCardId =
            Number(this.unwrapValue(value) ?? 0);

        const card =
            this.cards.find(
                item =>
                    Number(item.MembershipCardId) ===
                    this.entity.MembershipCardId
            );

        this.entity.CardCode =
            card?.CardCode ?? '';

        this.entity.CardName =
            card?.CardName ?? '';

        this.entity.CardRank =
            card?.CardRank ?? 0;

        this.entity.CardIsActive =
            card?.IsActive ?? true;

        this.cardRankText =
            card
                ? String(card.CardRank)
                : '';

        this.onValueChange();
    }


    //===========================================================
    // Numbers (typed as text)
    //===========================================================

    private static readonly NUMBER_KINDS:
        Record<NumberField, 'int' | 'amount' | 'percent'> =
    {
        ValidityMonths:'int',
        EnrollmentFee:'amount',
        RenewalFee:'amount',
        SparePartsDiscountPercent:'percent',
        LubricantDiscountPercent:'percent',
        AccessoriesDiscountPercent:'percent',
        ServiceChargeDiscountPercent:'percent',
        OutsideEnrollmentFee:'amount',
        OutsideRenewalFee:'amount',
        OutsideSparePartsDiscountPercent:'percent',
        OutsideLubricantDiscountPercent:'percent',
        OutsideAccessoriesDiscountPercent:'percent',
        OutsideServiceChargeDiscountPercent:'percent',
        FreeServiceCount:'int',
        ServiceInterval:'int',
        MissedServiceGraceDays:'int',
        EarlyAllowanceDays:'int'
    };


    private syncTexts():
        void
    {
        const amount =
            (value: number): string =>
                Number(value ?? 0).toFixed(2);

        // Fees : whole taka (2026-11-30)
        const taka =
            (value: number): string =>
                String(Math.round(Number(value ?? 0)));

        const int =
            (value: number): string =>
                String(Number(value ?? 0));

        this.texts =
        {
            ValidityMonths:
                int(this.entity.ValidityMonths),

            EnrollmentFee:
                taka(this.entity.EnrollmentFee),

            RenewalFee:
                taka(this.entity.RenewalFee),

            SparePartsDiscountPercent:
                amount(this.entity.SparePartsDiscountPercent),

            LubricantDiscountPercent:
                amount(this.entity.LubricantDiscountPercent),

            AccessoriesDiscountPercent:
                amount(this.entity.AccessoriesDiscountPercent),

            ServiceChargeDiscountPercent:
                amount(this.entity.ServiceChargeDiscountPercent),

            OutsideEnrollmentFee:
                taka(this.entity.OutsideEnrollmentFee),

            OutsideRenewalFee:
                taka(this.entity.OutsideRenewalFee),

            OutsideSparePartsDiscountPercent:
                amount(this.entity.OutsideSparePartsDiscountPercent),

            OutsideLubricantDiscountPercent:
                amount(this.entity.OutsideLubricantDiscountPercent),

            OutsideAccessoriesDiscountPercent:
                amount(this.entity.OutsideAccessoriesDiscountPercent),

            OutsideServiceChargeDiscountPercent:
                amount(this.entity.OutsideServiceChargeDiscountPercent),

            FreeServiceCount:
                int(this.entity.FreeServiceCount),

            ServiceInterval:
                this.entity.ServiceInterval > 0
                    ? int(this.entity.ServiceInterval)
                    : '',

            MissedServiceGraceDays:
                int(this.entity.MissedServiceGraceDays),

            EarlyAllowanceDays:
                int(this.entity.EarlyAllowanceDays)
        };
    }


    // Digits only (whole numbers) or digits with up to 2 decimals
    private cleanNumber
    (
        value:
            any,
        kind:
            'int' | 'amount' | 'percent'
    ):
        string
    {
        const raw =
            String(value ?? '');

        if
        (
            kind === 'int'
        )
        {
            return raw
                .replace(/[^0-9]/g, '')
                .slice(0, 3);
        }

        // Fees : whole taka, no paisa (2026-11-30)
        if
        (
            kind === 'amount'
        )
        {
            return raw
                .split('.')[0]
                .replace(/[^0-9]/g, '')
                .slice(0, 8);
        }

        const cleaned =
            raw.replace(/[^0-9.]/g, '');

        const dot =
            cleaned.indexOf('.');

        if
        (
            dot < 0
        )
        {
            return cleaned.slice(0, kind === 'percent' ? 3 : 8);
        }

        return cleaned.slice(0, dot).slice(0, kind === 'percent' ? 3 : 8)
            + '.'
            + cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    }


    onNumberChange
    (
        field:
            NumberField,
        value:
            any
    ):
        void
    {
        const kind =
            MembershipPoliciesForm.NUMBER_KINDS[field];

        this.texts[field] =
            String(value ?? '');

        this.cdr.detectChanges();

        this.texts[field] =
            this.cleanNumber(
                value,
                kind
            );

        const text =
            this.texts[field];

        this.entity[field] =
            text && text !== '.'
                ? Number(text)
                : 0;

        // No free services : the service settings do not apply
        if
        (
            field === 'FreeServiceCount'
            &&
            !this.hasFreeServices
        )
        {
            this.entity.ServiceInterval =
                0;

            this.entity.ServiceIntervalUnit =
                '';

            this.entity.MissedServiceGraceDays =
                0;

            this.entity.EarlyAllowanceDays =
                0;

            this.texts.ServiceInterval =
                '';

            this.texts.MissedServiceGraceDays =
                '0';

            this.texts.EarlyAllowanceDays =
                '0';
        }

        this.onValueChange();
    }


    //===========================================================
    // Fees & Discounts : Inbound | Outside rows (2026-11-30)
    //===========================================================

    readonly feeRows:
        { label: string; unit: string; inbound: NumberField; outside: NumberField; hint: string }[] =
    [
        { label:'Enrollment Fee',          unit:'Tk', inbound:'EnrollmentFee',                outside:'OutsideEnrollmentFee',                hint:'0' },
        { label:'Renewal Fee',             unit:'Tk', inbound:'RenewalFee',                   outside:'OutsideRenewalFee',                   hint:'0' },
        { label:'Spare Parts Discount',    unit:'%',  inbound:'SparePartsDiscountPercent',    outside:'OutsideSparePartsDiscountPercent',    hint:'0 - 100' },
        { label:'Lubricant Discount',      unit:'%',  inbound:'LubricantDiscountPercent',     outside:'OutsideLubricantDiscountPercent',     hint:'0 - 100' },
        { label:'Accessories Discount',    unit:'%',  inbound:'AccessoriesDiscountPercent',   outside:'OutsideAccessoriesDiscountPercent',   hint:'0 - 100' },
        { label:'Service Charge Discount', unit:'%',  inbound:'ServiceChargeDiscountPercent', outside:'OutsideServiceChargeDiscountPercent', hint:'0 - 100' }
    ];

    // Outside = Inbound, then type only what differs
    onCopyInbound():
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

        for
        (
            const row of this.feeRows
        )
        {
            this.entity[row.outside] =
                this.entity[row.inbound];

            this.texts[row.outside] =
                this.texts[row.inbound];
        }

        this.onValueChange();

        this.cdr.detectChanges();
    }


    onUnitChange
    (
        value?:
            any
    ):
        void
    {
        if
        (
            value !== undefined
        )
        {
            this.entity.ServiceIntervalUnit =
                String(this.unwrapValue(value) ?? '');
        }

        this.onValueChange();
    }


    get hasFreeServices():
        boolean
    {
        return Number(this.entity.FreeServiceCount) > 0;
    }


    // "4 free services, 2 months apart; from 3 days early to 7 days late"
    get freeServiceSummary():
        string
    {
        if
        (
            !this.hasFreeServices
        )
        {
            return 'No free services';
        }

        const count =
            Number(this.entity.FreeServiceCount);

        const interval =
            Number(this.entity.ServiceInterval);

        const unit =
            (this.entity.ServiceIntervalUnit || '').toLowerCase();

        if
        (
            !interval
            ||
            !unit
        )
        {
            return `${count} free service${count === 1 ? '' : 's'}`;
        }

        const early =
            Number(this.entity.EarlyAllowanceDays) || 0;

        const grace =
            Number(this.entity.MissedServiceGraceDays) || 0;

        return `${count} free service${count === 1 ? '' : 's'}, ${interval} ${unit} apart; from ${early} day${early === 1 ? '' : 's'} early to ${grace} day${grace === 1 ? '' : 's'} late`;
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
        this.membershipPoliciesService
            .getById(
                this.routePublicId
            )
            .subscribe
            ({
                next:
                (
                    response:
                        MembershipPolicy
                ): void =>
                {
                    // Internal id of the loaded record (links use the uuid)
                    this.entityId =
                        Number((response as any)?.membershipPolicyId ?? (response as any)?.MembershipPolicyId ?? 0);

                    this.entity =
                    {
                        ...response
                    };

                    this.cardRankText =
                        response.CardRank > 0
                            ? String(response.CardRank)
                            : '';

                    this.syncTexts();

                    this.buildCardItems();

                    this.setInitialFormState();
                },

                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    console.error(
                        'Load Membership Policy Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        'Failed to load Membership Policy.'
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

        const e =
            this.entity;

        const count =
            Number(e.FreeServiceCount);

        const interval =
            Number(e.ServiceInterval);

        const validityDays =
            Math.floor(
                Number(e.ValidityMonths) * 365 / 12
            );

        const fits =
            e.ServiceIntervalUnit === 'Months'
                ? count * interval <= Number(e.ValidityMonths)
                : count * interval <= validityDays;

        const percentOk =
            (value: number): boolean =>
                value >= 0
                &&
                value <= 100;

        const checks:
            {
                failed:
                    boolean;

                message:
                    string;
            }[] =
        [
            {
                failed:
                    !(Number(e.MembershipCardId) > 0),

                message:
                    'Membership Card is required.'
            },
            {
                failed:
                    !(e.ValidityMonths >= 1 && e.ValidityMonths <= 120),

                message:
                    'Validity must be from 1 to 120 months.'
            },
            {
                failed:
                    [e.EnrollmentFee, e.RenewalFee, e.OutsideEnrollmentFee, e.OutsideRenewalFee]
                        .some(
                            fee =>
                                !(fee >= 0)
                                ||
                                fee !== Math.floor(fee)
                        ),

                message:
                    'Enrollment and Renewal Fees (Inbound and Outside) must be whole taka, 0 or more.'
            },
            {
                failed:
                    !percentOk(e.SparePartsDiscountPercent)
                    ||
                    !percentOk(e.LubricantDiscountPercent)
                    ||
                    !percentOk(e.AccessoriesDiscountPercent)
                    ||
                    !percentOk(e.ServiceChargeDiscountPercent)
                    ||
                    !percentOk(e.OutsideSparePartsDiscountPercent)
                    ||
                    !percentOk(e.OutsideLubricantDiscountPercent)
                    ||
                    !percentOk(e.OutsideAccessoriesDiscountPercent)
                    ||
                    !percentOk(e.OutsideServiceChargeDiscountPercent),

                message:
                    'Every discount must be from 0 to 100 %.'
            },
            {
                failed:
                    count > 99,

                message:
                    'No. of Free Services must be from 0 to 99.'
            },
            {
                failed:
                    count > 0
                    &&
                    !(interval >= 1),

                message:
                    'Service Interval is required (at least 1).'
            },
            {
                failed:
                    count > 0
                    &&
                    !e.ServiceIntervalUnit,

                message:
                    'Interval Unit is required (Days or Months).'
            },
            {
                failed:
                    count > 0
                    &&
                    interval >= 1
                    &&
                    !!e.ServiceIntervalUnit
                    &&
                    !fits,

                message:
                    `${count} free services every ${interval} ${(e.ServiceIntervalUnit || '').toLowerCase()} do not fit the validity of ${e.ValidityMonths} months.`
            },
            {
                failed:
                    count > 0
                    &&
                    !(e.MissedServiceGraceDays >= 0 && e.MissedServiceGraceDays <= 365),

                message:
                    'Grace Period must be from 0 to 365 days.'
            },
            {
                failed:
                    count > 0
                    &&
                    !(e.EarlyAllowanceDays >= 0 && e.EarlyAllowanceDays <= 365),

                message:
                    'Early Allowance must be from 0 to 365 days.'
            },
            {
                // Two free services are never open at once (a month
                // counted as 28 days, as on the server)
                failed:
                    count > 0
                    &&
                    interval >= 1
                    &&
                    !!e.ServiceIntervalUnit
                    &&
                    Number(e.EarlyAllowanceDays) + Number(e.MissedServiceGraceDays)
                        >= (e.ServiceIntervalUnit === 'Months' ? interval * 28 : interval),

                message:
                    `Early Allowance + Grace Period must be shorter than the Service Interval (${e.ServiceIntervalUnit === 'Months' ? interval * 28 : interval} days).`
            },
            {
                failed:
                    e.IsActive
                    &&
                    !e.CardIsActive,

                message:
                    `Membership Card '${e.CardName}' is inactive. Activate the card first, or save the policy as Inactive.`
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

        this.saveUpdate();
    }


    //===========================================================
    // Build Payload
    //===========================================================

    private buildPayload():
        CreateMembershipPolicy
    {
        const e =
            this.entity;

        const free =
            this.hasFreeServices;

        return {
            MembershipCardId:
                Number(e.MembershipCardId),

            ValidityMonths:
                Number(e.ValidityMonths),

            EnrollmentFee:
                Number(e.EnrollmentFee),

            RenewalFee:
                Number(e.RenewalFee),

            SparePartsDiscountPercent:
                Number(e.SparePartsDiscountPercent),

            LubricantDiscountPercent:
                Number(e.LubricantDiscountPercent),

            AccessoriesDiscountPercent:
                Number(e.AccessoriesDiscountPercent),

            ServiceChargeDiscountPercent:
                Number(e.ServiceChargeDiscountPercent),

            OutsideEnrollmentFee:
                Number(e.OutsideEnrollmentFee),

            OutsideRenewalFee:
                Number(e.OutsideRenewalFee),

            OutsideSparePartsDiscountPercent:
                Number(e.OutsideSparePartsDiscountPercent),

            OutsideLubricantDiscountPercent:
                Number(e.OutsideLubricantDiscountPercent),

            OutsideAccessoriesDiscountPercent:
                Number(e.OutsideAccessoriesDiscountPercent),

            OutsideServiceChargeDiscountPercent:
                Number(e.OutsideServiceChargeDiscountPercent),

            FreeServiceCount:
                Number(e.FreeServiceCount),

            ServiceInterval:
                free ? Number(e.ServiceInterval) : 0,

            ServiceIntervalUnit:
                free ? e.ServiceIntervalUnit : '',

            MissedServiceGraceDays:
                free ? Number(e.MissedServiceGraceDays) : 0,

            EarlyAllowanceDays:
                free ? Number(e.EarlyAllowanceDays) : 0,

            Remarks:
                e.Remarks?.trim()
                ??
                '',

            IsActive:
                e.IsActive
        };
    }



    //===========================================================
    // Create
    //===========================================================

    private saveCreate():
        void
    {
        const model:
            CreateMembershipPolicy =
            this.buildPayload();

        this.isSaving =
            true;

        this.startProgress(
            'Saving Membership Policy',
            'Creating the membership policy...'
        );

        this.withMinimumDuration(
            this.membershipPoliciesService.create(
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
                    'Membership Policy saved successfully.',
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
                            'Membership Policy created successfully.'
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
                    'Create Membership Policy Error',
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
                                'Failed to create Membership Policy.'
                            )
                        );

                        this.cdr.detectChanges();
                    }
                );
            }
        });
    }

    //===========================================================
    // Update
    //===========================================================

    private saveUpdate():
        void
    {
        const model:
            UpdateMembershipPolicy =
        {
            MembershipPolicyId:
                this.entity.MembershipPolicyId,

            ...this.buildPayload()
        };

        this.isSaving =
            true;

        this.startProgress(
            'Updating Membership Policy',
            'Updating the membership policy...'
        );

        this.withMinimumDuration(
            this.membershipPoliciesService.update(
                this.routePublicId,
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
                    'Membership Policy updated successfully.',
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
                            'Membership Policy updated successfully.'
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
                    'Update Membership Policy Error',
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
                                'Failed to update Membership Policy.'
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

        this.initializeEntity();

        this.cdr.detectChanges();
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


//===============================================================
// Numeric fields typed as text
//===============================================================

type NumberField =
    'ValidityMonths'
    | 'EnrollmentFee'
    | 'RenewalFee'
    | 'SparePartsDiscountPercent'
    | 'LubricantDiscountPercent'
    | 'AccessoriesDiscountPercent'
    | 'ServiceChargeDiscountPercent'
    | 'OutsideEnrollmentFee'
    | 'OutsideRenewalFee'
    | 'OutsideSparePartsDiscountPercent'
    | 'OutsideLubricantDiscountPercent'
    | 'OutsideAccessoriesDiscountPercent'
    | 'OutsideServiceChargeDiscountPercent'
    | 'FreeServiceCount'
    | 'ServiceInterval'
    | 'MissedServiceGraceDays'
    | 'EarlyAllowanceDays';