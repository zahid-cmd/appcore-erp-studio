//===============================================================
// Imports
//===============================================================

import
{
    Component,
    EventEmitter,
    Input,
    Output
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import
{
    VoucherDebitLine,
    customerOnTop,
    roundMoney,
    formatMoney
}
from '../accounting.models';


//===============================================================
// A row with a charge to look at : EMI with a bank deduction,
// POS / MFS with a charge (whoever bears it)
//===============================================================

export function hasCharge
(
    row:
        VoucherDebitLine | null | undefined
):
    boolean
{
    if (!row)
    {
        return false;
    }

    if (row.Mode === 'EMI')
    {
        return roundMoney((Number(row.ChargeAmount) || 0) + (Number(row.InterestAmount) || 0)) > 0;
    }

    return (row.Mode === 'POS' || row.Mode === 'MFS')
        &&
        (Number(row.ChargeAmount) || 0) > 0;
}


//===============================================================
// Charge Preview (2026-11-29)
//
// The bigger view of the charge figures of a receipt row, to be
// checked before Verify / Save : what is swiped (or sent), what
// the bank / MFS keeps and sends, what the customer pays on top
// and what the company bears; EMI : the supplier's claim and the
// company's net cost. Used by the Payment Desk (View / bell) and
// the Sales Invoice page (Summary : View per row).
//===============================================================

@Component(
{
    selector:'app-charge-preview',

    standalone:true,

    imports:
    [
        CommonModule
    ],

    templateUrl:'./charge-preview.html',

    styleUrls:
    [
        './charge-preview.css'
    ]
})

export class ChargePreviewComponent
{
    //===========================================================
    // Inputs
    //===========================================================

    // The rows to switch between (one tab each when more than one)
    @Input()
    rows:
        VoucherDebitLine[] =
        [];

    // The row shown first
    @Input()
    set row
    (
        value:
            VoucherDebitLine | null
    )
    {
        this.current =
            value;
    }

    // EMI : the supplier's claim (null = no scheme)
    @Input()
    emiClaim:
        number | null =
        null;

    // EMI : the scheme line
    @Input()
    emiNote:
        string =
        '';

    // modal : a window with a backdrop, tabs and Okay (View, bell)
    // card  : the figures only, floating (hover in a drop-down)
    @Input()
    mode:
        'modal' | 'card' =
        'modal';

    @Output()
    closed =
        new EventEmitter<void>();

    current:
        VoucherDebitLine | null =
        null;


    //===========================================================
    // Actions
    //===========================================================

    show
    (
        row:
            VoucherDebitLine
    ):
        void
    {
        this.current =
            row;
    }

    close():
        void
    {
        this.closed.emit();
    }


    //===========================================================
    // Figures
    //===========================================================

    money
    (
        value:
            number | null | undefined
    ):
        string
    {
        return formatMoney(
            Number(value) || 0
        );
    }

    emiFigures
    (
        row:
            VoucherDebitLine
    )
    {
        const charge =
            roundMoney(Number(row.ChargeAmount) || 0);

        const interest =
            roundMoney(Number(row.InterestAmount) || 0);

        const customerCharge =
            roundMoney(Number(row.CustomerChargeAmount) || 0);

        const customerInterest =
            roundMoney(Number(row.CustomerInterestAmount) || 0);

        const onTop =
            roundMoney(customerCharge + customerInterest);

        const keeps =
            roundMoney(charge + interest);

        const amount =
            roundMoney(Number(row.Amount) || 0);

        return {
            amount,
            charge,
            interest,
            customerCharge,
            customerInterest,
            onTop,
            swiped:roundMoney(amount + onTop),
            keeps,
            sends:roundMoney(amount + onTop - keeps),
            companyCharge:roundMoney(charge - customerCharge),
            companyInterest:roundMoney(interest - customerInterest),
            company:roundMoney(keeps - onTop)
        };
    }

    chargeFigures
    (
        row:
            VoucherDebitLine
    )
    {
        const amount =
            roundMoney(Number(row.Amount) || 0);

        const charge =
            roundMoney(Number(row.ChargeAmount) || 0);

        const onTop =
            customerOnTop(row);

        return {
            amount,
            charge,
            onTop,
            swiped:roundMoney(amount + onTop),
            keeps:charge,
            sends:roundMoney(amount + onTop - charge),
            company:roundMoney(Math.max(charge - onTop, 0))
        };
    }

    // One set of figures for every mode (2026-11-29 redesign)
    figures
    (
        row:
            VoucherDebitLine
    )
    {
        const emi =
            row.Mode === 'EMI';

        if (emi)
        {
            const e =
                this.emiFigures(row);

            return {
                amount:e.amount,
                onTop:e.onTop,
                swiped:e.swiped,
                keeps:e.keeps,
                sends:e.sends,
                company:e.company,
                onTopText:`card charge ${this.money(e.customerCharge)} + interest ${this.money(e.customerInterest)}`,
                keepsText:`card charge ${this.money(e.charge)} + interest ${this.money(e.interest)}`,
                companyText:`card charge ${this.money(e.companyCharge)} + interest ${this.money(e.companyInterest)}`
            };
        }

        const f =
            this.chargeFigures(row);

        return {
            amount:f.amount,
            onTop:f.onTop,
            swiped:f.swiped,
            keeps:f.keeps,
            sends:f.sends,
            company:f.company,
            onTopText:`${row.Mode} charge`,
            keepsText:`${row.Mode} charge`,
            companyText:f.company === 0 ? 'the customer pays the whole charge' : 'the part the customer does not pay'
        };
    }

    // The words of a mode
    swipeLabel(row: VoucherDebitLine): string
    {
        return row.Mode === 'MFS' ? 'Customer sends by MFS' : 'Swipe on the card';
    }

    swipeHint(row: VoucherDebitLine): string
    {
        return row.Mode === 'MFS' ? 'the amount to receive in the wallet' : 'the amount to take on the POS machine';
    }

    keeperLabel(row: VoucherDebitLine): string
    {
        return row.Mode === 'MFS' ? 'MFS keeps' : 'Bank keeps';
    }

    senderLabel(row: VoucherDebitLine): string
    {
        return row.Mode === 'MFS' ? 'Comes to our wallet' : 'Bank sends to us';
    }

    modeIcon(row: VoucherDebitLine): string
    {
        return row.Mode === 'MFS' ? 'fas fa-mobile-screen-button' : 'fas fa-credit-card';
    }

    // Account · card · last 4 (POS / EMI) or the transaction id (MFS)
    subText(row: VoucherDebitLine): string
    {
        const parts: string[] = [];

        if (row.CardName)
        {
            parts.push(row.CardName);
        }

        const ref = (row.TransactionRef ?? '').trim();

        if (ref)
        {
            parts.push(row.Mode === 'MFS' ? `Txn ${ref}` : `···${ref}`);
        }

        if (row.Mode === 'EMI' && row.TenureMonths)
        {
            parts.push(`${row.TenureMonths} months`);
        }

        return parts.join(' · ');
    }

    // EMI : what is left on the company after the supplier's claim
    emiNetCost
    (
        row:
            VoucherDebitLine
    ):
        number
    {
        return roundMoney(
            Math.max(
                this.emiFigures(row).company - (Number(this.emiClaim) || 0),
                0));
    }
}
