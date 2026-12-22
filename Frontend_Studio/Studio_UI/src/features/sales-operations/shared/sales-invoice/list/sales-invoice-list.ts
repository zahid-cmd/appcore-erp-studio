//===============================================================
// Imports
//===============================================================

import { plainBikeName } from '../../../../../shared/print/customer-name';

import
{
    Component,
    OnInit,
    inject,
    ChangeDetectorRef,
    DestroyRef
}
from '@angular/core';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

import
{
    HttpErrorResponse
}
from '@angular/common/http';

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

//===============================================================
// Models
//===============================================================

import
{
    SalesInvoiceListItem,
    SalesInvoiceListNotice,
    SalesInvoiceNoticeTone,
    checkStageOf
}
from '../sales-invoice.model';

import
{
    formatMoney,
    roundMoney
}
from '../../../../../shared/components/accounting/accounting.models';

//===============================================================
// Shared Components
//===============================================================

import
{
    PageHeaderComponent
}
from '../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    PageCanvasComponent,
    PageCanvasConfig
}
from '../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../shared/components/controls/control-tabs/control-tabs';
import { SearchDropdownComponent } from '../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    SearchBoxComponent
}
from '../../../../../shared/components/utilities/search-box/search-box';

import
{
    CommandCenterComponent
}
from '../../../../../shared/components/utilities/command-center/command-center';

import
{
    ListTableComponent,
    ListTableColumn,
    ListTableRowAction,
    ListTableRowActionEvent
}
from '../../../../../shared/components/layout/list-table/list-table';

import
{
    SummaryLineComponent
}
from '../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../shared/components/controls/pagination/pagination';

import
{
    HistoryDrawerComponent
}
from '../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    ConfirmDialogService
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    ConfirmDialogComponent
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ProgressDialogComponent
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog';

import
{
    ProgressDialogService
}
from '../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    ProgressRunner
}
from '../../../../../shared/components/utilities/progress-dialog/progress-runner';

// Due Collection : the Receive Payment icon of a row
import
{
    DueCollectionDebit,
    DueCollectionDialogComponent,
    DueCollectionTarget
}
from '../due-collection/due-collection-dialog';

// Daily Cash Remittance : the Cash button of the toolbar
import
{
    CashRemittanceDialogComponent,
    CashRemittanceRequest
}
from '../cash-remittance/cash-remittance-dialog';

//===============================================================
// Service
//===============================================================

import
{
    CashRemittanceStatus,
    SalesInvoiceService
}
from '../sales-invoice.service';

import
{
    BikeDeliveriesService
}
from '../../../motor-bike-sales/services/bike-deliveries.service';

import
{
    SALES_INVOICE_PAGE,
    SalesInvoicePageConfig
}
from '../sales-invoice.config';


//===============================================================
// The invoice type (owner 2026-11-27) : Cash, Credit, Credit Card
// EMI or In-House EMI ('' for an invoice saved before the terms)
//===============================================================

function invoiceTypeOf(item: SalesInvoiceListItem): string
{
    const term =
        (item.PaymentTerm ?? '').trim().toLowerCase();

    const emi =
        (item.EmiType ?? '').trim().toLowerCase();

    return term === 'cash' ? 'Cash'
        : term === 'credit' ? 'Credit'
        : term === 'emi' && emi === 'inhouse' ? 'In-House EMI'
        : term === 'emi' && emi === 'creditcard' ? 'Credit Card EMI'
        : term === 'emi' ? 'EMI'
        : '';
}


//===============================================================
// List Row (adds display values)
//===============================================================

type SalesInvoiceRow =
    SalesInvoiceListItem
    &
    {
        // The chip of the Status column
        StatusText:
            string;

        // dd-MM-yyyy
        InvoiceDateText:
            string;

        // "Display Name" (the phone is in it)
        CustomerText:
            string;

        // (2026-11-27) the second line of the customer cell : Cash /
        // Credit / Credit Card EMI / In-House EMI
        InvoiceTypeText:
            string;

        // Second line : the product(s)
        ProductLineText:
            string;

        // (owner 2026-12-03) second line of the customer cell : the
        // mobile, then the product(s)
        CustomerSubText:
            string;

        // (owner 2026-11-29) the tag beside the invoice date : Cash /
        // Credit / Credit Card EMI / In House EMI (full, bold), and its colour
        InvoiceTypeTag:
            string;

        InvoiceTypeTone:
            string;

        // 'danger' while the invoice has a due : the figure is red
        DueTone:
            string;

        // Walk-in tag on the customer cell
        IsWalkIn:
            boolean;

        // MB : a Corporate sale
        IsCorporate:
            boolean;

        CustomerTitle:
            string;

        LineCountText:
            string;

        DeliveryTag:
            string;

        DeliveryTone:
            string;

        InvoiceTotalText:
            string;

        PaidText:
            string;

        // a check inside Paid that is not cleared yet
        PaidSub:
            string;

        // MB : what lowered the invoice without money collected on
        // it (exchange value + booking advance + return), and which
        AdjustedText:
            string;

        AdjustedSub:
            string;

        DueText:
            string;

        // the recovery charge of a dishonoured check inside the Due
        DueSub:
            string;

        // MB : the registration fees of the sale
        RegistrationText:
            string;

        RegistrationDot:
            string;
    };


//===============================================================
// Component
//===============================================================

import
{
    DateRange,
    DateRangeComponent,
    currentMonthRange,
    rangeForQuery
}
from '../../../../../shared/components/controls/date-range/date-range';

@Component(
{
    selector:'sales-invoice-list',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        SearchBoxComponent,
        DateRangeComponent,
        CommandCenterComponent,
        PageCanvasComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,

        SummaryLineComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        DueCollectionDialogComponent,
        CashRemittanceDialogComponent
    ],

    templateUrl:'./sales-invoice-list.html',

    styleUrl:'./sales-invoice-list.css'
})

//===============================================================
// Sales Invoices List (shared by SP / AC / MB : the page's
// config and service come from its own list file)
//
// Errors show as toasts; other messages inline in the toolbar.
//===============================================================

export class SalesInvoiceList
implements OnInit
{
    //===========================================================
    // This page (SP / AC / MB)
    //===========================================================

    readonly page:
        SalesInvoicePageConfig =
        inject(SALES_INVOICE_PAGE);

    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly salesInvoiceService =
        inject(SalesInvoiceService);

    // Motor Bikes : the PDI Sheet of the notice's invoice
    private readonly bikeDeliveries =
        inject(BikeDeliveriesService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly toast =
        inject(ToastService);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    private readonly cdr =
        inject(ChangeDetectorRef);

    // Requests stop when the page is left
    private readonly destroyRef =
        inject(DestroyRef);

    // Progress dialog around Delete / Restore
    private readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    //===========================================================
    // Page Tabs
    //===========================================================

    tabs:
        ControlTab[] =
    [
        {
            id:'all',
            label:'All'
        },
        {
            id:'Draft',
            label:'Draft'
        },
        {
            id:'Approved',
            label:'Approved'
        },
        {
            id:'Posted',
            label:'Posted'
        },
        {
            id:'Cancelled',
            label:'Cancelled'
        }
    ];

    selectedTab:
        string =
        'all';
    // One tab on the left; the status as a dropdown on the right
    // (owner 2026-12-01)
    readonly pageTabs: ControlTab[] = [{ id:'list', label:'Sales Invoices' }];

    readonly statusFilterItems =
        this.tabs.map(x => ({ label:x.id === 'all' ? 'All Statuses' : x.label, value:x.id }));


    //===========================================================
    // Data
    //===========================================================

    invoices:
        SalesInvoiceRow[] =
    [];

    // Rows on all pages after the tab / search (server)
    totalRecords:
        number =
        0;

    // Status counts from the server (search applied)
    counts:
        Record<string, number> =
        {};

    // Server sort ('' = newest first)
    private sortField:
        string =
        '';

    private sortDirection:
        'asc' | 'desc' =
        'asc';

    private searchTimer?:
        number;

    // A load that is out of date is ignored
    private loadSeq:
        number =
        0;

    // Due of the posted invoices that match (server)
    private serverDueTotal:
        number =
        0;

    pagedInvoices:
        SalesInvoiceRow[] =
    [];

    //===========================================================
    // Search, Loading, Notice
    //===========================================================

    searchText:
        string =
        '';

    loading:
        boolean =
        false;

    loadFailed:
        boolean =
        false;

    notice:
        string =
        '';

    noticeTone:
        SalesInvoiceNoticeTone =
        'ok';

    // Invoice the notice is about (Print / Receipt links)
    noticePrintId:
        string =
        '';

    //===========================================================
    // Pagination
    //===========================================================

    currentPage:
        number =
        1;

    pageSize:
        number =
        10;

    //===========================================================
    // History
    //===========================================================

    historyOpened:
        boolean =
        false;

    historyTitle:
        string =
        'Sales Invoice History';

    historyItems:
        any[] =
    [];

    //===========================================================
    // Page Canvas Configuration
    //===========================================================

    readonly canvasConfig:
        PageCanvasConfig =
    {
        mode:'list',
        showHeader:false,
        showFooter:true,
        reserveFooterSpace:true,
        bodyScrollable:true,
        fixedHeight:true,
        visibleRows:10,
        rowHeight:44,
        headerHeight:36,
        footerHeight:56
    };

    //===========================================================
    // Table Columns
    //===========================================================

    readonly columns:
        ListTableColumn[] =
    [
        // balanced widths, one scheme for every list
        {
            header:'#',
            field:'serial',
            type:'serial',
            width:'56px',
            align:'center'
        },
        // (owner 2026-11-27) two lines : the number over the date
        {
            header:'Invoice No / Date',
            field:'InvoiceNo',
            // (owner 2026-12-03) the full invoice number
            width:'240px',
            align:'left',
            subField:'InvoiceDateText',
            // (owner 2026-11-29) Cash / Credit / CC EMI / IH EMI
            tagField:'InvoiceTypeTag',
            tagToneField:'InvoiceTypeTone',
            // MB : a Corporate sale (several chassis)
            flagField:'IsCorporate',
            flagText:'Corporate'
        },
        // the customer over the invoice type
        {
            header:'Customer / Product',
            field:'CustomerText',
            width:'280px',
            align:'left',
            subField:'CustomerSubText',
            flagField:'IsWalkIn',
            flagText:'Walk-in',
            flagTitleField:'CustomerTitle'
        },
        {
            header:'Items',
            field:'LineCountText',
            width:'60px',
            align:'center'
        },
        {
            header:'Invoice Total',
            field:'InvoiceTotalText',
            width:'130px',
            align:'right'
        },
        {
            header:'Paid',
            field:'PaidText',
            subField:'PaidSub',
            width:'130px',
            align:'right'
        },
        // MB : the exchange value, the booking advance and what a
        // sales return settled (owner 2026-11-28), named under the
        // figure. Total - Paid - Adjusted = Due
        ...(this.page.pageType === 'MB'
            ? [
                {
                    header:'Adjusted',
                    field:'AdjustedText',
                    subField:'AdjustedSub',
                    width:'105px',
                    align:'right'
                } as ListTableColumn
            ]
            : []),
        {
            header:'Due',
            field:'DueText',
            subField:'DueSub',
            width:'110px',
            align:'right',
            // (owner 2026-11-29) red while there is a due
            toneField:'DueTone'
        },
        // MB : where the registration fees stand (owner 2026-11-23)
        ...(this.page.pageType === 'MB'
            ? [
                {
                    header:'Registration',
                    field:'RegistrationText',
                    width:'165px',
                    align:'left',
                    dotField:'RegistrationDot'
                } as ListTableColumn
            ]
            : []),
        {
            header:'Status',
            // (owner 2026-11-29) Returned / Partly Returned on a posted
            // invoice with a posted sales return, else the status
            field:'StatusText',
            type:'status',
            // MB (owner 2026-12-04) : the bike is not delivered yet,
            // a note under the status
            tagField:'DeliveryTag',
            tagToneField:'DeliveryTone',
            width:'160px',
            align:'center'
        },
        {
            header:'Actions',
            field:'actions',
            type:'actions',
            // (2026-12-01) room for the Receive Payment icon
            width:'165px',
            align:'center'
        }
    ];

    // Print (A4) on rows that print : Approved / Posted / Cancelled
    // Receive Payment (owner 2026-12-01) : on a posted invoice with
    // a due (not EMI : its installments are on Collections), only
    // for a user with Add on the Receipt Voucher page
    rowActions:
        ListTableRowAction[] =
        this.buildRowActions();

    // Add on the Receipt Voucher page (asked once, on load)
    canCollectDue =
        false;

    // The row whose due is being received (the pop-up is open)
    collectTarget:
        DueCollectionTarget | null = null;

    private buildRowActions():
        ListTableRowAction[]
    {
        return [
            {
                key:'collect',
                icon:'fas fa-hand-holding-dollar',
                title:'Receive Payment',
                tone:'success',
                visible:
                    (row: SalesInvoiceRow) =>
                        this.canCollectDue
                        && row.Status === 'Posted'
                        && (Number(row.DueAmount) || 0) > 0
                        && row.PaymentTerm !== 'EMI'
            },
            {
                key:'print',
                icon:'fas fa-print',
                title:'Print Sales Invoice',
                tone:'primary',
                visible:
                    (row: SalesInvoiceRow) =>
                        row.Status !== 'Draft'
            }
        ];
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        this.readNotice();

        this.loadItems();

        this.loadDueCollectionAccess();

        this.loadCash();
    }

    //===========================================================
    // Daily Cash Remittance (owner 2026-12-02) : the Cash button
    // of the toolbar and its pop-up (Transfer Now)
    //===========================================================

    // The branch's cash (null until the server answers)
    cash:
        CashRemittanceStatus | null = null;

    cashOpen =
        false;

    get cashTitle():
        string
    {
        const cash =
            this.cash;

        if (!cash)
        {
            return '';
        }

        return cash.Blocked
            ? cash.Message
            : `${cash.BranchName} : collected today Tk ${formatMoney(cash.CollectedToday)}, remitted Tk ${formatMoney(cash.RemittedToday)}, cash in hand Tk ${formatMoney(cash.Balance)}`;
    }

    private loadCash():
        void
    {
        this.salesInvoiceService
            .getCashRemittance()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    status =>
                    {
                        this.cash = status.BranchName ? status : null;

                        this.cdr.detectChanges();
                    },
                // no answer : no button
                error:
                    () => undefined
            });
    }

    openCash():
        void
    {
        if
        (
            !this.cash
            ||
            this.progress.busy
        )
        {
            return;
        }

        this.cashOpen = true;

        this.cdr.detectChanges();

        // the figures of this minute
        this.loadCash();
    }

    closeCash():
        void
    {
        this.cashOpen = false;

        this.cdr.detectChanges();
    }

    // Transfer Now : saved, approved and posted at once
    onCashTransfer
    (
        request:
            CashRemittanceRequest
    ):
        void
    {
        const cash =
            this.cash;

        if
        (
            !cash
            ||
            this.progress.busy
        )
        {
            return;
        }

        // Asked first (owner 2026-12-02) : the pop-up stays open
        // behind the question, No goes back to it
        const note =
            (request.Narration ?? '').trim();

        this.confirmDialog.open(
            'Transfer Cash',
            `Send Tk ${formatMoney(request.Amount)} of ${cash.BranchName} to ${cash.CentralCashName}? `
            + (note ? `Note : ${note}. ` : 'No note typed. ')
            + 'The Fund Transfer is posted at once.',
            () => this.runCashTransfer(cash, request),
            'Transfer Now',
            'Cancel',
            'primary'
        );
    }

    private runCashTransfer
    (
        cash:
            CashRemittanceStatus,
        request:
            CashRemittanceRequest
    ):
        void
    {
        if
        (
            this.progress.busy
        )
        {
            return;
        }

        this.cashOpen = false;

        this.progress
            .run(
                'Transferring Cash',
                `Please wait while Tk ${formatMoney(request.Amount)} of ${cash.BranchName} is being sent to the Central Cash...`,
                'Cash transferred.',
                this.salesInvoiceService.remitCash(request.FromLedgerCode, request.Amount, request.Narration)
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        // a toast, not the toolbar line (owner 2026-12-02)
                        this.toast.success(
                            'Cash Transferred',
                            `Tk ${formatMoney(saved.Amount)} of ${cash.BranchName} sent to ${cash.CentralCashName} by ${saved.VoucherNo}.`
                        );

                        this.loadCash();
                    },
                error:
                (
                    error:
                        any
                ):
                    void =>
                {
                    console.error(
                        'Cash Remittance Error:',
                        error
                    );

                    this.setNotice(
                        typeof error?.error === 'string' && error.error
                            ? error.error
                            : error?.error?.message ?? 'The cash could not be transferred.',
                        'error'
                    );

                    this.loadCash();
                }
            });
    }

    //===========================================================
    // Due Collection : may this user receive a due here ?
    //===========================================================

    private loadDueCollectionAccess():
        void
    {
        this.salesInvoiceService
            .getDueCollectionAccess()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    access =>
                    {
                        this.canCollectDue = !!access?.Allowed;

                        // a new list : the table reads the icons again
                        this.rowActions = this.buildRowActions();

                        this.cdr.detectChanges();
                    },
                // no answer : no icon
                error:
                    () => undefined
            });
    }

    private openCollect
    (
        row:
            SalesInvoiceRow
    ):
        void
    {
        if
        (
            this.progress.busy
        )
        {
            return;
        }

        this.collectTarget =
        {
            PublicId:row.PublicId ?? '',
            InvoiceNo:row.InvoiceNo,
            CustomerText:row.CustomerText,
            BranchName:row.BranchName,
            Due:Number(row.DueAmount) || 0,
            InvoiceDate:String((row as any).InvoiceDate ?? '').substring(0, 10)
        };

        this.collectDate = '';

        this.cdr.detectChanges();
    }

    // The Receipt Date of the pop-up (owner 2026-12-10)
    private collectDate =
        '';

    onCollectDate(value: string):
        void
    {
        this.collectDate = value ?? '';
    }

    closeCollect():
        void
    {
        this.collectTarget = null;

        this.cdr.detectChanges();
    }

    // The rows of the pop-up : saved, approved and posted at once
    onCollectDue
    (
        debits:
            DueCollectionDebit[]
    ):
        void
    {
        const target =
            this.collectTarget;

        if
        (
            !target
            ||
            this.progress.busy
        )
        {
            return;
        }

        this.collectTarget = null;

        this.progress
            .run(
                'Receiving Payment',
                `Please wait while the due of "${target.InvoiceNo}" is being received...`,
                'Payment received.',
                this.salesInvoiceService.collectDue(target.PublicId, debits, this.collectDate)
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.setNotice(
                            `${saved.InvoiceNo} : Tk ${formatMoney(saved.Amount)} received at ${target.BranchName} by ${saved.ReceiptVoucherNo}.`
                            + (saved.DueLeft > 0 ? ` Tk ${formatMoney(saved.DueLeft)} stays due.` : ' No due is left.'),
                            'ok'
                        );

                        this.loadItems();

                        this.loadCash();
                    },
                error:
                (
                    error:
                        any
                ):
                    void =>
                {
                    console.error(
                        'Collect Due Error:',
                        error
                    );

                    this.setNotice(
                        typeof error?.error === 'string' && error.error
                            ? error.error
                            : error?.error?.message ?? `The due of ${target.InvoiceNo} could not be received.`,
                        'error'
                    );
                }
            });
    }

    //===========================================================
    // Notice left by the form (router state)
    //===========================================================

    private readNotice():
        void
    {
        const state =
            (typeof history !== 'undefined' ? history.state : null) as Partial<SalesInvoiceListNotice> | null;

        const text =
            String(state?.siNotice ?? '').trim();

        if
        (
            text
        )
        {
            this.noticePrintId =
                String(state?.siPrintId ?? '');

            this.setNotice(
                text,
                state?.siTone ?? 'ok'
            );

            // In-House EMI saved as a draft (2026-11-29) : the list
            // and its notice first, then (1.5 s) the offer to go to
            // EMI Agreements
            const emiInvoice =
                String(state?.siEmiAgreement ?? '').trim();

            if (emiInvoice)
            {
                const timer =
                    window.setTimeout(
                        () => this.offerEmiAgreement(emiInvoice),
                        1500);

                this.destroyRef.onDestroy(
                    () => window.clearTimeout(timer));
            }

            // Shown once : a reload of the list does not repeat it
            try
            {
                history.replaceState(
                    {
                        ...history.state,
                        siNotice:undefined,
                        siTone:undefined,
                        siPrintId:undefined,
                        siEmiAgreement:undefined
                    },
                    ''
                );
            }
            catch
            {
                // Not important
            }
        }
    }

    // In-House EMI : the agreement paper must be completed, printed
    // and signed before the invoice can be approved
    private offerEmiAgreement
    (
        invoiceNo:
            string
    ):
        void
    {
        this.confirmDialog.open(
            'In-House EMI : agreement',
            `${invoiceNo} is saved as Draft. Its In-House EMI agreement must be completed, printed and signed before the invoice can be approved. Go to EMI Agreements now?`,
            () =>
            {
                void this.router.navigateByUrl(
                    '/emi-management/in-house-emi/emi-agreements/list'
                );
            },
            'Go to EMI Agreements',
            'Not now',
            'primary'
        );
    }

    private setNotice
    (
        text:
            string,
        tone:
            SalesInvoiceNoticeTone
    ):
        void
    {
        // Failures go to the toast (owner 2026-11-09)
        if
        (
            tone === 'error'
        )
        {
            this.toast.error(
                this.page.title,
                text);

            return;
        }

        // Every message is a toast now : nothing on the page
        // toolbar (owner 2026-12-02; the line pushed the Cash
        // button out of the toolbar)
        if
        (
            tone === 'warn'
        )
        {
            this.toast.warning(
                this.page.title,
                text);
        }
        else
        {
            this.toast.success(
                this.page.title,
                text);
        }

        this.notice =
            '';

        this.noticePrintId =
            '';

        this.noticeTone =
            tone;

        this.cdr.detectChanges();
    }

    clearNotice():
        void
    {
        this.notice =
            '';

        this.noticePrintId =
            '';

        this.cdr.detectChanges();
    }

    // Motor Bikes : the notice offers the PDI Sheet (the invoice
    // itself prints after the PDI); the other pages the invoice
    get isBikePage():
        boolean
    {
        return this.page.printKey === 'sales-invoices-mb';
    }

    // PDI Sheet of the saved invoice's bike. PDI done : the filled
    // sheet prints. Not done yet : the blank PDI copy prints.
    onNoticePdi():
        void
    {
        const id =
            this.noticePrintId;

        if (!id)
        {
            return;
        }

        this.bikeDeliveries
            .getList('All', '')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    list =>
                    {
                        const rows =
                            list.Rows.filter(row => row.InvoicePublicId === id);

                        if (rows.length === 1 && rows[0].DeliveryPublicId)
                        {
                            const url =
                                this.router.serializeUrl(
                                    this.router.createUrlTree(
                                        ['/print-viewer', 'bike-deliveries', rows[0].DeliveryPublicId],
                                        { queryParams:{ doc:'pdi-sheet' } }));

                            if (!window.open(url, '_blank'))
                            {
                                this.setNotice(
                                    'The print tab was blocked by the browser. Allow pop-ups for this site and try again.',
                                    'error');
                            }

                            return;
                        }

                        // PDI not done yet : the blank PDI copy of the
                        // invoice (to fill by hand)
                        this.openPrint(id, 'pdi-copy');
                    },
                error:
                    () =>
                    {
                        this.openPrint(id, 'pdi-copy');
                    }
            });
    }

    get noticeIcon():
        string
    {
        switch
        (
            this.noticeTone
        )
        {
            case 'error':
                return 'fas fa-circle-exclamation';

            case 'warn':
                return 'fas fa-circle-info';

            default:
                return 'fa-regular fa-circle-check';
        }
    }

    //===========================================================
    // Helpers
    //===========================================================

    money
    (
        value:
            number
    ):
        string
    {
        return formatMoney(value);
    }

    // MB : registration fees still to collect on those invoices
    // (beside the due, never inside it)
    private serverRegistrationDueTotal:
        number =
        0;

    get registrationDueTotal():
        number
    {
        return roundMoney(
            this.serverRegistrationDueTotal
        );
    }

    // Due of the posted invoices on all pages (tab and search applied)
    get dueTotal():

        number
    {
        return roundMoney(
            this.serverDueTotal
        );
    }

    private extractErrorMessage
    (
        error:
            unknown,
        fallback:
            string
    ):
        string
    {
        if
        (
            error instanceof HttpErrorResponse
        )
        {
            if
            (
                typeof error.error === 'string'
                &&
                error.error.trim()
            )
            {
                return error.error.trim();
            }

            if
            (
                error.error?.message
            )
            {
                return error.error.message;
            }

            if
            (
                error.error?.title
            )
            {
                return error.error.title;
            }
        }

        return fallback;
    }

    // yyyy-MM-dd -> dd-MM-yyyy
    private toDisplayDate
    (
        value:
            string
    ):
        string
    {
        const parts =
            (value ?? '').substring(0, 10).split('-');

        return parts.length === 3
            ? `${parts[2]}-${parts[1]}-${parts[0]}`
            : value ?? '';
    }

    //===========================================================
    // Load Items : one page from the server (tab / search /
    // sort / page)
    //===========================================================

    loadItems():
        void
    {
        this.loading =
            true;

        this.loadFailed =
            false;

        const seq =
            ++this.loadSeq;

        this.cdr.detectChanges();

        this.salesInvoiceService
            .getPaged
            ({
                page:
                    this.currentPage,
                pageSize:
                    this.pageSize,
                search:
                    this.searchText,
                sort:
                    this.sortField,
                dir:
                    this.sortDirection,
                tab:
                    this.selectedTab,
                ...rangeForQuery(this.searchText, { from:this.dateFrom, to:this.dateTo })
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    result =>
                    {
                        if
                        (
                            seq !== this.loadSeq
                        )
                        {
                            return;
                        }

                        this.invoices =
                            result.items.map(item => this.toRow(item));

                        this.pagedInvoices =
                            this.invoices;

                        this.totalRecords =
                            result.totalCount;

                        this.currentPage =
                            result.page || 1;

                        this.counts =
                            result.counts ?? {};

                        this.serverDueTotal =
                            result.dueTotal;

                        this.serverRegistrationDueTotal =
                            result.registrationDueTotal ?? 0;


                        this.loading =
                            false;

                        this.cdr.detectChanges();
                    },

                error:
                (
                    error:
                        unknown
                ):
                    void =>
                {
                    if
                    (
                        seq !== this.loadSeq
                    )
                    {
                        return;
                    }

                    console.error(
                        'Load Sales Invoices Error:',
                        error
                    );

                    this.invoices =
                        [];

                    this.pagedInvoices =
                        [];

                    this.totalRecords =
                        0;

                    this.counts =
                        {};

                    this.loading =
                        false;

                    this.loadFailed =
                        true;

                    this.setNotice(
                        this.extractErrorMessage(error, 'Unable to load the sales invoices.'),
                        'error'
                    );
                }
            });
    }

    // The Adjusted column : exchange value + booking advance + what
    // a posted sales return settled
    private adjustedOf
    (
        item:
            { ExchangeAmount?: number; BookingAdvance?: number; ReturnAdjusted: number }
    ):
        number
    {
        return Math.round(((item.ExchangeAmount ?? 0) + (item.BookingAdvance ?? 0) + (item.ReturnAdjusted || 0)) * 100) / 100;
    }

    // A list row with its display values
    private toRow
    (
        item:
            SalesInvoiceListItem
    ):
        SalesInvoiceRow
    {
        return ({
                ...item,

                // (owner 2026-12-03) a posted invoice whose check was
                // dishonoured and is still owed : Check Dishonoured
                StatusText:
                    item.Status === 'Posted' && item.ReturnState
                        ? (item.ReturnState === 'Partly Returned' ? 'Partly Returned' : 'Returned')
                        : item.Status === 'Posted' && checkStageOf(item.CheckNote) === 'Dishonoured'
                            ? 'Check Dishonoured'
                        : item.Status === 'Posted' && checkStageOf(item.CheckNote) === 'Deposited'
                            ? 'Check Deposited'
                        : item.Status === 'Posted' && checkStageOf(item.CheckNote) === 'Pending'
                            ? 'Check In Hand'
                            : item.Status,

                InvoiceDateText:
                    this.toDisplayDate(
                        item.InvoiceDate
                    ),

                // name on top; the mobile goes to the second line
                // (the name is kept as "NAME - mobile")
                CustomerText:
                    (
                        item.CustomerPhone && (item.CustomerName || '').endsWith(' - ' + item.CustomerPhone)
                            ? (item.CustomerName || '').slice(0, -(' - ' + item.CustomerPhone).length)
                            : (item.CustomerName || '')
                    )
                    ||
                    item.CustomerCode
                    ||
                    '-',

                CustomerSubText:
                    [item.CustomerPhone, plainBikeName(item.ProductText)].filter(x => !!x).join(' · '),

                InvoiceTypeText:
                    invoiceTypeOf(item),

                ProductLineText:
                    plainBikeName(item.ProductText),

                InvoiceTypeTag:
                    ({ 'Cash':'Cash', 'Credit':'Credit', 'Credit Card EMI':'Credit Card EMI', 'In-House EMI':'In House EMI', 'EMI':'EMI' } as Record<string, string>)[invoiceTypeOf(item)] ?? '',

                InvoiceTypeTone:
                    ({ 'Cash':'green', 'Credit':'amber', 'Credit Card EMI':'blue', 'In-House EMI':'purple', 'EMI':'blue' } as Record<string, string>)[invoiceTypeOf(item)] ?? '',

                DueTone:
                    item.Status !== 'Cancelled' && item.DueAmount > 0 ? 'danger' : '',

                IsWalkIn:
                    item.CustomerTag === 'Walk-in',

                IsCorporate:
                    item.SaleType === 'Corporate',

                CustomerTitle:
                    [item.CustomerCode, item.CustomerTag].filter(x => !!x).join(' · '),

                LineCountText:
                    String(item.LineCount || 0),

                // MB : bikes of a posted invoice still to hand over
                // (a returned invoice has nothing to deliver)
                DeliveryTag:
                    (item.DeliveryPending ?? 0) <= 0 || (!!item.ReturnState && item.ReturnState !== 'Partly Returned') ? ''
                    : (item.BikeCount ?? 0) > 1
                        ? `Delivery pending ${item.DeliveryPending}/${item.BikeCount}`
                        : 'Delivery pending',

                DeliveryTone:
                    'amber',

                InvoiceTotalText:
                    formatMoney(item.InvoiceTotal),

                PaidText:
                    item.PaidAmount > 0
                        ? formatMoney(item.PaidAmount)
                        : '-',
                // Cancelled : the money stays received (sales cash /
                // Central Cash) until Accounts refunds it (owner 2026-12-03)
                PaidSub:
                    item.Status === 'Cancelled' && item.PaidAmount > 0 ? 'To refund'
                    : (item.CheckInHand ?? 0) > 0
                        ? (
                            checkStageOf(item.CheckNote) === 'Dishonoured' ? 'Check dishonoured'
                            : checkStageOf(item.CheckNote) === 'Deposited' ? 'Waiting in clearing'
                            : 'Not deposited yet'
                        )
                        : checkStageOf(item.CheckNote) === 'Dishonoured' ? 'Check dishonoured'
                        : '',

                AdjustedText:
                    this.adjustedOf(item) > 0
                        ? formatMoney(this.adjustedOf(item))
                        : '-',
                AdjustedSub:
                    [
                        (item.ExchangeAmount ?? 0) > 0 ? 'Exchange' : '',
                        (item.BookingAdvance ?? 0) > 0 ? 'Booking' : '',
                        item.ReturnAdjusted > 0 ? 'Return' : ''
                    ]
                    .filter(x => !!x)
                    .join(' + '),

                DueText:
                    item.Status !== 'Cancelled' && item.DueAmount > 0
                        ? formatMoney(item.DueAmount)
                        : '-',
                DueSub:
                    (item.CheckCharge ?? 0) <= 0 ? ''
                        : (item.CheckCharge ?? 0) >= item.DueAmount ? 'Check charge'
                        : 'incl. check charge ' + formatMoney(item.CheckCharge ?? 0),

                RegistrationText:
                    (
                        item.RegistrationCollection === 'Partial'
                            ? `Reg. due ${formatMoney(item.RegistrationDue)}`

                            : item.RegistrationCollection || '\u2014'
                    )
                    + (item.RegistrationNote ? ` (${item.RegistrationNote})` : ''),

                RegistrationDot:
                    item.RegistrationCollection === 'Collected' ? '#047857'
                    : item.RegistrationCollection === 'Partial' ? '#d97706'
                    : item.RegistrationCollection === 'Locked' ? '#b4232c'
                    : item.RegistrationCollection === 'Cancelled' ? '#94a3b8'
                    : ''
            });
    }

    //===========================================================
    // Filters (on the server)
    //===========================================================

    // Back to page 1 and load
    //===========================================================
    // Date Range (invoice date; owner 2026-12-01) : the list opens
    // on the current month; a search looks in all dates
    //===========================================================

    dateFrom:
        Date | null =
        currentMonthRange().from;

    dateTo:
        Date | null =
        currentMonthRange().to;

    onRangeChange
    (
        range:
            DateRange
    ):
        void
    {
        this.dateFrom = range.from;

        this.dateTo = range.to;

        this.reload();
    }

    private reload():
        void
    {
        this.currentPage =
            1;

        this.loadItems();
    }

    onTabChange
    (
        value:
            string
    ):
        void
    {
        this.selectedTab =
            value;

        this.reload();
    }

    // Search after a short pause in typing
    onSearch
    (
        value:
            string
    ):
        void
    {
        this.searchText =
            value
            ??
            '';

        if
        (
            this.searchTimer
        )
        {
            clearTimeout(this.searchTimer);
        }

        this.searchTimer =
            window.setTimeout
            (
                () =>
                {
                    this.searchTimer =
                        undefined;

                    this.reload();
                },
                300
            );
    }

    //===========================================================
    // Sort (on the server)
    //===========================================================

    onSort
    (
        event:
        {
            field:
                string;
            direction:
                'asc' | 'desc';
        }
    ):
        void
    {
        this.sortField =
            event?.field ?? '';

        this.sortDirection =
            event?.direction === 'desc'
                ? 'desc'
                : 'asc';

        this.reload();
    }

    //===========================================================
    // Refresh
    //===========================================================

    refresh():
        void
    {
        this.searchText =
            '';

        this.selectedTab =
            'all';

        this.sortField =
            '';

        this.currentPage =
            1;

        this.notice =
            '';

        this.loadItems();
    }

    //===========================================================
    // Pagination (on the server)
    //===========================================================

    onPageChange
    (
        page:
            number
    ):
        void
    {
        this.currentPage =
            page;

        this.loadItems();
    }

    onPageSizeChange
    (
        size:
            number
    ):
        void
    {
        this.pageSize =
            size;

        this.reload();
    }

    //===========================================================
    // Summary Line (below the canvas) : invoices by status
    // (search applied)
    //===========================================================

    get summaryTotal():
        number
    {
        return Number(this.counts['All'] ?? 0);
    }

    // A status count ; the server keys are the status names
    countOf
    (
        status:
            string
    ):
        number
    {
        const key =
            Object.keys(this.counts).find(k => k.toLowerCase() === status.toLowerCase());

        return key ? Number(this.counts[key] ?? 0) : 0;
    }

    get summaryNote():
        string
    {
        return this.searchText.trim()
            ? 'Filtered records'
            : 'All records';
    }

    summaryText(
        value: number
    ):
        string
    {
        return value.toLocaleString('en-US');
    }

    //===========================================================
    // Add / View / Edit
    //===========================================================

    add():
        void
    {
        // Daily Cash Remittance : sales blocked - Add looks disabled
        // and says why here, not at Save (owner 2026-12-02)
        if (this.cash?.Blocked)
        {
            this.toast.warning(
                'Sales Blocked',
                this.cash.Message || 'Remit the branch cash to the Central Cash first (Cash button).');

            return;
        }

        void this.router.navigate(
            ['add'],
            { relativeTo:this.route.parent }
        );
    }

    view
    (
        item:
            SalesInvoiceRow
    ):
        void
    {
        void this.router.navigate(
            ['view', item.PublicId],
            { relativeTo:this.route.parent }
        );
    }

    // Only drafts can be changed; others open in View
    edit
    (
        item:
            SalesInvoiceRow
    ):
        void
    {
        void this.router.navigate(
            [item.Status === 'Draft' ? 'edit' : 'view', item.PublicId],
            { relativeTo:this.route.parent }
        );
    }

    //===========================================================
    // Row actions : Print (A4)
    //===========================================================

    onRowAction
    (
        event:
            ListTableRowActionEvent
    ):
        void
    {
        if
        (
            event.key === 'collect'
        )
        {
            this.openCollect(
                event.row as SalesInvoiceRow
            );

            return;
        }

        if
        (
            event.key !== 'print'
        )
        {
            return;
        }

        const row =
            event.row as SalesInvoiceRow;

        this.openPrint(
            row.PublicId ?? '',
            this.page.a4DocKey
        );
    }

    // /print-viewer/<page print key>/<id>?doc=<document key>
    openPrint
    (
        id:
            string,
        docKey:
            string
    ):
        void
    {
        if
        (
            !id
        )
        {
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', this.page.printKey, id],
                    { queryParams:{ doc:docKey } }
                )
            );

        // Not "noopener" : the new tab keeps this session's login
        const tab =
            window.open(
                url,
                '_blank'
            );

        if
        (
            !tab
        )
        {
            this.setNotice(
                'The print tab was blocked by the browser. Allow pop-ups for this site and try again.',
                'warn'
            );
        }
    }

    //===========================================================
    // Delete (drafts only)
    //===========================================================

    delete
    (
        item:
            SalesInvoiceRow
    ):
        void
    {
        if
        (
            this.progress.busy
        )
        {
            return;
        }

        if
        (
            item.Status !== 'Draft'
        )
        {
            this.setNotice(
                `${item.InvoiceNo} is ${item.Status}. Only a draft can be deleted; an approved or posted invoice is cancelled from its page.`,
                'warn'
            );

            return;
        }

        this.confirmDialog.open(
            'Delete Sales Invoice',
            `Are you sure you want to delete draft "${item.InvoiceNo}"?`,
            ():
                void =>
            {
                // Next tick : let the confirm dialog close first
                setTimeout(
                    () =>
                        this.deleteItem(
                            item
                        )
                );
            }
        );
    }

    private deleteItem
    (
        item:
            SalesInvoiceRow
    ):
        void
    {
        this.progress
            .run(
                'Deleting Sales Invoice',
                `Please wait while "${item.InvoiceNo}" is being deleted...`,
                'Sales invoice deleted.',
                this.salesInvoiceService.delete(item.PublicId ?? '')
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                ():
                    void =>
                {
                    this.setNotice(
                        `${item.InvoiceNo} deleted. Restore brings back the latest deleted draft.`,
                        'ok'
                    );

                    this.loadItems();
                },

                error:
                (
                    error:
                        unknown
                ):
                    void =>
                {
                    console.error(
                        'Delete Sales Invoice Error:',
                        error
                    );

                    this.setNotice(
                        this.extractErrorMessage(error, 'Failed to delete the sales invoice.'),
                        'error'
                    );
                }
            });
    }

    //===========================================================
    // Restore (the most recently deleted draft)
    //===========================================================

    restore():
        void
    {
        if
        (
            this.progress.busy
        )
        {
            return;
        }

        this.confirmDialog.open(
            'Restore Sales Invoice',
            'Are you sure you want to restore the most recently deleted draft sales invoice?',
            ():
                void =>
            {
                setTimeout(
                    () =>
                        this.restoreItem()
                );
            },
            'Restore',
            'Cancel',
            'primary'
        );
    }

    private restoreItem():
        void
    {
        this.progress
            .run(
                'Restoring Sales Invoice',
                'Please wait while the most recently deleted draft is being restored...',
                'Sales invoice restored.',
                this.salesInvoiceService.restore()
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                ():
                    void =>
                {
                    this.setNotice(
                        'The most recently deleted draft has been restored.',
                        'ok'
                    );

                    this.loadItems();
                },

                error:
                (
                    error:
                        unknown
                ):
                    void =>
                {
                    console.error(
                        'Restore Sales Invoice Error:',
                        error
                    );

                    const nothing =
                        error instanceof HttpErrorResponse
                        &&
                        error.status === 404;

                    this.setNotice(
                        nothing
                            ? 'There are no deleted sales invoices available to restore.'
                            : this.extractErrorMessage(error, 'Failed to restore the sales invoice.'),
                        nothing ? 'warn' : 'error'
                    );
                }
            });
    }

    //===========================================================
    // History
    //===========================================================

    openHistory():
        void
    {
        this.salesInvoiceService
            .getHistory()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                (
                    response:
                        any[]
                ):
                    void =>
                {
                    this.historyItems =
                        (Array.isArray(response) ? response : []).map
                        (
                            history =>
                            ({
                                title:
                                    history.ActivityTitle
                                    ??
                                    history.activityTitle,

                                description:
                                    history.ActivityDescription
                                    ??
                                    history.activityDescription,

                                user:
                                    history.PerformedByName
                                    ??
                                    history.performedByName
                                    ??
                                    'System',

                                dateTime:
                                    new Date(
                                        history.PerformedDate
                                        ??
                                        history.performedDate
                                    )
                                    .toLocaleString(),

                                badge:
                                    history.ActivityType
                                    ??
                                    history.activityType
                            })
                        );

                    this.historyTitle =
                        'Sales Invoice History';

                    this.historyOpened =
                        true;

                    this.cdr.detectChanges();
                },

                error:
                (
                    error:
                        unknown
                ):
                    void =>
                {
                    console.error(
                        'History Load Failed:',
                        error
                    );

                    this.setNotice(
                        'Failed to load the sales invoice history.',
                        'error'
                    );
                }
            });
    }

    closeHistory():
        void
    {
        this.historyOpened =
            false;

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
        const v: string[] =
        [
            String(this.summaryText(this.summaryTotal)),
            String(this.summaryText(this.countOf('Draft'))),
            String(this.summaryText(this.countOf('Approved'))),
            String(this.summaryText(this.countOf('Posted'))),
            String(this.summaryText(this.countOf('Cancelled')))
        ];
        const key = v.join('|');
        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Total', value:v[0], tone:'' },
                    { label:'Draft', value:v[1], tone:'' },
                    { label:'Approved', value:v[2], tone:'' },
                    { label:'Posted', value:v[3], tone:'ok' },
                    { label:'Cancelled', value:v[4], tone:'bad' }
                ]
            };
        }
        return this.summaryCache.items;
    }
}
