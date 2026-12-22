//===============================================================
// Sales Invoices : print source (Print Engine), shared by SP /
// AC / MB. Each page's print file calls salesInvoicePrintSource
// with its config and service :
//
//   /print-viewer/sales-invoices-<type>/<id>?doc=sales-invoice
//   /print-viewer/sales-invoices-<type>/<id>?doc=sales-invoice-thermal
//
// Four documents :
//   sales-invoice          A4 Sales Invoice - Customer Copy (default)
//   sales-invoice-office   A4 Sales Invoice - Office Copy
//   money-receipt          A4 Money Receipt - Customer (Receipt
//                          Voucher number)
//   sales-invoice-thermal  80 mm receipt (sales-invoice-thermal.template)
//
// Printable : Approved, Posted; Cancelled with a CANCELLED
// watermark. Draft is refused. Logo / BIN-TIN / printed stamp
// follow the company print switches (System Configuration,
// Accounts & Finance).
//===============================================================

import { plainBikeName } from '../../../../../shared/print/customer-name';

import
{
    serviceScheduleHtml,
    SERVICE_SCHEDULE_CSS
}
from './sales-invoice-service-schedule';

import
{
    SalesInvoiceServiceSchedule
}
from '../sales-invoice.model';

import
{
    Membership
}
from '../../../../membership-management/membership-assignment/models/membership-status.model';

import
{
    MembershipStatusService
}
from '../../../../membership-management/membership-assignment/services/membership-status.service';

import
{
    membershipAwardHtml,
    membershipFormHtml,
    MEMBERSHIP_AWARD_SHARED_CSS,
    MEMBERSHIP_FORM_SHARED_CSS
}
from '../../../../membership-management/membership-assignment/print/membership-certificate.print';

import
{
    Injector,
    Type
}
from '@angular/core';

import
{
    firstValueFrom,
    of
}
from 'rxjs';

import
{
    catchError
}
from 'rxjs/operators';

import
{
    ReceiptVoucherService
}
from '../../../../accounts-finance/voucher-management/services/receipt-voucher.service';

import
{
    AccountingLookupService
}
from '../../../../../shared/components/accounting/accounting-lookup.service';

import
{
    VoucherLedger
}
from '../../../../../shared/components/accounting/accounting.models';

import
{
    PrintKit
}
from '../../../../../shared/print/print.models';

import
{
    RvPrintData
}
from '../../../../accounts-finance/voucher-management/print/receipt-voucher-print.helpers';

import
{
    moneyReceiptDocument
}
from '../../../../accounts-finance/voucher-management/print/money-receipt/money-receipt.adapter';

import
{
    slipDocumentHtml
}
from '../../../../../shared/print/templates/slip/slip.template';

import
{
    SLIP_DOCUMENT_CSS
}
from '../../../../../shared/print/templates/slip/slip.styles';

import
{
    SlipDocument
}
from '../../../../../shared/print/templates/slip/slip-print.model';

import
{
    loadDocumentTerms
}
from '../../../../../shared/print/document-terms';

import
{
    SalesInvoiceService
}
from '../sales-invoice.service';

import
{
    SalesInvoicePageConfig
}
from '../sales-invoice.config';

import
{
    VOUCHER_SWITCH,
    VoucherSwitchesService,
    switchOn
}
from '../../../../../shared/components/accounting/voucher-switches';

import
{
    BikeDeliveriesService
}
from '../../../motor-bike-sales/services/bike-deliveries.service';

import
{
    BikeDelivery,
    BikeDeliverySheet
}
from '../../../motor-bike-sales/models/bike-deliveries.model';

import
{
    BIKE_DELIVERY_CSS,
    blankPdiSheetHtml,
    challanHtml
}
from '../../../motor-bike-sales/print/bike-deliveries.print';

import
{
    SalesInvoice
}
from '../sales-invoice.model';

import
{
    PrintSourceDef
}
from '../../../../../shared/print/print.models';

import
{
    SalesInvoicePrintData,
    SALES_INVOICE_DOCUMENT_CSS,
    salesInvoiceDocumentHtml,
    salesInvoiceDocumentSheet,
    salesInvoiceTitle,
    salesMoneyReceiptHtml
}
from './sales-invoice.template';

import
{
    SALES_INVOICE_THERMAL_CSS,
    salesInvoiceThermalHtml
}
from './sales-invoice-thermal.template';

import
{
    hasPerBike,
    perBikeData,
    perBikeLines
}
from './sales-invoice-per-bike';


//===============================================================
// Money Receipt (2026-11-22) : one design - the Receipt Voucher's
// Money Receipt (each payment mode on its own line). The invoice
// adds a line for the booking advance taken on it, and (MB; owner
// 2026-11-28) a line for the exchange value - the customer's old
// bike, and a line for the running offer (its name; the amount
// follows "Show Discount on Print"). None is money received now :
// the amount of the slip stays the real money.
//===============================================================

async function loadReceipt
(
    injector:
        Injector,
    receiptVoucherId:
        number
):
    Promise<RvPrintData | null>
{
    if
    (
        !(receiptVoucherId > 0)
    )
    {
        return null;
    }

    try
    {
        const [voucher, ledgers] =
            await Promise.all(
            [
                firstValueFrom(
                    injector
                        .get(ReceiptVoucherService)
                        .getForPrint(receiptVoucherId)
                ),
                firstValueFrom(
                    injector
                        .get(AccountingLookupService)
                        .getLedgers(false)
                        .pipe(
                            catchError(
                                () =>
                                    of([] as VoucherLedger[])
                            )
                        )
                )
            ]);

        return voucher
            ? { voucher, ledgers }
            : null;
    }
    catch
    {
        // not readable : the invoice's old receipt prints
        return null;
    }
}

function invoiceReceiptDocument
(
    data:
        SalesInvoicePrintData,
    kit:
        PrintKit,
    showDiscount:
        boolean = true
):
    SlipDocument
{
    const doc =
        moneyReceiptDocument(data.receipt!, kit);

    const advance =
        Number(data.invoice.BookingAdvance) || 0;

    if
    (
        advance > 0
        &&
        doc.slips.length > 0
    )
    {
        const fills =
            doc.slips[0].fills;

        const line =
        {
            label:'booking advance',
            parts:
            [
                { text:`Tk ${kit.money(advance)} ` },
                { text:`(${data.invoice.BookingNo || 'booking'}, received before)`, muted:true }
            ]
        };

        // before "on account of" (the last line)
        fills.splice(Math.max(fills.length - 1, 0), 0, line);
    }

    // MB : the exchange value (the customer's old bike), under the
    // booking advance. (Never the words "used bike" on a print.)
    const exchange =
        Number(data.invoice.ExchangeAmount) || 0;

    if
    (
        exchange > 0
        &&
        doc.slips.length > 0
    )
    {
        const fills =
            doc.slips[0].fills;

        const line =
        {
            label:'exchange value',
            parts:
            [
                { text:`Tk ${kit.money(exchange)} ` },
                { text:`(${data.invoice.ExchangePurchaseNo ? data.invoice.ExchangePurchaseNo + ', ' : ''}old bike given)`, muted:true }
            ]
        };

        // before "on account of" (the last line)
        fills.splice(Math.max(fills.length - 1, 0), 0, line);
    }

    // The running offer taken on the invoice (owner 2026-11-28) :
    // its name, and the discount it gave when discounts print
    const offers =
        (data.invoice.Lines ?? [])
            .filter(x => x.DiscountSource === 'Campaign' && (Number(x.CampaignMembershipAmount) || 0) > 0);

    if
    (
        offers.length > 0
        &&
        doc.slips.length > 0
    )
    {
        const fills =
            doc.slips[0].fills;

        const names =
            Array.from(
                new Set(
                    offers
                        .map(x => (x.DiscountLabel || '').replace(/^Offer\s+/i, '').trim())
                        .filter(x => !!x)))
                .join(', ') || 'Offer';

        const amount =
            offers.reduce((sum, x) => sum + (Number(x.CampaignMembershipAmount) || 0), 0);

        const line =
        {
            label:'running offer',
            parts:
                showDiscount
                    ? [
                        { text:`${names} ` },
                        { text:`(discount Tk ${kit.money(amount)}, already in the price)`, muted:true }
                    ]
                    : [
                        { text:names }
                    ]
        };

        // before "on account of" (the last line)
        fills.splice(Math.max(fills.length - 1, 0), 0, line);
    }

    // MB : "on account of" names the bike sold - model, chassis,
    // engine / motor number - then the invoice number (once)
    const bikes =
        (data.invoice.Lines ?? [])
            .filter(x => !!x.ChassisNo)
            .map(
                x =>
                    [
                        plainBikeName(x.ProductName),
                        `Chassis ${x.ChassisNo}`,
                        x.EngineNo ? `${x.IsElectric ? 'Motor' : 'Engine'} ${x.EngineNo}` : ''
                    ]
                    .filter(part => !!part)
                    .join(', '));

    if
    (
        bikes.length > 0
        &&
        doc.slips.length > 0
    )
    {
        const last =
            doc.slips[0].fills[doc.slips[0].fills.length - 1];

        if
        (
            last?.label === 'on account of'
        )
        {
            // the card fee charged on the invoice is part of the money
            const withFees =
                (Number(data.invoice.MembershipFeeTotal) || 0) > 0
                    ? ', with Membership Fees'
                    : '';

            last.parts =
            [
                { text:bikes.join('; ') + withFees },
                { text:` (Invoice ${data.invoice.InvoiceNo})`, muted:true }
            ];
        }
    }

    return doc;
}


//===============================================================
// Print Invoice only after PDI (owner, 2026-11-22; MB switch
// 0106, default OFF) : the Sales Invoice (A4 customer / office,
// thermal) does not print while a bike of the invoice waits for
// its delivery (the PDI sheet is filled on Bike Deliveries). The
// Money Receipt always prints. Nothing is held when "Delivery
// without PDI" (0081) is ON, or on a cancelled invoice.
//===============================================================

const SWITCH_DELIVERY_WITHOUT_PDI =
    'CFG-MOD-008-0081';

async function loadPdiHold
(
    injector:
        Injector,
    page:
        SalesInvoicePageConfig,
    invoice:
        SalesInvoice
):
    Promise<{ hold: string[]; sheets: BikeDeliverySheet[]; notes: string[] }>
{
    const none =
        { hold:[] as string[], sheets:[] as BikeDeliverySheet[], notes:[] as string[] };

    if
    (
        !page.switches.PRINT_AFTER_PDI
        ||
        String(invoice.Status ?? '') === 'Cancelled'
    )
    {
        return none;
    }

    const pending =
        (invoice.Lines ?? [])
            .filter(line => String(line.DeliveryStatus ?? '') === 'Pending');

    if
    (
        pending.length === 0
    )
    {
        return none;
    }

    let switches: any = null;

    try
    {
        switches =
            await injector.get(VoucherSwitchesService).load();
    }
    catch
    {
        return none;
    }

    if
    (
        !switchOn(switches, page.switches.PRINT_AFTER_PDI.toUpperCase(), false)
        ||
        switchOn(switches, SWITCH_DELIVERY_WITHOUT_PDI, false)
    )
    {
        return none;
    }

    // the blank PDI sheet of each waiting bike (not readable :
    // the plain notice prints)
    const sheets: BikeDeliverySheet[] = [];

    const notes: string[] = [];

    for (const line of pending)
    {
        const name =
            String(line.ChassisNo || plainBikeName(line.ProductName) || 'Bike');

        try
        {
            const sheet =
                await firstValueFrom(
                    injector
                        .get(BikeDeliveriesService)
                        .getSheet(Number(line.SalesInvoiceLineId)));

            if
            (
                sheet?.Template && (sheet.Template.Sections ?? []).length > 0
            )
            {
                sheets.push(sheet);
            }
            else
            {
                notes.push(`${name} : no PDI template is set for this model (Settings > Service Settings > PDI Templates), so the blank PDI sheet cannot print.`);
            }
        }
        catch (error: any)
        {
            notes.push(`${name} : the blank PDI sheet could not be made. ${String(error?.error?.message || error?.error?.Message || (typeof error?.error === 'string' ? error.error : '') || '')}`.trim());
        }
    }

    return {
        hold:pending.map(line => String(line.ChassisNo || plainBikeName(line.ProductName) || 'Bike')),
        sheets,
        notes
    };
}

function pdiBlock
(
    data:
        SalesInvoicePrintData
):
    string[]
{
    return data.pdiHold ?? [];
}

// Held : the blank PDI sheets print in place of the invoice (the
// plain notice when no sheet could be made)
function pdiHoldHtml
(
    data:
        SalesInvoicePrintData,
    kit:
        PrintKit
):
    string
{
    const sheets =
        (data.pdiSheets ?? [])
            .map(sheet => blankPdiSheetHtml(sheet, kit))
            .filter(html => !!html);

    return sheets.length > 0 && (data.pdiNotes ?? []).length === 0
        ? sheets.join('\n')
        : [...sheets, pdiBlockHtml(data, pdiBlock(data), kit)].join('\n');
}

function pdiBlockHtml
(
    data:
        SalesInvoicePrintData,
    bikes:
        string[],
    kit:
        PrintKit
):
    string
{
    return `<section class="pv-flow" data-watermark="">
<div class="pv-body">
<div style="margin:30mm 12mm 0; padding:10mm 10mm 9mm; border:1px solid #c7d5f0; border-radius:3mm; background:#f8fafc; text-align:center; font-family:inherit;">
  <div style="font-size:15pt; font-weight:800; letter-spacing:1pt; color:#1e3a8a;">PDI NOT COMPLETED</div>
  <div style="margin-top:4mm; font-size:10.5pt; color:#334155;">
    Sales Invoice <b>${kit.escape(data.invoice.InvoiceNo)}</b> prints after the PDI of its bike${bikes.length === 1 ? '' : 's'} is completed.
  </div>
  <div style="margin-top:3mm; font-size:10pt; color:#0f172a;">
    ${bikes.map(x => `<div><b>${kit.escape(x)}</b> : PDI pending</div>`).join('')}
  </div>
  <div style="margin-top:5mm; font-size:9pt; color:#64748b;">
    Fill the PDI sheet on Sales Operations &gt; Motor Bike Sales &gt; Bike Deliveries, then print again. The Money Receipt can be printed now.
  </div>
  ${(data.pdiNotes ?? []).map(x => `<div style="margin-top:3mm; font-size:8.5pt; color:#b45309;">${kit.escape(x)}</div>`).join('')}
</div>
</div>
</section>`;
}


//===============================================================
// Corporate (several bikes) : the deliveries already made, for
// the per bike Delivery Challans. Not readable : none are offered.
//===============================================================

async function loadDeliveries
(
    injector:
        Injector,
    invoice:
        SalesInvoice
):
    Promise<BikeDelivery[]>
{
    const lines =
        perBikeLines(invoice);

    if
    (
        lines.length < 2
        ||
        !lines.some(line => String(line.DeliveryStatus ?? '') === 'Delivered')
    )
    {
        return [];
    }

    try
    {
        const service =
            injector.get(BikeDeliveriesService);

        const ids =
            lines.map(line => Number(line.SalesInvoiceLineId));

        const pick =
            async (search: string) =>
                (await firstValueFrom(service.getList('All', search))).Rows
                    .filter(row => row.Status === 'Delivered' && !!row.DeliveryPublicId && ids.includes(Number(row.SalesInvoiceLineId)));

        let rows =
            await pick(invoice.InvoiceNo);

        if (rows.length === 0)
        {
            rows =
                await pick('');
        }

        // in the invoice's line order
        rows.sort((a, b) => ids.indexOf(Number(a.SalesInvoiceLineId)) - ids.indexOf(Number(b.SalesInvoiceLineId)));

        const deliveries: BikeDelivery[] = [];

        for (const row of rows)
        {
            deliveries.push(
                await firstValueFrom(service.getById(row.DeliveryPublicId)));
        }

        return deliveries;
    }
    catch
    {
        return [];
    }
}


// MB, posted : the service schedule of each bike sold (made on
// Post from the brand's Service Policy)
async function loadServiceSchedules
(
    injector:
        Injector,
    page:
        SalesInvoicePageConfig,
    service:
        Type<SalesInvoiceService>,
    invoice:
        any
):
    Promise<SalesInvoiceServiceSchedule[]>
{
    if
    (
        page.pageType !== 'MB'
        ||
        String(invoice?.Status ?? '') !== 'Posted'
    )
    {
        return [];
    }

    try
    {
        return await firstValueFrom(
            injector
                .get(service)
                .getServiceSchedules(Number(invoice.SalesInvoiceId) || 0));
    }
    catch
    {
        return [];
    }
}


// MB, posted : the memberships given with the bikes of the invoice
// (owner 2026-12-07 : the certificate prints from the invoice too)
async function loadMemberships
(
    injector:
        Injector,
    page:
        SalesInvoicePageConfig,
    service:
        Type<SalesInvoiceService>,
    invoice:
        any
):
    Promise<Membership[]>
{
    if
    (
        page.pageType !== 'MB'
        ||
        String(invoice?.Status ?? '') !== 'Posted'
    )
    {
        return [];
    }

    try
    {
        const ids =
            await firstValueFrom(
                injector
                    .get(service)
                    .getMembershipIds(Number(invoice.SalesInvoiceId) || 0));

        const memberships:
            Membership[] = [];

        for (const id of ids)
        {
            memberships.push(
                await firstValueFrom(
                    injector
                        .get(MembershipStatusService)
                        .getById(id)));
        }

        return memberships.filter(m => !!m && m.Status !== 'Cancelled');
    }
    catch
    {
        return [];
    }
}


//===============================================================
// Source
//===============================================================

export function salesInvoicePrintSource
(
    page:
        SalesInvoicePageConfig,
    service:
        Type<SalesInvoiceService>
):
    PrintSourceDef<SalesInvoicePrintData>
{
    return {
        key:page.printKey,

        title:'Sales Invoice',

        async load
        (
            injector:
                Injector,
            id:
                number | string
        ):
            Promise<SalesInvoicePrintData>
        {
            const invoice =
                await firstValueFrom(
                    injector
                        .get(service)
                        .getById(String(id))
                );

            // Allow Draft Print (0116 / 0117 / 0118) : a Draft or
            // Approved invoice prints as a draft copy
            let draftCopy =
                false;

            if
            (
                !!page.switches.PRINT_DRAFT
                &&
                ['Draft', 'Approved'].includes(String(invoice.Status ?? ''))
            )
            {
                try
                {
                    draftCopy =
                        switchOn(
                            await injector.get(VoucherSwitchesService).load(),
                            page.switches.PRINT_DRAFT.toUpperCase(),
                            false);
                }
                catch
                {
                    draftCopy =
                        false;
                }
            }

            // a draft copy is not held for the PDI
            const pdi =
                draftCopy
                    ? { hold:[] as string[], sheets:[] as BikeDeliverySheet[], notes:[] as string[] }
                    : await loadPdiHold(injector, page, invoice);

            return {
                invoice,

                draftCopy,
                terms:
                    await loadDocumentTerms(
                        injector,
                        `SI${page.pageType}`,
                        id,
                        termsSaleType(invoice)
                    ),
                receipt:
                    await loadReceipt(
                        injector,
                        Number(invoice.ReceiptVoucherId) || 0
                    ),
                pdiHold:
                    pdi.hold,
                pdiSheets:
                    pdi.sheets,
                pdiNotes:
                    pdi.notes,
                deliveries:
                    await loadDeliveries(injector, invoice),
                serviceSchedules:
                    await loadServiceSchedules(injector, page, service, invoice),
                memberships:
                    await loadMemberships(injector, page, service, invoice)
            };
        },

        // Approved / Posted / Cancelled print; a draft does not
        denyReason
        (
            data:
                SalesInvoicePrintData
        ):
            string
        {
            const status =
                String(data?.invoice?.Status ?? '');

            if
            (
                !status
                ||
                (status === 'Draft' && !data.draftCopy)
            )
            {
                return 'A draft sales invoice cannot be printed. Approve it first.';
            }

            return '';
        },

        fileName
        (
            data:
                SalesInvoicePrintData
        ):
            string
        {
            return data.invoice.InvoiceNo || salesInvoiceTitle(data.invoice);
        },

        documents:
        [
            // PDI pending (Motor Bikes) : the invoice is held, the
            // blank PDI sheet prints in its place - under its own
            // name in the document list (2026-11-23)
            {
                key:'pdi-copy',
                title:'PDI Copy (fill before delivery)',
                icon:'fas fa-clipboard-check',
                available:
                    data =>
                        pdiBlock(data).length > 0,
                render:
                    (data, kit) =>
                        pdiHoldHtml(data, kit),
                css:
                    SALES_INVOICE_DOCUMENT_CSS() + BIKE_DELIVERY_CSS(),
                excel:
                    () =>
                        ({ name:'PDI not completed', rows:[] })
            },
            // Default (the Print buttons open this key) : customer copy
            {
                key:page.a4DocKey,
                title:'Sales Invoice (A4) - Customer Copy',
                icon:'fas fa-user',
                // held (PDI pending) : left out, the PDI Copy shows
                available:
                    data =>
                        pdiBlock(data).length === 0,
                render:
                    (data, kit) =>
                        pdiBlock(data).length > 0
                        ? pdiHoldHtml(data, kit)
                        : salesInvoiceDocumentHtml(
                            data,
                            kit,
                            {
                                logo:kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true),
                                legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true),
                                customerPayments:!!page.switches.PRINT_CUSTOMER_PAYMENTS && kit.isOn(page.switches.PRINT_CUSTOMER_PAYMENTS, false),
                                showDiscount:!page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true), showVat:data.invoice.ShowVatOnPrint !== false && (!page.switches.PRINT_SHOW_VAT || kit.isOn(page.switches.PRINT_SHOW_VAT, true)),
                                showRegistration:!page.switches.PRINT_SHOW_REGISTRATION || kit.isOn(page.switches.PRINT_SHOW_REGISTRATION, true),
                                showWorkflow:kit.isOn(page.switches.PRINT_WORKFLOW_DATES, true)
                            },
                            'customer'
                        ),

                // + the PDI sheet styles (the blank sheet while held)
                css:
                    SALES_INVOICE_DOCUMENT_CSS() + BIKE_DELIVERY_CSS(),

                excel:
                    (data, kit) =>
                        pdiBlock(data).length > 0
                        ? { name:'PDI not completed', rows:[] }
                        : salesInvoiceDocumentSheet(data, kit)
            },

            // Office copy : full payment breakdown + charges paid on top
            {
                key:`${page.a4DocKey}-office`,

                title:'Sales Invoice (A4) - Office Copy',

                icon:'fas fa-building',

                // held (PDI pending) : left out
                available:
                    data =>
                        !data.draftCopy && pdiBlock(data).length === 0,

                render:
                    (data, kit) =>
                        pdiBlock(data).length > 0
                        ? pdiBlockHtml(data, pdiBlock(data), kit)
                        : salesInvoiceDocumentHtml(
                            data,
                            kit,
                            {
                                logo:kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true),
                                legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true),
                                customerPayments:!!page.switches.PRINT_CUSTOMER_PAYMENTS && kit.isOn(page.switches.PRINT_CUSTOMER_PAYMENTS, false),
                                showDiscount:!page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true), showVat:data.invoice.ShowVatOnPrint !== false && (!page.switches.PRINT_SHOW_VAT || kit.isOn(page.switches.PRINT_SHOW_VAT, true)),
                                showRegistration:!page.switches.PRINT_SHOW_REGISTRATION || kit.isOn(page.switches.PRINT_SHOW_REGISTRATION, true),
                                showWorkflow:kit.isOn(page.switches.PRINT_WORKFLOW_DATES, true)
                            },
                            'office'
                        ),

                css:
                    SALES_INVOICE_DOCUMENT_CSS(),

                excel:
                    (data, kit) =>
                        pdiBlock(data).length > 0
                        ? { name:'PDI not completed', rows:[] }
                        : salesInvoiceDocumentSheet(data, kit)
            },

            // Money Receipt : the money received, numbered with the
            // Receipt Voucher; follows "Show Discount on Print"
            {
                key:'money-receipt',

                title:'Money Receipt',

                icon:'fas fa-hand-holding-dollar',

                // a draft copy : nothing is received on paper yet
                available:
                    data =>
                        !data.draftCopy,

                render:
                    (data, kit) =>
                        data.receipt
                            ? slipDocumentHtml(
                                invoiceReceiptDocument(
                                    data,
                                    kit,
                                    !page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true)),
                                kit)
                            : salesMoneyReceiptHtml(
                                data,
                                kit,
                                {
                                    logo:kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true),
                                    legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                    stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true),
                                    showDiscount:!page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true), showVat:data.invoice.ShowVatOnPrint !== false && (!page.switches.PRINT_SHOW_VAT || kit.isOn(page.switches.PRINT_SHOW_VAT, true)),
                                    showRegistration:!page.switches.PRINT_SHOW_REGISTRATION || kit.isOn(page.switches.PRINT_SHOW_REGISTRATION, true)
                                }
                            ),

                // both : the old receipt still prints when nothing
                // was received
                css:
                    SLIP_DOCUMENT_CSS() + SALES_INVOICE_DOCUMENT_CSS()
            },

            // Service Schedule (owner 2026-12-05) : the dates of the
            // free and paid services of each bike sold, for the
            // customer. Only when the bike has a schedule.
            {
                key:'service-schedule',

                title:'Service Schedule',

                icon:'fas fa-calendar-check',

                available:
                    data =>
                        !data.draftCopy
                        &&
                        (data.serviceSchedules ?? []).length > 0
                        &&
                        pdiBlock(data).length === 0,

                render:
                    (data, kit) =>
                        serviceScheduleHtml(
                            data,
                            kit,
                            {
                                logo:kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true),
                                legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true)
                            }),

                css:
                    SALES_INVOICE_DOCUMENT_CSS() + SERVICE_SCHEDULE_CSS()
            },

            // Membership (owner 2026-12-07) : the papers of the card
            // given with each bike of this invoice, the same as on
            // Membership Status. Only when the invoice has a card.
            {
                key:'membership-form',

                title:'Membership - Office Copy',

                icon:'fas fa-id-card',

                available:
                    data =>
                        !data.draftCopy
                        &&
                        (data.memberships ?? []).length > 0
                        &&
                        pdiBlock(data).length === 0,

                render:
                    (data, kit) =>
                        (data.memberships ?? [])
                            .map(m => membershipFormHtml(m, kit))
                            .join(''),

                css:
                    MEMBERSHIP_FORM_SHARED_CSS
            },
            {
                key:'membership-certificate',

                title:'Membership Certificate - Customer Copy',

                icon:'fas fa-award',

                available:
                    data =>
                        !data.draftCopy
                        &&
                        (data.memberships ?? []).length > 0
                        &&
                        pdiBlock(data).length === 0,

                render:
                    (data, kit) =>
                        (data.memberships ?? [])
                            .map(m => membershipAwardHtml(m, kit))
                            .join(''),

                css:
                    MEMBERSHIP_AWARD_SHARED_CSS
            },

            // Corporate (several bikes; owner 2026-12-01) : each bike's
            // own invoice, money receipt and delivery challan - one
            // after another, chosen from the list (not in All
            // Documents). The numbers carry the line : ".. / 2".
            {
                key:'bike-invoices',

                title:'Per Bike - Sales Invoices',

                icon:'fas fa-motorcycle',

                listOnly:true,

                // held (PDI pending) : left out, like the invoice
                available:
                    data =>
                        !data.draftCopy && hasPerBike(data) && pdiBlock(data).length === 0,

                render:
                    (data, kit) =>
                        perBikeData(data)
                            .map(
                                bike =>
                                    salesInvoiceDocumentHtml(
                                        bike,
                                        kit,
                                        {
                                            logo:kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true),
                                            legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                            stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true),
                                            customerPayments:!!page.switches.PRINT_CUSTOMER_PAYMENTS && kit.isOn(page.switches.PRINT_CUSTOMER_PAYMENTS, false),
                                            showDiscount:!page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true), showVat:data.invoice.ShowVatOnPrint !== false && (!page.switches.PRINT_SHOW_VAT || kit.isOn(page.switches.PRINT_SHOW_VAT, true)),
                                            showRegistration:!page.switches.PRINT_SHOW_REGISTRATION || kit.isOn(page.switches.PRINT_SHOW_REGISTRATION, true),
                                showWorkflow:kit.isOn(page.switches.PRINT_WORKFLOW_DATES, true)
                                        },
                                        'customer'))
                            .join('\n'),

                css:
                    SALES_INVOICE_DOCUMENT_CSS()
            },

            {
                key:'bike-receipts',

                title:'Per Bike - Money Receipts',

                icon:'fas fa-hand-holding-dollar',

                listOnly:true,

                available:
                    data =>
                        hasPerBike(data) && (Number(data.invoice.PaidAmount) || 0) > 0,

                render:
                    (data, kit) =>
                        perBikeData(data)
                            .filter(bike => (Number(bike.invoice.PaidAmount) || 0) > 0)
                            .map(
                                bike =>
                                    bike.receipt
                                        ? slipDocumentHtml(
                                            invoiceReceiptDocument(
                                                bike,
                                                kit,
                                                !page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true)),
                                            kit)
                                        : salesMoneyReceiptHtml(
                                            bike,
                                            kit,
                                            {
                                                logo:kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true),
                                                legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                                stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true),
                                                showDiscount:!page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true), showVat:data.invoice.ShowVatOnPrint !== false && (!page.switches.PRINT_SHOW_VAT || kit.isOn(page.switches.PRINT_SHOW_VAT, true)),
                                                showRegistration:!page.switches.PRINT_SHOW_REGISTRATION || kit.isOn(page.switches.PRINT_SHOW_REGISTRATION, true)
                                            }))
                            .join('\n'),

                css:
                    SLIP_DOCUMENT_CSS() + SALES_INVOICE_DOCUMENT_CSS()
            },

            // only the bikes already delivered (Bike Deliveries)
            {
                key:'bike-challans',

                title:'Per Bike - Delivery Challans',

                icon:'fas fa-truck-ramp-box',

                listOnly:true,

                available:
                    data =>
                        hasPerBike(data) && (data.deliveries ?? []).length > 0,

                render:
                    (data, kit) =>
                        (data.deliveries ?? [])
                            .map(delivery => challanHtml({ delivery }, kit))
                            .join('\n'),

                css:
                    BIKE_DELIVERY_CSS()
            },

            {
                key:page.thermalDocKey,

                title:'Receipt (Thermal 80 mm) - Customer',

                icon:'fas fa-receipt',

                // held (PDI pending) : left out
                available:
                    data =>
                        !data.draftCopy && pdiBlock(data).length === 0,

                render:
                    (data, kit) =>
                        pdiBlock(data).length > 0
                        ? `<section class="pv-page sit-page" data-paper-w="80" data-paper-h="40"><div style="padding:4mm 2mm; text-align:center; font-size:9pt;"><b>PDI NOT COMPLETED</b><br>${kit.escape(data.invoice.InvoiceNo)} prints after the PDI (Bike Deliveries).</div></section>`
                        : salesInvoiceThermalHtml(
                            data,
                            kit,
                            {
                                legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true),
                                customerPayments:!!page.switches.PRINT_CUSTOMER_PAYMENTS && kit.isOn(page.switches.PRINT_CUSTOMER_PAYMENTS, false),
                                showDiscount:!page.switches.PRINT_SHOW_DISCOUNT || kit.isOn(page.switches.PRINT_SHOW_DISCOUNT, true), showVat:data.invoice.ShowVatOnPrint !== false && (!page.switches.PRINT_SHOW_VAT || kit.isOn(page.switches.PRINT_SHOW_VAT, true)),
                                showRegistration:!page.switches.PRINT_SHOW_REGISTRATION || kit.isOn(page.switches.PRINT_SHOW_REGISTRATION, true)
                            }
                        ),

                css:
                    SALES_INVOICE_THERMAL_CSS()
            }
        ]
    };
}


// The sale type of the invoice, for its Terms & Conditions
function termsSaleType
(
    invoice:
        any
):
    string
{
    const term =
        String(invoice?.PaymentTerm ?? '');

    if (term === 'Credit')
    {
        return 'Credit';
    }

    if (term === 'EMI')
    {
        return String(invoice?.EmiType ?? '') === 'InHouse' ? 'InHouse' : 'CardEmi';
    }

    return 'Cash';
}
