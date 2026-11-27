//===============================================================
// Resale & Exchange : Purchase Invoice (Print Engine)
//
//   /print-viewer/resale-purchase-invoice/<purchase id>?doc=resale-purchase-invoice
//
// The invoice of a posted purchase of Purchase - Used Bikes : the
// bikes bought from a customer. Owner rule (2026-11-28) : the
// paper never says "used bike" - the item is the bike by its
// name.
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
    USED_BIKE_PURCHASE_PAPERS,
    UsedBikePurchaseLine,
    UsedBikePurchaseRow,
    UsedBikePurchaseSeller
}
from '../models/used-bike-purchases.model';

import
{
    UsedBikePurchasesService
}
from '../services/used-bike-purchases.service';



const KEY =
    'resale-purchase-invoice';

const TITLE =
    'Purchase Invoice';


export interface ResalePurchaseInvoicePrintData
{
    purchase: UsedBikePurchaseRow;

    seller: UsedBikePurchaseSeller | null;

    branchName: string;
}


// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openResalePurchaseInvoicePrint(router: Router, purchaseId: number): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', KEY, purchaseId],
                { queryParams:{ doc:KEY } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The print tab was blocked by the browser. Allow pop-ups for this site and try again.';
}


const CSS = `
.pv-page-inner { padding: 7mm 8mm 6mm; }
.rpi-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; margin: 2.4mm 0 0; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; }
.rpi-facts > div { display: flex; flex-direction: column; gap: 0.5mm; min-width: 0; padding: 1.6mm 2.6mm; border-right: 1px solid #edf1f6; border-bottom: 1px solid #edf1f6; margin: 0 -1px -1px 0; }
.rpi-facts > div.rpi-wide { grid-column: span 2; }
.rpi-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.rpi-facts b { font-size: 8.6pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }
.rpi-table { width: 100%; margin-top: 3.2mm; border-collapse: collapse; font-size: 7.8pt; color: #0f172a; }
.rpi-table th { padding: 1.5mm 1.8mm; border: 1px solid #cbd5e1; background: #eef2f7; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.3pt; text-transform: uppercase; text-align: left; color: #0b2a5b; }
.rpi-table td { padding: 1.6mm 1.8mm; border: 1px solid #dbe3f0; vertical-align: top; line-height: 1.3; }
.rpi-table tr { break-inside: avoid; }
.rpi-table .rpi-num { text-align: right; white-space: nowrap; }
.rpi-table .rpi-no { width: 8mm; text-align: center; }
.rpi-table .rpi-papers { margin-top: 0.8mm; font-size: 6.8pt; color: #475569; }
.rpi-table tfoot td { background: #f1f5fb; font-weight: 800; }
.rpi-words { margin-top: 3mm; padding: 1.8mm 2.6mm; border: 1px solid #dbe3f0; border-radius: 1.8mm; background: #f8fafc; font-size: 8pt; color: #1e293b; }
.rpi-words span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; margin-right: 2mm; }
.rpi-fine { margin-top: 2.4mm; font-size: 7.2pt; color: #475569; line-height: 1.45; }
.rpi-sign { margin-top: 18mm; }
`;


// The papers of a bike, by their names
function papersOf(line: UsedBikePurchaseLine): string
{
    return USED_BIKE_PURCHASE_PAPERS
        .filter(x => (line.Papers ?? []).includes(x.code))
        .map(x => x.label)
        .join(', ');
}


function html(data: ResalePurchaseInvoicePrintData, kit: PrintKit): string
{
    const purchase =
        data.purchase;

    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const money =
        (value: number): string => kit.money(Number(value) || 0);

    const fact =
        (label: string, value: string | number | null | undefined, wide = false): string =>
            `<div${wide ? ' class="rpi-wide"' : ''}><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const lines =
        purchase.Lines ?? [];

    const rows =
        lines.map((line, index) =>
        {
            const papers = papersOf(line);

            return `<tr>
<td class="rpi-no">${e(index + 1)}</td>
<td><b>${e(line.ProductName || 'Motor Bike')}</b>${papers ? `<div class="rpi-papers">Received with : ${e(papers)}</div>` : ''}</td>
<td>${e(line.ChassisNo || '-')}</td>
<td>${e(line.EngineNo || '-')}</td>
<td>${e(line.RegistrationNo || '-')}${line.RegistrationDate ? `<br>${e(kit.date(line.RegistrationDate))}` : ''}</td>
<td class="rpi-num">${e(line.MeterReading === null || line.MeterReading === undefined ? '-' : Number(line.MeterReading).toLocaleString('en-IN'))}</td>
<td class="rpi-num"><b>${e(money(line.PurchasePrice))}</b></td>
</tr>`;
        }).join('');

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:'PURCHASE INVOICE',
        numberLabel:'Invoice No',
        number:purchase.PurchaseNo,
        meta:
        [
            { label:'Date', value:kit.date(purchase.PurchaseDate) },
            { label:'Branch', value:data.branchName || '-' },
            { label:'Bikes', value:String(lines.length) }
        ],
        status:purchase.Status,
        qr:[TITLE, purchase.PurchaseNo, purchase.CustomerName, money(purchase.TotalAmount)].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="rpi-facts">
${fact('Purchased From', purchase.CustomerName, true)}
${fact('Customer Code', purchase.CustomerCode)}
${fact('Phone', purchase.CustomerPhone)}
${fact('Address', data.seller?.Address, true)}
${fact('Payment', 'By Payment Voucher', true)}
</div>
<table class="rpi-table">
<thead>
<tr>
<th class="rpi-no">#</th>
<th>Description</th>
<th>Chassis No</th>
<th>Engine No</th>
<th>Registration</th>
<th class="rpi-num">Meter (km)</th>
<th class="rpi-num">Price (Tk)</th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
<tfoot>
<tr>
<td colspan="6" class="rpi-num">Total Payable</td>
<td class="rpi-num">${e(money(purchase.TotalAmount))}</td>
</tr>
</tfoot>
</table>
<div class="rpi-words"><span>In Words</span>${e(kit.words(Number(purchase.TotalAmount) || 0))}</div>
${purchase.Narration ? `<div class="rpi-fine">Note : ${e(purchase.Narration)}</div>` : ''}
<div class="rpi-sign">${kit.signatures(['Seller', 'Received By', 'Authorized By'])}</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


export const RESALE_PURCHASE_INVOICE_PRINT: PrintSourceDef<ResalePurchaseInvoicePrintData | null> =
{
    key:KEY,

    title:TITLE,

    async load(injector: Injector, id: number | string): Promise<ResalePurchaseInvoicePrintData | null>
    {
        try
        {
            const page =
                await firstValueFrom(injector.get(UsedBikePurchasesService).getPage());

            const purchase =
                (page.Purchases ?? []).find(x => Number(x.UsedBikePurchaseId) === Number(id));

            if (!purchase)
            {
                return null;
            }

            return {
                purchase,
                seller:
                    (page.Sellers ?? []).find(x => x.CustomerId === purchase.CustomerId) ?? null,
                branchName:page.BranchName
            };
        }
        catch
        {
            return null;
        }
    },

    // A posted purchase prints; a draft does not
    denyReason(data: ResalePurchaseInvoicePrintData | null): string
    {
        if (!data)
        {
            return 'The invoice could not be loaded.';
        }

        return data.purchase.Status === 'Posted'
            ? ''
            : 'A draft does not print. Post the purchase first.';
    },

    fileName(data: ResalePurchaseInvoicePrintData | null): string
    {
        return `${TITLE} ${data?.purchase?.PurchaseNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:TITLE,
            icon:'fa-solid fa-file-invoice',
            render:
                (data: ResalePurchaseInvoicePrintData | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS
        }
    ]
};
