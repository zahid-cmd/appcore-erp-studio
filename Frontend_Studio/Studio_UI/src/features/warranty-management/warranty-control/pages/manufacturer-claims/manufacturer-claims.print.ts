//===============================================================
// Manufacturer Claims : print source (Print Engine; owner 2027-01-01)
//
//   /print-viewer/manufacturer-claims/<brand id>~<from>~<to>~<search text>?doc=list
//
//   brand id  0 = the list of the brands; else the statement of
//             that brand (its claims)
//   from,to   yyyy-MM-dd; not used when a search text is given
//
// Read from the same API as the page, so the paper shows what the
// page shows (every row, not only the page on the screen).
//===============================================================

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injector } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { PrintKit, PrintSourceDef } from '../../../../../shared/print/print.models';
import { wsDay } from '../../../../service-operations/shared/ws.models';

export const MANUFACTURER_CLAIMS_PRINT_KEY =
    'manufacturer-claims';

interface ClaimColumn
{
    header: string;
    right?: boolean;
    main(x: any): string;
    small?(x: any): string;
    total?(rows: any[]): string;
}

interface ClaimPaper
{
    brand: any;
    from: string;
    to: string;
    text: string;
    rows: any[];
    columns: ClaimColumn[];
}

const money =
    (n: number): string => Number(n || 0).toLocaleString('en-US');

const amount =
    (n: number): string => Number(n || 0) > 0 ? money(n) : '-';

const sum =
    (rows: any[], field: string): number => rows.reduce((total, x) => total + Number(x[field] || 0), 0);

const BRAND_COLUMNS: ClaimColumn[] =
[
    { header:'Manufacturer / Brand', main:x => x.brandName },
    { header:'Claims', main:x => `${x.claims}`, small:x => `${x.approved} approved : ${x.waiting} waiting : ${x.rejected} rejected` },
    { header:'Parts Due', main:x => x.partsDue > 0 ? `${x.partsDue} part(s)` : '-', small:x => x.partsDue > 0 && x.partsDueValue > 0 ? `Value ${money(x.partsDueValue)}${x.partsDueEstimated ? ' (est.)' : ''}` : '', total:rows => `${sum(rows, 'partsDue')} part(s)` },
    { header:'Defective Parts', main:x => x.defectiveInCustody > 0 ? `${x.defectiveInCustody} with us` : '-', total:rows => `${sum(rows, 'defectiveInCustody')}` },
    { header:'Stock Value Due', right:true, main:x => amount(x.stockValueDue), total:rows => money(sum(rows, 'stockValueDue')) },
    { header:'Work Cost Claimed', right:true, main:x => amount(x.workCostClaimed), total:rows => money(sum(rows, 'workCostClaimed')) },
    { header:'Ledger Balance', right:true, main:x => x.ledgerCode ? money(x.ledgerBalance) : '-', small:x => x.ledgerCode ? `${x.ledgerName || x.ledgerCode}${x.ledgerShared ? ' (shared)' : ''}` : '' }
];

const CLAIM_COLUMNS: ClaimColumn[] =
[
    { header:'Claim No', main:x => x.claimNo, small:x => `${x.kind} : ${wsDay(x.claimDate)}` },
    { header:'Customer / Stock', main:x => x.customerName || (x.kind === 'Sales' ? 'Stock Bike' : '-'), small:x => x.chassisNo },
    { header:'Parts', main:x => x.partsText, small:x => `${x.partCount} part(s)` },
    { header:'Manufacturer', main:x => x.manufacturerRef ? `Ref ${x.manufacturerRef}` : '-', small:x => x.decisionDate ? `Answered ${wsDay(x.decisionDate)}` : (x.emailDate ? `Emailed ${wsDay(x.emailDate)}` : '') },
    { header:'Status', main:x => x.status, small:x => x.defectiveInCustody > 0 ? `${x.defectiveInCustody} defective with us` : '' },
    { header:'Parts Due', main:x => x.partsDue > 0 ? `${x.partsDue} part(s)` : '-', small:x => x.partsDue > 0 && x.partsDueValue > 0 ? `Value ${money(x.partsDueValue)}` : '', total:rows => `${sum(rows, 'partsDue')} part(s)` },
    { header:'Stock Value Due', right:true, main:x => amount(x.stockValueDue), total:rows => money(sum(rows, 'stockValueDue')) },
    { header:'Work Cost', right:true, main:x => amount(x.workCostClaimed), total:rows => money(sum(rows, 'workCostClaimed')) }
];

// Opens the paper in a new tab; '' = opened, else why not
export function openManufacturerClaimsPrint(router: Router, brandId: number, from: string, to: string, text: string): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', MANUFACTURER_CLAIMS_PRINT_KEY, `${brandId || 0}~${from ?? ''}~${to ?? ''}~${text ?? ''}`],
                { queryParams:{ doc:'list' } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}

const CLAIMS_CSS = `
.pv-page-inner { padding: 7mm 9mm 6mm; }
table.mc-lines { width: 100%; border-collapse: collapse; margin-top: 2mm; }
.mc-lines th { font-size: 6.2pt; font-weight: 700; letter-spacing: 0.4pt; text-transform: uppercase; color: #475569; text-align: left;
               padding: 1.3mm 1.2mm; border-top: 1.2px solid #0f172a; border-bottom: 1px solid #0f172a; background: #f8fafc; }
.mc-lines td { padding: 1.2mm 1.2mm; border-bottom: 1px solid #edf1f6; vertical-align: top; font-size: 7.6pt; overflow-wrap: anywhere; }
.mc-lines td small { display: block; font-size: 6.4pt; color: #64748b; }
.mc-no { width: 7mm; color: #94a3b8; text-align: center !important; }
.mc-right { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.mc-total td { font-weight: 700; border-top: 1px solid #0f172a; border-bottom: 0; }
.mc-note { margin-top: 3mm; font-size: 6.6pt; color: #64748b; }
.mc-sign { margin-top: 12mm; }
`;

function claimsHtml(paper: ClaimPaper, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const body =
        paper.rows
            .map((row, n) =>
                `<tr><td class="mc-no">${n + 1}</td>${
                    paper.columns.map(c =>
                    {
                        const small = c.small ? c.small(row) : '';

                        return `<td class="${c.right ? 'mc-right' : ''}">${e(c.main(row) ?? '')}${small ? `<small>${e(small)}</small>` : ''}</td>`;
                    }).join('')
                }</tr>`)
            .join('');

    const total =
        `<tr class="mc-total"><td></td>${
            paper.columns.map((c, n) => `<td class="${c.right ? 'mc-right' : ''}">${e(n === 0 ? 'Total' : c.total ? c.total(paper.rows) : '')}</td>`).join('')
        }</tr>`;

    const range =
        paper.text ? '' : `${wsDay(paper.from)} to ${wsDay(paper.to)}`;

    const b = paper.brand;

    const title =
        b ? `MANUFACTURER CLAIMS : ${String(b.brandName ?? '').toUpperCase()}` : 'MANUFACTURER CLAIMS';

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.voucherHead(
    {
        title,
        numberLabel:'Printed',
        number:kit.now(),
        meta:
        [
            ...(range ? [{ label:'Claims Of', value:range }] : []),
            ...(paper.text ? [{ label:'Search', value:paper.text }] : []),
            { label:'Rows', value:String(paper.rows.length) },
            ...(b && b.ledgerCode ? [{ label:'Ledger Balance', value:`${money(b.ledgerBalance)}${b.ledgerShared ? ' (shared)' : ''}` }] : [])
        ],
        qr:['Manufacturer Claims', b?.brandName ?? '', range, `${paper.rows.length} row(s)`].filter(x => !!x).join(' | ')
    })}
</div>
<div class="pv-body">
<table class="pv-split mc-lines">
  <thead><tr><th class="mc-no">#</th>${paper.columns.map(c => `<th class="${c.right ? 'mc-right' : ''}">${e(c.header)}</th>`).join('')}</tr></thead>
  <tbody>${body}${total}</tbody>
</table>
<div class="mc-note">The claims are of the period; the dues (parts, stock value, work cost, defective parts) are as of the print time, whatever the period. A part with no stock cost has no value.</div>
${(kit.toggles?.['signatures'] ?? true) ? `<div class="mc-sign">${kit.signatures(['Prepared By', 'Accounts', 'Approved By'])}</div>` : ''}
</div>
<div class="pv-end">
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

export const MANUFACTURER_CLAIMS_PRINT:
    PrintSourceDef<ClaimPaper | null> =
{
    key:MANUFACTURER_CLAIMS_PRINT_KEY,
    title:'Manufacturer Claims',
    canRotate:true,

    async load(injector: Injector, id: number | string): Promise<ClaimPaper | null>
    {
        try
        {
            const parts = String(id).split('~');

            const brandId = Number(parts[0]) || 0;
            const from = parts[1] ?? '';
            const to = parts[2] ?? '';

            // the search text may hold a ~ of its own
            const text = parts.slice(3).join('~').trim();

            const api = `${environment.apiUrl}/warranty-management/warranty-control/manufacturer-claims`;

            let params = new HttpParams();

            params = text ? params.set('find', text) : params.set('from', from).set('to', to);

            const http = injector.get(HttpClient);

            if (brandId)
            {
                const doc = await firstValueFrom(http.get<any>(`${api}/${brandId}`, { params }));

                return { brand:doc?.brand ?? null, from, to, text, rows:doc?.claims ?? [], columns:CLAIM_COLUMNS };
            }

            const rows = (await firstValueFrom(http.get<any[]>(api, { params }))) ?? [];

            return { brand:null, from, to, text, rows, columns:BRAND_COLUMNS };
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: ClaimPaper | null): string
    {
        return !data
            ? 'The statement could not be loaded.'
            : data.rows.length === 0
                ? 'There is nothing to print.'
                : '';
    },

    fileName(data: ClaimPaper | null): string
    {
        return `Manufacturer Claims ${data?.brand?.brandName ?? ''}`.trim();
    },

    documents:
    [
        {
            key:'list',
            title:'Statement',
            icon:'fas fa-industry',
            toggles:
            [
                { key:'signatures', label:'Signature Lines', on:true }
            ],
            render:
                (data: ClaimPaper | null, kit: PrintKit) =>
                    data ? claimsHtml(data, kit) : '',
            css:CLAIMS_CSS
        }
    ]
};
