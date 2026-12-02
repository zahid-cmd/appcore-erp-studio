//===============================================================
// Daily Expenses : the page (hand-written; owner 2026-12-02)
//
// Accounts & Finance > Voucher Management. The small daily costs
// of the working branch, paid from its Petty Cash (the cash
// account with the Petty Cash tick). Expense heads only.
//   Draft -> Posted : Approve posts the journal at once
//   Posted -> Cancelled : the journal is reversed (a reason)
// A branch without a Petty Cash account cannot add an entry : the
// Add button is greyed and tells why.
// The entry is written on its own page, like the Payment Voucher
// (form/daily-expense-form); only the cancel reason is asked here.
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    ElementRef,
    HostListener,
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
    DailyExpenseHead,
    DailyExpenseRow
}
from '../../../models/daily-expenses.model';

import
{
    DailyExpensesService
}
from '../../../services/daily-expenses.service';

import
{
    PageHeaderComponent
}
from '../../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    SearchBoxComponent
}
from '../../../../../../shared/components/utilities/search-box/search-box';

import
{
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

import
{
    ListTableComponent,
    ListTableColumn,
    ListTableRowAction,
    ListTableRowActionEvent
}
from '../../../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent
}
from '../../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../../shared/components/controls/pagination/pagination';

import
{
    HistoryDrawerComponent
}
from '../../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    ProgressDialogComponent
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    DateRange,
    DateRangeComponent,
    currentMonthRange,
    inDateRange
}
from '../../../../../../shared/components/controls/date-range/date-range';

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
    ToastService
}
from '../../../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../../../shared/components/utilities/toast/toast';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

import { SearchDropdownComponent } from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import { TextboxComponent } from '../../../../../../shared/components/controls/textbox/textbox';


//===============================================================
// Row with display texts
//===============================================================

type ExpenseRow =
    DailyExpenseRow
    &
    {
        DateText:string;
        TotalText:string;
        // 'danger' on a cancelled entry : the status is red
        StatusTone:string;
    };

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Whole taka (owner : no paisa)
const taka =
    (value: number): string =>
        Math.round(Number(value) || 0).toLocaleString('en-IN');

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
    selector:'daily-expenses-list',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        SummaryLineComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        DateRangeComponent,
        TextboxComponent
    ],

    templateUrl:'./daily-expenses-list.html',

    styleUrl:'./daily-expenses-list.css'
})
export class DailyExpensesList
    implements OnInit
{
    private readonly service =
        inject(DailyExpensesService);

    private readonly toast =
        inject(ToastService);

    private readonly confirm =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    private readonly host =
        inject<ElementRef<HTMLElement>>(ElementRef);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    loading = false;

    loadFailed = false;

    rows: ExpenseRow[] = [];

    filteredRows: ExpenseRow[] = [];

    pagedRows: ExpenseRow[] = [];

    // The page : the branch, its Petty Cash, the expense heads
    today = isoOf(new Date());

    branchName = '';

    blockMessage = '';

    pettyCashName = '';

    pettyCashBalance = 0;

    heads: DailyExpenseHead[] = [];

    searchText = '';

    // Date range (owner 2026-12-01) : the list opens on the current
    // month; a search looks in all dates; open work always shows
    dateFrom: Date | null = currentMonthRange().from;

    dateTo: Date | null = currentMonthRange().to;

    statusFilter = 'all';

    currentPage = 1;

    pageSize = 10;

    readonly tabs: ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'draft', label:'Draft' },
        { id:'posted', label:'Posted' },
        { id:'cancelled', label:'Cancelled' }
    ];

    // One tab (the page); the statuses sit in a dropdown on the right
    readonly pageTabs: ControlTab[] = [{ id:'list', label:'Daily Expenses' }];

    readonly statusFilterItems = this.tabs.map(x => ({ label:x.id === 'all' ? 'All Statuses' : x.label, value:x.id }));

    readonly canvasConfig: PageCanvasConfig =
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

    readonly columns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Expense No', field:'ExpenseNo', subField:'DateText', width:'210px', align:'left', sortable:true },
        { header:'Expense Heads', field:'Heads', subField:'Narration', width:'340px', align:'left', sortable:true },
        { header:'Paid From', field:'PettyCashName', width:'200px', align:'left', sortable:true, priority:3 },
        { header:'Total (Tk)', field:'TotalText', width:'125px', align:'right', sortable:true },
        { header:'Status', field:'Status', width:'100px', align:'center', sortable:true, toneField:'StatusTone' },
        { header:'Actions', field:'actions', type:'actions', width:'200px', align:'center' }
    ];

    readonly rowActions: ListTableRowAction[] =
    [
        { key:'view', icon:'fas fa-eye', title:'View the entry', tone:'default' },
        { key:'edit', icon:'fas fa-pen', title:'Edit the draft', tone:'primary', visible:(r: ExpenseRow) => r.Status === 'Draft' },
        { key:'approve', icon:'fas fa-circle-check', title:'Approve : the journal is posted', tone:'primary', visible:(r: ExpenseRow) => r.Status === 'Draft' },
        { key:'delete', icon:'fa-regular fa-trash-can', title:'Delete the draft', tone:'danger', visible:(r: ExpenseRow) => r.Status === 'Draft' },
        { key:'cancel', icon:'fas fa-ban', title:'Cancel the posted entry', tone:'danger', visible:(r: ExpenseRow) => r.Status === 'Posted' },
        { key:'history', icon:'fas fa-clock-rotate-left', title:'History', tone:'default' }
    ];

    readonly tableActions =
        { view:false, edit:false, delete:false };


    //===========================================================
    // Helpers
    //===========================================================

    money(value: number): string
    {
        return taka(value);
    }

    dateText(value: string): string
    {
        if (!/^\d{4}-\d{2}-\d{2}/.test(value || ''))
        {
            return value ? value : '-';
        }

        return `${value.substring(8, 10)}-${MONTHS[Number(value.substring(5, 7)) - 1]}-${value.substring(0, 4)}`;
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message
            || (typeof e?.error === 'string' ? e.error : '')
            || fallback;
    }


    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        this.load();
    }

    refresh(): void
    {
        this.load();
    }

    private load(): void
    {
        this.loading = true;
        this.loadFailed = false;
        this.cdr.detectChanges();

        this.service
            .getPage()
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.loading = false;

                        this.today = page.Today || this.today;
                        this.branchName = page.BranchName;
                        this.pettyCashName = page.PettyCashName;
                        this.pettyCashBalance = page.PettyCashBalance;
                        this.heads = page.Heads;

                        // No Petty Cash account : told once, when it
                        // is first seen
                        if (page.BlockMessage && page.BlockMessage !== this.blockMessage)
                        {
                            this.toast.warning('Daily Expenses', page.BlockMessage);
                        }

                        this.blockMessage = page.BlockMessage;

                        this.rows =
                            page.Expenses.map
                            (
                                x =>
                                ({
                                    ...x,
                                    DateText:this.dateText(x.ExpenseDate),
                                    TotalText:taka(x.TotalAmount),
                                    StatusTone:x.Status === 'Cancelled' ? 'danger' : ''
                                })
                            );

                        this.applyFilters();
                    },

                error:
                    error =>
                    {
                        this.loading = false;
                        this.loadFailed = true;

                        this.applyFilters();

                        this.toast.error('Load Failed', this.errorText(error, 'The daily expenses could not be loaded.'));
                    }
            });
    }


    //===========================================================
    // Filters, paging, sort
    //===========================================================

    get totalRecords(): number
    {
        return this.filteredRows.length;
    }

    private applyFilters(): void
    {
        const text = this.searchText.trim().toLowerCase();

        const tab: Record<string, (x: ExpenseRow) => boolean> =
        {
            all:() => true,
            draft:x => x.Status === 'Draft',
            posted:x => x.Status === 'Posted',
            cancelled:x => x.Status === 'Cancelled'
        };

        const range = { from:this.dateFrom, to:this.dateTo };

        this.filteredRows =
            this.rows
                .filter(tab[this.statusFilter] ?? tab['all'])
                // (a draft is open work : it shows whatever its date)
                .filter(x => !!text || x.Status === 'Draft' || inDateRange(x.ExpenseDate, range))
                .filter
                (
                    x =>
                        !text
                        ||
                        [
                            x.ExpenseNo,
                            x.Heads,
                            x.Narration,
                            x.PettyCashName,
                            ...x.Lines.flatMap(l => [l.LedgerCode, l.LedgerName, l.SpentOn])
                        ]
                            .some(v => String(v ?? '').toLowerCase().includes(text))
                );

        const pages = Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        this.paginate();
    }

    private paginate(): void
    {
        const start = (this.currentPage - 1) * this.pageSize;

        this.pagedRows = this.filteredRows.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onSearch(text: string): void
    {
        this.searchText = text ?? '';
        this.currentPage = 1;
        this.applyFilters();
    }

    onRangeChange(range: DateRange): void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
        this.currentPage = 1;
        this.applyFilters();
    }

    onTabChange(value: string): void
    {
        this.statusFilter = String(value || 'all');
        this.currentPage = 1;
        this.applyFilters();
    }

    onPageChange(page: number): void
    {
        this.currentPage = page;
        this.paginate();
    }

    onPageSizeChange(size: number): void
    {
        this.pageSize = size;
        this.currentPage = 1;
        this.paginate();
    }

    onSort(event: { field:string; direction:'asc' | 'desc' }): void
    {
        const raw: Record<string, string> =
        {
            TotalText:'TotalAmount'
        };

        const field = raw[event.field] ?? event.field;

        const direction = event.direction === 'asc' ? 1 : -1;

        this.filteredRows =
            [...this.filteredRows].sort
            (
                (a: any, b: any) =>
                    typeof a[field] === 'number' && typeof b[field] === 'number'
                        ? (a[field] - b[field]) * direction
                        : String(a[field] ?? '').localeCompare(String(b[field] ?? ''), undefined, { numeric:true }) * direction
            );

        this.paginate();
    }

    onRowAction(event: ListTableRowActionEvent): void
    {
        const row = event.row as ExpenseRow;

        switch (event.key)
        {
            case 'view':
                void this.router.navigate(['../view', row.DailyExpenseId], { relativeTo:this.route });
                break;

            case 'edit':
                void this.router.navigate(['../edit', row.DailyExpenseId], { relativeTo:this.route });
                break;

            case 'approve':
                this.approve(row);
                break;

            case 'delete':
                this.remove(row);
                break;

            case 'cancel':
                this.openCancel(row);
                break;

            case 'history':
                this.showHistory(row);
                break;
        }
    }


    //===========================================================
    // Add : the entry page (greyed with its reason while the branch
    // has no Petty Cash)
    //===========================================================

    add(): void
    {
        if (this.blockMessage)
        {
            this.toast.warning('Daily Expenses', this.blockMessage);

            return;
        }

        void this.router.navigate(['../add'], { relativeTo:this.route });
    }

    // The cancel pop-up sits in the centre of the page canvas (owner
    // 2026-11-27) : the paddings of the dark sheet
    place =
        { top:24, right:24, bottom:24, left:24 };

    @HostListener('window:resize')
    onResize(): void
    {
        if (this.cancelRow)
        {
            this.placeOnCanvas();
            this.cdr.detectChanges();
        }
    }

    private placeOnCanvas(): void
    {
        const canvas =
            this.host.nativeElement.closest('main.content');

        if (!canvas)
        {
            return;
        }

        const box = canvas.getBoundingClientRect();

        const gap = 16;

        this.place =
        {
            top:Math.max(0, box.top) + gap,
            right:Math.max(0, window.innerWidth - box.right) + gap,
            bottom:Math.max(0, window.innerHeight - box.bottom) + gap,
            left:Math.max(0, box.left) + gap
        };
    }


    //===========================================================
    // Approve a draft : the journal is posted at once
    //===========================================================

    private approve(row: ExpenseRow): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.confirm.open(
            'Approve Daily Expense',
            `Approve ${row.ExpenseNo} of Tk ${taka(row.TotalAmount)}? The journal is posted at once and ${row.PettyCashName || 'the Petty Cash'} is reduced. It cannot be changed after this.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Approving Daily Expense',
                                `Please wait while ${row.ExpenseNo} is posted...`,
                                'Approved and posted.',
                                this.service.approve(row.DailyExpenseId))
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        this.toast.success('Daily Expenses', `${row.ExpenseNo} : approved and posted.`);

                                        this.load();
                                    },

                                error:
                                    error =>
                                        this.toast.error('Approve Failed', this.errorText(error, 'The expense entry could not be approved.'))
                            }));
            },
            'Approve',
            'Close'
        );
    }


    //===========================================================
    // Delete a draft
    //===========================================================

    private remove(row: ExpenseRow): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.confirm.open(
            'Delete Daily Expense',
            `Delete the draft ${row.ExpenseNo} of Tk ${taka(row.TotalAmount)}?`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Deleting Daily Expense',
                                `Please wait while ${row.ExpenseNo} is deleted...`,
                                'Draft deleted.',
                                this.service.remove(row.DailyExpenseId))
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        this.toast.success('Daily Expenses', `${row.ExpenseNo} : draft deleted.`);

                                        this.load();
                                    },

                                error:
                                    error =>
                                        this.toast.error('Delete Failed', this.errorText(error, 'The expense entry could not be deleted.'))
                            }));
            },
            'Delete',
            'Close',
            'danger' as any
        );
    }


    //===========================================================
    // Cancel a posted entry : a reason, the journal is reversed
    //===========================================================

    cancelRow: ExpenseRow | null = null;

    cancelReason = '';

    cancelError = '';

    private openCancel(row: ExpenseRow): void
    {
        this.cancelRow = row;
        this.cancelReason = '';
        this.cancelError = '';
        this.placeOnCanvas();
        this.cdr.detectChanges();
    }

    closeCancel(): void
    {
        this.cancelRow = null;
        this.cdr.detectChanges();
    }

    onCancelReason(value: any): void
    {
        this.cancelReason = sentence(value);
        this.cancelError = '';
    }

    doCancel(): void
    {
        const row = this.cancelRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        const reason = this.cancelReason.trim();

        if (!reason)
        {
            this.cancelError = 'Give the reason.';

            this.cdr.detectChanges();

            return;
        }

        this.progress
            .run<any>(
                'Cancelling Daily Expense',
                `Please wait while ${row.ExpenseNo} is cancelled...`,
                'Cancelled.',
                this.service.cancel(row.DailyExpenseId, reason))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.cancelRow = null;

                        this.toast.success('Daily Expenses', `${row.ExpenseNo} : cancelled, the journal is reversed.`);

                        this.load();
                    },

                error:
                    error =>
                    {
                        this.cancelError = this.errorText(error, 'The expense entry could not be cancelled.');

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // History
    //===========================================================

    historyOpened = false;

    historyTitle = '';

    historyItems: any[] = [];

    private showHistory(row: ExpenseRow): void
    {
        this.service
            .getHistory(row.DailyExpenseId)
            .subscribe
            ({
                next:
                    (response: any[]) =>
                    {
                        this.historyTitle = `${row.ExpenseNo} · History`;

                        this.historyItems =
                            (response ?? []).map
                            (
                                h =>
                                ({
                                    title:h.activityTitle ?? h.ActivityTitle,
                                    description:h.activityDescription ?? h.ActivityDescription,
                                    user:h.performedByName ?? h.PerformedByName ?? 'System',
                                    dateTime:new Date(h.performedDate ?? h.PerformedDate).toLocaleString(),
                                    badge:h.activityType ?? h.ActivityType
                                })
                            );

                        this.historyOpened = true;

                        this.cdr.detectChanges();
                    },

                error:
                    () => this.toast.error('History', 'The history could not be loaded.')
            });
    }

    closeHistory(): void
    {
        this.historyOpened = false;

        this.cdr.detectChanges();
    }


    //===========================================================
    // Summary Line items (cached, so the binding keeps its reference)
    //===========================================================

    private summaryCache:
        { key:string; items:{ label:string; value:string; tone:'' | 'ok' | 'bad' | 'warn' }[] } =
        { key:'', items:[] };

    get summaryItems():
        { label:string; value:string; tone:'' | 'ok' | 'bad' | 'warn' }[]
    {
        const posted = this.filteredRows.filter(x => x.Status === 'Posted');

        const drafts = this.rows.filter(x => x.Status === 'Draft');

        const v: string[] =
        [
            String(posted.length),
            taka(posted.reduce((sum, x) => sum + x.TotalAmount, 0)),
            String(drafts.length),
            taka(drafts.reduce((sum, x) => sum + x.TotalAmount, 0))
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Posted', value:v[0], tone:'' },
                    { label:'Spent (Tk)', value:v[1], tone:'ok' },
                    { label:'Drafts', value:v[2], tone:'warn' },
                    { label:'Waiting approval (Tk)', value:v[3], tone:'warn' }
                ]
            };
        }

        return this.summaryCache.items;
    }

    get summaryNote(): string
    {
        return this.blockMessage
            ? 'This branch has no Petty Cash account'
            : `Paid from ${this.pettyCashName} only`;
    }
}
