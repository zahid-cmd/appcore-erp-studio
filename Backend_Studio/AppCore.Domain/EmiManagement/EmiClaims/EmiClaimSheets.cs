//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.EmiManagement.EmiClaims;

//===============================================================
// EMI Claim Sheets (EmiClaimSheets_Engine.sql; hand-written page,
// NO Code Synchronization) : the statement sent to the supplier
// of ONE brand : the EMI sales of a period with their claims (EMI
// Reimbursement Scheme).
//
// The claim was posted with the sale (Dr the brand's EMI Claim
// Receivable / Cr EMI Charges), so the sheet posts nothing until
// it is approved : what the supplier cut goes back to the
// company's cost (Dr EMI Charges / Cr EMI Claim Receivable).
//
//   Draft -> Submitted -> Approved -> Partly Collected -> Collected
//   Draft / Submitted -> Cancelled (its sales are free again)
//   Approved / Partly Collected -> Closed (Close Balance : the
//   supplier will not pay the rest; the unpaid balance goes back
//   to the company's cost, Dr EMI Charges / Cr EMI Claim
//   Receivable; EmiClaimCollections_Engine.sql)
//
// Numbered as a voucher : ECS-010101-2627-11-00001.
//===============================================================

public static class EmiClaimSheetStatuses
{
    public const string Draft = "Draft";

    public const string Submitted = "Submitted";

    public const string Approved = "Approved";

    public const string PartlyCollected = "Partly Collected";

    public const string Collected = "Collected";

    public const string Cancelled = "Cancelled";

    // The unpaid balance was written off (Close Balance)
    public const string Closed = "Closed";
}

public class EmiClaimSheets
{
    public long EmiClaimSheetId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string SheetNo { get; set; } = string.Empty;

    public DateOnly SheetDate { get; set; }

    // The branch of the number (of the first sale of the sheet)
    public long BranchId { get; set; }

    public long BrandId { get; set; }

    public string BrandCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public DateOnly PeriodFrom { get; set; }

    public DateOnly PeriodTo { get; set; }

    public int SaleCount { get; set; }

    public decimal ClaimCharge { get; set; }

    public decimal ClaimInterest { get; set; }

    public decimal ClaimTotal { get; set; }

    // = ClaimTotal until the sheet is approved
    public decimal ApprovedTotal { get; set; }

    public decimal CutTotal { get; set; }

    // EMI Claim Collections
    public decimal CollectedTotal { get; set; }

    public string Status { get; set; } = EmiClaimSheetStatuses.Draft;

    public string Remarks { get; set; } = string.Empty;

    public long? SubmittedBy { get; set; }

    public DateTime? SubmittedDate { get; set; }

    // The date of the supplier's approval (the Journal Voucher's)
    public DateOnly? ApprovalDate { get; set; }

    public long? ApprovedBy { get; set; }

    public DateTime? ApprovedDate { get; set; }

    // The journal of the cut : "ECA-..." ('' : nothing was cut)
    public string CutVoucherNos { get; set; } = string.Empty;

    // Close Balance : what the supplier will not pay
    public decimal WrittenOffTotal { get; set; }

    public DateOnly? CloseDate { get; set; }

    public string CloseReason { get; set; } = string.Empty;

    // The journal of the write-off : "ECA-..."
    public string CloseVoucherNo { get; set; } = string.Empty;

    public long? ClosedBy { get; set; }

    public DateTime? ClosedDate { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

// One EMI row of a sales invoice on a sheet
public class EmiClaimSheetLines
{
    public long EmiClaimSheetLineId { get; set; }

    public long EmiClaimSheetId { get; set; }

    public int LineNo { get; set; }

    // MB / SP / AC : the sales invoice page of the row
    public string Source { get; set; } = string.Empty;

    public long SalesInvoicePaymentId { get; set; }

    public long SalesInvoiceId { get; set; }

    public Guid? InvoicePublicId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    public DateOnly InvoiceDate { get; set; }

    public long BranchId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    // "Model : chassis" (bikes) / the products
    public string ItemText { get; set; } = string.Empty;

    public string CardName { get; set; } = string.Empty;

    public int TenureMonths { get; set; }

    public string SchemeCode { get; set; } = string.Empty;

    // The EMI Claim Receivable ledger the sale debited
    public string ClaimLedgerCode { get; set; } = string.Empty;

    public decimal ClaimCharge { get; set; }

    public decimal ClaimInterest { get; set; }

    public decimal ClaimAmount { get; set; }

    // = ClaimAmount until the sheet is approved
    public decimal ApprovedAmount { get; set; }

    public string CutReason { get; set; } = string.Empty;

    public long? CutVoucherId { get; set; }

    public string CutVoucherNo { get; set; } = string.Empty;

    // false : the sheet was cancelled, the sale is free again
    public bool IsActive { get; set; } = true;
}
