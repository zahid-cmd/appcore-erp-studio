//===============================================================
// Document Terms (2026-11-21) : the Terms & Conditions a document
// prints (Settings > General Settings > Terms & Conditions).
//
// A document keeps the Default set of its operation from its first
// save; the server answers with that copy, or with today's Default
// set for a document made before this.
//
//   operation : SI sales invoice / SQ sales quotation / BK booking /
//               PO purchase order + the page type (MB / SP / AC),
//               e.g. SIMB, POAC
//
// Used by the print sources (load) and their templates :
//   loadDocumentTerms   the lines ([] = none, or not readable : the
//                       document still prints)
//   documentTermsHtml   the numbered block ('' when no lines)
//   DOCUMENT_TERMS_CSS  its style (added to the document's css)
//===============================================================

import
{
    Injector
}
from '@angular/core';

import
{
    HttpClient
}
from '@angular/common/http';

import
{
    firstValueFrom
}
from 'rxjs';

import
{
    environment
}
from '../../environments/environment';


export async function loadDocumentTerms
(
    injector:
        Injector,
    operation:
        string,
    publicId:
        number | string
):
    Promise<string[]>
{
    try
    {
        const answer =
            await firstValueFrom(
                injector
                    .get(HttpClient)
                    .get<any>(
                        `${environment.apiUrl}/settings/general-settings/terms-conditions/document/${encodeURIComponent(operation)}/${encodeURIComponent(String(publicId))}`
                    )
            );

        const lines =
            (answer?.Lines ?? answer?.lines ?? []) as any[];

        // Print Language of the set (the switch on its form) :
        //   Bn : Bangla when the line has it, else English
        //   En : English, else the Bangla of the line
        const english =
            String(answer?.PrintLanguage ?? answer?.printLanguage ?? '') === 'En';

        return lines
            .map(
                line =>
                {
                    const bn =
                        String(line?.TextBn ?? line?.textBn ?? '').trim();

                    const en =
                        String(line?.TextEn ?? line?.textEn ?? '').trim();

                    return english ? (en || bn) : (bn || en);
                })
            .filter(text => text.length > 0);
    }
    catch
    {
        // the document prints without its terms
        return [];
    }
}


function escapeHtml
(
    text:
        string
):
    string
{
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}


export function documentTermsHtml
(
    lines:
        string[] | undefined | null
):
    string
{
    if
    (
        !lines
        ||
        lines.length === 0
    )
    {
        return '';
    }

    return `<div class="dt-terms"><span>Terms &amp; Conditions</span><ol>${lines.map(line => `<li>${escapeHtml(line)}</li>`).join('')}</ol></div>`;
}


// Looks like the narration row of a voucher : the small heading
// left, the numbered lines right
export const DOCUMENT_TERMS_CSS = `
.dt-terms { display: grid; grid-template-columns: 28mm minmax(0, 1fr); gap: 4mm; margin-top: 3mm; padding: 3mm 0; border-top: 1px dashed #cbd5e1; break-inside: avoid; }
.dt-terms span { padding-top: 0.6mm; font-size: 6.6pt; font-weight: 700; letter-spacing: 0.9pt; text-transform: uppercase; color: #64748b; }
.dt-terms ol { margin: 0; padding-left: 5mm; font-size: 8.2pt; line-height: 1.45; color: #334155; }
.dt-terms li { margin: 0 0 0.6mm; }
`;
