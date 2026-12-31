//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.VATManagement.VATBooksReturns;


//===============================================================
// VAT Payment - MB (hand-written page, 2026-11-22; tables made by
// VatPayment_Engine.sql; NO Code Sync)
//
// One challan (A-Challan) pays the VAT payable of several sold
// chassis. Part of it may be adjusted from the open VAT
// Reimbursement - MB balance; the rest is paid by Cash or Bank.
//   Paid      : Payment Voucher (paid part) and / or Journal
//               Voucher (adjustment) posted; the chassis cleared
//   Cancelled : both vouchers cancelled; the chassis pending again
//===============================================================

public class VatChallans
{
    public long VatChallanId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // VP-MB-000001
    public string PaymentNo { get; set; } = string.Empty;

    // MB (SP / AC later)
    public string ProductType { get; set; } = "MB";

    public string ChallanNo { get; set; } = string.Empty;

    public DateOnly ChallanDate { get; set; }

    public long BranchId { get; set; }

    public int ChassisCount { get; set; }

    public decimal VatPayable { get; set; }

    public decimal Adjustment { get; set; }

    public decimal PaidAmount { get; set; }

    // Cash / Bank / Adjusted (nothing paid)
    public string PayMode { get; set; } = string.Empty;

    public string PayLedgerCode { get; set; } = string.Empty;

    public string PayLedgerName { get; set; } = string.Empty;

    public string BankReference { get; set; } = string.Empty;

    public string PayableLedgerCode { get; set; } = string.Empty;

    public string ReimbursementLedgerCode { get; set; } = string.Empty;

    public string Narration { get; set; } = string.Empty;

    public long? PaymentVoucherId { get; set; }

    public string PaymentVoucherNo { get; set; } = string.Empty;

    public long? JournalVoucherId { get; set; }

    public string JournalVoucherNo { get; set; } = string.Empty;

    // Paid / Cancelled
    public string Status { get; set; } = "Paid";

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


//===============================================================
// The chassis of a challan (a copy of the sale line as paid)
//===============================================================

public class VatChallanLines
{
    public long VatChallanLineId { get; set; }

    public long VatChallanId { get; set; }

    public int LineNo { get; set; }

    public long SalesInvoiceId { get; set; }

    public long SalesInvoiceLineId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    public DateOnly InvoiceDate { get; set; }

    public long InvoiceBranchId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public decimal VatPayable { get; set; }

    // true once the challan is cancelled (the chassis is pending again)
    public bool IsCancelled { get; set; }
}


//===============================================================
// The branches of a challan of Spare Parts & Lubricants (SP) or
// Accessories (AC) (owner 2026-12-15) : these are paid by the
// balance of the VAT Payable ledger of each branch, a part payment
// is allowed. VatPayable = what the row settles (paid + adjusted).
// The adjustment has a Journal Voucher of its own, in the branch.
// (table made by VatPayment_Parts.sql)
//===============================================================

public class VatChallanBranches
{
    public long VatChallanBranchId { get; set; }

    public long VatChallanId { get; set; }

    public int LineNo { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public decimal VatPayable { get; set; }

    public decimal Adjustment { get; set; }

    public decimal PaidAmount { get; set; }

    // (owner 2027-01-01) the part of PaidAmount that paid the VAT
    // on service charges (VAT-SV), on a Spare Parts challan : the
    // workshop pays both by one challan. Column made by
    // VatPayment_ServiceCharges.sql.
    public decimal ServiceAmount { get; set; }

    public long? JournalVoucherId { get; set; }

    public string JournalVoucherNo { get; set; } = string.Empty;
}


//===============================================================
// The challan copy (one per challan; a new upload replaces it)
//===============================================================

public class VatChallanFiles
{
    public long VatChallanFileId { get; set; }

    public long VatChallanId { get; set; }

    public string FileName { get; set; } = string.Empty;

    public string ContentType { get; set; } = string.Empty;

    public long Length { get; set; }

    public byte[] Content { get; set; } = Array.Empty<byte>();

    public long UploadedBy { get; set; }

    public DateTime UploadedDate { get; set; }
}
