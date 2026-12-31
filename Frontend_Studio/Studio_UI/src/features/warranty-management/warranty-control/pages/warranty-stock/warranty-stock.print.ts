//===============================================================
// Warranty Stock : print source (Print Engine; owner 2026-12-31)
//
//   /print-viewer/warranty-stock/<tab>~<filter>~<from>~<to>~<search text>?doc=list
//
//   tab     received / defective / transit / register
//   filter  defective : In Custody / Dispatched / Destroyed / ''
//           register  : the status, '' = all
//   from,to register only (yyyy-MM-dd)
//
// Read from the same lists as the page, so the paper shows what
// the page shows (every row, not only the page on the screen).
//===============================================================

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injector } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { PrintKit, PrintSourceDef } from '../../../../../shared/print/print.models';
import { wsDay } from '../../../../service-operations/shared/ws.models';


export const WARRANTY_STOCK_PRINT_KEY =
    'warranty-stock';

const TAB_TITLES: Record<string, string> =
{
    received:'Warranty Parts in Hand',
    defective:'Defective Parts',
    transit:'Warranty Parts in Transit',
    register:'Warranty Parts Record',
    missing:'Bikes With Part Missing'
};

interface StockColumn
{
    header: string;
    right?: boolean;
    main(x: any): string;
    small?(x: any): string;
}

interface StockPaper
{
    tab: string;
    title: string;
    filter: string;
    from: string;
    to: string;
    text: string;
    rows: any[];
    columns: StockColumn[];
    total: number;
    hasValue: boolean;
}

const money =
    (n: number): string => Number(n || 0).toLocaleString('en-US');

const qty =
    (x: any): string => `${x.quantity} ${x.unit ?? ''}`.trim();

const bike =
    (x: any): string => `${x.brandName ?? ''} ${x.modelName ?? ''}`.trim();

const PART: StockColumn = { header:'Part', main:x => x.partName, small:x => x.partNumber };
const QTY: StockColumn = { header:'Qty', main:qty };
const CLAIM: StockColumn = { header:'Claim No', main:x => x.claimNo, small:x => x.manufacturerRef ? `Ref ${x.manufacturerRef}` : '' };
const CUSTOMER: StockColumn = { header:'Customer', main:x => x.customerName, small:x => x.customerPhone };
const BIKE: StockColumn = { header:'Bike', main:bike, small:x => x.chassisNo };

function columnsOf(tab: string): StockColumn[]
{
    switch (tab)
    {
        case 'defective':
            return [
                PART, QTY, CLAIM, CUSTOMER, BIKE,
                { header:'In Custody From', main:x => wsDay(x.defectiveDate), small:x => x.branchName },
                { header:'Returned / Destroyed', main:x => x.disposeDate ? wsDay(x.disposeDate) : 'Still with us', small:x => [x.disposeRef ? `Ref ${x.disposeRef}` : '', x.disposeNote].filter(v => v).join(' : ') },
                { header:'Status', main:x => x.status === 'Dispatched' ? 'Returned' : x.status }
            ];

        case 'transit':
            return [
                PART, QTY, CLAIM, CUSTOMER, BIKE,
                { header:'Due Since', main:x => wsDay(x.dueFrom), small:x => x.days > 0 ? `${x.days} day(s)` : 'Today' },
                { header:'Status', main:x => String(x.kind).startsWith('Bike Part Due') ? 'Bike Part Due' : x.kind, small:x => x.kind === 'Stock Due' ? `Given from our stock ${x.issueNo}` : String(x.kind).startsWith('Bike Part Due') ? 'Taken from ' + String(x.kind).replace(/^Bike Part Due \(|\)$/g, '') : 'Customer is waiting' },
                { header:'Value', right:true, main:x => x.value > 0 ? money(x.value) + (x.estimated ? ' (est.)' : '') : '-' }
            ];

        case 'missing':
            return [
                { header:'Bike With Part Missing', main:x => x.donorChassisNo, small:x => String(x.donorModelName ?? '').replace('Motor Bikes - ', '') },
                PART, QTY,
                { header:'Part Went On', main:x => x.givenToChassisNo, small:x => x.givenToModelName },
                CLAIM,
                { header:'Missing Since', main:x => wsDay(x.takenDate), small:x => x.days > 0 ? `${x.days} day(s)` : 'Today' },
                { header:'Bike Is', main:x => x.donorStatus, small:x => x.branchName }
            ];

        case 'register':
            return [
                PART, QTY, CLAIM, CUSTOMER, BIKE,
                { header:'Approved', main:x => wsDay(x.approvedDate), small:x => x.action },
                { header:'Received', main:x => x.receivedDate ? wsDay(x.receivedDate) : '-', small:x => x.receivedRef ? `Ref ${x.receivedRef}` : '' },
                { header:'Fitted / Done', main:x => x.doneDate ? wsDay(x.doneDate) : '-', small:x => [x.issueNo, x.receiptNo].filter(v => v).join(', ') },
                { header:'Status', main:x => x.status, small:x => x.statusNote },
                { header:'Value', right:true, main:x => x.value > 0 ? money(x.value) : '-' }
            ];

        default:
            return [
                PART, QTY, CLAIM, CUSTOMER, BIKE,
                { header:'Received', main:x => wsDay(x.receivedDate), small:x => (x.receivedRef ? `Ref ${x.receivedRef} : ` : '') + (x.days > 0 ? `${x.days} day(s) with us` : 'Today') },
                { header:'Branch', main:x => x.branchName }
            ];
    }
}

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openWarrantyStockPrint(router: Router, tab: string, filter: string, from: string, to: string, text: string): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', WARRANTY_STOCK_PRINT_KEY, `${tab}~${filter ?? ''}~${from ?? ''}~${to ?? ''}~${text ?? ''}`],
                { queryParams:{ doc:'list' } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}


//===============================================================
// The paper
//===============================================================

const STOCK_CSS = `
.pv-page-inner { padding: 7mm 9mm 6mm; }
table.wk-lines { width: 100%; border-collapse: collapse; margin-top: 2mm; }
.wk-lines th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: left;
               padding: 1.3mm 1.2mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; }
.wk-lines td { padding: 1.2mm 1.2mm; border-bottom: 1px solid #edf1f6; vertical-align: top; font-size: 7.6pt; overflow-wrap: anywhere; }
.wk-lines td small { display: block; font-size: 6.4pt; color: #64748b; }
.wk-no { width: 7mm; color: #94a3b8; text-align: center !important; }
.wk-right { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.wk-total td { font-weight: 700; border-top: 1px solid #0f172a; border-bottom: 0; }
.wk-sign { margin-top: 12mm; }
`;

function stockHtml(paper: StockPaper, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const body =
        paper.rows
            .map((row, n) =>
                `<tr><td class="wk-no">${n + 1}</td>${
                    paper.columns.map(c =>
                    {
                        const small = c.small ? c.small(row) : '';

                        return `<td class="${c.right ? 'wk-right' : ''}">${e(c.main(row) ?? '')}${small ? `<small>${e(small)}</small>` : ''}</td>`;
                    }).join('')
                }</tr>`)
            .join('');

    const total =
        paper.hasValue
            ? `<tr class="wk-total"><td></td><td colspan="${paper.columns.length - 1}">Total</td><td class="wk-right">${e(money(paper.total))}</td></tr>`
            : '';

    const range =
        paper.tab === 'register' && !paper.text
            ? `${wsDay(paper.from)} to ${wsDay(paper.to)}`
            : '';

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:`WARRANTY STOCK : ${paper.title.toUpperCase()}`,
        numberLabel:'Printed',
        number:kit.now(),
        meta:
        [
            ...(range ? [{ label:'Approved', value:range }] : []),
            ...(paper.filter ? [{ label:'Status', value:paper.filter === 'Dispatched' ? 'Returned' : paper.filter }] : []),
            { label:'Rows', value:String(paper.rows.length) },
            ...(paper.hasValue ? [{ label:'Value', value:money(paper.total) }] : []),
            ...(paper.text ? [{ label:'Search', value:paper.text }] : [])
        ],
        qr:['Warranty Stock', paper.title, range, `${paper.rows.length} row(s)`].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<table class="pv-split wk-lines">
  <thead><tr><th class="wk-no">#</th>${paper.columns.map(c => `<th class="${c.right ? 'wk-right' : ''}">${e(c.header)}</th>`).join('')}</tr></thead>
  <tbody>${body}${total}</tbody>
</table>
${(kit.toggles?.['signatures'] ?? true) ? `<div class="wk-sign">${kit.signatures(['Prepared By', 'Store', 'Approved By'])}</div>` : ''}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const WARRANTY_STOCK_PRINT:
    PrintSourceDef<StockPaper | null> =
{
    key:WARRANTY_STOCK_PRINT_KEY,

    title:'Warranty Stock',

    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<StockPaper | null>
    {
        try
        {
            const parts = String(id).split('~');

            const tab = TAB_TITLES[parts[0] ?? ''] ? parts[0] : 'received';

            const filter = parts[1] ?? '';

            const from = parts[2] ?? '';

            const to = parts[3] ?? '';

            // the search text may hold a ~ of its own
            const text = parts.slice(4).join('~').trim();

            const api = `${environment.apiUrl}/warranty-management/warranty-control/warranty-stock`;

            let params = new HttpParams();

            if (tab === 'register')
            {
                params = text ? params.set('find', text) : params.set('from', from).set('to', to);
            }

            let rows =
                (await firstValueFrom(injector.get(HttpClient).get<any[]>(`${api}/${tab}`, { params }))) ?? [];

            const find = text.toLowerCase();

            // the search looks in every status, as on the page
            if (filter && !find)
            {
                rows = rows.filter(x => x.status === filter);
            }

            if (find && tab !== 'register')
            {
                rows =
                    rows.filter(x =>
                        [x.claimNo, x.customerName, x.customerPhone, x.brandName, x.modelName, x.chassisNo, x.partName, x.partNumber, x.manufacturerRef, x.disposeRef, x.branchName, x.donorChassisNo, x.donorModelName, x.givenToChassisNo]
                            .some(v => String(v ?? '').toLowerCase().includes(find)));
            }

            const hasValue = tab === 'transit' || tab === 'register';

            return {
                tab,
                title:TAB_TITLES[tab],
                filter,
                from,
                to,
                text,
                rows,
                columns:columnsOf(tab),
                total:hasValue ? rows.reduce((sum, x) => sum + Number(x.value || 0), 0) : 0,
                hasValue
            };
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: StockPaper | null): string
    {
        return !data
            ? 'The list could not be loaded.'
            : data.rows.length === 0
                ? 'There is nothing to print.'
                : '';
    },

    fileName(data: StockPaper | null): string
    {
        return `Warranty Stock ${data?.title ?? ''}`.trim();
    },

    documents:
    [
        {
            key:'list',
            title:'List',
            icon:'fas fa-boxes-stacked',
            toggles:
            [
                { key:'signatures', label:'Signature Lines', on:true }
            ],
            render:
                (data: StockPaper | null, kit: PrintKit) =>
                    data ? stockHtml(data, kit) : '',
            css:STOCK_CSS
        }
    ]
};
