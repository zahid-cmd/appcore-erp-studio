// PAGE-CLONED : Color Management -> Brand Management
//===============================================================
// Brand Management
//===============================================================

export type BrandKind =
    'MotorBike' | 'PartsAccessories';

export interface BrandManagement
{
    BrandManagementId: number;
    // The id used in links and API calls (uuid v7)
    PublicId?: string;

    BrandCode: string;

    BrandName: string;

    Remarks: string;

    // Mushak 6.3 HS code for models without one
    HsCode?: string;

    // Manufacturer (BRTA Form-17 "Maker's name"; '' = not given)
    MakerName?: string;

    // MotorBike : bikes, parts and accessories use it; it has the
    // ledgers. PartsAccessories : parts and accessories only, no
    // ledgers (2026-11-21). Fixed once saved.
    BrandKind?: BrandKind;

    Status: boolean;

    // Saved image path from the server ('' when none).
    // The image itself is uploaded / deleted separately.
    BrandImagePath?: string;

    // Supplier Profiles → SupplierCode (Supply Type Motor Bikes;
    // '' = none) and its display name
    MotorBikesSupplierCode?: string;

    MotorBikesSupplierName?: string;

    // Brand ledgers (created by the server on save)
    OfferAdjustmentLedgerCode?: string;

    OfferAdjustmentLedgerName?: string;

    EmiClaimLedgerCode?: string;

    EmiClaimLedgerName?: string;

    // Warranty Claim Receivable : a ledger picked on the brand
    // ('' = the general ledger of Posting Setup)
    WarrantyClaimLedgerCode?: string;

    WarrantyClaimLedgerName?: string;
}


//===============================================================
// Create Brand Management
//===============================================================

export interface CreateBrandManagement
{
    BrandKind?: BrandKind;

    BrandCode: string;

    BrandName: string;

    Remarks: string;

    // Mushak 6.3 HS code for models without one
    HsCode?: string;

    MakerName: string;

    Status: boolean;

    MotorBikesSupplierCode: string;

    WarrantyClaimLedgerCode: string;
}


//===============================================================
// Update Brand Management
//===============================================================

export interface UpdateBrandManagement
{
    // sent along, ignored by the server : the kind never changes
    BrandKind?: BrandKind;

    BrandManagementId: number;

    BrandCode: string;

    BrandName: string;

    Remarks: string;

    // Mushak 6.3 HS code for models without one
    HsCode?: string;

    MakerName: string;

    Status: boolean;

    MotorBikesSupplierCode: string;

    WarrantyClaimLedgerCode: string;
}


//===============================================================
// Brand Management Defaults : next code, Motor Bikes suppliers,
// brand ledger sub groups with their next codes (preview only)
//===============================================================

export interface BrandSupplierOption
{
    SupplierCode: string;

    DisplayName: string;

    IsActive: boolean;
}

export interface BrandManagementDefaults
{
    Code: string;

    MotorBikesSuppliers: BrandSupplierOption[];

    OfferAdjustmentSubGroupCode: string;

    OfferAdjustmentSubGroupName: string;

    NextOfferAdjustmentLedgerCode: string;

    EmiClaimSubGroupCode: string;

    EmiClaimSubGroupName: string;

    NextEmiClaimLedgerCode: string;

    // Why a ledger sub group cannot be used ('' = fine)
    LedgerMessage: string;

    // The ledgers a brand can take as Warranty Claim Receivable
    WarrantyClaimLedgers: BrandLedgerOption[];
}


export interface BrandLedgerOption
{
    LedgerCode: string;

    LedgerName: string;

    IsActive: boolean;
}


//===============================================================
// List page query (server-side paging)
//===============================================================

export interface BrandManagementPageQuery
{
    page:number;

    pageSize:number;

    search:string;

    // Column field ('' = the default sort)
    sort:string;

    dir:'asc' | 'desc';

    // true / false (null = all)
    status:boolean | null;

    // the tab ('' = all brands)
    brandKind?:string;
}
