//===============================================================
// Tool allocation form (Service Operations > Service Tools > Tool
// Register > Allocations; owner 2026-12-18). Hand-written, NO
// Code Sync.
//
// Tools bought come into the centre's store room. An allocation
// gives tools from one holder to another : the store room to a
// bay, a technician, a toolbox or a shared pool, or back. The
// "from" holder's tools are listed : single tools are ticked,
// counted ones take a quantity. Saved = done : the register
// changes at once (each tool's history says Moved).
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
    TOOL_ALLOCATION_ICON,
    ToolAllocation,
    ToolHolder,
    ToolSetup,
    ToolStock,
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

// a tool of the "from" holder and what is given of it
interface StockLine
    extends ToolStock
{
    give:number;
}


@Component
({
    selector:'app-tool-allocation-form',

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

    templateUrl:'./allocation-form.html',

    styleUrl:'./allocation-form.css'
})
export class ToolAllocationForm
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
        TOOL_ALLOCATION_ICON;

    readonly today =
        new Date();

    readonly dateText =
        dateText;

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
        [{ id:'allocation', label:'Allocation' }];

    mode:
        'add' | 'view' | 'edit' =
        'add';

    // the toolboxes that already have an allocation : a new one
    // can't go to them (they are edited instead)
    private takenIds =
        new Set<number>();

    private publicId =
        '';

    // edit : what was loaded, to tell a change
    private original =
        '';

    loading =
        true;

    error =
        '';

    saving =
        false;

    setup:
        ToolSetup | null =
        null;

    allocation:
        ToolAllocation | null =
        null;

    centreItems:
        Option[] =
        [];

    holderItems:
        Option[] =
        [];

    branchId:
        number | null =
        null;

    fromId:
        number | null =
        null;

    toId:
        number | null =
        null;

    allocationDate:
        Date =
        new Date();

    givenBy =
        '';

    receivedBy =
        '';

    remarks =
        '';

    stock:
        StockLine[] =
        [];

    stockLoading =
        false;

    private stockSeq =
        0;

    get locked():
        boolean
    {
        return this.mode === 'view' || this.saving;
    }

    get pageTitle():
        string
    {
        return this.mode === 'view'
            ? `Allocation ${this.allocation?.AllocationNo ?? ''}`.trim()
            : this.mode === 'edit'
                ? `Edit ${this.allocation?.AllocationNo ?? 'Allocation'}`
                : 'Give Tools';
    }

    // the service centre's staff (HR Management) : who hands the
    // tools over / who takes them (the name is kept)
    private staffKey =
        '';

    private staffCache:
        Option[] =
        [];

    get staffItems():
        Option[]
    {
        const key =
            `${this.branchId}|${this.givenBy}|${this.receivedBy}|${this.setup?.Employees?.length ?? 0}`;

        if (key !== this.staffKey)
        {
            this.staffKey =
                key;

            this.staffCache =
                this.buildStaff();
        }

        return this.staffCache;
    }

    private buildStaff():
        Option[]
    {
        const all =
            this.setup?.Employees ?? [];

        const here =
            all.filter(e => Number(e.BranchId) === Number(this.branchId));

        const items:
            Option[] =
            (here.length > 0 ? here : all).map(e => ({ label:e.Name, value:e.Name, code:e.Code }));

        // a saved name that is not in the list (left, moved)
        for (const name of [this.givenBy, this.receivedBy])
        {
            if (name && !items.some(i => i.value === name))
            {
                items.unshift({ label:name, value:name, code:'' });
            }
        }

        return items;
    }

    get toItems():
        Option[]
    {
        return this.holderItems.filter(h =>
            Number(h.value) !== Number(this.fromId)
            && (this.mode !== 'add' || !this.takenIds.has(Number(h.value))));
    }

    get chosen():
        StockLine[]
    {
        return this.stock.filter(s => s.give > 0);
    }

    get chosenTotal():
        number
    {
        return this.chosen.reduce((sum, s) => sum + s.give, 0);
    }

    get hasChanges():
        boolean
    {
        if (this.mode === 'edit')
        {
            return !!this.original && this.editState() !== this.original;
        }

        return this.mode === 'add' && (this.chosen.length > 0 || !!this.givenBy || !!this.receivedBy || !!this.remarks);
    }

    holderName
    (
        id:
            number | null
    ):
        string
    {
        return (this.setup?.Holders ?? []).find(h => Number(h.ToolHolderId) === Number(id))?.Name ?? '';
    }


    ngOnInit():
        void
    {
        const id =
            String(this.route.snapshot.paramMap.get('id') ?? '');

        this.publicId =
            id;

        this.mode =
            !id ? 'add' : this.route.snapshot.data?.['mode'] === 'edit' ? 'edit' : 'view';

        this.service
            .getSetup()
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

                        if (id)
                        {
                            this.loadAllocation(id);

                            return;
                        }

                        this.branchId =
                            Number(this.route.snapshot.queryParamMap.get('branch'))
                            || (this.centreItems.length === 1 ? Number(this.centreItems[0].value) : null);

                        this.buildHolders(true);

                        this.refreshNo();

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.error =
                            messageOf(error, 'The tool register could not be loaded.');

                        this.loading =
                            false;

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

    private loadAllocation
    (
        id:
            string
    ):
        void
    {
        this.service
            .getAllocation(id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    a =>
                    {
                        this.allocation =
                            a;

                        this.branchId =
                            Number(a.BranchId) || null;

                        this.buildHolders(false);

                        this.fromId =
                            Number(a.FromHolderId) || null;

                        this.toId =
                            Number(a.ToHolderId) || null;

                        this.allocationDate =
                            toDate(a.AllocationDate) ?? new Date();

                        this.givenBy =
                            a.GivenBy ?? '';

                        this.receivedBy =
                            a.ReceivedBy ?? '';

                        this.remarks =
                            a.Remarks ?? '';

                        if (this.mode === 'edit')
                        {
                            this.loadEditStock(a);
                        }

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.error =
                            messageOf(error, 'The allocation could not be loaded.');

                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    }
            });
    }

    // the centre's holders ; a new allocation starts from the store
    // room
    private buildHolders
    (
        pickRoom:
            boolean
    ):
        void
    {
        const holders:
            ToolHolder[] =
            (this.setup?.Holders ?? [])
                .filter(h => Number(h.BranchId) === Number(this.branchId) && (h.IsActive || this.mode !== 'add'));

        // code wise : the Central Tool Store first, then TBX-BAY-0001,
        // TBX-BAY-0002 ... (numbers in the code compared as numbers)
        this.holderItems =
            [...holders]
                .sort((a, b) =>
                    Number(b.HolderType === 'ROOM') - Number(a.HolderType === 'ROOM')
                    || String(a.Code ?? '').localeCompare(String(b.Code ?? ''), undefined, { numeric:true, sensitivity:'base' }))
                .map(h =>
                ({
                    label:h.Name,
                    value:Number(h.ToolHolderId),
                    code:[h.Code, h.HolderTypeText, h.ResponsibleName].filter(x => !!x).join(' · ')
                }));

        if (!pickRoom)
        {
            return;
        }

        this.loadTaken();

        const room =
            holders.find(h => h.HolderType === 'ROOM');

        this.fromId =
            room ? Number(room.ToolHolderId) : null;

        this.toId =
            null;

        this.loadStock();
    }

    // the toolboxes that already have an allocation
    private loadTaken():
        void
    {
        this.takenIds =
            new Set<number>();

        if (!this.branchId)
        {
            return;
        }

        const branch =
            Number(this.branchId);

        this.service
            .getAllocatedHolders(branch)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    ids =>
                    {
                        if (Number(this.branchId) !== branch)
                        {
                            return;
                        }

                        this.takenIds =
                            new Set<number>(ids ?? []);

                        if (this.toId && this.takenIds.has(Number(this.toId)))
                        {
                            this.toId =
                                null;
                        }

                        this.cdr.detectChanges();
                    },
                error:
                    () => {}
            });
    }

    // edit : the "from" holder's tools with this allocation undone,
    // the allocation's tools already in the cart
    private loadEditStock
    (
        a:
            ToolAllocation
    ):
        void
    {
        const seq =
            ++this.stockSeq;

        this.stockLoading =
            true;

        this.service
            .getAllocationEditStock(this.publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    rows =>
                    {
                        if (seq !== this.stockSeq)
                        {
                            return;
                        }

                        const given =
                            new Map<number, number>();

                        for (const l of a.Lines ?? [])
                        {
                            given.set(Number(l.ServiceToolId), (given.get(Number(l.ServiceToolId)) ?? 0) + (Number(l.Quantity) || 0));
                        }

                        this.stock =
                            (rows ?? []).map(r => ({ ...r, give:Math.min(given.get(Number(r.ServiceToolId)) ?? 0, Number(r.Quantity) || 0) }));

                        this.original =
                            this.editState();

                        this.stockLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        if (seq !== this.stockSeq)
                        {
                            return;
                        }

                        this.stockLoading =
                            false;

                        this.toast.error('Load Failed', messageOf(error, 'The holder\'s tools could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }

    private editState():
        string
    {
        return JSON.stringify
        ([
            this.givenBy, this.receivedBy, this.remarks,
            this.chosen.map(s => `${s.ServiceToolId}:${s.give}`)
        ]);
    }

    private loadStock():
        void
    {
        const seq =
            ++this.stockSeq;

        this.stock =
            [];

        if (!this.branchId || !this.fromId)
        {
            this.stockLoading =
                false;

            return;
        }

        this.stockLoading =
            true;

        this.cdr.detectChanges();

        this.service
            .getAllocationStock(Number(this.branchId), Number(this.fromId))
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    rows =>
                    {
                        if (seq !== this.stockSeq)
                        {
                            return;
                        }

                        this.stock =
                            (rows ?? []).map(r => ({ ...r, give:0 }));

                        this.stockLoading =
                            false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        if (seq !== this.stockSeq)
                        {
                            return;
                        }

                        this.stockLoading =
                            false;

                        this.toast.error('Load Failed', messageOf(error, 'The holder\'s tools could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // Field changes
    //===========================================================

    onCentre
    (
        value:
            any
    ):
        void
    {
        this.branchId =
            Number(value) || null;

        this.buildHolders(true);

        this.refreshNo();
    }

    onFrom
    (
        value:
            any
    ):
        void
    {
        this.fromId =
            Number(value) || null;

        if (Number(this.toId) === Number(this.fromId))
        {
            this.toId =
                null;
        }

        this.loadStock();
    }

    onTo(value: any): void { this.toId = Number(value) || null; }

    onDate(value: any): void { if (value instanceof Date) { this.allocationDate = value; } this.refreshNo(); }

    // a new allocation shows the number it will take (TALC-<centre>-
    // <year>-<month>-...) ; another computer saving first may take it
    nextNo =
        '';

    private refreshNo():
        void
    {
        if (this.mode !== 'add' || !this.branchId)
        {
            this.nextNo =
                '';

            return;
        }

        this.service
            .peekAllocationNo(Number(this.branchId), isoDate(this.allocationDate))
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

    onGivenBy(value: any): void
    {
        this.givenBy =
            String(value ?? '');

        // one person can't hand over to themselves
        if (this.givenBy && this.givenBy === this.receivedBy)
        {
            this.receivedBy =
                '';
        }
    }

    onReceivedBy(value: any): void
    {
        this.receivedBy =
            String(value ?? '');

        if (this.receivedBy && this.receivedBy === this.givenBy)
        {
            this.givenBy =
                '';
        }
    }

    // Given By leaves out who receives, Received By leaves out who gives
    private givenKey =
        '';

    private givenCache:
        Option[] =
        [];

    get givenItems():
        Option[]
    {
        const all =
            this.staffItems;

        const key =
            `${this.staffKey}#${this.receivedBy}`;

        if (key !== this.givenKey)
        {
            this.givenKey =
                key;

            this.givenCache =
                all.filter(i => !this.receivedBy || i.value !== this.receivedBy);
        }

        return this.givenCache;
    }

    private receivedKey =
        '';

    private receivedCache:
        Option[] =
        [];

    get receivedItems():
        Option[]
    {
        const all =
            this.staffItems;

        const key =
            `${this.staffKey}#${this.givenBy}`;

        if (key !== this.receivedKey)
        {
            this.receivedKey =
                key;

            this.receivedCache =
                all.filter(i => !this.givenBy || i.value !== this.givenBy);
        }

        return this.receivedCache;
    }

    onRemarks(value: any): void { this.remarks = String(value ?? ''); }

    // a single tool : ticked or not
    onTick
    (
        s:
            StockLine,
        checked:
            boolean
    ):
        void
    {
        s.give =
            checked ? 1 : 0;
    }

    // a counted item : 0 to what the holder has
    onGive
    (
        s:
            StockLine,
        value:
            any
    ):
        void
    {
        const n =
            Math.floor(Number(value) || 0);

        s.give =
            Math.max(0, Math.min(Number(s.Quantity) || 0, n));

        this.cdr.detectChanges();
    }

    // a line out of the cart
    removeLine
    (
        s:
            StockLine
    ):
        void
    {
        s.give =
            0;
    }


    //===========================================================
    // The shelf : what the "from" holder has (quantity only, at
    // most what it has ; owner 2026-12-18 : cart style)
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
        priceWord:'Quantity',
        itemWord:'tool',
        itemsWord:'tools',
        icon:'fa-screwdriver-wrench',
        docWord:'allocation',
        qtyOnly:true,
        roomWord:'what the holder has'
    };

    get shelfSubtitle():
        string
    {
        return `${this.holderName(this.fromId)} → ${this.toId ? this.holderName(this.toId) : 'choose who gets them'}`;
    }

    openShelf():
        void
    {
        if (this.locked)
        {
            return;
        }

        if (!this.fromId)
        {
            this.toast.info('Add Tools', 'Choose the service centre and where the tools are now.');

            return;
        }

        if (this.stock.length === 0)
        {
            this.toast.info('Add Tools', `${this.holderName(this.fromId)} has no tool to give.`);

            return;
        }

        const categories =
            [...new Set(this.stock.map(s => s.Category || 'Tools'))];

        this.shelfProducts =
            this.stock.map
            (
                s =>
                ({
                    code:s.ToolNo,
                    name:s.Name,
                    unit:'Pcs',
                    categoryId:categories.indexOf(s.Category || 'Tools') + 1,
                    categoryName:s.Category || 'Tools',
                    subCategoryId:null,
                    subCategoryName:'',
                    imageUrl:'',
                    lastText:'',
                    boughtBefore:false,
                    mrpText:'',
                    stockText:
                        [`${s.ToolNo} · has ${s.Quantity}`, s.SerialNo ? 'Serial ' + s.SerialNo : '', s.StoragePlace ? 'At ' + s.StoragePlace : '']
                            .filter(x => !!x)
                            .join(' · '),
                    stockTone:'',
                    room:Number(s.Quantity) || 0,
                    inOrderQty:s.give,
                    start:{ qty:s.give, free:0, mrp:0, margin:null, dp:0 }
                })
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

    onShelfAdd
    (
        picks:
            ShelfPick[]
    ):
        void
    {
        for (const pick of picks)
        {
            const s =
                this.stock.find(x => x.ToolNo === pick.code);

            if (!s)
            {
                continue;
            }

            const qty =
                Math.floor(Number(pick.figures.qty) || 0);

            s.give =
                s.TrackMode === 'COUNT'
                    ? Math.max(0, Math.min(Number(s.Quantity) || 0, qty))
                    : (qty > 0 ? 1 : 0);
        }

        this.closeShelf();

        this.cdr.detectChanges();
    }

    // all of everything / nothing
    giveAll
    (
        all:
            boolean
    ):
        void
    {
        for (const s of this.stock)
        {
            s.give =
                all ? Number(s.Quantity) || 0 : 0;
        }
    }

    onClear():
        void
    {
        if (this.locked)
        {
            return;
        }

        this.givenBy = '';
        this.receivedBy = '';
        this.remarks = '';

        if (this.mode === 'add')
        {
            this.allocationDate = new Date();
        }

        this.giveAll(false);

        this.refreshNo();
    }

    onBackToList():
        void
    {
        void this.router.navigateByUrl('/service-operations/service-tools/tool-register/list?tab=allocations');
    }


    //===========================================================
    // Save
    //===========================================================

    private problem():
        string
    {
        if (!this.branchId)
        {
            return 'Choose the service centre.';
        }

        if (!this.fromId)
        {
            return 'Choose where the tools are now.';
        }

        if (!this.toId)
        {
            return 'Choose who gets the tools.';
        }

        if (this.chosen.length === 0)
        {
            return 'Choose the tools to give : tick them, or give a quantity.';
        }

        return '';
    }

    onSave():
        void
    {
        if (this.locked)
        {
            return;
        }

        const problem =
            this.problem();

        if (problem)
        {
            this.toast.warning('Not Ready', problem);

            return;
        }

        const from =
            this.holderName(this.fromId);

        const to =
            this.holderName(this.toId);

        const editing =
            this.mode === 'edit';

        this.confirmDialog.open
        (
            editing ? 'Update Allocation' : 'Allocate Tools',
            editing
                ? `Update ${this.allocation?.AllocationNo ?? 'the allocation'} : ${to} keeps ${this.chosenTotal} tool(s) from ${from} ? Tools taken out go back to ${from}.`
                : `Allocate ${this.chosenTotal} tool(s) from ${from} to ${to} ? The register changes at once.`,
            ():
                void =>
                this.save(from, to),
            editing ? 'Update' : 'Allocate',
            'Cancel',
            'primary'
        );
    }

    private save
    (
        from:
            string,
        to:
            string
    ):
        void
    {
        this.saving =
            true;

        const editing =
            this.mode === 'edit';

        this.startProgress(editing ? 'Updating Allocation' : 'Allocating Tools', `Please wait while ${this.chosenTotal} tool(s) move from ${from} to ${to}...`);

        const input =
            ({
                AllocationDate:isoDate(this.allocationDate),
                BranchId:Number(this.branchId),
                FromHolderId:Number(this.fromId),
                ToHolderId:Number(this.toId),
                GivenBy:this.givenBy.trim(),
                ReceivedBy:this.receivedBy.trim(),
                Remarks:this.remarks.trim(),
                Lines:this.chosen.map(s => ({ ServiceToolId:Number(s.ServiceToolId), Quantity:s.give }))
            });

        this.withMinimumDuration
        (
            editing
                ? this.service.updateAllocation(this.publicId, input)
                : this.service.saveAllocation(input)
        )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.completeProgress
                        (
                            editing ? 'Allocation updated.' : 'Tools allocated.',
                            () =>
                            {
                                this.toast.success(editing ? 'Update Successful' : 'Save Successful', `${saved?.AllocationNo ?? 'The allocation'} : ${this.chosenTotal} tool(s) now with ${to}.`);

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
                                this.toast.error(editing ? 'Update Failed' : 'Save Failed', messageOf(error, 'The tools could not be allocated.'))
                        );
                    }
            });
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
}
