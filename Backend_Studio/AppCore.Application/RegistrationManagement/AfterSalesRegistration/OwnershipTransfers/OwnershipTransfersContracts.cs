//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Ownership Transfers (hand-written page, owner 2026-11-25; NEVER
// run Code Sync for it; OwnershipTransfers_Engine.sql).
//
// Collected (Receipt Voucher, from the new owner) -> PaidToBrta
// (Payment Voucher) -> Completed (the new owner everywhere; Journal
// Voucher : the service charge to income) -> HandedOver.
// Cancelled (refund) only while Collected.
//===============================================================

public static class OwnershipStates
{
    public const string Collected = "Collected";

    public const string PaidToBrta = "PaidToBrta";

    public const string Completed = "Completed";

    public const string HandedOver = "HandedOver";

    public const string Cancelled = "Cancelled";
}


public static class OwnershipPurposes
{
    public const string Collection = "OWNERSHIP-COLLECTION";

    public const string Income = "OWNERSHIP-INCOME";
}


// The fixed checklist (owner 2026-11-25) : every one ticked before
// BRTA is paid
public static class OwnershipDocuments
{
    public static readonly (string Key, string Name)[] All =
    {
        ("to-form", "Transfer of Ownership form (TO), signed by both"),
        ("sale-deed", "Sale agreement / affidavit"),
        ("seller-nid", "Seller's NID"),
        ("buyer-nid", "Buyer's NID"),
        ("reg-cert", "Registration certificate"),
        ("tax-token", "Tax token (valid)"),
        ("insurance", "Insurance (valid)"),
        ("photos", "Buyer's photos")
    };
}


public class OwnershipDocumentDto
{
    public string Key { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;
}


public class OwnershipPageDto
{
    public string Today { get; set; } = string.Empty;

    public decimal ServiceCharge { get; set; }

    public List<OwnershipDocumentDto> Documents { get; set; } = new();

    public List<OwnershipTransferRowDto> Transfers { get; set; } = new();

    // the registered bikes (Tax Token Renewals), with no transfer in
    // process
    public List<OwnershipBikeDto> Bikes { get; set; } = new();
}


public class OwnershipBikeDto
{
    public Guid PublicId { get; set; }

    public string Source { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public long CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string TokenExpiry { get; set; } = string.Empty;
}


public class OwnershipTransferRowDto
{
    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public Guid BikePublicId { get; set; }

    public string Status { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string TransferDate { get; set; } = string.Empty;

    public string FromCustomerName { get; set; } = string.Empty;

    public string FromCustomerPhone { get; set; } = string.Empty;

    public string ToCustomerName { get; set; } = string.Empty;

    public string ToCustomerPhone { get; set; } = string.Empty;

    public string Documents { get; set; } = string.Empty;

    public decimal BrtaFee { get; set; }

    public decimal ServiceCharge { get; set; }

    public decimal Amount { get; set; }

    public string PaymentModes { get; set; } = string.Empty;

    public string ReceiptVoucherNo { get; set; } = string.Empty;

    public Guid? ReceiptVoucherPublicId { get; set; }

    public string BrtaDate { get; set; } = string.Empty;

    public string BrtaModes { get; set; } = string.Empty;

    public string BrtaVoucherNo { get; set; } = string.Empty;

    public Guid? BrtaVoucherPublicId { get; set; }

    public string CompletedDate { get; set; } = string.Empty;

    public string ReferenceNo { get; set; } = string.Empty;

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


public class CollectOwnershipDto
{
    public Guid BikePublicId { get; set; }

    public long ToCustomerId { get; set; }

    // yyyy-MM-dd
    public string TransferDate { get; set; } = string.Empty;

    // keys of OwnershipDocuments, ticked so far
    public List<string> Documents { get; set; } = new();

    public decimal BrtaFee { get; set; }

    public decimal ServiceCharge { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();
}


public class OwnershipDocumentsDto
{
    public List<string> Documents { get; set; } = new();
}


public class CompleteOwnershipDto
{
    public string Date { get; set; } = string.Empty;

    public string ReferenceNo { get; set; } = string.Empty;
}


public interface IOwnershipTransfersRepository
{
    Task<OwnershipPageDto> GetPageAsync();

    Task<OwnershipTransferRowDto> GetAsync(Guid publicId);

    Task<OwnershipTransferRowDto> CollectAsync(CollectOwnershipDto dto, long userId);

    // the checklist (until BRTA is paid)
    Task SetDocumentsAsync(Guid publicId, OwnershipDocumentsDto dto, long userId);

    // the same bodies as Tax Token Renewals
    Task PayBrtaAsync(Guid publicId, PayTaxTokenDto dto, long userId);

    Task CompleteAsync(Guid publicId, CompleteOwnershipDto dto, long userId);

    Task HandOverAsync(Guid publicId, HandOverTaxTokenDto dto, long userId);

    Task CancelAsync(Guid publicId, PayTaxTokenDto dto, long userId);

    Task UndoAsync(Guid publicId, UndoTaxTokenDto dto, long userId);
}
