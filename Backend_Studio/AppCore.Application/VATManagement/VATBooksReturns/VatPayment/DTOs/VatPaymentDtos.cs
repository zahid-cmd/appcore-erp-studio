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

    // '' : this branch can pay; else why it cannot (VAT is paid from
    // the Head Office when the company has one, owner 2026-12-15)
    public string PayNote { get; set; } = string.Empty;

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

    // SP / AC : the branches the challan paid for
    public string BranchText { get; set; } = string.Empty;

    // SP / AC : what the challan cleared for each branch (View)
    public List<VatChallanBranchLineDto> BranchLines { get; set; } = new();
}


public class VatChallanBranchLineDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public decimal VatPayable { get; set; }

    public decimal Adjustment { get; set; }

    public decimal PaidAmount { get; set; }

    // the service charges part of PaidAmount (SP challans)
    public decimal ServiceAmount { get; set; }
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


// The challan of a payment, entered after the money is paid
// (owner 2026-12-15)
public class VatChallanEntryDto
{
    public string ChallanNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string ChallanDate { get; set; } = string.Empty;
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


//===============================================================
// Spare Parts & Lubricants / Accessories (owner 2026-12-15) : paid
// by the balance of the VAT Payable ledger of each branch, a part
// payment is allowed; centrally from the Head Office when the
// company has one.
//===============================================================

public class VatPartsPageDto
{
    // SP / AC
    public string ProductType { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public bool HeadOfficeExists { get; set; }

    public bool IsHeadOffice { get; set; }

    // '' : this branch can pay; else why it cannot
    public string PayNote { get; set; } = string.Empty;

    public string PayableLedgerCode { get; set; } = string.Empty;

    public string PayableLedgerName { get; set; } = string.Empty;

    public string ReimbursementLedgerCode { get; set; } = string.Empty;

    public string ReimbursementLedgerName { get; set; } = string.Empty;

    // (owner 2027-01-01) SP only : the ledger of "VAT - Service
    // Charges" (VAT-SV), paid on the same challan ('' = not set,
    // or another type)
    public bool WithService { get; set; }

    public string ServiceLedgerCode { get; set; } = string.Empty;

    public string ServiceLedgerName { get; set; } = string.Empty;

    public string SetupNote { get; set; } = string.Empty;

    public List<VatPartsBranchDto> Branches { get; set; } = new();

    public List<VatPartsEntryDto> Entries { get; set; } = new();

    public List<VatChallanRowDto> Challans { get; set; } = new();
}

public class VatPartsBranchDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // credit balance of VAT Payable in the branch
    public decimal Payable { get; set; }

    // debit balance of VAT Reimbursement in the branch
    public decimal Reimbursement { get; set; }

    // credit balance of VAT Payable - Service Charges in the
    // branch (SP only)
    public decimal ServicePayable { get; set; }

    public bool CanPay { get; set; }
}

// A posting on the VAT Payable / VAT Reimbursement ledger
public class VatPartsEntryDto
{
    public string VoucherDate { get; set; } = string.Empty;

    public string VoucherNo { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    // Payable / Reimbursement
    public string Ledger { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    public decimal Debit { get; set; }

    public decimal Credit { get; set; }
}

public class PayPartsVatDto
{
    public string ProductType { get; set; } = string.Empty;

    public string ChallanNo { get; set; } = string.Empty;

    public string ChallanDate { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    public List<PayPartsVatRowDto> Rows { get; set; } = new();

    public List<PaymentVoucherCreditDto> Credits { get; set; } = new();
}

public class PayPartsVatRowDto
{
    public long BranchId { get; set; }

    // paid by Cash / Bank
    public decimal Pay { get; set; }

    // taken from the VAT Reimbursement balance of the branch
    public decimal Adjust { get; set; }

    // paid by Cash / Bank against VAT Payable - Service Charges
    // (SP only; nothing can be adjusted against it)
    public decimal ServicePay { get; set; }
}
