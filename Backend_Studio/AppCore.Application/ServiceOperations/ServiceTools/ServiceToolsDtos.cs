//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.ServiceOperations.ServiceTools;


//===============================================================
// Service Tools (Service Operations; owner 2026-12-13). Hand-
// written, NO Code Sync. Tables : ServiceTools_Engine.sql
//   Tool Register : the tools and their holders
//   Tool Counts   : periodic counts and bay handovers
//===============================================================

public static class ToolHolderTypes
{
    // the tool room of a service centre
    public const string Room = "ROOM";

    // a workshop bay (holds its current technician)
    public const string Bay = "BAY";

    // a toolbox : a bay's own or an extra one
    public const string Box = "BOX";

    // a technician's own kit
    public const string Technician = "TECH";

    // a shared pool of some bays
    public const string Pool = "POOL";

    public static string Text(string type) =>
        type switch
        {
            Room => "Central Tool Store",
            Bay => "Bay",
            Box => "Toolbox",
            Technician => "Technician",
            Pool => "Shared Pool",
            _ => type
        };
}

public static class ToolTrackModes
{
    public const string Single = "SINGLE";

    public const string Count = "COUNT";
}

public static class ToolCountTypes
{
    public const string Periodic = "PERIODIC";

    public const string Handover = "HANDOVER";
}

// a picker line
public class ToolLookupDto
{
    public long Id { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string Note { get; set; } = string.Empty;
}


//---------------------------------------------------------------
// Holders
//---------------------------------------------------------------

public class ToolHolderDto
{
    public long ToolHolderId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // ROOM / BAY / BOX / TECH / POOL
    public string HolderType { get; set; } = string.Empty;

    public string HolderTypeText { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // BAY : the bay ; BOX : its bay (0 : an extra box)
    public long WorkshopBayId { get; set; }

    public string BayName { get; set; } = string.Empty;

    // BAY : its technician now ; TECH : the technician
    public long WorkshopTechnicianId { get; set; }

    public string TechnicianName { get; set; } = string.Empty;

    // POOL : the custodian ; ROOM / extra BOX : optional
    public long CustodianEmployeeId { get; set; }

    public string CustodianName { get; set; } = string.Empty;

    // POOL : its bays
    public List<long> MemberBayIds { get; set; } = new();

    public string MemberBayNames { get; set; } = string.Empty;

    // who answers for its tools (bay box : the bay's technician)
    public string ResponsibleName { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; }

    // made by the system with the bay / centre : no delete
    public bool IsSystem { get; set; }

    public int ToolCount { get; set; }
}

public class ToolHolderSaveDto
{
    // BOX (extra) / TECH / POOL may be added ; ROOM / BAY / a bay's
    // own BOX come with the centre and the bay
    public string HolderType { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string Name { get; set; } = string.Empty;

    // BAY : its technician (only the first one here ; then by a
    // handover count) ; TECH : the technician
    public long WorkshopTechnicianId { get; set; }

    public long CustodianEmployeeId { get; set; }

    public List<long> MemberBayIds { get; set; } = new();

    public string Remarks { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}


//---------------------------------------------------------------
// Tools
//---------------------------------------------------------------

public class ToolAssetDto
{
    public long FaAssetId { get; set; }

    public string AssetNo { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string Status { get; set; } = string.Empty;

    public decimal BookValue { get; set; }
}

public class ServiceToolSetupDto
{
    // the service centres
    public List<ToolLookupDto> Centres { get; set; } = new();

    public List<ToolLookupDto> Bays { get; set; } = new();

    public List<ToolLookupDto> Technicians { get; set; } = new();

    // custodians
    public List<ToolLookupDto> Employees { get; set; } = new();

    public List<ToolHolderDto> Holders { get; set; } = new();

    public List<ToolAssetDto> Assets { get; set; } = new();

    // the categories already used
    public List<string> Categories { get; set; } = new();

    // the catalogue (Tools Setup) a tool is picked from
    public List<ToolTypeOptionDto> ToolTypes { get; set; } = new();

    public bool CanAdd { get; set; }

    public bool CanUpdate { get; set; }

    public bool CanDelete { get; set; }

    public bool CanPrint { get; set; }
}

public class ServiceToolListItemDto
{
    public long ServiceToolId { get; set; }

    // where it is kept (free text, e.g. Cabinet 2 · Shelf B)
    public string StoragePlace { get; set; } = string.Empty;

    public string PublicId { get; set; } = string.Empty;

    public string ToolNo { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;

    // SINGLE / COUNT
    public string TrackMode { get; set; } = string.Empty;

    public string SerialNo { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long ToolHolderId { get; set; }

    public string HolderCode { get; set; } = string.Empty;

    public string HolderName { get; set; } = string.Empty;

    public string HolderType { get; set; } = string.Empty;

    public string ResponsibleName { get; set; } = string.Empty;

    public string Condition { get; set; } = string.Empty;

    // In Use / Under Repair / Lost / Retired ; a linked asset that is
    // disposed, written off or lost in Fixed Assets shows Retired
    public string Status { get; set; } = string.Empty;

    public long FaAssetId { get; set; }

    public string AssetNo { get; set; } = string.Empty;

    public string AssetStatus { get; set; } = string.Empty;

    public decimal BookValue { get; set; }

    public DateOnly? NextCalibrationDate { get; set; }

    // calibration due within 30 days or past
    public bool CalibrationDue { get; set; }

    // what it cost and where it came from (Tool Purchases)
    public decimal UnitCost { get; set; }

    public DateOnly? PurchaseDate { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    // the catalogue's tool type (Tools Setup ; 0 : none)
    public long ToolTypeId { get; set; }

    public string Remarks { get; set; } = string.Empty;
}

public class ServiceToolListDto
{
    public List<ServiceToolListItemDto> Items { get; set; } = new();

    public int TotalRecords { get; set; }

    public int InUse { get; set; }

    public int UnderRepair { get; set; }

    public int Lost { get; set; }

    public int Retired { get; set; }

    public int Due { get; set; }
}

public class ServiceToolHistoryDto
{
    public string Action { get; set; } = string.Empty;

    public string Note { get; set; } = string.Empty;

    public string OldHolderName { get; set; } = string.Empty;

    public string NewHolderName { get; set; } = string.Empty;

    public int OldQty { get; set; }

    public int NewQty { get; set; }

    public string OldStatus { get; set; } = string.Empty;

    public string NewStatus { get; set; } = string.Empty;

    public string CountNo { get; set; } = string.Empty;

    public DateTime ChangedDate { get; set; }
}

public class ServiceToolDto
    : ServiceToolListItemDto
{
    public List<ServiceToolHistoryDto> History { get; set; } = new();
}

public class ServiceToolSaveDto
{
    // where it is kept (free text, e.g. Cabinet 2 · Shelf B)
    public string StoragePlace { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;

    public string TrackMode { get; set; } = ToolTrackModes.Single;

    public string SerialNo { get; set; } = string.Empty;

    public int Quantity { get; set; } = 1;

    public long BranchId { get; set; }

    public long ToolHolderId { get; set; }

    public string Condition { get; set; } = "Good";

    public string Status { get; set; } = "In Use";

    public long FaAssetId { get; set; }

    public DateOnly? NextCalibrationDate { get; set; }

    public string Remarks { get; set; } = string.Empty;

    // why it moved / changed (kept in the history)
    public string Note { get; set; } = string.Empty;

    // the catalogue's tool type (Tools Setup ; 0 : none)
    public long ToolTypeId { get; set; }
}


//---------------------------------------------------------------
// Counts
//---------------------------------------------------------------

public class ToolCountSetupDto
{
    public List<ToolLookupDto> Centres { get; set; } = new();

    public List<ToolHolderDto> Holders { get; set; } = new();

    public List<ToolLookupDto> Technicians { get; set; } = new();

    public bool CanAdd { get; set; }

    public bool CanUpdate { get; set; }

    public bool CanPrint { get; set; }
}

public class ToolCountListItemDto
{
    public long ToolCountId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string CountNo { get; set; } = string.Empty;

    // PERIODIC / HANDOVER
    public string CountType { get; set; } = string.Empty;

    public DateOnly CountDate { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // 0 : the whole service centre
    public long ToolHolderId { get; set; }

    public string HolderName { get; set; } = string.Empty;

    public long GiverTechnicianId { get; set; }

    public string GiverName { get; set; } = string.Empty;

    public long ReceiverTechnicianId { get; set; }

    public string ReceiverName { get; set; } = string.Empty;

    public int LineCount { get; set; }

    public int MissingQty { get; set; }

    public int DamagedQty { get; set; }

    public bool IsSigned { get; set; }

    public DateOnly? SignedDate { get; set; }

    public string Remarks { get; set; } = string.Empty;
}

public class ToolCountListDto
{
    public List<ToolCountListItemDto> Items { get; set; } = new();

    public int TotalRecords { get; set; }

    public int Unsigned { get; set; }

    public int WithShortage { get; set; }
}

public class ToolCountLineDto
{
    public long ServiceToolId { get; set; }

    public string ToolNo { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string TrackMode { get; set; } = string.Empty;

    public string SerialNo { get; set; } = string.Empty;

    public long ToolHolderId { get; set; }

    public string HolderName { get; set; } = string.Empty;

    public int ExpectedQty { get; set; }

    public int FoundQty { get; set; }

    public int DamagedQty { get; set; }

    public string Note { get; set; } = string.Empty;
}

public class ToolCountDto
    : ToolCountListItemDto
{
    public List<ToolCountLineDto> Lines { get; set; } = new();
}

public class ToolCountLineSaveDto
{
    public long ServiceToolId { get; set; }

    public int FoundQty { get; set; }

    public int DamagedQty { get; set; }

    public string Note { get; set; } = string.Empty;
}

public class ToolCountSaveDto
{
    public string CountType { get; set; } = ToolCountTypes.Periodic;

    public DateOnly CountDate { get; set; }

    public long BranchId { get; set; }

    // 0 : the whole centre ; HANDOVER : a bay
    public long ToolHolderId { get; set; }

    // HANDOVER : the bay's next technician
    public long ReceiverTechnicianId { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public List<ToolCountLineSaveDto> Lines { get; set; } = new();
}

// The journal a count's shorts make (owner 2026-12-19). A tool on a
// Fixed Assets card : the short part of the card is written off as
// Lost BY FIXED ASSETS when the sheet is marked signed
//   Dr Accumulated Depreciation   Cr Asset Cost   (its depreciation)
//   Dr Asset Disposal Loss        Cr Asset Cost   (its book value)
// any other tool was expensed when bought : no journal
public class ToolCountJournalLineDto
{
    // Debit / Credit
    public string Side { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public decimal Amount { get; set; }
}

public class ToolCountJournalEntryDto
{
    public long FaAssetId { get; set; }

    public string AssetNo { get; set; } = string.Empty;

    public string AssetName { get; set; } = string.Empty;

    // the count's tools on the card, e.g. TL-000004
    public string ToolNos { get; set; } = string.Empty;

    public decimal ShortQty { get; set; }

    public decimal CardQty { get; set; }

    public bool IsPart { get; set; }

    public decimal Cost { get; set; }

    public decimal Accumulated { get; set; }

    public decimal BookValue { get; set; }

    public string CostLedgerCode { get; set; } = string.Empty;

    public string AccumLedgerCode { get; set; } = string.Empty;

    public string LossLedgerCode { get; set; } = string.Empty;

    // once posted
    public string FaDisposalCode { get; set; } = string.Empty;

    public string JournalVoucherNo { get; set; } = string.Empty;

    public List<ToolCountJournalLineDto> Lines { get; set; } = new();
}

public class ToolCountJournalDto
{
    public bool FixedAssetsInUse { get; set; }

    // true : marked signed, what was posted
    public bool Posted { get; set; }

    public int ShortQty { get; set; }

    public List<ToolCountJournalEntryDto> Entries { get; set; } = new();

    // short tools that are not on an asset card (expensed when bought)
    public List<string> Expensed { get; set; } = new();

    public decimal TotalLoss { get; set; }
}

// the add form asks : the lines as typed
public class ToolCountJournalAskLineDto
{
    public long ServiceToolId { get; set; }

    public int ExpectedQty { get; set; }

    public int FoundQty { get; set; }
}

public class ToolCountJournalAskDto
{
    public List<ToolCountJournalAskLineDto> Lines { get; set; } = new();
}

public class ToolCountSignDto
{
    public DateOnly SignedDate { get; set; }
}


//===============================================================
// Tool allocation (owner 2026-12-18) : tools given from one
// holder to another (the store room to a bay, a technician, a
// toolbox, a shared pool ; or back)
//===============================================================

// what a holder has that can be given (In Use / Under Repair)
public class ToolStockDto
{
    public long ServiceToolId { get; set; }

    public string StoragePlace { get; set; } = string.Empty;

    public string ToolNo { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;

    public string TrackMode { get; set; } = string.Empty;

    public string SerialNo { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public string Condition { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    // the asset card it belongs to (0 : none)
    public long FaAssetId { get; set; }
}

public class ToolAllocationLineSaveDto
{
    public long ServiceToolId { get; set; }

    // single tools : 1 ; counted : 1 to what the holder has
    public int Quantity { get; set; }
}

public class ToolAllocationSaveDto
{
    public DateOnly AllocationDate { get; set; }

    public long BranchId { get; set; }

    public long FromHolderId { get; set; }

    public long ToHolderId { get; set; }

    public string GivenBy { get; set; } = string.Empty;

    public string ReceivedBy { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public List<ToolAllocationLineSaveDto> Lines { get; set; } = new();
}

public class ToolAllocationLineDto
{
    public int LineNo { get; set; }

    public long ServiceToolId { get; set; }

    public long NewServiceToolId { get; set; }

    public string ToolNo { get; set; } = string.Empty;

    public string NewToolNo { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string TrackMode { get; set; } = string.Empty;

    public int Quantity { get; set; }
}

public class ToolAllocationDto
{
    public long ToolAllocationId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string AllocationNo { get; set; } = string.Empty;

    public DateOnly AllocationDate { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long FromHolderId { get; set; }

    public string FromHolderName { get; set; } = string.Empty;

    public long ToHolderId { get; set; }

    public string ToHolderName { get; set; } = string.Empty;

    public string GivenBy { get; set; } = string.Empty;

    public string ReceivedBy { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public int LineCount { get; set; }

    // the tools moved (counted items by their quantity)
    public int ToolCount { get; set; }

    public DateTime CreatedDate { get; set; }

    public List<ToolAllocationLineDto> Lines { get; set; } = new();
}

public class ToolAllocationListDto
{
    public List<ToolAllocationDto> Items { get; set; } = new();

    public int TotalCount { get; set; }
}
