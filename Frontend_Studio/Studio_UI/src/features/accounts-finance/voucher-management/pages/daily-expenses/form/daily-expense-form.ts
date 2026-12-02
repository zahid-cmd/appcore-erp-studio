//===============================================================
// Daily Expense : the entry page (hand-written; owner 2026-12-02)
//
// A full page like the Payment Voucher form (owner : "like the
// payment voucher exactly with no pop up") :
//   header : Branch, Financial Year, status, the commands, back
//   row 1  : Voucher Information | Detail Narration
//   row 2  : Pay To (expense heads only, Debit) and Payment Mode
//            (always the Petty Cash of the branch, Credit)
//            | Transaction Summary
// Commands
//   Add          : Save, Clear
//   Edit (Draft) : Update, Approve, Clear
//   View Draft   : Edit, Approve
//   Posted       : Cancel Voucher
// Every command ends on the list. Whole taka.
// It borrows the style sheets of the Payment Voucher form and of
// the Voucher Master Data, so both pages always look the same.
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    OnInit,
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
    HttpErrorResponse
}
from '@angular/common/http';

import
{
    ActivatedRoute,
    Router
}
from '@angular/router';

import
{
    Observable
}
from 'rxjs';

import
{
    DailyExpenseHead,
    DailyExpenseRow,
    SaveDailyExpense
}
from '../../../models/daily-expenses.model';

import
{
    DailyExpensesService
}
from '../../../services/daily-expenses.service';

import
{
    AccountingLookupService
}
from '../../../../../../shared/components/accounting/accounting-lookup.service';

import
{
    PageHeaderComponent
}
from '../../../../../../shared/components/layout/page-header/page-header';

import
{
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

import
{
    TextboxComponent
}
from '../../../../../../shared/components/controls/textbox/textbox';

import
{
    TextareaComponent
}
from '../../../../../../shared/components/controls/textarea/textarea';

import
{
    DatepickerComponent
}
from '../../../../../../shared/components/controls/datepicker/datepicker';

import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    OrbitLoaderComponent
}
from '../../../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    ToastComponent
}
from '../../../../../../shared/components/utilities/toast/toast';

import
{
    ToastService
}
from '../../../../../../shared/components/utilities/toast/toast.service';

import
{
    ConfirmDialogComponent
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    ProgressDialogComponent
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    ProgressRunner
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-runner';


//===============================================================
// Local types and helpers
//===============================================================

interface FormCommand
{
    text:string;

    icon:string;

    // '' : the button is not shown
    command:string;
}

interface EntryLine
{
    LedgerCode:string;

    LedgerName:string;

    Amount:number;

    SpentOn:string;
}

const NO_COMMAND: FormCommand =
    { text:'', icon:'', command:'' };

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MAX_LINES = 30;

// Whole taka (owner : no paisa)
const taka =
    (value: number): string =>
        Math.round(Number(value) || 0).toLocaleString('en-IN');

const dateOf =
    (iso: string): Date =>
    {
        const parts = (iso || '').split('-').map(Number);

        return parts.length === 3 && parts.every(n => Number.isFinite(n))
            ? new Date(parts[0], parts[1] - 1, parts[2])
            : new Date();
    };

const isoOf =
    (date: Date): string =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// Free text : the first letter capital (owner 2026-11-27)
const sentence =
    (value: any): string =>
    {
        const text = String(value ?? '');

        return text.length > 0 ? text.charAt(0).toUpperCase() + text.slice(1) : '';
    };


@Component(
{
    selector:'daily-expense-form',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        CommandCenterComponent,
        TextboxComponent,
        TextareaComponent,
        DatepickerComponent,
        SearchDropdownComponent,
        OrbitLoaderComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./daily-expense-form.html',

    // The look of the Payment Voucher : its two style sheets, then
    // the few rules of this page
    styleUrls:
    [
        '../../../../../../shared/components/accounting/voucher-master-data/voucher-master-data.css',
        '../../payment-voucher/form/payment-voucher-form.css',
        './daily-expense-form.css'
    ]
})
export class DailyExpenseForm
    implements OnInit
{
    private readonly service =
        inject(DailyExpensesService);

    private readonly lookup =
        inject(AccountingLookupService);

    private readonly route =
        inject(ActivatedRoute);

    private readonly router =
        inject(Router);

    private readonly toast =
        inject(ToastService);

    private readonly confirm =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );


    //===========================================================
    // State
    //===========================================================

    // add / edit / view (from the route)
    mode: 'add' | 'edit' | 'view' = 'add';

    private expenseId = 0;

    loading = true;

    // The saved entry (Edit / View); null on Add
    expense: DailyExpenseRow | null = null;

    today = isoOf(new Date());

    branchId = 0;

    branchName = '';

    // Not empty : the branch has no Petty Cash account
    blockMessage = '';

    pettyCashCode = '';

    pettyCashName = '';

    pettyCashBalance = 0;

    heads: DailyExpenseHead[] = [];

    headItems: { label:string; value:string }[] = [];

    // The entry
    expenseDate: Date = new Date();

    narration = '';

    lines: EntryLine[] = [];

    hasChanges = false;

    // Financial year of the date
    financialYearName = '';

    periodChecking = false;

    periodError = '';

    // The line being written (Pay To card)
    // Add : the number the entry will get (a preview)
    nextNo = '';

    draftHead = '';

    draftAmountText = '';

    draftSpentOn = '';

    draftError = '';


    //===========================================================
    // Texts and flags
    //===========================================================

    get status(): string
    {
        return this.expense?.Status || 'Draft';
    }

    get statusClass(): string
    {
        return `pvf-status pvf-status-${this.status.toLowerCase()}`;
    }

    // Only a draft in Add / Edit can be changed
    get isEditable(): boolean
    {
        return this.mode !== 'view'
            && this.status === 'Draft'
            && !this.loading
            && !this.blockMessage;
    }

    get isReadonly(): boolean
    {
        return !this.isEditable || this.progress.busy;
    }

    get pageTitle(): string
    {
        return this.mode === 'add'
            ? 'Add Daily Expense'
            : this.mode === 'edit'
                ? 'Update Daily Expense'
                : 'View Daily Expense';
    }

    get financialYearText(): string
    {
        return this.periodChecking
            ? 'Checking...'
            : this.financialYearName || (this.periodError ? 'Not open' : '-');
    }

    get maxDate(): Date
    {
        return dateOf(this.today);
    }

    get paidFromName(): string
    {
        return this.expense?.PettyCashName || this.pettyCashName;
    }

    get total(): number
    {
        return this.lines.reduce((sum, x) => sum + x.Amount, 0);
    }

    // What stays in the Petty Cash once this entry is approved
    // (a posted or cancelled entry does not change it any more)
    get cashAfter(): number
    {
        return this.status === 'Draft'
            ? this.pettyCashBalance - this.total
            : this.pettyCashBalance;
    }

    get overCash(): boolean
    {
        return this.status === 'Draft' && this.total > this.pettyCashBalance;
    }

    get atMaxLines(): boolean
    {
        return this.lines.length >= MAX_LINES;
    }

    get canAddLine(): boolean
    {
        return !this.isReadonly && !this.atMaxLines;
    }

    readonly maxLines = MAX_LINES;

    money(value: number): string
    {
        return taka(value);
    }

    displayDate(value: string | undefined): string
    {
        const v = value || '';

        if (!/^\d{4}-\d{2}-\d{2}/.test(v))
        {
            return v || '-';
        }

        return `${v.substring(8, 10)}-${MONTHS[Number(v.substring(5, 7)) - 1]}-${v.substring(0, 4)}`;
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message
            || (typeof e?.error === 'string' ? e.error : '')
            || fallback;
    }


    //===========================================================
    // Commands (like the Payment Voucher form)
    //===========================================================

    get commands(): FormCommand[]
    {
        if (this.loading || this.blockMessage && this.mode === 'add')
        {
            return [];
        }

        if (this.mode === 'add')
        {
            return [
                { text:'Save', icon:'fas fa-floppy-disk', command:'save' },
                { text:'Clear', icon:'fas fa-eraser', command:'clear' }
            ];
        }

        if (this.status === 'Draft')
        {
            return this.mode === 'edit'
                ? [
                    { text:'Update', icon:'fas fa-floppy-disk', command:'save' },
                    { text:'Approve', icon:'fas fa-circle-check', command:'approve' },
                    { text:'Clear', icon:'fas fa-eraser', command:'clear' }
                ]
                : [
                    { text:'Edit', icon:'fas fa-pen', command:'edit' },
                    { text:'Approve', icon:'fas fa-circle-check', command:'approve' }
                ];
        }

        if (this.status === 'Posted')
        {
            return [{ text:'Cancel Voucher', icon:'fas fa-ban', command:'cancel' }];
        }

        return [];
    }

    get command1(): FormCommand
    {
        return this.commands[0] ?? NO_COMMAND;
    }

    get command2(): FormCommand
    {
        return this.commands[1] ?? NO_COMMAND;
    }

    get command3(): FormCommand
    {
        return this.commands[2] ?? NO_COMMAND;
    }

    onCommand(index: number): void
    {
        switch (this.commands[index]?.command)
        {
            case 'save':
                this.save();
                break;

            case 'clear':
                this.clear();
                break;

            case 'approve':
                this.approve();
                break;

            case 'edit':
                void this.router.navigate(['../../edit', this.expenseId], { relativeTo:this.route });
                break;

            case 'cancel':
                this.openCancel();
                break;
        }
    }


    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        const path = this.route.snapshot.routeConfig?.path ?? 'add';

        this.mode =
            path.startsWith('edit') ? 'edit' : path.startsWith('view') ? 'view' : 'add';

        this.expenseId =
            Number(this.route.snapshot.paramMap.get('id') ?? 0) || 0;

        this.load();
    }

    private load(): void
    {
        this.loading = true;
        this.cdr.detectChanges();

        this.service
            .getPage()
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.today = page.Today || this.today;
                        this.branchId = page.BranchId;
                        this.branchName = page.BranchName;
                        this.blockMessage = page.BlockMessage;
                        this.pettyCashCode = page.PettyCashCode;
                        this.pettyCashName = page.PettyCashName;
                        this.pettyCashBalance = page.PettyCashBalance;
                        this.heads = page.Heads;
                        this.headItems = page.Heads.map(x => ({ label:x.Label, value:x.LedgerCode }));

                        if (this.mode !== 'add')
                        {
                            const row =
                                page.Expenses.find(x => x.DailyExpenseId === this.expenseId) ?? null;

                            if (!row)
                            {
                                this.toast.error('Daily Expenses', 'The expense entry was not found in this branch.');

                                this.backToList();

                                return;
                            }

                            // Only a draft can be edited
                            if (this.mode === 'edit' && row.Status !== 'Draft')
                            {
                                this.mode = 'view';
                            }

                            this.expense = row;
                        }

                        this.fill();

                        this.loadNextNo();

                        this.loading = false;

                        this.checkPeriod();

                        this.cdr.detectChanges();
                    },

                error:
                    error =>
                    {
                        this.toast.error('Load Failed', this.errorText(error, 'The daily expense could not be loaded.'));

                        this.backToList();
                    }
            });
    }

    // Add : the next number of the month of the date, shown before
    // the save like the other vouchers (owner 2026-12-02)
    private loadNextNo(): void
    {
        if (this.mode !== 'add' || !this.expenseDate)
        {
            return;
        }

        const date = isoOf(this.expenseDate);

        this.service
            .peekNo(date)
            .subscribe
            ({
                next:
                    no =>
                    {
                        if (date === isoOf(this.expenseDate))
                        {
                            this.nextNo = no;

                            this.cdr.detectChanges();
                        }
                    },

                error:
                    () =>
                    {
                        this.nextNo = '';

                        this.cdr.detectChanges();
                    }
            });
    }

    // The entry as it was saved (Add : an empty one)
    private fill(): void
    {
        const row = this.expense;

        this.expenseDate = dateOf(row ? row.ExpenseDate : this.today);

        this.narration = row?.Narration ?? '';

        this.lines =
            (row?.Lines ?? []).map
            (
                x =>
                ({
                    LedgerCode:x.LedgerCode,
                    LedgerName:x.LedgerName,
                    Amount:Math.round(x.Amount),
                    SpentOn:x.SpentOn
                })
            );

        this.resetDraft();

        this.hasChanges = false;
    }

    private resetDraft(): void
    {
        this.draftHead = '';
        this.draftAmountText = '';
        this.draftSpentOn = '';
        this.draftError = '';
    }


    //===========================================================
    // Financial year of the expense date
    //===========================================================

    private checkPeriod(): void
    {
        const date = isoOf(this.expenseDate);

        if (!this.branchId)
        {
            return;
        }

        this.periodChecking = true;
        this.periodError = '';
        this.financialYearName = '';

        this.lookup
            .getPeriod(this.branchId, date)
            .subscribe
            ({
                next:
                    period =>
                    {
                        // a newer date wins
                        if (date !== isoOf(this.expenseDate))
                        {
                            return;
                        }

                        this.financialYearName =
                            period.FinancialYearName || period.FinancialYearCode;

                        this.periodChecking = false;

                        this.cdr.detectChanges();
                    },

                error:
                    error =>
                    {
                        if (date !== isoOf(this.expenseDate))
                        {
                            return;
                        }

                        this.periodChecking = false;

                        this.periodError =
                            this.errorText(error, 'No open financial year for this date.');

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // The entry
    //===========================================================

    onDateChange(value: Date): void
    {
        if (!value || this.isReadonly)
        {
            return;
        }

        this.expenseDate = value;
        this.hasChanges = true;

        this.loadNextNo();

        this.checkPeriod();

        this.cdr.detectChanges();
    }

    onNarrationChange(value: any): void
    {
        this.narration = sentence(value);
        this.hasChanges = true;
    }

    onDraftHead(value: any): void
    {
        this.draftHead = String(value ?? '');
        this.draftError = '';
        this.cdr.detectChanges();
    }

    onDraftAmount(value: any): void
    {
        this.draftAmountText = String(value ?? '');
        this.draftError = '';
    }

    onDraftSpentOn(value: any): void
    {
        this.draftSpentOn = sentence(value);
        this.draftError = '';
    }

    // Clear (owner 2026-12-02) : empties the three boxes, the lines
    // already added stay
    clearDraft(): void
    {
        this.draftHead = '';
        this.draftAmountText = '';
        this.draftSpentOn = '';
        this.draftError = '';
    }

    // + Add : the line goes to the Transaction Summary
    addLine(): void
    {
        if (!this.canAddLine)
        {
            if (this.atMaxLines && !this.isReadonly)
            {
                this.draftError = `An entry takes at most ${MAX_LINES} expense heads.`;

                this.cdr.detectChanges();
            }

            return;
        }

        const head =
            this.heads.find(x => x.LedgerCode === this.draftHead);

        const amount =
            Number(this.draftAmountText.replace(/,/g, ''));

        const spentOn =
            this.draftSpentOn.trim();

        this.draftError =
            !head
                ? 'Pick the expense head.'
                : !(amount > 0) || amount !== Math.round(amount)
                    ? 'The amount must be in whole taka and more than 0.'
                    : !spentOn
                        ? 'Write what the money was spent on.'
                        : '';

        if (this.draftError || !head)
        {
            this.cdr.detectChanges();

            return;
        }

        this.lines =
            [
                ...this.lines,
                { LedgerCode:head.LedgerCode, LedgerName:head.LedgerName, Amount:amount, SpentOn:spentOn }
            ];

        this.hasChanges = true;

        this.resetDraft();

        this.cdr.detectChanges();
    }

    removeLine(index: number): void
    {
        if (this.isReadonly)
        {
            return;
        }

        this.lines = this.lines.filter((_, i) => i !== index);

        this.hasChanges = true;

        this.cdr.detectChanges();
    }

    // Clear : back to the saved entry (Add : an empty one)
    private clear(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        const reset =
            () =>
            {
                this.fill();

                this.loadNextNo();

                this.checkPeriod();

                this.cdr.detectChanges();
            };

        if (!this.hasChanges)
        {
            reset();

            return;
        }

        this.confirm.open(
            'Clear Entry',
            this.mode === 'add'
                ? 'Everything written here will be removed. Clear the entry?'
                : 'The changes made here will be removed. Clear them?',
            reset,
            'Clear',
            'Keep'
        );
    }


    //===========================================================
    // Save (a draft) : the same checks the server makes
    //===========================================================

    private dto(): SaveDailyExpense | null
    {
        const fail =
            (message: string): null =>
            {
                this.toast.error('Validation', message);

                return null;
            };

        if (this.periodError)
        {
            return fail(this.periodError);
        }

        if (this.draftHead || this.draftAmountText.trim() || this.draftSpentOn.trim())
        {
            return fail('A line is still being written in Pay To : press Add, or empty its boxes.');
        }

        if (this.lines.length === 0)
        {
            return fail('Add at least one expense head with its amount.');
        }

        if (!this.narration.trim())
        {
            return fail('Detail Narration is required.');
        }

        return {
            ExpenseDate:isoOf(this.expenseDate),
            Narration:this.narration.trim(),
            Lines:
                this.lines.map
                (
                    x =>
                    ({
                        LedgerCode:x.LedgerCode,
                        Amount:x.Amount,
                        SpentOn:x.SpentOn
                    })
                )
        };
    }

    private save(): void
    {
        if (this.progress.busy || !this.isEditable)
        {
            return;
        }

        const dto = this.dto();

        if (!dto)
        {
            return;
        }

        const row = this.expense;

        this.run(
            row ? 'Updating Daily Expense' : 'Saving Daily Expense',
            'Please wait while the draft is saved...',
            row ? `${row.ExpenseNo} : draft updated.` : 'Draft saved. Approve it to post the journal.',
            row ? this.service.update(row.DailyExpenseId, dto) : this.service.create(dto),
            'The expense entry could not be saved.'
        );
    }


    //===========================================================
    // Approve : the journal is posted at once
    //===========================================================

    private approve(): void
    {
        const row = this.expense;

        if (!row || this.progress.busy)
        {
            return;
        }

        if (this.mode === 'edit' && this.hasChanges)
        {
            this.toast.warning('Daily Expenses', 'Press Update first : the changes are not saved yet.');

            return;
        }

        if (row.TotalAmount > this.pettyCashBalance)
        {
            this.toast.error(
                'Daily Expenses',
                `${row.PettyCashName || 'The Petty Cash'} has Tk ${taka(this.pettyCashBalance)} only; Tk ${taka(row.TotalAmount)} cannot be spent. Send money to the Petty Cash first (Fund Transfer).`);

            return;
        }

        this.confirm.open(
            'Approve Daily Expense',
            `Approve ${row.ExpenseNo} of Tk ${taka(row.TotalAmount)}? The journal is posted at once and ${row.PettyCashName || 'the Petty Cash'} is reduced. It cannot be changed after this.`,
            () =>
                setTimeout(
                    () =>
                        this.run(
                            'Approving Daily Expense',
                            `Please wait while ${row.ExpenseNo} is posted...`,
                            `${row.ExpenseNo} : approved and posted.`,
                            this.service.approve(row.DailyExpenseId),
                            'The expense entry could not be approved.'
                        )),
            'Approve',
            'Close'
        );
    }


    //===========================================================
    // Cancel Voucher (Posted) : a reason, the journal is reversed
    //===========================================================

    cancelOpened = false;

    cancelReason = '';

    private openCancel(): void
    {
        this.cancelReason = '';
        this.cancelOpened = true;
        this.cdr.detectChanges();
    }

    closeCancel(): void
    {
        this.cancelOpened = false;
        this.cdr.detectChanges();
    }

    onCancelReasonChange(value: any): void
    {
        this.cancelReason = sentence(value);
    }

    confirmCancel(): void
    {
        const row = this.expense;

        if (!row || this.progress.busy)
        {
            return;
        }

        const reason = this.cancelReason.trim();

        if (!reason)
        {
            this.toast.error('Validation', 'Reason is required to cancel a posted entry.');

            return;
        }

        this.cancelOpened = false;

        this.run(
            'Cancelling Daily Expense',
            `Please wait while ${row.ExpenseNo} is cancelled...`,
            `${row.ExpenseNo} : cancelled, the journal is reversed.`,
            this.service.cancel(row.DailyExpenseId, reason),
            'The expense entry could not be cancelled.'
        );
    }


    //===========================================================
    // Run a command, then open the list (like the Payment Voucher)
    //===========================================================

    private run(title: string, message: string, done: string, call: Observable<any>, failure: string): void
    {
        this.progress
            .run<any>(title, message, 'Done.', call)
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.hasChanges = false;

                        this.toast.success('Daily Expenses', done);

                        this.backToList();
                    },

                error:
                    error =>
                    {
                        this.toast.error('Daily Expenses', this.errorText(error, failure));

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // Back to the list
    //===========================================================

    private backToList(): void
    {
        void this.router.navigate(
            [this.mode === 'add' ? '../list' : '../../list'],
            { relativeTo:this.route }
        );
    }

    onBackToList(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        if (!this.hasChanges || !this.isEditable)
        {
            this.backToList();

            return;
        }

        this.confirm.open(
            'Cancel Changes',
            'Any unsaved changes will be lost. Do you want to leave this page?',
            () => this.backToList(),
            'Leave',
            'Stay'
        );
    }
}
