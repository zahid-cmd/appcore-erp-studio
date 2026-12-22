//===============================================================
// Service Invoice : print source (Print Engine)
//
//   /print-viewer/service-invoice/<publicId>?doc=service-invoice
//
// The invoice is read from the server by its public id, so what
// prints is what was posted. The head is the head of the operational
// documents : logo | company | QR code, the title ribbon with the
// number, the info strip with the status stamp.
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

import { WsService } from '../shared/ws.service';

// the 80 mm roll looks the same as the receipt of the sales invoices
import { SALES_INVOICE_THERMAL_CSS } from '../../sales-operations/shared/sales-invoice/print/sales-invoice-thermal.template';

import
{
    ServiceInvoice,
    ServiceInvoiceLine,
    wsDay,
    wsDiscountWord,
    wsMoney
}
from '../shared/ws.models';


//===============================================================
// Source key (registered in shared/print/print-registry.ts)
//===============================================================

const KEY =
    'service-invoice';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openServiceInvoicePrint(router: Router, publicId: string): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', KEY, publicId],
                { queryParams:{ doc:KEY } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}


//===============================================================
// The paper
//===============================================================

const SERVICE_INVOICE_CSS = `
.pv-page-inner { padding: 7mm 9mm 6mm; }

/* the stamp of an invoice with a due : Unpaid, red bold (owner 2026-12-06) */
.pv-vh-stamp.pv-vh-stamp-unpaid { color: #dc2626 !important; border-color: #dc2626 !important; font-weight: 900 !important; }

/* the customer and the bike : one compact row (owner 2026-12-06) */
.sip-facts { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.15fr) minmax(0, 0.8fr) minmax(0, 1.05fr) minmax(0, 1.6fr) minmax(0, 0.5fr); gap: 0; margin: 2mm 0 0; border: 1px solid #dbe3f0; border-radius: 1.6mm; overflow: hidden; }
.sip-facts > div { display: flex; flex-direction: column; gap: 0.3mm; min-width: 0; padding: 1mm 2mm; border-right: 1px solid #edf1f6; margin: 0 -1px 0 0; }
.sip-facts span { font-size: 5.8pt; font-weight: 700; letter-spacing: 0.5pt; text-transform: uppercase; color: #64748b; }
.sip-facts b { font-size: 7.6pt; font-weight: 700; color: #0f172a; line-height: 1.2; overflow-wrap: anywhere; }
.sip-facts small { font-size: 6.8pt; font-weight: 600; color: #475569; line-height: 1.2; }

.sip-title { margin: 3mm 0 1mm; font-size: 7.2pt; font-weight: 800; letter-spacing: 0.7pt; text-transform: uppercase; color: #0b2a5b; }

table.sip-lines { width: 100%; border-collapse: collapse; }
.sip-lines th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: left;
                padding: 1.3mm 1.2mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; }
.sip-lines td { padding: 1mm 1.2mm; border-bottom: 1px solid #edf1f6; vertical-align: top; font-size: 7.6pt; overflow-wrap: anywhere; }
.sip-no { width: 7mm; color: #94a3b8; text-align: center !important; }
.sip-r { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sip-group td { font-size: 6.6pt; font-weight: 800; letter-spacing: 0.5pt; text-transform: uppercase; color: #0b2a5b; background: #f1f5f9; }

.sip-total td { border-top: 1.2px solid #0f172a; border-bottom: 1.2px solid #0f172a; font-size: 8pt; font-weight: 800; color: #0b2a5b; background: #f8fafc; }

/* left : what the invoice is made of; right : what is to be paid */
.sip-foot { display: grid; grid-template-columns: 70mm minmax(0, 1fr) 70mm; gap: 0; margin-top: 3mm; align-items: start; }
.sip-foot > div:last-child { grid-column: 3; }
.sip-box-title { margin: 0 0 0.6mm; padding: 0 1.2mm; font-size: 6.4pt; font-weight: 800; letter-spacing: 0.6pt; text-transform: uppercase; color: #0b2a5b; }
.sip-fine { margin-top: 2.4mm; font-size: 7pt; color: #64748b; line-height: 1.45; }
.sip-fine b { color: #0f172a; }
table.sip-sum { width: 100%; border-collapse: collapse; }
.sip-sum td { padding: 0.9mm 1.2mm; font-size: 7.8pt; border-bottom: 1px solid #edf1f6; }
.sip-sum td:last-child { text-align: right; font-variant-numeric: tabular-nums; font-weight: 700; }
.sip-sum .sip-grand td { border-top: 1.6px solid #0f172a; border-bottom: 1.6px solid #0f172a; font-size: 9pt; font-weight: 800; color: #0b2a5b; }
.sip-sum .sip-incl td { border-bottom: 0; font-size: 7pt; font-weight: 600; color: #64748b; }
.sip-lines th { line-height: 1.15; vertical-align: bottom; }
.sip-lines td.sip-code { font-size: 6.6pt; white-space: nowrap; overflow-wrap: normal; color: #475569; }
.sip-less td { border-bottom: 0; font-size: 7.8pt; font-weight: 700; color: #334155; }
.sip-bill td { border-top: 1.6px solid #0f172a; border-bottom: 1.6px solid #0f172a; font-size: 9pt; font-weight: 800; color: #0b2a5b; }
/* the signatures stay on the page of the bill : less air above them (owner 2026-12-14) */
/* whose discount : Membership / Campaign / Item (owner 2026-12-14) */
.sip-why { font-size: 5.6pt; font-weight: 600; color: #64748b; letter-spacing: 0.2pt; }
.sip-sign { margin-top: 0; }
.sip-sign .pv-signs { padding-top: 10mm; }
.pv-body .dt-terms { margin-top: 1.5mm; padding-top: 1.5mm; }
.pv-body .dt-terms ol { margin-top: 1.2mm; line-height: 1.35; }
.pv-body .dt-terms li { margin-bottom: 0.3mm; }
`;

function serviceInvoiceHtml(doc: ServiceInvoice, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const fact =
        (label: string, value: string | number | null | undefined): string =>
            `<div><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const lines =
        doc.Lines ?? [];

    // a column Discount, only when a line carries one
    const discounted =
        lines.some(x => !!x.Discount);

    // The columns (owner 2026-12-10, like the VAT challan) : what a
    // line comes to is shown without VAT, then its VAT, then with
    // VAT, so that  Value + VAT = Total  reads across; the last
    // column ends at the Bill Amount, what the customer pays.
    // No VAT on any line : the three VAT columns are left out.
    // Workshop Configuration, "Show VAT on Service Invoice Print" :
    // off = the print carries no VAT column and no VAT note (the
    // VAT put on top of a price stays in the summary : it is part
    // of the sum)
    const showVat =
        doc.ShowVatOnPrint !== false;

    const taxed =
        showVat && lines.some(x => !!x.VatAmount);

    const columns =
        7 + (discounted ? 1 : 0) + (taxed ? 3 : 0);

    const valueOf =
        (x: ServiceInvoiceLine): number =>
            Math.round(((Number(x.Total) || 0) - (Number(x.VatAmount) || 0)) * 100) / 100;

    const percent =
        (x: ServiceInvoiceLine): string =>
            x.VatAmount && x.VatRate ? `${Number(x.VatRate)}%` : '';

    let serial = 0;

    const row =
        (x: ServiceInvoiceLine): string =>
            `<tr><td class="sip-no">${++serial}</td><td>${e(x.ItemName)}${x.IsFree ? ' <i>(free)</i>' : ''}${x.LineType === 'Outside' && x.Note ? ` <i>(${e(x.Note)})</i>` : ''}</td><td class="sip-code">${e(x.ItemCode)}</td><td class="sip-r">${e(x.Quantity)}</td><td class="sip-r">${wsMoney(x.Rate)}</td><td class="sip-r">${wsMoney(x.Amount)}</td>${discounted ? `<td class="sip-r">${x.Discount ? `${wsDiscountWord(x) ? `<small class="sip-why">${e(wsDiscountWord(x))}</small> ` : ''}${wsMoney(x.Discount)}` : ''}</td>` : ''}${taxed ? `<td class="sip-r">${wsMoney(valueOf(x))}</td><td class="sip-r">${percent(x)}</td><td class="sip-r">${x.VatAmount ? wsMoney(x.VatAmount) : ''}</td>` : ''}<td class="sip-r">${wsMoney(x.Total)}</td></tr>`;

    // lubricant : true = the lubricants, false = the spare parts,
    // null = every line of the type
    const group =
        (title: string, type: string, lubricant: boolean | null = null): string =>
        {
            const rows = lines.filter(x => x.LineType === type && (lubricant === null || !!x.IsLubricant === lubricant));

            return rows.length === 0 ? '' : `<tr class="sip-group"><td colspan="${columns}">${e(title)}</td></tr>${rows.map(row).join('')}`;
        };

    const sum =
        (label: string, value: number, cls = ''): string =>
            `<tr class="${cls}"><td>${e(label)}</td><td>${wsMoney(value)}</td></tr>`;

    const add =
        (pick: (x: ServiceInvoiceLine) => number | undefined): number =>
            lines.reduce((total, x) => total + (Number(pick(x)) || 0), 0);

    // the line under the rows : what the columns come to
    const totalRow =
        `<tr class="sip-total"><td></td><td colspan="4">Total</td><td class="sip-r">${wsMoney(add(x => x.Amount))}</td>${discounted ? `<td class="sip-r">${wsMoney(add(x => x.Discount))}</td>` : ''}${taxed ? `<td class="sip-r">${wsMoney(add(valueOf))}</td><td></td><td class="sip-r">${wsMoney(add(x => x.VatAmount))}</td>` : ''}<td class="sip-r">${wsMoney(add(x => x.Total))}</td></tr>`;

    // ... and under it, what is taken off the whole bill (the round
    // off), down to the Bill Amount : the last column ends at what
    // the customer pays
    const billLess =
        Math.round((add(x => x.Total) - (Number(doc.GrandTotal) || 0)) * 100) / 100;

    const tailRow =
        (label: string, value: string, cls: string): string =>
            `<tr class="${cls}"><td colspan="${columns - 1}" class="sip-r">${e(label)}</td><td class="sip-r">${value}</td></tr>`;

    const billRows =
        (billLess > 0 ? tailRow('Special Discount', `-${wsMoney(billLess)}`, 'sip-less') : '')
        + tailRow('Bill Amount', wsMoney(doc.GrandTotal), 'sip-bill');

    // Invoice Value : the three parts of the bill (and VAT), before
    // any discount
    const labour = Number(doc.LabourTotal) || 0;
    const lubricants = lines.filter(x => x.LineType === 'Part' && !!x.IsLubricant).reduce((total, x) => total + (Number(x.Amount) || 0), 0);
    const parts = (Number(doc.PartsTotal) || 0) - lubricants;
    const outside = Number(doc.OutsideTotal) || 0;
    const vat = Number(doc.VatTotal) || 0;

    // VAT inside the price is already in the amounts : only the VAT
    // put on top of a line is added to the Invoice Value, so that
    // Invoice Total - discounts = Bill Amount (owner test 2026-12-09)
    const vatOnTop = Math.max(0, Math.round((add(x => x.Total) - (add(x => x.Amount) - add(x => x.Discount))) * 100) / 100);
    const vatInside = vatOnTop < vat;
    const invoiceValue = labour + parts + lubricants + outside + vatOnTop;

    // Membership Discount : what the customer's membership gave on
    // the lines. Special Discount : the rest of the item discount and
    // the discount of the bill together
    const membershipDiscount = add(x => x.MemberDiscount);
    // Campaign Discount : what the Service Campaign waived / gave on
    // the lines (owner 2026-12-11)
    const campaignDiscount = add(x => x.CampaignDiscount);
    const specialDiscount = (Number(doc.LineDiscount) || 0) + (Number(doc.Discount) || 0) - membershipDiscount - campaignDiscount;

    const payments =
        (doc.Payments ?? []).map(x => `${e(x.Mode)} ${wsMoney(x.Amount)}${x.TransactionRef ? ` (${e(x.TransactionRef)})` : ''}`).join(', ');

    // A bill with a due left (no credit approved for it) carries the
    // UNPAID sign across the page : the paper cannot pass as a paid
    // bill (owner 2026-12-14). A Credit Allowed bill prints clean,
    // its credit is a line of the summary. The delivery token is not
    // touched : it is given on job card opening and stays with the
    // customer.
    const unpaid = doc.Status !== 'Returned' && doc.DueAmount > 0;
    const creditLeft = doc.Status === 'Returned' ? 0 : (Number(doc.CreditLeft) || 0);

    return `<section class="pv-flow" data-watermark="${doc.Status === 'Returned' ? 'RETURNED' : (unpaid ? 'UNPAID' : '')}">

<div class="pv-run-head">
${kit.voucherHead(
    {
        title:'SERVICE INVOICE',
        numberLabel:'Invoice No',
        number:doc.InvoiceNo,
        meta:
        [
            { label:'Date', value:wsDay(doc.InvoiceDate) },
            { label:'Service Center', value:doc.BranchName },
            { label:'Job Card', value:doc.JobCardNo },
            { label:'Job Type', value:doc.JobType || '-' }
        ],
        status:doc.Status === 'Returned' ? 'Returned' : (doc.DueAmount > 0 ? 'Unpaid' : (creditLeft > 0 ? 'Credit' : 'Paid')),
        qr:['Service Invoice', doc.InvoiceNo, doc.JobCardNo, doc.CustomerName, wsMoney(doc.GrandTotal)].filter(x => !!x).join(' | ')
    })}
</div>

<div class="pv-body">

<div class="sip-facts">
<div><span>Customer</span><b>${e(doc.CustomerName || '-')}</b>${doc.Mobile ? `<small>${e(doc.Mobile)}</small>` : ''}</div>
${fact('Model', [doc.BrandName, doc.ModelName].filter(x => !!x).join(' '))}
${fact('Registration No', doc.RegistrationNo)}
${fact('Chassis No', doc.ChassisNo)}
${fact('Engine No', doc.EngineNo)}
${fact('Km', doc.KmReading)}
</div>

<div class="sip-title">Services and Parts</div>
<table class="pv-split sip-lines">
  <thead><tr><th class="sip-no">#</th><th>Description</th><th>Code</th><th class="sip-r">Qty</th><th class="sip-r">Rate</th><th class="sip-r">Amount</th>${discounted ? '<th class="sip-r">Discount</th>' : ''}${taxed ? '<th class="sip-r">Value<br>excl. VAT</th><th class="sip-r">VAT %</th><th class="sip-r">VAT</th>' : ''}<th class="sip-r">${taxed ? 'Total<br>incl. VAT' : 'Total'}</th></tr></thead>
  <tbody>${group('Service Charges', 'Service')}${group('Spare Parts', 'Part', false)}${group('Lubricants', 'Part', true)}${group('Outside Works', 'Outside')}${totalRow}${billRows}</tbody>
</table>

<div class="sip-foot">
  <div>
    <div class="sip-box-title">Invoice Summary</div>
    <table class="sip-sum">
      ${sum('Spare Parts', parts)}
      ${sum('Lubricants', lubricants)}
      ${sum('Service Charges', labour)}
      ${sum('Outside Works', outside)}
      ${vat && !vatInside ? sum('VAT', vat) : ''}
      ${sum('Invoice Value', invoiceValue, 'sip-grand')}
      ${showVat && vat && vatInside ? sum('Includes VAT', vat, 'sip-incl') : ''}
    </table>
  </div>
  <div>
    <div class="sip-box-title">Payment Summary</div>
    <table class="sip-sum">
      ${sum('Invoice Total', invoiceValue)}
      ${sum('Special Discount', specialDiscount ? -specialDiscount : 0)}
      ${sum('Membership Discount', membershipDiscount ? -membershipDiscount : 0)}
      ${campaignDiscount ? sum('Campaign Discount', -campaignDiscount) : ''}
      ${sum('Bill Amount', doc.GrandTotal, 'sip-grand')}
      ${sum('Collected', doc.PaidAmount)}
      ${creditLeft > 0 ? sum('Credit Allowed - Due From Customer', creditLeft) : ''}
      ${creditLeft > 0 && !(doc.DueAmount > 0) ? '' : sum('Due', doc.DueAmount)}
    </table>
  </div>
</div>

<div class="sip-fine">
  ${campaignDiscount && doc.CampaignNo ? `<div><b>Campaign :</b> ${e(doc.CampaignNo)}${doc.CampaignName ? `  -  ${e(doc.CampaignName)}` : ''}</div>` : ''}
  ${membershipDiscount && doc.MembershipNo ? `<div><b>Membership :</b> ${e(doc.MembershipNo)}${doc.MembershipCardName ? `  -  ${e(doc.MembershipCardName)}` : ''}</div>` : ''}
  <div><b>In words :</b> ${e(kit.words(doc.GrandTotal))}</div>
  ${payments ? `<div><b>Collected :</b> ${payments}${doc.ReceiptVoucherNo ? `  -  Receipt ${e(doc.ReceiptVoucherNo)}` : ''}</div>` : ''}
  ${doc.Remarks ? `<div><b>Remarks :</b> ${e(doc.Remarks)}</div>` : ''}
  ${doc.ReturnNo ? `<div><b>Returned :</b> ${e(doc.ReturnNo)}</div>` : ''}
</div>

${documentTermsHtml((doc as any).printTerms)}
<div class="sip-sign">${kit.signatures(['Customer', 'Service Engineer', 'Service Manager / Advisor', 'Authorized By'])}</div>

</div>

<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>

</section>`;
}

//===============================================================
// The receipt : 80 mm thermal roll (owner 2026-12-10). The same
// invoice, the same numbers : lines by section, the discounts of
// each line under it, then the bill, the collection and the due.
//===============================================================

const THERMAL_KEY =
    'service-invoice-thermal';

function serviceInvoiceThermalHtml(doc: ServiceInvoice, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const company =
        kit.company;

    const lines =
        doc.Lines ?? [];

    const row =
        (label: string, value: string, cls = ''): string =>
            `<div class="sit-row${cls ? ' ' + cls : ''}"><span>${e(label)}</span><b>${e(value)}</b></div>`;

    const add =
        (pick: (x: ServiceInvoiceLine) => number | undefined): number =>
            lines.reduce((total, x) => total + (Number(pick(x)) || 0), 0);

    let serial = 0;
    let heightMm = 0;

    const item =
        (x: ServiceInvoiceLine): string =>
        {
            const member = Number(x.MemberDiscount) || 0;
            const campaign = Number(x.CampaignDiscount) || 0;
            const other = (Number(x.Discount) || 0) - member - campaign;

            heightMm += 8.5 + (x.ItemCode ? 3.4 : 0) + (member > 0 ? 3.6 : 0) + (campaign > 0 ? 3.6 : 0) + (other > 0 ? 3.6 : 0);

            return `<div class="sit-item">
  <div class="sit-item-name">${++serial}. ${e(x.ItemName)}${x.IsFree ? ' (free)' : ''}</div>
  ${x.ItemCode ? `<div class="sit-item-code">${e(x.ItemCode)}</div>` : ''}
  <div class="sit-row"><span>${e(Number(x.Quantity) || 0)} x ${wsMoney(x.Rate)}</span><b>${wsMoney(x.Amount)}</b></div>
  ${member > 0 ? `<div class="sit-row sit-minus"><span>Membership</span><b>-${wsMoney(member)}</b></div>` : ''}
  ${campaign > 0 ? `<div class="sit-row sit-minus"><span>Campaign</span><b>-${wsMoney(campaign)}</b></div>` : ''}
  ${other > 0 ? `<div class="sit-row sit-minus"><span>Discount</span><b>-${wsMoney(other)}</b></div>` : ''}
</div>`;
        };

    const group =
        (title: string, type: string, lubricant: boolean | null = null): string =>
        {
            const rows = lines.filter(x => x.LineType === type && (lubricant === null || !!x.IsLubricant === lubricant));

            if (rows.length === 0)
            {
                return '';
            }

            heightMm += 5;

            return `<div class="sit-group">${e(title)}</div>${rows.map(item).join('')}`;
        };

    const body =
        group('Service Charges', 'Service')
        + group('Spare Parts', 'Part', false)
        + group('Lubricants', 'Part', true)
        + group('Outside Works', 'Outside');

    // the same sums as the A4 invoice
    const vat = Number(doc.VatTotal) || 0;
    const vatOnTop = Math.max(0, Math.round((add(x => x.Total) - (add(x => x.Amount) - add(x => x.Discount))) * 100) / 100);
    const invoiceValue = add(x => x.Amount) + vatOnTop;
    const membershipDiscount = add(x => x.MemberDiscount);
    const campaignDiscount = add(x => x.CampaignDiscount);
    const specialDiscount = (Number(doc.LineDiscount) || 0) + (Number(doc.Discount) || 0) - membershipDiscount - campaignDiscount;

    const payments =
        doc.Payments ?? [];

    const totals =
        [
            row('Invoice Total', wsMoney(invoiceValue)),
            membershipDiscount > 0 ? row(`Membership${doc.MembershipCardName ? ` (${doc.MembershipCardName})` : ''}`, `-${wsMoney(membershipDiscount)}`) : '',
            campaignDiscount > 0 ? row(`Campaign${doc.CampaignNo ? ` (${doc.CampaignNo})` : ''}`, `-${wsMoney(campaignDiscount)}`) : '',
            specialDiscount > 0 ? row('Special Discount', `-${wsMoney(specialDiscount)}`) : '',
            row('BILL AMOUNT', `Tk ${wsMoney(doc.GrandTotal)}`, 'sit-total')
        ]
        .join('');

    // a due left : the UNPAID sign; the delivery token stays (owner 2026-12-14)
    const unpaid = doc.Status !== 'Returned' && doc.DueAmount > 0;
    const creditLeft = doc.Status === 'Returned' ? 0 : (Number(doc.CreditLeft) || 0);

    const paid =
        [
            ...payments.map(x => row(`Paid by ${x.Mode}`, wsMoney(x.Amount))),
            payments.length === 0 && doc.PaidAmount > 0 ? row('Paid', wsMoney(doc.PaidAmount)) : '',
            creditLeft > 0 ? row('Credit Allowed', wsMoney(creditLeft)) : '',
            doc.DueAmount > 0 ? row('Due', wsMoney(doc.DueAmount), 'sit-due') : ''
        ]
        .join('');

    const address =
        [company?.AddressLine1, company?.AddressLine2]
            .map(x => String(x ?? '').trim())
            .filter(x => !!x)
            .join(', ');

    const phone =
        String(company?.Phone || company?.Mobile || '').trim();

    const bike =
        [doc.ModelName, doc.RegistrationNo].filter(x => !!x).join(' : ');

    const height =
        Math.ceil(96 + heightMm + (payments.length + 6) * 4.4 + (doc.Status === 'Returned' || unpaid ? 8 : 0) + (creditLeft > 0 ? 5 : 0));

    return `<section class="pv-page sit-page" data-paper-w="80" data-paper-h="${height}">
${doc.Status === 'Returned' ? '<div class="sit-cancelled">RETURNED</div>' : (unpaid ? '<div class="sit-cancelled">UNPAID</div>' : '')}
<div class="sit-head">
  <div class="sit-company">${e(company?.CompanyName || 'AppCore ERP')}</div>
  ${address ? `<div class="sit-small">${e(address)}</div>` : ''}
  ${doc.BranchName ? `<div class="sit-small">${e(doc.BranchName)}</div>` : ''}
  ${phone ? `<div class="sit-small">${e(phone)}</div>` : ''}
</div>
<div class="sit-title">SERVICE INVOICE</div>
<div class="sit-meta">
  ${row('Invoice', doc.InvoiceNo)}
  ${row('Date', wsDay(doc.InvoiceDate))}
  ${row('Job Card', doc.JobCardNo)}
  ${row('Customer', doc.CustomerName)}
  ${doc.Mobile ? row('Phone', doc.Mobile) : ''}
  ${bike ? row('Bike', bike) : ''}
  ${doc.ChassisNo ? row('Chassis', doc.ChassisNo) : ''}
  ${doc.KmReading ? row('KM', String(doc.KmReading)) : ''}
</div>
<div class="sit-rule"></div>
${body}
<div class="sit-rule"></div>
${totals}
<div class="sit-words">${e(kit.words(doc.GrandTotal))}</div>
${paid ? `<div class="sit-rule"></div>${paid}` : ''}
${doc.ReceiptVoucherNo ? `<div class="sit-small sit-center">Receipt ${e(doc.ReceiptVoucherNo)}</div>` : ''}
${doc.ShowVatOnPrint !== false && vat > 0 && vatOnTop < vat ? `<div class="sit-small sit-center">Prices include VAT ${wsMoney(vat)}</div>` : ''}
${doc.MembershipNo && membershipDiscount > 0 ? `<div class="sit-small sit-center">Membership ${e(doc.MembershipNo)}</div>` : ''}
${doc.DeliveryToken ? `<div class="sit-small sit-center">Delivery Token ${e(doc.DeliveryToken)}</div>` : ''}
<div class="sit-rule"></div>
<div class="sit-thanks">Thank you. Ride safe!</div>
<div class="sit-small sit-center">Printed ${e(kit.now())}</div>
</section>`;
}

const SERVICE_INVOICE_THERMAL_CSS =
    SALES_INVOICE_THERMAL_CSS()
    + `
.sit-group { margin: 1.2mm 0 0.8mm; font-size: 7.4pt; font-weight: 800; letter-spacing: 0.6pt; text-transform: uppercase; }
`;

export const SERVICE_INVOICE_PRINT:
    PrintSourceDef<ServiceInvoice | null> =
{
    key:KEY,

    title:'Service Invoice',

    canRotate:false,

    async load(injector: Injector, id: number | string): Promise<ServiceInvoice | null>
    {
        try
        {
            const invoice =
                await firstValueFrom(injector.get(WsService).getInvoice(String(id)));

            // Terms & Conditions of the invoice (its kept copy;
            // [] = none, or the page switch is OFF)
            (invoice as any).printTerms =
                await loadDocumentTerms(injector, 'SVIN', id);

            return invoice;
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: ServiceInvoice | null): string
    {
        return data ? '' : 'The service invoice could not be loaded.';
    },

    fileName(data: ServiceInvoice | null): string
    {
        return `Service Invoice ${data?.InvoiceNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:'Service Invoice',
            icon:'fas fa-file-invoice',
            render:
                (data: ServiceInvoice | null, kit: PrintKit) =>
                    data ? serviceInvoiceHtml(data, kit) : '',
            css:SERVICE_INVOICE_CSS + DOCUMENT_TERMS_CSS
        },
        {
            key:THERMAL_KEY,
            title:'Receipt (Thermal 80 mm)',
            icon:'fas fa-receipt',
            render:
                (data: ServiceInvoice | null, kit: PrintKit) =>
                    data ? serviceInvoiceThermalHtml(data, kit) : '',
            css:SERVICE_INVOICE_THERMAL_CSS
        }
    ]
};
