//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Platform.Accounting;


//===============================================================
// Voucher Types (number prefixes)
//
// Number : <PREFIX>-<BRANCH DIGITS>-<FY>-<MM>-<seq5>
//          e.g. RV-010101-2627-10-00001
//===============================================================

public static class VoucherTypes
{
    // Receipt Voucher
    public const string Receipt = "RV";

    // Payment Voucher
    public const string Payment = "PV";

    // Journal Voucher
    public const string Journal = "JV";

    // Fund Transfer
    public const string FundTransfer = "FT";

    // Voucher created by a receipt-side reconciliation
    // (cheque / MFS / POS / EMI)
    public const string ReceiptReconciliation = "RRV";

    // Voucher created by a payment-side reconciliation
    // (issued cheques)
    public const string PaymentReconciliation = "RRP";

    // Purchase Orders (numbered like vouchers, never posted) :
    // Motor Bikes / Spare Parts & Lubricants / Accessories
    public const string PurchaseOrderMotorBikes = "POMB";

    public const string PurchaseOrderSpareParts = "POSP";

    public const string PurchaseOrderAccessories = "POAC";


    // Purchases (Mushak 6.3 as the purchase invoice; posted under
    // the purchase number) : Motor Bikes / Spare Parts &
    // Lubricants / Accessories
    public const string PurchaseMotorBikes = "PIMB";

    public const string PurchaseSpareParts = "PISP";

    public const string PurchaseAccessories = "PIAC";

    // Purchase Returns (posted under the return number; also the
    // DocumentType of their stock movements and VAT register rows)
    public const string PurchaseReturnMotorBikes = "PRMB";

    public const string PurchaseReturnSpareParts = "PRSP";

    public const string PurchaseReturnAccessories = "PRAC";

    // Product Receiving (no journal; numbers only)
    public const string ReceivingMotorBikes = "RCMB";

    public const string ReceivingSpareParts = "RCSP";

    public const string ReceivingAccessories = "RCAC";

    // Opening Stock (journal Dr Inventory / Cr Opening Stock,
    // posted under the opening number) : Motor Bikes / Spare
    // Parts & Lubricants / Accessories
    public const string OpeningMotorBikes = "OPMB";

    public const string OpeningSpareParts = "OPSP";

    public const string OpeningAccessories = "OPAC";

    // Price Adjustment (journal of the stock price adjustment;
    // its own number PA-<branch>-<FY>-<MM>-00001, the Adjustment
    // No PA-<MB|SP|AC>-0001 is its reference)
    public const string PriceAdjustment = "PA";

    // Product Transfer between branches (journal Dr inventory of
    // the receiving branch / Cr inventory of the sending branch,
    // Inter-Branch lines by the posting engine; its own number
    // TRF-<branch>-<FY>-<MM>-00001, the Transfer No
    // TRF-<MB|SP|AC>-0001 is its reference; same-branch transfers
    // post no journal). Also the DocumentType of its stock
    // movements.
    public const string ProductTransfer = "TRF";

    // Sales Invoices (posted under the invoice number; the
    // payments become a Receipt Voucher of their own) : Spare
    // Parts & Lubricants / Accessories / Motor Bikes. Also the
    // DocumentType of their stock movements, allocations and VAT
    // register rows.
    public const string SalesInvoiceSpareParts = "SISP";

    public const string SalesInvoiceAccessories = "SIAC";

    public const string SalesInvoiceMotorBikes = "SIMB";

    // Bookings (numbers only; the advance is a Receipt Voucher of
    // its own) : Motor Bikes / Spare Parts & Lubricants /
    // Accessories
    public const string BookingMotorBikes = "BKMB";

    public const string BookingSpareParts = "BKSP";

    public const string BookingAccessories = "BKAC";

    // Sales Quotations (numbers only, never posted)
    public const string QuotationMotorBikes = "SQMB";

    public const string QuotationSpareParts = "SQSP";

    public const string QuotationAccessories = "SQAC";

    // Sales Returns (posted under the return number; also the
    // DocumentType of their stock movements and VAT register rows)
    public const string SalesReturnMotorBikes = "SRMB";

    public const string SalesReturnSpareParts = "SRSP";

    public const string SalesReturnAccessories = "SRAC";

    // Workshop (Service Operations) : parts issued to a job card
    // (journal Dr Workshop WIP / Cr inventory) and parts returned
    // to the store (the reverse); posted under their own numbers.
    // Also the DocumentType of their stock movements and
    // allocations.
    public const string WorkshopPartsIssue = "WPI";

    public const string WorkshopPartsReturn = "WPR";

    // Workshop : the Material Issue Slip (MIS-<branch>-<FY>-<MM>-
    // 00001). A number only : one slip carries the parts issues
    // (WPI) of one or more job cards.
    public const string MaterialIssueSlip = "MIS";

    // Workshop : the service invoice of a job card (its journal
    // and its VAT register rows) and the settlement of a free
    // service claim by the brand.
    public const string ServiceInvoice = "SVI";

    public const string FreeServiceClaim = "FSC";

    // Warranty Management : a sales warranty claim (a number only,
    // never posted; owner 2026-12-30)
    public const string SalesWarrantyClaim = "SVC";

    // Warranty Management : a Sales Warranty claim, for a bike of
    // the showroom stock (a number only, never posted; owner
    // 2026-12-31)
    public const string StockWarrantyClaim = "SWC";

    // Warranty Settlement : a part given from our own stock in
    // advance on a claim (stock out; Dr Warranty Claim Receivable /
    // Cr inventory; reversed only by Take Back Issue; owner
    // 2026-12-30)
    public const string WarrantyPartsIssue = "WSI";

    // Warranty Settlement : the manufacturer's part received for an
    // issue from our own stock (owner 2026-12-31). A new batch at the
    // cost of the issue; Dr inventory / Cr Warranty Claim Receivable.
    // The issue (WSI) stays live.
    public const string WarrantyPartsReceipt = "WPR";

    // Warranty Settlement : the cost of a repair / repaint on a
    // claim (owner 2026-12-31). Borne by the manufacturer (Dr
    // Warranty Claim Receivable) or by the company (Dr Warranty Work
    // Expense); Cr the outside workshop's payable, or the warranty
    // work income of our own workshop. Reversed by Clear.
    public const string WarrantyWorkCost = "WWC";

    // Workshop : service estimates (numbers only, never posted;
    // the versions of one estimate keep its number)
    public const string ServiceEstimate = "EST";

    // Workshop : job cards, parts requisitions, service returns
    // and the free service claims sent to a brand (numbers only;
    // the settlement of a claim is the FSC voucher above)
    // (owner 2026-11-18 : the job card number is JOB-..., the same
    // format as an invoice number)
    public const string JobCard = "JOB";

    public const string PartsRequisition = "PRQ";

    // SRTN (owner 2026-12-14); the returns made before it keep SVR
    public const string ServiceReturn = "SRTN";

    public const string FreeServiceClaimNo = "FCL";

    // Workshop : a part bought from a local vendor for one job
    // card, no stock (journal Dr Workshop WIP / Cr the vendor);
    // posted under its own number
    public const string WorkshopOutsourcedPart = "WOP";

    // EMI Management : an EMI Claim Sheet (ECS-<branch>-<FY>-<MM>-
    // 00001; a number only, never posted) and the journal of its
    // approval, only when the supplier cut a claim (ECA-..., dated
    // the approval) : Dr EMI Charges / Cr EMI Claim Receivable.
    public const string EmiClaimSheet = "ECS";

    public const string EmiClaimAdjustment = "ECA";

    // EMI Management : an EMI Claim Collection (ECC-...) : Dr the
    // bank / cash account or the supplier's payable / Cr EMI Claim
    // Receivable. ECA is also the journal of Close Balance (the
    // unpaid balance of a sheet : Dr EMI Charges / Cr EMI Claim
    // Receivable).
    public const string EmiClaimCollection = "ECC";

    // Resale & Exchange Shop : a make-ready cost of a used bike
    // (UBC-... : Dr Used Bikes Stock / Cr cash / bank) and the
    // sale of a used bike (RSMB-... since 2026-11-27, owner : the
    // invoice number of a resale, in the format of the sales
    // invoices; it was UBS before : Dr cash / bank + the customer
    // / Cr Used Bike Sales; Dr Cost of Used Bikes Sold / Cr Used
    // Bikes Stock).
    public const string UsedBikeCost = "UBC";

    public const string UsedBikeSale = "RSMB";

    // ... and the purchase of used bikes from a customer (RSPI-...,
    // owner 2026-11-28 : Dr Used Bikes Stock / Cr the customer's
    // own ledger; a Payment Voucher pays the customer later).
    public const string UsedBikePurchase = "RSPI";

    // Gifts with a bike given AFTER the invoice (owner 2026-11-30) :
    // the showroom had no stock on the invoice day, so the gift
    // went out on / after Bike Delivery. Dr Promotional Expenses /
    // Cr accessory stock; ReferenceNo = the invoice's number.
    // (A gift in stock on the invoice day is inside the SIMB
    // voucher itself.)
    public const string BikeGiftIssue = "GFI";

    // Daily Expenses (owner 2026-12-02) : the small daily costs
    // of a branch, paid from its Petty Cash. Dr each expense head
    // / Cr the Petty Cash; posted when the entry is approved.
    public const string DailyExpense = "DEX";

    // Service Tools : workshop tools bought (owner 2026-12-17 :
    // numbered like the purchase invoices, PITP-...). Dr the asset
    // cards (Fixed Assets) or Service Tools - Workshop Tools / Cr
    // the supplier.
    public const string PurchaseServiceTools = "PITP";

    // Service Tools : tools given from one holder to another
    // (owner 2026-12-18 : TALC-...). No journal ; the number only.
    public const string ToolAllocation = "TALC";

    // Service Cafe : cafe items bought from a General supplier
    // (owner 2026-12-20 : numbered like the purchase invoices,
    // PICF-...). Dr the Inventory ledger of each item / Cr the
    // supplier ; paid later by Payment Voucher.
    public const string PurchaseCafe = "PICF";

    // Service Operations > Service Cafe > Cafe Sale (owner
    // 2026-12-22, SICF-...). Dr Cafe Counter Collection / Cr the
    // Sales ledger of each item ; Dr COGS / Cr Inventory. Collected
    // at once by a Receipt Voucher.
    public const string SalesCafe = "SICF";

    // Service Operations > Service Cafe > Token Serve (owner
    // 2026-12-19, TSCF-...) : the free welcome drink of a job card.
    // Dr Welcome Drink Expense / Cr the Inventory ledger of the drink.
    public const string CafeTokenServe = "TSCF";

    // Service Operations > Service Cafe > Day End - Cafe (owner
    // 2026-12-19, DECF-...) : unsold stock at closing. Dispose :
    // Dr Cafe Wastage / Cr Inventory. Return : Dr the supplier /
    // Cr Inventory.
    public const string CafeDayEnd = "DECF";

    // Service Operations > Service Cafe > Purchase Return - Cafe
    // (owner 2026-12-22, PRCF-...) : stock of one purchase back to
    // its supplier. Dr the supplier / Cr Inventory.
    public const string PurchaseReturnCafe = "PRCF";



    public static readonly string[] All =
    {
        Receipt,
        Payment,
        Journal,
        FundTransfer,
        ReceiptReconciliation,
        PaymentReconciliation,
        PurchaseOrderMotorBikes,
        PurchaseOrderSpareParts,
        PurchaseOrderAccessories,
        PurchaseMotorBikes,
        PurchaseSpareParts,
        PurchaseAccessories,
        PurchaseReturnMotorBikes,
        PurchaseReturnSpareParts,
        PurchaseReturnAccessories,
        ReceivingMotorBikes,
        ReceivingSpareParts,
        ReceivingAccessories,
        OpeningMotorBikes,
        OpeningSpareParts,
        OpeningAccessories,
        PriceAdjustment,
        ProductTransfer,
        SalesInvoiceSpareParts,
        SalesInvoiceAccessories,
        SalesInvoiceMotorBikes,
        BookingMotorBikes,
        BookingSpareParts,
        BookingAccessories,
        QuotationMotorBikes,
        QuotationSpareParts,
        QuotationAccessories,
        SalesReturnMotorBikes,
        SalesReturnSpareParts,
        SalesReturnAccessories,
        WorkshopPartsIssue,
        WorkshopPartsReturn,
        MaterialIssueSlip,
        ServiceInvoice,
        FreeServiceClaim,
        ServiceEstimate,
        JobCard,
        PartsRequisition,
        ServiceReturn,
        FreeServiceClaimNo,
        SalesWarrantyClaim,
        StockWarrantyClaim,
        WarrantyPartsIssue,
        WarrantyPartsReceipt,
        WarrantyWorkCost,
        WorkshopOutsourcedPart,
        EmiClaimSheet,
        EmiClaimAdjustment,
        EmiClaimCollection,
        UsedBikeCost,
        UsedBikeSale,
        UsedBikePurchase,
        BikeGiftIssue,
        DailyExpense,
        PurchaseServiceTools,
        ToolAllocation,
        PurchaseCafe,
        SalesCafe,
        CafeTokenServe,
        CafeDayEnd,
        PurchaseReturnCafe
    };


    public static bool IsValid
    (
        string? prefix
    )
    {
        return All.Contains(
            (prefix ?? string.Empty).Trim());
    }
}
