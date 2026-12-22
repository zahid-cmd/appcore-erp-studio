//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Documents Portal repository (hand-written page, 2026-11-22)
//
// kind : "mushak" (Purchase - MB public id), "letter" (specimen
// letter public id; download only). A-Challan copies go through
// IVatPaymentRepository.
//===============================================================

public interface IDocumentsPortalRepository
{
    // userId : the signed-in user (their own signer default)
    Task<DocumentsPortalPageDto> GetPageAsync(long userId);

    // PDF / JPG / PNG up to 10 MB; replaces the old file
    Task SaveFileAsync(
        string kind,
        Guid publicId,
        string fileName,
        byte[] content,
        long userId);

    // A new specimen letter of a brand : becomes that brand's Default
    // from effectiveFrom; its previous Default turns Inactive,
    // closing on that date
    Task<PortalLetterRowDto> AddLetterAsync(
        long brandId,
        string effectiveFrom,
        string remarks,
        string fileName,
        byte[] content,
        long userId);

    // Our Mushak 6.3 of one bike line (always one bike per 6.3;
    // corporate : <invoice no>/a, /b ...). signerId : a Document Signing Authority
    // (0 = the signed-in user when they are one, else the first).
    // null = not found
    Task<OurMushakDto?> GetOurMushakAsync(
        Guid invoicePublicId,
        long salesInvoiceLineId,
        long signerId,
        long userId);

    // BRTA Form-17 + owner sheet data of one bike line (null = not
    // found)
    Task<Form17Dto?> GetForm17Async(Guid invoicePublicId, long salesInvoiceLineId);

    // Document Printing
    Task<DocumentPrintingPageDto> GetPrintingPageAsync(long userId);

    Task SavePrintSetAsync(long userId, string setText);

    // throws InvalidOperationException (locked, printed before
    // without a reprint reason, nothing to print ...)
    Task AddPrintLogAsync(SaveDocumentPrintLogDto dto, long userId, string userName);

    // the printed sets, newest first (at most 500)
    Task<List<PortalHistoryDto>> GetPrintLogsAsync();

        // The page's History : every tab's actions, newest first
    // (at most 500)
    Task<List<PortalHistoryDto>> GetHistoryAsync();

    // null = no file
    Task<PortalFileContentDto?> GetFileAsync(
        string kind,
        Guid publicId);

    // Purchases - MB that have a supplier Mushak 6.3 copy :
    // purchase PublicId -> file name (the purchase list shows it)
    Task<Dictionary<Guid, string>> GetMushakCopyNamesAsync();

    // true = the purchase's 6.3 copy is in a printed document set
    // and the re-upload switch is OFF (it cannot be replaced)
    Task<bool> IsMushakCopyLockedAsync(Guid publicId);
}
