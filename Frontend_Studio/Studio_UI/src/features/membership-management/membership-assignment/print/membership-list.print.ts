//===============================================================
// Membership List : print source (Print Engine, owner 2026-12-04)
//
//   /print-viewer/membership-list/<token>?doc=membership-list
//   (&orient=landscape : the viewer's Portrait / Landscape switch)
//
// The Membership Status list saves what is on its canvas (tab,
// card, search) under the token (browser storage); the viewer
// reads the memberships again from the server, every page of the
// list. A token that is no longer there prints all memberships.
//
// One document : Membership List (A4 flow, Excel). One row per
// membership : # · Membership · Customer · Motor Bike · Period ·
// Fee · Free Services · Status.
//===============================================================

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
    MembershipStatusService
}
from '../services/membership-status.service';


export const MEMBERSHIP_LIST_PRINT_KEY =
    'membership-list';

export const MEMBERSHIP_LIST_DOC_KEY =
    'membership-list';


//===============================================================
// Request saved by the page
//===============================================================

export interface MembershipListPrintRequest
{
    // all / Pending / Active / Expired / Suspended / Cancelled
    tab:string;
    tabLabel:string;
    // null = every card
    cardId:number | null;
    cardLabel:string;
    // the page's search box
    search:string;
    sort:string;
    dir:string;
}

const STORAGE_PREFIX =
    'appcore.membership-list-print.';

// Saves the request; returns its token (the viewer's id)
export function saveMembershipListPrintRequest
(
    request:
        MembershipListPrintRequest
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
        // Storage blocked : the viewer prints all memberships
    }

    return token;
}

function readRequest
(
    token:
        number | string
):
    MembershipListPrintRequest | null
{
    try
    {
        const text =
            localStorage.getItem(STORAGE_PREFIX + token);

        return text
            ? JSON.parse(text) as MembershipListPrintRequest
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

interface PrintMembership
{
    MembershipNo:string;
    CardName:string;
    CustomerName:string;
    Type:string;
    Bike:string;
    ChassisNo:string;
    Start:string;
    Expiry:string;
    Waiting:boolean;
    Fee:number;
    FeeLine:string;
    Services:string;
    Status:string;
    StatusLine:string;
}

export interface MembershipListPrintData
{
    request:MembershipListPrintRequest;
    rows:PrintMembership[];
    feeTotal:number;
}

// The rows a print can hold (100 a call, one call after another)
const PAGE_SIZE =
    100;

const MAX_PAGES =
    50;

function toRow
(
    item:
        any
):
    PrintMembership
{
    const fee =
        Number(item.FeeAmount ?? 0);

    const free =
        !!item.IsComplimentary || fee <= 0;

    const services =
        Number(item.FreeServiceCount ?? 0) + Number(item.CarriedServiceCount ?? 0);

    const waiting =
        !!item.AwaitingDelivery;

    return {
        MembershipNo:String(item.MembershipNo ?? ''),
        CardName:String(item.CardName ?? ''),
        CustomerName:String(item.CustomerName ?? ''),
        Type:`${item.CustomerType || 'Inbound'} · ${item.IsComplimentary ? 'Complimentary' : 'Paid'}`,
        Bike:String(item.MotorBikeName ?? '').replace(/Motor\s*Bikes?\s*-\s*/i, ''),
        ChassisNo:String(item.ChassisNo ?? ''),
        Start:String(item.StartDate ?? ''),
        Expiry:String(item.ExpiryDate ?? ''),
        Waiting:waiting,
        Fee:fee,
        FeeLine:free ? 'Complimentary' : item.FeeCollected ? 'Received' : 'Due',
        Services:services > 0 ? `${Number(item.UsedCount ?? 0)} / ${services} taken` : 'None',
        Status:String(item.Status ?? ''),
        StatusLine:
            waiting
                ? 'Waiting for delivery'
                : item.Status === 'Pending' && !item.FeeCollected
                    ? 'Waiting for the fee'
                    : ''
    };
}


//===============================================================
// Styles
//===============================================================

const MEMBERSHIP_LIST_CSS = `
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
.ml-main { font-weight: 700; color: #0f172a; }
.ml-sub { margin-top: 0.2mm; font-size: 6.6pt; color: #64748b; }

.ml-st { display: inline-block; padding: 0 1.6mm; border: 0.8px solid #94a3b8; border-radius: 3mm; font-size: 6.4pt; font-weight: 700; color: #475569; white-space: nowrap; }
.ml-st-active { border-color: #15803d; color: #15803d; }
.ml-st-pending { border-color: #b45309; color: #b45309; }
.ml-st-expired, .ml-st-cancelled { border-color: #b91c1c; color: #b91c1c; }

.ml-grand td { padding-top: 2mm; padding-bottom: 2mm; border-top: 1.4px solid #0f172a; border-bottom: 3.5px double #0f172a;
               font-size: 8.6pt; font-weight: 800; color: #0f172a; }
.ml-none { padding: 6mm 0 !important; color: #64748b; }
.ml-sign { margin-top: 12mm; }
`;


//===============================================================
// Header
//===============================================================

function listHead
(
    data:
        MembershipListPrintData,
    kit:
        PrintKit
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

    const count =
        (status: string) =>
            String(data.rows.filter(x => x.Status === status).length);

    const meta =
        [
            ['Memberships', String(data.rows.length)],
            ['Active', count('Active')],
            ['Pending', count('Pending')],
            ['Card', data.request.cardLabel || ''],
            ['Search', data.request.search || '']
        ]
        .filter(([, value]) => !!value)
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
      <span class="sh-kicker">Membership Management</span>
      <b class="sh-title">Membership List</b>
      <span class="sh-asof">Showing <b>${e(data.request.tabLabel || 'All Memberships')}</b></span>
    </div>
  </div>
</div>
<div class="sh-meta">${meta}</div>`;
}


//===============================================================
// Membership List
//===============================================================

function periodCell
(
    row:
        PrintMembership,
    kit:
        PrintKit
):
    { main:string; sub:string }
{
    return row.Waiting
        ? { main:'On delivery', sub:'starts with the delivery' }
        : { main:kit.date(row.Start.substring(0, 10)), sub:`to ${kit.date(row.Expiry.substring(0, 10))}` };
}

function listHtml
(
    data:
        MembershipListPrintData,
    kit:
        PrintKit,
    landscape:
        boolean
):
    string
{
    const e =
        kit.escape;

    // # · Membership · Customer · Motor Bike · Period · Fee ·
    // Free Services · Status
    const cols =
        landscape
            ? ['9mm', '44mm', '', '62mm', '30mm', '26mm', '26mm', '30mm']
            : ['7mm', '30mm', '', '36mm', '22mm', '19mm', '19mm', '20mm'];

    const body =
        data.rows
            .map
            (
                (row, index) =>
                {
                    const period =
                        periodCell(row, kit);

                    return `<tr>
  <td class="vd-c">${index + 1}</td>
  <td><div class="ml-main">${e(row.MembershipNo)}</div><div class="ml-sub">${e(row.CardName)}</div></td>
  <td><div class="ml-main">${e(row.CustomerName)}</div><div class="ml-sub">${e(row.Type)}</div></td>
  <td><div>${e(row.Bike || '-')}</div>${row.ChassisNo ? `<div class="ml-sub">Chassis ${e(row.ChassisNo)}</div>` : ''}</td>
  <td><div>${e(period.main)}</div><div class="ml-sub">${e(period.sub)}</div></td>
  <td class="vd-r"><div>${kit.money(row.Fee)}</div><div class="ml-sub">${e(row.FeeLine)}</div></td>
  <td class="vd-c">${e(row.Services)}</td>
  <td><span class="ml-st ml-st-${e(row.Status.toLowerCase())}">${e(row.Status)}</span>${row.StatusLine ? `<div class="ml-sub">${e(row.StatusLine)}</div>` : ''}</td>
</tr>`;
                }
            )
            .join('');

    return `<section class="pv-flow${landscape ? ' pv-landscape' : ''}" data-watermark="">
<div class="pv-run-head">
${listHead(data, kit)}
</div>
<div class="pv-body">
<table class="pv-split vd-lines">
  <colgroup>${cols.map(x => x ? `<col style="width:${x}">` : '<col>').join('')}</colgroup>
  <thead><tr>
    <th class="vd-c">#</th>
    <th>Membership</th>
    <th>Customer</th>
    <th>Motor Bike</th>
    <th>Period</th>
    <th class="vd-r">Fee</th>
    <th class="vd-c">Free Services</th>
    <th>Status</th>
  </tr></thead>
  <tbody>${body || '<tr><td colspan="8" class="vd-c ml-none">No membership in this list.</td></tr>'}</tbody>
  <tfoot>
    <tr class="ml-grand"><td colspan="5" class="vd-r">Total · ${data.rows.length} membership${data.rows.length === 1 ? '' : 's'}</td><td class="vd-r">${kit.money(data.feeTotal)}</td><td colspan="2"></td></tr>
  </tfoot>
</table>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Excel : one row per membership
//===============================================================

function listSheet
(
    data:
        MembershipListPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const bold =
        (text: string): ExcelCell =>
            ({ v:text, s:'bold' });

    return {
        name:'Membership List',
        columns:[6, 20, 28, 32, 26, 30, 22, 14, 14, 14, 16, 16, 14, 22],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold('MEMBERSHIP LIST')],
            [bold('Showing'), data.request.tabLabel || 'All Memberships', null, bold('Card'), data.request.cardLabel || 'All', null, bold('Search'), data.request.search || ''],
            [],
            [
                bold('#'),
                bold('Membership No'),
                bold('Card'),
                bold('Customer'),
                bold('Type'),
                bold('Motor Bike'),
                bold('Chassis No'),
                bold('Start'),
                bold('Expiry'),
                bold('Fee'),
                bold('Fee Status'),
                bold('Free Services'),
                bold('Status'),
                bold('Note')
            ],
            ...data.rows.map
            (
                (row, index): ExcelCell[] =>
                [
                    index + 1,
                    row.MembershipNo,
                    row.CardName,
                    row.CustomerName,
                    row.Type,
                    row.Bike,
                    row.ChassisNo,
                    row.Waiting ? 'On delivery' : kit.date(row.Start.substring(0, 10)),
                    row.Waiting ? '' : kit.date(row.Expiry.substring(0, 10)),
                    { v:row.Fee, s:'money' },
                    row.FeeLine,
                    row.Services,
                    row.Status,
                    row.StatusLine
                ]
            ),
            [],
            [
                null, null, null, null, null, null, null, null,
                bold(`Total · ${data.rows.length} memberships`),
                { v:data.feeTotal, s:'boldMoney' }
            ]
        ]
    };
}


//===============================================================
// Source
//===============================================================

export const MEMBERSHIP_LIST_PRINT:
    PrintSourceDef<MembershipListPrintData> =
{
    key:MEMBERSHIP_LIST_PRINT_KEY,

    title:'Membership List',

    // Portrait / Landscape switch in the viewer
    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<MembershipListPrintData>
    {
        const request:
            MembershipListPrintRequest =
            readRequest(id)
            ??
            {
                tab:'all',
                tabLabel:'All Memberships',
                cardId:null,
                cardLabel:'',
                search:'',
                sort:'',
                dir:'asc'
            };

        const service =
            injector.get(MembershipStatusService);

        const items:
            any[] = [];

        // Every page of the list, one call after another
        for (let page = 1; page <= MAX_PAGES; page++)
        {
            const result =
                await firstValueFrom(
                    service.getPaged
                    ({
                        page,
                        pageSize:PAGE_SIZE,
                        search:request.search,
                        sort:request.sort,
                        dir:request.dir,
                        tab:request.tab,
                        cardId:request.cardId ?? undefined
                    })
                );

            const rows =
                result?.items ?? [];

            items.push(...rows);

            if (rows.length < PAGE_SIZE || items.length >= Number(result?.totalCount ?? 0))
            {
                break;
            }
        }

        const rows =
            items.map(toRow);

        return {
            request,
            rows,
            feeTotal:rows.reduce((t, x) => t + x.Fee, 0)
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
            MembershipListPrintData
    ):
        string
    {
        return data.request.tab && data.request.tab !== 'all'
            ? `Membership List ${data.request.tabLabel}`
            : 'Membership List';
    },

    documents:
    [
        {
            key:MEMBERSHIP_LIST_DOC_KEY,

            title:'Membership List',

            icon:'fas fa-id-card',

            render:
                (data: MembershipListPrintData, kit: PrintKit) =>
                    listHtml(data, kit, !!kit.landscape),

            css:
                MEMBERSHIP_LIST_CSS,

            excel:
                (data: MembershipListPrintData, kit: PrintKit) =>
                    listSheet(data, kit)
        }
    ]
};
