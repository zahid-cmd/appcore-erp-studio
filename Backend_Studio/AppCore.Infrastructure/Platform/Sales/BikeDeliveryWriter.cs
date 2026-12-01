//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Entities.WarrantyManagement.WarrantyControl;
using AppCore.Infrastructure.Persistence;
using MotorBikesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;
using ProductCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductCategory;
using ProductSubCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductSubCategory;
using BikeModelsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeModels;
using MotorBikeUnitsEntity =
    AppCore.Domain.Entities.Procurement.MotorBikePurchase.MotorBikeUnits;
using SpecificationsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikeSpecifications;
using SpecificationItemsEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikeSpecificationItems;
using PdiTemplateItemsEntity =
    AppCore.Domain.Entities.Settings.ServiceSettings.PdiTemplateItems;
using PdiTemplateSectionsEntity =
    AppCore.Domain.Entities.Settings.ServiceSettings.PdiTemplateSections;
using ServicePolicyEntity =
    AppCore.Domain.Entities.Settings.ServiceSettings.ServicePolicy;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Bike Delivery Writer (2026-11-10) : shared by Bike Deliveries
// and Sales Invoices - MB (Delivery on Sale)
//
//   DeliveryNo    BDL-000001 (never reused)
//   Warranty      SWR-000001 : the Warranty Management policy of
//                 the bike's brand valid on the delivery date (a
//                 policy of its model wins), whole-bike period +
//                 km and the part coverages; it starts on the
//                 delivery date. No policy = no record.
//                 Rework (owner 2026-12-01) : per part, the coverage
//                 row of the bike's model wins over the all-models
//                 row; expiry = whole-bike end, else the latest
//                 part end. The record also keeps the battery type
//                 (spec item 'Battery'), battery no (the bike unit),
//                 charger serial (PDI item 'charger-serial'), the
//                 warranty contact and the benefits (with end dates).
//   Bangla        "...Bn" texts are kept escaped (ক ...)
//===============================================================

public static class BikeDeliveryWriter
{
    public const string StatusDelivered = "Delivered";

    public const string StatusUndone = "Undone";

    public const string WarrantyActive = "Active";

    public const string WarrantyVoid = "Void";

    public const string SourceBikeDelivery = "Bike Delivery";


    //===========================================================
    // Bangla (or any text outside ASCII) -> ক ... ; text that
    // is already escaped stays as it is
    //===========================================================

    public static string EscapeBn
    (
        string? value
    )
    {
        string text =
            (value ?? string.Empty).Trim();

        StringBuilder builder =
            new(text.Length);

        foreach (char c in text)
        {
            if (c < 128 && c != '\t')
            {
                builder.Append(c);
            }
            else if (c == '\t')
            {
                builder.Append(' ');
            }
            else
            {
                builder.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
            }
        }

        return builder.ToString();
    }


    //===========================================================
    // Codes : <prefix>-nnnnnn, highest used + 1
    //===========================================================

    private static string NextCode
    (
        string prefix,
        IEnumerable<string> codes
    )
    {
        int highest = 0;

        foreach (string code in codes)
        {
            string tail =
                (code ?? string.Empty).Trim();

            if (!tail.StartsWith(prefix + "-", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (int.TryParse(tail.Substring(prefix.Length + 1), NumberStyles.None, CultureInfo.InvariantCulture, out int number) && number > highest)
            {
                highest = number;
            }
        }

        return $"{prefix}-{highest + 1:D6}";
    }

    public static async Task<string>
        NextDeliveryNoAsync
        (
            AppDbContext context
        )
    {
        List<string> codes =
            await context
                .Set<BikeDeliveries>()
                .AsNoTracking()
                .Select(x => x.DeliveryNo)
                .ToListAsync();

        codes.AddRange(
            context
                .Set<BikeDeliveries>()
                .Local
                .Select(x => x.DeliveryNo));

        return NextCode("BDL", codes);
    }

    private static async Task<string>
        NextWarrantyCodeAsync
        (
            AppDbContext context
        )
    {
        List<string> codes =
            await context
                .Set<SalesWarrantyRecords>()
                .AsNoTracking()
                .Select(x => x.Code)
                .ToListAsync();

        codes.AddRange(
            context
                .Set<SalesWarrantyRecords>()
                .Local
                .Select(x => x.Code));

        return NextCode("SWR", codes);
    }


    //===========================================================
    // The bike's model and brand (product = MotorBikes)
    //===========================================================

    public sealed class BikeModelInfo
    {
        public long? BikeModelId { get; init; }

        public string ModelName { get; init; } = string.Empty;

        public long? BrandManagementId { get; init; }
    }

    public static async Task<BikeModelInfo>
        BikeModelAsync
        (
            AppDbContext context,
            long productId
        )
    {
        var bike =
            await
            (
                from b in context.Set<MotorBikesEntity>().AsNoTracking()
                join c in context.Set<ProductCategoryEntity>().AsNoTracking()
                    on b.ProductCategoryId equals c.ProductCategoryId
                join s in context.Set<ProductSubCategoryEntity>().AsNoTracking()
                    on b.ProductSubCategoryId equals s.ProductSubCategoryId into subs
                from s in subs.DefaultIfEmpty()
                where b.MotorBikeId == productId
                select new
                {
                    BrandId = (long?)c.BrandManagementId,
                    ModelId = s != null ? s.BikeModelId : null
                }
            )
            .FirstOrDefaultAsync();

        if (bike == null)
        {
            return new BikeModelInfo();
        }

        var model =
            bike.ModelId.HasValue
                ? await context
                    .Set<BikeModelsEntity>()
                    .AsNoTracking()
                    .Where(x => x.BikeModelId == bike.ModelId.Value)
                    .Select(x => new { x.ModelName, x.BrandManagementId })
                    .FirstOrDefaultAsync()
                : null;

        return new BikeModelInfo
        {
            BikeModelId = bike.ModelId,
            ModelName = model?.ModelName ?? string.Empty,
            BrandManagementId = bike.BrandId ?? model?.BrandManagementId
        };
    }


    //===========================================================
    // Warranty record of a saved delivery (caller saves)
    //===========================================================

    private static DateOnly? EndOf
    (
        DateOnly start,
        int value,
        string unit
    )
    {
        if (value <= 0)
        {
            return null;
        }

        DateOnly end =
            unit switch
            {
                "Days" => start.AddDays(value),
                "Months" => start.AddMonths(value),
                "Years" => start.AddYears(value),
                _ => start
            };

        return end.AddDays(-1);
    }

    public static async Task<SalesWarrantyRecords?>
        CreateWarrantyAsync
        (
            AppDbContext context,
            BikeDeliveries delivery,
            long userId,
            DateTime now
        )
    {
        // Warranty Management off for this company : a delivery
        // makes no warranty record. (Voiding a record made earlier
        // keeps working : VoidWarrantyAsync.)
        if (AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOff(
                AppCore.Application.Platform.Tenancy.ModuleKeys.Warranty))
        {
            return null;
        }

        BikeModelInfo info =
            await BikeModelAsync(context, delivery.ProductId);

        if (!info.BrandManagementId.HasValue)
        {
            return null;
        }

        long brand =
            info.BrandManagementId.Value;

        long? modelId =
            info.BikeModelId;

        DateOnly day =
            delivery.DeliveryDate;

        WarrantyPolicies? policy =
            await context
                .Set<WarrantyPolicies>()
                .AsNoTracking()
                .Where
                (
                    x =>
                        x.BrandManagementId == brand
                        && !x.IsDeleted
                        && x.IsActive
                        && x.EffectiveFrom <= day
                        && (x.EffectiveTo == null || x.EffectiveTo >= day)
                        && (x.BikeModelId == null || x.BikeModelId == modelId)
                )
                .OrderByDescending(x => x.BikeModelId != null)
                .ThenByDescending(x => x.EffectiveFrom)
                .FirstOrDefaultAsync();

        if (policy == null)
        {
            return null;
        }

        // Part coverages : the row for the bike's model wins over
        // the all-models row of the same part
        var coverageRows =
            await
            (
                from c in context.Set<WarrantyCoverages>().AsNoTracking()
                join p in context.Set<WarrantyParts>().AsNoTracking()
                    on c.WarrantyPartId equals p.WarrantyPartId
                where c.WarrantyPolicyId == policy.WarrantyPolicyId && !c.IsDeleted && c.IsActive
                orderby p.DisplayOrder, p.Name
                select new { c.WarrantyCoverageId, c.WarrantyPartId, p.Name, c.PeriodValue, c.PeriodUnit, c.KmLimit, c.Notes }
            )
            .ToListAsync();

        List<long> coverageIds =
            coverageRows.Select(x => x.WarrantyCoverageId).ToList();

        List<WarrantyCoverageModels> coverageModels =
            await context
                .Set<WarrantyCoverageModels>()
                .AsNoTracking()
                .Where(x => coverageIds.Contains(x.WarrantyCoverageId))
                .ToListAsync();

        var coverages =
            coverageRows
                .Where
                (
                    c =>
                    {
                        List<long> rowModels =
                            coverageModels.Where(m => m.WarrantyCoverageId == c.WarrantyCoverageId).Select(m => m.BikeModelId).ToList();

                        if (rowModels.Count > 0)
                        {
                            return modelId.HasValue && rowModels.Contains(modelId.Value);
                        }

                        // all-models row : only when the part has no
                        // row for this model
                        return !coverageRows.Any(
                            o =>
                                o.WarrantyPartId == c.WarrantyPartId
                                && o.WarrantyCoverageId != c.WarrantyCoverageId
                                && modelId.HasValue
                                && coverageModels.Any(m => m.WarrantyCoverageId == o.WarrantyCoverageId && m.BikeModelId == modelId.Value));
                    }
                )
                .GroupBy(c => c.WarrantyPartId)
                .Select(g => g.First())
                .ToList();

        DateOnly? bikeEnd =
            EndOf(day, policy.PeriodValue, policy.PeriodUnit);

        DateOnly? expiry =
            bikeEnd
            ?? coverages
                .Select(c => EndOf(day, c.PeriodValue, c.PeriodUnit))
                .Where(x => x.HasValue)
                .Max();

        string batteryType =
            Cut(await BatteryTypeAsync(context, modelId), 150);

        string batteryNo =
            Cut(await BatteryNoAsync(context, delivery.MotorBikeUnitId), 50);

        string chargerSerial =
            Cut(await ChargerSerialAsync(context, delivery), 100);

        SalesWarrantyRecords record =
            new()
            {
                Code = await NextWarrantyCodeAsync(context),
                SourceType = SourceBikeDelivery,
                SourceId = delivery.BikeDeliveryId,
                BranchId = delivery.BranchId,
                SalesInvoiceId = delivery.SalesInvoiceId,
                SalesInvoiceNo = delivery.SalesInvoiceNo,
                CustomerId = delivery.CustomerId,
                CustomerName = delivery.CustomerName,
                CustomerPhone = delivery.CustomerPhone,
                ProductId = delivery.ProductId,
                ProductName = delivery.ProductName,
                BikeModelId = modelId,
                ChassisNo = delivery.ChassisNo,
                EngineNo = delivery.EngineNo,
                WarrantyPolicyId = policy.WarrantyPolicyId,
                PolicyCode = policy.Code,
                PolicyName = policy.Name,
                StartDate = day,
                ExpiryDate = expiry,
                KmLimit = policy.KmLimit,
                Status = WarrantyActive,
                VoidReason = string.Empty,
                BatteryType = batteryType,
                BatteryNo = batteryNo,
                ChargerSerial = chargerSerial,
                ContactPhone = policy.ContactPhone ?? string.Empty,
                ContactHours = policy.ContactHours ?? string.Empty,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = now
            };

        context.Set<SalesWarrantyRecords>().Add(record);

        await context.SaveChangesAsync();

        foreach (var c in coverages)
        {
            context.Set<SalesWarrantyRecordParts>().Add(
                new SalesWarrantyRecordParts
                {
                    SalesWarrantyRecordId = record.SalesWarrantyRecordId,
                    WarrantyPartId = c.WarrantyPartId,
                    PartName = c.Name,
                    ExpiryDate = EndOf(day, c.PeriodValue, c.PeriodUnit),
                    KmLimit = c.KmLimit,
                    Notes = c.Notes ?? string.Empty
                });
        }

        await AddBenefitsAsync(context, record.SalesWarrantyRecordId, policy, day);

        return record;
    }


    //===========================================================
    // Warranty rework helpers (owner 2026-12-01)
    //===========================================================

    public const string ChargerSerialKey = "charger-serial";

    private static string Cut(string? value, int max)
    {
        string text = (value ?? string.Empty).Trim();

        return text.Length > max ? text.Substring(0, max) : text;
    }

    // The spec item labelled 'Battery' of the model's specification
    // (e.g. "72V 32Ah Graphene")
    private static async Task<string> BatteryTypeAsync
    (
        AppDbContext context,
        long? modelId
    )
    {
        if (!modelId.HasValue)
        {
            return string.Empty;
        }

        try
        {
            return
                await
                (
                    from i in context.Set<SpecificationItemsEntity>().AsNoTracking()
                    join sp in context.Set<SpecificationsEntity>().AsNoTracking()
                        on i.MotorBikeSpecificationId equals sp.MotorBikeSpecificationId
                    where sp.BikeModelId == modelId.Value && !sp.IsDeleted && i.Label.ToLower() == "battery"
                    orderby sp.MotorBikeSpecificationId descending, i.LineNo
                    select i.Value
                )
                .FirstOrDefaultAsync()
                ?? string.Empty;
        }
        catch
        {
            return string.Empty;
        }
    }

    private static async Task<string> BatteryNoAsync
    (
        AppDbContext context,
        long? unitId
    )
    {
        if (!unitId.HasValue)
        {
            return string.Empty;
        }

        return
            await context
                .Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(x => x.MotorBikeUnitId == unitId.Value)
                .Select(x => x.BatteryNo)
                .FirstOrDefaultAsync()
            ?? string.Empty;
    }

    // The answer of the PDI item marked 'charger-serial' (else an
    // item whose text starts with "Charger serial"). The answers may
    // still be unsaved (added by the caller).
    private static async Task<string> ChargerSerialAsync
    (
        AppDbContext context,
        BikeDeliveries delivery
    )
    {
        List<BikeDeliveryAnswers> answers =
            context.Set<BikeDeliveryAnswers>().Local
                .Where(x => x.BikeDeliveryId == delivery.BikeDeliveryId)
                .ToList();

        if (answers.Count == 0)
        {
            answers =
                await context
                    .Set<BikeDeliveryAnswers>()
                    .AsNoTracking()
                    .Where(x => x.BikeDeliveryId == delivery.BikeDeliveryId)
                    .ToListAsync();
        }

        if (answers.Count == 0)
        {
            return string.Empty;
        }

        List<string> keyTexts = new();

        if (delivery.PdiTemplateId.HasValue)
        {
            keyTexts =
                await
                (
                    from i in context.Set<PdiTemplateItemsEntity>().AsNoTracking()
                    join sc in context.Set<PdiTemplateSectionsEntity>().AsNoTracking()
                        on i.PdiTemplateSectionId equals sc.PdiTemplateSectionId
                    where sc.PdiTemplateId == delivery.PdiTemplateId.Value && i.ItemKey == ChargerSerialKey
                    select i.Text
                )
                .ToListAsync();
        }

        BikeDeliveryAnswers? answer =
            answers.FirstOrDefault(
                x => keyTexts.Any(t => string.Equals(t.Trim(), x.ItemText.Trim(), StringComparison.OrdinalIgnoreCase)))
            ?? answers.FirstOrDefault(
                x => x.ItemText.Trim().StartsWith("charger serial", StringComparison.OrdinalIgnoreCase));

        if (answer == null)
        {
            return string.Empty;
        }

        string value = (answer.Answer ?? string.Empty).Trim();

        // a Check answer ("OK") is not a serial : take the remark
        if (value.Length == 0 || value == "OK" || value == "Not OK" || value == "N/A")
        {
            value = (answer.Remark ?? string.Empty).Trim();
        }

        return value;
    }

    // The benefits of the policy, copied with their end on the
    // record (caller saves)
    private static async Task AddBenefitsAsync
    (
        AppDbContext context,
        long recordId,
        WarrantyPolicies policy,
        DateOnly day
    )
    {
        List<WarrantyBenefits> benefits =
            await context
                .Set<WarrantyBenefits>()
                .AsNoTracking()
                .Where(x => x.WarrantyPolicyId == policy.WarrantyPolicyId && !x.IsDeleted && x.IsActive)
                .OrderBy(x => x.DisplayOrder)
                .ThenBy(x => x.Code)
                .ToListAsync();

        if (benefits.Count == 0)
        {
            return;
        }

        int freeServices = 0;

        try
        {
            freeServices =
                await context
                    .Set<ServicePolicyEntity>()
                    .AsNoTracking()
                    .Where(x => x.BrandManagementId == policy.BrandManagementId && !x.IsDeleted && x.IsActive)
                    .Select(x => (int?)x.FreeServiceCount)
                    .MaxAsync()
                ?? 0;
        }
        catch
        {
            freeServices = 0;
        }

        int order = 0;

        foreach (WarrantyBenefits b in benefits)
        {
            order++;

            DateOnly? end = null;
            string endText = string.Empty;

            if (b.PeriodValue > 0 && b.PeriodUnit == "Hours")
            {
                endText = $"{b.PeriodValue} hour{(b.PeriodValue == 1 ? string.Empty : "s")} after each repair";
            }
            else if (b.PeriodValue > 0)
            {
                end = EndOf(day, b.PeriodValue, b.PeriodUnit);
            }

            if (b.BenefitType == "Free Services" && freeServices > 0)
            {
                string count = $"{freeServices} free service{(freeServices == 1 ? string.Empty : "s")}";

                endText = endText.Length == 0 ? count : $"{count}, {endText}";
            }

            context.Set<SalesWarrantyRecordBenefits>().Add(
                new SalesWarrantyRecordBenefits
                {
                    SalesWarrantyRecordId = recordId,
                    BenefitType = b.BenefitType,
                    Title = Cut(b.Title, 150),
                    EndDate = end,
                    EndText = Cut(endText, 100),
                    Notes = Cut(b.Notes, 500),
                    DisplayOrder = order
                });
        }
    }


    //===========================================================
    // Void the warranty of a delivery (undo / invoice cancelled)
    //===========================================================

    public static async Task
        VoidWarrantyAsync
        (
            AppDbContext context,
            long deliveryId,
            string reason,
            long userId,
            DateTime now
        )
    {
        List<SalesWarrantyRecords> records =
            await context
                .Set<SalesWarrantyRecords>()
                .Where(x => x.SourceType == SourceBikeDelivery && x.SourceId == deliveryId && !x.IsDeleted && x.Status != WarrantyVoid)
                .ToListAsync();

        foreach (SalesWarrantyRecords record in records)
        {
            record.Status = WarrantyVoid;
            record.VoidReason = reason.Length > 500 ? reason.Substring(0, 500) : reason;
            record.ModifiedBy = userId;
            record.ModifiedDate = now;
        }
    }


    //===========================================================
    // Delivery on Sale : a delivery (no PDI) + its warranty for
    // one posted invoice line (caller saves)
    //===========================================================

    public static async Task
        RecordOnSaleAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            SalesInvoiceLine line,
            IMotorBikeSaleLine bike,
            bool isElectric,
            long userId,
            DateTime now
        )
    {
        bool exists =
            await context
                .Set<BikeDeliveries>()
                .AnyAsync(x => x.SalesInvoiceLineId == line.SalesInvoiceLineId && x.Status == StatusDelivered && !x.IsDeleted);

        if (exists)
        {
            return;
        }

        BikeModelInfo info =
            await BikeModelAsync(context, line.ProductId);

        BikeDeliveries delivery =
            new()
            {
                DeliveryNo = await NextDeliveryNoAsync(context),
                BranchId = header.BranchId,
                BranchName = header.BranchName ?? string.Empty,
                SalesInvoiceId = header.SalesInvoiceId,
                SalesInvoiceNo = header.InvoiceNo ?? string.Empty,
                SalesInvoiceDate = header.InvoiceDate,
                SalesInvoiceLineId = line.SalesInvoiceLineId,
                CustomerId = header.CustomerId,
                CustomerCode = header.CustomerCode ?? string.Empty,
                CustomerName = header.CustomerName ?? string.Empty,
                CustomerPhone = header.CustomerPhone ?? string.Empty,
                ProductId = line.ProductId,
                ProductCode = line.ProductCode ?? string.Empty,
                ProductName = line.ProductName ?? string.Empty,
                BikeModelId = info.BikeModelId,
                ModelName = info.ModelName,
                MotorBikeUnitId = bike.MotorBikeUnitId,
                ChassisNo = bike.ChassisNo ?? string.Empty,
                EngineNo = bike.EngineNo ?? string.Empty,
                ColorName = bike.ColorName ?? string.Empty,
                IsElectric = isElectric,
                DeliveryDate = header.InvoiceDate,
                ReceivedBy = "Customer",
                ReceiverName = header.CustomerName ?? string.Empty,
                ReceiverPhone = header.CustomerPhone ?? string.Empty,
                OdometerKm = 0,
                Remarks = "Delivered on sale (Delivery on Sale).",
                Status = StatusDelivered,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = now
            };

        context.Set<BikeDeliveries>().Add(delivery);

        await context.SaveChangesAsync();

        await CreateWarrantyAsync(context, delivery, userId, now);

        // The gifts the invoice took out of stock go with the bike
        await BikeGiftWriter.MarkGivenAsync(
            context,
            line.SalesInvoiceLineId,
            delivery.BikeDeliveryId,
            delivery.DeliveryDate,
            userId,
            now);
    }


    //===========================================================
    // Invoice cancelled : its deliveries undone, warranties void
    // (caller saves). salesInvoiceLineId (Sales Returns - MB) : only
    // that line's delivery, with the return as the reason.
    //
    // keepDelivered (owner 2026-11-28, Sales Returns - MB) : the
    // bike WAS delivered and came back later, so the delivery stays
    // Delivered (its PDI sheet and challan stay valid). Only the
    // warranty goes void; the return is written in UndoReason /
    // UndoneDate ("Returned ..." on the page). A delivery that is
    // Delivered with an UndoReason = returned.
    //===========================================================

    public static async Task
        UndoForInvoiceAsync
        (
            AppDbContext context,
            long salesInvoiceId,
            string invoiceNo,
            long userId,
            DateTime now,
            long? salesInvoiceLineId = null,
            string? reasonText = null,
            bool keepDelivered = false
        )
    {
        List<BikeDeliveries> deliveries =
            await context
                .Set<BikeDeliveries>()
                .Where(x => x.SalesInvoiceId == salesInvoiceId
                            && x.Status == StatusDelivered
                            && !x.IsDeleted
                            && (salesInvoiceLineId == null || x.SalesInvoiceLineId == salesInvoiceLineId))
                .ToListAsync();

        string reason =
            string.IsNullOrWhiteSpace(reasonText)
                ? $"Sales invoice {invoiceNo} cancelled."
                : (reasonText.Length > 500 ? reasonText.Substring(0, 500) : reasonText);

        foreach (BikeDeliveries delivery in deliveries)
        {
            if (!keepDelivered)
            {
                delivery.Status = StatusUndone;
            }

            delivery.UndoneBy = userId;
            delivery.UndoneDate = now;
            delivery.UndoReason = reason;
            delivery.ModifiedBy = userId;
            delivery.ModifiedDate = now;

            await VoidWarrantyAsync(context, delivery.BikeDeliveryId, reason, userId, now);
        }
    }
}
