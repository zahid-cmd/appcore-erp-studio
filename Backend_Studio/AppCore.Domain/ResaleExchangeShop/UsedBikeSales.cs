//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ResaleExchangeShop;


//===============================================================
// Resale & Exchange Shop (hand-written pages : NEVER run Code Sync
// for them; tables made by UsedBikeSales_Engine.sql; owner
// 2026-11-26)
//
//   UsedBikeCosts  one row per make-ready cost of a used bike.
//                  Manual : typed on the Used Bikes page and posted
//                  at once (Dr Used Bikes Stock / Cr cash / bank,
//                  number UBC). JobCard : kept for the workshop.
//   UsedBikeSales  one used bike per sale. Draft -> Posted (number
//                  UBS) : cash / bank now, the rest as the
//                  customer's due; no VAT. The ownership transfer
//                  to the buyer is marked Pending / Done.
//===============================================================

public class UsedBikeCosts
{
    public long UsedBikeCostId { get; set; }

    public long UsedBikeId { get; set; }

    public string CostNo { get; set; } = string.Empty;

    public DateOnly CostDate { get; set; }

    // Manual / JobCard
    public string Source { get; set; } = "Manual";

    public string SourceNo { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string Note { get; set; } = string.Empty;

    // A short note of the line (owner 2026-11-27) : free text, not
    // in the journal - changed without posting anything
    public string Remarks { get; set; } = string.Empty;

    public string PaidFromLedgerCode { get; set; } = string.Empty;

    public string PaidFromLedgerName { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public long CreatedBy { get; set; }

    public string CreatedByName { get; set; } = string.Empty;

    public DateTime CreatedDate { get; set; }
}

public class UsedBikeSales
{
    public long UsedBikeSaleId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public string SaleNo { get; set; } = string.Empty;

    public DateOnly SaleDate { get; set; }

    public long BranchId { get; set; }

    public long UsedBikeId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public long CustomerId { get; set; }

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ReceivableLedgerCode { get; set; } = string.Empty;

    // The resale price of the bike (Used Bikes page) when saved
    public decimal ListPrice { get; set; }

    // Given on the page (Resale & Exchange Configuration :
    // CFG-RES-0001)
    public decimal DiscountAmount { get; set; }

    // Cash (paid in full) / Credit (a due is kept) / CardEmi (the
    // whole price on the customer's credit card EMI)
    public string PaymentTerm { get; set; } = "Cash";

    // Card EMI : a plain EMI on the customer's own card (no scheme,
    // no claim). The EMI account the money comes to, the card, the
    // months and the bank's approval no
    public string EmiAccountCode { get; set; } = string.Empty;

    public string EmiAccountName { get; set; } = string.Empty;

    public long CardSetupId { get; set; }

    public string CardName { get; set; } = string.Empty;

    public int EmiMonths { get; set; }

    public string EmiTransactionRef { get; set; } = string.Empty;

    // Card EMI : the receipt made when the sale is posted
    public long? ReceiptVoucherId { get; set; }

    public string ReceiptVoucherNo { get; set; } = string.Empty;


    // What the customer pays : ListPrice - DiscountAmount
    public decimal SalePrice { get; set; }


    // The bike's cost when the sale was posted
    public decimal CostAmount { get; set; }

    public decimal ReceivedAmount { get; set; }

    public string ReceivedLedgerCode { get; set; } = string.Empty;

    public string ReceivedLedgerName { get; set; } = string.Empty;

    // SalePrice - ReceivedAmount
    public decimal DueAmount { get; set; }

    // Credit sale : the part left on credit, chosen on the Credit
    // Sale pop-up (0 = the whole balance)
    public decimal CreditAmount { get; set; }

    public string Note { get; set; } = string.Empty;

    // Ownership transfer to the buyer : Pending / Done
    public string TransferStatus { get; set; } = "Pending";

    public DateOnly? TransferDate { get; set; }

    // Draft / Posted / Cancelled
    public string Status { get; set; } = "Draft";

    public long? PostedBy { get; set; }

    public DateTime? PostedDate { get; set; }

    // Cancelled (UsedBikeCancel_Engine.sql; owner 2026-11-28) : why,
    // by whom, when
    public string CancelReason { get; set; } = string.Empty;

    public long? CancelledBy { get; set; }

    public DateTime? CancelledDate { get; set; }

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


//===============================================================
// The Payment Desk rows of a used bike sale (owner 2026-11-27 :
// the same desk as the Sales Invoice - MB, without the EMI
// Reimbursement Schemes). Table by UsedBikeSales_Payments.sql.
// The rows become the debits of the sale's Receipt Voucher when
// the sale is posted.
//===============================================================
public class UsedBikeSalePayments
{
    public long UsedBikeSalePaymentId { get; set; }

    public long UsedBikeSaleId { get; set; }

    public int LineNo { get; set; }

    public string Mode { get; set; } = string.Empty;

    public string LedgerType { get; set; } = string.Empty;

    public string SubGroupCode { get; set; } = string.Empty;

    public string SubGroupName { get; set; } = string.Empty;

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    public long AccountId { get; set; }

    public decimal Amount { get; set; }

    public string ShortNotes { get; set; } = string.Empty;

    public decimal ChargePercent { get; set; }

    public decimal ChargeAmount { get; set; }

    public string ChargeBorneBy { get; set; } = string.Empty;

    public long CardSetupId { get; set; }

    public string CardName { get; set; } = string.Empty;

    public string TransactionRef { get; set; } = string.Empty;

    public int TenureMonths { get; set; }

    public decimal InterestPercent { get; set; }

    public decimal InterestAmount { get; set; }

    public decimal TotalCharged { get; set; }

    public decimal CustomerChargeAmount { get; set; }

    public decimal CustomerInterestAmount { get; set; }

    public decimal EmiDeductionAmount { get; set; }

    public string CheckNo { get; set; } = string.Empty;

    public string CheckBank { get; set; } = string.Empty;

    public DateOnly? CheckDate { get; set; }
}
