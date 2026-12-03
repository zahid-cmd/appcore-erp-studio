//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.GeneralSettings;


//===============================================================
// Terms & Conditions (Settings > General Settings, hand-written
// page). Lines carry English and Bangla text (the database is
// UTF8 : Bangla is stored as typed).
//===============================================================

public class TermsConditionListItemDto
{
    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string OperationCode { get; set; } = string.Empty;

    public string OperationName { get; set; } = string.Empty;

    public int LineCount { get; set; }

    // Lines with Bangla text
    public int BanglaCount { get; set; }

    public bool IsDefault { get; set; }

    public bool IsActive { get; set; }

    // Search help : the English lines joined
    public string LinesText { get; set; } = string.Empty;
}


public class TermsConditionLineDto
{
    public string TextEn { get; set; } = string.Empty;

    public string TextBn { get; set; } = string.Empty;

    // true = on every new document; false = optional (picked per
    // document in the form's pop-up). 2026-12-03
    public bool IsDefault { get; set; } = true;

    // Sales Invoices : '' = every sale type, else "Credit,InHouse"
    // (Cash / Credit / CardEmi / InHouse). 2026-12-03
    public string SaleTypes { get; set; } = string.Empty;
}


public class TermsConditionSetDto
{
    public long TermsConditionSetId { get; set; }

    public Guid PublicId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string OperationCode { get; set; } = string.Empty;

    public string OperationName { get; set; } = string.Empty;

    public bool IsDefault { get; set; }

    // "Bn" (default) / "En" : the language the documents print
    public string PrintLanguage { get; set; } = "Bn";

    public string Note { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public List<TermsConditionLineDto> Lines { get; set; } = new();
}


// Title is not sent : the server names a new set after its
// operation (Sales Invoice - MB 1, 2, 3 ...); the operation of a
// saved set never changes
public class SaveTermsConditionSetDto
{
    public string OperationCode { get; set; } = string.Empty;

    public bool IsDefault { get; set; }

    // "Bn" (default) / "En" : the language the documents print
    public string PrintLanguage { get; set; } = "Bn";

    public string Note { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public List<TermsConditionLineDto> Lines { get; set; } = new();
}


public class TermsOperationDto
{
    // The sale types of the operation's documents ([] = none) :
    // Cash / Credit / CardEmi / InHouse
    public List<string> SaleTypes { get; set; } = new();

    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    // Sales / Procurement : groups the drop-down
    public string Group { get; set; } = string.Empty;

    // Code of the operation's current Default set ('' = none)
    public string DefaultSetCode { get; set; } = string.Empty;

    public Guid? DefaultSetPublicId { get; set; }

    // Title the next set of this operation gets (e.g.
    // "Sales Invoice - MB 2")
    public string NextTitle { get; set; } = string.Empty;
}


public class TermsConditionDefaultsDto
{
    public string NextCode { get; set; } = string.Empty;

    public List<TermsOperationDto> Operations { get; set; } = new();
}


// The terms a document prints (2026-11-21) : its own kept copy, or
// the operation's Default set of today when it has none yet
public class DocumentTermsDto
{
    public string SetCode { get; set; } = string.Empty;

    public string SetTitle { get; set; } = string.Empty;

    // true = the document's own copy; false = today's Default
    public bool Kept { get; set; }

    // "Bn" / "En"
    public string PrintLanguage { get; set; } = "Bn";

    public List<TermsConditionLineDto> Lines { get; set; } = new();
}


// The terms chosen for one document (2026-11-21, the Terms &
// Conditions button of the document forms) : every line of the
// set in the document's own order; Removed = not printed on this
// document (it can be brought back while the document is edited)
public class DocumentTermsChoiceLineDto
{
    public string TextEn { get; set; } = string.Empty;

    public string TextBn { get; set; } = string.Empty;

    public bool Removed { get; set; }

    // true = an optional term of the set (Default OFF) : it
    // starts as removed and is brought in per document
    public bool Optional { get; set; }
}


public class DocumentTermsChoiceDto
{
    public string SetCode { get; set; } = string.Empty;

    public string SetTitle { get; set; } = string.Empty;

    // true = the document's own copy; false = today's Default
    public bool Kept { get; set; }

    // "Bn" / "En"
    public string PrintLanguage { get; set; } = "Bn";

    // false = the page switch "Print Terms & Conditions" is OFF
    public bool PrintOn { get; set; } = true;

    public List<DocumentTermsChoiceLineDto> Lines { get; set; } = new();
}


public class SaveDocumentTermsChoiceDto
{
    // The document's sale type ('' = none)
    public string SaleType { get; set; } = string.Empty;

    public List<DocumentTermsChoiceLineDto> Lines { get; set; } = new();
}
