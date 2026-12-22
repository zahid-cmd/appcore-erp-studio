//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.ServiceSettings;


//===============================================================
// Customized Service Checklist (owner 2026-12-11)
//
// MANUAL (hand-written; NO Code Sync). SQL :
// CustomizedServices_Checklist.sql
//
// One row = one Labor Chart work a Customized Service covers. The
// list prints on the job card, and a Service Campaign waives
// exactly these works.
//===============================================================

public class CustomizedServiceChecklists
{
    public long CustomizedServiceChecklistId { get; set; }

    public long CustomizedServiceId { get; set; }

    public long LaborChartId { get; set; }

    public int SortOrder { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
