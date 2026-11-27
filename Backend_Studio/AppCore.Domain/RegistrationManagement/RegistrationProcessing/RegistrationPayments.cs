//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Payments (RegistrationPayments_Engine.sql; hand-
// written page, NO Code Synchronization).
//
// RegistrationPayments      REG-010101-2627-11-00001 : the BRTA
//                           fees, submission charges and BRTA tips
//                           of one or many Registration Profiles,
//                           with its Payment Voucher (posted at
//                           once). Never edited : cancelled (the
//                           voucher too).
// RegistrationPaymentLines  one per profile paid
//===============================================================

public class RegistrationPayments
{
    public long PaymentId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    // Fees (BRTA fees + submission charges) / Tips (BRTA tips) /
    // Commission (registration commission)
    public string PaymentType { get; set; } = "Fees";

    public long BranchId { get; set; }

    public DateOnly PaymentDate { get; set; }

    public decimal TotalAmount { get; set; }

    public int ProfileCount { get; set; }

    // "Cash, Bank"
    public string PaymentModes { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public long? PaymentVoucherId { get; set; }

    public string PaymentVoucherNo { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}

public class RegistrationPaymentLines
{
    public long PaymentLineId { get; set; }

    public long PaymentId { get; set; }

    public long RegistrationProfileId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    public decimal BrtaFees { get; set; }

    public decimal SubmissionCharges { get; set; }

    public decimal BrtaTips { get; set; }

    public decimal RegistrationCommission { get; set; }

    // All of them together
    public decimal Amount { get; set; }
}
