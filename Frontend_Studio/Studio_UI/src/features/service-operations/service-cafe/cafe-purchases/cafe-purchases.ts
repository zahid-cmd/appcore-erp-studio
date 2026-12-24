//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    DestroyRef,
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
    forkJoin,
    of
}
from 'rxjs';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { StepTabsComponent, StepTabsStep } from '../../../../shared/components/layout/step-tabs/step-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { SummaryLineComponent, SummaryLineItem } from '../../../../shared/components/layout/summary-line/summary-line';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { ToggleSwitchComponent } from '../../../../shared/components/controls/toggle-switch/toggle-switch';
import { WorkspaceArtComponent } from '../../../../shared/components/layout/workspace-art/workspace-art';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { FormModalComponent } from '../../../../shared/components/utilities/form-modal/form-modal';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { AppProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import
{
    DateRange,
    DateRangeComponent,
    currentMonthRange,
    isoDay,
    rangeForQuery
}
from '../../../../shared/components/controls/date-range/date-range';

import { ProductShelfComponent } from '../../../procurement/shared/product-shelf/product-shelf';

import
{
    ShelfOptions,
    ShelfPick,
    ShelfProduct
}
from '../../../procurement/shared/product-shelf/product-shelf.model';

import { WsService } from '../../shared/ws.service';

import
{
    wsMoney
}
from '../../shared/ws.models';

import
{
    CafePurchase,
    CafePurchaseSetup,
    CafeService
}
from '../cafe.service';

import { openCafePrint } from '../service-cafe.print';


//===============================================================
// Purchase - Cafe (Service Operations > Service Cafe; owner
// 2026-12-20)
//
// The stock items of the cafe bought from a General supplier, for
// the service center the user works in. One component for the list
// and for the add / edit / view form (the mode comes from the
// route).
//
//   Draft  : Save / Update, Delete; Post makes the journal (Dr the
//            Inventory ledger of each item / Cr the supplier) and
//            the stock batches (FIFO)
//   Posted : Cancel, with a reason, while nothing of it went out
//
// Paid later by Payment Voucher, like the other purchases. Cost per
// piece in whole taka. No VAT here.
//===============================================================

interface Line
{
    CafeItemId: number;
    ItemCode: string;
    ItemName: string;
    UnitName: string;
    qty: string;
    cost: string;
}

const BASE =
    '/service-operations/service-cafe/purchase-cafe';

@Component(
{
    selector:'cafe-purchases',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        StepTabsComponent,
        PageCanvasComponent,
        TextboxComponent,
        DatepickerComponent,
        DateRangeComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        SummaryLineComponent,
        HistoryDrawerComponent,
        OrbitLoaderComponent,
        WorkspaceArtComponent,
        ToggleSwitchComponent,
        FormModalComponent,
        ProductShelfComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./cafe-purchases.html',

    styleUrl:'./cafe-purchases.css'
})
export class CafePurchasesPage
implements OnInit
{
    private readonly cafe = inject(CafeService);
    private readonly ws = inject(WsService);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progress = inject(AppProgressService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    mode:
        'list' | 'add' | 'edit' | 'view' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly steps:
        StepTabsStep[] = [{ id:'form', label:'Purchase' }];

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

    readonly listConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:true,
        reserveFooterSpace:true,
        bodyScrollable:true,
        fixedHeight:true,
        visibleRows:10,
        rowHeight:32,
        headerHeight:36,
        footerHeight:56
    };

    //===========================================================
    // List
    //===========================================================

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Purchase No', field:'PurchaseNo', width:'210px', align:'center' },
        { header:'Date', field:'DateText', width:'110px', align:'center' },
        { header:'Supplier', field:'SupplierName', width:'230px', align:'left' },
        { header:'Supplier Invoice', field:'InvoiceText', width:'140px', align:'center' },
        { header:'Items', field:'LineCount', width:'70px', align:'center' },
        { header:'Amount (Tk)', field:'AmountText', width:'120px', align:'right' },
        { header:'Status', field:'Status', type:'status', width:'110px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'110px', align:'center' }
    ];

    // the status tabs of the list (page toolbar)
    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Draft', label:'Draft' },
        { id:'Posted', label:'Posted' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    selectedTab =
        'all';

    // the summary under the list : the purchases of the date range
    summaryItems:
        SummaryLineItem[] = [];

    readonly rowActions:
        ListTableActions = { view:true, edit:true, delete:true };

    private purchases:
        CafePurchase[] = [];

    rows:
        any[] = [];

    searchText =
        '';

    range:
        DateRange = currentMonthRange();

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    historyOpened =
        false;

    historyItems:
        any[] = [];

    //===========================================================
    // Form
    //===========================================================

    // '' : a new one
    editId =
        '';

    setup:
        CafePurchaseSetup | null = null;

    // the saved purchase (edit / view)
    purchase:
        CafePurchase | null = null;

    // the number a new purchase will get
    nextNo =
        '';

    readonly today =
        new Date();

    purchaseDate:
        Date = new Date();

    supplierCode =
        '';

    supplierInvoiceNo =
        '';

    remarks =
        '';

    lines:
        Line[] = [];

    supplierItems:
        { label: string; value: string }[] = [];

    // The product shelf : the stock items of the cafe
    shelfOpen =
        false;

    shelfError =
        '';

    shelfProducts:
        ShelfProduct[] = [];

    readonly shelfOptions:
        ShelfOptions =
    {
        showMrp:false,
        showMargin:false,
        showFree:false,
        mrpRequired:false,
        priceWord:'Unit Cost',
        itemWord:'cafe item',
        itemsWord:'cafe items',
        icon:'fa-mug-saucer',
        docWord:'purchase'
    };

    cancelOpened =
        false;

    cancelReason =
        '';

    ngOnInit():
        void
    {
        this.mode = this.route.snapshot.data['mode'] ?? 'list';
        this.editId = this.mode === 'edit' || this.mode === 'view' ? (this.route.snapshot.paramMap.get('id') ?? '') : '';

        if (this.mode === 'list')
        {
            this.loadList();
        }
        else
        {
            this.loadForm();
        }
    }

    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        const query = rangeForQuery(this.searchText, this.range);

        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.cafe
            .getPurchases(query.from, query.to, this.searchText.trim())
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.purchases = rows ?? [];
                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The cafe purchases could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    private apply():
        void
    {
        const matched =
            this.selectedTab === 'all'
                ? this.purchases
                : this.purchases.filter(x => x.Status === this.selectedTab);

        this.totalRecords = matched.length;

        const of = (status: string) => this.purchases.filter(x => x.Status === status);

        const posted = of('Posted');

        this.summaryItems =
        [
            { label:'Purchases', value:this.purchases.length },
            { label:'Draft', value:of('Draft').length, tone:'warn' },
            { label:'Posted', value:posted.length, tone:'ok' },
            { label:'Cancelled', value:of('Cancelled').length, tone:'bad' },
            { label:'Posted Amount (Tk)', value:wsMoney(posted.reduce((sum, x) => sum + (Number(x.TotalAmount) || 0), 0)), icon:'fas fa-coins', share:false }
        ];

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows =
            matched
                .slice(start, start + this.pageSize)
                .map(x => ({
                    ...x,
                    DateText:this.dayText(x.PurchaseDate),
                    InvoiceText:x.SupplierInvoiceNo || '-',
                    AmountText:wsMoney(x.TotalAmount)
                }));

        this.cdr.detectChanges();
    }

    // 2026-12-20 -> 20-12-2026
    dayText(day: string): string
    {
        const parts = String(day ?? '').slice(0, 10).split('-');

        return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : '';
    }

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'all';
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.loadList();
    }

    onRange(range: DateRange):
        void
    {
        this.range = range;
        this.currentPage = 1;
        this.loadList();
    }

    onPageChange(page: number):
        void
    {
        this.currentPage = page;
        this.apply();
    }

    onPageSizeChange(size: number):
        void
    {
        this.pageSize = size;
        this.currentPage = 1;
        this.apply();
    }

    add():
        void
    {
        void this.router.navigate([BASE, 'add']);
    }

    view(row: any):
        void
    {
        void this.router.navigate([BASE, 'view', row.PublicId]);
    }

    edit(row: any):
        void
    {
        if (row.Status !== 'Draft')
        {
            this.toast.info('Purchase - Cafe', `${row.PurchaseNo} is ${String(row.Status).toLowerCase()} : it can only be viewed.`);
            return;
        }

        void this.router.navigate([BASE, 'edit', row.PublicId]);
    }

    delete(row: any):
        void
    {
        if (row.Status !== 'Draft')
        {
            this.toast.info('Purchase - Cafe', `Only a draft can be deleted. ${row.Status === 'Posted' ? 'Open it and use Cancel.' : ''}`);
            return;
        }

        this.confirmDialog.open(
            'Delete Draft',
            `Delete the draft ${row.PurchaseNo}?`,
            () =>
                this.cafe.deletePurchase(row.PublicId).subscribe(
                {
                    next:() =>
                    {
                        this.toast.success('Deleted', `${row.PurchaseNo} was deleted.`);
                        this.loadList();
                    },
                    error:error =>
                        this.toast.error('Error', error?.error?.message ?? 'The draft could not be deleted.')
                }),
            'Delete',
            'Keep',
            'danger');
    }

    //===========================================================
    // Form : load
    //===========================================================

    loadForm():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        forkJoin(
        {
            setup:this.cafe.getPurchaseSetup(),
            purchase:this.editId ? this.cafe.getPurchase(this.editId) : of(null)
        })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:result =>
                {
                    this.setup = result.setup;
                    this.purchase = result.purchase;
                    this.loading = false;

                    // only a draft is changed
                    if (this.mode === 'edit' && this.purchase && this.purchase.Status !== 'Draft')
                    {
                        this.mode = 'view';
                    }

                    this.fill();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The cafe purchase could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    // The form as it was : empty for a new purchase, the saved
    // values otherwise
    fill():
        void
    {
        const saved = this.purchase;

        this.purchaseDate = saved ? this.toDate(saved.PurchaseDate) : new Date();
        this.supplierCode = saved?.SupplierCode ?? '';
        this.supplierInvoiceNo = saved?.SupplierInvoiceNo ?? '';
        this.remarks = saved?.Remarks ?? '';
        this.isVatBill = !!saved?.IsVatBill;

        this.lines =
            (saved?.Lines ?? []).map(x => ({
                CafeItemId:x.CafeItemId,
                ItemCode:x.ItemCode,
                ItemName:x.ItemName,
                UnitName:x.UnitName,
                qty:String(Number(x.Quantity) || ''),
                cost:String(Number(x.UnitCost) || '')
            }));

        const suppliers = (this.setup?.Suppliers ?? []).map(x => ({ label:`${x.Code}  ${x.Name}`, value:x.Code }));

        // the supplier of an old purchase stays in the list
        if (saved && saved.SupplierCode && !suppliers.some(x => x.value === saved.SupplierCode))
        {
            suppliers.push({ label:`${saved.SupplierCode}  ${saved.SupplierName}`, value:saved.SupplierCode });
        }

        this.supplierItems = suppliers;

        if (this.mode === 'add')
        {
            this.peekNo();
        }

        this.cdr.detectChanges();
    }

    private toDate(day: string): Date
    {
        const parts = String(day ?? '').slice(0, 10).split('-').map(Number);

        return parts.length === 3 && parts.every(x => !Number.isNaN(x))
            ? new Date(parts[0], parts[1] - 1, parts[2])
            : new Date();
    }

    private peekNo():
        void
    {
        if (this.block)
        {
            this.nextNo = '';
            return;
        }

        this.cafe
            .getPurchaseNextNo(isoDay(this.purchaseDate))
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:no =>
                {
                    this.nextNo = no;
                    this.cdr.detectChanges();
                },
                error:() =>
                {
                    this.nextNo = '';
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Form : state
    //===========================================================

    get status(): string
    {
        return this.purchase?.Status ?? 'Draft';
    }

    // the boxes are closed
    get locked(): boolean
    {
        return this.mode === 'view' || this.isSaving;
    }

    // why the page cannot be used on this branch
    get block(): string
    {
        return this.mode === 'add' ? (this.setup?.Block ?? '') : '';
    }

    get purchaseNoText(): string
    {
        return this.purchase?.PurchaseNo ?? this.nextNo;
    }

    get pageTitle(): string
    {
        return this.mode === 'add' ? 'Add Purchase - Cafe' : this.mode === 'edit' ? 'Update Purchase - Cafe' : 'View Purchase - Cafe';
    }

    get centerName(): string
    {
        return this.purchase?.BranchName || this.setup?.BranchName || '';
    }

    get supplierName(): string
    {
        const found = (this.setup?.Suppliers ?? []).find(x => x.Code === this.supplierCode);

        return found?.Name ?? (this.purchase?.SupplierCode === this.supplierCode ? (this.purchase?.SupplierName ?? '') : '');
    }

    // a saved draft, shown as it is : it can be posted
    get canPost(): boolean
    {
        return this.mode === 'view' && this.status === 'Draft';
    }

    get canCancel(): boolean
    {
        return this.mode === 'view' && this.status === 'Posted';
    }

    // The paper of a posted (or cancelled) purchase; a draft is not printed
    get canPrint(): boolean
    {
        return this.mode === 'view' && !!this.purchase && this.status !== 'Draft';
    }

    get command1Text(): string
    {
        return this.mode === 'view' ? 'Edit' : this.mode === 'edit' ? 'Update' : 'Save';
    }

    // View of a posted or cancelled purchase : no first button
    get command1Visible(): boolean
    {
        return this.mode !== 'view' || this.status === 'Draft';
    }

    //===========================================================
    // Form : boxes
    //===========================================================

    onDate(value: Date):
        void
    {
        this.purchaseDate = value;

        if (this.mode === 'add')
        {
            this.peekNo();
        }
    }

    onSupplier(value: any):
        void
    {
        this.supplierCode = String(value ?? '');
        this.cdr.detectChanges();
    }

    onText(field: 'supplierInvoiceNo' | 'remarks' | 'cancelReason', value: any):
        void
    {
        this[field] = String(value ?? '');
    }

    get shelfSubtitle(): string
    {
        return this.supplierName ? `${this.supplierName} · the stock items of the cafe` : 'The stock items of the cafe';
    }

    openShelf():
        void
    {
        if (this.locked)
        {
            return;
        }

        // paisa in the cost box only when the switch allows it
        this.shelfOptions.pricePaisa = this.costFraction;

        this.shelfProducts =
            (this.setup?.Items ?? []).map(x =>
            {
                const line = this.lines.find(l => l.CafeItemId === x.CafeItemId);
                const stock = Number(x.StockQuantity) || 0;

                return {
                    code:x.Code,
                    name:x.Name,
                    unit:x.UnitName || 'Pcs',
                    categoryId:Number(x.CafeCategoryId) || null,
                    categoryName:x.CategoryName ?? '',
                    subCategoryId:Number(x.CafeSubCategoryId) || null,
                    subCategoryName:x.SubCategoryName ?? '',
                    imageUrl:'',
                    lastText:'',
                    boughtBefore:false,
                    mrpText:'',
                    stockText:`Stock ${stock} ${x.UnitName}`,
                    stockQty:stock,
                    stockTone:stock > 0 ? 'green' : 'red',
                    room:null,
                    inOrderQty:line ? this.amount(line.qty) || 0 : 0,
                    start:
                    {
                        qty:line ? this.amount(line.qty) || 0 : 0,
                        free:0,
                        mrp:0,
                        margin:null,
                        dp:line ? this.amount(line.cost) || 0 : 0
                    }
                } as ShelfProduct;
            });

        this.shelfError = '';
        this.shelfOpen = true;
        this.cdr.detectChanges();
    }

    closeShelf():
        void
    {
        this.shelfOpen = false;
        this.shelfError = '';
        this.cdr.detectChanges();
    }

    // A pick of an item already on the purchase updates its line;
    // the others come in as new lines
    onShelfAdd(picks: ShelfPick[]):
        void
    {
        if (this.locked || picks.length === 0)
        {
            return;
        }

        const lines = [...this.lines];

        for (const pick of picks)
        {
            const item = (this.setup?.Items ?? []).find(x => x.Code === pick.code);

            if (!item)
            {
                this.shelfError = `${pick.code} is no longer a stock item of the cafe.`;
                return;
            }

            const qty = Math.max(1, Math.round((Number(pick.figures.qty) || 0) * 100) / 100);

            // whole taka per piece, paisa when the switch allows
            const cost = this.costFraction ? Math.round((Number(pick.figures.dp) || 0) * 100) / 100 : Math.round(Number(pick.figures.dp) || 0);

            const line = lines.find(l => l.CafeItemId === item.CafeItemId);

            if (line)
            {
                line.qty = String(qty);
                line.cost = cost > 0 ? String(cost) : line.cost;
                continue;
            }

            lines.push(
            {
                CafeItemId:item.CafeItemId,
                ItemCode:item.Code,
                ItemName:item.Name,
                UnitName:item.UnitName,
                qty:String(qty),
                cost:cost > 0 ? String(cost) : ''
            });
        }

        this.lines = lines;
        this.closeShelf();
    }

    // the quantity of all the lines (the foot of the table)
    get totalQty(): string
    {
        return String(Math.round(this.lines.reduce((sum, l) => sum + (this.amount(l.qty) || 0), 0) * 100) / 100);
    }

    removeLine(index: number):
        void
    {
        this.lines = this.lines.filter((_, i) => i !== index);
        this.cdr.detectChanges();
    }

    onLine(line: Line, field: 'qty' | 'cost', event: Event):
        void
    {
        line[field] = (event.target as HTMLInputElement).value;
        this.cdr.detectChanges();
    }

    // '' : 0; not a number : NaN
    private amount(text: string): number
    {
        return text.trim() === '' ? 0 : Number(text.trim());
    }

    stockOf(line: Line): string
    {
        const item = (this.setup?.Items ?? []).find(x => x.CafeItemId === line.CafeItemId);

        return item ? String(Number(item.StockQuantity) || 0) : '-';
    }

    amountOf(line: Line): number
    {
        const value = this.amount(line.qty) * this.amount(line.cost);

        return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
    }

    get total(): number
    {
        return this.lines.reduce((sum, x) => sum + this.amountOf(x), 0);
    }

    // Workshop Configuration : Cafe Purchase Cost In Fraction
    get costFraction(): boolean
    {
        return !!this.setup?.AllowCostFraction;
    }

    // VAT Bill : the supplier's bill holds VAT, inside the unit costs
    isVatBill = false;

    // Purchase VAT : Service Cafe (a saved purchase keeps its own)
    get vatRate(): number
    {
        const saved = this.purchase;

        return Number(saved && saved.Status !== 'Draft' ? saved.VatRate : this.setup?.VatRate) || 0;
    }

    // the VAT inside one line (0 : no VAT Bill)
    vatOf(line: Line): number
    {
        const rate = this.isVatBill ? this.vatRate : 0;

        if (rate <= 0)
        {
            return 0;
        }

        const value = Math.round(this.amount(line.qty) * (Math.round(this.amount(line.cost) * rate / (100 + rate) * 100) / 100) * 100) / 100;

        return Number.isFinite(value) ? value : 0;
    }

    // the VAT inside the total, as the server works it out
    get vat(): number
    {
        const saved = this.purchase;

        if (saved && saved.Status !== 'Draft')
        {
            return Number(saved.VatAmount) || 0;
        }

        if (!this.isVatBill || this.vatRate <= 0)
        {
            return 0;
        }

        const rate = this.vatRate;

        return this.lines.reduce(
            (sum, x) => sum + Math.round(this.amount(x.qty) * (Math.round(this.amount(x.cost) * rate / (100 + rate) * 100) / 100) * 100) / 100,
            0);
    }

    onVatBill(on: boolean):
        void
    {
        if (on && this.vatRate <= 0)
        {
            this.toast.warning('VAT Bill', 'Add the Service Cafe rate on VAT Management > Purchase VAT first.');

            return;
        }

        this.isVatBill = !!on;
    }

    money(value: number): string
    {
        return wsMoney(value);
    }

    //===========================================================
    // Form : commands
    //===========================================================

    back():
        void
    {
        void this.router.navigate([BASE, 'list']);
    }

    onCommand1():
        void
    {
        if (this.mode === 'view')
        {
            void this.router.navigate([BASE, 'edit', this.editId]);
            return;
        }

        this.onSave();
    }

    onSave():
        void
    {
        if (this.isSaving || this.mode === 'view')
        {
            return;
        }

        if (this.block)
        {
            this.toast.error('Purchase - Cafe', this.block);
            return;
        }

        if (!this.supplierCode)
        {
            this.toast.error('Validation', 'Choose the supplier.');
            return;
        }

        if (this.lines.length === 0)
        {
            this.toast.error('Validation', 'Add at least one item.');
            return;
        }

        for (const line of this.lines)
        {
            const qty = this.amount(line.qty);
            const cost = this.amount(line.cost);

            if (!(qty > 0) || Math.round(qty * 100) !== qty * 100)
            {
                this.toast.error('Validation', `${line.ItemName} : give a quantity above zero, with up to 2 decimals.`);
                return;
            }

            if (!(cost > 0) || (this.costFraction ? Math.round(cost * 100) !== Math.round(cost * 100000) / 1000 : !Number.isInteger(cost)))
            {
                this.toast.error('Validation', this.costFraction ? `${line.ItemName} : give the cost per ${line.UnitName}, with up to 2 decimals.` : `${line.ItemName} : give the cost per ${line.UnitName} in whole taka.`);
                return;
            }
        }

        const wasEdit = !!this.editId;

        const body =
        {
            PurchaseDate:isoDay(this.purchaseDate),
            SupplierCode:this.supplierCode,
            SupplierInvoiceNo:this.supplierInvoiceNo.trim(),
            Remarks:this.remarks.trim(),
            IsVatBill:this.isVatBill,
            Lines:this.lines.map(x => ({ CafeItemId:x.CafeItemId, Quantity:this.amount(x.qty), UnitCost:this.amount(x.cost) }))
        };

        this.isSaving = true;
        this.progress.show(wasEdit ? 'Updating' : 'Saving', 'Saving the draft...');

        this.cafe
            .savePurchase(this.editId, body)
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Success', `Draft ${saved.PurchaseNo} was ${wasEdit ? 'updated' : 'saved'}. Open it and Post to take the stock in.`);

                        // back to the list, like the other pages; Post is on View
                        void this.router.navigate([BASE, 'list']);
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The draft could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    onPost():
        void
    {
        const purchase = this.purchase;

        if (!purchase || !this.canPost || this.isSaving)
        {
            return;
        }

        this.confirmDialog.open(
            'Post Purchase',
            `Post ${purchase.PurchaseNo}? The stock comes in and Tk ${wsMoney(purchase.TotalAmount)} becomes payable to ${purchase.SupplierName}. A posted purchase cannot be changed.`,
            () =>
            {
                this.isSaving = true;
                this.progress.show('Posting', 'Posting the purchase...');

                this.cafe.postPurchase(purchase.PublicId).subscribe(
                {
                    next:() =>
                        this.progress.finish(() =>
                        {
                            this.isSaving = false;
                            this.toast.success('Posted', `${purchase.PurchaseNo} was posted.`);

                            // back to the list, like Save (owner 2026-12-23)
                            void this.router.navigate([BASE, 'list']);
                        }),
                    error:error =>
                    {
                        this.progress.fail();
                        this.isSaving = false;
                        this.toast.error('Error', error?.error?.message ?? 'The purchase could not be posted.');
                        this.cdr.detectChanges();
                    }
                });
            },
            'Post',
            'Not yet',
            'primary');
    }

    //===========================================================
    // Print (the A4 paper, in the Print Engine viewer)
    //===========================================================

    print():
        void
    {
        const id = this.purchase?.PublicId ?? '';

        if (!id)
        {
            return;
        }

        const problem = openCafePrint(this.router, 'cafe-purchase', id);

        if (problem)
        {
            this.toast.warning('Purchase - Cafe', problem);
        }
    }

    openCancel():
        void
    {
        if (!this.canCancel)
        {
            return;
        }

        this.cancelReason = '';
        this.cancelOpened = true;
        this.cdr.detectChanges();
    }

    closeCancel():
        void
    {
        this.cancelOpened = false;
        this.cdr.detectChanges();
    }

    confirmCancel():
        void
    {
        const purchase = this.purchase;

        if (!purchase || this.isSaving)
        {
            return;
        }

        if (!this.cancelReason.trim())
        {
            this.toast.error('Validation', 'Give the reason.');
            return;
        }

        this.isSaving = true;

        this.cafe.cancelPurchase(purchase.PublicId, this.cancelReason.trim()).subscribe(
        {
            next:() =>
            {
                this.isSaving = false;
                this.cancelOpened = false;
                this.toast.success('Cancelled', `${purchase.PurchaseNo} was cancelled.`);

                // back to the list (owner 2026-12-23)
                void this.router.navigate([BASE, 'list']);
            },
            error:error =>
            {
                this.isSaving = false;
                this.toast.error(error?.status === 400 || error?.status === 409 ? 'Validation' : 'Error', error?.error?.message ?? 'The purchase could not be cancelled.');
                this.cdr.detectChanges();
            }
        });
    }

    //===========================================================
    // History
    //===========================================================

    openHistory():
        void
    {
        this.ws
            .getHistory('service-cafe/purchases')
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems = items;
                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }
}
