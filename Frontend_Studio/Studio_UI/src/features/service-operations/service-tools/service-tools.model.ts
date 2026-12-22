//===============================================================
// Service Tools (Service Operations; owner 2026-12-13)
//
// Tool Register : the tools of every service centre and where
//                 they are (holders : tool room, bays, toolboxes,
//                 technicians' kits, shared pools)
// Tool Counts   : periodic counts and bay handovers (the printed
//                 sheet is signed by the giver and the receiver)
//
// API : ToolRegisterController / ToolCountsController
//       (ServiceToolsControllers.cs)
//===============================================================

// ROOM / BAY / BOX / TECH / POOL
export type ToolHolderType =
    'ROOM' | 'BAY' | 'BOX' | 'TECH' | 'POOL';

export type ToolTrackMode =
    'SINGLE' | 'COUNT';

export type ToolCountType =
    'PERIODIC' | 'HANDOVER';

export const TOOL_STATUSES:
    string[] =
    ['In Use', 'Under Repair', 'Lost', 'Retired'];

export const TOOL_CONDITIONS:
    string[] =
    ['Good', 'Fair', 'Damaged'];

export const TOOL_REGISTER_TITLE =
    'Tool Register';

export const TOOL_COUNTS_TITLE =
    'Tool Counts';

export const TOOL_REGISTER_ICON =
    'fas fa-screwdriver-wrench';

export const TOOL_COUNTS_ICON =
    'fas fa-clipboard-check';

export const HOLDER_ICONS:
    Record<string, string> =
{
    ROOM:'fas fa-warehouse',
    BAY:'fas fa-car-side',
    BOX:'fas fa-toolbox',
    TECH:'fas fa-user-gear',
    POOL:'fas fa-people-arrows'
};

export interface ToolLookup
{
    Id:number;
    Code:string;
    Name:string;
    BranchId:number;
    Note:string;
}

export interface ToolHolder
{
    ToolHolderId:number;
    PublicId:string;
    Code:string;
    Name:string;
    HolderType:ToolHolderType;
    HolderTypeText:string;
    BranchId:number;
    BranchName:string;
    // BAY : the bay ; BOX : its bay (0 : an extra box)
    WorkshopBayId:number;
    BayName:string;
    // BAY : its technician now ; TECH : the technician
    WorkshopTechnicianId:number;
    TechnicianName:string;
    CustodianEmployeeId:number;
    CustodianName:string;
    MemberBayIds:number[];
    MemberBayNames:string;
    ResponsibleName:string;
    Remarks:string;
    IsActive:boolean;
    // the tool room, a bay, a bay's own box : made by the system
    IsSystem:boolean;
    ToolCount:number;
}

export interface ToolHolderSave
{
    HolderType:string;
    BranchId:number;
    Name:string;
    WorkshopTechnicianId:number;
    CustodianEmployeeId:number;
    MemberBayIds:number[];
    Remarks:string;
    IsActive:boolean;
}

export interface ToolAsset
{
    FaAssetId:number;
    AssetNo:string;
    Name:string;
    BranchId:number;
    Status:string;
    BookValue:number;
}

export interface ToolSetup
{
    Centres:ToolLookup[];
    Bays:ToolLookup[];
    Technicians:ToolLookup[];
    Employees:ToolLookup[];
    Holders:ToolHolder[];
    Assets:ToolAsset[];
    Categories:string[];
    // the catalogue (Tools Setup)
    ToolTypes:ToolTypeOption[];
    CanAdd:boolean;
    CanUpdate:boolean;
    CanDelete:boolean;
    CanPrint:boolean;
}

export interface ToolListItem
{
    ServiceToolId:number;
    PublicId:string;
    ToolNo:string;
    // where it is kept (free text, e.g. Cabinet 2 · Shelf B)
    StoragePlace?:string;
    Name:string;
    Category:string;
    TrackMode:ToolTrackMode;
    SerialNo:string;
    Quantity:number;
    BranchId:number;
    BranchName:string;
    ToolHolderId:number;
    HolderCode:string;
    HolderName:string;
    HolderType:string;
    ResponsibleName:string;
    Condition:string;
    Status:string;
    FaAssetId:number;
    AssetNo:string;
    AssetStatus:string;
    BookValue:number;
    // yyyy-MM-dd or null
    NextCalibrationDate:string | null;
    CalibrationDue:boolean;
    Remarks:string;
    // Tool Purchases : what it cost, where it came from
    UnitCost:number;
    PurchaseDate:string | null;
    PurchaseNo:string;
    // the catalogue's tool type (0 : none)
    ToolTypeId:number;
}

export interface ToolList
{
    Items:ToolListItem[];
    TotalRecords:number;
    InUse:number;
    UnderRepair:number;
    Lost:number;
    Retired:number;
    Due:number;
}

export interface ToolHistory
{
    Action:string;
    Note:string;
    OldHolderName:string;
    NewHolderName:string;
    OldQty:number;
    NewQty:number;
    OldStatus:string;
    NewStatus:string;
    CountNo:string;
    ChangedDate:string;
}

export interface Tool
    extends ToolListItem
{
    History:ToolHistory[];
}

export interface ToolSave
{
    StoragePlace:string;
    Name:string;
    Category:string;
    TrackMode:ToolTrackMode;
    SerialNo:string;
    Quantity:number;
    BranchId:number;
    ToolHolderId:number;
    Condition:string;
    Status:string;
    FaAssetId:number;
    // yyyy-MM-dd or null
    NextCalibrationDate:string | null;
    Remarks:string;
    Note:string;
    // the catalogue's tool type (0 : none)
    ToolTypeId:number;
}

export interface ToolCountSetup
{
    Centres:ToolLookup[];
    Holders:ToolHolder[];
    Technicians:ToolLookup[];
    CanAdd:boolean;
    CanUpdate:boolean;
    CanPrint:boolean;
}

export interface ToolCountListItem
{
    ToolCountId:number;
    PublicId:string;
    CountNo:string;
    CountType:ToolCountType;
    CountDate:string;
    BranchId:number;
    BranchName:string;
    // 0 : the whole service centre
    ToolHolderId:number;
    HolderName:string;
    GiverTechnicianId:number;
    GiverName:string;
    ReceiverTechnicianId:number;
    ReceiverName:string;
    LineCount:number;
    MissingQty:number;
    DamagedQty:number;
    IsSigned:boolean;
    SignedDate:string | null;
    Remarks:string;
}

export interface ToolCountList
{
    Items:ToolCountListItem[];
    TotalRecords:number;
    Unsigned:number;
    WithShortage:number;
}

export interface ToolCountLine
{
    ServiceToolId:number;
    ToolNo:string;
    Name:string;
    TrackMode:ToolTrackMode;
    SerialNo:string;
    ToolHolderId:number;
    HolderName:string;
    ExpectedQty:number;
    FoundQty:number;
    DamagedQty:number;
    Note:string;
}

// the journal a count's shorts make (owner 2026-12-19) : a tool on a
// Fixed Assets card is written off as Lost when the sheet is marked
// signed ; any other tool was expensed when bought
export interface ToolCountJournalLine
{
    Side:'Debit' | 'Credit' | string;
    LedgerCode:string;
    LedgerName:string;
    Amount:number;
}

export interface ToolCountJournalEntry
{
    FaAssetId:number;
    AssetNo:string;
    AssetName:string;
    ToolNos:string;
    ShortQty:number;
    CardQty:number;
    IsPart:boolean;
    Cost:number;
    Accumulated:number;
    BookValue:number;
    FaDisposalCode:string;
    JournalVoucherNo:string;
    Lines:ToolCountJournalLine[];
}

export interface ToolCountJournal
{
    FixedAssetsInUse:boolean;
    Posted:boolean;
    ShortQty:number;
    Entries:ToolCountJournalEntry[];
    Expensed:string[];
    TotalLoss:number;
}

export interface ToolCount
    extends ToolCountListItem
{
    Lines:ToolCountLine[];
}

export interface ToolCountSave
{
    CountType:ToolCountType;
    // yyyy-MM-dd
    CountDate:string;
    BranchId:number;
    ToolHolderId:number;
    ReceiverTechnicianId:number;
    Remarks:string;
    Lines:
    {
        ServiceToolId:number;
        FoundQty:number;
        DamagedQty:number;
        Note:string;
    }[];
}


//===============================================================
// Tool Purchases & Disposals
//===============================================================

export const TOOL_PROCUREMENT_TITLE =
    'Tool Purchases & Disposals';

export const TOOL_PROCUREMENT_ICON =
    'fas fa-cart-flatbed';

export const DISPOSAL_KINDS:
    string[] =
    ['Sale', 'Scrap', 'Write Off', 'Lost'];

export interface ToolPayee
{
    LedgerCode:string;
    Name:string;
    // Supplier / Payable
    Kind:string;
    SupplierId:number;
    SupplyType:string;
}

export interface ToolAssetGroup
{
    FaCategoryId:number;
    Code:string;
    Name:string;
    CapitalThreshold:number;
    AllowGroupCard:boolean;
    RuleText?:string;
    Method?:string;
    RatePercent?:number;
    LifeMonths?:number;
    ResidualPercent?:number;
    CostLedgerCode?:string;
    CostLedgerName?:string;
    AccumLedgerCode?:string;
    AccumLedgerName?:string;
    ExpenseLedgerCode?:string;
    GainLedgerCode?:string;
    LossLedgerCode?:string;
    AssetCount?:number;
}

export interface ToolTypeOption
{
    ToolTypeId:number;
    Code:string;
    Name:string;
    TrackMode:ToolTrackMode;
    ToolCategoryId:number;
    CategoryName:string;
    // its category's asset group (0 : none)
    FaCategoryId:number;
    // Fixed Assets in use : the asset group is declared (can be bought)
    Ready:boolean;
    LifeMonths:number;
    UsualCost:number;
    RuleText?:string;
    // Tools Master : for the product shelf
    PartNumber?:string;
    Unit?:string;
    ImagePath?:string;
}

// a tool's last price from a payee (posted purchases)
export interface ToolLastPrice
{
    ToolTypeId:number;
    LedgerCode:string;
    UnitCost:number;
    PurchaseNo:string;
}

export interface ToolDisposable
{
    ServiceToolId:number;
    ToolNo:string;
    Name:string;
    TrackMode:ToolTrackMode;
    SerialNo:string;
    Quantity:number;
    BranchId:number;
    HolderName:string;
    Status:string;
    UnitCost:number;
    // a live asset card (0 : none)
    FaAssetId:number;
    AssetNo:string;
    BookValue:number;
}

export interface ToolProcurementSetup
{
    Centres:ToolLookup[];
    Holders:ToolHolder[];
    Payees:ToolPayee[];
    FixedAssetsInUse:boolean;
    ToolTypes:ToolTypeOption[];
    LastPrices?:ToolLastPrice[];
    AssetLocations:ToolLookup[];
    Tools:ToolDisposable[];
    Categories:string[];
    CanAdd:boolean;
    CanUpdate:boolean;
    CanDelete:boolean;
    CanPrint:boolean;
}

export interface ToolPurchaseLine
{
    LineNo:number;
    ToolTypeId:number;
    ToolTypeCode:string;
    Name:string;
    Category:string;
    TrackMode:ToolTrackMode;
    SerialNo:string;
    Quantity:number;
    UnitCost:number;
    Amount:number;
    ToolHolderId:number;
    HolderName:string;
    // 0 : an expense
    FaCategoryId:number;
    AssetGroupName:string;
    FaLocationId:number;
    ToolNos:string[];
}

export interface ToolPurchase
{
    ToolPurchaseId:number;
    PublicId:string;
    PurchaseNo:string;
    PurchaseDate:string;
    BranchId:number;
    BranchName:string;
    SupplierId:number;
    SupplierName:string;
    BillNo:string;
    CreditLedgerCode:string;
    CreditLedgerName:string;
    // Draft / Posted
    Status:string;
    ExpenseAmount:number;
    CapitalAmount:number;
    TotalAmount:number;
    JournalVoucherNo:string;
    FaAcquisitionCode:string;
    Remarks:string;
    LineCount:number;
    ItemCount:number;
    Lines:ToolPurchaseLine[];
}

export interface ToolPurchaseList
{
    Items:ToolPurchase[];
    TotalRecords:number;
    Drafts:number;
    Posted:number;
    PostedAmount:number;
}

export interface ToolPurchaseSave
{
    // yyyy-MM-dd
    PurchaseDate:string;
    BranchId:number;
    PayeeLedgerCode:string;
    BillNo:string;
    Remarks:string;
    Lines:
    {
        ToolTypeId:number;
        SerialNo:string;
        Quantity:number;
        UnitCost:number;
        ToolHolderId:number;
        FaLocationId:number;
    }[];
}

export interface ToolDisposal
{
    ToolDisposalId:number;
    PublicId:string;
    DisposalNo:string;
    DisposalDate:string;
    BranchId:number;
    BranchName:string;
    ServiceToolId:number;
    ToolNo:string;
    ToolName:string;
    Kind:string;
    Quantity:number;
    BuyerName:string;
    SalePrice:number;
    FaDisposalCode:string;
    JournalVoucherNo:string;
    Remarks:string;
    // '' : made here ; 'Count' : a signed count's short (read only)
    Source?:string;
    CountPublicId?:string;
}

export interface ToolDisposalList
{
    Items:ToolDisposal[];
    TotalRecords:number;
    SaleAmount:number;
}

export interface ToolDisposalSave
{
    // yyyy-MM-dd
    DisposalDate:string;
    ServiceToolId:number;
    Kind:string;
    Quantity:number;
    BuyerName:string;
    SalePrice:number;
    Remarks:string;
}


//===============================================================
// Tools Setup
//===============================================================

export const TOOLS_SETUP_TITLE =
    'Tools Setup';

export const TOOLS_SETUP_ICON =
    'fas fa-sliders';

export interface ToolCategory
{
    ToolCategoryId:number;
    PublicId:string;
    Code:string;
    Name:string;
    // its asset group (0 : Fixed Assets not in use)
    FaCategoryId:number;
    AssetGroupCode:string;
    CostLedgerCode:string;
    CostLedgerName?:string;
    AccumLedgerCode:string;
    AccumLedgerName?:string;
    LifeMonths:number;
    Method?:string;
    RatePercent?:number;
    ResidualPercent?:number;
    ExpenseLedgerCode?:string;
    GainLedgerCode?:string;
    LossLedgerCode?:string;
    AssetCount?:number;
    RuleText:string;
    IsDeclared:boolean;
    ToolTypeCount:number;
    Remarks:string;
    IsActive:boolean;
}

export interface ToolCategorySave
{
    Name:string;
    LifeMonths:number;
    LinkFaCategoryId:number;
    Method:string;
    RatePercent:number;
    ResidualPercent:number;
    ExpenseLedgerCode:string;
    GainLedgerCode:string;
    LossLedgerCode:string;
    Remarks:string;
    IsActive:boolean;
}

export interface ToolLedger
{
    LedgerCode:string;
    LedgerName:string;
}

export interface ToolType
{
    ToolTypeId:number;
    PublicId:string;
    Code:string;
    PartNumber?:string;
    Unit?:string;
    ImagePath?:string;
    // false : kept in the Central Tool Store, never allocated
    IsAllocatable?:boolean;
    Name:string;
    ToolCategoryId:number;
    CategoryName:string;
    TrackMode:ToolTrackMode;
    BrandManagementId:number;
    BrandName:string;
    UsualCost:number;
    CalibrationMonths:number;
    Remarks:string;
    IsActive:boolean;
    ToolCount:number;
}

// the units a tool is counted in
export const TOOL_UNITS:
    string[] =
    ['Pcs', 'Set', 'Pair', 'Kit'];

export interface ToolTypeSave
{
    PartNumber:string;
    Unit:string;
    IsAllocatable:boolean;
    Name:string;
    ToolCategoryId:number;
    TrackMode:ToolTrackMode;
    BrandManagementId:number;
    UsualCost:number;
    CalibrationMonths:number;
    Remarks:string;
    IsActive:boolean;
}

export interface ToolSetupData
{
    FixedAssetsInUse:boolean;
    Categories:ToolCategory[];
    Types:ToolType[];
    Brands:ToolLookup[];
    FreeAssetGroups:ToolAssetGroup[];
    NextCategoryCode?:string;
    NextTypeCode?:string;
    PpeSubGroup?:string;
    AcdSubGroup?:string;
    Ledgers?:ToolLedger[];
    DefaultExpenseLedger?:string;
    DefaultGainLedger?:string;
    DefaultLossLedger?:string;
    CanAdd:boolean;
    CanUpdate:boolean;
    CanDelete:boolean;
}


//===============================================================
// Helpers
//===============================================================

// yyyy-MM-dd of a Date (local)
export function isoDate
(
    value:
        Date | null | undefined
):
    string
{
    if (!value || isNaN(value.getTime()))
    {
        return '';
    }

    const m =
        String(value.getMonth() + 1).padStart(2, '0');

    const d =
        String(value.getDate()).padStart(2, '0');

    return `${value.getFullYear()}-${m}-${d}`;
}

// a Date of yyyy-MM-dd (local), null when empty
export function toDate
(
    value:
        string | null | undefined
):
    Date | null
{
    const match =
        /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ''));

    return match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : null;
}

const MONTHS =
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 13-Dec-2026
export function dateText
(
    value:
        string | null | undefined
):
    string
{
    const d =
        toDate(value);

    return d
        ? `${String(d.getDate()).padStart(2, '0')}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`
        : '';
}

// 13-Dec-2026 09:40
export function dateTimeText
(
    value:
        string | null | undefined
):
    string
{
    const d =
        new Date(String(value ?? ''));

    if (isNaN(d.getTime()))
    {
        return '';
    }

    const time =
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

    return `${String(d.getDate()).padStart(2, '0')}-${MONTHS[d.getMonth()]}-${d.getFullYear()} ${time}`;
}

export function amountText
(
    value:
        number | null | undefined
):
    string
{
    return (Number(value) || 0).toLocaleString('en-IN', { maximumFractionDigits:2 });
}

// what the server said, else the fallback
export function messageOf
(
    error:
        any,
    fallback:
        string
):
    string
{
    if (error?.status === 0)
    {
        return 'The server cannot be reached. Check that the API is running, then reload the page.';
    }

    const body =
        error?.error;

    if (typeof body === 'string' && body.trim())
    {
        return body;
    }

    return body?.message || body?.title || fallback;
}


//===============================================================
// Tool allocation (owner 2026-12-18) : tools given from one
// holder to another ; saved = done
//===============================================================

// what a holder has that can be given
export interface ToolStock
{
    ServiceToolId:number;
    StoragePlace?:string;
    ToolNo:string;
    Name:string;
    Category:string;
    TrackMode:ToolTrackMode;
    SerialNo:string;
    Quantity:number;
    Condition:string;
    Status:string;
    FaAssetId:number;
}

export interface ToolAllocationLine
{
    LineNo:number;
    ServiceToolId:number;
    NewServiceToolId:number;
    ToolNo:string;
    NewToolNo:string;
    Name:string;
    TrackMode:ToolTrackMode;
    Quantity:number;
}

export interface ToolAllocation
{
    ToolAllocationId:number;
    PublicId:string;
    AllocationNo:string;
    AllocationDate:string;
    BranchId:number;
    BranchName:string;
    FromHolderId:number;
    FromHolderName:string;
    ToHolderId:number;
    ToHolderName:string;
    GivenBy:string;
    ReceivedBy:string;
    Remarks:string;
    LineCount:number;
    ToolCount:number;
    CreatedDate:string;
    Lines:ToolAllocationLine[];
}

export interface ToolAllocationList
{
    Items:ToolAllocation[];
    TotalCount:number;
}

export interface ToolAllocationSave
{
    AllocationDate:string;
    BranchId:number;
    FromHolderId:number;
    ToHolderId:number;
    GivenBy:string;
    ReceivedBy:string;
    Remarks:string;
    Lines:{ ServiceToolId:number; Quantity:number }[];
}

export const TOOL_ALLOCATION_TITLE =
    'Tool Allocation';

export const TOOL_ALLOCATION_ICON =
    'fas fa-people-carry-box';
