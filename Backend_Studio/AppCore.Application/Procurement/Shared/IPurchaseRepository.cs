//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Procurement.Shared;


//===============================================================
// Purchases repository : one engine for Purchases - MB / SP / AC
//
// Draft    : Create / Update / Delete / Restore
// Approve  : Draft → Approved (Post On Approval ON : → Posted)
// Return   : Approved → Draft
// Post     : Approved → Posted (journal, stock batches, VAT
//            register, PO billed)
// Cancel   : Approved / Posted, nothing received out / returned,
//            supplier payable still covers it → Cancelled
//            (reversing journal)
//===============================================================

public interface IPurchaseRepository
{
    Task<List<PurchaseDto>> GetAllAsync(
        string pageType);

    Task<PurchaseDto?> GetByIdAsync(
        long id);

    Task<PurchaseDefaultsDto> GetDefaultsAsync(
        string pageType,
        long branchId,
        DateOnly purchaseDate);

    Task<List<PurchaseOpenOrderDto>> GetOpenOrdersAsync(
        string pageType,
        string supplierCode,
        long? keepOrderId);

    Task<List<PurchaseOrderLastTermsDto>> GetLastTermsAsync(
        string pageType,
        string supplierCode);

    // Mushak 6.3 No : once per supplier in the financial year of
    // the purchase date
    Task<PurchaseMushakCheckDto> CheckMushakAsync(
        string supplierCode,
        string mushakNo,
        long branchId,
        DateOnly purchaseDate,
        long? purchaseId);

    // Unit Desk : bike numbers already on another purchase
    Task<List<PurchaseUnitTakenDto>> CheckUnitsAsync(
        PurchaseUnitCheckDto dto);

    // MB draft : the free accessories due on the bikes on the page
    Task<List<PurchaseAccessoryLineDto>> PreviewAccessoriesAsync(
        PurchaseAccessoryPreviewDto dto);

    Task<PurchaseSavedDto> CreateAsync(
        CreatePurchaseDto dto,
        long userId);

    Task UpdateAsync(
        UpdatePurchaseDto dto,
        long userId);

    Task DeleteAsync(
        long id,
        long userId);

    Task<bool> RestoreAsync(
        string pageType,
        long userId);

    Task ApproveAsync(
        long id,
        long userId);

    Task ReturnToDraftAsync(
        long id,
        long userId);

    Task PostAsync(
        long id,
        long userId);

    Task CancelAsync(
        long id,
        CancelPurchaseDto dto,
        long userId);

    Task<bool> ExistsAsync(
        long id);


    //===========================================================
    // List page (server paging) and Public Id
    //===========================================================

    // One page of the list plus the tab counts
    Task<AppCore.Application.Common.Paging.PagedResult<PurchaseDto>> GetPagedAsync(
        string pageType,
        PurchasePageRequest request);

    // The suppliers on this page's live documents (filter options);
    // status = the list's Status filter (empty = every status)
    Task<List<PurchaseListSupplierDto>> GetListSuppliersAsync(
        string pageType,
        string? status = null);

    // The document's items in short (list hover card); null =
    // not found on this page
    Task<List<PurchaseItemSummaryDto>?> GetItemSummaryAsync(
        string pageType,
        Guid publicId);

    // Public Id -> internal id (live rows; null = not found)
    Task<long?> GetIdByPublicIdAsync(
        Guid publicId);


    //===========================================================
    // Purchase Returns of the page's type (the engine is
    // PurchaseRepositoryBase.Returns.cs; owner 2026-12-07)
    //===========================================================

    Task<PurchaseReturnSwitchesDto> GetReturnSwitchesAsync(
        long branchId);

    // Posted purchases of the branch with something left
    Task<List<PurchaseReturnSourceDto>> FindReturnPurchasesAsync(
        string? search,
        long branchId);

    // One purchase, what is left on each line (the lines of the
    // return being edited are not counted as pending)
    Task<PurchaseReturnSourceDetailDto> GetReturnPurchaseAsync(
        Guid purchasePublicId,
        Guid? exceptReturn);

    Task<List<PurchaseReturnDto>> GetReturnsAsync(
        long branchId,
        string? from,
        string? to,
        string? search);

    Task<PurchaseReturnDto?> GetReturnAsync(
        Guid publicId);

    Task<PurchaseReturnSavedDto> CreateReturnAsync(
        SavePurchaseReturnDto dto,
        long branchId,
        long userId);

    Task<PurchaseReturnSavedDto> UpdateReturnAsync(
        Guid publicId,
        SavePurchaseReturnDto dto,
        long userId);

    Task<PurchaseReturnSavedDto> ApproveReturnAsync(
        Guid publicId,
        long userId);

    Task ReturnToDraftReturnAsync(
        Guid publicId,
        long userId);

    Task<PurchaseReturnSavedDto> PostReturnAsync(
        Guid publicId,
        long userId);

    Task CancelReturnAsync(
        Guid publicId,
        CancelPurchaseReturnDto dto,
        long userId);

    Task DeleteReturnAsync(
        Guid publicId,
        long userId);
}
