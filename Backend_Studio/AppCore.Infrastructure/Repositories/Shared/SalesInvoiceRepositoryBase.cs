//===============================================================
// Namespaces
//===============================================================

using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.SalesOperations.Shared;
using AppCore.Application.Settings.ClientSettings;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;

using PostingLedgerCodes =
    AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes;

using MotorBikeCardPrices =
    AppCore.Infrastructure.Platform.Inventory.MotorBikeCardPrices;

using PriceIndexWriter =
    AppCore.Infrastructure.Platform.Inventory.ProductPriceIndexWriter;

using PriceAdjustmentEngine =
    AppCore.Infrastructure.Configurations.InventoryManagement.PricingLabels.PriceAdjustmentRepository;

using AppCore.Infrastructure.Platform.Accounting;
using CustomerProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using MembershipStatusEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipAssignment.MembershipStatus;

using MembershipCardsEntity =
    AppCore.Domain.Entities.MembershipManagement.MembershipSetup.MembershipCards;

using SparePartsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.SpareParts;

using MotorBikesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;

using ColorManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ColorManagement;

using MotorBikeUnitsEntity =
    AppCore.Domain.Entities.Procurement.MotorBikePurchase.MotorBikeUnits;

using AccessoriesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.Accessories;

using ProductCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductCategory;
using EmiReimbursementSchemesEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.EmiReimbursementSchemes;
using BrandManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement;

using ProductSubCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductSubCategory;

using SystemConfigurationsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;

using WarehousesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Warehouses;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using BusinessLineAccess =
    AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess;

using UserProfileEntity =
    AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile;

using ReceiptVoucherPaymentsEntity =
    AppCore.Domain.Entities.AccountsFinance.VoucherManagement.ReceiptVoucherPayments;

using EmiAccountsEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.EmiAccounts;

using PriceAdjustmentEntity =
    AppCore.Domain.Entities.InventoryManagement.PricingLabels.PriceAdjustment;

using PriceAdjustmentLinesEntity =
    AppCore.Domain.Entities.InventoryManagement.PricingLabels.PriceAdjustmentLines;

using PriceAdjustmentReleasesEntity =
    AppCore.Domain.Entities.InventoryManagement.PricingLabels.PriceAdjustmentReleases;

using StockBatchesEntity =
    AppCore.Domain.Platform.Inventory.StockBatches;

using StockMovementsEntity =
    AppCore.Domain.Platform.Inventory.StockMovements;

using StockAllocationsEntity =
    AppCore.Domain.Platform.Inventory.StockAllocations;

using VatRegisterEntity =
    AppCore.Domain.Platform.Inventory.VatRegister;

using RegistrationOnInvoice =
    AppCore.Infrastructure.Platform.Sales.RegistrationOnInvoice;

using BookingsEntity =
    AppCore.Domain.Entities.SalesOperations.BookingManagement.Bookings;

using BookingLinesEntity =
    AppCore.Domain.Entities.SalesOperations.BookingManagement.BookingLines;

using SalesQuotationsEntity =
    AppCore.Domain.Entities.SalesOperations.Shared.SalesQuotations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.SalesOperations.Shared;


//===============================================================
// Sales Invoices Repository : one engine for Sales Invoices - SP /
// AC / MB. Each page (SP / AC / MB) is a small class that gives its
// tables (THeader / TLine / TPayment) and its SalesInvoicePage
// (type, prefix, switch codes, posting purposes).
//
// The server prices every invoice (Quote, Save, Approve and Post
// all use PriceAsync) :
//   Stock     : FIFO over the warehouse's on-hand batches with
//               MRP > 0 (MRP 0 = not saleable). Short : refused,
//               or (Allow Sale Without Stock) the rest is
//               unallocated : costed at the newest batch's cost,
//               no stock movement for that part.
//   Price     : Sell at Batch MRP ON = each batch at its own MRP;
//               OFF = the lowest MRP of the batches taken. Edit
//               Price (owner 2026-11-11) : one price for the line,
//               this invoice only, ONLY ABOVE the MRP (the highest
//               batch MRP of the line), at most Value % above it;
//               the raised price is the sale (gross, VAT inside).
//               A reduction is given only as a Special Discount.
//   Discounts : 1. campaign OR membership, the better one
//                  (campaigns not built yet : FindCampaignAsync)
//               2. special (Special Discount + activity "Give Special
//                  Discount") : line % or invoice % / Tk spread by
//                  value (the last line takes the remainder)
//               3. fractional (Fractional Discount ON) : Tk
//                  typed on the invoice, at most the switch Value;
//                  never with 2. or a price edit
//               One method per invoice : price raise OR line % OR
//               invoice special OR fractional (owner 2026-11-11)
//   VAT       : MB : discounts do not reduce VAT (Case A, VAT final
//               at source) : VatInside = gross x r / (100 + r) per
//               batch, unless the switch VAT On Net Price - Motor
//               Bikes (CFG-MOD-008-0127) is ON : then as SP / AC.
//               SP / AC (owner 2026-12-17) : VAT is charged
//               on what the customer pays : VatInside = the same
//               x net / gross (campaign, membership and special
//               discounts reduce it, as on the workshop bill).
//               BaseVat = the VAT paid at source of the
//               units; Sales VAT not applicable = both 0.
//   Below cost: Net - the VAT inside it vs FIFO cost + open Price
//               Adjustment share (fractional not counted).
//
// Draft    : (Post on Approval ON) Create / Update / Delete /
//            Restore. Number SISP / SIAC / SIMB taken on the first
//            save; renumbered when branch, year or month changes.
//            Post on Approval OFF : Create / Update post at once.
// Approve  : Draft -> Approved (priced again; must not change);
//            Post on Approval ON : posted at once (2026-11-23)
// Return   : Approved -> Draft
// Post     : Approved -> Posted, one journal under the invoice
//            number :
//              Dr customer receivable   invoice total
//              Dr campaign / membership / special / fractional
//                 discounts (Posting Setup; membership : the
//                 card's Discount ledger)
//              Cr Sales                 gross - VAT inside
//              Cr VAT Current Account   base VAT
//              Cr VAT Payable (SP / AC, owner 2026-12-15 : the
//                 VAT on the value addition is owed, not income)
//                 / Dr VAT Reimbursement (SP / AC, as the bikes)
//                                       VAT inside - base VAT
//              MB (2026-11-11) : the VAT is split three ways
//                 Cr VAT Payable - MB (VAT-PAYABLE-MB)
//                    = VAT inside the MRP - VAT inside the card DP
//                    (the price card's "VAT Payable"; paid later
//                    on VAT Payment by A-Challan, per chassis)
//                 Dr / Cr VAT Reimbursement - MB (VAT-REIMB-MB)
//                    = what is left : VAT inside - base VAT -
//                    VAT payable (normally Dr 6.3 VAT - VAT in DP)
//              Dr COGS / Cr Inventory   FIFO cost
//              + Price Adjustment release lines
//            stock out of the batches (movement Sale, allocation,
//            the batch's last unit takes the rest of its value;
//            closed at 0), VAT register Sale rows, and the
//            payments as a posted Receipt Voucher (own RV number).
// Cancel   : Approved -> Cancelled. Posted (Allow Cancel of
//            Posted Invoice, within its days) : journal reversed,
//            Receipt Voucher KEPT (owner 2026-12-02 : a cancel never
//            hits the cash; the customer is left in credit and
//            Accounts refunds it), stock back to the same
//            batches (movement SaleCancel), VAT register reversed.
//            Refused when a Price Adjustment was released by it
//            (no reverse there yet) or anything was returned.
// Returns  : Sales Returns - MB / SP / AC (one posted invoice per
//            return) : SalesInvoiceRepositoryBase.Returns.cs.
//===============================================================

public abstract partial class SalesInvoiceRepositoryBase<THeader, TLine, TPayment>
    : ISalesInvoiceRepository
    where THeader : SalesInvoiceHeader, new()
    where TLine : SalesInvoiceLine, new()
    where TPayment : SalesInvoicePayment, new()
{
    //===========================================================
    // Constants
    //===========================================================

    private const string ModuleName =
        "Sales Operations";

    private const string EntityPrefix =
        "SalesInvoices";

    private const string DateFormat =
        "yyyy-MM-dd";

    public const string StatusDraft = "Draft";

    public const string StatusApproved = "Approved";

    public const string StatusPosted = "Posted";

    public const string StatusCancelled = "Cancelled";

    private static readonly string[] Statuses =
    {
        StatusDraft,
        StatusApproved,
        StatusPosted,
        StatusCancelled
    };

    // Stock batch statuses / bucket / movement types
    private const string BatchOnHand = "OnHand";

    private const string BatchClosed = "Closed";

    private const string BatchInTransit = "InTransit";

    private const string BatchCancelled = "Cancelled";

    private const string MoveSale = "Sale";

    // Posting Setup purpose : VAT Reimbursement - Motor Bikes
    // (ProductPricingMotorBikes_Engine.sql)
    private const string PurposeVatReimbursementMb = "VAT-REIMB-MB";

    // Posting Setup purpose : VAT Payable - Motor Bikes, the VAT on
    // the dealer's value addition per chassis (SalesInvoicesMB_VatPayable.sql)
    private const string PurposeVatPayableMb = "VAT-PAYABLE-MB";

    private const string MoveSaleCancel = "SaleCancel";

    // Customer types / tags
    private const string CustomerInbound = "Inbound";

    private const string CustomerOutside = "Outside";

    private const string TagWalkIn = "Walk-in";

    private const string PartyCustomer = "Customer";

    // Discount sources
    private const string SourceNone = "None";

    private const string SourceCampaign = "Campaign";

    private const string SourceMembership = "Membership";

    // Invoice special discount types
    private const string SpecialNone = "None";

    private const string SpecialPercent = "Percent";

    private const string SpecialAmount = "Amount";

    private const string TypeSpareParts = "Spare Parts";

    private const string TypeLubricants = "Lubricants";

    private const string TypeAccessories = "Accessories";

    private const string TypeMotorBikes = "Motor Bikes";

    // MotorBikeUnits.Status
    private const string UnitInStock = "InStock";

    private const string UnitSold = "Sold";

    // Sales Invoices - MB lines : DeliveryStatus
    private const string DeliveryPending = "Pending";

    private const string DeliveryDelivered = "Delivered";

    private const string DeliveryCancelled = "Cancelled";

    // MB : Delivery on Sale (ON = handed over when posted)
    private const string SwitchDeliveryOnSale = "CFG-MOD-008-0011";

    // Bike Deliveries : ON = a bike may be delivered without the
    // PDI sheet; Delivery on Sale works only while this is ON
    private const string SwitchDeliveryWithoutPdi = "CFG-MOD-008-0081";

    // Delivery on Sale : the bike lines of the invoice being
    // posted, recorded on Bike Deliveries after the post is saved
    private readonly List<TLine> _onSaleLines = new();

    // MB : Corporate sale (several chassis). No date window (owner
    // 2026-11-11 : the From / Until switches 0074 / 0075 removed)
    private const string SwitchCorporateSale = "CFG-MOD-008-0073";

    // MB : Registration Fees on Invoice (the Registration button;
    // 2026-11-11 registration on the invoice)
    private const string SwitchRegistrationOnInvoice = "CFG-MOD-008-0013";

    // MB : the two EMI sale types, each on its own switch (owner
    // 2026-11-27 : the sale-type tabs). Both need EMI Management on
    // for the company; the module off = no EMI at all
    private const string SwitchInHouseEmi = "CFG-MOD-008-0014";

    private const string SwitchCreditCardEmi = "CFG-MOD-008-0015";

    private const string SaleRegular = "Regular";

    private const string SaleCorporate = "Corporate";

    private const string MembershipActive = "Active";

    private const string PriceAdjustmentPosted = "Posted";

    private const string ReleaseSale = "Sale";

    private const string ActivitySpecial = "Give Special Discount";

    private const int MaxLines = 500;

    private const int MaxProductResults = 50;

    // Product dropdown (browse) : the narrowed area, at most this
    private const int MaxBrowseResults = 1000;

    private const decimal MaxMoney =
        9_999_999_999_999_999.99m;

    // Payment terms (2026-11-10)
    private const string TermCash = "Cash";
    private const string TermCredit = "Credit";
    private const string TermEmi = "EMI";

    // EMI types (In-House EMI comes later)
    private const string EmiTypeCreditCard = "CreditCard";

    // In-House EMI (2026-11-24) : the company finances the balance
    // on an EMI Plan; posting makes the EMI Agreement
    private const string EmiTypeInHouse = "InHouse";

    // In-House EMI : registration in the name of
    private const string EmiRegistrationCustomer = "Customer";

    private const string EmiRegistrationCompany = "Company";

    // Receipt modes taken on a sales invoice (EMI : not on SP / AC)
    private static readonly string[] PaymentModes =
    {
        "Cash",
        "Bank",
        "Check",
        "MFS",
        "POS"
    };

    // Scanned barcode : <product code without hyphens>B<StockBatchId>
    private static readonly Regex BarcodePattern =
        new("^([A-Za-z0-9]+)B([0-9]+)$", RegexOptions.CultureInvariant);

    private static readonly Regex PhonePattern =
        new("^01[0-9]{9}$", RegexOptions.CultureInvariant);


    //===========================================================
    // This page : type, prefix, tables, switch codes, purposes
    //===========================================================

    protected abstract SalesInvoicePage Page { get; }


    // The page type sent must be this page's
    //===========================================================
    // Business line of a page (Business Configuration) :
    // MB -> Motor Bikes, SP -> Spare Parts, AC -> Accessories
    //===========================================================

    private static string BusinessLineOf
    (
        string pageType
    )
    {
        return (pageType ?? string.Empty).ToUpperInvariant() switch
        {
            "MB" => BusinessLineAccess.MotorBikes,
            "AC" => BusinessLineAccess.Accessories,
            _ => BusinessLineAccess.SpareParts
        };
    }

    // Does the branch run the page's business line today
    // (wing core business + the branch's active extra business)
    private async Task<bool> BranchRunsLineAsync
    (
        long branchId,
        string businessLine
    )
    {
        Dictionary<long, HashSet<string>> lines =
            await BusinessLineAccess.ActiveLinesByBranchAsync(
                _context,
                BusinessLineAccess.Today());

        return lines.TryGetValue(branchId, out HashSet<string>? branchLines)
            && branchLines.Contains(businessLine);
    }

    // Is the user allotted to the branch (Security & Permission ›
    // Branch Assignment : active assignment + active detail + an
    // active branch) : the same rule the login uses
    private async Task<bool> UserAllottedToBranchAsync
    (
        long userId,
        long branchId
    )
    {
        if (userId <= 0 || branchId <= 0)
        {
            return false;
        }

        return await
        (
            from assignment in _context.Set<AppCore.Domain.Entities.SecurityPermission.UserManagement.BranchAssignment>().AsNoTracking()

            join detail in _context.Set<AppCore.Domain.Entities.SecurityPermission.UserManagement.BranchAssignmentDetail>().AsNoTracking()
                on assignment.BranchAssignmentId equals detail.BranchAssignmentId

            join branch in _context.Set<BranchesEntity>().AsNoTracking()
                on detail.BranchId equals branch.BranchId

            where assignment.UserProfileId == userId
                  && assignment.IsActive
                  && !assignment.IsDeleted
                  && detail.IsActive
                  && !detail.IsDeleted
                  && detail.BranchId == branchId
                  && branch.IsActive
                  && !branch.IsDeleted

            select detail.BranchId
        )
        .AnyAsync();
    }

    private const string NotAllottedMessage =
        "You are not allotted to this branch (Security & Permission > Branch Assignment) : the page is blocked for you here, even with the page permission.";

    private static string BranchLineMessage
    (
        string branchName,
        string businessLine
    )
    {
        return $"{branchName} does not run {businessLine} sales (Business Configuration). Switch to a branch that does.";
    }

    private SalesInvoicePage PageOf
    (
        string? pageType
    )
    {
        string clean =
            (pageType ?? string.Empty).Trim();

        if (clean.Length > 0 && !string.Equals(clean, Page.PageType, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"This is the {Page.Title} page.");
        }

        return Page;
    }


    //===========================================================
    // Private Fields
    //===========================================================

    private readonly AppDbContext _context;

    private readonly IVoucherNumberService _numberService;

    private readonly IVatApplicabilityService _vatApplicability;

    private readonly IVoucherPostingService _postingService;

    // Payments become a Receipt Voucher (same rules and posting)
    private readonly IReceiptVoucherRepository _receiptVouchers;

    // MB : the registration reversal Journal Voucher (null on SP /
    // AC)
    private readonly IJournalVoucherRepository? _journalVouchers;

    // Add Customer (walk-in) : created exactly as Customer Profiles
    private readonly ICustomerProfilesRepository _customers;


    //===========================================================
    // Constructor
    //===========================================================

    protected SalesInvoiceRepositoryBase(
        AppDbContext context,
        IVoucherNumberService numberService,
        IVatApplicabilityService vatApplicability,
        IVoucherPostingService postingService,
        IReceiptVoucherRepository receiptVouchers,
        ICustomerProfilesRepository customers,
        IJournalVoucherRepository? journalVouchers = null)
    {
        _context = context;

        _journalVouchers = journalVouchers;

        _numberService = numberService;

        _vatApplicability = vatApplicability;

        _postingService = postingService;

        _receiptVouchers = receiptVouchers;

        _customers = customers;
    }


    //===========================================================
    // Working classes
    //===========================================================

    // The page's switches, read by code (missing = default)
    private sealed class SwitchSet
    {
        public bool PostOnApproval { get; set; }

        public bool AllowCreditSale { get; set; }

        // Effective only with Allow Credit Sale
        public bool EnforceCreditLimit { get; set; } = true;

        // Edit Credit Limit on Sales Invoice (Value = max Tk)
        public bool AllowEditCreditLimit { get; set; }

        public decimal? MaxCreditLimit { get; set; }

        public bool AllowPriceEdit { get; set; }

        public decimal? MaxPriceEditPercent { get; set; }

        public bool AllowDiscount { get; set; }

        public decimal? MaxDiscountPercent { get; set; }

        // MB : Taka limit of the special discount on the invoice
        public decimal? MaxDiscountTk { get; set; }

        public bool BlockBelowCost { get; set; } = true;

        public bool AllowWithoutStock { get; set; }

        // AC : Additional / Promotional accessories may be sold
        public bool AllowGiftSale { get; set; }

        public bool BackDated { get; set; }

        public bool AllowCancelPosted { get; set; }

        public int? CancelWithinDays { get; set; }

        public bool PrintAfterPosting { get; set; } = true;

        public bool AllowWalkIn { get; set; } = true;

        public bool StopSaleOnDue { get; set; }

        public bool SellAtBatchMrp { get; set; } = true;

        // Allow Fractional Discount : typed Tk, at most the Value
        public bool RoundDown { get; set; } = true;

        public decimal? MaxFractional { get; set; }

        // Fractional Discount switch's Default Value (Tk) : filled in
        // on a new invoice (null = none; never above the Value)
        public decimal? DefaultFractional { get; set; }

        // MB only
        public bool AllowCorporate { get; set; }

        // MB : 0013 Registration Fees on Invoice
        public bool AllowRegistration { get; set; }

        // MB : 0015 Allow Credit Card EMI / 0014 Allow In-House EMI
        // (false with EMI Management off for the company)
        public bool AllowCreditCardEmi { get; set; }

        public bool AllowInHouseEmi { get; set; }

        public DateOnly? CorporateFrom { get; set; }

        public DateOnly? CorporateUntil { get; set; }
    }


    // A product of the page
    private sealed class ProductInfo
    {
        public long ProductId { get; set; }

        public string ProductCode { get; set; } = string.Empty;

        public string PartNumber { get; set; } = string.Empty;

        public string PartName { get; set; } = string.Empty;

        public string ProductName { get; set; } = string.Empty;

        // Spare Parts / Lubricants
        public string ProductType { get; set; } = string.Empty;

        public string Unit { get; set; } = string.Empty;

        // Product Shelf : the category chips / sub category filter
        public long ProductCategoryId { get; set; }

        public long ProductSubCategoryId { get; set; }

        public string ImagePath { get; set; } = string.Empty;

        public string InventoryLedgerCode { get; set; } = string.Empty;

        public string CogsLedgerCode { get; set; } = string.Empty;

        // The product's own sales ledger (CLS-005 / 006 / 008)
        public string SalesLedgerCode { get; set; } = string.Empty;

        public bool IsActive { get; set; }

        // AC : "Additional Accessories" / "Promotional Accessories"
        // (kept to give with bikes); '' = an item for sale
        public string GiftUse { get; set; } = string.Empty;
    }


    // A saleable batch with its stock on hand in the warehouse
    private sealed class BatchStock
    {
        public StockBatchesEntity Batch { get; set; } = new();

        public decimal OnHand { get; set; }

        // The selling MRP : the batch's own, or for motor bikes the
        // price card's (Product Pricing - Motor Bikes, 2026-11-10)
        public decimal Mrp { get; set; }
    }


    // Stock of the products in one warehouse
    private sealed class StockView
    {
        // ProductId -> saleable batches, FIFO
        public Dictionary<long, List<BatchStock>> Saleable { get; set; } = new();

        // ProductId -> on hand in batches without MRP (not saleable)
        public Dictionary<long, decimal> Unpriced { get; set; } = new();
    }


    // An open Price Adjustment line of a batch (oldest first)
    private sealed class OpenAdjustment
    {
        public decimal Remaining { get; set; }

        public decimal AmountLeft { get; set; }

        public decimal DifferencePerUnit { get; set; }
    }


    // Campaign offer (Business Promotions › Promotional Offers,
    // 2026-11-12) : the live discount offer of the page's channel
    private sealed class CampaignOffer
    {
        public long CampaignId { get; set; }

        public string OfferNo { get; set; } = string.Empty;

        public string Name { get; set; } = string.Empty;

        // Company / Distributor
        public string FundedBy { get; set; } = string.Empty;

        public long? BrandId { get; set; }

        // Company : '' (CAMPAIGN-DISCOUNT-<type>); Distributor : the
        // brand's Offer Adjustment ledger
        public string LedgerCode { get; set; } = string.Empty;

        // Why the offer cannot post ('' = it can)
        public string LedgerIssue { get; set; } = string.Empty;

        public List<CampaignTarget> Targets { get; set; } = new();
    }

    private sealed class CampaignTarget
    {
        // All / Category / SubCategory / Product
        public string Type { get; set; } = string.Empty;

        public long Id { get; set; }

        // Percent / Amount (Tk per unit)
        public string DiscountType { get; set; } = "Percent";

        public decimal Value { get; set; }

        // Exception : the item is left out of the offer
        public bool Excluded { get; set; }
    }


    // The customer's membership used for the discount
    private sealed class MembershipChoice
    {
        public long MembershipId { get; set; }

        public string MembershipNo { get; set; } = string.Empty;

        public string CardName { get; set; } = string.Empty;

        public decimal Percent { get; set; }

        public string DiscountLedgerCode { get; set; } = string.Empty;

        public DateOnly ExpiryDate { get; set; }
    }


    // One batch part of a line (Batch null = unallocated)
    private sealed class Slice
    {
        public StockBatchesEntity? Batch { get; set; }

        public decimal Quantity { get; set; }

        public decimal Mrp { get; set; }

        public decimal Price { get; set; }

        public decimal Gross { get; set; }

        public decimal UnitCost { get; set; }

        public decimal Cost { get; set; }

        public decimal VatRate { get; set; }

        public decimal VatPerUnit { get; set; }

        public decimal PaShare { get; set; }

        public string InventoryLedgerCode { get; set; } = string.Empty;
    }


    // A priced line
    private sealed class PricedLine
    {
        public int LineNo { get; set; }

        public ProductInfo Product { get; set; } = new();

        // MB : the bike sold and its stock batch
        public BikeUnit? Bike { get; set; }

        // MB : free accessories kept Pending on purpose
        public string GiftHold { get; set; } = string.Empty;

        // MB : the Membership Card picked for this bike
        public long? MembershipCardId { get; set; }

        // MB : the fee of that card (in the invoice total)
        public decimal MembershipFee { get; set; }

        public decimal Quantity { get; set; }

        public List<Slice> Slices { get; set; } = new();

        public decimal OnHand { get; set; }

        public decimal Unallocated { get; set; }

        public bool StockShort { get; set; }

        public decimal Mrp { get; set; }

        public string MrpText { get; set; } = string.Empty;

        public bool HasMixedMrp { get; set; }

        public int MrpCount { get; set; }

        public bool PriceEdited { get; set; }

        public decimal UnitPrice { get; set; }

        public decimal Gross { get; set; }

        public string DiscountSource { get; set; } = SourceNone;

        public string DiscountLabel { get; set; } = string.Empty;

        public decimal CmPercent { get; set; }

        public decimal CmAmount { get; set; }

        // Business Promotions : the offer taken and its ledger
        public long? OfferId { get; set; }

        public string OfferNo { get; set; } = string.Empty;

        public string CampaignLedger { get; set; } = string.Empty;

        // Company / Distributor : only for the journal narration
        public string CampaignFundedBy { get; set; } = string.Empty;

        public decimal SpecialPercentTyped { get; set; }

        // Line special in Tk (per line % OR Tk)
        public decimal SpecialTkTyped { get; set; }

        public decimal SpecialAmount { get; set; }

        public decimal Net { get; set; }

        public decimal FractionalShare { get; set; }

        public decimal LineTotal { get; set; }

        public decimal VatRate { get; set; }

        public decimal VatInside { get; set; }

        // VAT added on top of the net (in LineTotal); 0 = inside
        public decimal VatOnTop { get; set; }

        // (owner 2027-01-01) the VAT was worked out on the net (what
        // the customer pays), not on the gross : the VAT register
        // takes its taxable value from the same amount
        public bool VatOnNet { get; set; }

        public decimal BaseVat { get; set; }

        // MB : VAT inside the price card DP of the bike and the VAT
        // payable = VAT inside - that (never below 0)
        public decimal VatInDp { get; set; }

        public decimal VatPayable { get; set; }

        public decimal Cost { get; set; }

        public decimal PaShare { get; set; }

        public decimal NetExclVat { get; set; }

        public bool BelowCost { get; set; }

        public string BelowCostMessage { get; set; } = string.Empty;
    }


    // A priced invoice
    private sealed class PricedInvoice
    {
        public SwitchSet Switches { get; set; } = new();

        public DateOnly InvoiceDate { get; set; }

        public VoucherPeriodDto? Period { get; set; }

        public WarehousesEntity? Warehouse { get; set; }

        public long? SalesPersonId { get; set; }

        public string SalesPersonName { get; set; } = string.Empty;

        public CustomerProfilesEntity? Customer { get; set; }

        public MembershipChoice? Membership { get; set; }

        public decimal CustomerBalance { get; set; }

        public bool VatApplicable { get; set; } = true;

        public string SpecialType { get; set; } = SpecialNone;

        public decimal SpecialValue { get; set; }


        public string Narration { get; set; } = string.Empty;

        // MB : Regular / Corporate
        public string SaleType { get; set; } = string.Empty;

        // Cash / Credit / EMI ('' = before the terms)
        public string PaymentTerm { get; set; } = string.Empty;

        public string EmiAccountCode { get; set; } = string.Empty;

        public string EmiAccountName { get; set; } = string.Empty;

        public string EmiType { get; set; } = string.Empty;

        // In-House EMI : the plan and the instalments
        public string EmiPlanCode { get; set; } = string.Empty;

        public int EmiMonths { get; set; }

        // In-House EMI : registration in the name of
        public string EmiRegistrationIn { get; set; } = string.Empty;

        // Credit : the amount left on credit (0 = the whole balance)
        public decimal CreditAmount { get; set; }

        public List<PricedLine> Lines { get; set; } = new();

        public List<TPayment> Payments { get; set; } = new();

        // The EMI row : deduction, parts and scheme (2026-11-22)
        public SalesInvoiceEmiSchemeDto? Emi { get; set; }

        public decimal TotalQuantity { get; set; }

        public decimal Gross { get; set; }

        public decimal CampaignDiscount { get; set; }

        public decimal MembershipDiscount { get; set; }

        public decimal SpecialDiscount { get; set; }

        public decimal FractionalDiscount { get; set; }

        public decimal InvoiceTotal { get; set; }

        public decimal VatInside { get; set; }

        // SP / AC : the VAT is added on top of the price (switch
        // VAT Included in MRP of the type OFF on the invoice date)
        public bool VatOnTop { get; set; }

        public decimal BaseVat { get; set; }

        public decimal Cost { get; set; }

        public decimal Paid { get; set; }

        public decimal Due { get; set; }

        // MB : registration on the invoice (in InvoiceTotal)
        public RegistrationOnInvoice.Chosen? Registration { get; set; }

        // MB : Membership Fees of the cards picked (in InvoiceTotal)
        public decimal MembershipFeeTotal { get; set; }

        // MB : the booking taken (its advance counts as paid)
        public long? BookingId { get; set; }

        // Every booking taken (BookingId = the first)
        public List<long> BookingIds { get; set; } = new();

        public string BookingNo { get; set; } = string.Empty;

        public decimal BookingAdvance { get; set; }

        // MB : Exchange - the purchase taken (its value counts as
        // paid; SalesInvoiceRepositoryBase.Exchange.cs)
        public long? ExchangePurchaseId { get; set; }

        public string ExchangePurchaseNo { get; set; } = string.Empty;

        public decimal ExchangeAmount { get; set; }

        // The Sales Quotation it is made from
        public long? QuotationId { get; set; }

        public string QuotationNo { get; set; } = string.Empty;

        public List<string> Warnings { get; set; } = new();

        public List<string> Errors { get; set; } = new();
    }


    // How to price
    // MB : a bike (chassis) on a line
    private sealed class BikeUnit
    {
        public long MotorBikeUnitId { get; set; }

        public long ProductId { get; set; }

        public string ChassisNo { get; set; } = string.Empty;

        public string EngineNo { get; set; } = string.Empty;

        public string ColorName { get; set; } = string.Empty;

        public int? ManufactureYear { get; set; }

        public string CkdStatus { get; set; } = "No";

        // Its stock batch (purchase line / opening stock)
        public long StockBatchId { get; set; }
    }


    private sealed class PriceOptions
    {
        // The user has "Give Special Discount"
        public bool CanSpecial { get; set; }

        // The saved date of a draft (an unchanged date is not
        // checked against the date window again)
        public DateOnly? SavedDate { get; set; }

        // Posting now : batches locked (FOR UPDATE) and tracked
        public bool Posting { get; set; }

        public long UserId { get; set; }

        // For the receipt check narration ('' = not numbered yet)
        public string InvoiceNo { get; set; } = string.Empty;

        // Sales Quotations (2026-11-11) : priced like an invoice but
        // the customer may be a prospect (none), no stock is needed
        // (the without-stock price path : card MRP / price index /
        // last batch), MB lines are models with a quantity (no
        // chassis), no payment, payment term or below-cost block
        public bool Quotation { get; set; }
    }


    //===========================================================
    // Helpers
    //===========================================================

    private static decimal Money
    (
        decimal value
    )
    {
        return decimal.Round(value, 2, MidpointRounding.AwayFromZero);
    }


    private static bool IsMoney
    (
        decimal value
    )
    {
        return decimal.Round(value, 2) == value;
    }


    //===========================================================
    // System text, then the text typed on the page after " | "
    // (either alone when the other is empty)
    //===========================================================

    private static string WithTyped
    (
        string system,
        string? typed
    )
    {
        string a =
            (system ?? string.Empty).Trim();

        string b =
            (typed ?? string.Empty).Trim();

        return a.Length == 0
            ? b
            : b.Length == 0
                ? a
                : $"{a} | {b}";
    }

    private static string Limit
    (
        string? value,
        int maxLength
    )
    {
        string text =
            (value ?? string.Empty).Trim();

        return text.Length <= maxLength
            ? text
            : text.Substring(0, maxLength);
    }


    // One line of text (the narration is a single line)
    private static string OneLine
    (
        string? value,
        int maxLength
    )
    {
        string text =
            string.Join(
                " ",
                (value ?? string.Empty)
                    .Split(
                        new[] { ' ', '\t', '\r', '\n' },
                        StringSplitOptions.RemoveEmptyEntries));

        return Limit(text, maxLength);
    }


    private static string DateText
    (
        DateOnly date
    )
    {
        return date.ToString(DateFormat, CultureInfo.InvariantCulture);
    }


    private static string Amount
    (
        decimal value
    )
    {
        return value.ToString("0.00", CultureInfo.InvariantCulture);
    }


    private static string Qty
    (
        decimal value
    )
    {
        return value.ToString("0.##", CultureInfo.InvariantCulture);
    }


    private static bool TryParseDate
    (
        string? text,
        out DateOnly date
    )
    {
        return DateOnly.TryParseExact(
            (text ?? string.Empty).Trim(),
            DateFormat,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out date);
    }


    private static string CustomerTagOf
    (
        string customerType,
        bool isWalkIn
    )
    {
        return isWalkIn
            ? TagWalkIn
            : customerType;
    }


    // Spread an amount over the lines by their base, the last line
    // with a base taking the remainder (or the largest one)
    private static List<decimal> Spread
    (
        decimal total,
        List<decimal> bases,
        bool remainderToLargest
    )
    {
        List<decimal> shares =
            bases.Select(_ => 0m).ToList();

        decimal baseTotal =
            bases.Where(x => x > 0).Sum();

        if (total == 0 || baseTotal <= 0)
        {
            return shares;
        }

        int target =
            remainderToLargest
                ? bases.IndexOf(bases.Max())
                : bases.FindLastIndex(x => x > 0);

        decimal given = 0m;

        for (int i = 0; i < bases.Count; i++)
        {
            if (i == target || bases[i] <= 0)
            {
                continue;
            }

            shares[i] =
                decimal.Round(total * bases[i] / baseTotal, 0, MidpointRounding.AwayFromZero);

            given += shares[i];
        }

        shares[target] =
            total - given;

        return shares;
    }


    //===========================================================
    // Business date (Bangladesh time)
    //===========================================================

    private static readonly TimeZoneInfo BusinessZone =
        FindBusinessZone();


    private static TimeZoneInfo FindBusinessZone()
    {
        foreach (string id in new[] { "Asia/Dhaka", "Bangladesh Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }
        }

        return TimeZoneInfo.Local;
    }


    private static DateOnly BusinessToday()
    {
        return DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                BusinessZone));
    }


    //===========================================================
    // Switches (System Configurations, by code; missing = the
    // default)
    //===========================================================

    private async Task<SwitchSet>
        SwitchesAsync()
    {
        List<string> codes =
            new[]
            {
                Page.SwitchPostOnApproval,
                Page.SwitchAllowCreditSale,
                Page.SwitchEnforceCreditLimit,
                Page.SwitchEditCreditLimit,
                Page.SwitchAllowPriceEdit,
                Page.SwitchAllowDiscount,
                Page.SwitchBlockBelowCost,
                Page.SwitchAllowWithoutStock,
                Page.SwitchBackDated,
                Page.SwitchAllowCancelPosted,
                Page.SwitchPrintAfterPosting,
                Page.SwitchAllowWalkIn,
                Page.SwitchStopSaleOnDue,
                Page.SwitchSellAtBatchMrp,
                Page.SwitchRoundDownWholeTaka,
                Page.SwitchAllowGiftAccessorySale,
                Page.PageType == "MB" ? SwitchCorporateSale : null,
                Page.PageType == "MB" ? SwitchRegistrationOnInvoice : null,
                Page.PageType == "MB" ? SwitchInHouseEmi : null,
                // SP / AC : the page's own switch (2026-12-02)
                Page.PageType == "MB" ? SwitchCreditCardEmi : Page.SwitchCreditCardEmi
            }
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x!)
            .ToList();

        var rows =
            await _context
                .Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => codes.Contains(x.ConfigurationCode) && !x.IsDeleted)
                .Select(x => new { x.ConfigurationCode, x.IsEnabled, x.Value, x.DefaultValue })
                .ToListAsync();

        Dictionary<string, (bool IsOn, string Value)> found =
            rows
                .GroupBy(x => x.ConfigurationCode, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(
                    g => g.Key,
                    g => (g.First().IsEnabled, g.First().Value ?? string.Empty),
                    StringComparer.OrdinalIgnoreCase);

        // Default Value Tk of a switch that is ON (empty = none;
        // 0 is a value : the box shows 0)
        decimal? TkDefault(string? code)
        {
            if (string.IsNullOrWhiteSpace(code) || !found.TryGetValue(code, out var row) || !row.IsOn)
            {
                return null;
            }

            string text =
                rows.First(x => string.Equals(x.ConfigurationCode, code, StringComparison.OrdinalIgnoreCase))
                    .DefaultValue ?? string.Empty;

            return decimal.TryParse(
                       text.Trim(),
                       NumberStyles.Number,
                       CultureInfo.InvariantCulture,
                       out decimal tk)
                   && tk >= 0
                ? decimal.Round(tk, 2, MidpointRounding.AwayFromZero)
                : null;
        }

        // ON / OFF; a switch not on the page or not found = default
        bool On(string? code, bool fallback)
        {
            return !string.IsNullOrWhiteSpace(code) && found.TryGetValue(code, out var row)
                ? row.IsOn
                : (string.IsNullOrWhiteSpace(code) ? false : fallback);
        }

        // Value % of a switch that is ON (empty / unreadable = no limit)
        decimal? Percent(string? code)
        {
            if (string.IsNullOrWhiteSpace(code) || !found.TryGetValue(code, out var row) || !row.IsOn)
            {
                return null;
            }

            return decimal.TryParse(
                       row.Value.Trim(),
                       NumberStyles.Number,
                       CultureInfo.InvariantCulture,
                       out decimal percent)
                   && percent > 0
                ? Math.Min(percent, 100m)
                : null;
        }

        // Value Tk of a switch that is ON (empty / unreadable = no
        // limit)
        decimal? TkLimit(string? code)
        {
            if (string.IsNullOrWhiteSpace(code) || !found.TryGetValue(code, out var row) || !row.IsOn)
            {
                return null;
            }

            return decimal.TryParse(
                       row.Value.Trim(),
                       NumberStyles.Number,
                       CultureInfo.InvariantCulture,
                       out decimal tk)
                   && tk > 0
                ? tk
                : null;
        }

        int? Days(string? code)
        {
            if (string.IsNullOrWhiteSpace(code) || !found.TryGetValue(code, out var row) || !row.IsOn)
            {
                return null;
            }

            return int.TryParse(row.Value.Trim(), out int days) && days > 0
                ? days
                : null;
        }

        bool credit =
            On(Page.SwitchAllowCreditSale, false);

        bool corporate =
            Page.PageType == "MB" && On(SwitchCorporateSale, false);

        return new SwitchSet
        {
            PostOnApproval = On(Page.SwitchPostOnApproval, false),
            AllowCreditSale = credit,
            EnforceCreditLimit = credit && On(Page.SwitchEnforceCreditLimit, true),
            AllowEditCreditLimit = credit && On(Page.SwitchEditCreditLimit, false),
            MaxCreditLimit = credit ? TkLimit(Page.SwitchEditCreditLimit) : null,
            AllowPriceEdit = On(Page.SwitchAllowPriceEdit, false),
            MaxPriceEditPercent = Percent(Page.SwitchAllowPriceEdit),
            AllowDiscount = On(Page.SwitchAllowDiscount, false),
            // Owner 2026-11-29 : MB = Taka limit on the invoice;
            // SP / AC = % limit
            MaxDiscountPercent = Page.PageType == "MB" ? null : Percent(Page.SwitchAllowDiscount),
            MaxDiscountTk = Page.PageType == "MB" ? TkLimit(Page.SwitchAllowDiscount) : null,
            BlockBelowCost = On(Page.SwitchBlockBelowCost, true),
            AllowWithoutStock = On(Page.SwitchAllowWithoutStock, false),
            AllowGiftSale = On(Page.SwitchAllowGiftAccessorySale, false),
            BackDated = On(Page.SwitchBackDated, false),
            AllowCancelPosted = On(Page.SwitchAllowCancelPosted, false),
            CancelWithinDays = Days(Page.SwitchAllowCancelPosted),
            PrintAfterPosting = On(Page.SwitchPrintAfterPosting, true),
            AllowWalkIn = On(Page.SwitchAllowWalkIn, true),
            StopSaleOnDue = On(Page.SwitchStopSaleOnDue, false),
            SellAtBatchMrp = On(Page.SwitchSellAtBatchMrp, true),
            RoundDown = On(Page.SwitchRoundDownWholeTaka, true),
            MaxFractional = TkLimit(Page.SwitchRoundDownWholeTaka),
            DefaultFractional = TkDefault(Page.SwitchRoundDownWholeTaka) is decimal fractionalDefault
                ? Math.Min(fractionalDefault, TkLimit(Page.SwitchRoundDownWholeTaka) ?? fractionalDefault)
                : null,
            AllowCorporate = corporate,
            // (never with Registration Management off for this company)
            AllowRegistration = Page.PageType == "MB" && On(SwitchRegistrationOnInvoice, true)
                                && AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(AppCore.Application.Platform.Tenancy.ModuleKeys.Registration),
            // (the defaults are the seeded ones : Credit Card EMI on,
            // In-House EMI off)
            // SP / AC (owner 2026-12-02) : the page's own switch,
            // OFF until it is turned on
            AllowCreditCardEmi = (Page.PageType == "MB"
                                     ? On(SwitchCreditCardEmi, true)
                                     : On(Page.SwitchCreditCardEmi, false))
                                 && AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(AppCore.Application.Platform.Tenancy.ModuleKeys.Emi),
            // (2026-11-28) In-House EMI : only with the full EMI module
            // (Basic = Credit Card EMI only; Read-only = nothing new)
            AllowInHouseEmi = Page.PageType == "MB" && On(SwitchInHouseEmi, false)
                              && AppCore.Application.Platform.Tenancy.ModuleSwitch.IsFullWorking(AppCore.Application.Platform.Tenancy.ModuleKeys.Emi),
            // No date window any more (kept empty for the page)
            CorporateFrom = null,
            CorporateUntil = null
        };
    }


    private static SalesInvoiceSwitchesDto ToSwitchesDto
    (
        SwitchSet x
    )
    {
        return new SalesInvoiceSwitchesDto
        {
            PostOnApproval = x.PostOnApproval,
            AllowCreditSale = x.AllowCreditSale,
            EnforceCreditLimit = x.EnforceCreditLimit,
            AllowEditCreditLimit = x.AllowEditCreditLimit,
            MaxCreditLimit = x.AllowEditCreditLimit ? x.MaxCreditLimit : null,
            AllowPriceEdit = x.AllowPriceEdit,
            MaxPriceEditPercent = x.MaxPriceEditPercent,
            AllowDiscount = x.AllowDiscount,
            MaxDiscountPercent = x.MaxDiscountPercent,
            MaxDiscountTk = x.AllowDiscount ? x.MaxDiscountTk : null,
            BlockSaleBelowCost = x.BlockBelowCost,
            AllowSaleWithoutStock = x.AllowWithoutStock,
            AllowGiftAccessorySale = x.AllowGiftSale,
            BackDatedSales = x.BackDated,
            AllowCancelPosted = x.AllowCancelPosted,
            CancelWithinDays = x.CancelWithinDays,
            PrintAfterPosting = x.PrintAfterPosting,
            AllowWalkInCustomers = x.AllowWalkIn,
            StopSaleOnDue = x.StopSaleOnDue,
            SellAtBatchMrp = x.SellAtBatchMrp,
            AllowFractionalDiscount = x.RoundDown,
            MaxFractionalDiscount = x.RoundDown ? x.MaxFractional : null,
            DefaultFractionalDiscount = x.RoundDown ? x.DefaultFractional : null,
            AllowCorporateSale = x.AllowCorporate,
            CorporateSaleFrom = x.CorporateFrom.HasValue ? DateText(x.CorporateFrom.Value) : string.Empty,
            CorporateSaleUntil = x.CorporateUntil.HasValue ? DateText(x.CorporateUntil.Value) : string.Empty,
            AllowRegistration = x.AllowRegistration,
            AllowCreditCardEmi = x.AllowCreditCardEmi,
            AllowInHouseEmi = x.AllowInHouseEmi
        };
    }


    //===========================================================
    // Products of the page (SP : Spare Parts; Spare Parts or
    // Lubricants from the category)
    //===========================================================

    private void RequireWiredPage()
    {
        if (Page.PageType != "SP" && Page.PageType != "AC" && Page.PageType != "MB")
        {
            throw new InvalidOperationException(
                $"{Page.Title} is not built yet.");
        }
    }


    private async Task<Dictionary<long, ProductInfo>>
        ProductsAsync
        (
            List<long> ids
        )
    {
        RequireWiredPage();

        var parts =
            await ProductRows()
                .Where(x => ids.Contains(x.ProductId) && !x.IsDeleted)
                .ToListAsync();

        Dictionary<long, string> categoryTypes =
            await CategoryTypesAsync(
                parts.Select(x => x.ProductCategoryId).Distinct().ToList());

        return parts.ToDictionary
        (
            x => x.ProductId,
            x => new ProductInfo
            {
                ProductId = x.ProductId,
                ProductCode = x.ProductCode,
                PartNumber = x.PartNumber ?? string.Empty,
                PartName = x.PartName ?? string.Empty,
                ProductName = Page.PageType == "MB"
                    ? x.PartName
                    : $"{x.PartNumber} - {x.PartName}",
                ProductType = Page.PageType == "AC"
                    ? TypeAccessories
                    : Page.PageType == "MB"
                        ? TypeMotorBikes
                        : TypeOf(categoryTypes, x.ProductCategoryId),
                Unit = x.Unit ?? string.Empty,
                ProductCategoryId = x.ProductCategoryId,
                ProductSubCategoryId = x.ProductSubCategoryId,
                ImagePath = x.ImagePath ?? string.Empty,
                InventoryLedgerCode = (x.InventoryLedgerCode ?? string.Empty).Trim(),
                CogsLedgerCode = (x.CogsLedgerCode ?? string.Empty).Trim(),
                SalesLedgerCode = (x.SalesLedgerCode ?? string.Empty).Trim(),
                IsActive = x.IsActive,
                GiftUse = GiftUseOf(x.AccessoryUse)
            }
        );
    }


    // "Additional Accessories" / "Promotional Accessories" of an
    // accessory kept to give with bikes; '' = for sale
    private static string GiftUseOf
    (
        string? use
    )
    {
        string text =
            (use ?? string.Empty).Trim();

        return text.Equals(AppCore.Infrastructure.Repositories.Settings.ProductSettings.AccessoryUses.Additional, StringComparison.OrdinalIgnoreCase)
               ||
               text.Equals(AppCore.Infrastructure.Repositories.Settings.ProductSettings.AccessoryUses.Promotional, StringComparison.OrdinalIgnoreCase)
            ? text
            : string.Empty;
    }


    //===========================================================
    // The page's product table as one shape : SP = Spare Parts
    // (Spare Parts / Lubricants), AC = Accessories. Every product
    // query of the engine starts here.
    //===========================================================

    private sealed class ProductRow
    {
        public long ProductId { get; set; }

        public string ProductCode { get; set; } = string.Empty;

        public string PartNumber { get; set; } = string.Empty;

        public string PartName { get; set; } = string.Empty;

        public string Unit { get; set; } = string.Empty;

        public long ProductCategoryId { get; set; }

        public long ProductSubCategoryId { get; set; }

        // Product Shelf card image ('' = icon)
        public string ImagePath { get; set; } = string.Empty;

        public string InventoryLedgerCode { get; set; } = string.Empty;

        public string CogsLedgerCode { get; set; } = string.Empty;

        public string SalesLedgerCode { get; set; } = string.Empty;

        public bool IsActive { get; set; }

        public bool IsDeleted { get; set; }

        // AC : the accessory's use ('' on the other pages)
        public string AccessoryUse { get; set; } = string.Empty;
    }


    private IQueryable<ProductRow> ProductRows()
    {
        // MB : Motor Bikes (model + colour; a bike is one piece)
        if (Page.PageType == "MB")
        {
            return _context
                .Set<MotorBikesEntity>()
                .AsNoTracking()
                .Select
                (
                    x =>
                        new ProductRow
                        {
                            ProductId = x.MotorBikeId,
                            ProductCode = x.ProductCode,
                            PartNumber = string.Empty,
                            PartName = x.ProductName,
                            Unit = "Pcs",
                            ProductCategoryId = x.ProductCategoryId,
                            ProductSubCategoryId = x.ProductSubCategoryId,
                            ImagePath = x.ImagePath ?? string.Empty,
                            InventoryLedgerCode = x.InventoryLedgerCode,
                            CogsLedgerCode = x.CogsLedgerCode,
                            SalesLedgerCode = x.SalesLedgerCode,
                            IsActive = x.IsActive,
                            IsDeleted = x.IsDeleted
                        }
                );
        }

        if (Page.PageType == "AC")
        {
            return _context
                .Set<AccessoriesEntity>()
                .AsNoTracking()
                .Select
                (
                    x =>
                        new ProductRow
                        {
                            ProductId = x.AccessoryId,
                            ProductCode = x.ProductCode,
                            PartNumber = x.PartNumber,
                            PartName = x.AccessoryName,
                            Unit = x.Unit,
                            ProductCategoryId = x.ProductCategoryId,
                            ProductSubCategoryId = x.ProductSubCategoryId,
                            // Optional image ('' = icon on the shelf)
                            ImagePath = x.ImagePath ?? string.Empty,
                            InventoryLedgerCode = x.InventoryLedgerCode,
                            CogsLedgerCode = x.CogsLedgerCode,
                            SalesLedgerCode = x.SalesLedgerCode,
                            IsActive = x.IsActive,
                            IsDeleted = x.IsDeleted,
                            AccessoryUse = x.AccessoryUse ?? string.Empty
                        }
                );
        }

        return _context
            .Set<SparePartsEntity>()
            .AsNoTracking()
            .Select
            (
                x =>
                    new ProductRow
                    {
                        ProductId = x.SparePartId,
                        ProductCode = x.ProductCode,
                        PartNumber = x.PartNumber,
                        PartName = x.PartName,
                        Unit = x.Unit,
                        ProductCategoryId = x.ProductCategoryId,
                        ProductSubCategoryId = x.ProductSubCategoryId,
                        ImagePath = x.ImagePath ?? string.Empty,
                        InventoryLedgerCode = x.InventoryLedgerCode,
                        CogsLedgerCode = x.CogsLedgerCode,
                        SalesLedgerCode = x.SalesLedgerCode,
                        IsActive = x.IsActive,
                        IsDeleted = x.IsDeleted
                    }
            );
    }


    //===========================================================
    // Sales Invoices - MB : bikes (chassis)
    //===========================================================

    // A bike on another open (draft / approved) invoice
    private sealed class OpenBikeRow
    {
        public long MotorBikeUnitId { get; set; }

        public long SalesInvoiceId { get; set; }

        public string InvoiceNo { get; set; } = string.Empty;
    }


    private async Task<List<OpenBikeRow>>
        OpenBikesAsync
        (
            List<long> unitIds
        )
    {
        if (unitIds.Count == 0)
        {
            return new List<OpenBikeRow>();
        }

        return await _context.Database
            .SqlQueryRaw<OpenBikeRow>(
                "SELECT l.\"MotorBikeUnitId\" AS \"MotorBikeUnitId\", h.\"SalesInvoiceId\" AS \"SalesInvoiceId\", h.\"InvoiceNo\" AS \"InvoiceNo\" " +
                "FROM \"SalesInvoicesMbLines\" l JOIN \"SalesInvoicesMb\" h ON h.\"SalesInvoiceId\" = l.\"SalesInvoiceId\" " +
                "WHERE h.\"IsDeleted\" = false AND h.\"Status\" IN ('Draft', 'Approved') AND l.\"MotorBikeUnitId\" = ANY({0})",
                unitIds.ToArray())
            .ToListAsync();
    }


    // Each bike's stock batch : its purchase line, or its opening
    // stock (same product)
    private async Task<Dictionary<long, long>>
        BatchesOfBikesAsync
        (
            List<MotorBikeUnitsEntity> units
        )
    {
        List<long> lineIds =
            units
                .Where(x => x.PurchaseId > 0 && x.PurchaseLineId > 0)
                .Select(x => x.PurchaseLineId)
                .Distinct()
                .ToList();

        List<long> openingIds =
            units
                .Where(x => x.OpeningStockId.HasValue)
                .Select(x => x.OpeningStockId!.Value)
                .Distinct()
                .ToList();

        var batches =
            await _context
                .Set<StockBatchesEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.ProductType == "MB"
                        &&
                        x.Status != BatchCancelled
                        &&
                        (
                            (x.SourceType == "Purchase" && lineIds.Contains(x.SourceLineId))
                            ||
                            (x.SourceType == "Opening" && openingIds.Contains(x.SourceId))
                        )
                )
                .Select(x => new { x.StockBatchId, x.SourceType, x.SourceId, x.SourceLineId, x.ProductId })
                .ToListAsync();

        Dictionary<long, long> result =
            new();

        foreach (MotorBikeUnitsEntity unit in units)
        {
            var batch =
                unit.OpeningStockId.HasValue
                    ? batches
                        .Where(x => x.SourceType == "Opening" && x.SourceId == unit.OpeningStockId.Value && x.ProductId == unit.ProductId)
                        .OrderBy(x => x.StockBatchId)
                        .FirstOrDefault()
                    : batches
                        .FirstOrDefault(x => x.SourceType == "Purchase" && x.SourceLineId == unit.PurchaseLineId);

            if (batch != null)
            {
                result[unit.MotorBikeUnitId] = batch.StockBatchId;
            }
        }

        return result;
    }


    private async Task<Dictionary<long, string>>
        BikeColorsAsync
        (
            List<long> productIds
        )
    {
        return await
        (
            from b in _context.Set<MotorBikesEntity>().AsNoTracking()
            where productIds.Contains(b.MotorBikeId)
            join c in _context.Set<ColorManagementEntity>().AsNoTracking()
                on b.ColorManagementId equals c.ColorManagementId into colors
            from c in colors.DefaultIfEmpty()
            select new { b.MotorBikeId, ColorName = c != null ? c.ColorName : string.Empty }
        )
        .ToDictionaryAsync(x => x.MotorBikeId, x => x.ColorName ?? string.Empty);
    }


    // The lines' bikes : in stock in the warehouse, not on another
    // open invoice (the reasons go to the errors)
    private async Task<Dictionary<long, BikeUnit>>
        BikeUnitsForLinesAsync
        (
            List<CreateSalesInvoiceLineDto> input,
            long warehouseId,
            long branchId,
            string invoiceNo,
            List<string> errors
        )
    {
        List<long> ids =
            input
                .Select(x => x.MotorBikeUnitId ?? 0)
                .Where(x => x > 0)
                .Distinct()
                .ToList();

        Dictionary<long, BikeUnit> result =
            new();

        if (ids.Count == 0)
        {
            return result;
        }

        List<MotorBikeUnitsEntity> units =
            await _context
                .Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.MotorBikeUnitId) && !x.IsDeleted)
                .ToListAsync();

        List<OpenBikeRow> open =
            (await OpenBikesAsync(ids))
                .Where(x => !string.Equals(x.InvoiceNo, invoiceNo, StringComparison.OrdinalIgnoreCase) || invoiceNo.Length == 0)
                .ToList();

        Dictionary<long, long> batches =
            await BatchesOfBikesAsync(units);

        Dictionary<long, string> colors =
            await BikeColorsAsync(units.Select(x => x.ProductId).Distinct().ToList());

        foreach (long id in ids)
        {
            MotorBikeUnitsEntity? unit =
                units.FirstOrDefault(x => x.MotorBikeUnitId == id);

            if (unit == null)
            {
                errors.Add("A chassis on the invoice was not found. Pick it again.");

                continue;
            }

            if (unit.Status != UnitInStock)
            {
                errors.Add($"Chassis {unit.ChassisNo} is {unit.Status}, not in stock.");

                continue;
            }

            if ((unit.WarehouseId ?? warehouseId) != warehouseId || unit.BranchId != branchId)
            {
                errors.Add($"Chassis {unit.ChassisNo} is not in this warehouse.");

                continue;
            }

            OpenBikeRow? other =
                open.FirstOrDefault(x => x.MotorBikeUnitId == id);

            if (other != null)
            {
                errors.Add($"Chassis {unit.ChassisNo} is on invoice {other.InvoiceNo} (draft / approved).");

                continue;
            }

            if (!batches.TryGetValue(id, out long batchId))
            {
                errors.Add($"Chassis {unit.ChassisNo} has no stock batch (purchase / opening stock).");

                continue;
            }

            result[id] =
                new BikeUnit
                {
                    MotorBikeUnitId = unit.MotorBikeUnitId,
                    ProductId = unit.ProductId,
                    ChassisNo = unit.ChassisNo,
                    EngineNo = unit.EngineNo,
                    ColorName = colors.GetValueOrDefault(unit.ProductId, string.Empty),
                    ManufactureYear = unit.ManufactureYear,
                    CkdStatus = unit.CkdStatus == "Yes" ? "Yes" : "No",
                    StockBatchId = batchId
                };
        }

        return result;
    }


    // The picker : bikes in stock in the warehouse, oldest first
    //===========================================================
    // MB : electric bikes (the model's Bike Type "Electric ..." or
    // its specification Fuel Type Electric) : they carry a motor
    // number, not an engine number
    //===========================================================

    private async Task<HashSet<long>>
        ElectricBikesAsync
        (
            IEnumerable<long> productIds
        )
    {
        List<long> ids =
            productIds.Where(x => x > 0).Distinct().ToList();

        if (ids.Count == 0)
        {
            return new HashSet<long>();
        }

        var rows =
            await
            (
                from b in _context.Set<MotorBikesEntity>().AsNoTracking()
                where ids.Contains(b.MotorBikeId)
                join s in _context.Set<ProductSubCategoryEntity>().AsNoTracking()
                    on b.ProductSubCategoryId equals s.ProductSubCategoryId
                join m in _context.Set<AppCore.Domain.Entities.Settings.ProductSettings.BikeModels>().AsNoTracking()
                    on s.BikeModelId equals (long?)m.BikeModelId
                select new
                {
                    b.MotorBikeId,
                    m.BikeModelId,
                    m.BikeType
                }
            )
            .ToListAsync();

        List<long> modelIds =
            rows.Select(x => x.BikeModelId).Distinct().ToList();

        HashSet<long> electricModels =
            (
                await _context
                    .Set<AppCore.Domain.Entities.Settings.ProductSettings.MotorBikeSpecifications>()
                    .AsNoTracking()
                    .Where(x => modelIds.Contains(x.BikeModelId) && !x.IsDeleted && x.FuelType == "Electric")
                    .Select(x => x.BikeModelId)
                    .ToListAsync()
            )
            .ToHashSet();

        return rows
            .Where
            (
                x =>
                    (x.BikeType ?? string.Empty).StartsWith("Electric", StringComparison.OrdinalIgnoreCase)
                    ||
                    electricModels.Contains(x.BikeModelId)
            )
            .Select(x => x.MotorBikeId)
            .ToHashSet();
    }


    //===========================================================
    // MB : the bike's warranty = Warranty Management › Warranty
    // Configuration : the policy of the bike's brand in force on
    // the date (a policy of its model wins over the brand one),
    // its whole-bike period / km and the part coverages
    //===========================================================

    public async Task<SalesInvoiceWarrantyDto?>
        GetBikeWarrantyAsync
        (
            long productId,
            DateOnly? date
        )
    {
        if (Page.PageType != "MB" || productId <= 0)
        {
            return null;
        }

        // Warranty Management off for this company : no warranty
        // is shown on the invoice
        if (AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOff(
                AppCore.Application.Platform.Tenancy.ModuleKeys.Warranty))
        {
            return null;
        }

        DateOnly day =
            date ?? BusinessToday();

        var bike =
            await
            (
                from b in _context.Set<MotorBikesEntity>().AsNoTracking()
                join c in _context.Set<ProductCategoryEntity>().AsNoTracking()
                    on b.ProductCategoryId equals c.ProductCategoryId
                join s in _context.Set<ProductSubCategoryEntity>().AsNoTracking()
                    on b.ProductSubCategoryId equals s.ProductSubCategoryId into subs
                from s in subs.DefaultIfEmpty()
                where b.MotorBikeId == productId
                select new
                {
                    c.BrandManagementId,
                    BikeModelId = s != null ? s.BikeModelId : null
                }
            )
            .FirstOrDefaultAsync();

        long? modelId =
            bike?.BikeModelId;

        long? brandId =
            bike?.BrandManagementId;

        // The model's brand when the category has none
        if (modelId.HasValue && !brandId.HasValue)
        {
            brandId =
                await _context
                    .Set<AppCore.Domain.Entities.Settings.ProductSettings.BikeModels>()
                    .AsNoTracking()
                    .Where(x => x.BikeModelId == modelId.Value)
                    .Select(x => (long?)x.BrandManagementId)
                    .FirstOrDefaultAsync();
        }

        if (!brandId.HasValue)
        {
            return null;
        }

        long brand =
            brandId.Value;

        var policy =
            await _context
                .Set<AppCore.Domain.Entities.WarrantyManagement.WarrantyControl.WarrantyPolicies>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.BrandManagementId == brand
                        && !x.IsDeleted
                        && x.IsActive
                        && x.EffectiveFrom <= day
                        && (x.EffectiveTo == null || x.EffectiveTo >= day)
                        && (x.BikeModelId == null || x.BikeModelId == modelId)
                )
                .OrderByDescending(x => x.BikeModelId != null)
                .ThenByDescending(x => x.EffectiveFrom)
                .FirstOrDefaultAsync();

        if (policy == null)
        {
            return null;
        }

        string brandName =
            await _context
                .Set<AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement>()
                .AsNoTracking()
                .Where(x => x.BrandManagementId == brand)
                .Select(x => x.BrandName)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        long policyId =
            policy.WarrantyPolicyId;

        List<SalesInvoiceWarrantyPartDto> parts =
            await
            (
                from c in _context.Set<AppCore.Domain.Entities.WarrantyManagement.WarrantyControl.WarrantyCoverages>().AsNoTracking()
                join p in _context.Set<AppCore.Domain.Entities.WarrantyManagement.WarrantyControl.WarrantyParts>().AsNoTracking()
                    on c.WarrantyPartId equals p.WarrantyPartId
                where c.WarrantyPolicyId == policyId && !c.IsDeleted && c.IsActive
                orderby p.DisplayOrder, p.Name
                select new SalesInvoiceWarrantyPartDto
                {
                    PartName = p.Name,
                    PeriodValue = c.PeriodValue,
                    PeriodUnit = c.PeriodUnit,
                    KmLimit = c.KmLimit,
                    Notes = c.Notes
                }
            )
            .ToListAsync();

        return new SalesInvoiceWarrantyDto
        {
            ProductId = productId,
            BrandName = brandName,
            PolicyCode = policy.Code,
            PolicyName = policy.Name,
            ModelPolicy = policy.BikeModelId.HasValue,
            EffectiveFrom = DateText(policy.EffectiveFrom),
            EffectiveTo = policy.EffectiveTo.HasValue ? DateText(policy.EffectiveTo.Value) : string.Empty,
            PeriodValue = policy.PeriodValue,
            PeriodUnit = policy.PeriodUnit,
            KmLimit = policy.KmLimit,
            Terms = policy.Terms,
            Exclusions = policy.Exclusions,
            Parts = parts
        };
    }


    //===========================================================
    // MB : the free accessories that go with the bikes (owner
    // 2026-11-30 : seen on the invoice before it is saved)
    //===========================================================

    public async Task<List<SalesInvoiceBikeGiftDto>>
        GetBikeGiftsAsync
        (
            long warehouseId,
            string? productIds,
            string? date,
            long invoiceId
        )
    {
        if (Page.PageType != "MB" || warehouseId <= 0)
        {
            return new List<SalesInvoiceBikeGiftDto>();
        }

        long branchId =
            await _context
                .Set<WarehousesEntity>()
                .AsNoTracking()
                .Where(x => x.WarehouseId == warehouseId)
                .Select(x => x.BranchId)
                .FirstOrDefaultAsync();

        if (!TryParseDate(date ?? string.Empty, out DateOnly day))
        {
            day = DateOnly.FromDateTime(DateTime.Now);
        }

        List<long> ids =
            (productIds ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(x => long.TryParse(x, out long id) ? id : 0)
                .Where(x => x > 0)
                .Distinct()
                .Take(200)
                .ToList();

        return await AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.PreviewAsync(_context, branchId, ids, day, invoiceId);
    }


    public async Task<List<SalesInvoiceBikeUnitDto>>
        GetBikeUnitsAsync
        (
            long warehouseId,
            long invoiceId
        )
    {
        if (Page.PageType != "MB" || warehouseId <= 0)
        {
            return new List<SalesInvoiceBikeUnitDto>();
        }

        // A bike received on the purchase (switch 0045) before
        // 2026-11-09 has no warehouse : it is in its branch
        long branchId =
            await _context
                .Set<WarehousesEntity>()
                .AsNoTracking()
                .Where(x => x.WarehouseId == warehouseId)
                .Select(x => x.BranchId)
                .FirstOrDefaultAsync();

        List<MotorBikeUnitsEntity> units =
            await _context
                .Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.Status == UnitInStock
                        &&
                        (
                            x.WarehouseId == warehouseId
                            ||
                            (x.WarehouseId == null && x.BranchId == branchId)
                        )
                )
                .OrderBy(x => x.StockInDate)
                .ThenBy(x => x.MotorBikeUnitId)
                .ToListAsync();

        if (units.Count == 0)
        {
            return new List<SalesInvoiceBikeUnitDto>();
        }

        List<long> productIds =
            units.Select(x => x.ProductId).Distinct().ToList();

        var products =
            await
            (
                from b in _context.Set<MotorBikesEntity>().AsNoTracking()
                where productIds.Contains(b.MotorBikeId) && !b.IsDeleted
                join s in _context.Set<ProductSubCategoryEntity>().AsNoTracking()
                    on b.ProductSubCategoryId equals s.ProductSubCategoryId into subs
                from s in subs.DefaultIfEmpty()
                join c in _context.Set<ColorManagementEntity>().AsNoTracking()
                    on b.ColorManagementId equals c.ColorManagementId into colors
                from c in colors.DefaultIfEmpty()
                select new
                {
                    b.MotorBikeId,
                    b.ProductCode,
                    b.ProductName,
                    b.ProductSubCategoryId,
                    b.IsActive,
                    b.ImagePath,
                    ModelName = s != null ? s.SubCategoryName : string.Empty,
                    ColorName = c != null ? c.ColorName : string.Empty
                }
            )
            .ToDictionaryAsync(x => x.MotorBikeId);

        // The selling MRP : the price card's on the invoice date (a
        // new invoice : today) - Product Pricing - Motor Bikes
        DateOnly priceDate =
            invoiceId > 0
                ? await InvoiceDateAsync(invoiceId) ?? BusinessToday()
                : BusinessToday();

        Dictionary<long, decimal> cardMrps =
            await CardMrpsAsync(priceDate, units.Select(x => x.ProductId).Distinct().ToList())
            ?? new Dictionary<long, decimal>();

        // Electric bikes : a motor number, not an engine number
        HashSet<long> electricIds =
            await ElectricBikesAsync(units.Select(x => x.ProductId));

        // Bikes on another open invoice (one lookup per bike, not a
        // scan of the list per bike)
        Dictionary<long, string> open =
            (await OpenBikesAsync(units.Select(x => x.MotorBikeUnitId).ToList()))
                .Where(x => x.SalesInvoiceId != invoiceId)
                .GroupBy(x => x.MotorBikeUnitId)
                .ToDictionary(g => g.Key, g => g.First().InvoiceNo);

        return units
            .Where(x => products.TryGetValue(x.ProductId, out var p) && p.IsActive)
            .Select
            (
                x =>
                {
                    var p =
                        products[x.ProductId];

                    decimal mrp =
                        cardMrps.GetValueOrDefault(x.ProductId);

                    return new SalesInvoiceBikeUnitDto
                    {
                        MotorBikeUnitId = x.MotorBikeUnitId,
                        ProductId = x.ProductId,
                        ProductCode = p.ProductCode,
                        ProductName = p.ProductName,
                        ProductSubCategoryId = p.ProductSubCategoryId,
                        ModelName = p.ModelName ?? string.Empty,
                        ColorName = p.ColorName ?? string.Empty,
                        ChassisNo = x.ChassisNo,
                        EngineNo = x.EngineNo,
                        IsElectric = electricIds.Contains(x.ProductId),
                        KeyNo = x.KeyNo ?? string.Empty,
                        BatteryNo = x.BatteryNo ?? string.Empty,
                        ManufactureYear = x.ManufactureYear,
                        CkdStatus = x.CkdStatus == "Yes" ? "Yes" : "No",
                        StockInDate = x.StockInDate.HasValue ? DateText(x.StockInDate.Value) : string.Empty,
                        Mrp = mrp,
                        OnInvoiceNo = open.GetValueOrDefault(x.MotorBikeUnitId) ?? string.Empty,
                        ImagePath = p.ImagePath ?? string.Empty
                    };
                }
            )
            .ToList();
    }


    // Enquiry Driven Customer Setup (owner 2026-12-03) : MB only
    public async Task<SalesInvoiceEnquiryLinkDto>
        GetEnquiryLinkAsync
        (
            long invoiceId
        )
    {
        return Page.PageType == "MB"
            ? await AppCore.Infrastructure.Platform.Sales.EnquirySaleLink.ForFormAsync(_context, invoiceId)
            : new SalesInvoiceEnquiryLinkDto();
    }


    // Sales Invoices - MB : the service schedule of each bike sold
    // on the invoice (owner 2026-12-05 : printed with the invoice).
    // Made on Post from the brand's Service Policy; a stopped bike
    // (cancelled / returned) is left out.
    public async Task<List<SalesInvoiceServiceScheduleDto>>
        GetServiceSchedulesAsync
        (
            long invoiceId
        )
    {
        if (Page.PageType != "MB" || invoiceId <= 0)
        {
            return new List<SalesInvoiceServiceScheduleDto>();
        }

        var vehicles =
            await _context
                .Set<AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles.ServiceVehicles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                         && x.IsActive
                         && x.SaleDocType == AppCore.Infrastructure.Platform.Sales.ServiceVehicleSaleWriter.SaleDocType
                         && x.SaleDocId == invoiceId)
                .OrderBy(x => x.ServiceVehicleId)
                .ToListAsync();

        if (vehicles.Count == 0)
        {
            return new List<SalesInvoiceServiceScheduleDto>();
        }

        List<long> vehicleIds =
            vehicles.Select(x => x.ServiceVehicleId).ToList();

        var rows =
            await _context
                .Set<AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles.ServiceVehicleSchedules>()
                .AsNoTracking()
                .Where(x => vehicleIds.Contains(x.ServiceVehicleId))
                .OrderBy(x => x.SequenceNo)
                .ToListAsync();

        return vehicles
            .Select(v => new SalesInvoiceServiceScheduleDto
            {
                ChassisNo = v.ChassisNo,
                EngineNo = v.EngineNo,
                ModelName = v.ModelName,
                BrandName = v.BrandName,
                ColorName = v.ColorName,
                PolicyCode = v.PolicyCode,
                SaleDate = v.SaleDate,
                Rows =
                    rows
                        .Where(r => r.ServiceVehicleId == v.ServiceVehicleId)
                        .Select(r => new SalesInvoiceServiceScheduleRowDto
                        {
                            SequenceNo = r.SequenceNo,
                            ServiceName = r.ServiceName,
                            ServiceType = r.ServiceType,
                            DueDate = r.DueDate,
                            LastDate = r.LastDate,
                            GraceDays = r.GraceDays,
                            Status = r.Status
                        })
                        .ToList()
            })
            .Where(x => x.Rows.Count > 0)
            .ToList();
    }


    // Membership Card On Bike Sale (switch CFG-MOD-008-0122, owner
    // 2026-12-04) : MB only
    public async Task<SalesInvoiceMembershipCardsDto>
        GetMembershipCardsAsync()
    {
        return Page.PageType == "MB"
            ? await AppCore.Infrastructure.Platform.Sales.MembershipSaleLink.ForFormAsync(_context)
            : new SalesInvoiceMembershipCardsDto();
    }


    // Sales Invoices - MB : the memberships given with the bikes of
    // the invoice (owner 2026-12-07 : their certificate prints from
    // the invoice's Print). A cancelled one is left out.
    public async Task<List<string>>
        GetMembershipIdsAsync
        (
            long invoiceId
        )
    {
        if (Page.PageType != "MB" || invoiceId <= 0)
        {
            return new List<string>();
        }

        return
            (
                await _context
                    .Set<MembershipStatusEntity>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted
                             && x.SalesInvoiceId == invoiceId
                             && x.Status != "Cancelled")
                    .OrderBy(x => x.SalesInvoiceLineId)
                    .ThenBy(x => x.MembershipId)
                    .Select(x => x.PublicId)
                    .ToListAsync()
            )
            .Select(x => x.ToString())
            .ToList();
    }


    // Every active bike (model and colour) with today's price card
    // MRP : the Motor Bike Shelf shows the ones with no stock as
    // "Out of stock" (owner 2026-12-02)
    public async Task<List<SalesInvoiceBikeModelDto>>
        GetBikeModelsAsync()
    {
        if (Page.PageType != "MB")
        {
            return new List<SalesInvoiceBikeModelDto>();
        }

        List<SalesInvoiceBikeModelDto> models =
            await
            (
                from b in _context.Set<MotorBikesEntity>().AsNoTracking()
                where !b.IsDeleted && b.IsActive
                join s in _context.Set<ProductSubCategoryEntity>().AsNoTracking()
                    on b.ProductSubCategoryId equals s.ProductSubCategoryId into subs
                from s in subs.DefaultIfEmpty()
                join c in _context.Set<ColorManagementEntity>().AsNoTracking()
                    on b.ColorManagementId equals c.ColorManagementId into colors
                from c in colors.DefaultIfEmpty()
                orderby b.ProductName
                select new SalesInvoiceBikeModelDto
                {
                    ProductId = b.MotorBikeId,
                    ProductCode = b.ProductCode,
                    ProductName = b.ProductName,
                    ProductSubCategoryId = b.ProductSubCategoryId,
                    ModelName = s != null ? s.SubCategoryName : string.Empty,
                    ColorName = c != null ? c.ColorName : string.Empty,
                    ImagePath = b.ImagePath ?? string.Empty
                }
            )
            .ToListAsync();

        if (models.Count == 0)
        {
            return models;
        }

        Dictionary<long, decimal> mrps =
            await CardMrpsAsync(BusinessToday(), models.Select(x => x.ProductId).ToList())
            ?? new Dictionary<long, decimal>();

        foreach (SalesInvoiceBikeModelDto model in models)
        {
            model.Mrp =
                mrps.GetValueOrDefault(model.ProductId);
        }

        return models;
    }


    private async Task<bool>
        SwitchOnAsync
        (
            string code,
            bool fallback
        )
    {
        var row =
            await _context
                .Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => x.ConfigurationCode == code && !x.IsDeleted)
                .Select(x => new { x.IsEnabled })
                .FirstOrDefaultAsync();

        return row?.IsEnabled ?? fallback;
    }


    // Post : the bikes are sold; Delivery on Sale ON = handed over
    // now, OFF = Pending (Bike Deliveries)
    private async Task
        BikesSoldAsync
        (
            THeader entity,
            List<TLine> lines,
            long userId,
            DateTime now
        )
    {
        List<IMotorBikeSaleLine> bikeLines =
            lines
                .OfType<IMotorBikeSaleLine>()
                .Where(x => (x.MotorBikeUnitId ?? 0) > 0)
                .ToList();

        if (bikeLines.Count == 0)
        {
            return;
        }

        List<long> ids =
            bikeLines.Select(x => x.MotorBikeUnitId!.Value).ToList();

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"MotorBikeUnits\" WHERE \"MotorBikeUnitId\" = ANY({0}) FOR UPDATE",
            ids.ToArray());

        List<MotorBikeUnitsEntity> units =
            await _context
                .Set<MotorBikeUnitsEntity>()
                .Where(x => ids.Contains(x.MotorBikeUnitId) && !x.IsDeleted)
                .ToListAsync();

        // Delivery on Sale works only while "Delivery without PDI"
        // is ON (otherwise the PDI sheet is filled on Bike
        // Deliveries)
        bool deliver =
            await SwitchOnAsync(SwitchDeliveryOnSale, false)
            &&
            await SwitchOnAsync(SwitchDeliveryWithoutPdi, false);

        _onSaleLines.Clear();

        if (deliver)
        {
            _onSaleLines.AddRange(
                lines.Where(x => x is IMotorBikeSaleLine b && (b.MotorBikeUnitId ?? 0) > 0));
        }

        foreach (IMotorBikeSaleLine line in bikeLines)
        {
            MotorBikeUnitsEntity unit =
                units.FirstOrDefault(x => x.MotorBikeUnitId == line.MotorBikeUnitId)
                ??
                throw new InvalidOperationException(
                    $"Chassis {line.ChassisNo} was not found.");

            if (unit.Status != UnitInStock)
            {
                throw new InvalidOperationException(
                    $"Chassis {unit.ChassisNo} is {unit.Status}, not in stock : it cannot be sold.");
            }

            // Delivery on Sale : a bike that gave a part to another
            // bike is not handed over while the part is missing
            // (Sales Warranty, owner 2026-12-31). Sold without the
            // delivery it is not stopped here.
            if (deliver)
            {
                await AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty.WarrantyPartMissing
                    .RequireCompleteAsync(_context, unit.MotorBikeUnitId, unit.ChassisNo);
            }

            unit.Status = UnitSold;
            unit.ModifiedBy = userId;
            unit.ModifiedDate = now;

            line.DeliveryStatus =
                deliver
                    ? DeliveryDelivered
                    : DeliveryPending;

            line.DeliveredDate =
                deliver
                    ? entity.InvoiceDate
                    : null;
        }
    }


    // Cancel of a posted invoice : the bikes back in stock
    private async Task
        BikesBackAsync
        (
            THeader entity,
            long userId,
            DateTime now
        )
    {
        List<TLine> lines =
            await _context
                .Set<TLine>()
                .Where(x => x.SalesInvoiceId == entity.SalesInvoiceId)
                .ToListAsync();

        List<IMotorBikeSaleLine> bikeLines =
            lines
                .OfType<IMotorBikeSaleLine>()
                .Where(x => (x.MotorBikeUnitId ?? 0) > 0)
                .ToList();

        if (bikeLines.Count == 0)
        {
            return;
        }

        List<long> ids =
            bikeLines.Select(x => x.MotorBikeUnitId!.Value).ToList();

        List<MotorBikeUnitsEntity> units =
            await _context
                .Set<MotorBikeUnitsEntity>()
                .Where(x => ids.Contains(x.MotorBikeUnitId) && !x.IsDeleted)
                .ToListAsync();

        foreach (MotorBikeUnitsEntity unit in units.Where(x => x.Status == UnitSold))
        {
            unit.Status = UnitInStock;
            unit.ModifiedBy = userId;
            unit.ModifiedDate = now;
        }

        foreach (IMotorBikeSaleLine line in bikeLines)
        {
            line.DeliveryStatus = DeliveryCancelled;
        }

        // Its Registration Profiles cancelled (refused once one was
        // sent to BRTA)
        await RegistrationOnInvoice.CancelForInvoiceAsync(
            _context,
            entity.SalesInvoiceId,
            entity.InvoiceNo,
            $"Sales invoice {entity.InvoiceNo} cancelled.",
            userId,
            now);

        // Its Customer Files cancelled (refused when one has moved
        // on : name transfer, Ready / Delivered, fees)
        await AppCore.Infrastructure.Platform.Sales.CustomerFileWriter.CancelForInvoiceAsync(
            _context,
            entity.SalesInvoiceId,
            entity.InvoiceNo,
            userId,
            now);

        // Its Bike Deliveries undone, their warranties void
        await AppCore.Infrastructure.Platform.Sales.BikeDeliveryWriter.UndoForInvoiceAsync(
            _context,
            entity.SalesInvoiceId,
            entity.InvoiceNo,
            userId,
            now);

        // Its bikes are no more sold bikes for Service (2026-12-02)
        await AppCore.Infrastructure.Platform.Sales.ServiceVehicleSaleWriter.StopForInvoiceAsync(
            _context,
            entity.SalesInvoiceId,
            $"Sales invoice {entity.InvoiceNo} cancelled",
            userId);

        // The memberships given with its bikes are cancelled
        // (owner 2026-12-04)
        // (a fee charged on the invoice went back with its journal :
        // its Membership Fees Collection row is Cancelled)
        await AppCore.Infrastructure.Platform.Sales.MembershipSaleLink.CancelForInvoiceAsync(
            _context,
            entity.SalesInvoiceId,
            $"Sales invoice {entity.InvoiceNo} cancelled",
            userId,
            null,
            true);
    }


    private async Task<Dictionary<long, string>>
        CategoryTypesAsync
        (
            List<long> categoryIds
        )
    {
        return await _context
            .Set<ProductCategoryEntity>()
            .AsNoTracking()
            .Where(x => categoryIds.Contains(x.ProductCategoryId))
            .ToDictionaryAsync(
                x => x.ProductCategoryId,
                x => x.CategoryType ?? string.Empty);
    }


    private static string TypeOf
    (
        Dictionary<long, string> categoryTypes,
        long categoryId
    )
    {
        return categoryTypes.TryGetValue(categoryId, out string? type)
               && string.Equals(type, TypeLubricants, StringComparison.OrdinalIgnoreCase)
            ? TypeLubricants
            : TypeSpareParts;
    }


    //===========================================================
    // Stock on hand in a warehouse : saleable batches (MRP > 0,
    // not cancelled) FIFO, and the units without MRP
    //===========================================================

    private async Task<StockView>
        StockAsync
        (
            long warehouseId,
            List<long> productIds,
            bool tracking,
            DateOnly? priceDate = null
        )
    {
        StockView view =
            new();

        if (warehouseId <= 0 || productIds.Count == 0)
        {
            return view;
        }

        var sums =
            await _context
                .Set<StockMovementsEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.ProductType == Page.PageType
                        &&
                        x.Bucket == BatchOnHand
                        &&
                        x.WarehouseId == warehouseId
                        &&
                        productIds.Contains(x.ProductId)
                )
                .GroupBy(x => x.StockBatchId)
                .Select(g => new { StockBatchId = g.Key, Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut) })
                .ToListAsync();

        Dictionary<long, decimal> onHand =
            sums
                .Where(x => x.Quantity > 0)
                .ToDictionary(x => x.StockBatchId, x => x.Quantity);

        if (onHand.Count == 0)
        {
            return view;
        }

        List<long> batchIds =
            onHand.Keys.ToList();

        IQueryable<StockBatchesEntity> query =
            _context
                .Set<StockBatchesEntity>()
                .Where(x => batchIds.Contains(x.StockBatchId) && x.ProductType == Page.PageType);

        if (!tracking)
        {
            query = query.AsNoTracking();
        }

        List<StockBatchesEntity> batches =
            (await query.ToListAsync())
                .OrderBy(x => x.SourceDate)
                .ThenBy(x => x.StockBatchId)
                .ToList();

        // Motor bikes : the MRP is the price card's (no card = not
        // priced), not the batch's
        Dictionary<long, decimal>? cardMrp =
            await CardMrpsAsync(priceDate ?? BusinessToday(), productIds);

        foreach (StockBatchesEntity batch in batches)
        {
            decimal quantity =
                onHand[batch.StockBatchId];

            if (batch.Status == BatchCancelled)
            {
                continue;
            }

            decimal mrp =
                cardMrp != null
                    ? cardMrp.GetValueOrDefault(batch.ProductId)
                    : batch.Mrp;

            if (!(mrp > 0))
            {
                view.Unpriced[batch.ProductId] =
                    view.Unpriced.GetValueOrDefault(batch.ProductId) + quantity;

                continue;
            }

            if (!view.Saleable.TryGetValue(batch.ProductId, out List<BatchStock>? list))
            {
                list = new List<BatchStock>();

                view.Saleable[batch.ProductId] = list;
            }

            list.Add(
                new BatchStock
                {
                    Batch = batch,
                    OnHand = quantity,
                    Mrp = mrp
                });
        }

        return view;
    }


    // The date of a saved invoice (null : not found)
    private async Task<DateOnly?>
        InvoiceDateAsync
        (
            long invoiceId
        )
    {
        return await _context
            .Set<THeader>()
            .AsNoTracking()
            .Where(h => h.SalesInvoiceId == invoiceId && !h.IsDeleted)
            .Select(h => (DateOnly?)h.InvoiceDate)
            .FirstOrDefaultAsync();
    }


    // Motor bikes : the selling MRP per product (bike) from the price
    // cards on the date; null for the other pages (the batch's MRP)
    private async Task<Dictionary<long, decimal>?>
        CardMrpsAsync
        (
            DateOnly date,
            IReadOnlyCollection<long> productIds
        )
    {
        if (Page.PageType != "MB")
        {
            return null;
        }

        return (await MotorBikeCardPrices.MrpAsync(_context, date, productIds))
            .ToDictionary(x => x.Key, x => x.Value.Mrp);
    }


    // Newest batch of each product (any branch; not cancelled) :
    // prices and costs the unallocated part of a sale without stock
    private async Task<Dictionary<long, StockBatchesEntity>>
        LastBatchesAsync
        (
            List<long> productIds
        )
    {
        List<StockBatchesEntity> rows =
            await _context
                .Set<StockBatchesEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.ProductType == Page.PageType
                        &&
                        productIds.Contains(x.ProductId)
                        &&
                        x.Status != BatchCancelled
                )
                .ToListAsync();

        return rows
            .GroupBy(x => x.ProductId)
            .ToDictionary
            (
                g => g.Key,
                g => g
                    .OrderByDescending(x => x.SourceDate)
                    .ThenByDescending(x => x.StockBatchId)
                    .First()
            );
    }


    //===========================================================
    // Open Price Adjustment lines of batches (posted adjustments,
    // units not yet released), oldest first : the share a sale
    // will release (same steps as PriceAdjustmentRepository
    // .ReleaseOnSaleAsync)
    //===========================================================

    private async Task<Dictionary<long, List<OpenAdjustment>>>
        OpenAdjustmentsAsync
        (
            List<long> batchIds
        )
    {
        Dictionary<long, List<OpenAdjustment>> result =
            new();

        if (batchIds.Count == 0)
        {
            return result;
        }

        List<long> postedIds =
            await _context
                .Set<PriceAdjustmentEntity>()
                .AsNoTracking()
                .Where(x => x.Status == PriceAdjustmentPosted && !x.IsDeleted)
                .Select(x => x.PriceAdjustmentId)
                .ToListAsync();

        if (postedIds.Count == 0)
        {
            return result;
        }

        var lines =
            await _context
                .Set<PriceAdjustmentLinesEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        batchIds.Contains(x.StockBatchId)
                        &&
                        postedIds.Contains(x.PriceAdjustmentId)
                        &&
                        x.Quantity > x.ReleasedQuantity
                )
                .OrderBy(x => x.PriceAdjustmentLineId)
                .Select(x => new { x.PriceAdjustmentLineId, x.StockBatchId, x.Quantity, x.ReleasedQuantity, x.Amount, x.DifferencePerUnit })
                .ToListAsync();

        if (lines.Count == 0)
        {
            return result;
        }

        List<long> lineIds =
            lines.Select(x => x.PriceAdjustmentLineId).ToList();

        Dictionary<long, decimal> released =
            (
                await _context
                    .Set<PriceAdjustmentReleasesEntity>()
                    .AsNoTracking()
                    .Where(x => lineIds.Contains(x.PriceAdjustmentLineId))
                    .GroupBy(x => x.PriceAdjustmentLineId)
                    .Select(g => new { LineId = g.Key, Amount = g.Sum(x => x.Amount) })
                    .ToListAsync()
            )
            .ToDictionary(x => x.LineId, x => x.Amount);

        foreach (var line in lines)
        {
            if (!result.TryGetValue(line.StockBatchId, out List<OpenAdjustment>? list))
            {
                list = new List<OpenAdjustment>();

                result[line.StockBatchId] = list;
            }

            list.Add(
                new OpenAdjustment
                {
                    Remaining = line.Quantity - line.ReleasedQuantity,
                    AmountLeft = line.Amount - released.GetValueOrDefault(line.PriceAdjustmentLineId),
                    DifferencePerUnit = line.DifferencePerUnit
                });
        }

        return result;
    }


    private static decimal AdjustmentShare
    (
        List<OpenAdjustment>? lines,
        decimal quantity
    )
    {
        if (lines == null || quantity <= 0)
        {
            return 0m;
        }

        decimal left =
            quantity;

        decimal total =
            0m;

        foreach (OpenAdjustment line in lines)
        {
            if (left <= 0m)
            {
                break;
            }

            decimal units =
                Math.Min(left, line.Remaining);

            total +=
                units >= line.Remaining
                    ? line.AmountLeft
                    : Money(units * line.DifferencePerUnit);

            left -= units;
        }

        return total;
    }


    //===========================================================
    // Customer : receivable balance and the best active membership
    //===========================================================

    // Receivable balance (+ = Dr, the customer owes)
    private async Task<decimal>
        BalanceAsync
        (
            string ledgerCode
        )
    {
        string code =
            (ledgerCode ?? string.Empty).Trim();

        if (code.Length == 0)
        {
            return 0m;
        }

        return await _context
                   .Set<VoucherEntries>()
                   .AsNoTracking()
                   .Where(x => x.LedgerCode == code)
                   .SumAsync(x => (decimal?)(x.Debit - x.Credit))
               ?? 0m;
    }


    // Active on the date (status Active, start .. expiry); the
    // highest % of the page's product line wins
    private async Task<MembershipChoice?>
        MembershipAsync
        (
            long customerId,
            DateOnly date
        )
    {
        if (string.IsNullOrWhiteSpace(Page.MembershipDiscountOf))
        {
            return null;
        }

        // Membership Management off for this company : no member is
        // found, so no membership box, discount or posting on a new
        // invoice or booking. (Invoices saved before keep their
        // figures; a return reverses what the invoice saved.)
        if (AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOff(AppCore.Application.Platform.Tenancy.ModuleKeys.Membership))
        {
            return null;
        }

        bool accessories =
            Page.MembershipDiscountOf == SalesInvoicePages.MembershipAccessories;

        var rows =
            await _context
                .Set<MembershipStatusEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.CustomerId == customerId
                        &&
                        !x.IsDeleted
                        &&
                        x.Status == MembershipActive
                        &&
                        x.StartDate <= date
                        &&
                        x.ExpiryDate >= date
                )
                .Select
                (
                    x =>
                        new
                        {
                            x.MembershipId,
                            x.MembershipNo,
                            x.MembershipCardId,
                            x.ExpiryDate,
                            Percent = accessories
                                ? x.AccessoriesDiscountPercent
                                : x.SparePartsDiscountPercent
                        }
                )
                .ToListAsync();

        var best =
            rows
                .Where(x => x.Percent > 0)
                .OrderByDescending(x => x.Percent)
                .ThenByDescending(x => x.ExpiryDate)
                .ThenBy(x => x.MembershipId)
                .FirstOrDefault();

        if (best == null)
        {
            return null;
        }

        var card =
            await _context
                .Set<MembershipCardsEntity>()
                .AsNoTracking()
                .Where(x => x.MembershipCardId == best.MembershipCardId)
                .Select(x => new { x.CardName, x.DiscountLedgerCode })
                .FirstOrDefaultAsync();

        return new MembershipChoice
        {
            MembershipId = best.MembershipId,
            MembershipNo = best.MembershipNo ?? string.Empty,
            CardName = card?.CardName ?? string.Empty,
            Percent = Math.Min(best.Percent, 100m),
            DiscountLedgerCode = (card?.DiscountLedgerCode ?? string.Empty).Trim(),
            ExpiryDate = best.ExpiryDate
        };
    }


    private static SalesInvoiceMembershipDto? ToMembershipDto
    (
        MembershipChoice? x
    )
    {
        return x == null
            ? null
            : new SalesInvoiceMembershipDto
            {
                MembershipId = x.MembershipId,
                MembershipNo = x.MembershipNo,
                CardName = x.CardName,
                SpDiscountPercent = x.Percent,
                DiscountLedgerCode = x.DiscountLedgerCode,
                ExpiryDate = DateText(x.ExpiryDate)
            };
    }


    //===========================================================
    // Campaign offers (Business Promotions › Promotional Offers,
    // 2026-11-12; PromotionalOffers_Engine.sql). The page's
    // channel (MB Sales Center / SP Service Center / AC Accessory
    // Shop) and its discount type (Fixed / Parts / Direct
    // Discount), Active, the date inside Start..End, the branch
    // in its branches. A line takes the offer's most specific
    // target (product > sub category (MB : model) > category >
    // all of the brand); several offers : the largest discount.
    // Company funded : CAMPAIGN-DISCOUNT-<type>; Distributor : the
    // brand's Offer Adjustment ledger (reimbursable claim).
    // No offer table yet (SQL not run) : no offer, no error.
    //===========================================================

    private string CampaignChannel =>
        Page.PageType switch
        {
            "MB" => "SalesCenter",
            "SP" => "ServiceCenter",
            _ => "AccessoryShop"
        };

    // The offer types an invoice applies. SP : the Service Campaign
    // (2026-11-13) and older Parts Discount offers.
    private string[] CampaignDiscountTypes =>
        Page.PageType switch
        {
            "MB" => new[] { "Fixed Discount" },
            "SP" => new[] { "Service Campaign", "Parts Discount" },
            _ => new[] { "Direct Discount" }
        };

    private async Task<List<CampaignOffer>>
        LiveCampaignsAsync
        (
            DateOnly date,
            long branchId
        )
    {
        List<CampaignOffer> result = new();

        try
        {
            string channel = CampaignChannel;

            string[] types = CampaignDiscountTypes;

            // (owner 2026-12-14) a Service Campaign is a workshop
            // promotion : on a counter sale it gives its discount only
            // when the switch Allow Campaign Discount On Counter Sale
            // is ON. Not found / OFF = nothing from it here.
            string? counterSwitch = Page.SwitchCampaignOnCounterSale;

            if (!string.IsNullOrWhiteSpace(counterSwitch))
            {
                bool allowed =
                    await _context
                        .Set<SystemConfigurationsEntity>()
                        .AsNoTracking()
                        .AnyAsync(x => x.ConfigurationCode == counterSwitch && !x.IsDeleted && x.IsEnabled);

                if (!allowed)
                {
                    types = types.Where(x => x != "Service Campaign").ToArray();
                }
            }

            var offers =
                await _context
                    .Set<PromotionalOffers>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted
                                && x.Channel == channel
                                && types.Contains(x.OfferType)
                                && x.Status == "Active"
                                && x.StartDate <= date
                                && x.EndDate >= date)
                    .ToListAsync();

            string branch = branchId.ToString(CultureInfo.InvariantCulture);

            offers =
                offers
                    .Where(x => x.AllBranches
                                || (x.BranchIds ?? string.Empty)
                                    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                                    .Contains(branch))
                    .ToList();

            if (offers.Count == 0)
            {
                return result;
            }

            List<long> ids = offers.Select(x => x.PromotionalOfferId).ToList();

            List<PromotionalOfferTargets> targets =
                await _context
                    .Set<PromotionalOfferTargets>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.PromotionalOfferId))
                    .ToListAsync();

            // (owner 2026-12-15) part wide on a counter sale : the
            // parts / lubricant discount of a running campaign goes
            // by the part sold, whatever bike models the campaign is
            // for (a counter sale has no bike). Its "Model" targets
            // are simply not read here; the workshop bill still
            // checks them.

            List<long> brandIds =
                offers.Where(x => x.BrandManagementId.HasValue).Select(x => x.BrandManagementId!.Value).Distinct().ToList();

            var brands =
                await _context
                    .Set<AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement>()
                    .AsNoTracking()
                    .Where(x => brandIds.Contains(x.BrandManagementId))
                    .Select(x => new { x.BrandManagementId, x.BrandName })
                    .ToDictionaryAsync(x => x.BrandManagementId);

            foreach (var o in offers)
            {
                // The offer's own ledger (created on save, 2026-11-13).
                // Without one : a company funded offer posts to the
                // Campaign Discount purpose; a distributor funded one
                // is refused (owner 2026-11-28 : the brand's Offer
                // Adjustment ledger is not used any more)
                string ledger = (o.LedgerCode ?? string.Empty).Trim();

                string issue = string.Empty;

                if (ledger.Length == 0 && o.FundedBy == "Distributor")
                {
                    issue =
                        o.BrandManagementId.HasValue && brands.TryGetValue(o.BrandManagementId.Value, out var brand)
                            ? $"Offer {o.OfferNo} is paid by the distributor of {brand.BrandName} but has no ledger of its own. Open the offer on Promotional Offers and save it again : its ledger is created on save."
                            : $"Offer {o.OfferNo} is paid by a distributor but has no brand.";
                }

                result.Add(
                    new CampaignOffer
                    {
                        CampaignId = o.PromotionalOfferId,
                        OfferNo = o.OfferNo,
                        Name = o.OfferName,
                        FundedBy = o.FundedBy,
                        BrandId = o.BrandManagementId,
                        LedgerCode = ledger,
                        LedgerIssue = issue,
                        Targets =
                            targets
                                .Where(t => t.PromotionalOfferId == o.PromotionalOfferId)
                                .Select
                                (
                                    t =>
                                        new CampaignTarget
                                        {
                                            Type = t.TargetType,
                                            Id = t.TargetId,
                                            DiscountType = string.IsNullOrWhiteSpace(t.DiscountType) ? o.DiscountType : t.DiscountType!,
                                            Value = t.DiscountValue ?? o.DiscountValue,
                                            Excluded = t.IsExcluded
                                        }
                                )
                                .ToList()
                    });
            }
        }
        catch (Exception ex) when (ex.GetBaseException().Message.Contains("PromotionalOffer", StringComparison.OrdinalIgnoreCase)
                                   && ex.GetBaseException().Message.Contains("does not exist", StringComparison.OrdinalIgnoreCase))
        {
            // PromotionalOffers_Engine.sql not run yet : no offers
            return new List<CampaignOffer>();
        }

        return result;
    }

    //===========================================================
    // EMI row : EMI Reimbursement Scheme (2026-11-22)
    //
    // The bank's deduction of an EMI sale = card charge + interest.
    // The customer pays a part on top (0 to all); the rest is the
    // company's. The scheme is PICKED on the EMI row : one of the
    // schemes of the bike's brand, valid on the invoice date. It
    // pays back a part of the COMPANY's part :
    //   swap = Percent of the company's card charge, or Fixed, up to
    //          Swap Cap and the company's card charge
    //   emi  = Percent of the company's interest, or Fixed, up to
    //          EMI Cap and the company's interest
    //   claim = swap + emi, up to Total Cap
    // Longer tenure : the EMI tenure may be longer than the
    // scheme's, never shorter. The supplier pays for the scheme's
    // tenure only : the interest claim is worked on no more than
    // the SCHEME INTEREST (typed on the row, or amount x the
    // scheme's Bank interest %); the rest is the extra the
    // customer is asked to pay on top.
    // The figures are saved on the payment row : a later change of
    // the scheme does not change the sale.
    //===========================================================

    private async Task PriceEmiSchemeAsync
    (
        PricedInvoice result,
        DateOnly date
    )
    {
        TPayment? emi =
            result.Payments.FirstOrDefault(x => x.Mode == "EMI");

        if (emi == null)
        {
            return;
        }

        // What the page sent : the picked scheme, the typed scheme
        // interest
        string picked =
            (emi.EmiSchemeCode ?? string.Empty).Trim();

        decimal typedSchemeInterest =
            Math.Max(emi.EmiSchemeInterestAmount, 0m);

        decimal realInterest =
            Math.Max(emi.InterestAmount, 0m);

        decimal customerCharge =
            Math.Min(Math.Max(emi.CustomerChargeAmount, 0m), Math.Max(emi.ChargeAmount, 0m));

        decimal customerInterest =
            Math.Min(Math.Max(emi.CustomerInterestAmount, 0m), realInterest);

        decimal companyCharge =
            Math.Max(emi.ChargeAmount, 0m) - customerCharge;

        decimal companyInterest =
            realInterest - customerInterest;

        emi.EmiSchemeCode = string.Empty;
        emi.EmiSchemeTenureMonths = 0;
        emi.EmiSchemeInterestAmount = 0m;
        emi.EmiClaimChargeAmount = 0m;
        emi.EmiClaimInterestAmount = 0m;
        emi.EmiClaimLedgerCode = string.Empty;
        emi.EmiDeductionAmount = Math.Max(emi.ChargeAmount, 0m) + realInterest;

        SalesInvoiceEmiSchemeDto info =
            new()
            {
                DeductionAmount = emi.EmiDeductionAmount,
                CustomerAmount = customerCharge + customerInterest,
                CompanyAmount = companyCharge + companyInterest,
                BankAmount = emi.Amount + customerCharge + customerInterest - emi.EmiDeductionAmount
            };

        result.Emi = info;

        if (result.Payments.Count(x => x.Mode == "EMI") > 1)
        {
            result.Errors.Add("Payment : only one EMI row on an invoice.");

            return;
        }

        // The brand of the bikes
        List<long> productIds =
            result.Lines
                .Where(x => x.Bike != null)
                .Select(x => x.Product.ProductId)
                .Distinct()
                .ToList();

        var places =
            productIds.Count > 0
                ? await ProductPlacesAsync(productIds)
                : new();

        List<long> brandIds =
            places.Values
                .Where(x => x.BrandId.HasValue)
                .Select(x => x.BrandId!.Value)
                .Distinct()
                .ToList();

        if (brandIds.Count != 1)
        {
            if (picked.Length > 0)
            {
                result.Errors.Add(
                    $"EMI : scheme {picked} cannot be used : the invoice needs bikes of one brand.");
            }

            if (info.CompanyAmount > 0m)
            {
                info.Note =
                    Page.PageType != "MB"
                        ? $"Reimbursement schemes are for motor bikes : the company bears {Amount(info.CompanyAmount)}, nothing is claimed."
                    : brandIds.Count == 0
                        ? $"No brand on the bike : the company bears {Amount(info.CompanyAmount)}, nothing is claimed."
                        : $"Bikes of more than one brand : the company bears {Amount(info.CompanyAmount)}, nothing is claimed.";

                result.Warnings.Add($"EMI : {info.Note}");
            }

            return;
        }

        long brandId =
            brandIds[0];

        var brand =
            await _context
                .Set<BrandManagementEntity>()
                .AsNoTracking()
                .Where(x => x.BrandManagementId == brandId)
                .Select(x => new { x.BrandCode, x.BrandName, x.EmiClaimLedgerCode })
                .FirstOrDefaultAsync();

        if (brand == null)
        {
            return;
        }

        info.BrandName = brand.BrandName ?? string.Empty;

        int tenure =
            emi.TenureMonths;

        // The schemes of the brand, valid on the invoice date : the
        // picker of the EMI row
        List<EmiReimbursementSchemesEntity> schemes =
            await _context
                .Set<EmiReimbursementSchemesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.Status
                            && x.BrandCode == brand.BrandCode
                            && x.ValidFrom <= date
                            && (x.ValidTo == null || x.ValidTo >= date))
                .OrderBy(x => x.TenureMonths)
                .ThenBy(x => x.SchemeCode)
                .ToListAsync();

        info.Schemes =
            schemes
                .Select(x => new SalesInvoiceEmiSchemeOptionDto
                {
                    SchemeCode = x.SchemeCode,
                    TenureMonths = x.TenureMonths,
                    BankInterestPercent = x.BankInterestPercent,
                    SwapBasis = x.SwapBasis,
                    SwapValue = x.SwapValue,
                    SwapCap = x.SwapCap,
                    EmiBasis = x.EmiBasis,
                    EmiValue = x.EmiValue,
                    EmiCap = x.EmiCap,
                    TotalCap = x.TotalCap,
                    Label = x.TenureMonths > 0
                        ? $"{x.SchemeCode} - {x.TenureMonths} months"
                        : $"{x.SchemeCode} - all tenures"
                })
                .ToList();

        if (picked.Length == 0)
        {
            if (info.CompanyAmount > 0m)
            {
                info.Note =
                    schemes.Count > 0
                        ? $"No scheme picked ({info.BrandName} has {schemes.Count}) : the company bears {Amount(info.CompanyAmount)}, nothing is claimed."
                        : $"No reimbursement scheme for {info.BrandName} : the company bears {Amount(info.CompanyAmount)}.";

                result.Warnings.Add($"EMI : {info.Note}");
            }
            else if (info.DeductionAmount > 0m)
            {
                info.Note =
                    "The customer pays all the EMI charges on top : nothing to claim from the supplier.";
            }

            return;
        }

        EmiReimbursementSchemesEntity? scheme =
            schemes.FirstOrDefault(
                x => string.Equals(x.SchemeCode, picked, StringComparison.OrdinalIgnoreCase));

        if (scheme == null)
        {
            info.Note =
                $"Scheme {picked} is not a running scheme of {info.BrandName} on the invoice date. Pick another, or No scheme.";

            result.Errors.Add($"EMI : {info.Note}");

            return;
        }

        info.SchemeCode = scheme.SchemeCode;
        info.SchemeTenureMonths = scheme.TenureMonths;

        // The tenure : the scheme's or longer, never shorter
        if (scheme.TenureMonths > 0 && tenure < scheme.TenureMonths)
        {
            info.Note =
                $"Scheme {scheme.SchemeCode} is for {scheme.TenureMonths} months : the tenure cannot be less. Pick a shorter scheme, or No scheme.";

            result.Errors.Add($"EMI : {info.Note}");

            return;
        }

        // The interest of the scheme's tenure. Same tenure (or a
        // scheme for all tenures) : the whole interest. Longer
        // tenure : typed, else amount x the scheme's Bank interest
        // %, else (not set) the whole interest - no extra.
        bool longer =
            scheme.TenureMonths > 0 && tenure > scheme.TenureMonths;

        decimal schemeInterest =
            realInterest;

        if (longer)
        {
            if (typedSchemeInterest > 0m)
            {
                schemeInterest = typedSchemeInterest;
            }
            else if (scheme.BankInterestPercent > 0m)
            {
                schemeInterest =
                    decimal.Round(emi.Amount * scheme.BankInterestPercent / 100m, 0, MidpointRounding.AwayFromZero);
            }

            schemeInterest =
                Math.Min(schemeInterest, realInterest);
        }

        decimal extra =
            realInterest - schemeInterest;

        info.SchemeInterestAmount = schemeInterest;
        info.ExtraInterestAmount = extra;

        emi.EmiSchemeCode = scheme.SchemeCode;
        emi.EmiSchemeTenureMonths = scheme.TenureMonths;
        emi.EmiSchemeInterestAmount = schemeInterest;

        string on =
            longer
                ? $"Scheme {scheme.SchemeCode} ({scheme.TenureMonths} months) on {tenure} months"
                : $"Scheme {scheme.SchemeCode} ({info.BrandName})";

        string extraText =
            extra > 0m
                ? customerInterest >= extra
                    ? $" the customer pays the extra interest {Amount(extra)};"
                    : $" extra interest {Amount(extra)}, the customer pays {Amount(customerInterest)} of it;"
                : string.Empty;

        if (extra > 0m && customerInterest < extra)
        {
            result.Warnings.Add(
                $"EMI : the longer tenure costs {Amount(extra)} more interest; the customer pays {Amount(customerInterest)} of it, the company bears the rest.");
        }

        // The claim : on the company's part, the interest never more
        // than the scheme interest
        decimal swap =
            EmiClaimPart(scheme.SwapBasis, scheme.SwapValue, scheme.SwapCap, companyCharge);

        decimal interest =
            EmiClaimPart(scheme.EmiBasis, scheme.EmiValue, scheme.EmiCap, Math.Min(companyInterest, schemeInterest));

        // Total Cap : the interest part gives way first
        if (scheme.TotalCap.HasValue && swap + interest > scheme.TotalCap.Value)
        {
            decimal cap =
                Math.Max(scheme.TotalCap.Value, 0m);

            swap = Math.Min(swap, cap);

            interest = cap - swap;
        }

        info.ClaimChargeAmount = swap;
        info.ClaimInterestAmount = interest;
        info.ClaimAmount = swap + interest;

        if (info.ClaimAmount <= 0m)
        {
            info.Note =
                info.CompanyAmount > 0m
                    ? $"{on} :{extraText} no claim on this sale; the company bears {Amount(info.CompanyAmount)}."
                    : info.DeductionAmount > 0m
                        ? $"{on} :{extraText} the customer pays all the EMI charges, nothing to claim."
                        : $"{on} : type the interest and the card charge to see the claim.";

            return;
        }

        if (string.IsNullOrWhiteSpace(brand.EmiClaimLedgerCode))
        {
            info.ClaimChargeAmount = 0m;
            info.ClaimInterestAmount = 0m;
            info.ClaimAmount = 0m;

            result.Errors.Add(
                $"EMI : brand {info.BrandName} has no EMI Claim Receivable ledger (Brand Management), needed for scheme {scheme.SchemeCode}.");

            return;
        }

        emi.EmiClaimChargeAmount = swap;
        emi.EmiClaimInterestAmount = interest;
        emi.EmiClaimLedgerCode = brand.EmiClaimLedgerCode.Trim();

        info.Note =
            $"{on} :{extraText} claim from the supplier {Amount(info.ClaimAmount)}; the company's cost {Amount(info.CompanyAmount - info.ClaimAmount)}.";
    }


    // The invoice's own journal credited the Registration Commission
    // Account (invoices posted before 2026-11-23). Later invoices
    // put all the registration in the Collection Account.
    protected async Task<bool> RegistrationCommissionAtSaleAsync
    (
        string invoiceNo
    )
    {
        List<string> commissionLedgers =
            RegistrationOnInvoice.CommissionLedgers(_context);

        return await _context
            .Set<AppCore.Domain.Platform.Accounting.VoucherEntries>()
            .AsNoTracking()
            .AnyAsync
            (
                x =>
                    x.VoucherNo == invoiceNo
                    &&
                    !x.IsReversal
                    &&
                    commissionLedgers.Contains(x.LedgerCode)
                    &&
                    x.Credit > 0m
            );
    }

    // One part of the claim : Percent of the company's part, or a
    // fixed amount, up to the cap and never more than the company's
    // part
    private static decimal EmiClaimPart
    (
        string basis,
        decimal value,
        decimal? cap,
        decimal companyPart
    )
    {
        if (companyPart <= 0m || value <= 0m)
        {
            return 0m;
        }

        decimal part =
            string.Equals((basis ?? string.Empty).Trim(), "Fixed", StringComparison.OrdinalIgnoreCase)
                ? value
                : companyPart * value / 100m;

        if (cap.HasValue)
        {
            part = Math.Min(part, Math.Max(cap.Value, 0m));
        }

        return decimal.Round(Math.Min(part, companyPart), 0, MidpointRounding.AwayFromZero);
    }

    // Category / sub category / brand / category type (Spare Parts /
    // Lubricants ...) of the lines' products
    private async Task<Dictionary<long, (long CategoryId, long SubCategoryId, long? BrandId, string CategoryType)>>
        ProductPlacesAsync
        (
            List<long> productIds
        )
    {
        var rows =
            await ProductRows()
                .Where(x => productIds.Contains(x.ProductId))
                .Select(x => new { x.ProductId, x.ProductCategoryId, x.ProductSubCategoryId })
                .ToListAsync();

        List<long> categoryIds = rows.Select(x => x.ProductCategoryId).Distinct().ToList();

        var categories =
            await _context
                .Set<ProductCategoryEntity>()
                .AsNoTracking()
                .Where(x => categoryIds.Contains(x.ProductCategoryId))
                .Select(x => new { x.ProductCategoryId, x.BrandManagementId, x.CategoryType })
                .ToDictionaryAsync(x => x.ProductCategoryId);

        return rows.ToDictionary(
            x => x.ProductId,
            x => (x.ProductCategoryId,
                  x.ProductSubCategoryId,
                  categories.TryGetValue(x.ProductCategoryId, out var c) ? c.BrandManagementId : null,
                  categories.TryGetValue(x.ProductCategoryId, out var t) ? (t.CategoryType ?? string.Empty).Trim() : string.Empty));
    }

    // Service Campaign "ProductType" rows (2026-11-13) : 1 = all
    // Spare Parts, 2 = all Lubricants (the category type)
    private static string ProductTypeOf(long id) =>
        id switch
        {
            1 => "Spare Parts",
            2 => "Lubricants",
            _ => "?"
        };

    // The best offer of one line : (offer, discount amount)
    private static (CampaignOffer? Offer, decimal Amount)
        BestCampaign
        (
            List<CampaignOffer> offers,
            (long CategoryId, long SubCategoryId, long? BrandId, string CategoryType) place,
            long productId,
            decimal quantity,
            decimal gross
        )
    {
        CampaignOffer? best = null;

        decimal bestAmount = 0m;

        foreach (CampaignOffer offer in offers)
        {
            // Spare parts and lubricants (owner 2026-12-15, the same
            // as on the workshop bill) : a category with NO brand (a
            // lubricant, a common part) is not another brand's : it
            // can take the offer. Another brand's category never does.
            bool otherBrand =
                place.CategoryType is "Spare Parts" or "Lubricants"
                    ? place.BrandId.HasValue && place.BrandId != offer.BrandId
                    : place.BrandId != offer.BrandId;

            if (offer.BrandId.HasValue && otherBrand)
            {
                continue;
            }

            // Exceptions ("All Motor Bikes except ...") : the product,
            // its model / sub category or its category left out
            bool excluded =
                offer.Targets.Any
                (
                    t =>
                        t.Excluded
                        && ((t.Type == "Product" && t.Id == productId)
                            || (t.Type == "SubCategory" && t.Id == place.SubCategoryId)
                            || (t.Type == "Category" && t.Id == place.CategoryId)
                            || (t.Type == "ProductType" && ProductTypeOf(t.Id) == place.CategoryType))
                );

            if (excluded)
            {
                continue;
            }

            CampaignTarget? target =
                offer.Targets.FirstOrDefault(t => !t.Excluded && t.Type == "Product" && t.Id == productId)
                ?? offer.Targets.FirstOrDefault(t => !t.Excluded && t.Type == "SubCategory" && t.Id == place.SubCategoryId)
                ?? offer.Targets.FirstOrDefault(t => !t.Excluded && t.Type == "Category" && t.Id == place.CategoryId)
                ?? offer.Targets.FirstOrDefault(t => !t.Excluded && t.Type == "ProductType" && ProductTypeOf(t.Id) == place.CategoryType)
                ?? offer.Targets.FirstOrDefault(t => !t.Excluded && t.Type == "All");

            if (target == null || target.Value <= 0m)
            {
                continue;
            }

            decimal amount =
                target.DiscountType == "Amount"
                    ? decimal.Round(Math.Min(target.Value * quantity, gross), 0, MidpointRounding.AwayFromZero)
                    : decimal.Round(gross * Math.Min(target.Value, 100m) / 100m, 0, MidpointRounding.AwayFromZero);

            if (amount > bestAmount)
            {
                best = offer;
                bestAmount = amount;
            }
        }

        return (best, bestAmount);
    }


    //===========================================================
    // Payment rows (Payment Desk = Receipt Voucher debit rows)
    //===========================================================

    private static ReceiptVoucherDebitDto ToDebitDto
    (
        SalesInvoicePayment x
    )
    {
        return new ReceiptVoucherDebitDto
        {
            Mode = x.Mode,
            LedgerType = x.LedgerType,
            SubGroupCode = x.SubGroupCode,
            SubGroupName = x.SubGroupName,
            LedgerCode = x.LedgerCode,
            LedgerName = x.LedgerName,
            AccountId = x.AccountId,
            Amount = x.Amount,
            ShortNotes = x.ShortNotes,
            ChargePercent = x.ChargePercent,
            ChargeAmount = x.ChargeAmount,
            ChargeBorneBy = x.ChargeBorneBy,
            CardSetupId = x.CardSetupId,
            CardName = x.CardName,
            TransactionRef = x.TransactionRef,
            TenureMonths = x.TenureMonths,
            InterestPercent = x.InterestPercent,
            InterestAmount = x.InterestAmount,
            TotalCharged = x.TotalCharged,
            CustomerChargeAmount = x.CustomerChargeAmount,
            CustomerInterestAmount = x.CustomerInterestAmount,
            EmiSchemeCode = x.EmiSchemeCode,
            EmiClaimChargeAmount = x.EmiClaimChargeAmount,
            EmiClaimInterestAmount = x.EmiClaimInterestAmount,
            EmiClaimLedgerCode = x.EmiClaimLedgerCode,
            EmiDeductionAmount = x.EmiDeductionAmount,
            EmiSchemeTenureMonths = x.EmiSchemeTenureMonths,
            EmiSchemeInterestAmount = x.EmiSchemeInterestAmount,
            CheckNo = x.CheckNo,
            CheckDate = x.CheckDate.HasValue ? DateText(x.CheckDate.Value) : string.Empty,
            CheckBank = x.CheckBank,
            CheckStatus = string.Empty,
            ClearedVoucherNo = string.Empty
        };
    }


    // The receipt of the invoice : debits = the payment rows,
    // credit = the customer's receivable for the amount paid
    private static CreateReceiptVoucherDto ReceiptOf
    (
        DateOnly date,
        long branchId,
        string invoiceNo,
        string customerName,
        string receivableLedgerCode,
        decimal paid,
        IEnumerable<SalesInvoicePayment> payments
    )
    {
        string against =
            invoiceNo.Length > 0
                ? $"Against {invoiceNo}"
                : "Against this sales invoice";

        return new CreateReceiptVoucherDto
        {
            VoucherDate = DateText(date),
            BranchId = branchId,
            Narration = Limit($"{against} ({customerName})", 500),
            // the invoice's own receipt : the only one that takes EMI
            FromSalesInvoice = true,
            Debits = payments.Select(p => ToDebitDto(p)).ToList(),
            Credits =
                new List<ReceiptVoucherCreditDto>
                {
                    new ReceiptVoucherCreditDto
                    {
                        LedgerType = PartyCustomer,
                        LedgerCode = receivableLedgerCode,
                        Amount = paid,
                        ShortNotes = Limit(against, 250)
                    }
                }
        };
    }


    //===========================================================
    // Price : the single source of every figure (quote, save,
    // approve, post). Problems go to Errors (save refuses) and
    // Warnings (allowed).
    //===========================================================

    private async Task<PricedInvoice>
        PriceAsync
        (
            CreateSalesInvoiceDto dto,
            SwitchSet switches,
            PriceOptions options
        )
    {
        PricedInvoice result =
            new()
            {
                Switches = switches,
                Narration = OneLine(dto.Narration, 500)
            };

        //=======================================================
        // Date (Back Dated Sales; never after today)
        //=======================================================

        if (!TryParseDate(dto.InvoiceDate, out DateOnly date))
        {
            result.Errors.Add("Invoice Date is required (yyyy-MM-dd).");

            return result;
        }

        result.InvoiceDate = date;

        if (!(options.SavedDate.HasValue && options.SavedDate.Value == date))
        {
            DateOnly today =
                BusinessToday();

            if (date > today)
            {
                result.Errors.Add("The invoice date cannot be after today.");
            }
            else if (date < today && !switches.BackDated)
            {
                result.Errors.Add($"Back dated sales are not allowed (System Configuration › Back Dated Sales - {Page.PageType} is OFF) : the invoice date must be today.");
            }
        }

        //=======================================================
        // Branch, open financial year, warehouse
        //=======================================================

        if (dto.BranchId <= 0)
        {
            result.Errors.Add("Branch is required.");

            return result;
        }

        try
        {
            result.Period =
                await _numberService.ResolvePeriodAsync(
                    dto.BranchId,
                    date);
        }
        catch (InvalidOperationException ex)
        {
            result.Errors.Add(ex.Message);

            return result;
        }

        if (dto.WarehouseId <= 0)
        {
            result.Errors.Add("Warehouse is required.");

            return result;
        }

        WarehousesEntity? warehouse =
            await _context
                .Set<WarehousesEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.WarehouseId == dto.WarehouseId && !x.IsDeleted);

        if (warehouse == null)
        {
            result.Errors.Add("The warehouse was not found. It may have been deleted.");

            return result;
        }

        if (!warehouse.IsActive)
        {
            result.Errors.Add($"Warehouse '{warehouse.WarehouseName}' is inactive.");
        }

        if (warehouse.BranchId != result.Period.BranchId)
        {
            result.Errors.Add($"Warehouse '{warehouse.WarehouseName}' is not of branch {result.Period.BranchName}.");

            return result;
        }

        // Branch Assignment : the user must be allotted to the
        // branch (page permission alone is not enough)
        if
        (
            !await UserAllottedToBranchAsync(
                options.UserId,
                result.Period.BranchId)
        )
        {
            result.Errors.Add(
                NotAllottedMessage);

            return result;
        }

        // Business Configuration : the branch must run the line,
        // and the warehouse must be allowed for it
        string businessLine =
            BusinessLineOf(
                Page.PageType);

        if
        (
            !await BranchRunsLineAsync(
                result.Period.BranchId,
                businessLine)
        )
        {
            result.Errors.Add(
                BranchLineMessage(
                    result.Period.BranchName,
                    businessLine));

            return result;
        }

        HashSet<long> allowedWarehouseIds =
            await BusinessLineAccess.AllowedWarehouseIdsAsync(
                _context,
                businessLine);

        if (!allowedWarehouseIds.Contains(warehouse.WarehouseId))
        {
            result.Errors.Add($"Warehouse '{warehouse.WarehouseName}' is not allowed for {businessLine} (Business Configuration).");

            return result;
        }

        result.Warehouse = warehouse;

        //=======================================================
        // Sales person (active user profile; none = the user)
        //=======================================================

        long salesPersonId =
            dto.SalesPersonId.HasValue && dto.SalesPersonId.Value > 0
                ? dto.SalesPersonId.Value
                : options.UserId;

        var person =
            await _context
                .Set<UserProfileEntity>()
                .AsNoTracking()
                .Where(x => x.UserProfileId == salesPersonId && !x.IsDeleted)
                .Select(x => new { x.UserProfileId, x.DisplayName, x.FullName, x.UserName, x.IsActive })
                .FirstOrDefaultAsync();

        if (person == null || !person.IsActive)
        {
            if (dto.SalesPersonId.HasValue && dto.SalesPersonId.Value > 0)
            {
                result.Errors.Add("The sales person was not found or is inactive.");
            }
        }
        else
        {
            result.SalesPersonId = person.UserProfileId;

            result.SalesPersonName =
                Limit(
                    !string.IsNullOrWhiteSpace(person.DisplayName)
                        ? person.DisplayName
                        : !string.IsNullOrWhiteSpace(person.FullName)
                            ? person.FullName
                            : person.UserName,
                    150);
        }

        //=======================================================
        // Customer, membership, balance
        //=======================================================

        if (dto.CustomerId <= 0)
        {
            // Quotation : a prospect (no profile) is fine
            if (!options.Quotation)
            {
                result.Errors.Add("Customer is required.");
            }
        }
        else
        {
            CustomerProfilesEntity? customer =
                await _context
                    .Set<CustomerProfilesEntity>()
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.CustomerId == dto.CustomerId && !x.IsDeleted);

            if (customer == null)
            {
                result.Errors.Add("The customer was not found. It may have been deleted.");
            }
            else
            {
                if (!customer.IsActive)
                {
                    result.Errors.Add($"Customer '{customer.DisplayName}' is inactive.");
                }

                // Motor bikes (owner 2026-11-24) : an Inbound customer
                // with every Form-17 detail (BikeSaleCustomerRules) ;
                // invoices and quotations alike
                if (Page.PageType == "MB")
                {
                    string bikeCustomer =
                        AppCore.Infrastructure.Platform.Sales.BikeSaleCustomerRules.Message(customer);

                    if (bikeCustomer.Length > 0)
                    {
                        result.Errors.Add(bikeCustomer);
                    }
                }

                if (string.IsNullOrWhiteSpace(customer.ReceivableLedgerCode))
                {
                    result.Errors.Add($"Customer '{customer.DisplayName}' has no receivable ledger (Customer Profiles).");
                }

                result.Customer = customer;

                result.Membership =
                    await MembershipAsync(
                        customer.CustomerId,
                        date);

                result.CustomerBalance =
                    await BalanceAsync(
                        customer.ReceivableLedgerCode);

                // Stop Sale Until Due Cleared (Customer Profiles,
                // owner 2026-12-01) : while he owes anything - at any
                // branch, the ledger is the company's - no sale at
                // all, cash too. A quotation is not a sale.
                if (!options.Quotation
                    && customer.StopSaleOnDue
                    && result.CustomerBalance > 0m)
                {
                    result.Errors.Add(
                        $"'{customer.DisplayName}' owes {Amount(result.CustomerBalance)} : no sale until the due is cleared (Customer Profiles \u203a Stop Sale Until Due Cleared).");
                }
                // The page's switch Stop Sale While Customer Owes
                // (owner 2026-12-09) : the same for every customer
                else if (!options.Quotation
                    && switches.StopSaleOnDue
                    && result.CustomerBalance > 0m)
                {
                    result.Errors.Add(
                        $"'{customer.DisplayName}' owes {Amount(result.CustomerBalance)} : no sale until the due is cleared (System Configuration \u203a Stop Sale While Customer Owes is ON).");
                }
            }
        }

        //=======================================================
        // Sales VAT applicable on the date
        //=======================================================

        VatApplicabilityDto applicability =
            await _vatApplicability.GetAsync(
                Page.VatLine,
                date);

        result.VatApplicable =
            applicability.SalesVatApplicable;

        // owner 2026-12-24 : VAT Included in MRP of the type (VAT
        // Configuration). No such switch, or Motor Bikes : inside.
        result.VatOnTop =
            Page.PageType != "MB"
            && result.VatApplicable
            && !await _vatApplicability.PriceIncludesVatAsync(Page.VatLine, date, true);

        //=======================================================
        // Lines : products, quantities
        //=======================================================

        List<CreateSalesInvoiceLineDto> input =
            dto.Lines ?? new List<CreateSalesInvoiceLineDto>();

        if (input.Count == 0)
        {
            result.Errors.Add("Add at least one item.");

            return result;
        }

        if (input.Count > MaxLines)
        {
            result.Errors.Add($"At most {MaxLines} lines per invoice.");

            return result;
        }

        List<long> productIds =
            input
                .Select(x => x.ProductId)
                .Where(x => x > 0)
                .Distinct()
                .ToList();

        Dictionary<long, ProductInfo> products =
            await ProductsAsync(productIds);

        Dictionary<long, int> seen =
            new();

        // MB : one bike (chassis) per line, in stock in the
        // warehouse, not on another open invoice
        // Quotation : models with a quantity, no chassis
        bool bikes =
            Page.PageType == "MB"
            &&
            !options.Quotation;

        Dictionary<long, BikeUnit> bikeUnits =
            bikes
                ? await BikeUnitsForLinesAsync(
                    input,
                    warehouse.WarehouseId,
                    dto.BranchId,
                    options.InvoiceNo,
                    result.Errors)
                : new Dictionary<long, BikeUnit>();

        Dictionary<long, int> seenBikes =
            new();

        // MB : Regular = one chassis; Corporate = several, while
        // switch 0073 is ON and the date is in its window (a saved
        // invoice keeps its date), for a Corporate / Institution
        // customer
        if (bikes)
        {
            string saleType =
                string.Equals((dto.SaleType ?? string.Empty).Trim(), SaleCorporate, StringComparison.OrdinalIgnoreCase)
                    ? SaleCorporate
                    : SaleRegular;

            result.SaleType =
                saleType;

            if (saleType == SaleRegular && input.Count > 1)
            {
                result.Errors.Add($"Regular sale : one chassis per invoice ({input.Count} on it). Choose Corporate for several bikes.");
            }

            if (saleType == SaleCorporate)
            {
                bool savedDate =
                    options.SavedDate.HasValue && options.SavedDate.Value == date;

                if (!savedDate && !switches.AllowCorporate)
                {
                    result.Errors.Add("Corporate sales are not allowed (System Configuration › Allow Corporate Sale is OFF).");
                }

                if (result.Customer != null && !(result.Customer.IsCorporate && result.Customer.CustomerType == CustomerInbound))
                {
                    result.Errors.Add($"Corporate sale : '{result.Customer.DisplayName}' is not a Corporate / Institution customer (Customer Profiles).");
                }
            }
        }

        for (int i = 0; i < input.Count; i++)
        {
            CreateSalesInvoiceLineDto row =
                input[i];

            int lineNo =
                i + 1;

            if (!products.TryGetValue(row.ProductId, out ProductInfo? product))
            {
                result.Errors.Add($"Line {lineNo} : the item was not found. It may have been deleted.");

                continue;
            }

            if (!product.IsActive)
            {
                result.Errors.Add($"Line {lineNo} : '{product.ProductName}' is inactive.");
            }

            if (bikes)
            {
                long unitId =
                    row.MotorBikeUnitId ?? 0;

                if (unitId <= 0)
                {
                    result.Errors.Add($"Line {lineNo} : choose the chassis of '{product.ProductName}'.");

                    continue;
                }

                if (seenBikes.TryGetValue(unitId, out int firstBike))
                {
                    result.Errors.Add($"Line {lineNo} : this chassis is already on line {firstBike}.");

                    continue;
                }

                seenBikes[unitId] = lineNo;

                if (!bikeUnits.TryGetValue(unitId, out BikeUnit? bike))
                {
                    // The reason is in the errors already
                    continue;
                }

                if (bike.ProductId != product.ProductId)
                {
                    result.Errors.Add($"Line {lineNo} : chassis {bike.ChassisNo} is not a '{product.ProductName}'.");

                    continue;
                }

                result.Lines.Add(
                    new PricedLine
                    {
                        LineNo = lineNo,
                        Product = product,
                        Bike = bike,
                        GiftHold = AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.CleanHold(row.GiftHold),
                        MembershipCardId = (row.MembershipCardId ?? 0) > 0 ? row.MembershipCardId : null,
                        Quantity = 1m,
                        SpecialPercentTyped = row.SpecialDiscountPercent ?? 0m,
                        SpecialTkTyped = row.SpecialDiscountTk ?? 0m
                    });

                continue;
            }

            if (seen.TryGetValue(product.ProductId, out int first))
            {
                result.Errors.Add($"Line {lineNo} : '{product.ProductName}' is already on line {first}; change its quantity there.");

                continue;
            }

            seen[product.ProductId] = lineNo;

            if (!(row.Quantity > 0) || !IsMoney(row.Quantity) || row.Quantity > MaxMoney)
            {
                result.Errors.Add($"Line {lineNo} : quantity must be more than 0 with at most 2 decimals.");

                continue;
            }

            // Quotation - MB : whole bikes
            if (options.Quotation && Page.PageType == "MB" && row.Quantity != decimal.Truncate(row.Quantity))
            {
                result.Errors.Add($"Line {lineNo} : '{product.ProductName}' : the quantity of bikes must be a whole number.");

                continue;
            }

            result.Lines.Add(
                new PricedLine
                {
                    LineNo = lineNo,
                    Product = product,
                    Quantity = row.Quantity,
                    SpecialPercentTyped = row.SpecialDiscountPercent ?? 0m,
                    SpecialTkTyped = row.SpecialDiscountTk ?? 0m
                });
        }

        if (result.Lines.Count == 0)
        {
            return result;
        }

        //=======================================================
        // Stock : FIFO over the saleable batches on hand (locked
        // FOR UPDATE when posting)
        //=======================================================

        List<long> lineProductIds =
            result.Lines.Select(x => x.Product.ProductId).ToList();

        if (options.Posting)
        {
            await _context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"StockBatches\" WHERE \"ProductType\" = {0} AND \"ProductId\" = ANY({1}) FOR UPDATE",
                Page.PageType,
                lineProductIds.ToArray());
        }

        StockView stock =
            await StockAsync(
                warehouse.WarehouseId,
                lineProductIds,
                options.Posting,
                result.InvoiceDate);

        Dictionary<long, StockBatchesEntity>? lastBatches =
            null;

        Dictionary<long, (decimal Mrp, DateOnly Date, string SourceNo)>? currentMrps =
            null;

        foreach (PricedLine line in result.Lines)
        {
            string label =
                $"Line {line.LineNo} : '{line.Product.ProductName}'";

            // A gift accessory (Additional / Promotional) is kept for
            // the bikes : not sold unless the switch allows it
            if (line.Product.GiftUse.Length > 0 && !switches.AllowGiftSale)
            {
                result.Errors.Add($"{label} is a gift accessory ({line.Product.GiftUse}) : it is given with bikes and cannot be sold. To sell it, turn ON Allow Sale of Gift Accessories (System Configurations).");

                continue;
            }

            List<BatchStock> fifo =
                stock.Saleable.GetValueOrDefault(line.Product.ProductId)
                ?? new List<BatchStock>();

            // MB : only the bike's own batch
            if (line.Bike != null)
            {
                fifo =
                    fifo
                        .Where(x => x.Batch.StockBatchId == line.Bike.StockBatchId)
                        .ToList();

                if (fifo.Count == 0 || fifo.Sum(x => x.OnHand) < 1m)
                {
                    result.Errors.Add($"{label} : chassis {line.Bike.ChassisNo} is not on hand in {warehouse.WarehouseName} (or its batch has no MRP).");

                    continue;
                }
            }

            line.OnHand =
                fifo.Sum(x => x.OnHand);

            decimal left =
                line.Quantity;

            foreach (BatchStock held in fifo)
            {
                if (left <= 0m)
                {
                    break;
                }

                decimal take =
                    Math.Min(left, held.OnHand);

                if (take <= 0m)
                {
                    continue;
                }

                line.Slices.Add(
                    new Slice
                    {
                        Batch = held.Batch,
                        Quantity = take,
                        Mrp = held.Mrp,
                        UnitCost = held.Batch.UnitCost,
                        VatRate = held.Batch.SourceVatRate,
                        VatPerUnit = held.Batch.SourceVatPerUnit,
                        InventoryLedgerCode =
                            string.IsNullOrWhiteSpace(held.Batch.InventoryLedgerCode)
                                ? line.Product.InventoryLedgerCode
                                : held.Batch.InventoryLedgerCode.Trim()
                    });

                left -= take;
            }

            if (left > 0m)
            {
                line.StockShort = true;

                decimal unpriced =
                    stock.Unpriced.GetValueOrDefault(line.Product.ProductId);

                string unpricedNote =
                    unpriced > 0m
                        ? $" ({Qty(unpriced)} more without MRP cannot be sold)"
                        : string.Empty;

                if (!switches.AllowWithoutStock && !options.Quotation)
                {
                    result.Errors.Add($"{label} : only {Qty(line.OnHand)} {line.Product.Unit} in stock in {warehouse.WarehouseName}{unpricedNote}.");

                    continue;
                }

                lastBatches ??=
                    await LastBatchesAsync(lineProductIds);

                // Quotation : an item never in stock is quoted at its
                // MRP (card / price index), its cost unknown (0)
                StockBatchesEntity? last =
                    lastBatches.GetValueOrDefault(line.Product.ProductId);

                if (last == null && !options.Quotation)
                {
                    result.Errors.Add($"{label} has never been in stock : its cost is not known, so it cannot be sold without stock.");

                    continue;
                }

                Dictionary<long, decimal>? lineCardMrp =
                    await CardMrpsAsync(result.InvoiceDate, new[] { line.Product.ProductId });

                decimal mrp =
                    lineCardMrp != null
                        ? lineCardMrp.GetValueOrDefault(line.Product.ProductId)
                        : last?.Mrp ?? 0m;

                if (!(mrp > 0) && lineCardMrp == null)
                {
                    currentMrps ??=
                        await PriceIndexWriter.CurrentAsync(
                            _context,
                            Page.PageType,
                            lineProductIds);

                    mrp =
                        currentMrps.TryGetValue(line.Product.ProductId, out var current)
                            ? current.Mrp
                            : 0m;
                }

                if (!(mrp > 0))
                {
                    result.Errors.Add($"{label} has no MRP : price it first.");

                    continue;
                }

                line.Slices.Add(
                    new Slice
                    {
                        Batch = null,
                        Quantity = left,
                        Mrp = mrp,
                        UnitCost = last?.UnitCost ?? 0m,
                        VatRate = last?.SourceVatRate ?? 0m,
                        VatPerUnit = last?.SourceVatPerUnit ?? 0m,
                        InventoryLedgerCode = line.Product.InventoryLedgerCode
                    });

                line.Unallocated = left;

                if (!options.Quotation)
                {
                    result.Warnings.Add($"{label} : {Qty(left)} {line.Product.Unit} sold without stock (costed at the last batch {last!.BatchNo}){unpricedNote}.");
                }
            }
        }

        // Lines without their slices (refused) stop here
        if (result.Lines.Any(x => x.Slices.Sum(s => s.Quantity) != x.Quantity))
        {
            return result;
        }

        //=======================================================
        // Price : batch MRP or the line's lowest, price edit
        //=======================================================

        for (int i = 0; i < result.Lines.Count; i++)
        {
            PricedLine line =
                result.Lines[i];

            CreateSalesInvoiceLineDto row =
                input[line.LineNo - 1];

            string label =
                $"Line {line.LineNo} : '{line.Product.ProductName}'";

            decimal lowest =
                line.Slices.Min(x => x.Mrp);

            line.Mrp = lowest;

            line.MrpCount =
                line.Slices.Select(x => x.Mrp).Distinct().Count();

            line.HasMixedMrp =
                line.MrpCount > 1;

            foreach (Slice slice in line.Slices)
            {
                slice.Price =
                    switches.SellAtBatchMrp
                        ? slice.Mrp
                        : lowest;
            }

            decimal typed =
                row.UnitPrice ?? 0m;

            if (typed > 0m && line.Slices.Any(x => x.Price != typed))
            {
                // Edit Price raises only (owner 2026-11-11) : above
                // the highest MRP of the line's batches
                decimal highest =
                    line.Slices.Max(x => x.Mrp);

                if (!switches.AllowPriceEdit)
                {
                    result.Errors.Add($"{label} : the price cannot be changed (System Configuration › Edit Price is OFF).");
                }
                else if (!Taka.IsWhole(typed))
                {
                    result.Errors.Add($"{label} : the price must be whole taka (no paisa).");
                }
                else if (typed < highest)
                {
                    result.Errors.Add($"{label} : Edit Price can only raise the price above the MRP ({Amount(highest)}); give a reduction as a Special Discount.");
                }
                else if (typed == highest)
                {
                    // the MRP itself : no edit
                }
                else if (switches.MaxPriceEditPercent.HasValue
                         && typed > Money(highest * (1m + switches.MaxPriceEditPercent.Value / 100m)))
                {
                    result.Errors.Add($"{label} : the price can be at most {switches.MaxPriceEditPercent.Value:0.##}% above the MRP (highest {Amount(Money(highest * (1m + switches.MaxPriceEditPercent.Value / 100m)))}).");
                }
                else
                {
                    line.PriceEdited = true;

                    foreach (Slice slice in line.Slices)
                    {
                        slice.Price = typed;
                    }
                }
            }

            foreach (Slice slice in line.Slices)
            {
                slice.Gross =
                    Money(slice.Quantity * slice.Price);
            }

            line.Gross =
                line.Slices.Sum(x => x.Gross);


            line.UnitPrice =
                line.PriceEdited
                    ? typed
                    : decimal.Round(line.Gross / line.Quantity, 4, MidpointRounding.AwayFromZero);

            // "6 @ 500.00 + 4 @ 550.00" (consecutive batches at the
            // same price together)
            List<(decimal Quantity, decimal Price)> parts =
                new();

            foreach (Slice slice in line.Slices)
            {
                if (parts.Count > 0 && parts[^1].Price == slice.Price)
                {
                    parts[^1] = (parts[^1].Quantity + slice.Quantity, slice.Price);
                }
                else
                {
                    parts.Add((slice.Quantity, slice.Price));
                }
            }

            line.MrpText =
                Limit(
                    parts.Select(x => x.Price).Distinct().Count() > 1
                        ? string.Join(" + ", parts.Select(x => $"{Qty(x.Quantity)} @ {Amount(x.Price)}"))
                        : Amount(parts[0].Price),
                    200);
        }

        //=======================================================
        // Discount 1 : campaign OR membership (the better one)
        //=======================================================

        MembershipChoice? membership =
            result.Membership;

        List<CampaignOffer> campaigns =
            await LiveCampaignsAsync(date, dto.BranchId);

        Dictionary<long, (long CategoryId, long SubCategoryId, long? BrandId, string CategoryType)> places =
            campaigns.Count > 0
                ? await ProductPlacesAsync(result.Lines.Select(x => x.Product.ProductId).Distinct().ToList())
                : new();

        // owner 2026-12-24 : VAT on top is charged at the rate of the
        // Sales VAT page (by product type : Spare Parts, Lubricants,
        // Accessories), as on the workshop bill and the cafe - also
        // for stock bought without VAT. The VAT paid at source stays
        // the batch's. Inside the price : the batch's rate, as before.
        Dictionary<string, decimal> topRates =
            new(StringComparer.OrdinalIgnoreCase);

        Dictionary<long, (long CategoryId, long SubCategoryId, long? BrandId, string CategoryType)> topPlaces =
            places;

        if (result.VatOnTop)
        {
            if (topPlaces.Count == 0)
            {
                topPlaces =
                    await ProductPlacesAsync(result.Lines.Select(x => x.Product.ProductId).Distinct().ToList());
            }

            topRates =
                (await _context
                    .Set<AppCore.Domain.Entities.VatManagement.VatSetup.SalesVat>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.Status && x.EffectiveFrom <= date && x.ValidTo >= date)
                    .OrderByDescending(x => x.EffectiveFrom)
                    .Select(x => new { x.VatType, x.VatRate })
                    .ToListAsync())
                .GroupBy(x => (x.VatType ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase)
                .ToDictionary(x => x.Key, x => x.First().VatRate, StringComparer.OrdinalIgnoreCase);
        }

        foreach (PricedLine line in result.Lines)
        {
            decimal memberAmount =
                membership == null
                    ? 0m
                    : decimal.Round(line.Gross * membership.Percent / 100m, 0, MidpointRounding.AwayFromZero);

            (CampaignOffer? campaign, decimal campaignAmount) =
                campaigns.Count > 0 && places.TryGetValue(line.Product.ProductId, out var place)
                    ? BestCampaign(campaigns, place, line.Product.ProductId, line.Quantity, line.Gross)
                    : (null, 0m);

            if (campaign != null && campaignAmount > 0m && campaignAmount >= memberAmount)
            {
                line.DiscountSource = SourceCampaign;
                line.CmPercent = line.Gross > 0m ? Math.Round(campaignAmount * 100m / line.Gross, 2) : 0m;
                line.CmAmount = campaignAmount;
                line.OfferId = campaign.CampaignId;
                line.OfferNo = campaign.OfferNo;
                line.CampaignLedger = campaign.LedgerCode;
                line.CampaignFundedBy = campaign.FundedBy;
                line.DiscountLabel = Limit($"Offer {campaign.OfferNo} {campaign.Name}", 100);

                if (campaign.LedgerIssue.Length > 0 && !result.Errors.Contains(campaign.LedgerIssue))
                {
                    result.Errors.Add(campaign.LedgerIssue);
                }
            }
            else if (membership != null && memberAmount > 0m)
            {
                line.DiscountSource = SourceMembership;
                line.CmPercent = membership.Percent;
                line.CmAmount = memberAmount;
                line.DiscountLabel = Limit($"Membership {membership.CardName} {line.CmPercent:0.##}%", 100);
            }
        }

        if (membership != null
            && result.Lines.Any(x => x.DiscountSource == SourceMembership)
            && membership.DiscountLedgerCode.Length == 0)
        {
            result.Errors.Add($"Membership card '{membership.CardName}' has no Discount ledger (Membership Cards).");
        }

        //=======================================================
        // Discount 2 : special (line % or invoice % / Tk)
        //=======================================================

        string specialType =
            new[] { SpecialNone, SpecialPercent, SpecialAmount }
                .FirstOrDefault(x => string.Equals(x, (dto.InvoiceSpecialType ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? (string.IsNullOrWhiteSpace(dto.InvoiceSpecialType) ? SpecialNone : string.Empty);

        if (specialType.Length == 0)
        {
            result.Errors.Add("Invoice special discount must be None, Percent or Amount.");

            specialType = SpecialNone;
        }

        decimal specialValue =
            specialType == SpecialNone
                ? 0m
                : dto.InvoiceSpecialValue;

        if (specialType != SpecialNone && specialValue == 0m)
        {
            specialType = SpecialNone;
        }

        result.SpecialType = specialType;

        result.SpecialValue = specialValue;

        bool lineSpecial =
            result.Lines.Any(x => x.SpecialPercentTyped != 0m || x.SpecialTkTyped != 0m);

        bool anySpecial =
            lineSpecial || specialType != SpecialNone;

        decimal? maxSpecial =
            switches.MaxDiscountPercent;

        if (anySpecial)
        {
            if (!switches.AllowDiscount)
            {
                result.Errors.Add("A special discount cannot be given (System Configuration › Special Discount is OFF).");
            }

            if (!options.CanSpecial)
            {
                result.Errors.Add($"You do not have the \"{ActivitySpecial}\" permission.");
            }

            if (lineSpecial && specialType != SpecialNone)
            {
                result.Errors.Add("Use either line special discounts or the invoice special discount, not both.");
            }
        }

        // One method for the whole invoice (owner 2026-11-11) :
        // a price raise (Edit Price) OR line % OR the invoice
        // special (OR the fractional discount, checked below)
        bool priceEdit =
            result.Lines.Any(x => x.PriceEdited);

        if (priceEdit && anySpecial)
        {
            result.Errors.Add("Use one method for the invoice : a price raise (Edit Price), the line special %, or the invoice special discount, not two together.");
        }

        List<decimal> bases =
            result.Lines.Select(x => x.Gross - x.CmAmount).ToList();

        decimal baseTotal =
            bases.Sum();

        if (lineSpecial && specialType == SpecialNone)
        {
            for (int i = 0; i < result.Lines.Count; i++)
            {
                PricedLine line =
                    result.Lines[i];

                decimal percent =
                    line.SpecialPercentTyped;

                decimal tk =
                    line.SpecialTkTyped;

                if (percent != 0m && tk != 0m)
                {
                    result.Errors.Add($"Line {line.LineNo} : give the special discount in % or in Tk, not both.");

                    continue;
                }

                // Tk on the line (owner 2026-11-11)
                if (tk != 0m)
                {
                    if (tk < 0m || !Taka.IsWhole(tk))
                    {
                        result.Errors.Add($"Line {line.LineNo} : special discount Tk must be more than 0, in whole taka (no paisa).");
                    }
                    else if (tk > bases[i])
                    {
                        result.Errors.Add($"Line {line.LineNo} : special discount ({Amount(tk)}) cannot be more than the line ({Amount(bases[i])}).");
                    }
                    else if (maxSpecial.HasValue && bases[i] > 0m && tk * 100m > maxSpecial.Value * bases[i])
                    {
                        result.Errors.Add($"Line {line.LineNo} : special discount is {Money(tk * 100m / bases[i]):0.##}% of the line; at most {maxSpecial.Value:0.##}% is allowed.");
                    }
                    else
                    {
                        line.SpecialAmount =
                            tk;
                    }

                    continue;
                }

                if (percent == 0m)
                {
                    continue;
                }

                if (percent < 0m || percent > 100m || !IsMoney(percent))
                {
                    result.Errors.Add($"Line {line.LineNo} : special discount % must be more than 0 and at most 100 with 2 decimals.");

                    continue;
                }

                if (maxSpecial.HasValue && percent > maxSpecial.Value)
                {
                    result.Errors.Add($"Line {line.LineNo} : special discount can be at most {maxSpecial.Value:0.##}%.");

                    continue;
                }

                line.SpecialAmount =
                    decimal.Round(bases[i] * percent / 100m, 0, MidpointRounding.AwayFromZero);
            }
        }
        else if (specialType == SpecialPercent)
        {
            if (specialValue < 0m || specialValue > 100m || !IsMoney(specialValue))
            {
                result.Errors.Add("Invoice special discount % must be more than 0 and at most 100 with 2 decimals.");
            }
            else if (maxSpecial.HasValue && specialValue > maxSpecial.Value)
            {
                result.Errors.Add($"Special discount can be at most {maxSpecial.Value:0.##}%.");
            }
            else
            {
                List<decimal> shares =
                    Spread(decimal.Round(baseTotal * specialValue / 100m, 0, MidpointRounding.AwayFromZero), bases, false);

                for (int i = 0; i < result.Lines.Count; i++)
                {
                    result.Lines[i].SpecialAmount = shares[i];
                }
            }
        }
        else if (specialType == SpecialAmount)
        {
            if (specialValue < 0m || !Taka.IsWhole(specialValue))
            {
                result.Errors.Add("Invoice special discount must be more than 0, in whole taka (no paisa).");
            }
            else if (specialValue > baseTotal)
            {
                result.Errors.Add($"Invoice special discount ({Amount(specialValue)}) cannot be more than the invoice ({Amount(baseTotal)}).");
            }
            else if (maxSpecial.HasValue && baseTotal > 0m && specialValue * 100m > maxSpecial.Value * baseTotal)
            {
                result.Errors.Add($"Special discount is {Money(specialValue * 100m / baseTotal):0.##}% of the invoice; at most {maxSpecial.Value:0.##}% is allowed.");
            }
            else
            {
                List<decimal> shares =
                    Spread(specialValue, bases, false);

                for (int i = 0; i < result.Lines.Count; i++)
                {
                    result.Lines[i].SpecialAmount = shares[i];
                }
            }
        }

        // MB (owner 2026-11-29) : the switch Value is a Taka limit
        // for the whole invoice, however the discount was typed
        if (anySpecial && switches.MaxDiscountTk.HasValue)
        {
            decimal specialTotal =
                result.Lines.Sum(x => x.SpecialAmount);

            if (specialTotal > switches.MaxDiscountTk.Value)
            {
                result.Errors.Add($"Special discount is {Amount(specialTotal)}; at most Tk {Amount(switches.MaxDiscountTk.Value)} is allowed on an invoice (System Configuration › Special Discount).");
            }
        }

        //=======================================================
        // Net, VAT (Case A), cost, below cost
        //=======================================================

        Dictionary<long, List<OpenAdjustment>> adjustments =
            await OpenAdjustmentsAsync(
                result.Lines
                    .SelectMany(x => x.Slices)
                    .Where(x => x.Batch != null)
                    .Select(x => x.Batch!.StockBatchId)
                    .Distinct()
                    .ToList());

        // What the earlier lines of this invoice already take from a
        // batch (units, value) : two chassis lines of one batch must not
        // both be costed as if the other was not there, or the batch's
        // last taka goes below zero (CK_StockBatches_Quantities)
        Dictionary<long, (decimal Units, decimal Value)> takenHere =
            new();

        // MB : the card DP of each bike on the invoice date (the card
        // that gives the selling MRP) for the VAT payable
        Dictionary<long, decimal> cardDps =
            Page.PageType == "MB" && result.VatApplicable
                ? (await MotorBikeCardPrices.MrpAsync(
                        _context,
                        result.InvoiceDate,
                        result.Lines.Select(x => x.Product.ProductId).Distinct().ToList()))
                    .ToDictionary(x => x.Key, x => x.Value.Dp)
                : new Dictionary<long, decimal>();

        // VAT on what the customer pays : SP / AC always (owner
        // 2026-12-17); MB only while the switch VAT On Net Price -
        // Motor Bikes is ON (not found / OFF = on the full MRP)
        string? vatOnNetSwitch = Page.SwitchVatOnNetPrice;

        bool vatOnNet =
            Page.PageType != "MB"
            || (!string.IsNullOrWhiteSpace(vatOnNetSwitch)
                && await _context
                    .Set<SystemConfigurationsEntity>()
                    .AsNoTracking()
                    .AnyAsync(x => x.ConfigurationCode == vatOnNetSwitch && !x.IsDeleted && x.IsEnabled));

        foreach (PricedLine line in result.Lines)
        {
            string label =
                $"Line {line.LineNo} : '{line.Product.ProductName}'";

            line.Net =
                line.Gross - line.CmAmount - line.SpecialAmount;

            if (line.Net < 0m)
            {
                result.Errors.Add($"{label} : the discounts are more than the price.");
            }

            if (result.VatApplicable)
            {
                // on top : the price holds no VAT, so the rate is taken
                // on it, not out of it
                // (the type of the product : an accessories page sells
                // accessories, a spare parts page parts or lubricants)
                string topType =
                    Page.PageType == "AC"
                        ? "Accessories"
                        : topPlaces.TryGetValue(line.Product.ProductId, out var topPlace) && topPlace.CategoryType == TypeLubricants
                            ? TypeLubricants
                            : "Spare Parts";

                decimal topRate =
                    result.VatOnTop
                        ? topRates.GetValueOrDefault(topType)
                        : 0m;

                decimal vatOnGross =
                    result.VatOnTop
                        ? line.Gross * topRate / 100m
                        : line.Slices.Sum(x => x.Gross * x.VatRate / (100m + x.VatRate));

                // VAT on what the customer pays : a discount takes its
                // share of the VAT with it
                if (vatOnNet && line.Gross > 0m && line.Net >= 0m)
                {
                    vatOnGross = vatOnGross * line.Net / line.Gross;

                    line.VatOnNet = true;
                }

                line.VatInside =
                    decimal.Round(vatOnGross, 0, MidpointRounding.AwayFromZero);

                line.VatOnTop =
                    result.VatOnTop ? line.VatInside : 0m;

                line.BaseVat =
                    decimal.Round(line.Slices.Sum(x => x.Quantity * x.VatPerUnit), 0, MidpointRounding.AwayFromZero);

                line.VatRate =
                    result.VatOnTop
                        ? topRate
                        : decimal.Round(line.Slices.Max(x => x.VatRate), 2, MidpointRounding.AwayFromZero);

                // MB : VAT payable = VAT inside the price - VAT inside
                // the card DP (the price card's "VAT Payable")
                if (Page.PageType == "MB")
                {
                    decimal dp =
                        cardDps.GetValueOrDefault(line.Product.ProductId);

                    line.VatInDp =
                        dp > 0m && line.VatRate > 0m
                            ? decimal.Round(line.Quantity * dp * line.VatRate / (100m + line.VatRate), 0, MidpointRounding.AwayFromZero)
                            : 0m;

                    line.VatPayable =
                        dp > 0m
                            ? Math.Max(line.VatInside - line.VatInDp, 0m)
                            : 0m;

                    if (!(dp > 0m) && line.VatInside > 0m && !options.Quotation)
                    {
                        result.Errors.Add($"{label} : no DP on the price card for the invoice date, the VAT payable cannot be worked out (Product Pricing - Motor Bikes).");
                    }
                }
            }

            foreach (Slice slice in line.Slices)
            {
                if (slice.Batch == null)
                {
                    slice.Cost =
                        decimal.Round(slice.Quantity * slice.UnitCost, 0, MidpointRounding.AwayFromZero);

                    continue;
                }

                StockBatchesEntity batch =
                    slice.Batch;

                (decimal Units, decimal Value) taken =
                    takenHere.GetValueOrDefault(batch.StockBatchId);

                decimal unitsLeft =
                    batch.QuantityOnHand + batch.QuantityInTransit - taken.Units;

                decimal valueLeft =
                    Math.Max(batch.RemainingValue - taken.Value, 0m);

                // The batch's last units take what is left of its value
                slice.Cost =
                    slice.Quantity >= unitsLeft
                        ? valueLeft
                        : Math.Min(decimal.Round(slice.Quantity * batch.UnitCost, 0, MidpointRounding.AwayFromZero), valueLeft);

                takenHere[batch.StockBatchId] =
                    (taken.Units + slice.Quantity, taken.Value + slice.Cost);

                slice.PaShare =
                    AdjustmentShare(
                        adjustments.GetValueOrDefault(batch.StockBatchId),
                        slice.Quantity);
            }

            line.Cost =
                line.Slices.Sum(x => x.Cost);

            line.PaShare =
                line.Slices.Sum(x => x.PaShare);

            // VAT on the net : the VAT inside is the VAT of the net already
            line.NetExclVat =
                result.VatOnTop
                    ? line.Net
                    : vatOnNet
                    ? line.Net - line.VatInside
                    : line.Gross > 0m
                        ? line.Net - decimal.Round(line.Net * line.VatInside / line.Gross, 0, MidpointRounding.AwayFromZero)
                        : line.Net;

            decimal cost =
                line.Cost + line.PaShare;

            if (line.NetExclVat < cost)
            {
                line.BelowCost = true;

                line.BelowCostMessage =
                    $"{label} sells below cost (net {Amount(line.NetExclVat)} excl. VAT, cost {Amount(cost)}).";

                if (switches.BlockBelowCost && !options.Quotation)
                {
                    result.Errors.Add(line.BelowCostMessage + " System Configuration › Block Sale Below Cost is ON.");
                }
                else
                {
                    result.Warnings.Add(line.BelowCostMessage);
                }
            }
        }

        //=======================================================
        // Discount 3 : fractional (owner 2026-11-11) : the Tk typed
        // on the invoice (Allow Fractional Discount ON, at most its
        // Value), spread over the lines by value. Never together
        // with a special discount or a price edit.
        //=======================================================

        decimal totalNet =
            result.Lines.Sum(x => x.Net);

        decimal fractional =
            dto.FractionalDiscount;

        if (fractional != 0m)
        {
            if (!switches.RoundDown)
            {
                result.Errors.Add("A fractional discount cannot be given (System Configuration › Fractional Discount is OFF).");

                fractional = 0m;
            }
            else if (fractional < 0m || !Taka.IsWhole(fractional))
            {
                result.Errors.Add("Fractional discount must be more than 0, in whole taka (no paisa).");

                fractional = 0m;
            }
            else if (switches.MaxFractional.HasValue && fractional > switches.MaxFractional.Value)
            {
                result.Errors.Add($"Fractional discount can be at most {Amount(switches.MaxFractional.Value)} (System Configuration › Fractional Discount).");

                fractional = 0m;
            }
            else if (fractional >= totalNet)
            {
                result.Errors.Add($"Fractional discount ({Amount(fractional)}) must be less than the invoice ({Amount(totalNet)}).");

                fractional = 0m;
            }
            else if (anySpecial || priceEdit)
            {
                result.Errors.Add("A fractional discount cannot be given together with a special discount or a price raise : use one of them.");

                fractional = 0m;
            }
        }

        List<decimal> fractions =
            Spread(
                fractional,
                result.Lines.Select(x => x.Net).ToList(),
                true);

        for (int i = 0; i < result.Lines.Count; i++)
        {
            PricedLine line =
                result.Lines[i];

            line.FractionalShare = fractions[i];

            // VAT on top : the customer pays it with the line
            line.LineTotal = line.Net - line.FractionalShare + line.VatOnTop;
        }

        //=======================================================
        // Totals
        //=======================================================

        result.TotalQuantity = result.Lines.Sum(x => x.Quantity);
        result.Gross = result.Lines.Sum(x => x.Gross);
        result.CampaignDiscount = result.Lines.Where(x => x.DiscountSource == SourceCampaign).Sum(x => x.CmAmount);
        result.MembershipDiscount = result.Lines.Where(x => x.DiscountSource == SourceMembership).Sum(x => x.CmAmount);
        result.SpecialDiscount = result.Lines.Sum(x => x.SpecialAmount);
        result.FractionalDiscount = result.Lines.Sum(x => x.FractionalShare);
        result.InvoiceTotal = result.Lines.Sum(x => x.LineTotal);

        // MB : registration on the invoice (Registration
        // Configuration on the invoice date) : added to the total;
        // no VAT, no discount
        if (Page.PageType == "MB")
        {
            result.Registration =
                await RegistrationOnInvoice.ChooseAsync(
                    _context,
                    dto.RegistrationTypeId,
                    dto.RegistrationAmount,
                    dto.RegistrationPartialAmount,
                    dto.RegistrationUnitIds,
                    result.Lines
                        .Where(x => x.Bike != null)
                        .Select(x => (x.Bike!.MotorBikeUnitId, x.Product.ProductId))
                        .ToList(),
                    result.SaleType == SaleCorporate,
                    switches.AllowRegistration,
                    date,
                    result.Errors);

            result.InvoiceTotal += result.Registration?.Total ?? 0m;
        }

        // MB : Membership Fees (owner 2026-12-04) : the fee of each
        // paid Membership Card picked for a bike is added to the
        // total like the registration - no VAT, no discount; it is
        // collected by the invoice's own payment. Switch 0122 OFF :
        // no fee (and no membership at the post).
        if (Page.PageType == "MB"
            && result.Lines.Any(x => x.Bike != null && (x.MembershipCardId ?? 0) > 0)
            && await AppCore.Infrastructure.Platform.Sales.MembershipSaleLink.OnAsync(_context))
        {
            Dictionary<long, decimal> cardFees =
                (await new AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment.MembershipStatusRepository(_context)
                    .CardsForSaleAsync())
                .ToDictionary(x => x.MembershipCardId, x => x.FeeAmount);

            foreach (PricedLine line in result.Lines.Where(x => x.Bike != null && (x.MembershipCardId ?? 0) > 0))
            {
                if (!cardFees.TryGetValue(line.MembershipCardId!.Value, out decimal cardFee))
                {
                    result.Errors.Add(
                        $"Line {line.LineNo} : the Membership Card picked for chassis {line.Bike!.ChassisNo} is inactive or has no active policy - pick another card or clear it.");

                    continue;
                }

                line.MembershipFee =
                    decimal.Round(Math.Max(0m, cardFee), 2, MidpointRounding.AwayFromZero);
            }

            result.MembershipFeeTotal = result.Lines.Sum(x => x.MembershipFee);

            result.InvoiceTotal += result.MembershipFeeTotal;
        }

        result.VatInside = result.Lines.Sum(x => x.VatInside);
        result.BaseVat = result.Lines.Sum(x => x.BaseVat);
        result.Cost = result.Lines.Sum(x => x.Cost);

        if (result.InvoiceTotal > MaxMoney)
        {
            result.Errors.Add("The invoice total is too large.");
        }

        //=======================================================
        // Payments (Payment Desk rows)
        //=======================================================

        List<ReceiptVoucherDebitDto> rows =
            dto.Payments ?? new List<ReceiptVoucherDebitDto>();

        // EMI row (2026-11-22) : taken here, on an invoice with
        // payment term EMI (the single source of EMI). SP / AC too
        // (owner 2026-12-02); the page's switch is checked with the
        // payment term below.
        bool emiAsked =
            !options.Quotation
            &&
            string.Equals((dto.PaymentTerm ?? string.Empty).Trim(), TermEmi, StringComparison.OrdinalIgnoreCase);

        for (int i = 0; i < rows.Count; i++)
        {
            ReceiptVoucherDebitDto row =
                rows[i];

            int no =
                i + 1;

            bool emiRow =
                string.Equals((row.Mode ?? string.Empty).Trim(), "EMI", StringComparison.OrdinalIgnoreCase);

            string mode =
                emiRow
                    ? (emiAsked ? "EMI" : string.Empty)
                    : PaymentModes.FirstOrDefault(x => string.Equals(x, (row.Mode ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
                      ?? string.Empty;

            if (mode.Length == 0)
            {
                result.Errors.Add(
                    emiRow
                        ? $"Payment {no} : EMI is taken only on an invoice with payment term EMI."
                        : $"Payment {no} : unknown receipt mode '{row.Mode}'.");

                continue;
            }

            if (!(row.Amount > 0m) || !Taka.IsWhole(row.Amount) || row.Amount > MaxMoney)
            {
                result.Errors.Add($"Payment {no} ({mode}) : amount must be more than 0, in whole taka (no paisa).");

                continue;
            }

            DateOnly? checkDate =
                null;

            if (mode == "Check")
            {
                if (!TryParseDate(row.CheckDate, out DateOnly parsed))
                {
                    result.Errors.Add($"Payment {no} (Check) : Check Date is required (yyyy-MM-dd).");

                    continue;
                }

                checkDate = parsed;
            }

            result.Payments.Add(
                new TPayment
                {
                    LineNo = result.Payments.Count + 1,
                    Mode = mode,
                    LedgerType = Limit(row.LedgerType, 20),
                    SubGroupCode = Limit(row.SubGroupCode, 40),
                    SubGroupName = Limit(row.SubGroupName, 200),
                    LedgerCode = Limit(row.LedgerCode, 30),
                    LedgerName = Limit(row.LedgerName, 250),
                    AccountId = row.AccountId,
                    Amount = row.Amount,
                    ShortNotes = Limit(row.ShortNotes, 250),
                    ChargePercent = row.ChargePercent,
                    ChargeAmount = row.ChargeAmount,
                    ChargeBorneBy = Limit(row.ChargeBorneBy, 20),
                    CardSetupId = row.CardSetupId,
                    CardName = Limit(row.CardName, 200),
                    TransactionRef = Limit(row.TransactionRef, 100),
                    TenureMonths = emiRow ? row.TenureMonths : 0,
                    InterestPercent = emiRow ? row.InterestPercent : 0m,
                    InterestAmount = emiRow ? row.InterestAmount : 0m,
                    TotalCharged = emiRow ? row.TotalCharged : 0m,
                    // the customer's part, on top (the scheme and
                    // its claim are set below by the server)
                    CustomerChargeAmount = emiRow ? decimal.Round(row.CustomerChargeAmount, 2) : 0m,
                    CustomerInterestAmount = emiRow ? decimal.Round(row.CustomerInterestAmount, 2) : 0m,
                    // the PICKED scheme and the typed interest of its
                    // tenure (checked below)
                    EmiSchemeCode = emiRow ? Limit(row.EmiSchemeCode, 20) : string.Empty,
                    EmiSchemeInterestAmount = emiRow ? decimal.Round(row.EmiSchemeInterestAmount, 2) : 0m,
                    CheckNo = Limit(row.CheckNo, 50),
                    CheckDate = checkDate,
                    CheckBank = Limit(row.CheckBank, 200)
                });
        }

        // EMI row : the EMI Reimbursement Scheme and its claim
        await PriceEmiSchemeAsync(result, date);

        result.Paid =
            result.Payments.Sum(x => x.Amount);

        // Made from a Sales Quotation (Convert to Invoice)
        if (!options.Quotation && dto.QuotationId is > 0)
        {
            await PriceQuotationLinkAsync(dto.QuotationId.Value, result, options);
        }

        // Quotation : no payment, booking, payment term or credit
        // rule (asked when it becomes an invoice)
        if (options.Quotation)
        {
            result.Paid = 0m;
            result.Due = result.InvoiceTotal;

            return result;
        }

        // MB : a booking's advance (already on the customer's ledger)
        // counts as paid
        // (several bookings of the customer : their advances add up)
        List<long> bookingIds =
            dto.BookingIds is { Count: > 0 }
                ? dto.BookingIds.Where(x => x > 0).Distinct().ToList()
                : BookingIdList(dto.BookingId, null);

        if (bookingIds.Count > MaxBookingsPerInvoice)
        {
            result.Errors.Add($"Booking : at most {MaxBookingsPerInvoice} bookings on one invoice.");
        }
        else
        {
            foreach (long bookingId in bookingIds)
            {
                await PriceBookingAsync(bookingId, result, options);
            }
        }

        // MB : Exchange - the customer's old bike (a posted Purchase -
        // Used Bikes, on his ledger already) counts as paid
        if (dto.ExchangePurchaseId is > 0)
        {
            await PriceExchangeAsync(dto.ExchangePurchaseId.Value, result, options);
        }

        result.Due =
            result.InvoiceTotal - result.Paid - result.BookingAdvance - result.ExchangeAmount;

        if (result.BookingAdvance > result.InvoiceTotal)
        {
            result.Errors.Add($"The booking advance ({Amount(result.BookingAdvance)}) is more than the invoice total ({Amount(result.InvoiceTotal)}) : refund the difference from the booking first, or add to the invoice.");
        }
        else if (result.Paid > result.InvoiceTotal - result.BookingAdvance - result.ExchangeAmount)
        {
            result.Errors.Add(
                result.ExchangeAmount > 0m
                    ? $"Paid ({Amount(result.Paid)}) is more than the balance after the exchange value ({Amount(result.InvoiceTotal - result.BookingAdvance - result.ExchangeAmount)}); no change is given."
                    : result.BookingAdvance > 0m
                    ? $"Paid ({Amount(result.Paid)}) is more than the balance after the booking advance ({Amount(result.InvoiceTotal - result.BookingAdvance)}); no change is given."
                    : $"Paid ({Amount(result.Paid)}) is more than the invoice total ({Amount(result.InvoiceTotal)}); no change is given.");
        }

        // The Receipt Voucher rules for each row (accounts, modes,
        // check / MFS / POS details, charges)
        if (result.Paid > 0m
            && result.Customer != null
            && !string.IsNullOrWhiteSpace(result.Customer.ReceivableLedgerCode)
            && result.Payments.Count == rows.Count)
        {
            try
            {
                await _receiptVouchers.ValidateAsync(
                    ReceiptOf(
                        date,
                        result.Period.BranchId,
                        options.InvoiceNo,
                        result.Customer.DisplayName,
                        result.Customer.ReceivableLedgerCode,
                        result.Paid,
                        result.Payments));
            }
            catch (InvalidOperationException ex)
            {
                result.Errors.Add($"Payment : {ex.Message}");
            }
        }

        //=======================================================
        // Payment term (2026-11-10)
        //   Cash   : fully paid on the invoice
        //   Credit : the balance goes to the receivable (rules
        //            below)
        //   EMI    : MB; fully paid on the invoice : the down
        //            payment (if any) + the EMI row on Checkout,
        //            through the EMI account (2026-11-22; before,
        //            the balance was left for a Receipt Voucher);
        //            a named customer
        //   ''     : saved before the terms : the old rule
        //=======================================================

        string term =
            (dto.PaymentTerm ?? string.Empty).Trim();

        term =
            string.Equals(term, TermCash, StringComparison.OrdinalIgnoreCase) ? TermCash
            : string.Equals(term, TermCredit, StringComparison.OrdinalIgnoreCase) ? TermCredit
            : string.Equals(term, TermEmi, StringComparison.OrdinalIgnoreCase) ? TermEmi
            : string.Empty;

        result.PaymentTerm =
            term;

        // Credit sale : the amount left on credit is chosen on the
        // Credit Sale pop-up; the rest is collected on Checkout
        // (0 = the whole balance : the old rule)
        if (term == TermCredit)
        {
            decimal creditAmount =
                decimal.Round(Math.Max(0m, dto.CreditAmount), 2, MidpointRounding.AwayFromZero);

            result.CreditAmount =
                creditAmount;

            // A credit sale never takes the registration in parts :
            // the fees are in the invoice total in full (the credit
            // limit counts them)
            if (result.Registration != null && result.Registration.Partial > 0m)
            {
                result.Errors.Add("Credit sale : the registration fees are taken in full - turn Partial Payment off on Registration.");
            }

            if (creditAmount > 0m && result.Due > creditAmount)
            {
                result.Errors.Add($"Credit sale : {Amount(creditAmount)} is on credit - collect {Amount(result.InvoiceTotal - creditAmount)} on Checkout ({Amount(result.Due - creditAmount)} more).");
            }
        }
        bool emiTerm =
            term == TermEmi;

        // Daily Cash Remittance (owner 2026-12-02) : with the page's
        // switch ON, no new sale while cash of an earlier day (above
        // the float) is still not sent to the Central Cash
        if (!options.Quotation)
        {
            string cashBlock =
                await AppCore.Infrastructure.Platform.Accounting.CashRemittanceRules.BlockTextAsync(
                    _context,
                    dto.BranchId,
                    Page.PageType,
                    BusinessToday());

            if (cashBlock.Length > 0)
            {
                result.Errors.Add(cashBlock);
            }
        }

        if (term == TermCash && result.Due > 0m)
        {
            result.Errors.Add($"Cash sale : collect the full {Amount(result.InvoiceTotal)} through Checkout ({Amount(result.Due)} left), or choose Credit.");
        }

        if (emiTerm)
        {
            // EMI Management off for this company : no new EMI sale
            // (EMI sales made before keep their dues and receipts)
            if (AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOff(AppCore.Application.Platform.Tenancy.ModuleKeys.Emi))
            {
                result.Errors.Add("EMI : EMI sales are not part of this company's package. Choose Cash or Credit.");
            }

            // EMI type : Credit Card EMI (the bank pays, the EMI row
            // on Checkout) or In-House EMI (2026-11-24 : the company
            // finances the balance on an EMI Plan)
            string emiType =
                (dto.EmiType ?? string.Empty).Trim();

            bool inHouse =
                string.Equals(emiType, EmiTypeInHouse, StringComparison.OrdinalIgnoreCase);

            bool emiModuleOn =
                AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(AppCore.Application.Platform.Tenancy.ModuleKeys.Emi);

            // SP / AC (owner 2026-12-02) : Credit Card EMI only, on
            // the page's own switch
            if (emiModuleOn && Page.PageType != "MB")
            {
                if (inHouse)
                {
                    result.Errors.Add("In-House EMI : only motor bikes are sold on In-House EMI. Choose Credit Card EMI.");
                }
                else if (!switches.AllowCreditCardEmi)
                {
                    result.Errors.Add("Credit Card EMI sale is not allowed (System Configuration \u203A Allow Credit Card EMI is OFF).");
                }
            }

            // Each EMI sale type has its own switch (2026-11-27)
            if (emiModuleOn && Page.PageType == "MB")
            {
                // (2026-11-28) EMI Basic or Read-only : no In-House EMI
                if (inHouse && !AppCore.Application.Platform.Tenancy.ModuleSwitch.IsFullWorking(AppCore.Application.Platform.Tenancy.ModuleKeys.Emi))
                {
                    result.Errors.Add("In-House EMI is not part of this company's package (EMI Basic : Credit Card EMI only).");
                }
                else if (inHouse && !switches.AllowInHouseEmi)
                {
                    result.Errors.Add("In-House EMI sale is not allowed (System Configuration \u203A Allow In-House EMI is OFF).");
                }
                else if (!inHouse && !switches.AllowCreditCardEmi)
                {
                    result.Errors.Add("Credit Card EMI sale is not allowed (System Configuration \u203A Allow Credit Card EMI is OFF).");
                }
            }

            if (inHouse)
            {
                result.EmiType = EmiTypeInHouse;

                string planCode =
                    (dto.EmiPlanCode ?? string.Empty).Trim();

                AppCore.Domain.Entities.EmiManagement.EmiSetup.EmiPlans? plan =
                    planCode.Length == 0
                        ? null
                        : await _context
                            .Set<AppCore.Domain.Entities.EmiManagement.EmiSetup.EmiPlans>()
                            .AsNoTracking()
                            .FirstOrDefaultAsync(x => !x.IsDeleted && x.Code == planCode);

                if (result.Payments.Any(x => x.Mode == "EMI"))
                {
                    result.Errors.Add("In-House EMI : remove the EMI row on Checkout (that row is for Credit Card EMI).");
                }

                if (plan == null)
                {
                    result.Errors.Add("In-House EMI : choose the EMI plan.");
                }
                else if (!plan.IsActive)
                {
                    result.Errors.Add($"EMI plan {plan.Code} {plan.Name} is inactive.");
                }
                else
                {
                    result.EmiPlanCode = plan.Code;
                    result.EmiMonths = dto.EmiMonths;

                    // Registration in the name of (owner 2026-11-26) :
                    // Customer - it waits until the EMI is paid (the
                    // registration hold); Company - it starts at once,
                    // so the registration is mandatory on the invoice
                    // (charged to the customer as always)
                    bool inCompanyName =
                        Page.PageType == "MB"
                        && string.Equals((dto.EmiRegistrationIn ?? string.Empty).Trim(), EmiRegistrationCompany, StringComparison.OrdinalIgnoreCase);

                    result.EmiRegistrationIn =
                        inCompanyName ? EmiRegistrationCompany : EmiRegistrationCustomer;

                    if (inCompanyName && result.Registration == null)
                    {
                        result.Errors.Add("In-House EMI : the registration is in the name of the company - add the registration on the invoice (Registration button), or choose Customer on EMI Terms.");
                    }

                    if (dto.EmiMonths < plan.MinMonths || dto.EmiMonths > plan.MaxMonths)
                    {
                        result.Errors.Add(
                            plan.MinMonths == plan.MaxMonths
                                ? $"In-House EMI : {plan.Code} {plan.Name} takes {plan.MinMonths} months."
                                : $"In-House EMI : {plan.Code} {plan.Name} takes {plan.MinMonths} to {plan.MaxMonths} months.");
                    }

                    bool fixedDown =
                        plan.DownPaymentType == AppCore.Application.EmiManagement.EmiSetup.EmiPlanMath.DownFixed;

                    decimal leastDown =
                        AppCore.Application.EmiManagement.EmiSetup.EmiPlanMath.LeastDown(
                            plan.DownPaymentType,
                            plan.MinDownPaymentPercent,
                            plan.MinDownPaymentAmount,
                            result.InvoiceTotal);

                    // The down payment : what Checkout takes AND the
                    // booking's advance (already the customer's money,
                    // 2026-11-25) - the same figure the page shows
                    // (and the exchange value : the old bike given)
                    decimal downPaid =
                        result.Paid + result.BookingAdvance + result.ExchangeAmount;

                    if (downPaid < leastDown)
                    {
                        result.Errors.Add($"In-House EMI : the down payment is {Amount(leastDown)} or more ({(fixedDown ? "fixed by the EMI plan" : $"{plan.MinDownPaymentPercent:0.##}% of the invoice")}) - collect {Amount(leastDown - downPaid)} more on Checkout.");
                    }

                    if (result.Due <= 0m && result.InvoiceTotal > 0m)
                    {
                        result.Errors.Add("In-House EMI : nothing is left to finance - leave the financed amount unpaid on Checkout, or choose Cash.");
                    }
                }
            }
            else if (emiType.Length == 0
                || string.Equals(emiType, EmiTypeCreditCard, StringComparison.OrdinalIgnoreCase))
            {
                result.EmiType = EmiTypeCreditCard;
            }
            else
            {
                result.Errors.Add($"EMI sale : unknown EMI type '{emiType}'.");
            }

            // (Credit Card EMI only)
            if (!inHouse)
            {
                // The EMI account : the one of the EMI row(s) on Checkout
                // (not chosen on the invoice any more) - one per invoice
                List<string> emiCodes =
                    result.Payments
                        .Where(x => x.Mode == "EMI")
                        .Select(x => (x.LedgerCode ?? string.Empty).Trim())
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .ToList();

                if (emiCodes.Count == 0)
                {
                    result.Errors.Add("EMI sale : add the EMI row on Checkout (mode EMI) for the amount the bank pays, or choose Cash / Credit.");
                }
                else if (emiCodes.Count > 1)
                {
                    result.Errors.Add("EMI sale : every EMI row on Checkout must use the same EMI account.");
                }
                else
                {
                    string emiCode =
                        emiCodes[0];

                    EmiAccountsEntity? emi =
                        await _context
                            .Set<EmiAccountsEntity>()
                            .AsNoTracking()
                            .FirstOrDefaultAsync(x => !x.IsDeleted && x.EmiAccountCode == emiCode);

                    if (emi == null)
                    {
                        result.Errors.Add("EMI sale : the EMI row's account is not an EMI account (EMI Setup › EMI Accounts).");
                    }
                    else if (!emi.Status)
                    {
                        result.Errors.Add($"EMI account '{emi.EmiAccountName}' is inactive.");
                    }
                    else
                    {
                        result.EmiAccountCode = emi.EmiAccountCode;
                        result.EmiAccountName = Limit(emi.EmiAccountName, 250);
                    }
                }

                if (result.Due > 0m)
                {
                    result.Errors.Add($"EMI sale : collect the full {Amount(result.InvoiceTotal)} on Checkout - down payment + EMI ({Amount(result.Due)} left).");
                }
            }

            if (result.Customer != null && result.Customer.IsWalkIn)
            {
                result.Errors.Add($"'{result.Customer.DisplayName}' is a walk-in customer : EMI needs a named customer.");
            }
            // (owner 2026-12-09) In-House EMI is the company's own
            // credit : one due at a time, the same as a credit sale
            else if (inHouse && result.Customer != null && result.CustomerBalance > 0m)
            {
                result.Errors.Add(
                    $"'{result.Customer.DisplayName}' already owes {Amount(result.CustomerBalance)} : no In-House EMI until it is cleared.");
            }
        }

        //=======================================================
        // Credit (balance left unpaid)
        //=======================================================

        if (!emiTerm && result.Due > 0m && result.Customer != null)
        {
            CustomerProfilesEntity customer =
                result.Customer;

            if (customer.IsWalkIn)
            {
                result.Errors.Add($"'{customer.DisplayName}' is a walk-in customer : cash only. Collect the full {Amount(result.InvoiceTotal)}.");
            }
            else if (!switches.AllowCreditSale)
            {
                result.Errors.Add($"Credit sale is not allowed (System Configuration › Allow Credit Sale is OFF) : collect the full {Amount(result.InvoiceTotal)}.");
            }
            // (owner 2026-12-01) one due at a time : while the customer
            // owes anything, at any branch, no new credit anywhere -
            // a cash sale is still made. Not a switch.
            else if (result.CustomerBalance > 0m)
            {
                result.Errors.Add(
                    $"'{customer.DisplayName}' already owes {Amount(result.CustomerBalance)} : no new credit until it is cleared. Collect the full {Amount(result.InvoiceTotal)}.");
            }
            else
            {
                decimal after =
                    result.CustomerBalance + result.Due;

                string problem =
                    customer.CreditLimit <= 0m
                        ? $"'{customer.DisplayName}' has no credit limit (0 = cash only)."
                        : after > customer.CreditLimit
                            ? $"'{customer.DisplayName}' would owe {Amount(after)}, above the credit limit {Amount(customer.CreditLimit)}."
                            : string.Empty;

                if (problem.Length > 0)
                {
                    if (switches.EnforceCreditLimit)
                    {
                        result.Errors.Add(problem + " System Configuration › Enforce Credit Limit is ON.");
                    }
                    else
                    {
                        result.Warnings.Add(problem);
                    }
                }
            }
        }

        return result;
    }


    // Save / post : the first problem stops it
    private static void ThrowIfErrors
    (
        PricedInvoice priced
    )
    {
        if (priced.Errors.Count > 0)
        {
            throw new InvalidOperationException(
                priced.Errors[0]);
        }

        // Asked on save / post only (not on every quote)
        if (string.IsNullOrWhiteSpace(priced.Narration))
        {
            throw new InvalidOperationException(
                "Narration is required.");
        }
    }


    //===========================================================
    // Mapping
    //===========================================================

    private static List<SalesInvoiceAllocationDto> AllocationsOf
    (
        PricedLine line
    )
    {
        return line.Slices
            .Select
            (
                x =>
                    new SalesInvoiceAllocationDto
                    {
                        StockBatchId = x.Batch?.StockBatchId ?? 0,
                        BatchNo = x.Batch?.BatchNo ?? string.Empty,
                        Quantity = x.Quantity,
                        Mrp = x.Mrp,
                        UnitPrice = x.Price,
                        UnitCost = x.Batch?.UnitCost ?? x.UnitCost,
                        Value = x.Cost,
                        VatRate = x.VatRate,
                        BaseVatPerUnit = x.VatPerUnit
                    }
            )
            .ToList();
    }


    private static SalesInvoiceLineDto ToLineDto
    (
        PricedLine x
    )
    {
        return new SalesInvoiceLineDto
        {
            SalesInvoiceLineId = 0,
            LineNo = x.LineNo,
            ProductType = x.Product.ProductType,
            ProductId = x.Product.ProductId,
            ProductCode = x.Product.ProductCode,
            PartNumber = x.Product.PartNumber,
            ProductName = x.Product.ProductName,
            Unit = x.Product.Unit,
            Quantity = x.Quantity,
            Mrp = x.Mrp,
            MrpText = x.MrpText,
            HasMixedMrp = x.HasMixedMrp,
            MrpCount = x.MrpCount,
            PriceEdited = x.PriceEdited,
            UnitPrice = x.UnitPrice,
            GrossAmount = x.Gross,
            DiscountSource = x.DiscountSource,
            DiscountLabel = x.DiscountLabel,
            CampaignMembershipPercent = x.CmPercent,
            CampaignMembershipAmount = x.CmAmount,
            SpecialDiscountPercent = x.SpecialPercentTyped,
            SpecialDiscountTk = x.SpecialTkTyped,
            SpecialAmount = x.SpecialAmount,
            NetAmount = x.Net,
            FractionalShare = x.FractionalShare,
            LineTotal = x.LineTotal,
            VatRate = x.VatRate,
            VatInside = x.VatInside,
            VatOnTop = x.VatOnTop,
            BaseVat = x.BaseVat,
            CostAmount = x.Cost,
            PriceAdjustmentShare = x.PaShare,
            NetExclVat = x.NetExclVat,
            BelowCost = x.BelowCost,
            BelowCostMessage = x.BelowCostMessage,
            StockShort = x.StockShort,
            OnHand = x.OnHand,
            UnallocatedQuantity = x.Unallocated,
            ReturnedQuantity = 0m,
            Allocations = AllocationsOf(x),
            MotorBikeUnitId = x.Bike?.MotorBikeUnitId,
            ChassisNo = x.Bike?.ChassisNo ?? string.Empty,
            EngineNo = x.Bike?.EngineNo ?? string.Empty,
            ColorName = x.Bike?.ColorName ?? string.Empty,
            ManufactureYear = x.Bike?.ManufactureYear,
            CkdStatus = x.Bike?.CkdStatus ?? string.Empty,
            GiftHold = x.GiftHold,
            MembershipCardId = x.Bike != null ? x.MembershipCardId : null,
            MembershipFee = x.Bike != null ? x.MembershipFee : 0m,
            DeliveryStatus = x.Bike != null ? DeliveryPending : string.Empty
        };
    }


    private static List<SalesInvoiceAllocationDto> ReadAllocations
    (
        string? json
    )
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new List<SalesInvoiceAllocationDto>();
        }

        try
        {
            return JsonSerializer.Deserialize<List<SalesInvoiceAllocationDto>>(json)
                   ?? new List<SalesInvoiceAllocationDto>();
        }
        catch (JsonException)
        {
            return new List<SalesInvoiceAllocationDto>();
        }
    }


    private static SalesInvoiceLineDto ToLineDto
    (
        TLine x
    )
    {
        List<SalesInvoiceAllocationDto> allocations =
            ReadAllocations(x.PlannedAllocations);

        return new SalesInvoiceLineDto
        {
            SalesInvoiceLineId = x.SalesInvoiceLineId,
            LineNo = x.LineNo,
            ProductType = x.ProductType,
            ProductId = x.ProductId,
            ProductCode = x.ProductCode,
            PartNumber = x.PartNumber,
            ProductName = x.ProductName,
            Unit = x.Unit,
            Quantity = x.Quantity,
            Mrp = x.Mrp,
            MrpText = x.MrpText,
            HasMixedMrp = x.HasMixedMrp,
            MrpCount = allocations.Select(a => a.Mrp).Distinct().Count(),
            PriceEdited = x.PriceEdited,
            UnitPrice = x.UnitPrice,
            GrossAmount = x.GrossAmount,
            DiscountSource = x.DiscountSource,
            DiscountLabel = x.DiscountLabel,
            CampaignMembershipPercent = x.CampaignMembershipPercent,
            CampaignMembershipAmount = x.CampaignMembershipAmount,
            SpecialDiscountPercent = x.SpecialDiscountPercent,
            SpecialDiscountTk = x.SpecialDiscountTk,
            SpecialAmount = x.SpecialAmount,
            NetAmount = x.NetAmount,
            FractionalShare = x.FractionalShare,
            LineTotal = x.LineTotal,
            VatRate = x.VatRate,
            VatInside = x.VatInside,
            // on top : what the line total holds above the net
            VatOnTop = Math.Max(x.LineTotal - x.NetAmount + x.FractionalShare, 0m),
            BaseVat = x.BaseVat,
            CostAmount = x.CostAmount,
            PriceAdjustmentShare = x.PriceAdjustmentShare,
            NetExclVat =
                x.LineTotal - x.NetAmount + x.FractionalShare > 0m
                    ? x.NetAmount
                    : x.GrossAmount > 0m
                    ? x.NetAmount - Money(x.NetAmount * x.VatInside / x.GrossAmount)
                    : x.NetAmount,
            BelowCost = x.BelowCost,
            BelowCostMessage = string.Empty,
            StockShort = x.UnallocatedQuantity > 0m,
            OnHand = 0m,
            UnallocatedQuantity = x.UnallocatedQuantity,
            ReturnedQuantity = x.ReturnedQuantity,
            Allocations = allocations,
            MotorBikeUnitId = (x as IMotorBikeSaleLine)?.MotorBikeUnitId,
            ChassisNo = (x as IMotorBikeSaleLine)?.ChassisNo ?? string.Empty,
            EngineNo = (x as IMotorBikeSaleLine)?.EngineNo ?? string.Empty,
            ColorName = (x as IMotorBikeSaleLine)?.ColorName ?? string.Empty,
            ManufactureYear = (x as IMotorBikeSaleLine)?.ManufactureYear,
            CkdStatus = (x as IMotorBikeSaleLine)?.CkdStatus ?? string.Empty,
            GiftHold = (x as IMotorBikeSaleLine)?.GiftHold ?? string.Empty,
            MembershipCardId = (x as IMotorBikeSaleLine)?.MembershipCardId,
            MembershipFee = (x as IMotorBikeSaleLine)?.MembershipFee ?? 0m,
            DeliveryStatus = (x as IMotorBikeSaleLine)?.DeliveryStatus ?? string.Empty,
            DeliveredDate =
                (x as IMotorBikeSaleLine)?.DeliveredDate is DateOnly delivered
                    ? DateText(delivered)
                    : string.Empty,
            IsRegistered = (x as IMotorBikeSaleLine)?.IsRegistered ?? false
        };
    }


    private static SalesInvoiceListItemDto ToListDto
    (
        THeader x,
        int lineCount
    )
    {
        return new SalesInvoiceListItemDto
        {
            SalesInvoiceId = x.SalesInvoiceId,
            PublicId = x.PublicId,
            PageType = x.PageType,
            InvoiceNo = x.InvoiceNo,
            InvoiceDate = DateText(x.InvoiceDate),
            BranchName = x.BranchName,
            WarehouseName = x.WarehouseName,
            CustomerCode = x.CustomerCode,
            CustomerName = x.CustomerName,
            CustomerPhone = x.CustomerPhone,
            CustomerTag = CustomerTagOf(x.CustomerType, x.CustomerIsWalkIn),
            SaleType = (x as IMotorBikeSaleHeader)?.SaleType ?? string.Empty,
            PaymentTerm = x.PaymentTerm ?? string.Empty,
            EmiType = x.EmiType ?? string.Empty,
            LineCount = lineCount,
            InvoiceTotal = x.InvoiceTotal,
            PaidAmount = x.PaidAmount,
            DueAmount = x.DueAmount,
            BookingAdvance = x.BookingAdvance,
            ExchangeAmount = x.ExchangeAmount,
            Status = x.Status,
            CreatedDate = x.CreatedDate
        };
    }


    //===========================================================
    // Get All (list, one page; ?status optional)
    //===========================================================

    public async Task<List<SalesInvoiceListItemDto>>
        GetAllAsync
        (
            string pageType,
            string? status
        )
    {
        SalesInvoicePage page =
            PageOf(pageType);

        string wanted =
            (status ?? string.Empty).Trim();

        string? match =
            wanted.Length == 0 || string.Equals(wanted, "All", StringComparison.OrdinalIgnoreCase)
                ? null
                : Statuses.FirstOrDefault(x => string.Equals(x, wanted, StringComparison.OrdinalIgnoreCase))
                  ?? throw new InvalidOperationException(
                      $"Status must be All, {string.Join(", ", Statuses)}.");

        List<THeader> rows =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.PageType == page.PageType
                        &&
                        (match == null || x.Status == match)
                )
                .OrderByDescending(x => x.InvoiceDate)
                .ThenByDescending(x => x.InvoiceNo)
                .ToListAsync();

        List<long> ids =
            rows.Select(x => x.SalesInvoiceId).ToList();

        Dictionary<long, int> counts =
            ids.Count == 0
                ? new Dictionary<long, int>()
                : await _context
                    .Set<TLine>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.SalesInvoiceId))
                    .GroupBy(x => x.SalesInvoiceId)
                    .Select(g => new { Id = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(x => x.Id, x => x.Count);

        List<SalesInvoiceListItemDto> items =
            rows
                .Select(x => ToListDto(x, counts.GetValueOrDefault(x.SalesInvoiceId)))
                .ToList();

        await FillRegistrationAsync(items);

        await FillChecksAsync(items);

        await FillProductsAsync(items);

        await FillEmiSettleAsync(items, rows);

        await FillCreditDueAsync(items, rows);

        await FillReturnStateAsync(items, rows);

        return items;
    }


    //===========================================================
    // In-House EMI invoice : principal only (owner 2026-11-27)
    //   Due      = the principal still due of the EMI agreement
    //              (financed - principal collected). Interest and
    //              penalty collected never pay off the bike.
    //   Paid     = what that leaves of the invoice.
    //   Adjusted = the part of the due a posted sales return
    //              settled : the smaller of the return's credit
    //              (take-back value, or return total less the
    //              deduction) and the due.
    //   State    = Returned for Resale / Returned to Regular Stock.
    // Worked out when read; nothing is stored. Posted In-House EMI
    // invoices only (the others are not in the result).
    //===========================================================

    private sealed class EmiSettle
    {
        public decimal Due { get; set; }

        public decimal Paid { get; set; }

        public decimal Adjusted { get; set; }

        public string ReturnNos { get; set; } = string.Empty;

        public string State { get; set; } = string.Empty;
    }

    private async Task<Dictionary<long, EmiSettle>> EmiSettleAsync(IReadOnlyCollection<THeader> rows)
    {
        Dictionary<long, EmiSettle> result = new();

        List<THeader> inHouse =
            rows
                .Where(x =>
                    x.Status == StatusPosted
                    && AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.IsInHouse(x))
                .ToList();

        if (inHouse.Count == 0)
        {
            return result;
        }

        List<long> ids =
            inHouse.Select(x => x.SalesInvoiceId).ToList();

        string type = Page.PageType;

        var agreements =
            await _context
                .Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreements>()
                .AsNoTracking()
                .Where(a => a.InvoicePageType == type && ids.Contains(a.InvoiceId) && a.Status != "Draft")
                .OrderBy(a => a.EmiAgreementId)
                .Select(a => new { a.InvoiceId, a.FinancedAmount, a.PrincipalPaid })
                .ToListAsync();

        var returned =
            await _context
                .Set<SalesReturns>()
                .AsNoTracking()
                .Where(r =>
                    !r.IsDeleted
                    && r.ProductType == type
                    && ids.Contains(r.SalesInvoiceId)
                    && r.Status == "Posted")
                .OrderBy(r => r.SalesReturnId)
                .Select(r => new { r.SalesInvoiceId, r.ReturnNo, r.IsTakeBack, r.TakeBackValue, r.ReturnTotal, r.DeductionAmount })
                .ToListAsync();

        foreach (THeader x in inHouse)
        {
            var agreement =
                agreements.LastOrDefault(a => a.InvoiceId == x.SalesInvoiceId);

            decimal due =
                agreement == null
                    ? x.DueAmount
                    : Math.Max(0m, decimal.Round(agreement.FinancedAmount - agreement.PrincipalPaid, 2, MidpointRounding.AwayFromZero));

            EmiSettle one =
                new()
                {
                    Due = due,
                    Paid = Math.Max(0m, x.PaidAmount + (x.DueAmount - due))
                };

            var mine =
                returned.Where(r => r.SalesInvoiceId == x.SalesInvoiceId).ToList();

            if (mine.Count > 0)
            {
                decimal credit =
                    mine.Sum(r => r.IsTakeBack ? r.TakeBackValue : Math.Max(0m, r.ReturnTotal - r.DeductionAmount));

                one.Adjusted = Math.Max(0m, Math.Min(credit, due));
                one.ReturnNos = string.Join(", ", mine.Select(r => r.ReturnNo));
                one.State =
                    mine.Any(r => r.IsTakeBack)
                        ? "Returned for Resale"
                        : "Returned to Regular Stock";
            }

            result[x.SalesInvoiceId] = one;
        }

        return result;
    }

    //===========================================================
    // Credit sale : the due that is left (owner 2026-11-29)
    //   The Paid / Due of the invoice are saved when it is posted;
    //   a receipt voucher taken later only credits the customer's
    //   ledger. So the due is read from that ledger : what the
    //   customer owes now is given to his posted invoices with a
    //   due, the newest first - the oldest invoices are the ones
    //   paid first. Never more than the due saved on the invoice.
    // Worked out when read; nothing is stored. Posted invoices
    // with a due, not EMI (In-House EMI : EmiSettleAsync).
    //===========================================================

    //
    // Dishonoured check (owner 2026-12-03) : a sale paid by check
    // was saved as paid, but a check posts nothing until it clears.
    // When the check of the invoice's own receipt is dishonoured
    // that money is due again : it is added to the due saved on the
    // invoice, so the row shows the due and Receive Payment works.
    // A check still in hand (Pending / Deposited) is not a due.
    //===========================================================

    private async Task<Dictionary<long, decimal>> BouncedOfReceiptsAsync(IReadOnlyCollection<long> receiptVoucherIds)
    {
        if (receiptVoucherIds.Count == 0)
        {
            return new Dictionary<long, decimal>();
        }

        return
            (
                await _context
                    .Set<ReceiptVoucherPaymentsEntity>()
                    .AsNoTracking()
                    .Where(p =>
                        receiptVoucherIds.Contains(p.ReceiptVoucherId)
                        && p.Mode == "Check"
                        && p.CheckStatus == "Dishonoured")
                    .Select(p => new { p.ReceiptVoucherId, p.Amount })
                    .ToListAsync()
            )
            .GroupBy(p => p.ReceiptVoucherId)
            .ToDictionary(g => g.Key, g => g.Sum(p => p.Amount));
    }

    // Of the due CreditDueAsync gave an invoice : the part that is
    // the recovery charge of a dishonoured check (owner 2026-12-03).
    // Money pays the price first, the charge last. Filled by
    // CreditDueAsync, per invoice.
    private readonly Dictionary<long, decimal> _checkCharges = new();

    private async Task<Dictionary<long, decimal>> CreditDueAsync(IReadOnlyCollection<THeader> rows)
    {
        Dictionary<long, decimal> result = new();

        Dictionary<long, decimal> rowBounced =
            await BouncedOfReceiptsAsync(
                rows
                    .Where(x => x.Status == StatusPosted && x.PaymentTerm != TermEmi && x.ReceiptVoucherId != null)
                    .Select(x => x.ReceiptVoucherId!.Value)
                    .Distinct()
                    .ToList());

        List<long> customerIds =
            rows
                .Where(x =>
                    x.Status == StatusPosted
                    && x.PaymentTerm != TermEmi
                    &&
                    (
                        x.DueAmount > 0m
                        ||
                        (x.ReceiptVoucherId != null && rowBounced.ContainsKey(x.ReceiptVoucherId.Value))
                    ))
                .Select(x => x.CustomerId)
                .Distinct()
                .ToList();

        if (customerIds.Count == 0)
        {
            return result;
        }

        string type = Page.PageType;

        var customers =
            await _context
                .Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where(x => customerIds.Contains(x.CustomerId))
                .Select(x => new { x.CustomerId, x.ReceivableLedgerCode })
                .ToListAsync();

        List<string> ledgers =
            customers
                .Select(x => (x.ReceivableLedgerCode ?? string.Empty).Trim())
                .Where(x => x.Length > 0)
                .Distinct()
                .ToList();

        if (ledgers.Count == 0)
        {
            return result;
        }

        var balances =
            await _context
                .Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x => ledgers.Contains(x.LedgerCode))
                .GroupBy(x => x.LedgerCode)
                .Select(g => new { Code = g.Key, Balance = g.Sum(x => x.Debit - x.Credit) })
                .ToListAsync();

        // Every posted invoice of these customers with a due (not
        // only the ones on the page of the list)
        var posted =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x =>
                    !x.IsDeleted
                    && x.PageType == type
                    && x.Status == StatusPosted
                    && (x.DueAmount > 0m || x.ReceiptVoucherId != null)
                    && x.PaymentTerm != TermEmi
                    && customerIds.Contains(x.CustomerId))
                // the invoice made last first, not the latest date
                // (owner 2026-12-13 : a back-dated invoice looked
                // paid and its due sat on a later-dated one)
                .OrderByDescending(x => x.SalesInvoiceId)
                .Select(x => new { x.SalesInvoiceId, x.CustomerId, x.DueAmount, x.ReceiptVoucherId })
                .ToListAsync();

        // the dishonoured checks of the invoices' own receipts
        Dictionary<long, decimal> bounced =
            await BouncedOfReceiptsAsync(
                posted
                    .Where(x => x.ReceiptVoucherId != null)
                    .Select(x => x.ReceiptVoucherId!.Value)
                    .Distinct()
                    .ToList());

        // (DueAmount here : the due saved on the invoice + its
        // dishonoured checks)
        var open =
            posted
                .Select(x => new
                {
                    x.SalesInvoiceId,
                    x.CustomerId,
                    DueAmount =
                        x.DueAmount
                        + (x.ReceiptVoucherId != null ? bounced.GetValueOrDefault(x.ReceiptVoucherId.Value) : 0m)
                })
                .Where(x => x.DueAmount > 0m)
                .ToList();

        // The recovery charges of dishonoured checks debited to these
        // customers : the customer's lines of the vouchers that credit
        // the Dishonour Recovery ledger (Posting Setup, by code)
        string recoveryLedger =
            PostingLedgerCodes.TryGet(_context, AppCore.Application.Platform.Accounting.PostingPurposes.DishonourRecovery);

        var charges =
            recoveryLedger.Length == 0
                ? null
                : await _context
                    .Set<VoucherEntries>()
                    .AsNoTracking()
                    .Where(x =>
                        ledgers.Contains(x.LedgerCode)
                        && _context.Set<VoucherEntries>().Any(r =>
                            r.VoucherType == x.VoucherType
                            && r.VoucherId == x.VoucherId
                            && r.LedgerCode == recoveryLedger))
                    .GroupBy(x => x.LedgerCode)
                    .Select(g => new { Code = g.Key, Charge = g.Sum(x => x.Debit - x.Credit) })
                    .ToListAsync();

        foreach (var customer in customers)
        {
            string code = (customer.ReceivableLedgerCode ?? string.Empty).Trim();

            if (code.Length == 0)
            {
                continue;
            }

            decimal balance =
                Math.Max(0m, balances.FirstOrDefault(x => x.Code == code)?.Balance ?? 0m);

            decimal left =
                balance;

            var mine =
                open.Where(x => x.CustomerId == customer.CustomerId).ToList();

            foreach (var invoice in mine)
            {
                decimal due = Math.Min(left, invoice.DueAmount);

                left -= due;

                result[invoice.SalesInvoiceId] = due;
            }

            // what is still owed is the charge first (it is paid
            // last); the part of it that no invoice took is not shown
            decimal charge =
                Math.Min(balance, Math.Max(0m, charges?.FirstOrDefault(x => x.Code == code)?.Charge ?? 0m));

            decimal inDues =
                Math.Max(0m, charge - left);

            foreach (var invoice in mine)
            {
                decimal part =
                    Math.Min(result[invoice.SalesInvoiceId], inDues);

                inDues -= part;

                _checkCharges[invoice.SalesInvoiceId] = part;
            }
        }

        return result;
    }

    // The list : Paid and Due of a credit sale after the later
    // collections
    private async Task FillCreditDueAsync(List<SalesInvoiceListItemDto> items, List<THeader> rows)
    {
        if (items.Count == 0)
        {
            return;
        }

        Dictionary<long, decimal> dues =
            await CreditDueAsync(rows);

        foreach (SalesInvoiceListItemDto item in items)
        {
            if (dues.TryGetValue(item.SalesInvoiceId, out decimal due))
            {
                item.PaidAmount += item.DueAmount - due;
                item.DueAmount = due;

                // the charge of a dishonoured check is not the price
                item.CheckCharge = _checkCharges.GetValueOrDefault(item.SalesInvoiceId);
                item.PaidAmount += item.CheckCharge;
            }
        }

        // Cancelled : the later due collections are kept too
        Dictionary<long, decimal> later =
            await CancelledLaterPaidAsync(rows);

        foreach (SalesInvoiceListItemDto item in items)
        {
            if (later.TryGetValue(item.SalesInvoiceId, out decimal more))
            {
                item.PaidAmount += more;
            }
        }
    }

    //===========================================================
    // A cancelled invoice : what was collected AFTER the sale (Due
    // Collection receipts against it, still posted). The invoice
    // saves only what was paid at the sale; a cancel keeps every
    // receipt, so Paid ("To refund") is the two together
    // (owner 2026-12-03). Shown only, nothing is saved.
    //===========================================================
    private async Task<Dictionary<long, decimal>> CancelledLaterPaidAsync(IReadOnlyCollection<THeader> rows)
    {
        Dictionary<long, decimal> result = new();

        var cancelled =
            rows
                .Where(x => x.Status == StatusCancelled && x.PaymentTerm != TermEmi && (x.InvoiceNo ?? string.Empty).Length > 0)
                .Select(x => new { x.SalesInvoiceId, x.CustomerId, InvoiceNo = x.InvoiceNo!, Own = x.ReceiptVoucherNo ?? string.Empty })
                .ToList();

        if (cancelled.Count == 0)
        {
            return result;
        }

        List<long> customerIds =
            cancelled.Select(x => x.CustomerId).Distinct().ToList();

        var customers =
            await _context
                .Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where(x => customerIds.Contains(x.CustomerId))
                .Select(x => new { x.CustomerId, x.ReceivableLedgerCode })
                .ToListAsync();

        List<string> invoiceNos =
            cancelled.Select(x => x.InvoiceNo).Distinct().ToList();

        // the customer's lines of the posted Receipt Vouchers made
        // against these invoices
        var lines =
            await _context
                .Set<VoucherEntries>()
                .AsNoTracking()
                .Where(x =>
                    invoiceNos.Contains(x.ReferenceNo)
                    && !x.IsReversal
                    && _context
                        .Set<AppCore.Domain.Entities.AccountsFinance.VoucherManagement.ReceiptVoucher>()
                        .Any(r => r.VoucherNo == x.VoucherNo && r.Status == "Posted" && !r.IsDeleted))
                .Select(x => new { x.ReferenceNo, x.VoucherNo, x.LedgerCode, x.Debit, x.Credit })
                .ToListAsync();

        foreach (var invoice in cancelled)
        {
            string code =
                (customers.FirstOrDefault(x => x.CustomerId == invoice.CustomerId)?.ReceivableLedgerCode ?? string.Empty).Trim();

            if (code.Length == 0)
            {
                continue;
            }

            decimal more =
                lines
                    .Where(x => x.ReferenceNo == invoice.InvoiceNo && x.VoucherNo != invoice.Own && x.LedgerCode == code)
                    .Sum(x => x.Credit - x.Debit);

            if (more > 0m)
            {
                result[invoice.SalesInvoiceId] = more;
            }
        }

        return result;
    }

    // The list (owner 2026-11-29) : a posted invoice with a posted
    // sales return is marked - every sale type, not only In-House
    // EMI. All of it back : Returned for Resale / Returned to
    // Regular Stock (MB) or Returned; a part of it : Partly Returned.
    // Worked out when read; nothing is stored.
    private async Task FillReturnStateAsync(List<SalesInvoiceListItemDto> items, List<THeader> rows)
    {
        List<long> ids =
            rows.Where(x => x.Status == StatusPosted).Select(x => x.SalesInvoiceId).ToList();

        if (items.Count == 0 || ids.Count == 0)
        {
            return;
        }

        string type = Page.PageType;

        var returned =
            await _context
                .Set<SalesReturns>()
                .AsNoTracking()
                .Where(r =>
                    !r.IsDeleted
                    && r.ProductType == type
                    && ids.Contains(r.SalesInvoiceId)
                    && r.Status == "Posted")
                .Select(r => new { r.SalesInvoiceId, r.IsTakeBack, r.TotalQuantity })
                .ToListAsync();

        if (returned.Count == 0)
        {
            return;
        }

        foreach (SalesInvoiceListItemDto item in items)
        {
            var mine =
                returned.Where(r => r.SalesInvoiceId == item.SalesInvoiceId).ToList();

            if (mine.Count == 0)
            {
                continue;
            }

            decimal sold =
                rows.First(x => x.SalesInvoiceId == item.SalesInvoiceId).TotalQuantity;

            if (mine.Sum(r => r.TotalQuantity) < sold)
            {
                item.ReturnState = "Partly Returned";
            }
            else if (string.IsNullOrEmpty(item.ReturnState))
            {
                item.ReturnState =
                    type != "MB"
                        ? "Returned"
                        : mine.Any(r => r.IsTakeBack)
                            ? "Returned for Resale"
                            : "Returned to Regular Stock";
            }
        }
    }

    // The list : Paid, Adjusted and Due (= the balance left)
    private async Task FillEmiSettleAsync(List<SalesInvoiceListItemDto> items, List<THeader> rows)
    {
        if (items.Count == 0 || !typeof(IMotorBikeSaleHeader).IsAssignableFrom(typeof(THeader)))
        {
            return;
        }

        Dictionary<long, EmiSettle> settle =
            await EmiSettleAsync(rows);

        foreach (SalesInvoiceListItemDto item in items)
        {
            if (settle.TryGetValue(item.SalesInvoiceId, out EmiSettle? one))
            {
                // (Paid here = the rest of the total : the booking
                // advance and the exchange value show under Adjusted)
                item.PaidAmount = Math.Max(0m, one.Paid - item.BookingAdvance - item.ExchangeAmount);
                item.ReturnAdjusted = one.Adjusted;
                item.ReturnState = one.State;
                item.DueAmount = Math.Max(0m, one.Due - one.Adjusted);
            }
        }
    }

    // MB : where the registration fees of each invoice stand
    // (owner 2026-11-23)
    // The list : the product(s) of each invoice, under the customer
    // (owner 2026-11-29). One product : its name; more : the first
    // and "+n more".
    private async Task FillProductsAsync(List<SalesInvoiceListItemDto> items)
    {
        if (items.Count == 0)
        {
            return;
        }

        await FillDeliveryAsync(items);

        List<long> ids =
            items.Select(x => x.SalesInvoiceId).ToList();

        var lines =
            await _context
                .Set<TLine>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.SalesInvoiceId))
                .OrderBy(x => x.LineNo)
                .Select(x => new { x.SalesInvoiceId, Name = x.ProductName })
                .ToListAsync();

        foreach (SalesInvoiceListItemDto item in items)
        {
            List<string> names =
                lines
                    .Where(x => x.SalesInvoiceId == item.SalesInvoiceId && !string.IsNullOrWhiteSpace(x.Name))
                    .Select(x => x.Name.Trim())
                    .Distinct()
                    .ToList();

            item.ProductText =
                names.Count == 0 ? string.Empty
                : names.Count == 1 ? names[0]
                : $"{names[0]} +{names.Count - 1} more";
        }
    }

    // MB : the bikes of each posted invoice still waiting for their
    // delivery (owner 2026-12-04; the same rows as the Pending list
    // of Bike Deliveries)
    private async Task FillDeliveryAsync(List<SalesInvoiceListItemDto> items)
    {
        if (Page.PageType != "MB")
        {
            return;
        }

        List<long> ids =
            items
                .Where(x => x.Status == StatusPosted)
                .Select(x => x.SalesInvoiceId)
                .ToList();

        if (ids.Count == 0)
        {
            return;
        }

        var bikes =
            await _context
                .Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMbLines>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.SalesInvoiceId) && (x.MotorBikeUnitId ?? 0) > 0)
                .GroupBy(x => x.SalesInvoiceId)
                .Select(g => new
                {
                    SalesInvoiceId = g.Key,
                    Bikes = g.Count(),
                    Pending = g.Count(x => x.DeliveryStatus == "Pending")
                })
                .ToListAsync();

        foreach (SalesInvoiceListItemDto item in items)
        {
            var found =
                bikes.FirstOrDefault(x => x.SalesInvoiceId == item.SalesInvoiceId);

            if (found != null)
            {
                item.BikeCount = found.Bikes;
                item.DeliveryPending = found.Pending;
            }
        }
    }

    // Checks received on the invoices that are not cleared yet
    // (owner 2026-12-02) : shown under Paid
    private async Task FillChecksAsync(List<SalesInvoiceListItemDto> items)
    {
        List<long> ids =
            items
                .Where(x => x.Status == StatusPosted)
                .Select(x => x.SalesInvoiceId)
                .ToList();

        if (ids.Count == 0)
        {
            return;
        }

        var receipts =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(h => ids.Contains(h.SalesInvoiceId) && h.ReceiptVoucherId != null)
                .Select(h => new { h.SalesInvoiceId, ReceiptVoucherId = h.ReceiptVoucherId!.Value })
                .ToListAsync();

        var checks =
            await AppCore.Infrastructure.Platform.Sales.RegistrationHold.ChecksOfReceiptsAsync(
                _context,
                receipts.Select(x => x.ReceiptVoucherId).Distinct().ToList());

        // A dishonoured check whose money came another way since
        // (the due is nil again) is no longer shown (owner 2026-12-03)
        List<long> bouncedIds =
            receipts
                .Where(x => checks.TryGetValue(x.ReceiptVoucherId, out var c) && c.AllDishonoured)
                .Select(x => x.SalesInvoiceId)
                .ToList();

        Dictionary<long, decimal> bouncedDues = new();

        if (bouncedIds.Count > 0)
        {
            List<THeader> bouncedRows =
                await _context
                    .Set<THeader>()
                    .AsNoTracking()
                    .Where(h => bouncedIds.Contains(h.SalesInvoiceId))
                    .ToListAsync();

            bouncedDues =
                await CreditDueAsync(bouncedRows);
        }

        foreach (SalesInvoiceListItemDto item in items)
        {
            var receipt =
                receipts.FirstOrDefault(x => x.SalesInvoiceId == item.SalesInvoiceId);

            if (receipt != null && checks.TryGetValue(receipt.ReceiptVoucherId, out var found))
            {
                if (found.AllDishonoured && bouncedDues.GetValueOrDefault(item.SalesInvoiceId) <= 0m)
                {
                    continue;
                }

                item.CheckInHand = found.Amount;
                item.CheckNote = found.Text;
            }
        }
    }

    private async Task FillRegistrationAsync(List<SalesInvoiceListItemDto> items)
    {
        if (items.Count == 0 || !typeof(IMotorBikeSaleHeader).IsAssignableFrom(typeof(THeader)))
        {
            return;
        }

        Dictionary<long, AppCore.Infrastructure.Platform.Sales.RegistrationHold.InvoiceSummary> registration =
            await AppCore.Infrastructure.Platform.Sales.RegistrationHold.OfInvoicesAsync(
                _context,
                items.Select(x => x.SalesInvoiceId).ToList());

        foreach (SalesInvoiceListItemDto item in items)
        {
            if (registration.TryGetValue(item.SalesInvoiceId, out var found))
            {
                item.RegistrationCollection = found.State;
                item.RegistrationDue = found.Due;
                item.RegistrationNote = found.Note;
            }
        }
    }


    //===========================================================
    // Get By Id (header + lines + payments)
    //===========================================================

    public async Task<SalesInvoiceDto?>
        GetByIdAsync
        (
            long id
        )
    {
        THeader? x =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .FirstOrDefaultAsync(h => h.SalesInvoiceId == id && !h.IsDeleted);

        if (x == null)
        {
            return null;
        }

        Dictionary<long, string> users =
            await UserNamesAsync(
                new[] { (long?)x.CreatedBy, x.ApprovedBy, x.PostedBy, x.CancelledBy });

        string NameOf(long? userId) =>
            userId.HasValue
                ? users.GetValueOrDefault(userId.Value, string.Empty)
                : string.Empty;

        SalesInvoiceDto dto =
            new()
            {
                SalesInvoiceId = x.SalesInvoiceId,
                PublicId = x.PublicId,
                PageType = x.PageType,
                InvoiceNo = x.InvoiceNo,
                InvoiceDate = DateText(x.InvoiceDate),
                BranchId = x.BranchId,
                BranchCode = x.BranchCode,
                BranchName = x.BranchName,
                FinancialYearId = x.FinancialYearId,
                WarehouseId = x.WarehouseId,
                WarehouseName = x.WarehouseName,
                SalesPersonId = x.SalesPersonId,
                SalesPersonName = x.SalesPersonName,
                CustomerId = x.CustomerId,
                CustomerCode = x.CustomerCode,
                CustomerName = x.CustomerName,
                CustomerPhone = x.CustomerPhone,
                CustomerAddress = x.CustomerAddress,
                CustomerType = x.CustomerType,
                CustomerIsWalkIn = x.CustomerIsWalkIn,
                CustomerTag = CustomerTagOf(x.CustomerType, x.CustomerIsWalkIn),
                SaleType = (x as IMotorBikeSaleHeader)?.SaleType ?? string.Empty,
                PaymentTerm = x.PaymentTerm,
                EmiAccountCode = x.EmiAccountCode,
                EmiAccountName = x.EmiAccountName,
                EmiType = x.EmiType,
                EmiPlanCode = x.EmiPlanCode,
                EmiMonths = x.EmiMonths,
                EmiRegistrationIn = x.EmiRegistrationIn,
                CreditAmount = x.CreditAmount,
                ReceivableLedgerCode = x.ReceivableLedgerCode,
                MembershipId = x.MembershipId,
                MembershipNo = x.MembershipNo,
                MembershipCardName = x.MembershipCardName,
                MembershipDiscountPercent = x.MembershipDiscountPercent,
                VatApplicable = x.VatApplicable,
                InvoiceSpecialType = x.InvoiceSpecialType,
                InvoiceSpecialValue = x.InvoiceSpecialValue,
                TotalQuantity = x.TotalQuantity,
                GrossAmount = x.GrossAmount,
                CampaignDiscount = x.CampaignDiscount,
                MembershipDiscount = x.MembershipDiscount,
                CampaignMembershipDiscount = x.CampaignDiscount + x.MembershipDiscount,
                SpecialDiscount = x.SpecialDiscount,
                FractionalDiscount = x.FractionalDiscount,
                InvoiceTotal = x.InvoiceTotal,
                TotalVatInside = x.TotalVatInside,
                TotalBaseVat = x.TotalBaseVat,
                CostAmount = x.CostAmount,
                PaidAmount = x.PaidAmount,
                DueAmount = x.DueAmount,
                BookingAdvance = x.BookingAdvance,
                ExchangeAmount = x.ExchangeAmount,
                Narration = x.Narration,
                Status = x.Status,
                JournalNo = x.VoucherNo,
                ReceiptVoucherId = x.ReceiptVoucherId,
                ReceiptVoucherNo = x.ReceiptVoucherNo,
                CancelReason = x.CancelReason,
                CreatedBy = x.CreatedBy,
                CreatedByName = NameOf(x.CreatedBy),
                CreatedDate = x.CreatedDate,
                ModifiedBy = x.ModifiedBy,
                ModifiedDate = x.ModifiedDate,
                ApprovedBy = x.ApprovedBy,
                ApprovedByName = NameOf(x.ApprovedBy),
                ApprovedDate = x.ApprovedDate,
                PostedBy = x.PostedBy,
                PostedByName = NameOf(x.PostedBy),
                PostedDate = x.PostedDate,
                CancelledBy = x.CancelledBy,
                CancelledByName = NameOf(x.CancelledBy),
                CancelledDate = x.CancelledDate
            };

        List<TLine> lines =
            await _context
                .Set<TLine>()
                .AsNoTracking()
                .Where(l => l.SalesInvoiceId == id)
                .OrderBy(l => l.LineNo)
                .ToListAsync();

        dto.Lines =
            lines.Select(l => ToLineDto(l)).ToList();

        // MB : electric bikes have a motor, not an engine
        if (Page.PageType == "MB")
        {
            HashSet<long> electric =
                await ElectricBikesAsync(dto.Lines.Select(l => l.ProductId));

            foreach (SalesInvoiceLineDto line in dto.Lines)
            {
                line.IsElectric = electric.Contains(line.ProductId);
            }
        }

        List<TPayment> payments =
            await _context
                .Set<TPayment>()
                .AsNoTracking()
                .Where(p => p.SalesInvoiceId == id)
                .OrderBy(p => p.LineNo)
                .ToListAsync();

        dto.Payments =
            payments.Select(p => ToDebitDto(p)).ToList();

        // Check status / clearing voucher from the Receipt Voucher
        if (x.ReceiptVoucherId.HasValue)
        {
            long voucherId =
                x.ReceiptVoucherId.Value;

            Dictionary<int, (string Status, string Cleared)> checks =
                (
                    await _context
                        .Set<ReceiptVoucherPaymentsEntity>()
                        .AsNoTracking()
                        .Where(p => p.ReceiptVoucherId == voucherId)
                        .Select(p => new { p.LineNo, p.CheckStatus, p.ClearedVoucherNo })
                        .ToListAsync()
                )
                .GroupBy(p => p.LineNo)
                .ToDictionary(
                    g => g.Key,
                    g => (g.First().CheckStatus ?? string.Empty, g.First().ClearedVoucherNo ?? string.Empty));

            for (int i = 0; i < payments.Count; i++)
            {
                if (checks.TryGetValue(payments[i].LineNo, out var check))
                {
                    dto.Payments[i].CheckStatus = check.Status;

                    dto.Payments[i].ClearedVoucherNo = check.Cleared;
                }
            }
        }

        // MB : registration on the invoice
        if (x is IMotorBikeSaleHeader bike)
        {
            dto.RegistrationTypeId = bike.RegistrationTypeId;
            dto.RegistrationTypeName = bike.RegistrationTypeName ?? string.Empty;
            dto.RegistrationAmount = bike.RegistrationAmount;
            dto.RegistrationPartialAmount = bike.RegistrationPartialAmount;
            dto.RegistrationCount = bike.RegistrationCount;
            dto.RegistrationTotal = bike.RegistrationTotal;
            dto.RegistrationCommission = bike.RegistrationCommission;
            dto.RegistrationStatus = bike.RegistrationStatus ?? string.Empty;
            dto.RegistrationReversalNo = bike.RegistrationReversalNo ?? string.Empty;
            dto.RegistrationReversedDate = bike.RegistrationReversedDate;
            dto.RegistrationReverseReason = bike.RegistrationReverseReason ?? string.Empty;
            dto.MembershipFeeTotal = bike.MembershipFeeTotal;
        }

        // Booking taken (MB / SP / AC)
        dto.BookingId = x.BookingId;
        dto.BookingIds = BookingIdList(x.BookingId, x.BookingIds);
        dto.BookingNo = x.BookingNo ?? string.Empty;
        dto.BookingAdvance = x.BookingAdvance;

        // MB : the Sales Enquiry of the sale
        if (Page.PageType == "MB")
        {
            (dto.SalesEnquiryId, dto.SalesEnquiryNo) =
                await AppCore.Infrastructure.Platform.Sales.EnquirySaleLink.OfInvoiceAsync(_context, x.SalesInvoiceId);
        }

        // Exchange (MB)
        dto.ExchangePurchaseId = x.ExchangePurchaseId;
        dto.ExchangePurchaseNo = x.ExchangePurchaseNo ?? string.Empty;
        dto.ExchangeAmount = x.ExchangeAmount;

        // Quotation it was made from
        dto.QuotationId = x.QuotationId;
        dto.QuotationNo = x.QuotationNo ?? string.Empty;

        // Checks received on the invoice that are not cleared yet
        if (x.Status == StatusPosted && x.ReceiptVoucherId.HasValue)
        {
            var checksInHand =
                await AppCore.Infrastructure.Platform.Sales.RegistrationHold.ChecksOfReceiptsAsync(
                    _context,
                    new List<long> { x.ReceiptVoucherId.Value });

            if
            (
                checksInHand.TryGetValue(x.ReceiptVoucherId.Value, out var checkHeld)
                &&
                // (a dishonoured check paid another way since : not shown)
                (
                    !checkHeld.AllDishonoured
                    ||
                    (await CreditDueAsync(new[] { x })).GetValueOrDefault(x.SalesInvoiceId) > 0m
                )
            )
            {
                dto.CheckInHand = checkHeld.Amount;
                dto.CheckNote = checkHeld.Text;
            }
        }

        // MB : registration fees still to collect, not on the invoice
        if (x is IMotorBikeSaleHeader && x.Status == StatusPosted)
        {
            var registrationHold =
                await AppCore.Infrastructure.Platform.Sales.RegistrationHold.OfInvoicesAsync(
                    _context,
                    new List<long> { x.SalesInvoiceId });

            if (registrationHold.TryGetValue(x.SalesInvoiceId, out var held) && held.State == "Partial")
            {
                dto.RegistrationDue = Math.Max(0m, held.Due);
            }
        }


        // In-House EMI : the principal still due comes from the
        // agreement, and a posted return settles it
        if ((await EmiSettleAsync(new[] { x })).TryGetValue(x.SalesInvoiceId, out EmiSettle? settle))
        {
            dto.PaidAmount = settle.Paid;
            dto.DueAmount = settle.Due;
            dto.ReturnAdjusted = settle.Adjusted;
            dto.ReturnNos = settle.ReturnNos;
            dto.ReturnState = settle.State;
        }

        // Credit sale : the due follows what was collected later
        if ((await CreditDueAsync(new[] { x })).TryGetValue(x.SalesInvoiceId, out decimal creditDue))
        {
            dto.PaidAmount = x.PaidAmount + (x.DueAmount - creditDue);
            dto.DueAmount = creditDue;

            // the charge of a dishonoured check is not the price
            dto.CheckCharge = _checkCharges.GetValueOrDefault(x.SalesInvoiceId);
            dto.PaidAmount += dto.CheckCharge;
        }

        // Cancelled : the later due collections are kept too
        if ((await CancelledLaterPaidAsync(new[] { x })).TryGetValue(x.SalesInvoiceId, out decimal laterPaid))
        {
            dto.PaidAmount += laterPaid;
        }

        // Spare Parts & Lubricant counter sale : the workshop's
        // "Show VAT on Prints" switch (owner 2026-12-18)
        if (Page.PageType == "SP")
        {
            dto.ShowVatOnPrint =
                (await AppCore.Infrastructure.Repositories.ServiceOperations.Ws.SwitchesAsync(_context)).ShowVatOnInvoicePrint;
        }

        return dto;
    }


    private async Task<Dictionary<long, string>>
        UserNamesAsync
        (
            IEnumerable<long?> userIds
        )
    {
        List<long> ids =
            userIds
                .Where(x => x.HasValue)
                .Select(x => x!.Value)
                .Distinct()
                .ToList();

        var rows =
            await _context
                .Set<UserProfileEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.UserProfileId))
                .Select(x => new { x.UserProfileId, x.DisplayName, x.FullName, x.UserName })
                .ToListAsync();

        return rows
            .GroupBy(x => x.UserProfileId)
            .ToDictionary
            (
                g => g.Key,
                g =>
                {
                    var row = g.First();

                    return !string.IsNullOrWhiteSpace(row.DisplayName)
                        ? row.DisplayName
                        : !string.IsNullOrWhiteSpace(row.FullName)
                            ? row.FullName
                            : row.UserName ?? string.Empty;
                }
            );
    }


    //===========================================================
    // Get Defaults : number preview, branch, warehouses, sales
    // persons, switches, VAT
    //===========================================================

    //===========================================================
    // Defaults cache (2026-11-11 : the Add page waited 16 s for
    // the defaults). Lists that rarely change (warehouses, stock
    // holders, sales persons, categories, VAT, registration types,
    // business lines) are kept 60 s per database; the switches,
    // the user's branch and the number preview stay live.
    //===========================================================

    private static readonly ConcurrentDictionary<string, (DateTime At, object Value)>
        DefaultsCache =
            new();

    private static readonly TimeSpan DefaultsCacheFor =
        TimeSpan.FromSeconds(60);

    private async Task<T>
        CachedAsync<T>
        (
            string key,
            Func<Task<T>> load
        )
    {
        var connection =
            _context.Database.GetDbConnection();

        string fullKey =
            $"{connection.DataSource}/{connection.Database}|{Page.PageType}|{key}";

        if
        (
            DefaultsCache.TryGetValue(fullKey, out var hit)
            &&
            DateTime.UtcNow - hit.At < DefaultsCacheFor
            &&
            hit.Value is T value
        )
        {
            return value;
        }

        T fresh =
            await load();

        DefaultsCache[fullKey] =
            (DateTime.UtcNow, fresh!);

        return fresh;
    }


    public async Task<SalesInvoiceDefaultsDto>
        GetDefaultsAsync
        (
            string pageType,
            long branchId,
            DateOnly invoiceDate,
            long userId
        )
    {
        SalesInvoicePage page =
            PageOf(pageType);

        SwitchSet switches =
            await SwitchesAsync();

        SalesInvoiceDefaultsDto result =
            new()
            {
                PageType = page.PageType,
                Today = DateText(BusinessToday()),
                InvoiceDate = DateText(invoiceDate),
                Switches = ToSwitchesDto(switches),
                // (not with EMI Management off for this company)
                // (SP / AC too, 2026-12-02 : Credit Card EMI only)
                EmiAvailable = AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(AppCore.Application.Platform.Tenancy.ModuleKeys.Emi),
                MaxPriceEditPercent = switches.AllowPriceEdit ? switches.MaxPriceEditPercent : null,
                MaxDiscountPercent = switches.AllowDiscount ? switches.MaxDiscountPercent : null,
                MaxDiscountTk = switches.AllowDiscount ? switches.MaxDiscountTk : null,
                DefaultSalesPersonId = userId
            };

        // MB : registration types usable on the invoice date
        if (page.PageType == "MB" && switches.AllowRegistration)
        {
            result.RegistrationOptions =
                (await CachedAsync($"reg|{invoiceDate:yyyy-MM-dd}", () => RegistrationOnInvoice.OptionsAsync(_context, invoiceDate, true)))
                    .Select
                    (
                        x =>
                            new SalesInvoiceRegistrationOptionDto
                            {
                                RegistrationTypeId = x.RegistrationTypeId,
                                Code = x.Code,
                                Name = x.Name,
                                VehiclePower = x.VehiclePower,
                                IsDefault = x.IsDefault,
                                HasRates = x.HasRates,
                                Minimum = x.Minimum,
                                Maximum = x.Maximum
                            }
                    )
                    .ToList();
        }

        // Branch Assignment : a user not allotted to the branch
        // gets no branch at all (nothing loads, everything blocked)
        result.UserAllottedToBranch =
            await UserAllottedToBranchAsync(
                userId,
                branchId);

        var branch =
            result.UserAllottedToBranch
                ? await _context
                    .Set<BranchesEntity>()
                    .AsNoTracking()
                    .Where(x => x.BranchId == branchId && !x.IsDeleted)
                    .Select(x => new { x.BranchId, x.BranchCode, x.BranchName })
                    .FirstOrDefaultAsync()
                : null;

        if (branch != null)
        {
            result.Branch =
                new SalesInvoiceBranchDto
                {
                    BranchId = branch.BranchId,
                    BranchCode = branch.BranchCode ?? string.Empty,
                    BranchName = branch.BranchName ?? string.Empty
                };
        }

        //=======================================================
        // Business Configuration : the branch must run the page's
        // business line (wing core business or an active extra
        // business). If not, no warehouse is offered and the page
        // blocks entry; save / quote refuse it too.
        //=======================================================

        string businessLine =
            BusinessLineOf(
                page.PageType);

        result.BusinessLine =
            businessLine;

        result.BranchRunsLine =
            branch != null
            &&
            await CachedAsync(
                $"line|{branchId}|{businessLine}|{BusinessLineAccess.Today():yyyy-MM-dd}",
                () => BranchRunsLineAsync(
                    branchId,
                    businessLine));

        if (!result.UserAllottedToBranch)
        {
            result.BranchLineMessage =
                NotAllottedMessage;
        }
        else if (!result.BranchRunsLine)
        {
            result.BranchLineMessage =
                BranchLineMessage(
                    branch?.BranchName ?? "This branch",
                    businessLine);
        }

        HashSet<long> allowedWarehouseIds =
            result.BranchRunsLine
                ? await CachedAsync(
                    $"allowed|{businessLine}|{BusinessLineAccess.Today():yyyy-MM-dd}",
                    () => BusinessLineAccess.AllowedWarehouseIdsAsync(
                        _context,
                        businessLine))
                : new HashSet<long>();

        //=======================================================
        // Warehouses : active, of the branch, allowed for the
        // business line; those holding saleable stock of the page
        // come first (the default is one of them when possible)
        //=======================================================

        List<WarehousesEntity> warehouses =
            (
                await CachedAsync(
                    $"warehouses|{branchId}",
                    () => _context
                        .Set<WarehousesEntity>()
                        .AsNoTracking()
                        .Where(x => !x.IsDeleted && x.IsActive && x.BranchId == branchId)
                        .ToListAsync())
            )
            .Where(x => allowedWarehouseIds.Contains(x.WarehouseId))
            .ToList();

        List<long> warehouseIds =
            warehouses.Select(x => x.WarehouseId).ToList();

        List<long?> nullableIds =
            warehouseIds.Select(x => (long?)x).ToList();

        // Motor bikes : the bikes (chassis) in stock show which
        // warehouses hold stock (one small indexed table instead of
        // adding up every stock movement : the page opened slowly)
        if (page.PageType == "MB")
        {
            return await DefaultsTailAsync(
                result,
                page,
                branchId,
                invoiceDate,
                warehouses,
                await CachedAsync(
                    $"stock|MB|{branchId}|{string.Join(",", warehouseIds)}",
                    async () =>
                (
                    await _context
                        .Set<MotorBikeUnitsEntity>()
                        .AsNoTracking()
                        .Where
                        (
                            x =>
                                !x.IsDeleted
                                &&
                                x.Status == UnitInStock
                                &&
                                x.WarehouseId != null
                                &&
                                warehouseIds.Contains(x.WarehouseId.Value)
                        )
                        .Select(x => x.WarehouseId!.Value)
                        .Distinct()
                        .ToListAsync()
                )
                .ToHashSet()));
        }

        var held =
            await CachedAsync(
                $"stock|{page.PageType}|{branchId}|{string.Join(",", warehouseIds)}",
                () =>
            (
                from m in _context.Set<StockMovementsEntity>().AsNoTracking()

                join b in _context.Set<StockBatchesEntity>().AsNoTracking()
                    on m.StockBatchId equals b.StockBatchId

                where m.ProductType == page.PageType
                      &&
                      m.Bucket == BatchOnHand
                      &&
                      nullableIds.Contains(m.WarehouseId)
                      &&
                      b.Mrp > 0
                      &&
                      b.Status != BatchCancelled

                group m by m.WarehouseId into g

                select new
                {
                    WarehouseId = g.Key,
                    Quantity = g.Sum(x => x.QuantityIn - x.QuantityOut)
                }
            )
            .ToListAsync());

        HashSet<long> withStock =
            held
                .Where(x => x.WarehouseId.HasValue && x.Quantity > 0)
                .Select(x => x.WarehouseId!.Value)
                .ToHashSet();

        return await DefaultsTailAsync(
            result,
            page,
            branchId,
            invoiceDate,
            warehouses,
            withStock);
    }


    // Defaults after the stock check : warehouses (those holding
    // stock first), sales persons, categories, VAT, number preview
    private async Task<SalesInvoiceDefaultsDto>
        DefaultsTailAsync
        (
            SalesInvoiceDefaultsDto result,
            SalesInvoicePage page,
            long branchId,
            DateOnly invoiceDate,
            List<WarehousesEntity> warehouses,
            HashSet<long> withStock
        )
    {

        result.Warehouses =
            warehouses
                .OrderByDescending(x => withStock.Contains(x.WarehouseId))
                .ThenByDescending(x => x.IsDefault)
                .ThenBy(x => x.WarehouseName)
                .Select
                (
                    x =>
                        new SalesInvoiceWarehouseDto
                        {
                            WarehouseId = x.WarehouseId,
                            WarehouseCode = x.WarehouseCode,
                            WarehouseName = x.WarehouseName,
                            IsDefault = x.IsDefault,
                            HasStock = withStock.Contains(x.WarehouseId)
                        }
                )
                .ToList();

        // Default : the branch default if it holds the page's stock,
        // else the first one holding it, else the branch default,
        // else the first allowed one
        result.DefaultWarehouseId =
            result.Warehouses.FirstOrDefault(x => x.IsDefault && x.HasStock)?.WarehouseId
            ?? result.Warehouses.FirstOrDefault(x => x.HasStock)?.WarehouseId
            ?? result.Warehouses.FirstOrDefault(x => x.IsDefault)?.WarehouseId
            ?? result.Warehouses.FirstOrDefault()?.WarehouseId;

        //=======================================================
        // Sales persons : active user profiles of the wing of the
        // branch, with the Head Office ones (owner 2026-12-08 : a
        // showroom does not load Service Center people; WingPeople
        // says when everybody is offered)
        //=======================================================

        var salesPeople =
            await global::AppCore.Infrastructure.Repositories.Settings.GeneralSettings.WingPeople.ForBranchAsync(_context, branchId);

        result.SalesPersons =
            (
                await CachedAsync(
                    "persons",
                    () => _context
                        .Set<UserProfileEntity>()
                        .AsNoTracking()
                        .Where(x => !x.IsDeleted && x.IsActive)
                        .Select(x => new { x.UserProfileId, x.DisplayName, x.FullName, x.UserName })
                        .ToListAsync())
            )
            .Where(x => salesPeople.AllowsUser(x.UserProfileId))
            .Select
            (
                x =>
                    new SalesInvoicePersonDto
                    {
                        UserProfileId = x.UserProfileId,
                        DisplayName =
                            !string.IsNullOrWhiteSpace(x.DisplayName)
                                ? x.DisplayName
                                : !string.IsNullOrWhiteSpace(x.FullName)
                                    ? x.FullName
                                    : x.UserName ?? string.Empty,
                        UserName = x.UserName ?? string.Empty
                    }
            )
            .OrderBy(x => x.DisplayName)
            .ToList();

        //=======================================================
        // Add Items filters : categories / sub categories that
        // hold the page's active products
        //=======================================================

        await LoadCategoriesAsync(
            result);

        //=======================================================
        // Sales VAT applicable on the date
        //=======================================================

        VatApplicabilityDto applicability =
            await CachedAsync(
                $"vat|{page.VatLine}|{invoiceDate:yyyy-MM-dd}",
                () => _vatApplicability.GetAsync(
                    page.VatLine,
                    invoiceDate));

        result.VatApplicable =
            applicability.SalesVatApplicable;

        result.VatApplicableSince =
            applicability.SalesSince;

        result.VatOnTop =
            page.PageType != "MB"
            && result.VatApplicable
            && !await _vatApplicability.PriceIncludesVatAsync(page.VatLine, invoiceDate, true);

        //=======================================================
        // Period and number preview (nothing reserved)
        //=======================================================

        try
        {
            VoucherPeriodDto period =
                await _numberService.ResolvePeriodAsync(
                    branchId,
                    invoiceDate);

            result.Branch =
                new SalesInvoiceBranchDto
                {
                    BranchId = period.BranchId,
                    BranchCode = period.BranchCode,
                    BranchName = period.BranchName
                };

            result.FinancialYearId = period.FinancialYearId;
            result.FinancialYearName = period.FinancialYearName;
            result.FinancialYearCode = period.FinancialYearCode;

            VoucherNumberDto number =
                await _numberService.PeekAsync(
                    page.Prefix,
                    branchId,
                    invoiceDate);

            result.NextNumberPreview =
                number.VoucherNo;
        }
        catch (InvalidOperationException ex)
        {
            result.Message = ex.Message;
        }

        return result;
    }


    private async Task LoadCategoriesAsync
    (
        SalesInvoiceDefaultsDto result
    )
    {
        var cached =
            await CachedAsync(
                $"categories|{Page.PageType}",
                async () =>
                {
                    SalesInvoiceDefaultsDto lists =
                        new();

                    await LoadCategoriesFreshAsync(
                        lists);

                    return (lists.Categories, lists.SubCategories);
                });

        result.Categories =
            cached.Categories;

        result.SubCategories =
            cached.SubCategories;
    }


    private async Task LoadCategoriesFreshAsync
    (
        SalesInvoiceDefaultsDto result
    )
    {
        var used =
            await ProductRows()
                .Where(x => !x.IsDeleted && x.IsActive)
                .Select(x => new { x.ProductCategoryId, x.ProductSubCategoryId })
                .Distinct()
                .ToListAsync();

        List<long> categoryIds =
            used.Select(x => x.ProductCategoryId).Distinct().ToList();

        List<long> subCategoryIds =
            used.Select(x => x.ProductSubCategoryId).Distinct().ToList();

        result.Categories =
            await _context
                .Set<ProductCategoryEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && categoryIds.Contains(x.ProductCategoryId))
                .OrderBy(x => x.CategoryName)
                .Select
                (
                    x =>
                        new SalesInvoiceCategoryDto
                        {
                            Id = x.ProductCategoryId,
                            Code = x.CategoryCode,
                            Name = x.CategoryName
                        }
                )
                .ToListAsync();

        result.SubCategories =
            await _context
                .Set<ProductSubCategoryEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && subCategoryIds.Contains(x.ProductSubCategoryId))
                .OrderBy(x => x.SubCategoryName)
                .Select
                (
                    x =>
                        new SalesInvoiceCategoryDto
                        {
                            Id = x.ProductSubCategoryId,
                            ParentId = x.ProductCategoryId,
                            Code = x.SubCategoryCode,
                            Name = x.SubCategoryName
                        }
                )
                .ToListAsync();
    }


    //===========================================================
    // Products : search by code / part no / name, or a scanned
    // barcode (<code without hyphens>B<StockBatchId>). A
    // category / sub category narrows the search, and alone it
    // lists that category's products. A scan ignores them.
    // browse : the product dropdown's list (no text needed).
    //===========================================================

    public async Task<List<SalesInvoiceProductDto>>
        GetProductsAsync
        (
            string pageType,
            long warehouseId,
            string? search,
            long? categoryId = null,
            long? subCategoryId = null,
            bool browse = false
        )
    {
        PageOf(pageType);

        RequireWiredPage();

        string text =
            (search ?? string.Empty).Trim();

        long category =
            categoryId.GetValueOrDefault();

        long subCategory =
            subCategoryId.GetValueOrDefault();

        if (text.Length == 0 && category <= 0 && subCategory <= 0 && !browse)
        {
            return new List<SalesInvoiceProductDto>();
        }

        long? scannedBatchId =
            null;

        List<long> ids;

        Match barcode =
            BarcodePattern.Match(text);

        if (text.Length > 0 && barcode.Success)
        {
            string key =
                barcode.Groups[1].Value.ToUpperInvariant();

            ids =
                await ProductRows()
                    .Where(x => !x.IsDeleted && x.ProductCode.Replace("-", "").ToUpper() == key)
                    .Select(x => x.ProductId)
                    .Take(1)
                    .ToListAsync();

            if (ids.Count > 0 && long.TryParse(barcode.Groups[2].Value, out long batchId))
            {
                scannedBatchId = batchId;
            }
        }
        else
        {
            ids = new List<long>();
        }

        if (ids.Count == 0)
        {
            string upper =
                text.ToUpperInvariant();

            ids =
                await ProductRows()
                    .Where
                    (
                        x =>
                            !x.IsDeleted
                            &&
                            x.IsActive
                            &&
                            (category <= 0 || x.ProductCategoryId == category)
                            &&
                            (subCategory <= 0 || x.ProductSubCategoryId == subCategory)
                            &&
                            (
                                upper == ""
                                ||
                                x.ProductCode.ToUpper().Contains(upper)
                                ||
                                x.PartNumber.ToUpper().Contains(upper)
                                ||
                                x.PartName.ToUpper().Contains(upper)
                            )
                    )
                    .OrderBy(x => x.PartNumber)
                    .Select(x => x.ProductId)
                    .Take(browse ? MaxBrowseResults : 200)
                    .ToListAsync();

            scannedBatchId = null;
        }

        if (ids.Count == 0)
        {
            return new List<SalesInvoiceProductDto>();
        }

        Dictionary<long, ProductInfo> products =
            await ProductsAsync(ids);

        StockView stock =
            await StockAsync(
                warehouseId,
                ids,
                false);

        Dictionary<long, (decimal Mrp, DateOnly Date, string SourceNo)> current =
            await PriceIndexWriter.CurrentAsync(
                _context,
                Page.PageType,
                ids);

        bool giftSale =
            (await SwitchesAsync()).AllowGiftSale;

        return products.Values
            .Select
            (
                p =>
                {
                    List<BatchStock> fifo =
                        stock.Saleable.GetValueOrDefault(p.ProductId)
                        ?? new List<BatchStock>();

                    decimal indexMrp =
                        current.TryGetValue(p.ProductId, out var row)
                            ? row.Mrp
                            : 0m;

                    return new SalesInvoiceProductDto
                    {
                        ProductId = p.ProductId,
                        ProductCode = p.ProductCode,
                        PartNumber = p.PartNumber,
                        PartName = p.PartName,
                        ProductName = p.ProductName,
                        ProductType = p.ProductType,
                        Unit = p.Unit,
                        OnHand = fifo.Sum(x => x.OnHand),
                        Mrp = fifo.Count > 0 ? fifo.Min(x => x.Mrp) : indexMrp,
                        LatestMrp = fifo.Count > 0 ? fifo[^1].Mrp : indexMrp,
                        UnpricedOnHand = stock.Unpriced.GetValueOrDefault(p.ProductId),
                        GiftOnly = p.GiftUse.Length > 0 && !giftSale,
                        MrpCount = fifo.Select(x => x.Mrp).Distinct().Count(),
                        HasMixedMrp = fifo.Select(x => x.Mrp).Distinct().Count() > 1,
                        ScannedBatchId = scannedBatchId,
                        IsActive = p.IsActive,
                        ProductCategoryId = p.ProductCategoryId,
                        ProductSubCategoryId = p.ProductSubCategoryId,
                        ImagePath = p.ImagePath
                    };
                }
            )
            .OrderByDescending(x => x.OnHand > 0)
            .ThenBy(x => x.ProductName)
            .Take(browse ? MaxBrowseResults : MaxProductResults)
            .ToList();
    }


    //===========================================================
    // Customer lookup by phone (11 digits, starts 01)
    //===========================================================

    private static string CheckPhone
    (
        string? phone
    )
    {
        string clean =
            (phone ?? string.Empty).Trim();

        if (!PhonePattern.IsMatch(clean))
        {
            throw new InvalidOperationException(
                "Phone must be 11 digits starting with 01 (e.g. 01711223344).");
        }

        return clean;
    }


    private async Task<SalesInvoiceCustomerDto>
        CustomerDtoAsync
        (
            CustomerProfilesEntity x,
            DateOnly date
        )
    {
        decimal balance =
            await BalanceAsync(
                x.ReceivableLedgerCode);

        return new SalesInvoiceCustomerDto
        {
            Found = true,
            CustomerId = x.CustomerId,
            CustomerCode = x.CustomerCode,
            DisplayName = x.DisplayName,
            Name = x.CustomerName,
            Phone = x.Phone1,
            Address = x.PresentAddress,
            CustomerType = x.CustomerType,
            IsWalkIn = x.IsWalkIn,
            CustomerTag = CustomerTagOf(x.CustomerType, x.IsWalkIn),
            IsCorporate = x.IsCorporate && x.CustomerType == CustomerInbound,
            IsActive = x.IsActive,
            ReceivableLedgerCode = x.ReceivableLedgerCode,
            Balance = balance,
            BalanceSide = balance > 0m ? "Dr" : balance < 0m ? "Cr" : string.Empty,
            CreditLimit = x.CreditLimit,
            StopSaleOnDue = x.StopSaleOnDue,
            Membership =
                ToMembershipDto(
                    await MembershipAsync(
                        x.CustomerId,
                        date)),
            CanAddWalkIn = false,
            Message = x.IsActive ? string.Empty : "This customer is inactive."
        };
    }


    private async Task<CustomerProfilesEntity?>
        CustomerByPhoneAsync
        (
            string phone
        )
    {
        return await _context
                   .Set<CustomerProfilesEntity>()
                   .AsNoTracking()
                   .Where(x => !x.IsDeleted && x.Phone1 == phone)
                   .OrderBy(x => x.CustomerId)
                   .FirstOrDefaultAsync()
               ??
               await _context
                   .Set<CustomerProfilesEntity>()
                   .AsNoTracking()
                   .Where(x => !x.IsDeleted && x.Phone2 == phone)
                   .OrderBy(x => x.CustomerId)
                   .FirstOrDefaultAsync();
    }


    //===========================================================
    // Customer live search (counter) : phone 1 / phone 2 start
    // with the digits, or name / code contain the text; active
    // customers only; exact phone first, then name; at most 10
    //===========================================================

    private const int CustomerSearchLimit =
        10;

    // what the Find pop-up sends for "the latest customers"
    private const string CustomerLatestKey =
        "~latest";

    private const int CustomerLatestEach =
        10;

    public async Task<List<SalesInvoiceCustomerSearchItemDto>>
        SearchCustomersAsync
        (
            string pageType,
            string? text
        )
    {
        PageOf(pageType);

        string term =
            (text ?? string.Empty).Trim();

        // Find pop-up, nothing typed yet (owner 2026-12-07) : the
        // latest added customers, 10 Inbound then 10 Outside
        if (term == CustomerLatestKey)
        {
            List<CustomerProfilesEntity> latest =
                new();

            foreach (string type in new[] { CustomerInbound, CustomerOutside })
            {
                latest.AddRange(
                    await _context
                        .Set<CustomerProfilesEntity>()
                        .AsNoTracking()
                        .Where(x => !x.IsDeleted && x.IsActive && !x.IsWalkIn && x.CustomerType == type)
                        .OrderByDescending(x => x.CustomerId)
                        .Take(CustomerLatestEach)
                        .ToListAsync());
            }

            return latest
                .Select
                (
                    x =>
                        new SalesInvoiceCustomerSearchItemDto
                        {
                            CustomerId = x.CustomerId,
                            CustomerCode = x.CustomerCode ?? string.Empty,
                            CustomerName = x.CustomerName ?? string.Empty,
                            DisplayName = x.DisplayName ?? string.Empty,
                            Phone1 = x.Phone1 ?? string.Empty,
                            Phone2 = x.Phone2 ?? string.Empty,
                            CustomerType = x.CustomerType ?? string.Empty,
                            IsWalkIn = x.IsWalkIn,
                            IsCorporate = x.IsCorporate && x.CustomerType == CustomerInbound,
                            MatchedOn = "Latest"
                        }
                )
                .ToList();
        }

        if (term.Length < 3)
        {
            return new List<SalesInvoiceCustomerSearchItemDto>();
        }

        string digits =
            new string(term.Where(char.IsDigit).ToArray());

        bool isPhone =
            digits.Length >= 3
            &&
            digits.Length == term.Replace(" ", string.Empty).Replace("-", string.Empty).Length;

        string like =
            "%" + term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";

        IQueryable<CustomerProfilesEntity> query =
            _context
                .Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive);

        List<CustomerProfilesEntity> rows =
            isPhone
                ? await query
                    .Where
                    (
                        x =>
                            x.Phone1.StartsWith(digits)
                            ||
                            x.Phone2.StartsWith(digits)
                    )
                    .OrderBy(x => x.Phone1 == digits ? 0 : x.Phone2 == digits ? 1 : 2)
                    .ThenBy(x => x.CustomerName)
                    .Take(CustomerSearchLimit)
                    .ToListAsync()
                : await query
                    .Where
                    (
                        x =>
                            EF.Functions.ILike(x.CustomerName, like)
                            ||
                            EF.Functions.ILike(x.CustomerCode, like)
                            ||
                            EF.Functions.ILike(x.DisplayName, like)
                    )
                    .OrderBy(x => x.CustomerName)
                    .Take(CustomerSearchLimit)
                    .ToListAsync();

        return rows
            .Select
            (
                x =>
                    new SalesInvoiceCustomerSearchItemDto
                    {
                        CustomerId = x.CustomerId,
                        CustomerCode = x.CustomerCode ?? string.Empty,
                        CustomerName = x.CustomerName ?? string.Empty,
                        DisplayName = x.DisplayName ?? string.Empty,
                        Phone1 = x.Phone1 ?? string.Empty,
                        Phone2 = x.Phone2 ?? string.Empty,
                        CustomerType = x.CustomerType ?? string.Empty,
                        IsWalkIn = x.IsWalkIn,
                        IsCorporate = x.IsCorporate && x.CustomerType == CustomerInbound,
                        MatchedOn =
                            isPhone
                                ? ((x.Phone1 ?? string.Empty).StartsWith(digits) ? "Phone 1" : "Phone 2")
                                : (x.CustomerCode ?? string.Empty).Contains(term, StringComparison.OrdinalIgnoreCase)
                                    ? "Code"
                                    : "Name"
                    }
            )
            .ToList();
    }


    public async Task<SalesInvoiceCustomerDto>
        LookupCustomerAsync
        (
            string pageType,
            string? phone,
            DateOnly date
        )
    {
        PageOf(pageType);

        string clean =
            CheckPhone(phone);

        CustomerProfilesEntity? customer =
            await CustomerByPhoneAsync(clean);

        if (customer != null)
        {
            return await CustomerDtoAsync(
                customer,
                date);
        }

        SwitchSet switches =
            await SwitchesAsync();

        return new SalesInvoiceCustomerDto
        {
            Found = false,
            Phone = clean,
            CanAddWalkIn = switches.AllowWalkIn,
            Message = "Customer not found."
        };
    }


    //===========================================================
    // Credit Sale pop-up : the customer's credit limit. Switch
    // Edit Credit Limit on Sales Invoice ON, at most its Max
    // Limit, never under what the customer owes.
    //===========================================================
    public async Task<SalesInvoiceCustomerDto>
        SetCreditLimitAsync
        (
            string pageType,
            long customerId,
            decimal creditLimit,
            long userId
        )
    {
        PageOf(pageType);

        SwitchSet switches =
            await SwitchesAsync();

        if (!switches.AllowCreditSale)
        {
            throw new InvalidOperationException(
                "Credit sale is not allowed (System Configuration \u203a Allow Credit Sale is OFF).");
        }

        if (!switches.AllowEditCreditLimit)
        {
            throw new InvalidOperationException(
                "The credit limit is not changed here (System Configuration \u203a Edit Credit Limit on Sales Invoice is OFF). Change it on Customer Profiles.");
        }

        if (switches.MaxCreditLimit is not decimal max)
        {
            throw new InvalidOperationException(
                "System Configuration \u203a Edit Credit Limit on Sales Invoice has no Max Limit : the admin sets it first.");
        }

        CustomerProfilesEntity customer =
            await _context
                .Set<CustomerProfilesEntity>()
                .FirstOrDefaultAsync(x => x.CustomerId == customerId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Customer not found.");

        if (customer.IsWalkIn)
        {
            throw new InvalidOperationException(
                $"'{customer.DisplayName}' is a walk-in customer : cash only, no credit limit.");
        }

        if (!customer.IsActive)
        {
            throw new InvalidOperationException(
                $"Customer '{customer.DisplayName}' is inactive.");
        }

        decimal limit =
            decimal.Round(creditLimit, 2, MidpointRounding.AwayFromZero);

        decimal used =
            Math.Max(0m, await BalanceAsync(customer.ReceivableLedgerCode));

        if (limit < 0m)
        {
            throw new InvalidOperationException(
                "The credit limit cannot be negative.");
        }

        if (limit < used)
        {
            throw new InvalidOperationException(
                $"'{customer.DisplayName}' already owes {Amount(used)} : the credit limit cannot be less.");
        }

        if (limit > max)
        {
            throw new InvalidOperationException(
                $"The credit limit cannot be above {Amount(max)} (System Configuration \u203a Edit Credit Limit on Sales Invoice, Max Limit).");
        }

        customer.CreditLimit = limit;
        customer.ModifiedBy = userId;
        customer.ModifiedDate = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return await CustomerDtoAsync(
            customer,
            BusinessToday());
    }
    //===========================================================
    // Add Customer (walk-in) : an Outside customer tagged Walk-in,
    // made by Customer Profiles (COS code, receivable ledger).
    // Only by this button, never on invoice save.
    //===========================================================

    public async Task<SalesInvoiceCustomerDto>
        CreateWalkInCustomerAsync
        (
            string pageType,
            SalesInvoiceWalkInDto dto,
            long userId
        )
    {
        PageOf(pageType);

        SwitchSet switches =
            await SwitchesAsync();

        if (!switches.AllowWalkIn)
        {
            throw new InvalidOperationException(
                "Walk-in customers cannot be added (System Configuration › Allow Walk-in Customers is OFF). Add the customer on Customer Profiles.");
        }

        string phone =
            CheckPhone(dto?.Phone);

        string name =
            OneLine(dto?.Name, 150);

        if (name.Length == 0)
        {
            throw new InvalidOperationException(
                "Name is required.");
        }

        CustomerProfilesEntity? taken =
            await CustomerByPhoneAsync(phone);

        if (taken != null)
        {
            throw new InvalidOperationException(
                $"Phone {phone} already belongs to {taken.DisplayName} ({taken.CustomerCode}).");
        }

        long customerId =
            await _customers.CreateAsync(
                new CreateCustomerProfilesDto
                {
                    CustomerType = CustomerOutside,
                    CustomerName = name,
                    Phone1 = phone,
                    PresentAddress = OneLine(dto?.Address, 500),
                    CreditLimit = 0m,
                    IsWalkIn = true,
                    IsActive = true,
                    Remarks = $"Walk-in customer added on {Page.Title}."
                },
                userId);

        CustomerProfilesEntity created =
            await _context
                .Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .FirstAsync(x => x.CustomerId == customerId);

        return await CustomerDtoAsync(
            created,
            BusinessToday());
    }


    //===========================================================
    // Quote (nothing saved)
    //===========================================================

    public async Task<SalesInvoiceQuoteDto>
        QuoteAsync
        (
            CreateSalesInvoiceDto dto,
            bool canGiveSpecialDiscount,
            long userId,
            bool quotation = false,
            string invoiceNo = ""
        )
    {
        PageOf(dto.PageType);

        PricedInvoice priced =
            await PriceAsync(
                dto,
                await SwitchesAsync(),
                new PriceOptions
                {
                    CanSpecial = canGiveSpecialDiscount,
                    Posting = false,
                    UserId = userId,
                    Quotation = quotation,

                    // a saved draft being edited : its own bikes are
                    // not on "another" open invoice (2026-12-03)
                    InvoiceNo = (invoiceNo ?? string.Empty).Trim()
                });

        // MB : Fuel / Electric of the bikes (the registration types
        // offered follow them)
        List<string> bikePowers =
            Page.PageType == "MB"
                ? (await RegistrationOnInvoice.PowersAsync(
                        _context,
                        priced.Lines.Where(l => l.Bike != null).Select(l => l.Product.ProductId)))
                    .Values
                    .Distinct()
                    .ToList()
                : new List<string>();

        return new SalesInvoiceQuoteDto
        {
            Emi = priced.Emi,
            BikePowers = bikePowers,
            Lines = priced.Lines.Select(l => ToLineDto(l)).ToList(),
            TotalQuantity = priced.TotalQuantity,
            GrossAmount = priced.Gross,
            CampaignDiscount = priced.CampaignDiscount,
            MembershipDiscount = priced.MembershipDiscount,
            CampaignMembershipDiscount = priced.CampaignDiscount + priced.MembershipDiscount,
            SpecialDiscount = priced.SpecialDiscount,
            FractionalDiscount = priced.FractionalDiscount,
            InvoiceTotal = priced.InvoiceTotal,
            TotalVatInside = priced.VatInside,
            TotalBaseVat = priced.BaseVat,
            CostAmount = priced.Cost,
            PaidAmount = priced.Paid,
            DueAmount = priced.Due,
            VatApplicable = priced.VatApplicable,
            Membership = ToMembershipDto(priced.Membership),
            CustomerBalance = priced.CustomerBalance,
            CreditLimit = priced.Customer?.CreditLimit ?? 0m,
            Warnings = priced.Warnings,
            Errors = priced.Errors,
            CanSave = priced.Errors.Count == 0,
            RegistrationTypeName = priced.Registration?.Type.Name ?? string.Empty,
            RegistrationAmount = priced.Registration?.Amount ?? 0m,
            RegistrationPartialAmount = priced.Registration?.Partial ?? 0m,
            RegistrationCount = priced.Registration?.Count ?? 0,
            RegistrationTotal = priced.Registration?.Total ?? 0m,
            MembershipFeeTotal = priced.MembershipFeeTotal,
            BookingNo = priced.BookingNo,
            BookingAdvance = priced.BookingAdvance,
            ExchangePurchaseNo = priced.ExchangePurchaseNo,
            ExchangeAmount = priced.ExchangeAmount
        };
    }


    //===========================================================
    // Apply
    //===========================================================

    private static void ApplyHeader
    (
        THeader entity,
        SalesInvoicePage page,
        PricedInvoice priced
    )
    {
        VoucherPeriodDto period =
            priced.Period!;

        CustomerProfilesEntity customer =
            priced.Customer!;

        entity.PageType = page.PageType;
        entity.InvoiceDate = priced.InvoiceDate;
        entity.BranchId = period.BranchId;
        entity.BranchCode = Limit(period.BranchCode, 30);
        entity.BranchName = Limit(period.BranchName, 150);
        entity.FinancialYearId = period.FinancialYearId;
        entity.WarehouseId = priced.Warehouse!.WarehouseId;
        entity.WarehouseName = Limit(priced.Warehouse.WarehouseName, 150);
        entity.SalesPersonId = priced.SalesPersonId;
        entity.SalesPersonName = Limit(priced.SalesPersonName, 150);
        entity.CustomerId = customer.CustomerId;
        entity.CustomerCode = Limit(customer.CustomerCode, 20);
        entity.CustomerName = Limit(customer.DisplayName, 200);
        entity.CustomerPhone = Limit(customer.Phone1, 20);
        entity.CustomerAddress = Limit(customer.PresentAddress, 500);
        entity.CustomerType = Limit(customer.CustomerType, 20);
        entity.CustomerIsWalkIn = customer.IsWalkIn;
        entity.ReceivableLedgerCode = Limit(customer.ReceivableLedgerCode, 30);
        entity.MembershipId = priced.Membership?.MembershipId;
        entity.MembershipNo = Limit(priced.Membership?.MembershipNo, 30);
        entity.MembershipCardName = Limit(priced.Membership?.CardName, 100);
        entity.MembershipDiscountPercent = priced.Membership?.Percent ?? 0m;
        entity.MembershipDiscountLedgerCode = Limit(priced.Membership?.DiscountLedgerCode, 30);
        entity.VatApplicable = priced.VatApplicable;
        entity.InvoiceSpecialType = priced.SpecialType;
        entity.InvoiceSpecialValue = priced.SpecialValue;
        entity.TotalQuantity = priced.TotalQuantity;
        entity.GrossAmount = priced.Gross;
        entity.CampaignDiscount = priced.CampaignDiscount;
        entity.MembershipDiscount = priced.MembershipDiscount;
        entity.SpecialDiscount = priced.SpecialDiscount;
        entity.FractionalDiscount = priced.FractionalDiscount;
        entity.InvoiceTotal = priced.InvoiceTotal;
        entity.TotalVatInside = priced.VatInside;
        entity.TotalBaseVat = priced.BaseVat;
        entity.CostAmount = priced.Cost;
        entity.PaidAmount = priced.Paid;
        entity.DueAmount = priced.Due;
        entity.Narration = priced.Narration;
        entity.PaymentTerm = priced.PaymentTerm;
        entity.EmiAccountCode = priced.EmiAccountCode;
        entity.EmiAccountName = priced.EmiAccountName;
        entity.EmiType = priced.EmiType;
        entity.EmiPlanCode = priced.EmiPlanCode;
        entity.EmiMonths = priced.EmiMonths;
        entity.EmiRegistrationIn = priced.EmiRegistrationIn;
        entity.CreditAmount = priced.CreditAmount;

        if (entity is IMotorBikeSaleHeader bikeHeader)
        {
            bikeHeader.SaleType = string.IsNullOrEmpty(priced.SaleType) ? SaleRegular : priced.SaleType;

            // Registration (a draft / approved invoice : priced again)
            RegistrationOnInvoice.Chosen? registration =
                priced.Registration;

            bikeHeader.RegistrationTypeId = registration?.Type.RegistrationTypeId;
            bikeHeader.RegistrationTypeName = Limit(registration?.Type.Name, 150);
            bikeHeader.RegistrationAmount = registration?.Amount ?? 0m;
            bikeHeader.RegistrationPartialAmount = registration?.Partial ?? 0m;
            bikeHeader.RegistrationCount = registration?.Count ?? 0;
            bikeHeader.RegistrationTotal = registration?.Total ?? 0m;
            bikeHeader.RegistrationCommission = registration?.Commission ?? 0m;
            bikeHeader.RegistrationStatus = registration != null ? RegistrationOnInvoice.StatusActive : string.Empty;

            bikeHeader.MembershipFeeTotal = priced.MembershipFeeTotal;
        }

        // Booking (MB / SP / AC; its advance counts as paid)
        entity.BookingId = priced.BookingId;
        entity.BookingIds = Limit(string.Join(",", priced.BookingIds), 200);
        entity.BookingNo = Limit(priced.BookingNo, 250);
        entity.BookingAdvance = priced.BookingAdvance;

        // Exchange (MB; its value counts as paid)
        entity.ExchangePurchaseId = priced.ExchangePurchaseId;
        entity.ExchangePurchaseNo = Limit(priced.ExchangePurchaseNo, 50);
        entity.ExchangeAmount = priced.ExchangeAmount;

        // Quotation it was made from
        entity.QuotationId = priced.QuotationId;
        entity.QuotationNo = Limit(priced.QuotationNo, 40);
    }


    private static void ApplyLine
    (
        TLine entity,
        PricedLine x
    )
    {
        entity.LineNo = x.LineNo;
        entity.ProductType = Limit(x.Product.ProductType, 50);
        entity.ProductId = x.Product.ProductId;
        entity.ProductCode = Limit(x.Product.ProductCode, 40);
        entity.PartNumber = Limit(x.Product.PartNumber, 100);
        entity.ProductName = Limit(x.Product.ProductName, 250);
        entity.Unit = Limit(x.Product.Unit, 30);
        entity.Quantity = x.Quantity;
        entity.Mrp = x.Mrp;
        entity.MrpText = x.MrpText;
        entity.HasMixedMrp = x.HasMixedMrp;
        entity.PriceEdited = x.PriceEdited;
        entity.UnitPrice = x.UnitPrice;
        entity.GrossAmount = x.Gross;
        entity.DiscountSource = x.DiscountSource;
        entity.DiscountLabel = x.DiscountLabel;
        entity.CampaignMembershipPercent = x.CmPercent;
        entity.CampaignMembershipAmount = x.CmAmount;
        entity.SpecialDiscountPercent = x.SpecialPercentTyped;
        entity.SpecialDiscountTk = x.SpecialTkTyped;
        entity.SpecialAmount = x.SpecialAmount;
        entity.NetAmount = x.Net;
        entity.FractionalShare = x.FractionalShare;
        entity.LineTotal = x.LineTotal;
        entity.VatRate = x.VatRate;
        entity.VatInside = x.VatInside;
        entity.BaseVat = x.BaseVat;
        entity.CostAmount = x.Cost;
        entity.PriceAdjustmentShare = x.PaShare;
        entity.BelowCost = x.BelowCost;
        entity.UnallocatedQuantity = x.Unallocated;
        entity.PlannedAllocations = JsonSerializer.Serialize(AllocationsOf(x));
        entity.PromotionalOfferId = x.DiscountSource == SourceCampaign ? x.OfferId : null;
        entity.PromotionalOfferNo = x.DiscountSource == SourceCampaign ? Limit(x.OfferNo, 20) : string.Empty;
        entity.CampaignLedgerCode = x.DiscountSource == SourceCampaign ? Limit(x.CampaignLedger, 30) : string.Empty;

        if (entity is IMotorBikeSaleLine bike && x.Bike != null)
        {
            bike.MotorBikeUnitId = x.Bike.MotorBikeUnitId;
            bike.ChassisNo = Limit(x.Bike.ChassisNo, 50);
            bike.EngineNo = Limit(x.Bike.EngineNo, 50);
            bike.ColorName = Limit(x.Bike.ColorName, 50);
            bike.ManufactureYear = x.Bike.ManufactureYear;
            bike.CkdStatus = x.Bike.CkdStatus == "Yes" ? "Yes" : "No";
            bike.VatPayable = x.VatPayable;
            bike.GiftHold = x.GiftHold;
            bike.MembershipCardId = x.MembershipCardId;
            bike.MembershipFee = x.MembershipFee;

            if (string.IsNullOrWhiteSpace(bike.DeliveryStatus))
            {
                bike.DeliveryStatus = DeliveryPending;
            }
        }
    }


    // Lines and payments replaced on every draft save; returns the
    // new lines (ids given)
    private async Task<List<TLine>> ReplaceDetailsAsync
    (
        THeader entity,
        PricedInvoice priced
    )
    {
        List<TLine> oldLines =
            await _context
                .Set<TLine>()
                .Where(x => x.SalesInvoiceId == entity.SalesInvoiceId)
                .ToListAsync();

        List<TPayment> oldPayments =
            await _context
                .Set<TPayment>()
                .Where(x => x.SalesInvoiceId == entity.SalesInvoiceId)
                .ToListAsync();

        _context.Set<TLine>().RemoveRange(oldLines);

        _context.Set<TPayment>().RemoveRange(oldPayments);

        List<TLine> lines =
            new();

        foreach (PricedLine priceLine in priced.Lines)
        {
            TLine line =
                new()
                {
                    SalesInvoiceId = entity.SalesInvoiceId,
                    ReturnedQuantity = 0m
                };

            ApplyLine(line, priceLine);

            // MB : the chassis registered on the invoice
            if (line is IMotorBikeSaleLine bikeLine)
            {
                bikeLine.IsRegistered =
                    priced.Registration != null
                    && bikeLine.MotorBikeUnitId.HasValue
                    && priced.Registration.UnitIds.Contains(bikeLine.MotorBikeUnitId.Value);
            }

            lines.Add(line);
        }

        foreach (TPayment payment in priced.Payments)
        {
            payment.SalesInvoiceId = entity.SalesInvoiceId;
        }

        _context.Set<TLine>().AddRange(lines);

        _context.Set<TPayment>().AddRange(priced.Payments);

        await _context.SaveChangesAsync();

        return lines;
    }


    // The saved invoice as a create DTO (to price it again)
    private static CreateSalesInvoiceDto AsInput
    (
        THeader entity,
        List<TLine> lines,
        List<TPayment> payments
    )
    {
        return new CreateSalesInvoiceDto
        {
            PageType = entity.PageType,
            InvoiceDate = DateText(entity.InvoiceDate),
            BranchId = entity.BranchId,
            WarehouseId = entity.WarehouseId,
            SalesPersonId = entity.SalesPersonId,
            CustomerId = entity.CustomerId,
            Lines =
                lines
                    .OrderBy(x => x.LineNo)
                    .Select
                    (
                        x =>
                            new CreateSalesInvoiceLineDto
                            {
                                ProductId = x.ProductId,
                                Quantity = x.Quantity,
                                UnitPrice = x.PriceEdited ? x.UnitPrice : null,
                                SpecialDiscountPercent = x.SpecialDiscountPercent != 0m ? x.SpecialDiscountPercent : null,
                                SpecialDiscountTk = x.SpecialDiscountTk != 0m ? x.SpecialDiscountTk : null,
                                MotorBikeUnitId = (x as IMotorBikeSaleLine)?.MotorBikeUnitId,
                                GiftHold = (x as IMotorBikeSaleLine)?.GiftHold,
                                MembershipCardId = (x as IMotorBikeSaleLine)?.MembershipCardId
                            }
                    )
                    .ToList(),
            InvoiceSpecialType = entity.InvoiceSpecialType,
            InvoiceSpecialValue = entity.InvoiceSpecialValue,
            FractionalDiscount = entity.FractionalDiscount,
            Payments =
                payments
                    .OrderBy(x => x.LineNo)
                    .Select(x => ToDebitDto(x))
                    .ToList(),
            Narration = entity.Narration,
            SaleType = (entity as IMotorBikeSaleHeader)?.SaleType ?? string.Empty,
            PaymentTerm = entity.PaymentTerm,
            EmiAccountCode = entity.EmiAccountCode,
            EmiType = entity.EmiType,
            EmiPlanCode = entity.EmiPlanCode,
            EmiMonths = entity.EmiMonths,
            EmiRegistrationIn = entity.EmiRegistrationIn,
            CreditAmount = entity.CreditAmount,
            RegistrationTypeId =
                entity is IMotorBikeSaleHeader { RegistrationStatus: RegistrationOnInvoice.StatusActive } registered
                    ? registered.RegistrationTypeId
                    : null,
            RegistrationAmount = (entity as IMotorBikeSaleHeader)?.RegistrationAmount ?? 0m,
            RegistrationPartialAmount = (entity as IMotorBikeSaleHeader)?.RegistrationPartialAmount ?? 0m,
            RegistrationUnitIds =
                lines
                    .OfType<IMotorBikeSaleLine>()
                    .Where(x => x.IsRegistered && x.MotorBikeUnitId.HasValue)
                    .Select(x => x.MotorBikeUnitId!.Value)
                    .ToList(),
            BookingId = entity.BookingId,
            BookingIds = BookingIdList(entity.BookingId, entity.BookingIds),
            ExchangePurchaseId = entity.ExchangePurchaseId,
            QuotationId = entity.QuotationId
        };
    }


    // Approve / Post : priced again, the figures must not change
    private static void RequireSameFigures
    (
        THeader entity,
        List<TLine> lines,
        PricedInvoice priced
    )
    {
        ThrowIfErrors(priced);

        bool same =
            entity.InvoiceTotal == priced.InvoiceTotal
            &&
            entity.GrossAmount == priced.Gross
            &&
            entity.TotalVatInside == priced.VatInside
            &&
            entity.TotalBaseVat == priced.BaseVat
            &&
            entity.PaidAmount == priced.Paid
            &&
            entity.ExchangeAmount == priced.ExchangeAmount
            &&
            entity.MembershipId == priced.Membership?.MembershipId
            &&
            lines.Count == priced.Lines.Count;

        if (same)
        {
            foreach (TLine line in lines)
            {
                PricedLine? now =
                    priced.Lines.FirstOrDefault(x => x.LineNo == line.LineNo);

                if (now == null
                    || now.Product.ProductId != line.ProductId
                    || now.Quantity != line.Quantity
                    || now.Gross != line.GrossAmount
                    || now.CmAmount != line.CampaignMembershipAmount
                    || now.SpecialAmount != line.SpecialAmount
                    || now.LineTotal != line.LineTotal
                    || now.VatInside != line.VatInside
                    || now.BaseVat != line.BaseVat)
                {
                    same = false;

                    break;
                }
            }
        }

        if (!same)
        {
            throw new InvalidOperationException(
                $"Sales invoice {entity.InvoiceNo} : the stock, prices or discounts have changed since it was saved (total now {Amount(priced.InvoiceTotal)}, saved {Amount(entity.InvoiceTotal)}). Return it to draft and save it again.");
        }
    }


    //===========================================================
    // History
    //===========================================================

    private void AddHistory
    (
        THeader entity,
        string activityType,
        string verb,
        long userId,
        DateTime now,
        string extra = ""
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ModuleName,
                EntityName = $"{EntityPrefix}{entity.PageType}",
                EntityId = entity.SalesInvoiceId,
                ActivityType = activityType,
                ActivityTitle = $"Sales Invoice {verb}",
                ActivityDescription =
                    $"Sales invoice {entity.InvoiceNo} ({entity.CustomerName}, {entity.InvoiceTotal:N2}) {verb.ToLowerInvariant()}.{(string.IsNullOrWhiteSpace(extra) ? string.Empty : " " + extra)}",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }


    //===========================================================
    // Load a live invoice for change (row locked FOR UPDATE
    // inside the caller's transaction)
    //===========================================================

    private async Task<THeader>
        LoadAsync
        (
            long id
        )
    {
        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"" + Page.TableName + "\" WHERE \"SalesInvoiceId\" = {0} FOR UPDATE",
            id);

        THeader? entity =
            await _context
                .Set<THeader>()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.SalesInvoiceId == id
                        &&
                        !x.IsDeleted
                );

        if (entity == null || entity.PageType != Page.PageType)
        {
            throw new KeyNotFoundException(
                "Sales invoice not found.");
        }

        return entity;
    }


    private static void RequireStatus
    (
        THeader entity,
        string action,
        params string[] statuses
    )
    {
        if (!statuses.Contains(entity.Status))
        {
            throw new InvalidOperationException(
                $"Sales invoice {entity.InvoiceNo} is {entity.Status}; only a {string.Join(" or ", statuses)} invoice can be {action}.");
        }
    }


    private async Task InTransactionAsync
    (
        Func<Task> work
    )
    {
        await using IDbContextTransaction transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            await work();

            await transaction.CommitAsync();
        }
        catch
        {
            // The first error is the one to show : when the database
            // connection itself broke (a time-out, a lock wait), the
            // transaction is gone already and rolling it back would
            // throw "NpgsqlTransaction" over the real reason
            try
            {
                await transaction.RollbackAsync();
            }
            catch
            {
                // nothing to roll back any more
            }

            throw;
        }
    }


    private async Task<List<TLine>>
        LinesOfAsync
        (
            long id
        )
    {
        return await _context
            .Set<TLine>()
            .Where(x => x.SalesInvoiceId == id)
            .OrderBy(x => x.LineNo)
            .ToListAsync();
    }


    private async Task<List<TPayment>>
        PaymentsOfAsync
        (
            long id
        )
    {
        return await _context
            .Set<TPayment>()
            .Where(x => x.SalesInvoiceId == id)
            .OrderBy(x => x.LineNo)
            .ToListAsync();
    }


    private static SalesInvoiceSavedDto Saved
    (
        THeader entity,
        List<string> warnings
    )
    {
        return new SalesInvoiceSavedDto
        {
            SalesInvoiceId = entity.SalesInvoiceId,
            PublicId = entity.PublicId,
            InvoiceNo = entity.InvoiceNo,
            Status = entity.Status,
            Posted = entity.Status == StatusPosted,
            ReceiptVoucherNo = entity.ReceiptVoucherNo,
            Warnings = warnings
        };
    }


    //===========================================================
    // Create (Draft; Post on Approval OFF : posted at once)
    //===========================================================

    public async Task<SalesInvoiceSavedDto>
        CreateAsync
        (
            CreateSalesInvoiceDto dto,
            bool canGiveSpecialDiscount,
            long userId
        )
    {
        SalesInvoicePage page =
            PageOf(dto.PageType);

        SwitchSet switches =
            await SwitchesAsync();

        bool postNow =
            !switches.PostOnApproval;

        DateTime now =
            DateTime.UtcNow;

        THeader entity =
            new THeader
            {
                Status = StatusDraft,
                VoucherNo = string.Empty,
                ReceiptVoucherNo = string.Empty,
                CancelReason = string.Empty,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = now
            };

        List<string> warnings =
            new();

        await InTransactionAsync(
            async () =>
            {
                PricedInvoice priced =
                    await PriceAsync(
                        dto,
                        switches,
                        new PriceOptions
                        {
                            CanSpecial = canGiveSpecialDiscount,
                            Posting = postNow,
                            UserId = userId
                        });

                ThrowIfErrors(priced);

                warnings = priced.Warnings;

                ApplyHeader(entity, page, priced);

                VoucherNumberDto number =
                    await _numberService.NextAsync(
                        page.Prefix,
                        priced.Period!.BranchId,
                        priced.InvoiceDate);

                entity.InvoiceNo =
                    number.VoucherNo;

                _context.Set<THeader>().Add(entity);

                await _context.SaveChangesAsync();

                List<TLine> lines =
                    await ReplaceDetailsAsync(
                        entity,
                        priced);

                AddHistory(entity, "Create", "Created", userId, now);

                await _context.SaveChangesAsync();

                // MB, Enquiry Driven Customer Setup ON : the Sales
                // Enquiry the sale comes from (required)
                if (Page.PageType == "MB")
                {
                    await AppCore.Infrastructure.Platform.Sales.EnquirySaleLink.LinkAsync(
                        _context,
                        entity,
                        dto.SalesEnquiryId,
                        userId,
                        priced.Lines.Where(l => l.Bike != null).Select(l => l.Product.ProductId).FirstOrDefault());
                }

                // In-House EMI : the draft agreement; the invoice
                // waits as a draft for its signed agreement paper
                string? emiHold =
                    await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.SyncDraftForInvoiceAsync(_context, entity, userId, now);

                if (emiHold != null)
                {
                    warnings.Add(emiHold);
                }

                if (postNow && emiHold == null)
                {
                    entity.Status = StatusApproved;
                    entity.ApprovedBy = userId;
                    entity.ApprovedDate = now;

                    await PostCoreAsync(
                        entity,
                        lines,
                        priced.Payments,
                        priced,
                        userId,
                        now,
                        "Posted (on save)");
                }
            });

        return Saved(entity, warnings);
    }


    //===========================================================
    // Update (Draft; Post on Approval OFF : posted at once)
    //===========================================================

    public async Task<SalesInvoiceSavedDto>
        UpdateAsync
        (
            UpdateSalesInvoiceDto dto,
            bool canGiveSpecialDiscount,
            long userId
        )
    {
        SalesInvoicePage page =
            PageOf(dto.PageType);

        SwitchSet switches =
            await SwitchesAsync();

        bool postNow =
            !switches.PostOnApproval;

        THeader? saved =
            null;

        List<string> warnings =
            new();

        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(dto.SalesInvoiceId);

                RequireStatus(entity, "edited", StatusDraft);

                PricedInvoice priced =
                    await PriceAsync(
                        dto,
                        switches,
                        new PriceOptions
                        {
                            CanSpecial = canGiveSpecialDiscount,
                            SavedDate = entity.InvoiceDate,
                            Posting = postNow,
                            UserId = userId,
                            InvoiceNo = entity.InvoiceNo
                        });

                ThrowIfErrors(priced);

                warnings = priced.Warnings;

                string expectedStart =
                    $"{page.Prefix}-{priced.Period!.BranchDigits}-{priced.Period.FinancialYearCode}-{priced.Period.PeriodMonth:D2}-";

                if (!entity.InvoiceNo.StartsWith(expectedStart, StringComparison.Ordinal))
                {
                    VoucherNumberDto number =
                        await _numberService.NextAsync(
                            page.Prefix,
                            priced.Period.BranchId,
                            priced.InvoiceDate);

                    entity.InvoiceNo =
                        number.VoucherNo;
                }

                ApplyHeader(entity, page, priced);

                DateTime now =
                    DateTime.UtcNow;

                entity.ModifiedBy = userId;
                entity.ModifiedDate = now;

                List<TLine> lines =
                    await ReplaceDetailsAsync(
                        entity,
                        priced);

                AddHistory(entity, "Update", "Updated", userId, now);

                await _context.SaveChangesAsync();

                // MB, Enquiry Driven Customer Setup ON : the Sales
                // Enquiry the sale comes from (required)
                if (Page.PageType == "MB")
                {
                    await AppCore.Infrastructure.Platform.Sales.EnquirySaleLink.LinkAsync(
                        _context,
                        entity,
                        dto.SalesEnquiryId,
                        userId,
                        priced.Lines.Where(l => l.Bike != null).Select(l => l.Product.ProductId).FirstOrDefault());
                }

                // In-House EMI : the draft agreement follows the
                // invoice; it waits for the signed agreement paper
                string? emiHold =
                    await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.SyncDraftForInvoiceAsync(_context, entity, userId, now);

                if (emiHold != null)
                {
                    warnings.Add(emiHold);
                }

                if (postNow && emiHold == null)
                {
                    entity.Status = StatusApproved;
                    entity.ApprovedBy = userId;
                    entity.ApprovedDate = now;

                    await PostCoreAsync(
                        entity,
                        lines,
                        priced.Payments,
                        priced,
                        userId,
                        now,
                        "Posted (on save)");
                }

                saved = entity;
            });

        return Saved(saved!, warnings);
    }


    //===========================================================
    // Delete (Draft only, soft)
    //===========================================================

    public async Task
        DeleteAsync
        (
            long id,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(id);

                RequireStatus(entity, "deleted", StatusDraft);

                DateTime now =
                    DateTime.UtcNow;

                entity.IsDeleted = true;
                entity.DeletedBy = userId;
                entity.DeletedDate = now;

                AddHistory(entity, "Delete", "Deleted", userId, now);

                await _context.SaveChangesAsync();

                // Its Sales Enquiry is free again
                if (Page.PageType == "MB")
                {
                    await AppCore.Infrastructure.Platform.Sales.EnquirySaleLink.ReopenAsync(_context, entity.SalesInvoiceId, userId);
                }

                // In-House EMI : its draft agreement goes too
                await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.RemoveDraftForInvoiceAsync(_context, entity, userId, now);
            });
    }


    //===========================================================
    // Restore (most recently deleted draft of the page)
    //===========================================================

    public async Task<bool>
        RestoreAsync
        (
            string pageType,
            long userId
        )
    {
        SalesInvoicePage page =
            PageOf(pageType);

        THeader? entity =
            await _context
                .Set<THeader>()
                .Where(x => x.IsDeleted && x.PageType == page.PageType)
                .OrderByDescending(x => x.DeletedDate)
                .FirstOrDefaultAsync();

        if (entity == null)
        {
            return false;
        }

        DateTime now =
            DateTime.UtcNow;

        entity.IsDeleted = false;
        entity.DeletedBy = null;
        entity.DeletedDate = null;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = now;

        AddHistory(entity, "Restore", "Restored", userId, now);

        await _context.SaveChangesAsync();

        return true;
    }


    //===========================================================
    // Approve (Draft -> Approved; priced again, must not change).
    // Post on Approval ON (2026-11-23) : approving posts at once,
    // in the same transaction : no separate Post step.
    //===========================================================

    public async Task
        ApproveAsync
        (
            long id,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(id);

                RequireStatus(entity, "approved", StatusDraft);

                // In-House EMI : the agreement paper is signed first
                await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.RequireSignedAsync(_context, entity);

                List<TLine> lines =
                    await LinesOfAsync(id);

                List<TPayment> payments =
                    await PaymentsOfAsync(id);

                SwitchSet switches =
                    await SwitchesAsync();

                PricedInvoice priced =
                    await PriceAsync(
                        AsInput(entity, lines, payments),
                        switches,
                        new PriceOptions
                        {
                            // Given by the user who saved it
                            CanSpecial = true,
                            SavedDate = entity.InvoiceDate,
                            Posting = false,
                            UserId = userId,
                            InvoiceNo = entity.InvoiceNo
                        });

                RequireSameFigures(entity, lines, priced);

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = StatusApproved;
                entity.ApprovedBy = userId;
                entity.ApprovedDate = now;

                AddHistory(entity, "Approve", "Approved", userId, now);

                await _context.SaveChangesAsync();

                if (switches.PostOnApproval)
                {
                    await PostApprovedAsync(entity, lines, payments, userId, "Posted (on approval)");
                }
            });
    }


    //===========================================================
    // Return to Draft (Approved -> Draft)
    //===========================================================

    public async Task
        ReturnToDraftAsync
        (
            long id,
            long userId
        )
    {
        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(id);

                RequireStatus(entity, "returned to draft", StatusApproved);

                DateTime now =
                    DateTime.UtcNow;

                entity.Status = StatusDraft;
                entity.ApprovedBy = null;
                entity.ApprovedDate = null;
                entity.ModifiedBy = userId;
                entity.ModifiedDate = now;

                AddHistory(entity, "ReturnToDraft", "Returned To Draft", userId, now);

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Post (Approved -> Posted; priced again, must not change)
    //===========================================================

    public async Task<SalesInvoiceSavedDto>
        PostAsync
        (
            long id,
            long userId
        )
    {
        THeader? posted =
            null;

        List<string> warnings =
            new();

        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(id);

                RequireStatus(entity, "posted", StatusApproved);

                List<TLine> lines =
                    await LinesOfAsync(id);

                List<TPayment> payments =
                    await PaymentsOfAsync(id);

                warnings =
                    await PostApprovedAsync(entity, lines, payments, userId, "Posted");

                posted = entity;
            });

        return Saved(posted!, warnings);
    }


    // An Approved invoice is posted : priced again (must not
    // change), then Post core. Inside the caller's transaction.
    // Returns the warnings of the pricing.
    private async Task<List<string>>
        PostApprovedAsync
        (
            THeader entity,
            List<TLine> lines,
            List<TPayment> payments,
            long userId,
            string verb
        )
    {
        PricedInvoice priced =
            await PriceAsync(
                AsInput(entity, lines, payments),
                await SwitchesAsync(),
                new PriceOptions
                {
                    CanSpecial = true,
                    SavedDate = entity.InvoiceDate,
                    Posting = true,
                    UserId = userId,
                    InvoiceNo = entity.InvoiceNo
                });

        RequireSameFigures(entity, lines, priced);

        // The batches taken now (costs may have moved)
        foreach (TLine line in lines)
        {
            PricedLine now =
                priced.Lines.First(x => x.LineNo == line.LineNo);

            line.CostAmount = now.Cost;
            line.PriceAdjustmentShare = now.PaShare;
            line.BelowCost = now.BelowCost;
            line.UnallocatedQuantity = now.Unallocated;
            line.PlannedAllocations = JsonSerializer.Serialize(AllocationsOf(now));
        }

        entity.CostAmount = priced.Cost;

        await PostCoreAsync(
            entity,
            lines,
            payments,
            priced,
            userId,
            DateTime.UtcNow,
            verb);

        return priced.Warnings;
    }


    //===========================================================
    // Post core : journal, stock out, VAT register, Price
    // Adjustment release, Receipt Voucher. Runs inside the
    // caller's transaction; the lines are saved (ids given) and
    // match priced.Lines by LineNo.
    //===========================================================

    private async Task
        PostCoreAsync
        (
            THeader entity,
            List<TLine> lines,
            List<TPayment> payments,
            PricedInvoice priced,
            long userId,
            DateTime now,
            string verb
        )
    {
        string receivable =
            (entity.ReceivableLedgerCode ?? string.Empty).Trim();

        if (receivable.Length == 0)
        {
            throw new InvalidOperationException(
                $"Customer '{entity.CustomerName}' has no receivable ledger (Customer Profiles).");
        }

        // Narration : the system text, then the one typed on the
        // invoice after " | " (no invoice no : it has its own column)
        string narration =
            Limit(
                WithTyped($"Sales to {entity.CustomerName}", entity.Narration),
                500);

        List<VoucherPostingLine> journal =
            new();

        // The journal's groups (2026-11-23), each balanced by itself
        // and read as one entry on the registers. Owner 2026-11-29 :
        // every group is one debit : many credits, many debits : one
        // credit, or one : one - never many : many.
        //   10 the sale : the customer / sales, VAT
        //   11.. each discount (and the VAT difference) / its part
        //      of the sales (JournalGroupShaper, below)
        //   20 the registration (customer / the collection account)
        //   30.. the cost of sales, one group per COGS / inventory
        //      pair
        //   40.. the EMI charges, then their claim, per EMI row
        //   50 Exchange (MB) from another branch : the exchange
        //      value moves between the two branches
        //   60.. Price Adjustment released, one group per pair
        const int SaleGroup = 10;

        int group = SaleGroup;

        void Debit(string ledger, decimal amount, string text, bool party = false)
        {
            if (amount > 0m)
            {
                journal.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = group,
                        LedgerCode = ledger,
                        Debit = amount,
                        Credit = 0m,
                        Narration = Limit(text, 500),
                        PartyType = party ? PartyCustomer : string.Empty,
                        PartyCode = party ? entity.CustomerCode : string.Empty
                    });
            }
        }

        void Credit(string ledger, decimal amount, string text)
        {
            if (amount > 0m)
            {
                journal.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = group,
                        LedgerCode = ledger,
                        Debit = 0m,
                        Credit = amount,
                        Narration = Limit(text, 500)
                    });
            }
        }

        //=======================================================
        // Customer and discounts
        //=======================================================

        // MB : the registration is an entry of its own (group 2),
        // with its own debit of the customer
        decimal registrationPart =
            entity is IMotorBikeSaleHeader { RegistrationStatus: RegistrationOnInvoice.StatusActive } withRegistration
            && withRegistration.RegistrationTotal > 0m
                ? Math.Min(withRegistration.RegistrationTotal, priced.InvoiceTotal)
                : 0m;

        // MB : the Membership Fees are entries of their own too
        // (groups 21..), each with its own debit of the customer
        decimal membershipFeePart =
            Math.Min(priced.MembershipFeeTotal, Math.Max(0m, priced.InvoiceTotal - registrationPart));

        Debit(receivable, priced.InvoiceTotal - registrationPart - membershipFeePart, narration, true);

        // (owner 2026-12-15) a campaign / membership discount is
        // given on certain items : in the journal it goes against
        // the sales ledger of those items only (not shared over
        // every item of the invoice). The shaper reads this.
        var ownSales =
            new Dictionary<VoucherPostingLine, List<(string LedgerCode, decimal Amount)>>();

        void OwnSales(decimal posted, IEnumerable<PricedLine> of)
        {
            if (posted > 0m)
            {
                ownSales[journal[^1]] =
                    of.GroupBy(x => x.Product.SalesLedgerCode)
                        .Select(g => (g.Key, g.Sum(x => x.CmAmount)))
                        .Where(x => x.Item2 > 0m)
                        .ToList();
            }
        }

        // Offers (Business Promotions) : Company funded to the
        // Campaign Discount ledger, Distributor funded to the
        // brand's Offer Adjustment ledger (reimbursable)
        if (priced.CampaignDiscount > 0m)
        {
            foreach
            (
                var offer
                in priced.Lines
                    .Where(x => x.DiscountSource == SourceCampaign && x.CmAmount > 0m)
                    .GroupBy(x => x.CampaignLedger.Length > 0 ? x.CampaignLedger : string.Empty)
            )
            {
                Debit(
                    offer.Key.Length > 0
                        ? offer.Key
                        : PostingLedgerCodes.Get(_context, Page.PurposeCampaignDiscount),
                    offer.Sum(x => x.CmAmount),
                    // an offer with its own ledger is not always the
                    // distributor's (a Service Campaign has one too)
                    offer.Any(x => x.CampaignFundedBy == "Distributor")
                        ? $"Offer discount (distributor) : {string.Join(", ", offer.Select(x => x.OfferNo).Distinct())}"
                        : $"Offer discount : {string.Join(", ", offer.Select(x => x.OfferNo).Where(x => x.Length > 0).Distinct())}");

                OwnSales(offer.Sum(x => x.CmAmount), offer);
            }
        }

        if (priced.MembershipDiscount > 0m)
        {
            string ledger =
                priced.Membership?.DiscountLedgerCode ?? string.Empty;

            if (ledger.Length == 0)
            {
                throw new InvalidOperationException(
                    $"Membership card '{priced.Membership?.CardName}' has no Discount ledger (Membership Cards).");
            }

            Debit(
                ledger,
                priced.MembershipDiscount,
                $"Membership discount ({priced.Membership!.CardName}, {priced.Membership.MembershipNo})");

            OwnSales(
                priced.MembershipDiscount,
                priced.Lines.Where(x => x.DiscountSource == SourceMembership && x.CmAmount > 0m));
        }

        if (priced.SpecialDiscount > 0m)
        {
            Debit(
                PostingLedgerCodes.Get(_context, Page.PurposeSpecialDiscount),
                priced.SpecialDiscount,
                $"Special discount");
        }

        if (priced.FractionalDiscount > 0m)
        {
            Debit(
                PostingLedgerCodes.Get(_context, Page.PurposeFractionalDiscount),
                priced.FractionalDiscount,
                $"Fractional discount");
        }

        //=======================================================
        // Sales (gross - VAT inside) to each product's own sales
        // ledger (Product Sales Accounts, 2026-11-04), VAT (base
        // VAT), the VAT difference per line (Case A)
        //=======================================================

        PricedLine? noSalesLedger =
            priced.Lines.FirstOrDefault(x => x.Product.SalesLedgerCode.Length == 0);

        if (noSalesLedger != null)
        {
            throw new InvalidOperationException(
                $"{noSalesLedger.Product.ProductCode} ({noSalesLedger.Product.ProductName}) has no sales ledger. Save it once on its product page (or run ProductSales_Accounts.sql).");
        }

        foreach
        (
            var sales
            in priced.Lines
                .GroupBy(x => x.Product.SalesLedgerCode)
                .OrderBy(x => x.Min(l => l.LineNo))
        )
        {
            Credit(
                sales.Key,
                sales.Sum(x => x.Gross - x.VatInside + x.VatOnTop),
                sales.Count() == 1
                    ? $"{sales.First().Product.ProductName}"
                    : $"{sales.Count()} lines");
        }

        // MB : the VAT payable comes out of the difference first
        decimal vatPayable =
            Page.PageType == "MB"
                ? priced.Lines.Sum(x => x.VatPayable)
                : 0m;

        decimal increase =
            priced.Lines.Sum(x => Math.Max(x.VatInside - x.BaseVat - x.VatPayable, 0m));

        decimal reduction =
            priced.Lines.Sum(x => Math.Max(x.BaseVat + x.VatPayable - x.VatInside, 0m));

        string vatLedger =
            string.Empty;

        if (priced.BaseVat > 0m)
        {
            vatLedger =
                PostingLedgerCodes.Get(_context, Page.PurposeVat);

            Credit(
                vatLedger,
                priced.BaseVat,
                $"VAT (paid at source)");
        }

        // Motor Bikes (2026-11-11) : the VAT on the dealer's value
        // addition, owed per chassis, paid on VAT Payment (A-Challan)
        if (vatPayable > 0m)
        {
            Credit(
                PostingLedgerCodes.Get(_context, PurposeVatPayableMb),
                vatPayable,
                priced.Lines.Count(x => x.VatPayable > 0m) == 1
                    ? $"VAT payable : {priced.Lines.First(x => x.VatPayable > 0m).Bike?.ChassisNo ?? priced.Lines.First(x => x.VatPayable > 0m).Product.ProductName}"
                    : $"VAT payable : {priced.Lines.Count(x => x.VatPayable > 0m)} chassis");
        }

        // Motor Bikes (Product Pricing - Motor Bikes, 2026-11-10) : the
        // difference goes to VAT Reimbursement - MB, settled monthly
        // with the VAT payable (Dr when the 6.3 VAT is higher, Cr when
        // lower). Other pages keep Price Increase / Reduction.
        bool reimburse =
            Page.PageType == "MB";

        string reimburseLedger =
            reimburse && (increase > 0m || reduction > 0m)
                ? PostingLedgerCodes.Get(_context, PurposeVatReimbursementMb)
                : string.Empty;

        // SP / AC (owner 2026-12-15) : the VAT inside the price above
        // the VAT paid at source is the VAT on the company's value
        // addition : owed to the government (VAT Payable), not income
        bool valueAddition =
            !reimburse && Page.PurposeVatPayable.Length > 0;

        if (increase > 0m)
        {
            Credit(
                reimburse
                    ? reimburseLedger
                    : valueAddition
                        ? PostingLedgerCodes.Get(_context, Page.PurposeVatPayable)
                        : PostingLedgerCodes.Get(_context, PostingPurposes.PriceIncreaseIncome),
                increase,
                reimburse
                    ? $"VAT reimbursement : VAT inside the MRP above the 6.3 VAT and the VAT payable"
                    : valueAddition
                        ? priced.VatOnTop ? $"VAT payable on the value addition : VAT on the price above the VAT paid at source" : $"VAT payable on the value addition : VAT inside the price above the VAT paid at source"
                        : $"VAT inside the price above the VAT paid at source");
        }

        if (reduction > 0m)
        {
            Debit(
                reimburse
                    ? reimburseLedger
                    // SP / AC (owner 2026-12-15, as the motor bikes) :
                    // not an expense, it waits on VAT Reimbursement
                    : Page.PurposeVatReimbursement.Length > 0
                        ? PostingLedgerCodes.Get(_context, Page.PurposeVatReimbursement)
                        : PostingLedgerCodes.Get(_context, PostingPurposes.PriceReductionExpense),
                reduction,
                reimburse
                    ? $"VAT reimbursement : 6.3 VAT above the VAT inside the card DP"
                    : Page.PurposeVatReimbursement.Length > 0
                        ? $"VAT reimbursement : VAT paid at source above the VAT inside the price"
                        : $"VAT paid at source above the VAT inside the price");
        }

        //=======================================================
        // MB : registration : ALL of it to the Registration Fees
        // Collection Account (Posting Setup, REG-COLLECTION). The
        // commission is NOT posted with the sale any more (owner
        // 2026-11-23) : Registration Completed posts it. The header
        // keeps RegistrationCommission for that.
        //=======================================================

        if (entity is IMotorBikeSaleHeader { RegistrationStatus: RegistrationOnInvoice.StatusActive } registration
            && registration.RegistrationTotal > 0m)
        {
            group = 20;

            Debit(
                receivable,
                registrationPart,
                $"Registration of {entity.CustomerName} : {registration.RegistrationTypeName} x {registration.RegistrationCount}",
                true);

            // (registration above the invoice total : cannot be;
            // the sale's group takes the rest so the journal balances)
            if (registration.RegistrationTotal > registrationPart)
            {
                group = SaleGroup;
            }

            Credit(
                RegistrationOnInvoice.CollectionLedger(_context),
                registration.RegistrationTotal,
                $"Registration fees : {registration.RegistrationTypeName} x {registration.RegistrationCount}");
        }

        //=======================================================
        // MB : Membership Fees (owner 2026-12-04) : the fee of each
        // card picked for a bike, Dr the customer / Cr the card's
        // own Membership Fees ledger (MembershipCards.FeeLedgerCode,
        // by code). One group per ledger : one debit, one credit.
        //=======================================================

        if (membershipFeePart > 0m)
        {
            List<long> feeCardIds =
                priced.Lines
                    .Where(x => x.MembershipFee > 0m && (x.MembershipCardId ?? 0) > 0)
                    .Select(x => x.MembershipCardId!.Value)
                    .Distinct()
                    .ToList();

            var feeCards =
                await _context.Set<MembershipCardsEntity>()
                    .AsNoTracking()
                    .Where(x => feeCardIds.Contains(x.MembershipCardId))
                    .Select(x => new { x.MembershipCardId, x.CardName, x.FeeLedgerCode })
                    .ToListAsync();

            int feeGroup = 21;

            foreach (var byLedger in
                priced.Lines
                    .Where(x => x.MembershipFee > 0m && (x.MembershipCardId ?? 0) > 0)
                    .GroupBy(x => x.MembershipCardId!.Value))
            {
                var feeCard =
                    feeCards.FirstOrDefault(c => c.MembershipCardId == byLedger.Key);

                string feeLedger =
                    (feeCard?.FeeLedgerCode ?? string.Empty).Trim();

                if (feeLedger.Length == 0)
                {
                    throw new InvalidOperationException(
                        $"Membership Card '{feeCard?.CardName ?? "?"}' has no Membership Fees ledger : save the card once on Membership Cards.");
                }

                decimal feeAmount =
                    byLedger.Sum(x => x.MembershipFee);

                string feeText =
                    $"Membership fees : {feeCard!.CardName} x {byLedger.Count()} ({entity.CustomerName})";

                group = feeGroup++;

                Debit(receivable, feeAmount, feeText, true);

                Credit(feeLedger, feeAmount, feeText);
            }
        }

        //=======================================================
        // Cost of sales : Dr COGS / Cr inventory (FIFO cost)
        //=======================================================

        // One group per COGS ledger / inventory ledger pair (one
        // debit : one credit)
        Dictionary<(string Cogs, string Inventory), decimal> costPairs =
            new();

        // Both sides from the same slices (debit = credit exactly)
        foreach (PricedLine line in priced.Lines)
        {
            foreach (Slice slice in line.Slices.Where(x => x.Cost > 0m))
            {
                if (line.Product.CogsLedgerCode.Length == 0)
                {
                    throw new InvalidOperationException(
                        $"Line {line.LineNo} : '{line.Product.ProductName}' has no COGS ledger (Product Settings).");
                }

                if (slice.InventoryLedgerCode.Length == 0)
                {
                    throw new InvalidOperationException(
                        $"Line {line.LineNo} : '{line.Product.ProductName}' has no inventory ledger.");
                }

                (string, string) pair =
                    (line.Product.CogsLedgerCode.ToUpperInvariant(), slice.InventoryLedgerCode.ToUpperInvariant());

                costPairs[pair] =
                    costPairs.GetValueOrDefault(pair) + slice.Cost;
            }
        }

        group = 30;

        foreach (KeyValuePair<(string Cogs, string Inventory), decimal> row in costPairs)
        {
            Debit(row.Key.Cogs, row.Value, $"Cost of sales");

            Credit(row.Key.Inventory, row.Value, $"Cost of sales");

            group++;
        }

        //=======================================================
        // Price Adjustment release of the units sold
        //=======================================================

        PriceAdjustmentEngine adjustments =
            new(
                _context,
                _numberService,
                _postingService);

        // (the release comes as debit / credit pairs : each pair is
        // a group of its own)
        int releaseGroup = 60;

        foreach (PricedLine line in priced.Lines)
        {
            foreach (Slice slice in line.Slices.Where(x => x.Batch != null))
            {
                List<VoucherPostingLine> released =
                    await adjustments.ReleaseOnSaleAsync(
                        slice.Batch!.StockBatchId,
                        slice.Quantity,
                        entity.InvoiceNo,
                        entity.InvoiceDate,
                        userId);

                bool pairs =
                    released.Count % 2 == 0
                    && Enumerable.Range(0, released.Count / 2).All(i =>
                        released[2 * i].Debit - released[2 * i].Credit
                        + released[2 * i + 1].Debit - released[2 * i + 1].Credit == 0m);

                for (int i = 0; i < released.Count; i++)
                {
                    released[i].GroupNo = releaseGroup + (pairs ? i / 2 : 0);
                }

                releaseGroup += pairs ? released.Count / 2 : (released.Count > 0 ? 1 : 0);

                journal.AddRange(released);
            }
        }

        //=======================================================
        // EMI settled at the sale (2026-11-23 : posted HERE, with
        // the sale, not with the Receipt Voucher)
        //   Dr EMI Charges / Cr EMI account : the bank's whole
        //      deduction (card charge + interest), so the EMI
        //      account shows what the bank sends
        //   Dr the brand's EMI Claim Receivable / Cr EMI Charges :
        //      the claim of the EMI Reimbursement Scheme
        // The Receipt Voucher keeps the money : Dr EMI account
        // (amount + the customer's part) / Cr customer, Cr EMI
        // Charges Recovery.
        //=======================================================

        group = 39;

        foreach (TPayment payment in payments
                     .Where(x => x.Mode == "EMI" && x.EmiDeductionAmount > 0m))
        {
            group++;

            string emiCharges =
                PostingLedgerCodes.Get(
                    _context,
                    AppCore.Application.Platform.Accounting.PostingPurposes.EmiCharges);

            string detail =
                $"{payment.CardName} {payment.TenureMonths} months : card charge {payment.ChargeAmount:N2}, interest {payment.InterestAmount:N2}";

            Debit(emiCharges, payment.EmiDeductionAmount, $"EMI charges of the bank ({detail})");

            Credit(payment.LedgerCode, payment.EmiDeductionAmount, $"EMI charges kept by the bank ({detail})");

            decimal claim =
                payment.EmiClaimChargeAmount + payment.EmiClaimInterestAmount;

            if (claim > 0m)
            {
                if (string.IsNullOrWhiteSpace(payment.EmiClaimLedgerCode))
                {
                    throw new InvalidOperationException(
                        $"EMI : the brand has no EMI Claim Receivable ledger (Brand Management) for scheme {payment.EmiSchemeCode}.");
                }

                group++;

                Debit(
                    payment.EmiClaimLedgerCode,
                    claim,
                    $"EMI reimbursement claim, scheme {payment.EmiSchemeCode} (card charge {payment.EmiClaimChargeAmount:N2}, interest {payment.EmiClaimInterestAmount:N2})");

                Credit(
                    emiCharges,
                    claim,
                    $"EMI charges claimed from the supplier, scheme {payment.EmiSchemeCode}");
            }
        }

        // Exchange (MB) : the old bike was bought in another branch
        journal.AddRange(
            await ExchangeBranchLinesAsync(entity, receivable));

        // The owner's format : a discount (or the VAT difference)
        // beside the customer becomes a group of its own, against
        // its part of the sales
        journal =
            JournalGroupShaper.Shape(
                journal,
                priced.Lines.Select(x => x.Product.SalesLedgerCode).Distinct().ToList(),
                ownSales);

        // Gifts with the bike (MB, owner 2026-11-30) : out of the
        // accessory stock now; their cost is a group of its own in
        // this voucher (Dr Promotional Expenses / Cr the stock).
        // Added after the shaper : the group is already in shape.
        if (Page.PageType == "MB")
        {
            journal.AddRange(
                await AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.IssueForInvoiceAsync(
                    _context,
                    entity,
                    lines,
                    userId,
                    now));
        }

        decimal debit =
            journal.Sum(x => x.Debit);

        decimal credit =
            journal.Sum(x => x.Credit);

        if (debit != credit)
        {
            throw new InvalidOperationException(
                $"Sales invoice {entity.InvoiceNo} does not balance (debit {debit:N2}, credit {credit:N2}).");
        }

        await _postingService.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = Page.Prefix,
                VoucherId = entity.SalesInvoiceId,
                VoucherNo = entity.InvoiceNo,
                VoucherDate = entity.InvoiceDate,
                BranchId = entity.BranchId,
                PartyType = PartyCustomer,
                PartyCode = entity.CustomerCode,
                ReferenceNo = string.Empty,
                Narration = narration,
                Lines = journal
            },
            userId);

        //=======================================================
        // Stock : out of the batches (movement, allocation, value
        // depleted; the batch closes at 0)
        //=======================================================

        foreach (PricedLine line in priced.Lines)
        {
            TLine saved =
                lines.First(x => x.LineNo == line.LineNo);

            foreach (Slice slice in line.Slices.Where(x => x.Batch != null))
            {
                StockBatchesEntity batch =
                    slice.Batch!;

                if (slice.Quantity > batch.QuantityOnHand)
                {
                    throw new InvalidOperationException(
                        $"Line {line.LineNo} : batch {batch.BatchNo} has only {Qty(batch.QuantityOnHand)} on hand.");
                }

                _context.Set<StockMovementsEntity>().Add(
                    new StockMovementsEntity
                    {
                        StockBatchId = batch.StockBatchId,
                        ProductType = Page.PageType,
                        ProductId = batch.ProductId,
                        BranchId = entity.BranchId,
                        WarehouseId = entity.WarehouseId,
                        Bucket = BatchOnHand,
                        MovementType = MoveSale,
                        QuantityIn = 0m,
                        QuantityOut = slice.Quantity,
                        UnitCost = batch.UnitCost,
                        Value = slice.Cost,
                        DocumentType = Page.Prefix,
                        DocumentId = entity.SalesInvoiceId,
                        DocumentLineId = saved.SalesInvoiceLineId,
                        DocumentNo = entity.InvoiceNo,
                        DocumentDate = entity.InvoiceDate,
                        IsReversal = false,
                        Narration = Limit(narration, 300),
                        CreatedBy = userId,
                        CreatedDate = now
                    });

                _context.Set<StockAllocationsEntity>().Add(
                    new StockAllocationsEntity
                    {
                        StockBatchId = batch.StockBatchId,
                        DocumentType = Page.Prefix,
                        DocumentId = entity.SalesInvoiceId,
                        DocumentLineId = saved.SalesInvoiceLineId,
                        Quantity = slice.Quantity,
                        UnitCost = batch.UnitCost,
                        Value = slice.Cost,
                        IsReversed = false,
                        CreatedBy = userId,
                        CreatedDate = now
                    });

                batch.QuantityOnHand -= slice.Quantity;
                batch.QuantityOut += slice.Quantity;
                batch.RemainingValue -= slice.Cost;

                if (batch.QuantityOnHand + batch.QuantityInTransit <= 0m)
                {
                    batch.Status = BatchClosed;
                }

                batch.ModifiedBy = userId;
                batch.ModifiedDate = now;
            }

            //===================================================
            // VAT register : one Sale row per line.
            // (owner 2027-01-01) VatAmount = the whole VAT in the
            // customer's price, VatAtSource = the VAT paid at source
            // of the units (it was the VatAmount before); the taxable
            // value is the amount the VAT was worked out on, less
            // the VAT inside it.
            //===================================================

            if (entity.VatApplicable && (line.BaseVat != 0m || line.VatInside != 0m))
            {
                _context.Set<VatRegisterEntity>().Add(
                    new VatRegisterEntity
                    {
                        Direction = "Sale",
                        DocumentType = Page.Prefix,
                        DocumentId = entity.SalesInvoiceId,
                        DocumentLineId = saved.SalesInvoiceLineId,
                        DocumentNo = entity.InvoiceNo,
                        DocumentDate = entity.InvoiceDate,
                        MushakNo = string.Empty,
                        MushakDate = null,
                        PartyType = PartyCustomer,
                        PartyCode = Limit(entity.CustomerCode, 30),
                        PartyName = Limit(entity.CustomerName, 200),
                        PartyBin = string.Empty,
                        BranchId = entity.BranchId,
                        ProductType = Page.PageType,
                        ProductId = line.Product.ProductId,
                        ProductCode = Limit(line.Product.ProductCode, 40),
                        ProductName = Limit(line.Product.ProductName, 250),
                        Quantity = line.Quantity,
                        TaxableValue = (line.VatOnNet ? line.Net : line.Gross) - line.VatInside + line.VatOnTop,
                        VatRate = line.VatRate,
                        VatAmount = line.VatInside,
                        VatAtSource = line.BaseVat,
                        VatClaimable = 0m,
                        VatLedgerCode = Limit(vatLedger, 30),
                        IsReversal = false,
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }
        }

        await _context.SaveChangesAsync();

        //=======================================================
        // Payments : a posted Receipt Voucher (own RV number)
        //=======================================================

        if (entity.PaidAmount > 0m)
        {
            ReceiptVoucherSavedDto receipt =
                await _receiptVouchers.CreatePostedAsync(
                    ReceiptOf(
                        entity.InvoiceDate,
                        entity.BranchId,
                        entity.InvoiceNo,
                        entity.CustomerName,
                        receivable,
                        entity.PaidAmount,
                        payments),
                    entity.InvoiceNo,
                    userId);

            entity.ReceiptVoucherId = receipt.ReceiptVoucherId;
            entity.ReceiptVoucherNo = receipt.VoucherNo;
        }

        // MB : the bikes are sold (and handed over when Delivery
        // on Sale is ON)
        if (Page.PageType == "MB")
        {
            await BikesSoldAsync(entity, lines, userId, now);
        }

        entity.Status = StatusPosted;
        entity.PostedBy = userId;
        entity.PostedDate = now;
        entity.VoucherNo = entity.InvoiceNo;

        AddHistory(
            entity,
            "Post",
            verb,
            userId,
            now,
            entity.ReceiptVoucherNo.Length > 0
                ? $"Receipt {entity.ReceiptVoucherNo} ({entity.PaidAmount:N2})."
                : string.Empty);

        await _context.SaveChangesAsync();

        // Delivery on Sale : each bike recorded on Bike Deliveries
        // (no PDI) with its sales warranty
        if (_onSaleLines.Count > 0)
        {
            HashSet<long> electric =
                await ElectricBikesAsync(_onSaleLines.Select(x => x.ProductId));

            foreach (TLine line in _onSaleLines)
            {
                await AppCore.Infrastructure.Platform.Sales.BikeDeliveryWriter.RecordOnSaleAsync(
                    _context,
                    entity,
                    line,
                    (IMotorBikeSaleLine)line,
                    electric.Contains(line.ProductId),
                    userId,
                    now);
            }

            _onSaleLines.Clear();

            await _context.SaveChangesAsync();
        }

        // MB : the Sales Enquiry of the sale is Matured (Enquiry
        // Driven Customer Setup, owner 2026-12-03)
        if (Page.PageType == "MB")
        {
            await AppCore.Infrastructure.Platform.Sales.EnquirySaleLink.MatureAsync(_context, entity, userId);
        }

        // MB : every chassis sold is known to Service (owner
        // 2026-12-02) : a Service Vehicle with its brand's service
        // schedule, counted from the invoice date
        if (Page.PageType == "MB")
        {
            await AppCore.Infrastructure.Platform.Sales.ServiceVehicleSaleWriter.RegisterForInvoiceAsync(
                _context,
                entity,
                lines,
                userId);
        }

        // MB : the Membership Card picked for a bike becomes its
        // membership (switch 0122, owner 2026-12-04) : Pending
        // until the bike is delivered; its fee is never in this
        // invoice
        if (Page.PageType == "MB")
        {
            await AppCore.Infrastructure.Platform.Sales.MembershipSaleLink.RegisterForInvoiceAsync(
                _context,
                entity,
                lines,
                userId,
                _journalVouchers != null
                    ? new AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment.MembershipFeesCollectionRepository(_context, _receiptVouchers, _journalVouchers)
                    : null);
        }

        // MB : one Customer File per chassis (owner 2026-11-11 :
        // every posted sale, dues or not). Not with Registration
        // Management off for this company (2026-11-20) : no file,
        // no profile.
        if (Page.PageType == "MB"
            && AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(AppCore.Application.Platform.Tenancy.ModuleKeys.Registration))
        {
            await AppCore.Infrastructure.Platform.Sales.CustomerFileWriter.CreateForInvoiceAsync(
                _context,
                entity,
                lines,
                userId,
                now);

            await _context.SaveChangesAsync();

            // Registration on the invoice : one Registration Profile
            // per registered chassis; its file Registration By Dealer
            await RegistrationOnInvoice.CreateProfilesAsync(
                _context,
                entity,
                lines,
                userId,
                now);

            await _context.SaveChangesAsync();
        }

        // The booking taken (MB / SP / AC) is converted (sold)
        await ConvertBookingAsync(entity, userId, now);

        // Exchange (MB) : the purchase taken is marked Exchanged
        await MarkExchangeAsync(entity, userId, now);

        // The quotation it was made from is converted
        await ConvertQuotationAsync(entity, userId, now);

        // In-House EMI (2026-11-24) : the EMI Agreement and its
        // instalments (nothing for any other invoice)
        await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.CreateForInvoiceAsync(
            _context,
            entity,
            userId,
            now);
    }


    //===========================================================
    // Bookings (MB / SP / AC, 2026-11-11)
    //   Price   : the booking must be of the page's type, Open, the
    //             invoice customer's, not on another draft /
    //             approved invoice; its advance (on the customer's
    //             ledger already) counts as paid. Expired, another
    //             model (MB) or booked items missing (SP / AC) : a
    //             warning.
    //   Post    : the booking becomes Converted.
    //   Cancel  : (posted invoice) the booking is Open again.
    //===========================================================

    private async Task
        PriceBookingAsync
        (
            long bookingId,
            PricedInvoice result,
            PriceOptions options
        )
    {
        BookingsEntity? booking =
            await _context
                .Set<BookingsEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.BookingId == bookingId && !x.IsDeleted);

        if (booking == null)
        {
            result.Errors.Add("Booking : not found (pick it again).");

            return;
        }

        if (!string.Equals(booking.ProductType, Page.PageType, StringComparison.OrdinalIgnoreCase))
        {
            result.Errors.Add($"Booking {booking.BookingNo} is a {booking.ProductType} booking : take it on a Sales Invoice - {booking.ProductType}.");

            return;
        }

        if (booking.Status != "Open")
        {
            result.Errors.Add($"Booking {booking.BookingNo} is {booking.Status}.");

            return;
        }

        // (owner 2026-11-27) the advance did not exist before the
        // booking : no invoice dated before it takes it
        if (booking.BookingDate > result.InvoiceDate)
        {
            result.Errors.Add($"Booking {booking.BookingNo} was made on {booking.BookingDate:dd-MMM-yyyy} : the invoice date cannot be before it.");

            return;
        }

        if (result.Customer != null && result.Customer.CustomerId != booking.CustomerId)
        {
            result.Errors.Add($"Booking {booking.BookingNo} belongs to {booking.CustomerName} ({booking.CustomerCode}), not to this customer.");

            return;
        }

        string current =
            (options.InvoiceNo ?? string.Empty).Trim();

        string? other =
            (await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.BookingId != null
                            && (x.Status == StatusDraft || x.Status == StatusApproved)
                            && x.InvoiceNo != current)
                .Select(x => new { x.InvoiceNo, x.BookingId, x.BookingIds })
                .ToListAsync())
            .Where(x => BookingIdList(x.BookingId, x.BookingIds).Contains(bookingId))
            .Select(x => x.InvoiceNo)
            .FirstOrDefault();

        if (!string.IsNullOrEmpty(other))
        {
            result.Errors.Add($"Booking {booking.BookingNo} is already on Sales Invoice {other}.");

            return;
        }

        // No validity (owner, 2026-11-22) : a booking never expires

        if (Page.PageType == "MB")
        {
            // Free (owner, 2026-11-22) : a bike booking is the
            // customer's advance - it is used on any bike invoice of
            // the customer, whatever model was booked (the model on
            // a booking is optional). No warning.
        }
        else
        {
            // SP / AC : the booked items not (fully) on the invoice
            List<BookingLinesEntity> booked =
                await _context
                    .Set<BookingLinesEntity>()
                    .AsNoTracking()
                    .Where(x => x.BookingId == booking.BookingId)
                    .OrderBy(x => x.LineNo)
                    .ToListAsync();

            List<string> missing =
                booked
                    .Where
                    (
                        b =>
                            result.Lines
                                .Where(x => x.Product.ProductId == b.ProductId)
                                .Sum(x => x.Quantity)
                            <
                            b.Quantity
                    )
                    .Select(b => $"{b.ProductName} x {b.Quantity:0.##}")
                    .ToList();

            if (missing.Count > 0)
            {
                result.Warnings.Add($"Booking {booking.BookingNo} : not on the invoice yet : {string.Join(", ", missing.Take(5))}{(missing.Count > 5 ? $" (+{missing.Count - 5} more)" : string.Empty)}.");
            }
        }

        // One of several : the numbers are listed, the advances add up
        result.BookingId ??= booking.BookingId;
        result.BookingIds.Add(booking.BookingId);
        result.BookingNo =
            result.BookingNo.Length == 0
                ? booking.BookingNo
                : $"{result.BookingNo}, {booking.BookingNo}";
        result.BookingAdvance += booking.AdvanceAmount;
    }


    // At most this many bookings on one invoice (their numbers must
    // fit the BookingNo column)
    private const int MaxBookingsPerInvoice = 8;

    // The bookings of an invoice : BookingIds ("12,15"); an invoice
    // saved before has only BookingId
    private static List<long> BookingIdList
    (
        long? first,
        string? list
    )
    {
        List<long> ids =
            (list ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(x => long.TryParse(x, out long id) ? id : 0L)
                .Where(x => x > 0)
                .Distinct()
                .ToList();

        if (ids.Count == 0 && first is > 0)
        {
            ids.Add(first.Value);
        }

        return ids;
    }


    private async Task
        ConvertBookingAsync
        (
            THeader entity,
            long userId,
            DateTime now
        )
    {
        if (entity.BookingId is not > 0)
        {
            return;
        }

        THeader header =
            entity;

        List<long> ids =
            BookingIdList(header.BookingId, header.BookingIds);

        List<BookingsEntity> bookings =
            await _context
                .Set<BookingsEntity>()
                .Where(x => ids.Contains(x.BookingId) && !x.IsDeleted)
                .ToListAsync();

        if (bookings.Count != ids.Count)
        {
            throw new InvalidOperationException($"Booking {header.BookingNo} was not found.");
        }

        foreach (BookingsEntity booking in bookings)
        {
            if (booking.Status != "Open")
            {
                throw new InvalidOperationException($"Booking {booking.BookingNo} is {booking.Status} : take it off the invoice first.");
            }
        }

        decimal advance =
            bookings.Sum(x => x.AdvanceAmount);

        if (advance != header.BookingAdvance)
        {
            throw new InvalidOperationException(
                $"Booking {header.BookingNo} advance changed ({advance:N2}, invoice {header.BookingAdvance:N2}) : open the invoice and save it again.");
        }

        foreach (BookingsEntity booking in bookings)
        {
            booking.Status = "Converted";
            booking.SalesInvoiceId = entity.SalesInvoiceId;
            booking.SalesInvoiceNo = Limit(entity.InvoiceNo, 50);
            booking.ConvertedDate = entity.InvoiceDate;
            booking.ModifiedBy = userId;
            booking.ModifiedDate = now;

            _context.ActivityHistories.Add(
                new ActivityHistory
                {
                    Module = "Sales Operations",
                    EntityName = "Booking",
                    EntityId = booking.BookingId,
                    ActivityType = "Update",
                    ActivityTitle = "Booking Converted",
                    ActivityDescription = $"{booking.BookingNo} sold on Sales Invoice - {Page.PageType} {entity.InvoiceNo} (advance {booking.AdvanceAmount:N2} taken as paid).",
                    PerformedBy = userId,
                    PerformedByName = "System",
                    PerformedDate = now
                });
        }

        await _context.SaveChangesAsync();
    }


    private async Task
        ReopenBookingAsync
        (
            THeader entity,
            long userId,
            DateTime now
        )
    {
        if (entity.BookingId is not > 0)
        {
            return;
        }

        THeader header =
            entity;

        List<long> ids =
            BookingIdList(header.BookingId, header.BookingIds);

        List<BookingsEntity> bookings =
            await _context
                .Set<BookingsEntity>()
                .Where(x => ids.Contains(x.BookingId) && !x.IsDeleted)
                .ToListAsync();

        foreach (BookingsEntity booking in bookings)
        {
            if (booking.Status != "Converted" || booking.SalesInvoiceId != entity.SalesInvoiceId)
            {
                continue;
            }

            booking.Status = "Open";
            booking.SalesInvoiceId = null;
            booking.SalesInvoiceNo = string.Empty;
            booking.ConvertedDate = null;
            booking.ModifiedBy = userId;
            booking.ModifiedDate = now;

            _context.ActivityHistories.Add(
                new ActivityHistory
                {
                    Module = "Sales Operations",
                    EntityName = "Booking",
                    EntityId = booking.BookingId,
                    ActivityType = "Update",
                    ActivityTitle = "Booking Re-opened",
                    ActivityDescription = $"{booking.BookingNo} open again : Sales Invoice - {Page.PageType} {entity.InvoiceNo} was cancelled.",
                    PerformedBy = userId,
                    PerformedByName = "System",
                    PerformedDate = now
                });
        }
    }


    //===========================================================
    // Sales Quotations (2026-11-11)
    //   Price   : the quotation must be of the page's type, Open,
    //             not on another draft / approved invoice; a
    //             quotation for a customer only for that customer
    //             (a prospect's : any customer). Expired : warning.
    //   Post    : the quotation becomes Converted.
    //   Cancel  : (posted invoice) the quotation is Open again.
    //===========================================================

    private async Task
        PriceQuotationLinkAsync
        (
            long quotationId,
            PricedInvoice result,
            PriceOptions options
        )
    {
        SalesQuotationsEntity? quotation =
            await _context
                .Set<SalesQuotationsEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.SalesQuotationId == quotationId && !x.IsDeleted);

        if (quotation == null)
        {
            result.Errors.Add("Quotation : not found (it may have been deleted).");

            return;
        }

        if (!string.Equals(quotation.ProductType, Page.PageType, StringComparison.OrdinalIgnoreCase))
        {
            result.Errors.Add($"Quotation {quotation.QuotationNo} is a {quotation.ProductType} quotation.");

            return;
        }

        if (quotation.Status != "Open")
        {
            result.Errors.Add($"Quotation {quotation.QuotationNo} is {quotation.Status}.");

            return;
        }

        if (quotation.CustomerId.HasValue && result.Customer != null && result.Customer.CustomerId != quotation.CustomerId.Value)
        {
            result.Errors.Add($"Quotation {quotation.QuotationNo} was made for {quotation.CustomerName} ({quotation.CustomerCode}), not for this customer.");

            return;
        }

        string current =
            (options.InvoiceNo ?? string.Empty).Trim();

        string? other =
            await _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.QuotationId == quotationId
                            && (x.Status == StatusDraft || x.Status == StatusApproved)
                            && x.InvoiceNo != current)
                .Select(x => x.InvoiceNo)
                .FirstOrDefaultAsync();

        if (!string.IsNullOrEmpty(other))
        {
            result.Errors.Add($"Quotation {quotation.QuotationNo} is already on Sales Invoice {other}.");

            return;
        }

        if (quotation.ValidUntil.HasValue && quotation.ValidUntil.Value < BusinessToday())
        {
            result.Warnings.Add($"Quotation {quotation.QuotationNo} expired on {quotation.ValidUntil.Value:dd-MMM-yyyy} : today's prices apply.");
        }

        result.QuotationId = quotation.SalesQuotationId;
        result.QuotationNo = quotation.QuotationNo;
    }


    private async Task
        ConvertQuotationAsync
        (
            THeader entity,
            long userId,
            DateTime now
        )
    {
        if (entity.QuotationId is not > 0)
        {
            return;
        }

        SalesQuotationsEntity? quotation =
            await _context
                .Set<SalesQuotationsEntity>()
                .FirstOrDefaultAsync(x => x.SalesQuotationId == entity.QuotationId!.Value && !x.IsDeleted);

        // Cancelled / deleted meanwhile : the sale stands
        if (quotation == null || quotation.Status != "Open")
        {
            return;
        }

        quotation.Status = "Converted";
        quotation.SalesInvoiceId = entity.SalesInvoiceId;
        quotation.SalesInvoiceNo = Limit(entity.InvoiceNo, 50);
        quotation.ConvertedDate = entity.InvoiceDate;
        quotation.ModifiedBy = userId;
        quotation.ModifiedDate = now;

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = "Sales Operations",
                EntityName = $"SalesQuotation{quotation.ProductType}",
                EntityId = quotation.SalesQuotationId,
                ActivityType = "Update",
                ActivityTitle = "Quotation Converted",
                ActivityDescription = $"{quotation.QuotationNo} sold on Sales Invoice - {Page.PageType} {entity.InvoiceNo}.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });

        await _context.SaveChangesAsync();
    }


    private async Task
        ReopenQuotationAsync
        (
            THeader entity,
            long userId,
            DateTime now
        )
    {
        if (entity.QuotationId is not > 0)
        {
            return;
        }

        SalesQuotationsEntity? quotation =
            await _context
                .Set<SalesQuotationsEntity>()
                .FirstOrDefaultAsync(x => x.SalesQuotationId == entity.QuotationId!.Value && !x.IsDeleted);

        if (quotation == null || quotation.Status != "Converted" || quotation.SalesInvoiceId != entity.SalesInvoiceId)
        {
            return;
        }

        quotation.Status = "Open";
        quotation.SalesInvoiceId = null;
        quotation.SalesInvoiceNo = string.Empty;
        quotation.ConvertedDate = null;
        quotation.ModifiedBy = userId;
        quotation.ModifiedDate = now;

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = "Sales Operations",
                EntityName = $"SalesQuotation{quotation.ProductType}",
                EntityId = quotation.SalesQuotationId,
                ActivityType = "Update",
                ActivityTitle = "Quotation Re-opened",
                ActivityDescription = $"{quotation.QuotationNo} open again : Sales Invoice - {Page.PageType} {entity.InvoiceNo} was cancelled.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }


    //===========================================================
    // Due Collection (owner 2026-12-01)
    //   The Receive Payment icon of a row on the list : the due of
    //   a posted credit invoice is received at the invoice's OWN
    //   branch (never the branch of another page). A Receipt
    //   Voucher is saved, approved and posted at once - no switch,
    //   no approval step : debits = the payment rows, credit = the
    //   customer's receivable. Never more than the due that is
    //   left. In-House EMI is collected on Collections.
    //===========================================================

    public async Task<SalesInvoiceDueCollectedDto>
        CollectDueAsync
        (
            long id,
            CollectSalesInvoiceDueDto dto,
            long userId
        )
    {
        List<ReceiptVoucherDebitDto> rows =
            dto?.Debits ?? new List<ReceiptVoucherDebitDto>();

        if (rows.Count == 0)
        {
            throw new InvalidOperationException(
                "Add how the money is received (cash, bank or MFS).");
        }

        if (rows.Any(x => x.Amount <= 0m || !Taka.IsWhole(x.Amount)))
        {
            throw new InvalidOperationException(
                "Every amount must be in whole taka and more than 0.");
        }

        decimal amount =
            rows.Sum(x => x.Amount);

        SalesInvoiceDueCollectedDto result =
            new();

        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(id);

                RequireStatus(entity, "collected", StatusPosted);

                if (entity.PaymentTerm == TermEmi)
                {
                    throw new InvalidOperationException(
                        $"Sales invoice {entity.InvoiceNo} is an EMI sale : its installments are received on Collections.");
                }

                string receivable =
                    (entity.ReceivableLedgerCode ?? string.Empty).Trim();

                if (receivable.Length == 0)
                {
                    throw new InvalidOperationException(
                        $"{entity.CustomerName} has no receivable ledger : nothing can be collected against {entity.InvoiceNo}.");
                }

                Dictionary<long, decimal> dues =
                    await CreditDueAsync(new List<THeader> { entity });

                decimal due =
                    dues.TryGetValue(entity.SalesInvoiceId, out decimal left) ? left : 0m;

                if (due <= 0m)
                {
                    throw new InvalidOperationException(
                        $"Sales invoice {entity.InvoiceNo} has no due left.");
                }

                if (amount > due)
                {
                    throw new InvalidOperationException(
                        $"Only {due:N2} is due on {entity.InvoiceNo}; {amount:N2} cannot be received.");
                }

                // The Receipt Date (owner 2026-12-10) : today when
                // none is given
                DateOnly receivedOn = BusinessToday();

                string receiptDay = (dto?.VoucherDate ?? string.Empty).Trim();

                if (receiptDay.Length > 0)
                {
                    if (receiptDay.Length > 10)
                    {
                        receiptDay = receiptDay.Substring(0, 10);
                    }

                    if (!DateOnly.TryParseExact(receiptDay, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out receivedOn))
                    {
                        throw new InvalidOperationException("The Receipt Date is not a date.");
                    }
                }

                if (receivedOn > BusinessToday())
                {
                    throw new InvalidOperationException("The Receipt Date cannot be in the future.");
                }

                if (receivedOn < entity.InvoiceDate)
                {
                    throw new InvalidOperationException(
                        $"The Receipt Date cannot be before the invoice ({entity.InvoiceDate:dd-MMM-yyyy}).");
                }

                string against =
                    $"Due collection against {entity.InvoiceNo}";

                ReceiptVoucherSavedDto receipt =
                    await _receiptVouchers.CreatePostedAsync(
                        new CreateReceiptVoucherDto
                        {
                            VoucherDate = DateText(receivedOn),
                            // the invoice's own branch
                            BranchId = entity.BranchId,
                            Narration = Limit($"{against} ({entity.CustomerName})", 500),
                            FromSalesInvoice = false,
                            Debits = rows,
                            Credits =
                                new List<ReceiptVoucherCreditDto>
                                {
                                    new ReceiptVoucherCreditDto
                                    {
                                        LedgerType = PartyCustomer,
                                        LedgerCode = receivable,
                                        Amount = amount,
                                        ShortNotes = Limit(against, 250)
                                    }
                                }
                        },
                        entity.InvoiceNo,
                        userId);

                AddHistory(
                    entity,
                    "Collect",
                    "Due Collected",
                    userId,
                    DateTime.UtcNow,
                    $"Receipt {receipt.VoucherNo} ({amount:N2}); due left {due - amount:N2}.");

                await _context.SaveChangesAsync();

                result.InvoiceNo = entity.InvoiceNo;
                result.ReceiptVoucherNo = receipt.VoucherNo;
                result.Amount = amount;
                result.DueLeft = due - amount;
            });

        return result;
    }


    //===========================================================
    // Cancel
    //   Approved : -> Cancelled (nothing was posted)
    //   Posted   : Allow Cancel of Posted Invoice ON and within its
    //              days; journal reversed (dated today), Receipt
    //              Voucher kept (the customer is left in credit,
    //              Accounts refunds it), stock back to the same batches
    //              at their cost, VAT register reversed. Refused
    //              when a Price Adjustment was released by it or
    //              anything was returned.
    //===========================================================

    public async Task
        CancelAsync
        (
            long id,
            CancelSalesInvoiceDto dto,
            long userId
        )
    {
        string reason =
            OneLine(dto?.Reason, 500);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException(
                "A reason (at least 5 characters) is required to cancel the invoice.");
        }

        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(id);

                RequireStatus(entity, "cancelled", StatusApproved, StatusPosted);

                // Its Sales Enquiry is open again (owner 2026-12-03)
                if (Page.PageType == "MB")
                {
                    await AppCore.Infrastructure.Platform.Sales.EnquirySaleLink.ReopenAsync(_context, entity.SalesInvoiceId, userId);
                }

                DateTime now =
                    DateTime.UtcNow;

                DateOnly today =
                    BusinessToday();

                if (entity.Status == StatusPosted)
                {
                    SwitchSet switches =
                        await SwitchesAsync();

                    if (!switches.AllowCancelPosted)
                    {
                        throw new InvalidOperationException(
                            "A posted invoice cannot be cancelled (System Configuration › Allow Cancel of Posted Invoice is OFF); use Sales Returns.");
                    }

                    if (switches.CancelWithinDays.HasValue
                        && today.DayNumber - entity.InvoiceDate.DayNumber > switches.CancelWithinDays.Value)
                    {
                        throw new InvalidOperationException(
                            $"Sales invoice {entity.InvoiceNo} can be cancelled only within {switches.CancelWithinDays.Value} days of its date; use Sales Returns.");
                    }

                    List<TLine> lines =
                        await LinesOfAsync(id);

                    if (lines.Any(x => x.ReturnedQuantity > 0m))
                    {
                        throw new InvalidOperationException(
                            $"Sales invoice {entity.InvoiceNo} has returns; it cannot be cancelled.");
                    }

                    bool released =
                        await _context
                            .Set<PriceAdjustmentReleasesEntity>()
                            .AsNoTracking()
                            .AnyAsync(x => x.SourceType == ReleaseSale && x.SourceNo == entity.InvoiceNo);

                    if (released)
                    {
                        throw new InvalidOperationException(
                            $"Sales invoice {entity.InvoiceNo} released a Price Adjustment, which cannot be taken back yet; it cannot be cancelled. Use Sales Returns.");
                    }

                    // In-House EMI : its EMI Agreement is cancelled
                    // (refused once an instalment was collected)
                    await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.CancelForInvoiceAsync(
                        _context,
                        entity,
                        reason,
                        userId,
                        now);

                    await _postingService.ReverseAsync(
                        entity.VoucherNo.Length > 0 ? entity.VoucherNo : entity.InvoiceNo,
                        today,
                        reason,
                        userId);

                    // MB : a registration reversed earlier : its
                    // Journal Voucher is cancelled too (else the
                    // registration would be reversed twice)
                    if (entity is IMotorBikeSaleHeader { RegistrationStatus: RegistrationOnInvoice.StatusReversed } reversedHeader
                        && reversedHeader.RegistrationReversalId.HasValue)
                    {
                        if (_journalVouchers == null)
                        {
                            throw new InvalidOperationException(
                                "Journal Vouchers are not available here : the registration reversal cannot be cancelled.");
                        }

                        await _journalVouchers.CancelAsync(
                            reversedHeader.RegistrationReversalId.Value,
                            new CancelJournalVoucherDto
                            {
                                CancelDate = string.Empty,
                                Reason = Limit($"Sales invoice {entity.InvoiceNo} cancelled : {reason}", 500)
                            },
                            userId);
                    }

                    //===================================================
                    // Receipt Voucher : KEPT (owner 2026-12-02). A
                    // cancel never hits the cash / bank / MFS / POS
                    // ledgers : the money received stays received,
                    // the reversed journal leaves the customer in
                    // credit by what was paid, and Accounts refunds
                    // it (Payment Voucher) or it is used on the next
                    // sale. Same as Sales Returns.
                    //
                    // The kept receipts say so on the ledger (owner
                    // 2026-12-03) : the cancel and its reason are added
                    // to their narration. Text only, no figure moves.
                    //===================================================

                    {
                        List<string> viaReference =
                            await _context
                                .Set<AppCore.Domain.Platform.Accounting.VoucherEntries>()
                                .Where(x => x.ReferenceNo == entity.InvoiceNo && !x.IsReversal)
                                .Select(x => x.VoucherNo)
                                .Distinct()
                                .ToListAsync();

                        long ownReceiptId =
                            entity.ReceiptVoucherId ?? 0;

                        List<AppCore.Domain.Entities.AccountsFinance.VoucherManagement.ReceiptVoucher> keptReceipts =
                            await _context
                                .Set<AppCore.Domain.Entities.AccountsFinance.VoucherManagement.ReceiptVoucher>()
                                .Where
                                (
                                    x =>
                                        x.Status == "Posted"
                                        &&
                                        !x.IsDeleted
                                        &&
                                        (x.ReceiptVoucherId == ownReceiptId || viaReference.Contains(x.VoucherNo))
                                )
                                .ToListAsync();

                        if (keptReceipts.Count > 0)
                        {
                            const string cancelMark =
                                "Invoice cancelled";

                            string cancelNote =
                                $"{cancelMark} {today:dd-MM-yyyy} : {reason}. Amount held for the customer - refund by Payment Voucher or use on the next sale.";

                            List<string> keptNos =
                                keptReceipts.Select(x => x.VoucherNo).ToList();

                            foreach (var receipt in keptReceipts)
                            {
                                if (!receipt.Narration.Contains(cancelMark, StringComparison.OrdinalIgnoreCase))
                                {
                                    receipt.Narration =
                                        Limit($"{receipt.Narration} | {cancelNote}", 500);
                                }
                            }

                            List<AppCore.Domain.Platform.Accounting.VoucherEntries> keptEntries =
                                await _context
                                    .Set<AppCore.Domain.Platform.Accounting.VoucherEntries>()
                                    .Where(x => keptNos.Contains(x.VoucherNo) && !x.IsReversal)
                                    .ToListAsync();

                            foreach (var keptEntry in keptEntries)
                            {
                                if (!keptEntry.Narration.Contains(cancelMark, StringComparison.OrdinalIgnoreCase))
                                {
                                    keptEntry.Narration =
                                        Limit(
                                            keptEntry.Narration.Trim().Length > 0
                                                ? $"{keptEntry.Narration} | {cancelNote}"
                                                : cancelNote,
                                            500);
                                }
                            }
                        }
                    }

                    //===================================================
                    // Stock back to the same batches at their cost
                    //===================================================

                    List<StockAllocationsEntity> allocations =
                        await _context
                            .Set<StockAllocationsEntity>()
                            .Where
                            (
                                x =>
                                    x.DocumentType == Page.Prefix
                                    &&
                                    x.DocumentId == entity.SalesInvoiceId
                                    &&
                                    !x.IsReversed
                            )
                            .ToListAsync();

                    List<long> batchIds =
                        allocations.Select(x => x.StockBatchId).Distinct().ToList();

                    if (batchIds.Count > 0)
                    {
                        await _context.Database.ExecuteSqlRawAsync(
                            "SELECT 1 FROM \"StockBatches\" WHERE \"StockBatchId\" = ANY({0}) FOR UPDATE",
                            batchIds.ToArray());
                    }

                    Dictionary<long, StockBatchesEntity> batches =
                        await _context
                            .Set<StockBatchesEntity>()
                            .Where(x => batchIds.Contains(x.StockBatchId))
                            .ToDictionaryAsync(x => x.StockBatchId);

                    foreach (StockAllocationsEntity allocation in allocations)
                    {
                        StockBatchesEntity batch =
                            batches[allocation.StockBatchId];

                        _context.Set<StockMovementsEntity>().Add(
                            new StockMovementsEntity
                            {
                                StockBatchId = batch.StockBatchId,
                                ProductType = Page.PageType,
                                ProductId = batch.ProductId,
                                BranchId = entity.BranchId,
                                WarehouseId = entity.WarehouseId,
                                Bucket = BatchOnHand,
                                MovementType = MoveSaleCancel,
                                QuantityIn = allocation.Quantity,
                                QuantityOut = 0m,
                                UnitCost = allocation.UnitCost,
                                Value = allocation.Value,
                                DocumentType = Page.Prefix,
                                DocumentId = entity.SalesInvoiceId,
                                DocumentLineId = allocation.DocumentLineId,
                                DocumentNo = entity.InvoiceNo,
                                DocumentDate = today,
                                IsReversal = true,
                                Narration = Limit($"Cancelled : {reason}", 300),
                                CreatedBy = userId,
                                CreatedDate = now
                            });

                        batch.QuantityOnHand += allocation.Quantity;
                        batch.QuantityOut -= allocation.Quantity;
                        batch.RemainingValue += allocation.Value;

                        // A closed batch opens again (same rule as
                        // Product Receiving : units still in transit
                        // keep it InTransit)
                        if (batch.Status == BatchClosed)
                        {
                            batch.Status =
                                batch.QuantityInTransit > 0m
                                    ? BatchInTransit
                                    : BatchOnHand;
                        }

                        batch.ModifiedBy = userId;
                        batch.ModifiedDate = now;

                        allocation.IsReversed = true;
                    }

                    // MB : the gifts given with the bike back in
                    // stock (their cost lines went back with the
                    // voucher above)
                    if (Page.PageType == "MB")
                    {
                        List<string> giftVouchers =
                            await AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.CancelForInvoiceAsync(
                                _context,
                                entity,
                                today,
                                reason,
                                userId,
                                now);

                        // Gifts given after the invoice have their
                        // own voucher (GFI)
                        foreach (string giftVoucher in giftVouchers)
                        {
                            await _postingService.ReverseAsync(
                                giftVoucher,
                                today,
                                reason,
                                userId);
                        }
                    }

                    //===================================================
                    // VAT register reversed
                    //===================================================

                    List<VatRegisterEntity> vatRows =
                        await _context
                            .Set<VatRegisterEntity>()
                            .AsNoTracking()
                            .Where
                            (
                                x =>
                                    x.DocumentType == Page.Prefix
                                    &&
                                    x.DocumentId == entity.SalesInvoiceId
                                    &&
                                    !x.IsReversal
                            )
                            .ToListAsync();

                    foreach (VatRegisterEntity row in vatRows)
                    {
                        row.VatRegisterId = 0;
                        row.DocumentDate = today;
                        row.IsReversal = true;
                        row.CreatedBy = userId;
                        row.CreatedDate = now;

                        _context.Set<VatRegisterEntity>().Add(row);
                    }

                    // MB : the bikes back in stock
                    if (Page.PageType == "MB")
                    {
                        await BikesBackAsync(entity, userId, now);
                    }

                    // Its booking (MB / SP / AC) is open again
                    await ReopenBookingAsync(entity, userId, now);

                    // Exchange (MB) : its purchase is free again
                    await ReopenExchangeAsync(entity, userId, now);

                    // Its quotation is open again
                    await ReopenQuotationAsync(entity, userId, now);
                }

                entity.Status = StatusCancelled;
                entity.CancelReason = reason;
                entity.CancelledBy = userId;
                entity.CancelledDate = now;

                AddHistory(entity, "Cancel", "Cancelled", userId, now, $"Reason : {reason}");

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Reverse Registration (MB, posted; admin activity "Reverse
    // Registration"). Journal Voucher dated today :
    //   Dr Registration Fees Collection Account (total - commission)
    //   Dr Registration Commission Account      (commission)
    //   Cr the customer's receivable             (total)
    // The customer's balance is refunded / used later as usual.
    // Its Registration Profiles are Cancelled (refused once one
    // was sent to BRTA) and its Customer Files go back to
    // Registration By Customer. The invoice keeps its figures.
    //===========================================================

    private static readonly bool ReverseRegistrationFromInvoice = false;

    public async Task
        ReverseRegistrationAsync
        (
            long id,
            CancelSalesInvoiceDto dto,
            long userId
        )
    {
        // Owner 2026-12-09 : after the post the registration is not
        // reversed from the invoice (the code below stays, unused).
        if (!ReverseRegistrationFromInvoice)
        {
            throw new InvalidOperationException(
                "The registration of a posted invoice is not reversed here. Cancel it and refund the money on Registration Management \u203a Registration Fees.");
        }

        if (Page.PageType != "MB")
        {
            throw new InvalidOperationException(
                "Registration is taken only on Sales Invoices - MB.");
        }

        string reason =
            OneLine(dto?.Reason, 500);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException(
                "A reason (at least 5 characters) is required to reverse the registration.");
        }

        if (_journalVouchers == null)
        {
            throw new InvalidOperationException(
                "Journal Vouchers are not available here : the registration cannot be reversed.");
        }

        await InTransactionAsync(
            async () =>
            {
                THeader entity =
                    await LoadAsync(id);

                RequireStatus(entity, "reversed (registration)", StatusPosted);

                if (entity is not IMotorBikeSaleHeader bike
                    || bike.RegistrationStatus != RegistrationOnInvoice.StatusActive
                    || bike.RegistrationTotal <= 0m)
                {
                    throw new InvalidOperationException(
                        $"Sales invoice {entity.InvoiceNo} has no registration to reverse.");
                }

                // A chassis returned took its registration fee back
                // already (Sales Returns - MB)
                bool returned =
                    await _context
                        .Set<TLine>()
                        .AsNoTracking()
                        .AnyAsync(x => x.SalesInvoiceId == entity.SalesInvoiceId && x.ReturnedQuantity > 0m);

                if (returned)
                {
                    throw new InvalidOperationException(
                        $"Sales invoice {entity.InvoiceNo} has returns (Sales Returns - MB) : its registration cannot be reversed as a whole.");
                }

                string receivable =
                    (entity.ReceivableLedgerCode ?? string.Empty).Trim();

                if (receivable.Length == 0)
                {
                    throw new InvalidOperationException(
                        $"Customer '{entity.CustomerName}' has no receivable ledger (Customer Profiles).");
                }

                DateTime now =
                    DateTime.UtcNow;

                DateOnly today =
                    BusinessToday();

                // Profiles first : a profile sent to BRTA stops it
                await RegistrationOnInvoice.CancelForInvoiceAsync(
                    _context,
                    entity.SalesInvoiceId,
                    entity.InvoiceNo,
                    $"Registration reversed : {reason}",
                    userId,
                    now);

                decimal total =
                    bike.RegistrationTotal;

                // (an invoice posted before 2026-11-23 credited the
                // commission with the sale; a later one did not)
                decimal commission =
                    await RegistrationCommissionAtSaleAsync(entity.InvoiceNo)
                        ? Math.Min(bike.RegistrationCommission, total)
                        : 0m;

                string note =
                    Limit($"{entity.InvoiceNo} registration reversed ({bike.RegistrationTypeName} x {bike.RegistrationCount})", 250);

                List<JournalVoucherLineDto> rows =
                    new();

                if (total - commission > 0m)
                {
                    rows.Add(
                        new JournalVoucherLineDto
                        {
                            Side = "Debit",
                            GroupNo = 1,
                            LedgerType = "General Ledger",
                            LedgerCode = RegistrationOnInvoice.CollectionLedger(_context),
                            Amount = total - commission,
                            ShortNotes = note
                        });
                }

                if (commission > 0m)
                {
                    rows.Add(
                        new JournalVoucherLineDto
                        {
                            Side = "Debit",
                            GroupNo = 1,
                            LedgerType = "General Ledger",
                            LedgerCode = RegistrationOnInvoice.CommissionLedger(_context),
                            Amount = commission,
                            ShortNotes = note
                        });
                }

                rows.Add(
                    new JournalVoucherLineDto
                    {
                        Side = "Credit",
                        GroupNo = 1,
                        LedgerType = "Customer",
                        LedgerCode = receivable,
                        Amount = total,
                        ShortNotes = note
                    });

                JournalVoucherSavedDto voucher =
                    await _journalVouchers.CreatePostedAsync(
                        new CreateJournalVoucherDto
                        {
                            VoucherDate = DateText(today),
                            BranchId = entity.BranchId,
                            Narration = Limit($"Registration reversed on Sales Invoice - MB {entity.InvoiceNo} ({entity.CustomerName}) | {reason}", 500),
                            Lines = rows
                        },
                        entity.InvoiceNo,
                        userId);

                bike.RegistrationStatus = RegistrationOnInvoice.StatusReversed;
                bike.RegistrationReversalId = voucher.JournalVoucherId;
                bike.RegistrationReversalNo = Limit(voucher.VoucherNo, 30);
                bike.RegistrationReversedBy = userId;
                bike.RegistrationReversedDate = now;
                bike.RegistrationReverseReason = reason;

                entity.ModifiedBy = userId;
                entity.ModifiedDate = now;

                AddHistory(
                    entity,
                    "Update",
                    "Registration Reversed",
                    userId,
                    now,
                    $"Registration {bike.RegistrationTypeName} x {bike.RegistrationCount} ({total:N2}) reversed by Journal Voucher {voucher.VoucherNo}. Reason : {reason}");

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Exists
    //===========================================================

    public async Task<bool>
        ExistsAsync
        (
            long id
        )
    {
        return await _context
            .Set<THeader>()
            .AnyAsync
            (
                x =>
                    x.SalesInvoiceId == id
                    &&
                    !x.IsDeleted
            );
    }


    //===========================================================
    // List page (server paging) : search, tab, sort and page on
    // the server. Counts : All and one per status (search
    // applied).
    //===========================================================

    //===========================================================
    // Paged list : a search word that is a date (25-10-2026,
    // 25/10/2026 or 2026-10-25), null otherwise
    //===========================================================

    private static DateOnly? SearchDate(
        string text)
    {
        string[] formats =
        {
            "d-M-yyyy", "dd-MM-yyyy", "d/M/yyyy", "dd/MM/yyyy", "yyyy-MM-dd"
        };

        return DateOnly.TryParseExact(
            (text ?? string.Empty).Trim(),
            formats,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out DateOnly date)
            ? date
            : null;
    }

    public async Task<SalesInvoicePagedResult>
        GetPagedAsync
        (
            string pageType,
            SalesInvoicePageRequest request
        )
    {
        string type =
            PageOf(pageType).PageType;

        IQueryable<THeader> query =
            _context
                .Set<THeader>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.PageType == type);

        // Invoice date range (owner 2026-12-01) : the list opens on
        // the current month. An invoice still open (Draft, Approved)
        // shows whatever its date : it is work to finish.
        if (DateOnly.TryParseExact((request.From ?? string.Empty).Trim(), "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out DateOnly fromDay))
        {
            query = query.Where(x => x.Status == StatusDraft || x.Status == StatusApproved || x.InvoiceDate >= fromDay);
        }

        if (DateOnly.TryParseExact((request.To ?? string.Empty).Trim(), "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out DateOnly toDay))
        {
            query = query.Where(x => x.Status == StatusDraft || x.Status == StatusApproved || x.InvoiceDate <= toDay);
        }

        foreach
        (
            string word in request.SafeSearch.Split(' ', StringSplitOptions.RemoveEmptyEntries)
        )
        {
            string like =
                AppCore.Infrastructure.Persistence.Paging.PagingQuery.LikePattern(word);

            DateOnly? date =
                SearchDate(word);

            DateOnly day =
                date ?? DateOnly.MinValue;

            bool isDate =
                date.HasValue;

            bool walkIn =
                word.Trim().ToLowerInvariant() is "walk-in" or "walkin" or "walk";

            query =
                query.Where
                (
                    x =>
                        (isDate && x.InvoiceDate == day) ||
                        (walkIn && x.CustomerIsWalkIn) ||
                        EF.Functions.ILike(x.InvoiceNo, like) ||
                        EF.Functions.ILike(x.CustomerName, like) ||
                        EF.Functions.ILike(x.CustomerCode, like) ||
                        EF.Functions.ILike(x.CustomerPhone, like) ||
                        EF.Functions.ILike(x.CustomerType, like) ||
                        EF.Functions.ILike(x.WarehouseName, like) ||
                        EF.Functions.ILike(x.SalesPersonName, like) ||
                        EF.Functions.ILike(x.Narration, like) ||
                        EF.Functions.ILike(x.Status, like)
                );
        }

        var statusCounts =
            await query
                .GroupBy(x => x.Status)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToListAsync();

        string tab =
            (request.Tab ?? string.Empty).Trim().ToLowerInvariant();

        if (tab != string.Empty && tab != "all")
        {
            query = query.Where(x => x.Status.ToLower() == tab);
        }

        int total =
            await query.CountAsync();

        decimal dueTotal =
            await query
                .Where(x => x.Status == StatusPosted)
                .SumAsync(x => (decimal?)x.DueAmount) ?? 0m;

        AppCore.Infrastructure.Persistence.Paging.PagingQuery.FitPage(
            request,
            total);

        AppCore.Infrastructure.Persistence.Paging.SortMap<THeader> sorts =
            new AppCore.Infrastructure.Persistence.Paging.SortMap<THeader>("InvoiceNo")
                .Add("InvoiceNo", x => x.InvoiceNo)
                .Add("InvoiceDateText", x => x.InvoiceDate)
                .Add("CustomerText", x => x.CustomerName)
                .Add("LineCountText", x => _context.Set<TLine>().Count(l => l.SalesInvoiceId == x.SalesInvoiceId))
                .Add("InvoiceTotalText", x => x.InvoiceTotal)
                .Add("PaidText", x => x.PaidAmount)
                .Add("DueText", x => x.DueAmount)
                .Add("Status", x => x.Status)
                .Tie(x => x.SalesInvoiceId);

        IQueryable<THeader> ordered =
            string.IsNullOrWhiteSpace(request.Sort)
                ? query
                    .OrderByDescending(x => x.InvoiceDate)
                    .ThenByDescending(x => x.InvoiceNo)
                : sorts.Apply(query, request);

        List<THeader> rows =
            await AppCore.Infrastructure.Persistence.Paging.PagingQuery
                .Page(ordered, request)
                .ToListAsync();

        List<long> ids =
            rows.Select(x => x.SalesInvoiceId).ToList();

        Dictionary<long, int> lineCounts =
            ids.Count == 0
                ? new Dictionary<long, int>()
                : await _context
                    .Set<TLine>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.SalesInvoiceId))
                    .GroupBy(x => x.SalesInvoiceId)
                    .Select(g => new { Id = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(x => x.Id, x => x.Count);

        Dictionary<string, int> counts =
            new()
            {
                ["All"] = statusCounts.Sum(x => x.Count)
            };

        foreach (var row in statusCounts)
        {
            counts[row.Key] = row.Count;
        }

        List<SalesInvoiceListItemDto> pageItems =
            rows.Select(x => ToListDto(x, lineCounts.GetValueOrDefault(x.SalesInvoiceId))).ToList();

        await FillRegistrationAsync(pageItems);

        await FillChecksAsync(pageItems);

        await FillProductsAsync(pageItems);

        await FillEmiSettleAsync(pageItems, rows);

        await FillCreditDueAsync(pageItems, rows);

        await FillReturnStateAsync(pageItems, rows);

        // (the total of the dues follows the same rule)
        if (typeof(IMotorBikeSaleHeader).IsAssignableFrom(typeof(THeader)))
        {
            List<THeader> emiRows =
                await query
                    .Where(x => x.Status == StatusPosted && x.PaymentTerm == "EMI" && x.EmiType == EmiTypeInHouse)
                    .ToListAsync();

            Dictionary<long, EmiSettle> emiAll =
                await EmiSettleAsync(emiRows);

            foreach (THeader emiRow in emiRows)
            {
                if (emiAll.TryGetValue(emiRow.SalesInvoiceId, out EmiSettle? one))
                {
                    dueTotal += (one.Due - one.Adjusted) - emiRow.DueAmount;
                }
            }
        }

        // Credit sales (2026-12-01) : the total takes the due that is
        // LEFT after the later collections, as the rows do - not
        // the due saved when the invoice was posted
        List<THeader> creditRows =
            await query
                .AsNoTracking()
                .Where(x => x.Status == StatusPosted && (x.DueAmount > 0m || x.ReceiptVoucherId != null) && x.PaymentTerm != TermEmi)
                .ToListAsync();

        if (creditRows.Count > 0)
        {
            Dictionary<long, decimal> creditDues =
                await CreditDueAsync(creditRows);

            foreach (THeader creditRow in creditRows)
            {
                if (creditDues.TryGetValue(creditRow.SalesInvoiceId, out decimal left))
                {
                    dueTotal += left - creditRow.DueAmount;
                }
            }
        }

        // MB : registration fees still to collect on the posted
        // invoices that match (beside the due, never inside it)
        decimal registrationDueTotal = 0m;

        if (typeof(IMotorBikeSaleHeader).IsAssignableFrom(typeof(THeader)))
        {
            List<long> postedIds =
                await query
                    .Where(x => x.Status == StatusPosted)
                    .Select(x => x.SalesInvoiceId)
                    .ToListAsync();

            var holds =
                await AppCore.Infrastructure.Platform.Sales.RegistrationHold.OfInvoicesAsync(_context, postedIds);

            registrationDueTotal =
                holds.Values.Where(h => h.State == "Partial").Sum(h => Math.Max(0m, h.Due));
        }

        return new SalesInvoicePagedResult
        {
            Items = pageItems,
            TotalCount = total,
            Page = request.SafePage,
            PageSize = request.SafePageSize,
            Counts = counts,
            DueTotal = dueTotal,
            RegistrationDueTotal = registrationDueTotal
        };

    }


    //===========================================================
    // Public Id -> internal id (live rows only)
    //===========================================================

    public async Task<long?>
        GetIdByPublicIdAsync
        (
            Guid publicId
        )
    {
        if
        (
            publicId == Guid.Empty
        )
        {
            return null;
        }

        return await _context
            .Set<THeader>()
            .AsNoTracking()
            .Where(x => !x.IsDeleted && x.PublicId == publicId)
            .Select(x => (long?)x.SalesInvoiceId)
            .FirstOrDefaultAsync();
    }
}
