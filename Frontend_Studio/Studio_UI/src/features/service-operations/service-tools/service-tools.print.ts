//===============================================================
// Service Tools print (Service Operations; owner 2026-12-13)
//
// Print Engine source 'service-tools' (the id is the page's
// token in localStorage) :
//   tool-list     the tools as on the Tool Register (filters)
//   tool-holders  the holders and who answers for them
//   tool-count    one count : a periodic count sheet, or the bay
//                 HANDOVER sheet the giver and the receiver sign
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
from '../../../shared/print/print.models';

import
{
    VOUCHER_SWITCH
}
from '../../../shared/components/accounting/voucher-switches';

import
{
    ToolCount,
    ToolHolder,
    ToolListItem,
    amountText,
    dateText
}
from './service-tools.model';

import
{
    ServiceToolsService
}
from './service-tools.service';


export const SERVICE_TOOLS_PRINT_KEY =
    'service-tools';


//===============================================================
// Request saved by the page
//===============================================================

export interface ServiceToolsPrintRequest
{
    // the register
    search:string;
    branchId:number;
    holderId:number;
    status:string;
    due:boolean;
    // one count (its public id)
    countId:string;
}

const STORAGE_PREFIX =
    'appcore.service-tools-print.';

export function saveServiceToolsPrintRequest
(
    request:
        ServiceToolsPrintRequest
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
        // Storage blocked : the viewer prints every tool
    }

    return token;
}

function readRequest
(
    token:
        number | string
):
    ServiceToolsPrintRequest | null
{
    try
    {
        const text =
            localStorage.getItem(STORAGE_PREFIX + token);

        return text
            ? JSON.parse(text) as ServiceToolsPrintRequest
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

export interface ServiceToolsPrintData
{
    request:ServiceToolsPrintRequest;
    centreName:string;
    holderName:string;
    tools:ToolListItem[];
    holders:ToolHolder[];
    count:ToolCount | null;
}


//===============================================================
// Styles
//===============================================================

const TOOLS_CSS = `
.pv-page-inner { padding: 7mm 9mm 6mm; }

.sh { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: stretch; gap: 0 3mm; }
.sh-card { display: flex; align-items: center; gap: 3mm; min-width: 0; padding: 2mm 3mm;
           border: 1px solid #cdd9ee; border-radius: 2mm; background: linear-gradient(180deg, #f7faff 0%, #ffffff 100%); }
.sh-divider { width: 0.5mm; margin: 1.5mm 0; border-radius: 1mm; background: linear-gradient(180deg, #93b4f5, #1e3a8a); }
.sh-logo { display: block; flex: 0 0 auto; height: 11mm; max-width: 22mm; object-fit: contain; }
.sh-co { display: flex; flex-direction: column; min-width: 0; line-height: 1.32; }
.sh-co b { font-size: 11pt; font-weight: 800; color: #0b2a5b; margin-bottom: 0.3mm; }
.sh-co span { font-size: 6.6pt; color: #475569; overflow-wrap: anywhere; }
.sh-doc { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
.sh-kicker { font-size: 6pt; font-weight: 700; letter-spacing: 1.4pt; text-transform: uppercase; color: #64748b; }
.sh-title { font-size: 11pt; font-weight: 800; color: #0b2a5b; }
.sh-asof { margin-top: 0.6mm; font-size: 7pt; color: #475569; }
.sh-meta { display: flex; flex-wrap: wrap; gap: 0.6mm 5mm; margin-top: 2mm; padding: 1.2mm 0 1.6mm; border-top: 1.2px solid #1e3a8a; font-size: 7.4pt; color: #0f172a; font-weight: 600; }
.sh-meta i { margin-right: 1.4mm; font-style: normal; font-size: 6pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #94a3b8; }

table.st-t { width: 100%; border-collapse: collapse; table-layout: fixed; }
.st-t th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: left;
           padding: 1.4mm 1.2mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; white-space: nowrap; }
.st-t th.st-n, .st-t td.st-n { text-align: center; }
.st-t td { padding: 1.3mm 1.2mm; font-size: 7.6pt; text-align: left; border-bottom: 1px solid #eef2f7; overflow-wrap: anywhere; vertical-align: top; }
.st-t td.st-n { font-variant-numeric: tabular-nums; white-space: nowrap; }
.st-main { font-weight: 700; color: #0f172a; }
.st-sub { display: block; font-size: 6.4pt; color: #64748b; }
.st-short { font-weight: 800; color: #0b2a5b; }
.st-blank { display: inline-block; min-width: 10mm; border-bottom: 0.8px solid #94a3b8; height: 3.5mm; }
.st-total td { padding-top: 1.8mm; padding-bottom: 1.8mm; border-top: 1.4px solid #0f172a; border-bottom: 3.5px double #0f172a;
               font-size: 8pt; font-weight: 800; color: #0f172a; }
.st-none { padding: 6mm 0 !important; color: #64748b; text-align: center !important; }
.st-fine { margin-top: 2.5mm; font-size: 6.8pt; color: #64748b; line-height: 1.45; }
.st-declare { margin-top: 4mm; padding: 2.5mm 3mm; border: 1px solid #cdd9ee; border-radius: 2mm; background: #f7faff;
              font-size: 7.4pt; color: #0f172a; line-height: 1.5; }
.st-sign { margin-top: 14mm; }
`;


//===============================================================
// Header and page
//===============================================================

function head
(
    kit:
        PrintKit,
    docTitle:
        string,
    asOf:
        string,
    meta:
        [string, string][]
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

    const lines =
        [address, phones, company?.Email ? `Email : ${company.Email}` : '']
            .filter(part => !!part)
            .map(part => `<span>${e(part)}</span>`)
            .join('');

    const metaHtml =
        meta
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
      <span class="sh-kicker">Service Operations · Service Tools</span>
      <b class="sh-title">${e(docTitle)}</b>
      <span class="sh-asof">${asOf}</span>
    </div>
  </div>
</div>
<div class="sh-meta">${metaHtml}</div>`;
}

function page
(
    headHtml:
        string,
    bodyHtml:
        string,
    kit:
        PrintKit,
    signatures:
        string[]
):
    string
{
    return `<section class="pv-flow${kit.landscape ? ' pv-landscape' : ''}" data-watermark="">
<div class="pv-run-head">
${headHtml}
</div>
<div class="pv-body">
${bodyHtml}
<div class="vd-after st-sign">
${kit.signatures(signatures)}
</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${kit.escape(kit.now())}</div>
</div>
</section>`;
}

function bold
(
    text:
        string
):
    ExcelCell
{
    return { v:text, s:'bold' };
}


//===============================================================
// The tools
//===============================================================

function listHtml
(
    data:
        ServiceToolsPrintData,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const rows =
        data.tools.length === 0
            ? '<tr><td colspan="8" class="st-none">No tool.</td></tr>'
            : data.tools
                .map
                (
                    (t, i) => `<tr>
  <td class="st-n">${i + 1}</td>
  <td><span class="st-main">${e(t.ToolNo)}</span><span class="st-sub">${e(t.Category)}</span></td>
  <td><span class="st-main">${e(t.Name)}</span><span class="st-sub">${e(t.TrackMode === 'SINGLE' ? (t.SerialNo ? 'Serial ' + t.SerialNo : 'Single tool') : 'Counted item')}</span></td>
  <td class="st-n">${t.Quantity}</td>
  <td>${e(t.HolderName)}<span class="st-sub">${e([t.ResponsibleName, t.BranchName].filter(s => !!s).join(' · '))}</span></td>
  <td>${e(t.Condition)}<span class="st-sub">${e(t.NextCalibrationDate ? 'Calibration ' + dateText(t.NextCalibrationDate) : '')}</span></td>
  <td>${e(t.AssetNo || '-')}<span class="st-sub">${e(t.AssetNo ? 'Book value ' + amountText(t.BookValue) : '')}</span></td>
  <td>${e(t.Status)}</td>
</tr>`
                )
                .join('');

    const body =
        `<table class="st-t">
<colgroup><col style="width:5%"><col style="width:11%"><col style="width:22%"><col style="width:6%"><col style="width:21%"><col style="width:12%"><col style="width:13%"><col style="width:10%"></colgroup>
<thead><tr><th class="st-n">#</th><th>Tool No</th><th>Tool</th><th class="st-n">Qty</th><th>Holder</th><th>Condition</th><th>Fixed Asset</th><th>Status</th></tr></thead>
<tbody>${rows}</tbody>
</table>`;

    const r =
        data.request;

    return page
    (
        head
        (
            kit,
            'Tool Register',
            `${data.tools.length} tool(s)`,
            [
                ['Service centre', data.centreName || 'All'],
                ['Holder', data.holderName || 'All'],
                ['Status', r.due ? 'Calibration due' : (r.status || 'All')],
                ['Search', r.search]
            ]
        ),
        body,
        kit,
        ['Prepared By', 'Checked By', 'Workshop In-charge']
    );
}

function listSheet
(
    data:
        ServiceToolsPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    return {
        name:'Tools',
        columns:[12, 30, 16, 8, 26, 22, 22, 12, 16, 14, 14],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold('TOOL REGISTER')],
            [],
            [bold('Tool No'), bold('Tool'), bold('Category'), bold('Qty'), bold('Holder'), bold('Answers For It'), bold('Service Centre'), bold('Condition'), bold('Status'), bold('Calibration'), bold('Fixed Asset')],
            ...data.tools.map
            (
                (t): ExcelCell[] =>
                    [t.ToolNo, t.Name, t.Category, t.Quantity, t.HolderName, t.ResponsibleName, t.BranchName, t.Condition, t.Status, dateText(t.NextCalibrationDate), t.AssetNo]
            )
        ]
    };
}


//===============================================================
// The holders
//===============================================================

function holdersHtml
(
    data:
        ServiceToolsPrintData,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const rows =
        data.holders.length === 0
            ? '<tr><td colspan="6" class="st-none">No holder.</td></tr>'
            : data.holders
                .map
                (
                    (h, i) => `<tr>
  <td class="st-n">${i + 1}</td>
  <td><span class="st-main">${e(h.Name)}</span><span class="st-sub">${e(h.Code)}${h.MemberBayNames ? ' · ' + e(h.MemberBayNames) : ''}</span></td>
  <td>${e(h.HolderTypeText)}<span class="st-sub">${e(h.BranchName)}</span></td>
  <td>${e(h.ResponsibleName || '-')}</td>
  <td class="st-n">${h.ToolCount || 0}</td>
  <td>${h.IsActive ? 'Active' : 'Inactive'}</td>
</tr>`
                )
                .join('');

    const body =
        `<table class="st-t">
<colgroup><col style="width:6%"><col style="width:34%"><col style="width:20%"><col style="width:24%"><col style="width:7%"><col style="width:9%"></colgroup>
<thead><tr><th class="st-n">#</th><th>Holder</th><th>Type</th><th>Answers For The Tools</th><th class="st-n">Tools</th><th>Status</th></tr></thead>
<tbody>${rows}</tbody>
</table>`;

    return page
    (
        head(kit, 'Tool Holders', `${data.holders.length} holder(s)`, [['Service centre', data.centreName || 'All']]),
        body,
        kit,
        ['Prepared By', 'Checked By', 'Workshop In-charge']
    );
}

function holdersSheet
(
    data:
        ServiceToolsPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    return {
        name:'Holders',
        columns:[18, 30, 18, 24, 28, 8, 10],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold('TOOL HOLDERS')],
            [],
            [bold('Code'), bold('Holder'), bold('Type'), bold('Service Centre'), bold('Answers For The Tools'), bold('Tools'), bold('Status')],
            ...data.holders.map
            (
                (h): ExcelCell[] =>
                    [h.Code, h.Name, h.HolderTypeText, h.BranchName, h.ResponsibleName, h.ToolCount || 0, h.IsActive ? 'Active' : 'Inactive']
            )
        ]
    };
}


//===============================================================
// One count : the count sheet / the handover sheet
//===============================================================

function countHtml
(
    data:
        ServiceToolsPrintData,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const c =
        data.count;

    if (!c)
    {
        return page(head(kit, 'Tool Count', '', []), '<p class="st-none">The count was not found.</p>', kit, []);
    }

    const handover =
        c.CountType === 'HANDOVER';

    let expected = 0;
    let found = 0;
    let missing = 0;
    let damaged = 0;

    const rows =
        c.Lines.length === 0
            ? '<tr><td colspan="8" class="st-none">No tool.</td></tr>'
            : c.Lines
                .map
                (
                    (l, i) =>
                    {
                        const short =
                            Math.max(0, l.ExpectedQty - l.FoundQty);

                        expected += l.ExpectedQty;
                        found += l.FoundQty;
                        missing += short;
                        damaged += l.DamagedQty;

                        return `<tr>
  <td class="st-n">${i + 1}</td>
  <td><span class="st-main">${e(l.Name)}</span><span class="st-sub">${e(l.ToolNo)}${l.SerialNo ? ' · ' + e(l.SerialNo) : ''}</span></td>
  <td>${e(l.HolderName)}</td>
  <td class="st-n">${l.ExpectedQty}</td>
  <td class="st-n">${l.FoundQty}</td>
  <td class="st-n">${short ? '<span class="st-short">' + short + '</span>' : '-'}</td>
  <td class="st-n">${l.DamagedQty || '-'}</td>
  <td>${e(l.Note)}</td>
</tr>`;
                    }
                )
                .join('');

    const declare =
        handover
            ? `<div class="st-declare">
I, <b>${e(c.GiverName)}</b>, hand over <b>${e(c.HolderName)}</b> and its toolbox with the tools above, as found on ${e(dateText(c.CountDate))}.
I, <b>${e(c.ReceiverName)}</b>, take them over as found. The tools short are on the giver.
</div>`
            : '';

    const body =
        `<table class="st-t">
<colgroup><col style="width:5%"><col style="width:30%"><col style="width:19%"><col style="width:8%"><col style="width:8%"><col style="width:8%"><col style="width:8%"><col style="width:14%"></colgroup>
<thead><tr><th class="st-n">#</th><th>Tool</th><th>Holder</th><th class="st-n">Expected</th><th class="st-n">Found</th><th class="st-n">Short</th><th class="st-n">Damaged</th><th>Note</th></tr></thead>
<tbody>${rows}</tbody>
<tfoot><tr class="st-total"><td></td><td>Total</td><td></td><td class="st-n">${expected}</td><td class="st-n">${found}</td><td class="st-n">${missing || '-'}</td><td class="st-n">${damaged || '-'}</td><td></td></tr></tfoot>
</table>
${declare}
<div class="st-fine">A single tool not found is marked Lost ; a counted item takes the found quantity ; a damaged one turns the condition to Damaged.${c.IsSigned ? ' Signed sheet received on ' + e(dateText(c.SignedDate)) + '.' : ''}</div>`;

    const signatures =
        handover
            ? [`Giver : ${c.GiverName}`, `Receiver : ${c.ReceiverName}`, 'Workshop In-charge']
            : ['Counted By', 'Checked By', 'Workshop In-charge'];

    return page
    (
        head
        (
            kit,
            handover ? 'Bay Handover Sheet' : 'Tool Count Sheet',
            `${e(c.CountNo)} · ${e(dateText(c.CountDate))}`,
            [
                ['Count no', c.CountNo],
                ['Date', dateText(c.CountDate)],
                ['Service centre', c.BranchName],
                [handover ? 'Bay' : 'Counted', c.HolderName],
                ['Giver', handover ? c.GiverName : ''],
                ['Receiver', handover ? c.ReceiverName : ''],
                ['Remarks', c.Remarks]
            ]
        ),
        body,
        kit,
        signatures
    );
}

function countSheet
(
    data:
        ServiceToolsPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const c =
        data.count;

    return {
        name:'Count',
        columns:[14, 30, 22, 10, 10, 10, 10, 24],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`${c?.CountType === 'HANDOVER' ? 'BAY HANDOVER' : 'TOOL COUNT'} : ${c?.CountNo ?? ''}`)],
            [bold('Date'), dateText(c?.CountDate), bold('Service centre'), c?.BranchName ?? '', bold('Counted'), c?.HolderName ?? ''],
            c?.CountType === 'HANDOVER' ? [bold('Giver'), c.GiverName, bold('Receiver'), c.ReceiverName] : [],
            [],
            [bold('Tool No'), bold('Tool'), bold('Holder'), bold('Expected'), bold('Found'), bold('Short'), bold('Damaged'), bold('Note')],
            ...(c?.Lines ?? []).map
            (
                (l): ExcelCell[] =>
                    [l.ToolNo, l.Name, l.HolderName, l.ExpectedQty, l.FoundQty, Math.max(0, l.ExpectedQty - l.FoundQty), l.DamagedQty, l.Note]
            )
        ]
    };
}


//===============================================================
// Source
//===============================================================

export const SERVICE_TOOLS_PRINT:
    PrintSourceDef<ServiceToolsPrintData> =
{
    key:SERVICE_TOOLS_PRINT_KEY,

    title:'Service Tools',

    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<ServiceToolsPrintData>
    {
        const request:
            ServiceToolsPrintRequest =
            readRequest(id)
            ??
            {
                search:'',
                branchId:0,
                holderId:0,
                status:'',
                due:false,
                countId:''
            };

        const service =
            injector.get(ServiceToolsService);

        const data:
            ServiceToolsPrintData =
        {
            request,
            centreName:'',
            holderName:'',
            tools:[],
            holders:[],
            count:null
        };

        if (request.countId)
        {
            data.count =
                await firstValueFrom(service.getCount(request.countId));

            return data;
        }

        const setup =
            await firstValueFrom(service.getSetup());

        data.centreName =
            (setup?.Centres ?? []).find(c => Number(c.Id) === Number(request.branchId))?.Name ?? '';

        data.holderName =
            (setup?.Holders ?? []).find(h => Number(h.ToolHolderId) === Number(request.holderId))?.Name ?? '';

        data.holders =
            (setup?.Holders ?? []).filter(h => !request.branchId || Number(h.BranchId) === Number(request.branchId));

        const list =
            await firstValueFrom(
                service.getList
                ({
                    search:request.search ?? '',
                    branchId:Number(request.branchId) || 0,
                    holderId:Number(request.holderId) || 0,
                    status:request.status ?? '',
                    due:!!request.due,
                    sort:'',
                    dir:'asc',
                    page:1,
                    pageSize:500
                }));

        data.tools =
            list?.Items ?? [];

        return data;
    },

    denyReason():
        string
    {
        return '';
    },

    fileName
    (
        data:
            ServiceToolsPrintData
    ):
        string
    {
        return data.count
            ? `${data.count.CountType === 'HANDOVER' ? 'Bay Handover' : 'Tool Count'} ${data.count.CountNo}`
            : 'Tool Register';
    },

    documents:
    [
        {
            key:'tool-list',

            title:'Tools',

            available:
                (data: ServiceToolsPrintData) =>
                    !data.count,

            icon:'fas fa-screwdriver-wrench',

            render:
                (data: ServiceToolsPrintData, kit: PrintKit) =>
                    listHtml(data, kit),

            css:
                TOOLS_CSS,

            excel:
                (data: ServiceToolsPrintData, kit: PrintKit) =>
                    listSheet(data, kit)
        },
        {
            key:'tool-holders',

            title:'Holders',

            available:
                (data: ServiceToolsPrintData) =>
                    !data.count,

            icon:'fas fa-toolbox',

            render:
                (data: ServiceToolsPrintData, kit: PrintKit) =>
                    holdersHtml(data, kit),

            css:
                TOOLS_CSS,

            excel:
                (data: ServiceToolsPrintData, kit: PrintKit) =>
                    holdersSheet(data, kit)
        },
        {
            key:'tool-count',

            title:'Count Sheet',

            available:
                (data: ServiceToolsPrintData) =>
                    !!data.count,

            icon:'fas fa-clipboard-check',

            render:
                (data: ServiceToolsPrintData, kit: PrintKit) =>
                    countHtml(data, kit),

            css:
                TOOLS_CSS,

            excel:
                (data: ServiceToolsPrintData, kit: PrintKit) =>
                    countSheet(data, kit)
        }
    ]
};
