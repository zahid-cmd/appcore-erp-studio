//===============================================================
// Tool purchase form (Service Operations > Service Tools > Tool
// Purchases & Disposals; owner 2026-12-14). Hand-written, NO Code
// Sync.
//
// The tools come from the Tools Master through the product shelf
// (as Procurement ; owner 2026-12-15) : image, last price from the
// supplier, quantity and unit cost.
//
// Draft : the supplier (payable ledger), the bill, the tools : name,
//         kept as single / counted, quantity, unit cost, where they
//         go, and an asset group to capitalise one (Fixed Assets in
//         use ; none = an expense).
// Post  : the expense voucher, Fixed Assets' own acquisition for the
//         capitalised lines, the tools into the register.
// Unpost: with a reason, while the tools are untouched.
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
    ProductShelfComponent
}
from '../../../procurement/shared/product-shelf/product-shelf';

import
{
    ShelfOptions,
    ShelfPick,
    ShelfProduct
}
from '../../../procurement/shared/product-shelf/product-shelf.model';

import
{
    ToastComponent
}
from '../../../../shared/components/utilities/toast/toast';

import
{
    TOOL_PROCUREMENT_ICON,
    ToolProcurementSetup,
    ToolTypeOption,
    ToolPurchase,
    ToolPurchaseSave,
    ToolTrackMode,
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

// a line being edited : a tool type of the catalogue
interface EditLine
{
    key:number;
    toolTypeId:number;
    // the saved line's (a type no longer in the catalogue)
    name:string;
    category:string;
    trackMode:ToolTrackMode;
    serialNo:string;
    quantity:number;
    unitCost:number;
    holderId:number;
    faLocationId:number;
    // posted : the tools made
    toolNos:string[];
}

// the catalogue by category (the line's picker)
interface TypeGroup
{
    category:string;
    types:ToolTypeOption[];
}


@Component
({
    selector:'app-tool-purchase-form',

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
        ProductShelfComponent,
        ToastComponent
    ],

    templateUrl:'./tool-purchase-form.html',

    styleUrl:'./tool-purchase-form.css'
})
export class ToolPurchaseForm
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
        [{ id:'purchase', label:'Purchase' }];

    mode:
        'add' | 'edit' | 'view' =
        'add';

    private publicId =
        '';

    setup:
        ToolProcurementSetup | null =
        null;

    purchase:
        ToolPurchase | null =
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

    centreItems:
        Option[] =
        [];

    payeeItems:
        Option[] =
        [];

    holderItems:
        Option[] =
        [];

    typeGroups:
        TypeGroup[] =
        [];

    locationItems:
        Option[] =
        [];

    // the fields
    purchaseDate:
        Date =
        new Date();

    branchId:
        number | null =
        null;

    payeeCode:
        string | null =
        null;

    billNo =
        '';

    remarks =
        '';

    lines:
        EditLine[] =
        [];

    // unpost : why
    unpostReason =
        '';

    private nextKey =
        1;

    readonly amountText =
        amountText;

    readonly dateText =
        dateText;


    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.publicId =
            String(this.route.snapshot.paramMap.get('id') ?? '').trim();

        this.mode =
            url.includes('/view/') ? 'view' : (this.publicId ? 'edit' : 'add');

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

    get isPosted():
        boolean
    {
        return this.purchase?.Status === 'Posted';
    }

    get locked():
        boolean
    {
        return this.isViewMode || this.saving || this.isPosted;
    }

    get pageTitle():
        string
    {
        return this.mode === 'add' ? 'Buy Tools' : (this.isPosted ? 'Tool Purchase' : (this.mode === 'edit' ? 'Edit Tool Purchase' : 'Tool Purchase'));
    }

    get faInUse():
        boolean
    {
        return !!this.setup?.FixedAssetsInUse;
    }

    get expenseTotal():
        number
    {
        return this.faInUse ? 0 : this.lines.reduce((s, l) => s + this.amountOf(l), 0);
    }

    get capitalTotal():
        number
    {
        return this.faInUse ? this.lines.reduce((s, l) => s + this.amountOf(l), 0) : 0;
    }

    get itemTotal():
        number
    {
        return this.lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0);
    }

    get payeeText():
        string
    {
        return this.payeeItems.find(p => p.value === this.payeeCode)?.label ?? (this.purchase?.SupplierName ?? '');
    }

    amountOf
    (
        l:
            EditLine
    ):
        number
    {
        return Math.round((Number(l.quantity) || 0) * (Number(l.unitCost) || 0) * 100) / 100;
    }

    typeOf
    (
        l:
            EditLine
    ):
        ToolTypeOption | null
    {
        return (this.setup?.ToolTypes ?? []).find(t => Number(t.ToolTypeId) === Number(l.toolTypeId)) ?? null;
    }

    // where the tools land : the centre's Central Tool Store (read
    // only ; they are allocated on the Tool Register)
    get landsIn():
        string
    {
        if (!this.branchId)
        {
            return '';
        }

        const room =
            (this.setup?.Holders ?? []).find(h => Number(h.BranchId) === Number(this.branchId) && h.HolderType === 'ROOM');

        return room ? room.Name : 'No Central Tool Store : open Tool Register once';
    }

    // the line's second row : code · part no · category
    lineNote
    (
        l:
            EditLine
    ):
        string
    {
        const type =
            this.typeOf(l);

        return [l.category, type?.PartNumber ? 'Part ' + type.PartNumber : '']
            .filter(x => !!x)
            .join(' · ');
    }


    //===========================================================
    // The product shelf : the Tools Master
    //===========================================================

    shelfOpen =
        false;

    shelfError =
        '';

    shelfProducts:
        ShelfProduct[] =
        [];

    readonly shelfOptions:
        ShelfOptions =
    {
        showMrp:false,
        showMargin:false,
        showFree:false,
        mrpRequired:false,
        priceWord:'Unit Cost',
        itemWord:'tool',
        itemsWord:'tools',
        icon:'fa-screwdriver-wrench',
        docWord:'purchase'
    };

    get shelfSubtitle():
        string
    {
        return this.payeeText
            ? `${this.payeeText} · the Tools Master`
            : 'The Tools Master';
    }

    openShelf():
        void
    {
        if (this.locked)
        {
            return;
        }

        if (!this.payeeCode)
        {
            this.toast.info('Product Shelf', 'Choose the supplier first : the shelf shows its last prices.');

            return;
        }

        const last =
            new Map<number, { cost:number; no:string }>();

        for (const p of this.setup?.LastPrices ?? [])
        {
            if (p.LedgerCode === this.payeeCode)
            {
                last.set(Number(p.ToolTypeId), { cost:Number(p.UnitCost) || 0, no:p.PurchaseNo });
            }
        }

        this.shelfProducts =
            (this.setup?.ToolTypes ?? []).map
            (
                t =>
                {
                    const id =
                        Number(t.ToolTypeId);

                    const price =
                        last.get(id);

                    const line =
                        this.lines.find(l => Number(l.toolTypeId) === id && !l.toolNos.length);

                    return {
                        code:t.Code,
                        name:t.Name,
                        unit:t.Unit || 'Pcs',
                        categoryId:Number(t.ToolCategoryId) || null,
                        categoryName:t.CategoryName,
                        subCategoryId:null,
                        subCategoryName:'',
                        imageUrl:this.service.imageUrl(t.ImagePath),
                        lastText:
                            price && price.cost > 0
                                ? `Last Tk ${amountText(price.cost)} · ${price.no}`
                                : 'No purchase from this supplier yet',
                        boughtBefore:!!price && price.cost > 0,
                        mrpText:'',
                        stockText:
                            [t.PartNumber ? 'Part ' + t.PartNumber : '', t.TrackMode === 'COUNT' ? 'Kept as a quantity' : 'Tracked one by one']
                                .filter(x => !!x)
                                .join(' · '),
                        stockTone:'',
                        room:null,
                        inOrderQty:line?.quantity ?? 0,
                        start:
                        {
                            qty:line?.quantity ?? 0,
                            free:0,
                            mrp:0,
                            margin:null,
                            dp:line?.unitCost || price?.cost || Number(t.UsualCost) || 0
                        },
                        blockedText:
                            this.faInUse && !t.Ready
                                ? 'Category not ready'
                                : undefined
                    };
                }
            );

        this.shelfError =
            '';

        this.shelfOpen =
            true;
    }

    closeShelf():
        void
    {
        this.shelfOpen =
            false;

        this.shelfError =
            '';
    }

    // a pick of a tool already on the purchase updates its line ;
    // the others come in as new lines (to the centre's store room)
    onShelfAdd
    (
        picks:
            ShelfPick[]
    ):
        void
    {
        if (this.locked || picks.length === 0)
        {
            return;
        }

        const room =
            (this.setup?.Holders ?? []).find(h => Number(h.BranchId) === Number(this.branchId) && h.HolderType === 'ROOM');

        // lines not yet given a tool go
        const lines =
            this.lines.filter(l => Number(l.toolTypeId) > 0 || l.toolNos.length > 0);

        for (const pick of picks)
        {
            const type =
                (this.setup?.ToolTypes ?? []).find(t => t.Code === pick.code);

            if (!type)
            {
                this.shelfError =
                    `${pick.code} is no longer in the Tools Master.`;

                return;
            }

            const qty =
                Math.max(1, Math.floor(Number(pick.figures.qty) || 0));

            const cost =
                Math.round((Number(pick.figures.dp) || 0) * 100) / 100;

            const line =
                lines.find(l => Number(l.toolTypeId) === Number(type.ToolTypeId) && !l.toolNos.length);

            if (line)
            {
                line.quantity = qty;
                line.unitCost = cost;

                if (qty !== 1)
                {
                    line.serialNo = '';
                }

                continue;
            }

            lines.push
            ({
                key:this.nextKey++,
                toolTypeId:Number(type.ToolTypeId),
                name:type.Name,
                category:type.CategoryName,
                trackMode:type.TrackMode === 'COUNT' ? 'COUNT' : 'SINGLE',
                serialNo:'',
                quantity:qty,
                unitCost:cost,
                holderId:Number(room?.ToolHolderId) || 0,
                faLocationId:0,
                toolNos:[]
            });
        }

        this.lines =
            [...lines];

        this.closeShelf();

        this.check();
    }

    // how a line is booked : an asset of its category (months), or
    // the minimum mode's voucher
    bookedAs
    (
        l:
            EditLine
    ):
        string
    {
        const type =
            this.typeOf(l);

        // short : the category shows under the tool's name
        if (!this.faInUse)
        {
            return 'Workshop Tools';
        }

        if (!type)
        {
            return 'Asset';
        }

        return type.Ready
            ? `Asset${type.LifeMonths ? ' · ' + type.LifeMonths + ' mo' : type.RuleText ? ' · ' + type.RuleText : ''}`
            : 'Category not ready';
    }

    holderName
    (
        id:
            number
    ):
        string
    {
        return this.holderItems.find(h => Number(h.value) === Number(id))?.label ?? '';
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

                        this.payeeItems =
                            (setup?.Payees ?? []).map(p => ({ label:p.Name, value:p.LedgerCode, code:p.Kind === 'Supplier' ? (p.SupplyType || 'Supplier') : (p.Kind || 'Payable ledger') }));

                        const groups =
                            new Map<string, ToolTypeOption[]>();

                        for (const t of setup?.ToolTypes ?? [])
                        {
                            groups.set(t.CategoryName, [...(groups.get(t.CategoryName) ?? []), t]);
                        }

                        this.typeGroups =
                            [...groups.entries()].map(([category, types]) => ({ category, types }));

                        if (this.publicId)
                        {
                            this.loadPurchase();

                            return;
                        }

                        this.branchId =
                            Number(this.route.snapshot.queryParamMap.get('branch'))
                            || (this.centreItems.length === 1 ? Number(this.centreItems[0].value) : null);

                        this.buildPickers();

                        this.refreshNo();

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
                            messageOf(error, 'The tool purchases could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private loadPurchase():
        void
    {
        this.service
            .getPurchase(this.publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    purchase =>
                    {
                        this.apply(purchase);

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
                            messageOf(error, 'The tool purchase could not be loaded.');

                        this.cdr.detectChanges();
                    }
            });
    }

    private apply
    (
        p:
            ToolPurchase
    ):
        void
    {
        this.purchase =
            p;

        this.purchaseDate =
            toDate(p.PurchaseDate) ?? new Date();

        this.branchId =
            Number(p.BranchId) || null;

        this.payeeCode =
            p.CreditLedgerCode || null;

        // a payee no longer listed still shows
        if (this.payeeCode && !this.payeeItems.some(x => x.value === this.payeeCode))
        {
            this.payeeItems =
                [{ label:p.SupplierName || this.payeeCode, value:this.payeeCode, code:'' }, ...this.payeeItems];
        }

        this.billNo =
            p.BillNo ?? '';

        this.remarks =
            p.Remarks ?? '';

        this.lines =
            (p.Lines ?? []).map
            (
                l =>
                ({
                    key:this.nextKey++,
                    toolTypeId:Number(l.ToolTypeId) || 0,
                    name:l.Name,
                    category:l.Category,
                    trackMode:l.TrackMode === 'COUNT' ? 'COUNT' : 'SINGLE',
                    serialNo:l.SerialNo,
                    quantity:Number(l.Quantity) || 1,
                    unitCost:Number(l.UnitCost) || 0,
                    holderId:Number(l.ToolHolderId) || 0,
                    faLocationId:Number(l.FaLocationId) || 0,
                    toolNos:l.ToolNos ?? []
                })
            );


        this.unpostReason =
            '';

        this.buildPickers();

        this.refreshNo();
    }

    // the centre's holders and asset locations
    private buildPickers():
        void
    {
        const id =
            Number(this.branchId) || 0;

        this.holderItems =
            (this.setup?.Holders ?? [])
                .filter(h => Number(h.BranchId) === id)
                .map(h => ({ label:h.Name, value:Number(h.ToolHolderId), code:h.HolderTypeText }));

        // a holder of a saved line that is no longer listed
        for (const l of this.purchase?.Lines ?? [])
        {
            if (l.ToolHolderId && !this.holderItems.some(h => Number(h.value) === Number(l.ToolHolderId)))
            {
                this.holderItems.push({ label:l.HolderName || 'Holder', value:Number(l.ToolHolderId), code:'' });
            }
        }

        this.locationItems =
        [
            { label:'No location', value:0 },
            ...(this.setup?.AssetLocations ?? [])
                .filter(l => Number(l.BranchId) === id)
                .map(l => ({ label:l.Name, value:Number(l.Id), code:l.Code }))
        ];
    }

    private state():
        string
    {
        return JSON.stringify
        ([
            isoDate(this.purchaseDate), this.branchId, this.payeeCode, this.billNo, this.remarks,
            this.lines.map(l => [l.toolTypeId, l.serialNo, l.quantity, l.unitCost, l.holderId, l.faLocationId])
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

    check():
        void
    {
        this.hasChanges =
            this.state() !== this.original;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Fields
    //===========================================================

    onDate(value: any): void { if (value instanceof Date) { this.purchaseDate = value; } this.refreshNo(); this.check(); }

    // a new purchase shows the number it will take (PITP-<centre>-
    // <year>-<month>-...) ; another computer saving first may take it
    nextNo =
        '';

    private refreshNo():
        void
    {
        if (this.purchase?.PurchaseNo || !this.branchId || !this.purchaseDate)
        {
            this.nextNo =
                '';

            return;
        }

        this.service
            .peekPurchaseNo(Number(this.branchId), isoDate(this.purchaseDate))
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    no =>
                    {
                        this.nextNo =
                            no;

                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                        this.nextNo = ''
            });
    }

    onPayee(value: any): void { this.payeeCode = value ? String(value) : null; this.check(); }

    onBill(value: any): void { this.billNo = String(value ?? ''); this.check(); }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); this.check(); }

    onReason(value: any): void { this.unpostReason = String(value ?? ''); }

    onCentre
    (
        value:
            any
    ):
        void
    {
        this.branchId =
            Number(value) || null;

        this.buildPickers();

        this.refreshNo();

        // the holders are the centre's
        for (const l of this.lines)
        {
            if (!this.holderItems.some(h => Number(h.value) === Number(l.holderId)))
            {
                l.holderId = 0;
            }

            l.faLocationId = 0;
        }

        this.check();
    }

    addLine():
        void
    {
        const room =
            (this.setup?.Holders ?? []).find(h => Number(h.BranchId) === Number(this.branchId) && h.HolderType === 'ROOM');

        this.lines =
        [
            ...this.lines,
            {
                key:this.nextKey++,
                toolTypeId:0,
                name:'',
                category:'',
                trackMode:'SINGLE',
                serialNo:'',
                quantity:1,
                unitCost:0,
                holderId:Number(room?.ToolHolderId) || 0,
                faLocationId:0,
                toolNos:[]
            }
        ];

        this.check();
    }

    removeLine
    (
        line:
            EditLine
    ):
        void
    {
        this.lines =
            this.lines.filter(l => l !== line);

        this.check();
    }

    onLineSerial
    (
        line:
            EditLine,
        value:
            any
    ):
        void
    {
        line.serialNo =
            String(value ?? '');

        this.check();
    }

    // a tool type : its name, category and single / counted ; its
    // usual cost as a start
    onLineType
    (
        line:
            EditLine,
        value:
            any
    ):
        void
    {
        line.toolTypeId =
            Number(value) || 0;

        const type =
            this.typeOf(line);

        if (type)
        {
            line.name = type.Name;
            line.category = type.CategoryName;
            line.trackMode = type.TrackMode === 'COUNT' ? 'COUNT' : 'SINGLE';

            if (!line.unitCost && type.UsualCost > 0)
            {
                line.unitCost = Number(type.UsualCost);
            }

            if (line.trackMode === 'COUNT')
            {
                line.serialNo = '';
            }
        }

        this.check();
    }

    onLineNumber
    (
        line:
            EditLine,
        field:
            'quantity' | 'unitCost',
        value:
            any
    ):
        void
    {
        const n =
            Number(value);

        line[field] =
            !isFinite(n) || n < 0
                ? 0
                : field === 'quantity' ? Math.floor(n) : Math.round(n * 100) / 100;

        if (field === 'quantity' && line.quantity !== 1)
        {
            line.serialNo = '';
        }

        this.check();
    }


    onLineHolder(line: EditLine, value: any): void { line.holderId = Number(value) || 0; this.check(); }


    onLineLocation(line: EditLine, value: any): void { line.faLocationId = Number(value) || 0; this.check(); }


    //===========================================================
    // Save (Draft)
    //===========================================================

    private problem():
        string
    {
        if (!this.branchId)
        {
            return 'Choose the service centre.';
        }

        if (this.lines.length === 0)
        {
            return 'Add at least one tool.';
        }

        for (let i = 0; i < this.lines.length; i++)
        {
            const l =
                this.lines[i];

            const label =
                `Line ${i + 1}`;

            const type =
                this.typeOf(l);

            if (!type)
            {
                return `${label} : choose the tool from the shelf.`;
            }

            if (this.faInUse && !type.Ready)
            {
                return `${label} : ${type.CategoryName} has no asset group with its months yet (Tools Setup).`;
            }

            if (l.quantity < 1)
            {
                return `${label} : give the quantity.`;
            }

            if (l.unitCost <= 0)
            {
                return `${label} : give the unit cost.`;
            }


        }

        return '';
    }

    private input():
        ToolPurchaseSave
    {
        return {
            PurchaseDate:isoDate(this.purchaseDate),
            BranchId:Number(this.branchId) || 0,
            PayeeLedgerCode:this.payeeCode ?? '',
            BillNo:this.billNo.trim(),
            Remarks:this.remarks.trim(),
            Lines:this.lines.map
            (
                l =>
                ({
                    ToolTypeId:l.toolTypeId,
                    SerialNo:l.trackMode === 'SINGLE' && l.quantity === 1 ? l.serialNo.trim() : '',
                    Quantity:l.quantity,
                    UnitCost:l.unitCost,
                    // the centre's store room (allocated on the Tool Register)
                    ToolHolderId:0,
                    FaLocationId:0
                })
            )
        };
    }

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
            this.problem();

        if (problem)
        {
            this.toast.warning('Check The Form', problem);

            return;
        }

        const editing =
            this.mode === 'edit' && !!this.purchase;

        this.startProgress
        (
            editing ? 'Updating Purchase' : 'Saving Purchase',
            `Please wait while the purchase (Tk ${amountText(this.expenseTotal + this.capitalTotal)}) is being saved as a draft...`
        );

        const call =
            editing && this.purchase
                ? this.service.updatePurchase(this.purchase.PublicId, this.input())
                : this.service.createPurchase(this.input());

        this.withMinimumDuration(call)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            'Purchase saved.',
                            () =>
                            {
                                this.toast.success(editing ? 'Update Successful' : 'Save Successful', `${saved?.PurchaseNo ?? 'The purchase'} saved as a draft. Post it to bring the tools in.`);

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
                                this.toast.error(editing ? 'Update Failed' : 'Save Failed', messageOf(error, 'The purchase could not be saved.'))
                        );
                    }
            });
    }


    //===========================================================
    // Post / Unpost
    //===========================================================

    onPost():
        void
    {
        const p =
            this.purchase;

        if (!p || this.isPosted || this.saving)
        {
            return;
        }

        if (this.hasChanges)
        {
            this.toast.warning('Not Saved', 'Save the changes first, then post.');

            return;
        }

        this.confirmDialog.open
        (
            'Post Purchase',
            `Post ${p.PurchaseNo} : Tk ${amountText(p.TotalAmount)}.`
            + (this.faInUse
                ? ' Fixed Assets makes the asset cards of each tool category and depreciates them over its months.'
                : ' One voucher : Service Tools - Workshop Tools against the supplier ; no depreciation.')
            + ' The tools go into the Tool Register.',
            ():
                void =>
            {
                this.startProgress('Posting Purchase', `Please wait while ${p.PurchaseNo} is being posted...`);

                this.withMinimumDuration(this.service.postPurchase(p.PublicId))
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            saved =>
                            {
                                this.completeProgress
                                (
                                    'Purchase posted.',
                                    () =>
                                    {
                                        this.toast.success('Post Successful', `${saved?.PurchaseNo ?? p.PurchaseNo} posted : ${saved?.ItemCount ?? ''} tool(s) in the register.`);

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
                                        this.toast.error('Post Failed', messageOf(error, 'The purchase could not be posted.'))
                                );
                            }
                    });
            },
            'Post',
            'Cancel',
            'primary'
        );
    }

    onUnpost():
        void
    {
        const p =
            this.purchase;

        if (!p || !this.isPosted || this.saving)
        {
            return;
        }

        if (!this.unpostReason.trim())
        {
            this.toast.warning('Check The Form', 'Write why the purchase is unposted.');

            return;
        }

        this.confirmDialog.open
        (
            'Unpost Purchase',
            `Unpost ${p.PurchaseNo}? Its vouchers are cancelled${p.FaAcquisitionCode ? ', Fixed Assets unposts ' + p.FaAcquisitionCode : ''} and its tools leave the register. It goes back to a draft.`,
            ():
                void =>
            {
                this.startProgress('Unposting Purchase', `Please wait while ${p.PurchaseNo} is being unposted...`);

                this.withMinimumDuration(this.service.unpostPurchase(p.PublicId, this.unpostReason.trim()))
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe
                    ({
                        next:
                            () =>
                            {
                                this.completeProgress
                                (
                                    'Purchase unposted.',
                                    () =>
                                    {
                                        this.toast.success('Unpost Successful', `${p.PurchaseNo} is a draft again.`);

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
                                        this.toast.error('Unpost Failed', messageOf(error, 'The purchase could not be unposted.'))
                                );
                            }
                    });
            },
            'Unpost',
            'Cancel',
            'danger'
        );
    }

    onClear():
        void
    {
        if (this.locked)
        {
            return;
        }

        if (this.purchase)
        {
            this.apply(this.purchase);
        }
        else
        {
            this.payeeCode = null;
            this.billNo = '';
            this.remarks = '';
            this.lines = [];
            this.purchaseDate = new Date();
        }

        this.snapshot();
    }

    onEdit():
        void
    {
        if (this.purchase && !this.isPosted)
        {
            void this.router.navigate(['purchases', 'edit', this.purchase.PublicId], { relativeTo:this.route.parent });
        }
    }

    onBackToList():
        void
    {
        const path =
            this.router.url.split(/[?#]/)[0];

        const list =
            path.replace(/\/purchases\/(add|edit\/[^/]+|view\/[^/]+)\/?$/i, '/list');

        if (list === path)
        {
            void this.router.navigate(['list'], { relativeTo:this.route.parent });

            return;
        }

        void this.router.navigateByUrl(list, { replaceUrl:true });
    }
}
