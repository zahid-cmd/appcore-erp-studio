//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.GeneralSettings;


//===============================================================
// Operation Guideline Edits (owner 2026-12-25)
//
// A corrected line of an Operation Guideline. The guideline text
// ships with the application (one file per module); AppCore
// corrects a line on the screen (the pencil of a block) and the
// correction is kept here until it is merged into the shipped
// text.
//
// A line is found by its module, its operation, its block and
// the English text it was SHIPPED with : a line that is later
// moved inside its block keeps its correction.
//
// MANUAL : OperationGuidelineEdits_Engine.sql. No page of its
// own : NEVER run Menu / Submenu / Code Sync for it.
//===============================================================

public class OperationGuidelineEdits
{
    public long OperationGuidelineEditId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // MOD-007, or the module's name where the page is found by name
    public string ModuleCode { get; set; } = string.Empty;

    // Empty for the module's own lines (the intro)
    public string OperationKey { get; set; } = string.Empty;

    // intro, title, summary, steps, controls, rules, switches, posts
    public string Section { get; set; } = string.Empty;

    // The English text the line was shipped with (its key)
    public string OriginalEn { get; set; } = string.Empty;

    public string En { get; set; } = string.Empty;

    public string Bn { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}
