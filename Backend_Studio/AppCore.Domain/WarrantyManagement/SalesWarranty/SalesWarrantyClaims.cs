//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.WarrantyManagement.SalesWarranty;


//===============================================================
// Sales Warranty Claims (hand-written, owner 2026-12-30; tables
// made by SalesWarrantyClaims_Engine.sql; NEVER run Code Sync).
//
// A claim for a customer's bike with the parts under warranty.
// The warranty is counted from the sale date; our sale and a bike
// bought from another showroom are both served. Pending until the
// manufacturer answers, then Approved or Rejected.
//===============================================================

public class SalesWarrantyClaims
{
    public long SalesWarrantyClaimId { get; set; }

    public Guid PublicId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    public DateOnly ClaimDate { get; set; }

    public long BranchId { get; set; }

    // Service : a customer's bike, after the sale (Service Center).
    // Sales : a bike of the showroom stock, found defective at PDI
    // or at delivery (Sales Center; owner 2026-12-31; columns made
    // by SalesWarranty_StockClaims.sql)
    public string Kind { get; set; } = "Service";

    // Sales : the stock bike, and its invoice when it is invoiced
    // already (not delivered yet)
    public long? MotorBikeUnitId { get; set; }

    public string SalesInvoiceNo { get; set; } = string.Empty;

    public long? CustomerId { get; set; }

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    // The bike of the Service Vehicles list, when it is there
    public long? ServiceVehicleId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string RegistrationNo { get; set; } = string.Empty;

    public long BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    // Sold by us, or bought from another showroom
    public bool OurSale { get; set; }

    public DateOnly SaleDate { get; set; }

    public long? WarrantyPolicyId { get; set; }

    public string PolicyName { get; set; } = string.Empty;

    public DateOnly WarrantyUntil { get; set; }

    public int? KmLimit { get; set; }

    public int? OdometerKm { get; set; }

    public string Problem { get; set; } = string.Empty;

    // Pending / Emailed / Approved / Rejected / Processing /
    // Settled / Cancelled
    public string Status { get; set; } = "Pending";

    public string ManufacturerRef { get; set; } = string.Empty;

    public DateOnly? DecisionDate { get; set; }

    public string DecisionNote { get; set; } = string.Empty;

    public long? DecidedBy { get; set; }

    public DateTime? DecidedDate { get; set; }

    // Mailed to the manufacturer
    public DateOnly? EmailDate { get; set; }

    public string EmailNote { get; set; } = string.Empty;

    public long? EmailedBy { get; set; }

    public DateTime? EmailedDate { get; set; }

    // Settle : the claim can be taken on a warranty job (Processing)
    public DateOnly? ProcessDate { get; set; }

    public string ProcessNote { get; set; } = string.Empty;

    public long? ProcessBy { get; set; }

    public DateTime? ProcessedDate { get; set; }

    // The warranty job closed
    public DateOnly? SettledDate { get; set; }

    // Warranty Settlement : the note of the delivery; true = taken
    // out of the settlement list (back to Approved), Restore brings
    // it in again
    public string SettleNote { get; set; } = string.Empty;

    public bool SettlementRemoved { get; set; }

    public string Remarks { get; set; } = string.Empty;

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class SalesWarrantyClaimParts
{
    public long SalesWarrantyClaimPartId { get; set; }

    public long SalesWarrantyClaimId { get; set; }

    public int LineNo { get; set; }

    public long SparePartId { get; set; }

    public string PartCode { get; set; } = string.Empty;

    public string PartNumber { get; set; } = string.Empty;

    public string PartName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; } = 1;

    public string FaultNote { get; set; } = string.Empty;

    // Replace / Repair / Repaint
    public string Action { get; set; } = "Replace";

    //-----------------------------------------------------------
    // Warranty Settlement (owner 2026-12-30; columns made by
    // WarrantySettlement_Engine.sql)
    //-----------------------------------------------------------

    // Replace : '' / Manufacturer (its part was received, then
    // fitted) / Own Stock (given from our stock in advance; the
    // manufacturer's part fills the stock back on ReceivedDate)
    public string Source { get; set; } = string.Empty;

    public DateOnly? ReceivedDate { get; set; }

    // Parts Receiving : the challan / reference no of the
    // manufacturer (owner 2026-12-31; WarrantyParts_ReceivedRef.sql)
    public string ReceivedRef { get; set; } = string.Empty;

    // Own Stock : the receipt (WPR) of the manufacturer's part that
    // filled our stock back, in a new batch at the cost of the issue
    // (owner 2026-12-31; WarrantyPartsReceipt_Engine.sql)
    public string ReceiptNo { get; set; } = string.Empty;

    public DateOnly? FittedDate { get; set; }

    // Own Stock : the issue (WSI), its warehouse and its cost
    public string IssueNo { get; set; } = string.Empty;

    // Sales Warranty, source Another Chassis (owner 2026-12-31;
    // SalesWarranty_AnotherChassis.sql) : the stock bike the part
    // was taken from. It is Part Missing until the manufacturer's
    // part is fitted on it (DonorRefitDate).
    public long? DonorUnitId { get; set; }

    public string DonorChassisNo { get; set; } = string.Empty;

    public string DonorModelName { get; set; } = string.Empty;

    public DateOnly? DonorRefitDate { get; set; }

    public long? IssueWarehouseId { get; set; }

    public decimal IssueCost { get; set; }

    // Repair / Repaint : Own Workshop / Outside
    public string WorkBy { get; set; } = string.Empty;

    public string WorkVendor { get; set; } = string.Empty;

    public decimal WorkCost { get; set; }

    public DateOnly? WorkDate { get; set; }

    public string WorkNote { get; set; } = string.Empty;

    // Who bears the cost of the repair / repaint (owner 2026-12-31) :
    // '' / Manufacturer / Company, and the journal of it (WWC)
    public string WorkBorneBy { get; set; } = string.Empty;

    public string WorkVoucherNo { get; set; } = string.Empty;

    // The defective part : '' / In Custody / Dispatched / Destroyed
    public string DefectiveStatus { get; set; } = string.Empty;

    public DateOnly? DefectiveDate { get; set; }

    public DateOnly? DisposeDate { get; set; }

    public string DisposeRef { get; set; } = string.Empty;

    public string DisposeNote { get; set; } = string.Empty;
}


// A picture of a defective part, for the mail to the manufacturer
// (owner 2026-12-30). 12 boxes a claim; shrunk on the screen.
public class SalesWarrantyClaimImages
{
    public long SalesWarrantyClaimImageId { get; set; }

    public long SalesWarrantyClaimId { get; set; }

    // 1 .. 12
    public int SlotNo { get; set; }

    public string Caption { get; set; } = string.Empty;

    public string ContentType { get; set; } = "image/jpeg";

    public byte[] Content { get; set; } = Array.Empty<byte>();

    public int SizeBytes { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
