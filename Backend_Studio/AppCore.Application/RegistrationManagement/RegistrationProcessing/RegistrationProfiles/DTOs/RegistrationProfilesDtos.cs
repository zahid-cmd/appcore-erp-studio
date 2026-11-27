//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Profiles : list (one per registered chassis)
//===============================================================

public class RegistrationProfileRowDto
{
    public long RegistrationProfileId { get; set; }

    public Guid PublicId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string ProfileDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public string SalesInvoiceDate { get; set; } = string.Empty;

    public string CustomerFileNo { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string SalesmanName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    // CKD documents of the chassis : Yes / No
    public string CkdStatus { get; set; } = "No";

    public string EngineNo { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public string VehiclePower { get; set; } = string.Empty;

    public string RegistrationTypeName { get; set; } = string.Empty;

    public string RegistrationPlan { get; set; } = string.Empty;

    public string RegistrationMode { get; set; } = string.Empty;

    public int ValidityYears { get; set; }

    public decimal Amount { get; set; }

    public decimal CollectedAmount { get; set; }

    public decimal BrtaFees { get; set; }

    public decimal SubmissionCharges { get; set; }

    public decimal BrtaTips { get; set; }

    public decimal RegistrationCommission { get; set; }

    public decimal TotalCost { get; set; }

    public decimal Surplus { get; set; }

    // Pending / Processing / SubmittedToBrta / RegistrationCompleted
    // / Delivered / Cancelled
    public string Status { get; set; } = string.Empty;

    public string StatusDate { get; set; } = string.Empty;

    // Days in the status, and over the Stage Timings' expected days
    public int DaysInStatus { get; set; }

    public bool Overdue { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    // Registration Completed : the number and date BRTA gave
    // ('' until then)
    public string RegistrationNo { get; set; } = string.Empty;

    public string RegistrationDate { get; set; } = string.Empty;

    // In-House EMI, registration in the name of the company : the
    // transfer to the customer is due once the EMI Agreement is
    // Closed; CustomerTransferDate '' = not transferred yet
    public bool InCompanyName { get; set; }

    public bool TransferDue { get; set; }

    public string CustomerTransferDate { get; set; } = string.Empty;

    public string CreatedDate { get; set; } = string.Empty;
}


public class RegistrationProfilesListDto
{
    public List<RegistrationProfileRowDto> Rows { get; set; } = new();

    // Stage key -> name (Stage Timings), in order
    public List<RegistrationProfileStageDto> Stages { get; set; } = new();
}


public class RegistrationProfileStageDto
{
    public string StageKey { get; set; } = string.Empty;

    public string StageName { get; set; } = string.Empty;

    public int? ExpectedDays { get; set; }

    public string ColorCode { get; set; } = string.Empty;
}


//===============================================================
// One Registration Profile, from the sale to the delivery of the
// Registration Acknowledgement Slip (the full page view and its
// print) : the profile, its payments, its completion and its
// delivery. (Its journals : Auto Journal Registers.)
//===============================================================

public class RegistrationProfileDetailDto
{
    public RegistrationProfileRowDto Profile { get; set; } = new();

    // Not cancelled, oldest first
    public List<RegistrationProfilePaymentDto> Payments { get; set; } = new();

    // null : not completed
    public RegistrationProfileCompletionDto? Completion { get; set; }

    // null : not delivered
    public RegistrationProfileDeliveryDto? Delivery { get; set; }
}

public class RegistrationProfilePaymentDto
{
    public Guid PublicId { get; set; }

    // REG-010101-2627-11-00001
    public string Code { get; set; } = string.Empty;

    // Fees / Tips / Commission
    public string PaymentType { get; set; } = string.Empty;

    public string PaymentTypeText { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string PaymentDate { get; set; } = string.Empty;

    // Of this profile
    public decimal Amount { get; set; }

    public string PaymentModes { get; set; } = string.Empty;

    public string PaymentVoucherNo { get; set; } = string.Empty;
}

public class RegistrationProfileCompletionDto
{
    public string RegistrationNo { get; set; } = string.Empty;

    public string RegistrationDate { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    // '' : nothing was posted
    public string JournalVoucherNo { get; set; } = string.Empty;

    public decimal CommissionAmount { get; set; }

    public decimal SurplusAmount { get; set; }
}

public class RegistrationProfileDeliveryDto
{
    public Guid PublicId { get; set; }

    // RDA-010101-2627-11-00001
    public string Code { get; set; } = string.Empty;

    public string DeliveryDate { get; set; } = string.Empty;

    // Customer / Nominee
    public string ReceivedBy { get; set; } = string.Empty;

    public string ReceivedByName { get; set; } = string.Empty;

    public string ReceivedByPhone { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}
