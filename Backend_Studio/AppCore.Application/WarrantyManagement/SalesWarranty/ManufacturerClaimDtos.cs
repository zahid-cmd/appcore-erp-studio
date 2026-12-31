//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.WarrantyManagement.SalesWarranty;


//===============================================================
// Manufacturer Claims (hand-written page, owner 2027-01-01; NEVER
// run Code Sync). A statement per brand : what the manufacturer
// was claimed, what it answered, and what it still owes us (parts,
// the value of the stock we gave, repair / repaint cost on its
// account, the defective parts we hold for it). Read only : the
// rows are made on Sales Warranty, Service Warranty and Warranty
// Settlement. Days are yyyy-MM-dd.
//===============================================================

public class ManufacturerClaimBrandDto
{
    public long BrandManagementId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    // The claims of the period (by claim date; a search : all dates)
    public int Claims { get; set; }

    // Pending + Emailed : no answer of the manufacturer yet
    public int Waiting { get; set; }

    // Approved + Processing + Settled
    public int Approved { get; set; }

    public int Rejected { get; set; }

    public int Cancelled { get; set; }

    //-----------------------------------------------------------
    // Due now (every date) : what the manufacturer still owes
    //-----------------------------------------------------------

    // Approved parts to be replaced that it has not sent yet
    public int PartsDue { get; set; }

    // Their value : the cost of the issue where our stock gave the
    // part, else the latest cost of the part (an estimate)
    public decimal PartsDueValue { get; set; }

    public bool PartsDueEstimated { get; set; }

    // Of them : given from our stock, not filled back yet (posted)
    public decimal StockValueDue { get; set; }

    // Repair / repaint cost borne by the manufacturer (posted)
    public decimal WorkCostClaimed { get; set; }

    // Defective parts in our custody, waiting to go back
    public int DefectiveInCustody { get; set; }

    //-----------------------------------------------------------
    // The books : the ledger of Warranty Claim Receivable
    //-----------------------------------------------------------

    public string LedgerCode { get; set; } = string.Empty;

    public string LedgerName { get; set; } = string.Empty;

    // The general ledger of Posting Setup : other brands post to it too
    public bool LedgerShared { get; set; }

    public decimal LedgerBalance { get; set; }
}


public class ManufacturerClaimRowDto
{
    public Guid PublicId { get; set; }

    public string ClaimNo { get; set; } = string.Empty;

    // Service / Sales
    public string Kind { get; set; } = string.Empty;

    public string ClaimDate { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string ModelName { get; set; } = string.Empty;

    public string ManufacturerRef { get; set; } = string.Empty;

    public string EmailDate { get; set; } = string.Empty;

    public string DecisionDate { get; set; } = string.Empty;

    public string SettledDate { get; set; } = string.Empty;

    public int PartCount { get; set; }

    public string PartsText { get; set; } = string.Empty;

    public int PartsDue { get; set; }

    public decimal PartsDueValue { get; set; }

    public decimal StockValueDue { get; set; }

    public decimal WorkCostClaimed { get; set; }

    public int DefectiveInCustody { get; set; }
}


public class ManufacturerClaimStatementDto
{
    public ManufacturerClaimBrandDto Brand { get; set; } = new();

    public List<ManufacturerClaimRowDto> Claims { get; set; } = new();
}


public interface IManufacturerClaimsRepository
{
    // One row per brand. The counts go by the claim date; a search
    // text looks in every date. The dues are always as of now.
    Task<List<ManufacturerClaimBrandDto>> GetBrandsAsync(string? from, string? to, string? find);

    // The claims of one brand : of the period, and every older one
    // the manufacturer still owes something for
    Task<ManufacturerClaimStatementDto> GetStatementAsync(long brandManagementId, string? from, string? to, string? find);
}
