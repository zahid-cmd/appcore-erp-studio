//===============================================================
// File Upload Dialog (shared, 2026-11-22) : one document upload
// for the Documents Portal, Purchases - MB and VAT Payment.
//
//   <app-file-upload-dialog
//       [open]="uploadOpen"
//       title="Upload Mushak 6.3"
//       [subtitle]="row.PurchaseNo"
//       [busy]="progress.busy"
//       [error]="uploadError"
//       (save)="onUpload($event)"
//       (closed)="uploadOpen = false">
//   </app-file-upload-dialog>
//
// PDF up to 2 MB, JPG / PNG shrunk here before saving (checked here and on the server).
// Extra fields (a date, remarks) go in a [fudExtra] element; the
// page sets [canSave] false while they are not valid. Between the
// top bar and the shell footer, with a gap; the chosen file is previewed live (image
// inline, PDF in the browser's viewer) before Save. Drop a file
// anywhere on the preview or choose one; Save emits the File, the
// page sends it.
//===============================================================

import
{
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Input,
    OnChanges,
    OnDestroy,
    Output,
    SimpleChanges,
    inject
}
from '@angular/core';

import
{
    DomSanitizer,
    SafeResourceUrl
}
from '@angular/platform-browser';


export const UPLOAD_ACCEPT =
    '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

export const UPLOAD_MAX_BYTES =
    10 * 1024 * 1024;

// '' = fine
export function uploadIssue(file: File | null | undefined): string
{
    if (!file)
    {
        return 'Choose a file.';
    }

    const name = file.name.toLowerCase();

    if (!['.pdf', '.jpg', '.jpeg', '.png'].some(ext => name.endsWith(ext)))
    {
        return 'The file must be a PDF, JPG or PNG.';
    }

    if (name.endsWith('.pdf') && file.size > UPLOAD_MAX_PDF_BYTES)
    {
        return 'A PDF can be at most 2 MB. Scan it smaller, or upload a picture (JPG / PNG) instead.';
    }

    if (file.size > UPLOAD_MAX_BYTES)
    {
        return 'The file can be at most 10 MB.';
    }

    return '';
}

// A PDF cannot be made smaller here, so its limit is low
// (owner 2026-12-16); a picture is shrunk by shrinkPicture
export const UPLOAD_MAX_PDF_BYTES =
    2 * 1024 * 1024;

// Pictures are kept in the database, so a JPG / PNG is made
// smaller before it is saved (owner 2026-12-16) : the longer side
// at most 1800 px, saved as JPG. A phone photo of 5 MB becomes
// about 300 - 500 KB and still reads clearly on an A4 print.
// Anything else (a PDF), or a picture that would not get smaller,
// comes back as it is.
export async function shrinkPicture(file: File, maxSide = 1800, quality = 0.82): Promise<File>
{
    const name = file.name.toLowerCase();

    if (!['.jpg', '.jpeg', '.png'].some(ext => name.endsWith(ext)))
    {
        return file;
    }

    try
    {
        const bitmap = await createImageBitmap(file);

        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));

        const canvas = document.createElement('canvas');

        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));

        const context = canvas.getContext('2d');

        if (!context)
        {
            return file;
        }

        // a PNG may be see-through : white paper under it
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        bitmap.close();

        const blob =
            await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', quality));

        if (!blob || blob.size >= file.size)
        {
            return file;
        }

        return new File([blob], file.name.replace(/\.(jpe?g|png)$/i, '') + '.jpg', { type:'image/jpeg' });
    }
    catch
    {
        return file;
    }
}

export function sizeText(bytes: number): string
{
    if (!(bytes > 0))
    {
        return '';
    }

    return bytes >= 1024 * 1024
        ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}


@Component(
{
    selector:'app-file-upload-dialog',

    standalone:true,

    changeDetection:ChangeDetectionStrategy.OnPush,

    template:`
        @if (open)
        {
            <div class="fud-backdrop">

                <div class="fud-modal" role="dialog" aria-modal="true" [attr.aria-label]="title">

                    <div class="fud-head">

                        <span class="fud-icon"><i class="fas fa-file-arrow-up"></i></span>

                        <div class="fud-title">

                            <strong>{{ title }}</strong>

                            @if (subtitle)
                            {
                                <span>{{ subtitle }}</span>
                            }

                        </div>

                        <button type="button" class="fud-x" title="Close" aria-label="Close" [disabled]="busy" (click)="close()">

                            <i class="fas fa-xmark"></i>

                        </button>

                    </div>

                    <div class="fud-bar">

                        @if (file)
                        {
                            <span class="fud-file" [class.fud-file-bad]="!!localError">

                                <i [class]="isPdf ? 'fa-regular fa-file-pdf' : 'fa-regular fa-file-image'"></i>

                                <b>{{ file.name }}</b>

                                <small>{{ fileSize }}</small>

                            </span>
                        }
                        @else
                        {
                            <span class="fud-hint">

                                <i class="fas fa-circle-info"></i>

                                PDF up to 2 MB · JPG or PNG (made smaller by itself)

                            </span>
                        }

                        @if (current)
                        {
                            <span class="fud-current" [class.fud-current-lock]="!!locked">

                                <i [class]="locked ? 'fas fa-lock' : 'fa-regular fa-file'"></i>

                                {{ current }}

                            </span>
                        }

                        <label class="fud-choose" [class.fud-choose-off]="busy || !!locked">

                            <i class="fas fa-folder-open"></i>

                            {{ file ? 'Choose another' : 'Choose file' }}

                            <input type="file" class="fud-input" [accept]="accept" [disabled]="busy || !!locked" (change)="onPick($event)">

                        </label>

                    </div>

                    <ng-content select="[fudExtra]"></ng-content>

                    <div

                        class="fud-stage"

                        [class.fud-stage-over]="dragOver"

                        (dragover)="onDragOver($event)"

                        (dragleave)="dragOver = false"

                        (drop)="onDrop($event)">

                        @if (busy)
                        {
                            <!-- No PDF viewer while saving : Chrome's viewer can
                                 cover the progress card -->
                            <div class="fud-saving">

                                <i class="fas fa-circle-notch fa-spin"></i>

                                <strong>Saving {{ file?.name }}...</strong>

                                <span>The preview comes back if the save fails.</span>

                            </div>
                        }
                        @else if (previewUrl && !localError)
                        {
                            @if (isPdf)
                            {
                                <iframe class="fud-pdf" [src]="previewUrl" title="Preview"></iframe>
                            }
                            @else
                            {
                                <div class="fud-image-wrap appcore-scrollbar">

                                    <img class="fud-image" [src]="previewUrl" [alt]="file?.name ?? (savedName || 'Preview')">

                                </div>
                            }

                            @if (dragOver)
                            {
                                <div class="fud-drop-veil">

                                    <i class="fas fa-cloud-arrow-up"></i>

                                    Drop to replace the file

                                </div>
                            }
                        }
                        @else
                        {
                            <label class="fud-drop">

                                <i class="fas fa-cloud-arrow-up"></i>

                                <strong>{{ localError ? 'Choose another file' : 'Drop the file here or choose a file' }}</strong>

                                <span>The preview shows here before you save</span>

                                <input type="file" class="fud-input" [accept]="accept" [disabled]="busy || !!locked" (change)="onPick($event)">

                            </label>
                        }

                    </div>

                    <div class="fud-foot">

                        <span class="fud-note" [class.fud-bad]="!!shownError" [class.fud-lock]="!shownError && !!locked">

                            <i [class]="shownError ? 'fas fa-circle-exclamation' : locked ? 'fas fa-lock' : 'fas fa-circle-info'"></i>

                            {{ shownError || locked || (file ? 'Check the preview, then Save. The file is kept in the database.' : 'The file is kept in the database.') }}

                        </span>

                        <button type="button" class="fud-btn fud-btn-light" [disabled]="busy" (click)="close()">Close</button>

                        <button type="button" class="fud-btn fud-btn-primary" [disabled]="busy || !!locked || !file || !!localError || !canSave" (click)="submit()">

                            <i class="fas fa-floppy-disk"></i>

                            Save

                        </button>

                    </div>

                </div>

            </div>
        }
    `,

    styles:[`
        .fud-backdrop
        {
            position: fixed;
            /* between the top bar and the shell footer */
            inset: var(--topbar-height, 64px) 0 var(--footer-height, 44px) 0;
            z-index: 950;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 14px 16px;
            /* centred on the page canvas, not the window */
            padding-left: calc(var(--sidebar-current-width, 0px) + 16px);
            background: rgba(15, 23, 42, .4);
            backdrop-filter: blur(2px);
        }

        .fud-modal
        {
            display: flex;
            flex-direction: column;
            width: 100%;
            max-width: 1100px;
            height: 100%;
            max-height: 100%;
            border-radius: 16px;
            background: #ffffff;
            box-shadow: 0 30px 60px -20px rgba(15, 23, 42, .45);
            overflow: hidden;
        }

        .fud-head
        {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 14px 18px;
            background: linear-gradient(120deg, #dbe7ff 0%, #e8f0ff 50%, #eef6f2 100%);
        }

        .fud-icon
        {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 38px;
            height: 38px;
            border-radius: 11px;
            background: linear-gradient(135deg, #5b8fdc, #93b8ee);
            color: #ffffff;
            font-size: 17px;
        }

        .fud-title
        {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            min-width: 0;
        }

        .fud-title strong
        {
            color: #1e293b;
            font-size: 16px;
        }

        .fud-title span
        {
            overflow: hidden;
            color: #475569;
            font-size: 13px;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .fud-x
        {
            width: 34px;
            height: 34px;
            border: 1px solid #cbd5e1;
            border-radius: 10px;
            background: rgba(255, 255, 255, .85);
            color: #475569;
            cursor: pointer;
        }

        .fud-bar
        {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            gap: 12px;
            flex-wrap: wrap;
            padding: 10px 18px;
            border-bottom: 1px solid #eef2f7;
            background: #fbfcfe;
        }

        .fud-file,
        .fud-hint,
        .fud-current
        {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            min-width: 0;
            font-size: 13px;
        }

        .fud-file
        {
            color: #1e3a8a;
        }

        .fud-file b
        {
            max-width: 380px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .fud-file small
        {
            color: #64748b;
        }

        .fud-file-bad
        {
            color: #be123c;
        }

        .fud-hint
        {
            color: #64748b;
        }

        .fud-current
        {
            padding: 4px 10px;
            border: 1px solid #d8eee1;
            border-radius: 999px;
            background: #f2fbf6;
            color: #1f6b45;
        }

        .fud-choose
        {
            position: relative;
            margin-left: auto;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            height: 34px;
            padding: 0 14px;
            border: 1px solid #b9cdee;
            border-radius: 9px;
            background: #eef4fe;
            color: #22528f;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
        }

        .fud-choose-off
        {
            opacity: .55;
            cursor: not-allowed;
        }

        .fud-stage
        {
            position: relative;
            flex: 1 1 auto;
            min-height: 0;
            display: flex;
            margin: 14px 18px;
            border: 1px solid #e3e9f3;
            border-radius: 14px;
            background: #f4f7fb;
            overflow: hidden;
        }

        .fud-stage-over
        {
            border-color: #5b8fdc;
        }

        .fud-pdf
        {
            flex: 1 1 auto;
            width: 100%;
            height: 100%;
            border: 0;
            background: #ffffff;
        }

        .fud-image-wrap
        {
            flex: 1 1 auto;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 12px;
            overflow: auto;
        }

        .fud-image
        {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
            border-radius: 6px;
            background: #ffffff;
            box-shadow: 0 6px 20px -8px rgba(15, 23, 42, .25);
        }

        .fud-saving
        {
            flex: 1 1 auto;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 8px;
            color: #22528f;
            text-align: center;
        }

        .fud-saving i
        {
            color: #5b7bb0;
            font-size: 30px;
        }

        .fud-saving strong
        {
            font-size: 15px;
        }

        .fud-saving span
        {
            color: #64748b;
            font-size: 13px;
        }

        .fud-drop-veil
        {
            position: absolute;
            inset: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 8px;
            background: rgba(238, 244, 255, .9);
            color: #22528f;
            font-size: 15px;
            font-weight: 600;
        }

        .fud-drop-veil i
        {
            font-size: 30px;
        }

        .fud-drop
        {
            position: relative;
            flex: 1 1 auto;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 8px;
            margin: 10px;
            border: 2px dashed #b9cbe8;
            border-radius: 12px;
            background: #f8fbff;
            color: #22528f;
            text-align: center;
            cursor: pointer;
        }

        .fud-stage-over .fud-drop
        {
            border-color: #5b8fdc;
            background: #eef4ff;
        }

        .fud-drop i
        {
            color: #5b7bb0;
            font-size: 36px;
        }

        .fud-drop strong
        {
            font-size: 15px;
        }

        .fud-drop span
        {
            color: #64748b;
            font-size: 13px;
        }

        .fud-input
        {
            position: absolute;
            inset: 0;
            opacity: 0;
            cursor: pointer;
        }

        .fud-foot
        {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 12px 18px;
            border-top: 1px solid #eef2f7;
            background: #f8fafc;
        }

        .fud-note
        {
            display: flex;
            flex: 1 1 auto;
            align-items: center;
            gap: 6px;
            color: #64748b;
            font-size: 12.5px;
        }

        .fud-bad
        {
            color: #be123c;
        }

        /* the copy is locked (printed) : nothing can be chosen */
        .fud-lock
        {
            color: #9a5b0b;
            font-weight: 600;
        }

        .fud-current-lock
        {
            border-color: #f3dfb8;
            background: #fff8e9;
            color: #8a5208;
        }

        .fud-btn
        {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            height: 36px;
            padding: 0 15px;
            border: 1px solid transparent;
            border-radius: 9px;
            font-family: inherit;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        }

        .fud-btn:disabled
        {
            opacity: .55;
            cursor: not-allowed;
        }

        .fud-btn-light
        {
            border-color: #cbd5e1;
            background: #ffffff;
            color: #334155;
        }

        /* same as the command center's primary button */
        .fud-btn-primary
        {
            background: linear-gradient(135deg, #0f2a44 0%, #1e3a8a 45%, #2563eb 100%);
            color: #ffffff;
            box-shadow: 0 8px 18px rgba(37, 99, 235, .22), inset 0 1px 1px rgba(255, 255, 255, .18);
            transition: transform .22s ease, box-shadow .22s ease;
        }

        .fud-btn-primary:not(:disabled):hover
        {
            transform: translateY(-2px);
            box-shadow: 0 12px 24px rgba(37, 99, 235, .28);
        }
    `]
})
export class FileUploadDialogComponent
    implements OnChanges, OnDestroy
{
    private readonly cdr =
        inject(ChangeDetectorRef);

    private readonly sanitizer =
        inject(DomSanitizer);

    @Input()
    open = false;

    @Input()
    title = 'Upload document';

    @Input()
    subtitle = '';

    // The file kept now (name · size), '' = none
    @Input()
    current = '';

    // The file kept now, shown in the preview until another one is
    // chosen (optional : pages that do not pass it show no preview)
    @Input()
    saved: Blob | null = null;

    @Input()
    savedName = '';

    @Input()
    busy = false;

    // '' = free. A text = the file kept now is locked (for example
    // printed in a document set) : it is only shown, Choose file and
    // Save are off, and the text tells why
    @Input()
    locked = '';

    // false = the page's extra fields are not valid yet
    @Input()
    canSave = true;

    // The server's answer
    @Input()
    error = '';

    @Input()
    accept = UPLOAD_ACCEPT;

    @Output()
    save =
        new EventEmitter<File>();

    @Output()
    closed =
        new EventEmitter<void>();

    file: File | null = null;

    localError = '';

    dragOver = false;

    // Live preview of the chosen file (object URL, revoked on change)
    previewUrl: SafeResourceUrl | null = null;

    private objectUrl = '';

    get fileSize(): string
    {
        return sizeText(this.file?.size ?? 0);
    }

    get isPdf(): boolean
    {
        const shown = this.file ?? this.saved;

        const name = (this.file ? this.file.name : this.savedName).toLowerCase();

        return !!shown && (shown.type === 'application/pdf' || name.endsWith('.pdf'));
    }

    get shownError(): string
    {
        return this.localError || this.error;
    }

    ngOnChanges(changes: SimpleChanges): void
    {
        if (changes['open'] && this.open !== !!changes['open'].previousValue)
        {
            // opened or closed : start clean
            this.file = null;
            this.localError = '';
            this.dragOver = false;
            this.setPreview(null);
        }
        else if (changes['saved'] && !this.file)
        {
            // the kept file arrived : show it
            this.setPreview(null);
        }
    }

    ngOnDestroy(): void
    {
        this.setPreview(null);
    }

    private setPreview(picked: File | null): void
    {
        if (this.objectUrl)
        {
            URL.revokeObjectURL(this.objectUrl);
            this.objectUrl = '';
        }

        this.previewUrl = null;

        // nothing chosen : the file kept now
        const file: Blob | null = picked ?? (this.open ? this.saved : null);

        if (file)
        {
            this.objectUrl = URL.createObjectURL(file);

            // PDF : hide the viewer's side panel so the page uses the width
            const url = this.isPdf ? `${this.objectUrl}#navpanes=0&view=FitH` : this.objectUrl;

            this.previewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
        }
    }

    private take(file: File | null | undefined): void
    {
        if (!file || this.locked)
        {
            return;
        }

        // a picture is made smaller first (a PDF stays as it is)
        void shrinkPicture(file).then(
            ready =>
            {
                this.file = ready;

                this.localError = uploadIssue(ready);

                this.setPreview(this.localError ? null : ready);

                this.cdr.markForCheck();
            });
    }

    onPick(event: Event): void
    {
        const input = event.target as HTMLInputElement;

        this.take(input?.files?.[0]);

        if (input)
        {
            input.value = '';
        }
    }

    onDragOver(event: DragEvent): void
    {
        event.preventDefault();

        if (!this.dragOver && !this.locked)
        {
            this.dragOver = true;

            this.cdr.markForCheck();
        }
    }

    onDrop(event: DragEvent): void
    {
        event.preventDefault();

        this.dragOver = false;

        this.take(event.dataTransfer?.files?.[0]);
    }

    submit(): void
    {
        if (this.busy || this.locked || !this.file || this.localError || !this.canSave)
        {
            return;
        }

        this.save.emit(this.file);
    }

    close(): void
    {
        if (this.busy)
        {
            return;
        }

        this.closed.emit();
    }
}
