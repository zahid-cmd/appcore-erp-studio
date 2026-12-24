//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Platform.Accounting;


//===============================================================
// Posting purposes (codes of the Posting Setup rows)
//===============================================================

public static class PostingPurposes
{
    public const string VatMotorBikes = "VAT-MB";

    public const string VatSpareParts = "VAT-SP";

    public const string VatServiceCharges = "VAT-SV";

    // Service Cafe : output VAT of the cafe sale (owner 2026-12-23)
    public const string VatServiceCafe = "VAT-CF";

    // Service Cafe, as spare parts and accessories (owner 2026-12-23) :
    // the VAT of a cafe sale above the input VAT of the stock sold
    public const string VatPayableCafe = "VAT-PAYABLE-CF";

    // the input VAT of the stock sold above the VAT of the sale
    public const string VatReimbursementCafe = "VAT-REIMB-CF";

    public const string VatAccessories = "VAT-AC";

    public const string InterBranch = "INTER-BRANCH";

    // Opening Stock credit ledger, one per product type
    // (2026-11-18) : OPENING-STOCK stays the Motor Bikes one
    public const string OpeningStock = "OPENING-STOCK";

    public const string OpeningStockSpareParts = "OPENING-STOCK-SP";

    public const string OpeningStockAccessories = "OPENING-STOCK-AC";

    // Charges the company bears (expense)
    public const string BankCharges = "BANK-CHARGES";

    public const string MfsCharges = "MFS-CHARGES";

    public const string PosCharges = "POS-CHARGES";

    // MFS / POS charges accrued on the receipt day, cleared by the
    // settlement (owner 2026-11-29). No ledger = no accrual.
    public const string MfsChargesPayable = "MFS-CHARGES-PAYABLE";

    public const string PosChargesPayable = "POS-CHARGES-PAYABLE";

    public const string EmiCharges = "EMI-CHARGES";

    // In-House EMI (EMI Collections) : income when an instalment
    // is collected (EmiCollections_Engine.sql)
    public const string EmiInterestIncome = "EMI-INTEREST-INCOME";

    public const string EmiPenaltyIncome = "EMI-PENALTY-INCOME";

    // Sales Returns : what is kept back from the customer's credit
    // (use, depreciation, damage) is income
    // (SalesReturns_Deduction.sql)
    public const string SalesReturnDeduction = "SALES-RETURN-DEDUCTION";

    // Stock of the registered bikes taken back from In-House EMI
    // customers, at the take-back value (UsedBikes_Engine.sql)
    public const string UsedBikesStock = "USED-BIKES-STOCK";

    // What the company owes for the work done on a used bike to
    // make it saleable (owner 2026-11-27 : the cost is recorded on
    // the bike, a payment voucher pays it later)
    // (UsedBikes_MakeReadyPayable.sql)
    public const string UsedBikeMakeReady = "USED-BIKE-MAKE-READY";

    // Charges recovered from the customer / payer (income)
    public const string MfsRecovery = "MFS-RECOVERY";

    public const string PosRecovery = "POS-RECOVERY";

    public const string EmiRecovery = "EMI-RECOVERY";

    public const string DishonourRecovery = "DISHONOUR-RECOVERY";

    // Charges recovery reserves (use not decided yet)
    public const string MfsReserve = "MFS-RESERVE";

    public const string PosReserve = "POS-RESERVE";

    public const string EmiReserve = "EMI-RESERVE";

    // Price Adjustment : the stock value change (released to zero
    // as the adjusted units are sold), the dealer's side of an
    // increase (reserve until sold / income), a reduction not
    // compensated by the supplier, and the release on cost of
    // sales
    public const string StockPriceAdjustment = "STOCK-PRICE-ADJ";

    public const string PriceIncreaseReserve = "PRICE-INC-RESERVE";

    public const string PriceIncreaseIncome = "PRICE-INC-INCOME";

    public const string PriceReductionExpense = "PRICE-RED-EXPENSE";

    public const string PriceAdjustmentCost = "PRICE-ADJ-COST";

    // Sales Invoices - SP : gross sales (excluding the VAT inside
    // the MRP) and the discounts that have no ledger of their own
    // (membership discounts post to the card's Discount ledger).
    // AC has its own set (below); MB gets its own when its page is
    // built.
    public const string SalesSpareParts = "SALES-SP";

    public const string CampaignDiscountSpareParts = "CAMPAIGN-DISCOUNT-SP";

    public const string SpecialDiscountSpareParts = "SPECIAL-DISCOUNT-SP";

    public const string FractionalDiscountSpareParts = "FRACTIONAL-DISCOUNT-SP";

    // Sales Invoices - AC
    public const string SalesAccessories = "SALES-AC";

    public const string CampaignDiscountAccessories = "CAMPAIGN-DISCOUNT-AC";

    public const string SpecialDiscountAccessories = "SPECIAL-DISCOUNT-AC";

    public const string FractionalDiscountAccessories = "FRACTIONAL-DISCOUNT-AC";

    // Registration Completed : what is left of the registration
    // money after the fees, the tips and the commission (income)
    public const string RegistrationSurplus = "REG-SURPLUS";

    // Registration money of a sale : held in the Collection
    // Account; the commission moves to the Commission Account
    // when the registration is completed (owner 2026-11-23 : by
    // Posting Setup, no longer codes written in the code)
    public const string RegistrationCollection = "REG-COLLECTION";

    public const string RegistrationCommission = "REG-COMMISSION";

    // Money of a cancelled registration the company keeps
    // (Registration Fees > Forfeiture; owner 2026-11-23)
    public const string RegistrationForfeit = "REG-FORFEIT";


    //===========================================================
    // VAT purpose of a product / page type
    //   MB · SP (lubricants too) · AC · SV (service charges)
    //===========================================================

    public static string VatFor(
        string productType)
    {
        return (productType ?? string.Empty).Trim().ToUpperInvariant() switch
        {
            "MB" => VatMotorBikes,
            "SP" or "LB" => VatSpareParts,
            "AC" => VatAccessories,
            "SV" => VatServiceCharges,
            _ => throw new InvalidOperationException(
                $"No VAT ledger purpose for product type '{productType}'.")
        };
    }


    //===========================================================
    // Opening Stock purpose of a product / page type
    //   MB · SP (lubricants too) · AC
    //===========================================================

    public static string OpeningStockFor(
        string productType)
    {
        return (productType ?? string.Empty).Trim().ToUpperInvariant() switch
        {
            "MB" => OpeningStock,
            "SP" or "LB" => OpeningStockSpareParts,
            "AC" => OpeningStockAccessories,
            _ => throw new InvalidOperationException(
                $"No Opening Stock ledger purpose for product type '{productType}'.")
        };
    }


    //===========================================================
    // VAT purpose of a VAT Setup type
    //   Motor Bikes · Spare Parts / Lubricants · Accessories ·
    //   Service Charges
    //===========================================================

    public static string VatForVatType(
        string vatType)
    {
        return (vatType ?? string.Empty).Trim().ToUpperInvariant() switch
        {
            "MOTOR BIKES" => VatMotorBikes,
            "SPARE PARTS" or "LUBRICANTS" => VatSpareParts,
            "ACCESSORIES" => VatAccessories,
            "SERVICE CHARGES" => VatServiceCharges,
            "SERVICE CAFE" => VatServiceCafe,
            _ => throw new InvalidOperationException(
                $"No VAT ledger purpose for VAT type '{vatType}'.")
        };
    }
}


//===============================================================
// Posting Ledger Service
//
// Every posting reads its fixed ledgers (VAT, Inter-Branch,
// Opening Stock ...) from the Posting Setup page through here,
// never from a constant.
//===============================================================

public interface IPostingLedgerService
{
    //===========================================================
    // The ledger of one purpose, checked : set, found, active.
    // Throws InvalidOperationException with a message for the
    // user otherwise.
    //===========================================================

    Task<VoucherLedgerDto> GetLedgerAsync(
        string purposeCode);
}
