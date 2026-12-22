//===============================================================
// VAT Challan pop-up (owner 2026-12-15) : one pop-up for the
// challan of a VAT payment - the Challan No, the Challan Date and
// the challan copy, with a large viewer of the copy. Used by the
// Motor Bikes list and by the Spare Parts & Lubricants /
// Accessories list.
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    ElementRef,
    EventEmitter,
    Input,
    OnChanges,
    OnDestroy,
    Output,
    SimpleChanges,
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
    Observable,
    concatMap,
    of
}
from 'rxjs';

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
    ProgressDialogService
}
from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';

import
{
    UPLOAD_MAX_PDF_BYTES,
    shrinkPicture
}
from '../../../../../../shared/components/utilities/file-upload-dialog/file-upload-dialog';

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
    VatPaymentService
}
from '../../../services/vat-payment.service';

export interface VatChallanDialogRow
{
    PublicId: string;

    PaymentNo: string;

    ChallanNo: string;

    ChallanDate: string;

    Status: string;

    HasCopy: boolean;

    CopyFileName: string;
}

const COPY_TYPES =
    ['.pdf', '.jpg', '.jpeg', '.png'];

const MAX_COPY_BYTES =
    10 * 1024 * 1024;

@Component(
{
    selector:'app-vat-challan-dialog',

    standalone:true,

    imports:
    [
        CommonModule,
        TextboxComponent,
        DatepickerComponent
    ],

    templateUrl:'./vat-challan-dialog.html',

    styleUrl:'./vat-challan-dialog.css'
})

export class VatChallanDialog implements OnChanges, OnDestroy
{
    // the payment whose challan is open (null = closed)
    @Input()
    row: VatChallanDialogRow | null = null;

    // the small line under the title (chassis / branches, amount)
    @Input()
    info = '';

    // false : no challan copy on this page (Spare Parts & Lubricants /
    // Accessories, owner 2026-12-15) - only the number and the date
    @Input()
    copy = true;

    @Output()
    readonly closed = new EventEmitter<void>();

    // something was saved : the list reloads
    @Output()
    readonly changed = new EventEmitter<void>();

    private readonly service =
        inject(VatPaymentService);

    private readonly toast =
        inject(ToastService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    readonly progress =
        new ProgressRunner(
            inject(ProgressDialogService),
            () => this.cdr.detectChanges()
        );

    @ViewChild('fileInput')
    private fileInput?: ElementRef<HTMLInputElement>;

    entryNo = '';

    entryDate: Date = new Date();

    today: Date = new Date();

    error = '';

    // the copy picked now (saved by Save)
    picked: File | null = null;

    // the preview : the copy as pictures, one a page - a PDF is drawn
    // to pictures (pdf.js), so a PDF and an image look the same
    pages: string[] = [];

    private url = '';

    private showToken = 0;

    loadingCopy = false;

    copyFailed = false;

    // the saved copy was taken off here (removed by Save)
    removed = false;

    // the saved copy is printed in a document set and the switch
    // Allow VAT Challan Re-upload After Print is OFF : it is only
    // shown (the number and the date can still be saved)
    copyLocked = false;

    get readOnly(): boolean
    {
        return this.row?.Status !== 'Paid';
    }

    get fileName(): string
    {
        return this.picked?.name || (this.removed ? '' : this.row?.CopyFileName) || '';
    }

    ngOnChanges(changes: SimpleChanges): void
    {
        if (!changes['row'])
        {
            return;
        }

        this.clearViewer();

        const row = this.row;

        this.picked = null;
        this.removed = false;
        this.copyLocked = false;
        this.error = '';
        this.today = new Date();

        if (!row)
        {
            return;
        }

        const [y, m, d] = String(row.ChallanDate ?? '').substring(0, 10).split('-').map(Number);

        this.entryNo = row.ChallanNo ?? '';
        this.entryDate = y ? new Date(y, (m || 1) - 1, d || 1) : new Date();

        if (this.copy && row.HasCopy)
        {
            this.loadCopy(row);

            // printed in a document set : the copy is locked (switch OFF)
            this.service
                .copyLocked(row.PublicId)
                .subscribe(
                {
                    next:(locked) =>
                    {
                        if (this.row?.PublicId === row.PublicId)
                        {
                            this.copyLocked = locked;
                            this.cdr.detectChanges();
                        }
                    },
                    error:() => undefined
                });
        }
    }

    ngOnDestroy(): void
    {
        this.clearViewer();
    }

    private clearViewer(): void
    {
        if (this.url)
        {
            URL.revokeObjectURL(this.url);
        }

        this.url = '';
        this.pages = [];
        this.showToken++;
        this.loadingCopy = false;
        this.copyFailed = false;
    }

    private show(blob: Blob, name: string): void
    {
        this.clearViewer();

        const pdf = blob.type === 'application/pdf' || name.toLowerCase().endsWith('.pdf');

        if (!pdf)
        {
            this.url = URL.createObjectURL(blob);
            this.pages = [this.url];

            return;
        }

        const token = this.showToken;

        this.loadingCopy = true;

        this.pdfPages(blob).then(
            pages =>
            {
                if (token !== this.showToken)
                {
                    return;
                }

                this.pages = pages;
                this.loadingCopy = false;
                this.copyFailed = pages.length === 0;

                this.cdr.detectChanges();
            },
            () =>
            {
                if (token !== this.showToken)
                {
                    return;
                }

                this.loadingCopy = false;
                this.copyFailed = true;

                this.cdr.detectChanges();
            });
    }

    // every page of a PDF as a picture (pdf.js, as the Documents
    // Portal does)
    private async pdfPages(blob: Blob): Promise<string[]>
    {
        // @ts-ignore : the worker module has no type file
        await import('pdfjs-dist/build/pdf.worker.min.mjs');

        const pdfjs: any = await import('pdfjs-dist');

        const pdf = await pdfjs.getDocument({ data:new Uint8Array(await blob.arrayBuffer()) }).promise;

        const pages: string[] = [];

        for (let n = 1; n <= pdf.numPages; n++)
        {
            const page = await pdf.getPage(n);

            const viewport = page.getViewport({ scale:1.8 });

            const canvas = document.createElement('canvas');

            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);

            const context = canvas.getContext('2d');

            if (!context)
            {
                continue;
            }

            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);

            await page.render({ canvasContext:context, viewport }).promise;

            pages.push(canvas.toDataURL('image/jpeg', 0.9));

            page.cleanup();
        }

        await pdf.destroy();

        return pages;
    }

    private loadCopy(row: VatChallanDialogRow): void
    {
        this.loadingCopy = true;

        this.service
            .downloadCopy(row.PublicId)
            .subscribe
            ({
                next:
                    blob =>
                    {
                        if (this.row?.PublicId !== row.PublicId || this.picked)
                        {
                            return;
                        }

                        this.show(blob, row.CopyFileName);

                        this.cdr.detectChanges();
                    },
                error:
                    () =>
                    {
                        if (this.row?.PublicId !== row.PublicId)
                        {
                            return;
                        }

                        this.loadingCopy = false;
                        this.copyFailed = true;

                        this.cdr.detectChanges();
                    }
            });
    }

    //===========================================================
    // Upload : the file is shown at once and saved by Save
    //===========================================================

    pick(): void
    {
        const input = this.fileInput?.nativeElement;

        if (input && !this.readOnly && !this.copyLocked && !this.progress.busy)
        {
            input.value = '';
            input.click();
        }
    }

    onPicked(event: Event): void
    {
        const file = (event.target as HTMLInputElement)?.files?.[0];

        if (!file)
        {
            return;
        }

        const name = file.name.toLowerCase();

        if (!COPY_TYPES.some(ext => name.endsWith(ext)))
        {
            this.error = 'The challan copy must be a PDF, JPG or PNG file.';
        }
        else if (name.endsWith('.pdf') && file.size > UPLOAD_MAX_PDF_BYTES)
        {
            this.error = 'A PDF challan copy can be at most 2 MB. Scan it smaller, or upload a picture (JPG / PNG) instead.';
        }
        else
        {
            // a picture is made smaller first (a PDF stays as it is)
            void shrinkPicture(file).then(
                ready =>
                {
                    if (ready.size > MAX_COPY_BYTES)
                    {
                        this.error = 'The challan copy can be at most 10 MB.';
                    }
                    else
                    {
                        this.error = '';
                        this.picked = ready;
                        this.show(ready, ready.name);
                    }

                    this.cdr.detectChanges();
                });
        }

        this.cdr.detectChanges();
    }

    // Remove : a file picked now is dropped; a saved copy is taken
    // off when Save is pressed
    removeCopy(): void
    {
        if (this.readOnly || this.copyLocked || this.progress.busy)
        {
            return;
        }

        if (!this.picked && this.row?.HasCopy)
        {
            this.removed = true;
        }

        this.picked = null;
        this.error = '';

        this.clearViewer();

        this.cdr.detectChanges();
    }

    onNo(value: string | number): void
    {
        this.entryNo = String(value ?? '');
        this.error = '';
    }

    onDate(value: Date): void
    {
        this.entryDate = value ?? new Date();
        this.error = '';
    }

    close(): void
    {
        if (!this.progress.busy)
        {
            this.closed.emit();
        }
    }

    save(): void
    {
        const row = this.row;

        if (!row || this.readOnly || this.progress.busy)
        {
            return;
        }

        const no = this.entryNo.trim();

        const file = this.picked;

        const drop = this.removed && !file;

        if (!no && !file && !drop)
        {
            this.error = this.copy ? 'Enter the Challan No or upload the challan copy.' : 'Enter the Challan No.';
            this.cdr.detectChanges();
            return;
        }

        const date = this.entryDate ?? new Date();

        const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

        const work: Observable<any> =
            (file ? this.service.uploadCopy(row.PublicId, file) : drop ? this.service.removeCopy(row.PublicId) : of(null))
                .pipe(concatMap(() => no ? this.service.saveChallan(row.PublicId, no, iso) : of(null)));

        const what = [no ? `VAT Challan ${no}` : '', file ? 'the copy' : drop ? 'copy removed' : ''].filter(x => !!x).join(' and ');

        this.progress
            .run<any>(
                'Saving VAT Challan',
                `Please wait while the challan of ${row.PaymentNo} is saved...`,
                'VAT Challan saved.',
                work)
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.toast.success('VAT Challan', `${row.PaymentNo} : ${what} saved.`);
                        this.changed.emit();
                    },
                error:
                    (error: unknown) =>
                    {
                        const e = error as HttpErrorResponse;

                        this.error =
                            e?.error?.message
                            || (typeof e?.error === 'string' ? e.error : '')
                            || 'The challan could not be saved.';

                        this.cdr.detectChanges();
                    }
            });
    }
}
