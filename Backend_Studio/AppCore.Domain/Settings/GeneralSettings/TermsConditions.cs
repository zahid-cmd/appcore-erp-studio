//===============================================================
// Namespace
//===============================================================

namespace AppCore.Domain.Entities.Settings.GeneralSettings;


//===============================================================
// Terms & Conditions (Settings > General Settings, hand-written
// page : NEVER run Code Sync for it; tables made by
// TermsConditions_Engine.sql)
//
//   TermsConditionSets   TC-0001  numbered terms for one operation
//                                 (document type); one Default per
//                                 operation
//   TermsConditionLines           the lines : English + Bangla
//                                 (the database is UTF8)
//===============================================================

public class TermsConditionSets
{
    public long TermsConditionSetId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    // SIMB / SISP / SIAC / SQMB ... (TermsOperations in the repository)
    public string OperationCode { get; set; } = string.Empty;

    public bool IsDefault { get; set; }

    // "Bn" = the documents print the Bangla lines (English where a
    // line has no Bangla), "En" = the English lines (2026-11-21)
    public string PrintLanguage { get; set; } = "Bn";

    public string Note { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public bool IsDeleted { get; set; }

    public long? DeletedBy { get; set; }

    public DateTime? DeletedDate { get; set; }

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }

    public long? ModifiedBy { get; set; }

    public DateTime? ModifiedDate { get; set; }
}


public class TermsConditionLines
{
    public long TermsConditionLineId { get; set; }

    public long TermsConditionSetId { get; set; }

    public int LineNo { get; set; }

    public string TextEn { get; set; } = string.Empty;

    public string TextBn { get; set; } = string.Empty;

    // true = the term goes on every new document; false = an
    // optional term, brought in per document from the form's
    // pop-up (2026-12-03, TermsConditions_LineDefault.sql)
    public bool IsDefault { get; set; } = true;

    // Sales Invoices : the sale types the term is for. '' = every
    // sale type, else a list : "Credit,InHouse" (Cash / Credit /
    // CardEmi / InHouse). 2026-12-03, TermsConditions_SaleTypes.sql
    public string SaleTypes { get; set; } = string.Empty;
}


//===============================================================
// Document Terms (2026-11-21; table made by
// TermsConditions_DocumentTerms.sql)
//
// The terms a document keeps : a copy of the operation's Default
// set, taken the first time the document is saved (or updated,
// for a document made before this). The copy never changes, so a
// reprint shows the terms the customer / supplier received.
//===============================================================
public class DocumentTerms
{
    public long DocumentTermsId { get; set; }

    // SIMB / SQSP / BKAC / POMB ...
    public string OperationCode { get; set; } = string.Empty;

    // PublicId of the invoice / quotation / booking / order
    public Guid DocumentPublicId { get; set; }

    // The set the copy was taken from (TC-0001)
    public string SetCode { get; set; } = string.Empty;

    public string SetTitle { get; set; } = string.Empty;

    // "Bn" / "En" : the set's Print Language on the day of the copy
    public string PrintLanguage { get; set; } = "Bn";

    // The lines, one per row : [{"En":"...","Bn":"..."}]
    public string LinesJson { get; set; } = string.Empty;

    // Sales Invoices : the sale type the copy was taken for (Cash /
    // Credit / CardEmi / InHouse); '' = a copy made before
    // 2026-12-03, or a document without sale types
    public string SaleType { get; set; } = string.Empty;

    public long CreatedBy { get; set; }

    public DateTime CreatedDate { get; set; }
}
