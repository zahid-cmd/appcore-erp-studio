//===============================================================
// Purchase Returns - MB / SP / AC : form (shared; each page gives
// its config with purchaseReturnProviders; owner 2026-12-07)
//
// Add  : find ONE posted purchase of the login branch, then type
//        what goes back on each line (MB : tick the chassis).
//        Saved as Draft.
// Edit : a draft.
// View : Approve / To Draft / Post / Cancel on the command center.
//
// Only what is on hand in the purchase's branch can be returned
// (goods still in transit : cancel the purchase instead). The
// figures shown before saving are an estimate; the API works them
// out from the batch (whole taka).
//===============================================================


//===============================================================
// Imports
//===============================================================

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
    PURCHASE_RETURN_PAGE
}
from '../purchase-return.config';

import
{
    PurchaseReturn,
    PurchaseReturnSource,
    PurchaseReturnSourceDetail,
    PurchaseReturnSourceLine,
    PurchaseReturnSwitches,
    PurchaseReturnUnit,
    SavePurchaseReturn,
    prDateText,
    prFromIso,
    prToIso
}
from '../purchase-return.model';

import
{
    PurchaseReturnService
}
from '../purchase-return.service';

import
{
    PageHeaderComponent
}
from '../../../../../shared/components/layout/page-header/page-header';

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
    OrbitLoaderComponent
}
from '../../../../../shared/components/utilities/orbit-loader/orbit-loader';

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
    TextboxComponent
}
from '../../../../../shared/components/controls/textbox/textbox';

import
{
    DatepickerComponent
}
from '../../../../../shared/components/controls/datepicker/datepicker';

import
{
    formatMoney
}
from '../../../../../shared/components/accounting/accounting.models';


//===============================================================
// One purchase line on the form
//===============================================================

interface Entry
{
    line:PurchaseReturnSourceLine;

    // What goes back (MB : the number of bikes ticked)
    qty:number;

    // MB : the bikes ticked
    unitIds:number[];

    note:string;
}


@Component(
{
    selector:'purchase-return-form',

    standalone:true,

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        SearchBoxComponent,
        CommandCenterComponent,
        OrbitLoaderComponent,
        ConfirmDialogComponent,
        ProgressDialogComponent,
        ToastComponent,
        TextboxComponent,
        DatepickerComponent
    ],

    templateUrl:'./purchase-return-form.html',

    styleUrl:'./purchase-return-form.css'
})

export class PurchaseReturnForm
    implements OnInit, OnDestroy
{
    readonly page =
        inject(PURCHASE_RETURN_PAGE);

    private readonly service =
        inject(PurchaseReturnService);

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


    mode: 'add' | 'edit' | 'view' = 'add';

    loading = false;

    switches: PurchaseReturnSwitches | null = null;

    // The saved return (edit / view)
    saved: PurchaseReturn | null = null;

    // The purchase returned from (add / edit)
    purchase: PurchaseReturnSourceDetail | null = null;

    entries: Entry[] = [];

    // Finder
    searchText = '';

    searching = false;

    purchases: PurchaseReturnSource[] = [];

    private searchTimer: any = null;

    private searchRun = 0;

    // Header fields
    returnDate: Date | null = null;

    reason = '';

    creditNoteNo = '';

    creditNoteDate: Date | null = null;

    formError = '';


    //===========================================================
    // Texts
    //===========================================================

    get isMb(): boolean
    {
        return this.page.pageType === 'MB';
    }

    get isView(): boolean
    {
        return this.mode === 'view';
    }

    get headerTitle(): string
    {
        return this.mode === 'add'
            ? `Add ${this.page.fullTitle}`
            : `${this.isView ? 'View' : 'Edit'} ${this.page.fullTitle}`;
    }

    get headerSubtitle(): string
    {
        if (this.saved)
        {
            return `${this.saved.ReturnNo} · ${this.saved.SupplierName}`;
        }

        return 'One posted purchase per return : the supplier\'s due comes down, the stock goes out';
    }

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
        return prDateText(value);
    }

    private errorText(error: unknown, fallback: string): string
    {
        const e = error as HttpErrorResponse;

        return e?.error?.message
            || (typeof e?.error === 'string' ? e.error : '')
            || fallback;
    }

    private get parent(): ActivatedRoute
    {
        return this.route.parent ?? this.route;
    }

    get minReturnDate(): Date | null
    {
        return prFromIso(this.purchase?.PurchaseDate ?? this.saved?.PurchaseDate ?? '');
    }

    get today(): Date
    {
        return prFromIso(this.switches?.Today ?? '') ?? new Date();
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

                        if (this.mode === 'add' && !this.returnDate)
                        {
                            this.returnDate = prFromIso(s.Today) ?? new Date();
                        }

                        this.cdr.detectChanges();
                    },
                error:
                    () => undefined
            });

        const id =
            this.route.snapshot.paramMap.get('id') ?? '';

        if (this.mode === 'add')
        {
            this.returnDate = new Date();

            const purchase =
                this.route.snapshot.queryParamMap.get('purchase') ?? '';

            if (purchase)
            {
                this.pickPurchase(purchase);
            }
            else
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
                    row =>
                    {
                        this.saved = row;

                        this.returnDate = prFromIso(row.ReturnDate);
                        this.reason = row.Reason;
                        this.creditNoteNo = row.CreditNoteNo;
                        this.creditNoteDate = prFromIso(row.CreditNoteDate);

                        // A return that is not a draft opens as a view
                        if (this.mode === 'edit' && row.Status !== 'Draft')
                        {
                            this.mode = 'view';
                        }

                        if (this.mode === 'edit')
                        {
                            this.loadPurchase(row.PurchasePublicId, row);

                            return;
                        }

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
    // Find the purchase
    //===========================================================

    onSearch(value: string): void
    {
        this.searchText = value ?? '';

        if (this.searchTimer)
        {
            clearTimeout(this.searchTimer);
        }

        this.searchTimer =
            setTimeout(() => this.find(this.searchText.trim()), 350);
    }

    private find(text: string): void
    {
        const run = ++this.searchRun;

        this.searching = true;

        this.cdr.detectChanges();

        this.service
            .findPurchases(this.page.apiPath, text)
            .subscribe
            ({
                next:
                    rows =>
                    {
                        if (run !== this.searchRun)
                        {
                            return;
                        }

                        this.searching = false;

                        this.purchases = rows;

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        if (run !== this.searchRun)
                        {
                            return;
                        }

                        this.searching = false;

                        this.purchases = [];

                        this.toast.error('Search Failed', this.errorText(error, 'The purchases could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }

    // The card : "Mushak || Invoice"; when only one of the two
    // exists it shows alone, without the bars (owner 2026-12-07)
    docText(row: PurchaseReturnSource): string
    {
        return [row.MushakNo, row.SupplierInvoiceNo]
            .map(x => (x ?? '').trim())
            .filter(x => !!x)
            .join(' || ')
            || '-';
    }

    docLabel(row: PurchaseReturnSource): string
    {
        const mushak = !!(row.MushakNo ?? '').trim();

        const invoice = !!(row.SupplierInvoiceNo ?? '').trim();

        return mushak && invoice
            ? 'Mushak No || Invoice No'
            : invoice
                ? 'Invoice No'
                : 'Mushak No';
    }

    pickPurchase(publicId: string): void
    {
        this.loadPurchase(publicId, null);
    }

    private loadPurchase(publicId: string, draft: PurchaseReturn | null): void
    {
        this.loading = true;

        this.formError = '';

        this.cdr.detectChanges();

        this.service
            .getPurchase(this.page.apiPath, publicId, draft?.PublicId ?? '')
            .subscribe
            ({
                next:
                    detail =>
                    {
                        this.loading = false;

                        this.purchase = detail;

                        this.entries =
                            detail.Lines.map
                            (
                                line =>
                                {
                                    const old =
                                        draft?.Lines.find(x => x.PurchaseLineId === line.PurchaseLineId);

                                    const unitIds =
                                        (old?.UnitIds ?? [])
                                            .filter(id => line.Units.some(u => u.MotorBikeUnitId === id && u.Returnable));

                                    return {
                                        line,
                                        qty:this.isMb ? unitIds.length : Math.min(old?.Quantity ?? 0, line.Returnable),
                                        unitIds,
                                        note:old?.ShortNotes ?? ''
                                    };
                                }
                            );

                        // The return cannot be dated before the purchase
                        const min = prFromIso(detail.PurchaseDate);

                        if (min && this.returnDate && this.returnDate < min)
                        {
                            this.returnDate = min;
                        }

                        this.cdr.detectChanges();
                    },
                error:
                    error =>
                    {
                        this.loading = false;

                        this.toast.error('Load Failed', this.errorText(error, 'The purchase could not be loaded.'));

                        this.cdr.detectChanges();
                    }
            });
    }

    changePurchase(): void
    {
        this.purchase = null;
        this.entries = [];
        this.formError = '';

        this.find(this.searchText.trim());
    }


    //===========================================================
    // Quantities
    //===========================================================

    isLocked(entry: Entry): boolean
    {
        return entry.line.Returnable <= 0;
    }

    onQty(entry: Entry, raw: string): void
    {
        let value = Number(raw);

        if (!isFinite(value) || value < 0)
        {
            value = 0;
        }

        value = Math.round(value * 100) / 100;

        if (value > entry.line.Returnable)
        {
            value = entry.line.Returnable;

            this.toast.warning('Return Quantity', `Only ${this.qtyText(entry.line.Returnable)} of ${entry.line.ProductName} can be returned.`);
        }

        entry.qty = value;

        this.formError = '';

        this.cdr.detectChanges();
    }

    returnAll(entry: Entry): void
    {
        entry.qty = entry.line.Returnable;

        this.formError = '';

        this.cdr.detectChanges();
    }

    // The - / + buttons beside the quantity
    bump(entry: Entry, delta: number): void
    {
        if (this.isLocked(entry))
        {
            return;
        }

        const value =
            Math.max(0, Math.min(entry.line.Returnable, Math.round((entry.qty + delta) * 100) / 100));

        entry.qty = value;

        this.formError = '';

        this.cdr.detectChanges();
    }

    // The bar under a line : part of the purchased quantity
    pct(part: number, whole: number): number
    {
        return whole > 0
            ? Math.max(0, Math.min(100, Math.round(part / whole * 1000) / 10))
            : 0;
    }

    // The purchase at the top (add / edit : the picked purchase;
    // view : the return's own snapshot)
    get head():
        { supplier:string; purchaseNo:string; date:string; invoice:string; mushak:string; branch:string }
    {
        const p = this.purchase;

        const s = this.saved;

        return {
            supplier:p?.SupplierName ?? s?.SupplierName ?? '',
            purchaseNo:p?.PurchaseNo ?? s?.PurchaseNo ?? '',
            date:p?.PurchaseDate ?? s?.PurchaseDate ?? '',
            invoice:p?.SupplierInvoiceNo ?? s?.SupplierInvoiceNo ?? '',
            mushak:p?.MushakNo ?? s?.MushakNo ?? '',
            branch:p?.BranchName ?? s?.BranchName ?? ''
        };
    }

    get supplierInitial(): string
    {
        return (this.head.supplier.trim().charAt(0) || 'S').toUpperCase();
    }

    get pickedLines(): number
    {
        return this.entries.filter(x => x.qty > 0).length;
    }

    isTicked(entry: Entry, unit: PurchaseReturnUnit): boolean
    {
        return entry.unitIds.includes(unit.MotorBikeUnitId);
    }

    onUnit(entry: Entry, unit: PurchaseReturnUnit, on: boolean): void
    {
        entry.unitIds =
            on
                ? [...entry.unitIds.filter(x => x !== unit.MotorBikeUnitId), unit.MotorBikeUnitId]
                : entry.unitIds.filter(x => x !== unit.MotorBikeUnitId);

        entry.qty = entry.unitIds.length;

        this.formError = '';

        this.cdr.detectChanges();
    }

    onNote(entry: Entry, value: string): void
    {
        entry.note = String(value ?? '');
    }

    // Estimates (the API works the figures out from the batch)
    lineCost(entry: Entry): number
    {
        return Math.round(entry.qty * entry.line.UnitCost);
    }

    lineVat(entry: Entry): number
    {
        return Math.round(entry.qty * entry.line.VatPerUnit * 100) / 100;
    }

    lineTotal(entry: Entry): number
    {
        return this.lineCost(entry) + this.lineVat(entry);
    }

    get totalQty(): number
    {
        return this.saved && this.isView
            ? this.saved.TotalQuantity
            : this.entries.reduce((sum, x) => sum + x.qty, 0);
    }

    get totalCost(): number
    {
        return this.saved && this.isView
            ? this.saved.TotalCost
            : this.entries.reduce((sum, x) => sum + this.lineCost(x), 0);
    }

    get totalVat(): number
    {
        return this.saved && this.isView
            ? this.saved.TotalVat
            : this.entries.reduce((sum, x) => sum + this.lineVat(x), 0);
    }

    get totalAmount(): number
    {
        return this.saved && this.isView
            ? this.saved.TotalAmount
            : this.totalCost + this.totalVat;
    }

    get noteText(): string
    {
        if (this.isView)
        {
            return this.saved?.Status === 'Posted'
                ? `Posted${this.saved.VoucherNo ? ' : journal ' + this.saved.VoucherNo : ''}. The supplier's due came down by Tk ${this.money(this.saved.TotalAmount)}; a refund from the supplier is a Receipt Voucher at Head Office.`
                : this.saved?.Status === 'Cancelled'
                    ? `Cancelled : ${this.saved.CancelReason || '-'}`
                    : 'Nothing is posted yet. Posting takes the stock out and reduces the supplier\'s due.';
        }

        return 'The figures are worked out again from the stock batch on saving (whole taka). Only stock on hand in this branch can be returned.';
    }


    //===========================================================
    // Header fields
    //===========================================================

    onReturnDate(value: Date): void
    {
        if (value)
        {
            this.returnDate = value;
            this.formError = '';
        }
    }

    onReason(value: string | number): void
    {
        this.reason = String(value ?? '');
        this.formError = '';
    }

    onCreditNoteNo(value: string | number): void
    {
        this.creditNoteNo = String(value ?? '');
    }

    onCreditNoteDate(value: Date | null): void
    {
        this.creditNoteDate = value ?? null;
    }


    //===========================================================
    // Save (a draft)
    //===========================================================

    save(): void
    {
        if (this.progress.busy || !this.purchase)
        {
            return;
        }

        const lines =
            this.entries
                .filter(x => x.qty > 0)
                .map
                (
                    x =>
                    ({
                        PurchaseLineId:x.line.PurchaseLineId,
                        Quantity:x.qty,
                        UnitIds:this.isMb ? x.unitIds : [],
                        ShortNotes:x.note.replace(/\s+/g, ' ').trim()
                    })
                );

        const reason = this.reason.replace(/\s+/g, ' ').trim();

        this.formError =
            !this.returnDate
                ? 'Return Date is required.'
                : lines.length === 0
                    ? (this.isMb ? 'Tick at least one bike to return.' : 'Type the return quantity on at least one line.')
                    : reason.length < 5
                        ? 'Reason is required : at least 5 characters.'
                        : '';

        if (this.formError)
        {
            this.cdr.detectChanges();

            return;
        }

        const dto: SavePurchaseReturn =
        {
            PurchasePublicId:this.purchase.PublicId,
            ReturnDate:prToIso(this.returnDate),
            Reason:reason,
            CreditNoteNo:this.creditNoteNo.replace(/\s+/g, ' ').trim(),
            CreditNoteDate:prToIso(this.creditNoteDate),
            Lines:lines
        };

        const call =
            this.mode === 'edit' && this.saved
                ? this.service.update(this.page.apiPath, this.saved.PublicId, dto)
                : this.service.create(this.page.apiPath, dto);

        this.progress
            .run<any>(
                'Saving Return',
                'Please wait while the purchase return is saved...',
                'Return saved.',
                call as any)
            .subscribe
            ({
                next:
                    (result: any) =>
                    {
                        this.toast.success('Return Saved', `${result?.ReturnNo ?? 'The return'} saved as Draft.`);

                        void this.router.navigate(['view', result.PublicId], { relativeTo:this.parent });
                    },
                error:
                    error =>
                    {
                        this.formError = this.errorText(error, 'The return could not be saved.');

                        this.toast.error('Save Failed', this.formError);

                        this.cdr.detectChanges();
                    }
            });
    }


    //===========================================================
    // View : Approve / To Draft / Post
    //===========================================================

    edit(): void
    {
        if (this.saved)
        {
            void this.router.navigate(['edit', this.saved.PublicId], { relativeTo:this.parent });
        }
    }

    goToList(): void
    {
        void this.router.navigate(['list'], { relativeTo:this.parent });
    }

    step(action: 'approve' | 'draft' | 'post'): void
    {
        const row = this.saved;

        if (!row || this.progress.busy)
        {
            return;
        }

        const amount = `Tk ${this.money(row.TotalAmount)}`;

        const postText =
            `${amount} comes off what is due to ${row.SupplierName} and the goods leave the stock. A posted return is final.`;

        const steps =
        {
            approve:
            {
                title:'Approve Return',
                message:this.switches?.PostOnApproval
                    ? `Approve ${row.ReturnNo}? It is posted at once (Post On Approval is ON) : ${postText}`
                    : `Approve ${row.ReturnNo} (${row.SupplierName}, ${amount})?`,
                ok:'Approve',
                busy:'Approving Return',
                done:'Return approved.',
                call:() => this.service.approve(this.page.apiPath, row.PublicId)
            },
            draft:
            {
                title:'Return to Draft',
                message:`Send ${row.ReturnNo} back to draft?`,
                ok:'To Draft',
                busy:'Returning to Draft',
                done:'Return sent back to draft.',
                call:() => this.service.returnToDraft(this.page.apiPath, row.PublicId)
            },
            post:
            {
                title:'Post Return',
                message:`Post ${row.ReturnNo}? ${postText}`,
                ok:'Post',
                busy:'Posting Return',
                done:'Return posted.',
                call:() => this.service.post(this.page.apiPath, row.PublicId)
            }
        }[action];

        this.confirm.open(
            steps.title,
            steps.message,
            () =>
            {
                setTimeout(
                    () =>
                        this.progress
                            .run<any>(
                                steps.busy,
                                `Please wait while ${row.ReturnNo} is processed...`,
                                steps.done,
                                steps.call() as any)
                            .subscribe
                            ({
                                next:
                                    () =>
                                    {
                                        this.toast.success(steps.title, `${row.ReturnNo} : ${steps.done}`);

                                        this.loadReturn(row.PublicId);
                                    },
                                error:
                                    error =>
                                        this.toast.error(`${steps.title} Failed`, this.errorText(error, 'The return could not be processed.'))
                            }));
            },
            steps.ok,
            'Close',
            'primary' as any
        );
    }


    //===========================================================
    // Cancel (reason)
    //===========================================================

    cancelOpen = false;

    cancelReason = '';

    cancelError = '';

    openCancel(): void
    {
        this.cancelOpen = true;
        this.cancelReason = '';
        this.cancelError = '';
        this.cdr.detectChanges();
    }

    closeCancel(): void
    {
        this.cancelOpen = false;
        this.cdr.detectChanges();
    }

    onCancelReason(value: string | number): void
    {
        this.cancelReason = String(value ?? '');
        this.cancelError = '';
    }

    confirmCancel(): void
    {
        const row = this.saved;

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

        this.progress
            .run<any>(
                'Cancelling Return',
                `Please wait while ${row.ReturnNo} is cancelled...`,
                'Return cancelled.',
                this.service.cancel(this.page.apiPath, row.PublicId, reason))
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.cancelOpen = false;

                        this.toast.success('Return Cancelled', `${row.ReturnNo} cancelled.`);

                        this.loadReturn(row.PublicId);
                    },
                error:
                    error =>
                    {
                        this.cancelError = this.errorText(error, 'The return could not be cancelled.');
                        this.cdr.detectChanges();
                    }
            });
    }
}
