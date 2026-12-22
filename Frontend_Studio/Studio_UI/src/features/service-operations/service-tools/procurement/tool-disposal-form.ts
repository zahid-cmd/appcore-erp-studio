//===============================================================
// Tool disposal form (Service Operations > Service Tools > Tool
// Purchases & Disposals; owner 2026-12-14). Hand-written, NO Code
// Sync.
//
// A tool of the register sold, scrapped, written off or lost.
// A tool that is an asset is disposed by Fixed Assets itself (book
// value, gain / loss) ; any other tool's price is booked as the
// sale of tools. Saving posts it ; View : Reverse with a reason.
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
    DatepickerComponent
}
from '../../../../shared/components/controls/datepicker/datepicker';

import
{
    CommandCenterComponent
}
from '../../../../shared/components/utilities/command-center/command-center';

import
{
    ConfirmDialogComponent
}
from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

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
    DISPOSAL_KINDS,
    TOOL_PROCUREMENT_ICON,
    ToolDisposable,
    ToolDisposal,
    ToolProcurementSetup,
    amountText,
    dateText,
    isoDate,
    messageOf,
    toDate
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


@Component
({
    selector:'app-tool-disposal-form',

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
        DatepickerComponent,
        CommandCenterComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./tool-disposal-form.html',

    styleUrl:'./tool-disposal-form.css'
})
export class ToolDisposalForm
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

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

    readonly icon =
        TOOL_PROCUREMENT_ICON;

    readonly today =
        new Date();

    readonly kindItems:
        Option[] =
        DISPOSAL_KINDS.map(k => ({ label:k, value:k }));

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

    readonly steps:
        StepTabsStep[] =
        [{ id:'disposal', label:'Disposal' }];

    mode:
        'add' | 'view' =
        'add';

    private publicId =
        '';

    setup:
        ToolProcurementSetup | null =
        null;

    disposal:
        ToolDisposal | null =
        null;

    loading =
        true;

    error =
        '';

    saving =
        false;

    centreItems:
        Option[] =
        [];

    toolItems:
        Option[] =
        [];

    // the fields
    disposalDate:
        Date =
        new Date();

    branchId:
        number | null =
        null;

    toolId:
        number | null =
        null;

    kind =
        'Scrap';

    quantity =
        1;

    salePrice =
        0;

    buyerName =
        '';

    remarks =
        '';

    reverseReason =
        '';

    readonly amountText =
        amountText;

    readonly dateText =
        dateText;


    ngOnInit():
        void
    {
        this.publicId =
            String(this.route.snapshot.paramMap.get('id') ?? '').trim();

        this.mode =
            this.publicId ? 'view' : 'add';

        this.load();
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
        return this.isViewMode || this.saving;
    }

    get tool():
        ToolDisposable | null
    {
        return (this.setup?.Tools ?? []).find(t => Number(t.ServiceToolId) === Number(this.toolId)) ?? null;
    }

    get counted():
        boolean
    {
        return this.tool?.TrackMode === 'COUNT';
    }

    get priced():
        boolean
    {
        return this.kind === 'Sale' || this.kind === 'Scrap';
    }

    get isAsset():
        boolean
    {
        return Number(this.tool?.FaAssetId) > 0;
    }

    get pageTitle():
        string
    {
        return this.isViewMode ? 'Tool Disposal' : 'Dispose Of A Tool';
    }

    get gainLoss():
        number
    {
        const t =
            this.tool;

        return t && this.isAsset ? (this.priced ? this.salePrice : 0) - (Number(t.BookValue) || 0) : 0;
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
            .getProcurementSetup()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    setup =>
                    {
                        this.setup =
                            setup;

                        this.centreItems =
                            (setup?.Centres ?? []).map(c => ({ label:c.Name, value:Number(c.Id) }));

                        if (this.publicId)
                        {
                            this.loadDisposal();

                            return;
                        }

                        this.branchId =
                            Number(this.route.snapshot.queryParamMap.get('branch'))
                            || (this.centreItems.length === 1 ? Number(this.centreItems[0].value) : null);

                        this.buildTools();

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
                            messageOf(error, 'The tool disposals could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private loadDisposal():
        void
    {
        this.service
            .getDisposal(this.publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    d =>
                    {
                        this.disposal =
                            d;

                        this.disposalDate =
                            toDate(d.DisposalDate) ?? new Date();

                        this.branchId =
                            Number(d.BranchId) || null;

                        this.kind =
                            d.Kind;

                        this.quantity =
                            Number(d.Quantity) || 1;

                        this.salePrice =
                            Number(d.SalePrice) || 0;

                        this.buyerName =
                            d.BuyerName ?? '';

                        this.remarks =
                            d.Remarks ?? '';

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
                            messageOf(error, 'The tool disposal could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    // the tools of the centre still in use
    private buildTools():
        void
    {
        const id =
            Number(this.branchId) || 0;

        this.toolItems =
            (this.setup?.Tools ?? [])
                .filter(t => Number(t.BranchId) === id)
                .map
                (
                    t =>
                    ({
                        label:`${t.ToolNo} · ${t.Name}${t.TrackMode === 'COUNT' ? ' x ' + t.Quantity : ''}`,
                        value:Number(t.ServiceToolId),
                        code:t.AssetNo ? `Asset ${t.AssetNo}` : t.HolderName
                    })
                );

        if (this.toolId && !this.toolItems.some(t => Number(t.value) === Number(this.toolId)))
        {
            this.toolId =
                null;
        }
    }


    //===========================================================
    // Fields
    //===========================================================

    onDate(value: any): void { if (value instanceof Date) { this.disposalDate = value; } this.cdr.detectChanges(); }

    onCentre(value: any): void { this.branchId = Number(value) || null; this.buildTools(); this.cdr.detectChanges(); }

    onBuyer(value: any): void { this.buyerName = String(value ?? ''); }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); }

    onReason(value: any): void { this.reverseReason = String(value ?? ''); }

    onTool
    (
        value:
            any
    ):
        void
    {
        this.toolId =
            Number(value) || null;

        this.quantity =
            Number(this.tool?.Quantity) || 1;

        this.cdr.detectChanges();
    }

    onKind
    (
        value:
            any
    ):
        void
    {
        this.kind =
            String(value ?? 'Scrap');

        if (!this.priced)
        {
            this.salePrice =
                0;
        }

        this.cdr.detectChanges();
    }

    onQuantity
    (
        value:
            any
    ):
        void
    {
        const n =
            Math.floor(Number(value) || 0);

        this.quantity =
            Math.min(Number(this.tool?.Quantity) || 1, Math.max(1, n));

        this.cdr.detectChanges();
    }

    onPrice
    (
        value:
            any
    ):
        void
    {
        const n =
            Number(value);

        this.salePrice =
            isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Save (posts)
    //===========================================================

    onSave():
        void
    {
        if (this.locked)
        {
            return;
        }

        const t =
            this.tool;

        const problem =
            !this.branchId
                ? 'Choose the service centre.'
                : !t
                    ? 'Choose the tool.'
                    : this.kind === 'Sale' && this.salePrice <= 0
                        ? 'A sale needs its price.'
                        : this.isAsset && this.quantity !== t.Quantity
                            ? `${t.ToolNo} is one asset card : dispose of all ${t.Quantity}.`
                            : '';

        if (problem || !t)
        {
            this.toast.warning('Check The Form', problem);

            return;
        }

        this.confirmDialog.open
        (
            'Dispose Of The Tool',
            `${this.kind} of ${t.ToolNo} ${t.Name}${this.counted ? ' x ' + this.quantity : ''}`
            + (this.priced && this.salePrice > 0 ? ` for Tk ${amountText(this.salePrice)}` : '')
            + '. '
            + (this.isAsset
                ? `Fixed Assets disposes of asset ${t.AssetNo} (book value Tk ${amountText(t.BookValue)}, ${this.gainLoss >= 0 ? 'gain' : 'loss'} Tk ${amountText(Math.abs(this.gainLoss))}).`
                : 'It is not an asset card : the register only, no voucher' + (this.priced && this.salePrice > 0 ? ' (receive the price on a Receipt Voucher).' : '.'))
            + ' It is posted now.',
            ():
                void =>
            {
                this.save(t);
            },
            'Dispose',
            'Cancel',
            'danger'
        );
    }

    private save
    (
        t:
            ToolDisposable
    ):
        void
    {
        this.startProgress('Saving Disposal', `Please wait while the ${this.kind.toLowerCase()} of ${t.ToolNo} is being posted...`);

        this.withMinimumDuration
        (
            this.service.createDisposal
            ({
                DisposalDate:isoDate(this.disposalDate),
                ServiceToolId:t.ServiceToolId,
                Kind:this.kind,
                Quantity:this.counted ? this.quantity : 1,
                BuyerName:this.buyerName.trim(),
                SalePrice:this.priced ? this.salePrice : 0,
                Remarks:this.remarks.trim()
            })
        )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            'Disposal saved.',
                            () =>
                            {
                                this.toast.success('Save Successful', `${saved?.DisposalNo ?? 'The disposal'} posted : ${t.ToolNo} ${this.kind.toLowerCase()}.`);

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
                                this.toast.error('Save Failed', messageOf(error, 'The disposal could not be saved.'))
                        );
                    }
            });
    }

    onReverse():
        void
    {
        const d =
            this.disposal;

        if (!d || this.saving)
        {
            return;
        }

        if (!this.reverseReason.trim())
        {
            this.toast.warning('Check The Form', 'Write why the disposal is reversed.');

            return;
        }

        this.confirmDialog.open
        (
            'Reverse Disposal',
            `Reverse ${d.DisposalNo}? ${d.FaDisposalCode ? 'Fixed Assets deletes ' + d.FaDisposalCode + ' and the asset comes back. ' : (d.JournalVoucherNo ? 'Voucher ' + d.JournalVoucherNo + ' is cancelled. ' : '')}${d.ToolNo} comes back as it was.`,
            ():
                void =>
            {
                this.startProgress('Reversing Disposal', `Please wait while ${d.DisposalNo} is being reversed...`);

                this.withMinimumDuration(this.service.reverseDisposal(d.PublicId, this.reverseReason.trim()))
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.completeProgress
                                (
                                    'Disposal reversed.',
                                    () =>
                                    {
                                        this.toast.success('Reverse Successful', `${d.DisposalNo} reversed : ${d.ToolNo} is back.`);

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
                                        this.toast.error('Reverse Failed', messageOf(error, 'The disposal could not be reversed.'))
                                );
                            }
                    });
            },
            'Reverse',
            'Cancel',
            'primary'
        );
    }

    onClear():
        void
    {
        if (this.locked)
        {
            return;
        }

        this.toolId = null;
        this.kind = 'Scrap';
        this.quantity = 1;
        this.salePrice = 0;
        this.buyerName = '';
        this.remarks = '';
        this.disposalDate = new Date();

        this.cdr.detectChanges();
    }

    onBackToList():
        void
    {
        const path =
            this.router.url.split(/[?#]/)[0];

        const list =
            path.replace(/\/disposals\/(add|view\/[^/]+)\/?$/i, '/list');

        if (list === path)
        {
            void this.router.navigate(['list'], { relativeTo:this.route.parent, queryParams:{ tab:'disposals' } });

            return;
        }

        void this.router.navigateByUrl(`${list}?tab=disposals`, { replaceUrl:true });
    }
}
