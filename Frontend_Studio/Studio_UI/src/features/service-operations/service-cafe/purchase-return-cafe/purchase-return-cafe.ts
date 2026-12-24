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
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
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

import { WsService } from '../../shared/ws.service';

import
{
    wsMoney
}
from '../../shared/ws.models';

import
{
    CafePurchaseReturn,
    CafePurchaseReturnSetup,
    CafePurchaseReturnSource,
    CafeService
}
from '../cafe.service';

import { openCafePrint } from '../service-cafe.print';


//===============================================================
// Purchase Return - Cafe (Service Operations > Service Cafe; owner
// 2026-12-22 : "we need here purchase return also")
//
// Stock of ONE posted Purchase - Cafe goes back to its supplier at
// the purchase cost : pick the supplier, pick the purchase, type
// the quantities. Only what is still in stock from that purchase
// can go back. Post Return posts at once; a wrong one is cancelled
// with a reason.
//
// One component for the list and for the add / view form (the mode
// comes from the route).
//===============================================================

interface Line
{
    CafeItemId: number;
    Code: string;
    Name: string;
    UnitName: string;
    purchased: number;
    returned: number;
    stock: number;
    cost: number;
    qty: string;
}

const BASE =
    '/service-operations/service-cafe/purchase-return-cafe';

@Component(
{
    selector:'purchase-return-cafe',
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
        SearchDropdownComponent,
        DateRangeComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        SummaryLineComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        OrbitLoaderComponent,
        WorkspaceArtComponent,
        FormModalComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./purchase-return-cafe.html',
    styleUrl:'./purchase-return-cafe.css'
})
export class PurchaseReturnCafePage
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
        'list' | 'add' | 'view' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly steps:
        StepTabsStep[] = [{ id:'form', label:'Purchase Return' }];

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
        { header:'Return No', field:'ReturnNo', width:'220px', align:'center' },
        { header:'Date', field:'DateText', width:'110px', align:'center' },
        { header:'Supplier', field:'SupplierName', width:'220px', align:'left' },
        { header:'Purchase No', field:'PurchaseNo', width:'220px', align:'center' },
        { header:'Items', field:'LineCount', width:'70px', align:'center' },
        { header:'Amount', field:'AmountText', width:'120px', align:'right' },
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

    private returns:
        CafePurchaseReturn[] = [];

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
        CafePurchaseReturnSetup | null = null;

    // the posted return (view)
    doc:
        CafePurchaseReturn | null = null;

    nextNo =
        '';

    remarks =
        '';

    supplierCode =
        '';

    purchaseId:
        number | null = null;

    supplierItems:
        { value: string; label: string }[] = [];

    purchaseItems:
        { value: number; label: string }[] = [];

    lines:
        Line[] = [];

    // Cancel (pop-up)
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
            .getPurchaseReturns(query.from, query.to, search)
            .subscribe(
            {
                next:rows =>
                {
                    this.returns = rows ?? [];
                    this.loading = false;
                    this.apply();
                },
                error:() =>
                {
                    this.returns = [];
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
                ? this.returns
                : this.returns.filter(x => x.Status === this.selectedTab);

        this.totalRecords = matched.length;

        const posted = this.returns.filter(x => x.Status === 'Posted');

        this.summaryItems =
        [
            { label:'Returns', value:this.returns.length },
            { label:'Posted', value:posted.length, tone:'ok' },
            { label:'Cancelled', value:this.returns.length - posted.length, tone:'bad' },
            { label:'Returned (Tk)', value:wsMoney(posted.reduce((a, x) => a + (Number(x.TotalAmount) || 0), 0)), icon:'fas fa-truck-ramp-box', share:false }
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
                    DateText:this.dayText(x.ReturnDate),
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

    money(value: number): string
    {
        return wsMoney(Number(value) || 0);
    }

    num(value: number): string
    {
        return String(Math.round((Number(value) || 0) * 100) / 100);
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
        this.doc = null;
        this.setup = null;
        this.cdr.detectChanges();

        forkJoin(
        {
            setup:id ? of(null) : this.cafe.getPurchaseReturnSetup(),
            nextNo:id ? of('') : this.cafe.getPurchaseReturnNextNo(),
            doc:id ? this.cafe.getPurchaseReturn(id) : of(null)
        })
        .subscribe(
        {
            next:data =>
            {
                this.setup = data.setup;
                this.nextNo = data.nextNo ?? '';
                this.doc = data.doc;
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

    clear():
        void
    {
        this.remarks = '';
        this.supplierCode = '';
        this.purchaseId = null;
        this.lines = [];

        const seen = new Set<string>();

        this.supplierItems = [];

        for (const purchase of this.setup?.Purchases ?? [])
        {
            if (!seen.has(purchase.SupplierCode))
            {
                seen.add(purchase.SupplierCode);
                this.supplierItems.push({ value:purchase.SupplierCode, label:`${purchase.SupplierName} (${purchase.SupplierCode})` });
            }
        }

        // one supplier only : chosen already
        if (this.supplierItems.length === 1)
        {
            this.supplierCode = this.supplierItems[0].value;
        }

        this.fillPurchases();
        this.cdr.detectChanges();
    }

    private fillPurchases():
        void
    {
        this.purchaseItems =
            (this.setup?.Purchases ?? [])
                .filter(x => x.SupplierCode === this.supplierCode)
                .map(x => ({
                    value:x.CafePurchaseId,
                    label:`${x.PurchaseNo} · ${this.dayText(x.PurchaseDate)}${x.SupplierInvoiceNo ? ' · Inv ' + x.SupplierInvoiceNo : ''}`
                }));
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
        return this.mode === 'add' ? 'New Purchase Return' : 'View Purchase Return';
    }

    get noText(): string
    {
        return this.doc?.ReturnNo || this.nextNo || 'Given on Post';
    }

    get dateText(): string
    {
        return this.dayText(this.doc?.ReturnDate || this.setup?.Today || '');
    }

    get status(): string
    {
        return this.doc?.Status ?? 'New';
    }

    get statusTone(): string
    {
        return this.status === 'Posted' ? 'ok' : this.status === 'Cancelled' ? 'danger' : 'info';
    }

    get canCancel(): boolean
    {
        return this.mode === 'view' && this.doc?.Status === 'Posted';
    }

    get purchase(): CafePurchaseReturnSource | null
    {
        return (this.setup?.Purchases ?? []).find(x => x.CafePurchaseId === this.purchaseId) ?? null;
    }

    get supplierText(): string
    {
        return this.doc ? `${this.doc.SupplierName} (${this.doc.SupplierCode})` : '';
    }

    get emptyText(): string
    {
        if ((this.setup?.Purchases ?? []).length === 0)
        {
            return 'No posted Purchase - Cafe holds stock : nothing can go back.';
        }

        return this.supplierCode ? 'Pick the purchase the stock came from.' : 'Pick the supplier, then the purchase.';
    }

    amount(text: string): number
    {
        const value = Number(String(text ?? '').trim() || 0);

        return Number.isFinite(value) ? value : NaN;
    }

    lineAmount(line: Line): string
    {
        const value = (this.amount(line.qty) || 0) * line.cost;

        return value > 0 ? wsMoney(value) : '–';
    }

    over(line: Line): boolean
    {
        return (this.amount(line.qty) || 0) > line.stock;
    }

    get totalQty(): string
    {
        const total =
            this.doc
                ? this.doc.Lines.reduce((sum, x) => sum + (Number(x.Quantity) || 0), 0)
                : this.lines.reduce((sum, x) => sum + (this.amount(x.qty) || 0), 0);

        return this.num(total);
    }

    get totalAmount(): number
    {
        return this.doc
            ? Number(this.doc.TotalAmount) || 0
            : this.lines.reduce((sum, x) => sum + (this.amount(x.qty) || 0) * x.cost, 0);
    }

    get touched(): number
    {
        return this.lines.filter(x => (this.amount(x.qty) || 0) > 0).length;
    }

    //===========================================================
    // Form : events
    //===========================================================

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    onSupplier(value: any):
        void
    {
        this.supplierCode = String(value ?? '');
        this.purchaseId = null;
        this.lines = [];
        this.fillPurchases();
        this.cdr.detectChanges();
    }

    onPurchase(value: any):
        void
    {
        this.purchaseId = Number(value) || null;

        this.lines =
            (this.purchase?.Items ?? []).map(x => ({
                CafeItemId:x.CafeItemId,
                Code:x.Code,
                Name:x.Name,
                UnitName:x.UnitName,
                purchased:Number(x.PurchasedQuantity) || 0,
                returned:Number(x.ReturnedQuantity) || 0,
                stock:Number(x.StockQuantity) || 0,
                cost:Number(x.UnitCost) || 0,
                qty:''
            }));

        this.cdr.detectChanges();
    }

    onQty(line: Line, event: Event):
        void
    {
        line.qty = (event.target as HTMLInputElement).value.replace(/[^0-9.]/g, '');
        this.cdr.detectChanges();
    }

    //===========================================================
    // Post
    //===========================================================

    private problem(): string
    {
        if (this.block)
        {
            return this.block;
        }

        if (!this.purchase)
        {
            return 'Pick the supplier and the purchase.';
        }

        for (const line of this.lines)
        {
            const qty = this.amount(line.qty);

            if (Number.isNaN(qty) || Math.round(qty * 100) !== qty * 100)
            {
                return `${line.Name} : give a quantity with up to 2 decimals.`;
            }

            if (qty > line.stock)
            {
                return `${line.Name} : only ${line.stock} ${line.UnitName} of this purchase is still in stock.`;
            }
        }

        if (this.touched === 0)
        {
            return 'Give a return quantity on at least one item.';
        }

        return '';
    }

    post():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        const problem = this.problem();

        if (problem)
        {
            this.toast.warning('Purchase Return - Cafe', problem);
            return;
        }

        this.confirmDialog.open(
            'Post Return',
            `Return ${this.totalQty} piece(s) of ${this.touched} item(s), Tk ${wsMoney(this.totalAmount)}, to ${this.purchase?.SupplierName}? The stock goes out and the journal is posted at once.`,
            () => this.save(),
            'Post Return',
            'Back',
            'primary');
    }

    private save():
        void
    {
        const body: any =
        {
            CafePurchaseId:this.purchaseId,
            Remarks:this.remarks.trim(),
            Lines:
                this.lines
                    .filter(x => (this.amount(x.qty) || 0) > 0)
                    .map(x => ({ CafeItemId:x.CafeItemId, Quantity:this.amount(x.qty) || 0 }))
        };

        this.isSaving = true;
        this.progress.show('Posting', 'Posting the purchase return...');

        this.cafe
            .savePurchaseReturn(body)
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Purchase Return - Cafe', `${saved.ReturnNo} posted : Tk ${wsMoney(saved.TotalAmount)} back to ${saved.SupplierName}.`);
                        void this.router.navigate([`${BASE}/list`]);
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error('Purchase Return - Cafe', error?.error?.message ?? error?.error?.Message ?? 'The purchase return could not be posted.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Print (the A4 paper, in the Print Engine viewer)
    //===========================================================

    print():
        void
    {
        const id = this.doc?.PublicId ?? '';

        if (!id)
        {
            return;
        }

        const problem = openCafePrint(this.router, 'cafe-purchase-return', id);

        if (problem)
        {
            this.toast.warning('Purchase Return - Cafe', problem);
        }
    }

    //===========================================================
    // Cancel
    //===========================================================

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
        const doc = this.doc;

        if (!doc || this.isSaving)
        {
            return;
        }

        if (!this.cancelReason.trim())
        {
            this.toast.warning('Cancel Return', 'Give the reason.');
            return;
        }

        this.isSaving = true;
        this.progress.show('Cancelling', `Cancelling ${doc.ReturnNo}...`);

        this.cafe
            .cancelPurchaseReturn(doc.PublicId, this.cancelReason.trim())
            .subscribe(
            {
                next:() =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.cancelOpened = false;
                        this.toast.success('Purchase Return - Cafe', `${doc.ReturnNo} cancelled : the stock is back.`);

                        // back to the list (owner 2026-12-23)
                        void this.router.navigate([`${BASE}/list`]);
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error(error?.status === 400 || error?.status === 409 ? 'Validation' : 'Error', error?.error?.message ?? error?.error?.Message ?? 'The purchase return could not be cancelled.');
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
            .getHistory('service-cafe/purchase-returns')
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
