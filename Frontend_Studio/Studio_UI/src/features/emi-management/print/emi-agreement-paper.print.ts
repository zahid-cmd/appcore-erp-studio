//===============================================================
// EMI Agreement Paper : print source (Print Engine)
//
//   /print-viewer/emi-agreement-paper/<agreement publicId>?doc=paper
//
// The agreement of an In-House EMI sale, in Bangla or in English
// (EMI Configuration : Agreement Paper : Language), printed on
// STAMP PAPER : Legal size, with a blank band at the top of every
// sheet (the stamp) and one at the bottom. The paper size and the
// two bands come from EMI Setup > EMI Configuration; the clauses
// from Settings > Terms & Conditions (operation EMI Agreement),
// with their { } words filled from the sale.
//
// The text is cut into sheets here : each block is measured and
// the sheets are filled one after another. The letter size goes
// down a little, step by step, until the paper fits on 3 sheets.
//
// A second document, the instalment schedule, is an A4 sheet that
// is attached to the agreement (printed on its own).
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

import
{
    EmiAgreementCheque,
    EmiAgreementPaper
}
from '../models/emi-agreement-papers.model';

import
{
    EmiAgreementPapersService
}
from '../services/emi-agreement-papers.service';

const KEY =
    'emi-agreement-paper';

const TITLE =
    'EMI Agreement Paper';

export const EMI_PAPER_DOC =
    'paper';

export const EMI_PAPER_SCHEDULE_DOC =
    'schedule';

// Opens the Print Engine viewer in a new tab. '' when it opened;
// otherwise what to tell the user.
export function openEmiAgreementPaperPrint(router: Router, publicId: string, doc = EMI_PAPER_DOC): string
{
    const url =
        router.serializeUrl(
            router.createUrlTree(
                ['/print-viewer', KEY, publicId],
                { queryParams:{ doc } }));

    // Not "noopener" : the new tab keeps this session's login
    return window.open(url, '_blank')
        ? ''
        : 'The browser blocked the print tab. Allow pop-ups for this site.';
}

//===============================================================
// The language of the paper being made. Set at the start of each
// document (the documents are made one after another, never at
// the same time); the helpers below read it.
//===============================================================

let EN =
    false;

function useLanguage(p: EmiAgreementPaper): void
{
    EN = p.Language === 'English';
}

//===============================================================
// Number and date helpers (Bangla digits, or plain for English)
//===============================================================

const BN_DIGITS =
    ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

// 123 -> ১২৩
function bn(value: string | number): string
{
    if (EN)
    {
        return String(value);
    }

    return String(value).replace(/\d/g, d => BN_DIGITS[Number(d)]);
}

// 162900 -> ১,৬২,৯০০ (lakh grouping; paisa only when there is any)
function taka(value: number): string
{
    const amount =
        Number(value) || 0;

    const whole =
        Math.abs(amount - Math.round(amount)) < 0.005;

    return bn(
        amount.toLocaleString(
            // (English : 110,000 as on the screens)
            EN ? 'en-US' : 'en-IN',
            {
                minimumFractionDigits:whole ? 0 : 2,
                maximumFractionDigits:whole ? 0 : 2
            }));
}

// yyyy-MM-dd -> ০১/০৬/২০২৬
function day(iso: string): string
{
    const m =
        /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');

    return m ? bn(`${m[3]}/${m[2]}/${m[1]}`) : '';
}

// 10 -> ১০ ; 12.5 -> ১২.৫
function plain(value: number): string
{
    return bn(String(Number((Number(value) || 0).toFixed(3))));
}

const DOTS =
    '....................';

// The buyer's name alone. A customer is saved as "NAME - phone"
// (the phone tells two customers of one name apart) : the phone is
// not part of the name on the paper (owner 2026-11-26), it is
// printed after "mobile:".
function buyerName(p: EmiAgreementPaper): string
{
    const name =
        (p.CustomerName ?? '').trim();

    return name.replace(/\s*[-–]\s*\+?[\d\s-]{6,}$/, '').trim() || name;
}

//===============================================================
// Numbers in words : "134,900/- (Taka One Lac Thirty Four
// Thousand Nine Hundred Only)" and "12 (Twelve)" (owner
// 2026-11-26), in English or in Bangla
//===============================================================

const EN_ONES =
    ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];

const EN_TENS =
    ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

// 1 to 99 in Bangla (every one has its own word)
const BN_WORDS =
    [
        '', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
        'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ',
        'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ',
        'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ',
        'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ',
        'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট',
        'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর',
        'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি',
        'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই', 'নব্বই',
        'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই'
    ];

// A whole number in words (crore / lakh / thousand / hundred)
function inWords(value: number): string
{
    let rest =
        Math.max(0, Math.floor(Number(value) || 0));

    if (rest === 0)
    {
        return EN ? 'Zero' : 'শূন্য';
    }

    const below100 =
        (n: number): string =>
            !EN
                ? BN_WORDS[n]
                : n < 20
                    ? EN_ONES[n]
                    : `${EN_TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + EN_ONES[n % 10] : ''}`;

    const parts: string[] = [];

    const crore =
        Math.floor(rest / 10000000);

    rest %= 10000000;

    if (crore > 0)
    {
        parts.push(`${inWords(crore)} ${EN ? 'Crore' : 'কোটি'}`);
    }

    const steps: [number, string][] =
        [
            [100000, EN ? 'Lac' : 'লক্ষ'],
            [1000, EN ? 'Thousand' : 'হাজার'],
            [100, EN ? 'Hundred' : 'শত']
        ];

    for (const [size, name] of steps)
    {
        const count =
            Math.floor(rest / size);

        rest %= size;

        if (count > 0)
        {
            parts.push(`${below100(count)} ${name}`);
        }
    }

    if (rest > 0)
    {
        parts.push(below100(rest));
    }

    return parts.join(' ');
}

// An amount of the clauses : "134,900/- (Taka One Lac ... Only)".
// The clause itself says "Tk" before it (Bangla : "টাকা" after it).
// With paisa : the figure alone.
function takaWords(value: number): string
{
    const amount =
        Number(value) || 0;

    if (amount <= 0 || Math.abs(amount - Math.round(amount)) >= 0.005)
    {
        return taka(amount);
    }

    return EN
        ? `${taka(amount)}/- (Taka ${inWords(Math.round(amount))} Only)`
        : `${taka(amount)}/- (কথায়: ${inWords(Math.round(amount))})`;
}

// A count of the clauses : "12 (Twelve)"
function countWords(value: number): string
{
    const count =
        Math.max(0, Math.round(Number(value) || 0));

    return `${bn(count)} (${inWords(count)})`;
}

// "10102002 (25/12/2026)" : a check with its date, when it has one
function chequeNoDate(x: EmiAgreementCheque): string
{
    return x.ChequeDate ? `${x.ChequeNo} (${day(x.ChequeDate)})` : x.ChequeNo;
}

//===============================================================
// The { } words of the clauses
//===============================================================

// 110000 -> 110,000 and "service charge" : the English paper
function chequesTextEn(cheques: EmiAgreementCheque[]): string
{
    const parts: string[] = [];

    const byBank =
        (rows: EmiAgreementCheque[]): string =>
        {
            const banks =
                [...new Set(rows.map(x => x.BankName.trim()).filter(x => !!x))];

            return banks
                .map(bank => `${bank}, check no ${rows.filter(x => x.BankName.trim() === bank).map(chequeNoDate).join(', ')}`)
                .join('; ');
        };

    const instalment =
        cheques.filter(x => x.ChequeType === 'Instalment');

    if (instalment.length > 0)
    {
        parts.push(`${instalment.length} installment check${instalment.length === 1 ? '' : 's'} (${byBank(instalment)})`);
    }

    for (const x of cheques.filter(c => c.ChequeType === 'Total'))
    {
        parts.push(`a check for the total amount (${x.BankName}, check no ${chequeNoDate(x)}, Tk ${taka(x.Amount)}/-)`);
    }

    for (const x of cheques.filter(c => c.ChequeType === 'Blank'))
    {
        parts.push(`a signed blank check (${x.BankName}, check no ${x.ChequeNo})`);
    }

    return parts.join(' and ');
}

// The word for interest on the English paper. The switch holds
// one word, usually in Bangla : it is used as it is only when it
// is typed in English.
function chargeWordEn(p: EmiAgreementPaper): string
{
    const word =
        (p.ChargeWord ?? '').trim();

    if (word && /^[\x20-\x7E]+$/.test(word))
    {
        return word;
    }

    // (the plain Bangla word for interest, or nothing : "interest")
    return !word || word === '\u09b8\u09c1\u09a6' ? 'interest' : 'service charge';
}

// American spelling on the English paper (owner 2026-11-26), also
// for clauses typed with the other spelling
function spellEn(text: string): string
{
    return text
        .replace(/instalment/g, 'installment')
        .replace(/Instalment/g, 'Installment')
        .replace(/cheque/g, 'check')
        .replace(/Cheque/g, 'Check')
        // ("a late fee of Tk equal to 2% ..." reads wrong)
        .replace(/Tk equal to/g, 'equal to');
}

function chequesText(cheques: EmiAgreementCheque[]): string
{
    if (EN)
    {
        return chequesTextEn(cheques);
    }

    const parts: string[] = [];

    const byBank =
        (rows: EmiAgreementCheque[]): string =>
        {
            const banks =
                [...new Set(rows.map(x => x.BankName.trim()).filter(x => !!x))];

            return banks
                .map(bank => `${bank}, চেক নং ${rows.filter(x => x.BankName.trim() === bank).map(chequeNoDate).join(', ')}`)
                .join('; ');
        };

    const instalment =
        cheques.filter(x => x.ChequeType === 'Instalment');

    if (instalment.length > 0)
    {
        parts.push(`কিস্তির ${bn(instalment.length)} টি চেক (${byBank(instalment)})`);
    }

    for (const x of cheques.filter(c => c.ChequeType === 'Total'))
    {
        parts.push(`মোট টাকার চেক (${x.BankName}, চেক নং ${chequeNoDate(x)}, ${taka(x.Amount)}/- টাকা)`);
    }

    for (const x of cheques.filter(c => c.ChequeType === 'Blank'))
    {
        parts.push(`স্বাক্ষরিত ফাঁকা চেক (${x.BankName}, চেক নং ${x.ChequeNo})`);
    }

    return parts.join(' এবং ');
}

function rateText(p: EmiAgreementPaper): string
{
    if (EN)
    {
        return p.InterestMethod === 'Flat'
            ? `${plain(p.InterestRate)}% per year (flat)`
            : p.InterestMethod === 'Reducing'
                ? `${plain(p.InterestRate)}% per year (on the reducing balance)`
                : 'the agreed amount';
    }

    if (p.InterestMethod === 'Flat')
    {
        return `বার্ষিক ${plain(p.InterestRate)}% (ফ্ল্যাট)`;
    }

    if (p.InterestMethod === 'Reducing')
    {
        return `বার্ষিক ${plain(p.InterestRate)}% (ক্রমহ্রাসমান স্থিতির উপর)`;
    }

    return 'নির্ধারিত';
}

function penaltyText(p: EmiAgreementPaper): string
{
    if (EN)
    {
        return p.PenaltyType === 'Percent'
            ? `equal to ${plain(p.PenaltyValue)}% of the unpaid installment (per 30 days)`
            : p.PenaltyRecurring ? `${takaWords(p.PenaltyValue)} (for every month of delay)`
            : takaWords(p.PenaltyValue);
    }

    return p.PenaltyType === 'Percent'
        ? `অনাদায়ী কিস্তির ${plain(p.PenaltyValue)}% (প্রতি ৩০ দিনে) সমপরিমাণ`
        : p.PenaltyRecurring ? `${takaWords(p.PenaltyValue)} (বিলম্বের প্রতি মাসের জন্য)`
        : takaWords(p.PenaltyValue);
}

// The clauses that apply to this sale, with their words filled
function clauses(p: EmiAgreementPaper): string[]
{
    const join =
        (pickValue: (b: EmiAgreementPaper['Bikes'][number]) => string): string =>
            p.Bikes.map(pickValue).map(x => x.trim()).filter(x => !!x).join(', ') || DOTS;

    const words: Record<string, string> =
    {
        Model:join(b => b.Model),
        Colour:join(b => b.Colour),
        ChassisNo:join(b => b.ChassisNo),
        EngineNo:join(b => b.EngineNo),
        InvoiceNo:p.InvoiceNo,
        InvoiceTotal:takaWords(p.InvoiceTotal),
        DownPayment:takaWords(p.DownPayment),
        FinancedAmount:takaWords(p.FinancedAmount),
        Rate:rateText(p),
        ChargeWord:EN ? chargeWordEn(p) : p.ChargeWord,
        ChargeAmount:takaWords(p.InterestTotal),
        // (an older draft of the clauses)
        ServiceCharge:takaWords(p.InterestTotal),
        TotalPayable:takaWords(p.TotalPayable),
        Months:countWords(p.Months),
        Instalment:takaWords(p.InstalmentAmount),
        FirstDueDate:day(p.FirstDueDate),
        LastDueDate:day(p.LastDueDate),
        GraceDays:countWords(p.GraceDays),
        LatePenalty:penaltyText(p),
        Cheques:chequesText(p.Cheques),
        MissedInstalments:countWords(p.MissedInstalments),
        RebatePercent:plain(p.RebatePercent)
    };

    const has =
        (clause: string, word: string): boolean => clause.includes(`{${word}}`);

    const noGuarantor =
        p.GuarantorName.trim().length === 0;

    return p.Clauses
        // a clause about something this sale does not have is left out
        .filter(c => !(noGuarantor && (/guarantor/i.test(c) || c.includes('জামিনদার'))))
        .filter(c => !(has(c, 'Cheques') && p.Cheques.length === 0))
        .filter(c => !(has(c, 'MissedInstalments') && p.MissedInstalments <= 0))
        .filter(c => !((has(c, 'ChargeAmount') || has(c, 'ServiceCharge') || has(c, 'RebatePercent')) && p.InterestTotal <= 0))
        .filter(c => !(has(c, 'LatePenalty') && (p.PenaltyType === 'None' || p.PenaltyValue <= 0)))
        .map(c => c.replace(/\{([A-Za-z]+)\}/g, (whole, word: string) => words[word] ?? whole))
        .map(c => EN ? spellEn(c) : c);
}

//===============================================================
// The paper : blocks, measured and cut into sheets
//===============================================================

const FONT =
    `'Nirmala UI', 'SolaimanLipi', 'Kalpurush', 'Noto Sans Bengali', 'Vrinda', sans-serif`;

const LINE =
    1.62;

// Letter sizes tried, largest first (pt)
const SIZES =
    [12, 11.5, 11, 10.5, 10, 9.5, 9];

const SHEETS =
    3;

interface PaperSize
{
    width: number;
    height: number;
    top: number;
    bottom: number;
    left: number;
    right: number;
}

function paperSize(p: EmiAgreementPaper): PaperSize
{
    const legal =
        p.PaperSize !== 'A4';

    return {
        width:legal ? 215.9 : 210,
        height:legal ? 355.6 : 297,
        // (a little room is always kept at the edges)
        top:Math.max(12, p.TopBlankMm),
        bottom:Math.max(12, p.BottomBlankMm),
        left:24,
        right:16
    };
}

// The English paper : the same blocks as the Bangla one below
function blocksEn(p: EmiAgreementPaper, kit: PrintKit): string[]
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const or =
        (value: string): string => (value ?? '').trim() || DOTS;

    const block =
        (inner: string, gap = 0.55, extra = ''): string =>
            `<div style="padding-bottom:${gap}em;${extra}">${inner}</div>`;

    const para =
        (inner: string): string =>
            block(inner, 0.55, 'text-align:justify;');

    const company =
        kit.company?.CompanyName ?? '';

    const firstParty =
        [
            company,
            p.BranchName && p.BranchName !== company ? p.BranchName : '',
            p.BranchAddress ? `address: ${p.BranchAddress}` : ''
        ]
        .filter(x => !!x)
        .join(', ');

    const signatory =
        p.SignatoryName.trim()
            ? `; represented by ${p.SignatoryName.trim()}${p.SignatoryTitle.trim() ? `, ${p.SignatoryTitle.trim()}` : ''}`
            : '';

    const out: string[] = [];

    out.push(
        block(
            `<div style="text-align:center;font-size:1.3em;font-weight:700;letter-spacing:.03em;">MOTORCYCLE INSTALLMENT SALE AGREEMENT</div>`
            + `<div style="text-align:center;font-size:.9em;">Agreement No ${e(p.AgreementNo)}</div>`,
            0.8));

    out.push(para(`This agreement is made on ${day(p.AgreementDate)} between the following parties.`));

    out.push(para(`<b>${e(firstParty || DOTS)}</b>${e(signatory)}<div style="text-align:right;">${DOTS} <b>First Party (Seller)</b>.</div>`));

    // (mother's name and NID : only when they are entered)
    const person =
        (father: string, mother: string, nid: string, address: string, phone: string): string =>
            `father: ${e(or(father))}, `
            + (mother.trim() ? `mother: ${e(mother.trim())}, ` : '')
            + (nid.trim() ? `National ID No ${e(nid.trim())}, ` : '')
            + `address: ${e(or(address))}, mobile: ${e(or(phone))}`;

    out.push(
        para(
            `<b>${e(buyerName(p))}</b>, ${person(p.CustomerFatherName, p.CustomerMotherName, p.CustomerNidNo, p.CustomerAddress, p.CustomerPhone)} `
            + `<div style="text-align:right;">${DOTS} <b>Second Party (Buyer)</b>.</div>`));

    const guarantor =
        p.GuarantorName.trim().length > 0;

    if (guarantor)
    {
        out.push(
            para(
                `<b>${e(p.GuarantorName)}</b>, ${person(p.GuarantorFatherName, p.GuarantorMotherName, p.GuarantorNidNo, p.GuarantorAddress, p.GuarantorPhone)}`
                + `${p.GuarantorRelation.trim() ? `, relation with the Second Party: ${e(p.GuarantorRelation)}` : ''}<div style="text-align:right;">${DOTS} <b>Third Party (Guarantor)</b>.</div>`));
    }

    out.push(para(`All the parties agree to the following terms and sign this agreement:`));

    clauses(p).forEach(
        (clause, index) =>
            out.push(
                block(
                    `<div style="display:flex;gap:.5em;"><span style="flex:0 0 2em;font-weight:700;">${index + 1}.</span>`
                    + `<span style="flex:1 1 auto;text-align:justify;">${e(clause)}</span></div>`,
                    0.45)));

    out.push(
        para(
            `In witness whereof we, of our own free will, in sound mind and without persuasion by anyone, having understood the contents of this agreement, sign our names in the presence of the witnesses.`));

    // The signatures (kept together)
    const sign =
        (label: string, name: string): string =>
            `<div style="flex:1 1 0;min-width:0;text-align:center;">`
            + `<div style="border-top:1px solid #111827;padding-top:.2em;font-weight:700;">${label}</div>`
            + `<div style="font-size:.9em;">${e(name)}</div></div>`;

    out.push(
        block(
            `<div style="display:flex;gap:1.4em;padding-top:3.6em;">`
            + sign('Signature of the First Party', p.SignatoryName)
            + sign('Signature of the Second Party', buyerName(p))
            + (guarantor ? sign('Signature of the Guarantor', p.GuarantorName) : '')
            + `</div>`,
            0.9));

    // The witnesses (kept together)
    const witness =
        (no: number, name: string, address: string, phone: string): string =>
            `<div style="display:flex;gap:.5em;padding-top:1.1em;">`
            + `<span style="flex:0 0 2em;">${no}.</span>`
            + `<span style="flex:1 1 auto;">${e(or(name))}${address.trim() ? `, ${e(address)}` : ''}${phone.trim() ? `, mobile: ${e(phone)}` : ''}</span>`
            + `<span style="flex:0 0 32%;border-bottom:1px dotted #111827;"></span></div>`;

    out.push(
        block(
            `<div style="font-weight:700;">Names, addresses and signatures of the witnesses:</div>`
            + witness(1, p.Witness1Name, p.Witness1Address, p.Witness1Phone)
            + witness(2, p.Witness2Name, p.Witness2Address, p.Witness2Phone)
            + witness(3, p.Witness3Name, p.Witness3Address, p.Witness3Phone),
            0));

    return out;
}

function blocks(p: EmiAgreementPaper, kit: PrintKit): string[]
{
    if (EN)
    {
        return blocksEn(p, kit);
    }

    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const or =
        (value: string): string => (value ?? '').trim() || DOTS;

    const block =
        (inner: string, gap = 0.55, extra = ''): string =>
            `<div style="padding-bottom:${gap}em;${extra}">${inner}</div>`;

    const para =
        (inner: string): string =>
            block(inner, 0.55, 'text-align:justify;');

    const company =
        kit.company?.CompanyName ?? '';

    const firstParty =
        [
            company,
            p.BranchName && p.BranchName !== company ? p.BranchName : '',
            p.BranchAddress ? `ঠিকানা: ${p.BranchAddress}` : ''
        ]
        .filter(x => !!x)
        .join(', ');

    const signatory =
        p.SignatoryName.trim()
            ? `; পক্ষে ${p.SignatoryName.trim()}${p.SignatoryTitle.trim() ? `, ${p.SignatoryTitle.trim()}` : ''}`
            : '';

    const out: string[] = [];

    out.push(
        block(
            `<div style="text-align:center;font-size:1.35em;font-weight:700;letter-spacing:.02em;">মোটরসাইকেল কিস্তিতে বিক্রয়ের চুক্তিপত্র</div>`
            + `<div style="text-align:center;font-size:.9em;">চুক্তি নং ${e(p.AgreementNo)}</div>`,
            0.8));

    out.push(para(`অদ্য ${day(p.AgreementDate)} ইং তারিখে নিম্নলিখিত পক্ষগণের মধ্যে এই চুক্তিপত্র সম্পাদিত হল।`));

    out.push(para(`<b>${e(firstParty || DOTS)}</b>${e(signatory)}<div style="text-align:right;">${DOTS} <b>প্রথম পক্ষ (বিক্রেতা)</b>।</div>`));

    // (mother's name and NID : only when they are entered)
    const person =
        (father: string, mother: string, nid: string, address: string, phone: string): string =>
            `পিতা: ${e(or(father))}, `
            + (mother.trim() ? `মাতা: ${e(mother.trim())}, ` : '')
            + (nid.trim() ? `জাতীয় পরিচয়পত্র নং ${e(nid.trim())}, ` : '')
            + `ঠিকানা: ${e(or(address))}, মোবাইল: ${e(or(phone))}`;

    out.push(
        para(
            `<b>${e(buyerName(p))}</b>, ${person(p.CustomerFatherName, p.CustomerMotherName, p.CustomerNidNo, p.CustomerAddress, p.CustomerPhone)} `
            + `<div style="text-align:right;">${DOTS} <b>দ্বিতীয় পক্ষ (ক্রেতা)</b>।</div>`));

    const guarantor =
        p.GuarantorName.trim().length > 0;

    if (guarantor)
    {
        out.push(
            para(
                `<b>${e(p.GuarantorName)}</b>, ${person(p.GuarantorFatherName, p.GuarantorMotherName, p.GuarantorNidNo, p.GuarantorAddress, p.GuarantorPhone)}`
                + `${p.GuarantorRelation.trim() ? `, দ্বিতীয় পক্ষের সাথে সম্পর্ক: ${e(p.GuarantorRelation)}` : ''}<div style="text-align:right;">${DOTS} <b>তৃতীয় পক্ষ (জামিনদার)</b>।</div>`));
    }

    out.push(para(`সকল পক্ষ নিম্নলিখিত শর্তাবলীতে সম্মত হয়ে অত্র চুক্তিপত্রে স্বাক্ষর করলেন:`));

    clauses(p).forEach(
        (clause, index) =>
            out.push(
                block(
                    `<div style="display:flex;gap:.5em;"><span style="flex:0 0 2em;font-weight:700;">${bn(index + 1)}।</span>`
                    + `<span style="flex:1 1 auto;text-align:justify;">${e(clause)}</span></div>`,
                    0.45)));

    out.push(
        para(
            `এতদ্বার্থে স্বেচ্ছায়, সুস্থ মস্তিষ্কে, অন্যের বিনা প্ররোচনায় অত্র চুক্তিপত্রের মর্ম অবগত হয়ে উপস্থিত সাক্ষীগণের সম্মুখে নিজ নিজ নাম স্বাক্ষর করলাম।`));

    // The signatures (kept together)
    const sign =
        (label: string, name: string): string =>
            `<div style="flex:1 1 0;min-width:0;text-align:center;">`
            + `<div style="border-top:1px solid #111827;padding-top:.2em;font-weight:700;">${label}</div>`
            + `<div style="font-size:.9em;">${e(name)}</div></div>`;

    out.push(
        block(
            `<div style="display:flex;gap:1.4em;padding-top:3.6em;">`
            + sign('প্রথম পক্ষের স্বাক্ষর', p.SignatoryName)
            + sign('দ্বিতীয় পক্ষের স্বাক্ষর', buyerName(p))
            + (guarantor ? sign('জামিনদারের স্বাক্ষর', p.GuarantorName) : '')
            + `</div>`,
            0.9));

    // The witnesses (kept together)
    const witness =
        (no: number, name: string, address: string, phone: string): string =>
            `<div style="display:flex;gap:.5em;padding-top:1.1em;">`
            + `<span style="flex:0 0 2em;">${bn(no)}।</span>`
            + `<span style="flex:1 1 auto;">${e(or(name))}${address.trim() ? `, ${e(address)}` : ''}${phone.trim() ? `, মোবাইল: ${e(phone)}` : ''}</span>`
            + `<span style="flex:0 0 32%;border-bottom:1px dotted #111827;"></span></div>`;

    out.push(
        block(
            `<div style="font-weight:700;">সাক্ষীগণের নাম, ঠিকানা ও স্বাক্ষর:</div>`
            + witness(1, p.Witness1Name, p.Witness1Address, p.Witness1Phone)
            + witness(2, p.Witness2Name, p.Witness2Address, p.Witness2Phone)
            + witness(3, p.Witness3Name, p.Witness3Address, p.Witness3Phone),
            0));

    return out;
}

// The parties sign every sheet : a strip just above the text, a
// place for each party, written upright along its line (owner
// 2026-11-26). Not on the last sheet : the signatures are there.
const SIGN_STRIP_MM = 30;

function signStrip(p: EmiAgreementPaper): string
{
    const names =
        EN
            ? ['First Party', 'Second Party', 'Third Party']
            : ['প্রথম পক্ষ', 'দ্বিতীয় পক্ষ', 'তৃতীয় পক্ষ'];

    const parties =
        (p.GuarantorName ?? '').trim() ? names : names.slice(0, 2);

    const slot =
        (name: string) =>
            `<div style="display:flex;align-items:stretch;height:${SIGN_STRIP_MM - 5}mm;">`
            // (read with the head turned left : the place to sign, its
            // line under it, the party's name under the line)
            + `<div style="width:16mm;"></div>`
            + `<div style="border-left:1px dotted #111827;margin:0 1.5mm;"></div>`
            + `<div style="writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-size:.72em;line-height:1.2;white-space:nowrap;">${name}</div>`
            + `</div>`;

    return `<div style="height:${SIGN_STRIP_MM}mm;box-sizing:border-box;display:flex;justify-content:flex-end;align-items:flex-end;gap:1mm;padding-bottom:1.5mm;margin-right:-10mm;">`
        + parties.map(slot).join('')
        + `</div>`;
}

// Cuts the blocks into sheets at one letter size. Without a page
// to measure on (never in the viewer) : everything on one sheet.
function cut(list: string[], size: PaperSize, fontPt: number): string[][]
{
    if (typeof document === 'undefined' || !document.body)
    {
        return [list];
    }

    const host =
        document.createElement('div');

    host.style.cssText =
        `position:absolute;left:-99999px;top:0;visibility:hidden;box-sizing:border-box;`
        + `width:${size.width - size.left - size.right}mm;`
        + `font-family:${FONT};font-size:${fontPt}pt;line-height:${LINE};`;

    const probe =
        document.createElement('div');

    probe.style.cssText =
        'height:100mm;width:1mm;';

    host.innerHTML =
        list.join('');

    host.appendChild(probe);
    document.body.appendChild(host);

    const perMm =
        (probe.getBoundingClientRect().height || 378) / 100;

    const room =
        (size.height - size.top - size.bottom - SIGN_STRIP_MM) * perMm;

    const heights =
        Array.from(host.children)
            .slice(0, list.length)
            .map(x => x.getBoundingClientRect().height);

    document.body.removeChild(host);

    const sheets: string[][] = [[]];

    let used =
        0;

    list.forEach(
        (html, index) =>
        {
            const height =
                heights[index] ?? 0;

            if (used > 0 && used + height > room)
            {
                sheets.push([]);
                used = 0;
            }

            sheets[sheets.length - 1].push(html);
            used += height;
        });

    return sheets;
}

function paperHtml(p: EmiAgreementPaper, kit: PrintKit): string
{
    useLanguage(p);

    const size =
        paperSize(p);

    const list =
        blocks(p, kit);

    let fontPt =
        SIZES[SIZES.length - 1];

    let sheets: string[][] = [];

    for (const candidate of SIZES)
    {
        sheets = cut(list, size, candidate);
        fontPt = candidate;

        if (sheets.length <= SHEETS)
        {
            break;
        }
    }

    const total =
        sheets.length;

    return sheets
        .map(
            (sheet, index) =>
                `<section class="pv-page eapp-page" data-paper-w="${size.width}" data-paper-h="${size.height}">`
                + `<div class="eapp-sheet" style="padding:${size.top}mm ${size.right}mm ${size.bottom}mm ${size.left}mm;font-family:${FONT};font-size:${fontPt}pt;line-height:${LINE};">`
                + (index < total - 1 ? signStrip(p) : `<div style="height:${SIGN_STRIP_MM}mm;"></div>`)
                + sheet.join('')
                + `</div>`
                // (a cancelled agreement : marked on every sheet, as a
                // cancelled voucher is - owner 2026-11-27)
                + (p.AgreementStatus === 'Cancelled' ? `<div class="pv-watermark">CANCELLED</div>` : '')
                + `<div class="eapp-no" style="bottom:${Math.max(4, size.bottom - 7)}mm;right:${size.right}mm;font-family:${FONT};">${EN ? 'Page' : 'পাতা'} ${bn(index + 1)} / ${bn(total)}</div>`
                + `</section>`)
        .join('');
}

const PAPER_CSS = `
.eapp-page { color: #111827; }
.eapp-sheet { position: absolute; inset: 0; box-sizing: border-box; overflow: hidden; }
.eapp-sheet b { font-weight: 700; }
.eapp-no { position: absolute; font-size: 8pt; color: #374151; }
`;

//===============================================================
// The instalment schedule (A4, attached to the agreement)
//===============================================================

const SCHEDULE_CSS = `
.eaps { font-family: ${FONT}; color: #111827; }
.eaps-title { text-align: center; font-size: 14pt; font-weight: 700; }
.eaps-sub { text-align: center; font-size: 9.5pt; margin-bottom: 4mm; }
.eaps-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1mm 8mm; margin-bottom: 4mm; font-size: 10pt; }
.eaps-table { width: 100%; border-collapse: collapse; font-size: 10pt; }
.eaps-table th, .eaps-table td { border: 1px solid #9ca3af; padding: 1.4mm 2.4mm; }
.eaps-table th { background: #f3f4f6; font-weight: 700; text-align: center; }
.eaps-table td { text-align: center; }
.eaps-table td.eaps-num { text-align: right; }
.eaps-table tr { break-inside: avoid; }
.eaps-table tfoot td { font-weight: 700; background: #f9fafb; }
.eaps-sign { display: flex; gap: 12mm; margin-top: 18mm; font-size: 10pt; }
.eaps-sign > div { flex: 1 1 0; border-top: 1px solid #111827; padding-top: 1mm; text-align: center; }
`;

function scheduleHtmlEn(p: EmiAgreementPaper, kit: PrintKit): string
{
    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const bikes =
        p.Bikes.map(b => [b.Model, b.ChassisNo ? `chassis no ${b.ChassisNo}` : ''].filter(x => !!x).join(', ')).join('; ');

    const total =
        p.Instalments.reduce((sum, x) => sum + x.Amount, 0);

    const rows =
        p.Instalments
            .map(x => `<tr><td>${x.InstalmentNo}</td><td>${day(x.DueDate)}</td><td class="eaps-num">${taka(x.Amount)}</td><td></td></tr>`)
            .join('');

    return `<section class="pv-flow" data-watermark="${p.AgreementStatus === 'Cancelled' ? 'CANCELLED' : ''}">
<div class="pv-body eaps">
<div class="eaps-title">INSTALLMENT SCHEDULE</div>
<div class="eaps-sub">Attached to agreement no ${e(p.AgreementNo)}, dated ${day(p.AgreementDate)}</div>
<div class="eaps-facts">
<div><b>Buyer:</b> ${e(buyerName(p))}</div>
<div><b>Mobile:</b> ${e(p.CustomerPhone)}</div>
<div><b>Motorcycle:</b> ${e(bikes || DOTS)}</div>
<div><b>Invoice No:</b> ${e(p.InvoiceNo)}</div>
<div><b>Payable by installments:</b> Tk ${taka(p.TotalPayable)}</div>
<div><b>Number of installments:</b> ${p.Instalments.length}</div>
</div>
<table class="pv-split eaps-table">
<thead>
<tr><th style="width:24mm;">Installment No</th><th>Date of Payment</th><th>Amount (Tk)</th><th style="width:42%;">Remarks</th></tr>
</thead>
<tbody>
${rows}
</tbody>
<tfoot>
<tr><td colspan="2">Total</td><td class="eaps-num">${taka(total)}</td><td></td></tr>
</tfoot>
</table>
</div>
<div class="pv-end eaps">
<div class="eaps-sign"><div>Signature of the First Party</div><div>Signature of the Second Party</div></div>
</div>
</section>`;
}

function scheduleHtml(p: EmiAgreementPaper, kit: PrintKit): string
{
    useLanguage(p);

    if (EN)
    {
        return scheduleHtmlEn(p, kit);
    }

    const e =
        (value: string | number | null | undefined): string => kit.escape(value);

    const bikes =
        p.Bikes.map(b => [b.Model, b.ChassisNo ? `চেসিস নং ${b.ChassisNo}` : ''].filter(x => !!x).join(', ')).join('; ');

    const total =
        p.Instalments.reduce((sum, x) => sum + x.Amount, 0);

    const rows =
        p.Instalments
            .map(x => `<tr><td>${bn(x.InstalmentNo)}</td><td>${day(x.DueDate)}</td><td class="eaps-num">${taka(x.Amount)}</td><td></td></tr>`)
            .join('');

    return `<section class="pv-flow" data-watermark="${p.AgreementStatus === 'Cancelled' ? 'CANCELLED' : ''}">
<div class="pv-body eaps">
<div class="eaps-title">কিস্তির তফসিল</div>
<div class="eaps-sub">চুক্তি নং ${e(p.AgreementNo)}, তারিখ ${day(p.AgreementDate)} এর সংযুক্তি</div>
<div class="eaps-facts">
<div><b>ক্রেতা:</b> ${e(buyerName(p))}</div>
<div><b>মোবাইল:</b> ${e(p.CustomerPhone)}</div>
<div><b>মোটরসাইকেল:</b> ${e(bikes || DOTS)}</div>
<div><b>ইনভয়েস নং:</b> ${e(p.InvoiceNo)}</div>
<div><b>কিস্তিতে পরিশোধযোগ্য:</b> ${taka(p.TotalPayable)} টাকা</div>
<div><b>কিস্তির সংখ্যা:</b> ${bn(p.Instalments.length)} টি</div>
</div>
<table class="pv-split eaps-table">
<thead>
<tr><th style="width:18mm;">কিস্তি নং</th><th>পরিশোধের তারিখ</th><th>টাকা</th><th style="width:42%;">মন্তব্য</th></tr>
</thead>
<tbody>
${rows}
</tbody>
<tfoot>
<tr><td colspan="2">মোট</td><td class="eaps-num">${taka(total)}</td><td></td></tr>
</tfoot>
</table>
</div>
<div class="pv-end eaps">
<div class="eaps-sign"><div>প্রথম পক্ষের স্বাক্ষর</div><div>দ্বিতীয় পক্ষের স্বাক্ষর</div></div>
</div>
</section>`;
}

//===============================================================
// The source
//===============================================================

export const EMI_AGREEMENT_PAPER_PRINT: PrintSourceDef<EmiAgreementPaper | null> =
{
    key:KEY,
    title:TITLE,

    async load(injector: Injector, id: number | string): Promise<EmiAgreementPaper | null>
    {
        try
        {
            return await firstValueFrom(injector.get(EmiAgreementPapersService).get(String(id)));
        }
        catch
        {
            return null;
        }
    },

    denyReason(data: EmiAgreementPaper | null): string
    {
        if (!data)
        {
            return 'The agreement paper could not be loaded.';
        }

        if (!data.IsPrepared)
        {
            return 'Save the agreement paper first (EMI Agreements > Agreement), then print it.';
        }

        if (data.Clauses.length === 0)
        {
            return 'The agreement has no clauses : add a set for "EMI Agreement" on Settings > General Settings > Terms & Conditions.';
        }

        return '';
    },

    fileName(data: EmiAgreementPaper | null): string
    {
        return `${TITLE} ${data?.AgreementNo ?? ''}`.trim();
    },

    documents:
    [
        {
            key:EMI_PAPER_DOC,
            title:'Agreement (stamp paper)',
            icon:'fa-solid fa-file-signature',
            // (its own paper : the stamp papers)
            separate:true,
            render:
                (data: EmiAgreementPaper | null, kit: PrintKit) =>
                    data ? paperHtml(data, kit) : '',
            css:PAPER_CSS
        },
        {
            key:EMI_PAPER_SCHEDULE_DOC,
            title:'Installment Schedule (A4)',
            icon:'fa-solid fa-table-list',
            separate:true,
            render:
                (data: EmiAgreementPaper | null, kit: PrintKit) =>
                    data ? scheduleHtml(data, kit) : '',
            css:SCHEDULE_CSS
        }
    ]
};
