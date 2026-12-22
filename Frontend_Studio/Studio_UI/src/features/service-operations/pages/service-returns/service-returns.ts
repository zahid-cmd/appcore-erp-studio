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

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { DateRange, DateRangeComponent, currentMonthRange, inDateRange } from '../../../../shared/components/controls/date-range/date-range';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent } from '../../../../shared/components/layout/list-table/list-table';
import { PaginationComponent } from '../../../../shared/components/controls/pagination/pagination';
import { HistoryDrawerComponent } from '../../../../shared/components/utilities/history-drawer/history-drawer';
import { ToastComponent } from '../../../../shared/components/utilities/toast/toast';
import { ToastService } from '../../../../shared/components/utilities/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog';
import { ConfirmDialogService } from '../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';
import { ProgressDialogComponent } from '../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { AppProgressService as HrProgressService } from '../../../../shared/components/utilities/progress-dialog/progress-bar.service';
import { textToDate as hrToDate, dateToText as hrToText } from '../../../../shared/utils/date-text';

import { WsService } from '../../shared/ws.service';

import
{
    ServiceInvoice,
    ServiceInvoiceLine,
    ServiceReturn,
    ServiceReturnJournal,
    ServiceReturnJournalLine,
    WS_BILLING_PAGES,
    wsDay,
    wsDiscountWord,
    wsMoney
}
from '../../shared/ws.models';


//===============================================================
// Model
//===============================================================

type Mode =
    'list' | 'add' | 'view';

interface Option
{
    label: string;
    value: any;
}


//===============================================================
// Service Returns (Service Operations > Service Billing)
//
// A wrong or refused service invoice is reversed as a whole : its
// journal and its VAT; optionally its receipt is cancelled and the
// parts of the job go back to the store. The job card is Work Done
// again, so it can be invoiced anew.
//===============================================================

@Component(
{
    selector:'service-returns',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageCanvasComponent,
        SearchDropdownComponent,
        ControlTabsComponent,
        TextboxComponent,
        DatepickerComponent,
        SearchBoxComponent,
        DateRangeComponent,
        PageToolbarComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent
    ],

    templateUrl:'./service-returns.html',

    styleUrls:['../service-invoices/service-invoices.css', './service-returns.css']
})

export class ServiceReturnsPage
implements OnInit
{

    // one tab : the page
    readonly pageTabs: ControlTab[] = [{ id:'list', label:'Service Returns' }];
    private readonly ws = inject(WsService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly toast = inject(ToastService);
    private readonly confirmDialog = inject(ConfirmDialogService);
    private readonly progress = inject(HrProgressService);
    private readonly cdr = inject(ChangeDetectorRef);
    private readonly destroyRef = inject(DestroyRef);

    readonly asDate = hrToDate;
    readonly money = wsMoney;
    readonly day = wsDay;

    mode:
        Mode = 'list';

    entityId =
        '';

    loading =
        false;

    loadFailed =
        false;

    isSaving =
        false;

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

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        { header:'Return No', field:'ReturnNo', width:'115px', align:'center' },
        { header:'Date', field:'DateText', width:'105px', align:'center' },
        { header:'Invoice No', field:'InvoiceNo', width:'190px', align:'center' },
        { header:'Job Card', field:'JobCardNo', width:'105px', align:'center' },
        { header:'Customer', field:'CustomerName', width:'180px', align:'left' },
        { header:'Amount', field:'AmountText', width:'110px', align:'right' },
        { header:'Receipt', field:'ReceiptText', width:'120px', align:'left' },
        { header:'Parts', field:'PartsText', width:'120px', align:'left' },
        { header:'Reason', field:'Reason', width:'240px', align:'left' },
        { header:'Actions', field:'actions', type:'actions', width:'80px', align:'center' }
    ];

    readonly listActions =
        { view:true, edit:false, delete:false };

    private all:
        any[] = [];

    rows:
        any[] = [];

    searchText =
        '';

    currentPage =
        1;

    pageSize =
        10;

    totalRecords =
        0;

    historyOpened =
        false;

    historyItems:
        any[] = [];

    // Form

    doc:
        ServiceReturn | null = null;

    invoice:
        ServiceInvoice | null = null;

    invoiceItems:
        Option[] = [];

    invoicePublicId =
        '';

    returnDate =
        '';

    reason =
        '';

    // Off : a return never hits cash, the money stays as the
    // customer's credit (owner 2026-12-02); the user turns it on
    cancelReceipt =
        false;

    returnParts =
        false;

    // The form : Return / Journal (owner 2026-12-14). The Journal
    // tab shows what the return posts, before it is made.
    readonly formTabs: ControlTab[] =
    [
        { id:'return', label:'Return' },
        { id:'invoice', label:'Invoice' },
        { id:'journal', label:'Journal' }
    ];
    formTab = 'return';
    // the number the return would get (shown when the page opens)
    nextNo = '';
    private invoiceBranches = new Map<string, number>();
    journal: ServiceReturnJournal | null = null;
    journalGroups: { entry: number; source: string; voucherNo: string; lines: ServiceReturnJournalLine[]; total: number }[] = [];
    journalLoading = false;
    private journalRun = 0;
    onFormTab(tab: string):
        void
    {
        this.formTab = tab === 'journal' || tab === 'invoice' ? tab : 'return';
        if (this.formTab === 'journal')
        {
            this.loadJournal();
        }
        this.cdr.detectChanges();
    }
    // Invoice tab : the lines of the bill that is returned, by
    // section (owner 2026-12-14)
    get invoiceGroups(): { title: string; icon: string; lines: ServiceInvoiceLine[]; total: number }[]
    {
        const lines = this.invoice?.Lines ?? [];
        const make = (title: string, icon: string, rows: ServiceInvoiceLine[]) =>
            ({ title, icon, lines:rows, total:rows.reduce((sum, x) => sum + (Number(x.Total) || 0), 0) });
        return [
            make('Service Charges', 'fas fa-wrench', lines.filter(x => x.LineType === 'Service')),
            make('Spare Parts', 'fas fa-gears', lines.filter(x => x.LineType === 'Part' && !x.IsLubricant)),
            make('Lubricants', 'fas fa-oil-can', lines.filter(x => x.LineType === 'Part' && !!x.IsLubricant)),
            make('Outside Works', 'fas fa-truck-fast', lines.filter(x => x.LineType !== 'Service' && x.LineType !== 'Part'))
        ]
        .filter(x => x.lines.length > 0);
    }
    invoiceSum(pick: 'Amount' | 'Discount' | 'VatAmount' | 'Total'):
        number
    {
        return (this.invoice?.Lines ?? []).reduce((sum, x) => sum + (Number(x[pick]) || 0), 0);
    }
    discountWord(line: ServiceInvoiceLine):
        string
    {
        return wsDiscountWord(line);
    }
    private loadNextNo():
        void
    {
        if (this.mode !== 'add')
        {
            return;
        }
        const branchId =
            this.invoiceBranches.get(this.invoicePublicId) ?? [...this.invoiceBranches.values()][0];
        if (!branchId)
        {
            this.nextNo = '';
            return;
        }
        this.ws
            .getReturnNextNo(branchId, this.returnDate)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:x =>
                {
                    this.nextNo = x?.ReturnNo ?? '';
                    this.cdr.detectChanges();
                },
                error:() =>
                {
                    this.nextNo = '';
                    this.cdr.detectChanges();
                }
            });
    }
    private journalKey = '';
    private loadJournal():
        void
    {
        const id = this.doc?.InvoicePublicId || this.invoicePublicId;
        const cancel = this.doc ? this.doc.ReceiptCancelled : this.cancelReceipt;

        // one read per invoice : a second call for the same invoice
        // (the tab opened while the first read is on its way, or
        // after it) starts nothing and never leaves "Loading" stuck
        const key = id ? `${id}|${cancel}` : '';
        if (key && key === this.journalKey && (this.journalLoading || this.journal))
        {
            this.cdr.markForCheck();
            return;
        }
        this.journalKey = key;
        const run = ++this.journalRun;
        if (!id)
        {
            this.journalLoading = false;
            this.journal = null;
            this.journalGroups = [];
            this.cdr.markForCheck();
            return;
        }
        this.journalLoading = true;
        this.journal = null;
        this.journalGroups = [];
        this.cdr.markForCheck();
        this.ws
            .getReturnJournal(id, cancel)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:journal =>
                {
                    if (run !== this.journalRun)
                    {
                        return;
                    }
                    this.journalLoading = false;
                    this.journal = journal;
                    const groups = new Map<number, ServiceReturnJournalLine[]>();
                    (journal?.Lines ?? []).forEach(x => groups.set(x.Entry, [...(groups.get(x.Entry) ?? []), x]));
                    this.journalGroups =
                        [...groups.entries()].map(([entry, lines]) => ({
                            entry,
                            source:lines[0].Source,
                            voucherNo:lines[0].VoucherNo,
                            lines,
                            total:lines.reduce((sum, x) => sum + (Number(x.Debit) || 0), 0)
                        }));
                    this.cdr.markForCheck();
                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    if (run !== this.journalRun)
                    {
                        return;
                    }
                    this.journalLoading = false;
                    this.journalKey = '';
                    this.journal = null;
                    this.journalGroups = [];
                    this.cdr.markForCheck();
                    this.failed(error, 'The journal of the return could not be loaded.');
                }
            });
    }
    get canEdit(): boolean
    {
        return this.mode === 'add' && !!this.invoice;
    }

    ngOnInit():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/') ? 'view' : url.includes('/add') ? 'add' : 'list';

        this.entityId =
            this.route.snapshot.paramMap.get('id') ?? '';

        if (this.mode === 'list')
        {
            this.loadList();
        }
        else
        {
            this.loadForm();
        }
    }

    private failed(error: any, fallback: string):
        void
    {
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

        this.ws
            .getServiceReturns()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:returns =>
                {
                    this.all =
                        (returns ?? []).map(x => ({
                            ...x,
                            DateText:wsDay(x.ReturnDate),
                            AmountText:wsMoney(x.Amount),
                            ReceiptText:x.ReceiptCancelled ? 'Cancelled' : (x.ReceiptVoucherNo ? 'Kept' : ''),
                            PartsText:x.PartsReturned ? 'Back in store' : 'With the job'
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'Service returns could not be loaded.');
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const range: DateRange =
            { from:this.dateFrom, to:this.dateTo };

        // in the date range, or searched, or still open
        const shown =
            (x: any): boolean =>
                !!find
                || inDateRange(String(x.ReturnDate ?? ''), range);

        const matched =
            this.all.filter(shown).filter(x =>
                !find
                || [x.ReturnNo, x.InvoiceNo, x.JobCardNo, x.CustomerName, x.Mobile, x.Reason]
                    .some(v => String(v ?? '').toLowerCase().includes(find)));

        this.totalRecords = matched.length;

        const pages = Math.max(1, Math.ceil(matched.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        const start = (this.currentPage - 1) * this.pageSize;

        this.rows = matched.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    // the list opens on the current calendar month; a search text
    // looks in all the data, and open work always shows (owner
    // 2026-12-01)
    dateFrom:
        Date | null = currentMonthRange().from;

    dateTo:
        Date | null = currentMonthRange().to;

    onRangeChange(range: DateRange):
        void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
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

    view(row: any):
        void
    {
        void this.router.navigate(['../view', row.PublicId], { relativeTo:this.route });
    }

    goToList():
        void
    {
        void this.router.navigate([this.mode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
    }

    openHistory():
        void
    {
        this.ws
            .getHistory(WS_BILLING_PAGES.returns)
            .subscribe(
            {
                next:items =>
                {
                    this.historyItems = items;
                    this.historyOpened = true;
                    this.cdr.detectChanges();
                },
                error:() => this.toast.error('Error', 'The history could not be loaded.')
            });
    }

    closeHistory():
        void
    {
        this.historyOpened = false;
        this.cdr.detectChanges();
    }


    //===========================================================
    // Form
    //===========================================================

    private loadForm():
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        if (this.mode === 'view')
        {
            this.ws
                .getServiceReturn(this.entityId)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe(
                {
                    next:doc =>
                    {
                        this.loading = false;
                        this.doc = doc;
                        this.returnDate = (doc.ReturnDate ?? '').substring(0, 10);
                        this.reason = doc.Reason ?? '';
                        this.cancelReceipt = doc.ReceiptCancelled;
                        this.returnParts = doc.PartsReturned;
                        if (doc.InvoicePublicId)
                        {
                            this.ws
                                .getReturnInvoice(doc.InvoicePublicId)
                                .pipe(takeUntilDestroyed(this.destroyRef))
                                .subscribe(
                                {
                                    next:invoice =>
                                    {
                                        this.invoice = invoice;
                                        this.cdr.detectChanges();
                                    },
                                    error:() => undefined
                                });
                        }
                        if (this.formTab === 'journal')
                        {
                            this.loadJournal();
                        }
                        this.cdr.detectChanges();
                    },
                    error:error =>
                    {
                        this.loading = false;
                        this.failed(error, 'The service return could not be loaded.');
                    }
                });

            return;
        }

        this.returnDate = hrToText(new Date());

        this.ws
            .getReturnableInvoices()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:invoices =>
                {
                    this.loading = false;
                    this.invoiceItems = (invoices ?? []).map(x => ({ label:x.Text, value:x.PublicId }));
                    this.invoiceBranches = new Map((invoices ?? []).map(x => [x.PublicId, x.BranchId]));
                    this.loadNextNo();

                    const wanted = this.route.snapshot.queryParamMap.get('invoice') ?? '';

                    if (wanted && this.invoiceItems.some(x => x.value === wanted))
                    {
                        this.onInvoice(wanted);
                    }

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;
                    this.failed(error, 'The invoices could not be loaded.');
                }
            });
    }

    onInvoice(value: any):
        void
    {
        this.invoicePublicId = value ? String(value) : '';
        this.invoice = null;
        this.journal = null;
        this.journalGroups = [];
        this.loadNextNo();
        this.cdr.detectChanges();

        if (!this.invoicePublicId)
        {
            return;
        }

        this.ws
            .getReturnInvoice(this.invoicePublicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:invoice =>
                {
                    this.invoice = invoice;
                    this.cancelReceipt = false;
                    if (this.formTab === 'journal')
                    {
                        this.loadJournal();
                    }
                    this.cdr.detectChanges();
                },
                error:error => this.failed(error, 'The service invoice could not be loaded.')
            });
    }

    onDate(date: Date | null):
        void
    {
        this.returnDate = date ? hrToText(date) : '';
        this.loadNextNo();
    }

    onReason(value: any):
        void
    {
        this.reason = String(value ?? '');
    }

    onSwitch(field: 'cancelReceipt' | 'returnParts', event: Event):
        void
    {
        this[field] = (event.target as HTMLInputElement).checked;
        if (this.formTab === 'journal')
        {
            this.loadJournal();
        }
        this.cdr.detectChanges();
    }

    onSave():
        void
    {
        if (this.isSaving || this.loading || !this.canEdit || !this.invoice)
        {
            return;
        }

        if (!this.returnDate)
        {
            this.toast.error('Validation', 'Choose the date.');
            return;
        }

        if (!this.reason.trim())
        {
            this.toast.error('Validation', 'Say why the invoice is returned.');
            return;
        }

        const invoice = this.invoice;

        // the receipt is always kept (owner 2026-12-14)
        const cancelReceipt = false;

        this.confirmDialog.open(
            'Service Return',
            `Reverse ${invoice.InvoiceNo} (${wsMoney(invoice.GrandTotal)}) as a whole? Its journal and its VAT are reversed`
                + (cancelReceipt ? `, its receipt ${invoice.ReceiptVoucherNo} is cancelled` : '')
                + (this.returnParts ? ', the parts of the job go back to the store' : '')
                + '. The job card becomes Work Done again. This cannot be undone.',
            () =>
            {
                this.isSaving = true;

                this.progress.show('Posting', 'Posting the service return...');

                this.ws
                    .postServiceReturn({ InvoicePublicId:invoice.PublicId, ReturnDate:this.returnDate, Reason:this.reason.trim(), CancelReceipt:cancelReceipt, ReturnParts:this.returnParts })
                    .subscribe(
                    {
                        next:saved =>
                            this.progress.finish(() =>
                            {
                                this.isSaving = false;

                                if (saved.Message)
                                {
                                    this.toast.error('Parts', saved.Message);
                                }
                                else
                                {
                                    this.toast.success('Success', `${saved.ReturnNo} was posted.`);
                                }

                                // back to the list (owner 2026-12-10)
                                void this.router.navigate(['../list'], { relativeTo:this.route });
                            }),
                        error:error =>
                        {
                            this.progress.fail();
                            this.isSaving = false;
                            this.failed(error, 'The service return could not be posted.');
                        }
                    });
            },
            'Return',
            'Not yet',
            'danger');
    }

    openInvoice():
        void
    {
        const id = this.doc?.InvoicePublicId || this.invoice?.PublicId;

        if (id)
        {
            void this.router.navigate([this.mode === 'add' ? '../../service-invoices/view' : '../../../service-invoices/view', id], { relativeTo:this.route });
        }
    }
}
