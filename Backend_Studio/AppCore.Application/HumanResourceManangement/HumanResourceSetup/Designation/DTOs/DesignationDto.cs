//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.HumanResourceManangement.HumanResourceSetup.Designation.DTOs;


//===============================================================
// Designation DTO
//===============================================================

public class DesignationDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long DesignationId
    {
        get;
        set;
    }

    // The id used in links and API calls (uuid v7)
    public Guid PublicId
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


    // "All Departments" when empty
    public string DepartmentName
    {
        get;
        set;
    } = string.Empty;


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


    //===========================================================
    // Soft Delete
    //===========================================================

    public bool IsDeleted
    {
        get;
        set;
    }


    public long? DeletedBy
    {
        get;
        set;
    }


    public DateTime? DeletedDate
    {
        get;
        set;
    }


    //===========================================================
    // Audit Information
    //===========================================================

    public long CreatedBy
    {
        get;
        set;
    }


    public DateTime CreatedDate
    {
        get;
        set;
    }


    public long? ModifiedBy
    {
        get;
        set;
    }


    public DateTime? ModifiedDate
    {
        get;
        set;
    }
}