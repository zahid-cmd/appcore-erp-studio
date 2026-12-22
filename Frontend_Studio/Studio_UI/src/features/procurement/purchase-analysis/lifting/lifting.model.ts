//===============================================================
// Lifting (Procurement > Purchase Analysis; owner 2026-12-08,
// list / form redesign). Hand-written, NO Code Sync.
//
// One lifting = one TARGET YEAR : 12 months from a start month,
// set by the distributor (it need not match the company's
// financial year), of :
//   MB  a motor bike brand + its distributor : units and value per
//       month, optional split per bike model
//   SP  a brand + supplier (taka), or a service centre : spare
//       parts and lubricant (taka)
//   AC  a brand + supplier (taka)
// Actual = posted purchases less posted purchase returns.
// API : Lifting<MB|SP|AC>Controller.
//===============================================================

export type LiftingPageType =
    'MB' | 'SP' | 'AC';

// what is shown / entered : units or taka
export type LiftingMeasure =
    'qty' | 'amount';

// BRAND : a brand + distributor / supplier ; CENTRE : a service
// centre (Spare Parts only)
export type LiftingKind =
    'BRAND' | 'CENTRE';

export interface LiftingModel
{
    ModelId:number;
    ModelName:string;
}

export interface LiftingBrand
{
    BrandId:number;
    BrandCode:string;
    BrandName:string;
    // MB : the distributor ('' : not set, every supplier counts)
    SupplierCode:string;
    SupplierName:string;
    // every bike model Electric : no lubricant target (Spare Parts)
    IsElectric:boolean;
    Models:LiftingModel[];
}

export interface LiftingSupplier
{
    SupplierCode:string;
    SupplierName:string;
    // Motor Bikes / Spare Parts / Accessories / General
    SupplyType:string;
    // the brand tied to the supplier (0 = none)
    BrandId:number;
    IsActive:boolean;
}

export interface LiftingCentre
{
    BranchId:number;
    BranchName:string;
}

export interface LiftingTaken
{
    PublicId:string;
    LiftingNo:string;
    Kind:string;
    BrandId:number;
    SupplierCode:string;
    BranchId:number;
    // yyyy-MM-01
    StartMonth:string;
}

export interface LiftingSetup
{
    PageType:string;
    Brands:LiftingBrand[];
    Suppliers:LiftingSupplier[];
    Centres:LiftingCentre[];
    // MB only : units
    UnitsAllowed:boolean;
    // the target years already added
    Taken?:LiftingTaken[];
    CanAdd:boolean;
    CanUpdate:boolean;
    CanDelete:boolean;
    CanPrint:boolean;
}

export interface LiftingMonth
{
    // yyyy-MM-01
    MonthStart:string;
    // Jan 2026
    Label:string;
}

//---------------------------------------------------------------
// List
//---------------------------------------------------------------

export interface LiftingListItem
{
    LiftingId:number;
    PublicId:string;
    LiftingNo:string;
    TargetKind:LiftingKind;
    BrandId:number;
    BrandName:string;
    SupplierCode:string;
    SupplierName:string;
    BranchId:number;
    BranchName:string;
    StartMonth:string;
    EndMonth:string;
    TargetYearText:string;
    TargetQty:number;
    TargetAmount:number;
    ActualQty:number;
    ActualAmount:number;
    ToDateTargetQty:number;
    ToDateTargetAmount:number;
    // null : no target yet
    AchievementPct:number | null;
    // Upcoming / Running / Closed
    Status:string;
}

export interface LiftingList
{
    Items:LiftingListItem[];
    TotalRecords:number;
    Running:number;
    Upcoming:number;
    Closed:number;
}

//---------------------------------------------------------------
// One lifting
//---------------------------------------------------------------

export interface LiftingLine
{
    // MB : 0 = the brand's own figure, else a bike model
    ModelId:number;
    // service centre : SP / LUB ; else ''
    Segment:string;
    MonthStart:string;
    Qty:number;
    Amount:number;
}

export interface Lifting
{
    LiftingId:number;
    PublicId:string;
    LiftingNo:string;
    PageType:string;
    TargetKind:LiftingKind;
    BrandId:number;
    BrandName:string;
    SupplierCode:string;
    SupplierName:string;
    BranchId:number;
    BranchName:string;
    StartMonth:string;
    EndMonth:string;
    TargetYearText:string;
    Remarks:string;
    Lines:LiftingLine[];
    CreatedDate:string | null;
    ModifiedDate:string | null;
}

export interface LiftingSave
{
    TargetKind:LiftingKind;
    BrandId:number;
    SupplierCode:string;
    BranchId:number;
    // yyyy-MM-01
    StartMonth:string;
    Remarks:string;
    Lines:LiftingLine[];
}

export interface LiftingFigure
{
    ModelId:number;
    Segment:string;
    MonthStart:string;
    TargetQty:number;
    TargetAmount:number;
    ActualQty:number;
    ActualAmount:number;
    LastYearQty:number;
    LastYearAmount:number;
}

export interface LiftingRecordAnalysis
{
    LiftingId:number;
    Months:LiftingMonth[];
    Rows:LiftingFigure[];
    OtherSupplierQty:number;
}

//---------------------------------------------------------------
// The page's Analysis : every lifting running in a month
//---------------------------------------------------------------

export interface LiftingAnalysisLine
{
    LiftingId:number;
    PublicId:string;
    LiftingNo:string;
    TargetKind:LiftingKind;
    BrandId:number;
    BrandName:string;
    SupplierCode:string;
    SupplierName:string;
    BranchId:number;
    BranchName:string;
    // the lifting's own line ; else a model / segment line
    IsTotal:boolean;
    ModelId:number;
    ModelName:string;
    Segment:string;
    StartMonth:string;
    EndMonth:string;
    TargetYearText:string;
    MonthTargetQty:number;
    MonthTargetAmount:number;
    MonthActualQty:number;
    MonthActualAmount:number;
    MonthLastQty:number;
    MonthLastAmount:number;
    YtdTargetQty:number;
    YtdTargetAmount:number;
    YtdActualQty:number;
    YtdActualAmount:number;
    YtdLastQty:number;
    YtdLastAmount:number;
    YearTargetQty:number;
    YearTargetAmount:number;
}

export interface LiftingAnalysis
{
    MonthStart:string;
    MonthLabel:string;
    Months:LiftingMonth[];
    Lines:LiftingAnalysisLine[];
}

//---------------------------------------------------------------
// Page texts
//---------------------------------------------------------------

export const LIFTING_PAGE_TITLES:
    Record<LiftingPageType, string> =
{
    MB:'Lifting - Motor Bikes',
    SP:'Lifting - Spare Parts',
    AC:'Lifting - Accessories'
};

export const LIFTING_PAGE_ICONS:
    Record<LiftingPageType, string> =
{
    MB:'fas fa-truck-ramp-box',
    SP:'fas fa-gears',
    AC:'fas fa-helmet-safety'
};

// the supply type of a supplier for the page (the picker)
export const LIFTING_SUPPLY_TYPES:
    Record<LiftingPageType, string> =
{
    MB:'Motor Bikes',
    SP:'Spare Parts',
    AC:'Accessories'
};

// service centre segments (Spare Parts page)
export const LIFTING_SEGMENTS:
    { id:string; label:string }[] =
[
    { id:'SP', label:'Spare Parts' },
    { id:'LUB', label:'Lubricant' }
];
