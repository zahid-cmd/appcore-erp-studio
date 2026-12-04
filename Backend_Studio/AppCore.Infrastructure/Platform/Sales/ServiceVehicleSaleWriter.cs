//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.EnquiryManagement.EnquiryProfiles;
using AppCore.Application.Platform.Tenancy;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Persistence;
using MotorBikesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;
using ProductCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductCategory;
using ProductSubCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductSubCategory;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Service Vehicle Sale Writer (owner 2026-12-02 : a sold bike must
// be known to Service)
//
// Sales Invoices - MB posted : every chassis of the invoice becomes
// a Service Vehicle (Enquiry Management > Sold Bikes) with the
// service schedule of its brand's Service Policy, counted from the
// invoice date. The job card finds the bike, its free services and
// its warranty from there.
//
// Invoice cancelled / bike returned : the Service Vehicle is
// stopped (Inactive, no more reminders), with the reason.
//
// Runs inside the invoice's transaction. Made with Enquiry
// Management off too (owner 2026-12-05). A bike whose model is not a
// Motor Bikes sub category is left out (the sale is never refused
// because of the service side).
//===============================================================

public static class ServiceVehicleSaleWriter
{
    public const string SaleDocType = "Sales Invoice - MB";


    // Owner 2026-12-05 : the schedule belongs to the sold bike, not
    // to Enquiry Management. It is made on every sale (the workshop
    // needs it for the free services, the customer gets it printed
    // with the invoice); Enquiry Management only adds the follow-up.


    //===========================================================
    // Posted : one Service Vehicle per chassis
    //===========================================================

    public static async Task
        RegisterForInvoiceAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            IEnumerable<SalesInvoiceLine> lines,
            long userId
        )
    {

        var sold =
            lines
                .Where(x => x is IMotorBikeSaleLine b
                            && (b.MotorBikeUnitId ?? 0) > 0
                            && !string.IsNullOrWhiteSpace(b.ChassisNo))
                .Select(x => new { Line = x, Bike = (IMotorBikeSaleLine)x })
                .ToList();

        if (sold.Count == 0)
        {
            return;
        }

        List<long> productIds =
            sold.Select(x => x.Line.ProductId).Distinct().ToList();

        // The model of a bike = its Product Sub Category, of a
        // Motor Bikes category
        Dictionary<long, long> models =
            (await
                (
                    from b in context.Set<MotorBikesEntity>().AsNoTracking()
                    join s in context.Set<ProductSubCategoryEntity>().AsNoTracking()
                        on b.ProductSubCategoryId equals s.ProductSubCategoryId
                    join c in context.Set<ProductCategoryEntity>().AsNoTracking()
                        on s.ProductCategoryId equals c.ProductCategoryId
                    where productIds.Contains(b.MotorBikeId)
                          && !s.IsDeleted
                          && !c.IsDeleted
                          && c.CategoryType == "Motor Bikes"
                    select new { b.MotorBikeId, s.ProductSubCategoryId }
                )
                .ToListAsync())
            .GroupBy(x => x.MotorBikeId)
            .ToDictionary(g => g.Key, g => g.First().ProductSubCategoryId);

        ServiceEnquiriesRepository vehicles =
            new ServiceEnquiriesRepository(context);

        foreach (var x in sold)
        {
            if (!models.TryGetValue(x.Line.ProductId, out long modelId))
            {
                continue;
            }

            await vehicles.CreateScheduleForSaleAsync(
                new SoldBikeInput
                {
                    SaleDocType = SaleDocType,
                    SaleDocId = header.SalesInvoiceId,
                    SaleDocNo = header.InvoiceNo ?? string.Empty,
                    SaleDate = header.InvoiceDate,
                    BranchId = header.BranchId,
                    ChassisNo = x.Bike.ChassisNo ?? string.Empty,
                    EngineNo = x.Bike.EngineNo ?? string.Empty,
                    RegistrationNo = string.Empty,
                    ModelId = modelId,
                    ColorName = x.Bike.ColorName ?? string.Empty,
                    CustomerId = header.CustomerId,
                    CustomerName = header.CustomerName ?? string.Empty,
                    Mobile = header.CustomerPhone ?? string.Empty,
                    UserId = userId
                });
        }
    }


    //===========================================================
    // Cancelled (every bike of the invoice) / returned (one
    // chassis) : stopped. Works with Enquiry Management off too,
    // so a bike made earlier never stays live.
    //===========================================================

    public static async Task
        StopForInvoiceAsync
        (
            AppDbContext context,
            long salesInvoiceId,
            string reason,
            long userId,
            string? chassisNo = null
        )
    {
        await new ServiceEnquiriesRepository(context)
            .VoidScheduleForSaleAsync(
                SaleDocType,
                salesInvoiceId,
                userId,
                chassisNo,
                reason);
    }
}
