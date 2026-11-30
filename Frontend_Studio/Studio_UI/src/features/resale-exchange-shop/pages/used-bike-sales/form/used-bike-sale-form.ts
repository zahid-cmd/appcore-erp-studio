//===============================================================
// Used Bike Sale : the page (hand-written; owner 2026-11-27)
//
// Add, Edit and View are this one page. It has the look of the
// Sales Invoice - MB page (it loads that page's stylesheet and
// uses its si- classes) : the ribbon with Branch / Financial Year
// / status, Save / Checkout / Clear, the Sale, Customer and Used
// Bike cards on the left; the sale-type tabs, Items, Sale Rules,
// Narration and Summary on the right. The payment is taken in the
// Checkout pop-up. No Shelf and no Registration here (owner).
// View is the same page, read only.
//
//   Price     : the bike's resale price (Used Bike Stock > Used
//               Bikes); never typed here
//   Discount  : whole taka, only when the switch allows it (Resale
//               & Exchange Configuration : CFG-RES-0001), up to its
//               % of the resale price
//   Cash      : paid in full through Checkout
//   Credit    : the Credit Sale pop-up of the MB invoice (credit
//               limit, used, available, the credit on this sale);
//               the rest is collected on Checkout
//   Card EMI  : the EMI row of the Payment Desk, as on the MB
//               invoice : card, months, card charge, interest and
//               who pays them (customer on top / company). Only the
//               EMI Reimbursement Schemes are left out.
//   Checkout  : the Payment Desk of the Sales Invoice - MB (the
//               same pop-up, the same shared desk for the details)
//   Customer  : + opens Customer Profiles (Inbound) and comes back
//               with the customer picked
//
// One used bike per sale. Whole taka, no VAT. Saved as a draft;
// posted from the list.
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
    SaveUsedBikeSale,
    UsedBikeAccount,
    UsedBikeSaleBike,
    UsedBikeSaleCard,
    UsedBikeSaleCredit,
    UsedBikeSaleCustomer,

    UsedBikeSaleRow
}
from '../../../models/used-bikes.model';

import
{
    UsedBikeSalesService
}
from '../../../services/used-bikes.service';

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
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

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

import
{
    FormModalComponent
}
from '../../../../../shared/components/utilities/form-modal/form-modal';

import
{
    ConfirmDialogComponent
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog';

import
{
    ConfirmDialogService
}
from '../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

import
{
    openResaleSalesInvoicePrint
}
from '../../../print/resale-sales-invoice.print';

import
{
    ToastService
}
from '../../../../../shared/components/utilities/toast/toast.service';

import
{
    ToastComponent
}
from '../../../../../shared/components/utilities/toast/toast';

import
{
    TextboxComponent
}
from '../../../../../shared/components/controls/textbox/textbox';

import
{
    DropdownComponent
}
from '../../../../../shared/components/controls/dropdown/dropdown';

import
{
    SearchDropdownComponent
}
from '../../../../../shared/components/controls/search-dropdown/search-dropdown';

import
{
    DatepickerComponent
}
from '../../../../../shared/components/controls/datepicker/datepicker';

import
{
    TextareaComponent
}
from '../../../../../shared/components/controls/textarea/textarea';

import
{
    AccountingLookupService
}
from '../../../../../shared/components/accounting/accounting-lookup.service';

import
{
    AuthenticationStorageService
}
from '../../../../../core/authentication/authentication-storage.service';

// Payment Desk (the same one as the Sales Invoice - MB)
import
{
    PaymentDeskComponent
}
from '../../../../../shared/components/accounting/payment-desk/payment-desk';

import
{
    VoucherSwitchesService,
    VOUCHER_SWITCH,
    switchOn
}
from '../../../../../shared/components/accounting/voucher-switches';

import
{
    VoucherLedger,
    VoucherDebitLine,
    PaymentMode,
    customerOnTop,
    emiCompanyPart,
    emptyDebitLine,
    needsDetails,
    isDebitRowReady,
    debitDetailIssue,
    roundMoney,
    formatMoney,
    parseMoney
}
from '../../../../../shared/components/accounting/accounting.models';

import
{
    isCustomerPhone,
    toAsciiText
}
from '../../../../sales-operations/shared/sales-invoice/sales-invoice.model';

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

// Receipt modes of a used bike sale (EMI : Credit Card EMI only)
const DESK_MODES =
    ['Cash', 'Bank', 'Check', 'MFS', 'POS'];

type Mode =
    'add' | 'edit' | 'view';

type Term =
    'Cash' | 'Credit' | 'CardEmi';


const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Whole taka (owner : no paisa)
const taka =
    (value: number): string =>
        Math.round(Number(value) || 0).toLocaleString('en-IN');

const two =
    (value: number): string =>
        String(value).padStart(2, '0');

const isoOf =
    (date: Date): string =>
        `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

const dateOf =
    (iso: string): Date =>
        /^\d{4}-\d{2}-\d{2}/.test(iso || '')
            ? new Date(Number(iso.substring(0, 4)), Number(iso.substring(5, 7)) - 1, Number(iso.substring(8, 10)))
            : new Date();

@Component(
{
    selector:'used-bike-sale-form',
    standalone:true,
    imports:
    [
        CommonModule,
        PageHeaderComponent,
        CommandCenterComponent,
        OrbitLoaderComponent,
        ConfirmDialogComponent,
        FormModalComponent,
        ProgressDialogComponent,
        ToastComponent,
        TextboxComponent,
        DropdownComponent,
        SearchDropdownComponent,
        DatepickerComponent,
        TextareaComponent,
        PaymentDeskComponent
    ],
    templateUrl:'./used-bike-sale-form.html',

    // The look of the Sales Invoice - MB page : its own stylesheet
    styleUrls:
    [
        '../../../../sales-operations/shared/sales-invoice/form/sales-invoice-form.css',
        './used-bike-sale-form.css'
    ]
})
export class UsedBikeSaleForm
    implements OnInit
{
    private readonly service =
        inject(UsedBikeSalesService);

    private readonly toast =
        inject(ToastService);

    private readonly confirm =
        inject(ConfirmDialogService);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly lookup =
        inject(AccountingLookupService);

    private readonly auth =
        inject(AuthenticationStorageService);

    private readonly voucherSwitches =
        inject(VoucherSwitchesService);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    mode: Mode = 'add';

    saleId = 0;

    loading = true;

    loadFailed = '';

    // The sale being edited or viewed (null : a new sale)
    sale: UsedBikeSaleRow | null = null;

    bikes: UsedBikeSaleBike[] = [];

    customers: UsedBikeSaleCustomer[] = [];

    accounts: UsedBikeAccount[] = [];

    // Card EMI : the EMI accounts that collect, and the cards
    emiAccounts: UsedBikeAccount[] = [];

    cards: UsedBikeSaleCard[] = [];

    today = '';


    // Resale & Exchange Configuration : Discount on a Used Bike Sale
    allowDiscount = false;

    maxDiscountPercent = 0;

    //===========================================================
    // What is typed
    //===========================================================

    saleDate: Date = new Date();

    maxDate: Date = new Date();

    customerId: number | null = null;

    // The bike on the sale (the Items line)
    bikeId: number | null = null;

    // The bike picked in the Used Bike card (Add puts it on the sale)
    pickId: number | null = null;

    term: Term = 'Cash';

    // Ribbon
    branchName = '';

    financialYearText = 'Not set';

    periodError = '';

    // The next invoice number (RSMB-..., a preview : it is taken
    // when the sale is posted)
    nextNo = '';

    // The working branch of the page (core business rule) and why
    // it cannot sell ('' = it can)
    branchId = 0;

    blockMessage = '';

    hasChanges = false;

    // Customer search (the list comes with the page)
    customerQuery = '';

    customerOpen = false;

    customerActive = 0;

    // Rules panel
    rulesOpen = false;

    discountText = '';

    //-----------------------------------------------------------
    // Payment Desk (Checkout) : the rows kept on the sale, and the
    // rows of the open desk
    //-----------------------------------------------------------
    payments: VoucherDebitLine[] = [];

    checkoutOpen = false;

    deskRows: VoucherDebitLine[] = [];

    deskInput: VoucherDebitLine[] = [];

    deskMode = '';

    deskLedgerCode = '';

    deskAmountText = '';

    deskModeItems: { label:string; value:string }[] = [];

    deskLedgerItems: { label:string; value:string }[] = [];

    deskError = '';

    deskConfirmClose = false;

    deskEmiTick = 0;

    private deskEmiSeenKey = '';

    private deskSnapshot = '';

    private ledgers: VoucherLedger[] = [];

    ledgersLoaded = false;

    // Receipt Voucher switch Multi Mode (OFF : one receipt mode)
    multiMode = false;

    //-----------------------------------------------------------
    // Credit : the rules of the Sales Invoice - MB (its switches)
    //-----------------------------------------------------------
    allowCreditSale = false;

    enforceCreditLimit = true;

    allowEditCreditLimit = false;

    creditMaxLimit = 0;

    // The part of the sale left on credit (Credit Sale pop-up)
    creditAmount = 0;

    creditOpen = false;

    creditDraftText = '';

    creditError = '';

    creditLimitEdit = false;

    creditLimitInput = '';

    creditBusy = false;

    // The customer's limit and receivable, as the server has them
    private creditInfo: UsedBikeSaleCredit | null = null;

    note = '';

    formError = '';


    readonly terms: { key:Term; label:string; icon:string; hint:string }[] =
    [
        { key:'Cash', label:'Cash', icon:'fas fa-money-bill-wave', hint:'Cash sale : paid in full through Checkout' },
        { key:'Credit', label:'Credit', icon:'fas fa-file-invoice-dollar', hint:'Credit sale : opens the Credit Sale pop-up (credit limit, the credit on this sale)' },
        { key:'CardEmi', label:'Credit Card EMI', icon:'fas fa-credit-card', hint:'Credit Card EMI : the EMI row on Checkout (card, months, charge, interest)' }
    ];

    get termText(): string
    {
        return this.terms.find(x => x.key === this.term)?.label ?? this.term;
    }

    get termHint(): string
    {
        return this.term === 'Cash'
            ? 'Cash sale : paid in full through Checkout.'
            : this.term === 'Credit'
                ? 'Credit sale : the credit is given on the Credit Sale pop-up; the rest is collected through Checkout.'
                : 'Credit Card EMI : the EMI row on Checkout - card, months, card charge, interest, who pays them. No scheme.';
    }

    //===========================================================
    // Ribbon, tabs strip, rules
    //===========================================================

    get ready(): boolean
    {
        return !this.loading && !this.loadFailed;
    }

    get statusClass(): string
    {
        return `si-status si-status-${(this.sale ? this.sale.Status : 'new').toLowerCase()}`;
    }

    get stripFacts(): { label:string; value:string }[]
    {
        if (!this.hasBike)
        {
            return [];
        }

        if (this.term === 'Credit')
        {
            return [
                { label:'On credit', value:taka(this.creditAmount > 0 ? this.creditOnInvoice : this.due) },
                { label:'Collect now', value:taka(this.collectNow) }
            ];
        }

        if (this.term === 'CardEmi')
        {
            const emi = this.emiRow;

            return [
                { label:'Card', value:emi?.CardName || 'Not set' },
                { label:'Months', value:emi && emi.TenureMonths > 0 ? String(emi.TenureMonths) : 'Not set' }
            ];
        }

        return [
            { label:'To pay', value:taka(this.netPrice) }
        ];
    }

    get typeRules(): { title:string; lines:{ icon:string; label:string; text:string }[] }
    {
        const price =
            { icon:'fas fa-tag', label:'Price', text:'The resale price set on Inventory & Pricing > Pricing & Costing - Used Bikes. It is never typed here.' };

        const discount =
            {
                icon:'fas fa-percent',
                label:'Discount',
                text:this.allowDiscount
                    ? `On the line, in whole taka, up to ${this.maxDiscountPercent}% of the resale price.`
                    : 'OFF (Resale & Exchange Configuration) : the bike is sold at its resale price.'
            };

        const vat =
            { icon:'fas fa-receipt', label:'VAT', text:'No VAT on a used bike sale.' };

        if (this.term === 'Credit')
        {
            return {
                title:'Credit sale',
                lines:
                [
                    price,
                    discount,
                    { icon:'fas fa-hand-holding-dollar', label:'Credit', text:'Given on the Credit Sale pop-up, inside the customer\'s credit limit. The rest is collected through Checkout.' },
                    { icon:'fas fa-user', label:'Customer', text:'A customer with a profile. A walk-in customer pays in full.' },
                    vat
                ]
            };
        }

        if (this.term === 'CardEmi')
        {
            return {
                title:'Credit Card EMI sale',
                lines:
                [
                    price,
                    discount,
                    { icon:'fas fa-credit-card', label:'Payment', text:'The EMI row on Checkout : EMI account, card, months, card charge and interest; a down payment in another mode if any.' },
                    { icon:'fas fa-scale-unbalanced', label:'Charges', text:'The card charge and the interest are paid by the customer (on top) or by the company, as chosen on the row.' },
                    { icon:'fas fa-ban', label:'No scheme', text:'No EMI Reimbursement Scheme, no supplier, no claim on a used bike.' },
                    { icon:'fas fa-scale-balanced', label:'After posting', text:'A Receipt Voucher is made; the money shows on EMI Reconciliation.' },
                    vat
                ]
            };
        }

        return {
            title:'Cash sale',
            lines:
            [
                price,
                discount,
                { icon:'fas fa-money-bill-wave', label:'Payment', text:'Paid in full through Checkout (cash, bank, check, MFS, POS).' },
                vat
            ]
        };
    }

    get saleRules(): { icon:string; label:string; value:string; tone:string }[]
    {
        return [
            { icon:'fas fa-percent', label:'Discount', value:this.allowDiscount ? `Up to ${this.maxDiscountPercent}%` : 'Not allowed', tone:this.allowDiscount ? 'ok' : 'off' },
            { icon:'fas fa-tag', label:'Price', value:'From stock', tone:'ok' },
            { icon:'fas fa-pen', label:'Edit Price', value:'Not allowed', tone:'off' },
            { icon:'fas fa-hand-holding-dollar', label:'Credit Sale', value:this.allowCreditSale ? 'Allowed' : 'Not allowed', tone:this.allowCreditSale ? 'ok' : 'off' },
            { icon:'fas fa-credit-card', label:'Card EMI', value:this.emiAccounts.length > 0 ? 'No scheme' : 'No EMI account', tone:this.emiAccounts.length > 0 ? 'ok' : 'off' },
            { icon:'fas fa-receipt', label:'VAT', value:'Not applied', tone:'off' }
        ];
    }

    // The Discount column : when it can be given or was given
    get showDiscount(): boolean
    {
        return this.allowDiscount || this.discount > 0;
    }

    //===========================================================
    // Credit Sale pop-up (the one of the Sales Invoice - MB) :
    // opened by the Credit tab. The customer's credit limit, what
    // is used and what is available; the user gives the credit on
    // this sale (the rest is collected on Checkout). The limit can
    // be changed here with the MB switch Edit Credit Limit on
    // Sales Invoice.
    //===========================================================

    get creditLimit(): number
    {
        return roundMoney(this.creditInfo?.CreditLimit ?? this.customer?.CreditLimit ?? 0);
    }

    // What the customer owes now (the receivable)
    get creditUsed(): number
    {
        return roundMoney(Math.max(0, this.creditInfo?.Balance ?? 0));
    }

    // The customer's card (as on Sales Invoice - MB, owner
    // 2026-11-30) : Receivable + Dr (owes us) / - Cr, Credit Limit
    get balanceText(): string
    {
        const balance = roundMoney(this.creditInfo?.Balance ?? 0);

        return balance
            ? `${formatMoney(Math.abs(balance))} ${balance > 0 ? 'Dr' : 'Cr'}`
            : '0.00';
    }

    get balanceOwed(): boolean
    {
        return (this.creditInfo?.Balance ?? 0) > 0;
    }

    get creditLimitText(): string
    {
        return this.creditLimit > 0 && !this.customer?.IsWalkIn
            ? formatMoney(this.creditLimit)
            : 'Cash only';
    }

    get creditAvailable(): number
    {
        return roundMoney(Math.max(0, this.creditLimit - this.creditUsed));
    }

    get creditDraft(): number
    {
        return roundMoney(Math.max(0, parseMoney(this.creditDraftText) || 0));
    }

    get creditCollectNow(): number
    {
        return roundMoney(Math.max(0, this.netPrice - this.creditDraft));
    }

    get canEditCreditLimit(): boolean
    {
        return this.allowEditCreditLimit && this.creditMaxLimit > 0;
    }

    // Why the credit cannot be applied ('' = it can)
    get creditIssue(): string
    {
        if (this.enforceCreditLimit)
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
            return 'Give the credit on this sale.';
        }

        if (this.creditDraft > this.netPrice)
        {
            return `The credit cannot be more than the sale total ${formatMoney(this.netPrice)}.`;
        }

        if (this.enforceCreditLimit && this.creditDraft > this.creditAvailable)
        {
            return `At most ${formatMoney(this.creditAvailable)} is available.`;
        }

        return '';
    }

    // Why Credit is closed ('' = open)
    get creditBlockText(): string
    {
        if (!this.allowCreditSale)
        {
            return 'Credit sales are OFF (System Configuration > Allow Credit Sale).';
        }

        if (this.customer?.IsWalkIn)
        {
            return 'Walk-in customers are cash only.';
        }

        return '';
    }

    // The customer's limit and receivable, fresh from the server
    private loadCredit(then?: () => void): void
    {
        const customer = this.customer;

        if (!customer || customer.IsWalkIn)
        {
            this.creditInfo = null;

            return;
        }

        this.service
            .getCustomerCredit(customer.CustomerId)
            .subscribe
            ({
                next:
                    info =>
                    {
                        if (this.customerId === info.CustomerId)
                        {
                            this.creditInfo = info;
                        }

                        then?.();
                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.toast.error('Credit Sale', this.errorText(error, 'The customer\'s credit could not be loaded.'));
                        this.cdr.detectChanges();
                    }
            });
    }

    openCredit(): void
    {
        if (this.isView)
        {
            return;
        }

        if (!this.customer)
        {
            this.toast.error('Credit Sale', 'Pick the customer first.');

            return;
        }

        if (!this.hasBike)
        {
            this.toast.error('Credit Sale', 'Add the used bike first.');

            return;
        }

        const block = this.creditBlockText;

        if (block)
        {
            this.toast.error('Credit Sale', block);

            return;
        }

        // (the receivable may have moved : asked again each time)
        this.loadCredit(
            () =>
            {
                this.rulesOpen = false;
                this.creditDraftText = this.creditStartText();
                this.creditLimitEdit = false;
                this.creditLimitInput = String(this.creditLimit);
                this.creditError = '';
                this.creditBusy = false;
                this.creditOpen = true;
            });
    }

    // The box opens with : the credit already chosen, else the
    // smaller of what is available and the sale total
    private creditStartText(): string
    {
        const total = this.netPrice;

        const room =
            this.enforceCreditLimit
                ? this.creditAvailable
                : Math.max(total, this.creditAmount);

        const start =
            this.creditAmount > 0
                ? Math.min(this.creditAmount, room)
                : (total > 0 ? Math.min(room, total) : room);

        return start > 0
            ? String(Math.round(start))
            : '';
    }

    closeCredit(): void
    {
        this.creditOpen = false;
        this.cdr.detectChanges();
    }

    // (whole taka : no paisa on a used bike sale)
    onCreditDraft(value: string | number): void
    {
        this.creditDraftText = String(value ?? '').replace(/[^0-9]/g, '');
        this.creditError = '';
        this.cdr.detectChanges();
    }

    // Apply Credit : the sale becomes a credit sale
    applyCredit(): void
    {
        const issue =
            this.creditLimitEdit
                ? 'Save or cancel the credit limit first.'
                : this.creditIssue;

        if (issue)
        {
            this.creditError = issue;
            this.cdr.detectChanges();

            return;
        }

        this.creditAmount = this.creditDraft;
        this.creditOpen = false;
        this.setTerm('Credit');
    }

    // Credit off : the customer or the bike changed
    private dropCredit(): void
    {
        this.creditAmount = 0;
        this.creditOpen = false;
        this.creditInfo = null;

        if (this.term === 'Credit')
        {
            this.term = 'Cash';
        }
    }

    startCreditLimitEdit(): void
    {
        if (!this.canEditCreditLimit || this.creditBusy)
        {
            return;
        }

        this.creditLimitEdit = true;
        this.creditLimitInput = String(this.creditLimit);
        this.creditError = '';
        this.cdr.detectChanges();
    }

    cancelCreditLimitEdit(): void
    {
        this.creditLimitEdit = false;
        this.creditLimitInput = String(this.creditLimit);
        this.creditError = '';
        this.cdr.detectChanges();
    }

    onCreditLimitText(value: string | number): void
    {
        this.creditLimitInput = String(value ?? '');
        this.creditError = '';
        this.cdr.detectChanges();
    }

    saveCreditLimit(): void
    {
        const customer = this.customer;

        if (!customer || !this.canEditCreditLimit || this.creditBusy)
        {
            return;
        }

        const limit = roundMoney(parseMoney(this.creditLimitInput) || 0);

        if (limit < this.creditUsed)
        {
            this.creditError = `The customer already owes ${formatMoney(this.creditUsed)} : the limit cannot be less.`;
            this.cdr.detectChanges();

            return;
        }

        if (limit > this.creditMaxLimit)
        {
            this.creditError = `The limit cannot be above ${formatMoney(this.creditMaxLimit)} (the Max Limit of the switch).`;
            this.cdr.detectChanges();

            return;
        }

        this.creditBusy = true;
        this.creditError = '';
        this.cdr.detectChanges();

        this.service
            .setCreditLimit(customer.CustomerId, limit)
            .subscribe
            ({
                next:
                    saved =>
                    {
                        this.creditBusy = false;
                        this.creditLimitEdit = false;

                        if (this.customerId === saved.CustomerId)
                        {
                            this.creditInfo = saved;
                            customer.CreditLimit = saved.CreditLimit;
                        }

                        this.creditLimitInput = String(this.creditLimit);
                        this.creditDraftText = this.creditStartText();

                        this.toast.success('Credit Limit', `The credit limit is now ${formatMoney(this.creditLimit)}.`);
                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.creditBusy = false;
                        this.creditError = this.errorText(error, 'The credit limit could not be changed.');
                        this.cdr.detectChanges();
                    }
            });
    }

    //===========================================================
    // Checkout : the Payment Desk of the Sales Invoice - MB. The
    // rows are kept on the sale by Okay; the shared desk under the
    // table takes the details of a row (Check / MFS / POS / EMI :
    // card, months, card charge, interest, who pays them).
    //===========================================================

    // Two decimals (the desk : a charge may have paisa)
    money2(value: number): string
    {
        return formatMoney(value);
    }

    get emiRow(): VoucherDebitLine | null
    {
        return this.payments.find(row => row.Mode === 'EMI') ?? null;
    }

    // What the customer pays on top of the sale total (EMI : his
    // part of the card charge and of the interest; MFS / POS : the
    // charge when he bears it)
    get onTopTotal(): number
    {
        return roundMoney(this.payments.reduce((sum, row) => sum + customerOnTop(row), 0));
    }

    // The rows that carry a charge the customer pays on top
    get customerCharges(): VoucherDebitLine[]
    {
        return this.payments.filter(row => customerOnTop(row) > 0);
    }

    onTop(row: VoucherDebitLine): number
    {
        return customerOnTop(row);
    }

    // The charge shown on a payment row. EMI : card charge +
    // interest (what the bank keeps).
    chargeShown(row: VoucherDebitLine): number
    {
        return row.Mode === 'EMI'
            ? roundMoney((Number(row.ChargeAmount) || 0) + (Number(row.InterestAmount) || 0))
            : roundMoney(Number(row.ChargeAmount) || 0);
    }

    // ... and who pays it
    chargeSide(row: VoucherDebitLine): string
    {
        if (row.Mode !== 'EMI')
        {
            return row.ChargeBorneBy === 'Customer'
                ? 'customer, on top'
                : 'company';
        }

        const top = customerOnTop(row);

        const company = emiCompanyPart(row);

        return top > 0 && company > 0
            ? `customer ${formatMoney(top)} on top, company ${formatMoney(company)}`
            : top > 0
                ? 'customer, on top'
                : 'company';
    }

    // The credit of a credit sale (0 = not chosen on the pop-up)
    get creditOnInvoice(): number
    {
        if (this.term !== 'Credit' || !(this.creditAmount > 0))
        {
            return 0;
        }

        return roundMoney(Math.min(this.creditAmount, this.netPrice));
    }

    // Still to collect now, on the Summary and on the desk
    get collectNow(): number
    {
        return roundMoney(Math.max(0, this.due - this.creditOnInvoice));
    }

    get deskTotal(): number
    {
        return roundMoney(this.deskRows.reduce((sum, row) => sum + (Number(row.Amount) || 0), 0));
    }

    get deskRemaining(): number
    {
        return roundMoney(Math.max(0, this.netPrice - this.deskTotal));
    }

    get deskToCollect(): number
    {
        return roundMoney(Math.max(0, this.deskRemaining - this.creditOnInvoice));
    }

    // What must still be taken before Okay : a credit sale leaves
    // its credit unpaid
    get deskOkayLeft(): number
    {
        return this.term === 'Credit'
            ? this.deskToCollect
            : this.deskRemaining;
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
        return this.deskRowCount > 0
            ? Math.round(this.deskVerifiedCount * 100 / this.deskRowCount)
            : 100;
    }

    get deskFooterNote(): string
    {
        if (this.isView)
        {
            return 'View only.';
        }

        if (this.deskRows.length === 0)
        {
            return this.term === 'Credit'
                ? this.deskToCollect > 0
                    ? `${formatMoney(this.deskToCollect)} to collect now (${formatMoney(this.creditOnInvoice)} on credit).`
                    : 'No payment : the whole sale is on credit.'
                : this.term === 'CardEmi'
                    ? 'Start with the EMI row : mode EMI, the EMI account, the amount on the card.'
                    : 'Add the payment : mode, account, amount.';
        }

        if (!this.deskAllVerified)
        {
            const left = this.deskRowCount - this.deskVerifiedCount;

            return `${left} row${left === 1 ? '' : 's'} left to verify.`;
        }

        return this.deskRemaining > 0
            ? this.term === 'CardEmi'
                ? `Paid ${formatMoney(this.deskTotal)} · ${formatMoney(this.deskRemaining)} still to take (the EMI row, or the down payment).`
                : this.term === 'Cash'
                    ? `Paid ${formatMoney(this.deskTotal)} · ${formatMoney(this.deskRemaining)} still to collect (cash sale).`
                    : this.deskToCollect > 0
                        ? `Paid ${formatMoney(this.deskTotal)} · ${formatMoney(this.deskToCollect)} still to collect (${formatMoney(this.creditOnInvoice)} on credit).`
                        : `Paid ${formatMoney(this.deskTotal)} · balance ${formatMoney(this.deskRemaining)} on credit.`
            : 'Fully paid. Press Okay, then Save.';
    }

    // Payment Desk header : the EMI bell. It blinks while the EMI
    // figures were not looked at since they last changed; a click
    // opens the big preview of the desk.
    private get deskEmiKey(): string
    {
        const emi = this.deskRows.find(row => row.Mode === 'EMI');

        return emi && (Number(emi.ChargeAmount) || 0) + (Number(emi.InterestAmount) || 0) > 0
            ? [
                emi.Amount, emi.ChargeAmount, emi.InterestAmount,
                emi.CustomerChargeAmount || 0, emi.CustomerInterestAmount || 0,
                emi.TenureMonths
            ].join('|')
            : '';
    }

    get deskEmiBell(): boolean
    {
        return this.deskEmiKey.length > 0;
    }

    get deskEmiBlink(): boolean
    {
        return this.deskEmiKey !== this.deskEmiSeenKey;
    }

    onDeskEmiBell(): void
    {
        this.deskEmiSeenKey = this.deskEmiKey;
        this.deskEmiTick++;
        this.cdr.detectChanges();
    }

    // The receipt modes : EMI only on a Credit Card EMI sale
    private get modeList(): string[]
    {
        return this.term === 'CardEmi'
            ? [...DESK_MODES, 'EMI']
            : DESK_MODES;
    }

    // Money ledgers + the Receipt Voucher switch Multi Mode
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
                    ledgers =>
                    {
                        this.ledgers = ledgers ?? [];
                        this.ledgersLoaded = true;
                        this.buildDeskModeItems();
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

        void this.voucherSwitches
            .load()
            .then(
                switches =>
                {
                    // Missing switch = one receipt mode (RV page)
                    this.multiMode = switchOn(switches, VOUCHER_SWITCH.RV_MULTI_MODE, false);
                    this.buildDeskModeItems();
                    this.cdr.detectChanges();
                });
    }

    openCheckout(): void
    {
        if (!this.hasBike || !(this.netPrice > 0))
        {
            this.toast.error('Checkout', 'Add the used bike first : Checkout collects the sale total.');

            return;
        }

        this.rulesOpen = false;

        this.deskRows = this.payments.map(row => ({ ...row }));
        this.deskSnapshot = JSON.stringify(this.deskRows);
        this.deskInput = this.deskRows.map(row => ({ ...row }));
        this.deskConfirmClose = false;
        this.deskError = '';

        // The EMI preview opens only on a click (the bell)
        this.deskEmiTick = 0;

        this.buildDeskModeItems();

        this.deskAmountText =
            this.deskToCollect > 0
                ? this.deskToCollect.toFixed(2)
                : '';

        this.checkoutOpen = true;

        if (!this.isView)
        {
            this.loadPaymentSetup();
        }

        this.cdr.detectChanges();
    }

    // One receipt mode unless the RV switch Multi Mode is ON
    private get deskModeLocked(): string
    {
        // (the EMI row sits beside the down payment's mode)
        const other = this.deskRows.find(row => row.Mode !== 'EMI');

        return !this.multiMode && other
            ? other.Mode
            : '';
    }

    // Credit Card EMI : the desk starts with the EMI row - the
    // other modes are locked until it is added; then the rest (the
    // down payment) loads in the other modes
    private get deskEmiFirst(): boolean
    {
        return !this.isView
            && this.term === 'CardEmi'
            && !this.deskRows.some(row => row.Mode === 'EMI');
    }

    private buildDeskModeItems(): void
    {
        const locked = this.deskModeLocked;

        const emiFirst = this.deskEmiFirst;

        this.deskModeItems =
            this.modeList
                .filter(mode => emiFirst ? mode === 'EMI' : (!locked || mode === locked || mode === 'EMI'))
                .map(
                    mode =>
                    ({
                        label:mode === 'MFS' ? 'MFS (mobile)' : mode === 'POS' ? 'POS (card)' : mode,
                        value:mode
                    }));

        if (!this.deskModeItems.some(item => item.value === this.deskMode))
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

                // EMI : one EMI account per sale
                const emiRow =
                    this.deskMode === 'EMI'
                        ? this.deskRows.find(row => row.Mode === 'EMI')
                        : undefined;

                if (emiRow && ledger.LedgerCode !== emiRow.LedgerCode)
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
                .map(
                    ledger =>
                    ({
                        label:ledger.LedgerName,
                        value:ledger.LedgerCode
                    }));

        if (this.deskLedgerItems.length === 1)
        {
            this.deskLedgerCode = this.deskLedgerItems[0].value;
        }
        else if (!this.deskLedgerItems.some(item => item.value === this.deskLedgerCode))
        {
            this.deskLedgerCode = '';
        }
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
            : `No ${this.deskMode} collection account for this branch`;
    }

    addDeskRow(): void
    {
        if (this.isView)
        {
            return;
        }

        const mode = this.deskMode as PaymentMode;

        if (!mode)
        {
            this.deskError = 'Select the receipt mode.';
            this.cdr.detectChanges();

            return;
        }

        const ledger = this.ledgers.find(x => x.LedgerCode === this.deskLedgerCode);

        if (!ledger)
        {
            this.deskError = 'Select the account the money goes to.';
            this.cdr.detectChanges();

            return;
        }

        const amount = roundMoney(parseMoney(this.deskAmountText));

        if (!(amount > 0))
        {
            this.deskError = 'Amount must be more than 0.';
            this.cdr.detectChanges();

            return;
        }

        // No change returned
        if (amount > this.deskRemaining)
        {
            this.deskError = `At most ${formatMoney(this.deskRemaining)} is left to pay (no change is given).`;
            this.cdr.detectChanges();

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

        this.deskRows = [...this.deskRows, row];
        this.deskInput = this.deskRows.map(x => ({ ...x }));
        this.deskError = '';

        this.deskAmountText =
            this.deskToCollect > 0
                ? this.deskToCollect.toFixed(2)
                : '';

        // the EMI row is in : the rest loads in the first other mode
        if (mode === 'EMI' && this.deskRemaining > 0)
        {
            this.deskMode = '';
            this.deskLedgerCode = '';
        }

        this.buildDeskModeItems();
        this.cdr.detectChanges();
    }

    removeDeskRow(index: number): void
    {
        if (this.isView)
        {
            return;
        }

        const wasEmi = this.deskRows[index]?.Mode === 'EMI';

        this.deskRows = this.deskRows.filter((_, i) => i !== index);

        // Credit Card EMI, the EMI row removed : the other payments
        // are cleared too - the desk starts again from EMI
        if (wasEmi && this.deskEmiFirst && this.deskRows.length > 0)
        {
            this.deskRows = [];

            this.toast.info(
                'Payment Desk',
                'EMI removed : the other payments are cleared too. Start again with the EMI row.');
        }

        this.deskInput = this.deskRows.map(x => ({ ...x }));

        this.deskAmountText =
            this.deskToCollect > 0
                ? this.deskToCollect.toFixed(2)
                : '';

        this.buildDeskModeItems();
        this.cdr.detectChanges();
    }

    // Details from the shared desk (mode / ledger / amount stay)
    onDeskChange(lines: VoucherDebitLine[]): void
    {
        this.deskRows = (lines ?? []).map(row => ({ ...row }));
        this.deskError = '';
        this.cdr.detectChanges();
    }

    onDeskValidChange(value: boolean): void
    {
        // The footer reads the rows; nothing to keep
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

        return debitDetailIssue(row)
            ? 'Details needed'
            : 'Ready to verify';
    }

    deskRowReady(row: VoucherDebitLine): boolean
    {
        return isDebitRowReady(row);
    }

    onDeskClose(): void
    {
        if (!this.isView && JSON.stringify(this.deskRows) !== this.deskSnapshot)
        {
            this.deskConfirmClose = true;
            this.cdr.detectChanges();

            return;
        }

        this.closeDesk();
    }

    onDeskKeepEditing(): void
    {
        this.deskConfirmClose = false;
        this.cdr.detectChanges();
    }

    onDeskDiscard(): void
    {
        this.closeDesk();
    }

    private closeDesk(): void
    {
        this.checkoutOpen = false;
        this.deskConfirmClose = false;
        this.deskError = '';
        this.cdr.detectChanges();
    }

    // Okay : keep the rows on the sale
    onDeskOkay(): void
    {
        if (this.isView)
        {
            this.closeDesk();

            return;
        }

        const notReady = this.deskRows.find(row => !isDebitRowReady(row));

        if (notReady)
        {
            this.deskError =
                `${notReady.Mode} ${formatMoney(notReady.Amount)} : ${debitDetailIssue(notReady) || 'press Verify Row on the Payment Desk.'}`;

            this.cdr.detectChanges();

            return;
        }

        if (this.deskTotal > this.netPrice)
        {
            this.deskError =
                `The payments (${formatMoney(this.deskTotal)}) are more than the sale total (${formatMoney(this.netPrice)}).`;

            this.cdr.detectChanges();

            return;
        }

        this.payments = this.deskRows.map(row => ({ ...row }));
        this.formError = '';
        this.hasChanges = true;

        this.closeDesk();
    }

    // What is missing in the payment ('' = complete)
    private paymentIssue(): string
    {
        const notReady = this.payments.find(row => !isDebitRowReady(row));

        if (notReady)
        {
            return `${notReady.Mode} ${formatMoney(notReady.Amount)} : ${debitDetailIssue(notReady) || 'press Verify Row on the Payment Desk.'}`;
        }

        if (this.received > this.netPrice)
        {
            return `The payments (${formatMoney(this.received)}) are more than the sale total (${formatMoney(this.netPrice)}) : take them again on Checkout.`;
        }

        if (this.term === 'Cash' && this.due > 0)
        {
            return `Cash sale : collect the full ${formatMoney(this.netPrice)} through Checkout (${formatMoney(this.due)} left), or choose Credit.`;
        }

        if (this.term === 'CardEmi')
        {
            if (!this.emiRow)
            {
                return 'Credit Card EMI : add the EMI row on Checkout.';
            }

            if (this.due > 0)
            {
                return `Credit Card EMI : ${formatMoney(this.due)} is still to take on Checkout (the EMI row, or the down payment).`;
            }
        }

        if (this.term === 'Credit')
        {
            if (!(this.due > 0))
            {
                return 'A credit sale keeps a due : for a full payment choose Cash.';
            }

            if (this.creditAmount > 0 && this.due > this.creditAmount)
            {
                return `Credit sale : ${formatMoney(this.creditAmount)} is on credit - collect ${formatMoney(this.due - this.creditAmount)} more on Checkout.`;
            }
        }

        return '';
    }

    // One row of the payload (as the Sales Invoice sends it)
    private paymentRow(row: VoucherDebitLine): any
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

            // EMI : the customer's part, on top
            CustomerChargeAmount:row.Mode === 'EMI' ? roundMoney(Number(row.CustomerChargeAmount) || 0) : 0,
            CustomerInterestAmount:row.Mode === 'EMI' ? roundMoney(Number(row.CustomerInterestAmount) || 0) : 0,

            // (no scheme on a used bike)
            EmiSchemeCode:'',
            EmiSchemeInterestAmount:0,
            CheckNo:toAsciiText(row.CheckNo).trim(),
            CheckDate:row.CheckDate || '',
            CheckBank:toAsciiText(row.CheckBank).trim(),
            CheckStatus:'',
            ClearedVoucherNo:''
        };
    }

    //===========================================================
    // New customer : Customer Profiles opens (Inbound) with a
    // returnUrl; after saving it comes back with ?customerPhone=
    // and the customer is picked
    //===========================================================

    openNewCustomer(): void
    {
        if (this.isView || this.hasCustomer)
        {
            return;
        }

        const typed = this.customerQuery.trim();

        void this.router.navigate(
            ['/settings/client-settings/customer-profiles/add'],
            {
                queryParams:
                {
                    type:'Inbound',
                    returnUrl:this.router.url.split('?')[0],
                    phone:isCustomerPhone(typed) ? typed : null,
                    category:'Individual'
                }
            });
    }

    // Add mode only : picks the customer just saved, then removes
    // ?customerPhone= from the address bar
    private pickReturnedCustomer(): void
    {
        const phone =
            String(this.route.snapshot.queryParamMap.get('customerPhone') ?? '').trim();

        if (!phone)
        {
            return;
        }

        void this.router.navigate(
            [],
            {
                relativeTo:this.route,
                queryParams:{ customerPhone:null },
                queryParamsHandling:'merge',
                replaceUrl:true
            });

        const found = this.customers.find(x => x.Phone === phone);

        if (found)
        {
            this.pickCustomer(found);
        }
        else
        {
            this.customerQuery = phone;
            this.customerOpen = true;
        }
    }

    //===========================================================
    // Helpers
    //===========================================================

    get isView(): boolean
    {
        return this.mode === 'view';
    }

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

    private amountOf(textValue: string): number
    {
        const amount =
            Number(String(textValue ?? '').replace(/,/g, '').trim());

        return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message
            || (typeof e?.error === 'string' ? e.error : '')
            || fallback;
    }

    get headerTitle(): string
    {
        return this.mode === 'edit'
            ? 'Edit Sales - Used Bikes'
            : 'Sales - Used Bikes';
    }

    get headerSubtitle(): string
    {
        if (this.isView && this.sale)
        {
            return `${this.sale.Status} · chassis ${this.sale.ChassisNo} · ${this.sale.CustomerName}`;
        }

        return this.mode === 'edit'
            ? 'Change the draft of the used bike sale'
            : 'Create a new used bike sale';
    }

    //===========================================================
    // The customer and the bike of the sale
    //===========================================================

    get customer(): UsedBikeSaleCustomer | null
    {
        return this.customers.find(x => x.CustomerId === this.customerId) ?? null;
    }

    // In the stock now (a posted sale's bike is not : the sale's
    // own copy is shown then)
    get bike(): UsedBikeSaleBike | null
    {
        return this.bikes.find(x => x.UsedBikeId === this.bikeId) ?? null;
    }

    get hasBike(): boolean
    {
        return !!this.bike || (!!this.sale && this.bikeId !== null && this.sale.UsedBikeId === this.bikeId);
    }

    // The customer of a posted sale may be out of the list : the
    // sale's own copy is shown then
    get hasCustomer(): boolean
    {
        return !!this.customer || (!!this.sale && this.customerId !== null && this.sale.CustomerId === this.customerId);
    }

    get customerName(): string
    {
        return this.customer?.CustomerName ?? this.sale?.CustomerName ?? '';
    }

    get customerCode(): string
    {
        return this.customer?.CustomerCode ?? this.sale?.CustomerCode ?? '';
    }

    get customerPhone(): string
    {
        return this.customer?.Phone ?? this.sale?.CustomerPhone ?? '';
    }

    get customerBoxText(): string
    {
        return this.hasCustomer ? this.customerName : this.customerQuery;
    }

    get customerResults(): UsedBikeSaleCustomer[]
    {
        const q = this.customerQuery.trim().toLowerCase();

        if (!q)
        {
            return [];
        }

        return this.customers
            .filter(
                x =>
                    `${x.CustomerName} ${x.CustomerCode} ${x.Phone} ${x.Label}`.toLowerCase().includes(q))
            .slice(0, 8);
    }

    // The bike picked in the Used Bike card
    get picked(): UsedBikeSaleBike | null
    {
        return this.bikes.find(x => x.UsedBikeId === this.pickId) ?? null;
    }

    get pickedOnSale(): boolean
    {
        return this.hasBike && (this.pickId === null || this.pickId === this.bikeId);
    }

    // The box under the Used Bike card : the bike picked, else the
    // bike of the sale
    get boxShown(): boolean
    {
        return !!this.picked || this.hasBike;
    }

    get boxName(): string
    {
        return this.picked?.ProductName ?? this.bikeName;
    }

    get boxChassis(): string
    {
        return this.picked?.ChassisNo ?? this.chassisNo;
    }

    get boxEngine(): string
    {
        return this.picked?.EngineNo ?? this.engineNo;
    }

    get boxPrice(): number
    {
        return this.picked && !this.pickedOnSale ? Math.round(this.picked.ResalePrice) : this.listPrice;
    }

    get bikeName(): string
    {
        return this.bike?.ProductName ?? this.sale?.ProductName ?? '';
    }

    get chassisNo(): string
    {
        return this.bike?.ChassisNo ?? this.sale?.ChassisNo ?? '';
    }

    get engineNo(): string
    {
        return this.bike?.EngineNo ?? this.sale?.EngineNo ?? '';
    }

    //===========================================================
    // The figures
    //===========================================================

    // The resale price of the bike (a posted sale : as it was sold)
    get listPrice(): number
    {
        if (this.sale && this.sale.Status !== 'Draft')
        {
            return this.sale.ListPrice;
        }

        return this.bike ? Math.round(this.bike.ResalePrice) : (this.sale?.ListPrice ?? 0);
    }

    get maxDiscount(): number
    {
        return this.allowDiscount
            ? Math.floor(this.listPrice * this.maxDiscountPercent / 100)
            : 0;
    }

    get discount(): number
    {
        return this.amountOf(this.discountText);
    }

    get netPrice(): number
    {
        return Math.max(0, this.listPrice - this.discount);
    }

    // Paid : the Payment Desk rows kept on the sale
    get received(): number
    {
        return roundMoney(this.payments.reduce((sum, row) => sum + (Number(row.Amount) || 0), 0));
    }

    get due(): number
    {
        return roundMoney(Math.max(0, this.netPrice - this.received));
    }

    get cost(): number
    {
        if (this.sale && this.sale.Status !== 'Draft')
        {
            return this.sale.CostAmount;
        }

        return this.bike?.TotalCost ?? this.sale?.CostAmount ?? 0;
    }

    get profit(): number
    {
        return this.netPrice - this.cost;
    }

    get discountHint(): string
    {
        if (!this.allowDiscount)
        {
            return 'Discount is OFF (Resale & Exchange Configuration)';
        }

        return this.listPrice > 0
            ? `Up to ${this.maxDiscountPercent}% = Tk ${taka(this.maxDiscount)}`
            : `Up to ${this.maxDiscountPercent}% of the resale price`;
    }

    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        const path =
            this.route.snapshot.routeConfig?.path ?? 'add';

        this.mode =
            path.startsWith('edit') ? 'edit' : path.startsWith('view') ? 'view' : 'add';

        this.saleId =
            Number(this.route.snapshot.paramMap.get('id') ?? 0) || 0;

        this.load();
    }

    private load(): void
    {
        this.loading = true;
        this.loadFailed = '';
        this.cdr.detectChanges();

        this.service
            .getPage()
            .subscribe
            ({
                next:
                    page =>
                    {
                        this.loading = false;

                        this.bikes = page.Bikes;
                        this.customers = page.Customers;
                        this.accounts = page.Accounts;
                        this.emiAccounts = page.EmiAccounts;
                        this.cards = page.Cards;
                        this.today = page.Today;

                        this.branchId = page.BranchId;
                        this.branchName = page.BranchName;
                        this.blockMessage = page.BlockMessage;

                        this.allowDiscount = page.AllowDiscount;
                        this.maxDiscountPercent = page.MaxDiscountPercent;

                        this.allowCreditSale = page.AllowCreditSale;
                        this.enforceCreditLimit = page.EnforceCreditLimit;
                        this.allowEditCreditLimit = page.AllowEditCreditLimit;
                        this.creditMaxLimit = page.MaxCreditLimit;
                        this.maxDate = dateOf(this.today);

                        if (this.mode === 'add')
                        {
                            this.saleDate = dateOf(this.today);
                            this.loadPeriod();
                            this.pickReturnedCustomer();
                        }
                        else
                        {
                            const row =
                                page.Sales.find(x => x.UsedBikeSaleId === this.saleId) ?? null;

                            if (!row)
                            {
                                this.loadFailed = 'The used bike sale was not found.';
                            }
                            else if (this.mode === 'edit' && row.Status !== 'Draft')
                            {
                                // A posted sale is final : shown, not edited
                                this.mode = 'view';
                                this.fill(row);
                            }
                            else
                            {
                                this.fill(row);
                            }
                        }

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading = false;
                        this.loadFailed = this.errorText(error, 'The used bike sale could not be loaded.');
                        this.cdr.detectChanges();
                    }
            });
    }

    private fill(row: UsedBikeSaleRow): void
    {
        this.sale = row;
        this.saleDate = dateOf(row.SaleDate || this.today);
        this.customerId = row.CustomerId;
        this.bikeId = row.UsedBikeId;
        this.term =
            row.PaymentTerm === 'Credit' ? 'Credit' : row.PaymentTerm === 'CardEmi' ? 'CardEmi' : 'Cash';

        this.discountText = row.DiscountAmount > 0 ? String(Math.round(row.DiscountAmount)) : '';

        this.payments = (row.Payments ?? []).map(x => ({ ...x }));
        this.creditAmount = Math.round(row.CreditAmount || 0);
        this.creditInfo = null;
        this.creditOpen = false;
        this.checkoutOpen = false;

        this.note = row.Note ?? '';
        this.pickId = row.UsedBikeId;
        this.hasChanges = false;

        this.loadPeriod();

        // (the card shows the receivable and the limit)
        this.loadCredit();
    }

    // Ribbon : the branch of the login and the financial year of
    // the sale date
    private loadPeriod(): void
    {
        const user = this.auth.getUser() as any;

        // (the working branch of the page; else the login branch)
        const branchId = this.branchId || Number(user?.branchId ?? 0) || 0;

        this.branchName = this.branchName || String(user?.branchName ?? '');

        if (!branchId)
        {
            return;
        }

        // (the same call gives the branch, the financial year and
        // the next invoice number of the date)
        this.lookup
            .getNextVoucherNo('RSMB', branchId, isoOf(this.saleDate))
            .subscribe
            ({
                next:
                    period =>
                    {
                        this.branchName = period.BranchName || this.branchName;
                        this.financialYearText = period.FinancialYearName || period.FinancialYearCode || 'Not set';
                        this.periodError = '';
                        this.nextNo = period.VoucherNo || '';
                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.financialYearText = 'Not set';
                        this.nextNo = '';
                        this.periodError = this.errorText(error, 'No open financial year for this date.');
                        this.cdr.detectChanges();
                    }
            });
    }

    //===========================================================
    // Typing
    //===========================================================

    onDate(value: Date): void
    {
        this.saleDate = value ?? this.saleDate;
        this.formError = '';
        this.hasChanges = true;
        this.loadPeriod();
    }

    //-----------------------------------------------------------
    // Customer : search, pick, change
    //-----------------------------------------------------------

    onCustomerQuery(value: string | number): void
    {
        if (this.hasCustomer || this.isView)
        {
            return;
        }

        this.customerQuery = String(value ?? '');
        this.customerOpen = this.customerQuery.trim().length > 0;
        this.customerActive = 0;
        this.cdr.detectChanges();
    }

    onCustomerKey(event: KeyboardEvent): void
    {
        if (!this.customerOpen)
        {
            return;
        }

        const count = this.customerResults.length;

        if (event.key === 'ArrowDown' && count > 0)
        {
            event.preventDefault();
            this.customerActive = (this.customerActive + 1) % count;
        }
        else if (event.key === 'ArrowUp' && count > 0)
        {
            event.preventDefault();
            this.customerActive = (this.customerActive - 1 + count) % count;
        }
        else if (event.key === 'Escape')
        {
            this.customerOpen = false;
        }

        this.cdr.detectChanges();
    }

    onCustomerEnter(): void
    {
        const item = this.customerOpen ? this.customerResults[this.customerActive] : null;

        if (item)
        {
            this.pickCustomer(item);
        }
    }

    onCustomerBlur(): void
    {
        setTimeout(
            () =>
            {
                this.customerOpen = false;
                this.cdr.detectChanges();
            },
            150);
    }

    pickCustomer(item: UsedBikeSaleCustomer): void
    {
        this.customerId = item.CustomerId;

        // (the credit was of the other customer)
        this.dropCredit();

        // (the card shows the receivable and the limit)
        this.loadCredit();
        this.customerQuery = '';
        this.customerOpen = false;
        this.formError = '';
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    clearCustomer(): void
    {
        if (this.isView)
        {
            return;
        }

        this.customerId = null;
        this.dropCredit();
        this.customerQuery = '';
        this.customerOpen = false;
        this.formError = '';
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    //-----------------------------------------------------------
    // Used bike : pick, Add, Clear, remove the line
    //-----------------------------------------------------------

    onPick(value: number | string | null): void
    {
        this.pickId = value === null || value === '' ? null : Number(value);
        this.formError = '';
        this.cdr.detectChanges();

        // A bike with no resale price shows in the list ("No price")
        // but cannot be picked (owner 2026-11-30)
        const bike = this.pickId === null ? null : this.bikes.find(x => x.UsedBikeId === this.pickId) ?? null;

        if (bike && !(bike.ResalePrice > 0) && bike.UsedBikeId !== this.bikeId)
        {
            this.toast.error('Used Bike', `Chassis ${bike.ChassisNo} has no resale price : set it on Inventory & Pricing > Pricing & Costing - Used Bikes first.`);

            this.pickId = null;
            this.cdr.detectChanges();
        }
    }

    addBike(): void
    {
        const bike = this.picked;

        if (!bike || this.isView)
        {
            return;
        }

        if (!(bike.ResalePrice > 0))
        {
            this.toast.error('Used Bike', `Chassis ${bike.ChassisNo} has no resale price : set it on Inventory & Pricing > Pricing & Costing - Used Bikes first.`);

            return;
        }

        // (another bike, another price : the payment is taken again)
        if (this.bikeId !== bike.UsedBikeId)
        {
            this.payments = [];
            this.creditAmount = 0;
        }

        this.bikeId = bike.UsedBikeId;
        this.formError = '';
        this.hasChanges = true;

        // (a discount of another bike may not fit this one)
        if (this.discount > this.maxDiscount)
        {
            this.discountText = '';
        }

        this.cdr.detectChanges();
    }

    removeBike(): void
    {
        this.bikeId = null;
        this.discountText = '';
        this.payments = [];
        this.creditAmount = 0;
        this.formError = '';
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    clearBikes(): void
    {
        this.pickId = null;
        this.removeBike();
    }

    // Clear : a new sale starts empty; a draft goes back to what
    // was saved
    clear(): void
    {
        if (this.isView)
        {
            return;
        }

        this.formError = '';
        this.customerQuery = '';
        this.customerOpen = false;
        this.rulesOpen = false;

        if (this.sale)
        {
            this.fill(this.sale);
        }
        else
        {
            this.saleDate = dateOf(this.today);
            this.customerId = null;
            this.bikeId = null;
            this.pickId = null;
            this.term = 'Cash';
            this.discountText = '';
            this.payments = [];
            this.creditAmount = 0;
            this.creditInfo = null;
            this.note = '';
            this.hasChanges = false;
            this.loadPeriod();
        }

        this.cdr.detectChanges();
    }

    // Credit : the tab opens the Credit Sale pop-up (Apply Credit
    // makes the sale a credit sale)
    onTerm(value: Term): void
    {
        if (this.isView)
        {
            return;
        }

        if (value === 'Credit')
        {
            this.openCredit();

            return;
        }

        if (this.term === value)
        {
            return;
        }

        this.setTerm(value);
    }

    private setTerm(value: Term): void
    {
        this.term = value;
        this.formError = '';
        this.hasChanges = true;

        if (value !== 'Credit')
        {
            this.creditAmount = 0;
        }

        // an EMI row is taken only on a Credit Card EMI sale
        if (value !== 'CardEmi' && this.payments.some(row => row.Mode === 'EMI'))
        {
            this.payments = this.payments.filter(row => row.Mode !== 'EMI');

            this.toast.info('Checkout', 'The EMI row was removed : it is taken only on a Credit Card EMI sale.');
        }

        this.cdr.detectChanges();
    }

    onDiscount(value: string | number): void
    {
        this.discountText = String(value ?? '').replace(/[^0-9]/g, '');
        this.formError = '';
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    // (first letter capital, live : owner rule for free text)
    onNote(value: string | number): void
    {
        const textValue = String(value ?? '');

        this.note = textValue.replace(/^(\s*)([a-z])/, (_m, space, letter) => space + letter.toUpperCase());
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Save, edit, back
    //===========================================================

    private check(): string
    {
        const customer = this.customer;

        if (this.blockMessage)
        {
            return this.blockMessage;
        }

        if (!customer)
        {
            return 'Pick the customer.';
        }

        if (!this.bike)
        {
            return 'Add the used bike to the sale.';
        }

        if (!(this.listPrice > 0))
        {
            return `Chassis ${this.bike.ChassisNo} has no resale price : set it on Inventory & Pricing > Pricing & Costing - Used Bikes first.`;
        }

        if (this.discount > 0 && !this.allowDiscount)
        {
            return 'Discount is OFF (Resale & Exchange Configuration) : the bike is sold at its resale price.';
        }

        if (this.discount > this.maxDiscount)
        {
            return `The discount cannot be more than ${this.maxDiscountPercent}% of the resale price : Tk ${taka(this.maxDiscount)}.`;
        }

        if (!(this.netPrice > 0))
        {
            return 'Nothing is left to pay after the discount.';
        }

        if (this.term === 'Credit' && customer.IsWalkIn)
        {
            return 'A walk-in customer pays in full. Choose a customer with a profile for a credit sale.';
        }

        return '';
    }

    save(): void
    {
        if (this.progress.busy || this.isView)
        {
            return;
        }

        this.formError = this.check();

        if (this.formError || !this.bike)
        {
            this.toast.error('Used Bike Sale', this.formError);
            this.cdr.detectChanges();

            return;
        }

        // The payment is not complete : said, and Checkout opens
        const issue = this.paymentIssue();

        if (issue)
        {
            this.toast.error('Checkout', issue);
            this.openCheckout();
            this.deskError = issue;
            this.cdr.detectChanges();

            return;
        }

        const emi = this.emiRow;

        const model: SaveUsedBikeSale =
        {
            SaleDate:isoOf(this.saleDate),
            UsedBikeId:this.bike.UsedBikeId,
            CustomerId:this.customerId ?? 0,
            SalePrice:this.netPrice,
            DiscountAmount:this.discount,
            PaymentTerm:this.term,

            // (kept for the old shape : the server reads the rows)
            EmiAccountCode:emi?.LedgerCode ?? '',
            EmiAccountName:'',
            CardSetupId:emi?.CardSetupId ?? 0,
            CardName:'',
            EmiMonths:emi?.TenureMonths ?? 0,
            EmiTransactionRef:'',
            ReceivedAmount:this.received,
            ReceivedLedgerCode:'',

            Payments:this.payments.map(row => this.paymentRow(row)),
            CreditAmount:this.term === 'Credit' ? this.creditAmount : 0,

            Note:this.note.replace(/\s+/g, ' ').trim()
        };

        const call: Observable<any> =
            this.mode === 'edit'
                ? this.service.update(this.saleId, model)
                : this.service.create(model);

        const chassis = this.bike.ChassisNo;

        this.progress
            .run<any>(
                'Saving Used Bike Sale',
                `Please wait while the sale of chassis ${chassis} is saved...`,
                'Sale saved as a draft.',
                call as any)
            .subscribe
            ({
                next:
                    () => this.goToList(`Chassis ${chassis} : saved as a draft. Open it (View) and post it to finish the sale.`),
                error:
                    error =>
                    {
                        this.formError = this.errorText(error, 'The used bike sale could not be saved.');
                        this.cdr.detectChanges();
                    }
            });
    }

    edit(): void
    {
        void this.router.navigate(['../../edit', this.saleId], { relativeTo:this.route });
    }

    // View : command 3 is Post on a draft, Print on a posted sale
    viewCommand(): void
    {
        if (this.sale?.Status === 'Posted')
        {
            this.printInvoice();
        }
        else
        {
            this.postSale();
        }
    }

    // View : post the draft (owner, 2026-11-28 : Post is here, not
    // on the list row)
    postSale(): void
    {
        const row = this.sale;

        if (!row || row.Status !== 'Draft' || this.progress.busy)
        {
            return;
        }

        const money =
            row.DueAmount > 0
                ? `Tk ${taka(row.ReceivedAmount)} received, Tk ${taka(row.DueAmount)} stays as ${row.CustomerName}'s due`
                : `Tk ${taka(row.ReceivedAmount)} received in full`;

        this.confirm.open(
            'Post Sale',
            `Post the sale of chassis ${row.ChassisNo} to ${row.CustomerName} for Tk ${taka(row.SalePrice)}? ${money}. The bike leaves the stock. A posted sale is final.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Posting Sale',
                                `Please wait while chassis ${row.ChassisNo} is processed...`,
                                'Sale posted.',
                                this.service.post(row.UsedBikeSaleId) as any)
                            .subscribe
                            ({
                                next:
                                    () => this.goToList(`Chassis ${row.ChassisNo} : sale posted.`),
                                error:
                                    error =>
                                        this.toast.error('Post Sale Failed', this.errorText(error, 'The sale could not be posted.'))
                            }));
            },
            'Post',
            'Close',
            'primary' as any
        );
    }

    //===========================================================
    // View : Cancel of a posted sale (owner 2026-11-28 : a used
    // bike is never "returned" - the sale is cancelled). The reason
    // is asked on a pop-up. Journal reversed, the bike In Stock
    // again; the money received stays on the customer's ledger.
    //===========================================================

    cancelOpen = false;

    cancelReason = '';

    // View : command 1 is Edit on a draft, Cancel on a posted sale
    viewFirstCommand(): void
    {
        if (this.sale?.Status === 'Posted')
        {
            this.openCancel();
        }
        else
        {
            this.edit();
        }
    }

    openCancel(): void
    {
        if (!this.sale || this.sale.Status !== 'Posted' || this.progress.busy)
        {
            return;
        }

        this.cancelReason = '';
        this.cancelOpen = true;
        this.cdr.detectChanges();
    }

    closeCancel(): void
    {
        this.cancelOpen = false;
        this.cdr.detectChanges();
    }

    onCancelReason(value: unknown): void
    {
        this.cancelReason =
            String(value ?? '').replace(/^(\s*)([a-z])/, (_all, space: string, letter: string) => space + letter.toUpperCase());
    }

    confirmCancel(): void
    {
        const row = this.sale;

        const reason = this.cancelReason.replace(/\s+/g, ' ').trim();

        if (!row || row.Status !== 'Posted' || !reason || this.progress.busy)
        {
            return;
        }

        this.cancelOpen = false;
        this.cdr.detectChanges();

        setTimeout(
            () =>
                this.progress
                    .run<any>(
                        'Cancelling Sale',
                        `Please wait while ${row.SaleNo} is cancelled...`,
                        'Sale cancelled.',
                        this.service.cancel(row.UsedBikeSaleId, reason) as any)
                    .subscribe
                    ({
                        next:
                            () => this.goToList(`${row.SaleNo} : sale cancelled. Chassis ${row.ChassisNo} is in the Used Bikes stock again.`),
                        error:
                            error =>
                                this.toast.error('Cancel Sale Failed', this.errorText(error, 'The sale could not be cancelled.'))
                    }));
    }

    // View : the Sales Invoice of a posted sale (Print Engine, a
    // new tab)
    printInvoice(): void
    {
        if (!this.sale || this.sale.Status !== 'Posted')
        {
            return;
        }

        const blocked =
            openResaleSalesInvoicePrint(this.router, this.sale.UsedBikeSaleId);

        if (blocked)
        {
            this.toast.warning('Print', blocked);
        }
    }

    goToList(notice = ''): void
    {
        void this.router.navigate(
            [this.mode === 'add' ? '../list' : '../../list'],
            {
                relativeTo:this.route,
                state:notice ? { ubsNotice:notice } : {}
            });
    }
}
