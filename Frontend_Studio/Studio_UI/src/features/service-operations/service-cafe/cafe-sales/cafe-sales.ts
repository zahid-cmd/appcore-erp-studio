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
import { DropdownComponent } from '../../../../shared/components/controls/dropdown/dropdown';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { SummaryLineComponent, SummaryLineItem } from '../../../../shared/components/layout/summary-line/summary-line';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { WorkspaceArtComponent } from '../../../../shared/components/layout/workspace-art/workspace-art';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { FormModalComponent } from '../../../../shared/components/utilities/form-modal/form-modal';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { AppProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import
{
    DateRange,
    DateRangeComponent,
    currentMonthRange,
    rangeForQuery
}
from '../../../../shared/components/controls/date-range/date-range';

import { PaymentDeskComponent } from '../../../../shared/components/accounting/payment-desk/payment-desk';
import { AccountingLookupService } from '../../../../shared/components/accounting/accounting-lookup.service';

import
{
    VoucherLedger,
    VoucherDebitLine,
    PaymentMode,
    emptyDebitLine,
    needsDetails,
    isDebitRowReady,
    debitDetailIssue,
    roundMoney,
    formatMoney,
    parseMoney
}
from '../../../../shared/components/accounting/accounting.models';

import
{
    VoucherSwitchesService,
    VOUCHER_SWITCH,
    switchOn
}
from '../../../../shared/components/accounting/voucher-switches';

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
    CafeSale,
    CafeSaleCustomer,
    CafeSaleSetup,
    CafeService
}
from '../cafe.service';

import { printCafeSlip } from './cafe-sale-slip';


//===============================================================
// Cafe Sale (Service Operations > Service Cafe; owner 2026-12-22)
//
// The counter sale of the cafe, for the service center the user
// works in. One component for the list and for the add / view form
// (the mode comes from the route).
//
//   New    : pick the items on the Shelf (Price Setup price), the
//            customer (a Customer Profile, as on the SP / AC sales;
//            a new person is added as a walk-in customer by name +
//            phone). Not a walk-in : a discount, as % or as amount. Checkout opens
//            the payment pop-up; its Save posts the sale at once.
//   Posted : Print Slip (80 mm), Cancel Sale with a reason.
//
// Paid in full : Cash / Bank / Check / MFS / POS, through a Receipt
// Voucher. Stock goes out oldest batch first. No VAT here.
//===============================================================

interface Line
{
    CafeItemId: number;
    ItemCode: string;
    ItemName: string;
    UnitName: string;
    IsStockItem: boolean;
    price: number;
    qty: string;
}

// Mode -> the type of its money account (as the Receipt Voucher)
const MODE_LEDGER_TYPES: Record<string, string> =
{
    Cash:'Cash',
    Bank:'Bank',
    Check:'Bank',
    MFS:'MFS',
    POS:'POS'
};

const SALE_MODES: PaymentMode[] =
    ['Cash', 'Bank', 'Check', 'MFS', 'POS'];

const BASE =
    '/service-operations/service-cafe/cafe-sale';

@Component(
{
    selector:'cafe-sales',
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
        DropdownComponent,
        DateRangeComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        SummaryLineComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        OrbitLoaderComponent,
        WorkspaceArtComponent,
        FormModalComponent,
        ProductShelfComponent,
        PaymentDeskComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./cafe-sales.html',
    styleUrl:'./cafe-sales.css'
})
export class CafeSalesPage
implements OnInit
{
    private readonly cafe = inject(CafeService);

    private readonly ws = inject(WsService);

    private readonly toast = inject(ToastService);

    private readonly progress = inject(AppProgressService);

    private readonly lookup = inject(AccountingLookupService);

    private readonly voucherSwitches = inject(VoucherSwitchesService);

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    mode:
        'list' | 'add' | 'view' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly steps:
        StepTabsStep[] = [{ id:'form', label:'Sale' }];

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
        { header:'Sale No', field:'SaleNo', width:'210px', align:'center' },
        { header:'Date', field:'DateText', width:'110px', align:'center' },
        { header:'Customer', field:'CustomerName', width:'220px', align:'left', subField:'CustomerPhone' },
        { header:'Items', field:'LineCount', width:'70px', align:'center' },
        { header:'Amount', field:'GrossText', width:'110px', align:'right' },
        { header:'Discount', field:'DiscountText', width:'100px', align:'right' },
        { header:'Paid', field:'NetText', width:'110px', align:'right' },
        { header:'Payment', field:'PaymentText', width:'180px', align:'left' },
        { header:'Status', field:'Status', type:'status', width:'110px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Posted', label:'Posted' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    selectedTab =
        'all';

    summaryItems:
        SummaryLineItem[] = [];

    readonly rowActions:
        ListTableActions = { view:true, edit:false, delete:false };

    private sales:
        CafeSale[] = [];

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

    setup:
        CafeSaleSetup | null = null;

    // the saved sale (view)
    sale:
        CafeSale | null = null;

    // the number a new sale will get
    nextNo =
        '';

    customerId:
        number | null = null;

    discountPercent =
        '';

    discountAmount =
        '';

    remarks =
        '';

    lines:
        Line[] = [];

    customerItems:
        { label: string; value: number }[] = [];

    // The product shelf : what the cafe sells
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
        priceWord:'Price',
        itemWord:'cafe item',
        itemsWord:'cafe items',
        icon:'fa-mug-saucer',
        docWord:'sale',
        salesMode:true,
        roomWord:'stock'
    };

    //===========================================================
    // Payment (pop-up; the Payment Desk as on a Receipt Voucher)
    //===========================================================

    payOpen =
        false;

    deskRows:
        VoucherDebitLine[] = [];

    // rows handed to app-payment-desk (a new copy on add / remove)
    deskInput:
        VoucherDebitLine[] = [];

    deskError =
        '';

    deskMode =
        '';

    deskLedgerCode =
        '';

    deskAmountText =
        '';

    deskModeItems:
        { label: string; value: string }[] = [];

    deskLedgerItems:
        { label: string; value: string }[] = [];

    private ledgers:
        VoucherLedger[] = [];

    ledgersLoaded =
        false;

    // Receipt Voucher : Multi Mode (missing = one mode)
    private multiMode =
        false;

    //===========================================================
    // New walk-in customer (pop-up)
    //===========================================================

    walkInOpen =
        false;

    walkInName =
        '';

    walkInPhone =
        '';

    //===========================================================
    // Cancel (pop-up)
    //===========================================================

    cancelOpened =
        false;

    cancelReason =
        '';

    ngOnInit():
        void
    {
        this.route.data
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(data =>
            {
                this.mode = data['mode'] ?? 'list';
                this.start();
            });

        this.route.paramMap
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.start());
    }

    private startKey =
        '';

    private start():
        void
    {
        const id = this.route.snapshot.paramMap.get('id') ?? '';

        const key = `${this.mode}|${id}`;

        if (key === this.startKey)
        {
            return;
        }

        this.startKey = key;

        if (this.mode === 'list')
        {
            this.loadList();
        }
        else
        {
            this.loadForm(id);
        }
    }

    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        const search = this.searchText.trim();

        const query = rangeForQuery(search, this.range);

        this.cafe
            .getSales(query.from, query.to, search)
            .subscribe(
            {
                next:rows =>
                {
                    this.sales = rows ?? [];
                    this.loading = false;
                    this.apply();
                },
                error:() =>
                {
                    this.sales = [];
                    this.loading = false;
                    this.loadFailed = true;
                    this.apply();
                }
            });
    }

    private apply():
        void
    {
        const matched =
            this.selectedTab === 'all'
                ? this.sales
                : this.sales.filter(x => x.Status === this.selectedTab);

        this.totalRecords = matched.length;

        const posted = this.sales.filter(x => x.Status === 'Posted');

        const sum = (pick: (x: CafeSale) => number) => posted.reduce((a, x) => a + (Number(pick(x)) || 0), 0);

        this.summaryItems =
        [
            { label:'Slips', value:this.sales.length },
            { label:'Posted', value:posted.length, tone:'ok' },
            { label:'Cancelled', value:this.sales.length - posted.length, tone:'bad' },
            { label:'Discount (Tk)', value:wsMoney(sum(x => x.DiscountAmount)), icon:'fas fa-tag', tone:'warn', share:false },
            { label:'Collected (Tk)', value:wsMoney(sum(x => x.NetAmount)), icon:'fas fa-coins', share:false }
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
                    DateText:this.dayText(x.SaleDate),
                    GrossText:wsMoney(x.GrossAmount),
                    DiscountText:Number(x.DiscountAmount) > 0 ? wsMoney(x.DiscountAmount) : '–',
                    NetText:wsMoney(x.NetAmount)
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
        this.router.navigate([`${BASE}/add`]);
    }

    view(row: any):
        void
    {
        this.router.navigate([`${BASE}/view`, row.PublicId]);
    }

    back():
        void
    {
        this.router.navigate([`${BASE}/list`]);
    }

    //===========================================================
    // Form : load
    //===========================================================

    private loadForm(id: string):
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.sale = null;
        this.setup = null;
        this.cdr.detectChanges();

        forkJoin(
        {
            setup:id ? of(null) : this.cafe.getSaleSetup(),
            nextNo:id ? of('') : this.cafe.getSaleNextNo(),
            sale:id ? this.cafe.getSale(id) : of(null)
        })
        .subscribe(
        {
            next:data =>
            {
                this.setup = data.setup;
                this.nextNo = data.nextNo ?? '';
                this.sale = data.sale;

                this.buildCustomerItems();

                this.clear();
                this.loading = false;
                this.cdr.detectChanges();
            },
            error:() =>
            {
                this.loading = false;
                this.loadFailed = true;
                this.cdr.detectChanges();
            }
        });
    }

    private buildCustomerItems():
        void
    {
        this.customerItems =
            (this.setup?.Customers ?? []).map(x => ({
                label:[x.Name, x.Phone, x.IsWalkIn ? 'Walk-in' : x.Code].filter(v => !!v).join(' - '),
                value:x.CustomerId
            }));
    }

    // a new slip : nothing on it
    clear():
        void
    {
        this.customerId = null;
        this.discountPercent = '';
        this.discountAmount = '';
        this.remarks = '';
        this.lines = [];
        this.deskRows = [];
        this.deskInput = [];
        this.cdr.detectChanges();
    }

    //===========================================================
    // Form : state
    //===========================================================

    get locked(): boolean
    {
        return this.mode === 'view';
    }

    get block(): string
    {
        return this.mode === 'add' ? (this.setup?.Block ?? '') : '';
    }

    get pageTitle(): string
    {
        return this.mode === 'add' ? 'New Cafe Sale' : 'View Cafe Sale';
    }

    get saleNoText(): string
    {
        return this.sale?.SaleNo || this.nextNo || 'Given on Save';
    }

    get dateText(): string
    {
        return this.dayText(this.sale?.SaleDate || this.setup?.Today || '');
    }

    get centerName(): string
    {
        return this.sale?.BranchName || this.setup?.BranchName || '';
    }

    get customerName(): string
    {
        if (this.sale)
        {
            return this.sale.CustomerName;
        }

        return this.customer?.Name ?? 'No customer yet';
    }

    private get customer(): CafeSaleCustomer | undefined
    {
        return (this.setup?.Customers ?? []).find(x => x.CustomerId === this.customerId);
    }

    // a discount : only for a customer who is not a walk-in
    get canDiscount(): boolean
    {
        return !!this.customer && !this.customer.IsWalkIn;
    }

    get customerText(): string
    {
        return [this.sale?.CustomerCode, this.sale?.CustomerName, this.sale?.CustomerPhone].filter(x => !!x).join(' - ');
    }

    get maxPercent(): number
    {
        return Number(this.setup?.MaxDiscountPercent) || 0;
    }

    get discountHint(): string
    {
        return this.canDiscount
            ? `Up to ${this.maxPercent}%`
            : this.customer ? 'Not for a walk-in' : 'Pick a customer first';
    }

    get status(): string
    {
        return this.sale?.Status ?? 'New';
    }

    get statusTone(): string
    {
        return this.status === 'Posted' ? 'ok' : this.status === 'Cancelled' ? 'danger' : 'info';
    }

    get canCancel(): boolean
    {
        return this.mode === 'view' && this.sale?.Status === 'Posted';
    }

    amount(text: string): number
    {
        const value = Number(String(text ?? '').trim());

        return Number.isFinite(value) ? value : NaN;
    }

    amountOf(line: Line): number
    {
        return Math.round((this.amount(line.qty) || 0) * line.price * 100) / 100;
    }

    get gross(): number
    {
        return this.sale
            ? Number(this.sale.GrossAmount) || 0
            : this.lines.reduce((sum, line) => sum + this.amountOf(line), 0);
    }

    get discount(): number
    {
        return this.sale
            ? Number(this.sale.DiscountAmount) || 0
            : Math.max(0, this.amount(this.discountAmount) || 0);
    }

    // What the customer pays : the price after the discount, plus
    // the VAT when it is added on top (VAT Included in MRP OFF)
    get net(): number
    {
        if (this.sale)
        {
            return Number(this.sale.NetAmount) || 0;
        }

        return roundMoney(this.gross - this.discount + (this.vatIncluded ? 0 : this.vat));
    }

    get vatRate(): number
    {
        return Number(this.sale ? this.sale.VatRate : this.setup?.VatRate) || 0;
    }

    // true : the VAT is inside the prices; false : on top
    get vatIncluded(): boolean
    {
        return (this.sale ? this.sale.VatIncluded : this.setup?.VatIncluded) !== false;
    }

    // whole taka, as the server works it out; a posted sale shows
    // what was saved
    get vat(): number
    {
        if (this.sale)
        {
            return Number(this.sale.VatAmount) || 0;
        }

        const priced = this.gross - this.discount;

        if (this.vatRate <= 0 || priced <= 0)
        {
            return 0;
        }

        return this.vatIncluded
            ? Math.round(priced * this.vatRate / (100 + this.vatRate))
            : Math.round(priced * this.vatRate / 100);
    }

    get totalQty(): string
    {
        const rows = this.sale ? this.sale.Lines.map(x => Number(x.Quantity) || 0) : this.lines.map(x => this.amount(x.qty) || 0);

        return String(Math.round(rows.reduce((sum, x) => sum + x, 0) * 100) / 100);
    }

    money(value: number): string
    {
        return wsMoney(value);
    }

    stockOf(line: Line): string
    {
        if (!line.IsStockItem)
        {
            return '–';
        }

        const item = (this.setup?.Items ?? []).find(x => x.CafeItemId === line.CafeItemId);

        return item ? String(item.StockQuantity) : '';
    }

    //===========================================================
    // Form : events
    //===========================================================

    onCustomer(value: any):
        void
    {
        this.customerId = Number(value) || null;

        // a walk-in customer gets no discount
        if (!this.canDiscount)
        {
            this.discountPercent = '';
            this.discountAmount = '';
        }

        this.cdr.detectChanges();
    }

    // the two discount boxes : typing one fills the other (whole taka)
    onDiscountPercent(value: any):
        void
    {
        this.discountPercent = String(value ?? '').replace(/[^0-9.]/g, '');

        const percent = this.amount(this.discountPercent) || 0;

        this.discountAmount = percent > 0 && this.gross > 0 ? String(Math.round(this.gross * percent / 100)) : '';
        this.cdr.detectChanges();
    }

    onDiscountAmount(value: any):
        void
    {
        this.discountAmount = String(value ?? '').replace(/[^0-9]/g, '');

        const amount = this.amount(this.discountAmount) || 0;

        this.discountPercent = amount > 0 && this.gross > 0 ? String(Math.round(amount * 10000 / this.gross) / 100) : '';
        this.cdr.detectChanges();
    }

    // the items changed : the amount follows the percent typed
    private refreshDiscount():
        void
    {
        if (this.discountPercent)
        {
            this.onDiscountPercent(this.discountPercent);
        }
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    onQty(line: Line, event: Event):
        void
    {
        line.qty = (event.target as HTMLInputElement).value;
        this.refreshDiscount();
        this.cdr.detectChanges();
    }

    removeLine(index: number):
        void
    {
        this.lines = this.lines.filter((_, i) => i !== index);
        this.refreshDiscount();
        this.cdr.detectChanges();
    }

    //===========================================================
    // The product shelf
    //===========================================================

    openShelf():
        void
    {
        if (this.locked)
        {
            return;
        }

        this.shelfProducts =
            (this.setup?.Items ?? []).map(x =>
            {
                const line = this.lines.find(l => l.CafeItemId === x.CafeItemId);

                const stock = Number(x.StockQuantity) || 0;

                const qty = line ? this.amount(line.qty) || 0 : 0;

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
                    mrpText:`Tk ${wsMoney(x.SalePrice)}`,
                    stockText:x.IsStockItem ? `Stock ${stock} ${x.UnitName}` : 'Made at the counter',
                    stockQty:x.IsStockItem ? stock : null,
                    stockTone:!x.IsStockItem ? '' : stock > 0 ? 'green' : 'red',
                    room:x.IsStockItem ? stock : null,
                    inOrderQty:qty,
                    start:
                    {
                        qty,
                        free:0,
                        mrp:Number(x.SalePrice) || 0,
                        margin:null,
                        dp:Number(x.SalePrice) || 0
                    },
                    blockedText:x.IsStockItem && stock <= 0 ? 'Out of Stock' : undefined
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

    get shelfSubtitle(): string
    {
        return `${this.customerName} · what the cafe sells`;
    }

    // A pick of an item already on the slip updates its line; the
    // others come in as new lines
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
                this.shelfError = `${pick.code} is not sold by the cafe any more.`;
                return;
            }

            const qty = Math.max(1, Math.round((Number(pick.figures.qty) || 0) * 100) / 100);

            const line = lines.find(l => l.CafeItemId === item.CafeItemId);

            if (line)
            {
                line.qty = String(qty);
                continue;
            }

            lines.push(
            {
                CafeItemId:item.CafeItemId,
                ItemCode:item.Code,
                ItemName:item.Name,
                UnitName:item.UnitName,
                IsStockItem:item.IsStockItem,
                price:Number(item.SalePrice) || 0,
                qty:String(qty)
            });
        }

        this.lines = lines;
        this.refreshDiscount();
        this.closeShelf();
    }

    //===========================================================
    // Check before the payment
    //===========================================================

    private problem(): string
    {
        if (this.block)
        {
            return this.block;
        }

        if (!this.customerId)
        {
            return 'Pick the customer, or add a new walk-in customer.';
        }

        if (this.lines.length === 0)
        {
            return 'Open the Shelf and pick the items.';
        }

        for (const line of this.lines)
        {
            const qty = this.amount(line.qty);

            if (!(qty > 0) || Math.round(qty * 100) !== qty * 100)
            {
                return `${line.ItemName} : give a quantity above zero, with up to 2 decimals.`;
            }

            const item = (this.setup?.Items ?? []).find(x => x.CafeItemId === line.CafeItemId);

            if (line.IsStockItem && item && qty > (Number(item.StockQuantity) || 0))
            {
                return `${line.ItemName} : only ${item.StockQuantity} ${line.UnitName} in stock.`;
            }
        }

        if (this.discount > 0)
        {
            if (!this.canDiscount)
            {
                return 'A walk-in customer gets no discount.';
            }

            if (this.discount >= this.gross)
            {
                return 'The discount must be less than the slip total.';
            }

            if (this.discount > Math.ceil(this.gross * this.maxPercent / 100))
            {
                return `The discount is above ${this.maxPercent}% of the slip (Cafe Sale Max Discount %).`;
            }
        }

        return '';
    }

    //===========================================================
    // Payment pop-up
    //===========================================================

    openPay():
        void
    {
        const problem = this.problem();

        if (problem)
        {
            this.toast.warning('Cafe Sale', problem);
            return;
        }

        this.deskRows = [];
        this.deskInput = [];
        this.deskError = '';
        this.deskMode = '';
        this.deskLedgerCode = '';
        this.buildDeskModeItems();
        this.deskAmountText = this.net.toFixed(2);
        this.payOpen = true;
        this.loadPaymentSetup();
        this.cdr.detectChanges();
    }

    closePay():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.payOpen = false;
        this.cdr.detectChanges();
    }

    // Money ledgers + RV multi mode switch (once)
    private loadPaymentSetup():
        void
    {
        if (this.ledgersLoaded)
        {
            return;
        }

        this.lookup
            .getLedgers(true)
            .subscribe(
            {
                next:(ledgers: VoucherLedger[]) =>
                {
                    this.ledgers = ledgers ?? [];
                    this.ledgersLoaded = true;
                    this.buildDeskLedgerItems();
                    this.cdr.detectChanges();
                },
                error:() =>
                {
                    this.ledgers = [];
                    this.ledgersLoaded = true;
                    this.cdr.detectChanges();
                }
            });

        void this.voucherSwitches
            .load()
            .then(switches =>
            {
                this.multiMode = switchOn(switches, VOUCHER_SWITCH.RV_MULTI_MODE, false);
                this.buildDeskModeItems();
                this.cdr.detectChanges();
            });
    }

    get deskTotal(): number
    {
        return roundMoney(this.deskRows.reduce((sum, row) => sum + (Number(row.Amount) || 0), 0));
    }

    get deskRemaining(): number
    {
        return roundMoney(Math.max(0, this.net - this.deskTotal));
    }

    get deskNeedsDetails(): boolean
    {
        return this.deskRows.some(row => needsDetails(row.Mode));
    }

    get deskAllVerified(): boolean
    {
        return this.deskRows.every(row => !needsDetails(row.Mode) || isDebitRowReady(row));
    }

    get deskRowCount(): number
    {
        return this.deskRows.filter(row => needsDetails(row.Mode)).length;
    }

    get deskVerifiedCount(): number
    {
        return this.deskRows.filter(row => needsDetails(row.Mode) && isDebitRowReady(row)).length;
    }

    get deskProgress(): number
    {
        return this.deskRowCount ? Math.round(this.deskVerifiedCount * 100 / this.deskRowCount) : 0;
    }

    get canSave(): boolean
    {
        return this.deskRows.length > 0 && this.deskRemaining === 0 && this.deskAllVerified && !this.isSaving;
    }

    get deskNote(): string
    {
        if (this.deskRows.length === 0)
        {
            return 'Add the payment : mode, account and amount.';
        }

        if (!this.deskAllVerified)
        {
            return 'Fill the details of the row and press Verify Row.';
        }

        return this.deskRemaining > 0
            ? `Tk ${formatMoney(this.deskRemaining)} more to receive (the slip is paid in full).`
            : 'Fully paid. Save posts the sale and its Receipt Voucher.';
    }

    private buildDeskModeItems():
        void
    {
        const locked = !this.multiMode && this.deskRows.length > 0 ? this.deskRows[0].Mode : '';

        this.deskModeItems =
            SALE_MODES
                .filter(mode => !locked || mode === locked)
                .map(mode => ({ label:mode === 'MFS' ? 'MFS (mobile)' : mode === 'POS' ? 'POS (card)' : mode, value:mode }));

        if (!this.deskModeItems.some(item => item.value === this.deskMode))
        {
            this.deskMode = this.deskModeItems[0]?.value ?? '';
        }

        this.buildDeskLedgerItems();
    }

    // Money accounts of the mode : active, collection, branch rule
    // (as the Receipt Voucher)
    private deskCandidates(): VoucherLedger[]
    {
        const type = MODE_LEDGER_TYPES[this.deskMode] ?? '';

        const branch = this.centerName.trim().toUpperCase();

        if (!type)
        {
            return [];
        }

        return this.ledgers.filter(ledger =>
        {
            if (ledger.LedgerType !== type || !ledger.CollectionAccount || !ledger.IsActive)
            {
                return false;
            }

            const ledgerBranch = (ledger.Branch ?? '').trim().toUpperCase();

            return type === 'Cash'
                ? ledgerBranch === branch
                : !ledger.BranchExclusive || ledgerBranch === branch;
        });
    }

    private buildDeskLedgerItems():
        void
    {
        this.deskLedgerItems =
            this.deskCandidates()
                .sort((a, b) => a.LedgerName.localeCompare(b.LedgerName))
                .map(ledger => ({ label:ledger.LedgerName, value:ledger.LedgerCode }));

        if (this.deskLedgerItems.length === 1)
        {
            this.deskLedgerCode = this.deskLedgerItems[0].value;
        }
        else if (!this.deskLedgerItems.some(item => item.value === this.deskLedgerCode))
        {
            this.deskLedgerCode = '';
        }
    }

    get deskLedgerPlaceholder(): string
    {
        if (!this.ledgersLoaded)
        {
            return 'Loading accounts...';
        }

        return this.deskLedgerItems.length
            ? 'Select account'
            : `No ${this.deskMode} collection account for ${this.centerName || 'this branch'}`;
    }

    onDeskMode(value: any):
        void
    {
        this.deskMode = String(value ?? '');
        this.deskLedgerCode = '';
        this.deskError = '';
        this.buildDeskLedgerItems();
        this.cdr.detectChanges();
    }

    onDeskLedger(value: any):
        void
    {
        this.deskLedgerCode = String(value ?? '');
        this.deskError = '';
    }

    onDeskAmount(value: any):
        void
    {
        this.deskAmountText = String(value ?? '');
        this.deskError = '';
    }

    addDeskRow():
        void
    {
        const mode = this.deskMode as PaymentMode;

        if (!mode)
        {
            this.deskError = 'Select the payment mode.';
            return;
        }

        const ledger = this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if (!ledger)
        {
            this.deskError = 'Select the account the money goes to.';
            return;
        }

        const amount = roundMoney(parseMoney(this.deskAmountText));

        if (!(amount > 0))
        {
            this.deskError = 'Amount must be more than 0.';
            return;
        }

        if (amount > this.deskRemaining)
        {
            this.deskError = `At most Tk ${formatMoney(this.deskRemaining)} is left to receive.`;
            return;
        }

        const row: VoucherDebitLine =
        {
            ...emptyDebitLine(mode),
            LedgerType:ledger.LedgerType,
            SubGroupCode:ledger.SubGroupCode,
            SubGroupName:ledger.SubGroupName,
            LedgerCode:ledger.LedgerCode,
            LedgerName:ledger.LedgerName,
            AccountId:ledger.AccountId,
            Amount:amount,

            // MFS : the account's charge % (amount on the desk)
            ChargePercent:mode === 'MFS' ? roundMoney(ledger.ChargePercent) : 0,
            ChargeAmount:mode === 'MFS' ? roundMoney(amount * (ledger.ChargePercent || 0) / 100) : 0,

            // the cafe bears the MFS / card charge : the slip price
            // is what the customer pays
            ChargeBorneBy:mode === 'MFS' || mode === 'POS' ? 'Company' : ''
        };

        this.deskRows = [...this.deskRows, row];
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskError = '';
        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';
        this.buildDeskModeItems();
        this.cdr.detectChanges();
    }

    removeDeskRow(index: number):
        void
    {
        this.deskRows = this.deskRows.filter((_, i) => i !== index);
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';
        this.buildDeskModeItems();
        this.cdr.detectChanges();
    }

    // Details from the Payment Desk (mode / ledger / amount stay)
    onDeskChange(lines: VoucherDebitLine[]):
        void
    {
        this.deskRows = (lines ?? []).map(row => ({ ...row }));
        this.deskError = '';
        this.cdr.detectChanges();
    }

    deskRowState(row: VoucherDebitLine): string
    {
        if (!needsDetails(row.Mode))
        {
            return 'Ready';
        }

        if (isDebitRowReady(row))
        {
            return 'Verified';
        }

        return debitDetailIssue(row) ? 'Details needed' : 'Ready to verify';
    }

    deskRowReady(row: VoucherDebitLine): boolean
    {
        return isDebitRowReady(row);
    }

    //===========================================================
    // Save : posts at once
    //===========================================================

    save():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        if (!this.canSave)
        {
            this.deskError = this.deskNote;
            this.cdr.detectChanges();
            return;
        }

        // the screen-only flag never goes to the server
        const debits =
            this.deskRows.map(line =>
            {
                const copy: any = { ...line };

                delete copy.Verified;

                return copy;
            });

        const body: any =
        {
            CustomerId:this.customerId,
            DiscountAmount:this.discount,
            Remarks:this.remarks.trim(),
            Lines:this.lines.map(line => ({ CafeItemId:line.CafeItemId, Quantity:this.amount(line.qty) })),
            Debits:debits
        };

        this.isSaving = true;

        this.progress.show('Saving', `Posting the sale of Tk ${wsMoney(this.net)}...`);

        this.cafe
            .saveSale(body)
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.payOpen = false;
                        this.toast.success('Cafe Sale', `${saved.SaleNo} posted : Tk ${wsMoney(saved.NetAmount)} received by ${saved.ReceiptVoucherNo}.`);
                        // back to the list (owner 2026-12-22); the slip is printed from the row's view
                        void this.router.navigate([`${BASE}/list`]);
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.deskError = error?.error?.message ?? error?.error?.Message ?? 'The cafe sale could not be saved.';
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // New walk-in customer
    //===========================================================

    openWalkIn():
        void
    {
        this.walkInName = '';
        this.walkInPhone = '';
        this.walkInOpen = true;
        this.cdr.detectChanges();
    }

    closeWalkIn():
        void
    {
        this.walkInOpen = false;
        this.cdr.detectChanges();
    }

    onWalkInName(value: any):
        void
    {
        this.walkInName = String(value ?? '');
    }

    onWalkInPhone(value: any):
        void
    {
        this.walkInPhone = String(value ?? '').replace(/[^0-9]/g, '');
    }

    saveWalkIn():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        if (!/^01[0-9]{9}$/.test(this.walkInPhone))
        {
            this.toast.warning('New Customer', 'Phone must be 11 digits starting with 01.');
            return;
        }

        if (!this.walkInName.trim())
        {
            this.toast.warning('New Customer', 'Name is required.');
            return;
        }

        this.isSaving = true;

        this.cafe
            .addSaleWalkIn(this.walkInName.trim(), this.walkInPhone)
            .subscribe(
            {
                next:customer =>
                {
                    this.isSaving = false;

                    if (this.setup)
                    {
                        this.setup.Customers = [...this.setup.Customers, customer];
                    }

                    this.buildCustomerItems();
                    this.walkInOpen = false;
                    this.onCustomer(customer.CustomerId);
                },
                error:error =>
                {
                    this.isSaving = false;
                    this.toast.error('New Customer', error?.error?.message ?? error?.error?.Message ?? 'The walk-in customer could not be added.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Posted : slip, cancel
    //===========================================================

    printSlip():
        void
    {
        if (this.sale && !printCafeSlip(this.sale))
        {
            this.toast.warning('Print Slip', 'The browser blocked the print window. Allow pop-ups for this site.');
        }
    }

    openCancel():
        void
    {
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

    onCancelReason(value: any):
        void
    {
        this.cancelReason = String(value ?? '');
    }

    confirmCancel():
        void
    {
        const sale = this.sale;

        if (!sale || this.isSaving)
        {
            return;
        }

        if (!this.cancelReason.trim())
        {
            this.toast.warning('Cancel Sale', 'Give the reason.');
            return;
        }

        this.isSaving = true;

        this.progress.show('Cancelling', `Cancelling ${sale.SaleNo}...`);

        this.cafe
            .cancelSale(sale.PublicId, this.cancelReason.trim())
            .subscribe(
            {
                next:() =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.cancelOpened = false;
                        this.toast.success('Cafe Sale', `${sale.SaleNo} cancelled : the receipt is cancelled, the stock is back.`);

                        // back to the list (owner 2026-12-23)
                        void this.router.navigate([`${BASE}/list`]);
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error(error?.status === 400 || error?.status === 409 ? 'Validation' : 'Error', error?.error?.message ?? error?.error?.Message ?? 'The cafe sale could not be cancelled.');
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
            .getHistory('service-cafe/sales')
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
