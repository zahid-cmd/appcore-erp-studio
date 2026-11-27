//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Completed (Registration Profiles) and Delivery
// Acknowledgements (hand-written pages, NO Code Synchronization;
// RegistrationDelivery_Engine.sql). No accounting. A delivery
// hands over the Registration Acknowledgement Slip (owner
// 2026-11-23).
//===============================================================

// Registration Completed : the number and date BRTA gave
public class CompleteRegistrationDto
{
    public string RegistrationNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string RegistrationDate { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}


// A Delivery Acknowledgement (list and view), or a profile that can
// be delivered (PublicId empty, Code '')
public class RegistrationDeliveryDto
{
    public Guid PublicId { get; set; }

    // RDA-010101-2627-11-00001
    public string Code { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string DeliveryDate { get; set; } = string.Empty;

    public long RegistrationProfileId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public string RegistrationTypeName { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string RegistrationDate { get; set; } = string.Empty;

    // Customer / Nominee
    public string ReceivedBy { get; set; } = "Customer";

    public string ReceivedByName { get; set; } = string.Empty;

    public string ReceivedByPhone { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;
}


public class CreateRegistrationDeliveryDto
{
    public long RegistrationProfileId { get; set; }

    // yyyy-MM-dd
    public string DeliveryDate { get; set; } = string.Empty;

    // Customer / Nominee
    public string ReceivedBy { get; set; } = "Customer";

    public string ReceivedByName { get; set; } = string.Empty;

    public string ReceivedByPhone { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}


public class CancelRegistrationDeliveryDto
{
    public string Reason { get; set; } = string.Empty;
}


public interface IRegistrationDeliveriesRepository
{
    // Registration Completed : Submitted To BRTA -> Registration
    // Completed, with the number and date BRTA gave
    Task CompleteAsync(Guid profilePublicId, CompleteRegistrationDto dto, long userId);

    // Taken back : Registration Completed -> Submitted To BRTA
    Task UndoCompleteAsync(Guid profilePublicId, long userId);

    // profile id -> its registration number and date (yyyy-MM-dd)
    Task<Dictionary<long, (string No, string Date)>> GetCompletionsAsync();

    Task<List<RegistrationDeliveryDto>> GetListAsync();

    Task<RegistrationDeliveryDto> GetAsync(Guid publicId);

    // The profiles that can be delivered (Registration Completed)
    Task<List<RegistrationDeliveryDto>> GetDeliverablesAsync();

    // The number the next acknowledgement would get (a preview)
    Task<string> GetNextCodeAsync(long branchId, string deliveryDate);

    // Saves : the profile moves to Delivered
    Task<RegistrationDeliveryDto> CreateAsync(CreateRegistrationDeliveryDto dto, long userId);

    // Cancels : the profile goes back to Registration Completed
    Task CancelAsync(Guid publicId, CancelRegistrationDeliveryDto dto, long userId);
}
