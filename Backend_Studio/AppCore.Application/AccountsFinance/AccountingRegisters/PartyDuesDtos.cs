//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.AccountingRegisters;


//===============================================================
// Party dues reports (Accounts & Finance > Accounting Registers;
// owner 2026-12-09, hand-written pages : NO Code Sync)
//
//   receivable-against-sales   what customers owe, invoice by
//                              invoice (Motor Bikes, Spare Parts,
//                              Accessories, Service), by customer,
//                              and the In-House EMI agreements
//   accounts-payable           what the company owes for its
//                              purchases
//
// The server sends the columns and the rows as ready text; the
// page shows them. Read-only. As of today, or of a back date
// (asOn, owner 2026-12-09) : the ledger entries and the documents
// up to that day. A document cancelled later and the stage of a
// check are read as they are today.
//===============================================================

public class PartyDuesColumnDto
{
    public string Header { get; set; } = string.Empty;

    // left / right / center
    public string Align { get; set; } = "left";

    public string Width { get; set; } = "140px";

    // The small second line under the column of this index
    // (-1 : a column of its own)
    public int Under { get; set; } = -1;
}


public class PartyDuesLookupDto
{
    public long Id { get; set; }

    public string Name { get; set; } = string.Empty;
}


public class PartyDuesFigureDto
{
    public string Label { get; set; } = string.Empty;

    public string Value { get; set; } = string.Empty;
}


public class PartyDuesReportDto
{
    // The day the figures are of (today, or the back date asked)
    public string AsOn { get; set; } = string.Empty;

    // The branches the user can pick; one only (BranchLocked) when
    // the working branch is not a Corporate Office branch
    public List<PartyDuesLookupDto> Branches { get; set; } = new();

    public bool BranchLocked { get; set; }

    public long? BranchId { get; set; }

    // The types of the report (code, name) for its filter
    public List<PartyDuesFigureDto> Types { get; set; } = new();

    public List<PartyDuesColumnDto> Columns { get; set; } = new();

    // One text per column
    public List<List<string>> Rows { get; set; } = new();

    // Party views (by customer / by supplier; owner 2026-12-09) :
    // the bills of every row, in the order of Rows, one text per
    // DetailColumns column. Empty on the other views.
    public List<PartyDuesColumnDto> DetailColumns { get; set; } = new();

    public List<List<List<string>>> Details { get; set; } = new();

    // The closing row : one text per column ('' : nothing)
    public List<string> Totals { get; set; } = new();

    // The totals by type, for the strip above the list
    public List<PartyDuesFigureDto> Figures { get; set; } = new();

    public bool CanPrint { get; set; }
}


public interface IPartyDuesRepository
{
    // view : customer (the page's first tab) / invoice / emi
    // type : '' or MB / SP / AC / SV
    // workBranchId : the working branch of the user (0 : not told)
    // asOn : yyyy-MM-dd, '' : today
    Task<PartyDuesReportDto> GetReceivableAsync(string view, long? branchId, string? type, string? text, string? asOn, long workBranchId);

    // view : supplier (the page's first tab) / invoice
    Task<PartyDuesReportDto> GetPayableAsync(string view, long? branchId, string? type, string? text, string? asOn, long workBranchId);
}
