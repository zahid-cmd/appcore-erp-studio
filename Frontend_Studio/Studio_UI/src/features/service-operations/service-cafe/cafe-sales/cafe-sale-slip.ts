//===============================================================
// Cafe Sale : the 80 mm slip (owner 2026-12-22)
//
// A small thermal slip of one posted sale, opened in its own
// window with the browser's print box. Returns false when the
// browser blocked the window.
//===============================================================

import
{
    CafeSale
}
from '../cafe.service';

const esc =
    (value: any): string =>
        String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');

const money =
    (value: any): string =>
        (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });

const qty =
    (value: any): string =>
        String(Math.round((Number(value) || 0) * 100) / 100);

// 2026-12-20 -> 20-12-2026
const day =
    (value: string): string =>
    {
        const parts = String(value ?? '').slice(0, 10).split('-');

        return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : '';
    };

export function cafeSlipHtml(sale: CafeSale): string
{
    const discount = Number(sale.DiscountAmount) || 0;

    const rows =
        (sale.Lines ?? [])
            .map(line => `
                <tr>
                    <td class="n" colspan="3">${esc(line.ItemName)}</td>
                </tr>
                <tr class="f">
                    <td>${qty(line.Quantity)} ${esc(line.UnitName)} x ${money(line.UnitPrice)}</td>
                    <td></td>
                    <td class="r">${money(line.Amount)}</td>
                </tr>`)
            .join('');

    const customer =
        [sale.CustomerName, sale.CustomerPhone].filter(x => !!x).map(esc).join(' · ');

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${esc(sale.SaleNo)}</title>
<style>
    @page { size: 80mm auto; margin: 3mm; }
    * { box-sizing: border-box; }
    body { width: 72mm; margin: 0 auto; color: #000; font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; line-height: 1.35; }
    h1 { margin: 0; font-size: 15px; text-align: center; }
    .c { text-align: center; }
    .r { text-align: right; }
    .hr { margin: 5px 0; border-top: 1px dashed #000; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 1px 0; vertical-align: top; }
    td.n { font-weight: 600; }
    tr.f td { padding-bottom: 3px; }
    .t td { padding: 2px 0; }
    .t .pay td { border-top: 1px solid #000; font-size: 14px; font-weight: 700; }
    .x { margin: 6px 0; padding: 3px; border: 1px solid #000; font-weight: 700; text-align: center; }
    .small { font-size: 10px; }
</style>
</head>
<body>
    <h1>Service Cafe</h1>
    <div class="c">${esc(sale.BranchName)}</div>
    ${sale.Status === 'Cancelled' ? '<div class="x">CANCELLED</div>' : ''}
    <div class="hr"></div>
    <table>
        <tr><td>Slip</td><td class="r">${esc(sale.SaleNo)}</td></tr>
        <tr><td>Date</td><td class="r">${day(sale.SaleDate)}</td></tr>
        <tr><td>Customer</td><td class="r">${customer}</td></tr>
    </table>
    <div class="hr"></div>
    <table>${rows}</table>
    <div class="hr"></div>
    <table class="t">
        <tr><td>Amount</td><td class="r">${money(sale.GrossAmount)}</td></tr>
        ${discount > 0 ? `<tr><td>Discount</td><td class="r">- ${money(discount)}</td></tr>` : ''}
        ${Number(sale.VatAmount) > 0 && sale.VatIncluded === false ? `<tr><td>VAT ${qty(sale.VatRate)}%</td><td class="r">+ ${money(sale.VatAmount)}</td></tr>` : ''}
        <tr class="pay"><td>Paid (Tk)</td><td class="r">${money(sale.NetAmount)}</td></tr>
        ${Number(sale.VatAmount) > 0 && sale.VatIncluded !== false ? `<tr><td>VAT ${qty(sale.VatRate)}% included</td><td class="r">${money(sale.VatAmount)}</td></tr>` : ''}
    </table>
    <div class="small">${esc(sale.PaymentText)}${sale.ReceiptVoucherNo ? ' · ' + esc(sale.ReceiptVoucherNo) : ''}</div>
    <div class="hr"></div>
    <div class="c">Thank you</div>
</body>
</html>`;
}

export function printCafeSlip(sale: CafeSale): boolean
{
    const win = window.open('', '_blank', 'width=420,height=640');

    if (!win)
    {
        return false;
    }

    win.document.open();
    win.document.write(cafeSlipHtml(sale));
    win.document.close();
    win.focus();

    // the layout must be there before the print box opens
    setTimeout(() => win.print(), 300);

    return true;
}
