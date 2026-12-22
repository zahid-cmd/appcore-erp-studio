//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations.ServiceTools;


//===============================================================
// Tools Setup (Service Operations > Service Tools; owner
// 2026-12-14). Hand-written, NO Code Sync. Tables :
// ServiceTools_Setup.sql
//
// Tool categories : with Fixed Assets in use, each is a dedicated
//   asset group (its own PPE / ACD ledgers) depreciated straight
//   line over its life in months ; without, a plain category.
// Tool types : the catalogue a purchase / the register picks from.
//===============================================================

public class ToolCategoryDto
{
    public long ToolCategoryId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // its asset group (0 : Fixed Assets not in use)
    public long FaCategoryId { get; set; }

    public string AssetGroupCode { get; set; } = string.Empty;

    public string CostLedgerCode { get; set; } = string.Empty;

    public string CostLedgerName { get; set; } = string.Empty;

    public string AccumLedgerCode { get; set; } = string.Empty;

    public string AccumLedgerName { get; set; } = string.Empty;

    public int LifeMonths { get; set; }

    // as Depreciation of Fixed Assets : StraightLine (over LifeMonths)
    // / ReducingBalance (RatePercent a year) / None
    public string Method { get; set; } = "StraightLine";

    public decimal RatePercent { get; set; }

    // as Depreciation of Fixed Assets : residual %, and the expense /
    // gain / loss ledgers (empty : the Posting Setup ledger)
    public decimal ResidualPercent { get; set; }

    public string ExpenseLedgerCode { get; set; } = string.Empty;

    public string GainLedgerCode { get; set; } = string.Empty;

    public string LossLedgerCode { get; set; } = string.Empty;

    // asset cards in its asset group
    public int AssetCount { get; set; }

    // "Straight line over 2 month(s)"
    public string RuleText { get; set; } = string.Empty;

    // the asset group's depreciation is declared (a purchase can
    // post)
    public bool IsDeclared { get; set; }

    public int ToolTypeCount { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; }
}

public class ToolCategorySaveDto
{
    public string Name { get; set; } = string.Empty;

    // Fixed Assets in use : 1 to 1200
    public int LifeMonths { get; set; }

    // a new category : an asset group already there (0 : make one)
    public long LinkFaCategoryId { get; set; }

    // Fixed Assets in use : StraightLine / ReducingBalance / None
    public string Method { get; set; } = "StraightLine";

    // Reducing balance : % a year (above 0 to 100)
    public decimal RatePercent { get; set; }

    // Fixed Assets in use : 0 to below 100
    public decimal ResidualPercent { get; set; }

    // empty : the Posting Setup ledger
    public string ExpenseLedgerCode { get; set; } = string.Empty;

    public string GainLedgerCode { get; set; } = string.Empty;

    public string LossLedgerCode { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}

public class ToolTypeDto
{
    public long ToolTypeId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;

    // Tools Master : the maker's part number (optional), unit, photo
    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = "Pcs";

    public string ImagePath { get; set; } = string.Empty;

    // false : kept in the Central Tool Store, never allocated
    public bool IsAllocatable { get; set; } = true;

    public string Name { get; set; } = string.Empty;

    public long ToolCategoryId { get; set; }

    public string CategoryName { get; set; } = string.Empty;

    // SINGLE / COUNT
    public string TrackMode { get; set; } = ToolTrackModes.Single;

    public long BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public decimal UsualCost { get; set; }

    public int CalibrationMonths { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; }

    // tools of the register of this type
    public int ToolCount { get; set; }
}

public class ToolTypeSaveDto
{
    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = "Pcs";

    public bool IsAllocatable { get; set; } = true;

    public string Name { get; set; } = string.Empty;

    public long ToolCategoryId { get; set; }

    public string TrackMode { get; set; } = ToolTrackModes.Single;

    public long BrandManagementId { get; set; }

    public decimal UsualCost { get; set; }

    public int CalibrationMonths { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}

public class ToolSetupDto
{
    // the Fixed Assets module is in use : categories are asset groups
    public bool FixedAssetsInUse { get; set; }

    public List<ToolCategoryDto> Categories { get; set; } = new();

    public List<ToolTypeDto> Types { get; set; } = new();

    public List<ToolLookupDto> Brands { get; set; } = new();

    // asset groups not yet a tool category (a new category may take
    // one)
    public List<ToolAssetGroupDto> FreeAssetGroups { get; set; } = new();

    // the codes a new category / type will take (shown on an add form)
    public string NextCategoryCode { get; set; } = string.Empty;

    public string NextTypeCode { get; set; } = string.Empty;

    // Fixed Assets in use : where a new asset group's ledgers go
    // ("code  name" of the sub groups)
    public string PpeSubGroup { get; set; } = string.Empty;

    public string AcdSubGroup { get; set; } = string.Empty;

    // general ledgers for the expense / gain / loss pickers
    public List<ToolLedgerDto> Ledgers { get; set; } = new();

    // the Posting Setup ledgers used when a category names none
    // ("code  name", empty : not set)
    public string DefaultExpenseLedger { get; set; } = string.Empty;

    public string DefaultGainLedger { get; set; } = string.Empty;

    public string DefaultLossLedger { get; set; } = string.Empty;

    public bool CanAdd { get; set; }

    public bool CanUpdate { get; set; }

    public bool CanDelete { get; set; }
}

public interface IToolSetupRepository
{
    Task<ToolSetupDto> GetSetupAsync();

    Task<ToolCategoryDto> SaveCategoryAsync(Guid? publicId, ToolCategorySaveDto input, long userId);

    Task DeleteCategoryAsync(Guid publicId, long userId);

    Task<ToolTypeDto> SaveTypeAsync(Guid? publicId, ToolTypeSaveDto input, long userId);

    Task DeleteTypeAsync(Guid publicId, long userId);

    // the most recently deleted one comes back
    Task<ToolTypeDto> RestoreTypeAsync(long userId);

    Task<ToolCategoryDto> RestoreCategoryAsync(long userId);

    // the photo : the tool's code (null : not found)
    Task<string?> GetTypeCodeAsync(Guid publicId);

    // stores the photo's path ("" : none) and returns the old one
    Task<string> SetTypeImageAsync(Guid publicId, string imagePath, long userId);
}

public class ToolLedgerDto
{
    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;
}
