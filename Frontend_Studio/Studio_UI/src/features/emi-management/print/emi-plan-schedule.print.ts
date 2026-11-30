//===============================================================
// EMI Plan Schedule : print source (Print Engine)
//
// The example of an EMI plan (EMI Plans > Calculation Preview >
// View Schedule) as a paper to show a customer BEFORE the sale :
// the plan's particulars and the instalments month by month.
//
// Nothing is read from the server : the example is not saved. The
// page packs the plan and the example into the print address
// (packEmiPlanSchedule) and load() unpacks it and builds the rows
// with the same rule as the page and the server (emiPlanRows).
//===============================================================

import
{
    Injector
}
from '@angular/core';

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
    EmiPlanRow,
    emiInterestText,
    emiPlanRows,
    emiTaka
}
from '../models/emi-plans.model';

//===============================================================
// What the page sends
//===============================================================

export interface EmiPlanScheduleRequest
{
    Code: string;
    Name: string;

    // From the Sales Invoice (EMI Terms pop-up), when known : else
    // the paper leaves a line to write on
    Customer?: string;
    Phone?: string;
    Model?: string;

    // Flat / Reducing / LumpSum / None
    InterestMethod: string;
    InterestRate: number;

    // Lump sum : Tk LumpInterestAmount a month for each Tk
    // LumpBaseAmount; Proportionate / FullSlab
    LumpBaseAmount: number;
    LumpInterestAmount: number;
    LumpBasis: string;

    Price: number;
    DownPayment: number;

    // 'fixed by the plan' / '20% of the price'
    DownNote: string;

    Months: number;

    // None / Fixed / Percent
    PenaltyType: string;
    // Fixed : for every month late (owner 2026-11-29)
    PenaltyRecurring?: boolean;
    PenaltyValue: number;
    GraceDays: number;

    RebatePercent: number;
}

export interface EmiPlanSchedulePrintData
{
    request: EmiPlanScheduleRequest;
    financed: number;
    rows: EmiPlanRow[];
    principal: number;
    interest: number;
    total: number;
}

// The example as one piece of an address (base64 of its JSON,
// with the address-safe letters)
export function packEmiPlanSchedule(request: EmiPlanScheduleRequest): string
{
    const json =
        JSON.stringify(request);

    const bytes =
        new TextEncoder().encode(json);

    let binary = '';

    bytes.forEach(x => binary += String.fromCharCode(x));

    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unpack(id: number | string): EmiPlanScheduleRequest
{
    const text =
        String(id ?? '').replace(/-/g, '+').replace(/_/g, '/');

    const binary =
        atob(text + '='.repeat((4 - text.length % 4) % 4));

    const bytes =
        Uint8Array.from(binary, x => x.charCodeAt(0));

    const x =
        JSON.parse(new TextDecoder().decode(bytes)) ?? {};

    const num =
        (value: unknown): number => Number.isFinite(Number(value)) ? Number(value) : 0;

    return {
        Code:String(x.Code ?? ''),
        Name:String(x.Name ?? ''),
        Customer:String(x.Customer ?? ''),
        Phone:String(x.Phone ?? ''),
        Model:String(x.Model ?? ''),
        InterestMethod:String(x.InterestMethod ?? 'None'),
        InterestRate:num(x.InterestRate),
        LumpBaseAmount:num(x.LumpBaseAmount),
        LumpInterestAmount:num(x.LumpInterestAmount),
        LumpBasis:String(x.LumpBasis ?? '') === 'FullSlab' ? 'FullSlab' : 'Proportionate',
        Price:num(x.Price),
        DownPayment:num(x.DownPayment),
        DownNote:String(x.DownNote ?? ''),
        Months:Math.round(num(x.Months)),
        PenaltyType:String(x.PenaltyType ?? 'None'),
        PenaltyRecurring:!!x.PenaltyRecurring,
        PenaltyValue:num(x.PenaltyValue),
        GraceDays:Math.round(num(x.GraceDays)),
        RebatePercent:num(x.RebatePercent)
    };
}

//===============================================================
// Words
//===============================================================

function plain(value: number): string
{
    return (Number(value) || 0).toLocaleString('en-US', { maximumFractionDigits:3 });
}

function isLump(r: EmiPlanScheduleRequest): boolean
{
    return r.InterestMethod === 'LumpSum' && r.LumpBaseAmount > 0 && r.LumpInterestAmount > 0;
}

function interestText(r: EmiPlanScheduleRequest): string
{
    return isLump(r) || r.InterestMethod !== 'LumpSum' ? emiInterestText(r) : 'No interest';
}

function penaltyText(r: EmiPlanScheduleRequest, kit: PrintKit): string
{
    const grace =
        r.GraceDays > 0 ? ` after ${r.GraceDays} day${r.GraceDays === 1 ? '' : 's'} of grace` : '';

    return r.PenaltyType === 'Fixed' && r.PenaltyRecurring ? `Tk ${kit.money(emiTaka(r.PenaltyValue))} for every month an installment is late${grace}`
        : r.PenaltyType === 'Fixed' ? `Tk ${kit.money(emiTaka(r.PenaltyValue))} for each late installment${grace}`
        : r.PenaltyType === 'Percent' ? `${plain(r.PenaltyValue)}% of the unpaid installment for every month late${grace}`
        : 'No late penalty';
}

function rebateText(r: EmiPlanScheduleRequest): string
{
    if (!isLump(r) && (!(r.InterestMethod === 'Flat' || r.InterestMethod === 'Reducing') || !(r.InterestRate > 0)))
    {
        return '';
    }

    return r.RebatePercent > 0
        ? `${plain(r.RebatePercent)}% of the interest not yet due is given up when everything is paid early`
        : 'No rebate on early closing';
}

//===============================================================
// The paper
//===============================================================

function scheduleHtml(data: EmiPlanSchedulePrintData, kit: PrintKit): string
{
    const r = data.request;
    const e = kit.escape;
    const money = (value: number): string => kit.money(value);

    const first = data.rows[0]?.Amount ?? 0;
    const last = data.rows[data.rows.length - 1]?.Amount ?? 0;

    const plan =
        [r.Code, r.Name].filter(x => !!x).join(' - ') || 'EMI Plan';

    const rebate =
        rebateText(r);

    const facts:
        [string, string][] =
        [
            ['EMI Plan', plan],
            ['Interest', interestText(r)],
            ['Installments', `${data.rows.length} monthly`],
            ['Late Penalty', penaltyText(r, kit)]
        ];

    if (rebate)
    {
        facts.push(['Early Closing', rebate]);
    }

    const figures:
        [string, string, string][] =
        [
            ['Price', money(r.Price), ''],
            ['Down Payment', money(r.DownPayment), r.DownNote],
            ['Financed Amount', money(data.financed), ''],
            ['Interest', money(data.interest), ''],
            ['Monthly Installment', money(first), last !== first && data.rows.length > 1 ? `last one ${money(last)}` : ''],
            ['Customer Pays in All', money(r.DownPayment + data.total), 'down payment + installments']
        ];

    // two facts a row (the last one alone takes the whole row)
    let factRows = '';

    for (let i = 0; i < facts.length; i += 2)
    {
        const a = facts[i];
        const b = facts[i + 1];

        factRows += b
            ? `<tr><th>${e(a[0])}</th><td>${e(a[1])}</td><th>${e(b[0])}</th><td>${e(b[1])}</td></tr>`
            : `<tr><th>${e(a[0])}</th><td colspan="3">${e(a[1])}</td></tr>`;
    }

    const body =
        data.rows
            .map(row => `<tr>
  <td class="epp-c">${row.No}</td>
  <td class="epp-r">${money(row.Opening)}</td>
  <td class="epp-r">${money(row.Principal)}</td>
  <td class="epp-r">${money(row.Interest)}</td>
  <td class="epp-r epp-b">${money(row.Amount)}</td>
  <td class="epp-r">${money(row.Closing)}</td>
</tr>`)
            .join('');

    return `<section class="pv-flow" data-watermark="">
<div class="pv-run-head">
${kit.header('EMI Schedule', 'Estimate before the sale')}
</div>
<div class="pv-body">
<div class="epp-who">
  <div><span>Customer</span>${r.Customer ? `<b>${e(r.Customer)}</b>` : '<i></i>'}</div>
  <div><span>Phone</span>${r.Phone ? `<b>${e(r.Phone)}</b>` : '<i></i>'}</div>
  <div><span>Model</span>${r.Model ? `<b>${e(r.Model)}</b>` : '<i></i>'}</div>
  <div><span>Date</span><b>${e(kit.now())}</b></div>
</div>
<table class="epp-facts">
  <tbody>${factRows}</tbody>
</table>
<div class="epp-figures">
${figures.map((x, i) => `<div class="epp-figure${i === 4 || i === 5 ? ' epp-strong' : ''}"><span>${e(x[0])}</span><b>${e(x[1])}</b>${x[2] ? `<small>${e(x[2])}</small>` : ''}</div>`).join('')}
</div>
<table class="pv-split epp-lines">
  <colgroup><col style="width:9%"><col><col><col><col><col></colgroup>
  <thead><tr><th class="epp-c">#</th><th class="epp-r">Opening Balance</th><th class="epp-r">Principal</th><th class="epp-r">Interest</th><th class="epp-r">Installment</th><th class="epp-r">Closing Balance</th></tr></thead>
  <tbody>${body}</tbody>
  <tfoot><tr><td></td><td class="epp-r">Total</td><td class="epp-r">${money(data.principal)}</td><td class="epp-r">${money(data.interest)}</td><td class="epp-r">${money(data.total)}</td><td></td></tr></tfoot>
</table>
<div class="epp-fine">This is an estimate to explain the EMI plan. It is not an agreement and not a receipt. The installments and their due dates are fixed on the sales invoice, by the price and the down payment of the day of the sale. Amounts are in Taka.</div>
</div>
<div class="pv-end">
${kit.signatures(['Customer', 'Prepared By', 'Authorised Signature'])}
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}

const CSS = `
.epp-who{display:grid;grid-template-columns:2.2fr 1.2fr 1.6fr 1.3fr;gap:6px 18px;margin:0 0 6px;font-size:11px;color:#334155}
.epp-who>div{display:flex;align-items:flex-end;gap:6px;min-width:0}
.epp-who span{flex:0 0 auto;color:#64748b;font-weight:700;text-transform:uppercase;letter-spacing:.04em;font-size:9.5px}
.epp-who i{flex:1 1 auto;height:14px;border-bottom:1px dotted #94a3b8}
.epp-who b{font-weight:600;color:#0f172a;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}
.epp-facts{width:100%;border-collapse:collapse;margin-bottom:6px;font-size:10.5px;table-layout:fixed}
.epp-facts th{width:13%;padding:3px 7px;border:1px solid #dbe3ee;background:#f4f7fb;color:#475569;text-align:left;font-weight:700;text-transform:uppercase;letter-spacing:.04em;font-size:9.5px}
.epp-facts td{padding:3px 7px;border:1px solid #dbe3ee;color:#0f172a}
.epp-figures{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:8px}
.epp-figure{display:flex;flex-direction:column;gap:0;padding:4px 7px;border:1px solid #dbe3ee;border-radius:5px;min-width:0}
.epp-figure span{color:#64748b;font-weight:700;text-transform:uppercase;letter-spacing:.02em;font-size:8px;white-space:nowrap}
.epp-figure b{color:#0f172a;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.epp-figure small{color:#64748b;font-size:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.epp-strong{border-color:#1e3a8a;background:#f1f5ff}
.epp-strong b{color:#1e3a8a;font-size:12.5px}
.epp-lines{width:100%;border-collapse:collapse;font-size:11px;font-variant-numeric:tabular-nums}
.epp-lines th{padding:5px 8px;border:1px solid #cbd5e1;background:#eef2f8;color:#334155;font-weight:700;text-transform:uppercase;letter-spacing:.03em;font-size:9.5px}
.epp-lines td{padding:4px 8px;border:1px solid #dbe3ee;color:#0f172a}
.epp-lines tfoot td{background:#f1f5ff;border-color:#cbd5e1;color:#1e3a8a;font-weight:800}
.epp-c{text-align:center}
.epp-r{text-align:right}
.epp-b{font-weight:700}
.epp-fine{margin-top:10px;color:#64748b;font-size:9.5px;line-height:1.45}
`;

function scheduleSheet(data: EmiPlanSchedulePrintData, kit: PrintKit): ExcelSheet
{
    const r = data.request;

    const bold = (v: string): ExcelCell => ({ v, s:'bold' });
    const money = (v: number): ExcelCell => ({ v, s:'money' });
    const total = (v: number): ExcelCell => ({ v, s:'boldMoney' });

    const rows:
        ExcelCell[][] =
        [
            [{ v:'EMI Schedule (estimate before the sale)', s:'title' }],
            [bold('EMI Plan'), [r.Code, r.Name].filter(x => !!x).join(' - ')],
            [bold('Interest'), interestText(r)],
            [bold('Late Penalty'), penaltyText(r, kit)],
            [bold('Price'), money(r.Price)],
            [bold('Down Payment'), money(r.DownPayment)],
            [bold('Financed Amount'), money(data.financed)],
            [bold('Customer Pays in All'), money(r.DownPayment + data.total)],
            [],
            [bold('#'), bold('Opening Balance'), bold('Principal'), bold('Interest'), bold('Installment'), bold('Closing Balance')],
            ...data.rows.map(
                (x): ExcelCell[] =>
                    [x.No, money(x.Opening), money(x.Principal), money(x.Interest), money(x.Amount), money(x.Closing)]),
            [null, bold('Total'), total(data.principal), total(data.interest), total(data.total), null]
        ];

    return {
        name:'EMI Schedule',
        rows,
        columns:[22, 20, 16, 16, 16, 20],
        merges:['A1:F1']
    };
}

//===============================================================
// Source
//===============================================================

export const EMI_PLAN_SCHEDULE_PRINT:
    PrintSourceDef<EmiPlanSchedulePrintData> =
{
    key:'emi-plan-schedule',

    title:'EMI Schedule',

    async load
    (
        _injector:
            Injector,
        id:
            number | string
    ):
        Promise<EmiPlanSchedulePrintData>
    {
        let request: EmiPlanScheduleRequest;

        try
        {
            request = unpack(id);
        }
        catch
        {
            throw new Error('The EMI schedule could not be read. Open it again from the EMI plan.');
        }

        const financed =
            Math.max(0, Math.round((request.Price - request.DownPayment) * 100) / 100);

        const rows =
            emiPlanRows(request.InterestMethod, request.InterestRate, financed, request.Months, request);

        const sum =
            (pick: (row: EmiPlanRow) => number): number =>
                Math.round(rows.reduce((value, row) => value + pick(row), 0) * 100) / 100;

        return {
            request,
            financed,
            rows,
            principal:sum(x => x.Principal),
            interest:sum(x => x.Interest),
            total:sum(x => x.Amount)
        };
    },

    denyReason
    (
        data:
            EmiPlanSchedulePrintData
    ):
        string
    {
        return data.rows.length === 0
            ? 'There is nothing to print : the price must be more than the down payment, and the months 1 or more.'
            : '';
    },

    fileName
    (
        data:
            EmiPlanSchedulePrintData
    ):
        string
    {
        return `EMI Schedule ${data.request.Code}`.trim();
    },

    documents:
    [
        {
            key:'schedule',
            title:'EMI Schedule',
            icon:'fas fa-table-list',
            render:
                (data, kit) =>
                    scheduleHtml(data, kit),
            css:
                CSS,
            excel:
                (data, kit) =>
                    scheduleSheet(data, kit)
        }
    ]
};
