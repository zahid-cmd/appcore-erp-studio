//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    OnDestroy,
    Input,
    Output,
    EventEmitter,
    ChangeDetectorRef,
    ElementRef,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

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
    CardOption,
    BankOption,
    CardChargeRate,
    VoucherDebitLine,
    VoucherMode,
    needsDetails,
    debitDetailIssue,
    isDebitRowReady,
    amountInWords,
    roundMoney,
    formatMoney,
    parseMoney,
    toIsoDate,
    fromIsoDate,
    customerOnTop,
    EmiSchemeOption
}
from '../accounting.models';

import
{
    ChargePreviewComponent
}
from '../charge-preview/charge-preview';


//===============================================================
// Local Types
//===============================================================

type DeskRowState =
    'todo' | 'ready' | 'verified';

interface SelectItem
{
    label:
        string;

    value:
        any;
}


//===============================================================
// Component
//
// Payment Desk (step 2) : details of the Check / MFS / POS / EMI
// debit rows entered on step 1 (Cash / Bank rows need nothing).
//
//   LEFT  : the rows that need details, each ! Details needed,
//           Ready to verify or ✓ Verified; click one to edit it
//   RIGHT : summary chips, then the selected row's details and
//           the Verify Row button (only when the details are
//           complete; any later change clears Verified)
//     Check : Check No*, Check Date*, Issuing Bank*, Deposited
//             Bank (read only : the step 1 ledger)
//     MFS   : Transaction ID*, Charge % / Amount, Borne By
//     POS   : Card*, Approval / Last 4, Charge % / Amount,
//             Borne By (charge % from Card Charges)
//     EMI   : Card*, Tenure*, Interest % / Amount, Total
//             Charged, Charge % / Amount, Borne By
//
// Hosted inside the voucher page's modal (header / footer there).
// Mode, ledger and amount are never changed here.
//===============================================================

@Component(
{
    selector:'app-payment-desk',

    standalone:true,

    imports:
    [
        CommonModule,
        FormsModule,
        TextboxComponent,
        DropdownComponent,
        SearchDropdownComponent,
        DatepickerComponent,
        ChargePreviewComponent
    ],

    templateUrl:'./payment-desk.html',

    styleUrls:
    [
        './payment-desk.css'
    ]
})

export class PaymentDeskComponent
implements OnInit, OnDestroy
{
    //===========================================================
    // Injection
    //===========================================================

    private readonly lookup =
        inject(AccountingLookupService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly host =
        inject(ElementRef<HTMLElement>);

    private readonly checkBooks =
        inject(CheckBooksService);


    //===========================================================
    // Check Books (2026-11-15) : a payment check of an account
    // that has a check book takes its number from the unused
    // leaves (the next one is filled in; another can be picked
    // when the switch allows it). Accounts without a book keep
    // the free Check No box.
    //===========================================================

    // Per bank account (AccountId of a Bank ledger = BankAccountId)
    leafInfo:
        Record<number, AvailableCheckLeaves> = {};

    private leafLoading =
        new Set<number>();

    private loadCheckLeaves():
        void
    {
        if (!this.isPayment)
        {
            return;
        }

        const ids =
            [...new Set(this.rows.filter(r => r.Mode === 'Check' && r.AccountId > 0).map(r => r.AccountId))];

        for (const id of ids)
        {
            if (this.leafInfo[id] || this.leafLoading.has(id))
            {
                continue;
            }

            this.leafLoading.add(id);

            this.checkBooks
                .getAvailableLeaves(id, 100)
                .subscribe(
                {
                    next:info =>
                    {
                        this.leafLoading.delete(id);
                        this.leafInfo = { ...this.leafInfo, [id]:info };
                        this.fillNextLeaves();
                        this.cdr.detectChanges();
                    },
                    error:() =>
                    {
                        // no leaf list : the free Check No box stays
                        this.leafLoading.delete(id);
                    }
                });
        }
    }

    usesCheckBook(row: VoucherDebitLine): boolean
    {
        return this.isPayment && row.Mode === 'Check' && !!this.leafInfo[row.AccountId]?.HasBooks;
    }

    // Check numbers taken by the other check rows of this voucher
    private takenByOthers(row: VoucherDebitLine): Set<string>
    {
        return new Set(
            this.rows
                .filter(r => r !== row && r.Mode === 'Check' && r.AccountId === row.AccountId && r.CheckNo)
                .map(r => r.CheckNo.toUpperCase()));
    }

    leafItems(row: VoucherDebitLine): { label: string; value: string }[]
    {
        const info =
            this.leafInfo[row.AccountId];

        if (!info)
        {
            return [];
        }

        const taken =
            this.takenByOthers(row);

        const items =
            info.Leaves
                .filter(l => !taken.has(l.CheckNo.toUpperCase()))
                .map(l => ({ label:`${l.CheckNo}  (${l.BookCode})`, value:l.CheckNo }));

        // a saved draft : its own leaf is Issued, not in the list
        if (row.CheckNo && !items.some(i => i.value.toUpperCase() === row.CheckNo.toUpperCase()))
        {
            items.unshift({ label:`${row.CheckNo}  (this voucher)`, value:row.CheckNo });
        }

        return items;
    }

    leafHint(row: VoucherDebitLine): string
    {
        const info =
            this.leafInfo[row.AccountId];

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

    // Empty check rows take the next free leaf of their account
    private fillNextLeaves():
        void
    {
        if (this.readonly || !this.isPayment)
        {
            return;
        }

        let changed =
            false;

        for (const row of this.rows)
        {
            if (row.Mode !== 'Check' || (row.CheckNo ?? '').trim() || !this.leafInfo[row.AccountId]?.HasBooks)
            {
                continue;
            }

            const next =
                this.leafItems(row)[0];

            if (next)
            {
                row.CheckNo = next.value;
                row.Verified = false;
                changed = true;
            }
        }

        if (changed)
        {
            this.emitLines();
            this.loadSelectedTexts();
        }
    }

    onCheckLeaf(value: any):
        void
    {
        this.update(
            row =>
                row.CheckNo =
                    String(value ?? '').trim()
        );
    }


    //===========================================================
    // Inputs
    //===========================================================

    // EMI row : one line under the details (the scheme found and
    // the claim, from the Sales Invoice)
    @Input()
    emiNote:
        string =
        '';

    // EMI row : the claim from the supplier (the scheme), worked out
    // by the Sales Invoice. null = the page has no scheme.
    @Input()
    emiClaim:
        number | null =
        null;

    // What is left on the company after the supplier's claim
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

    // EMI row on a page with no scheme picker (Used Bike Sale) :
    // true = the customer pays all the interest and all the card
    // charge by default (the boxes fill themselves; typed
    // otherwise : it stays)
    @Input()
    emiCustomerPays:
        boolean =
        false;

    // EMI row : the schemes to pick from (Sales Invoice). null =
    // the page has no scheme picker.
    @Input()
    set emiSchemes
    (
        value:
            EmiSchemeOption[] | null
    )
    {
        this._emiSchemes =
            value;

        this.fillSchemeItems();

        // Never picked yet and one scheme only : it is picked
        const row =
            this.emiRow;

        if
        (
            !this.readonly
            &&
            row
            &&
            row.EmiSchemeCode === undefined
            &&
            (value ?? []).length === 1
        )
        {
            this.updateRow(
                row,
                target => this.applyScheme(target, value![0].SchemeCode)
            );

            if (row === this.selected)
            {
                this.loadSelectedTexts();
            }
        }
        else if
        (
            !this.readonly
            &&
            row
            &&
            !(Number(row.InterestAmount) > 0)
            &&
            (this.schemeOf(row)?.BankInterestPercent ?? 0) > 0
            &&
            row.Amount > 0
        )
        {
            this.updateRow(
                row,
                target => this.recalcScheme(target, this.schemeExtra(target))
            );

            if (row === this.selected)
            {
                this.loadSelectedTexts();
            }
        }

        this.cdr.markForCheck();
    }

    get emiSchemes():
        EmiSchemeOption[] | null
    {
        return this._emiSchemes;
    }

    private _emiSchemes:
        EmiSchemeOption[] | null =
        null;

    // No scheme + the schemes + the row's saved scheme when it is
    // not in the list (view mode, a scheme that ended)
    private fillSchemeItems():
        void
    {
        const items =
            (this._emiSchemes ?? []).map(
                item =>
                ({
                    label:item.Label,
                    value:item.SchemeCode
                }));

        const row =
            this.emiRow;

        const saved =
            row?.EmiSchemeCode ?? '';

        if (saved && !items.some(item => item.value === saved))
        {
            items.push(
            {
                label:(row?.EmiSchemeTenureMonths ?? 0) > 0
                    ? `${saved} - ${row?.EmiSchemeTenureMonths} months`
                    : saved,
                value:saved
            });
        }

        this.emiSchemeItems =
        [
            {
                label:'No scheme',
                value:PaymentDeskComponent.NoScheme
            },
            ...items
        ];
    }

    private static readonly NoScheme =
        'NONE';

    emiSchemeItems:
        { label: string; value: string }[] =
        [];

    @Input()
    readonly:
        boolean =
        false;

    // receipt / payment : wording, charge payer, check fields
    @Input()
    set kind
    (
        value:
            VoucherMode
    )
    {
        this._kind =
            value === 'payment'
                ? 'payment'
                : 'receipt';

        this.borneByItems =
        [
            {
                label:'Company',
                value:'Company'
            },
            this._kind === 'payment'
                ? {
                    label:'Payee (deducted from the payment)',
                    value:'Payee'
                }
                : {
                    label:'Customer (pays on top)',
                    value:'Customer'
                }
        ];

        this.fillPaymentCheckBanks();
    }

    get kind():
        VoucherMode
    {
        return this._kind;
    }

    private _kind:
        VoucherMode =
        'receipt';

    get isPayment():
        boolean
    {
        return this._kind === 'payment';
    }

    // Payment check : drawn on our own bank (the ledger)
    private fillPaymentCheckBanks():
        void
    {
        if
        (
            !this.isPayment
        )
        {
            return;
        }

        for
        (
            const row of this.rows
        )
        {
            if
            (
                row.Mode === 'Check'
                &&
                !(row.CheckBank ?? '').trim()
            )
            {
                row.CheckBank =
                    row.LedgerName;
            }
        }
    }

    // Every debit row of the voucher (step 1)
    @Input()
    set lines
    (
        value:
            VoucherDebitLine[] | null
    )
    {
        // New copy of the rows : pending rate lookups belong to
        // the old copy
        this.ratePending.clear();

        this.rows =
            (value ?? []).map
            (
                line =>
                ({
                    ...line
                })
            );

        this.fillPaymentCheckBanks();

        this.fillSchemeItems();

        // EMI : what the interest / card charge were (the customer's
        // part follows them while it was not typed otherwise)
        for (const row of this.rows)
        {
            if (row.Mode === 'EMI')
            {
                this.emiSeen.set(
                    row,
                    {
                        interest:Number(row.InterestAmount) || 0,
                        charge:this.chargeDefault(row)
                    });
            }
        }

        // Charged rows without a side yet : the company bears it
        for
        (
            const row of this.rows
        )
        {
            if
            (
                this.hasCharge(row)
                &&
                !row.ChargeBorneBy
            )
            {
                row.ChargeBorneBy =
                    'Company';
            }
        }

        if
        (
            !this.detailIndexes.includes(this.selectedIndex)
        )
        {
            this.selectedIndex =
                this.firstIncomplete();
        }

        this.loadSelectedTexts();

        this.emitValid();

        // Check Books : the leaves of the check rows' accounts
        this.loadCheckLeaves();

        this.cdr.markForCheck();
    }


    //===========================================================
    // Outputs
    //===========================================================

    @Output()
    linesChange =
        new EventEmitter<VoucherDebitLine[]>();

    // Every Check / MFS / POS / EMI row is complete
    @Output()
    validChange =
        new EventEmitter<boolean>();


    //===========================================================
    // Data
    //===========================================================

    rows:
        VoucherDebitLine[] =
        [];

    selectedIndex:
        number =
        -1;

    // Row that was just ticked (short pulse on the left)
    pulseIndex:
        number =
        -1;

    private advanceTimer:
        ReturnType<typeof setTimeout> | null =
        null;


    //===========================================================
    // Look-ups
    //===========================================================

    private cards:
        CardOption[] =
        [];

    private cardRates:
        CardChargeRate[] =
        [];

    // POS accounts whose card lines were loaded one by one
    private loadedPosRates:
        Set<number> =
        new Set<number>();

    cardItems:
        SelectItem[] =
        [];

    bankItems:
        SelectItem[] =
        [];

    borneByItems:
        SelectItem[] =
    [
        {
            label:'Company',
            value:'Company'
        },
        {
            label:'Customer (pays on top)',
            value:'Customer'
        }
    ];


    //===========================================================
    // Text fields of the selected row
    //===========================================================

    chargePercentText:
        string =
        '';

    chargeAmountText:
        string =
        '';

    tenureText:
        string =
        '';

    interestPercentText:
        string =
        '';

    interestAmountText:
        string =
        '';

    totalChargedText:
        string =
        '';

    // EMI : the customer's part of the interest / of the card
    // charge (on top)
    customerInterestText:
        string =
        '';

    customerChargeText:
        string =
        '';

    schemeInterestText:
        string =
        '';

    checkDateValue:
        Date | null =
        null;


    //===========================================================
    // Initialize
    //===========================================================

    ngOnDestroy():
        void
    {
        if
        (
            this.advanceTimer
        )
        {
            clearTimeout(
                this.advanceTimer
            );

            this.advanceTimer =
                null;
        }
    }

    ngOnInit():
        void
    {
        this.loadLookups();

        this.emitValid();
    }

    private loadLookups():
        void
    {
        this.lookup
            .getCards()
            .subscribe
            ({
                next:
                (
                    cards:
                        CardOption[]
                ):
                    void =>
                {
                    this.cards =
                        cards;

                    this.cardItems =
                        cards
                            .filter
                            (
                                card =>
                                    card.IsActive
                            )
                            .sort
                            (
                                (a, b) =>
                                    a.CardName.localeCompare(b.CardName)
                            )
                            .map
                            (
                                card =>
                                ({
                                    label:
                                        card.IssuingBank
                                            ? `${card.CardName} (${card.IssuingBank})`
                                            : card.CardName,
                                    value:
                                        card.CardSetupId
                                })
                            );

                    this.cdr.markForCheck();
                },

                error:
                ():
                    void =>
                {
                    this.cards =
                        [];
                }
            });

        this.lookup
            .getBanks()
            .subscribe
            ({
                next:
                (
                    banks:
                        BankOption[]
                ):
                    void =>
                {
                    this.bankItems =
                        banks
                            .filter
                            (
                                bank =>
                                    bank.IsActive
                            )
                            .sort
                            (
                                (a, b) =>
                                    a.BankName.localeCompare(b.BankName)
                            )
                            .map
                            (
                                bank =>
                                ({
                                    label:
                                        bank.BankName,
                                    value:
                                        bank.BankName
                                })
                            );

                    this.cdr.markForCheck();
                },

                error:
                ():
                    void =>
                {
                    this.bankItems =
                        [];
                }
            });

        this.lookup
            .getCardCharges()
            .subscribe
            ({
                next:
                (
                    rates:
                        CardChargeRate[]
                ):
                    void =>
                {
                    this.cardRates =
                        rates;
                },

                error:
                ():
                    void =>
                {
                    this.cardRates =
                        [];
                }
            });
    }


    //===========================================================
    // Rows needing details
    //===========================================================

    get detailIndexes():
        number[]
    {
        return this.rows
            .map
            (
                (row, index) =>
                    needsDetails(row.Mode)
                        ? index
                        : -1
            )
            .filter
            (
                index =>
                    index >= 0
            );
    }

    get selected():
        VoucherDebitLine | null
    {
        return this.rows[this.selectedIndex]
            ??
            null;
    }

    private firstIncomplete():
        number
    {
        const indexes =
            this.detailIndexes;

        return indexes.find
        (
            index =>
                !isDebitRowReady(this.rows[index])
        )
        ??
        indexes[0]
        ??
        -1;
    }

    selectRow
    (
        index:
            number
    ):
        void
    {
        this.selectedIndex =
            index;

        this.loadSelectedTexts();

        this.loadCheckLeaves();
    }

    hasCharge
    (
        row:
            VoucherDebitLine
    ):
        boolean
    {
        return row.Mode === 'MFS'
            ||
            row.Mode === 'POS'
            ||
            row.Mode === 'EMI';
    }

    hasCard
    (
        row:
            VoucherDebitLine
    ):
        boolean
    {
        return row.Mode === 'POS'
            ||
            row.Mode === 'EMI';
    }

    // '' when complete
    rowIssue
    (
        row:
            VoucherDebitLine
    ):
        string
    {
        return debitDetailIssue(
            row
        );
    }

    // Every detail row is complete and ticked Verified
    get allComplete():
        boolean
    {
        return this.detailIndexes.every
        (
            index =>
                isDebitRowReady(this.rows[index])
        );
    }

    rowState
    (
        row:
            VoucherDebitLine
    ):
        DeskRowState
    {
        if
        (
            this.rowIssue(row)
        )
        {
            return 'todo';
        }

        return row.Verified
            ? 'verified'
            : 'ready';
    }

    get selectedIssue():
        string
    {
        if
        (
            this.selected
            &&
            this.ratePending.has(this.selected)
        )
        {
            return 'Loading the card charge…';
        }

        return this.selected
            ? this.rowIssue(this.selected)
            : '';
    }

    // Rows waiting for their card charge (Verify waits too)
    private readonly ratePending =
        new Set<VoucherDebitLine>();


    //===========================================================
    // Summary
    //===========================================================

    get totalReceived():
        number
    {
        return roundMoney(
            this.rows.reduce
            (
                (sum, row) =>
                    sum + (Number(row.Amount) || 0),
                0
            )
        );
    }

    // Charges on top of the amount : paid by the customer
    // (receipt) / by the company (payment)
    get customerCharges():
        number
    {
        // Receipt : MFS / POS whole charge when the customer bears
        // it; EMI the customer's part of the charge and interest
        if
        (
            !this.isPayment
        )
        {
            return roundMoney(
                this.rows.reduce
                (
                    (sum, row) =>
                        sum + customerOnTop(row),
                    0
                )
            );
        }

        return roundMoney(
            this.rows
                .filter
                (
                    row =>
                        row.ChargeBorneBy === 'Company'
                )
                .reduce
                (
                    (sum, row) =>
                        sum + (Number(row.ChargeAmount) || 0),
                    0
                )
        );
    }

    get totalCollected():
        number
    {
        return roundMoney(
            this.totalReceived + this.customerCharges
        );
    }

    get pendingChecks():
        VoucherDebitLine[]
    {
        return this.rows.filter
        (
            row =>
                row.Mode === 'Check'
        );
    }

    get pendingCheckAmount():
        number
    {
        return roundMoney(
            this.pendingChecks.reduce
            (
                (sum, row) =>
                    sum + (Number(row.Amount) || 0),
                0
            )
        );
    }

    // Total Collected in words (Crore / Lakh / Thousand)
    get collectedInWords():
        string
    {
        return amountInWords(
            this.totalCollected
        );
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

    modeIcon
    (
        mode:
            string
    ):
        string
    {
        switch
        (
            mode
        )
        {
            case 'Check':
                return 'fas fa-money-check';

            case 'MFS':
                return 'fas fa-mobile-screen-button';

            case 'POS':
                return 'fas fa-credit-card';

            case 'EMI':
                return 'fas fa-calendar-check';

            default:
                return 'fas fa-money-bill';
        }
    }


    //===========================================================
    // Selected row : text fields
    //===========================================================

    private loadSelectedTexts():
        void
    {
        const row =
            this.selected;

        const show =
            (value: number, decimals: boolean): string =>
                value
                    ? (decimals ? Math.round(value).toLocaleString('en-US') : String(value))
                    : '';

        this.chargePercentText =
            show(row?.ChargePercent ?? 0, false);

        this.chargeAmountText =
            show(row?.ChargeAmount ?? 0, true);

        this.tenureText =
            show(row?.TenureMonths ?? 0, false);

        this.interestPercentText =
            show(row?.InterestPercent ?? 0, false);

        this.interestAmountText =
            show(row?.InterestAmount ?? 0, true);

        this.totalChargedText =
            show(row?.TotalCharged ?? 0, true);

        this.customerInterestText =
            show(row?.CustomerInterestAmount ?? 0, true);

        this.customerChargeText =
            show(row?.CustomerChargeAmount ?? 0, true);

        this.schemeInterestText =
            show(row?.EmiSchemeInterestAmount ?? 0, true);

        this.checkDateValue =
            fromIsoDate(
                row?.CheckDate
            );
    }

    private update
    (
        change:
            (row: VoucherDebitLine) => void
    ):
        void
    {
        this.updateRow(
            this.selected,
            change
        );
    }

    // Changes one row (selected or not)
    private updateRow
    (
        row:
            VoucherDebitLine | null | undefined,
        change:
            (row: VoucherDebitLine) => void
    ):
        void
    {
        if
        (
            !row
            ||
            this.readonly
        )
        {
            return;
        }

        change(row);

        // The details changed : the tick must be given again
        row.Verified =
            false;

        this.emitLines();
    }


    //===========================================================
    // Verify Row
    //===========================================================

    // Verify Row : one way; the button stays disabled until a
    // detail changes (which clears Verified)
    verifyRow():
        void
    {
        const row =
            this.selected;

        if
        (
            !row
            ||
            this.readonly
            ||
            row.Verified
            ||
            this.rowIssue(row)
        )
        {
            return;
        }

        row.Verified =
            true;

        this.emitLines();

        const index =
            this.selectedIndex;

        // Short green pulse on the verified row (left list)
        this.pulseIndex =
            index;

        if
        (
            this.advanceTimer
        )
        {
            clearTimeout(
                this.advanceTimer
            );
        }

        this.advanceTimer =
            setTimeout
            (
                () =>
                {
                    this.advanceTimer =
                        null;

                    this.pulseIndex =
                        -1;

                    this.cdr.detectChanges();
                },
                650
            );

        // Move straight on to the next row still waiting : the
        // rows after this one first, then the ones above it
        const order =
            this.detailIndexes;

        const position =
            order.indexOf(index);

        const next =
            [
                ...order.slice(position + 1),
                ...order.slice(0, Math.max(0, position))
            ]
            .find
            (
                item =>
                    !isDebitRowReady(this.rows[item])
            );

        if
        (
            next !== undefined
        )
        {
            this.selectRow(
                next
            );
        }

        this.cdr.detectChanges();

        this.scrollActiveRowIntoView();
    }

    // Keeps the chosen row visible in the left list
    private scrollActiveRowIntoView():
        void
    {
        setTimeout
        (
            () =>
            {
                const active =
                    (this.host.nativeElement as HTMLElement)
                        .querySelector<HTMLElement>('.pd-row-active');

                active?.scrollIntoView(
                {
                    block:'nearest',
                    behavior:'smooth'
                });
            }
        );
    }


    //===========================================================
    // Check
    //===========================================================

    onCheckNo
    (
        input:
            string | number
    ):
        void
    {
        this.update(
            row =>
                row.CheckNo =
                    String(input ?? '').trim()
        );
    }

    onCheckDate
    (
        value:
            Date | null
    ):
        void
    {
        this.checkDateValue =
            value;

        this.update(
            row =>
                row.CheckDate =
                    value
                        ? toIsoDate(value)
                        : ''
        );
    }

    // Payment check : name on the check (optional)
    onPayeeName
    (
        input:
            string | number
    ):
        void
    {
        this.update(
            row =>
                row.PayeeName =
                    String(input ?? '').trim()
        );
    }

    // Payment MFS : payee wallet / account (optional)
    onPayeeAccount
    (
        input:
            string | number
    ):
        void
    {
        this.update(
            row =>
                row.PayeeAccount =
                    String(input ?? '').trim()
        );
    }

    onCheckBank
    (
        value:
            any
    ):
        void
    {
        this.update(
            row =>
                row.CheckBank =
                    String(value ?? '')
        );
    }


    //===========================================================
    // MFS / POS reference
    //===========================================================

    onTransactionRef
    (
        input:
            string | number
    ):
        void
    {
        this.update(
            row =>
                row.TransactionRef =
                    String(input ?? '').trim()
        );
    }


    //===========================================================
    // Card (POS / EMI)
    //===========================================================

    onCardChange
    (
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || 0;

        const card =
            this.cards.find
            (
                item =>
                    item.CardSetupId === id
            );

        this.update(
            row =>
            {
                row.CardSetupId =
                    card?.CardSetupId ?? 0;

                row.CardName =
                    card?.CardName ?? '';

            }
        );

        // POS : Card Charges rate of this POS + card (editable)
        const row =
            this.selected;

        if
        (
            row
            &&
            row.Mode === 'POS'
            &&
            row.CardSetupId > 0
        )
        {
            this.applyCardRate(
                row
            );
        }
    }

    // Rate from Card Charges (loaded per POS account when the
    // list did not carry the card lines)
    private applyCardRate
    (
        row:
            VoucherDebitLine
    ):
        void
    {
        const find =
            ():
                CardChargeRate | undefined =>
                this.cardRates.find
                (
                    item =>
                        item.POSAccountId === row.AccountId
                        &&
                        item.CardSetupId === row.CardSetupId
                );

        const rate =
            find();

        if
        (
            rate
            ||
            this.loadedPosRates.has(row.AccountId)
        )
        {
            this.update(
                target =>
                    this.setChargePercent(
                        target,
                        rate?.ChargePercent ?? 0
                    )
            );

            return;
        }

        // Verify waits until the rate is in
        this.ratePending.add(
            row
        );

        const cardId =
            row.CardSetupId;

        this.lookup
            .getCardChargesForPos(
                row.AccountId
            )
            .subscribe
            ({
                next:
                (
                    rates:
                        CardChargeRate[]
                ):
                    void =>
                {
                    this.ratePending.delete(
                        row
                    );

                    this.loadedPosRates.add(
                        row.AccountId
                    );

                    this.cardRates =
                    [
                        ...this.cardRates.filter
                        (
                            item =>
                                item.POSAccountId !== row.AccountId
                        ),
                        ...rates
                    ];

                    // The row is still here with the same card : apply
                    // the rate to it, selected or not
                    if
                    (
                        this.rows.includes(row)
                        &&
                        row.CardSetupId === cardId
                    )
                    {
                        const found =
                            find();

                        this.updateRow(
                            row,
                            target =>
                                this.setChargePercent(
                                    target,
                                    found?.ChargePercent ?? 0
                                )
                        );
                    }

                    this.cdr.markForCheck();
                },

                error:
                ():
                    void =>
                {
                    this.ratePending.delete(
                        row
                    );

                    this.loadedPosRates.add(
                        row.AccountId
                    );

                    this.cdr.markForCheck();
                }
            });
    }


    //===========================================================
    // Charge
    //===========================================================

    private setChargePercent
    (
        row:
            VoucherDebitLine,
        percent:
            number
    ):
        void
    {
        row.ChargePercent =
            roundMoney(
                percent
            );

        row.ChargeAmount =
            Math.round(
                row.Amount * row.ChargePercent / 100
            );

        this.chargePercentText =
            row.ChargePercent
                ? String(row.ChargePercent)
                : '';

        this.chargeAmountText =
            row.ChargeAmount
                ? Math.round(row.ChargeAmount).toLocaleString('en-US')
                : '';

        this.syncCustomer(row);
    }

    onChargePercentText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.chargePercentText =
            text;

        this.update(
            row =>
            {
                row.ChargePercent =
                    roundMoney(
                        parseMoney(text)
                    );

                row.ChargeAmount =
                    Math.round(
                        row.Amount * row.ChargePercent / 100
                    );

                this.chargeAmountText =
                    row.ChargeAmount
                        ? Math.round(row.ChargeAmount).toLocaleString('en-US')
                        : '';

                this.syncCustomer(row);
            }
        );
    }

    // Charge amount typed : % follows
    onChargeAmountText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.chargeAmountText =
            text;

        this.update(
            row =>
            {
                row.ChargeAmount =
                    roundMoney(
                        parseMoney(text)
                    );

                if
                (
                    row.Amount > 0
                )
                {
                    row.ChargePercent =
                        roundMoney(
                            row.ChargeAmount * 100 / row.Amount
                        );

                    this.chargePercentText =
                        row.ChargePercent
                            ? String(row.ChargePercent)
                            : '';
                }

                this.syncCustomer(row);
            }
        );
    }

    onBorneByChange
    (
        value:
            any
    ):
        void
    {
        this.update(
            row =>
                row.ChargeBorneBy =
                    value === 'Customer' || value === 'Payee'
                        ? value
                        : 'Company'
        );
    }


    //===========================================================
    // EMI
    //===========================================================

    onTenureText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.tenureText =
            text;

        this.update(
            row =>
            {
                const before =
                    this.schemeExtra(row);

                row.TenureMonths =
                    Math.max(
                        0,
                        Math.floor(
                            parseMoney(text)
                        )
                    );

                this.recalcScheme(row, before, true);
            }
        );
    }

    //===========================================================
    // EMI : the picked scheme (2026-11-22)
    //
    // The tenure may be longer than the scheme's, never shorter.
    // Scheme Interest = the interest of the scheme's tenure : the
    // supplier pays for that much only. The rest of the interest
    // is the extra of the longer tenure : it goes to Interest by
    // Customer (which stays typeable).
    //===========================================================

    get schemeValue():
        string
    {
        return this.selected?.EmiSchemeCode
            || PaymentDeskComponent.NoScheme;
    }

    private schemeOf
    (
        row:
            VoucherDebitLine
    ):
        EmiSchemeOption | null
    {
        const code =
            row.EmiSchemeCode ?? '';

        return code
            ? (this._emiSchemes ?? []).find(item => item.SchemeCode === code) ?? null
            : null;
    }

    // A scheme is picked and the tenure is longer than the scheme's
    schemeLonger
    (
        row:
            VoucherDebitLine
    ):
        boolean
    {
        const tenure =
            Number(row.EmiSchemeTenureMonths) || 0;

        return !!(row.EmiSchemeCode ?? '')
            && tenure > 0
            && row.TenureMonths > tenure;
    }

    // One part the supplier pays back : Percent of the base or a
    // fixed amount, up to the cap, never more than the base (the
    // server's EmiClaimPart)
    private static schemePart
    (
        basis:
            string | undefined,
        value:
            number | undefined,
        cap:
            number | null | undefined,
        base:
            number
    ):
        number
    {
        const share =
            Number(value) || 0;

        if (!(base > 0) || !(share > 0))
        {
            return 0;
        }

        let part =
            (basis ?? '').trim().toLowerCase() === 'fixed'
                ? share
                : base * share / 100;

        if (cap !== null && cap !== undefined)
        {
            part = Math.min(part, Math.max(Number(cap) || 0, 0));
        }

        return roundMoney(Math.min(part, base));
    }

    // What the picked scheme covers when the company bears it all
    // (2026-11-23 : the scheme comes first). The interest : never
    // more than the scheme's interest on a longer tenure.
    private schemeCover
    (
        row:
            VoucherDebitLine
    ):
        { charge: number; interest: number }
    {
        const scheme =
            this.schemeOf(row);

        if (!scheme)
        {
            return { charge:0, interest:0 };
        }

        const realInterest =
            Number(row.InterestAmount) || 0;

        const interestBase =
            this.schemeLonger(row)
                ? Math.min(realInterest, Number(row.EmiSchemeInterestAmount) || 0)
                : realInterest;

        let charge =
            PaymentDeskComponent.schemePart(
                scheme.SwapBasis, scheme.SwapValue, scheme.SwapCap, Number(row.ChargeAmount) || 0);

        let interest =
            PaymentDeskComponent.schemePart(
                scheme.EmiBasis, scheme.EmiValue, scheme.EmiCap, interestBase);

        // Total Cap : the interest part gives way first
        if
        (
            scheme.TotalCap !== null
            &&
            scheme.TotalCap !== undefined
            &&
            charge + interest > scheme.TotalCap
        )
        {
            const cap =
                Math.max(Number(scheme.TotalCap) || 0, 0);

            charge = Math.min(charge, cap);

            interest = roundMoney(cap - charge);
        }

        return { charge, interest };
    }

    // The customer's interest by default with a scheme : what the
    // scheme does not cover (100 % share : the extra interest of
    // the longer tenure)
    private schemeExtra
    (
        row:
            VoucherDebitLine
    ):
        number
    {
        return (row.EmiSchemeCode ?? '')
            ? roundMoney(
                Math.max(
                    (Number(row.InterestAmount) || 0) - this.schemeCover(row).interest,
                    0))
            : 0;
    }

    // The customer's card charge by default : what the scheme does
    // not cover (no scheme : all of it)
    private chargeDefault
    (
        row:
            VoucherDebitLine
    ):
        number
    {
        return roundMoney(
            Math.max(
                (Number(row.ChargeAmount) || 0) - this.schemeCover(row).charge,
                0));
    }

    schemeHint
    (
        row:
            VoucherDebitLine
    ):
        string
    {
        if (!(row.EmiSchemeCode ?? ''))
        {
            return 'No scheme';
        }

        return this.schemeLonger(row)
            ? `Interest of ${row.EmiSchemeTenureMonths} months`
            : 'Same as the interest';
    }

    onSchemeChange
    (
        value:
            any
    ):
        void
    {
        const code =
            String(
                (value && typeof value === 'object' ? value.value : value) ?? ''
            );

        this.update(
            row =>
                this.applyScheme(
                    row,
                    code === PaymentDeskComponent.NoScheme ? '' : code)
        );

        this.loadSelectedTexts();

        this.cdr.markForCheck();
    }

    private applyScheme
    (
        row:
            VoucherDebitLine,
        code:
            string
    ):
        void
    {
        const before =
            this.schemeExtra(row);

        row.EmiSchemeCode =
            code;

        const scheme =
            this.schemeOf(row);

        row.EmiSchemeTenureMonths =
            scheme?.TenureMonths ?? 0;

        // The tenure : at least the scheme's
        if
        (
            scheme
            &&
            scheme.TenureMonths > 0
            &&
            row.TenureMonths < scheme.TenureMonths
        )
        {
            row.TenureMonths =
                scheme.TenureMonths;
        }

        this.recalcScheme(row, before, true);

        // The scheme comes first (2026-11-23) : the customer pays
        // by default what the scheme does NOT cover, of the interest
        // and of the card charge. No scheme : all of both.
        row.CustomerInterestAmount =
            code
                ? this.schemeExtra(row)
                : roundMoney(Number(row.InterestAmount) || 0);

        row.CustomerChargeAmount =
            this.chargeDefault(row);

        this.emiSeen.set(
            row,
            {
                interest:Number(row.InterestAmount) || 0,
                charge:this.chargeDefault(row)
            });

        this.recalcEmiTotal(row);
    }

    // EMI rows : the interest / card charge when last looked at
    private readonly emiSeen =
        new WeakMap<VoucherDebitLine, { interest: number; charge: number }>();

    // No scheme : the customer pays all the interest and all the
    // card charge by default. The customer's part follows the
    // amount while it was equal to it (typed otherwise : it stays).
    private syncCustomer
    (
        row:
            VoucherDebitLine
    ):
        void
    {
        if (row.Mode !== 'EMI' || (this._emiSchemes === null && !this.emiCustomerPays))
        {
            return;
        }

        const interest =
            Number(row.InterestAmount) || 0;

        const charge =
            Number(row.ChargeAmount) || 0;

        const last =
            this.emiSeen.get(row) ?? { interest:0, charge:0 };

        if (!(row.EmiSchemeCode ?? ''))
        {
            if ((Number(row.CustomerInterestAmount) || 0) === last.interest)
            {
                row.CustomerInterestAmount = roundMoney(interest);
            }

        }

        // The card charge : by default what the scheme does not
        // cover (no scheme : all of it); typed otherwise : it stays
        const chargeDefault =
            this.chargeDefault(row);

        if ((Number(row.CustomerChargeAmount) || 0) === last.charge)
        {
            row.CustomerChargeAmount = chargeDefault;
        }

        this.emiSeen.set(row, { interest, charge:chargeDefault });

        this.recalcEmiTotal(row);

        if (row === this.selected)
        {
            this.customerInterestText =
                row.CustomerInterestAmount
                    ? Math.round(row.CustomerInterestAmount).toLocaleString('en-US')
                    : '';

            this.customerChargeText =
                row.CustomerChargeAmount
                    ? Math.round(row.CustomerChargeAmount).toLocaleString('en-US')
                    : '';
        }
    }

    // Scheme Interest follows the scheme, the tenure and the
    // interest; when the extra changes, Interest by Customer
    // follows it
    private recalcScheme
    (
        row:
            VoucherDebitLine,
        before:
            number,
        // the scheme or the tenure changed : the interest is worked
        // out again
        again = false
    ):
        void
    {
        if (row.Mode !== 'EMI' || this._emiSchemes === null)
        {
            return;
        }

        const scheme =
            this.schemeOf(row);

        // The scheme's own interest (its Bank interest %)
        const schemeAmount =
            scheme && scheme.BankInterestPercent > 0
                ? roundMoney(row.Amount * scheme.BankInterestPercent / 100)
                : 0;

        // The interest starts from the scheme's Bank interest %. A
        // longer tenure : in proportion to the months (4.5% for 6
        // months = 6.75% for 9); the bank's real % may be typed.
        if
        (
            scheme
            &&
            schemeAmount > 0
            &&
            (again || !(Number(row.InterestAmount) > 0))
        )
        {
            const months =
                scheme.TenureMonths > 0
                    ? Math.max(row.TenureMonths, scheme.TenureMonths) / scheme.TenureMonths
                    : 1;

            row.InterestPercent =
                roundMoney(scheme.BankInterestPercent * months);

            row.InterestAmount =
                roundMoney(row.Amount * row.InterestPercent / 100);

            if (row === this.selected)
            {
                this.interestPercentText =
                    String(row.InterestPercent);

                this.interestAmountText =
                    Math.round(row.InterestAmount).toLocaleString('en-US');
            }
        }

        const interest =
            Number(row.InterestAmount) || 0;

        let amount = 0;

        if ((row.EmiSchemeCode ?? ''))
        {
            amount =
                interest;

            if (this.schemeLonger(row) && schemeAmount > 0)
            {
                amount =
                    Math.min(schemeAmount, interest);
            }
        }

        row.EmiSchemeInterestAmount =
            roundMoney(amount);

        this.afterSchemeInterest(row, before);
    }

    private afterSchemeInterest
    (
        row:
            VoucherDebitLine,
        before:
            number
    ):
        void
    {
        const extra =
            this.schemeExtra(row);

        if (extra !== before)
        {
            row.CustomerInterestAmount =
                extra;
        }

        this.recalcEmiTotal(row);

        if (row === this.selected)
        {
            this.schemeInterestText =
                row.EmiSchemeInterestAmount
                    ? Math.round(row.EmiSchemeInterestAmount).toLocaleString('en-US')
                    : '';

            if (extra !== before)
            {
                this.customerInterestText =
                    extra
                        ? Math.round(extra).toLocaleString('en-US')
                        : '';
            }
        }
    }

    // Scheme Interest typed (longer tenure only)
    onSchemeInterestText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.update(
            row =>
            {
                const before =
                    this.schemeExtra(row);

                row.EmiSchemeInterestAmount =
                    Math.min(
                        Math.max(roundMoney(parseMoney(text)), 0),
                        Number(row.InterestAmount) || 0);

                const extra =
                    this.schemeExtra(row);

                if (extra !== before)
                {
                    row.CustomerInterestAmount =
                        extra;

                    this.customerInterestText =
                        extra
                            ? Math.round(extra).toLocaleString('en-US')
                            : '';
                }

                this.recalcEmiTotal(row);
            }
        );

        // typing keeps the text as typed
        this.schemeInterestText =
            text;
    }

    onInterestPercentText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.interestPercentText =
            text;

        this.update(
            row =>
            {
                const before =
                    this.schemeExtra(row);

                row.InterestPercent =
                    roundMoney(
                        parseMoney(text)
                    );

                row.InterestAmount =
                    Math.round(
                        row.Amount * row.InterestPercent / 100
                    );

                this.interestAmountText =
                    row.InterestAmount
                        ? Math.round(row.InterestAmount).toLocaleString('en-US')
                        : '';

                this.recalcTotalCharged(row);

                this.recalcScheme(row, before);
            }
        );
    }

    // Interest amount typed : % follows
    onInterestAmountText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.interestAmountText =
            text;

        this.update(
            row =>
            {
                const before =
                    this.schemeExtra(row);

                row.InterestAmount =
                    roundMoney(
                        parseMoney(text)
                    );

                if
                (
                    row.Amount > 0
                )
                {
                    row.InterestPercent =
                        roundMoney(
                            row.InterestAmount * 100 / row.Amount
                        );

                    this.interestPercentText =
                        row.InterestPercent
                            ? String(row.InterestPercent)
                            : '';
                }

                this.recalcTotalCharged(row);

                this.recalcScheme(row, before);
            }
        );
    }

    private recalcTotalCharged
    (
        row:
            VoucherDebitLine
    ):
        void
    {
        this.syncCustomer(row);

        // The customer's parts never pass the interest / charge
        const interestPart =
            Math.min(
                Math.max(Number(row.CustomerInterestAmount) || 0, 0),
                Number(row.InterestAmount) || 0
            );

        const chargePart =
            Math.min(
                Math.max(Number(row.CustomerChargeAmount) || 0, 0),
                Number(row.ChargeAmount) || 0
            );

        if (interestPart !== (Number(row.CustomerInterestAmount) || 0))
        {
            row.CustomerInterestAmount = roundMoney(interestPart);

            this.customerInterestText =
                row.CustomerInterestAmount
                    ? Math.round(row.CustomerInterestAmount).toLocaleString('en-US')
                    : '';
        }

        if (chargePart !== (Number(row.CustomerChargeAmount) || 0))
        {
            row.CustomerChargeAmount = roundMoney(chargePart);

            this.customerChargeText =
                row.CustomerChargeAmount
                    ? Math.round(row.CustomerChargeAmount).toLocaleString('en-US')
                    : '';
        }

        // Swiped on the card : the amount + the customer's part
        row.TotalCharged =
            roundMoney(
                row.Amount + customerOnTop(row)
            );

        this.totalChargedText =
            row.TotalCharged
                ? Math.round(row.TotalCharged).toLocaleString('en-US')
                : '';

        if (row.Mode === 'EMI')
        {
            row.ChargeBorneBy =
                customerOnTop(row) > 0
                    ? 'Customer'
                    : 'Company';
        }
    }

    // EMI : how much of the interest / of the card charge the
    // customer pays on top (0 = the company bears it all)
    onCustomerInterestText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.customerInterestText =
            text;

        this.update(
            row =>
            {
                row.CustomerInterestAmount =
                    roundMoney(
                        parseMoney(text)
                    );

                this.recalcEmiTotal(row);
            }
        );
    }

    onCustomerChargeText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.customerChargeText =
            text;

        this.update(
            row =>
            {
                row.CustomerChargeAmount =
                    roundMoney(
                        parseMoney(text)
                    );

                this.recalcEmiTotal(row);
            }
        );
    }

    // Typing keeps the text as typed; only the totals follow
    private recalcEmiTotal
    (
        row:
            VoucherDebitLine
    ):
        void
    {
        row.TotalCharged =
            roundMoney(
                row.Amount + customerOnTop(row)
            );

        row.ChargeBorneBy =
            customerOnTop(row) > 0
                ? 'Customer'
                : 'Company';
    }

    // EMI : the figures to check before Verify / Save (2026-11-22)
    // shown under the details and, bigger, on the preview
    emiFigures
    (
        row:
            VoucherDebitLine
    ):
        {
            amount: number;
            charge: number;
            interest: number;
            customerCharge: number;
            customerInterest: number;
            onTop: number;
            swiped: number;
            keeps: number;
            sends: number;
            companyCharge: number;
            companyInterest: number;
            company: number;
        }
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

    // The bigger preview of those figures
    emiPreviewOpen:
        boolean =
        false;

    // The row on the preview (EMI, POS or MFS : any row the
    // customer pays a charge on top of, 2026-11-29)
    previewRow:
        VoucherDebitLine | null =
        null;

    // POS / MFS : the same figures as EMI (no interest)
    chargeFigures
    (
        row:
            VoucherDebitLine
    ):
        {
            amount: number;
            charge: number;
            onTop: number;
            swiped: number;
            keeps: number;
            sends: number;
            company: number;
        }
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

    // A row with figures to check : EMI with a bank deduction, or
    // POS / MFS with a charge the customer pays on top
    hasOnTop
    (
        row:
            VoucherDebitLine | null | undefined
    ):
        boolean
    {
        if (!row || this.isPayment)
        {
            return false;
        }

        return row.Mode === 'EMI'
            ? this.emiSummary(row).length > 0
            : (row.Mode === 'POS' || row.Mode === 'MFS') && customerOnTop(row) > 0;
    }

    get onTopRows():
        VoucherDebitLine[]
    {
        return this.rows.filter(row => this.hasOnTop(row));
    }

    // The page has its own bell (Sales Invoice : [emiPreviewTick]
    // bound) : the desk's bell then shows only for POS / MFS
    private hostBell = false;

    private bellSeenKey = '';

    private get bellKey():
        string
    {
        return this.onTopRows
            .map(row => [row.Mode, row.LedgerCode, row.Amount, row.ChargeAmount, row.InterestAmount, row.ChargeBorneBy, row.CustomerChargeAmount ?? 0, row.CustomerInterestAmount ?? 0].join(':'))
            .join('|');
    }

    get deskBell():
        boolean
    {
        const rows = this.onTopRows;

        return rows.length > 0
            &&
            !(this.hostBell && rows.every(row => row.Mode === 'EMI'));
    }

    get deskBellBlink():
        boolean
    {
        return this.bellKey !== this.bellSeenKey;
    }

    get deskBellText():
        string
    {
        const modes =
            [...new Set(this.onTopRows.map(row => row.Mode))];

        return modes.join(' · ');
    }

    // The EMI row of the desk (the preview shows it whichever row
    // is selected)
    get emiRow():
        VoucherDebitLine | null
    {
        return this.rows.find(row => row.Mode === 'EMI') ?? null;
    }

    // The page's bell (Sales Invoice : Payment Desk header) opens
    // the preview : each new number = one click
    @Input()
    set emiPreviewTick
    (
        value:
            number
    )
    {
        // (bound by the page : the page has its own bell)
        this.hostBell =
            true;

        if
        (
            value > 0
            &&
            value !== this.emiPreviewSeen
            &&
            this.emiRow
        )
        {
            this.previewRow =
                this.emiRow;

            this.emiPreviewOpen =
                true;

            this.cdr.markForCheck();
        }

        this.emiPreviewSeen =
            value;
    }

    private emiPreviewSeen = 0;

    // View (a row) or the desk's bell (no row : the selected row
    // when it has figures, else the first one that has)
    openEmiPreview
    (
        row?:
            VoucherDebitLine
    ):
        void
    {
        const selected =
            this.selectedIndex >= 0 ? this.rows[this.selectedIndex] : null;

        this.previewRow =
            row
            ?? (this.hasOnTop(selected) ? selected : null)
            ?? this.onTopRows[0]
            ?? this.emiRow;

        if (!this.previewRow)
        {
            return;
        }

        this.bellSeenKey =
            this.bellKey;

        this.emiPreviewOpen =
            true;

        this.cdr.markForCheck();
    }

    // Several rows with figures : switch on the preview
    showPreviewOf
    (
        row:
            VoucherDebitLine
    ):
        void
    {
        this.previewRow =
            row;

        this.cdr.markForCheck();
    }

    closeEmiPreview():
        void
    {
        this.emiPreviewOpen =
            false;

        this.cdr.markForCheck();
    }

    emiSummary
    (
        row:
            VoucherDebitLine
    ):
        string
    {
        const deduction =
            roundMoney((Number(row.ChargeAmount) || 0) + (Number(row.InterestAmount) || 0));

        if (!(deduction > 0))
        {
            return '';
        }

        const onTop =
            customerOnTop(row);

        return `Card swiped ${formatMoney(roundMoney(row.Amount + onTop))} · bank keeps ${formatMoney(deduction)} · bank sends ${formatMoney(roundMoney(row.Amount + onTop - deduction))} · customer pays ${formatMoney(onTop)} on top · company bears ${formatMoney(roundMoney(deduction - onTop))}`;
    }

    // Total charged on the platform (editable)
    onTotalChargedText
    (
        input:
            string | number
    ):
        void
    {
        const text =
            String(input ?? '');

        this.totalChargedText =
            text;

        this.update(
            row =>
                row.TotalCharged =
                    roundMoney(
                        parseMoney(text)
                    )
        );
    }


    //===========================================================
    // Emit
    //===========================================================

    private emitLines():
        void
    {
        const lines =
            this.rows.map
            (
                row =>
                ({
                    ...row
                })
            );

        // After the current change-detection pass
        queueMicrotask(
            () =>
                this.linesChange.emit(
                    lines
                )
        );

        this.emitValid();

        this.cdr.markForCheck();
    }

    private emitValid():
        void
    {
        const valid =
            this.allComplete;

        queueMicrotask(
            () =>
                this.validChange.emit(
                    valid
                )
        );
    }
}