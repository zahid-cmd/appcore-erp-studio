//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Procurement.Shared;


//===============================================================
// Purchase Returns - MB / SP / AC : shared DTOs (hand-written
// pages). Dates travel as yyyy-MM-dd text.
//===============================================================

// What the page needs to start
public class PurchaseReturnSwitchesDto
{
    public bool PostOnApproval { get; set; }

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public string Today { get; set; } = string.Empty;

    // The branch runs this page's business line ('' = yes)
    public string BranchProblem { get; set; } = string.Empty;
}


// A posted purchase that still has something to return
public class PurchaseReturnSourceDto
{
    public Guid PublicId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public string PurchaseDate { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string SupplierInvoiceNo { get; set; } = string.Empty;

    public string MushakNo { get; set; } = string.Empty;

    public decimal TotalPayable { get; set; }

    public decimal Returnable { get; set; }
}


// One purchase with what is left on each line
public class PurchaseReturnSourceDetailDto
{
    public Guid PublicId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public string PurchaseDate { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string SupplierInvoiceNo { get; set; } = string.Empty;

    public string MushakNo { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public decimal TotalPayable { get; set; }

    public bool VatCharged { get; set; }

    public List<PurchaseReturnSourceLineDto> Lines { get; set; } = new();
}


public class PurchaseReturnSourceLineDto
{
    public long PurchaseLineId { get; set; }

    public int LineNo { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    // Quantity + free quantity
    public decimal Purchased { get; set; }

    // Posted returns
    public decimal Returned { get; set; }

    // On other returns not posted yet
    public decimal Pending { get; set; }

    // On hand in the purchase's branch (this batch)
    public decimal OnHand { get; set; }

    // Still in transit (not received yet : cannot be returned here)
    public decimal InTransit { get; set; }

    // What this return may take
    public decimal Returnable { get; set; }

    public decimal UnitCost { get; set; }

    public decimal VatRate { get; set; }

    // Claimed VAT of one piece (0 when the VAT was not claimed)
    public decimal VatPerUnit { get; set; }

    // Why nothing can be returned ('' when something can)
    public string Note { get; set; } = string.Empty;

    // MB : the bikes of the line
    public List<PurchaseReturnUnitDto> Units { get; set; } = new();
}


public class PurchaseReturnUnitDto
{
    public long MotorBikeUnitId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public bool Returnable { get; set; }

    public string Note { get; set; } = string.Empty;
}


// Save (new / change a draft)
public class SavePurchaseReturnDto
{
    public Guid PurchasePublicId { get; set; }

    public string ReturnDate { get; set; } = string.Empty;

    public string Reason { get; set; } = string.Empty;

    public string CreditNoteNo { get; set; } = string.Empty;

    public string CreditNoteDate { get; set; } = string.Empty;

    public List<SavePurchaseReturnLineDto> Lines { get; set; } = new();
}


public class SavePurchaseReturnLineDto
{
    public long PurchaseLineId { get; set; }

    public decimal Quantity { get; set; }

    // MB : the bikes ticked
    public List<long> UnitIds { get; set; } = new();

    public string ShortNotes { get; set; } = string.Empty;
}


public class CancelPurchaseReturnDto
{
    public string Reason { get; set; } = string.Empty;
}


public class PurchaseReturnSavedDto
{
    public long PurchaseReturnId { get; set; }

    public Guid PublicId { get; set; }

    public string ReturnNo { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;
}


// A return (list row and view)
public class PurchaseReturnDto
{
    public long PurchaseReturnId { get; set; }

    public Guid PublicId { get; set; }

    public string PageType { get; set; } = string.Empty;

    public string ReturnNo { get; set; } = string.Empty;

    public string ReturnDate { get; set; } = string.Empty;

    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    public Guid PurchasePublicId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public string PurchaseDate { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string SupplierInvoiceNo { get; set; } = string.Empty;

    public string MushakNo { get; set; } = string.Empty;

    public string CreditNoteNo { get; set; } = string.Empty;

    public string CreditNoteDate { get; set; } = string.Empty;

    public string Reason { get; set; } = string.Empty;

    public decimal TotalQuantity { get; set; }

    public decimal TotalCost { get; set; }

    public decimal TotalVat { get; set; }

    public decimal TotalAmount { get; set; }

    public decimal TotalCampaign { get; set; }

    public string Status { get; set; } = string.Empty;

    public string VoucherNo { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public string CreatedByName { get; set; } = string.Empty;

    public string CreatedDate { get; set; } = string.Empty;

    public string PostedByName { get; set; } = string.Empty;

    public string PostedDate { get; set; } = string.Empty;

    public int LineCount { get; set; }

    public List<PurchaseReturnLineDto> Lines { get; set; } = new();
}


public class PurchaseReturnLineDto
{
    public long PurchaseReturnLineId { get; set; }

    public int LineNo { get; set; }

    public long PurchaseLineId { get; set; }

    public int PurchaseLineNo { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal PurchasedQuantity { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitCost { get; set; }

    public decimal CostAmount { get; set; }

    public decimal VatRate { get; set; }

    public decimal VatAmount { get; set; }

    public decimal VatClaimed { get; set; }

    public decimal LineTotal { get; set; }

    public decimal CampaignAmount { get; set; }

    public List<long> UnitIds { get; set; } = new();

    public string ChassisNos { get; set; } = string.Empty;

    public string ShortNotes { get; set; } = string.Empty;
}
