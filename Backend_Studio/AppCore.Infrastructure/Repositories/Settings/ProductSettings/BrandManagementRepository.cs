//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

using AppCore.Application.Settings.ProductSettings;
using AppCore.Application.Settings.ProductSettings.BrandManagement.DTOs;

using BrandManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement;

using BrandKinds =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandKinds;

using ProductCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductCategory;

using SupplierEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.SupplierProfiles;

using AccountClassEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.AccountClass;

using AccountGroupEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.AccountGroup;

using AccountSubGroupEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.AccountSubGroup;

using GeneralLedgerEntity =
    AppCore.Domain.Entities.Settings.AccountSettings.GeneralLedgers;

using VoucherEntryEntity =
    AppCore.Domain.Platform.Accounting.VoucherEntries;

using AppCore.Infrastructure.CodeMaster;

using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Persistence.Paging;
using AppCore.Application.Common.Paging;

using AppCore.Domain.Common;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.Settings.ProductSettings;


//===============================================================
// Brand Management Repository
//
// Code      : per brand kind (2026-11-21), always generated here
//             (the form's code is only a preview) :
//               BRAND-01-nnn  motor bike brand
//               BRAND-02-nnn  parts & accessories brand
//             Each kind counts on its own. Deleted rows are counted,
//             so a number is never reused. Old BRAND-nnn codes are
//             renamed by Database\BrandManagements_CodeByKind.sql.
// Name      : required, unique among non-deleted brands.
// Remarks   : optional.
// Image     : path only; the file is saved / removed by the
//             controller ({id}/image).
//
// Motor Bikes Supplier (optional, 2026-10-26) : stored by
//             SupplierCode; must be a live supplier with Supply
//             Type Motor Bikes (active, unless already saved).
//             EMI reimbursement claims of the brand go to it.
//
// Brand Ledgers (2026-10-26) : one General Ledger per brand under
//             each sub group below (found by CODE only), named
//             "<Sub Group Name> - <Brand Name>" :
//               SUB-002-002-008  Offer Adjustment Account
//               SUB-002-002-009  EMI Claim Receivable
//             Create / Update create a missing one and leave an
//             existing one as it is (only its name and active
//             state follow the brand). Delete / Restore carry the
//             ledgers; Delete is blocked once a ledger has postings.
//             (SUB-002-002-007 Receivables Against Service Bill
//             stays with Service Policy.)
//===============================================================

public class BrandManagementRepository : IBrandManagementRepository
{
    //===========================================================
    // Constants
    //===========================================================

    private const string CodePrefix =
        "BRAND";

    // Brand ledger sub groups (by CODE only, never by name)
    public const string OfferAdjustmentSubGroupCode =
        "SUB-002-002-008";

    public const string EmiClaimSubGroupCode =
        "SUB-002-002-009";

    // Supplier Profiles Supply Type of a brand's supplier
    private const string MotorBikesSupplyType =
        "Motor Bikes";

    private const string LedgerPrefix =
        "GLR";

    private const int MaxLedgerNameLength =
        200;


    //===========================================================
    // Private Fields
    //===========================================================

    private readonly AppDbContext _context;


    //===========================================================
    // Constructor
    //===========================================================

    public BrandManagementRepository(
        AppDbContext context)
    {
        _context =
            context;
    }


    //===========================================================
    // Query
    //===========================================================

    private IQueryable<BrandManagementDto> BrandManagementQuery()
    {
        return _context
            .Set<BrandManagementEntity>()
            .AsNoTracking()
            .Where
            (
                x =>
                    !x.IsDeleted
            )
            .Select
            (
                x =>
                    new BrandManagementDto
                    {
                        BrandManagementId =
                            x.BrandManagementId,

                        PublicId =
                            x.PublicId,

                        BrandCode =
                            x.BrandCode,

                        BrandName =
                            x.BrandName,

                        BrandImagePath =
                            x.BrandImagePath,

                        Remarks =
                            x.Remarks,

                        HsCode =
                            x.HsCode,

                        MakerName =
                            x.MakerName,

                        BrandKind =
                            x.BrandKind,

                        Status =
                            x.Status,

                        MotorBikesSupplierCode =
                            x.MotorBikesSupplierCode,

                        MotorBikesSupplierName =
                            x.MotorBikesSupplierCode == ""
                                ? ""
                                : _context
                                    .Set<SupplierEntity>()
                                    .Where
                                    (
                                        s =>
                                            s.SupplierCode == x.MotorBikesSupplierCode
                                            &&
                                            !s.IsDeleted
                                    )
                                    .Select(s => s.DisplayName)
                                    .FirstOrDefault()
                                  ??
                                  x.MotorBikesSupplierCode,

                        OfferAdjustmentLedgerCode =
                            x.OfferAdjustmentLedgerCode,

                        OfferAdjustmentLedgerName =
                            x.OfferAdjustmentLedgerName,

                        EmiClaimLedgerCode =
                            x.EmiClaimLedgerCode,

                        EmiClaimLedgerName =
                            x.EmiClaimLedgerName,

                        WarrantyClaimLedgerCode =
                            x.WarrantyClaimLedgerCode,

                        WarrantyClaimLedgerName =
                            x.WarrantyClaimLedgerCode == ""
                                ? ""
                                : _context
                                    .Set<GeneralLedgerEntity>()
                                    .Where
                                    (
                                        l =>
                                            l.LedgerCode == x.WarrantyClaimLedgerCode
                                            &&
                                            !l.IsDeleted
                                    )
                                    .Select(l => l.LedgerName)
                                    .FirstOrDefault()
                                  ??
                                  x.WarrantyClaimLedgerCode,

                        IsDeleted =
                            x.IsDeleted,

                        DeletedBy =
                            x.DeletedBy,

                        DeletedDate =
                            x.DeletedDate,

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

    public async Task<List<BrandManagementDto>>
        GetAllAsync()
    {
        // Sub group renames reach the brand ledger names
        await SyncLedgerNamesAsync();

        return await BrandManagementQuery()
            .OrderBy
            (
                x =>
                    x.BrandCode
            )
            .ToListAsync();
    }


    //===========================================================
    // Get Paged (the list page)
    //
    // Filters and search on the list query, the counts for the
    // summary line, then the status, the total and one page.
    //===========================================================

    private SortMap<BrandManagementDto> ListSorts()
    {
        return new SortMap<BrandManagementDto>("BrandCode")
            .Add("BrandCode", x => x.BrandCode)
            .Add("BrandName", x => x.BrandName)
            .Add("MotorBikesSupplierName", x => x.MotorBikesSupplierName)
            .Add("Status", x => x.Status)
            .Tie(x => x.BrandManagementId);
    }

    public async Task<PagedResult<BrandManagementDto>>
        GetPagedAsync
        (
            BrandManagementPageRequest request
        )
    {
        // Sub group renames reach the brand ledger names (as Get All)
        await SyncLedgerNamesAsync();

        IQueryable<BrandManagementDto> query =
            BrandManagementQuery();

        //-------------------------------------------------------
        // The tab : Motor Bike Brands / Parts & Accessories Brands
        //-------------------------------------------------------

        if (!string.IsNullOrWhiteSpace(request.BrandKind))
        {
            string kind =
                BrandKinds.Clean(request.BrandKind);

            query =
                query.Where(x => x.BrandKind == kind);
        }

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
                        EF.Functions.ILike(x.BrandCode, like) ||
                        EF.Functions.ILike(x.BrandName, like) ||
                        EF.Functions.ILike(x.MotorBikesSupplierCode, like) ||
                        EF.Functions.ILike(x.MotorBikesSupplierName, like) ||
                        EF.Functions.ILike(x.OfferAdjustmentLedgerCode, like) ||
                        EF.Functions.ILike(x.EmiClaimLedgerCode, like) ||
                        EF.Functions.ILike(x.Remarks, like)
                );
        }

        //-------------------------------------------------------
        // Summary counts (search and filters applied; not the
        // status)
        //-------------------------------------------------------

        int countAll =
            await query.CountAsync();

        int countActive =
            await query.CountAsync(x => x.Status);

        Dictionary<string, int> summaryCounts =
            new()
            {
                ["Total"] = countAll,
                ["Active"] = countActive,
                ["Inactive"] = countAll - countActive
            };

        //-------------------------------------------------------
        // Status
        //-------------------------------------------------------

        if
        (
            request.Status.HasValue
        )
        {
            bool active =
                request.Status.Value;

            query =
                query.Where(x => x.Status == active);
        }

        //-------------------------------------------------------
        // Total, then the page
        //-------------------------------------------------------

        int total =
            await query.CountAsync();

        PagingQuery.FitPage(
            request,
            total);

        List<BrandManagementDto> rows =
            await ListSorts()
                .Apply(query, request)
                .Page(request)
                .ToListAsync();

        return new PagedResult<BrandManagementDto>
        {
            Items = rows,
            TotalCount = total,
            Page = request.SafePage,
            PageSize = request.SafePageSize,
            Counts = summaryCounts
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

        return await _context
            .Set<BrandManagementEntity>()
            .AsNoTracking()
            .Where(x => !x.IsDeleted && x.PublicId == publicId)
            .Select(x => (long?)x.BrandManagementId)
            .FirstOrDefaultAsync();
    }


    //===========================================================
    // Get By Id
    //===========================================================

    public async Task<BrandManagementDto?>
        GetByIdAsync
        (
            long id
        )
    {
        return await BrandManagementQuery()
            .FirstOrDefaultAsync
            (
                x =>
                    x.BrandManagementId ==
                    id
            );
    }


    //===========================================================
    // Get Next Code (deleted rows included → never reused)
    //===========================================================

    public async Task<string>
        GetNextCodeAsync
        (
            string? brandKind = null
        )
    {
        // 01 = motor bike, 02 = parts & accessories
        string segment =
            KindSegment(
                BrandKinds.Clean(brandKind));
        List<string> codes =
            await _context
                .Set<BrandManagementEntity>()
                .AsNoTracking()
                .Select
                (
                    x =>
                        x.BrandCode
                )
                .ToListAsync();

        int highest =
            0;

        foreach
        (
            string code
            in codes
        )
        {
            string[] parts =
                (code ?? string.Empty)
                    .Trim()
                    .Split(
                        '-',
                        StringSplitOptions.RemoveEmptyEntries);

            if
            (
                parts.Length < 2
                ||
                !string.Equals(
                    parts[0].Trim(),
                    CodePrefix,
                    StringComparison.OrdinalIgnoreCase)
            )
            {
                continue;
            }

            // BRAND-<kind>-nnn of this kind; an old BRAND-nnn code
            // (not renamed yet) is a motor bike brand
            bool own =
                parts.Length == 3
                    ? parts[1].Trim() == segment
                    : parts.Length == 2 && segment == MotorBikeSegment;

            if
            (
                own
                &&
                int.TryParse(
                    parts[^1].Trim(),
                    out int number)
                &&
                number > highest
            )
            {
                highest =
                    number;
            }
        }

        return $"{CodePrefix}-{segment}-{highest + 1:D3}";
    }

    private const string MotorBikeSegment =
        "01";

    private const string PartsAccessoriesSegment =
        "02";

    private static string KindSegment
    (
        string brandKind
    )
    {
        return brandKind == BrandKinds.PartsAccessories
            ? PartsAccessoriesSegment
            : MotorBikeSegment;
    }


    //===========================================================
    // Get Defaults
    //===========================================================

    public async Task<BrandManagementDefaultsDto>
        GetDefaultsAsync
        (
            string? brandKind = null
        )
    {
        BrandManagementDefaultsDto dto =
            new BrandManagementDefaultsDto
            {
                Code =
                    await GetNextCodeAsync(brandKind),

                OfferAdjustmentSubGroupCode =
                    OfferAdjustmentSubGroupCode,

                EmiClaimSubGroupCode =
                    EmiClaimSubGroupCode,

                WarrantyClaimLedgers =
                    await WarrantyClaimLedgerOptionsAsync(),

                // Motor Bikes suppliers (inactive ones are offered
                // only to a brand that already uses them : the form
                // filters by IsActive)
                MotorBikesSuppliers =
                    await _context
                        .Set<SupplierEntity>()
                        .AsNoTracking()
                        .Where
                        (
                            x =>
                                !x.IsDeleted
                                &&
                                x.SupplyType == MotorBikesSupplyType
                        )
                        .OrderBy(x => x.DisplayName)
                        .Select
                        (
                            x =>
                                new BrandSupplierOptionDto
                                {
                                    SupplierCode = x.SupplierCode,
                                    DisplayName = x.DisplayName,
                                    IsActive = x.IsActive
                                }
                        )
                        .ToListAsync()
            };

        List<string> problems =
            new();

        // (Owner 2026-11-28 : no Offer Adjustment ledger is made
        // with a brand any more - every offer has its own ledger,
        // created when the offer is saved.)

        try
        {
            LedgerParent claim =
                await ResolveLedgerParentAsync(
                    EmiClaimSubGroupCode,
                    "EMI Claim Receivable",
                    false);

            dto.EmiClaimSubGroupName =
                Clean(claim.SubGroup.SubGroupName);

            dto.NextEmiClaimLedgerCode =
                await NextLedgerCodeAsync(
                    claim,
                    null);
        }
        catch (InvalidOperationException ex)
        {
            problems.Add(ex.Message);
        }

        dto.LedgerMessage =
            string.Join(" ", problems);

        return dto;
    }


    //===========================================================
    // Normalize Name
    //===========================================================

    private static string NormalizeName
    (
        string? brandName
    )
    {
        // Brand names are kept in ALL CAPITALS (owner 2026-12-06)
        string name =
            (
                brandName?.Trim()
                ??
                string.Empty
            )
            .ToUpperInvariant();

        if
        (
            string.IsNullOrWhiteSpace(name)
        )
        {
            throw new InvalidOperationException(
                "Brand Name is required.");
        }

        if
        (
            name.Length >
            200
        )
        {
            throw new InvalidOperationException(
                "Brand Name cannot be longer than 200 characters.");
        }

        return name;
    }


    //===========================================================
    // Duplicate Check (non-deleted rows only)
    //===========================================================

    private async Task
        EnsureUniqueAsync
        (
            string code,
            string name,
            long excludeId
        )
    {
        string codeKey =
            code.Trim().ToLower();

        string nameKey =
            name.Trim().ToLower();

        BrandManagementEntity? sameCode =
            await _context
                .Set<BrandManagementEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.BrandManagementId != excludeId
                        &&
                        x.BrandCode.ToLower() == codeKey
                );

        if
        (
            sameCode !=
            null
        )
        {
            throw new InvalidOperationException(
                $"Brand Code '{code}' is already used by '{sameCode.BrandName}'.");
        }

        BrandManagementEntity? sameName =
            await _context
                .Set<BrandManagementEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.BrandManagementId != excludeId
                        &&
                        x.BrandName.ToLower() == nameKey
                );

        if
        (
            sameName !=
            null
        )
        {
            throw new InvalidOperationException(
                $"Brand '{name}' already exists ({sameName.BrandCode}).");
        }
    }


    //===========================================================
    // Activity History
    //===========================================================

    private void AddHistory
    (
        BrandManagementEntity entity,
        string activityType,
        string verb,
        long userId
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module =
                    "Product Settings",

                EntityName =
                    "BrandManagement",

                EntityId =
                    entity.BrandManagementId,

                ActivityType =
                    activityType,

                ActivityTitle =
                    $"Brand {verb}",

                ActivityDescription =
                    $"Brand '{entity.BrandName}' ({entity.BrandCode}) {verb.ToLower()}.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );
    }


    //===========================================================
    // Maker's Name : required, spaces squeezed, up to 150 characters
    //===========================================================

    private static string CleanMakerName
    (
        string? value
    )
    {
        // Maker's names are kept in ALL CAPITALS (owner 2026-12-06)
        string name =
            string.Join(
                " ",
                (value ?? string.Empty)
                    .Split(' ', StringSplitOptions.RemoveEmptyEntries))
            .ToUpperInvariant();

        if (name.Length == 0)
        {
            throw new InvalidOperationException(
                "Maker's Name is required.");
        }

        if (name.Length > 150)
        {
            throw new InvalidOperationException(
                "Maker's Name cannot be longer than 150 characters.");
        }

        return name;
    }


    //===========================================================
    // Create (code always generated here)
    //===========================================================

    public async Task<long>
        CreateAsync
        (
            CreateBrandManagementDto dto,
            long userId
        )
    {
        string brandName =
            NormalizeName(
                dto.BrandName);

        // A parts & accessories brand has no maker's name, no bike
        // supplier and no ledgers (owner's rule 2026-11-21)
        string brandKind =
            BrandKinds.Clean(dto.BrandKind);

        bool forBikes =
            brandKind == BrandKinds.MotorBike;

        string supplierCode =
            forBikes
                ? await CheckMotorBikesSupplierAsync(
                    dto.MotorBikesSupplierCode,
                    null)
                : string.Empty;

        string warrantyLedger =
            forBikes
                ? await CheckWarrantyClaimLedgerAsync(
                    dto.WarrantyClaimLedgerCode,
                    null)
                : string.Empty;

        string makerName =
            forBikes
                ? CleanMakerName(
                    dto.MakerName)
                : string.Empty;

        string brandCode =
            await GetNextCodeAsync(brandKind);

        await EnsureUniqueAsync(
            brandCode,
            brandName,
            0);

        await using IDbContextTransaction transaction =
            await _context.Database.BeginTransactionAsync();

        BrandManagementEntity entity =
            new BrandManagementEntity
            {
                BrandCode =
                    brandCode,

                BrandName =
                    brandName,

                BrandImagePath =
                    string.Empty,

                Remarks =
                    dto.Remarks?.Trim()
                    ??
                    string.Empty,

                HsCode =
                    AppCore.Domain.Common.HsCodes.Clean(dto.HsCode),

                MakerName =
                    makerName,

                BrandKind =
                    brandKind,

                Status =
                    dto.Status,

                MotorBikesSupplierCode =
                    supplierCode,

                WarrantyClaimLedgerCode =
                    warrantyLedger,

                IsDeleted =
                    false,

                CreatedBy =
                    userId,

                CreatedDate =
                    DateTime.UtcNow
            };

        _context
            .Set<BrandManagementEntity>()
            .Add(
                entity);

        await _context.SaveChangesAsync();

        // Brand ledgers (Offer Adjustment, EMI Claim Receivable)
        await EnsureBrandLedgersAsync(
            entity,
            userId);

        AddHistory(
            entity,
            "Create",
            "Created",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return entity.BrandManagementId;
    }


    //===========================================================
    // Update (code locked)
    //===========================================================

    public async Task
        UpdateAsync
        (
            UpdateBrandManagementDto dto,
            long userId
        )
    {
        BrandManagementEntity? entity =
            await _context
                .Set<BrandManagementEntity>()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.BrandManagementId ==
                        dto.BrandManagementId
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
                "Brand not found.");
        }

        string brandName =
            NormalizeName(
                dto.BrandName);

        // the kind of a saved brand never changes
        bool forBikes =
            entity.BrandKind != BrandKinds.PartsAccessories;

        string supplierCode =
            forBikes
                ? await CheckMotorBikesSupplierAsync(
                    dto.MotorBikesSupplierCode,
                    entity.MotorBikesSupplierCode)
                : string.Empty;

        string warrantyLedger =
            forBikes
                ? await CheckWarrantyClaimLedgerAsync(
                    dto.WarrantyClaimLedgerCode,
                    entity.WarrantyClaimLedgerCode)
                : string.Empty;

        string makerName =
            forBikes
                ? CleanMakerName(
                    dto.MakerName)
                : string.Empty;

        await EnsureUniqueAsync(
            entity.BrandCode,
            brandName,
            entity.BrandManagementId);

        await using IDbContextTransaction transaction =
            await _context.Database.BeginTransactionAsync();

        entity.BrandName =
            brandName;

        entity.MotorBikesSupplierCode =
            supplierCode;

        entity.WarrantyClaimLedgerCode =
            warrantyLedger;

        entity.Remarks =
            dto.Remarks?.Trim()
            ??
            string.Empty;

        entity.HsCode =
            AppCore.Domain.Common.HsCodes.Clean(dto.HsCode);

        entity.MakerName =
            makerName;

        entity.Status =
            dto.Status;

        entity.ModifiedBy =
            userId;

        entity.ModifiedDate =
            DateTime.UtcNow;

        // Creates a missing brand ledger; an existing one only
        // follows the brand's name and status
        await EnsureBrandLedgersAsync(
            entity,
            userId);

        await _context.SaveChangesAsync();

        AddHistory(
            entity,
            "Update",
            "Updated",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    //===========================================================
    // Set Image Path
    //
    // Stores the new path ('' clears it) and returns the old one.
    //===========================================================

    public async Task<string>
        SetImagePathAsync
        (
            long id,
            string imagePath,
            long userId
        )
    {
        BrandManagementEntity? entity =
            await _context
                .Set<BrandManagementEntity>()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.BrandManagementId ==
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
                "Brand not found.");
        }

        string oldPath =
            entity.BrandImagePath
            ??
            string.Empty;

        entity.BrandImagePath =
            imagePath
            ??
            string.Empty;

        entity.ModifiedBy =
            userId;

        entity.ModifiedDate =
            DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return oldPath;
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
        BrandManagementEntity? entity =
            await _context
                .Set<BrandManagementEntity>()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.BrandManagementId ==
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
                "Brand not found.");
        }

        //=======================================================
        // Dependency : Product Categories (409)
        //=======================================================

        List<string> categoryNames =
            await _context
                .Set<ProductCategoryEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.BrandManagementId ==
                        id
                        &&
                        !x.IsDeleted
                )
                .OrderBy
                (
                    x =>
                        x.CategoryCode
                )
                .Select
                (
                    x =>
                        x.CategoryName
                )
                .ToListAsync();

        if
        (
            categoryNames.Count >
            0
        )
        {
            throw new InvalidOperationException(
                $"Brand '{entity.BrandName}' cannot be deleted because it is used by " +
                $"{categoryNames.Count} product categor{(categoryNames.Count == 1 ? "y" : "ies")} " +
                $"({string.Join(", ", categoryNames)}).");
        }

        // TODO (Motor Bikes rebuild): also block while products use this brand.

        //=======================================================
        // Dependency : postings on the brand ledgers (409)
        //=======================================================

        List<string> ledgerCodes =
            BrandLedgerCodes(entity);

        if
        (
            ledgerCodes.Count > 0
            &&
            await _context
                .Set<VoucherEntryEntity>()
                .AsNoTracking()
                .AnyAsync
                (
                    x =>
                        ledgerCodes.Contains(x.LedgerCode)
                )
        )
        {
            throw new InvalidOperationException(
                $"Brand '{entity.BrandName}' cannot be deleted because its ledgers " +
                $"({string.Join(", ", ledgerCodes)}) have postings.");
        }

        await using IDbContextTransaction transaction =
            await _context.Database.BeginTransactionAsync();

        entity.IsDeleted =
            true;

        entity.DeletedBy =
            userId;

        entity.DeletedDate =
            DateTime.UtcNow;

        await SetLedgersDeletedAsync(
            ledgerCodes,
            true,
            userId);

        await _context.SaveChangesAsync();

        AddHistory(
            entity,
            "Delete",
            "Deleted",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }


    //===========================================================
    // Restore (latest deleted; blocked while code / name taken)
    //===========================================================

    public async Task<bool>
        RestoreAsync
        (
            long userId
        )
    {
        BrandManagementEntity? entity =
            await _context
                .Set<BrandManagementEntity>()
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

        try
        {
            await EnsureUniqueAsync(
                entity.BrandCode,
                entity.BrandName,
                entity.BrandManagementId);
        }
        catch
        (
            InvalidOperationException ex
        )
        {
            throw new InvalidOperationException(
                $"Brand '{entity.BrandName}' cannot be restored. {ex.Message}");
        }

        await using IDbContextTransaction transaction =
            await _context.Database.BeginTransactionAsync();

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

        // A supplier deleted (or moved off Motor Bikes) meanwhile is
        // dropped from the restored brand
        if
        (
            entity.MotorBikesSupplierCode.Length > 0
            &&
            !await _context
                .Set<SupplierEntity>()
                .AsNoTracking()
                .AnyAsync
                (
                    x =>
                        x.SupplierCode == entity.MotorBikesSupplierCode
                        &&
                        !x.IsDeleted
                        &&
                        x.SupplyType == MotorBikesSupplyType
                )
        )
        {
            entity.MotorBikesSupplierCode =
                string.Empty;
        }

        // Its ledgers come back, then follow the brand (a missing
        // one is created)
        await SetLedgersDeletedAsync(
            BrandLedgerCodes(entity),
            false,
            userId);

        await _context.SaveChangesAsync();

        try
        {
            await EnsureBrandLedgersAsync(
                entity,
                userId);
        }
        catch
        (
            InvalidOperationException ex
        )
        {
            throw new InvalidOperationException(
                $"Brand '{entity.BrandName}' cannot be restored. {ex.Message}");
        }

        await _context.SaveChangesAsync();

        AddHistory(
            entity,
            "Restore",
            "Restored",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return true;
    }


    //===========================================================
    // BRAND LEDGERS
    //===========================================================

    // Sub group + its group + its class
    private sealed class LedgerParent
    {
        public AccountClassEntity Class { get; set; } = null!;

        public AccountGroupEntity Group { get; set; } = null!;

        public AccountSubGroupEntity SubGroup { get; set; } = null!;
    }


    // Trim, single spaces
    private static string Clean
    (
        string? value
    )
    {
        return string.Join(
            " ",
            (value ?? string.Empty)
                .Split(
                    ' ',
                    StringSplitOptions.RemoveEmptyEntries));
    }


    // "Offer Adjustment Account" + "Revoo" ->
    // "Offer Adjustment Account - Revoo"
    private static string LedgerName
    (
        string? subGroupName,
        string brandName
    )
    {
        string name =
            $"{Clean(subGroupName)} - {Clean(brandName)}";

        if
        (
            name.Length >
            MaxLedgerNameLength
        )
        {
            throw new InvalidOperationException(
                $"Ledger name '{name}' is longer than {MaxLedgerNameLength} characters. Use a shorter brand name.");
        }

        return name;
    }


    // The brand's ledger codes ('' left out)
    private static List<string> BrandLedgerCodes
    (
        BrandManagementEntity entity
    )
    {
        return new[]
            {
                entity.OfferAdjustmentLedgerCode,
                entity.EmiClaimLedgerCode
            }
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct()
            .ToList();
    }


    //===========================================================
    // Ledger Parent (sub group found by CODE only)
    //===========================================================

    private async Task<LedgerParent>
        ResolveLedgerParentAsync
        (
            string subGroupCode,
            string purpose,
            bool requireActive
        )
    {
        AccountSubGroupEntity? subGroup =
            await _context
                .Set<AccountSubGroupEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.SubGroupCode ==
                        subGroupCode
                        &&
                        !x.IsDeleted
                );

        AccountGroupEntity? group =
            subGroup == null
                ? null
                : await _context
                    .Set<AccountGroupEntity>()
                    .AsNoTracking()
                    .FirstOrDefaultAsync
                    (
                        x =>
                            x.AccountGroupId ==
                            subGroup.AccountGroupId
                            &&
                            !x.IsDeleted
                    );

        AccountClassEntity? accountClass =
            subGroup == null
                ? null
                : await _context
                    .Set<AccountClassEntity>()
                    .AsNoTracking()
                    .FirstOrDefaultAsync
                    (
                        x =>
                            x.AccountClassId ==
                            subGroup.AccountClassId
                            &&
                            !x.IsDeleted
                    );

        if
        (
            subGroup == null
            ||
            group == null
            ||
            accountClass == null
        )
        {
            throw new InvalidOperationException(
                $"Account sub group {subGroupCode} ({purpose}) was not found or is deleted. " +
                "Brand ledgers are created under it : create it on the Account Sub Groups page.");
        }

        if
        (
            requireActive
            &&
            (
                !subGroup.IsActive
                ||
                !group.IsActive
                ||
                !accountClass.IsActive
            )
        )
        {
            throw new InvalidOperationException(
                $"Account sub group {subGroupCode} - {subGroup.SubGroupName} (or its group / class) is inactive. Activate it first.");
        }

        return new LedgerParent
        {
            Class =
                accountClass,

            Group =
                group,

            SubGroup =
                subGroup
        };
    }


    // "SUB-002-002-008" -> 8
    private static int LastNumber
    (
        string? code
    )
    {
        string[] parts =
            (code ?? string.Empty)
                .Trim()
                .Split(
                    '-',
                    StringSplitOptions.RemoveEmptyEntries);

        if
        (
            parts.Length < 2
            ||
            !int.TryParse(
                parts[^1],
                out int number)
            ||
            number < 1
        )
        {
            throw new InvalidOperationException(
                $"Invalid account code '{code}'.");
        }

        return number;
    }


    //===========================================================
    // Next Ledger Code in a sub group : GLR-ccc-ggg-sss-nnnnn
    // (central CodeGenerator). Highest of the sub group's General
    // Ledgers (deleted included) and the codes stored on brands
    // (deleted included), + 1.
    //===========================================================

    private async Task<string>
        NextLedgerCodeAsync
        (
            LedgerParent parent,
            IEnumerable<string>? reserved
        )
    {
        int classNo =
            LastNumber(parent.Class.ClassCode);

        int groupNo =
            LastNumber(parent.Group.GroupCode);

        int subGroupNo =
            LastNumber(parent.SubGroup.SubGroupCode);

        string parentPart =
            $"{classNo:D3}-{groupNo:D3}-{subGroupNo:D3}";

        List<string> codes =
            await _context
                .Set<GeneralLedgerEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.AccountSubGroupId ==
                        parent.SubGroup.AccountSubGroupId
                )
                .Select
                (
                    x =>
                        x.LedgerCode
                )
                .ToListAsync();

        // One query per column (EF cannot translate an array projection)
        codes.AddRange(
            await _context
                .Set<BrandManagementEntity>()
                .AsNoTracking()
                .Select(x => x.OfferAdjustmentLedgerCode)
                .ToListAsync());

        codes.AddRange(
            await _context
                .Set<BrandManagementEntity>()
                .AsNoTracking()
                .Select(x => x.EmiClaimLedgerCode)
                .ToListAsync());

        if
        (
            reserved != null
        )
        {
            codes.AddRange(
                reserved);
        }

        int highest =
            codes
                .Select
                (
                    code =>
                    {
                        string[] parts =
                            (code ?? string.Empty)
                                .Trim()
                                .Split(
                                    '-',
                                    StringSplitOptions.RemoveEmptyEntries);

                        return parts.Length == 5
                            &&
                            string.Equals(
                                parts[0],
                                LedgerPrefix,
                                StringComparison.OrdinalIgnoreCase)
                            &&
                            $"{parts[1]}-{parts[2]}-{parts[3]}" ==
                            parentPart
                            &&
                            int.TryParse(
                                parts[4],
                                out int number)
                                ? number
                                : 0;
                    }
                )
                .DefaultIfEmpty(0)
                .Max();

        return CodeGenerator.GenerateGeneralLedgerCode(
            classNo,
            groupNo,
            subGroupNo,
            highest + 1);
    }


    //===========================================================
    // Ensure Brand Ledgers
    //
    // For each brand ledger sub group :
    //   • the brand's ledger exists  → left as it is; only its
    //     name ("<Sub Group> - <Brand>") and active state follow
    //     the brand
    //   • missing                    → created (a live ledger of
    //     that sub group already carrying the expected name is
    //     adopted instead, so nothing is duplicated)
    // The codes / names are stored on the brand. The caller saves.
    //===========================================================

    private async Task
        EnsureBrandLedgersAsync
        (
            BrandManagementEntity entity,
            long userId
        )
    {
        // Only a motor bike brand has ledgers (owner's rule
        // 2026-11-21) : offers on bikes and EMI claims.
        if (entity.BrandKind == BrandKinds.PartsAccessories)
        {
            return;
        }

        // Offer Adjustment Account (owner 2026-11-28) : not made
        // with the brand any more - every offer has its own ledger
        // (Promotional Offers). Only a brand that still has one (it
        // has postings; Brand_OfferAdjustmentLedger_Remove.sql kept
        // it) has its name and active state followed.
        if (!string.IsNullOrWhiteSpace(entity.OfferAdjustmentLedgerCode))
        {
            (string offerCode, string offerName) =
                await EnsureOneLedgerAsync(
                    OfferAdjustmentSubGroupCode,
                    "Offer Adjustment Account",
                    entity.OfferAdjustmentLedgerCode,
                    entity,
                    userId);

            entity.OfferAdjustmentLedgerCode =
                offerCode;

            entity.OfferAdjustmentLedgerName =
                offerName;
        }

        (string claimCode, string claimName) =
            await EnsureOneLedgerAsync(
                EmiClaimSubGroupCode,
                "EMI Claim Receivable",
                entity.EmiClaimLedgerCode,
                entity,
                userId);

        entity.EmiClaimLedgerCode =
            claimCode;

        entity.EmiClaimLedgerName =
            claimName;
    }


    //===========================================================
    // Warranty Claim Receivable (owner 2026-12-31) : a ledger
    // PICKED on the brand. Offered : the ledgers of the account
    // class of the EMI Claim Receivable sub group (by CODE :
    // SUB-<class>-...), never by name.
    //===========================================================

    private static string WarrantyLedgerClassPrefix()
    {
        string[] parts =
            EmiClaimSubGroupCode.Split('-');

        return parts.Length >= 2
            ? $"{parts[0]}-{parts[1]}-"
            : string.Empty;
    }


    private async Task<List<BrandLedgerOptionDto>>
        WarrantyClaimLedgerOptionsAsync()
    {
        string prefix =
            WarrantyLedgerClassPrefix();

        return await _context
            .Set<GeneralLedgerEntity>()
            .AsNoTracking()
            .Where
            (
                x =>
                    !x.IsDeleted
                    &&
                    (prefix == "" || x.SubGroupCode.StartsWith(prefix))
            )
            .OrderBy(x => x.LedgerName)
            .Select
            (
                x =>
                    new BrandLedgerOptionDto
                    {
                        LedgerCode = x.LedgerCode,
                        LedgerName = x.LedgerName,
                        IsActive = x.IsActive
                    }
            )
            .ToListAsync();
    }


    // "" = none; the saved one is kept even when it is inactive now
    private async Task<string>
        CheckWarrantyClaimLedgerAsync
        (
            string? code,
            string? savedCode
        )
    {
        string value =
            (code ?? string.Empty).Trim();

        if (value.Length == 0)
        {
            return string.Empty;
        }

        if (value == (savedCode ?? string.Empty).Trim())
        {
            return value;
        }

        string prefix =
            WarrantyLedgerClassPrefix();

        bool found =
            await _context
                .Set<GeneralLedgerEntity>()
                .AsNoTracking()
                .AnyAsync
                (
                    x =>
                        x.LedgerCode == value
                        &&
                        !x.IsDeleted
                        &&
                        x.IsActive
                        &&
                        (prefix == "" || x.SubGroupCode.StartsWith(prefix))
                );

        if (!found)
        {
            throw new InvalidOperationException(
                "Warranty Claim Receivable Ledger : pick an active ledger from the list.");
        }

        return value;
    }


    private async Task<(string Code, string Name)>
        EnsureOneLedgerAsync
        (
            string subGroupCode,
            string purpose,
            string currentCode,
            BrandManagementEntity entity,
            long userId
        )
    {
        string code =
            (currentCode ?? string.Empty).Trim();

        GeneralLedgerEntity? ledger =
            code.Length == 0
                ? null
                : await _context
                    .Set<GeneralLedgerEntity>()
                    .FirstOrDefaultAsync
                    (
                        x =>
                            x.LedgerCode ==
                            code
                            &&
                            !x.IsDeleted
                    );

        // Existing : only the name and active state follow
        if
        (
            ledger != null
        )
        {
            LedgerParent parent =
                await ResolveLedgerParentAsync(
                    subGroupCode,
                    purpose,
                    false);

            if
            (
                ledger.AccountSubGroupId !=
                parent.SubGroup.AccountSubGroupId
            )
            {
                throw new InvalidOperationException(
                    $"General Ledger '{code}' of brand '{entity.BrandName}' belongs to a different sub group than {subGroupCode}.");
            }

            string name =
                LedgerName(
                    parent.SubGroup.SubGroupName,
                    entity.BrandName);

            if
            (
                ledger.LedgerName != name
                &&
                await _context
                    .Set<GeneralLedgerEntity>()
                    .AnyAsync
                    (
                        x =>
                            x.AccountSubGroupId ==
                            parent.SubGroup.AccountSubGroupId
                            &&
                            x.LedgerName ==
                            name
                            &&
                            !x.IsDeleted
                            &&
                            x.GeneralLedgerId !=
                            ledger.GeneralLedgerId
                    )
            )
            {
                throw new InvalidOperationException(
                    $"Another ledger named '{name}' already exists in sub group {subGroupCode}. Rename or delete it first.");
            }

            if
            (
                ledger.LedgerName != name
                ||
                ledger.IsActive != entity.Status
            )
            {
                ledger.LedgerName =
                    name;

                ledger.IsActive =
                    entity.Status;

                ledger.ModifiedBy =
                    userId;

                ledger.ModifiedDate =
                    DateTime.UtcNow;
            }

            return (ledger.LedgerCode, name);
        }

        // Missing : create (sub group must be active)
        LedgerParent newParent =
            await ResolveLedgerParentAsync(
                subGroupCode,
                purpose,
                true);

        string newName =
            LedgerName(
                newParent.SubGroup.SubGroupName,
                entity.BrandName);

        GeneralLedgerEntity? sameName =
            await _context
                .Set<GeneralLedgerEntity>()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.AccountSubGroupId ==
                        newParent.SubGroup.AccountSubGroupId
                        &&
                        x.LedgerName ==
                        newName
                        &&
                        !x.IsDeleted
                );

        if
        (
            sameName != null
        )
        {
            // Another live brand must not own it already
            bool owned =
                await _context
                    .Set<BrandManagementEntity>()
                    .AsNoTracking()
                    .AnyAsync
                    (
                        x =>
                            x.BrandManagementId != entity.BrandManagementId
                            &&
                            !x.IsDeleted
                            &&
                            (
                                x.OfferAdjustmentLedgerCode == sameName.LedgerCode
                                ||
                                x.EmiClaimLedgerCode == sameName.LedgerCode
                            )
                    );

            if
            (
                owned
            )
            {
                throw new InvalidOperationException(
                    $"Ledger '{newName}' ({sameName.LedgerCode}) already belongs to another brand.");
            }

            sameName.IsActive =
                entity.Status;

            sameName.ModifiedBy =
                userId;

            sameName.ModifiedDate =
                DateTime.UtcNow;

            return (sameName.LedgerCode, newName);
        }

        // Keep a code the brand already had (its ledger was lost),
        // else the next free one
        string newCode =
            code.Length > 0
            &&
            !await _context
                .Set<GeneralLedgerEntity>()
                .AnyAsync(x => x.LedgerCode == code)
                ? code
                : await NextLedgerCodeAsync(
                    newParent,
                    null);

        _context
            .Set<GeneralLedgerEntity>()
            .Add
            (
                new GeneralLedgerEntity
                {
                    AccountClassId =
                        newParent.Class.AccountClassId,

                    AccountGroupId =
                        newParent.Group.AccountGroupId,

                    AccountSubGroupId =
                        newParent.SubGroup.AccountSubGroupId,

                    ClassCode =
                        newParent.Class.ClassCode,

                    Mode =
                        newParent.Class.Mode,

                    GroupCode =
                        newParent.Group.GroupCode,

                    SubGroupCode =
                        newParent.SubGroup.SubGroupCode,

                    LedgerCode =
                        newCode,

                    LedgerName =
                        newName,

                    Remarks =
                        $"Auto : Brand Management ({entity.BrandCode})",

                    IsActive =
                        entity.Status,

                    IsDeleted =
                        false,

                    CreatedBy =
                        userId,

                    CreatedDate =
                        DateTime.UtcNow
                }
            );

        return (newCode, newName);
    }


    //===========================================================
    // Delete / Restore ledgers by code
    //
    // Delete  : every live ledger with one of the codes.
    // Restore : for each code without a live ledger, its most
    //           recently deleted one.
    //===========================================================

    private async Task
        SetLedgersDeletedAsync
        (
            List<string> codes,
            bool deleted,
            long userId
        )
    {
        if
        (
            codes.Count == 0
        )
        {
            return;
        }

        DateTime now =
            DateTime.UtcNow;

        if
        (
            deleted
        )
        {
            foreach
            (
                GeneralLedgerEntity ledger
                in await _context
                    .Set<GeneralLedgerEntity>()
                    .Where
                    (
                        x =>
                            codes.Contains(x.LedgerCode)
                            &&
                            !x.IsDeleted
                    )
                    .ToListAsync()
            )
            {
                ledger.IsDeleted =
                    true;

                ledger.DeletedBy =
                    userId;

                ledger.DeletedDate =
                    now;
            }

            return;
        }

        foreach
        (
            string code
            in codes
        )
        {
            bool live =
                await _context
                    .Set<GeneralLedgerEntity>()
                    .AnyAsync
                    (
                        x =>
                            x.LedgerCode ==
                            code
                            &&
                            !x.IsDeleted
                    );

            if
            (
                live
            )
            {
                continue;
            }

            GeneralLedgerEntity? ledger =
                await _context
                    .Set<GeneralLedgerEntity>()
                    .Where
                    (
                        x =>
                            x.LedgerCode ==
                            code
                            &&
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
                ledger == null
            )
            {
                continue;
            }

            ledger.IsDeleted =
                false;

            ledger.DeletedBy =
                null;

            ledger.DeletedDate =
                null;

            ledger.ModifiedBy =
                userId;

            ledger.ModifiedDate =
                now;
        }
    }


    //===========================================================
    // Sync Ledger Names (on list read)
    //
    // Brand renames are applied on save; this catches renames of
    // the two sub groups. Brands without ledgers yet are left for
    // their next Update (create-if-missing).
    //===========================================================

    private async Task
        SyncLedgerNamesAsync()
    {
        Dictionary<string, string> subGroupNames =
            await _context
                .Set<AccountSubGroupEntity>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        (
                            x.SubGroupCode == OfferAdjustmentSubGroupCode
                            ||
                            x.SubGroupCode == EmiClaimSubGroupCode
                        )
                        &&
                        !x.IsDeleted
                )
                .ToDictionaryAsync
                (
                    x => x.SubGroupCode,
                    x => x.SubGroupName
                );

        if
        (
            subGroupNames.Count == 0
        )
        {
            return;
        }

        List<BrandManagementEntity> brands =
            await _context
                .Set<BrandManagementEntity>()
                .Where
                (
                    x =>
                        !x.IsDeleted
                        &&
                        (
                            x.OfferAdjustmentLedgerCode != ""
                            ||
                            x.EmiClaimLedgerCode != ""
                        )
                )
                .ToListAsync();

        bool changed =
            false;

        foreach
        (
            BrandManagementEntity brand
            in brands
        )
        {
            foreach
            (
                (string subGroupCode, bool isOffer)
                in new[]
                {
                    (OfferAdjustmentSubGroupCode, true),
                    (EmiClaimSubGroupCode, false)
                }
            )
            {
                string code =
                    isOffer
                        ? brand.OfferAdjustmentLedgerCode
                        : brand.EmiClaimLedgerCode;

                if
                (
                    code.Length == 0
                    ||
                    !subGroupNames.TryGetValue(subGroupCode, out string? subGroupName)
                )
                {
                    continue;
                }

                string expected =
                    $"{Clean(subGroupName)} - {Clean(brand.BrandName)}";

                if
                (
                    expected.Length > MaxLedgerNameLength
                    ||
                    expected == (isOffer ? brand.OfferAdjustmentLedgerName : brand.EmiClaimLedgerName)
                )
                {
                    continue;
                }

                GeneralLedgerEntity? ledger =
                    await _context
                        .Set<GeneralLedgerEntity>()
                        .FirstOrDefaultAsync
                        (
                            x =>
                                x.LedgerCode ==
                                code
                                &&
                                !x.IsDeleted
                        );

                if
                (
                    ledger == null
                    ||
                    // the name is taken by another ledger : left as it is
                    await _context
                        .Set<GeneralLedgerEntity>()
                        .AnyAsync
                        (
                            x =>
                                x.AccountSubGroupId ==
                                ledger.AccountSubGroupId
                                &&
                                x.LedgerName ==
                                expected
                                &&
                                !x.IsDeleted
                                &&
                                x.GeneralLedgerId !=
                                ledger.GeneralLedgerId
                        )
                )
                {
                    continue;
                }

                ledger.LedgerName =
                    expected;

                if
                (
                    isOffer
                )
                {
                    brand.OfferAdjustmentLedgerName =
                        expected;
                }
                else
                {
                    brand.EmiClaimLedgerName =
                        expected;
                }

                changed =
                    true;
            }
        }

        if
        (
            changed
        )
        {
            await _context.SaveChangesAsync();
        }
    }


    //===========================================================
    // Motor Bikes Supplier check
    //
    // '' = none. Otherwise a live supplier with Supply Type Motor
    // Bikes; it must be active unless the brand already has it.
    //===========================================================

    private async Task<string>
        CheckMotorBikesSupplierAsync
        (
            string? supplierCode,
            string? savedCode
        )
    {
        string code =
            (supplierCode ?? string.Empty).Trim();

        if
        (
            code.Length == 0
        )
        {
            return string.Empty;
        }

        SupplierEntity? supplier =
            await _context
                .Set<SupplierEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync
                (
                    x =>
                        x.SupplierCode ==
                        code
                        &&
                        !x.IsDeleted
                );

        if
        (
            supplier == null
        )
        {
            throw new InvalidOperationException(
                $"Motor Bikes Supplier '{code}' was not found or is deleted.");
        }

        if
        (
            !string.Equals(
                supplier.SupplyType,
                MotorBikesSupplyType,
                StringComparison.OrdinalIgnoreCase)
        )
        {
            throw new InvalidOperationException(
                $"Supplier '{supplier.DisplayName}' supplies {supplier.SupplyType}, not Motor Bikes.");
        }

        if
        (
            !supplier.IsActive
            &&
            code != (savedCode ?? string.Empty)
        )
        {
            throw new InvalidOperationException(
                $"Supplier '{supplier.DisplayName}' is inactive. Select another supplier.");
        }

        return supplier.SupplierCode;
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
            .Set<BrandManagementEntity>()
            .AnyAsync
            (
                x =>
                    x.BrandManagementId ==
                    id
                    &&
                    !x.IsDeleted
            );
    }
}