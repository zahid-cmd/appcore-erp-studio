//===============================================================
// VAT Payment - MB (hand-written page, 2026-11-22)
//===============================================================

export type VatChassisStatus = 'Pending' | 'Paid';

export interface VatChassisRow
{
    SalesInvoiceLineId: number;
    SalesInvoiceId: number;
    InvoiceNo: string;
    // yyyy-MM-dd
    InvoiceDate: string;
    BranchId: number;
    BranchName: string;
    CustomerCode: string;
    CustomerName: string;
    ModelName: string;
    ChassisNo: string;
    EngineNo: string;
    VatPayable: number;
    Status: VatChassisStatus;
    // Paid : its challan
    ChallanPublicId: string;
    PaymentNo: string;
    ChallanNo: string;
    ChallanDate: string;
}

export interface VatChallanRow
{
    VatChallanId: number;
    PublicId: string;
    PaymentNo: string;
    ChallanNo: string;
    ChallanDate: string;
    BranchName: string;
    ChassisCount: number;
    VatPayable: number;
    Adjustment: number;
    PaidAmount: number;
    // Cash / Bank / Adjusted
    PayMode: string;
    PayLedgerName: string;
    BankReference: string;
    PaymentVoucherNo: string;
    JournalVoucherNo: string;
    HasCopy: boolean;
    CopyFileName: string;
    // Paid / Cancelled
    Status: string;
    CancelReason: string;
    Narration: string;
    // SP / AC : the branches the challan paid for
    BranchText: string;

    // SP / AC : what the challan cleared for each branch (View)
    BranchLines: VatChallanBranchLine[];
}

export interface VatChallanBranchLine
{
    BranchId: number;

    BranchName: string;

    VatPayable: number;

    Adjustment: number;

    PaidAmount: number;

    // the service charges part of PaidAmount (SP challans)
    ServiceAmount?: number;
}

export interface VatPaymentPage
{
    Today: string;
    BranchId: number;
    BranchName: string;
    PayableLedgerCode: string;
    PayableLedgerName: string;
    ReimbursementLedgerCode: string;
    ReimbursementLedgerName: string;
    ReimbursementBalance: number;
    SetupNote: string;
    PayNote: string;
    Chassis: VatChassisRow[];
    Challans: VatChallanRow[];
}

// A Cash / Bank row of the Payment Desk (a Payment Voucher credit)
export interface VatPaymentCredit
{
    Mode: 'Cash' | 'Bank';
    LedgerCode: string;
    LedgerName: string;
    Amount: number;
    // Bank : the online challan / transfer reference (optional)
    TransactionRef: string;
}

export interface PayVat
{
    ChallanNo: string;
    ChallanDate: string;
    Narration: string;
    Adjustment: number;
    LineIds: number[];
    Credits: VatPaymentCredit[];
}

export interface VatPaymentResult
{
    PublicId: string;
    PaymentNo: string;
    ChallanNo: string;
    ChassisCount: number;
    VatPayable: number;
    Adjustment: number;
    PaidAmount: number;
    PaymentVoucherNo: string;
    JournalVoucherNo: string;
}


//===============================================================
// Spare Parts & Lubricants (SP) / Accessories (AC), owner
// 2026-12-15 : paid by the VAT Payable balance of each branch
//===============================================================

export type VatPartsType = 'SP' | 'AC' | 'CF';

export interface VatPartsBranch
{
    BranchId: number;

    BranchName: string;

    Payable: number;

    Reimbursement: number;

    // VAT Payable - Service Charges of the branch (SP only)
    ServicePayable: number;

    CanPay: boolean;
}

export interface VatPartsEntry
{
    VoucherDate: string;

    VoucherNo: string;

    BranchName: string;

    Ledger: string;

    Narration: string;

    Debit: number;

    Credit: number;
}

export interface VatPartsPage
{
    ProductType: string;

    ProductName: string;

    Today: string;

    BranchId: number;

    BranchName: string;

    HeadOfficeExists: boolean;

    IsHeadOffice: boolean;

    PayNote: string;

    PayableLedgerCode: string;

    PayableLedgerName: string;

    ReimbursementLedgerCode: string;

    ReimbursementLedgerName: string;

    // SP only (owner 2027-01-01) : service charges are paid on
    // the same challan
    WithService: boolean;

    ServiceLedgerCode: string;

    ServiceLedgerName: string;

    SetupNote: string;

    Branches: VatPartsBranch[];

    Entries: VatPartsEntry[];

    Challans: VatChallanRow[];
}

export interface PayPartsVat
{
    ProductType: VatPartsType;

    ChallanNo: string;

    ChallanDate: string;

    Narration: string;

    Rows: { BranchId: number; Pay: number; Adjust: number; ServicePay: number }[];

    Credits: VatPaymentCredit[];
}
