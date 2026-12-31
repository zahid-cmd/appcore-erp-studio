//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.WarrantyManagement.SalesWarranty;


//===============================================================
// Sales Warranty Claims (hand-written page, owner 2026-12-30;
// NEVER run Code Sync). Days are yyyy-MM-dd.
//===============================================================

// The two kinds of claim on the one table (owner 2026-12-31)
public static class WarrantyClaimKinds
{
    // A customer's bike, after the sale : Service Center
    public const string Service = "Service";

    // A bike of the showroom stock (PDI / delivery) : Sales Center
    public const string Sales = "Sales";
}


public class SalesWarrantyClaimPartDto
{
    public long SparePartId { get; set; }

    public string PartCode { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public string FaultNote { get; set; } = string.Empty;

    // Replace / Repair / Repaint
    public string Action { get; set; } = "Replace";
}


// A picture of a defective part. DataUrl : "data:image/jpeg;base64,..."
// On saving : an empty DataUrl keeps the picture already in the box
// (only its caption is written); a box left out of the list is emptied.
public class SalesWarrantyClaimImageDto
{
    public int SlotNo { get; set; }

    public string? Caption { get; set; }

    public string? DataUrl { get; set; }
}


public class SalesWarrantyClaimDto
{
    // Service / Sales
    public string Kind { get; set; } = WarrantyClaimKinds.Service;

    // Sales : the stock bike and its invoice (when invoiced already)
    public long? MotorBikeUnitId { get; set; }

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public long Id { get; set; }

    public Guid PublicId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public string ClaimDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public long? ServiceVehicleId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public long BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public bool OurSale { get; set; }

    public string SaleDate { get; set; } = string.Empty;

    public string PolicyName { get; set; } = string.Empty;

    public string WarrantyUntil { get; set; } = string.Empty;

    public int? KmLimit { get; set; }

    public int? OdometerKm { get; set; }

    public string Problem { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string ManufacturerRef { get; set; } = string.Empty;

    public string DecisionDate { get; set; } = string.Empty;

    public string DecisionNote { get; set; } = string.Empty;

    public string EmailDate { get; set; } = string.Empty;

    public string EmailNote { get; set; } = string.Empty;

    public string ProcessDate { get; set; } = string.Empty;

    public string ProcessNote { get; set; } = string.Empty;

    public string SettledDate { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public int PartCount { get; set; }

    // On the list : the part names in one line
    public string PartsText { get; set; } = string.Empty;

    public List<SalesWarrantyClaimPartDto> Parts { get; set; } = new();

    // Pictures of the defective parts kept on the claim
    public int ImageCount { get; set; }
}


public class SaveSalesWarrantyClaimDto
{
    // Sales Warranty : the stock bike of the claim
    public long? MotorBikeUnitId { get; set; }

    public string? ClaimDate { get; set; }

    public long BranchId { get; set; }

    public long? CustomerId { get; set; }

    public string? CustomerName { get; set; }

    public string? CustomerPhone { get; set; }

    public long? ServiceVehicleId { get; set; }

    public string? ChassisNo { get; set; }

    public string? EngineNo { get; set; }

    public string? RegistrationNo { get; set; }

    public long BrandManagementId { get; set; }

    public string? ModelName { get; set; }

    public string? SaleDate { get; set; }

    public int? OdometerKm { get; set; }

    public string? Problem { get; set; }

    public string? Remarks { get; set; }

    public List<SalesWarrantyClaimPartDto>? Parts { get; set; }

    // null = the pictures are not touched
    public List<SalesWarrantyClaimImageDto>? Images { get; set; }
}


// The manufacturer's answer
public class DecideSalesWarrantyClaimDto
{
    public string? ManufacturerRef { get; set; }

    public string? DecisionDate { get; set; }

    public string? Note { get; set; }

    // Approve : the action the manufacturer confirmed for each part
    // (SparePartId + Action); a part left out keeps its action
    public List<SalesWarrantyClaimPartDto>? Parts { get; set; }
}


// Email (mailed to the manufacturer) and Settle (the claim goes to
// the warranty job) : a date and a note
public class StepSalesWarrantyClaimDto
{
    public string? Date { get; set; }

    public string? Note { get; set; }
}


// A bike found for a claim (Service Vehicles, earlier job cards,
// or a customer with no bike here yet)
public class SalesWarrantyBikeDto
{
    // Sales Warranty : a bike of the showroom stock; StockNote =
    // "In Stock" / "Invoiced <no>"
    public long? MotorBikeUnitId { get; set; }

    public string StockNote { get; set; } = string.Empty;

    public long? ServiceVehicleId { get; set; }

    public bool CustomerOnly { get; set; }

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public long? BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    // '' : not known, or only counted back from the last service
    public string SaleDate { get; set; } = string.Empty;

    public bool OurSale { get; set; }

    public string Label { get; set; } = string.Empty;
}


// The warranty of a brand's bike sold on a day
// Sales Warranty : a bike of the Stock Bike Shelf (the Motor Bike
// Shelf of the sales invoice, in its pick-one form; owner 2026-12-31)
public class SalesWarrantyShelfBikeDto
{
    public long MotorBikeUnitId { get; set; }

    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public long ProductSubCategoryId { get; set; }

    public string ModelName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string KeyNo { get; set; } = string.Empty;

    public string BatteryNo { get; set; } = string.Empty;

    public int? ManufactureYear { get; set; }

    public string CkdStatus { get; set; } = string.Empty;

    public string StockInDate { get; set; } = string.Empty;

    public string ImagePath { get; set; } = string.Empty;

    // "In Stock" / "Invoiced <no>"
    public string StockNote { get; set; } = string.Empty;

    public long? BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string Mobile { get; set; } = string.Empty;
}


public class SalesWarrantyCoverageDto
{
    // false : Message says why no claim can be made
    public bool Covered { get; set; }

    public string Message { get; set; } = string.Empty;

    public string PolicyName { get; set; } = string.Empty;

    public string WarrantyUntil { get; set; } = string.Empty;

    public int? KmLimit { get; set; }
}


public class SalesWarrantyOptionDto
{
    public long Id { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;
}


public class SalesWarrantyClaimLookupsDto
{
    public string Today { get; set; } = string.Empty;

    // Why a new claim cannot be made from the working branch
    // (not a Service Center); "" = it can
    public string BranchIssue { get; set; } = string.Empty;

    public List<SalesWarrantyOptionDto> Brands { get; set; } = new();
}


public interface ISalesWarrantyClaimsRepository
{
    // The heads only
    Task<List<SalesWarrantyClaimDto>> GetAllAsync(string kind = WarrantyClaimKinds.Service);

    Task<SalesWarrantyClaimDto> GetAsync(Guid publicId);

    Task<List<SalesWarrantyClaimImageDto>> GetImagesAsync(Guid publicId);

    Task<SalesWarrantyClaimLookupsDto> GetLookupsAsync(long branchId = 0, string kind = WarrantyClaimKinds.Service);

    // By chassis / engine / registration no, mobile or customer name
    Task<List<SalesWarrantyBikeDto>> FindBikesAsync(string? find, string kind = WarrantyClaimKinds.Service, long branchId = 0);

    // The spare parts of a brand
    // Sales Warranty : every bike of the branch a claim can be made
    // for (in stock, or invoiced and not delivered yet)
    Task<List<SalesWarrantyShelfBikeDto>> GetStockShelfAsync(long branchId);

    Task<List<SalesWarrantyOptionDto>> GetPartsAsync(long brandManagementId);

    Task<SalesWarrantyCoverageDto> GetCoverageAsync(long brandManagementId, long? serviceVehicleId, string? saleDate, string? claimDate);

    Task<string> PeekNoAsync(long branchId, string? claimDate, string kind = WarrantyClaimKinds.Service);

    Task<SalesWarrantyClaimDto> SaveAsync(Guid? publicId, SaveSalesWarrantyClaimDto dto, long userId, string kind = WarrantyClaimKinds.Service);

    Task<SalesWarrantyClaimDto> DecideAsync(Guid publicId, bool approve, DecideSalesWarrantyClaimDto dto, long userId);

    Task<SalesWarrantyClaimDto> EmailAsync(Guid publicId, StepSalesWarrantyClaimDto dto, long userId);

    Task<SalesWarrantyClaimDto> SettleAsync(Guid publicId, StepSalesWarrantyClaimDto dto, long userId);

    Task<SalesWarrantyClaimDto> CancelAsync(Guid publicId, long userId);

    // Only a Pending or a Cancelled claim is deleted
    Task DeleteAsync(Guid publicId, long userId);

    // The most recently deleted claim comes back; null = none
    Task<string?> RestoreAsync(long userId, string kind = WarrantyClaimKinds.Service);
}
