//===============================================================
// Lifting : figures and months shared by the list, the form and
// the print (owner 2026-12-08)
//===============================================================

import
{
    LiftingAnalysis,
    LiftingAnalysisLine,
    LiftingKind,
    LiftingMeasure
}
from './lifting.model';


//===============================================================
// Numbers
//===============================================================

// units and taka are both shown whole (targets are round)
export function amountText
(
    value:
        number
):
    string
{
    return (Number(value) || 0).toLocaleString(
        'en-US',
        {
            minimumFractionDigits:0,
            maximumFractionDigits:0
        });
}

export function signedText
(
    value:
        number
):
    string
{
    const n =
        Number(value) || 0;

    if (n === 0)
    {
        return '0';
    }

    return (n > 0 ? '+' : '−') + amountText(Math.abs(n));
}

export function percentText
(
    value:
        number | null
):
    string
{
    return value === null || value === undefined
        ? '-'
        : `${Number(value).toFixed(Math.abs(value) >= 100 ? 0 : 1)}%`;
}

// % of the target reached ; null = no target
export function achievementOf
(
    target:
        number,
    actual:
        number
):
    number | null
{
    return target > 0
        ? actual / target * 100
        : null;
}

// growth on last year ; null = nothing last year
export function growthOf
(
    actual:
        number,
    lastYear:
        number
):
    number | null
{
    return lastYear > 0
        ? (actual - lastYear) / lastYear * 100
        : null;
}

// 0..100 for a progress bar
export function barOf
(
    pct:
        number | null
):
    number
{
    return pct === null ? 0 : Math.max(0, Math.min(100, pct));
}


//===============================================================
// Months : 'yyyy-MM-01' keys
//===============================================================

const MONTH_NAMES =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthKey
(
    year:
        number,
    month:
        number
):
    string
{
    // month : 1..12, any overflow folds into the year
    const index =
        year * 12 + (month - 1);

    const y =
        Math.floor(index / 12);

    const m =
        index - y * 12 + 1;

    return `${y}-${String(m).padStart(2, '0')}-01`;
}

export function toMonthKey
(
    value:
        string | null | undefined
):
    string
{
    const text =
        String(value ?? '').substring(0, 10);

    const match =
        /^(\d{4})-(\d{2})/.exec(text);

    return match ? `${match[1]}-${match[2]}-01` : '';
}

export function thisMonth():
    string
{
    const now =
        new Date();

    return monthKey(now.getFullYear(), now.getMonth() + 1);
}

export function addMonths
(
    key:
        string,
    count:
        number
):
    string
{
    const k =
        toMonthKey(key);

    if (!k)
    {
        return '';
    }

    return monthKey(Number(k.substring(0, 4)), Number(k.substring(5, 7)) + count);
}

export function monthLabel
(
    key:
        string
):
    string
{
    const k =
        toMonthKey(key);

    return k
        ? `${MONTH_NAMES[Number(k.substring(5, 7)) - 1]} ${k.substring(0, 4)}`
        : '';
}

// the 12 months of a target year
export function yearMonths
(
    startKey:
        string
):
    string[]
{
    const k =
        toMonthKey(startKey);

    return k
        ? Array.from({ length:12 }, (_, i) => addMonths(k, i))
        : [];
}

export function yearText
(
    startKey:
        string
):
    string
{
    const k =
        toMonthKey(startKey);

    return k ? `${monthLabel(k)} - ${monthLabel(addMonths(k, 11))}` : '';
}


//===============================================================
// The page's Analysis : liftings (with their model / segment
// lines) grouped by kind
//===============================================================

export interface LiftingFigures
{
    target:number;
    actual:number;
    lastYear:number;
}

export interface LiftingAnalysisRow
{
    key:string;
    level:'group' | 'child' | 'total';
    publicId:string;
    name:string;
    sub:string;
    // LFT-MB-000001 · Jan 2026 - Dec 2026
    code:string;
    month:LiftingFigures;
    ytd:LiftingFigures;
    yearTarget:number;
}

export interface LiftingAnalysisBlock
{
    line:LiftingAnalysisRow;
    children:LiftingAnalysisRow[];
}

export interface LiftingAnalysisSection
{
    kind:LiftingKind;
    title:string;
    head:string;
    blocks:LiftingAnalysisBlock[];
    total:LiftingAnalysisRow;
}

function figuresOf
(
    l:
        LiftingAnalysisLine,
    measure:
        LiftingMeasure
):
    { month:LiftingFigures; ytd:LiftingFigures; yearTarget:number }
{
    const q =
        measure === 'qty';

    const n =
        (v: number) => Number(v) || 0;

    return {
        month:
        {
            target:n(q ? l.MonthTargetQty : l.MonthTargetAmount),
            actual:n(q ? l.MonthActualQty : l.MonthActualAmount),
            lastYear:n(q ? l.MonthLastQty : l.MonthLastAmount)
        },
        ytd:
        {
            target:n(q ? l.YtdTargetQty : l.YtdTargetAmount),
            actual:n(q ? l.YtdActualQty : l.YtdActualAmount),
            lastYear:n(q ? l.YtdLastQty : l.YtdLastAmount)
        },
        yearTarget:n(q ? l.YearTargetQty : l.YearTargetAmount)
    };
}

function zero():
    LiftingFigures
{
    return { target:0, actual:0, lastYear:0 };
}

export function analysisSections
(
    data:
        LiftingAnalysis | null,
    measure:
        LiftingMeasure
):
    LiftingAnalysisSection[]
{
    const sections:
        LiftingAnalysisSection[] = [];

    for (const kind of ['BRAND', 'CENTRE'] as LiftingKind[])
    {
        const lines =
            (data?.Lines ?? []).filter(l => (l.TargetKind || 'BRAND') === kind);

        if (lines.length === 0 && (kind === 'CENTRE' || sections.length > 0))
        {
            continue;
        }

        const total:
            LiftingAnalysisRow =
        {
            key:`${kind}-total`,
            level:'total',
            publicId:'',
            name:'Total',
            sub:'',
            code:'',
            month:zero(),
            ytd:zero(),
            yearTarget:0
        };

        const blocks:
            LiftingAnalysisBlock[] = [];

        for (const l of lines)
        {
            const f =
                figuresOf(l, measure);

            if (l.IsTotal)
            {
                const row:
                    LiftingAnalysisRow =
                {
                    key:`L${l.LiftingId}`,
                    level:'group',
                    publicId:l.PublicId,
                    name:kind === 'CENTRE' ? l.BranchName : l.BrandName,
                    sub:kind === 'CENTRE'
                        ? 'Service centre'
                        : (l.SupplierName || l.SupplierCode || 'Every supplier'),
                    code:`${l.LiftingNo} · ${l.TargetYearText}`,
                    ...f
                };

                blocks.push({ line:row, children:[] });

                for (const part of ['month', 'ytd'] as const)
                {
                    total[part].target += row[part].target;
                    total[part].actual += row[part].actual;
                    total[part].lastYear += row[part].lastYear;
                }

                total.yearTarget += row.yearTarget;
            }
            else if (blocks.length > 0)
            {
                blocks[blocks.length - 1].children.push
                ({
                    key:`L${l.LiftingId}m${l.ModelId}s${l.Segment}`,
                    level:'child',
                    publicId:l.PublicId,
                    name:l.ModelName || l.Segment || '-',
                    sub:'',
                    code:'',
                    ...f
                });
            }
        }

        sections.push
        ({
            kind,
            title:kind === 'CENTRE' ? 'Service Centres' : 'Brands',
            head:kind === 'CENTRE' ? 'Service Centre' : 'Brand · Supplier',
            blocks,
            total
        });
    }

    return sections;
}
