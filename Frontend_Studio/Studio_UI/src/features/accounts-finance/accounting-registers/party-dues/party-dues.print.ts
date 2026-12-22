//===============================================================
// Receivable Against Sales / Accounts Payable : print source
// (Print Engine; owner 2026-12-09)
//
//   /print-viewer/party-dues/<report>~<view>~<branch id>~<type>~<as on>~<search text>?doc=dues
//
// Read from the same report as the page, so the paper shows what
// the page shows.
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
    PARTY_DUES,
    PartyDuesReport,
    PartyDuesService,
    PartyDuesWords,
    partyDuesDay
}
from './party-dues.service';


//===============================================================
// Source key (registered in shared/print/print-registry.ts)
//===============================================================

export const PARTY_DUES_PRINT_KEY =
    'party-dues';

interface DuesPaper
{
    words: PartyDuesWords;
    tab: string;
    report: PartyDuesReport;
    branchName: string;
    typeName: string;
    text: string;
}

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openPartyDuesPrint(router: Router, report: string, view: string, branchId: number | null, type: string, asOn: string, text: string): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', PARTY_DUES_PRINT_KEY, `${report}~${view}~${branchId ?? 0}~${type ?? ''}~${asOn ?? ''}~${text ?? ''}`],
                { queryParams:{ doc:'dues' } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}


//===============================================================
// The paper
//===============================================================

const DUES_CSS = `
.pv-page-inner { padding: 7mm 9mm 6mm; }
.pd-sum { display: flex; flex-wrap: wrap; gap: 1mm 7mm; padding: 1.8mm 0; border-bottom: 1px solid #cbd5e1; font-size: 8pt; color: #475569; }
.pd-sum b { color: #0f172a; font-variant-numeric: tabular-nums; }
.pd-sum .pd-grand b { color: #0b2a5b; font-size: 9.5pt; }
table.pd-lines { width: 100%; border-collapse: collapse; margin-top: 2mm; }
.pd-lines th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: left;
               padding: 1.3mm 1.2mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; }
.pd-lines td { padding: 1.2mm 1.2mm; border-bottom: 1px solid #edf1f6; vertical-align: middle; font-size: 7.8pt; overflow-wrap: anywhere; }
.pd-lines td small { display: block; font-size: 6.6pt; color: #64748b; }
.pd-lines > thead > tr > th { white-space: normal; vertical-align: bottom; line-height: 1.25; }
/* the name column keeps its width : many amount columns must not squeeze it to a letter a line */
.pd-lines .pd-name { min-width: 34mm; overflow-wrap: break-word; }
.pd-no { width: 7mm; color: #94a3b8; text-align: center !important; }
.pd-right { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pd-center { text-align: center !important; white-space: nowrap; }
.pd-sub > td { padding: 0 0 1.6mm 0 !important; border-bottom: 1px solid #cbd5e1 !important; }
table.pd-bills { width: 100%; border-collapse: collapse; }
.pd-bills th { font-size: 5.8pt; font-weight: 700; text-transform: uppercase; color: #64748b; text-align: left; padding: 0.8mm 1.2mm; border: 0; border-bottom: 1px solid #e2e8f0; background: #ffffff; }
.pd-bills td { font-size: 7pt; color: #334155; padding: 0.8mm 1.2mm; border: 0; border-bottom: 1px dotted #e2e8f0; }
.pd-note { margin-top: 2.5mm; font-size: 7pt; color: #64748b; }
.pd-sign { margin-top: 12mm; }
`;

function duesHtml(paper: DuesPaper, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const report = paper.report;

    const columns = report.Columns ?? [];

    // the columns of their own, with the ones shown under each
    const own =
        columns
            .map((x, i) => ({ x, i, under:columns.map((y, j) => ({ y, j })).filter(o => (o.y.Under ?? -1) === i).map(o => o.j) }))
            .filter(o => (o.x.Under ?? -1) < 0);

    const cell =
        (value: string): string => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? partyDuesDay(value) : (value ?? '');

    const billColumns = report.DetailColumns ?? [];

    // party views : the bills of the row, under it
    const bills =
        (n: number): string =>
        {
            const rows = (report.Details ?? [])[n] ?? [];

            return billColumns.length === 0 || rows.length === 0
                ? ''
                : `<tr class="pd-sub"><td></td><td colspan="${own.length}"><table class="pd-bills"><thead><tr>${
                    billColumns.map(c => `<th class="${c.Align === 'right' ? 'pd-right' : ''}">${e(c.Header)}</th>`).join('')
                }</tr></thead><tbody>${
                    rows.map(bill => `<tr>${billColumns.map((c, i) => `<td class="${c.Align === 'right' ? 'pd-right' : ''}">${e(cell(bill[i]))}</td>`).join('')}</tr>`).join('')
                }</tbody></table></td></tr>`;
        };

    const body =
        (report.Rows ?? [])
            .map((row, n) =>
                `<tr><td class="pd-no">${n + 1}</td>${
                    own.map((o, k) =>
                    {
                        const small = o.under.map(j => cell(row[j])).filter(x => !!x).join('  |  ');

                        return `<td class="${k === 0 ? 'pd-name' : o.x.Align === 'right' ? 'pd-right' : o.x.Align === 'center' ? 'pd-center' : ''}">${e(cell(row[o.i]))}${small ? `<small>${e(small)}</small>` : ''}</td>`;
                    }).join('')
                }</tr>${bills(n)}`)
            .join('');

    const figures = report.Figures ?? [];

    const total = figures[figures.length - 1];

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:paper.words.title.toUpperCase(),
        numberLabel:'As of',
        number:partyDuesDay(report.AsOn),
        meta:
        [
            { label:'View', value:paper.tab },
            { label:'Branch', value:paper.branchName || 'All branches' },
            ...(paper.typeName ? [{ label:'Type', value:paper.typeName }] : []),
            { label:'Rows', value:String((report.Rows ?? []).length) },
            ...(total ? [{ label:total.Label, value:total.Value }] : []),
            ...(paper.text ? [{ label:'Search', value:paper.text }] : [])
        ],
        qr:[paper.words.title, paper.tab, partyDuesDay(report.AsOn), paper.branchName || 'All branches', total ? `${total.Label} ${total.Value}` : ''].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="pd-sum">${figures.map((x, i) => `<span class="${i === figures.length - 1 ? 'pd-grand' : ''}">${e(x.Label)} : <b>${e(x.Value)}</b></span>`).join('')}</div>
<table class="pv-split pd-lines">
  <thead><tr><th class="pd-no">#</th>${own.map((o, k) => `<th class="${k === 0 ? 'pd-name' : o.x.Align === 'right' ? 'pd-right' : o.x.Align === 'center' ? 'pd-center' : ''}">${e(o.x.Header)}</th>`).join('')}</tr></thead>
  <tbody>${body}</tbody>
</table>
<div class="pd-note">${e(paper.words.fine)}</div>
${(kit.toggles?.['signatures'] ?? true) ? `<div class="pd-sign">${kit.signatures(['Prepared By', 'Accounts', 'Approved By'])}</div>` : ''}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const PARTY_DUES_PRINT:
    PrintSourceDef<DuesPaper | null> =
{
    key:PARTY_DUES_PRINT_KEY,
    title:'Party Dues',
    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<DuesPaper | null>
    {
        try
        {
            const parts = String(id).split('~');

            const words = PARTY_DUES[parts[0] ?? ''];

            if (!words)
            {
                return null;
            }

            const view = parts[1] || words.tabs[0].view;

            const branchId = Number(parts[2]) || null;

            const type = parts[3] ?? '';

            // the search text may hold a ~ of its own
            const asOn = parts[4] ?? '';

            const text = parts.slice(5).join('~');

            const report =
                await firstValueFrom(injector.get(PartyDuesService).get(words.key, view, branchId, type, text, asOn));

            return {
                words,
                tab:words.tabs.find(x => x.view === view)?.label ?? '',
                report,
                branchName:(report.Branches ?? []).find(x => x.Id === (report.BranchId ?? branchId))?.Name ?? '',
                typeName:(report.Types ?? []).find(x => x.Value === type)?.Label ?? '',
                text
            };
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: DuesPaper | null): string
    {
        return !data
            ? 'The report could not be loaded.'
            : !data.report.CanPrint
                ? `You do not have the "Print" permission on ${data.words.title}.`
                : (data.report.Rows ?? []).length === 0
                    ? 'There is nothing to print.'
                    : '';
    },

    fileName(data: DuesPaper | null): string
    {
        return `${data?.words.title ?? 'Party Dues'} ${partyDuesDay(data?.report.AsOn ?? '')}`.trim();
    },

    documents:
    [
        {
            key:'dues',
            title:'Report',
            icon:'fas fa-file-invoice-dollar',
            toggles:
            [
                { key:'signatures', label:'Signature Lines', on:true }
            ],
            render:
                (data: DuesPaper | null, kit: PrintKit) =>
                    data ? duesHtml(data, kit) : '',
            css:DUES_CSS
        }
    ]
};
