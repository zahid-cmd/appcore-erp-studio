//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.WarrantyManagement.SalesWarranty;


//===============================================================
// Warranty Dashboard (hand-written page, owner 2027-01-01; NEVER
// run Code Sync). Read only. The cards are as of now; the claims
// by status and the brand summary go by the claim date of the
// period. Days are yyyy-MM-dd.
//===============================================================

public class WarrantyDashboardStatusDto
{
    public string Status { get; set; } = string.Empty;

    public int Sales { get; set; }

    public int Service { get; set; }
}


public class WarrantyDashboardClaimDto
{
    public Guid PublicId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    // Service / Sales
    public string Kind { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    // The day the claim came to this status
    public string Since { get; set; } = string.Empty;

    public int Days { get; set; }
}


public class WarrantyDashboardDto
{
    public string Today { get; set; } = string.Empty;

    //-----------------------------------------------------------
    // As of now
    //-----------------------------------------------------------

    // Pending + Emailed : no answer of the manufacturer yet
    public int Waiting { get; set; }

    public int WaitingSales { get; set; }

    // Approved, not sent to Warranty Settlement yet
    public int Approved { get; set; }

    public int ApprovedSales { get; set; }

    // On Warranty Settlement, not settled yet
    public int Processing { get; set; }

    public int ProcessingSales { get; set; }

    // Warranty Stock > Warranty Parts in Transit
    public int TransitParts { get; set; }

    public decimal TransitValue { get; set; }

    public bool TransitEstimated { get; set; }

    // Warranty Stock > Bikes With Part Missing
    public int MissingBikes { get; set; }

    public int MissingParts { get; set; }

    // Warranty Stock > Defective Parts, still in our custody
    public int DefectiveInCustody { get; set; }

    //-----------------------------------------------------------
    // Of the period (by the claim date)
    //-----------------------------------------------------------

    public List<WarrantyDashboardStatusDto> Statuses { get; set; } = new();

    public List<ManufacturerClaimBrandDto> Brands { get; set; } = new();

    // The open claims waiting the longest (every date)
    public List<WarrantyDashboardClaimDto> Attention { get; set; } = new();
}


public interface IWarrantyDashboardRepository
{
    Task<WarrantyDashboardDto> GetAsync(string? from, string? to);
}
