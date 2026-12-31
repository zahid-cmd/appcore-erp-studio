//===============================================================
// VAT Payment - MB : list (hand-written page, owner 2026-11-22 :
// NEVER run Submenu / Code Sync for it)
//
// Tabs : Pending / Challans / All.
//   Pending  : sold chassis (posted Sales Invoices - MB) with VAT
//              payable, not paid yet. Tick them (by hand, a whole
//              sale, a day, a week, a month or a custom period)
//              and Pay VAT.
//   Pay      : one A-Challan for the ticked chassis, all cleared in
//              full. Adjustment from the open VAT Reimbursement - MB
//              balance (<= balance, <= VAT payable); the rest is
//              paid on the Payment Desk by Cash (deposited at the
//              bank) or Bank (online challan) only. Posts a Payment
//              Voucher (Dr VAT Payable / Cr Cash or Bank) and, for
//              the adjustment, a Journal Voucher (Dr VAT Payable /
//              Cr VAT Reimbursement). Optional challan copy.
//   Challans : every challan; chassis, copy upload / download,
//              cancel (both vouchers cancelled, chassis pending
//              again), history.
//   All      : every chassis, pending and paid.
//===============================================================


//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    ElementRef,
    OnInit,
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
    HttpErrorResponse
}
from '@angular/common/http';

import
{
    VatChallanRow,
    VatChassisRow,
    VatPaymentCredit,
    VatPaymentPage
}
from '../../../models/vat-payment.model';

import
{
    VatPaymentService
}
from '../../../services/vat-payment.service';

import
{
    VatPaymentParts
}
from '../parts/vat-payment-parts';

import
{
    VatChallanDialog
}
from '../challan-dialog/vat-challan-dialog';

import
{
    openPortalDocument
}
from '../../../../../registration-management/registration-processing/print/portal-document.print';

import
{
    AccountingLookupService
}
from '../../../../../../shared/components/accounting/accounting-lookup.service';

import
{
    VoucherLedger,
    roundMoney,
    formatMoney,
    parseMoney
}
from '../../../../../../shared/components/accounting/accounting.models';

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
    SummaryLineComponent,
    SummaryLineItem
}
from '../../../../../../shared/components/layout/summary-line/summary-line';

import
{
    PaginationComponent
}
from '../../../../../../shared/components/controls/pagination/pagination';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    DateRange,
    DateRangeComponent
}
from '../../../../../../shared/components/controls/date-range/date-range';

import
{
    DropdownComponent
}
from '../../../../../../shared/components/controls/dropdown/dropdown';

import
{
    SearchDropdownComponent
}
from '../../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    TextboxComponent
}
from '../../../../../../shared/components/controls/textbox/textbox';

import
{
    DatepickerComponent
}
from '../../../../../../shared/components/controls/datepicker/datepicker';

import
{
    HistoryDrawerComponent
}
from '../../../../../../shared/components/utilities/history-drawer/history-drawer';

import
{
    ConfirmDialogComponent
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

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


//===============================================================
// Rows with display texts
//===============================================================

type ChassisRow =
    VatChassisRow
    &
    {
        RowKey:string;
        Selected:boolean;
        InvoiceDateText:string;
        ModelShow:string;
        ModelSub:string;
        CustomerText:string;
        AmountText:string;
        ChallanText:string;
        StatusText:string;
    };

type ChallanRow =
    VatChallanRow
    &
    {
        RowKey:string;
        DateText:string;
        PayableText:string;
        AdjustmentText:string;
        PaidText:string;
        ModeText:string;
        VoucherText:string;
        PvText:string;
        JvText:string;
        CopyNote:string;
        ChallanShow:string;
        CopyText:string;
        StatusText:string;
    };

type TabId = 'Pending' | 'Challans' | 'All';

type Period = 'all' | 'today' | 'week' | 'month' | 'custom';

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const COPY_TYPES =
    ['.pdf', '.jpg', '.jpeg', '.png'];

const MAX_COPY_BYTES =
    10 * 1024 * 1024;


@Component(
{
    selector:'vat-payment-list',

    standalone:true,

    imports:
    [
        CommonModule,
        VatPaymentParts,
        PageHeaderComponent,
        PageToolbarComponent,
        PageCanvasComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        ListTableComponent,
        PaginationComponent,
        ControlTabsComponent,
        DropdownComponent,
        DateRangeComponent,
        VatChallanDialog,
        SearchDropdownComponent,
        TextboxComponent,
        DatepickerComponent,
        HistoryDrawerComponent,
        SummaryLineComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./vat-payment-list.html',

    styleUrl:'./vat-payment-list.css'
})

export class VatPaymentList
    implements OnInit
{
    private readonly service =
        inject(VatPaymentService);

    private readonly lookup =
        inject(AccountingLookupService);

    private readonly toast =
        inject(ToastService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    @ViewChild('copyInput')
    private copyInput?: ElementRef<HTMLInputElement>;


    loading = false;

    loadFailed = false;

    page: VatPaymentPage | null = null;

    chassis: ChassisRow[] = [];

    challans: ChallanRow[] = [];

    filteredRows: any[] = [];

    pagedRows: any[] = [];

    searchText = '';

    selectedTab: TabId = 'Pending';

    currentPage = 1;

    pageSize = 10;

    // Pending : ticked chassis (SalesInvoiceLineId)
    readonly selected = new Set<number>();

    period: Period = 'all';

    fromDate = '';

    toDate = '';

    // Challans : the challan whose chassis are open under its row
    openChallanId: string | null = null;

    readonly tabs: ControlTab[] =
    [
        { id:'Pending', label:'Pending' },
        { id:'Challans', label:'Challans' },
        { id:'All', label:'All' }
    ];

    readonly periodItems =
    [
        { label:'All dates', value:'all' },
        { label:'Today', value:'today' },
        { label:'This week', value:'week' },
        { label:'This month', value:'month' },
        { label:'Custom', value:'custom' }
    ];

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

    private readonly pendingColumns: ListTableColumn[] =
    [
        { header:'', field:'tick', type:'template', width:'52px', align:'center' },
        { header:'Invoice', field:'InvoiceNo', width:'230px', align:'left', sortable:true, subField:'InvoiceDateText' },
        { header:'Customer', field:'CustomerName', width:'260px', align:'left', sortable:true, subField:'CustomerCode' },
        { header:'Model', field:'ModelShow', width:'200px', align:'left', sortable:true, subField:'ModelSub' },
        { header:'Chassis', field:'ChassisNo', width:'220px', align:'left', sortable:true, subField:'EngineNo' },
        { header:'Branch', field:'BranchName', width:'180px', align:'left', sortable:true, priority:2 },
        { header:'VAT Payable (Tk)', field:'AmountText', width:'150px', align:'right', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'100px', align:'center' }
    ];

    private readonly challanColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        // two-line rows (owner 2026-12-15) : number + date, challan + copy,
        // mode + account, payment voucher + journal voucher
        { header:'VAT Payment', field:'PaymentNo', width:'250px', align:'left', sortable:true, subField:'DateText', link:true, linkSub:true, linkTitle:'Show the chassis' },
        { header:'VAT Challan', field:'ChallanShow', width:'170px', align:'left', sortable:true, subField:'CopyNote' },
        // a link cell shows no second line, so the chassis count is the link
        { header:'Chassis', field:'ChassisCount', width:'80px', align:'center', sortable:true, link:true, linkTitle:'Show the chassis' },
        { header:'VAT Payable', field:'PayableText', width:'115px', align:'right', sortable:true },
        { header:'Adjustment', field:'AdjustmentText', width:'115px', align:'right', sortable:true },
        { header:'Paid', field:'PaidText', width:'115px', align:'right', sortable:true },
        { header:'Mode', field:'ModeText', width:'220px', align:'left', sortable:true, subField:'PayLedgerName', priority:2 },
        { header:'Vouchers', field:'PvText', width:'240px', align:'left', sortable:true, subField:'JvText', priority:2 },
        { header:'Status', field:'StatusText', type:'status', width:'110px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'140px', align:'center' }
    ];

    private readonly allColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Invoice', field:'InvoiceNo', width:'200px', align:'left', sortable:true, subField:'InvoiceDateText' },
        { header:'Customer', field:'CustomerName', width:'220px', align:'left', sortable:true, subField:'CustomerCode' },
        { header:'Model', field:'ModelShow', width:'180px', align:'left', sortable:true, subField:'ModelSub', priority:2 },
        { header:'Chassis', field:'ChassisNo', width:'190px', align:'left', sortable:true, subField:'EngineNo' },
        { header:'VAT Payable (Tk)', field:'AmountText', width:'140px', align:'right', sortable:true },
        { header:'Challan', field:'ChallanText', width:'200px', align:'left', sortable:true, subField:'PaymentNo' },
        { header:'Status', field:'StatusText', type:'status', width:'110px', align:'center', sortable:true }
    ];

    columns: ListTableColumn[] = this.pendingColumns;

    readonly rowActions: ListTableRowAction[] =
    [
        { key:'sale', icon:'fas fa-file-invoice', title:'Tick only this sale\'s chassis', tone:'primary', visible:(r: any) => r.Status === 'Pending' },
        { key:'view', icon:'fas fa-eye', title:'View the payment (read only)', tone:'default', visible:(r: any) => r.ChassisCount !== undefined && !!r.PaymentNo },
        { key:'challan', icon:'fas fa-receipt', title:'VAT Challan : the challan no, date and copy', tone:'primary', visible:(r: any) => r.ChassisCount !== undefined && (r.Status === 'Paid' || r.HasCopy) },
        { key:'cancel', icon:'fas fa-ban', title:'Cancel the payment (vouchers cancelled, chassis pending again)', tone:'danger', visible:(r: any) => r.ChassisCount !== undefined && r.Status === 'Paid' }
    ];

    readonly tableActions =
        { view:false, edit:false, delete:false };


    //===========================================================
    // Helpers
    //===========================================================

    money(value: number): string
    {
        return formatMoney(Number(value) || 0);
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

    private static isoOf(date: Date): string
    {
        const m = String(date.getMonth() + 1).padStart(2, '0');

        const d = String(date.getDate()).padStart(2, '0');

        return `${date.getFullYear()}-${m}-${d}`;
    }

    private static dateOf(iso: string): Date
    {
        const [y, m, d] = (iso || '').split('-').map(Number);

        return y ? new Date(y, (m || 1) - 1, d || 1) : new Date();
    }

    get today(): string
    {
        return this.page?.Today || VatPaymentList.isoOf(new Date());
    }

    get reimbursementBalance(): number
    {
        return roundMoney(this.page?.ReimbursementBalance ?? 0);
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
        if (this.productType !== 'MB')
        {
            this.partsReload++;
            return;
        }

        this.load();
    }

    //===========================================================
    // Type : Motor Bikes (by chassis, this page) / Spare Parts &
    // Lubricants / Accessories (by branch balance, the
    // vat-payment-parts component; owner 2026-12-15)
    //===========================================================

    productType: 'MB' | 'SP' | 'AC' | 'CF' = 'MB';

    partsReload = 0;

    // the header's Pay VAT button on the SP / AC tabs
    partsCanPay = false;

    @ViewChild(VatPaymentParts)
    partsView?: VatPaymentParts;

    onPartsCanPay(value: boolean): void
    {
        this.partsCanPay = value;

        this.cdr.detectChanges();
    }

    readonly typeTabs: ControlTab[] =
    [
        { id:'MB', label:'Motor Bikes' },
        // (owner 2027-01-01) the workshop pays the VAT on service
        // charges by the same challan
        { id:'SP', label:'Spare Parts, Lubricants & Service Charges' },
        { id:'AC', label:'Accessories' },
        { id:'CF', label:'Service Cafe' }
    ];

    onTypeChange(value: string): void
    {
        this.productType = value === 'SP' ? 'SP' : value === 'AC' ? 'AC' : value === 'CF' ? 'CF' : 'MB';

        this.partsCanPay = false;

        this.partsPaying = false;

        this.searchText = '';

        this.currentPage = 1;

        if (this.productType === 'MB')
        {
            this.applyFilters();
        }

        this.cdr.detectChanges();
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

                        this.page = page;

                        this.chassis =
                            page.Chassis.map
                            (
                                x =>
                                ({
                                    ...x,
                                    RowKey:`c${x.SalesInvoiceLineId}`,
                                    Selected:false,
                                    InvoiceDateText:this.dateText(x.InvoiceDate),
                                    ...VatPaymentList.modelLines(x.ModelName),
                                    CustomerText:x.CustomerCode ? `${x.CustomerName} (${x.CustomerCode})` : x.CustomerName,
                                    AmountText:formatMoney(x.VatPayable),
                                    ChallanText:x.ChallanNo ? `${x.ChallanNo} · ${this.dateText(x.ChallanDate)}` : '-',
                                    StatusText:x.Status
                                })
                            );

                        this.challans =
                            page.Challans.map
                            (
                                x =>
                                ({
                                    ...x,
                                    RowKey:x.PublicId,
                                    DateText:this.dateText(x.ChallanDate),
                                    PayableText:formatMoney(x.VatPayable),
                                    AdjustmentText:x.Adjustment > 0 ? formatMoney(x.Adjustment) : '-',
                                    PaidText:x.PaidAmount > 0 ? formatMoney(x.PaidAmount) : '-',
                                    ModeText:x.PayMode === 'Adjusted' ? 'Fully adjusted' : x.PayMode,
                                    VoucherText:[x.PaymentVoucherNo, x.JournalVoucherNo].filter(v => !!v).join(' · ') || '-',
                                    ChallanShow:x.ChallanNo ? x.ChallanNo : x.Status === 'Paid' ? 'Challan Pending' : '-',
                                    CopyText:x.HasCopy ? 'Attached' : 'Missing',
                                    PvText:x.PaymentVoucherNo || x.JournalVoucherNo || '-',
                                    JvText:x.PaymentVoucherNo ? (x.JournalVoucherNo || '') : '',
                                    CopyNote:x.HasCopy ? 'Copy attached' : 'Copy missing',
                                    StatusText:x.Status
                                })
                            );

                        // Ticks survive a reload while the chassis are still pending
                        const pendingIds = new Set(this.chassis.filter(x => x.Status === 'Pending').map(x => x.SalesInvoiceLineId));

                        [...this.selected].forEach(id => { if (!pendingIds.has(id)) { this.selected.delete(id); } });

                        this.applyFilters();
                    },
                error:
                    error =>
                    {
                        this.loading = false;

                        this.loadFailed = true;

                        this.applyFilters();

                        this.toast.error('Load Failed', this.errorText(error, 'The VAT payments could not be loaded.'));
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

    get pendingRows(): ChassisRow[]
    {
        return this.chassis.filter(x => x.Status === 'Pending');
    }

    get selectedRows(): ChassisRow[]
    {
        return this.chassis.filter(x => x.Status === 'Pending' && this.selected.has(x.SalesInvoiceLineId));
    }

    get selectedCount(): number
    {
        return this.selected.size;
    }

    get selectedTotal(): number
    {
        return roundMoney(this.selectedRows.reduce((sum, x) => sum + x.VatPayable, 0));
    }

    private inPeriod(date: string): boolean
    {
        if (this.period === 'all')
        {
            return true;
        }

        return (!this.fromDate || date >= this.fromDate) && (!this.toDate || date <= this.toDate);
    }

    private applyFilters(): void
    {
        const text = this.searchText.trim().toLowerCase();

        const has = (values: any[]) => !text || values.some(v => String(v ?? '').toLowerCase().includes(text));

        if (this.selectedTab === 'Challans')
        {
            this.filteredRows =
                this.challans
                    .filter(x => this.inPeriod(x.ChallanDate))
                    .filter(x => has([x.PaymentNo, x.ChallanNo, x.PayMode, x.PayLedgerName, x.BankReference, x.PaymentVoucherNo, x.JournalVoucherNo, x.Status]));
        }
        else
        {
            this.filteredRows =
                this.chassis
                    .filter(x => this.selectedTab === 'All' || x.Status === 'Pending')
                    .filter(x => this.inPeriod(x.InvoiceDate))
                    .filter(x => has([x.InvoiceNo, x.CustomerName, x.CustomerCode, x.ModelName, x.ChassisNo, x.EngineNo, x.BranchName, x.ChallanNo, x.PaymentNo]));
        }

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

        // New row objects : the table is OnPush and the tick lives on the row
        this.pagedRows =
            this.filteredRows
                .slice(start, start + this.pageSize)
                .map(x => this.selectedTab === 'Challans' ? x : { ...x, Selected:this.selected.has(x.SalesInvoiceLineId) });

        this.cdr.detectChanges();
    }

    onSearch(text: string): void
    {
        this.searchText = text ?? '';
        this.currentPage = 1;
        this.applyFilters();
    }

    onTabChange(value: string): void
    {
        this.selectedTab = (['Pending', 'Challans', 'All'].includes(value) ? value : 'Pending') as TabId;

        this.columns =
            this.selectedTab === 'Pending'
                ? this.pendingColumns
                : this.selectedTab === 'Challans'
                    ? this.challanColumns
                    : this.allColumns;

        this.openChallanId = null;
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
            AmountText:'VatPayable',
            InvoiceDateText:'InvoiceDate',
            DateText:'ChallanDate',
            PayableText:'VatPayable',
            AdjustmentText:'Adjustment',
            PaidText:'PaidAmount'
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


    //===========================================================
    // Period (Pending / Challans / All)
    //===========================================================

    onPeriodChange(value: any): void
    {
        this.period = (String(value || 'all')) as Period;

        const today = VatPaymentList.dateOf(this.today);

        switch (this.period)
        {
            case 'today':
                this.fromDate = this.today;
                this.toDate = this.today;
                break;

            case 'week':
            {
                // Bangladesh week : Saturday to Friday
                const start = new Date(today);

                start.setDate(today.getDate() - ((today.getDay() + 1) % 7));

                this.fromDate = VatPaymentList.isoOf(start);
                this.toDate = this.today;
                break;
            }

            case 'month':
                this.fromDate = `${this.today.substring(0, 8)}01`;
                this.toDate = this.today;
                break;

            case 'custom':
                this.fromDate = this.fromDate || this.today;
                this.toDate = this.toDate || this.today;
                break;

            default:
                this.fromDate = '';
                this.toDate = '';
                break;
        }

        this.currentPage = 1;
        this.applyFilters();
    }

    //===========================================================
    // Month / date range (owner 2026-12-15) : the two filter the
    // same dates; the one changed last wins (a month sets the
    // range, a range typed by hand clears the month)
    //===========================================================

    month = '';

    rangeFrom: Date | null = null;

    rangeTo: Date | null = null;

    readonly monthItems: { label:string; value:string }[] = (() =>
    {
        const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        const items = [{ label:'All months', value:'all' }];

        const now = new Date();

        for (let i = 0; i < 24; i++)
        {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);

            items.push({ label:`${names[d.getMonth()]}-${d.getFullYear()}`, value:`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` });
        }

        return items;
    })();

    private static rangeIso(date: Date | null): string
    {
        return date
            ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
            : '';
    }

    onMonthChange(value: any): void
    {
        const text = String(value ?? '');

        const [y, m] = text.split('-').map(Number);

        if (!y || !m)
        {
            this.month = '';
            this.rangeFrom = null;
            this.rangeTo = null;
        }
        else
        {
            this.month = text;
            this.rangeFrom = new Date(y, m - 1, 1);
            this.rangeTo = new Date(y, m, 0);
        }

        this.applyRange();
    }

    onRangeChange(range: DateRange): void
    {
        this.month = '';
        this.rangeFrom = range?.from ?? null;
        this.rangeTo = range?.to ?? null;

        this.applyRange();
    }

    private applyRange(): void
    {
        this.fromDate = VatPaymentList.rangeIso(this.rangeFrom);
        this.toDate = VatPaymentList.rangeIso(this.rangeTo);
        this.period = this.fromDate || this.toDate ? 'custom' : 'all';

        this.currentPage = 1;

        this.applyFilters();
    }

    onFromDate(value: string): void
    {
        this.fromDate = value || '';
        this.currentPage = 1;
        this.applyFilters();
    }

    onToDate(value: string): void
    {
        this.toDate = value || '';
        this.currentPage = 1;
        this.applyFilters();
    }


    //===========================================================
    // Ticks
    //===========================================================

    toggle(row: ChassisRow): void
    {
        if (row?.Status !== 'Pending')
        {
            return;
        }

        if (this.selected.has(row.SalesInvoiceLineId))
        {
            this.selected.delete(row.SalesInvoiceLineId);
        }
        else
        {
            this.selected.add(row.SalesInvoiceLineId);
        }

        this.paginate();
    }

    onRowClick(row: any): void
    {
        if (this.selectedTab === 'Pending')
        {
            this.toggle(row as ChassisRow);
        }
    }

    // Every pending chassis shown (all pages of the filter)
    tickAllShown(): void
    {
        this.filteredRows
            .filter((x: ChassisRow) => x.Status === 'Pending')
            .forEach((x: ChassisRow) => this.selected.add(x.SalesInvoiceLineId));

        this.paginate();
    }

    // The tick of the heading : every pending chassis shown
    get pendingShown(): number
    {
        return this.filteredRows.filter((x: ChassisRow) => x.Status === 'Pending').length;
    }

    get tickedShown(): number
    {
        return this.filteredRows.filter((x: ChassisRow) => x.Status === 'Pending' && this.selected.has(x.SalesInvoiceLineId)).length;
    }

    get allTicked(): boolean
    {
        return this.pendingShown > 0 && this.tickedShown === this.pendingShown;
    }

    get someTicked(): boolean
    {
        return this.tickedShown > 0 && this.tickedShown < this.pendingShown;
    }

    toggleAll(): void
    {
        if (this.allTicked)
        {
            this.clearTicks();
        }
        else
        {
            this.tickAllShown();
        }
    }

    clearTicks(): void
    {
        this.selected.clear();

        this.paginate();
    }

    // Single sale : only this invoice's chassis
    private tickSale(row: ChassisRow): void
    {
        this.selected.clear();

        this.pendingRows
            .filter(x => x.SalesInvoiceId === row.SalesInvoiceId)
            .forEach(x => this.selected.add(x.SalesInvoiceLineId));

        this.paginate();

        this.toast.info('Sale Ticked', `${row.InvoiceNo} : ${this.selectedCount} chassis, Tk ${this.money(this.selectedTotal)}.`);
    }


    //===========================================================
    // Row actions
    //===========================================================

    onRowAction(event: ListTableRowActionEvent): void
    {
        const row = event.row as any;

        switch (event.key)
        {
            case 'sale':
                this.tickSale(row as ChassisRow);
                break;

            case 'chassis':
                this.toggleChallan(row as ChallanRow);
                break;

            case 'upload':
                this.pickCopy(row as ChallanRow);
                break;

            case 'download':
                this.openCopy(row as ChallanRow);
                break;

            case 'view':
                this.openView(row as ChallanRow);
                break;

            case 'challan':
                this.openChallanEntry(row as ChallanRow);
                break;

            case 'cancel':
                this.openCancel(row as ChallanRow);
                break;

            case 'history':
                this.showHistory(row as ChallanRow);
                break;
        }
    }

    onCellClick(event: { field:string; row:any }): void
    {
        if (event.field === 'PaymentNo' || event.field === 'ChassisCount')
        {
            this.toggleChallan(event.row as ChallanRow);
        }
    }

    private toggleChallan(row: ChallanRow): void
    {
        this.openChallanId = this.openChallanId === row.PublicId ? null : row.PublicId;

        this.cdr.detectChanges();
    }

    // Model in two lines : "Motor Bikes - REVOO - A10 - Black" shows as
    // "REVOO - A10" with "Black" under it (the product type is the tab)
    private static modelLines(name: string): { ModelShow:string; ModelSub:string }
    {
        const parts = String(name ?? '').split(' - ').map(x => x.trim()).filter(x => !!x);

        return parts.length >= 4
            ? { ModelShow:parts.slice(1, -1).join(' - '), ModelSub:parts[parts.length - 1] }
            : { ModelShow:String(name ?? ''), ModelSub:'' };
    }

    // Copy Chassis (owner 2026-12-15) : the chassis numbers of the
    // payment by commas, ending with the count ("Total 05 Units")
    copyChassis(): void
    {
        const list = this.openChallanChassis.map(x => x.ChassisNo).filter(x => !!x);

        if (list.length === 0)
        {
            return;
        }

        const text = `${list.join(', ')}. Total ${String(list.length).padStart(2, '0')} ${list.length === 1 ? 'Unit' : 'Units'}`;

        const done = () => this.toast.success('Chassis Copied', `${list.length} chassis copied : paste it anywhere.`);

        const failed = () => this.toast.error('Copy Failed', 'The browser did not allow the copy.');

        if (navigator.clipboard?.writeText)
        {
            navigator.clipboard.writeText(text).then(done, failed);
        }
        else
        {
            failed();
        }
    }

    // The chassis of the open challan (detail row)
    get openChallanChassis(): ChassisRow[]
    {
        const id = this.openChallanId;

        return id ? this.chassis.filter(x => x.ChallanPublicId === id) : [];
    }

    private detailCache: { key:string; data:any } = { key:'', data:null };

    get detailData(): any
    {
        const key = `${this.openChallanId}|${this.chassis.length}`;

        if (this.detailCache.key !== key)
        {
            this.detailCache = { key, data:{ chassis:this.openChallanChassis } };
        }

        return this.detailCache.data;
    }


    //===========================================================
    // Challan copy
    //===========================================================

    private copyRow: ChallanRow | null = null;

    private pickCopy(row: ChallanRow): void
    {
        this.copyRow = row;

        const input = this.copyInput?.nativeElement;

        if (input)
        {
            input.value = '';
            input.click();
        }
    }

    private copyIssue(file: File | null | undefined): string
    {
        if (!file)
        {
            return 'Choose the challan copy.';
        }

        const name = file.name.toLowerCase();

        if (!COPY_TYPES.some(ext => name.endsWith(ext)))
        {
            return 'The challan copy must be a PDF, JPG or PNG file.';
        }

        if (file.size > MAX_COPY_BYTES)
        {
            return 'The challan copy can be at most 10 MB.';
        }

        return '';
    }

    onCopyPicked(event: Event): void
    {
        const file = (event.target as HTMLInputElement)?.files?.[0];

        const row = this.copyRow;

        this.copyRow = null;

        if (!row || !file)
        {
            return;
        }

        const issue = this.copyIssue(file);

        if (issue)
        {
            this.toast.error('Challan Copy', issue);

            return;
        }

        this.progress
            .run<any>(
                'Uploading Challan Copy',
                `Please wait while ${file.name} is saved for ${row.PaymentNo}...`,
                'Challan copy saved.',
                this.service.uploadCopy(row.PublicId, file))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.toast.success('Challan Copy', `${row.PaymentNo} : ${file.name} saved.`);

                        this.load();
                    },
                error:
                    error => this.toast.error('Challan Copy', this.errorText(error, 'The challan copy could not be saved.'))
            });
    }

    // The Print Viewer shows the copy as it is (no company header
    // or footer) : view, print, PDF
    private openCopy(row: ChallanRow): void
    {
        if (!openPortalDocument('challan', row.PublicId))
        {
            this.toast.info('Pop-up Blocked', 'Allow pop-ups for this site to open the challan copy.');
        }
    }


    //===========================================================
    // Cancel (reason)
    //===========================================================

    //===========================================================
    // VAT Challan : the challan no and date, entered after the
    // money is paid (owner 2026-12-15)
    //===========================================================

    challanRow: ChallanRow | null = null;

    entryNo = '';

    entryDate: Date = new Date();

    entryError = '';

    entryToday: Date = new Date();

    private openChallanEntry(row: ChallanRow): void
    {
        const [y, m, d] = String(row.ChallanDate ?? '').substring(0, 10).split('-').map(Number);

        this.challanRow = row;
        this.entryNo = row.ChallanNo ?? '';
        this.entryDate = y ? new Date(y, (m || 1) - 1, d || 1) : new Date();
        this.entryToday = new Date();
        this.entryError = '';

        this.cdr.detectChanges();
    }

    closeChallanEntry(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.challanRow = null;

        this.cdr.detectChanges();
    }

    // the VAT Challan pop-up saved something : close it and reload
    onChallanChanged(): void
    {
        this.challanRow = null;

        this.load();
    }

    onEntryNo(value: string | number): void
    {
        this.entryNo = String(value ?? '');
        this.entryError = '';
    }

    onEntryDate(value: Date): void
    {
        this.entryDate = value ?? new Date();
        this.entryError = '';
    }

    saveChallanEntry(): void
    {
        const row = this.challanRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        const no = this.entryNo.trim();

        if (!no)
        {
            this.entryError = 'Enter the Challan No.';
            this.cdr.detectChanges();
            return;
        }

        const date = this.entryDate ?? new Date();

        const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

        this.progress
            .run<any>(
                'Saving VAT Challan',
                `Please wait while the challan of ${row.PaymentNo} is saved...`,
                'VAT Challan saved.',
                this.service.saveChallan(row.PublicId, no, iso))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.challanRow = null;
                        this.toast.success('VAT Challan', `${row.PaymentNo} : VAT Challan ${no} saved.`);
                        this.load();
                    },
                error:
                    error =>
                    {
                        this.entryError = this.errorText(error, 'The challan could not be saved.');
                        this.cdr.detectChanges();
                    }
            });
    }

    // The next VAT Payment No, shown on the Pay VAT page
    nextPaymentNo = '';

    private loadNextNo(iso: string): void
    {
        this.service
            .getNextNo(iso)
            .subscribe
            ({
                next:
                    (no: string) =>
                    {
                        this.nextPaymentNo = no;
                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        this.nextPaymentNo = '';
                        this.cdr.detectChanges();
                    }
            });
    }

    cancelRow: ChallanRow | null = null;

    cancelText = '';

    cancelError = '';

    private openCancel(row: ChallanRow): void
    {
        this.cancelRow = row;
        this.cancelText = '';
        this.cancelError = '';
        this.cdr.detectChanges();
    }

    closeCancel(): void
    {
        this.cancelRow = null;
        this.cdr.detectChanges();
    }

    onCancelText(value: string | number): void
    {
        this.cancelText = String(value ?? '');
        this.cancelError = '';
    }

    confirmCancel(): void
    {
        const row = this.cancelRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        const reason = this.cancelText.replace(/\s+/g, ' ').trim();

        if (reason.length < 5)
        {
            this.cancelError = 'Reason is required : at least 5 characters.';
            this.cdr.detectChanges();

            return;
        }

        this.progress
            .run<any>(
                'Cancelling VAT Payment',
                `Please wait while ${row.PaymentNo} and its vouchers are cancelled...`,
                'VAT payment cancelled.',
                this.service.cancel(row.PublicId, reason))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.cancelRow = null;

                        this.toast.success('VAT Payment Cancelled', `${row.PaymentNo} cancelled (${row.VoucherText}); its ${row.ChassisCount} chassis are pending again.`);

                        this.load();
                    },
                error:
                    error =>
                    {
                        this.cancelError = this.errorText(error, 'The VAT payment could not be cancelled.');
                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // Pay (modal) : adjustment + Payment Desk (Cash / Bank only)
    //===========================================================

    payOpen = false;

    payRows: ChassisRow[] = [];

    challanNo = '';

    challanDate: Date = new Date();

    adjustmentText = '';

    payError = '';

    payConfirmClose = false;

    copyFile: File | null = null;

    // Payment Desk
    deskRows: VatPaymentCredit[] = [];

    deskMode: 'Cash' | 'Bank' | '' = '';

    deskLedgerCode = '';

    deskAmountText = '';

    deskReference = '';

    readonly deskModeItems =
    [
        { label:'Cash (deposited at the bank)', value:'Cash' },
        { label:'Bank (online challan)', value:'Bank' }
    ];

    deskLedgerItems: { label:string; value:string }[] = [];

    private ledgers: VoucherLedger[] = [];

    ledgersLoaded = false;

    private paySnapshot = '';

    openPay(): void
    {
        // (owner 2026-12-15) VAT is paid from the Head Office
        if (this.page?.PayNote)
        {
            this.toast.info('Pay VAT', this.page.PayNote);

            return;
        }

        if (this.page?.SetupNote && !this.page.PayableLedgerCode)
        {
            this.toast.error('Posting Setup', this.page.SetupNote);

            return;
        }

        const rows = this.selectedRows;

        if (rows.length === 0)
        {
            this.toast.info('Pay VAT', 'Tick the chassis to pay first (Pending tab).');

            if (this.selectedTab !== 'Pending')
            {
                this.onTabChange('Pending');
            }

            return;
        }

        this.payRows = [...rows].sort((a, b) => a.InvoiceDate.localeCompare(b.InvoiceDate) || a.InvoiceNo.localeCompare(b.InvoiceNo));
        this.challanNo = '';
        this.challanDate = VatPaymentList.dateOf(this.today);
        this.adjustmentText = '';
        this.payError = '';
        this.payConfirmClose = false;
        this.copyFile = null;
        this.deskRows = [];
        this.deskMode = '';
        this.deskLedgerCode = '';
        this.deskReference = '';
        this.deskLedgerItems = [];
        this.deskAmountText = this.toPay > 0 ? this.toPay.toFixed(2) : '';
        this.paySnapshot = this.payState();
        this.payOpen = true;

        this.nextPaymentNo = '';

        this.loadNextNo(this.challanDateIso);

        this.loadLedgers();

        this.cdr.detectChanges();
    }

    private payState(): string
    {
        return JSON.stringify([this.challanNo, this.adjustmentText, this.deskRows, this.copyFile?.name ?? '']);
    }

    private loadLedgers(): void
    {
        if (this.ledgersLoaded)
        {
            return;
        }

        this.lookup
            .getLedgers(true)
            .subscribe
            ({
                next:
                    (ledgers: VoucherLedger[]) =>
                    {
                        this.ledgers = ledgers ?? [];
                        this.ledgersLoaded = true;
                        this.buildDeskLedgerItems();
                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        this.ledgers = [];
                        this.ledgersLoaded = true;
                        this.cdr.detectChanges();
                    }
            });
    }

    get payTotal(): number
    {
        if (this.viewRow)
        {
            return this.viewRow.VatPayable;
        }

        return roundMoney(this.payRows.reduce((sum, x) => sum + x.VatPayable, 0));
    }

    get adjustment(): number
    {
        const value = roundMoney(parseMoney(this.adjustmentText));

        return value > 0 ? value : 0;
    }

    // Most that can be adjusted : the open balance, the VAT payable
    get adjustmentMax(): number
    {
        return roundMoney(Math.min(this.reimbursementBalance, this.payTotal));
    }

    get adjustmentIssue(): string
    {
        if (this.viewRow)
        {
            return '';
        }

        const raw = parseMoney(this.adjustmentText);

        if (this.adjustmentText.trim() && (isNaN(raw) || raw < 0))
        {
            return 'Adjustment must be 0 or more.';
        }

        if (this.adjustment > this.payTotal)
        {
            return `At most the VAT payable (${this.money(this.payTotal)}).`;
        }

        if (this.adjustment > this.reimbursementBalance)
        {
            return `At most the open balance (${this.money(this.reimbursementBalance)}).`;
        }

        if (this.adjustment > 0 && !this.page?.ReimbursementLedgerCode)
        {
            return 'VAT Reimbursement - MB has no ledger on Posting Setup.';
        }

        return '';
    }

    get toPay(): number
    {
        return roundMoney(Math.max(0, this.payTotal - Math.min(this.adjustment, this.payTotal)));
    }

    get deskTotal(): number
    {
        return roundMoney(this.deskRows.reduce((sum, x) => sum + x.Amount, 0));
    }

    get deskRemaining(): number
    {
        return roundMoney(Math.max(0, this.toPay - this.deskTotal));
    }

    get deskOver(): boolean
    {
        return this.deskTotal > this.toPay;
    }

    onAdjustmentChange(value: string | number): void
    {
        this.adjustmentText = String(value ?? '');

        this.payError = '';

        this.afterAmountsChange();
    }

    useMaxAdjustment(): void
    {
        this.adjustmentText = this.adjustmentMax > 0 ? this.adjustmentMax.toFixed(2) : '';

        this.afterAmountsChange();
    }

    noAdjustment(): void
    {
        this.adjustmentText = '';

        this.afterAmountsChange();
    }

    // The desk follows the amount to pay : a fully adjusted challan
    // needs no Cash / Bank row
    private afterAmountsChange(): void
    {
        if (this.toPay === 0)
        {
            this.deskRows = [];
        }

        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';

        this.cdr.detectChanges();
    }

    private deskCandidates(): VoucherLedger[]
    {
        const type = this.deskMode;

        const branch = (this.page?.BranchName ?? '').trim().toUpperCase();

        if (!type)
        {
            return [];
        }

        return this.ledgers.filter(
            ledger =>
            {
                if (ledger.LedgerType !== type || !ledger.PaymentAccount || !ledger.IsActive)
                {
                    return false;
                }

                const ledgerBranch = (ledger.Branch ?? '').trim().toUpperCase();

                return type === 'Cash'
                    ? ledgerBranch === branch
                    : !ledger.BranchExclusive || ledgerBranch === branch;
            });
    }

    private buildDeskLedgerItems(): void
    {
        this.deskLedgerItems =
            this.deskCandidates()
                .sort((a, b) => a.LedgerName.localeCompare(b.LedgerName))
                .map(ledger => ({ label:ledger.LedgerName, value:ledger.LedgerCode }));

        if (this.deskLedgerItems.length === 1)
        {
            this.deskLedgerCode = this.deskLedgerItems[0].value;
        }
        else if (!this.deskLedgerItems.some(item => item.value === this.deskLedgerCode))
        {
            this.deskLedgerCode = '';
        }
    }

    get deskModeLocked(): boolean
    {
        return this.deskRows.length > 0;
    }

    get deskLedgerPlaceholder(): string
    {
        if (!this.ledgersLoaded)
        {
            return 'Loading accounts...';
        }

        if (!this.deskMode)
        {
            return 'Select mode first';
        }

        return this.deskLedgerItems.length
            ? 'Select account'
            : `No ${this.deskMode} payment account for ${this.page?.BranchName || 'this branch'}`;
    }

    onDeskModeChange(value: any): void
    {
        this.deskMode = (value === 'Cash' || value === 'Bank') ? value : '';
        this.deskLedgerCode = '';
        this.deskReference = '';
        this.payError = '';
        this.buildDeskLedgerItems();
        this.cdr.detectChanges();
    }

    onDeskLedgerChange(value: any): void
    {
        this.deskLedgerCode = String(value ?? '');
        this.payError = '';
    }

    onDeskAmountChange(value: string | number): void
    {
        this.deskAmountText = String(value ?? '');
        this.payError = '';
    }

    onDeskReferenceChange(value: string | number): void
    {
        this.deskReference = String(value ?? '');
    }

    addDeskRow(): void
    {
        if (!this.deskMode)
        {
            this.payError = 'Select Cash or Bank.';

            return;
        }

        const ledger = this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if (!ledger)
        {
            this.payError = `Select the ${this.deskMode === 'Cash' ? 'cash' : 'bank'} account the VAT is paid from.`;

            return;
        }

        const amount = roundMoney(parseMoney(this.deskAmountText));

        if (!(amount > 0))
        {
            this.payError = 'Amount must be more than 0.';

            return;
        }

        if (amount > this.deskRemaining)
        {
            this.payError = `At most ${this.money(this.deskRemaining)} is left to pay.`;

            return;
        }

        this.deskRows =
        [
            ...this.deskRows,
            {
                Mode:this.deskMode,
                LedgerCode:ledger.LedgerCode,
                LedgerName:ledger.LedgerName,
                Amount:amount,
                TransactionRef:this.deskMode === 'Bank' ? this.deskReference.trim() : ''
            }
        ];

        this.payError = '';
        this.deskReference = '';
        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';

        this.cdr.detectChanges();
    }

    removeDeskRow(index: number): void
    {
        this.deskRows = this.deskRows.filter((_, i) => i !== index);

        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';

        this.cdr.detectChanges();
    }

    onChallanNo(value: string | number): void
    {
        this.challanNo = String(value ?? '');
        this.payError = '';
    }

    onChallanDate(value: Date): void
    {
        this.challanDate = value ?? new Date();

        // the number goes by the branch, year and month of the date
        this.loadNextNo(this.challanDateIso);
        this.payError = '';
    }

    onPayCopyPicked(event: Event): void
    {
        const file = (event.target as HTMLInputElement)?.files?.[0] ?? null;

        if (!file)
        {
            return;
        }

        const issue = this.copyIssue(file);

        if (issue)
        {
            this.payError = issue;
            this.copyFile = null;
        }
        else
        {
            this.copyFile = file;
            this.payError = '';
        }

        this.cdr.detectChanges();
    }

    removePayCopy(): void
    {
        this.copyFile = null;
        this.cdr.detectChanges();
    }

    get challanDateIso(): string
    {
        return VatPaymentList.isoOf(this.challanDate ?? new Date());
    }

    get payIssue(): string
    {
        // the Challan No is optional : it comes after the money is
        // paid and is entered from the Challans tab (owner 2026-12-15)
        if (this.challanDateIso > this.today)
        {
            return 'Payment Date cannot be in the future.';
        }

        if (this.adjustmentIssue)
        {
            return this.adjustmentIssue;
        }

        if (this.deskOver)
        {
            return 'The Payment Desk is more than the amount to pay : remove a row.';
        }

        if (this.deskRemaining > 0)
        {
            return `${this.money(this.deskRemaining)} left to pay on the Payment Desk (Cash or Bank).`;
        }

        return '';
    }

    get canPay(): boolean
    {
        return !this.payIssue && !this.progress.busy;
    }

    get payFooterNote(): string
    {
        return this.payIssue
            || (this.toPay > 0
                ? `Ready : Payment Voucher ${this.money(this.toPay)}${this.adjustment > 0 ? ` + Journal Voucher ${this.money(this.adjustment)}` : ''}; ${this.payRows.length} chassis cleared.`
                : `Ready : fully adjusted, Journal Voucher ${this.money(this.adjustment)}; ${this.payRows.length} chassis cleared.`);
    }

    // Voucher preview : Dr VAT Payable / Cr Reimbursement / Cr money
    // desk = the index of the Payment Desk line behind the row
    // (its remove icon); -1 = not a payment line
    get previewLines(): { ledger:string; note:string; debit:number; credit:number; desk?:number }[]
    {
        const lines: { ledger:string; note:string; debit:number; credit:number; desk?:number }[] =
        [
            { ledger:this.page?.PayableLedgerName || 'VAT Payable - MB', note:`${this.payRows.length} chassis`, debit:this.payTotal, credit:0 }
        ];

        if (this.adjustment > 0 && !this.adjustmentIssue)
        {
            lines.push({ ledger:this.page?.ReimbursementLedgerName || 'VAT Reimbursement - MB', note:'Adjustment (Journal Voucher)', debit:0, credit:this.adjustment });
        }

        this.deskRows.forEach(
            (row, i) => lines.push({ ledger:row.LedgerName, note:`${row.Mode} (Payment Voucher)${row.TransactionRef ? ` · ${row.TransactionRef}` : ''}`, debit:0, credit:row.Amount, desk:i }));

        return lines;
    }

    get previewCredit(): number
    {
        return roundMoney(this.previewLines.reduce((sum, x) => sum + x.credit, 0));
    }

    // Spare Parts & Lubricants / Accessories : its Pay VAT page is
    // open (the list's header and tabs make room for it)
    partsPaying = false;

    onPartsPaying(value: boolean): void
    {
        this.partsPaying = value;

        this.cdr.detectChanges();
    }

    // A chassis left out of this payment (its tick goes too)
    removePayRow(row: ChassisRow): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.selected.delete(row.SalesInvoiceLineId);

        this.payRows = this.payRows.filter(x => x.SalesInvoiceLineId !== row.SalesInvoiceLineId);

        this.paginate();

        if (this.payRows.length === 0)
        {
            this.closePay();

            return;
        }

        if (this.deskRows.length === 0)
        {
            this.deskAmountText = this.toPay > 0 ? this.toPay.toFixed(2) : '';
        }

        this.payError = '';

        this.cdr.detectChanges();
    }

    // Everything entered is emptied; the ticked chassis stay
    clearPay(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.openPay();
    }

    onPayClose(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        if (this.payState() !== this.paySnapshot)
        {
            this.payConfirmClose = true;

            return;
        }

        this.closePay();
    }

    onPayKeepEditing(): void
    {
        this.payConfirmClose = false;
    }

    //===========================================================
    // View (owner 2026-12-15) : a saved payment on the Pay VAT
    // page, read only - nothing can be typed, added or saved
    //===========================================================

    viewRow: ChallanRow | null = null;

    private openView(row: ChallanRow): void
    {
        this.viewRow = row;

        this.payRows =
            this.chassis
                .filter(x => x.ChallanPublicId === row.PublicId)
                .sort((a, b) => a.InvoiceDate.localeCompare(b.InvoiceDate) || a.InvoiceNo.localeCompare(b.InvoiceNo));

        this.challanNo = row.ChallanNo ?? '';
        this.challanDate = VatPaymentList.dateOf(String(row.ChallanDate ?? '').substring(0, 10));
        this.adjustmentText = row.Adjustment > 0 ? row.Adjustment.toFixed(2) : '';
        this.payError = '';
        this.payConfirmClose = false;
        this.copyFile = null;

        this.deskRows =
            row.PaidAmount > 0
                ? [{ Mode:row.PayMode === 'Cash' ? 'Cash' : 'Bank', LedgerCode:'', LedgerName:row.PayLedgerName, Amount:row.PaidAmount, TransactionRef:row.BankReference ?? '' }]
                : [];

        this.deskMode = '';
        this.deskLedgerCode = '';
        this.deskReference = '';
        this.deskLedgerItems = [];
        this.deskAmountText = '';

        this.nextPaymentNo = row.PaymentNo;

        this.paySnapshot = this.payState();

        this.payOpen = true;

        this.cdr.detectChanges();
    }

    closePay(): void
    {
        this.viewRow = null;
        this.payOpen = false;
        this.payConfirmClose = false;
        this.payError = '';
        this.cdr.detectChanges();
    }

    pay(): void
    {
        if (!this.canPay)
        {
            this.payError = this.payIssue;
            this.cdr.detectChanges();

            return;
        }

        const copy = this.copyFile;

        const rows = this.payRows;

        this.progress
            .run<any>(
                'Paying VAT',
                `Please wait while the VAT payment (${rows.length} chassis, Tk ${this.money(this.payTotal)}) is posted...`,
                'VAT paid.',
                this.service.pay(
                {
                    ChallanNo:this.challanNo.trim(),
                    ChallanDate:this.challanDateIso,
                    Narration:'',
                    Adjustment:this.adjustment,
                    LineIds:rows.map(x => x.SalesInvoiceLineId),
                    Credits:this.toPay > 0 ? this.deskRows.map(x => ({ ...x })) : []
                }))
            .subscribe
            ({
                next:
                    (result: any) =>
                    {
                        this.payOpen = false;

                        rows.forEach(x => this.selected.delete(x.SalesInvoiceLineId));

                        const vouchers = [result?.PaymentVoucherNo, result?.JournalVoucherNo].filter((v: string) => !!v).join(' + ');

                        this.toast.success('VAT Paid', `${result?.PaymentNo ?? ''} : ${rows.length} chassis cleared (${vouchers}).`);

                        if (copy && result?.PublicId)
                        {
                            this.service
                                .uploadCopy(result.PublicId, copy)
                                .subscribe
                                ({
                                    next:() => this.load(),
                                    error:
                                        error =>
                                        {
                                            this.toast.error('Challan Copy', `${this.errorText(error, 'The challan copy could not be saved.')} Upload it again from the Challans tab.`);

                                            this.load();
                                        }
                                });
                        }
                        else
                        {
                            this.load();
                        }
                    },
                error:
                    error =>
                    {
                        this.payError = this.errorText(error, 'The VAT could not be paid.');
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

    // The History button of the header : the whole page
    openHistory(): void
    {
        this.service
            .getListHistory()
            .subscribe
            ({
                next:
                    (response: any[]) =>
                    {
                        this.historyTitle = 'VAT Payment · History';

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

    private showHistory(row: ChallanRow): void
    {
        this.service
            .getHistory(row.VatChallanId)
            .subscribe
            ({
                next:
                    (response: any[]) =>
                    {
                        this.historyTitle = `${row.PaymentNo} · History`;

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

    private summaryCache: { key:string; items:SummaryLineItem[] } = { key:'', items:[] };

    get summaryItems(): SummaryLineItem[]
    {
        const pending = this.chassis.filter(x => x.Status === 'Pending');

        const paid = this.chassis.filter(x => x.Status === 'Paid');

        const live = this.challans.filter(x => x.Status === 'Paid');

        const sum = (rows: { VatPayable:number }[]) => rows.reduce((s, x) => s + x.VatPayable, 0);

        const v: string[] =
        [
            String(this.chassis.length),
            `${pending.length} · ${this.money(sum(pending))}`,
            `${paid.length} · ${this.money(sum(paid))}`,
            this.money(live.reduce((s, x) => s + x.Adjustment, 0)),
            this.money(this.reimbursementBalance)
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Chassis with VAT payable', value:v[0] },
                    { label:'Pending', value:v[1], tone:'bad' },
                    { label:'Paid', value:v[2], tone:'ok' },
                    { label:'Adjusted from reimbursement', value:v[3], share:false, icon:'fas fa-right-left' },
                    { label:'Reimbursement balance', value:v[4], share:false, icon:'fas fa-scale-balanced' }
                ]
            };
        }

        return this.summaryCache.items;
    }
}
