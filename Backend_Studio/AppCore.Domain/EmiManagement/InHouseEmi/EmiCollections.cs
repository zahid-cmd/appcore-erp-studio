//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.EmiManagement.InHouseEmi;

//===============================================================
// EMI Collections (EMI Management > In-House EMI, hand-written
// page : NEVER run Code Sync for it; tables made by
// EmiCollections_Engine.sql)
//
//   EmiCollections       the instalments a customer pays on one
//                        EMI agreement; the number is its Receipt
//                        Voucher's number
//   EmiCollectionLines   what each instalment got
//
// Posted on save, never changed : cancelled with a reason.
//===============================================================

public class EmiCollections
{
    public long EmiCollectionId { get; set; }

    public Guid PublicId { get; set; }

    public string CollectionNo { get; set; } = string.Empty;

    // The Journal Voucher that charged the interest and the late
    // penalty to the customer ('' : none, principal only)
    public string ChargeVoucherNo { get; set; } = string.Empty;

    public DateOnly CollectionDate { get; set; }

    public long BranchId { get; set; }

    // The agreement (copied for the list)
    public long EmiAgreementId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    // Amount = Principal + Interest + Penalty
    public decimal Principal { get; set; }

    public decimal Interest { get; set; }

    public decimal Penalty { get; set; }

    public decimal Amount { get; set; }

    // Close Early (step 5) : the collection paid everything that
    // was left; Rebate = the interest of the later months given up
    public bool IsEarlyClose { get; set; }

    public decimal Rebate { get; set; }

    public string ReceivedIn { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}

public class EmiCollectionLines
{
    public long EmiCollectionLineId { get; set; }

    public long EmiCollectionId { get; set; }

    public long EmiAgreementInstalmentId { get; set; }

    public int InstalmentNo { get; set; }

    public DateOnly DueDate { get; set; }

    public decimal Principal { get; set; }

    public decimal Interest { get; set; }

    public decimal Penalty { get; set; }

    // Interest of the instalment rebated by an early close
    public decimal Rebate { get; set; }
}
