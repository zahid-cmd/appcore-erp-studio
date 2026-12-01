//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    ElementRef,
    EventEmitter,
    HostListener,
    Input,
    OnInit,
    Output,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { TextboxComponent } from '../../../../../shared/components/controls/textbox/textbox';

import
{
    formatMoney
}
from '../../../../../shared/components/accounting/accounting.models';

import
{
    CashRemittanceStatus
}
from '../sales-invoice.service';


//===============================================================
// Daily Cash Remittance (owner 2026-12-02)
//
// The pop-up of the Cash button on a sales list : the branch's
// cash collected today (by source, by the user who took it, by
// Sales Person), what was sent to the Central Cash, what is in
// hand, and Transfer Now : a Fund Transfer from the branch cash
// to the Central Cash, posted at once. Never more than the cash
// ledger's balance.
//
// The pop-up only gathers the figures : (transfer) hands them to
// the list, which saves and reloads.
//===============================================================

export interface CashRemittanceRequest
{
    FromLedgerCode: string;
    Amount: number;
    Narration: string;
}


@Component
({
    selector:'app-cash-remittance-dialog',

    standalone:true,

    imports:
    [
        CommonModule,
        SearchDropdownComponent,
        TextboxComponent
    ],

    templateUrl:'./cash-remittance-dialog.html',

    styleUrl:'./cash-remittance-dialog.css'
})
export class CashRemittanceDialogComponent
implements OnInit
{
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

    // The pop-up sits in the centre of the page canvas (the layout's
    // main.content : right of the sidebar, under the top bar), not
    // of the window (owner 2026-12-02). The dark sheet still covers
    // the whole window; these are the sheet's paddings.
    place =
        { top:24, right:24, bottom:24, left:24 };

    @HostListener('window:resize')
    onResize():
        void
    {
        this.placeOnCanvas();
        this.cdr.detectChanges();
    }

    private placeOnCanvas():
        void
    {
        const canvas =
            this.host.nativeElement.closest('main.content');

        if (!canvas)
        {
            return;
        }

        const box =
            canvas.getBoundingClientRect();

        const gap = 16;

        this.place =
        {
            top:Math.max(0, box.top) + gap,
            right:Math.max(0, window.innerWidth - box.right) + gap,
            bottom:Math.max(0, window.innerHeight - box.bottom) + gap,
            left:Math.max(0, box.left) + gap
        };
    }

    @Input({ required:true })
    status!:
        CashRemittanceStatus;

    @Output()
    readonly transfer =
        new EventEmitter<CashRemittanceRequest>();

    @Output()
    readonly closed =
        new EventEmitter<void>();

    fromCode =
        '';

    amountText =
        '';

    noteText =
        '';

    error =
        '';


    //===========================================================
    // Initialize : the account with the most cash, all of it
    //===========================================================

    ngOnInit():
        void
    {
        const first =
            [...(this.status.Accounts ?? [])]
                .sort((a, b) => b.Balance - a.Balance)[0];

        this.fromCode =
            first?.LedgerCode ?? '';

        this.placeOnCanvas();
    }


    //===========================================================
    // Figures
    //===========================================================

    get accountItems():
        { label: string; value: string }[]
    {
        return (this.status.Accounts ?? [])
            .map(x => ({
                // the name only (owner 2026-12-02 : no amount here)
                label:x.LedgerName,
                value:x.LedgerCode
            }));
    }

    get fromBalance():
        number
    {
        return (this.status.Accounts ?? [])
            .find(x => x.LedgerCode === this.fromCode)?.Balance ?? 0;
    }

    // The amount typed (0 while empty or not a number)
    get typedAmount():
        number
    {
        const typed =
            Number((this.amountText ?? '').replace(/,/g, ''));

        return Number.isFinite(typed) && typed > 0 ? typed : 0;
    }

    // The band : the branch's cash once this amount is sent (live,
    // owner 2026-12-02); under 0 = more than there is
    get cashAfter():
        number
    {
        return (Number(this.status.Balance) || 0) - this.typedAmount;
    }

    get hasCentral():
        boolean
    {
        return !!this.status.CentralCashCode;
    }

    get canTransfer():
        boolean
    {
        return this.status.CanTransfer
            && this.hasCentral
            && !!this.fromCode
            && this.fromBalance > 0;
    }

    get footNote():
        string
    {
        if (!this.hasCentral)
        {
            return 'No Central Cash account yet : tick Central Cash on one cash account (Cash Accounts).';
        }

        if (!this.status.CanTransfer)
        {
            return 'Transfer Now needs the Add permission on the Fund Transfer page.';
        }

        if (!(this.fromBalance > 0))
        {
            return 'No cash is in hand to transfer.';
        }

        return 'The Fund Transfer is posted at once.';
    }

    money
    (
        value:
            number
    ):
        string
    {
        return formatMoney(value);
    }

    // The total line at the foot of a breakdown card
    sum
    (
        rows:
            { Amount: number }[]
    ):
        number
    {
        return (rows ?? []).reduce((total, x) => total + (Number(x.Amount) || 0), 0);
    }

    // The round mark of a breakdown row : the first letter
    initial
    (
        label:
            string
    ):
        string
    {
        return (label ?? '').trim().charAt(0).toUpperCase() || '-';
    }

    // The bar of a breakdown row : its part of today's cash
    share
    (
        amount:
            number
    ):
        number
    {
        const total =
            Number(this.status.CollectedToday) || 0;

        return total > 0
            ? Math.max(0, Math.min(100, (Number(amount) || 0) * 100 / total))
            : 0;
    }

    dateText
    (
        iso:
            string
    ):
        string
    {
        const parts =
            (iso ?? '').split('-');

        return parts.length === 3
            ? `${parts[2]}-${parts[1]}-${parts[0]}`
            : iso ?? '';
    }


    //===========================================================
    // Inputs
    //===========================================================

    onFrom
    (
        value:
            any
    ):
        void
    {
        this.fromCode = String(value ?? '');
        this.error = '';
        this.amountText = '';
        this.cdr.detectChanges();
    }

    // Quick Fill : the full cash, the earlier days' cash or today's
    // collection - never more than the cash in the account
    fill
    (
        kind:
            'full' | 'earlier' | 'today'
    ):
        void
    {
        const wanted =
            kind === 'earlier' ? Number(this.status.Unremitted) || 0
                : kind === 'today' ? Number(this.status.CollectedToday) || 0
                : this.fromBalance;

        const amount =
            Math.floor(Math.max(0, Math.min(wanted, this.fromBalance)));

        this.amountText =
            amount > 0 ? String(amount) : '';

        this.error = '';

        this.cdr.detectChanges();
    }

    onAmount
    (
        value:
            any
    ):
        void
    {
        this.amountText = String(value ?? '');

        // the band's cash in hand follows the amount, live
        this.cdr.detectChanges();
    }

    // The first letter capital, as it is typed
    onNote
    (
        value:
            any
    ):
        void
    {
        const text =
            String(value ?? '');

        this.noteText =
            text.length > 0
                ? text.charAt(0).toUpperCase() + text.slice(1)
                : '';
    }


    //===========================================================
    // Transfer Now / Close
    //===========================================================

    onTransfer():
        void
    {
        this.error = '';

        if (!this.canTransfer)
        {
            this.error = this.footNote;
            return;
        }

        const typed =
            Number(this.amountText.replace(/,/g, ''));

        const amount =
            Math.round(typed || 0);

        if (!(amount > 0) || amount !== typed)
        {
            this.error = 'Amount must be in whole taka and more than 0.';
            return;
        }

        if (amount > this.fromBalance)
        {
            this.error = `Only Tk ${this.money(this.fromBalance)} is in this cash account.`;
            return;
        }

        this.transfer.emit(
        {
            FromLedgerCode:this.fromCode,
            Amount:amount,
            Narration:this.noteText.trim()
        });
    }

    onClose():
        void
    {
        this.closed.emit();
    }
}
