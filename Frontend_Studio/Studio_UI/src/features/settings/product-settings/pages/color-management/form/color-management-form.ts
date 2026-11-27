// PAGE-CLONED : Company -> Color Management (cleaned: logo / image hub removed)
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
    Observable,
    defer,
    timer,
    throwError,
    delayWhen,
    catchError,
    switchMap
}
from 'rxjs';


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
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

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
    ColorManagement,

    CreateColorManagement,

    UpdateColorManagement,

    ColorManagementDefaults
}
from '../../../models/color-management.model';

import
{
    cleanHex,
    colorShade,
    nameShade,
    shadeToHex
}
from '../../../models/color-shade';

import
{
    ColorManagementService
}
from '../../../services/color-management.service';


//===============================================================
// Component
//===============================================================

@Component(
{
    selector:'color-management-form',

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

        SearchDropdownComponent,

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


    templateUrl:'./color-management-form.html',


    styleUrls:
    [
        './color-management-form.css'
    ]
})


export class ColorManagementForm
implements OnInit, OnDestroy
{

    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly route =
        inject(ActivatedRoute);


    private readonly router =
        inject(Router);


    private readonly colorManagementservice =
        inject(ColorManagementService);


    private readonly confirmDialog =
        inject(ConfirmDialogService);


    private readonly progressDialog =
        inject(ProgressDialogService);


    private readonly toast =
        inject(ToastService);


    private readonly cdr =
        inject(ChangeDetectorRef);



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
        'Color Management';


    entityName:
        string =
        'Color';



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
        ColorManagement
    =
    {
        ColorManagementId:0,

        ColorCode:'',

        ColorName:'',

        Remarks:'',

        Status:true
    };



    //===========================================================
    // Form State
    //===========================================================

    private originalEntity:
        string =
        '';


    hasChanges:
        boolean =
        false;


    // Prevents double submit while Save / Update is running
    isSaving:
        boolean =
        false;



    //===========================================================
    // Progress Dialog Settings
    //===========================================================

    // Minimum time the dialog stays open
    private readonly MIN_PROGRESS_MS:
        number =
        5000;


    // Animation tick
    private readonly PROGRESS_TICK_MS:
        number =
        100;


    // Highest % reached before the server answers
    private readonly PROGRESS_CEILING:
        number =
        90;


    // How long 100% is shown before closing
    private readonly PROGRESS_COMPLETE_HOLD_MS:
        number =
        600;


    private progressTimer?:
        number;


    private progressValue:
        number =
        0;



    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        this.initializeMode();

        this.loadSingleColors();
    }

    //===========================================================
    // Two-color (2026-11-21)
    //
    // A colour is Single (the typed name) or Two-color : two single
    // colours picked here; the name is built from them in the order
    // picked ("Black Blue"). The server keeps the rules : the two
    // must differ, the same pair exists once (Black Blue = Blue
    // Black) and a single colour cannot be typed as two colours.
    //===========================================================

    // the single colours (for the two dropdowns)
    private singleColors:
        ColorManagement[] =
        [];

    colorItems:
        { label:string; value:number; swatch:string }[] =
        [];

    // what the user chose on the switch (null = as saved)
    private twoColorChosen:
        boolean | null =
        null;

    get isTwoColor():
        boolean
    {
        return this.twoColorChosen
            ??
            (!!this.entity.FirstColorId || !!this.entity.SecondColorId);
    }

    private loadSingleColors():
        void
    {
        this.colorManagementservice
            .getAll()
            .subscribe
            ({
                next:
                (
                    response:
                        any[]
                ):
                    void =>
                {
                    this.singleColors =
                        (response ?? [])
                            .map(
                                (item:any) =>
                                ({
                                    ColorManagementId:
                                        Number(item?.ColorManagementId ?? item?.colorManagementId ?? 0),
                                    ColorCode:
                                        item?.ColorCode ?? item?.colorCode ?? '',
                                    ColorName:
                                        item?.ColorName ?? item?.colorName ?? '',
                                    FirstColorId:
                                        item?.FirstColorId ?? item?.firstColorId ?? null,
                                    SecondColorId:
                                        item?.SecondColorId ?? item?.secondColorId ?? null,

                                    ColorHex:
                                        cleanHex(item?.ColorHex ?? item?.colorHex),

                                    Remarks:
                                        '',
                                    Status:
                                        Boolean(item?.Status ?? item?.status ?? true)
                                }))
                            .filter(
                                (item:ColorManagement) =>
                                    !item.FirstColorId && !item.SecondColorId)
                            .sort(
                                (a:ColorManagement, b:ColorManagement) =>
                                    a.ColorName.localeCompare(b.ColorName));

                    this.buildColorItems();
                },

                error:
                ():
                    void =>
                {
                    // the page still saves single colours
                    this.singleColors =
                        [];

                    this.buildColorItems();
                }
            });
    }

    // active single colours, never this colour itself; a colour
    // that is already picked stays in the list even when inactive
    private buildColorItems():
        void
    {
        const own =
            Number(this.entity.ColorManagementId ?? 0);

        const picked =
            [Number(this.entity.FirstColorId ?? 0), Number(this.entity.SecondColorId ?? 0)];

        this.colorItems =
            this.singleColors
                .filter(
                    item =>
                        item.ColorManagementId !== own
                        &&
                        (item.Status || picked.includes(item.ColorManagementId)))
                .map(
                    item =>
                    ({
                        label:
                            item.Status ? item.ColorName : `${item.ColorName} (Inactive)`,
                        value:
                            item.ColorManagementId,

                        // the colour itself, shown at the right of the
                        // row (as on Motor Bikes); unknown names show none
                        swatch:
                            colorShade(item)
                    }));

        // the colour picked on one side is not offered on the other
        // ("Black Black" cannot be picked)
        this.firstItems =
            this.colorItems.filter(item => item.value !== picked[1]);

        this.secondItems =
            this.colorItems.filter(item => item.value !== picked[0]);

        this.cdr.detectChanges();
    }

    // the colour name as a CSS colour ("Grey" -> grey)
    private cssColor
    (
        name:
            string
    ):
        string
    {
        const css =
            String(name ?? '')
                .toLowerCase()
                .replace(/[^a-z]/g, '');

        return css && CSS.supports('color', css)
            ? css
            : '';
    }

    // Shade (2026-11-22) : the exact colour of a single colour.
    // None picked = the one the name gives ("Red"), if any.
    get shadeSaved():
        string
    {
        return cleanHex(this.entity.ColorHex);
    }

    // what the chip shows
    get shadeCss():
        string
    {
        return this.shadeSaved || nameShade(this.entity.ColorName);
    }

    // what the colour picker starts from
    get shadePickerValue():
        string
    {
        return (shadeToHex(this.shadeCss) || '#FFFFFF').toLowerCase();
    }

    get shadeCaption():
        string
    {
        return this.shadeSaved
            ? this.shadeSaved
            : this.shadeCss
                ? 'From the name : pick to set the exact shade'
                : 'No shade yet : pick one';
    }

    onShadePick
    (
        event:
            Event
    ):
        void
    {
        this.entity.ColorHex =
            cleanHex((event.target as HTMLInputElement | null)?.value);

        this.onValueChange();
    }

    // back to the shade the name gives
    clearShade():
        void
    {
        this.entity.ColorHex = '';

        this.onValueChange();
    }

    // the live palette of a two-colour (beside the name) : the
    // first colour left, the second right; a colour that is not
    // picked yet (or has no CSS colour) shows empty
    get pairPalette():
        string
    {
        const css =
            (id:number | null | undefined):string =>
                colorShade(
                    this.singleColors.find(item => item.ColorManagementId === Number(id ?? 0)))
                ||
                'transparent';

        return `linear-gradient(90deg, ${css(this.entity.FirstColorId)} 50%, ${css(this.entity.SecondColorId)} 50%)`;
    }

    // the words beside the palette : "Grey + Green"
    get pairCaption():
        string
    {
        const name =
            (id:number | null | undefined):string =>
                this.singleColors.find(item => item.ColorManagementId === Number(id ?? 0))?.ColorName ?? '';

        const first =
            name(this.entity.FirstColorId);

        const second =
            name(this.entity.SecondColorId);

        return first && second
            ? `${first} + ${second}`
            : 'Pick the two colours';
    }

    firstItems:
        { label:string; value:number; swatch:string }[] =
        [];

    secondItems:
        { label:string; value:number; swatch:string }[] =
        [];

    onTwoColorToggle
    (
        value:
            any
    ):
        void
    {
        this.twoColorChosen =
            !!value;

        if
        (
            !this.twoColorChosen
        )
        {
            this.entity.FirstColorId =
                null;

            this.entity.SecondColorId =
                null;
        }
        else
        {
            this.buildPairName();
        }

        this.onValueChange();
    }

    onPairChange
    (
        which:
            'first' | 'second',
        value:
            any
    ):
        void
    {
        const picked =
            value !== null && typeof value === 'object' && 'value' in value
                ? value.value
                : value;

        const id =
            Number(picked ?? 0) > 0 ? Number(picked) : null;

        if
        (
            which === 'first'
        )
        {
            this.entity.FirstColorId =
                id;
        }
        else
        {
            this.entity.SecondColorId =
                id;
        }

        this.buildColorItems();

        this.buildPairName();

        this.onValueChange();
    }

    // the name of a two-colour : "<first> <second>" (a preview; the
    // server builds the same name)
    private buildPairName():
        void
    {
        const name =
            (id:number | null | undefined):string =>
                this.singleColors.find(item => item.ColorManagementId === Number(id ?? 0))?.ColorName ?? '';

        this.entity.ColorName =
            `${name(this.entity.FirstColorId)} ${name(this.entity.SecondColorId)}`.trim();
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
    // Initialize Mode
    //===========================================================

    private initializeMode():
        void
    {
        const url =
            this.router.url.toLowerCase();


        //=======================================================
        // View Mode
        //=======================================================

        if
        (
            url.includes('/view/')
        )
        {
            this.mode =
                'view';
        }


        //=======================================================
        // Edit Mode
        //=======================================================

        else if
        (
            url.includes('/edit/')
        )
        {
            this.mode =
                'edit';
        }


        //=======================================================
        // Add Mode
        //=======================================================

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
        {
        ColorManagementId:0,

        ColorCode:'',

        ColorName:'',

        Remarks:'',

        Status:true
    };


        this.twoColorChosen =
            null;

        this.buildColorItems();

        this.setInitialFormState();

        this.loadDefaults();
    }



    //===========================================================
    // Load Defaults (next color code for a new color)
    //===========================================================

    private loadDefaults():
        void
    {
        this.colorManagementservice
            .getDefaults()
            .subscribe
            ({
                next:
                (
                    defaults:
                        ColorManagementDefaults
                ): void =>
                {
                    if
                    (
                        this.mode !== 'add'
                    )
                    {
                        return;
                    }


                    this.entity.ColorCode =
                        defaults.Code ?? '';


                    // The generated code is not a user change
                    this.setInitialFormState();
                },


                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    // The server generates the code on save anyway
                    console.error(
                        'Load Color Defaults Error',

                        error
                    );
                }
            });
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
        this.colorManagementservice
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
                        ColorManagementId:
                            Number(response?.ColorManagementId ?? response?.colorManagementId ?? 0),

                        ColorCode:
                            response?.ColorCode ?? response?.colorCode ?? '',

                        ColorName:
                            response?.ColorName ?? response?.colorName ?? '',

                        FirstColorId:
                            response?.FirstColorId ?? response?.firstColorId ?? null,

                        SecondColorId:
                            response?.SecondColorId ?? response?.secondColorId ?? null,

                        ColorHex:
                            cleanHex(response?.ColorHex ?? response?.colorHex),

                        Remarks:
                            response?.Remarks ?? response?.remarks ?? '',

                        Status:
                            Boolean(response?.Status ?? response?.status ?? true)
                    };

                    // the dropdowns follow the saved pair
                    this.buildColorItems();


                    this.originalEntity =
                        JSON.stringify(
                            this.entity
                        );


                    this.hasChanges =
                        false;


                    this.cdr.detectChanges();
                },


                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    console.error(
                        'Load Color Error',

                        error
                    );


                    this.toast.error(
                        'Error',

                        'Failed to load color.'
                    );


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
    // Progress Dialog (Animated)
    //
    // The bar eases from 0% toward 90% while the request runs,
    // then jumps to 100% on success before closing.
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
        this.isSaving =
            true;


        this.progressValue =
            0;


        // Determinate : we drive the percentage ourselves
        this.progressDialog.show(
            title,

            message,

            false
        );


        this.clearProgressTimer();


        this.progressTimer =
            window.setInterval(
                () =>
                {
                    // Ease-out : big steps first, smaller near the ceiling
                    const step =
                        Math.max(
                            0.4,
                            (this.PROGRESS_CEILING - this.progressValue) * 0.05
                        );


                    this.progressValue =
                        Math.min(
                            this.PROGRESS_CEILING,
                            this.progressValue + step
                        );


                    this.progressDialog.update(
                        Math.round(
                            this.progressValue
                        )
                    );
                },

                this.PROGRESS_TICK_MS
            );


        this.cdr.detectChanges();
    }


    //-----------------------------------------------------------
    // Success : show 100%, pause briefly, then close
    //-----------------------------------------------------------

    private completeProgress
    (
        message:
            string,

        done:
            () => void
    ):
        void
    {
        this.clearProgressTimer();


        this.progressDialog.update(
            100,

            message
        );


        window.setTimeout(
            () =>
            {
                this.progressDialog.close();


                this.isSaving =
                    false;


                this.cdr.detectChanges();


                done();
            },

            this.PROGRESS_COMPLETE_HOLD_MS
        );
    }


    //-----------------------------------------------------------
    // Error : close immediately, then report
    //-----------------------------------------------------------

    private failProgress
    (
        done:
            () => void
    ):
        void
    {
        this.clearProgressTimer();


        this.progressDialog.close();


        this.isSaving =
            false;


        this.cdr.detectChanges();


        done();
    }


    private clearProgressTimer():
        void
    {
        if
        (
            this.progressTimer
        )
        {
            clearInterval(
                this.progressTimer
            );


            this.progressTimer =
                undefined;
        }
    }



    //===========================================================
    // Minimum Progress Duration
    //
    // Keeps the progress dialog visible for at least
    // MIN_PROGRESS_MS, on both success and error.
    //===========================================================

    private withMinimumDuration<T>
    (
        source$:
            Observable<T>
    ):
        Observable<T>
    {
        return defer(
            () =>
            {
                const startedAt:
                    number =
                    Date.now();


                const remaining =
                    (): number =>
                        Math.max(
                            0,
                            this.MIN_PROGRESS_MS - (Date.now() - startedAt)
                        );


                return source$.pipe(

                    delayWhen(
                        () =>
                            timer(remaining())
                    ),

                    catchError(
                        error =>
                            timer(remaining()).pipe(
                                switchMap(
                                    () =>
                                        throwError(() => error)
                                )
                            )
                    )
                );
            }
        );
    }



    //===========================================================
    // Save
    //===========================================================

    onSave():
        void
    {
        //=======================================================
        // View Mode / Already Saving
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

        // Add mode : the server generates the code when it is blank
        if
        (
            this.mode !== 'add'
            &&
            !this.entity.ColorCode?.trim()
        )
        {
            this.toast.error(
                'Validation',

                'Color Code is required.'
            );

            return;
        }


        if
        (
            this.isTwoColor
        )
        {
            if
            (
                !this.entity.FirstColorId
                ||
                !this.entity.SecondColorId
            )
            {
                this.toast.error(
                    'Validation',
                    'Pick the first and the second colour.'
                );

                return;
            }

            if
            (
                Number(this.entity.FirstColorId) === Number(this.entity.SecondColorId)
            )
            {
                this.toast.error(
                    'Validation',
                    'The two colours must be different.'
                );

                return;
            }
        }
        else if
        (
            !this.entity.ColorName?.trim()
        )
        {
            this.toast.error(
                'Validation',
                'Color Name is required.'
            );

            return;
        }


        //=======================================================
        // Add
        //=======================================================

        if
        (
            this.mode === 'add'
        )
        {
            this.saveCreate();

            return;
        }


        //=======================================================
        // Update
        //=======================================================

        this.saveUpdate();
    }



    //===========================================================
    // Create
    //===========================================================

    private saveCreate():
        void
    {
        const model:
            CreateColorManagement =
        {

            ColorCode:
                this.entity.ColorCode?.trim() ?? '',

            ColorName:
                this.entity.ColorName?.trim() ?? '',

            FirstColorId:
                this.isTwoColor ? (this.entity.FirstColorId ?? null) : null,

            SecondColorId:
                this.isTwoColor ? (this.entity.SecondColorId ?? null) : null,

            ColorHex:
                this.isTwoColor ? '' : cleanHex(this.entity.ColorHex),

            Remarks:
                this.entity.Remarks?.trim() ?? '',

            Status:
                this.entity.Status
        };


        this.startProgress(
            'Saving Color',

            'Please wait while the color is being saved...'
        );


        this.withMinimumDuration(
            this.colorManagementservice.create(
                model
            )
        )
            .subscribe
            ({
                next:
                (): void =>
                {
                    this.completeProgress(

                        'Color saved.',

                        () =>
                        {
                            this.setInitialFormState();


                            this.toast.success(
                                'Success',

                                'Color created successfully.'
                            );


                            this.onBackToList();
                        }
                    );
                },


                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    console.error(
                        'Create Color Error',

                        error
                    );


                    this.failProgress(
                        () =>
                        {
                            const message =
                                (error as any)?.error
                                ??
                                'Failed to create color.';


                            this.toast.error(
                                'Validation',

                                message
                            );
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
            UpdateColorManagement =
        {
            ColorManagementId:
                this.entity.ColorManagementId,

            ColorCode:
                this.entity.ColorCode?.trim() ?? '',

            ColorName:
                this.entity.ColorName?.trim() ?? '',

            FirstColorId:
                this.isTwoColor ? (this.entity.FirstColorId ?? null) : null,

            SecondColorId:
                this.isTwoColor ? (this.entity.SecondColorId ?? null) : null,

            ColorHex:
                this.isTwoColor ? '' : cleanHex(this.entity.ColorHex),

            Remarks:
                this.entity.Remarks?.trim() ?? '',

            Status:
                this.entity.Status
        };


        this.startProgress(
            'Updating Color',

            'Please wait while the color is being updated...'
        );


        this.withMinimumDuration(
            this.colorManagementservice.update(
                this.entityId,

model
            )
        )
            .subscribe
            ({
                next:
                (): void =>
                {
                    this.completeProgress(

                        'Color updated.',

                        () =>
                        {
                            this.setInitialFormState();


                            this.toast.success(
                                'Success',

                                'Color updated successfully.'
                            );


                            this.onBackToList();
                        }
                    );
                },


                error:
                (
                    error:
                        unknown
                ): void =>
                {
                    console.error(
                        'Update Color Error',

                        error
                    );


                    this.failProgress(
                        () =>
                        {
                            const message =
                                (error as any)?.error
                                ??
                                'Failed to update color.';


                            this.toast.error(
                                'Validation',

                                message
                            );
                        }
                    );
                }
            });
    }



    //===========================================================
    // Clear
    //===========================================================

    onClear():
        void
    {
        //=======================================================
        // Saving In Progress
        //=======================================================

        if
        (
            this.isSaving
        )
        {
            return;
        }


        //=======================================================
        // Edit Mode
        //=======================================================

        if
        (
            this.mode === 'edit'
        )
        {
            this.loadEntity();


            return;
        }


        //=======================================================
        // Add Mode
        //=======================================================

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
            !this.hasChanges
        )
        {
            void this.router.navigate
            (
                [
                    '/settings',

                    'product-settings',

                    'color-management',

                    'list'
                ]
            );


            return;
        }


        this.confirmDialog.open(

            'Cancel Changes',

            'Any unsaved changes will be lost. Do you want to leave this page?',


            () =>
            {
                void this.router.navigate
                (
                    [
                        '/settings',

                        'product-settings',

                        'color-management',

                        'list'
                    ]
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
        return this.mode === 'edit'
            ? 'Update'
            : 'Save';
    }



    //===========================================================
    // View Mode
    //===========================================================

    get isViewMode():
        boolean
    {
        return this.mode === 'view';
    }



    //===========================================================
    // Edit Mode
    //===========================================================

    get isEditMode():
        boolean
    {
        return this.mode === 'edit';
    }



    //===========================================================
    // Add Mode
    //===========================================================

    get isAddMode():
        boolean
    {
        return this.mode === 'add';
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
            this.mode === 'edit'
            ||
            this.mode === 'view'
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