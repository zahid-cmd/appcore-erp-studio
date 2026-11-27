// PAGE-CLONED : Company -> Color Management (cleaned: Wings leftovers removed)
//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.Settings.ProductSettings;
using AppCore.Application.Settings.ProductSettings.ColorManagement.DTOs;

using ColorManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ColorManagement;

using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Persistence.Paging;
using AppCore.Application.Common.Paging;

using AppCore.Domain.Common;

using AppCore.Infrastructure.CodeMaster;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.Settings.ProductSettings;


//===============================================================
// ColorManagement Repository
//===============================================================

public class ColorManagementRepository : IColorManagementRepository
{
    //===========================================================
    // Private Fields
    //===========================================================

    private readonly AppDbContext _context;


    //===========================================================
    // Constructor
    //===========================================================

    public ColorManagementRepository(
        AppDbContext context)
    {
        _context =
            context;
    }


    //===========================================================
    // ColorManagement Query
    //===========================================================

    private IQueryable<ColorManagementDto> ColorManagementQuery()
    {
        return _context
            .Set<ColorManagementEntity>()

            .AsNoTracking()

            .Where
            (
                x =>
                    !x.IsDeleted
            )

            .Select
            (
                x =>
                    new ColorManagementDto
                    {
                        ColorManagementId =
                            x.ColorManagementId,

                        PublicId =
                            x.PublicId,

                        ColorCode =
                            x.ColorCode,

                        ColorName =
                            x.ColorName,

                        FirstColorId =
                            x.FirstColorId,

                        SecondColorId =
                            x.SecondColorId,

                        ColorHex =
                            x.ColorHex,

                        Remarks =
                            x.Remarks,

                        Status =
                            x.Status,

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

    public async Task<List<ColorManagementDto>>
        GetAllAsync()
    {
        return await ColorManagementQuery()

            .OrderBy
            (
                x =>
                    x.ColorCode
            )

            .ToListAsync();
    }


    //===========================================================
    // Get Paged (the list page)
    //
    // Filters and search on the list query, the counts for the
    // summary line, then the status, the total and one page.
    //===========================================================

    private SortMap<ColorManagementDto> ListSorts()
    {
        return new SortMap<ColorManagementDto>("ColorCode")
            .Add("ColorCode", x => x.ColorCode)
            .Add("ColorName", x => x.ColorName)
            .Add("Status", x => x.Status)
            .Tie(x => x.ColorManagementId);
    }

    public async Task<PagedResult<ColorManagementDto>>
        GetPagedAsync
        (
            ColorManagementPageRequest request
        )
    {
        IQueryable<ColorManagementDto> query =
            ColorManagementQuery();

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
                        EF.Functions.ILike(x.ColorCode, like) ||
                        EF.Functions.ILike(x.ColorName, like) ||
                        EF.Functions.ILike(x.Remarks, like)
                );
        }

        //-------------------------------------------------------
        // Palette : single colours / two-colours (2026-11-21)
        //-------------------------------------------------------

        string palette =
            (request.Palette ?? string.Empty)
                .Trim()
                .ToLowerInvariant();

        if (palette == "single")
        {
            query =
                query.Where(x => x.FirstColorId == null || x.SecondColorId == null);
        }
        else if (palette == "two")
        {
            query =
                query.Where(x => x.FirstColorId != null && x.SecondColorId != null);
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

        List<ColorManagementDto> rows =
            await ListSorts()
                .Apply(query, request)
                .Page(request)
                .ToListAsync();

        return new PagedResult<ColorManagementDto>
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
            .Set<ColorManagementEntity>()
            .AsNoTracking()
            .Where(x => !x.IsDeleted && x.PublicId == publicId)
            .Select(x => (long?)x.ColorManagementId)
            .FirstOrDefaultAsync();
    }


    //===========================================================
    // Get By Id
    //===========================================================

    public async Task<ColorManagementDto?>
        GetByIdAsync
        (
            long id
        )
    {
        return await ColorManagementQuery()

            .FirstOrDefaultAsync
            (
                x =>
                    x.ColorManagementId ==
                    id
            );
    }


    //===========================================================
    // Get Next Code
    //===========================================================

    public async Task<string>
        GetNextCodeAsync()
    {
        List<string> existingCodes =
            await _context.Set<ColorManagementEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .Select(x => x.ColorCode)
                .ToListAsync();

        int highest = 0;

        foreach (string code in existingCodes)
        {
            if (string.IsNullOrWhiteSpace(code)) continue;

            string[] parts = code.Split('-', StringSplitOptions.RemoveEmptyEntries);

            if (parts.Length != 2) continue;

            if (!string.Equals(parts[0].Trim(), "CLR", StringComparison.OrdinalIgnoreCase)) continue;

            if (int.TryParse(parts[1].Trim(), out int sequenceNo) && sequenceNo > highest)
                highest = sequenceNo;
        }

        return CodeGenerator.GenerateColorManagementCode(highest + 1);
    }


    //===========================================================
    // Get Defaults
    //===========================================================

    public async Task<ColorManagementDefaultsDto>
        GetDefaultsAsync()
    {
        return new ColorManagementDefaultsDto
        {
            Code =
                await GetNextCodeAsync()
        };
    }


    //===========================================================
    // Two-color (2026-11-21, owner's rules)
    //
    //   - a two-color is made of two DIFFERENT single colors
    //   - its name is "<first> <second>", in the order picked
    //   - the same pair exists once : Black Blue = Blue Black
    //   - a single color cannot be typed as two colors
    //     ("Black/Blue", "Blue-Black", "Black & Blue") when both
    //     exist : the two-color entry is used for that
    //===========================================================

    private static bool IsPair(long? first, long? second)
        => first is > 0 || second is > 0;

    private static string Squeeze(string? value)
        => string.Join(
            " ",
            (value ?? string.Empty).Split(' ', StringSplitOptions.RemoveEmptyEntries));

    // "Black / Blue", "black-blue", "Black & Blue" -> black blue
    private static string[] NameWords(string name)
    {
        string plain =
            new string(
                name.Select(c => char.IsLetterOrDigit(c) ? char.ToLowerInvariant(c) : ' ').ToArray());

        return plain
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(w => w != "and")
            .ToArray();
    }

    private async Task<bool> PartOfAnyAsync(long colorId)
    {
        return await _context
            .Set<ColorManagementEntity>()
            .AsNoTracking()
            .AnyAsync(x => !x.IsDeleted && (x.FirstColorId == colorId || x.SecondColorId == colorId));
    }

    // The name to save. currentName = the saved name on an update
    // (a name that is not changed is not checked again, so colors
    // typed before this rule can still be edited).
    // The shade as #RRGGBB (upper case); anything else = none
    private static string CleanHex(string? value)
    {
        string hex =
            (value ?? string.Empty).Trim().ToUpperInvariant();

        return hex.Length == 7
               && hex[0] == '#'
               && hex.Skip(1).All(Uri.IsHexDigit)
            ? hex
            : string.Empty;
    }

    private async Task<string> ColorNameAsync
    (
        string? typedName,
        long? firstId,
        long? secondId,
        long excludeId,
        string? currentName
    )
    {
        List<ColorManagementEntity> singles =
            await _context
                .Set<ColorManagementEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.FirstColorId == null && x.SecondColorId == null && x.ColorManagementId != excludeId)
                .ToListAsync();

        //-------------------------------------------------------
        // Two-color
        //-------------------------------------------------------

        if (IsPair(firstId, secondId))
        {
            if (firstId is not > 0 || secondId is not > 0)
            {
                throw new InvalidOperationException(
                    "A two-color needs both colors : pick the first and the second color.");
            }

            if (firstId == secondId)
            {
                throw new InvalidOperationException(
                    "The two colors must be different.");
            }

            ColorManagementEntity first =
                singles.FirstOrDefault(x => x.ColorManagementId == firstId)
                ?? throw new InvalidOperationException("The first color was not found among the single colors.");

            ColorManagementEntity second =
                singles.FirstOrDefault(x => x.ColorManagementId == secondId)
                ?? throw new InvalidOperationException("The second color was not found among the single colors.");

            ColorManagementEntity? same =
                await _context
                    .Set<ColorManagementEntity>()
                    .AsNoTracking()
                    .FirstOrDefaultAsync(
                        x =>
                            !x.IsDeleted
                            && x.ColorManagementId != excludeId
                            && ((x.FirstColorId == firstId && x.SecondColorId == secondId)
                                || (x.FirstColorId == secondId && x.SecondColorId == firstId)));

            if (same != null)
            {
                throw new InvalidOperationException(
                    $"This color already exists as '{same.ColorName}' ({same.ColorCode}).");
            }

            return $"{first.ColorName} {second.ColorName}";
        }

        //-------------------------------------------------------
        // Single color
        //-------------------------------------------------------

        string name =
            Squeeze(typedName);

        if (name.Length == 0)
        {
            throw new InvalidOperationException(
                "Color name is required."
            );
        }

        if (currentName != null && string.Equals(Squeeze(currentName), name, StringComparison.OrdinalIgnoreCase))
        {
            return name;
        }

        // typed as two colors that both exist ?
        string[] words =
            NameWords(name);

        Dictionary<string, ColorManagementEntity> byWords =
            new();

        foreach (ColorManagementEntity single in singles)
        {
            byWords.TryAdd(string.Join(" ", NameWords(single.ColorName)), single);
        }

        for (int cut = 1; cut < words.Length; cut++)
        {
            string left =
                string.Join(" ", words.Take(cut));

            string right =
                string.Join(" ", words.Skip(cut));

            if (byWords.TryGetValue(left, out ColorManagementEntity? a)
                && byWords.TryGetValue(right, out ColorManagementEntity? b)
                && a.ColorManagementId != b.ColorManagementId)
            {
                throw new InvalidOperationException(
                    $"'{name}' is two colors ({a.ColorName} and {b.ColorName}). Save it as a Two-color instead of typing the name.");
            }
        }

        return name;
    }

    // A single color was renamed : its two-colors are named again
    private async Task RenamePairsAsync
    (
        ColorManagementEntity changed,
        long userId
    )
    {
        List<ColorManagementEntity> pairs =
            await _context
                .Set<ColorManagementEntity>()
                .Where(
                    x =>
                        !x.IsDeleted
                        && (x.FirstColorId == changed.ColorManagementId || x.SecondColorId == changed.ColorManagementId))
                .ToListAsync();

        if (pairs.Count == 0)
        {
            return;
        }

        List<long> ids =
            pairs.SelectMany(x => new[] { x.FirstColorId ?? 0, x.SecondColorId ?? 0 }).Distinct().ToList();

        Dictionary<long, string> names =
            await _context
                .Set<ColorManagementEntity>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.ColorManagementId))
                .ToDictionaryAsync(x => x.ColorManagementId, x => x.ColorName);

        names[changed.ColorManagementId] =
            changed.ColorName;

        foreach (ColorManagementEntity pair in pairs)
        {
            string first =
                names.GetValueOrDefault(pair.FirstColorId ?? 0, string.Empty);

            string second =
                names.GetValueOrDefault(pair.SecondColorId ?? 0, string.Empty);

            string newName =
                Squeeze($"{first} {second}");

            await EnsureUniqueAsync(
                pair.ColorCode,
                newName,
                pair.ColorManagementId);

            pair.ColorName =
                newName;

            pair.ModifiedBy =
                userId;

            pair.ModifiedDate =
                DateTime.UtcNow;
        }
    }

    //===========================================================
    // Duplicate Check (code / name, deleted rows ignored)
    //===========================================================

    private async Task EnsureUniqueAsync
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


        bool codeTaken =
            await _context
                .Set<ColorManagementEntity>()
                .AsNoTracking()
                .AnyAsync
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.ColorManagementId != excludeId
                        &&
                        x.ColorCode.ToLower() == codeKey
                );

        if
        (
            codeTaken
        )
        {
            throw new InvalidOperationException(
                $"Color code '{code}' already exists."
            );
        }


        bool nameTaken =
            await _context
                .Set<ColorManagementEntity>()
                .AsNoTracking()
                .AnyAsync
                (
                    x =>
                        !x.IsDeleted
                        &&
                        x.ColorManagementId != excludeId
                        &&
                        x.ColorName.ToLower() == nameKey
                );

        if
        (
            nameTaken
        )
        {
            throw new InvalidOperationException(
                $"Color '{name}' already exists."
            );
        }
    }


    //===========================================================
    // Create
    //===========================================================

    public async Task<long>
        CreateAsync
        (
            CreateColorManagementDto dto,

            long userId
        )
    {
        string colorManagementCode =
            dto.ColorCode?.Trim()
            ??
            string.Empty;


        if
        (
            string.IsNullOrWhiteSpace(colorManagementCode)
        )
        {
            colorManagementCode =
                await GetNextCodeAsync();
        }


        // a single color : the typed name. a two-color : built
        // from its two colors
        string colorName =
            await ColorNameAsync(
                dto.ColorName,
                dto.FirstColorId,
                dto.SecondColorId,
                0,
                null);

        await EnsureUniqueAsync(
            colorManagementCode,
            colorName,
            0
        );


        ColorManagementEntity entity =
            new ColorManagementEntity
            {
                // Save the generated code when none was sent
                ColorCode =
                    colorManagementCode,

                ColorName =
                    colorName,

                FirstColorId =
                    IsPair(dto.FirstColorId, dto.SecondColorId) ? dto.FirstColorId : null,

                SecondColorId =
                    IsPair(dto.FirstColorId, dto.SecondColorId) ? dto.SecondColorId : null,

                ColorHex =
                    IsPair(dto.FirstColorId, dto.SecondColorId) ? string.Empty : CleanHex(dto.ColorHex),

                Remarks =
                    dto.Remarks?.Trim()
                    ??
                    string.Empty,

                Status =
                    dto.Status,

                IsDeleted =
                    false,

                CreatedBy =
                    userId,

                CreatedDate =
                    DateTime.UtcNow
            };


        _context
            .Set<ColorManagementEntity>()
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
                    "Product Settings",

                EntityName =
                    "ColorManagement",

                EntityId =
                    entity.ColorManagementId,

                ActivityType =
                    "Create",

                ActivityTitle =
                    "Color Created",

                ActivityDescription =
                    $"Color '{entity.ColorName}' created.",

                PerformedBy =
                    userId,

                PerformedByName =
                    "System",

                PerformedDate =
                    DateTime.UtcNow
            }
        );


        await _context.SaveChangesAsync();


        return entity.ColorManagementId;
    }


    //===========================================================
    // Update
    //===========================================================

    public async Task
        UpdateAsync
        (
            UpdateColorManagementDto dto,

            long userId
        )
    {
        ColorManagementEntity? entity =

            await _context
                .Set<ColorManagementEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.ColorManagementId ==
                        dto.ColorManagementId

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
                "Color not found."
            );
        }


        string colorCode =
            string.IsNullOrWhiteSpace(dto.ColorCode)
                ? entity.ColorCode
                : dto.ColorCode.Trim();

        bool pair =
            IsPair(dto.FirstColorId, dto.SecondColorId);

        // a single color that two-colors are made of stays single
        if (pair && await PartOfAnyAsync(entity.ColorManagementId))
        {
            throw new InvalidOperationException(
                $"'{entity.ColorName}' is used in two-color colors, so it must stay a single color.");
        }

        string colorName =
            await ColorNameAsync(
                dto.ColorName,
                dto.FirstColorId,
                dto.SecondColorId,
                entity.ColorManagementId,
                entity.ColorName);

        await EnsureUniqueAsync(
            colorCode,
            colorName,
            entity.ColorManagementId
        );

        bool renamed =
            !string.Equals(entity.ColorName, colorName, StringComparison.Ordinal);

        entity.ColorCode =
            colorCode;

        entity.ColorName =
            colorName;

        entity.FirstColorId =
            pair ? dto.FirstColorId : null;

        entity.SecondColorId =
            pair ? dto.SecondColorId : null;

        entity.ColorHex =
            pair ? string.Empty : CleanHex(dto.ColorHex);

        // the two-colors made of this color follow its new name
        if (renamed && !pair)
        {
            await RenamePairsAsync(
                entity,
                userId);
        }

        entity.Remarks =
            dto.Remarks?.Trim()
            ??
            string.Empty;

        entity.Status =
            dto.Status;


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
                    "Product Settings",

                EntityName =
                    "ColorManagement",

                EntityId =
                    entity.ColorManagementId,

                ActivityType =
                    "Update",

                ActivityTitle =
                    "Color Updated",

                ActivityDescription =
                    $"Color '{entity.ColorName}' updated.",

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
        //===========================================================
        // Resolve ColorManagement
        //===========================================================

        ColorManagementEntity? entity =

            await _context
                .Set<ColorManagementEntity>()

                .FirstOrDefaultAsync
                (
                    x =>

                        x.ColorManagementId ==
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
                "Color not found."
            );
        }


        // a color that two-colors are made of cannot go
        string? usedIn =
            await _context
                .Set<ColorManagementEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && (x.FirstColorId == id || x.SecondColorId == id))
                .Select(x => x.ColorName)
                .FirstOrDefaultAsync();

        if (usedIn != null)
        {
            throw new InvalidOperationException(
                $"'{entity.ColorName}' cannot be deleted : the two-color '{usedIn}' is made of it.");
        }

        //===========================================================
        // Soft Delete ColorManagement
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
                    "Product Settings",

                EntityName =
                    "ColorManagement",

                EntityId =
                    entity.ColorManagementId,

                ActivityType =
                    "Delete",

                ActivityTitle =
                    "Color Deleted",

                ActivityDescription =
                    $"Color '{entity.ColorName}' deleted.",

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
        ColorManagementEntity? entity =

            await _context
                .Set<ColorManagementEntity>()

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


        //===========================================================
        // Restore Blocked : an active color now uses the same
        // code or name
        //===========================================================

        try
        {
            await EnsureUniqueAsync(
                entity.ColorCode,
                entity.ColorName,
                entity.ColorManagementId
            );
        }
        catch
        (
            InvalidOperationException ex
        )
        {
            throw new InvalidOperationException(
                $"Color '{entity.ColorName}' cannot be restored. {ex.Message}"
            );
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
                    "Product Settings",

                EntityName =
                    "ColorManagement",

                EntityId =
                    entity.ColorManagementId,

                ActivityType =
                    "Restore",

                ActivityTitle =
                    "Color Restored",

                ActivityDescription =
                    $"Color '{entity.ColorName}' restored.",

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
        return await _context
            .Set<ColorManagementEntity>()

            .AnyAsync
            (
                x =>

                    x.ColorManagementId ==
                    id

                    &&

                    !x.IsDeleted
            );
    }
}