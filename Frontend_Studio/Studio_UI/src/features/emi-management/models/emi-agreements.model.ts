//===============================================================
// EMI Agreements (EMI Management > In-House EMI, hand-written
// page : NEVER run Code Sync for it). The agreement of an In-House
// EMI sale and its instalments. Made by posting the Sales Invoice
// (payment term EMI, EMI type In-House) : the page only reads.
//===============================================================

export interface EmiAgreementInstalment
{
    InstalmentNo: number;

    // yyyy-MM-dd
    DueDate: string;

    Principal: number;

    Interest: number;

    Amount: number;

    // Principal + interest collected
    Paid: number;

    PenaltyPaid: number;

    Balance: number;

    PaidDate: string;

    // Due / Overdue / Partly Paid / Paid / Cancelled
    Status: string;

    DaysLate: number;

    // The late penalty as of today, not collected yet
    PenaltyDue: number;
}

export interface EmiAgreement
{
    PublicId: string;

    AgreementNo: string;

    AgreementDate: string;

    BranchName: string;

    InvoiceNo: string;

    CustomerCode: string;

    CustomerName: string;

    CustomerPhone: string;

    PlanCode: string;

    PlanName: string;

    InterestMethod: string;

    InterestRate: number;

    // Lump sum : Tk LumpInterestAmount a month for each Tk
    // LumpBaseAmount; Proportionate / FullSlab
    LumpBaseAmount: number;

    LumpInterestAmount: number;

    LumpBasis: string;

    PenaltyType: string;

    // Fixed : charged for every month late (owner 2026-11-29)
    PenaltyRecurring?: boolean;

    PenaltyValue: number;

    GraceDays: number;

    RebatePercent: number;

    InvoiceTotal: number;

    DownPayment: number;

    FinancedAmount: number;

    Months: number;

    InstalmentAmount: number;

    InterestTotal: number;

    // Financed + interest
    TotalPayable: number;

    FirstDueDate: string;

    LastDueDate: string;

    Paid: number;

    PenaltyPaid: number;

    Balance: number;

    OverdueCount: number;

    OverdueAmount: number;

    // Interest given up by an early close
    InterestRebated: number;

    // The principal not collected yet (what a reschedule spreads)
    PrincipalBalance: number;

    // The oldest overdue instalment : days after its due date
    MaxDaysLate: number;

    // The late penalty as of today, not collected yet
    PenaltyDue: number;

    PaidCount: number;

    NextDueDate: string;

    // Active / Overdue / Closed / Cancelled
    Status: string;

    CancelReason: string;

    Instalments: EmiAgreementInstalment[];
}

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 2026-11-24 : 24-Nov-2026
export function emiAgreementDate(iso: string): string
{
    const m =
        /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');

    return m ? `${m[3]}-${MONTHS[Number(m[2]) - 1]}-${m[1]}` : '';
}

// 12,500.00
export function emiAgreementMoney(value: number): string
{
    return (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
}
