//===============================================================
// HR dates : now shared (2026-11-27). The helpers live in
// shared/utils/date-text; these names stay for the HR pages.
//===============================================================

export
{
    textToDate as hrToDate,
    dateToText as hrToText,
    dateEvent as hrDateEvent,
    monthToDate as hrMonthToDate,
    monthEvent as hrMonthEvent
}
from '../../../shared/utils/date-text';
