//===============================================================
// Reference Sales : print source (Print Engine)
//
//   /print-viewer/reference-sales/<token>?doc=reference-sales
//   (&orient=landscape : the viewer's Portrait / Landscape switch)
//
// The page saves what is on its canvas (period, dates, search)
// under the token (browser storage); the viewer reads the
// referred sales again from the server. A token that is no longer
// there prints this month.
//
// One document : Reference Sales (A4 flow, Excel). Per referrer :
// a heading row, then his sales (# · Sale No · Date · Customer ·
// Bike · Branch · Amount · Status) and his subtotal. A fully
// Returned sale stays listed but is left out of the counts and
// the totals (owner 2026-12-04).
//===============================================================

import { plainBikeName } from '../../../../shared/print/customer-name';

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
    VOUCHER_SWITCH
}
from '../../../../shared/components/accounting/voucher-switches';

import
{
    SalesEnquiriesService
}
from '../services/sales-enquiries.service';


export const REFERENCE_SALES_PRINT_KEY =
    'reference-sales';

export const REFERENCE_SALES_DOC_KEY =
    'reference-sales';


//===============================================================
// Request saved by the page
//===============================================================

export interface ReferenceSalesPrintRequest
{
    // yyyy-MM-dd, by invoice date; '' = no limit (All)
    from:string;
    to:string;
    // This Month / This Year / All / Custom
    periodLabel:string;
    // the page's search box
    search:string;
}

const STORAGE_PREFIX =
    'appcore.reference-sales-print.';

// Saves the request; returns its token (the viewer's id)
export function saveReferenceSalesPrintRequest
(
    request:
        ReferenceSalesPrintRequest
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
        // Storage blocked : the viewer prints this month
    }

    return token;
}

function readRequest
(
    token:
        number | string
):
    ReferenceSalesPrintRequest | null
{
    try
    {
        const text =
            localStorage.getItem(STORAGE_PREFIX + token);

        return text
            ? JSON.parse(text) as ReferenceSalesPrintRequest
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

interface PrintSale
{
    SaleNo:string;
    InvoiceDate:string;
    Status:string;
    BranchName:string;
    CustomerName:string;
    CustomerPhone:string;
    BikeName:string;
    InvoiceTotal:number;
}

interface PrintReferrer
{
    Id:number;
    EnquiryNo:string;
    Name:string;
    Mobile:string;
    Sales:PrintSale[];
    Counted:number;
    Total:number;
}

export interface ReferenceSalesPrintData
{
    request:ReferenceSalesPrintRequest;
    referrers:PrintReferrer[];
    sales:number;
    total:number;
}

function iso
(
    date:
        Date
):
    string
{
    const pad =
        (n: number) => String(n).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// PascalCase or camelCase from the API
function pick
(
    row:
        any,
    name:
        string
):
    any
{
    return row?.[name] ?? row?.[name.charAt(0).toLowerCase() + name.substring(1)];
}

// The same grouping as the page : per referrer, most sales first
function groupRows
(
    rows:
        any[]
):
    PrintReferrer[]
{
    const map =
        new Map<number, PrintReferrer>();

    for (const row of rows)
    {
        const id =
            Number(pick(row, 'ReferrerEnquiryId') ?? 0);

        let group =
            map.get(id);

        if (!group)
        {
            group =
            {
                Id:id,
                EnquiryNo:String(pick(row, 'ReferrerEnquiryNo') ?? ''),
                Name:String(pick(row, 'ReferrerName') ?? ''),
                Mobile:String(pick(row, 'ReferrerMobile') ?? ''),
                Sales:[],
                Counted:0,
                Total:0
            };

            map.set(id, group);
        }

        const total =
            Number(pick(row, 'InvoiceTotal') ?? 0);

        const status =
            String(pick(row, 'Status') ?? '');

        group.Sales.push
        ({
            SaleNo:String(pick(row, 'SaleNo') ?? ''),
            InvoiceDate:String(pick(row, 'InvoiceDate') ?? ''),
            Status:status,
            BranchName:String(pick(row, 'BranchName') ?? ''),
            CustomerName:String(pick(row, 'CustomerName') ?? ''),
            CustomerPhone:String(pick(row, 'CustomerPhone') ?? ''),
            BikeName:plainBikeName(String(pick(row, 'BikeName') ?? '')),
            InvoiceTotal:total
        });

        if (status !== 'Returned')
        {
            group.Counted += 1;

            group.Total += total;
        }
    }

    return [...map.values()]
        .sort((a, b) => b.Counted - a.Counted || a.Name.localeCompare(b.Name));
}

// The page's search : referrer, customer, sale no or bike
function matches
(
    group:
        PrintReferrer,
    search:
        string
):
    boolean
{
    const term =
        (search || '').trim().toLowerCase();

    if (!term)
    {
        return true;
    }

    return [group.Name, group.Mobile, group.EnquiryNo].some(text => text.toLowerCase().includes(term))
        ||
        group.Sales.some
        (
            s => [s.SaleNo, s.CustomerName, s.CustomerPhone, s.BikeName].some(text => text.toLowerCase().includes(term))
        );
}

function periodText
(
    request:
        ReferenceSalesPrintRequest,
    kit:
        PrintKit
):
    string
{
    if (!request.from && !request.to)
    {
        return 'All dates';
    }

    return `${kit.date(request.from)} to ${kit.date(request.to)}`;
}


//===============================================================
// Styles
//===============================================================

const REFERENCE_SALES_CSS = `
/* Compact paper margins */
.pv-page-inner { padding: 7mm 10mm 6mm; }

/* Header : two identical cards split by a divider */
.sh { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: stretch; gap: 0 3mm; }
.sh-card { display: flex; align-items: center; gap: 3mm; min-width: 0; padding: 2mm 3mm;
           border: 1px solid #cdd9ee; border-radius: 2mm; background: linear-gradient(180deg, #f7faff 0%, #ffffff 100%); }
.sh-divider { width: 0.5mm; margin: 1.5mm 0; border-radius: 1mm; background: linear-gradient(180deg, #93b4f5, #1e3a8a); }
.sh-logo { display: block; flex: 0 0 auto; height: 11mm; max-width: 22mm; object-fit: contain; }
.sh-co { display: flex; flex-direction: column; min-width: 0; line-height: 1.32; }
.sh-co b { font-size: 11pt; font-weight: 800; color: #0b2a5b; margin-bottom: 0.3mm; }
.sh-co span { font-size: 6.6pt; color: #475569; overflow-wrap: anywhere; }
.sh-co em { font-style: normal; white-space: nowrap; }
.sh-co span i { font-style: normal; color: #94a3b8; }
.sh-doc { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
.sh-kicker { font-size: 6pt; font-weight: 700; letter-spacing: 1.4pt; text-transform: uppercase; color: #64748b; }
.sh-title { font-size: 11pt; font-weight: 800; color: #0b2a5b; }
.sh-asof { margin-top: 0.6mm; font-size: 7pt; color: #475569; }
.sh-asof b { color: #0b2a5b; }
.sh-meta { display: flex; flex-wrap: wrap; gap: 0.6mm 5mm; margin-top: 2mm; padding: 1.2mm 0 1.6mm; border-top: 1.2px solid #1e3a8a; font-size: 7.4pt; color: #0f172a; font-weight: 600; }
.sh-meta i { margin-right: 1.4mm; font-style: normal; font-size: 6pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #94a3b8; }

/* Table */
table.vd-lines { width: 100%; border-collapse: collapse; table-layout: fixed; }
.vd-lines th { font-size: 6.3pt; font-weight: 700; letter-spacing: 0.5pt; text-transform: uppercase; color: #475569; text-align: left;
               padding: 1.6mm 1.4mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; white-space: nowrap; }
.vd-lines td { padding: 1.3mm 1.4mm; vertical-align: top; font-size: 7.8pt; overflow-wrap: anywhere; border-bottom: 1px solid #eef2f7; }
.vd-c { text-align: center !important; }
.vd-r { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.rf-main { font-weight: 700; color: #0f172a; }
.rf-sub { margin-top: 0.2mm; font-size: 6.6pt; color: #64748b; }
.rf-nowrap { white-space: nowrap; }

/* A referrer : heading row and subtotal */
.rf-head td { padding-top: 2.2mm; background: #eef3fb; border-bottom: 1px solid #cdd9ee; color: #0b2a5b; }
.rf-head b { font-size: 8.4pt; font-weight: 800; }
.rf-head span { margin-left: 2mm; font-size: 6.8pt; color: #475569; }
.rf-head em { float: right; font-style: normal; font-size: 7pt; font-weight: 700; color: #1e3a8a; }
.rf-subtotal td { font-weight: 700; color: #0f172a; border-bottom: 1px solid #cbd5e1; }
.rf-out td { color: #94a3b8; }
.rf-out .rf-main { color: #64748b; text-decoration: line-through; }

.rf-st { display: inline-block; padding: 0 1.6mm; border: 0.8px solid #94a3b8; border-radius: 3mm; font-size: 6.4pt; font-weight: 700; color: #475569; white-space: nowrap; }
.rf-st-posted { border-color: #1e3a8a; color: #1e3a8a; }
.rf-st-returned { border-color: #94a3b8; color: #64748b; }

.rf-grand td { padding-top: 2mm; padding-bottom: 2mm; border-top: 1.4px solid #0f172a; border-bottom: 3.5px double #0f172a;
               font-size: 8.6pt; font-weight: 800; color: #0f172a; }
.rf-none { padding: 6mm 0 !important; color: #64748b; }
.rf-fine { margin-top: 2.5mm; font-size: 6.8pt; color: #64748b; }
.rf-sign { margin-top: 12mm; }
`;


//===============================================================
// Header
//===============================================================

function listHead
(
    data:
        ReferenceSalesPrintData,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const company =
        kit.company;

    const logo =
        kit.logo && kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true)
            ? `<img class="sh-logo" src="${e(kit.logo)}" alt="">`
            : '';

    const address =
        [company?.AddressLine1, company?.AddressLine2]
            .map(part => (part ?? '').trim())
            .filter(part => !!part)
            .join(', ');

    const phones =
        [
            company?.Phone ? `Phone : ${company.Phone}` : '',
            company?.Mobile ? `Mobile : ${company.Mobile}` : ''
        ]
        .filter(part => !!part)
        .join(' · ');

    const legal =
        kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true)
            ? [
                company?.BINNo ? `BIN : ${company.BINNo}` : '',
                company?.TINNo ? `TIN : ${company.TINNo}` : ''
            ]
            .filter(part => !!part)
            .join(' · ')
            : '';

    const lines =
        [address, phones, company?.Email ? `Email : ${company.Email}` : '', legal]
            .filter(part => !!part)
            .map
            (
                (part, index) =>
                    index === 0
                        ? `<span>${e(part)}</span>`
                        : `<span>${part.split(' · ').map(fact => `<em>${e(fact)}</em>`).join('<i> · </i>')}</span>`
            )
            .join('');

    const meta =
        [
            ['Period', data.request.periodLabel || ''],
            ['Referrers', String(data.referrers.length)],
            ['Sales', String(data.sales)],
            ['Total', kit.money(data.total)],
            ['Search', data.request.search || '']
        ]
        .filter(([, value]) => !!value)
        .map(([label, value]) => `<span><i>${e(label)}</i>${e(value)}</span>`)
        .join('');

    return `<div class="sh">
  <div class="sh-card">
    ${logo}
    <div class="sh-co">
      <b>${e(company?.CompanyName ?? '')}</b>
      ${lines}
    </div>
  </div>
  <div class="sh-divider"></div>
  <div class="sh-card">
    <div class="sh-doc">
      <span class="sh-kicker">Enquiry Management</span>
      <b class="sh-title">Reference Sales</b>
      <span class="sh-asof">Invoice dates <b>${e(periodText(data.request, kit))}</b></span>
    </div>
  </div>
</div>
<div class="sh-meta">${meta}</div>`;
}


//===============================================================
// Reference Sales
//===============================================================

function listHtml
(
    data:
        ReferenceSalesPrintData,
    kit:
        PrintKit,
    landscape:
        boolean
):
    string
{
    const e =
        kit.escape;

    // # · Sale No · Date · Customer · Bike · Branch · Amount · Status
    const cols =
        landscape
            ? ['9mm', '48mm', '22mm', '', '46mm', '40mm', '28mm', '24mm']
            : ['7mm', '38mm', '18mm', '', '30mm', '28mm', '23mm', '19mm'];

    const body =
        data.referrers
            .map
            (
                group =>
                {
                    const head =
                        `<tr class="rf-head"><td colspan="8"><b>${e(group.Name)}</b><span>${e([group.Mobile, group.EnquiryNo].filter(x => !!x).join(' · '))}</span><em>${group.Counted} sale${group.Counted === 1 ? '' : 's'}</em></td></tr>`;

                    const rows =
                        group.Sales
                            .map
                            (
                                (s, index) =>
                                {
                                    const out =
                                        s.Status === 'Returned';

                                    return `<tr class="${out ? 'rf-out' : ''}">
  <td class="vd-c">${index + 1}</td>
  <td><div class="rf-main">${e(s.SaleNo)}</div></td>
  <td class="rf-nowrap">${e(kit.date(s.InvoiceDate.substring(0, 10)))}</td>
  <td><div class="rf-main">${e(s.CustomerName)}</div>${s.CustomerPhone ? `<div class="rf-sub">${e(s.CustomerPhone)}</div>` : ''}</td>
  <td>${e(s.BikeName || '-')}</td>
  <td>${e(s.BranchName || '-')}</td>
  <td class="vd-r">${kit.money(s.InvoiceTotal)}</td>
  <td><span class="rf-st rf-st-${e(s.Status.toLowerCase())}">${e(s.Status)}</span></td>
</tr>`;
                                }
                            )
                            .join('');

                    const subtotal =
                        `<tr class="rf-subtotal"><td colspan="6" class="vd-r">${e(group.Name)} · ${group.Counted} sale${group.Counted === 1 ? '' : 's'}</td><td class="vd-r">${kit.money(group.Total)}</td><td></td></tr>`;

                    return head + rows + subtotal;
                }
            )
            .join('');

    const returned =
        data.referrers.some(g => g.Sales.some(s => s.Status === 'Returned'));

    return `<section class="pv-flow${landscape ? ' pv-landscape' : ''}" data-watermark="">
<div class="pv-run-head">
${listHead(data, kit)}
</div>
<div class="pv-body">
<table class="pv-split vd-lines">
  <colgroup>${cols.map(x => x ? `<col style="width:${x}">` : '<col>').join('')}</colgroup>
  <thead><tr>
    <th class="vd-c">#</th>
    <th>Sale No</th>
    <th>Date</th>
    <th>Customer</th>
    <th>Bike</th>
    <th>Branch</th>
    <th class="vd-r">Amount</th>
    <th>Status</th>
  </tr></thead>
  <tbody>${body || '<tr><td colspan="8" class="vd-c rf-none">No referred sale in this period.</td></tr>'}</tbody>
  <tfoot>
    <tr class="rf-grand"><td colspan="6" class="vd-r">Total · ${data.referrers.length} referrer${data.referrers.length === 1 ? '' : 's'} · ${data.sales} sale${data.sales === 1 ? '' : 's'}</td><td class="vd-r">${kit.money(data.total)}</td><td></td></tr>
  </tfoot>
</table>
${returned ? '<div class="rf-fine">A Returned sale is listed but left out of the counts and the totals.</div>' : ''}
<div class="vd-after rf-sign">
${kit.signatures(['Prepared By', 'Authorised By'])}
</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Excel : one row per sale
//===============================================================

function listSheet
(
    data:
        ReferenceSalesPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const bold =
        (text: string): ExcelCell =>
            ({ v:text, s:'bold' });

    let sl = 0;

    return {
        name:'Reference Sales',
        columns:[6, 28, 16, 22, 30, 13, 28, 16, 28, 22, 16, 12],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold('REFERENCE SALES')],
            [bold('Invoice dates'), periodText(data.request, kit), null, bold('Search'), data.request.search || ''],
            [],
            [
                bold('#'),
                bold('Referrer'),
                bold('Referrer Mobile'),
                bold('Referrer Enquiry'),
                bold('Sale No'),
                bold('Date'),
                bold('Customer'),
                bold('Customer Phone'),
                bold('Bike'),
                bold('Branch'),
                bold('Amount'),
                bold('Status')
            ],
            ...data.referrers.flatMap
            (
                group =>
                    group.Sales.map
                    (
                        (s): ExcelCell[] =>
                        [
                            ++sl,
                            group.Name,
                            group.Mobile,
                            group.EnquiryNo,
                            s.SaleNo,
                            kit.date(s.InvoiceDate.substring(0, 10)),
                            s.CustomerName,
                            s.CustomerPhone,
                            s.BikeName,
                            s.BranchName,
                            { v:s.InvoiceTotal, s:'money' },
                            s.Status
                        ]
                    )
            ),
            [],
            [
                null, null, null, null, null, null, null, null, null,
                bold(`Total · ${data.sales} sales`),
                { v:data.total, s:'boldMoney' }
            ]
        ]
    };
}


//===============================================================
// Source
//===============================================================

export const REFERENCE_SALES_PRINT:
    PrintSourceDef<ReferenceSalesPrintData> =
{
    key:REFERENCE_SALES_PRINT_KEY,

    title:'Reference Sales',

    // Portrait / Landscape switch in the viewer
    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<ReferenceSalesPrintData>
    {
        const now =
            new Date();

        const request:
            ReferenceSalesPrintRequest =
            readRequest(id)
            ??
            {
                from:iso(new Date(now.getFullYear(), now.getMonth(), 1)),
                to:iso(now),
                periodLabel:'This Month',
                search:''
            };

        const rows =
            await firstValueFrom(
                injector
                    .get(SalesEnquiriesService)
                    .getReferrerSales(request.from, request.to)
            );

        const referrers =
            groupRows(Array.isArray(rows) ? rows : [])
                .filter(g => matches(g, request.search));

        return {
            request,
            referrers,
            sales:referrers.reduce((t, g) => t + g.Counted, 0),
            total:referrers.reduce((t, g) => t + g.Total, 0)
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
            ReferenceSalesPrintData
    ):
        string
    {
        return data.request.from || data.request.to
            ? `Reference Sales ${data.request.from} to ${data.request.to}`
            : 'Reference Sales';
    },

    documents:
    [
        {
            key:REFERENCE_SALES_DOC_KEY,

            title:'Reference Sales',

            icon:'fas fa-people-arrows',

            render:
                (data: ReferenceSalesPrintData, kit: PrintKit) =>
                    listHtml(data, kit, !!kit.landscape),

            css:
                REFERENCE_SALES_CSS,

            excel:
                (data: ReferenceSalesPrintData, kit: PrintKit) =>
                    listSheet(data, kit)
        }
    ]
};
