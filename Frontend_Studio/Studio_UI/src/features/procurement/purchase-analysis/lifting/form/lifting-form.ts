//===============================================================
// Lifting form (Procurement > Purchase Analysis; owner
// 2026-12-08). Hand-written, NO Code Sync. Add / Edit / View of
// one target year, for the three types (route data pageType).
//
// Target      : who (brand + distributor / supplier, or a service
//               centre), the target year (its first month : 12
//               months, the distributor's year), then the target of
//               each month :
//                 MB  units and value
//                 SP / AC  value (Tk) ; service centre : spare
//                 parts and lubricant (Tk)
// Model Split : MB, optional : each bike model's months (when the
//               brand's own box is empty its month is the models'
//               total)
// Analysis    : saved lifting : each month's target against the
//               net posted purchases, with the same month last year
//===============================================================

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
    forkJoin,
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
from '../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    StepTabsComponent,
    StepTabsStep
}
from '../../../../../shared/components/layout/step-tabs/step-tabs';

import
{
    WorkspaceArtComponent
}
from '../../../../../shared/components/layout/workspace-art/workspace-art';

import
{
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    ControlTab
}
from '../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    SearchDropdownComponent
}
from '../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    TextboxComponent
}
from '../../../../../shared/components/controls/textbox/textbox';

import
{
    NotePadComponent
}
from '../../../../../shared/components/controls/note-pad/note-pad';

import
{
    CommandCenterComponent
}
from '../../../../../shared/components/utilities/command-center/command-center';

import
{
    ConfirmDialogComponent
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ProgressDialogComponent
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../../shared/components/utilities/toast/toast';

import
{
    LIFTING_PAGE_ICONS,
    LIFTING_PAGE_TITLES,
    LIFTING_SEGMENTS,
    LIFTING_SUPPLY_TYPES,
    Lifting,
    LiftingBrand,
    LiftingKind,
    LiftingLine,
    LiftingMeasure,
    LiftingPageType,
    LiftingRecordAnalysis,
    LiftingSave,
    LiftingSetup
}
from '../lifting.model';

import
{
    LiftingService
}
from '../lifting.service';

import
{
    achievementOf,
    addMonths,
    amountText,
    barOf,
    growthOf,
    monthLabel,
    percentText,
    signedText,
    thisMonth,
    toMonthKey,
    yearMonths,
    yearText
}
from '../lifting.calc';

import
{
    LIFTING_PRINT_KEY,
    saveLiftingPrintRequest
}
from '../lifting.print';

import
{
    liftingPageType
}
from '../list/lifting-list';


type FormStep =
    'target' | 'split' | 'analysis';

interface Cell
{
    qty:number;
    amount:number;
}

interface Option
{
    label:string;
    value:any;
}

// one column of the monthly table
interface MonthColumn
{
    key:string;
    label:string;
    // the line : model 0 ; segment '' or SP / LUB
    segment:string;
    measure:LiftingMeasure;
    // Spare Parts : lubricant of an electric brand (shown, locked)
    disabled?:boolean;
}

// one month of the Analysis step
interface AnalysisMonth
{
    month:string;
    label:string;
    target:number;
    actual:number;
    lastYear:number;
    // the month has come (actual is real)
    reached:boolean;
}

const MEASURE_TABS:
    ControlTab[] =
[
    { id:'qty', label:'Units' },
    { id:'amount', label:'Value (Tk)' }
];

const KIND_ITEMS:
    Option[] =
[
    { label:'Brand · Supplier', value:'BRAND' },
    { label:'Service Centre', value:'CENTRE' }
];

function cellKey
(
    model:
        number,
    segment:
        string,
    month:
        string
):
    string
{
    return `${Number(model) || 0}|${String(segment ?? '').toUpperCase()}|${toMonthKey(month)}`;
}


@Component
({
    selector:'app-lifting-form',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        StepTabsComponent,
        WorkspaceArtComponent,
        OrbitLoaderComponent,
        SearchDropdownComponent,
        TextboxComponent,
        NotePadComponent,
        CommandCenterComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./lifting-form.html',

    styleUrl:'./lifting-form.css'
})
export class LiftingForm
    implements OnInit, OnDestroy
{
    private readonly progressDialog =
        inject(ProgressDialogService);

    // the progress dialog : as every form's Save (Bank Setup)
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
        inject(LiftingService);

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

    readonly pageType:
        LiftingPageType =
        liftingPageType(this.route);

    readonly icon =
        LIFTING_PAGE_ICONS[this.pageType];

    readonly units =
        this.pageType === 'MB';

    readonly measureTabs =
        MEASURE_TABS;

    readonly kindItems =
        KIND_ITEMS;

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

    mode:
        'add' | 'edit' | 'view' =
        'add';

    private publicId =
        '';

    step:
        FormStep =
        'target';

    setup:
        LiftingSetup | null =
        null;

    lifting:
        Lifting | null =
        null;

    analysis:
        LiftingRecordAnalysis | null =
        null;

    // the purchases could not be read (the step says so)
    analysisFailed =
        false;

    // the form's fields
    kind:
        LiftingKind =
        'BRAND';

    brandId:
        number | null =
        null;

    supplierCode:
        string | null =
        null;

    branchId:
        number | null =
        null;

    startMonth =
        '';

    remarks =
        '';

    // the months' figures : model|segment|month
    private cells =
        new Map<string, Cell>();

    private original =
        '';

    hasChanges =
        false;

    loading =
        true;

    saving =
        false;

    error =
        '';

    // the Model Split / Analysis steps : units or taka
    splitMeasure:
        LiftingMeasure =
        'qty';

    analysisMeasure:
        LiftingMeasure =
        this.pageType === 'MB' ? 'qty' : 'amount';

    brandItems:
        Option[] =
        [];

    supplierItems:
        Option[] =
        [];

    // every supplier of the page's supply type, with its brand
    // (0 : no brand) ; the dropdown shows the chosen brand's
    private supplierPool:
        { option:Option; brandId:number }[] =
        [];

    centreItems:
        Option[] =
        [];

    startItems:
        Option[] =
        [];

    // template helpers
    readonly amountText =
        amountText;

    readonly signedText =
        signedText;

    readonly percentText =
        percentText;

    readonly barOf =
        barOf;

    readonly monthLabel =
        monthLabel;


    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/') ? 'view' : url.includes('/edit/') ? 'edit' : 'add';

        this.publicId =
            String(this.route.snapshot.paramMap.get('id') ?? '').trim();

        const existing =
            this.mode !== 'add' && !!this.publicId;

        forkJoin
        ({
            setup:this.service.getSetup(this.pageType),
            lifting:existing ? this.service.get(this.pageType, this.publicId) : of(null)
        })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe
        ({
            next:
                ({ setup, lifting }) =>
                {
                    this.setup =
                        setup;

                    this.buildPickers();

                    if (lifting)
                    {
                        this.apply(lifting);

                        this.loadAnalysis();
                    }
                    else
                    {
                        // a new target year starts this month
                        this.startMonth =
                            thisMonth();

                        this.buildStartItems();

                        this.snapshot();
                    }

                    this.loading =
                        false;

                    this.cdr.detectChanges();
                },
            error:
                error =>
                {
                    this.loading =
                        false;

                    this.error =
                        this.messageOf(error, 'The lifting could not be loaded.');

                    this.cdr.detectChanges();
                }
        });
    }


    ngOnDestroy():
        void
    {
        this.clearProgressTimer();

        if (this.saving)
        {
            this.progressDialog.close();
        }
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


    // the dialog stays at least MIN_PROGRESS_MS, as every form's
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

    private buildPickers():
        void
    {
        const setup =
            this.setup;

        this.brandItems =
            (setup?.Brands ?? []).map
            (
                b =>
                ({
                    label:b.BrandName,
                    value:Number(b.BrandId),
                    code:b.BrandCode
                })
            );

        const supplyType =
            LIFTING_SUPPLY_TYPES[this.pageType].toLowerCase();

        this.supplierPool =
            (setup?.Suppliers ?? [])
                .filter
                (
                    s =>
                        s.IsActive
                        && ['', 'general', supplyType].includes(String(s.SupplyType ?? '').trim().toLowerCase())
                )
                .map(s => ({ option:{ label:s.SupplierName, value:s.SupplierCode, code:s.SupplierCode }, brandId:Number(s.BrandId) || 0 }));

        this.filterSuppliers();

        this.centreItems =
            (setup?.Centres ?? []).map(c => ({ label:c.BranchName, value:Number(c.BranchId) }));
    }


    // start months : two years back to a year and a half ahead
    private buildStartItems():
        void
    {
        const now =
            thisMonth();

        const keys =
            Array.from({ length:43 }, (_, i) => addMonths(now, i - 24));

        if (this.startMonth && !keys.includes(this.startMonth))
        {
            keys.push(this.startMonth);

            keys.sort();
        }

        // a year sharing a month with one already added for the same
        // brand + supplier / centre is not offered (owner 2026-12-11)
        const free =
            keys.filter(k => !this.takenBy(k));

        if (this.startMonth && this.takenBy(this.startMonth) && !this.locked)
        {
            const next =
                free.find(k => k >= this.startMonth)
                ?? [...free].reverse()[0];

            if (next)
            {
                this.onStart(next);
            }
        }

        this.startItems =
            free
                .reverse()
                .map(k => ({ label:`${monthLabel(k)}  →  ${monthLabel(addMonths(k, 11))}`, value:k }));
    }


    // the lifting already added whose year shares a month with a
    // year starting at this month (same brand + supplier / centre)
    takenBy
    (
        start:
            string
    ):
        { LiftingNo:string } | null
    {
        const centre =
            this.kind === 'CENTRE';

        if (centre ? !this.branchId : (!this.brandId || !this.supplierCode))
        {
            return null;
        }

        const index =
            (key:string) =>
                Number(key.substring(0, 4)) * 12 + Number(key.substring(5, 7));

        const at =
            index(toMonthKey(start));

        return (this.setup?.Taken ?? []).find
        (
            t =>
                t.PublicId !== this.lifting?.PublicId
                && (t.Kind === 'CENTRE') === centre
                && (centre
                    ? Number(t.BranchId) === Number(this.branchId)
                    : Number(t.BrandId) === Number(this.brandId)
                        && String(t.SupplierCode).toUpperCase() === String(this.supplierCode).toUpperCase())
                && Math.abs(index(toMonthKey(t.StartMonth)) - at) < 12
        ) ?? null;
    }


    private apply
    (
        lifting:
            Lifting
    ):
        void
    {
        this.lifting =
            lifting;

        this.kind =
            lifting.TargetKind === 'CENTRE' ? 'CENTRE' : 'BRAND';

        this.brandId =
            Number(lifting.BrandId) || null;

        this.supplierCode =
            lifting.SupplierCode || null;

        this.filterSuppliers();

        this.branchId =
            Number(lifting.BranchId) || null;

        this.startMonth =
            toMonthKey(lifting.StartMonth);

        this.remarks =
            lifting.Remarks ?? '';

        // a supplier / centre no longer listed still shows
        if (this.supplierCode && !this.supplierItems.some(s => String(s.value).toUpperCase() === String(this.supplierCode).toUpperCase()))
        {
            this.supplierItems =
                [{ label:lifting.SupplierName || this.supplierCode, value:this.supplierCode }, ...this.supplierItems];
        }

        if (this.branchId && !this.centreItems.some(c => Number(c.value) === this.branchId))
        {
            this.centreItems =
                [{ label:lifting.BranchName, value:this.branchId }, ...this.centreItems];
        }

        if (this.brandId && !this.brandItems.some(b => Number(b.value) === this.brandId))
        {
            this.brandItems =
                [{ label:lifting.BrandName, value:this.brandId }, ...this.brandItems];
        }

        this.cells.clear();

        for (const l of lifting.Lines ?? [])
        {
            const segment =
                this.pageType === 'SP' && !l.Segment ? 'SP' : l.Segment;

            this.cells.set
            (
                cellKey(l.ModelId, segment, l.MonthStart),
                {
                    qty:Number(l.Qty) || 0,
                    amount:Number(l.Amount) || 0
                }
            );
        }

        this.buildStartItems();

        this.snapshot();
    }


    private loadAnalysis():
        void
    {
        if (!this.lifting)
        {
            return;
        }

        this.analysisFailed =
            false;

        this.service
            .getRecordAnalysis(this.pageType, this.lifting.PublicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    analysis =>
                    {
                        this.analysis =
                            analysis;

                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        // the Analysis step tells it has no figures
                        this.analysisFailed =
                            true;

                        this.cdr.detectChanges();
                    }
            });
    }


    private messageOf
    (
        error:
            any,
        fallback:
            string
    ):
        string
    {
        // no answer at all : the API is down / restarting
        if (error?.status === 0)
        {
            return 'The server cannot be reached. Check that the API is running, then reload the page.';
        }

        const body =
            error?.error;

        if (typeof body === 'string' && body.trim())
        {
            return body;
        }

        return body?.message || body?.title || fallback;
    }


    //===========================================================
    // Texts
    //===========================================================

    get isViewMode():
        boolean
    {
        return this.mode === 'view';
    }


    get locked():
        boolean
    {
        return this.isViewMode || this.saving || this.loading;
    }


    get pageTitle():
        string
    {
        const name =
            LIFTING_PAGE_TITLES[this.pageType];

        return this.mode === 'add'
            ? `Add ${name}`
            : this.mode === 'edit' ? `Edit ${name}` : `View ${name}`;
    }


    get saveButtonText():
        string
    {
        return this.mode === 'edit' ? 'Update' : 'Save';
    }


    get steps():
        StepTabsStep[]
    {
        const steps:
            StepTabsStep[] =
            [{ id:'target', label:this.mode === 'add' ? 'New Target Year' : 'Target Year' }];

        if (this.units && this.brandModels.length > 0)
        {
            steps.push({ id:'split', label:'Model Split' });
        }

        if (this.lifting)
        {
            steps.push({ id:'analysis', label:'Target vs Actual' });
        }

        return steps;
    }


    get brand():
        LiftingBrand | null
    {
        return (this.setup?.Brands ?? []).find(b => Number(b.BrandId) === Number(this.brandId)) ?? null;
    }


    // the lubricant is open to every brand (owner 2026-12-12) : a
    // brand can have electric and petrol bikes alike ; the
    // lubricant row is optional, left empty it is no target
    get isElectric():
        boolean
    {
        return false;
    }


    get brandModels():
        { ModelId:number; ModelName:string }[]
    {
        return this.kind === 'BRAND' ? (this.brand?.Models ?? []) : [];
    }


    get distributorText():
        string
    {
        if (!this.brandId)
        {
            return '';
        }

        const b =
            this.brand;

        // a saved lifting keeps the distributor it was saved with
        if (this.lifting && Number(this.lifting.BrandId) === Number(this.brandId))
        {
            return this.lifting.SupplierName || this.lifting.SupplierCode || 'Every supplier (no distributor set)';
        }

        return b?.SupplierName || b?.SupplierCode || 'Every supplier (no distributor set)';
    }


    get whoText():
        string
    {
        if (this.kind === 'CENTRE')
        {
            return this.centreItems.find(c => Number(c.value) === Number(this.branchId))?.label ?? '';
        }

        return this.brandItems.find(b => Number(b.value) === Number(this.brandId))?.label ?? '';
    }


    get whoSub():
        string
    {
        if (this.kind === 'CENTRE')
        {
            return 'Service centre';
        }

        return (this.supplierItems.find(s => String(s.value).toUpperCase() === String(this.supplierCode ?? '').toUpperCase())?.label ?? '');
    }


    // the lifting no as the server gives it : LFT-<BRAND>-<first
    // year>-<last year> of the target year (a taken one gets -2 ...)
    get numberText():
        string
    {
        const name =
            this.whoText;

        if (!name || !this.startMonth)
        {
            return this.lifting?.LiftingNo ?? '';
        }

        let token =
            name.toUpperCase().replace(/[^A-Z0-9]/g, '');

        token =
            (token || 'NA').substring(0, 16);

        const base =
            `LFT-${token}-${this.startMonth.substring(0, 4)}-${addMonths(this.startMonth, 11).substring(0, 4)}`;

        const saved =
            this.lifting?.LiftingNo ?? '';

        return saved === base || saved.startsWith(base + '-')
            ? saved
            : base;
    }


    get yearText():
        string
    {
        return yearText(this.startMonth);
    }


    get statusText():
        string
    {
        if (!this.startMonth)
        {
            return '';
        }

        const now =
            thisMonth();

        return now < this.startMonth
            ? 'Upcoming'
            : now > addMonths(this.startMonth, 11) ? 'Closed' : 'Running';
    }


    //===========================================================
    // Fields
    //===========================================================

    onKind
    (
        value:
            any
    ):
        void
    {
        const kind:
            LiftingKind =
            value === 'CENTRE' ? 'CENTRE' : 'BRAND';

        if (kind === this.kind)
        {
            return;
        }

        this.kind =
            kind;

        // the columns change : the figures go
        this.cells.clear();

        this.check();
    }


    onBrand
    (
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || null;

        if (id === this.brandId)
        {
            return;
        }

        this.brandId =
            id;

        // the models are the brand's : another brand drops them
        for (const key of [...this.cells.keys()])
        {
            if (!key.startsWith('0|'))
            {
                this.cells.delete(key);
            }
        }

        // an electric brand takes no lubricant
        if (this.pageType === 'SP' && this.isElectric)
        {
            for (const key of [...this.cells.keys()])
            {
                if (key.split('|')[1] === 'LUB')
                {
                    this.cells.delete(key);
                }
            }
        }

        // the suppliers of the new brand ; one of another brand goes
        this.filterSuppliers();

        if (this.supplierCode && !this.supplierItems.some(s => String(s.value).toUpperCase() === String(this.supplierCode).toUpperCase()))
        {
            this.supplierCode =
                null;
        }

        // the brand's distributor (MB) or a supplier tied to the
        // brand comes first to mind
        if (!this.supplierCode)
        {
            const own =
                this.units ? String(this.brand?.SupplierCode ?? '').trim() : '';

            const tied =
                own
                    ? null
                    : (this.setup?.Suppliers ?? []).find(s => Number(s.BrandId) === id && s.IsActive);

            const code =
                own || tied?.SupplierCode || '';

            if (code && this.supplierItems.some(s => String(s.value).toUpperCase() === code.toUpperCase()))
            {
                this.supplierCode =
                    code;
            }
        }

        this.buildStartItems();

        this.check();
    }


    // the dropdown : the chosen brand's suppliers and those with
    // no brand (local vendors) ; no brand chosen : every one
    private filterSuppliers():
        void
    {
        const id =
            Number(this.brandId) || 0;

        this.supplierItems =
            this.supplierPool
                .filter(s => !id || s.brandId === 0 || s.brandId === id)
                .map(s => s.option);
    }


    onSupplier
    (
        value:
            any
    ):
        void
    {
        this.supplierCode =
            value ? String(value) : null;

        this.buildStartItems();

        this.check();
    }


    onCentre
    (
        value:
            any
    ):
        void
    {
        this.branchId =
            Number(value) || null;

        this.buildStartItems();

        this.check();
    }


    // a new start month : the figures keep their place in the
    // year (the 1st month stays the 1st month)
    onStart
    (
        value:
            any
    ):
        void
    {
        const next =
            toMonthKey(String(value ?? ''));

        if (!next || next === this.startMonth)
        {
            return;
        }

        const old =
            yearMonths(this.startMonth);

        const moved =
            new Map<string, Cell>();

        for (const [key, cell] of this.cells)
        {
            const [model, segment, month] =
                key.split('|');

            const index =
                old.indexOf(month);

            if (index >= 0)
            {
                moved.set(cellKey(Number(model), segment, addMonths(next, index)), cell);
            }
        }

        this.cells =
            moved;

        this.startMonth =
            next;

        this.check();
    }


    onRemarks
    (
        value:
            string
    ):
        void
    {
        this.remarks =
            value ?? '';

        this.check();
    }


    onStep
    (
        id:
            string
    ):
        void
    {
        this.step =
            id === 'split' || id === 'analysis' ? id : 'target';

        this.cdr.detectChanges();
    }


    onSplitMeasure
    (
        id:
            string
    ):
        void
    {
        this.splitMeasure =
            id === 'amount' ? 'amount' : 'qty';

        this.cdr.detectChanges();
    }


    onAnalysisMeasure
    (
        id:
            string
    ):
        void
    {
        this.analysisMeasure =
            id === 'amount' || !this.units ? 'amount' : 'qty';

        this.cdr.detectChanges();
    }


    //===========================================================
    // The months
    //===========================================================

    get months():
        string[]
    {
        return yearMonths(this.startMonth);
    }


    get columns():
        MonthColumn[]
    {
        // Spare Parts (a brand + supplier or a service centre) :
        // spare parts and lubricant apart ; an electric brand's
        // lubricant stays on screen, locked
        if (this.kind === 'CENTRE' || this.pageType === 'SP')
        {
            const noLubricant =
                this.kind === 'BRAND' && this.isElectric;

            return LIFTING_SEGMENTS.map
            (
                s =>
                ({
                    key:s.id,
                    label:`${s.label} (Tk)`,
                    segment:s.id,
                    measure:'amount' as LiftingMeasure,
                    disabled:s.id === 'LUB' && noLubricant
                })
            );
        }

        // motor bikes : units only (owner 2026-12-08)
        return this.units
            ? [{ key:'qty', label:'Units', segment:'', measure:'qty' }]
            : [{ key:'amount', label:'Value (Tk)', segment:'', measure:'amount' }];
    }


    value
    (
        model:
            number,
        segment:
            string,
        month:
            string,
        measure:
            LiftingMeasure
    ):
        number
    {
        const c =
            this.cells.get(cellKey(model, segment, month));

        return c ? c[measure] : 0;
    }


    text
    (
        model:
            number,
        segment:
            string,
        month:
            string,
        measure:
            LiftingMeasure
    ):
        string
    {
        const v =
            this.value(model, segment, month, measure);

        return v ? amountText(v) : '';
    }


    // MB : the models' total of a month (the brand's own box
    // shows it when it is empty)
    modelSum
    (
        month:
            string,
        measure:
            LiftingMeasure
    ):
        number
    {
        return this.brandModels.reduce((t, m) => t + this.value(m.ModelId, '', month, measure), 0);
    }


    placeholderOf
    (
        column:
            MonthColumn,
        month:
            string
    ):
        string
    {
        if (this.units && column.segment === '')
        {
            const s =
                this.modelSum(month, column.measure);

            if (s)
            {
                return amountText(s);
            }
        }

        return '-';
    }


    // the month's figure as it counts : MB the brand's own, else
    // its models'
    monthValue
    (
        column:
            MonthColumn,
        month:
            string
    ):
        number
    {
        const own =
            this.value(0, column.segment, month, column.measure);

        return own > 0 || !this.units ? own : this.modelSum(month, column.measure);
    }


    columnTotal
    (
        column:
            MonthColumn
    ):
        number
    {
        return this.months.reduce((t, m) => t + this.monthValue(column, m), 0);
    }


    modelTotal
    (
        modelId:
            number
    ):
        number
    {
        return this.months.reduce((t, m) => t + this.value(modelId, '', m, this.splitMeasure), 0);
    }


    splitMonthTotal
    (
        month:
            string
    ):
        number
    {
        return this.modelSum(month, this.splitMeasure);
    }


    get splitTotal():
        number
    {
        return this.months.reduce((t, m) => t + this.splitMonthTotal(m), 0);
    }


    differs
    (
        month:
            string,
        measure:
            LiftingMeasure
    ):
        boolean
    {
        const own =
            this.value(0, '', month, measure);

        const split =
            this.modelSum(month, measure);

        return this.units && own > 0 && split > 0 && own !== split;
    }


    // a month has a figure (its tile shows it set)
    isSet
    (
        column:
            MonthColumn,
        month:
            string
    ):
        boolean
    {
        return this.monthValue(column, month) > 0;
    }


    onFocus
    (
        input:
            HTMLInputElement
    ):
        void
    {
        input.value =
            input.value.replace(/,/g, '');

        input.select();
    }


    onCell
    (
        model:
            number,
        segment:
            string,
        month:
            string,
        measure:
            LiftingMeasure,
        input:
            HTMLInputElement
    ):
        void
    {
        let v =
            Number(String(input.value ?? '').replace(/[^0-9.]/g, '')) || 0;

        v =
            measure === 'qty'
                ? Math.max(0, Math.round(v))
                : Math.max(0, Math.round(v * 100) / 100);

        const key =
            cellKey(model, segment, month);

        const c:
            Cell =
            { ...(this.cells.get(key) ?? { qty:0, amount:0 }) };

        c[measure] =
            v;

        if (c.qty === 0 && c.amount === 0)
        {
            this.cells.delete(key);
        }
        else
        {
            this.cells.set(key, c);
        }

        input.value =
            v ? amountText(v) : '';

        this.check();
    }


    // the same figure in every month
    // every column : the first month to all months
    fillEvery():
        void
    {
        // every row whose first month is set ; none : a hint
        const rows =
            this.columns.filter(c => !c.disabled && this.value(0, c.segment, this.months[0], c.measure));

        if (rows.length === 0)
        {
            this.toast.info('Fill Months', `Enter ${monthLabel(this.months[0])} first : it goes to every month.`);

            return;
        }

        for (const c of rows)
        {
            this.fillAll(c);
        }
    }


    fillAll
    (
        column:
            MonthColumn
    ):
        void
    {
        const first =
            this.value(0, column.segment, this.months[0], column.measure);

        if (!first)
        {
            this.toast.info('Fill Months', `Enter ${monthLabel(this.months[0])} first : its ${column.label.toLowerCase()} goes to every month.`);

            return;
        }

        for (const m of this.months)
        {
            const key =
                cellKey(0, column.segment, m);

            const c:
                Cell =
                { ...(this.cells.get(key) ?? { qty:0, amount:0 }) };

            c[column.measure] =
                first;

            this.cells.set(key, c);
        }

        this.check();
    }


    //===========================================================
    // Changes
    //===========================================================

    private state():
        string
    {
        return JSON.stringify
        ({
            kind:this.kind,
            brandId:this.brandId,
            supplierCode:this.supplierCode,
            branchId:this.branchId,
            startMonth:this.startMonth,
            remarks:this.remarks,
            cells:[...this.cells.entries()].sort((a, b) => a[0].localeCompare(b[0]))
        });
    }


    private snapshot():
        void
    {
        this.original =
            this.state();

        this.hasChanges =
            false;
    }


    private check():
        void
    {
        this.hasChanges =
            this.state() !== this.original;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Save / Clear / Back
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
            this.kind === 'CENTRE'
                ? (!this.branchId ? 'Choose the service centre.' : '')
                : !this.brandId
                    ? 'Choose the brand.'
                    : (!this.supplierCode ? 'Choose the supplier.' : '');

        if (problem || !this.startMonth)
        {
            this.toast.warning('Check The Form', problem || 'Choose the first month of the target year.');

            return;
        }

        const taken =
            this.takenBy(this.startMonth);

        if (taken)
        {
            this.toast.warning('Already Added', `${taken.LiftingNo} already covers some of these months. Choose another target year.`);

            return;
        }

        const months =
            new Set(this.months);

        const lines:
            LiftingLine[] = [];

        for (const [key, c] of this.cells)
        {
            const [model, segment, month] =
                key.split('|');

            if (!months.has(month) || (c.qty === 0 && c.amount === 0))
            {
                continue;
            }

            if (segment === 'LUB' && this.kind === 'BRAND' && this.pageType === 'SP' && this.isElectric)
            {
                continue;
            }

            lines.push
            ({
                ModelId:Number(model) || 0,
                Segment:segment,
                MonthStart:month,
                Qty:this.units && this.kind === 'BRAND' ? c.qty : 0,
                Amount:c.amount
            });
        }

        if (lines.length === 0)
        {
            this.toast.warning('Check The Form', 'Enter the target of at least one month.');

            return;
        }

        const input:
            LiftingSave =
        {
            TargetKind:this.kind,
            BrandId:this.kind === 'BRAND' ? Number(this.brandId) || 0 : 0,
            SupplierCode:this.kind === 'BRAND' ? String(this.supplierCode ?? '') : '',
            BranchId:this.kind === 'CENTRE' ? Number(this.branchId) || 0 : 0,
            StartMonth:this.startMonth,
            Remarks:this.remarks.trim(),
            Lines:lines
        };

        const editing =
            this.mode === 'edit' && !!this.lifting;

        const name =
            this.numberText || this.whoText || 'the lifting';

        this.startProgress
        (
            editing ? 'Updating Lifting' : 'Saving Lifting',
            `Please wait while ${name} (${this.yearText}) is being ${editing ? 'updated' : 'saved'}...`
        );

        const call =
            editing && this.lifting
                ? this.service.update(this.pageType, this.lifting.PublicId, input)
                : this.service.create(this.pageType, input);

        this.withMinimumDuration(call)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            editing ? 'Lifting updated.' : 'Lifting saved.',
                            () =>
                            {
                                this.toast.success(
                                    editing ? 'Update Successful' : 'Save Successful',
                                    `${saved?.LiftingNo ?? 'The lifting'} ${editing ? 'updated' : 'saved'} : ${saved?.TargetYearText ?? this.yearText}.`);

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
                                this.toast.error(
                                    editing ? 'Update Failed' : 'Save Failed',
                                    this.messageOf(error, 'The lifting could not be saved.'))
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

        if (this.lifting)
        {
            this.apply(this.lifting);
        }
        else
        {
            this.kind =
                'BRAND';

            this.brandId =
                null;

            this.supplierCode =
                null;

            this.branchId =
                null;

            this.startMonth =
                thisMonth();

            this.remarks =
                '';

            this.cells.clear();

            this.buildStartItems();

            this.snapshot();
        }

        this.step =
            'target';

        this.cdr.detectChanges();
    }


    // back to the list of the same page : the url's own path, the
    // add / edit / view part becomes list (owner 2026-12-12)
    onBackToList():
        void
    {
        const path =
            this.router.url.split(/[?#]/)[0];

        const list =
            path.replace(/\/(add|edit\/[^/]+|view\/[^/]+)\/?$/i, '/list');

        if (list === path)
        {
            void this.router.navigate(['list'], { relativeTo:this.route.parent });

            return;
        }

        void this.router.navigateByUrl(list, { replaceUrl:true });
    }


    onEdit():
        void
    {
        if (this.lifting)
        {
            // a Closed target year is locked (the API refuses too)
            if (this.statusText === 'Closed')
            {
                this.toast.info('Closed Target Year', `${this.lifting.LiftingNo} is Closed : a closed target year cannot be changed.`);

                return;
            }

            void this.router.navigate(['edit', this.lifting.PublicId], { relativeTo:this.route.parent });
        }
    }


    onPrint():
        void
    {
        if (!this.lifting)
        {
            return;
        }

        if (this.setup && !this.setup.CanPrint)
        {
            this.toast.error('Not Allowed', `You do not have the "Print" permission on ${LIFTING_PAGE_TITLES[this.pageType]}.`);

            return;
        }

        const token =
            saveLiftingPrintRequest
            ({
                pageType:this.pageType,
                search:'',
                status:'',
                monthStart:'',
                measure:this.analysisMeasure,
                publicId:this.lifting.PublicId
            });

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', LIFTING_PRINT_KEY, token],
                    {
                        queryParams:
                        {
                            doc:'lifting-record'
                        }
                    }
                )
            );

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print Failed', 'The browser blocked the print tab. Allow pop-ups for this site.');
        }
    }


    //===========================================================
    // Target vs Actual (the saved lifting)
    //===========================================================

    get analysisMonths():
        AnalysisMonth[]
    {
        const data =
            this.analysis;

        if (!data)
        {
            return [];
        }

        const q =
            this.analysisMeasure === 'qty';

        const now =
            thisMonth();

        return (data.Months ?? []).map
        (
            m =>
            {
                const month =
                    toMonthKey(m.MonthStart);

                const rows =
                    (data.Rows ?? []).filter(r => toMonthKey(r.MonthStart) === month);

                const pick =
                    (r: any, f: string) => Number(r[f + (q ? 'Qty' : 'Amount')]) || 0;

                const own =
                    rows.filter(r => !Number(r.ModelId)).reduce((t, r) => t + pick(r, 'Target'), 0);

                const split =
                    rows.filter(r => Number(r.ModelId)).reduce((t, r) => t + pick(r, 'Target'), 0);

                return {
                    month,
                    label:m.Label,
                    target:own > 0 ? own : split,
                    actual:rows.reduce((t, r) => t + pick(r, 'Actual'), 0),
                    lastYear:rows.reduce((t, r) => t + pick(r, 'LastYear'), 0),
                    reached:month <= now
                };
            }
        );
    }


    analysisTotal
    (
        field:
            'target' | 'actual' | 'lastYear',
        reachedOnly:
            boolean =
            false
    ):
        number
    {
        return this.analysisMonths
            .filter(m => !reachedOnly || m.reached)
            .reduce((t, m) => t + m[field], 0);
    }


    pct
    (
        target:
            number,
        actual:
            number
    ):
        number | null
    {
        return achievementOf(target, actual);
    }


    growth
    (
        actual:
            number,
        lastYear:
            number
    ):
        number | null
    {
        return growthOf(actual, lastYear);
    }


    devClass
    (
        target:
            number,
        actual:
            number
    ):
        string
    {
        const d =
            actual - target;

        return d > 0 ? 'lf-up' : d < 0 ? 'lf-down' : '';
    }


    // the target year so far (the right panel)
    get toDatePct():
        number | null
    {
        if (!this.analysis)
        {
            return null;
        }

        return achievementOf(this.analysisTotal('target', true), this.analysisTotal('actual', true));
    }


    get analysisUnit():
        string
    {
        return this.analysisMeasure === 'qty' ? 'units' : 'Tk';
    }
}
