//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Settings.GeneralSettings;


//===============================================================
// Terms & Conditions repository (hand-written page)
//===============================================================

public interface ITermsConditionsRepository
{
    Task<List<TermsConditionListItemDto>> GetListAsync();

    Task<TermsConditionSetDto> GetAsync(Guid publicId);

    Task<TermsConditionDefaultsDto> GetDefaultsAsync();

    // The operation's Default set (active), null = none : used by
    // the documents (sales invoices, quotations, bookings, POs)
    Task<TermsConditionSetDto?> GetDefaultForAsync(string operationCode);

    // A document keeps the Default set of its operation from its
    // first save on (2026-11-21). Called on every create / update :
    // a document that already has its copy keeps it. Nothing is
    // kept when the operation has no active Default set.
    // saleType : Sales Invoices only (Cash / Credit / CardEmi / InHouse)
    Task KeepForDocumentAsync(string operationCode, Guid documentPublicId, long userId, string? saleType = null);

    // What the document prints : its kept copy, else today's
    // Default set, else no lines
    Task<DocumentTermsDto> GetForDocumentAsync(string operationCode, Guid documentPublicId, string? saleType = null);

    // The Terms & Conditions button of a document form : the lines
    // to choose from. A saved document : its own copy with the
    // removed lines; a new one (null) or one without a copy :
    // today's Default set, nothing removed.
    Task<DocumentTermsChoiceDto> GetChoiceAsync(string operationCode, Guid? documentPublicId, string? saleType = null);

    // The choice made on the form (order, removed lines) becomes
    // the document's copy. Only lines of its copy (or of the
    // Default set when it has none) are taken : no new wording.
    Task SaveChoiceAsync(string operationCode, Guid documentPublicId, SaveDocumentTermsChoiceDto dto, long userId);

    Task<TermsConditionSetDto> CreateAsync(SaveTermsConditionSetDto dto, long userId);

    Task UpdateAsync(Guid publicId, SaveTermsConditionSetDto dto, long userId);

    Task DeleteAsync(Guid publicId, long userId);

    // The most recently deleted set back; false = none
    Task<bool> RestoreAsync(long userId);
}
