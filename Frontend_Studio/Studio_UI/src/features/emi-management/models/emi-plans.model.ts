//===============================================================
// EMI Plans (EMI Management > EMI Setup, hand-written page :
// NEVER run Code Sync for it). The rules of the company's own
// instalments (In-House EMI) :
//   interest  Flat (on the whole financed amount for the whole
//             time) / Reducing (on what is still unpaid) / Lump
//             sum (a fixed Tk a month for each base amount) / None
//   months    the instalments a sale may take
//   down payment, late penalty (after the grace days), and the
//   rebate of an early closing
// Picked on the Sales Invoice (EMI Sale, In-House).
//===============================================================

// Lump sum : Tk LumpInterestAmount a month for each Tk
// LumpBaseAmount. Proportionate : 80,000 on a base of 100,000 pays
// 0.8 of it; FullSlab : a part of a base counts as a full base.
export interface EmiLumpTerms
{
    LumpBaseAmount: number;
    LumpInterestAmount: number;
    LumpBasis: string;
}

export interface EmiPlan
{
    EmiPlanId: number;

    PublicId: string;

    Code: string;

    Name: string;

    // Flat / Reducing / LumpSum / None
    InterestMethod: string;

    // Percent a year (Flat, Reducing)
    InterestRate: number;

    // Lump sum
    LumpBaseAmount: number;

    LumpInterestAmount: number;

    // Proportionate / FullSlab
    LumpBasis: string;

    MinMonths: number;

    MaxMonths: number;

    // The least down payment, of the price
    MinDownPaymentPercent: number;

    // Percent (of the price) / Fixed (Tk)
    DownPaymentType: string;

    // The least down payment in Tk, when the type is Fixed
    MinDownPaymentAmount: number;

    // None / Fixed / Percent
    PenaltyType: string;

    // Fixed only (owner 2026-11-29) : the Tk is charged for every
    // month an installment stays late, not once. The server keeps
    // it as the penalty type 'FixedMonth'.
    PenaltyRecurring?: boolean;

    // Fixed : Tk for each late instalment; Percent : a month
    PenaltyValue: number;

    GraceDays: number;

    // Early closing : percent of the interest not yet due given up
    RebatePercent: number;

    Remarks: string;

    IsActive: boolean;
}

export const EMI_INTEREST_METHODS =
[
    { label:'Flat rate', value:'Flat' },
    { label:'Reducing balance', value:'Reducing' },
    { label:'Fixed interest', value:'LumpSum' },
    { label:'No interest', value:'None' }
];

export const EMI_LUMP_BASIS =
[
    { label:'Proportionate', value:'Proportionate' },
    { label:'Full slab', value:'FullSlab' }
];

export const EMI_DOWN_TYPES =
[
    { label:'Percent of price', value:'Percent' },
    { label:'Fixed amount', value:'Fixed' }
];

export const EMI_PENALTY_TYPES =
[
    { label:'No penalty', value:'None' },
    { label:'Fixed per late installment', value:'Fixed' },
    { label:'Percent a month', value:'Percent' }
];

export function emptyEmiPlan(): EmiPlan
{
    return {
        EmiPlanId:0,
        PublicId:'',
        Code:'',
        Name:'',
        InterestMethod:'Flat',
        InterestRate:0,
        LumpBaseAmount:0,
        LumpInterestAmount:0,
        LumpBasis:'Proportionate',
        MinMonths:3,
        MaxMonths:12,
        MinDownPaymentPercent:0,
        DownPaymentType:'Percent',
        MinDownPaymentAmount:0,
        PenaltyType:'None',
        PenaltyRecurring:false,
        PenaltyValue:0,
        GraceDays:0,
        RebatePercent:100,
        Remarks:'',
        IsActive:true
    };
}

// 12,500.00
export function emiPlanMoney(value: number): string
{
    return (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}

// 12.5 (up to three decimals, no trailing zeros)
export function emiPlanNumber(value: number): string
{
    return (Number(value) || 0).toLocaleString('en-US', { maximumFractionDigits:3 });
}

// Flat rate 12% a year / Reducing balance 12% a year /
// Lump sum Tk 1,000 a month per Tk 100,000 (full slab) / No interest
// (a plan, an agreement or a print request)
export function emiInterestText
(
    x: { InterestMethod: string; InterestRate: number } & Partial<EmiLumpTerms>
):
    string
{
    if (x.InterestMethod === 'LumpSum')
    {
        const whole =
            (value: number | undefined): string => (Number(value) || 0).toLocaleString('en-US', { maximumFractionDigits:2 });

        return `Fixed interest Tk ${whole(x.LumpInterestAmount)} a month per Tk ${whole(x.LumpBaseAmount)}`
             + (x.LumpBasis === 'FullSlab' ? ' (full slab)' : '');
    }

    return x.InterestMethod === 'Flat' && x.InterestRate > 0 ? `Flat rate ${emiPlanNumber(x.InterestRate)}% a year`
        : x.InterestMethod === 'Reducing' && x.InterestRate > 0 ? `Reducing balance ${emiPlanNumber(x.InterestRate)}% a year`
        : 'No interest';
}

export function emiPlanInterestText(plan: EmiPlan): string
{
    return emiInterestText(plan);
}

// Tk 500 a late instalment / 2% a month / No penalty
export function emiPlanPenaltyText(plan: EmiPlan): string
{
    return plan.PenaltyType === 'Fixed' && plan.PenaltyRecurring ? `Tk ${emiPlanMoney(plan.PenaltyValue)} each month late`
        : plan.PenaltyType === 'Fixed' ? `Tk ${emiPlanMoney(plan.PenaltyValue)} each`
        : plan.PenaltyType === 'Percent' ? `${emiPlanNumber(plan.PenaltyValue)}% a month`
        : 'No penalty';
}

// Up to the next whole taka (12.00 stays 12, 12.01 is 13)
export function emiTaka(value: number): number
{
    const v = Number(value) || 0;

    return v <= 0 ? 0 : Math.ceil(Math.round(v * 100) / 100);
}

// The least down payment of a plan on an invoice total
export function emiPlanLeastDown(plan: EmiPlan | null | undefined, total: number): number
{
    if (!plan)
    {
        return 0;
    }

    return plan.DownPaymentType === 'Fixed'
        ? Math.max(0, Number(plan.MinDownPaymentAmount) || 0)
        : Math.round((Number(total) || 0) * (Number(plan.MinDownPaymentPercent) || 0)) / 100;
}

// 20% or more / Tk 20,000.00 or more / Any
export function emiPlanDownText(plan: EmiPlan): string
{
    return plan.DownPaymentType === 'Fixed'
        ? (plan.MinDownPaymentAmount > 0 ? `Tk ${emiPlanMoney(plan.MinDownPaymentAmount)} or more` : 'Any')
        : (plan.MinDownPaymentPercent > 0 ? `${emiPlanNumber(plan.MinDownPaymentPercent)}% or more` : 'Any');
}

// One month of a schedule
export interface EmiPlanRow
{
    No: number;
    Opening: number;
    Principal: number;
    Interest: number;
    Amount: number;
    Closing: number;
}

// The instalment of a month, the last instalment and the whole
// interest
export function emiPlanInstalment
(
    method: string,
    yearlyRate: number,
    amount: number,
    months: number,
    lump?: Partial<EmiLumpTerms> | null
):
    { instalment: number; interest: number; last: number }
{
    const rows = emiPlanRows(method, yearlyRate, amount, months, lump);

    if (rows.length === 0)
    {
        return { instalment:0, interest:0, last:0 };
    }

    return {
        instalment:rows[0].Amount,
        interest:Math.round(rows.reduce((sum, x) => sum + x.Interest, 0) * 100) / 100,
        last:rows[rows.length - 1].Amount
    };
}

// The schedule of an amount, one row a month (the same rule as
// the server : EmiPlanMath.Rows). Whole taka only : the instalment
// is rounded UP to the next taka; the interest stays what the rate
// gives, so the last instalment is what is left, a little lower.
// The two parts of an instalment are whole taka too (owner
// 2026-11-26 : no paisa on vouchers) : the interest of a month is
// whole, the principal is the rest, the last one takes what is left.
export function emiPlanRows
(
    method: string,
    yearlyRate: number,
    amount: number,
    months: number,
    lump?: Partial<EmiLumpTerms> | null
):
    EmiPlanRow[]
{
    const rate = Number(yearlyRate) || 0;

    const rows: EmiPlanRow[] = [];

    months = Math.round(Number(months) || 0);

    if (!(amount > 0) || !(months > 0))
    {
        return rows;
    }

    const round2 = (value: number): number => Math.round(value * 100) / 100;

    const flat = method === 'Flat' && rate > 0;
    const reducing = method === 'Reducing' && rate > 0;

    // Lump sum : a fixed Tk a month for each base amount
    const lumpBase = Number(lump?.LumpBaseAmount) || 0;
    const lumpInterest = Number(lump?.LumpInterestAmount) || 0;
    const isLump = method === 'LumpSum' && lumpBase > 0 && lumpInterest > 0;

    const units =
        !isLump ? 0
        : lump?.LumpBasis === 'FullSlab' ? Math.ceil(amount / lumpBase)
        : amount / lumpBase;

    // Flat and Lump sum : the whole interest is known at the start,
    // in whole taka, and is spread over the months
    const spread = flat || isLump;

    const flatInterest =
        flat ? emiTaka(amount * rate / 100 * months / 12)
        : isLump ? emiTaka(units * lumpInterest * months)
        : 0;

    let instalment: number;

    if (spread)
    {
        instalment = emiTaka((amount + flatInterest) / months);
    }
    else if (reducing)
    {
        const i = rate / 1200;

        instalment = emiTaka(amount * i / (1 - Math.pow(1 + i, -months)));
    }
    else
    {
        instalment = emiTaka(amount / months);
    }

    // Flat and Lump sum : the interest of a month, whole taka
    const evenInterest = Math.floor(round2(flatInterest / months));
    const monthRate = rate / 1200;

    let balance = amount;
    let interestLeft = flatInterest;

    for (let no = 1; no <= months; no++)
    {
        const isLast = no === months;

        let interest: number;
        let principal: number;

        if (reducing)
        {
            // (whole taka, to the nearest)
            interest = Math.round(round2(balance * monthRate));

            if (isLast)
            {
                principal = balance;
                interest = Math.max(0, round2(emiTaka(principal + interest) - principal));
            }
            else
            {
                principal = Math.min(balance, Math.max(0, round2(instalment - interest)));
            }
        }
        else if (spread)
        {
            if (isLast)
            {
                principal = balance;
                interest = Math.max(0, interestLeft);
            }
            else
            {
                interest = Math.min(evenInterest, Math.max(0, interestLeft));
                principal = Math.min(balance, Math.max(0, round2(instalment - interest)));
            }
        }
        else
        {
            principal = isLast ? balance : Math.min(balance, instalment);
            interest = 0;
        }

        const opening = balance;

        balance = round2(balance - principal);
        interestLeft = round2(interestLeft - interest);

        rows.push(
        {
            No:no,
            Opening:opening,
            Principal:round2(principal),
            Interest:round2(interest),
            Amount:round2(principal + interest),
            Closing:balance
        });
    }

    return rows;
}
