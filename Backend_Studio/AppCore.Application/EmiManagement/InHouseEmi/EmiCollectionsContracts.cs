//===============================================================
// Namespaces
//===============================================================

using AppCore.Application.AccountsFinance.VoucherManagement;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EmiManagement.InHouseEmi;

//===============================================================
// EMI Collections (EMI Management > In-House EMI, hand-written
// page) : the instalments a customer pays on an EMI agreement.
// One collection = one agreement; the money goes to the oldest
// unpaid instalment first, interest before principal. Posted on
// save (a Receipt Voucher), never changed : cancelled with a
// reason.
//===============================================================

public class EmiCollectionLineDto
{
    public int InstalmentNo { get; set; }

    public string DueDate { get; set; } = string.Empty;

    public decimal Principal { get; set; }

    public decimal Interest { get; set; }

    public decimal Penalty { get; set; }

    // Interest rebated by an early close
    public decimal Rebate { get; set; }

    public decimal Amount { get; set; }
}

public class EmiCollectionDto
{
    public Guid PublicId { get; set; }

    // The Receipt Voucher's number
    public string CollectionNo { get; set; } = string.Empty;

    public string CollectionDate { get; set; } = string.Empty;

    public string AgreementNo { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public decimal Principal { get; set; }

    public decimal Interest { get; set; }

    public decimal Penalty { get; set; }

    public decimal Amount { get; set; }

    // Close Early : everything that was left, less the rebate
    public bool IsEarlyClose { get; set; }

    public decimal Rebate { get; set; }

    public string ReceivedIn { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;

    public bool IsCancelled { get; set; }

    public string CancelReason { get; set; } = string.Empty;

    // Instalment numbers : "1, 2"
    public string InstalmentNos { get; set; } = string.Empty;

    public List<EmiCollectionLineDto> Lines { get; set; } = new();
}

// An instalment that still waits for money
public class EmiCollectionOpenInstalmentDto
{
    public int InstalmentNo { get; set; }

    public string DueDate { get; set; } = string.Empty;

    public decimal InterestDue { get; set; }

    public decimal PrincipalDue { get; set; }

    public decimal Balance { get; set; }

    // Penalty already collected on the instalment
    public decimal PenaltyPaid { get; set; }

    // Days after the due date (0 = not late)
    public int DaysLate { get; set; }
}

// A running agreement, for the form
public class EmiCollectionAgreementDto
{
    public Guid PublicId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string AgreementDate { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string PlanName { get; set; } = string.Empty;

    // The late penalty rule of the agreement : None / Fixed /
    // Percent, its value and the grace days
    public string PenaltyType { get; set; } = string.Empty;

    public decimal PenaltyValue { get; set; }

    public int GraceDays { get; set; }

    // Close Early : % of the interest of the later months given up
    public decimal RebatePercent { get; set; }

    public decimal InstalmentAmount { get; set; }

    // All that is left to collect
    public decimal Balance { get; set; }

    // What is due up to today
    public decimal DueNow { get; set; }

    public List<EmiCollectionOpenInstalmentDto> Instalments { get; set; } = new();
}

public class EmiCollectionsPageDto
{
    // The business date (yyyy-MM-dd)
    public string Today { get; set; } = string.Empty;

    public List<EmiCollectionDto> Collections { get; set; } = new();

    public List<EmiCollectionAgreementDto> Agreements { get; set; } = new();
}

public class SaveEmiCollectionDto
{
    public Guid AgreementPublicId { get; set; }

    // yyyy-MM-dd
    public string CollectionDate { get; set; } = string.Empty;

    // What goes to the instalments (interest and principal)
    public decimal Amount { get; set; }

    // The late penalty taken with it : 0 (waived) up to the penalty
    // of the instalments the amount reaches
    public decimal Penalty { get; set; }

    public string Remarks { get; set; } = string.Empty;

    // Close Early : Amount is everything that is left, after the
    // rebate on the interest of the later months
    public bool EarlyClose { get; set; }

    // How the money came : Cash, Bank or MFS rows
    public List<ReceiptVoucherDebitDto> Debits { get; set; } = new();
}

public class CancelEmiCollectionDto
{
    public string Reason { get; set; } = string.Empty;
}

public interface IEmiCollectionsRepository
{
    Task<EmiCollectionsPageDto> GetPageAsync();

    Task<EmiCollectionDto> GetAsync(Guid publicId);

    // The Receipt Voucher number the next collection will get
    Task<string> PeekNoAsync(string date, long branchId);

    Task<EmiCollectionDto> CreateAsync(SaveEmiCollectionDto dto, long branchId, long userId);

    Task CancelAsync(Guid publicId, CancelEmiCollectionDto dto, long userId);

    // A cancelled collection leaves the list (kept in the database)
    Task DeleteAsync(Guid publicId, long userId);

    // The most recently deleted collection comes back
    Task<bool> RestoreAsync(long userId);
}
