//===============================================================
// Membership Card pick (owner 2026-12-04)
// ---------------------------------------------------------------
// The Membership chip of a bike on the Sales Invoice - MB opens
// this small pop-up : the salesman picks one card for the chassis,
// or "No card". The form keeps the pick on the line; posting the
// invoice gives the membership (it starts on the delivery date).
//
// A paid card : its fee is collected in Membership Fees
// Collection, never on the invoice. This pop-up only asks and
// gives back the card id (null = no card) on (apply).
//===============================================================

import
{
    ChangeDetectionStrategy,
    Component,
    EventEmitter,
    HostListener,
    Input,
    OnChanges,
    Output,
    SimpleChanges
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import
{
    SalesInvoiceMembershipCard
}
from '../sales-invoice.model';

import
{
    MembershipCardFaceComponent
}
from '../../../../../shared/components/membership/membership-card-face/membership-card-face';

@Component(
{
    selector:'app-membership-card-pick',

    standalone:true,

    imports:
    [
        CommonModule,
        MembershipCardFaceComponent
    ],

    changeDetection:ChangeDetectionStrategy.OnPush,

    templateUrl:'./membership-card-pick.html',

    styleUrl:'./membership-card-pick.css'
})
export class MembershipCardPickComponent
    implements OnChanges
{
    @Input()
    open = false;

    @Input()
    chassisNo = '';

    @Input()
    productName = '';

    @Input()
    cards:
        SalesInvoiceMembershipCard[] = [];

    // The card on the line now (null = none)
    @Input()
    cardId:
        number | null = null;

    @Output()
    apply =
        new EventEmitter<number | null>();

    @Output()
    closed =
        new EventEmitter<void>();

    pick:
        number | null = null;

    get picked():
        SalesInvoiceMembershipCard | null
    {
        return this.cards.find(x => x.MembershipCardId === this.pick) ?? null;
    }

    ngOnChanges(changes: SimpleChanges):
        void
    {
        if (changes['open'] && this.open)
        {
            this.pick = this.cardId;

            this.placeOnCanvas();
        }
    }

    // The pop-up sits in the centre of the page canvas (the
    // layout's main.content : right of the sidebar, under the top
    // bar), not the centre of the window (owner 2026-12-04)
    canvasPadding =
        '16px';

    private placeOnCanvas():
        void
    {
        const canvas =
            document.querySelector('main.content');

        if (!canvas)
        {
            this.canvasPadding = '16px';

            return;
        }

        const box =
            canvas.getBoundingClientRect();

        const top =
            Math.max(0, Math.round(box.top)) + 16;

        const right =
            Math.max(0, Math.round(window.innerWidth - box.right)) + 16;

        const bottom =
            Math.max(0, Math.round(window.innerHeight - box.bottom)) + 16;

        const left =
            Math.max(0, Math.round(box.left)) + 16;

        this.canvasPadding =
            `${top}px ${right}px ${bottom}px ${left}px`;
    }

    @HostListener('window:resize')
    onResize():
        void
    {
        if (this.open)
        {
            this.placeOnCanvas();
        }
    }

    choose(id: number | null):
        void
    {
        this.pick = id;
    }

    isFree(card: SalesInvoiceMembershipCard):
        boolean
    {
        return card.IsComplimentary || card.FeeAmount <= 0;
    }

    amountText(value: number):
        string
    {
        return Math.round(value || 0).toLocaleString('en-IN');
    }

    feeText(card: SalesInvoiceMembershipCard):
        string
    {
        return this.isFree(card)
            ? 'Complimentary'
            : 'Fee ' + this.amountText(card.FeeAmount);
    }

    private percentText(value: number):
        string
    {
        return (Math.round((value || 0) * 100) / 100).toString() + '%';
    }

    // The facilities of the card. Every card shows the same six,
    // in the same places; one the policy does not give shows "-"
    // (owner 2026-12-04 : identical on every card)
    facilities(card: SalesInvoiceMembershipCard):
        { icon:string; label:string; value:string; note:string; none:boolean; }[]
    {
        const unit =
            (card.ServiceIntervalUnit || '').toLowerCase();

        const every =
            card.FreeServiceCount > 0 && card.ServiceInterval > 0 && unit
                ? `every ${card.ServiceInterval} ${card.ServiceInterval === 1 ? unit.replace(/s$/, '') : unit}`
                : '';

        const off =
            (value: number) =>
                value > 0 ? `${this.percentText(value)} off` : '';

        const rows =
        [
            { icon:'fas fa-calendar-days', label:'Validity', value:card.ValidityMonths > 0 ? `${card.ValidityMonths} ${card.ValidityMonths === 1 ? 'month' : 'months'}` : '', note:'' },
            { icon:'fas fa-screwdriver-wrench', label:'Free services', value:card.FreeServiceCount > 0 ? `${card.FreeServiceCount}` : '', note:every },
            { icon:'fas fa-percent', label:'Service charge', value:off(card.ServiceChargeDiscountPercent), note:'' },
            { icon:'fas fa-percent', label:'Spare parts', value:off(card.SparePartsDiscountPercent), note:'' },
            { icon:'fas fa-percent', label:'Lubricants', value:off(card.LubricantDiscountPercent), note:'' },
            { icon:'fas fa-percent', label:'Accessories', value:off(card.AccessoriesDiscountPercent), note:'' },
            { icon:'fas fa-rotate', label:'Renewal fee', value:!this.isFree(card) && card.RenewalFee > 0 ? this.amountText(card.RenewalFee) : '', note:'' }
        ];

        return rows.map(x => ({ ...x, none:!x.value, value:x.value || '-' }));
    }

    // Silver / Gold / Platinum / Blue / Emerald / Black
    designClass(card: SalesInvoiceMembershipCard):
        string
    {
        return 'mcp-art-' + ((card.CardDesign || 'gold').toLowerCase().replace(/[^a-z]/g, '') || 'gold');
    }

    onApply():
        void
    {
        this.apply.emit(this.pick);
    }

    close():
        void
    {
        this.closed.emit();
    }

    @HostListener('document:keydown.escape')
    onEscape():
        void
    {
        if (this.open)
        {
            this.close();
        }
    }
}
