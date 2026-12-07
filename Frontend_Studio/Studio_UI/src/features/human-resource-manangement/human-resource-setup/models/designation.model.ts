/* ============================================================
   Designation
============================================================ */

export interface Designation
{
    // The id used in links and API calls (uuid v7)
    PublicId?:
        string;

    DesignationId:
        number;


    DesignationCode:
        string;


    DesignationName:
        string;


    DesignationShortName:
        string;


    //===========================================================
    // Configuration
    //===========================================================

    // The department it belongs to; null / 0 = All Departments
    DepartmentId?:
        number | null;

    DepartmentName?:
        string;

    // Workshop roles (owner 2026-12-08) : the Assign Job Card boxes
    // that offer the employees of this designation
    IsServiceEngineer?:
        boolean;

    IsWorkshopSupervisor?:
        boolean;

    IsTechnician?:
        boolean;

    // the ticked workshop roles as text (Designation list only)
    WorkshopRoles?:
        string;

    Remarks:
        string;


    //===========================================================
    // Status
    //===========================================================

    IsActive:
        boolean;
}



/* ============================================================
   Create Designation
============================================================ */

export interface CreateDesignation
{
    DesignationCode:
        string;


    DesignationName:
        string;


    DesignationShortName:
        string;


    //===========================================================
    // Configuration
    //===========================================================

    // The department it belongs to; null / 0 = All Departments
    DepartmentId?:
        number | null;

    DepartmentName?:
        string;

    // Workshop roles (owner 2026-12-08) : the Assign Job Card boxes
    // that offer the employees of this designation
    IsServiceEngineer?:
        boolean;

    IsWorkshopSupervisor?:
        boolean;

    IsTechnician?:
        boolean;

    Remarks:
        string;


    //===========================================================
    // Status
    //===========================================================

    IsActive:
        boolean;
}



/* ============================================================
   Update Designation
============================================================ */

export interface UpdateDesignation
{
    DesignationId:
        number;


    DesignationCode:
        string;


    DesignationName:
        string;


    DesignationShortName:
        string;


    //===========================================================
    // Configuration
    //===========================================================

    // The department it belongs to; null / 0 = All Departments
    DepartmentId?:
        number | null;

    DepartmentName?:
        string;

    // Workshop roles (owner 2026-12-08) : the Assign Job Card boxes
    // that offer the employees of this designation
    IsServiceEngineer?:
        boolean;

    IsWorkshopSupervisor?:
        boolean;

    IsTechnician?:
        boolean;

    Remarks:
        string;


    //===========================================================
    // Status
    //===========================================================

    IsActive:
        boolean;
}



/* ============================================================
   Designation Defaults
============================================================ */

export interface DesignationDefaults
{
    Code:
        string;
}