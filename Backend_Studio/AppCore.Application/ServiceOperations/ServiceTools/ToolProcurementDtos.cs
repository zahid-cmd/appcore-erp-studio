//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations.ServiceTools;


//===============================================================
// Tool Purchases & Disposals (Service Operations > Service Tools;
// owner 2026-12-14). Hand-written, NO Code Sync. Tables :
// ServiceTools_Procurement.sql
//
// Every tool is a fixed asset (owner 2026-12-14). Two modes :
// Fixed Assets in use :
//   Purchases : Draft -> Posted ; every line is capitalised by Fixed
//     Assets itself (an Asset Acquisition into its tool category's
//     asset group, depreciated over its months).
//   Disposals : by Fixed Assets itself (book value, gain / loss).
// Fixed Assets not in use (the minimum) :
//   Purchases : one Journal Voucher (Dr Service Tools - Workshop
//     Tools / Cr the supplier) ; no depreciation.
//   Disposals : the register only, no voucher.
// Lines pick a tool type of the catalogue (Tools Setup).
//===============================================================

public class ToolPayeeDto
{
    // the payable ledger
    public string LedgerCode { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // Supplier / Payable
    public string Kind { get; set; } = string.Empty;

    // SupplierProfiles (0 : a payable ledger)
    public long SupplierId { get; set; }

    public string SupplyType { get; set; } = string.Empty;
}

public class ToolAssetGroupDto
{
    public long FaCategoryId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // the least unit cost Fixed Assets capitalises (0 : any)
    public decimal CapitalThreshold { get; set; }

    // a counted item becomes one group card
    public bool AllowGroupCard { get; set; }

    // its rule and ledgers (Tools Setup : linking it to a category)
    public string RuleText { get; set; } = string.Empty;

    public string Method { get; set; } = string.Empty;

    public decimal RatePercent { get; set; }

    public int LifeMonths { get; set; }

    public decimal ResidualPercent { get; set; }

    public string CostLedgerCode { get; set; } = string.Empty;

    public string CostLedgerName { get; set; } = string.Empty;

    public string AccumLedgerCode { get; set; } = string.Empty;

    public string AccumLedgerName { get; set; } = string.Empty;

    public string ExpenseLedgerCode { get; set; } = string.Empty;

    public string GainLedgerCode { get; set; } = string.Empty;

    public string LossLedgerCode { get; set; } = string.Empty;

    public int AssetCount { get; set; }
}

public class ToolTypeOptionDto
{
    public long ToolTypeId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string TrackMode { get; set; } = ToolTrackModes.Single;

    public long ToolCategoryId { get; set; }

    public string CategoryName { get; set; } = string.Empty;

    // its category's asset group (0 : none / Fixed Assets not in use)
    public long FaCategoryId { get; set; }

    // the asset group's depreciation is declared : it can be bought
    public bool Ready { get; set; }

    public int LifeMonths { get; set; }

    public decimal UsualCost { get; set; }

    // its category's rule ("Straight line over 60 month(s)", ...)
    public string RuleText { get; set; } = string.Empty;

    // Tools Master : for the product shelf
    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = "Pcs";

    public string ImagePath { get; set; } = string.Empty;
}

// the last price of a tool from a payee (posted purchases)
public class ToolLastPriceDto
{
    public long ToolTypeId { get; set; }

    public string LedgerCode { get; set; } = string.Empty;

    public decimal UnitCost { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;
}

public class ToolDisposableDto
{
    public long ServiceToolId { get; set; }

    public string ToolNo { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string TrackMode { get; set; } = string.Empty;

    public string SerialNo { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public long BranchId { get; set; }

    public string HolderName { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public decimal UnitCost { get; set; }

    public long FaAssetId { get; set; }

    public string AssetNo { get; set; } = string.Empty;

    public decimal BookValue { get; set; }
}

public class ToolProcurementSetupDto
{
    public List<ToolLookupDto> Centres { get; set; } = new();

    public List<ToolHolderDto> Holders { get; set; } = new();

    // the suppliers (their payable ledger)
    public List<ToolPayeeDto> Payees { get; set; } = new();

    // the Fixed Assets module is in use : every tool is an asset card
    public bool FixedAssetsInUse { get; set; }

    // the catalogue (Tools Setup)
    public List<ToolTypeOptionDto> ToolTypes { get; set; } = new();

    // the shelf's "last price from this supplier"
    public List<ToolLastPriceDto> LastPrices { get; set; } = new();

    public List<ToolLookupDto> AssetLocations { get; set; } = new();

    public List<ToolDisposableDto> Tools { get; set; } = new();

    public List<string> Categories { get; set; } = new();

    public bool CanAdd { get; set; }

    public bool CanUpdate { get; set; }

    public bool CanDelete { get; set; }

    public bool CanPrint { get; set; }
}


//---------------------------------------------------------------
// Purchases
//---------------------------------------------------------------

public class ToolPurchaseLineDto
{
    public int LineNo { get; set; }

    public long ToolTypeId { get; set; }

    public string ToolTypeCode { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;

    // SINGLE / COUNT
    public string TrackMode { get; set; } = ToolTrackModes.Single;

    public string SerialNo { get; set; } = string.Empty;

    public int Quantity { get; set; } = 1;

    public decimal UnitCost { get; set; }

    public decimal Amount { get; set; }

    public long ToolHolderId { get; set; }

    public string HolderName { get; set; } = string.Empty;

    // 0 : an expense
    public long FaCategoryId { get; set; }

    public string AssetGroupName { get; set; } = string.Empty;

    public long FaLocationId { get; set; }

    // the tools made on posting
    public List<string> ToolNos { get; set; } = new();
}

public class ToolPurchaseDto
{
    public long ToolPurchaseId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string PurchaseNo { get; set; } = string.Empty;

    public DateOnly PurchaseDate { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long SupplierId { get; set; }

    public string SupplierName { get; set; } = string.Empty;

    public string BillNo { get; set; } = string.Empty;

    public string CreditLedgerCode { get; set; } = string.Empty;

    public string CreditLedgerName { get; set; } = string.Empty;

    // Draft / Posted
    public string Status { get; set; } = string.Empty;

    public decimal ExpenseAmount { get; set; }

    public decimal CapitalAmount { get; set; }

    public decimal TotalAmount { get; set; }

    public string JournalVoucherNo { get; set; } = string.Empty;

    public string FaAcquisitionCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public int LineCount { get; set; }

    public int ItemCount { get; set; }

    public List<ToolPurchaseLineDto> Lines { get; set; } = new();
}

public class ToolPurchaseListDto
{
    public List<ToolPurchaseDto> Items { get; set; } = new();

    public int TotalRecords { get; set; }

    public int Drafts { get; set; }

    public int Posted { get; set; }

    public decimal PostedAmount { get; set; }
}

public class ToolPurchaseLineSaveDto
{
    // the catalogue's tool type (Tools Setup) : its name, category,
    // single / counted, asset group
    public long ToolTypeId { get; set; }

    // a single tool bought one : its serial
    public string SerialNo { get; set; } = string.Empty;

    public int Quantity { get; set; } = 1;

    public decimal UnitCost { get; set; }

    public long ToolHolderId { get; set; }

    // Fixed Assets in use : the asset location (optional)
    public long FaLocationId { get; set; }
}

public class ToolPurchaseSaveDto
{
    public DateOnly PurchaseDate { get; set; }

    public long BranchId { get; set; }

    // the supplier's / payable ledger ('' : Posting Setup)
    public string PayeeLedgerCode { get; set; } = string.Empty;

    public string BillNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public List<ToolPurchaseLineSaveDto> Lines { get; set; } = new();
}

public class ToolReasonDto
{
    public string Reason { get; set; } = string.Empty;
}


//---------------------------------------------------------------
// Disposals
//---------------------------------------------------------------

public class ToolDisposalDto
{
    public long ToolDisposalId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string DisposalNo { get; set; } = string.Empty;

    public DateOnly DisposalDate { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long ServiceToolId { get; set; }

    public string ToolNo { get; set; } = string.Empty;

    public string ToolName { get; set; } = string.Empty;

    // Sale / Scrap / Write Off / Lost
    public string Kind { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public string BuyerName { get; set; } = string.Empty;

    public decimal SalePrice { get; set; }

    public string FaDisposalCode { get; set; } = string.Empty;

    public string JournalVoucherNo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    // "" : a disposal made here ; "Count" : the short of a signed tool
    // count (read only, undone by Unsign on the count)
    public string Source { get; set; } = string.Empty;

    public string CountPublicId { get; set; } = string.Empty;
}

public class ToolDisposalListDto
{
    public List<ToolDisposalDto> Items { get; set; } = new();

    public int TotalRecords { get; set; }

    public decimal SaleAmount { get; set; }
}

public class ToolDisposalSaveDto
{
    public DateOnly DisposalDate { get; set; }

    public long ServiceToolId { get; set; }

    public string Kind { get; set; } = "Scrap";

    public int Quantity { get; set; } = 1;

    public string BuyerName { get; set; } = string.Empty;

    public decimal SalePrice { get; set; }

    public string Remarks { get; set; } = string.Empty;
}


//===============================================================
// Repository
//===============================================================

public interface IToolProcurementRepository
{
    Task<ToolProcurementSetupDto> GetSetupAsync(long userId);

    // the number a new purchase will take (PITP-...), "" when none
    Task<string> PeekPurchaseNoAsync(long branchId, DateOnly date);

    Task<ToolPurchaseListDto> GetPurchasesAsync(string? search, long branchId, string? status, int page, int pageSize);

    Task<ToolPurchaseDto> GetPurchaseAsync(Guid publicId);

    Task<ToolPurchaseDto> SavePurchaseAsync(Guid? publicId, ToolPurchaseSaveDto input, long userId);

    Task<ToolPurchaseDto> PostPurchaseAsync(Guid publicId, long userId);

    Task<ToolPurchaseDto> UnpostPurchaseAsync(Guid publicId, ToolReasonDto input, long userId);

    Task DeletePurchaseAsync(Guid publicId, long userId);

    Task<ToolDisposalListDto> GetDisposalsAsync(string? search, long branchId, int page, int pageSize);

    Task<ToolDisposalDto> GetDisposalAsync(Guid publicId);

    Task<ToolDisposalDto> CreateDisposalAsync(ToolDisposalSaveDto input, long userId);

    Task ReverseDisposalAsync(Guid publicId, ToolReasonDto input, long userId);
}
