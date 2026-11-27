// PAGE-CLONED : Company -> Color Management
//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.ProductSettings;


//===============================================================
// ColorManagement
//===============================================================

public class ColorManagement
{
    //===========================================================
    // Primary Key
    //===========================================================

    public long ColorManagementId
    {
        get;
        set;
    }


    // The id used in links and API calls (uuid v7)
    public Guid PublicId { get; set; } = Guid.CreateVersion7();


    //===============================================================
    // Color Code
    //===============================================================

    public string ColorCode { get; set; } = string.Empty;

    //===============================================================
    // Color Name
    //===============================================================

    public string ColorName { get; set; } = string.Empty;

    //===============================================================
    // Two-color (2026-11-21) : a color made of two single colors,
    // e.g. Black + Blue = "Black Blue". Both empty = a single color.
    // The name is built from the two, in the order they are picked.
    // The same pair exists only once (Black Blue = Blue Black).
    //===============================================================

    public long? FirstColorId { get; set; }

    public long? SecondColorId { get; set; }

    //===============================================================
    // Shade (2026-11-22) : the exact colour of a single colour, as
    // #RRGGBB. '' = none saved (the pages guess it from the name).
    // A two-color has none : it shows the shades of its two colours.
    //===============================================================

    public string ColorHex { get; set; } = string.Empty;

    //===============================================================
    // Remarks
    //===============================================================

    public string Remarks { get; set; } = string.Empty;

    //===============================================================
    // Status
    //===============================================================

    public bool Status { get; set; }

    //===========================================================
    // Soft Delete
    //===========================================================

    public bool IsDeleted
    {
        get;
        set;
    } = false;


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