//===============================================================
// BRTA Form-17 + Owner's Particulars / Specimen Signature sheet
// (owner 2026-11-24; the official BRTA Form-17 layout, 5 pages)
//
// Fixed A4 pages (<section class="pv-page">) : the engine adds no
// header, footer or page number. Shown read-only on the Documents
// Portal (BRTA Form-17 tab) and printed from Document Printing.
//
// Full = false (the customer registers himself and the switch
// "Form-17 : Full Data for Customer Registration" is OFF) : only
// the chassis and engine / motor numbers are filled; everything
// else is left blank to be written by hand.
//===============================================================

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


export interface Form17
{
    Full: boolean;
    // BOTH / ENGLISH / BANGLA (switches "Form-17 : English Version" / "Bangla Version")
    Language: string;
    IsRegistrationFile: boolean;
    RegistrationProfileNo: string;
    InvoiceNo: string;
    InvoiceDate: string;
    CompanyName: string;
    CompanyAddress: string;
    OwnerName: string;
    FatherName: string;
    MotherName: string;
    DateOfBirth: string;
    Nationality: string;
    Sex: string;
    Guardian: string;
    PresentAddress: string;
    PermanentAddress: string;
    Phone: string;
    NidNo: string;
    TinNo: string;
    JointOwner: string;
    OwnerType: string;
    Hire: string;
    HirePurchase: string;
    IsElectric: boolean;
    VehicleClass: string;
    Maker: string;
    BodyType: string;
    Country: string;
    Colour: string;
    ManufactureYear: string;
    Cylinders: string;
    ChassisNo: string;
    EngineNo: string;
    Fuel: string;
    HorsePower: string;
    Rpm: string;
    Kw: string;
    EngineCc: string;
    Seats: string;
    WheelBase: string;
    UnladenWeight: string;
    LadenWeight: string;
    TyreCount: string;
    TyreSize: string;
    AxleCount: string;
    Dimensions: string;
    ModelName: string;
}


const TEXT_KEYS: (keyof Form17)[] =
[
    'RegistrationProfileNo', 'InvoiceNo', 'InvoiceDate', 'CompanyName', 'CompanyAddress',
    'OwnerName', 'FatherName', 'MotherName', 'DateOfBirth', 'Nationality', 'Sex', 'Guardian',
    'PresentAddress', 'PermanentAddress', 'Phone', 'NidNo', 'TinNo', 'JointOwner', 'OwnerType',
    'Hire', 'HirePurchase', 'VehicleClass', 'Maker', 'BodyType', 'Country', 'Colour',
    'ManufactureYear', 'Cylinders', 'ChassisNo', 'EngineNo', 'Fuel', 'HorsePower', 'Rpm', 'Kw',
    'EngineCc', 'Seats', 'WheelBase', 'UnladenWeight', 'LadenWeight', 'TyreCount', 'TyreSize',
    'AxleCount', 'Dimensions', 'ModelName'
];


// Form-17 data of one bike line : <invoice public id>, <line id>
export async function loadForm17(http: HttpClient, invoicePublicId: string, lineId: number | string): Promise<Form17>
{
    const x: any =
        await firstValueFrom(
            http.get(`${environment.apiUrl}/registration-management/registration-processing/documents-portal/form17/${invoicePublicId}/${lineId}`));

    const pick = (name: string) => x?.[name] ?? x?.[name.charAt(0).toLowerCase() + name.slice(1)];

    const result: any = {};

    for (const key of TEXT_KEYS)
    {
        result[key] = String(pick(key) ?? '');
    }

    result.Full = !!pick('Full');
    result.Language = String(pick('Language') ?? 'BOTH').toUpperCase() || 'BOTH';
    result.IsRegistrationFile = !!pick('IsRegistrationFile');
    result.IsElectric = !!pick('IsElectric');

    return result as Form17;
}


function esc(value: unknown): string
{
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}



//===============================================================
// The official BRTA layout (owner 2026-11-24 : "brta will not
// accept major changes") : the wording, numbering ১-৪৮, sections
// and order of the BRTA Form-17 PDF, English line with the Bangla
// line under it. Our part is filled (owner 5-15, 17; vehicle
// 20-39, 41; chassis + engine / motor also in 47) ; the office /
// BRTA parts stay empty.
//
// Two pages (owner 2026-11-24) : items 1-36 / 37-48 ; with the
// owner's sheet 3 pages. Every item is a grid : a fixed serial
// column (right-aligned) and the label column, so the serials and
// the labels line up down the page (owner 2026-11-24 02:41).
//
// Language (owner 2026-11-24, switches "Form-17 : English
// Version" / "Form-17 : Bangla Version") : BOTH = the official
// bilingual form; ENGLISH / BANGLA = the same form with that
// language's lines only (serials 1. / ১।).
//===============================================================

export type Form17Language = 'BOTH' | 'ENGLISH' | 'BANGLA';

// the language of the page being drawn
let LANG: Form17Language = 'BOTH';

function language(x: Form17): Form17Language
{
    const value = String(x.Language ?? '').toUpperCase();

    return value === 'ENGLISH' || value === 'BANGLA' ? value : 'BOTH';
}

// What is printed : everything when Full, else only the chassis
// and engine / motor numbers (the rest is written by hand)
function fill(x: Form17, key: keyof Form17): string
{
    if (!x.Full && key !== 'ChassisNo' && key !== 'EngineNo')
    {
        return '';
    }

    return String(x[key] ?? '').trim();
}

// L x W x H mm -> [L, W, H]
function sizes(x: Form17): string[]
{
    const parts = fill(x, 'Dimensions').replace(/mm/i, '').split(/\s*x\s*/i).map(v => v.trim());

    return parts.length === 3 ? parts : ['', '', ''];
}

// The filled value, written after the label
function val(value: string): string
{
    return value ? ` <b class="f-d">${esc(value)}</b>` : '';
}

// A value inside a sentence (47), or the form's dotted blank
function inline(value: string, dots: string): string
{
    return value ? `<b class="f-d">${esc(value)}</b>` : dots;
}

// ৫ -> "৫।" (Bangla / both) or "5." (English) ; '' -> ''
function num(no: string): string
{
    if (!no)
    {
        return '';
    }

    if (LANG !== 'ENGLISH')
    {
        return `${no}।`;
    }

    return no.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d))) + '.';
}

// "(Bangla)" -> "Bangla" when the Bangla stands alone
function bare(bn: string): string
{
    return bn.trim().replace(/^\((.*)\)$/s, '$1').trim();
}

// An inline pair : "English <span class="f-bn">(Bangla)</span>"
// keepParen : the English is itself in brackets, (Owner's information)
function bi(en: string, bn: string, keepParen = false): string
{
    if (LANG === 'ENGLISH')
    {
        return en;
    }

    if (LANG === 'BANGLA')
    {
        return `<span class="f-bn">${keepParen ? bn : bare(bn)}</span>`;
    }

    return `${en} <span class="f-bn">${bn}</span>`;
}

// A pair of lines : the English line with the Bangla line under it
function two(en: string, bn: string, enCls = '', bnCls = ''): string
{
    const e = `<div class="f-e${enCls ? ' ' + enCls : ''}">${en}</div>`;

    const b = bn ? `<div class="f-b${bnCls ? ' ' + bnCls : ''}">${bn}</div>` : '';

    return LANG === 'ENGLISH' ? e : LANG === 'BANGLA' ? (bn ? b : e) : e + b;
}

// One item : [serial] [label (+ value) / Bangla label]
//   no   : the serial (৫), '' = none (Date:), or a sub item's mark,
//          taken from the English : "(a)&nbsp; Name" -> (a) | Name
function it(no: string, en: string, bn: string, value = '', cls = ''): string
{
    const mark = no ? '' : (/^\(?[a-c]\)(&nbsp;)?\s*/.exec(en)?.[0] ?? '');

    const label = mark ? en.slice(mark.length) : en;

    const serial = no ? num(no) : mark.replace(/&nbsp;/g, '').trim();

    const lines =
        LANG === 'ENGLISH' || (LANG === 'BANGLA' && !bn)
            ? `<div class="f-e">${label}${val(value)}</div>`
            : LANG === 'BANGLA'
                ? `<div class="f-b f-main">${bn}${val(value)}</div>`
                : `<div class="f-e">${label}${val(value)}</div>${bn ? `<div class="f-b">${bn}</div>` : ''}`;

    return `<div class="f-it${mark ? ' f-sub-it' : ''}${cls ? ' ' + cls : ''}"><span class="f-n${mark ? ' f-mk' : ''}">${serial}</span><div class="f-l">${lines}</div></div>`;
}

function row(cls: string, ...cells: string[]): string
{
    return `<div class="f-row ${cls}">${cells.map(c => `<div>${c}</div>`).join('')}</div>`;
}

// A section heading : "Section II (সেকশন -২)" between two rules,
// its lines under it ; lines : [English, Bangla in brackets, keep
// the brackets]
function head(en: string, bn: string, lines: [string, string, boolean?][]): string
{
    const title =
        LANG === 'ENGLISH' ? en
        : LANG === 'BANGLA' ? `<span class="f-sec-bn">${bare(bn)}</span>`
        : `${en} <span class="f-sec-bn">${bn}</span>`;

    return `<div class="f-sec"><div class="f-sec-t"><span class="f-sec-name">${title}</span></div>${lines.map(l => `<div class="f-sec-sub">${bi(l[0], l[1], !!l[2])}</div>`).join('')}</div>`;
}

// A numbered paragraph item (43-47) : parts in the form's order,
// ['e' | 'b', css class, html]
function para(no: string, cls: string, parts: ['e' | 'b', string, string][]): string
{
    const shown =
        parts.filter(p => LANG === 'BOTH' || (LANG === 'ENGLISH' ? p[0] === 'e' : p[0] === 'b'));

    const body =
        shown.map(p => `<div class="${p[0] === 'e' ? 'f-e' : 'f-b'}${p[1] ? ' ' + p[1] : ''}">${p[2]}</div>`).join('\n  ');

    return `<div class="f-it f-para${cls ? ' ' + cls : ''}"><span class="f-n">${num(no)}</span><div class="f-l">
  ${body}
</div></div>`;
}

function page(body: string, cls = ''): string
{
    return `<section class="pv-page"><div class="f17 lang-${LANG === 'ENGLISH' ? 'en' : LANG === 'BANGLA' ? 'bn' : 'both'}${cls ? ' ' + cls : ''}">${body}</div></section>`;
}

// Date / Encl / Signature row under 44, 45 and 47
function signs(encl: [string, string], sign: [string, string], cls = ''): string
{
    return `<div class="f-signs${cls ? ' ' + cls : ''}">
  <div class="f-sg-date">${two('Date:', 'তারিখ:')}</div>
  <div class="f-sg-encl">${two(encl[0], encl[1])}</div>
  <div class="f-sg-sign">${two(sign[0], sign[1])}</div>
</div>`;
}


export function renderForm17(x: Form17): string
{
    LANG = language(x);

    const electric = x.IsElectric;

    const [length, width, height] = sizes(x);

    const chassis = String(x.ChassisNo ?? '').trim();

    const engine = String(x.EngineNo ?? '').trim();

    const top =
        LANG === 'ENGLISH'
            ? `<div class="f-top-form f-top-form-en">Form-17</div>
  <div class="f-top-en">Application for the registration of motor vehicle</div>
  <div class="f-top-en f-top-rule">[Rules 34(1) and 40(1)]</div>`
        : LANG === 'BANGLA'
            ? `<div class="f-top-form">ফরম-১৭</div>
  <div class="f-top-bn f-top-bn-main">মোটরযান রেজিস্ট্রেশনের আবেদন</div>
  <div class="f-top-bn f-top-bn-main f-top-rule">[বিধি ৩৪(১) ও ৪০(১)]</div>`
            : `<div class="f-top-form">ফরম-১৭</div>
  <div class="f-top-en">Application for the registration of motor vehicle</div>
  <div class="f-top-bn">মোটরযান রেজিস্ট্রেশনের আবেদন</div>
  <div class="f-top-en f-top-rule">[Rules 34(1) and 40(1)]</div>
  <div class="f-top-bn">[বিধি ৩৪(১) ও ৪০(১)]</div>`;

    // page 1 : items 1-36
    const page1 = page(`
<div class="f-top">
  ${top}
</div>

${head('Section-1', '(সেকশন -১)',
    [['To be filled in by the office', '(অফিস কর্তৃক পূরণীয়)']])}

<div class="f-block">
  ${row('f-c3', it('১', 'Diary:', 'ডায়েরি নম্বর:'), it('', 'Date:', 'তারিখ:'), it('', 'Received by:', 'আবেদন গ্রহণকারী:'))}
  ${row('f-c3', it('২', 'Customer ID:', 'গ্রাহক পরিচিতি নম্বর:'), it('৩', 'Vehicle ID:', 'মোটরযানের পরিচিতি নম্বর:'), '')}
  ${row('f-c3', it('৪', 'Registration No:', 'রেজিস্ট্রেশন নম্বর:'), it('', 'Date:', 'তারিখ:'), it('', 'Call on date:', ''))}
</div>

${head('Section II', '(সেকশন -২)',
    [['To be filled in by the Owner', '(মালিক কর্তৃক পূরণীয়)'],
     ['(Owner’s information)', '(মালিকের তথ্যাদি)', true]])}

<div class="f-block">
  ${row('f-c2', it('৫', 'Name of owner:', 'মালিকের নাম:', fill(x, 'OwnerName')), it('৬', 'Date of birth:', 'জন্ম তারিখ:', fill(x, 'DateOfBirth')))}
  ${row('f-c2', it('৭', 'Father/Husband:', 'পিতা/স্বামীর নাম:', fill(x, 'FatherName')), it('৮', 'Nationality:', 'জাতীয়তা:', fill(x, 'Nationality')))}
  ${row('f-c2', it('৯', 'Mother:', 'মাতার নাম:', fill(x, 'MotherName')), it('১০', 'Sex:', 'লিঙ্গ:', fill(x, 'Sex')))}
  ${it('১১', 'Owner’s Address (One only):', 'মালিকের ঠিকানা (একটি মাত্র):', fill(x, 'PresentAddress'))}
  ${row('f-c2', it('১২', 'Guardian’s name:', 'অভিভাবকের নাম:', fill(x, 'Guardian')), it('১৩', 'Mobile No/Phone No:', 'মোবাইল নং/ফোন নং:', fill(x, 'Phone')))}
  ${row('f-c2', it('১৪', 'Joint owner (yes/no):', 'যৌথ মালিক (হ্যাঁ/না):', fill(x, 'JointOwner')), it('১৫', 'Owner type:', 'মালিকের ধরন:', fill(x, 'OwnerType')))}
  ${it('১৬', 'Joint owner information:', 'যৌথ মালিকানা সংক্রান্ত তথ্য:')}
  <div class="f-sub">
    ${row('f-c2', it('', '(a)&nbsp; Name', 'নাম:'), it('', '(b)&nbsp; Name', 'নাম:'))}
    ${row('f-c2', it('', 'Father/Husband:', 'পিতার/স্বামীর নাম:'), it('', 'Father/Husband:', 'পিতার/স্বামীর নাম:'))}
  </div>
  ${it('১৭', 'Hire purchase/hypothecation(yes/no):', 'দায়বদ্ধ ক্রয়/কিস্তি চুক্তি (হ্যাঁ/না):', fill(x, 'HirePurchase'))}
  ${it('১৮', 'Hire purchase/hypothecation information:', 'দায়বদ্ধ ক্রয়/কিস্তি চুক্তিতে আবদ্ধ সংক্রান্ত তথ্য :')}
  <div class="f-sub">
    <div class="f-it f-note-it"><span class="f-n"></span><div class="f-l">${two('The vehicle is subject to hire purchase/hypothecation with:', 'মোটরযানটি যে প্রতিষ্ঠানের সহিত দায়বদ্ধ ক্রয়/কিস্তি চুক্তিতে আবদ্ধ:')}</div></div>
    ${row('f-c2', it('', '(a)&nbsp; Name:', 'নাম:'), it('', '(b)&nbsp; Date', 'তারিখ:'))}
    ${it('', '(c)&nbsp; Address:', 'ঠিকানা:')}
  </div>
</div>

${head('Section III', '(সেকশন-৩)',
    [['(Vehicle information)', '(মোটরযান সংক্রান্ত তথ্যাদি)', true],
     ['To be filled in by the owner', '(মালিক কর্তৃক পূরণীয়)']])}

<div class="f-block">
  ${row('f-c2', it('১৯', 'Prev. Registration No. (if any):', 'পূর্বের রেজিস্ট্রেশন নং (যদি থাকে):'), it('২০', 'Maker’s name:', 'প্রস্তুতকারকের নাম:', fill(x, 'Maker')))}
  ${row('f-c2', it('২১', 'Class of vehicle:', 'মোটরযানের শ্রেণি', fill(x, 'VehicleClass')), it('২২', 'Maker’s Country:', 'প্রস্তুতকারক দেশ:', fill(x, 'Country')))}
  ${row('f-c2', it('২৩', 'Type of body:', 'বডির ধরন:', fill(x, 'BodyType')), it('২৪', 'Color (cabin/body)', 'রং (কেবিন/বডি):', fill(x, 'Colour')))}
  ${row('f-c2', it('২৫', 'Number of cylinders:', 'সিলিন্ডারের সংখ্যা:', fill(x, 'Cylinders')), it('২৪', 'Color (cabin/body)', 'রং (কেবিন/বডি):', fill(x, 'Colour')))}
  ${row('f-c2', it('২৫', 'Number of cylinders:', 'সিলিন্ডারের সংখ্যা:', fill(x, 'Cylinders')), it('২৬', 'Year of manufacture:', 'তৈরির সন:', fill(x, 'ManufactureYear')))}
  ${it('২৭', 'Chassis number:', 'চেসিস নম্বর:', fill(x, 'ChassisNo'))}
  ${it('২৮', 'Engine Number/Motor Number:', 'ইঞ্জিন নম্বর/মোটর নম্বর:', fill(x, 'EngineNo'))}
  ${row('f-c2', it('২৯', 'Horse power/Battery Capacity:', 'অশ্বশক্তি/ ব্যাটারির ক্ষমতা:', fill(x, 'HorsePower')), it('৩০', 'Fuel used:', 'ব্যবহৃত জ্বালানি:', fill(x, 'Fuel')))}
  ${row('f-c2', it('৩১', 'Cubic capacity/Kilowatt:', 'সিসি/কিলোওয়াট:', electric ? fill(x, 'Kw') : fill(x, 'EngineCc')), it('৩২', 'RPM', 'আরপিএম:', fill(x, 'Rpm')))}
  ${row('f-c2', it('৩৩', 'Seats (including driver)', 'আসন সংখ্যা (চালকসহ):', fill(x, 'Seats')), it('৩৪', 'Wheel base', 'হুইল বেজ:', fill(x, 'WheelBase')))}
  ${row('f-c2', it('৩৫', 'Unladen weight (kg)', 'খালি মোটরযানের ওজন (কেজি):', fill(x, 'UnladenWeight')), it('৩৬', 'Maximum laden/train weight (kg):', 'বোঝাইকৃত মোটরযানের ওজন (কেজি):', fill(x, 'LadenWeight')))}
</div>`, 'f-two');

    const axles =
        `<div class="f-axles">${[['a) Front axle', '(সামনের এক্সেল )'], ['b) Rear axle', '(পিছনের এক্সেল)'], ['c) Other axle(s)', '(অন্যান্য এক্সেল)']]
            .map(([e, b]) => `<span>${LANG === 'BANGLA' ? e.slice(0, 3) : ''}${bi(e, b)}</span>`).join('')}</div>`;

    // page 2 : items 37-48
    const page2 = page(`
${head('Section IV', '(সেকশন-৪)',
    [['Additional information for transport vehicle', '(গণপরিবহণের ক্ষেত্রে অতিরিক্ত তথ্যাদি)']])}

<div class="f-block">
  ${row('f-c2', it('৩৭', 'No. of tyres:', 'চাকার সংখ্যা:', fill(x, 'TyreCount')), it('৩৮', 'Tyre size:', 'চাকার সাইজ:', fill(x, 'TyreSize')))}
  ${row('f-c2', it('৩৯', 'No. of axle:', 'এক্সেল সংখ্যা:', fill(x, 'AxleCount')), it('৪০', 'Maximum axle weight (kg):', 'সর্বোচ্চ এক্সেল ওজন (কেজি):') + axles)}
  ${it('৪১', 'Dimensions (mm):', 'পরিমাপ (মিমি):')}
  <div class="f-sub">${row('f-c3', it('', '(a) Overall length', 'সার্বিক দৈর্ঘ্য', length), it('', '(b) Overall width', 'সার্বিক প্রস্থ', width), it('', '(c) Overall height', 'সার্বিক উচ্চতা', height))}</div>
  ${it('৪২', 'Overhangs (%)', 'ওভারহ্যাং')}
  <div class="f-sub">${row('f-c3', it('', '(a) Front', 'সামনে'), it('', '(b) Rear', 'পিছনে'), it('', '(c) Other', 'অন্যান্য'))}</div>
  ${para('৪৩', 'f-43', [
    ['e', 'f-j', 'A copy of the drawing showing the vehicle dimension specifications of the body and of the seating arrangements approved by ......................................... on ……………………… is attached herewith.'],
    ['b', 'f-j', LANG === 'BANGLA'
        ? '………………………. কর্তৃক ………………………. তারিখে অনুমোদনকৃত মোটরযানের বডির বিভিন্ন অংশের পরিমাপ এবং আসন ব্যবস্থার নকশার কপি এতদসঙ্গে সংযুক্ত করা হইলো।'
        : '(………………………. কর্তৃক ………………………. তারিখে অনুমোদনকৃত মোটরযানের বডির বিভিন্ন অংশের পরিমাপ এবং আসন ব্যবস্থার নকশার কপি এতদসঙ্গে সংযুক্ত করা হইলো।)']])}
</div>

${head('Section V', '(সেকশন-৫)',
    [['(Declaration, Certificates and documents)', '(ঘোষণাপত্র, প্রত্যয়ন এবং দলিলাদি)', true]])}

<div class="f-block f-decl">
${para('৪৪', '', [
    ['e', 'f-ttl', 'Declaration by owner:'],
    ['e', 'f-j f-ind', 'I, the undersigned, do hereby declare that to the best of my knowledge and belief, the information given and the documents enclosed (as per list attached) are true. I also declare that in case the papers/documents and information furnished are found to be incorrect at any later stage, I shall be liable for legal action.'],
    ['b', 'f-ttl f-gap', 'মালিক কর্তৃক ঘোষণাপত্র:'],
    ['b', 'f-j f-ind', 'আমি নিম্নস্বাক্ষরকারী এই মর্মে ঘোষণা করিতেছি যে, আমার জানা ও বিশ্বাসমতে উপরিউক্ত তথ্য এবং দাখিলকৃত দলিলাদি (সংযুক্ত তালিকা অনুযায়ী) সত্য। আমি আরো ঘোষণা করিতেছি যে, দাখিলকৃত দলিলাদি এবং তথ্যাদি ভবিষ্যতে ভুয়া প্রমাণিত হইলে আমি আইনগতভাবে দায়ী থাকিবো।']])}

${signs(['Encl: List of documents', 'সংযুক্তি: সংশ্লিষ্ট দলিলাদি'], ['Signature of owner', 'মালিকের স্বাক্ষর'])}

${para('৪৫', '', [
    ['e', 'f-ttl', 'Registered dealer’s certificate:'],
    ['e', 'f-j f-ind', 'I, the undersigned, do hereby certify that the vehicle in question has been sold by me/my firm and the ownership documents attached with the application for registration are true. The information/specifications pertaining to the vehicle are correct and the vehicle complies with all the requirements of the registration.'],
    ['b', 'f-ttl f-gap', 'রেজিস্টার্ড ডিলারের প্রত্যয়ন:'],
    ['b', 'f-j f-ind', 'আমি নিম্নস্বাক্ষরকারী এই মর্মে প্রত্যয়ন করিতেছি যে, বিষয়ভুক্ত মোটরযানটি আমি/আমার প্রতিষ্ঠান কর্তৃক বিক্রয় করা হইয়াছে এবং রেজিস্ট্রেশন আবেদনের সহিত সংযুক্ত মালিকানা সংক্রান্ত দলিলাদি সঠিক রহিয়াছে। সংশ্লিষ্ট মোটরযান সংক্রান্ত তথ্য/ স্পেসিফিকেশন সঠিক রহিয়াছে এবং মোটরযানটি রেজিস্ট্রেশনের সকল শর্ত  পূরণ করিয়াছে।']])}

${signs(['Encl : List of documents', 'সংযুক্তি: সংশ্লিষ্ট দলিলাদি'], ['Signature of registered dealer &amp; Seal', 'রেজিস্টার্ড ডিলারের স্বাক্ষর এবং সিল'])}

${para('৪৬', '', [
    ['e', 'f-ttl', 'Fees and Tax:'],
    ['b', 'f-ttl', 'প্রয়োজনীয় কর ও ফি:'],
    ['e', 'f-ind', 'Necessary fees and taxes amounting to taka..................................................... has been paid to ........................................................ Bank receipts enclosed.'],
    ['b', 'f-ind', 'রেজিস্ট্রেশনের জন্য প্রয়োজনীয় ফি ও কর বাবদ ………………… টাকা ……………… ব্যাংকে জমা প্রদানের রসিদ সংযুক্ত করা হইলো।']])}

<div class="f-signs f-signs-one">
  <div class="f-sg-sign">${two('Signature &amp; Seal of Concern official of BRTA', 'বিআরটিএ এর সংশ্লিষ্ট কর্মচারীর স্বাক্ষর ও সিল')}</div>
</div>

${para('৪৭', '', [
    ['e', 'f-ttl', 'Certificate by the Inspector of Motor Vehicles:'],
    ['e', 'f-j f-ind', `It is certified that the particulars pertaining to the owner and the vehicle (Chassis No. ${inline(chassis, '............... .............. ......... ............')} Engine/Motor No. ${inline(engine, '......................................................')}) given in the application match with the ownership documents attached to this application. It is further certified that the vehicle complies with the registration requirements specified in existing Road Transport Act and Rules and/or Regulations made thereunder and the vehicle is not mechanically defective. The necessary documents/papers are available as per list enclosed.`],
    ['b', 'f-ttl f-gap', 'মোটরযান পরিদর্শকের প্রত্যয়ন:'],
    ['b', 'f-j f-ind', `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, আবেদনে উল্লেখিত মোটরযানের মালিক এবং মোটরযান (চেসিস নম্বর ${inline(chassis, '……………………')}, ইঞ্জিন/মোটর নম্বর ${inline(engine, '……………………….')}) এর সহিত সংযুক্ত দলিলাদির মিল রহিয়াছে। আরো প্রত্যয়ন করা যাইতেছে যে, মোটরযানটি রেজিস্ট্রেশনের নিমিত্তে বিদ্যমান সড়ক পরিবহণ আইন এবং বিধি-বিধানের সকল শর্ত পূরণ করিয়াছে এবং মোটরযানটি যান্ত্রিকভাবে ত্রুটিপূর্ণ নয়। তালিকা মোতাবেক সকল দলিলাদি সংযুক্ত রহিয়াছে।`]])}

${signs(['Encl : List of documents', 'সংযুক্তি: দলিলাদি'], ['Signature of Inspector of Motor Vehicles Official and Seal', 'মোটরযান পরিদর্শকের স্বাক্ষর ও সিল'])}

<div class="f-final">
  ${it('৪৮', 'Registration allowed/not allowed', 'রেজিস্ট্রেশন মঞ্জুর/ না- মঞ্জুর')}
  <div class="f-sg-sign">${two('Signature of Registering Authority and Seal', 'রেজিস্ট্রেশন কর্তৃপক্ষের স্বাক্ষর ও সিল')}</div>
</div>
</div>`, 'f-two');

    return page1 + '\n' + page2;
}

export function renderOwnerSheet(x: Form17): string
{
    LANG = language(x);

    // bn may carry extra lines : "a</div><div class="f-e">b</div><div class="f-b">c"
    const line = (no: string, en: string, bn: string, value = '', extra: [string, string][] = []) =>
    {
        const label =
            two(en, bn)
            + extra.map(([e, b]) => two(e, b)).join('');

        return `<tr><td class="o-no">${num(no)}</td><td class="o-k">${label}</td><td class="o-c">:</td><td class="o-v">${value ? esc(value) : ''}</td></tr>`;
    };

    const sign = (no: string) => `<div class="o-sign"><span class="f-n">${num(no)}</span><div class="o-box"></div></div>`;

    const photo =
        LANG === 'ENGLISH' ? '<span>3 copies<br>colour photo</span>'
        : LANG === 'BANGLA' ? '<span class="f-bn">৩ কপি রঙিন<br>ছবি</span>'
        : '<span class="f-bn">৩ কপি রঙিন<br>ছবি/</span><span>3 copies<br>colour photo</span>';

    const title =
        LANG === 'ENGLISH'
            ? `<div class="o-t1">OWNER’S PARTICULARS/SPECIMEN SIGNATURE</div>
    <div class="o-t2">(For Vehicle Registration or Ownership Transfer)</div>`
        : LANG === 'BANGLA'
            ? `<div class="o-t1 f-bn-b o-t1-bn">মালিকের ব্যক্তিগত তথ্যাবলি/ নমুনা স্বাক্ষর</div>
    <div class="f-b">(মোটরযান রেজিস্ট্রেশন বা মালিকানা হস্তান্তরের ক্ষেত্রে)</div>`
            : `<div class="o-t1">OWNER’S PARTICULARS/SPECIMEN SIGNATURE</div>
    <div class="f-b">মালিকের ব্যক্তিগত তথ্যাবলি/ নমুনা স্বাক্ষর</div>
    <div class="o-t2">(For Vehicle Registration or Ownership Transfer)</div>
    <div class="f-b">(মোটরযান রেজিস্ট্রেশন বা মালিকানা হস্তান্তরের ক্ষেত্রে)</div>`;

    const spec =
        LANG === 'ENGLISH' ? 'SPECIMEN SIGNATURE'
        : LANG === 'BANGLA' ? '<span class="f-bn-b">নমুনা স্বাক্ষর</span>'
        : 'SPECIMEN SIGNATURE <span class="f-bn-b">(নমুনা স্বাক্ষর)</span>';

    return page(`
<div class="o-top">
  <div class="o-title">
    ${title}
  </div>
  <div class="o-photo">${photo}</div>
</div>

<table class="o-t">
  ${line('১', 'NAME (CAPITAL&nbsp; LETTER)', 'নাম (স্পষ্ট অক্ষরে)', fill(x, 'OwnerName').toUpperCase())}
  ${line('২', 'FATHER’S NAME', 'পিতার নাম', fill(x, 'FatherName'))}
  ${line('৩', 'MOTHER’S NAME', 'মাতার নাম', fill(x, 'MotherName'))}
  ${line('৪', 'HUSBAND/WIFE NAME', 'স্বামী/স্ত্রীর নাম')}
  ${line('৫', 'PRESENT ADDRESS (WITH SUPPORTING DOCUMENTS)', 'বর্তমান ঠিকানা (প্রমাণকসহ)', fill(x, 'PresentAddress'))}
  ${line('৬', 'PERMANENT ADDRESS', 'স্থায়ী ঠিকানা', fill(x, 'PermanentAddress'))}
  ${line('৭', 'SEX', 'জেন্ডার', fill(x, 'Sex'))}
  ${line('৮', 'CELL PHONE NO', 'মোবাইল নম্বর', fill(x, 'Phone'))}
  ${line('৯', 'NATIONALITY', 'জাতীয়তা', fill(x, 'Nationality'))}
  ${line('১০', 'DATE OF BIRTH', 'জন্ম তারিখ', fill(x, 'DateOfBirth'))}
  ${line('১১', 'NID NO. (WITH COPY)', 'জাতীয় পরিচয় পত্রের নম্বর (ছায়ালিপি সংযুক্ত)', fill(x, 'NidNo'))}
  ${line('১২', 'e-TIN NO (WITH COPY)', 'ই-টিআএন নম্বর (ছায়ালিপি সংযুক্ত করতে হবে)', fill(x, 'TinNo'))}
  ${line('১৩', 'GUARDIAN’S NAME (In case of Minor)', 'অভিভাবকের নাম (যদি থাকে)', fill(x, 'Guardian'))}
  ${line('১৪', 'VEHICLE REGISTRATION NO<br>(In case of ownership transfer)', 'মোটরযানের রেজিঃ নম্বর (মালিকানা হস্তান্তরের ক্ষেত্রে)')}
  ${line('১৫', 'ENGINE NO', 'ইঞ্জিন নম্বর', fill(x, 'EngineNo'))}
  ${line('১৬', 'CHASSIS NO', 'চেসিস নম্বর', fill(x, 'ChassisNo'))}
  ${line('১৭', 'YEAR OF MFG of Vehicle', 'তৈরির সন', fill(x, 'ManufactureYear'))}
  ${line('১৮', 'PREV. REGISTRATION. NO (If any)', 'পূর্বের রেজিস্ট্রেশন নম্বর (যদি থাকে)', '',
        [['(In case of Reconditioned vehicle/Special Registration)', '(রিকন্ডিশন্ড মোটরযান/ বিশেষ রেজিস্ট্রেশনপ্রাপ্ত মোটরযানের ক্ষেত্রে )']])}
  ${line('১৯', 'BANK NAME for Fee/Tax deposit', 'ফি/কর গ্রহণকারী ব্যাংকের নাম:')}
</table>

<div class="o-spec">${spec}</div>
<div class="o-signs">${sign('১')}${sign('২')}${sign('৩')}${sign('৪')}</div>

<div class="o-note"><span>বি: দ্র:</span> সরকারি/আধাসরকারি/স্বায়ত্বশাসিত এইরূপ প্রতিষ্ঠান যাদের NID ও TIN নেই, সে প্রতিষ্ঠানের ক্ষমতাপ্রাপ্ত ব্যক্তির NID এর কপি দাখিল করিতে হইবে এবং তাহাকে সংশ্লিষ্ট আবেদনফর্মে ও উপরের ঘরে স্বাক্ষর করিতে হইবে।</div>`, 'o-page');
}



const BN = `'Nikosh', 'Kalpurush', 'SolaimanLipi', 'Nirmala UI', 'Vrinda', 'Noto Sans Bengali', sans-serif`;

const EN = `'Times New Roman', Times, serif`;

export const FORM17_CSS = `
/* ---- page ---- */
.f17 { position: absolute; inset: 8mm 14mm 6mm 16mm; display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden; font-family: ${EN}; font-size: 9pt; line-height: 1.16; color: #000; --n: 8mm; }
.f17 .f-b, .f17 .f-bn, .f17 .f-bn-b, .f17 .f-sec-bn, .f17 .f-n { font-family: ${BN}; }
.f17 .f-bn-b { font-weight: 700; }
.f17 .f-b, .f17 .f-bn { font-size: 7.6pt; line-height: 1.24; }
.f17 .f-d { font-family: Arial, Helvetica, sans-serif; font-size: 8.3pt; font-weight: 700; letter-spacing: .01em; overflow-wrap: anywhere; }
.f17 .f-j { text-align: justify; }
.f17 .f-ind { text-indent: 8mm; }
.f17 .f-ttl { font-weight: 700; }
.f17 .f-b.f-ttl { font-weight: 600; }
.f17 .f-gap { margin-top: 1.2mm; }

/* ---- header ---- */
.f17 .f-top { text-align: center; line-height: 1.12; padding-bottom: 1.2mm; margin-bottom: .8mm; border-bottom: 1.4px double #000; border-bottom-width: 3px; }
.f17 .f-top-form { font-family: ${BN}; font-size: 11pt; font-weight: 700; letter-spacing: .02em; }
.f17 .f-top-form-en { font-family: ${EN}; }
.f17 .f-top-en { font-size: 10.4pt; font-weight: 700; }
.f17 .f-top-bn { font-family: ${BN}; font-size: 8pt; }
.f17 .f-top-rule { margin-top: .4mm; }

/* ---- section heading : the name between two rules ---- */
.f17 .f-sec { margin: 1.6mm 0 1.2mm; text-align: center; line-height: 1.2; }
.f17 .f-sec-t { display: flex; align-items: center; gap: 3mm; }
.f17 .f-sec-t::before, .f17 .f-sec-t::after { content: ''; flex: 1 1 auto; border-top: .8px solid #000; }
.f17 .f-sec-name { flex: 0 0 auto; padding: .3mm 3.2mm; border: .8px solid #000; border-radius: 1.2mm; font-size: 9.8pt; font-weight: 700; letter-spacing: .03em; }
.f17 .f-sec-bn { font-size: 8.6pt; font-weight: 700; letter-spacing: 0; }
.f17 .f-sec-sub { margin-top: .3mm; font-size: 8.8pt; }

/* ---- items : serial column | label column ---- */
.f17 .f-block { display: flex; flex-direction: column; gap: .45mm; }
.f17 .f-it { display: grid; grid-template-columns: var(--n) minmax(0, 1fr); align-items: start; }
.f17 .f-n { text-align: right; padding-right: 1.5mm; font-size: 8.4pt; font-weight: 700; line-height: 1.38; white-space: nowrap; }
.f17 .f-n.f-mk { font-family: ${EN}; font-size: 9pt; font-weight: 400; line-height: 1.16; }
.f17 .f-l { min-width: 0; }
.f17 .f-row { display: grid; align-items: start; column-gap: 3mm; }
.f17 .f-c2 { grid-template-columns: 1fr 1fr; }
.f17 .f-c3 { grid-template-columns: 1fr 1fr 1fr; }
.f17 .f-sub { display: flex; flex-direction: column; gap: .4mm; padding-left: var(--n); }
.f17 .f-sub .f-it { --n: 7mm; }
.f17 .f-axles { display: flex; flex-wrap: wrap; column-gap: 4mm; padding: .3mm 0 0 var(--n); line-height: 1.2; }
.f17 .f-para { margin-top: .6mm; }
.f17 .f-43 { margin-top: 1mm; }

/* ---- Date | Encl | Signature ---- */
.f17 .f-signs { display: grid; grid-template-columns: 26mm 1fr auto; align-items: end; column-gap: 4mm; margin: 5.4mm 0 1.8mm; padding-left: var(--n); }
.f17 .f-signs-one { grid-template-columns: 1fr auto; margin-top: 4.6mm; }
.f17 .f-signs-one .f-sg-sign { grid-column: 2; }
.f17 .f-sg-sign { min-width: 62mm; padding-top: .8mm; border-top: .8px dotted #000; text-align: center; }
.f17 .f-final { display: grid; grid-template-columns: 1fr auto; align-items: start; column-gap: 6mm; margin-top: 5.4mm; }

/* ---- one language only : larger, more air ---- */
.f17.lang-en { font-size: 10.6pt; line-height: 1.22; }
.f17.lang-en .f-n { font-family: ${EN}; font-size: 10.6pt; line-height: 1.22; }
.f17.lang-en .f-d { font-size: 9.4pt; }
.f17.lang-en .f-top-en, .f17.lang-en .f-top-form { font-size: 11.6pt; }
.f17.lang-en .f-sec-name { font-size: 11pt; }
.f17.lang-en .f-sec-sub { font-size: 10pt; }
.f17.lang-bn { line-height: 1.22; }
.f17.lang-bn .f-b, .f17.lang-bn .f-bn { font-size: 9.8pt; line-height: 1.36; }
.f17.lang-bn .f-n { font-size: 9.8pt; line-height: 1.36; }
.f17.lang-bn .f-d { font-size: 9pt; }
.f17.lang-bn .f-top-form { font-size: 12pt; }
.f17.lang-bn .f-top-bn-main { font-size: 10.6pt; font-weight: 700; }
.f17.lang-bn .f-sec-bn { font-size: 10.4pt; }
.f17.lang-bn .f-sec-sub .f-bn { font-size: 9.6pt; }
.f17.lang-en .f-block, .f17.lang-bn .f-block { gap: 1.8mm; }
.f17.lang-en .f-sub, .f17.lang-bn .f-sub { gap: 1.4mm; }
.f17.lang-en .f-sec, .f17.lang-bn .f-sec { margin: 4mm 0 3mm; }
.f17.lang-en .f-signs, .f17.lang-bn .f-signs { margin: 9mm 0 3.4mm; }

/* ---- Owner's Particulars / Specimen Signature ---- */
.f17.o-page { inset: 13mm 21mm 6mm 24mm; font-size: 12pt; line-height: 1.2; }
.f17 .o-top { display: grid; grid-template-columns: 1fr 28mm; align-items: center; gap: 3mm; margin: 0 0 3mm; padding-bottom: 2mm; border-bottom: 3px double #000; }
.f17 .o-title { text-align: center; padding-left: 14mm; padding-top: .5mm; }
.f17 .o-t1 { font-weight: 700; font-size: 12.8pt; letter-spacing: .02em; }
.f17 .o-t2 { font-size: 12.2pt; }
.f17 .o-title .f-b { font-size: 9.6pt; }
.f17 .o-photo { height: 29mm; border: 1.2px solid #000; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; line-height: 1.35; font-size: 10.6pt; }
.f17 .o-photo .f-bn { font-size: 9.6pt; }
.f17 .o-t { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10.4pt; line-height: 1.12; }
.f17 .o-t td { padding: .3mm 0; vertical-align: top; border-bottom: .5px dotted #9a9a9a; }
.f17 .o-t tr:last-child td { border-bottom: 0; }
.f17 .o-no { width: 11mm; padding-right: 2.4mm !important; text-align: right; font-family: ${BN}; font-size: 9.8pt; font-weight: 700; line-height: 1.32; white-space: nowrap; }
.f17 .o-k { width: 76mm; }
.f17 .o-k .f-b { font-size: 9pt; line-height: 1.22; }
.f17 .o-c { width: 5mm; text-align: center; }
.f17 .o-v { font-family: Arial, Helvetica, sans-serif; font-size: 9.6pt; font-weight: 700; overflow-wrap: anywhere; }
.f17 .o-spec { display: flex; align-items: center; gap: 3mm; font-weight: 700; font-size: 12pt; margin: 2.4mm 0 2mm; }
.f17 .o-spec::after { content: ''; flex: 1 1 auto; border-top: .8px solid #000; }
.f17 .o-spec .f-bn-b { font-family: ${BN}; font-size: 10.4pt; font-weight: 700; }
.f17 .o-signs { display: grid; grid-template-columns: 1fr 1fr; column-gap: 20mm; row-gap: 4mm; padding-right: 4mm; }
.f17 .o-sign { display: grid; grid-template-columns: 11mm 1fr; align-items: center; }
.f17 .o-sign .f-n { padding-right: 2.4mm; font-size: 9.8pt; }
.f17 .o-box { height: 10mm; border: 1px solid #000; border-radius: .8mm; }
.f17 .o-note { margin-top: 4mm; font-family: ${BN}; font-size: 10.4pt; line-height: 1.45; text-align: justify; padding-left: 9mm; text-indent: -9mm; }
.f17.o-page.lang-en .o-no, .f17.o-page.lang-en .o-sign .f-n { font-family: ${EN}; font-size: 10.4pt; line-height: 1.12; }
.f17.o-page.lang-bn .o-k .f-b { font-size: 10.4pt; }
.f17.o-page.lang-bn .o-t1 { font-size: 13pt; }
.f17.o-page.lang-bn .o-t td { padding: 1.2mm 0; }
.f17.o-page.lang-en .o-t td { padding: 1.5mm 0; }
.f17.o-page.lang-en .o-box, .f17.o-page.lang-bn .o-box { height: 14mm; }
.f17.o-page.lang-en .o-signs, .f17.o-page.lang-bn .o-signs { row-gap: 6mm; }
.f17.o-page.lang-en .o-note, .f17.o-page.lang-bn .o-note { margin-top: 6mm; }
.f17.o-page.lang-en .o-top, .f17.o-page.lang-bn .o-top { grid-template-columns: 1fr 31mm; }
.f17.o-page.lang-en .o-photo, .f17.o-page.lang-bn .o-photo { height: 37mm; }
`;
