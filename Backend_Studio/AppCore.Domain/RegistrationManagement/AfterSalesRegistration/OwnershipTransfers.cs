//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Ownership Transfers (OwnershipTransfers_Engine.sql; hand-written
// page, NO Code Synchronization; owner 2026-11-25).
//
// A registered bike (a Tax Token Renewals bike : ours or outside)
// changes owner at BRTA :
//   Collected -> PaidToBrta -> Completed (the new owner everywhere)
//   -> HandedOver; Cancelled (refund) only while Collected.
// Numbered as a voucher : OTR-010101-2627-11-00001.
//===============================================================

public class OwnershipTransfers
{
    public long TransferId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    public long TaxTokenBikeId { get; set; }

    public long BranchId { get; set; }

    // Collected / PaidToBrta / Completed / HandedOver / Cancelled
    public string Status { get; set; } = "Collected";

    public DateOnly TransferDate { get; set; }

    // the owner before
    public long FromCustomerId { get; set; }

    public string FromCustomerName { get; set; } = string.Empty;

    public string FromCustomerPhone { get; set; } = string.Empty;

    // the new owner (pays)
    public long ToCustomerId { get; set; }

    public string ToCustomerName { get; set; } = string.Empty;

    public string ToCustomerPhone { get; set; } = string.Empty;

    // the checklist ticked (keys, comma separated)
    public string Documents { get; set; } = string.Empty;

    public decimal BrtaFee { get; set; }

    public decimal ServiceCharge { get; set; }

    public decimal Amount { get; set; }

    public string PaymentModes { get; set; } = string.Empty;

    public long? ReceiptVoucherId { get; set; }

    public Guid? ReceiptVoucherPublicId { get; set; }

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    public DateOnly? BrtaDate { get; set; }

    public string BrtaModes { get; set; } = string.Empty;

    public long? BrtaVoucherId { get; set; }

    public Guid? BrtaVoucherPublicId { get; set; }

    public string BrtaVoucherNo { get; set; } = string.Empty;

    public DateOnly? CompletedDate { get; set; }

    // BRTA's reference of the new papers (optional)
    public string ReferenceNo { get; set; } = string.Empty;

    public long? JournalVoucherId { get; set; }

    public Guid? JournalVoucherPublicId { get; set; }

    public string JournalVoucherNo { get; set; } = string.Empty;

    public DateOnly? HandedOverDate { get; set; }

    // Customer / Nominee
    public string HandedTo { get; set; } = string.Empty;

    public string HandedToName { get; set; } = string.Empty;

    public string HandedToPhone { get; set; } = string.Empty;

    public long? RefundVoucherId { get; set; }

    public Guid? RefundVoucherPublicId { get; set; }

    public string RefundVoucherNo { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}
