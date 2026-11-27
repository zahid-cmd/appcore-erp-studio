//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Registration Payments (hand-written page, NO Code
// Synchronization). A payment is of one type :
//   Fees   Registration Fees : BRTA fees + submission charges of
//          Pending profiles (they move to Processing)
//   Tips   BRTA Tips of profiles in Processing (they move to
//          Submitted To BRTA)
//   Commission  Registration Commission of profiles Submitted To
//          BRTA or later
// paid by cash / bank / MFS. Every payment writes ONE Payment
// Voucher, posted at once.
//===============================================================

public class RegistrationPaymentListItemDto
{
    public Guid PublicId { get; set; }

    // REG-010101-2627-11-00001
    public string Code { get; set; } = string.Empty;

    // Fees / Tips / Commission
    public string PaymentType { get; set; } = string.Empty;

    // Registration Fees / BRTA Tips / Registration Commission
    public string PaymentTypeText { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string PaymentDate { get; set; } = string.Empty;

    public decimal TotalAmount { get; set; }

    public int ProfileCount { get; set; }

    public string PaymentModes { get; set; } = string.Empty;

    public string PaymentVoucherNo { get; set; } = string.Empty;

    // (to open the print of the voucher)
    public Guid? PaymentVoucherPublicId { get; set; }

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}

// A profile that can be paid (the costs of the profile) / a profile
// of a payment (what was paid)
public class RegistrationPaymentLineDto
{
    public long RegistrationProfileId { get; set; }

    public string ProfileNo { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string RegistrationTypeName { get; set; } = string.Empty;

    // Charged to the customer (the most that can be paid)
    public decimal Charged { get; set; }

    public decimal BrtaFees { get; set; }

    public decimal SubmissionCharges { get; set; }

    public decimal BrtaTips { get; set; }

    public decimal RegistrationCommission { get; set; }

    public decimal Amount { get; set; }
}

public class RegistrationPaymentDto
    : RegistrationPaymentListItemDto
{
    public List<RegistrationPaymentLineDto> Lines { get; set; } = new();
}

public class CreateRegistrationPaymentLineDto
{
    public long RegistrationProfileId { get; set; }

    public decimal BrtaFees { get; set; }

    public decimal SubmissionCharges { get; set; }

    public decimal BrtaTips { get; set; }

    public decimal RegistrationCommission { get; set; }
}

public class CreateRegistrationPaymentDto
{
    // Fees / Tips
    public string PaymentType { get; set; } = string.Empty;

    public long BranchId { get; set; }

    // yyyy-MM-dd
    public string PaymentDate { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public List<CreateRegistrationPaymentLineDto> Lines { get; set; } = new();

    // The money : the rows of the Payment Desk (as a Payment
    // Voucher); Cash / Bank / MFS only
    public List<PaymentVoucherCreditDto> Credits { get; set; } = new();
}

public class CancelRegistrationPaymentDto
{
    public string Reason { get; set; } = string.Empty;
}


public interface IRegistrationPaymentsRepository
{
    Task<List<RegistrationPaymentListItemDto>> GetListAsync();

    Task<RegistrationPaymentDto> GetAsync(Guid publicId);

    // The profiles a payment of this type can still pay
    Task<List<RegistrationPaymentLineDto>> GetPayablesAsync(string type);

    // The number the next payment of the branch and date would
    // get (a preview : nothing is reserved)
    Task<string> GetNextCodeAsync(long branchId, string paymentDate);

    // Pays : writes the Payment Voucher (posted at once)
    Task<RegistrationPaymentDto> CreateAsync(CreateRegistrationPaymentDto dto, long userId);

    // Cancels the payment and its Payment Voucher
    Task CancelAsync(Guid publicId, CancelRegistrationPaymentDto dto, long userId);
}
