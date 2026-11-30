//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.EmiManagement.EmiSetup;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.EmiManagement.EmiSetup;
using AppCore.Infrastructure.Persistence;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.EmiManagement.EmiSetup;

//===============================================================
// EMI Plans Repository (hand-written page, 2026-11-24; NEVER run
// Code Sync for it)
//
//   Code EPL-001 (deleted rows count, never reused). The name is
//   typed and is unique among the live plans.
//
//   A plan holds the rules of In-House EMI : the interest (Flat /
//   Reducing / None, percent a year), the months a sale may take,
//   the least down payment, the late penalty (None / Fixed /
//   Percent a month, after the grace days) and the rebate of an
//   early closing.
//===============================================================

public class EmiPlansRepository
    : IEmiPlansRepository
{
    private const string HistoryModule = "EMI Management";
    public const string HistoryEntity = "EmiPlans";

    public const string PenaltyNone = "None";
    public const string PenaltyFixed = "Fixed";

    // (owner 2026-11-29) Fixed with the switch Recurring : the Tk
    // is charged for every month an installment stays late. Saved
    // as a penalty type of its own, so an agreement keeps it with
    // the rest of the plan's penalty rule.
    public const string PenaltyFixedMonth = "FixedMonth";
    public const string PenaltyPercent = "Percent";

    private readonly AppDbContext _context;

    public EmiPlansRepository(
        AppDbContext context)
    {
        _context = context;
    }

    private DbSet<EmiPlans> Plans => _context.Set<EmiPlans>();


    //===========================================================
    // Helpers
    //===========================================================

    private static string Clean(string? value) =>
        string.Join(" ", (value ?? string.Empty).Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries));

    // The next number of an interest method's code (EPF-003 -> 4).
    // Deleted plans count too : a code is never used twice.
    private static int NextNumber(string method, IEnumerable<string> codes)
    {
        string prefix = EmiPlanMath.CodePrefix(method) + "-";

        int highest = 0;

        foreach (string code in codes)
        {
            string value = (code ?? string.Empty).Trim();

            if (value.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
                && int.TryParse(value.Substring(prefix.Length), out int number)
                && number > highest)
            {
                highest = number;
            }
        }

        return highest + 1;
    }

    private static string CodeOf(string method, int number) =>
        $"{EmiPlanMath.CodePrefix(method)}-{number:D3}";

    // Plan 1 - Flat Rate
    private static string NameOf(string method, int number) =>
        $"Plan {number} - {EmiPlanMath.MethodLabel(method)}";

    private void AddHistory(long id, string type, string title, string description, long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = HistoryEntity,
                EntityId = id,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = description.Length > 1000 ? description.Substring(0, 1000) : description,
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }

    private async Task<EmiPlans> FindAsync(Guid publicId)
    {
        return await Plans.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The EMI plan was not found.");
    }

    private static string Described(EmiPlans p)
    {
        string interest =
            p.InterestMethod == EmiPlanMath.None ? "no interest"
            : p.InterestMethod == EmiPlanMath.LumpSum
                ? $"fixed interest Tk {p.LumpInterestAmount:#,0.##} a month for each Tk {p.LumpBaseAmount:#,0.##} ({(p.LumpBasis == EmiPlanMath.LumpFullSlab ? "full slab" : "proportionate")})"
            : $"{p.InterestMethod} {p.InterestRate:0.###}% a year";

        string penalty =
            p.PenaltyType == PenaltyFixed ? $"penalty Tk {p.PenaltyValue:#,0.##} a late installment"
            : p.PenaltyType == PenaltyFixedMonth ? $"penalty Tk {p.PenaltyValue:#,0.##} for every month an installment is late"
            : p.PenaltyType == PenaltyPercent ? $"penalty {p.PenaltyValue:0.##}% a month"
            : "no penalty";

        return $"{p.Code} {p.Name} : {interest}; {p.MinMonths} to {p.MaxMonths} months; down payment {(p.DownPaymentType == EmiPlanMath.DownFixed ? $"Tk {p.MinDownPaymentAmount:#,0.##}" : $"{p.MinDownPaymentPercent:0.##}%")} or more; {penalty}{(p.PenaltyType == PenaltyNone ? string.Empty : $" after {p.GraceDays} day(s)")}.";
    }

    private static EmiPlanDto ToDto(EmiPlans p) =>
        new()
        {
            EmiPlanId = p.EmiPlanId,
            PublicId = p.PublicId,
            Code = p.Code,
            Name = p.Name,
            InterestMethod = p.InterestMethod,
            InterestRate = p.InterestRate,
            LumpBaseAmount = p.LumpBaseAmount,
            LumpInterestAmount = p.LumpInterestAmount,
            LumpBasis = EmiPlanMath.Basis(p.LumpBasis),
            MinMonths = p.MinMonths,
            MaxMonths = p.MaxMonths,
            MinDownPaymentPercent = p.MinDownPaymentPercent,
            DownPaymentType = p.DownPaymentType == EmiPlanMath.DownFixed ? EmiPlanMath.DownFixed : EmiPlanMath.DownPercent,
            MinDownPaymentAmount = p.MinDownPaymentAmount,
            PenaltyType = p.PenaltyType,
            PenaltyValue = p.PenaltyValue,
            GraceDays = p.GraceDays,
            RebatePercent = p.RebatePercent,
            Remarks = p.Remarks,
            IsActive = p.IsActive
        };


    //===========================================================
    // Read
    //===========================================================

    public async Task<List<EmiPlanDto>> GetListAsync()
    {
        List<EmiPlans> plans =
            await Plans.AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderBy(x => x.Code)
                .ToListAsync();

        return plans.Select(ToDto).ToList();
    }

    public async Task<EmiPlanDto> GetAsync(Guid publicId)
    {
        EmiPlans plan =
            await Plans.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The EMI plan was not found.");

        return ToDto(plan);
    }

    public async Task<EmiPlanDefaultsDto> GetDefaultsAsync()
    {
        List<string> codes = await Plans.AsNoTracking().Select(x => x.Code).ToListAsync();

        List<EmiPlanNextDto> next =
            EmiPlanMath.Methods
                .Select(
                    method =>
                    {
                        int number = NextNumber(method, codes);

                        return new EmiPlanNextDto
                        {
                            InterestMethod = method,
                            Code = CodeOf(method, number),
                            Name = NameOf(method, number)
                        };
                    })
                .ToList();

        return new EmiPlanDefaultsDto
        {
            NextCode = next[0].Code,
            Next = next
        };
    }


    //===========================================================
    // Check + write
    //===========================================================

    private async Task ApplyAsync(EmiPlans entity, EmiPlanDto dto)
    {
        string name = Clean(dto.Name);

        if (name.Length == 0)
        {
            throw new InvalidOperationException("Type the plan name.");
        }

        if (name.Length > 100)
        {
            throw new InvalidOperationException("The plan name cannot be longer than 100 characters.");
        }

        string lower = name.ToLower();

        if (await Plans.AsNoTracking().AnyAsync(x => !x.IsDeleted && x.EmiPlanId != entity.EmiPlanId && x.Name.ToLower() == lower))
        {
            throw new InvalidOperationException($"Another EMI plan is already named {name}.");
        }

        string method = EmiPlanMath.Method(dto.InterestMethod);

        decimal rate = 0;

        // Lump Sum : a fixed amount a month for each base amount
        decimal lumpBase = 0;
        decimal lumpInterest = 0;
        string lumpBasis = EmiPlanMath.LumpProportionate;

        if (method == EmiPlanMath.LumpSum)
        {
            lumpBase = Math.Round(dto.LumpBaseAmount, 2);
            lumpInterest = Math.Round(dto.LumpInterestAmount, 2);
            lumpBasis = EmiPlanMath.Basis(dto.LumpBasis);

            if (lumpBase <= 0 || lumpBase > 999999999999m)
            {
                throw new InvalidOperationException("Type the base amount (Tk) of the fixed interest.");
            }

            if (lumpInterest <= 0)
            {
                throw new InvalidOperationException("Type the interest (Tk a month) of one base amount.");
            }

            if (lumpInterest >= lumpBase)
            {
                throw new InvalidOperationException("The interest of a month must be less than the base amount.");
            }
        }
        else if (method != EmiPlanMath.None)
        {
            rate = Math.Round(dto.InterestRate, 3);

            if (rate <= 0 || rate > 100)
            {
                throw new InvalidOperationException("The interest rate must be more than 0 and no more than 100 percent a year (or choose No interest).");
            }
        }

        if (dto.MinMonths < 1 || dto.MaxMonths > 120 || dto.MinMonths > dto.MaxMonths)
        {
            throw new InvalidOperationException("The months must be 1 to 120, and the least cannot be more than the most.");
        }

        // The least down payment : a percent of the price OR a
        // fixed amount, never both
        string downType =
            string.Equals(dto.DownPaymentType, EmiPlanMath.DownFixed, StringComparison.OrdinalIgnoreCase)
                ? EmiPlanMath.DownFixed
                : EmiPlanMath.DownPercent;

        decimal down = downType == EmiPlanMath.DownPercent ? Math.Round(dto.MinDownPaymentPercent, 2) : 0;

        decimal downAmount = downType == EmiPlanMath.DownFixed ? Math.Round(dto.MinDownPaymentAmount, 2) : 0;

        if (down < 0 || down >= 100)
        {
            throw new InvalidOperationException("The least down payment must be 0 or more and under 100 percent.");
        }

        if (downAmount < 0 || downAmount > 999999999999m)
        {
            throw new InvalidOperationException("The least down payment (Tk) must be 0 or more.");
        }

        string penaltyType =
            string.Equals(dto.PenaltyType, PenaltyFixed, StringComparison.OrdinalIgnoreCase) ? PenaltyFixed
            : string.Equals(dto.PenaltyType, PenaltyFixedMonth, StringComparison.OrdinalIgnoreCase) ? PenaltyFixedMonth
            : string.Equals(dto.PenaltyType, PenaltyPercent, StringComparison.OrdinalIgnoreCase) ? PenaltyPercent
            : PenaltyNone;

        decimal penalty = 0;
        int grace = 0;

        if (penaltyType != PenaltyNone)
        {
            penalty = Math.Round(dto.PenaltyValue, 2);

            if (penalty <= 0)
            {
                throw new InvalidOperationException(
                    penaltyType == PenaltyFixed ? "Type the penalty (Tk for each late installment)."
                    : penaltyType == PenaltyFixedMonth ? "Type the penalty (Tk for each month late)."
                    : "Type the penalty (percent a month).");
            }

            if (penaltyType == PenaltyPercent && penalty > 100)
            {
                throw new InvalidOperationException("The penalty cannot be more than 100 percent a month.");
            }

            grace = dto.GraceDays;

            if (grace < 0 || grace > 90)
            {
                throw new InvalidOperationException("The grace days must be 0 to 90.");
            }
        }

        decimal rebate = method == EmiPlanMath.None ? 100 : Math.Round(dto.RebatePercent, 2);

        if (rebate < 0 || rebate > 100)
        {
            throw new InvalidOperationException("The early closing rebate must be 0 to 100 percent.");
        }

        string remarks = Clean(dto.Remarks);

        if (remarks.Length > 500)
        {
            throw new InvalidOperationException("Remarks cannot be longer than 500 characters.");
        }

        entity.Name = name;
        entity.InterestMethod = method;
        entity.InterestRate = rate;
        entity.LumpBaseAmount = lumpBase;
        entity.LumpInterestAmount = lumpInterest;
        entity.LumpBasis = lumpBasis;
        entity.MinMonths = dto.MinMonths;
        entity.MaxMonths = dto.MaxMonths;
        entity.MinDownPaymentPercent = down;
        entity.DownPaymentType = downType;
        entity.MinDownPaymentAmount = downAmount;
        entity.PenaltyType = penaltyType;
        entity.PenaltyValue = penalty;
        entity.GraceDays = grace;
        entity.RebatePercent = rebate;
        entity.Remarks = remarks;
        entity.IsActive = dto.IsActive;
    }

    public async Task<EmiPlanDto> CreateAsync(EmiPlanDto dto, long userId)
    {
        EmiPlans entity = new();

        // The code is by the interest method; an empty name becomes
        // "Plan 1 - Flat Rate"
        string method = EmiPlanMath.Method(dto.InterestMethod);

        int number = NextNumber(method, await Plans.AsNoTracking().Select(x => x.Code).ToListAsync());

        if (Clean(dto.Name).Length == 0)
        {
            dto.Name = NameOf(method, number);
        }

        await ApplyAsync(entity, dto);

        entity.Code = CodeOf(method, number);
        entity.IsDeleted = false;
        entity.CreatedBy = userId;
        entity.CreatedDate = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        Plans.Add(entity);

        await _context.SaveChangesAsync();

        AddHistory(entity.EmiPlanId, "Create", "EMI Plan Created", Described(entity), userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await GetAsync(entity.PublicId);
    }

    public async Task UpdateAsync(Guid publicId, EmiPlanDto dto, long userId)
    {
        EmiPlans entity = await FindAsync(publicId);

        string methodBefore = entity.InterestMethod;

        await ApplyAsync(entity, dto);

        // The code is by the interest method : it stays
        if (entity.InterestMethod != methodBefore)
        {
            throw new InvalidOperationException(
                $"{entity.Code} is a {EmiPlanMath.MethodLabel(methodBefore)} plan : the interest method cannot be changed. Make a new plan instead.");
        }

        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(entity.EmiPlanId, "Update", "EMI Plan Updated", Described(entity), userId);

        await _context.SaveChangesAsync();
    }

    public async Task DeleteAsync(Guid publicId, long userId)
    {
        EmiPlans entity = await FindAsync(publicId);

        int used =
            await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreements>().AsNoTracking()
                .CountAsync(x => x.EmiPlanId == entity.EmiPlanId && x.Status != "Cancelled");

        if (used > 0)
        {
            throw new InvalidOperationException($"{entity.Code} {entity.Name} is the plan of {used} EMI agreement(s) : it cannot be deleted (make it Inactive instead).");
        }

        entity.IsDeleted = true;
        entity.DeletedBy = userId;
        entity.DeletedDate = DateTime.UtcNow;

        AddHistory(entity.EmiPlanId, "Delete", "EMI Plan Deleted", $"{entity.Code} {entity.Name}", userId);

        await _context.SaveChangesAsync();
    }

    public async Task<string?> RestoreAsync(long userId)
    {
        EmiPlans? entity =
            await Plans.Where(x => x.IsDeleted).OrderByDescending(x => x.DeletedDate).FirstOrDefaultAsync();

        if (entity == null)
        {
            return null;
        }

        string lower = entity.Name.ToLower();

        if (await Plans.AsNoTracking().AnyAsync(x => !x.IsDeleted && x.Name.ToLower() == lower))
        {
            throw new InvalidOperationException($"{entity.Code} cannot come back : another EMI plan is named {entity.Name} now.");
        }

        entity.IsDeleted = false;
        entity.DeletedBy = null;
        entity.DeletedDate = null;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(entity.EmiPlanId, "Restore", "EMI Plan Restored", $"{entity.Code} {entity.Name}", userId);

        await _context.SaveChangesAsync();

        return entity.Code;
    }
}
