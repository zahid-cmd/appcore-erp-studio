//===============================================================
// EMI Agreement Paper (EMI Agreements > tab "Agreement")
//
// The paper of an In-House EMI sale that is printed on stamp
// papers and signed : the customer, the guarantor, three
// witnesses, the cheques taken as security.
//===============================================================

// One row of the tab's list
export interface EmiAgreementPaperRow
{
    PublicId: string;
    AgreementNo: string;
    AgreementDate: string;
    InvoiceNo: string;
    CustomerName: string;
    CustomerPhone: string;
    GuarantorName: string;

    // Draft (the invoice is not posted yet) / Active / Closed /
    // Cancelled
    AgreementStatus: string;

    // Not prepared / Prepared / Printed / Signed
    PaperStatus: string;

    PrintCount: number;
    ChequeCount: number;
    ChequesInHand: number;
}

export type EmiChequeType =
    'Instalment' | 'Total' | 'Blank';

export type EmiChequeStatus =
    'InHand' | 'Returned' | 'Deposited' | 'Bounced';

export interface EmiAgreementCheque
{
    ChequeType: EmiChequeType;
    BankName: string;
    ChequeNo: string;

    // yyyy-MM-dd ('' = none)
    ChequeDate: string;

    Amount: number;
    Status: EmiChequeStatus;
    StatusDate: string;
    Remarks: string;
}

export interface EmiAgreementPaperBike
{
    Model: string;
    Colour: string;
    ChassisNo: string;
    EngineNo: string;
}

export interface EmiAgreementPaperInstalment
{
    InstalmentNo: number;
    DueDate: string;
    Amount: number;
}

// What is typed on the form
export interface EmiAgreementPaperFields
{
    CustomerFatherName: string;
    CustomerMotherName: string;
    CustomerNidNo: string;
    CustomerAddress: string;

    GuarantorName: string;
    GuarantorFatherName: string;
    GuarantorMotherName: string;
    GuarantorNidNo: string;
    GuarantorAddress: string;
    GuarantorPhone: string;
    GuarantorRelation: string;

    Witness1Name: string;
    Witness1Address: string;
    Witness1Phone: string;
    Witness2Name: string;
    Witness2Address: string;
    Witness2Phone: string;
    Witness3Name: string;
    Witness3Address: string;
    Witness3Phone: string;

    Cheques: EmiAgreementCheque[];
}

// Who signs the paper for the company, for one branch (EMI
// Configuration > Agreement Paper)
export interface EmiAgreementSignatory
{
    BranchId: number;
    BranchName: string;

    // The wing of the branch and its address (shown only)
    WingName: string;
    BranchAddress: string;

    SignatoryName: string;
    SignatoryTitle: string;

    // 'Bengali' / 'English' : the language the paper is printed in
    PaperLanguage: string;
}

export interface EmiAgreementPaper
    extends EmiAgreementPaperFields
{
    PublicId: string;
    AgreementNo: string;
    AgreementDate: string;
    AgreementStatus: string;
    BranchName: string;
    BranchAddress: string;
    InvoiceNo: string;
    CustomerCode: string;
    CustomerName: string;
    CustomerPhone: string;
    PlanName: string;

    // Who signs for the company : of the agreement's branch (EMI
    // Configuration > Agreement Paper)
    SignatoryName: string;
    SignatoryTitle: string;

    // Flat / Reducing / LumpSum / None
    InterestMethod: string;
    InterestRate: number;

    // None / Fixed / Percent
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
    TotalPayable: number;
    FirstDueDate: string;
    LastDueDate: string;

    Bikes: EmiAgreementPaperBike[];
    Instalments: EmiAgreementPaperInstalment[];

    // false : nothing saved yet (the fields are suggestions)
    IsPrepared: boolean;
    PaperStatus: string;
    PrintCount: number;

    // "Signed and received" : the signed paper, its checks and
    // documents are with the company ('' = not yet)
    IsSigned: boolean;
    SignedDate: string;

    // EMI Configuration : the invoice waits for the signed paper
    SignRequired: boolean;

    // EMI Setup > EMI Configuration
    ChargeWord: string;
    PaperSize: string;

    // 'Bengali' / 'English'
    Language: string;
    TopBlankMm: number;
    BottomBlankMm: number;

    // 0 : no take-back clause for this EMI method
    MissedInstalments: number;

    // Terms & Conditions (EMI Agreement) : the clauses
    ClauseSetCode: string;
    Clauses: string[];
}

export const EMI_PAPER_LANGUAGES: { label: string; value: string }[] =
[
    { label:'Bengali', value:'Bengali' },
    { label:'English', value:'English' }
];

export const EMI_CHEQUE_TYPES: { label: string; value: EmiChequeType }[] =
[
    { label:'Installment', value:'Instalment' },
    { label:'Total amount', value:'Total' },
    { label:'Blank signed', value:'Blank' }
];

export const EMI_CHEQUE_STATUSES: { label: string; value: EmiChequeStatus }[] =
[
    { label:'In hand', value:'InHand' },
    { label:'Returned', value:'Returned' },
    { label:'Deposited', value:'Deposited' },
    { label:'Bounced', value:'Bounced' }
];

export function emiChequeStatusText(value: string): string
{
    return EMI_CHEQUE_STATUSES.find(x => x.value === value)?.label ?? value;
}
