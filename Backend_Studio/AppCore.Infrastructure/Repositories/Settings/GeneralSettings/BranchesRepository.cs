//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.Common.Paging;
using AppCore.Infrastructure.Persistence.Paging;

using AppCore.Application.Settings.GeneralSettings;
using AppCore.Application.Settings.GeneralSettings.Branches.DTOs;
using AppCore.Application.Platform.Tenancy;
using AppCore.Infrastructure.Platform.Tenancy;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using WingsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Wings;

using CompanyEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Company;

using WarehousesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Warehouses;

//---------------------------------------------------------------
// Ledgers linked to a Branch (by Branch Name)
//---------------------------------------------------------------

using CashAccountEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.CashAccounts;

using BankAccountEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.BankAccounts;

using AppCore.Infrastructure.Persistence;

using AppCore.Domain.Common;

using AppCore.Infrastructure.CodeMaster;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.Settings.GeneralSettings;


//===============================================================
// Branches Repository
//===============================================================

public class BranchesRepository : IBranchesRepository
{
    //===========================================================
    // Private Fields
    //===========================================================

    private readonly AppDbContext _context;

    // Tenancy : the branch limit of this client (set in the Console)
    private readonly ITenantLimits _limits;


    //===========================================================
    // Constructor
    //===========================================================

    public BranchesRepository(
        AppDbContext context,
        ITenantLimits limits)
    {
        _context =
            context;

        _limits =
            limits;
    }


    //===========================================================
    // Branch Limit (Console : Tenants.MaxBranches)
    //
    // The client makes his own branches, up to the number set on
    // his tenant in the Console. No tenant found or an empty
    // limit : no check.
    //===========================================================

    private async Task EnsureBranchLimitAsync()
    {
        string? message =
            await GetLimitMessageAsync();

        if (message is not null)
        {
            throw new InvalidOperationException(message);
        }
    }


    // null while one more branch may be added, else the message
    public async Task<string?> GetLimitMessageAsync()
    {
        int? limit =
            (await _limits.GetAsync())?.MaxBranches;

        if (limit is null)
        {
            return null;
        }

        int count =
            await _context
                .Set<BranchesEntity>()
                .AsNoTracking()
                .CountAsync(x => !x.IsDeleted);

        return count >= limit.Value
            ? $"Your subscription allows {limit.Value} branch(es) and {count} already exist. " +
              "Please contact AppCore Technologies to add more branches."
            : null;
    }


    //===========================================================
    // Branches Query
    //===========================================================

    private IQueryable<BranchesDto> BranchesQuery()
    {
        return _context
            .Set<BranchesEntity>()

            .AsNoTracking()

            .Where
            (
                x =>
                    !x.IsDeleted
            )

            .Select
            (
                x =>
                    new BranchesDto
                    {
                        BranchId =
                            x.BranchId,

                        PublicId =
                            x.PublicId,

                        CompanyId =
                            x.CompanyId,

                        WingId =
                            x.WingId,

                        WingName =
                            _context
                                .Set<WingsEntity>()
                                .Where
                                (
                                    wing =>
                                        wing.WingId ==
                                        x.WingId

                                        &&

                                        !wing.IsDeleted
                                )
                                .Select
                                (
                                    wing =>
                                        wing.WingName
                                )
                                .FirstOrDefault()
                                ??
                                string.Empty,

                        BranchCode =
                            x.BranchCode,

                        ShortName =
                            x.ShortName,

                        BranchName =
                            x.BranchName,


                        //===================================================
                        // Contact Information
                        //===================================================

                        Mobile =
                            x.Mobile,

                        Email =
                            x.Email,

                        Address =
                            x.Address,


                        //===================================================
                        // Configuration
                        //===================================================

                        Remarks =
                            x.Remarks,


                        //===================================================
                        // Status
                        //===================================================

                        IsActive =
                            x.IsActive,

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
    // List Page (server paging)
    //
    // Search : every word must match one of the list's columns
    // Counts : Total · Active · Inactive (search + filters, not
    //          the status filter)
    //===========================================================

    private SortMap<BranchesDto> ListSorts()
    {
        return new SortMap<BranchesDto>("BranchCode")
            .Add("CompanyName", x => _context.Set<CompanyEntity>().Where(c => c.CompanyId == x.CompanyId).Select(c => c.CompanyName).FirstOrDefault())
            .Add("WingName", x => x.WingName)
            .Add("BranchCode", x => x.BranchCode)
            .Add("BranchName", x => x.BranchName)
            .Add("ShortName", x => x.ShortName)
            .Add("Mobile", x => x.Mobile)
            .Add("Email", x => x.Email)
            .Add("IsActive", x => x.IsActive)
            .Tie(x => x.BranchId);
    }


    public async Task<PagedResult<BranchesDto>> GetPagedAsync(
        GeneralSettingsPageRequest request)
    {
        IQueryable<BranchesDto> query =
            BranchesQuery();

        foreach
        (
            string word in request.SafeSearch
                .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        )
        {
            string like =
                PagingQuery.LikePattern(word);

            query =
                query.Where(
                    x =>
                        EF.Functions.ILike(x.BranchCode ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(x.BranchName ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(x.ShortName ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(x.WingName ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(x.Mobile ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(x.Email ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(x.Address ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(x.Remarks ?? string.Empty, like)
                        ||
                        EF.Functions.ILike(_context.Set<CompanyEntity>().Where(c => c.CompanyId == x.CompanyId).Select(c => c.CompanyName).FirstOrDefault() ?? string.Empty, like));
        }

        if (request.WingId.HasValue && request.WingId.Value > 0) { long wingId = request.WingId.Value; query = query.Where(x => x.WingId == wingId); }

        // Summary counts (before the status filter)
        var statusCounts =
            await query
                .GroupBy(x => x.IsActive)
                .Select(g => new { Active = g.Key, Count = g.Count() })
                .ToListAsync();

        int activeCount =
            statusCounts.Where(x => x.Active).Sum(x => x.Count);

        int inactiveCount =
            statusCounts.Where(x => !x.Active).Sum(x => x.Count);

        string status =
            (request.Status ?? string.Empty).Trim().ToLowerInvariant();

        if (status == "active")
        {
            query = query.Where(x => x.IsActive);
        }
        else if (status == "inactive")
        {
            query = query.Where(x => !x.IsActive);
        }

        int total =
            await query.CountAsync();

        PagingQuery.FitPage(request, total);

        List<BranchesDto> items =
            await ListSorts()
                .Apply(query, request)
                .Page(request)
                .ToListAsync();

        PagedResult<BranchesDto> result = new()
        {
            Items = items,
            TotalCount = total,
            Page = request.SafePage,
            PageSize = request.SafePageSize
        };

        result.Counts["Total"] = activeCount + inactiveCount;
        result.Counts["Active"] = activeCount;
        result.Counts["Inactive"] = inactiveCount;

        return result;
    }



    //===========================================================
    // Get All
    //===========================================================

    public async Task<List<BranchesDto>>
        GetAllAsync()
    {
        return await BranchesQuery()

            .OrderBy
            (
                x =>
                    x.BranchCode
            )

            .ToListAsync();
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

        return await _context
            .Set<BranchesEntity>()
            .AsNoTracking()
            .Where(x => !x.IsDeleted && x.PublicId == publicId)
            .Select(x => (long?)x.BranchId)
            .FirstOrDefaultAsync();
    }


    //===========================================================
    // Get By Id
    //===========================================================

    public async Task<BranchesDto?>
        GetByIdAsync
        (
            long id
        )
    {
        return await BranchesQuery()

            .FirstOrDefaultAsync
            (
                x =>
                    x.BranchId ==
                    id
            );
    }


    //===========================================================
    // Get Next Code
    //===========================================================

    public async Task<string>
        GetNextCodeAsync
        (
            long wingId
        )
    {
        //===========================================================
        // Resolve Wing
        //===========================================================

        WingsEntity? wing =

            await _context
                .Set<WingsEntity>()

                .AsNoTracking()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.WingId ==
                        wingId

                        &&

                        !x.IsDeleted
                );


        if
        (
            wing ==
            null
        )
        {
            throw new KeyNotFoundException(
                "Wing not found."
            );
        }


        //===========================================================
        // Resolve Company
        //===========================================================

        CompanyEntity? company =

            await _context
                .Set<CompanyEntity>()

                .AsNoTracking()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.CompanyId ==
                        wing.CompanyId

                        &&

                        !x.IsDeleted
                );


        if
        (
            company ==
            null
        )
        {
            throw new KeyNotFoundException(
                "Company not found."
            );
        }


        //===========================================================
        // Resolve Company Sequence
        //===========================================================

        string companyCode =
            company.CompanyCode?.Trim()
            ??
            string.Empty;


        string companySequence =
            companyCode
                .Replace(
                    "CMP-",
                    "",
                    StringComparison.OrdinalIgnoreCase);


        if
        (
            !int.TryParse
            (
                companySequence,
                out int companySequenceNo
            )
        )
        {
            throw new InvalidOperationException(
                "Invalid company code."
            );
        }


        //===========================================================
        // Resolve Wing Sequence
        //===========================================================

        string wingCode =
            wing.WingCode?.Trim()
            ??
            string.Empty;


        string wingSequence =
            wingCode
                .Replace(
                    "WNG-",
                    "",
                    StringComparison.OrdinalIgnoreCase);


        string[] wingParts =
            wingSequence.Split('-');


        if
        (
            wingParts.Length != 2

            ||

            !int.TryParse(
                wingParts[1],
                out int wingSequenceNo)
        )
        {
            throw new InvalidOperationException(
                "Invalid wing code."
            );
        }


        //===========================================================
        // Get Existing Branch Codes
        //===========================================================

        List<string> existingCodes =
            await _context
                .Set<BranchesEntity>()

                .AsNoTracking()

                .Where
                (
                    x =>

                        x.WingId ==
                        wingId

                        &&

                        !x.IsDeleted
                )

                .Select
                (
                    x =>
                        x.BranchCode
                )

                .ToListAsync();


        //===========================================================
        // Resolve Next Branch Sequence
        //===========================================================

        int nextBranchSequenceNo =
            1;


        while
        (
            existingCodes.Any
            (
                x =>
                    string.Equals
                    (
                        x,

                        CodeGenerator.GenerateBranchCode(
                            companySequenceNo,
                            wingSequenceNo,
                            nextBranchSequenceNo),

                        StringComparison.OrdinalIgnoreCase
                    )
            )
        )
        {
            nextBranchSequenceNo++;
        }


        //===========================================================
        // Generate Branch Code
        //===========================================================

        return CodeGenerator.GenerateBranchCode(
            companySequenceNo,
            wingSequenceNo,
            nextBranchSequenceNo);
    }


    //===========================================================
    // Get Defaults
    //===========================================================

    public async Task<BranchesDefaultsDto>
        GetDefaultsAsync
        (
            long wingId
        )
    {
        return new BranchesDefaultsDto
        {
            Code =
                await GetNextCodeAsync(
                    wingId)
        };
    }


    //===========================================================
    // Create
    //===========================================================

    public async Task<long>
        CreateAsync
        (
            CreateBranchesDto dto,

            long userId
        )
    {
        // one at a time, so two saves cannot both pass the limit
        await using LimitLock limitLock =
            await LimitLock.TakeAsync(_context, LimitLock.Branches);

        await EnsureBranchLimitAsync();


        //===========================================================
        // Resolve Company
        //===========================================================

        CompanyEntity? company =

            await _context
                .Set<CompanyEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.CompanyId ==
                        dto.CompanyId

                        &&

                        !x.IsDeleted
                );


        if
        (
            company ==
            null
        )
        {
            throw new KeyNotFoundException(
                "Company not found."
            );
        }


        //===========================================================
        // Resolve Wing
        //===========================================================

        WingsEntity? wing =

            await _context
                .Set<WingsEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.WingId ==
                        dto.WingId

                        &&

                        x.CompanyId ==
                        dto.CompanyId

                        &&

                        !x.IsDeleted
                );


        if
        (
            wing ==
            null
        )
        {
            throw new KeyNotFoundException(
                "Wing not found."
            );
        }


        //===========================================================
        // Resolve Branch Code
        //===========================================================

        string branchCode =
            dto.BranchCode?.Trim()
            ??
            string.Empty;


        if
        (
            string.IsNullOrWhiteSpace(branchCode)
        )
        {
            branchCode =
                await GetNextCodeAsync(
                    dto.WingId);
        }


        //===========================================================
        // Begin Transaction
        //===========================================================

        await using var transaction =
            await _context.Database.BeginTransactionAsync();


        try
        {
            //=======================================================
            // Create Branch
            //=======================================================

            BranchesEntity entity =
                new BranchesEntity
                {
                    CompanyId =
                        dto.CompanyId,

                    WingId =
                        dto.WingId,

                    BranchCode =
                        branchCode,

                    ShortName =
                        dto.ShortName?.Trim()
                        ??
                        string.Empty,

                    BranchName =
                        dto.BranchName?.Trim()
                        ??
                        string.Empty,


                    //===================================================
                    // Contact Information
                    //===================================================

                    Mobile =
                        dto.Mobile?.Trim()
                        ??
                        string.Empty,

                    Email =
                        dto.Email?.Trim()
                        ??
                        string.Empty,

                    Address =
                        dto.Address?.Trim()
                        ??
                        string.Empty,


                    //===================================================
                    // Configuration
                    //===================================================

                    Remarks =
                        dto.Remarks?.Trim()
                        ??
                        string.Empty,


                    //===================================================
                    // Status
                    //===================================================

                    IsActive =
                        dto.IsActive,

                    IsDeleted =
                        false,

                    CreatedBy =
                        userId,

                    CreatedDate =
                        DateTime.UtcNow
                };


            _context
                .Set<BranchesEntity>()
                .Add(
                    entity
                );


            await _context.SaveChangesAsync();


            //=======================================================
            // Resolve Warehouse Code
            //=======================================================

            string companyCode =
                company.CompanyCode?.Trim()
                ??
                string.Empty;


            string companySequence =
                companyCode
                    .Replace(
                        "CMP-",
                        "",
                        StringComparison.OrdinalIgnoreCase);


            if
            (
                !int.TryParse
                (
                    companySequence,
                    out int companySequenceNo
                )
            )
            {
                throw new InvalidOperationException(
                    "Invalid company code."
                );
            }


            string wingCode =
                wing.WingCode?.Trim()
                ??
                string.Empty;


            string wingSequence =
                wingCode
                    .Replace(
                        "WNG-",
                        "",
                        StringComparison.OrdinalIgnoreCase);


            string[] wingParts =
                wingSequence.Split('-');


            if
            (
                wingParts.Length != 2

                ||

                !int.TryParse(
                    wingParts[1],
                    out int wingSequenceNo)
            )
            {
                throw new InvalidOperationException(
                    "Invalid wing code."
                );
            }


            //=======================================================
            // Create First Warehouse Automatically
            //
            // Not for a Corporate Office branch (wing 00, owner
            // 2026-12-02) : it holds no stock, so no warehouse
            //=======================================================

            WarehousesEntity? warehouse =
                null;

            if (wingSequenceNo != 0)
            {

            string warehouseCode =
                CodeGenerator.GenerateWarehouseCode(
                    companySequenceNo,
                    wingSequenceNo,
                    GetBranchSequence(
                        branchCode),
                    1);


            string warehouseDisplayName =
                $"{entity.ShortName} Warehouse";


            warehouse =
                new WarehousesEntity
                {
                    CompanyId =
                        entity.CompanyId,

                    WingId =
                        entity.WingId,

                    BranchId =
                        entity.BranchId,

                    WarehouseCode =
                        warehouseCode,

                    WarehouseName =
                        warehouseDisplayName,

                    DisplayName =
                        warehouseDisplayName,

                    Mobile =
                        string.Empty,

                    Email =
                        string.Empty,

                    Address =
                        string.Empty,

                    IsBranchGenerated =
                        true,

                    IsDefault =
                        true,

                    Remarks =
                        string.Empty,

                    IsActive =
                        true,

                    IsDeleted =
                        false,

                    CreatedBy =
                        userId,

                    CreatedDate =
                        DateTime.UtcNow
                };


            _context
                .Set<WarehousesEntity>()
                .Add(
                    warehouse
                );


            await _context.SaveChangesAsync();

            }


            //=======================================================
            // Activity History - Branch
            //=======================================================

            _context.ActivityHistories.Add(

                new ActivityHistory
                {
                    Module =
                        "General Settings",

                    EntityName =
                        "Branch",

                    EntityId =
                        entity.BranchId,

                    ActivityType =
                        "Create",

                    ActivityTitle =
                        "Branch Created",

                    ActivityDescription =
                        $"Branch '{entity.BranchName}' created.",

                    PerformedBy =
                        userId,

                    PerformedByName =
                        "System",

                    PerformedDate =
                        DateTime.UtcNow
                }
            );


            //=======================================================
            // Activity History - Warehouse
            //=======================================================

            if (warehouse != null)
            _context.ActivityHistories.Add(

                new ActivityHistory
                {
                    Module =
                        "General Settings",

                    EntityName =
                        "Warehouse",

                    EntityId =
                        warehouse.WarehouseId,

                    ActivityType =
                        "Create",

                    ActivityTitle =
                        "Warehouse Created",

                    ActivityDescription =
                        $"Default warehouse '{warehouse.DisplayName}' created for branch '{entity.BranchName}'.",

                    PerformedBy =
                        userId,

                    PerformedByName =
                        "System",

                    PerformedDate =
                        DateTime.UtcNow
                }
            );


            await _context.SaveChangesAsync();


            //=======================================================
            // Commit Transaction
            //=======================================================

            await transaction.CommitAsync();


            return entity.BranchId;
        }
        catch
        {
            await transaction.RollbackAsync();

            throw;
        }
    }


    //===========================================================
    // Update
    //===========================================================

    public async Task
        UpdateAsync
        (
            UpdateBranchesDto dto,

            long userId
        )
    {
        //===========================================================
        // Resolve Branch
        //===========================================================

        BranchesEntity? entity =

            await _context
                .Set<BranchesEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.BranchId ==
                        dto.BranchId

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
                "Branch not found."
            );
        }


        //===========================================================
        // Resolve Company
        //===========================================================

        CompanyEntity? company =

            await _context
                .Set<CompanyEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.CompanyId ==
                        dto.CompanyId

                        &&

                        !x.IsDeleted
                );


        if
        (
            company ==
            null
        )
        {
            throw new KeyNotFoundException(
                "Company not found."
            );
        }


        //===========================================================
        // Resolve Wing
        //===========================================================

        WingsEntity? wing =

            await _context
                .Set<WingsEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.WingId ==
                        dto.WingId

                        &&

                        x.CompanyId ==
                        dto.CompanyId

                        &&

                        !x.IsDeleted
                );


        if
        (
            wing ==
            null
        )
        {
            throw new KeyNotFoundException(
                "Wing not found."
            );
        }


        //===========================================================
        // Update Company
        //===========================================================

        entity.CompanyId =
            dto.CompanyId;


        //===========================================================
        // Update Wing
        //===========================================================

        entity.WingId =
            dto.WingId;


        //===========================================================
        // Update Branch Information
        //===========================================================

        entity.BranchCode =
            dto.BranchCode?.Trim()
            ??
            string.Empty;


        entity.ShortName =
            dto.ShortName?.Trim()
            ??
            string.Empty;


        entity.BranchName =
            dto.BranchName?.Trim()
            ??
            string.Empty;


        //===========================================================
        // Contact Information
        //===========================================================

        entity.Mobile =
            dto.Mobile?.Trim()
            ??
            string.Empty;


        entity.Email =
            dto.Email?.Trim()
            ??
            string.Empty;


        entity.Address =
            dto.Address?.Trim()
            ??
            string.Empty;


        //===========================================================
        // Configuration
        //===========================================================

        entity.Remarks =
            dto.Remarks?.Trim()
            ??
            string.Empty;


        //===========================================================
        // Status
        //===========================================================

        entity.IsActive =
            dto.IsActive;


        entity.ModifiedBy =
            userId;


        entity.ModifiedDate =
            DateTime.UtcNow;


        await _context.SaveChangesAsync();


        //===========================================================
        // Update Branch Generated Warehouse
        //===========================================================

        WarehousesEntity? warehouse =

            await _context
                .Set<WarehousesEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.BranchId ==
                        entity.BranchId

                        &&

                        x.IsBranchGenerated

                        &&

                        !x.IsDeleted
                );


        if
        (
            warehouse !=
            null
        )
        {
            string warehouseDisplayName =
                $"{entity.ShortName} Warehouse";


            warehouse.CompanyId =
                entity.CompanyId;


            warehouse.WingId =
                entity.WingId;


            warehouse.WarehouseName =
                warehouseDisplayName;


            warehouse.DisplayName =
                warehouseDisplayName;


            warehouse.ModifiedBy =
                userId;


            warehouse.ModifiedDate =
                DateTime.UtcNow;


            await _context.SaveChangesAsync();
        }


        //===========================================================
        // Activity History
        //===========================================================

        _context.ActivityHistories.Add(

            new ActivityHistory
            {
                Module =
                    "General Settings",

                EntityName =
                    "Branch",

                EntityId =
                    entity.BranchId,

                ActivityType =
                    "Update",

                ActivityTitle =
                    "Branch Updated",

                ActivityDescription =
                    $"Branch '{entity.BranchName}' updated.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        //===========================================================
        // Warehouse Activity History
        //===========================================================

        if
        (
            warehouse !=
            null
        )
        {
            _context.ActivityHistories.Add(

                new ActivityHistory
                {
                    Module =
                        "General Settings",

                    EntityName =
                        "Warehouse",

                    EntityId =
                        warehouse.WarehouseId,

                    ActivityType =
                        "Update",

                    ActivityTitle =
                        "Branch Generated Warehouse Updated",

                    ActivityDescription =
                        $"Warehouse '{warehouse.DisplayName}' updated automatically from Branch '{entity.BranchName}'.",

                    PerformedBy =
                        userId,

                    PerformedByName =
                        "System",

                    PerformedDate =
                        DateTime.UtcNow
                }
            );
        }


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
        //===========================================================
        // Resolve Branch
        //===========================================================

        BranchesEntity? entity =

            await _context
                .Set<BranchesEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.BranchId ==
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
                "Branch not found."
            );
        }


        //===========================================================
        // Dependency Check
        //
        // A soft delete is an UPDATE, so the database foreign key
        // never fires. Block the delete here while any
        // non-deleted record still depends on this Branch.
        //
        //   Warehouses     : user-created only. The branch-generated
        //                    default warehouse is removed together
        //                    with the branch below.
        //   Cash Accounts  : linked by Branch Name (text).
        //   Bank Accounts  : linked by Branch Name (text).
        //===========================================================

        int warehouseCount =
            await _context
                .Set<WarehousesEntity>()

                .AsNoTracking()

                .CountAsync
                (
                    x =>

                        x.BranchId ==
                        id

                        &&

                        !x.IsBranchGenerated

                        &&

                        !x.IsDeleted
                );


        string branchName =
            (entity.BranchName ?? string.Empty)
                .Trim()
                .ToLower();


        int cashAccountCount =
            await _context
                .Set<CashAccountEntity>()

                .AsNoTracking()

                .CountAsync
                (
                    x =>

                        x.Branch.Trim().ToLower() ==
                        branchName

                        &&

                        !x.IsDeleted
                );


        int bankAccountCount =
            await _context
                .Set<BankAccountEntity>()

                .AsNoTracking()

                .CountAsync
                (
                    x =>

                        x.Branch.Trim().ToLower() ==
                        branchName

                        &&

                        !x.IsDeleted
                );


        //===========================================================
        // Build Blocked Message
        //===========================================================

        List<string> dependents =
            new List<string>();


        if
        (
            warehouseCount >
            0
        )
        {
            dependents.Add(
                $"{warehouseCount} warehouse(s)"
            );
        }


        if
        (
            cashAccountCount >
            0
        )
        {
            dependents.Add(
                $"{cashAccountCount} cash account(s)"
            );
        }


        if
        (
            bankAccountCount >
            0
        )
        {
            dependents.Add(
                $"{bankAccountCount} bank account(s)"
            );
        }


        if
        (
            dependents.Count >
            0
        )
        {
            throw new InvalidOperationException(
                $"Branch '{entity.BranchName}' cannot be deleted because " +
                $"{string.Join(", ", dependents)} are linked to it. " +
                "Delete those records first."
            );
        }


        //===========================================================
        // Begin Transaction
        //===========================================================

        await using var transaction =
            await _context.Database.BeginTransactionAsync();


        try
        {
            DateTime deletedDate =
                DateTime.UtcNow;


            //=======================================================
            // Soft Delete Branch
            //=======================================================

            entity.IsDeleted =
                true;


            entity.DeletedBy =
                userId;


            entity.DeletedDate =
                deletedDate;


            //=======================================================
            // Soft Delete Branch-Generated Warehouse(s)
            //=======================================================

            List<WarehousesEntity> generatedWarehouses =
                await _context
                    .Set<WarehousesEntity>()

                    .Where
                    (
                        x =>

                            x.BranchId ==
                            id

                            &&

                            x.IsBranchGenerated

                            &&

                            !x.IsDeleted
                    )

                    .ToListAsync();


            foreach
            (
                WarehousesEntity warehouse
                in generatedWarehouses
            )
            {
                warehouse.IsDeleted =
                    true;


                warehouse.DeletedBy =
                    userId;


                warehouse.DeletedDate =
                    deletedDate;
            }


            await _context.SaveChangesAsync();


            //=======================================================
            // Activity History - Branch
            //=======================================================

            _context.ActivityHistories.Add(

                new ActivityHistory
                {
                    Module =
                        "General Settings",

                    EntityName =
                        "Branch",

                    EntityId =
                        entity.BranchId,

                    ActivityType =
                        "Delete",

                    ActivityTitle =
                        "Branch Deleted",

                    ActivityDescription =
                        $"Branch '{entity.BranchName}' deleted.",

                    PerformedBy =
                        userId,

                    PerformedByName =
                        "System",

                    PerformedDate =
                        deletedDate
                }
            );


            //=======================================================
            // Activity History - Warehouse(s)
            //=======================================================

            foreach
            (
                WarehousesEntity warehouse
                in generatedWarehouses
            )
            {
                _context.ActivityHistories.Add(

                    new ActivityHistory
                    {
                        Module =
                            "General Settings",

                        EntityName =
                            "Warehouse",

                        EntityId =
                            warehouse.WarehouseId,

                        ActivityType =
                            "Delete",

                        ActivityTitle =
                            "Branch Generated Warehouse Deleted",

                        ActivityDescription =
                            $"Warehouse '{warehouse.DisplayName}' deleted automatically with Branch '{entity.BranchName}'.",

                        PerformedBy =
                            userId,

                        PerformedByName =
                            "System",

                        PerformedDate =
                            deletedDate
                    }
                );
            }


            await _context.SaveChangesAsync();


            //=======================================================
            // Commit Transaction
            //=======================================================

            await transaction.CommitAsync();
        }
        catch
        {
            await transaction.RollbackAsync();

            throw;
        }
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
        BranchesEntity? entity =

            await _context
                .Set<BranchesEntity>()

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


        // one at a time, so two saves cannot both pass the limit
        await using LimitLock limitLock =
            await LimitLock.TakeAsync(_context, LimitLock.Branches);

        await EnsureBranchLimitAsync();


        //===========================================================
        // Begin Transaction
        //===========================================================

        await using var transaction =
            await _context.Database.BeginTransactionAsync();


        try
        {
            DateTime restoredDate =
                DateTime.UtcNow;


            //=======================================================
            // Restore Branch-Generated Warehouse(s)
            //
            // Only the warehouses that were deleted together with
            // this branch (same DeletedDate) are restored.
            //=======================================================

            List<WarehousesEntity> generatedWarehouses =
                await _context
                    .Set<WarehousesEntity>()

                    .Where
                    (
                        x =>

                            x.BranchId ==
                            entity.BranchId

                            &&

                            x.IsBranchGenerated

                            &&

                            x.IsDeleted

                            &&

                            x.DeletedDate ==
                            entity.DeletedDate
                    )

                    .ToListAsync();


            foreach
            (
                WarehousesEntity warehouse
                in generatedWarehouses
            )
            {
                warehouse.IsDeleted =
                    false;


                warehouse.DeletedBy =
                    null;


                warehouse.DeletedDate =
                    null;


                warehouse.ModifiedBy =
                    userId;


                warehouse.ModifiedDate =
                    restoredDate;
            }


            //=======================================================
            // Restore Branch
            //=======================================================

            entity.IsDeleted =
                false;


            entity.DeletedBy =
                null;


            entity.DeletedDate =
                null;


            entity.ModifiedBy =
                userId;


            entity.ModifiedDate =
                restoredDate;


            await _context.SaveChangesAsync();


            //=======================================================
            // Activity History - Branch
            //=======================================================

            _context.ActivityHistories.Add(

                new ActivityHistory
                {
                    Module =
                        "General Settings",

                    EntityName =
                        "Branch",

                    EntityId =
                        entity.BranchId,

                    ActivityType =
                        "Restore",

                    ActivityTitle =
                        "Branch Restored",

                    ActivityDescription =
                        $"Branch '{entity.BranchName}' restored.",

                    PerformedBy =
                        userId,

                    PerformedByName =
                        "System",

                    PerformedDate =
                        restoredDate
                }
            );


            //=======================================================
            // Activity History - Warehouse(s)
            //=======================================================

            foreach
            (
                WarehousesEntity warehouse
                in generatedWarehouses
            )
            {
                _context.ActivityHistories.Add(

                    new ActivityHistory
                    {
                        Module =
                            "General Settings",

                        EntityName =
                            "Warehouse",

                        EntityId =
                            warehouse.WarehouseId,

                        ActivityType =
                            "Restore",

                        ActivityTitle =
                            "Branch Generated Warehouse Restored",

                        ActivityDescription =
                            $"Warehouse '{warehouse.DisplayName}' restored automatically with Branch '{entity.BranchName}'.",

                        PerformedBy =
                            userId,

                        PerformedByName =
                            "System",

                        PerformedDate =
                            restoredDate
                    }
                );
            }


            await _context.SaveChangesAsync();


            //=======================================================
            // Commit Transaction
            //=======================================================

            await transaction.CommitAsync();


            return true;
        }
        catch
        {
            await transaction.RollbackAsync();

            throw;
        }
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
        return await _context
            .Set<BranchesEntity>()

            .AnyAsync
            (
                x =>

                    x.BranchId ==
                    id

                    &&

                    !x.IsDeleted
            );
    }


    //===========================================================
    // Get Branch Sequence
    //===========================================================

    private int GetBranchSequence(
        string branchCode)
    {
        string sequence =
            branchCode
                .Replace(
                    "BRN-",
                    "",
                    StringComparison.OrdinalIgnoreCase);


        string[] parts =
            sequence.Split('-');


        if
        (
            parts.Length != 3

            ||

            !int.TryParse(
                parts[2],
                out int branchSequenceNo)
        )
        {
            throw new InvalidOperationException(
                "Invalid branch code."
            );
        }


        return branchSequenceNo;
    }
}