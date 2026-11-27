//===============================================================
// EMI Claim Sheet : print source (Print Engine)
//
//   /print-viewer/emi-claim-sheet/<publicId>?doc=emi-claim-sheet
//
// The statement given to the supplier of a brand : the EMI sales
// of the period with the claim of each. Read from the server by
// its public id, so what prints is what was saved.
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
    EmiClaimSheet,
    emiClaimDay,
    emiClaimMoney
}
from '../models/emi-claim-sheets.model';

import
{
    EmiClaimSheetsService
}
from '../services/emi-claim-sheets.service';

const KEY =
    'emi-claim-sheet';

const TITLE =
    'EMI Claim Sheet';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openEmiClaimSheetPrint(router: Router, publicId: string): string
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
.ecp-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.ecp-facts b { font-size: 8.6pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }
.ecp-say { margin: 3.2mm 0 2mm; font-size: 8.2pt; line-height: 1.5; color: #1e293b; }
.ecp-table { width: 100%; border-collapse: collapse; font-size: 7.4pt; color: #0f172a; }
.ecp-table th { padding: 1.5mm 1.6mm; border: 1px solid #cbd5e1; background: #eef2f7; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.3pt; text-transform: uppercase; text-align: left; color: #0b2a5b; }
.ecp-table td { padding: 1.3mm 1.6mm; border: 1px solid #dbe3f0; vertical-align: top; line-height: 1.3; overflow-wrap: anywhere; }
.ecp-table tr { break-inside: avoid; }
.ecp-table small { display: block; font-size: 6.4pt; color: #64748b; }
.ecp-table .ecp-num { text-align: right; white-space: nowrap; }
.ecp-table .ecp-no { width: 6mm; text-align: center; }
.ecp-table tfoot td { background: #f8fafc; font-weight: 800; }
.ecp-fine { margin-top: 2.4mm; font-size: 7pt; color: #64748b; line-height: 1.45; }
.ecp-sign { margin-top: 16mm; }
`;

function html(doc: EmiClaimSheet, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const fact =
        (label: string, value: string | number | null | undefined): string =>
            `<div><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    // from the approval on : what the supplier agreed to
    const approved =
        doc.Status !== 'Draft' && doc.Status !== 'Submitted' && doc.Status !== 'Cancelled';

    const rows =
        doc.Lines.map((x, i) => `<tr>
<td class="ecp-no">${i + 1}</td>
<td><b>${e(x.InvoiceNo)}</b><small>${e(emiClaimDay(x.InvoiceDate))}</small></td>
<td>${e(x.CustomerName)}<small>${e(x.CustomerPhone)}</small></td>
<td>${e(x.ItemText)}</td>
<td>${e(x.CardName || '-')}<small>${x.TenureMonths ? e(x.TenureMonths) + ' months' : ''}</small></td>
<td>${e(x.SchemeCode || '-')}</td>
<td class="ecp-num">${e(emiClaimMoney(x.ClaimCharge))}</td>
<td class="ecp-num">${e(emiClaimMoney(x.ClaimInterest))}</td>
<td class="ecp-num"><b>${e(emiClaimMoney(x.ClaimAmount))}</b></td>
${approved ? `<td class="ecp-num"><b>${e(emiClaimMoney(x.ApprovedAmount))}</b>${x.CutReason ? `<small>${e(x.CutReason)}</small>` : ''}</td>` : ''}
</tr>`).join('');

    const company =
        kit.company?.CompanyName ?? '';

    return `<section class="pv-flow" data-watermark="${doc.Status === 'Cancelled' ? 'CANCELLED' : doc.Status === 'Draft' ? 'DRAFT' : ''}">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:TITLE.toUpperCase(),
        numberLabel:'Sheet No',
        number:doc.SheetNo,
        meta:
        [
            { label:'Sheet Date', value:emiClaimDay(doc.SheetDate) },
            { label:'Brand', value:doc.BrandName },
            { label:'Sales From', value:emiClaimDay(doc.PeriodFrom) },
            { label:'Sales To', value:emiClaimDay(doc.PeriodTo) }
        ],
        status:doc.Status,
        qr:[TITLE, doc.SheetNo, doc.BrandName, emiClaimMoney(doc.ClaimTotal)].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="ecp-facts">
${fact('Brand', doc.BrandName)}
${fact('EMI Sales', doc.SaleCount)}
${fact('Claim on Card Charge', emiClaimMoney(doc.ClaimCharge))}
${fact('Claim on Interest', emiClaimMoney(doc.ClaimInterest))}
${fact('Total Claim (Tk)', emiClaimMoney(doc.ClaimTotal))}
${approved ? fact('Approved (Tk)', emiClaimMoney(doc.ApprovedTotal)) : fact('Status', doc.Status)}
${approved ? fact('Approval Date', emiClaimDay(doc.ApprovalDate)) : fact('Period', `${emiClaimDay(doc.PeriodFrom)} - ${emiClaimDay(doc.PeriodTo)}`)}
${approved ? fact('Collected (Tk)', emiClaimMoney(doc.CollectedTotal)) : fact('Branch', doc.BranchName)}
</div>
<div class="ecp-say">${company ? e(company) + ' claims' : 'We claim'} the EMI reimbursement of the following sales of ${e(doc.BrandName)}, as per the EMI reimbursement scheme of each sale.</div>
<table class="ecp-table">
<thead>
<tr>
<th class="ecp-no">#</th>
<th>Invoice No / Date</th>
<th>Customer</th>
<th>Model / Chassis</th>
<th>Card / Tenure</th>
<th>Scheme</th>
<th class="ecp-num">Card Charge</th>
<th class="ecp-num">Interest</th>
<th class="ecp-num">Claim</th>
${approved ? '<th class="ecp-num">Approved</th>' : ''}
</tr>
</thead>
<tbody>
${rows}
</tbody>
<tfoot>
<tr>
<td colspan="6">Total : ${e(doc.SaleCount)} sale(s)</td>
<td class="ecp-num">${e(emiClaimMoney(doc.ClaimCharge))}</td>
<td class="ecp-num">${e(emiClaimMoney(doc.ClaimInterest))}</td>
<td class="ecp-num">${e(emiClaimMoney(doc.ClaimTotal))}</td>
${approved ? `<td class="ecp-num">${e(emiClaimMoney(doc.ApprovedTotal))}</td>` : ''}
</tr>
</tfoot>
</table>
${doc.Remarks ? `<div class="ecp-fine">Remarks : ${e(doc.Remarks)}</div>` : ''}
${doc.Status === 'Cancelled' ? `<div class="ecp-fine">Cancelled : ${e(doc.CancelReason)}</div>` : ''}
${doc.WrittenOffTotal > 0 ? `<div class="ecp-fine">Balance closed on ${e(emiClaimDay(doc.CloseDate))} : Tk ${e(emiClaimMoney(doc.WrittenOffTotal))} written off. ${e(doc.CloseReason)}</div>` : ''}
<div class="ecp-sign">${kit.signatures(['Prepared By', 'Checked By', 'Authorized By', 'Received By (Supplier)'])}</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const EMI_CLAIM_SHEET_PRINT: PrintSourceDef<EmiClaimSheet | null> =
{
    key:KEY,

    title:TITLE,

    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<EmiClaimSheet | null>
    {
        try
        {
            return await firstValueFrom(injector.get(EmiClaimSheetsService).get(String(id)));
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: EmiClaimSheet | null): string
    {
        return data ? '' : 'The claim sheet could not be loaded.';
    },

    fileName(data: EmiClaimSheet | null): string
    {
        return `${TITLE} ${data?.SheetNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:TITLE,
            icon:'fa-solid fa-file-lines',
            render:
                (data: EmiClaimSheet | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS
        }
    ]
};
