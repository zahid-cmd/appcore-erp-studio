//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.HumanResourceManangement.HumanResourceSetup.Designation.DTOs;


//===============================================================
// Update Designation DTO
//===============================================================

public class UpdateDesignationDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long DesignationId
    {
        get;
        set;
    }


    //===========================================================
    // Basic Information
    //===========================================================

    public string DesignationCode
    {
        get;
        set;
    } = string.Empty;


    public string DesignationName
    {
        get;
        set;
    } = string.Empty;


    public string DesignationShortName
    {
        get;
        set;
    } = string.Empty;


    // The department the designation belongs to (owner 2026-12-08);
    // empty = All Departments : every department can use it
    public long? DepartmentId
    {
        get;
        set;
    }


    // Workshop roles (owner 2026-12-08) : which boxes of Assign Job
    // Card offer the employees of this designation. The ticks
    // decide, never the name of the designation.
    public bool IsServiceEngineer
    {
        get;
        set;
    }


    public bool IsWorkshopSupervisor
    {
        get;
        set;
    }


    public bool IsTechnician
    {
        get;
        set;
    }


    //===========================================================
    // Configuration
    //===========================================================

    public string Remarks
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Status
    //===========================================================

    public bool IsActive
    {
        get;
        set;
    } = true;
}