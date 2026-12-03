//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Platform.Tenancy;
using AppCore.Application.SalesOperations.Shared;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Infrastructure.Configurations.EnquiryManagement.EnquiryProfiles;
using AppCore.Infrastructure.Persistence;
using SalesEnquiriesEntity =
    AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles.SalesEnquiries;
using EnquirySetupsEntity =
    AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles.EnquirySetups;
using CustomerProfilesEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;
// the enquiry link is on Sales Invoices - MB only
using SalesInvoicesMbEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb;
using EnquiryContactsEntity =
    AppCore.Domain.Entities.EnquiryManagement.EnquiryProfiles.EnquiryContacts;
using UserProfileEntity =
    AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile;
using MotorBikesEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;
using ProductCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductCategory;
using ProductSubCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductSubCategory;
using BrandManagementEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Platform.Sales;


//===============================================================
// Enquiry Sale Link (owner 2026-12-03 : "Enquiry Driven Customer
// Setup")
//
// Enquiry Management is independent : Sales knows it only through
// this class. It works when the company has Enquiry Management AND
// the switch CFG-MOD-010-0042 is ON (default OFF); else every
// method does nothing and the sales invoice is as it always was.
//
// ON, Sales Invoices - MB :
//   - the invoice is saved with the Sales Enquiry it comes from
//     (required). The link lives on the enquiry (SaleId, SaleNo);
//     the sales tables hold nothing of it.
//   - a referrer's enquiry (the buyer is another person) is never
//     used up : it stays open for more sales. The sale is carried
//     by the buyer's own enquiry, made by the system when he has
//     none ("ReferredByEnquiryId" says who brought him).
//   - a customer with no enquiry (first sale or repeat) : the system makes his
//     enquiry on save.
//   - posted    : the enquiry is Matured (sale no, customer).
//   - cancelled, bike returned, draft deleted : the enquiry is
//     open again, follow-up due today.
//
// Every method runs inside the invoice's transaction.
//===============================================================

public static class EnquirySaleLink
{
    public const string RequiredMessage =
        "Enquiry Driven Customer Setup is ON : pick the Sales Enquiry of this sale first (Customer card > Enquiry).";


    // The company has Enquiry Management and the switch is ON
    public static async Task<bool> DrivenAsync(AppDbContext context)
    {
        return ModuleSwitch.IsOn(ModuleKeys.Enquiry)
               && await EnquirySwitches.OnAsync(context, EnquirySwitches.CustomerSetup, false);
    }


    private static IQueryable<SalesEnquiriesEntity> OfInvoice(AppDbContext context, long invoiceId)
    {
        return context.Set<SalesEnquiriesEntity>()
            .Where(x => !x.IsDeleted && x.SaleId == invoiceId);
    }


    //===========================================================
    // The invoice form : is it driven, and the enquiries that can
    // be picked (open, not on another invoice; the invoice's own
    // one stays in the list)
    //===========================================================

    public static async Task<SalesInvoiceEnquiryLinkDto>
        ForFormAsync
        (
            AppDbContext context,
            long invoiceId
        )
    {
        SalesInvoiceEnquiryLinkDto result =
            new();

        if (!await DrivenAsync(context))
        {
            return result;
        }

        result.Driven = true;

        List<long> openStatuses =
            await context.Set<EnquirySetupsEntity>()
                .AsNoTracking()
                .Where(x => x.SetupType == "Status" && x.Stage == "Open")
                .Select(x => x.EnquirySetupId)
                .ToListAsync();

        var rows =
            await context.Set<SalesEnquiriesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && ((invoiceId > 0 && x.SaleId == invoiceId)
                                || (!x.IsMatured
                                    && x.SaleId == null
                                    && openStatuses.Contains(x.StatusId))))
                .OrderByDescending(x => x.EnquiryDate)
                .ThenByDescending(x => x.SalesEnquiryId)
                .Take(500)
                .Select(x => new
                {
                    x.SalesEnquiryId,
                    x.EnquiryNo,
                    x.EnquiryDate,
                    x.BranchName,
                    x.EnquirerName,
                    x.EnquirerMobile,
                    x.ModelName,
                    x.PreferredColor,
                    x.EnquiryFor,
                    x.ReferredByEnquiryId
                })
                .ToListAsync();

        // the referrer who brought the invoice's own enquiry
        List<long> referrerIds =
            rows.Where(x => x.ReferredByEnquiryId.HasValue).Select(x => x.ReferredByEnquiryId!.Value).Distinct().ToList();

        Dictionary<long, string> referrers =
            referrerIds.Count == 0
                ? new Dictionary<long, string>()
                : (await context.Set<SalesEnquiriesEntity>()
                        .AsNoTracking()
                        .Where(x => referrerIds.Contains(x.SalesEnquiryId))
                        .Select(x => new { x.SalesEnquiryId, x.EnquirerName, x.EnquirerMobile, x.EnquiryNo })
                        .ToListAsync())
                    .ToDictionary(x => x.SalesEnquiryId, x => $"{x.EnquirerName} - {x.EnquirerMobile} - {x.EnquiryNo}");

        List<string> mobiles =
            rows.Select(x => x.EnquirerMobile).Where(x => x != string.Empty).Distinct().ToList();

        // Already a customer ? (by mobile, as the enquiry form shows)
        var customers =
            await context.Set<CustomerProfilesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && (mobiles.Contains(x.Phone1) || mobiles.Contains(x.Phone2)))
                .Select(x => new { x.Phone1, x.Phone2 })
                .ToListAsync();

        HashSet<string> known =
            customers
                .SelectMany(x => new[] { x.Phone1 ?? string.Empty, x.Phone2 ?? string.Empty })
                .Where(x => x.Length > 0)
                .ToHashSet();

        result.Enquiries =
            rows
                .Select(x => new SalesInvoiceEnquiryDto
                {
                    SalesEnquiryId = x.SalesEnquiryId,
                    EnquiryNo = x.EnquiryNo,
                    EnquiryDate = x.EnquiryDate,
                    BranchName = x.BranchName,
                    EnquirerName = x.EnquirerName,
                    EnquirerMobile = x.EnquirerMobile,
                    ModelName = x.ModelName,
                    PreferredColor = x.PreferredColor,
                    IsCustomer = known.Contains(x.EnquirerMobile),
                    EnquiryFor = x.EnquiryFor == "Referrer" ? "Referrer" : "Self",
                    ReferredBy =
                        x.ReferredByEnquiryId.HasValue && referrers.TryGetValue(x.ReferredByEnquiryId.Value, out string? by)
                            ? by
                            : string.Empty
                })
                .ToList();

        return result;
    }


    //===========================================================
    // Referrer Sales : every sale a referrer brought (the buyer's
    // enquiry says who), newest first. A cancelled sale is not
    // here : its enquiry is free again. A returned sale stays (its
    // enquiry stays Matured) and is marked Returned / Partly
    // Returned (owner 2026-12-04).
    //===========================================================
    public static async Task<List<ReferrerSaleDto>>
        ReferrerSalesAsync
        (
            AppDbContext context,
            DateOnly? fromDate,
            DateOnly? toDate
        )
    {
        var rows =
            await (
                from e in context.Set<SalesEnquiriesEntity>().AsNoTracking()
                join r in context.Set<SalesEnquiriesEntity>().AsNoTracking()
                    on e.ReferredByEnquiryId equals r.SalesEnquiryId
                join h in context.Set<SalesInvoicesMbEntity>().AsNoTracking()
                    on e.SaleId equals h.SalesInvoiceId
                where !e.IsDeleted
                      && !h.IsDeleted
                      && (fromDate == null || h.InvoiceDate >= fromDate)
                      && (toDate == null || h.InvoiceDate <= toDate)
                orderby h.InvoiceDate descending, h.SalesInvoiceId descending
                select new ReferrerSaleDto
                {
                    ReferrerEnquiryId = r.SalesEnquiryId,
                    ReferrerEnquiryNo = r.EnquiryNo,
                    ReferrerName = r.EnquirerName,
                    ReferrerMobile = r.EnquirerMobile,
                    SalesInvoiceId = h.SalesInvoiceId,
                    SaleNo = h.InvoiceNo ?? string.Empty,
                    InvoiceDate = h.InvoiceDate,
                    Status = h.Status,
                    BranchName = h.BranchName,
                    CustomerName = h.CustomerName,
                    CustomerPhone = h.CustomerPhone,
                    BikeName = e.ModelName,
                    InvoiceTotal = h.InvoiceTotal,
                    EnquiryNo = e.EnquiryNo
                })
            .Take(2000)
            .ToListAsync();

        // the invoice keeps the name as "NAME - mobile" : the page
        // prints the mobile itself
        foreach (var row in rows)
        {
            row.CustomerName =
                PlainName(row.CustomerName, row.CustomerPhone);
        }

        // a posted sale with a posted sales return : Returned, or
        // Partly Returned when only some of its bikes came back
        List<long> postedIds =
            rows.Where(x => x.Status == "Posted").Select(x => x.SalesInvoiceId).Distinct().ToList();

        if (postedIds.Count > 0)
        {
            var returned =
                await context.Set<SalesReturns>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted
                                && x.ProductType == "MB"
                                && x.Status == "Posted"
                                && postedIds.Contains(x.SalesInvoiceId))
                    .GroupBy(x => x.SalesInvoiceId)
                    .Select(g => new { SalesInvoiceId = g.Key, Quantity = g.Sum(x => x.TotalQuantity) })
                    .ToListAsync();

            if (returned.Count > 0)
            {
                List<long> returnedIds =
                    returned.Select(x => x.SalesInvoiceId).ToList();

                var sold =
                    await context.Set<SalesInvoicesMbEntity>()
                        .AsNoTracking()
                        .Where(x => returnedIds.Contains(x.SalesInvoiceId))
                        .Select(x => new { x.SalesInvoiceId, x.TotalQuantity })
                        .ToListAsync();

                foreach (var row in rows.Where(x => x.Status == "Posted"))
                {
                    var back =
                        returned.FirstOrDefault(x => x.SalesInvoiceId == row.SalesInvoiceId);

                    if (back == null)
                    {
                        continue;
                    }

                    decimal quantity =
                        sold.FirstOrDefault(x => x.SalesInvoiceId == row.SalesInvoiceId)?.TotalQuantity ?? 0m;

                    row.Status =
                        back.Quantity < quantity ? "Partly Returned" : "Returned";
                }
            }
        }

        return rows;
    }


    //===========================================================
    // The enquiry of an invoice (view) : id and number, else
    // (null, "")
    //===========================================================

    public static async Task<(long? Id, string No)>
        OfInvoiceAsync
        (
            AppDbContext context,
            long invoiceId
        )
    {
        if (!ModuleSwitch.IsOn(ModuleKeys.Enquiry))
        {
            return (null, string.Empty);
        }

        var row =
            await OfInvoice(context, invoiceId)
                .AsNoTracking()
                .OrderBy(x => x.SalesEnquiryId)
                .Select(x => new { x.SalesEnquiryId, x.EnquiryNo })
                .FirstOrDefaultAsync();

        return row == null
            ? (null, string.Empty)
            : (row.SalesEnquiryId, row.EnquiryNo);
    }


    //===========================================================
    // Saved (draft) : the invoice takes its enquiry.
    //
    //   picked, the enquirer is the buyer : that enquiry carries the
    //     sale (as always).
    //   picked, the buyer is another person : the enquirer is a
    //     REFERRER. His enquiry stays open and free; the buyer's own
    //     enquiry carries the sale (his open one, else made here).
    //   nothing picked : the buyer's own open enquiry, else made
    //     here (first sale or repeat).
    //===========================================================
    public static async Task
        LinkAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            long? enquiryId,
            long userId,
            long bikeProductId = 0
        )
    {
        if (!await DrivenAsync(context))
        {
            return;
        }

        string phone =
            Digits(header.CustomerPhone);

        List<SalesEnquiriesEntity> mine =
            await OfInvoice(context, header.SalesInvoiceId)
                .OrderBy(x => x.SalesEnquiryId)
                .ToListAsync();

        SalesEnquiriesEntity? picked =
            enquiryId is > 0
                ? mine.FirstOrDefault(x => x.SalesEnquiryId == enquiryId)
                  ?? await context.Set<SalesEnquiriesEntity>()
                      .FirstOrDefaultAsync(x => x.SalesEnquiryId == enquiryId && !x.IsDeleted)
                  ?? throw new InvalidOperationException("The Sales Enquiry picked on the invoice was not found.")
                : mine.FirstOrDefault();

        SalesEnquiriesEntity? own = null;

        SalesEnquiriesEntity? referrer = null;

        if (picked != null)
        {
            bool samePerson =
                phone.Length > 0 && Digits(picked.EnquirerMobile) == phone;

            bool onThisInvoice =
                picked.SaleId == header.SalesInvoiceId;

            if (picked.IsAutoCreated && (samePerson || (onThisInvoice && NoPhone(phone, picked))))
            {
                // made here before : it follows the invoice's customer.
                // Another person's one, picked on a new invoice, is an
                // enquiry like any other (referrer) (owner 2026-12-03)
                own = picked;
            }
            else if (picked.IsAutoCreated && onThisInvoice)
            {
                // the buyer of the draft changed (owner 2026-12-04) :
                // this enquiry is the other person's. It leaves the
                // invoice below (made for this draft : removed; an
                // older one : free again, in its own name) and the
                // new buyer gets his own
            }
            else if (samePerson && picked.EnquiryFor == "Referrer" && await HasReferredAsync(context, picked.SalesEnquiryId))
            {
                // a referrer who buys a bike himself : his referrer
                // enquiry stays as it is, the sale gets its own
            }
            else if (samePerson)
            {
                own = picked;
            }
            else
            {
                referrer = picked;
            }
        }

        if (own != null && own.SaleId != header.SalesInvoiceId)
        {
            await EnsureFreeAsync(context, own);
        }

        if (referrer != null)
        {
            if (referrer.SaleId == header.SalesInvoiceId)
            {
                // it was the invoice's own enquiry, the buyer changed
                Free(referrer, userId);
            }
            else
            {
                await EnsureFreeAsync(context, referrer);
            }

            referrer.EnquiryFor = "Referrer";
            referrer.ModifiedBy = userId;
            referrer.ModifiedDate = DateTime.UtcNow;
        }

        // the buyer's own enquiry : on the invoice already, else his
        // open one, else made here
        own ??=
            mine.FirstOrDefault(x => x != referrer && (Digits(x.EnquirerMobile) == phone || (x.IsAutoCreated && NoPhone(phone, x))));

        own ??=
            await OpenOwnAsync(context, phone, referrer?.SalesEnquiryId);

        // No enquiry of his own : the system makes it, for a first
        // sale too (owner 2026-12-03; before, only a repeat customer)
        if (own == null)
        {
            own =
                await CreateAutoAsync(context, header, userId);
        }

        if (own.IsAutoCreated)
        {
            await FillAutoAsync(context, own, header, bikeProductId, userId);
        }
        else if (Digits(own.EnquirerMobile) == phone && own.EnquiryFor == "Referrer")
        {
            // he buys himself after all
            own.EnquiryFor = "Self";
        }

        if (referrer != null)
        {
            own.ReferredByEnquiryId = referrer.SalesEnquiryId;
        }

        // one enquiry per invoice : the others are free again (one
        // made here and not used is removed)
        foreach (SalesEnquiriesEntity other in mine.Where(x => x != own && x != referrer))
        {
            Free(other, userId);

            // made for this very invoice and not used : removed. An
            // older one (reopened by a cancel, then picked) stays, open
            // and in its own person's name
            if (other.IsAutoCreated && other.CreatedDate >= header.CreatedDate)
            {
                other.IsDeleted = true;
                other.DeletedBy = userId;
                other.DeletedDate = DateTime.UtcNow;
            }
        }

        own.SaleId = header.SalesInvoiceId;
        own.SaleNo = header.InvoiceNo ?? string.Empty;
        own.CustomerId = header.CustomerId;
        own.CustomerName = header.CustomerName ?? string.Empty;
        own.ModifiedBy = userId;
        own.ModifiedDate = DateTime.UtcNow;

        await context.SaveChangesAsync();
    }


    // No mobile to tell the two people apart (walk-in with no phone)
    private static bool NoPhone(string phone, SalesEnquiriesEntity enquiry)
    {
        return phone.Length == 0 || Digits(enquiry.EnquirerMobile).Length == 0;
    }


    // Open, not matured, on no other invoice : else refused
    private static async Task EnsureFreeAsync(AppDbContext context, SalesEnquiriesEntity enquiry)
    {
        if (enquiry.IsMatured)
        {
            throw new InvalidOperationException(
                $"Sales Enquiry {enquiry.EnquiryNo} is already matured on {enquiry.SaleNo}.");
        }

        if (enquiry.SaleId != null)
        {
            throw new InvalidOperationException(
                $"Sales Enquiry {enquiry.EnquiryNo} is already on Sales Invoice {enquiry.SaleNo}.");
        }

        string stage =
            await context.Set<EnquirySetupsEntity>()
                .AsNoTracking()
                .Where(x => x.EnquirySetupId == enquiry.StatusId)
                .Select(x => x.Stage)
                .FirstOrDefaultAsync()
            ?? string.Empty;

        if (stage != "Open")
        {
            throw new InvalidOperationException(
                $"Sales Enquiry {enquiry.EnquiryNo} is suspended : open it again with a follow-up first.");
        }
    }


    // The referrer has brought a sale already
    private static Task<bool> HasReferredAsync(AppDbContext context, long referrerId)
    {
        return context.Set<SalesEnquiriesEntity>()
            .AsNoTracking()
            .AnyAsync(x => !x.IsDeleted && x.ReferredByEnquiryId == referrerId && x.SaleId != null);
    }


    // The buyer's own open enquiry (by mobile), not a referrer's one
    private static async Task<SalesEnquiriesEntity?>
        OpenOwnAsync
        (
            AppDbContext context,
            string phone,
            long? notId
        )
    {
        if (phone.Length == 0)
        {
            return null;
        }

        List<long> openStatuses =
            await context.Set<EnquirySetupsEntity>()
                .AsNoTracking()
                .Where(x => x.SetupType == "Status" && x.Stage == "Open")
                .Select(x => x.EnquirySetupId)
                .ToListAsync();

        return await context.Set<SalesEnquiriesEntity>()
            .Where(x => !x.IsDeleted
                        && !x.IsMatured
                        && x.SaleId == null
                        && x.EnquirerMobile == phone
                        && x.EnquiryFor != "Referrer"
                        && x.SalesEnquiryId != (notId ?? 0)
                        && openStatuses.Contains(x.StatusId))
            .OrderByDescending(x => x.EnquiryDate)
            .ThenByDescending(x => x.SalesEnquiryId)
            .FirstOrDefaultAsync();
    }


    //===========================================================
    // The enquiry made by the system (number taken under the same
    // month lock as Sales Enquiries : SalesEnquiriesRepository)
    //===========================================================
    private const string AutoEnquiryType = "SAL";

    private const int AutoLockKey = 4501;

    private static async Task<SalesEnquiriesEntity>
        CreateAutoAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            long userId
        )
    {
        List<EnquirySetupsEntity> setups =
            await context.Set<EnquirySetupsEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive)
                .ToListAsync();

        EnquirySetupsEntity? source =
            setups.FirstOrDefault(x => x.SetupType == "Source" && x.IsDefault)
            ?? setups.Where(x => x.SetupType == "Source").OrderBy(x => x.DisplayOrder).FirstOrDefault();

        EnquirySetupsEntity? status =
            setups.FirstOrDefault(x => x.SetupType == "Status" && x.Stage == "Open" && x.IsDefault)
            ?? setups.Where(x => x.SetupType == "Status" && x.Stage == "Open").OrderBy(x => x.DisplayOrder).FirstOrDefault();

        if (source == null || status == null)
        {
            throw new InvalidOperationException(
                "The enquiry of this sale could not be made : Enquiry Setup needs an active Source and an open Status.");
        }

        // the buyer is at the counter : the nearest interest level
        EnquirySetupsEntity? interest =
            setups.Where(x => x.SetupType == "InterestLevel" && x.DaysFrom.HasValue).OrderBy(x => x.DaysFrom).FirstOrDefault()
            ?? setups.FirstOrDefault(x => x.SetupType == "InterestLevel" && x.IsDefault);

        UserProfileEntity? user =
            await context.Set<UserProfileEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.UserProfileId == userId && !x.IsDeleted);

        string mobile =
            Digits(header.CustomerPhone);

        string name =
            PlainName(header.CustomerName, header.CustomerPhone);

        EnquiryContactsEntity? contact =
            await context.Set<EnquiryContactsEntity>()
                .FirstOrDefaultAsync(x => x.Mobile == mobile && !x.IsDeleted);

        if (contact == null)
        {
            contact =
                new EnquiryContactsEntity
                {
                    Mobile = mobile,
                    ContactName = name,
                    AltPhone = string.Empty,
                    Address = string.Empty,
                    IsDeleted = false,
                    CreatedBy = userId,
                    CreatedDate = DateTime.UtcNow
                };

            context.Set<EnquiryContactsEntity>().Add(contact);

            await context.SaveChangesAsync();
        }

        int year = header.InvoiceDate.Year;
        int month = header.InvoiceDate.Month;

        await context.Database.ExecuteSqlRawAsync(
            "SELECT pg_advisory_xact_lock({0}, {1})",
            AutoLockKey,
            year * 100 + month);

        int sequence =
            (await context.Set<SalesEnquiriesEntity>()
                .AsNoTracking()
                .Where(x => x.EnquiryYear == year && x.EnquiryMonth == month)
                .Select(x => (int?)x.SequenceNo)
                .MaxAsync()
             ?? 0) + 1;

        SalesEnquiriesEntity entity =
            new()
            {
                EnquiryNo = AppCore.Infrastructure.CodeMaster.CodeGenerator.GenerateEnquiryNo(AutoEnquiryType, year, month, sequence),
                EnquiryYear = year,
                EnquiryMonth = month,
                SequenceNo = sequence,
                EnquiryDate = header.InvoiceDate,
                BranchId = header.BranchId,
                BranchName = header.BranchName ?? string.Empty,
                SourceId = source.EnquirySetupId,
                StatusId = status.EnquirySetupId,
                InterestLevelId = interest?.EnquirySetupId,
                ExecutiveUserId = user?.UserProfileId ?? 0,
                ExecutiveName =
                    user == null
                        ? string.Empty
                        : !string.IsNullOrWhiteSpace(user.DisplayName)
                            ? user.DisplayName.Trim()
                            : !string.IsNullOrWhiteSpace(user.FullName)
                                ? user.FullName.Trim()
                                : user.UserName,
                EnquiryContactId = contact.EnquiryContactId,
                EnquirerMobile = mobile,
                EnquirerName = name,
                EnquiryFor = "Self",
                ModelId = 0,
                ModelName = string.Empty,
                BrandName = string.Empty,
                SecondModelName = string.Empty,
                Quantity = 1,
                Budget = 0,
                PaymentMode = "Cash",
                ExchangeBike = string.Empty,
                ExpectedPurchaseDate = header.InvoiceDate,
                PreferredColor = string.Empty,
                FromWebsite = false,
                TestRideSlot = string.Empty,
                NextFollowUpDate = header.InvoiceDate,
                LastFollowUpNote = string.Empty,
                Remarks = "Made by the system on the Sales Invoice.",
                SaleNo = string.Empty,
                CustomerName = string.Empty,
                IsMatured = false,
                IsAutoCreated = true,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        context.Set<SalesEnquiriesEntity>().Add(entity);

        await context.SaveChangesAsync();

        context.ActivityHistories.Add(
            new AppCore.Domain.Common.ActivityHistory
            {
                Module = "Enquiry Management",
                EntityName = "SalesEnquiries",
                EntityId = entity.SalesEnquiryId,
                ActivityType = "Create",
                ActivityTitle = "Sales Enquiry Created",
                ActivityDescription =
                    $"Sales enquiry {entity.EnquiryNo} ({name} - {mobile}) made by the system on Sales Invoice {header.InvoiceNo}.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });

        return entity;
    }


    // An enquiry made by the system follows the invoice : its
    // customer, date and the bike sold
    private static async Task
        FillAutoAsync
        (
            AppDbContext context,
            SalesEnquiriesEntity enquiry,
            SalesInvoiceHeader header,
            long bikeProductId,
            long userId
        )
    {
        string mobile =
            Digits(header.CustomerPhone);

        if (mobile.Length > 0)
        {
            enquiry.EnquirerMobile = mobile;
        }

        enquiry.EnquirerName =
            PlainName(header.CustomerName, header.CustomerPhone);

        if (bikeProductId > 0)
        {
            var model =
                await (
                    from b in context.Set<MotorBikesEntity>().AsNoTracking()
                    join s in context.Set<ProductSubCategoryEntity>().AsNoTracking()
                        on b.ProductSubCategoryId equals s.ProductSubCategoryId
                    join c in context.Set<ProductCategoryEntity>().AsNoTracking()
                        on s.ProductCategoryId equals c.ProductCategoryId
                    where b.MotorBikeId == bikeProductId
                    select new
                    {
                        s.ProductSubCategoryId,
                        s.SubCategoryName,
                        c.BrandManagementId
                    })
                .FirstOrDefaultAsync();

            if (model != null)
            {
                enquiry.ModelId = model.ProductSubCategoryId;
                enquiry.ModelName = model.SubCategoryName ?? string.Empty;
                enquiry.BrandName =
                    model.BrandManagementId.HasValue
                        ? await context.Set<BrandManagementEntity>()
                              .AsNoTracking()
                              .Where(x => x.BrandManagementId == model.BrandManagementId.Value)
                              .Select(x => x.BrandName)
                              .FirstOrDefaultAsync()
                          ?? string.Empty
                        : string.Empty;
            }
        }

        enquiry.ModifiedBy = userId;
        enquiry.ModifiedDate = DateTime.UtcNow;
    }


    //===========================================================
    // Posted : the enquiry of the invoice is Matured. Driven and no
    // enquiry (an invoice saved before the switch was turned ON) :
    // refused.
    //===========================================================

    public static async Task
        MatureAsync
        (
            AppDbContext context,
            SalesInvoiceHeader header,
            long userId
        )
    {
        List<SalesEnquiriesEntity> rows =
            await OfInvoice(context, header.SalesInvoiceId).ToListAsync();

        if (rows.Count == 0)
        {
            if (await DrivenAsync(context))
            {
                throw new InvalidOperationException(RequiredMessage);
            }

            return;
        }

        foreach (SalesEnquiriesEntity enquiry in rows)
        {
            enquiry.IsMatured = true;
            enquiry.MaturedDate = header.InvoiceDate;
            enquiry.ClosedDate = header.InvoiceDate;
            enquiry.NextFollowUpDate = null;
            enquiry.SaleNo = header.InvoiceNo ?? string.Empty;
            enquiry.CustomerId = header.CustomerId;
            enquiry.CustomerName = header.CustomerName ?? string.Empty;

            enquiry.ModifiedBy = userId;
            enquiry.ModifiedDate = DateTime.UtcNow;
        }

        await context.SaveChangesAsync();
    }


    //===========================================================
    // Cancelled / draft deleted : the enquiry is open again (works
    // with the switch OFF too, so an enquiry never stays matured
    // on a sale that is gone). A Sales Return does NOT come here :
    // its enquiry stays Matured (owner 2026-12-04)
    //===========================================================

    public static async Task
        ReopenAsync
        (
            AppDbContext context,
            long invoiceId,
            long userId
        )
    {
        List<SalesEnquiriesEntity> rows =
            await OfInvoice(context, invoiceId).ToListAsync();

        if (rows.Count == 0)
        {
            return;
        }

        foreach (SalesEnquiriesEntity enquiry in rows)
        {
            Free(enquiry, userId);
        }

        await context.SaveChangesAsync();
    }


    private static string Digits(string? text) =>
        new string((text ?? string.Empty).Where(char.IsDigit).ToArray());


    // "NAME - 017..." (the invoice's customer text) -> "NAME"
    private static string PlainName(string? name, string? phone)
    {
        var text =
            (name ?? string.Empty).Trim();

        var digits =
            Digits(phone);

        var cut =
            text.LastIndexOf(" - ", StringComparison.Ordinal);

        if (digits.Length > 0 && cut > 0 && Digits(text[(cut + 3)..]) == digits)
        {
            text = text[..cut].Trim();
        }

        return text;
    }


    private static void Free(SalesEnquiriesEntity enquiry, long userId)
    {
        if (enquiry.IsMatured)
        {
            enquiry.IsMatured = false;
            enquiry.MaturedDate = null;
            enquiry.ClosedDate = null;

            // back on the follow-up list
            enquiry.NextFollowUpDate = DateOnly.FromDateTime(DateTime.Now);
        }

        enquiry.SaleId = null;
        enquiry.SaleNo = string.Empty;
        enquiry.CustomerId = null;
        enquiry.CustomerName = string.Empty;

        // the sale leaves the referrer's list too
        enquiry.ReferredByEnquiryId = null;
        enquiry.ModifiedBy = userId;
        enquiry.ModifiedDate = DateTime.UtcNow;
    }
}
