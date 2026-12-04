//===============================================================
// Imports
//===============================================================

import
{
    Component,
    OnInit,
    OnChanges,
    SimpleChanges,
    Input,
    Output,
    EventEmitter,
    ChangeDetectorRef,
    inject
}
from '@angular/core';

import
{
    CommonModule
}
from '@angular/common';

//===============================================================
// Shared Components
//===============================================================

import
{
    PageHeaderComponent
}
from '../../../../../../shared/components/layout/page-header/page-header';

import
{
    PageToolbarComponent
}
from '../../../../../../shared/components/layout/page-toolbar/page-toolbar';

import
{
    CommandCenterComponent
}
from '../../../../../../shared/components/utilities/command-center/command-center';

import
{
    ControlTabsComponent,
    ControlTab
}
from '../../../../../../shared/components/controls/control-tabs/control-tabs';

import
{
    PageCanvasComponent
}
from '../../../../../../shared/components/layout/page-canvas/page-canvas';

import
{
    ToastService
}
from '../../../../../../shared/components/utilities/toast/toast.service';

import
{
    ConfirmDialogService
}
from '../../../../../../shared/components/utilities/confirm-dialog/confirm-dialog.service';

//===============================================================
// Models
//===============================================================

import
{
    ServicePolicySchedule,
    SERVICE_TYPES,
    DAYS_PER_YEAR
}
from '../../../models/service-policy.model';

import
{
    renumberSchedule,
    scheduleSummary
}
from '../../../models/service-policy-schedule.util';

//===============================================================
// Component
//
// SERVICE SCHEDULE page of a Service Policy.
//
// Opened from the Service Policy form (command center :
// "Schedule"), it replaces the form on screen and works on a
// copy of the rows : Apply hands them back to the form, Back
// discards. The form saves them with the policy.
//
// Layout : Quick Fill (left) and the schedule table (right),
// side by side in the canvas.
//
// Row 1 is due after the sale date, every other row after the
// previous service. Only the time gap controls the schedule
// (owner 2026-12-04 : no km, no warranty limit); it is typed in
// days or in months (1 month = 30 days) and kept in days.
//===============================================================

// A gap typed in months is kept in days
const DAYS_PER_MONTH =
    30;

@Component(
{
    selector:'service-schedule',

    standalone:true,

    // Embedded : the cards fill the form step, level with the
    // workspace panel on the right
    host:
    {
        '[class.ss-host-embedded]':'embedded'
    },

    imports:
    [
        CommonModule,
        PageHeaderComponent,
        PageToolbarComponent,
        CommandCenterComponent,
        ControlTabsComponent,
        PageCanvasComponent
    ],

    templateUrl:'./service-schedule.html',

    styleUrls:
    [
        './service-schedule.css'
    ]
})

export class ServiceScheduleComponent
implements OnInit, OnChanges
{
    //===========================================================
    // Dependency Injection
    //===========================================================

    private readonly toast =
        inject(ToastService);

    private readonly confirmDialog =
        inject(ConfirmDialogService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    //===========================================================
    // Inputs / Outputs
    //===========================================================

    // The policy's current rows (a copy is edited here)
    @Input()
    schedules:
        ServicePolicySchedule[] =
        [];

    @Input()
    brandName:
        string =
        '';

    @Input()
    policyCode:
        string =
        '';

    @Input()
    readonly:
        boolean =
        false;

    // Embedded in step 2 of the Service Policy form (owner
    // 2026-12-04) : no page header, no Apply; every change is
    // sent to the form at once (changed)
    @Input()
    embedded:
        boolean =
        false;

    // Embedded : which part is shown ("setup" = Schedule Setup and
    // Summary, "rows" = the schedule table)
    @Input()
    part:
        'setup' | 'rows' =
        'rows';

    @Output()
    changed =
        new EventEmitter<ServicePolicySchedule[]>();

    private loading:
        boolean =
        false;

    // Apply : the edited rows
    @Output()
    applied =
        new EventEmitter<ServicePolicySchedule[]>();

    // Back (nothing applied)
    @Output()
    closed =
        new EventEmitter<void>();

    //===========================================================
    // State
    //===========================================================

    rows:
        ServicePolicySchedule[] =
        [];

    // Standard due day after sale for each row
    dueDays:
        number[] =
        [];

    private original:
        string =
        '';

    readonly serviceTypes:
        readonly string[] =
        SERVICE_TYPES;

    selectedTab:
        string =
        'schedule';

    get tabs():
        ControlTab[]
    {
        return [
            {
                id:'schedule',
                label:`Service Schedule (${this.rows.length})`
            }
        ];
    }

    get subtitle():
        string
    {
        return [
            this.policyCode,
            this.brandName
        ]
        .filter(value => !!value)
        .join(' · ')
        ||
        'Free and paid services of the policy';
    }

    // Standard due day of the last service of the schedule
    get lastDay():
        number
    {
        return this.dueDays[this.rows.length - 1] ?? 0;
    }

    get summary():
        string
    {
        return scheduleSummary(
            this.rows
        );
    }

    get freeCount():
        number
    {
        return this.rows.filter(row => row.ServiceType === 'Free').length;
    }

    get paidCount():
        number
    {
        return this.rows.length - this.freeCount;
    }

    get lastFreeDay():
        number
    {
        let last =
            0;

        this.rows.forEach(
            (row, index) =>
            {
                if
                (
                    row.ServiceType === 'Free'
                )
                {
                    last =
                        this.dueDays[index] ?? 0;
                }
            }
        );

        return last;
    }

    get hasChanges():
        boolean
    {
        return JSON.stringify(this.rows) !== this.original;
    }

    //===========================================================
    // Initialize
    //===========================================================

    ngOnInit():
        void
    {
        this.load();
    }

    // Embedded : the form loaded another policy or cleared the rows
    ngOnChanges
    (
        changes:
            SimpleChanges
    ):
        void
    {
        if
        (
            this.embedded
            &&
            changes['schedules']
            &&
            !changes['schedules'].firstChange
            &&
            JSON.stringify(this.schedules ?? []) !== JSON.stringify(this.rows)
        )
        {
            this.load();
        }
    }

    private load():
        void
    {
        this.loading =
            true;

        this.init();

        this.loading =
            false;

        // the setup boxes are filled after the rows were drawn
        this.cdr.detectChanges();
    }

    private init():
        void
    {
        this.rows =
            (this.schedules ?? []).map(
                row =>
                ({
                    ...row
                })
            );

        this.refresh();

        this.original =
            JSON.stringify(
                this.rows
            );

        // Embedded : the form was cleared
        if
        (
            this.embedded
            &&
            !this.rows.length
        )
        {
            this.quickFill.TotalServices =
                0;

            this.quickFill.FreePositions =
                '';

            this.quickFill.FreeServices =
                0;

            this.quickFill.PaidServices =
                0;
        }

        // Quick Fill starts from the current rows when there are some
        if
        (
            this.rows.length
        )
        {
            this.quickFill.TotalServices =
                this.rows.length;

            this.quickFill.FreeServices =
                this.rows.filter(row => row.ServiceType === 'Free').length;

            this.quickFill.PaidServices =
                this.rows.length - this.quickFill.FreeServices;

            this.quickFill.FreePositions =
                this.compactPositions(
                    this.rows
                        .map((row, index) => row.ServiceType === 'Free' ? index + 1 : 0)
                        .filter(position => position > 0)
                );

            this.quickFill.FirstDays =
                this.rows[0].IntervalDays;

            if
            (
                this.rows.length > 1
            )
            {
                this.quickFill.OtherDays =
                    this.rows[1].IntervalDays;
            }

            this.quickFill.GraceDays =
                this.rows[0].GraceDays;

            // the amount of the first free / first paid service
            this.quickFill.FreeAmount =
                this.rows.find(row => row.ServiceType === 'Free')?.Amount ?? 0;

            this.quickFill.PaidAmount =
                this.rows.find(row => row.ServiceType !== 'Free')?.Amount ?? 0;
        }
        else
        {
            this.quickFill.FreeAmount =
                0;

            this.quickFill.PaidAmount =
                0;
        }
    }

    //===========================================================
    // Helpers
    //===========================================================

    private refresh():
        void
    {
        this.dueDays =
            renumberSchedule(
                this.rows
            );

        if
        (
            this.embedded
            &&
            !this.loading
        )
        {
            this.changed.emit(
                this.rows.map(
                    row =>
                    ({
                        ...row
                    })
                )
            );
        }

        this.cdr.detectChanges();
    }

    numberText
    (
        value:
            number
    ):
        string
    {
        return value
            ? String(value)
            : '';
    }

    private toNumber
    (
        value:
            any,

        maxDigits:
            number
    ):
        number
    {
        const digits =
            String(value ?? '')
                .replace(/[^0-9]/g, '')
                .substring(0, maxDigits);

        return digits
            ? Number(digits)
            : 0;
    }

    dueAfterText
    (
        index:
            number
    ):
        string
    {
        return index === 0
            ? 'Sale Date'
            : this.rows[index - 1]?.ServiceName ?? '';
    }

    // Whole months of a gap in days (1 month = 30 days); blank
    // when the days are not a round number of months
    monthsText
    (
        days:
            number
    ):
        string
    {
        return days > 0 && days % DAYS_PER_MONTH === 0
            ? String(days / DAYS_PER_MONTH)
            : '';
    }

    //===========================================================
    // Row Editing
    //===========================================================

    private newRow
    (
        type:
            string,

        days:
            number,

        grace:
            number,

        amount:
            number =
            0
    ):
        ServicePolicySchedule
    {
        return {
            ServicePolicyScheduleId:0,
            SequenceNo:0,
            ServiceType:type,
            ServiceTypeNo:0,
            ServiceName:'',
            IntervalDays:days,
            IntervalKm:0,
            GraceDays:grace,
            Amount:amount
        };
    }

    addRow():
        void
    {
        const last =
            this.rows[this.rows.length - 1];

        this.rows.push(
            this.newRow(
                'Paid',
                last?.IntervalDays ?? this.quickFill.OtherDays,
                last?.GraceDays ?? this.quickFill.GraceDays,
                this.quickFill.PaidAmount
            )
        );

        this.refresh();
    }

    removeRow
    (
        index:
            number
    ):
        void
    {
        this.rows.splice(
            index,
            1
        );

        this.refresh();
    }

    moveRow
    (
        index:
            number,

        step:
            number
    ):
        void
    {
        const target =
            index + step;

        if
        (
            target < 0
            ||
            target >= this.rows.length
        )
        {
            return;
        }

        [this.rows[index], this.rows[target]] =
            [this.rows[target], this.rows[index]];

        this.refresh();
    }

    onTypeChange
    (
        row:
            ServicePolicySchedule,

        value:
            string
    ):
        void
    {
        row.ServiceType =
            value === 'Paid'
                ? 'Paid'
                : 'Free';

        // the amount of the other type does not fit : take the
        // standard amount of the new type
        row.Amount =
            row.ServiceType === 'Free'
                ? this.quickFill.FreeAmount
                : this.quickFill.PaidAmount;

        this.refresh();
    }

    // Amount of one service (whole taka)
    onRowAmount
    (
        row:
            ServicePolicySchedule,

        value:
            any
    ):
        void
    {
        row.Amount =
            this.toNumber(
                value,
                8
            );

        this.refresh();
    }

    onRowNumber
    (
        row:
            ServicePolicySchedule,

        field:
            'IntervalDays' | 'GraceDays',

        value:
            any
    ):
        void
    {
        row[field] =
            this.toNumber(
                value,
                4
            );

        this.refresh();
    }

    // Gap typed in months : kept as days
    onRowMonths
    (
        row:
            ServicePolicySchedule,

        value:
            any
    ):
        void
    {
        row.IntervalDays =
            this.toNumber(
                value,
                2
            ) * DAYS_PER_MONTH;

        this.refresh();
    }

    //===========================================================
    // QUICK FILL
    //
    // Total services, which positions are Free (the rest are
    // Paid), the gap for the 1st service and for the others, and
    // the grace days. Generate replaces all rows.
    //===========================================================

    quickFill =
    {
        TotalServices:0,
        FreePositions:'',
        // Embedded (Schedule Setup) : typed counts, free first
        FreeServices:0,
        PaidServices:0,
        FirstDays:30,
        OtherDays:60,
        GraceDays:0,
        // Owner 2026-12-04 : standard amount of a free service
        // (Brand Reimbursement) and of a paid one (Customer Charge)
        FreeAmount:0,
        PaidAmount:0
    };

    // A standard amount goes to every service of its type; the
    // schedule itself is not built again
    onQuickFillAmount
    (
        field:
            'FreeAmount' | 'PaidAmount',

        value:
            any
    ):
        void
    {
        if
        (
            this.readonly
        )
        {
            return;
        }

        const amount =
            this.toNumber(
                value,
                8
            );

        this.quickFill[field] =
            amount;

        this.rows
            .filter(
                row =>
                    (row.ServiceType === 'Free') === (field === 'FreeAmount')
            )
            .forEach(
                row =>
                    row.Amount =
                        amount
            );

        this.refresh();
    }

    onQuickFillNumber
    (
        field:
            'TotalServices' | 'FreeServices' | 'PaidServices' | 'FirstDays' | 'OtherDays' | 'GraceDays',

        value:
            any
    ):
        void
    {
        this.quickFill[field] =
            this.toNumber(
                value,
                field === 'TotalServices' || field === 'FreeServices' || field === 'PaidServices' ? 2 : 4
            );

        this.autoBuild();

        this.cdr.detectChanges();
    }

    // Gap typed in months : kept as days
    onQuickFillMonths
    (
        field:
            'FirstDays' | 'OtherDays',

        value:
            any
    ):
        void
    {
        this.quickFill[field] =
            this.toNumber(
                value,
                2
            ) * DAYS_PER_MONTH;

        this.autoBuild();

        this.cdr.detectChanges();
    }

    onQuickFillPositions
    (
        value:
            any
    ):
        void
    {
        // digits, commas, spaces and ranges like 1-3
        this.quickFill.FreePositions =
            String(value ?? '')
                .replace(/[^0-9,\-\s]/g, '');

        this.autoBuild();

        this.cdr.detectChanges();
    }

    //===========================================================
    // Embedded : the schedule is built from the setup as it is
    // typed (owner 2026-12-04 : no Generate button). The rows can
    // then be adjusted one by one in the Service Schedule step;
    // a later change of the setup builds them again.
    //===========================================================

    private autoBuild():
        void
    {
        if
        (
            !this.embedded
            ||
            this.readonly
        )
        {
            return;
        }

        // Free services first, then the paid ones (60 at most)
        const free =
            Math.min(
                this.quickFill.FreeServices,
                60
            );

        const total =
            Math.min(
                free + this.quickFill.PaidServices,
                60
            );

        this.quickFill.TotalServices =
            total;

        this.rows =
            Array.from(
                { length:total },
                (_, index) =>
                    this.newRow(
                        index < free
                            ? 'Free'
                            : 'Paid',
                        index === 0
                            ? this.quickFill.FirstDays
                            : this.quickFill.OtherDays,
                        this.quickFill.GraceDays,
                        index < free
                            ? this.quickFill.FreeAmount
                            : this.quickFill.PaidAmount
                    )
            );

        this.refresh();
    }

    // "1-3, 5, 7, 13" -> [1, 2, 3, 5, 7, 13]
    private parsePositions
    (
        text:
            string
    ):
        number[]
    {
        const result =
            new Set<number>();

        for
        (
            const part
            of text.split(',')
        )
        {
            const range =
                part
                    .trim()
                    .split('-')
                    .map(value => Number(value.trim()))
                    .filter(value => value > 0);

            if
            (
                range.length === 1
            )
            {
                result.add(range[0]);
            }
            else if
            (
                range.length === 2
                &&
                range[0] <= range[1]
            )
            {
                for
                (
                    let n = range[0];
                    n <= range[1];
                    n++
                )
                {
                    result.add(n);
                }
            }
        }

        return [...result].sort((a, b) => a - b);
    }

    // [1, 2, 3, 5, 7, 13] -> "1-3, 5, 7, 13"
    private compactPositions
    (
        positions:
            number[]
    ):
        string
    {
        const parts:
            string[] =
            [];

        let start =
            0;

        positions.forEach(
            (position, index) =>
            {
                const next =
                    positions[index + 1];

                if
                (
                    !start
                )
                {
                    start =
                        position;
                }

                if
                (
                    next !== position + 1
                )
                {
                    parts.push(
                        start === position
                            ? `${position}`
                            : `${start}-${position}`
                    );

                    start =
                        0;
                }
            }
        );

        return parts.join(', ');
    }

    get freePositionCount():
        number
    {
        return this.parsePositions(
            this.quickFill.FreePositions
        )
        .filter(
            position =>
                position <= this.quickFill.TotalServices
        )
        .length;
    }

    generate():
        void
    {
        if
        (
            this.readonly
        )
        {
            return;
        }

        const total =
            this.quickFill.TotalServices;

        if
        (
            total < 1
            ||
            total > 60
        )
        {
            this.toast.error(
                'Quick Fill',
                'Total Services must be between 1 and 60.'
            );

            return;
        }

        if
        (
            !(this.quickFill.FirstDays > 0)
            ||
            !(this.quickFill.OtherDays > 0)
        )
        {
            this.toast.error(
                'Quick Fill',
                'Enter the due days for the 1st service and for the others.'
            );

            return;
        }

        const freePositions =
            this.parsePositions(
                this.quickFill.FreePositions
            );

        if
        (
            freePositions.some(position => position > total)
        )
        {
            this.toast.error(
                'Quick Fill',
                `Free positions must be between 1 and ${total}.`
            );

            return;
        }

        const build =
            (): void =>
            {
                this.rows =
                    Array.from(
                        { length:total },
                        (_, index) =>
                            this.newRow(
                                freePositions.includes(index + 1)
                                    ? 'Free'
                                    : 'Paid',
                                index === 0
                                    ? this.quickFill.FirstDays
                                    : this.quickFill.OtherDays,
                                this.quickFill.GraceDays
                            )
                    );

                this.refresh();

                this.toast.success(
                    'Quick Fill',
                    `${total} services generated. Adjust any row if needed.`
                );
            };

        if
        (
            !this.rows.length
        )
        {
            build();

            return;
        }

        this.confirmDialog.open(
            'Replace Schedule',
            `Replace the current ${this.rows.length} services with ${total} new ones?`,
            () =>
                setTimeout(
                    () =>
                        build()
                ),
            'Replace',
            'Cancel',
            'primary'
        );
    }

    //===========================================================
    // Clear (all rows)
    //===========================================================

    clearRows():
        void
    {
        if
        (
            this.readonly
            ||
            !this.rows.length
        )
        {
            return;
        }

        this.confirmDialog.open(
            'Clear Schedule',
            'Remove all services from the schedule?',
            () =>
                setTimeout(
                    () =>
                    {
                        this.rows =
                            [];

                        this.refresh();
                    }
                ),
            'Clear',
            'Cancel',
            'primary'
        );
    }

    //===========================================================
    // Apply / Back
    //===========================================================

    apply():
        void
    {
        if
        (
            this.readonly
        )
        {
            this.closed.emit();

            return;
        }

        if
        (
            !this.rows.length
        )
        {
            this.toast.error(
                'Validation',
                'The schedule is required. Add at least one service.'
            );

            return;
        }

        const badRow =
            this.rows.findIndex(
                row =>
                    !(row.IntervalDays > 0)
            );

        if
        (
            badRow >= 0
        )
        {
            this.toast.error(
                'Validation',
                `Service #${badRow + 1} : enter Due After (Days).`
            );

            return;
        }

        this.applied.emit(
            this.rows.map(
                row =>
                ({
                    ...row
                })
            )
        );
    }

    back():
        void
    {
        if
        (
            this.readonly
            ||
            !this.hasChanges
        )
        {
            this.closed.emit();

            return;
        }

        this.confirmDialog.open(
            'Discard Changes',
            'The schedule changes have not been applied. Go back without them?',
            () =>
                this.closed.emit(),
            'Discard',
            'Stay',
            'primary'
        );
    }
}