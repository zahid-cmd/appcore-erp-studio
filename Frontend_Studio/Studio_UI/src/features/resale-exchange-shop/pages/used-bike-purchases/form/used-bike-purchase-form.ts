//===============================================================
// Purchase - Used Bikes : the page (hand-written; owner
// 2026-11-28)
//
// Add, Edit and View are this one page. It has the structure and
// the look of the Purchase - MB page (it loads that page's
// stylesheet and uses its pof- / pur- classes) :
//
//   Row 1 : Purchase Information (Invoice No, Date, Customer)
//           | Narration
//   Row 2 : Add Bike (brand, model, color -> product name,
//           chassis, engine, price, registration no / date and
//           meter reading (optional), the papers received)
//           | Purchase Summary (the bikes added, the total)
//
//   Customer : the seller is a Customer profile; + opens Customer
//              Profiles (Inbound) and comes back with the
//              customer picked
//   Payment  : none here. The amount goes on the customer's own
//              ledger; a Payment Voucher pays it later
//   Invoice  : RSPI-..., taken when the draft is saved
//   Post     : on the View page (owner : not a list row action).
//              The bikes come into the Used Bikes stock.
//
// Whole taka, no VAT. View is the same page, read only.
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
    SaveUsedBikePurchase,
    USED_BIKE_PURCHASE_PAPERS,
    UsedBikePurchaseLine,
    UsedBikePurchaseRow,
    UsedBikePurchaseSeller
}
from '../../../models/used-bike-purchases.model';

import
{
    UsedBikePurchasesService
}
from '../../../services/used-bike-purchases.service';

import
{
    openResalePurchaseInvoicePrint
}
from '../../../print/resale-purchase-invoice.print';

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
    amountInWords
}
from '../../../../../shared/components/accounting/accounting.models';

import
{
    AuthenticationStorageService
}
from '../../../../../core/authentication/authentication-storage.service';



type Mode =
    'add' | 'edit' | 'view';

// The text boxes of the Add Bike card
type BoxField =
    'brand' | 'model' | 'color' | 'chassisNo' | 'engineNo' | 'priceText' | 'registrationNo' | 'meterText';

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The most bikes on one invoice (the server's rule)
const MAX_LINES = 50;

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

const oneLine =
    (value: string): string =>
        String(value ?? '').replace(/\s+/g, ' ').trim();

// Free text : the first letter capital (owner 2026-11-27)
const sentence =
    (value: string): string =>
        value.replace(/^(\s*)([a-z])/, (_all, space: string, letter: string) => space + letter.toUpperCase());


@Component(
{
    selector:'used-bike-purchase-form',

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
        SearchDropdownComponent,
        DatepickerComponent,
        TextareaComponent
    ],

    templateUrl:'./used-bike-purchase-form.html',

    // The look of the Purchase - MB page : its own stylesheet
    styleUrls:
    [
        '../../../../procurement/shared/purchase/form/purchase-form.css',
        './used-bike-purchase-form.css'
    ]
})
export class UsedBikePurchaseForm
    implements OnInit
{
    private readonly service =
        inject(UsedBikePurchasesService);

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

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    readonly paperList =
        USED_BIKE_PURCHASE_PAPERS;

    mode: Mode = 'add';

    purchaseId = 0;

    loading = true;

    loadFailed = '';

    // The purchase being edited or viewed (null : a new purchase)
    purchase: UsedBikePurchaseRow | null = null;

    sellers: UsedBikePurchaseSeller[] = [];

    sellerItems: { value:number; label:string }[] = [];

    today = '';

    //===========================================================
    // What is typed
    //===========================================================

    purchaseDate: Date = new Date();

    maxDate: Date = new Date();

    customerId: number | null = null;

    narration = '';

    // The bikes of the purchase (Purchase Summary)
    lines: UsedBikePurchaseLine[] = [];

    // The Add Bike card
    brand = '';

    model = '';

    color = '';

    chassisNo = '';

    engineNo = '';

    priceText = '';

    registrationNo = '';

    registrationDate: Date | null = null;

    meterText = '';

    papers: string[] = [];

    // The line being edited (null : a new bike)
    editingIndex: number | null = null;

    lineError = '';

    // Ribbon
    branchName = '';

    financialYearText = 'Not set';

    periodError = '';

    // The next invoice number (RSPI-..., a preview : it is taken
    // when the purchase is saved)
    nextNo = '';

    // The working branch of the page (core business rule) and why
    // it cannot buy ('' = it can)
    branchId = 0;

    blockMessage = '';

    formError = '';

    hasChanges = false;

    //===========================================================
    // Helpers
    //===========================================================

    get isView(): boolean
    {
        return this.mode === 'view';
    }

    get ready(): boolean
    {
        return !this.loading && !this.loadFailed;
    }

    get isEditingLine(): boolean
    {
        return this.editingIndex !== null && !this.isView;
    }

    get headerTitle(): string
    {
        return this.mode === 'edit'
            ? 'Edit Purchase - Used Bikes'
            : this.mode === 'view'
                ? 'View Purchase - Used Bikes'
                : 'Purchase - Used Bikes';
    }

    get statusClass(): string
    {
        return this.purchase?.Status === 'Posted'
            ? 'pof-status pof-status-posted'
            : this.purchase?.Status === 'Cancelled'
                ? 'pof-status pof-status-cancelled'
                : 'pof-status pof-status-draft';
    }

    // Brand + Model + Color
    get boxName(): string
    {
        return [this.brand, this.model, this.color]
            .map(oneLine)
            .filter(x => !!x)
            .join(' ');
    }

    get total(): number
    {
        return this.lines.reduce((sum, x) => sum + (Number(x.PurchasePrice) || 0), 0);
    }

    get totalInWords(): string
    {
        return this.total > 0
            ? amountInWords(this.total)
            : 'Zero';
    }

    money(value: number | null): string
    {
        return taka(Number(value) || 0);
    }

    dateText(value: string): string
    {
        if (!/^\d{4}-\d{2}-\d{2}/.test(value || ''))
        {
            return value ? value : '-';
        }

        return `${value.substring(8, 10)}-${MONTHS[Number(value.substring(5, 7)) - 1]}-${value.substring(0, 4)}`;
    }

    papersText(line: UsedBikePurchaseLine): string
    {
        const names =
            this.paperList
                .filter(x => line.Papers.includes(x.code))
                .map(x => x.label);

        return names.length > 0
            ? names.join(', ')
            : 'No paper received';
    }

    hasPaper(code: string): boolean
    {
        return this.papers.includes(code);
    }

    private wholeOf(textValue: string): number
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

    //===========================================================
    // Load
    //===========================================================

    ngOnInit(): void
    {
        const path =
            this.route.snapshot.routeConfig?.path ?? 'add';

        this.mode =
            path.startsWith('edit') ? 'edit' : path.startsWith('view') ? 'view' : 'add';

        this.purchaseId =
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

                        this.sellers = page.Sellers;

                        this.sellerItems =
                            page.Sellers.map
                            (
                                x =>
                                ({
                                    value:x.CustomerId,
                                    label:[x.CustomerName, x.Phone, x.CustomerCode].filter(v => !!v).join(' · ')
                                })
                            );

                        this.today = page.Today;
                        this.branchId = page.BranchId;
                        this.branchName = page.BranchName;
                        this.blockMessage = page.BlockMessage;

                        this.maxDate = dateOf(this.today);

                        if (this.mode === 'add')
                        {
                            this.purchaseDate = dateOf(this.today);
                            this.loadPeriod();
                            this.pickReturnedCustomer();
                        }
                        else
                        {
                            const row =
                                page.Purchases.find(x => x.UsedBikePurchaseId === this.purchaseId) ?? null;

                            if (!row)
                            {
                                this.loadFailed = 'The purchase was not found.';
                            }
                            else
                            {
                                // A posted purchase is final : shown, not edited
                                if (this.mode === 'edit' && row.Status !== 'Draft')
                                {
                                    this.mode = 'view';
                                }

                                this.fill(row);
                            }
                        }

                        this.cdr.detectChanges();
                    },

                error:
                    error =>
                    {
                        this.loading = false;
                        this.loadFailed = this.errorText(error, 'The purchase could not be loaded.');
                        this.cdr.detectChanges();
                    }
            });
    }

    private fill(row: UsedBikePurchaseRow): void
    {
        this.purchase = row;

        this.purchaseDate = dateOf(row.PurchaseDate || this.today);
        this.customerId = row.CustomerId;
        this.narration = row.Narration ?? '';

        this.lines =
            (row.Lines ?? []).map(x => ({ ...x, Papers:[...x.Papers] }));

        // (the seller of a saved purchase may be inactive today :
        // still shown)
        if (!this.sellerItems.some(x => x.value === row.CustomerId))
        {
            this.sellerItems =
            [
                {
                    value:row.CustomerId,
                    label:[row.CustomerName, row.CustomerPhone, row.CustomerCode].filter(v => !!v).join(' · ')
                },
                ...this.sellerItems
            ];
        }

        this.clearBox();

        // View : the first bike is shown in the Bike card
        if (this.isView && this.lines.length > 0)
        {
            this.showLine(0);
        }

        this.formError = '';
        this.hasChanges = false;

        this.loadPeriod();
    }

    // Ribbon : the branch and the financial year of the purchase
    // date, and the next invoice number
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

        this.lookup
            .getNextVoucherNo('RSPI', branchId, isoOf(this.purchaseDate))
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
    // Purchase Information, Narration
    //===========================================================

    onDate(value: Date): void
    {
        if (this.isView)
        {
            return;
        }

        this.purchaseDate = value ?? this.purchaseDate;
        this.formError = '';
        this.hasChanges = true;

        this.loadPeriod();
    }

    onSeller(value: any): void
    {
        if (this.isView)
        {
            return;
        }

        this.customerId = Number(value) || null;
        this.formError = '';
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    onNarration(value: string): void
    {
        if (this.isView)
        {
            return;
        }

        this.narration = sentence(String(value ?? ''));
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    //-----------------------------------------------------------
    // New customer : Customer Profiles opens (Inbound) with a
    // returnUrl; after saving it comes back with ?customerPhone=
    // and the customer is picked
    //-----------------------------------------------------------

    openNewCustomer(): void
    {
        if (this.isView)
        {
            return;
        }

        const go =
            (): void =>
            {
                void this.router.navigate(
                    ['/settings/client-settings/customer-profiles/add'],
                    {
                        queryParams:
                        {
                            type:'Inbound',
                            returnUrl:this.router.url.split('?')[0],
                            category:'Individual'
                        }
                    });
            };

        // (what is typed here is not kept while the customer is added)
        if (this.lines.length > 0 || this.boxTouched)
        {
            this.confirm.open(
                'New Customer',
                'Customer Profiles opens now. The bikes typed on this page are not kept : save the purchase first if you need them. Go on?',
                go,
                'Go On',
                'Close',
                'primary' as any
            );

            return;
        }

        go();
    }

    // Picks the customer just saved, then removes ?customerPhone=
    // from the address bar
    private pickReturnedCustomer(): void
    {
        const phone =
            String(this.route.snapshot.queryParamMap.get('customerPhone') ?? '').trim();

        // Opened from the Exchange box of a Sales Invoice - MB
        // ("Buy the old bike", 2026-11-29) : ?customerId=
        const id =
            Number(this.route.snapshot.queryParamMap.get('customerId') ?? 0) || 0;

        if (!phone && !id)
        {
            return;
        }

        void this.router.navigate(
            [],
            {
                relativeTo:this.route,
                queryParams:{ customerPhone:null, customerId:null },
                queryParamsHandling:'merge',
                replaceUrl:true
            });

        const found =
            (id ? this.sellers.find(x => x.CustomerId === id) : undefined)
            ?? (phone ? this.sellers.find(x => x.Phone === phone) : undefined);

        if (found)
        {
            this.customerId = found.CustomerId;
            this.hasChanges = true;
        }
    }

    //===========================================================
    // Add Bike
    //===========================================================

    private get boxTouched(): boolean
    {
        return !!(
            this.brand || this.model || this.color || this.chassisNo || this.engineNo
            || this.priceText || this.registrationNo || this.registrationDate || this.meterText
            || this.papers.length > 0);
    }

    onBox(field: BoxField, value: string | number): void
    {
        if (this.isView)
        {
            return;
        }

        let textValue = String(value ?? '');

        // (digits only : whole taka, whole km)
        if (field === 'priceText' || field === 'meterText')
        {
            textValue = textValue.replace(/[^\d]/g, '');
        }

        this[field] = textValue;
        this.lineError = '';
        this.cdr.detectChanges();
    }

    onRegistrationDate(value: Date | null): void
    {
        if (this.isView)
        {
            return;
        }

        this.registrationDate = value ?? null;
        this.lineError = '';
        this.cdr.detectChanges();
    }

    togglePaper(code: string): void
    {
        if (this.isView)
        {
            return;
        }

        this.papers =
            this.papers.includes(code)
                ? this.papers.filter(x => x !== code)
                : [...this.papers, code];

        this.cdr.detectChanges();
    }

    private clearBox(): void
    {
        this.brand = '';
        this.model = '';
        this.color = '';
        this.chassisNo = '';
        this.engineNo = '';
        this.priceText = '';
        this.registrationNo = '';
        this.registrationDate = null;
        this.meterText = '';
        this.papers = [];
        this.editingIndex = null;
        this.lineError = '';
    }

    // A line -> the card (Edit : to change it; View : to look at it)
    private showLine(index: number): void
    {
        const line = this.lines[index];

        if (!line)
        {
            return;
        }

        this.brand = line.Brand;
        this.model = line.Model;
        this.color = line.Color;
        this.chassisNo = line.ChassisNo;
        this.engineNo = line.EngineNo;
        this.priceText = line.PurchasePrice > 0 ? String(Math.round(line.PurchasePrice)) : '';
        this.registrationNo = line.RegistrationNo;
        this.registrationDate = line.RegistrationDate ? dateOf(line.RegistrationDate) : null;
        this.meterText = line.MeterReading === null ? '' : String(line.MeterReading);
        this.papers = [...line.Papers];
        this.editingIndex = index;
        this.lineError = '';
    }

    startEdit(index: number): void
    {
        this.showLine(index);
        this.cdr.detectChanges();
    }

    cancelEdit(): void
    {
        this.clearBox();
        this.cdr.detectChanges();
    }

    // What stops the bike in the card ('' = nothing)
    private boxIssue(): string
    {
        const chassis = oneLine(this.chassisNo).toUpperCase();

        if (!oneLine(this.brand))
        {
            return 'Type the brand.';
        }

        if (!oneLine(this.model))
        {
            return 'Type the model.';
        }

        if (!oneLine(this.color))
        {
            return 'Type the color.';
        }

        if (!chassis)
        {
            return 'Type the chassis no.';
        }

        if (!oneLine(this.engineNo))
        {
            return 'Type the engine / motor no.';
        }

        if (this.wholeOf(this.priceText) <= 0)
        {
            return 'Type the purchase price.';
        }

        if (this.lines.some((x, i) => i !== this.editingIndex && x.ChassisNo.toUpperCase() === chassis))
        {
            return `Chassis ${chassis} is already on this purchase.`;
        }

        if (this.editingIndex === null && this.lines.length >= MAX_LINES)
        {
            return `One purchase takes up to ${MAX_LINES} bikes.`;
        }

        return '';
    }

    // Add : the bike of the card goes to the Purchase Summary
    // (Update : the changes go on the line being edited)
    addLine(): void
    {
        if (this.isView)
        {
            return;
        }

        this.lineError = this.boxIssue();

        if (this.lineError)
        {
            this.toast.error('Add Bike', this.lineError);
            this.cdr.detectChanges();
            return;
        }

        const line: UsedBikePurchaseLine =
        {
            Brand:oneLine(this.brand),
            Model:oneLine(this.model),
            Color:oneLine(this.color),
            ProductName:this.boxName,
            ChassisNo:oneLine(this.chassisNo).toUpperCase(),
            EngineNo:oneLine(this.engineNo).toUpperCase(),
            RegistrationNo:oneLine(this.registrationNo).toUpperCase(),
            RegistrationDate:this.registrationDate ? isoOf(this.registrationDate) : '',
            MeterReading:this.meterText === '' ? null : Number(this.meterText) || 0,
            PurchasePrice:this.wholeOf(this.priceText),
            Papers:this.paperList.map(x => x.code).filter(code => this.papers.includes(code)),
            UsedBikeId:null
        };

        this.lines =
            this.editingIndex === null
                ? [...this.lines, line]
                : this.lines.map((x, i) => i === this.editingIndex ? line : x);

        this.clearBox();

        this.formError = '';
        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    removeLine(index: number): void
    {
        if (this.isView || this.editingIndex === index)
        {
            return;
        }

        this.lines = this.lines.filter((_x, i) => i !== index);

        // (the line being edited moved up one place)
        if (this.editingIndex !== null && this.editingIndex > index)
        {
            this.editingIndex--;
        }

        this.hasChanges = true;
        this.cdr.detectChanges();
    }

    //===========================================================
    // Clear, Save, Edit, Post, Print
    //===========================================================

    clear(): void
    {
        if (this.isView || this.progress.busy)
        {
            return;
        }

        const reset =
            (): void =>
            {
                if (this.purchase)
                {
                    // Edit : back to what is saved
                    this.fill(this.purchase);
                }
                else
                {
                    this.purchaseDate = dateOf(this.today);
                    this.customerId = null;
                    this.narration = '';
                    this.lines = [];
                    this.clearBox();
                    this.formError = '';
                    this.hasChanges = false;
                    this.loadPeriod();
                }

                this.cdr.detectChanges();
            };

        if (!this.hasChanges && !this.boxTouched)
        {
            reset();
            return;
        }

        this.confirm.open(
            'Clear',
            this.purchase
                ? 'Put the page back to the saved draft? What you changed is lost.'
                : 'Clear the page and start again? What you typed is lost.',
            reset,
            'Clear',
            'Close',
            'danger' as any
        );
    }

    // What stops the save ('' = nothing)
    private check(): string
    {
        if (this.blockMessage)
        {
            return this.blockMessage;
        }

        if (this.periodError)
        {
            return this.periodError;
        }

        if (!this.customerId)
        {
            return 'Choose the customer the bikes are bought from.';
        }

        if (this.lines.length === 0)
        {
            return this.boxTouched
                ? 'Press Add to put the bike on the purchase.'
                : 'Add at least one bike.';
        }

        if (this.isEditingLine)
        {
            return 'A bike is being edited : press Update (or cancel the edit) first.';
        }

        if (this.boxTouched)
        {
            return 'A bike is typed but not added : press Add, or clear the Add Bike box.';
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

        if (this.formError)
        {
            this.toast.error('Purchase - Used Bikes', this.formError);
            this.cdr.detectChanges();
            return;
        }

        const model: SaveUsedBikePurchase =
        {
            PurchaseDate:isoOf(this.purchaseDate),
            CustomerId:this.customerId ?? 0,
            Narration:oneLine(this.narration),
            Lines:this.lines
        };

        const call: Observable<any> =
            this.mode === 'edit'
                ? this.service.update(this.purchaseId, model)
                : this.service.create(model);

        const count =
            `${this.lines.length} ${this.lines.length === 1 ? 'bike' : 'bikes'}`;

        this.progress
            .run<any>(
                'Saving Purchase',
                `Please wait while the purchase of ${count} is saved...`,
                'Purchase saved as a draft.',
                call as any)
            .subscribe
            ({
                next:
                    () => this.goToList(`Purchase of ${count} : saved as a draft. Open it (View) and post it to finish the purchase.`),

                error:
                    error =>
                    {
                        this.formError = this.errorText(error, 'The purchase could not be saved.');
                        this.cdr.detectChanges();
                    }
            });
    }

    edit(): void
    {
        void this.router.navigate(['../../edit', this.purchaseId], { relativeTo:this.route });
    }

    // View : command 3 is Post on a draft, Print on a posted purchase
    viewCommand(): void
    {
        if (this.purchase?.Status === 'Posted')
        {
            this.printInvoice();
        }
        else
        {
            this.postPurchase();
        }
    }

    // View : post the draft
    postPurchase(): void
    {
        const row = this.purchase;

        if (!row || row.Status !== 'Draft' || this.progress.busy)
        {
            return;
        }

        const count =
            `${row.BikeCount} ${row.BikeCount === 1 ? 'bike' : 'bikes'}`;

        this.confirm.open(
            'Post Purchase',
            `Post ${row.PurchaseNo} : ${count} from ${row.CustomerName} for Tk ${taka(row.TotalAmount)}? The amount goes on the customer's ledger (pay it later by a Payment Voucher) and the ${row.BikeCount === 1 ? 'bike comes' : 'bikes come'} into the Used Bikes stock. A posted purchase is final.`,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                'Posting Purchase',
                                `Please wait while ${row.PurchaseNo} is processed...`,
                                'Purchase posted.',
                                this.service.post(row.UsedBikePurchaseId) as any)
                            .subscribe
                            ({
                                next:
                                    () => this.goToList(`${row.PurchaseNo} : purchase posted. ${count} in the Used Bikes stock.`),

                                error:
                                    error =>
                                        this.toast.error('Post Purchase Failed', this.errorText(error, 'The purchase could not be posted.'))
                            }));
            },
            'Post',
            'Close',
            'primary' as any
        );
    }

    //===========================================================
    // View : Cancel of a posted purchase (owner 2026-11-28). The
    // reason is asked on a pop-up; the server refuses when a bike
    // is sold, has make-ready cost, or the purchase is used as
    // exchange value.
    //===========================================================

    cancelOpen = false;

    cancelReason = '';

    openCancel(): void
    {
        if (!this.purchase || this.purchase.Status !== 'Posted' || this.progress.busy)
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
        this.cancelReason = sentence(String(value ?? ''));
    }

    confirmCancel(): void
    {
        const row = this.purchase;

        const reason = oneLine(this.cancelReason);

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
                        'Cancelling Purchase',
                        `Please wait while ${row.PurchaseNo} is cancelled...`,
                        'Purchase cancelled.',
                        this.service.cancel(row.UsedBikePurchaseId, reason) as any)
                    .subscribe
                    ({
                        next:
                            () => this.goToList(`${row.PurchaseNo} : purchase cancelled. ${row.BikeCount === 1 ? 'The bike is' : 'The bikes are'} out of the Used Bikes stock.`),

                        error:
                            error =>
                                this.toast.error('Cancel Purchase Failed', this.errorText(error, 'The purchase could not be cancelled.'))
                    }));
    }

    // View : the Purchase Invoice of a posted purchase (Print
    // Engine, a new tab)
    printInvoice(): void
    {
        if (!this.purchase || this.purchase.Status !== 'Posted')
        {
            return;
        }

        const blocked =
            openResalePurchaseInvoicePrint(this.router, this.purchase.UsedBikePurchaseId);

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
                state:notice ? { ubpNotice:notice } : {}
            });
    }
}
