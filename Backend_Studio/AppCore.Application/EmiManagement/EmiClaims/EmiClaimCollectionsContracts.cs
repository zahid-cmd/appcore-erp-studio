//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EmiManagement.EmiClaims;

//===============================================================
// EMI Claim Collections (hand-written page, NO Code
// Synchronization; EmiClaimCollections_Engine.sql) : what the
// supplier of ONE brand gave against the approved EMI Claim
// Sheets, as money (bank / cash) or as an adjustment against what
// the company owes the supplier.
//
// Dates travel as yyyy-MM-dd texts.
//===============================================================

// A row of the list
public class EmiClaimCollectionRowDto
{
    public Guid PublicId { get; set; }

    public string CollectionNo { get; set; } = string.Empty;

    public string CollectionDate { get; set; } = string.Empty;

    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    // Money / Adjustment
    public string ReceiveMode { get; set; } = string.Empty;

    // The bank / cash account, or the supplier
    public string AccountName { get; set; } = string.Empty;

    public string ReferenceNo { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public int SheetCount { get; set; }

    // "ECS-..., ECS-..."
    public string SheetNos { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;
}

// A brand with a sheet that waits for money, and its supplier
// (Brand Management : the motor bikes supplier)
public class EmiClaimCollectionBrandDto
{
    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ClaimLedgerCode { get; set; } = string.Empty;

    public string ClaimLedgerName { get; set; } = string.Empty;

    // '' : the brand has no supplier (no adjustment)
    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string PayableLedgerCode { get; set; } = string.Empty;

    public string PayableLedgerName { get; set; } = string.Empty;
}

// A sheet that waits for money (Approved / Partly Collected)
public class EmiClaimOpenSheetDto
{
    public Guid PublicId { get; set; }

    public string SheetNo { get; set; } = string.Empty;

    public string SheetDate { get; set; } = string.Empty;

    public long BrandId { get; set; }

    public string PeriodFrom { get; set; } = string.Empty;

    public string PeriodTo { get; set; } = string.Empty;

    public string ApprovalDate { get; set; } = string.Empty;

    // What was claimed, and what the supplier cut at approval
    public decimal ClaimTotal { get; set; }

    public decimal CutTotal { get; set; }

    public decimal ApprovedTotal { get; set; }

    public decimal CollectedTotal { get; set; }

    public decimal Balance { get; set; }
}

// A bank / cash account the money can go to
public class EmiClaimMoneyAccountDto
{
    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public string LedgerType { get; set; } = string.Empty;
}

public class EmiClaimCollectionsPageDto
{
    public string Today { get; set; } = string.Empty;

    public List<EmiClaimCollectionRowDto> Collections { get; set; } = new();

    public List<EmiClaimCollectionBrandDto> Brands { get; set; } = new();

    public List<EmiClaimOpenSheetDto> OpenSheets { get; set; } = new();

    public List<EmiClaimMoneyAccountDto> Accounts { get; set; } = new();
}

public class EmiClaimCollectionLineDto
{
    public string SheetNo { get; set; } = string.Empty;

    public string SheetDate { get; set; } = string.Empty;

    public string Period { get; set; } = string.Empty;

    public decimal BalanceBefore { get; set; }

    public decimal Amount { get; set; }

    // What this collection cut of the sheet (written off)
    public decimal Cut { get; set; }

    // The sheet today : Partly Collected, Collected, Closed ...
    public string SheetStatus { get; set; } = string.Empty;
}

// A collection with its sheets (the form, the print)
public class EmiClaimCollectionDto : EmiClaimCollectionRowDto
{
    public string BranchName { get; set; } = string.Empty;

    public string DebitLedgerCode { get; set; } = string.Empty;

    public string DebitLedgerName { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public List<EmiClaimCollectionLineDto> Lines { get; set; } = new();
}

public class SaveEmiClaimCollectionLineDto
{
    public Guid SheetPublicId { get; set; }

    // Collected now
    public decimal Amount { get; set; }

    // What the supplier agreed to pay of the sheet's balance
    // (Amount <= Settled <= balance). The rest of the balance is
    // the cut : written off. Not sent : the same as Amount.
    public decimal? Settled { get; set; }
}

public class SaveEmiClaimCollectionDto
{
    public long BrandId { get; set; }

    public string CollectionDate { get; set; } = string.Empty;

    // Money / Adjustment
    public string ReceiveMode { get; set; } = string.Empty;

    // (not used any more : the money is in Debits)
    public string LedgerCode { get; set; } = string.Empty;

    // Money : the payment mode rows (Cash / Bank / MFS, with the
    // details of the Payment Desk) : the debits of the Receipt
    // Voucher. They add up to the amounts of the sheets.
    public List<AppCore.Application.AccountsFinance.VoucherManagement.ReceiptVoucherDebitDto> Debits { get; set; } = new();

    public string ReferenceNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public List<SaveEmiClaimCollectionLineDto> Lines { get; set; } = new();
}

public class CancelEmiClaimCollectionDto
{
    public string Reason { get; set; } = string.Empty;
}

public interface IEmiClaimCollectionsRepository
{
    Task<List<EmiClaimHistoryDto>> GetHistoryAsync();

    Task<EmiClaimCollectionsPageDto> GetPageAsync();

    Task<EmiClaimCollectionDto> GetAsync(Guid publicId);

    // The number the next collection will get (a preview) : a
    // Receipt Voucher no (Money) or Journal Voucher no (Adjustment), of the
    // working branch. '' : no open financial year for the date.
    Task<string> PeekNoAsync(string mode, string date, long branchId);

    // Saved and posted at once, in the working branch. Money : a
    // Receipt Voucher; Adjustment : a Journal Voucher
    Task<EmiClaimCollectionDto> CreateAsync(SaveEmiClaimCollectionDto dto, long branchId, long userId);

    // The journal is reversed, the sheets go back
    Task CancelAsync(Guid publicId, CancelEmiClaimCollectionDto dto, long userId);

    // A cancelled collection leaves the list (kept in the database)
    Task DeleteAsync(Guid publicId, long userId);

    // The most recently deleted collection comes back; false : none
    Task<bool> RestoreAsync(long userId);
}
