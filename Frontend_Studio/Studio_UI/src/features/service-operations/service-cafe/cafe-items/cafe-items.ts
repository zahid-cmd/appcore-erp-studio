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
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { OrbitLoaderComponent } from '../../../../shared/components/utilities/orbit-loader/orbit-loader';
import { WorkspaceArtComponent } from '../../../../shared/components/layout/workspace-art/workspace-art';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { AppProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import { WsService } from '../../shared/ws.service';

import
{
    wsMoney
}
from '../../shared/ws.models';

import
{
    CafeCategory,
    CafeItem,
    CafeKind,
    CafeService,
    CAFE_UNITS,
    CafeSubCategory
}
from '../cafe.service';


//===============================================================
// Cafe Items (Service Operations > Service Cafe; owner 2026-12-19)
//
// One page, four tabs in the page toolbar : Cafe Items, Item Sub
// Category, Item Category, Price Setup (the sale prices of all
// items in one list). VAT is not on the item (owner 2026-12-19 :
// declared elsewhere). One component for the list and for
// the add / edit / view form of each of the three (the mode and
// the kind come from the route). Save goes back to the list, on
// the tab of the record.
//
// A category makes its Account Groups, a sub category its Account
// Sub Groups and an item its General Ledgers (Inventory, COGS,
// Sales) : the API does it, the form shows the codes.
//===============================================================

type TextField =
    'name' | 'remarks';

type TickField =
    'isStockItem' | 'isWelcomeDrink' | 'isOneDayValidity' | 'isActive';

interface Option
{
    label: string;
    value: number;
}

const BASE =
    '/service-operations/service-cafe/cafe-items';

const TAB_OF: Record<CafeKind, string> =
{
    'item':'items',
    'category':'categories',
    'sub-category':'sub-categories'
};

const NOUN: Record<CafeKind, string> =
{
    'item':'Cafe Item',
    'category':'Item Category',
    'sub-category':'Item Sub Category'
};

@Component(
{
    selector:'cafe-items',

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
        SearchDropdownComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        OrbitLoaderComponent,
        WorkspaceArtComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./cafe-items.html',

    styleUrl:'./cafe-items.css'
})
export class CafeItemsPage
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

    // what the form holds; on the list : the tab
    kind:
        CafeKind = 'item';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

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
    // Tabs (page toolbar)
    //===========================================================

    readonly tabs:
        ControlTab[] =
    [
        { id:'items', label:'Cafe Items' },
        { id:'sub-categories', label:'Item Sub Category' },
        { id:'categories', label:'Item Category' },
        { id:'prices', label:'Price Setup' }
    ];

    // the Price Setup tab : the items with their sale price box
    priceTab =
        false;

    // typed prices not saved yet, by item
    priceEdits:
        Record<string, string> = {};

    // the rows whose price box was opened with the pencil
    priceOpen:
        Record<string, boolean> = {};

    get tab(): string
    {
        return this.priceTab ? 'prices' : TAB_OF[this.kind];
    }

    get noun(): string
    {
        return NOUN[this.kind];
    }

    get steps(): StepTabsStep[]
    {
        return [{ id:'form', label:this.noun }];
    }

    //===========================================================
    // Lists
    //===========================================================

    private readonly columnSets:
        Record<CafeKind, ListTableColumn[]> =
    {
        'item':
        [
            { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
            { header:'Code', field:'Code', width:'150px', align:'center' },
            { header:'Item', field:'Name', width:'200px', align:'left' },
            { header:'Category', field:'CategoryName', width:'130px', align:'left' },
            { header:'Sub Category', field:'SubCategoryName', width:'130px', align:'left' },
            { header:'Unit', field:'UnitName', width:'70px', align:'center' },
            { header:'Sale Price', field:'SalePriceText', width:'95px', align:'right' },
            { header:'Stock', field:'StockText', width:'65px', align:'center' },
            { header:'Welcome Drink', field:'WelcomeText', width:'110px', align:'center' },
            { header:'One Day', field:'OneDayText', width:'75px', align:'center' },
            { header:'Status', field:'StatusText', width:'80px', align:'center' },
            { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
        ],
        'category':
        [
            { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
            { header:'Code', field:'Code', width:'100px', align:'center' },
            { header:'Item Category', field:'Name', width:'220px', align:'left' },
            { header:'Inventory Group', field:'InventoryGroupCode', width:'140px', align:'center' },
            { header:'COGS Group', field:'CogsGroupCode', width:'140px', align:'center' },
            { header:'Sales Group', field:'SalesGroupCode', width:'140px', align:'center' },
            { header:'Sub Categories', field:'SubCategoryCount', width:'115px', align:'center' },
            { header:'Status', field:'StatusText', width:'80px', align:'center' },
            { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
        ],
        'sub-category':
        [
            { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
            { header:'Code', field:'Code', width:'120px', align:'center' },
            { header:'Item Sub Category', field:'Name', width:'200px', align:'left' },
            { header:'Item Category', field:'CategoryName', width:'170px', align:'left' },
            { header:'Inventory Sub Group', field:'InventorySubGroupCode', width:'160px', align:'center' },
            { header:'COGS Sub Group', field:'CogsSubGroupCode', width:'160px', align:'center' },
            { header:'Sales Sub Group', field:'SalesSubGroupCode', width:'160px', align:'center' },
            { header:'Items', field:'ItemCount', width:'70px', align:'center' },
            { header:'Status', field:'StatusText', width:'80px', align:'center' },
            { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
        ]
    };

    private readonly priceColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Code', field:'Code', width:'150px', align:'center' },
        { header:'Item', field:'Name', width:'240px', align:'left' },
        { header:'Category', field:'CategoryName', width:'150px', align:'left' },
        { header:'Sub Category', field:'SubCategoryName', width:'150px', align:'left' },
        { header:'Unit', field:'UnitName', width:'80px', align:'center' },
        { header:'Sale Price', field:'price', type:'template', width:'140px', align:'right' },
        { header:'Status', field:'StatusText', width:'80px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    get columns(): ListTableColumn[]
    {
        return this.priceTab ? this.priceColumns : this.columnSets[this.kind];
    }

    private readonly allActions:
        ListTableActions = { view:true, edit:true, delete:true };

    // Price Setup : the pencil only (it opens the price box)
    private readonly priceActions:
        ListTableActions = { view:false, edit:true, delete:false };

    get rowActions(): ListTableActions
    {
        return this.priceTab ? this.priceActions : this.allActions;
    }

    private items:
        CafeItem[] = [];

    private categories:
        CafeCategory[] = [];

    private subCategories:
        CafeSubCategory[] = [];

    rows:
        any[] = [];

    searchText =
        '';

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
    // The form of one record
    //===========================================================

    // '' : a new one
    editId =
        '';

    code =
        '';

    // the code a new record will get
    nextCode =
        '';

    categoryId =
        0;

    subCategoryId =
        0;

    // the category and the sub category cannot change (saved once)
    placeLocked =
        false;

    name =
        '';

    unit =
        '';

    // the saved sale price (set on the Price Setup tab)
    savedPrice =
        0;

    remarks =
        '';

    isStockItem =
        true;

    isWelcomeDrink =
        false;

    isOneDayValidity =
        false;

    isActive =
        true;

    // the account codes of the record, as saved ('' : not made yet)
    accounts:
        { label: string; code: string }[] = [];

    // the fixed units, as on the Spare Parts and Accessories pages
    unitItems:
        { label: string; value: string }[] = CAFE_UNITS.map(x => ({ label:x, value:x }));

    categoryItems:
        Option[] = [];

    subCategoryItems:
        Option[] = [];

    ngOnInit():
        void
    {
        const data = this.route.snapshot.data;

        this.mode = data['mode'] ?? 'list';
        this.kind = data['kind'] ?? 'item';

        if (this.mode === 'list')
        {
            const tab = this.route.snapshot.queryParamMap.get('tab');

            this.kind =
                tab === 'categories' ? 'category'
                : tab === 'sub-categories' ? 'sub-category'
                : 'item';

            this.priceTab = tab === 'prices';
        }

        this.editId = this.mode === 'edit' || this.mode === 'view' ? (this.route.snapshot.paramMap.get('id') ?? '') : '';
        this.load();
    }

    load():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.cafe
            .getItemsSetup()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:setup =>
                {
                    this.items = setup?.Items ?? [];
                    this.categories = setup?.Categories ?? [];
                    this.subCategories = setup?.SubCategories ?? [];
                    this.loading = false;
                    this.priceEdits = {};
                    this.priceOpen = {};

                    if (this.mode === 'list')
                    {
                        this.apply();
                        return;
                    }

                    if (this.mode !== 'add' && !this.record)
                    {
                        this.loadFailed = true;
                        this.toast.error('Error', `The ${this.noun.toLowerCase()} was not found.`);
                    }

                    this.fill();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The cafe items could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    // The saved record of the form (edit / view)
    private get record(): any
    {
        const list: any[] =
            this.kind === 'category' ? this.categories
            : this.kind === 'sub-category' ? this.subCategories
            : this.items;

        return list.find(x => x.PublicId === this.editId) ?? null;
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const all: any[] =
            this.kind === 'category' ? this.categories
            : this.kind === 'sub-category' ? this.subCategories
            : this.items;

        const matched =
            all.filter(x =>
                !find
                || [x.Code, x.Name, x.UnitName, x.CategoryName, x.SubCategoryName, x.Remarks]
                    .some(v => String(v ?? '').toLowerCase().includes(find)));

        this.totalRecords = matched.length;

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
                    CategoryName:x.CategoryName || '-',
                    SubCategoryName:x.SubCategoryName || '-',
                    SalePriceText:wsMoney(x.SalePrice),
                    StockText:x.IsStockItem ? 'Yes' : 'No',
                    WelcomeText:x.IsWelcomeDrink ? 'Yes' : '-',
                    OneDayText:x.IsOneDayValidity ? 'Yes' : '-',
                    StatusText:x.IsActive ? 'Active' : 'Inactive'
                }));

        this.cdr.detectChanges();
    }

    onTab(value: string):
        void
    {
        this.kind =
            value === 'categories' ? 'category'
            : value === 'sub-categories' ? 'sub-category'
            : 'item';

        this.priceTab = value === 'prices';
        this.searchText = '';
        this.currentPage = 1;

        // the address keeps the tab : Back and Refresh return to it
        void this.router.navigate([], { relativeTo:this.route, queryParams:{ tab:this.tab }, replaceUrl:true });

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
    // Price Setup tab
    //===========================================================

    priceOf(row: any): string
    {
        return this.priceEdits[row.PublicId] ?? (Number(row.SalePrice) > 0 ? String(Number(row.SalePrice)) : '');
    }

    onPrice(row: any, event: Event):
        void
    {
        this.priceEdits[row.PublicId] = (event.target as HTMLInputElement).value;
    }

    isPriceChanged(row: any): boolean
    {
        const typed = this.priceEdits[row.PublicId];

        return typed !== undefined && this.amount(typed) !== Number(row.SalePrice);
    }

    savePrices():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        const changed =
            this.items
                .filter(x => this.isPriceChanged(x))
                .map(x => ({ item:x, price:this.amount(this.priceEdits[x.PublicId]) }));

        if (changed.length === 0)
        {
            this.toast.info('Price Setup', 'No price was changed.');
            return;
        }

        const wrong = changed.find(x => !(x.price > 0));

        if (wrong)
        {
            this.toast.error('Validation', `${wrong.item.Code} ${wrong.item.Name} : give a sale price above zero.`);
            return;
        }

        this.isSaving = true;
        this.progress.show('Saving', 'Saving the prices...');

        this.cafe
            .savePrices(changed.map(x => ({ PublicId:x.item.PublicId, SalePrice:x.price })))
            .subscribe(
            {
                next:() =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Success', `${changed.length} price${changed.length === 1 ? ' was' : 's were'} saved.`);
                        this.load();
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The prices could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Form
    //===========================================================

    onText(field: TextField, value: any):
        void
    {
        this[field] = String(value ?? '');
    }

    onTick(field: TickField, event: Event):
        void
    {
        this[field] = (event.target as HTMLInputElement).checked;

        // nothing is left at the day end of an item without stock
        if (!this.isStockItem)
        {
            this.isOneDayValidity = false;
        }

        this.cdr.detectChanges();
    }

    // The active categories (and the one of the record)
    private categoryOptions(): Option[]
    {
        return this.categories
            .filter(x => x.IsActive || x.CafeCategoryId === this.categoryId)
            .map(x => ({ label:`${x.Code}  ${x.Name}`, value:x.CafeCategoryId }));
    }

    private subCategoryOptions(): Option[]
    {
        return this.subCategories
            .filter(x => x.CafeCategoryId === this.categoryId && (x.IsActive || x.CafeSubCategoryId === this.subCategoryId))
            .map(x => ({ label:`${x.Code}  ${x.Name}`, value:x.CafeSubCategoryId }));
    }

    onUnit(value: any):
        void
    {
        this.unit = String(value ?? '');
        this.cdr.detectChanges();
    }

    onCategory(value: any):
        void
    {
        this.categoryId = Number(value) || 0;
        this.subCategoryId = 0;
        this.subCategoryItems = this.subCategoryOptions();
        this.previewCode();
        this.cdr.detectChanges();
    }

    onSubCategory(value: any):
        void
    {
        this.subCategoryId = Number(value) || 0;
        this.previewCode();
        this.cdr.detectChanges();
    }

    // The code the record will get, asked from the API (a record
    // that has its place keeps its code)
    private previewCode():
        void
    {
        if (this.placeLocked || this.mode === 'view')
        {
            return;
        }

        const parent =
            this.kind === 'sub-category' ? (this.categories.find(x => x.CafeCategoryId === this.categoryId)?.PublicId ?? '')
            : this.kind === 'item' ? (this.subCategories.find(x => x.CafeSubCategoryId === this.subCategoryId)?.PublicId ?? '')
            : '';

        if (this.kind !== 'category' && !parent)
        {
            this.nextCode = '';
            return;
        }

        this.cafe
            .getNextCode(this.kind, parent)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:code =>
                {
                    this.nextCode = code;
                    this.cdr.detectChanges();
                },
                error:() =>
                {
                    this.nextCode = '';
                    this.cdr.detectChanges();
                }
            });
    }

    // The form as it was : empty for a new record, the saved values
    // otherwise
    fill():
        void
    {
        const row = this.record;

        this.code = row?.Code ?? '';
        this.name = row?.Name ?? '';
        this.remarks = row?.Remarks ?? '';
        this.isActive = row ? !!row.IsActive : true;
        this.nextCode = '';

        if (this.kind === 'category')
        {
            this.placeLocked = !!row;
            this.accounts =
            [
                { label:'Inventory Group', code:row?.InventoryGroupCode ?? '' },
                { label:'COGS Group', code:row?.CogsGroupCode ?? '' },
                { label:'Sales Group', code:row?.SalesGroupCode ?? '' }
            ];
        }
        else if (this.kind === 'sub-category')
        {
            this.categoryId = row?.CafeCategoryId ?? 0;
            this.placeLocked = !!row;
            this.accounts =
            [
                { label:'Inventory Sub Group', code:row?.InventorySubGroupCode ?? '' },
                { label:'COGS Sub Group', code:row?.CogsSubGroupCode ?? '' },
                { label:'Sales Sub Group', code:row?.SalesSubGroupCode ?? '' }
            ];
        }
        else
        {
            const item = row as CafeItem | null;

            this.categoryId = item?.CafeCategoryId ?? 0;
            this.subCategoryId = item?.CafeSubCategoryId ?? 0;

            // an item saved before the categories gets its place now
            this.placeLocked = !!item && item.CafeSubCategoryId > 0;
            this.unit = item?.UnitName ?? 'Pcs';

            // a unit typed before the dropdown stays in the list
            this.unitItems =
                [...CAFE_UNITS, ...(this.unit && !CAFE_UNITS.includes(this.unit) ? [this.unit] : [])]
                    .map(x => ({ label:x, value:x }));
            this.savedPrice = Number(item?.SalePrice) || 0;
            this.isStockItem = item ? !!item.IsStockItem : true;
            this.isWelcomeDrink = !!item?.IsWelcomeDrink;
            this.isOneDayValidity = !!item?.IsOneDayValidity;
            this.accounts =
            [
                { label:'Inventory Ledger', code:item?.InventoryLedgerCode ?? '' },
                { label:'COGS Ledger', code:item?.CogsLedgerCode ?? '' },
                { label:'Sales Ledger', code:item?.SalesLedgerCode ?? '' }
            ];
        }

        this.categoryItems = this.categoryOptions();
        this.subCategoryItems = this.subCategoryOptions();
        this.previewCode();
        this.cdr.detectChanges();
    }

    // The code box : the saved code, else the one to come
    get codeText(): string
    {
        return this.placeLocked ? this.code : this.nextCode;
    }

    get codeHint(): string
    {
        return this.kind === 'sub-category' ? 'Choose the item category'
            : this.kind === 'item' ? 'Choose the sub category'
            : '';
    }

    get pageTitle(): string
    {
        return `${this.mode === 'add' ? 'Add' : this.mode === 'edit' ? 'Update' : 'View'} ${this.noun}`;
    }

    get pageSubtitle(): string
    {
        return this.kind === 'category' ? 'A group of cafe items : it makes its Account Groups (Inventory, COGS, Sales)'
            : this.kind === 'sub-category' ? 'A part of an item category : it makes its Account Sub Groups (Inventory, COGS, Sales)'
            : 'Unit and what the item is used for; the price is on the Price Setup tab';
    }

    get addText(): string
    {
        return this.kind === 'category' ? 'Add Category'
            : this.kind === 'sub-category' ? 'Add Sub Category'
            : 'Add New';
    }

    get searchHint(): string
    {
        return this.kind === 'item' ? 'Search code, item, category, unit...' : 'Search code, name...';
    }

    get emptyTitle(): string
    {
        return this.priceTab ? 'No cafe item to price' : `No ${this.noun.toLowerCase()}`;
    }

    get emptySubtitle(): string
    {
        return this.priceTab ? 'Add the cafe items on the Cafe Items tab first.' : `Press ${this.addText} to make the first one.`;
    }

    get categoryName(): string
    {
        return this.categories.find(x => x.CafeCategoryId === this.categoryId)?.Name ?? '';
    }

    get subCategoryName(): string
    {
        return this.subCategories.find(x => x.CafeSubCategoryId === this.subCategoryId)?.Name ?? '';
    }

    //===========================================================
    // From the list to the form and back
    //===========================================================

    // items : /add ; the others : /categories/add ...
    private formPath(action: string, id?: string): any[]
    {
        const parts =
            this.kind === 'item' ? [BASE, action] : [BASE, TAB_OF[this.kind], action];

        return id ? [...parts, id] : parts;
    }

    add():
        void
    {
        void this.router.navigate(this.formPath('add'));
    }

    view(row: any):
        void
    {
        void this.router.navigate(this.formPath('view', row.PublicId));
    }

    edit(row: any):
        void
    {
        // Price Setup : the pencil opens the price box of the row
        if (this.priceTab)
        {
            this.priceOpen[row.PublicId] = true;
            this.cdr.detectChanges();
            return;
        }

        void this.router.navigate(this.formPath('edit', row.PublicId));
    }

    // View -> Edit of the same record
    editThis():
        void
    {
        void this.router.navigate(this.formPath('edit', this.editId));
    }

    back():
        void
    {
        void this.router.navigate([BASE, 'list'], { queryParams:{ tab:this.tab } });
    }

    // The workspace panel : the saved price
    get priceText(): string
    {
        return this.savedPrice > 0 ? wsMoney(this.savedPrice) : 'set on the Price Setup tab';
    }

    // '' : 0; not a number : NaN
    private amount(text: string): number
    {
        return text.trim() === '' ? 0 : Number(text.trim());
    }

    onSave():
        void
    {
        if (this.isSaving || this.mode === 'list' || this.mode === 'view')
        {
            return;
        }

        const noun = this.noun.toLowerCase();

        if (this.kind !== 'category' && !this.categoryId)
        {
            this.toast.error('Validation', 'Choose the item category.');
            return;
        }

        if (this.kind === 'item' && !this.subCategoryId)
        {
            this.toast.error('Validation', 'Choose the item sub category.');
            return;
        }

        if (!this.name.trim())
        {
            this.toast.error('Validation', `Give the ${noun} a name.`);
            return;
        }

        let body: any =
        {
            Name:this.name.trim(),
            Remarks:this.remarks.trim(),
            IsActive:this.isActive
        };

        if (this.kind === 'sub-category')
        {
            body = { ...body, CafeCategoryId:this.categoryId };
        }

        if (this.kind === 'item')
        {
            if (!this.unit.trim())
            {
                this.toast.error('Validation', 'Choose the unit.');
                return;
            }

            body =
            {
                ...body,
                CafeCategoryId:this.categoryId,
                CafeSubCategoryId:this.subCategoryId,
                UnitName:this.unit.trim(),
                IsStockItem:this.isStockItem,
                IsWelcomeDrink:this.isWelcomeDrink,
                IsOneDayValidity:this.isStockItem && this.isOneDayValidity
            };
        }

        const wasEdit = !!this.editId;

        this.isSaving = true;
        this.progress.show(wasEdit ? 'Updating' : 'Saving', `Saving the ${noun}...`);

        this.cafe
            .save(this.kind, this.editId, body)
            .subscribe(
            {
                next:saved =>
                    this.progress.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Success', `${saved?.Code ?? this.noun} was ${wasEdit ? 'updated' : 'saved'}.`);
                        this.back();
                    }),
                error:error =>
                {
                    this.progress.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? `The ${noun} could not be saved.`);
                    this.cdr.detectChanges();
                }
            });
    }

    delete(row: any):
        void
    {
        const kind = this.kind;

        this.confirmDialog.open(
            `Delete ${NOUN[kind]}`,
            `Delete ${row.Code} ${row.Name}? Its accounts are deleted with it.`,
            () =>
                this.cafe.remove(kind, row.PublicId).subscribe(
                {
                    next:() =>
                    {
                        this.toast.success('Deleted', `${row.Code} was deleted.`);
                        this.load();
                    },
                    error:error =>
                        this.toast.error('Error', error?.error?.message ?? `The ${NOUN[kind].toLowerCase()} could not be deleted.`)
                }),
            'Delete',
            'Keep',
            'danger');
    }

    //===========================================================
    // History
    //===========================================================

    openHistory():
        void
    {
        this.ws
            .getHistory('service-cafe/cafe-items')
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
