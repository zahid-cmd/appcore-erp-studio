//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    DestroyRef,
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
    ActivatedRoute,
    Router
}
from '@angular/router';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import { PageHeaderComponent } from '../../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../../shared/components/layout/page-canvas/page-canvas';
import { ControlTab, ControlTabsComponent } from '../../../../../shared/components/controls/control-tabs/control-tabs';
import { DropdownComponent } from '../../../../../shared/components/controls/dropdown/dropdown';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';
import { TextboxComponent } from '../../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent, ListTableRowAction, ListTableRowActionEvent } from '../../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { PaymentDeskComponent } from '../../../../../shared/components/accounting/payment-desk/payment-desk';
import { AccountingLookupService } from '../../../../../shared/components/accounting/accounting-lookup.service';
import { AuthenticationStorageService } from '../../../../../core/authentication/authentication-storage.service';

import
{
    PaymentMode,
    VoucherDebitLine,
    VoucherLedger,
    debitDetailIssue,
    emptyDebitLine,
    isDebitRowReady,
    needsDetails
}
from '../../../../../shared/components/accounting/accounting.models';

// (the progress bar of the payment pages)
import { AppProgressService as HrProgressService } from '../../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import
{
    REGISTRATION_FEE_TYPES,
    RegistrationFeeCandidate,
    RegistrationFeeEntry,
    RegistrationFeeType,
    RegistrationFeeTypeOption,
    regFeeHoldText
}
from '../../models/registration-fees.model';

import
{
    regPayDay,
    regPayMoney,
    regPayToDate,
    regPayToText
}
from '../../models/registration-payments.model';

import
{
    RegistrationFeesService
}
from '../../services/registration-fees.service';


type ListRow =
    RegistrationFeeEntry
    &
    {
        DateText: string;
        AmountText: string;
        InvoiceText: string;
        StatusText: string;
        StatusColor: string;
        // Cancellation : the money of the registration
        ReceivedText: string;
        RefundedText: string;
        ForfeitedText: string;
        HeldText: string;
    };


// The money account of each payment mode : Cash, Bank and MFS only
const MODE_LEDGER_TYPES:
    Record<string, string> =
{
    Cash:'Cash',
    Bank:'Bank',
    MFS:'MFS'
};

const MODES:
    PaymentMode[] =
    ['Cash', 'Bank', 'MFS'];

const PAGE =
    'Registration Fees';

// The page : list?tab=<type> and add/<type>
const BASE =
    '/registration-management/registration-control/registration-fees';

const money2 =
    (value: number): number => Math.round((Number(value) || 0) * 100) / 100;

// What each type is, in a line
const TYPE_NOTES:
    Record<RegistrationFeeType, string> =
{
    Collection:'The money received for registrations not cancelled. Cancel on a row cancels the registration of that chassis : all its collections move to the Cancellation tab, the money is held.',
    Cancellation:'One row per cancelled chassis : received, refunded, forfeited and the balance. The balance is refunded or forfeited, in any mix, until it is nil.',
    Refund:'Gives the balance of a cancelled registration back to the customer. A Payment Voucher is written and posted.',
    Forfeiture:'The company keeps the balance of a cancelled registration. A Journal Voucher is written and posted (ledger : Posting Setup, Registration Fees Forfeited).'
};

// The rules of each type, shown on its form
const RULES:
    Record<RegistrationFeeType, string[]> =
{
    Collection:
    [
        'A partly paid registration : any amount up to its due, as many times as needed.',
        'A bike with no registration yet : choose the type and the fees (between the minimum and the maximum), then receive them in full or in part.',
        'A credit sale whose customer still has a due is Locked : it is not listed until that due is collected.',
        'A Receipt Voucher is written and posted : cash / bank / MFS debited, the registration collection ledger credited.',
        'Fully collected : the registration goes to Registration Profiles and leaves Customer Files.',
        'Cancel (row button) cancels the registration of the chassis, not one payment : ALL its collections move to the Cancellation tab.',
        'The receipts stay : the money is held as the balance of the chassis, then refunded or forfeited.',
        'A wrong collection : cancel the registration, then refund the money.'
    ],
    Cancellation:
    [
        'Only while nothing is paid to BRTA for the registration (before its Registration Fees are paid on Registration Payments).',
        'A reason is required (at least 5 characters).',
        'Registrations with money collected and not cancelled are listed : the same as Cancel on a Collection row.',
        'No voucher is written. Money already received stays held by the company until it is refunded or forfeited.',
        'The Customer File goes back to Open (no registration fee) : a name transfer is possible again.',
        'A cancellation is not taken back. To register the bike again, take a new registration on Collection.'
    ],
    Refund:
    [
        'Only cancelled registrations with a balance are listed : fully refunded or forfeited ones are not.',
        'Any amount up to the balance : in full or in parts. The rest can be forfeited.',
        'A reason is required (at least 5 characters).',
        'Paid by Cash, Bank or MFS only.',
        'A Payment Voucher is written and posted : the registration collection ledger debited, cash / bank / MFS credited.',
        'Balance = received - refunded - forfeited. A refund can be cancelled from the list (reason needed) : its voucher is reversed, the money goes back to the balance.'
    ],
    Forfeiture:
    [
        'Only cancelled registrations with a balance are listed : fully refunded or forfeited ones are not.',
        'Any amount up to the balance : in full or in parts. The rest can be refunded.',
        'A reason is required (at least 5 characters).',
        'A Journal Voucher is written and posted : the registration collection ledger debited, Registration Fees Forfeited credited.',
        'The forfeiture ledger is chosen once on Settings > Account Settings > Posting Setup; until then a forfeiture is not saved.',
        'Balance = received - refunded - forfeited. A forfeiture can be cancelled from the list (reason needed) : its voucher is reversed, the money goes back to the balance.'
    ]
};

const VOUCHER_KEYS:
    Record<string, string> =
{
    Receipt:'receipt-voucher',
    Payment:'payment-voucher',
    Journal:'journal-voucher'
};


//===============================================================
// Registration Fees (hand-written page, NO Code Sync) :
// Registration Management > Registration Control.
//
//   list   the entries, a tab for each type : Collection,
//          Cancellation, Refund, Forfeiture. A row prints its
//          voucher; a Collection / Refund / Forfeiture can be
//          cancelled (its voucher too).
//   add    an entry of the tab's type : the registration is
//          picked, then the date, the amount and the remarks.
//          Collection and Refund also take the money rows (Cash /
//          Bank / MFS, with the Payment Desk for the details).
//===============================================================

@Component(
{
    selector:'registration-fees',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        DropdownComponent,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        PaymentDeskComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./registration-fees.html',
    styleUrl:'./registration-fees.css'
})
export class RegistrationFeesPage
implements OnInit
{
    private readonly service = inject(RegistrationFeesService);
    private readonly lookup = inject(AccountingLookupService);

    // The branch of the login : the money accounts offered are the
    // ones of this branch (owner 2026-12-08 : Head Office petty cash
    // showed at a showroom)
    private readonly moneyBranch =
        String(inject(AuthenticationStorageService).getUser()?.branchName ?? '').trim().toUpperCase();
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progressDialog = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'Registration Fees';
    readonly subtitle = 'Collection, cancellation, refund and forfeiture of the registration fees of a sale';
    readonly icon = 'fas fa-hand-holding-dollar';

    mode:
        'list' | 'add' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly asDate = regPayToDate;

    money(value: number): string
    {
        return regPayMoney(value);
    }

    holdText(state: string): string
    {
        return regFeeHoldText(state);
    }

    //===========================================================
    // The list
    //===========================================================

    readonly listConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:true,
        reserveFooterSpace:true,
        bodyScrollable:true,
        fixedHeight:true,
        visibleRows:10,
        rowHeight:32,
        headerHeight:36,
        footerHeight:56
    };

    readonly formConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:false,
        reserveFooterSpace:false,
        bodyScrollable:true,
        fixedHeight:true
    };

    private all:
        ListRow[] = [];

    rows:
        ListRow[] = [];

    private today =
        regPayToText(new Date());

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    statusFilter =
        '';

    // A tab for each type
    readonly tabs:
        ControlTab[] =
        REGISTRATION_FEE_TYPES.map(x => ({ id:x, label:x }));

    selectedTab:
        RegistrationFeeType = 'Collection';

    get typeNote(): string
    {
        return TYPE_NOTES[this.selectedTab];
    }

    // the Active / Cancelled filter : Refund and Forfeiture
    get hasStatusFilter(): boolean
    {
        return this.selectedTab === 'Refund' || this.selectedTab === 'Forfeiture';
    }

    get hasMoney(): boolean
    {
        return this.selectedTab !== 'Cancellation';
    }

    // Collection and Refund : money comes in / goes out
    get hasDesk(): boolean
    {
        return this.selectedTab === 'Collection' || this.selectedTab === 'Refund';
    }

    readonly statusItems =
    [
        { label:'All Status', value:'' },
        { label:'Active', value:'active' },
        { label:'Cancelled', value:'cancelled' }
    ];

    summaryItems:
        { label: string; value: string }[] = [];

    readonly actions:
        ListTableActions =
    {
        view:false,
        edit:false,
        delete:false
    };

    readonly rowActions:
        ListTableRowAction[] =
    [
        // (2026-11-24) the registration of the entry : its
        // Registration Profile (fees, collected, held, history)
        {
            key:'registration',
            icon:'fas fa-id-card',
            title:'View the registration',
            tone:'primary',
            visible:(row: ListRow) => !!row.ProfilePublicId
        },
        {
            key:'print',
            icon:'fas fa-print',
            title:'Print the voucher of the entry',
            tone:'primary',
            visible:(row: ListRow) => !!row.VoucherPublicId
        },
        // (owner 2026-11-24) Collection : cancel the registration
        // of the chassis; all its collections go to Cancellation
        {
            key:'cancelRegistration',
            icon:'fas fa-ban',
            title:'Cancel the registration (all collections of the chassis)',
            tone:'danger',
            visible:(row: ListRow) =>
                row.EntryType === 'Collection' && !row.IsCancelled && row.ProfileStatus === 'Pending'
        },
        // Cancellation : settle the balance
        {
            key:'refund',
            icon:'fas fa-hand-holding-dollar',
            title:'Refund the balance',
            tone:'primary',
            visible:(row: ListRow) => row.EntryType === 'Cancellation' && row.Held > 0
        },
        {
            key:'forfeit',
            icon:'fas fa-scale-balanced',
            title:'Forfeit the balance',
            tone:'primary',
            visible:(row: ListRow) => row.EntryType === 'Cancellation' && row.Held > 0
        },
        // (owner 2026-11-25) Refund / Forfeiture : cancelled, its
        // voucher reversed, the money back in the balance
        {
            key:'void',
            icon:'fas fa-ban',
            title:'Cancel this entry : its voucher is reversed, the money goes back to the balance',
            tone:'danger',
            visible:(row: ListRow) =>
                !row.IsCancelled && (row.EntryType === 'Refund' || row.EntryType === 'Forfeiture')
        }
    ];

    private readonly moneyColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Entry No', field:'Code', width:'200px', align:'center' },
        { header:'Date', field:'DateText', width:'105px', align:'center' },
        { header:'Customer', field:'CustomerName', width:'190px', align:'left' },
        { header:'Invoice', field:'InvoiceText', width:'190px', align:'left' },
        { header:'Chassis', field:'ChassisNo', width:'170px', align:'left' },
        { header:'Amount', field:'AmountText', width:'120px', align:'right' },
        { header:'Modes', field:'PaymentModes', width:'110px', align:'left' },
        { header:'Voucher', field:'VoucherNo', width:'190px', align:'center' },
        { header:'Status', field:'StatusText', width:'110px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'150px', align:'center' }
    ];

    private readonly cancellationColumns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Entry No', field:'Code', width:'200px', align:'center' },
        { header:'Date', field:'DateText', width:'105px', align:'center' },
        { header:'Customer', field:'CustomerName', width:'180px', align:'left' },
        { header:'Chassis', field:'ChassisNo', width:'165px', align:'left' },
        { header:'Received', field:'ReceivedText', width:'110px', align:'right' },
        { header:'Refunded', field:'RefundedText', width:'110px', align:'right' },
        { header:'Forfeited', field:'ForfeitedText', width:'110px', align:'right' },
        { header:'Balance', field:'HeldText', width:'110px', align:'right' },
        { header:'Status', field:'StatusText', width:'125px', align:'left', dotField:'StatusColor' },
        { header:'Reason', field:'Remarks', width:'200px', align:'left' },
        { header:'Actions', field:'actions', type:'actions', width:'130px', align:'center' }
    ];

    get columns(): ListTableColumn[]
    {
        return this.selectedTab === 'Cancellation'
            ? this.cancellationColumns
            : this.moneyColumns;
    }

    //===========================================================
    // Add
    //===========================================================

    private candidates:
        RegistrationFeeCandidate[] = [];

    candidatesLoading =
        false;

    pickId =
        '';

    entryDate =
        regPayToText(new Date());

    amountText =
        '';

    remarks =
        '';

    // A bike with no registration yet is picked by its file
    private static keyOf(x: RegistrationFeeCandidate): string
    {
        return x.IsNew ? `file:${x.CustomerFilePublicId}` : x.PublicId;
    }

    // Where the registration stands, at the end of its line in
    // the dropdown
    private pickNote(x: RegistrationFeeCandidate): string
    {
        if (x.IsNew)
        {
            return 'no registration yet';
        }

        if (this.selectedTab === 'Collection')
        {
            return `partially collected \u00b7 due ${regPayMoney(x.Due)}`;
        }

        if (this.selectedTab === 'Cancellation')
        {
            return regFeeHoldText(x.HoldState).toLowerCase();
        }

        return `cancelled \u00b7 held ${regPayMoney(x.Held)}`;
    }

    get pickItems(): { label: string; value: string }[]
    {
        return this.candidates.map(x => ({
            label:`${x.CustomerName}  |  ${x.SalesInvoiceNo || x.ProfileNo}  |  ${x.ChassisNo}  |  ${this.pickNote(x)}`,
            value:RegistrationFeesPage.keyOf(x)
        }));
    }

    get picked(): RegistrationFeeCandidate | null
    {
        return this.candidates.find(x => RegistrationFeesPage.keyOf(x) === this.pickId) ?? null;
    }

    //-----------------------------------------------------------
    // Collection for a bike with no registration yet (owner
    // 2026-11-23) : the type and the fees are fixed here
    //-----------------------------------------------------------

    private typeOptions:
        RegistrationFeeTypeOption[] = [];

    regTypeId =
        0;

    regFeesText =
        '';

    get isNew(): boolean
    {
        return this.selectedTab === 'Collection' && !!this.picked?.IsNew;
    }

    // The types the bike can take (its power)
    get typeItems(): { label: string; value: number }[]
    {
        const power = (this.picked?.VehiclePower ?? '').toLowerCase();

        return this.typeOptions
            .filter(x => !x.VehiclePower || !power || x.VehiclePower.toLowerCase() === power)
            .map(x => ({ label:x.Name, value:x.RegistrationTypeId }));
    }

    get regType(): RegistrationFeeTypeOption | null
    {
        return this.typeOptions.find(x => x.RegistrationTypeId === this.regTypeId) ?? null;
    }

    get regFees(): number
    {
        return money2(Number(String(this.regFeesText ?? '').replace(/,/g, '')));
    }

    get regFeesHint(): string
    {
        const type = this.regType;

        return type
            ? `${regPayMoney(type.Minimum)} to ${regPayMoney(type.Maximum)}`
            : 'Pick the type first';
    }

    // The most this entry can take
    get maxAmount(): number
    {
        const row = this.picked;

        return !row ? 0 : row.IsNew ? this.regFees : row.MaxAmount;
    }

    private loadTypes():
        void
    {
        this.service
            .getTypes(this.entryDate)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.typeOptions = rows;

                    if (this.regTypeId && !this.regType)
                    {
                        this.regTypeId = 0;
                    }

                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The registration types could not be loaded.')
            });
    }

    // Partial Payment (as on the Registration pop-up of the Sales
    // Invoice) : off, the fees are received in full now; on, the
    // amount received now is typed. A registration that was partly
    // paid before shows it on, locked.
    partialOn =
        false;

    get partialShown(): boolean
    {
        if (this.isNew)
        {
            return this.partialOn;
        }

        // Collection : partly paid before. Refund / Forfeiture : as
        // it was received
        const row = this.picked;

        return this.selectedTab === 'Collection' || (!!row && row.Collected < row.Amount);
    }

    // The amount of the entry, by its type
    get nowLabel(): string
    {
        return this.selectedTab === 'Refund' ? 'Refund Now (Tk)'
            : this.selectedTab === 'Forfeiture' ? 'Forfeit Now (Tk)'
            : this.selectedTab === 'Cancellation' ? 'Money Held (Tk)'
            : 'Received Now (Tk)';
    }

    get nowBoxLabel(): string
    {
        return this.selectedTab === 'Refund' ? 'Refund now'
            : this.selectedTab === 'Forfeiture' ? 'Forfeit now'
            : this.selectedTab === 'Cancellation' ? 'Money held'
            : 'Received now';
    }

    get afterLabel(): string
    {
        return this.selectedTab === 'Collection' ? 'Due after this'
            : this.selectedTab === 'Cancellation' ? 'To refund or forfeit'
            : 'Held after this';
    }

    // The rules of the tab (the right section, at the bottom)
    get rules(): string[]
    {
        return RULES[this.selectedTab];
    }

    // The type of the bar : the one picked (new), else the one
    // settled before
    get barType(): RegistrationFeeTypeOption | null
    {
        const row = this.picked;

        if (!row)
        {
            return null;
        }

        return row.IsNew
            ? this.regType
            : this.typeOptions.find(x => x.RegistrationTypeId === row.RegistrationTypeId) ?? null;
    }

    // The registration fees shown : typed (new), else settled before
    get feesShown(): number
    {
        const row = this.picked;

        return !row ? 0 : row.IsNew ? this.regFees : row.Amount;
    }

    get barPercent(): number
    {
        const type = this.barType;

        if (!type || type.Maximum <= type.Minimum)
        {
            return 100;
        }

        return Math.max(0, Math.min(100, (this.feesShown - type.Minimum) * 100 / (type.Maximum - type.Minimum)));
    }

    // Left to collect after this entry
    get dueAfter(): number
    {
        const row = this.picked;

        if (!row)
        {
            return 0;
        }

        // Refund / Forfeiture : what the company still holds
        if (this.selectedTab !== 'Collection')
        {
            return money2(Math.max(0, row.Held - this.amount));
        }

        return money2(Math.max(0, (row.IsNew ? this.regFees : row.Due) - this.amount));
    }

    get powerHint(): string
    {
        const power = this.picked?.VehiclePower ?? '';

        return power ? `${power} bike : its ${power} registration types are listed.` : '';
    }

    // The fees changed : with Partial Payment off they are
    // received in full now
    private afterFees():
        void
    {
        if (!this.partialOn)
        {
            this.amountText = this.regFees > 0 ? String(this.regFees) : '';
            this.clearDesk();
        }
        else if (this.amount > this.regFees || this.deskTotal > this.amount)
        {
            this.amountText = '';
            this.clearDesk();
        }

        this.afterAmounts();
    }

    onRegType(value: any):
        void
    {
        this.regTypeId = Number(value) || 0;

        // the fees start with the type's maximum (as on the invoice)
        const type = this.regType;

        this.regFeesText = type ? String(type.Maximum) : '';
        this.afterFees();
    }

    onRegFees(value: any):
        void
    {
        this.regFeesText = String(value ?? '');
        this.afterFees();
    }

    // The bar (range input) moves the fees
    onRegSlide(event: Event):
        void
    {
        const value =
            Number((event.target as HTMLInputElement)?.value);

        if (Number.isFinite(value))
        {
            this.regFeesText = String(Math.round(value));
        }

        this.afterFees();
    }

    togglePartial():
        void
    {
        if (!this.isNew)
        {
            return;
        }

        this.partialOn = !this.partialOn;
        this.amountText = this.partialOn ? '' : (this.regFees > 0 ? String(this.regFees) : '');
        this.clearDesk();
        this.afterAmounts();
    }

    get amount(): number
    {
        return money2(Number(String(this.amountText ?? '').replace(/,/g, '')));
    }

    // Refund / Forfeiture need a reason; so does a Cancellation
    get remarksRequired(): boolean
    {
        return this.selectedTab !== 'Collection';
    }

    get remarksLabel(): string
    {
        return this.selectedTab === 'Collection' ? 'Remarks' : 'Reason';
    }

    get saveText(): string
    {
        return this.selectedTab === 'Collection' ? 'Collect'
            : this.selectedTab === 'Cancellation' ? 'Cancel Registration'
            : this.selectedTab === 'Refund' ? 'Refund'
            : 'Forfeit';
    }

    //-----------------------------------------------------------
    // The money : payment mode rows, then the Payment Desk for the
    // details of the MFS rows
    //-----------------------------------------------------------

    private ledgers:
        VoucherLedger[] = [];

    deskRows:
        VoucherDebitLine[] = [];

    deskInput:
        VoucherDebitLine[] = [];

    deskMode:
        PaymentMode = 'Cash';

    deskLedgerCode =
        '';

    deskAmountText =
        '';

    readonly modeItems =
        MODES.map(x => ({ label:x, value:x }));

    // Collection : the accounts money is received in; Refund : the
    // accounts money is paid from
    get ledgerItems(): { label: string; value: string }[]
    {
        const type = MODE_LEDGER_TYPES[this.deskMode] ?? '';
        const receipt = this.selectedTab === 'Collection';

        return this.ledgers
            .filter(x =>
                x.LedgerType === type
                &&
                x.IsActive
                &&
                (receipt ? x.CollectionAccount : x.PaymentAccount))
            .filter
            (
                x =>
                {
                    // cash : this branch only; bank / MFS of another
                    // branch only when not kept for that branch alone
                    if (!this.moneyBranch)
                    {
                        return true;
                    }

                    const own = (x.Branch ?? '').trim().toUpperCase() === this.moneyBranch;

                    return type === 'Cash' ? own : !x.BranchExclusive || own;
                }
            )
            .map(x => ({ label:x.LedgerName, value:x.LedgerCode }));
    }

    get deskTotal(): number
    {
        return money2(this.deskRows.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0));
    }

    get deskRemaining(): number
    {
        return money2(Math.max(0, this.amount - this.deskTotal));
    }

    get deskAllReady(): boolean
    {
        return this.deskRows.every(x => isDebitRowReady(x));
    }

    // The Payment Desk is a pop-up (as on the voucher pages) :
    // Okay keeps the details, Close leaves them as they were
    deskOpen =
        false;

    private deskBefore:
        VoucherDebitLine[] = [];

    needsDesk(row: VoucherDebitLine): boolean
    {
        return needsDetails(row.Mode);
    }

    get deskDetailCount(): number
    {
        return this.deskRows.filter(x => needsDetails(x.Mode)).length;
    }

    get deskVerified(): number
    {
        return this.deskRows.filter(x => needsDetails(x.Mode) && isDebitRowReady(x)).length;
    }

    openDesk():
        void
    {
        this.deskBefore = this.deskRows.map(x => ({ ...x }));
        this.deskInput = this.deskRows.map(x => ({ ...x }));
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
        this.deskRows = this.deskBefore.map(x => ({ ...x }));
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskOpen = false;
        this.cdr.detectChanges();
    }

    rowState(row: VoucherDebitLine): string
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

    //-----------------------------------------------------------
    // Cancel an entry (pop-up with the reason)
    //-----------------------------------------------------------

    cancelRow:
        ListRow | null = null;

    // registration : the chassis is cancelled (a Cancellation
    // entry); void : only this entry and its voucher
    cancelKind:
        'registration' | 'void' = 'void';

    cancelReason =
        '';

    // Cancel the registration : the collections that move with it
    get cancelCollections(): ListRow[]
    {
        const row = this.cancelRow;

        return !row
            ? []
            : this.all.filter(x =>
                x.EntryType === 'Collection'
                && !x.IsCancelled
                && x.ProfilePublicId === row.ProfilePublicId);
    }

    get cancelTitle(): string
    {
        const row = this.cancelRow;

        return !row ? ''
            : this.cancelKind === 'registration'
                ? `Cancel the registration of ${row.ChassisNo}`
                : `Cancel ${row.Code}`;
    }

    get cancelNote(): string
    {
        const row = this.cancelRow;

        if (!row)
        {
            return '';
        }

        if (this.cancelKind === 'registration')
        {
            const list = this.cancelCollections;
            const total = list.reduce((sum, x) => sum + x.Amount, 0);

            return `${row.CustomerName} : ${list.length} collection${list.length === 1 ? '' : 's'} (Tk ${regPayMoney(total)}`
                + `${row.Received > total ? ', Tk ' + regPayMoney(row.Received) + ' received in all' : ''}) move to Cancellation. `
                + 'The receipts stay; the balance is then refunded or forfeited.';
        }

        return `${row.EntryType} of Tk ${regPayMoney(row.Amount)} : ${row.CustomerName}. Its voucher is reversed and Tk ${regPayMoney(row.Amount)} goes back to the balance of ${row.ChassisNo}.`;
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        // list?tab=<type> / add/<type> : the tab comes with the address
        const wanted =
            (this.route.snapshot.paramMap.get('type')
                ?? this.route.snapshot.queryParamMap.get('tab')
                ?? '').toLowerCase();

        this.selectedTab =
            REGISTRATION_FEE_TYPES.find(x => x.toLowerCase() === wanted) ?? 'Collection';

        if (this.router.url.toLowerCase().includes('/add/'))
        {
            this.startAdd();
        }
        else
        {
            this.loadList();
        }

        this.lookup
            .getLedgers(true)
            .subscribe(
            {
                next:ledgers =>
                {
                    this.ledgers = ledgers ?? [];
                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The money accounts could not be loaded.')
            });
    }

    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .getPage()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:page =>
                {
                    this.today = page.Today || this.today;

                    this.all =
                        page.Entries.map(x => ({
                            ...x,
                            DateText:regPayDay(x.EntryDate),
                            AmountText:regPayMoney(x.Amount),
                            InvoiceText:x.SalesInvoiceNo || x.ProfileNo,
                            ...RegistrationFeesPage.statusOf(x),
                            ReceivedText:regPayMoney(x.Received ?? 0),
                            RefundedText:regPayMoney(x.Refunded ?? 0),
                            ForfeitedText:regPayMoney(x.Forfeited ?? 0),
                            HeldText:regPayMoney(x.Held ?? 0)
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The registration fees could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    // A money entry : Active / Voided. A Cancellation : where its
    // balance stands.
    private static statusOf(x: RegistrationFeeEntry): { StatusText: string; StatusColor: string }
    {
        if (x.EntryType === 'Cancellation')
        {
            // the API sends no money yet (not rebuilt)
            if (x.Received === undefined || x.Received === null)
            {
                return { StatusText:'API update needed', StatusColor:'#64748b' };
            }

            // every receipt of it was voided : no money to settle
            if ((x.Received ?? 0) <= 0)
            {
                return { StatusText:'No money held', StatusColor:'#64748b' };
            }

            const settled = (x.Refunded ?? 0) + (x.Forfeited ?? 0);

            return (x.Held ?? 0) <= 0
                ? { StatusText:'Settled', StatusColor:'#047857' }
                : settled > 0
                    ? { StatusText:'Partly settled', StatusColor:'#b45309' }
                    : { StatusText:'Balance held', StatusColor:'#b4232c' };
        }

        return x.IsCancelled
            ? { StatusText:'Cancelled', StatusColor:'#b4232c' }
            : { StatusText:'Active', StatusColor:'#047857' };
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const matched =
            this.all.filter(x =>
                x.EntryType === this.selectedTab
                &&
                // (owner 2026-11-25) the collections of a cancelled
                // registration are on the Cancellation tab
                !(x.EntryType === 'Collection' && x.ProfileStatus === 'Cancelled')
                &&
                (x.EntryType !== 'Collection' || !x.IsCancelled)
                &&
                (!this.hasStatusFilter || !this.statusFilter || (this.statusFilter === 'cancelled') === x.IsCancelled)
                &&
                (!find || [x.Code, x.DateText, x.CustomerName, x.CustomerPhone, x.SalesInvoiceNo, x.ProfileNo, x.ChassisNo, x.ModelName, x.PaymentModes, x.VoucherNo, x.Remarks]
                    .some(v => (v ?? '').toLowerCase().includes(find))));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        const live = matched.filter(x => !x.IsCancelled);

        this.summaryItems =
            this.selectedTab === 'Cancellation'
                ? [
                    { label:'Cancelled registrations', value:live.length.toLocaleString('en-US') },
                    { label:'Received', value:`Tk ${regPayMoney(live.reduce((sum, x) => sum + (x.Received ?? 0), 0))}` },
                    { label:'Refunded', value:`Tk ${regPayMoney(live.reduce((sum, x) => sum + (x.Refunded ?? 0), 0))}` },
                    { label:'Forfeited', value:`Tk ${regPayMoney(live.reduce((sum, x) => sum + (x.Forfeited ?? 0), 0))}` },
                    { label:'Balance', value:`Tk ${regPayMoney(live.reduce((sum, x) => sum + (x.Held ?? 0), 0))}` }
                ]
                : [
                    { label:'Entries', value:live.length.toLocaleString('en-US') },
                    { label:'Cancelled', value:(matched.length - live.length).toLocaleString('en-US') },
                    { label:this.selectedTab, value:`Tk ${regPayMoney(live.reduce((sum, x) => sum + x.Amount, 0))}` }
                ];

        this.cdr.detectChanges();
    }

    onTab(value: string):
        void
    {
        this.selectedTab =
            (REGISTRATION_FEE_TYPES.find(x => x === value) ?? 'Collection');

        this.currentPage = 1;
        this.apply();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
        this.currentPage = 1;
        this.apply();
    }

    onStatusFilter(value: any):
        void
    {
        this.statusFilter = String(value ?? '');
        this.currentPage = 1;
        this.apply();
    }

    onPageChange(page: number):
        void
    {
        this.currentPage = page;
        this.apply();
    }

    onPageSizeChange(size: number):
        void
    {
        this.pageSize = size;
        this.currentPage = 1;
        this.apply();
    }

    onSort(_event: any):
        void
    {
        // Newest first
    }

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        const row = event.row as ListRow;

        if (event.key === 'registration')
        {
            void this.router.navigate(
                ['/registration-management/registration-control/registration-profiles/view', row.ProfilePublicId]);
        }
        else if (event.key === 'print')
        {
            this.printVoucher(row);
        }
        else if (event.key === 'cancelRegistration' || event.key === 'void')
        {
            this.cancelKind = event.key === 'void' ? 'void' : 'registration';
            this.cancelRow = row;
            this.cancelReason = '';
            this.cdr.detectChanges();
        }
        else if (event.key === 'refund' || event.key === 'forfeit')
        {
            // the add page, with this registration picked
            void this.router.navigate(
                [BASE, 'add', event.key === 'refund' ? 'Refund' : 'Forfeiture'],
                { queryParams:{ profile:row.ProfilePublicId } });
        }
    }

    // An entry prints as its voucher : the standard voucher format
    // of the Print Engine
    private printVoucher(row: ListRow):
        void
    {
        const key = VOUCHER_KEYS[row.VoucherType] ?? '';

        if (!key || !row.VoucherPublicId)
        {
            this.toast.error('Print', `${row.Code} has no voucher to print.`);
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', key, row.VoucherPublicId],
                    { queryParams:{ doc:'all' } }));

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print', 'The browser blocked the print window : allow pop-ups for this site.');
        }
    }

    //===========================================================
    // Cancel an entry
    //===========================================================

    onCancelReason(value: any):
        void
    {
        this.cancelReason = String(value ?? '');
    }

    keepEntry():
        void
    {
        this.cancelRow = null;
        this.cdr.detectChanges();
    }

    confirmCancel():
        void
    {
        const row = this.cancelRow;

        if (!row || this.isSaving)
        {
            return;
        }

        const reason =
            this.cancelReason.trim();

        if (reason.length < 5)
        {
            this.toast.error(PAGE, 'Write the reason (at least 5 characters).');
            return;
        }

        this.isSaving = true;

        // Cancel the registration : a Cancellation entry for the
        // chassis (the same as Add Cancellation)
        if (this.cancelKind === 'registration')
        {
            this.progressDialog.show('Saving', `Cancelling the registration of ${row.ChassisNo}...`, false);

            this.service
                .create(
                {
                    EntryType:'Cancellation',
                    ProfilePublicId:row.ProfilePublicId,
                    CustomerFilePublicId:null,
                    RegistrationTypeId:0,
                    RegistrationAmount:0,
                    EntryDate:this.today,
                    Amount:0,
                    Remarks:reason,
                    Debits:[],
                    Credits:[]
                })
                .subscribe(
                {
                    next:entry =>
                        this.progressDialog.finish(() =>
                        {
                            this.isSaving = false;
                            this.cancelRow = null;
                            this.toast.success('Cancelled', `${row.ChassisNo} : registration cancelled (${entry.Code}). Its collections are on the Cancellation tab.`);
                            this.selectedTab = 'Cancellation';
                            void this.router.navigate([BASE, 'list'], { queryParams:{ tab:'Cancellation' }, replaceUrl:true });
                            this.loadList();
                        }),
                    error:error =>
                    {
                        this.progressDialog.fail();
                        this.isSaving = false;
                        this.toast.error('Error', error?.error?.message ?? 'The registration could not be cancelled.');
                        this.cdr.detectChanges();
                    }
                });

            return;
        }

        this.progressDialog.show('Saving', `Cancelling ${row.Code} and its voucher...`, false);

        this.service
            .cancel(row.PublicId, reason)
            .subscribe(
            {
                next:() =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.cancelRow = null;
                        this.toast.success('Cancelled', `${row.Code}${row.VoucherNo ? ' and voucher ' + row.VoucherNo : ''} cancelled : Tk ${regPayMoney(row.Amount)} is back in the balance.`);
                        this.loadList();
                    }),
                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The entry could not be cancelled.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Add
    //===========================================================

    // Add : a page of its own (add/<type>)
    add():
        void
    {
        void this.router.navigate([BASE, 'add', this.selectedTab]);
    }

    private startAdd():
        void
    {
        this.mode = 'add';
        this.pickId = '';
        this.entryDate = this.today;
        this.amountText = '';
        this.remarks = '';
        this.regTypeId = 0;
        this.regFeesText = '';
        this.partialOn = false;
        this.clearDesk();
        this.loadCandidates();

        // (the minimum .. maximum of the types : the bar)
        this.loadTypes();
    }

    // Back to the list, on the tab of the entry
    goToList():
        void
    {
        this.deskOpen = false;

        void this.router.navigate([BASE, 'list'], { queryParams:{ tab:this.selectedTab } });
    }

    private loadCandidates():
        void
    {
        this.candidates = [];
        this.candidatesLoading = true;
        this.cdr.detectChanges();

        this.service
            .getCandidates(this.selectedTab)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.candidates = rows;
                    this.candidatesLoading = false;

                    // from a Cancellation row (Refund / Forfeit) : the
                    // registration comes picked
                    const wanted =
                        this.route.snapshot.queryParamMap.get('profile') ?? '';

                    if (wanted && rows.some(x => !x.IsNew && x.PublicId === wanted))
                    {
                        this.onPick(wanted);
                    }

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.candidatesLoading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The registrations could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    get pickPlaceholder(): string
    {
        if (this.candidatesLoading)
        {
            return 'Loading...';
        }

        if (this.candidates.length > 0)
        {
            return 'Search customer, invoice, chassis';
        }

        return this.selectedTab === 'Collection' ? 'Nothing to collect'
            : this.selectedTab === 'Cancellation' ? 'No registration can be cancelled'
            : 'No cancelled registration has a balance';
    }

    // The registration picked : the amount starts with the most
    // the entry can take
    onPick(value: any):
        void
    {
        this.pickId = String(value ?? '');

        const row = this.picked;

        this.regTypeId = 0;
        this.regFeesText = '';
        this.partialOn = false;

        this.amountText =
            row && this.hasMoney && row.MaxAmount > 0
                ? String(row.MaxAmount)
                : '';

        this.clearDesk();
        this.afterAmounts();
    }

    onDate(date: Date | null):
        void
    {
        this.entryDate = regPayToText(date);

        // the fee rows are by date
        if (this.entryDate)
        {
            this.loadTypes();
        }
    }

    onAmount(value: any):
        void
    {
        this.amountText = String(value ?? '');

        // the money rows no longer fit : start them again
        if (this.deskTotal > this.amount)
        {
            this.clearDesk();
        }

        this.afterAmounts();
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    // The amounts changed : the next payment mode row offers what
    // is left
    private afterAmounts():
        void
    {
        this.deskAmountText = this.deskRemaining > 0 ? String(this.deskRemaining) : '';
        this.cdr.detectChanges();
    }

    //===========================================================
    // Add : the money
    //===========================================================

    private clearDesk():
        void
    {
        this.deskRows = [];
        this.deskInput = [];
        this.deskAmountText = '';
        this.deskLedgerCode = '';
        this.deskOpen = false;
    }

    onDeskMode(value: any):
        void
    {
        this.deskMode = (String(value ?? 'Cash') as PaymentMode);
        this.deskLedgerCode = '';
        this.cdr.detectChanges();
    }

    onDeskLedger(value: any):
        void
    {
        this.deskLedgerCode = String(value ?? '');
        this.cdr.detectChanges();
    }

    onDeskAmount(value: any):
        void
    {
        this.deskAmountText = String(value ?? '');
    }

    addDeskRow():
        void
    {
        const ledger =
            this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if (!ledger)
        {
            this.toast.error(
                PAGE,
                this.selectedTab === 'Collection'
                    ? 'Pick the account the money is received in.'
                    : 'Pick the account the money goes out of.');

            return;
        }

        const amount =
            money2(Number(this.deskAmountText.replace(/,/g, '')));

        if (!(amount > 0))
        {
            this.toast.error(PAGE, 'Amount must be more than 0.');
            return;
        }

        if (amount > this.deskRemaining)
        {
            this.toast.error(PAGE, `Only Tk ${regPayMoney(this.deskRemaining)} is left.`);
            return;
        }

        const mode = this.deskMode;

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
            // MFS : the account's charge % (the amount on the desk);
            // the company bears it unless the desk says otherwise
            ChargePercent:mode === 'MFS' ? money2(ledger.ChargePercent) : 0,
            ChargeAmount:mode === 'MFS' ? money2(amount * (ledger.ChargePercent || 0) / 100) : 0,
            ChargeBorneBy:mode === 'MFS' ? 'Company' : ''
        };

        this.deskRows = [...this.deskRows, row];
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskLedgerCode = '';
        this.afterAmounts();

        // an MFS row : its details, at once
        if (needsDetails(mode))
        {
            this.openDesk();
        }
    }

    removeDeskRow(index: number):
        void
    {
        this.deskRows = this.deskRows.filter((_, i) => i !== index);
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.afterAmounts();
    }

    // The details typed on the Payment Desk (mode, account and
    // amount stay)
    onDeskChange(lines: VoucherDebitLine[]):
        void
    {
        this.deskRows = (lines ?? []).map(x => ({ ...x }));
        this.cdr.detectChanges();
    }

    onDeskValidChange(_value: boolean):
        void
    {
        this.cdr.detectChanges();
    }

    //===========================================================
    // Save
    //===========================================================

    private validate(): string
    {
        const row = this.picked;

        if (!row)
        {
            return 'Pick the registration (customer / invoice / chassis).';
        }

        if (!this.entryDate)
        {
            return 'Date is required.';
        }

        if (this.remarksRequired && this.remarks.trim().length < 5)
        {
            return 'Write the reason (at least 5 characters).';
        }

        if (!this.hasMoney)
        {
            return '';
        }

        if (this.isNew)
        {
            const type = this.regType;

            if (!type)
            {
                return 'Pick the registration type.';
            }

            if (this.regFees < type.Minimum || this.regFees > type.Maximum)
            {
                return `${type.Name} : the registration fees are between ${regPayMoney(type.Minimum)} and ${regPayMoney(type.Maximum)}.`;
            }
        }

        if (!(this.amount > 0))
        {
            return 'Amount must be more than 0.';
        }

        if (this.amount > this.maxAmount)
        {
            return this.isNew
                ? `The amount received cannot be more than the registration fees (Tk ${regPayMoney(this.maxAmount)}).`
                : this.selectedTab === 'Collection'
                    ? `Only Tk ${regPayMoney(this.maxAmount)} is due.`
                    : `Only Tk ${regPayMoney(this.maxAmount)} is held for this registration.`;
        }

        if (!this.hasDesk)
        {
            return '';
        }

        if (this.deskRows.length === 0)
        {
            return 'Add the payment mode : Cash, Bank or MFS.';
        }

        if (this.deskTotal !== this.amount)
        {
            return `The payment modes add up to Tk ${regPayMoney(this.deskTotal)}; the amount is Tk ${regPayMoney(this.amount)}.`;
        }

        const waiting =
            this.deskRows.find(x => !isDebitRowReady(x));

        if (waiting)
        {
            return `${waiting.Mode} ${waiting.LedgerName} : ${debitDetailIssue(waiting) || 'verify the row'} (open the Payment Desk on the row).`;
        }

        return '';
    }

    onSave():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        const problem =
            this.validate();

        if (problem)
        {
            this.toast.error('Validation', problem);
            return;
        }

        const row = this.picked!;
        const who = `${row.CustomerName} (${row.ChassisNo})`;
        const tk = `Tk ${regPayMoney(this.amount)}`;

        const question =
            this.isNew
                ? `Take the registration of ${who} : ${this.regType?.Name}, fees Tk ${regPayMoney(this.regFees)}, and collect ${tk} now? A Receipt Voucher is written and posted.`
            : this.selectedTab === 'Collection'
                ? `Collect ${tk} of the registration fees from ${who}? A Receipt Voucher is written and posted.`
            : this.selectedTab === 'Cancellation'
                ? `Cancel the registration of ${who}? This is not taken back. Money already received is then refunded or forfeited.`
            : this.selectedTab === 'Refund'
                ? `Refund ${tk} to ${who}? A Payment Voucher is written and posted.`
                : `Forfeit ${tk} of ${who}? The company keeps the money : a Journal Voucher is written and posted.`;

        this.confirmDialog.open(
            PAGE,
            question,
            () => this.save(),
            this.saveText,
            'Back',
            this.selectedTab === 'Collection' ? 'primary' : 'danger');
    }

    private save():
        void
    {
        const type = this.selectedTab;
        const fresh = this.isNew ? this.picked : null;

        this.isSaving = true;
        this.progressDialog.show('Saving', 'Saving the entry...', false);

        const money =
            this.deskRows.map(x => ({
                Mode:x.Mode,
                LedgerType:x.LedgerType,
                SubGroupCode:x.SubGroupCode,
                SubGroupName:x.SubGroupName,
                LedgerCode:x.LedgerCode,
                LedgerName:x.LedgerName,
                AccountId:x.AccountId,
                Amount:x.Amount,
                ShortNotes:x.ShortNotes ?? '',
                ChargePercent:x.ChargePercent || 0,
                ChargeAmount:x.ChargeAmount || 0,
                ChargeBorneBy:x.ChargeBorneBy || '',
                TransactionRef:x.TransactionRef ?? '',
                PayeeName:x.PayeeName ?? '',
                PayeeAccount:x.PayeeAccount ?? '',
                CheckNo:'',
                CheckDate:'',
                CheckBank:''
            }));

        const body =
        {
            EntryType:type,
            ProfilePublicId:fresh ? '00000000-0000-0000-0000-000000000000' : this.pickId,
            CustomerFilePublicId:fresh ? fresh.CustomerFilePublicId : null,
            RegistrationTypeId:fresh ? this.regTypeId : 0,
            RegistrationAmount:fresh ? this.regFees : 0,
            EntryDate:this.entryDate,
            Amount:this.hasMoney ? this.amount : 0,
            Remarks:this.remarks.trim(),
            Debits:type === 'Collection' ? money : [],
            Credits:type === 'Refund' ? money : []
        };

        this.service
            .create(body)
            .subscribe(
            {
                next:entry =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;

                        // back to the list first, then the message
                        this.goToList();

                        this.toast.success(
                            'Saved',
                            `${entry.Code}${entry.VoucherNo ? ' : voucher ' + entry.VoucherNo : ''}.`);
                    }),
                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The entry could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }
}
