//===============================================================
// CKD Status pop-up (owner 2026-11-27)
// ---------------------------------------------------------------
// One small pop-up to change the CKD documents status of a
// chassis, the same rule as CKD Documents Status (Inventory
// Status) : Yes / No, and Yes -> No needs the reason.
//
// Used on the Sales Invoice - MB items grid (the CKD chip) and on
// Motor Bike Stock > Technical Records (the CKD column). The page
// that opens it saves : this pop-up only asks and gives back
// { status, remarks } on (save).
//===============================================================

import
{
    ChangeDetectionStrategy,
    Component,
    EventEmitter,
    HostListener,
    Input,
    OnChanges,
    Output,
    SimpleChanges
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

export interface CkdStatusChange
{
    status:'Yes' | 'No';

    remarks:string;
}

@Component(
{
    selector:'app-ckd-status-dialog',

    standalone:true,

    imports:
    [
        CommonModule
    ],

    changeDetection:ChangeDetectionStrategy.OnPush,

    templateUrl:'./ckd-status-dialog.html',

    styleUrl:'./ckd-status-dialog.css'
})
export class CkdStatusDialogComponent
    implements OnChanges
{
    @Input()
    open = false;

    @Input()
    chassisNo = '';

    @Input()
    productName = '';

    // The status now : Yes / No
    @Input()
    status = 'No';

    // Saving : the buttons wait
    @Input()
    busy = false;

    @Output()
    save =
        new EventEmitter<CkdStatusChange>();

    @Output()
    closed =
        new EventEmitter<void>();

    pick:
        'Yes' | 'No' = 'No';

    remarks = '';

    get now():
        'Yes' | 'No'
    {
        return this.status === 'Yes' ? 'Yes' : 'No';
    }

    // Yes -> No : the reason is a must
    get needsReason():
        boolean
    {
        return this.now === 'Yes' && this.pick === 'No';
    }

    get canSave():
        boolean
    {
        return !this.busy
            && this.pick !== this.now
            && (!this.needsReason || !!this.remarks.trim());
    }

    ngOnChanges(changes: SimpleChanges):
        void
    {
        // opened : the other status is picked already
        if (changes['open'] && this.open)
        {
            this.pick =
                this.now === 'Yes' ? 'No' : 'Yes';

            this.remarks = '';
        }
    }

    choose(value: 'Yes' | 'No'):
        void
    {
        if (this.busy)
        {
            return;
        }

        this.pick = value;
    }

    // First letter capital, live (free-text rule 2026-11-27)
    onRemarks(event: Event):
        void
    {
        const input =
            event.target as HTMLInputElement;

        const value =
            input.value ?? '';

        const fixed =
            value.replace(/^(\s*)([a-z])/, (_m, space, letter) => space + letter.toUpperCase());

        if (fixed !== value)
        {
            const at =
                input.selectionStart;

            input.value = fixed;

            if (at !== null)
            {
                input.setSelectionRange(at, at);
            }
        }

        this.remarks = fixed;
    }

    onSave():
        void
    {
        if (!this.canSave)
        {
            return;
        }

        this.save.emit({ status:this.pick, remarks:this.remarks.trim() });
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

    @HostListener('document:keydown.escape')
    onEscape():
        void
    {
        if (this.open)
        {
            this.close();
        }
    }
}
