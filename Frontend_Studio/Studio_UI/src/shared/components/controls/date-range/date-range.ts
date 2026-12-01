//===============================================================
// Date Range (shared; owner 2026-12-01)
//---------------------------------------------------------------
// The From / To dates of an operational list page. Rule of every
// such list :
//   - it opens on the current calendar month;
//   - the search box does NOT follow the dates : a search looks
//     in the whole data (the page sends no dates while a search
//     text is typed - rangeForQuery);
//   - documents still open (Draft, Approved, ...) show whatever
//     their date : the list's own server / filter keeps them.
//
//   <app-date-range
//       [from]="dateFrom" [to]="dateTo"
//       [searching]="!!searchText.trim()"
//       (rangeChange)="onRangeChange($event)">
//   </app-date-range>
//===============================================================

import
{
    Component,
    EventEmitter,
    Input,
    Output
}
from '@angular/core';

import
{
    DatepickerComponent
}
from '../datepicker/datepicker';


export interface DateRange
{
    from:Date | null;
    to:Date | null;
}

// The first and the last day of the calendar month of a day
export function currentMonthRange
(
    base:Date = new Date()
):
    DateRange
{
    return {
        from:new Date(base.getFullYear(), base.getMonth(), 1),
        to:new Date(base.getFullYear(), base.getMonth() + 1, 0)
    };
}

// 2026-12-01 ('' = no date)
export function isoDay
(
    value:Date | null | undefined
):
    string
{
    if (!value || Number.isNaN(value.getTime()))
    {
        return '';
    }

    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

// The dates a list sends to its server : none while searching
export function rangeForQuery
(
    searchText:string,
    range:DateRange
):
    { from:string; to:string }
{
    return (searchText ?? '').trim()
        ? { from:'', to:'' }
        : { from:isoDay(range.from), to:isoDay(range.to) };
}

// A list filtered on the screen : is the day (2026-12-01...) of a
// row inside the range ? An empty end is open.
export function inDateRange
(
    day:string | null | undefined,
    range:DateRange
):
    boolean
{
    const text =
        String(day ?? '').slice(0, 10);

    const from =
        isoDay(range.from);

    const to =
        isoDay(range.to);

    if (!text)
    {
        return !from && !to;
    }

    return (!from || text >= from) && (!to || text <= to);
}


@Component
({
    selector:'app-date-range',

    standalone:true,

    imports:
    [
        DatepickerComponent
    ],

    templateUrl:'./date-range.html',

    styleUrl:'./date-range.css'
})

export class DateRangeComponent
{
    @Input()
    from:
        Date | null = null;

    @Input()
    to:
        Date | null = null;

    // A search text is typed : the dates are not used now
    @Input()
    searching = false;

    @Output()
    rangeChange =
        new EventEmitter<DateRange>();

    private valid
    (
        value:
            Date | null
    ):
        Date | null
    {
        return value instanceof Date && !Number.isNaN(value.getTime())
            ? value
            : null;
    }

    // A From after the To moves the To, and the other way round
    onFrom
    (
        value:
            Date | null
    ):
        void
    {
        const from =
            this.valid(value);

        const to =
            from && this.to && from > this.to ? from : this.to;

        this.rangeChange.emit({ from, to });
    }

    onTo
    (
        value:
            Date | null
    ):
        void
    {
        const to =
            this.valid(value);

        const from =
            to && this.from && to < this.from ? to : this.from;

        this.rangeChange.emit({ from, to });
    }

    get isThisMonth():
        boolean
    {
        const month =
            currentMonthRange();

        return isoDay(this.from) === isoDay(month.from) && isoDay(this.to) === isoDay(month.to);
    }

    get hasDates():
        boolean
    {
        return !!this.from || !!this.to;
    }

    thisMonth():
        void
    {
        this.rangeChange.emit(currentMonthRange());
    }

    allDates():
        void
    {
        this.rangeChange.emit({ from:null, to:null });
    }
}
