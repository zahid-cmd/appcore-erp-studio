//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EmiManagement.EmiClaims;

//===============================================================
// EMI Claim Sheets (hand-written page, NO Code Synchronization;
// EmiClaimSheets_Engine.sql) : the statement sent to the supplier
// of ONE brand : the EMI sales of a period with their claims.
//
// Dates travel as yyyy-MM-dd texts.
//===============================================================

// A row of the list
public class EmiClaimSheetRowDto
{
    public Guid PublicId { get; set; }

    public string SheetNo { get; set; } = string.Empty;

    public string SheetDate { get; set; } = string.Empty;

    public long BrandId { get; set; }

    public string BrandName { get; set; } = string.Empty;

    public string PeriodFrom { get; set; } = string.Empty;

    public string PeriodTo { get; set; } = string.Empty;

    public int SaleCount { get; set; }

    public decimal ClaimTotal { get; set; }

    public decimal ApprovedTotal { get; set; }

    public decimal CutTotal { get; set; }

    public decimal CollectedTotal { get; set; }

    // Close Balance : what the supplier will not pay
    public decimal WrittenOffTotal { get; set; }

    // Approved - Collected - Written Off (the claim until the
    // approval)
    public decimal Balance { get; set; }

    public string Status { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public string CutVoucherNos { get; set; } = string.Empty;

    public string CancelReason { get; set; } = string.Empty;

    public string CloseDate { get; set; } = string.Empty;

    public string CloseReason { get; set; } = string.Empty;

    public string CloseVoucherNo { get; set; } = string.Empty;
}

// A brand a sheet can be made for (it has an EMI Claim Receivable
// ledger or a reimbursement scheme)
public class EmiClaimBrandDto
{
    public long BrandId { get; set; }

    public string BrandCode { get; set; } = string.Empty;

    public string BrandName { get; set; } = string.Empty;

    public string ClaimLedgerCode { get; set; } = string.Empty;

    public string ClaimLedgerName { get; set; } = string.Empty;
}

public class EmiClaimSheetsPageDto
{
    public string Today { get; set; } = string.Empty;

    public List<EmiClaimSheetRowDto> Sheets { get; set; } = new();

    public List<EmiClaimBrandDto> Brands { get; set; } = new();
}

// One EMI row of a sales invoice : a sale that waits for a sheet
// (LineId 0) or a line of a sheet
public class EmiClaimSaleDto
{
    public long LineId { get; set; }

    // MB / SP / AC
    public string Source { get; set; } = string.Empty;

    public long PaymentId { get; set; }

    public string InvoiceNo { get; set; } = string.Empty;

    public string InvoiceDate { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string ItemText { get; set; } = string.Empty;

    public string CardName { get; set; } = string.Empty;

    public int TenureMonths { get; set; }

    public string SchemeCode { get; set; } = string.Empty;

    public decimal ClaimCharge { get; set; }

    public decimal ClaimInterest { get; set; }

    public decimal ClaimAmount { get; set; }

    public decimal ApprovedAmount { get; set; }

    public string CutReason { get; set; } = string.Empty;

    public string CutVoucherNo { get; set; } = string.Empty;
}

// A sheet with its lines (the form, the print)
public class EmiClaimSheetDto : EmiClaimSheetRowDto
{
    public string BrandCode { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public decimal ClaimCharge { get; set; }

    public decimal ClaimInterest { get; set; }

    public string ApprovalDate { get; set; } = string.Empty;

    public List<EmiClaimSaleDto> Lines { get; set; } = new();
}

public class EmiClaimSaleKeyDto
{
    public string Source { get; set; } = string.Empty;

    public long PaymentId { get; set; }
}

// Save a Draft (new or changed) : the ticked sales
public class SaveEmiClaimSheetDto
{
    public long BrandId { get; set; }

    public string SheetDate { get; set; } = string.Empty;

    public string PeriodFrom { get; set; } = string.Empty;

    public string PeriodTo { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public List<EmiClaimSaleKeyDto> Sales { get; set; } = new();
}

public class ApproveEmiClaimLineDto
{
    public long LineId { get; set; }

    public decimal ApprovedAmount { get; set; }

    public string CutReason { get; set; } = string.Empty;
}

public class ApproveEmiClaimSheetDto
{
    // The date of the supplier's approval (the Journal Voucher's)
    public string ApprovalDate { get; set; } = string.Empty;

    public List<ApproveEmiClaimLineDto> Lines { get; set; } = new();
}

public class CancelEmiClaimSheetDto
{
    public string Reason { get; set; } = string.Empty;
}

// Close Balance : the supplier will not pay the rest
public class CloseEmiClaimSheetDto
{
    // The date of the journal ('' : today)
    public string CloseDate { get; set; } = string.Empty;

    public string Reason { get; set; } = string.Empty;
}

// A line of the History drawer (EMI Claim Sheets, EMI Claim
// Collections)
public class EmiClaimHistoryDto
{
    public string Title { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string UserName { get; set; } = string.Empty;

    // 24-Nov-2026 01:55 AM
    public string DateTime { get; set; } = string.Empty;
}

public interface IEmiClaimSheetsRepository
{
    Task<List<EmiClaimHistoryDto>> GetHistoryAsync();

    Task<EmiClaimSheetsPageDto> GetPageAsync();

    // The EMI sales of the brand in the period that wait for a
    // sheet (the sheet's own lines are added when it is given)
    Task<List<EmiClaimSaleDto>> GetCandidatesAsync(long brandId, string from, string to, Guid? sheetPublicId);

    Task<EmiClaimSheetDto> GetAsync(Guid publicId);

    Task<EmiClaimSheetDto> CreateAsync(SaveEmiClaimSheetDto dto, long userId);

    Task<EmiClaimSheetDto> UpdateAsync(Guid publicId, SaveEmiClaimSheetDto dto, long userId);

    Task SubmitAsync(Guid publicId, long userId);

    Task<EmiClaimSheetDto> ApproveAsync(Guid publicId, ApproveEmiClaimSheetDto dto, long userId);

    Task CancelAsync(Guid publicId, CancelEmiClaimSheetDto dto, long userId);

    // Approved / Partly Collected -> Closed : the unpaid balance
    // goes back to the company's cost
    Task<EmiClaimSheetDto> CloseAsync(Guid publicId, CloseEmiClaimSheetDto dto, long userId);
}
