//===============================================================
// Bookings - MB / SP / AC (Sales Operations > Booking Management;
// one component for the three pages : route data bookingType;
// NO Code Synchronization)
//
// MB : customer + model and colour. SP / AC : customer + items
// with quantity (item search by name / code / part number).
//
// Three tabs :
//   Bookings                 the bookings (status filter : Open /
//                            Expired / Converted / Cancelled).
//                            New Booking : customer, model +
//                            colour, the first advance on the
//                            Payment Desk (one Receipt Voucher to
//                            the customer's own ledger).
//                            Row actions : Collect more, Edit,
//                            Cancel ("Cancel Booking"), Delete
//                            (open booking entered by mistake :
//                            its receipts are cancelled).
//                            Command center : Add, Refresh,
//                            Restore (latest deleted, receipts
//                            posted again) | History (the page).
//   Collections              every advance collected (Receipt
//                            Voucher per row).
//   Cancellations & Refunds  the cancelled bookings : forfeit
//                            (Journal Voucher, income) and the
//                            amount left on the customer's ledger
//                            to refund by Payment Voucher.
// The Sales Invoice - MB takes an open booking : its advance is
// paid already; posting converts the booking.
//===============================================================


//===============================================================
// Imports
//===============================================================

import { plainBikeName } from '../../../../../../shared/print/customer-name';

import
{
    ChangeDetectorRef,
    Component,
    OnInit,
    ViewChild,
    inject
}
from '@angular/core';

import
{
    switchMap
}
from 'rxjs';

import
{
    ProductShelfComponent
}
from '../../../../../procurement/shared/product-shelf/product-shelf';

import
{
    ShelfOptions,
    ShelfPick,
    ShelfProduct
}
from '../../../../../procurement/shared/product-shelf/product-shelf.model';

import
{
    DocumentTermsComponent
}
from '../../../../../../shared/components/utilities/document-terms/document-terms';

import
{
    OrbitLoaderComponent
}
from '../../../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    MODULE_KEYS,
    ModuleSwitchService
}
from '../../../../../../core/shell/module-switch.service';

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

// Bike sale customer check (2026-11-24) : Inbound + Form-17 details
import
{
    BikeSaleCustomerService
}
from '../../../../../settings/client-settings/services/bike-sale-customer.service';

import
{
    Booking,
    BookingCollection,
    BookingCategory,
    BookingCustomer,
    BookingCustomerCard,
    BookingLine,
    BookingModel,
    BookingProduct,
    BookingSwitches,
    BookingType
}
from '../../../models/bookings.model';

import
{
    BookingsService
}
from '../../../services/bookings.service';

import
{
    BOOKING_SLIP_DOC_KEY,
    bookingPrintKey
}
from '../../../print/booking-slip.print';

import
{
    BOOKING_LIST_DOC_KEY,
    bookingListPrintKey,
    saveBookingListPrintRequest
}
from '../../../print/booking-list.print';

import
{
    PaymentDeskComponent
}
from '../../../../../../shared/components/accounting/payment-desk/payment-desk';

import
{
    AccountingLookupService
}
from '../../../../../../shared/components/accounting/accounting-lookup.service';

import
{
    VoucherLedger,
    VoucherDebitLine,
    PaymentMode,
    VOUCHER_MODES,
    emptyDebitLine,
    needsDetails,
    isDebitRowReady,
    debitDetailIssue,
    roundMoney,
    formatMoney,
    parseMoney
}
from '../../../../../../shared/components/accounting/accounting.models';

import
{
    VoucherSwitchesService,
    VOUCHER_SWITCH,
    switchOn
}
from '../../../../../../shared/components/accounting/voucher-switches';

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
    ControlTabsComponent,
    ControlTab
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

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
    SummaryLineComponent,
    SummaryLineItem
}
from '../../../../../../shared/components/layout/summary-line/summary-line';

import
{
    TextboxComponent
}
from '../../../../../../shared/components/controls/textbox/textbox';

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
    DatepickerComponent
}
from '../../../../../../shared/components/controls/datepicker/datepicker';


//===============================================================
// Rows with display texts
//===============================================================

type BookingRow =
    Booking
    &
    {
        DateText:string;
        AdvanceText:string;
        ValidText:string;
        StatusText:string;
        InvoiceText:string;
        ForfeitText:string;
        RefundText:string;
        CancelledText:string;
    };

type CollectionRow =
    BookingCollection
    &
    {
        DateText:string;
        AmountText:string;
    };

type TabId =
    'bookings' | 'collections' | 'cancellations';

// Money ledger type of each Payment Desk mode
const MODE_LEDGER_TYPES:
    Record<string, string> =
{
    Cash:'Cash',
    Bank:'Bank',
    Check:'Bank',
    MFS:'MFS',
    POS:'POS',
    EMI:'EMI'
};

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];


//===============================================================
// Component
//===============================================================

@Component(
{
    selector:'bookings-list',

    standalone:true,

    imports:
    [
        SummaryLineComponent,
        CommonModule,
        DocumentTermsComponent,
        OrbitLoaderComponent,
        PageHeaderComponent,
        PageToolbarComponent,
        ControlTabsComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        PageCanvasComponent,
        ListTableComponent,
        PaginationComponent,
        HistoryDrawerComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent,
        TextboxComponent,
        DropdownComponent,
        SearchDropdownComponent,
        DatepickerComponent,
        PaymentDeskComponent,
        DateRangeComponent,
        ProductShelfComponent
    ],

    templateUrl:'./bookings-list.html',

    styleUrl:'./bookings-list.css'
})

export class BookingsList
    implements OnInit
{
    private readonly moduleSwitch =
        inject(ModuleSwitchService);

    // Membership Management on for this company
    get membershipOn():
        boolean
    {
        return this.moduleSwitch.isOn(MODULE_KEYS.membership);
    }

    private readonly service =
        inject(BookingsService);

    // Terms & Conditions buttons (2026-11-21) : the lines the
    // booking slip prints. New Booking and Edit have one each; the
    // choice is saved right after the booking.
    @ViewChild('newTerms')
    newTerms?:
        DocumentTermsComponent;

    @ViewChild('editTerms')
    editTerms?:
        DocumentTermsComponent;

    // BKMB / BKSP / BKAC
    get termsOperation(): string
    {
        return `BK${this.type}`;
    }

    // The booking is saved even when its terms choice is not (the
    // slip then prints the full set)
    private async saveTerms(terms: DocumentTermsComponent | undefined, publicId: string): Promise<void>
    {
        const saved =
            await (terms?.saveFor(publicId) ?? Promise.resolve(true));

        if (!saved)
        {
            this.toast.warning(
                'Terms & Conditions',
                'The booking is saved, but its terms choice could not be saved : the slip prints the full set. Edit the booking and choose again.');
        }
    }

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    // Full pages (2026-11-22) : '' = the list; 'add' = New Booking;
    // 'edit' = Edit of the booking in the address. The same payment
    // desk and edit form as before, shown as a page (not a pop-up).
    // 'view' (owner 2026-11-27) = the booking in the address, read
    // only. Add, Edit and View share one layout
    readonly formMode: '' | 'add' | 'edit' | 'view' =
        ((((this.route.snapshot as any).data ?? {})['bookingForm'] as 'add' | 'edit' | 'view') || '');

    get isRecordView(): boolean
    {
        return this.formMode === 'view';
    }

    // The collections of the booking shown on Edit / View
    get recordCollections(): CollectionRow[]
    {
        const id = this.editRow?.BookingId ?? 0;

        return this.collectionRows.filter(x => x.BookingId === id);
    }

    private readonly formId =
        String(this.route.snapshot.paramMap.get('id') ?? '');

    get headerTitle(): string
    {
        return this.formMode === 'add'
            ? `Add ${this.pageTitle}`
            : this.formMode === 'edit'
                ? `Update ${this.pageTitle}${this.editRow ? ' ' + this.editRow.BookingNo : ''}`
                : this.formMode === 'view'
                    ? `View ${this.pageTitle}${this.editRow ? ' ' + this.editRow.BookingNo : ''}`
                    : this.pageTitle;
    }

    get headerSubtitle(): string
    {
        return this.formMode === 'add'
            ? 'New booking : the customer, what is booked and the advance'
            : this.formMode === 'edit'
                ? 'Open booking : what is booked, expected date and notes'
                : this.formMode === 'view'
                    ? 'The booking, its advance and where it stands (read only)'
                    : this.pageSubtitle;
    }

    // Clear (page header) : New Booking starts again; Edit goes
    // back to what is saved
    clearForm(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        if (this.formMode === 'add')
        {
            this.openNew();

            return;
        }

        if (this.formMode === 'edit' && this.editRow)
        {
            this.openEdit(this.editRow);
        }
    }

    goToList(): void
    {
        void this.router.navigate([this.formMode === 'add' ? '../list' : '../../list'], { relativeTo:this.route });
    }

    // After the page is loaded : the form of the address opens
    private openRouteForm(): void
    {
        if (this.formMode === 'add')
        {
            if (!this.deskOpen)
            {
                this.openNew();

                this.applyBookMore();
            }

            return;
        }

        if ((this.formMode !== 'edit' && this.formMode !== 'view') || this.editRow)
        {
            return;
        }

        const row =
            this.bookingRows.find(x => String(x.PublicId).toLowerCase() === this.formId.toLowerCase());

        if (!row)
        {
            this.toast.error('Booking', 'The booking was not found.');

            this.goToList();

            return;
        }

        // View : any booking, whatever its state
        if (this.formMode === 'edit' && row.Status !== 'Open')
        {
            this.toast.warning('Edit Not Allowed', `${row.BookingNo} is ${row.StatusText}. Only an open booking can be edited.`);

            this.goToList();

            return;
        }

        this.openEdit(row);
    }

    // MB / SP / AC (route data; one page each)
    readonly type: BookingType =
        ((((inject(ActivatedRoute).snapshot as any).data ?? {})['bookingType'] as BookingType) || 'MB');

    readonly isBikes =
        this.type === 'MB';

    readonly pageTitle =
        `Bookings - ${this.type}`;

    readonly pageSubtitle =
        this.type === 'MB'
            ? 'Motor bike bookings : advance, conversion to sale, cancellation'
            : this.type === 'SP'
                ? 'Spare parts / lubricant bookings : items, advance, conversion to sale, cancellation'
                : 'Accessories bookings : items, advance, conversion to sale, cancellation';

    // Column / field label of what is booked
    readonly itemLabel =
        this.isBikes ? 'Model' : 'Items';

    private readonly toast =
        inject(ToastService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly bikeSaleCustomers =
        inject(BikeSaleCustomerService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly lookup =
        inject(AccountingLookupService);

    private readonly voucherSwitches =
        inject(VoucherSwitchesService);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );


    //===========================================================
    // Page data
    //===========================================================

    loading = false;

    loadFailed = false;

    today = '';

    branchId = 0;

    branchName = '';

    canCancel = false;

    switches: BookingSwitches =
        { MinimumAmount:null, ValidityDays:null, RefundOnCancel:true, ForfeitPercent:0 };

    bookingRows: BookingRow[] = [];

    collectionRows: CollectionRow[] = [];

    models: BookingModel[] = [];

    modelItems: { label:string; value:number }[] = [];

    branchItems: { label:string; value:number }[] = [{ label:'All Branches', value:0 }];

    branchFilter = 0;

    statusFilter = 'all';

    readonly statusItems =
    [
        { label:'All Bookings', value:'all' },
        { label:'Open', value:'Open' },
        { label:'Converted (sold)', value:'Converted' },
        { label:'Cancelled', value:'Cancelled' }
    ];

    tab: TabId = 'bookings';

    searchText = '';

    // Date range (owner 2026-12-01) : the list opens on the current
    // month; a search looks in all dates; open work always shows
    dateFrom: Date | null = currentMonthRange().from;

    dateTo: Date | null = currentMonthRange().to;

    filteredRows: any[] = [];

    pagedRows: any[] = [];

    currentPage = 1;

    pageSize = 10;

    tabs: ControlTab[] =
    [
        { id:'bookings', label:'Bookings' },
        { id:'collections', label:'Collections' },
        { id:'cancellations', label:'Cancellations & Refunds' }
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
        rowHeight:48,
        headerHeight:36,
        footerHeight:56
    };

    private readonly bookingColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'45px', align:'center' },
        { header:'Booking No', field:'BookingNo', subField:'DateText', width:'200px', align:'left', sortable:true },
        { header:'Customer', field:'CustomerName', subField:'CustomerPhone', width:'270px', align:'left', sortable:true },
        { header:this.itemLabel, field:'ModelName', width:'300px', align:'left', sortable:true },
        { header:'Advance', field:'AdvanceText', width:'110px', align:'right', sortable:true },
        { header:'Invoice', field:'InvoiceText', width:'190px', align:'left', sortable:true, priority:2 },
        { header:'Status', field:'StatusText', type:'status', width:'105px', align:'center', sortable:true },
        { header:'Actions', field:'actions', type:'actions', width:'215px', align:'center' }
    ];

    private readonly collectionColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'45px', align:'center' },
        { header:'Date', field:'DateText', width:'100px', align:'center', sortable:true },
        { header:'Booking No', field:'BookingNo', width:'200px', align:'left', sortable:true },
        { header:'Customer', field:'CustomerName', width:'200px', align:'left', sortable:true },
        { header:this.itemLabel, field:'ModelName', width:'220px', align:'left', sortable:true },
        { header:'Amount', field:'AmountText', width:'110px', align:'right', sortable:true },
        { header:'Receipt Voucher', field:'ReceiptVoucherNo', width:'190px', align:'left', sortable:true },
        { header:'Remarks', field:'Remarks', width:'200px', align:'left', priority:3 }
    ];

    private readonly cancellationColumns: ListTableColumn[] =
    [
        { header:'#', field:'serial', type:'serial', width:'45px', align:'center' },
        { header:'Booking No', field:'BookingNo', width:'200px', align:'left', sortable:true },
        { header:'Cancelled', field:'CancelledText', width:'100px', align:'center', sortable:true },
        { header:'Customer', field:'CustomerName', width:'190px', align:'left', sortable:true },
        { header:this.itemLabel, field:'ModelName', width:'190px', align:'left', sortable:true, priority:2 },
        { header:'Advance', field:'AdvanceText', width:'100px', align:'right', sortable:true },
        { header:'Forfeit', field:'ForfeitText', width:'100px', align:'right', sortable:true },
        { header:'To Refund', field:'RefundText', width:'100px', align:'right', sortable:true },
        { header:'Forfeit Voucher', field:'ForfeitVoucherNo', width:'180px', align:'left', priority:3 },
        { header:'Reason', field:'CancelReason', width:'220px', align:'left', priority:2 },
        { header:'Actions', field:'actions', type:'actions', width:'90px', align:'center' }
    ];

    get columns(): ListTableColumn[]
    {
        return this.tab === 'collections'
            ? this.collectionColumns
            : this.tab === 'cancellations'
                ? this.cancellationColumns
                : this.bookingColumns;
    }

    private readonly bookingActions: ListTableRowAction[] =
    [
        {
            key:'more',
            icon:'fas fa-plus',
            title:'Book more : a new booking for this customer (same model)',
            tone:'success',
            visible:(r: BookingRow) => r.Status === 'Open'
        },
        {
            key:'cancel',
            icon:'fas fa-ban',
            title:'Cancel the booking',
            tone:'danger',
            visible:(r: BookingRow) => r.Status === 'Open' && !r.HeldByInvoiceNo && this.canCancel
        },
        // the Booking Slip (A4), any status
        {
            key:'print',
            icon:'fas fa-print',
            title:'Print the booking slip',
            tone:'default'
        }
    ];

    private readonly noActions: ListTableRowAction[] = [];

    // History is on the command center (the page), not per row
    get rowActions(): ListTableRowAction[]
    {
        return this.tab === 'bookings'
            ? this.bookingActions
            : this.noActions;
    }

    // The list's own View / Edit / Delete (eye, pen, trash : last,
    // like every list page); page buttons (Collect, Cancel) first
    private readonly bookingTableActions =
        { view:true, edit:true, delete:true };

    private readonly viewOnlyActions =
        { view:true, edit:false, delete:false };

    private readonly noTableActions =
        { view:false, edit:false, delete:false };

    get tableActions(): { view:boolean; edit:boolean; delete:boolean }
    {
        return this.tab === 'bookings'
            ? this.bookingTableActions
            : this.tab === 'cancellations'
                ? this.viewOnlyActions
                : this.noTableActions;
    }

    // Edit (pen) : an open booking only
    onEdit(row: any): void
    {
        const booking = this.bookingRows.find(x => x.BookingId === Number(row?.BookingId));

        if (!booking)
        {
            return;
        }

        if (booking.Status !== 'Open')
        {
            this.toast.warning('Edit Not Allowed', `${booking.BookingNo} is ${booking.StatusText}. Only an open booking can be edited.`);

            return;
        }

        this.openEdit(booking);
    }

    // Delete (trash) : an open booking not on a sales invoice
    onDelete(row: any): void
    {
        const booking = this.bookingRows.find(x => x.BookingId === Number(row?.BookingId));

        if (!booking)
        {
            return;
        }

        if (booking.Status !== 'Open')
        {
            this.toast.warning('Delete Not Allowed', `${booking.BookingNo} is ${booking.StatusText}. Only an open booking can be deleted; use Cancel for a refund or forfeit.`);

            return;
        }

        if (booking.HeldByInvoiceNo)
        {
            this.toast.warning('Delete Not Allowed', `${booking.BookingNo} is on Sales Invoice ${booking.HeldByInvoiceNo} : remove it from the invoice first.`);

            return;
        }

        this.confirmDelete(booking);
    }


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

    private toDate(value: string): Date | null
    {
        if (!/^\d{4}-\d{2}-\d{2}/.test(value || ''))
        {
            return null;
        }

        return new Date(Number(value.substring(0, 4)), Number(value.substring(5, 7)) - 1, Number(value.substring(8, 10)));
    }

    private daysFromToday(days: number): Date
    {
        const base = this.toDate(this.today) ?? new Date();

        return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
    }

    get todayDate(): Date
    {
        return this.toDate(this.today) ?? new Date();
    }

    private isoDate(date: Date | null): string
    {
        if (!date || isNaN(date.getTime()))
        {
            return '';
        }

        const pad = (n: number) => String(n).padStart(2, '0');

        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message
            || (typeof e?.error === 'string' ? e.error : '')
            || fallback;
    }

    statusText(r: Booking): string
    {
        return r.Status === 'Open'
            ? (r.IsExpired ? 'Expired' : 'Open')
            : r.Status === 'Converted'
                ? 'Converted'
                : 'Cancelled';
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
            .getPage(this.type)
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.loading = false;

                        this.today = page.Today;
                        this.branchId = page.BranchId;
                        this.branchName = page.BranchName;
                        this.canCancel = page.CanCancel;
                        this.switches = page.Switches;
                        this.itemCategories = page.Categories ?? [];
                        this.itemSubCategories = page.SubCategories ?? [];
                        this.models = page.Models;

                        this.modelItems =
                            page.Models.map(m => ({ label:m.ProductName, value:m.MotorBikeId }));

                        this.bookingRows =
                            page.Bookings.map
                            (
                                b =>
                                ({
                                    ...b,

                                    // "Motor Bikes - " is not shown (owner 2026-12-03)
                                    ModelName:plainBikeName(b.ModelName),
                                    DateText:this.dateText(b.BookingDate),
                                    AdvanceText:formatMoney(b.AdvanceAmount),
                                    ValidText:b.ValidUntil ? this.dateText(b.ValidUntil) : '-',
                                    StatusText:this.statusText(b),
                                    InvoiceText:b.SalesInvoiceNo || (b.HeldByInvoiceNo ? `${b.HeldByInvoiceNo} (draft)` : '-'),
                                    ForfeitText:formatMoney(b.ForfeitAmount),
                                    RefundText:formatMoney(b.RefundAmount),
                                    CancelledText:this.dateText(b.CancelledDate)
                                })
                            );

                        this.collectionRows =
                            page.Collections.map
                            (
                                c =>
                                ({
                                    ...c,
                                    DateText:this.dateText(c.CollectionDate),
                                    AmountText:formatMoney(c.Amount)
                                })
                            );

                        const branches = new Map<number, string>();

                        this.bookingRows.forEach(x => branches.set(x.BranchId, x.BranchName || `Branch ${x.BranchId}`));

                        this.branchItems =
                        [
                            { label:'All Branches', value:0 },
                            ...Array.from(branches.entries())
                                .sort((a, b) => a[1].localeCompare(b[1]))
                                .map(([value, label]) => ({ label, value }))
                        ];

                        if (this.viewRow)
                        {
                            this.viewRow =
                                this.bookingRows.find(x => x.BookingId === this.viewRow!.BookingId) ?? null;
                        }

                        this.buildTabs();

                        this.applyFilters();

                        this.openRouteForm();
                    },

                error:
                    error =>
                    {
                        this.loading = false;

                        this.loadFailed = true;

                        this.applyFilters();

                        this.toast.error('Load Failed', this.errorText(error, 'The bookings could not be loaded.'));
                    }
            });
    }

    // Tab labels without counts (owner 2026-11-11)
    private buildTabs(): void
    {
        this.tabs =
        [
            { id:'bookings', label:'Bookings' },
            { id:'collections', label:'Collections' },
            { id:'cancellations', label:'Cancellations & Refunds' }
        ];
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
        const text =
            this.searchText.trim().toLowerCase();

        const matches =
            (values: any[]) =>
                !text
                ||
                values.some(v => String(v ?? '').toLowerCase().includes(text));

        const branch =
            (id: number) =>
                !this.branchFilter || id === this.branchFilter;

        // Date range : not while searching; an Open booking is open
        // work and shows whatever its date
        const range = { from:this.dateFrom, to:this.dateTo };

        const inRange =
            (day: any) =>
                !!text || inDateRange(String(day ?? ''), range);

        if (this.tab === 'collections')
        {
            this.filteredRows =
                this.collectionRows
                    .filter(x => branch(x.BranchId))
                    .filter(x => inRange(x.CollectionDate))
                    .filter(x => matches([x.BookingNo, x.CustomerName, x.ModelName, x.ReceiptVoucherNo, x.Remarks]));
        }
        else if (this.tab === 'cancellations')
        {
            this.filteredRows =
                this.bookingRows
                    .filter(x => x.Status === 'Cancelled' && branch(x.BranchId))
                    .filter(x => inRange(x.CancelledDate || x.BookingDate))
                    .filter(x => matches([x.BookingNo, x.CustomerName, x.CustomerPhone, x.ModelName, x.ForfeitVoucherNo, x.CancelReason]));
        }
        else
        {
            this.filteredRows =
                this.bookingRows
                    .filter(x => branch(x.BranchId))
                    .filter(x => this.statusFilter === 'all' || x.StatusText === this.statusFilter)
                    .filter(x => x.StatusText === 'Open' || inRange(x.BookingDate))
                    .filter(x => matches([x.BookingNo, x.CustomerName, x.CustomerPhone, x.CustomerCode, x.ModelName, x.SalesInvoiceNo, x.HeldByInvoiceNo]));
        }

        const pages =
            Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));

        if (this.currentPage > pages)
        {
            this.currentPage = pages;
        }

        this.paginate();
    }

    private paginate(): void
    {
        const start =
            (this.currentPage - 1) * this.pageSize;

        this.pagedRows =
            this.filteredRows.slice(start, start + this.pageSize);

        this.cdr.detectChanges();
    }

    onRangeChange(range: DateRange): void
    {
        this.dateFrom = range.from;
        this.dateTo = range.to;
        this.currentPage = 1;
        this.applyFilters();
    }

    onTabChange(tab: string): void
    {
        this.tab = (tab as TabId) || 'bookings';

        this.currentPage = 1;

        this.applyFilters();
    }

    onSearch(text: string): void
    {
        this.searchText = text ?? '';

        this.currentPage = 1;

        this.applyFilters();
    }

    onStatusChange(value: any): void
    {
        this.statusFilter = String(value || 'all');

        this.currentPage = 1;

        this.applyFilters();
    }

    onBranchChange(value: any): void
    {
        this.branchFilter = Number(value) || 0;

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
            DateText:this.tab === 'collections' ? 'CollectionDate' : 'BookingDate',
            AdvanceText:'AdvanceAmount',
            AmountText:'Amount',
            ValidText:'ValidUntil',
            ForfeitText:'ForfeitAmount',
            RefundText:'RefundAmount',
            CancelledText:'CancelledDate'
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

    onRowAction(event: ListTableRowActionEvent | { key:string; row:any }): void
    {
        const row = event.row as BookingRow;

        switch (event.key)
        {
            case 'collect':
                this.openCollect(row);
                break;

            case 'more':
                this.bookMore(row);
                break;

            case 'edit':
                this.openEdit(row);
                break;

            case 'cancel':
                this.openCancel(row);
                break;

            case 'delete':
                this.confirmDelete(row);
                break;

            case 'print':
                this.printSlip(row);
                break;
        }
    }

    // Booking Slip in a new tab :
    //   /print-viewer/bookings-<type>/<publicId>?doc=booking-slip
    printSlip(row: BookingRow): void
    {
        if (!row?.PublicId)
        {
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', bookingPrintKey(this.type), row.PublicId],
                    { queryParams:{ doc:BOOKING_SLIP_DOC_KEY } }
                )
            );

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print', 'The print tab was blocked by the browser. Allow pop-ups for this site and try again.');
        }
    }


    //===========================================================
    // Booking List (owner, 2026-11-29) : a period by booking date
    // (this calendar month by default), the status and branch the
    // list shows; printed by the Print Viewer in a new tab
    //===========================================================

    printOpen = false;

    printFrom: Date = new Date();

    printTo: Date = new Date();

    printError = '';

    openPrint(): void
    {
        const base = this.todayDate;

        this.printFrom = new Date(base.getFullYear(), base.getMonth(), 1);

        this.printTo = new Date(base.getFullYear(), base.getMonth() + 1, 0);

        this.printError = '';

        this.printOpen = true;
    }

    closePrint(): void
    {
        this.printOpen = false;
    }

    onPrintFrom(date: Date): void
    {
        this.printFrom = date ?? this.printFrom;

        this.printError = '';
    }

    onPrintTo(date: Date): void
    {
        this.printTo = date ?? this.printTo;

        this.printError = '';
    }

    get printStatusText(): string
    {
        return this.statusItems.find(x => x.value === this.statusFilter)?.label ?? 'All Bookings';
    }

    get printBranchText(): string
    {
        return this.branchItems.find(x => x.value === this.branchFilter)?.label ?? 'All Branches';
    }

    printList(): void
    {
        const from = this.isoDate(this.printFrom);

        const to = this.isoDate(this.printTo);

        if (!from || !to)
        {
            this.printError = 'Choose both dates.';

            return;
        }

        if (from > to)
        {
            this.printError = 'From cannot be after To.';

            return;
        }

        const token =
            saveBookingListPrintRequest(
                {
                    from,
                    to,
                    status:this.statusFilter,
                    branchId:this.branchFilter,
                    branchName:this.branchFilter ? this.printBranchText : ''
                }
            );

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', bookingListPrintKey(this.type), token],
                    { queryParams:{ doc:BOOKING_LIST_DOC_KEY, orient:'landscape' } }
                )
            );

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print', 'The print tab was blocked by the browser. Allow pop-ups for this site and try again.');

            return;
        }

        this.printOpen = false;
    }


    //===========================================================
    // Delete (soft) / Restore
    //===========================================================

    private confirmDelete(row: BookingRow): void
    {
        if (!row || this.progress.busy)
        {
            return;
        }

        this.confirmDialog.open
        (
            'Delete Booking',
            `Delete ${row.BookingNo} (${row.CustomerName}, advance ${formatMoney(row.AdvanceAmount)})? Its receipt vouchers are cancelled (reversed out of the ledgers). Restore brings it back with new receipts.`,
            (): void =>
            {
                setTimeout(() => this.deleteBooking(row));
            },
            'Delete',
            'Cancel',
            'danger'
        );
    }

    private deleteBooking(row: BookingRow): void
    {
        this.progress
            .run<any>(
                'Deleting Booking',
                `Please wait while ${row.BookingNo} is deleted and its receipts reversed...`,
                'Booking deleted.',
                this.service.delete(this.type, row.PublicId))
            .subscribe
            ({
                next:
                    (): void =>
                    {
                        if (this.viewRow?.BookingId === row.BookingId)
                        {
                            this.viewRow = null;
                        }

                        this.toast.success('Delete Successful', `${row.BookingNo} deleted; its receipts are reversed.`);

                        this.load();
                    },
                error:
                    (error: unknown): void =>
                    {
                        this.toast.error('Delete Failed', this.errorText(error, 'The booking could not be deleted.'));
                    }
            });
    }

    restore(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        this.confirmDialog.open
        (
            'Restore Booking',
            `Restore the most recently deleted booking of ${this.branchName || 'this branch'}? Its advance is received again with new receipt vouchers (dated today).`,
            (): void =>
            {
                setTimeout(() => this.restoreBooking());
            },
            'Restore',
            'Cancel',
            'primary'
        );
    }

    private restoreBooking(): void
    {
        this.progress
            .run<{ BookingNo:string }>(
                'Restoring Booking',
                'Please wait while the most recently deleted booking is restored...',
                'Booking restored.',
                this.service.restore(this.type))
            .subscribe
            ({
                next:
                    (saved): void =>
                    {
                        this.toast.success('Restore Successful', `${saved?.BookingNo || 'The booking'} restored; its receipts are posted again.`);

                        this.load();
                    },
                error:
                    (error: unknown): void =>
                    {
                        const status = (error as any)?.status;

                        if (status === 404)
                        {
                            this.toast.info('No Data to Restore', 'There is no deleted booking to restore in this branch.');

                            return;
                        }

                        this.toast.error('Restore Failed', this.errorText(error, 'The booking could not be restored.'));
                    }
            });
    }


    //===========================================================
    // View panel (right)
    //===========================================================

    viewRow: BookingRow | null = null;

    view(row: any): void
    {
        const booking =
            this.bookingRows.find(x => x.BookingId === Number(row?.BookingId)) ?? null;

        // the View page : the same layout as Add / Edit, read only
        // (owner 2026-11-27; the side panel is not used any more)
        if (booking && !this.formMode)
        {
            void this.router.navigate(['../view', booking.PublicId], { relativeTo:this.route });

            return;
        }

        this.viewRow = booking;

        this.cdr.detectChanges();
    }

    closeView(): void
    {
        this.viewRow = null;

        this.cdr.detectChanges();
    }

    countOf(status: string): number
    {
        return this.bookingRows
            .filter(x => !this.branchFilter || x.BranchId === this.branchFilter)
            .filter(x => x.StatusText === status)
            .length;
    }

    get openAdvance(): number
    {
        return roundMoney(
            this.bookingRows
                .filter(x => x.Status === 'Open' && (!this.branchFilter || x.BranchId === this.branchFilter))
                .reduce((sum, x) => sum + x.AdvanceAmount, 0));
    }

    sumOf(field: string): number
    {
        return roundMoney(this.filteredRows.reduce((sum, x: any) => sum + (Number(x[field]) || 0), 0));
    }

    //===========================================================
    // Summary line (the open tab), the same array while the
    // figures do not change (the summary line is OnPush)
    //===========================================================

    private summaryKey = '';

    private summaryCache: SummaryLineItem[] = [];

    get summaryLineItems(): SummaryLineItem[]
    {
        const n = (value: number): string => value.toLocaleString('en-US');

        let items: SummaryLineItem[];

        if (this.tab === 'collections')
        {
            items =
            [
                { label:'Collections', value:n(this.filteredRows.length), tone:'' },
                { label:'Amount', value:this.money(this.sumOf('Amount')), tone:'ok', share:false }
            ];
        }
        else if (this.tab === 'cancellations')
        {
            items =
            [
                { label:'Cancelled', value:n(this.filteredRows.length), tone:'' },
                { label:'Forfeited', value:this.money(this.sumOf('ForfeitAmount')), tone:'ok', share:false },
                { label:'To refund', value:this.money(this.sumOf('RefundAmount')), tone:'bad', share:false }
            ];
        }
        else
        {
            const open = this.countOf('Open'), converted = this.countOf('Converted');

            items =
            [
                { label:'Bookings', value:n(open + converted), tone:'' },
                { label:'Open', value:n(open), tone:'warn' },
                { label:'Converted', value:n(converted), tone:'ok' },
                { label:'Advance held', value:this.money(this.openAdvance), tone:'', icon:'fas fa-coins', share:false }
            ];
        }

        const key = JSON.stringify(items);

        if (key !== this.summaryKey)
        {
            this.summaryKey = key;
            this.summaryCache = items;
        }

        return this.summaryCache;
    }

    get summaryNoteText(): string
    {
        if (this.tab === 'cancellations')
        {
            return 'Refund by Payment Voucher from the customer\'s ledger';
        }

        const minimum = this.switches.MinimumAmount ? this.money(this.switches.MinimumAmount) : 'none';

        return `Minimum booking amount ${minimum}`;
    }

    get viewCollections(): CollectionRow[]
    {
        const id = this.viewRow?.BookingId ?? 0;

        return this.collectionRows.filter(x => x.BookingId === id);
    }


    //===========================================================
    // History
    //===========================================================

    historyOpened = false;

    historyTitle = '';

    historyItems: any[] = [];

    // The page's history (command center) : every booking of the type
    openHistory(): void
    {
        this.service
            .getPageHistory(this.type)
            .subscribe
            ({
                next:
                    (response: any[]) =>
                    {
                        this.historyTitle = `${this.pageTitle} · History`;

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
                    () => this.toast.error('History', 'The booking history could not be loaded.')
            });
    }

    closeHistory(): void
    {
        this.historyOpened = false;

        this.cdr.detectChanges();
    }


    //===========================================================
    // DESK : New Booking / Collect (Payment Desk modal)
    //===========================================================

    deskOpen = false;

    deskKind: 'new' | 'collect' = 'new';

    deskBooking: BookingRow | null = null;

    // New booking details
    newCustomer: BookingCustomer | null = null;

    // Full card of the picked customer (receivable, credit limit,
    // membership) : the Sales Invoice customer lookup
    customerCard: BookingCustomerCard | null = null;

    customerCardLoading = false;

    private customerCardSeq = 0;

    customerQuery = '';

    customerResults: BookingCustomer[] = [];

    customerSearching = false;

    private customerTimer: any = null;

    private customerSeq = 0;

    newModelId: number | null = null;

    newExpected: Date = new Date();

    newSalesPerson = '';

    newRemarks = '';

    // The amount to collect now (the desk rows must equal it)
    targetText = '';

    deskRows: VoucherDebitLine[] = [];

    deskInput: VoucherDebitLine[] = [];

    deskError = '';

    deskMode = '';

    deskLedgerCode = '';

    deskAmountText = '';

    deskModeItems: { label:string; value:string }[] = [];

    deskLedgerItems: { label:string; value:string }[] = [];

    private ledgers: VoucherLedger[] = [];

    ledgersLoaded = false;

    private multiMode = false;

    deskConfirmClose = false;

    private deskSnapshot = '[]';


    openNew(): void
    {
        // from the list : the New Booking page
        if (!this.formMode)
        {
            void this.router.navigate(['../add'], { relativeTo:this.route });

            return;
        }

        this.deskKind = 'new';
        this.deskBooking = null;
        this.newCustomer = null;
        this.resetCustomerCard();
        this.customerQuery = '';
        this.customerResults = [];
        this.newModelId = null;
        this.resetItems([]);
        this.newExpected = this.daysFromToday(7);
        this.newSalesPerson = '';
        this.newRemarks = '';
        // Starts at 0 (owner 2026-11-13) : the cashier types it; the
        // Minimum Booking Amount is still checked on save
        this.targetText = '';

        this.resetDesk();
    }

    // Book more (2026-11-22) : one booking = one payment, so more
    // advance is a new booking of the same customer. The New
    // Booking page opens with the customer and the model filled.
    private bookMore(row: BookingRow): void
    {
        if (!row?.PublicId)
        {
            return;
        }

        void this.router.navigate(['../add'], { relativeTo:this.route, queryParams:{ from:row.PublicId } });
    }

    private applyBookMore(): void
    {
        const from =
            String(this.route.snapshot.queryParamMap.get('from') ?? '');

        const row =
            from ? this.bookingRows.find(x => x.PublicId === from) : undefined;

        if (!row)
        {
            return;
        }

        this.pickCustomer(
            {
                CustomerId:row.CustomerId,
                CustomerCode:row.CustomerCode,
                CustomerName:row.CustomerName,
                Phone1:row.CustomerPhone,
                CustomerType:'',
                IsWalkIn:false
            });
    }

    // MB : the model of the customer's latest open booking (the
    // user can change it)
    private suggestModel(customerId: number): void
    {
        if (!this.isBikes || this.deskKind !== 'new')
        {
            return;
        }

        const last =
            this.bookingRows.find(x => x.CustomerId === customerId && x.Status === 'Open' && x.MotorBikeId > 0);

        if (last && this.modelItems.some(m => m.value === last.MotorBikeId))
        {
            this.newModelId = last.MotorBikeId;
        }
    }

    // MB : the customer's other open bookings on another model
    // (not one on a draft Sales Invoice)
    private otherModelBookings(): BookingRow[]
    {
        const customerId = this.newCustomer?.CustomerId ?? 0;

        if (!this.isBikes || this.deskKind !== 'new' || !customerId || !this.newModelId)
        {
            return [];
        }

        return this.bookingRows.filter(
            x => x.CustomerId === customerId
                 && x.Status === 'Open'
                 && !x.HeldByInvoiceNo
                 && x.MotorBikeId !== this.newModelId);
    }

    private syncAsked = false;

    private syncModel = false;

    private openCollect(row: BookingRow): void
    {
        this.deskKind = 'collect';
        this.deskBooking = row;
        this.targetText = '';
        this.newRemarks = '';

        this.resetDesk();
    }

    private resetDesk(): void
    {
        this.deskRows = [];
        this.deskInput = [];

        this.deskDetailsOpen = false;
        this.deskSnapshot = '[]';
        this.deskConfirmClose = false;
        this.deskError = '';
        this.deskMode = '';
        this.deskLedgerCode = '';

        this.buildDeskModeItems();

        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';

        this.deskOpen = true;

        this.loadPaymentSetup();

        this.cdr.detectChanges();
    }

    private loadPaymentSetup(): void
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
                    (ledgers): void =>
                    {
                        this.ledgers = ledgers ?? [];

                        this.ledgersLoaded = true;

                        this.buildDeskLedgerItems();

                        this.cdr.detectChanges();
                    },
                error:
                    (): void =>
                    {
                        this.ledgers = [];

                        this.ledgersLoaded = true;

                        this.cdr.detectChanges();
                    }
            });

        void this.voucherSwitches
            .load()
            .then(
                switches =>
                {
                    this.multiMode = switchOn(switches, VOUCHER_SWITCH.RV_MULTI_MODE, false);

                    this.buildDeskModeItems();

                    this.cdr.detectChanges();
                });
    }

    // Customer : live search (3+ characters)
    onCustomerQuery(value: string | number): void
    {
        this.customerQuery = String(value ?? '');

        this.newCustomer = null;

        this.resetCustomerCard();

        this.deskError = '';

        if (this.customerTimer)
        {
            clearTimeout(this.customerTimer);
        }

        const term = this.customerQuery.trim();

        if (term.length < 3)
        {
            this.customerSeq++;

            this.customerResults = [];

            this.customerSearching = false;

            this.cdr.detectChanges();

            return;
        }

        this.customerTimer =
            setTimeout(
                () =>
                {
                    const seq = ++this.customerSeq;

                    this.customerSearching = true;

                    this.cdr.detectChanges();

                    this.service
                        .searchCustomers(term)
                        .subscribe
                        ({
                            next:
                                rows =>
                                {
                                    if (seq !== this.customerSeq)
                                    {
                                        return;
                                    }

                                    this.customerSearching = false;

                                    this.customerResults = rows ?? [];

                                    this.cdr.detectChanges();
                                },
                            error:
                                () =>
                                {
                                    this.customerSearching = false;

                                    this.customerResults = [];

                                    this.cdr.detectChanges();
                                }
                        });
                },
                300);

        this.cdr.detectChanges();
    }

    pickCustomer(item: BookingCustomer): void
    {
        this.newCustomer = item;

        this.customerQuery = '';

        this.customerResults = [];

        this.deskError = '';

        this.loadCustomerCard(item);

        this.suggestModel(item.CustomerId);

        this.checkBikeSaleCustomer(item.CustomerId);

        this.cdr.detectChanges();
    }

    //===========================================================
    // MB (owner 2026-11-24) : a bike is booked only for an Inbound
    // customer with every BRTA Form-17 detail. Not ready : "Update
    // now ?" - Yes opens the customer (an Outside one on the
    // Inbound tab = conversion) and comes back here after Update;
    // No takes the customer off. The server refuses it too.
    //===========================================================

    private checkBikeSaleCustomer(customerId: number): void
    {
        if (!this.isBikes || !customerId)
        {
            return;
        }

        this.bikeSaleCustomers
            .check(customerId)
            .subscribe
            ({
                next:
                    check =>
                    {
                        // ready, or another customer picked meanwhile
                        if (check.Ready || this.newCustomer?.CustomerId !== customerId)
                        {
                            return;
                        }

                        this.confirmDialog.open(
                            this.bikeSaleCustomers.title(check),
                            this.bikeSaleCustomers.text(check).replace('the sale', 'the booking'),
                            () =>
                                this.bikeSaleCustomers.openCustomer(
                                    check,
                                    this.router.url.split('?')[0]
                                ),
                            'Update Now',
                            'No',
                            'primary',
                            () =>
                            {
                                this.clearCustomer();

                                this.deskError =
                                    check.Message.replace('a bike sale', 'a bike booking');

                                this.cdr.detectChanges();
                            }
                        );
                    },

                // the server still checks on save
                error:
                    () => undefined
            });
    }

    clearCustomer(): void
    {
        this.newCustomer = null;

        this.resetCustomerCard();

        this.cdr.detectChanges();
    }

    private resetCustomerCard(): void
    {
        this.customerCardSeq++;

        this.customerCard = null;

        this.customerCardLoading = false;
    }

    // The full card : looked up by the customer's phone (the
    // Sales Invoice lookup); without a phone the short card stays
    private loadCustomerCard(item: BookingCustomer): void
    {
        this.resetCustomerCard();

        const phone = (item.Phone1 ?? '').trim();

        if (!phone)
        {
            return;
        }

        const seq = this.customerCardSeq;

        this.customerCardLoading = true;

        this.service
            .customerCard(phone, this.today)
            .subscribe
            ({
                next:
                    card =>
                    {
                        if (seq !== this.customerCardSeq)
                        {
                            return;
                        }

                        this.customerCardLoading = false;

                        this.customerCard =
                            card.Found && card.CustomerId === item.CustomerId
                                ? card
                                : null;

                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        if (seq !== this.customerCardSeq)
                        {
                            return;
                        }

                        this.customerCardLoading = false;

                        this.customerCard = null;

                        this.cdr.detectChanges();
                    }
            });
    }

    // Receivable : what the customer owes (debit) or holds (credit)
    get cardBalanceText(): string
    {
        const c = this.customerCard;

        if (!c || !(c.Balance > 0))
        {
            return this.money(0);
        }

        return `${this.money(c.Balance)} ${c.BalanceSide || ''}`.trim();
    }

    get cardOwes(): boolean
    {
        const c = this.customerCard;

        return !!c && c.Balance > 0 && (c.BalanceSide || '').toUpperCase().startsWith('D');
    }

    get cardCreditLimitText(): string
    {
        const c = this.customerCard;

        return c && c.CreditLimit > 0 ? this.money(c.CreditLimit) : 'No credit';
    }

    // The branch this page works in (top-bar working branch)
    get branchKindLabel(): string
    {
        return this.type === 'SP'
            ? 'Service Center'
            : this.type === 'AC'
                ? 'Accessory Shop'
                : 'Showroom';
    }

    get deskBranchName(): string
    {
        return (this.deskKind === 'collect' ? this.deskBooking?.BranchName : '') || this.branchName || '-';
    }

    onNewModel(value: any): void
    {
        this.newModelId = Number(value) || null;

        this.deskError = '';
    }

    onNewExpected(date: Date): void
    {
        this.newExpected = date ?? this.newExpected;
    }

    onNewSalesPerson(value: string | number): void
    {
        this.newSalesPerson = String(value ?? '');
    }

    onNewRemarks(value: string | number): void
    {
        this.newRemarks = String(value ?? '');
    }

    onTargetChange(value: string | number): void
    {
        this.targetText = String(value ?? '');

        this.deskError = '';

        if (this.deskRows.length === 0)
        {
            this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';
        }

        this.cdr.detectChanges();
    }

    get targetAmount(): number
    {
        return roundMoney(parseMoney(this.targetText));
    }

    get deskTotal(): number
    {
        return roundMoney(this.deskRows.reduce((sum, row) => sum + (Number(row.Amount) || 0), 0));
    }

    get deskRemaining(): number
    {
        return roundMoney(Math.max(0, this.targetAmount - this.deskTotal));
    }

    // Booking page (2026-11-22) : the payment details (MFS, cheque,
    // card ...) are filled in a pop-up, as on the other pages. It
    // opens when such a row is added and from the row's State.
    deskDetailsOpen = false;

    deskRowNeeds(row: VoucherDebitLine): boolean
    {
        return needsDetails(row.Mode);
    }

    openDeskDetails(row?: VoucherDebitLine): void
    {
        if (!this.formMode || (row && !needsDetails(row.Mode)) || !this.deskNeedsDetails)
        {
            return;
        }

        this.deskDetailsOpen = true;

        this.cdr.detectChanges();
    }

    closeDeskDetails(): void
    {
        this.deskDetailsOpen = false;

        this.cdr.detectChanges();
    }

    get deskNeedsDetails(): boolean
    {
        return this.deskRows.some(row => needsDetails(row.Mode));
    }

    get deskRowCount(): number
    {
        return this.deskRows.filter(row => needsDetails(row.Mode)).length;
    }

    get deskVerifiedCount(): number
    {
        return this.deskRows.filter(row => needsDetails(row.Mode) && isDebitRowReady(row)).length;
    }

    get deskAllVerified(): boolean
    {
        return this.deskVerifiedCount === this.deskRowCount;
    }

    get deskProgress(): number
    {
        return this.deskRowCount > 0 ? Math.round(this.deskVerifiedCount * 100 / this.deskRowCount) : 100;
    }

    // The rule broken by the details ('' = fine)
    get detailsIssue(): string
    {
        if (this.deskKind === 'new')
        {
            if (!this.newCustomer)
            {
                return 'Pick the customer.';
            }

            if (this.isBikes && !this.newModelId)
            {
                return 'Choose the model and colour.';
            }

            if (!this.isBikes)
            {
                const issue = this.linesIssue;

                if (issue)
                {
                    return issue;
                }
            }
        }

        const target = this.targetAmount;

        if (!(target > 0))
        {
            return 'Type the amount to collect.';
        }

        if (this.deskKind === 'new' && this.switches.MinimumAmount && target < this.switches.MinimumAmount)
        {
            return `The booking amount must be at least ${formatMoney(this.switches.MinimumAmount)} (Minimum Booking Amount).`;
        }

        return '';
    }

    get canSubmit(): boolean
    {
        return !this.detailsIssue
            && this.deskRows.length > 0
            && this.deskRemaining === 0
            && this.deskAllVerified
            && !this.progress.busy;
    }

    get deskFooterNote(): string
    {
        const issue = this.detailsIssue;

        if (issue)
        {
            return issue;
        }

        if (this.deskRows.length === 0)
        {
            return 'Add the payment : mode, account and amount.';
        }

        if (!this.deskAllVerified)
        {
            const left = this.deskRowCount - this.deskVerifiedCount;

            return `${left} row${left === 1 ? '' : 's'} left to verify.`;
        }

        return this.deskRemaining > 0
            ? `${formatMoney(this.deskRemaining)} more to receive.`
            : 'Ready. The Receipt Voucher credits the customer\'s own ledger (advance).';
    }

    private get deskModeLocked(): string
    {
        return !this.multiMode && this.deskRows.length > 0 ? this.deskRows[0].Mode : '';
    }

    private buildDeskModeItems(): void
    {
        const locked = this.deskModeLocked;

        const allowed = VOUCHER_MODES.receipt as string[];

        this.deskModeItems =
            allowed
                .filter(mode => mode !== 'EMI')
                .filter(mode => !locked || mode === locked)
                .map(mode => ({ label:mode === 'MFS' ? 'MFS (mobile)' : mode === 'POS' ? 'POS (card)' : mode, value:mode }));

        if (!this.deskModeItems.some(item => item.value === this.deskMode))
        {
            this.deskMode = this.deskModeItems.length === 1 || !this.deskMode ? this.deskModeItems[0]?.value ?? '' : '';
        }

        this.buildDeskLedgerItems();
    }

    private deskCandidates(): VoucherLedger[]
    {
        const type = MODE_LEDGER_TYPES[this.deskMode] ?? '';

        const branch = this.branchName.trim().toUpperCase();

        if (!type)
        {
            return [];
        }

        return this.ledgers.filter(
            ledger =>
            {
                if (ledger.LedgerType !== type || !ledger.CollectionAccount || !ledger.IsActive)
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
            : `No ${this.deskMode} collection account for ${this.branchName || 'this branch'}`;
    }

    onDeskModeChange(value: any): void
    {
        this.deskMode = String(value ?? '');

        this.deskLedgerCode = '';

        this.deskError = '';

        this.buildDeskLedgerItems();

        this.cdr.detectChanges();
    }

    onDeskLedgerChange(value: any): void
    {
        this.deskLedgerCode = String(value ?? '');

        this.deskError = '';
    }

    onDeskAmountChange(value: string | number): void
    {
        this.deskAmountText = String(value ?? '');

        this.deskError = '';
    }

    addDeskRow(): void
    {
        const mode = this.deskMode as PaymentMode;

        if (!mode)
        {
            this.deskError = 'Select the receipt mode.';

            return;
        }

        const ledger = this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if (!ledger)
        {
            this.deskError = 'Select the account the money goes to.';

            return;
        }

        const amount = roundMoney(parseMoney(this.deskAmountText));

        if (!(amount > 0))
        {
            this.deskError = 'Amount must be more than 0.';

            return;
        }

        if (amount > this.deskRemaining)
        {
            this.deskError = this.targetAmount > 0
                ? `At most ${formatMoney(this.deskRemaining)} is left to receive (type a bigger amount to collect first).`
                : 'Type the amount to collect first.';

            return;
        }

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
            ChargePercent:mode === 'MFS' ? roundMoney(ledger.ChargePercent) : 0,
            ChargeAmount:mode === 'MFS' ? roundMoney(amount * (ledger.ChargePercent || 0) / 100) : 0,
            ChargeBorneBy:
                mode === 'MFS' || mode === 'POS'
                    ? 'Customer'
                    : needsDetails(mode) && mode !== 'Check'
                        ? 'Company'
                        : ''
        };

        this.deskRows = [...this.deskRows, row];

        this.deskInput = this.deskRows.map(x => ({ ...x }));

        // on the page : its details right away
        if (this.formMode && needsDetails(mode))
        {
            this.deskDetailsOpen = true;
        }

        this.deskError = '';

        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';

        this.buildDeskModeItems();

        this.cdr.detectChanges();
    }

    removeDeskRow(index: number): void
    {
        this.deskRows = this.deskRows.filter((_, i) => i !== index);

        this.deskInput = this.deskRows.map(x => ({ ...x }));

        if (!this.deskNeedsDetails)
        {
            this.deskDetailsOpen = false;
        }

        this.deskAmountText = this.deskRemaining > 0 ? this.deskRemaining.toFixed(2) : '';

        this.buildDeskModeItems();

        this.cdr.detectChanges();
    }

    onDeskChange(lines: VoucherDebitLine[]): void
    {
        this.deskRows = (lines ?? []).map(row => ({ ...row }));

        this.deskError = '';

        this.cdr.detectChanges();
    }

    onDeskValidChange(value: boolean): void
    {
        void value;
    }

    deskRowState(row: VoucherDebitLine): string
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

    deskRowReady(row: VoucherDebitLine): boolean
    {
        return isDebitRowReady(row);
    }

    onDeskClose(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        if (JSON.stringify(this.deskRows) !== this.deskSnapshot)
        {
            this.deskConfirmClose = true;

            return;
        }

        this.closeDesk();
    }

    onDeskKeepEditing(): void
    {
        this.deskConfirmClose = false;
    }

    onDeskDiscard(): void
    {
        this.closeDesk();
    }

    private closeDesk(): void
    {
        // the New Booking page : back to the list
        if (this.formMode)
        {
            this.goToList();

            return;
        }

        this.deskOpen = false;

        this.deskConfirmClose = false;

        this.deskError = '';

        this.cdr.detectChanges();
    }

    submitDesk(): void
    {
        if (this.progress.busy)
        {
            return;
        }

        if (!this.canSubmit)
        {
            this.deskError =
                this.detailsIssue
                || (this.deskRows.length === 0
                    ? 'Add the payment first.'
                    : this.deskRemaining > 0
                        ? `${formatMoney(this.deskRemaining)} more to receive.`
                        : 'Verify every row first.');

            this.cdr.detectChanges();

            return;
        }

        // MB, the model differs from the customer's other open
        // bookings : asked once (Yes = they take this model too)
        if (!this.syncAsked)
        {
            const others = this.otherModelBookings();

            if (others.length > 0)
            {
                const again =
                    (sync: boolean): void =>
                    {
                        this.syncAsked = true;

                        this.syncModel = sync;

                        setTimeout(() => this.submitDesk());
                    };

                this.confirmDialog.open
                (
                    'Model Changed',
                    `${this.newCustomer?.CustomerName ?? 'This customer'} has ${others.length} other open booking${others.length === 1 ? '' : 's'} on another model. Update the model on ${others.length === 1 ? 'it' : 'them'} too?`,
                    (): void => again(true),
                    'Yes, update',
                    'No, keep',
                    'primary',
                    (): void => again(false)
                );

                return;
            }
        }

        const syncModel = this.syncAsked && this.syncModel;

        this.syncAsked = false;

        this.syncModel = false;

        const debits =
            this.deskRows.map(
                row =>
                {
                    const copy: any = { ...row };

                    delete copy.Verified;

                    return copy;
                });

        const booking = this.deskBooking;

        const call$ =
            this.deskKind === 'new'
                ? this.service.create(
                    this.type,
                    {
                        Date:this.today,
                        CustomerId:this.newCustomer!.CustomerId,
                        MotorBikeId:this.isBikes ? this.newModelId! : 0,
                        Lines:this.isBikes ? [] : this.cleanLines(),
                        ExpectedDate:this.isoDate(this.newExpected),
                        SalesPersonName:this.newSalesPerson.trim(),
                        Remarks:this.newRemarks.trim(),
                        Debits:debits,
                        SyncModel:syncModel
                    })
                : this.service.collect(
                    this.type,
                    booking!.PublicId,
                    {
                        Date:this.today,
                        Remarks:this.newRemarks.trim(),
                        Debits:debits
                    });

        // New Booking : then its terms choice
        const newTerms =
            this.deskKind === 'new' ? this.newTerms : undefined;

        const withTerms$ =
            call$.pipe(
                switchMap(
                    saved =>
                        this.saveTerms(newTerms, saved?.PublicId ?? '').then(() => saved)));

        this.progress
            .run<any>(
                this.deskKind === 'new' ? 'Saving Booking' : 'Collecting Advance',
                `Please wait while ${formatMoney(this.targetAmount)} is received...`,
                this.deskKind === 'new' ? 'Booking saved.' : 'Advance collected.',
                withTerms$)
            .subscribe
            ({
                next:
                    (saved: any): void =>
                    {
                        this.deskOpen = false;

                        this.toast.success(
                            this.deskKind === 'new' ? 'Booking Saved' : 'Advance Collected',
                            `${saved?.BookingNo ?? booking?.BookingNo ?? 'Booking'} : ${formatMoney(this.targetAmount)} by ${saved?.ReceiptVoucherNo || 'a Receipt Voucher'}.`);

                        if (this.formMode)
                        {
                            this.goToList();

                            return;
                        }

                        this.load();
                    },
                error:
                    (error: unknown): void =>
                    {
                        this.deskError = this.errorText(error, 'The booking could not be saved.');

                        this.toast.error('Save Failed', this.deskError);

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // SP / AC : items (New Booking and Edit share one list; only
    // one of the two is open at a time)
    //===========================================================

    itemLines: BookingLine[] = [];

    // Quantities as typed (one per line)
    itemQtyTexts: string[] = [];

    itemQuery = '';

    itemResults: BookingProduct[] = [];

    itemSearching = false;

    // A search has answered (the list stays open, also empty)
    itemSearched = false;

    // Add Item filters (SP / AC) : category / sub category
    itemCategories: BookingCategory[] = [];

    itemSubCategories: BookingCategory[] = [];

    itemCategoryId = 0;

    itemSubCategoryId = 0;

    get itemCategoryItems(): { label:string; value:number }[]
    {
        return [
            { label:'All categories', value:0 },
            ...this.itemCategories.map(x => ({ label:x.Name, value:x.Id }))
        ];
    }

    get itemSubCategoryItems(): { label:string; value:number }[]
    {
        return [
            { label:'All sub categories', value:0 },
            ...this.itemSubCategories
                .filter(x => !this.itemCategoryId || x.ParentId === this.itemCategoryId)
                .map(x => ({ label:x.Name, value:x.Id }))
        ];
    }

    get hasItemFilter(): boolean
    {
        return this.itemCategoryId > 0 || this.itemSubCategoryId > 0;
    }

    onItemCategory(value: any): void
    {
        const id = Number(value) || 0;

        if (id === this.itemCategoryId)
        {
            return;
        }

        this.itemCategoryId = id;

        // The sub category must belong to the category
        const sub = this.itemSubCategories.find(x => x.Id === this.itemSubCategoryId);

        if (sub && id > 0 && sub.ParentId !== id)
        {
            this.itemSubCategoryId = 0;
        }

        this.runItemSearch(0);
    }

    onItemSubCategory(value: any): void
    {
        const id = Number(value) || 0;

        if (id === this.itemSubCategoryId)
        {
            return;
        }

        this.itemSubCategoryId = id;

        // A sub category fixes its category
        const sub = this.itemSubCategories.find(x => x.Id === id);

        if (sub)
        {
            this.itemCategoryId = sub.ParentId;
        }

        this.runItemSearch(0);
    }

    private itemTimer: any = null;

    private itemSeq = 0;

    private resetItems(lines: BookingLine[]): void
    {
        this.itemLines = (lines ?? []).map(x => ({ ...x }));
        this.itemQtyTexts = this.itemLines.map(x => String(x.Quantity));
        this.itemQuery = '';
        this.itemResults = [];
        this.itemSearching = false;
        this.itemSearched = false;
        this.itemCategoryId = 0;
        this.itemSubCategoryId = 0;
    }

    // The rule the items break ('' = fine)
    get linesIssue(): string
    {
        if (this.itemLines.length === 0)
        {
            return 'Add at least one item.';
        }

        const bad =
            this.itemLines.findIndex((_, i) => !(parseMoney(this.itemQtyTexts[i] ?? '') > 0));

        return bad >= 0
            ? `${this.itemLines[bad].ProductName} : type a quantity above 0.`
            : '';
    }

    // The lines with the typed quantities
    cleanLines(): BookingLine[]
    {
        return this.itemLines.map
        (
            (x, i) =>
            ({
                ...x,
                Quantity:roundMoney(parseMoney(this.itemQtyTexts[i] ?? '')),
                Remarks:(x.Remarks ?? '').trim()
            })
        );
    }

    get itemCount(): number
    {
        return this.itemLines.length;
    }

    get itemQtyTotal(): number
    {
        return roundMoney(this.itemQtyTexts.reduce((sum, q) => sum + (parseMoney(q) || 0), 0));
    }

    onItemQuery(value: string | number): void
    {
        this.itemQuery = String(value ?? '');

        this.runItemSearch(300);
    }

    // 2+ letters, or a category / sub category alone
    private runItemSearch(delay: number): void
    {
        if (this.itemTimer)
        {
            clearTimeout(this.itemTimer);
        }

        const term = this.itemQuery.trim();

        if (term.length < 2 && !this.hasItemFilter)
        {
            this.itemSeq++;
            this.itemResults = [];
            this.itemSearching = false;
            this.itemSearched = false;
            this.cdr.detectChanges();

            return;
        }

        const categoryId = this.itemCategoryId;

        const subCategoryId = this.itemSubCategoryId;

        this.itemTimer =
            setTimeout(
                () =>
                {
                    const seq = ++this.itemSeq;

                    this.itemSearching = true;

                    this.cdr.detectChanges();

                    this.service
                        .searchProducts(this.type, term.length >= 2 ? term : '', categoryId, subCategoryId)
                        .subscribe
                        ({
                            next:
                                rows =>
                                {
                                    if (seq !== this.itemSeq)
                                    {
                                        return;
                                    }

                                    this.itemSearching = false;
                                    this.itemSearched = true;
                                    this.itemResults = rows ?? [];
                                    this.cdr.detectChanges();
                                },
                            error:
                                () =>
                                {
                                    this.itemSearching = false;
                                    this.itemSearched = true;
                                    this.itemResults = [];
                                    this.cdr.detectChanges();
                                }
                        });
                },
                delay);

        this.cdr.detectChanges();
    }

    // Picked : a new line (qty 1), or one more of a line already there
    pickItem(item: BookingProduct): void
    {
        const at = this.itemLines.findIndex(x => x.ProductId === item.ProductId);

        if (at >= 0)
        {
            this.itemQtyTexts = this.itemQtyTexts.map((q, i) => i === at ? String(roundMoney((parseMoney(q) || 0) + 1)) : q);
        }
        else
        {
            this.itemLines = [...this.itemLines, { ...item, Quantity:1, Remarks:'' }];
            this.itemQtyTexts = [...this.itemQtyTexts, '1'];
        }

        this.itemQuery = '';
        this.itemResults = [];
        this.itemSearched = false;
        this.deskError = '';
        this.editError = '';
        this.cdr.detectChanges();
    }

    //===========================================================
    // Product Shelf (SP / AC, owner 2026-12-30) : every active item
    // as cards, several picked at once. A pick is a quantity only
    // (a booking has no price per item). Gift accessories are left
    // out by the server, as in the search.
    //===========================================================

    shelfOpen = false;

    shelfLoading = false;

    shelfProducts: ShelfProduct[] = [];

    private shelfSource = new Map<string, BookingProduct>();

    get shelfOptions(): ShelfOptions
    {
        return this.shelfOptionsValue;
    }

    private readonly shelfOptionsValue: ShelfOptions =
    {
        showMrp:false,
        showMargin:false,
        showFree:false,
        mrpRequired:false,
        priceWord:'MRP',
        itemWord:'item',
        itemsWord:'items',
        icon:'fa-box',
        docWord:'booking',
        qtyOnly:true
    };

    openShelf(): void
    {
        if (this.shelfLoading || this.shelfOpen)
        {
            return;
        }

        this.shelfLoading = true;

        this.cdr.detectChanges();

        this.service
            .shelfProducts(this.type)
            .subscribe
            ({
                next:
                    rows =>
                    {
                        const categories = new Map<number, string>(this.itemCategories.map(x => [x.Id, x.Name] as [number, string]));

                        const subCategories = new Map<number, string>(this.itemSubCategories.map(x => [x.Id, x.Name] as [number, string]));

                        this.shelfSource = new Map<string, BookingProduct>();

                        this.shelfProducts =
                            (rows ?? []).map
                            (
                                p =>
                                {
                                    const code = p.ProductCode || String(p.ProductId);

                                    this.shelfSource.set(code, p);

                                    const at = this.itemLines.findIndex(x => x.ProductId === p.ProductId);

                                    const onLine = at >= 0 ? (parseMoney(this.itemQtyTexts[at] ?? '') || 0) : 0;

                                    return {
                                        code,
                                        name:(p.ProductName || '').replace('Motor Bikes - ', ''),
                                        unit:p.Unit,
                                        categoryId:p.ProductCategoryId || null,
                                        categoryName:categories.get(p.ProductCategoryId ?? 0) ?? '',
                                        subCategoryId:p.ProductSubCategoryId || null,
                                        subCategoryName:subCategories.get(p.ProductSubCategoryId ?? 0) ?? '',
                                        imageUrl:p.ImageUrl || '',
                                        lastText:'',
                                        boughtBefore:false,
                                        mrpText:'',
                                        stockText:'',
                                        stockTone:'',
                                        room:null,
                                        inOrderQty:onLine,
                                        start:{ qty:onLine > 0 ? onLine : 1, free:0, mrp:0, margin:null, dp:0 }
                                    } as ShelfProduct;
                                }
                            );

                        this.shelfLoading = false;
                        this.shelfOpen = true;
                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        this.shelfLoading = false;
                        this.toast.error('Product Shelf', 'The shelf could not be loaded. Try again.');
                        this.cdr.detectChanges();
                    }
            });
    }

    // The picks : a new line, or the quantity of the line already
    // there is set to the picked quantity
    onShelfAdd(picks: ShelfPick[]): void
    {
        for (const pick of picks ?? [])
        {
            const product = this.shelfSource.get(pick.code);

            const quantity = roundMoney(Number(pick.figures?.qty) || 0);

            if (!product || !(quantity > 0))
            {
                continue;
            }

            const at = this.itemLines.findIndex(x => x.ProductId === product.ProductId);

            if (at >= 0)
            {
                this.itemQtyTexts = this.itemQtyTexts.map((q, i) => i === at ? String(quantity) : q);
            }
            else
            {
                this.itemLines =
                [
                    ...this.itemLines,
                    {
                        ProductId:product.ProductId,
                        ProductCode:product.ProductCode,
                        PartNumber:product.PartNumber,
                        ProductName:product.ProductName,
                        Unit:product.Unit,
                        Quantity:quantity,
                        Remarks:''
                    }
                ];

                this.itemQtyTexts = [...this.itemQtyTexts, String(quantity)];
            }
        }

        this.deskError = '';
        this.editError = '';

        this.closeShelf();
    }

    closeShelf(): void
    {
        this.shelfOpen = false;
        this.shelfProducts = [];
        this.cdr.detectChanges();
    }

    // Closes the item list (the filters stay)
    closeItemResults(): void
    {
        this.itemSeq++;
        this.itemResults = [];
        this.itemSearching = false;
        this.itemSearched = false;
        this.cdr.detectChanges();
    }

    onItemQty(index: number, value: string | number): void
    {
        this.itemQtyTexts = this.itemQtyTexts.map((q, i) => i === index ? String(value ?? '') : q);
        this.deskError = '';
        this.editError = '';
        this.cdr.detectChanges();
    }

    removeItem(index: number): void
    {
        this.itemLines = this.itemLines.filter((_, i) => i !== index);
        this.itemQtyTexts = this.itemQtyTexts.filter((_, i) => i !== index);
        this.cdr.detectChanges();
    }

    qtyText(value: number): string
    {
        return String(roundMoney(Number(value) || 0));
    }


    //===========================================================
    // EDIT (open booking : model, expected date, notes)
    //===========================================================

    editRow: BookingRow | null = null;

    editModelId: number | null = null;

    editExpected: Date = new Date();

    editSalesPerson = '';

    editRemarks = '';

    editError = '';

    private openEdit(row: BookingRow): void
    {
        // from the list : the Edit page of the booking
        if (!this.formMode)
        {
            void this.router.navigate(['../edit', row.PublicId], { relativeTo:this.route });

            return;
        }

        this.editRow = row;
        this.editModelId = row.MotorBikeId;
        this.resetItems(row.Lines);
        this.editExpected = this.toDate(row.ExpectedDate) ?? this.daysFromToday(7);
        this.editSalesPerson = row.SalesPersonName;
        this.editRemarks = row.Remarks;
        this.editError = '';

        // the customer card, as on New Booking
        this.loadCustomerCard(
            {
                CustomerId:row.CustomerId,
                CustomerCode:row.CustomerCode,
                CustomerName:row.CustomerName,
                Phone1:row.CustomerPhone
            } as BookingCustomer);

        this.cdr.detectChanges();
    }

    closeEdit(): void
    {
        if (this.formMode)
        {
            this.goToList();

            return;
        }

        this.editRow = null;

        this.cdr.detectChanges();
    }

    onEditModel(value: any): void { this.editModelId = Number(value) || null; this.editError = ''; }

    onEditExpected(date: Date): void { this.editExpected = date ?? this.editExpected; }

    onEditSalesPerson(value: string | number): void { this.editSalesPerson = String(value ?? ''); }

    onEditRemarks(value: string | number): void { this.editRemarks = String(value ?? ''); }

    saveEdit(): void
    {
        const row = this.editRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        if (this.isBikes && !this.editModelId)
        {
            this.editError = 'Choose the model and colour.';

            this.cdr.detectChanges();

            return;
        }

        if (!this.isBikes && this.linesIssue)
        {
            this.editError = this.linesIssue;

            this.cdr.detectChanges();

            return;
        }

        this.progress
            .run<any>(
                'Saving Booking',
                `Please wait while ${row.BookingNo} is updated...`,
                'Booking updated.',
                this.service.update(
                    this.type,
                    row.PublicId,
                    {
                        MotorBikeId:this.isBikes ? this.editModelId! : 0,
                        Lines:this.isBikes ? [] : this.cleanLines(),
                        ExpectedDate:this.isoDate(this.editExpected),
                        SalesPersonName:this.editSalesPerson.trim(),
                        Remarks:this.editRemarks.trim()
                    })
                    .pipe(
                        switchMap(
                            () =>
                                this.saveTerms(this.editTerms, row.PublicId))))
            .subscribe
            ({
                next:
                    (): void =>
                    {
                        this.editRow = null;

                        this.toast.success('Booking Updated', `${row.BookingNo} saved.`);

                        if (this.formMode)
                        {
                            this.goToList();

                            return;
                        }

                        this.load();
                    },
                error:
                    (error: unknown): void =>
                    {
                        this.editError = this.errorText(error, 'The booking could not be updated.');

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // CANCEL (reason; forfeit; the rest to refund)
    //===========================================================

    cancelRow: BookingRow | null = null;

    cancelReason = '';

    forfeitText = '';

    cancelError = '';

    private openCancel(row: BookingRow): void
    {
        this.cancelRow = row;
        this.cancelReason = '';
        this.cancelError = '';

        const forfeit =
            this.switches.RefundOnCancel
                ? roundMoney(row.AdvanceAmount * (this.switches.ForfeitPercent || 0) / 100)
                : row.AdvanceAmount;

        this.forfeitText = forfeit > 0 ? forfeit.toFixed(2) : '0';

        this.cdr.detectChanges();
    }

    closeCancel(): void
    {
        this.cancelRow = null;

        this.cdr.detectChanges();
    }

    onCancelReason(value: string | number): void { this.cancelReason = String(value ?? ''); this.cancelError = ''; }

    onForfeit(value: string | number): void { this.forfeitText = String(value ?? ''); this.cancelError = ''; this.cdr.detectChanges(); }

    get forfeitAmount(): number
    {
        return roundMoney(parseMoney(this.forfeitText));
    }

    get refundAmount(): number
    {
        return roundMoney(Math.max(0, (this.cancelRow?.AdvanceAmount ?? 0) - this.forfeitAmount));
    }

    confirmCancel(): void
    {
        const row = this.cancelRow;

        if (!row || this.progress.busy)
        {
            return;
        }

        const reason = this.cancelReason.replace(/\s+/g, ' ').trim();

        if (reason.length < 5)
        {
            this.cancelError = 'Reason is required : at least 5 characters.';

            this.cdr.detectChanges();

            return;
        }

        const forfeit = this.switches.RefundOnCancel ? this.forfeitAmount : row.AdvanceAmount;

        if (forfeit < 0 || forfeit > row.AdvanceAmount)
        {
            this.cancelError = `The forfeit must be between 0 and ${formatMoney(row.AdvanceAmount)}.`;

            this.cdr.detectChanges();

            return;
        }

        this.progress
            .run<any>(
                'Cancelling Booking',
                `Please wait while ${row.BookingNo} is cancelled...`,
                'Booking cancelled.',
                this.service.cancel(this.type, row.PublicId, reason, forfeit))
            .subscribe
            ({
                next:
                    (saved: any): void =>
                    {
                        this.cancelRow = null;

                        const refund = roundMoney(row.AdvanceAmount - forfeit);

                        this.toast.success(
                            'Booking Cancelled',
                            `${row.BookingNo} cancelled.${forfeit > 0 ? ` Forfeit ${formatMoney(forfeit)} by ${saved?.ForfeitVoucherNo || 'a Journal Voucher'}.` : ''}${refund > 0 ? ` ${formatMoney(refund)} stays on the customer's ledger : refund it by Payment Voucher.` : ''}`);

                        this.load();
                    },
                error:
                    (error: unknown): void =>
                    {
                        this.cancelError = this.errorText(error, 'The booking could not be cancelled.');

                        this.cdr.detectChanges();
                    }
            });
    }
}