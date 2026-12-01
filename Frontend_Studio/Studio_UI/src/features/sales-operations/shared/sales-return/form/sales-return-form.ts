//===============================================================
// Sales Returns - MB / SP / AC : form (shared; each page gives its
// config with salesReturnProviders)
//
// One return = ONE posted invoice (owner) :
//   Add  : 1. find the invoice (invoice no, customer, phone; MB
//             chassis / engine no) among the posted invoices of
//             the login branch with something left to return;
//          2. type the quantity returned per line (MB : tick the
//             chassis), a reason, Save.
//             Post on Approval ON  : saved as Draft (Approve, Post)
//             Post on Approval OFF : posted at once
//   Edit : a draft (its invoice stays)
//   View : the return; Approve / Return to Draft / Post / Print
// The credit shown is a preview : the server takes the invoice
// line's own figures for the quantity (discounts, VAT) on save
// and again on posting.
//===============================================================


//===============================================================
// Imports
//===============================================================

import
{
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

import
{
    ChangeDetectorRef,
    Component,
    OnDestroy,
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
    SALES_RETURN_PAGE
}
from '../sales-return.config';

import
{
    SalesReturn,
    SalesReturnGift,
    SalesReturnInvoice,
    SalesReturnInvoiceItem,
    SalesReturnInvoiceLine,
    SalesReturnSaved,
    SalesReturnSwitches,
    SaveSalesReturn
}
from '../sales-return.model';

import
{
    SalesReturnService
}
from '../sales-return.service';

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
    SearchBoxComponent
}
from '../../../../../shared/components/utilities/search-box/search-box';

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
    formatMoney
}
from '../../../../../shared/components/accounting/accounting.models';


//===============================================================
// One invoice line on the form (what is typed)
//===============================================================

interface EntryLine
{
    line:SalesReturnInvoiceLine;
    qty:number;
    reason:string;
}

type FormMode =
    'add' | 'edit' | 'view';

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];


@Component(
{
    selector:'sales-return-form',

    standalone:true,

    imports:
    [
        CommonModule,
        OrbitLoaderComponent,
        PageHeaderComponent,
        CommandCenterComponent,
        SearchBoxComponent,
        TextboxComponent,
        DropdownComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent
    ],

    templateUrl:'./sales-return-form.html',

    styleUrl:'./sales-return-form.css'
})

export class SalesReturnForm
    implements OnInit, OnDestroy
{
    readonly page =
        inject(SALES_RETURN_PAGE);

    private readonly service =
        inject(SalesReturnService);

    private readonly router =
        inject(Router);

    private readonly route =
        inject(ActivatedRoute);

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


    mode: FormMode = 'add';

    loading = false;

    switches: SalesReturnSwitches | null = null;

    // Step 1 : the invoice finder
    searchText = '';

    searching = false;

    invoices: SalesReturnInvoiceItem[] = [];

    private searchTimer: any = null;

    // Step 2 : the invoice and the quantities
    invoice: SalesReturnInvoice | null = null;

    entries: EntryLine[] = [];

    reason = '';

    narration = '';

    // Kept back from the customer's credit (use, damage)
    deduction = 0;

    deductionText = '';

    deductionReason = '';

    // Take-back (owner 2026-11-26) : a bike registered in the name
    // of the company is not put back in the regular stock. Its
    // take-back value is typed here (it starts at what the customer
    // still owes, and is never more); the bike goes to Used Bikes.
    takeBackTyped: string | null = null;

    // Take-back (owner 2026-11-27) : the bike never goes to the
    // showroom's stock - it lands in the Used Bikes stock of a
    // branch that runs Resale & Exchange. One such branch : picked
    // by itself. Several : chosen here.
    resaleBranchPicked = 0;

    // (of a saved return)
    resaleBranchSaved = '';

    get resaleBranches(): { BranchId:number; BranchName:string }[]
    {
        return this.invoice?.ResaleBranches ?? [];
    }

    get resaleBranchId(): number
    {
        const list = this.resaleBranches;

        if (list.some(x => x.BranchId === this.resaleBranchPicked))
        {
            return this.resaleBranchPicked;
        }

        return list.length === 1 ? list[0].BranchId : 0;
    }

    get resaleBranchName(): string
    {
        return this.resaleBranches.find(x => x.BranchId === this.resaleBranchId)?.BranchName
            ?? this.resaleBranchSaved;
    }

    onResaleBranch(value: number | string | null): void
    {
        this.resaleBranchPicked = Number(value ?? 0) || 0;
        this.cdr.detectChanges();
    }

    //===========================================================
    // MB (owner 2026-12-01) : the accessories given with the bike.
    // A ticked one comes back with the bike (into the showroom's
    // stock); one not ticked stays with the customer. To Regular
    // Stock : all ticked to start with. To Used Bikes Stock : none.
    //===========================================================

    giftBack = new Set<number>();

    giftsOf(entry: EntryLine): SalesReturnGift[]
    {
        return (this.invoice?.Gifts ?? []).filter(x => x.SalesInvoiceLineId === entry.line.SalesInvoiceLineId);
    }

    isGiftBack(gift: SalesReturnGift): boolean
    {
        return this.giftBack.has(gift.BikeGiftIssueId);
    }

    onGift(gift: SalesReturnGift, checked: boolean): void
    {
        if (this.isView || gift.State !== 'Given')
        {
            return;
        }

        if (checked)
        {
            this.giftBack.add(gift.BikeGiftIssueId);
        }
        else
        {
            this.giftBack.delete(gift.BikeGiftIssueId);
        }

        this.cdr.detectChanges();
    }

    // What happens to it, in words
    giftNote(gift: SalesReturnGift): string
    {
        if (gift.State === 'Pending')
        {
            return this.isPosted ? 'Was pending · cancelled' : 'Pending · will be cancelled';
        }

        if (gift.State === 'NotGiven')
        {
            return this.isPosted ? 'Was not handed over · back in stock' : 'Not handed over · goes back to stock';
        }

        return this.isGiftBack(gift)
            ? (this.isPosted ? 'Returned · back in stock' : 'Returned with the bike')
            : (this.isPosted ? 'Kept by the customer' : 'Customer keeps it');
    }

    private get isPosted(): boolean
    {
        return this.isView && this.saved?.Status === 'Posted';
    }

    private resetGifts(): void
    {
        this.giftBack =
            new Set<number>(
                this.isTakeBack
                    ? []
                    : (this.invoice?.Gifts ?? []).filter(x => x.State === 'Given').map(x => x.BikeGiftIssueId));
    }

    // The switch Take Back to Regular Stock (owner 2026-11-27).
    // Off (the default) : a bike that comes back is a used bike - it
    // goes to the Used Bikes stock at its take-back value. On : a
    // plain return, back to the regular stock.
    toRegularStock = false;

    // Why the switch cannot be turned on ('' = it can)
    get regularLock(): string
    {
        if (!this.invoice)
        {
            return '';
        }

        return this.invoice.CompanyRegistered
            ? 'the bike is registered in the company\'s name.'

            : this.invoice.BlockedRegular;
    }

    // The settlement tiles of a take-back (paid, less registration,
    // less interest / penalty, counted on the bike, still owed).
    // View is the add page, read only (owner 2026-11-27) : the same
    // tiles. Only a return posted before the figures were kept with
    // it (no snapshot) cannot show them : the invoice has moved on.
    get showSettlement(): boolean
    {
        if (!this.isTakeBack || !this.invoice)
        {
            return false;
        }

        return !this.isView
            || this.invoice.FromSnapshot
            || this.saved?.Status !== 'Posted';
    }

    get isTakeBack(): boolean
    {
        return this.isView && this.saved
            ? this.saved.IsTakeBack
            : !!this.invoice?.TakeBack && (!this.toRegularStock || !!this.regularLock);
    }

    onToRegular(value: boolean): void
    {
        if (this.isView || this.regularLock)
        {
            return;
        }

        this.toRegularStock = !!value;

        // (a bike that cannot go to the regular stock is unticked)
        for (const entry of this.entries)
        {
            if (this.isLocked(entry))
            {
                entry.qty = 0;
            }
        }

        this.tickOnlyBike();

        // (the accessories start again for the other stock)
        this.resetGifts();

        this.formError = '';
        this.cdr.detectChanges();
    }

    // Why this bike cannot be on the return now ('' = it can)
    blockOf(entry: EntryLine): string
    {
        return entry.line.Blocked
            || (this.isMb && !this.isTakeBack ? entry.line.BlockedRegular : '');
    }

    get takeBackDue(): number
    {
        return this.invoice?.TakeBackDue ?? 0;
    }

    // What the customer still owes on the bike : the running EMI
    // agreement (principal), else the due of the invoice
    get owedOnBike(): number
    {
        if (!this.invoice)
        {
            return 0;
        }

        return this.takeBackDue > 0
            ? this.takeBackDue
            : this.invoice.AgreementNo ? 0 : Math.max(this.invoice.DueAmount, 0);
    }

    get takeBackText(): string
    {
        return this.takeBackTyped
            ?? (this.takeBackDue > 0 ? String(Math.round(this.takeBackDue)) : '');
    }

    get takeBack(): number
    {
        const amount =
            Number(this.takeBackText.replace(/,/g, '').trim());

        return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
    }

    // Counted as paid on the bike (owner 2026-11-27) : paid so far,
    // less the registration, less the overdue interest and the late
    // penalty. Bike price - this = still owed on the bike
    get countedOnBike(): number
    {
        if (!this.invoice)
        {
            return 0;
        }

        return Math.max(this.invoice.InvoiceTotal - this.invoice.RegistrationAmount - this.owedOnBike, 0);
    }

    // What the customer still owes after the bike is taken back
    get takeBackLeft(): number
    {
        return Math.max(this.owedOnBike - this.takeBack, 0);
    }

    // The value above what he owes : stays on his ledger in his
    // favour - the company pays it back later (owner 2026-11-27)
    get takeBackOver(): number
    {
        return Math.max(this.takeBack - this.owedOnBike, 0);
    }

    onTakeBack(value: string | number): void
    {
        this.takeBackTyped = String(value ?? '');
        this.formError = '';
        this.cdr.detectChanges();
    }

    formError = '';

    // Edit / View : the return
    saved: SalesReturn | null = null;

    get isMb(): boolean
    {
        return this.page.pageType === 'MB';
    }

    // A posted return shows the invoice as it was before the return
    get beforeReturn(): boolean
    {
        return this.isView && this.saved?.Status === 'Posted';
    }

    get agreementStatusText(): string
    {
        const status =
            this.invoice?.AgreementStatus ?? '';

        return this.beforeReturn && status === 'Active'
            ? 'Active before this return'
            : status;
    }

    get isView(): boolean
    {
        return this.mode === 'view';
    }

    get headerTitle(): string
    {
        return this.mode === 'add'
            ? this.page.fullTitle
            : `${this.mode === 'edit' ? 'Update' : 'View'} ${this.page.fullTitle}`;
    }

    get headerSubtitle(): string
    {
        if (this.saved)
        {
            return `${this.saved.ReturnNo} · ${this.saved.Status} · invoice ${this.saved.SalesInvoiceNo}`;
        }

        if (this.invoice)
        {
            return `From invoice ${this.invoice.InvoiceNo} · ${this.invoice.CustomerName}`;
        }

        return 'Find the posted invoice the goods were sold on (one invoice per return)';
    }

    // Cash / Credit / In-House EMI / Credit Card EMI
    get paymentText(): string
    {
        const i = this.invoice;

        if (!i)
        {
            return '';
        }

        return i.EmiType === 'InHouse' ? 'In-House EMI'
            : i.EmiType === 'CreditCard' ? 'Credit Card EMI'
            : i.PaymentTerm || '-';
    }

    get postOnApproval(): boolean
    {
        return this.switches?.PostOnApproval ?? false;
    }

    get noteText(): string
    {
        if (this.isView && this.saved)
        {
            const s = this.saved;

            if (s.IsTakeBack)
            {
                return s.Status === 'Posted' ? `Posted${s.PostedByName ? ' by ' + s.PostedByName : ''} : the customer's ledger is credited and the bike is in the Used Bikes stock at Tk ${this.money(s.TakeBackValue)}. The sale stays a sale. A posted return is final.`
                    : s.Status === 'Approved' ? `Approved${s.ApprovedByName ? ' by ' + s.ApprovedByName : ''} : Post credits the customer's ledger and takes the bike into the Used Bikes stock (not the regular stock).`
                    : s.Status === 'Cancelled' ? `Cancelled : ${s.CancelReason || 'no reason given'}. Nothing was posted.`
                    : `Draft by ${s.CreatedByName} : the bike goes to the Used Bikes stock. Approve it, then post it. Nothing is posted yet.`;
            }

            return s.Status === 'Posted' ? `Posted${s.PostedByName ? ' by ' + s.PostedByName : ''} : the customer's ledger is credited and the goods are back in the regular stock (cost ${this.money(s.CostAmount)}). A posted return is final.`
                : s.Status === 'Approved' ? `Approved${s.ApprovedByName ? ' by ' + s.ApprovedByName : ''} : Post credits the customer's ledger and puts the goods back into the regular stock.`
                : s.Status === 'Cancelled' ? `Cancelled : ${s.CancelReason || 'no reason given'}. Nothing was posted.`
                : `Draft by ${s.CreatedByName} : approve it, then post it. Nothing is posted yet.`;
        }

        // (to the Used Bikes stock)
        if (this.isTakeBack)
        {
            return this.saveText === 'Post Return'
                ? 'Post Return credits the customer\'s ledger with the take-back value at once and takes the bike into the Used Bikes stock (not the regular stock). The sale stays a sale.'
                : 'Saved as Draft : approve and post it from the list. Posting credits the customer\'s ledger with the take-back value and takes the bike into the Used Bikes stock (not the regular stock).';
        }

        return this.saveText === 'Post Return'
            ? 'Post Return credits the customer\'s ledger at once (no cash here : a refund is a Payment Voucher) and puts the goods back into their batches. The amounts are the invoice\'s own (discounts and VAT pro-rata).'
            : 'Saved as Draft : approve and post it from the list. Posting credits the customer\'s ledger and puts the goods back into stock.';
    }

    get saveText(): string
    {
        return this.mode === 'edit' || this.postOnApproval
            ? 'Save Draft'
            : 'Post Return';
    }


    //===========================================================
    // Helpers
    //===========================================================

    money(value: number): string
    {
        return formatMoney(Number(value) || 0);
    }

    qtyText(value: number): string
    {
        return String(Math.round((Number(value) || 0) * 100) / 100);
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

    // The page's own address (config route; not the API path since
    // the 2026-11-15 operations restructure)
    private get pageRoute(): string
    {
        return '/' + (this.page.route || this.page.apiPath);
    }

    private get listRoute(): any[]
    {
        return [this.pageRoute, 'list'];
    }

    goToList(notice: string = ''): void
    {
        void this.router.navigate(this.listRoute, notice ? { state:{ srNotice:notice } } : {});
    }


    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        const segment: string =
            (this.route.snapshot as any).url?.[0]?.path ?? 'add';

        this.mode =
            segment === 'edit'
                ? 'edit'
                : segment === 'view'
                    ? 'view'
                    : 'add';

        this.service
            .getSwitches(this.page.apiPath)
            .subscribe
            ({
                next:
                    s =>
                    {
                        this.switches = s;
                        this.cdr.detectChanges();
                    },
                error:
                    () => undefined
            });

        const id =
            this.route.snapshot.paramMap.get('id') ?? '';

        if (this.mode === 'add')
        {
            const invoice =
                this.route.snapshot.queryParamMap.get('invoice') ?? '';

            // (bikes : nothing is listed until something is searched
            // for; parts : the latest invoices are listed at once)
            if (invoice)
            {
                this.pickInvoice(invoice);
            }
            else if (!this.isMb)
            {
                this.find('');
            }

            return;
        }

        this.loadReturn(id);
    }

    ngOnDestroy(): void
    {
        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
        }
    }

    private loadReturn(publicId: string): void
    {
        this.loading = true;

        this.cdr.detectChanges();

        this.service
            .getById(this.page.apiPath, publicId)
            .subscribe
            ({
                next:
                    r =>
                    {
                        this.saved = r;

                        this.reason = r.Reason;

                        this.narration = r.Narration;

                        this.deduction = r.DeductionAmount;

                        this.deductionText = r.DeductionAmount > 0 ? String(r.DeductionAmount) : '';

                        this.deductionReason = r.DeductionReason;
                        this.takeBackTyped = r.IsTakeBack ? String(Math.round(r.TakeBackValue)) : null;
                        this.resaleBranchPicked = r.ResaleBranchId;
                        this.resaleBranchSaved = r.ResaleBranchName;
                        this.toRegularStock = this.isMb && !r.IsTakeBack;

                        if (this.mode === 'edit' && r.Status !== 'Draft')
                        {
                            this.mode = 'view';
                        }

                        // Edit and View are the add page (View : read
                        // only; owner 2026-11-26), so the invoice too
                        this.loadInvoice(r.InvoicePublicId, r);

                        return;

                        this.loading = false;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading = false;

                        this.toast.error('Load Failed', this.errorText(error, 'The return could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // Step 1 : find the invoice
    //===========================================================

    onSearch(text: string): void
    {
        this.searchText = text ?? '';

        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
        }

        this.searchTimer =
            setTimeout(() => this.find(this.searchText), 350);
    }

    find(text: string): void
    {
        // Motor bikes : nothing below 2 characters. Spare Parts /
        // Accessories : no search lists the latest invoices
        if (text.trim().length < 2 && this.isMb)
        {
            this.searching = false;

            this.invoices = [];

            this.cdr.detectChanges();

            return;
        }

        this.searching = true;

        this.cdr.detectChanges();

        this.service
            .findInvoices(this.page.apiPath, text.trim().length < 2 ? '' : text.trim())
            .subscribe
            ({
                next:
                    rows =>
                    {
                        this.searching = false;

                        this.invoices = rows;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.searching = false;

                        this.invoices = [];

                        this.toast.error('Search Failed', this.errorText(error, 'The invoices could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }

    pickInvoice(publicId: string): void
    {
        this.loadInvoice(publicId, null);
    }

    changeInvoice(): void
    {
        if (this.mode !== 'add')
        {
            return;
        }

        this.invoice = null;

        this.entries = [];

        this.formError = '';

        this.cdr.detectChanges();
    }

    private loadInvoice(publicId: string, editing: SalesReturn | null): void
    {
        this.loading = true;

        this.formError = '';

        this.cdr.detectChanges();

        this.service
            .getInvoice(this.page.apiPath, publicId, editing?.PublicId ?? '')
            .subscribe
            ({
                next:
                    invoice =>
                    {
                        this.loading = false;

                        this.invoice = invoice;

                        // Owner 2026-11-29 : a new return starts on Regular
                        // Stock whenever it is open (inside the Return
                        // Window, the bike not registered ...); only a
                        // locked one starts on Used Bikes Stock
                        if (!editing)
                        {
                            this.toRegularStock = this.isMb && !this.regularLock;
                        }

                        this.entries =
                            invoice.Lines.map
                            (
                                line =>
                                {
                                    const mine = editing?.Lines.find(x => x.SalesInvoiceLineId === line.SalesInvoiceLineId);

                                    return {
                                        line,
                                        qty:mine?.Quantity ?? 0,
                                        reason:mine?.Reason ?? ''
                                    };
                                }
                            );

                        if (!editing)
                        {
                            this.tickOnlyBike();

                            this.resetGifts();
                        }
                        else
                        {
                            this.giftBack = new Set<number>(editing.ReturnedGiftIds);
                        }

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading = false;

                        this.toast.error('Invoice', this.errorText(error, 'The invoice could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // Step 2 : quantities
    //===========================================================

    // Can still be returned on this return (edit : its own
    // quantity counts as returnable again)
    canReturn(entry: EntryLine): number
    {
        return entry.line.ReturnableQuantity;
    }

    isLocked(entry: EntryLine): boolean
    {
        return this.isView
            || !!this.invoice?.Blocked
            || !!this.blockOf(entry)
            || this.canReturn(entry) <= 0;
    }

    onQty(entry: EntryLine, value: string): void
    {
        let qty = Number(value);

        if (!Number.isFinite(qty) || qty < 0)
        {
            qty = 0;
        }

        qty = Math.round(qty * 100) / 100;

        entry.qty = Math.min(qty, this.canReturn(entry));

        this.applyReturnValue();

        this.formError = '';

        this.cdr.detectChanges();
    }

    // MB (owner 2026-11-27) : an invoice with one bike that can come
    // back has nothing to choose - it is ticked by itself. With more
    // than one the user ticks.
    private tickOnlyBike(): void
    {
        if (!this.isMb || this.isView || this.entries.some(x => x.qty > 0))
        {
            return;
        }

        const open = this.entries.filter(x => !this.isLocked(x));

        if (open.length !== 1)
        {
            return;
        }

        open[0].qty = 1;

        this.applyReturnValue();
    }

    onBike(entry: EntryLine, checked: boolean): void
    {
        entry.qty = checked && !this.isLocked(entry) ? 1 : 0;

        this.applyReturnValue();

        this.formError = '';

        this.cdr.detectChanges();
    }

    returnAll(entry: EntryLine): void
    {
        if (this.isLocked(entry))
        {
            return;
        }

        entry.qty = this.canReturn(entry);

        this.formError = '';

        this.cdr.detectChanges();
    }

    onLineReason(entry: EntryLine, value: string): void
    {
        entry.reason = value ?? '';
    }

    onReason(value: string | number): void
    {
        this.reason = String(value ?? '');

        this.formError = '';
    }

    onNarration(value: string | number): void
    {
        this.narration = String(value ?? '');
    }

    // Preview of the credit of a line (the server takes the
    // invoice line's own figures)
    lineCredit(entry: EntryLine): number
    {
        if (entry.qty <= 0)
        {
            return 0;
        }

        // View : the return's own saved figure
        if (this.isView && this.saved)
        {
            return this.saved.Lines.find(x => x.SalesInvoiceLineId === entry.line.SalesInvoiceLineId)?.LineTotal ?? 0;
        }

        return entry.qty >= entry.line.SoldQuantity - entry.line.ReturnedQuantity && entry.line.ReturnedQuantity === 0
            ? entry.line.LineTotal
            : Math.round(entry.line.NetPerUnit * entry.qty * 100) / 100;
    }

    get chosen(): EntryLine[]
    {
        return this.entries.filter(x => x.qty > 0);
    }

    get totalQty(): number
    {
        return this.chosen.reduce((sum, x) => sum + x.qty, 0);
    }

    get itemsCredit(): number
    {
        return Math.round(this.chosen.reduce((sum, x) => sum + this.lineCredit(x), 0) * 100) / 100;
    }

    get registrationRefund(): number
    {
        if (this.isView && this.saved)
        {
            return this.saved.RegistrationRefund;
        }

        // (to the Used Bikes stock : no registration in the return)
        if (this.isTakeBack)
        {
            return 0;
        }

        return this.chosen.reduce((sum, x) => sum + (this.isMb ? x.line.RegistrationRefund : 0), 0);
    }

    get totalCredit(): number
    {
        return Math.round((this.itemsCredit + this.registrationRefund) * 100) / 100;
    }

    // What the customer's ledger gets : less the deduction
    get netCredit(): number
    {
        if (this.isTakeBack)
        {
            // (nothing ticked yet : no credit; View shows the saved one)
            return this.isView || this.chosen.length > 0 ? this.takeBack : 0;
        }

        return Math.round((this.totalCredit - this.deduction) * 100) / 100;
    }

    //===========================================================
    // Take-back value (owner 2026-11-27) : what the returned goods
    // are worth to the company now. The deduction is worked out from
    // it (the return less the value) and stays editable; a typed
    // deduction gives the value back the other way.
    //===========================================================

    private valueTyped: string | null = null;

    private autoReason = '';

    get returnValueText(): string
    {
        // Owner 2026-11-29 : shown without typing - the return's own
        // amount (the sale price of the goods ticked), less the
        // deduction as soon as one is typed
        return this.valueTyped
            ?? (this.totalCredit > 0 ? (Math.round((this.totalCredit - this.deduction) * 100) / 100).toFixed(2) : '');
    }

    private get returnValue(): number | null
    {
        if (this.valueTyped === null || !this.valueTyped.trim())
        {
            return null;
        }

        const amount =
            Number(this.valueTyped.replace(/,/g, '').trim());

        return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) / 100 : null;
    }

    onReturnValue(value: string | number): void
    {
        this.valueTyped = String(value ?? '');
        this.applyReturnValue();
        this.formError = '';
        this.cdr.detectChanges();
    }

    // The deduction from the value; its reason filled while it is
    // still the one written here
    private applyReturnValue(): void
    {
        const value = this.returnValue;

        if (value === null)
        {
            return;
        }

        const deduction =
            Math.max(0, Math.round((this.totalCredit - value) * 100) / 100);

        this.deduction = deduction;
        this.deductionText = deduction > 0 ? deduction.toFixed(2) : '';

        if (!this.deductionReason.trim() || this.deductionReason === this.autoReason)
        {
            this.autoReason = deduction > 0 ? `Valued at Tk ${formatMoney(value)}` : '';
            this.deductionReason = this.autoReason;
        }
    }

    onDeduction(value: string | number): void
    {
        // (a typed deduction : the value follows it)
        this.valueTyped = null;

        this.deductionText = String(value ?? '');

        const amount =
            Number(this.deductionText.replace(/,/g, '').trim());

        this.deduction =
            Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;

        this.formError = '';

        this.cdr.detectChanges();
    }

    onDeductionReason(value: string | number): void
    {
        this.deductionReason = String(value ?? '');

        this.formError = '';
    }


    //===========================================================
    // Save
    //===========================================================

    private issue(): string
    {
        if (!this.invoice)
        {
            return 'Find and pick the invoice first.';
        }

        if (this.invoice.Blocked)
        {
            return this.invoice.Blocked;
        }

        if (this.chosen.length === 0)
        {
            return this.isMb
                ? 'Tick the bike(s) returned.'
                : 'Type the quantity returned on at least one line.';
        }

        const over =
            this.chosen.find(x => x.qty > this.canReturn(x));

        if (over)
        {
            return `${over.line.ProductName} : at most ${this.qtyText(this.canReturn(over))} can be returned.`;
        }

        if (this.reason.replace(/\s+/g, ' ').trim().length < 5)
        {
            return 'Type why the goods are returned (at least 5 characters).';
        }

        if (this.isTakeBack)
        {
            if (!(this.takeBack > 0))
            {
                return 'Type the take-back value of the bike.';
            }

            if (this.takeBack > this.itemsCredit)
            {
                return `The take-back value cannot be more than the price of the bike (Tk ${formatMoney(this.itemsCredit)}).`;
            }

            return '';
        }

        if (this.deductionText.trim() && !(Number(this.deductionText.replace(/,/g, '').trim()) >= 0))
        {
            return 'The deduction must be an amount.';
        }

        if (this.returnValue !== null && this.returnValue > this.totalCredit)
        {
            return `The value now cannot be more than the return (Tk ${formatMoney(this.totalCredit)}).`;
        }

        if (this.deduction > this.totalCredit)
        {
            return `The deduction cannot be more than the return (Tk ${formatMoney(this.totalCredit)}).`;
        }

        if (this.deduction > 0 && this.deductionReason.replace(/\s+/g, ' ').trim().length < 3)
        {
            return 'Give the reason of the deduction.';
        }

        return '';
    }

    save(): void
    {
        if (this.isView || this.progress.busy)
        {
            return;
        }

        const issue = this.issue();

        if (issue)
        {
            this.formError = issue;

            this.toast.error(this.page.title, issue);

            this.cdr.detectChanges();

            return;
        }

        const model: SaveSalesReturn =
        {
            InvoicePublicId:this.invoice!.PublicId,
            Reason:this.reason.replace(/\s+/g, ' ').trim(),
            Narration:this.narration.replace(/\s+/g, ' ').trim(),
            DeductionAmount:this.isTakeBack ? 0 : this.deduction,
            DeductionReason:!this.isTakeBack && this.deduction > 0 ? this.deductionReason.replace(/\s+/g, ' ').trim() : '',
            TakeBackValue:this.isTakeBack ? this.takeBack : 0,
            ResaleBranchId:this.isTakeBack ? this.resaleBranchId : 0,
            ToRegularStock:this.isMb && !this.isTakeBack,
            ReturnedGiftIds:
                this.chosen
                    .flatMap(x => this.giftsOf(x))
                    .filter(x => x.State === 'Given' && this.isGiftBack(x))
                    .map(x => x.BikeGiftIssueId),
            Lines:
                this.chosen.map
                (
                    x =>
                    ({
                        SalesInvoiceLineId:x.line.SalesInvoiceLineId,
                        Quantity:x.qty,
                        Reason:(x.reason ?? '').trim()
                    })
                )
        };

        const posting =
            this.mode === 'add' && !this.postOnApproval;

        const run =
            () =>
            {
                const call: Observable<SalesReturnSaved> =
                    this.mode === 'edit' && this.saved
                        ? this.service.update(this.page.apiPath, this.saved.PublicId, model)
                        : this.service.create(this.page.apiPath, model);

                this.progress
                    .run<SalesReturnSaved>(
                        posting ? 'Posting Return' : 'Saving Return',
                        posting
                            ? 'Please wait : the customer is credited and the goods go back to stock...'
                            : 'Please wait while the return is saved...',
                        posting ? 'Return posted.' : 'Return saved.',
                        call)
                    .subscribe
                    ({
                        next:
                            saved =>
                                this.goToList(
                                    saved.Status === 'Posted'
                                        ? `${saved.ReturnNo} posted : Tk ${formatMoney(saved.ReturnTotal - this.deduction)} credited to ${this.invoice?.CustomerName ?? 'the customer'}.`
                                        : `${saved.ReturnNo} saved as ${saved.Status}.`),
                        error:
                            error =>
                            {
                                this.formError = this.errorText(error, 'The return could not be saved.');

                                this.toast.error(this.page.title, this.formError);

                                this.cdr.detectChanges();
                            }
                    });
            };

        const go =
            () =>
            {
                if (!posting)
                {
                    run();

                    return;
                }

                this.confirm.open(
                    'Post Return',
                    `Post the return of ${this.qtyText(this.totalQty)} unit(s) from ${this.invoice!.InvoiceNo}? About Tk ${formatMoney(this.netCredit)} is credited to ${this.invoice!.CustomerName}'s ledger and the goods go back to stock. A posted return is final.`,
                    () => setTimeout(run),
                    'Post',
                    'Close',
                    'primary'
                );
            };

        // (a value above what he owes : the company pays the rest
        // back - asked once, so a slip of the keys does not pass)
        if (this.isTakeBack && this.takeBackOver > 0)
        {
            this.confirm.open(
                'Company Pays Back',
                `The take-back value Tk ${formatMoney(this.takeBack)} is more than what ${this.invoice!.CustomerName} still owes (Tk ${formatMoney(this.owedOnBike)}). Tk ${formatMoney(this.takeBackOver)} will stay on the customer's ledger in the customer's favour, to be paid back later. Continue?`,
                () => setTimeout(go),
                'Continue',
                'Close',
                'primary'
            );

            return;
        }

        go();
    }

    clear(): void
    {
        for (const entry of this.entries)
        {
            entry.qty = 0;

            entry.reason = '';
        }

        this.reason = '';

        this.narration = '';

        this.deduction = 0;

        this.deductionText = '';

        this.deductionReason = '';
        this.takeBackTyped = null;
        this.toRegularStock = false;
        this.valueTyped = null;
        this.autoReason = '';
        this.formError = '';

        this.cdr.detectChanges();
    }


    //===========================================================
    // View : Approve / Return to Draft / Post / Print / Edit
    //===========================================================

    edit(): void
    {
        if (!this.saved)
        {
            return;
        }

        void this.router.navigate([this.pageRoute, 'edit', this.saved.PublicId]);
    }

    print(): void
    {
        if (!this.saved)
        {
            return;
        }

        const url =
            this.router.serializeUrl(
                this.router.createUrlTree(
                    ['/print-viewer', this.page.printKey, this.saved.PublicId],
                    { queryParams:{ doc:this.page.a4DocKey } }
                )
            );

        if (!window.open(url, '_blank'))
        {
            this.toast.error('Print', 'The print tab was blocked by the browser. Allow pop-ups for this site and try again.');
        }
    }

    step(action: 'approve' | 'draft' | 'post'): void
    {
        const row = this.saved;

        if (!row || this.progress.busy)
        {
            return;
        }

        const credit = `Tk ${formatMoney(row.ReturnTotal - row.DeductionAmount)}`;

        const plan =
            action === 'approve'
                ? { title:'Approve Return', message:`Approve ${row.ReturnNo} (${row.CustomerName}, ${credit})?`, ok:'Approve', done:'Return approved.', call:() => this.service.approve(this.page.apiPath, row.PublicId) as Observable<any> }
                : action === 'draft'
                    ? { title:'Return to Draft', message:`Send ${row.ReturnNo} back to draft?`, ok:'Return to Draft', done:'Return sent back to draft.', call:() => this.service.returnToDraft(this.page.apiPath, row.PublicId) as Observable<any> }
                    : { title:'Post Return', message:`Post ${row.ReturnNo}? ${credit} is credited to ${row.CustomerName}'s ledger and the goods go back to stock. A posted return is final.`, ok:'Post', done:'Return posted.', call:() => this.service.post(this.page.apiPath, row.PublicId) as Observable<any> };

        this.confirm.open(
            plan.title,
            plan.message,
            () =>
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(plan.title, `Please wait while ${row.ReturnNo} is processed...`, plan.done, plan.call())
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        // Back to the list after every step (owner
                                        // 2026-11-26); the list shows the notice
                                        this.goToList(`${row.ReturnNo} : ${plan.done}`);
                                    },
                                error:
                                    error =>
                                        this.toast.error(`${plan.title} Failed`, this.errorText(error, 'The return could not be processed.'))
                            })),
            plan.ok,
            'Close',
            'primary'
        );
    }
}
