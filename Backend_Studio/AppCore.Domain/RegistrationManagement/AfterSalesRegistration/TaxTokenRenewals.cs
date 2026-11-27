//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Tax Token Renewals (TaxTokenRenewals_Engine.sql; hand-written
// page, NO Code Synchronization; owner 2026-11-25).
//
//   TaxTokenBikes     a bike whose tax token is tracked : ours
//                     (its Registration Profile completed; made by
//                     the page itself) or an outside one (added by
//                     hand). TokenExpiry is the date it runs out.
//   TaxTokenRenewals  one renewal : Collected -> PaidToBrta ->
//                     Renewed -> HandedOver (or Cancelled, with a
//                     refund, before BRTA is paid). Numbered as a
//                     voucher : TTR-010101-2627-11-00001.
//   TaxTokenCalls     the calls made to the customer.
//===============================================================

public class TaxTokenBikes
{
    public long TaxTokenBikeId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // Ours / Outside
    public string Source { get; set; } = "Ours";

    // Ours : the Registration Profile
    public long? RegistrationProfileId { get; set; }

    public long BranchId { get; set; }

    public long CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    // DHAKA METRO HA 12-3456
    public string RegistrationNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public long RegistrationTypeId { get; set; }

    public string RegistrationTypeName { get; set; } = string.Empty;

    // the plan's years (renewed for the same by default)
    public int ValidityYears { get; set; }

    public DateOnly? RegisteredDate { get; set; }

    // the date the token runs out
    public DateOnly TokenExpiry { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class TaxTokenRenewals
{
    public long RenewalId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    public long TaxTokenBikeId { get; set; }

    public long BranchId { get; set; }

    // Collected / PaidToBrta / Renewed / HandedOver / Cancelled
    public string Status { get; set; } = "Collected";

    // the collection
    public DateOnly RenewalDate { get; set; }

    public int Years { get; set; }

    public DateOnly OldExpiry { get; set; }

    public decimal BrtaFee { get; set; }

    public decimal LateFine { get; set; }

    public decimal ServiceCharge { get; set; }

    public decimal Amount { get; set; }

    public string PaymentModes { get; set; } = string.Empty;

    public long? ReceiptVoucherId { get; set; }

    public Guid? ReceiptVoucherPublicId { get; set; }

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    // BRTA paid
    public DateOnly? BrtaDate { get; set; }

    public string BrtaModes { get; set; } = string.Empty;

    public long? BrtaVoucherId { get; set; }

    public Guid? BrtaVoucherPublicId { get; set; }

    public string BrtaVoucherNo { get; set; } = string.Empty;

    // renewed
    public DateOnly? RenewedDate { get; set; }

    public DateOnly? NewExpiry { get; set; }

    public string TokenNo { get; set; } = string.Empty;

    public long? JournalVoucherId { get; set; }

    public Guid? JournalVoucherPublicId { get; set; }

    public string JournalVoucherNo { get; set; } = string.Empty;

    // handed over
    public DateOnly? HandedOverDate { get; set; }

    // Customer / Nominee
    public string HandedTo { get; set; } = string.Empty;

    public string HandedToName { get; set; } = string.Empty;

    public string HandedToPhone { get; set; } = string.Empty;

    // cancelled (refund)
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


public class TaxTokenCalls
{
    public long CallId { get; set; }

    public long TaxTokenBikeId { get; set; }

    public DateTime CallDate { get; set; }

    // Will come / No answer / Wrong number / Renewed elsewhere /
    // Not interested
    public string Result { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;

    // Will come : when; Renewed elsewhere : the new expiry
    public DateOnly? NextDate { get; set; }

    public long CalledBy { get; set; }

    public string CalledByName { get; set; } = string.Empty;
}
