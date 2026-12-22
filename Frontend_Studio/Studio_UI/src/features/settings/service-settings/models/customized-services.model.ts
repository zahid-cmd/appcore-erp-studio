/* ============================================================
   Customized Service
   (dealer level, any brand; one fixed charge)
============================================================ */

export interface CustomizedService
{
    CustomizedServiceId:
        number;
    // The id used in links and API calls (uuid v7)
    PublicId?: string;

    // OCS-001-001-00001
    ServiceCode:
        string;

    //===========================================================
    // Sub Category (locked after saving)
    //===========================================================

    ServiceSubCategoryId:
        number;

    // The motorbike brand (owner 2026-12-10) : a must, locked after
    // saving. 0 / null : a row made before that
    BrandManagementId?:
        number | null;

    BrandName?:
        string;

    SubCategoryCode?:
        string;

    SubCategoryName?:
        string;

    //===========================================================
    // Service
    //===========================================================

    // Checklist (owner 2026-12-11) : the Labor Chart works this
    // service covers; the ids are what the form edits and saves
    Checklist?:
        CustomizedServiceWork[];

    ChecklistLaborChartIds?:
        number[];

    // Built, never typed : "<Sub Category Name> - <Brand>"
    ServiceName:
        string;

    StandardMinutes:
        number;

    ServiceCharge:
        number;

    //===========================================================
    // Income Ledger
    //===========================================================

    IncomeLedgerCode:
        string;

    IncomeLedgerName:
        string;

    Remarks:
        string;

    IsActive:
        boolean;
}


/* ============================================================
   Create / Update Customized Service
============================================================ */

export interface CreateCustomizedService
{
    ServiceCode:
        string;

    ServiceSubCategoryId:
        number;

    BrandManagementId?:
        number | null;

    // Checklist : Labor Chart work ids, in order
    ChecklistLaborChartIds?:
        number[];

    ServiceName:
        string;

    StandardMinutes:
        number;

    ServiceCharge:
        number;

    IncomeLedgerCode:
        string;

    IncomeLedgerName:
        string;

    Remarks:
        string;

    IsActive:
        boolean;
}


export interface UpdateCustomizedService
extends CreateCustomizedService
{
    CustomizedServiceId:
        number;
}


/* ============================================================
   Customized Services sub category option (with the next codes)
============================================================ */

export interface CustomizedServiceSubCategoryOption
{
    ServiceSubCategoryId:
        number;

    SubCategoryCode:
        string;

    SubCategoryName:
        string;

    CategoryName:
        string;

    IsActive:
        boolean;

    ItemCreationAllowed:
        boolean;

    NextServiceCode:
        string;

    NextIncomeLedgerCode:
        string;

    // Why no service can be added under it ('' when it can)
    Message:
        string;
}


/* ============================================================
   Customized Services Defaults
============================================================ */

export interface CustomizedServicesDefaults
{
    SubCategories:
        CustomizedServiceSubCategoryOption[];

    // The motorbike brands
    Brands?:
        { BrandManagementId: number; BrandName: string }[];

    // The Labor Chart works a checklist picks from
    LaborWorks?:
        CustomizedServiceWork[];
}


/* ============================================================
   Checklist (owner 2026-12-11) : one Labor Chart work
============================================================ */

export interface CustomizedServiceWork
{
    LaborChartId:
        number;

    BrandManagementId:
        number;

    LaborCode:
        string;

    Section:
        string;

    OperationName:
        string;

    StandardMinutes:
        number;

    ServiceCharge:
        number;

    IsActive:
        boolean;
}