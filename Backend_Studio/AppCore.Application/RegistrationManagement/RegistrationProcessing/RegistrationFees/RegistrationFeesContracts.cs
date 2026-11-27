//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Fees (hand-written page, NO Code Synchronization;
// RegistrationFees_Engine.sql). One entry is of one type, for ONE
// Registration Profile :
//   Collection    the due of a partly collected registration
//   Cancellation  the registration is cancelled
//   Refund        money of a cancelled registration, paid back
//   Forfeiture    money of a cancelled registration, kept
//===============================================================

public static class RegistrationFeeTypes
{
    public const string Collection = "Collection";

    public const string Cancellation = "Cancellation";

    public const string Refund = "Refund";

    public const string Forfeiture = "Forfeiture";
}


// Where a registration stands before it is a Registration Profile
// the company works on (Customer Files show it)
public static class RegistrationHoldStates
{
    // Fully collected : on Registration Profiles
    public const string Released = "Released";

    // Credit sale : the customer still owes on the invoice
    public const string Locked = "Locked";

    // Partial payment on the sale : a due is left
    public const string PartiallyCollected = "PartiallyCollected";

    public const string Cancelled = "Cancelled";
}


public class RegistrationFeeEntryDto
{
    public Guid PublicId { get; set; }

    // RGF-010101-2627-11-00001
    public string Code { get; set; } = string.Empty;

    // Collection / Cancellation / Refund / Forfeiture
    public string EntryType { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string EntryDate { get; set; } = string.Empty;

    public Guid ProfilePublicId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string RegistrationTypeName { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string PaymentModes { get; set; } = string.Empty;

    // Receipt / Payment / Journal ('' : none)
    public string VoucherType { get; set; } = string.Empty;

    public string VoucherNo { get; set; } = string.Empty;

    // (to open the print of the voucher)
    public Guid? VoucherPublicId { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public string CreatedDate { get; set; } = string.Empty;

    //-----------------------------------------------------------
    // (2026-11-24) The registration of the entry, read live :
    // a Collection of a cancelled registration shows on the
    // Cancellation tab; a Cancellation shows the money settled.
    //-----------------------------------------------------------

    // Pending / Cancelled / ... of the Registration Profile
    public string ProfileStatus { get; set; } = string.Empty;

    // The registration fees fixed on the sale
    public decimal ProfileAmount { get; set; }

    // Received (the sale's part + the collections not cancelled)
    public decimal Received { get; set; }

    public decimal Refunded { get; set; }

    public decimal Forfeited { get; set; }

    // Still with the company : Received - Refunded - Forfeited
    public decimal Held { get; set; }
}


// A Registration Profile an entry of the type can be made for
public class RegistrationFeeCandidateDto
{
    public long RegistrationProfileId { get; set; }

    public Guid PublicId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public string SalesInvoiceDate { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string RegistrationTypeName { get; set; } = string.Empty;

    // Released / Locked / PartiallyCollected / Cancelled
    public string HoldState { get; set; } = string.Empty;

    // The registration fees fixed on the sale
    public decimal Amount { get; set; }

    // Received so far (the sale's part + the collections)
    public decimal Collected { get; set; }

    // Amount - Collected
    public decimal Due { get; set; }

    // Money of a cancelled registration still with the company
    public decimal Held { get; set; }

    // The most an entry of the type can take (0 : a Cancellation)
    public decimal MaxAmount { get; set; }

    // (owner 2026-11-23) Collection : a sold bike with no
    // registration yet (its Customer File is Not Collected). The
    // type and the fees are fixed on the first collection.
    public bool IsNew { get; set; }

    // (0 : a new one)
    public long RegistrationTypeId { get; set; }

    public Guid? CustomerFilePublicId { get; set; }

    // Fuel / Electric : the types the bike can take
    public string VehiclePower { get; set; } = string.Empty;
}


// A registration type a first collection can fix (its current
// fee row on the date)
public class RegistrationFeeTypeOptionDto
{
    public long RegistrationTypeId { get; set; }

    public string Name { get; set; } = string.Empty;

    // Fuel / Electric ('' : any)
    public string VehiclePower { get; set; } = string.Empty;

    public decimal Minimum { get; set; }

    public decimal Maximum { get; set; }
}


public class RegistrationFeesPageDto
{
    public string Today { get; set; } = string.Empty;

    public List<RegistrationFeeEntryDto> Entries { get; set; } = new();
}


public class CreateRegistrationFeeEntryDto
{
    // Collection / Cancellation / Refund / Forfeiture
    public string EntryType { get; set; } = string.Empty;

    public Guid ProfilePublicId { get; set; }

    // yyyy-MM-dd
    public string EntryDate { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    // Collection : the rows of the Payment Desk (as a Receipt
    // Voucher)
    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();

    // Refund : the rows of the Payment Desk (as a Payment Voucher);
    // Cash / Bank / MFS only
    public List<PaymentVoucherCreditDto> Credits { get; set; } = new();

    // Collection for a bike with no registration yet : its
    // Customer File, the type and the registration fees (between
    // the type's minimum and maximum). ProfilePublicId is empty.
    public Guid? CustomerFilePublicId { get; set; }

    public long RegistrationTypeId { get; set; }

    public decimal RegistrationAmount { get; set; }
}


public class CancelRegistrationFeeEntryDto
{
    public string Reason { get; set; } = string.Empty;
}


public interface IRegistrationFeesRepository
{
    Task<RegistrationFeesPageDto> GetPageAsync();

    Task<List<RegistrationFeeCandidateDto>> GetCandidatesAsync(string type);

    // yyyy-MM-dd
    Task<List<RegistrationFeeTypeOptionDto>> GetTypeOptionsAsync(string date);

    Task<RegistrationFeeEntryDto> CreateAsync(CreateRegistrationFeeEntryDto dto, long userId);

    Task CancelAsync(Guid publicId, CancelRegistrationFeeEntryDto dto, long userId);
}
