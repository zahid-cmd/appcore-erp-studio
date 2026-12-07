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
import { SummaryLineComponent } from '../../../../../shared/components/layout/summary-line/summary-line';
import { ToastComponent } from '../../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { PaymentDeskComponent } from '../../../../../shared/components/accounting/payment-desk/payment-desk';
import { AccountingLookupService } from '../../../../../shared/components/accounting/accounting-lookup.service';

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

// (the branch of the login : shown on load, with its next number)
import { AuthenticationStorageService } from '../../../../../core/authentication/authentication-storage.service';

// (the progress bar of the payment pages)
import { AppProgressService as HrProgressService } from '../../../../../shared/components/utilities/progress-dialog/progress-bar.service';

import
{
    REGISTRATION_PAYMENT_TYPES,
    RegistrationPayment,
    RegistrationPaymentLine,
    RegistrationPaymentListItem,
    regPayDay,
    regPayMoney,
    regPayToDate,
    regPayToText
}
from '../../models/registration-payments.model';

import
{
    RegistrationPaymentsService
}
from '../../services/registration-payments.service';


type ListRow =
    RegistrationPaymentListItem
    &
    {
        DateText: string;
        AmountText: string;
        StatusText: string;
        StatusColor: string;
    };

// A profile of the cart, with what is paid of it now
type PayRow =
    RegistrationPaymentLine;

// (only the submission charges are typed, owner 2026-11-23)
type PayField =
    'SubmissionCharges';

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
    'Registration Payment';

const money2 =
    (value: number): number => Math.round((Number(value) || 0) * 100) / 100;


//===============================================================
// Registration Payments (hand-written page, NO Code Sync) :
// Registration Management > Registration Processing.
//
//   list       the payments : view, print
//   add        step 1, a cart : the branch, the date and the
//              payment type (Registration Fees / BRTA Tips /
//              Registration Commission; locked once the cart has
//              a row), then a customer / invoice is picked and
//              added to the cart. The amounts are the profile's;
//              only the submission charges can be typed.
//              Step 2 : the money, by Cash /
//              Bank / MFS, with the Payment Desk for the details.
//              Saving writes a Payment Voucher, posted at once.
//   view/:id   one payment; it is never edited : Cancel takes it
//              and its voucher back.
//===============================================================

@Component(
{
    selector:'registration-payments',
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
        SummaryLineComponent,
        PaymentDeskComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./registration-payments.html',
    styleUrl:'./registration-payments.css'
})
export class RegistrationPaymentsPage
implements OnInit
{
    private readonly service = inject(RegistrationPaymentsService);

    private readonly lookup = inject(AccountingLookupService);

    private readonly session = inject(AuthenticationStorageService).getUser();

    // The branch of the login (0 : not known)
    private readonly myBranchId = Number(this.session?.branchId ?? 0) || 0;

    private readonly myBranchName = String(this.session?.branchName ?? '');

    private readonly router = inject(Router);

    private readonly route = inject(ActivatedRoute);

    private readonly toast = inject(ToastService);

    private readonly confirmDialog = inject(ConfirmDialogService);

    private readonly progressDialog = inject(HrProgressService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly destroyRef = inject(DestroyRef);

    readonly title = 'Registration Payments';

    readonly subtitle = 'Pays the registration fees, the BRTA tips and the registration commission of the registration profiles';

    readonly icon = 'fas fa-money-bill-transfer';

    mode:
        'list' | 'add' | 'view' = 'list';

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

    day(value: string): string
    {
        return regPayDay(value);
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

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    typeFilter =
        '';

    statusFilter =
        '';

    // Tabs : every payment, those of this month, those of last month
    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All Payments' },
        { id:'this', label:'This Month' },
        { id:'last', label:'Last Month' }
    ];

    selectedTab =
        'all';

    // yyyy-MM of the tab ('' : every month)
    private get tabMonth(): string
    {
        if (this.selectedTab === 'all')
        {
            return '';
        }

        const now = new Date();

        const date = new Date(now.getFullYear(), now.getMonth() - (this.selectedTab === 'last' ? 1 : 0), 1);

        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    }

    readonly types =
        REGISTRATION_PAYMENT_TYPES;

    readonly typeFilterItems =
        [{ label:'All Types', value:'' }, ...REGISTRATION_PAYMENT_TYPES];

    readonly statusItems =
    [
        { label:'All Status', value:'' },
        { label:'Paid', value:'active' },
        { label:'Cancelled', value:'cancelled' }
    ];

    summaryItems:
        { label: string; value: string; tone?: 'ok' | 'bad' | 'warn' | ''; share?: boolean }[] = [];

    readonly actions:
        ListTableActions =
    {
        view:true,
        edit:false,
        delete:false
    };

    readonly rowActions:
        ListTableRowAction[] =
    [
        { key:'print', icon:'fas fa-print', title:'Print the Payment Voucher of the payment', tone:'primary' }
    ];

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Payment No', field:'Code', width:'200px', align:'center' },
        { header:'Date', field:'DateText', width:'110px', align:'center' },
        { header:'Payment Type', field:'PaymentTypeText', width:'180px', align:'left' },
        { header:'Branch', field:'BranchName', width:'170px', align:'left' },
        { header:'Profiles', field:'ProfileCount', width:'85px', align:'center' },
        { header:'Amount', field:'AmountText', width:'130px', align:'right' },
        { header:'Modes', field:'PaymentModes', width:'120px', align:'left' },
        { header:'Payment Voucher', field:'PaymentVoucherNo', width:'190px', align:'center' },
        { header:'Status', field:'StatusText', width:'110px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
    ];

    //===========================================================
    // Add
    //===========================================================

    // 1 : what is paid, for which profiles; 2 : how the money goes out
    step:
        1 | 2 = 1;

    paymentType =
        'Fees';

    get paymentTypeText(): string
    {
        return this.types.find(x => x.value === this.paymentType)?.label ?? '';
    }

    paymentDate =
        regPayToText(new Date());

    remarks =
        '';

    // The branch of the login to start with : the branch and the
    // Payment No show on load, also with nothing to pay
    branchId =
        this.myBranchId;

    // Every profile the type can still pay (all branches)
    private payables:
        PayRow[] = [];

    // The number this payment would get (a preview; the one taken
    // on save may be higher when another computer saves first)
    nextCode =
        '';

    private loadNextCode():
        void
    {
        if (!this.branchId || !this.paymentDate)
        {
            this.nextCode = '';
            this.cdr.detectChanges();
            return;
        }

        this.service
            .getNextNumber(this.branchId, this.paymentDate)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:code =>
                {
                    this.nextCode = code;
                    this.cdr.detectChanges();
                },
                error:() =>
                {
                    this.nextCode = '';
                    this.cdr.detectChanges();
                }
            });
    }

    // The cart : the profiles added to this payment
    lines:
        PayRow[] = [];

    // The customer / invoice picked, not added yet
    pickId =
        0;

    // The payment type cannot change once the cart has a row
    get typeLocked(): boolean
    {
        return this.lines.length > 0;
    }

    // The profiles of the branch that are not in the cart :
    // customer, then the invoice (the profile number without REG-)
    get pickItems(): { label: string; value: number }[]
    {
        return this.payables
            .filter(x =>
                x.BranchId === this.branchId
                &&
                !this.lines.some(l => l.RegistrationProfileId === x.RegistrationProfileId))
            .map(x => ({
                label:`${x.CustomerName}  |  ${x.ProfileNo.replace(/^REG-/, '')}  |  ${x.ChassisNo}`,
                value:x.RegistrationProfileId
            }));
    }

    onPick(value: any):
        void
    {
        this.pickId = Number(value) || 0;
        this.cdr.detectChanges();
    }

    addToCart():
        void
    {
        const row =
            this.payables.find(x => x.RegistrationProfileId === this.pickId);

        if (!row)
        {
            this.toast.error(PAGE, 'Pick the customer / invoice to add.');
            return;
        }

        if (this.lines.some(x => x.RegistrationProfileId === row.RegistrationProfileId))
        {
            this.toast.info(PAGE, `${row.ProfileNo} is in the list already.`);
            return;
        }

        this.lines = [...this.lines, { ...row }];
        this.pickId = 0;
        this.afterAmounts();
    }

    removeFromCart(index: number):
        void
    {
        this.lines = this.lines.filter((_, i) => i !== index);
        this.afterAmounts();
    }

    get branchItems(): { label: string; value: number }[]
    {
        const seen = new Map<number, string>();

        if (this.myBranchId)
        {
            seen.set(this.myBranchId, this.myBranchName || 'My branch');
        }

        this.payables.forEach(x => seen.set(x.BranchId, x.BranchName));

        return [...seen.entries()].map(([value, label]) => ({ label, value }));
    }

    get branchName(): string
    {
        return this.branchItems.find(x => x.value === this.branchId)?.label ?? '';
    }

    get picked(): PayRow[]
    {
        return this.lines;
    }

    get payTotal(): number
    {
        return money2(this.picked.reduce((sum, x) => sum + x.Amount, 0));
    }

    get payCount(): number
    {
        return this.picked.length;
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

    get ledgerItems(): { label: string; value: string }[]
    {
        const type = MODE_LEDGER_TYPES[this.deskMode] ?? '';

        // The money goes out of the payment's own branch (owner
        // 2026-12-08 : Head Office petty cash showed at a showroom) :
        // cash of this branch only; a bank / MFS account of another
        // branch only when it is not kept for that branch alone
        const branch = (this.branchName ?? '').trim().toUpperCase();

        return this.ledgers
            .filter(x => x.LedgerType === type && x.IsActive && x.PaymentAccount)
            .filter
            (
                x =>
                {
                    const own = (x.Branch ?? '').trim().toUpperCase() === branch;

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
        return money2(Math.max(0, this.payTotal - this.deskTotal));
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

    //===========================================================
    // View
    //===========================================================

    payment:
        RegistrationPayment | null = null;

    cancelling =
        false;

    cancelReason =
        '';

    get pageTitle(): string
    {
        return this.mode === 'list' ? this.title
            : this.mode === 'add' ? PAGE
            : `View ${PAGE}`;
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/') ? 'view' : url.includes('/add') ? 'add' : 'list';

        if (this.mode === 'list')
        {
            this.loadList();
        }
        else if (this.mode === 'view')
        {
            this.loadPayment(this.route.snapshot.paramMap.get('id') ?? '');
        }
        else
        {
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

            this.onType(this.paymentType);
        }
    }

    private failed(error: any, fallback: string):
        void
    {
        this.loading = false;
        this.loadFailed = true;
        this.toast.error('Error', error?.error?.message ?? fallback);
        this.cdr.detectChanges();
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
            .getList()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.all =
                        rows.map(x => ({
                            ...x,
                            DateText:regPayDay(x.PaymentDate),
                            AmountText:regPayMoney(x.TotalAmount),
                            StatusText:x.IsCancelled ? 'Cancelled' : 'Paid',
                            StatusColor:x.IsCancelled ? '#b4232c' : '#047857'
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error => this.failed(error, 'The payments could not be loaded.')
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const month =
            this.tabMonth;

        const matched =
            this.all.filter(x =>
                (!month || (x.PaymentDate ?? '').startsWith(month))
                &&
                (!this.typeFilter || x.PaymentType === this.typeFilter)
                &&
                (!this.statusFilter || (this.statusFilter === 'cancelled') === x.IsCancelled)
                &&
                (!find || [x.Code, x.DateText, x.PaymentTypeText, x.BranchName, x.PaymentModes, x.PaymentVoucherNo, x.Remarks]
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
        [
            { label:'Payments', value:live.length.toLocaleString('en-US') },
            { label:'Cancelled', value:(matched.length - live.length).toLocaleString('en-US'), tone:'warn', share:false },
            { label:'Paid', value:`Tk ${regPayMoney(live.reduce((sum, x) => sum + x.TotalAmount, 0))}`, tone:'ok', share:false }
        ];

        this.cdr.detectChanges();
    }

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'all';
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

    onTypeFilter(value: any):
        void
    {
        this.typeFilter = String(value ?? '');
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

    add():
        void
    {
        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    open(row: ListRow):
        void
    {
        void this.router.navigate(['../view', row.PublicId], { relativeTo:this.route });
    }

    goToList():
        void
    {
        void this.router.navigate([this.mode === 'view' ? '../../list' : '../list'], { relativeTo:this.route });
    }

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        if (event.key === 'print')
        {
            this.printVoucher(event.row as ListRow);
        }
    }

    //===========================================================
    // Add : the type, the branch and the profiles
    //===========================================================

    onType(value: any):
        void
    {
        if (this.typeLocked)
        {
            return;
        }

        this.step = 1;
        this.paymentType = String(value ?? 'Fees');
        this.payables = [];
        this.lines = [];
        this.clearDesk();
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .getPayables(this.paymentType)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:rows =>
                {
                    this.payables = rows;

                    // the branch stays when it still has something,
                    // or is the branch of the login
                    if (this.branchId !== this.myBranchId
                        && !this.payables.some(x => x.BranchId === this.branchId))
                    {
                        this.branchId = this.myBranchId || (this.payables[0]?.BranchId ?? 0);
                    }

                    if (!this.branchId)
                    {
                        this.branchId = this.payables[0]?.BranchId ?? 0;
                    }

                    this.loading = false;
                    this.fillLines();
                    this.loadNextCode();
                },
                error:error => this.failed(error, 'What can be paid could not be loaded.')
            });
    }

    onBranch(value: any):
        void
    {
        this.branchId = Number(value) || 0;
        this.clearDesk();
        this.fillLines();
        this.loadNextCode();
    }

    // The type or the branch changed : an empty cart
    private fillLines():
        void
    {
        this.lines = [];
        this.pickId = 0;

        this.afterAmounts();
    }

    onDate(date: Date | null):
        void
    {
        this.paymentDate = regPayToText(date);
        this.loadNextCode();
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    // An amount typed for a profile : 0 or more; the profile's
    // total is never more than what is left of what the customer
    // was charged
    onAmount(line: PayRow, field: PayField, event: Event):
        void
    {
        const input = event.target as HTMLInputElement;

        let amount =
            money2(Number((input.value ?? '').replace(/,/g, '').trim()));

        if (!(amount > 0))
        {
            amount = 0;
        }

        const others =
            money2(line.BrtaFees + line.SubmissionCharges + line.BrtaTips + line.RegistrationCommission - line[field]);

        if (others + amount > line.Charged)
        {
            amount = money2(Math.max(0, line.Charged - others));
            this.toast.info(PAGE, `${line.ProfileNo} : no more than what is left of the amount charged to the customer, Tk ${regPayMoney(line.Charged)}.`);
        }

        line[field] = amount;
        line.Amount = money2(others + amount);

        input.value = amount ? String(amount) : '';

        this.afterAmounts();
    }

    // The amounts changed : the next payment mode row offers what
    // is left
    private afterAmounts():
        void
    {
        this.deskAmountText = this.deskRemaining > 0 ? String(this.deskRemaining) : '';
        this.cdr.detectChanges();
    }

    // Step 1 is complete : on to the payment
    next():
        void
    {
        const problem =
            this.validateSelection();

        if (problem)
        {
            this.toast.error('Validation', problem);
            return;
        }

        // (the modes entered before no longer fit the amount)
        if (this.deskTotal > this.payTotal)
        {
            this.clearDesk();
        }

        this.step = 2;
        this.afterAmounts();
    }

    back():
        void
    {
        this.step = 1;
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
            this.toast.error(PAGE, 'Pick the account the money goes out of.');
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
            this.toast.error(PAGE, `Only Tk ${regPayMoney(this.deskRemaining)} is left to pay.`);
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
            // the company pays it unless the desk says the payee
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
    // Save / Clear
    //===========================================================

    private validateSelection(): string
    {
        if (!this.paymentDate)
        {
            return 'Payment Date is required.';
        }

        if (!this.branchId)
        {
            return 'Pick the branch.';
        }

        if (this.payCount === 0)
        {
            return 'Add at least one customer / invoice to the list.';
        }

        const empty =
            this.picked.find(x => !(x.Amount > 0));

        return empty ? `${empty.ProfileNo} : nothing to pay; remove it from the list.` : '';
    }

    private validate(): string
    {
        const problem =
            this.validateSelection();

        if (problem)
        {
            return problem;
        }

        if (this.deskRows.length === 0)
        {
            return 'Add the payment mode : how the money goes out.';
        }

        if (this.deskTotal !== this.payTotal)
        {
            return `The payment modes add up to Tk ${regPayMoney(this.deskTotal)}; the payment is Tk ${regPayMoney(this.payTotal)}.`;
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

        this.confirmDialog.open(
            PAGE,
            `Pay Tk ${regPayMoney(this.payTotal)} as ${this.paymentTypeText} for ${this.payCount} registration profile(s)? A Payment Voucher is written and posted.`,
            () => this.save(),
            'Pay',
            'Cancel',
            'primary');
    }

    private save():
        void
    {
        this.isSaving = true;

        this.progressDialog.show('Saving', 'Saving the payment and its voucher...', false);

        const body =
        {
            PaymentType:this.paymentType,
            BranchId:this.branchId,
            PaymentDate:this.paymentDate,
            Remarks:this.remarks.trim(),
            Lines:
                this.picked.map(x => ({
                    RegistrationProfileId:x.RegistrationProfileId,
                    BrtaFees:x.BrtaFees,
                    SubmissionCharges:x.SubmissionCharges,
                    BrtaTips:x.BrtaTips,
                    RegistrationCommission:x.RegistrationCommission
                })),
            Credits:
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
                }))
        };

        this.service
            .create(body)
            .subscribe(
            {
                next:payment =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Paid', `${payment.Code} : Tk ${regPayMoney(payment.TotalAmount)}, Payment Voucher ${payment.PaymentVoucherNo}.`);
                        this.goToList();
                    }),
                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The payment could not be saved.');
                    this.cdr.detectChanges();
                }
            });
    }

    onClear():
        void
    {
        this.lines = [];
        this.remarks = '';
        this.paymentDate = regPayToText(new Date());
        this.onType(this.paymentType);
    }

    //===========================================================
    // View : cancel, print
    //===========================================================

    private loadPayment(publicId: string):
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .get(publicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:payment =>
                {
                    this.payment = payment;
                    this.loading = false;
                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The payment could not be loaded.')
            });
    }

    askCancel():
        void
    {
        if (!this.payment || this.payment.IsCancelled)
        {
            return;
        }

        this.cancelling = true;
        this.cancelReason = '';
        this.cdr.detectChanges();
    }

    onCancelReason(value: any):
        void
    {
        this.cancelReason = String(value ?? '');
    }

    keepPayment():
        void
    {
        this.cancelling = false;
        this.cdr.detectChanges();
    }

    confirmCancel():
        void
    {
        const payment = this.payment;

        if (!payment || this.isSaving)
        {
            return;
        }

        const reason =
            this.cancelReason.trim();

        if (!reason)
        {
            this.toast.error(PAGE, 'Write why the payment is cancelled.');
            return;
        }

        this.isSaving = true;

        this.progressDialog.show('Saving', `Cancelling ${payment.Code} and its voucher...`, false);

        this.service
            .cancel(payment.PublicId, reason)
            .subscribe(
            {
                next:() =>
                    this.progressDialog.finish(() =>
                    {
                        this.isSaving = false;
                        this.toast.success('Cancelled', `${payment.Code} and Payment Voucher ${payment.PaymentVoucherNo} were cancelled.`);
                        this.goToList();
                    }),
                error:error =>
                {
                    this.progressDialog.fail();
                    this.isSaving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The payment could not be cancelled.');
                    this.cdr.detectChanges();
                }
            });
    }

    // The payment prints as its Payment Voucher : the standard
    // voucher format of the Print Engine
    printVoucher(payment: RegistrationPaymentListItem | null):
        void
    {
        if (!payment)
        {
            return;
        }

        if (!payment.PaymentVoucherPublicId)
        {
            this.toast.error('Print', `${payment.Code} has no Payment Voucher to print.`);
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', 'payment-voucher', payment.PaymentVoucherPublicId],
                    { queryParams:{ doc:'all' } }));

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print', 'The browser blocked the print window : allow pop-ups for this site.');
        }
    }
}
