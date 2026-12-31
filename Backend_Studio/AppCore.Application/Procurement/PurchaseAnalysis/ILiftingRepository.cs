//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.Procurement.PurchaseAnalysis;


//===============================================================
// Lifting repository (Procurement > Purchase Analysis; owner
// 2026-12-08). Hand-written, NO Code Sync. pageType : MB / SP / AC.
// Rule broken / not found : InvalidOperationException /
// KeyNotFoundException (the controller answers 400 / 404).
//===============================================================

public interface ILiftingRepository
{
    Task<LiftingSetupDto> GetSetupAsync
    (
        string pageType
    );

    // status : Running / Upcoming / Closed / '' (all) ;
    // sort : a list column ; dir : asc / desc
    Task<LiftingListDto> GetListAsync
    (
        string pageType,
        string? search,
        string? status,
        string? sort,
        string? dir,
        int page,
        int pageSize
    );

    Task<LiftingDto> GetAsync
    (
        string pageType,
        string publicId
    );

    Task<LiftingRecordAnalysisDto> GetRecordAnalysisAsync
    (
        string pageType,
        string publicId
    );

    Task<LiftingDto> CreateAsync
    (
        string pageType,
        LiftingSaveDto input,
        long userId
    );

    Task<LiftingDto> UpdateAsync
    (
        string pageType,
        string publicId,
        LiftingSaveDto input,
        long userId
    );

    Task DeleteAsync
    (
        string pageType,
        string publicId,
        long userId
    );

    // monthStart null = this month
    Task<LiftingAnalysisDto> GetAnalysisAsync
    (
        string pageType,
        DateOnly? monthStart
    );

    // the page's most recently deleted lifting comes back ;
    // none : KeyNotFoundException ; its months now belong to
    // another lifting : InvalidOperationException
    Task<LiftingRestoredDto> RestoreLastAsync
    (
        string pageType,
        long userId
    );

    // newest first
    Task<List<LiftingHistoryItemDto>> GetHistoryAsync
    (
        string pageType
    );
}
