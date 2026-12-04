//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.ServiceSettings;


//===============================================================
// Create Ledgers result (Scheduled Services, owner 2026-12-04)
//
// One press gives every pending service its service code and its
// income ledger. Services that could not get them are listed with
// the reason (no sub category for the brand, no amount on the
// policy).
//===============================================================

public class CreateScheduledLedgersResultDto
{
    public int Created { get; set; }

    public List<string> Skipped { get; set; } = new();

    // The codes given (Save) or to be given (preview)
    public List<ScheduledLedgerCodeDto> Rows { get; set; } = new();
}


//===============================================================
// Configure Ledgers page : the brands picked there
//===============================================================

// One service with the codes it gets (Configure Ledgers page :
// shown before Save, owner 2026-12-05)
public class ScheduledLedgerCodeDto
{
    public Guid PublicId { get; set; }

    public string ServiceCode { get; set; } = string.Empty;

    public string IncomeLedgerCode { get; set; } = string.Empty;

    public string IncomeLedgerName { get; set; } = string.Empty;
}


public class CreateScheduledLedgersRequestDto
{
    public List<long> BrandManagementIds { get; set; } = new();
}
