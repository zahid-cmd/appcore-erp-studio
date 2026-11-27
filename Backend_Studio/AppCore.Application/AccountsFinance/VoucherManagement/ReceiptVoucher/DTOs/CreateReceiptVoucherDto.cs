//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.AccountsFinance.VoucherManagement;


//===============================================================
// Create Receipt Voucher DTO (saved as Draft)
//
// Voucher No, branch code / name, financial year, sub group /
// ledger names, party codes and totals are always resolved by
// the server.
//===============================================================

public class CreateReceiptVoucherDto
{
    // yyyy-MM-dd
    public string VoucherDate { get; set; } = string.Empty;

    // The branch the user logged in with
    public long BranchId { get; set; }

    public string Narration { get; set; } = string.Empty;

    // Receipt Mode rows (entered first)
    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();

    // Account Details rows
    public List<ReceiptVoucherCreditDto> Credits { get; set; } = new();

    // EMI rows (2026-11-22) : taken only on the Sales Invoice's own
    // receipt. Set by the server (Sales Invoice); never read from a
    // page's request.
    [System.Text.Json.Serialization.JsonIgnore]
    public bool FromSalesInvoice { get; set; }

    // The receipt of a module that owns an auto-generated ledger
    // (EMI Claim Collections : Cr the brand's EMI Claim Receivable).
    // Set by the server; never read from a page's request.
    [System.Text.Json.Serialization.JsonIgnore]
    public bool AllowAutoLedgers { get; set; }
}