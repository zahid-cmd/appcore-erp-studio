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
