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
    LogoStudioComponent
}
from '../../../../../../shared/components/controls/logo-studio/logo-studio';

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
    ProductCategory,
    CreateProductCategory,
    UpdateProductCategory,
    PRODUCT_CATEGORY_TYPES
}
from '../../../models/product-category.model';

import
{
    ProductCategoryService
}
from '../../../services/product-category.service';

import
{
    BrandManagement
}
from '../../../models/brand-management.model';

import
{
    BrandManagementService
}
from '../../../services/brand-management.service';

//===============================================================
// Component
//===============================================================

@Component(
{
    selector:'product-category-form',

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

        ToggleSwitchComponent,

        NotePadComponent,

        StepNavComponent,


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

    templateUrl:'./product-category-form.html',

    styleUrls:
    [
        './product-category-form.css'
    ]
})

//===============================================================
// Product Category Form
//===============================================================

export class ProductCategoryForm
implements OnInit, OnDestroy
{
    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly productCategoryService =
        inject(ProductCategoryService);

    private readonly brandService =
        inject(BrandManagementService);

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
        'Product Category';

    entityName:
        string =
        'Product Category';

    //===========================================================
    // Selected Tab
    //===========================================================

    selectedTab:
        string =
        'general';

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
        { id:'general', label:'Category' },
        { id:'groups', label:'Account Groups' }
    ];

    //===========================================================
    // Tabs
    //===========================================================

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

    //===========================================================
    // Tab Title
    //===========================================================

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
    // Sub Category Creation Items
    //===========================================================

    subCategoryCreationItems:
        any[]
        =
        [
            {
                label:'Yes',
                value:true
            },
            {
                label:'No',
                value:false
            }
        ];

    //===========================================================
    // Category Type Items
    //===========================================================

    categoryTypeItems:
        any[]
        =
        PRODUCT_CATEGORY_TYPES.map(
            type =>
            ({
                label:type,
                value:type
            })
        );

    //===========================================================
    // Brand Items
    //
    // Active brands, plus the category's own brand when it has
    // since been made inactive (so edit / view still shows it).
    //===========================================================

    brandItems:
        any[]
        =
        [];

    private brands:
        BrandManagement[]
        =
        [];

    // Next Category Code per type, from the defaults call
    // ({ 'Motor Bikes': 'MB-001', ... })
    private nextTypeCodes:
        Record<string, string>
        =
        {};

    // Sales group code per type (CLS-005 / 006 / 008), from the
    // defaults call ({ 'spare parts': 'GRP-006-004', ... })
    private nextSalesGroupCodes:
        Record<string, string>
        =
        {};

    // Category Type as saved on the server ('' for new / older rows)
    private savedCategoryType:
        string
        =
        '';

    //===========================================================
    // Status Items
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
        ProductCategory
        =
        this.createEmptyEntity();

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
        this.loadBrands();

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
        ProductCategory
    {
        return {
            ProductCategoryId:0,
            CategoryCode:'',
            CategoryName:'',
            CategoryType:'',
            BrandManagementId:0,
            InventoryGroupCode:'',
            WipGroupCode:'',
            CogsGroupCode:'',
            InventoryGroupName:'',
            WipGroupName:'',
            CogsGroupName:'',
            SubCategoryCreationAllowed:true,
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

        //=======================================================
        // Resolve Mode
        //=======================================================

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

        //=======================================================
        // Resolve Entity Id
        //=======================================================

        const id =
            this.resolveEntityId();

        //=======================================================
        // Existing Entity
        //=======================================================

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

        //=======================================================
        // New Entity
        //=======================================================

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
    // Initialize Entity
    //===========================================================

    private initializeEntity():
        void
    {
        this.entity =
            this.createEmptyEntity();

        this.setInitialFormState();

        this.generateDefaults();
    }

    //===========================================================
    // Generate Defaults
    //===========================================================

    private generateDefaults():
        void
    {
        if
        (
            !!this.entityId
        )
        {
            return;
        }

        this.productCategoryService
            .getDefaults()
            .subscribe
            ({
                next:
                (
                    response:
                        any
                ):
                    void =>
                {
                    const rawTypeCodes =
                        response?.TypeCodes
                        ??
                        response?.typeCodes
                        ??
                        {};

                    this.nextTypeCodes =
                        {};

                    for
                    (
                        const key
                        of Object.keys(rawTypeCodes)
                    )
                    {
                        this.nextTypeCodes[key.toLowerCase()] =
                            String(rawTypeCodes[key] ?? '').trim();
                    }

                    const rawSalesCodes =
                        response?.SalesGroupCodes
                        ??
                        response?.salesGroupCodes
                        ??
                        {};

                    this.nextSalesGroupCodes =
                        {};

                    for
                    (
                        const key
                        of Object.keys(rawSalesCodes)
                    )
                    {
                        this.nextSalesGroupCodes[key.toLowerCase()] =
                            String(rawSalesCodes[key] ?? '').trim();
                    }

                    this.entity.InventoryGroupCode =
                        String(
                            response?.InventoryGroupCode
                            ??
                            response?.inventoryGroupCode
                            ??
                            ''
                        ).trim();

                    this.entity.WipGroupCode =
                        String(
                            response?.WipGroupCode
                            ??
                            response?.wipGroupCode
                            ??
                            ''
                        ).trim();

                    this.entity.CogsGroupCode =
                        String(
                            response?.CogsGroupCode
                            ??
                            response?.cogsGroupCode
                            ??
                            ''
                        ).trim();

                    // A type may already be picked while this loaded
                    this.applyTypeCode();

                    //===========================================
                    // Auto-filled values are the new baseline,
                    // unless the user has already picked a type
                    //===========================================

                    if
                    (
                        !this.entity.CategoryType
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
                        'Generate Product Category Defaults Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        this.extractErrorMessage(
                            error,
                            'Failed to generate Product Category defaults.'
                        )
                    );
                }
            });
    }

    //===========================================================
    // Load Brands
    //===========================================================

    private loadBrands():
        void
    {
        this.brandService
            .getAll()
            .subscribe
            ({
                next:
                (
                    response:
                        BrandManagement[]
                ):
                    void =>
                {
                    this.brands =
                        (response ?? [])
                            .slice()
                            .sort(
                                (a, b) =>
                                    (a.BrandName ?? '')
                                        .localeCompare(
                                            b.BrandName ?? ''
                                        )
                            );

                    this.buildBrandItems();
                },

                error:
                (
                    error:
                        unknown
                ):
                    void =>
                {
                    console.error(
                        'Load Brands Error',
                        error
                    );

                    this.brandItems =
                        [];

                    this.toast.error(
                        'Error',
                        'Failed to load brands.'
                    );

                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Build Brand Items
    //===========================================================

    private buildBrandItems():
        void
    {
        const currentId =
            Number(
                this.entity.BrandManagementId
                ??
                0
            );

        // A Parts & Accessories brand is never offered for a Motor
        // Bikes category (2026-11-21, Brand Management tabs)
        const forBikes =
            (this.entity.CategoryType ?? '').trim().toLowerCase() === 'motor bikes';

        this.brandItems =
            this.brands
                .filter(
                    brand =>
                        (
                            brand.Status
                            ||
                            Number(brand.BrandManagementId) ===
                            currentId
                        )
                        &&
                        (
                            !forBikes
                            ||
                            brand.BrandKind !== 'PartsAccessories'
                        )
                )
                .map(
                    brand =>
                    ({
                        label:
                            brand.Status
                                ? brand.BrandName
                                : `${brand.BrandName} (Inactive)`,

                        value:
                            Number(brand.BrandManagementId)
                    })
                );

        this.cdr.detectChanges();
    }

    //===========================================================
    // Category Type / Brand Change
    //
    // Category Name = "<Category Type> - <Brand Name>",
    // e.g. "Motor Bikes - Yadea". The server builds the same name
    // (and the three group names "<class prefix> - <Name>");
    // the values here are a preview.
    // Accessories : Category Name is typed (editable), the group
    // names still follow it.
    //===========================================================

    onCategoryTypeChange
    (
        value?:
            any
    ):
        void
    {
        // Take the selected value directly, so the code never
        // waits for the two-way binding
        if
        (
            value !== undefined
        )
        {
            this.entity.CategoryType =
                String(this.unwrapValue(value) ?? '');
        }

        // New category : code switches instantly (MB / SP / AC)
        this.applyTypeCode();

        // Motor Bikes : a Parts & Accessories brand is not offered,
        // and one that was picked before the type is taken away
        if
        (
            (this.entity.CategoryType ?? '').trim().toLowerCase() === 'motor bikes'
            &&
            this.brands.some(
                brand =>
                    Number(brand.BrandManagementId) === Number(this.entity.BrandManagementId ?? 0)
                    &&
                    brand.BrandKind === 'PartsAccessories')
        )
        {
            this.entity.BrandManagementId =
                null as any;
        }

        this.buildBrandItems();

        this.onNameSourceChange();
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
        }

        this.onNameSourceChange();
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
    // Category Code for the chosen type (add mode only)
    //===========================================================

    private applyTypeCode():
        void
    {
        if
        (
            !this.isAddMode
        )
        {
            return;
        }

        const type =
            (this.entity.CategoryType ?? '')
                .trim()
                .toLowerCase();

        this.entity.CategoryCode =
            type
                ? this.nextTypeCodes[type] ?? ''
                : '';

        this.entity.SalesGroupCode =
            type
                ? this.nextSalesGroupCodes[type] ?? ''
                : '';

        const salesName =
            (this.entity.CategoryName ?? '').trim();

        this.entity.SalesGroupName =
            salesName && this.entity.SalesGroupCode
                ? `Sales - ${salesName}`
                : '';

        this.cdr.detectChanges();
    }

    // Category Type "Accessories" : the name is typed by the user
    get isAccessories():
        boolean
    {
        return (this.entity.CategoryType ?? '')
            .trim()
            .toLowerCase()
            ===
            'accessories';
    }


    // The last name this form generated (to know whether the
    // current name was typed or built)
    private lastAutoName:
        string =
        '';


    onNameSourceChange():
        void
    {
        if
        (
            this.isViewMode
        )
        {
            return;
        }

        //=======================================================
        // Accessories : name is typed, not generated. A name that
        // was generated for another type is cleared once.
        //=======================================================

        if
        (
            this.isAccessories
        )
        {
            if
            (
                this.entity.CategoryName
                &&
                this.entity.CategoryName === this.lastAutoName
            )
            {
                this.entity.CategoryName =
                    '';
            }

            this.lastAutoName =
                '';

            this.refreshGroupNames();

            return;
        }

        //=======================================================
        // Motor Bikes / Spare Parts / Lubricants :
        // "<Category Type> - <Brand Name>"
        //=======================================================

        const brandName =
            this.brands
                .find(
                    brand =>
                        Number(brand.BrandManagementId) ===
                        Number(this.entity.BrandManagementId)
                )
                ?.BrandName
                ?.trim()
            ??
            '';

        const categoryType =
            this.entity.CategoryType?.trim()
            ??
            '';

        const categoryName =
            brandName && categoryType
                ? `${categoryType} - ${brandName}`
                : '';

        this.entity.CategoryName =
            categoryName;

        this.lastAutoName =
            categoryName;

        this.refreshGroupNames();
    }


    // Accessories : the typed Category Name changed
    onCategoryNameChange():
        void
    {
        if
        (
            !this.isAccessories
            ||
            this.isViewMode
        )
        {
            return;
        }

        this.refreshGroupNames();
    }


    // Group names follow the Category Name : "<prefix> - <Name>"
    private refreshGroupNames():
        void
    {
        const categoryName =
            (this.entity.CategoryName ?? '')
                .trim();

        this.entity.InventoryGroupName =
            categoryName
                ? `INV - ${categoryName}`
                : '';

        this.entity.WipGroupName =
            categoryName
                ? `WIP - ${categoryName}`
                : '';

        this.entity.CogsGroupName =
            categoryName
                ? `COGS - ${categoryName}`
                : '';

        // Preview : the server names it "Sales - <Name>"
        this.entity.SalesGroupName =
            categoryName && this.entity.SalesGroupCode
                ? `Sales - ${categoryName}`
                : '';

        this.checkForChanges();

        this.cdr.detectChanges();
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
        this.productCategoryService
            .getById(
                this.entityId
            )
            .subscribe
            ({
                next:
                (
                    response:
                        any
                ): void =>
                {
                    this.entity =
                    {
                        ProductCategoryId:
                            Number(
                                response?.ProductCategoryId
                                ??
                                response?.productCategoryId
                                ??
                                0
                            ),

                        CategoryCode:
                            response?.CategoryCode
                            ??
                            response?.categoryCode
                            ??
                            '',

                        CategoryName:
                            response?.CategoryName
                            ??
                            response?.categoryName
                            ??
                            '',

                        CategoryType:
                            response?.CategoryType
                            ??
                            response?.categoryType
                            ??
                            '',

                        BrandManagementId:
                            Number(
                                response?.BrandManagementId
                                ??
                                response?.brandManagementId
                                ??
                                0
                            ),

                        InventoryGroupCode:
                            response?.InventoryGroupCode
                            ??
                            response?.inventoryGroupCode
                            ??
                            '',

                        WipGroupCode:
                            response?.WipGroupCode
                            ??
                            response?.wipGroupCode
                            ??
                            '',

                        CogsGroupCode:
                            response?.CogsGroupCode
                            ??
                            response?.cogsGroupCode
                            ??
                            '',

                        SalesGroupCode:
                            response?.SalesGroupCode ?? response?.salesGroupCode ?? '',

                        SalesGroupName:
                            response?.SalesGroupName ?? response?.salesGroupName ?? '',

                        InventoryGroupName:
                            response?.InventoryGroupName
                            ??
                            response?.inventoryGroupName
                            ??
                            '',

                        WipGroupName:
                            response?.WipGroupName
                            ??
                            response?.wipGroupName
                            ??
                            '',

                        CogsGroupName:
                            response?.CogsGroupName
                            ??
                            response?.cogsGroupName
                            ??
                            '',

                        SubCategoryCreationAllowed:
                            Boolean(
                                response?.SubCategoryCreationAllowed
                                ??
                                response?.subCategoryCreationAllowed
                                ??
                                false
                            ),

                        Remarks:
                            response?.Remarks
                            ??
                            response?.remarks
                            ??
                            '',

                        IsActive:
                            Boolean(
                                response?.IsActive
                                ??
                                response?.isActive
                                ??
                                true
                            )
                    };

                    this.savedCategoryType =
                        this.entity.CategoryType;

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
                        'Load Product Category Error',
                        error
                    );

                    this.toast.error(
                        'Error',
                        'Failed to load Product Category.'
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
    // Tab Change
    //===========================================================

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

    //===========================================================
    // Save
    //===========================================================

    onSave():
        void
    {
        //=======================================================
        // Guards
        //=======================================================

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

        if
        (
            !this.entity.CategoryType?.trim()
        )
        {
            this.toast.error(
                'Validation',
                'Category Type is required.'
            );

            return;
        }

        if
        (
            !(Number(this.entity.BrandManagementId) > 0)
        )
        {
            this.toast.error(
                'Validation',
                'Brand is required.'
            );

            return;
        }

        const requiredFields:
            {
                value:
                    string | undefined;
                message:
                    string;
            }[] =
        [
            {
                value:this.entity.CategoryCode,
                message:'Category Code is required.'
            },
            {
                value:this.entity.CategoryName,
                message:
                    this.isAccessories
                        ? 'Category Name is required.'
                        : 'Category Name could not be built. Select the Category Type and Brand again.'
            },
            {
                value:this.entity.InventoryGroupCode,
                message:'Inventory Group Code is required.'
            },
            {
                value:this.entity.WipGroupCode,
                message:'WIP Group Code is required.'
            },
            {
                value:this.entity.CogsGroupCode,
                message:'COGS Group Code is required.'
            },
            {
                value:this.entity.InventoryGroupName,
                message:'Inventory Group Name is required.'
            },
            {
                value:this.entity.WipGroupName,
                message:'WIP Group Name is required.'
            },
            {
                value:this.entity.CogsGroupName,
                message:'COGS Group Name is required.'
            }
        ];

        for
        (
            const field
            of requiredFields
        )
        {
            if
            (
                !field.value?.trim()
            )
            {
                this.toast.error(
                    'Validation',
                    field.message
                );

                return;
            }
        }

        //=======================================================
        // Add / Update
        //=======================================================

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
        CreateProductCategory
    {
        return {
            CategoryCode:
                this.entity.CategoryCode.trim(),

            CategoryName:
                this.entity.CategoryName.trim(),

            CategoryType:
                this.entity.CategoryType.trim(),

            BrandManagementId:
                Number(this.entity.BrandManagementId),

            InventoryGroupCode:
                this.entity.InventoryGroupCode.trim(),

            WipGroupCode:
                this.entity.WipGroupCode.trim(),

            CogsGroupCode:
                this.entity.CogsGroupCode.trim(),

            InventoryGroupName:
                this.entity.InventoryGroupName.trim(),

            WipGroupName:
                this.entity.WipGroupName.trim(),

            CogsGroupName:
                this.entity.CogsGroupName.trim(),

            SubCategoryCreationAllowed:
                this.entity.SubCategoryCreationAllowed,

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
            CreateProductCategory =
            this.buildPayload();

        this.isSaving =
            true;

        this.startProgress(
            'Saving Product Category',
            'Creating product category and its Inventory, WIP and COGS account groups...'
        );

        this.withMinimumDuration(
            this.productCategoryService.create(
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
                    'Product Category saved successfully.',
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
                            'Product Category created successfully.'
                        );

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
                    'Create Product Category Error',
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
                                'Failed to create Product Category.'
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
            UpdateProductCategory =
        {
            ProductCategoryId:
                this.entity.ProductCategoryId,

            ...this.buildPayload()
        };

        this.isSaving =
            true;

        this.startProgress(
            'Updating Product Category',
            'Updating product category and its account groups...'
        );

        this.withMinimumDuration(
            this.productCategoryService.update(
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
                    'Product Category updated successfully.',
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
                            'Product Category updated successfully.'
                        );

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
                    'Update Product Category Error',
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
                                'Failed to update Product Category.'
                            )
                        );

                        this.cdr.detectChanges();
                    }
                );
            }
        });
    }

    //===========================================================
    // Progress : Start (animated easing toward ceiling)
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

        const listRoute =
        [
            '/settings',
            'product-settings',
            'product-category',
            'list'
        ];

        if
        (
            !this.hasChanges
        )
        {
            void this.router.navigate(
                listRoute
            );

            return;
        }

        this.confirmDialog.open(
            'Cancel Changes',
            'Any unsaved changes will be lost. Do you want to leave this page?',
            () =>
            {
                void this.router.navigate(
                    listRoute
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

    // Category Type sets the code prefix, so it is locked once saved
    get isCategoryTypeLocked():
        boolean
    {
        return !this.isAddMode
            &&
            !!this.savedCategoryType;
    }

    //===========================================================
    // Close
    //===========================================================

    close():
        void
    {
        this.onBackToList();
    }

    //===========================================================
    // Refresh
    //===========================================================

    refresh():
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
            ||
            this.isViewMode
        )
        {
            this.loadEntity();

            return;
        }

        this.initializeEntity();

        this.cdr.detectChanges();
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
