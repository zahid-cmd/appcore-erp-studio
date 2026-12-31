//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ProductSettings.BrandManagement.DTOs;


//===============================================================
// Create Brand Management DTO
//
// BrandCode is ignored : the server always generates it.
// The image is uploaded separately (POST {id}/image).
//===============================================================

public class CreateBrandManagementDto
{
    public string BrandCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    // Mushak 6.3 HS code for models without one ("" = none)
    public string HsCode { get; set; } = string.Empty;

    // Manufacturer (BRTA Form-17 "Maker's name"; optional)
    public string MakerName { get; set; } = string.Empty;

    // MotorBike (default) / PartsAccessories. Fixed once saved.
    public string BrandKind { get; set; } = string.Empty;

    public bool Status { get; set; }

    // Optional : SupplierCode of a Motor Bikes supplier ('' = none)
    public string MotorBikesSupplierCode { get; set; } = string.Empty;

    // Optional : LedgerCode of the Warranty Claim Receivable ledger
    // of this brand ('' = the general one of Posting Setup)
    public string WarrantyClaimLedgerCode { get; set; } = string.Empty;
}