//===============================================================
// Product Pricing - Motor Bikes : print source (Print Engine) —
// one price card as the page shows it (owner 2026-11-29).
//
//   /print-viewer/product-pricing-motor-bikes/<publicId>
//
// One row per model, the colours with their own price under it :
// SL · Model / Colour · DP · MRP · VAT Inside · VAT Payable ·
// VAT Adjust. · Net Sale · Commission · Comm % · Gross Margin ·
// GM % · Net Margin · NM %; landscape adds the Last Cost. The
// figures follow the page : Gross Margin = Commission + VAT
// Adjust.; Net Margin = Gross Margin - VAT Payable.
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
    PriceCard,
    PriceCardCost,
    PriceCardDefaults,
    PriceCardLine,
    priceCardVatRate,
    roundMoney
}
from '../models/product-pricing-motor-bikes.model';

import
{
    ProductPricingMotorBikesService
}
from '../services/product-pricing-motor-bikes.service';

import
{
    PRODUCT_PRICING_PRINT_CSS,
    pricingHead
}
from './product-pricing.print';


export const PRODUCT_PRICING_MB_PRINT_KEY =
    'product-pricing-motor-bikes';


// One printed row with its figures
interface CardRow
{
    sl:string;
    name:string;
    sub:string;
    colour:boolean;
    lastPaid:number | null;
    dp:number;
    mrp:number;
    vatInside:number;
    vatPayable:number;
    vatAdjust:number | null;
    netSale:number;
    commission:number;
    commissionPercent:number;
    grossProfit:number;
    grossProfitPercent:number;
    netMargin:number;
    netMarginPercent:number;
}

export interface ProductPricingMbPrintData
{
    doc:PriceCard;
    salesVat:number;
    purchaseVat:number;
    rows:CardRow[];
}


const CARD_CSS = `
.vd-lines.pc-card th { padding-left: 1mm; padding-right: 1mm; font-size: 5.8pt; }
.vd-lines.pc-card td { padding-left: 1mm; padding-right: 1mm; font-size: 7.2pt; vertical-align: middle; }
.pc-colour td { background: #fafbfe; font-size: 6.8pt !important; }
.pc-colour .rp-main { padding-left: 3mm; font-weight: 500; }
.pc-colour .rp-sub { padding-left: 3mm; }
.pc-gp { font-weight: 800; color: #047857; }
.pc-neg { color: #b42318 !important; }
.pc-rule { margin-top: 2.5mm; font-size: 7pt; color: #475569; }
.pc-rule b { color: #0f172a; }
`;


//===============================================================
// Source (the id is the card)
//===============================================================

export const PRODUCT_PRICING_MB_PRINT:
    PrintSourceDef<ProductPricingMbPrintData> =
{
    key:PRODUCT_PRICING_MB_PRINT_KEY,

    title:'Product Pricing - Motor Bikes',

    canRotate:true,

    async load
    (
        injector:
            Injector,
        id:
            number | string
    ):
        Promise<ProductPricingMbPrintData>
    {
        const service =
            injector.get(ProductPricingMotorBikesService);

        const doc =
            await firstValueFrom(service.getById(String(id)));

        const defaults =
            await firstValueFrom(service.getDefaults());

        // The last costs are an extra : the card prints without them
        let costs:
            PriceCardCost[] = [];

        try
        {
            costs =
                doc.SupplierCode
                    ? await firstValueFrom(service.getCosts(doc.SupplierCode))
                    : [];
        }
        catch
        {
            costs = [];
        }

        const salesVat =
            priceCardVatRate(defaults.VatRules ?? [], doc.EffectiveFrom);

        const purchaseVat =
            priceCardVatRate(defaults.PurchaseVatRules ?? [], doc.EffectiveFrom);

        return {
            doc,
            salesVat,
            purchaseVat,
            rows:cardRows(doc, defaults, costs, salesVat, purchaseVat)
        };
    },

    denyReason():
        string
    {
        return '';
    },

    fileName
    (
        data:
            ProductPricingMbPrintData
    ):
        string
    {
        return `Price Card - ${data.doc.CardNo}`;
    },

    documents:
    [
        {
            key:'price-card',
            title:'Price Card',
            icon:'fas fa-motorcycle',
            available:
                () =>
                    true,
            render:
                (data: ProductPricingMbPrintData, kit: PrintKit) =>
                    cardHtml(data, kit),
            css:
                PRODUCT_PRICING_PRINT_CSS + CARD_CSS,
            excel:
                (data: ProductPricingMbPrintData, kit: PrintKit) =>
                    cardSheet(data, kit)
        }
    ]
};


//===============================================================
// Figures (the same rules as the page)
//===============================================================

function cardRows
(
    doc:
        PriceCard,
    defaults:
        PriceCardDefaults,
    costs:
        PriceCardCost[],
    salesVat:
        number,
    purchaseVat:
        number
):
    CardRow[]
{
    const costOf =
        new Map(costs.map(x => [x.MotorBikeId, x]));

    const products =
        defaults.Products ?? [];

    // A model : the latest purchase of any of its colours
    const modelCost =
        (modelId: number): PriceCardCost | null =>
            products
                .filter(p => p.ModelId === modelId)
                .map(p => costOf.get(p.MotorBikeId))
                .filter((x): x is PriceCardCost => !!x && x.LastBatchId > 0)
                .sort((a, b) => b.LastDate.localeCompare(a.LastDate) || b.LastBatchId - a.LastBatchId)[0]
            ?? null;

    const figures =
        (line: PriceCardLine, cost: PriceCardCost | null, sl: string, name: string, sub: string, colour: boolean): CardRow =>
        {
            // whole taka, as on the page
            const vatInside =
                Math.round(line.Mrp * salesVat / (100 + salesVat));

            const dpVat =
                Math.round(line.Dp * purchaseVat / (100 + purchaseVat));

            const vatPayable =
                roundMoney(vatInside - dpVat);

            const vatAdjust =
                cost && cost.LastBatchId && line.Dp > 0
                    ? Math.round(cost.LastVat) - dpVat
                    : null;

            const netSale =
                roundMoney(line.Mrp - vatInside);

            const commission =
                roundMoney(line.Mrp - line.Dp);

            const grossProfit =
                line.Mrp > 0 && line.Dp > 0
                    ? roundMoney(commission + (vatAdjust ?? 0))
                    : 0;

            const netMargin =
                line.Mrp > 0 && line.Dp > 0
                    ? roundMoney(grossProfit - vatPayable)
                    : 0;

            return {
                sl,
                name,
                sub,
                colour,
                lastPaid:cost && cost.LastPaid > 0 ? cost.LastPaid : null,
                dp:line.Dp,
                mrp:line.Mrp,
                vatInside,
                vatPayable,
                vatAdjust,
                netSale,
                commission,
                commissionPercent:line.Mrp > 0 ? Math.round(commission * 10000 / line.Mrp) / 100 : 0,
                grossProfit,
                grossProfitPercent:netSale > 0 ? Math.round(grossProfit * 10000 / netSale) / 100 : 0,
                netMargin,
                netMarginPercent:netSale > 0 ? Math.round(netMargin * 10000 / netSale) / 100 : 0
            };
        };

    const lines =
        [...(doc.Lines ?? [])].sort((a, b) => a.LineNo - b.LineNo);

    const rows:
        CardRow[] = [];

    let sl = 0;

    for (const model of lines.filter(x => !x.IsException))
    {
        sl++;

        rows.push(figures(model, modelCost(model.ModelId), String(sl), model.ModelName, 'Every colour of the model', false));

        for (const colour of lines.filter(x => x.IsException && x.ModelId === model.ModelId))
        {
            const product =
                products.find(p => p.MotorBikeId === colour.MotorBikeId);

            rows.push(figures(colour, costOf.get(colour.MotorBikeId) ?? null, '', product?.ColorName || colour.ProductName, `${colour.ProductCode} · own price`, true));
        }
    }

    // A colour exception whose model has no model line on the card
    for (const colour of lines.filter(x => x.IsException && !lines.some(m => !m.IsException && m.ModelId === x.ModelId)))
    {
        sl++;

        rows.push(figures(colour, costOf.get(colour.MotorBikeId) ?? null, String(sl), colour.ProductName, `${colour.ProductCode} · own price`, false));
    }

    return rows;
}

function amount
(
    value:
        number | null
):
    string
{
    return value === null
        ? '—'
        : value.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}


//===============================================================
// The card
//===============================================================

function cardHtml
(
    data:
        ProductPricingMbPrintData,
    kit:
        PrintKit
):
    string
{
    const d =
        data.doc;

    const e =
        kit.escape;

    const wide =
        !!kit.landscape;

    const cols:
        [string, string, string][] =
    [
        ['SL', '7mm', 'vd-c'],
        ['Model / Colour', '', ''],
        ...(wide ? [['Last Cost', '21mm', 'vd-r']] as [string, string, string][] : []),
        ['DP', wide ? '20mm' : '15mm', 'vd-r'],
        ['MRP', wide ? '20mm' : '15mm', 'vd-r'],
        // portrait : the VAT inside the MRP is left out to fit
        ...(wide ? [['VAT Inside', '18mm', 'vd-r']] as [string, string, string][] : []),
        ['VAT Payable', wide ? '18mm' : '14mm', 'vd-r'],
        ['VAT Adjust.', wide ? '18mm' : '14mm', 'vd-r'],
        ['Net Sale', wide ? '20mm' : '15mm', 'vd-r'],
        ['Commission', wide ? '19mm' : '15mm', 'vd-r'],
        ['Comm %', wide ? '13mm' : '10mm', 'vd-r'],
        ['Gross Margin', wide ? '20mm' : '15mm', 'vd-r'],
        ['GM %', wide ? '13mm' : '10mm', 'vd-r'],
        ['Net Margin', wide ? '20mm' : '15mm', 'vd-r'],
        ['NM %', wide ? '13mm' : '10mm', 'vd-r']
    ];

    const body =
        data.rows
            .map
            (
                row =>
                    `<tr class="${row.colour ? 'pc-colour' : ''}">
  <td class="vd-c rp-sl">${e(row.sl)}</td>
  <td><div class="rp-main">${e(row.name)}</div><div class="rp-sub">${e(row.sub)}</div></td>
  ${wide ? `<td class="vd-r rp-soft">${amount(row.lastPaid)}</td>` : ''}
  <td class="vd-r">${amount(row.dp)}</td>
  <td class="vd-r rp-strong">${amount(row.mrp)}</td>
  ${wide ? `<td class="vd-r rp-soft">${amount(row.vatInside)}</td>` : ''}
  <td class="vd-r">${amount(row.vatPayable)}</td>
  <td class="vd-r">${amount(row.vatAdjust)}</td>
  <td class="vd-r rp-soft">${amount(row.netSale)}</td>
  <td class="vd-r">${amount(row.commission)}</td>
  <td class="vd-r rp-soft">${row.commissionPercent.toFixed(2)}%</td>
  <td class="vd-r${row.grossProfit <= 0 ? ' pc-neg' : ''}">${amount(row.grossProfit)}</td>
  <td class="vd-r rp-soft">${row.grossProfitPercent.toFixed(2)}%</td>
  <td class="vd-r pc-gp${row.netMargin <= 0 ? ' pc-neg' : ''}">${amount(row.netMargin)}</td>
  <td class="vd-r pc-gp${row.netMargin <= 0 ? ' pc-neg' : ''}">${row.netMarginPercent.toFixed(2)}%</td>
</tr>`
            )
            .join('');

    const models =
        data.rows.filter(x => !x.colour).length;

    const own =
        data.rows.filter(x => x.colour).length;

    const state =
        d.Status === 'Posted'
            ? (d.SupersededByNo ? `Posted · replaced by ${d.SupersededByNo}` : d.InForce ? 'Posted · In Force' : 'Posted')
            : d.Status;

    return `<section class="pv-flow${wide ? ' pv-landscape' : ''}" data-watermark="${d.Status === 'Cancelled' ? 'CANCELLED' : d.Status === 'Draft' ? 'DRAFT' : ''}">
<div class="pv-run-head">
${pricingHead(kit, 'Price Card · Motor Bikes', d.CardNo, d.EffectiveFrom, d.EffectiveFrom,
    [
        ['Supplier', d.SupplierName],
        ['Effective To', d.EffectiveTo ? kit.date(d.EffectiveTo) : 'Until a newer price card'],
        ['Sales VAT', `${data.salesVat}%`],
        ['Purchase VAT', `${data.purchaseVat}%`],
        ['Reference', d.Reference],
        ['Status', state]
    ],
    'Effective From')}
</div>
<div class="pv-body">
${d.Status === 'Cancelled' ? `<div class="rp-cancel">CANCELLED ${e(kit.date(d.CancelledDate))} · ${e(d.CancelReason)}</div>` : ''}
<table class="pv-split vd-lines pc-card">
  <colgroup>${cols.map(x => x[1] ? `<col style="width:${x[1]}">` : '<col>').join('')}</colgroup>
  <thead><tr>${cols.map(x => `<th class="${x[2]}">${e(x[0])}</th>`).join('')}</tr></thead>
  <tbody>${body}</tbody>
  <tfoot>
    <tr class="rp-total"><td colspan="${cols.length}" class="vd-r">${models} model${models === 1 ? '' : 's'}${own ? ` · ${own} colour${own === 1 ? '' : 's'} with own price` : ''}</td></tr>
  </tfoot>
</table>
${d.Remarks ? `<div class="rp-note"><b>Remarks :</b> ${e(d.Remarks)}</div>` : ''}
<div class="pc-rule"><b>Commission</b> = MRP − DP · <b>VAT Payable</b> = VAT inside the MRP − VAT inside the DP · <b>VAT Adjust.</b> = 6.3 VAT of the last purchase − VAT inside the DP · <b>Gross Margin</b> = Commission + VAT Adjust. · <b>Net Margin</b> = Gross Margin − VAT Payable (per bike sold at the MRP, before any discount; % of the Net Sale)</div>
</div>
<div class="pv-end">
<div class="rp-sign">
  <div>Prepared By<em>&nbsp;</em></div>
  <div>Checked By<em>&nbsp;</em></div>
  <div>Approved By<em>&nbsp;</em></div>
  <div>Authorised By<em>&nbsp;</em></div>
</div>
<div class="pv-printed">Printed ${e(kit.now())}</div>
</div>
</section>`;
}


//===============================================================
// Excel
//===============================================================

function cardSheet
(
    data:
        ProductPricingMbPrintData,
    kit:
        PrintKit
):
    ExcelSheet
{
    const d =
        data.doc;

    const bold =
        (text: string): ExcelCell =>
            ({ v:text, s:'bold' });

    return {
        name:'Price Card',
        columns:[6, 30, 26, 14, 14, 14, 14, 14, 14, 14, 14, 10, 14, 10, 14, 10],
        rows:
        [
            [{ v:kit.company?.CompanyName ?? '', s:'title' }],
            [bold(`PRICE CARD - MOTOR BIKES - ${d.CardNo}`)],
            [bold('Supplier'), d.SupplierName, null, bold('Effective From'), kit.date(d.EffectiveFrom)],
            [bold('Status'), d.Status, null, bold('Remarks'), d.Remarks],
            [],
            [bold('SL'), bold('Model / Colour'), bold('Note'), bold('Last Cost'), bold('DP'), bold('MRP'), bold('VAT Inside'), bold('VAT Payable'), bold('VAT Adjust.'), bold('Net Sale'), bold('Commission'), bold('Comm %'), bold('Gross Margin'), bold('GM %'), bold('Net Margin'), bold('NM %')],
            ...data.rows.map
            (
                (row): ExcelCell[] =>
                [
                    row.sl,
                    row.name,
                    row.sub,
                    row.lastPaid,
                    row.dp,
                    row.mrp,
                    row.vatInside,
                    row.vatPayable,
                    row.vatAdjust,
                    row.netSale,
                    row.commission,
                    row.commissionPercent,
                    row.grossProfit,
                    row.grossProfitPercent,
                    row.netMargin,
                    row.netMarginPercent
                ]
            )
        ]
    };
}
