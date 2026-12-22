//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.ServiceOperations;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.ServiceOperations;
using AppCore.Domain.Entities.Settings.AccountSettings;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.ServiceOperations;


//===============================================================
// Service Cafe : item categories, item sub categories and cafe
// items (hand-written, owner 2026-12-19; NEVER run Code Sync;
// tables made by ServiceCafe_Engine.sql)
//
// The code format and the accounts of the other products, without
// Work In Progress :
//
//   Item Category      CIT-nnn             one Account Group in
//                                          Inventory, COGS and sales
//   Item Sub Category  CIT-nnn-sss         one Account Sub Group in
//                                          each of the three
//   Cafe Item          CIT-nnn-sss-nnnnn   one General Ledger in
//                                          each of the three
//
//   Inventory   INV-ccc-ggg  / -sss / -nnnnn   class by Class Type
//   COGS        COGS-ccc-ggg / -sss / -nnnnn   class by Class Type
//   Sales       GRP-ccc-ggg  SUB-ccc-ggg-sss  GLR-ccc-ggg-sss-nnnnn
//               class : an 'Account' class with Statement Type
//               Income, the one of business line Service first (by
//               its settings, never by its name)
//
// ggg (Inventory, COGS) : highest group number of the Inventory,
// Work In Progress and COGS classes + 1, so it never meets a number
// of a Product Category. The sales group has its own next number in
// its class. sss and nnnnn are the same in the three. No number is
// used twice (deleted rows count).
//
// Names : "<prefix> - Cafe Items - <category>", "<prefix> - <sub
// category>", "<prefix> - <item code> - <item>"; prefix INV / COGS
// / Sales. Every account follows its record : name, active, deleted.
// Code and parent never change after the first save.
//===============================================================

public class CafeItemsRepository
    : ICafeItemsRepository
{
    private const string CodePrefix = "CIT";

    private const string Entity = "Cafe Item";

    private const string TypeName = "Cafe Items";

    private const string InventoryType = "Inventory";

    private const string WipType = "Work In Progress";

    private const string CogsType = "Cost of Goods Sold";

    private const string SalesPrefix = "Sales";

    private readonly AppDbContext _context;

    public CafeItemsRepository(AppDbContext context)
    {
        _context = context;
    }

    private DbSet<CafeItems> Items => _context.Set<CafeItems>();

    private DbSet<CafeCategories> Categories => _context.Set<CafeCategories>();

    private DbSet<CafeSubCategories> SubCategories => _context.Set<CafeSubCategories>();

    private DbSet<AccountGroup> Groups => _context.Set<AccountGroup>();

    private DbSet<AccountSubGroup> SubGroups => _context.Set<AccountSubGroup>();

    private DbSet<GeneralLedgers> Ledgers => _context.Set<GeneralLedgers>();

    //===========================================================
    // Helpers
    //===========================================================

    // "CIT-001-002" -> 2
    private static int LastNo(string? code)
    {
        string[] parts = (code ?? string.Empty).Trim().Split('-', StringSplitOptions.RemoveEmptyEntries);

        return parts.Length > 0 && int.TryParse(parts[^1], out int number) ? number : 0;
    }

    private static int Highest(IEnumerable<string> codes) =>
        codes.Select(LastNo).DefaultIfEmpty(0).Max();

    private static string Cut(string text, int max) =>
        text.Length > max ? text.Substring(0, max) : text;

    // INV / COGS : the prefix of the class, else of its code
    private static string PrefixOf(AccountClass accountClass)
    {
        string prefix = (accountClass.ClassPrefix ?? string.Empty).Trim().ToUpperInvariant();

        return prefix.Length > 0
            ? prefix
            : (accountClass.ClassCode ?? string.Empty).Split('-')[0].Trim().ToUpperInvariant();
    }

    private sealed class CafeClasses
    {
        public AccountClass Inventory { get; init; } = null!;

        public AccountClass Cogs { get; init; } = null!;

        public AccountClass Sales { get; init; } = null!;

        // Inventory, Work In Progress and COGS : one group numbering
        public List<long> NumberingClassIds { get; init; } = new();
    }

    private async Task<CafeClasses> ClassesAsync()
    {
        List<AccountClass> all =
            await _context.Set<AccountClass>().AsNoTracking().Where(x => !x.IsDeleted).ToListAsync();

        AccountClass Pick(string type)
        {
            AccountClass found =
                all.FirstOrDefault(x => x.ClassType == type)
                ?? throw new InvalidOperationException($"No '{type}' Account Class found. Create it on the Account Classes page first.");

            if (!found.IsActive)
            {
                throw new InvalidOperationException($"The '{type}' Account Class ({found.ClassCode}) is inactive.");
            }

            return found;
        }

        AccountClass sales =
            all.Where(x => x.IsActive && x.ClassType == "Account" && x.StatementType == StatementTypes.Income)
                .OrderByDescending(x => x.BusinessLine == BusinessLines.Service)
                .ThenBy(x => x.ClassCode)
                .FirstOrDefault()
            ?? throw new InvalidOperationException("No income Account Class found. Create an 'Account' class with Statement Type Income and Business Line Service on the Account Classes page first.");

        return new CafeClasses
        {
            Inventory = Pick(InventoryType),
            Cogs = Pick(CogsType),
            Sales = sales,
            NumberingClassIds =
                all.Where(x => x.ClassType == InventoryType || x.ClassType == WipType || x.ClassType == CogsType)
                    .Select(x => x.AccountClassId)
                    .ToList()
        };
    }

    private static string GroupName(string prefix, string categoryName) =>
        Cut($"{prefix} - {TypeName} - {categoryName}", 200);

    private static string SubGroupName(string prefix, string subCategoryName) =>
        Cut($"{prefix} - {subCategoryName}", 200);

    private static string LedgerName(string prefix, string itemCode, string itemName) =>
        Cut($"{prefix} - {itemCode} - {itemName}", 200);

    // GRP-007-012 -> SUB-007-012-003 ; SUB-007-012-003 -> GLR-007-012-003-00001
    private static string Below(string prefix, string parentCode, string number)
    {
        int dash = parentCode.IndexOf('-');

        return $"{prefix}{(dash < 0 ? string.Empty : parentCode.Substring(dash))}-{number}";
    }

    //===========================================================
    // Read
    //===========================================================

    public async Task<CafeItemsSetupDto> GetSetupAsync()
    {
        List<CafeCategories> categories =
            await Categories.AsNoTracking().Where(x => !x.IsDeleted).OrderBy(x => x.Code).ToListAsync();

        List<CafeSubCategories> subs =
            await SubCategories.AsNoTracking().Where(x => !x.IsDeleted).OrderBy(x => x.Code).ToListAsync();

        List<CafeItems> items =
            await Items.AsNoTracking().Where(x => !x.IsDeleted).OrderBy(x => x.Code).ToListAsync();

        Dictionary<long, CafeCategories> categoryOf = categories.ToDictionary(x => x.CafeCategoryId);

        Dictionary<long, CafeSubCategories> subOf = subs.ToDictionary(x => x.CafeSubCategoryId);

        return new CafeItemsSetupDto
        {
            Categories =
                categories
                    .Select(x => ToDto(x, subs.Count(s => s.CafeCategoryId == x.CafeCategoryId)))
                    .ToList(),
            SubCategories =
                subs
                    .Select(x => ToDto(x, categoryOf.GetValueOrDefault(x.CafeCategoryId), items.Count(i => i.CafeSubCategoryId == x.CafeSubCategoryId)))
                    .ToList(),
            Items =
                items
                    .Select(x => ToDto(x, categoryOf.GetValueOrDefault(x.CafeCategoryId), subOf.GetValueOrDefault(x.CafeSubCategoryId)))
                    .ToList()
        };
    }

    private static CafeCategoryDto ToDto(CafeCategories x, int subCount) =>
        new CafeCategoryDto
        {
            CafeCategoryId = x.CafeCategoryId,
            PublicId = x.PublicId,
            Code = x.Code,
            Name = x.Name,
            InventoryGroupCode = x.InventoryGroupCode,
            CogsGroupCode = x.CogsGroupCode,
            SalesGroupCode = x.SalesGroupCode,
            Remarks = x.Remarks,
            IsActive = x.IsActive,
            SubCategoryCount = subCount
        };

    private static CafeSubCategoryDto ToDto(CafeSubCategories x, CafeCategories? category, int itemCount) =>
        new CafeSubCategoryDto
        {
            CafeSubCategoryId = x.CafeSubCategoryId,
            PublicId = x.PublicId,
            CafeCategoryId = x.CafeCategoryId,
            CategoryCode = category?.Code ?? string.Empty,
            CategoryName = category?.Name ?? string.Empty,
            Code = x.Code,
            Name = x.Name,
            InventorySubGroupCode = x.InventorySubGroupCode,
            CogsSubGroupCode = x.CogsSubGroupCode,
            SalesSubGroupCode = x.SalesSubGroupCode,
            Remarks = x.Remarks,
            IsActive = x.IsActive,
            ItemCount = itemCount
        };

    private static CafeItemDto ToDto(CafeItems x, CafeCategories? category, CafeSubCategories? sub) =>
        new CafeItemDto
        {
            CafeItemId = x.CafeItemId,
            PublicId = x.PublicId,
            CafeCategoryId = x.CafeCategoryId,
            CafeSubCategoryId = x.CafeSubCategoryId,
            CategoryName = category?.Name ?? string.Empty,
            SubCategoryName = sub?.Name ?? string.Empty,
            Code = x.Code,
            Name = x.Name,
            UnitName = x.UnitName,
            SalePrice = x.SalePrice,
            VatPercent = x.VatPercent,
            IsStockItem = x.IsStockItem,
            IsWelcomeDrink = x.IsWelcomeDrink,
            IsOneDayValidity = x.IsOneDayValidity,
            InventoryLedgerCode = x.InventoryLedgerCode,
            CogsLedgerCode = x.CogsLedgerCode,
            SalesLedgerCode = x.SalesLedgerCode,
            Remarks = x.Remarks,
            IsActive = x.IsActive
        };

    //===========================================================
    // Next numbers (deleted rows count : no number is used twice)
    //===========================================================

    private async Task<int> NextCategoryNoAsync() =>
        Highest(await Categories.AsNoTracking().Select(x => x.Code).ToListAsync()) + 1;

    private async Task<int> NextSubNoAsync(CafeCategories category)
    {
        string[] groupCodes = { category.InventoryGroupCode, category.CogsGroupCode, category.SalesGroupCode };

        List<string> codes =
            await SubCategories.AsNoTracking().Where(x => x.CafeCategoryId == category.CafeCategoryId).Select(x => x.Code).ToListAsync();

        codes.AddRange(
            await SubGroups.AsNoTracking().Where(x => groupCodes.Contains(x.GroupCode)).Select(x => x.SubGroupCode).ToListAsync());

        return Highest(codes) + 1;
    }

    private async Task<int> NextItemNoAsync(CafeSubCategories sub)
    {
        string[] subGroupCodes = { sub.InventorySubGroupCode, sub.CogsSubGroupCode, sub.SalesSubGroupCode };

        List<string> codes =
            await Items.AsNoTracking().Where(x => x.CafeSubCategoryId == sub.CafeSubCategoryId).Select(x => x.Code).ToListAsync();

        codes.AddRange(
            await Ledgers.AsNoTracking().Where(x => subGroupCodes.Contains(x.SubGroupCode)).Select(x => x.LedgerCode).ToListAsync());

        return Highest(codes) + 1;
    }

    public async Task<CafeNextCodeDto> NextCodeAsync(string kind, Guid? parentPublicId)
    {
        string what = (kind ?? string.Empty).Trim().ToLowerInvariant();

        if (what == "category")
        {
            return new CafeNextCodeDto { Code = $"{CodePrefix}-{await NextCategoryNoAsync():D3}" };
        }

        if (what == "sub-category")
        {
            CafeCategories? category =
                await Categories.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == parentPublicId && !x.IsDeleted);

            return new CafeNextCodeDto
            {
                Code = category == null ? string.Empty : $"{category.Code}-{await NextSubNoAsync(category):D3}"
            };
        }

        CafeSubCategories? sub =
            await SubCategories.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == parentPublicId && !x.IsDeleted);

        return new CafeNextCodeDto
        {
            Code = sub == null ? string.Empty : $"{sub.Code}-{await NextItemNoAsync(sub):D5}"
        };
    }

    //===========================================================
    // Item Category : three Account Groups
    //===========================================================

    public async Task<CafeCategoryDto> SaveCategoryAsync(Guid? publicId, CafeCategoryDto dto, long userId)
    {
        string name = Ws.Clean(dto.Name, 100, "Category name");

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Category name is required.");
        }

        if (await Categories.AsNoTracking().AnyAsync(x => !x.IsDeleted && x.PublicId != (publicId ?? Guid.Empty) && x.Name.ToLower() == name.ToLower()))
        {
            throw new InvalidOperationException($"The item categories have \"{name}\" already.");
        }

        CafeClasses classes = await ClassesAsync();

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafeCategories entity;

        if (publicId == null)
        {
            int groupNo =
                Highest(
                    await Groups.AsNoTracking()
                        .Where(x => classes.NumberingClassIds.Contains(x.AccountClassId))
                        .Select(x => x.GroupCode)
                        .ToListAsync()) + 1;

            int salesNo =
                Highest(
                    await Groups.AsNoTracking()
                        .Where(x => x.AccountClassId == classes.Sales.AccountClassId)
                        .Select(x => x.GroupCode)
                        .ToListAsync()) + 1;

            entity =
                new CafeCategories
                {
                    Code = $"{CodePrefix}-{await NextCategoryNoAsync():D3}",
                    InventoryGroupCode = $"{PrefixOf(classes.Inventory)}-{LastNo(classes.Inventory.ClassCode):D3}-{groupNo:D3}",
                    CogsGroupCode = $"{PrefixOf(classes.Cogs)}-{LastNo(classes.Cogs.ClassCode):D3}-{groupNo:D3}",
                    SalesGroupCode = $"GRP-{LastNo(classes.Sales.ClassCode):D3}-{salesNo:D3}",
                    IsDeleted = false,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            Categories.Add(entity);
        }
        else
        {
            entity =
                await Categories.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
                ?? throw new KeyNotFoundException("The item category was not found.");

            entity.ModifiedBy = userId;
            entity.ModifiedDate = now;
        }

        entity.Name = name;
        entity.Remarks = Ws.Clean(dto.Remarks, 500, "Remarks");
        entity.IsActive = dto.IsActive;

        var accounts =
            new[]
            {
                new { Class = classes.Inventory, Code = entity.InventoryGroupCode, Name = GroupName(PrefixOf(classes.Inventory), name) },
                new { Class = classes.Cogs, Code = entity.CogsGroupCode, Name = GroupName(PrefixOf(classes.Cogs), name) },
                new { Class = classes.Sales, Code = entity.SalesGroupCode, Name = GroupName(SalesPrefix, name) }
            };

        foreach (var account in accounts)
        {
            AccountGroup? group = await Groups.FirstOrDefaultAsync(x => x.GroupCode == account.Code && !x.IsDeleted);

            if (group == null)
            {
                Groups.Add(
                    new AccountGroup
                    {
                        AccountClassId = account.Class.AccountClassId,
                        ClassCode = account.Class.ClassCode,
                        Mode = account.Class.Mode,
                        GroupCode = account.Code,
                        GroupName = account.Name,
                        AllowManualSubGroup = false,
                        Remarks = $"System generated from Cafe Item Category {entity.Code}.",
                        IsActive = entity.IsActive,
                        IsDeleted = false,
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }
            else if (group.GroupName != account.Name || group.IsActive != entity.IsActive)
            {
                group.GroupName = account.Name;
                group.IsActive = entity.IsActive;
                group.ModifiedBy = userId;
                group.ModifiedDate = now;
            }
        }

        await _context.SaveChangesAsync();

        Ws.AddHistory(
            _context,
            Entity,
            entity.CafeCategoryId,
            publicId == null ? "Create" : "Update",
            publicId == null ? "Item Category Created" : "Item Category Updated",
            $"{entity.Code} {entity.Name}; groups {entity.InventoryGroupCode}, {entity.CogsGroupCode}, {entity.SalesGroupCode}.{(entity.IsActive ? string.Empty : " Inactive.")}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return ToDto(entity, await SubCategories.AsNoTracking().CountAsync(x => x.CafeCategoryId == entity.CafeCategoryId && !x.IsDeleted));
    }

    public async Task DeleteCategoryAsync(Guid publicId, long userId)
    {
        CafeCategories entity =
            await Categories.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The item category was not found.");

        if (await SubCategories.AsNoTracking().AnyAsync(x => x.CafeCategoryId == entity.CafeCategoryId && !x.IsDeleted))
        {
            throw new InvalidOperationException($"{entity.Code} {entity.Name} has sub categories : delete them first.");
        }

        DateTime now = DateTime.UtcNow;

        string[] codes = { entity.InventoryGroupCode, entity.CogsGroupCode, entity.SalesGroupCode };

        await using var transaction = await _context.Database.BeginTransactionAsync();

        foreach (AccountGroup group in await Groups.Where(x => codes.Contains(x.GroupCode) && !x.IsDeleted).ToListAsync())
        {
            group.IsDeleted = true;
            group.DeletedBy = userId;
            group.DeletedDate = now;
        }

        entity.IsDeleted = true;
        entity.DeletedBy = userId;
        entity.DeletedDate = now;

        Ws.AddHistory(_context, Entity, entity.CafeCategoryId, "Delete", "Item Category Deleted", $"{entity.Code} {entity.Name}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    //===========================================================
    // Item Sub Category : three Account Sub Groups
    //===========================================================

    public async Task<CafeSubCategoryDto> SaveSubCategoryAsync(Guid? publicId, CafeSubCategoryDto dto, long userId)
    {
        string name = Ws.Clean(dto.Name, 100, "Sub category name");

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Sub category name is required.");
        }

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafeSubCategories? entity =
            publicId == null
                ? null
                : await SubCategories.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
                  ?? throw new KeyNotFoundException("The item sub category was not found.");

        long categoryId = entity?.CafeCategoryId ?? dto.CafeCategoryId;

        CafeCategories category =
            await Categories.AsNoTracking().FirstOrDefaultAsync(x => x.CafeCategoryId == categoryId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Choose the item category.");

        if (entity == null && !category.IsActive)
        {
            throw new InvalidOperationException($"{category.Code} {category.Name} is inactive : a new sub category needs an active category.");
        }

        if (await SubCategories.AsNoTracking().AnyAsync(x => !x.IsDeleted && x.CafeCategoryId == categoryId && x.PublicId != (publicId ?? Guid.Empty) && x.Name.ToLower() == name.ToLower()))
        {
            throw new InvalidOperationException($"{category.Name} has the sub category \"{name}\" already.");
        }

        if (entity == null)
        {
            string number = $"{await NextSubNoAsync(category):D3}";

            entity =
                new CafeSubCategories
                {
                    CafeCategoryId = category.CafeCategoryId,
                    Code = $"{category.Code}-{number}",
                    InventorySubGroupCode = $"{category.InventoryGroupCode}-{number}",
                    CogsSubGroupCode = $"{category.CogsGroupCode}-{number}",
                    SalesSubGroupCode = Below("SUB", category.SalesGroupCode, number),
                    IsDeleted = false,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            SubCategories.Add(entity);
        }
        else
        {
            entity.ModifiedBy = userId;
            entity.ModifiedDate = now;
        }

        entity.Name = name;
        entity.Remarks = Ws.Clean(dto.Remarks, 500, "Remarks");
        entity.IsActive = dto.IsActive;

        var accounts =
            new[]
            {
                new { GroupCode = category.InventoryGroupCode, Code = entity.InventorySubGroupCode, Prefix = string.Empty },
                new { GroupCode = category.CogsGroupCode, Code = entity.CogsSubGroupCode, Prefix = string.Empty },
                new { GroupCode = category.SalesGroupCode, Code = entity.SalesSubGroupCode, Prefix = SalesPrefix }
            };

        foreach (var account in accounts)
        {
            AccountGroup group =
                await Groups.AsNoTracking().FirstOrDefaultAsync(x => x.GroupCode == account.GroupCode && !x.IsDeleted)
                ?? throw new InvalidOperationException($"The Account Group {account.GroupCode} of {category.Name} was not found. Save the item category again to make it.");

            // INV / COGS : the first part of the group code
            string prefix = account.Prefix.Length > 0 ? account.Prefix : account.GroupCode.Split('-')[0];

            string subGroupName = SubGroupName(prefix, name);

            AccountSubGroup? subGroup = await SubGroups.FirstOrDefaultAsync(x => x.SubGroupCode == account.Code && !x.IsDeleted);

            if (subGroup == null)
            {
                SubGroups.Add(
                    new AccountSubGroup
                    {
                        AccountClassId = group.AccountClassId,
                        AccountGroupId = group.AccountGroupId,
                        ClassCode = group.ClassCode,
                        Mode = group.Mode,
                        GroupCode = group.GroupCode,
                        SubGroupCode = account.Code,
                        SubGroupName = subGroupName,
                        AllowManualLedger = false,
                        Remarks = $"System generated from Cafe Item Sub Category {entity.Code}.",
                        IsActive = entity.IsActive,
                        IsDeleted = false,
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }
            else if (subGroup.SubGroupName != subGroupName || subGroup.IsActive != entity.IsActive)
            {
                subGroup.SubGroupName = subGroupName;
                subGroup.IsActive = entity.IsActive;
                subGroup.ModifiedBy = userId;
                subGroup.ModifiedDate = now;
            }
        }

        await _context.SaveChangesAsync();

        Ws.AddHistory(
            _context,
            Entity,
            entity.CafeSubCategoryId,
            publicId == null ? "Create" : "Update",
            publicId == null ? "Item Sub Category Created" : "Item Sub Category Updated",
            $"{entity.Code} {entity.Name} under {category.Name}; sub groups {entity.InventorySubGroupCode}, {entity.CogsSubGroupCode}, {entity.SalesSubGroupCode}.{(entity.IsActive ? string.Empty : " Inactive.")}",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return ToDto(entity, category, await Items.AsNoTracking().CountAsync(x => x.CafeSubCategoryId == entity.CafeSubCategoryId && !x.IsDeleted));
    }

    public async Task DeleteSubCategoryAsync(Guid publicId, long userId)
    {
        CafeSubCategories entity =
            await SubCategories.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The item sub category was not found.");

        if (await Items.AsNoTracking().AnyAsync(x => x.CafeSubCategoryId == entity.CafeSubCategoryId && !x.IsDeleted))
        {
            throw new InvalidOperationException($"{entity.Code} {entity.Name} has cafe items : delete them first.");
        }

        DateTime now = DateTime.UtcNow;

        string[] codes = { entity.InventorySubGroupCode, entity.CogsSubGroupCode, entity.SalesSubGroupCode };

        await using var transaction = await _context.Database.BeginTransactionAsync();

        foreach (AccountSubGroup subGroup in await SubGroups.Where(x => codes.Contains(x.SubGroupCode) && !x.IsDeleted).ToListAsync())
        {
            subGroup.IsDeleted = true;
            subGroup.DeletedBy = userId;
            subGroup.DeletedDate = now;
        }

        entity.IsDeleted = true;
        entity.DeletedBy = userId;
        entity.DeletedDate = now;

        Ws.AddHistory(_context, Entity, entity.CafeSubCategoryId, "Delete", "Item Sub Category Deleted", $"{entity.Code} {entity.Name}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    //===========================================================
    // Cafe Item : three General Ledgers
    //===========================================================

    public async Task<CafeItemDto> SaveAsync(Guid? publicId, CafeItemDto dto, long userId)
    {
        string name = Ws.Clean(dto.Name, 150, "Item name");

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Item name is required.");
        }

        string unit = Ws.Clean(dto.UnitName, 30, "Unit");

        if (unit.Length == 0)
        {
            throw new InvalidOperationException("Unit is required (Pcs, Bottle, Cup).");
        }

        if (await Items.AsNoTracking().AnyAsync(x => !x.IsDeleted && x.PublicId != (publicId ?? Guid.Empty) && x.Name.ToLower() == name.ToLower()))
        {
            throw new InvalidOperationException($"The cafe items have \"{name}\" already.");
        }

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        CafeItems entity;

        if (publicId == null)
        {
            entity =
                new CafeItems
                {
                    IsDeleted = false,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            Items.Add(entity);
        }
        else
        {
            entity =
                await Items.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
                ?? throw new KeyNotFoundException("The cafe item was not found.");

            entity.ModifiedBy = userId;
            entity.ModifiedDate = now;
        }

        // The place : locked after the first save. An item of the
        // first version (no category) gets it now.
        bool placed = entity.CafeSubCategoryId > 0;

        long subId = placed ? entity.CafeSubCategoryId : dto.CafeSubCategoryId;

        CafeSubCategories sub =
            await SubCategories.AsNoTracking().FirstOrDefaultAsync(x => x.CafeSubCategoryId == subId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Choose the item category and the item sub category.");

        CafeCategories category =
            await Categories.AsNoTracking().FirstOrDefaultAsync(x => x.CafeCategoryId == sub.CafeCategoryId && !x.IsDeleted)
            ?? throw new InvalidOperationException("The item category of the sub category was not found.");

        if (!placed)
        {
            if (!category.IsActive || !sub.IsActive)
            {
                throw new InvalidOperationException("A new item needs an active item category and an active item sub category.");
            }

            string number = $"{await NextItemNoAsync(sub):D5}";

            entity.CafeCategoryId = category.CafeCategoryId;
            entity.CafeSubCategoryId = sub.CafeSubCategoryId;
            entity.Code = $"{sub.Code}-{number}";
            entity.InventoryLedgerCode = $"{sub.InventorySubGroupCode}-{number}";
            entity.CogsLedgerCode = $"{sub.CogsSubGroupCode}-{number}";
            entity.SalesLedgerCode = Below("GLR", sub.SalesSubGroupCode, number);
        }

        entity.Name = name;
        entity.UnitName = unit;

        // the sale price is set on the Price Setup tab, never here
        entity.IsStockItem = dto.IsStockItem;
        entity.IsWelcomeDrink = dto.IsWelcomeDrink;

        // nothing is left at the day end of an item without stock
        entity.IsOneDayValidity = dto.IsStockItem && dto.IsOneDayValidity;
        entity.Remarks = Ws.Clean(dto.Remarks, 500, "Remarks");
        entity.IsActive = dto.IsActive;

        var accounts =
            new[]
            {
                new { SubGroupCode = sub.InventorySubGroupCode, Code = entity.InventoryLedgerCode, Prefix = string.Empty },
                new { SubGroupCode = sub.CogsSubGroupCode, Code = entity.CogsLedgerCode, Prefix = string.Empty },
                new { SubGroupCode = sub.SalesSubGroupCode, Code = entity.SalesLedgerCode, Prefix = SalesPrefix }
            };

        foreach (var account in accounts)
        {
            AccountSubGroup subGroup =
                await SubGroups.AsNoTracking().FirstOrDefaultAsync(x => x.SubGroupCode == account.SubGroupCode && !x.IsDeleted)
                ?? throw new InvalidOperationException($"The Account Sub Group {account.SubGroupCode} of {sub.Name} was not found. Save the item sub category again to make it.");

            string prefix = account.Prefix.Length > 0 ? account.Prefix : account.SubGroupCode.Split('-')[0];

            string ledgerName = LedgerName(prefix, entity.Code, name);

            GeneralLedgers? ledger = await Ledgers.FirstOrDefaultAsync(x => x.LedgerCode == account.Code && !x.IsDeleted);

            if (ledger == null)
            {
                Ledgers.Add(
                    new GeneralLedgers
                    {
                        AccountClassId = subGroup.AccountClassId,
                        AccountGroupId = subGroup.AccountGroupId,
                        AccountSubGroupId = subGroup.AccountSubGroupId,
                        ClassCode = subGroup.ClassCode,
                        Mode = subGroup.Mode,
                        GroupCode = subGroup.GroupCode,
                        SubGroupCode = subGroup.SubGroupCode,
                        LedgerCode = account.Code,
                        LedgerName = ledgerName,
                        Remarks = $"System generated from Cafe Item {entity.Code}.",
                        IsActive = entity.IsActive,
                        IsDeleted = false,
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }
            else if (ledger.LedgerName != ledgerName || ledger.IsActive != entity.IsActive)
            {
                ledger.LedgerName = ledgerName;
                ledger.IsActive = entity.IsActive;
                ledger.ModifiedBy = userId;
                ledger.ModifiedDate = now;
            }
        }

        await _context.SaveChangesAsync();

        string ticks =
            string.Join(
                ", ",
                new[]
                {
                    entity.IsStockItem ? "stock item" : "no stock",
                    entity.IsWelcomeDrink ? "welcome drink" : string.Empty,
                    entity.IsOneDayValidity ? "one day validity" : string.Empty,
                    entity.IsActive ? string.Empty : "inactive"
                }
                .Where(x => x.Length > 0));

        Ws.AddHistory(
            _context,
            Entity,
            entity.CafeItemId,
            publicId == null ? "Create" : "Update",
            publicId == null ? "Cafe Item Created" : "Cafe Item Updated",
            $"{entity.Code} {entity.Name} ({entity.UnitName}); {ticks}; ledgers {entity.InventoryLedgerCode}, {entity.CogsLedgerCode}, {entity.SalesLedgerCode}.",
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return ToDto(entity, category, sub);
    }

    //===========================================================
    // Price Setup tab : many sale prices in one save. VAT is not
    // kept on the item (owner 2026-12-19 : declared elsewhere).
    //===========================================================

    public async Task<int> SavePricesAsync(List<CafeItemPriceDto> prices, long userId)
    {
        if (prices.Count == 0)
        {
            throw new InvalidOperationException("No price was changed.");
        }

        List<Guid> ids = prices.Select(x => x.PublicId).Distinct().ToList();

        List<CafeItems> items = await Items.Where(x => ids.Contains(x.PublicId) && !x.IsDeleted).ToListAsync();

        DateTime now = DateTime.UtcNow;

        int changed = 0;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        foreach (CafeItemPriceDto line in prices)
        {
            CafeItems item =
                items.FirstOrDefault(x => x.PublicId == line.PublicId)
                ?? throw new KeyNotFoundException("A cafe item of the list was not found. Refresh the page.");

            decimal price = Ws.Round(line.SalePrice);

            if (price <= 0m)
            {
                throw new InvalidOperationException($"{item.Code} {item.Name} : the sale price must be above zero.");
            }

            if (price == item.SalePrice)
            {
                continue;
            }

            Ws.AddHistory(
                _context,
                Entity,
                item.CafeItemId,
                "Update",
                "Sale Price Changed",
                $"{item.Code} {item.Name} : sale price {item.SalePrice:N2} to {price:N2}.",
                userId);

            item.SalePrice = price;
            item.ModifiedBy = userId;
            item.ModifiedDate = now;
            changed++;
        }

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return changed;
    }

    // An item with postings on one of its ledgers stays : make it
    // Inactive instead
    public async Task DeleteAsync(Guid publicId, long userId)
    {
        CafeItems entity =
            await Items.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The cafe item was not found.");

        string[] codes =
            new[] { entity.InventoryLedgerCode, entity.CogsLedgerCode, entity.SalesLedgerCode }
                .Where(x => x.Length > 0)
                .ToArray();

        if (codes.Length > 0 && await _context.Set<VoucherEntries>().AsNoTracking().AnyAsync(x => codes.Contains(x.LedgerCode)))
        {
            throw new InvalidOperationException($"{entity.Code} {entity.Name} has postings on its ledgers : it cannot be deleted. Make it Inactive instead.");
        }

        DateTime now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        foreach (GeneralLedgers ledger in await Ledgers.Where(x => codes.Contains(x.LedgerCode) && !x.IsDeleted).ToListAsync())
        {
            ledger.IsDeleted = true;
            ledger.DeletedBy = userId;
            ledger.DeletedDate = now;
        }

        entity.IsDeleted = true;
        entity.DeletedBy = userId;
        entity.DeletedDate = now;

        Ws.AddHistory(_context, Entity, entity.CafeItemId, "Delete", "Cafe Item Deleted", $"{entity.Code} {entity.Name}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
