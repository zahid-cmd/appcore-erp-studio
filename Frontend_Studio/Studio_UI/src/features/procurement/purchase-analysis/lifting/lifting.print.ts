//===============================================================
// Lifting : print source (Print Engine; owner 2026-12-08)
//
//   /print-viewer/lifting/<token>?doc=<document>
//     lifting-list      the list (its search / status), every row
//     lifting-analysis  every lifting running in a month
//     lifting-record    one lifting : its 12 months, target vs
//                       actual
//   (&orient=landscape : the viewer's Portrait / Landscape switch)
//
// The page saves its view (page type, search, status, month, units
// / value, the lifting) under the token (browser storage); the
// viewer reads the figures again from the server. Excel for each.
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
    LIFTING_PAGE_TITLES,
    Lifting,
    LiftingAnalysis,
    LiftingListItem,
    LiftingMeasure,
    LiftingPageType,
    LiftingRecordAnalysis
}
from './lifting.model';

import
{
    LiftingService
}
from './lifting.service';

import
{
    LiftingAnalysisRow,
    LiftingAnalysisSection,
    achievementOf,
    amountText,
    analysisSections,
    growthOf,
    monthLabel,
    percentText,
    signedText,
    thisMonth,
    toMonthKey
}
from './lifting.calc';


export const LIFTING_PRINT_KEY =
    'lifting';


//===============================================================
// Request saved by the page
//===============================================================

export interface LiftingPrintRequest
{
    pageType:LiftingPageType;
    // the list
    search:string;
    status:string;
    // the analysis : yyyy-MM-01
    monthStart:string;
    measure:LiftingMeasure;
    // one lifting
    publicId:string;
}

const STORAGE_PREFIX =
    'appcore.lifting-print.';

export function saveLiftingPrintRequest
(
    request:
        LiftingPrintRequest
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
        // Storage blocked : the viewer prints the current month
    }

    return token;
}

function readRequest
(
    token:
        number | string
):
    LiftingPrintRequest | null
{
    try
    {
        const text =
            localStorage.getItem(STORAGE_PREFIX + token);

        return text
            ? JSON.parse(text) as LiftingPrintRequest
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

export interface LiftingPrintData
{
    request:LiftingPrintRequest;
    title:string;
    units:boolean;
    // the list / analysis (no lifting asked)
    items:LiftingListItem[];
    analysis:LiftingAnalysis | null;
    sections:LiftingAnalysisSection[];
    // one lifting
    lifting:Lifting | null;
    record:LiftingRecordAnalysis | null;
}

function unitText
(
    measure:
        LiftingMeasure
):
    string
{
    return measure === 'qty' ? 'Units' : 'Value (Tk)';
}

//===============================================================
// Styles
//===============================================================

const LIFTING_CSS = `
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
.sh-asof b { color: #0b2a5b; }
.sh-meta { display: flex; flex-wrap: wrap; gap: 0.6mm 5mm; margin-top: 2mm; padding: 1.2mm 0 1.6mm; border-top: 1.2px solid #1e3a8a; font-size: 7.4pt; color: #0f172a; font-weight: 600; }
.sh-meta i { margin-right: 1.4mm; font-style: normal; font-size: 6pt; font-weight: 700; letter-spacing: 0.6pt; text-transform: uppercase; color: #94a3b8; }

table.lf-t { width: 100%; border-collapse: collapse; table-layout: fixed; }
.lf-t th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: right;
           padding: 1.4mm 1.2mm; border-bottom: 1px solid #0f172a; background: #f8fafc; white-space: nowrap; }
.lf-t thead tr:first-child th { border-top: 1.2px solid #0f172a; }
.lf-t th.lf-l { text-align: left; }
.lf-t th.lf-band { text-align: center; color: #1e3a8a; text-transform: none; letter-spacing: 0; font-size: 7pt; border-bottom: 0.8px solid #cbd5e1; }
.lf-t td { padding: 1.2mm 1.2mm; font-size: 7.6pt; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap;
           border-bottom: 1px solid #eef2f7; }
.lf-t td.lf-l { text-align: left; white-space: normal; overflow-wrap: anywhere; }
.lf-t .lf-gap { border-left: 0.8px solid #e2e8f0; }
.lf-brand .lf-main { font-weight: 700; color: #0f172a; }
.lf-section-title { margin: 4mm 0 1.5mm; font-size: 8.6pt; font-weight: 800; color: #0b2a5b; }
.lf-section-title:first-child { margin-top: 0; }
.lf-sub { font-size: 6.4pt; color: #64748b; }
.lf-model td { color: #475569; font-size: 7.1pt; }
.lf-model td.lf-l { padding-left: 4.5mm; }
.lf-up { color: #1d4ed8; font-weight: 700; }
.lf-down { color: #475569; font-style: italic; }
.lf-ly { color: #64748b; }
.lf-dash { color: #94a3b8; }
.lf-grand td { padding-top: 1.8mm; padding-bottom: 1.8mm; border-top: 1.4px solid #0f172a; border-bottom: 3.5px double #0f172a;
               font-size: 8pt; font-weight: 800; color: #0f172a; }
.lf-none { padding: 6mm 0 !important; color: #64748b; text-align: center !important; }
.lf-fine { margin-top: 2.5mm; font-size: 6.8pt; color: #64748b; }
.lf-sign { margin-top: 12mm; }
`;


//===============================================================
// Header
//===============================================================

function head
(
    data:
        LiftingPrintData,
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
      <span class="sh-kicker">Procurement · Purchase Analysis</span>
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
        PrintKit
):
    string
{
    return `<section class="pv-flow${kit.landscape ? ' pv-landscape' : ''}" data-watermark="">
<div class="pv-run-head">
${headHtml}
</div>
<div class="pv-body">
${bodyHtml}
<div class="vd-after lf-sign">
${kit.signatures(['Prepared By', 'Checked By', 'Authorised By'])}
</div>
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${kit.escape(kit.now())}</div>
</div>
</section>`;
}

function num
(
    value:
        number
):
    string
{
    return value
        ? amountText(value)
        : '<span class="lf-dash">-</span>';
}



//===============================================================
// The list
//===============================================================

function nameOf
(
    x:
        LiftingListItem
):
    { name:string; sub:string }
{
    return x.TargetKind === 'CENTRE'
        ? { name:x.BranchName, sub:'Service centre' }
        : { name:x.BrandName, sub:x.SupplierName || x.SupplierCode || 'Every supplier' };
}

function listHtml
(
    data:
        LiftingPrintData,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const u =
        data.units;

    const rows =
        data.items
            .map
            (
                (x, i) =>
                {
                    const n =
                        nameOf(x);

                    return `<tr>
  <td class="lf-l">${i + 1}</td>
  <td class="lf-l"><div class="lf-main">${e(x.LiftingNo)}</div><div class="lf-sub">${e(x.TargetYearText)}</div></td>
  <td class="lf-l"><div class="lf-main">${e(n.name)}</div><div class="lf-sub">${e(n.sub)}</div></td>
  <td>${num(u ? x.TargetQty : x.TargetAmount)}</td>
  <td class="lf-gap">${num(u ? x.ActualQty : x.ActualAmount)}</td>
  <td>${percentText(x.AchievementPct)}</td>
  <td class="lf-l">${e(x.Status)}</td>
</tr>`;
                }
            )
            .join('');

    const sum =
        (f: (x: LiftingListItem) => number) => data.items.reduce((t, x) => t + (Number(f(x)) || 0), 0);

    const headHtml =
        head(
            data,
            kit,
            `${data.title} : Target Years`,
            `As on <b>${e(kit.now())}</b>`,
            [
                ['Liftings', String(data.items.length)],
                ['Status', data.request.status || 'All'],
                ['Search', data.request.search]
            ]);

    const table =
        `<table class="pv-split lf-t">
  <colgroup><col style="width:8mm"><col style="width:${kit.landscape ? '40mm' : '30mm'}"><col><col style="width:30mm"><col style="width:30mm"><col style="width:16mm"><col style="width:16mm"></colgroup>
  <thead><tr>
    <th class="lf-l">#</th><th class="lf-l">Lifting No</th><th class="lf-l">${data.request.pageType === 'MB' ? 'Brand · Distributor' : 'Brand · Supplier / Centre'}</th>
    <th>Year Target${u ? ' (units)' : ' (Tk)'}</th>
    <th class="lf-gap">Actual To Date${u ? ' (units)' : ' (Tk)'}</th>
    <th>Achieved</th><th class="lf-l">Status</th>
  </tr></thead>
  <tbody>${rows || `<tr><td colspan="7" class="lf-none">No lifting.</td></tr>`}</tbody>
  <tfoot><tr class="lf-grand">
    <td class="lf-l" colspan="3">Total</td>
    <td>${num(sum(x => u ? x.TargetQty : x.TargetAmount))}</td>
    <td class="lf-gap">${num(sum(x => u ? x.ActualQty : x.ActualAmount))}</td>
    <td></td><td></td>
  </tr></tfoot>
</table>
<div class="lf-fine">Actual = posted purchases less posted purchase returns of each target year so far; achieved = actual against the target of the months so far.</div>`;

    return page(headHtml, table, kit);
}


//===============================================================
// The analysis of a month
//===============================================================

function analysisHtml
(
    data:
        LiftingPrintData,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const label =
        data.analysis?.MonthLabel || monthLabel(data.request.monthStart);

    const dev =
        (value: number) =>
            `<span class="${value > 0 ? 'lf-up' : value < 0 ? 'lf-down' : ''}">${signedText(value)}</span>`;

    const row =
        (line: LiftingAnalysisRow) =>
        {
            const cls =
                line.level === 'child' ? 'lf-model' : line.level === 'total' ? 'lf-grand' : 'lf-brand';

            const name =
                line.level === 'group'
                    ? `<div class="lf-main">${e(line.name)}</div><div class="lf-sub">${e(line.sub)} · ${e(line.code)}</div>`
                    : e(line.name);

            return `<tr class="${cls}">
  <td class="lf-l">${name}</td>
  <td class="lf-gap">${num(line.month.target)}</td>
  <td>${num(line.month.actual)}</td>
  <td>${dev(line.month.actual - line.month.target)}</td>
  <td>${percentText(achievementOf(line.month.target, line.month.actual))}</td>
  <td class="lf-gap">${num(line.ytd.target)}</td>
  <td>${num(line.ytd.actual)}</td>
  <td>${dev(line.ytd.actual - line.ytd.target)}</td>
  <td>${percentText(achievementOf(line.ytd.target, line.ytd.actual))}</td>
  <td class="lf-gap lf-ly">${num(line.month.lastYear)}</td>
  <td class="lf-ly">${num(line.ytd.lastYear)}</td>
  <td class="lf-ly">${percentText(growthOf(line.ytd.actual, line.ytd.lastYear))}</td>
</tr>`;
        };

    const cols =
        // shares of the page width : the name column keeps a quarter in
        // portrait and in landscape (fixed mm left it no room)
        ['25%', '7%', '7%', '7.5%', '6.5%', '7%', '7%', '7.5%', '6.5%', '6.5%', '6.5%', '6%'];

    const headHtml =
        head(
            data,
            kit,
            `${data.title} : Analysis`,
            `Month <b>${e(label)}</b>`,
            [
                ['Month', label],
                ['Figures', unitText(data.request.measure)],
                ['Liftings', String(data.sections.reduce((t, s) => t + s.blocks.length, 0))]
            ]);

    const tables =
        data.sections
            .map
            (
                section =>
                    `${data.sections.length > 1 ? `<div class="lf-section-title">${e(section.title)}</div>` : ''}
<table class="pv-split lf-t">
  <colgroup>${cols.map(x => x ? `<col style="width:${x}">` : '<col>').join('')}</colgroup>
  <thead>
    <tr>
      <th class="lf-l" rowspan="2">${e(section.kind === 'BRAND' && data.units ? 'Brand · Distributor' : section.head)}</th>
      <th class="lf-band lf-gap" colspan="4">${e(label)}</th>
      <th class="lf-band lf-gap" colspan="4">Target year to ${e(label)}</th>
      <th class="lf-band lf-gap" colspan="3">Last year</th>
    </tr>
    <tr>
      <th class="lf-gap">Target</th><th>Actual</th><th>Deviation</th><th>Achieved</th>
      <th class="lf-gap">Target</th><th>Actual</th><th>Deviation</th><th>Achieved</th>
      <th class="lf-gap">Month</th><th>To date</th><th>Growth</th>
    </tr>
  </thead>
  <tbody>${section.blocks.flatMap(b => [b.line, ...b.children]).map(row).join('') || '<tr><td colspan="12" class="lf-none">No lifting runs in the month.</td></tr>'}</tbody>
  <tfoot>${row(section.total)}</tfoot>
</table>`
            )
            .join('');

    return page(headHtml, `${tables}<div class="lf-fine">Actual = posted purchases less posted purchase returns. Each lifting counts from the start of its own target year.</div>`, kit);
}


//===============================================================
// One lifting : its 12 months
//===============================================================

interface RecordMonth
{
    label:string;
    targetQty:number;
    targetAmount:number;
    actualQty:number;
    actualAmount:number;
    lastQty:number;
    lastAmount:number;
    reached:boolean;
}

function recordMonths
(
    data:
        LiftingPrintData
):
    RecordMonth[]
{
    const record =
        data.record;

    if (!record)
    {
        return [];
    }

    const now =
        thisMonth();

    return (record.Months ?? []).map
    (
        m =>
        {
            const month =
                toMonthKey(m.MonthStart);

            const rows =
                (record.Rows ?? []).filter(r => toMonthKey(r.MonthStart) === month);

            const target =
                (f: 'TargetQty' | 'TargetAmount') =>
                {
                    const own =
                        rows.filter(r => !Number(r.ModelId)).reduce((t, r) => t + (Number(r[f]) || 0), 0);

                    const split =
                        rows.filter(r => Number(r.ModelId)).reduce((t, r) => t + (Number(r[f]) || 0), 0);

                    return own > 0 ? own : split;
                };

            const total =
                (f: 'ActualQty' | 'ActualAmount' | 'LastYearQty' | 'LastYearAmount') =>
                    rows.reduce((t, r) => t + (Number(r[f]) || 0), 0);

            return {
                label:m.Label,
                targetQty:target('TargetQty'),
                targetAmount:target('TargetAmount'),
                actualQty:total('ActualQty'),
                actualAmount:total('ActualAmount'),
                lastQty:total('LastYearQty'),
                lastAmount:total('LastYearAmount'),
                reached:month <= now
            };
        }
    );
}

function recordHtml
(
    data:
        LiftingPrintData,
    kit:
        PrintKit
):
    string
{
    const e =
        kit.escape;

    const l =
        data.lifting;

    if (!l)
    {
        return page('', '<div class="lf-none">The lifting was not found.</div>', kit);
    }

    const centre =
        l.TargetKind === 'CENTRE';

    const u =
        data.units && !centre;

    const months =
        recordMonths(data);

    const reached =
        months.filter(m => m.reached);

    const sum =
        (list: RecordMonth[], f: keyof RecordMonth) => list.reduce((t, m) => t + (Number(m[f]) || 0), 0);

    const block =
        (m: RecordMonth | null, list: RecordMonth[], label: string, cls: string) =>
        {
            const pick =
                (f: keyof RecordMonth) => m ? Number(m[f]) || 0 : sum(list, f);

            const show =
                m ? m.reached : true;

            const tq = pick('targetQty'), ta = pick('targetAmount');
            const aq = pick('actualQty'), aa = pick('actualAmount');
            const lq = pick('lastQty'), la = pick('lastAmount');

            const base =
                u ? [tq, aq] : [ta, aa];

            return `<tr class="${cls}">
  <td class="lf-l">${e(label)}</td>
  <td class="lf-gap">${num(u ? tq : ta)}</td>
  <td>${show ? num(u ? aq : aa) : '-'}</td>
  <td>${show ? signedText(base[1] - base[0]) : '-'}</td>
  <td>${show ? percentText(achievementOf(base[0], base[1])) : '-'}</td>
  <td class="lf-gap lf-ly">${num(u ? lq : la)}</td>
  <td class="lf-ly">${show ? percentText(growthOf(u ? aq : aa, u ? lq : la)) : '-'}</td>
</tr>`;
        };

    const name =
        centre ? l.BranchName : l.BrandName;

    const sub =
        centre ? 'Service centre' : (l.SupplierName || l.SupplierCode || 'Every supplier');

    const headHtml =
        head(
            data,
            kit,
            `${data.title} : ${l.LiftingNo}`,
            `${e(name)} · ${e(sub)}`,
            [
                ['Target year', l.TargetYearText],
                [centre ? 'Service centre' : 'Brand', name],
                [centre ? '' : (data.units ? 'Distributor' : 'Supplier'), centre ? '' : sub]
            ]);

    const table =
        `<table class="pv-split lf-t">
  <colgroup><col style="width:28mm"><col><col><col><col style="width:18mm"><col><col style="width:18mm"></colgroup>
  <thead><tr>
    <th class="lf-l">Month</th>
    <th class="lf-gap">Target${u ? ' (units)' : ' (Tk)'}</th>
    <th>Actual${u ? ' (units)' : ' (Tk)'}</th>
    <th>Deviation${u ? ' (units)' : ''}</th><th>Achieved</th>
    <th class="lf-gap">Last Year${u ? ' (units)' : ''}</th><th>Growth</th>
  </tr></thead>
  <tbody>${months.map(m => block(m, [], m.label, 'lf-brand')).join('')}</tbody>
  <tfoot>${block(null, reached, 'To date', 'lf-grand')}</tfoot>
</table>
${l.Remarks ? `<div class="lf-fine"><b>Remarks :</b> ${e(l.Remarks)}</div>` : ''}
<div class="lf-fine">Actual = posted purchases less posted purchase returns${data.units && !centre ? ' of the brand, from this supplier' : ''}. Months still to come show the target only.</div>`;

    return page(headHtml, table, kit);
}


//===============================================================
// Excel
//===============================================================

function bold
(
    text:
        string
):
    ExcelCell
{
    return { v:text, s:'bold' };
}

function listSheet
(
    data:
        LiftingPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    return {
        name:'Liftings',
        columns:[6, 18, 22, 28, 28, 12, 14, 12, 14, 10, 10],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`${data.title.toUpperCase()} : TARGET YEARS`)],
            [],
            [bold('#'), bold('Lifting No'), bold('Target Year'), bold('Brand / Centre'), bold('Distributor / Supplier'), bold('Target Units'), bold('Target Tk'), bold('Actual Units'), bold('Actual Tk'), bold('Achieved'), bold('Status')],
            ...data.items.map
            (
                (x, i): ExcelCell[] =>
                {
                    const n =
                        nameOf(x);

                    return [i + 1, x.LiftingNo, x.TargetYearText, n.name, n.sub, x.TargetQty, x.TargetAmount, x.ActualQty, x.ActualAmount, percentText(x.AchievementPct), x.Status];
                }
            )
        ]
    };
}

function analysisSheet
(
    data:
        LiftingPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const line =
        (l: LiftingAnalysisRow): ExcelCell[] =>
        [
            l.level === 'child' ? `   ${l.name}` : l.name,
            l.level === 'group' ? `${l.sub} · ${l.code}` : '',
            l.month.target, l.month.actual, l.month.actual - l.month.target, percentText(achievementOf(l.month.target, l.month.actual)),
            l.ytd.target, l.ytd.actual, l.ytd.actual - l.ytd.target, percentText(achievementOf(l.ytd.target, l.ytd.actual)),
            l.month.lastYear, l.ytd.lastYear, percentText(growthOf(l.ytd.actual, l.ytd.lastYear))
        ];

    return {
        name:'Lifting Analysis',
        columns:[28, 40, 12, 12, 12, 10, 12, 12, 12, 10, 12, 12, 10],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`${data.title.toUpperCase()} : ANALYSIS`)],
            [bold('Month'), data.analysis?.MonthLabel ?? '', bold('Figures'), unitText(data.request.measure)],
            ...data.sections.flatMap
            (
                section =>
                [
                    [],
                    [bold(section.title)],
                    [bold(section.head), bold('Detail'), bold('Month Target'), bold('Month Actual'), bold('Month Deviation'), bold('Month Achieved'), bold('Year Target To Date'), bold('Year Actual To Date'), bold('Year Deviation'), bold('Year Achieved'), bold('Last Year Month'), bold('Last Year To Date'), bold('Growth')],
                    ...section.blocks.flatMap(b => [b.line, ...b.children]).map(line),
                    line(section.total).map((c, i) => i === 0 ? bold('Total') : c)
                ] as ExcelCell[][]
            )
        ]
    };
}

function recordSheet
(
    data:
        LiftingPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const l =
        data.lifting;

    return {
        name:'Lifting',
        columns:[14, 12, 14, 12, 14, 12, 14],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`${data.title.toUpperCase()} : ${l?.LiftingNo ?? ''}`)],
            [bold('Target year'), l?.TargetYearText ?? '', bold(l?.TargetKind === 'CENTRE' ? 'Service centre' : 'Brand'), l?.TargetKind === 'CENTRE' ? l?.BranchName ?? '' : l?.BrandName ?? '', bold('Supplier'), l?.SupplierName || l?.SupplierCode || ''],
            [],
            [bold('Month'), bold('Target Units'), bold('Target Tk'), bold('Actual Units'), bold('Actual Tk'), bold('Last Year Units'), bold('Last Year Tk')],
            ...recordMonths(data).map
            (
                (m): ExcelCell[] =>
                    [m.label, m.targetQty, m.targetAmount, m.reached ? m.actualQty : null, m.reached ? m.actualAmount : null, m.lastQty, m.lastAmount]
            )
        ]
    };
}


//===============================================================
// Source
//===============================================================

export const LIFTING_PRINT:
    PrintSourceDef<LiftingPrintData> =
{
    key:LIFTING_PRINT_KEY,

    title:'Lifting',

    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<LiftingPrintData>
    {
        const request:
            LiftingPrintRequest =
            readRequest(id)
            ??
            {
                pageType:'MB',
                search:'',
                status:'',
                monthStart:thisMonth(),
                measure:'qty',
                publicId:''
            };

        const service =
            injector.get(LiftingService);

        const units =
            request.pageType === 'MB';

        const data:
            LiftingPrintData =
        {
            request,
            title:LIFTING_PAGE_TITLES[request.pageType] ?? 'Lifting',
            units,
            items:[],
            analysis:null,
            sections:[],
            lifting:null,
            record:null
        };

        if (request.publicId)
        {
            data.lifting =
                await firstValueFrom(service.get(request.pageType, request.publicId));

            data.record =
                await firstValueFrom(service.getRecordAnalysis(request.pageType, request.publicId, true));

            return data;
        }

        const list =
            await firstValueFrom(
                service.getList(
                    request.pageType,
                    {
                        search:request.search ?? '',
                        status:request.status ?? '',
                        sort:'',
                        dir:'asc',
                        page:1,
                        pageSize:500
                    }));

        data.items =
            list?.Items ?? [];

        data.analysis =
            await firstValueFrom(service.getAnalysis(request.pageType, request.monthStart || thisMonth(), true));

        data.sections =
            analysisSections(data.analysis, units ? request.measure : 'amount');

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
            LiftingPrintData
    ):
        string
    {
        return data.lifting
            ? `${data.title} ${data.lifting.LiftingNo}`
            : data.title;
    },

    documents:
    [
        {
            key:'lifting-list',

            title:'Target Years',

            // the list's print only (not one lifting's)
            available:
                (data: LiftingPrintData) =>
                    !data.lifting,

            icon:'fas fa-list',

            render:
                (data: LiftingPrintData, kit: PrintKit) =>
                    listHtml(data, kit),

            css:
                LIFTING_CSS,

            excel:
                (data: LiftingPrintData, kit: PrintKit) =>
                    listSheet(data, kit)
        },
        {
            key:'lifting-analysis',

            title:'Lifting Analysis',

            available:
                (data: LiftingPrintData) =>
                    !data.lifting,

            icon:'fas fa-chart-column',

            render:
                (data: LiftingPrintData, kit: PrintKit) =>
                    analysisHtml(data, kit),

            css:
                LIFTING_CSS,

            excel:
                (data: LiftingPrintData, kit: PrintKit) =>
                    analysisSheet(data, kit)
        },
        {
            key:'lifting-record',

            title:'Lifting',

            // one lifting's print only (the form)
            available:
                (data: LiftingPrintData) =>
                    !!data.lifting,

            icon:'fas fa-bullseye',

            render:
                (data: LiftingPrintData, kit: PrintKit) =>
                    recordHtml(data, kit),

            css:
                LIFTING_CSS,

            excel:
                (data: LiftingPrintData, kit: PrintKit) =>
                    recordSheet(data, kit)
        }
    ]
};
