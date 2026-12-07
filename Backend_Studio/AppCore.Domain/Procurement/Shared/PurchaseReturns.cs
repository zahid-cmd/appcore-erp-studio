//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Procurement.Shared;


//===============================================================
// Purchase Returns - MB / SP / AC (hand-written; tables made by
// PurchaseReturns_Engine.sql; NO Code Synchronization)
//
// One return = one posted purchase of the type. Its lines take
// quantities of the purchase lines (MB : whole chassis) that are
// still on hand in the purchase's branch. Posting takes the
// stock out of the purchase's own batch at the batch's cost,
// debits the supplier and reverses the claimed VAT.
// Draft -> Approved -> Posted, or Cancelled (a posted return is
// final).
//===============================================================

public class PurchaseReturns
{
    public long PurchaseReturnId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // MB / SP / AC
    public string PageType { get; set; } = string.Empty;

    // PRMB / PRSP / PRAC-<branch>-<FY>-<MM>-<seq>
    public string ReturnNo { get; set; } = string.Empty;

    public DateOnly ReturnDate { get; set; }

    public long BranchId { get; set; }

    public string BranchCode { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public long FinancialYearId { get; set; }

    // The purchase returned from (snapshot)
    public long PurchaseId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public DateOnly PurchaseDate { get; set; }

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string SupplierInvoiceNo { get; set; } = string.Empty;

    public string MushakNo { get; set; } = string.Empty;

    // The supplier's credit note against this return (optional)
    public string CreditNoteNo { get; set; } = string.Empty;

    public DateOnly? CreditNoteDate { get; set; }

    public string Reason { get; set; } = string.Empty;

    public decimal TotalQuantity { get; set; }

    // Stock value taken out (the batches' cost, whole taka)
    public decimal TotalCost { get; set; }

    // Claimed VAT reversed
    public decimal TotalVat { get; set; }

    // Debit to the supplier = TotalCost + TotalVat
    public decimal TotalAmount { get; set; }

    // MB : campaign discount given back to the supplier
    public decimal TotalCampaign { get; set; }

    public string Status { get; set; } = string.Empty;

    public string VoucherNo { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public long? ApprovedBy { get; set; }

    public DateTime? ApprovedDate { get; set; }

    public long? PostedBy { get; set; }

    public DateTime? PostedDate { get; set; }

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class PurchaseReturnLines
{
    public long PurchaseReturnLineId { get; set; }

    public long PurchaseReturnId { get; set; }

    public int LineNo { get; set; }

    // The purchase line returned from
    public long PurchaseLineId { get; set; }

    public int PurchaseLineNo { get; set; }

    public string ProductType { get; set; } = string.Empty;

    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    // Quantity + free quantity of the purchase line
    public decimal PurchasedQuantity { get; set; }

    public decimal Quantity { get; set; }

    // The batch's cost of one piece (as shown; the value is exact)
    public decimal UnitCost { get; set; }

    // Stock value taken out (worked out again on posting)
    public decimal CostAmount { get; set; }

    public decimal VatRate { get; set; }

    // This line's share of the purchase line's VAT
    public decimal VatAmount { get; set; }

    // The part of it that was claimed (credited to the VAT ledger)
    public decimal VatClaimed { get; set; }

    // Debit to the supplier = CostAmount + VatClaimed
    public decimal LineTotal { get; set; }

    // MB : campaign discount given back
    public decimal CampaignAmount { get; set; }

    // The purchase's batch and where the stock left from (set on
    // posting; JSON : [{"w":warehouseId,"q":qty}])
    public long StockBatchId { get; set; }

    public string TakenFrom { get; set; } = string.Empty;

    // MB : the bikes returned (MotorBikeUnitId, comma separated)
    // and their chassis numbers for the print
    public string UnitIds { get; set; } = string.Empty;

    public string ChassisNos { get; set; } = string.Empty;

    public string ShortNotes { get; set; } = string.Empty;
}
