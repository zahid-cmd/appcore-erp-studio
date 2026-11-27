//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.VATManagement.VATBooksReturns;


//===============================================================
// VAT Payment - MB : page data (hand-written page, 2026-11-22)
//===============================================================

public class VatPaymentPageDto
{
    // yyyy-MM-dd (Bangladesh time)
    public string Today { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // Posting Setup VAT-PAYABLE-MB / VAT-REIMB-MB ('' = not set)
    public string PayableLedgerCode { get; set; } = string.Empty;

    public string PayableLedgerName { get; set; } = string.Empty;

    public string ReimbursementLedgerCode { get; set; } = string.Empty;

    public string ReimbursementLedgerName { get; set; } = string.Empty;

    // Open VAT Reimbursement - MB balance (debit balance, never < 0)
    public decimal ReimbursementBalance { get; set; }

    // Why paying is not possible yet ('' = ready)
    public string SetupNote { get; set; } = string.Empty;

    // Pending + paid chassis
    public List<VatChassisRowDto> Chassis { get; set; } = new();

    public List<VatChallanRowDto> Challans { get; set; } = new();
}


//===============================================================
// One sold chassis (Pending) or one paid chassis (Paid)
//===============================================================

public class VatChassisRowDto
{
    public long SalesInvoiceLineId { get; set; }

    public long SalesInvoiceId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string InvoiceDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public decimal VatPayable { get; set; }

    // Pending / Paid
    public string Status { get; set; } = string.Empty;

    // Paid : its challan
    public string ChallanPublicId { get; set; } = string.Empty;

    public string PaymentNo { get; set; } = string.Empty;

    public string ChallanNo { get; set; } = string.Empty;

    public string ChallanDate { get; set; } = string.Empty;
}


//===============================================================
// One challan
//===============================================================

public class VatChallanRowDto
{
    public long VatChallanId { get; set; }

    public Guid PublicId { get; set; }

    public string PaymentNo { get; set; } = string.Empty;

    public string ChallanNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string ChallanDate { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public int ChassisCount { get; set; }

    public decimal VatPayable { get; set; }

    public decimal Adjustment { get; set; }

    public decimal PaidAmount { get; set; }

    // Cash / Bank / Adjusted
    public string PayMode { get; set; } = string.Empty;

    public string PayLedgerName { get; set; } = string.Empty;

    public string BankReference { get; set; } = string.Empty;

    public string PaymentVoucherNo { get; set; } = string.Empty;

    public string JournalVoucherNo { get; set; } = string.Empty;

    public bool HasCopy { get; set; }

    public string CopyFileName { get; set; } = string.Empty;

    // Paid / Cancelled
    public string Status { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;
}


//===============================================================
// Pay : the ticked chassis, the challan, the adjustment and the
// Cash / Bank rows of the Payment Desk (credits of the Payment
// Voucher; empty when the whole VAT payable is adjusted)
//===============================================================

public class PayVatDto
{
    public string ChallanNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string ChallanDate { get; set; } = string.Empty;

    // '' = built by the server
    public string Narration { get; set; } = string.Empty;

    public decimal Adjustment { get; set; }

    // SalesInvoicesMbLines.SalesInvoiceLineId of the ticked chassis
    public List<long> LineIds { get; set; } = new();

    // Mode Cash / Bank, LedgerCode, Amount, TransactionRef
    public List<PaymentVoucherCreditDto> Credits { get; set; } = new();
}


public class VatPaymentReasonDto
{
    public string Reason { get; set; } = string.Empty;
}


public class VatPaymentResultDto
{
    public Guid PublicId { get; set; }

    public string PaymentNo { get; set; } = string.Empty;

    public string ChallanNo { get; set; } = string.Empty;

    public int ChassisCount { get; set; }

    public decimal VatPayable { get; set; }

    public decimal Adjustment { get; set; }

    public decimal PaidAmount { get; set; }

    public string PaymentVoucherNo { get; set; } = string.Empty;

    public string JournalVoucherNo { get; set; } = string.Empty;
}


//===============================================================
// Challan copy (download)
//===============================================================

public class VatChallanCopyDto
{
    public string FileName { get; set; } = string.Empty;

    public string ContentType { get; set; } = string.Empty;

    public byte[] Content { get; set; } = Array.Empty<byte>();
}
