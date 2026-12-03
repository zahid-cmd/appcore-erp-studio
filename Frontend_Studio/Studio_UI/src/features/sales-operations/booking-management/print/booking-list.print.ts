//===============================================================
// Bookings - MB / SP / AC : Booking List (Print Engine)
//
//   /print-viewer/booking-list-<type>/<token>?doc=booking-list
//   (&orient=landscape : the viewer's Portrait / Landscape switch)
//
// The page saves its choice (period by booking date, status,
// branch) under the token (browser storage) before opening the
// viewer; the viewer reads the bookings again from the server. A
// token that is no longer there prints this month, all bookings.
//
// One document : Booking List (A4 flow, Excel). Booking · Customer
// · Model / Items · Delivery Date · Days Left · Advance · Status.
// Nearest delivery first. Days Left counts only for an open
// booking with a delivery date (owner, 2026-11-29).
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
    ExcelCell,
    ExcelSheet,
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
    Booking,
    BookingType
}
from '../models/bookings.model';

import
{
    BookingsService
}
from '../services/bookings.service';


export const BOOKING_LIST_DOC_KEY =
    'booking-list';

// The print key of a Booking List : booking-list-mb / -sp / -ac
export function bookingListPrintKey
(
    type:
        BookingType
):
    string
{
    return `booking-list-${type.toLowerCase()}`;
}


//===============================================================
// Request saved by the page
//===============================================================

export interface BookingListPrintRequest
{
    // yyyy-MM-dd, by booking date
    from:string;
    to:string;
    // 'all' | Open | Converted | Cancelled
    status:string;
    // 0 = all branches
    branchId:number;
    branchName:string;
}

const STORAGE_PREFIX =
    'appcore.booking-list-print.';

// Saves the request; returns its token (the viewer's id)
export function saveBookingListPrintRequest
(
    request:
        BookingListPrintRequest
):
    number
{
    const token =
        Date.now();

    try
    {
        localStorage.setItem(
            STORAGE_PREFIX + token,
            JSON.stringify(request)
        );
    }
    catch
    {
        // Storage blocked : the viewer prints this month
    }

    return token;
}

function readRequest
(
    token:
        number | string
):
    BookingListPrintRequest | null
{
    try
    {
        const text =
            localStorage.getItem(STORAGE_PREFIX + token);

        return text
            ? JSON.parse(text) as BookingListPrintRequest
            : null;
    }
    catch
    {
        return null;
    }
}


//===============================================================
// Data
//===============================================================

export interface BookingListPrintData
{
    request:BookingListPrintRequest;
    // yyyy-MM-dd (server's business date)
    today:string;
    bookings:Booking[];
}

const TYPE_NAMES:
    Record<string, string> =
{
    MB:'Motor Bikes',
    SP:'Spare Parts',
    AC:'Accessories'
};

const STATUS_NAMES:
    Record<string, string> =
{
    all:'All Bookings',
    Open:'Open',
    Converted:'Converted (sold)',
    Cancelled:'Cancelled'
};

function iso
(
    date:
        Date
):
    string
{
    const pad =
        (n: number) => String(n).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Whole days from one yyyy-MM-dd to another (null = not a date)
function daysBetween
(
    from:
        string,
    to:
        string
):
    number | null
{
    const parse =
        (text: string): number | null =>
            /^\d{4}-\d{2}-\d{2}/.test(text || '')
                ? Date.UTC(Number(text.substring(0, 4)), Number(text.substring(5, 7)) - 1, Number(text.substring(8, 10)))
                : null;

    const a = parse(from);

    const b = parse(to);

    return a === null || b === null
        ? null
        : Math.round((b - a) / 86400000);
}

// Days Left : only an open booking with a delivery date
function daysLeft
(
    booking:
        Booking,
    today:
        string
):
    { text:string; tone:'' | 'late' | 'soon' }
{
    if (booking.Status !== 'Open')
    {
        return { text:'', tone:'' };
    }

    const days =
        daysBetween(today, booking.ExpectedDate);

    if (days === null)
    {
        return { text:'', tone:'' };
    }

    if (days < 0)
    {
        return { text:`Overdue ${-days} day${days === -1 ? '' : 's'}`, tone:'late' };
    }

    if (days === 0)
    {
        return { text:'Today', tone:'soon' };
    }

    return { text:`${days} day${days === 1 ? '' : 's'}`, tone:days <= 3 ? 'soon' : '' };
}


//===============================================================
// Styles
//===============================================================

const BOOKING_LIST_CSS = `
/* Compact paper margins */
.pv-page-inner { padding: 7mm 10mm 6mm; }

/* Header : two identical cards split by a divider */
.sh { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: stretch; gap: 0 3mm; }
.sh-card { display: flex; align-items: center; gap: 3mm; min-width: 0; padding: 2mm 3mm;
           border: 1px solid #cdd9ee; border-radius: 2mm; background: linear-gradient(180deg, #f7faff 0%, #ffffff 100%); }
.sh-divider { width: 0.5mm; margin: 1.5mm 0; border-radius: 1mm; background: linear-gradient(180deg, #93b4f5, #1e3a8a); }
.sh-logo { display: block; flex: 0 0 auto; height: 11mm; max-width: 22mm; object-fit: contain; }
.sh-co { display: flex; flex-direction: column; min-width: 0; line-height: 1.32; }
.sh-co b { font-size: 11pt; font-weight: 800; color: #0b2a5b; margin-bottom: 0.3mm; }
.sh-co span { font-size: 6.6pt; color: #475569; overflow-wrap: anywhere; }
.sh-co em { font-style: normal; white-space: nowrap; }
.sh-co span i { font-style: normal; color: #94a3b8; }
.sh-doc { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
.sh-kicker { font-size: 6pt; font-weight: 700; letter-spacing: 1.4pt; text-transform: uppercase; color: #64748b; }
.sh-title { font-size: 11pt; font-weight: 800; color: #0b2a5b; }
.sh-asof { margin-top: 0.6mm; font-size: 7pt; color: #475569; }
.sh-asof b { color: #0b2a5b; }
.sh-meta { display: flex; flex-wrap: wrap; gap: 0.6mm 5mm; margin-top: 2mm; padding: 1.2mm 0 1.6mm; border-top: 1.2px solid #1e3a8a; font-size: 7.4pt; color: #0f172a; font-weight: 600; }
.sh-meta i { margin-right: 1.4mm; font-style: normal; font-size: 6pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #94a3b8; }

/* Table */
table.vd-lines { width: 100%; border-collapse: collapse; table-layout: fixed; }
.vd-lines th { font-size: 6.3pt; font-weight: 700; letter-spacing: 0.5pt; text-transform: uppercase; color: #475569; text-align: left;
               padding: 1.6mm 1.4mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; white-space: nowrap; }
.vd-lines td { padding: 1.3mm 1.4mm; vertical-align: top; font-size: 7.8pt; overflow-wrap: anywhere; border-bottom: 1px solid #eef2f7; }
.vd-c { text-align: center !important; }
.vd-r { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.bl-main { font-weight: 700; color: #0f172a; }
.bl-sub { margin-top: 0.2mm; font-size: 6.6pt; color: #64748b; }
.bl-nowrap { white-space: nowrap; }
.bl-late { color: #b42318; font-weight: 800; }
.bl-soon { color: #b45309; font-weight: 700; }
.bl-st { display: inline-block; padding: 0 1.6mm; border: 0.8px solid #94a3b8; border-radius: 3mm; font-size: 6.4pt; font-weight: 700; color: #475569; white-space: nowrap; }
.bl-st-open { border-color: #d97706; color: #b45309; }
.bl-st-converted { border-color: #16a34a; color: #15803d; }
.bl-st-cancelled { border-color: #dc2626; color: #b42318; }
.bl-grand td { padding-top: 2mm; padding-bottom: 2mm; border-top: 1.4px solid #0f172a; border-bottom: 1.4px solid #0f172a;
               font-size: 8.6pt; font-weight: 800; color: #0f172a; }
.bl-none { padding: 6mm 0 !important; color: #64748b; }
.bl-sum { display: flex; flex-wrap: wrap; gap: 1mm 6mm; margin-top: 2.5mm; font-size: 7.4pt; color: #334155; }
.bl-sum b { color: #0f172a; }
.bl-sign { margin-top: 12mm; }
`;


//===============================================================
// Header
//===============================================================

function listHead
(
    data:
        BookingListPrintData,
    kit:
        PrintKit,
    type:
        BookingType
):
    string
{
    const e =
        kit.escape;

    const company =
        kit.company;

    const logo =
        kit.logo && kit.isOn(VOUCHER_SWITCH.PRINT_LOGO, true)
            ? `<img class="sh-logo" src="${e(kit.logo)}" alt="">`
            : '';

    const address =
        [company?.AddressLine1, company?.AddressLine2]
            .map(part => (part ?? '').trim())
            .filter(part => !!part)
            .join(', ');

    const phones =
        [
            company?.Phone ? `Phone : ${company.Phone}` : '',
            company?.Mobile ? `Mobile : ${company.Mobile}` : ''
        ]
        .filter(part => !!part)
        .join(' · ');

    const legal =
        kit.isOn(VOUCHER_SWITCH.PRINT_BIN_TIN, true)
            ? [
                company?.BINNo ? `BIN : ${company.BINNo}` : '',
                company?.TINNo ? `TIN : ${company.TINNo}` : ''
            ]
            .filter(part => !!part)
            .join(' · ')
            : '';

    // Each fact stays whole (wraps between facts only)
    const lines =
        [address, phones, company?.Email ? `Email : ${company.Email}` : '', legal]
            .filter(part => !!part)
            .map
            (
                (part, index) =>
                    index === 0
                        ? `<span>${e(part)}</span>`
                        : `<span>${part.split(' · ').map(fact => `<em>${e(fact)}</em>`).join('<i> · </i>')}</span>`
            )
            .join('');

    const meta =
        [
            ['Branch', data.request.branchName || 'All Branches'],
            ['Status', STATUS_NAMES[data.request.status] ?? data.request.status],
            ['Bookings', String(data.bookings.length)],
            ['Days left as on', kit.date(data.today)]
        ]
        .map(([label, value]) => `<span><i>${e(label)}</i>${e(value)}</span>`)
        .join('');

    return `<div class="sh">
  <div class="sh-card">
    ${logo}
    <div class="sh-co">
      <b>${e(company?.CompanyName ?? '')}</b>
      ${lines}
    </div>
  </div>
  <div class="sh-divider"></div>
  <div class="sh-card">
    <div class="sh-doc">
      <span class="sh-kicker">Booking Management</span>
      <b class="sh-title">Booking List - ${e(TYPE_NAMES[type] ?? type)}</b>
      <span class="sh-asof">Booked from <b>${e(kit.date(data.request.from))}</b> to <b>${e(kit.date(data.request.to))}</b></span>
    </div>
  </div>
</div>
<div class="sh-meta">${meta}</div>`;
}


//===============================================================
// Booking List
//===============================================================

function listHtml
(
    data:
        BookingListPrintData,
    kit:
        PrintKit,
    type:
        BookingType,
    landscape:
        boolean
):
    string
{
    const e =
        kit.escape;

    // # · Booking No · Date · Customer · Model · Delivery · Days
    // Left · Advance · Status
    const cols =
        landscape
            ? ['8mm', '44mm', '22mm', '', '', '24mm', '26mm', '26mm', '40mm']
            : ['7mm', '36mm', '19mm', '', '', '20mm', '21mm', '21mm', '30mm'];

    const body =
        data.bookings
            .map
            (
                (b, index) =>
                {
                    const left =
                        daysLeft(b, data.today);

                    const note =
                        b.Status === 'Converted' && b.SalesInvoiceNo
                            ? b.SalesInvoiceNo
                            : b.Status === 'Cancelled' && b.CancelledDate
                                ? kit.date(b.CancelledDate)
                                : '';

                    return `<tr>
  <td class="vd-c">${index + 1}</td>
  <td><div class="bl-main">${e(b.BookingNo)}</div>${b.SalesPersonName ? `<div class="bl-sub">${e(b.SalesPersonName)}</div>` : ''}</td>
  <td class="bl-nowrap">${e(kit.date(b.BookingDate))}</td>
  <td><div class="bl-main">${e(b.CustomerName)}</div><div class="bl-sub">${e(b.CustomerPhone || '')}</div></td>
  <td>${e(plainBikeName(b.ModelName) || '-')}</td>
  <td class="bl-nowrap">${b.ExpectedDate ? e(kit.date(b.ExpectedDate)) : '-'}</td>
  <td class="bl-nowrap${left.tone ? ` bl-${left.tone}` : ''}">${e(left.text)}</td>
  <td class="vd-r">${kit.money(b.AdvanceAmount)}</td>
  <td><span class="bl-st bl-st-${e(b.Status.toLowerCase())}">${e(b.Status)}</span>${note ? `<div class="bl-sub">${e(note)}</div>` : ''}</td>
</tr>`;
                }
            )
            .join('');

    const of =
        (status: string) =>
            data.bookings.filter(x => x.Status === status);

    const sum =
        (rows: Booking[]) =>
            rows.reduce((t, x) => t + (Number(x.AdvanceAmount) || 0), 0);

    const open = of('Open');

    const overdue =
        open.filter(x => daysLeft(x, data.today).tone === 'late').length;

    const total =
        sum(data.bookings);

    return `<section class="pv-flow${landscape ? ' pv-landscape' : ''}" data-watermark="">
<div class="pv-run-head">
${listHead(data, kit, type)}
</div>
<div class="pv-body">
<table class="pv-split vd-lines">
  <colgroup>${cols.map(x => x ? `<col style="width:${x}">` : '<col>').join('')}</colgroup>
  <thead><tr>
    <th class="vd-c">#</th>
    <th>Booking No</th>
    <th>Date</th>
    <th>Customer</th>
    <th>${type === 'MB' ? 'Model' : 'Items'}</th>
    <th>Delivery Date</th>
    <th>Days Left</th>
    <th class="vd-r">Advance</th>
    <th>Status</th>
  </tr></thead>
  <tbody>${body || '<tr><td colspan="9" class="vd-c bl-none">No booking in this period.</td></tr>'}</tbody>
  <tfoot>
    <tr class="bl-grand"><td colspan="7" class="vd-r">Total · ${data.bookings.length} booking${data.bookings.length === 1 ? '' : 's'}</td><td class="vd-r">${kit.money(total)}</td><td></td></tr>
  </tfoot>
</table>
<div class="bl-sum">
  <span>Open <b>${open.length}</b> (advance held <b>${kit.money(sum(open))}</b>)</span>
  <span>Overdue for delivery <b>${overdue}</b></span>
  <span>Converted <b>${of('Converted').length}</b></span>
  <span>Cancelled <b>${of('Cancelled').length}</b></span>
</div>
<div class="vd-after bl-sign">
${kit.signatures(['Prepared By', 'Authorised By'])}
</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Excel : one row per booking
//===============================================================

function listSheet
(
    data:
        BookingListPrintData,
    kit:
        PrintKit,
    type:
        BookingType
):
    ExcelSheet
{
    const bold =
        (text: string): ExcelCell =>
            ({ v:text, s:'bold' });

    return {
        name:'Booking List',
        columns:[6, 28, 13, 28, 16, 36, 14, 18, 14, 12, 26, 20],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`BOOKING LIST - ${(TYPE_NAMES[type] ?? type).toUpperCase()}`)],
            [bold('Booked'), `${kit.date(data.request.from)} - ${kit.date(data.request.to)}`, null, bold('Branch'), data.request.branchName || 'All Branches'],
            [bold('Status'), STATUS_NAMES[data.request.status] ?? data.request.status, null, bold('Days left as on'), kit.date(data.today)],
            [],
            [
                bold('#'),
                bold('Booking No'),
                bold('Date'),
                bold('Customer'),
                bold('Phone'),
                bold(type === 'MB' ? 'Model' : 'Items'),
                bold('Delivery Date'),
                bold('Days Left'),
                bold('Advance'),
                bold('Status'),
                bold('Invoice'),
                bold('Sales Person')
            ],
            ...data.bookings.map
            (
                (b, index): ExcelCell[] =>
                [
                    index + 1,
                    b.BookingNo,
                    kit.date(b.BookingDate),
                    b.CustomerName,
                    b.CustomerPhone,
                    plainBikeName(b.ModelName),
                    b.ExpectedDate ? kit.date(b.ExpectedDate) : '',
                    daysLeft(b, data.today).text,
                    { v:Number(b.AdvanceAmount) || 0, s:'money' },
                    b.Status,
                    b.SalesInvoiceNo || '',
                    b.SalesPersonName || ''
                ]
            ),
            [],
            [
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                bold('Total'),
                { v:data.bookings.reduce((t, x) => t + (Number(x.AdvanceAmount) || 0), 0), s:'boldMoney' }
            ]
        ]
    };
}


//===============================================================
// Source
//===============================================================

export function bookingListPrintSource
(
    type:
        BookingType
):
    PrintSourceDef<BookingListPrintData>
{
    return {
        key:bookingListPrintKey(type),

        title:'Booking List',

        // Portrait / Landscape switch in the viewer
        canRotate:true,

        async load
        (
            injector:
                Injector,
            id:
                number | string
        ):
            Promise<BookingListPrintData>
        {
            const now =
                new Date();

            const request:
                BookingListPrintRequest =
                readRequest(id)
                ??
                {
                    from:iso(new Date(now.getFullYear(), now.getMonth(), 1)),
                    to:iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
                    status:'all',
                    branchId:0,
                    branchName:''
                };

            const page =
                await firstValueFrom(
                    injector
                        .get(BookingsService)
                        .getPage(type)
                );

            const today =
                page.Today || iso(now);

            // Nearest delivery first; no delivery date : last
            const key =
                (b: Booking) => b.ExpectedDate || '9999-12-31';

            return {
                request,
                today,
                bookings:
                    page.Bookings
                        .filter
                        (
                            b =>
                                b.BookingDate >= request.from
                                &&
                                b.BookingDate <= request.to
                                &&
                                (request.status === 'all' || b.Status === request.status)
                                &&
                                (!request.branchId || b.BranchId === request.branchId)
                        )
                        .sort
                        (
                            (a, b) =>
                                key(a).localeCompare(key(b))
                                ||
                                a.BookingNo.localeCompare(b.BookingNo)
                        )
            };
        },

        denyReason():
            string
        {
            return '';
        },

        fileName
        (
            data:
                BookingListPrintData
        ):
            string
        {
            return `Booking List ${data.request.from} to ${data.request.to}`;
        },

        documents:
        [
            {
                key:BOOKING_LIST_DOC_KEY,

                title:'Booking List',

                icon:'fas fa-list-check',

                render:
                    (data: BookingListPrintData, kit: PrintKit) =>
                        listHtml(data, kit, type, !!kit.landscape),

                css:
                    BOOKING_LIST_CSS,

                excel:
                    (data: BookingListPrintData, kit: PrintKit) =>
                        listSheet(data, kit, type)
            }
        ]
    } as PrintSourceDef<BookingListPrintData>;
}


export const BOOKING_LIST_MB_PRINT =
    bookingListPrintSource('MB');

export const BOOKING_LIST_SP_PRINT =
    bookingListPrintSource('SP');

export const BOOKING_LIST_AC_PRINT =
    bookingListPrintSource('AC');
