//===============================================================
// Print source : an uploaded document (Documents Portal, VAT
// Payment), 2026-11-22
//
//   /print-viewer/portal-document/<kind>_<public id>?doc=document
//
//   kind  mushak  : supplier Mushak 6.3 of a Purchase - MB (its
//                   public id)
//         letter  : a brand's specimen letter (its public id)
//         challan : A-Challan copy of a VAT payment (its public id)
//         our     : OUR Mushak 6.3 of one bike line of a Sales
//                   Invoice - MB : our_<invoice public id>_<line id>.
//                   Printed by the system in the NBR Mushak-6.3
//                   layout (nothing uploaded). 2026-11-23
//
// An uploaded file is shown as it is : no company header, no
// footer, no page number. One printed page per image, or per PDF page (PDF
// pages are drawn with pdf.js : npm i pdfjs-dist@4.10.38). A page
// wider than tall prints on landscape A4.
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
from '../../../../environments/environment';

import
{
    PrintSourceDef
}
from '../../../../shared/print/print.models';

import
{
    OurMushak,
    OurMushakLine
}
from '../models/documents-portal.model';

import
{
    FORM17_CSS,
    Form17,
    loadForm17,
    renderForm17,
    renderOwnerSheet
}
from './form17.print';


export type PortalDocumentKind = 'mushak' | 'letter' | 'challan' | 'our' | 'form17' | 'owner';

// One page of the document as a picture
export interface DocPage
{
    src: string;
    landscape: boolean;
}

export interface PortalDocumentData
{
    kind: PortalDocumentKind;
    publicId: string;
    title: string;
    pages: DocPage[];
    // kind our : the 6.3 the system prints
    our: OurMushak | null;
    // kind form17 / owner : BRTA Form-17 / owner's sheet (2026-11-24)
    form17: Form17 | null;
    // why it cannot be shown ('' = fine)
    problem: string;
}

const TITLES: Record<PortalDocumentKind, string> =
{
    mushak:'Supplier Mushak 6.3',
    letter:'Specimen Letter',
    challan:'A-Challan',
    our:'Mushak 6.3',
    form17:'BRTA Form-17',
    owner:"Owner's Particulars"
};

// Opens the Print Viewer on one document. Our 6.3 : publicId =
// '<invoice public id>_<sales invoice line id>' (ourMushakId)
export function openPortalDocument(kind: PortalDocumentKind, publicId: string): Window | null
{
    return window.open(`/print-viewer/portal-document/${kind}_${publicId}?doc=document`, '_blank');
}

// <invoice public id>_<line id> (0 = the whole corporate invoice),
// plus _<signer id> when a signer was chosen
export function ourMushakId(invoicePublicId: string, lineId: number, signerId = 0): string
{
    return `${invoicePublicId}_${lineId}${signerId > 0 ? `_${signerId}` : ''}`;
}


//===============================================================
// Our Mushak 6.3 (NBR Tax Invoice layout)
//===============================================================

function esc(value: unknown): string
{
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function money(value: number): string
{
    return (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}

// Taka in words (crore / lakh / thousand), e.g. "Taka One Lakh
// Thirty Four Thousand Nine Hundred Only"
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowHundred(n: number): string
{
    return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}

function belowThousand(n: number): string
{
    const h = Math.floor(n / 100);

    const r = n % 100;

    return [h ? `${ONES[h]} Hundred` : '', r ? belowHundred(r) : ''].filter(v => v).join(' ');
}

function takaWords(amount: number): string
{
    const value = Math.round((Number(amount) || 0) * 100);

    let taka = Math.floor(value / 100);

    const paisa = value % 100;

    const parts: string[] = [];

    const crore = Math.floor(taka / 10000000);

    taka %= 10000000;

    const lakh = Math.floor(taka / 100000);

    taka %= 100000;

    const thousand = Math.floor(taka / 1000);

    taka %= 1000;

    if (crore) { parts.push(`${belowThousand(crore)} Crore`); }
    if (lakh) { parts.push(`${belowHundred(lakh)} Lakh`); }
    if (thousand) { parts.push(`${belowHundred(thousand)} Thousand`); }
    if (taka) { parts.push(belowThousand(taka)); }

    return `Taka ${parts.length ? parts.join(' ') : 'Zero'}${paisa ? ` and ${belowHundred(paisa)} Paisa` : ''} Only`;
}

// dd-MM-yyyy as on the form
function formDate(value: string): string
{
    const [y, m, d] = (value || '').split('-');

    return y && m && d ? `${d}-${m}-${y}` : value || '';
}

// one "label : value" line, Bangla label with the English under it
function kv(bn: string, en: string, value: string): string
{
    return `<div class="m63-kv"><div class="m63-k">${bn}<span class="m63-en">${en}</span></div><div class="m63-c">:</div><div class="m63-val">${value}</div></div>`;
}

// A4, the NBR Mushak-6.3 layout, Bangla with English (owner
// 2026-11-23 : one page, buyer copy, no logo, values at MRP)
function renderOurMushak(x: OurMushak): string
{
    const cancelled = x.Status === 'Cancelled';

    const goods =
        (line: OurMushakLine) =>
            [
                `<b>Motor Cycle : ${esc([line.BrandName, line.ModelName].filter(v => v).join(' '))}</b>`,
                [line.ColorName ? `Colour : ${esc(line.ColorName)}` : '', line.ManufactureYear ? `Model year : ${line.ManufactureYear}` : ''].filter(v => v).join(' · '),
                `Chassis : <b class="m63-mono">${esc(line.ChassisNo)}</b>`,
                `Engine / Motor : <b class="m63-mono">${esc(line.EngineNo)}</b>`,
                line.HsCode ? `<span class="m63-soft">HS code : ${esc(line.HsCode)}</span>` : ''
            ]
            .filter(v => v)
            .join('<br>');

    const rows =
        x.Lines
            .map(
                (line, i) => `<tr class="m63-row">
          <td class="c">${i + 1}</td>
          <td class="m63-goods">${goods(line)}</td>
          <td class="c">${esc(line.Unit)}</td>
          <td class="c">${line.Quantity}</td>
          <td class="r">${money(line.UnitValue)}</td>
          <td class="r">${money(line.Value)}</td>
          <td class="c">-</td>
          <td class="r">0.00</td>
          <td class="c">${line.VatRate}%</td>
          <td class="r">${money(line.Vat)}</td>
          <td class="r b">${money(line.Total)}</td>
        </tr>`)
            .join('\n');

    return `<section class="pv-page">
  <div class="m63 notranslate" translate="no">
    ${cancelled ? '<div class="m63-void">CANCELLED</div>' : ''}

    <div class="m63-head">
      <div class="m63-seal-box"><img class="m63-seal" src="/assets/mushak/bd-government-seal.svg" alt="" onerror="this.style.visibility='hidden'"></div>
      <div class="m63-gov">
        <div class="m63-g1">গণপ্রজাতন্ত্রী বাংলাদেশ সরকার</div>
        <div class="m63-g2">জাতীয় রাজস্ব বোর্ড</div>
        <div class="m63-en">Government of the People's Republic of Bangladesh · National Board of Revenue</div>
        <div class="m63-title">কর চালানপত্র <span class="m63-title-en">· TAX INVOICE</span></div>
        <div class="m63-rule">[বিধি ৪০ এর উপ-বিধি (১) এর দফা (গ) ও দফা (চ) দ্রষ্টব্য]</div>
      </div>
      <div class="m63-corner">
        <div class="m63-form">মূসক-৬.৩</div>
        <div class="m63-copy">ক্রেতার কপি <span class="m63-en-i">· Buyer copy</span></div>
      </div>
    </div>

    <div class="m63-info">
      <div class="m63-sec">
        ${kv('নিবন্ধিত ব্যক্তির নাম', 'Name of registered person', `<b>${esc(x.CompanyName)}</b>`)}
        ${kv('নিবন্ধিত ব্যক্তির বিআইএন', 'BIN of registered person', `<b class="m63-bin">${esc(x.CompanyBin)}</b>`)}
        ${kv('চালানপত্র ইস্যুর ঠিকানা', 'Address of invoice issue', `${esc(x.BranchName)}${x.CompanyAddress ? ` · ${esc(x.CompanyAddress)}` : ''}`)}
      </div>
      <div class="m63-sec m63-cols">
        <div>
          ${kv('ক্রেতার নাম', 'Name of buyer', `<b>${esc(x.CustomerName)}</b>${x.CustomerCode ? ` <span class="m63-soft">(${esc(x.CustomerCode)})</span>` : ''}`)}
          ${kv('ক্রেতার বিআইএন', 'BIN of buyer', esc(x.CustomerBin))}
          ${kv('ক্রেতার ঠিকানা', 'Address of buyer', `${esc(x.CustomerAddress)}${x.CustomerPhone ? `${x.CustomerAddress ? ' · ' : ''}${esc(x.CustomerPhone)}` : ''}`)}
        </div>
        <div class="m63-right">
          ${kv('চালানপত্র নম্বর', 'Invoice no.', `<b>${esc(x.MushakNo)}</b>`)}
          ${kv('ইস্যুর তারিখ', 'Date of issue', esc(formDate(x.InvoiceDate)))}
          ${kv('ইস্যুর সময়', 'Time of issue', esc(x.IssueTime))}
          ${x.MushakNo !== x.InvoiceNo ? kv('বিক্রয় চালান', 'Sales invoice', esc(x.InvoiceNo)) : ''}
        </div>
      </div>
      <div class="m63-sec">
        ${kv('সরবরাহের গন্তব্যস্থল', 'Supply destination', esc(x.CustomerAddress) || 'Delivered at showroom')}
        ${kv('যানবাহনের প্রকৃতি ও নম্বর', 'Vehicle type and no.', '')}
      </div>
    </div>

    <table class="m63-lines">
      <colgroup>
        <col style="width:9mm"><col><col style="width:12mm"><col style="width:11mm"><col style="width:18mm"><col style="width:18mm">
        <col style="width:12mm"><col style="width:14mm"><col style="width:12mm"><col style="width:17mm"><col style="width:19mm">
      </colgroup>
      <thead>
        <tr>
          <th>ক্রমিক<br>সংখ্যা</th>
          <th>পণ্য বা সেবার বর্ণনা<br>(প্রযোজ্য ক্ষেত্রে ব্র্যান্ড নামসহ)</th>
          <th>সরবরাহের<br>একক</th>
          <th>পরিমাণ</th>
          <th>একক মূল্য<br>(টাকায়)</th>
          <th>মোট মূল্য<br>(টাকায়)</th>
          <th>সম্পূরক<br>শুল্কের<br>হার</th>
          <th>সম্পূরক<br>শুল্কের পরিমাণ<br>(টাকায়)</th>
          <th>মূসক /<br>সুনির্দিষ্ট<br>করের হার</th>
          <th>মূসক /<br>সুনির্দিষ্ট করের<br>পরিমাণ (টাকায়)</th>
          <th>সকল প্রকার<br>শুল্ক ও করসহ<br>মূল্য</th>
        </tr>
        <tr class="m63-nums"><td>(১)</td><td>(২)</td><td>(৩)</td><td>(৪)</td><td>(৫)</td><td>(৬)</td><td>(৭)</td><td>(৮)</td><td>(৯)</td><td>(১০)</td><td>(১১)</td></tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="5" class="r m63-bn">সর্বমোট <span class="m63-en-i">· Total</span></td>
          <td class="r">${money(x.TotalValue)}</td>
          <td></td>
          <td class="r">0.00</td>
          <td></td>
          <td class="r">${money(x.TotalVat)}</td>
          <td class="r">${money(x.Total)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="m63-words"><span class="m63-bn b">কথায় <span class="m63-en-i">In words</span> :</span> <i>${esc(takaWords(x.Total))}</i></div>

    <div class="m63-flex"></div>

    <div class="m63-sign">
      <div class="m63-signer">
        <div>প্রতিষ্ঠান কর্তৃপক্ষের দায়িত্বপ্রাপ্ত ব্যক্তির নাম <span class="m63-en-i">(Name of authorised person)</span> : <b>${esc(x.SignerName) || '....................................'}</b></div>
        <div>পদবি <span class="m63-en-i">(Designation)</span> : <b>${esc(x.SignerDesignation) || '....................................'}</b></div>
      </div>
      <div class="m63-line">স্বাক্ষর ও সীল <span class="m63-en-i">Signature and seal</span></div>
    </div>

    <div class="m63-note">* উৎসে কর্তনযোগ্য সরবরাহের ক্ষেত্রে ফরমটি সমন্বিত কর চালানপত্র ও উৎসে কর কর্তন সনদপত্র হিসাবে বিবেচিত হইবে এবং উহা উৎসে কর কর্তনযোগ্য সরবরাহের ক্ষেত্রে প্রযোজ্য হইবে।</div>

    <div class="m63-flex"></div>

    <div class="m63-foot"><span>AppCore ERP · Mushak 6.3 ${esc(x.MushakNo)} · Sales Invoice - MB ${esc(x.InvoiceNo)}${cancelled ? ' · CANCELLED' : ''}</span><span>Page 1 of 1</span></div>
  </div>
</section>`;
}

const OUR_MUSHAK_CSS = `
.m63 { position: absolute; inset: 12mm 12mm 9mm; overflow: hidden; box-sizing: border-box; display: flex; flex-direction: column; gap: 4.2mm; font-family: 'Noto Sans Bengali', 'Nirmala UI', 'Vrinda', Arial, sans-serif; font-size: 8.4pt; line-height: 1.35; color: #111; }
.m63 .b { font-weight: 700; }
.m63-en { font-family: Arial, Helvetica, sans-serif; font-size: 7pt; color: #555; }
.m63-en-i { font-family: Arial, Helvetica, sans-serif; font-size: 7pt; color: #555; font-weight: 400; }
.m63-soft { color: #555; font-family: Arial, Helvetica, sans-serif; }
.m63-mono { font-family: Consolas, 'Courier New', monospace; }
.m63-void { position: absolute; top: 42%; left: 0; right: 0; text-align: center; font: 800 56pt Arial, sans-serif; color: rgba(190, 18, 60, .13); transform: rotate(-20deg); pointer-events: none; }
.m63-head { display: grid; grid-template-columns: 34mm 1fr 34mm; align-items: center; }
.m63-seal-box { display: flex; align-items: center; justify-content: flex-start; }
.m63-seal { width: 25mm; height: 25mm; object-fit: contain; }
.m63-gov { text-align: center; display: flex; flex-direction: column; gap: .3mm; }
.m63-g1 { font-size: 10.5pt; font-weight: 600; }
.m63-g2 { font-size: 9.6pt; font-weight: 600; }
.m63-title { margin-top: 1.4mm; font-size: 13.5pt; font-weight: 700; }
.m63-title-en { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; letter-spacing: .12em; }
.m63-rule { font-size: 7.6pt; color: #333; }
.m63-corner { display: flex; flex-direction: column; align-items: flex-end; gap: 1.4mm; align-self: start; }
.m63-form { border: 1.4px solid #111; padding: 1mm 3.4mm; font-weight: 700; font-size: 11pt; }
.m63-copy { font-size: 7.4pt; color: #333; }
.m63-info { border: 1px solid #888; border-radius: 1.5mm; }
.m63-sec { padding: 2.6mm 3.4mm; display: flex; flex-direction: column; gap: 2mm; }
.m63-sec + .m63-sec { border-top: 1px solid #c4c9d2; }
.m63-cols { display: grid; grid-template-columns: 1.5fr 1fr; gap: 5mm; }
.m63-cols > div { display: flex; flex-direction: column; gap: 2mm; min-width: 0; }
.m63-right { border-left: 1px solid #dde1e8; padding-left: 4mm; }
.m63-right .m63-kv { grid-template-columns: 24mm 2.4mm 1fr; }
.m63-kv { display: grid; grid-template-columns: 37mm 2.4mm 1fr; align-items: baseline; }
.m63-k { font-weight: 600; line-height: 1.2; }
.m63-k .m63-en { display: block; font-weight: 400; font-size: 6.6pt; }
.m63-c { font-weight: 600; }
.m63-val { font-family: Arial, Helvetica, sans-serif; font-size: 8pt; min-width: 0; overflow-wrap: anywhere; }
.m63-bin { letter-spacing: .05em; }
.m63-lines { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 7.6pt; }
.m63-lines th, .m63-lines td { border: 1px solid #555; padding: 1mm; }
.m63-lines thead th { background: #eef1f6; font-weight: 600; font-size: 6.6pt; line-height: 1.25; padding: 1mm .5mm; text-align: center; vertical-align: middle; }
.m63-lines .m63-nums td { text-align: center; font-size: 6.8pt; padding: .3mm; color: #333; }
.m63-lines tbody td, .m63-lines tfoot td { font-family: Arial, Helvetica, sans-serif; font-size: 7.4pt; }
.m63-lines .m63-row td { vertical-align: top; padding: 1.8mm 1mm 2.4mm; }
.m63-goods { line-height: 1.5; overflow-wrap: anywhere; }
.m63-lines .c { text-align: center; }
.m63-lines .r { text-align: right; white-space: nowrap; }
.m63-lines tfoot td { background: #f3f5f8; font-weight: 700; padding: 1.4mm 1.2mm; }
.m63-lines tfoot .m63-bn { font-family: 'Noto Sans Bengali', 'Nirmala UI', 'Vrinda', Arial, sans-serif; }
.m63-words { border: 1px solid #888; padding: 1.4mm 2.4mm; font-family: Arial, Helvetica, sans-serif; }
.m63-words .m63-bn { font-family: 'Noto Sans Bengali', 'Nirmala UI', 'Vrinda', Arial, sans-serif; }
.m63-flex { flex: 1 1 0; max-height: 34mm; }
.m63-sign { margin-top: 0; display: grid; grid-template-columns: 1.25fr 1fr; gap: 8mm; align-items: end; }
.m63-signer { display: flex; flex-direction: column; gap: 2.6mm; }
.m63-signer b { font-family: Arial, Helvetica, sans-serif; }
.m63-line { border-top: 1px solid #111; padding-top: .8mm; text-align: center; }
.m63-note { border-top: 1px solid #bbb; padding-top: 1.4mm; font-size: 7.4pt; color: #333; }
.m63-foot { display: flex; justify-content: space-between; font: 6.8pt Arial, Helvetica, sans-serif; color: #777; }
`;


// Loads one Our Mushak 6.3 (Print Viewer and the Documents Portal
// card preview read the same data)
export async function loadOurMushak(http: HttpClient, invoicePublicId: string, lineId: number | string, signerId: number | string = 0): Promise<OurMushak>
{
    const x: any =
        await firstValueFrom(
            http.get(`${environment.apiUrl}/registration-management/registration-processing/documents-portal/our-mushak/${invoicePublicId}/${lineId}?signer=${signerId || 0}`));

    const pick = (o: any, name: string): any => o?.[name] ?? o?.[name.charAt(0).toLowerCase() + name.slice(1)];

    const t = (o: any, name: string): string => String(pick(o, name) ?? '');

    const n = (o: any, name: string): number => Number(pick(o, name) ?? 0) || 0;

    return {
        CompanyName:t(x, 'CompanyName'), CompanyBin:t(x, 'CompanyBin'), CompanyAddress:t(x, 'CompanyAddress'), BranchName:t(x, 'BranchName'),
        CustomerName:t(x, 'CustomerName'), CustomerCode:t(x, 'CustomerCode'), CustomerPhone:t(x, 'CustomerPhone'), CustomerAddress:t(x, 'CustomerAddress'),
        CustomerBin:t(x, 'CustomerBin'), IsCorporate:!!pick(x, 'IsCorporate'),
        MushakNo:t(x, 'MushakNo') || t(x, 'InvoiceNo'), InvoiceNo:t(x, 'InvoiceNo'), InvoiceDate:t(x, 'InvoiceDate').substring(0, 10), IssueTime:t(x, 'IssueTime'), Status:t(x, 'Status'),
        PaymentTerm:t(x, 'PaymentTerm'),
        Lines:((pick(x, 'Lines') ?? []) as any[]).map(
            l => ({
                BrandName:t(l, 'BrandName'), ModelName:t(l, 'ModelName'), ColorName:t(l, 'ColorName'), ChassisNo:t(l, 'ChassisNo'), EngineNo:t(l, 'EngineNo'),
                ManufactureYear:pick(l, 'ManufactureYear') == null ? null : n(l, 'ManufactureYear'),
                HsCode:t(l, 'HsCode'), Unit:t(l, 'Unit'), Quantity:n(l, 'Quantity'), UnitValue:n(l, 'UnitValue'), Value:n(l, 'Value'),
                VatRate:n(l, 'VatRate'), Vat:n(l, 'Vat'), Total:n(l, 'Total')
            })),
        TotalValue:n(x, 'TotalValue'), TotalVat:n(x, 'TotalVat'), Total:n(x, 'Total'),
        SignerName:t(x, 'SignerName'), SignerDesignation:t(x, 'SignerDesignation')
    };
}

// The A4 page itself with its styles, for a scaled preview
export function ourMushakPageHtml(x: OurMushak): string
{
    return `<style>${OUR_MUSHAK_CSS}</style>${renderOurMushak(x)}`;
}


//===============================================================
// File -> page pictures
//===============================================================

function readAsDataUrl(blob: Blob): Promise<string>
{
    return new Promise
    (
        (resolve, reject) =>
        {
            const reader = new FileReader();

            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () => reject(reader.error);

            reader.readAsDataURL(blob);
        }
    );
}

function imageSize(src: string): Promise<{ width:number; height:number }>
{
    return new Promise
    (
        resolve =>
        {
            const image = new Image();

            image.onload = () => resolve({ width:image.naturalWidth, height:image.naturalHeight });
            image.onerror = () => resolve({ width:1, height:1 });

            image.src = src;
        }
    );
}

// pdf.js runs on the page itself (no separate worker file to serve)
async function pdfPages(blob: Blob, scale = 2.2, maxPages = 0): Promise<DocPage[]>
{
    // @ts-ignore : the worker module has no type file
    await import('pdfjs-dist/build/pdf.worker.min.mjs');

    const pdfjs: any = await import('pdfjs-dist');

    const pdf = await pdfjs.getDocument({ data:new Uint8Array(await blob.arrayBuffer()) }).promise;

    const pages: DocPage[] = [];

    const last = maxPages > 0 ? Math.min(maxPages, pdf.numPages) : pdf.numPages;

    for (let n = 1; n <= last; n++)
    {
        const page = await pdf.getPage(n);

        // 2.2 : about 200 dpi on A4, sharp on paper and in the PDF
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        const context = canvas.getContext('2d');

        if (!context)
        {
            continue;
        }

        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext:context, viewport }).promise;

        pages.push({ src:canvas.toDataURL('image/jpeg', scale < 1.5 ? 0.85 : 0.92), landscape:viewport.width > viewport.height });

        page.cleanup();
    }

    await pdf.destroy();

    return pages;
}


//===============================================================
// Preview : the first page as a picture (Documents Portal cards)
//===============================================================

export interface PortalDocumentPreview
{
    src: string;
    pageCount: number;
    landscape: boolean;
}

// A small picture of the first page (PDF via pdf.js, image as it is)
export async function portalDocumentPreview(blob: Blob): Promise<PortalDocumentPreview>
{
    if (blob.type === 'application/pdf')
    {
        // @ts-ignore : the worker module has no type file
        await import('pdfjs-dist/build/pdf.worker.min.mjs');

        const pdfjs: any = await import('pdfjs-dist');

        const pdf = await pdfjs.getDocument({ data:new Uint8Array(await blob.arrayBuffer()) }).promise;

        const count = pdf.numPages;

        await pdf.destroy();

        const pages = await pdfPages(blob, 1.1, 1);

        return { src:pages[0]?.src ?? '', pageCount:count, landscape:!!pages[0]?.landscape };
    }

    const src = await readAsDataUrl(blob);

    const size = await imageSize(src);

    return { src, pageCount:1, landscape:size.width > size.height };
}


//===============================================================
// Source
//===============================================================


//===============================================================
// An uploaded file (supplier 6.3 / letter / A-Challan copy) as
// pictures, one per page (Documents Portal viewer and Document
// Printing)
//===============================================================

export async function loadPortalFilePages(http: HttpClient, kind: PortalDocumentKind, publicId: string): Promise<{ pages: DocPage[]; problem: string }>
{
    if (!['mushak', 'letter', 'challan'].includes(kind) || !/^[0-9a-f-]{36}$/i.test(publicId))
    {
        return { pages:[], problem:'This document link is not valid.' };
    }

    let blob: Blob;

    try
    {
        blob =
            await firstValueFrom(
                http.get(`${environment.apiUrl}/registration-management/registration-processing/documents-portal/${kind}/${publicId}`, { responseType:'blob' }));
    }
    catch (error: any)
    {
        return { pages:[], problem:error?.status === 404 ? 'No file uploaded yet.' : 'The document could not be loaded.' };
    }

    try
    {
        if (blob.type === 'application/pdf')
        {
            return { pages:await pdfPages(blob), problem:'' };
        }

        const src = await readAsDataUrl(blob);

        const size = await imageSize(src);

        return { pages:[{ src, landscape:size.width > size.height }], problem:'' };
    }
    catch
    {
        return {
            pages:[],
            problem:blob.type === 'application/pdf'
                ? 'The PDF could not be drawn (is pdfjs-dist installed? npm i pdfjs-dist@4.10.38).'
                : 'The picture could not be read.'
        };
    }
}

export function filePagesHtml(pages: DocPage[]): string
{
    return pages
        .map(
            page =>
                `<section class="pv-page${page.landscape ? ' pv-landscape' : ''}">
  <div class="pd-page"><img class="pd-img" src="${page.src}" alt=""></div>
</section>`)
        .join('\n');
}

export const PORTAL_FILE_CSS = `
.pd-page { position: absolute; inset: 5mm; display: flex; align-items: center; justify-content: center; }
.pd-img { max-width: 100%; max-height: 100%; object-fit: contain; }
`;

export { renderOurMushak, OUR_MUSHAK_CSS };

export const PORTAL_DOCUMENT_PRINT: PrintSourceDef<PortalDocumentData> =
{
    key:'portal-document',

    // read only (owner 2026-11-23) : no Print, PDF or Excel
    viewOnly:true,

    title:'Document',

    async load(injector: Injector, id: number | string): Promise<PortalDocumentData>
    {
        const raw = String(id ?? '');

        const cut = raw.indexOf('_');

        const kind = (cut > 0 ? raw.substring(0, cut) : '') as PortalDocumentKind;

        const publicId = cut > 0 ? raw.substring(cut + 1) : '';

        const data: PortalDocumentData =
            { kind, publicId, title:TITLES[kind] ?? 'Document', pages:[], our:null, form17:null, problem:'' };

        // BRTA Form-17 / owner's sheet : <invoice public id>_<line id>
        if (kind === 'form17' || kind === 'owner')
        {
            const match = /^([0-9a-f-]{36})_(\d+)$/i.exec(publicId);

            if (!match)
            {
                data.problem = 'This document link is not valid.';

                return data;
            }

            try
            {
                data.form17 = await loadForm17(injector.get(HttpClient), match[1], match[2]);

                data.title = `${TITLES[kind]} ${data.form17.ChassisNo}`;
            }
            catch (error: any)
            {
                data.problem = error?.status === 404 ? 'This sale was not found.' : 'The Form-17 could not be loaded.';
            }

            return data;
        }

        // Our 6.3 : <invoice public id>_<line id>[_<signer id>], line 0
        // = the whole (corporate) invoice; printed from the sale
        if (kind === 'our')
        {
            const match = /^([0-9a-f-]{36})_(\d+)(?:_(\d+))?$/i.exec(publicId);

            if (!match)
            {
                data.problem = 'This document link is not valid.';

                return data;
            }

            try
            {
                data.our = await loadOurMushak(injector.get(HttpClient), match[1], match[2], match[3] ?? 0);

                data.title = `Mushak 6.3 ${data.our.MushakNo}`;
            }
            catch (error: any)
            {
                data.problem = error?.status === 404 ? 'This sale was not found.' : 'The Mushak 6.3 could not be loaded.';
            }

            return data;
        }

        if (!TITLES[kind] || !/^[0-9a-f-]{36}$/i.test(publicId))
        {
            data.problem = 'This document link is not valid.';

            return data;
        }

        const file = await loadPortalFilePages(injector.get(HttpClient), kind, publicId);

        data.pages = file.pages;

        data.problem = file.problem;

        if (!data.problem && data.pages.length === 0 && !data.our)
        {
            data.problem = 'The file has no pages.';
        }

        return data;
    },

    denyReason(data: PortalDocumentData): string
    {
        return data.problem;
    },

    fileName(data: PortalDocumentData): string
    {
        return data.title.replace(/[^A-Za-z0-9 -]/g, '').trim() || 'Document';
    },

    documents:
    [
        {
            key:'document',

            title:'Document',

            icon:'fa-regular fa-file-lines',

            // Fixed pages : the engine adds no header, footer or page number
            render(data: PortalDocumentData): string
            {
                if (data.our)
                {
                    return renderOurMushak(data.our);
                }

                if (data.form17)
                {
                    // Documents Portal (owner 2026-11-24) : Form-17 shows the
                    // Owner's Particulars sheet below it, as page 5 of the
                    // official form ; 'owner' alone = the sheet only
                    return data.kind === 'owner'
                        ? renderOwnerSheet(data.form17)
                        : renderForm17(data.form17) + '\n' + renderOwnerSheet(data.form17);
                }

                return filePagesHtml(data.pages);
            },

            css:PORTAL_FILE_CSS + OUR_MUSHAK_CSS + FORM17_CSS
        }
    ]
};
