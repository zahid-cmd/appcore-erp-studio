//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    ElementRef,
    EventEmitter,
    Input,
    OnChanges,
    Output,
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
    PayPartsVat,
    VatChallanRow,
    VatPartsBranch,
    VatPartsEntry,
    VatPartsPage,
    VatPartsType
}
from '../../../models/vat-payment.model';

import
{
    VatPaymentService
}
from '../../../services/vat-payment.service';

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
    ControlTab,
    ControlTabsComponent
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    VatChallanDialog
}
from '../challan-dialog/vat-challan-dialog';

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
    FormModalComponent
}
from '../../../../../../shared/components/utilities/form-modal/form-modal';

import
{
    HistoryDrawerComponent
}
from '../../../../../../shared/components/utilities/history-drawer/history-drawer';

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


//===============================================================
// Rows with display texts
//===============================================================

type BranchRow =
    VatPartsBranch
    &
    {
        PayableText:string;
        ReimbursementText:string;
        ServiceText:string;
        NetText:string;
        PayText:string;
    };

type EntryRow =
    VatPartsEntry
    &
    {
        DateText:string;
        DebitText:string;
        CreditText:string;
    };

type ChallanRow =
    VatChallanRow
    &
    {
        DateText:string;
        PayableText:string;
        AdjustmentText:string;
        PaidText:string;
        ModeText:string;
        VoucherText:string;
        CopyText:string;
        StatusText:string;
        ChallanShow:string;
    };

// A branch on the Pay VAT pop-up
type PayLine =
{
    BranchId:number;
    BranchName:string;
    Payable:number;
    Reimbursement:number;
    PayText:string;
    AdjustText:string;
    // service charges (SP only) : payable, and the amount typed
    Service:number;
    ServiceText:string;
};

type TabId = 'Branches' | 'Postings' | 'Challans';

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const COPY_TYPES =
    ['.pdf', '.jpg', '.jpeg', '.png'];

const MAX_COPY_BYTES =
    10 * 1024 * 1024;


//===============================================================
// VAT Payment : Spare Parts & Lubricants / Accessories
// (hand-written, owner 2026-12-15). Shown inside the VAT Payment
// page when its type tab is not Motor Bikes. No chassis here : the
// VAT is paid by the VAT Payable balance of each branch, a part
// payment is allowed; from the Head Office when the company has
// one. The page keeps the toast / confirm / progress components.
//===============================================================

@Component(
{
    selector:'vat-payment-parts',
    standalone:true,
    imports:
    [
        CommonModule,
        PageToolbarComponent,
        PageCanvasComponent,
        ListTableComponent,
        SummaryLineComponent,
        PaginationComponent,
        ControlTabsComponent,
        DropdownComponent,
        DateRangeComponent,
        VatChallanDialog,
        TextboxComponent,
        DatepickerComponent,
        FormModalComponent,
        HistoryDrawerComponent
    ],
    templateUrl:'./vat-payment-parts.html',
    styleUrl:'./vat-payment-parts.css'
})
export class VatPaymentParts
    implements OnChanges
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

    // SP / AC
    @Input()
    type: VatPartsType = 'SP';

    // the page's search box
    @Input()
    search = '';

    // the page's Refresh button (a new number loads again)
    @Input()
    reload = 0;

    // the page's Pay VAT button (header) : can it be pressed
    @Output()
    readonly canPayChange = new EventEmitter<boolean>();

    // the Pay VAT page is open : the list's header and tabs make room
    @Output()
    readonly payOpenChange = new EventEmitter<boolean>();


    //===========================================================
    // State
    //===========================================================

    page: VatPartsPage | null = null;

    loading = false;

    loadFailed = false;

    branches: BranchRow[] = [];

    entries: EntryRow[] = [];

    challans: ChallanRow[] = [];

    selectedTab: TabId = 'Branches';

    currentPage = 1;

    pageSize = 10;

    readonly tabs: ControlTab[] =
    [
        { id:'Branches', label:'Payable by Branch' },
        { id:'Challans', label:'Challans' }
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

    private readonly branchColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        // the postings of the branch open under its row (owner 2026-12-15 :
        // no Postings tab)
        { header:'Branch', field:'BranchName', width:'280px', align:'left', link:true, linkTitle:'Show the postings' },
        { header:'VAT Payable (Tk)', field:'PayableText', width:'170px', align:'right' },
        { header:'VAT Reimbursement (Tk)', field:'ReimbursementText', width:'190px', align:'right' },
        { header:'Net to Pay (Tk)', field:'NetText', width:'170px', align:'right' },
        { header:'Paid From', field:'PayText', width:'260px', align:'left' }
    ];

    // Spare Parts (owner 2027-01-01) : the VAT on service charges
    // of the branch beside the one of the parts
    private readonly branchColumnsService: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Branch', field:'BranchName', width:'250px', align:'left', link:true, linkTitle:'Show the postings' },
        { header:'Parts & Lubricants VAT (Tk)', field:'PayableText', width:'200px', align:'right' },
        { header:'VAT Reimbursement (Tk)', field:'ReimbursementText', width:'180px', align:'right' },
        { header:'Service Charges VAT (Tk)', field:'ServiceText', width:'190px', align:'right' },
        { header:'Net to Pay (Tk)', field:'NetText', width:'150px', align:'right' },
        { header:'Paid From', field:'PayText', width:'220px', align:'left' }
    ];

    // service charges are paid on this tab too
    get withService(): boolean
    {
        return this.type === 'SP';
    }

    private static netOf(payable: number, reimbursement: number, service: number): number
    {
        return roundMoney(Math.max(0, roundMoney(payable - Math.max(0, reimbursement))) + Math.max(0, service || 0));
    }

    private readonly entryColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        { header:'Date', field:'DateText', width:'110px', align:'center' },
        { header:'Voucher', field:'VoucherNo', width:'210px', align:'left' },
        { header:'Branch', field:'BranchName', width:'180px', align:'left' },
        { header:'Ledger', field:'Ledger', width:'130px', align:'left' },
        { header:'Notes', field:'Narration', width:'380px', align:'left' },
        { header:'Debit (Tk)', field:'DebitText', width:'120px', align:'right' },
        { header:'Credit (Tk)', field:'CreditText', width:'120px', align:'right' }
    ];

    private readonly challanColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'56px', align:'center' },
        // two-line rows (owner 2026-12-15) : number + date, challan + copy,
        // mode + account, payment voucher + journal voucher
        { header:'VAT Payment', field:'PaymentNo', width:'250px', align:'left', subField:'DateText' },
        { header:'VAT Challan', field:'ChallanShow', width:'170px', align:'left' },
        { header:'Branches', field:'BranchText', width:'220px', align:'left' },
        { header:'VAT Payable', field:'PayableText', width:'115px', align:'right' },
        { header:'Adjustment', field:'AdjustmentText', width:'115px', align:'right' },
        { header:'Paid', field:'PaidText', width:'115px', align:'right' },
        { header:'Mode', field:'ModeText', width:'220px', align:'left', subField:'PayLedgerName', priority:2 },
        { header:'Vouchers', field:'PvText', width:'240px', align:'left', subField:'JvText', priority:2 },
        { header:'Status', field:'StatusText', type:'status', width:'110px', align:'center' },
        { header:'Actions', field:'actions', type:'actions', width:'150px', align:'center' }
    ];

    readonly rowActions: ListTableRowAction[] =
    [
        { key:'view', icon:'fas fa-eye', title:'View the payment (read only)', tone:'default', visible:(r: any) => r.PaymentNo !== undefined },
        { key:'challan', icon:'fas fa-receipt', title:'VAT Challan : the challan no and date', tone:'primary', visible:(r: any) => r.PaymentNo !== undefined && r.Status === 'Paid' },
        { key:'cancel', icon:'fas fa-ban', title:'Cancel the payment (its vouchers are cancelled, the VAT is payable again)', tone:'danger', visible:(r: any) => r.PaymentNo !== undefined && r.Status === 'Paid' }
    ];

    readonly tableActions =
        { view:false, edit:false, delete:false };


    //===========================================================
    // Helpers
    //===========================================================

    get typeName(): string
    {
        return this.type === 'AC' ? 'Accessories' : this.type === 'CF' ? 'Service Cafe' : 'Spare Parts & Lubricants';
    }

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


    //===========================================================
    // Load
    //===========================================================

    ngOnChanges(changes: any): void
    {
        if (changes?.type || changes?.reload)
        {
            if (changes?.type)
            {
                this.selectedTab = 'Branches';
                this.payOpen = false;
                this.cancelRow = null;
            }

            this.load();
        }
        else if (changes?.search)
        {
            this.currentPage = 1;
        }
    }

    load(): void
    {
        const type = this.type;

        this.loading = true;

        this.loadFailed = false;

        this.canPayChange.emit(false);

        this.cdr.detectChanges();

        this.service
            .getPartsPage(type)
            .subscribe
            ({
                next:
                    page =>
                    {
                        if (type !== this.type)
                        {
                            return;
                        }

                        this.loading = false;

                        this.page = page;

                        this.branches =
                            page.Branches.map
                            (
                                x =>
                                ({
                                    ...x,
                                    PayableText:formatMoney(x.Payable),
                                    ReimbursementText:formatMoney(x.Reimbursement),
                                    ServiceText:formatMoney(x.ServicePayable || 0),
                                    NetText:formatMoney(VatPaymentParts.netOf(x.Payable, x.Reimbursement, x.ServicePayable)),
                                    PayText:
                                        x.Payable <= 0 && !((x.ServicePayable || 0) > 0)
                                            ? 'Nothing payable'
                                            : x.CanPay
                                                ? (page.BranchName || 'This branch')
                                                : page.HeadOfficeExists
                                                    ? 'Head Office'
                                                    : x.BranchName
                                })
                            );

                        this.entries =
                            page.Entries.map
                            (
                                x =>
                                ({
                                    ...x,
                                    DateText:this.dateText(x.VoucherDate),
                                    DebitText:x.Debit ? formatMoney(x.Debit) : '',
                                    CreditText:x.Credit ? formatMoney(x.Credit) : ''
                                })
                            );

                        this.challans =
                            page.Challans.map
                            (
                                x =>
                                ({
                                    ...x,
                                    DateText:this.dateText(x.ChallanDate),
                                    PayableText:formatMoney(x.VatPayable),
                                    AdjustmentText:formatMoney(x.Adjustment),
                                    PaidText:formatMoney(x.PaidAmount),
                                    ModeText:x.PayMode + (x.BankReference ? ` · ${x.BankReference}` : ''),
                                    VoucherText:[x.PaymentVoucherNo, x.JournalVoucherNo].filter(v => !!v).join(' + ') || '-',
                                    CopyText:x.HasCopy ? 'Yes' : '-',
                                    PvText:x.PaymentVoucherNo || x.JournalVoucherNo || '-',
                                    JvText:x.PaymentVoucherNo ? (x.JournalVoucherNo || '') : '',
                                    CopyNote:x.HasCopy ? 'Copy attached' : 'Copy missing',
                                    ChallanShow:x.ChallanNo ? x.ChallanNo : x.Status === 'Paid' ? 'Challan Pending' : '-',
                                    StatusText:x.Status
                                })
                            );

                        this.canPayChange.emit(this.canOpenPay);

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        if (type !== this.type)
                        {
                            return;
                        }

                        this.canPayChange.emit(false);

                        this.loading = false;

                        this.loadFailed = true;

                        this.page = null;

                        this.branches = [];

                        this.entries = [];

                        this.challans = [];

                        this.cdr.detectChanges();

                        this.toast.error('Load Failed', this.errorText(error, 'The VAT payments could not be loaded.'));
                    }
            });
    }


    //===========================================================
    // List
    //===========================================================

    //===========================================================
    // Postings under the branch row (owner 2026-12-15) : every
    // posting on the VAT Payable and VAT Reimbursement ledgers of
    // the branch, in the month / date range picked
    //===========================================================

    openBranchId: number | null = null;

    onCellClick(event: { field:string; row:any }): void
    {
        if (this.selectedTab === 'Branches' && event.field === 'BranchName')
        {
            this.openBranchId = this.openBranchId === event.row.BranchId ? null : event.row.BranchId;

            this.cdr.detectChanges();
        }
    }

    private branchCache: { key:string; data:any } = { key:'', data:null };

    get branchDetail(): any
    {
        const key = `${this.openBranchId}|${this.entries.length}|${this.fromDate}|${this.toDate}`;

        if (this.branchCache.key !== key)
        {
            const name = this.branches.find(x => x.BranchId === this.openBranchId)?.BranchName ?? '';

            const lines = this.entries.filter(x => x.BranchName === name && this.inRange(x.VoucherDate));

            this.branchCache =
            {
                key,
                data:
                {
                    lines,
                    debit:formatMoney(roundMoney(lines.reduce((sum, x) => sum + (x.Debit || 0), 0))),
                    credit:formatMoney(roundMoney(lines.reduce((sum, x) => sum + (x.Credit || 0), 0)))
                }
            };
        }

        return this.branchCache.data;
    }

    get columns(): ListTableColumn[]
    {
        return this.selectedTab === 'Branches'
            ? (this.withService ? this.branchColumnsService : this.branchColumns)
            : this.selectedTab === 'Postings'
                ? this.entryColumns
                : this.challanColumns;
    }

    get rows(): any[]
    {
        const all: any[] =
            this.selectedTab === 'Branches'
                ? this.shownBranches
                : this.selectedTab === 'Postings'
                    ? this.entries.filter(x => this.inRange(x.VoucherDate))
                    : this.challans.filter(x => this.inRange(x.ChallanDate));

        const find = (this.search ?? '').trim().toLowerCase();

        if (!find)
        {
            return all;
        }

        return all.filter(
            row =>
                Object.values(row)
                    .some(value => typeof value === 'string' && value.toLowerCase().includes(find)));
    }

    get totalRecords(): number
    {
        return this.rows.length;
    }

    get pagedRows(): any[]
    {
        const start = (this.currentPage - 1) * this.pageSize;

        return this.rows.slice(start, start + this.pageSize);
    }

    get emptyTitle(): string
    {
        return this.selectedTab === 'Branches'
            ? 'No VAT payable'
            : this.selectedTab === 'Postings'
                ? 'No postings yet'
                : 'No VAT payments yet';
    }

    get emptySubtitle(): string
    {
        return this.selectedTab === 'Branches'
            ? `The VAT on the value addition of ${this.typeName} sales (counter sale and workshop bill) appears here by branch`
            : this.selectedTab === 'Postings'
                ? 'Every posting on the VAT Payable and VAT Reimbursement ledgers appears here'
                : 'Challans paid by Pay VAT appear here';
    }

    onTabChange(value: string): void
    {
        this.selectedTab = (['Branches', 'Challans'].includes(value) ? value : 'Branches') as TabId;
        this.openBranchId = null;

        this.currentPage = 1;

        this.cdr.detectChanges();
    }

    onPageChange(page: number): void
    {
        this.currentPage = page;
    }

    onPageSizeChange(size: number): void
    {
        this.pageSize = size;

        this.currentPage = 1;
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

    fromDate = '';

    toDate = '';

    private applyRange(): void
    {
        this.fromDate = VatPaymentParts.rangeIso(this.rangeFrom);
        this.toDate = VatPaymentParts.rangeIso(this.rangeTo);

        this.currentPage = 1;

        this.canPayChange.emit(this.canOpenPay);

        this.cdr.detectChanges();
    }

    get ranged(): boolean
    {
        return !!this.fromDate || !!this.toDate;
    }

    private inRange(date: string): boolean
    {
        const day = String(date ?? '').substring(0, 10);

        return (!this.fromDate || day >= this.fromDate) && (!this.toDate || day <= this.toDate);
    }

    // Payable by Branch : with a month / range, the VAT of that
    // period (the postings of the VAT Payable ledger in it), never
    // more than the open balance of the branch
    get shownBranches(): BranchRow[]
    {
        if (!this.ranged)
        {
            return this.branches;
        }

        return this.branches.map(
            x =>
            {
                const net =
                    this.entries
                        .filter(e => e.Ledger === 'Payable' && e.BranchName === x.BranchName && this.inRange(e.VoucherDate))
                        .reduce((sum, e) => sum + (e.Credit || 0) - (e.Debit || 0), 0);

                const payable = Math.max(0, Math.min(roundMoney(net), Math.max(0, x.Payable)));

                // the service charges of the period, the same way
                const serviceNet =
                    this.entries
                        .filter(e => e.Ledger === 'Service' && e.BranchName === x.BranchName && this.inRange(e.VoucherDate))
                        .reduce((sum, e) => sum + (e.Credit || 0) - (e.Debit || 0), 0);

                const service = Math.max(0, Math.min(roundMoney(serviceNet), Math.max(0, x.ServicePayable || 0)));

                return {
                    ...x,
                    Payable:payable,
                    PayableText:formatMoney(payable),
                    ServicePayable:service,
                    ServiceText:formatMoney(service),
                    NetText:formatMoney(VatPaymentParts.netOf(payable, x.Reimbursement, service)),
                    PayText:payable <= 0 && service <= 0 ? 'Nothing payable' : x.PayText
                };
            });
    }

    get totalPayable(): number
    {
        return roundMoney(this.shownBranches.reduce((sum, x) => sum + Math.max(0, x.Payable) + Math.max(0, x.ServicePayable || 0), 0));
    }

    get totalReimbursement(): number
    {
        return roundMoney(this.branches.reduce((sum, x) => sum + Math.max(0, x.Reimbursement), 0));
    }

    // The line under the list, as on the Motor Bikes tab
    private summaryCache: { key:string; items:SummaryLineItem[] } =
        { key:'', items:[] };

    get summaryItems(): SummaryLineItem[]
    {
        const owing = this.branches.filter(x => x.Payable > 0 || (x.ServicePayable || 0) > 0);

        const live = this.challans.filter(x => x.Status === 'Paid');

        const v: string[] =
        [
            String(owing.length),
            `${owing.length} · ${this.money(this.totalPayable)}`,
            `${live.length} · ${this.money(live.reduce((s, x) => s + x.PaidAmount, 0))}`,
            this.money(live.reduce((s, x) => s + x.Adjustment, 0)),
            this.money(this.totalReimbursement)
        ];

        const key = v.join('|');

        if (this.summaryCache.key !== key)
        {
            this.summaryCache =
            {
                key,
                items:
                [
                    { label:'Branches with VAT payable', value:v[0] },
                    { label:'Pending', value:v[1], tone:'bad' },
                    { label:'Paid', value:v[2], tone:'ok' },
                    { label:'Adjusted from reimbursement', value:v[3], share:false, icon:'fas fa-right-left' },
                    { label:'Reimbursement balance', value:v[4], share:false, icon:'fas fa-scale-balanced' }
                ]
            };
        }

        return this.summaryCache.items;
    }

    get payableBranches(): BranchRow[]
    {
        return this.shownBranches.filter(x => x.CanPay && (x.Payable > 0 || (x.ServicePayable || 0) > 0));
    }

    get payTitle(): string
    {
        if (this.page?.PayNote)
        {
            return this.page.PayNote;
        }

        if (!this.page?.PayableLedgerCode)
        {
            return 'Posting Setup : the VAT Payable ledger is not chosen.';
        }

        return this.payableBranches.length
            ? 'Pay the VAT payable of the branches by one challan'
            : 'Nothing is payable now.';
    }

    get canOpenPay(): boolean
    {
        return !this.loading
            && !!this.page
            && !this.page.PayNote
            && !!this.page.PayableLedgerCode
            && this.payableBranches.length > 0;
    }

    onRowAction(event: ListTableRowActionEvent): void
    {
        const row = event.row as ChallanRow;

        switch (event.key)
        {
            case 'view':
                this.openView(row);
                break;

            case 'challan':
                this.openChallanEntry(row);
                break;

            case 'upload':
                this.copyRow = row;
                this.copyInput?.nativeElement.click();
                break;

            case 'download':
                if (!openPortalDocument('challan', row.PublicId))
                {
                    this.toast.info('Pop-up Blocked', 'Allow pop-ups for this site to open the challan copy.');
                }
                break;

            case 'cancel':
                this.cancelRow = row;
                this.cancelText = '';
                this.cancelError = '';
                this.cdr.detectChanges();
                break;

            case 'history':
                this.showHistory(row);
                break;
        }
    }


    //===========================================================
    // Challan copy
    //===========================================================

    private copyRow: ChallanRow | null = null;

    onCopyPicked(event: Event): void
    {
        const input = event.target as HTMLInputElement;

        const file = input?.files?.[0];

        const row = this.copyRow;

        this.copyRow = null;

        if (input)
        {
            input.value = '';
        }

        if (!row || !file)
        {
            return;
        }

        const name = file.name.toLowerCase();

        if (!COPY_TYPES.some(ext => name.endsWith(ext)))
        {
            this.toast.error('Challan Copy', 'The challan copy must be a PDF, JPG or PNG file.');
            return;
        }

        if (file.size > MAX_COPY_BYTES)
        {
            this.toast.error('Challan Copy', 'The challan copy can be at most 10 MB.');
            return;
        }

        this.progress
            .run<any>(
                'Saving Challan Copy',
                `Please wait while the challan copy of ${row.PaymentNo} is saved...`,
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

    // the VAT Challan pop-up saved something : close it and reload
    onChallanChanged(): void
    {
        this.challanRow = null;

        this.load();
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

    closeCancel(): void
    {
        if (this.progress.busy)
        {
            return;
        }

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

        const reason = this.cancelText.trim();

        if (reason.length < 5)
        {
            this.cancelError = 'Write the reason (5+ characters).';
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
                        this.toast.success('VAT Payment Cancelled', `${row.PaymentNo} cancelled (${row.VoucherText}); the VAT is payable again.`);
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
    // Pay VAT
    //===========================================================

    private payOpened = false;

    get payOpen(): boolean
    {
        return this.payOpened;
    }

    set payOpen(value: boolean)
    {
        if (this.payOpened === value)
        {
            return;
        }

        this.payOpened = value;

        if (!value)
        {
            this.viewRow = null;
        }

        this.payOpenChange.emit(value);
    }

    payLines: PayLine[] = [];

    challanNo = '';

    challanDate: Date = new Date();

    payMode = '';

    payLedgerCode = '';

    payReference = '';

    payError = '';

    // the latest Challan Date the picker offers
    today: Date = new Date();

    private ledgers: VoucherLedger[] = [];

    private ledgersLoaded = false;

    readonly modeItems =
    [
        { label:'Cash', value:'Cash' },
        { label:'Bank', value:'Bank' }
    ];

    ledgerItems: { label:string; value:string }[] = [];

    //===========================================================
    // View (owner 2026-12-15) : a saved payment on the Pay VAT
    // page, read only - nothing can be typed, added or saved
    //===========================================================

    viewRow: ChallanRow | null = null;

    private openView(row: ChallanRow): void
    {
        const lines = row.BranchLines ?? [];

        this.payLines =
            lines.map
            (
                x =>
                ({
                    BranchId:x.BranchId,
                    BranchName:x.BranchName,
                    // (a saved payment : the parts part and the
                    // service charges part of what it settled)
                    Payable:roundMoney(x.VatPayable - (x.ServiceAmount || 0)),
                    Reimbursement:x.Adjustment,
                    PayText:x.PaidAmount - (x.ServiceAmount || 0) > 0 ? String(roundMoney(x.PaidAmount - (x.ServiceAmount || 0))) : '',
                    AdjustText:x.Adjustment > 0 ? String(x.Adjustment) : '',
                    Service:x.ServiceAmount || 0,
                    ServiceText:(x.ServiceAmount || 0) > 0 ? String(x.ServiceAmount) : ''
                })
            );

        const [y, m, d] = String(row.ChallanDate ?? '').substring(0, 10).split('-').map(Number);

        this.challanNo = row.ChallanNo ?? '';
        this.challanDate = y ? new Date(y, (m || 1) - 1, d || 1) : new Date();
        this.today = new Date();
        this.payMode = '';
        this.payLedgerCode = '';
        this.payReference = '';

        this.deskRows =
            row.PaidAmount > 0
                ? [{ Mode:row.PayMode === 'Cash' ? 'Cash' : 'Bank', LedgerCode:'', LedgerName:row.PayLedgerName, Amount:row.PaidAmount, TransactionRef:row.BankReference ?? '' }]
                : [];

        this.deskAmountText = '';
        this.deskAmountTyped = true;
        this.payError = '';
        this.nextPaymentNo = row.PaymentNo;
        this.viewRow = row;
        this.payOpen = true;

        this.cdr.detectChanges();
    }

    openPay(): void
    {
        if (!this.canOpenPay)
        {
            this.toast.info('Pay VAT', this.payTitle);
            return;
        }

        this.payLines =
            this.payableBranches.map
            (
                x =>
                ({
                    BranchId:x.BranchId,
                    BranchName:x.BranchName,
                    Payable:Math.max(0, x.Payable),
                    Reimbursement:Math.max(0, x.Reimbursement),
                    PayText:'',
                    AdjustText:'',
                    Service:Math.max(0, x.ServicePayable || 0),
                    ServiceText:''
                })
            );

        this.challanNo = '';

        this.challanDate = new Date();

        this.today = new Date();

        this.payMode = '';

        this.payLedgerCode = '';

        this.payReference = '';

        this.deskRows = [];

        this.deskAmountText = '';

        this.deskAmountTyped = false;

        this.payError = '';

        this.payOpen = true;

        this.nextPaymentNo = '';

        this.loadNextNo(VatPaymentParts.isoOf(this.challanDate));

        this.loadLedgers();

        this.cdr.detectChanges();
    }

    closePay(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.payOpen = false;

        this.cdr.detectChanges();
    }

    private loadLedgers(): void
    {
        if (this.ledgersLoaded)
        {
            this.buildLedgerItems();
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
                        this.buildLedgerItems();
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

    // Cash : the paying branch's own; Bank : not kept for another branch
    private buildLedgerItems(): void
    {
        const type = this.payMode;

        const branch = (this.page?.BranchName ?? '').trim().toUpperCase();

        this.ledgerItems =
            !type
                ? []
                : this.ledgers
                    .filter(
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
                        })
                    .sort((a, b) => a.LedgerName.localeCompare(b.LedgerName))
                    .map(ledger => ({ label:ledger.LedgerName, value:ledger.LedgerCode }));

        if (this.ledgerItems.length === 1)
        {
            this.payLedgerCode = this.ledgerItems[0].value;
        }
        else if (!this.ledgerItems.some(item => item.value === this.payLedgerCode))
        {
            this.payLedgerCode = '';
        }
    }

    get ledgerPlaceholder(): string
    {
        if (!this.ledgersLoaded)
        {
            return 'Loading accounts...';
        }

        if (!this.payMode)
        {
            return 'Select mode first';
        }

        return this.ledgerItems.length
            ? 'Select account'
            : `No ${this.payMode} payment account for ${this.page?.BranchName || 'this branch'}`;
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
        this.loadNextNo(VatPaymentParts.isoOf(this.challanDate));

        this.payError = '';
    }

    //===========================================================
    // Payment Desk (owner 2026-12-15, the Motor Bikes design) :
    // the amount to pay is put on the desk in one or more lines
    // (one mode a payment), each line a credit of the Payment
    // Voucher. The lines show on the Vouchers rows.
    //===========================================================

    deskRows: { Mode:'Cash' | 'Bank'; LedgerCode:string; LedgerName:string; Amount:number; TransactionRef:string }[] = [];

    deskAmountText = '';

    private deskAmountTyped = false;

    get deskTotal(): number
    {
        return roundMoney(this.deskRows.reduce((sum, x) => sum + x.Amount, 0));
    }

    get deskRemaining(): number
    {
        return roundMoney(this.payTotal - this.deskTotal);
    }

    // the Amount box : what is left, until something is typed
    get deskAmountShown(): string
    {
        if (this.deskAmountTyped)
        {
            return this.deskAmountText;
        }

        return this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';
    }

    onDeskAmount(value: string | number): void
    {
        this.deskAmountText = String(value ?? '');

        this.deskAmountTyped = true;

        this.payError = '';
    }

    addDeskRow(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        const amount = this.amountOf(this.deskAmountShown);

        let issue = '';

        if (this.payTotal <= 0)
        {
            issue = 'Type the amount to Pay against a branch first.';
        }
        else if (!this.payMode)
        {
            issue = 'Select the payment mode (Cash or Bank).';
        }
        else if (this.deskRows.length > 0 && this.deskRows[0].Mode !== this.payMode)
        {
            issue = `One mode a payment : this one is by ${this.deskRows[0].Mode}.`;
        }
        else if (!this.payLedgerCode)
        {
            issue = 'Select the account the VAT is paid from.';
        }
        else if (amount <= 0)
        {
            issue = 'Type the amount.';
        }
        else if (amount > this.deskRemaining)
        {
            issue = `Only Tk ${this.money(Math.max(0, this.deskRemaining))} is left to pay.`;
        }

        if (issue)
        {
            this.payError = issue;
            this.cdr.detectChanges();
            return;
        }

        this.deskRows =
        [
            ...this.deskRows,
            {
                Mode:this.payMode === 'Cash' ? 'Cash' : 'Bank',
                LedgerCode:this.payLedgerCode,
                LedgerName:this.ledgerItems.find(x => x.value === this.payLedgerCode)?.label ?? '',
                Amount:amount,
                TransactionRef:this.payMode === 'Bank' ? this.payReference.trim() : ''
            }
        ];

        this.deskAmountText = '';
        this.deskAmountTyped = false;
        this.payReference = '';
        this.payError = '';

        this.cdr.detectChanges();
    }

    removeDeskRow(index: number): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.deskRows = this.deskRows.filter((_, i) => i !== index);

        this.deskAmountText = '';
        this.deskAmountTyped = false;
        this.payError = '';

        this.cdr.detectChanges();
    }

    // Adjust from VAT Reimbursement : the open balance of the branches
    get reimbursementOpen(): number
    {
        return roundMoney(this.payLines.reduce((sum, x) => sum + Math.max(0, x.Reimbursement), 0));
    }

    get adjustMax(): number
    {
        return this.payLines.reduce((sum, x) => sum + Math.floor(Math.max(0, Math.min(x.Reimbursement, x.Payable))), 0);
    }

    // every branch : adjust what its reimbursement allows (whole taka)
    useMaxAdjust(): void
    {
        this.payLines.forEach(
            x =>
            {
                const adjust = Math.floor(Math.max(0, Math.min(x.Reimbursement, x.Payable)));

                x.AdjustText = adjust > 0 ? String(adjust) : '';

                const room = Math.floor(Math.max(0, x.Payable - adjust));

                if (this.payOf(x) > room)
                {
                    x.PayText = room > 0 ? String(room) : '';
                }
            });

        this.payError = '';

        this.cdr.detectChanges();
    }

    noAdjust(): void
    {
        this.payLines.forEach(x => x.AdjustText = '');

        this.payError = '';

        this.cdr.detectChanges();
    }

    onModeChange(value: any): void
    {
        this.payMode = String(value ?? '');

        this.payError = '';

        this.buildLedgerItems();

        this.cdr.detectChanges();
    }

    onLedgerChange(value: any): void
    {
        this.payLedgerCode = String(value ?? '');

        this.payError = '';
    }

    onReference(value: string | number): void
    {
        this.payReference = String(value ?? '');
    }

    onPayText(line: PayLine, value: string | number): void
    {
        line.PayText = String(value ?? '');

        this.payError = '';
    }

    onAdjustText(line: PayLine, value: string | number): void
    {
        line.AdjustText = String(value ?? '');

        this.payError = '';
    }

    onServiceText(line: PayLine, value: string | number): void
    {
        line.ServiceText = String(value ?? '');

        this.payError = '';
    }

    // the VAT on service charges paid for the branch
    serviceOf(line: PayLine): number
    {
        return this.amountOf(line.ServiceText);
    }

    private amountOf(text: string): number
    {
        const value = roundMoney(parseMoney(text));

        return value > 0 ? value : 0;
    }

    payOf(line: PayLine): number
    {
        return this.amountOf(line.PayText);
    }

    adjustOf(line: PayLine): number
    {
        return this.amountOf(line.AdjustText);
    }

    // What stays payable in the branch after this challan
    leftOf(line: PayLine): number
    {
        return roundMoney(line.Payable - this.payOf(line) - this.adjustOf(line) + line.Service - this.serviceOf(line));
    }

    // Whole taka only : the paisa of a balance stays for the last challan
    fillLine(line: PayLine): void
    {
        const adjust = Math.floor(Math.min(line.Reimbursement, line.Payable));

        const pay = Math.floor(line.Payable - adjust);

        line.AdjustText = adjust > 0 ? String(adjust) : '';

        line.PayText = pay > 0 ? String(pay) : '';

        const service = Math.floor(line.Service);

        line.ServiceText = service > 0 ? String(service) : '';

        this.payError = '';

        this.cdr.detectChanges();
    }

    fillAll(): void
    {
        this.payLines.forEach(line => this.fillLine(line));
    }

    lineIssue(line: PayLine): string
    {
        if (this.viewRow)
        {
            return '';
        }

        const pay = parseMoney(line.PayText);

        const adjust = parseMoney(line.AdjustText);

        const service = parseMoney(line.ServiceText);

        if ((line.PayText.trim() && (isNaN(pay) || pay < 0))
            || (line.AdjustText.trim() && (isNaN(adjust) || adjust < 0))
            || (line.ServiceText.trim() && (isNaN(service) || service < 0)))
        {
            return '0 or more';
        }

        if (!Number.isInteger(this.payOf(line)) || !Number.isInteger(this.adjustOf(line)) || !Number.isInteger(this.serviceOf(line)))
        {
            return 'Whole taka only';
        }

        if (this.serviceOf(line) > line.Service)
        {
            return `Service charges at most ${this.money(line.Service)}`;
        }

        if (this.adjustOf(line) > line.Reimbursement)
        {
            return `Adjust at most ${this.money(line.Reimbursement)}`;
        }

        if (this.payOf(line) + this.adjustOf(line) > line.Payable)
        {
            return `At most ${this.money(line.Payable)}`;
        }

        return '';
    }

    // the money of the payment : parts + service charges
    get payTotal(): number
    {
        return roundMoney(this.payLines.reduce((sum, x) => sum + this.payOf(x) + this.serviceOf(x), 0));
    }

    get partsPayTotal(): number
    {
        return roundMoney(this.payLines.reduce((sum, x) => sum + this.payOf(x), 0));
    }

    get serviceTotal(): number
    {
        return roundMoney(this.payLines.reduce((sum, x) => sum + this.serviceOf(x), 0));
    }

    get adjustTotal(): number
    {
        return roundMoney(this.payLines.reduce((sum, x) => sum + this.adjustOf(x), 0));
    }

    // The vouchers the payment will post (shown on the page)
    get previewLines(): { ledger:string; note:string; debit:number; credit:number; desk?:number }[]
    {
        const lines: { ledger:string; note:string; debit:number; credit:number; desk?:number }[] = [];

        this.payLines.forEach(
            x =>
            {
                const settled = roundMoney(this.payOf(x) + this.adjustOf(x));

                if (settled > 0)
                {
                    lines.push({ ledger:`VAT Payable - ${this.typeName}`, note:x.BranchName, debit:settled, credit:0 });
                }

                const service = this.serviceOf(x);

                if (service > 0)
                {
                    lines.push({ ledger:this.page?.ServiceLedgerName || 'VAT Payable - Service Charges', note:x.BranchName, debit:service, credit:0 });
                }
            });

        this.payLines.forEach(
            x =>
            {
                const adjust = this.adjustOf(x);

                if (adjust > 0)
                {
                    lines.push({ ledger:`VAT Reimbursement - ${this.typeName}`, note:`${x.BranchName} · Adjustment (Journal Voucher)`, debit:0, credit:adjust });
                }
            });

        this.deskRows.forEach(
            (row, i) => lines.push({ ledger:row.LedgerName, note:`${row.Mode} (Payment Voucher)${row.TransactionRef ? ` · ${row.TransactionRef}` : ''}`, debit:0, credit:row.Amount, desk:i }));

        return lines;
    }

    get settledTotal(): number
    {
        return roundMoney(this.payTotal + this.adjustTotal);
    }

    get payIssue(): string
    {
        // the Challan No is optional : it comes after the money is
        // paid and is entered from the Challans tab (owner 2026-12-15)
        if (VatPaymentParts.isoOf(this.challanDate) > VatPaymentParts.isoOf(new Date()))
        {
            return 'Payment Date cannot be in the future.';
        }

        const bad = this.payLines.find(x => !!this.lineIssue(x));

        if (bad)
        {
            return `${bad.BranchName} : ${this.lineIssue(bad)}.`;
        }

        if (this.settledTotal <= 0)
        {
            return 'Type the amount to pay (or to adjust) against at least one branch.';
        }

        if (this.adjustTotal > 0 && !this.page?.ReimbursementLedgerCode)
        {
            return 'Posting Setup : the VAT Reimbursement ledger is not chosen.';
        }

        if (this.partsPayTotal + this.adjustTotal > 0 && !this.page?.PayableLedgerCode)
        {
            return 'Posting Setup : the VAT Payable ledger is not chosen.';
        }

        if (this.deskRemaining > 0)
        {
            return `${this.money(this.deskRemaining)} left to pay on the Payment Desk (Cash or Bank) : press Add.`;
        }

        if (this.deskRemaining < 0)
        {
            return `The Payment Desk has ${this.money(-this.deskRemaining)} more than the amount to pay : remove a payment.`;
        }

        return '';
    }

    pay(): void
    {
        const issue = this.payIssue;

        if (issue)
        {
            this.payError = issue;
            this.cdr.detectChanges();
            return;
        }

        const lines = this.payLines.filter(x => this.payOf(x) + this.adjustOf(x) + this.serviceOf(x) > 0);

        const model: PayPartsVat =
        {
            ProductType:this.type,
            ChallanNo:this.challanNo.trim(),
            ChallanDate:VatPaymentParts.isoOf(this.challanDate),
            Narration:'',
            Rows:lines.map(x => ({ BranchId:x.BranchId, Pay:this.payOf(x), Adjust:this.adjustOf(x), ServicePay:this.serviceOf(x) })),
            Credits:this.payTotal > 0 ? this.deskRows.map(x => ({ ...x })) : []
        };

        this.progress
            .run<any>(
                'Paying VAT',
                `Please wait while the VAT payment (${lines.length} branch${lines.length === 1 ? '' : 'es'}, Tk ${this.money(this.settledTotal)}) is posted...`,
                'VAT paid.',
                this.service.payParts(model))
            .subscribe
            ({
                next:
                    (result: any) =>
                    {
                        this.payOpen = false;

                        const vouchers =
                            [result?.PaymentVoucherNo, result?.JournalVoucherNo].filter((v: string) => !!v).join(' + ');

                        this.toast.success('VAT Paid', `${result?.PaymentNo ?? ''} : Tk ${this.money(result?.VatPayable ?? 0)} cleared (${vouchers}).`);

                        this.selectedTab = 'Challans';

                        this.currentPage = 1;

                        this.load();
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
    }
}
