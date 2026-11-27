//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Tax Token Renewals (hand-written page, owner 2026-11-25; NEVER
// run Code Sync for it; TaxTokenRenewals_Engine.sql).
//
// A renewal : Collected (Receipt Voucher) -> PaidToBrta (Payment
// Voucher) -> Renewed (new expiry; Journal Voucher : the service
// charge to income) -> HandedOver. Cancelled (refund) only while
// Collected.
//===============================================================

public static class TaxTokenStates
{
    public const string Collected = "Collected";

    public const string PaidToBrta = "PaidToBrta";

    public const string Renewed = "Renewed";

    public const string HandedOver = "HandedOver";

    public const string Cancelled = "Cancelled";
}


// Posting Setup purposes (chosen on Settings > Account Settings >
// Posting Setup; TaxTokenRenewals_Engine.sql makes the rows)
public static class TaxTokenPurposes
{
    // holds the renewal money until BRTA is paid / the service
    // charge is moved to income
    public const string Collection = "TAXTOKEN-COLLECTION";

    // the service charge (income)
    public const string Income = "TAXTOKEN-INCOME";
}


public class TaxTokenPageDto
{
    // yyyy-MM-dd (Bangladesh time)
    public string Today { get; set; } = string.Empty;

    // System Configuration : Due Soon window, service charge
    public int DueSoonDays { get; set; } = 30;

    public decimal ServiceCharge { get; set; }

    public List<TaxTokenBikeRowDto> Bikes { get; set; } = new();

    public List<TaxTokenRenewalRowDto> Renewals { get; set; } = new();

    // registration types and branches (outside bike)
    public List<TaxTokenTypeDto> Types { get; set; } = new();

    public List<TaxTokenBranchDto> Branches { get; set; } = new();
}


public class TaxTokenBranchDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;
}


public class TaxTokenTypeDto
{
    public long RegistrationTypeId { get; set; }

    public string Name { get; set; } = string.Empty;

    public int ValidityYears { get; set; }
}


public class TaxTokenBikeRowDto
{
    public Guid PublicId { get; set; }

    // Ours / Outside
    public string Source { get; set; } = string.Empty;

    public string ProfileNo { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string RegistrationTypeName { get; set; } = string.Empty;

    public int ValidityYears { get; set; }

    // yyyy-MM-dd
    public string TokenExpiry { get; set; } = string.Empty;

    // negative : late
    public int DaysLeft { get; set; }

    // DueSoon / Overdue / InProcess / Later
    public string State { get; set; } = string.Empty;

    // the renewal in process ('' : none)
    public Guid? OpenRenewalPublicId { get; set; }

    public string OpenRenewalCode { get; set; } = string.Empty;

    public string OpenRenewalStatus { get; set; } = string.Empty;

    // "24 Nov, No answer" ('' : no call)
    public string LastCall { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}


public class TaxTokenRenewalRowDto
{
    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public Guid BikePublicId { get; set; }

    public string Status { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string RenewalDate { get; set; } = string.Empty;

    public int Years { get; set; }

    public string OldExpiry { get; set; } = string.Empty;

    public string NewExpiry { get; set; } = string.Empty;

    public string TokenNo { get; set; } = string.Empty;

    public decimal BrtaFee { get; set; }

    public decimal LateFine { get; set; }

    public decimal ServiceCharge { get; set; }

    public decimal Amount { get; set; }

    public string PaymentModes { get; set; } = string.Empty;

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    public Guid? ReceiptVoucherPublicId { get; set; }

    public string BrtaDate { get; set; } = string.Empty;

    public string BrtaModes { get; set; } = string.Empty;

    public string BrtaVoucherNo { get; set; } = string.Empty;

    public Guid? BrtaVoucherPublicId { get; set; }

    public string RenewedDate { get; set; } = string.Empty;

    public string JournalVoucherNo { get; set; } = string.Empty;

    public Guid? JournalVoucherPublicId { get; set; }

    public string HandedOverDate { get; set; } = string.Empty;

    public string HandedTo { get; set; } = string.Empty;

    public string HandedToName { get; set; } = string.Empty;

    public string HandedToPhone { get; set; } = string.Empty;

    public string RefundVoucherNo { get; set; } = string.Empty;

    public Guid? RefundVoucherPublicId { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}


public class TaxTokenCallDto
{
    // yyyy-MM-ddTHH:mm (Bangladesh time)
    public string CallDate { get; set; } = string.Empty;

    public string Result { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;

    public string NextDate { get; set; } = string.Empty;

    public string CalledByName { get; set; } = string.Empty;
}


// One bike : its renewals (newest first) and calls
public class TaxTokenBikeDetailDto
{
    public TaxTokenBikeRowDto Bike { get; set; } = new();

    public string RegisteredDate { get; set; } = string.Empty;

    public List<TaxTokenRenewalRowDto> Renewals { get; set; } = new();

    public List<TaxTokenCallDto> Calls { get; set; } = new();
}


public class SaveTaxTokenBikeDto
{
    public long CustomerId { get; set; }

    public long BranchId { get; set; }

    public string RegistrationNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public long RegistrationTypeId { get; set; }

    // yyyy-MM-dd
    public string TokenExpiry { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}


public class SaveTaxTokenCallDto
{
    public Guid BikePublicId { get; set; }

    public string Result { get; set; } = string.Empty;

    public string Notes { get; set; } = string.Empty;

    // yyyy-MM-dd ('' : none)
    public string NextDate { get; set; } = string.Empty;
}


public class CollectTaxTokenDto
{
    public Guid BikePublicId { get; set; }

    // yyyy-MM-dd
    public string RenewalDate { get; set; } = string.Empty;

    public int Years { get; set; }

    public decimal BrtaFee { get; set; }

    public decimal LateFine { get; set; }

    public decimal ServiceCharge { get; set; }

    public string Remarks { get; set; } = string.Empty;

    // the Payment Desk rows (as a Receipt Voucher)
    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();
}


// Pay BRTA, or Cancel (the refund)
public class PayTaxTokenDto
{
    // yyyy-MM-dd
    public string Date { get; set; } = string.Empty;

    // Cancel : why
    public string Reason { get; set; } = string.Empty;

    // the Payment Desk rows (as a Payment Voucher) : Cash / Bank /
    // MFS
    public List<PaymentVoucherCreditDto> Credits { get; set; } = new();
}


public class RenewTaxTokenDto
{
    // yyyy-MM-dd
    public string Date { get; set; } = string.Empty;

    public string NewExpiry { get; set; } = string.Empty;

    public string TokenNo { get; set; } = string.Empty;
}


public class HandOverTaxTokenDto
{
    public string Date { get; set; } = string.Empty;

    // Customer / Nominee
    public string HandedTo { get; set; } = "Customer";

    public string Name { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;
}


public class UndoTaxTokenDto
{
    public string Reason { get; set; } = string.Empty;
}


public interface ITaxTokenRenewalsRepository
{
    Task<TaxTokenPageDto> GetPageAsync();

    Task<TaxTokenBikeDetailDto> GetBikeAsync(Guid bikePublicId);

    Task<TaxTokenBikeRowDto> AddBikeAsync(SaveTaxTokenBikeDto dto, long userId);

    Task RemoveBikeAsync(Guid bikePublicId, long userId);

    Task AddCallAsync(SaveTaxTokenCallDto dto, long userId, string userName);

    Task<TaxTokenRenewalRowDto> CollectAsync(CollectTaxTokenDto dto, long userId);

    Task PayBrtaAsync(Guid renewalPublicId, PayTaxTokenDto dto, long userId);

    Task RenewAsync(Guid renewalPublicId, RenewTaxTokenDto dto, long userId);

    Task HandOverAsync(Guid renewalPublicId, HandOverTaxTokenDto dto, long userId);

    // Collected only : the money refunded (Payment Voucher)
    Task CancelAsync(Guid renewalPublicId, PayTaxTokenDto dto, long userId);

    // one step back : HandedOver -> Renewed -> PaidToBrta ->
    // Collected (its voucher cancelled)
    Task UndoAsync(Guid renewalPublicId, UndoTaxTokenDto dto, long userId);
}
