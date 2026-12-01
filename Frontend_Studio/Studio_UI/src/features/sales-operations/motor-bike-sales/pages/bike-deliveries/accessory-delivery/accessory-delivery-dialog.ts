//===============================================================
// Imports
//===============================================================

import
{
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Input,
    NgZone,
    OnChanges,
    OnDestroy,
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
    Subscription
}
from 'rxjs';

import { DatepickerComponent } from '../../../../../../shared/components/controls/datepicker/datepicker';
import { ToastService } from '../../../../../../shared/components/utilities/toast/toast.service';
import { ProgressDialogComponent } from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog';
import { ProgressDialogService } from '../../../../../../shared/components/utilities/progress-dialog/progress-dialog.service';
import { ProgressRunner } from '../../../../../../shared/components/utilities/progress-dialog/progress-runner';

import
{
    BikeAccessoryDelivery,
    BikeAccessorySheet,
    BikeAccessorySheetRow
}
from '../../../models/bike-deliveries.model';

import
{
    BikeDeliveriesService
}
from '../../../services/bike-deliveries.service';


function toDay(value: Date): string
{
    const pad = (n: number): string => String(n).padStart(2, '0');

    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function fromDay(text: string): Date
{
    const p = String(text ?? '').slice(0, 10).split('-').map(Number);

    return p.length === 3 && p.every(n => !isNaN(n)) ? new Date(p[0], p[1] - 1, p[2]) : new Date();
}


//===============================================================
// Accessories Delivery (owner 2026-12-01)
//
// Pop-up of one delivered bike : its free accessories that are
// still to hand over. The user ticks what goes now (All = every
// one that can go), gives the date and the receiver, and saves :
// one Accessories Delivery (ADL-000001) with its own challan.
// An item with no stock in the branch cannot be ticked.
//
// Used by the Bike Deliveries list and the View Bike Delivery
// page.
//===============================================================

@Component(
{
    selector:'accessory-delivery-dialog',
    standalone:true,
    imports:
    [
        CommonModule,
        DatepickerComponent,
        ProgressDialogComponent
    ],
    templateUrl:'./accessory-delivery-dialog.html',
    styleUrl:'./accessory-delivery-dialog.css'
})
export class AccessoryDeliveryDialog
implements OnChanges, OnDestroy
{
    private readonly service = inject(BikeDeliveriesService);

    private readonly toast = inject(ToastService);

    private readonly cdr = inject(ChangeDetectorRef);

    private readonly zone = inject(NgZone);

    // The AppCore progress dialog while the delivery is saved; the
    // Deliver button keeps its own look (owner 2026-12-01)
    private readonly progress =
        new ProgressRunner(inject(ProgressDialogService), () => this.cdr.detectChanges());

    // false : the page has its own <app-progress-dialog> already
    @Input()
    ownProgress =
        true;

    private request?:
        Subscription;

    private alive =
        true;

    // The screen is drawn again now, and once more on the next
    // turn : an answer of the server that lands in the middle of
    // another drawing is not lost (the pop-up stayed on "Loading")
    private redraw():
        void
    {
        this.zone.run(() =>
        {
            this.cdr.markForCheck();
            this.cdr.detectChanges();
        });

        window.setTimeout(() =>
        {
            if (this.alive)
            {
                this.zone.run(() =>
                {
                    this.cdr.markForCheck();
                    this.cdr.detectChanges();
                });
            }
        });
    }

    ngOnDestroy():
        void
    {
        this.alive = false;
        this.request?.unsubscribe();
    }

    // The bike's delivery (PublicId); '' = closed
    @Input()
    deliveryId =
        '';

    @Output()
    closed =
        new EventEmitter<void>();

    // Saved : the new accessories delivery
    @Output()
    delivered =
        new EventEmitter<BikeAccessoryDelivery>();

    loading =
        false;

    saving =
        false;

    sheet:
        BikeAccessorySheet | null = null;

    private ticked =
        new Set<number>();

    deliveryDate =
        '';

    // (kept as fields : a new Date on every drawing made the date
    // box see a change each time)
    dateValue:
        Date = new Date();

    minDate:
        Date | null = null;

    maxDate:
        Date = new Date();

    receivedBy:
        'Customer' | 'Nominee' = 'Customer';

    receiverName =
        '';

    receiverPhone =
        '';

    remarks =
        '';

    ngOnChanges(changes: SimpleChanges):
        void
    {
        if (changes['deliveryId'])
        {
            this.request?.unsubscribe();
            this.sheet = null;
            this.loading = false;
            this.saving = false;
            this.ticked.clear();

            if (this.deliveryId)
            {
                this.load();
            }
        }
    }

    private load():
        void
    {
        this.loading = true;
        this.receivedBy = 'Customer';
        this.receiverName = '';
        this.receiverPhone = '';
        this.remarks = '';

        const wanted =
            this.deliveryId;

        this.request =
            this.service
            .getAccessorySheet(wanted)
            .subscribe(
            {
                next:sheet =>
                {
                    if (wanted !== this.deliveryId)
                    {
                        return;
                    }

                    this.deliveryDate = sheet.Today || toDay(new Date());
                    this.dateValue = fromDay(this.deliveryDate);
                    this.minDate = sheet.BikeDeliveryDate ? fromDay(sheet.BikeDeliveryDate) : null;
                    this.maxDate = sheet.Today ? fromDay(sheet.Today) : new Date();
                    this.sheet = sheet;
                    this.loading = false;
                    this.redraw();
                },
                error:error =>
                {
                    this.loading = false;
                    this.toast.error('Error', error?.error?.message ?? 'The pending accessories could not be loaded.');
                    this.close();
                    this.redraw();
                }
            });
    }

    get rows(): BikeAccessorySheetRow[]
    {
        return this.sheet?.Rows ?? [];
    }

    // The stock an item can still take : the branch's stock less
    // what the rows ticked above it (same accessory) take
    canTick(row: BikeAccessorySheetRow): boolean
    {
        if (row.Reserved)
        {
            return true;
        }

        const before =
            this.rows
                .filter(x => x !== row && !x.Reserved && x.AccessoryId === row.AccessoryId && this.ticked.has(x.BikeGiftIssueId))
                .reduce((sum, x) => sum + x.Quantity, 0);

        return row.OnHand - before >= row.Quantity;
    }

    isTicked(row: BikeAccessorySheetRow): boolean
    {
        return this.ticked.has(row.BikeGiftIssueId);
    }

    toggle(row: BikeAccessorySheetRow):
        void
    {
        if (this.ticked.has(row.BikeGiftIssueId))
        {
            this.ticked.delete(row.BikeGiftIssueId);
        }
        else if (this.canTick(row))
        {
            this.ticked.add(row.BikeGiftIssueId);
        }

        this.cdr.detectChanges();
    }

    stockText(row: BikeAccessorySheetRow): string
    {
        return row.Reserved ? 'Kept aside' : `Stock ${row.OnHand}`;
    }

    get tickedCount(): number
    {
        return this.rows.filter(x => this.ticked.has(x.BikeGiftIssueId)).length;
    }

    get readyCount(): number
    {
        return this.rows.filter(x => x.Reserved || x.OnHand >= x.Quantity).length;
    }

    get allTicked(): boolean
    {
        return this.tickedCount > 0 && this.rows.every(x => this.ticked.has(x.BikeGiftIssueId) || !this.canTick(x));
    }

    // All : every item that can go now; again : none
    tickAll():
        void
    {
        if (this.allTicked)
        {
            this.ticked.clear();
        }
        else
        {
            for (const row of this.rows)
            {
                if (!this.ticked.has(row.BikeGiftIssueId) && this.canTick(row))
                {
                    this.ticked.add(row.BikeGiftIssueId);
                }
            }
        }

        this.cdr.detectChanges();
    }

    onDate(value: Date):
        void
    {
        this.dateValue = value;
        this.deliveryDate = toDay(value);
    }

    setReceivedBy(value: 'Customer' | 'Nominee'):
        void
    {
        this.receivedBy = value;
        this.cdr.detectChanges();
    }

    onName(event: Event):
        void
    {
        this.receiverName = (event.target as HTMLInputElement).value;
    }

    onPhone(event: Event):
        void
    {
        const input = event.target as HTMLInputElement;

        input.value = input.value.replace(/\D/g, '').slice(0, 11);

        this.receiverPhone = input.value;
    }

    // First letter capital, live (owner rule for free text boxes)
    onRemarks(event: Event):
        void
    {
        const input = event.target as HTMLInputElement;

        if (input.value.length > 0 && input.value[0] !== input.value[0].toUpperCase())
        {
            const at = input.selectionStart;

            input.value = input.value[0].toUpperCase() + input.value.slice(1);

            input.setSelectionRange(at, at);
        }

        this.remarks = input.value;
    }

    get canSave(): boolean
    {
        return !this.saving
            && this.tickedCount > 0
            && (this.receivedBy === 'Customer' || (this.receiverName.trim().length > 0 && /^01\d{9}$/.test(this.receiverPhone)));
    }

    get saveHint(): string
    {
        if (this.tickedCount === 0)
        {
            return this.readyCount === 0 ? 'No stock yet for any of these accessories.' : 'Tick what you hand over now.';
        }

        if (this.receivedBy === 'Nominee' && !this.canSave)
        {
            return 'Nominee : give the receiver\'s name and phone (01XXXXXXXXX).';
        }

        const left = this.rows.length - this.tickedCount;

        return left > 0 ? `${left} will stay pending.` : 'Everything is cleared with this delivery.';
    }

    save():
        void
    {
        if (!this.canSave || !this.sheet)
        {
            return;
        }

        this.saving = true;

        const count =
            this.tickedCount;

        this.progress
            .run(
                'Accessories Delivery',
                `Delivering ${count} accessor${count === 1 ? 'y' : 'ies'}...`,
                'Accessories delivered.',
                this.service
            .giveAccessories(
                this.sheet.DeliveryPublicId,
                {
                    DeliveryDate:this.deliveryDate,
                    ReceivedBy:this.receivedBy,
                    ReceiverName:this.receiverName.trim(),
                    ReceiverPhone:this.receiverPhone,
                    Remarks:this.remarks.trim(),
                    GiftIssueIds:this.rows.filter(x => this.ticked.has(x.BikeGiftIssueId)).map(x => x.BikeGiftIssueId)
                }))
            .subscribe(
            {
                next:result =>
                {
                    this.saving = false;
                    this.zone.run(() => this.delivered.emit(result));
                },
                error:error =>
                {
                    this.saving = false;
                    this.toast.error('Error', error?.error?.message ?? 'The accessories could not be delivered.');
                    this.redraw();
                }
            });
    }

    close():
        void
    {
        if (!this.saving)
        {
            this.closed.emit();
        }
    }
}
