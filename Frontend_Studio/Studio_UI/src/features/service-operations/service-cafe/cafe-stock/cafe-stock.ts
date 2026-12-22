//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { FormModalComponent } from '../../../../shared/components/utilities/form-modal/form-modal';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';

import
{
    wsMoney
}
from '../../shared/ws.models';

import
{
    CafeService,
    CafeStockBatch,
    CafeStockRow
}
from '../cafe.service';


//===============================================================
// Cafe Stock (Service Operations > Service Cafe; owner 2026-12-20)
//
// Read only : what the service center the user works in holds of
// every stock item of the cafe. A posted Purchase - Cafe lands
// here; the Cafe Sale and the day end disposal take from here,
// oldest batch first.
//
// The look of Inventory Status > Spare Parts & Lubricants Stock,
// only what the cafe needs : the summary strip (a cell filters the
// table), the two line item cell, In / Out / On Hand, the status,
// Page Total and Grand Total. The view icon shows the batches.
//===============================================================

interface StripCell
{
    id: 'all' | 'in' | 'out';
    label: string;
    tone: string;
    value: string;
    note: string;
    share: number;
}

@Component(
{
    selector:'cafe-stock',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        PageCanvasComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        OrbitLoaderComponent,
        FormModalComponent,
        ToastComponent
    ],
    templateUrl:'./cafe-stock.html',
    styleUrl:'./cafe-stock.css'
})
export class CafeStockPage
implements OnInit
{
    private readonly cafe = inject(CafeService);

    private readonly toast = inject(ToastService);

    private readonly cdr = inject(ChangeDetectorRef);

    loading =
        false;

    loadFailed =
        false;

    // why the page cannot be used on this branch
    block =
        '';

    branchName =
        '';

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

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Item', field:'Name', width:'260px', align:'left', subField:'Code' },
        { header:'Category', field:'CategoryName', width:'220px', align:'left', subField:'SubCategoryName' },
        { header:'Unit', field:'UnitName', width:'70px', align:'center' },
        { header:'In', field:'InText', width:'80px', align:'right' },
        { header:'Out', field:'OutText', width:'80px', align:'right' },
        { header:'On Hand', field:'OnHandText', width:'90px', align:'right' },
        { header:'Avg. Cost', field:'CostText', width:'100px', align:'right' },
        { header:'Stock Value', field:'ValueText', width:'120px', align:'right' },
        { header:'Sale Price', field:'PriceText', width:'100px', align:'right' },
        { header:'Status', field:'StockStatus', type:'status', width:'135px', align:'center' },
        { header:'Batches', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All Items' },
        { id:'day', label:'One Day Validity' }
    ];

    selectedTab =
        'all';

    readonly rowActions:
        ListTableActions = { view:true, edit:false, delete:false };

    private items:
        CafeStockRow[] = [];

    rows:
        any[] = [];

    // Page Total / Grand Total, pinned under the table
    footerRows:
        any[] = [];

    // the summary strip; a cell filters the table
    cells:
        StripCell[] = [];

    filter:
        'all' | 'in' | 'out' = 'all';

    categoryItems:
        { label: string; value: string }[] = [];

    selectedCategory =
        '';

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    //===========================================================
    // The batches of one item (pop-up)
    //===========================================================

    batchOpened =
        false;

    batchLoading =
        false;

    batchItem:
        CafeStockRow | null = null;

    batches:
        CafeStockBatch[] = [];

    ngOnInit():
        void
    {
        this.load();
    }

    load():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.cafe
            .getStock()
            .subscribe(
            {
                next:data =>
                {
                    this.items = data.Items ?? [];
                    this.block = data.Block ?? '';
                    this.branchName = data.BranchName ?? '';

                    this.categoryItems =
                        [...new Set(this.items.map(x => x.CategoryName).filter(x => !!x))]
                            .sort()
                            .map(x => ({ label:x, value:x }));

                    this.loading = false;
                    this.apply();
                },
                error:() =>
                {
                    this.items = [];
                    this.loading = false;
                    this.loadFailed = true;
                    this.apply();
                }
            });
    }

    private apply():
        void
    {
        const find = this.searchText.trim().toLowerCase();

        const num = (value: any) => Number(value) || 0;

        const sum = (rows: CafeStockRow[], pick: (x: CafeStockRow) => number) =>
            rows.reduce((a, x) => a + num(pick(x)), 0);

        // the tab, the category and the search : what the strip counts
        const scope =
            this.items.filter(x =>
                (this.selectedTab !== 'day' || x.IsOneDayValidity)
                && (!this.selectedCategory || x.CategoryName === this.selectedCategory)
                && (!find || `${x.Code} ${x.Name} ${x.CategoryName} ${x.SubCategoryName}`.toLowerCase().includes(find)));

        const inStock = scope.filter(x => num(x.StockQuantity) > 0);

        const out = scope.filter(x => num(x.StockQuantity) <= 0);

        const words = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

        const ratio = (part: number, whole: number) => whole > 0 ? Math.min(1, part / whole) : 0;

        this.cells =
        [
            { id:'all', label:'Stocked', tone:'navy', value:words(inStock.length), note:`Tk ${wsMoney(sum(inStock, x => x.StockValue))}`, share:ratio(inStock.length, scope.length) },
            { id:'in', label:'On Hand', tone:'green', value:this.qty(sum(inStock, x => x.StockQuantity)), note:words(inStock.length), share:ratio(inStock.length, scope.length) },
            { id:'out', label:'Out of Stock', tone:'red', value:String(out.length), note:'stock items', share:ratio(out.length, scope.length) }
        ];

        const matched =
            this.filter === 'in' ? inStock
                : this.filter === 'out' ? out
                : scope;

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        const paged = matched.slice(start, start + this.pageSize);

        const dash = (value: number) => num(value) > 0 ? this.qty(value) : '–';

        this.rows =
            paged.map(x =>
            {
                const onHand = num(x.StockQuantity);

                return {
                    ...x,
                    InText:dash(x.QuantityIn),
                    OutText:dash(x.QuantityOut),
                    OnHandText:this.qty(onHand),
                    CostText:onHand > 0 ? wsMoney(num(x.StockValue) / onHand) : '–',
                    ValueText:onHand > 0 ? wsMoney(x.StockValue) : '–',
                    PriceText:num(x.SalePrice) > 0 ? wsMoney(x.SalePrice) : '–',
                    StockStatus:onHand > 0 ? 'In Stock' : 'Out of Stock'
                };
            });

        const totals =
            (rows: CafeStockRow[], label: string, grand: boolean) => ({
                grand,
                Name:`${label} · ${words(rows.length)}`,
                InText:this.qty(sum(rows, x => x.QuantityIn)),
                OutText:this.qty(sum(rows, x => x.QuantityOut)),
                OnHandText:this.qty(sum(rows, x => x.StockQuantity)),
                ValueText:wsMoney(sum(rows, x => x.StockValue))
            });

        this.footerRows =
            matched.length === 0
                ? []
                : [totals(paged, 'Page Total', false), totals(matched, 'Grand Total', true)];

        this.cdr.detectChanges();
    }

    // 12 / 2.5 : no needless decimals
    qty(value: number): string
    {
        return String(Math.round((Number(value) || 0) * 100) / 100);
    }

    money(value: number): string
    {
        return wsMoney(value);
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

    // a click on the chosen cell clears the filter
    onCell(id: 'all' | 'in' | 'out'):
        void
    {
        this.filter = this.filter === id ? 'all' : id;
        this.currentPage = 1;
        this.apply();
    }

    onCategory(value: any):
        void
    {
        this.selectedCategory = String(value ?? '');
        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.apply();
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

    //===========================================================
    // Batches
    //===========================================================

    openBatches(row: any):
        void
    {
        const item = this.items.find(x => x.CafeItemId === row?.CafeItemId);

        if (!item)
        {
            return;
        }

        this.batchItem = item;
        this.batches = [];
        this.batchLoading = true;
        this.batchOpened = true;
        this.cdr.detectChanges();

        this.cafe
            .getStockBatches(item.CafeItemId)
            .subscribe(
            {
                next:rows =>
                {
                    this.batches = rows ?? [];
                    this.batchLoading = false;
                    this.cdr.detectChanges();
                },
                error:() =>
                {
                    this.batchLoading = false;
                    this.batchOpened = false;
                    this.toast.error('Error', 'The batches could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    closeBatches():
        void
    {
        this.batchOpened = false;
        this.cdr.detectChanges();
    }

    get batchSubtitle(): string
    {
        return this.batchItem
            ? `${this.batchItem.Code} : ${this.batchItem.Name} · stock goes out oldest batch first`
            : '';
    }

    get batchBalance(): number
    {
        return this.batches.reduce((sum, x) => sum + (Number(x.Balance) || 0), 0);
    }

    get batchValue(): number
    {
        return this.batches.reduce((sum, x) => sum + (Number(x.Value) || 0), 0);
    }
}
