//===============================================================
// Service Cafe : the A4 papers (owner 2026-12-23)
//
//   cafe-purchase          Purchase - Cafe
//   cafe-purchase-return   Purchase Return - Cafe
//   cafe-day-end           Day End - Cafe
//
// One paper each, by the document's public id, in the Print
// Engine viewer. Who may open the document may print it. The Cafe
// Sale keeps its own 80 mm slip (cafe-sales/cafe-sale-slip.ts).
//===============================================================

import
{
    Injector
}
from '@angular/core';

import
{
    Router
}
from '@angular/router';

import
{
    firstValueFrom
}
from 'rxjs';

import
{
    PrintKit,
    PrintSourceDef
}
from '../../../shared/print/print.models';

import
{
    CafeService
}
from './cafe.service';


//===============================================================
// Model
//===============================================================

interface CafeColumn
{
    head: string;
    align?: 'right' | 'center';
}

interface CafePaper
{
    title: string;
    numberLabel: string;
    no: string;
    status: string;
    meta: { label: string; value: string }[];
    columns: CafeColumn[];
    rows: string[][];
    // the last row of the table (same cells as a row; '' : empty)
    total: string[];
    // the amount put in words under the table (0 : none)
    amount: number;
    amountLabel: string;
    note: string;
    cancelReason: string;
    signatures: string[];
}

type CafeKey =
    'cafe-purchase' | 'cafe-purchase-return' | 'cafe-day-end';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openCafePrint(router: Router, key: CafeKey, publicId: string): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(['/print-viewer', key, publicId], { queryParams:{ doc:'paper' } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}


//===============================================================
// Helpers
//===============================================================

// 2026-12-20 -> 20-12-2026
const day =
    (value: string | null | undefined): string =>
    {
        const parts = String(value ?? '').slice(0, 10).split('-');

        return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : '';
    };

const money =
    (value: any): string =>
        (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });

const qty =
    (value: any): string =>
        String(Math.round((Number(value) || 0) * 100) / 100);

const sum =
    <T>(rows: T[], pick: (x: T) => number): number =>
        rows.reduce((a, x) => a + (Number(pick(x)) || 0), 0);


//===============================================================
// The paper
//===============================================================

const CAFE_CSS = `
.pv-page-inner { padding: 8mm 10mm 7mm; }
table.cf-lines { width: 100%; border-collapse: collapse; margin-top: 3mm; }
.cf-lines th { font-size: 7pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: left;
               padding: 1.6mm 1.6mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; }
.cf-lines td { padding: 1.6mm 1.6mm; border-bottom: 1px solid #edf1f6; vertical-align: middle; font-size: 8.6pt; }
.cf-lines td small { display: block; font-size: 7pt; color: #64748b; }
.cf-no { width: 9mm; color: #94a3b8; text-align: center !important; }
.cf-right { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cf-center { text-align: center !important; white-space: nowrap; }
.cf-lines tr.cf-total td { border-top: 1.2px solid #0f172a; border-bottom: 1.2px solid #0f172a; font-weight: 700; color: #0f172a; background: #f8fafc; }
.cf-words { margin-top: 2.5mm; font-size: 8.4pt; color: #334155; }
.cf-words b { color: #0f172a; }
.cf-note { margin-top: 2mm; font-size: 8pt; color: #475569; }
.cf-cancel { margin-top: 2.5mm; padding: 1.6mm 2.4mm; border: 1px solid #fecaca; border-radius: 1.5mm; background: #fff7f7; font-size: 8pt; color: #991b1b; }
.cf-sign { margin-top: 16mm; }
`;

function cafeHtml(paper: CafePaper, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const cls =
        (c: CafeColumn): string => c.align === 'right' ? 'cf-right' : c.align === 'center' ? 'cf-center' : '';

    // a cell "name||small" puts the second part on a small line
    const cell =
        (value: string): string =>
        {
            const parts = String(value ?? '').split('||');

            return `${e(parts[0])}${parts[1] ? `<small>${e(parts[1])}</small>` : ''}`;
        };

    const body =
        paper.rows
            .map((row, n) => `<tr><td class="cf-no">${n + 1}</td>${paper.columns.map((c, i) => `<td class="${cls(c)}">${cell(row[i])}</td>`).join('')}</tr>`)
            .join('');

    const total =
        paper.total.length === 0
            ? ''
            : `<tr class="cf-total"><td></td>${paper.columns.map((c, i) => `<td class="${cls(c)}">${e(paper.total[i] ?? '')}</td>`).join('')}</tr>`;

    return `<section class="pv-flow" data-watermark="${paper.status === 'Cancelled' ? 'CANCELLED' : paper.status === 'Draft' ? 'DRAFT' : ''}">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:paper.title.toUpperCase(),
        numberLabel:paper.numberLabel,
        number:paper.no,
        meta:paper.meta,
        status:paper.status,
        qr:[paper.title, paper.no, ...paper.meta.slice(0, 2).map(x => x.value)].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<table class="pv-split cf-lines">
  <thead><tr><th class="cf-no">#</th>${paper.columns.map(c => `<th class="${cls(c)}">${e(c.head)}</th>`).join('')}</tr></thead>
  <tbody>${body}${total}</tbody>
</table>
${paper.amount > 0 ? `<div class="cf-words">${e(paper.amountLabel)} in words : <b>${e(kit.words(paper.amount))}</b></div>` : ''}
${paper.note ? `<div class="cf-note">Remarks : ${e(paper.note)}</div>` : ''}
${paper.status === 'Cancelled' && paper.cancelReason ? `<div class="cf-cancel">Cancelled : ${e(paper.cancelReason)}</div>` : ''}
${(kit.toggles?.['signatures'] ?? true) ? `<div class="cf-sign">${kit.signatures(paper.signatures)}</div>` : ''}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// The three documents
//===============================================================

async function purchasePaper(cafe: CafeService, id: string): Promise<CafePaper>
{
    const x = await firstValueFrom(cafe.getPurchase(id));

    const lines = x.Lines ?? [];

    return {
        title:'Purchase - Cafe',
        numberLabel:'Purchase No',
        no:x.PurchaseNo,
        status:x.Status,
        meta:
        [
            { label:'Date', value:day(x.PurchaseDate) },
            { label:'Service Center', value:x.BranchName },
            { label:'Supplier', value:x.SupplierName },
            { label:'Supplier Invoice', value:x.SupplierInvoiceNo || '-' }
        ],
        columns:
        [
            { head:'Item' },
            { head:'Unit', align:'center' },
            { head:'Quantity', align:'right' },
            { head:'Unit Cost', align:'right' },
            { head:'Amount', align:'right' }
        ],
        rows:lines.map(l => [`${l.ItemName}||${l.ItemCode}`, l.UnitName, qty(l.Quantity), money(l.UnitCost), money(l.Amount)]),
        total:['Total', '', qty(sum(lines, l => l.Quantity)), '', money(x.TotalAmount)],
        amount:Number(x.TotalAmount) || 0,
        amountLabel:'Purchase total',
        note:x.Remarks ?? '',
        cancelReason:x.CancelReason ?? '',
        signatures:['Prepared By', 'Received By', 'Approved By']
    };
}

async function returnPaper(cafe: CafeService, id: string): Promise<CafePaper>
{
    const x = await firstValueFrom(cafe.getPurchaseReturn(id));

    const lines = x.Lines ?? [];

    return {
        title:'Purchase Return - Cafe',
        numberLabel:'Return No',
        no:x.ReturnNo,
        status:x.Status,
        meta:
        [
            { label:'Date', value:day(x.ReturnDate) },
            { label:'Service Center', value:x.BranchName },
            { label:'Supplier', value:x.SupplierName },
            { label:'Against Purchase', value:x.PurchaseNo }
        ],
        columns:
        [
            { head:'Item' },
            { head:'Unit', align:'center' },
            { head:'Return Qty', align:'right' },
            { head:'Unit Cost', align:'right' },
            { head:'Amount', align:'right' }
        ],
        rows:lines.map(l => [`${l.ItemName}||${l.ItemCode}`, l.UnitName, qty(l.Quantity), money(l.UnitCost), money(l.Amount)]),
        total:['Total', '', qty(sum(lines, l => l.Quantity)), '', money(x.TotalAmount)],
        amount:Number(x.TotalAmount) || 0,
        amountLabel:'Return total',
        note:x.Remarks ?? '',
        cancelReason:x.CancelReason ?? '',
        signatures:['Prepared By', 'Supplier', 'Approved By']
    };
}

async function dayEndPaper(cafe: CafeService, id: string): Promise<CafePaper>
{
    const x = await firstValueFrom(cafe.getDayEnd(id));

    const lines = x.Lines ?? [];

    return {
        title:'Day End - Cafe',
        numberLabel:'Day End No',
        no:x.DayEndNo,
        status:x.Status,
        meta:
        [
            { label:'Date', value:day(x.DayEndDate) },
            { label:'Service Center', value:x.BranchName },
            { label:'Disposed', value:money(x.DisposeAmount) },
            { label:'Returned', value:money(x.ReturnAmount) }
        ],
        columns:
        [
            { head:'Item' },
            { head:'Unit', align:'center' },
            { head:'Dispose Qty', align:'right' },
            { head:'Dispose Amount', align:'right' },
            { head:'Return Qty', align:'right' },
            { head:'Return Amount', align:'right' },
            { head:'Returned To' }
        ],
        rows:
            lines.map(l =>
            [
                `${l.ItemName}||${l.ItemCode}`,
                l.UnitName,
                Number(l.DisposeQuantity) > 0 ? qty(l.DisposeQuantity) : '-',
                Number(l.DisposeAmount) > 0 ? money(l.DisposeAmount) : '-',
                Number(l.ReturnQuantity) > 0 ? qty(l.ReturnQuantity) : '-',
                Number(l.ReturnAmount) > 0 ? money(l.ReturnAmount) : '-',
                l.ReturnedTo ?? ''
            ]),
        total:
        [
            'Total',
            '',
            qty(sum(lines, l => l.DisposeQuantity)),
            money(x.DisposeAmount),
            qty(sum(lines, l => l.ReturnQuantity)),
            money(x.ReturnAmount),
            ''
        ],
        amount:0,
        amountLabel:'',
        note:x.Remarks ?? '',
        cancelReason:x.CancelReason ?? '',
        signatures:['Prepared By', 'Checked By', 'Approved By']
    };
}

function source(key: CafeKey, title: string, load: (cafe: CafeService, id: string) => Promise<CafePaper>): PrintSourceDef<CafePaper | null>
{
    return {
        key,
        title,
        canRotate:true,

        async load(injector: Injector, id: number | string): Promise<CafePaper | null>
        {
            try
            {
                return await load(injector.get(CafeService), String(id));
            }
            catch
            {
                return null;
            }
        },

        denyReason(data: CafePaper | null): string
        {
            return !data
                ? 'The document could not be loaded.'
                : data.rows.length === 0
                    ? 'There is nothing to print.'
                    : '';
        },

        fileName(data: CafePaper | null): string
        {
            return `${data?.title ?? title} ${data?.no ?? ''}`.trim();
        },

        documents:
        [
            {
                key:'paper',
                title,
                icon:'fas fa-mug-hot',
                toggles:
                [
                    { key:'signatures', label:'Signature Lines', on:true }
                ],
                render:
                    (data: CafePaper | null, kit: PrintKit) =>
                        data ? cafeHtml(data, kit) : '',
                css:CAFE_CSS
            }
        ]
    };
}

export const CAFE_PURCHASE_PRINT =
    source('cafe-purchase', 'Purchase - Cafe', purchasePaper);

export const CAFE_PURCHASE_RETURN_PRINT =
    source('cafe-purchase-return', 'Purchase Return - Cafe', returnPaper);

export const CAFE_DAY_END_PRINT =
    source('cafe-day-end', 'Day End - Cafe', dayEndPaper);
