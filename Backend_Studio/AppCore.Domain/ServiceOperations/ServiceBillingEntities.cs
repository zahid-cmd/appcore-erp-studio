//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ServiceOperations;


//===============================================================
// Service Operations : service billing (ServiceOperations_Billing_
// Engine.sql; hand-written pages, no Code Sync).
//
// ServiceInvoices         SVI-<branch>-<FY>-<MM>-00001 : one per job card, posted at
//                         once. Labour of the job card, the parts
//                         issued to it, outside work
// ServiceInvoicePayments  how it was collected (a Receipt Voucher)
// ServiceReturns          SVR-000001 : the whole invoice reversed
// FreeServiceClaims       FSC-000001 : the brand reimbursements of
//                         free services, collected and settled
//===============================================================

public class ServiceInvoices
{
    public long ServiceInvoiceId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string InvoiceNo { get; set; } = string.Empty;

    public DateOnly InvoiceDate { get; set; }

    public long BranchId { get; set; }

    public long JobCardId { get; set; }

    public string JobType { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public string ReceivableLedgerCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public decimal LabourTotal { get; set; }

    public decimal PartsTotal { get; set; }

    public decimal OutsideTotal { get; set; }

    public decimal VatTotal { get; set; }

    // The discount of the bill as a whole (the round off) : no line
    // carries it
    public decimal Discount { get; set; }

    // The discounts given on the lines, together
    public decimal LineDiscount { get; set; }

    // The membership of the customer on the date of the bill (owner
    // 2026-12-06) : its discount is a part of LineDiscount, kept
    // apart here; it is posted to the card's Discount ledger
    public long? MembershipId { get; set; }

    public string MembershipNo { get; set; } = string.Empty;

    public string MembershipCardName { get; set; } = string.Empty;

    public decimal MembershipDiscount { get; set; }

    // The Service Campaign of the job (owner 2026-12-11;
    // ServiceInvoices_Campaign.sql) : its waiver of the free service
    // works and its parts / lubricant discount are a part of
    // LineDiscount, kept apart here; posted to the campaign's own ledger
    public long? PromotionalOfferId { get; set; }

    public string PromotionalOfferNo { get; set; } = string.Empty;

    public string CampaignName { get; set; } = string.Empty;

    public decimal CampaignDiscount { get; set; }

    public decimal GrandTotal { get; set; }

    public decimal PaidAmount { get; set; }

    // Credit Allowed (owner 2026-12-08; ServiceInvoices_CreditAllowed.sql) :
    // the part of the bill a user with the page action Credit Sale
    // left on credit. The rest is collected before the delivery.
    // 0 = no credit : the whole bill is collected first.
    public decimal CreditAmount { get; set; }

    public decimal PartsCost { get; set; }

    public long? ReceiptVoucherId { get; set; }

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    // Posted / Returned
    public string Status { get; set; } = "Posted";

    public bool IsDelivered { get; set; }

    public DateTime? DeliveredAt { get; set; }

    public long? DeliveredBy { get; set; }

    public string ReturnNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class ServiceInvoiceLines
{
    public long ServiceInvoiceLineId { get; set; }

    public long ServiceInvoiceId { get; set; }

    public int LineNo { get; set; }

    // Service / Part / Outside
    public string LineType { get; set; } = string.Empty;

    public string ItemKind { get; set; } = "Other";

    public long? ItemId { get; set; }

    public string ItemCode { get; set; } = string.Empty;

    public string ItemName { get; set; } = string.Empty;

    public decimal Quantity { get; set; } = 1;

    public decimal Rate { get; set; }

    public decimal Amount { get; set; }

    // The discount of the line : as typed ("10%" or "50.00") and
    // its amount. VAT is counted on Amount - Discount
    public string DiscountText { get; set; } = string.Empty;

    public decimal Discount { get; set; }

    // The part of Discount that is the membership discount
    public decimal MemberDiscount { get; set; }

    // The part of Discount that is the Service Campaign's (a line
    // takes the membership discount or the campaign's, never both)
    public decimal CampaignDiscount { get; set; }

    // A part of the category type Lubricants (its own section on the
    // bill, its own membership rate)
    public bool IsLubricant { get; set; }

    public bool IsFree { get; set; }

    // A free scheduled service : what the brand pays back
    public decimal ClaimAmount { get; set; }

    public string ClaimLedgerCode { get; set; } = string.Empty;

    public long? BrandManagementId { get; set; }

    public long? FreeServiceClaimId { get; set; }

    public decimal VatRate { get; set; }

    public decimal VatAmount { get; set; }

    // What the customer pays for the line (VAT in it)
    public decimal Total { get; set; }

    // A part : its FIFO cost. Outside work : the vendor's charge
    public decimal Cost { get; set; }

    public string IncomeLedgerCode { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;
}


public class ServiceInvoicePayments
{
    public long ServiceInvoicePaymentId { get; set; }

    public long ServiceInvoiceId { get; set; }

    public int LineNo { get; set; }

    // Cash / Bank / MFS
    public string Mode { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string TransactionRef { get; set; } = string.Empty;
}


public class ServiceReturns
{
    public long ServiceReturnId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string ReturnNo { get; set; } = string.Empty;

    public DateOnly ReturnDate { get; set; }

    public long BranchId { get; set; }

    public long ServiceInvoiceId { get; set; }

    public long JobCardId { get; set; }

    public decimal Amount { get; set; }

    public string Reason { get; set; } = string.Empty;

    public bool ReceiptCancelled { get; set; }

    public bool PartsReturned { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}


public class FreeServiceClaims
{
    public long FreeServiceClaimId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string ClaimNo { get; set; } = string.Empty;

    public DateOnly ClaimDate { get; set; }

    public long BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    // Open / Settled / Cancelled
    public string Status { get; set; } = "Open";

    public DateOnly? SettledDate { get; set; }

    public string SettledLedgerCode { get; set; } = string.Empty;

    public string SettledLedgerName { get; set; } = string.Empty;

    public string SettlementNo { get; set; } = string.Empty;

    public string SettlementRef { get; set; } = string.Empty;

    // Part receipts (owner 2026-12-11) : what the brand paid / was
    // adjusted so far, and what it cut off the claim. The balance
    // (TotalAmount - ReceivedAmount - CutAmount) stays due
    public decimal ReceivedAmount { get; set; }

    public decimal CutAmount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


//===============================================================
// One receipt of a free service claim (owner 2026-12-11) : money
// from the brand, an adjustment with its supplier account, and /
// or a cut with a reason. Each has its own voucher.
//===============================================================

public class FreeServiceClaimReceipts
{
    public long FreeServiceClaimReceiptId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public long FreeServiceClaimId { get; set; }

    public DateOnly ReceiptDate { get; set; }

    // Money, Journal, Cut
    public string Mode { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public decimal CutAmount { get; set; }

    public string CutReason { get; set; } = string.Empty;

    public string CutLedgerCode { get; set; } = string.Empty;

    public string CutLedgerName { get; set; } = string.Empty;

    public string VoucherNo { get; set; } = string.Empty;

    public string Reference { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
