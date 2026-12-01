//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.WarrantyManagement.WarrantyControl;
using AppCore.Domain.Entities.Settings.ProductSettings;
using AppCore.Domain.Entities.Settings.ServiceSettings;
using AppCore.Domain.Entities.WarrantyManagement.WarrantyControl;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.WarrantyManagement.WarrantyControl;


//===============================================================
// Warranty Configuration : rework (owner 2026-12-01,
// WarrantyConfiguration_Rework.sql; project doc
// decisions-warranty-management.md)
//
// Coverage models : a coverage row is for every model of the
//   policy (no model rows) or for the models chosen (of the
//   policy's brand; of its model when the policy is for one
//   model). Per policy and part : at most one all-models row, and
//   the model rows may not share a model. At delivery a row for
//   the bike's model wins over the all-models row.
//
// Benefits (WBN-nnn) : Free Services (the count is read from the
//   brand's Service Policy), Home Service, Post-Repair Warranty,
//   Roadside Help, Other; an optional period (Hours / Days /
//   Months / Years) from the delivery.
//
// Conditions (WCN-nnn) : Eligibility (must be met for any claim)
//   or Exclusion; voids the whole warranty or the parts chosen.
//===============================================================

public partial class WarrantyConfigurationRepository
{
    private const int TitleMaxLength = 150;

    private const int RuleMaxLength = 200;

    private const int ImpactMaxLength = 500;

    private const int BenefitNotesMaxLength = 500;

    private DbSet<WarrantyCoverageModels> CoverageModels =>
        _context.Set<WarrantyCoverageModels>();

    private DbSet<WarrantyBenefits> Benefits =>
        _context.Set<WarrantyBenefits>();

    private DbSet<WarrantyConditions> Conditions =>
        _context.Set<WarrantyConditions>();

    private DbSet<WarrantyConditionParts> ConditionParts =>
        _context.Set<WarrantyConditionParts>();

    private async Task<string> NextBenefitCodeAsync() =>
        NextCode("WBN", await Benefits.AsNoTracking().Select(x => x.Code).ToListAsync());

    private async Task<string> NextConditionCodeAsync() =>
        NextCode("WCN", await Conditions.AsNoTracking().Select(x => x.Code).ToListAsync());


    //===========================================================
    // Coverage models
    //===========================================================

    // The models chosen for a coverage row (empty = all models)
    private async Task<List<long>> CoverageModelsAsync
    (
        WarrantyPolicies policy,
        List<Guid>? publicIds
    )
    {
        List<Guid> wanted =
            (publicIds ?? new List<Guid>())
                .Where(x => x != Guid.Empty)
                .Distinct()
                .ToList();

        if (wanted.Count == 0)
        {
            return new List<long>();
        }

        List<BikeModels> found =
            await Models
                .AsNoTracking()
                .Where(x => wanted.Contains(x.PublicId) && !x.IsDeleted)
                .ToListAsync();

        if (found.Count != wanted.Count)
        {
            throw new InvalidOperationException(
                "A model chosen was not found. It may have been deleted.");
        }

        BikeModels? other =
            found.FirstOrDefault(x => x.BrandManagementId != policy.BrandManagementId);

        if (other != null)
        {
            throw new InvalidOperationException(
                $"Model '{other.ModelName}' is not a model of the policy's brand.");
        }

        if (policy.BikeModelId != null)
        {
            BikeModels? outside =
                found.FirstOrDefault(x => x.BikeModelId != policy.BikeModelId);

            if (outside != null)
            {
                throw new InvalidOperationException(
                    $"The policy is for one model only : '{outside.ModelName}' cannot be chosen.");
            }
        }

        return found.Select(x => x.BikeModelId).ToList();
    }

    // Per policy and part : one all-models row; model rows do not
    // share a model
    private async Task EnsureCoverageFreeAsync
    (
        long policyId,
        long partId,
        string coversName,
        string policyCode,
        long excludeId,
        List<long> modelIds
    )
    {
        List<WarrantyCoverages> others =
            await Coverages
                .AsNoTracking()
                .Where(
                    x =>
                        !x.IsDeleted
                        && x.WarrantyPolicyId == policyId
                        && x.WarrantyPartId == partId
                        && x.WarrantyCoverageId != excludeId)
                .ToListAsync();

        if (others.Count == 0)
        {
            return;
        }

        List<long> otherIds =
            others.Select(x => x.WarrantyCoverageId).ToList();

        List<WarrantyCoverageModels> otherModels =
            await CoverageModels
                .AsNoTracking()
                .Where(x => otherIds.Contains(x.WarrantyCoverageId))
                .ToListAsync();

        if (modelIds.Count == 0)
        {
            WarrantyCoverages? all =
                others.FirstOrDefault(o => otherModels.All(m => m.WarrantyCoverageId != o.WarrantyCoverageId));

            if (all != null)
            {
                throw new InvalidOperationException(
                    $"{policyCode} already covers {coversName} for all models ({all.Code}). Change that row, or choose the models this row is for.");
            }

            return;
        }

        WarrantyCoverageModels? shared =
            otherModels.FirstOrDefault(x => modelIds.Contains(x.BikeModelId));

        if (shared != null)
        {
            string code =
                others.First(x => x.WarrantyCoverageId == shared.WarrantyCoverageId).Code;

            string model =
                await Models.AsNoTracking()
                    .Where(x => x.BikeModelId == shared.BikeModelId)
                    .Select(x => x.ModelName)
                    .FirstOrDefaultAsync()
                ?? "a model";

            throw new InvalidOperationException(
                $"{policyCode} already has a {coversName} row for {model} ({code}). A model can be in one {coversName} row only.");
        }
    }

    // Replaces the models of a coverage row (saved by the caller)
    private async Task SetCoverageModelsAsync
    (
        long coverageId,
        List<long> modelIds
    )
    {
        List<WarrantyCoverageModels> old =
            await CoverageModels
                .Where(x => x.WarrantyCoverageId == coverageId)
                .ToListAsync();

        CoverageModels.RemoveRange(old.Where(x => !modelIds.Contains(x.BikeModelId)));

        foreach (long id in modelIds.Where(id => old.All(o => o.BikeModelId != id)))
        {
            CoverageModels.Add(
                new WarrantyCoverageModels
                {
                    WarrantyCoverageId = coverageId,
                    BikeModelId = id
                });
        }
    }

    // " (all models)" or " (A10, A11EXD)"
    private async Task<string> ModelsSuffixAsync
    (
        List<long> modelIds
    )
    {
        if (modelIds.Count == 0)
        {
            return " (all models)";
        }

        List<string> names =
            await Models
                .AsNoTracking()
                .Where(x => modelIds.Contains(x.BikeModelId))
                .OrderBy(x => x.ModelName)
                .Select(x => x.ModelName)
                .ToListAsync();

        return $" ({string.Join(", ", names)})";
    }


    //===========================================================
    // Read : contact, counts, coverage models, benefits,
    // conditions (added to GetAllAsync's result)
    //===========================================================

    private static string BenefitValueText
    (
        WarrantyBenefits x,
        int freeServices
    )
    {
        if (x.BenefitType == WarrantyBenefitTypes.FreeServices && x.PeriodValue == 0)
        {
            return freeServices > 0
                ? $"{freeServices} free service{(freeServices == 1 ? string.Empty : "s")}"
                : "Set the free services on the brand's Service Policy";
        }

        if (x.PeriodValue <= 0)
        {
            return string.Empty;
        }

        string unit =
            x.PeriodValue == 1 && x.PeriodUnit.EndsWith("s") ? x.PeriodUnit[..^1] : x.PeriodUnit;

        return $"{x.PeriodValue} {unit}";
    }

    private async Task<Dictionary<long, int>> FreeServicesByBrandAsync()
    {
        try
        {
            return
                (await _context
                    .Set<ServicePolicy>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted && x.IsActive)
                    .Select(x => new { x.BrandManagementId, x.FreeServiceCount })
                    .ToListAsync())
                .GroupBy(x => x.BrandManagementId)
                .ToDictionary(g => g.Key, g => g.Max(x => x.FreeServiceCount));
        }
        catch
        {
            // Service Settings not set up on this database
            return new Dictionary<long, int>();
        }
    }

    private async Task FillReworkAsync
    (
        WarrantyConfigurationDto result,
        List<WarrantyPolicies> policies,
        List<WarrantyCoverages> coverages,
        List<WarrantyParts> parts,
        List<BrandManagement> brands,
        List<BikeModels> models
    )
    {
        Dictionary<long, WarrantyPolicies> policyById =
            policies.ToDictionary(x => x.WarrantyPolicyId);

        Dictionary<Guid, WarrantyPolicies> policyByPublic =
            policies.ToDictionary(x => x.PublicId);

        Dictionary<long, BikeModels> modelById =
            models.ToDictionary(x => x.BikeModelId);

        Dictionary<long, WarrantyParts> partById =
            parts.ToDictionary(x => x.WarrantyPartId);

        List<long> coverageIds =
            coverages.Select(x => x.WarrantyCoverageId).ToList();

        List<WarrantyCoverageModels> coverageModels =
            await CoverageModels
                .AsNoTracking()
                .Where(x => coverageIds.Contains(x.WarrantyCoverageId))
                .ToListAsync();

        List<WarrantyBenefits> benefits =
            (await Benefits.AsNoTracking().Where(x => !x.IsDeleted).ToListAsync())
                .Where(x => policyById.ContainsKey(x.WarrantyPolicyId))
                .ToList();

        List<WarrantyConditions> conditions =
            (await Conditions.AsNoTracking().Where(x => !x.IsDeleted).ToListAsync())
                .Where(x => policyById.ContainsKey(x.WarrantyPolicyId))
                .ToList();

        List<long> conditionIds =
            conditions.Select(x => x.WarrantyConditionId).ToList();

        List<WarrantyConditionParts> conditionParts =
            await ConditionParts
                .AsNoTracking()
                .Where(x => conditionIds.Contains(x.WarrantyConditionId))
                .ToListAsync();

        Dictionary<long, int> freeServices =
            await FreeServicesByBrandAsync();

        Dictionary<long, int> records =
            (await _context
                .Set<SalesWarrantyRecords>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.WarrantyPolicyId != null)
                .Select(x => x.WarrantyPolicyId!.Value)
                .ToListAsync())
            .GroupBy(x => x)
            .ToDictionary(g => g.Key, g => g.Count());

        // policies
        foreach (WarrantyPolicyDto dto in result.Policies)
        {
            WarrantyPolicies policy = policyByPublic[dto.PublicId];

            dto.ContactPhone = policy.ContactPhone;
            dto.ContactHours = policy.ContactHours;
            dto.BenefitCount = benefits.Count(x => x.WarrantyPolicyId == policy.WarrantyPolicyId);
            dto.ConditionCount = conditions.Count(x => x.WarrantyPolicyId == policy.WarrantyPolicyId);
            dto.FreeServiceCount = freeServices.GetValueOrDefault(policy.BrandManagementId);
            dto.RecordCount = records.GetValueOrDefault(policy.WarrantyPolicyId);
        }

        // coverage models
        foreach (WarrantyCoverageDto dto in result.Coverages)
        {
            List<BikeModels> rowModels =
                coverageModels
                    .Where(x => x.WarrantyCoverageId == dto.WarrantyCoverageId)
                    .Select(x => modelById.GetValueOrDefault(x.BikeModelId))
                    .Where(x => x != null)
                    .Select(x => x!)
                    .OrderBy(x => x.ModelName)
                    .ToList();

            dto.ModelPublicIds = rowModels.Select(x => x.PublicId).ToList();
            dto.ModelsText = rowModels.Count == 0 ? "All models" : string.Join(", ", rowModels.Select(x => x.ModelName));
        }

        // the model rows of a part after its all-models row
        result.Coverages =
            result.Coverages
                .OrderBy(x => x.PolicyCode)
                .ThenBy(x => parts.FindIndex(p => p.PublicId == x.PartPublicId))
                .ThenBy(x => x.ModelPublicIds.Count == 0 ? 0 : 1)
                .ThenBy(x => x.ModelsText)
                .ThenBy(x => x.Code)
                .ToList();

        // benefits
        result.Benefits =
            benefits
                .OrderBy(x => x.WarrantyPolicyId)
                .ThenBy(x => x.DisplayOrder)
                .ThenBy(x => x.Code)
                .Select(
                    x =>
                        new WarrantyBenefitDto
                        {
                            WarrantyBenefitId = x.WarrantyBenefitId,
                            PublicId = x.PublicId,
                            Code = x.Code,
                            PolicyPublicId = policyById[x.WarrantyPolicyId].PublicId,
                            BenefitType = x.BenefitType,
                            Title = x.Title,
                            PeriodValue = x.PeriodValue,
                            PeriodUnit = x.PeriodUnit,
                            Notes = x.Notes,
                            DisplayOrder = x.DisplayOrder,
                            IsActive = x.IsActive,
                            ValueText = BenefitValueText(x, freeServices.GetValueOrDefault(policyById[x.WarrantyPolicyId].BrandManagementId))
                        })
                .ToList();

        // conditions
        result.Conditions =
            conditions
                .OrderBy(x => x.WarrantyPolicyId)
                .ThenBy(x => x.DisplayOrder)
                .ThenBy(x => x.Code)
                .Select(
                    x =>
                    {
                        List<WarrantyParts> voided =
                            conditionParts
                                .Where(p => p.WarrantyConditionId == x.WarrantyConditionId)
                                .Select(p => partById.GetValueOrDefault(p.WarrantyPartId))
                                .Where(p => p != null)
                                .Select(p => p!)
                                .OrderBy(p => p.DisplayOrder)
                                .ToList();

                        return new WarrantyConditionDto
                        {
                            WarrantyConditionId = x.WarrantyConditionId,
                            PublicId = x.PublicId,
                            Code = x.Code,
                            PolicyPublicId = policyById[x.WarrantyPolicyId].PublicId,
                            Kind = x.Kind,
                            RuleText = x.RuleText,
                            Impact = x.Impact,
                            VoidsAllParts = x.VoidsAllParts,
                            PartPublicIds = x.VoidsAllParts ? new List<Guid>() : voided.Select(p => p.PublicId).ToList(),
                            VoidsText = x.VoidsAllParts || voided.Count == 0 ? "Whole warranty" : string.Join(", ", voided.Select(p => p.Name)),
                            DisplayOrder = x.DisplayOrder,
                            IsActive = x.IsActive
                        };
                    })
                .ToList();
    }


    //===========================================================
    // WARRANTY BENEFITS
    //===========================================================

    private sealed record BenefitInput(
        string Type,
        string Title,
        int PeriodValue,
        string PeriodUnit,
        string Notes,
        int Order);

    private static BenefitInput NormalizeBenefit
    (
        SaveWarrantyBenefitDto dto
    )
    {
        string type =
            WarrantyBenefitTypes.All.FirstOrDefault(x => string.Equals(x, (dto.BenefitType ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("Benefit Type : choose Free Services, Home Service, Post-Repair Warranty, Roadside Help or Other.");

        string title = Clean(dto.Title);

        if (title.Length == 0)
        {
            title = type;
        }

        if (title.Length > TitleMaxLength)
        {
            throw new InvalidOperationException(
                $"Title cannot be longer than {TitleMaxLength} characters.");
        }

        int value = 0;
        string unit = string.Empty;

        if (dto.PeriodValue != 0)
        {
            unit =
                WarrantyBenefitUnits.All.FirstOrDefault(x => string.Equals(x, (dto.PeriodUnit ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
                ?? throw new InvalidOperationException("Period unit : choose Hours, Days, Months or Years.");

            int max =
                unit == WarrantyBenefitUnits.Hours ? 8760
                : unit == WarrantyPeriodUnits.Days ? 3660
                : unit == WarrantyPeriodUnits.Months ? 120
                : 10;

            if (dto.PeriodValue < 0 || dto.PeriodValue > max)
            {
                throw new InvalidOperationException(
                    $"Period must be between 1 and {max} {unit.ToLower()} (or 0 when it is not timed).");
            }

            value = dto.PeriodValue;
        }

        if (dto.DisplayOrder < 0 || dto.DisplayOrder > 999)
        {
            throw new InvalidOperationException(
                "Order must be between 1 and 999.");
        }

        return new BenefitInput(
            type,
            title,
            value,
            unit,
            Limited(dto.Notes, BenefitNotesMaxLength, "Notes"),
            dto.DisplayOrder);
    }

    private async Task<int> NextBenefitOrderAsync(long policyId) =>
        (await Benefits.AsNoTracking()
            .Where(x => x.WarrantyPolicyId == policyId && !x.IsDeleted)
            .Select(x => (int?)x.DisplayOrder)
            .MaxAsync() ?? 0) + 1;

    public async Task<Guid>
        CreateBenefitAsync
        (
            SaveWarrantyBenefitDto dto,
            long userId
        )
    {
        WarrantyPolicies policy = await LivePolicyAsync(dto.PolicyPublicId);

        BenefitInput input = NormalizeBenefit(dto);

        WarrantyBenefits entity =
            new WarrantyBenefits
            {
                Code = await NextBenefitCodeAsync(),
                WarrantyPolicyId = policy.WarrantyPolicyId,
                BenefitType = input.Type,
                Title = input.Title,
                PeriodValue = input.PeriodValue,
                PeriodUnit = input.PeriodUnit,
                Notes = input.Notes,
                DisplayOrder = input.Order > 0 ? input.Order : await NextBenefitOrderAsync(policy.WarrantyPolicyId),
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        Benefits.Add(entity);

        await _context.SaveChangesAsync();

        AddHistory(entity.WarrantyBenefitId, "Create", "Warranty Benefit Created",
            $"Warranty Benefit {entity.Code} created : {policy.Code} gives {entity.BenefitType} '{entity.Title}'.", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return entity.PublicId;
    }

    public async Task
        UpdateBenefitAsync
        (
            Guid publicId,
            SaveWarrantyBenefitDto dto,
            long userId
        )
    {
        WarrantyBenefits entity =
            await Benefits.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty benefit was not found. It may have been deleted.");

        WarrantyPolicies policy = await LivePolicyAsync(dto.PolicyPublicId);

        if (policy.WarrantyPolicyId != entity.WarrantyPolicyId)
        {
            throw new InvalidOperationException(
                "The policy of a benefit cannot be changed after saving. Add a new benefit instead.");
        }

        BenefitInput input = NormalizeBenefit(dto);

        entity.BenefitType = input.Type;
        entity.Title = input.Title;
        entity.PeriodValue = input.PeriodValue;
        entity.PeriodUnit = input.PeriodUnit;
        entity.Notes = input.Notes;
        entity.DisplayOrder = input.Order > 0 ? input.Order : entity.DisplayOrder;
        entity.IsActive = dto.IsActive;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(entity.WarrantyBenefitId, "Update", "Warranty Benefit Updated",
            $"Warranty Benefit {entity.Code} updated : {policy.Code} gives {entity.BenefitType} '{entity.Title}'.", userId);

        await _context.SaveChangesAsync();
    }

    public async Task
        DeleteBenefitAsync
        (
            Guid publicId,
            long userId
        )
    {
        WarrantyBenefits entity =
            await Benefits.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty benefit was not found. It may have been deleted already.");

        entity.IsDeleted = true;
        entity.DeletedBy = userId;
        entity.DeletedDate = DateTime.UtcNow;

        AddHistory(entity.WarrantyBenefitId, "Delete", "Warranty Benefit Deleted",
            $"Warranty Benefit {entity.Code} ('{entity.Title}') deleted.", userId);

        await _context.SaveChangesAsync();
    }

    public async Task<bool>
        RestoreBenefitAsync
        (
            long userId
        )
    {
        WarrantyBenefits? entity =
            await Benefits
                .Where(x => x.IsDeleted)
                .OrderByDescending(x => x.DeletedDate)
                .ThenByDescending(x => x.WarrantyBenefitId)
                .FirstOrDefaultAsync();

        if (entity == null)
        {
            return false;
        }

        bool policyLive =
            await Policies.AsNoTracking().AnyAsync(x => x.WarrantyPolicyId == entity.WarrantyPolicyId && !x.IsDeleted);

        if (!policyLive)
        {
            throw new InvalidOperationException(
                $"Benefit {entity.Code} cannot be restored : its policy is deleted. Restore the policy first.");
        }

        entity.IsDeleted = false;
        entity.DeletedBy = null;
        entity.DeletedDate = null;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(entity.WarrantyBenefitId, "Restore", "Warranty Benefit Restored",
            $"Warranty Benefit {entity.Code} ('{entity.Title}') restored.", userId);

        await _context.SaveChangesAsync();

        return true;
    }


    //===========================================================
    // WARRANTY CONDITIONS
    //===========================================================

    private sealed record ConditionInput(
        string Kind,
        string RuleText,
        string Impact,
        bool VoidsAll,
        List<long> PartIds,
        string VoidsText,
        int Order);

    private async Task<ConditionInput> NormalizeConditionAsync
    (
        SaveWarrantyConditionDto dto
    )
    {
        string kind =
            WarrantyConditionKinds.All.FirstOrDefault(x => string.Equals(x, (dto.Kind ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("Kind : choose Eligibility or Exclusion.");

        string rule = Clean(dto.RuleText);

        if (rule.Length == 0)
        {
            throw new InvalidOperationException(
                "Rule is required.");
        }

        if (rule.Length > RuleMaxLength)
        {
            throw new InvalidOperationException(
                $"Rule cannot be longer than {RuleMaxLength} characters.");
        }

        if (dto.DisplayOrder < 0 || dto.DisplayOrder > 999)
        {
            throw new InvalidOperationException(
                "Order must be between 1 and 999.");
        }

        List<long> partIds = new();
        string voidsText = "Whole warranty";

        if (!dto.VoidsAllParts)
        {
            List<Guid> wanted =
                (dto.PartPublicIds ?? new List<Guid>())
                    .Where(x => x != Guid.Empty)
                    .Distinct()
                    .ToList();

            if (wanted.Count == 0)
            {
                throw new InvalidOperationException(
                    "Choose the parts this condition voids, or tick \"Whole warranty\".");
            }

            List<WarrantyParts> found =
                await Parts
                    .AsNoTracking()
                    .Where(x => wanted.Contains(x.PublicId) && !x.IsDeleted)
                    .OrderBy(x => x.DisplayOrder)
                    .ToListAsync();

            if (found.Count != wanted.Count)
            {
                throw new InvalidOperationException(
                    "A part chosen was not found. It may have been deleted.");
            }

            partIds = found.Select(x => x.WarrantyPartId).ToList();
            voidsText = string.Join(", ", found.Select(x => x.Name));
        }

        return new ConditionInput(
            kind,
            rule,
            Limited(dto.Impact, ImpactMaxLength, "Impact"),
            dto.VoidsAllParts,
            partIds,
            voidsText,
            dto.DisplayOrder);
    }

    private async Task<int> NextConditionOrderAsync(long policyId) =>
        (await Conditions.AsNoTracking()
            .Where(x => x.WarrantyPolicyId == policyId && !x.IsDeleted)
            .Select(x => (int?)x.DisplayOrder)
            .MaxAsync() ?? 0) + 1;

    // Replaces the parts a condition voids (saved by the caller)
    private async Task SetConditionPartsAsync
    (
        long conditionId,
        List<long> partIds
    )
    {
        List<WarrantyConditionParts> old =
            await ConditionParts
                .Where(x => x.WarrantyConditionId == conditionId)
                .ToListAsync();

        ConditionParts.RemoveRange(old.Where(x => !partIds.Contains(x.WarrantyPartId)));

        foreach (long id in partIds.Where(id => old.All(o => o.WarrantyPartId != id)))
        {
            ConditionParts.Add(
                new WarrantyConditionParts
                {
                    WarrantyConditionId = conditionId,
                    WarrantyPartId = id
                });
        }
    }

    public async Task<Guid>
        CreateConditionAsync
        (
            SaveWarrantyConditionDto dto,
            long userId
        )
    {
        WarrantyPolicies policy = await LivePolicyAsync(dto.PolicyPublicId);

        ConditionInput input = await NormalizeConditionAsync(dto);

        WarrantyConditions entity =
            new WarrantyConditions
            {
                Code = await NextConditionCodeAsync(),
                WarrantyPolicyId = policy.WarrantyPolicyId,
                Kind = input.Kind,
                RuleText = input.RuleText,
                Impact = input.Impact,
                VoidsAllParts = input.VoidsAll,
                DisplayOrder = input.Order > 0 ? input.Order : await NextConditionOrderAsync(policy.WarrantyPolicyId),
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        Conditions.Add(entity);

        await _context.SaveChangesAsync();

        await SetConditionPartsAsync(entity.WarrantyConditionId, input.PartIds);

        AddHistory(entity.WarrantyConditionId, "Create", "Warranty Condition Created",
            $"Warranty Condition {entity.Code} created : {policy.Code} {entity.Kind} '{entity.RuleText}' (voids : {input.VoidsText}).", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return entity.PublicId;
    }

    public async Task
        UpdateConditionAsync
        (
            Guid publicId,
            SaveWarrantyConditionDto dto,
            long userId
        )
    {
        WarrantyConditions entity =
            await Conditions.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty condition was not found. It may have been deleted.");

        WarrantyPolicies policy = await LivePolicyAsync(dto.PolicyPublicId);

        if (policy.WarrantyPolicyId != entity.WarrantyPolicyId)
        {
            throw new InvalidOperationException(
                "The policy of a condition cannot be changed after saving. Add a new condition instead.");
        }

        ConditionInput input = await NormalizeConditionAsync(dto);

        await SetConditionPartsAsync(entity.WarrantyConditionId, input.PartIds);

        entity.Kind = input.Kind;
        entity.RuleText = input.RuleText;
        entity.Impact = input.Impact;
        entity.VoidsAllParts = input.VoidsAll;
        entity.DisplayOrder = input.Order > 0 ? input.Order : entity.DisplayOrder;
        entity.IsActive = dto.IsActive;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(entity.WarrantyConditionId, "Update", "Warranty Condition Updated",
            $"Warranty Condition {entity.Code} updated : {policy.Code} {entity.Kind} '{entity.RuleText}' (voids : {input.VoidsText}).", userId);

        await _context.SaveChangesAsync();
    }

    public async Task
        DeleteConditionAsync
        (
            Guid publicId,
            long userId
        )
    {
        WarrantyConditions entity =
            await Conditions.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The warranty condition was not found. It may have been deleted already.");

        entity.IsDeleted = true;
        entity.DeletedBy = userId;
        entity.DeletedDate = DateTime.UtcNow;

        AddHistory(entity.WarrantyConditionId, "Delete", "Warranty Condition Deleted",
            $"Warranty Condition {entity.Code} ('{entity.RuleText}') deleted.", userId);

        await _context.SaveChangesAsync();
    }

    public async Task<bool>
        RestoreConditionAsync
        (
            long userId
        )
    {
        WarrantyConditions? entity =
            await Conditions
                .Where(x => x.IsDeleted)
                .OrderByDescending(x => x.DeletedDate)
                .ThenByDescending(x => x.WarrantyConditionId)
                .FirstOrDefaultAsync();

        if (entity == null)
        {
            return false;
        }

        bool policyLive =
            await Policies.AsNoTracking().AnyAsync(x => x.WarrantyPolicyId == entity.WarrantyPolicyId && !x.IsDeleted);

        if (!policyLive)
        {
            throw new InvalidOperationException(
                $"Condition {entity.Code} cannot be restored : its policy is deleted. Restore the policy first.");
        }

        entity.IsDeleted = false;
        entity.DeletedBy = null;
        entity.DeletedDate = null;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(entity.WarrantyConditionId, "Restore", "Warranty Condition Restored",
            $"Warranty Condition {entity.Code} ('{entity.RuleText}') restored.", userId);

        await _context.SaveChangesAsync();

        return true;
    }
}
