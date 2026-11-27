//===============================================================
// Resale & Exchange Shop : Sales Invoice (Print Engine)
//
//   /print-viewer/resale-sales-invoice/<sale id>?doc=resale-sales-invoice
//
// The invoice of a posted sale of the Resale & Exchange Shop.
// Owner rule (2026-11-28) : the paper never says "used bike" - it
// is a Sales Invoice, and the item is the bike by its name.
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
    DOCUMENT_TERMS_CSS,
    documentTermsHtml,
    loadDocumentTerms
}
from '../../../shared/print/document-terms';

import
{
    VoucherDebitLine,
    customerOnTop
}
from '../../../shared/components/accounting/accounting.models';

import
{
    UsedBikeSaleCustomer,
    UsedBikeSaleRow
}
from '../models/used-bikes.model';

import
{
    UsedBikeSalesService
}
from '../services/used-bikes.service';

const KEY =
    'resale-sales-invoice';

const TITLE =
    'Sales Invoice';

export interface ResaleSalesInvoicePrintData
{
    sale: UsedBikeSaleRow;

    customer: UsedBikeSaleCustomer | null;

    branchName: string;

    // Terms & Conditions (Settings > General Settings > Terms &
    // Conditions, operation SIRX : its Default set); [] = none, or
    // the switch CFG-TERMS-SIRX is OFF
    terms: string[];
}

// The operation of the Terms & Conditions page
const TERMS_OPERATION =
    'SIRX';

// The sale keeps no copy of its terms : today's Default set prints
const NO_DOCUMENT =
    '00000000-0000-0000-0000-000000000000';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openResaleSalesInvoicePrint(router: Router, saleId: number): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', KEY, saleId],
                { queryParams:{ doc:KEY } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The print tab was blocked by the browser. Allow pop-ups for this site and try again.';
}

const CSS = `
.pv-page-inner { padding: 7mm 8mm 6mm; }
.rsi-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; margin: 2.4mm 0 0; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; }
.rsi-facts > div { display: flex; flex-direction: column; gap: 0.5mm; min-width: 0; padding: 1.6mm 2.6mm; border-right: 1px solid #edf1f6; border-bottom: 1px solid #edf1f6; margin: 0 -1px -1px 0; }
.rsi-facts > div.rsi-wide { grid-column: span 2; }
.rsi-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.rsi-facts b { font-size: 8.6pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }
.rsi-table { width: 100%; margin-top: 3.2mm; border-collapse: collapse; font-size: 7.8pt; color: #0f172a; }
.rsi-table th { padding: 1.5mm 1.8mm; border: 1px solid #cbd5e1; background: #eef2f7; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.3pt; text-transform: uppercase; text-align: left; color: #0b2a5b; }
.rsi-table td { padding: 1.6mm 1.8mm; border: 1px solid #dbe3f0; vertical-align: top; line-height: 1.3; }
.rsi-table tr { break-inside: avoid; }
.rsi-table .rsi-num { text-align: right; white-space: nowrap; }
.rsi-table .rsi-no { width: 8mm; text-align: center; }
.rsi-low { display: flex; gap: 5mm; align-items: flex-start; margin-top: 3.2mm; break-inside: avoid; }
.rsi-left { flex: 1 1 auto; min-width: 0; }
.rsi-sub { margin: 0 0 1.2mm; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.5pt; text-transform: uppercase; color: #0b2a5b; }
.rsi-left .rsi-table { margin-top: 0; }
.rsi-total { flex: 0 0 68mm; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; font-size: 8pt; color: #0f172a; }
.rsi-total > div { display: flex; justify-content: space-between; gap: 3mm; padding: 1.5mm 2.6mm; border-bottom: 1px solid #edf1f6; }
.rsi-total > div:last-child { border-bottom: 0; }
.rsi-total > div.rsi-strong { background: #f1f5fb; font-weight: 800; }
.rsi-total b { font-weight: 700; white-space: nowrap; }
.rsi-words { margin-top: 3mm; padding: 1.8mm 2.6mm; border: 1px solid #dbe3f0; border-radius: 1.8mm; background: #f8fafc; font-size: 8pt; color: #1e293b; }
.rsi-words span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; margin-right: 2mm; }
.rsi-fine { margin-top: 2.4mm; font-size: 7.2pt; color: #475569; line-height: 1.45; }
.rsi-sign { margin-top: 18mm; }
.rsi-say { margin: 4mm 0 0; font-size: 8.4pt; line-height: 1.55; color: #1e293b; }
.rsi-with { margin-top: 3.2mm; break-inside: avoid; }
.rsi-with-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.6mm 4mm; padding: 2.2mm 2.6mm; border: 1px solid #dbe3f0; border-radius: 1.8mm; font-size: 8pt; color: #0f172a; }
.rsi-with-grid > div { display: flex; align-items: center; gap: 2mm; }
.rsi-box { flex: 0 0 3.4mm; width: 3.4mm; height: 3.4mm; border: 1px solid #475569; border-radius: 0.5mm; }
.rsi-line { display: flex; gap: 2mm; margin-top: 3mm; font-size: 8pt; color: #0f172a; }
.rsi-line > span:last-child { flex: 1 1 auto; border-bottom: 1px dotted #64748b; }
`;

const TERM: Record<string, string> =
{
    Cash:'Cash',
    Credit:'Credit',
    CardEmi:'Credit Card EMI'
};

// Where a payment went, in plain words
function paidBy(row: VoucherDebitLine): string
{
    const parts: string[] = [];

    if (row.Mode === 'EMI')
    {
        parts.push(
            [
                row.CardName,
                row.TenureMonths > 0 ? `${row.TenureMonths} months` : ''
            ]
            .filter(x => !!x)
            .join(', '));
    }
    else if (row.Mode === 'Check' || !!row.CheckNo)
    {
        parts.push(
            [
                row.CheckNo ? `Check ${row.CheckNo}` : '',
                row.CheckBank
            ]
            .filter(x => !!x)
            .join(', '));
    }
    else
    {
        parts.push(row.CardName || row.LedgerName);
    }

    if (row.TransactionRef)
    {
        parts.push(`Ref ${row.TransactionRef}`);
    }

    return parts.filter(x => !!x).join(' - ');
}

function modeText(row: VoucherDebitLine): string
{
    return row.Mode === 'EMI'
        ? 'Card EMI'
        : String(row.Mode ?? '');
}

function html(data: ResaleSalesInvoicePrintData, kit: PrintKit): string
{
    const sale =
        data.sale;

    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const money =
        (value: number): string => kit.money(Number(value) || 0);

    const fact =
        (label: string, value: string | number | null | undefined, wide = false): string =>
            `<div${wide ? ' class="rsi-wide"' : ''}><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const payments =
        (sale.Payments ?? []).filter(row => (Number(row.Amount) || 0) > 0);

    const onTop =
        Math.round(payments.reduce((sum, row) => sum + customerOnTop(row), 0) * 100) / 100;

    const due =
        Number(sale.DueAmount) || 0;

    const payRows =
        payments.map((row, index) => `<tr>
<td class="rsi-no">${e(index + 1)}</td>
<td>${e(modeText(row))}</td>
<td>${e(paidBy(row) || '-')}</td>
<td class="rsi-num">${e(money(row.Amount))}</td>
</tr>`).join('');

    const term =
        TERM[sale.PaymentTerm] ?? sale.PaymentTerm;

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:'SALES INVOICE',
        numberLabel:'Invoice No',
        number:sale.SaleNo,
        meta:
        [
            { label:'Date', value:kit.date(sale.SaleDate) },
            { label:'Sale Type', value:term },
            { label:'Branch', value:data.branchName || '-' }
        ],
        status:sale.Status,
        qr:[TITLE, sale.SaleNo, sale.CustomerName, sale.ChassisNo, money(sale.SalePrice)].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="rsi-facts">
${fact('Customer', sale.CustomerName, true)}
${fact('Customer Code', sale.CustomerCode)}
${fact('Phone', sale.CustomerPhone)}
${fact('Address', data.customer?.Address, true)}
${fact('Sale Type', term)}
${fact('Receipt No', sale.ReceiptVoucherNo)}
</div>
<table class="rsi-table">
<thead>
<tr>
<th class="rsi-no">#</th>
<th>Description</th>
<th>Chassis No</th>
<th>Engine No</th>
<th class="rsi-num">Qty</th>
<th class="rsi-num">Price (Tk)</th>
<th class="rsi-num">Discount (Tk)</th>
<th class="rsi-num">Amount (Tk)</th>
</tr>
</thead>
<tbody>
<tr>
<td class="rsi-no">1</td>
<td><b>${e(sale.ProductName || 'Motor Bike')}</b></td>
<td>${e(sale.ChassisNo || '-')}</td>
<td>${e(sale.EngineNo || '-')}</td>
<td class="rsi-num">1</td>
<td class="rsi-num">${e(money(sale.ListPrice))}</td>
<td class="rsi-num">${e(sale.DiscountAmount > 0 ? money(sale.DiscountAmount) : '-')}</td>
<td class="rsi-num"><b>${e(money(sale.SalePrice))}</b></td>
</tr>
</tbody>
</table>
<div class="rsi-low">
<div class="rsi-left">
${payRows ? `<div class="rsi-sub">Payment</div>
<table class="rsi-table">
<thead>
<tr>
<th class="rsi-no">#</th>
<th>Mode</th>
<th>Details</th>
<th class="rsi-num">Amount (Tk)</th>
</tr>
</thead>
<tbody>
${payRows}
</tbody>
</table>` : ''}
</div>
<div class="rsi-total">
<div><span>Price</span><b>${e(money(sale.ListPrice))}</b></div>
<div><span>Discount</span><b>${e(money(sale.DiscountAmount))}</b></div>
<div class="rsi-strong"><span>Invoice Total</span><b>${e(money(sale.SalePrice))}</b></div>
${onTop > 0 ? `<div><span>Charges paid by customer (on top)</span><b>${e(money(onTop))}</b></div>` : ''}
<div><span>Paid</span><b>${e(money(sale.ReceivedAmount))}</b></div>
<div class="rsi-strong"><span>Balance Due</span><b>${e(money(due))}</b></div>
</div>
</div>
<div class="rsi-words"><span>In Words</span>${e(kit.words(Number(sale.SalePrice) || 0))}</div>
${sale.Note ? `<div class="rsi-fine">Note : ${e(sale.Note)}</div>` : ''}
${documentTermsHtml(data.terms)}
<div class="rsi-sign">${kit.signatures(['Customer', 'Sold By', 'Authorized By'])}</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

// Delivery Challan : the bike handed over, no prices. Ready made -
// the boxes and the lines are ticked / filled by hand at delivery.
function challanHtml(data: ResaleSalesInvoicePrintData, kit: PrintKit): string
{
    const sale =
        data.sale;

    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const fact =
        (label: string, value: string | number | null | undefined, wide = false): string =>
            `<div${wide ? ' class="rsi-wide"' : ''}><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const tick =
        (label: string): string =>
            `<div><span class="rsi-box"></span><span>${e(label)}</span></div>`;

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:'DELIVERY CHALLAN',
        numberLabel:'Invoice No',
        number:sale.SaleNo,
        meta:
        [
            { label:'Invoice Date', value:kit.date(sale.SaleDate) },
            { label:'Branch', value:data.branchName || '-' },
            { label:'Delivery Date', value:kit.date(sale.SaleDate) }
        ],
        status:'',
        qr:['Delivery Challan', sale.SaleNo, sale.CustomerName, sale.ChassisNo].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="rsi-facts">
${fact('Customer', sale.CustomerName, true)}
${fact('Customer Code', sale.CustomerCode)}
${fact('Phone', sale.CustomerPhone)}
${fact('Address', data.customer?.Address, true)}
${fact('Invoice No', sale.SaleNo, true)}
</div>
<table class="rsi-table">
<thead>
<tr>
<th class="rsi-no">#</th>
<th>Description</th>
<th>Chassis No</th>
<th>Engine No</th>
<th class="rsi-num">Qty</th>
</tr>
</thead>
<tbody>
<tr>
<td class="rsi-no">1</td>
<td><b>${e(sale.ProductName || 'Motor Bike')}</b></td>
<td>${e(sale.ChassisNo || '-')}</td>
<td>${e(sale.EngineNo || '-')}</td>
<td class="rsi-num">1</td>
</tr>
</tbody>
</table>
<div class="rsi-with">
<div class="rsi-sub" style="margin-top:3.2mm;">Delivered With</div>
<div class="rsi-with-grid">
${tick('Key')}
${tick('Spare Key')}
${tick('Registration Papers')}
${tick('Tax Token')}
${tick('Fitness / Insurance Papers')}
${tick('Tool Kit')}
${tick('Looking Glass (2)')}
${tick('Battery')}
</div>
<div class="rsi-line"><span>Others :</span><span></span></div>
<div class="rsi-line"><span>Meter Reading (km) :</span><span></span></div>
</div>
<div class="rsi-say">I, ${e(sale.CustomerName)}, have checked the bike described above and received it in good and running condition, with the items ticked above, against Invoice ${e(sale.SaleNo)}.</div>
<div class="rsi-sign">${kit.signatures(['Received By (Customer)', 'Delivered By', 'Authorized By'])}</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const RESALE_SALES_INVOICE_PRINT: PrintSourceDef<ResaleSalesInvoicePrintData | null> =
{
    key:KEY,
    title:TITLE,

    async load(injector: Injector, id: number | string): Promise<ResaleSalesInvoicePrintData | null>
    {
        try
        {
            const page =
                await firstValueFrom(injector.get(UsedBikeSalesService).getPage());

            const sale =
                (page.Sales ?? []).find(x => Number(x.UsedBikeSaleId) === Number(id));

            if (!sale)
            {
                return null;
            }

            return {
                sale,
                customer:
                    (page.Customers ?? []).find(x => x.CustomerId === sale.CustomerId) ?? null,
                branchName:page.BranchName,
                terms:
                    await loadDocumentTerms(injector, TERMS_OPERATION, NO_DOCUMENT)
            };
        }
        catch
        {
            return null;
        }
    },

    // A posted sale prints; a draft does not
    denyReason(data: ResaleSalesInvoicePrintData | null): string
    {
        if (!data)
        {
            return 'The invoice could not be loaded.';
        }

        return data.sale.Status === 'Posted'
            ? ''
            : 'A draft does not print. Post the sale first.';
    },

    fileName(data: ResaleSalesInvoicePrintData | null): string
    {
        return `${TITLE} ${data?.sale?.SaleNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:TITLE,
            icon:'fa-solid fa-file-invoice',
            render:
                (data: ResaleSalesInvoicePrintData | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS + DOCUMENT_TERMS_CSS
        },
        {
            key:'delivery-challan',
            title:'Delivery Challan',
            icon:'fa-solid fa-truck-ramp-box',
            render:
                (data: ResaleSalesInvoicePrintData | null, kit: PrintKit) =>
                    data ? challanHtml(data, kit) : '',
            css:CSS
        }
    ]
};
