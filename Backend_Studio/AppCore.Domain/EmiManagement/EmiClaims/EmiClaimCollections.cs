//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.EmiManagement.EmiClaims;

//===============================================================
// EMI Claim Collections (EmiClaimCollections_Engine.sql; hand-
// written page, NO Code Synchronization) : what the supplier of
// ONE brand gave against the approved EMI Claim Sheets (several
// sheets in one collection), in ONE way :
//
//   Money       Dr the bank / cash account
//   Adjustment  Dr the supplier's payable
//               Cr the brand's EMI Claim Receivable
//
// Posted at once under its own number (ECC-010101-2627-11-00001).
// Never edited : cancelled with a reason (the journal is reversed,
// the sheets go back).
//===============================================================

public static class EmiClaimReceiveModes
{
    // To a bank / cash account
    public const string Money = "Money";

    // Against what the company owes the supplier
    public const string Adjustment = "Adjustment";
}

public class EmiClaimCollections
{
    public long EmiClaimCollectionId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string CollectionNo { get; set; } = string.Empty;

    public DateOnly CollectionDate { get; set; }

    // The branch of the number (of the first sheet)
    public long BranchId { get; set; }

    public long BrandId { get; set; }

    public string BrandCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ReceiveMode { get; set; } = EmiClaimReceiveModes.Money;

    // The account debited : the bank / cash ledger, or the
    // supplier's payable
    public string DebitLedgerCode { get; set; } = string.Empty;

    public string DebitLedgerName { get; set; } = string.Empty;

    // Adjustment only
    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string ReferenceNo { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public int SheetCount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    // Deleted (a cancelled collection only) : off the list, kept
    // in the database; Restore brings the last one back
    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}

// The amount against one sheet (one row per EMI Claim Receivable
// ledger of the sheet : almost always one)
public class EmiClaimCollectionLines
{
    public long EmiClaimCollectionLineId { get; set; }

    public long EmiClaimCollectionId { get; set; }

    public int LineNo { get; set; }

    public long EmiClaimSheetId { get; set; }

    public string SheetNo { get; set; } = string.Empty;

    // The balance of the sheet before this collection
    public decimal BalanceBefore { get; set; }

    public decimal Amount { get; set; }

    // The EMI Claim Receivable ledger credited
    public string ClaimLedgerCode { get; set; } = string.Empty;
}
