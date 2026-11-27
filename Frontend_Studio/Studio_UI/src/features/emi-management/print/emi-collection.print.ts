//===============================================================
// EMI Collection : print source (Print Engine)
//
//   /print-viewer/emi-collection/<publicId>?doc=emi-collection
//
// The money receipt of the instalments a customer paid on an
// In-House EMI agreement. Read from the server by its public id,
// so what prints is what was saved.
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
    emiClaimDay,
    emiClaimMoney
}
from '../models/emi-claim-sheets.model';

import
{
    EmiCollection
}
from '../models/emi-collections.model';

import
{
    EmiCollectionsService
}
from '../services/emi-collections.service';

const KEY =
    'emi-collection';

const TITLE =
    'EMI Collection';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openEmiCollectionPrint(router: Router, publicId: string): string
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

const CSS = `
.pv-page-inner { padding: 7mm 8mm 6mm; }
.ecp-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; margin: 2.4mm 0 0; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; }
.ecp-facts > div { display: flex; flex-direction: column; gap: 0.5mm; min-width: 0; padding: 1.6mm 2.6mm; border-right: 1px solid #edf1f6; border-bottom: 1px solid #edf1f6; margin: 0 -1px -1px 0; }
.ecp-facts > div.ecp-wide { grid-column: span 2; }
.ecp-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.ecp-facts b { font-size: 8.6pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }
.ecp-say { margin: 3.2mm 0 2mm; font-size: 8.2pt; line-height: 1.5; color: #1e293b; }
.ecp-table { width: 100%; border-collapse: collapse; font-size: 7.8pt; color: #0f172a; }
.ecp-table th { padding: 1.5mm 1.8mm; border: 1px solid #cbd5e1; background: #eef2f7; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.3pt; text-transform: uppercase; text-align: left; color: #0b2a5b; }
.ecp-table td { padding: 1.4mm 1.8mm; border: 1px solid #dbe3f0; vertical-align: top; line-height: 1.3; }
.ecp-table tr { break-inside: avoid; }
.ecp-table .ecp-num { text-align: right; white-space: nowrap; }
.ecp-table .ecp-no { width: 8mm; text-align: center; }
.ecp-table tfoot td { background: #f8fafc; font-weight: 800; }
.ecp-fine { margin-top: 2.4mm; font-size: 7pt; color: #64748b; line-height: 1.45; }
.ecp-sign { margin-top: 16mm; }
`;

function html(doc: EmiCollection, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const money =
        emiClaimMoney;

    const fact =
        (label: string, value: string | number | null | undefined, wide = false): string =>
            `<div${wide ? ' class="ecp-wide"' : ''}><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const early =
        doc.IsEarlyClose;

    const rows =
        doc.Lines.map(x => `<tr>
<td class="ecp-no">${e(x.InstalmentNo)}</td>
<td>${e(emiClaimDay(x.DueDate))}</td>
<td class="ecp-num">${e(x.Principal > 0 ? money(x.Principal) : '-')}</td>
<td class="ecp-num">${e(x.Interest > 0 ? money(x.Interest) : '-')}</td>
${early ? `<td class="ecp-num">${e(x.Rebate > 0 ? money(x.Rebate) : '-')}</td>` : ''}
<td class="ecp-num">${e(x.Penalty > 0 ? money(x.Penalty) : '-')}</td>
<td class="ecp-num"><b>${e(money(x.Amount))}</b></td>
</tr>`).join('');

    return `<section class="pv-flow" data-watermark="${doc.IsCancelled ? 'CANCELLED' : ''}">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:(early ? 'EMI Early Close Receipt' : 'EMI Money Receipt').toUpperCase(),
        numberLabel:'Receipt No',
        number:doc.CollectionNo,
        meta:
        [
            { label:'Date', value:emiClaimDay(doc.CollectionDate) },
            { label:'EMI Agreement', value:doc.AgreementNo },
            { label:'Invoice No', value:doc.InvoiceNo }
        ],
        status:doc.IsCancelled ? 'Cancelled' : 'Posted',
        qr:[TITLE, doc.CollectionNo, doc.CustomerName, money(doc.Amount)].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="ecp-facts">
${fact('Customer', doc.CustomerName, true)}
${fact('EMI Agreement', doc.AgreementNo)}
${fact('Invoice No', doc.InvoiceNo)}
${fact('Received In', doc.ReceivedIn, true)}
${fact('Installment No', doc.InstalmentNos)}
${fact('Date', emiClaimDay(doc.CollectionDate))}
${fact('Principal (Tk)', money(doc.Principal))}
${fact('Interest (Tk)', money(doc.Interest))}
${fact('Late Penalty (Tk)', money(doc.Penalty))}
${fact('Total Received (Tk)', money(doc.Amount))}
</div>
<div class="ecp-say">Received from ${e(doc.CustomerName)} Tk ${e(money(doc.Amount))} against the installments of EMI agreement ${e(doc.AgreementNo)}${early ? ' (closed early)' : ''} :</div>
<table class="ecp-table">
<thead>
<tr>
<th class="ecp-no">#</th>
<th>Due Date</th>
<th class="ecp-num">Principal</th>
<th class="ecp-num">Interest</th>
${early ? '<th class="ecp-num">Interest Rebate</th>' : ''}
<th class="ecp-num">Late Penalty</th>
<th class="ecp-num">Received</th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
<tfoot>
<tr>
<td colspan="2">Total : ${e(doc.Lines.length)} installment(s)</td>
<td class="ecp-num">${e(money(doc.Principal))}</td>
<td class="ecp-num">${e(money(doc.Interest))}</td>
${early ? `<td class="ecp-num">${e(money(doc.Rebate))}</td>` : ''}
<td class="ecp-num">${e(money(doc.Penalty))}</td>
<td class="ecp-num">${e(money(doc.Amount))}</td>
</tr>
</tfoot>
</table>
${doc.Remarks ? `<div class="ecp-fine">Remarks : ${e(doc.Remarks)}</div>` : ''}
${doc.IsCancelled ? `<div class="ecp-fine">Cancelled : ${e(doc.CancelReason)}</div>` : ''}
<div class="ecp-sign">${kit.signatures(['Customer', 'Received By', 'Authorized By'])}</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const EMI_COLLECTION_PRINT: PrintSourceDef<EmiCollection | null> =
{
    key:KEY,
    title:TITLE,
    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<EmiCollection | null>
    {
        try
        {
            return await firstValueFrom(injector.get(EmiCollectionsService).get(String(id)));
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: EmiCollection | null): string
    {
        return data ? '' : 'The collection could not be loaded.';
    },

    fileName(data: EmiCollection | null): string
    {
        return `${TITLE} ${data?.CollectionNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:TITLE,
            icon:'fa-solid fa-hand-holding-dollar',
            render:
                (data: EmiCollection | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS
        }
    ]
};
