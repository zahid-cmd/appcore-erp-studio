//===============================================================
// Documents Portal (hand-written page, 2026-11-22; per brand
// 2026-11-23)
//===============================================================

// uploaded / stored kinds (our 6.3 is printed, never uploaded)
export type PortalKind = 'mushak' | 'letter' | 'challan';

export interface PortalFile
{
    HasFile: boolean;
    FileName: string;
    Length: number;
    // yyyy-MM-dd
    UploadedDate: string;
}

// A motor bike brand and its current (Default) specimen letter
export interface PortalBrand
{
    BrandId: number;
    BrandCode: string;
    BrandName: string;
    // '' = no letter yet
    CurrentLetterPublicId: string;
    CurrentLetterNo: string;
    CurrentLetterFrom: string;
    // the number Add Letter gives (REVOO-SSL-003)
    NextLetterNo: string;
}

// Supplier Mushak 6.3 : one per Purchase - MB
export interface PortalMushakRow
{
    PublicId: string;
    PurchaseId: number;
    PurchaseNo: string;
    PurchaseDate: string;
    SupplierCode: string;
    SupplierName: string;
    MushakNo: string;
    MushakDate: string;
    Status: string;
    ChassisCount: number;
    // the brands of its chassis
    BrandIds: number[];
    BrandNames: string;
    File: PortalFile;
}

// Specimen letter per brand : the brand's one Default (open) serves
// its chassis; Inactive ones are history
export interface PortalLetterRow
{
    PublicId: string;
    BrandId: number;
    BrandName: string;
    // REVOO-SSL-001
    LetterNo: string;
    // yyyy-MM-dd
    EffectiveFrom: string;
    // '' = open
    EffectiveTo: string;
    // Default / Inactive
    Status: string;
    Remarks: string;
    File: PortalFile;
}

// Our Mushak 6.3 of a saved Sales Invoice - MB : always one per
// bike; a corporate sale numbers them <invoice no>/a, /b ...;
// values at MRP
export interface PortalOurMushakRow
{
    // <invoice public id>_<line id>
    OurMushakId: string;
    // (owner 2026-11-23) credit sale, the customer still owes :
    // the documents of the chassis are not printed
    Locked: boolean;
    InvoicePublicId: string;
    SalesInvoiceLineId: number;
    // 6.3 No
    MushakNo: string;
    IsCorporate: boolean;
    BikeCount: number;
    // 6.3 No = the invoice no
    InvoiceNo: string;
    InvoiceDate: string;
    Status: string;
    BrandId: number;
    BrandName: string;
    ChassisNo: string;
    EngineNo: string;
    ModelName: string;
    CustomerName: string;
    CustomerCode: string;
    Value: number;
    Vat: number;
    Total: number;
}

// A-Challan : one paid chassis (the copy belongs to the challan)
export interface PortalChallanRow
{
    PublicId: string;
    PaymentNo: string;
    ChallanNo: string;
    ChallanDate: string;
    ChassisCount: number;
    BrandId: number;
    BrandName: string;
    ChassisNo: string;
    ModelName: string;
    InvoiceNo: string;
    CustomerName: string;
    VatPayable: number;
    File: PortalFile;
}

export interface PortalChassisRow
{
    MotorBikeUnitId: number;
    BrandId: number;
    BrandName: string;
    ChassisNo: string;
    EngineNo: string;
    ModelName: string;
    InvoiceNo: string;
    InvoiceDate: string;
    CustomerName: string;
    CustomerCode: string;
    // our 6.3 : its sale line
    InvoicePublicId: string;
    SalesInvoiceLineId: number;
    // its 6.3 print id ('' = not sold)
    OurMushakId: string;
    // (owner 2026-11-23) credit sale, the customer still owes :
    // the documents of the chassis are not printed
    Locked: boolean;
    // CKD Documents Status (Yes / No), read only here
    CkdStatus: string;
    PurchasePublicId: string;
    PurchaseNo: string;
    HasMushak: boolean;
    ChallanPublicId: string;
    PaymentNo: string;
    ChallanNo: string;
    HasChallan: boolean;
    SupplierName: string;
    // Document Printing / BRTA Form-17 (2026-11-24)
    RegistrationProfileNo: string;
    RegistrationStatus: string;
    DeliveryPublicId: string;
    Form17Full: boolean;
    Form17Missing: string;
    PrintCount: number;
    LastPrinted: string;
}

export interface DocumentsPortalPage
{
    Brands: PortalBrand[];
    Mushak: PortalMushakRow[];
    Letters: PortalLetterRow[];
    OurMushak: PortalOurMushakRow[];
    Challans: PortalChallanRow[];
    Chassis: PortalChassisRow[];
    // yyyy-MM-dd (Bangladesh)
    Today: string;
    // Document Signing Authorities; the signed-in user when one
    Signers: PortalSigner[];
    DefaultSignerId: number;
}

export interface PortalSigner
{
    UserProfileId: number;
    Name: string;
    Designation: string;
}

// Our Mushak 6.3 : what the A4 print shows (values at MRP)
export interface OurMushakLine
{
    BrandName: string;
    ModelName: string;
    ColorName: string;
    ChassisNo: string;
    EngineNo: string;
    ManufactureYear: number | null;
    HsCode: string;
    Unit: string;
    Quantity: number;
    UnitValue: number;
    Value: number;
    VatRate: number;
    Vat: number;
    Total: number;
}

export interface OurMushak
{
    CompanyName: string;
    CompanyBin: string;
    CompanyAddress: string;
    BranchName: string;
    CustomerName: string;
    CustomerCode: string;
    CustomerPhone: string;
    CustomerAddress: string;
    CustomerBin: string;
    IsCorporate: boolean;
    // 6.3 No (+ /a, /b ... on a corporate sale) and its sales invoice
    MushakNo: string;
    InvoiceNo: string;
    InvoiceDate: string;
    IssueTime: string;
    Status: string;
    PaymentTerm: string;
    Lines: OurMushakLine[];
    TotalValue: number;
    TotalVat: number;
    Total: number;
    SignerName: string;
    SignerDesignation: string;
}


// One line of the page's History drawer (every tab)
export interface PortalHistory
{
    // Specimen Letters / Supplier Mushak 6.3 / A-Challans / CKD
    Area: string;
    Title: string;
    Description: string;
    UserName: string;
    DateTime: string;
}


// Document Printing : the page (the Documents Portal data + the
// user's saved set)
export interface DocumentPrintingPage
{
    Portal: DocumentsPortalPage;
    PrintSet: string;
}
