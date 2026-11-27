//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Fees (RegistrationFees_Engine.sql; hand-written
// page, NO Code Synchronization) : what happens to the
// registration money of ONE Registration Profile after the sale.
//
//   Collection    the due of a partly collected registration is
//                 received (Receipt Voucher)
//   Cancellation  the registration is cancelled (no voucher)
//   Refund        money of a cancelled registration is paid back
//                 (Payment Voucher)
//   Forfeiture    money of a cancelled registration is kept by
//                 the company (Journal Voucher)
//
// Numbered as a voucher : RGF-010101-2627-11-00001. Never edited :
// cancelled (its voucher too). A Cancellation is not taken back.
//===============================================================

public class RegistrationFeeEntries
{
    public long FeeEntryId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    // Collection / Cancellation / Refund / Forfeiture
    public string EntryType { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public DateOnly EntryDate { get; set; }

    public long RegistrationProfileId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    // 0 for a Cancellation
    public decimal Amount { get; set; }

    // "Cash, Bank" ('' : no money moved by hand)
    public string PaymentModes { get; set; } = string.Empty;

    // Receipt / Payment / Journal ('' : none)
    public string VoucherType { get; set; } = string.Empty;

    public long? VoucherId { get; set; }

    public Guid? VoucherPublicId { get; set; }

    public string VoucherNo { get; set; } = string.Empty;

    // The reason of a cancellation, refund or forfeiture
    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
