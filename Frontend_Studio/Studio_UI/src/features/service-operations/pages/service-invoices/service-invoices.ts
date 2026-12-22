//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    ChangeDetectorRef,
    DestroyRef,
    ViewChild,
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

import
{
    Observable,
    catchError,
    forkJoin,
    of,
    switchMap
}
from 'rxjs';

import
{
    DocumentTermsComponent
}
from '../../../../shared/components/utilities/document-terms/document-terms';

import { PageHeaderComponent } from '../../../../shared/components/layout/page-header/page-header';
import { PageToolbarComponent } from '../../../../shared/components/layout/page-toolbar/page-toolbar';
import { ControlTab, ControlTabsComponent } from '../../../../shared/components/controls/control-tabs/control-tabs';
import { PageCanvasComponent, PageCanvasConfig } from '../../../../shared/components/layout/page-canvas/page-canvas';
import { SearchDropdownComponent } from '../../../../shared/components/controls/search-dropdown/search-dropdown';
import { TextboxComponent } from '../../../../shared/components/controls/textbox/textbox';
import { DatepickerComponent } from '../../../../shared/components/controls/datepicker/datepicker';
import { FormModalComponent } from '../../../../shared/components/utilities/form-modal/form-modal';
import { SearchBoxComponent } from '../../../../shared/components/utilities/search-box/search-box';
import { DateRange, DateRangeComponent, currentMonthRange, inDateRange } from '../../../../shared/components/controls/date-range/date-range';
import { CommandCenterComponent } from '../../../../shared/components/utilities/command-center/command-center';
import { ListTableColumn, ListTableComponent, ListTableRowAction, ListTableRowActionEvent } from '../../../../shared/components/layout/list-table/list-table';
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
import { DueCollectionDebit, DueCollectionDialogComponent, DueCollectionTarget } from '../../../sales-operations/shared/sales-invoice/due-collection/due-collection-dialog';
import { openServiceInvoicePrint } from '../../print/service-invoice.print';
import { CashRemittanceDialogComponent, CashRemittanceRequest } from '../../../sales-operations/shared/sales-invoice/cash-remittance/cash-remittance-dialog';
import { CashRemittanceStatus } from '../../../sales-operations/shared/sales-invoice/sales-invoice.service';

import
{
    SaveServiceInvoice,
    ServiceInvoice,
    ServiceInvoiceLine,
    ServiceInvoiceLookups,
    WS_BILLING_PAGES,
    WsLedger,
    wsDateTime,
    wsDay,
    wsMoney,
    wsStatusColor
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

// Outside work typed on the invoice
interface OutsideLine
{
    key: number;
    ItemName: string;
    Note: string;
    Cost: string;
    Amount: string;
}

// How the invoice is collected
interface PayLine
{
    key: number;
    Mode: string;
    LedgerCode: string;
    Amount: string;
    TransactionRef: string;

    // The user typed the amount : it is not filled again
    touched: boolean;
}

const MODES: Option[] =
[
    { label:'Cash', value:'Cash' },
    { label:'Bank', value:'Bank' },
    { label:'MFS', value:'MFS' }
];


//===============================================================
// Service Invoices (Service Operations > Service Billing)
//
// One invoice per job card whose work is done. The server prices it
// (labour of the job card, the parts issued to it, outside work,
// VAT) : the form only shows the figures. It is posted at once with
// its collection (a Receipt Voucher); a wrong invoice is reversed
// with a Service Return.
//===============================================================

@Component(
{
    selector:'service-invoices',

    standalone:true,

    imports:
    [
        CommonModule,
        DocumentTermsComponent,
        CashRemittanceDialogComponent,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        ControlTabsComponent,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        FormModalComponent,
        SearchBoxComponent,
        DateRangeComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ToastComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        DueCollectionDialogComponent
    ],

    templateUrl:'./service-invoices.html',

    styleUrl:'./service-invoices.css'
})

export class ServiceInvoicesPage
implements OnInit
{
    private readonly ws = inject(WsService);

    // Terms & Conditions button (2026-11-21) : the lines the invoice
    // prints. Its choice is saved right after the invoice.
    @ViewChild('documentTerms')
    documentTerms?:
        DocumentTermsComponent;

    // Saved even when the terms choice is not (it then prints the
    // full set)
    private async saveTerms(publicId: string): Promise<void>
    {
        const saved =
            await (this.documentTerms?.saveFor(publicId) ?? Promise.resolve(true));

        if (!saved)
        {
            this.toast.warning(
                'Terms & Conditions',
                'The invoice is saved, but its terms choice could not be saved : it prints the full set.');
        }
    }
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
    readonly dateTime = wsDateTime;
    readonly modeItems = MODES;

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


    //===========================================================
    // List
    //===========================================================

    readonly tabs:
        ControlTab[] =
    [
        { id:'all', label:'All' },
        { id:'Posted', label:'Posted' },
        { id:'Due', label:'With Due' },
        { id:'Undelivered', label:'Not Delivered' },
        { id:'Returned', label:'Returned' }
    ];

    // the statuses sit in a dropdown on the right (one tab : the page)
    readonly statusFilterItems = this.tabs.map(x => ({ label:x.id === 'all' ? 'All Invoices' : x.label, value:x.id }));

    selectedTab =
        'all';

    readonly columns:
        ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'50px', align:'center' },
        // balanced like the Job Cards list (owner 2026-12-06) : the date
        // under the invoice no, the mobile under the customer, the job
        // card no in full
        { header:'Invoice No', field:'InvoiceNo', width:'215px', align:'left', subField:'DateText' },
        { header:'Job Card', field:'JobCardNo', width:'215px', align:'left' },
        // the Bike Delivery Token of the customer (owner 2026-12-08)
        { header:'Delivery Token', field:'DeliveryToken', type:'template', width:'250px', align:'left' },
        { header:'Customer', field:'CustomerName', width:'195px', align:'left', subField:'Mobile' },
        // (owner 2026-12-08) Due = the bill less the credit allowed
        // less what was collected : it is collected before delivery
        { header:'Bill', field:'TotalText', width:'105px', align:'right' },
        { header:'Credit', field:'CreditText', width:'105px', align:'right' },
        { header:'Collected', field:'PaidText', width:'105px', align:'right' },
        { header:'Due', field:'DueText', width:'100px', align:'right' },
        { header:'Bike', field:'DeliveredText', width:'115px', align:'left' },
        { header:'Status', field:'Status', width:'105px', align:'left', dotField:'StatusColor' },
        { header:'Actions', field:'actions', type:'actions', width:'150px', align:'center' }
    ];

    readonly listActions =
        { view:true, edit:false, delete:false };

    // Due Collection (owner 2026-12-01) : the Receive Payment icon
    // on a posted invoice with a due; only for a user with Add on
    // the Receipt Voucher page.
    canCollectDue = false;

    // Credit Allowed (owner 2026-12-08) : the switch Credit on
    // Service Invoices and the page action Credit Sale of the user
    creditAccess =
        { AllowCredit:false, CanCredit:false };

    // the credit typed on the Receive Payment pop-up (null : as it was)
    private pendingCredit:
        number | null = null;

    // the Receipt Date picked on the pop-up (owner 2026-12-10)
    private pendingDate =
        '';

    onCollectDate(value: string):
        void
    {
        this.pendingDate = value ?? '';
    }

    collectTarget:
        DueCollectionTarget | null = null;

    rowActions:
        ListTableRowAction[] = this.buildRowActions();

    private buildRowActions():
        ListTableRowAction[]
    {
        return [
            {
                key:'collect',
                icon:'fas fa-hand-holding-dollar',
                title:'Receive Payment',
                tone:'success',
                // a due to collect, or the credit that is still owed
                visible:(row: any) => this.canCollectDue && row?.Status === 'Posted' && (Number(row?.DueAmount) > 0 || Number(row?.CreditLeft) > 0)
            },
            // Deliver from the row (owner 2026-12-08) : the same as
            // Deliver the bike inside the invoice
            {
                key:'deliver',
                icon:'fas fa-motorcycle',
                title:'Deliver the bike',
                tone:'success',
                visible:(row: any) => row?.Status === 'Posted' && !row?.IsDelivered,
                // (owner 2026-12-08) strict : shown, but off while a
                // due is left
                disabled:(row: any) => Number(row?.DueAmount) > 0,
                disabledTitle:'Receive the due first : the bike is delivered when Due is 0.00'
            },
            { key:'print', icon:'fas fa-print', title:'Print', tone:'primary' }
        ];
    }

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


    //===========================================================
    // Form
    //===========================================================

    lookups:
        ServiceInvoiceLookups | null = null;

    // The saved invoice (view), or the figures the server priced (add)
    doc:
        ServiceInvoice | null = null;

    jobCardItems:
        Option[] = [];

    private ledgers:
        WsLedger[] = [];

    invoiceDate =
        '';

    // the date as the lists write it
    get dateText():
        string
    {
        return this.invoiceDate ? wsDay(this.invoiceDate) : '';
    }

    jobCardPublicId =
        '';

    discount =
        '';

    remarks =
        '';

    deliver =
        true;

    private nextKey =
        1;

    outside:
        OutsideLine[] = [];

    payments:
        PayLine[] = [];

    pricing =
        false;

    private priceTimer:
        any = null;

    // The last pricing asked for : an older answer is dropped
    private priceRun =
        0;

    get canEdit(): boolean
    {
        return this.mode === 'add' && !!this.jobCardPublicId;
    }

    get pageTitle(): string
    {
        return this.mode === 'add' ? 'Add Service Invoice' : 'View Service Invoice';
    }

    get statusColor(): string
    {
        return wsStatusColor(this.doc?.Status ?? 'Posted');
    }

    get serviceLines(): ServiceInvoiceLine[]
    {
        return (this.doc?.Lines ?? []).filter(x => x.LineType === 'Service');
    }

    // the spare parts (the lubricants have their own section,
    // owner 2026-12-06)
    get partLines(): ServiceInvoiceLine[]
    {
        return (this.doc?.Lines ?? []).filter(x => x.LineType === 'Part' && !x.IsLubricant);
    }

    get lubricantLines(): ServiceInvoiceLine[]
    {
        return (this.doc?.Lines ?? []).filter(x => x.LineType === 'Part' && !!x.IsLubricant);
    }

    get lubricantTotal(): number
    {
        return this.lubricantLines.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0);
    }

    get memberDiscount(): number
    {
        return (this.doc?.Lines ?? []).reduce((sum, x) => sum + (Number(x.MemberDiscount) || 0), 0);
    }

    // the Service Campaign's part of the bill (2026-12-11)
    get campaignDiscount(): number
    {
        return (this.doc?.Lines ?? []).reduce((sum, x) => sum + (Number(x.CampaignDiscount) || 0), 0);
    }

    get outsideSaved(): ServiceInvoiceLine[]
    {
        return (this.doc?.Lines ?? []).filter(x => x.LineType === 'Outside');
    }

    // The outside works entered on the job card (they carry the code
    // of the list of outside works) : billed as they are
    get outsideOfCard(): ServiceInvoiceLine[]
    {
        return this.outsideSaved.filter(x => !!x.ItemCode);
    }

    get grandTotal(): number
    {
        return this.doc?.GrandTotal ?? 0;
    }

    get paid(): number
    {
        return this.mode === 'add'
            ? Math.round(this.payments.reduce((sum, x) => sum + (Number(x.Amount) || 0), 0) * 100) / 100
            : (this.doc?.PaidAmount ?? 0);
    }

    get due(): number
    {
        // a posted invoice : what must be collected now (the credit
        // allowed is apart), as the server gives it
        return this.mode === 'add'
            ? Math.round((this.grandTotal - this.paid) * 100) / 100
            : (this.doc?.DueAmount ?? 0);
    }

    get creditLeft(): number
    {
        return this.mode === 'add' ? 0 : (this.doc?.CreditLeft ?? 0);
    }

    // What stops the posting (the server says so)
    get blockers(): string[]
    {
        return (this.doc?.Warnings ?? []).filter(x => x.startsWith('Cannot be posted'));
    }

    get notes(): string[]
    {
        return (this.doc?.Warnings ?? []).filter(x => !x.startsWith('Cannot be posted'));
    }

    // The accounts of the service center of the invoice only
    // (owner 2026-12-18, the rule of the Service Estimate). Cash :
    // its own cash account, never another branch's. Other modes :
    // its own and the ones of no branch; if there is none of those,
    // all of them, so a company-wide bank can be picked.
    ledgerItems(mode: string): Option[]
    {
        const all = this.ledgers.filter(x => x.CollectionAccount && x.LedgerType === mode);

        const branch = (this.doc?.BranchName ?? '').trim().toLowerCase();

        const own = all.filter(x => !!branch && (x.Branch ?? '').trim().toLowerCase() === branch);
        const open = all.filter(x => !(x.Branch ?? '').trim());

        const rows =
            !branch ? all
                : mode === 'Cash' ? (own.length > 0 ? own : open)
                : own.length + open.length > 0 ? [...own, ...open]
                : all;

        return rows
            .map(x => ({ label:`${x.LedgerName}  (${x.LedgerCode})${x.Branch ? '  |  ' + x.Branch : ''}`, value:x.LedgerCode }));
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

        this.entityId =
            this.route.snapshot.paramMap.get('id') ?? '';

        if (this.mode === 'list')
        {
            this.loadList();
            this.loadDueCollectionAccess();
            this.loadCash();
            this.loadCreditAccess();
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
            .getInvoices()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:invoices =>
                {
                    this.all =
                        (invoices ?? []).map(x => ({
                            ...x,
                            DateText:wsDay(x.InvoiceDate),
                            TotalText:wsMoney(x.GrandTotal),
                            PaidText:wsMoney(x.PaidAmount),
                            // a credit that is collected : nothing is owed, the cell stays empty (owner 2026-12-14)
                            CreditText:Number(x.CreditAmount) > 0 && Number(x.CreditLeft) > 0 ? wsMoney(Number(x.CreditLeft)) : '',
                            DueText:x.Status === 'Posted' && x.DueAmount > 0 ? wsMoney(x.DueAmount) : '',
                            // a returned invoice : the job is Work Done again, its delivery
                            // no longer stands (owner 2026-12-10)
                            DeliveredText:x.Status === 'Returned' ? '-' : (x.IsDelivered ? 'Delivered' : (x.Status === 'Posted' ? 'In workshop' : '')),
                            StatusColor:wsStatusColor(x.Status)
                        }));

                    this.loading = false;
                    this.apply();
                },
                error:error =>
                {
                    this.loading = false;
                    this.loadFailed = true;
                    this.failed(error, 'Service invoices could not be loaded.');
                }
            });
    }

    private apply():
        void
    {
        const find =
            this.searchText.trim().toLowerCase();

        const tab =
            (x: any): boolean =>
                this.selectedTab === 'all'
                || (this.selectedTab === 'Due' ? x.Status === 'Posted' && (x.DueAmount > 0 || x.CreditLeft > 0)
                    : this.selectedTab === 'Undelivered' ? x.Status === 'Posted' && !x.IsDelivered
                    : x.Status === this.selectedTab);

        const range: DateRange =
            { from:this.dateFrom, to:this.dateTo };

        // in the date range, or searched, or still open
        const shown =
            (x: any): boolean =>
                !!find
                || (x.Status === 'Posted' && (x.DueAmount > 0 || x.CreditLeft > 0 || !x.IsDelivered))
                || inDateRange(String(x.InvoiceDate ?? ''), range);

        const matched =
            this.all.filter(shown).filter(x =>
                tab(x)
                && (!find
                    || [x.InvoiceNo, x.JobCardNo, x.DeliveryToken, String(x.DeliveryToken ?? '').replace(/\s/g, ''), x.CustomerName, x.Mobile, x.ModelName, x.RegistrationNo, x.ChassisNo, x.ReceiptVoucherNo, x.Status]
                        .some(v => String(v ?? '').toLowerCase().includes(find))));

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

    onTab(value: string):
        void
    {
        this.selectedTab = value || 'all';
        this.currentPage = 1;
        this.apply();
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

    onRowAction(event: ListTableRowActionEvent):
        void
    {
        if (event.key === 'collect')
        {
            this.openCollect(event.row);

            return;
        }

        if (event.key === 'deliver')
        {
            this.deliverRow(event.row);

            return;
        }

        if (event.key === 'print')
        {
            this.print(event.row?.PublicId);
        }
    }

    // Deliver (owner 2026-12-08; the Delivery Date 2026-12-10) : a
    // small pop-up asks first and takes the day the bike was handed
    // over : today, or the day of a back-dated job.
    deliverTarget:
        { PublicId: string; JobCardNo: string; CustomerName: string; Token: string; InvoiceDate: string; FromList: boolean } | null = null;

    deliverDate =
        '';

    readonly today =
        new Date();

    get deliverMin():
        Date | null
    {
        return hrToDate(this.deliverTarget?.InvoiceDate ?? '');
    }

    get deliverValue():
        Date
    {
        return hrToDate(this.deliverDate) ?? this.today;
    }

    onDeliverDate(value: Date | null):
        void
    {
        this.deliverDate = hrToText(value ?? new Date());
    }

    private askDelivery(source: any, fromList: boolean):
        void
    {
        this.deliverTarget =
        {
            PublicId:source.PublicId,
            JobCardNo:source.JobCardNo ?? '',
            CustomerName:source.CustomerName ?? '',
            Token:source.DeliveryToken ?? '',
            InvoiceDate:String(source.InvoiceDate ?? '').substring(0, 10),
            FromList:fromList
        };

        this.deliverDate = hrToText(new Date());

        this.cdr.detectChanges();
    }

    closeDelivery():
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.deliverTarget = null;

        this.cdr.detectChanges();
    }

    confirmDelivery():
        void
    {
        const target = this.deliverTarget;

        if (!target || this.isSaving)
        {
            return;
        }

        this.deliverTarget = null;
        this.isSaving = true;
        this.progress.show('Delivery', `Delivering the bike of ${target.JobCardNo}...`);

        this.ws.deliverInvoice(target.PublicId, this.deliverDate).subscribe(
        {
            next:saved =>
            {
                this.isSaving = false;

                this.progress.finish(() =>
                {
                    this.toast.success('Success', 'The bike was delivered.');

                    if (target.FromList)
                    {
                        this.loadList();
                    }
                    else
                    {
                        this.show(saved);
                    }
                });
            },
            error:error =>
            {
                this.isSaving = false;
                this.progress.fail();
                this.failed(error, 'The delivery could not be saved.');
            }
        });
    }

    private deliverRow(row: any):
        void
    {
        if (!row?.PublicId || this.isSaving)
        {
            return;
        }

        this.askDelivery(row, true);
    }

    //===========================================================
    // Due Collection (owner 2026-12-01)
    //   The Receive Payment icon of a row : the due is received at
    //   the invoice's own branch; a Receipt Voucher is saved,
    //   approved and posted at once, then the list is read again.
    //===========================================================

    //===========================================================
    // Daily Cash Remittance (owner 2026-12-13) : the Cash button
    // of the toolbar, the same as on the sales invoice lists. The
    // cash of the service center, Transfer Now to the Central Cash.
    //===========================================================

    cash: CashRemittanceStatus | null = null;

    cashOpen = false;

    get cashTitle():
        string
    {
        const cash = this.cash;

        if (!cash)
        {
            return '';
        }

        return cash.Blocked
            ? cash.Message
            : `${cash.BranchName} : collected today Tk ${wsMoney(cash.CollectedToday)}, remitted Tk ${wsMoney(cash.RemittedToday)}, cash in hand Tk ${wsMoney(cash.Balance)}`;
    }

    private loadCash():
        void
    {
        this.ws
            .getServiceCash()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:status =>
                {
                    this.cash = status.BranchName ? status : null;
                    this.cdr.detectChanges();
                },
                // no answer : no button
                error:() => undefined
            });
    }

    openCash():
        void
    {
        if (!this.cash || this.isSaving)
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

    // Transfer Now : asked first, the pop-up stays open behind
    onCashTransfer(request: CashRemittanceRequest):
        void
    {
        const cash = this.cash;

        if (!cash || this.isSaving)
        {
            return;
        }

        const note = (request.Narration ?? '').trim();

        this.confirmDialog.open(
            'Transfer Cash',
            `Send Tk ${wsMoney(request.Amount)} of ${cash.BranchName} to ${cash.CentralCashName}? `
            + (note ? `Note : ${note}. ` : 'No note typed. ')
            + 'The Fund Transfer is posted at once.',
            () => this.runCashTransfer(cash, request),
            'Transfer Now',
            'Cancel',
            'primary');
    }

    private runCashTransfer(cash: CashRemittanceStatus, request: CashRemittanceRequest):
        void
    {
        if (this.isSaving)
        {
            return;
        }

        this.cashOpen = false;
        this.isSaving = true;
        this.progress.show('Transferring Cash', `Please wait while Tk ${wsMoney(request.Amount)} of ${cash.BranchName} is being sent to the Central Cash...`);

        this.ws.remitServiceCash(request.FromLedgerCode, request.Amount, request.Narration).subscribe(
        {
            next:saved =>
            {
                this.isSaving = false;

                this.progress.finish(() =>
                {
                    this.toast.success('Cash Transferred', `Tk ${wsMoney(saved.Amount)} of ${cash.BranchName} sent to ${cash.CentralCashName} by ${saved.VoucherNo}.`);

                    this.loadCash();
                });
            },
            error:error =>
            {
                this.isSaving = false;
                this.progress.fail();
                this.failed(error, 'The cash could not be transferred.');
                this.loadCash();
            }
        });
    }

    private loadDueCollectionAccess():
        void
    {
        this.ws
            .getInvoiceDueCollectionAccess()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:access =>
                {
                    this.canCollectDue = !!access?.Allowed;

                    // a new list : the table reads the icons again
                    this.rowActions = this.buildRowActions();

                    this.cdr.detectChanges();
                },
                // no answer : no icon
                error:() => undefined
            });
    }

    private loadCreditAccess():
        void
    {
        this.ws
            .getInvoiceCreditAccess()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:access =>
                {
                    this.creditAccess = { AllowCredit:!!access?.AllowCredit, CanCredit:!!access?.CanCredit };
                    this.cdr.detectChanges();
                },
                // no answer : the box stays closed
                error:() => undefined
            });
    }

    private openCollect(row: any):
        void
    {
        if (!row?.PublicId || this.isSaving)
        {
            return;
        }

        const credit = Number(row.CreditLeft) || 0;

        const canApprove = this.creditAccess.AllowCredit && this.creditAccess.CanCredit;

        this.pendingCredit = null;

        this.collectTarget =
        {
            PublicId:row.PublicId,
            InvoiceNo:row.InvoiceNo ?? '',
            CustomerText:[row.CustomerName, row.Mobile].filter(x => !!x).join(' : '),
            BranchName:row.BranchName ?? '',
            // all that is owed : the due and the credit that is left
            Due:(Number(row.DueAmount) || 0) + credit,
            InvoiceDate:String(row.InvoiceDate ?? '').substring(0, 10),
            CreditBox:
            {
                Approved:credit,
                CanApprove:canApprove,
                Note:canApprove
                    ? 'What is left on credit is collected later; the rest is received before the bike is delivered.'
                    : !this.creditAccess.AllowCredit
                        ? 'Credit is off (Workshop Configuration, switch Credit on Service Invoices) : the bill is received in full.'
                        : 'Only a user with the page action Credit Sale can allow credit.'
            }
        };

        this.cdr.detectChanges();
    }

    onCollectCredit(amount: number):
        void
    {
        this.pendingCredit = Number(amount) || 0;
    }

    closeCollect():
        void
    {
        this.pendingCredit = null;
        this.collectTarget = null;

        this.cdr.detectChanges();
    }

    onCollectDue(debits: DueCollectionDebit[]):
        void
    {
        const target = this.collectTarget;

        if (!target || this.isSaving)
        {
            return;
        }

        const credit = this.pendingCredit;

        this.pendingCredit = null;
        this.collectTarget = null;
        this.isSaving = true;

        const failed =
            (error: any, text: string): void =>
            {
                this.progress.fail();
                this.isSaving = false;

                this.toast.error(
                    'Error',
                    typeof error?.error === 'string' && error.error
                        ? error.error
                        : error?.error?.message ?? text);

                // (a credit saved before a failed collection shows)
                this.loadList();
            };

        const receive =
            (): void =>
            {
                this.ws
                    .collectInvoiceDue(target.PublicId, debits, this.pendingDate)
                    .subscribe(
                    {
                        next:saved =>
                            this.progress.finish(() =>
                            {
                                this.isSaving = false;

                                this.toast.success(
                                    'Payment Received',
                                    `${saved.InvoiceNo} : Tk ${wsMoney(saved.Amount)} received at ${target.BranchName} by ${saved.ReceiptVoucherNo}.`
                                    + (saved.DueLeft > 0 ? ` Tk ${wsMoney(saved.DueLeft)} stays due.` : ' No due is left.'));

                                this.loadList();
                                this.loadCash();
                            }),
                        error:error => failed(error, 'The due could not be collected.')
                    });
            };

        // Credit Allowed was changed on the pop-up : it is saved
        // first, then the money is received (owner 2026-12-08)
        if (credit !== null)
        {
            this.progress.show('Credit Allowed', `Saving the credit of ${target.InvoiceNo}...`);

            this.ws
                .allowInvoiceCredit(target.PublicId, credit)
                .subscribe(
                {
                    next:() =>
                    {
                        if (debits.length > 0)
                        {
                            receive();

                            return;
                        }

                        this.progress.finish(() =>
                        {
                            this.isSaving = false;

                            this.toast.success('Credit Allowed', `${target.InvoiceNo} : Tk ${wsMoney(credit)} is left on credit.`);

                            this.loadList();
                        });
                    },
                    error:error => failed(error, 'The credit could not be saved.')
                });

            return;
        }

        this.progress.show('Receiving Payment', `Receiving the due of ${target.InvoiceNo}...`);

        receive();
    }

    print(publicId?: string):
        void
    {
        const id = publicId || (this.mode === 'view' ? this.doc?.PublicId : '') || '';

        if (!id)
        {
            return;
        }

        const problem = openServiceInvoicePrint(this.router, id);

        if (problem)
        {
            this.toast.error('Print', problem);
        }
    }

    openHistory():
        void
    {
        this.ws
            .getHistory(WS_BILLING_PAGES.invoices)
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
    // Form : load
    //===========================================================

    private loadForm():
        void
    {
        this.loading = true;
        this.cdr.detectChanges();

        if (this.mode === 'view')
        {
            this.ws
                .getInvoice(this.entityId)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe(
                {
                    next:doc =>
                    {
                        this.loading = false;
                        this.show(doc);
                    },
                    error:error =>
                    {
                        this.loading = false;
                        this.failed(error, 'The service invoice could not be loaded.');
                    }
                });

            return;
        }

        // the money accounts are not needed to see the page : without
        // them the collection lines have nothing to pick
        forkJoin({ lookups:this.ws.getInvoiceLookups(), ledgers:this.ws.getLedgers().pipe(catchError(() => of([] as WsLedger[]))) })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:({ lookups, ledgers }) =>
                {
                    this.lookups = lookups;
                    this.ledgers = ledgers ?? [];
                    this.loading = false;

                    this.jobCardItems = (lookups.JobCards ?? []).map(x => ({ label:x.Text, value:x.PublicId }));
                    this.invoiceDate = (lookups.Today ?? '').substring(0, 10) || hrToText(new Date());

                    this.payments = [];
                    this.addPayment();

                    const wanted = this.route.snapshot.queryParamMap.get('jobCard') ?? '';

                    if (wanted && this.jobCardItems.some(x => x.value === wanted))
                    {
                        this.onJobCard(wanted);
                    }

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    this.loading = false;
                    this.failed(error, 'The invoice form could not be loaded.');
                }
            });
    }

    // A saved invoice on the page
    private show(doc: ServiceInvoice):
        void
    {
        this.doc = doc;
        this.invoiceDate = (doc.InvoiceDate ?? '').substring(0, 10);
        this.jobCardPublicId = doc.JobCardPublicId;
        this.discount = doc.Discount ? String(doc.Discount) : '';
        this.remarks = doc.Remarks ?? '';
        this.cdr.detectChanges();
    }


    //===========================================================
    // Form : the figures (the server prices the job card)
    //===========================================================

    private body(): SaveServiceInvoice
    {
        return {
            JobCardPublicId:this.jobCardPublicId,
            InvoiceDate:this.invoiceDate,
            Discount:Number(this.discount) || 0,
            Remarks:this.remarks.trim(),
            Deliver:this.deliver,
            OutsideLines:
                this.outside
                    .filter(x => x.ItemName.trim() || Number(x.Amount) || Number(x.Cost))
                    .map(x => ({ ItemName:x.ItemName.trim(), Note:x.Note.trim(), Cost:Number(x.Cost) || 0, Amount:Number(x.Amount) || 0 })),
            Payments:
                this.payments
                    .filter(x => (Number(x.Amount) || 0) > 0 || !!x.LedgerCode)
                    .map(x => ({
                        Mode:x.Mode,
                        LedgerCode:x.LedgerCode,
                        LedgerName:this.ledgers.find(l => l.LedgerCode === x.LedgerCode)?.LedgerName ?? '',
                        Amount:Number(x.Amount) || 0,
                        TransactionRef:x.TransactionRef.trim()
                    }))
        };
    }

    private price():
        void
    {
        if (this.mode !== 'add' || !this.jobCardPublicId || !this.invoiceDate)
        {
            return;
        }

        const run = ++this.priceRun;

        this.pricing = true;
        this.cdr.detectChanges();

        this.ws
            .priceInvoice({ ...this.body(), Payments:[] })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:doc =>
                {
                    if (run !== this.priceRun)
                    {
                        return;
                    }

                    this.pricing = false;
                    this.doc = doc;

                    // one collection line the user did not type : the whole invoice
                    if (this.payments.length === 1 && !this.payments[0].touched)
                    {
                        this.payments[0].Amount = doc.GrandTotal > 0 ? String(doc.GrandTotal) : '';
                    }

                    this.cdr.detectChanges();
                },
                error:error =>
                {
                    if (run !== this.priceRun)
                    {
                        return;
                    }

                    this.pricing = false;
                    this.doc = null;
                    this.failed(error, 'The job card could not be priced.');
                }
            });
    }

    // After typing : the figures follow a moment later
    private priceSoon():
        void
    {
        clearTimeout(this.priceTimer);

        this.priceTimer = setTimeout(() => this.price(), 600);
    }

    onJobCard(value: any):
        void
    {
        this.jobCardPublicId = value ? String(value) : '';
        this.doc = null;
        this.outside = [];

        if (this.payments.length === 1)
        {
            this.payments[0].touched = false;
            this.payments[0].Amount = '';
        }

        this.price();
        this.cdr.detectChanges();
    }

    onDate(date: Date | null):
        void
    {
        this.invoiceDate = date ? hrToText(date) : '';
        this.price();
    }

    onDiscount(value: any):
        void
    {
        this.discount = String(value ?? '').replace(/[^0-9.]/g, '');
        this.priceSoon();
    }

    onRemarks(value: any):
        void
    {
        this.remarks = String(value ?? '');
    }

    onDeliver(event: Event):
        void
    {
        this.deliver = (event.target as HTMLInputElement).checked;
        this.cdr.detectChanges();
    }

    // Outside work

    addOutside():
        void
    {
        this.outside = [...this.outside, { key:this.nextKey++, ItemName:'', Note:'', Cost:'', Amount:'' }];
        this.cdr.detectChanges();
    }

    onOutside(line: OutsideLine, field: 'ItemName' | 'Note' | 'Cost' | 'Amount', event: Event):
        void
    {
        const input = event.target as HTMLInputElement;

        if (field === 'Cost' || field === 'Amount')
        {
            const clean = input.value.replace(/[^0-9.]/g, '');

            if (clean !== input.value)
            {
                input.value = clean;
            }
        }

        line[field] = input.value;

        this.priceSoon();
    }

    removeOutside(line: OutsideLine):
        void
    {
        this.outside = this.outside.filter(x => x !== line);
        this.price();
        this.cdr.detectChanges();
    }

    // The collection

    addPayment():
        void
    {
        const cash = this.ledgerItems('Cash');

        this.payments =
            [
                ...this.payments,
                { key:this.nextKey++, Mode:'Cash', LedgerCode:cash.length === 1 ? cash[0].value : '', Amount:'', TransactionRef:'', touched:this.payments.length > 0 }
            ];

        this.cdr.detectChanges();
    }

    onPayMode(line: PayLine, value: any):
        void
    {
        line.Mode = value ? String(value) : 'Cash';

        const items = this.ledgerItems(line.Mode);

        line.LedgerCode = items.length === 1 ? items[0].value : '';
        line.TransactionRef = '';

        this.cdr.detectChanges();
    }

    onPayLedger(line: PayLine, value: any):
        void
    {
        line.LedgerCode = value ? String(value) : '';
        this.cdr.detectChanges();
    }

    onPay(line: PayLine, field: 'Amount' | 'TransactionRef', event: Event):
        void
    {
        const input = event.target as HTMLInputElement;

        if (field === 'Amount')
        {
            const clean = input.value.replace(/[^0-9.]/g, '');

            if (clean !== input.value)
            {
                input.value = clean;
            }

            line.touched = true;
        }

        line[field] = input.value;

        this.cdr.detectChanges();
    }

    removePayment(line: PayLine):
        void
    {
        this.payments = this.payments.filter(x => x !== line);
        this.cdr.detectChanges();
    }


    //===========================================================
    // Form : post
    //===========================================================

    onSave():
        void
    {
        if (this.isSaving || this.loading || this.pricing || !this.canEdit)
        {
            return;
        }

        if (!this.invoiceDate)
        {
            this.toast.error('Validation', 'Choose the date.');
            return;
        }

        if (!this.doc)
        {
            this.toast.error('Validation', 'The job card is not priced yet.');
            return;
        }

        if (this.blockers.length > 0)
        {
            this.toast.error('Validation', this.blockers[0].replace('Cannot be posted : ', ''));
            return;
        }

        const body = this.body();

        for (const pay of body.Payments)
        {
            if (!pay.LedgerCode)
            {
                this.toast.error('Validation', `Choose the ${pay.Mode} account the money goes to.`);
                return;
            }

            if (pay.Amount <= 0)
            {
                this.toast.error('Validation', `${pay.Mode} : give the amount collected.`);
                return;
            }

            if (pay.Mode === 'MFS' && !pay.TransactionRef)
            {
                this.toast.error('Validation', 'MFS : give the transaction ID.');
                return;
            }
        }

        if (this.due < 0)
        {
            this.toast.error('Validation', 'The collection is more than the invoice.');
            return;
        }

        if (this.due > 0 && !(this.lookups?.AllowCredit && this.lookups?.CanCredit))
        {
            this.toast.error(
                'Validation',
                this.lookups?.AllowCredit
                    ? `A due of ${wsMoney(this.due)} needs a user with the page action Credit Sale.`
                    : `Collect the full ${wsMoney(this.grandTotal)} : credit on service invoices is off (Workshop Configuration).`);
            return;
        }

        const run =
            (): void =>
            {
                this.isSaving = true;

                this.progress.show('Posting', 'Posting the service invoice...');

                this.ws.postInvoice(body)
                    .pipe(
                        // then the terms choice of the invoice
                        switchMap(
                            saved =>
                                this.saveTerms(saved?.PublicId ?? '').then(() => saved)))
                    .subscribe(
                {
                    next:saved =>
                        this.progress.finish(() =>
                        {
                            this.isSaving = false;
                            this.toast.success('Success', `${saved.InvoiceNo} was posted.`);

                            void this.router.navigate(['../view', saved.PublicId], { relativeTo:this.route });
                        }),
                    error:error =>
                    {
                        this.progress.fail();
                        this.isSaving = false;
                        this.failed(error, 'The service invoice could not be posted.');
                    }
                });
            };

        this.confirmDialog.open(
            'Post Service Invoice',
            `Post the invoice of ${this.doc.JobCardNo} for ${wsMoney(this.grandTotal)}`
                + (this.paid > 0 ? `, collected ${wsMoney(this.paid)}` : '')
                + (this.due > 0 ? `, due ${wsMoney(this.due)}` : '')
                + `? It is posted to the accounts at once and cannot be changed : a wrong invoice is reversed with a Service Return.`
                + (this.deliver ? ' The bike is marked as delivered.' : ''),
            run,
            'Post',
            'Not yet',
            'primary');
    }


    //===========================================================
    // A saved invoice : what can be done next
    //===========================================================

    deliverBike():
        void
    {
        if (!this.doc || this.isSaving)
        {
            return;
        }

        this.askDelivery(this.doc, false);
    }

    returnInvoice():
        void
    {
        if (this.doc)
        {
            void this.router.navigate(['../../../service-returns/add'], { relativeTo:this.route, queryParams:{ invoice:this.doc.PublicId } });
        }
    }
}
