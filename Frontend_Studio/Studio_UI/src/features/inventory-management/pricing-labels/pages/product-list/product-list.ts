//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    DestroyRef,
    OnInit,
    inject
}
from '@angular/core';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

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
    Subscription,
    timeout
}
from 'rxjs';

//===============================================================
// Shared Components
//===============================================================

import
{
    PageHeaderComponent
}
from '../../../../../shared/components/layout/page-header/page-header';

import
{
    CommandCenterComponent
}
from '../../../../../shared/components/utilities/command-center/command-center';

import
{
    SearchDropdownComponent
}
from '../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    SearchBoxComponent
}
from '../../../../../shared/components/utilities/search-box/search-box';

import
{
    ControlSegmentComponent,
    ControlSegmentItem
}
from '../../../../../shared/components/utilities/control-segment/control-segment';

import
{
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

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

//===============================================================
// Product List
//===============================================================

import
{
    PRODUCT_PRICING_TYPES,
    ProductPricingType,
    ProductPricingTypeInfo,
    formatPricingDate,
    formatPricingMoney,
    productPricingType
}
from '../../models/product-pricing.model';

import
{
    PriceList,
    PriceListLine,
    PriceListRow,
    groupPriceList
}
from '../../models/price-list.model';

import
{
    PRODUCT_LIST_PRINT_KEY,
    ProductListFilter,
    ProductListStatus,
    ProductListTotals,
    filterProductList,
    productListScope,
    productListStatusText,
    productListTotals
}
from '../../models/product-list.model';

import
{
    ProductListService
}
from '../../services/product-list.service';

import
{
    saveProductListPrintRequest
}
from '../../print/product-list.print';


//===============================================================
// Option of the dropdowns
//===============================================================

interface Option
{
    label:string;
    value:any;
}

type CanvasView =
    'none' | 'list';


//===============================================================
// Product List (owner 2026-12-01)
//
//   Left  : the filter (product type, [stock type], brand,
//           category, sub category, status) and Submit
//   Right : empty until Submit; then every product of the
//           selection, grouped by Category > Sub Category :
//           code, product, brand, unit, status and, with the
//           "Show MRP" switch, the current MRP. No stock, no
//           cost. Read only; Print / Excel in the Print Viewer.
//
// The same look and filter as the Price List (its style sheet is
// loaded first). ?type=MB|SP|AC opens on that product type
// (default SP).
//===============================================================

@Component(
{
    selector:'product-list',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        CommandCenterComponent,
        SearchBoxComponent,
        SearchDropdownComponent,
        ControlSegmentComponent,
        OrbitLoaderComponent,
        ToastComponent
    ],

    templateUrl:'./product-list.html',

    styleUrls:
    [
        '../price-list/price-list.css',
        './product-list.css'
    ]
})

export class ProductListPage
    implements OnInit
{
    private readonly service =
        inject(ProductListService);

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

    readonly title =
        'Product List';

    readonly subtitle =
        'Every product of a type with its category, brand, unit and status : print or Excel';

    readonly icon =
        'fa-solid fa-clipboard-list';

    //===========================================================
    // Filter
    //===========================================================

    type:
        ProductPricingType = 'SP';

    // SP : Spare Parts / Lubricants ('' = both)
    kind:
        string = '';

    brandId:
        number = 0;

    categoryId:
        number = 0;

    subCategoryId:
        number = 0;

    status:
        ProductListStatus = 'all';

    // View switches (no reload)
    groupBySub:
        boolean = true;

    showPart:
        boolean = true;

    showMrp:
        boolean = false;

    // The products of the type (dropdowns; refreshed on Submit)
    list:
        PriceList | null = null;

    scopeLoading:
        boolean = false;

    scopeError:
        string = '';

    //===========================================================
    // Canvas
    //===========================================================

    view:
        CanvasView = 'none';

    loading:
        boolean = false;

    loadError:
        string = '';

    // The filter of the last Submit (the canvas)
    applied:
        ProductListFilter | null = null;

    private scopeRequest?:
        Subscription;

    private loadRequest?:
        Subscription;

    private refreshView():
        void
    {
        this.cdr.markForCheck();

        try
        {
            this.cdr.detectChanges();
        }
        catch (error)
        {
            console.error('[Product List] view update failed', error);
        }
    }

    //===========================================================
    // Start
    //===========================================================

    ngOnInit():
        void
    {
        const type =
            String(this.route.snapshot.queryParamMap.get('type') ?? '').trim().toUpperCase();

        this.type =
            PRODUCT_PRICING_TYPES.some(x => x.type === type)
                ? type as ProductPricingType
                : 'SP';

        this.rebuildItems();

        this.loadScope();
    }

    // The products of the type : fills Brand / Category / Sub
    // Category (the canvas stays as it is)
    private loadScope():
        void
    {
        this.scopeRequest?.unsubscribe();

        this.scopeLoading = true;

        this.scopeError = '';

        const type =
            this.type;

        this.scopeRequest =
            this.service
                .get(type)
                .pipe(timeout(REQUEST_TIMEOUT), takeUntilDestroyed(this.destroyRef))
                .subscribe
                (
                    {
                        next:
                            list =>
                            {
                                if
                                (
                                    type !== this.type
                                )
                                {
                                    return;
                                }

                                this.list = list;

                                this.scopeLoading = false;

                                this.fitChildren();

                                this.rebuildItems();

                                this.refreshView();
                            },

                        error:
                            err =>
                            {
                                this.scopeLoading = false;

                                this.scopeError = errorText(err, `The ${this.info.itemLower} could not be loaded.`);

                                this.refreshView();
                            }
                    }
                );
    }

    //===========================================================
    // Product type
    //===========================================================

    readonly typeItems:
        Option[] =
        PRODUCT_PRICING_TYPES.map(x => ({ label:x.title, value:x.type }));

    get info():
        ProductPricingTypeInfo
    {
        return productPricingType(this.type);
    }

    get isSpareParts():
        boolean
    {
        return this.type === 'SP';
    }

    get isMotorBikes():
        boolean
    {
        return this.type === 'MB';
    }

    // MB has no part number (its colour stands under the name)
    get partShown():
        boolean
    {
        return this.showPart && !this.isMotorBikes;
    }

    onTypeChange
    (
        value:
            any
    ):
        void
    {
        const type =
            String(value ?? '').trim().toUpperCase();

        if
        (
            type === this.type
            ||
            !PRODUCT_PRICING_TYPES.some(x => x.type === type)
        )
        {
            return;
        }

        this.loadRequest?.unsubscribe();

        this.type = type as ProductPricingType;

        this.kind = '';

        this.brandId = 0;

        this.categoryId = 0;

        this.subCategoryId = 0;

        this.list = null;

        this.clearCanvas();

        this.rebuildItems();

        this.loadScope();
    }

    //===========================================================
    // Dropdown items (each filtered by the ones above it). Built
    // once per change (not getters) : a new array on every check
    // made the dropdowns lose the first click.
    //===========================================================

    kindItems:
        Option[] =
        [
            { label:'Spare Parts & Lubricants', value:'' },
            { label:'Spare Parts', value:'Spare Parts' },
            { label:'Lubricants', value:'Lubricants' }
        ];

    brandItems:
        Option[] = [];

    categoryItems:
        Option[] = [];

    subCategoryItems:
        Option[] = [];

    readonly statusItems:
        ControlSegmentItem[] =
        [
            { value:'all', text:'All' },
            { value:'active', text:'Active' },
            { value:'inactive', text:'Inactive' }
        ];

    productCount:
        number = 0;

    private get allRows():
        PriceListRow[]
    {
        return this.list?.Rows ?? [];
    }

    private rebuildItems():
        void
    {
        const rows =
            this.allRows;

        const kindRows =
            rows.filter(x => !this.kind || x.VatType === this.kind);

        this.brandItems =
        [
            { label:'All Brands', value:0 },
            ...distinct
            (
                kindRows
                    .filter(x => !!x.BrandId && !!x.BrandName)
                    .map(x => ({ label:x.BrandName, value:x.BrandId }))
            )
        ];

        const brandRows =
            kindRows.filter(x => !this.brandId || x.BrandId === this.brandId);

        this.categoryItems =
        [
            { label:'All Categories', value:0 },
            ...distinct
            (
                brandRows
                    .filter(x => !!x.CategoryId)
                    .map(x => ({ label:x.CategoryName || `Category ${x.CategoryId}`, value:x.CategoryId }))
            )
        ];

        const categoryRows =
            brandRows.filter(x => !this.categoryId || x.CategoryId === this.categoryId);

        this.subCategoryItems =
        [
            { label:'All Sub Categories', value:0 },
            ...distinct
            (
                categoryRows
                    .filter(x => !!x.SubCategoryId)
                    .map(x => ({ label:x.SubCategoryName || `Sub Category ${x.SubCategoryId}`, value:x.SubCategoryId }))
            )
        ];

        this.productCount =
            categoryRows.filter(x => !this.subCategoryId || x.SubCategoryId === this.subCategoryId).length;
    }

    //===========================================================
    // Filter changes (a parent clears children that no longer
    // fit; a child fills its parents)
    //===========================================================

    onKindChange
    (
        value:
            any
    ):
        void
    {
        this.kind = String(value ?? '');

        this.fitChildren();

        this.rebuildItems();
    }

    onBrandChange
    (
        value:
            any
    ):
        void
    {
        this.brandId = Number(value) || 0;

        this.fitChildren();

        this.rebuildItems();
    }

    onCategoryChange
    (
        value:
            any
    ):
        void
    {
        this.categoryId = Number(value) || 0;

        const row =
            this.allRows.find(x => x.CategoryId === this.categoryId);

        if
        (
            row
        )
        {
            if
            (
                this.isSpareParts && this.kind && row.VatType !== this.kind
            )
            {
                this.kind = row.VatType;
            }

            if
            (
                this.brandId && row.BrandId !== this.brandId
            )
            {
                this.brandId = row.BrandId;
            }
        }

        this.fitChildren();

        this.rebuildItems();
    }

    onSubCategoryChange
    (
        value:
            any
    ):
        void
    {
        this.subCategoryId = Number(value) || 0;

        const row =
            this.allRows.find(x => x.SubCategoryId === this.subCategoryId);

        if
        (
            row && row.CategoryId
        )
        {
            this.categoryId = row.CategoryId;

            if
            (
                this.isSpareParts && this.kind
            )
            {
                this.kind = row.VatType;
            }

            if
            (
                this.brandId
            )
            {
                this.brandId = row.BrandId;
            }
        }

        this.fitChildren();

        this.rebuildItems();
    }

    onStatusChange
    (
        value:
            any
    ):
        void
    {
        this.status =
            value === 'active' || value === 'inactive'
                ? value
                : 'all';
    }

    // Clears the brand / category / sub category that left the
    // scope
    private fitChildren():
        void
    {
        const rows =
            this.allRows;

        if
        (
            rows.length === 0
        )
        {
            return;
        }

        if
        (
            this.brandId
            &&
            !rows.some(x => x.BrandId === this.brandId && (!this.kind || x.VatType === this.kind))
        )
        {
            this.brandId = 0;
        }

        if
        (
            this.categoryId
            &&
            !rows.some
            (
                x =>
                    x.CategoryId === this.categoryId
                    &&
                    (!this.kind || x.VatType === this.kind)
                    &&
                    (!this.brandId || x.BrandId === this.brandId)
            )
        )
        {
            this.categoryId = 0;
        }

        if
        (
            this.subCategoryId
            &&
            !rows.some
            (
                x =>
                    x.SubCategoryId === this.subCategoryId
                    &&
                    (!this.kind || x.VatType === this.kind)
                    &&
                    (!this.brandId || x.BrandId === this.brandId)
                    &&
                    (!this.categoryId || x.CategoryId === this.categoryId)
            )
        )
        {
            this.subCategoryId = 0;
        }
    }

    onSwitch
    (
        name:
            'groupBySub' | 'showPart' | 'showMrp',
        event:
            Event
    ):
        void
    {
        this[name] = !!(event.target as HTMLInputElement | null)?.checked;

        this.applyView();

        this.refreshView();
    }


    //===========================================================
    // Search (page header) : filters the loaded rows
    //===========================================================

    searchText:
        string = '';

    // Rows on the canvas (filter of the last Submit + search)
    rows:
        PriceListRow[] = [];

    // Group headers and rows, in order
    lines:
        PriceListLine[] = [];

    totals:
        ProductListTotals = productListTotals([]);

    onSearch
    (
        value:
            string
    ):
        void
    {
        this.searchText = value ?? '';

        this.applyView();

        this.refreshView();
    }

    private applyView():
        void
    {
        if
        (
            !this.list || !this.applied
        )
        {
            this.rows = [];

            this.lines = [];

            this.totals = productListTotals([]);

            return;
        }

        this.rows =
            filterProductList(
                this.list.Rows,
                {
                    ...this.applied,
                    search:this.searchText
                }
            );

        this.lines =
            groupPriceList(this.rows, this.groupBySub);

        this.totals =
            productListTotals(this.rows);
    }


    //===========================================================
    // Submit : the products again (fresh) with this filter
    //===========================================================

    load():
        void
    {
        this.loadRequest?.unsubscribe();

        this.scopeRequest?.unsubscribe();

        this.scopeLoading = false;

        this.loading = true;

        this.loadError = '';

        this.view = 'list';

        const type =
            this.type;

        const filter:
            ProductListFilter =
            {
                kind:this.isSpareParts ? this.kind : '',
                brandId:this.brandId,
                categoryId:this.categoryId,
                subCategoryId:this.subCategoryId,
                status:this.status,
                search:''
            };

        this.refreshView();

        this.loadRequest =
            this.service
                .get(type)
                .pipe(timeout(REQUEST_TIMEOUT), takeUntilDestroyed(this.destroyRef))
                .subscribe
                (
                    {
                        next:
                            list =>
                            {
                                this.list = list;

                                this.applied = filter;

                                this.scopeError = '';

                                this.fitChildren();

                                this.rebuildItems();

                                this.applyView();

                                this.loading = false;

                                this.refreshView();
                            },

                        error:
                            err =>
                            {
                                this.loading = false;

                                this.loadError = errorText(err, 'The product list could not be loaded.');

                                this.refreshView();
                            }
                    }
                );
    }

    private clearCanvas():
        void
    {
        this.view = 'none';

        this.applied = null;

        this.rows = [];

        this.lines = [];

        this.totals = productListTotals([]);

        this.loading = false;

        this.loadError = '';
    }

    //===========================================================
    // Refresh : default filter, empty canvas
    //===========================================================

    refresh():
        void
    {
        this.loadRequest?.unsubscribe();

        this.kind = '';

        this.brandId = 0;

        this.categoryId = 0;

        this.subCategoryId = 0;

        this.status = 'all';

        this.groupBySub = true;

        this.showPart = true;

        this.showMrp = false;

        this.searchText = '';

        this.clearCanvas();

        this.rebuildItems();

        this.loadScope();
    }

    //===========================================================
    // Layout
    //===========================================================

    // SL, Code, Product, Brand, Unit, Status, [MRP]
    get colCount():
        number
    {
        return this.showMrp ? 7 : 6;
    }

    // Title over the table : type > [kind] > [brand] > [category]
    // > [sub category]
    get scopePath():
        string
    {
        return this.applied
            ? productListScope(this.info.title, this.allRows, this.applied)
            : this.info.title;
    }

    get filterText():
        string
    {
        return this.applied
            ? productListStatusText(this.applied.status)
            : '';
    }

    // Main line of the product : its part name / model
    productName
    (
        row:
            PriceListRow
    ):
        string
    {
        return row.PartName || row.Name;
    }

    // Line under the name : the part number, or the bike's colour
    under
    (
        row:
            PriceListRow
    ):
        string
    {
        return this.isMotorBikes
            ? row.ColorName
            : this.partShown
                ? row.PartNumber
                : '';
    }

    date
    (
        iso:
            string
    ):
        string
    {
        return formatPricingDate(iso);
    }

    money
    (
        value:
            number
    ):
        string
    {
        return formatPricingMoney(value);
    }

    //===========================================================
    // Print : what is on the canvas (Print Viewer, new tab; the
    // Excel is there too)
    //===========================================================

    get canPrint():
        boolean
    {
        return this.view === 'list' && !!this.applied && !this.loading && !this.loadError;
    }

    print():
        void
    {
        if
        (
            !this.canPrint || !this.applied
        )
        {
            this.toast.error(
                'Nothing to Print',
                'Submit first to show the product list.'
            );

            return;
        }

        const token =
            saveProductListPrintRequest(
                {
                    ...this.applied,
                    search:this.searchText,
                    type:this.type,
                    groupBySub:this.groupBySub,
                    showPart:this.partShown,
                    showMrp:this.showMrp
                }
            );

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', PRODUCT_LIST_PRINT_KEY, token],
                    {
                        queryParams:
                        {
                            doc:'product-list'
                        }
                    }
                )
            );

        // Not "noopener" : the new tab keeps this session's login
        const tab =
            window.open(
                url,
                '_blank'
            );

        if
        (
            !tab
        )
        {
            this.toast.error(
                'Print Failed',
                'The browser blocked the print tab. Allow pop-ups for this site.'
            );
        }
    }
}


//===============================================================
// Helpers
//===============================================================

// An answer slower than this ends the wait with a message
const REQUEST_TIMEOUT =
    90000;

// One option per value, sorted by label
function distinct
(
    items:
        Option[]
):
    Option[]
{
    const seen =
        new Map<any, Option>();

    items.forEach
    (
        x =>
        {
            if
            (
                !seen.has(x.value)
            )
            {
                seen.set(x.value, x);
            }
        }
    );

    return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
}

function errorText
(
    err:
        any,
    fallback:
        string
):
    string
{
    if
    (
        err?.name === 'TimeoutError'
    )
    {
        return 'The server took too long to answer. Submit again.';
    }

    const body =
        err?.error;

    return typeof body === 'string' && body.trim()
        ? body.trim()
        : fallback;
}
