//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ServiceSettings;


//===============================================================
// Customized Service Checklist (owner 2026-12-11)
//
// One Labor Chart work : a checklist row of a service, and an
// option on the form (the works of the service's brand).
//===============================================================

public class CustomizedServiceChecklistItemDto
{
    public long LaborChartId { get; set; }

    public long BrandManagementId { get; set; }

    public string LaborCode { get; set; } = string.Empty;

    public string Section { get; set; } = string.Empty;

    public string OperationName { get; set; } = string.Empty;

    public int StandardMinutes { get; set; }

    public decimal ServiceCharge { get; set; }

    public bool IsActive { get; set; } = true;
}
