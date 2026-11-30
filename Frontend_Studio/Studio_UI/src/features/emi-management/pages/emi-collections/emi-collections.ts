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

import { Observable } from 'rxjs';

import { AuthenticationStorageService } from '../../../../core/authentication/authentication-storage.service';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { CheckboxComponent } from '../../../../shared/components/utilities/checkbox/checkbox';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { DropdownComponent } from '../../../../shared/components/controls/dropdown/dropdown';
import { PaymentDeskComponent } from '../../../../shared/components/accounting/payment-desk/payment-desk';
import { AccountingLookupService } from '../../../../shared/components/accounting/accounting-lookup.service';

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
from '../../../../shared/components/accounting/accounting.models';

import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableActions, ListTableColumn, ListTableComponent, ListTableRowAction, ListTableRowActionEvent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';

// (the progress bar of the payment pages)
import { HrProgressService } from '../../../human-resource-manangement/services/hr-progress.service';

import
{
    emiClaimDay,
    emiClaimMoney,
    emiClaimToDate,
    emiClaimToText
}
from '../../models/emi-claim-sheets.model';

import
{
    EmiCollection,
    EmiCollectionAgreement
}
from '../../models/emi-collections.model';

import
{
    EmiCollectionsService
}
from '../../services/emi-collections.service';

type ListRow =
    EmiCollection
    &
    {
        DateText: string;
        AgreementText: string;
        AmountText: string;
        PrincipalText: string;
        InterestText: string;
        PenaltyText: string;
        InstalmentText: string;
        Status: string;
        StatusColor: string;
    };

// An open instalment on the form with what this collection gives it
type PlanRow =
{
    InstalmentNo: number;
    DueDate: string;
    DaysLate: number;
    Balance: number;
    Interest: number;
    Principal: number;
    Now: number;
    After: number;

    // Close Early : the interest of the instalment given up
    Rebate: number;

    // The late penalty of the instalment on the collection date
    // (only when the amount reaches it)
    Penalty: number;
};

const PAGE =
    'EMI Collections';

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

// The page : list, add and open/<public id>
const BASE =
    '/emi-management/in-house-emi/emi-collections';

const money2 =
    (value: number): number => Math.round((Number(value) || 0) * 100) / 100;

const toNumber =
    (text: string): number => money2(Number(String(text ?? '').replace(/,/g, '')));

// Days from one yyyy-MM-dd to another (0 when either is not a date)
const daysBetween =
    (from: string, to: string): number =>
    {
        const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(from ?? '');
        const b = /^(\d{4})-(\d{2})-(\d{2})/.exec(to ?? '');

        return a && b
            ? Math.round((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000)
            : 0;
    };

//===============================================================
// EMI Collections (hand-written page, NO Code Sync) :
// EMI Management > In-House EMI.
//
//   list   the collections. A row opens or cancels one; a
//          cancelled one can be deleted.
//   form   a new collection : the EMI agreement, the date and
//          the amount. The money goes to the oldest unpaid
//          instalment first, interest before principal (shown on
//          the right), then how it was received (Cash, Bank or
//          MFS). Saved and posted at once (a Receipt Voucher).
//          A late instalment brings its penalty (the agreement's
//          rule, on the collection date) : it can be lowered or
//          waived (0).
//          Close Early (the second tab) : everything that is left
//          in one collection; the interest of the months after
//          the running one is rebated by the plan's rebate %.
//          An open collection is view only : cancel it with a
//          reason.
//===============================================================

import
{
    openEmiCollectionPrint
}
from '../../print/emi-collection.print';

@Component(
{
    selector:'emi-collections',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        CheckboxComponent,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        DropdownComponent,
        PaymentDeskComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        HistoryDrawerComponent
    ],
    templateUrl:'./emi-collections.html',
    styleUrl:'./emi-collections.css'
})
export class EmiCollectionsPage
implements OnInit
{
    private readonly service = inject(EmiCollectionsService);
    private readonly lookup = inject(AccountingLookupService);
    private readonly authenticationStorage = inject(AuthenticationStorageService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progressDialog = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'EMI Collections';
    readonly subtitle = 'In-House EMI : the installments the customer pays';
    readonly icon = 'fas fa-hand-holding-dollar';

    mode:
        'list' | 'form' = 'list';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

    readonly asDate = emiClaimToDate;

    money(value: number): string
    {
        return emiClaimMoney(value);
    }

    day(value: string): string
    {
        return emiClaimDay(value);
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
        bodyScrollable:false,
        fixedHeight:true
    };

    private all:
        ListRow[] = [];

    rows:
        ListRow[] = [];

    private agreements:
        EmiCollectionAgreement[] = [];

    private today =
        emiClaimToText(new Date());

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    summaryItems:
        { label: string; value: string }[] = [];

    readonly listTabs:
        ControlTab[] =
    [
        { id:'all', label:'All Collections' },
        { id:'Posted', label:'Posted' },
        { id:'Cancelled', label:'Cancelled' }
    ];

    listTab =
        'all';

    onListTab(id: string):
        void
    {
        this.listTab = id || 'all';
        this.currentPage = 1;
        this.apply();
    }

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
        {
            key:'open',
            icon:'fas fa-folder-open',
            title:'Open the collection',
            tone:'primary'
        },
        {
            key:'cancel',
            icon:'fas fa-ban',
            title:'Cancel the collection : its voucher is cancelled, the installments are open again',
            tone:'danger',
            visible:(row: ListRow) => !row.IsCancelled
        }
        // (no Delete / Restore (owner 2026-11-27) : a collection is
        // a money document; a cancelled one stays on the list as
        // the record, under the Cancelled tab)
    ];

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Voucher No / Date', field:'CollectionNo', width:'200px', align:'left', subField:'DateText' },
        { header:'Customer', field:'CustomerName', width:'240px', align:'left', subField:'CustomerCode' },
        { header:'Agreement / Invoice', field:'AgreementNo', width:'190px', align:'left', subField:'InvoiceNo' },
        { header:'Installment', field:'InstalmentText', width:'90px', align:'center' },
        { header:'Principal', field:'PrincipalText', width:'110px', align:'right' },
        { header:'Interest', field:'InterestText', width:'100px', align:'right' },
        { header:'Penalty', field:'PenaltyText', width:'95px', align:'right' },
        { header:'Amount', field:'AmountText', width:'120px', align:'right' },
        { header:'Received In', field:'ReceivedIn', width:'200px', align:'left' },
        { header:'Status', field:'Status', width:'110px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
    ];

    //===========================================================
    // The form
    //===========================================================

    // The collection that is open (null : a new one)
    doc:
        EmiCollection | null = null;

    agreementId =
        '';

    collectionDate =
        '';

    amountText =
        '';

    // The late penalty taken (text) : filled with the penalty of
    // the instalments; lower it, or 0 to waive
    penaltyText =
        '';

    remarks =
        '';

    // The Receipt Voucher number the collection will get (a preview)
    voucherNo =
        '';

    get isNew(): boolean
    {
        return !this.doc;
    }

    //-----------------------------------------------------------
    // Close Early : everything that is left, in one collection
    //-----------------------------------------------------------

    earlyClose =
        false;

    readonly formTabs:
        ControlTab[] =
    [
        { id:'collect', label:'Collect Installments' },
        { id:'close', label:'Early Settlement' }
    ];

    get formTab(): string
    {
        return this.earlyClose ? 'close' : 'collect';
    }

    onFormTab(id: string):
        void
    {
        if (!this.isNew || this.isSaving)
        {
            return;
        }

        this.earlyClose = id === 'close';
        this.fillAmount();
    }

    // The interest given up per instalment : the instalments
    // already due and the running one (the first not due yet) pay
    // their interest in full; the later ones get the rebate %
    private rebates(): Map<number, number>
    {
        const map = new Map<number, number>();
        const a = this.agreement;

        if (!a || !this.earlyClose)
        {
            return map;
        }

        const percent = Math.min(100, Math.max(0, a.RebatePercent));

        let running = false;

        for (const x of a.Instalments)
        {
            if (x.DueDate <= this.collectionDate)
            {
                continue;
            }

            if (!running)
            {
                running = true;
                continue;
            }

            // whole taka, no paisa : rounded down (the same rule as the server)
            const rebate = Math.floor(money2(x.InterestDue * percent / 100));

            if (rebate > 0)
            {
                map.set(x.InstalmentNo, rebate);
            }
        }

        return map;
    }

    // What closes the agreement on the collection date
    get closeAmount(): number
    {
        const a = this.agreement;

        if (!a)
        {
            return 0;
        }

        let rebate = 0;

        this.rebates().forEach(value => rebate += value);

        return money2(a.Balance - rebate);
    }

    get planRebate(): number
    {
        return money2(this.plan.reduce((sum, x) => sum + x.Rebate, 0));
    }

    // The amount of the agreement : everything (Close Early), or
    // what is due up to today (nothing due yet : the next instalment)
    private fillAmount():
        void
    {
        const a = this.agreement;

        const first =
            !a ? 0
            : this.earlyClose ? this.closeAmount
            : a.DueNow > 0 ? a.DueNow
            : (a.Instalments[0]?.Balance ?? 0);

        this.amountText = first > 0 ? first.toFixed(2) : '';
        this.afterAmount();
    }

    get formTitle(): string
    {
        return this.doc ? `EMI Collection ${this.doc.CollectionNo}` : 'New EMI Collection';
    }

    get status(): string
    {
        return !this.doc ? 'New' : this.doc.IsCancelled ? 'Cancelled' : 'Posted';
    }

    get statusColor(): string
    {
        return !this.doc ? '#2563eb' : this.doc.IsCancelled ? '#b4232c' : '#047857';
    }

    get agreementItems(): { label: string; value: string }[]
    {
        return this.agreements.map(x => ({
            label:`${x.AgreementNo} - ${x.CustomerName}${x.CustomerPhone ? ' (' + x.CustomerPhone + ')' : ''} - ${x.InvoiceNo}`,
            value:x.PublicId
        }));
    }

    get agreement(): EmiCollectionAgreement | null
    {
        return this.agreements.find(x => x.PublicId === this.agreementId) ?? null;
    }

    // What goes to the instalments
    get instalmentTotal(): number
    {
        return toNumber(this.amountText);
    }

    get penalty(): number
    {
        return toNumber(this.penaltyText);
    }

    // The money received : instalments + late penalty
    get total(): number
    {
        return money2(this.instalmentTotal + this.penalty);
    }

    // The late penalty of an instalment on the collection date (the
    // agreement's rule; as the server works it out)
    private penaltyOf(dueDate: string, unpaid: number, paid: number): number
    {
        const a = this.agreement;

        if (!a || !(a.PenaltyValue > 0) || !(unpaid > 0))
        {
            return 0;
        }

        const days = daysBetween(dueDate, this.collectionDate);

        if (days <= Math.max(0, a.GraceDays))
        {
            return 0;
        }

        // Fixed, Recurring (owner 2026-11-29) : every 30 days is a
        // month; of the running month the grace days are free
        const months =
            Math.floor(days / 30) + (days % 30 > Math.max(0, a.GraceDays) ? 1 : 0);

        const whole =
            a.PenaltyType === 'Fixed' && a.PenaltyRecurring ? money2(a.PenaltyValue * months)
            : a.PenaltyType === 'Fixed' ? money2(a.PenaltyValue)
            : a.PenaltyType === 'Percent' ? money2(unpaid * a.PenaltyValue / 100 * Math.ceil(days / 30))
            : 0;

        return money2(Math.max(0, whole - paid));
    }

    // The most that can be taken as penalty now
    get penaltyMost(): number
    {
        return money2(this.plan.reduce((sum, x) => sum + x.Penalty, 0));
    }

    get penaltyRuleText(): string
    {
        const a = this.agreement;

        if (!a || a.PenaltyType === 'None' || !(a.PenaltyValue > 0))
        {
            return 'no late penalty on this agreement';
        }

        const rule =
            a.PenaltyType === 'Fixed' && a.PenaltyRecurring ? `Tk ${emiClaimMoney(a.PenaltyValue)} every month an installment is late`
                : a.PenaltyType === 'Fixed' ? `Tk ${emiClaimMoney(a.PenaltyValue)} each late installment`
                : `${a.PenaltyValue}% of the unpaid installment for every started 30 days`;

        return a.GraceDays > 0 ? `${rule}, after ${a.GraceDays} grace days` : rule;
    }

    get dueNowText(): string
    {
        return this.agreement ? emiClaimMoney(this.agreement.DueNow) : '';
    }

    get balanceText(): string
    {
        return this.agreement ? emiClaimMoney(this.agreement.Balance) : '';
    }

    // The open instalments with what the amount gives each one :
    // the oldest first, interest before principal
    plan:
        PlanRow[] = [];

    private setPlan():
        void
    {
        let left = this.instalmentTotal;

        const rebates = this.rebates();

        this.plan =
            (this.agreement?.Instalments ?? []).map(x =>
            {
                const rebate = rebates.get(x.InstalmentNo) ?? 0;

                const interest = money2(Math.min(left, x.InterestDue - rebate));
                left = money2(left - interest);

                const principal = money2(Math.min(left, x.PrincipalDue));
                left = money2(left - principal);

                const now = money2(interest + principal);

                return {
                    InstalmentNo:x.InstalmentNo,
                    DueDate:x.DueDate,
                    DaysLate:x.DaysLate,
                    Balance:x.Balance,
                    Interest:interest,
                    Principal:principal,
                    Now:now,
                    After:money2(x.Balance - rebate - now),
                    Rebate:rebate,
                    Penalty:now > 0 ? this.penaltyOf(x.DueDate, x.Balance, x.PenaltyPaid) : 0
                };
            });
    }

    get planInterest(): number
    {
        return money2(this.plan.reduce((sum, x) => sum + x.Interest, 0));
    }

    get planPrincipal(): number
    {
        return money2(this.plan.reduce((sum, x) => sum + x.Principal, 0));
    }

    get planCount(): number
    {
        return this.plan.filter(x => x.Now > 0).length;
    }

    // More than the agreement has left
    get over(): number
    {
        return this.agreement ? money2(Math.max(0, this.instalmentTotal - this.agreement.Balance)) : 0;
    }

    get formNote(): string
    {
        const a = this.agreement;

        if (!a)
        {
            return 'Choose the EMI agreement of the customer. The amount due up to today is filled; it can be changed (part of an installment, or several installments).';
        }

        if (this.earlyClose)
        {
            return `Early Settlement : everything that is left is paid now. The interest of the months after the running one is rebated ${a.RebatePercent}% (the EMI plan). Late penalty : ${this.penaltyRuleText}.`;
        }

        if (this.over > 0)
        {
            return `Only Tk ${emiClaimMoney(a.Balance)} is left on ${a.AgreementNo}.`;
        }

        return `The money goes to the oldest unpaid installment first, interest before principal. Late penalty : ${this.penaltyRuleText}.`;
    }

    private loadNo():
        void
    {
        if (!this.isNew || !this.collectionDate)
        {
            return;
        }

        const key = this.collectionDate;

        this.service
            .nextNo(this.collectionDate)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:no =>
                {
                    // (the answer of an older date is dropped)
                    if (key === this.collectionDate)
                    {
                        this.voucherNo = no;
                        this.cdr.detectChanges();
                    }
                },

                error:() =>
                {
                    this.voucherNo = '';
                    this.cdr.detectChanges();
                }
            });
    }

    onAgreement(value: any):
        void
    {
        this.agreementId = String(value ?? '');
        this.fillAmount();
    }

    onDate(value: any):
        void
    {
        const before = this.collectionDate;

        this.collectionDate = emiClaimToText(value) || this.collectionDate;

        // (another month : another number; another date : another
        // penalty)
        if (this.collectionDate !== before)
        {
            this.loadNo();

            // (Close Early : another date, another rebate)
            if (this.earlyClose)
            {
                this.fillAmount();
            }
            else
            {
                this.afterAmount();
            }
        }

        this.cdr.detectChanges();
    }

    // The penalty is lowered or waived by hand
    onPenalty(value: any):
        void
    {
        this.penaltyText = String(value ?? '');

        if (this.deskTotal > this.total)
        {
            this.clearDesk();
        }

        this.cdr.detectChanges();
    }

    //===========================================================
    // Installment check boxes (owner 2026-11-27) : a ticked
    // installment is paid in full by the amount. The money goes to
    // the oldest first, so ticking one ticks the older ones too and
    // unticking one unticks the later ones. On opening, the
    // installments due up to today are ticked (the amount due now).
    //===========================================================

    // Ticks work only on a new Collect Installments
    get canPick(): boolean
    {
        return !this.doc && !this.earlyClose && !!this.agreement;
    }

    isPicked(row: PlanRow): boolean
    {
        return row.Now > 0 && row.After <= 0;
    }

    get allPicked(): boolean
    {
        return this.plan.length > 0 && this.plan.every(x => this.isPicked(x));
    }

    onPick(index: number, picked: boolean):
        void
    {
        this.pickUpTo(picked ? index + 1 : index);
    }

    onPickAll(picked: boolean):
        void
    {
        this.pickUpTo(picked ? this.plan.length : 0);
    }

    // The first n installments, in full
    private pickUpTo(count: number):
        void
    {
        if (!this.canPick)
        {
            return;
        }

        const rows =
            this.agreement?.Instalments ?? [];

        const amount =
            money2(rows.slice(0, count).reduce((sum, x) => sum + x.Balance, 0));

        this.amountText = amount > 0 ? amount.toFixed(2) : '';
        this.afterAmount();
        this.cdr.detectChanges();
    }

    onAmount(value: any):
        void
    {
        this.amountText = String(value ?? '');
        this.afterAmount();
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    // The amount changed : the instalments again; payment rows
    // that no longer fit are taken off
    private afterAmount():
        void
    {
        this.setPlan();

        // the penalty of the instalments, as the rule gives it
        this.penaltyText = this.penaltyMost > 0 ? this.penaltyMost.toFixed(2) : '';

        if (this.deskTotal > this.total)
        {
            this.clearDesk();
        }

        this.cdr.detectChanges();
    }

    //===========================================================
    // Received By : the payment mode rows, then the Payment Desk
    // for the details of the MFS rows (as on EMI Claim
    // Collections)
    //===========================================================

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

    deskOpen =
        false;

    private deskBefore:
        VoucherDebitLine[] = [];

    readonly deskModeItems =
        MODES.map(x => ({ label:x, value:x }));

    private loadLedgers():
        void
    {
        if (this.ledgers.length > 0)
        {
            return;
        }

        this.lookup
            .getLedgers(true)
            .pipe(takeUntilDestroyed(this.destroyRef))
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

    // The accounts money is received in
    get ledgerItems(): { label: string; value: string }[]
    {
        const type = MODE_LEDGER_TYPES[this.deskMode] ?? '';

        // The working branch (as on the Receipt Voucher) : Cash is
        // the branch's own; the others are the branch's, or shared
        const branch =
            (this.authenticationStorage.getUser()?.branchName ?? '').trim().toUpperCase();

        return this.ledgers
            .filter(x =>
            {
                if (x.LedgerType !== type || !x.IsActive || !x.CollectionAccount)
                {
                    return false;
                }

                const own = (x.Branch ?? '').trim().toUpperCase() === branch;

                return type === 'Cash' ? own : !x.BranchExclusive || own;
            })
            .map(x => ({ label:x.LedgerName, value:x.LedgerCode }));
    }

    get deskTotal(): number
    {
        return money2(this.deskRows.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0));
    }

    get deskRemaining(): number
    {
        return money2(Math.max(0, this.total - this.deskTotal));
    }

    get deskAllReady(): boolean
    {
        return this.deskRows.every(x => isDebitRowReady(x));
    }

    get deskDetailCount(): number
    {
        return this.deskRows.filter(x => needsDetails(x.Mode)).length;
    }

    get deskVerified(): number
    {
        return this.deskRows.filter(x => needsDetails(x.Mode) && isDebitRowReady(x)).length;
    }

    needsDesk(row: VoucherDebitLine): boolean
    {
        return needsDetails(row.Mode);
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

        // (one mode for the whole amount is the usual case)
        if (this.deskLedgerCode && !this.deskAmountText && this.deskRemaining > 0)
        {
            this.deskAmountText = this.deskRemaining.toFixed(2);
            this.cdr.detectChanges();
        }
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
            this.toast.error(PAGE, 'Pick the account the money is received in.');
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
            this.toast.error(PAGE, `Only Tk ${emiClaimMoney(this.deskRemaining)} is left.`);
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
        this.deskAmountText = '';

        // an MFS row : its details, at once
        if (needsDetails(mode))
        {
            this.openDesk();
        }

        this.cdr.detectChanges();
    }

    removeDeskRow(index: number):
        void
    {
        this.deskRows = this.deskRows.filter((_, i) => i !== index);
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.cdr.detectChanges();
    }

    // The Payment Desk is a pop-up : Okay keeps what was typed,
    // Close leaves without it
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
    // History
    //===========================================================

    historyOpened =
        false;

    historyItems:
        any[] = [];

    openHistory():
        void
    {
        this.service
            .getHistory()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems =
                        (Array.isArray(items) ? items : []).map(h => ({
                            title:h.ActivityTitle ?? h.activityTitle,
                            description:h.ActivityDescription ?? h.activityDescription,
                            user:h.PerformedByName ?? h.performedByName ?? 'System',
                            dateTime:new Date(h.PerformedDate ?? h.performedDate).toLocaleString(),
                            badge:h.ActivityType ?? h.activityType
                        }));

                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },

                error:error =>
                    this.toast.error('Error', error?.error?.message ?? 'The history of the EMI collections could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        const url = this.router.url.toLowerCase();
        const id = this.route.snapshot.paramMap.get('id') ?? '';

        if (url.includes('/open/') && id)
        {
            this.mode = 'form';
            this.openDoc(id);
        }
        else if (url.includes('/add'))
        {
            this.mode = 'form';
            this.loadPage(() => this.startNew());
        }
        else
        {
            this.loadPage(() => this.apply());
        }
    }

    // The collections and the running agreements
    private loadPage(then: () => void):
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
                    this.agreements = page.Agreements;

                    this.all =
                        page.Collections.map(x => ({
                            ...x,
                            DateText:emiClaimDay(x.CollectionDate),
                            AgreementText:`${x.AgreementNo} ${x.InvoiceNo}`,
                            AmountText:emiClaimMoney(x.Amount),
                            PrincipalText:emiClaimMoney(x.Principal),
                            InterestText:x.Interest > 0 ? emiClaimMoney(x.Interest) : '-',
                            PenaltyText:x.Penalty > 0 ? emiClaimMoney(x.Penalty) : '-',
                            InstalmentText:x.IsEarlyClose ? 'Closed early' : x.InstalmentNos,
                            Status:x.IsCancelled ? 'Cancelled' : 'Posted',
                            StatusColor:x.IsCancelled ? '#b4232c' : '#047857'
                        }));

                    this.loading = false;
                    then();
                },

                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.toast.error('Error', error?.error?.message ?? 'The EMI collections could not be loaded.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // List
    //===========================================================

    loadList():
        void
    {
        this.loadPage(() => this.apply());
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        // search (the tab is applied after : the summary counts
        // every status)
        const base =
            this.all.filter(x =>
                !find || [x.CollectionNo, x.CustomerName, x.CustomerCode, x.AgreementNo, x.InvoiceNo, x.ReceivedIn].some(v => (v ?? '').toLowerCase().includes(find)));

        const matched =
            base.filter(x => this.listTab === 'all' || x.Status === this.listTab);

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        const posted = base.filter(x => !x.IsCancelled);

        this.summaryItems =
        [
            { label:'Collections', value:posted.length.toLocaleString('en-US') },
            { label:'Collected', value:`Tk ${emiClaimMoney(posted.reduce((sum, x) => sum + x.Amount, 0))}` },
            { label:'Principal', value:`Tk ${emiClaimMoney(posted.reduce((sum, x) => sum + x.Principal, 0))}` },
            { label:'Interest', value:`Tk ${emiClaimMoney(posted.reduce((sum, x) => sum + x.Interest, 0))}` },
            { label:'Penalty', value:`Tk ${emiClaimMoney(posted.reduce((sum, x) => sum + x.Penalty, 0))}` },
            { label:'Cancelled', value:(base.length - posted.length).toLocaleString('en-US') }
        ];

        this.cdr.detectChanges();
    }

    onSearch(value: string):
        void
    {
        this.searchText = value ?? '';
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

        if (event.key === 'open')
        {
            void this.router.navigate([BASE, 'open', row.PublicId]);
        }
        else if (event.key === 'cancel')
        {
            this.askCancel(row);
        }
        else if (event.key === 'delete')
        {
            this.askDelete(row);
        }
    }

    //-----------------------------------------------------------
    // Delete (a cancelled collection) / Restore (the last deleted)
    //-----------------------------------------------------------

    private askDelete(row: ListRow):
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.confirmDialog.open(
            'Delete Collection',
            `Delete the cancelled collection ${row.CollectionNo}? It leaves the list; Restore brings it back.`,
            () => this.runListJob(
                'Deleting', 'Deleting the collection...',
                this.service.delete(row.PublicId),
                'Deleted', `${row.CollectionNo} deleted.`,
                'The collection could not be deleted.'),
            'Delete',
            'Back',
            'danger');
    }

    restore():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.confirmDialog.open(
            'Restore Collection',
            'Restore the most recently deleted collection?',
            () => this.runListJob(
                'Restoring', 'Restoring the collection...',
                this.service.restore(),
                'Restored', 'The most recently deleted collection is on the list again.',
                'No deleted collection to restore.'),
            'Restore',
            'Back',
            'primary');
    }

    private runListJob(title: string, text: string, job: Observable<void>, doneTitle: string, doneText: string, failText: string):
        void
    {
        this.isSaving = true;
        this.progressDialog.show(title, text, false);

        job
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:() =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success(doneTitle, doneText);
                        this.loadList();
                    }),

                error:(error: any) =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? failText);
                    this.cdr.detectChanges();
                }
            });
    }

    add():
        void
    {
        void this.router.navigate([BASE, 'add']);
    }

    goToList():
        void
    {
        void this.router.navigate([BASE, 'list']);
    }

    //===========================================================
    // Cancel a collection (pop-up : the reason)
    //===========================================================

    cancelRow:
        EmiCollection | null = null;

    cancelReason =
        '';

    askCancel(row: EmiCollection | null):
        void
    {
        if (!row || row.IsCancelled)
        {
            return;
        }

        this.cancelRow = row;
        this.cancelReason = '';
        this.cdr.detectChanges();
    }

    onCancelReason(value: any):
        void
    {
        this.cancelReason = String(value ?? '');
    }

    keepIt():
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
            this.toast.error(PAGE, 'Write why the collection is cancelled (at least 5 characters).');
            return;
        }

        this.isSaving = true;
        this.progressDialog.show('Saving', `Cancelling ${row.CollectionNo}...`, false);

        this.service
            .cancel(row.PublicId, reason)
            .subscribe(
            {
                next:() =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.cancelRow = null;

                        if (this.mode === 'form')
                        {
                            this.goToList();
                        }
                        else
                        {
                            this.loadList();
                        }

                        this.toast.success('Cancelled', `${row.CollectionNo} cancelled : its voucher is cancelled, the installments are open again.`);
                    }),

                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The collection could not be cancelled.');
                    this.cdr.detectChanges();
                }
            });
    }

    //===========================================================
    // Form : a new collection / an open collection
    //===========================================================

    private startNew():
        void
    {
        this.doc = null;
        this.collectionDate = this.today;
        this.agreementId = '';
        this.amountText = '';
        this.penaltyText = '';
        this.remarks = '';
        this.earlyClose = false;
        this.plan = [];
        this.clearDesk();
        this.loadLedgers();
        this.loadNo();

        // (opened from an EMI agreement : add?agreement=<public id>)
        const wanted = this.route.snapshot.queryParamMap.get('agreement') ?? '';

        // (... &close=1 : Close Early)
        this.earlyClose = this.route.snapshot.queryParamMap.get('close') === '1';

        if (wanted && this.agreements.some(x => x.PublicId === wanted))
        {
            this.onAgreement(wanted);
        }

        this.cdr.detectChanges();
    }

    // The money receipt on paper (shared Print Engine)
    printDoc():
        void
    {
        if (!this.doc)
        {
            return;
        }

        const problem =
            openEmiCollectionPrint(this.router, this.doc.PublicId);

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    private openDoc(publicId: string):
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .get(publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:doc =>
                {
                    this.loading = false;
                    this.doc = doc;
                    this.cdr.detectChanges();
                },

                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The collection could not be loaded.');
                    this.goToList();
                }
            });
    }

    private saveIssue(): string
    {
        const a = this.agreement;

        if (!a)
        {
            return 'Choose the EMI agreement.';
        }

        if (!this.collectionDate)
        {
            return 'Collection date is required.';
        }

        if (this.collectionDate > this.today)
        {
            return 'The collection date cannot be in the future.';
        }

        if (!(this.instalmentTotal > 0))
        {
            return 'Write the amount collected.';
        }

        if (this.earlyClose && this.instalmentTotal !== this.closeAmount)
        {
            return `To close ${a.AgreementNo} early, Tk ${emiClaimMoney(this.closeAmount)} is to be paid.`;
        }

        if (this.penalty < 0 || this.penalty > this.penaltyMost)
        {
            return this.penaltyMost > 0
                ? `The late penalty of these installments is Tk ${emiClaimMoney(this.penaltyMost)} : it can be lowered or 0, not more.`
                : 'These installments have no late penalty.';
        }

        if (this.over > 0)
        {
            return `Only Tk ${emiClaimMoney(a.Balance)} is left on ${a.AgreementNo}.`;
        }

        if (this.deskRows.length === 0)
        {
            return 'Add how the money was received : Cash, Bank or MFS.';
        }

        if (this.deskTotal !== this.total)
        {
            return `The payment modes add up to Tk ${emiClaimMoney(this.deskTotal)}; the collection is Tk ${emiClaimMoney(this.total)}.`;
        }

        if (!this.deskAllReady)
        {
            return 'Open the Payment Desk and verify the details of each payment row.';
        }

        return '';
    }

    onSave():
        void
    {
        if (!this.isNew || this.isSaving)
        {
            return;
        }

        const issue = this.saveIssue();

        if (issue)
        {
            this.toast.error(PAGE, issue);
            return;
        }

        const a = this.agreement!;

        this.confirmDialog.open(
            PAGE,
            `Save and post Tk ${emiClaimMoney(this.total)} from ${a.CustomerName} on ${a.AgreementNo} (principal Tk ${emiClaimMoney(this.planPrincipal)}, interest Tk ${emiClaimMoney(this.planInterest)}${this.penalty > 0 ? ', late penalty Tk ' + emiClaimMoney(this.penalty) : ''}${this.penaltyMost > this.penalty ? ', penalty waived Tk ' + emiClaimMoney(this.penaltyMost - this.penalty) : ''}), received in ${this.deskRows.map(x => x.LedgerName).join(', ')}? ${this.earlyClose ? ` This closes the agreement early : interest rebate Tk ${emiClaimMoney(this.planRebate)}.` : ''} A Receipt Voucher is made and posted at once. A collection is not changed afterwards, only cancelled.`,
            () => this.save(),
            'Save and Post',
            'Back',
            'primary');
    }

    private save():
        void
    {
        this.isSaving = true;
        this.progressDialog.show('Saving', 'Saving and posting the collection...', false);

        const body =
        {
            AgreementPublicId:this.agreementId,
            CollectionDate:this.collectionDate,
            Amount:this.instalmentTotal,
            Penalty:this.penalty,
            EarlyClose:this.earlyClose,
            Remarks:this.remarks.trim(),
            Debits:this.deskRows.map(x => ({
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
            }))
        };

        this.service
            .save(body)
            .subscribe(
            {
                next:saved =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.goToList();
                        this.toast.success('Posted', `${saved.CollectionNo} : Tk ${emiClaimMoney(saved.Amount)} posted.`);
                    }),

                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The collection could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }
}
