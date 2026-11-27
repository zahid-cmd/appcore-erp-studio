//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.EmiManagement.InHouseEmi;

//===============================================================
// EMI Agreement Paper (2026-11-26) : EMI Agreements > tab
// "Agreement". The paper printed on stamp papers and signed : the
// customer, the guarantor, the witnesses, the cheques taken.
//===============================================================

// One row of the tab's list
public class EmiAgreementPaperRowDto
{
    public Guid PublicId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string AgreementDate { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string GuarantorName { get; set; } = string.Empty;

    // Active / Closed / Cancelled
    public string AgreementStatus { get; set; } = string.Empty;

    // Not prepared / Prepared / Printed
    public string PaperStatus { get; set; } = string.Empty;

    public int PrintCount { get; set; }

    public int ChequeCount { get; set; }

    public int ChequesInHand { get; set; }
}

public class EmiAgreementChequeDto
{
    // Instalment / Total / Blank
    public string ChequeType { get; set; } = "Instalment";

    public string BankName { get; set; } = string.Empty;

    public string ChequeNo { get; set; } = string.Empty;

    // yyyy-MM-dd ('' = none)
    public string ChequeDate { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    // InHand / Returned / Deposited / Bounced
    public string Status { get; set; } = "InHand";

    public string StatusDate { get; set; } = string.Empty;

    public string Remarks { get; set; } = string.Empty;
}

public class EmiAgreementPaperBikeDto
{
    public string Model { get; set; } = string.Empty;

    public string Colour { get; set; } = string.Empty;

    public string ChassisNo { get; set; } = string.Empty;

    public string EngineNo { get; set; } = string.Empty;
}

public class EmiAgreementPaperInstalmentDto
{
    public int InstalmentNo { get; set; }

    public string DueDate { get; set; } = string.Empty;

    public decimal Amount { get; set; }
}

// What is typed on the form
public class EmiAgreementPaperFieldsDto
{
    public string CustomerFatherName { get; set; } = string.Empty;

    public string CustomerMotherName { get; set; } = string.Empty;

    public string CustomerNidNo { get; set; } = string.Empty;

    public string CustomerAddress { get; set; } = string.Empty;

    public string GuarantorName { get; set; } = string.Empty;

    public string GuarantorFatherName { get; set; } = string.Empty;

    public string GuarantorMotherName { get; set; } = string.Empty;

    public string GuarantorNidNo { get; set; } = string.Empty;

    public string GuarantorAddress { get; set; } = string.Empty;

    public string GuarantorPhone { get; set; } = string.Empty;

    public string GuarantorRelation { get; set; } = string.Empty;

    public string Witness1Name { get; set; } = string.Empty;

    public string Witness1Address { get; set; } = string.Empty;

    public string Witness1Phone { get; set; } = string.Empty;

    public string Witness2Name { get; set; } = string.Empty;

    public string Witness2Address { get; set; } = string.Empty;

    public string Witness2Phone { get; set; } = string.Empty;

    public string Witness3Name { get; set; } = string.Empty;

    public string Witness3Address { get; set; } = string.Empty;

    public string Witness3Phone { get; set; } = string.Empty;

    public List<EmiAgreementChequeDto> Cheques { get; set; } = new();
}

// Who signs the paper for the company, for one branch (EMI
// Configuration > Agreement Paper). Only the branches that sell
// motor bikes : a service centre or an accessories shop never
// makes an EMI agreement.
public class EmiAgreementSignatoryDto
{
    public long BranchId { get; set; }

    public string BranchName { get; set; } = string.Empty;

    // The wing of the branch, and its address (shown only)
    public string WingName { get; set; } = string.Empty;

    public string BranchAddress { get; set; } = string.Empty;

    public string SignatoryName { get; set; } = string.Empty;

    public string SignatoryTitle { get; set; } = string.Empty;

    // Bengali / English
    public string PaperLanguage { get; set; } = "Bengali";
}

// The paper of one agreement : the form and the print read this
public class EmiAgreementPaperDto
    : EmiAgreementPaperFieldsDto
{
    public Guid PublicId { get; set; }

    public string AgreementNo { get; set; } = string.Empty;

    public string AgreementDate { get; set; } = string.Empty;

    public string AgreementStatus { get; set; } = string.Empty;

    public string BranchName { get; set; } = string.Empty;

    public string BranchAddress { get; set; } = string.Empty;

    public string InvoiceNo { get; set; } = string.Empty;

    public string CustomerCode { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public string CustomerPhone { get; set; } = string.Empty;

    public string PlanName { get; set; } = string.Empty;

    // Who signs for the company : of the agreement's branch (EMI
    // Configuration > Agreement Paper)
    public string SignatoryName { get; set; } = string.Empty;

    public string SignatoryTitle { get; set; } = string.Empty;

    // The rules of the agreement (copied from the plan)
    public string InterestMethod { get; set; } = string.Empty;

    public decimal InterestRate { get; set; }

    public string PenaltyType { get; set; } = string.Empty;

    public decimal PenaltyValue { get; set; }

    public int GraceDays { get; set; }

    public decimal RebatePercent { get; set; }

    // The figures
    public decimal InvoiceTotal { get; set; }

    public decimal DownPayment { get; set; }

    public decimal FinancedAmount { get; set; }

    public int Months { get; set; }

    public decimal InstalmentAmount { get; set; }

    public decimal InterestTotal { get; set; }

    public decimal TotalPayable { get; set; }

    public string FirstDueDate { get; set; } = string.Empty;

    public string LastDueDate { get; set; } = string.Empty;

    public List<EmiAgreementPaperBikeDto> Bikes { get; set; } = new();

    public List<EmiAgreementPaperInstalmentDto> Instalments { get; set; } = new();

    // false : nothing saved yet (the fields are suggestions)
    public bool IsPrepared { get; set; }

    // Not prepared / Prepared / Printed / Signed
    public string PaperStatus { get; set; } = string.Empty;

    public int PrintCount { get; set; }

    // "Signed and received" was pressed (yyyy-MM-dd HH:mm, or "")
    public bool IsSigned { get; set; }

    public string SignedDate { get; set; } = string.Empty;

    // The Sales Invoice waits for the signed paper (EMI
    // Configuration : the paper must be signed before approval)
    public bool SignRequired { get; set; }

    // EMI Setup > EMI Configuration
    public string ChargeWord { get; set; } = string.Empty;

    // Legal / A4
    public string PaperSize { get; set; } = "Legal";

    // Bengali / English : the language the paper is printed in
    public string Language { get; set; } = "Bengali";

    public int TopBlankMm { get; set; }

    public int BottomBlankMm { get; set; }

    // 0 : no take-back clause for this EMI method
    public int MissedInstalments { get; set; }

    // Settings > General Settings > Terms & Conditions (EMI
    // Agreement) : the clauses, with their { } words
    public string ClauseSetCode { get; set; } = string.Empty;

    public List<string> Clauses { get; set; } = new();
}

public interface IEmiAgreementPapersRepository
{
    Task<List<EmiAgreementPaperRowDto>> GetListAsync();

    Task<EmiAgreementPaperDto> GetAsync(Guid agreementPublicId);

    Task SaveAsync(Guid agreementPublicId, EmiAgreementPaperFieldsDto dto, long userId);

    Task MarkPrintedAsync(Guid agreementPublicId, long userId);

    // "Signed and received" (the invoice can then be approved)
    Task MarkSignedAsync(Guid agreementPublicId, long userId);

    Task<List<EmiAgreementSignatoryDto>> GetSignatoriesAsync();

    Task SaveSignatoriesAsync(List<EmiAgreementSignatoryDto> rows, long userId);
}
