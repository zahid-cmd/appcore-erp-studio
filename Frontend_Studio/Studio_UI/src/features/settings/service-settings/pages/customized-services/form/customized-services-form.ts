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
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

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
    CustomizedService,
    CreateCustomizedService,
    UpdateCustomizedService,
    CustomizedServicesDefaults,
    CustomizedServiceWork,
    CustomizedServiceSubCategoryOption
}
from '../../../models/customized-services.model';

import
{
    CustomizedServicesService
}
from '../../../services/customized-services.service';

//===============================================================
// Component
//===============================================================

@Component(
{
    selector:'customized-services-form',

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
        WorkspaceArtComponent,
        StepTabsComponent,
        StepNavComponent,
        ToggleSwitchComponent,
        NotePadComponent,

        //=======================================================
        // Form Controls
        //=======================================================

        TextboxComponent,
        SearchDropdownComponent,

        //=======================================================
        // Utilities
        //=======================================================

        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./customized-services-form.html',

    styleUrls:
    [
        './customized-services-form.css'
    ]
})

//===============================================================
// Customized Service Form
//===============================================================

export class CustomizedServicesForm
implements OnInit, OnDestroy
{
    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly customizedServicesService =
        inject(CustomizedServicesService);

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

    entityId:
        string =
        '';


    //===========================================================
    // Page Header
    //===========================================================

    pageTitle:
        string =
        'Customized Services';

    entityName:
        string =
        'Customized Services';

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
        { id:'rate', label:'Rate & Ledger' },
        { id:'checklist', label:'Checklist' }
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

    subCategoryItems:
        any[]
        =
        [];

    // The motorbike brands (owner 2026-12-10)
    brandItems:
        any[]
        =
        [];

    private brands:
        { BrandManagementId: number; BrandName: string }[]
        =
        [];

    // Brand as saved (edit / view) : locked once it has one
    private savedBrandId:
        number = 0;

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
    // Customized Service sub categories (from the defaults call)
    //===========================================================

    private subCategories:
        CustomizedServiceSubCategoryOption[]
        =
        [];

    // Sub category as saved (edit / view)
    private savedSubCategoryId:
        number =
        0;

    //===========================================================
    // Entity
    //===========================================================

    entity:
        CustomizedService
        =
        this.createEmptyEntity();

    // Typed text for the numbers ("45", "650.00")
    standardMinutesText:
        string =
        '';

    serviceChargeText:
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
        CustomizedService
    {
        return {
            CustomizedServiceId:0,
            ServiceCode:'',
            ServiceSubCategoryId:0,
            BrandManagementId:0,
            BrandName:'',
            ServiceName:'',
            StandardMinutes:0,
            ServiceCharge:0,
            IncomeLedgerCode:'',
            IncomeLedgerName:'',
            Remarks:'',
            IsActive:true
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
            !!id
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
    // Initialize Entity (Add mode)
    //===========================================================

    private initializeEntity():
        void
    {
        this.entity =
            this.createEmptyEntity();

        this.syncNumberTexts();

        this.applySubCategory();

        this.setInitialFormState();
    }

    //===========================================================
    // Load Defaults (Customized Service sub categories + next codes)
    //===========================================================

    private loadDefaults():
        void
    {
        this.customizedServicesService
            .getDefaults()
            .subscribe
            ({
                next:
                (
                    response:
                        CustomizedServicesDefaults
                ):
                    void =>
                {
                    this.subCategories =
                        response.SubCategories ?? [];

                    this.brands =
                        response.Brands ?? [];

                    this.laborWorks =
                        response.LaborWorks ?? [];

                    this.buildBrandItems();

                    this.buildSubCategoryItems();

                    const touched =
                        this.hasChanges;

                    this.applySubCategory();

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
                        'Load Customized Services Defaults Error',
                        error
                    );

                    this.subCategoryItems =
                        [];

                    this.toast.error(
                        'Error',
                        this.extractErrorMessage(
                            error,
                            'Failed to load Customized Services sub categories.'
                        )
                    );

                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Build Sub Category Items
    //
    // Add : usable Customized Service sub categories only.
    // Edit / View : the row's own sub category only (locked).
    //===========================================================

    private buildSubCategoryItems():
        void
    {
        this.subCategoryItems =
            this.subCategories
                .filter(
                    item =>
                        this.isAddMode
                            ? !item.Message
                            : Number(item.ServiceSubCategoryId) ===
                              Number(this.savedSubCategoryId || this.entity.ServiceSubCategoryId)
                )
                .map(
                    item =>
                    ({
                        label:
                            `${item.SubCategoryCode} - ${item.SubCategoryName}`,

                        value:
                            Number(item.ServiceSubCategoryId)
                    })
                );

        if
        (
            this.isAddMode
            &&
            this.subCategories.length > 0
            &&
            this.subCategoryItems.length === 0
        )
        {
            this.toast.info(
                'No Customized Services Sub Category',
                this.subCategories[0].Message
                ||
                'No Customized Services sub category can take new services.'
            );
        }

        this.cdr.detectChanges();
    }

    //===========================================================
    // Selected Sub Category
    //===========================================================

    get selectedSubCategory():
        CustomizedServiceSubCategoryOption | undefined
    {
        return this.subCategories.find(
            item =>
                Number(item.ServiceSubCategoryId) ===
                Number(this.entity.ServiceSubCategoryId)
        );
    }

    //===========================================================
    // Brand (owner 2026-12-10) : motorbike brands only, a must,
    // locked after saving
    //===========================================================

    private buildBrandItems():
        void
    {
        const currentId =
            Number(this.entity.BrandManagementId ?? 0);

        const items =
            this.brands.map(x => ({ label:x.BrandName, value:Number(x.BrandManagementId) }));

        // the saved brand, when it is not offered any more (inactive)
        if (currentId > 0 && !items.some(x => x.value === currentId))
        {
            items.push({ label:this.entity.BrandName || 'Brand', value:currentId });
        }

        this.brandItems =
            items;
    }

    get isBrandLocked():
        boolean
    {
        return !this.isAddMode && this.savedBrandId > 0;
    }

    onBrandChange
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
            this.entity.BrandManagementId =
                Number(this.unwrapValue(value) ?? 0);

            // the works are of one brand : another brand starts empty
            this.entity.ChecklistLaborChartIds =
                (this.entity.ChecklistLaborChartIds ?? []).filter(
                    id => Number(this.workOf(id)?.BrandManagementId ?? 0) === Number(this.entity.BrandManagementId ?? 0));
        }

        this.refreshLedgerName();

        this.checkForChanges();

        this.cdr.detectChanges();
    }

    //===========================================================
    // Sub Category Change
    //===========================================================

    onSubCategoryChange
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
            this.entity.ServiceSubCategoryId =
                Number(this.unwrapValue(value) ?? 0);
        }

        this.applySubCategory();

        this.checkForChanges();

        this.cdr.detectChanges();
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
    // Apply Sub Category
    //
    // Add mode : code previews from the selected sub category.
    // Saved codes never change.
    //===========================================================

    private applySubCategory():
        void
    {
        const option =
            this.selectedSubCategory;

        if
        (
            this.isAddMode
        )
        {
            this.entity.ServiceCode =
                option?.NextServiceCode ?? '';

            this.entity.IncomeLedgerCode =
                option?.NextIncomeLedgerCode ?? '';
        }

        this.refreshLedgerName();
    }

    //===========================================================
    // Service Name : built, never typed (owner 2026-12-10) :
    // "<Sub Category Name> - <Brand>". The income ledger has the
    // same name. The server builds it again on save.
    //===========================================================

    private refreshLedgerName():
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        const subName =
            (this.selectedSubCategory?.SubCategoryName ?? '').trim();

        const brandName =
            (this.brands.find(x => Number(x.BrandManagementId) === Number(this.entity.BrandManagementId ?? 0))?.BrandName ?? '').trim();

        if (subName && brandName)
        {
            this.entity.ServiceName =
                `${subName} - ${brandName}`;
        }
        else if (this.isAddMode)
        {
            this.entity.ServiceName =
                '';
        }

        this.entity.IncomeLedgerName =
            (this.entity.ServiceName ?? '')
                .replace(/\s+/g, ' ')
                .trim();
    }

    onServiceNameChange():
        void
    {
        this.refreshLedgerName();

        this.onValueChange();
    }

    //===========================================================
    // Numbers (typed as text)
    //===========================================================

    private syncNumberTexts():
        void
    {
        this.standardMinutesText =
            this.entity.StandardMinutes > 0
                ? String(this.entity.StandardMinutes)
                : '';

        this.serviceChargeText =
            this.entity.ServiceCharge > 0
                ? Number(this.entity.ServiceCharge).toFixed(2)
                : '';
    }

    onStandardMinutesChange
    (
        value:
            any
    ):
        void
    {
        this.standardMinutesText =
            String(value ?? '');

        const text =
            this.standardMinutesText.trim();

        this.entity.StandardMinutes =
            !text
                ? 0
                : /^\d+$/.test(text)
                    ? Number(text)
                    : -1;

        this.onValueChange();
    }

    onServiceChargeChange
    (
        value:
            any
    ):
        void
    {
        this.serviceChargeText =
            String(value ?? '');

        const text =
            this.serviceChargeText
                .replace(/,/g, '')
                .trim();

        this.entity.ServiceCharge =
            !text
                ? 0
                : /^\d+(\.\d{0,2})?$/.test(text)
                    ? Number(text)
                    : -1;

        this.onValueChange();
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
        this.customizedServicesService
            .getById(
                this.entityId
            )
            .subscribe
            ({
                next:
                (
                    response:
                        CustomizedService
                ): void =>
                {
                    this.entity =
                    {
                        CustomizedServiceId:
                            response.CustomizedServiceId,

                        ServiceCode:
                            response.ServiceCode,

                        ServiceSubCategoryId:
                            Number(response.ServiceSubCategoryId ?? 0),

                        BrandManagementId:
                            Number(response.BrandManagementId ?? 0),

                        BrandName:
                            response.BrandName ?? '',

                        ChecklistLaborChartIds:
                            (response.Checklist ?? []).map(x => Number(x.LaborChartId)),

                        ServiceName:
                            response.ServiceName,

                        StandardMinutes:
                            Number(response.StandardMinutes ?? 0),

                        ServiceCharge:
                            Number(response.ServiceCharge ?? 0),

                        IncomeLedgerCode:
                            response.IncomeLedgerCode,

                        IncomeLedgerName:
                            response.IncomeLedgerName,

                        Remarks:
                            response.Remarks,

                        IsActive:
                            response.IsActive
                    };

                    this.savedSubCategoryId =
                        this.entity.ServiceSubCategoryId;

                    this.savedBrandId =
                        Number(this.entity.BrandManagementId ?? 0);

                    this.savedWorks =
                        response.Checklist ?? [];

                    this.syncNumberTexts();

                    this.buildSubCategoryItems();

                    this.buildBrandItems();

                    this.setInitialFormState();
                },

                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    console.error(
                        'Load Customized Service Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        'Failed to load Customized Service.'
                    );

                    this.hasChanges =
                        false;

                    this.onBackToList();
                }
            });
    }

    //===========================================================
    // Checklist (owner 2026-12-11)
    //
    // The Labor Chart works this service covers, of its own brand.
    // The list prints on the job card and a Service Campaign waives
    // exactly these works.
    //===========================================================

    private laborWorks:
        CustomizedServiceWork[] = [];

    // The works as saved : one may be inactive now and not offered
    private savedWorks:
        CustomizedServiceWork[] = [];

    // The add box : the work picked, added by the Add button
    workPick:
        any = null;

    onPickWork
    (
        value?:
            any
    ):
        void
    {
        const id =
            Number(this.unwrapValue(value) ?? 0);

        this.workPick =
            id > 0 ? id : null;

        this.cdr.detectChanges();
    }

    // Clear All : an empty list again (nothing is saved until Update)
    onClearWorks():
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        this.entity.ChecklistLaborChartIds =
            [];

        this.workPick =
            null;

        this.checkForChanges();

        this.cdr.detectChanges();
    }

    // All : every work of the brand that is not on the list yet
    onAddAllWorks():
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        const more =
            this.workItems.map(x => Number(x.value));

        if
        (
            more.length === 0
        )
        {
            return;
        }

        this.entity.ChecklistLaborChartIds =
            [...(this.entity.ChecklistLaborChartIds ?? []), ...more];

        this.workPick =
            null;

        this.checkForChanges();

        this.cdr.detectChanges();
    }

    private workOf
    (
        id:
            number
    ):
        CustomizedServiceWork | undefined
    {
        return this.laborWorks.find(x => Number(x.LaborChartId) === Number(id))
            ?? this.savedWorks.find(x => Number(x.LaborChartId) === Number(id));
    }

    get checklistRows():
        CustomizedServiceWork[]
    {
        return (this.entity.ChecklistLaborChartIds ?? [])
            .map(id => this.workOf(id))
            .filter((x): x is CustomizedServiceWork => !!x);
    }

    get workItems():
        any[]
    {
        const brandId =
            Number(this.entity.BrandManagementId ?? 0);

        const taken =
            new Set((this.entity.ChecklistLaborChartIds ?? []).map(Number));

        return this.laborWorks
            .filter(x => Number(x.BrandManagementId) === brandId && !taken.has(Number(x.LaborChartId)))
            // by Labor Code, not by name (owner 2026-12-11)
            .sort((a, b) => String(a.LaborCode ?? '').localeCompare(String(b.LaborCode ?? '')))
            .map(x => ({
                // "Work - Section || Code || Taka 50" (owner 2026-12-11)
                label:`${x.OperationName}${x.Section ? ' - ' + x.Section : ''} || ${x.LaborCode} || Taka ${Number(x.ServiceCharge ?? 0).toLocaleString('en-US', { maximumFractionDigits:2 })}`,
                value:Number(x.LaborChartId)
            }));
    }

    get checklistMinutes():
        number
    {
        return this.checklistRows.reduce((sum, x) => sum + Number(x.StandardMinutes ?? 0), 0);
    }

    get checklistCharge():
        number
    {
        return this.checklistRows.reduce((sum, x) => sum + Number(x.ServiceCharge ?? 0), 0);
    }

    onAddWork():
        void
    {
        const id =
            Number(this.workPick ?? 0);

        if
        (
            !(id > 0)
            ||
            this.isViewMode
        )
        {
            return;
        }

        const ids =
            this.entity.ChecklistLaborChartIds ?? [];

        if
        (
            !ids.includes(id)
        )
        {
            this.entity.ChecklistLaborChartIds =
                [...ids, id];
        }

        this.workPick =
            id;

        this.cdr.detectChanges();

        this.workPick =
            null;

        this.checkForChanges();

        this.cdr.detectChanges();
    }

    onRemoveWork
    (
        id:
            number
    ):
        void
    {
        this.entity.ChecklistLaborChartIds =
            (this.entity.ChecklistLaborChartIds ?? []).filter(x => Number(x) !== Number(id));

        this.checkForChanges();

        this.cdr.detectChanges();
    }

    onMoveWork
    (
        index:
            number,
        step:
            number
    ):
        void
    {
        const ids =
            [...(this.entity.ChecklistLaborChartIds ?? [])];

        const to =
            index + step;

        if
        (
            to < 0
            ||
            to >= ids.length
        )
        {
            return;
        }

        [ids[index], ids[to]] =
            [ids[to], ids[index]];

        this.entity.ChecklistLaborChartIds =
            ids;

        this.checkForChanges();

        this.cdr.detectChanges();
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

        //=======================================================
        // Validation
        //=======================================================

        const option =
            this.selectedSubCategory;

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
                    !(Number(this.entity.ServiceSubCategoryId) > 0),
                message:
                    'Service Sub Category is required.'
            },
            {
                failed:
                    this.isAddMode
                    &&
                    !!option?.Message,
                message:
                    option?.Message ?? ''
            },
            {
                failed:
                    !(Number(this.entity.BrandManagementId ?? 0) > 0),
                message:
                    'Brand is required.'
            },
            {
                failed:
                    !this.entity.ServiceName?.trim(),
                message:
                    'Service Name is required.'
            },
            {
                failed:
                    !(this.entity.StandardMinutes >= 1 && this.entity.StandardMinutes <= 1440),
                message:
                    'Standard Time must be a whole number of minutes between 1 and 1440.'
            },
            {
                failed:
                    !(this.entity.ServiceCharge > 0),
                message:
                    'Service Charge must be an amount more than 0 (e.g. 650 or 650.50).'
            },
            {
                failed:
                    !this.entity.ServiceCode?.trim(),
                message:
                    'Service Code could not be prepared. Select the Service Sub Category again.'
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
        CreateCustomizedService
    {
        return {
            ServiceCode:
                this.entity.ServiceCode.trim(),

            ServiceSubCategoryId:
                Number(this.entity.ServiceSubCategoryId),

            BrandManagementId:
                Number(this.entity.BrandManagementId ?? 0) || null,

            ChecklistLaborChartIds:
                [...(this.entity.ChecklistLaborChartIds ?? [])],

            ServiceName:
                this.entity.ServiceName.trim(),

            StandardMinutes:
                this.entity.StandardMinutes,

            ServiceCharge:
                this.entity.ServiceCharge,

            IncomeLedgerCode:
                this.entity.IncomeLedgerCode,

            IncomeLedgerName:
                this.entity.IncomeLedgerName,

            Remarks:
                this.entity.Remarks?.trim()
                ??
                '',

            IsActive:
                this.entity.IsActive
        };
    }

    //===========================================================
    // Create
    //===========================================================

    private saveCreate():
        void
    {
        const model:
            CreateCustomizedService =
            this.buildPayload();

        this.isSaving =
            true;

        this.startProgress(
            'Saving Customized Service',
            'Creating customized service and its income ledger...'
        );

        this.withMinimumDuration(
            this.customizedServicesService.create(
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
                    'Customized Service saved successfully.',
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
                            'Customized Service created successfully.'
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
                    'Create Customized Service Error',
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
                                'Failed to create Customized Service.'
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
            UpdateCustomizedService =
        {
            CustomizedServiceId:
                this.entity.CustomizedServiceId,

            ...this.buildPayload()
        };

        this.isSaving =
            true;

        this.startProgress(
            'Updating Customized Service',
            'Updating customized service and its income ledger...'
        );

        this.withMinimumDuration(
            this.customizedServicesService.update(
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
                    'Customized Service updated successfully.',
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
                            'Customized Service updated successfully.'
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
                    'Update Customized Service Error',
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
                                'Failed to update Customized Service.'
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

    // Service Sub Category is locked once saved
    get isSubCategoryLocked():
        boolean
    {
        return !this.isAddMode;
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