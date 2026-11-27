//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.EmiManagement.InHouseEmi;

//===============================================================
// EMI Agreement Paper (2026-11-26) : what is printed on the stamp
// papers of an In-House EMI sale and signed. One per agreement;
// no row = "Not prepared". Tables : EmiAgreementPapers_Engine.sql.
//===============================================================

public class EmiAgreementPapers
{
    public long EmiAgreementPaperId { get; set; }

    public long EmiAgreementId { get; set; }

    // The customer (Second Party), as written on the paper
    public string CustomerFatherName { get; set; } = string.Empty;

    public string CustomerMotherName { get; set; } = string.Empty;

    public string CustomerNidNo { get; set; } = string.Empty;

    public string CustomerAddress { get; set; } = string.Empty;

    // The guarantor
    public string GuarantorName { get; set; } = string.Empty;

    public string GuarantorFatherName { get; set; } = string.Empty;

    public string GuarantorMotherName { get; set; } = string.Empty;

    public string GuarantorNidNo { get; set; } = string.Empty;

    public string GuarantorAddress { get; set; } = string.Empty;

    public string GuarantorPhone { get; set; } = string.Empty;

    public string GuarantorRelation { get; set; } = string.Empty;

    // The witnesses
    public string Witness1Name { get; set; } = string.Empty;

    public string Witness1Address { get; set; } = string.Empty;

    public string Witness1Phone { get; set; } = string.Empty;

    public string Witness2Name { get; set; } = string.Empty;

    public string Witness2Address { get; set; } = string.Empty;

    public string Witness2Phone { get; set; } = string.Empty;

    public string Witness3Name { get; set; } = string.Empty;

    public string Witness3Address { get; set; } = string.Empty;

    public string Witness3Phone { get; set; } = string.Empty;

    // (no longer used : who signs for the company is kept by
    // branch, EmiAgreementSignatories)
    public string SignatoryName { get; set; } = string.Empty;

    public string SignatoryTitle { get; set; } = string.Empty;

    // Printing
    public int PrintCount { get; set; }

    public DateTime? FirstPrintedDate { get; set; }

    public DateTime? LastPrintedDate { get; set; }

    // "Signed and received" : the customer signed the paper and
    // handed over the checks (the Sales Invoice is approved /
    // posted only after it, EmiAgreementSigned_Engine.sql)
    public bool IsSigned { get; set; }

    public long? SignedBy { get; set; }

    public DateTime? SignedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

//===============================================================
// Who signs the agreement paper for the company (First Party) :
// one row for a branch (EMI Configuration > Agreement Paper).
//===============================================================

public class EmiAgreementSignatories
{
    public long BranchId { get; set; }

    public string SignatoryName { get; set; } = string.Empty;

    public string SignatoryTitle { get; set; } = string.Empty;

    // Bengali / English : the language the paper is printed in
    public string PaperLanguage { get; set; } = "Bengali";

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}

//===============================================================
// A cheque taken as security on an agreement. Its status posts
// nothing to accounts : the money of a deposited cheque is
// collected on EMI Collections.
//===============================================================

public class EmiAgreementCheques
{
    public long EmiAgreementChequeId { get; set; }

    public long EmiAgreementId { get; set; }

    public int LineNo { get; set; }

    // Instalment / Total / Blank
    public string ChequeType { get; set; } = "Instalment";

    public string BankName { get; set; } = string.Empty;

    public string ChequeNo { get; set; } = string.Empty;

    // (a blank cheque has no date and no amount)
    public DateOnly? ChequeDate { get; set; }

    public decimal Amount { get; set; }

    // InHand / Returned / Deposited / Bounced
    public string Status { get; set; } = "InHand";

    public DateOnly? StatusDate { get; set; }

    public string Remarks { get; set; } = string.Empty;
}
