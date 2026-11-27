//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.ResaleExchangeShop;


//===============================================================
// Used Bikes (Resale & Exchange Shop > Used Bike Stock, hand-
// written page : NEVER run Code Sync for it; table made by
// UsedBikes_Engine.sql; owner 2026-11-26)
//
// The module's own stock : one row per used bike, kept apart from
// the regular bike stock (MotorBikeUnits).
//
//   Source  TakeBack : a bike registered in the name of the company
//                      (In-House EMI), taken back on a Sales Return
//                      - MB. SourceNo = the return, MotorBikeUnitId
//                      = the bike it was (its status is TakenBack).
//   AcquiredValue    what the bike came in at (the take-back value)
//   MakeReadyCost    spent to make it saleable
//   Cost             AcquiredValue + MakeReadyCost
//   ResalePrice      the asking price of this bike (0 = not set);
//                    the model's MRP is not used
//   Status  InStock / Sold
//===============================================================

public class UsedBikes
{
    public long UsedBikeId { get; set; }

    public Guid PublicId { get; set; } = Guid.CreateVersion7();

    // The bike record it was (null : it never was in the regular stock)
    public long? MotorBikeUnitId { get; set; }

    public long ProductId { get; set; }

    public string ProductCode { get; set; } = string.Empty;

    public string ProductName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;

    public int? ManufactureYear { get; set; }

    public long BranchId { get; set; }

    public long? WarehouseId { get; set; }

    // TakeBack
    public string Source { get; set; } = "TakeBack";

    public string SourceNo { get; set; } = string.Empty;

    public DateOnly SourceDate { get; set; }

    // Whom the bike came from
    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public decimal AcquiredValue { get; set; }

    public decimal MakeReadyCost { get; set; }

    public string MakeReadyNote { get; set; } = string.Empty;

    public decimal ResalePrice { get; set; }

    // InStock / Sold
    public string Status { get; set; } = "InStock";

    public bool IsDeleted { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}
