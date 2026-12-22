//===============================================================
// Service Reports : print source (Print Engine)
//
//   /print-viewer/service-report/<report>~<from>~<to>~<branch id>~<search text>?doc=report
//
// A report of Service Reports on paper, as the page shows it : the
// columns the server sends, the small second lines under them and
// the closing row (owner 2026-12-11 : the Service Campaign reports,
// summary and details, are printed).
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

import { WsService } from '../shared/ws.service';

import
{
    WsReport,
    wsDay
}
from '../shared/ws.models';

//===============================================================
// Source key (registered in shared/print/print-registry.ts)
//===============================================================

export const SERVICE_REPORT_PRINT_KEY =
    'service-report';

const TITLES:
    Record<string, string> =
{
    'campaign-summary':'Service Campaign Summary',
    'campaign-details':'Service Campaign Details'
};

interface ReportPaper
{
    key: string;
    title: string;
    report: WsReport;
    branchName: string;
    text: string;
}

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openServiceReportPrint(router: Router, report: string, from: string, to: string, branchId: number | null, text: string): string
{
    const id =
        [report, from ?? '', to ?? '', String(branchId ?? 0), text ?? ''].join('~');

    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', SERVICE_REPORT_PRINT_KEY, id],
                { queryParams:{ doc:'report' } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}

//===============================================================
// The paper
//===============================================================

const REPORT_CSS = `
.pv-page-inner { padding: 7mm 8mm 6mm; }
table.srp-lines { width: 100%; border-collapse: collapse; margin-top: 2mm; }
.srp-lines th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.3pt; text-transform: uppercase; color: #475569; text-align: left;
                padding: 1.3mm 1.1mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; }
.srp-lines td { padding: 1.2mm 1.1mm; border-bottom: 1px solid #edf1f6; vertical-align: top; font-size: 7.6pt; overflow-wrap: anywhere; }
.srp-lines td b { display: block; font-weight: 600; color: #0f172a; }
.srp-lines td small { display: block; font-size: 6.6pt; color: #64748b; }
.srp-no { width: 7mm; color: #94a3b8; text-align: center !important; }
.srp-r { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.srp-c { text-align: center !important; }
.srp-close td { border-top: 1.2px solid #0f172a; border-bottom: 1.2px solid #0f172a; font-size: 7.8pt; font-weight: 800; color: #0b2a5b; }
.srp-fine { margin-top: 2.5mm; font-size: 7pt; color: #64748b; }
.srp-sign { margin-top: 12mm; }
`;

function reportHtml(paper: ReportPaper, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const report = paper.report;

    const columns = report.Columns ?? [];

    // the columns of their own, each with the columns shown under it
    const shown =
        columns
            .map((column, index) => ({ column, index }))
            .filter(x => (x.column.Under ?? -1) < 0)
            // the details of one campaign : the campaign is in the
            // header (Search), not repeated on every row (owner 2026-12-14)
            .filter(x => !(paper.key === 'campaign-details' && !!paper.text && (x.column.Header ?? '').trim() === 'Campaign'))
            .map(x => (
                {
                    ...x,
                    under:columns.map((c, i) => ({ c, i })).filter(u => (u.c.Under ?? -1) === x.index).map(u => u.i)
                }));

    const cls =
        (align: string): string => align === 'right' ? ' class="srp-r"' : align === 'center' ? ' class="srp-c"' : '';

    const cell =
        (row: string[], x: typeof shown[number]): string =>
        {
            const small = x.under.map(i => row[i] ?? '').filter(v => !!v).join(' · ');

            return `<td${cls(x.column.Align)}>${x.under.length > 0 ? `<b>${e(row[x.index] ?? '')}</b>` : e(row[x.index] ?? '')}${small ? `<small>${e(small)}</small>` : ''}</td>`;
        };

    const rows = report.Rows ?? [];

    const totals = report.Totals ?? [];

    const body =
        rows.map((row, i) => `<tr><td class="srp-no">${i + 1}</td>${shown.map(x => cell(row, x)).join('')}</tr>`).join('');

    const close =
        totals.length === 0
            ? ''
            : `<tfoot><tr class="srp-close"><td class="srp-no"></td>${shown.map(x => `<td${cls(x.column.Align)}>${e(totals[x.index] ?? '')}${x.under.map(i => totals[i] ?? '').filter(v => !!v).map(v => `<small>${e(v)}</small>`).join('')}</td>`).join('')}</tr></tfoot>`;

    const period =
        `${wsDay(report.From)} to ${wsDay(report.To)}`;

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:paper.title.toUpperCase(),
        numberLabel:'Period',
        number:period,
        meta:
        [
            { label:'Service Center', value:paper.branchName || 'All service centers' },
            { label:'Rows', value:String(rows.length) },
            ...(paper.text ? [{ label:paper.key === 'campaign-details' ? 'Campaign' : 'Search', value:paper.text }] : [])
        ],
        qr:[paper.title, period, paper.branchName || 'All service centers', `${rows.length} row(s)`].join(' | ')
    })}
</div>
<div class="pv-body">
<table class="pv-split srp-lines">
  <thead><tr><th class="srp-no">#</th>${shown.map(x => `<th${cls(x.column.Align)}>${e(x.column.Header)}</th>`).join('')}</tr></thead>
  <tbody>${body}</tbody>
  ${close}
</table>
${paper.key.startsWith('campaign-') ? '<div class="srp-fine">The job bills of the period that a Service Campaign took something off (a returned bill is left out). The small line under Service, Spare Parts and Lubricants is what the campaign took off (Free / Discount). Discount : all the campaign gave on the bill.</div>' : ''}
${report.Cut ? '<div class="srp-fine">More rows matched than are shown : narrow the period or the search.</div>' : ''}
${(kit.toggles?.['signatures'] ?? true) ? `<div class="srp-sign">${kit.signatures(['Prepared By', 'Service Manager', 'Approved By'])}</div>` : ''}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const SERVICE_REPORT_PRINT:
    PrintSourceDef<ReportPaper | null> =
{
    key:SERVICE_REPORT_PRINT_KEY,

    title:'Service Report',

    // the reports are wide : the viewer offers Landscape
    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<ReportPaper | null>
    {
        try
        {
            const ws = injector.get(WsService);

            const parts = String(id).split('~');

            const key = parts[0] ?? '';

            const branchId = Number(parts[3]) || null;

            const find = parts.slice(4).join('~');

            const report =
                await firstValueFrom(ws.getReport(key, parts[1] ?? '', parts[2] ?? '', branchId, find));

            return {
                key,
                title:TITLES[key] ?? key.split('-').map(x => x.charAt(0).toUpperCase() + x.substring(1)).join(' '),
                report,
                branchName:(report.Branches ?? []).find(x => x.Id === branchId)?.Name ?? '',
                text:find
            };
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: ReportPaper | null): string
    {
        return !data
            ? 'The report could not be loaded.'
            : (data.report.Rows ?? []).length === 0
                ? 'The report has no rows in the period.'
                : '';
    },

    fileName(data: ReportPaper | null): string
    {
        return `${data?.title ?? 'Service Report'} ${wsDay(data?.report.From ?? '')} to ${wsDay(data?.report.To ?? '')}`.trim();
    },

    documents:
    [
        {
            key:'report',
            title:'Report',
            icon:'fas fa-table-list',
            toggles:
            [
                { key:'signatures', label:'Signature Lines', on:true }
            ],
            render:
                (data: ReportPaper | null, kit: PrintKit) =>
                    data ? reportHtml(data, kit) : '',
            css:REPORT_CSS
        }
    ]
};
