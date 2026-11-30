//===============================================================
// EMI Agreement : print source (Print Engine)
//
//   /print-viewer/emi-agreement/<publicId>?doc=emi-agreement
//
// The agreement of an In-House EMI sale and its instalments, as
// they stand now (what is paid, what is left, what is late). Read
// from the server by its public id.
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
    EmiAgreement,
    emiAgreementDate,
    emiAgreementMoney
}
from '../models/emi-agreements.model';

import
{
    emiInterestText
}
from '../models/emi-plans.model';

import
{
    EmiAgreementsService
}
from '../services/emi-agreements.service';

const KEY =
    'emi-agreement';

const TITLE =
    'EMI Agreement';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openEmiAgreementPrint(router: Router, publicId: string): string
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
.eaq-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; margin: 2.4mm 0 0; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; }
.eaq-facts > div { display: flex; flex-direction: column; gap: 0.5mm; min-width: 0; padding: 1.6mm 2.6mm; border-right: 1px solid #edf1f6; border-bottom: 1px solid #edf1f6; margin: 0 -1px -1px 0; }
.eaq-facts > div.eaq-wide { grid-column: span 2; }
.eaq-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.eaq-facts b { font-size: 8.6pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }
.eaq-say { margin: 3.2mm 0 2mm; font-size: 8.2pt; line-height: 1.5; color: #1e293b; }
.eaq-table { width: 100%; border-collapse: collapse; font-size: 7.8pt; color: #0f172a; }
.eaq-table th { padding: 1.5mm 1.8mm; border: 1px solid #cbd5e1; background: #eef2f7; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.3pt; text-transform: uppercase; text-align: left; color: #0b2a5b; }
.eaq-table td { padding: 1.3mm 1.8mm; border: 1px solid #dbe3f0; vertical-align: top; line-height: 1.3; }
.eaq-table tr { break-inside: avoid; }
.eaq-table .eaq-num { text-align: right; white-space: nowrap; }
.eaq-table .eaq-no { width: 8mm; text-align: center; }
.eaq-table tfoot td { background: #f8fafc; font-weight: 800; }
.eaq-fine { margin-top: 2.4mm; font-size: 7pt; color: #64748b; line-height: 1.45; }
.eaq-sign { margin-top: 16mm; }
`;

function penaltyText(a: EmiAgreement): string
{
    if (a.PenaltyType === 'None')
    {
        return 'No penalty';
    }

    const rule =
        a.PenaltyType === 'Fixed' && a.PenaltyRecurring ? `Tk ${emiAgreementMoney(a.PenaltyValue)} for every month an installment is late`
            : a.PenaltyType === 'Fixed' ? `Tk ${emiAgreementMoney(a.PenaltyValue)} each late installment`
            : `${a.PenaltyValue}% of the unpaid installment for every started 30 days`;

    return a.GraceDays > 0 ? `${rule}, after ${a.GraceDays} days` : rule;
}

function html(a: EmiAgreement, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const money =
        emiAgreementMoney;

    const fact =
        (label: string, value: string | number | null | undefined, wide = false): string =>
            `<div${wide ? ' class="eaq-wide"' : ''}><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const sum =
        { Principal:0, Interest:0, Amount:0, Paid:0, Balance:0 };

    const rows =
        a.Instalments.map(x =>
        {
            sum.Principal += x.Principal;
            sum.Interest += x.Interest;
            sum.Amount += x.Amount;
            sum.Paid += x.Paid;
            sum.Balance += x.Balance;

            return `<tr>
<td class="eaq-no">${e(x.InstalmentNo)}</td>
<td>${e(emiAgreementDate(x.DueDate))}</td>
<td class="eaq-num">${e(money(x.Principal))}</td>
<td class="eaq-num">${e(money(x.Interest))}</td>
<td class="eaq-num"><b>${e(money(x.Amount))}</b></td>
<td class="eaq-num">${e(x.Paid > 0 ? money(x.Paid) : '-')}</td>
<td class="eaq-num">${e(money(x.Balance))}</td>
<td>${e(x.Status)}${x.DaysLate > 0 ? e(` (${x.DaysLate} days)`) : ''}</td>
</tr>`;
        }).join('');

    return `<section class="pv-flow" data-watermark="${a.Status === 'Cancelled' ? 'CANCELLED' : ''}">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:TITLE.toUpperCase(),
        numberLabel:'Agreement No',
        number:a.AgreementNo,
        meta:
        [
            { label:'Date', value:emiAgreementDate(a.AgreementDate) },
            { label:'Invoice No', value:a.InvoiceNo },
            { label:'Branch', value:a.BranchName }
        ],
        status:a.Status,
        qr:[TITLE, a.AgreementNo, a.CustomerName, money(a.Balance)].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="eaq-facts">
${fact('Customer', a.CustomerName, true)}
${fact('Phone', a.CustomerPhone)}
${fact('EMI Plan', `${a.PlanCode} ${a.PlanName}`.trim())}
${fact('Interest', emiInterestText(a), true)}
${fact('Late Penalty', penaltyText(a), true)}
${fact('Invoice Total (Tk)', money(a.InvoiceTotal))}
${fact('Down Payment (Tk)', money(a.DownPayment))}
${fact('Financed Amount (Tk)', money(a.FinancedAmount))}
${fact('Interest (Tk)', money(a.InterestTotal))}
${fact('Installments', `${a.Months} x Tk ${money(a.InstalmentAmount)}`)}
${fact('Collected (Tk)', money(a.Paid))}
${fact('Overdue (Tk)', a.OverdueAmount > 0 ? money(a.OverdueAmount) : '-')}
${fact('Balance to Collect (Tk)', money(a.Balance))}
</div>
<div class="eaq-say">The installments of the agreement, as they stand on ${e(kit.now())} :</div>
<table class="eaq-table">
<thead>
<tr>
<th class="eaq-no">#</th>
<th>Due Date</th>
<th class="eaq-num">Principal</th>
<th class="eaq-num">Interest</th>
<th class="eaq-num">Installment</th>
<th class="eaq-num">Paid</th>
<th class="eaq-num">Balance</th>
<th>Status</th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
<tfoot>
<tr>
<td colspan="2">Total : ${e(a.Instalments.length)} installment(s)</td>
<td class="eaq-num">${e(money(sum.Principal))}</td>
<td class="eaq-num">${e(money(sum.Interest))}</td>
<td class="eaq-num">${e(money(sum.Amount))}</td>
<td class="eaq-num">${e(money(sum.Paid))}</td>
<td class="eaq-num">${e(money(sum.Balance))}</td>
<td></td>
</tr>
</tfoot>
</table>
${a.PenaltyDue > 0 ? `<div class="eaq-fine">Late penalty as of today : Tk ${e(money(a.PenaltyDue))} (not in the balance above).</div>` : ''}
${a.Status === 'Cancelled' && a.CancelReason ? `<div class="eaq-fine">Cancelled : ${e(a.CancelReason)}</div>` : ''}
<div class="eaq-sign">${kit.signatures(['Customer', 'Prepared By', 'Authorized By'])}</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const EMI_AGREEMENT_PRINT: PrintSourceDef<EmiAgreement | null> =
{
    key:KEY,
    title:TITLE,
    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<EmiAgreement | null>
    {
        try
        {
            return await firstValueFrom(injector.get(EmiAgreementsService).getById(String(id)));
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: EmiAgreement | null): string
    {
        return data ? '' : 'The EMI agreement could not be loaded.';
    },

    fileName(data: EmiAgreement | null): string
    {
        return `${TITLE} ${data?.AgreementNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:TITLE,
            icon:'fa-solid fa-file-contract',
            render:
                (data: EmiAgreement | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS
        }
    ]
};
