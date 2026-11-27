//===============================================================
// EMI Reconciliations : models
//
// A transaction is addressed by PaymentId (the Receipt Voucher
// payment row, Mode EMI). A batch is one LINKED BANK ACCOUNT : every
// EMI account linked to it. Dates travel as yyyy-MM-dd.
//
//   Pending → Settled | Rejected   (Undo : back to Pending)
//===============================================================

export type EmiStatus =
    'Pending' | 'Settled' | 'Rejected';


//===============================================================
// List row
//===============================================================

export interface EmiReconciliations
{
    // ReceiptVoucherPaymentId
    PaymentId:
        number;

    // The payment line's uuid (print links)
    PaymentPublicId?:
        string;

    // 0 until the first action
    EmiReconciliationId:
        number;

    // RV
    SourceVoucherType:
        string;

    SourceVoucherId:
        number;

    SourceVoucherNo:
        string;

    ReceiptDate:
        string;

    BranchId:
        number;

    BranchName:
        string;

    // Received From
    PartyName:
        string;

    // EMI account (ledger)
    AccountCode:
        string;

    AccountName:
        string;

    CardName:
        string;

    // Approval / last 4
    TransactionRef:
        string;

    // EMI of the sale : tenure, interest % and the interest the
    // bank keeps (part of the default charges)
    TenureMonths?:
        number;

    InterestPercent?:
        number;

    InterestAmount?:
        number;

    // The bank's deduction (card charge + interest) already posted
    // at the sale; 0 = an older receipt (posted at the settlement)
    DeductionAmount?:
        number;

    Amount:
        number;

    // Charge the customer paid on top (0 = company bears)
    CustomerCharge:
        number;

    ChargeBorneBy:
        string;

    // In the EMI account = Amount + CustomerCharge
    GrossAmount:
        number;

    Status:
        EmiStatus;

    // Auto Settlement due date (Pending, switch 0051 ON)
    DueDate:
        string;

    // Settled : as posted; Pending : the EMI charge saved on the
    // Receipt Voucher
    FeePercent:
        number;

    Fee:
        number;

    // Charge audit : the system charge, whether the user changed
    // it (Edit Charges), and why
    StandardFee:
        number;

    FeeEdited:
        boolean;

    FeeReason:
        string;

    NetAmount:
        number;

    BankLedgerCode:
        string;

    BankLedgerName:
        string;

    SettledDate:
        string;

    SettlementVoucherId:
        number | null;

    SettlementVoucherNo:
        string;

    // Settled by the nightly Auto Settlement
    IsAuto:
        boolean;

    // An auto settlement was undone; the job leaves it alone
    SkipAuto:
        boolean;

    RejectDate:
        string;

    RejectReason:
        string;

    RejectVoucherId:
        number | null;

    RejectVoucherNo:
        string;

    ShortNotes:
        string;
}


//===============================================================
// History row (one transaction)
//===============================================================

export interface EmiReconciliationHistory
{
    Id:
        number;

    Action:
        string;

    ActionDate:
        string;

    Status:
        string;

    LedgerName:
        string;

    VoucherNo:
        string;

    Fee:
        number;

    // Charge audit : the system charge, whether the user changed
    // it (Edit Charges), and why
    StandardFee:
        number;

    FeeEdited:
        boolean;

    FeeReason:
        string;

    Reason:
        string;

    IsAuto:
        boolean;

    PerformedBy:
        number;

    PerformedDate:
        string;
}


//===============================================================
// Settlement bank : a bank account EMI accounts are linked to
// (by code), with those EMI accounts
//===============================================================

export interface EmiBank
{
    BankLedgerCode:
        string;

    BankLedgerName:
        string;

    Accounts:
        EmiBankAccount[];

    // Why it cannot be settled into ('' = it can)
    BankMessage:
        string;
}

export interface EmiBankAccount
{
    AccountCode:
        string;

    AccountName:
        string;

    TerminalNumber:
        string;

    IsActive:
        boolean;
}


//===============================================================
// EMI Settlement Center : number preview
//===============================================================

export interface EmiCenterDefaults
{
    VoucherNo:
        string;

    BranchId:
        number;

    BranchName:
        string;

    FinancialYearName:
        string;

    Message:
        string;
}


//===============================================================
// Requests
//===============================================================

export interface EmiSettleRequest
{
    BankLedgerCode:
        string;

    SettlementDate:
        string;

    Narration:
        string;

    Items:
        EmiSettleItem[];
}

export interface EmiSettleItem
{
    PaymentId:
        number;

    // Used only with switch 0055 Edit Charges ON
    Fee:
        number | null;

    // Required when Fee differs from the system charge
    FeeReason:
        string;

    ShortNotes:
        string;
}

export interface EmiRejectRequest
{
    BankLedgerCode:
        string;

    RejectDate:
        string;

    Reason:
        string;

    Items:
    {
        PaymentId:
            number;

        ShortNotes:
            string;
    }[];
}

export interface EmiUndoRequest
{
    PaymentId:
        number;

    UndoDate:
        string;

    Reason:
        string;
}


//===============================================================
// Result of an action
//===============================================================

export interface EmiActionResult
{
    Message:
        string;

    VoucherNos:
        string[];

    VoucherIds:
        number[];

    // The same vouchers by uuid (print links)
    VoucherPublicIds?:
        string[];

    TransactionCount:
        number;
}


//===============================================================
// Print : Settlement (Receipt Voucher) / Reject (Journal)
//===============================================================

export interface EmiReconciliationVoucher
{
    Id:
        number;

    VoucherNo:
        string;

    VoucherType:
        string;

    // Settlement / Reject
    Purpose:
        string;

    VoucherDate:
        string;

    BranchId:
        number;

    BranchName:
        string;

    BankLedgerCode:
        string;

    BankLedgerName:
        string;

    TransactionCount:
        number;

    Amount:
        number;

    Charges:
        number;

    NetAmount:
        number;

    Narration:
        string;

    IsAuto:
        boolean;

    // Posted / Reversed
    Status:
        string;

    ReversedDate:
        string;

    ReverseReason:
        string;

    Lines:
        EmiReconciliationVoucherLine[];

    Sources:
        EmiReconciliationSource[];
}

// "12 mo · 9%" : the EMI tenure and interest % of a receipt
export function emiTermText
(
    item:
        { TenureMonths?: number; InterestPercent?: number }
):
    string
{
    const months =
        Number(item?.TenureMonths) || 0;

    const percent =
        Number(item?.InterestPercent) || 0;

    if (months <= 0)
    {
        return '';
    }

    return percent > 0
        ? `${months} mo · ${Number(percent.toFixed(2))}%`
        : `${months} mo`;
}


export interface EmiReconciliationSource
{
    PaymentId:
        number;

    TransactionRef:
        string;

    CardName:
        string;

    AccountCode:
        string;

    AccountName:
        string;

    SourceVoucherType:
        string;

    SourceVoucherId:
        number;

    SourceVoucherNo:
        string;

    ReceiptDate:
        string;

    PartyName:
        string;

    GrossAmount:
        number;

    Fee:
        number;

    // Charge audit : the system charge, whether the user changed
    // it (Edit Charges), and why
    StandardFee:
        number;

    FeeEdited:
        boolean;

    FeeReason:
        string;
}

export interface EmiReconciliationVoucherLine
{
    LineNo:
        number;

    GroupNo:
        number;

    TransactionRef:
        string;

    LedgerCode:
        string;

    LedgerName:
        string;

    SubGroupName:
        string;

    PartyCode:
        string;

    Debit:
        number;

    Credit:
        number;

    Narration:
        string;

    IsCharge:
        boolean;
}


//===============================================================
// Auto Settlement log
//===============================================================

export interface EmiAutoSettlementRun
{
    Id:
        number;

    RunDate:
        string;

    BankLedgerCode:
        string;

    BankLedgerName:
        string;

    BranchId:
        number;

    // Settled / Skipped / Failed / Completed
    Outcome:
        string;

    VoucherId:
        number | null;

    VoucherNo:
        string;

    TransactionCount:
        number;

    Amount:
        number;

    Message:
        string;

    CreatedDate:
        string;
}