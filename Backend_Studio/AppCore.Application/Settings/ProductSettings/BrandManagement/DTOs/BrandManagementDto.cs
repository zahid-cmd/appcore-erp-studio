//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ProductSettings.BrandManagement.DTOs;


//===============================================================
// Brand Management DTO
//===============================================================

public class BrandManagementDto
{
    public long BrandManagementId { get; set; }


    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; }

    public string BrandCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string BrandImagePath { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    // Mushak 6.3 HS code for models without one ("" = none)
    public string HsCode { get; set; } = string.Empty;

    // Manufacturer (BRTA Form-17 "Maker's name")
    public string MakerName { get; set; } = string.Empty;

    // MotorBike / PartsAccessories
    public string BrandKind { get; set; } = string.Empty;

    public bool Status { get; set; }


    //===========================================================
    // Motor Bikes Supplier (by code) and its display name
    //===========================================================

    public string MotorBikesSupplierCode { get; set; } = string.Empty;

    public string MotorBikesSupplierName { get; set; } = string.Empty;


    //===========================================================
    // Brand Ledgers
    //===========================================================

    public string OfferAdjustmentLedgerCode { get; set; } = string.Empty;

    public string OfferAdjustmentLedgerName { get; set; } = string.Empty;

    public string EmiClaimLedgerCode { get; set; } = string.Empty;

    public string EmiClaimLedgerName { get; set; } = string.Empty;

    // Warranty Claim Receivable : picked on the brand ('' = the
    // general ledger of Posting Setup)
    public string WarrantyClaimLedgerCode { get; set; } = string.Empty;

    public string WarrantyClaimLedgerName { get; set; } = string.Empty;


    //===========================================================
    // Soft Delete
    //===========================================================

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }


    //===========================================================
    // Audit Information
    //===========================================================

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}