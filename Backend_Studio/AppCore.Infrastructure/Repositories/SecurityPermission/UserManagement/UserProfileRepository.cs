//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Common.Paging;
using AppCore.Infrastructure.Persistence.Paging;

using AppCore.Application.SecurityPermission.UserManagement;
using AppCore.Application.SecurityPermission.UserManagement.UserProfile.DTOs;

using UserProfileEntity =
    AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile;

using AppCore.Domain.Entities.SecurityPermission.UserManagement;
using AppCore.Domain.Entities.SecurityPermission.RoleManagement;

using AppCore.Infrastructure.Persistence;

using AppCore.Domain.Common;

using AppCore.Infrastructure.CodeMaster;

using AppCore.Application.Platform.CurrentUser;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.SecurityPermission.UserManagement;


//===============================================================
// User Profile Repository
//===============================================================

public class UserProfileRepository : IUserProfileRepository
{
    //===========================================================
    // Private Fields
    //===========================================================

    private readonly AppDbContext _context;

    private readonly IRoleAssignmentRepository
        _roleAssignmentRepository;

    private readonly ISpecialAssignmentRepository
        _specialAssignmentRepository;

    private readonly ICurrentUserService
        _currentUser;


    //===========================================================
    // Constructor
    //===========================================================

    public UserProfileRepository(
        AppDbContext context,

        IRoleAssignmentRepository roleAssignmentRepository,

        ISpecialAssignmentRepository specialAssignmentRepository,

        ICurrentUserService currentUser)
    {
        _currentUser =
            currentUser;

        _context =
            context;

        _roleAssignmentRepository =
            roleAssignmentRepository;

        _specialAssignmentRepository =
            specialAssignmentRepository;
    }


    //===========================================================
    // User Profile Query
    //===========================================================

    // Developer accounts : seen by developers only
    private IQueryable<UserProfileEntity> VisibleProfiles()
    {
        IQueryable<UserProfileEntity> rows =
            _context
                .Set<UserProfileEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted);

        if (!DeveloperAccess.ViewerIsDeveloper(_context, _currentUser))
        {
            IQueryable<long> developers =
                DeveloperAccess.DeveloperUserIds(_context);

            rows =
                rows.Where(x => !developers.Contains(x.UserProfileId));
        }

        return rows;
    }

    private IQueryable<UserProfileDto> UserProfileQuery()
    {
        return VisibleProfiles()
            .Select
            (
                x =>
                    new UserProfileDto
                    {
                        UserProfileId =
                            x.UserProfileId,

                        PublicId =
                            x.PublicId,

                        ProfileCode =
                            x.ProfileCode,

                        UserName =
                            x.UserName,

                        DisplayName =
                            x.DisplayName,

                        FullName =
                            x.FullName,


                        //===================================================
                        // Designation
                        //===================================================

                        DesignationId =
                            x.DesignationId,

                        DesignationName =
                            _context
                                .Set<AppCore.Domain.Entities.HumanResourceManangement.HumanResourceSetup.Designation>()
                                .Where
                                (
                                    designation =>
                                        designation.DesignationId ==
                                        x.DesignationId

                                        &&

                                        !designation.IsDeleted
                                )
                                .Select
                                (
                                    designation =>
                                        designation.DesignationName
                                )
                                .FirstOrDefault()
                            ??
                                string.Empty,


                        Email =
                            x.Email,

                        MobileNo =
                            x.MobileNo,

                        UserPhotoPath =
                            x.UserPhotoPath,


                        //===================================================
                        // User Profile Photo Data
                        //
                        // This property is intentionally empty here.
                        //
                        // The repository only reads database information.
                        // The Controller will populate the browser-ready
                        // Base64 photo data later.
                        //===================================================

                        UserPhotoData =
                            string.Empty,


                        //===================================================
                        // Role Assignment
                        //===================================================

                        HasRoleAssignment =
                            _context
                                .Set<RoleAssignment>()
                                .Any
                                (
                                    roleAssignment =>

                                        roleAssignment.UserProfileId ==
                                        x.UserProfileId

                                        &&

                                        !roleAssignment.IsDeleted
                                ),


                        RoleProfileCount =
                            (
                                from detail
                                in _context.Set<RoleAssignmentDetail>()

                                join roleAssignment
                                in _context.Set<RoleAssignment>()

                                on detail.RoleAssignmentId
                                equals roleAssignment.RoleAssignmentId

                                where

                                    roleAssignment.UserProfileId ==
                                    x.UserProfileId

                                    &&

                                    !roleAssignment.IsDeleted

                                    &&

                                    !detail.IsDeleted

                                select detail
                            )
                            .Count(),


                        PrimaryRoleName =
                            (
                                from detail
                                in _context.Set<RoleAssignmentDetail>()

                                join roleAssignment
                                in _context.Set<RoleAssignment>()

                                on detail.RoleAssignmentId
                                equals roleAssignment.RoleAssignmentId

                                join roleProfile
                                in _context.Set<RoleProfile>()

                                on detail.RoleProfileId
                                equals roleProfile.RoleProfileId

                                where

                                    roleAssignment.UserProfileId ==
                                    x.UserProfileId

                                    &&

                                    !roleAssignment.IsDeleted

                                    &&

                                    !detail.IsDeleted

                                    &&

                                    !roleProfile.IsDeleted

                                orderby
                                    detail.RoleAssignmentDetailId

                                select roleProfile.ProfileName
                            )
                            .FirstOrDefault()
                            ??
                                "Not Assigned",


                        //===================================================
                        // Status
                        //===================================================

                        IsActive =
                            x.IsActive,

                        IsDocumentSigningAuthority =
                            x.IsDocumentSigningAuthority,

                        IsDeleted =
                            x.IsDeleted,


                        //===================================================
                        // Soft Delete
                        //===================================================

                        DeletedBy =
                            x.DeletedBy,

                        DeletedDate =
                            x.DeletedDate,


                        //===================================================
                        // Audit
                        //===================================================

                        CreatedBy =
                            x.CreatedBy,

                        CreatedDate =
                            x.CreatedDate,

                        ModifiedBy =
                            x.ModifiedBy,

                        ModifiedDate =
                            x.ModifiedDate
                    }
            );
    }


    //===========================================================
    // Get All
    //===========================================================

    public async Task<List<UserProfileDto>>
        GetAllAsync()
    {
        return await UserProfileQuery()

            .OrderBy
            (
                x =>
                    x.ProfileCode
            )

            .ToListAsync();
    }


    //===========================================================
    // Get By Id
    //===========================================================

    public async Task<UserProfileDto?>
        GetByIdAsync
        (
            long id
        )
    {
        return await UserProfileQuery()

            .FirstOrDefaultAsync
            (
                x =>
                    x.UserProfileId ==
                    id
            );
    }


    //===========================================================
    // Get Next Code
    //===========================================================

    public async Task<string>
        GetNextCodeAsync()
    {
        // Client series CUP-001 ... (developers get DUP- through
        // Role Assignment)
        return await DeveloperAccess.NextCodeAsync(
            _context,
            false);
    }


    //===========================================================
    // Get Defaults
    //===========================================================

    public async Task<UserProfileDefaultsDto>
        GetDefaultsAsync()
    {
        return new UserProfileDefaultsDto
        {
            Code =
                await GetNextCodeAsync()
        };
    }


    //===========================================================
    // Create
    //===========================================================

    public async Task<long>
        CreateAsync
        (
            CreateUserProfileDto dto,

            long userId
        )
    {
        string profileCode =
            dto.ProfileCode?.Trim()
            ??
            string.Empty;


        if
        (
            string.IsNullOrWhiteSpace(profileCode)
        )
        {
            profileCode =
                await GetNextCodeAsync();
        }


        UserProfileEntity entity =
            new UserProfileEntity
            {
                ProfileCode =
                    profileCode,

                UserName =
                    dto.UserName?.Trim()
                    ??
                    string.Empty,

                DisplayName =

                    dto.DisplayName?.Trim()
                ??
                    string.Empty,

                FullName =
                    dto.FullName?.Trim()
                ??
                    string.Empty,

                DesignationId =
                    dto.DesignationId,

                Email =
                    dto.Email?.Trim()

                ??
                    string.Empty,

                MobileNo =
                    dto.MobileNo?.Trim()
                    ??
                    string.Empty,

                UserPhotoPath =
                    dto.UserPhotoPath?.Trim()
                    ??
                    string.Empty,

                IsActive =
                    dto.IsActive,

                IsDocumentSigningAuthority =
                    dto.IsDocumentSigningAuthority,

                IsDeleted =
                    false,

                CreatedBy =
                    userId,

                CreatedDate =
                    DateTime.UtcNow
            };


        _context
            .Set<UserProfileEntity>()
            .Add(
                entity
            );


        await _context.SaveChangesAsync();


        //===========================================================
        // Activity History
        //===========================================================

        _context.ActivityHistories.Add(

            new ActivityHistory
            {
                Module =
                    "Security Permission",

                EntityName =
                    "User Profile",

                EntityId =
                    entity.UserProfileId,

                ActivityType =
                    "Create",

                ActivityTitle =
                    "User Profile Created",

                ActivityDescription =
                    $"User Profile '{entity.DisplayName}' created.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        await _context.SaveChangesAsync();


        return entity.UserProfileId;
    }


    //===========================================================
    // Update
    //===========================================================

    public async Task
        UpdateAsync
        (
            UpdateUserProfileDto dto,

            long userId
        )
    {
        await DeveloperAccess.GuardAsync(
            _context,
            _currentUser,
            dto.UserProfileId);

        UserProfileEntity? entity =

            await _context
                .Set<UserProfileEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.UserProfileId ==
                        dto.UserProfileId

                        &&

                        !x.IsDeleted
                );


        if
        (
            entity ==
            null
        )
        {
            throw new KeyNotFoundException(
                "User Profile not found."
            );
        }

        entity.ProfileCode =
            dto.ProfileCode?.Trim()
            ??
            string.Empty;

        entity.UserName =
            dto.UserName?.Trim()
            ??
            string.Empty;

        entity.DisplayName =
            dto.DisplayName?.Trim()
            ??
            string.Empty;

        entity.FullName =
            dto.FullName?.Trim()
        ??
            string.Empty;

        entity.DesignationId =
            dto.DesignationId;

        entity.Email =
            dto.Email?.Trim()
        ??
            string.Empty;

        entity.MobileNo =
            dto.MobileNo?.Trim()
            ??
            string.Empty;

        entity.UserPhotoPath =
            dto.UserPhotoPath?.Trim()
            ??
            string.Empty;

        entity.IsActive =
            dto.IsActive;

        entity.IsDocumentSigningAuthority =
            dto.IsDocumentSigningAuthority;

        entity.ModifiedBy =
            userId;

        entity.ModifiedDate =
            DateTime.UtcNow;

        await _context.SaveChangesAsync();


        //===========================================================
        // Activity History
        //===========================================================

        _context.ActivityHistories.Add(

            new ActivityHistory
            {
                Module =
                    "Security Permission",

                EntityName =
                    "User Profile",

                EntityId =
                    entity.UserProfileId,

                ActivityType =
                    "Update",

                ActivityTitle =
                    "User Profile Updated",

                ActivityDescription =
                    $"User Profile '{entity.DisplayName}' updated.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Update User Profile Photo
    //===========================================================

    public async Task
        UpdatePhotoAsync
        (
            long userProfileId,

            string photoPath,

            long userId
        )
    {
        await DeveloperAccess.GuardAsync(
            _context,
            _currentUser,
            userProfileId);

        UserProfileEntity? entity =

            await _context
                .Set<UserProfileEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.UserProfileId ==
                        userProfileId

                        &&

                        !x.IsDeleted
                );


        if
        (
            entity ==
            null
        )
        {
            throw new KeyNotFoundException(
                "User Profile not found."
            );
        }


        entity.UserPhotoPath =
            photoPath?.Trim()
            ??
            string.Empty;


        entity.ModifiedBy =
            userId;


        entity.ModifiedDate =
            DateTime.UtcNow;


        await _context.SaveChangesAsync();


        //===========================================================
        // Activity History
        //===========================================================

        _context.ActivityHistories.Add(

            new ActivityHistory
            {
                Module =
                    "Security Permission",

                EntityName =
                    "User Profile",

                EntityId =
                    entity.UserProfileId,

                ActivityType =
                    "Update",

                ActivityTitle =
                    "User Profile Photo Updated",

                ActivityDescription =
                    $"User Profile photo for '{entity.DisplayName}' updated.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Clear User Profile Photo
    //===========================================================

    public async Task
        ClearPhotoAsync
        (
            long userProfileId,

            long userId
        )
    {
        await DeveloperAccess.GuardAsync(
            _context,
            _currentUser,
            userProfileId);

        UserProfileEntity? entity =

            await _context
                .Set<UserProfileEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.UserProfileId ==
                        userProfileId

                        &&

                        !x.IsDeleted
                );


        if
        (
            entity ==
            null
        )
        {
            throw new KeyNotFoundException(
                "User Profile not found."
            );
        }


        entity.UserPhotoPath =
            string.Empty;


        entity.ModifiedBy =
            userId;


        entity.ModifiedDate =
            DateTime.UtcNow;


        await _context.SaveChangesAsync();


        //===========================================================
        // Activity History
        //===========================================================

        _context.ActivityHistories.Add(

            new ActivityHistory
            {
                Module =
                    "Security Permission",

                EntityName =
                    "User Profile",

                EntityId =
                    entity.UserProfileId,

                ActivityType =
                    "Update",

                ActivityTitle =
                    "User Profile Photo Removed",

                ActivityDescription =
                    $"User Profile photo for '{entity.DisplayName}' removed.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Delete
    //===========================================================

    public async Task
        DeleteAsync
        (
            long id,

            long userId
        )
    {
        await DeveloperAccess.GuardAsync(
            _context,
            _currentUser,
            id);

        //===========================================================
        // Resolve User Profile
        //===========================================================

        UserProfileEntity? entity =

            await _context
                .Set<UserProfileEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.UserProfileId ==
                        id

                        &&

                        !x.IsDeleted
                );


        if
        (
            entity ==
            null
        )
        {
            throw new KeyNotFoundException(
                "User Profile not found."
            );
        }


        //===========================================================
        // Check Role Assignment
        //===========================================================

        bool roleAssignmentExists =

            await _roleAssignmentRepository
                .ExistsByUserProfileIdAsync(
                    id
                );


        //===========================================================
        // Check Special Assignment
        //===========================================================

        bool specialAssignmentExists =

            await _specialAssignmentRepository
                .ExistsByUserProfileIdAsync(
                    id
                );


        //===========================================================
        // Block Delete If Configured In Both
        //===========================================================

        if
        (
            roleAssignmentExists

            &&

            specialAssignmentExists
        )
        {
            throw new InvalidOperationException(
                "User Profile cannot be deleted because it is configured in both Role Assignment and Special Assignment."
            );
        }


        //===========================================================
        // Block Delete If Configured In Role Assignment
        //===========================================================

        if
        (
            roleAssignmentExists
        )
        {
            throw new InvalidOperationException(
                "User Profile cannot be deleted because it is already configured in Role Assignment."
            );
        }


        //===========================================================
        // Block Delete If Configured In Special Assignment
        //===========================================================

        if
        (
            specialAssignmentExists
        )
        {
            throw new InvalidOperationException(
                "User Profile cannot be deleted because it is already configured in Special Assignment."
            );
        }


        //===========================================================
        // Soft Delete User Profile
        //===========================================================

        entity.IsDeleted =
            true;


        entity.DeletedBy =
            userId;


        entity.DeletedDate =
            DateTime.UtcNow;


        await _context.SaveChangesAsync();


        //===========================================================
        // Activity History
        //===========================================================

        _context.ActivityHistories.Add(

            new ActivityHistory
            {
                Module =
                    "Security Permission",

                EntityName =
                    "User Profile",

                EntityId =
                    entity.UserProfileId,

                ActivityType =
                    "Delete",

                ActivityTitle =
                    "User Profile Deleted",

                ActivityDescription =
                    $"User Profile '{entity.DisplayName}' deleted.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Restore
    //===========================================================

    public async Task<bool>
        RestoreAsync
        (
            long userId
        )
    {
        UserProfileEntity? entity =

            await _context
                .Set<UserProfileEntity>()

                .Where
                (
                    x =>
                        x.IsDeleted
                )

                .OrderByDescending
                (
                    x =>
                        x.DeletedDate
                )

                .FirstOrDefaultAsync();


        if
        (
            entity ==
            null
        )
        {
            return false;
        }


        entity.IsDeleted =
            false;


        entity.DeletedBy =
            null;


        entity.DeletedDate =
            null;


        entity.ModifiedBy =
            userId;


        entity.ModifiedDate =
            DateTime.UtcNow;


        await _context.SaveChangesAsync();


        //===========================================================
        // Activity History
        //===========================================================

        _context.ActivityHistories.Add(

            new ActivityHistory
            {
                Module =
                    "Security Permission",

                EntityName =
                    "User Profile",

                EntityId =
                    entity.UserProfileId,

                ActivityType =
                    "Restore",

                ActivityTitle =
                    "User Profile Restored",

                ActivityDescription =
                    $"User Profile '{entity.DisplayName}' restored.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        await _context.SaveChangesAsync();


        return true;
    }


    //===========================================================
    // Exists
    //===========================================================

    public async Task<bool>
        ExistsAsync
        (
            long id
        )
    {
        return await VisibleProfiles()
            .AnyAsync(x => x.UserProfileId == id);
    }



    //===========================================================
    // Get Paged (list page : search, sort and page on the server)
    //===========================================================

    private static SortMap<UserProfileDto> ListSorts()
    {
        return new SortMap<UserProfileDto>("ProfileCode")
            .Add("ProfileCode", x => x.ProfileCode)
            .Add("UserName", x => x.UserName)
            .Add("DisplayName", x => x.DisplayName)
            .Add("FullName", x => x.FullName)
            .Add("PrimaryRoleName", x => x.PrimaryRoleName)
            .Add("Email", x => x.Email)
            .Add("MobileNo", x => x.MobileNo)
            .Add("IsActive", x => x.IsActive)
            .Tie(x => x.UserProfileId);
    }


    public async Task<PagedResult<UserProfileDto>>
        GetPagedAsync
        (
            UserProfilesPageRequest request
        )
    {
        IQueryable<UserProfileDto> query =
            UserProfileQuery();

        //-------------------------------------------------------
        // Search (case-insensitive "contains")
        //-------------------------------------------------------

        string search =
            request.SafeSearch;

        if
        (
            search.Length > 0
        )
        {
            string like =
                PagingQuery.LikePattern(search);

            query =
                query.Where
                (
                    x =>
                        EF.Functions.ILike(x.ProfileCode, like) ||
                        EF.Functions.ILike(x.UserName, like) ||
                        EF.Functions.ILike(x.DisplayName, like) ||
                        EF.Functions.ILike(x.FullName, like) ||
                        EF.Functions.ILike(x.PrimaryRoleName, like) ||
                        EF.Functions.ILike(x.Email, like) ||
                        EF.Functions.ILike(x.MobileNo, like)
                );
        }

        //-------------------------------------------------------
        // Summary counts (status not applied)
        //-------------------------------------------------------

        int countAll =
            await query.CountAsync();

        int countActive =
            await query.CountAsync(x => x.IsActive);

        //-------------------------------------------------------
        // Status
        //-------------------------------------------------------

        string status =
            (request.Status ?? string.Empty)
                .Trim()
                .ToLowerInvariant();

        if
        (
            status == "active"
        )
        {
            query =
                query.Where(x => x.IsActive);
        }
        else if
        (
            status == "inactive"
        )
        {
            query =
                query.Where(x => !x.IsActive);
        }

        //-------------------------------------------------------
        // Total, then the page
        //-------------------------------------------------------

        int total =
            status == "active"
                ? countActive
                : status == "inactive"
                    ? countAll - countActive
                    : countAll;

        PagingQuery.FitPage(
            request,
            total);

        List<UserProfileDto> items =
            await ListSorts()
                .Apply(query, request)
                .Page(request)
                .ToListAsync();

        return new PagedResult<UserProfileDto>
        {
            Items = items,
            TotalCount = total,
            Page = request.SafePage,
            PageSize = request.SafePageSize,
            Counts = new Dictionary<string, int>
            {
                ["Total"] = countAll,
                ["Active"] = countActive,
                ["Inactive"] = countAll - countActive
            }
        };
    }

    //===========================================================
    // Public Id -> internal id (live rows only)
    //===========================================================

    public async Task<long?>
        GetIdByPublicIdAsync
        (
            Guid publicId
        )
    {
        if
        (
            publicId == Guid.Empty
        )
        {
            return null;
        }

        return await VisibleProfiles()
            .Where(x => x.PublicId == publicId)
            .Select(x => (long?)x.UserProfileId)
            .FirstOrDefaultAsync();
    }
}
