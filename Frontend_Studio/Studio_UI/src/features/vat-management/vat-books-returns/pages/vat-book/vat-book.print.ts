//===============================================================
// VAT books : print source (Print Engine; owner 2027-01-01)
//
//   /print-viewer/vat-book/<book>~<type>~<branch id>~<from>~<to>~<opening 1|0>~<search text>?doc=book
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
from '../../../../../shared/print/print.models';

import
{
    VAT_BOOKS,
    VatBookAsk,
    VatBookReport,
    VatBookService,
    VatBookWords,
    vatBookDay
}
from './vat-book.service';

//===============================================================
// Source key (registered in shared/print/print-registry.ts)
//===============================================================

export const VAT_BOOK_PRINT_KEY =
    'vat-book';

interface BookPaper
{
    words: VatBookWords;
    report: VatBookReport;
    branchName: string;
    typeName: string;
    text: string;
}

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openVatBookPrint(router: Router, book: string, ask: VatBookAsk): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', VAT_BOOK_PRINT_KEY, `${book}~${ask.type ?? ''}~${ask.branchId ?? 0}~${ask.from ?? ''}~${ask.to ?? ''}~${ask.opening ? 1 : 0}~${ask.text ?? ''}`],
                { queryParams:{ doc:'book' } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}

//===============================================================
// The paper
//===============================================================

const BOOK_CSS = `
.pv-page-inner { padding: 7mm 9mm 6mm; }
.vb-sum { display: flex; flex-wrap: wrap; gap: 1mm 7mm; padding: 1.8mm 0; border-bottom: 1px solid #cbd5e1; font-size: 8pt; color: #475569; }
.vb-sum b { color: #0f172a; font-variant-numeric: tabular-nums; }
.vb-sum .vb-grand b { color: #0b2a5b; font-size: 9.5pt; }
table.vb-lines { width: 100%; border-collapse: collapse; margin-top: 2mm; }
.vb-lines th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: left;
               padding: 1.3mm 1.2mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; }
.vb-lines td { padding: 1.2mm 1.2mm; border-bottom: 1px solid #edf1f6; vertical-align: middle; font-size: 7.6pt; overflow-wrap: anywhere; }
.vb-lines td small { display: block; font-size: 6.4pt; color: #64748b; }
.vb-lines > thead > tr > th { white-space: normal; vertical-align: bottom; line-height: 1.25; }
.vb-lines tr.vb-total > td { border-top: 1.2px solid #0f172a; border-bottom: 1.2px solid #0f172a; background: #f8fafc; font-weight: 700; font-size: 8pt; color: #0f172a; }
.vb-lines tr.vb-minus > td, .vb-lines tr.vb-minus > td small { color: #c62828; }
.vb-no { width: 7mm; color: #94a3b8; text-align: center !important; }
.vb-right { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.vb-center { text-align: center !important; white-space: nowrap; }
.vb-note { margin-top: 2.5mm; font-size: 7pt; color: #64748b; }
.vb-sign { margin-top: 12mm; break-inside: avoid; }
`;

function bookHtml(paper: BookPaper, kit: PrintKit): string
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
        (value: string): string => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? vatBookDay(value) : (value ?? '');

    const side =
        (align: string): string => align === 'right' ? 'vb-right' : align === 'center' ? 'vb-center' : '';

    // a return or a cancel reads red
    const minus = new Set<number>(report.Minus ?? []);

    const body =
        (report.Rows ?? [])
            .map((row, n) =>
                `<tr class="${minus.has(n) ? 'vb-minus' : ''}"><td class="vb-no">${n + 1}</td>${
                    own.map(o =>
                    {
                        const small = o.under.map(j => cell(row[j])).filter(x => !!x).join('  |  ');

                        return `<td class="${side(o.x.Align)}">${e(cell(row[o.i]))}${small ? `<small>${e(small)}</small>` : ''}</td>`;
                    }).join('')
                }</tr>`)
            .join('');

    // the total line : under the same columns (owner 2027-01-01)
    const totals = report.Totals ?? [];

    const foot =
        totals.some(x => !!x)
            ? `<tr class="vb-total"><td class="vb-no"></td>${own.map(o => `<td class="${side(o.x.Align)}">${e(totals[o.i] ?? '')}</td>`).join('')}</tr>`
            : '';

    const figures = report.Figures ?? [];

    const total = figures[figures.length - 1];

    const period =
        report.Searched ? 'Every period' : `${vatBookDay(report.From)} to ${vatBookDay(report.To)}`;

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title:paper.words.title.toUpperCase(),
        numberLabel:'Period',
        number:period,
        meta:
        [
            { label:'Form', value:paper.words.subtitle.split(' : ')[0] },
            { label:'Type', value:paper.typeName || 'All' },
            { label:'Branch', value:paper.branchName || 'All branches' },
            { label:'Rows', value:String((report.Rows ?? []).length) },
            ...(total ? [{ label:total.Label, value:total.Value }] : []),
            ...(paper.text ? [{ label:'Search', value:paper.text }] : [])
        ],
        qr:[paper.words.title, period, paper.typeName || 'All', paper.branchName || 'All branches', total ? `${total.Label} ${total.Value}` : ''].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<div class="vb-sum">${figures.map((x, i) => `<span class="${i === figures.length - 1 ? 'vb-grand' : ''}">${e(x.Label)} : <b>${e(x.Value)}</b></span>`).join('')}</div>
<table class="pv-split vb-lines">
  <thead><tr><th class="vb-no">#</th>${own.map(o => `<th class="${side(o.x.Align)}">${e(o.x.Header)}</th>`).join('')}</tr></thead>
  <tbody>${body}${foot}</tbody>
</table>
<div class="vb-note">${e(paper.words.fine)}</div>
${(kit.toggles?.['signatures'] ?? true) ? `<div class="vb-sign">${kit.signatures(['Prepared By', 'Accounts', 'Approved By'])}</div>` : ''}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const VAT_BOOK_PRINT:
    PrintSourceDef<BookPaper | null> =
{
    key:VAT_BOOK_PRINT_KEY,
    title:'VAT Book',
    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<BookPaper | null>
    {
        try
        {
            const parts = String(id).split('~');

            const words = VAT_BOOKS[parts[0] ?? ''];

            if (!words)
            {
                return null;
            }

            const type = parts[1] ?? '';

            const branchId = Number(parts[2]) || null;

            // the search text may hold a ~ of its own
            const text = parts.slice(6).join('~');

            const report =
                await firstValueFrom(
                    injector.get(VatBookService).get(
                        words.key,
                        { type, branchId, from:parts[3] ?? '', to:parts[4] ?? '', opening:(parts[5] ?? '1') !== '0', text }));

            return {
                words,
                report,
                branchName:(report.Branches ?? []).find(x => x.Id === (report.BranchId ?? branchId))?.Name ?? '',
                typeName:type ? (words.types.find(x => x.id === type)?.label ?? '') : '',
                text
            };
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: BookPaper | null): string
    {
        return !data
            ? 'The book could not be loaded.'
            : !data.report.CanPrint
                ? `You do not have the "Print" permission on ${data.words.title}.`
                : (data.report.Rows ?? []).length === 0
                    ? 'There is nothing to print.'
                    : '';
    },

    fileName(data: BookPaper | null): string
    {
        return `${data?.words.title ?? 'VAT Book'} ${vatBookDay(data?.report.From ?? '')} to ${vatBookDay(data?.report.To ?? '')}`.trim();
    },

    documents:
    [
        {
            key:'book',
            title:'Book',
            icon:'fas fa-book-open',
            toggles:
            [
                { key:'signatures', label:'Signature Lines', on:true }
            ],
            render:
                (data: BookPaper | null, kit: PrintKit) =>
                    data ? bookHtml(data, kit) : '',
            css:BOOK_CSS
        }
    ]
};
