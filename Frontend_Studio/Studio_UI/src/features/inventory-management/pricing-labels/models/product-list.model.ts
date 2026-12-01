//===============================================================
// Product List : models (owner 2026-12-01). The printable product
// catalogue of one product type (MB / SP / AC) : code, product,
// part number / colour, category, sub category, brand, unit,
// status and (when asked) the current MRP. No stock, no cost :
// it may be handed to a customer or a salesman. Read only.
//
// The rows are the Price List's rows (one read on the server).
//===============================================================

import
{
    ProductPricingType
}
from './product-pricing.model';

import
{
    PriceListRow,
    filterPriceList
}
from './price-list.model';


//===============================================================
// Filter (left panel) : the same on the page and in print
//===============================================================

export type ProductListStatus =
    'all' | 'active' | 'inactive';

export interface ProductListFilter
{
    // SP : Spare Parts / Lubricants ('' = both)
    kind:string;
    brandId:number;
    categoryId:number;
    subCategoryId:number;
    status:ProductListStatus;
    search:string;
}

export interface ProductListPrintRequest
    extends ProductListFilter
{
    type:ProductPricingType;
    groupBySub:boolean;
    showPart:boolean;
    showMrp:boolean;
}

// Settings > Product Settings > Product List
export const PRODUCT_LIST_ROUTE =
    '/settings/product-settings/product-list';

export const PRODUCT_LIST_PRINT_KEY =
    'product-list';


//===============================================================
// Filter
//===============================================================

export function filterProductList
(
    rows:
        PriceListRow[],
    filter:
        ProductListFilter
):
    PriceListRow[]
{
    return filterPriceList(
            rows,
            {
                kind:filter.kind,
                brandId:filter.brandId,
                categoryId:filter.categoryId,
                subCategoryId:filter.subCategoryId,
                stock:'all',
                price:'all',
                search:filter.search
            }
        )
        .filter
        (
            x =>
                filter.status === 'all'
                ||
                (filter.status === 'active' ? x.IsActive : !x.IsActive)
        );
}

export function productListStatusText
(
    status:
        ProductListStatus
):
    string
{
    return status === 'active'
        ? 'Active only'
        : status === 'inactive'
            ? 'Inactive only'
            : '';
}

// Title of the list : type > [kind] > [brand] > [category] >
// [sub category]
export function productListScope
(
    typeTitle:
        string,
    rows:
        PriceListRow[],
    filter:
        ProductListFilter
):
    string
{
    return [
        typeTitle,
        filter.kind,
        filter.brandId ? rows.find(x => x.BrandId === filter.brandId)?.BrandName ?? '' : '',
        filter.categoryId ? rows.find(x => x.CategoryId === filter.categoryId)?.CategoryName ?? '' : '',
        filter.subCategoryId ? rows.find(x => x.SubCategoryId === filter.subCategoryId)?.SubCategoryName ?? '' : ''
    ]
    .filter(x => !!x)
    .join(' › ');
}


//===============================================================
// Totals
//===============================================================

export interface ProductListTotals
{
    Products:number;
    Active:number;
    Inactive:number;
}

export function productListTotals
(
    rows:
        PriceListRow[]
):
    ProductListTotals
{
    const active =
        rows.filter(x => x.IsActive).length;

    return {
        Products:rows.length,
        Active:active,
        Inactive:rows.length - active
    };
}
