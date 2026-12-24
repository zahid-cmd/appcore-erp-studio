//===============================================================
// Imports
//===============================================================

import { plainBikeName, plainCustomerName } from '../../../../../shared/print/customer-name';

import
{
    TextareaComponent
}
from '../../../../../shared/components/controls/textarea/textarea';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    DocumentTermsComponent
}
from '../../../../../shared/components/utilities/document-terms/document-terms';

import
{
    Component,
    OnInit,
    OnDestroy,
    inject,
    ChangeDetectorRef,
    DestroyRef,
    ViewChild
}
from '@angular/core';

import
{
    MODULE_KEYS,
    ModuleSwitchService
}
from '../../../../../core/shell/module-switch.service';

import
{
    takeUntilDestroyed
}
from '@angular/core/rxjs-interop';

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
    HttpErrorResponse
}
from '@angular/common/http';

import
{
    Observable,
    forkJoin,
    of,
    switchMap
}
from 'rxjs';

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
    CommandCenterComponent
}
from '../../../../../shared/components/utilities/command-center/command-center';

import
{
    DatepickerComponent
}
from '../../../../../shared/components/controls/datepicker/datepicker';

import
{
    TextboxComponent
}
from '../../../../../shared/components/controls/textbox/textbox';

import
{
    SearchDropdownComponent
}
from '../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    DropdownComponent
}
from '../../../../../shared/components/controls/dropdown/dropdown';

import
{
    ControlSegmentComponent,
    ControlSegmentItem
}
from '../../../../../shared/components/utilities/control-segment/control-segment';

import
{
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    ConfirmDialogService
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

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

//===============================================================
// Accounting (Payment Desk, ledgers, RV switches)
//===============================================================

import
{
    PaymentDeskComponent
}
from '../../../../../shared/components/accounting/payment-desk/payment-desk';

import
{
    ChargePreviewComponent,
    hasCharge
}
from '../../../../../shared/components/accounting/charge-preview/charge-preview';

import
{
    BikeShelfComponent,
    BikeCkdChange
}
from '../../bike-shelf/bike-shelf';

import
{
    ProductShelfComponent
}
from '../../../../procurement/shared/product-shelf/product-shelf';

import
{
    CkdStatusDialogComponent,
    CkdStatusChange
}
from '../../../../inventory-management/inventory-status/ckd-documents/ckd-status-dialog/ckd-status-dialog';

import
{
    MembershipCardPickComponent
}
from '../membership-card-pick/membership-card-pick';


import
{
    ShelfOptions,
    ShelfPick,
    ShelfProduct
}
from '../../../../procurement/shared/product-shelf/product-shelf.model';

import
{
    AccountingLookupService
}
from '../../../../../shared/components/accounting/accounting-lookup.service';

import
{
    VoucherLedger,
    VoucherDebitLine,
    PaymentMode,
    VOUCHER_MODES,
    CHARGE_RECOVERY_LEDGERS,
    customerOnTop,
    emiCompanyPart,
    EmiSchemeOption,
    emptyDebitLine,
    needsDetails,
    isDebitRowReady,
    debitDetailIssue,
    roundMoney,
    formatMoney,
    parseMoney,
    toIsoDate,
    fromIsoDate,
    amountInWords
}
from '../../../../../shared/components/accounting/accounting.models';

import
{
    VoucherSwitchesService,
    VOUCHER_SWITCH,
    switchOn
}
from '../../../../../shared/components/accounting/voucher-switches';

//===============================================================
// Model, Service, Config
//===============================================================

import
{
    SalesInvoice,
    SalesInvoiceLine,
    SalesInvoiceBikeModel,
    SalesInvoiceBikeUnit,
    SalesInvoiceBikeGift,
    SalesInvoiceWarranty,
    SalesInvoiceDefaults,
    SalesInvoiceSwitches,
    SalesInvoiceCustomer,
    SalesInvoiceCustomerSearchItem,
    SalesInvoiceProduct,
    SalesInvoiceQuote,
    ExchangeChoice,
    SalesInvoiceEmiScheme,
    SalesInvoiceRegistrationOption,
    SalesInvoiceSaved,
    SalesInvoiceSpecialType,
    SalesInvoicePaymentRow,
    CreateSalesInvoice,
    UpdateSalesInvoice,
    SalesQuotation,
    SalesQuotationUnit,
    SaveSalesQuotation,
    SalesInvoiceListNotice,
    SalesInvoiceNoticeTone,
    checkStageOf,
    isCustomerPhone,
    toAsciiText
}
from '../sales-invoice.model';

import
{
    BookingsService
}
from '../../../booking-management/services/bookings.service';

import
{
    SalesQuotationService
}
from '../sales-quotation.service';

import
{
    OpenBooking
}
from '../../../booking-management/models/bookings.model';

import
{
    SalesInvoiceService
}
from '../sales-invoice.service';

// In-House EMI (2026-11-24) : the EMI Plans of EMI Management
import { EmiPlansService } from '../../../../emi-management/services/emi-plans.service';
// Bike sale customer check (2026-11-24) : Inbound + Form-17 details
import { BikeSaleCustomerService } from '../../../../settings/client-settings/services/bike-sale-customer.service';
import { EmiPlan, emiPlanInstalment, emiPlanLeastDown } from '../../../../emi-management/models/emi-plans.model';
import { EmiTermsDialogComponent, EmiTermsResult } from '../../../../emi-management/components/emi-terms-dialog/emi-terms-dialog';

import
{
    SALES_INVOICE_PAGE,
    SalesInvoicePageConfig
}
from '../sales-invoice.config';


//===============================================================
// Local Types
//===============================================================

type FormMode =
    'add' | 'edit' | 'view';

type FormCommand =
    '' | 'save' | 'checkout' | 'clear' | 'edit' | 'approve' | 'post' | 'return' | 'cancel' | 'print' | 'thermal' | 'convert';

interface CommandSlot
{
    command:
        FormCommand;

    text:
        string;

    icon:
        string;

    // Master Activity the button needs on this page; '' = the
    // command center's own Add / Update rule or none
    activity:
        string;
}

const NO_COMMAND:
    CommandSlot =
{
    command:'',
    text:'',
    icon:'',
    activity:''
};

interface SelectItem
{
    label:
        string;

    value:
        any;
}

// A line as the user entered it (the server prices it)
interface EntryLine
{
    ProductId:
        number;

    ProductCode:
        string;

    PartNumber:
        string;

    ProductName:
        string;

    ProductType:
        string;

    Unit:
        string;

    Quantity:
        number;

    // Price edit (0024); null = batch MRP(s)
    UnitPrice:
        number | null;

    // Special % (0025 + activity); null = none
    SpecialPercent:
        number | null;

    // Special Tk on the line (per line % OR Tk); null = none
    SpecialTk?:
        number | null;

    // The line box's unit : % (default) or Tk
    specialMode?:
        '%' | 'Tk';

    // From the product search (until the quote answers)
    OnHand:
        number;

    Mrp:
        number;

    // Cell texts
    qtyText:
        string;

    priceText:
        string;

    specialText:
        string;

    // MB : the bike (chassis) on the line
    MotorBikeUnitId?:
        number | null;

    ChassisNo?:
        string;

    EngineNo?:
        string;

    // Electric : a motor number ("Motor No")
    IsElectric?:
        boolean;

    ColorName?:
        string;

    ManufactureYear?:
        number | null;

    CkdStatus?:
        string;

    // MB : free accessories kept Pending on purpose ("4,9")
    GiftHold?:
        string;

    // MB : the Membership Card picked for this bike (null = none)
    MembershipCardId?:
        number | null;
}

// One row of the items table : what was entered + the server's
// figures for it (null while the quote is on its way)
interface ItemRow
{
    key:
        number;

    index:
        number;

    entry:
        EntryLine;

    priced:
        SalesInvoiceLine | null;
}

// Summary figures (quote while editing, the saved invoice in View)
interface InvoiceFigures
{
    Gross:
        number;

    CampaignMembership:
        number;

    Campaign:
        number;

    Membership:
        number;

    Special:
        number;

    Fractional:
        number;

    InvoiceTotal:
        number;

    VatInside:
        number;

    // VAT added on top of the prices (0 = inside)
    VatOnTop:
        number;

    Paid:
        number;

    Due:
        number;
}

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


//===============================================================
// Component
//===============================================================

// Last defaults per page and day (kept while the app is open)
const SALES_INVOICE_DEFAULTS_CACHE =
    new Map<string, SalesInvoiceDefaults>();


@Component(
{
    selector:'sales-invoice-form',

    standalone:true,

    imports:
    [
        CommonModule,
        DocumentTermsComponent,
        PageHeaderComponent,
        CommandCenterComponent,
        DatepickerComponent,
        TextboxComponent,
        TextareaComponent,
        SearchDropdownComponent,
        DropdownComponent,
        EmiTermsDialogComponent,
        ControlSegmentComponent,
        OrbitLoaderComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        PaymentDeskComponent,
        ChargePreviewComponent,
        BikeShelfComponent,
        ProductShelfComponent,
        CkdStatusDialogComponent,
        MembershipCardPickComponent

    ],

    templateUrl:'./sales-invoice-form.html',

    styleUrls:
    [
        './sales-invoice-form.css',
        // MB : the "Free with this bike" rows
        './sales-invoice-gifts.css', './sales-invoice-bike-list.css'
    ]
})

//===============================================================
// Sales Invoices Form (shared by SP / AC / MB : the page's config
// and service come from its own form file)
//
//   Invoice Information : No (preview), Date, Warehouse, Sales
//                         Person (branch = login branch, locked)
//   Customer            : phone -> card (tag, balance, credit
//                         limit, membership) / Add Customer
//                         (walk-in, switch 0031)
//   Add Items           : search or scan, Qty, Add
//   Items               : the server's priced lines (quote)
//   Summary             : Gross, Campaign / Membership, Special,
//                         Fractional, Invoice Total, Paid, Balance
//   Checkout            : the Payment Desk modal (as the Receipt
//                         Voucher page hosts it)
//
// The server is the single source of the figures : every change
// asks for a quote (debounced); save recomputes the same way.
// Messages go to the shared toast (no extra lines on the page).
// After Save / Post / Approve /
// Return / Cancel the page goes back to the list.
//===============================================================

export class SalesInvoiceForm
implements OnInit, OnDestroy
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

    private readonly moduleSwitch =
        inject(ModuleSwitchService);

    private readonly salesInvoiceService =
        inject(SalesInvoiceService);

    private readonly emiPlansService =
        inject(EmiPlansService);

    private readonly quotationService =
        inject(SalesQuotationService);


    //===========================================================
    // Sales Quotations (2026-11-11) : this page in quotation mode
    // (page config isQuotation) : a customer or a prospect, lines
    // priced on the day (no stock; MB : models with a quantity),
    // no payment, no posting. Convert opens the invoice page with
    // ?quotation=<id>; the invoice keeps the link.
    //===========================================================

    get isQuotation():
        boolean
    {
        return !!this.page.isQuotation;
    }

    // Quotation mode : the quotation loaded (edit / view)
    quotationRow:
        SalesQuotation | null =
        null;

    // Quotation mode : a prospect (no customer picked)
    prospectName:
        string =
        '';

    prospectPhone:
        string =
        '';

    prospectAddress:
        string =
        '';

    quotationTerms:
        string =
        '';

    // Invoice made from a quotation (Convert to Invoice)
    quotationLinkId:
        number | null =
        null;

    quotationLinkNo:
        string =
        '';

    onProspectName(value: string | number): void { this.prospectName = String(value ?? ''); this.onChanged(); }

    onProspectPhone(value: string | number): void { this.prospectPhone = String(value ?? ''); this.onChanged(); }

    onProspectAddress(value: string | number): void { this.prospectAddress = String(value ?? ''); this.onChanged(); }

    onQuotationTerms(value: string | number): void { this.quotationTerms = String(value ?? ''); this.onChanged(); }

    private readonly bookingsService =
        inject(BookingsService);

    private readonly lookup =
        inject(AccountingLookupService);

    private readonly voucherSwitches =
        inject(VoucherSwitchesService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly bikeSaleCustomers =
        inject(BikeSaleCustomerService);

    private readonly toast =
        inject(ToastService);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly destroyRef =
        inject(DestroyRef);

    // Progress dialog around Save / Approve / Post / Return /
    // Cancel / Add Customer
    private readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    //===========================================================
    // Mode and record
    //===========================================================

    mode:
        FormMode =
        'add';

    entityId:
        number =
        0;

    // uuid from the address bar (the invoice is loaded by it)
    routePublicId:
        string =
        '';

    invoice:
        SalesInvoice | null =
        null;

    defaults:
        SalesInvoiceDefaults | null =
        null;

    loading:
        boolean =
        true;

    loadError:
        string =
        '';

    // Last action error (save / post / ...) : a toast
    private actionErrorText =
        '';

    get actionError():
        string
    {
        return this.actionErrorText;
    }

    set actionError
    (
        value:
            string
    )
    {
        this.actionErrorText =
            value ?? '';

        if (this.actionErrorText)
        {
            this.toast.error(
                this.page.fullTitle,
                this.actionErrorText);
        }
    }

    //===========================================================
    // Invoice Information
    //===========================================================

    invoiceDate:
        string =
        '';

    invoiceDateValue:
        Date | null =
        null;

    warehouseId:
        number | null =
        null;

    salesPersonId:
        number | null =
        null;

    narration:
        string =
        '';

    warehouseItems:
        SelectItem[] =
        [];

    salesPersonItems:
        SelectItem[] =
        [];

    //===========================================================
    // Customer
    //===========================================================

    phoneText:
        string =
        '';

    // Live search (phone 1 / 2, name or code) : the box text,
    // the matches, the highlighted row
    customerQuery:
        string =
        '';

    customerResults:
        SalesInvoiceCustomerSearchItem[] =
        [];

    customerResultsOpen:
        boolean =
        false;

    customerActive:
        number =
        -1;

    customerSearching:
        boolean =
        false;

    private customerSearchTimer:
        ReturnType<typeof setTimeout> | null =
        null;

    private customerSearchSeq:
        number =
        0;

    // Customer card minimized : only the name row shows
    customerCollapsed =
        false;

    customer:
        SalesInvoiceCustomer | null =
        null;

    // The server's line while no customer is picked : not shown,
    // Save and Checkout say it themselves
    private static readonly CUSTOMER_REQUIRED =
        'Customer is required.';

    // (owner 2026-12-24) The Shelf and Add are open from the page
    // load, MB / SP / AC : the items can be put first. Save, Checkout
    // and the rest still wait for the customer.
    get hasCustomer():
        boolean
    {
        return !!this.customer && this.customer.CustomerId > 0;
    }

    // Items can be added : a customer is picked, or it is a
    // quotation (a prospect needs no profile; the name and phone
    // are checked on save)
    get canAddLines():
        boolean
    {
        return !this.addStopped || this.isQuotation;
    }

    // (owner 2026-12-09) Credit tab and the customer already owes :
    // the customer is picked as usual, but nothing is added (the
    // Shelf, Add and the search are closed). Cash tab : he can buy.
    get creditStopped():
        boolean
    {
        return !this.isQuotation
            && !this.isReadonly
            // In-House EMI is the company's own credit too (owner
            // 2026-12-09). Credit Card EMI is paid by the bank.
            && (this.saleTab === 'Credit' || this.saleTab === 'InHouse')
            && this.creditUsed > 0;
    }

    // Nothing can be added : Stop Sale Until Due Cleared, or a
    // credit sale to a customer who owes
    get addStopped():
        boolean
    {
        return this.saleStopped || this.creditStopped;
    }

    get addStoppedText():
        string
    {
        return this.saleStopped
            ? 'No sale for this customer until his due is cleared : nothing can be added.'
            : this.creditStopped
                ? `The customer already owes ${formatMoney(this.creditUsed)} : no ${this.saleTab === 'InHouse' ? 'In-House EMI' : 'credit sale'} until it is collected, so nothing can be added. Receive the due first, or pick the Cash tab for a cash sale.`
                : '';
    }

    // (owner 2026-12-01) Customer Profiles : Stop Sale Until Due
    // Cleared, and he owes - no sale at all, so nothing is added
    // (the Shelf, Add and the search are closed). A quotation is
    // not a sale; a saved invoice being read is not touched.
    get saleStopped():
        boolean
    {
        return !this.isQuotation
            && !this.isReadonly
            && (!!this.customer?.StopSaleOnDue || !!this.switches?.StopSaleOnDue)
            && (this.customer?.Balance ?? 0) > 0;
    }

    customerLoading:
        boolean =
        false;

    // Inline message under the phone box
    customerMessage:
        string =
        '';

    // Not found and switch 0031 ON : Add Customer is offered
    canAddWalkIn:
        boolean =
        false;

    walkInOpen:
        boolean =
        false;

    walkInName:
        string =
        '';

    walkInPhone:
        string =
        '';

    walkInAddress:
        string =
        '';

    walkInError:
        string =
        '';

    // Last phone looked up (a repeat lookup is skipped)
    private lookedUpPhone:
        string =
        '';

    //===========================================================
    // Add Items
    //===========================================================

    searchText:
        string =
        '';

    searchResults:
        SalesInvoiceProduct[] =
        [];

    searchLoading:
        boolean =
        false;

    searchOpen:
        boolean =
        false;

    // Search ran and found nothing
    searchEmpty:
        boolean =
        false;

    selectedProduct:
        SalesInvoiceProduct | null =
        null;

    qtyText:
        string =
        '1';

    // Add Items messages : toasts
    private entryErrorText =
        '';

    private entryNoteText =
        '';

    get entryError():
        string
    {
        return this.entryErrorText;
    }

    set entryError
    (
        value:
            string
    )
    {
        this.entryErrorText =
            value ?? '';

        if (this.entryErrorText)
        {
            this.toast.warning(
                'Add Items',
                this.entryErrorText);
        }
    }

    get entryNote():
        string
    {
        return this.entryNoteText;
    }

    set entryNote
    (
        value:
            string
    )
    {
        this.entryNoteText =
            value ?? '';

        if (this.entryNoteText)
        {
            this.toast.info(
                'Add Items',
                this.entryNoteText);
        }
    }

    private searchTimer?:
        number;

    private searchSeq:
        number =
        0;

    // Keyboard row in the results (-1 : none)
    searchActive:
        number =
        -1;

    // Category / sub category filters (kept between items)
    categoryId:
        number | null =
        null;

    subCategoryId:
        number | null =
        null;

    // A picked item shows its own category / sub category; the
    // filters that were set before it come back when it goes
    // (owner 2026-12-01)
    private followedFilter:
        { categoryId:number | null; subCategoryId:number | null } | null =
        null;

    categoryItems:
        SelectItem[] =
        [];

    // Product dropdown : the narrowed area (category / sub
    // category) in the warehouse; picking fills the search box
    productList:
        SalesInvoiceProduct[] =
        [];

    productItems:
        { label: string; value: number; badge: string }[] =
        [];

    productListLoading:
        boolean =
        false;

    private productListSeq:
        number =
        0;

    subCategoryItems:
        SelectItem[] =
        [];

    //===========================================================
    // Lines, discount, payments
    //===========================================================

    lines:
        EntryLine[] =
        [];

    rows:
        ItemRow[] =
        [];

    specialType:
        SalesInvoiceSpecialType =
        'None';

    specialValueText:
        string =
        '';

    // Fractional discount typed on the invoice Summary (Tk)
    fractionalText =
        '';

    readonly specialTypeItems:
        ControlSegmentItem[] =
    [
        {
            value:'None',
            text:'None'
        },
        {
            value:'Percent',
            text:'%'
        },
        {
            value:'Amount',
            text:'Tk'
        }
    ];

    // Payment Desk rows kept on the invoice
    payments:
        VoucherDebitLine[] =
        [];

    //===========================================================
    // Quote (server pricing)
    //===========================================================

    quote:
        SalesInvoiceQuote | null =
        null;

    quoteBusy:
        boolean =
        false;

    // A change is waiting for its quote
    quoteDirty:
        boolean =
        false;

    quoteFailed:
        string =
        '';

    private quoteTimer?:
        number;

    private quoteSeq:
        number =
        0;

    private quoteSubscription:
        any =
        null;

    //===========================================================
    // Change tracking
    //===========================================================

    hasChanges:
        boolean =
        false;

    // Terms & Conditions button (2026-11-21) : the lines this
    // invoice / quotation prints. Its choice is saved right after
    // the document.
    @ViewChild('documentTerms')
    documentTerms?:
        DocumentTermsComponent;

    // The choice was changed in the pop-up and is not saved yet
    termsChanged =
        false;

    // SIMB / SISP / SIAC, a quotation SQMB / SQSP / SQAC
    get termsOperation():
        string
    {
        return `${this.isQuotation ? 'SQ' : 'SI'}${this.page.pageType}`;
    }

    // The terms follow the sale type of the invoice (the tab of
    // MB, the payment term of SP / AC); a quotation has none
    get termsSaleType():
        string
    {
        return this.isQuotation ? '' : this.saleTab;
    }

    // The saved document ('' = a new one)
    get termsPublicId():
        string
    {
        return (this.isQuotation ? this.quotationRow?.PublicId : this.invoice?.PublicId) || '';
    }

    onTermsChanged():
        void
    {
        this.termsChanged = true;

        this.hasChanges = true;

        this.cdr.detectChanges();
    }

    // After the document is saved : its terms choice. The document
    // is saved even when this fails (it then prints the full set).
    private async saveTerms
    (
        publicId:
            string
    ):
        Promise<void>
    {
        const saved =
            await (this.documentTerms?.saveFor(publicId) ?? Promise.resolve(true));

        this.termsChanged = false;

        if (!saved)
        {
            this.toast.warning(
                'Terms & Conditions',
                'The document is saved, but its terms choice could not be saved : it prints the full set. Open it and choose again.'
            );
        }
    }

    private originalState:
        string =
        '';

    //===========================================================
    // Checkout (Payment Desk modal)
    //===========================================================

    checkoutOpen:
        boolean =
        false;

    // Working copy while the modal is open
    deskRows:
        VoucherDebitLine[] =
        [];

    // Rows handed to app-payment-desk (new copy on add / remove)
    deskInput:
        VoucherDebitLine[] =
        [];

    private deskSnapshot:
        string =
        '';

    deskConfirmClose:
        boolean =
        false;

    deskError:
        string =
        '';

    deskMode:
        string =
        '';

    deskLedgerCode:
        string =
        '';

    deskAmountText:
        string =
        '';

    deskModeItems:
        SelectItem[] =
        [];

    deskLedgerItems:
        SelectItem[] =
        [];

    private ledgers:
        VoucherLedger[] =
        [];

    ledgersLoaded:
        boolean =
        false;

    // Receipt Voucher : several receipt modes (CFG-MOD-004-0001)
    multiMode:
        boolean =
        false;

    //===========================================================
    // MB : registration on the invoice (2026-11-11). One type and
    // amount per chassis; Corporate : the chassis ticked.
    //===========================================================

    registrationTypeId:
        number | null =
        null;

    registrationAmount:
        number =
        0;

    registrationUnitIds:
        number[] =
        [];

    // The modal (a draft until Add / Update)
    registrationOpen:
        boolean =
        false;

    // Partial payment (owner 2026-11-23) : per chassis, less than
    // the type's minimum; the invoice charges it instead of the
    // fees (0 = the fees in full). The due is collected on
    // Registration Fees.
    registrationPartial:
        number =
        0;

    regDraftPartialOn:
        boolean =
        false;

    regDraftPartialText:
        string =
        '';

    regDraftTypeId:
        number | null =
        null;

    regDraftAmountText:
        string =
        '';

    regDraftUnitIds:
        number[] =
        [];

    regError:
        string =
        '';

    //===========================================================
    // MB : booking taken (Booking Management). Its advance is
    // paid already (Receipt Vouchers to the customer's ledger);
    // Post converts the booking, cancelling the invoice re-opens it.
    //===========================================================

    bookingId:
        number | null =
        null;

    // The booking picked (shown until the quote has it)
    bookingPick:
        OpenBooking | null =
        null;

    // Several bookings on one invoice (2026-11-22) : every booking
    // taken (bookingId = the first), and the ones ticked in the
    // pop-up before "Use selected"
    bookingIds:
        number[] =
        [];

    bookingPicks:
        OpenBooking[] =
        [];

    bookingTicked:
        number[] =
        [];

    // The customer the booking belongs to
    private bookingCustomerId =
        0;

    // Open bookings of the picked customer (2026-11-22) : offered
    // by themselves when the customer is picked; the count stays on
    // the Booking button after Skip
    openBookingCount:
        number =
        0;

    bookingPickerOpen:
        boolean =
        false;

    bookingLoading:
        boolean =
        false;

    bookingList:
        OpenBooking[] =
        [];

    bookingListError:
        string =
        '';

    //===========================================================
    // Exchange (MB; owner 2026-11-28) : the customer's old bike,
    // bought on Purchase - Used Bikes (posted, on his ledger), is
    // taken on the invoice : its value counts as paid. Post marks
    // the purchase Exchanged; cancelling the invoice frees it.
    //===========================================================

    exchangePurchaseId:
        number | null =
        null;

    exchangePick:
        ExchangeChoice | null =
        null;

    // The customer the purchase belongs to
    private exchangeCustomerId =
        0;

    exchangePickerOpen:
        boolean =
        false;

    // The purchase selected in the pop-up (taken on OK)
    exchangeTicked:
        number | null =
        null;

    exchangeLoading:
        boolean =
        false;

    exchangeList:
        ExchangeChoice[] =
        [];

    exchangeListError:
        string =
        '';

    // Reverse Registration (posted; admin) : inline panel
    reverseOpen:
        boolean =
        false;

    reverseReason:
        string =
        '';

    reverseError:
        string =
        '';

    //===========================================================
    // Cancel (inline panel, no pop-up)
    //===========================================================

    cancelOpen:
        boolean =
        false;

    cancelReason:
        string =
        '';

    cancelError:
        string =
        '';


    //===========================================================
    // Initialize / Destroy
    //===========================================================

    ngOnInit():
        void
    {
        this.initializeMode();
    }

    ngOnDestroy():
        void
    {
        this.clearTimer('search');

        this.clearTimer('quote');

        this.quoteSubscription?.unsubscribe?.();
    }

    private clearTimer
    (
        which:
            'search' | 'quote'
    ):
        void
    {
        if
        (
            which === 'search'
            &&
            this.searchTimer
        )
        {
            clearTimeout(this.searchTimer);

            this.searchTimer =
                undefined;
        }

        if
        (
            which === 'quote'
            &&
            this.quoteTimer
        )
        {
            clearTimeout(this.quoteTimer);

            this.quoteTimer =
                undefined;
        }
    }

    // Renders now, and (zoneless) also asks the app for a full pass,
    // the same pass a click would give : results that arrive from the
    // server (customer, prices) show without waiting for an event
    private refresh():
        void
    {
        this.cdr.markForCheck();

        this.cdr.detectChanges();
    }


    //===========================================================
    // Mode
    //===========================================================

    private initializeMode():
        void
    {
        const url =
            this.router.url.toLowerCase();

        this.mode =
            url.includes('/view/')
                ? 'view'
                : url.includes('/edit/')
                    ? 'edit'
                    : 'add';

        const id =
            this.resolveEntityId();

        if
        (
            id !== ''
            &&
            this.mode !== 'add'
        )
        {
            this.routePublicId =
                id;

            if
            (
                this.isQuotation
            )
            {
                this.loadQuotation();

                return;
            }

            this.loadEntity();

            return;
        }

        this.mode =
            'add';

        this.initializeNew();
    }

    // The uuid in the address bar ('' = add)
    private resolveEntityId():
        string
    {
        let current:
            ActivatedRoute | null =
            this.route;

        while
        (
            current
        )
        {
            const id =
                (current.snapshot.paramMap.get('id') ?? '').trim();

            if
            (
                id !== ''
            )
            {
                return id;
            }

            current =
                current.parent;
        }

        return '';
    }

    get isAddMode():
        boolean
    {
        return this.mode === 'add';
    }

    get isEditMode():
        boolean
    {
        return this.mode === 'edit';
    }

    get isViewMode():
        boolean
    {
        return this.mode === 'view';
    }

    // Branch Assignment (user not allotted to the branch) or
    // Business Configuration (branch does not run the line) :
    // nothing can be entered or done on this page here
    get branchBlocked():
        boolean
    {
        return !!this.defaults
            &&
            (
                !this.defaults.UserAllottedToBranch
                ||
                !this.defaults.BranchRunsLine
            );
    }

    get branchBlockMessage():
        string
    {
        return this.defaults?.BranchLineMessage
            || 'This page is blocked for this branch.';
    }

    // Add, or Edit of a draft
    get isEditable():
        boolean
    {
        if
        (
            this.isQuotation
        )
        {
            return !this.loading
                &&
                !this.loadError
                &&
                !this.branchBlocked
                &&
                (
                    this.isAddMode
                    ||
                    (
                        this.isEditMode
                        &&
                        this.quotationRow?.Status === 'Open'
                        &&
                        !this.quotationRow?.HeldByInvoiceNo
                    )
                );
        }

        return !this.loading
            &&
            !this.loadError
            &&
            !this.branchBlocked
            &&
            (
                this.isAddMode
                ||
                (
                    this.isEditMode
                    &&
                    this.status === 'Draft'
                )
            );
    }

    get isReadonly():
        boolean
    {
        return !this.isEditable;
    }

    get status():
        string
    {
        if
        (
            this.isQuotation
        )
        {
            return this.quotationRow?.Status
                ??
                'Open';
        }

        return this.invoice?.Status
            ??
            'Draft';
    }

    get switches():
        SalesInvoiceSwitches | null
    {
        return this.defaults?.Switches
            ??
            null;
    }

    //===========================================================
    // Sale Rules (read only) : how this page behaves, from the
    // System Configurations switches and the VAT setup
    //===========================================================

    get saleRules():
        { icon: string; label: string; value: string; tone: 'ok' | 'off' | 'warn' }[]
    {
        const s =
            this.switches;

        if (!s)
        {
            return [];
        }

        const percent =
            (value: number | null) =>
                value !== null && value !== undefined && value > 0
                    ? `Up to ${value}%`
                    : 'Allowed';

        const vatSince =
            this.defaults?.VatApplicableSince
                ? ` since ${this.displayDate(this.defaults.VatApplicableSince)}`
                : '';

        return [
            {
                icon: 'fa-regular fa-credit-card',
                label: 'Credit Sale',
                value: !s.AllowCreditSale ? 'Cash only' : this.owesBlockText ? 'Blocked : customer owes' : (s.EnforceCreditLimit ? 'Within credit limit' : 'Allowed'),
                tone: s.AllowCreditSale && !this.owesBlockText ? 'ok' : 'off'
            },
            {
                icon: 'fa-regular fa-pen-to-square',
                label: 'Edit Price',
                value: s.AllowPriceEdit ? percent(s.MaxPriceEditPercent) : 'Locked',
                tone: s.AllowPriceEdit ? 'ok' : 'off'
            },
            {
                icon: 'fa-solid fa-percent',
                label: 'Special Discount',
                // MB : Taka limit; SP / AC : % limit
                value: s.AllowDiscount && this.canGiveSpecial
                    ? (s.MaxDiscountTk != null && s.MaxDiscountTk > 0 ? `Up to Tk ${formatMoney(s.MaxDiscountTk)}` : percent(s.MaxDiscountPercent))
                    : 'Not allowed',
                tone: s.AllowDiscount && this.canGiveSpecial ? 'ok' : 'off'
            },
            {
                icon: 'fa-solid fa-boxes-stacked',
                label: 'Stock',
                value: s.AllowSaleWithoutStock ? 'Sale without stock' : 'Stock required',
                tone: s.AllowSaleWithoutStock ? 'warn' : 'ok'
            },
            {
                icon: 'fa-solid fa-shield-halved',
                label: 'Below Cost',
                value: s.BlockSaleBelowCost ? 'Blocked' : 'Allowed',
                tone: s.BlockSaleBelowCost ? 'ok' : 'warn'
            },
            {
                icon: 'fa-solid fa-scale-balanced',
                label: 'VAT',
                value: this.defaults?.VatApplicable ? `Applicable${vatSince}` : 'Not applicable',
                tone: this.defaults?.VatApplicable ? 'ok' : 'off'
            },
        ];
    }

    get pageTitle():
        string
    {
        switch
        (
            this.mode
        )
        {
            case 'add':
                return this.page.fullTitle;

            case 'edit':
                return `Update ${this.page.fullTitle}`;

            default:
                return `View ${this.page.fullTitle}`;
        }
    }

    get pageSubtitle():
        string
    {
        if (this.isQuotation)
        {
            return 'Sales quotation : Open -> Converted (its invoice posted) / Cancelled · no stock, no payment';
        }

        return this.switches && !this.switches.PostOnApproval
            ? 'Counter sale : saving posts the invoice and its receipt'
            : 'Sales invoice : Draft -> Approved (approving posts it)';
    }


    //===========================================================
    // Load : new invoice
    //===========================================================

    private initializeNew():
        void
    {
        this.loading =
            true;

        this.loadError =
            '';

        this.refresh();

        // Receipt accounts and voucher switches do not need the
        // defaults : asked at the same time (the page opened slowly
        // when every call waited for the one before)
        this.loadPaymentSetup();

        // The last defaults of this page (today) : the form opens at
        // once with them, the fresh ones follow quietly
        const cacheKey =
            `${this.page.pageType}|${toIsoDate(new Date())}`;

        const cached =
            SALES_INVOICE_DEFAULTS_CACHE.get(cacheKey) ?? null;

        if
        (
            cached
        )
        {
            this.openNewWith(cached);
        }

        this.salesInvoiceService
            .getDefaults()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    defaults =>
                    {
                        SALES_INVOICE_DEFAULTS_CACHE.set(cacheKey, defaults);

                        if
                        (
                            !cached
                        )
                        {
                            this.openNewWith(defaults);

                            return;
                        }

                        // Opened with the kept defaults : the fresh
                        // options, switches and number preview. The
                        // header is filled again only while nothing
                        // was entered and the branch / warehouse
                        // changed.
                        const sameHeader =
                            defaults.Branch?.BranchId === cached.Branch?.BranchId
                            &&
                            defaults.Warehouses.some(x => x.WarehouseId === this.warehouseId);

                        const untouched =
                            !this.hasChanges
                            &&
                            this.lines.length === 0
                            &&
                            !this.customer;

                        if
                        (
                            !sameHeader
                            &&
                            untouched
                        )
                        {
                            this.openNewWith(defaults);

                            return;
                        }

                        this.applyDefaults(
                            defaults,
                            false
                        );

                        this.refresh();
                    },

                error:
                    error =>
                    {
                        if
                        (
                            cached
                        )
                        {
                            return;
                        }

                        this.loading =
                            false;

                        this.loadError =
                            this.errorText(error, 'The sales invoice defaults could not be loaded.');

                        this.refresh();
                    }
            });
    }

    private openNewWith
    (
        defaults:
            SalesInvoiceDefaults
    ):
        void
    {
        this.applyDefaults(
            defaults,
            true
        );

        this.resetEntry();

        this.loading =
            false;

        this.setInitialState();

        this.pickReturnedCustomer();

        this.loadEnquiryLink(0);

        this.takeQuotationFromRoute();
    }

    // Defaults : options, switches, flags; fill = also the header
    // fields of a new invoice
    private applyDefaults
    (
        defaults:
            SalesInvoiceDefaults,
        fill:
            boolean
    ):
        void
    {
        this.defaults =
            defaults;

        this.categoryItems =
            (defaults.Categories ?? []).map
            (
                category =>
                ({
                    label:
                        category.Name,
                    value:
                        category.Id
                })
            );

        this.categoryId =
            null;

        this.subCategoryId =
            null;

        this.buildSubCategoryItems();

        this.warehouseItems =
            defaults.Warehouses.map
            (
                warehouse =>
                ({
                    label:
                        warehouse.IsDefault
                            ? `${warehouse.WarehouseName} (default)`
                            : warehouse.WarehouseName,
                    value:
                        warehouse.WarehouseId
                })
            );

        this.salesPersonItems =
            defaults.SalesPersons.map
            (
                person =>
                ({
                    label:
                        person.UserName && person.UserName !== person.DisplayName
                            ? `${person.DisplayName} (${person.UserName})`
                            : person.DisplayName || person.UserName,
                    value:
                        person.UserProfileId
                })
            );

        this.toastDefaultsIssue();

        if
        (
            !fill
        )
        {
            return;
        }

        this.setInvoiceDate(
            defaults.InvoiceDate || defaults.Today
        );

        this.warehouseId =
            defaults.DefaultWarehouseId
            ??
            defaults.Warehouses.find(x => x.IsDefault)?.WarehouseId
            ??
            defaults.Warehouses[0]?.WarehouseId
            ??
            null;

        this.salesPersonId =
            defaults.DefaultSalesPersonId > 0
                ? defaults.DefaultSalesPersonId
                : null;

        this.saleType =
            'Regular';

        this.paymentTerm =
            'Cash';

        // New invoice : the Fractional Discount switch's Default
        // Value (also set by resetEntry; this covers the order
        // where the defaults arrive after the reset)
        this.fractionalText =
            this.defaultFractionalText;

        this.emiAccountCode =
            '';

        this.loadProductList();
    }

    // Branch not allotted / not running the line, or no number
    // for the date : told once by a toast
    private toastDefaultsIssue():
        void
    {
        if (this.branchBlocked)
        {
            this.toast.error(
                this.page.fullTitle,
                this.branchBlockMessage);

            return;
        }

        if (this.periodError)
        {
            this.toast.warning(
                this.page.fullTitle,
                this.periodError);
        }
    }

    private resetEntry():
        void
    {
        this.invoice =
            null;

        this.prospectName = '';
        this.prospectPhone = '';
        this.prospectAddress = '';
        this.quotationTerms = '';
        this.quotationLinkId = null;
        this.quotationLinkNo = '';

        this.narration =
            '';

        this.phoneText =
            '';

        this.customer =
            null;

        this.customerMessage =
            '';

        this.canAddWalkIn =
            false;

        this.lookedUpPhone =
            '';

        this.closeWalkIn();

        this.lines =
            [];

        this.payments =
            [];

        this.specialType =
            'None';

        this.specialValueText =
            '';

        // Fractional Discount switch's Default Value (owner
        // 2026-11-11); staff can change or clear it
        this.fractionalText =
            this.defaultFractionalText;

        this.registrationTypeId =
            null;

        this.registrationAmount =
            0;

        this.registrationPartial =
            0;

        this.registrationUnitIds =
            [];

        this.registrationOpen =
            false;

        this.clearBooking(false);

        this.reverseOpen =
            false;

        this.quote =
            null;

        this.quoteDirty =
            false;

        this.quoteFailed =
            '';

        this.actionError =
            '';

        this.clearProductEntry();

        // no customer : no credit sale
        this.dropCredit();
        // the customer box (its search text), the bike entry
        // (model, colour, chassis, the bike card)
        this.customerQuery = '';

        this.closeCustomerResults();

        this.openBookingCount = 0;

        this.customerCollapsed = false;

        this.addCkdReasonOpen = false;

        this.bikeViewOnly = false;

        this.bikeEditUnitId = null;

        this.bikeModelId = null;

        this.bikeColor = '';

        this.bikeUnitId = null;

        this.bikeShelfOpen = false;

        this.rebuildRows();
    }


    //===========================================================
    // Load : saved invoice (Edit / View)
    //===========================================================

    private loadEntity():
        void
    {
        this.loading =
            true;

        this.loadError =
            '';

        this.refresh();

        this.salesInvoiceService
            .getById(this.routePublicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    invoice =>
                    {
                        // Internal id (actions use it; links use the uuid)
                        this.entityId =
                            invoice.SalesInvoiceId;

                        // Only a draft is edited; others open in View
                        if
                        (
                            this.isEditMode
                            &&
                            invoice.Status !== 'Draft'
                        )
                        {
                            this.mode =
                                'view';
                        }

                        this.salesInvoiceService
                            .getDefaults(invoice.InvoiceDate)
                            .pipe(takeUntilDestroyed(this.destroyRef))
                            .subscribe
                            ({
                                next:
                                    defaults =>
                                    {
                                        this.applyDefaults(
                                            defaults,
                                            false
                                        );

                                        this.fillFromInvoice(
                                            invoice
                                        );
                                    },

                                // The invoice still shows (no flags :
                                // workflow buttons stay hidden)
                                error:
                                    () =>
                                    {
                                        this.fillFromInvoice(
                                            invoice
                                        );
                                    }
                            });
                    },

                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.loadError =
                            error instanceof HttpErrorResponse && error.status === 404
                                ? 'Sales invoice not found.'
                                : this.errorText(error, 'The sales invoice could not be loaded.');

                        this.refresh();
                    }
            });
    }

    private fillFromInvoice
    (
        invoice:
            SalesInvoice
    ):
        void
    {
        this.invoice =
            invoice;

        this.setInvoiceDate(
            invoice.InvoiceDate
        );

        this.warehouseId =
            invoice.WarehouseId || null;

        this.loadProductList();

        this.salesPersonId =
            invoice.SalesPersonId;

        // The saved warehouse / person may be inactive now : keep
        // them in the lists so they show
        if
        (
            invoice.WarehouseId
            &&
            !this.warehouseItems.some(x => x.value === invoice.WarehouseId)
        )
        {
            this.warehouseItems =
            [
                ...this.warehouseItems,
                {
                    label:invoice.WarehouseName || `Warehouse ${invoice.WarehouseId}`,
                    value:invoice.WarehouseId
                }
            ];
        }

        if
        (
            invoice.SalesPersonId
            &&
            !this.salesPersonItems.some(x => x.value === invoice.SalesPersonId)
        )
        {
            this.salesPersonItems =
            [
                ...this.salesPersonItems,
                {
                    label:invoice.SalesPersonName || `User ${invoice.SalesPersonId}`,
                    value:invoice.SalesPersonId
                }
            ];
        }

        this.narration =
            invoice.Narration;

        this.phoneText =
            invoice.CustomerPhone;

        this.lookedUpPhone =
            invoice.CustomerPhone;

        // Customer card from the saved invoice (Edit refreshes it
        // with a look-up below : balance, membership)
        this.customer =
        {
            Found:true,
            CustomerId:invoice.CustomerId,
            CustomerCode:invoice.CustomerCode,
            DisplayName:invoice.CustomerName,
            Name:invoice.CustomerName,
            Phone:invoice.CustomerPhone,
            Address:invoice.CustomerAddress,
            CustomerType:invoice.CustomerType,
            IsWalkIn:invoice.CustomerIsWalkIn,
            CustomerTag:invoice.CustomerTag || (invoice.CustomerIsWalkIn ? 'Walk-in' : invoice.CustomerType),
            // A corporate invoice's customer was corporate (the
            // look-up below refreshes it)
            IsCorporate:invoice.SaleType === 'Corporate',
            IsActive:true,
            ReceivableLedgerCode:invoice.ReceivableLedgerCode,
            Balance:0,
            BalanceSide:'',
            CreditLimit:0,
            Membership:
                invoice.MembershipId
                    ? {
                        MembershipId:invoice.MembershipId,
                        MembershipNo:invoice.MembershipNo,
                        CardName:invoice.MembershipCardName,
                        SpDiscountPercent:invoice.MembershipDiscountPercent,
                        DiscountLedgerCode:'',
                        ExpiryDate:''
                    }
                    : null,
            CanAddWalkIn:false,
            Message:''
        };

        this.saleType =
            invoice.SaleType === 'Corporate'
                ? 'Corporate'
                : 'Regular';

        this.creditAmount =
            invoice.PaymentTerm === 'Credit'
                ? roundMoney(invoice.CreditAmount ?? 0)
                : 0;
        // Payment term ('' = saved before the terms : by the balance)
        this.paymentTerm =
            invoice.PaymentTerm === 'EMI' || invoice.PaymentTerm === 'Credit' || invoice.PaymentTerm === 'Cash'
                ? invoice.PaymentTerm
                : (invoice.DueAmount > 0 ? 'Credit' : 'Cash');

        this.emiAccountCode =
            invoice.EmiAccountCode ?? '';

        this.emiAccountName =
            invoice.EmiAccountName ?? '';

        this.emiType =
            invoice.EmiType || 'CreditCard';

        this.emiPlanCode =
            invoice.EmiPlanCode ?? '';

        this.emiMonths =
            Number(invoice.EmiMonths) || 0;

        this.emiRegistrationIn =
            invoice.EmiRegistrationIn === 'Company' ? 'Company' : 'Customer';

        if (this.emiType === 'InHouse')
        {
            this.loadEmiPlans();
        }

        // An item added : the customer card minimizes (more room)
        // View / edit : the customer card opens in full (it still
        // minimizes itself when an item is added in edit mode)
        this.customerCollapsed = false;

        this.lines =
            invoice.Lines.map
            (
                line =>
                    this.entryFromLine(
                        line
                    )
            );

        this.payments =
            invoice.Payments.map
            (
                row =>
                ({
                    ...row,
                    Verified:true
                })
            );

        this.specialType =
            invoice.InvoiceSpecialType;

        this.specialValueText =
            invoice.InvoiceSpecialType !== 'None' && invoice.InvoiceSpecialValue > 0
                ? String(invoice.InvoiceSpecialValue)
                : '';

        this.fractionalText =
            invoice.FractionalDiscount > 0
                ? String(invoice.FractionalDiscount)
                : '';

        // MB : registration (a reversed one is not taken again)
        const registered =
            invoice.RegistrationStatus === 'Active'
            &&
            !!invoice.RegistrationTypeId;

        this.registrationTypeId =
            registered
                ? invoice.RegistrationTypeId ?? null
                : null;

        this.registrationAmount =
            registered
                ? invoice.RegistrationAmount ?? 0
                : 0;

        this.registrationPartial =
            registered
                ? invoice.RegistrationPartialAmount ?? 0
                : 0;

        this.registrationUnitIds =
            registered
                ? invoice.Lines
                    .filter(line => !!line.IsRegistered && !!line.MotorBikeUnitId)
                    .map(line => line.MotorBikeUnitId as number)
                : [];

        this.registrationOpen =
            false;

        // MB : the Sales Enquiry of the sale (Enquiry Driven
        // Customer Setup)
        this.enquiryId =
            invoice.SalesEnquiryId ?? null;

        this.enquiryNo =
            invoice.SalesEnquiryNo ?? '';

        this.loadEnquiryLink(invoice.SalesInvoiceId);

        // MB : the booking taken (advance paid already)
        this.bookingId =
            invoice.BookingId ?? null;

        this.bookingCustomerId =
            invoice.BookingId ? invoice.CustomerId : 0;

        this.bookingPick =
            invoice.BookingId
                ? {
                    BookingId:invoice.BookingId,
                    BookingNo:invoice.BookingNo ?? '',
                    BookingDate:'',
                    MotorBikeId:0,
                    ModelName:'',
                    Lines:[],
                    AdvanceAmount:invoice.BookingAdvance ?? 0,
                    IsExpired:false,
                    ValidUntil:'',
                    HeldByInvoiceNo:''
                }
                : null;

        // (one row stands for all : its number lists them, its
        // advance is their total)
        this.bookingIds =
            invoice.BookingIds?.length
                ? [...invoice.BookingIds]
                : invoice.BookingId ? [invoice.BookingId] : [];

        this.bookingPicks =
            this.bookingPick ? [this.bookingPick] : [];

        this.bookingPickerOpen =
            false;

        // MB : Exchange - the purchase taken (value paid already)
        this.exchangePurchaseId =
            invoice.ExchangePurchaseId ?? null;

        this.exchangeCustomerId =
            invoice.ExchangePurchaseId ? invoice.CustomerId : 0;

        this.exchangePick =
            invoice.ExchangePurchaseId
                ? {
                    UsedBikePurchaseId:invoice.ExchangePurchaseId,
                    PurchaseNo:invoice.ExchangePurchaseNo ?? '',
                    PurchaseDate:'',
                    BranchName:'',
                    BikeCount:0,
                    Bikes:'',
                    TotalAmount:invoice.ExchangeAmount ?? 0,
                    UsedAmount:0,
                    LeftAmount:invoice.ExchangeAmount ?? 0
                }
                : null;

        this.exchangePickerOpen =
            false;

        this.quotationLinkId =
            invoice.QuotationId ?? null;

        this.quotationLinkNo =
            invoice.QuotationNo ?? '';

        this.reverseOpen =
            false;

        this.quote =
            null;

        this.rebuildRows();

        this.loading =
            false;

        this.setInitialState();

        // view mode too : Print on a Draft / Approved invoice
        this.loadDraftPrintSwitch();

        if
        (
            this.isEditable
        )
        {
            this.loadPaymentSetup();

            this.refreshCustomer();

            this.runQuote();
        }
        else
        {
            // View : the Customer card showed Receivable 0.00 and
            // "Cash only" for every customer (owner test 2026-12-09).
            // The figures are read; the card of the sale stays.
            this.refreshCustomer(true);
        }
    }

    private entryFromLine
    (
        line:
            SalesInvoiceLine
    ):
        EntryLine
    {
        const price =
            line.PriceEdited
                ? line.UnitPrice
                : null;

        const special =
            line.SpecialDiscountPercent > 0
                ? line.SpecialDiscountPercent
                : null;

        const specialTk =
            line.SpecialDiscountTk > 0
                ? line.SpecialDiscountTk
                : null;

        return {
            ProductId:line.ProductId,
            ProductCode:line.ProductCode,
            PartNumber:line.PartNumber,
            ProductName:line.ProductName,
            ProductType:line.ProductType,
            Unit:line.Unit,
            Quantity:line.Quantity,
            UnitPrice:price,
            SpecialPercent:special,
            SpecialTk:specialTk,
            specialMode:specialTk != null ? 'Tk' : '%',
            OnHand:line.OnHand,
            Mrp:line.Mrp,
            qtyText:this.qtyString(line.Quantity),
            priceText:price != null ? String(price) : '',
            specialText:specialTk != null ? String(specialTk) : special != null ? String(special) : '',
            MotorBikeUnitId:line.MotorBikeUnitId ?? null,
            ChassisNo:line.ChassisNo ?? '',
            EngineNo:line.EngineNo ?? '',
            IsElectric:!!line.IsElectric,
            ColorName:line.ColorName ?? '',
            ManufactureYear:line.ManufactureYear ?? null,
            CkdStatus:line.CkdStatus ?? '',
            GiftHold:line.GiftHold ?? '',
            MembershipCardId:line.MembershipCardId ?? null
        };
    }

    // Edit : the customer's balance, credit limit and membership
    // figuresOnly (View) : only the balance and the credit limit;
    // the membership of the sale is kept
    private refreshCustomer
    (
        figuresOnly = false
    ):
        void
    {
        const phone =
            this.phoneText;

        if
        (
            !isCustomerPhone(phone)
        )
        {
            return;
        }

        this.salesInvoiceService
            .lookupCustomer(phone, this.invoiceDate)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    result =>
                    {
                        if
                        (
                            result.Found
                            &&
                            result.CustomerId === this.customer?.CustomerId
                        )
                        {
                            this.customer =
                                figuresOnly && this.customer
                                    ? {
                                        ...this.customer,
                                        Balance:result.Balance,
                                        BalanceSide:result.BalanceSide,
                                        CreditLimit:result.CreditLimit
                                    }
                                    : result;

                            this.refresh();
                        }
                    },

                error:
                    () =>
                    {
                        // The saved card stays
                    }
            });
    }


    //===========================================================
    // Allow Draft Print (0116 / 0117 / 0118) : read for a saved
    // invoice in any mode (the payment setup is not loaded on view)
    //===========================================================
    private loadDraftPrintSwitch():
        void
    {
        const code =
            this.page.switches.PRINT_DRAFT;

        if (!code)
        {
            return;
        }

        void this.voucherSwitches
            .load()
            .then
            (
                switches =>
                {
                    this.draftPrintOn =
                        switchOn(switches, code.toUpperCase(), false);

                    this.refresh();
                }
            );
    }


    //===========================================================
    // Payment setup : money ledgers + RV multi mode switch
    //===========================================================

    private loadPaymentSetup():
        void
    {
        if
        (
            this.ledgersLoaded
        )
        {
            return;
        }

        this.lookup
            .getLedgers(true)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    ledgers =>
                    {
                        this.ledgers =
                            ledgers ?? [];

                        this.ledgersLoaded =
                            true;

                        this.refresh();
                    },

                error:
                    () =>
                    {
                        this.ledgers =
                            [];

                        this.ledgersLoaded =
                            true;

                        this.refresh();
                    }
            });

        void this.voucherSwitches
            .load()
            .then
            (
                switches =>
                {
                    // Missing switch = one receipt mode (RV page)
                    this.multiMode =
                        switchOn(switches, VOUCHER_SWITCH.RV_MULTI_MODE, false);

                    // Allow Draft Print (0116 / 0117 / 0118)
                    this.draftPrintOn =
                        !!this.page.switches.PRINT_DRAFT
                        &&
                        switchOn(switches, this.page.switches.PRINT_DRAFT.toUpperCase(), false);

                    this.refresh();
                }
            );
    }


    //===========================================================
    // Ribbon (branch, financial year, status)
    //===========================================================

    get branchName():
        string
    {
        return this.invoice?.BranchName
            ||
            this.defaults?.Branch?.BranchName
            ||
            '';
    }

    get financialYearText():
        string
    {
        return this.defaults?.FinancialYearName
            ||
            this.defaults?.FinancialYearCode
            ||
            'Not set';
    }

    // Why no number can be given (no open year, inactive branch)
    get periodError():
        string
    {
        return this.isAddMode
            &&
            this.defaults
            &&
            !this.defaults.NextNumberPreview
                ? (this.defaults.Message || 'No invoice number can be given for this date.')
                : '';
    }

    get statusClass():
        string
    {
        return `si-status si-status-${(this.invoice ? this.status : 'new').toLowerCase()}`;
    }

    get invoiceNoText():
        string
    {
        if
        (
            this.isQuotation
        )
        {
            return this.quotationRow?.QuotationNo
                ||
                `${this.page.prefix}-... (on save)`;
        }

        return this.invoice?.InvoiceNo
            ||
            this.defaults?.NextNumberPreview
            ||
            '';
    }


    //===========================================================
    // Date (today; earlier with 0028; never later)
    //===========================================================

    get maxDate():
        Date | null
    {
        return fromIsoDate(
            this.defaults?.Today
            ||
            toIsoDate(new Date())
        );
    }

    get minDate():
        Date | null
    {
        // Back Dated ON : any day of the open year (server checks)
        return this.switches?.BackDatedSales
            ? null
            : this.maxDate;
    }

    get dateLocked():
        boolean
    {
        return this.isReadonly
            ||
            !this.switches?.BackDatedSales;
    }

    private setInvoiceDate
    (
        iso:
            string
    ):
        void
    {
        this.invoiceDate =
            (iso ?? '').substring(0, 10);

        this.invoiceDateValue =
            fromIsoDate(
                this.invoiceDate
            );
    }

    onDateChange
    (
        value:
            Date | null
    ):
        void
    {
        if
        (
            !value
            ||
            this.isReadonly
        )
        {
            return;
        }

        const iso =
            toIsoDate(value);

        if
        (
            iso === this.invoiceDate
        )
        {
            return;
        }

        const today =
            this.defaults?.Today
            ||
            toIsoDate(new Date());

        if
        (
            iso > today
        )
        {
            this.actionError =
                'The invoice date cannot be later than today.';

            this.setInvoiceDate(
                this.invoiceDate
            );

            this.refresh();

            return;
        }

        this.actionError =
            '';

        this.setInvoiceDate(
            iso
        );

        this.bookingsFollowDate();

        this.exchangeFollowsDate();

        // Number preview, VAT applicability and membership follow

        // the date
        this.salesInvoiceService
            .getDefaults(iso)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    defaults =>
                    {
                        this.applyDefaults(
                            defaults,
                            false
                        );

                        this.refresh();
                    },

                error:
                    () =>
                    {
                        // Keep the old preview; the server checks on save
                    }
            });

        this.refreshCustomer();

        this.onChanged();
    }

    onWarehouseChange
    (
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || null;

        if
        (
            id === this.warehouseId
        )
        {
            return;
        }

        this.warehouseId =
            id;

        // Stock and MRP are per warehouse
        this.clearProductEntry();

        this.loadProductList();

        // MB quotation : chassis are per warehouse
        if
        (
            this.isMbQuotation
        )
        {
            this.unitPicks =
                {};

            this.unitStock =
                [];

            this.unitStockWarehouse =
                null;

            if (this.specificUnits) { this.loadUnitStock(); }

            this.buildUnitChoices();
        }

        this.onChanged();
    }

    onSalesPersonChange
    (
        value:
            any
    ):
        void
    {
        this.salesPersonId =
            Number(value) || null;

        this.checkForChanges();
    }

    onNarrationChange
    (
        value:
            string | number
    ):
        void
    {
        this.narration =
            String(value ?? '');

        this.checkForChanges();
    }


    //===========================================================
    // Customer : live search (3+ characters, 300 ms after the
    // last key). Digits only = a phone : 11 digits look it up at
    // once (and offer Add Customer when new). Arrow keys + Enter
    // pick a match; Esc closes the list.
    //===========================================================

    get customerBoxText():
        string
    {
        return this.customerQuery !== ''
            ? this.customerQuery
            : this.phoneText;
    }

    onCustomerQuery
    (
        value:
            string | number
    ):
        void
    {
        const text =
            String(value ?? '').substring(0, 60);

        this.customerQuery =
            text;

        const digitsOnly =
            /^[\d\s-]*$/.test(text);

        const digits =
            text.replace(/\D/g, '');

        // Typing only filters : nothing is selected until a
        // row is picked from the list
        this.phoneText =
            digitsOnly
                ? digits.substring(0, 11)
                : '';

        if (this.customer)
        {
            this.customer =
                null;

            this.lookedUpPhone =
                '';

            this.onChanged();
        }

        this.customerMessage =
            '';

        this.canAddWalkIn =
            false;

        this.closeWalkIn();

        this.scheduleCustomerSearch(
            text);

        this.refresh();
    }

    // Search button of the plain customer box : the list under
    // the box opens at once
    searchCustomerNow():
        void
    {
        if (this.customer || !this.isEditable)
        {
            return;
        }

        if (this.customerQuery.trim().length < 3)
        {
            this.customerMessage =
                'Type at least 3 letters or digits of the phone or name, then press Search.';

            this.refresh();

            return;
        }

        this.customerMessage =
            '';

        this.scheduleCustomerSearch(this.customerQuery);

        this.refresh();
    }


    private scheduleCustomerSearch
    (
        text:
            string
    ):
        void
    {
        if (this.customerSearchTimer)
        {
            clearTimeout(this.customerSearchTimer);

            this.customerSearchTimer =
                null;
        }

        const term =
            text.trim();

        if (term.length < 3)
        {
            this.customerSearchSeq++;

            this.closeCustomerResults();

            return;
        }

        this.customerSearchTimer =
            setTimeout(
                () =>
                {
                    this.customerSearchTimer =
                        null;

                    this.runCustomerSearch(term);
                },
                300);
    }

    private runCustomerSearch
    (
        term:
            string
    ):
        void
    {
        const seq =
            ++this.customerSearchSeq;

        this.customerSearching =
            true;

        this.refresh();

        this.salesInvoiceService
            .searchCustomers(term)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    items =>
                    {
                        if (seq !== this.customerSearchSeq)
                        {
                            return;
                        }

                        this.customerSearching =
                            false;

                        this.customerResults =
                            items ?? [];

                        // A full phone nobody has : offer Add Customer
                        if
                        (
                            this.customerResults.length === 0
                            &&
                            isCustomerPhone(this.phoneText)
                        )
                        {
                            this.closeCustomerResults();

                            this.customerMessage =
                                'No customer with this phone.';

                            this.canAddWalkIn =
                                !!this.switches?.AllowWalkInCustomers;

                            this.refresh();

                            return;
                        }

                        this.customerResultsOpen =
                            true;

                        this.customerActive =
                            this.customerResults.length > 0 ? 0 : -1;

                        this.refresh();
                    },

                error:
                    error =>
                    {
                        if (seq !== this.customerSearchSeq)
                        {
                            return;
                        }

                        this.customerSearching =
                            false;

                        this.closeCustomerResults();

                        this.customerMessage =
                            this.errorText(error, 'The customer search failed.');

                        this.refresh();
                    }
            });
    }

    closeCustomerResults():
        void
    {
        this.customerResultsOpen =
            false;

        this.customerResults =
            [];

        this.customerActive =
            -1;

        this.customerSearching =
            false;
    }

    onCustomerKey
    (
        event:
            KeyboardEvent
    ):
        void
    {
        if (!this.customerResultsOpen)
        {
            return;
        }

        const count =
            this.customerResults.length;

        if (event.key === 'ArrowDown' && count > 0)
        {
            event.preventDefault();

            this.customerActive =
                (this.customerActive + 1) % count;

            this.refresh();
        }
        else if (event.key === 'ArrowUp' && count > 0)
        {
            event.preventDefault();

            this.customerActive =
                (this.customerActive - 1 + count) % count;

            this.refresh();
        }
        else if (event.key === 'Escape')
        {
            event.preventDefault();

            this.closeCustomerResults();

            this.refresh();
        }
    }

    onCustomerEnter():
        void
    {
        if
        (
            this.customerResultsOpen
            &&
            this.customerActive >= 0
            &&
            this.customerResults[this.customerActive]
        )
        {
            this.pickCustomer(
                this.customerResults[this.customerActive]);

            return;
        }
    }

    // Closes after a click on a row has been handled
    onCustomerBlur():
        void
    {
        setTimeout(
            () =>
            {
                this.closeCustomerResults();

                this.refresh();
            },
            150);
    }

    pickCustomer
    (
        item:
            SalesInvoiceCustomerSearchItem
    ):
        void
    {
        if (this.customerSearchTimer)
        {
            clearTimeout(this.customerSearchTimer);

            this.customerSearchTimer =
                null;
        }

        this.customerSearchSeq++;

        this.closeCustomerResults();

        this.customerQuery =
            item.DisplayName || item.CustomerName;

        this.phoneText =
            item.Phone1;

        this.lookedUpPhone =
            '';

        // The credit check is told once, after the re-pricing for
        // this customer (only when there are items to owe for)
        this.creditToastPending =
            this.lines.length > 0;

        this.findCustomer();
    }

    //===========================================================
    // New customer : Customer Profiles opens with a returnUrl
    // (Motor Bikes : Inbound; Spare Parts / Accessories : Outside);
    // after saving it comes back with ?customerPhone=
    //===========================================================

    openNewCustomer():
        void
    {
        if (!this.isEditable || this.customer)
        {
            return;
        }

        // MB : the tab comes back too (?saleType=Corporate)
        const corporate =
            this.isBikes && this.saleType === 'Corporate';

        // the enquiry picked comes back too (?enquiry=12)
        const backParams =
            [
                corporate ? 'saleType=Corporate' : '',
                this.showEnquiry && this.enquiryId ? `enquiry=${this.enquiryId}` : '',

                // back from Customer Profiles : it does not open by itself again
                this.showEnquiry ? 'newcust=1' : ''
            ]
            .filter(x => x !== '');

        const back =
            this.router.url.split('?')[0]
            +
            (backParams.length > 0 ? '?' + backParams.join('&') : '');

        const phone =
            isCustomerPhone(this.phoneText)
                ? this.phoneText
                : '';

        // the enquirer himself becomes the customer : his name too
        const enquirer =
            this.showEnquiry ? this.enquiryPicked : null;

        void this.router.navigate(
            [
                '/settings/client-settings/customer-profiles/add'
            ],
            {
                queryParams:
                {
                    type:
                        this.newCustomerType,

                    returnUrl:
                        back,

                    phone:
                        phone || null,

                    name:
                        enquirer && enquirer.EnquiryFor !== 'Referrer' && phone && enquirer.EnquirerMobile === phone
                            ? enquirer.EnquirerName || null
                            : null,

                    // MB : the customer's category follows the tab
                    // (Individual / Corporate) and is locked there
                    category:
                        this.isBikes
                            ? (corporate ? 'Corporate' : 'Individual')
                            : null
                }
            }
        );
    }

    get newCustomerType():
        'Inbound' | 'Outside'
    {
        return this.isBikes
            ? 'Inbound'
            : 'Outside';
    }

    // Add mode only : picks the customer just saved, then removes
    // ?customerPhone= from the address bar
    private pickReturnedCustomer():
        void
    {
        const phone =
            String(
                this.route.snapshot.queryParamMap.get('customerPhone')
                ??
                ''
            ).trim();

        // MB : back from a Corporate customer : the Corporate tab
        const corporateBack =
            this.isBikes
            &&
            this.route.snapshot.queryParamMap.get('saleType') === 'Corporate';

        if (!phone && !corporateBack)
        {
            return;
        }

        if (corporateBack && this.isEditable && this.saleType !== 'Corporate')
        {
            this.onSaleTypeChange('Corporate');
        }

        void this.router.navigate(
            [],
            {
                relativeTo:
                    this.route,

                queryParams:
                {
                    customerPhone:
                        null,

                    saleType:
                        null
                },

                queryParamsHandling:
                    'merge',

                replaceUrl:
                    true
            }
        );

        if (!phone || !isCustomerPhone(phone) || !this.isEditable)
        {
            return;
        }

        this.customerQuery =
            phone;

        this.phoneText =
            phone;

        this.lookedUpPhone =
            '';

        this.findCustomer();
    }

    customerTypeLabel
    (
        item:
            SalesInvoiceCustomerSearchItem
    ):
        string
    {
        return item.IsWalkIn
            ? 'Walk-in'
            : (item.CustomerType || 'Customer');
    }

    findCustomer():
        void
    {
        const phone =
            this.phoneText;

        if
        (
            !isCustomerPhone(phone)
        )
        {
            this.customerMessage =
                'Enter the customer\'s phone : 11 digits starting 01.';

            this.refresh();

            return;
        }

        if
        (
            phone === this.lookedUpPhone
            &&
            this.customer
        )
        {
            return;
        }

        this.customerLoading =
            true;

        this.customerMessage =
            '';

        this.refresh();

        this.salesInvoiceService
            .lookupCustomer(phone, this.invoiceDate)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    result =>
                    {
                        this.customerLoading =
                            false;

                        // Typed on meanwhile
                        if
                        (
                            phone !== this.phoneText
                        )
                        {
                            this.refresh();

                            return;
                        }

                        this.lookedUpPhone =
                            phone;

                        // back from New Enquiry (switch ON) : asked once
                        const autoNew =
                            this.enquiryAutoCustomer;

                        this.enquiryAutoCustomer =
                            false;

                        if
                        (
                            result.Found
                        )
                        {
                            try
                            {
                                this.setCustomer(
                                    result
                                );
                            }
                            finally
                            {
                                // Shown at once (zoneless : no waiting
                                // for the next event)
                                this.refresh();
                            }

                            return;
                        }

                        // The enquirer is not a customer yet : Customer Profiles
                        // opens filled with his name and mobile
                        if (autoNew)
                        {
                            this.customer =
                                null;

                            // Asked first (owner 2026-12-03). No / closed :
                            // the invoice stays as it loaded, no customer
                            // filled; Complete Profile does it later
                            const enquirer =
                                this.enquiryPicked?.EnquirerName || 'The enquirer';

                            this.customerQuery =
                                '';

                            this.phoneText =
                                '';

                            this.lookedUpPhone =
                                '';

                            this.customerMessage =
                                '';

                            this.canAddWalkIn =
                                false;

                            this.confirmDialog.open(
                                'Complete Customer Profile',
                                `The enquiry is saved. ${enquirer} is not a customer yet. Complete the customer profile now?`,
                                () =>
                                {
                                    setTimeout(
                                        () =>
                                            this.completeProfile()
                                    );
                                },
                                'Yes',
                                'No',
                                'primary'
                            );

                            this.refresh();

                            return;
                        }

                        this.customer =
                            null;

                        this.canAddWalkIn =
                            result.CanAddWalkIn
                            &&
                            !!this.switches?.AllowWalkInCustomers;

                        this.customerMessage =
                            result.Message
                            ||
                            'Customer not found.';

                        this.onChanged();
                    },

                error:
                    error =>
                    {
                        this.customerLoading =
                            false;

                        this.customer =
                            null;

                        this.customerMessage =
                            this.errorText(error, 'The customer could not be looked up.');

                        this.refresh();
                    }
            });
    }

    private setCustomer
    (
        customer:
            SalesInvoiceCustomer
    ):
        void
    {
        this.customer =
            customer;

        if
        (
            this.bookingId
            &&
            customer.CustomerId !== this.bookingCustomerId
        )
        {
            this.clearBooking(false);
        }

        // Exchange : the purchase is the other customer's
        if
        (
            this.exchangePurchaseId
            &&
            customer.CustomerId !== this.exchangeCustomerId
        )
        {
            this.clearExchange(false);
        }

        this.customerMessage =
            customer.IsActive
                ? ''
                : 'This customer is inactive and cannot be invoiced.';

        this.canAddWalkIn =
            false;

        this.closeWalkIn();

        this.onChanged();

        this.offerBookings();

        this.checkBikeSaleCustomer(
            customer
        );
    }

    //===========================================================
    // Motor bikes (invoice / quotation, owner 2026-11-24) : the
    // customer picked must be Inbound with every BRTA Form-17
    // detail. Not ready : "Update now ?" - Yes opens the customer
    // (an Outside one on the Inbound tab = conversion) and comes
    // back here after Update; No takes the customer off. The
    // server refuses the sale too (BikeSaleCustomerRules).
    //===========================================================

    private checkBikeSaleCustomer
    (
        customer:
            SalesInvoiceCustomer
    ):
        void
    {
        if
        (
            this.page.pageType !== 'MB'
            ||
            !this.isEditable
            ||
            !customer?.CustomerId
        )
        {
            return;
        }

        const customerId =
            customer.CustomerId;

        this.bikeSaleCustomers
            .check(customerId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    check =>
                    {
                        // ready, or another customer picked meanwhile
                        if (check.Ready || this.customer?.CustomerId !== customerId)
                        {
                            return;
                        }

                        this.confirmDialog.open(
                            this.bikeSaleCustomers.title(check),
                            this.bikeSaleCustomers.text(check),
                            () =>
                            {
                                // MB : the Corporate tab comes back too
                                const corporate =
                                    this.isBikes && this.saleType === 'Corporate';

                                const back =
                                    this.router.url.split('?')[0]
                                    +
                                    (corporate ? '?saleType=Corporate' : '');

                                this.bikeSaleCustomers.openCustomer(
                                    check,
                                    back
                                );
                            },
                            'Update Now',
                            'No',
                            'primary',
                            () =>
                            {
                                this.clearCustomer();

                                this.customerMessage =
                                    check.Message;

                                this.refresh();
                            }
                        );
                    },

                // shown, so a missing / old API is seen (the server
                // still checks on save)
                error:
                    error =>
                    {
                        console.warn('Bike sale customer check failed', error);

                        if (this.customer?.CustomerId === customerId)
                        {
                            this.customerMessage =
                                `The bike sale customer check could not run (${error?.status ?? 'no answer'}) : rebuild / restart the API.`;

                            this.refresh();
                        }
                    }
            });
    }

    clearCustomer():
        void
    {
        this.customerCollapsed =
            false;

        if
        (
            this.isReadonly
        )
        {
            return;
        }

        // the credit belongs to the customer
        this.dropCredit();

        this.customer =
            null;

        this.phoneText =
            '';

        this.customerQuery =
            '';

        this.closeCustomerResults();

        this.lookedUpPhone =
            '';

        this.customerMessage =
            '';

        this.canAddWalkIn =
            false;

        this.clearBooking(false);

        this.openBookingCount =
            0;

        this.closeWalkIn();

        this.onChanged();
    }

    get customerTagClass():
        string
    {
        const tag =
            (this.customer?.CustomerTag ?? '').toLowerCase();

        return tag === 'walk-in'
            ? 'si-tag si-tag-walkin'
            : tag === 'inbound'
                ? 'si-tag si-tag-inbound'
                : 'si-tag si-tag-outside';
    }

    // Receivable : + Dr (owes us) / - Cr
    get balanceText():
        string
    {
        const balance =
            this.quote && this.isEditable
                ? this.quote.CustomerBalance
                : this.customer?.Balance ?? 0;

        if
        (
            !balance
        )
        {
            return '0.00';
        }

        const side =
            this.customer?.BalanceSide
            ||
            (balance > 0 ? 'Dr' : 'Cr');

        return `${formatMoney(Math.abs(balance))} ${side}`;
    }

    get balanceOwed():
        boolean
    {
        return (this.customer?.Balance ?? 0) > 0;
    }

    // (owner 2026-12-01) the head of the Receivable figure : what a
    // due means for this sale
    get balanceLabel():
        string
    {
        return !this.balanceOwed
            ? 'Receivable'
            : this.customer?.StopSaleOnDue
                ? 'Owes : No Sale'
                : 'Owes : No New Credit';
    }

    get creditLimitText():
        string
    {
        const limit =
            this.customer?.CreditLimit ?? 0;

        return limit > 0
            ? formatMoney(limit)
            : 'Cash only';
    }

    get membershipText():
        string
    {
        const membership =
            (this.isEditable ? this.quote?.Membership : null)
            ??
            this.customer?.Membership
            ??
            null;

        // MB : a bike takes no member discount, so no membership is
        // looked up; the card given with this sale is named instead
        // (owner 2026-12-07 : it said "No active card")
        if
        (
            !membership
        )
        {
            return this.saleCardNames;
        }

        const percent =
            membership.SpDiscountPercent > 0
                ? ` · ${this.percentText(membership.SpDiscountPercent)}% on ${this.page.items}`
                : '';

        return `${membership.CardName || 'Member'}${percent}`;
    }

    // MB : the Membership Cards picked on the bike lines
    private get saleCardNames():
        string
    {
        if (!this.isBikes)
        {
            return '';
        }

        return this.lines
            .map(x => this.membershipName(x))
            .filter((x, i, all) => !!x && all.indexOf(x) === i)
            .join(', ');
    }

    get membershipSub():
        string
    {
        const membership =
            (this.isEditable ? this.quote?.Membership : null)
            ??
            this.customer?.Membership
            ??
            null;

        if
        (
            !membership
        )
        {
            return this.saleCardNames ? 'Given with this sale' : '';
        }

        return [
            membership.MembershipNo,
            membership.ExpiryDate ? `till ${this.displayDate(membership.ExpiryDate)}` : ''
        ]
        .filter(x => !!x)
        .join(' · ');
    }


    //===========================================================
    // Add Customer (walk-in) : only by this button (0031)
    //===========================================================

    openWalkIn():
        void
    {
        if
        (
            this.isReadonly
            ||
            !this.canAddWalkIn
        )
        {
            return;
        }

        this.walkInOpen =
            true;

        this.walkInName =
            '';

        this.walkInPhone =
            this.phoneText;

        this.walkInAddress =
            '';

        this.walkInError =
            '';

        this.refresh();
    }

    closeWalkIn():
        void
    {
        this.walkInOpen =
            false;

        this.walkInError =
            '';
    }

    onWalkInName
    (
        value:
            string | number
    ):
        void
    {
        this.walkInName =
            String(value ?? '');

        this.walkInError =
            '';
    }

    onWalkInPhone
    (
        value:
            string | number
    ):
        void
    {
        this.walkInPhone =
            String(value ?? '')
                .replace(/\D/g, '')
                .substring(0, 11);

        this.walkInError =
            '';
    }

    onWalkInAddress
    (
        value:
            string | number
    ):
        void
    {
        this.walkInAddress =
            String(value ?? '');
    }

    saveWalkIn():
        void
    {
        if
        (
            this.progress.busy
        )
        {
            return;
        }

        const name =
            toAsciiText(this.walkInName).trim().replace(/\s+/g, ' ');

        const phone =
            this.walkInPhone.trim();

        if
        (
            name.length < 2
        )
        {
            this.walkInError =
                'Name is required.';

            this.refresh();

            return;
        }

        if
        (
            !isCustomerPhone(phone)
        )
        {
            this.walkInError =
                'Phone must be 11 digits starting 01.';

            this.refresh();

            return;
        }

        this.progress
            .run(
                'Adding Customer',
                'Creating the walk-in customer and its receivable ledger...',
                'Customer added.',
                this.salesInvoiceService.createWalkIn(
                {
                    Name:name,
                    Phone:phone,
                    Address:toAsciiText(this.walkInAddress).trim()
                })
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    customer =>
                    {
                        this.phoneText =
                            customer.Phone || phone;

                        this.lookedUpPhone =
                            this.phoneText;

                        this.setCustomer(
                        {
                            ...customer,
                            Found:true
                        });
                    },

                error:
                    error =>
                    {
                        this.walkInError =
                            this.errorText(error, 'The customer could not be added.');

                        this.refresh();
                    }
            });
    }


    //===========================================================
    // Add Items : search / scan
    //===========================================================

    onSearchChange
    (
        value:
            string | number
    ):
        void
    {
        this.searchText =
            String(value ?? '');

        this.entryError =
            '';

        this.entryNote =
            '';

        // Typing only filters : the picked item goes until a
        // row is chosen again
        this.selectedProduct =
            null;

        this.releaseFollow();

        this.clearTimer('search');

        const term =
            this.searchText.trim();

        if
        (
            term.length < 2
        )
        {
            this.searchResults =
                [];

            this.searchOpen =
                false;

            this.searchEmpty =
                false;

            this.refresh();

            return;
        }

        this.searchTimer =
            window.setTimeout(
                () =>
                    this.runSearch(false),
                300
            );
    }

    get hasCategoryFilter():
        boolean
    {
        return !!this.categoryId || !!this.subCategoryId;
    }

    private buildSubCategoryItems():
        void
    {
        const all =
            this.defaults?.SubCategories ?? [];

        this.subCategoryItems =
            all
                .filter(x => !this.categoryId || x.ParentId === this.categoryId)
                .map
                (
                    sub =>
                    ({
                        label:
                            sub.Name,
                        value:
                            sub.Id
                    })
                );
    }

    onCategoryChange
    (
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || null;

        // chosen by hand : it stays
        this.followedFilter =
            null;

        if
        (
            id === this.categoryId
        )
        {
            return;
        }

        this.categoryId =
            id;

        // The sub category must belong to the category
        const sub =
            (this.defaults?.SubCategories ?? [])
                .find(x => x.Id === this.subCategoryId);

        if
        (
            sub
            &&
            id
            &&
            sub.ParentId !== id
        )
        {
            this.subCategoryId =
                null;
        }

        this.buildSubCategoryItems();

        this.loadProductList();

        this.refilter();
    }

    onSubCategoryChange
    (
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || null;

        // chosen by hand : it stays
        this.followedFilter =
            null;

        if
        (
            id === this.subCategoryId
        )
        {
            return;
        }

        this.subCategoryId =
            id;

        // Picking a sub category fixes its category
        const sub =
            (this.defaults?.SubCategories ?? [])
                .find(x => x.Id === id);

        if
        (
            sub
            &&
            sub.ParentId
            &&
            this.categoryId !== sub.ParentId
        )
        {
            this.categoryId =
                sub.ParentId;

            this.buildSubCategoryItems();
        }

        this.loadProductList();

        this.refilter();
    }

    // A picked item : the Category and Sub Category boxes show
    // its own. The item list is not narrowed, so any other item
    // can still be picked (owner 2026-12-01)
    private followProduct
    (
        product:
            SalesInvoiceProduct
    ):
        void
    {
        const categoryId =
            product.ProductCategoryId || null;

        const subCategoryId =
            product.ProductSubCategoryId || null;

        if
        (
            !categoryId
            ||
            (
                categoryId === this.categoryId
                &&
                subCategoryId === this.subCategoryId
            )
        )
        {
            return;
        }

        if (!this.followedFilter)
        {
            this.followedFilter =
            {
                categoryId:
                    this.categoryId,
                subCategoryId:
                    this.subCategoryId
            };
        }

        this.categoryId =
            categoryId;

        this.subCategoryId =
            subCategoryId;

        this.buildSubCategoryItems();
    }

    // The picked item went : the boxes go back to what they were
    private releaseFollow():
        void
    {
        const before =
            this.followedFilter;

        if (!before)
        {
            return;
        }

        this.followedFilter =
            null;

        this.categoryId =
            before.categoryId;

        this.subCategoryId =
            before.subCategoryId;

        this.buildSubCategoryItems();
    }

    // A filter changed : only narrows the search; the list is
    // run again only when there is text in the product box
    private refilter():
        void
    {
        this.clearTimer('search');

        this.selectedProduct =
            null;

        this.entryError =
            '';

        this.entryNote =
            '';

        const term =
            this.searchText.trim();

        if
        (
            term.length >= 2
        )
        {
            this.runSearch(false);

            return;
        }

        this.searchResults =
            [];

        this.searchOpen =
            false;

        this.searchEmpty =
            false;

        this.searchActive =
            -1;

        this.refresh();
    }

    // Add Items : Clear empties the section only (category, sub
    // category, search, picked item, quantity)
    clearAddSection():
        void
    {
        this.clearProductEntry();

        this.categoryId =
            null;

        this.subCategoryId =
            null;

        this.searchActive =
            -1;

        this.buildSubCategoryItems();

        this.loadProductList();

        this.refresh();
    }

    // The product dropdown's list for the warehouse and filters
    private loadProductList():
        void
    {
        // MB : bikes by chassis, not the product search
        if (this.isBikes)
        {
            this.loadBikeUnits();

            return;
        }

        const seq =
            ++this.productListSeq;

        if
        (
            !this.warehouseId
            ||
            this.branchBlocked
        )
        {
            this.productList =
                [];

            this.productItems =
                [];

            this.productListLoading =
                false;

            return;
        }

        this.productListLoading =
            true;

        this.salesInvoiceService
            .searchProducts(
                this.warehouseId,
                '',
                this.categoryId,
                this.subCategoryId,
                true)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    products =>
                    {
                        if (seq !== this.productListSeq)
                        {
                            return;
                        }

                        this.productListLoading =
                            false;

                        this.productList =
                            products.filter(x => x.IsActive);

                        this.productItems =
                            this.productList.map
                            (
                                product =>
                                ({
                                    label:
                                        `${product.PartNumber || product.ProductCode} - ${product.PartName || product.ProductName}`,
                                    value:
                                        product.ProductId,
                                    badge:
                                        `${this.qtyString(product.OnHand)} ${product.Unit}`.trim()
                                })
                            );

                        this.refresh();
                    },

                error:
                    () =>
                    {
                        if (seq !== this.productListSeq)
                        {
                            return;
                        }

                        this.productListLoading =
                            false;

                        this.productList =
                            [];

                        this.productItems =
                            [];

                        this.refresh();
                    }
            });
    }

    get productPlaceholder():
        string
    {
        if (this.productListLoading)
        {
            return 'Loading...';
        }

        if (this.productItems.length === 0)
        {
            return this.hasCategoryFilter
                ? 'No items in this category'
                : 'No items';
        }

        return `Select from ${this.productItems.length} item${this.productItems.length === 1 ? '' : 's'}`;
    }

    // Product dropdown : picks the item and fills the search box
    onProductPick
    (
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || 0;

        const product =
            this.productList.find(x => x.ProductId === id);

        if
        (
            !product
            ||
            product.ProductId === this.selectedProduct?.ProductId
        )
        {
            return;
        }

        this.clearTimer('search');

        this.searchSeq++;

        this.searchLoading =
            false;

        this.selectProduct(product);
    }

    onSearchKey
    (
        event:
            KeyboardEvent
    ):
        void
    {
        if
        (
            !this.searchOpen
        )
        {
            return;
        }

        const count =
            this.searchResults.length;

        if (event.key === 'ArrowDown' && count > 0)
        {
            event.preventDefault();

            this.searchActive =
                (this.searchActive + 1) % count;

            this.refresh();
        }
        else if (event.key === 'ArrowUp' && count > 0)
        {
            event.preventDefault();

            this.searchActive =
                (this.searchActive - 1 + count) % count;

            this.refresh();
        }
        else if (event.key === 'Escape')
        {
            event.preventDefault();

            this.closeSearch();
        }
    }

    // Closes after a click on a row has been handled
    onSearchBlur():
        void
    {
        window.setTimeout(
            () =>
            {
                if (this.searchOpen)
                {
                    this.closeSearch();
                }
            },
            150);
    }

    // Enter : the highlighted row; otherwise search now, where a
    // scanned batch label (or a single match) is taken at once
    onSearchEnter():
        void
    {
        this.clearTimer('search');

        if
        (
            this.searchOpen
            &&
            this.searchActive >= 0
            &&
            this.searchResults[this.searchActive]
        )
        {
            this.selectProduct(
                this.searchResults[this.searchActive]);

            return;
        }

        this.runSearch(true);
    }

    private runSearch
    (
        pickSingle:
            boolean
    ):
        void
    {
        const text =
            this.searchText.trim();

        if
        (
            !text
            ||
            this.isReadonly
        )
        {
            return;
        }

        if
        (
            !this.warehouseId
        )
        {
            this.entryError =
                'Select the warehouse first.';

            this.refresh();

            return;
        }

        const seq =
            ++this.searchSeq;

        this.searchLoading =
            true;

        this.refresh();

        this.salesInvoiceService
            .searchProducts(
                this.warehouseId,
                toAsciiText(text),
                this.categoryId,
                this.subCategoryId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    products =>
                    {
                        if
                        (
                            seq !== this.searchSeq
                        )
                        {
                            return;
                        }

                        this.searchLoading =
                            false;

                        this.searchResults =
                            products.filter(x => x.IsActive);

                        this.searchEmpty =
                            this.searchResults.length === 0;

                        this.searchOpen =
                            true;

                        this.searchActive =
                            this.searchResults.length > 0 ? 0 : -1;

                        const scanned =
                            this.searchResults.find(x => !!x.ScannedBatchId);

                        if
                        (
                            scanned
                        )
                        {
                            // Barcode : one unit straight onto the invoice
                            this.selectProduct(scanned);

                            this.qtyText =
                                '1';

                            this.onAddLine();

                            return;
                        }

                        if
                        (
                            pickSingle
                            &&
                            this.searchResults.length === 1
                        )
                        {
                            this.selectProduct(
                                this.searchResults[0]
                            );

                            return;
                        }

                        this.refresh();
                    },

                error:
                    error =>
                    {
                        if
                        (
                            seq !== this.searchSeq
                        )
                        {
                            return;
                        }

                        this.searchLoading =
                            false;

                        this.searchResults =
                            [];

                        this.searchOpen =
                            false;

                        this.entryError =
                            this.errorText(error, 'The search could not be run.');

                        this.refresh();
                    }
            });
    }

    selectProduct
    (
        product:
            SalesInvoiceProduct
    ):
        void
    {
        this.selectedProduct =
            product;

        this.followProduct(product);

        this.searchOpen =
            false;

        this.searchText =
            product.ProductName || product.ProductCode;

        // Quotation : the server prices it (card MRP / price index)
        this.entryError =
            product.GiftOnly
                ? `${product.ProductCode} is a gift accessory : it is given with bikes and cannot be sold.`
                : product.Mrp > 0 || this.isQuotation
                    ? ''
                    : `${product.ProductCode} has no MRP and cannot be sold.`;

        const existing =
            this.lines.find(x => x.ProductId === product.ProductId);

        this.entryNote =
            existing
                ? `Already on the invoice (${this.qtyString(existing.Quantity)} ${existing.Unit}); Add puts the quantity on that line.`
                : '';

        if
        (
            !parseMoney(this.qtyText)
        )
        {
            this.qtyText =
                '1';
        }

        this.refresh();
    }

    closeSearch():
        void
    {
        this.searchOpen =
            false;

        this.refresh();
    }

    onQtyTextChange
    (
        value:
            string | number
    ):
        void
    {
        this.qtyText =
            String(value ?? '');

        this.entryError =
            '';
    }

    private clearProductEntry():
        void
    {
        this.clearTimer('search');

        this.searchText =
            '';

        this.searchResults =
            [];

        this.searchOpen =
            false;

        this.searchEmpty =
            false;

        this.searchLoading =
            false;

        this.selectedProduct =
            null;

        this.releaseFollow();

        this.qtyText =
            '1';

        this.entryError =
            '';

        this.entryNote =
            '';
    }

    get selectedStockText():
        string
    {
        const product =
            this.selectedProduct;

        if
        (
            !product
        )
        {
            return '';
        }

        return `${this.qtyString(product.OnHand)} ${product.Unit || ''}`.trim();
    }

    get selectedMrpText():
        string
    {
        const product =
            this.selectedProduct;

        if
        (
            !product
        )
        {
            return '';
        }

        return product.Mrp > 0
            ? formatMoney(product.Mrp)
            : 'Not priced';
    }

    // Quantity : more than 0, at most 2 decimals
    private quantityIssue
    (
        value:
            number,
        text:
            string
    ):
        string
    {
        if
        (
            !(value > 0)
        )
        {
            return 'Quantity must be more than 0.';
        }

        if
        (
            !/^\d+(\.\d{1,2})?$/.test(String(text ?? '').replace(/,/g, '').trim())
        )
        {
            return 'Quantity can have at most 2 decimals.';
        }

        return '';
    }

    //===========================================================
    // MB : Add Motor Bike (model -> colour -> chassis). One bike
    // per line, quantity 1; the chassis in stock in the warehouse,
    // oldest first
    //===========================================================

    // MB chassis flow (a quotation quotes models with a quantity :
    // the item entry of SP / AC)
    get isBikes():
        boolean
    {
        return this.page.pageType === 'MB'
            &&
            !this.page.isQuotation;
    }

    bikeUnits:
        SalesInvoiceBikeUnit[] =
        [];

    // Every active bike (model and colour) : the shelf shows the
    // ones with no stock as "Out of stock" (owner 2026-12-02).
    // Loaded once, when the shelf first opens.
    //===========================================================
    // Enquiry Driven Customer Setup (owner 2026-12-03)
    //
    // The company has Enquiry Management and the switch
    // CFG-MOD-010-0042 is ON : a Sales Invoice - MB starts from a
    // Sales Enquiry (required). Picking it offers the enquirer's
    // mobile as the customer; the buyer may be someone else (the
    // father, brother or friend enquired) : any customer can be
    // picked or added, the enquiry is linked all the same.
    // OFF : nothing of this shows.
    //===========================================================

    enquiryDriven:
        boolean =
        false;

    enquiryList:
        import('../sales-invoice.model').SalesInvoiceEnquiry[] =
        [];

    enquiryItems:
        SelectItem[] =
        [];

    enquiryId:
        number | null =
        null;

    enquiryNo:
        string =
        '';

    get showEnquiry():
        boolean
    {
        return this.isBikes && !this.isQuotation && this.enquiryDriven;
    }

    get enquiryPicked():
        import('../sales-invoice.model').SalesInvoiceEnquiry | null
    {
        return this.enquiryList.find(x => x.SalesEnquiryId === this.enquiryId) ?? null;
    }

    // A new document : the cursor waits in the customer box (with
    // and without Enquiry Driven Customer Setup). It gives up when
    // the user is already somewhere else.
    private focusCustomerBox
    (
        tries:
            number = 40
    ):
        void
    {
        setTimeout
        (
            () =>
            {
                if (this.customer || this.enquiryLinkInvoiceId > 0 || this.finderOpen)
                {
                    return;
                }

                const active =
                    document.activeElement;

                if (active && active !== document.body && active.tagName !== 'BUTTON')
                {
                    return;
                }

                const box =
                    document.querySelector('.si-find-row input, .si-cust-like-find input') as HTMLInputElement | null;

                if (box && !box.readOnly && !box.disabled)
                {
                    box.focus();

                    return;
                }

                if (tries > 0)
                {
                    this.focusCustomerBox(tries - 1);
                }
            },
            150
        );
    }


    private loadEnquiryLink
    (
        invoiceId:
            number
    ):
        void
    {
        this.enquiryLinkInvoiceId =
            invoiceId;

        // (the Membership Card pick of the bikes, switch 0122)
        this.loadMembershipCards();

        if (!this.isBikes || this.isQuotation)
        {
            this.focusCustomerBox();

            return;
        }

        this.salesInvoiceService
            .getEnquiryLink(invoiceId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    link =>
                    {
                        this.enquiryDriven =
                            link.Driven;

                        this.enquiryList =
                            link.Enquiries;

                        this.enquiryItems =
                            link.Enquiries.map
                            (
                                x =>
                                ({
                                    label:
                                        [x.EnquiryNo, x.EnquirerName, x.EnquirerMobile, x.ModelName]
                                            .filter(t => !!t)
                                            .join(' · '),
                                    value:
                                        x.SalesEnquiryId
                                })
                            );

                        // back from New Enquiry / New customer : ?enquiry=12
                        const asked =
                            Number(this.route.snapshot.queryParamMap.get('enquiry') ?? 0);

                        if
                        (
                            link.Driven
                            &&
                            !this.enquiryAskedDone
                            &&
                            !this.enquiryId
                            &&
                            asked > 0
                            &&
                            this.isEditable
                            &&
                            link.Enquiries.some(x => x.SalesEnquiryId === asked)
                        )
                        {
                            this.enquiryAskedDone =
                                true;

                            this.enquiryId =
                                asked;

                            if (!this.phoneText)
                            {
                                this.enquiryAutoCustomer =
                                    this.route.snapshot.queryParamMap.get('newcust') !== '1';

                                this.offerEnquirer();
                            }
                        }

                        this.refresh();

                        this.focusCustomerBox();
                    },
                error:
                    () =>
                    {
                        // the server still asks for the enquiry on
                        // save when the switch is ON
                        this.focusCustomerBox();
                    }
            });
    }

    onEnquiryChange
    (
        value:
            unknown
    ):
        void
    {
        const id =
            Number(value ?? 0);

        this.enquiryId =
            id > 0 ? id : null;

        this.actionError =
            '';

        this.onChanged();

        this.offerEnquirer();

        this.refresh();
    }

    // No customer yet : the enquirer's mobile is looked up (found :
    // picked; not found : New customer keeps his name and mobile)
    private offerEnquirer():
        void
    {
        const enquiry =
            this.enquiryPicked;

        if
        (
            !enquiry
            ||
            this.customer
            ||
            !this.isEditable
            ||
            // a referrer is never the buyer : Link Customer on the card
            enquiry.EnquiryFor === 'Referrer'
            ||
            !isCustomerPhone(enquiry.EnquirerMobile)
        )
        {
            return;
        }

        this.customerQuery =
            enquiry.EnquirerMobile;

        this.phoneText =
            enquiry.EnquirerMobile;

        this.lookedUpPhone =
            '';

        this.findCustomer();
    }

    //===========================================================
    // Switch ON : ONE search box with a Search button. The pop-up
    // shows Customer Profiles and Enquiry Profiles side by side
    // (owner 2026-12-03). Switch OFF : none of this is used.
    //===========================================================
    finderOpen:
        boolean =
        false;

    finderTerm:
        string =
        '';

    // what Customer Profiles was searched for
    finderSearched:
        string =
        '';

    // Enquiry Profiles has its own search box (owner 2026-12-03)
    finderEnqTerm:
        string =
        '';

    finderEnqSearched:
        string =
        '';

    finderCustomers:
        SalesInvoiceCustomerSearchItem[] =
        [];

    finderLoading:
        boolean =
        false;

    finderError:
        string =
        '';

    // the customer row picked in the pop-up (the enquiry is next)
    finderCustomer:
        SalesInvoiceCustomerSearchItem | null =
        null;

    // "Motor Bikes - REVOO - A04" is shown as "REVOO - A04"
    readonly plainBike =
        plainBikeName;

    // "NAME - mobile" saved on an old enquiry : the name alone
    readonly plainCustomer =
        plainCustomerName;

    // the enquiry row clicked in the pop-up : it goes to the
    // invoice on OK only (owner 2026-12-03)
    finderEnquiryId:
        number | null =
        null;

    // what the pop-up shows as picked : the row clicked, else the
    // enquiry already on the invoice
    get finderEnquirySel():
        number | null
    {
        return this.finderEnquiryId ?? this.enquiryId ?? null;
    }

    private get finderEnquiryRow():
        import('../sales-invoice.model').SalesInvoiceEnquiry | null
    {
        const id =
            this.finderEnquirySel;

        return this.enquiryList.find(x => x.SalesEnquiryId === id) ?? null;
    }

    private finderSeq =
        0;

    // back from New Enquiry : the enquirer is not a customer yet,
    // Customer Profiles opens by itself (once)
    private enquiryAutoCustomer =
        false;

    private enquiryAskedDone =
        false;

    private enquiryLinkInvoiceId =
        0;


    // Typing only fills the box : nothing is searched until Search
    onFindQuery
    (
        value:
            string | number
    ):
        void
    {
        this.onCustomerQuery(value);

        if (this.customerSearchTimer)
        {
            clearTimeout(this.customerSearchTimer);

            this.customerSearchTimer =
                null;
        }

        this.customerSearchSeq++;

        this.closeCustomerResults();

        this.refresh();
    }


    openFinder():
        void
    {
        if (!this.showEnquiry || !this.isEditable)
        {
            return;
        }

        const term =
            (
                this.customer
                    ? this.phoneText
                    : (this.customerQuery || this.phoneText)
            ).trim();

        this.customerMessage =
            '';

        // The enquiry is on the invoice already and a full mobile is
        // typed : the one customer under it is the buyer, no pop-up
        const enquiryId =
            this.enquiryId;

        if
        (
            enquiryId
            && !this.customer
            && !!this.customerQuery.trim()
            && /^[\d\s-]+$/.test(term)
            && isCustomerPhone(term.replace(/\D/g, ''))
        )
        {
            const seq =
                ++this.finderSeq;

            this.salesInvoiceService
                .searchCustomers(term)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe
                ({
                    next:
                        items =>
                        {
                            if (seq !== this.finderSeq)
                            {
                                return;
                            }

                            const list =
                                items ?? [];

                            if (list.length === 1 && this.enquiryId === enquiryId && !this.customer)
                            {
                                this.finderApply(enquiryId, list[0]);
                                return;
                            }

                            this.showFinder(term);
                        },
                    error:
                        () =>
                        {
                            if (seq === this.finderSeq)
                            {
                                this.showFinder(term);
                            }
                        }
                });

            return;
        }

        // one or two letters are no search : the pop-up opens empty
        this.showFinder(term.length < 3 ? '' : term);
    }


    // Another Buyer on the enquiry card : the enquiry stays, the
    // pop-up opens for the customer
    finderAnotherBuyer():
        void
    {
        if (!this.showEnquiry || !this.isEditable)
        {
            return;
        }

        this.customerMessage =
            '';

        this.showFinder('');
    }


    private showFinder
    (
        term:
            string
    ):
        void
    {
        // what was typed on the invoice is looked up on both sides
        this.finderTerm =
            term;

        this.finderEnqTerm =
            term;

        this.finderEnqSearched =
            term;

        this.finderCustomer =
            null;

        this.finderEnquiryId =
            null;

        this.finderOpen =
            true;

        // enquiries added meanwhile show too
        this.loadEnquiryLink(this.enquiryLinkInvoiceId);

        this.runFinder();

        // the cursor waits in the search box of the pop-up
        setTimeout
        (
            () =>
                (document.querySelector('.si-find-bar input') as HTMLInputElement | null)?.focus(),
            60
        );
    }


    closeFinder():
        void
    {
        this.finderSeq++;

        this.finderOpen =
            false;

        this.finderLoading =
            false;

        this.finderCustomers =
            [];

        this.finderCustomer =
            null;

        this.finderEnquiryId =
            null;

        this.finderError =
            '';

        this.refresh();
    }


    onFinderTerm
    (
        value:
            string | number
    ):
        void
    {
        this.finderTerm =
            String(value ?? '').substring(0, 60);
    }


    onFinderEnqTerm
    (
        value:
            string | number
    ):
        void
    {
        this.finderEnqTerm =
            String(value ?? '').substring(0, 60);

        // an emptied box shows every open enquiry again
        if (!this.finderEnqTerm.trim() && this.finderEnqSearched)
        {
            this.finderEnqSearched =
                '';

            this.refresh();
        }
    }


    // Enquiry Profiles : the open enquiries are here already, the
    // box only narrows them
    runFinderEnq():
        void
    {
        this.finderEnqSearched =
            this.finderEnqTerm.trim();

        this.refresh();
    }


    // Clear icon of a section : its search box, its list and the
    // row selected here. What is on the invoice already stays.
    finderClearCustomer():
        void
    {
        this.finderTerm =
            '';

        this.runFinder();

        this.finderFocus(0);
    }


    finderClearEnquiry():
        void
    {
        this.finderEnqTerm =
            '';

        this.finderEnqSearched =
            '';

        this.finderEnquiryId =
            null;

        this.refresh();

        this.finderFocus(1);
    }


    private finderFocus
    (
        index:
            number
    ):
        void
    {
        setTimeout
        (
            () =>
                (document.querySelectorAll('.si-find-panel > .si-find-bar input')[index] as HTMLInputElement | undefined)?.focus(),
            60
        );
    }


    runFinder():
        void
    {
        const term =
            this.finderTerm.trim();

        const seq =
            ++this.finderSeq;

        const bringPhone =
            this.finderBringPhone;

        this.finderBringPhone =
            '';

        this.finderCustomer =
            null;

        this.finderCustomers =
            [];

        // Nothing typed : the latest added customers, 10 Inbound
        // and 10 Outside (owner 2026-12-07)
        if (!term)
        {
            this.finderSearched =
                '';

            this.finderError =
                '';

            this.finderLoading =
                true;

            this.refresh();

            this.salesInvoiceService
                .searchCustomers('~latest')
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe
                ({
                    next:
                        items =>
                        {
                            if (seq !== this.finderSeq)
                            {
                                return;
                            }

                            this.finderLoading =
                                false;

                            this.finderCustomers =
                                items ?? [];

                            this.refresh();
                        },

                    // no list is no fault : the search box still works
                    error:
                        () =>
                        {
                            if (seq !== this.finderSeq)
                            {
                                return;
                            }

                            this.finderLoading =
                                false;

                            this.refresh();
                        }
                });

            return;
        }

        if (term.length < 3)
        {
            this.finderLoading =
                false;

            this.finderError =
                'Type at least 3 letters or digits, then press Search.';

            this.refresh();

            return;
        }

        this.finderSearched =
            term;

        this.finderError =
            '';

        this.finderLoading =
            true;

        this.refresh();

        this.salesInvoiceService
            .searchCustomers(term)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    items =>
                    {
                        if (seq !== this.finderSeq)
                        {
                            return;
                        }

                        this.finderLoading =
                            false;

                        this.finderCustomers =
                            items ?? [];

                        // asked by a double click on an enquiry : his
                        // customer (same mobile) is selected, when one
                        if (bringPhone)
                        {
                            const same =
                                this.finderCustomers.filter(x => x.Phone1 === bringPhone || x.Phone2 === bringPhone);

                            this.finderCustomer =
                                same.length === 1 ? same[0] : null;

                            this.finderBroughtId =
                                this.finderCustomer?.CustomerId ?? null;
                        }

                        this.refresh();
                    },

                error:
                    error =>
                    {
                        if (seq !== this.finderSeq)
                        {
                            return;
                        }

                        this.finderLoading =
                            false;

                        this.finderError =
                            this.errorText(error, 'The customer search failed.');

                        this.refresh();
                    }
            });
    }


    // how many open enquiries the pop-up shows before a search
    readonly finderEnqFirst =
        20;

    // open enquiries the pop-up is not showing (no search yet)
    get finderEnqHidden():
        number
    {
        return this.finderEnqSearched.trim()
            ? 0
            : Math.max(this.enquiryList.length - this.finderEnquiries.length, 0);
    }


    // Open enquiries : the latest 20, or those that match the
    // enquiry search box (the one picked always stays)
    get finderEnquiries():
        import('../sales-invoice.model').SalesInvoiceEnquiry[]
    {
        const term =
            this.finderEnqSearched.trim().toLowerCase();

        // No search : the latest 20 only (owner 2026-12-07), the
        // rest come by the search box
        if (!term)
        {
            return this.enquiryList.filter
            (
                (x, index) =>
                    index < this.finderEnqFirst
                    ||
                    x.SalesEnquiryId === this.enquiryId
                    ||
                    x.SalesEnquiryId === this.finderEnquiryId
            );
        }

        return this.enquiryList.filter
        (
            x =>
                x.SalesEnquiryId === this.enquiryId
                ||
                x.SalesEnquiryId === this.finderEnquiryId
                ||
                [x.EnquiryNo, x.EnquirerName, x.EnquirerMobile, x.ModelName]
                    .some(text => (text || '').toLowerCase().includes(term))
        );
    }


    isFinderCustomer
    (
        item:
            SalesInvoiceCustomerSearchItem
    ):
        boolean
    {
        return this.finderCustomer
            ? this.finderCustomer.CustomerId === item.CustomerId
            : (!!this.customer && this.customer.CustomerId === item.CustomerId);
    }


    // one side is picked, the other is still to pick
    get finderStep():
        boolean
    {
        return (!!this.finderCustomer || !!this.customer) !== !!this.finderEnquirySel;
    }


    get finderHint():
        string
    {
        const hasCustomer =
            !!this.finderCustomer || !!this.customer;

        const enquiryId =
            this.finderEnquirySel;

        // an enquiry row is clicked : nothing is on the invoice yet
        const waiting =
            !!this.finderEnquiryId && this.finderEnquiryId !== this.enquiryId;

        if (hasCustomer && !enquiryId)
        {
            return this.finderCustomer ? 'Customer selected. Click his Sales Enquiry on the right too, or press OK.' : 'Customer picked. Now click the Sales Enquiry on the right and press OK, or press New Enquiry.';
        }

        if (!hasCustomer && enquiryId)
        {
            if (this.finderEnquiryRow?.EnquiryFor === 'Referrer')
            {
                return waiting
                    ? 'Referrer selected. Click the customer he brought on the left too, then press OK.'
                    : 'Referrer picked. Search and click the customer he brought on the left, then press OK. Or press New Customer.';
            }

            if (waiting && this.finderEnquiryRow && !this.finderEnquiryRow.IsCustomer)
            {
                return 'Enquiry selected. He is not a customer yet : press New Customer. Another buyer : click him on the left, then OK.';
            }

            return waiting
                ? 'Enquiry selected. Press OK : the enquirer is the buyer. Another buyer : click him on the left too, then OK.'
                : 'Enquiry picked. OK : the enquirer is the buyer. Another buyer : click him on the left, then OK. Or press New Customer.';
        }

        if (hasCustomer && enquiryId)
        {
            return waiting || !!this.finderCustomer
                ? 'Both are selected. Press OK to take them to the invoice.'
                : 'Both are picked. Click another row and press OK to change it.';
        }

        return 'Search each side in its own box. Click the rows and press OK. Nothing found : press New Enquiry, the customer is added after it.';
    }


    // A customer row : selected only (a second click lets it go).
    // OK takes it to the invoice (owner 2026-12-03)
    finderPickCustomer
    (
        item:
            SalesInvoiceCustomerSearchItem
    ):
        void
    {
        // clicked by hand : he stays whatever enquiry is clicked next
        this.finderBroughtId =
            null;

        this.finderCustomer =
            this.finderCustomer?.CustomerId === item.CustomerId
                ? null
                : item;

        this.refresh();
    }


    // OK with a customer row selected
    private finderTakeCustomer
    (
        item:
            SalesInvoiceCustomerSearchItem
    ):
        void
    {

        // the enquiry is known already (on the invoice, or its row
        // is clicked here) : done
        const enquiryId =
            this.finderEnquirySel;

        if (enquiryId)
        {
            this.finderApply(enquiryId, item);

            return;
        }

        // one open enquiry of his own under this customer's phone :
        // that one (a referrer's enquiry is not his own purchase)
        const own =
            this.enquiryList.filter
            (
                x =>
                    !!x.EnquirerMobile
                    &&
                    x.EnquiryFor !== 'Referrer'
                    &&
                    (x.EnquirerMobile === item.Phone1 || x.EnquirerMobile === item.Phone2)
            );

        if (own.length === 1)
        {
            this.finderApply(own[0].SalesEnquiryId, item);

            return;
        }

        // none : the customer alone goes to the invoice. A repeat
        // customer gets his enquiry from the system on Save; for a
        // first sale Save asks for the enquiry
        if (own.length === 0)
        {
            this.closeFinder();

            if (!this.customer || this.customer.CustomerId !== item.CustomerId)
            {
                this.pickCustomer(item);
            }

            return;
        }

        this.refresh();
    }


    // Double click on an enquiry row : the enquiry is selected and
    // his customer (by the enquiry's mobile) is searched and selected
    // on the left. A Referrer's enquiry brings nobody : the buyer is
    // another person. OK still takes them to the invoice
    // (owner 2026-12-04)
    private finderBringPhone =
        '';

    // the customer a double click brought : he goes with his enquiry
    // (another enquiry row clicked : he is let go)
    private finderBroughtId:
        number | null = null;

    private finderDropBrought():
        void
    {
        if (this.finderBroughtId && this.finderCustomer?.CustomerId === this.finderBroughtId)
        {
            this.finderCustomer =
                null;
        }

        this.finderBroughtId =
            null;
    }

    finderBringCustomer
    (
        enquiry:
            import('../sales-invoice.model').SalesInvoiceEnquiry
    ):
        void
    {
        // (the two clicks before it selected it and let it go)
        this.finderEnquiryId =
            enquiry.SalesEnquiryId;

        const phone =
            (enquiry.EnquirerMobile || '').trim();

        if (enquiry.EnquiryFor === 'Referrer' || !enquiry.IsCustomer || !phone)
        {
            this.finderDropBrought();

            this.refresh();

            return;
        }

        this.finderTerm =
            phone;

        this.finderBringPhone =
            phone;

        this.runFinder();
    }


    // An enquiry row : selected only (a second click lets it go).
    // OK takes it to the invoice, Close leaves the invoice as it was
    finderPickEnquiry
    (
        enquiry:
            import('../sales-invoice.model').SalesInvoiceEnquiry
    ):
        void
    {
        this.finderDropBrought();

        this.finderEnquiryId =
            this.finderEnquiryId === enquiry.SalesEnquiryId
                ? null
                : enquiry.SalesEnquiryId;

        this.refresh();
    }


    private finderApply
    (
        enquiryId:
            number,

        customer:
            SalesInvoiceCustomerSearchItem | null
    ):
        void
    {
        this.enquiryId =
            enquiryId;

        this.actionError =
            '';

        this.onChanged();

        this.closeFinder();

        if (customer)
        {
            if (!this.customer || this.customer.CustomerId !== customer.CustomerId)
            {
                this.pickCustomer(customer);
            }
        }
        else if (!this.customer)
        {
            // the enquirer himself is the customer
            this.offerEnquirer();
        }

        this.refresh();
    }


    // OK on the pop-up : back to the invoice with the enquiry
    // picked. The enquirer is not a customer yet : asked once
    // (Yes : Customer Profiles; No : the Complete Profile button
    // stays on the Customer card)
    finderOk():
        void
    {
        if (this.finderCustomer)
        {
            this.finderTakeCustomer(this.finderCustomer);

            return;
        }

        this.finderTakeEnquiry();

        const enquiry =
            this.enquiryPicked;

        const picked =
            this.finderCustomer;

        this.closeFinder();

        if (!enquiry || this.customer)
        {
            return;
        }

        if (picked)
        {
            this.pickCustomer(picked);

            return;
        }

        // a referrer : Link Customer waits on the card
        if (enquiry.EnquiryFor === 'Referrer')
        {
            return;
        }

        if (enquiry.IsCustomer)
        {
            this.offerEnquirer();

            return;
        }

        this.confirmDialog.open(
            'Complete Customer Profile',
            `${enquiry.EnquirerName || 'The enquirer'} is not a customer yet. Complete the customer profile now?`,
            () =>
            {
                setTimeout(
                    () =>
                        this.completeProfile()
                );
            },
            'Yes',
            'No',
            'primary'
        );
    }


    // The enquiry row clicked in the pop-up goes to the invoice
    private finderTakeEnquiry():
        void
    {
        if (!this.finderEnquiryId || this.finderEnquiryId === this.enquiryId)
        {
            return;
        }

        this.enquiryId =
            this.finderEnquiryId;

        this.actionError =
            '';

        this.onChanged();
    }


    // Customer card : the enquiry picked, its enquirer not a
    // customer yet (name, mobile, bike) with Complete Profile
    get enquiryCard():
        import('../sales-invoice.model').SalesInvoiceEnquiry | null
    {
        const enquiry =
            this.showEnquiry && this.isEditable && !this.customer
                ? this.enquiryPicked
                : null;

        return enquiry && (!enquiry.IsCustomer || enquiry.EnquiryFor === 'Referrer')
            ? enquiry
            : null;
    }


    // Card strip : the enquirer is another person than the buyer
    enquirerIsOther
    (
        enquiry:
            import('../sales-invoice.model').SalesInvoiceEnquiry
    ):
        boolean
    {
        return !!this.customer
            && !!enquiry.EnquirerMobile
            && enquiry.EnquirerMobile !== this.customer.Phone;
    }


    enquiryStripTitle
    (
        enquiry:
            import('../sales-invoice.model').SalesInvoiceEnquiry
    ):
        string
    {
        return [
            `Sales Enquiry ${enquiry.EnquiryNo}`,
            enquiry.ModelName,
            enquiry.PreferredColor,
            `Enquirer : ${enquiry.EnquirerName} ${enquiry.EnquirerMobile}`
        ]
        .filter(x => !!x)
        .join(' · ');
    }


    // Complete Profile : Customer Profiles opens for the enquirer
    // of the enquiry picked (name, mobile, location)
    completeProfile():
        void
    {
        const enquiry =
            this.enquiryPicked;

        if (!enquiry || this.customer || !this.isEditable)
        {
            return;
        }

        if (isCustomerPhone(enquiry.EnquirerMobile))
        {
            this.phoneText =
                enquiry.EnquirerMobile;
        }

        this.openNewCustomer();
    }


    // New Customer : Customer Profiles with what is known
    finderNewCustomer():
        void
    {
        if (this.customer)
        {
            return;
        }

        this.finderTakeEnquiry();

        const enquiry =
            this.enquiryPicked;

        // what stands in the customer box now (searched or not),
        // else what was searched last
        const boxText =
            this.finderTerm.trim() || this.finderSearched;

        const typed =
            boxText.replace(/\D/g, '');

        if (/^[\d\s-]+$/.test(boxText) && isCustomerPhone(typed))
        {
            this.phoneText =
                typed;
        }
        else if (enquiry && enquiry.EnquiryFor === 'Referrer')
        {
            // a referrer is not the buyer : the new customer is the
            // person he brought, so nothing of the referrer is carried
            // (owner 2026-12-04)
            this.phoneText =
                '';
        }
        else if (enquiry && !enquiry.IsCustomer && isCustomerPhone(enquiry.EnquirerMobile))
        {
            this.phoneText =
                enquiry.EnquirerMobile;
        }

        this.closeFinder();

        this.openNewCustomer();
    }


    // New Enquiry : Sales Enquiries with what is known, back here
    // with the enquiry picked (?enquiry=12)
    finderNewEnquiry():
        void
    {
        if (!this.isEditable)
        {
            return;
        }

        const typed =
            (this.finderEnqSearched || this.finderEnqTerm || this.finderSearched).trim();

        const digits =
            typed.replace(/\D/g, '');

        const isPhone =
            /^[\d\s-]+$/.test(typed) && digits.length > 0;

        const picked =
            this.finderCustomer;

        const mobile =
            picked?.Phone1
            ||
            this.customer?.Phone
            ||
            (isPhone ? digits.substring(0, 11) : '');

        const name =
            picked
                ? (picked.CustomerName || picked.DisplayName)
                : (this.customer?.Name || (/[a-zA-Z]/.test(typed) ? typed : ''));

        void this.router.navigate(
            [
                '/enquiry-management/enquiry-profiles/sales-enquiries/add'
            ],
            {
                queryParams:
                {
                    returnUrl:
                        this.router.url.split('?')[0],

                    mobile:
                        mobile || null,

                    name:
                        name || null
                }
            }
        );
    }


    // A walk-in buyer with no enquiry yet : Sales Enquiries opens
    // and comes back here with the new enquiry picked
    openNewEnquiry():
        void
    {
        if (!this.isEditable)
        {
            return;
        }

        void this.router.navigate(
            [
                '/enquiry-management/enquiry-profiles/sales-enquiries/add'
            ],
            {
                queryParams:
                {
                    returnUrl:
                        this.router.url.split('?')[0]
                }
            }
        );
    }

    bikeModels:
        SalesInvoiceBikeModel[] =
        [];

    private bikeModelsAsked =
        false;

    private loadBikeModels():
        void
    {
        if (this.bikeModelsAsked)
        {
            return;
        }

        this.bikeModelsAsked =
            true;

        this.salesInvoiceService
            .getBikeModels()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    models =>
                    {
                        this.bikeModels =
                            models;

                        this.refresh();
                    },
                error:
                    () =>
                    {
                        // the shelf still works with the bikes in
                        // stock; asked again on the next opening
                        this.bikeModelsAsked =
                            false;
                    }
            });
    }

    bikeUnitsLoading:
        boolean =
        false;

    bikeModelId:
        number | null =
        null;

    bikeColor:
        string =
        '';

    bikeUnitId:
        number | null =
        null;

    private bikeUnitsSeq:
        number =
        0;

    private loadBikeUnits():
        void
    {
        const seq =
            ++this.bikeUnitsSeq;

        if
        (
            !this.warehouseId
            ||
            this.branchBlocked
        )
        {
            this.bikeUnits =
                [];

            this.bikeUnitsLoading =
                false;

            return;
        }

        // Not "isEditable" : the defaults arrive while the page
        // is still loading (the list came back empty, 2026-11-09)
        this.bikeUnitsLoading =
            true;

        this.salesInvoiceService
            .getBikeUnits(this.warehouseId, this.invoice?.SalesInvoiceId ?? 0)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    units =>
                    {
                        if (seq !== this.bikeUnitsSeq)
                        {
                            return;
                        }

                        this.bikeUnitsLoading =
                            false;

                        this.bikeUnits =
                            units;

                        // The picked chassis may be gone
                        if (this.bikeUnitId && !units.some(x => x.MotorBikeUnitId === this.bikeUnitId))
                        {
                            this.bikeUnitId =
                                null;
                        }

                        // Edit : the first bike line shows in the Add
                        // card, read only (click / double click others)
                        if (this.isEditMode && !this.bikeUnitId)
                        {
                            const first =
                                this.rows.find(x => !!x.entry.MotorBikeUnitId);

                            if (first)
                            {
                                this.showRowInCard(first, true);
                            }
                        }

                        this.refresh();
                    },

                error:
                    () =>
                    {
                        if (seq !== this.bikeUnitsSeq)
                        {
                            return;
                        }

                        this.bikeUnitsLoading =
                            false;

                        this.bikeUnits =
                            [];

                        this.toast.error('Not Loaded', 'The bikes in stock could not be loaded.');

                        this.refresh();
                    }
            });
    }

    // Bikes not on this invoice (lines) yet
    private get freeBikes():
        SalesInvoiceBikeUnit[]
    {
        const taken =
            new Set(this.lines.map(x => x.MotorBikeUnitId ?? 0));

        // Priced bikes only (no MRP : not saleable)
        return this.bikeUnits.filter(x => !taken.has(x.MotorBikeUnitId) && x.Mrp > 0);
    }

    // Bikes in stock here without an MRP (left out)
    get unpricedBikeCount():
        number
    {
        return this.bikeUnits.filter(x => !(x.Mrp > 0)).length;
    }

    // The dropdowns' bikes : the free ones, plus the bike of a
    // line loaded by a double click (it is on the invoice)
    private get pickerBikes():
        SalesInvoiceBikeUnit[]
    {
        const loaded =
            this.pickedBike;

        return loaded && !this.freeBikes.includes(loaded)
            ? [...this.freeBikes, loaded]
            : this.freeBikes;
    }

    // The picked bike is on this invoice (loaded from its line)
    get pickedOnInvoice():
        boolean
    {
        const unit =
            this.pickedBike;

        return !!unit && this.lines.some(x => x.MotorBikeUnitId === unit.MotorBikeUnitId);
    }

    // Corporate : the bikes of this invoice other than the one
    // shown in the card, in line order (listed under the card)
    get otherInvoiceBikes():
        ItemRow[]
    {
        if (!this.isBikes)
        {
            return [];
        }

        // View : the card shows the clicked line's bike
        const shown =
            this.isEditable
                ? this.pickedBike?.MotorBikeUnitId ?? 0
                : this.viewBikeRow?.entry.MotorBikeUnitId ?? 0;

        return this.rows.filter(x => !!x.entry.MotorBikeUnitId && x.entry.MotorBikeUnitId !== shown);
    }

    get pickedLineNo():
        number
    {
        const unit =
            this.pickedBike;

        return unit ? this.lines.findIndex(x => x.MotorBikeUnitId === unit.MotorBikeUnitId) + 1 : 0;
    }

    // Items : a double click on a bike line loads it into the Add
    // card (its chassis, engine and CKD in full)
    // MB : single click shows the line's bike in the Add card,
    // read only; double click opens it there for editing
    bikeViewOnly =
        false;

    bikeViewLine =
        0;

    onRowClick
    (
        row:
            any,
        event?:
            Event
    ):
        void
    {
        // Typing a price / % or the delete button : not a pick
        const target =
            event?.target as HTMLElement | null;

        if (target?.closest?.('input, textarea, button, a'))
        {
            return;
        }

        this.showRowInCard(row, true);
    }

    onRowDblClick
    (
        row:
            any,
        event?:
            Event
    ):
        void
    {
        const target =
            event?.target as HTMLElement | null;

        if (target?.closest?.('input, textarea, button, a'))
        {
            return;
        }

        this.showRowInCard(row, false);
    }

    // View mode : the bike line shown on the left card (0-based)
    viewBikeIndex =
        0;

    get viewBikeRow():
        ItemRow | null
    {
        if (!this.isBikes || this.isEditable)
        {
            return null;
        }

        const bikes =
            this.rows.filter(x => !!x.entry.MotorBikeUnitId);

        return bikes.find(x => x.index === this.viewBikeIndex) ?? bikes[0] ?? null;
    }

    private showRowInCard
    (
        row:
            any,
        viewOnly:
            boolean
    ):
        void
    {
        // View mode : the left card shows the clicked bike
        if (!this.isEditable)
        {
            if (this.isBikes && row?.entry?.MotorBikeUnitId)
            {
                this.viewBikeIndex =
                    row.index ?? 0;

                this.refresh();
            }

            return;
        }
        const id =
            row?.entry?.MotorBikeUnitId ?? 0;

        if (!this.isBikes || !id)
        {
            return;
        }

        const unit =
            this.bikeUnits.find(x => x.MotorBikeUnitId === id);

        if (!unit)
        {
            this.toast.error('Not Loaded', `Chassis ${row.entry.ChassisNo} is not in the bikes of this warehouse.`);

            return;
        }

        this.addCkdReasonOpen =
            false;

        this.bikeModelId =
            unit.ProductSubCategoryId;

        this.bikeColor =
            unit.ColorName || unit.ProductName;

        this.bikeUnitId =
            unit.MotorBikeUnitId;

        this.bikeViewOnly =
            viewOnly;

        this.bikeViewLine =
            (row?.index ?? 0) + 1;

        // Double click : the line being edited (a new chassis picked
        // turns Add into Update)
        this.bikeEditUnitId =
            viewOnly ? null : unit.MotorBikeUnitId;

        this.entryError =
            '';

        this.refresh();
    }

    // The bike line opened for editing (double click / Edit)
    bikeEditUnitId:
        number | null =
        null;

    // Line no. (1-based) of the line being edited; 0 = none
    get bikeEditLineNo():
        number
    {
        return this.bikeEditUnitId
            ? this.lines.findIndex(x => x.MotorBikeUnitId === this.bikeEditUnitId) + 1
            : 0;
    }

    // Another chassis picked for the edited line : Add -> Update
    get bikeUpdating():
        boolean
    {
        const unit =
            this.pickedBike;

        return !this.bikeViewOnly
            && this.bikeEditLineNo > 0
            && !!unit
            && unit.MotorBikeUnitId !== this.bikeEditUnitId;
    }

    // View only -> edit (the Edit link on the Add card)
    editBikeView():
        void
    {
        this.bikeViewOnly =
            false;

        this.bikeEditUnitId =
            this.lines[this.bikeViewLine - 1]?.MotorBikeUnitId ?? null;

        this.refresh();
    }

    get bikeModelItems():
        any[]
    {
        const models =
            new Map<number, { name:string; count:number }>();

        this.pickerBikes.forEach
        (
            x =>
            {
                const found =
                    models.get(x.ProductSubCategoryId);

                models.set(x.ProductSubCategoryId, { name:x.ModelName || x.ProductName, count:(found?.count ?? 0) + (x.OnInvoiceNo ? 0 : 1) });
            }
        );

        return [...models.entries()]
            .sort((a, b) => a[1].name.localeCompare(b[1].name))
            .map(([id, m]) => ({ label:m.name, value:id, badge:`${m.count} in stock` }));
    }

    get bikeColorItems():
        any[]
    {
        if (!this.bikeModelId)
        {
            return [];
        }

        const colors =
            new Map<string, number>();

        this.pickerBikes
            .filter(x => x.ProductSubCategoryId === this.bikeModelId)
            .forEach(x => colors.set(x.ColorName || x.ProductName, (colors.get(x.ColorName || x.ProductName) ?? 0) + (x.OnInvoiceNo ? 0 : 1)));

        return [...colors.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([name, count]) => ({ label:name, value:name, badge:`${count}` }));
    }

    private get bikeChoices():
        SalesInvoiceBikeUnit[]
    {
        return this.pickerBikes
            .filter(x => x.ProductSubCategoryId === this.bikeModelId && (x.ColorName || x.ProductName) === this.bikeColor);
    }

    get bikeChassisItems():
        any[]
    {
        if (!this.bikeModelId || !this.bikeColor)
        {
            return [];
        }

        return this.bikeChoices
            .map
            (
                x =>
                ({
                    label:`${x.ChassisNo} · ${x.IsElectric ? 'Motor ' : ''}${x.EngineNo}${x.ManufactureYear ? ' · ' + x.ManufactureYear : ''}`,
                    value:x.MotorBikeUnitId,
                    badge:x.OnInvoiceNo ? `on ${x.OnInvoiceNo}` : `CKD ${x.CkdStatus}`,
                    disabled:!!x.OnInvoiceNo
                })
            );
    }

    get pickedBike():
        SalesInvoiceBikeUnit | null
    {
        return this.bikeUnits.find(x => x.MotorBikeUnitId === this.bikeUnitId) ?? null;
    }

    //===========================================================
    // MB : warranty of the picked bike (brand Service Policy),
    // loaded once per model and kept
    //===========================================================

    private warranties:
        Map<number, SalesInvoiceWarranty | null> =
        new Map();

    private warrantyLoading:
        Set<number> =
        new Set();

    // Membership Management on for this company
    get membershipOn():
        boolean
    {
        return this.moduleSwitch.isOn(MODULE_KEYS.membership);
    }

    // Warranty Management on for this company
    get warrantyOn():
        boolean
    {
        return this.moduleSwitch.isOn(MODULE_KEYS.warranty);
    }

    warrantyOf
    (
        productId:
            number
    ):
        SalesInvoiceWarranty | null | undefined
    {
        // Warranty Management off for this company : nothing shown,
        // nothing asked
        if (!this.warrantyOn || !(productId > 0))
        {
            return null;
        }

        if (this.warranties.has(productId))
        {
            return this.warranties.get(productId);
        }

        if (!this.warrantyLoading.has(productId))
        {
            this.warrantyLoading.add(productId);

            this.salesInvoiceService
                .getWarranty(productId, this.invoiceDate ? String(this.invoiceDate) : '')
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe
                ({
                    next:
                        warranty =>
                        {
                            this.warranties.set(productId, warranty);
                            this.warrantyLoading.delete(productId);
                            this.refresh();
                        },

                    error:
                        () =>
                        {
                            this.warranties.set(productId, null);
                            this.warrantyLoading.delete(productId);
                            this.refresh();
                        }
                });
        }

        return undefined;
    }

    // "2 Years / 20,000 km" ; '' when nothing is set
    warrantyText
    (
        w:
            { PeriodValue:number; PeriodUnit:string; KmLimit:number | null }
    ):
        string
    {
        const unit =
            w.PeriodValue === 1 ? (w.PeriodUnit || '').replace(/s$/, '') : w.PeriodUnit;

        const parts =
            [
                w.PeriodValue > 0 ? `${w.PeriodValue} ${unit}` : '',
                (w.KmLimit ?? 0) > 0 ? `${(w.KmLimit ?? 0).toLocaleString('en-US')} km` : ''
            ]
            .filter(x => x);

        return parts.join(' / ');
    }


    get bikeFreeCount():
        number
    {
        return this.freeBikes.filter(x => !x.OnInvoiceNo).length;
    }

    onBikeModel
    (
        value:
            any
    ):
        void
    {
        this.bikeModelId =
            Number(value) || null;

        this.bikeColor =
            '';

        this.bikeUnitId =
            null;

        // One colour only : picked
        const colors =
            this.bikeColorItems;

        if (colors.length === 1)
        {
            this.onBikeColor(colors[0].value);

            return;
        }

        this.refresh();
    }

    onBikeColor
    (
        value:
            any
    ):
        void
    {
        this.bikeColor =
            String(value ?? '');

        // Oldest chassis first : the first free one
        const first =
            this.bikeChoices.find(x => !x.OnInvoiceNo);

        this.bikeUnitId =
            first?.MotorBikeUnitId ?? null;

        this.refresh();
    }

    onBikeChassis
    (
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || null;

        const unit =
            this.bikeUnits.find(x => x.MotorBikeUnitId === id);

        if (unit?.OnInvoiceNo)
        {
            this.entryError =
                `Chassis ${unit.ChassisNo} is on invoice ${unit.OnInvoiceNo}.`;

            this.refresh();

            return;
        }

        this.bikeUnitId =
            id;

        this.entryError =
            '';

        this.refresh();
    }

    // Clear of the bike section : the model, colour and chassis,
    // and the bikes already on the invoice (so the Shelf is free
    // again); their registration goes with them
    clearBikes():
        void
    {
        if (this.isReadonly)
        {
            return;
        }

        const had =
            this.lines.some(x => (x.MotorBikeUnitId ?? 0) > 0);

        if (had)
        {
            this.lines =
                this.lines.filter(x => !((x.MotorBikeUnitId ?? 0) > 0));

            this.registrationTypeId = null;

            this.registrationAmount = 0;

            this.registrationPartial = 0;

            this.registrationUnitIds = [];

            this.registrationOpen = false;
        }

        this.clearBikeEntry();

        if (had)
        {
            this.onChanged();
        }
    }

    clearBikeEntry():
        void
    {
        this.addCkdReasonOpen =
            false;

        this.bikeViewOnly =
            false;

        this.bikeEditUnitId =
            null;

        this.bikeModelId =
            null;

        this.bikeColor =
            '';

        this.bikeUnitId =
            null;

        this.entryError =
            '';

        this.refresh();
    }

    addBike():
        void
    {
        if (this.addStopped)
        {
            return;
        }

        if
        (
            this.isReadonly
        )
        {
            return;
        }

        const unit =
            this.pickedBike;

        if
        (
            !unit
        )
        {
            this.entryError =
                'Pick the model, colour and chassis first.';

            this.refresh();

            return;
        }

        // Update : the edited line takes the new chassis (its special
        // discount kept; a raised price is cleared : the MRP may differ)
        if (this.bikeUpdating)
        {
            this.updateBikeLine(unit);

            return;
        }

        const error =
            this.bikeProblem(unit);

        if
        (
            error
        )
        {
            this.entryError =
                error;

            this.refresh();

            return;
        }

        // An item added : the customer card minimizes (more room)
        // Motor Bikes only : SP / AC keep the full customer card (owner 2026-12-01)
        if (this.customer && this.isBikes) { this.customerCollapsed = true; }

        this.lines =
        [
            ...this.lines,
            this.bikeLine(unit)
        ];

        // Next bike of the same model / colour ready (corporate sale)
        this.bikeUnitId =
            this.bikeChoices.find(x => !x.OnInvoiceNo)?.MotorBikeUnitId ?? null;

        this.cancelAddCkd();

        this.entryError =
            '';

        this.onChanged();
    }

    private updateBikeLine
    (
        unit:
            SalesInvoiceBikeUnit
    ):
        void
    {
        const index =
            this.bikeEditLineNo - 1;

        const old =
            this.lines[index];

        let error =
            '';

        if (!(unit.Mrp > 0))
        {
            error = `${unit.ProductCode} (chassis ${unit.ChassisNo}) has no MRP and cannot be sold.`;
        }
        else if (unit.OnInvoiceNo)
        {
            error = `Chassis ${unit.ChassisNo} is on invoice ${unit.OnInvoiceNo}.`;
        }
        else if (this.lines.some((x, i) => i !== index && x.MotorBikeUnitId === unit.MotorBikeUnitId))
        {
            error = `Chassis ${unit.ChassisNo} is on the invoice already.`;
        }

        if (error || !old)
        {
            this.entryError =
                error || 'The line to update was not found.';

            this.refresh();

            return;
        }

        const fresh =
            this.bikeLine(unit);

        fresh.SpecialPercent = old.SpecialPercent;
        fresh.SpecialTk = old.SpecialTk;
        fresh.specialMode = old.specialMode;
        fresh.specialText = old.specialText;

        this.lines =
            this.lines.map((x, i) => i === index ? fresh : x);

        this.bikeEditUnitId =
            unit.MotorBikeUnitId;

        this.cancelAddCkd();

        this.entryError =
            '';

        this.toast.success('Line Updated', `Line ${index + 1} : chassis ${unit.ChassisNo}.`);

        this.onChanged();
    }

    // Why a chassis cannot go on the invoice ('' = it can)
    private bikeProblem
    (
        unit:
            SalesInvoiceBikeUnit
    ):
        string
    {
        if (!(unit.Mrp > 0))
        {
            return `${unit.ProductCode} (chassis ${unit.ChassisNo}) has no MRP and cannot be sold.`;
        }

        if (unit.OnInvoiceNo)
        {
            return `Chassis ${unit.ChassisNo} is on invoice ${unit.OnInvoiceNo}.`;
        }

        if (this.lines.some(x => x.MotorBikeUnitId === unit.MotorBikeUnitId))
        {
            return `Chassis ${unit.ChassisNo} is on the invoice already.`;
        }

        if (this.saleType === 'Regular' && this.lines.length >= 1)
        {
            return `Individual sale : one chassis per invoice. ${this.corporateAvailable ? 'Choose Corporate for several bikes.' : 'Remove the bike on the invoice first.'}`;
        }

        return '';
    }


    //===========================================================
    // Sale Type (MB) : Regular = one chassis; Corporate = several,
    // for a Corporate / Institution customer, while switch 0073 is
    // ON and the invoice date is inside its window (0074 / 0075)
    //===========================================================

    saleType:
        'Regular' | 'Corporate' =
        'Regular';

    // Switch ON and the date inside From / Until
    get corporateAvailable():
        boolean
    {
        return !this.corporateBlockText;
    }

    // Why the Corporate tab is closed ('' = open)
    get corporateBlockText():
        string
    {
        const sw =
            this.switches;

        if (!sw?.AllowCorporateSale)
        {
            return 'Corporate sales are OFF (System Configuration › Allow Corporate Sale).';
        }

        const date =
            this.invoiceDate;

        if (sw.CorporateSaleFrom && date && date < sw.CorporateSaleFrom)
        {
            return `Corporate sales start on ${this.dateLabel(sw.CorporateSaleFrom)}.`;
        }

        if (sw.CorporateSaleUntil && date && date > sw.CorporateSaleUntil)
        {
            return `Corporate sales ended on ${this.dateLabel(sw.CorporateSaleUntil)}.`;
        }

        return '';
    }

    private dateLabel
    (
        iso:
            string
    ):
        string
    {
        const m =
            /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');

        const months =
            ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        return m ? `${m[3]}-${months[Number(m[2]) - 1]}-${m[1]}` : iso;
    }

    //===========================================================
    // Payment term (2026-11-10) : Cash / Credit / EMI
    //   Cash   : fully paid through Checkout
    //   Credit : the balance to the receivable (Allow Credit Sale,
    //            "Credit Sale" activity, not walk-in)
    //   EMI    : MB; fully paid on Checkout : the EMI row (mode
    //            EMI, the chosen EMI account) + the down payment
    //            in other modes ("EMI Sale"; 2026-11-22)
    // A tab the switch / permission / customer closes is disabled.
    //===========================================================

    paymentTerm:
        'Cash' | 'Credit' | 'EMI' =
        'Cash';

    emiAccountCode:
        string =
        '';

    emiAccountName:
        string =
        '';

    // EMI type (2026-11-22) : Credit Card EMI for now (In-House EMI
    // later). The EMI account is the one of the EMI row on Checkout
    // (emiAccountCode / Name follow that row).
    emiType:
        string =
        'CreditCard';

    readonly emiTypeItems:
        SelectItem[] =
        [
            { label:'Credit Card EMI', value:'CreditCard' },
            { label:'In-House EMI', value:'InHouse' }
        ];

    // SP / AC (owner 2026-12-02) : Credit Card EMI only; In-House
    // EMI stays a motor bike sale
    get emiTypeOptions():
        SelectItem[]
    {
        return this.page.pageType === 'MB'
            ? this.emiTypeItems
            : this.emiTypeItems.filter(x => x.value === 'CreditCard');
    }

    onEmiTypeChange
    (
        value:
            any
    ):
        void
    {
        this.emiType =
            String(value ?? '') || 'CreditCard';

        if (this.emiType === 'InHouse')
        {
            this.loadEmiPlans();

            // the EMI row on Checkout is the bank's : not here
            if (this.payments.some(row => row.Mode === 'EMI'))
            {
                this.payments =
                    this.payments.filter(row => row.Mode !== 'EMI');

                this.syncEmiAccount();

                this.toast.info('Checkout', 'The EMI row was removed : In-House EMI takes only the down payment on Checkout.');
            }
        }

        this.onChanged();

        // In-House : the plan, the months and the terms are all
        // settled in the pop-up
        if (this.emiType === 'InHouse')
        {
            this.openEmiTerms();
        }
    }

    //-----------------------------------------------------------
    // In-House EMI (2026-11-24) : the company finances the balance
    // on an EMI Plan (EMI Management > EMI Setup > EMI Plans).
    // Checkout takes the down payment; what is left unpaid is the
    // financed amount. Posting the invoice makes the EMI Agreement.
    //-----------------------------------------------------------

    emiPlanCode:
        string =
        '';

    emiMonths =
        0;

    // Registration in the name of (owner 2026-11-26; MB) : 'Customer'
    // - it waits until the EMI is paid; 'Company' - it starts at
    // once, and the registration is mandatory on the invoice
    emiRegistrationIn =
        'Customer';

    // In-House EMI in the name of the company : the registration
    // must be on the invoice
    get emiNeedsRegistration():
        boolean
    {
        return this.isInHouse
            && this.isBikes
            && this.emiRegistrationIn === 'Company';
    }

    emiPlans:
        EmiPlan[] = [];

    private emiPlansAsked =
        false;

    get isInHouse():
        boolean
    {
        return this.paymentTerm === 'EMI' && this.emiType === 'InHouse';
    }

    private loadEmiPlans():
        void
    {
        if (this.emiPlansAsked)
        {
            return;
        }

        this.emiPlansAsked = true;

        this.emiPlansService
            .getAll()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(
            {
                next:plans =>
                {
                    this.emiPlans = plans;
                    this.cdr.detectChanges();
                },

                error:() =>
                {
                    this.emiPlansAsked = false;
                    this.toast.error('EMI Plans', 'The EMI plans could not be loaded.');
                }
            });
    }

    // Active plans (and the one of the invoice)
    get emiPlanItems():
        SelectItem[]
    {
        return this.emiPlans
            .filter(plan => plan.IsActive || plan.Code === this.emiPlanCode)
            .map(plan => ({ label:`${plan.Code} - ${plan.Name}`, value:plan.Code }));
    }

    get emiPlan():
        EmiPlan | null
    {
        return this.emiPlans.find(plan => plan.Code === this.emiPlanCode) ?? null;
    }

    // The months the plan allows
    get emiMonthItems():
        SelectItem[]
    {
        const plan =
            this.emiPlan;

        const items: SelectItem[] = [];

        for (let m = plan?.MinMonths ?? 0; plan && m <= plan.MaxMonths; m++)
        {
            items.push({ label:`${m} months`, value:m });
        }

        return items;
    }

    onEmiPlanChange
    (
        value:
            any
    ):
        void
    {
        this.emiPlanCode =
            String(value ?? '');

        const plan =
            this.emiPlan;

        // the months stay when the plan allows them; else its most
        if (plan && (this.emiMonths < plan.MinMonths || this.emiMonths > plan.MaxMonths))
        {
            this.emiMonths = plan.MaxMonths;
        }

        this.onChanged();
    }

    onEmiMonthsChange
    (
        value:
            any
    ):
        void
    {
        this.emiMonths =
            Math.round(Number(value) || 0);

        this.onChanged();
    }

    //-----------------------------------------------------------
    // EMI Terms (2026-11-25) : a pop-up where the plan, the months
    // and the down payment are settled with the customer (the
    // instalment and the schedule follow). Apply puts the plan and
    // the months here; the down payment is still taken on Checkout
    // (the hint says how much is agreed).
    //-----------------------------------------------------------

    emiTermsOpen =
        false;

    // The down payment agreed in the pop-up (0 : none; not saved)
    private emiAgreedDown =
        0;

    // The product(s) of the invoice, for the paper shown to the
    // customer
    get emiTermsModel():
        string
    {
        return this.lines
            .map(line => line.ProductName)
            .filter((name, index, all) => !!name && all.indexOf(name) === index)
            .join(', ');
    }

    // On the button : EPF-001 - 12 months / Set EMI Terms
    get emiTermsLabel():
        string
    {
        return this.emiPlan && this.emiMonths > 0
            ? `${this.emiPlanCode} - ${this.emiMonths} months`
            : 'Set EMI Terms';
    }

    openEmiTerms():
        void
    {
        // the terms are worked on the invoice total : the product
        // first (owner 2026-11-25)
        if (this.lines.length === 0)
        {
            return;
        }

        this.loadEmiPlans();

        this.emiTermsOpen = true;

        this.cdr.detectChanges();
    }

    onEmiTermsApply
    (
        terms:
            EmiTermsResult
    ):
        void
    {
        this.emiTermsOpen = false;

        this.emiPlanCode = terms.PlanCode;
        this.emiMonths = terms.Months;
        this.emiRegistrationIn = terms.RegistrationIn === 'Company' ? 'Company' : 'Customer';

        if (this.emiNeedsRegistration && !this.registrationSent)
        {
            this.toast.warning('EMI Terms', 'Registration in the name of the company : add the registration on the invoice (Registration button).');
        }
        this.emiAgreedDown = roundMoney(terms.DownPayment);

        this.onChanged();

        const more =
            roundMoney(this.emiAgreedDown - this.inHouseDown);

        if (more > 0)
        {
            this.toast.info('EMI Terms', `Collect the down payment on Checkout : ${formatMoney(more)}.`);
        }
    }

    // The least down payment of the plan, on this invoice
    private get inHouseLeastDown():
        number
    {
        return roundMoney(emiPlanLeastDown(this.emiPlan, this.figures.InvoiceTotal));
    }

    private get inHouseDown():
        number
    {
        return roundMoney(Math.max(0, this.figures.InvoiceTotal - this.figures.Due));
    }

    get inHouseBad():
        boolean
    {
        if (!this.emiPlan || !(this.emiMonths > 0))
        {
            return true;
        }

        if (this.emiNeedsRegistration && this.lines.length > 0 && !this.registrationSent)
        {
            return true;
        }

        return this.lines.length > 0
            && (!(this.figures.Due > 0) || this.inHouseDown < this.inHouseLeastDown);
    }

    get inHouseHint():
        string
    {
        const plan =
            this.emiPlan;

        if (!plan)
        {
            return this.lines.length === 0
                ? 'In-House EMI : add the product first, then set the EMI terms.'
                : 'In-House EMI : press Set EMI Terms and choose the plan.';
        }

        if (!(this.emiMonths > 0))
        {
            return 'In-House EMI : press the EMI Terms button and choose the months.';
        }

        if (this.lines.length === 0)
        {
            return 'In-House EMI : the down payment is taken on Checkout; the rest is financed.';
        }

        if (this.emiNeedsRegistration && !this.registrationSent)
        {
            return 'In-House EMI : registration in the name of the company - add the registration (Registration button).';
        }

        const least =
            this.inHouseLeastDown;

        if (this.inHouseDown < least)
        {
            return `In-House EMI : down payment ${formatMoney(least)} or more - collect ${formatMoney(roundMoney(least - this.inHouseDown))} more on Checkout.`;
        }

        // more was agreed on EMI Terms than is taken so far
        if (this.inHouseDown < this.emiAgreedDown && this.emiAgreedDown < this.figures.InvoiceTotal)
        {
            return `In-House EMI : down payment ${formatMoney(this.emiAgreedDown)} agreed - collect ${formatMoney(roundMoney(this.emiAgreedDown - this.inHouseDown))} more on Checkout.`;
        }

        const due =
            this.figures.Due;

        if (!(due > 0))
        {
            return 'In-House EMI : nothing is left to finance - leave the financed amount unpaid on Checkout.';
        }

        const result =
            emiPlanInstalment(plan.InterestMethod, plan.InterestRate, due, this.emiMonths, plan);

        return `In-House EMI : ${formatMoney(due)} financed - ${this.emiMonths} installments of ${formatMoney(result.instalment)} (interest ${formatMoney(result.interest)}).`;
    }

    // The invoice's EMI account = the EMI row's account
    private syncEmiAccount():
        void
    {
        const row =
            this.payments.find(x => x.Mode === 'EMI');

        this.emiAccountCode =
            row?.LedgerCode ?? '';

        this.emiAccountName =
            row?.LedgerName ?? '';
    }

    // The EMI part : the EMI row(s) taken on Checkout
    get emiPaid():
        number
    {
        return roundMoney(
            this.payments
                .filter(row => row.Mode === 'EMI')
                .reduce((sum, row) => sum + (Number(row.Amount) || 0), 0)
        );
    }

    //===========================================================
    // Credit Sale pop-up (2026-11-23) : opened by the Credit tab.
    // The customer's credit limit, what is used and what is
    // available; the user gives the credit on this invoice (the
    // rest is collected on Checkout). The limit can be changed
    // here with the switch Edit Credit Limit on Sales Invoice and
    // the page action Edit Credit Limit.
    //===========================================================
    creditAmount = 0;

    creditOpen = false;

    creditDraftText = '';

    creditError = '';

    creditLimitEdit = false;

    creditLimitInput = '';

    creditBusy = false;

    get creditLimit():
        number
    {
        return roundMoney(this.customer?.CreditLimit ?? 0);
    }

    // What the customer owes now (the receivable)
    get creditUsed():
        number
    {
        return roundMoney(Math.max(0, this.customer?.Balance ?? 0));
    }

    // (owner 2026-12-01) one due at a time : while the customer
    // owes anything - at any branch - nothing is available
    get creditAvailable():
        number
    {
        return this.creditUsed > 0
            ? 0
            : roundMoney(Math.max(0, this.creditLimit - this.creditUsed));
    }

    // The server refuses the same (not a switch)
    get owesBlockText():
        string
    {
        return this.creditUsed > 0 && !this.isReadonly
            ? `The customer already owes ${formatMoney(this.creditUsed)} : no new credit until it is cleared. Cash sale only.`
            : '';
    }

    get creditDraft():
        number
    {
        return roundMoney(Math.max(0, parseMoney(this.creditDraftText) || 0));
    }

    get creditCollectNow():
        number
    {
        return roundMoney(Math.max(0, this.figures.InvoiceTotal - this.creditDraft));
    }

    get creditMaxLimit():
        number
    {
        return this.switches?.MaxCreditLimit ?? 0;
    }

    get canEditCreditLimit():
        boolean
    {
        return !!this.switches?.AllowEditCreditLimit
            && this.creditMaxLimit > 0
            && !!this.defaults?.CanEditCreditLimit;
    }

    // Enforce Credit Limit OFF : the limit only warns
    private get creditEnforced():
        boolean
    {
        return this.switches?.EnforceCreditLimit !== false;
    }

    // Why the credit cannot be applied ('' = it can)
    get creditIssue():
        string
    {
        if (this.owesBlockText)
        {
            return this.owesBlockText;
        }

        if (this.creditEnforced)
        {
            if (!(this.creditLimit > 0))
            {
                return 'No credit limit for this customer : a credit sale is not allowed.';
            }

            if (!(this.creditAvailable > 0))
            {
                return 'The credit limit is fully used : a credit sale is not allowed.';
            }
        }

        if (!(this.creditDraft > 0))
        {
            return 'Give the credit on this invoice.';
        }

        if (this.creditEnforced && this.creditDraft > this.creditAvailable)
        {
            return `At most ${formatMoney(this.creditAvailable)} is available.`;
        }

        return '';
    }

    openCredit():
        void
    {
        if (this.isReadonly)
        {
            return;
        }

        if (!this.customer || !(this.customer.CustomerId > 0))
        {
            this.toast.error('Credit Sale', 'Pick the customer first.');
            this.refresh();
            return;
        }

        this.creditDraftText =
            this.creditStartText();

        this.creditLimitEdit = false;
        this.creditLimitInput = String(this.creditLimit);
        this.creditError = '';
        this.creditBusy = false;
        this.creditOpen = true;

        this.refresh();
    }

    // The box opens with : the credit already chosen, else the
    // smaller of what is available and the invoice total
    private creditStartText():
        string
    {
        const total =
            this.figures.InvoiceTotal;

        const room =
            this.creditEnforced
                ? this.creditAvailable
                : Math.max(total, this.creditAmount);

        const start =
            this.creditAmount > 0
                ? Math.min(this.creditAmount, room)
                : (total > 0 ? Math.min(room, total) : room);

        return start > 0
            ? String(roundMoney(start))
            : '';
    }

    closeCredit():
        void
    {
        this.creditOpen = false;
        this.refresh();
    }

    onCreditDraft
    (
        value:
            string | number
    ):
        void
    {
        this.creditDraftText = String(value ?? '');
        this.creditError = '';
        this.refresh();
    }

    // OK : the term becomes Credit
    applyCredit():
        void
    {
        const issue =
            this.creditLimitEdit
                ? 'Save or cancel the credit limit first.'
                : this.creditIssue;

        if (issue)
        {
            this.creditError = issue;
            this.refresh();
            return;
        }

        this.creditAmount = this.creditDraft;

        // a credit sale never takes the registration in parts
        if (this.registrationPartial > 0)
        {
            this.registrationPartial = 0;

            this.toast.info('Registration', 'Credit sale : the registration fees are now taken in full (Partial Payment is off).');
        }
        this.creditOpen = false;
        this.paymentTerm = 'Credit';

        // an EMI row is taken only with the EMI term
        if (this.payments.some(row => row.Mode === 'EMI'))
        {
            this.payments =
                this.payments.filter(row => row.Mode !== 'EMI');

            this.toast.info('Checkout', 'The EMI row was removed : it is taken only with payment term EMI.');
        }

        this.syncEmiAccount();
        this.onChanged();
    }

    // Credit off : the customer changed or the form was cleared
    private dropCredit():
        void
    {
        this.creditAmount = 0;
        this.creditOpen = false;

        // (sale-type tabs : the tab is chosen first and stays)
        if (this.paymentTerm !== 'Credit' || this.showSaleTabs)
        {
            return;
        }

        this.paymentTerm = 'Cash';
    }

    startCreditLimitEdit():
        void
    {
        if (!this.canEditCreditLimit || this.creditBusy)
        {
            return;
        }

        this.creditLimitEdit = true;
        this.creditLimitInput = String(this.creditLimit);
        this.creditError = '';
        this.refresh();
    }

    cancelCreditLimitEdit():
        void
    {
        this.creditLimitEdit = false;
        this.creditLimitInput = String(this.creditLimit);
        this.creditError = '';
        this.refresh();
    }

    onCreditLimitText
    (
        value:
            string | number
    ):
        void
    {
        this.creditLimitInput = String(value ?? '');
        this.creditError = '';
        this.refresh();
    }

    saveCreditLimit():
        void
    {
        const customer =
            this.customer;

        if (!customer || !this.canEditCreditLimit || this.creditBusy)
        {
            return;
        }

        const limit =
            roundMoney(parseMoney(this.creditLimitInput) || 0);

        if (limit < this.creditUsed)
        {
            this.creditError =
                `The customer already owes ${formatMoney(this.creditUsed)} : the limit cannot be less.`;
            this.refresh();
            return;
        }

        if (limit > this.creditMaxLimit)
        {
            this.creditError =
                `The limit cannot be above ${formatMoney(this.creditMaxLimit)} (the Max Limit of the switch).`;
            this.refresh();
            return;
        }

        this.creditBusy = true;
        this.creditError = '';
        this.refresh();

        this.salesInvoiceService
            .setCreditLimit(customer.CustomerId, limit)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.creditBusy = false;
                        this.creditLimitEdit = false;

                        if (this.customer && this.customer.CustomerId === saved.CustomerId)
                        {
                            this.customer =
                            {
                                ...this.customer,
                                CreditLimit:saved.CreditLimit,
                                Balance:saved.Balance,
                                BalanceSide:saved.BalanceSide
                            };
                        }

                        this.creditLimitInput = String(this.creditLimit);
                        this.creditDraftText = this.creditStartText();

                        this.toast.success('Credit Limit', `The credit limit is now ${formatMoney(this.creditLimit)}.`);
                        this.refresh();
                    },

                error:
                    error =>
                    {
                        this.creditBusy = false;

                        this.creditError =
                            this.errorText(error, 'The credit limit could not be changed.');

                        this.refresh();
                    }
            });
    }
    // Why Credit is closed ('' = open)
    get creditBlockText():
        string
    {
        if (!this.switches?.AllowCreditSale)
        {
            return 'Credit sales are OFF (System Configuration › Allow Credit Sale).';
        }

        if (!this.defaults?.CanCreditSale)
        {
            return 'You do not have the "Credit Sale" permission on this page.';
        }

        if (this.customer?.IsWalkIn)
        {
            return 'Walk-in customers are cash only.';
        }

        // (owner 2026-12-01) he owes : no new credit
        return this.owesBlockText;
    }

    // Why EMI is closed ('' = open)
    get emiBlockText():
        string
    {
        if (!this.defaults?.EmiAvailable)
        {
            return 'EMI sales are not part of this company\'s package.';
        }

        // SP / AC (owner 2026-12-02) : Credit Card EMI only, on the
        // page's own switch
        if (this.page.pageType !== 'MB' && !this.switches?.AllowCreditCardEmi)
        {
            return 'Credit Card EMI is OFF (System Configuration \u203A Allow Credit Card EMI).';
        }

        // each EMI sale type has its own switch (2026-11-27)
        if (this.showSaleTabs)
        {
            if (this.emiType === 'InHouse' && !this.switches?.AllowInHouseEmi)
            {
                return 'In-House EMI is OFF (System Configuration \u203A Allow In-House EMI).';
            }

            if (this.emiType !== 'InHouse' && !this.switches?.AllowCreditCardEmi)
            {
                return 'Credit Card EMI is OFF (System Configuration \u203A Allow Credit Card EMI).';
            }
        }

        if (!this.defaults?.CanEmiSale)
        {
            return 'You do not have the "EMI Sale" permission on this page.';
        }

        if (this.customer?.IsWalkIn)
        {
            return 'EMI needs a named customer (not walk-in).';
        }

        return '';
    }

    //===========================================================
    // Sale-type tabs (owner 2026-11-27) : Sales Invoice - MB only.
    // Cash / Credit / Credit Card EMI / In-House EMI on a tab row
    // above the cards, in place of the Cash / Credit / EMI buttons
    // and the EMI type list. A tab = payment term + EMI type : no
    // rule or posting changes.
    //   Cash            : always
    //   Credit          : Allow Credit Sale + "Credit Sale"
    //   Credit Card EMI : EMI Management + Allow Credit Card EMI
    //                     + "EMI Sale"
    //   In-House EMI    : EMI Management + Allow In-House EMI
    //                     + "EMI Sale"
    // A closed tab is not shown (the tab of a saved invoice always
    // is). Walk-in customer : Credit and EMI greyed, with the reason.
    // The tab is chosen first; it is fixed once a bike is added
    // (Clear to change).
    //===========================================================

    get showSaleTabs():
        boolean
    {
        return this.page.pageType === 'MB' && !this.isQuotation;
    }

    get saleTab():
        string
    {
        if (this.paymentTerm === 'Credit')
        {
            return 'Credit';
        }

        if (this.paymentTerm === 'EMI')
        {
            return this.emiType === 'InHouse' ? 'InHouse' : 'CardEmi';
        }

        return 'Cash';
    }

    // Fixed once a bike is on the invoice. Bikes brought in by a
    // booking or a quotation do not fix it : the sale type is still
    // to be chosen then
    get saleTabsLocked():
        boolean
    {
        if (this.isReadonly)
        {
            return true;
        }

        const linked =
            !!this.bookingId || this.bookingIds.length > 0 || !!this.quotationLinkId;

        return this.lines.length > 0 && !linked;
    }

    // The tab is offered at all (switch, module, permission)
    private saleTabOpen
    (
        key:
            string
    ):
        boolean
    {
        if (key === 'Cash')
        {
            return true;
        }

        if (key === 'Credit')
        {
            return !!this.switches?.AllowCreditSale && !!this.defaults?.CanCreditSale;
        }

        return !!this.defaults?.EmiAvailable
            && !!this.defaults?.CanEmiSale
            && !!(key === 'InHouse' ? this.switches?.AllowInHouseEmi : this.switches?.AllowCreditCardEmi);
    }

    get saleTabs():
        { key: string; text: string; icon: string; off: boolean; title: string }[]
    {
        const current =
            this.saleTab;

        const walkIn =
            !!this.customer?.IsWalkIn;

        const locked =
            this.saleTabsLocked;

        const all =
        [
            { key:'Cash', text:'Cash', icon:'fas fa-money-bill-wave', note:'Paid in full through Checkout' },
            { key:'Credit', text:'Credit', icon:'fas fa-file-invoice-dollar', note:'The balance goes to the customer\'s receivable' },
            { key:'CardEmi', text:'Credit Card EMI', icon:'fas fa-credit-card', note:'The bank pays : the EMI row and the down payment are taken on Checkout' },
            { key:'InHouse', text:'In-House EMI', icon:'fas fa-building-columns', note:'The company finances the balance on an EMI plan' }
        ];

        return all
            .filter(tab => tab.key === current || this.saleTabOpen(tab.key))
            .map
            (
                tab =>
                {
                    const reason =
                        tab.key === current ? ''
                        : this.isReadonly ? 'This invoice is not open for changes.'
                        : locked ? 'The sale type is fixed once a bike is added. Press Clear to start again with another type.'
                        : walkIn && tab.key !== 'Cash' ? 'Walk-in customers are cash only.'
                        : '';

                    return {
                        key:tab.key,
                        text:tab.text,
                        icon:tab.icon,
                        off:!!reason,
                        title:reason || tab.note
                    };
                }
            );
    }

    onSaleTab
    (
        key:
            string
    ):
        void
    {
        if (this.isReadonly || key === this.saleTab)
        {
            return;
        }

        const tab =
            this.saleTabs.find(x => x.key === key);

        if (!tab)
        {
            return;
        }

        if (tab.off)
        {
            this.toast.info('Sale Type', tab.title);

            this.refresh();

            return;
        }

        if (key === 'Cash')
        {
            this.onTermChange('Cash');

            return;
        }

        if (key === 'Credit')
        {
            // the credit on this invoice is given on Credit details
            // (nothing given = the whole balance)
            this.paymentTerm = 'Credit';
            this.creditAmount = 0;

            if (this.payments.some(row => row.Mode === 'EMI'))
            {
                this.payments =
                    this.payments.filter(row => row.Mode !== 'EMI');

                this.toast.info('Checkout', 'The EMI row was removed : it is taken only on a Credit Card EMI sale.');
            }

            this.syncEmiAccount();

            this.onChanged();

            return;
        }

        this.emiType =
            key === 'InHouse' ? 'InHouse' : 'CreditCard';

        if (this.paymentTerm !== 'EMI')
        {
            this.onTermChange('EMI');
        }

        if (this.paymentTerm === 'EMI')
        {
            this.onEmiTypeChange(this.emiType);
        }
    }

    //-----------------------------------------------------------
    // Rules panel (owner 2026-11-27) : the rules of the chosen
    // sale type, read only, on a panel from the right. A rule that
    // hangs on a switch, the package or a permission shows its
    // state now.
    //-----------------------------------------------------------

    rulesOpen = false;

    toggleRules():
        void
    {
        this.rulesOpen = !this.rulesOpen;

        this.refresh();
    }

    closeRules():
        void
    {
        this.rulesOpen = false;

        this.refresh();
    }

    get saleTypeRules():
        { title: string; lines: { icon: string; label: string; text: string; badge: string; good: boolean }[] }
    {
        const tab =
            this.saleTab;

        const line =
            (icon: string, label: string, text: string, badge = '', good = true) =>
                ({ icon, label, text, badge, good });

        const onOff =
            (on: boolean) => on ? 'ON' : 'OFF';

        const yesNo =
            (yes: boolean) => yes ? 'Yes' : 'No';

        const fixed =
            line('fas fa-lock', 'Sale type', 'Chosen first. It is fixed once a bike is added : press Clear to start again with another type.');

        const registration =
            line('fas fa-id-card', 'Registration', 'The registration fees are charged on the invoice and paid by the customer.');

        const named =
            line('fas fa-user', 'Customer', 'A named customer. A walk-in customer is cash only.');

        const emiModule =
            !!this.defaults?.EmiAvailable;

        const emiPermission =
            !!this.defaults?.CanEmiSale;

        if (tab === 'Credit')
        {
            const allowed =
                !!this.switches?.AllowCreditSale;

            const enforced =
                this.switches?.EnforceCreditLimit !== false;

            return {
                title:'Credit Sale',
                lines:
                [
                    line('fas fa-toggle-on', 'Allow Credit Sale', 'System Configuration switch of this page.', onOff(allowed), allowed),
                    line('fas fa-user-shield', 'Permission', 'You need the "Credit Sale" permission on this page.', yesNo(!!this.defaults?.CanCreditSale), !!this.defaults?.CanCreditSale),
                    named,
                    line('fas fa-gauge-high', 'Enforce Credit Limit', enforced
                        ? 'The credit cannot be more than what is available on the customer\'s credit limit.'
                        : 'The credit limit only warns : the sale is not stopped.', onOff(enforced), true),
                    line('fas fa-file-invoice-dollar', 'Credit on this invoice', 'Given on Credit details. The rest is collected on Checkout. Nothing given = the whole balance goes to the customer\'s receivable.'),
                    line('fas fa-id-card', 'Registration', 'The registration fees are charged on the invoice, in full : no part payment on a credit sale.'),
                    fixed
                ]
            };
        }

        if (tab === 'CardEmi')
        {
            const allowed =
                !!this.switches?.AllowCreditCardEmi;

            return {
                title:'Credit Card EMI Sale',
                lines:
                [
                    line('fas fa-cubes', 'EMI Management', 'Must be part of the company\'s package.', onOff(emiModule), emiModule),
                    line('fas fa-toggle-on', 'Allow Credit Card EMI', 'System Configuration switch of this page.', onOff(allowed), allowed),
                    line('fas fa-user-shield', 'Permission', 'You need the "EMI Sale" permission on this page.', yesNo(emiPermission), emiPermission),
                    named,
                    line('fas fa-credit-card', 'Checkout', 'Take the down payment (if any) and the EMI row for the amount the bank pays. Nothing may stay unpaid.'),
                    registration,
                    fixed
                ]
            };
        }

        if (tab === 'InHouse')
        {
            const allowed =
                !!this.switches?.AllowInHouseEmi;

            return {
                title:'In-House EMI Sale',
                lines:
                [
                    line('fas fa-cubes', 'EMI Management', 'Must be part of the company\'s package.', onOff(emiModule), emiModule),
                    line('fas fa-toggle-on', 'Allow In-House EMI', 'System Configuration switch of this page.', onOff(allowed), allowed),
                    line('fas fa-user-shield', 'Permission', 'You need the "EMI Sale" permission on this page.', yesNo(emiPermission), emiPermission),
                    named,
                    line('fas fa-calculator', 'EMI terms', 'Add the bike, then set the plan, the months and the down payment on EMI terms.'),
                    line('fas fa-hand-holding-dollar', 'Down payment', 'Collected on Checkout. It cannot be less than the least down payment of the plan. The rest is financed.'),
                    line('fas fa-file-signature', 'EMI agreement', 'Made when the invoice is posted, with the installment schedule.'),
                    line('fas fa-id-card', 'Registration', 'Charged on the invoice and paid by the customer. In the company\'s name : the registration must be on the invoice.'),
                    fixed
                ]
            };
        }

        return {
            title:'Cash Sale',
            lines:
            [
                line('fas fa-user', 'Customer', 'Any customer.'),
                line('fas fa-money-bill-wave', 'Checkout', 'The full invoice total is collected through Checkout. No balance may stay : a sale with a balance belongs to Credit.'),
                registration,
                fixed
            ]
        };
    }

    // The strip beside the tabs : the figures of the chosen sale
    get saleStripFacts():
        { label: string; value: string }[]
    {
        const tab =
            this.saleTab;

        if (tab === 'Credit' && this.customer && this.customer.CustomerId > 0 && !this.customer.IsWalkIn)
        {
            return [
                { label:'Credit limit', value:formatMoney(this.creditLimit) },
                { label:'Available', value:formatMoney(this.creditAvailable) },
                { label:'On this invoice', value:this.creditAmount > 0 ? formatMoney(this.creditAmount) : 'Whole balance' }
            ];
        }

        if (tab === 'InHouse' && this.emiPlan && this.emiMonths > 0)
        {
            return [
                { label:'Plan', value:this.emiPlanCode },
                { label:'Installments', value:String(this.emiMonths) },
                ...(this.isEditable
                    ? [{ label:'Down payment', value:this.emiAgreedDown > 0 ? formatMoney(this.emiAgreedDown) : '-' }]
                    : []),
                { label:'Registration in', value:this.emiRegistrationIn === 'Company' ? 'Company\'s name' : 'Customer\'s name' }
            ];
        }

        return [];
    }

    get saleStripText():
        string
    {
        const hint =
            this.termHint;

        if (hint)
        {
            return hint;
        }

        return this.saleTab === 'Cash' && this.isEditable
            ? 'Cash sale : paid in full through Checkout.'
            : '';
    }

    get saleStripBad():
        boolean
    {
        return this.termHintBad && !!this.termHint;
    }

    // The hint line inside the Invoice card : with the tabs it is
    // the sale type's only (the term's hint is on the strip)
    get cardHint():
        string
    {
        if (!this.showSaleTabs)
        {
            return this.headHint;
        }

        return this.showSaleType ? this.saleTypeHint : '';
    }

    get cardHintBad():
        boolean
    {
        return this.showSaleTabs
            ? this.saleTypeHintBad
            : this.headHintBad;
    }

    get termItems():
        ControlSegmentItem[]
    {
        const items: ControlSegmentItem[] =
        [
            { value:'Cash', text:'Cash' },
            { value:'Credit', text:'Credit', disabled:this.paymentTerm !== 'Credit' && !!this.creditBlockText },
            { value:'EMI', text:'EMI', disabled:this.paymentTerm !== 'EMI' && !!this.emiBlockText }
        ];

        // EMI Management off for this company : the term is not
        // offered at all (an EMI invoice made before still shows it)
        return this.moduleSwitch.isOff(MODULE_KEYS.emi) && this.paymentTerm !== 'EMI'
            ? items.filter(x => x.value !== 'EMI')
            : items;
    }

    get termTitle():
        string
    {
        const notes =
            [
                'Cash : fully paid through Checkout',
                this.creditBlockText ? `Credit : ${this.creditBlockText}` : 'Credit : the balance goes to the customer receivable',
                this.emiBlockText ? `EMI : ${this.emiBlockText}` : 'EMI : the EMI row and the down payment are taken on Checkout'
            ];

        if (this.moduleSwitch.isOff(MODULE_KEYS.emi) && this.paymentTerm !== 'EMI')
        {
            notes.pop();
        }

        return notes.join('\n');
    }

    // EMI accounts (EMI Setup) : active, collection, branch rule
    get emiItems():
        SelectItem[]
    {
        const branch =
            this.branchName.trim().toUpperCase();

        return this.ledgers
            .filter
            (
                ledger =>
                    ledger.LedgerType === 'EMI'
                    &&
                    ledger.CollectionAccount
                    &&
                    ledger.IsActive
                    &&
                    (!ledger.BranchExclusive || (ledger.Branch ?? '').trim().toUpperCase() === branch)
            )
            .sort((a, b) => a.LedgerName.localeCompare(b.LedgerName))
            .map(ledger => ({ label:ledger.LedgerName, value:ledger.LedgerCode }));
    }

    get emiPlaceholder():
        string
    {
        return !this.ledgersLoaded
            ? 'Loading EMI accounts...'
            : this.emiItems.length
                ? 'Choose the EMI account (required)'
                : 'No EMI account for this branch (EMI Setup)';
    }

    // The term's line under the header ('' = none)
    get termHint():
        string
    {
        // A quotation takes no payment : no Cash / Credit hint
        if (this.isQuotation)
        {
            return '';
        }

        if (!this.isEditable)
        {
            return this.paymentTerm === 'EMI' && this.emiAccountName
                ? `EMI through ${this.emiAccountName}.`
                : '';
        }

        if (this.saleStopped)
        {
            return `No sale for this customer : he owes ${formatMoney(this.customer?.Balance ?? 0)} and ${this.customer?.StopSaleOnDue ? 'Stop Sale Until Due Cleared is ON (Customer Profiles)' : 'the switch Stop Sale While Customer Owes is ON'}. Receive the due first.`;
        }

        const due =
            this.figures.Due;

        if (this.paymentTerm === 'Cash')
        {
            return due > 0 && this.lines.length > 0
                ? `Cash sale : collect the full amount through Checkout (${formatMoney(due)} left).`
                : '';
        }

        // Credit Sale pop-up : the credit on this invoice, the rest
        // on Checkout
        if (this.paymentTerm === 'Credit' && !this.creditBlockText && this.creditAmount > 0)
        {
            const more =
                roundMoney(Math.max(0, due - this.creditAmount));

            return more > 0
                ? `Credit : ${formatMoney(this.creditAmount)} on credit - collect ${formatMoney(roundMoney(Math.max(0, this.figures.InvoiceTotal - this.creditAmount)))} on Checkout (${formatMoney(more)} more).`
                : `Credit : up to ${formatMoney(this.creditAmount)} on credit - ${formatMoney(Math.max(0, due))} goes to the customer's receivable.`;
        }
        if (this.paymentTerm === 'Credit')
        {
            return this.creditBlockText
                ? this.creditBlockText
                : due > 0
                    ? `Credit : ${formatMoney(due)} goes to the customer's receivable.`
                    : 'Credit : leave the balance unpaid on Checkout.';
        }

        if (this.emiBlockText)
        {
            return this.emiBlockText;
        }

        if (this.isInHouse)
        {
            return this.inHouseHint;
        }

        if (this.lines.length === 0)
        {
            return 'EMI : the EMI row and the down payment (if any) are taken on Checkout.';
        }

        if (!(this.emiPaid > 0))
        {
            return 'EMI : open Checkout and add the EMI row (mode EMI) for the amount the bank pays.';
        }

        return due > 0
            ? `EMI : ${formatMoney(due)} still to collect on Checkout (down payment + EMI).`
            : `EMI : ${formatMoney(this.emiPaid)} through ${this.emiAccountName || 'the EMI account'}.`;
    }

    get termHintBad():
        boolean
    {
        if (!this.isEditable)
        {
            return false;
        }

        return (this.paymentTerm === 'Cash' && this.figures.Due > 0 && this.lines.length > 0)
            || (this.paymentTerm === 'Credit' && !!this.creditBlockText)
            || (this.paymentTerm === 'Credit' && this.creditAmount > 0 && this.lines.length > 0 && this.figures.Due > this.creditAmount)
            || (this.paymentTerm === 'EMI' && (!!this.emiBlockText
                || (this.isInHouse
                    ? this.inHouseBad
                    : (this.lines.length > 0 && (!(this.emiPaid > 0) || this.figures.Due > 0)))));
    }

    // One hint line under the header : a problem first (term,
    // then sale type), else the term's note, else the sale type's
    get headHint():
        string
    {
        const sale =
            this.showSaleType ? this.saleTypeHint : '';

        if (this.termHintBad && this.termHint)
        {
            return this.termHint;
        }

        if (sale && this.saleTypeHintBad)
        {
            return sale;
        }

        return this.termHint || sale;
    }

    get headHintBad():
        boolean
    {
        return (this.termHintBad && !!this.termHint)
            || (!!this.saleTypeHint && this.showSaleType && this.saleTypeHintBad);
    }

    onTermChange
    (
        value:
            any
    ):
        void
    {
        const next =
            value === 'Credit' || value === 'EMI'
                ? value
                : 'Cash';

        if (this.isReadonly || next === this.paymentTerm)
        {
            this.refresh();

            return;
        }

        // Credit : the term is taken at once, like the Credit tab of
        // the MB invoice (owner 2026-12-01), then the credit terms
        // open. Before, the term stayed Cash until OK on the pop-up :
        // closing it left the Credit button lit on a cash sale, and
        // the pop-up could not be opened again. Nothing given on the
        // pop-up = the whole balance on credit.
        if (next === 'Credit' && !this.creditBlockText)
        {
            this.paymentTerm = 'Credit';
            this.creditAmount = 0;

            if (this.payments.some(row => row.Mode === 'EMI'))
            {
                this.payments =
                    this.payments.filter(row => row.Mode !== 'EMI');

                this.toast.info('Checkout', 'The EMI row was removed : it is taken only with payment term EMI.');
            }

            this.syncEmiAccount();

            this.onChanged();

            if (this.customer && this.customer.CustomerId > 0)
            {
                this.openCredit();
            }

            return;
        }
        const blocked =
            next === 'Credit' ? this.creditBlockText
            : next === 'EMI' ? this.emiBlockText
            : '';

        if (blocked)
        {
            this.toast.error(next === 'EMI' ? 'EMI Sale' : 'Credit Sale', blocked);

            this.refresh();

            return;
        }

        this.paymentTerm =
            next;

        // (Cash / EMI : no credit on the invoice)
        this.creditAmount = 0;
        // EMI rows belong to the EMI term only
        if (next !== 'EMI' && this.payments.some(row => row.Mode === 'EMI'))
        {
            this.payments =
                this.payments.filter(row => row.Mode !== 'EMI');

            this.toast.info('Checkout', 'The EMI row was removed : it is taken only with payment term EMI.');
        }

        this.syncEmiAccount();

        if (next === 'EMI')
        {
            this.loadPaymentSetup();
        }

        this.onChanged();
    }

    onEmiAccountChange
    (
        value:
            any
    ):
        void
    {
        this.emiAccountCode =
            String(value ?? '');

        this.emiAccountName =
            this.emiItems.find(x => x.value === this.emiAccountCode)?.label ?? '';

        // an EMI row taken through another account : taken again
        if (this.payments.some(row => row.Mode === 'EMI' && row.LedgerCode !== this.emiAccountCode))
        {
            this.payments =
                this.payments.filter(row => row.Mode !== 'EMI' || row.LedgerCode === this.emiAccountCode);

            this.toast.info('Checkout', 'The EMI row was removed : add it again on Checkout for this EMI account.');
        }

        this.onChanged();
    }

    // The tab is shown when the switch is ON (or the invoice is
    // already Corporate)
    get showSaleType():
        boolean
    {
        // Always on Motor Bikes : Corporate is greyed out (with the
        // reason on hover) while the switch / window closes it
        return this.isBikes;
    }

    get saleTypeItems():
        ControlSegmentItem[]
    {
        return [
            // A customer picked : the other tab is locked (owner
            // 2026-11-11; Change the customer to switch)
            { value:'Regular', text:'Individual', disabled:!!this.customer && this.saleType !== 'Regular' },
            { value:'Corporate', text:'Corporate', disabled:(this.saleType !== 'Corporate' && !this.corporateAvailable) || (!!this.customer && this.saleType !== 'Corporate') }
        ];
    }

    // The customer on a Corporate invoice must be Corporate /
    // Institution ('' = fine)
    get saleTypeHint():
        string
    {
        if (this.saleType === 'Corporate')
        {
            if (this.customer && !this.customer.IsCorporate)
            {
                return `${this.customer.DisplayName} is not a Corporate / Institution customer : mark it in Customer Profiles, or choose Individual.`;
            }

            // Fine : the note sits on the Customer header instead
            return this.corporateBlockText
                ? this.corporateBlockText
                : '';
        }

        return this.lines.length >= 1
            ? 'Individual sale : one chassis per invoice.'
            : '';
    }

    // Customer header tag : a Corporate invoice with no problem
    get corporateNote():
        boolean
    {
        return this.showSaleType
            && this.saleType === 'Corporate'
            && !this.saleTypeHintBad;
    }

    get saleTypeHintBad():
        boolean
    {
        return this.saleType === 'Corporate'
            &&
            (
                (!!this.customer && !this.customer.IsCorporate)
                ||
                !!this.corporateBlockText
            );
    }

    onSaleTypeChange
    (
        value:
            any
    ):
        void
    {
        const next =
            value === 'Corporate'
                ? 'Corporate'
                : 'Regular';

        if (next === this.saleType || this.isReadonly)
        {
            this.refresh();

            return;
        }

        // A customer is picked : the tab follows the customer
        if (this.customer)
        {
            this.toast.warning('Sale Type', 'A customer is selected : change the customer first to switch Individual / Corporate.');

            this.refresh();

            return;
        }

        if (next === 'Corporate' && !this.corporateAvailable)
        {
            this.toast.error('Corporate Sale', this.corporateBlockText);

            this.refresh();

            return;
        }

        if (next === 'Regular' && this.lines.length > 1)
        {
            this.toast.error(
                'Individual Sale',
                `An individual sale has one chassis : remove ${this.lines.length - 1} of the ${this.lines.length} bikes first.`);

            this.refresh();

            return;
        }

        this.saleType =
            next;

        this.onChanged();
    }

    // Shelf : how many more chassis this invoice can take (null =
    // no limit)
    get bikeRoom():
        number | null
    {
        return this.saleType === 'Regular'
            ? Math.max(0, 1 - this.lines.length)
            : null;
    }

    // One invoice line for one chassis
    private bikeLine
    (
        unit:
            SalesInvoiceBikeUnit
    ):
        EntryLine
    {
        return {
            ProductId:unit.ProductId,
            ProductCode:unit.ProductCode,
            PartNumber:'',
            ProductName:unit.ProductName,
            ProductType:'Motor Bikes',
            Unit:'Pcs',
            Quantity:1,
            UnitPrice:null,
            SpecialPercent:null,
            OnHand:1,
            Mrp:unit.Mrp,
            qtyText:'1',
            priceText:'',
            specialText:'',
            MotorBikeUnitId:unit.MotorBikeUnitId,
            ChassisNo:unit.ChassisNo,
            EngineNo:unit.EngineNo,
            IsElectric:!!unit.IsElectric,
            ColorName:unit.ColorName,
            ManufactureYear:unit.ManufactureYear,
            CkdStatus:unit.CkdStatus
        } as EntryLine;
    }


    //===========================================================
    // Motor Bike Shelf : priced bikes as model cards, chassis
    // picked after the model
    //===========================================================

    bikeShelfOpen =
        false;

    get takenBikeIds():
        number[]
    {
        return this.lines
            .map(x => x.MotorBikeUnitId ?? 0)
            .filter(x => x > 0);
    }

    get bikeShelfSubtitle():
        string
    {
        const warehouse =
            (this.defaults?.Warehouses ?? []).find(x => x.WarehouseId === this.warehouseId);

        return `${warehouse?.WarehouseName ?? 'Warehouse'} · ${this.bikeFreeCount} priced ${this.bikeFreeCount === 1 ? 'bike' : 'bikes'} free · pick the model, then its chassis`;
    }

    openBikeShelf():
        void
    {
        if (this.addStopped)
        {
            return;
        }

        if (this.isReadonly || this.bikeUnitsLoading)
        {
            return;
        }

        this.bikeShelfOpen =
            true;

        this.loadBikeModels();

        this.refresh();
    }

    closeBikeShelf():
        void
    {
        this.bikeShelfOpen =
            false;

        this.refresh();
    }

    onBikeShelfAdd
    (
        ids:
            number[]
    ):
        void
    {
        const added:
            EntryLine[] =
            [];

        const problems:
            string[] =
            [];

        ids.forEach
        (
            id =>
            {
                const unit =
                    this.bikeUnits.find(x => x.MotorBikeUnitId === id);

                if (!unit)
                {
                    return;
                }

                const error =
                    this.bikeProblem(unit)
                    ||
                    (this.saleType === 'Regular' && added.length >= 1 ? 'Individual sale : one chassis per invoice.' : '');

                if (error)
                {
                    problems.push(error);

                    return;
                }

                added.push(this.bikeLine(unit));
            }
        );

        if (added.length > 0)
        {
            // An item added : the customer card minimizes (more room)
            if (this.customer && this.isBikes) { this.customerCollapsed = true; }

            this.lines =
            [
                ...this.lines,
                ...added
            ];

            this.toast.success(
                'Bikes Added',
                `${added.length} ${added.length === 1 ? 'chassis' : 'chassis'} added to the invoice.`);
        }

        if (problems.length > 0)
        {
            this.toast.error('Not Added', [...new Set(problems)].join(' '));
        }

        this.bikeShelfOpen =
            false;

        this.clearBikeEntry();

        // The last bike added shows in the Add card (green : on
        // this invoice)
        const last =
            added.length > 0
                ? this.bikeUnits.find(x => x.MotorBikeUnitId === added[added.length - 1].MotorBikeUnitId)
                : undefined;

        if (last)
        {
            this.bikeModelId =
                last.ProductSubCategoryId;

            this.bikeColor =
                last.ColorName || last.ProductName;

            this.bikeUnitId =
                last.MotorBikeUnitId;
        }

        this.onChanged();
    }


    //===========================================================
    // CKD status of a chassis (the shelf and the Add card) :
    // No -> Yes at once; Yes -> No with a reason. Saved on the
    // bike (CKD Documents Status) with its history.
    //===========================================================

    ckdBusyId:
        number | null =
        null;

    // Add card : the reason box (Yes -> No)
    addCkdReasonOpen =
        false;

    addCkdReason =
        '';

    flipPickedCkd():
        void
    {
        const unit =
            this.pickedBike;

        if (!unit || this.ckdBusyId)
        {
            return;
        }

        if (unit.CkdStatus === 'Yes')
        {
            this.addCkdReasonOpen =
                true;

            this.addCkdReason =
                '';

            this.refresh();

            return;
        }

        this.changeBikeCkd({ unitId:unit.MotorBikeUnitId, status:'Yes', remarks:'' });
    }

    onAddCkdReason
    (
        event:
            Event
    ):
        void
    {
        this.addCkdReason =
            (event.target as HTMLInputElement).value ?? '';
    }

    saveAddCkdNo():
        void
    {
        const unit =
            this.pickedBike;

        if (!unit || !this.addCkdReason.trim())
        {
            return;
        }

        this.changeBikeCkd({ unitId:unit.MotorBikeUnitId, status:'No', remarks:this.addCkdReason.trim() });

        this.cancelAddCkd();
    }

    cancelAddCkd():
        void
    {
        this.addCkdReasonOpen =
            false;

        this.addCkdReason =
            '';

        this.refresh();
    }

    changeBikeCkd
    (
        change:
            BikeCkdChange
    ):
        void
    {
        if (this.ckdBusyId)
        {
            return;
        }

        const unit =
            this.bikeUnits.find(x => x.MotorBikeUnitId === change.unitId)
            ??
            this.lines
                .filter(x => x.MotorBikeUnitId === change.unitId)
                .map(x => ({ ChassisNo:x.ChassisNo ?? '' }))[0];

        if (!unit)
        {
            return;
        }

        this.ckdBusyId =
            change.unitId;


        this.refresh();

        this.salesInvoiceService
            .setBikeCkd(change.unitId, change.status, change.remarks)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.ckdBusyId =
                            null;

                        // The chassis everywhere : the list, and its
                        // line when it is on the invoice
                        this.bikeUnits =
                            this.bikeUnits.map
                            (
                                x =>
                                    x.MotorBikeUnitId === change.unitId
                                        ? { ...x, CkdStatus:change.status }
                                        : x
                            );

                        this.lines =
                            this.lines.map
                            (
                                x =>
                                    x.MotorBikeUnitId === change.unitId
                                        ? { ...x, CkdStatus:change.status }
                                        : x
                            );

                        // (the grid shows the rows built from the lines)
                        this.rebuildRows();

                        this.toast.success(
                            'CKD Status Changed',
                            `Chassis ${unit.ChassisNo} : CKD ${change.status}.`);

                        // (asked from the pop-up of the grid)
                        if (this.ckdDialogUnitId === change.unitId)
                        {
                            this.ckdDialogOpen = false;
                            this.ckdDialogUnitId = null;
                        }


                        this.refresh();
                    },

                error:
                    error =>
                    {
                        this.ckdBusyId =
                            null;

                        this.toast.error(
                            'CKD Not Changed',
                            this.errorText(error, `The CKD status of chassis ${unit.ChassisNo} could not be changed.`));

                        this.refresh();
                    }
            });
    }


    //-----------------------------------------------------------
    // CKD chip of a line on the grid (owner 2026-11-27) : opens
    // the CKD status pop-up, the same rule as CKD Documents Status
    // (Yes -> No needs the reason). The line is not opened for
    // editing by this click.
    //-----------------------------------------------------------

    //-----------------------------------------------------------
    // Membership Card On Bike Sale (switch CFG-MOD-008-0122, owner
    // 2026-12-04) : the Membership chip of a bike opens a pop-up;
    // the card picked stays on the line. Posting gives the
    // membership (it starts on the delivery date; a paid card is
    // Active after its fee is collected in Membership Fees
    // Collection). Nothing of it is in the invoice's money.
    //-----------------------------------------------------------

    cardPickOn = false;

    membershipCards:
        import('../sales-invoice.model').SalesInvoiceMembershipCard[] = [];

    membershipPickOpen = false;

    membershipPickEntry:
        EntryLine | null = null;

    private loadMembershipCards():
        void
    {
        if (!this.isBikes || this.isQuotation)
        {
            return;
        }

        this.salesInvoiceService
            .getMembershipCards()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    result =>
                    {
                        this.cardPickOn = result.On;

                        this.membershipCards = result.Cards;

                        this.refresh();
                    },
                error:
                    () =>
                    {
                        this.cardPickOn = false;
                    }
            });
    }

    // The chip shows : the switch is ON, or the line has a card
    // already (a posted invoice, the switch turned OFF later)
    membershipShown
    (
        entry:
            EntryLine
    ):
        boolean
    {
        return !!entry?.ChassisNo && (this.cardPickOn || !!entry.MembershipCardId);
    }

    membershipName
    (
        entry:
            EntryLine
    ):
        string
    {
        const id =
            Number(entry?.MembershipCardId) || 0;

        if (!id)
        {
            return '';
        }

        return this.membershipCards.find(x => x.MembershipCardId === id)?.CardName || 'Card';
    }

    openMembershipPick
    (
        entry:
            EntryLine,
        event?:
            Event
    ):
        void
    {
        event?.stopPropagation();

        if (!this.isEditable || !this.cardPickOn || !entry?.ChassisNo)
        {
            return;
        }

        this.membershipPickEntry = entry;
        this.membershipPickOpen = true;

        this.refresh();
    }

    onMembershipPick
    (
        cardId:
            number | null
    ):
        void
    {
        if (this.membershipPickEntry && this.isEditable)
        {
            const before =
                Number(this.membershipPickEntry.MembershipCardId) || 0;

            this.membershipPickEntry.MembershipCardId =
                cardId || null;

            // The card's fee is in the invoice total (Membership
            // Fees, owner 2026-12-04) : priced again
            if (before !== (Number(cardId) || 0))
            {
                this.scheduleQuote();
            }
        }

        this.closeMembershipPick();
    }

    closeMembershipPick():
        void
    {
        this.membershipPickOpen = false;
        this.membershipPickEntry = null;

        this.refresh();
    }

    ckdDialogOpen = false;

    ckdDialogUnitId:
        number | null = null;

    ckdDialogChassis = '';

    ckdDialogProduct = '';

    ckdDialogStatus = 'No';

    openCkdDialog
    (
        entry:
            EntryLine,
        event?:
            Event
    ):
        void
    {
        event?.stopPropagation();

        const unitId =
            Number(entry?.MotorBikeUnitId) || 0;

        if (!unitId || this.ckdBusyId)
        {
            return;
        }

        this.ckdDialogUnitId = unitId;
        this.ckdDialogChassis = entry.ChassisNo ?? '';
        this.ckdDialogProduct = entry.ProductName ?? '';
        this.ckdDialogStatus = entry.CkdStatus === 'Yes' ? 'Yes' : 'No';
        this.ckdDialogOpen = true;

        this.refresh();
    }

    onCkdDialogSave
    (
        change:
            CkdStatusChange
    ):
        void
    {
        if (!this.ckdDialogUnitId)
        {
            return;
        }

        this.changeBikeCkd({ unitId:this.ckdDialogUnitId, status:change.status, remarks:change.remarks });
    }

    closeCkdDialog():
        void
    {
        if (this.ckdBusyId)
        {
            return;
        }

        this.ckdDialogOpen = false;
        this.ckdDialogUnitId = null;

        this.refresh();
    }

    onAddLine():
        void
    {

        if (!this.canAddLines)
        {
            return;
        }

        if
        (
            this.isReadonly
        )
        {
            return;
        }

        const product =
            this.selectedProduct;

        if
        (
            !product
        )
        {
            this.entryError =
                `Search and select ${this.page.itemLower === 'motor bike' ? 'a motor bike' : 'an item'} first.`;

            this.refresh();

            return;
        }

        if
        (
            product.GiftOnly
        )
        {
            this.entryError =
                `${product.ProductCode} is a gift accessory : it is given with bikes and cannot be sold.`;

            this.refresh();

            return;
        }

        if
        (
            !(product.Mrp > 0)
            &&
            !this.isQuotation
        )
        {
            this.entryError =
                `${product.ProductCode} has no MRP and cannot be sold.`;

            this.refresh();

            return;
        }

        const quantity =
            roundMoney(parseMoney(this.qtyText));

        const issue =
            this.quantityIssue(quantity, this.qtyText)
            ||
            (this.isQuotation && this.page.pageType === 'MB' && quantity !== Math.trunc(quantity) ? 'Bikes are whole numbers.' : '');

        if
        (
            issue
        )
        {
            this.entryError =
                issue;

            this.refresh();

            return;
        }

        const existing =
            this.lines.find(x => x.ProductId === product.ProductId);

        const total =
            roundMoney((existing?.Quantity ?? 0) + quantity);

        // Stock (0027 OFF : no more than on hand; server checks too).
        // A quotation needs no stock.
        if
        (
            !this.isQuotation
            &&
            !this.switches?.AllowSaleWithoutStock
            &&
            total > product.OnHand
        )
        {
            this.entryError =
                product.OnHand > 0
                    ? `Only ${this.qtyString(product.OnHand)} ${product.Unit} on hand in this warehouse${existing ? ` (${this.qtyString(existing.Quantity)} already on the invoice)` : ''}.`
                    : `${product.ProductCode} has no stock in this warehouse.`;

            this.refresh();

            return;
        }

        if
        (
            existing
        )
        {
            existing.Quantity =
                total;

            existing.qtyText =
                this.qtyString(total);

            existing.OnHand =
                product.OnHand;
        }
        else
        {
            // An item added : the customer card minimizes (more room)
            if (this.customer && this.isBikes) { this.customerCollapsed = true; }

            this.lines =
            [
                ...this.lines,
                {
                    ProductId:product.ProductId,
                    ProductCode:product.ProductCode,
                    PartNumber:product.PartNumber,
                    ProductName:product.ProductName || [product.PartNumber, product.PartName].filter(x => !!x).join(' - '),
                    ProductType:product.ProductType,
                    Unit:product.Unit,
                    Quantity:quantity,
                    UnitPrice:null,
                    SpecialPercent:null,
                    OnHand:product.OnHand,
                    Mrp:product.Mrp,
                    qtyText:this.qtyString(quantity),
                    priceText:'',
                    specialText:''
                }
            ];
        }

        this.clearProductEntry();

        this.onChanged();
    }


    //===========================================================
    // MB quotation : "Specific unit (chassis / engine)"
    // Off (default) : models with a quantity. On : one chassis
    // (in stock in the warehouse) per quantity of each model line,
    // printed on the quotation. Nothing is reserved.
    //===========================================================

    specificUnits =
        false;

    unitStock:
        SalesInvoiceBikeUnit[] =
        [];

    unitStockLoading =
        false;

    private unitStockWarehouse:
        number | null =
        null;

    // Picked bikes per model (ProductId)
    unitPicks:
        Record<number, SalesQuotationUnit[]> =
        {};

    // Pick list per model (built when stock / picks change)
    unitChoiceMap:
        Record<number, { label:string; value:number; badge:string }[]> =
        {};

    get isMbQuotation():
        boolean
    {
        return this.isQuotation
            &&
            this.page.pageType === 'MB';
    }

    get unitsOn():
        boolean
    {
        return this.isMbQuotation
            &&
            this.specificUnits;
    }

    toggleSpecificUnits():
        void
    {
        if
        (
            !this.isMbQuotation
            ||
            this.isReadonly
        )
        {
            return;
        }

        this.specificUnits =
            !this.specificUnits;

        if
        (
            this.specificUnits
        )
        {
            this.loadUnitStock();
        }

        this.checkForChanges();

        this.refresh();
    }

    private loadUnitStock
    (
        force:
            boolean = false
    ):
        void
    {
        const warehouseId =
            this.warehouseId;

        if
        (
            !warehouseId
        )
        {
            this.unitStock =
                [];

            this.buildUnitChoices();

            return;
        }

        if
        (
            !force
            &&
            this.unitStockWarehouse === warehouseId
        )
        {
            return;
        }

        this.unitStockLoading =
            true;

        this.salesInvoiceService
            .getBikeUnits(warehouseId, 0)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    (units: SalesInvoiceBikeUnit[]):
                        void =>
                    {
                        this.unitStockLoading =
                            false;

                        this.unitStockWarehouse =
                            warehouseId;

                        this.unitStock =
                            units ?? [];

                        this.buildUnitChoices();

                        this.refresh();
                    },
                error:
                    ():
                        void =>
                    {
                        this.unitStockLoading =
                            false;

                        this.unitStock =
                            [];

                        this.buildUnitChoices();

                        this.entryError =
                            'The bikes in stock could not be loaded.';

                        this.refresh();
                    }
            });
    }

    private buildUnitChoices():
        void
    {
        const picked =
            new Set<number>(this.pickedUnits().map(x => x.MotorBikeUnitId));

        const map:
            Record<number, { label:string; value:number; badge:string }[]> =
            {};

        for (const unit of this.unitStock)
        {
            if
            (
                picked.has(unit.MotorBikeUnitId)
            )
            {
                continue;
            }

            (map[unit.ProductId] ??= []).push
            ({
                label:`${unit.ChassisNo} · ${unit.IsElectric ? 'Motor' : 'Engine'} ${unit.EngineNo}`,
                value:unit.MotorBikeUnitId,
                badge:[unit.ColorName, unit.ManufactureYear ? String(unit.ManufactureYear) : ''].filter(x => !!x).join(' · ')
            });
        }

        this.unitChoiceMap =
            map;
    }

    // Every bike picked (line order)
    pickedUnits():
        SalesQuotationUnit[]
    {
        return this.lines.flatMap(x => this.unitPicks[x.ProductId] ?? []);
    }

    unitsOf
    (
        row:
            ItemRow
    ):
        SalesQuotationUnit[]
    {
        return this.unitPicks[row.entry.ProductId] ?? [];
    }

    unitsNeeded
    (
        row:
            ItemRow
    ):
        number
    {
        return Math.max(0, Math.round(Number(row.entry.Quantity) || 0));
    }

    onUnitPick
    (
        row:
            ItemRow,
        value:
            any
    ):
        void
    {
        const id =
            Number(value) || 0;

        const unit =
            this.unitStock.find(x => x.MotorBikeUnitId === id);

        if
        (
            !unit
            ||
            this.isReadonly
            ||
            this.unitsOf(row).length >= this.unitsNeeded(row)
        )
        {
            return;
        }

        this.unitPicks =
        {
            ...this.unitPicks,
            [row.entry.ProductId]:
            [
                ...this.unitsOf(row),
                {
                    ProductId:row.entry.ProductId,
                    MotorBikeUnitId:unit.MotorBikeUnitId,
                    ChassisNo:unit.ChassisNo,
                    EngineNo:unit.EngineNo,
                    ColorName:unit.ColorName
                }
            ]
        };

        this.buildUnitChoices();

        this.checkForChanges();

        this.refresh();
    }

    removeUnit
    (
        row:
            ItemRow,
        unit:
            SalesQuotationUnit
    ):
        void
    {
        if
        (
            this.isReadonly
        )
        {
            return;
        }

        this.unitPicks =
        {
            ...this.unitPicks,
            [row.entry.ProductId]:
                this.unitsOf(row).filter(x => x.MotorBikeUnitId !== unit.MotorBikeUnitId)
        };

        this.buildUnitChoices();

        this.checkForChanges();

        this.refresh();
    }


    //===========================================================
    // Product Shelf (SP / AC invoices and quotations; MB
    // quotation : the models) : the warehouse's active items as
    // cards (category chips, sub category, search); several are
    // picked at once with their quantities. The price is the MRP
    // (read only); the server prices the lines as usual.
    //===========================================================

    itemShelfOpen =
        false;

    itemShelfLoading =
        false;

    itemShelfProducts:
        ShelfProduct[] =
        [];

    itemShelfError =
        '';

    // Shelf code -> the product row it came from
    private itemShelfSource =
        new Map<string, SalesInvoiceProduct>();

    get itemShelfOptions():
        ShelfOptions
    {
        const many =
            this.page.pageType === 'AC'
                ? 'accessories'
                : this.page.pageType === 'MB'
                    ? 'motor bikes'
                    : 'spare parts / lubricants';

        return {
            showMrp:false,
            showMargin:false,
            showFree:false,
            mrpRequired:false,
            priceWord:'MRP',
            itemWord:this.page.itemLower,
            itemsWord:many,
            icon:this.page.icon,
            docWord:this.isQuotation ? 'quotation' : 'invoice',
            salesMode:true
        };
    }

    get itemShelfSubtitle():
        string
    {
        const house =
            this.warehouseItems.find(x => x.value === this.warehouseId)?.label ?? 'this warehouse';

        return this.isQuotation
            ? `${house} · stock is shown, a quotation needs none`
            : this.switches?.AllowSaleWithoutStock
                ? `${house} · sale without stock is allowed`
                : `${house} · at most the stock on hand`;
    }

    openItemShelf():
        void
    {
        if
        (
            !this.canAddLines
            ||
            this.isReadonly
            ||
            this.itemShelfLoading
        )
        {
            return;
        }

        if
        (
            !this.warehouseId
        )
        {
            this.entryError =
                'Pick the warehouse first.';

            this.refresh();

            return;
        }

        this.itemShelfLoading =
            true;

        this.itemShelfError =
            '';

        this.refresh();

        this.salesInvoiceService
            .searchProducts(
                this.warehouseId,
                '',
                null,
                null,
                true)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    (products: SalesInvoiceProduct[]):
                        void =>
                    {
                        this.itemShelfLoading =
                            false;

                        this.buildItemShelf(products ?? []);

                        this.itemShelfOpen =
                            true;

                        this.refresh();
                    },
                error:
                    ():
                        void =>
                    {
                        this.itemShelfLoading =
                            false;

                        this.entryError =
                            'The shelf could not be loaded. Try again.';

                        this.refresh();
                    }
            });
    }

    private buildItemShelf
    (
        products:
            SalesInvoiceProduct[]
    ):
        void
    {
        const categories =
            new Map<number, string>(
                (this.defaults?.Categories ?? []).map(x => [x.Id, x.Name] as [number, string]));

        const subCategories =
            new Map<number, string>(
                (this.defaults?.SubCategories ?? []).map(x => [x.Id, x.Name] as [number, string]));

        const capped =
            !this.isQuotation
            &&
            !this.switches?.AllowSaleWithoutStock;

        this.itemShelfSource =
            new Map<string, SalesInvoiceProduct>();

        this.itemShelfProducts =
            products
                // An invoice sells priced items only; an item received
                // but not priced yet is shown with a red "Not Priced"
                // mark and cannot be added (owner 2026-11-30)
                .filter(p => this.isQuotation || p.Mrp > 0 || (p.UnpricedOnHand ?? 0) > 0 || !!p.GiftOnly)
                .map
                (
                    p =>
                    {
                        const code =
                            p.ProductCode || String(p.ProductId);

                        this.itemShelfSource.set(code, p);

                        const onLine =
                            this.lines.find(x => x.ProductId === p.ProductId)?.Quantity ?? 0;

                        return {
                            code,
                            name:p.ProductName || [p.PartNumber, p.PartName].filter(x => !!x).join(' - '),
                            unit:p.Unit,
                            categoryId:p.ProductCategoryId || null,
                            categoryName:categories.get(p.ProductCategoryId) ?? '',
                            subCategoryId:p.ProductSubCategoryId || null,
                            subCategoryName:subCategories.get(p.ProductSubCategoryId) ?? '',
                            imageUrl:p.ImageUrl || '',
                            lastText:'',
                            boughtBefore:false,
                            mrpText:p.Mrp > 0 ? `MRP ${this.money(p.Mrp)}` : 'MRP —',
                            // A gift accessory (Additional / Promotional) : red
                            // "Gift Only" mark, cannot be added
                            blockedText:
                                p.GiftOnly
                                    ? 'Gift Only'
                                    : !this.isQuotation && !(p.Mrp > 0) ? 'Not Priced' : undefined,
                            stockText:
                                (p.UnpricedOnHand ?? 0) > 0
                                    ? p.Mrp > 0
                                        ? `Stock ${this.qtyString(p.OnHand)} · ${this.qtyString(p.UnpricedOnHand ?? 0)} not priced`
                                        : `Received ${this.qtyString(p.UnpricedOnHand ?? 0)}`
                                    : `Stock ${this.qtyString(p.OnHand)}`,
                            stockQty:p.OnHand,
                            stockTone:p.OnHand > 0 ? 'green' : (p.UnpricedOnHand ?? 0) > 0 ? 'amber' : 'red',
                            room:capped ? Math.max(0, p.OnHand) : null,
                            inOrderQty:onLine,
                            start:
                            {
                                qty:onLine > 0 ? onLine : 1,
                                free:0,
                                mrp:p.Mrp,
                                margin:null,
                                dp:p.Mrp
                            }
                        } as ShelfProduct;
                    }
                );
    }

    // The picks : a new line, or the quantity of the line already
    // there is set to the picked quantity
    onItemShelfAdd
    (
        picks:
            ShelfPick[]
    ):
        void
    {
        let added =
            0;

        for (const pick of picks ?? [])
        {
            const product =
                this.itemShelfSource.get(pick.code);

            const quantity =
                roundMoney(Number(pick.figures?.qty) || 0);

            if
            (
                !product
                ||
                !(quantity > 0)
            )
            {
                continue;
            }

            if
            (
                this.isQuotation
                &&
                this.page.pageType === 'MB'
                &&
                quantity !== Math.trunc(quantity)
            )
            {
                continue;
            }

            const existing =
                this.lines.find(x => x.ProductId === product.ProductId);

            if
            (
                existing
            )
            {
                existing.Quantity =
                    quantity;

                existing.qtyText =
                    this.qtyString(quantity);

                existing.OnHand =
                    product.OnHand;
            }
            else
            {
                if (this.customer && this.isBikes) { this.customerCollapsed = true; }

                this.lines =
                [
                    ...this.lines,
                    {
                        ProductId:product.ProductId,
                        ProductCode:product.ProductCode,
                        PartNumber:product.PartNumber,
                        ProductName:product.ProductName || [product.PartNumber, product.PartName].filter(x => !!x).join(' - '),
                        ProductType:product.ProductType,
                        Unit:product.Unit,
                        Quantity:quantity,
                        UnitPrice:null,
                        SpecialPercent:null,
                        OnHand:product.OnHand,
                        Mrp:product.Mrp,
                        qtyText:this.qtyString(quantity),
                        priceText:'',
                        specialText:''
                    }
                ];
            }

            added++;
        }

        this.itemShelfOpen =
            false;

        this.itemShelfProducts =
            [];

        if
        (
            added > 0
        )
        {
            this.entryError =
                '';

            this.onChanged();

            return;
        }

        this.refresh();
    }

    closeItemShelf():
        void
    {
        this.itemShelfOpen =
            false;

        this.itemShelfProducts =
            [];

        this.refresh();
    }


    //===========================================================
    // Items table : quantity, price edit, special %, remove
    //===========================================================

    private rebuildRows():
        void
    {
        const priced =
            this.isEditable
                ? this.quote?.Lines ?? []
                : this.invoice?.Lines ?? [];

        this.rows =
            this.lines.map
            (
                (entry, index) =>
                ({
                    // MB : one row per chassis
                    key:entry.MotorBikeUnitId ? 1_000_000_000 + entry.MotorBikeUnitId : entry.ProductId,
                    index,
                    entry,
                    // Quote lines come in the order sent; a stale
                    // quote (other product) is not used
                    priced:
                        priced[index] && priced[index].ProductId === entry.ProductId
                            ? priced[index]
                            : null
                })
            );

        this.syncBikeGifts();
    }


    //===========================================================
    // MB : "Free with this bike" (owner 2026-11-30). The free
    // accessories of each bike line (Bike Accessory Schemes of
    // its model) under the line, with the showroom's stock. The
    // check box : unticked = kept Pending on purpose (given later
    // on Bike Delivery). They leave stock when the invoice posts.
    //===========================================================

    bikeGifts:
        SalesInvoiceBikeGift[] =
        [];

    private bikeGiftsKey =
        '';

    private syncBikeGifts():
        void
    {
        if (!this.isBikes)
        {
            return;
        }

        const ids =
            Array.from(new Set(this.lines.filter(x => !!x.MotorBikeUnitId).map(x => x.ProductId))).sort((a, b) => a - b);

        const invoiceId =
            this.invoice?.SalesInvoiceId ?? 0;

        const key =
            [this.warehouseId ?? 0, this.invoiceDate, ids.join(','), invoiceId, this.invoice?.Status ?? ''].join('|');

        if (key === this.bikeGiftsKey)
        {
            return;
        }

        this.bikeGiftsKey =
            key;

        if (!this.warehouseId || ids.length === 0)
        {
            this.bikeGifts =
                [];

            return;
        }

        this.salesInvoiceService
            .getBikeGifts(this.warehouseId, ids, this.invoiceDate, invoiceId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    gifts =>
                    {
                        if (key === this.bikeGiftsKey)
                        {
                            this.bikeGifts =
                                gifts;

                            this.cdr.markForCheck();
                        }
                    },
                error:
                    () =>
                    {
                        if (key === this.bikeGiftsKey)
                        {
                            this.bikeGifts =
                                [];

                            // (the next change of the lines asks again)
                            this.bikeGiftsKey =
                                '';
                        }
                    }
            });
    }

    // Written rows of the invoice (posted) or the scheme's items
    get bikeGiftsPosted():
        boolean
    {
        return this.bikeGifts.some(x => !!x.Status);
    }

    giftsOf
    (
        row:
            ItemRow
    ):
        SalesInvoiceBikeGift[]
    {
        if (!this.isBikes || !row.entry.MotorBikeUnitId || this.bikeGifts.length === 0)
        {
            return [];
        }

        if (this.bikeGiftsPosted)
        {
            const lineId =
                row.priced?.SalesInvoiceLineId
                ?? this.invoice?.Lines?.[row.index]?.SalesInvoiceLineId
                ?? 0;

            return this.bikeGifts.filter(x => x.SalesInvoiceLineId === lineId);
        }

        return this.bikeGifts.filter(x => x.ProductId === row.entry.ProductId);
    }

    private giftHeldIds
    (
        entry:
            EntryLine
    ):
        number[]
    {
        return (entry.GiftHold ?? '')
            .split(',')
            .map(x => Number(x.trim()) || 0)
            .filter(x => x > 0);
    }

    giftHeld
    (
        row:
            ItemRow,
        gift:
            SalesInvoiceBikeGift
    ):
        boolean
    {
        return this.giftHeldIds(row.entry).includes(gift.AccessoryId);
    }

    // Stock left for this row : the earlier bikes on the invoice
    // take theirs first
    giftInStock
    (
        row:
            ItemRow,
        gift:
            SalesInvoiceBikeGift
    ):
        boolean
    {
        let before =
            0;

        for (const other of this.rows)
        {
            if (other.index >= row.index || !other.entry.MotorBikeUnitId)
            {
                continue;
            }

            for (const g of this.bikeGifts)
            {
                if
                (
                    g.ProductId === other.entry.ProductId
                    && g.AccessoryId === gift.AccessoryId
                    && !this.giftHeld(other, g)
                )
                {
                    before += g.Quantity;
                }
            }
        }

        return gift.OnHand - before >= gift.Quantity;
    }

    // given | pending | hold | nostock | will
    giftState
    (
        row:
            ItemRow,
        gift:
            SalesInvoiceBikeGift
    ):
        string
    {
        if (gift.Status)
        {
            return gift.Status === 'Issued' ? 'given' : 'pending';
        }

        if (this.giftHeld(row, gift))
        {
            return 'hold';
        }

        return this.giftInStock(row, gift) ? 'will' : 'nostock';
    }

    giftStateText
    (
        row:
            ItemRow,
        gift:
            SalesInvoiceBikeGift
    ):
        string
    {
        switch (this.giftState(row, gift))
        {
            case 'given':
                return 'Given';

            case 'pending':
                return 'Pending';

            case 'hold':
                return 'Pending : kept for later';

            case 'nostock':
                return 'Pending : no stock';

            default:
                return 'Will be given';
        }
    }

    giftTicked
    (
        row:
            ItemRow,
        gift:
            SalesInvoiceBikeGift
    ):
        boolean
    {
        const state =
            this.giftState(row, gift);

        return state === 'will' || state === 'given';
    }

    giftCanTick
    (
        row:
            ItemRow,
        gift:
            SalesInvoiceBikeGift
    ):
        boolean
    {
        return this.isEditable
            && !gift.Status
            && (this.giftHeld(row, gift) || this.giftInStock(row, gift));
    }

    toggleGift
    (
        row:
            ItemRow,
        gift:
            SalesInvoiceBikeGift
    ):
        void
    {
        if (!this.giftCanTick(row, gift))
        {
            return;
        }

        const held =
            this.giftHeldIds(row.entry);

        const next =
            held.includes(gift.AccessoryId)
                ? held.filter(x => x !== gift.AccessoryId)
                : [...held, gift.AccessoryId];

        row.entry.GiftHold =
            next.sort((a, b) => a - b).join(',');
    }

    onLineQty
    (
        row:
            ItemRow,
        value:
            string | number
    ):
        void
    {
        const text =
            String(value ?? '');

        row.entry.qtyText =
            text;

        const quantity =
            roundMoney(parseMoney(text));

        if
        (
            this.quantityIssue(quantity, text)
        )
        {
            // Not sent until it is a valid quantity
            this.refresh();

            return;
        }

        row.entry.Quantity =
            quantity;

        this.onChanged();
    }

    lineQtyIssue
    (
        row:
            ItemRow
    ):
        string
    {
        const quantity =
            roundMoney(parseMoney(row.entry.qtyText));

        return this.quantityIssue(quantity, row.entry.qtyText);
    }

    // 0024 ON : unit price of the whole line ('' = MRP)
    onLinePrice
    (
        row:
            ItemRow,
        value:
            string | number
    ):
        void
    {
        const text =
            String(value ?? '');

        row.entry.priceText =
            text;

        const price =
            roundMoney(parseMoney(text));

        row.entry.UnitPrice =
            text.trim() && price > 0
                ? price
                : null;

        this.onChanged();
    }

    // 0025 ON + activity : special % of the line
    onLineSpecial
    (
        row:
            ItemRow,
        value:
            string | number
    ):
        void
    {
        const text =
            String(value ?? '');

        row.entry.specialText =
            text;

        this.applyLineSpecial(row.entry);

        this.onChanged();
    }

    // The line box in % or Tk (owner 2026-11-11 : per line % OR Tk)
    toggleLineSpecialMode
    (
        row:
            ItemRow
    ):
        void
    {
        if (!this.canGiveSpecial || this.invoiceSpecialUsed || this.priceEditUsed || this.fractionalUsed)
        {
            return;
        }

        row.entry.specialMode =
            row.entry.specialMode === 'Tk' ? '%' : 'Tk';

        this.applyLineSpecial(row.entry);

        this.onChanged();
    }

    private applyLineSpecial
    (
        entry:
            any
    ):
        void
    {
        const text =
            String(entry.specialText ?? '');

        const value =
            roundMoney(parseMoney(text));

        const given =
            text.trim() && value > 0
                ? value
                : null;

        entry.SpecialPercent =
            entry.specialMode === 'Tk' ? null : given;

        entry.SpecialTk =
            entry.specialMode === 'Tk' ? given : null;
    }

    removeLine
    (
        row:
            ItemRow
    ):
        void
    {
        if
        (
            this.isReadonly
        )
        {
            return;
        }

        this.lines =
            this.lines.filter(x => x !== row.entry);

        // MB quotation : that model's chassis go too
        if
        (
            this.unitPicks[row.entry.ProductId]
            &&
            !this.lines.some(x => x.ProductId === row.entry.ProductId)
        )
        {
            const picks =
                { ...this.unitPicks };

            delete picks[row.entry.ProductId];

            this.unitPicks =
                picks;

            this.buildUnitChoices();
        }

        this.onChanged();
    }

    get canEditPrice():
        boolean
    {
        return this.isEditable
            &&
            !!this.switches?.AllowPriceEdit;
    }

    // 0025 ON and the role has "Give Special Discount"
    get canGiveSpecial():
        boolean
    {
        return this.isEditable
            &&
            !!this.switches?.AllowDiscount
            &&
            !!this.defaults?.CanGiveSpecialDiscount;
    }

    // Campaign / Membership : only when one applies to a line (no
    // campaign or membership = no column, no Summary row)
    get showCampaignColumn():
        boolean
    {
        return this.figures.CampaignMembership > 0
            ||
            this.rows.some(x => (x.priced?.CampaignMembershipAmount ?? 0) > 0);
    }

    // Fractional : the switch is ON, or the invoice has one
    get showFractionalRow():
        boolean
    {
        return this.canGiveFractional
            ||
            this.figures.Fractional > 0;
    }

    get showSpecialColumn():
        boolean
    {
        return this.canGiveSpecial
            ||
            this.figures.Special > 0;
    }

    // One discount method per invoice (owner 2026-11-11) : price
    // raise (Edit Price, above MRP only) OR line % OR invoice
    // special OR fractional
    get priceEditUsed():
        boolean
    {
        return this.lines.some(x => x.UnitPrice != null && x.UnitPrice > 0);
    }

    // Allow Fractional Discount ON : the Tk box on the Summary
    get canGiveFractional():
        boolean
    {
        return this.isEditable
            &&
            !!this.switches?.AllowFractionalDiscount;
    }

    get fractionalValue():
        number
    {
        const value =
            roundMoney(parseMoney(this.fractionalText));

        return value > 0 ? value : 0;
    }

    get fractionalUsed():
        boolean
    {
        return this.fractionalValue > 0;
    }

    // Any special (price edit / line % / invoice special) :
    // the fractional box is locked, and the other way round
    get specialAnyUsed():
        boolean
    {
        return this.priceEditUsed || this.lineSpecialUsed || this.invoiceSpecialUsed;
    }

    // The Default Value of the Fractional Discount switch (Tk) as
    // the box text of a new invoice ('' = none)
    get defaultFractionalText():
        string
    {
        const value =
            this.switches?.AllowFractionalDiscount
                ? this.switches?.DefaultFractionalDiscount ?? null
                : null;

        // 0 is shown as 0 (owner 2026-11-11); no Default Value = empty
        return value != null && value >= 0
            ? value.toFixed(2)
            : '';
    }

    // No hint in the box (owner 2026-11-11 : plain like the other
    // fields); the limit is in the tooltip and the error message
    get fractionalPlaceholder():
        string
    {
        return '';
    }

    onFractionalChange
    (
        value:
            string | number
    ):
        void
    {
        this.fractionalText =
            String(value ?? '');

        this.onChanged();
    }

    // Line % or invoice special, never both
    get lineSpecialUsed():
        boolean
    {
        return this.lines.some(x => (x.SpecialPercent ?? 0) > 0 || (x.SpecialTk ?? 0) > 0);
    }

    get invoiceSpecialUsed():
        boolean
    {
        return this.specialType !== 'None'
            &&
            parseMoney(this.specialValueText) > 0;
    }

    //===========================================================
    // Rule checks on the page (owner 2026-11-11 : the box turns
    // red; the server checks again on save)
    //===========================================================

    private typedNumber(text: string | null | undefined): number | null
    {
        const raw =
            String(text ?? '').trim();

        if (!raw)
        {
            return null;
        }

        const value =
            parseMoney(raw);

        return Number.isFinite(value) ? value : NaN;
    }

    // The highest MRP of the line (the chassis / the batches)
    private lineMrp(row: ItemRow): number
    {
        return Math.max(row.priced?.Mrp ?? 0, row.entry.Mrp ?? 0);
    }

    // The line's base for a special discount (gross - campaign /
    // membership)
    private lineBase(row: ItemRow): number
    {
        return row.priced
            ? row.priced.GrossAmount - row.priced.CampaignMembershipAmount
            : (row.entry.Mrp ?? 0) * (row.entry.Quantity ?? 0);
    }

    priceIssue(row: ItemRow): string
    {
        const value =
            this.typedNumber(row.entry.priceText);

        if (value === null)
        {
            return '';
        }

        if (Number.isNaN(value) || value <= 0)
        {
            return 'Not a valid price.';
        }

        const mrp =
            this.lineMrp(row);

        if (mrp > 0 && value < mrp)
        {
            return `Only above the MRP (${formatMoney(mrp)}) : give a reduction as a Special Discount.`;
        }

        const max =
            this.defaults?.MaxPriceEditPercent;

        if (mrp > 0 && max != null && max > 0 && value > roundMoney(mrp * (1 + max / 100)))
        {
            return `At most ${this.percentText(max)}% above the MRP (${formatMoney(roundMoney(mrp * (1 + max / 100)))}).`;
        }

        return '';
    }

    lineSpecialIssue(row: ItemRow): string
    {
        const value =
            this.typedNumber(row.entry.specialText);

        if (value === null)
        {
            return '';
        }

        if (Number.isNaN(value) || value <= 0)
        {
            return 'Not a valid amount.';
        }

        const max =
            this.defaults?.MaxDiscountPercent;

        const maxTk =
            this.maxSpecialTk;

        if (row.entry.specialMode === 'Tk')
        {
            const base =
                this.lineBase(row);

            if (base > 0 && value > base)
            {
                return `More than the line (${formatMoney(base)}).`;
            }

            if (maxTk > 0 && value > maxTk)
            {
                return `At most Tk ${formatMoney(maxTk)} on the invoice.`;
            }

            if (base > 0 && max != null && max > 0 && value * 100 > max * base)
            {
                return `At most ${this.percentText(max)}% of the line (${formatMoney(roundMoney(base * max / 100))}).`;
            }

            return '';
        }

        if (value > 100)
        {
            return 'At most 100%.';
        }

        if (max != null && max > 0 && value > max)
        {
            return `At most ${this.percentText(max)}%.`;
        }

        if (maxTk > 0 && Math.round(this.lineBase(row) * value / 100) > maxTk)
        {
            return `At most Tk ${formatMoney(maxTk)} on the invoice.`;
        }

        return '';
    }

    // MB : Taka limit of the special discount on the invoice (0 = none)
    get maxSpecialTk(): number
    {
        const tk =
            this.defaults?.MaxDiscountTk;

        return tk != null && tk > 0
            ? tk
            : 0;
    }

    get invoiceSpecialIssue(): string
    {
        if (this.specialType === 'None')
        {
            return '';
        }

        const value =
            this.typedNumber(this.specialValueText);

        if (value === null)
        {
            return '';
        }

        if (Number.isNaN(value) || value <= 0)
        {
            return 'Not a valid amount.';
        }

        const max =
            this.defaults?.MaxDiscountPercent;

        if (this.specialType === 'Percent')
        {
            if (value > 100)
            {
                return 'At most 100%.';
            }

            if (max != null && max > 0 && value > max)
            {
                return `At most ${this.percentText(max)}%.`;
            }

            const percentBase =
                this.figures.Gross - this.figures.CampaignMembership;

            return this.maxSpecialTk > 0 && Math.round(percentBase * value / 100) > this.maxSpecialTk
                ? `At most Tk ${formatMoney(this.maxSpecialTk)} on the invoice.`
                : '';
        }

        const base =
            this.figures.Gross - this.figures.CampaignMembership;

        if (base > 0 && value > base)
        {
            return `More than the invoice (${formatMoney(base)}).`;
        }

        if (this.maxSpecialTk > 0 && value > this.maxSpecialTk)
        {
            return `At most Tk ${formatMoney(this.maxSpecialTk)} on the invoice.`;
        }

        return base > 0 && max != null && max > 0 && value * 100 > max * base
            ? `At most ${this.percentText(max)}% of the invoice (${formatMoney(roundMoney(base * max / 100))}).`
            : '';
    }

    get fractionalIssue(): string
    {
        const value =
            this.typedNumber(this.fractionalText);

        if (value === null)
        {
            return '';
        }

        // 0 is fine (the Default Value may be 0)
        if (Number.isNaN(value) || value < 0)
        {
            return 'Not a valid amount.';
        }

        const max =
            this.switches?.MaxFractionalDiscount;

        if (max != null && max > 0 && value > max)
        {
            return `At most ${formatMoney(max)} (System Configuration › Fractional Discount).`;
        }

        const net =
            this.figures.Gross - this.figures.CampaignMembership - this.figures.Special;

        return net > 0 && value >= net
            ? `Must be less than the invoice (${formatMoney(net)}).`
            : '';
    }

    get priceEditHint():
        string
    {
        const max =
            this.defaults?.MaxPriceEditPercent;

        return max != null && max > 0
            ? `Edit Price : only above the MRP, at most ${this.percentText(max)}% above (this invoice only).`
            : 'Edit Price : only above the MRP (this invoice only).';
    }

    get specialHint():
        string
    {
        const max =
            this.defaults?.MaxDiscountPercent;

        const cap =
            this.maxSpecialTk > 0
                ? `at most Tk ${formatMoney(this.maxSpecialTk)} on the invoice`
                : max != null && max > 0
                    ? `at most ${this.percentText(max)}%`
                    : 'no limit';

        if
        (
            this.priceEditUsed
        )
        {
            return 'Price raised above the MRP on the lines (Edit Price); clear the prices to give a special or fractional discount.';
        }

        if
        (
            this.lineSpecialUsed
        )
        {
            return `Special discount per line, % or Tk (${cap}); clear the lines to raise a price or use the invoice special / fractional.`;
        }

        if
        (
            this.invoiceSpecialUsed
        )
        {
            return `Special discount on the invoice (${cap}), spread over the lines by value; clear it to use per line % / Tk, a price raise or a fractional discount.`;
        }

        return `One method per invoice (${cap}) : per line % or Tk, or on the whole invoice (% or Tk); or a price raise; or a fractional discount.`;
    }

    onSpecialTypeChange
    (
        value:
            any
    ):
        void
    {
        const type:
            SalesInvoiceSpecialType =
            value === 'Percent' || value === 'Amount'
                ? value
                : 'None';

        this.specialType =
            type;

        if
        (
            type === 'None'
        )
        {
            this.specialValueText =
                '';
        }

        this.onChanged();
    }

    onSpecialValueChange
    (
        value:
            string | number
    ):
        void
    {
        this.specialValueText =
            String(value ?? '');

        this.onChanged();
    }

    // MRP cell : "500.00" or "6 @ 500.00 + 4 @ 550.00"
    mrpText
    (
        row:
            ItemRow
    ):
        string
    {
        if
        (
            row.priced
        )
        {
            return row.priced.MrpText
                ||
                formatMoney(row.priced.Mrp);
        }

        return row.entry.Mrp > 0
            ? formatMoney(row.entry.Mrp)
            : '-';
    }

    // "2 MRPs in stock" whenever the batches taken differ
    mrpNote
    (
        row:
            ItemRow
    ):
        string
    {
        const priced =
            row.priced;

        if
        (
            !priced
            ||
            !(priced.HasMixedMrp || priced.MrpCount > 1)
        )
        {
            return '';
        }

        return `${Math.max(2, priced.MrpCount)} MRPs in stock`;
    }

    lineMeta
    (
        row:
            ItemRow
    ):
        string
    {
        const code =
            row.priced?.ProductCode || row.entry.ProductCode;

        const part =
            row.priced?.PartNumber || row.entry.PartNumber;

        return part
            ? `${code} || ${part}`
            : code;
    }

    lineName
    (
        row:
            ItemRow
    ):
        string
    {
        const name =
            row.priced?.ProductName || row.entry.ProductName;

        const part =
            row.priced?.PartNumber || row.entry.PartNumber;

        // "<Part No> - <Part Name>" : the part number is in the meta line
        return part && name.startsWith(`${part} - `)
            ? name.substring(part.length + 3)
            : name;
    }

    // Batches taken (title of the MRP cell)
    allocationTitle
    (
        row:
            ItemRow
    ):
        string
    {
        const allocations =
            row.priced?.Allocations ?? [];

        if
        (
            allocations.length === 0
        )
        {
            return '';
        }

        return allocations
            .map
            (
                x =>
                    x.StockBatchId > 0
                        ? `${x.BatchNo} : ${this.qtyString(x.Quantity)} @ ${formatMoney(x.UnitPrice || x.Mrp)}`
                        : `Without stock : ${this.qtyString(x.Quantity)}`
            )
            .join('\n');
    }

    vatTitle
    (
        row:
            ItemRow
    ):
        string
    {
        const priced =
            row.priced;

        if
        (
            !priced
        )
        {
            return '';
        }

        if
        (
            priced.VatOnTop > 0
        )
        {
            return `VAT ${this.percentText(priced.VatRate)}% added on top : ${formatMoney(priced.VatOnTop)} · VAT paid at source : ${formatMoney(priced.BaseVat)}`;
        }

        return `VAT ${this.percentText(priced.VatRate)}% inside the MRP : ${formatMoney(priced.VatInside)} · VAT paid at source : ${formatMoney(priced.BaseVat)}`;
    }

    lineFlags
    (
        row:
            ItemRow
    ):
        { text: string; tone: 'warn' | 'error' }[]
    {
        const priced =
            row.priced;

        if
        (
            !priced
        )
        {
            return [];
        }

        const flags:
            { text: string; tone: 'warn' | 'error' }[] =
            [];

        if
        (
            priced.BelowCost
        )
        {
            flags.push(
            {
                text:priced.BelowCostMessage || 'Below cost',
                tone:this.switches?.BlockSaleBelowCost ? 'error' : 'warn'
            });
        }

        // A quotation needs no stock : only a note, never an error
        if
        (
            priced.StockShort
            &&
            this.isQuotation
        )
        {
            flags.push(
            {
                text:`On hand ${this.qtyString(priced.OnHand)} now : a quotation needs no stock`,
                tone:'warn'
            });
        }
        else if
        (
            priced.StockShort
        )
        {
            flags.push(
            {
                text:
                    priced.UnallocatedQuantity > 0
                        ? `${this.qtyString(priced.UnallocatedQuantity)} without stock (on hand ${this.qtyString(priced.OnHand)})`
                        : `Short of stock (on hand ${this.qtyString(priced.OnHand)})`,
                tone:this.switches?.AllowSaleWithoutStock ? 'warn' : 'error'
            });
        }

        if
        (
            priced.ReturnedQuantity > 0
        )
        {
            flags.push(
            {
                text:`${this.qtyString(priced.ReturnedQuantity)} returned`,
                tone:'warn'
            });
        }

        return flags;
    }

    get totalQuantityText():
        string
    {
        const total =
            roundMoney(this.lines.reduce((sum, line) => sum + line.Quantity, 0));

        return this.qtyString(total);
    }

    // Some lines' batches have different MRPs (Sell at Batch MRP)
    get mixedMrpLines():
        number
    {
        return this.rows.filter(row => !!this.mrpNote(row)).length;
    }


    //===========================================================
    // Quote (debounced; the server prices everything)
    //===========================================================

    // Any change that moves the figures
    private onChanged():
        void
    {
        this.actionError =
            '';

        this.rebuildRows();

        this.checkForChanges();

        this.scheduleQuote();

        this.refresh();
    }

    private scheduleQuote():
        void
    {
        if
        (
            !this.isEditable
        )
        {
            return;
        }

        this.clearTimer('quote');

        if
        (
            this.lines.length === 0
        )
        {
            this.quoteSubscription?.unsubscribe?.();

            this.quote =
                null;

            this.quoteDirty =
                false;

            this.quoteBusy =
                false;

            this.quoteFailed =
                '';

            this.rebuildRows();

            return;
        }

        this.quoteDirty =
            true;

        this.quoteTimer =
            window.setTimeout(
                () =>
                    this.runQuote(),
                350
            );
    }

    private runQuote():
        void
    {
        this.clearTimer('quote');

        if
        (
            !this.isEditable
            ||
            this.lines.length === 0
            ||
            !this.warehouseId
        )
        {
            this.quoteDirty =
                false;

            this.refresh();

            return;
        }

        const seq =
            ++this.quoteSeq;

        this.quoteSubscription?.unsubscribe?.();

        this.quoteBusy =
            true;

        this.quoteDirty =
            false;

        this.refresh();

        this.quoteSubscription =
            this.salesInvoiceService
                .quote(this.buildPayload(), this.isQuotation, this.isQuotation ? '' : (this.invoice?.InvoiceNo ?? ''))
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe
                ({
                    next:
                        (quote: SalesInvoiceQuote) =>
                        {
                            if
                            (
                                seq !== this.quoteSeq
                            )
                            {
                                return;
                            }

                            this.quote =
                                quote;

                            this.quoteBusy =
                                false;

                            this.quoteFailed =
                                '';

                            this.syncFromQuote();

                            this.rebuildRows();

                            this.toastQuoteMessages();

                            this.refresh();
                        },

                    error:
                        (error: unknown) =>
                        {
                            if
                            (
                                seq !== this.quoteSeq
                            )
                            {
                                return;
                            }

                            this.quoteBusy =
                                false;

                            this.quoteFailed =
                                this.errorText(error, 'The prices could not be worked out. Check the lines and try again.');

                            this.toast.error(
                                this.page.fullTitle,
                                this.quoteFailed);

                            this.refresh();
                        }
                });
    }

    // The server's on hand / MRP onto the entered lines
    private syncFromQuote():
        void
    {
        const lines =
            this.quote?.Lines ?? [];

        this.lines.forEach
        (
            (entry, index) =>
            {
                const priced =
                    lines[index];

                if
                (
                    priced
                    &&
                    priced.ProductId === entry.ProductId
                )
                {
                    entry.OnHand =
                        priced.OnHand;

                    entry.Mrp =
                        priced.Mrp;
                }
            }
        );
    }

    // The server's checks : one toast each, only when a message is
    // new (amounts ignored, so adding an item does not repeat it).
    // Credit messages are told only when a customer is picked (and
    // by Save, which refuses with the same message).
    private quoteToasted =
        new Set<string>();

    private creditToastPending =
        false;

    private static isCreditMessage
    (
        text:
            string
    ):
        boolean
    {
        return /credit/i.test(text);
    }

    private static messageKey
    (
        text:
            string
    ):
        string
    {
        return text.replace(/[\d.,]+/g, '#');
    }

    private toastQuoteMessages():
        void
    {
        const errors =
            (this.quote?.Errors ?? [])
                .filter(text => this.hasCustomer || text !== SalesInvoiceForm.CUSTOMER_REQUIRED);

        const warnings =
            this.quote?.Warnings ?? [];

        const all =
            [
                ...errors.map(text => ({ text, error: true })),
                ...warnings.map(text => ({ text, error: false }))
            ];

        const now =
            new Set<string>();

        for (const message of all)
        {
            const key =
                SalesInvoiceForm.messageKey(message.text);

            now.add(key);

            const credit =
                SalesInvoiceForm.isCreditMessage(message.text);

            const show =
                credit
                    ? this.creditToastPending
                    : !this.quoteToasted.has(key);

            if (!show)
            {
                continue;
            }

            // EMI sale / In-House EMI : a step still to do (the EMI
            // row, the plan, the rest
            // on Checkout), not a mistake : a blue note, not red
            if (message.error && /^(EMI sale|In-House EMI) :/i.test(message.text))
            {
                this.toast.info(this.page.fullTitle, message.text);
            }
            else if (message.error)
            {
                this.toast.error(this.page.fullTitle, message.text);
            }
            else
            {
                this.toast.warning(this.page.fullTitle, message.text);
            }
        }

        this.creditToastPending =
            false;

        this.quoteToasted =
            now;
    }

    get quoteErrors():
        string[]
    {
        return this.isEditable && !this.quoteDirty && !this.quoteBusy
            ? (this.quote?.Errors ?? [])
                .filter(text => this.hasCustomer || text !== SalesInvoiceForm.CUSTOMER_REQUIRED)
            : [];
    }

    get quoteWarnings():
        string[]
    {
        return this.isEditable && !this.quoteDirty && !this.quoteBusy
            ? this.quote?.Warnings ?? []
            : [];
    }


    //===========================================================
    // Summary figures
    //===========================================================

    get localPaid():
        number
    {
        return roundMoney(
            this.payments.reduce((sum, row) => sum + (Number(row.Amount) || 0), 0)
        );
    }

    get figures():
        InvoiceFigures
    {
        if
        (
            !this.isEditable
            &&
            this.invoice
        )
        {
            const invoice =
                this.invoice;

            return {
                Gross:invoice.GrossAmount,
                CampaignMembership:invoice.CampaignMembershipDiscount,
                Campaign:invoice.CampaignDiscount,
                Membership:invoice.MembershipDiscount,
                Special:invoice.SpecialDiscount,
                Fractional:invoice.FractionalDiscount,
                InvoiceTotal:invoice.InvoiceTotal,
                VatInside:invoice.TotalVatInside,
                VatOnTop:roundMoney((invoice.Lines ?? []).reduce((sum, x) => sum + (Number(x.VatOnTop) || 0), 0)),
                Paid:invoice.PaidAmount,
                Due:invoice.DueAmount
            };
        }

        const quote =
            this.quote;

        const paid =
            this.localPaid;

        if
        (
            !quote
        )
        {
            return {
                Gross:0,
                CampaignMembership:0,
                Campaign:0,
                Membership:0,
                Special:0,
                Fractional:0,
                InvoiceTotal:0,
                VatInside:0,
                VatOnTop:0,
                Paid:paid,
                Due:0
            };
        }

        return {
            Gross:quote.GrossAmount,
            CampaignMembership:quote.CampaignMembershipDiscount,
            Campaign:quote.CampaignDiscount,
            Membership:quote.MembershipDiscount,
            Special:quote.SpecialDiscount,
            Fractional:quote.FractionalDiscount,
            InvoiceTotal:quote.InvoiceTotal,
            VatInside:quote.TotalVatInside,
            VatOnTop:roundMoney((quote.Lines ?? []).reduce((sum, x) => sum + (Number(x.VatOnTop) || 0), 0)),
            Paid:paid,
            Due:roundMoney(Math.max(0, quote.InvoiceTotal - this.paidBefore - paid))
        };
    }

    // "Campaign / Membership" row label : which one applied
    get campaignMembershipLabel():
        string
    {
        const figures =
            this.figures;

        if
        (
            figures.Campaign > 0
            &&
            figures.Membership > 0
        )
        {
            return 'Campaign / Membership';
        }

        if
        (
            figures.Campaign > 0
        )
        {
            return 'Campaign Discount';
        }

        const card =
            this.invoice?.MembershipCardName
            ||
            this.quote?.Membership?.CardName
            ||
            this.customer?.Membership?.CardName
            ||
            '';

        return card
            ? `Membership (${card})`
            : 'Campaign / Membership';
    }

    get totalInWords():
        string
    {
        return amountInWords(
            this.figures.InvoiceTotal
        );
    }

    // Charges the customer pays on top (shown as RV does)
    get customerCharges():
        VoucherDebitLine[]
    {
        return this.payments.filter
        (
            row =>
                customerOnTop(row) > 0
        );
    }

    get customerChargeTotal():
        number
    {
        return roundMoney(
            this.customerCharges.reduce((sum, row) => sum + customerOnTop(row), 0)
        );
    }

    // What the customer pays on top of one payment row (EMI : the
    // customer's part of the card charge and of the interest)
    onTop
    (
        row:
            VoucherDebitLine
    ):
        number
    {
        return customerOnTop(row);
    }

    // The charge shown on a payment row. EMI : card charge +
    // interest (what the bank keeps).
    chargeShown
    (
        row:
            VoucherDebitLine
    ):
        number
    {
        return row.Mode === 'EMI'
            ? roundMoney((Number(row.ChargeAmount) || 0) + (Number(row.InterestAmount) || 0))
            : roundMoney(Number(row.ChargeAmount) || 0);
    }

    // ... and who pays it
    chargeSide
    (
        row:
            VoucherDebitLine
    ):
        string
    {
        if (row.Mode !== 'EMI')
        {
            return row.ChargeBorneBy === 'Customer'
                ? 'customer, on top'
                : 'company';
        }

        const top =
            customerOnTop(row);

        const company =
            emiCompanyPart(row);

        return top > 0 && company > 0
            ? `customer ${formatMoney(top)} on top, company ${formatMoney(company)}`
            : top > 0
                ? 'customer, on top'
                : 'company';
    }

    //===========================================================
    // EMI row : the reimbursement scheme of the sale (2026-11-22)
    // The server finds it (brand, tenure, invoice date). Applied
    // rows : from the invoice's quote. While the Payment Desk is
    // open : asked again for the desk's rows, a moment after the
    // last change.
    //===========================================================

    deskEmi:
        SalesInvoiceEmiScheme | null =
        null;

    private deskEmiTimer:
        any =
        null;

    private deskEmiSeq = 0;

    //===========================================================
    // Summary : the charge of each MFS / POS / EMI row, with a
    // View (2026-11-29) : the salesman checks the figures before
    // Save without opening the Payment Desk again
    //===========================================================

    get chargedPayments():
        VoucherDebitLine[]
    {
        return this.payments.filter(row => hasCharge(row));
    }

    // The customer's part on top of a row (EMI : charge + interest)
    paymentOnTop
    (
        row:
            VoucherDebitLine
    ):
        number
    {
        return customerOnTop(row);
    }

    paymentCharge
    (
        row:
            VoucherDebitLine
    ):
        number
    {
        return roundMoney((Number(row.ChargeAmount) || 0) + (row.Mode === 'EMI' ? (Number(row.InterestAmount) || 0) : 0));
    }

    chargePreviewRow:
        VoucherDebitLine | null =
        null;

    // Summary : the drop-down of the charged payments; the row
    // under the mouse shows its figures beside the list
    chargeMenuOpen = false;

    chargeHoverRow:
        VoucherDebitLine | null =
        null;

    toggleChargeMenu():
        void
    {
        this.chargeMenuOpen =
            !this.chargeMenuOpen;

        this.chargeHoverRow =
            null;

        this.refresh();
    }

    hoverCharge
    (
        row:
            VoucherDebitLine | null
    ):
        void
    {
        this.chargeHoverRow =
            row;

        this.refresh();
    }

    openChargePreview
    (
        row:
            VoucherDebitLine
    ):
        void
    {
        this.chargeMenuOpen =
            false;

        this.chargeHoverRow =
            null;

        this.chargePreviewRow =
            row;

        this.refresh();
    }

    closeChargePreview():
        void
    {
        this.chargePreviewRow =
            null;

        this.refresh();
    }

    // EMI : the supplier's claim of the applied row (null = none)
    get summaryEmiClaim():
        number | null
    {
        return this.payments.some(row => row.Mode === 'EMI') && this.quote?.Emi
            ? this.quote.Emi.ClaimAmount
            : null;
    }

    // Summary : the scheme of the applied EMI row
    get emiSchemeNote():
        string
    {
        return this.payments.some(row => row.Mode === 'EMI')
            ? (this.quote?.Emi?.Note ?? '')
            : '';
    }

    // Payment Desk header : the EMI bell (2026-11-22). It blinks
    // while the EMI figures were not looked at since they last
    // changed; a click opens the big preview of the desk.
    deskEmiTick = 0;

    private deskEmiSeenKey = '';

    private get deskEmiKey():
        string
    {
        const emi =
            this.deskRows.find(row => row.Mode === 'EMI');

        return emi && (Number(emi.ChargeAmount) || 0) + (Number(emi.InterestAmount) || 0) > 0
            ? [
                emi.Amount, emi.ChargeAmount, emi.InterestAmount,
                emi.CustomerChargeAmount || 0, emi.CustomerInterestAmount || 0,
                emi.TenureMonths, emi.EmiSchemeCode ?? '', emi.EmiSchemeInterestAmount || 0,
                this.deskEmi?.Note ?? ''
            ].join('|')
            : '';
    }

    get deskEmiBell():
        boolean
    {
        return this.deskEmiKey.length > 0;
    }

    get deskEmiBlink():
        boolean
    {
        return this.deskEmiKey !== this.deskEmiSeenKey;
    }

    onDeskEmiBell():
        void
    {
        this.deskEmiSeenKey =
            this.deskEmiKey;

        this.deskEmiTick++;

        this.refresh();
    }

    // Payment Desk : the schemes the EMI row picks from (the
    // bike's brand, valid on the invoice date)
    private readonly noEmiSchemes:
        EmiSchemeOption[] =
        [];

    get deskEmiSchemes():
        EmiSchemeOption[]
    {
        return this.deskEmi?.Schemes ?? this.noEmiSchemes;
    }

    // Payment Desk : the scheme of the desk's EMI row
    get deskEmiNote():
        string
    {
        return this.deskRows.some(row => row.Mode === 'EMI')
            ? (this.deskEmi?.Note ?? '')
            : '';
    }

    private scheduleDeskEmi():
        void
    {
        if (this.deskEmiTimer)
        {
            window.clearTimeout(this.deskEmiTimer);

            this.deskEmiTimer = null;
        }

        const emi =
            this.deskRows.find(row => row.Mode === 'EMI');

        if
        (
            !this.isEditable
            ||
            !emi
            ||
            !(emi.Amount > 0)
        )
        {
            this.deskEmiSeq++;

            this.deskEmi = null;

            return;
        }

        this.deskEmiTimer =
            window.setTimeout(
                () =>
                {
                    this.deskEmiTimer = null;

                    const seq =
                        ++this.deskEmiSeq;

                    this.salesInvoiceService
                        .quote(
                            {
                                ...this.buildPayload(),
                                Payments:this.deskRows.map(row => this.paymentRow(row))
                            },
                            this.isQuotation,
                            this.isQuotation ? '' : (this.invoice?.InvoiceNo ?? ''))
                        .pipe(takeUntilDestroyed(this.destroyRef))
                        .subscribe
                        ({
                            next:
                                (quote: SalesInvoiceQuote) =>
                                {
                                    if (seq !== this.deskEmiSeq)
                                    {
                                        return;
                                    }

                                    this.deskEmi =
                                        quote.Emi ?? null;

                                    this.refresh();
                                },
                            error:
                                () =>
                                {
                                    // the note is a help only
                                }
                        });
                },
                600
            );
    }

    // Balance > 0 : credit (0022, not walk-in, 0023 rules)
    get dueNote():
        string
    {
        const due =
            this.figures.Due;

        if
        (
            !this.isEditable
            ||
            !(due > 0)
            ||
            !this.quote
        )
        {
            return '';
        }

        if (this.isInHouse)
        {
            return `Tk ${formatMoney(due)} is financed on In-House EMI.`;
        }

        if
        (
            this.customer?.IsWalkIn
        )
        {
            return 'Walk-in customers are cash only : collect the balance through Checkout.';
        }

        if
        (
            !this.switches?.AllowCreditSale
        )
        {
            return 'Credit sale is not allowed : collect the balance through Checkout.';
        }

        return `Tk ${formatMoney(due)} goes to the customer's receivable (credit sale).`;
    }

    get dueBlocked():
        boolean
    {
        // EMI : fully paid on Checkout (down payment + EMI row)
        if (this.paymentTerm === 'EMI')
        {
            return !this.isInHouse && this.isEditable && this.figures.Due > 0;
        }

        return this.isEditable
            &&
            this.figures.Due > 0
            &&
            (
                this.paymentTerm === 'Cash'
                ||
                !!this.customer?.IsWalkIn
                ||
                !this.switches?.AllowCreditSale
            );
    }


    //===========================================================
    // Checkout : Payment Desk modal
    //===========================================================

    get modeList():
        string[]
    {
        const allowed =
            VOUCHER_MODES.receipt as string[];

        const modes =
            this.page.paymentModes.filter(mode => allowed.includes(mode) && mode !== 'EMI');

        // EMI (2026-11-22) : a receipt row of the invoice, only with
        // payment term EMI on a page that sells on EMI (MB)
        return this.paymentTerm === 'EMI' && !this.isInHouse && !!this.defaults?.EmiAvailable
            ? [...modes, 'EMI']
            : modes;
    }

    onCheckout():
        void
    {
        if
        (
            !this.isEditable
        )
        {
            this.openDeskView();

            return;
        }

        // (owner 2026-12-24) the items can be put first, but nothing
        // is collected before the customer is picked
        if (!this.isQuotation && !this.hasCustomer)
        {
            this.actionError =
                'Pick the customer first : Checkout opens after that.';

            this.toast.warning(this.page.fullTitle, this.actionError);

            return;
        }

        if
        (
            this.lines.length === 0
            ||
            !this.quote
            ||
            !(this.quote.InvoiceTotal > 0)
        )
        {
            this.actionError =
                'Add the items first : Checkout collects the invoice total.';

            this.refresh();

            return;
        }

        this.deskRows =
            this.payments.map(row => ({ ...row }));

        this.deskSnapshot =
            JSON.stringify(this.deskRows);

        this.deskInput =
            this.deskRows.map(row => ({ ...row }));

        // EMI row : its schemes load at once
        this.scheduleDeskEmi();

        this.deskConfirmClose =
            false;

        this.deskError =
            '';

        this.buildDeskModeItems();

        this.deskAmountText =
            this.deskToCollect > 0
                ? this.deskToCollect.toFixed(2)
                : '';

        // The EMI preview opens only on a click (View / the bell),
        // never by itself when the desk opens
        this.deskEmiTick = 0;

        this.checkoutOpen =
            true;

        this.loadPaymentSetup();

        this.refresh();
    }

    // View : the saved payments, read only
    private openDeskView():
        void
    {
        this.deskRows =
            this.payments.map(row => ({ ...row }));

        this.deskInput =
            this.deskRows.map(row => ({ ...row }));

        // EMI row : its schemes load at once
        this.scheduleDeskEmi();

        this.deskSnapshot =
            JSON.stringify(this.deskRows);

        this.deskConfirmClose =
            false;

        this.deskError =
            '';

        // The EMI preview opens only on a click (View / the bell),
        // never by itself when the desk opens
        this.deskEmiTick = 0;

        this.checkoutOpen =
            true;

        this.refresh();
    }

    // Credit Sale : the part of the invoice left on credit (0 =
    // not a credit sale); what is still to collect now, on the
    // Summary and on the Payment Desk
    get creditOnInvoice():
        number
    {
        if (this.paymentTerm !== 'Credit' || !(this.creditAmount > 0))
        {
            return 0;
        }

        return roundMoney(
            Math.min(
                this.creditAmount,
                Math.max(0, this.figures.InvoiceTotal - this.paidBefore)));
    }

    //-----------------------------------------------------------
    // In-House EMI, a saved invoice (owner 2026-11-27) : the
    // invoice carries its principal only. A posted sales return
    // settles the principal still due : Adjusted by return, then
    // the Balance, with the state (Returned for Resale / Returned
    // to Regular Stock). A take-back value below the principal due
    // leaves the rest as the balance.
    //-----------------------------------------------------------

    get returnAdjusted():
        number
    {
        return !this.isEditable && this.invoice
            ? roundMoney(Math.max(0, this.invoice.ReturnAdjusted || 0))
            : 0;
    }

    get returnState():
        string
    {
        return !this.isEditable && this.invoice
            ? this.invoice.ReturnState || ''
            : '';
    }

    get returnNos():
        string
    {
        return !this.isEditable && this.invoice
            ? this.invoice.ReturnNos || ''
            : '';
    }

    // The Balance row : the due less what a return settled
    get balanceShown():
        number
    {
        return roundMoney(Math.max(0, this.figures.Due - this.returnAdjusted));
    }

    // Checks received on the invoice that are not cleared yet
    // (owner 2026-12-02) : inside Paid, shown under it on a saved
    // invoice. The customer file and registration are held.
    get checkInHand():
        number
    {
        return !this.isEditable && this.invoice
            ? roundMoney(Math.max(0, this.invoice.CheckInHand || 0))
            : 0;
    }

    // The recovery charge of a dishonoured check that is still due
    // (owner 2026-12-03) : not the price, shown on its own row
    get checkCharge():
        number
    {
        return !this.isEditable && this.invoice
            ? roundMoney(Math.max(0, this.invoice.CheckCharge || 0))
            : 0;
    }

    // Dishonoured / Pending / Deposited : the title of the yellow
    // row under Paid
    get checkTitle():
        string
    {
        const stage =
            checkStageOf(this.invoice?.CheckNote);

        return stage === 'Dishonoured' ? 'Check dishonoured'
            : stage === 'Deposited' ? 'Check deposited, waiting in clearing'
            : 'Check in hand, not deposited yet';
    }

    get checkNote():
        string
    {
        const text =
            this.invoice?.CheckNote ?? '';

        return text
            ? text.charAt(0).toUpperCase() + text.slice(1)
            : '';
    }

    // Registration fees still to collect that are NOT on the
    // invoice (a partial payment was taken on it) : shown under the
    // Balance on a saved invoice, on screen only (owner 2026-11-27)
    get registrationDue():
        number
    {
        return !this.isEditable && this.invoice
            ? roundMoney(Math.max(0, this.invoice.RegistrationDue || 0))
            : 0;
    }

    // Balance of the invoice + the registration still to collect
    get stillToPayInAll():
        number
    {
        return roundMoney(this.balanceShown + this.registrationDue);
    }

    get balanceNote():

        string
    {
        if (!(this.balanceShown > 0))
        {
            return '';
        }

        if (!this.isEditable && this.isInHouse)
        {
            return '(principal due)';
        }

        if (this.emiFinancedOnInvoice > 0)
        {
            return this.collectNow > 0 ? '(financed + down payment)' : '(financed)';
        }

        return '(credit)';
    }

    // In-House EMI (2026-11-25) : the part of the invoice the
    // company finances - the total less the down payment (the one
    // agreed on EMI Terms, or the plan's least). Like the credit of
    // a credit sale, Checkout does not ask for it.
    get emiFinancedOnInvoice():
        number
    {
        if (!this.isInHouse || !this.emiPlan || this.lines.length === 0)
        {
            return 0;
        }

        const total =
            this.figures.InvoiceTotal;

        const down =
            this.emiAgreedDown > 0 && this.emiAgreedDown < total
                ? Math.max(this.emiAgreedDown, this.inHouseLeastDown)
                : this.inHouseLeastDown;

        return roundMoney(Math.max(0, total - down));
    }

    // Under the balance (information only) : EMI : 12 instalments
    // of 8,334.00 - interest 12,000.00 - customer pays in all
    // 164,900.00. The interest is never on the invoice : it is
    // earned as the instalments are collected.
    get emiSummaryNote():
        string
    {
        const plan =
            this.emiPlan;

        // only while the invoice is made : a saved invoice carries
        // its principal, never the interest (owner 2026-11-27)
        if (!this.isEditable || !this.isInHouse || !plan || !(this.emiMonths > 0) || this.lines.length === 0)
        {
            return '';
        }

        // the down payment still to take : what will be financed
        const financed =
            this.collectNow > 0
                ? this.emiFinancedOnInvoice
                : this.figures.Due;

        if (!(financed > 0))
        {
            return '';
        }

        const result =
            emiPlanInstalment(plan.InterestMethod, plan.InterestRate, financed, this.emiMonths, plan);

        return `EMI : ${this.emiMonths} installments of ${formatMoney(result.instalment)} - interest ${formatMoney(result.interest)} - customer pays in all ${formatMoney(roundMoney(this.figures.InvoiceTotal + result.interest))}`;
    }

    // What Checkout does not ask for : the credit of a credit sale
    // or the financed amount of an In-House EMI
    private get heldOnInvoice():
        number
    {
        return this.isInHouse
            ? this.emiFinancedOnInvoice
            : this.creditOnInvoice;
    }

    get collectNow():
        number
    {
        return roundMoney(Math.max(0, this.figures.Due - this.heldOnInvoice));
    }

    get deskToCollect():
        number
    {
        return roundMoney(Math.max(0, this.deskRemaining - this.heldOnInvoice));
    }


    // What must still be taken before Okay : a credit sale leaves
    // its credit unpaid (a credit draft saved before the Credit
    // Sale pop-up : any balance)
    get deskOkayLeft():
        number
    {
        if (this.paymentTerm === 'Credit')
        {
            return this.creditAmount > 0
                ? this.deskToCollect
                : 0;
        }

        // In-House EMI : the down payment first; the financed
        // amount stays unpaid
        if (this.isInHouse)
        {
            return this.deskToCollect;
        }

        return this.deskRemaining;
    }

    get deskTotal():
        number
    {
        return roundMoney(
            this.deskRows.reduce((sum, row) => sum + (Number(row.Amount) || 0), 0)
        );
    }

    get deskRemaining():
        number
    {
        return roundMoney(
            Math.max(0, this.figures.InvoiceTotal - this.paidBefore - this.deskTotal)
        );
    }

    get deskNeedsDetails():
        boolean
    {
        return this.deskRows.some(row => needsDetails(row.Mode));
    }

    get deskRowCount():
        number
    {
        return this.deskRows.filter(row => needsDetails(row.Mode)).length;
    }

    get deskVerifiedCount():
        number
    {
        return this.deskRows.filter(row => needsDetails(row.Mode) && isDebitRowReady(row)).length;
    }

    get deskAllVerified():
        boolean
    {
        return this.deskVerifiedCount === this.deskRowCount;
    }

    get deskProgress():
        number
    {
        return this.deskRowCount > 0
            ? Math.round(this.deskVerifiedCount * 100 / this.deskRowCount)
            : 100;
    }

    get deskFooterNote():
        string
    {
        if
        (
            !this.isEditable
        )
        {
            return 'View only.';
        }

        if
        (
            this.deskRows.length === 0
        )
        {
            return 'No payment : the whole invoice is on credit.';
        }

        if
        (
            !this.deskAllVerified
        )
        {
            const left =
                this.deskRowCount - this.deskVerifiedCount;

            return `${left} row${left === 1 ? '' : 's'} left to verify.`;
        }

        return this.deskRemaining > 0
            ? this.isInHouse
                ? this.deskToCollect > 0
                    ? `Paid ${formatMoney(this.deskTotal)} - ${formatMoney(this.deskToCollect)} of the down payment still to collect (${formatMoney(this.emiFinancedOnInvoice)} is financed).`
                    : `Paid ${formatMoney(this.deskTotal)} - ${formatMoney(this.deskRemaining)} is financed (In-House EMI).`
                : this.paymentTerm === 'EMI'
                ? `Paid ${formatMoney(this.deskTotal)} · ${formatMoney(this.deskRemaining)} still to take (add the EMI row).`
                : this.paymentTerm === 'Cash'
                    ? `Paid ${formatMoney(this.deskTotal)} · ${formatMoney(this.deskRemaining)} still to collect (cash sale).`
                    : this.deskToCollect > 0
                        ? `Paid ${formatMoney(this.deskTotal)} · ${formatMoney(this.deskToCollect)} still to collect (${formatMoney(this.creditOnInvoice)} on credit).`
                        : `Paid ${formatMoney(this.deskTotal)} · balance ${formatMoney(this.deskRemaining)} on credit.`
            : 'Fully paid. Press Okay, then Save.';
    }

    // One receipt mode unless the RV switch Multi Mode is ON
    private get deskModeLocked():
        string
    {
        // the EMI row sits beside the down payment's mode
        const other =
            this.deskRows.find(row => row.Mode !== 'EMI');

        return !this.multiMode && other
            ? other.Mode
            : '';
    }

    // EMI sale (owner, 2026-11-22) : the desk starts with the EMI
    // row - the other modes are locked until it is added; then
    // the rest (the down payment) loads in the other modes
    private get deskEmiFirst():
        boolean
    {
        return this.isEditable
            && this.paymentTerm === 'EMI'
            && this.modeList.includes('EMI')
            && !this.deskRows.some(row => row.Mode === 'EMI');
    }

    private buildDeskModeItems():
        void
    {
        const locked =
            this.deskModeLocked;

        const emiFirst =
            this.deskEmiFirst;

        this.deskModeItems =
            this.modeList
                .filter(mode => emiFirst ? mode === 'EMI' : (!locked || mode === locked || mode === 'EMI'))
                .map
                (
                    mode =>
                    ({
                        label:mode === 'MFS' ? 'MFS (mobile)' : mode === 'POS' ? 'POS (card)' : mode,
                        value:mode
                    })
                );

        if
        (
            !this.deskModeItems.some(item => item.value === this.deskMode)
        )
        {
            this.deskMode =
                this.deskModeItems.length === 1 || !this.deskMode
                    ? this.deskModeItems[0]?.value ?? ''
                    : '';
        }

        this.buildDeskLedgerItems();
    }

    // Money accounts of the mode : active, collection, branch rule
    // (as the Receipt Voucher)
    private deskCandidates():
        VoucherLedger[]
    {
        const type =
            MODE_LEDGER_TYPES[this.deskMode] ?? '';

        const branch =
            this.branchName.trim().toUpperCase();

        if
        (
            !type
        )
        {
            return [];
        }

        return this.ledgers.filter
        (
            ledger =>
            {
                if
                (
                    ledger.LedgerType !== type
                    ||
                    !ledger.CollectionAccount
                    ||
                    !ledger.IsActive
                )
                {
                    return false;
                }

                // EMI : one EMI account per invoice (a second EMI row
                // uses the account of the first)
                const emiRow =
                    this.deskMode === 'EMI'
                        ? this.deskRows.find(row => row.Mode === 'EMI')
                        : undefined;

                if
                (
                    emiRow
                    &&
                    ledger.LedgerCode !== emiRow.LedgerCode
                )
                {
                    return false;
                }

                const ledgerBranch =
                    (ledger.Branch ?? '').trim().toUpperCase();

                return type === 'Cash'
                    ? ledgerBranch === branch
                    : !ledger.BranchExclusive || ledgerBranch === branch;
            }
        );
    }

    private buildDeskLedgerItems():
        void
    {
        this.deskLedgerItems =
            this.deskCandidates()
                .sort((a, b) => a.LedgerName.localeCompare(b.LedgerName))
                .map
                (
                    ledger =>
                    ({
                        label:ledger.LedgerName,
                        value:ledger.LedgerCode
                    })
                );

        if
        (
            this.deskLedgerItems.length === 1
        )
        {
            this.deskLedgerCode =
                this.deskLedgerItems[0].value;
        }
        else if
        (
            !this.deskLedgerItems.some(item => item.value === this.deskLedgerCode)
        )
        {
            this.deskLedgerCode =
                '';
        }
    }

    onDeskModeChange
    (
        value:
            any
    ):
        void
    {
        this.deskMode =
            String(value ?? '');

        this.deskLedgerCode =
            '';

        this.deskError =
            '';

        this.buildDeskLedgerItems();

        this.refresh();
    }

    onDeskLedgerChange
    (
        value:
            any
    ):
        void
    {
        this.deskLedgerCode =
            String(value ?? '');

        this.deskError =
            '';
    }

    onDeskAmountChange
    (
        value:
            string | number
    ):
        void
    {
        this.deskAmountText =
            String(value ?? '');

        this.deskError =
            '';
    }

    get deskLedgerPlaceholder():
        string
    {
        if
        (
            !this.ledgersLoaded
        )
        {
            return 'Loading accounts...';
        }

        if
        (
            !this.deskMode
        )
        {
            return 'Select mode first';
        }

        return this.deskLedgerItems.length
            ? 'Select account'
            : `No ${this.deskMode} collection account for this branch`;
    }

    addDeskRow():
        void
    {
        if
        (
            !this.isEditable
        )
        {
            return;
        }

        const mode =
            this.deskMode as PaymentMode;

        if
        (
            !mode
        )
        {
            this.deskError =
                'Select the receipt mode.';

            this.refresh();

            return;
        }

        const ledger =
            this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if
        (
            !ledger
        )
        {
            this.deskError =
                'Select the account the money goes to.';

            this.refresh();

            return;
        }

        const amount =
            roundMoney(parseMoney(this.deskAmountText));

        if
        (
            !(amount > 0)
        )
        {
            this.deskError =
                'Amount must be more than 0.';

            this.refresh();

            return;
        }

        // No change returned in v1
        if
        (
            amount > this.deskRemaining
        )
        {
            this.deskError =
                `At most ${formatMoney(this.deskRemaining)} is left to pay (no change is given).`;

            this.refresh();

            return;
        }

        const row:
            VoucherDebitLine =
        {
            ...emptyDebitLine(mode),
            LedgerType:ledger.LedgerType,
            SubGroupCode:ledger.SubGroupCode,
            SubGroupName:ledger.SubGroupName,
            LedgerCode:ledger.LedgerCode,
            LedgerName:ledger.LedgerName,
            AccountId:ledger.AccountId,
            Amount:amount,
            // MFS : the account's charge % (amount on the desk)
            ChargePercent:
                mode === 'MFS'
                    ? roundMoney(ledger.ChargePercent)
                    : 0,
            ChargeAmount:
                mode === 'MFS'
                    ? roundMoney(amount * (ledger.ChargePercent || 0) / 100)
                    : 0,
            // MFS / POS : the customer pays the charge on top by default
            ChargeBorneBy:
                mode === 'MFS' || mode === 'POS'
                    ? 'Customer'
                    : needsDetails(mode) && mode !== 'Check'
                        ? 'Company'
                        : ''
        };

        this.deskRows =
        [
            ...this.deskRows,
            row
        ];

        this.deskInput =
            this.deskRows.map(x => ({ ...x }));

        // EMI row : its schemes load at once
        this.scheduleDeskEmi();

        this.deskError =
            '';

        this.deskAmountText =
            this.deskToCollect > 0
                ? this.deskToCollect.toFixed(2)
                : '';

        // the EMI row is in : the rest loads in the first other mode
        if
        (
            mode === 'EMI'
            &&
            this.deskRemaining > 0
        )
        {
            this.deskMode =
                '';

            this.deskLedgerCode =
                '';
        }

        this.buildDeskModeItems();

        this.refresh();
    }

    removeDeskRow
    (
        index:
            number
    ):
        void
    {
        if
        (
            !this.isEditable
        )
        {
            return;
        }

        const wasEmi =
            this.deskRows[index]?.Mode === 'EMI';

        this.deskRows =
            this.deskRows.filter((_, i) => i !== index);

        // EMI sale, the last EMI row removed : the other payments
        // are cleared too - the desk starts again from EMI
        if
        (
            wasEmi
            &&
            this.deskEmiFirst
            &&
            this.deskRows.length > 0
        )
        {
            this.deskRows =
                [];

            this.toast.info(
                'Payment Desk',
                'EMI removed : the other payments are cleared too. Start again with the EMI row.');
        }

        this.deskInput =
            this.deskRows.map(x => ({ ...x }));

        // EMI row : its schemes load at once
        this.scheduleDeskEmi();

        this.deskAmountText =
            this.deskToCollect > 0
                ? this.deskToCollect.toFixed(2)
                : '';

        this.buildDeskModeItems();

        this.refresh();
    }

    // Details from the Payment Desk (mode / ledger / amount stay)
    onDeskChange
    (
        lines:
            VoucherDebitLine[]
    ):
        void
    {
        this.deskRows =
            (lines ?? []).map(row => ({ ...row }));

        this.deskError =
            '';

        this.scheduleDeskEmi();

        this.refresh();
    }

    onDeskValidChange
    (
        value:
            boolean
    ):
        void
    {
        // The footer reads the rows; nothing to keep
        void value;
    }

    deskRowState
    (
        row:
            VoucherDebitLine
    ):
        string
    {
        if
        (
            !needsDetails(row.Mode)
        )
        {
            return 'Ready';
        }

        if
        (
            isDebitRowReady(row)
        )
        {
            return 'Verified';
        }

        return debitDetailIssue(row)
            ? 'Details needed'
            : 'Ready to verify';
    }

    deskRowReady
    (
        row:
            VoucherDebitLine
    ):
        boolean
    {
        return isDebitRowReady(row);
    }

    private get deskChanged():
        boolean
    {
        return JSON.stringify(this.deskRows) !== this.deskSnapshot;
    }

    onDeskClose():
        void
    {
        if
        (
            this.isEditable
            &&
            this.deskChanged
        )
        {
            this.deskConfirmClose =
                true;

            this.refresh();

            return;
        }

        this.closeDesk();
    }

    onDeskKeepEditing():
        void
    {
        this.deskConfirmClose =
            false;

        this.refresh();
    }

    onDeskDiscard():
        void
    {
        this.closeDesk();
    }

    private closeDesk():
        void
    {
        this.checkoutOpen =
            false;

        this.deskConfirmClose =
            false;

        this.deskError =
            '';

        this.refresh();
    }

    // Okay : keep the rows on the invoice
    onDeskOkay():
        void
    {
        if
        (
            !this.isEditable
        )
        {
            this.closeDesk();

            return;
        }

        const notReady =
            this.deskRows.find(row => !isDebitRowReady(row));

        if
        (
            notReady
        )
        {
            this.deskError =
                `${notReady.Mode} ${formatMoney(notReady.Amount)} : ${debitDetailIssue(notReady) || 'press Verify Row on the Payment Desk.'}`;

            this.refresh();

            return;
        }

        if
        (
            this.deskTotal > roundMoney(this.figures.InvoiceTotal - this.paidBefore)
        )
        {
            this.deskError =
                this.paidBefore > 0
                    ? `The payments (${formatMoney(this.deskTotal)}) are more than the balance after the ${this.exchangeAmount > 0 ? 'exchange value' : 'booking advance'} (${formatMoney(roundMoney(this.figures.InvoiceTotal - this.paidBefore))}).`
                    : `The payments (${formatMoney(this.deskTotal)}) are more than the invoice total (${formatMoney(this.figures.InvoiceTotal)}).`;

            this.refresh();

            return;
        }

        this.payments =
            this.deskRows.map(row => ({ ...row }));

        this.syncEmiAccount();

        this.closeDesk();

        this.onChanged();
    }

    chargeRecoveryCode
    (
        mode:
            string
    ):
        string
    {
        return CHARGE_RECOVERY_LEDGERS[mode] ?? '';
    }


    //===========================================================
    // Payload
    //===========================================================

    private paymentRow
    (
        row:
            VoucherDebitLine
    ):
        SalesInvoicePaymentRow
    {
        return {
            Mode:row.Mode,
            LedgerType:row.LedgerType,
            SubGroupCode:row.SubGroupCode,
            SubGroupName:toAsciiText(row.SubGroupName),
            LedgerCode:row.LedgerCode,
            LedgerName:toAsciiText(row.LedgerName),
            AccountId:row.AccountId,
            Amount:roundMoney(row.Amount),
            ShortNotes:toAsciiText(row.ShortNotes).trim(),
            ChargePercent:roundMoney(row.ChargePercent),
            ChargeAmount:roundMoney(row.ChargeAmount),
            ChargeBorneBy:row.ChargeBorneBy || '',
            CardSetupId:row.CardSetupId || 0,
            CardName:toAsciiText(row.CardName),
            TransactionRef:toAsciiText(row.TransactionRef).trim(),
            TenureMonths:row.TenureMonths || 0,
            InterestPercent:row.InterestPercent || 0,
            InterestAmount:row.InterestAmount || 0,
            TotalCharged:row.TotalCharged || 0,
            // EMI : the customer's part, on top (the scheme and its
            // claim are set by the server)
            CustomerChargeAmount:row.Mode === 'EMI' ? roundMoney(Number(row.CustomerChargeAmount) || 0) : 0,
            CustomerInterestAmount:row.Mode === 'EMI' ? roundMoney(Number(row.CustomerInterestAmount) || 0) : 0,
            // EMI : the picked scheme and the interest of its tenure
            // (the server checks both and works out the claim)
            EmiSchemeCode:row.Mode === 'EMI' ? (row.EmiSchemeCode ?? '') : '',
            EmiSchemeInterestAmount:row.Mode === 'EMI' ? roundMoney(Number(row.EmiSchemeInterestAmount) || 0) : 0,
            CheckNo:toAsciiText(row.CheckNo).trim(),
            CheckDate:row.CheckDate || '',
            CheckBank:toAsciiText(row.CheckBank).trim(),
            CheckStatus:'',
            ClearedVoucherNo:''
        };
    }

    private buildPayload():
        CreateSalesInvoice
    {
        const special =
            this.specialType !== 'None'
                ? roundMoney(parseMoney(this.specialValueText))
                : 0;

        return {
            PageType:this.page.pageType,
            InvoiceDate:this.invoiceDate,
            BranchId:this.defaults?.Branch?.BranchId ?? this.invoice?.BranchId ?? 0,
            WarehouseId:this.warehouseId ?? 0,
            SalesPersonId:this.salesPersonId,
            CustomerId:this.customer?.CustomerId ?? 0,
            Lines:
                this.lines.map
                (
                    line =>
                    ({
                        ProductId:line.ProductId,
                        Quantity:line.Quantity,
                        UnitPrice:this.canEditPrice || line.UnitPrice != null ? line.UnitPrice : null,
                        SpecialDiscountPercent:line.SpecialPercent,
                        SpecialDiscountTk:line.SpecialTk ?? null,
                        MotorBikeUnitId:line.MotorBikeUnitId ?? null,
                        GiftHold:line.GiftHold ?? '',
                        MembershipCardId:line.MembershipCardId ?? null
                    })
                ),
            InvoiceSpecialType:special > 0 ? this.specialType : 'None',
            InvoiceSpecialValue:special > 0 ? special : 0,
            FractionalDiscount:this.canGiveFractional ? this.fractionalValue : 0,
            Payments:this.payments.map(row => this.paymentRow(row)),
            Narration:toAsciiText(this.narration).replace(/[\r\n]+/g, ' ').trim().substring(0, 500),
            SaleType:this.isBikes ? this.saleType : '',
            PaymentTerm:this.paymentTerm,
            EmiAccountCode:this.paymentTerm === 'EMI' ? this.emiAccountCode : '',
            EmiType:this.paymentTerm === 'EMI' ? this.emiType : '',
            EmiPlanCode:this.isInHouse ? this.emiPlanCode : '',
            EmiMonths:this.isInHouse ? this.emiMonths : 0,
            EmiRegistrationIn:this.isInHouse ? (this.emiNeedsRegistration ? 'Company' : 'Customer') : '',
            CreditAmount:this.paymentTerm === 'Credit' ? this.creditAmount : 0,
            RegistrationTypeId:this.registrationSent ? this.registrationTypeId : null,
            RegistrationAmount:this.registrationSent ? this.registrationAmount : 0,
            RegistrationPartialAmount:this.registrationSent ? this.registrationPartial : 0,
            RegistrationUnitIds:this.registrationSent ? this.registrationUnitsSent : [],
            BookingId:this.isQuotation ? null : this.bookingId,
            BookingIds:this.isQuotation ? [] : [...this.bookingIds],
            ExchangePurchaseId:this.exchangeSent,
            SalesEnquiryId:this.showEnquiry ? this.enquiryId : null,
            QuotationId:this.isQuotation ? null : this.quotationLinkId
        };
    }


    //===========================================================
    // Change tracking
    //===========================================================

    private stateText():
        string
    {
        return JSON.stringify(
        {
            payload:this.buildPayload(),
            phone:this.phoneText,
            prospect:this.isQuotation ? [this.prospectName, this.prospectPhone, this.prospectAddress, this.quotationTerms] : null,
            units:this.isMbQuotation ? [this.specificUnits, this.pickedUnits().map(x => x.MotorBikeUnitId)] : null
        });
    }

    private setInitialState():
        void
    {
        this.originalState =
            this.stateText();

        this.termsChanged =
            false;

        this.hasChanges =
            false;

        this.refresh();
    }

    private checkForChanges():
        void
    {
        this.hasChanges =
            this.isEditable
            &&
            (
                this.termsChanged
                ||
                this.stateText() !== this.originalState
            );
    }


    //===========================================================
    // Header Commands (by mode and status; at most 3)
    //
    // Add          : Save, Checkout, Clear
    // Edit (Draft) : Update, Checkout, Clear
    // View Draft   : Approve, Edit
    // Approved     : Post, Return, Cancel
    // Posted       : Print (A4), Receipt (80 mm), Cancel (0029)
    // Cancelled    : Print (A4), Receipt (80 mm)
    //
    // After any action the page goes back to the list
    //===========================================================

    private get commandSlots():
        SalesInvoiceCommandList
    {
        const save:
            CommandSlot =
        {
            command:'save',
            text:this.isEditMode ? 'Update' : 'Save',
            icon:this.isEditMode ? 'fas fa-pen-to-square' : 'fas fa-floppy-disk',
            activity:''
        };

        const checkout:
            CommandSlot =
        {
            command:'checkout',
            text:'Checkout',
            icon:'fas fa-cash-register',
            activity:''
        };

        const clear:
            CommandSlot =
        {
            command:'clear',
            text:'Clear',
            icon:'fas fa-broom',
            activity:''
        };

        const edit:
            CommandSlot =
        {
            command:'edit',
            text:'Edit',
            icon:'fas fa-pen',
            activity:'Update'
        };

        const approve:
            CommandSlot =
        {
            command:'approve',
            text:'Approve',
            icon:'fas fa-circle-check',
            activity:'Approve'
        };

        const post:
            CommandSlot =
        {
            command:'post',
            text:'Post',
            icon:'fas fa-book',
            activity:'Post'
        };

        const returnToDraft:
            CommandSlot =
        {
            command:'return',
            text:'Return',
            icon:'fas fa-rotate-left',
            activity:'Return'
        };

        const cancel:
            CommandSlot =
        {
            command:'cancel',
            text:'Cancel',
            icon:'fas fa-ban',
            activity:'Cancel'
        };

        const print:
            CommandSlot =
        {
            command:'print',
            text:'Print',
            icon:'fas fa-print',
            activity:'Print'
        };

        const thermal:
            CommandSlot =
        {
            command:'thermal',
            text:'Receipt',
            icon:'fas fa-receipt',
            activity:'Print'
        };

        if
        (
            this.loading
            ||
            this.loadError
            ||
            this.branchBlocked
        )
        {
            return [];
        }

        if
        (
            this.isQuotation
        )
        {
            const convert:
                CommandSlot =
            {
                command:'convert',
                text:'Convert',
                icon:'fas fa-file-invoice',
                activity:''
            };

            if
            (
                this.isAddMode
                ||
                this.isEditable
            )
            {
                return [save, clear];
            }

            const row =
                this.quotationRow;

            if
            (
                row?.Status === 'Open'
            )
            {
                return [
                    print,
                    ...(row.HeldByInvoiceNo ? [] : [convert, edit])
                ];
            }

            return row ? [print] : [];
        }

        if
        (
            this.isAddMode
            ||
            this.isEditable
        )
        {
            return [save, checkout, clear];
        }

        const flags =
            this.defaults;

        const canPrint =
            flags?.CanPrint ?? false;

        switch
        (
            this.status
        )
        {
            case 'Draft':
                return [
                    ...(flags?.CanApprove ? [approve] : []),
                    edit,
                    ...(canPrint && this.draftPrintOn ? [print] : [])
                ];

            case 'Approved':
                return [
                    ...(flags?.CanPost ? [post] : []),
                    ...(flags?.CanReturn ? [returnToDraft] : []),
                    ...(flags?.CanCancel ? [cancel] : []),
                    ...(canPrint && this.draftPrintOn ? [print] : [])
                ];

            case 'Posted':
                return [
                    ...(canPrint ? [print, thermal] : []),
                    ...(this.canCancelPosted ? [cancel] : [])
                ];

            case 'Cancelled':
                return canPrint
                    ? [print, thermal]
                    : [];

            default:
                return [];
        }
    }

    // 0029 ON, within its days, and the role may cancel
    get canCancelPosted():
        boolean
    {
        const switches =
            this.switches;

        if
        (
            !this.defaults?.CanCancel
            ||
            !switches?.AllowCancelPosted
            ||
            !this.invoice
        )
        {
            return false;
        }

        const days =
            switches.CancelWithinDays;

        if
        (
            days == null
            ||
            days <= 0
        )
        {
            return true;
        }

        const invoiceDay =
            fromIsoDate(this.invoice.InvoiceDate);

        const today =
            fromIsoDate(this.defaults.Today || toIsoDate(new Date()));

        if
        (
            !invoiceDay
            ||
            !today
        )
        {
            return true;
        }

        const age =
            Math.round((today.getTime() - invoiceDay.getTime()) / 86400000);

        return age <= days;
    }

    private slot
    (
        index:
            number
    ):
        CommandSlot
    {
        return this.commandSlots[index]
            ??
            NO_COMMAND;
    }

    get command1():
        CommandSlot
    {
        return this.slot(0);
    }

    get command2():
        CommandSlot
    {
        return this.slot(1);
    }

    get command3():
        CommandSlot
    {
        return this.slot(2);
    }

    onCommand
    (
        index:
            number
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

        switch
        (
            this.slot(index).command
        )
        {
            case 'save':
                this.onSave();
                break;

            case 'checkout':
                this.onCheckout();
                break;

            case 'clear':
                this.onClear();
                break;

            case 'edit':
                this.goTo('edit');
                break;

            case 'approve':
                this.onApprove();
                break;

            case 'post':
                this.onPost();
                break;

            case 'return':
                this.onReturnToDraft();
                break;

            case 'cancel':
                this.openCancel();
                break;

            case 'print':
                this.openPrint(this.page.a4DocKey, this.isQuotation ? this.quotationRow?.PublicId ?? '' : this.invoice?.PublicId ?? '');
                break;

            case 'convert':
                this.convertQuotation();
                break;

            case 'thermal':
                this.openPrint(this.page.thermalDocKey);
                break;
        }
    }


    //===========================================================
    // Save (0021 OFF : the server posts at once)
    //===========================================================

    private saveIssue():
        string
    {
        if
        (
            this.isQuotation
        )
        {
            return this.quotationSaveIssue();
        }

        // no enquiry picked : the server makes one for a repeat
        // customer and asks for it on a first sale

        if
        (
            this.periodError
        )
        {
            return this.periodError;
        }

        if
        (
            !this.invoiceDate
        )
        {
            return 'Invoice Date is required.';
        }

        if
        (
            !this.warehouseId
        )
        {
            return 'Warehouse is required.';
        }

        if
        (
            !this.customer
            ||
            !(this.customer.CustomerId > 0)
        )
        {
            return 'Customer is required : search the customer and pick from the list.';
        }

        if
        (
            !this.customer.IsActive
        )
        {
            return 'This customer is inactive and cannot be invoiced.';
        }

        if
        (
            this.lines.length === 0
        )
        {
            return `Add at least one ${this.page.itemLower}.`;
        }

        if
        (
            !this.narration.trim()
        )
        {
            return 'Narration is required.';
        }

        const badQty =
            this.rows.find(row => !!this.lineQtyIssue(row));

        if
        (
            badQty
        )
        {
            return `Line ${badQty.index + 1} : ${this.lineQtyIssue(badQty)}`;
        }

        const notReady =
            this.payments.find(row => !isDebitRowReady(row));

        if
        (
            notReady
        )
        {
            return `Payment ${notReady.Mode} ${formatMoney(notReady.Amount)} needs its details : open Checkout.`;
        }

        if
        (
            this.quoteFailed
        )
        {
            return this.quoteFailed;
        }

        // The latest quote is the server's verdict
        if
        (
            this.quote
            &&
            !this.quoteDirty
            &&
            !this.quoteBusy
            &&
            !this.quote.CanSave
        )
        {
            return this.quote.Errors[0]
                ||
                'The invoice cannot be saved yet : see the messages under the items.';
        }

        return '';
    }

    onSave():
        void
    {
        if
        (
            !this.isEditable
            ||
            this.progress.busy
        )
        {
            return;
        }

        const issue =
            this.saveIssue();

        if
        (
            issue
        )
        {
            this.actionError =
                issue;

            this.refresh();

            return;
        }

        if
        (
            this.isQuotation
        )
        {
            this.confirmDialog.open(
                this.isEditMode ? 'Update Quotation' : 'Save Quotation',
                `${this.isEditMode ? 'Update' : 'Save'} the quotation (Tk ${formatMoney(this.figures.InvoiceTotal)})?`,
                () =>
                {
                    setTimeout(
                        () =>
                            this.saveQuotation()
                    );
                },
                this.isEditMode ? 'Update' : 'Save',
                'Cancel',
                'primary'
            );

            return;
        }

        const postsNow =
            !this.switches?.PostOnApproval;

        if
        (
            !postsNow
        )
        {
            this.confirmDialog.open(
                this.isEditMode ? 'Update Invoice' : 'Save Invoice',
                `${this.isEditMode ? 'Update' : 'Save'} the invoice (Tk ${formatMoney(this.figures.InvoiceTotal)}) as a draft? Nothing is posted until it is approved and posted.`,
                () =>
                {
                    setTimeout(
                        () =>
                            this.save(false)
                    );
                },
                this.isEditMode ? 'Update' : 'Save',
                'Cancel',
                'primary'
            );

            return;
        }

        const paid =
            this.localPaid;

        this.confirmDialog.open(
            this.isEditMode ? 'Update and Post' : 'Save and Post',
            `The invoice (Tk ${formatMoney(this.figures.InvoiceTotal)}) is posted at once : stock goes out and the ledgers are posted${paid > 0 ? `, with a receipt of Tk ${formatMoney(paid)}` : ''}. Continue?`,
            () =>
            {
                setTimeout(
                    () =>
                        this.save(true)
                );
            },
            this.isEditMode ? 'Update & Post' : 'Save & Post',
            'Cancel',
            'primary'
        );
    }

    private save
    (
        postsNow:
            boolean
    ):
        void
    {
        const payload =
            this.buildPayload();

        const call$:
            Observable<SalesInvoiceSaved> =
            this.isEditMode && this.invoice
                ? this.salesInvoiceService.update(
                    this.invoice.PublicId || this.routePublicId,
                    {
                        ...payload,
                        SalesInvoiceId:this.invoice.SalesInvoiceId
                    } as UpdateSalesInvoice)
                : this.salesInvoiceService.create(payload);

        // then the terms choice of the invoice
        const termsId =
            this.termsPublicId;

        const withTerms$:
            Observable<SalesInvoiceSaved> =
            call$.pipe(
                switchMap(
                    saved =>
                        this.saveTerms(saved?.PublicId || termsId).then(() => saved)
                )
            );

        this.actionError =
            '';

        this.progress
            .run(
                postsNow
                    ? 'Saving and Posting Sales Invoice'
                    : this.isEditMode ? 'Updating Sales Invoice' : 'Saving Sales Invoice',
                postsNow
                    ? 'Saving the invoice, moving the stock and posting the ledgers and the receipt...'
                    : 'Please wait while the sales invoice is being saved...',
                postsNow
                    ? 'Sales invoice posted.'
                    : 'Sales invoice saved.',
                withTerms$
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.afterSaved(
                            saved
                        );
                    },

                error:
                    error =>
                    {
                        this.actionError =
                            this.errorText(error, 'Failed to save the sales invoice.');

                        this.refresh();

                        // Prices may have moved (stock, membership)
                        this.runQuote();
                    }
            });
    }

    private afterSaved
    (
        saved:
            SalesInvoiceSaved
    ):
        void
    {
        const posted =
            saved.Posted
            ||
            saved.Status === 'Posted';

        const parts:
            string[] =
            [
                `${saved.InvoiceNo || 'The invoice'} ${posted ? 'saved and posted' : this.isEditMode ? 'updated' : 'saved as Draft'}`
            ];

        if
        (
            saved.ReceiptVoucherNo
        )
        {
            parts.push(
                `receipt ${saved.ReceiptVoucherNo}`
            );
        }

        if
        (
            saved.Warnings.length > 0
        )
        {
            parts.push(
                saved.Warnings.join(' ')
            );
        }

        if
        (
            posted
            &&
            this.switches?.PrintAfterPosting
            &&
            this.defaults?.CanPrint
            &&
            !!saved.PublicId
        )
        {
            this.openPrint(
                this.page.a4DocKey,
                saved.PublicId
            );
        }

        const notice =
            `${parts.join(' · ')}.`;

        const tone =
            saved.Warnings.length > 0 ? 'warn' : 'ok';

        // In-House EMI saved as a draft (owner 2026-11-29) : the
        // agreement paper must be completed, printed and signed
        // before the invoice can be approved; offer to go there
        const emiDraft =
            !posted
            &&
            saved.Warnings.some(x => x.includes('In-House EMI'));

        // (the list shows the notice, then offers EMI Agreements)
        this.goToList(
            notice,
            tone,
            posted && this.defaults?.CanPrint ? saved.PublicId ?? '' : '',
            emiDraft ? (saved.InvoiceNo || 'The invoice') : ''
        );
    }


    //===========================================================
    // Workflow (View)
    //===========================================================

    onApprove():
        void
    {
        const invoice =
            this.invoice;

        if
        (
            !invoice
            ||
            invoice.Status !== 'Draft'
        )
        {
            return;
        }

        // Post on Approval ON : approving posts at once
        const posts =
            !!this.switches?.PostOnApproval;

        this.confirmDialog.open(
            'Approve Sales Invoice',
            posts
                ? `Approve "${invoice.InvoiceNo}"? It is posted at once (stock, journal and receipt).`
                : `Approve "${invoice.InvoiceNo}"? It can then be posted, returned to draft or cancelled.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.runAction(
                            'Approving Sales Invoice',
                            posts ? 'Sales invoice approved and posted.' : 'Sales invoice approved.',
                            this.salesInvoiceService.approve(invoice.PublicId ?? ''),
                            posts ? `${invoice.InvoiceNo} approved and posted.` : `${invoice.InvoiceNo} approved.`
                        )
                );
            },
            'Approve',
            'Cancel',
            'primary'
        );
    }

    onReturnToDraft():
        void
    {
        const invoice =
            this.invoice;

        if
        (
            !invoice
            ||
            invoice.Status !== 'Approved'
        )
        {
            return;
        }

        this.confirmDialog.open(
            'Return to Draft',
            `Return "${invoice.InvoiceNo}" to Draft so it can be changed?`,
            () =>
            {
                setTimeout(
                    () =>
                        this.runAction(
                            'Returning Sales Invoice',
                            'Sales invoice returned to draft.',
                            this.salesInvoiceService.returnToDraft(invoice.PublicId ?? ''),
                            `${invoice.InvoiceNo} returned to Draft.`
                        )
                );
            },
            'Return',
            'Cancel',
            'primary'
        );
    }

    onPost():
        void
    {
        const invoice =
            this.invoice;

        if
        (
            !invoice
            ||
            invoice.Status !== 'Approved'
        )
        {
            return;
        }

        this.confirmDialog.open(
            'Post Sales Invoice',
            `Post "${invoice.InvoiceNo}" (Tk ${formatMoney(invoice.InvoiceTotal)})? Stock goes out and the ledgers are posted${invoice.PaidAmount > 0 ? `, with a receipt of Tk ${formatMoney(invoice.PaidAmount)}` : ''}.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.postInvoice(
                            invoice
                        )
                );
            },
            'Post',
            'Cancel',
            'primary'
        );
    }

    private postInvoice
    (
        invoice:
            SalesInvoice
    ):
        void
    {
        this.actionError =
            '';

        this.progress
            .run(
                'Posting Sales Invoice',
                'Moving the stock and posting the ledgers and the receipt...',
                'Sales invoice posted.',
                this.salesInvoiceService.post(invoice.PublicId ?? '')
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.afterSaved(
                        {
                            ...saved,
                            SalesInvoiceId:saved.SalesInvoiceId || invoice.SalesInvoiceId,
                            PublicId:saved.PublicId || invoice.PublicId,
                            InvoiceNo:saved.InvoiceNo || invoice.InvoiceNo,
                            Status:'Posted',
                            Posted:true
                        });
                    },

                error:
                    error =>
                    {
                        this.actionError =
                            this.errorText(error, 'Failed to post the sales invoice.');

                        this.refresh();
                    }
            });
    }

    private runAction
    (
        title:
            string,
        doneMessage:
            string,
        call$:
            Observable<void>,
        notice:
            string
    ):
        void
    {
        this.actionError =
            '';

        this.progress
            .run(
                title,
                'Please wait...',
                doneMessage,
                call$
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.goToList(
                            notice,
                            'ok'
                        );
                    },

                error:
                    error =>
                    {
                        this.actionError =
                            this.errorText(error, 'The action could not be completed.');

                        this.refresh();
                    }
            });
    }


    //===========================================================
    // Cancel (inline panel; reason at least 5 characters)
    //===========================================================

    // The page area of the layout (right of the sidebar, under the
    // top bar, above the footer) : the cancel pop-up is centred in it
    cancelBox:
        { left:number | null; top:number | null; width:number | null; height:number | null } =
        { left:null, top:null, width:null, height:null };

    private pageCanvasBox():
        { left:number | null; top:number | null; width:number | null; height:number | null }
    {
        const canvas =
            document.querySelector('main.content') as HTMLElement | null;

        if (!canvas)
        {
            return { left:null, top:null, width:null, height:null };
        }

        const box =
            canvas.getBoundingClientRect();

        const top =
            Math.max(box.top, 0);

        const bottom =
            Math.min(box.bottom, window.innerHeight);

        return { left:box.left, top, width:box.width, height:Math.max(bottom - top, 0) };
    }

    openCancel():
        void
    {
        if
        (
            !this.invoice
        )
        {
            return;
        }

        // the pop-up sits in the centre of the page canvas
        this.cancelBox =
            this.pageCanvasBox();

        this.cancelOpen =
            true;

        this.cancelReason =
            '';

        this.cancelError =
            '';

        this.refresh();
    }

    closeCancel():
        void
    {
        this.cancelOpen =
            false;

        this.cancelError =
            '';

        this.refresh();
    }

    onCancelReasonChange
    (
        value:
            string | number
    ):
        void
    {
        this.cancelReason =
            String(value ?? '');

        this.cancelError =
            '';
    }

    get cancelNote():
        string
    {
        if
        (
            this.status === 'Approved'
        )
        {
            return 'Nothing was posted : the invoice is only marked Cancelled.';
        }

        return 'The journal, the stock and the VAT are reversed and the invoice becomes Cancelled. The money received stays : it becomes the customer\'s credit, refunded by Accounts. This cannot be undone. Not allowed when anything was returned or a Price Adjustment was released by it.';
    }

    confirmCancel():
        void
    {
        const invoice =
            this.invoice;

        if
        (
            !invoice
        )
        {
            return;
        }

        const reason =
            toAsciiText(this.cancelReason).replace(/\s+/g, ' ').trim();

        if
        (
            reason.length < 5
        )
        {
            this.cancelError =
                'Reason is required : at least 5 characters.';

            this.refresh();

            return;
        }

        this.confirmDialog.open(
            'Cancel Sales Invoice',
            `Cancel "${invoice.InvoiceNo}"? ${invoice.Status === 'Posted' ? 'Everything it posted is reversed.' : ''}`.trim(),
            () =>
            {
                setTimeout(
                    () =>
                        this.runAction(
                            'Cancelling Sales Invoice',
                            'Sales invoice cancelled.',
                            this.salesInvoiceService.cancel(invoice.PublicId ?? '', reason),
                            `${invoice.InvoiceNo} cancelled.`
                        )
                );
            },
            'Cancel Invoice',
            'Keep Invoice',
            'danger'
        );
    }


    //===========================================================
    // Sales Quotations : load / save / convert
    //===========================================================

    // Quotation page (edit / view) : the quotation, then the
    // defaults of today (prices are the day's)
    private loadQuotation():
        void
    {
        this.loading =
            true;

        this.loadError =
            '';

        this.refresh();

        this.quotationService
            .getById(this.page.quotationApiPath, this.routePublicId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    quotation =>
                    {
                        this.quotationRow =
                            quotation;

                        this.entityId =
                            quotation.SalesQuotationId;

                        // Only an open quotation with no invoice is
                        // edited; others open in View
                        if
                        (
                            this.isEditMode
                            &&
                            (quotation.Status !== 'Open' || !!quotation.HeldByInvoiceNo)
                        )
                        {
                            this.mode =
                                'view';
                        }

                        this.salesInvoiceService
                            .getDefaults()
                            .pipe(takeUntilDestroyed(this.destroyRef))
                            .subscribe
                            ({
                                next:
                                    defaults =>
                                    {
                                        this.applyDefaults(
                                            defaults,
                                            true
                                        );

                                        this.fillFromQuotation(
                                            quotation,
                                            false
                                        );
                                    },
                                error:
                                    () =>
                                    {
                                        this.fillFromQuotation(
                                            quotation,
                                            false
                                        );
                                    }
                            });
                    },
                error:
                    error =>
                    {
                        this.loading =
                            false;

                        this.loadError =
                            error instanceof HttpErrorResponse && error.status === 404
                                ? 'Sales quotation not found.'
                                : this.errorText(error, 'The sales quotation could not be loaded.');

                        this.refresh();
                    }
            });
    }

    // The quotation's customer / prospect, lines and discounts
    // into the page. forInvoice : Convert to Invoice (MB : the
    // models are listed, the chassis are picked by hand)
    private fillFromQuotation
    (
        quotation:
            SalesQuotation,
        forInvoice:
            boolean
    ):
        void
    {
        if
        (
            quotation.WarehouseId
            &&
            this.warehouseItems.some(x => x.value === quotation.WarehouseId)
            &&
            quotation.WarehouseId !== this.warehouseId
        )
        {
            this.warehouseId =
                quotation.WarehouseId;

            this.loadProductList();
        }

        if
        (
            quotation.SalesPersonId
            &&
            this.salesPersonItems.some(x => x.value === quotation.SalesPersonId)
        )
        {
            this.salesPersonId =
                quotation.SalesPersonId;
        }

        this.narration =
            quotation.Narration
            ||
            (forInvoice ? `Sale against quotation ${quotation.QuotationNo}` : '');

        this.quotationTerms =
            forInvoice ? '' : quotation.Terms;

        // Customer (looked up again : today's card) or prospect
        if
        (
            quotation.CustomerId
            ||
            forInvoice
        )
        {
            this.prospectName = '';
            this.prospectPhone = '';
            this.prospectAddress = '';

            if
            (
                isCustomerPhone(quotation.CustomerPhone)
            )
            {
                this.phoneText =
                    quotation.CustomerPhone;

                this.lookedUpPhone =
                    '';

                this.findCustomer();
            }
        }
        else
        {
            this.customer = null;
            this.prospectName = quotation.CustomerName;
            this.prospectPhone = quotation.CustomerPhone;
            this.prospectAddress = quotation.CustomerAddress;
        }

        // MB invoice : chassis are picked by hand
        const takeLines =
            !(forInvoice && this.isBikes);

        this.lines =
            takeLines
                ? quotation.Lines.map
                (
                    line =>
                    ({
                        ProductId:line.ProductId,
                        ProductCode:line.ProductCode,
                        PartNumber:line.PartNumber,
                        ProductName:line.ProductName,
                        ProductType:quotation.ProductType,
                        Unit:line.Unit,
                        Quantity:line.Quantity,
                        UnitPrice:line.TypedPrice,
                        SpecialPercent:line.TypedSpecialPercent,
                        SpecialTk:line.TypedSpecialTk,
                        specialMode:line.TypedSpecialTk != null ? 'Tk' as const : '%' as const,
                        OnHand:0,
                        Mrp:line.Mrp,
                        qtyText:this.qtyString(line.Quantity),
                        priceText:line.TypedPrice != null ? String(line.TypedPrice) : '',
                        specialText:
                            line.TypedSpecialTk != null
                                ? String(line.TypedSpecialTk)
                                : line.TypedSpecialPercent != null
                                    ? String(line.TypedSpecialPercent)
                                    : '',
                        MotorBikeUnitId:null,
                        ChassisNo:'',
                        EngineNo:'',
                        IsElectric:false,
                        ColorName:'',
                        ManufactureYear:null,
                        CkdStatus:''
                    })
                )
                : [];

        // MB quotation : Specific unit and its chassis
        if
        (
            this.isMbQuotation
            &&
            !forInvoice
        )
        {
            this.specificUnits =
                !!quotation.SpecificUnits;

            const picks:
                Record<number, SalesQuotationUnit[]> =
                {};

            for (const line of quotation.Lines)
            {
                if ((line.Units ?? []).length > 0)
                {
                    picks[line.ProductId] =
                        line.Units.map(u => ({ ...u, ProductId:line.ProductId }));
                }
            }

            this.unitPicks =
                picks;

            if (this.specificUnits && this.isEditable) { this.loadUnitStock(true); }

            this.buildUnitChoices();
        }

        this.specialType =
            quotation.InvoiceSpecialType;

        this.specialValueText =
            quotation.InvoiceSpecialType !== 'None' && quotation.InvoiceSpecialValue > 0
                ? String(quotation.InvoiceSpecialValue)
                : '';

        this.fractionalText =
            quotation.FractionalDiscount > 0
                ? String(quotation.FractionalDiscount)
                : '';

        if
        (
            this.page.pageType === 'MB'
            &&
            quotation.SaleType === 'Corporate'
        )
        {
            this.saleType =
                'Corporate';
        }

        this.quote =
            null;

        this.rebuildRows();

        this.loading =
            false;

        this.setInitialState();

        if
        (
            this.isEditable
        )
        {
            this.runQuote();
        }

        this.refresh();
    }

    // Quotation : what keeps it from saving ('' = fine)
    private quotationSaveIssue():
        string
    {
        if
        (
            !this.warehouseId
        )
        {
            return 'Warehouse is required.';
        }

        if
        (
            !this.customer
            ||
            !(this.customer.CustomerId > 0)
        )
        {
            if
            (
                this.prospectName.trim().length < 2
            )
            {
                return 'Pick the customer, or type the prospect\'s name.';
            }

            if
            (
                !isCustomerPhone(this.prospectPhone.trim())
            )
            {
                return 'Type the prospect\'s phone : 11 digits starting 01.';
            }
        }

        if
        (
            this.lines.length === 0
        )
        {
            return `Add at least one ${this.page.itemLower}.`;
        }

        // MB quotation, Specific unit : one chassis per quantity
        const badUnits =
            this.unitsOn
                ? this.rows.find(row => this.unitsOf(row).length !== this.unitsNeeded(row))
                : undefined;

        if
        (
            badUnits
        )
        {
            const need =
                this.unitsNeeded(badUnits);

            const have =
                this.unitsOf(badUnits).length;

            return have < need
                ? `Line ${badUnits.index + 1} : pick ${need - have} more chassis (Specific unit), or turn Specific unit off.`
                : `Line ${badUnits.index + 1} : ${have - need} chassis more than the quantity : remove ${have - need === 1 ? 'one' : 'them'}.`;
        }

        const badQty =
            this.rows.find(row => !!this.lineQtyIssue(row));

        if
        (
            badQty
        )
        {
            return `Line ${badQty.index + 1} : ${this.lineQtyIssue(badQty)}`;
        }

        if
        (
            this.quoteFailed
        )
        {
            return this.quoteFailed;
        }

        if
        (
            this.quote
            &&
            !this.quoteDirty
            &&
            !this.quoteBusy
            &&
            !this.quote.CanSave
        )
        {
            return this.quote.Errors[0]
                ||
                'The quotation cannot be saved yet : see the messages under the items.';
        }

        return '';
    }

    private saveQuotation():
        void
    {
        const body:
            SaveSalesQuotation =
            {
                ...this.buildPayload(),
                Payments:[],
                PaymentTerm:'',
                EmiAccountCode:'',
                RegistrationTypeId:null,
                RegistrationAmount:0,
                RegistrationUnitIds:[],
                BookingId:null,
                QuotationId:null,
                ProspectName:this.customer ? '' : toAsciiText(this.prospectName).trim(),
                ProspectPhone:this.customer ? '' : this.prospectPhone.trim(),
                ProspectAddress:this.customer ? '' : toAsciiText(this.prospectAddress).trim(),
                Terms:toAsciiText(this.quotationTerms).replace(/[\r\n]+/g, ' ').trim().substring(0, 1000),
                SpecificUnits:this.unitsOn,
                Units:this.unitsOn ? this.pickedUnits() : []
            };

        const editing =
            this.isEditMode && !!this.quotationRow;

        const call$ =
            editing
                ? this.quotationService.update(this.page.quotationApiPath, this.quotationRow!.PublicId, body)
                : this.quotationService.create(this.page.quotationApiPath, body);

        // then the terms choice of the quotation
        const termsId =
            this.termsPublicId;

        const withTerms$ =
            call$.pipe(
                switchMap(
                    saved =>
                        this.saveTerms(saved?.PublicId || termsId).then(() => saved)
                )
            );

        this.actionError =
            '';

        this.progress
            .run(
                editing ? 'Updating Sales Quotation' : 'Saving Sales Quotation',
                'Please wait while the quotation is being saved...',
                'Sales quotation saved.',
                withTerms$
            )
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.hasChanges =
                            false;

                        this.goToList(
                            `${saved.QuotationNo || 'The quotation'} ${editing ? 'updated' : 'saved'}.`,
                            'ok',
                            saved.PublicId);
                    },
                error:
                    error =>
                    {
                        this.actionError =
                            this.errorText(error, 'Failed to save the sales quotation.');

                        this.refresh();

                        this.runQuote();
                    }
            });
    }

    // Convert : the invoice page of the type, filled from the
    // quotation (?quotation=<id>)
    convertQuotation():
        void
    {
        const row =
            this.quotationRow;

        if
        (
            !row
        )
        {
            return;
        }

        void this.router.navigate(
            ['/' + this.page.invoiceRoute, 'add'],
            { queryParams:{ quotation:row.PublicId } }
        );
    }

    // Invoice page, Add with ?quotation=<id> : filled from it
    private takeQuotationFromRoute():
        void
    {
        const id =
            String(this.route.snapshot.queryParamMap.get('quotation') ?? '').trim();

        if
        (
            this.isQuotation
            ||
            !id
        )
        {
            return;
        }

        this.quotationService
            .getById(this.page.quotationApiPath, id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    quotation =>
                    {
                        if
                        (
                            quotation.Status !== 'Open'
                        )
                        {
                            this.toast.warning(
                                this.page.fullTitle,
                                `Quotation ${quotation.QuotationNo} is ${quotation.Status} : it cannot be converted.`);

                            return;
                        }

                        this.quotationLinkId =
                            quotation.SalesQuotationId;

                        this.quotationLinkNo =
                            quotation.QuotationNo;

                        this.fillFromQuotation(
                            quotation,
                            true
                        );

                        if
                        (
                            !quotation.CustomerId
                        )
                        {
                            this.toast.info(
                                `Quotation ${quotation.QuotationNo}`,
                                `${quotation.CustomerName} is a prospect : add the customer (phone ${quotation.CustomerPhone}), then save the invoice.`);
                        }

                        if
                        (
                            this.isBikes
                        )
                        {
                            this.toast.info(
                                `Quotation ${quotation.QuotationNo}`,
                                quotation.SpecificUnits
                                    ? `Pick these chassis (named on the quotation) : ${quotation.Lines.map(x => `${x.ProductName} : ${(x.Units ?? []).map(u => u.ChassisNo).join(', ') || x.Quantity}`).join(' · ')}.`
                                    : `Pick the chassis for : ${quotation.Lines.map(x => `${x.ProductName} x ${this.qtyString(x.Quantity)}`).join(', ')}.`);
                        }
                    },
                error:
                    error =>
                    {
                        this.toast.error(
                            this.page.fullTitle,
                            this.errorText(error, 'The quotation could not be loaded.'));
                    }
            });
    }

    // Quotation removed from the invoice (the link only)
    removeQuotationLink():
        void
    {
        this.quotationLinkId =
            null;

        this.quotationLinkNo =
            '';

        this.onChanged();
    }


    //===========================================================
    // MB : Booking (Booking Management) : the customer's open
    // bookings; the one picked is paid already by its advance
    //===========================================================

    // The Booking button : MB, a customer (not walk-in), editable
    get canTakeBooking():
        boolean
    {
        return !this.isQuotation
            &&
            this.isEditable
            &&
            this.hasCustomer
            &&
            !this.customer?.IsWalkIn;
    }

    // The advance taken off the balance
    get bookingAdvance():
        number
    {
        if
        (
            !this.isEditable
            &&
            this.invoice
        )
        {
            return this.invoice.BookingAdvance ?? 0;
        }

        if
        (
            !this.bookingId
        )
        {
            return 0;
        }

        return this.quote?.BookingNo
            ? this.quote.BookingAdvance ?? 0
            : roundMoney(this.bookingPicks.reduce((sum, b) => sum + (Number(b.AdvanceAmount) || 0), 0));
    }

    get bookingNo():
        string
    {
        if
        (
            !this.isEditable
            &&
            this.invoice
        )
        {
            return this.invoice.BookingNo ?? '';
        }

        return this.bookingId
            ? this.quote?.BookingNo || this.bookingPicks.map(b => b.BookingNo).join(', ') || ''
            : '';
    }

    openBookingPicker():
        void
    {
        if
        (
            !this.canTakeBooking
            ||
            !this.customer
        )
        {
            return;
        }

        this.bookingPickerOpen =
            true;

        this.bookingLoading =
            true;

        this.bookingListError =
            '';

        this.bookingList =
            [];

        this.bookingTicked =
            [...this.bookingIds];

        this.refresh();

        const customerId =
            this.customer.CustomerId;

        this.bookingsService
            .getOpen(this.page.pageType, customerId)
            .subscribe
            ({
                next:
                    rows =>
                    {
                        if
                        (
                            this.customer?.CustomerId !== customerId
                        )
                        {
                            return;
                        }

                        this.bookingLoading =
                            false;

                        // Held by another draft : not offered (this
                        // invoice's own booking stays)
                        const own =
                            this.invoice?.InvoiceNo ?? '';

                        this.bookingList =
                            (rows ?? []).filter(x => !x.HeldByInvoiceNo || x.HeldByInvoiceNo === own);

                        this.bookingTicked =
                            this.bookingTicked.filter(id => !this.bookingList.some(b => b.BookingId === id && this.bookingTooNew(b)));


                        this.refresh();
                    },
                error:
                    error =>
                    {
                        this.bookingLoading =
                            false;

                        this.bookingListError =
                            this.errorText(error, 'The bookings could not be loaded.');

                        this.refresh();
                    }
            });
    }

    // A customer picked on a NEW invoice : the open bookings come
    // up by themselves (nothing when there is none). Never taken
    // automatically : the user picks one, or skips.
    private offerBookings():
        void
    {
        this.openBookingCount =
            0;

        if
        (
            !this.canTakeBooking
            ||
            !this.customer
            ||
            !!this.invoice
            ||
            !!this.bookingId
        )
        {
            return;
        }

        const customerId =
            this.customer.CustomerId;

        this.bookingsService
            .getOpen(this.page.pageType, customerId)
            .subscribe
            ({
                next:
                    rows =>
                    {
                        if
                        (
                            this.customer?.CustomerId !== customerId
                            ||
                            !!this.bookingId
                        )
                        {
                            return;
                        }

                        // Held by another draft : not offered
                        const list =
                            (rows ?? []).filter(x => !x.HeldByInvoiceNo);

                        // (the ones the invoice date allows)
                        const usable =
                            list.filter(x => !this.bookingTooNew(x));

                        this.openBookingCount =
                            usable.length;

                        this.bookingList =
                            list;

                        if
                        (
                            usable.length > 0
                        )
                        {
                            // one booking : ticked already
                            this.bookingTicked =
                                usable.length === 1 ? [usable[0].BookingId] : [];


                            this.bookingLoading =
                                false;

                            this.bookingListError =
                                '';

                            this.bookingPickerOpen =
                                true;
                        }

                        this.refresh();
                    },
                error:
                    () =>
                    {
                        // the Booking button still opens the list
                    }
            });
    }

    closeBookingPicker():
        void
    {
        this.bookingPickerOpen =
            false;

        this.refresh();
    }

    // A booking can be used only on an invoice dated on or after
    // the booking date (owner 2026-11-27). One made after the
    // invoice date is shown, locked : it cannot be ticked.
    bookingTooNew
    (
        booking:
            OpenBooking
    ):
        boolean
    {
        const made =
            String(booking?.BookingDate || '').slice(0, 10);

        const sold =
            String(this.invoiceDate || '').slice(0, 10);

        return /^\d{4}-\d{2}-\d{2}$/.test(made)
            && /^\d{4}-\d{2}-\d{2}$/.test(sold)
            && made > sold;
    }

    // The pop-up lists only the bookings the invoice date allows
    // (owner 2026-11-27 : the locked ones were confusing)
    get bookingListShown():
        OpenBooking[]
    {
        return this.bookingList.filter(b => !this.bookingTooNew(b));
    }

    // The invoice date moved : a booking made after it leaves the

    // invoice, the ticks and the count follow
    private bookingsFollowDate():
        void
    {
        if (this.isReadonly)
        {
            return;
        }

        const late =
            this.bookingPicks.filter(b => this.bookingTooNew(b));

        if (late.length > 0)
        {
            const names =
                late.map(b => b.BookingNo).join(', ');

            this.clearBooking(true);

            this.actionError =
                `Booking ${names} was made after the invoice date : it was removed from this invoice. Pick the bookings again.`;
        }

        this.bookingTicked =
            this.bookingTicked.filter(id => !this.bookingList.some(b => b.BookingId === id && this.bookingTooNew(b)));

        if (!this.bookingId && !this.invoice)
        {
            this.openBookingCount =
                this.bookingList.filter(b => !this.bookingTooNew(b)).length;
        }
    }

    // Tick / untick a booking in the pop-up (one, several or all)
    isBookingTicked

    (
        booking:
            OpenBooking
    ):
        boolean
    {
        return this.bookingTicked.includes(booking.BookingId);
    }

    toggleBooking
    (
        booking:
            OpenBooking
    ):
        void
    {
        if (this.bookingTooNew(booking))
        {
            return;
        }

        this.bookingTicked =
            this.isBookingTicked(booking)
                ? this.bookingTicked.filter(id => id !== booking.BookingId)
                : [...this.bookingTicked, booking.BookingId];


        this.refresh();
    }

    get bookingTickedTotal():
        number
    {
        return roundMoney(
            this.bookingList
                .filter(b => this.isBookingTicked(b))
                .reduce((sum, b) => sum + (Number(b.AdvanceAmount) || 0), 0)
        );
    }

    // "Use selected" : the ticked bookings go on the invoice (their
    // advances add up)
    useTickedBookings():
        void
    {
        const picks =
            this.bookingList.filter(b => this.isBookingTicked(b));

        if
        (
            picks.length === 0
        )
        {
            return;
        }

        const before =
            this.bookingIds;

        this.bookingIds =
            picks.map(b => b.BookingId);

        this.bookingId =
            this.bookingIds[0];

        this.bookingPicks =
            picks;

        this.bookingPick =
            picks[0];

        this.bookingCustomerId =
            this.customer?.CustomerId ?? 0;

        this.bookingPickerOpen =
            false;

        // SP / AC : the booked items go on the invoice
        if
        (
            !this.isBikes
        )
        {
            picks
                .filter(b => !before.includes(b.BookingId))
                .forEach(b => this.addBookedItems(b));

            this.onChanged();

            return;
        }

        // No bike yet : the first booked model goes to the entry
        // (pick the chassis, then Add)
        if
        (
            this.lines.length === 0
            &&
            !this.selectedProduct
        )
        {
            const booking =
                picks.find(b => b.MotorBikeId > 0) ?? picks[0];

            const product =
                this.productList.find(x => x.ProductId === booking.MotorBikeId);

            if
            (
                product
            )
            {
                this.selectProduct(product);
            }
        }

        this.onChanged();
    }

    //===========================================================
    // Exchange (MB) : the customer's posted Purchase - Used Bikes;
    // the one picked is paid already (it is on his ledger)
    //===========================================================

    // The Exchange button : MB invoice, a customer (not walk-in),
    // editable, Resale & Exchange on
    get canTakeExchange():
        boolean
    {
        return this.page.pageType === 'MB'
            &&
            !this.isQuotation
            &&
            this.isEditable
            &&
            this.hasCustomer
            &&
            !this.customer?.IsWalkIn
            &&
            !this.moduleSwitch.isOff(MODULE_KEYS.resaleExchange);
    }

    // What goes to the server : the purchase of THIS customer
    private get exchangeSent():
        number | null
    {
        return !this.isQuotation
            &&
            this.page.pageType === 'MB'
            &&
            !!this.exchangePurchaseId
            &&
            this.customer?.CustomerId === this.exchangeCustomerId
            ? this.exchangePurchaseId
            : null;
    }

    // The exchange value taken off the balance (never more than
    // what is left of the invoice after the booking advance)
    get exchangeAmount():
        number
    {
        if
        (
            !this.isEditable
            &&
            this.invoice
        )
        {
            return this.invoice.ExchangeAmount ?? 0;
        }

        if
        (
            !this.exchangePurchaseId
            ||
            !this.exchangePick
        )
        {
            return 0;
        }

        if
        (
            this.quote?.ExchangePurchaseNo
        )
        {
            return this.quote.ExchangeAmount ?? 0;
        }

        // (what is left on the purchase to use)
        const value =
            Number(this.exchangePick.LeftAmount) || 0;

        return this.quote
            ? roundMoney(Math.min(value, Math.max(0, (this.quote.InvoiceTotal ?? 0) - this.bookingAdvance)))
            : roundMoney(value);
    }

    get exchangeNo():
        string
    {
        if
        (
            !this.isEditable
            &&
            this.invoice
        )
        {
            return this.invoice.ExchangePurchaseNo ?? '';
        }

        return this.exchangePurchaseId
            ? this.quote?.ExchangePurchaseNo || this.exchangePick?.PurchaseNo || ''
            : '';
    }

    // Paid before the invoice : the booking advance + the exchange
    // value (Checkout collects only the balance after them)
    get paidBefore():
        number
    {
        return roundMoney(this.bookingAdvance + this.exchangeAmount);
    }

    openExchangePicker():
        void
    {
        if
        (
            !this.canTakeExchange
            ||
            !this.customer
        )
        {
            return;
        }

        this.exchangePickerOpen =
            true;

        this.exchangeLoading =
            true;

        this.exchangeListError =
            '';

        this.exchangeList =
            [];

        this.exchangeTicked =
            this.exchangePurchaseId;

        this.refresh();

        const customerId =
            this.customer.CustomerId;

        this.salesInvoiceService
            .getExchangePurchases(customerId, this.invoice?.InvoiceNo ?? '')
            .subscribe
            ({
                next:
                    rows =>
                    {
                        if
                        (
                            this.customer?.CustomerId !== customerId
                        )
                        {
                            return;
                        }

                        this.exchangeLoading =
                            false;

                        this.exchangeList =
                            rows ?? [];

                        // one purchase only : selected already
                        const usable =
                            this.exchangeList.filter(x => !this.exchangeTooNew(x));

                        if
                        (
                            !this.exchangeTicked
                            &&
                            usable.length === 1
                        )
                        {
                            this.exchangeTicked =
                                usable[0].UsedBikePurchaseId;
                        }

                        this.refresh();
                    },
                error:
                    error =>
                    {
                        this.exchangeLoading =
                            false;

                        this.exchangeListError =
                            this.errorText(error, 'The purchases could not be loaded.');

                        this.refresh();
                    }
            });
    }

    closeExchangePicker():
        void
    {
        this.exchangePickerOpen =
            false;

        this.refresh();
    }

    // Buy the old bike (owner, 2026-11-29) : Purchase - Used Bikes
    // opens in a new tab with this customer chosen; the invoice
    // stays as it is. After posting there, Refresh lists it here.
    buyOldBike():
        void
    {
        if
        (
            !this.customer
        )
        {
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/resale-exchange-shop/resale/used-bike-purchases/add'],
                    { queryParams:{ customerId:this.customer.CustomerId } }
                )
            );

        // Not "noopener" : the new tab keeps this session's login
        if
        (
            !window.open(url, '_blank')
        )
        {
            this.exchangeListError =
                'The browser blocked the new tab. Allow pop-ups for this site, or open Resale & Exchange > Purchase - Used Bikes from the menu.';

            this.refresh();
        }
    }

    // A purchase bought after the invoice date cannot be used
    exchangeTooNew
    (
        choice:
            ExchangeChoice
    ):
        boolean
    {
        const bought =
            String(choice?.PurchaseDate || '').slice(0, 10);

        const sold =
            String(this.invoiceDate || '').slice(0, 10);

        return /^\d{4}-\d{2}-\d{2}$/.test(bought)
            && /^\d{4}-\d{2}-\d{2}$/.test(sold)
            && bought > sold;
    }

    // The pop-up lists only the purchases the invoice date allows
    // (like the bookings : the locked ones were confusing)
    get exchangeListShown():
        ExchangeChoice[]
    {
        return this.exchangeList.filter(x => !this.exchangeTooNew(x));
    }

    // The invoice date moved : a purchase bought after it leaves
    // the invoice, the selection in the pop-up follows
    private exchangeFollowsDate():
        void
    {
        if (this.isReadonly)
        {
            return;
        }

        if
        (
            this.exchangePick
            &&
            this.exchangeTooNew(this.exchangePick)
        )
        {
            const name =
                this.exchangePick.PurchaseNo;

            this.clearExchange(true);

            this.actionError =
                `Exchange ${name} was bought after the invoice date : it was removed from this invoice. Pick it again after correcting the date.`;
        }

        if
        (
            this.exchangeTicked
            &&
            this.exchangeList.some(x => x.UsedBikePurchaseId === this.exchangeTicked && this.exchangeTooNew(x))
        )
        {
            this.exchangeTicked =
                null;
        }
    }

    // A row clicked : selected only (OK takes it)
    tickExchange
    (
        choice:
            ExchangeChoice
    ):
        void
    {
        if
        (
            this.exchangeTooNew(choice)
        )
        {
            return;
        }

        this.exchangeTicked =
            choice.UsedBikePurchaseId;

        this.refresh();
    }

    // OK : the selected purchase goes on the invoice
    confirmExchange():
        void
    {
        const choice =
            this.exchangeList.find(x => x.UsedBikePurchaseId === this.exchangeTicked);

        if
        (
            choice
        )
        {
            this.useExchange(choice);
        }
    }

    // One purchase per invoice
    private useExchange
    (
        choice:
            ExchangeChoice
    ):
        void
    {
        if
        (
            this.exchangeTooNew(choice)
        )
        {
            return;
        }

        this.exchangePurchaseId =
            choice.UsedBikePurchaseId;

        this.exchangePick =
            choice;

        this.exchangeCustomerId =
            this.customer?.CustomerId ?? 0;

        this.exchangePickerOpen =
            false;

        this.onChanged();
    }

    removeExchange():
        void
    {
        this.clearExchange(true);
    }

    private clearExchange
    (
        changed:
            boolean
    ):
        void
    {
        const had =
            !!this.exchangePurchaseId;

        this.exchangePurchaseId =
            null;

        this.exchangePick =
            null;

        this.exchangeCustomerId =
            0;

        this.exchangePickerOpen =
            false;

        if
        (
            changed
            &&
            had
        )
        {
            this.onChanged();
        }
    }

    removeBooking():
        void
    {
        this.clearBooking(true);
    }

    // SP / AC : each booked item on the invoice at the booked
    // quantity (a line already there is raised to it). Items with
    // no MRP are left out; with Sale Without Stock OFF a short item
    // gets only what is on hand. Prices are the MRP of today (no
    // price lock).
    private addBookedItems
    (
        booking:
            OpenBooking
    ):
        void
    {
        const warehouseId =
            this.warehouseId;

        if
        (
            !warehouseId
            ||
            booking.Lines.length === 0
        )
        {
            return;
        }

        const lookups:
            Observable<SalesInvoiceProduct[]>[] =
            booking.Lines.map
            (
                item =>
                {
                    const known =
                        this.productList.find(x => x.ProductId === item.ProductId);

                    return known
                        ? of([known])
                        : this.salesInvoiceService.searchProducts(
                            warehouseId,
                            item.PartNumber || item.ProductCode || item.ProductName);
                }
            );

        forkJoin(lookups)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe
            ({
                next:
                    results =>
                    {
                        if
                        (
                            !this.bookingIds.includes(booking.BookingId)
                        )
                        {
                            return;
                        }

                        const notes:
                            string[] =
                            [];

                        booking.Lines.forEach
                        (
                            (item, index) =>
                            {
                                const product =
                                    (results[index] ?? []).find((x: SalesInvoiceProduct) => x.ProductId === item.ProductId);

                                if
                                (
                                    !product
                                    ||
                                    !(product.Mrp > 0)
                                )
                                {
                                    notes.push(`${item.ProductName} : ${product ? 'no MRP' : 'not found here'}`);

                                    return;
                                }

                                const existing =
                                    this.lines.find(x => x.ProductId === product.ProductId);

                                const already =
                                    existing?.Quantity ?? 0;

                                let target =
                                    roundMoney(Math.max(already, item.Quantity));

                                if
                                (
                                    !this.switches?.AllowSaleWithoutStock
                                    &&
                                    target > product.OnHand
                                )
                                {
                                    notes.push(`${item.ProductName} : ${this.qtyString(product.OnHand)} of ${this.qtyString(item.Quantity)} on hand`);

                                    target =
                                        roundMoney(Math.max(already, product.OnHand));
                                }

                                if
                                (
                                    !(target > already)
                                )
                                {
                                    return;
                                }

                                if
                                (
                                    existing
                                )
                                {
                                    existing.Quantity =
                                        target;

                                    existing.qtyText =
                                        this.qtyString(target);

                                    existing.OnHand =
                                        product.OnHand;

                                    return;
                                }

                                this.lines =
                                [
                                    ...this.lines,
                                    {
                                        ProductId:product.ProductId,
                                        ProductCode:product.ProductCode,
                                        PartNumber:product.PartNumber,
                                        ProductName:product.ProductName || [product.PartNumber, product.PartName].filter(x => !!x).join(' - '),
                                        ProductType:product.ProductType,
                                        Unit:product.Unit,
                                        Quantity:target,
                                        UnitPrice:null,
                                        SpecialPercent:null,
                                        OnHand:product.OnHand,
                                        Mrp:product.Mrp,
                                        qtyText:this.qtyString(target),
                                        priceText:'',
                                        specialText:''
                                    }
                                ];
                            }
                        );

                        if
                        (
                            this.lines.length > 0
                            &&
                            this.customer
                            &&
                            this.isBikes
                        )
                        {
                            this.customerCollapsed =
                                true;
                        }

                        if
                        (
                            notes.length > 0
                        )
                        {
                            this.toast.warning(
                                `Booking ${booking.BookingNo}`,
                                `Not all items added : ${notes.join('; ')}.`);
                        }

                        this.onChanged();
                    },

                error:
                    error =>
                    {
                        this.toast.error(
                            `Booking ${booking.BookingNo}`,
                            this.errorText(error, 'The booked items could not be added : add them by hand.'));
                    }
            });
    }

    private clearBooking
    (
        changed:
            boolean
    ):
        void
    {
        const had =
            !!this.bookingId;

        this.bookingId =
            null;

        this.bookingPick =
            null;

        this.bookingIds =
            [];

        this.bookingPicks =
            [];

        this.bookingTicked =
            [];

        this.bookingCustomerId =
            0;

        this.bookingPickerOpen =
            false;

        if
        (
            changed
            &&
            had
        )
        {
            this.onChanged();
        }
    }

    bookingDateText
    (
        value:
            string
    ):
        string
    {
        if
        (
            !/^\d{4}-\d{2}-\d{2}/.test(value || '')
        )
        {
            return value || '-';
        }

        const months =
            ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        return `${value.substring(8, 10)}-${months[Number(value.substring(5, 7)) - 1]}-${value.substring(0, 4)}`;
    }


    //===========================================================
    // MB : Registration (button in the Summary; modal)
    //===========================================================

    // Every active type (with or without rates today)
    get allRegistrationOptions():
        SalesInvoiceRegistrationOption[]
    {
        return this.defaults?.RegistrationOptions ?? [];
    }

    // Fuel / Electric of the bikes on the invoice (from the quote)
    get bikePowers():
        string[]
    {
        return this.quote?.BikePowers ?? [];
    }

    // The types of the bikes' power (Electric bike : the Electric
    // types; a type with no power fits any bike)
    get registrationOptions():
        SalesInvoiceRegistrationOption[]
    {
        const powers =
            this.bikePowers;

        return this.allRegistrationOptions
            .filter
            (
                x =>
                    !x.VehiclePower
                    ||
                    powers.length === 0
                    ||
                    powers.every(p => p.toLowerCase() === x.VehiclePower.toLowerCase())
            );
    }

    // The Registration button : MB, switch 0013 ON, an active type
    get canTakeRegistration():
        boolean
    {
        return this.isBikes
            &&
            !!this.defaults?.Switches?.AllowRegistration
            &&
            this.allRegistrationOptions.length > 0;
    }

    // The bikes (chassis) on the invoice
    get registrationBikes():
        { id:number; chassis:string; name:string }[]
    {
        return this.lines
            .filter(line => !!line.MotorBikeUnitId)
            .map
            (
                line =>
                ({
                    id:line.MotorBikeUnitId as number,
                    chassis:line.ChassisNo || '',
                    name:line.ProductName || ''
                })
            );
    }

    get isCorporateSale():
        boolean
    {
        return this.isBikes
            &&
            this.saleType === 'Corporate';
    }

    // Sent with the invoice : a type, an amount and a bike
    get registrationSent():
        boolean
    {
        return this.isBikes
            &&
            !!this.registrationTypeId
            &&
            this.registrationAmount > 0
            &&
            this.registrationUnitsSent.length > 0;
    }

    // Regular : the chassis on it; Corporate : the ticked ones
    // still on the invoice
    get registrationUnitsSent():
        number[]
    {
        const onInvoice =
            this.registrationBikes.map(x => x.id);

        return this.isCorporateSale
            ? this.registrationUnitIds.filter(id => onInvoice.includes(id))
            : onInvoice;
    }

    // Summary row : what is taken (edit : the quote; view : the
    // saved invoice)
    get registrationTotal():
        number
    {
        if
        (
            !this.isEditable
        )
        {
            return this.invoice?.RegistrationTotal ?? 0;
        }

        return this.quote?.RegistrationTotal ?? 0;
    }

    // Membership Fees (owner 2026-12-04) : the fees of the paid
    // Membership Cards picked for the bikes, in the invoice total
    // like the registration (edit : the quote; view : the invoice)
    get membershipFeeTotal():
        number
    {
        return this.isEditable
            ? this.quote?.MembershipFeeTotal ?? 0
            : this.invoice?.MembershipFeeTotal ?? 0;
    }

    get registrationText():
        string
    {
        const invoice =
            this.invoice;

        if
        (
            !this.isEditable
            &&
            invoice
        )
        {
            return (invoice.RegistrationTotal ?? 0) > 0
                ? `${invoice.RegistrationTypeName} · ${formatMoney(invoice.RegistrationAmount ?? 0)} x ${invoice.RegistrationCount}${(invoice.RegistrationPartialAmount ?? 0) > 0 ? ' · partial ' + formatMoney(invoice.RegistrationPartialAmount ?? 0) + ' each' : ''}`
                : '';
        }

        const option =
            this.registrationOptions.find(x => x.RegistrationTypeId === this.registrationTypeId);

        return this.registrationSent && option
            ? `${option.Name} · ${formatMoney(this.registrationAmount)} x ${this.registrationUnitsSent.length}${this.registrationPartial > 0 ? ' · partial ' + formatMoney(this.registrationPartial) + ' each' : ''}`
            : '';
    }

    get registrationReversed():
        boolean
    {
        return !this.isEditable
            &&
            this.invoice?.RegistrationStatus === 'Reversed';
    }

    get regTypeItems():
        SelectItem[]
    {
        return this.registrationOptions
            .map(x => ({ label:`${x.Name}${x.HasRates ? '' : '  (no rates on the invoice date)'}`, value:x.RegistrationTypeId }));
    }

    get regOption():
        SalesInvoiceRegistrationOption | null
    {
        return this.registrationOptions.find(x => x.RegistrationTypeId === this.regDraftTypeId) ?? null;
    }

    get regDraftAmount():
        number
    {
        return roundMoney(parseMoney(this.regDraftAmountText));
    }

    // Where the amount sits on the min .. max bar (0..100)
    get regBarPercent():
        number
    {
        const option =
            this.regOption;

        if
        (
            !option
            ||
            option.Maximum <= option.Minimum
        )
        {
            return 100;
        }

        return Math.max(0, Math.min(100, (this.regDraftAmount - option.Minimum) * 100 / (option.Maximum - option.Minimum)));
    }

    get regDraftCount():
        number
    {
        return this.isCorporateSale
            ? this.regDraftUnitIds.length
            : this.registrationBikes.length;
    }

    get regDraftTotal():
        number
    {
        return roundMoney(this.regDraftCharged * this.regDraftCount);
    }

    // Partial payment per chassis (0 : off)
    get regDraftPartial():
        number
    {
        return this.regDraftPartialOn
            ? roundMoney(parseMoney(this.regDraftPartialText))
            : 0;
    }

    // What the invoice charges per chassis
    get regDraftCharged():
        number
    {
        return this.regDraftPartialOn
            ? this.regDraftPartial
            : this.regDraftAmount;
    }

    // Left to collect per chassis (Registration Fees)
    get regDraftDue():
        number
    {
        return this.regDraftPartialOn
            ? Math.max(0, roundMoney(this.regDraftAmount - this.regDraftPartial))
            : 0;
    }

    // The rule broken by the draft ('' = fine)
    get regDraftIssue():
        string
    {
        const option =
            this.regOption;

        if
        (
            !option
        )
        {
            return 'Choose the registration type.';
        }

        if
        (
            !option.HasRates
        )
        {
            return `${option.Name} has no fee / cost in force today : set them on Registration Configuration.`;
        }

        const amount =
            this.regDraftAmount;

        if
        (
            !(amount > 0)
        )
        {
            return 'Type the amount per chassis.';
        }

        if
        (
            amount < option.Minimum
            ||
            amount > option.Maximum
        )
        {
            return `The amount must be between ${formatMoney(option.Minimum)} and ${formatMoney(option.Maximum)}.`;
        }

        if
        (
            this.regDraftPartialOn
        )
        {
            const partial =
                this.regDraftPartial;

            if
            (
                !(partial > 0)
            )
            {
                return 'Type the partial payment received now.';
            }

            if
            (
                partial >= option.Minimum
            )
            {
                return `A partial payment must be less than the minimum (${formatMoney(option.Minimum)}). Take the fees in full instead.`;
            }
        }

        if
        (
            this.regDraftCount === 0
        )
        {
            return this.isCorporateSale
                ? 'Tick at least one chassis.'
                : 'Add the bike (chassis) first.';
        }

        return '';
    }

    openRegistration():
        void
    {
        if
        (
            !this.isEditable
            ||
            !this.canTakeRegistration
            ||
            this.registrationBikes.length === 0
        )
        {
            return;
        }

        const rated =
            this.registrationOptions.filter(x => x.HasRates);

        const option =
            this.registrationOptions.find(x => x.RegistrationTypeId === this.registrationTypeId)
            ??
            rated.find(x => x.IsDefault)
            ??
            rated[0]
            ??
            this.registrationOptions[0]
            ??
            null;

        this.regDraftTypeId =
            option?.RegistrationTypeId ?? null;

        this.regDraftAmountText =
            this.registrationTypeId && this.registrationAmount > 0
                ? String(this.registrationAmount)
                : option?.HasRates
                    ? String(option.Maximum)
                    : '';

        this.regDraftPartialOn =
            !this.regPartialClosed && !!this.registrationTypeId && this.registrationPartial > 0;

        this.regDraftPartialText =
            this.regDraftPartialOn
                ? String(this.registrationPartial)
                : '';

        this.regDraftUnitIds =
            this.registrationTypeId
                ? [...this.registrationUnitsSent]
                : this.registrationBikes.map(x => x.id);

        this.regError =
            '';

        this.registrationOpen =
            true;

        this.refresh();
    }

    closeRegistration():
        void
    {
        this.registrationOpen =
            false;

        this.refresh();
    }

    onRegTypeChange
    (
        value:
            any
    ):
        void
    {
        this.regDraftTypeId =
            Number(value) || null;

        const option =
            this.regOption;

        // A type picked : its Maximum Collection by default (no
        // rates : no amount)
        this.regDraftAmountText =
            option?.HasRates
                ? String(option.Maximum)
                : '';

        this.regError =
            '';

        this.refresh();
    }

    onRegAmountChange
    (
        value:
            string | number
    ):
        void
    {
        this.regDraftAmountText =
            String(value ?? '');

        this.regError =
            '';

        this.refresh();
    }

    // Partial Payment button : on / off
    // Credit sale : Partial Payment of the registration is closed
    // (the fees are in the invoice total in full; the credit limit
    // counts them)
    get regPartialClosed():
        boolean
    {
        return this.paymentTerm === 'Credit';
    }


    toggleRegPartial():
        void
    {
        // a credit sale : the fees in full, never in parts
        if (this.regPartialClosed)
        {
            this.regDraftPartialOn = false;
            this.regDraftPartialText = '';
            this.refresh();
            return;
        }

        this.regDraftPartialOn =
            !this.regDraftPartialOn;

        if
        (
            !this.regDraftPartialOn
        )
        {
            this.regDraftPartialText =
                '';
        }

        this.regError =
            '';

        this.refresh();
    }

    onRegPartialChange
    (
        value:
            string | number
    ):
        void
    {
        this.regDraftPartialText =
            String(value ?? '');

        this.regError =
            '';

        this.refresh();
    }

    // The bar (range input) moves the amount
    onRegSlide
    (
        event:
            Event
    ):
        void
    {
        const value =
            Number((event.target as HTMLInputElement)?.value);

        if
        (
            Number.isFinite(value)
        )
        {
            this.regDraftAmountText =
                String(Math.round(value));
        }

        this.regError =
            '';

        this.refresh();
    }

    isRegUnitTicked
    (
        id:
            number
    ):
        boolean
    {
        return this.regDraftUnitIds.includes(id);
    }

    toggleRegUnit
    (
        id:
            number
    ):
        void
    {
        this.regDraftUnitIds =
            this.regDraftUnitIds.includes(id)
                ? this.regDraftUnitIds.filter(x => x !== id)
                : [...this.regDraftUnitIds, id];

        this.regError =
            '';

        this.refresh();
    }

    toggleAllRegUnits():
        void
    {
        this.regDraftUnitIds =
            this.regDraftUnitIds.length === this.registrationBikes.length
                ? []
                : this.registrationBikes.map(x => x.id);

        this.refresh();
    }

    applyRegistration():
        void
    {
        const issue =
            this.regDraftIssue;

        if
        (
            issue
        )
        {
            this.regError =
                issue;

            this.refresh();

            return;
        }

        this.registrationTypeId =
            this.regDraftTypeId;

        this.registrationAmount =
            this.regDraftAmount;

        this.registrationPartial =
            this.regDraftPartial;

        this.registrationUnitIds =
            this.isCorporateSale
                ? [...this.regDraftUnitIds]
                : this.registrationBikes.map(x => x.id);

        this.registrationOpen =
            false;

        this.onChanged();
    }

    removeRegistration():
        void
    {
        // In-House EMI in the name of the company : the registration
        // is fixed on the invoice (owner 2026-11-26)
        if (this.emiNeedsRegistration)
        {
            this.toast.warning('Registration', 'In-House EMI in the name of the company : the registration stays on the invoice. Choose Customer on EMI Terms to remove it.');

            return;
        }

        this.registrationTypeId =
            null;

        this.registrationAmount =
            0;

        this.registrationPartial =
            0;

        this.registrationUnitIds =
            [];

        this.registrationOpen =
            false;

        this.onChanged();
    }


    //===========================================================
    // MB : Reverse Registration (posted; "Reverse Registration")
    //===========================================================

    // Owner 2026-12-09 : after the post the registration is NOT
    // reversed from the invoice. It is cancelled and refunded on
    // Registration Management > Registration Fees. The link is
    // never shown (the panel and its code stay, unused).
    private readonly reverseFromInvoice =
        false;

    get canReverseRegistration():
        boolean
    {
        const invoice =
            this.invoice;

        return this.reverseFromInvoice
            &&
            !this.isEditable
            &&
            !!invoice
            &&
            invoice.Status === 'Posted'
            &&
            invoice.RegistrationStatus === 'Active'
            &&
            !!this.defaults?.CanReverseRegistration;
    }

    openReverse():
        void
    {
        if
        (
            !this.canReverseRegistration
        )
        {
            return;
        }

        this.reverseOpen =
            true;

        this.reverseReason =
            '';

        this.reverseError =
            '';

        this.refresh();
    }

    closeReverse():
        void
    {
        this.reverseOpen =
            false;

        this.reverseError =
            '';

        this.refresh();
    }

    onReverseReasonChange
    (
        value:
            string | number
    ):
        void
    {
        this.reverseReason =
            String(value ?? '');

        this.reverseError =
            '';
    }

    confirmReverse():
        void
    {
        const invoice =
            this.invoice;

        if
        (
            !invoice
        )
        {
            return;
        }

        const reason =
            toAsciiText(this.reverseReason).replace(/\s+/g, ' ').trim();

        if
        (
            reason.length < 5
        )
        {
            this.reverseError =
                'Reason is required : at least 5 characters.';

            this.refresh();

            return;
        }

        this.confirmDialog.open(
            'Reverse Registration',
            `Reverse the registration on "${invoice.InvoiceNo}" (Tk ${formatMoney(invoice.RegistrationTotal ?? 0)})? A Journal Voucher moves it back to the customer's account and its Registration Profiles are cancelled.`,
            () =>
            {
                this.reverseOpen =
                    false;

                setTimeout(
                    () =>
                        this.runAction(
                            'Reversing Registration',
                            'Registration reversed.',
                            this.salesInvoiceService.reverseRegistration(invoice.PublicId ?? '', reason),
                            `${invoice.InvoiceNo} : registration reversed.`
                        )
                );
            },
            'Reverse',
            'Keep',
            'danger'
        );
    }


    //===========================================================
    // Print : opens the Print Viewer in a new tab
    //   /print-viewer/<page print key>/<id>?doc=<document key>
    // (the viewer refuses a draft)
    //===========================================================

    openPrint
    (
        docKey:
            string,
        id:
            string =
            this.invoice?.PublicId ?? ''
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
            this.actionError =
                'The print tab was blocked by the browser. Allow pop-ups for this site and try again.';

            this.refresh();
        }
    }

    // Allow Draft Print : a Draft / Approved invoice prints its
    // A4 customer copy with a DRAFT watermark
    draftPrintOn =
        false;


    get canPrintHere():
        boolean
    {
        return !!this.defaults?.CanPrint
            &&
            !!this.invoice
            &&
            (this.status !== 'Draft' || this.draftPrintOn);
    }


    //===========================================================
    // Navigation, Clear
    //===========================================================

    private get listParent():
        ActivatedRoute
    {
        return this.route.parent
            ??
            this.route;
    }

    private goToList
    (
        notice:
            string =
            '',
        tone:
            SalesInvoiceNoticeTone =
            'ok',
        printId:
            string =
            '',
        emiAgreement:
            string =
            ''
    ):
        void
    {
        const state:
            SalesInvoiceListNotice | undefined =
            notice
                ? { siNotice:notice, siTone:tone, siPrintId:printId || undefined, siEmiAgreement:emiAgreement || undefined }
                : undefined;

        void this.router.navigate(
            ['list'],
            {
                relativeTo:this.listParent,
                state
            }
        );
    }

    private goTo
    (
        mode:
            'edit' | 'view'
    ):
        void
    {
        void this.router.navigate(
            [mode, this.invoice?.PublicId || this.routePublicId],
            { relativeTo:this.listParent }
        );
    }

    onClear():
        void
    {
        if
        (
            !this.isEditable
            ||
            this.progress.busy
        )
        {
            return;
        }

        const clear =
            () =>
            {
                if
                (
                    this.isEditMode
                )
                {
                    // the bike entry goes, the saved draft comes back
                    this.clearBikeEntry();

                    this.loadEntity();

                    return;
                }

                // everything goes but the master voucher info (invoice
                // no, date, warehouse, sales person, sale type, term)
                this.resetEntry();

                // the Sales Enquiry picked goes with the customer
                this.enquiryId = null;

                this.enquiryNo = '';

                this.categoryId = null;

                this.subCategoryId = null;

                this.searchActive = -1;

                this.buildSubCategoryItems();

                this.loadProductList();

                this.setInitialState();
            };

        if
        (
            !this.hasChanges
        )
        {
            clear();

            return;
        }

        this.confirmDialog.open(
            'Clear Invoice',
            this.isEditMode
                ? 'Discard the changes and load the saved draft again?'
                : 'Clear the customer, items and payments?',
            clear,
            'Clear',
            'Keep',
            'danger'
        );
    }

    onBackToList():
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
            !this.hasChanges
            ||
            !this.isEditable
        )
        {
            this.goToList();

            return;
        }

        this.confirmDialog.open(
            'Cancel Changes',
            'Any unsaved changes will be lost. Do you want to leave this page?',
            () =>
                this.goToList(),
            'Leave',
            'Stay',
            'primary'
        );
    }


    //===========================================================
    // Display helpers
    //===========================================================

    money
    (
        value:
            number | null | undefined
    ):
        string
    {
        return formatMoney(value ?? 0);
    }

    // 10 -> "10", 1.5 -> "1.5"
    qtyString
    (
        value:
            number
    ):
        string
    {
        return String(
            roundMoney(value)
        );
    }

    percentText
    (
        value:
            number
    ):
        string
    {
        return String(roundMoney(value));
    }

    // yyyy-MM-dd or ISO -> 03-Nov-2026
    displayDate
    (
        value:
            string | null | undefined
    ):
        string
    {
        const date =
            fromIsoDate(
                (value ?? '').substring(0, 10)
            );

        if
        (
            !date
        )
        {
            return '';
        }

        const months =
            ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        return `${String(date.getDate()).padStart(2, '0')}-${months[date.getMonth()]}-${date.getFullYear()}`;
    }

    trackRow
    (
        _:
            number,
        row:
            ItemRow
    ):
        number
    {
        return row.key;
    }

    private errorText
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

            if
            (
                error.status === 0
            )
            {
                return 'The server could not be reached.';
            }
        }

        if
        (
            error instanceof Error
            &&
            error.message
        )
        {
            return error.message;
        }

        return fallback;
    }
}


type SalesInvoiceCommandList =
    CommandSlot[];
