//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    Input,
    Output,
    EventEmitter,
    ChangeDetectorRef,
    DestroyRef,
    inject
}
from '@angular/core';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import
{
    CommonModule
}
from '@angular/common';

import
{
    HttpClient,
    HttpParams
}
from '@angular/common/http';

import
{
    environment
}
from '../../../../environments/environment';

import
{
    FormsModule
}
from '@angular/forms';

//===============================================================
// Shared Controls
//===============================================================

import
{
    TextboxComponent
}
from '../../controls/textbox/textbox';

import
{
    DropdownComponent
}
from '../../controls/dropdown/dropdown';

import
{
    SearchDropdownComponent
}
from '../../controls/search-dropdown/search-dropdown';

import
{
    DatepickerComponent
}
from '../../controls/datepicker/datepicker';

import
{
    FormModalComponent
}
from '../../utilities/form-modal/form-modal';

//===============================================================
// Accounting
//===============================================================

import
{
    AccountingLookupService
}
from '../accounting-lookup.service';

import
{
    CheckBooksService
}
from '../../../../features/settings/account-settings/services/check-books.service';

import
{
    AvailableCheckLeaves
}
from '../../../../features/settings/account-settings/models/check-books.model';

import
{
    VoucherLedger,
    CHARGE_EXPENSE_LEDGERS,
    roundMoney,
    formatMoney,
    parseMoney,
    toIsoDate,
    fromIsoDate
}
from '../accounting.models';

import
{
    TransferSide,
    TransferAccountType,
    TransferLine,
    TransferEntryData,
    TRANSFER_ACCOUNT_TYPES,
    emptyTransferEntry,
    transferTypeText
}
from './transfer-entry.models';


interface SelectItem
{
    label:
        string;

    value:
        string;
}

// Entry card of one side (From / To)
interface SideDraft
{
    type:
        TransferAccountType | '';

    subGroup:
        string;

    ledger:
        string;

    amountText:
        string;

    notes:
        string;

    subGroupItems:
        SelectItem[];

    ledgerItems:
        SelectItem[];

    error:
        string;

    // The user typed an amount (To : stop following the balance)
    touched:
        boolean;
}

function emptyDraft():
    SideDraft
{
    return {
        type:'',
        subGroup:'',
        ledger:'',
        amountText:'',
        notes:'',
        subGroupItems:[],
        ledgerItems:[],
        error:'',
        touched:false
    };
}

// Charge row added by the system (company pays)
export interface TransferChargeRow
{
    LedgerCode:
        string;

    LedgerName:
        string;

    Subtitle:
        string;

    Amount:
        number;
}


//===============================================================
// Component
//
// Transfer Entry (Fund Transfer)
//
//   LEFT
//     1. Voucher Information : Voucher No, Voucher Date, Transfer
//        Type (Cash → Bank …)
//     2. Transfer From (CREDIT, entered first) : Account Type →
//        Sub-Group → Account, Amount, Short Notes;
//          Bank : Method (Bank Transfer / Cheque) + Reference or
//                 Cheque No / Date, Charge
//          MFS  : Transaction ID, Charge
//     3. Transfer To (DEBIT) : Account Type → Sub-Group → Account
//        (any branch), Amount (= balance), Short Notes
//   RIGHT
//     Detail Narration (required), Transaction Summary (debits
//     first : To, charge expense | From, charge)
//
// Rules (as RV / PV) :
//   • 2+ From → one To for the balance; 1 From → several To
//   • once a To row exists the From side is locked
//   • [multiMode] OFF : one From and one To
//   • From : our branch's cash; bank / MFS shared or ours
//   • an account is never on both sides
//===============================================================

@Component(
{
    selector:'app-transfer-entry',

    standalone:true,

    imports:
    [
        CommonModule,
        FormsModule,
        TextboxComponent,
        DropdownComponent,
        SearchDropdownComponent,
        DatepickerComponent,
        FormModalComponent
    ],

    templateUrl:'./transfer-entry.html',

    styleUrls:
    [
        '../voucher-master-data/voucher-master-data.css',
        './transfer-entry.css'
    ]
})

export class TransferEntryComponent
implements OnInit
{
    //===========================================================
    // Injection
    //===========================================================

    private readonly lookup =
        inject(AccountingLookupService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);


    //===========================================================
    // Inputs
    //===========================================================

    @Input()
    readonly:
        boolean =
        false;

    // Switch "Multi Mode Fund Transfer" (OFF : one From, one To)
    @Input()
    multiMode:
        boolean =
        false;

    // Setting "Max Lines" (0 = no limit)
    @Input()
    maxLines:
        number =
        0;

    @Input()
    minDate:
        Date | null =
        null;

    @Input()
    maxDate:
        Date | null =
        null;

    @Input()
    voucherNo:
        string =
        '';

    // Login branch : decides which From accounts are offered
    @Input()
    set branchName
    (
        value:
            string
    )
    {
        this._branchName =
            (value ?? '').trim();

        this.buildSubGroupItems(this.from);

        this.buildSubGroupItems(this.to);
    }

    get branchName():
        string
    {
        return this._branchName;
    }

    private _branchName:
        string =
        '';

    @Input()
    set value
    (
        data:
            TransferEntryData | null
    )
    {
        if
        (
            !data
        )
        {
            return;
        }

        this.data =
        {
            ...data,

            Lines:
                (data.Lines ?? []).map
                (
                    line =>
                    ({
                        ...line
                    })
                )
        };

        this.voucherDateValue =
            fromIsoDate(
                this.data.VoucherDate
            );

        this.resetFromDraft();

        this.resetDraft(this.to);

        this.buildSubGroupItems(this.from);

        this.buildSubGroupItems(this.to);

        this.followBalance();

        this.emitAll(false);
    }


    //===========================================================
    // Outputs
    //===========================================================

    @Output()
    valueChange =
        new EventEmitter<TransferEntryData>();

    // Transfer amount (To total)
    @Output()
    totalChange =
        new EventEmitter<number>();

    @Output()
    validChange =
        new EventEmitter<boolean>();


    //===========================================================
    // Data
    //===========================================================

    data:
        TransferEntryData =
        emptyTransferEntry(
            toIsoDate(new Date())
        );

    voucherDateValue:
        Date | null =
        new Date();

    loading:
        boolean =
        false;

    lookupError:
        string =
        '';

    readonly typeItems:
        SelectItem[] =
        TRANSFER_ACCOUNT_TYPES.map
        (
            type =>
            ({
                label:type,
                value:type
            })
        );

    readonly methodItems:
        SelectItem[] =
    [
        { label:'Bank Transfer', value:'Bank Transfer' },
        { label:'Cheque', value:'Cheque' }
    ];

    from:
        SideDraft =
        emptyDraft();

    to:
        SideDraft =
        emptyDraft();

    // From card extras
    fromMethod:
        string =
        'Bank Transfer';

    fromReference:
        string =
        '';

    fromCheckNo:
        string =
        '';

    fromCheckDate:
        Date | null =
        null;

    fromChargeText:
        string =
        '';


    //===========================================================
    // Check Books (2026-11-15) : a cheque from a bank account
    // that has a check book takes its number from the unused
    // leaves (the next one is filled in; another can be picked
    // when the switch allows it). Accounts without a book keep
    // the free Cheque No box.
    //===========================================================

    private readonly checkBooks =
        inject(CheckBooksService);

    leafInfo:
        Record<number, AvailableCheckLeaves> = {};

    private get fromAccountId(): number
    {
        if (this.from.type !== 'Bank' || !this.from.ledger)
        {
            return 0;
        }

        const ledger =
            this.candidates(this.from).find(item => item.LedgerCode === this.from.ledger);

        return ledger?.AccountId ?? 0;
    }

    // The bank account whose leaves are shown : the From card's,
    // or the From row being edited in the popup
    private get leafAccountId(): number
    {
        if (this.editLine)
        {
            return this.editLine.AccountType === 'Bank' ? this.editLine.AccountId : 0;
        }

        return this.fromAccountId;
    }

    get fromLeafInfo(): AvailableCheckLeaves | null
    {
        const id = this.leafAccountId;

        return id ? this.leafInfo[id] ?? null : null;
    }

    get fromUsesCheckBook(): boolean
    {
        return this.fromMethod === 'Cheque' && !!this.fromLeafInfo?.HasBooks;
    }

    get fromLeafItems(): { label: string; value: string }[]
    {
        const info =
            this.fromLeafInfo;

        if (!info)
        {
            return [];
        }

        const id =
            this.leafAccountId;

        // cheques already on this transfer's From rows (not the
        // row being edited)
        const taken =
            new Set(
                (this.data?.Lines ?? [])
                    .filter(l => l.Side === 'From' && l !== this.editLine && l.AccountId === id && l.CheckNo)
                    .map(l => l.CheckNo.toUpperCase()));

        const items =
            info.Leaves
                .filter(l => !taken.has(l.CheckNo.toUpperCase()))
                .map(l => ({ label:`${l.CheckNo}  (${l.BookCode})`, value:l.CheckNo }));

        if (this.fromCheckNo && !items.some(i => i.value.toUpperCase() === this.fromCheckNo.toUpperCase()))
        {
            items.unshift({ label:`${this.fromCheckNo}  (this voucher)`, value:this.fromCheckNo });
        }

        return items;
    }

    get fromLeafHint(): string
    {
        const info =
            this.fromLeafInfo;

        if (!info)
        {
            return '';
        }

        if (info.UnusedLeaves === 0)
        {
            return 'No unused leaf left : add the next check book (Settings > Account Settings > Check Books).';
        }

        const left =
            `${info.UnusedLeaves} unused leaf(s) left`;

        return info.LowLeaf
            ? `${left} : below the warning level (${info.LowLeafThreshold}).`
            : `${left}.${info.AllowChooseLeaf ? '' : ' The next leaf is used (choosing another is off).'}`;
    }

    // Cheque on a bank From : load its leaves, fill the next one
    private refreshFromLeaves():
        void
    {
        if (this.fromMethod !== 'Cheque')
        {
            return;
        }

        const id =
            this.leafAccountId;

        if (!id)
        {
            return;
        }

        const fill =
            () =>
            {
                if (this.fromLeafInfo?.HasBooks && !this.fromCheckNo.trim())
                {
                    this.fromCheckNo = this.fromLeafItems[0]?.value ?? '';
                }

                this.cdr.detectChanges();
            };

        if (this.leafInfo[id])
        {
            fill();
            return;
        }

        this.checkBooks
            .getAvailableLeaves(id, 100)
            .subscribe(
            {
                next:info =>
                {
                    this.leafInfo = { ...this.leafInfo, [id]:info };
                    fill();
                },
                error:() =>
                {
                    // no leaf list : the free Cheque No box stays
                }
            });
    }

    onCheckLeaf(value: any):
        void
    {
        this.fromCheckNo =
            String(value ?? '').trim();

        this.from.error =
            '';
    }


    //===========================================================
    // Details popup (2026-11-15)
    //
    // The From card keeps only what every transfer needs; the
    // rest opens in a popup :
    //   Cheque        : Add opens "Cheque Details" (Cheque No from
    //                   the check book, Cheque Date, Charge, Short
    //                   Notes); its Add Row adds the row
    //   Bank Transfer : the "Charge / Notes" link opens the same
    //   / MFS           popup without the cheque fields
    //   A From row    : click it in Transaction Summary to change
    //                   its cheque / reference / charge / notes
    //                   (while no Transfer To row exists)
    //===========================================================

    popupOpen:
        boolean =
        false;

    // The From row being edited ('' = adding a new row)
    editLine:
        TransferLine | null =
        null;

    editNotes:
        string =
        '';

    // The From card's extras while a row is edited
    private stash:
        { method:string; reference:string; checkNo:string; checkDate:Date | null; chargeText:string } | null =
        null;

    // Bank + Cheque : Add goes through the popup
    get fromNeedsPopup():
        boolean
    {
        return this.from.type === 'Bank'
            &&
            this.fromMethod === 'Cheque';
    }

    // Cheque / Bank Transfer / MFS / Cash of the popup's row
    get popupMethod():
        string
    {
        const type =
            this.editLine
                ? this.editLine.AccountType
                : this.from.type;

        return type === 'Bank'
            ? this.fromMethod
            : type;
    }

    get popupTitle():
        string
    {
        return this.popupMethod === 'Cheque'
            ? 'Cheque Details'
            : 'Charge & Notes';
    }

    get popupSubtitle():
        string
    {
        if
        (
            this.editLine
        )
        {
            return `${this.editLine.LedgerName} · ${this.money(this.editLine.Amount)}`;
        }

        const ledger =
            this.candidates(this.from).find(item => item.LedgerCode === this.from.ledger);

        const amount =
            roundMoney(parseMoney(this.from.amountText));

        return [ledger?.LedgerName ?? '', amount > 0 ? this.money(amount) : '']
            .filter(part => !!part)
            .join(' · ');
    }

    get popupNotes():
        string
    {
        return this.editLine
            ? this.editNotes
            : this.from.notes;
    }

    get popupHasCharge():
        boolean
    {
        const type =
            this.editLine
                ? this.editLine.AccountType
                : this.from.type;

        return type === 'Bank'
            ||
            type === 'MFS';
    }

    // Reference / Transaction ID sit on the From card when adding;
    // in the popup only when a row is edited
    get popupShowsReference():
        boolean
    {
        return !!this.editLine
            &&
            (this.popupMethod === 'Bank Transfer' || this.popupMethod === 'MFS');
    }

    // The link under the From card : what is set so far
    get extrasText():
        string
    {
        const parts:
            string[] =
            [];

        const charge =
            roundMoney(parseMoney(this.fromChargeText));

        if
        (
            charge > 0
        )
        {
            parts.push(`Charge ${this.money(charge)}`);
        }

        if
        (
            this.from.notes.trim()
        )
        {
            parts.push('Notes');
        }

        return parts.length
            ? parts.join(' · ')
            : 'Charge / Notes';
    }

    get extrasSet():
        boolean
    {
        return roundMoney(parseMoney(this.fromChargeText)) > 0
            ||
            !!this.from.notes.trim();
    }

    canEditRow
    (
        line:
            TransferLine
    ):
        boolean
    {
        return !this.readonly
            &&
            line.Side === 'From';
    }

    private openPopup():
        void
    {
        this.from.error =
            '';

        if
        (
            this.popupMethod === 'Cheque'
            &&
            !this.fromCheckDate
        )
        {
            this.fromCheckDate =
                this.voucherDateValue ?? new Date();
        }

        this.popupOpen =
            true;

        this.refreshFromLeaves();
    }

    // "Charge / Notes" link of the From card
    openExtras():
        void
    {
        if
        (
            !this.canAddFrom
        )
        {
            return;
        }

        this.openPopup();
    }

    // A From row clicked in Transaction Summary
    editRow
    (
        line:
            TransferLine
    ):
        void
    {
        if
        (
            !this.canEditRow(line)
        )
        {
            return;
        }

        this.stash =
        {
            method:this.fromMethod,
            reference:this.fromReference,
            checkNo:this.fromCheckNo,
            checkDate:this.fromCheckDate,
            chargeText:this.fromChargeText
        };

        this.editLine =
            line;

        if
        (
            line.AccountType === 'Bank'
        )
        {
            this.fromMethod =
                line.Method === 'Cheque'
                    ? 'Cheque'
                    : 'Bank Transfer';
        }

        this.fromReference =
            line.Reference;

        this.fromCheckNo =
            line.CheckNo;

        this.fromCheckDate =
            line.CheckDate
                ? fromIsoDate(line.CheckDate)
                : null;

        this.fromChargeText =
            line.ChargeAmount > 0
                ? String(line.ChargeAmount)
                : '';

        this.editNotes =
            line.ShortNotes;

        this.openPopup();
    }

    onPopupNotes
    (
        value:
            string | number
    ):
        void
    {
        if
        (
            this.editLine
        )
        {
            this.editNotes =
                String(value ?? '');
        }
        else
        {
            this.from.notes =
                String(value ?? '');
        }

        this.from.error =
            '';
    }

    // Add Row / Update Row
    onPopupSave():
        void
    {
        if
        (
            this.editLine
        )
        {
            this.saveEdit();
        }
        else
        {
            this.add('From');
        }
    }

    // Cancel / X / Esc : nothing is added or changed
    closePopup():
        void
    {
        this.popupOpen =
            false;

        this.from.error =
            '';

        if
        (
            this.editLine
        )
        {
            this.editLine =
                null;

            if
            (
                this.stash
            )
            {
                this.fromMethod = this.stash.method;
                this.fromReference = this.stash.reference;
                this.fromCheckNo = this.stash.checkNo;
                this.fromCheckDate = this.stash.checkDate;
                this.fromChargeText = this.stash.chargeText;
            }

            this.stash =
                null;

            // the draft's leaf went to the edited row : take the next
            if
            (
                this.fromCheckNo
                &&
                this.data.Lines.some(l => l.Side === 'From' && l.CheckNo.toUpperCase() === this.fromCheckNo.toUpperCase())
            )
            {
                this.fromCheckNo =
                    '';

                this.refreshFromLeaves();
            }
        }
    }

    private saveEdit():
        void
    {
        const line =
            this.editLine;

        if
        (
            !line
        )
        {
            return;
        }

        const copy:
            TransferLine =
        {
            ...line,
            ShortNotes:this.editNotes.trim(),
            Method:'',
            Reference:'',
            CheckNo:'',
            CheckDate:'',
            ChargeAmount:0
        };

        const issue =
            this.applyFromExtras(copy);

        if
        (
            issue
        )
        {
            this.from.error =
                issue;

            return;
        }

        this.data.Lines =
            this.data.Lines.map
            (
                item =>
                    item === line ? copy : item
            );

        this.closePopup();

        this.followBalance();

        this.emitAll();
    }


    //===========================================================
    // Look-ups
    //===========================================================

    private ledgers:
        VoucherLedger[] =
        [];


    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        if
        (
            !this.data.VoucherDate
        )
        {
            this.data.VoucherDate =
                toIsoDate(
                    new Date()
                );

            this.voucherDateValue =
                new Date();
        }

        this.loading =
            true;

        this.lookup
            .getLedgers(true)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    (ledgers: VoucherLedger[]): void =>
                    {
                        this.ledgersAll =
                            ledgers;

                        this.ledgers =
                            ledgers.filter
                            (
                                ledger =>
                                    ledger.IsActive
                                    &&
                                    (TRANSFER_ACCOUNT_TYPES as string[]).includes(ledger.LedgerType)
                            );

                        this.loading =
                            false;

                        this.buildSubGroupItems(this.from);

                        this.buildSubGroupItems(this.to);

                        this.cdr.markForCheck();
                    },

                error:
                    (): void =>
                    {
                        this.lookupError =
                            'Failed to load the accounts.';

                        this.loading =
                            false;

                        this.cdr.markForCheck();
                    }
            });

        this.emitAll(false);
    }


    //===========================================================
    // Totals / rules
    //===========================================================

    get fromLines():
        TransferLine[]
    {
        return this.data.Lines.filter(line => line.Side === 'From');
    }

    get toLines():
        TransferLine[]
    {
        return this.data.Lines.filter(line => line.Side === 'To');
    }

    private sum
    (
        values:
            number[]
    ):
        number
    {
        return roundMoney(
            values.reduce((total, value) => total + (Number(value) || 0), 0)
        );
    }

    get totalFrom():
        number
    {
        return this.sum(this.fromLines.map(line => line.Amount));
    }

    get totalTo():
        number
    {
        return this.sum(this.toLines.map(line => line.Amount));
    }

    get totalCharges():
        number
    {
        return this.sum(this.fromLines.map(line => line.ChargeAmount));
    }

    // Left to send To
    get balance():
        number
    {
        return roundMoney(
            this.totalFrom - this.totalTo
        );
    }

    // Grid totals (charges on both sides)
    get gridDebit():
        number
    {
        return roundMoney(this.totalTo + this.totalCharges);
    }

    get gridCredit():
        number
    {
        return roundMoney(this.totalFrom + this.totalCharges);
    }

    get lineCount():
        number
    {
        return this.data.Lines.length;
    }

    get linesLeft():
        number
    {
        return this.maxLines > 0
            ? Math.max(this.maxLines - this.lineCount, 0)
            : Number.POSITIVE_INFINITY;
    }

    get atMaxLines():
        boolean
    {
        return this.linesLeft === 0;
    }

    get transferType():
        string
    {
        return transferTypeText(this.data.Lines)
            ||
            '—';
    }

    //-----------------------------------------------------------
    // From card
    //
    // Owner 2026-12-02 : the destination is entered first. The To
    // rows are added, then the From rows pay for them. The journal
    // rule stays : one To and one From, several To and one From,
    // or one To and several From; never several on both sides.
    //-----------------------------------------------------------

    // Still to be paid by the From rows
    get pending():
        number
    {
        return roundMoney(
            this.totalTo - this.totalFrom
        );
    }

    get canAddFrom():
        boolean
    {
        return !this.readonly
            &&
            this.toLines.length > 0
            &&
            this.pending > 0
            &&
            !(
                this.toLines.length >= 2
                &&
                this.fromLines.length >= 1
            )
            &&
            (this.multiMode || this.fromLines.length === 0)
            &&
            this.linesLeft >= 1;
    }

    // Several To rows, one From allowed or the last line : the
    // From row pays the whole amount left
    get fromAmountLocked():
        boolean
    {
        return this.toLines.length >= 2
            ||
            !this.multiMode
            ||
            this.linesLeft === 1;
    }

    get fromHint():
        string
    {
        if
        (
            this.toLines.length === 0
        )
        {
            return 'Add Transfer To first.';
        }

        if
        (
            this.pending <= 0
        )
        {
            return 'Balanced.';
        }

        if
        (
            this.atMaxLines
        )
        {
            return `Max lines reached : ${this.money(this.pending)} still pending.`;
        }

        if
        (
            this.fromAmountLocked
        )
        {
            return `One From account for the full ${this.money(this.pending)}.`;
        }

        return `${this.money(this.pending)} left to transfer.`;
    }

    get fromHintWarn():
        boolean
    {
        return this.toLines.length > 0
            &&
            (
                this.atMaxLines
                ||
                this.linesLeft === 1
            );
    }

    //-----------------------------------------------------------
    // To card
    //-----------------------------------------------------------

    //-----------------------------------------------------------
    // Petty Cash chosen in Transfer To (owner 2026-12-02) : its
    // limit (the most cash it may hold) is shown, and the amount
    // is filled with the room left (still editable)
    //-----------------------------------------------------------

    private readonly http =
        inject(HttpClient);

    toPetty:
        { limit:number; balance:number; room:number } | null =
        null;

    private toPettyFor =
        '';

    // Current balance of the account chosen on each side (owner
    // 2026-12-02) : shown on a fixed strip under the card
    private sideInfo:
        Record<TransferSide, { code:string; balance:number } | null> =
        {
            From:null,
            To:null
        };

    // null = no account chosen (or not loaded yet)
    balanceOf
    (
        side:
            TransferSide
    ):
        number | null
    {
        const info =
            this.sideInfo[side];

        const code =
            this.draftOf(side).ledger;

        return info && code && info.code === code
            ? info.balance
            : null;
    }

    // The Petty Cash figures, only while that account is chosen
    get toPettyShown():
        { limit:number; balance:number; room:number } | null
    {
        return this.toPetty
            &&
            this.to.ledger
            &&
            this.toPettyFor === this.to.ledger
                ? this.toPetty
                : null;
    }

    private loadInfo
    (
        side:
            TransferSide
    ):
        void
    {
        const draft =
            this.draftOf(side);

        const code =
            draft.ledger;

        this.sideInfo[side] =
            null;

        if
        (
            side === 'To'
        )
        {
            this.toPettyFor =
                code;

            this.toPetty =
                null;
        }

        if
        (
            !code
            ||
            this.readonly
        )
        {
            return;
        }

        this.http
            .get<any>(
                `${environment.apiUrl}/accounts-finance/voucher-management/fund-transfer/petty-cash`,
                {
                    params:new HttpParams().set('ledgerCode', code)
                }
            )
            .subscribe
            ({
                next:
                    x =>
                    {
                        // a newer pick wins
                        if
                        (
                            draft.ledger !== code
                        )
                        {
                            return;
                        }

                        this.sideInfo[side] =
                        {
                            code,
                            balance:Number(x?.balance ?? x?.Balance ?? 0) || 0
                        };

                        if
                        (
                            side === 'To'
                            &&
                            (x?.isPettyCash ?? x?.IsPettyCash)
                        )
                        {
                            this.toPetty =
                            {
                                limit:Number(x?.limit ?? x?.Limit ?? 0) || 0,
                                balance:Number(x?.balance ?? x?.Balance ?? 0) || 0,
                                room:Number(x?.room ?? x?.Room ?? 0) || 0
                            };

                            // the amount : the room left, until the
                            // user types one
                            if
                            (
                                this.toPetty.limit > 0
                                &&
                                !this.to.touched
                            )
                            {
                                this.to.amountText =
                                    this.toPetty.room > 0
                                        ? Math.round(this.toPetty.room).toLocaleString('en-US')
                                        : '';
                            }
                        }

                        this.cdr.markForCheck();

                        this.cdr.detectChanges();
                    },

                error:
                    () =>
                    {
                        // the server still checks the limit on Post
                    }
            });
    }

    get toAmountReadonly():
        boolean
    {
        return false;
    }

    takaText
    (
        value:
            number
    ):
        string
    {
        return `Tk ${Math.round(Number(value) || 0).toLocaleString('en-IN')}`;
    }

    // To rows first; the last free line is kept for the From row
    get canAddTo():
        boolean
    {
        return !this.readonly
            &&
            this.fromLines.length === 0
            &&
            (this.multiMode || this.toLines.length === 0)
            &&
            this.linesLeft >= 2;
    }

    get canPickTo():
        boolean
    {
        return this.canAddTo;
    }

    get toHint():
        string
    {
        if
        (
            this.fromLines.length > 0
        )
        {
            return 'Transfer From rows exist : To is locked.';
        }

        if
        (
            !this.multiMode
            &&
            this.toLines.length > 0
        )
        {
            return 'One To account (Multi Mode is OFF).';
        }

        if
        (
            this.maxLines > 0
            &&
            this.linesLeft < 2
        )
        {
            return `Max ${this.maxLines} lines : last line kept for Transfer From.`;
        }

        return this.toLines.length === 0
            ? 'Choose the destination first, then Transfer From.'
            : 'Add another To account, or go to Transfer From.';
    }

    get toHintWarn():
        boolean
    {
        return this.maxLines > 0
            &&
            this.linesLeft < 2
            &&
            this.fromLines.length === 0;
    }

    // From rows : always removable; To rows : while no From row
    canRemove
    (
        line:
            TransferLine
    ):
        boolean
    {
        return !this.readonly
            &&
            (
                line.Side === 'From'
                ||
                this.fromLines.length === 0
            );
    }

    get validationMessage():
        string
    {
        if
        (
            !this.data.VoucherDate
        )
        {
            return 'Voucher Date is required.';
        }

        if
        (
            this.fromLines.length === 0
            ||
            this.toLines.length === 0
        )
        {
            return 'Add a Transfer From and a Transfer To account.';
        }

        if
        (
            this.balance !== 0
        )
        {
            return `Balance remaining ${this.money(this.pending)} : From and To must be equal.`;
        }

        if
        (
            !(this.data.Narration ?? '').trim()
        )
        {
            return 'Detail Narration is required.';
        }

        return '';
    }

    get isValid():
        boolean
    {
        return !this.validationMessage;
    }

    money
    (
        value:
            number
    ):
        string
    {
        return formatMoney(
            value
        );
    }


    //===========================================================
    // Voucher Information
    //===========================================================

    onDateChange
    (
        value:
            Date | null
    ):
        void
    {
        this.voucherDateValue =
            value;

        this.data.VoucherDate =
            value
                ? toIsoDate(value)
                : '';

        this.emitAll();
    }

    onNarrationChange
    (
        value:
            string | number
    ):
        void
    {
        this.data.Narration =
            String(value ?? '');

        this.emitAll();
    }


    //===========================================================
    // Account Type → Sub-Group → Account
    //===========================================================

    private draftOf
    (
        side:
            TransferSide
    ):
        SideDraft
    {
        return side === 'From'
            ? this.from
            : this.to;
    }

    // From : our branch's cash; bank / MFS shared or ours.
    // To : any branch. Never an account already in the transfer.
    private candidates
    (
        draft:
            SideDraft
    ):
        VoucherLedger[]
    {
        if
        (
            !draft.type
        )
        {
            return [];
        }

        const branch =
            this.branchName.toUpperCase();

        const used =
            new Set(
                this.data.Lines.map(line => line.LedgerCode.toUpperCase())
            );

        return this.ledgers.filter
        (
            ledger =>
            {
                if
                (
                    ledger.LedgerType !== draft.type
                    ||
                    used.has(ledger.LedgerCode.toUpperCase())
                )
                {
                    return false;
                }

                if
                (
                    draft !== this.from
                )
                {
                    return true;
                }

                const own =
                    (ledger.Branch ?? '').trim().toUpperCase() === branch;

                return ledger.LedgerType === 'Cash'
                    ? own
                    : !ledger.BranchExclusive || own;
            }
        );
    }

    private buildSubGroupItems
    (
        draft:
            SideDraft
    ):
        void
    {
        const seen =
            new Map<string, string>();

        for
        (
            const ledger of this.candidates(draft)
        )
        {
            if
            (
                !seen.has(ledger.SubGroupCode)
            )
            {
                seen.set(
                    ledger.SubGroupCode,
                    ledger.SubGroupName
                );
            }
        }

        draft.subGroupItems =
            [...seen.entries()]
                .sort((a, b) => a[0].localeCompare(b[0]))
                .map
                (
                    ([code, name]) =>
                    ({
                        label:name ? `${code} - ${name}` : code,
                        value:code
                    })
                );

        if
        (
            draft.subGroupItems.length === 1
        )
        {
            draft.subGroup =
                draft.subGroupItems[0].value;
        }
        else if
        (
            !draft.subGroupItems.some(item => item.value === draft.subGroup)
        )
        {
            draft.subGroup =
                '';
        }

        this.buildLedgerItems(draft);

        this.cdr.markForCheck();
    }

    private buildLedgerItems
    (
        draft:
            SideDraft
    ):
        void
    {
        const branch =
            this.branchName.toUpperCase();

        draft.ledgerItems =
            this.candidates(draft)
                .filter(ledger => ledger.SubGroupCode === draft.subGroup)
                .map
                (
                    ledger =>
                    {
                        // Another branch's account : show its branch
                        const other =
                            ledger.Branch
                            &&
                            ledger.Branch.trim().toUpperCase() !== branch;

                        return {
                            label:`${ledger.LedgerCode} - ${ledger.LedgerName}${other ? ` · ${ledger.Branch}` : ''}`,
                            value:ledger.LedgerCode
                        };
                    }
                )
                .sort((a, b) => a.label.localeCompare(b.label));

        if
        (
            !draft.ledgerItems.some(item => item.value === draft.ledger)
        )
        {
            draft.ledger =
                '';
        }
    }

    onTypeChange
    (
        side:
            TransferSide,
        value:
            any
    ):
        void
    {
        const draft =
            this.draftOf(side);

        draft.type =
            (TRANSFER_ACCOUNT_TYPES as string[]).includes(value)
                ? value as TransferAccountType
                : '';

        draft.subGroup =
            '';

        draft.ledger =
            '';

        draft.error =
            '';

        this.buildSubGroupItems(draft);
    }

    // Clear button of a card (owner 2026-12-02) : empties what was
    // chosen in that card before Add; the rows already added stay
    clearSide
    (
        side:
            TransferSide
    ):
        void
    {
        this.onTypeChange(side, '');

        this.sideInfo[side] =
            null;

        if
        (
            side === 'From'
        )
        {
            this.resetFromDraft();

            this.refreshFromLeaves();
        }
        else
        {
            this.resetDraft(this.to);

            this.toPetty =
                null;

            this.toPettyFor =
                '';
        }

        // the From amount goes back to the amount left
        this.followBalance();
    }

    onSubGroupChange
    (
        side:
            TransferSide,
        value:
            any
    ):
        void
    {
        const draft =
            this.draftOf(side);

        draft.subGroup =
            String(value ?? '');

        draft.ledger =
            '';

        draft.error =
            '';

        this.buildLedgerItems(draft);
    }

    onLedgerChange
    (
        side:
            TransferSide,
        value:
            any
    ):
        void
    {
        const draft =
            this.draftOf(side);

        draft.ledger =
            String(value ?? '');

        draft.error =
            '';

        if
        (
            side === 'To'
        )
        {
            this.loadInfo('To');
        }
        else
        {
            // another bank : its own leaves
            this.fromCheckNo = '';

            this.refreshFromLeaves();

            this.loadInfo('From');
        }
    }

    onAmountText
    (
        side:
            TransferSide,
        value:
            string | number
    ):
        void
    {
        const draft =
            this.draftOf(side);

        draft.amountText =
            String(value ?? '');

        draft.touched =
            true;

        draft.error =
            '';
    }

    onNotes
    (
        side:
            TransferSide,
        value:
            string | number
    ):
        void
    {
        this.draftOf(side).notes =
            String(value ?? '');
    }

    //-----------------------------------------------------------
    // From extras
    //-----------------------------------------------------------

    onMethodChange
    (
        value:
            any
    ):
        void
    {
        this.fromMethod =
            value === 'Cheque'
                ? 'Cheque'
                : 'Bank Transfer';

        this.from.error =
            '';

        this.refreshFromLeaves();
    }

    onReference
    (
        value:
            string | number
    ):
        void
    {
        this.fromReference =
            String(value ?? '');

        this.from.error =
            '';
    }

    onCheckNo
    (
        value:
            string | number
    ):
        void
    {
        this.fromCheckNo =
            String(value ?? '');

        this.from.error =
            '';
    }

    onCheckDate
    (
        value:
            Date | null
    ):
        void
    {
        this.fromCheckDate =
            value;

        this.from.error =
            '';
    }

    onChargeText
    (
        value:
            string | number
    ):
        void
    {
        this.fromChargeText =
            String(value ?? '');

        this.from.error =
            '';
    }

    // From amount follows the amount left until the user types one
    private followBalance():
        void
    {
        if
        (
            this.toLines.length === 0
        )
        {
            return;
        }

        if
        (
            this.fromAmountLocked
            ||
            !this.from.touched
        )
        {
            this.from.amountText =
                this.pending > 0
                    ? Math.round(this.pending).toLocaleString('en-US')
                    : '';

            this.from.touched =
                false;
        }
    }

    private resetDraft
    (
        draft:
            SideDraft
    ):
        void
    {
        draft.ledger =
            '';

        draft.amountText =
            '';

        draft.notes =
            '';

        draft.error =
            '';

        draft.touched =
            false;
    }

    private resetFromDraft():
        void
    {
        this.resetDraft(this.from);

        this.popupOpen =
            false;

        this.editLine =
            null;

        this.stash =
            null;

        this.fromMethod =
            'Bank Transfer';

        this.fromReference =
            '';

        this.fromCheckNo =
            '';

        this.fromCheckDate =
            null;

        this.fromChargeText =
            '';
    }


    //===========================================================
    // Add / remove
    //===========================================================

    add
    (
        side:
            TransferSide
    ):
        void
    {
        const isFrom =
            side === 'From';

        if
        (
            isFrom
                ? !this.canAddFrom
                : !this.canAddTo
        )
        {
            return;
        }

        const draft =
            this.draftOf(side);

        const ledger =
            this.candidates(draft).find
            (
                item =>
                    item.LedgerCode === draft.ledger
            );

        const amount =
            isFrom && this.fromAmountLocked
                ? this.pending
                : roundMoney(parseMoney(draft.amountText));

        if
        (
            !draft.type
        )
        {
            draft.error =
                'Account Type is required.';

            return;
        }

        if
        (
            !draft.subGroup
        )
        {
            draft.error =
                'Account Sub-Group is required.';

            return;
        }

        if
        (
            !ledger
        )
        {
            draft.error =
                'Account is required.';

            return;
        }

        if
        (
            !(amount > 0)
        )
        {
            draft.error =
                'Amount must be more than 0.';

            return;
        }

        if
        (
            isFrom
            &&
            amount > this.pending
        )
        {
            draft.error =
                `Amount cannot be more than the amount left ${this.money(this.pending)}.`;

            return;
        }

        // Petty Cash Limit : not above the room left
        if
        (
            !isFrom
            &&
            this.toPetty
            &&
            this.toPetty.limit > 0
            &&
            amount > this.toPetty.room
        )
        {
            draft.error =
                `Petty Cash Limit ${this.takaText(this.toPetty.limit)} : ${this.takaText(this.toPetty.room)} at most can be sent.`;

            return;
        }

        // Cheque : the details popup first; its Add Row comes back
        // here
        if
        (
            isFrom
            &&
            this.fromNeedsPopup
            &&
            !this.popupOpen
        )
        {
            this.openPopup();

            return;
        }

        const line:
            TransferLine =
        {
            Side:side,
            AccountType:draft.type,
            SubGroupCode:ledger.SubGroupCode,
            SubGroupName:ledger.SubGroupName,
            LedgerCode:ledger.LedgerCode,
            LedgerName:ledger.LedgerName,
            AccountId:ledger.AccountId,
            AccountBranch:ledger.Branch ?? '',
            Amount:amount,
            ShortNotes:draft.notes.trim(),
            Method:'',
            Reference:'',
            CheckNo:'',
            CheckDate:'',
            ChargeAmount:0
        };

        if
        (
            isFrom
        )
        {
            const issue =
                this.applyFromExtras(line);

            if
            (
                issue
            )
            {
                draft.error =
                    issue;

                return;
            }

            // From rows stay before the To rows
            const lastFrom =
                this.data.Lines.reduce
                (
                    (found, item, index) =>
                        item.Side === 'From' ? index : found,
                    -1
                );

            this.data.Lines =
            [
                ...this.data.Lines.slice(0, lastFrom + 1),
                line,
                ...this.data.Lines.slice(lastFrom + 1)
            ];

            this.popupOpen =
                false;

            this.resetFromDraft();
        }
        else
        {
            this.data.Lines =
            [
                ...this.data.Lines,
                line
            ];

            this.resetDraft(this.to);

            this.toPetty =
                null;

            this.toPettyFor =
                '';
        }

        this.buildSubGroupItems(this.from);

        this.buildSubGroupItems(this.to);

        this.followBalance();

        this.emitAll();
    }

    // Method / reference / cheque / charge of a From row; returns
    // an error text ('' = fine)
    private applyFromExtras
    (
        line:
            TransferLine
    ):
        string
    {
        switch
        (
            line.AccountType
        )
        {
            case 'Cash':

                line.Method =
                    'Cash';

                return '';

            case 'Bank':

                if
                (
                    this.fromMethod === 'Cheque'
                )
                {
                    if
                    (
                        !this.fromCheckNo.trim()
                    )
                    {
                        return 'Cheque No is required.';
                    }

                    if
                    (
                        !this.fromCheckDate
                    )
                    {
                        return 'Cheque Date is required.';
                    }

                    line.Method =
                        'Cheque';

                    line.CheckNo =
                        this.fromCheckNo.trim();

                    line.CheckDate =
                        toIsoDate(this.fromCheckDate);
                }
                else
                {
                    line.Method =
                        'Bank Transfer';

                    line.Reference =
                        this.fromReference.trim();
                }

                break;

            case 'MFS':

                if
                (
                    !this.fromReference.trim()
                )
                {
                    return 'Transaction ID is required.';
                }

                line.Method =
                    'MFS';

                line.Reference =
                    this.fromReference.trim();

                break;
        }

        const charge =
            roundMoney(parseMoney(this.fromChargeText));

        if
        (
            charge < 0
            ||
            charge > line.Amount
        )
        {
            return 'Charge must be between 0 and the amount.';
        }

        line.ChargeAmount =
            charge;

        return '';
    }

    remove
    (
        line:
            TransferLine
    ):
        void
    {
        if
        (
            !this.canRemove(line)
        )
        {
            return;
        }

        this.data.Lines =
            this.data.Lines.filter
            (
                item =>
                    item !== line
            );

        this.from.error =
            '';

        this.to.error =
            '';

        this.from.touched =
            false;

        this.buildSubGroupItems(this.from);

        this.buildSubGroupItems(this.to);

        this.followBalance();

        this.emitAll();
    }


    //===========================================================
    // Summary helpers
    //===========================================================

    // Charge expense rows (Dr) : one per account type
    get chargeRows():
        TransferChargeRow[]
    {
        const byType =
            new Map<string, number>();

        for
        (
            const line of this.fromLines
        )
        {
            if
            (
                line.ChargeAmount > 0
            )
            {
                byType.set(
                    String(line.AccountType),
                    roundMoney((byType.get(String(line.AccountType)) ?? 0) + line.ChargeAmount)
                );
            }
        }

        return [...byType.entries()].map
        (
            ([type, amount]) =>
            {
                const code =
                    CHARGE_EXPENSE_LEDGERS[type] ?? '';

                const ledger =
                    this.ledgersAll.find(item => item.LedgerCode === code);

                return {
                    LedgerCode:code,
                    LedgerName:ledger?.LedgerName || `${type} Charges`,
                    Subtitle:'Charge paid by the company',
                    Amount:amount
                };
            }
        );
    }

    // Charge expense ledgers are General Ledgers (not in the
    // filtered transfer accounts) : names only
    private ledgersAll:
        VoucherLedger[] =
        [];

    // Subtitle under a row
    //   From Bank  : Liability For Finance · Cheque 123456 · 26-Oct-2026 · Charge 50.00
    //   From MFS   : Cash With MFS · Txn BK9X2Q · Charge 18.50
    //   To         : Cash In Hand · Head Office
    lineDetails
    (
        line:
            TransferLine
    ):
        string
    {
        const parts:
            string[] =
            [line.SubGroupName];

        if
        (
            line.Side === 'To'
            ||
            (line.AccountBranch && line.AccountBranch.trim().toUpperCase() !== this.branchName.toUpperCase())
        )
        {
            parts.push(line.AccountBranch);
        }

        if
        (
            line.Method === 'Cheque'
        )
        {
            parts.push(`Cheque ${line.CheckNo}`, this.displayDate(line.CheckDate));
        }
        else if
        (
            line.Reference
        )
        {
            parts.push(line.Method === 'MFS' ? `Txn ${line.Reference}` : `Ref ${line.Reference}`);
        }

        if
        (
            line.ChargeAmount > 0
        )
        {
            parts.push(`Charge ${this.money(line.ChargeAmount)}`);
        }

        return parts
            .filter(part => !!part)
            .join(' · ');
    }

    // yyyy-MM-dd → 26-Oct-2026
    private displayDate
    (
        value:
            string
    ):
        string
    {
        const date =
            fromIsoDate(value);

        return date
            ? date.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }).replace(/ /g, '-')
            : '';
    }

    // SL of an entered row (To rows first, then From rows)
    serial
    (
        line:
            TransferLine
    ):
        number
    {
        const order =
            [...this.toLines, ...this.fromLines];

        return order.indexOf(line) + 1;
    }


    //===========================================================
    // Emit (after the current change-detection pass)
    //===========================================================

    private emitAll
    (
        changed:
            boolean =
            true
    ):
        void
    {
        const snapshot:
            TransferEntryData =
        {
            ...this.data,

            Lines:
                this.data.Lines.map
                (
                    line =>
                    ({
                        ...line
                    })
                )
        };

        const total =
            this.totalTo;

        const valid =
            this.isValid;

        queueMicrotask(
            () =>
            {
                if
                (
                    changed
                )
                {
                    this.valueChange.emit(
                        snapshot
                    );
                }

                this.totalChange.emit(
                    total
                );

                this.validChange.emit(
                    valid
                );
            }
        );

        this.cdr.markForCheck();
    }
}