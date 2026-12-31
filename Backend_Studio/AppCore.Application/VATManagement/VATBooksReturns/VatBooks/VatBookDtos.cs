//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.VATManagement.VATBooksReturns.VatBooks;

//===============================================================
// VAT books (VAT Management > VAT Books & Returns; owner
// 2027-01-01). Read only : the rows of the VAT register of a
// period, as ready text. Hand-written, NO Code Sync.
//
//   Purchase Book (Mushak 6.1) : the purchases, purchase returns
//   and opening stock that carry VAT.
//   Sales Book (Mushak 6.2) : the sales, service bills, cafe
//   sales and their returns / cancels that carry VAT.
//===============================================================

public class VatBookColumnDto
{
    public string Header { get; set; } = string.Empty;

    // left / right / center
    public string Align { get; set; } = "left";

    public string Width { get; set; } = "auto";

    // the small second line under the column of this index
    // (-1 : a column of its own)
    public int Under { get; set; } = -1;
}

public class VatBookFigureDto
{
    public string Label { get; set; } = string.Empty;

    public string Value { get; set; } = string.Empty;
}

public class VatBookOptionDto
{
    public long Id { get; set; }

    public string Name { get; set; } = string.Empty;
}

public class VatBookReportDto
{
    // yyyy-MM-dd
    public string From { get; set; } = string.Empty;

    public string To { get; set; } = string.Empty;

    // '' : every type ; MB / SP / AC / CF
    public string Type { get; set; } = string.Empty;

    public long? BranchId { get; set; }

    // a branch that is not the Corporate Office sees itself only
    public bool BranchLocked { get; set; }

    public List<VatBookOptionDto> Branches { get; set; } = new();

    public bool WithOpening { get; set; }

    // a search text was given : the dates were not applied
    public bool Searched { get; set; }

    public bool CanPrint { get; set; }

    public List<VatBookColumnDto> Columns { get; set; } = new();

    public List<List<string>> Rows { get; set; } = new();

    // the rows (by position, from 0) that take figures back : a
    // return or a cancel. Shown in red (owner 2027-01-01).
    public List<int> Minus { get; set; } = new();

    // the total line of the paper : one text per column ('' : the
    // column has no total)
    public List<string> Totals { get; set; } = new();

    // the last one is the main figure
    public List<VatBookFigureDto> Figures { get; set; } = new();
}

public interface IVatBooksRepository
{
    Task<VatBookReportDto> GetPurchaseBookAsync(string? from, string? to, string? type, long? branchId, bool withOpening, string? text, long workBranchId);

    Task<VatBookReportDto> GetSalesBookAsync(string? from, string? to, string? type, long? branchId, string? text, long workBranchId);

    // Purchase Sales Book (Mushak 6.2.1) : purchases and sales in
    // one list, with the stock balance before and after each row
    // Monthly VAT Return (Mushak 9.1) : the worksheet of a month,
    // counted from the three books and the VAT payments
    Task<VatBookReportDto> GetVatReturnAsync(string? from, string? to, long? branchId, long workBranchId);

    Task<VatBookReportDto> GetPurchaseSalesBookAsync(string? from, string? to, string? type, long? branchId, string? text, long workBranchId);
}
