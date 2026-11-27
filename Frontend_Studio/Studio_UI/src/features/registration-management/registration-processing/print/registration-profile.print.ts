//===============================================================
// Registration Profile : the full profile on the Print Engine
// (from the sale to the delivery of the Registration
// Acknowledgement Slip). Opened from the profile's full page view.
// Registered in shared/print/print-registry.ts.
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
from '../../../../shared/print/print.models';

import
{
    REGISTRATION_STAGE_NAMES,
    RegistrationProfileDetail
}
from '../models/registration-profiles.model';

import
{
    RegistrationProfilesService
}
from '../services/registration-profiles.service';

import
{
    regPayDay
}
from '../models/registration-payments.model';


const KEY =
    'registration-profile';

const TITLE =
    'Registration Profile';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openRegistrationProfilePrint(router: Router, publicId: string): string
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
.pv-page-inner { padding: 7mm 9mm 6mm; }

.rpp-title { margin: 3.6mm 0 1mm; font-size: 7.4pt; font-weight: 800; letter-spacing: 0.7pt; text-transform: uppercase; color: #0b2a5b; }

.rpp-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; }
.rpp-facts > div { display: flex; flex-direction: column; gap: 0.5mm; min-width: 0; padding: 1.5mm 2.6mm; border-right: 1px solid #edf1f6; border-bottom: 1px solid #edf1f6; margin: 0 -1px -1px 0; }
.rpp-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.rpp-facts b { font-size: 8.4pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }

.rpp-table { width: 100%; border-collapse: collapse; font-size: 8pt; }
.rpp-table th { padding: 1.4mm 2mm; border: 1px solid #dbe3f0; background: #f1f5fb; font-size: 6.6pt; font-weight: 800; letter-spacing: 0.5pt; text-transform: uppercase; color: #334155; text-align: left; }
.rpp-table td { padding: 1.4mm 2mm; border: 1px solid #e6ecf5; color: #0f172a; vertical-align: top; }
.rpp-table .r { text-align: right; font-variant-numeric: tabular-nums; }
.rpp-table .c { text-align: center; }
.rpp-table .off { color: #94a3b8; }
.rpp-table tr.sum td { font-weight: 800; background: #f8fafc; }

.rpp-fine { margin-top: 2mm; font-size: 7pt; color: #64748b; line-height: 1.45; }
.rpp-sign { margin-top: 14mm; }
`;

function html(doc: RegistrationProfileDetail, kit: PrintKit): string
{
    const p =
        doc.Profile;

    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const fact =
        (label: string, value: string | number | null | undefined): string =>
            `<div><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const status =
        REGISTRATION_STAGE_NAMES[p.Status] || p.Status;

    const pay =
        (type: string) => doc.Payments.find(x => x.PaymentType === type) ?? null;

    // One row of the steps table
    const step =
        (no: number, name: string, done: boolean, date: string, docNo: string, voucher: string, amount: string): string =>
            `<tr${done ? '' : ' class="off"'}>
<td class="c">${no}</td>
<td>${e(name)}</td>
<td class="c">${done ? e(regPayDay(date) || '-') : 'Not yet'}</td>
<td>${done ? e(docNo || '-') : ''}</td>
<td>${done ? e(voucher || '-') : ''}</td>
<td class="r">${done ? e(amount) : ''}</td>
</tr>`;

    const payStep =
        (no: number, name: string, type: string): string =>
        {
            const x =
                pay(type);

            return step(no, name, !!x, x?.PaymentDate ?? '', x?.Code ?? '', x?.PaymentVoucherNo ?? '', x ? kit.money(x.Amount) : '');
        };

    const done =
        doc.Completion;

    const given =
        doc.Delivery;

    return `<section class="pv-flow" data-watermark="${p.Status === 'Cancelled' ? 'CANCELLED' : ''}">

<div class="pv-run-head">
${kit.voucherHead(
    {
        title:TITLE.toUpperCase(),
        numberLabel:'Profile No',
        number:p.ProfileNo,
        meta:
        [
            { label:'Date', value:regPayDay(p.ProfileDate) },
            { label:'Branch', value:p.BranchName },
            { label:'Sales Invoice', value:p.SalesInvoiceNo || '-' },
            { label:'Registration No', value:done?.RegistrationNo || '-' }
        ],
        status,
        qr:[TITLE, p.ProfileNo, p.ChassisNo, done?.RegistrationNo ?? '', p.CustomerName].filter(x => !!x).join(' | ')
    })}
</div>

<div class="pv-body">

<div class="rpp-title">1. Sale</div>
<div class="rpp-facts">
${fact('Customer', p.CustomerName)}
${fact('Customer Code', p.CustomerCode)}
${fact('Mobile', p.CustomerPhone)}
${fact('Salesman', p.SalesmanName)}
${fact('Model', p.ModelName)}
${fact('Colour', p.ColorName)}
${fact('Chassis No', p.ChassisNo)}
${fact(p.VehiclePower === 'Electric' ? 'Motor No' : 'Engine No', p.EngineNo)}
${fact('Sales Invoice', p.SalesInvoiceNo)}
${fact('Invoice Date', regPayDay(p.SalesInvoiceDate))}
${fact('Customer File', p.CustomerFileNo)}
${fact('Registration Type', `${p.RegistrationTypeName}${p.ValidityYears ? ' (' + p.ValidityYears + ' years)' : ''}`)}
${fact('Charged to the Customer', kit.money(p.Amount))}
${fact('Collected', kit.money(p.CollectedAmount))}
${fact('Status', status)}
${fact('Status Since', regPayDay(p.StatusDate))}
</div>

<div class="rpp-title">2. Registration Processing</div>
<table class="rpp-table">
<thead>
<tr><th class="c" style="width:7mm">#</th><th>Step</th><th class="c" style="width:24mm">Date</th><th>Document No</th><th>Voucher No</th><th class="r" style="width:26mm">Amount</th></tr>
</thead>
<tbody>
${payStep(1, 'Registration Fees paid', 'Fees')}
${payStep(2, 'BRTA Tips paid', 'Tips')}
${step(3, 'Registration Completed', !!done, done?.RegistrationDate ?? '', done?.RegistrationNo ?? '', done?.JournalVoucherNo ?? '', done && done.JournalVoucherNo ? `Commission ${kit.money(done.CommissionAmount)} / Surplus ${kit.money(done.SurplusAmount)}` : '')}
${payStep(4, 'Registration Commission paid', 'Commission')}
</tbody>
</table>

<div class="rpp-title">3. Delivery</div>
${given
    ? `<div class="rpp-facts">
${fact('Acknowledgement No', given.Code)}
${fact('Delivery Date', regPayDay(given.DeliveryDate))}
${fact(given.ReceivedBy === 'Nominee' ? 'Received By (Nominee)' : 'Received By', given.ReceivedByName)}
${fact('Mobile', given.ReceivedByPhone)}
</div>
<div class="rpp-fine">Handed over : Registration Acknowledgement Slip.${given.Remarks ? ' Remarks : ' + e(given.Remarks) : ''}</div>`
    : `<div class="rpp-fine">The Registration Acknowledgement Slip is not delivered yet.</div>`}

<div class="rpp-title">Money</div>
<table class="rpp-table">
<tbody>
<tr><td>Charged to the customer</td><td class="r" style="width:34mm">${e(kit.money(p.Amount))}</td></tr>
<tr><td>BRTA Registration Fees</td><td class="r">${e(kit.money(p.BrtaFees))}</td></tr>
<tr><td>Submission Charges</td><td class="r">${e(kit.money(p.SubmissionCharges))}</td></tr>
<tr><td>BRTA Tips</td><td class="r">${e(kit.money(p.BrtaTips))}</td></tr>
<tr><td>Registration Commission</td><td class="r">${e(kit.money(p.RegistrationCommission))}</td></tr>
<tr class="sum"><td>Surplus</td><td class="r">${e(kit.money(p.Surplus))}</td></tr>
</tbody>
</table>

${p.Status === 'Cancelled' && p.CancelReason ? `<div class="rpp-fine">Cancelled : ${e(p.CancelReason)}</div>` : ''}

<div class="rpp-sign">${kit.signatures(['Prepared By', 'Checked By', 'Authorized By'])}</div>

</div>

<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>

</section>`;
}

export const REGISTRATION_PROFILE_PRINT: PrintSourceDef<RegistrationProfileDetail | null> =
{
    key:KEY,

    title:TITLE,

    canRotate:false,

    async load(injector: Injector, id: number | string): Promise<RegistrationProfileDetail | null>
    {
        try
        {
            return await firstValueFrom(injector.get(RegistrationProfilesService).getDetail(String(id)));
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: RegistrationProfileDetail | null): string
    {
        return data ? '' : 'The registration profile could not be loaded.';
    },

    fileName(data: RegistrationProfileDetail | null): string
    {
        return `${TITLE} ${data?.Profile.ProfileNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:TITLE,
            icon:'fa-solid fa-folder-tree',
            render:
                (data: RegistrationProfileDetail | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS
        }
    ]
};
