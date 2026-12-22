//===============================================================
// Tools Setup form (Service Operations > Service Tools; owner
// 2026-12-14). Hand-written, NO Code Sync. One form, two kinds
// (route data kind) :
//   category : name, the life its tools are depreciated over
//              (months; Fixed Assets in use : its asset group is
//              made / renamed / re-ruled by Fixed Assets), or an
//              asset group already there
//   type     : a tool of the catalogue : name, category, single /
//              counted, a brand's special tool, usual cost,
//              calibration interval
//===============================================================

import
{
    ToggleSwitchComponent
}
from '../../../../shared/components/controls/toggle-switch/toggle-switch';

import
{
    ChangeDetectorRef,
    Component,
    DestroyRef,
    OnDestroy,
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
    Observable,
    catchError,
    defer,
    delayWhen,
    map,
    of,
    switchMap,
    throwError,
    timer
}
from 'rxjs';

import
{
    PageHeaderComponent
}
from '../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    StepTabsComponent,
    StepTabsStep
}
from '../../../../shared/components/layout/step-tabs/step-tabs';

import
{
    WorkspaceArtComponent
}
from '../../../../shared/components/layout/workspace-art/workspace-art';

import
{
    OrbitLoaderComponent
}
from '../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    SearchDropdownComponent
}
from '../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    TextboxComponent
}
from '../../../../shared/components/controls/textbox/textbox';

import
{
    LogoStudioComponent
}
from '../../../../shared/components/controls/logo-studio/logo-studio';

import
{
    CommandCenterComponent
}
from '../../../../shared/components/utilities/command-center/command-center';

import
{
    ProgressDialogComponent
}
from '../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    ToastService
}
from '../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../shared/components/utilities/toast/toast';

import
{
    TOOLS_SETUP_ICON,
    ToolAssetGroup,
    ToolCategory,
    ToolSetupData,
    ToolTrackMode,
    TOOL_UNITS,
    ToolType,
    amountText,
    messageOf
}
from '../service-tools.model';

import
{
    ServiceToolsService
}
from '../service-tools.service';


interface Option
{
    label:string;
    value:any;
    code?:string;
}

const MODE_ITEMS:
    Option[] =
[
    { label:'Yes : each one is a tool', value:'SINGLE' },
    { label:'No : kept as a quantity', value:'COUNT' }
];

const ACTIVE_ITEMS:
    Option[] =
[
    { label:'Active', value:true },
    { label:'Inactive', value:false }
];


@Component
({
    selector:'app-tools-setup-form',

    standalone:true,

    imports:
    [
        ToggleSwitchComponent,
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        StepTabsComponent,
        WorkspaceArtComponent,
        OrbitLoaderComponent,
        SearchDropdownComponent,
        TextboxComponent,
        LogoStudioComponent,
        CommandCenterComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./tools-setup-form.html',

    styleUrl:'./tools-setup-form.css'
})
export class ToolsSetupForm
    implements OnInit, OnDestroy
{
    private readonly progressDialog =
        inject(ProgressDialogService);

    private readonly MIN_PROGRESS_MS =
        5000;

    private readonly PROGRESS_TICK_MS =
        100;

    private readonly PROGRESS_CEILING =
        90;

    private readonly PROGRESS_COMPLETE_HOLD_MS =
        600;

    private progressTimer?:
        number;

    private progressValue =
        0;

    private readonly service =
        inject(ServiceToolsService);

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly toast =
        inject(ToastService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly icon =
        TOOLS_SETUP_ICON;

    readonly modeItems =
        MODE_ITEMS;

    readonly allocItems =
    [
        { label:'Yes : can be given out', value:true },
        { label:'No : stays in the store', value:false }
    ];

    isAllocatable =
        true;

    readonly activeItems =
        ACTIVE_ITEMS;

    readonly unitItems:
        Option[] =
        TOOL_UNITS.map(u => ({ label:u, value:u }));

    // Tools Master : part number, unit and the photo (uploaded after
    // the save, as Accessories)
    partNumber =
        '';

    unit =
        'Pcs';

    imageFile:
        File | null =
        null;

    imageRemoved =
        false;

    imagePreview =
        '';

    private localPreview =
        '';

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

    kind:
        'category' | 'type' =
        'category';

    mode:
        'add' | 'edit' =
        'add';

    private publicId =
        '';

    setup:
        ToolSetupData | null =
        null;

    category:
        ToolCategory | null =
        null;

    toolType:
        ToolType | null =
        null;

    loading =
        true;

    error =
        '';

    saving =
        false;

    hasChanges =
        false;

    private original =
        '';

    categoryItems:
        Option[] =
        [];

    brandItems:
        Option[] =
        [];

    groupItems:
        Option[] =
        [];

    // the fields
    name =
        '';

    lifeMonths:
        number | null =
        null;

    linkGroupId =
        0;

    // as Depreciation of Fixed Assets : the method, its rate (reducing
    // balance) and the residual
    method =
        'StraightLine';

    ratePercent =
        0;

    readonly methodItems:
        Option[] =
    [
        { label:'Straight Line', value:'StraightLine' },
        { label:'Reducing Balance', value:'ReducingBalance' },
        { label:'No Depreciation', value:'None' }
    ];

    residualPercent =
        0;

    expenseLedger =
        '';

    gainLedger =
        '';

    lossLedger =
        '';

    expenseItems:
        Option[] =
        [];

    gainItems:
        Option[] =
        [];

    lossItems:
        Option[] =
        [];

    categoryId:
        number | null =
        null;

    trackMode:
        ToolTrackMode =
        'SINGLE';

    brandId =
        0;

    usualCost =
        0;

    calibrationMonths =
        0;

    remarks =
        '';

    isActive =
        true;

    readonly amountText =
        amountText;


    ngOnInit():
        void
    {
        this.kind =
            this.route.snapshot.data?.['kind'] === 'type' ? 'type' : 'category';

        this.publicId =
            String(this.route.snapshot.paramMap.get('id') ?? '').trim();

        this.mode =
            this.publicId ? 'edit' : 'add';

        this.load();
    }


    ngOnDestroy():
        void
    {
        this.clearProgressTimer();

        this.releasePreview();

        if (this.saving)
        {
            this.progressDialog.close();
        }
    }


    //===========================================================
    // Texts
    //===========================================================

    get steps():
        StepTabsStep[]
    {
        return [{ id:'setup', label:this.kind === 'type' ? 'Tool' : 'Tool Category' }];
    }

    get faInUse():
        boolean
    {
        return !!this.setup?.FixedAssetsInUse;
    }

    get locked():
        boolean
    {
        return this.saving;
    }

    // the saved code, or on add the code the record will take
    get codeText():
        string
    {
        const saved =
            this.kind === 'type' ? this.toolType?.Code : this.category?.Code;

        if (saved)
        {
            return saved;
        }

        return this.mode === 'add'
            ? (this.kind === 'type' ? this.setup?.NextTypeCode : this.setup?.NextCategoryCode) ?? ''
            : '';
    }

    get pageTitle():
        string
    {
        const what =
            this.kind === 'type' ? 'Tool' : 'Tool Category';

        return `${this.mode === 'add' ? 'Add' : 'Edit'} ${what}`;
    }

    get monthlyExample():
        string
    {
        if (this.method === 'None')
        {
            return 'Its tools stay at cost until they are disposed.';
        }

        const residual =
            Math.round(12000 * (Number(this.residualPercent) || 0) / 100);

        if (this.method === 'ReducingBalance')
        {
            const rate =
                Number(this.ratePercent) || 0;

            return rate > 0
                ? `e.g. a tool of Tk 12,000 : Tk ${amountText(Math.round(12000 * rate / 100 / 12))} a month in its first year, less each year after (never 0).`
                : '';
        }

        const months =
            Number(this.lifeMonths) || 0;

        return months > 0
            ? `e.g. a tool of Tk 12,000 : Tk ${amountText(Math.round((12000 - residual) / months))} a month for ${months} month(s), then its book value is Tk ${amountText(residual)}.`
            : '';
    }

    // the asset group linked on an add form
    get linkedGroup():
        ToolAssetGroup | null
    {
        return this.mode === 'add' && this.linkGroupId
            ? (this.setup?.FreeAssetGroups ?? []).find(g => Number(g.FaCategoryId) === this.linkGroupId) ?? null
            : null;
    }

    // the asset group and its ledgers follow the category's name :
    // Fixed Assets renames them on save (PPE / ACD - <name>)
    get renaming():
        boolean
    {
        const now =
            this.name.trim();

        const before =
            this.category?.Name ?? this.linkedGroup?.Name ?? '';

        return !!before && !!now && now !== before;
    }

    get costLedgerText():
        string
    {
        const saved =
            this.category?.CostLedgerCode ? this.category : this.linkedGroup;

        if (saved?.CostLedgerCode && !this.renaming)
        {
            return saved.CostLedgerName || saved.CostLedgerCode;
        }

        return `PPE - ${this.name.trim()}`;
    }

    get accumLedgerText():
        string
    {
        const saved =
            this.category?.AccumLedgerCode ? this.category : this.linkedGroup;

        if (saved?.AccumLedgerCode && !this.renaming)
        {
            return saved.AccumLedgerName || saved.AccumLedgerCode;
        }

        return `ACD - ${this.name.trim()}`;
    }

    get assetGroupText():
        string
    {
        return this.name.trim() || (this.category?.Name ?? this.linkedGroup?.Name ?? '');
    }

    // cards already in a linked / saved group take the new rule
    get cardsTakingRule():
        number
    {
        return Number(this.category?.AssetCount ?? this.linkedGroup?.AssetCount ?? 0) || 0;
    }

    get chosenCategory():
        ToolCategory | null
    {
        return (this.setup?.Categories ?? []).find(c => Number(c.ToolCategoryId) === Number(this.categoryId)) ?? null;
    }


    //===========================================================
    // Progress dialog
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
        this.saving =
            true;

        this.progressValue =
            0;

        this.progressDialog.show(title, message, false);

        this.clearProgressTimer();

        this.progressTimer =
            window.setInterval
            (
                () =>
                {
                    const step =
                        Math.max(0.4, (this.PROGRESS_CEILING - this.progressValue) * 0.05);

                    this.progressValue =
                        Math.min(this.PROGRESS_CEILING, this.progressValue + step);

                    this.progressDialog.update(Math.round(this.progressValue));
                },
                this.PROGRESS_TICK_MS
            );

        this.cdr.detectChanges();
    }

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

        this.progressDialog.update(100, message);

        window.setTimeout
        (
            () =>
            {
                this.progressDialog.close();

                this.saving =
                    false;

                this.cdr.detectChanges();

                done();
            },
            this.PROGRESS_COMPLETE_HOLD_MS
        );
    }

    private failProgress
    (
        done:
            () => void
    ):
        void
    {
        this.clearProgressTimer();

        this.progressDialog.close();

        this.saving =
            false;

        this.cdr.detectChanges();

        done();
    }

    private clearProgressTimer():
        void
    {
        if (this.progressTimer)
        {
            clearInterval(this.progressTimer);

            this.progressTimer =
                undefined;
        }
    }

    private withMinimumDuration<T>
    (
        source$:
            Observable<T>
    ):
        Observable<T>
    {
        return defer
        (
            () =>
            {
                const startedAt =
                    Date.now();

                const remaining =
                    (): number => Math.max(0, this.MIN_PROGRESS_MS - (Date.now() - startedAt));

                return source$.pipe
                (
                    delayWhen(() => timer(remaining())),
                    catchError(error => timer(remaining()).pipe(switchMap(() => throwError(() => error))))
                );
            }
        );
    }


    //===========================================================
    // Load
    //===========================================================

    private load():
        void
    {
        this.loading =
            true;

        this.error =
            '';

        this.cdr.detectChanges();

        this.service
            .getToolsSetup()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    setup =>
                    {
                        this.setup =
                            setup;

                        this.categoryItems =
                            (setup?.Categories ?? [])
                                .filter(c => c.IsActive)
                                .map(c => ({ label:c.Name, value:Number(c.ToolCategoryId), code:c.LifeMonths > 0 ? `${c.LifeMonths} mo` : c.Code }));

                        this.brandItems =
                        [
                            { label:'Any brand', value:0 },
                            ...(setup?.Brands ?? []).map(b => ({ label:b.Name, value:Number(b.Id), code:b.Code }))
                        ];

                        const ledgers =
                            (setup?.Ledgers ?? []).map(l => ({ label:l.LedgerName, value:l.LedgerCode, code:l.LedgerCode }));

                        const posting =
                            (text?: string): Option =>
                                ({ label:text ? text.split('  ').slice(-1)[0] : 'Posting Setup (not set)', value:'', code:'' });

                        this.expenseItems = [posting(setup?.DefaultExpenseLedger), ...ledgers];
                        this.gainItems = [posting(setup?.DefaultGainLedger), ...ledgers];
                        this.lossItems = [posting(setup?.DefaultLossLedger), ...ledgers];

                        this.groupItems =
                        [
                            { label:'Make a new asset group', value:0, code:'' },
                            ...(setup?.FreeAssetGroups ?? []).map(g => ({ label:g.Name, value:Number(g.FaCategoryId), code:g.Code }))
                        ];

                        if (this.publicId && !this.apply())
                        {
                            this.loading =
                                false;

                            this.error =
                                `The tool ${this.kind === 'type' ? 'type' : 'category'} was not found (it may have been deleted).`;

                            this.cdr.detectChanges();

                            return;
                        }

                        this.loading =
                            false;

                        this.snapshot();
                    },
                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.error =
                            messageOf(error, 'The tools setup could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    // the record being edited ; false : not found
    private apply():
        boolean
    {
        const id =
            this.publicId.toLowerCase();

        if (this.kind === 'category')
        {
            const c =
                (this.setup?.Categories ?? []).find(x => String(x.PublicId).toLowerCase() === id);

            if (!c)
            {
                return false;
            }

            this.category = c;
            this.name = c.Name;
            this.lifeMonths = Number(c.LifeMonths) || null;
            this.method = c.Method || 'StraightLine';
            this.ratePercent = Number(c.RatePercent) || 0;
            this.residualPercent = Number(c.ResidualPercent) || 0;
            this.expenseLedger = c.ExpenseLedgerCode ?? '';
            this.gainLedger = c.GainLedgerCode ?? '';
            this.lossLedger = c.LossLedgerCode ?? '';
            this.remarks = c.Remarks ?? '';
            this.isActive = !!c.IsActive;

            return true;
        }

        const t =
            (this.setup?.Types ?? []).find(x => String(x.PublicId).toLowerCase() === id);

        if (!t)
        {
            return false;
        }

        this.toolType = t;
        this.name = t.Name;
        this.partNumber = t.PartNumber ?? '';
        this.unit = t.Unit || 'Pcs';
        this.releasePreview();
        this.imageFile = null;
        this.imageRemoved = false;
        this.imagePreview = this.service.imageUrl(t.ImagePath);
        this.categoryId = Number(t.ToolCategoryId) || null;
        this.trackMode = t.TrackMode === 'COUNT' ? 'COUNT' : 'SINGLE';
        this.isAllocatable = t.IsAllocatable !== false;
        this.brandId = Number(t.BrandManagementId) || 0;
        this.usualCost = Number(t.UsualCost) || 0;
        this.calibrationMonths = Number(t.CalibrationMonths) || 0;
        this.remarks = t.Remarks ?? '';
        this.isActive = !!t.IsActive;

        // an inactive category still shows
        if (this.categoryId && !this.categoryItems.some(c => Number(c.value) === this.categoryId))
        {
            this.categoryItems.push({ label:t.CategoryName, value:this.categoryId, code:'' });
        }

        return true;
    }

    private state():
        string
    {
        return JSON.stringify
        ([
            this.name, this.lifeMonths, this.method, this.ratePercent, this.residualPercent, this.expenseLedger, this.gainLedger, this.lossLedger,
            this.linkGroupId, this.categoryId, this.trackMode, this.isAllocatable, this.brandId,
            this.partNumber, this.unit, this.imageFile ? this.imageFile.name : '', this.imageRemoved,
            this.usualCost, this.calibrationMonths, this.remarks, this.isActive
        ]);
    }

    private snapshot():
        void
    {
        this.original =
            this.state();

        this.hasChanges =
            false;

        this.cdr.detectChanges();
    }

    private check():
        void
    {
        this.hasChanges =
            this.state() !== this.original;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Fields
    //===========================================================

    onName(value: any): void { this.name = String(value ?? ''); this.check(); }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); this.check(); }

    onActive(value: any): void { this.isActive = value === true || value === 'true'; this.check(); }

    onCategory(value: any): void { this.categoryId = Number(value) || null; this.check(); }

    onAllocatable(value: any): void { this.isAllocatable = value !== false && value !== 'false'; this.check(); }

    onMode(value: any): void { this.trackMode = value === 'COUNT' ? 'COUNT' : 'SINGLE'; this.check(); }

    onBrand(value: any): void { this.brandId = Number(value) || 0; this.check(); }

    onPartNumber(value: any): void { this.partNumber = String(value ?? ''); this.check(); }

    onUnit(value: any): void { this.unit = String(value || 'Pcs'); this.check(); }

    // the photo picked / removed (Logo Studio) : JPG, PNG, WEBP or
    // GIF up to 2 MB, uploaded after the save
    onImageChange
    (
        file:
            File | null
    ):
        void
    {
        if (this.locked)
        {
            return;
        }

        this.releasePreview();

        if (!file)
        {
            this.imageFile = null;
            this.imageRemoved = !!this.toolType?.ImagePath;
            this.imagePreview = '';
            this.check();

            return;
        }

        if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type))
        {
            this.toast.warning('Photo', 'Choose a JPG, PNG, WEBP or GIF picture.');

            return;
        }

        if (file.size > 2 * 1024 * 1024)
        {
            this.toast.warning('Photo', 'The photo cannot be larger than 2 MB.');

            return;
        }

        this.imageFile = file;
        this.imageRemoved = false;
        this.localPreview = URL.createObjectURL(file);
        this.imagePreview = this.localPreview;
        this.check();
    }

    private releasePreview():
        void
    {
        if (this.localPreview)
        {
            URL.revokeObjectURL(this.localPreview);

            this.localPreview = '';
        }
    }

    // after the save : the photo picked is uploaded, a removed one
    // deleted ; a failure keeps the tool saved and says so
    private photoStep
    (
        saved:
            ToolCategory | ToolType
    ):
        Observable<ToolCategory | ToolType>
    {
        const publicId =
            String(saved?.PublicId ?? '');

        if (this.kind !== 'type' || !publicId || (!this.imageFile && !this.imageRemoved))
        {
            return of(saved);
        }

        const call:
            Observable<unknown> =
            this.imageFile
                ? this.service.uploadTypeImage(publicId, this.imageFile)
                : this.service.deleteTypeImage(publicId);

        return call.pipe
        (
            map(() => saved),
            catchError
            (
                error =>
                {
                    this.photoError =
                        messageOf(error, 'The photo could not be saved.');

                    return of(saved);
                }
            )
        );
    }

    private photoError =
        '';

    onLedger
    (
        field:
            'expenseLedger' | 'gainLedger' | 'lossLedger',
        value:
            any
    ):
        void
    {
        this[field] =
            String(value ?? '');

        this.check();
    }

    onMethod
    (
        value:
            any
    ):
        void
    {
        this.method =
            ['StraightLine', 'ReducingBalance', 'None'].includes(String(value)) ? String(value) : 'StraightLine';

        this.check();
    }

    onRate
    (
        value:
            any
    ):
        void
    {
        const n =
            Number(value);

        this.ratePercent =
            !isFinite(n) || n < 0 ? 0 : Math.round(n * 1000) / 1000;

        this.check();
    }

    onResidual
    (
        value:
            any
    ):
        void
    {
        const n =
            Number(value);

        this.residualPercent =
            !isFinite(n) || n < 0 ? 0 : Math.round(n * 1000) / 1000;

        this.check();
    }

    onGroup
    (
        value:
            any
    ):
        void
    {
        this.linkGroupId =
            Number(value) || 0;

        // the asset group's name, as a start
        const g =
            (this.setup?.FreeAssetGroups ?? []).find(x => Number(x.FaCategoryId) === this.linkGroupId);

        if (g && !this.name.trim())
        {
            this.name =
                g.Name;
        }

        // its rule and ledgers, as a start
        if (g)
        {
            this.method = g.Method || 'StraightLine';
            this.ratePercent = Number(g.RatePercent) || 0;
            this.lifeMonths = Number(g.LifeMonths) || this.lifeMonths;
            this.residualPercent = Number(g.ResidualPercent) || 0;
            this.expenseLedger = g.ExpenseLedgerCode ?? '';
            this.gainLedger = g.GainLedgerCode ?? '';
            this.lossLedger = g.LossLedgerCode ?? '';
        }

        this.check();
    }

    onNumber
    (
        field:
            'lifeMonths' | 'usualCost' | 'calibrationMonths',
        value:
            any
    ):
        void
    {
        const n =
            Number(value);

        const clean =
            !isFinite(n) || n < 0 ? 0 : field === 'usualCost' ? Math.round(n * 100) / 100 : Math.floor(n);

        if (field === 'lifeMonths')
        {
            this.lifeMonths = clean || null;
        }
        else
        {
            this[field] = clean;
        }

        this.check();
    }


    //===========================================================
    // Save
    //===========================================================

    onSave():
        void
    {
        if (this.locked)
        {
            return;
        }

        if (this.mode === 'edit' && !this.hasChanges)
        {
            this.toast.info('Nothing To Save', 'Nothing has been changed.');

            return;
        }

        const problem =
            !this.name.trim()
                ? 'Give the name.'
                : this.kind === 'category' && this.faInUse && this.method === 'StraightLine' && !(Number(this.lifeMonths) >= 1 && Number(this.lifeMonths) <= 1200)
                    ? 'Give the life its tools are depreciated over : 1 to 1200 months.'
                    : this.kind === 'category' && this.faInUse && this.method === 'ReducingBalance' && !(this.ratePercent > 0 && this.ratePercent <= 100)
                        ? 'Give the reducing balance rate : above 0 to 100 % a year.'
                    : this.kind === 'category' && this.faInUse && this.method !== 'None' && !(this.residualPercent >= 0 && this.residualPercent < 100)
                        ? 'The residual value must be 0 to below 100 %.'
                    : this.kind === 'type' && !this.categoryId
                        ? 'Choose the tool category.'
                        : '';

        if (problem)
        {
            this.toast.warning('Check The Form', problem);

            return;
        }

        const editing =
            this.mode === 'edit';

        const what =
            this.kind === 'type' ? 'Tool' : 'Tool Category';

        this.startProgress
        (
            `${editing ? 'Updating' : 'Saving'} ${what}`,
            this.kind === 'category' && this.faInUse
                ? `Please wait while ${this.name.trim()} and its asset group are being saved...`
                : `Please wait while ${this.name.trim()} is being saved...`
        );

        const call:
            Observable<ToolCategory | ToolType> =
            this.kind === 'category'
                ? this.service.saveCategory(this.category?.PublicId ?? null,
                    {
                        Name:this.name.trim(),
                        LifeMonths:this.method === 'StraightLine' ? Number(this.lifeMonths) || 0 : 0,
                        Method:this.faInUse ? this.method : 'StraightLine',
                        RatePercent:this.method === 'ReducingBalance' ? this.ratePercent : 0,
                        LinkFaCategoryId:this.mode === 'add' ? this.linkGroupId : 0,
                        ResidualPercent:this.faInUse ? this.residualPercent : 0,
                        ExpenseLedgerCode:this.faInUse ? this.expenseLedger : '',
                        GainLedgerCode:this.faInUse ? this.gainLedger : '',
                        LossLedgerCode:this.faInUse ? this.lossLedger : '',
                        Remarks:this.remarks.trim(),
                        IsActive:this.isActive
                    })
                : this.service.saveType(this.toolType?.PublicId ?? null,
                    {
                        PartNumber:this.partNumber.trim(),
                        Unit:this.unit,
                        Name:this.name.trim(),
                        ToolCategoryId:Number(this.categoryId) || 0,
                        TrackMode:this.trackMode,
                        IsAllocatable:this.isAllocatable,
                        BrandManagementId:this.brandId,
                        UsualCost:this.usualCost,
                        CalibrationMonths:this.calibrationMonths,
                        Remarks:this.remarks.trim(),
                        IsActive:this.isActive
                    });

        this.photoError =
            '';

        this.withMinimumDuration(call.pipe(switchMap(saved => this.photoStep(saved))))
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            `${what} saved.`,
                            () =>
                            {
                                this.toast.success(editing ? 'Update Successful' : 'Save Successful', `${saved?.Code ?? ''} ${saved?.Name ?? this.name} ${editing ? 'updated' : 'saved'}.`);

                                if (this.photoError)
                                {
                                    this.toast.warning('Photo Not Saved', `${this.photoError} Open the tool again to add it.`);
                                }

                                this.hasChanges =
                                    false;

                                this.onBackToList();
                            }
                        );
                    },
                error:
                    error =>
                    {
                        this.failProgress
                        (
                            () =>
                                this.toast.error(editing ? 'Update Failed' : 'Save Failed', messageOf(error, `The ${what.toLowerCase()} could not be saved.`))
                        );
                    }
            });
    }

    onClear():
        void
    {
        if (this.locked)
        {
            return;
        }

        if (this.publicId)
        {
            this.apply();
        }
        else
        {
            this.name = '';
            this.lifeMonths = null;
            this.linkGroupId = 0;
            this.method = 'StraightLine';
            this.ratePercent = 0;
            this.residualPercent = 0;
            this.expenseLedger = '';
            this.gainLedger = '';
            this.lossLedger = '';
            this.categoryId = null;
            this.trackMode = 'SINGLE';
            this.isAllocatable = true;
            this.brandId = 0;
            this.partNumber = '';
            this.unit = 'Pcs';
            this.releasePreview();
            this.imageFile = null;
            this.imageRemoved = false;
            this.imagePreview = '';
            this.usualCost = 0;
            this.calibrationMonths = 0;
            this.remarks = '';
            this.isActive = true;
        }

        this.snapshot();
    }

    onBackToList():
        void
    {
        const path =
            this.router.url.split(/[?#]/)[0];

        const list =
            path.replace(/\/(categories|types)\/(add|edit\/[^/]+)\/?$/i, '/list');

        const tab =
            this.kind === 'category' ? '?tab=categories' : '';

        if (list === path)
        {
            void this.router.navigate(['list'], { relativeTo:this.route.parent, queryParams:{ tab:this.kind === 'category' ? 'categories' : null } });

            return;
        }

        void this.router.navigateByUrl(`${list}${tab}`, { replaceUrl:true });
    }
}
