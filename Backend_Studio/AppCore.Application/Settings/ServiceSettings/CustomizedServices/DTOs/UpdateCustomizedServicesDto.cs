//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ServiceSettings;


//===============================================================
// Update Customized Services DTO
//===============================================================

public class UpdateCustomizedServicesDto
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long CustomizedServiceId
    {
        get;
        set;
    }


    //===========================================================
    // Basic Information
    //===========================================================

    // Preview only : the server assigns OCS-...
    public string ServiceCode
    {
        get;
        set;
    } = string.Empty;


    public long ServiceSubCategoryId
    {
        get;
        set;
    }


    // The motorbike brand of the service (owner 2026-12-10) : a
    // must, locked after saving. The Service Name is built from the
    // sub category and the brand, never typed. null : a row made
    // before that
    public long? BrandManagementId
    {
        get;
        set;
    }


    public string ServiceName
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Rate & Time
    //===========================================================

    public int StandardMinutes
    {
        get;
        set;
    }


    public decimal ServiceCharge
    {
        get;
        set;
    }


    //===========================================================
    // Income Ledger (preview only)
    //===========================================================

    public string IncomeLedgerCode
    {
        get;
        set;
    } = string.Empty;


    public string IncomeLedgerName
    {
        get;
        set;
    } = string.Empty;


    //===========================================================
    // Status & Control
    //===========================================================

    public string Remarks
    {
        get;
        set;
    } = string.Empty;


    public bool IsActive
    {
        get;
        set;
    } = true;


    // Checklist (owner 2026-12-11) : the Labor Chart works this
    // service covers, in order. null = leave the list as it is
    public List<long>? ChecklistLaborChartIds { get; set; }
}