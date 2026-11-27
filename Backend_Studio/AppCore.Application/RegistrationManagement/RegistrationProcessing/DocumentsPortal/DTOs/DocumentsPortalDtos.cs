//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Documents Portal : page data (hand-written page, 2026-11-22;
// per brand 2026-11-23)
//===============================================================

public class DocumentsPortalPageDto
{
    // Motor bike brands, each with its current specimen letter
    public List<PortalBrandDto> Brands { get; set; } = new();

    // Supplier Mushak 6.3 : one per Purchase - MB
    public List<PortalMushakRowDto> Mushak { get; set; } = new();

    public List<PortalLetterRowDto> Letters { get; set; } = new();

    // Our Mushak 6.3 : one per bike line of a saved Sales Invoice - MB
    public List<PortalOurMushakRowDto> OurMushak { get; set; } = new();

    // A-Challans : one row per paid chassis
    public List<PortalChallanRowDto> Challans { get; set; } = new();

    public List<PortalChassisRowDto> Chassis { get; set; } = new();

    // yyyy-MM-dd (Bangladesh time) : the Add Letter default date
    public string Today { get; set; } = string.Empty;

    // Who may sign our Mushak 6.3 (User Profiles : Document Signing
    // Authority); DefaultSignerId = the signed-in user when they are
    // one, else 0 (the page asks when there are several)
    public List<PortalSignerDto> Signers { get; set; } = new();

    public long DefaultSignerId { get; set; }
}


public class PortalSignerDto
{
    public long UserProfileId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Designation { get; set; } = string.Empty;
}


// A motor bike brand and its current (Default) specimen letter
public class PortalBrandDto
{
    public long BrandId { get; set; }

    public string BrandCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    // '' = no letter yet
    public string CurrentLetterPublicId { get; set; } = string.Empty;

    public string CurrentLetterNo { get; set; } = string.Empty;

    public string CurrentLetterFrom { get; set; } = string.Empty;

    // The number Add Letter will give (REVOO-SSL-003)
    public string NextLetterNo { get; set; } = string.Empty;
}


// The stored file of a row ('' name = missing)
public class PortalFileDto
{
    public bool HasFile { get; set; }

    public string FileName { get; set; } = string.Empty;

    public long Length { get; set; }

    // yyyy-MM-dd
    public string UploadedDate { get; set; } = string.Empty;
}


// One Purchase - MB and its Mushak 6.3
public class PortalMushakRowDto
{
    public Guid PublicId { get; set; }

    public long PurchaseId { get; set; }

    public string PurchaseNo { get; set; } = string.Empty;

    public string PurchaseDate { get; set; } = string.Empty;

    public string SupplierCode { get; set; } = string.Empty;

    public string SupplierName { get; set; } = string.Empty;

    public string MushakNo { get; set; } = string.Empty;

    public string MushakDate { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public int ChassisCount { get; set; }

    // The brands of its chassis (a purchase is normally one brand)
    public List<long> BrandIds { get; set; } = new();

    public string BrandNames { get; set; } = string.Empty;

    public PortalFileDto File { get; set; } = new();
}


// One specimen letter (per brand; the brand's one Default serves
// its chassis, the Inactive ones are history)
public class PortalLetterRowDto
{
    public Guid PublicId { get; set; }

    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string LetterNo { get; set; } = string.Empty;

    // yyyy-MM-dd
    public string EffectiveFrom { get; set; } = string.Empty;

    // '' = open
    public string EffectiveTo { get; set; } = string.Empty;

    // Default / Inactive
    public string Status { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public PortalFileDto File { get; set; } = new();
}


// One paid chassis on a live A-Challan (VAT Payment); the copy
// belongs to the challan, so every chassis of it shares the file
public class PortalChallanRowDto
{
    // the challan
    public Guid PublicId { get; set; }

    public string PaymentNo { get; set; } = string.Empty;

    public string ChallanNo { get; set; } = string.Empty;

    public string ChallanDate { get; set; } = string.Empty;

    public int ChassisCount { get; set; }

    // the chassis
    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    // this chassis' VAT payable
    public decimal VatPayable { get; set; }

    public PortalFileDto File { get; set; } = new();
}


// Our Mushak 6.3 of a saved Sales Invoice - MB : always one per
// bike (owner 2026-11-23); a corporate sale numbers them
// <invoice no>/a, /b ... Printed by the system (nothing uploaded).
// Values at MRP (VAT inside the MRP), never the discounted price.
public class PortalOurMushakRowDto
{
    // <invoice public id>_<line id>
    public string OurMushakId { get; set; } = string.Empty;

    // (owner 2026-11-23) Credit sale, the customer still owes :
    // the registration is locked, its documents are not printed
    public bool Locked { get; set; }

    public Guid InvoicePublicId { get; set; }

    public long SalesInvoiceLineId { get; set; }

    // the 6.3 No : the invoice no (+ /a, /b ... on a corporate sale)
    public string MushakNo { get; set; } = string.Empty;

    public bool IsCorporate { get; set; }

    // bikes on the invoice
    public int BikeCount { get; set; }

    // 6.3 No = the invoice no
    public string InvoiceNo { get; set; } = string.Empty;

    public string InvoiceDate { get; set; } = string.Empty;

    // Draft / Approved / Posted / Cancelled
    public string Status { get; set; } = string.Empty;

    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    // excl. VAT
    public decimal Value { get; set; }

    public decimal Vat { get; set; }

    public decimal Total { get; set; }
}


// One chassis and its four documents
public class PortalChassisRowDto
{
    public long MotorBikeUnitId { get; set; }

    // (owner 2026-11-23) Credit sale, the customer still owes :
    // the registration is locked, its documents are not printed
    public bool Locked { get; set; }

    // CKD Documents Status of the chassis (Yes / No), read only here
    public string CkdStatus { get; set; } = "No";

    // its model's brand (0 = unknown)
    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    // Sale (posted Sales Invoice - MB), '' when not sold
    public string InvoiceNo { get; set; } = string.Empty;

    public string InvoiceDate { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    // Mushak 6.3 : its purchase
    public string PurchasePublicId { get; set; } = string.Empty;

    public string PurchaseNo { get; set; } = string.Empty;

    public bool HasMushak { get; set; }

    // A-Challan : its live VAT payment ('' = VAT not paid yet)
    public string ChallanPublicId { get; set; } = string.Empty;

    public string PaymentNo { get; set; } = string.Empty;

    public string ChallanNo { get; set; } = string.Empty;

    public bool HasChallan { get; set; }

    // Our Mushak 6.3 : its sale ('' = not sold)
    public string InvoicePublicId { get; set; } = string.Empty;

    public long SalesInvoiceLineId { get; set; }

    // the print id of its 6.3 (the whole invoice when corporate)
    public string OurMushakId { get; set; } = string.Empty;

    // The supplier it was bought from (the letter is the brand's
    // Default one)
    public string SupplierName { get; set; } = string.Empty;

    //-----------------------------------------------------------
    // Document Printing / BRTA Form-17 (2026-11-24)
    //-----------------------------------------------------------

    // Registration File (the dealer registers) : its profile no, ''
    // when the customer registers himself
    public string RegistrationProfileNo { get; set; } = string.Empty;

    public string RegistrationStatus { get; set; } = string.Empty;

    // its Delivery Acknowledgement ('' = not delivered yet)
    public string DeliveryPublicId { get; set; } = string.Empty;

    // Form-17 / owner sheet filled in full (Registration File, or the
    // switch "Form-17 : Full Data for Customer Registration" ON);
    // false = chassis and engine / motor only
    public bool Form17Full { get; set; }

    // what the full Form-17 lacks ('' = complete)
    public string Form17Missing { get; set; } = string.Empty;

    // Document Printing : sets printed, the last one
    public int PrintCount { get; set; }

    public string LastPrinted { get; set; } = string.Empty;
}


//===============================================================
// Our Mushak 6.3 : what the A4 print needs (one bike). Values at
// MRP.
//===============================================================

public class OurMushakDto
{
    // seller
    public string CompanyName { get; set; } = string.Empty;

    public string CompanyBin { get; set; } = string.Empty;

    public string CompanyAddress { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    // buyer
    public string CustomerName { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string CustomerAddress { get; set; } = string.Empty;

    public string CustomerBin { get; set; } = string.Empty;

    public bool IsCorporate { get; set; }

    // invoice : the 6.3 No (+ /a, /b ... on a corporate sale) and
    // the sales invoice it comes from
    public string MushakNo { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string InvoiceDate { get; set; } = string.Empty;

    // hh:mm tt of the first save (Bangladesh time)
    public string IssueTime { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    // Cash / Credit / EMI
    public string PaymentTerm { get; set; } = string.Empty;

    public List<OurMushakLineDto> Lines { get; set; } = new();

    public decimal TotalValue { get; set; }

    public decimal TotalVat { get; set; }

    public decimal Total { get; set; }

    // the Document Signing Authority who signs ('' = none set)
    public string SignerName { get; set; } = string.Empty;

    public string SignerDesignation { get; set; } = string.Empty;
}


public class OurMushakLineDto
{
    public string BrandName { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ColorName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public int? ManufactureYear { get; set; }

    // the model's, else the brand's ('' = none)
    public string HsCode { get; set; } = string.Empty;

    public string Unit { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    // at MRP, excl. VAT
    public decimal UnitValue { get; set; }

    public decimal Value { get; set; }

    public decimal VatRate { get; set; }

    public decimal Vat { get; set; }

    // MRP x quantity
    public decimal Total { get; set; }
}


//===============================================================
// One stored file (download)
//===============================================================

public class PortalFileContentDto
{
    public string FileName { get; set; } = string.Empty;

    public string ContentType { get; set; } = string.Empty;

    public byte[] Content { get; set; } = Array.Empty<byte>();
}


// One line of the page's History drawer (every tab : letters,
// supplier Mushak 6.3 uploads, A-Challan copies, CKD changes)
public class PortalHistoryDto
{
    // Specimen Letters / Supplier Mushak 6.3 / A-Challans / CKD
    public string Area { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string UserName { get; set; } = string.Empty;

    // business time, "dd-MMM-yyyy hh:mm tt"
    public string DateTime { get; set; } = string.Empty;
}


//===============================================================
// BRTA Form-17 + Owner's Particulars sheet (one bike line). Full =
// false : only ChassisNo / EngineNo (and IsElectric) are filled.
//===============================================================

public class Form17Dto
{
    public bool Full { get; set; }

    // BOTH / ENGLISH / BANGLA (the two Form-17 language switches)
    public string Language { get; set; } = "BOTH";

    public bool IsRegistrationFile { get; set; }

    public string RegistrationProfileNo { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string InvoiceDate { get; set; } = string.Empty;

    public string CompanyName { get; set; } = string.Empty;

    public string CompanyAddress { get; set; } = string.Empty;

    // Section II : owner
    public string OwnerName { get; set; } = string.Empty;

    public string FatherName { get; set; } = string.Empty;

    public string MotherName { get; set; } = string.Empty;

    public string DateOfBirth { get; set; } = string.Empty;

    public string Nationality { get; set; } = string.Empty;

    public string Sex { get; set; } = string.Empty;

    public string Guardian { get; set; } = string.Empty;

    public string PresentAddress { get; set; } = string.Empty;

    public string PermanentAddress { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string NidNo { get; set; } = string.Empty;

    public string TinNo { get; set; } = string.Empty;

    public string JointOwner { get; set; } = string.Empty;

    public string OwnerType { get; set; } = string.Empty;

    public string Hire { get; set; } = string.Empty;

    public string HirePurchase { get; set; } = string.Empty;

    // Section III / IV : vehicle
    public bool IsElectric { get; set; }

    public string VehicleClass { get; set; } = string.Empty;

    public string Maker { get; set; } = string.Empty;

    public string BodyType { get; set; } = string.Empty;

    public string Country { get; set; } = string.Empty;

    public string Colour { get; set; } = string.Empty;

    public string ManufactureYear { get; set; } = string.Empty;

    public string Cylinders { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public string Fuel { get; set; } = string.Empty;

    public string HorsePower { get; set; } = string.Empty;

    public string Rpm { get; set; } = string.Empty;

    public string Kw { get; set; } = string.Empty;

    public string EngineCc { get; set; } = string.Empty;

    public string Seats { get; set; } = string.Empty;

    public string WheelBase { get; set; } = string.Empty;

    public string UnladenWeight { get; set; } = string.Empty;

    public string LadenWeight { get; set; } = string.Empty;

    public string TyreCount { get; set; } = string.Empty;

    public string TyreSize { get; set; } = string.Empty;

    public string AxleCount { get; set; } = string.Empty;

    public string Dimensions { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;
}


//===============================================================
// Document Printing : page, print log, saved set
//===============================================================

public class DocumentPrintingPageDto
{
    public DocumentsPortalPageDto Portal { get; set; } = new();

    // the signed-in user's saved set ('' = the standard set)
    public string PrintSet { get; set; } = string.Empty;
}

public class SaveDocumentPrintLogDto
{
    public long MotorBikeUnitId { get; set; }

    public string Documents { get; set; } = string.Empty;

    public int Pages { get; set; }

    public bool IsReprint { get; set; }

    public string Reason { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}

public class SaveDocumentPrintSetDto
{
    public string SetText { get; set; } = string.Empty;
}
