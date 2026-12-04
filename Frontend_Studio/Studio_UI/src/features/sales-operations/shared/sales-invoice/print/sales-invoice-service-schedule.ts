//===============================================================
// Sales Invoice - MB : SERVICE SCHEDULE (owner 2026-12-05)
//
// Printed with the invoice (print viewer > document list), so the
// customer knows when to bring the bike. One page per bike sold :
// each free and paid service of its brand's Service Policy with
// its due date and its last date (due date + grace days).
//
// Dates only : no amounts. The rows are the same ones the workshop
// reads on the job card, so the paper and the workshop agree.
//===============================================================

import
{
    PrintKit
}
from '../../../../../shared/print/print.models';

import { plainBikeName, plainCustomerName } from '../../../../../shared/print/customer-name';

import
{
    SalesInvoicePrintData
}
from './sales-invoice.template';

import
{
    SalesInvoiceServiceSchedule
}
from '../sales-invoice.model';


export function serviceScheduleHtml
(
    data:
        SalesInvoicePrintData,
    kit:
        PrintKit,
    options:
    {
        logo:boolean;
        legal:boolean;
        stamp:boolean;
    }
):
    string
{
    const e =
        kit.escape;

    const invoice =
        data.invoice;

    const fact =
        (label: string, value: string, sub: string = ''): string =>
            `<div class="si-fact"><span>${e(label)}</span><b>${e(value || '-')}</b>${sub ? `<i>${e(sub)}</i>` : ''}</div>`;

    const page =
        (bike: SalesInvoiceServiceSchedule): string =>
        {
            const free =
                bike.Rows.filter(row => row.ServiceType === 'Free').length;

            const paid =
                bike.Rows.length - free;

            const rows =
                bike.Rows
                    .map(
                        (row, index) =>
                            `<tr class="${row.ServiceType === 'Free' ? 'ssc-free' : ''}">
  <td class="ssc-c">${index + 1}</td>
  <td><b>${e(row.ServiceName)}</b></td>
  <td class="ssc-c"><span class="ssc-type">${e(row.ServiceType)}</span></td>
  <td class="ssc-c"><b>${e(kit.date(row.DueDate))}</b></td>
  <td class="ssc-c">${e(kit.date(row.LastDate || row.DueDate))}</td>
  <td class="ssc-sign"></td>
</tr>`)
                    .join('');

            const head =
                kit.voucherHead(
                {
                    copy:'Customer Copy',
                    title:'Service Schedule',
                    numberLabel:'Invoice No',
                    number:invoice.InvoiceNo || '-',
                    meta:
                    [
                        { label:'Sale Date', value:kit.date(bike.SaleDate || invoice.InvoiceDate) },
                        { label:'Branch', value:invoice.BranchName },
                        { label:'Brand', value:bike.BrandName || '-' },
                        { label:'Services', value:`${free} Free, ${paid} Paid` }
                    ],
                    status:'',
                    qr:
                        [
                            kit.company?.CompanyName || 'AppCore ERP',
                            'Service Schedule',
                            invoice.InvoiceNo,
                            bike.ChassisNo
                        ]
                        .filter(part => !!part)
                        .join(' | '),
                    logo:options.logo,
                    legal:options.legal
                });

            return `<section class="pv-flow">
<div class="pv-run-head">
${head}
</div>
<div class="pv-body">
<div class="si-cus">
  <div class="si-cus-head">Customer And Bike</div>
  <div class="si-cus-row ssc-facts">
    ${fact('Customer', plainCustomerName(invoice.CustomerName, invoice.CustomerPhone), invoice.CustomerCode)}
    ${fact('Phone', invoice.CustomerPhone)}
    ${fact('Bike', plainBikeName(bike.ModelName), bike.ColorName)}
    ${fact('Chassis No', bike.ChassisNo)}
    ${fact('Engine No', bike.EngineNo)}
  </div>
</div>
<table class="ssc-tab">
  <colgroup><col style="width:10mm"><col><col style="width:22mm"><col style="width:32mm"><col style="width:32mm"><col style="width:42mm"></colgroup>
  <thead>
    <tr><th class="ssc-c">#</th><th>Service</th><th class="ssc-c">Type</th><th class="ssc-c">Due Date</th><th class="ssc-c">Last Date</th><th class="ssc-c">Done On / Sign</th></tr>
  </thead>
  <tbody>${rows}</tbody>
</table>
<div class="ssc-notes">
  <div>Please bring the bike on or before the <b>Last Date</b> of each service.</div>
  <div>A <b>Free</b> service not taken by its Last Date is missed and cannot be claimed later.</div>
  <div>Parts, oil and lubricants are charged as used.</div>
</div>
<div class="vd-after">
${kit.signatures(['Customer', 'Sales Person', 'Authorised By'])}
</div>
</div>
<div class="pv-end">
${options.stamp ? `<div class="pv-printed">${e(invoice.BranchName ? invoice.BranchName + ' · ' : '')}Printed ${e(kit.now())}</div>` : ''}
</div>
</section>`;
        };

    return (data.serviceSchedules ?? [])
        .map(page)
        .join('\n');
}


export function SERVICE_SCHEDULE_CSS():
    string
{
    return `
.ssc-facts { grid-template-columns: 1.6fr 1fr 1.4fr 1.4fr 1.2fr; }
.ssc-tab { width: 100%; margin-top: 4mm; border-collapse: collapse; table-layout: fixed; border: 1px solid #dbe3ef; }
.ssc-tab th { padding: 1.8mm 2mm; background: rgba(37, 99, 235, 0.06); border-bottom: 1px solid #dbe3ef; font-size: 7pt; font-weight: 700; letter-spacing: 0.5pt; text-transform: uppercase; color: #475569; text-align: left; }
.ssc-tab td { padding: 2.2mm 2mm; border-bottom: 1px solid #e2e8f0; font-size: 9pt; line-height: 1.3; color: #0f172a; vertical-align: middle; }
.ssc-tab tr:last-child td { border-bottom: 0; }
.ssc-tab .ssc-c { text-align: center; }
.ssc-tab tr.ssc-free td { background: rgba(34, 197, 94, 0.05); }
.ssc-type { display: inline-block; padding: 0.4mm 3mm; border: 1px solid #fcd34d; border-radius: 3mm; font-size: 7.6pt; font-weight: 700; color: #b45309; }
.ssc-free .ssc-type { border-color: #86efac; color: #15803d; }
.ssc-sign { border-left: 1px dashed #cbd5e1; }
.ssc-notes { margin-top: 4mm; padding: 2mm 3.5mm; border: 1px solid #dbe3ef; border-radius: 2mm; font-size: 8pt; line-height: 1.6; color: #334155; break-inside: avoid; }
`;
}
