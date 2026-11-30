//===============================================================
// Daily statements : print sources (Print Engine)
//
//   /print-viewer/daily-collection/<token>?doc=daily-collection
//   /print-viewer/invoice-profit/<token>?doc=invoice-profit
//
// The page saves its filter under the token; the viewer loads the
// figures again. Excel : the viewer's Excel button. Header,
// styles and helpers are shared with the Profit & Loss print.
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
    faPct,
    isZero,
    toIsoDate
}
from '../models/final-accounts.model';

import
{
    DAILY_COLLECTION_PRINT_KEY,
    DC_MODES,
    DailyCollection,
    DailyPrintRequest,
    DcDay,
    DcRow,
    DcTotals,
    INVOICE_PROFIT_PRINT_KEY,
    IP_TABS,
    InvoiceProfit,
    IpDay,
    IpTotals,
    buildDcDays,
    buildDcTotals,
    buildIpDays,
    dcLineName,
    dcRowsShown,
    ipCheck,
    ipMargin,
    ipRowsShown
}
from '../models/daily-statements.model';

import
{
    DailyStatementsService
}
from '../services/daily-statements.service';

import
{
    FINAL_ACCOUNTS_PRINT_CSS,
    amountOf,
    head,
    readRequest,
    saveRequest
}
from './final-accounts.print';


//===============================================================
// Requests saved by the pages
//===============================================================

const STORAGE_PREFIX =
    'appcore.daily-print.';

export function saveDailyPrintRequest
(
    key:
        string,
    request:
        DailyPrintRequest
):
    number
{
    return saveRequest(`${STORAGE_PREFIX}${key}.`, request);
}

function requestOf
(
    key:
        string,
    id:
        number | string
):
    DailyPrintRequest
{
    const today =
        toIsoDate(new Date());

    return readRequest<DailyPrintRequest>(`${STORAGE_PREFIX}${key}.`, Number(id))
        ??
        {
            from:today,
            to:today,
            branchId:0,
            showCancelled:false,
            search:'',
            collectedBy:null,
            line:'',
            withDetail:false,
            tab:'mb',
            salesPerson:''
        };
}

const DAILY_PRINT_CSS =
    FINAL_ACCOUNTS_PRINT_CSS + `
.dc-neg { color: #b42318; }
.dc-net { background: #f7faff; font-weight: 700; }
.dc-day td { font-weight: 700; color: #0b2a5b; background: #f5f8fd; }
.dc-sub { display: block; font-size: 6.4pt; color: #64748b; }
.dc-det td { font-size: 7pt; }
.dc-det td:first-child { padding-left: 5mm; }
.dc-tot td { padding-top: 1.6mm; padding-bottom: 1.6mm; border-top: 1.2px solid #0f172a; border-bottom: 1.2px solid #0f172a; background: #f3f7ff; font-size: 8.2pt; font-weight: 800; color: #0b2a5b; }
.dc-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3mm; margin-top: 4mm; break-inside: avoid; }
.dc-grid > div { border: 1px solid #dbe3ef; border-radius: 1.6mm; padding: 1.6mm 2.4mm; }
.dc-grid b { display: block; margin-bottom: 1mm; font-size: 6.4pt; letter-spacing: 0.6pt; text-transform: uppercase; color: #1e3a8a; }
.dc-grid span { display: flex; justify-content: space-between; gap: 2mm; font-size: 7pt; }
.ip-dayhead td { background: #e9f0fb; font-weight: 800; color: #0b2a5b; text-transform: uppercase; letter-spacing: 0.4pt; font-size: 7pt; }
.ip-daytot td { background: #f8fafd; font-weight: 700; color: #1e3a8a; }
.ip-ret td { background: #fff7f7; }
.ip-flat { table-layout: fixed; width: 100%; }
.ip-flat th { white-space: normal; line-height: 1.2; vertical-align: bottom; letter-spacing: 0; overflow-wrap: normal !important; }
.ip-flat th, .ip-flat td { padding-left: 1.2mm; padding-right: 1.2mm; overflow-wrap: anywhere; }
.ip-flat td.fa-r { white-space: nowrap; overflow-wrap: normal; }
.ip-flat td.fa-r .dc-sub { white-space: normal; }
.ip-tight td { font-size: 6.6pt; }
.ip-tight td b { font-size: 6.6pt; }
`;

function shell
(
    kit:
        PrintKit,
    landscape:
        boolean,
    header:
        string,
    body:
        string
):
    string
{
    const e =
        kit.escape;

    return `<section class="pv-flow${landscape ? ' pv-landscape' : ''}" data-watermark="">
<div class="pv-run-head">
${header}
</div>
<div class="pv-body">
${body}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

function periodOf
(
    kit:
        PrintKit,
    from:
        string,
    to:
        string
):
    string
{
    return from === to
        ? kit.date(from)
        : `${kit.date(from)} – ${kit.date(to)}`;
}

function bold
(
    text:
        string
):
    ExcelCell
{
    return { v:text, s:'bold' };
}

function money
(
    value:
        number,
    strong = false
):
    ExcelCell
{
    return isZero(value) && !strong
        ? null
        : { v:value, s:strong ? 'boldMoney' : 'money' };
}


//===============================================================
// Daily Collection
//===============================================================

export interface DailyCollectionPrintData
{
    request:DailyPrintRequest;
    report:DailyCollection;
    rows:DcRow[];
    days:DcDay[];
    total:DcDay;
    totals:DcTotals;
}

export const DAILY_COLLECTION_PRINT:
    PrintSourceDef<DailyCollectionPrintData> =
{
    key:DAILY_COLLECTION_PRINT_KEY,

    title:'Daily Collection Statement',

    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<DailyCollectionPrintData>
    {
        const request =
            requestOf(DAILY_COLLECTION_PRINT_KEY, id);

        const report =
            await firstValueFrom(
                injector.get(DailyStatementsService).getDailyCollection(request));

        const rows =
            dcRowsShown(
                report,
                {
                    collectedBy:request.collectedBy ?? null,
                    line:request.line ?? '',
                    search:request.search ?? ''
                });

        const built =
            buildDcDays(rows);

        return {
            request,
            report,
            rows,
            days:built.days,
            total:built.total,
            totals:buildDcTotals(rows)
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
            DailyCollectionPrintData
    ):
        string
    {
        return `Daily Collection - ${data.report.From} to ${data.report.To}`;
    },

    documents:
    [
        {
            key:'daily-collection',
            title:'Daily Collection Statement',
            icon:'fas fa-cash-register',
            // Signature lines : only on the printed copy, a switch in the viewer (2026-11-16)
            toggles:
            [
                { key:'signatures', label:'Signature lines', on:false }
            ],
            render:
                (data: DailyCollectionPrintData, kit: PrintKit) =>
                    withSignatures(dailyCollectionHtml(data, kit, !!kit.landscape), kit),
            css:
                DAILY_PRINT_CSS,
            excel:
                (data: DailyCollectionPrintData, kit: PrintKit) =>
                    dailyCollectionSheet(data, kit)
        }
    ]
};

function dailyCollectionHtml
(
    data:
        DailyCollectionPrintData,
    kit:
        PrintKit,
    landscape:
        boolean
):
    string
{
    const e =
        kit.escape;

    const r =
        data.report;

    const t =
        data.total;

    const period =
        periodOf(kit, r.From, r.To);

    const collector =
        data.request.collectedBy === null || data.request.collectedBy === undefined
            ? ''
            : r.Users.find(x => x.Id === data.request.collectedBy)?.Name ?? '';

    const header =
        head(
            kit,
            'Daily Collection Statement',
            'Period',
            period,
            r.BranchName,
            [
                ['Branch', r.BranchName],
                ['Collected by', collector],
                ['Business line', data.request.line ? dcLineName(data.request.line) : ''],
                ['Cancelled', r.ShowCancelled ? 'Shown' : ''],
                ['Search', data.request.search ?? '']
            ]);

    const cells =
        (day: DcDay, strong: boolean) =>
            `<td class="fa-r fa-rule">${e(amountOf(kit, day.cash, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, day.bank, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, day.mfs, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, day.pos, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, day.emi, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, day.collections, strong))}</td>`
            + `<td class="fa-r fa-rule dc-neg">${e(amountOf(kit, day.refunds, strong))}</td>`
            + `<td class="fa-r fa-rule dc-net">${e(amountOf(kit, day.net, true))}</td>`;

    const detail =
        (row: DcRow) =>
            `<tr class="dc-det"><td colspan="6">${e(row.Time)} · <b>${e(row.DocumentNo)}</b> ${e(row.DocumentType)} · ${e(row.Customer || '—')} · ${e(row.Accounts)} · ${e(row.CollectedBy)}</td>`
            + `<td class="fa-r fa-rule" colspan="2">${e(dcLineName(row.Line))}</td>`
            + `<td class="fa-r fa-rule${row.IsRefund ? ' dc-neg' : ''}">${e(amountOf(kit, row.Total, true))}</td></tr>`;

    const body =
        data.days
            .map
            (
                day =>
                    `<tr class="dc-day"><td>${e(kit.date(day.date))} <span class="dc-sub">${day.count} receipt${day.count === 1 ? '' : 's'}</span></td>${cells(day, false)}</tr>`
                    + (data.request.withDetail ? day.rows.map(detail).join('') : '')
            )
            .join('');

    const block =
        (title: string, items: { name:string; amount:number; count:number }[]) =>
            `<div><b>${e(title)}</b>${items.map(x => `<span><i>${e(x.name)} (${x.count})</i><i class="${x.amount < 0 ? 'dc-neg' : ''}">${e(amountOf(kit, x.amount, true))}</i></span>`).join('') || '<span>Nothing</span>'}</div>`;

    const content =
        `<div class="fa-band">
  <div><span>Collected</span><b>${e(amountOf(kit, t.collections, true))}</b></div>
  <div><span>Refunds</span><b>${e(amountOf(kit, t.refunds, true))}</b></div>
  <div class="ok"><span>Net collection</span><b>${e(amountOf(kit, t.net, true))}</b></div>
</div>
<table class="pv-split fa-lines">
  <colgroup><col style="width:${landscape ? '44mm' : '30mm'}">${Array(8).fill('<col>').join('')}</colgroup>
  <thead><tr><th>Day</th>${DC_MODES.map(m => `<th class="fa-r fa-rule">${e(m.label)}</th>`).join('')}<th class="fa-r fa-rule">Collected</th><th class="fa-r fa-rule">Refunds</th><th class="fa-r fa-rule">Net</th></tr></thead>
  <tbody>${body || '<tr><td colspan="9" class="fa-none">No money came in during this period.</td></tr>'}</tbody>
  <tfoot><tr class="dc-tot"><td>Total</td>${cells(t, true)}</tr></tfoot>
</table>
<div class="dc-grid">
${block('By mode', data.totals.modes)}
${block('By business line', data.totals.lines)}
${block('By document', data.totals.documents)}
${block('By collector', data.totals.collectors)}
</div>
${r.Message ? `<div class="fa-fine">${e(r.Message)}</div>` : ''}`;

    return shell(kit, landscape, header, content);
}

function dailyCollectionSheet
(
    data:
        DailyCollectionPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const r =
        data.report;

    const rows:
        ExcelCell[][] =
        data.rows.map
        (
            x =>
                [
                    kit.date(x.Date),
                    x.Time,
                    x.DocumentNo,
                    x.DocumentType,
                    x.VoucherNo,
                    x.Customer,
                    dcLineName(x.Line),
                    x.Accounts,
                    x.CollectedBy,
                    money(x.Cash),
                    money(x.Bank),
                    money(x.Mfs),
                    money(x.Pos),
                    money(x.Emi),
                    money(x.Total, true),
                    x.IsRefund ? 'Refund' : ''
                ]
        );

    const t =
        data.total;

    return {
        name:'Daily Collection',
        columns:[14, 8, 26, 20, 26, 32, 18, 32, 20, 14, 14, 14, 14, 14, 16, 10],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold('DAILY COLLECTION STATEMENT')],
            [bold('Period'), `${kit.date(r.From)} - ${kit.date(r.To)}`, bold('Branch'), r.BranchName],
            [],
            [bold('Date'), bold('Time'), bold('Document'), bold('Kind'), bold('Voucher'), bold('Customer / from'), bold('Line'), bold('Accounts'), bold('Collected by'), bold('Cash'), bold('Bank'), bold('MFS'), bold('POS'), bold('EMI'), bold('Total'), bold('')],
            ...rows,
            [bold('Total'), null, null, null, null, null, null, null, null, money(t.cash, true), money(t.bank, true), money(t.mfs, true), money(t.pos, true), money(t.emi, true), money(t.net, true), null]
        ]
    };
}


//===============================================================
// Invoice-wise Daily Profit & Loss
//===============================================================

export interface InvoiceProfitPrintData
{
    request:DailyPrintRequest;
    report:InvoiceProfit;
    days:IpDay[];
    total:IpTotals;
}

export const INVOICE_PROFIT_PRINT:
    PrintSourceDef<InvoiceProfitPrintData> =
{
    key:INVOICE_PROFIT_PRINT_KEY,

    title:'Invoice-wise Profit & Loss',

    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<InvoiceProfitPrintData>
    {
        const request =
            requestOf(INVOICE_PROFIT_PRINT_KEY, id);

        const report =
            await firstValueFrom(
                injector.get(DailyStatementsService).getInvoiceProfit(request));

        const built =
            buildIpDays(
                ipRowsShown(
                    report,
                    {
                        line:request.tab ?? 'mb',
                        salesPerson:request.salesPerson ?? '',
                        search:request.search ?? ''
                    }));

        return {
            request,
            report,
            days:built.days,
            total:built.total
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
            InvoiceProfitPrintData
    ):
        string
    {
        return `Invoice Profit ${(data.request.tab ?? 'mb').toUpperCase()} - ${data.report.From} to ${data.report.To}`;
    },

    documents:
    [
        {
            key:'invoice-profit',
            title:'Invoice-wise Profit & Loss',
            icon:'fas fa-file-invoice-dollar',
            // Signature lines : only on the printed copy, a switch in the viewer (2026-11-16)
            toggles:
            [
                { key:'signatures', label:'Signature lines', on:false }
            ],
            render:
                (data: InvoiceProfitPrintData, kit: PrintKit) =>
                    withSignatures(invoiceProfitHtml(data, kit, !!kit.landscape), kit),
            css:
                DAILY_PRINT_CSS,
            excel:
                (data: InvoiceProfitPrintData, kit: PrintKit) =>
                    invoiceProfitSheet(data, kit)
        }
    ]
};

function tabLabel
(
    request:
        DailyPrintRequest
):
    string
{
    return request.tab === 'all'
        ? 'All Lines'
        : IP_TABS.find(x => x.key === (request.tab ?? 'mb'))?.label ?? '';
}

function invoiceProfitHtml
(
    data:
        InvoiceProfitPrintData,
    kit:
        PrintKit,
    landscape:
        boolean
):
    string
{
    const e =
        kit.escape;

    const r =
        data.report;

    const t =
        data.total;

    const period =
        periodOf(kit, r.From, r.To);

    const qty =
        (value: number) =>
            (Number(value) || 0).toLocaleString('en-US', { maximumFractionDigits:2 });

    const header =
        head(
            kit,
            `Invoice-wise Profit & Loss · ${tabLabel(data.request)}`,
            'Period',
            period,
            r.BranchName,
            [
                ['Branch', r.BranchName],
                ['Line', tabLabel(data.request)],
                ['Sales person', data.request.salesPerson ?? ''],
                ['Cancelled', r.ShowCancelled ? 'Shown' : ''],
                ['Search', data.request.search ?? '']
            ]);

    const figures =
        (x: { quantity:number; price:number; claim:number; vat:number; sales:number; discount:number; other:number; netSales:number; cost:number; profit:number }, strong: boolean, tip = '') =>
            `<td class="fa-r fa-rule">${e(qty(x.quantity))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, x.price, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, x.claim, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, x.vat, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, x.sales, strong))}</td>`
            + `<td class="fa-r fa-rule">${e(amountOf(kit, x.cost, strong))}</td>`
            + `<td class="fa-r fa-rule">${x.sales || x.cost ? e(amountOf(kit, x.sales - x.cost, true)) : ''}</td>`
            + `<td class="fa-r fa-rule dc-neg">${e(amountOf(kit, x.discount, strong))}${tip ? `<span class="dc-sub">${e(tip)}</span>` : ''}${x.other ? `<span class="dc-sub">Other income ${e(amountOf(kit, x.other, false))}</span>` : ''}</td>`
            + `<td class="fa-r fa-rule dc-net${x.profit < 0 ? ' dc-neg' : ''}">${e(amountOf(kit, x.profit, true))}</td>`
            + `<td class="fa-r fa-rule">${e(faPct(ipMargin(x.profit, x.sales ? x.netSales : 0)))}</td>`;

    // The company's own discounts of the document, short (the
    // screen shows them as a tooltip)
    const discountNote =
        (row: InvoiceProfitPrintData['days'][number]['rows'][number]): string =>
            [
                ['Campaign', row.DiscCampaign],
                ['Membership', row.DiscMembership],
                ['Special', row.DiscSpecial],
                ['Line', row.DiscLine],
                ['Fraction', row.DiscFraction],
                ['Gift', row.Gift]
            ]
                .filter(x => !!x[1])
                .map(x => `${x[0]} ${amountOf(kit, x[1] as number, false)}`)
                .join(' · ');

    const body =
        data.days
            .map
            (
                day =>
                    `<tr class="ip-dayhead"><td colspan="11">${e(kit.date(day.date))}</td></tr>`
                    + day.rows
                        .map
                        (
                            row =>
                                `<tr class="${row.Kind === 'return' ? 'ip-ret' : ''}"><td><b>${e(row.DocumentNo)}</b>${row.Kind === 'return' ? `<span class="dc-sub">Return of ${e(row.InvoiceNo || '—')}</span>` : ''}`
                                + `<span class="dc-sub">${e([row.Customer || '—', row.SalesPerson].filter(x => !!x).join(' · '))}</span>${row.Product || row.Chassis ? `<span class="dc-sub">${e([row.Product, row.Chassis].filter(x => !!x).join(' · '))}</span>` : ''}</td>`
                                + figures(
                                    {
                                        quantity:row.Quantity,
                                        price:row.Price,
                                        claim:row.OfferClaim,
                                        vat:row.Vat,
                                        sales:row.Sales,
                                        discount:row.Discount,
                                        other:row.Other,
                                        netSales:row.NetSales,
                                        cost:row.Cost,
                                        profit:row.Profit
                                    },
                                    false,
                                    discountNote(row))
                                + '</tr>'
                        )
                        .join('')
                    + `<tr class="ip-daytot"><td class="fa-r">Day total · ${day.totals.count}</td>${figures(day.totals, true)}</tr>`
            )
            .join('');

    const checkLine =
        () =>
        {
            if (data.request.salesPerson || data.request.search)
            {
                return '';
            }

            const c =
                ipCheck(r, data.request.tab ?? 'mb');

            return `<div class="fa-fine">Profit &amp; Loss · ${e(tabLabel(data.request))} : Sales ${e(amountOf(kit, c.plSales, true))} · Cost ${e(amountOf(kit, c.plCost, true))}${c.plDirect !== null ? ` · Direct selling expenses ${e(amountOf(kit, c.plDirect, true))}` : ''} · `
                + (c.agrees
                    ? '<b>agrees with the invoices</b>'
                    : `<b class="dc-neg">not on invoices : Sales ${e(amountOf(kit, c.salesGap, true))} · Cost ${e(amountOf(kit, c.costGap, true))}${c.plDirect !== null ? ` · Direct selling expenses ${e(amountOf(kit, c.directGap, true))}` : ''}</b>`)
                + '</div>';
        };

    const content =
        `<div class="fa-band">
  <div><span>Sales</span><b>${e(amountOf(kit, t.sales, true))}</b></div>
  <div><span>Cost</span><b>${e(amountOf(kit, t.cost, true))}</b></div>
  <div><span>Gross profit</span><b>${e(amountOf(kit, t.sales - t.cost, true))}</b></div>
  <div class="${t.profit < 0 ? 'bad' : 'ok'}"><span>Profit${faPct(ipMargin(t.profit, t.netSales)) ? ' · ' + faPct(ipMargin(t.profit, t.netSales)) : ''}</span><b>${e(amountOf(kit, t.profit, true))}</b></div>
</div>
<table class="pv-split fa-lines ip-flat${landscape ? '' : ' ip-tight'}">
  <colgroup><col><col style="width:${landscape ? '10mm' : '8mm'}">${Array(8).fill(`<col style="width:${landscape ? '22mm' : '15.5mm'}">`).join('')}<col style="width:${landscape ? '14mm' : '12mm'}"></colgroup>
  <thead><tr><th>Invoice · customer · product</th><th class="fa-r fa-rule">Qty</th><th class="fa-r fa-rule">Rate</th><th class="fa-r fa-rule">Offer Claim</th><th class="fa-r fa-rule">VAT</th><th class="fa-r fa-rule">Sales</th><th class="fa-r fa-rule">Cost</th><th class="fa-r fa-rule">Gross Profit</th><th class="fa-r fa-rule">Selling Expenses</th><th class="fa-r fa-rule">Profit</th><th class="fa-r fa-rule">Margin</th></tr></thead>
  <tbody>${body || '<tr><td colspan="11" class="fa-none">No posted invoice in this period.</td></tr>'}</tbody>
  <tfoot><tr class="dc-tot"><td>Total · ${t.count} document${t.count === 1 ? '' : 's'}</td>${figures(t, true)}</tr></tfoot>
</table>
<div class="fa-fine">Rate, offer claim and VAT from the document; the other figures from its journal (and later vouchers under its number) : sales without VAT; offer claim = campaign discount the distributor pays back (it does not lower the profit); cost = FIFO cost of goods sold; gross profit = sales - cost (as on the Profit &amp; Loss); selling expenses = the company's own discounts on the invoice and the gifts given with the bike (the Direct Selling Expenses of the Profit &amp; Loss); profit = gross profit - selling expenses (the Profit after Direct Selling Expenses). Other income and other expenses are not on this sheet. Returns are negative.</div>
${checkLine()}
${r.Message ? `<div class="fa-fine">${e(r.Message)}</div>` : ''}`;

    return shell(kit, landscape, header, content);
}

function invoiceProfitSheet
(
    data:
        InvoiceProfitPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const r =
        data.report;

    const rows:
        ExcelCell[][] = [];

    for (const day of data.days)
    {
        for (const row of day.rows)
        {
            rows.push(
                [
                    kit.date(row.Date),
                    row.DocumentNo,
                    row.Kind === 'return' ? `Return of ${row.InvoiceNo}` : 'Invoice',
                    row.Customer,
                    row.SalesPerson,
                    row.Chassis,
                    row.Product,
                    row.Quantity,
                    money(row.Price),
                    money(row.OfferClaim),
                    money(row.Vat),
                    money(row.Sales),
                    money(row.Cost),
                    row.Sales || row.Cost ? money(row.Sales - row.Cost) : null,
                    money(row.DiscCampaign),
                    money(row.DiscMembership),
                    money(row.DiscSpecial),
                    money(row.DiscLine),
                    money(row.DiscFraction),
                    money(row.Gift),
                    money(row.Discount),
                    money(row.Other),
                    money(row.Profit, true),
                    faPct(ipMargin(row.Profit, row.Sales ? row.NetSales : 0))
                ]);
        }

        const t =
            day.totals;

        rows.push(
            [bold(`Day total ${kit.date(day.date)}`), null, null, null, null, null, null, t.quantity, money(t.price, true), money(t.claim, true), money(t.vat, true), money(t.sales, true), money(t.cost, true), money(t.sales - t.cost, true), null, null, null, null, null, null, money(t.discount, true), money(t.other, true), money(t.profit, true), faPct(ipMargin(t.profit, t.netSales))]);
    }

    const t =
        data.total;

    return {
        name:'Invoice Profit',
        columns:[14, 26, 22, 32, 20, 26, 34, 8, 14, 14, 14, 14, 14, 14, 13, 13, 13, 13, 13, 13, 16, 14, 14, 10],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`INVOICE-WISE PROFIT & LOSS : ${tabLabel(data.request).toUpperCase()}`)],
            [bold('Period'), `${kit.date(r.From)} - ${kit.date(r.To)}`, bold('Branch'), r.BranchName],
            [],
            [bold('Date'), bold('Document'), bold('Kind'), bold('Customer'), bold('Sales person'), bold('Chassis'), bold('Product'), bold('Qty'), bold('Rate'), bold('Offer claim'), bold('VAT'), bold('Sales'), bold('Cost'), bold('Gross profit'), bold('Disc. campaign'), bold('Disc. membership'), bold('Disc. special'), bold('Disc. line'), bold('Disc. fraction'), bold('Gift'), bold('Selling expenses'), bold('Other income'), bold('Profit'), bold('Margin')],
            ...rows,
            [bold('Total'), null, null, null, null, null, null, t.quantity, money(t.price, true), money(t.claim, true), money(t.vat, true), money(t.sales, true), money(t.cost, true), money(t.sales - t.cost, true), null, null, null, null, null, null, money(t.discount, true), money(t.other, true), money(t.profit, true), faPct(ipMargin(t.profit, t.netSales))]
        ]
    };
}


//===============================================================
// Prepared / Checked / Approved lines when the viewer's
// "Signature lines" switch is on : inside the end block, so they
// sit at the bottom of the last page (never on a page of their own)
//===============================================================

function withSignatures
(
    html:
        string,
    kit:
        PrintKit
):
    string
{
    if (!kit.toggles?.['signatures'])
    {
        return html;
    }

    return html.replace(
        '<div class="pv-end">',
        '<div class="pv-end">' + kit.signatures(['Prepared by', 'Checked by', 'Approved by']));
}
