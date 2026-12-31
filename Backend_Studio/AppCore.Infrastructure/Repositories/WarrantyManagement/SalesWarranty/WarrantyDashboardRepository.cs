//===============================================================
// Imports
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.WarrantyManagement.SalesWarranty;
using AppCore.Domain.Entities.WarrantyManagement.SalesWarranty;
using AppCore.Infrastructure.Persistence;
using AppCore.Infrastructure.Repositories.HumanResourceManangement.AttendanceManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.WarrantyManagement.SalesWarranty;


//===============================================================
// Warranty Dashboard (hand-written, owner 2027-01-01; NEVER run
// Code Sync). Read only. One rule in one place : the stock cards
// are counted from the very lists of Warranty Stock, and the brand
// summary is the list of Manufacturer Claims, so the dashboard can
// never say something else than the page a card opens.
//===============================================================

public class WarrantyDashboardRepository
    : IWarrantyDashboardRepository
{
    private const string Sales = "Sales";

    private const string InCustody = "In Custody";

    private const int AttentionRows = 10;

    private static readonly string[] Order =
        { "Pending", "Emailed", "Approved", "Processing", "Settled", "Rejected", "Cancelled" };

    private readonly AppDbContext _context;

    private readonly IWarrantySettlementsRepository _settlements;

    private readonly IManufacturerClaimsRepository _manufacturers;

    public WarrantyDashboardRepository(AppDbContext context, IWarrantySettlementsRepository settlements, IManufacturerClaimsRepository manufacturers)
    {
        _context = context;
        _settlements = settlements;
        _manufacturers = manufacturers;
    }

    // The day a claim came to the status it has now
    private static DateOnly Since(SalesWarrantyClaims c) =>
        c.Status switch
        {
            "Emailed" => c.EmailDate ?? c.ClaimDate,
            "Approved" => c.DecisionDate ?? c.ClaimDate,
            "Processing" => c.ProcessDate ?? c.DecisionDate ?? c.ClaimDate,
            _ => c.ClaimDate
        };

    public async Task<WarrantyDashboardDto> GetAsync(string? from, string? to)
    {
        DateOnly today = HrCalendar.Today();

        DateOnly first = HrCalendar.ParseDay(from) ?? new DateOnly(today.Year, today.Month, 1);

        DateOnly last = HrCalendar.ParseDay(to) ?? today;

        List<SalesWarrantyClaims> claims =
            await _context.Set<SalesWarrantyClaims>().AsNoTracking()
                .Where(x => !x.IsDeleted)
                .ToListAsync();

        List<SalesWarrantyClaims> waiting = claims.Where(x => x.Status == "Pending" || x.Status == "Emailed").ToList();

        List<SalesWarrantyClaims> approved = claims.Where(x => x.Status == "Approved").ToList();

        List<SalesWarrantyClaims> processing = claims.Where(x => x.Status == "Processing").ToList();

        List<SalesWarrantyClaims> period = claims.Where(x => x.ClaimDate >= first && x.ClaimDate <= last).ToList();

        List<WarrantyTransitPartDto> transit = await _settlements.GetTransitPartsAsync();

        List<WarrantyMissingPartDto> missing = await _settlements.GetMissingPartsAsync();

        List<WarrantyDefectivePartDto> defective = await _settlements.GetDefectivePartsAsync();

        return new WarrantyDashboardDto
        {
            Today = HrCalendar.Day(today),

            Waiting = waiting.Count,
            WaitingSales = waiting.Count(x => x.Kind == Sales),
            Approved = approved.Count,
            ApprovedSales = approved.Count(x => x.Kind == Sales),
            Processing = processing.Count,
            ProcessingSales = processing.Count(x => x.Kind == Sales),

            TransitParts = transit.Count,
            TransitValue = transit.Sum(x => x.Value),
            TransitEstimated = transit.Any(x => x.Estimated),

            MissingBikes = missing.Select(x => x.DonorUnitId).Distinct().Count(),
            MissingParts = missing.Count,

            DefectiveInCustody = defective.Count(x => x.Status == InCustody),

            Statuses =
                Order.Select(s => new WarrantyDashboardStatusDto
                {
                    Status = s,
                    Sales = period.Count(x => x.Status == s && x.Kind == Sales),
                    Service = period.Count(x => x.Status == s && x.Kind != Sales)
                }).ToList(),

            Brands = await _manufacturers.GetBrandsAsync(HrCalendar.Day(first), HrCalendar.Day(last), null),

            Attention =
                waiting.Concat(approved).Concat(processing)
                    .Select(c => new { Claim = c, Since = Since(c) })
                    .OrderBy(x => x.Since)
                    .ThenBy(x => x.Claim.SalesWarrantyClaimId)
                    .Take(AttentionRows)
                    .Select(x => new WarrantyDashboardClaimDto
                    {
                        PublicId = x.Claim.PublicId,
                        ClaimNo = x.Claim.ClaimNo,
                        Kind = x.Claim.Kind,
                        BrandName = x.Claim.BrandName,
                        CustomerName = x.Claim.CustomerName,
                        ChassisNo = x.Claim.ChassisNo,
                        Status = x.Claim.Status,
                        Since = HrCalendar.Day(x.Since),
                        Days = Math.Max(0, today.DayNumber - x.Since.DayNumber)
                    })
                    .ToList()
        };
    }
}
