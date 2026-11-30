//===============================================================
// EMI Collections (EMI Management > In-House EMI, hand-written
// page) : the instalments a customer pays on an EMI agreement.
// One collection = one agreement; posted on save (a Receipt
// Voucher), never changed : cancelled with a reason.
//===============================================================

// What one instalment got from a collection
export interface EmiCollectionLine
{
    InstalmentNo: number;
    DueDate: string;
    Principal: number;
    Interest: number;
    Penalty: number;

    // Interest rebated by an early close
    Rebate: number;
    Amount: number;
}

export interface EmiCollection
{
    PublicId: string;

    // The Receipt Voucher's number
    CollectionNo: string;
    CollectionDate: string;

    AgreementNo: string;
    InvoiceNo: string;
    CustomerCode: string;
    CustomerName: string;

    // Amount = Principal + Interest + Penalty
    Principal: number;
    Interest: number;
    Penalty: number;
    Amount: number;

    // Close Early : everything that was left, less the rebate
    IsEarlyClose: boolean;
    Rebate: number;

    ReceivedIn: string;
    Remarks: string;

    IsCancelled: boolean;
    CancelReason: string;

    // "1, 2"
    InstalmentNos: string;

    Lines: EmiCollectionLine[];
}

// An instalment that still waits for money
export interface EmiCollectionOpenInstalment
{
    InstalmentNo: number;
    DueDate: string;
    InterestDue: number;
    PrincipalDue: number;
    Balance: number;

    // Penalty already collected on the instalment
    PenaltyPaid: number;

    // Days after the due date (0 = not late)
    DaysLate: number;
}

// A running agreement, for the form
export interface EmiCollectionAgreement
{
    PublicId: string;
    AgreementNo: string;
    AgreementDate: string;
    InvoiceNo: string;
    CustomerCode: string;
    CustomerName: string;
    CustomerPhone: string;
    PlanName: string;

    // The late penalty rule : None / Fixed / Percent
    PenaltyType: string;
    // Fixed : charged for every month late (owner 2026-11-29)
    PenaltyRecurring?: boolean;
    PenaltyValue: number;
    GraceDays: number;

    // Close Early : % of the interest of the later months given up
    RebatePercent: number;

    InstalmentAmount: number;

    // All that is left to collect
    Balance: number;

    // What is due up to today
    DueNow: number;

    Instalments: EmiCollectionOpenInstalment[];
}

export interface EmiCollectionsPage
{
    // The business date (yyyy-MM-dd)
    Today: string;
    Collections: EmiCollection[];
    Agreements: EmiCollectionAgreement[];
}
