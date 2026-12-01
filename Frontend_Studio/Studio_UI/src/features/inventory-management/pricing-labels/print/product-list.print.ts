//===============================================================
// Product List : print source (Print Engine)
//
//   /print-viewer/product-list/<token>?doc=product-list
//   (&orient=landscape : the viewer's Portrait / Landscape switch)
//
// The page saves what is on its canvas (product type, filter,
// switches, search) under the token; the viewer loads the
// products again from the server (the API checks "Print").
//
// Product List : Category > Sub Category headers . # . Code .
//                Product (part number / colour under) . Brand .
//                Unit . Status . [MRP]. Portrait : the code under
//                the product. No stock, no cost.
//===============================================================

import
{
    Injector
}
from '@angular/core';

import
{
    firstValueFrom
}
from 'rxjs';

import
{
    ExcelCell,
    ExcelSheet,
    PrintKit,
    PrintSourceDef
}
from '../../../../shared/print/print.models';

import
{
    ProductPricingTypeInfo,
    productPricingType
}
from '../models/product-pricing.model';

import
{
    PriceList,
    PriceListLine,
    PriceListRow,
    groupPriceList
}
from '../models/price-list.model';

import
{
    PRODUCT_LIST_PRINT_KEY,
    ProductListPrintRequest,
    ProductListTotals,
    filterProductList,
    productListScope,
    productListStatusText,
    productListTotals
}
from '../models/product-list.model';

import
{
    ProductListService
}
from '../services/product-list.service';

import
{
    PRICE_LIST_PRINT_CSS,
    priceListHead
}
from './price-list.print';


//===============================================================
// Request saved by the page
//===============================================================

const STORAGE_PREFIX =
    'appcore.product-list-print.';

// Saves the request; returns its token (the viewer's id)
export function saveProductListPrintRequest
(
    request:
        ProductListPrintRequest
):
    number
{
    const token =
        Date.now();

    try
    {
        localStorage.setItem(
            STORAGE_PREFIX + token,
            JSON.stringify(request)
        );
    }
    catch
    {
        // Storage blocked : the viewer prints every spare part /
        // lubricant
    }

    return token;
}

function readProductListPrintRequest
(
    token:
        number
):
    ProductListPrintRequest | null
{
    try
    {
        const text =
            localStorage.getItem(STORAGE_PREFIX + token);

        return text
            ? JSON.parse(text) as ProductListPrintRequest
            : null;
    }
    catch
    {
        return null;
    }
}


//===============================================================
// Data
//===============================================================

export interface ProductListPrintData
{
    info:ProductPricingTypeInfo;
    request:ProductListPrintRequest;
    list:PriceList;
    // The rows printed (filter + search)
    rows:PriceListRow[];
    lines:PriceListLine[];
    totals:ProductListTotals;
    // Type > kind > brand > category > sub category
    scope:string;
}


//===============================================================
// Styles : the Price List's, plus the status
//===============================================================

const PRODUCT_LIST_PRINT_CSS =
    PRICE_LIST_PRINT_CSS
    +
    `
.pd-off td, .pd-off td .pr-main { color: #64748b; }
.pd-tag { padding: 0 1.2mm; border: 0.8px solid #94a3b8; border-radius: 3mm; font-size: 5.8pt; font-weight: 700; color: #475569; white-space: nowrap; }
`;


//===============================================================
// Source
//===============================================================

export const PRODUCT_LIST_PRINT:
    PrintSourceDef<ProductListPrintData> =
{
    key:PRODUCT_LIST_PRINT_KEY,

    title:'Product List',

    // Portrait / Landscape switch in the viewer
    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number
    ):
        Promise<ProductListPrintData>
    {
        const request:
            ProductListPrintRequest =
            readProductListPrintRequest(id)
            ??
            {
                type:'SP',
                kind:'',
                brandId:0,
                categoryId:0,
                subCategoryId:0,
                status:'all',
                search:'',
                groupBySub:true,
                showPart:true,
                showMrp:false
            };

        const info =
            productPricingType(request.type);

        const service =
            injector.get(ProductListService);

        const list =
            await firstValueFrom(
                service.get(info.type, true)
            );

        const rows =
            filterProductList(list.Rows, request);

        return {
            info,
            request,
            list,
            rows,
            lines:groupPriceList(rows, request.groupBySub !== false),
            totals:productListTotals(rows),
            scope:productListScope(info.title, list.Rows, request)
        };
    },

    denyReason():
        string
    {
        return '';
    },

    fileName
    (
        data:
            ProductListPrintData
    ):
        string
    {
        return `Product List - ${data.info.title}`;
    },

    documents:
    [
        {
            key:'product-list',

            title:'Product List',

            icon:'fas fa-clipboard-list',

            render:
                (data: ProductListPrintData, kit: PrintKit) =>
                    productListHtml(data, kit, !!kit.landscape),

            css:
                PRODUCT_LIST_PRINT_CSS,

            excel:
                (data: ProductListPrintData, kit: PrintKit) =>
                    productListSheet(data, kit)
        }
    ]
};


//===============================================================
// Product List
//===============================================================

function productListHtml
(
    data:
        ProductListPrintData,
    kit:
        PrintKit,
    landscape:
        boolean
):
    string
{
    const e =
        kit.escape;

    const list =
        data.list;

    const isBike =
        data.info.type === 'MB';

    const showPart =
        data.request.showPart !== false && !isBike;

    const showMrp =
        !!data.request.showMrp;

    // Landscape : the code in its own column; portrait : under
    // the product
    const cols:
        [string, string, string][] =
        [
            ['#', landscape ? '9mm' : '8mm', ''],
            ...(landscape ? [['Code', '30mm', '']] as [string, string, string][] : []),
            ['Product', '', ''],
            ['Brand', landscape ? '42mm' : '30mm', ''],
            ['Unit', '13mm', ''],
            ['Status', '17mm', ''],
            ...(showMrp ? [['MRP', '24mm', 'vd-r']] as [string, string, string][] : [])
        ];

    const body =
        data.lines
            .map
            (
                line =>
                {
                    if
                    (
                        line.kind === 'category'
                    )
                    {
                        return `<tr class="pr-cat"><td colspan="${cols.length}">${e(line.label)}<em>${line.count} product${line.count === 1 ? '' : 's'}</em></td></tr>`;
                    }

                    if
                    (
                        line.kind === 'sub' || !line.row
                    )
                    {
                        return `<tr class="pr-subcat"><td colspan="${cols.length}">${e(line.label)}<em>${line.count}</em></td></tr>`;
                    }

                    const row =
                        line.row;

                    const name =
                        row.PartName || row.Name;

                    const under =
                        [
                            landscape ? '' : row.Code,
                            isBike ? row.ColorName : showPart ? row.PartNumber : ''
                        ]
                        .filter(x => !!x)
                        .join(' · ');

                    const mrpCell =
                        row.CurrentMrp > 0
                            ? e(kit.money(row.CurrentMrp))
                            : '—';

                    return `<tr class="${row.IsActive ? '' : 'pd-off'}">
  <td class="pr-sl">${line.sl}</td>
  ${landscape ? `<td><span class="pr-code">${e(row.Code)}</span></td>` : ''}
  <td><div class="pr-main">${e(name)}</div>${under ? `<div class="pr-sub">${e(under)}</div>` : ''}</td>
  <td class="pr-soft">${e(row.BrandName || '—')}</td>
  <td class="pr-soft">${e(row.Unit || 'Pcs')}</td>
  <td class="pr-soft">${row.IsActive ? 'Active' : '<span class="pd-tag">Inactive</span>'}</td>
  ${showMrp ? `<td class="vd-r pr-mrp">${mrpCell}</td>` : ''}
</tr>`;
                }
            )
            .join('');

    const t =
        data.totals;

    return `<section class="pv-flow${landscape ? ' pv-landscape' : ''}" data-watermark="">
<div class="pv-run-head">
${priceListHead(kit, 'Product List', data.scope, list.Today,
    [
        ['Products', `${t.Products}`],
        ['Active', `${t.Active}`],
        ['Inactive', t.Inactive ? `${t.Inactive}` : ''],
        ['Status', productListStatusText(data.request.status)],
        ['MRP', showMrp ? 'VAT inclusive' : ''],
        ['Search', data.request.search ?? '']
    ])}
</div>
<div class="pv-body">
<table class="pv-split vd-lines">
  <colgroup>${cols.map(x => x[1] ? `<col style="width:${x[1]}">` : '<col>').join('')}</colgroup>
  <thead><tr>${cols.map(x => `<th class="${x[2]}">${e(x[0])}</th>`).join('')}</tr></thead>
  <tbody>
    ${body || `<tr><td colspan="${cols.length}" class="pr-none">No product in this selection.</td></tr>`}
  </tbody>
  <tfoot>
    <tr class="pr-close"><td colspan="${cols.length}" class="vd-r">Total · ${t.Products} product${t.Products === 1 ? '' : 's'} · ${t.Active} active · ${t.Inactive} inactive</td></tr>
  </tfoot>
</table>
${showMrp ? '<div class="pr-fine">MRP : the current sale price, VAT inclusive. — : no MRP declared yet.</div>' : ''}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Excel
//===============================================================

function productListSheet
(
    data:
        ProductListPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const list =
        data.list;

    const t =
        data.totals;

    const isBike =
        data.info.type === 'MB';

    const showMrp =
        !!data.request.showMrp;

    const bold =
        (text: string): ExcelCell =>
            ({ v:text, s:'bold' });

    // Rows in the printed order (Category > Sub Category > Code)
    const rows =
        data.lines
            .filter(x => x.kind === 'row' && !!x.row)
            .map(x => x.row!);

    return {
        name:'Product List',
        columns:[6, 18, 24, 42, 28, 28, 24, 8, 10, ...(showMrp ? [14] : [])],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`PRODUCT LIST - ${data.scope}`)],
            [bold('As of'), kit.date(list.Today), null, bold('Status'), productListStatusText(data.request.status) || 'All'],
            [],
            [
                bold('SL'), bold('Code'), bold(isBike ? 'Color' : 'Part Number'), bold('Product'), bold('Category'), bold('Sub Category'),
                bold('Brand'), bold('Unit'), bold('Status'),
                ...(showMrp ? [bold('MRP')] : [])
            ],
            ...rows.map
            (
                (row, index): ExcelCell[] =>
                [
                    index + 1,
                    row.Code,
                    isBike ? row.ColorName : row.PartNumber,
                    row.PartName || row.Name,
                    row.CategoryName,
                    row.SubCategoryName,
                    row.BrandName,
                    row.Unit || 'Pcs',
                    row.IsActive ? 'Active' : 'Inactive',
                    ...(showMrp ? [row.CurrentMrp ? { v:row.CurrentMrp, s:'money' } as ExcelCell : null] : [])
                ]
            ),
            [
                null, null, null, bold(`Total · ${t.Products} products · ${t.Active} active · ${t.Inactive} inactive`)
            ]
        ]
    };
}
