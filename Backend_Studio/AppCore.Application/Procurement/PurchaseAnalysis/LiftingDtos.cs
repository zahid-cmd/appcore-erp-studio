//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Procurement.PurchaseAnalysis;


//===============================================================
// Lifting (Procurement > Purchase Analysis; owner 2026-12-08,
// list / form redesign). Hand-written, NO Code Sync.
//
// One lifting = one target year (12 months from a start month,
// set by the distributor; it need not match the company's
// financial year) of :
//   MB  a motor bike brand + its distributor : units and value
//       per month, optional split per bike model
//   SP  a brand + supplier, or a service centre : spare parts
//       and lubricant apart (taka; an electric brand : no
//       lubricant)
//   AC  a brand + supplier (taka)
// Actual = posted purchases less posted purchase returns.
//===============================================================

public static class LiftingKinds
{
    // a brand (+ distributor / supplier)
    public const string Brand = "BRAND";

    // a service centre (Spare Parts only)
    public const string Centre = "CENTRE";
}


//===============================================================
// Setup (the form's pickers and the page's rights)
//===============================================================

public class LiftingSetupDto
{
    public string PageType { get; set; } = string.Empty;

    public List<LiftingBrandDto> Brands { get; set; } = new();

    // SP / AC : the suppliers (names, the picker)
    public List<LiftingSupplierDto> Suppliers { get; set; } = new();

    // SP : the service centres
    public List<LiftingCentreDto> Centres { get; set; } = new();

    // MB only : targets in units
    public bool UnitsAllowed { get; set; }

    // the target years already added (a new one cannot share a
    // month with the same brand + supplier / centre)
    public List<LiftingTakenDto> Taken { get; set; } = new();

    public bool CanAdd { get; set; }

    public bool CanUpdate { get; set; }

    public bool CanDelete { get; set; }

    public bool CanPrint { get; set; }
}

public class LiftingTakenDto
{
    public string PublicId { get; set; } = string.Empty;

    public string LiftingNo { get; set; } = string.Empty;

    public string Kind { get; set; } = string.Empty;

    public long BrandId { get; set; }

    public string SupplierCode { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public DateOnly StartMonth { get; set; }
}

public class LiftingBrandDto
{
    public long BrandId { get; set; }

    public string BrandCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    // MB : the distributor (Brand Management); '' = not set
    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    // every bike model of the brand is Electric (Bike Type) : no
    // lubricant target on Spare Parts
    public bool IsElectric { get; set; }

    public List<LiftingModelDto> Models { get; set; } = new();
}

public class LiftingModelDto
{
    public long ModelId { get; set; }

    public string ModelName { get; set; } = string.Empty;
}

public class LiftingSupplierDto
{
    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    // Motor Bikes / Spare Parts / Accessories / General
    public string SupplyType { get; set; } = string.Empty;

    // the brand tied to the supplier (0 = none)
    public long BrandId { get; set; }

    public bool IsActive { get; set; }
}

public class LiftingCentreDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;
}

public class LiftingMonthDto
{
    public DateOnly MonthStart { get; set; }

    // Jan 2026
    public string Label { get; set; } = string.Empty;
}


//===============================================================
// List
//===============================================================

public class LiftingListItemDto
{
    public long LiftingId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string LiftingNo { get; set; } = string.Empty;

    public string TargetKind { get; set; } = string.Empty;

    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public DateOnly StartMonth { get; set; }

    public DateOnly EndMonth { get; set; }

    // Jan 2026 - Dec 2026
    public string TargetYearText { get; set; } = string.Empty;

    // the whole target year
    public decimal TargetQty { get; set; }

    public decimal TargetAmount { get; set; }

    // net purchases of the target year so far
    public decimal ActualQty { get; set; }

    public decimal ActualAmount { get; set; }

    // the target of the months so far (the achievement base)
    public decimal ToDateTargetQty { get; set; }

    public decimal ToDateTargetAmount { get; set; }

    // actual / target of the months so far (MB units, else taka);
    // null = no target yet
    public decimal? AchievementPct { get; set; }

    // Upcoming / Running / Closed
    public string Status { get; set; } = string.Empty;
}

public class LiftingListDto
{
    public List<LiftingListItemDto> Items { get; set; } = new();

    public int TotalRecords { get; set; }

    // every record (not only the page) : the summary line
    public int Running { get; set; }

    public int Upcoming { get; set; }

    public int Closed { get; set; }
}


//===============================================================
// One lifting (the form)
//===============================================================

public class LiftingLineDto
{
    // MB : 0 = the brand's own figure, else a bike model
    public long ModelId { get; set; }

    // service centre : SP / LUB ; else ''
    public string Segment { get; set; } = string.Empty;

    public DateOnly MonthStart { get; set; }

    public decimal Qty { get; set; }

    public decimal Amount { get; set; }
}

public class LiftingDto
{
    public long LiftingId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string LiftingNo { get; set; } = string.Empty;

    public string PageType { get; set; } = string.Empty;

    public string TargetKind { get; set; } = LiftingKinds.Brand;

    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public DateOnly StartMonth { get; set; }

    public DateOnly EndMonth { get; set; }

    public string TargetYearText { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public List<LiftingLineDto> Lines { get; set; } = new();

    public DateTime? CreatedDate { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

public class LiftingSaveDto
{
    public string TargetKind { get; set; } = LiftingKinds.Brand;

    public long BrandId { get; set; }

    // SP / AC : the supplier ; MB : ignored (the brand's
    // distributor is taken)
    public string SupplierCode { get; set; } = string.Empty;

    // service centre
    public long BranchId { get; set; }

    // the first month of the target year (any day of it)
    public DateOnly StartMonth { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public List<LiftingLineDto> Lines { get; set; } = new();
}


//===============================================================
// One lifting : month by month (the form's Analysis step)
//===============================================================

public class LiftingFigureDto
{
    public long ModelId { get; set; }

    public string Segment { get; set; } = string.Empty;

    public DateOnly MonthStart { get; set; }

    public decimal TargetQty { get; set; }

    public decimal TargetAmount { get; set; }

    public decimal ActualQty { get; set; }

    public decimal ActualAmount { get; set; }

    // the same month a year before
    public decimal LastYearQty { get; set; }

    public decimal LastYearAmount { get; set; }
}

public class LiftingRecordAnalysisDto
{
    public long LiftingId { get; set; }

    public List<LiftingMonthDto> Months { get; set; } = new();

    public List<LiftingFigureDto> Rows { get; set; } = new();

    // MB : the brand's bikes bought from another supplier in the
    // target year (not counted)
    public decimal OtherSupplierQty { get; set; }
}


//===============================================================
// The page's Analysis : every lifting running in a month, the
// month and its target year to that month (+ last year)
//===============================================================

public class LiftingAnalysisLineDto
{
    public long LiftingId { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string LiftingNo { get; set; } = string.Empty;

    public string TargetKind { get; set; } = string.Empty;

    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // the lifting's own line (its total) ; else a model / segment
    public bool IsTotal { get; set; }

    // a model
    // (MB) or a segment (service centre) line
    public long ModelId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public string Segment { get; set; } = string.Empty;

    public DateOnly StartMonth { get; set; }

    public DateOnly EndMonth { get; set; }

    public string TargetYearText { get; set; } = string.Empty;

    public decimal MonthTargetQty { get; set; }

    public decimal MonthTargetAmount { get; set; }

    public decimal MonthActualQty { get; set; }

    public decimal MonthActualAmount { get; set; }

    public decimal MonthLastQty { get; set; }

    public decimal MonthLastAmount { get; set; }

    // the target year's start to the month
    public decimal YtdTargetQty { get; set; }

    public decimal YtdTargetAmount { get; set; }

    public decimal YtdActualQty { get; set; }

    public decimal YtdActualAmount { get; set; }

    public decimal YtdLastQty { get; set; }

    public decimal YtdLastAmount { get; set; }

    // the whole target year
    public decimal YearTargetQty { get; set; }

    public decimal YearTargetAmount { get; set; }
}

public class LiftingAnalysisDto
{
    public DateOnly MonthStart { get; set; }

    public string MonthLabel { get; set; } = string.Empty;

    // the months any lifting covers (the picker), newest first
    public List<LiftingMonthDto> Months { get; set; } = new();

    public List<LiftingAnalysisLineDto> Lines { get; set; } = new();
}


//===============================================================
// History of the page (the list's History icon) : one row per
// save / delete / restore of a lifting, newest first
//===============================================================

public class LiftingHistoryItemDto
{
    // Created / Changed / Deleted / Restored
    public string ActivityType { get; set; } = string.Empty;

    public string ActivityTitle { get; set; } = string.Empty;

    public string ActivityDescription { get; set; } = string.Empty;

    public string PerformedByName { get; set; } = string.Empty;

    public DateTime PerformedDate { get; set; }
}


//===============================================================
// The answer of Restore
//===============================================================

public class LiftingRestoredDto
{
    // the lifting no
    public string Code { get; set; } = string.Empty;
}
