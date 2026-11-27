//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Documents Portal (hand-written page, 2026-11-22; tables made by
// DocumentsPortal_Engine.sql; NO Code Sync). Files are kept in the
// database; a new upload replaces the old one (no history).
// The A-Challan copies are VatChallanFiles (VAT Payment).
//===============================================================

// Mushak 6.3 of the brand supplier : one per Purchase - MB
public class PurchaseMushakFiles
{
    public long PurchaseMushakFileId { get; set; }

    public long PurchaseId { get; set; }

    public string FileName { get; set; } = string.Empty;

    public string ContentType { get; set; } = string.Empty;

    public long Length { get; set; }

    public byte[] Content { get; set; } = Array.Empty<byte>();

    public long UploadedBy { get; set; }

    public DateTime UploadedDate { get; set; }
}


// Specimen signature letter : dated records PER BRAND (owner
// 2026-11-22, per brand 2026-11-23). Each brand has exactly one
// Default (open, EffectiveTo null) serving that brand's chassis;
// adding a new one closes it (Inactive, EffectiveTo = the new
// EffectiveFrom). Older letters are history only.
public class SpecimenLetters
{
    public long SpecimenLetterId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // BrandManagements : the brand the letter is for
    public long BrandManagementId { get; set; }

    // <BRAND>-SSL-001, counted per brand
    public string LetterNo { get; set; } = string.Empty;

    public DateOnly EffectiveFrom { get; set; }

    public DateOnly? EffectiveTo { get; set; }

    // Default / Inactive
    public string Status { get; set; } = "Default";

    public string Remarks { get; set; } = string.Empty;

    public string FileName { get; set; } = string.Empty;

    public string ContentType { get; set; } = string.Empty;

    public long Length { get; set; }

    public byte[] Content { get; set; } = Array.Empty<byte>();

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


// Document Printing (owner 2026-11-24) : one line per printed set
// of a chassis (who, when, which documents; a reprint keeps its
// reason). Made by DocumentPrinting_Engine.sql.
public class DocumentPrintLogs
{
    public long DocumentPrintLogId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    public long MotorBikeUnitId { get; set; }

    public string ChassisNo { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    // "Sales Invoice x1, Our Mushak 6.3 x1, ..."
    public string Documents { get; set; } = string.Empty;

    public int Pages { get; set; }

    public bool IsReprint { get; set; }

    public string Reason { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public long PrintedBy { get; set; }

    public string PrintedByName { get; set; } = string.Empty;

    public DateTime PrintedDate { get; set; }
}


// Document Printing : a user's saved set (which documents, copies,
// order), "key:copies,key:copies" ('' = the standard set)
public class DocumentPrintSets
{
    public long DocumentPrintSetId { get; set; }

    public long UserProfileId { get; set; }

    public string SetText { get; set; } = string.Empty;

    public DateTime ModifiedDate { get; set; }
}
