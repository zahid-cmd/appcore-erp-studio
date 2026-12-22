//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    EventEmitter,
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

import { DropdownComponent } from '../../../../../shared/components/controls/dropdown/dropdown';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { TextboxComponent } from '../../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../../shared/components/controls/datepicker/datepicker';
import { textToDate, dateToText } from '../../../../../shared/utils/date-text';
import { PaymentDeskComponent } from '../../../../../shared/components/accounting/payment-desk/payment-desk';
import { AccountingLookupService } from '../../../../../shared/components/accounting/accounting-lookup.service';

import
{
    PaymentMode,
    VoucherDebitLine,
    VoucherLedger,
    debitDetailIssue,
    emptyDebitLine,
    formatMoney,
    isDebitRowReady,
    needsDetails
}
from '../../../../../shared/components/accounting/accounting.models';


//===============================================================
// Due Collection (owner 2026-12-01)
//
// The pop-up of the Receive Payment icon on a sales list row : the
// due of ONE posted invoice is received at the invoice's own
// branch. The user only says how the money came (cash, bank,
// check, MFS or POS - several modes can share it); the server
// writes a Receipt Voucher that is approved and posted at once.
//
// The pop-up only gathers the rows : (collect) hands them to the
// list, which saves and reloads.
//===============================================================

// What the list tells the pop-up about the row
export interface DueCollectionTarget
{
    PublicId: string;
    InvoiceNo: string;
    CustomerText: string;
    BranchName: string;
    Due: number;

    // The date of the invoice, yyyy-MM-dd (owner 2026-12-10) : the
    // Receipt Date cannot be before it
    InvoiceDate?: string;

    // Credit Allowed (owner 2026-12-08; service invoices) : with it
    // Due above is ALL that is owed, the credit included. The box
    // shows the credit that is left; a user who can approve may
    // change it. The pop-up then tells it with (credit).
    CreditBox?:
    {
        Approved: number;
        CanApprove: boolean;
        Note: string;
    };
}


// One payment row as the server takes it : a Receipt Voucher
// debit row with the details of the Payment Desk (check, MFS
// transaction, POS card)
export type DueCollectionDebit =
    VoucherDebitLine;


// The modes of a Receipt Voucher but EMI (an EMI is agreed on the
// invoice, never on a later collection) and the ledger type of
// the accounts of each (owner 2026-12-01 : POS and Check too)
const MODES:
    PaymentMode[] =
    ['Cash', 'Bank', 'Check', 'MFS', 'POS'];

const MODE_LEDGER_TYPES:
    Record<string, string> =
{
    Cash:'Cash',
    Bank:'Bank',
    Check:'Bank',
    MFS:'MFS',
    POS:'POS'
};


function whole
(
    value:
        number
):
    number
{
    return Math.round(Number(value) || 0);
}


@Component
({
    selector:'app-due-collection-dialog',

    standalone:true,

    imports:
    [
        CommonModule,
        DropdownComponent,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        PaymentDeskComponent
    ],

    templateUrl:'./due-collection-dialog.html',

    styleUrl:'./due-collection-dialog.css'
})
export class DueCollectionDialogComponent
implements OnInit
{
    private readonly lookup = inject(AccountingLookupService);
    private readonly cdr = inject(ChangeDetectorRef);

    @Input({ required:true })
    target!:
        DueCollectionTarget;

    @Output()
    readonly collect =
        new EventEmitter<DueCollectionDebit[]>();

    // Credit Allowed was changed : the new amount, told right
    // before (collect)
    @Output()
    readonly credit =
        new EventEmitter<number>();

    @Output()
    readonly closed =
        new EventEmitter<void>();

    // The Receipt Date (owner 2026-12-10), yyyy-MM-dd : told right
    // before (collect). Today until another day is picked.
    @Output()
    readonly date =
        new EventEmitter<string>();

    readonly today =
        new Date();

    dateText =
        dateToText(new Date());

    get dateValue():
        Date
    {
        return textToDate(this.dateText) ?? this.today;
    }

    get minDate():
        Date | null
    {
        return textToDate(this.target?.InvoiceDate ?? '');
    }

    onDate(value: Date | null):
        void
    {
        this.dateText = value ? dateToText(value) : dateToText(new Date());
    }

    creditText =
        '';

    private ledgers:
        VoucherLedger[] = [];

    ledgersLoading =
        true;

    // Shown in the pop-up (a wrong amount, no account ...)
    error =
        '';

    rows:
        VoucherDebitLine[] = [];

    deskInput:
        VoucherDebitLine[] = [];

    mode:
        PaymentMode = 'Cash';

    ledgerCode =
        '';

    amountText =
        '';

    readonly modeItems =
        MODES.map(x => ({ label:x, value:x }));

    // The Payment Desk is a pop-up : Okay keeps the details, Close
    // leaves them as they were
    deskOpen =
        false;

    private deskBefore:
        VoucherDebitLine[] = [];


    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        this.creditText =
            this.target.CreditBox ? String(whole(this.target.CreditBox.Approved)) : '';

        this.amountText =
            this.due > 0 ? String(this.due) : '';

        this.lookup
            .getLedgers(true)
            .subscribe
            ({
                next:
                    ledgers =>
                    {
                        this.ledgers = ledgers ?? [];
                        this.ledgersLoading = false;

                        this.pickCash();
                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        this.ledgersLoading = false;
                        this.error = 'The money accounts could not be loaded. Close and try again.';
                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // The accounts : the invoice's own branch only
    //   Cash : the cash of that branch
    //   Bank / Check / MFS / POS : of that branch, or shared by
    //   every branch
    //===========================================================

    private ofBranch
    (
        ledger:
            VoucherLedger
    ):
        boolean
    {
        const mine =
            (this.target.BranchName ?? '').trim().toUpperCase();

        const its =
            (ledger.Branch ?? '').trim().toUpperCase();

        return ledger.LedgerType === 'Cash'
            ? its === mine
            : !ledger.BranchExclusive || its === mine;
    }

    // Cash : the branch's cash account is selected by itself (the
    // first one when the branch has more), owner 2026-12-02
    private pickCash():
        void
    {
        if (this.mode !== 'Cash' || this.ledgerCode)
        {
            return;
        }

        this.ledgerCode =
            this.ledgerItems[0]?.value ?? '';
    }

    get ledgerItems():
        { label: string; value: string }[]
    {
        const type =
            MODE_LEDGER_TYPES[this.mode] ?? '';

        return this.ledgers
            .filter(x =>
                x.LedgerType === type
                &&
                x.IsActive
                &&
                x.CollectionAccount
                &&
                this.ofBranch(x))
            .map(x => ({ label:x.LedgerName, value:x.LedgerCode }));
    }


    //===========================================================
    // Figures
    //===========================================================

    // all that is owed on the invoice
    get owed():
        number
    {
        return whole(this.target.Due);
    }

    get hasCredit():
        boolean
    {
        return !!this.target.CreditBox;
    }

    get creditApproved():
        number
    {
        return whole(this.target.CreditBox?.Approved ?? 0);
    }

    // Credit Allowed as typed (never more than what is owed)
    get creditNow():
        number
    {
        if (!this.hasCredit)
        {
            return 0;
        }

        const typed =
            Number(String(this.creditText ?? '').replace(/,/g, ''));

        return Math.min(this.owed, Math.max(0, whole(typed)));
    }

    get creditChanged():
        boolean
    {
        return this.hasCredit && this.creditNow !== this.creditApproved;
    }

    // What is collected now : what is owed less the credit. With
    // nothing but the credit left (and the box untouched) it is the
    // credit itself that is collected.
    get due():
        number
    {
        if (!this.hasCredit)
        {
            return this.owed;
        }

        const now =
            this.owed - this.creditNow;

        return now > 0 ? now : (this.creditChanged ? 0 : this.owed);
    }

    get collectingCredit():
        boolean
    {
        return this.hasCredit && !this.creditChanged && this.creditNow > 0 && this.owed - this.creditNow <= 0;
    }

    onCredit
    (
        value:
            any
    ):
        void
    {
        this.creditText = String(value ?? '');
        this.error = '';

        // the amounts were typed against the old due
        this.rows = [];
        this.deskInput = [];
        this.amountText = this.due > 0 ? String(this.due) : '';

        this.cdr.detectChanges();
    }

    // Credit only : nothing is received, the credit is saved
    get creditOnly():
        boolean
    {
        return this.creditChanged && this.rows.length === 0;
    }

    get total():
        number
    {
        return whole(this.rows.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0));
    }

    get remaining():
        number
    {
        return Math.max(0, this.due - this.total);
    }

    get allReady():
        boolean
    {
        return this.rows.every(x => isDebitRowReady(x));
    }

    get canCollect():
        boolean
    {
        return this.creditOnly
            || (this.rows.length > 0 && this.total > 0 && this.total <= this.due && this.allReady);
    }

    get footNote():
        string
    {
        if (this.creditOnly)
        {
            return this.due > 0
                ? `Credit Allowed Tk ${this.money(this.creditNow)} : Tk ${this.money(this.due)} is still to be received.`
                : `Credit Allowed Tk ${this.money(this.creditNow)} : nothing more is received now.`;
        }

        if (this.rows.length === 0)
        {
            return 'Add how the money is received.';
        }

        if (!this.allReady)
        {
            return 'Open the Payment Desk and verify the rows.';
        }

        return this.remaining > 0
            ? `Part payment : Tk ${this.money(this.remaining)} stays due.`
            : 'The full due is received.';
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


    //===========================================================
    // The payment rows
    //===========================================================

    onMode
    (
        value:
            any
    ):
        void
    {
        this.mode = (String(value ?? 'Cash') as PaymentMode);
        this.ledgerCode = '';

        this.pickCash();
        this.cdr.detectChanges();
    }

    onLedger
    (
        value:
            any
    ):
        void
    {
        this.ledgerCode = String(value ?? '');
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
    }

    addRow():
        void
    {
        this.error = '';

        const ledger =
            this.ledgers.find(x => x.LedgerCode === this.ledgerCode);

        if (!ledger)
        {
            this.error = 'Pick the account the money is received in.';
            return;
        }

        const typed =
            Number(this.amountText.replace(/,/g, ''));

        const amount =
            whole(typed);

        if (!(amount > 0) || amount !== typed)
        {
            this.error = 'Amount must be in whole taka and more than 0.';
            return;
        }

        if (amount > this.remaining)
        {
            this.error = `Only Tk ${this.money(this.remaining)} is left of the due.`;
            return;
        }

        const mode =
            this.mode;

        const percent =
            mode === 'MFS' ? Number(ledger.ChargePercent) || 0 : 0;

        const row: VoucherDebitLine =
        {
            ...emptyDebitLine(mode),
            LedgerType:ledger.LedgerType,
            SubGroupCode:ledger.SubGroupCode,
            SubGroupName:ledger.SubGroupName,
            LedgerCode:ledger.LedgerCode,
            LedgerName:ledger.LedgerName,
            AccountId:ledger.AccountId,
            Amount:amount,
            // MFS : the account's charge % (POS : the card's, on the
            // desk); the company bears it unless the desk says
            // otherwise
            ChargePercent:percent,
            ChargeAmount:whole(amount * percent / 100),
            ChargeBorneBy:mode === 'MFS' || mode === 'POS' ? 'Company' : ''
        };

        this.rows = [...this.rows, row];
        this.deskInput = this.rows.map(x => ({ ...x }));
        this.ledgerCode = '';

        this.pickCash();

        this.amountText = this.remaining > 0 ? String(this.remaining) : '';

        // a Check / MFS / POS row : its details, at once
        if (needsDetails(mode))
        {
            this.openDesk();
        }
        else
        {
            this.cdr.detectChanges();
        }
    }

    removeRow
    (
        index:
            number
    ):
        void
    {
        this.error = '';
        this.rows = this.rows.filter((_, i) => i !== index);
        this.deskInput = this.rows.map(x => ({ ...x }));
        this.amountText = this.remaining > 0 ? String(this.remaining) : '';
        this.cdr.detectChanges();
    }

    needsDesk
    (
        row:
            VoucherDebitLine
    ):
        boolean
    {
        return needsDetails(row.Mode);
    }

    rowState
    (
        row:
            VoucherDebitLine
    ):
        string
    {
        if (!needsDetails(row.Mode))
        {
            return 'Ready';
        }

        if (isDebitRowReady(row))
        {
            return 'Verified';
        }

        return debitDetailIssue(row) ? 'Details needed' : 'Ready to verify';
    }


    //===========================================================
    // Payment Desk (the details of the MFS rows)
    //===========================================================

    get deskDetailCount():
        number
    {
        return this.rows.filter(x => needsDetails(x.Mode)).length;
    }

    get deskVerified():
        number
    {
        return this.rows.filter(x => needsDetails(x.Mode) && isDebitRowReady(x)).length;
    }

    openDesk():
        void
    {
        this.deskBefore = this.rows.map(x => ({ ...x }));
        this.deskInput = this.rows.map(x => ({ ...x }));
        this.deskOpen = true;
        this.cdr.detectChanges();
    }

    okDesk():
        void
    {
        this.deskOpen = false;
        this.cdr.detectChanges();
    }

    closeDesk():
        void
    {
        this.rows = this.deskBefore.map(x => ({ ...x }));
        this.deskInput = this.rows.map(x => ({ ...x }));
        this.deskOpen = false;
        this.cdr.detectChanges();
    }

    // The details typed on the desk (mode, account, amount stay)
    onDeskChange
    (
        lines:
            VoucherDebitLine[]
    ):
        void
    {
        this.rows = (lines ?? []).map(x => ({ ...x }));
        this.cdr.detectChanges();
    }

    onDeskValidChange
    (
        _value:
            boolean
    ):
        void
    {
        this.cdr.detectChanges();
    }


    //===========================================================
    // Collect / Close
    //===========================================================

    onCollect():
        void
    {
        if (!this.canCollect)
        {
            this.error = this.footNote;
            return;
        }

        if (this.creditChanged)
        {
            this.credit.emit(this.creditNow);
        }

        this.date.emit(this.dateText);

        // the rows as the Payment Desk left them (every detail)
        this.collect.emit(
            this.rows.map(x => ({
                ...x,
                Amount:whole(x.Amount),
                // never set by a receipt being made
                CheckStatus:'',
                ClearedVoucherNo:''
            })));
    }

    onClose():
        void
    {
        this.closed.emit();
    }
}
