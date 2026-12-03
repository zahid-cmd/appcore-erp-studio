//===============================================================
// Bookings - MB / SP / AC : print source (Print Engine)
//
//   /print-viewer/bookings-<type>/<publicId>?doc=booking-slip
//
// One A4 document for the customer : the Booking Slip (customer,
// what is booked, the dates, the advance received with its receipt
// vouchers, the booking's own Terms & Conditions). No prices : a
// booking does not lock the price. Cancelled prints with a
// CANCELLED watermark. Logo / BIN-TIN / printed stamp follow the
// company print switches.
//
// The booking is read from the page of its type (the API has no
// single-booking call).
//===============================================================

import { plainBikeName } from '../../../../shared/print/customer-name';

import
{
    Injector
}
from '@angular/core';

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
    VOUCHER_SWITCH
}
from '../../../../shared/components/accounting/voucher-switches';

import
{
    documentTermsHtml,
    loadDocumentTerms
}
from '../../../../shared/print/document-terms';

import
{
    SALES_INVOICE_DOCUMENT_CSS
}
from '../../shared/sales-invoice/print/sales-invoice.template';

import
{
    Booking,
    BookingCollection,
    BookingType
}
from '../models/bookings.model';

import
{
    BookingsService
}
from '../services/bookings.service';


export const BOOKING_SLIP_DOC_KEY =
    'booking-slip';

// The print key of a Bookings page : bookings-mb / -sp / -ac
export function bookingPrintKey
(
    type:
        BookingType
):
    string
{
    return `bookings-${type.toLowerCase()}`;
}


export interface BookingSlipPrintData
{
    // null = not found
    booking:
        Booking | null;

    // Advance received, oldest first
    collections:
        BookingCollection[];

    // Terms & Conditions of the booking (its kept copy); [] = none
    terms:
        string[];
}

const ITEM_HEADERS:
    Record<string, string> =
{
    SP:'Spare Part / Lubricant',
    AC:'Accessory'
};

const BOOKED_HEADS:
    Record<string, string> =
{
    MB:'Motor Bike Booked',
    SP:'Items Booked',
    AC:'Items Booked'
};


function qty
(
    value:
        number
):
    string
{
    return String(Math.round((Number(value) || 0) * 100) / 100);
}


export function bookingSlipHtml
(
    data:
        BookingSlipPrintData,
    kit:
        PrintKit,
    type:
        BookingType,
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

    const b =
        data.booking as Booking;

    const status =
        b.Status === 'Open' && b.IsExpired ? 'Expired' : b.Status;

    const fact =
        (label: string, value: string, sub: string = ''): string =>
            `<div class="si-fact"><span>${e(label)}</span><b>${e(value || '-')}</b>${sub ? `<i>${e(sub)}</i>` : ''}</div>`;

    const customerBlock =
        `<div class="si-cus">
  <div class="si-cus-head">Booked By</div>
  <div class="si-cus-row bk-row">
    ${fact('Name', b.CustomerName, b.CustomerCode)}
    ${fact('Phone', b.CustomerPhone)}
    
    ${fact('Expected Date', b.ExpectedDate ? kit.date(b.ExpectedDate) : '-')}
  </div>
</div>`;

    // What is booked : MB the model, SP / AC the items
    const booked =
        type === 'MB'
            ? `<table class="pv-split vd-lines si-lines">
  <colgroup><col style="width:9mm"><col><col style="width:22mm"></colgroup>
  <thead><tr><th class="vd-c">SL</th><th>${e(BOOKED_HEADS['MB'])}</th><th class="vd-r">Qty</th></tr></thead>
  <tbody><tr><td class="vd-c">1</td><td><div class="vd-main">${e(plainBikeName(b.ModelName) || '-')}</div></td><td class="vd-r">1 <span class="si-unit">Unit</span></td></tr></tbody>
</table>`
            : `<table class="pv-split vd-lines si-lines">
  <colgroup><col style="width:9mm"><col><col style="width:22mm"></colgroup>
  <thead><tr><th class="vd-c">SL</th><th>${e(ITEM_HEADERS[type] ?? 'Item')}</th><th class="vd-r">Qty</th></tr></thead>
  <tbody>${
      b.Lines.length > 0
          ? b.Lines
                .map
                (
                    (line, index) =>
                        `<tr>
  <td class="vd-c">${index + 1}</td>
  <td><div class="vd-main">${e(plainBikeName(line.ProductName))}</div><div class="vd-sub">${e([line.PartNumber, line.ProductCode].filter(x => !!x).join(' || '))}${line.Remarks ? ` <span class="si-div">||</span> ${e(line.Remarks)}` : ''}</div></td>
  <td class="vd-r">${e(qty(line.Quantity))}${line.Unit ? ` <span class="si-unit">${e(line.Unit)}</span>` : ''}</td>
</tr>`
                )
                .join('')
          : `<tr><td class="vd-c">-</td><td>${e(plainBikeName(b.ModelName) || '-')}</td><td class="vd-r">-</td></tr>`
  }</tbody>
</table>`;

    // Advance received : one row per collection (receipt voucher)
    const received =
        data.collections.reduce((sum, c) => sum + (Number(c.Amount) || 0), 0);

    const advance =
        data.collections.length > 0
            ? `<table class="pv-split vd-lines si-lines bk-adv">
  <colgroup><col style="width:9mm"><col style="width:30mm"><col style="width:44mm"><col><col style="width:30mm"></colgroup>
  <thead><tr><th class="vd-c">SL</th><th>Date</th><th>Receipt Voucher</th><th>Remarks</th><th class="vd-r si-nowrap">Advance (Tk)</th></tr></thead>
  <tbody>${
      data.collections
          .map
          (
              (c, index) =>
                  `<tr>
  <td class="vd-c">${index + 1}</td>
  <td>${e(kit.date(c.CollectionDate))}</td>
  <td>${e(c.ReceiptVoucherNo || '-')}</td>
  <td>${e(c.Remarks || '')}</td>
  <td class="vd-r">${kit.money(c.Amount)}</td>
</tr>`
          )
          .join('')
  }</tbody>
  <tfoot><tr class="vd-total"><td></td><td class="vd-r" colspan="3">Advance Received</td><td class="vd-r">${kit.money(received)}</td></tr></tfoot>
</table>`
            : '';

    const head =
        kit.voucherHead(
        {
            copy:'',
            title:'BOOKING SLIP',
            numberLabel:'Booking No',
            number:b.BookingNo,
            meta:
            [
                { label:'Date', value:kit.date(b.BookingDate) },
                
                { label:'Branch', value:b.BranchName },
                { label:'Sales Person', value:b.SalesPersonName || '-' }
            ],
            status,
            qr:
                [
                    kit.company?.CompanyName || 'AppCore ERP',
                    'Booking Slip',
                    b.BookingNo,
                    kit.date(b.BookingDate),
                    b.CustomerName,
                    `Advance Tk ${kit.money(b.AdvanceAmount)}`
                ]
                .filter(part => !!part)
                .join(' | '),
            logo:options.logo,
            legal:options.legal
        });

    return `<section class="pv-flow" data-watermark="${b.Status === 'Cancelled' ? 'CANCELLED' : ''}">
<div class="pv-run-head">
${head}
</div>
<div class="pv-body">
${customerBlock}
<div class="vd-amount">
  <div class="vd-amount-total"><span>Advance Received</span><b>Tk ${kit.money(b.AdvanceAmount)}</b></div>
  <div class="vd-amount-words"><span>In Words</span><i>${e(kit.words(b.AdvanceAmount))}</i></div>
</div>
${booked}
${advance}
${b.Remarks ? `<div class="vd-narration"><span>Note</span><p>${e(b.Remarks)}</p></div>` : ''}
${b.Status === 'Cancelled' ? `<div class="vd-note vd-danger">Booking cancelled${b.CancelledDate ? ` on ${e(kit.date(b.CancelledDate))}` : ''}${b.CancelReason ? ` : ${e(b.CancelReason)}` : ''}.${b.RefundAmount > 0 ? ` Refunded Tk ${kit.money(b.RefundAmount)}.` : ''}${b.ForfeitAmount > 0 ? ` Forfeited Tk ${kit.money(b.ForfeitAmount)}.` : ''}</div>` : ''}
${b.Status === 'Converted' && b.SalesInvoiceNo ? `<div class="vd-note">Sold on Sales Invoice ${e(b.SalesInvoiceNo)}${b.ConvertedDate ? ` (${e(kit.date(b.ConvertedDate))})` : ''}.</div>` : ''}
${documentTermsHtml(data.terms)}
<div class="vd-after">
${kit.signatures(['Customer', 'Sales Person', 'Authorised By'])}
</div>
</div>
<div class="pv-end">
${options.stamp ? `<div class="pv-printed">${e(b.BranchName ? b.BranchName + ' · ' : '')}Printed ${e(kit.now())}</div>` : ''}
</div>
</section>`;
}


// The slip's own rules, after the sales document's
const BOOKING_SLIP_CSS = `
.bk-row.bk-row { grid-template-columns: 1.7fr 1fr 1fr 1fr; }
.bk-adv { margin-top: 3mm; }
`;


export function bookingSlipPrintSource
(
    type:
        BookingType
):
    PrintSourceDef<BookingSlipPrintData>
{
    return {
        key:bookingPrintKey(type),
        title:'Booking',
        async load
        (
            injector:
                Injector,
            id:
                number | string
        ):
            Promise<BookingSlipPrintData>
        {
            const page =
                await firstValueFrom(
                    injector
                        .get(BookingsService)
                        .getPage(type)
                );

            const key =
                String(id).toLowerCase();

            const booking =
                page.Bookings.find(x => String(x.PublicId).toLowerCase() === key) ?? null;

            if (!booking)
            {
                return { booking:null, collections:[], terms:[] };
            }

            return {
                booking,
                collections:
                    page.Collections
                        .filter(c => c.BookingId === booking.BookingId)
                        .sort(
                            (a, c) =>
                                a.CollectionDate.localeCompare(c.CollectionDate)
                                ||
                                a.BookingCollectionId - c.BookingCollectionId),
                terms:
                    await loadDocumentTerms(
                        injector,
                        `BK${type}`,
                        id
                    )
            };
        },
        denyReason
        (
            data:
                BookingSlipPrintData
        ):
            string
        {
            return data?.booking ? '' : 'The booking was not found.';
        },
        fileName
        (
            data:
                BookingSlipPrintData
        ):
            string
        {
            return data.booking?.BookingNo || 'Booking Slip';
        },
        documents:
        [
            {
                key:BOOKING_SLIP_DOC_KEY,
                title:'Booking Slip (A4)',
                icon:'fas fa-file-signature',
                render:
                    (data, kit) =>
                        bookingSlipHtml(
                            data,
                            kit,
                            type,
                            {
                                logo:kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true),
                                legal:kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true),
                                stamp:kit.isOn(VOUCHER_SWITCH.PRINT_STAMP, true)
                            }),
                css:
                    SALES_INVOICE_DOCUMENT_CSS() + BOOKING_SLIP_CSS
            }
        ]
    } as PrintSourceDef<BookingSlipPrintData>;
}


export const BOOKINGS_MB_PRINT =
    bookingSlipPrintSource('MB');

export const BOOKINGS_SP_PRINT =
    bookingSlipPrintSource('SP');

export const BOOKINGS_AC_PRINT =
    bookingSlipPrintSource('AC');
