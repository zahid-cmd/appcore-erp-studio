//===============================================================
// Delivery Acknowledgement : print source (Print Engine)
//
//   /print-viewer/registration-delivery/<publicId>?doc=registration-delivery
//
// The slip the customer signs when the Registration Acknowledgement
// Slip is handed over. Read from the server by its public id, so
// what prints is what was saved.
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
    DeliveryAcknowledgement
}
from '../models/delivery-acknowledgements.model';

import
{
    DeliveryAcknowledgementsService
}
from '../services/delivery-acknowledgements.service';

import
{
    regPayDay
}
from '../models/registration-payments.model';


const KEY =
    'registration-delivery';

const TITLE =
    'Delivery Acknowledgement';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openDeliveryAcknowledgementPrint(router: Router, publicId: string): string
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

.rda-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; margin: 2.4mm 0 0; border: 1px solid #dbe3f0; border-radius: 1.8mm; overflow: hidden; }
.rda-facts > div { display: flex; flex-direction: column; gap: 0.5mm; min-width: 0; padding: 1.6mm 2.6mm; border-right: 1px solid #edf1f6; border-bottom: 1px solid #edf1f6; margin: 0 -1px -1px 0; }
.rda-facts span { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #64748b; }
.rda-facts b { font-size: 8.6pt; font-weight: 700; color: #0f172a; line-height: 1.25; overflow-wrap: anywhere; }

.rda-title { margin: 4mm 0 1mm; font-size: 7.2pt; font-weight: 800; letter-spacing: 0.7pt; text-transform: uppercase; color: #0b2a5b; }

.rda-item { display: flex; align-items: center; gap: 2.4mm; padding: 2.4mm 3mm; border: 1px solid #dbe3f0; border-radius: 1.8mm; font-size: 9pt; font-weight: 700; color: #0f172a; }
.rda-box { width: 3.6mm; height: 3.6mm; border: 1.2px solid #0f172a; border-radius: 0.6mm; display: inline-flex; align-items: center; justify-content: center; font-size: 8pt; line-height: 1; }

.rda-say { margin-top: 4mm; font-size: 8.4pt; line-height: 1.6; color: #1e293b; }
.rda-fine { margin-top: 2.4mm; font-size: 7pt; color: #64748b; line-height: 1.45; }
.rda-sign { margin-top: 16mm; }
`;

function html(doc: DeliveryAcknowledgement, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const fact =
        (label: string, value: string | number | null | undefined): string =>
            `<div><span>${e(label)}</span><b>${e(value === null || value === undefined || value === '' ? '-' : value)}</b></div>`;

    const company =
        kit.company?.CompanyName ?? '';

    return `<section class="pv-flow" data-watermark="${doc.IsCancelled ? 'CANCELLED' : ''}">

<div class="pv-run-head">
${kit.voucherHead(
    {
        title:TITLE.toUpperCase(),
        numberLabel:'Acknowledgement No',
        number:doc.Code,
        meta:
        [
            { label:'Date', value:regPayDay(doc.DeliveryDate) },
            { label:'Branch', value:doc.BranchName },
            { label:'Sales Invoice', value:doc.SalesInvoiceNo || '-' },
            { label:'Registration Profile', value:doc.ProfileNo }
        ],
        status:doc.IsCancelled ? 'Cancelled' : 'Delivered',
        qr:[TITLE, doc.Code, doc.RegistrationNo, doc.CustomerName].filter(x => !!x).join(' | ')
    })}
</div>

<div class="pv-body">

<div class="rda-title">Customer and Bike</div>
<div class="rda-facts">
${fact('Customer', doc.CustomerName)}
${fact('Mobile', doc.CustomerPhone)}
${fact('Model', doc.ModelName)}
${fact('Colour', doc.ColorName)}
${fact('Chassis No', doc.ChassisNo)}
${fact('Engine No', doc.EngineNo)}
${fact('Registration No', doc.RegistrationNo)}
${fact('Registration Date', regPayDay(doc.RegistrationDate))}
</div>

<div class="rda-title">Handed Over</div>
<div class="rda-item"><span class="rda-box">&#10003;</span>Registration Acknowledgement Slip</div>

<div class="rda-facts">
${fact(doc.ReceivedBy === 'Nominee' ? 'Received By (Nominee)' : 'Received By', doc.ReceivedByName)}
${fact('Mobile', doc.ReceivedByPhone)}
${fact('Delivery Date', regPayDay(doc.DeliveryDate))}
${fact('Registration Type', doc.RegistrationTypeName)}
</div>

<div class="rda-say">I have received the Registration Acknowledgement Slip of the above motor bike${company ? ' from ' + e(company) : ''} in good order.</div>

${doc.Remarks ? `<div class="rda-fine">Remarks : ${e(doc.Remarks)}</div>` : ''}
${doc.IsCancelled ? `<div class="rda-fine">Cancelled : ${e(doc.CancelReason)}</div>` : ''}

<div class="rda-sign">${kit.signatures([doc.ReceivedBy === 'Nominee' ? 'Received By (Nominee)' : 'Received By (Customer)', 'Delivered By', 'Authorized By'])}</div>

</div>

<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>

</section>`;
}

export const REGISTRATION_DELIVERY_PRINT: PrintSourceDef<DeliveryAcknowledgement | null> =
{
    key:KEY,

    title:TITLE,

    canRotate:false,

    async load(injector: Injector, id: number | string): Promise<DeliveryAcknowledgement | null>
    {
        try
        {
            return await firstValueFrom(injector.get(DeliveryAcknowledgementsService).get(String(id)));
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: DeliveryAcknowledgement | null): string
    {
        return data ? '' : 'The delivery acknowledgement could not be loaded.';
    },

    fileName(data: DeliveryAcknowledgement | null): string
    {
        return `${TITLE} ${data?.Code ?? ''}`.trim();
    },

    documents:
    [
        {
            key:KEY,
            title:TITLE,
            icon:'fa-solid fa-file-signature',
            render:
                (data: DeliveryAcknowledgement | null, kit: PrintKit) =>
                    data ? html(data, kit) : '',
            css:CSS
        }
    ]
};
