//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;

using AppCore.Application.EmiManagement.EmiControl;

using AppCore.Domain.Entities.EmiManagement.EmiClaims;
using AppCore.Domain.Entities.EmiManagement.InHouseEmi;

using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.EmiManagement.EmiControl;

//===============================================================
// EMI Dashboard Repository (2026-11-24) : read only. The figures
// are worked out from the running EMI agreements and their
// instalments (the late penalty by EmiAgreementWriter.Penalty, as
// of today), the EMI collections of this month and the open EMI
// claim sheets.
//===============================================================

public class EmiDashboardRepository
    : IEmiDashboardRepository
{
    private const int ListSize = 20;

    private readonly AppDbContext _context;

    public EmiDashboardRepository(
        AppDbContext context)
    {
        _context = context;
    }

    // The business date (Bangladesh time)
    private static DateOnly Today() =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Date(DateOnly value) =>
        value.ToString("yyyy-MM-dd");

    private static decimal Unpaid(EmiAgreementInstalments x) =>
        Math.Max(0, x.Principal - x.PrincipalPaid) + Math.Max(0, x.Interest - x.InterestPaid);

    public async Task<EmiDashboardDto> GetAsync()
    {
        DateOnly today = Today();

        DateOnly monthStart = new(today.Year, today.Month, 1);
        DateOnly monthEnd = monthStart.AddMonths(1).AddDays(-1);
        DateOnly soon = today.AddDays(7);

        EmiDashboardDto dto =
            new()
            {
                Today = Date(today)
            };

        //-------------------------------------------------------
        // In-House EMI : the running agreements
        //-------------------------------------------------------

        List<EmiAgreements> agreements =
            await _context.Set<EmiAgreements>().AsNoTracking()
                .Where(x => x.Status == EmiAgreementWriter.StatusActive)
                .ToListAsync();

        dto.RunningAgreements = agreements.Count;

        dto.ClosedAgreements =
            await _context.Set<EmiAgreements>().AsNoTracking()
                .CountAsync(x => x.Status == EmiAgreementWriter.StatusClosed);

        List<long> ids = agreements.Select(x => x.EmiAgreementId).ToList();

        ILookup<long, EmiAgreementInstalments> instalments =
            (await _context.Set<EmiAgreementInstalments>().AsNoTracking()
                .Where(x => ids.Contains(x.EmiAgreementId))
                .ToListAsync())
            .Where(x => x.Status != EmiAgreementWriter.InstalmentCancelled && Unpaid(x) > 0)
            .ToLookup(x => x.EmiAgreementId);

        List<EmiDashboardOverdueDto> overdue = new();
        List<EmiDashboardDueDto> dueSoon = new();

        foreach (EmiAgreements a in agreements)
        {
            List<EmiAgreementInstalments> open =
                instalments[a.EmiAgreementId].OrderBy(x => x.InstalmentNo).ToList();

            dto.Balance += open.Sum(Unpaid);

            List<EmiAgreementInstalments> month =
                open.Where(x => x.DueDate >= monthStart && x.DueDate <= monthEnd).ToList();

            dto.DueThisMonthCount += month.Count;
            dto.DueThisMonth += month.Sum(Unpaid);

            dueSoon.AddRange(
                open.Where(x => x.DueDate >= today && x.DueDate <= soon)
                    .Select(x => new EmiDashboardDueDto
                    {
                        PublicId = a.PublicId,
                        AgreementNo = a.AgreementNo,
                        CustomerName = a.CustomerName,
                        CustomerPhone = a.CustomerPhone,
                        InstalmentNo = x.InstalmentNo,
                        DueDate = Date(x.DueDate),
                        Amount = Unpaid(x)
                    }));

            List<EmiAgreementInstalments> late = open.Where(x => x.DueDate < today).ToList();

            decimal penalty =
                open.Sum(x =>
                    Math.Max(0, EmiAgreementWriter.Penalty(a.PenaltyType, a.PenaltyValue, a.GraceDays, x.DueDate, today, Unpaid(x)) - x.PenaltyPaid));

            dto.PenaltyDue += penalty;

            if (late.Count == 0)
            {
                continue;
            }

            dto.OverdueAgreements++;
            dto.OverdueInstalments += late.Count;
            dto.OverdueAmount += late.Sum(Unpaid);

            overdue.Add(
                new EmiDashboardOverdueDto
                {
                    PublicId = a.PublicId,
                    AgreementNo = a.AgreementNo,
                    CustomerName = a.CustomerName,
                    CustomerPhone = a.CustomerPhone,
                    InvoiceNo = a.InvoiceNo,
                    Instalments = late.Count,
                    Amount = late.Sum(Unpaid),
                    DaysLate = today.DayNumber - late.Min(x => x.DueDate).DayNumber,
                    Penalty = penalty
                });
        }

        dto.Overdue = overdue.OrderByDescending(x => x.DaysLate).ThenByDescending(x => x.Amount).Take(ListSize).ToList();

        dto.DueSoon = dueSoon.OrderBy(x => x.DueDate).ThenBy(x => x.AgreementNo).Take(ListSize).ToList();

        //-------------------------------------------------------
        // The collections of this month
        //-------------------------------------------------------

        var collected =
            await _context.Set<EmiCollections>().AsNoTracking()
                .Where(x => !x.IsCancelled && x.CollectionDate >= monthStart && x.CollectionDate <= monthEnd)
                .Select(x => new { x.Amount, x.Interest, x.Penalty })
                .ToListAsync();

        dto.CollectionsThisMonth = collected.Count;
        dto.CollectedThisMonth = collected.Sum(x => x.Amount);
        dto.InterestThisMonth = collected.Sum(x => x.Interest);
        dto.PenaltyThisMonth = collected.Sum(x => x.Penalty);

        //-------------------------------------------------------
        // Credit Card EMI : the claims on the suppliers
        //-------------------------------------------------------

        var sheets =
            await _context.Set<EmiClaimSheets>().AsNoTracking()
                .Where(x =>
                    x.Status == EmiClaimSheetStatuses.Submitted
                    || x.Status == EmiClaimSheetStatuses.Approved
                    || x.Status == EmiClaimSheetStatuses.PartlyCollected)
                .Select(x => new { x.Status, x.ClaimTotal, x.ApprovedTotal, x.CollectedTotal, x.WrittenOffTotal })
                .ToListAsync();

        foreach (var sheet in sheets)
        {
            if (sheet.Status == EmiClaimSheetStatuses.Submitted)
            {
                dto.ClaimsWaitingCount++;
                dto.ClaimsWaiting += sheet.ClaimTotal;

                continue;
            }

            decimal balance = Math.Max(0, sheet.ApprovedTotal - sheet.CollectedTotal - sheet.WrittenOffTotal);

            if (balance > 0)
            {
                dto.ClaimsToReceiveCount++;
                dto.ClaimsToReceive += balance;
            }
        }

        return dto;
    }
}
