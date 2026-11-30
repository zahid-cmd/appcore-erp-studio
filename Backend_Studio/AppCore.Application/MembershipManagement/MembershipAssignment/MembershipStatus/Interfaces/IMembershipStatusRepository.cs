//===============================================================
// Namespace
//===============================================================

namespace AppCore.Application.MembershipManagement.MembershipAssignment;


//===============================================================
// Membership Status Repository Interface
//===============================================================

public interface IMembershipStatusRepository
{
    //===========================================================
    // Read
    //===========================================================

    Task<List<MembershipStatusDto>> GetAllAsync();

    // One list page : tab, card, search, sort on the server
    Task<AppCore.Application.Common.Paging.PagedResult<MembershipStatusDto>> GetPagedAsync(
        MembershipStatusPageRequest request);

    Task<MembershipStatusDto?> GetByIdAsync(
        long id);

    Task<MembershipStatusDefaultsDto> GetDefaultsAsync();

    // The latest posted service invoice of a chassis (2026-11-30)
    Task<MembershipStatusLastServiceDto> GetLastServiceAsync(
        string chassisNo);


    //===========================================================
    // Write
    //===========================================================

    Task<long> CreateAsync(
        CreateMembershipStatusDto dto,
        long userId);

    Task UpdateAsync(
        UpdateMembershipStatusDto dto,
        long userId);

    Task DeleteAsync(
        long id,
        long userId);

    Task<bool> RestoreAsync(
        long userId);


    //===========================================================
    // Exists
    //===========================================================

    Task<bool> ExistsAsync(
        long id);


    // Public Id -> internal id (live rows only; null = not found)
    Task<long?> GetIdByPublicIdAsync(
        Guid publicId);
}
