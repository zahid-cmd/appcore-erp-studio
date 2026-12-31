//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.WarrantyManagement.SalesWarranty;


//===============================================================
// Warranty Settlement (hand-written page, owner 2026-12-30; NEVER
// run Code Sync). A claim sent by Settle on Service Warranty is
// finished here, up to the delivery. Days are yyyy-MM-dd.
//===============================================================

public class WarrantySettlementPartDto
{
    public long PartId { get; set; }

    public long SparePartId { get; set; }

    public string PartCode { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public string FaultNote { get; set; } = string.Empty;

    // Replace / Repair / Repaint
    public string Action { get; set; } = string.Empty;

    // Replace : '' / Manufacturer / Own Stock / Another Chassis
    public string Source { get; set; } = string.Empty;

    // Another Chassis : the stock bike the part was taken from
    public long? DonorUnitId { get; set; }

    public string DonorChassisNo { get; set; } = string.Empty;

    public string DonorModelName { get; set; } = string.Empty;

    public string DonorRefitDate { get; set; } = string.Empty;

    public string ReceivedDate { get; set; } = string.Empty;

    public string ReceivedRef { get; set; } = string.Empty;

    // Own Stock : the receipt (WPR) that filled our stock back
    public string ReceiptNo { get; set; } = string.Empty;

    public string FittedDate { get; set; } = string.Empty;

    public string IssueNo { get; set; } = string.Empty;

    public string IssueWarehouseName { get; set; } = string.Empty;

    public decimal IssueCost { get; set; }

    // Repair / Repaint : Own Workshop / Outside
    public string WorkBy { get; set; } = string.Empty;

    public string WorkVendor { get; set; } = string.Empty;

    public decimal WorkCost { get; set; }

    public string WorkDate { get; set; } = string.Empty;

    public string WorkNote { get; set; } = string.Empty;

    // The cost is borne by : Manufacturer / Company, and its journal
    public string WorkBorneBy { get; set; } = string.Empty;

    public string WorkVoucherNo { get; set; } = string.Empty;

    // '' / In Custody / Dispatched / Destroyed
    public string DefectiveStatus { get; set; } = string.Empty;

    public string DefectiveDate { get; set; } = string.Empty;

    public string DisposeDate { get; set; } = string.Empty;

    public string DisposeRef { get; set; } = string.Empty;

    public string DisposeNote { get; set; } = string.Empty;

    // The work of the part is done (fitted, or repaired / repainted)
    public bool Done { get; set; }

    // Given from our stock; the manufacturer's part has not come yet
    public bool StockDue { get; set; }
}


// What a warehouse of the claim's branch holds of a claim part
public class WarrantySettlementStockDto
{
    public long WarehouseId { get; set; }

    public string WarehouseName { get; set; } = string.Empty;

    public long SparePartId { get; set; }

    public decimal OnHand { get; set; }
}


public class WarrantySettlementDto
{
    // Service (a customer's bike) / Sales (a bike of the showroom stock)
    public string Kind { get; set; } = WarrantyClaimKinds.Service;

    // Sales : the invoice of the bike, when it is invoiced already
    public string SalesInvoiceNo { get; set; } = string.Empty;

    public Guid PublicId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public string ClaimDate { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string Problem { get; set; } = string.Empty;

    public string ManufacturerRef { get; set; } = string.Empty;

    public string DecisionDate { get; set; } = string.Empty;

    public string DecisionNote { get; set; } = string.Empty;

    // Sent for settlement on
    public string ProcessDate { get; set; } = string.Empty;

    public string ProcessNote { get; set; } = string.Empty;

    // Processing / Settled
    public string Status { get; set; } = string.Empty;

    public string SettledDate { get; set; } = string.Empty;

    public string SettleNote { get; set; } = string.Empty;

    public int PartCount { get; set; }

    public int DoneCount { get; set; }

    // Parts given from our stock that the manufacturer still owes
    public int StockDueCount { get; set; }

    // Defective parts still in our custody
    public int CustodyCount { get; set; }

    public string PartsText { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;

    public List<WarrantySettlementPartDto> Parts { get; set; } = new();

    // Only on one settlement : the stock of its Replace parts
    public List<WarrantySettlementStockDto> Stock { get; set; } = new();
}


// Sales Warranty : a stock bike a part can be taken from
public class WarrantyDonorBikeDto
{
    public long MotorBikeUnitId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;
}


// Warranty Stock > Bikes With Part Missing (owner 2026-12-31) : a
// stock bike that gave a part to another bike and waits for the
// part of the manufacturer
public class WarrantyMissingPartDto
{
    public Guid ClaimPublicId { get; set; }

    public long PartId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public long DonorUnitId { get; set; }

    public string DonorChassisNo { get; set; } = string.Empty;

    public string DonorModelName { get; set; } = string.Empty;

    // In Stock / Invoiced / Delivered ...
    public string DonorStatus { get; set; } = string.Empty;

    // The bike the part went on
    public string GivenToChassisNo { get; set; } = string.Empty;

    public string GivenToModelName { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public string TakenDate { get; set; } = string.Empty;

    public int Days { get; set; }

    // The other stock bikes of the branch the mark can move to
    public int OtherBikes { get; set; }
}


public class WarrantyMissingMoveDto
{
    public long? DonorUnitId { get; set; }

    public string? Note { get; set; }
}


// A defective part taken from a customer's bike
public class WarrantyDefectivePartDto
{
    public Guid ClaimPublicId { get; set; }

    public long PartId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string FaultNote { get; set; } = string.Empty;

    // In Custody / Dispatched / Destroyed
    public string Status { get; set; } = string.Empty;

    public string DefectiveDate { get; set; } = string.Empty;

    public string DisposeDate { get; set; } = string.Empty;

    public string DisposeRef { get; set; } = string.Empty;

    public string DisposeNote { get; set; } = string.Empty;
}


// Warranty Stock (owner 2026-12-31) : a part of the manufacturer
// that is received and not on the bike yet
public class WarrantyReceivedPartDto
{
    public Guid ClaimPublicId { get; set; }

    public long PartId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ManufacturerRef { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public string ReceivedDate { get; set; } = string.Empty;

    public string ReceivedRef { get; set; } = string.Empty;

    // Days it has been lying with us
    public int Days { get; set; }
}


// Warranty Stock > Parts In Transit (owner 2026-12-31) : a part the
// manufacturer has approved and not sent yet, with its value
public class WarrantyTransitPartDto
{
    public Guid ClaimPublicId { get; set; }

    public long PartId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ManufacturerRef { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    // Stock Due (given from our stock, the manufacturer's part fills
    // it back) / Awaiting Part (the customer is still waiting)
    public string Kind { get; set; } = string.Empty;

    public string IssueNo { get; set; } = string.Empty;

    // Stock Due : the day of the issue; Awaiting Part : the approval
    public string DueFrom { get; set; } = string.Empty;

    public int Days { get; set; }

    // Stock Due : the cost of the issue (posted). Awaiting Part :
    // the latest cost of the part in our stock (an estimate; 0 when
    // the part was never in stock)
    public decimal Value { get; set; }

    public bool Estimated { get; set; }

    // The total of the claim on this list
    public decimal ClaimValue { get; set; }
}


// Warranty Stock > Parts Register (owner 2026-12-31) : every part
// of the approved claims with its present status, by the approval
// date of its claim (the defective parts have their own tab)
public class WarrantyRegisterPartDto
{
    public Guid ClaimPublicId { get; set; }

    public long PartId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ManufacturerRef { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    // Replace / Repair / Repaint
    public string Action { get; set; } = string.Empty;

    // In Transit / Received In Hand / Fitted / Stock Filled Back /
    // Work Pending / Repaired / Repainted
    public string Status { get; set; } = string.Empty;

    public string StatusNote { get; set; } = string.Empty;

    public string ApprovedDate { get; set; } = string.Empty;

    public string ReceivedDate { get; set; } = string.Empty;

    public string ReceivedRef { get; set; } = string.Empty;

    // Replace : the fitting day; Repair / Repaint : the day of the work
    public string DoneDate { get; set; } = string.Empty;

    public string IssueNo { get; set; } = string.Empty;

    public string ReceiptNo { get; set; } = string.Empty;

    // Own stock : the cost of the issue; Repair / Repaint : the cost
    // of the work; the manufacturer's own part : 0
    public decimal Value { get; set; }
}


// Warranty Stock : the ticked defective parts go back to the
// manufacturer, or are destroyed, in one save
public class WarrantyStockDisposeDto
{
    // dispatch / destroy
    public string? Kind { get; set; }

    public List<long> PartIds { get; set; } = new();

    public string? Date { get; set; }

    // dispatch : courier / challan no
    public string? Reference { get; set; }

    // destroy : the reason (required)
    public string? Note { get; set; }
}


public class WarrantyStockDisposeResultDto
{
    public int Count { get; set; }

    public string Message { get; set; } = string.Empty;
}


// One step of a part, or the delivery : only the boxes the step
// needs are read
public class WarrantySettlementStepDto
{
    public string? Date { get; set; }

    public string? Note { get; set; }

    // issue
    public long? WarehouseId { get; set; }

    // work : Own Workshop / Outside, the vendor and the cost
    public string? WorkBy { get; set; }

    public string? Vendor { get; set; }

    public decimal? Cost { get; set; }

    // work : the cost is borne by Manufacturer / Company
    public string? BorneBy { get; set; }

    // receive / refill : the reference no of the receiving
    public string? Reference { get; set; }

    // replace (owner 2026-12-31 : the part given, fitted and the
    // defective part taken on one pop-up). Date = the fitting day.
    // Source : Manufacturer / Own Stock
    public string? Source { get; set; }

    // the day the manufacturer's part came
    public string? ReceivedDate { get; set; }

    // replace, Another Chassis : the stock bike the part is taken from
    public long? DonorUnitId { get; set; }

    // received only : the fitting follows on another day
    public bool? NotFitted { get; set; }

    // the defective part comes into our custody (default yes)
    public bool? TakeDefective { get; set; }
}


public interface IWarrantySettlementsRepository
{
    // The heads only : every claim sent for settlement
    Task<List<WarrantySettlementDto>> GetAllAsync();

    Task<WarrantySettlementDto> GetAsync(Guid publicId);

    Task<List<WarrantyDefectivePartDto>> GetDefectivePartsAsync();

    // Sales Warranty : the stock bikes of the claim's branch a part
    // can be taken from (any model, any colour)
    Task<List<WarrantyDonorBikeDto>> GetDonorBikesAsync(Guid publicId, long exceptUnitId = 0);

    // Warranty Stock : the stock bikes waiting for a part
    Task<List<WarrantyMissingPartDto>> GetMissingPartsAsync();

    // Warranty Stock : the missing part is taken from another stock
    // bike, the first donor is complete again (it can be delivered)
    Task<WarrantyStockDisposeResultDto> MoveMissingAsync(long partId, WarrantyMissingMoveDto dto, long userId);

    // Warranty Stock : the manufacturer's parts received, not fitted
    Task<List<WarrantyReceivedPartDto>> GetReceivedPartsAsync();

    // Warranty Stock : approved by the manufacturer, not received yet
    Task<List<WarrantyTransitPartDto>> GetTransitPartsAsync();

    // Warranty Stock : every part by the approval date of its claim;
    // a search text looks in the whole data (the dates are not used)
    Task<List<WarrantyRegisterPartDto>> GetRegisterPartsAsync(string? from, string? to, string? find);

    // Warranty Stock : the ticked defective parts are dispatched to
    // the manufacturer or destroyed (all of them, or none)
    Task<WarrantyStockDisposeResultDto> DisposeAsync(WarrantyStockDisposeDto dto, long userId);

    Task<string> TodayAsync();

    // step : receive / fit / issue / undo-issue / refill / work /
    // take / reset (dispatch / destroy : Warranty Stock)
    Task<WarrantySettlementDto> StepAsync(Guid publicId, long partId, string step, WarrantySettlementStepDto dto, long userId);

    // Everything is done : the claim is Settled
    Task<WarrantySettlementDto> DeliverAsync(Guid publicId, WarrantySettlementStepDto dto, long userId);

    // Out of the settlement list, back to Approved (nothing recorded yet)
    Task RemoveAsync(Guid publicId, long userId);

    // The claim taken out last comes back; null = none
    Task<string?> RestoreAsync(long userId);
}
