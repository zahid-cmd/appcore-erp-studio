//===============================================================
// SALES INVOICE - MB : per bike papers of a Corporate invoice
// (owner, 2026-12-01)
//
// A Corporate invoice carries several bikes. Besides the total
// invoice and the total Money Receipt, each bike gets its own
// Sales Invoice and its own Money Receipt (and its Delivery
// Challan once delivered), chosen from the print page's list.
//
// No new number is made : the bike's papers carry the invoice /
// receipt number with the line ("... / 2"). In the accounts it
// stays one invoice and one receipt.
//
// Amounts of one bike :
//   its own line (gross, discounts, line total)
//   + its own registration (when taken for its chassis)
//   - its share of the fractional discount
// Paid / due / booking advance / exchange value and every payment
// row are shared across the bikes in proportion to the bike
// totals; the last bike takes the rounding remainder, so the
// bikes always add up to the invoice.
//===============================================================

import
{
    SalesInvoice,
    SalesInvoiceLine
}
from '../sales-invoice.model';

import
{
    SalesInvoicePrintData
}
from './sales-invoice.template';


function money2
(
    value:
        number
):
    number
{
    return Math.round((Number(value) || 0) * 100) / 100;
}

// Shares a total by weights; the last one takes the remainder
function split
(
    total:
        number,
    weights:
        number[]
):
    number[]
{
    const whole =
        money2(total);

    const sum =
        weights.reduce((a, b) => a + b, 0);

    let left =
        whole;

    return weights.map(
        (weight, index) =>
        {
            const part =
                index === weights.length - 1
                    ? money2(left)
                    : sum > 0
                        ? money2(whole * weight / sum)
                        : 0;

            left =
                money2(left - part);

            return part;
        });
}

// The bike lines of the invoice
export function perBikeLines
(
    invoice:
        SalesInvoice
):
    SalesInvoiceLine[]
{
    return invoice?.PageType === 'MB'
        ? (invoice.Lines ?? []).filter(line => !!line.ChassisNo)
        : [];
}

// Several bikes on the invoice : the per bike papers are offered
export function hasPerBike
(
    data:
        SalesInvoicePrintData
):
    boolean
{
    return perBikeLines(data?.invoice).length > 1;
}

// Charge figures of a payment row that follow its amount
const ROW_PARTS =
    ['ChargeAmount', 'InterestAmount', 'CustomerChargeAmount', 'CustomerInterestAmount'];

function shareRows
(
    rows:
        any[],
    weights:
        number[]
):
    any[][]
{
    // per row : its amount across the bikes
    const amounts =
        rows.map(row => split(Number(row?.Amount) || 0, weights));

    return weights.map(
        (_, bike) =>
            rows
                .map(
                    (row, index) =>
                    {
                        const whole =
                            Number(row?.Amount) || 0;

                        const ratio =
                            whole !== 0 ? amounts[index][bike] / whole : 0;

                        const copy: any =
                            { ...row, Amount:amounts[index][bike] };

                        for (const key of ROW_PARTS)
                        {
                            if (typeof row?.[key] === 'number')
                            {
                                copy[key] =
                                    money2(row[key] * ratio);
                            }
                        }

                        return copy;
                    })
                .filter(row => (Number(row.Amount) || 0) !== 0));
}

// One print data per bike (the same shape as the invoice's own)
export function perBikeData
(
    data:
        SalesInvoicePrintData
):
    SalesInvoicePrintData[]
{
    const invoice =
        data.invoice;

    const lines =
        perBikeLines(invoice);

    if (lines.length === 0)
    {
        return [];
    }

    // Registration : per chassis (the partial payment when taken so)
    const regCount =
        Number(invoice.RegistrationCount) || 0;

    const regEach =
        (Number(invoice.RegistrationTotal) || 0) > 0
            ? (Number(invoice.RegistrationPartialAmount) || 0) > 0
                ? Number(invoice.RegistrationPartialAmount) || 0
                : Number(invoice.RegistrationAmount) || 0
            : 0;

    const flagged =
        lines.some(line => line.IsRegistered === true);

    const registration =
        lines.map(
            (line, index) =>
                regEach > 0 && (flagged ? line.IsRegistered === true : index < regCount)
                    ? regEach
                    : 0);

    const lineTotals =
        lines.map(line => Number(line.LineTotal) || 0);

    const fractional =
        split(Number(invoice.FractionalDiscount) || 0, lineTotals);

    // Membership Fees : the fee of the card picked for each bike
    const membershipFee =
        lines.map(line => Number(line.MembershipFee) || 0);

    const totals =
        lines.map((_, index) => money2(lineTotals[index] - fractional[index] + registration[index] + membershipFee[index]));

    const paid =
        split(Number(invoice.PaidAmount) || 0, totals);

    const due =
        split(Number(invoice.DueAmount) || 0, totals);

    const booking =
        split(Number(invoice.BookingAdvance) || 0, totals);

    const exchange =
        split(Number(invoice.ExchangeAmount) || 0, totals);

    const payments =
        shareRows(invoice.Payments ?? [], totals);

    // The Receipt Voucher behind the Money Receipt, shared the same way
    const voucher: any =
        data.receipt?.voucher ?? null;

    const debits =
        voucher ? shareRows(voucher.Debits ?? [], totals) : [];

    const credits =
        voucher ? shareRows(voucher.Credits ?? [], totals) : [];

    return lines.map(
        (line, index) =>
        {
            const tag =
                ` / ${index + 1}`;

            const discount =
                Number(line.CampaignMembershipAmount) || 0;

            const campaign =
                line.DiscountSource === 'Campaign';

            const bike: any =
            {
                ...invoice,
                InvoiceNo:`${invoice.InvoiceNo}${tag}`,
                ReceiptVoucherNo:invoice.ReceiptVoucherNo ? `${invoice.ReceiptVoucherNo}${tag}` : invoice.ReceiptVoucherNo,
                Lines:[line],
                GrossAmount:Number(line.GrossAmount) || 0,
                CampaignMembershipDiscount:discount,
                CampaignDiscount:campaign ? discount : 0,
                MembershipDiscount:campaign ? 0 : discount,
                SpecialDiscount:Number(line.SpecialAmount) || 0,
                FractionalDiscount:fractional[index],
                RegistrationCount:registration[index] > 0 ? 1 : 0,
                RegistrationTotal:registration[index],
                MembershipFeeTotal:membershipFee[index],
                InvoiceTotal:totals[index],
                PaidAmount:paid[index],
                DueAmount:due[index],
                BookingAdvance:booking[index],
                ExchangeAmount:exchange[index],
                Payments:payments[index]
            };

            return {
                ...data,
                invoice:bike as SalesInvoice,
                receipt:
                    voucher && data.receipt
                        ? {
                            ...data.receipt,
                            voucher:
                            {
                                ...voucher,
                                VoucherNo:`${voucher.VoucherNo}${tag}`,
                                Debits:debits[index],
                                Credits:credits[index]
                            }
                        }
                        : data.receipt,
                // the chassis and motor number print under the bike
                perBike:{ no:index + 1, of:lines.length }
            };
        });
}
