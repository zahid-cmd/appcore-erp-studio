//===============================================================
// CKD Status Dialog (hand-written, no Code Sync)
//
// The CKD documents of one chassis : Yes (in hand / on the
// portal) or No. Used on Customer Files and Registration
// Profiles; the same rule as Inventory Status > CKD Documents
// Status : Yes -> No needs a reason in Remarks.
//
//   <app-ckd-status-dialog
//       [open]="!!ckdRow"
//       endpoint="registration-management/customer-file/customer-files/ckd"
//       [chassisNo]="ckdRow?.ChassisNo ?? ''"
//       [bikeName]="ckdRow?.BikeName ?? ''"
//       [current]="ckdRow?.CkdStatus ?? 'No'"
//       (closed)="ckdRow = null"
//       (saved)="onCkdSaved($event)">
//   </app-ckd-status-dialog>
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Input,
    OnChanges,
    Output,
    SimpleChanges,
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
    HttpClient
}
from '@angular/common/http';

import
{
    environment
}
from '../../../../environments/environment';

import
{
    TextboxComponent
}
from '../../../../shared/components/controls/textbox/textbox';

@Component(
{
    selector:'app-ckd-status-dialog',
    standalone:true,
    imports:
    [
        CommonModule,
        TextboxComponent
    ],
    template:`
        @if (open)
        {
            <div class="ckdd-backdrop">

                <div
                    class="ckdd-box"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="ckdd-title">

                    <div class="ckdd-head">

                        <span class="ckdd-icon">
                            <i class="fas fa-file-shield"></i>
                        </span>

                        <div class="ckdd-title">
                            <strong id="ckdd-title">CKD Documents</strong>
                            <span>Chassis {{ chassisNo }}{{ bikeName ? ' · ' + bikeName : '' }}</span>
                        </div>

                        <button
                            type="button"
                            class="ckdd-x"
                            title="Close"
                            aria-label="Close"
                            [disabled]="busy"
                            (click)="close()">
                            <i class="fas fa-xmark"></i>
                        </button>

                    </div>

                    <div class="ckdd-body">

                        <div class="ckdd-now">
                            <span>Now</span>
                            <b [class.ckdd-yes]="current === 'Yes'" [class.ckdd-no]="current !== 'Yes'">{{ current === 'Yes' ? 'Yes' : 'No' }}</b>
                        </div>

                        <div class="ckdd-choice">

                            <button
                                type="button"
                                class="ckdd-opt"
                                [class.is-yes]="status === 'Yes'"
                                [disabled]="busy"
                                (click)="pick('Yes')">
                                <i class="fas fa-circle-check"></i>
                                Yes
                                <small>in hand / on the portal</small>
                            </button>

                            <button
                                type="button"
                                class="ckdd-opt"
                                [class.is-no]="status === 'No'"
                                [disabled]="busy"
                                (click)="pick('No')">
                                <i class="fas fa-circle-xmark"></i>
                                No
                                <small>not yet</small>
                            </button>

                        </div>

                        <app-textbox
                            label="Remarks"
                            textCase="none"
                            [placeholder]="needsReason ? 'The reason for changing Yes to No (required)' : 'Optional'"
                            [required]="needsReason"
                            [disabled]="busy"
                            [value]="remarks"
                            (valueChange)="onRemarks($event)">
                        </app-textbox>

                    </div>

                    <div class="ckdd-foot">

                        <span class="ckdd-note" [class.ckdd-bad]="!!error">
                            <i [class]="error ? 'fas fa-circle-exclamation' : 'fas fa-circle-info'"></i>
                            {{ error || 'The same status as on Inventory Status > CKD Documents Status.' }}
                        </span>

                        <button
                            type="button"
                            class="ckdd-btn"
                            [disabled]="busy"
                            (click)="close()">
                            Cancel
                        </button>

                        <button
                            type="button"
                            class="ckdd-btn ckdd-primary"
                            [disabled]="busy || status === current"
                            (click)="save()">
                            <i class="fas fa-check"></i>
                            {{ busy ? 'Saving...' : 'Save' }}
                        </button>

                    </div>

                </div>

            </div>
        }
    `,
    styles:
    [`
        .ckdd-backdrop
        {
            position: fixed;
            inset: 0;
            z-index: 1200;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            /* centred on the page canvas, not the window */
            padding-left: calc(var(--sidebar-current-width, 0px) + 16px);
            background: rgba(15, 23, 42, .45);
            backdrop-filter: blur(3px);
        }

        .ckdd-box
        {
            width: 100%;
            max-width: 520px;
            border-radius: 16px;
            background: #ffffff;
            box-shadow: 0 24px 60px rgba(15, 23, 42, .35);
            overflow: hidden;
        }

        .ckdd-head
        {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 14px 18px;
            background: linear-gradient(90deg, #e0e7ff, #eff6ff);
        }

        .ckdd-icon
        {
            display: grid;
            place-items: center;
            width: 40px;
            height: 40px;
            border-radius: 12px;
            background: #1e3a8a;
            color: #ffffff;
        }

        .ckdd-title
        {
            display: flex;
            flex-direction: column;
            flex: 1 1 auto;
            min-width: 0;
        }

        .ckdd-title strong
        {
            color: #0f172a;
            font-size: 16px;
        }

        .ckdd-title span
        {
            color: #475569;
            font-size: 12px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .ckdd-x
        {
            width: 32px;
            height: 32px;
            border: 1px solid #cbd5e1;
            border-radius: 9px;
            background: #ffffff;
            color: #334155;
            cursor: pointer;
        }

        .ckdd-body
        {
            display: flex;
            flex-direction: column;
            gap: 14px;
            padding: 18px;
        }

        .ckdd-now
        {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 9px 12px;
            border-radius: 10px;
            background: #f8fafc;
            color: #475569;
            font-size: 12.5px;
        }

        .ckdd-yes
        {
            color: #047857;
        }

        .ckdd-no
        {
            color: #be123c;
        }

        .ckdd-choice
        {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
        }

        .ckdd-opt
        {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 2px;
            padding: 12px 10px;
            border: 1px solid #cbd5e1;
            border-radius: 12px;
            background: #ffffff;
            color: #334155;
            font-size: 15px;
            font-weight: 700;
            cursor: pointer;
        }

        .ckdd-opt small
        {
            color: #64748b;
            font-size: 11px;
            font-weight: 400;
        }

        .ckdd-opt.is-yes
        {
            border-color: #059669;
            background: #ecfdf5;
            color: #047857;
        }

        .ckdd-opt.is-no
        {
            border-color: #e11d48;
            background: #fff1f2;
            color: #be123c;
        }

        .ckdd-foot
        {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 12px 18px;
            border-top: 1px solid #e2e8f0;
            background: #f8fafc;
        }

        .ckdd-note
        {
            flex: 1 1 auto;
            min-width: 0;
            color: #475569;
            font-size: 12px;
        }

        .ckdd-note.ckdd-bad
        {
            color: #be123c;
        }

        .ckdd-btn
        {
            flex: 0 0 auto;
            padding: 8px 16px;
            border: 1px solid #cbd5e1;
            border-radius: 10px;
            background: #ffffff;
            color: #334155;
            font-weight: 600;
            cursor: pointer;
        }

        .ckdd-btn.ckdd-primary
        {
            border-color: #1e3a8a;
            background: #1e3a8a;
            color: #ffffff;
        }

        .ckdd-btn:disabled,
        .ckdd-opt:disabled
        {
            opacity: .55;
            cursor: default;
        }
    `]
})
export class CkdStatusDialogComponent
    implements OnChanges
{
    private readonly http = inject(HttpClient);
    private readonly cdr = inject(ChangeDetectorRef);

    @Input()
    open = false;

    // The page's own API : PUT { ChassisNo, CkdStatus, Remarks }
    // (after environment.apiUrl, no leading slash)
    @Input()
    endpoint = '';

    @Input()
    chassisNo = '';

    @Input()
    bikeName = '';

    @Input()
    current = 'No';

    @Output()
    closed = new EventEmitter<void>();

    // The new status : Yes / No
    @Output()
    saved = new EventEmitter<string>();

    status = 'No';

    remarks = '';

    error = '';

    busy = false;

    ngOnChanges
    (
        changes:
            SimpleChanges
    ):
        void
    {
        // opened : the other status is offered
        if (changes['open'] && this.open)
        {
            this.status = this.current === 'Yes' ? 'No' : 'Yes';
            this.remarks = '';
            this.error = '';
            this.busy = false;
        }
    }

    // Yes -> No : a reason is required
    get needsReason():
        boolean
    {
        return this.current === 'Yes' && this.status === 'No';
    }

    pick
    (
        value:
            string
    ):
        void
    {
        this.status = value === 'Yes' ? 'Yes' : 'No';
        this.error = '';
    }

    onRemarks
    (
        value:
            string | number
    ):
        void
    {
        this.remarks = String(value ?? '');
        this.error = '';
    }

    close():
        void
    {
        if (this.busy)
        {
            return;
        }

        this.closed.emit();
    }

    save():
        void
    {
        if (this.busy || this.status === this.current)
        {
            return;
        }

        const remarks =
            this.remarks.trim();

        if (this.needsReason && remarks.length === 0)
        {
            this.error = 'Give the reason for changing Yes to No in Remarks.';
            return;
        }

        this.busy = true;
        this.error = '';

        const status =
            this.status;

        this.http
            .put<void>(
                `${environment.apiUrl}/${this.endpoint}`,
                { ChassisNo:this.chassisNo, CkdStatus:status, Remarks:remarks })
            .subscribe
            ({
                next:
                    () =>
                    {
                        this.busy = false;
                        this.saved.emit(status);
                        this.cdr.detectChanges();
                    },

                error:
                    failure =>
                    {
                        this.busy = false;

                        this.error =
                            failure?.error?.message
                            || (typeof failure?.error === 'string' ? failure.error : '')
                            || 'The CKD status could not be changed.';

                        this.cdr.detectChanges();
                    }
            });
    }
}
