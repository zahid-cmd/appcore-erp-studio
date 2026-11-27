//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Completed / Delivered (RegistrationDelivery_
// Engine.sql; hand-written pages, NO Code Synchronization).
//
// RegistrationCompletions  the registration number and date BRTA
//                          gave, one row per completed profile
//                          (deleted when the completion is taken
//                          back)
// RegistrationDeliveries   RDA-010101-2627-11-00001 : a Delivery
//                          Acknowledgement : the Registration
//                          Acknowledgement Slip handed over, to
//                          whom. Never edited : cancelled.
//===============================================================

public class RegistrationCompletions
{
    public long CompletionId { get; set; }

    public long RegistrationProfileId { get; set; }

    public string RegistrationNo { get; set; } = string.Empty;

    public DateOnly RegistrationDate { get; set; }

    public string Remarks { get; set; } = string.Empty;

    // The Journal Voucher of the completion : the commission moved
    // to the Registration Commission Account and the surplus to
    // income (null : nothing was left to post)
    public decimal CommissionAmount { get; set; }

    public decimal SurplusAmount { get; set; }

    public long? JournalVoucherId { get; set; }

    public string JournalVoucherNo { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}

public class RegistrationDeliveries
{
    public long DeliveryId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string Code { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public DateOnly DeliveryDate { get; set; }

    public long RegistrationProfileId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    // Customer / Nominee (as on Bike Deliveries)
    public string ReceivedBy { get; set; } = "Customer";

    public string ReceivedByName { get; set; } = string.Empty;

    public string ReceivedByPhone { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
