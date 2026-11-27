//===============================================================
// EMI Claim Collection : print source (Print Engine)
//
//   /print-viewer/emi-claim-collection/<publicId>?doc=emi-claim-collection
//
// The slip of what the supplier of a brand gave against the claim
// sheets. Read from the server by its public id, so what prints is
// what was saved.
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
    EmiClaimCollection,
    emiClaimModeText
}
from '../models/emi-claim-collections.model';

import
{
    EmiClaimCollectionsService
}
from '../services/emi-claim-collections.service';

const KEY =
    'emi-claim-collection';

const TITLE =
    'EMI Claim Collection';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openEmiClaimCollectionPrint(router: Router, publicId: string): string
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
.ecq-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; margin: 2.4mm 0 0; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; }
.ecq-facts > div { display: flex; flex-direction: column; gap: 0.5mm; min-width: 0; padding: 1.6mm 2.6mm; border-right: 1px solid #edf1f6; border-bottom: 1px solid #edf1f6; margin: 0 -1px -1px 0; }
.ecq-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.ecq-facts b { font-size: 8.6pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }
.ecq-say { margin: 3.2mm 0 2mm; font-size: 8.2pt; line-height: 1.5; color: #1e293b; }
.ecq-table { width: 100%; border-collapse: collapse; font-size: 7.8pt; color: #0f172a; }
.ecq-table th { padding: 1.5mm 1.8mm; border: 1px solid #cbd5e1; background: #eef2f7; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.3pt; text-transform: uppercase; text-align: left; color: #0b2a5b; }
.ecq-table td { padding: 1.4mm 1.8mm; border: 1px solid #dbe3f0; vertical-align: top; line-height: 1.3; overflow-wrap: anywhere; }
.ecq-table tr { break-inside: avoid; }
.ecq-table small { display: block; font-size: 6.4pt; color: #64748b; }
.ecq-table .ecq-num { text-align: right; white-space: nowrap; }
.ecq-table .ecq-no { width: 8mm; text-align: center; }
.ecq-table tfoot td { background: #f8fafc; font-weight: 800; }
.ecq-fine { margin-top: 2.4mm; font-size: 7pt; color: #64748b; line-height: 1.45; }
.ecq-sign { margin-top: 16mm; }
`;

function html(doc: EmiClaimCollection, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const fact =
        (label: string, value: string | number | null | undefined): string =>
            `<div><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const adjusted =
        doc.ReceiveMode === 'Adjustment';

    const rows =
        doc.Lines.map((x, i) => `<tr>
<td class="ecq-no">${i + 1}</td>
<td><b>${e(x.SheetNo)}</b><small>${e(emiClaimDay(x.SheetDate))}</small></td>
<td>${e(x.Period || '-')}</td>
<td class="ecq-num">${e(emiClaimMoney(x.BalanceBefore))}</td>
<td class="ecq-num"><b>${e(emiClaimMoney(x.Amount))}</b></td>
<td class="ecq-num">${e(emiClaimMoney(x.BalanceBefore - x.Amount))}</td>
</tr>`).join('');

    const before =
        doc.Lines.reduce((sum, x) => sum + x.BalanceBefore, 0);

    return `<section class="pv-flow" data-watermark="${doc.IsCancelled ? 'CANCELLED' : ''}">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:TITLE.toUpperCase(),
        numberLabel:'Collection No',
        number:doc.CollectionNo,
        meta:
        [
            { label:'Date', value:emiClaimDay(doc.CollectionDate) },
            { label:'Brand', value:doc.BrandName },
            { label:'Received As', value:emiClaimModeText(doc.ReceiveMode) },
            { label:'Branch', value:doc.BranchName }
        ],
        status:doc.IsCancelled ? 'Cancelled' : 'Posted',
        qr:[TITLE, doc.CollectionNo, doc.BrandName, emiClaimMoney(doc.Amount)].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="ecq-facts">
${fact('Brand', doc.BrandName)}
${fact('Received As', emiClaimModeText(doc.ReceiveMode))}
${fact(adjusted ? 'Supplier' : 'Account', adjusted ? doc.SupplierName : doc.DebitLedgerName)}
${fact('Reference No', doc.ReferenceNo)}
${fact('Claim Sheets', doc.SheetCount)}
${fact('Amount (Tk)', emiClaimMoney(doc.Amount))}
${fact('Ledger Debited', `${doc.DebitLedgerCode} - ${doc.DebitLedgerName}`)}
${fact('Status', doc.IsCancelled ? 'Cancelled' : 'Posted')}
</div>
<div class="ecq-say">${adjusted
    ? `The EMI claim of ${e(doc.BrandName)} was adjusted against the payable of ${e(doc.SupplierName)} :`
    : `The EMI claim of ${e(doc.BrandName)} was received from the supplier in ${e(doc.DebitLedgerName)} :`}</div>
<table class="ecq-table">
<thead>
<tr>
<th class="ecq-no">#</th>
<th>Claim Sheet / Date</th>
<th>Sales Period</th>
<th class="ecq-num">Balance Before</th>
<th class="ecq-num">${adjusted ? 'Adjusted' : 'Received'}</th>
<th class="ecq-num">Balance After</th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
<tfoot>
<tr>
<td colspan="3">Total : ${e(doc.Lines.length)} sheet(s)</td>
<td class="ecq-num">${e(emiClaimMoney(before))}</td>
<td class="ecq-num">${e(emiClaimMoney(doc.Amount))}</td>
<td class="ecq-num">${e(emiClaimMoney(before - doc.Amount))}</td>
</tr>
</tfoot>
</table>
${doc.Remarks ? `<div class="ecq-fine">Remarks : ${e(doc.Remarks)}</div>` : ''}
${doc.IsCancelled ? `<div class="ecq-fine">Cancelled : ${e(doc.CancelReason)}</div>` : ''}
<div class="ecq-sign">${kit.signatures(['Prepared By', 'Checked By', 'Authorized By'])}</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const EMI_CLAIM_COLLECTION_PRINT: PrintSourceDef<EmiClaimCollection | null> =
{
    key:KEY,

    title:TITLE,

    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<EmiClaimCollection | null>
    {
        try
        {
            return await firstValueFrom(injector.get(EmiClaimCollectionsService).get(String(id)));
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: EmiClaimCollection | null): string
    {
        return data ? '' : 'The collection could not be loaded.';
    },

    fileName(data: EmiClaimCollection | null): string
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
                (data: EmiClaimCollection | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS
        }
    ]
};
