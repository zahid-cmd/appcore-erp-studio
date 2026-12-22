//===============================================================
// Namespaces
//===============================================================

using System.Globalization;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing;
using AppCore.Domain.Entities.VATManagement.VATBooksReturns;
using AppCore.Infrastructure.Persistence;

using PurchasesMbEntity =
    AppCore.Domain.Entities.Procurement.MotorBikePurchase.PurchasesMb;

using MotorBikeUnitsEntity =
    AppCore.Domain.Entities.Procurement.MotorBikePurchase.MotorBikeUnits;

using SupplierEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.SupplierProfiles;

using SalesInvoicesMbEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMb;

using SalesInvoicesMbLinesEntity =
    AppCore.Domain.Entities.SalesOperations.MotorBikeSales.SalesInvoicesMbLines;

using BrandEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BrandManagement;

using MotorBikeEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikes;

using SubCategoryEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.ProductSubCategory;

using BikeModelEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.BikeModels;

using CompanyEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Company;

using CustomerEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using RegistrationProfileEntity =
    AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing.RegistrationProfiles;

using RegistrationDeliveryEntity =
    AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing.RegistrationDeliveries;

using SpecEntity =
    AppCore.Domain.Entities.Settings.ProductSettings.MotorBikeSpecifications;

using SystemConfigEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;

using UserProfileEntity =
    AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile;

using DesignationEntity =
    AppCore.Domain.Entities.HumanResourceManangement.HumanResourceSetup.Designation;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.RegistrationProcessing;


//===============================================================
// Documents Portal Repository (hand-written, owner 2026-11-11 /
// 2026-11-22; NO Code Sync)
//
//   Per brand (2026-11-23) : a chassis' brand = its product's
//   model's brand (MotorBikes -> ProductSubCategories.BikeModelId
//   -> BikeModels.BrandManagementId), else its supplier's brand.
//
//   Supplier 6.3    one per Purchase - MB (not deleted, not
//                   cancelled); its chassis = the purchase's units
//   Specimen letter dated records per brand; each brand's one
//                   Default serves its chassis (<BRAND>-SSL-001)
//   Our 6.3         of a saved Sales Invoice - MB (any status, not
//                   deleted) : ALWAYS one per bike (owner 2026-11-23
//                   13:38). 6.3 No = the invoice no; a corporate
//                   sale (several bikes) adds a letter per bike in
//                   line order : <invoice no>/a, /b ... Values at
//                   MRP even when discounted; printed by the system
//                   (A4, NBR form), signed by a Document Signing
//                   Authority
//   A-Challan       one row per chassis of a live VAT Payment
//                   challan (the copy is VatChallanFiles, shared by
//                   the challan's chassis)
//   By chassis      every unit : its purchase's 6.3, our 6.3, its
//                   A-Challan, its brand's letter
// Files : PDF / JPG / PNG, 10 MB, in the database; a new upload
// replaces the old one.
//===============================================================

public class DocumentsPortalRepository
    : IDocumentsPortalRepository
{
    public const string KindMushak = "mushak";

    public const string KindLetter = "letter";

    private const string LetterDefault = "Default";

    private const string LetterInactive = "Inactive";

    private const string LetterMark = "-SSL-";

    private const string MotorBikeBrand = "MotorBike";

    // Add Letter one at a time (key 7301023)
    private const string LetterLockSql = "SELECT pg_advisory_xact_lock(7301023)";

    private const string HistoryModule = "Registration Management";

    private const string HistoryEntity = "Documents Portal";

    private const long MaxBytes = 10L * 1024 * 1024;

    // a PDF cannot be made smaller by the page (owner 2026-12-16);
    // pictures are shrunk by the page before they come here
    private const long MaxPdfBytes = 2L * 1024 * 1024;

    // Registration Management > Documents Portal, critical, default OFF
    // (DocumentCopies_ReuploadAfterPrint.sql) : ON = the supplier
    // Mushak 6.3 copy may be replaced after a document set that
    // holds it was printed
    private const string SwitchMushakReupload = "CFG-MOD-007-0098";

    // the name the print log keeps for this document
    private const string MushakPrintTitle = "Supplier Mushak 6.3";

    private static readonly Dictionary<string, string> FileTypes =
        new(StringComparer.OrdinalIgnoreCase)
        {
            [".pdf"] = "application/pdf",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png"
        };


    private readonly AppDbContext _context;


    public DocumentsPortalRepository(AppDbContext context)
    {
        _context = context;
    }


    //===========================================================
    // Helpers
    //===========================================================

    private static string DateText(DateOnly? date) =>
        date.HasValue ? date.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : string.Empty;

    private static string DateText(DateTime? date) =>
        date.HasValue ? date.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : string.Empty;

    private static PortalFileDto FileOf<TKey>(Dictionary<TKey, FileMeta> files, TKey key)
        where TKey : notnull =>
        files.TryGetValue(key, out FileMeta? f)
            ? new PortalFileDto { HasFile = true, FileName = f.FileName, Length = f.Length, UploadedDate = DateText(f.UploadedDate) }
            : new PortalFileDto();

    private sealed class FileMeta
    {
        public string FileName { get; set; } = string.Empty;

        public long Length { get; set; }

        public DateTime UploadedDate { get; set; }
    }

    private static readonly TimeZoneInfo BusinessZone = FindZone();

    private static TimeZoneInfo FindZone()
    {
        foreach (string id in new[] { "Asia/Dhaka", "Bangladesh Standard Time" })
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById(id);
            }
            catch (TimeZoneNotFoundException)
            {
            }
            catch (InvalidTimeZoneException)
            {
            }
        }

        return TimeZoneInfo.CreateCustomTimeZone("BDT", TimeSpan.FromHours(6), "BDT", "BDT");
    }

    private static DateOnly Today =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, BusinessZone));

    private static string NameOf(SupplierEntity s) =>
        string.IsNullOrWhiteSpace(s.DisplayName) ? s.SupplierName : s.DisplayName;

    // REVOO-SSL- : the brand name in capitals, letters and digits only
    private static string LetterPrefixOf(string brandName)
    {
        string clean =
            new string((brandName ?? string.Empty).ToUpperInvariant().Where(c => (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')).ToArray());

        if (clean.Length == 0)
        {
            clean = "BRAND";
        }

        return (clean.Length > 16 ? clean.Substring(0, 16) : clean) + LetterMark;
    }

    private static int LetterSerial(string letterNo)
    {
        int at = (letterNo ?? string.Empty).LastIndexOf(LetterMark, StringComparison.Ordinal);

        return at >= 0 && int.TryParse(letterNo!.Substring(at + LetterMark.Length), NumberStyles.Integer, CultureInfo.InvariantCulture, out int n) ? n : 0;
    }

    // Our 6.3 values at MRP (VAT inside the MRP); an old line
    // without an MRP falls back to its own total
    private static (decimal Value, decimal Vat, decimal Total) AtMrp(decimal mrp, decimal quantity, decimal vatRate, decimal lineTotal, decimal vatInside)
    {
        if (mrp <= 0)
        {
            return (lineTotal - vatInside, vatInside, lineTotal);
        }

        decimal qty = quantity <= 0 ? 1 : quantity;

        decimal total = Math.Round(mrp * qty, 2, MidpointRounding.AwayFromZero);

        decimal vat = vatRate > 0 ? Math.Round(total * vatRate / (100m + vatRate), 2, MidpointRounding.AwayFromZero) : 0m;

        return (total - vat, vat, total);
    }

    private static string OurId(Guid invoicePublicId, long lineId) =>
        $"{invoicePublicId}_{lineId}";

    // a, b, ... z, aa, ab ... (1-based)
    private static string Letter(int n)
    {
        string text = string.Empty;

        while (n > 0)
        {
            n--;
            text = (char)('a' + n % 26) + text;
            n /= 26;
        }

        return text;
    }

    // 6.3 No of each bike line : the invoice no, plus /a, /b ... on a
    // corporate sale (several bikes), in line order
    private static Dictionary<long, string> MushakNos<T>(IEnumerable<T> lines, Func<T, long> invoiceId, Func<T, long> lineId, Func<T, int> lineNo, Func<T, string> invoiceNo, Func<T, bool> corporate)
    {
        Dictionary<long, string> result = new();

        foreach (var g in lines.GroupBy(invoiceId))
        {
            var ordered = g.OrderBy(lineNo).ThenBy(lineId).ToList();

            bool lettered = ordered.Count > 1 || corporate(ordered[0]);

            for (int k = 0; k < ordered.Count; k++)
            {
                result[lineId(ordered[k])] = lettered ? $"{invoiceNo(ordered[k])}/{Letter(k + 1)}" : invoiceNo(ordered[k]);
            }
        }

        return result;
    }

    private static bool IsCorporateSale(string saleType) =>
        string.Equals((saleType ?? string.Empty).Trim(), "Corporate", StringComparison.OrdinalIgnoreCase);

    // Document Signing Authorities (active users), with designation
    private async Task<List<PortalSignerDto>> SignersAsync()
    {
        var users =
            await _context.Set<UserProfileEntity>()
                .AsNoTracking()
                .Where(x => x.IsDocumentSigningAuthority && x.IsActive && !x.IsDeleted)
                .Select(x => new { x.UserProfileId, x.FullName, x.DisplayName, x.UserName, x.DesignationId })
                .ToListAsync();

        List<long> designationIds = users.Where(x => x.DesignationId != null).Select(x => x.DesignationId!.Value).Distinct().ToList();

        Dictionary<long, string> designations =
            await _context.Set<DesignationEntity>()
                .AsNoTracking()
                .Where(x => designationIds.Contains(x.DesignationId))
                .ToDictionaryAsync(x => x.DesignationId, x => x.DesignationName);

        return users
            .Select(
                x => new PortalSignerDto
                {
                    UserProfileId = x.UserProfileId,
                    Name = !string.IsNullOrWhiteSpace(x.FullName) ? x.FullName : !string.IsNullOrWhiteSpace(x.DisplayName) ? x.DisplayName : x.UserName,
                    Designation = x.DesignationId != null ? designations.GetValueOrDefault(x.DesignationId.Value) ?? string.Empty : string.Empty
                })
            .OrderBy(x => x.Name)
            .ToList();
    }

    // Product (MotorBikes id) -> brand id
    private async Task<Dictionary<long, long>> BrandOfProductAsync()
    {
        var bikes =
            await _context.Set<MotorBikeEntity>()
                .AsNoTracking()
                .Select(x => new { x.MotorBikeId, x.ProductSubCategoryId })
                .ToListAsync();

        Dictionary<long, long> modelOfSub =
            await _context.Set<SubCategoryEntity>()
                .AsNoTracking()
                .Where(x => x.BikeModelId != null)
                .Select(x => new { x.ProductSubCategoryId, ModelId = x.BikeModelId!.Value })
                .ToDictionaryAsync(x => x.ProductSubCategoryId, x => x.ModelId);

        Dictionary<long, long> brandOfModel =
            await _context.Set<BikeModelEntity>()
                .AsNoTracking()
                .Select(x => new { x.BikeModelId, x.BrandManagementId })
                .ToDictionaryAsync(x => x.BikeModelId, x => x.BrandManagementId);

        Dictionary<long, long> result = new();

        foreach (var b in bikes)
        {
            if (modelOfSub.TryGetValue(b.ProductSubCategoryId, out long model)
                && brandOfModel.TryGetValue(model, out long brand)
                && brand > 0)
            {
                result[b.MotorBikeId] = brand;
            }
        }

        return result;
    }


    //===========================================================
    // Page
    //===========================================================

    public async Task<DocumentsPortalPageDto> GetPageAsync(long userId)
    {
        //=======================================================
        // Purchases - MB + Mushak 6.3
        //=======================================================

        var purchases =
            await _context.Set<PurchasesMbEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status != "Cancelled")
                .OrderByDescending(x => x.PurchaseDate)
                .ThenByDescending(x => x.PurchaseId)
                .Select(x => new { x.PublicId, x.PurchaseId, x.PurchaseNo, x.PurchaseDate, x.SupplierCode, x.SupplierName, x.MushakNo, x.MushakDate, x.Status })
                .ToListAsync();

        Dictionary<long, int> unitCounts =
            await _context.Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.PurchaseId > 0)
                .GroupBy(x => x.PurchaseId)
                .Select(g => new { Id = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Id, x => x.Count);

        Dictionary<long, FileMeta> mushakFiles =
            await _context.Set<PurchaseMushakFiles>()
                .AsNoTracking()
                .Select(x => new { x.PurchaseId, Meta = new FileMeta { FileName = x.FileName, Length = x.Length, UploadedDate = x.UploadedDate } })
                .ToDictionaryAsync(x => x.PurchaseId, x => x.Meta);

        //=======================================================
        // Suppliers (the name a chassis was bought from)
        //=======================================================

        List<SupplierEntity> suppliers =
            await _context.Set<SupplierEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .ToListAsync();

        Dictionary<string, SupplierEntity> supplierByCode =
            suppliers
                .GroupBy(x => x.SupplierCode.Trim().ToUpperInvariant())
                .ToDictionary(g => g.Key, g => g.First());

        //=======================================================
        // Brands (motor bike) and the brand of every product
        //=======================================================

        List<BrandEntity> brands =
            await _context.Set<BrandEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.BrandKind == MotorBikeBrand)
                .OrderBy(x => x.BrandName)
                .ToListAsync();

        Dictionary<long, BrandEntity> brandById = brands.ToDictionary(x => x.BrandManagementId);

        Dictionary<long, long> brandOfProduct = await BrandOfProductAsync();

        string BrandName(long id) =>
            brandById.TryGetValue(id, out BrandEntity? b) ? b.BrandName : string.Empty;

        // product first, then the supplier's brand
        long BrandOf(long productId, string supplierCode)
        {
            if (brandOfProduct.TryGetValue(productId, out long brand))
            {
                return brand;
            }

            return supplierByCode.TryGetValue((supplierCode ?? string.Empty).Trim().ToUpperInvariant(), out SupplierEntity? s)
                ? s.BrandManagementId ?? 0
                : 0;
        }

        //=======================================================
        // Specimen letters : per brand, newest first (no file
        // content read)
        //=======================================================

        var letters =
            await _context.Set<SpecimenLetters>()
                .AsNoTracking()
                .OrderByDescending(x => x.EffectiveFrom)
                .ThenByDescending(x => x.SpecimenLetterId)
                .Select(x => new { x.PublicId, x.BrandManagementId, x.LetterNo, x.EffectiveFrom, x.EffectiveTo, x.Status, x.Remarks, x.FileName, x.Length, x.CreatedDate })
                .ToListAsync();

        var currentOfBrand =
            letters.Where(x => x.Status == LetterDefault)
                .GroupBy(x => x.BrandManagementId)
                .ToDictionary(g => g.Key, g => g.First());

        //=======================================================
        // A-Challans (live) + copies
        //=======================================================

        List<VatChallans> challans =
            await _context.Set<VatChallans>()
                .AsNoTracking()
                .Where(x => x.Status == "Paid")
                .OrderByDescending(x => x.ChallanDate)
                .ThenByDescending(x => x.VatChallanId)
                .ToListAsync();

        Dictionary<long, FileMeta> challanFiles =
            await _context.Set<VatChallanFiles>()
                .AsNoTracking()
                .Select(x => new { x.VatChallanId, Meta = new FileMeta { FileName = x.FileName, Length = x.Length, UploadedDate = x.UploadedDate } })
                .ToDictionaryAsync(x => x.VatChallanId, x => x.Meta);

        Dictionary<long, VatChallans> challanById = challans.ToDictionary(x => x.VatChallanId);

        List<long> liveIds = challans.Select(x => x.VatChallanId).ToList();

        // The paid chassis of the live challans
        List<VatChallanLines> challanLines =
            await _context.Set<VatChallanLines>()
                .AsNoTracking()
                .Where(x => !x.IsCancelled && liveIds.Contains(x.VatChallanId))
                .ToListAsync();

        // Sales invoice line -> its live challan
        Dictionary<long, long> challanOfLine =
            challanLines
                .GroupBy(x => x.SalesInvoiceLineId)
                .ToDictionary(g => g.Key, g => g.First().VatChallanId);

        //=======================================================
        // Chassis : units, their sale, their documents
        //=======================================================

        var units =
            await _context.Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.ChassisNo != "")
                .OrderBy(x => x.ChassisNo)
                .Select(x => new { x.MotorBikeUnitId, x.ProductId, x.ChassisNo, x.EngineNo, x.ProductName, x.PurchaseId, x.PurchaseNo, x.SupplierCode, x.CkdStatus })
                .ToListAsync();

        // Every bike line of a saved MB invoice (Our 6.3); the sold
        // chassis are the posted, not returned ones
        var bikeLines =
            await (
                from l in _context.Set<SalesInvoicesMbLinesEntity>().AsNoTracking()
                join h in _context.Set<SalesInvoicesMbEntity>().AsNoTracking()
                    on l.SalesInvoiceId equals h.SalesInvoiceId
                where !h.IsDeleted && l.MotorBikeUnitId != null
                select new
                {
                    UnitId = l.MotorBikeUnitId!.Value,
                    l.SalesInvoiceLineId,
                    l.ProductId,
                    l.ProductName,
                    l.ChassisNo,
                    l.EngineNo,
                    l.Quantity,
                    l.ReturnedQuantity,
                    l.LineTotal,
                    l.VatInside,
                    l.Mrp,
                    l.VatRate,
                    l.LineNo,
                    h.SaleType,
                    InvoicePublicId = h.PublicId,
                    h.InvoiceNo,
                    h.InvoiceDate,
                    h.Status,
                    h.CustomerId,
                    h.CustomerType,
                    h.CustomerName,
                    h.CustomerCode,
                    h.SalesInvoiceId
                })
            .ToListAsync();

        // 6.3 No per bike line (<invoice no>/a ... on corporate sales)
        Dictionary<long, string> mushakNo =
            MushakNos(bikeLines, x => x.SalesInvoiceId, x => x.SalesInvoiceLineId, x => x.LineNo, x => x.InvoiceNo, x => IsCorporateSale(x.SaleType));

        Dictionary<long, int> bikesOfInvoice =
            bikeLines.GroupBy(x => x.SalesInvoiceId).ToDictionary(g => g.Key, g => g.Count());

        List<PortalSignerDto> signers = await SignersAsync();

        var sales =
            bikeLines.Where(x => x.Status == "Posted" && x.ReturnedQuantity < x.Quantity).ToList();

        var saleOfUnit =
            sales.GroupBy(x => x.UnitId)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.InvoiceDate).ThenByDescending(x => x.SalesInvoiceId).First());

        Dictionary<long, long> unitBrand =
            units.ToDictionary(x => x.MotorBikeUnitId, x => BrandOf(x.ProductId, x.SupplierCode));

        var purchaseById = purchases.ToDictionary(x => x.PurchaseId);

        // Locked registrations (credit sale, the customer still
        // owes) : their documents are not printed
        HashSet<string> lockedChassis = await LockedChassisAsync();

        List<PortalChassisRowDto> chassis = new();

        foreach (var u in units)
        {
            purchaseById.TryGetValue(u.PurchaseId, out var p);

            saleOfUnit.TryGetValue(u.MotorBikeUnitId, out var s);

            VatChallans? challan =
                s != null && challanOfLine.TryGetValue(s.SalesInvoiceLineId, out long cid) ? challanById.GetValueOrDefault(cid) : null;

            string code = (p?.SupplierCode ?? u.SupplierCode ?? string.Empty).Trim().ToUpperInvariant();

            supplierByCode.TryGetValue(code, out SupplierEntity? supplier);

            long brand = unitBrand.GetValueOrDefault(u.MotorBikeUnitId);

            chassis.Add(
                new PortalChassisRowDto
                {
                    MotorBikeUnitId = u.MotorBikeUnitId,
                    BrandId = brand,
                    BrandName = BrandName(brand),
                    InvoicePublicId = s?.InvoicePublicId.ToString() ?? string.Empty,
                    SalesInvoiceLineId = s?.SalesInvoiceLineId ?? 0,
                    OurMushakId = s == null ? string.Empty : OurId(s.InvoicePublicId, s.SalesInvoiceLineId),
                    ChassisNo = u.ChassisNo,
                    Locked = lockedChassis.Contains((u.ChassisNo ?? string.Empty).Trim().ToUpperInvariant()),
                    CkdStatus = string.Equals((u.CkdStatus ?? string.Empty).Trim(), "Yes", StringComparison.OrdinalIgnoreCase) ? "Yes" : "No",
                    EngineNo = u.EngineNo,
                    ModelName = u.ProductName,
                    InvoiceNo = s?.InvoiceNo ?? string.Empty,
                    InvoiceDate = DateText(s?.InvoiceDate),
                    CustomerName = s?.CustomerName ?? string.Empty,
                    CustomerCode = s?.CustomerCode ?? string.Empty,
                    PurchasePublicId = p?.PublicId.ToString() ?? string.Empty,
                    PurchaseNo = p?.PurchaseNo ?? u.PurchaseNo,
                    HasMushak = p != null && mushakFiles.ContainsKey(p.PurchaseId),
                    ChallanPublicId = challan?.PublicId.ToString() ?? string.Empty,
                    PaymentNo = challan?.PaymentNo ?? string.Empty,
                    ChallanNo = challan?.ChallanNo ?? string.Empty,
                    HasChallan = challan != null && challanFiles.ContainsKey(challan.VatChallanId),
                    SupplierName = supplier != null ? NameOf(supplier) : (p?.SupplierName ?? string.Empty)
                });
        }

        // a sales line -> its bike's brand (Our 6.3 and A-Challan rows)
        Dictionary<long, long> lineBrand =
            bikeLines
                .GroupBy(x => x.SalesInvoiceLineId)
                .ToDictionary(
                    g => g.Key,
                    g =>
                    {
                        var x = g.First();

                        return unitBrand.TryGetValue(x.UnitId, out long b) && b > 0 ? b : brandOfProduct.GetValueOrDefault(x.ProductId);
                    });

        // a purchase -> the brands of its chassis
        Dictionary<long, List<long>> purchaseBrands =
            units.Where(x => x.PurchaseId > 0)
                .GroupBy(x => x.PurchaseId)
                .ToDictionary(g => g.Key, g => g.Select(x => unitBrand.GetValueOrDefault(x.MotorBikeUnitId)).Where(b => b > 0).Distinct().ToList());

        int SerialMax(long brandId) =>
            letters.Where(x => x.BrandManagementId == brandId).Select(x => LetterSerial(x.LetterNo)).DefaultIfEmpty(0).Max();

        // Document Printing / Form-17 facts of the sold chassis
        await FillPrintFactsAsync(
            chassis,
            saleOfUnit.ToDictionary(x => x.Key, x => (Convert.ToInt64(x.Value.CustomerId), x.Value.ProductId)));

        return new DocumentsPortalPageDto
        {
            Brands =
                brands.Select(
                        b =>
                        {
                            currentOfBrand.TryGetValue(b.BrandManagementId, out var c);

                            return new PortalBrandDto
                            {
                                BrandId = b.BrandManagementId,
                                BrandCode = b.BrandCode,
                                BrandName = b.BrandName,
                                CurrentLetterPublicId = c?.PublicId.ToString() ?? string.Empty,
                                CurrentLetterNo = c?.LetterNo ?? string.Empty,
                                CurrentLetterFrom = DateText(c?.EffectiveFrom),
                                NextLetterNo = $"{LetterPrefixOf(b.BrandName)}{SerialMax(b.BrandManagementId) + 1:000}"
                            };
                        })
                    .ToList(),

            Signers = signers,

            DefaultSignerId = signers.Any(x => x.UserProfileId == userId) ? userId : 0,

            // always one per bike (corporate : <invoice no>/a, /b ...)
            OurMushak =
                bikeLines
                    .OrderByDescending(x => x.InvoiceDate)
                    .ThenByDescending(x => x.SalesInvoiceId)
                    .ThenBy(x => x.LineNo)
                    .ThenBy(x => x.SalesInvoiceLineId)
                    .Select(
                        x =>
                        {
                            long brand = lineBrand.GetValueOrDefault(x.SalesInvoiceLineId);

                            (decimal value, decimal vat, decimal total) = AtMrp(x.Mrp, x.Quantity, x.VatRate, x.LineTotal, x.VatInside);

                            return new PortalOurMushakRowDto
                            {
                                OurMushakId = OurId(x.InvoicePublicId, x.SalesInvoiceLineId),
                                InvoicePublicId = x.InvoicePublicId,
                                SalesInvoiceLineId = x.SalesInvoiceLineId,
                                MushakNo = mushakNo.GetValueOrDefault(x.SalesInvoiceLineId) ?? x.InvoiceNo,
                                IsCorporate = IsCorporateSale(x.SaleType),
                                BikeCount = bikesOfInvoice.GetValueOrDefault(x.SalesInvoiceId),
                                Locked = lockedChassis.Contains((x.ChassisNo ?? string.Empty).Trim().ToUpperInvariant()),
                                InvoiceNo = x.InvoiceNo,
                                InvoiceDate = DateText(x.InvoiceDate),
                                Status = x.Status,
                                BrandId = brand,
                                BrandName = BrandName(brand),
                                ChassisNo = x.ChassisNo,
                                EngineNo = x.EngineNo,
                                ModelName = x.ProductName,
                                CustomerName = x.CustomerName,
                                CustomerCode = x.CustomerCode,
                                Value = value,
                                Vat = vat,
                                Total = total
                            };
                        })
                    .ToList(),

            Mushak =
                purchases.Select(
                        x => new PortalMushakRowDto
                        {
                            PublicId = x.PublicId,
                            PurchaseId = x.PurchaseId,
                            PurchaseNo = x.PurchaseNo,
                            PurchaseDate = DateText(x.PurchaseDate),
                            SupplierCode = x.SupplierCode,
                            SupplierName = x.SupplierName,
                            MushakNo = x.MushakNo,
                            MushakDate = DateText(x.MushakDate),
                            Status = x.Status,
                            ChassisCount = unitCounts.GetValueOrDefault(x.PurchaseId),
                            BrandIds = purchaseBrands.GetValueOrDefault(x.PurchaseId) ?? new List<long>(),
                            BrandNames = string.Join(", ", (purchaseBrands.GetValueOrDefault(x.PurchaseId) ?? new List<long>()).Select(BrandName).Where(n => n != "")),
                            File = FileOf(mushakFiles, x.PurchaseId)
                        })
                    .ToList(),

            Letters =
                letters.Select(
                        x => new PortalLetterRowDto
                        {
                            PublicId = x.PublicId,
                            BrandId = x.BrandManagementId,
                            BrandName = BrandName(x.BrandManagementId),
                            LetterNo = x.LetterNo,
                            EffectiveFrom = DateText(x.EffectiveFrom),
                            EffectiveTo = DateText(x.EffectiveTo),
                            Status = x.Status,
                            Remarks = x.Remarks,
                            File = new PortalFileDto { HasFile = x.Length > 0, FileName = x.FileName, Length = x.Length, UploadedDate = DateText(x.CreatedDate) }
                        })
                    .ToList(),

            Today = DateText(Today),

            Challans =
                challanLines
                    .Where(x => challanById.ContainsKey(x.VatChallanId))
                    .OrderByDescending(x => challanById[x.VatChallanId].ChallanDate)
                    .ThenByDescending(x => x.VatChallanId)
                    .ThenBy(x => x.LineNo)
                    .Select(
                        x =>
                        {
                            VatChallans c = challanById[x.VatChallanId];

                            long brand = lineBrand.GetValueOrDefault(x.SalesInvoiceLineId);

                            return new PortalChallanRowDto
                            {
                                PublicId = c.PublicId,
                                PaymentNo = c.PaymentNo,
                                ChallanNo = c.ChallanNo,
                                ChallanDate = DateText(c.ChallanDate),
                                ChassisCount = c.ChassisCount,
                                BrandId = brand,
                                BrandName = BrandName(brand),
                                ChassisNo = x.ChassisNo,
                                ModelName = x.ModelName,
                                InvoiceNo = x.InvoiceNo,
                                CustomerName = x.CustomerName,
                                VatPayable = x.VatPayable,
                                File = FileOf(challanFiles, x.VatChallanId)
                            };
                        })
                    .ToList(),

            Chassis = chassis
        };
    }


    //===========================================================
    // Upload (replace)
    //===========================================================

    private static (string Name, string Type) CheckFile(string fileName, byte[] content)
    {
        if (content == null || content.Length == 0)
        {
            throw new InvalidOperationException("The file is empty.");
        }

        if (content.Length > MaxBytes)
        {
            throw new InvalidOperationException("The file can be at most 10 MB.");
        }

        string name = Path.GetFileName(fileName ?? string.Empty).Trim();

        if (!FileTypes.TryGetValue(Path.GetExtension(name), out string? type))
        {
            throw new InvalidOperationException("The file must be a PDF, JPG or PNG.");
        }

        if (type == "application/pdf" && content.Length > MaxPdfBytes)
        {
            throw new InvalidOperationException("A PDF can be at most 2 MB. Scan it smaller, or upload a picture (JPG / PNG) instead.");
        }

        return (name.Length > 255 ? name.Substring(name.Length - 255) : name, type);
    }

    //===========================================================
    // BRTA Form-17 / Document Printing (owner 2026-11-24)
    //===========================================================

    // Registration Configuration > System Configuration (critical,
    // Form17_FullData_Switch.sql); found by its name
    private const string Form17SwitchName = "Form-17 : Full Data for Customer Registration";

    private async Task<bool> Form17FullForCustomerAsync() =>
        await _context.Set<SystemConfigEntity>()
            .AsNoTracking()
            .AnyAsync(x => x.ConfigurationName == Form17SwitchName && !x.IsDeleted && x.IsEnabled);

    // Form-17 language (owner 2026-11-24, Form17_Language_Switches.sql) :
    // two switches on the Documents Portal page, found by name.
    //   English ON + Bangla ON = BOTH (the official bilingual form)
    //   only English ON = ENGLISH, only Bangla ON = BANGLA
    //   both OFF or the switches missing = BOTH
    private const string Form17EnglishSwitchName = "Form-17 : English Version";

    private const string Form17BanglaSwitchName = "Form-17 : Bangla Version";

    private async Task<string> Form17LanguageAsync()
    {
        var switches =
            await _context.Set<SystemConfigEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && (x.ConfigurationName == Form17EnglishSwitchName || x.ConfigurationName == Form17BanglaSwitchName))
                .Select(x => new { x.ConfigurationName, x.IsEnabled })
                .ToListAsync();

        bool On(string name) => switches.FirstOrDefault(x => x.ConfigurationName == name)?.IsEnabled ?? true;

        bool english = On(Form17EnglishSwitchName);

        bool bangla = On(Form17BanglaSwitchName);

        return english && !bangla ? "ENGLISH" : bangla && !english ? "BANGLA" : "BOTH";
    }

    private static bool IsCancelledProfile(string status) =>
        (status ?? string.Empty).StartsWith("Cancel", StringComparison.OrdinalIgnoreCase);

    private static string Upper(string? value) =>
        (value ?? string.Empty).Trim().ToUpperInvariant();

    private string PrintedText(DateTime utc, string name) =>
        TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), BusinessZone)
            .ToString("dd-MMM-yyyy hh:mm tt", CultureInfo.InvariantCulture)
        + (string.IsNullOrWhiteSpace(name) ? string.Empty : $" · {name}");

    // product (MotorBikes id) -> its model's specification + brand maker
    private async Task<(Dictionary<long, SpecEntity> Spec, Dictionary<long, string> Maker)> SpecsOfProductsAsync(List<long> productIds)
    {
        var bikes =
            await _context.Set<MotorBikeEntity>()
                .AsNoTracking()
                .Where(x => productIds.Contains(x.MotorBikeId))
                .Select(x => new { x.MotorBikeId, x.ProductSubCategoryId })
                .ToListAsync();

        List<long> subIds = bikes.Select(x => x.ProductSubCategoryId).Distinct().ToList();

        Dictionary<long, long> modelOfSub =
            await _context.Set<SubCategoryEntity>()
                .AsNoTracking()
                .Where(x => subIds.Contains(x.ProductSubCategoryId) && x.BikeModelId != null)
                .ToDictionaryAsync(x => x.ProductSubCategoryId, x => x.BikeModelId!.Value);

        List<long> modelIds = modelOfSub.Values.Distinct().ToList();

        Dictionary<long, long> brandOfModel =
            await _context.Set<BikeModelEntity>()
                .AsNoTracking()
                .Where(x => modelIds.Contains(x.BikeModelId))
                .ToDictionaryAsync(x => x.BikeModelId, x => x.BrandManagementId);

        List<long> brandIds = brandOfModel.Values.Distinct().ToList();

        Dictionary<long, string> makerOfBrand =
            await _context.Set<BrandEntity>()
                .AsNoTracking()
                .Where(x => brandIds.Contains(x.BrandManagementId))
                .ToDictionaryAsync(x => x.BrandManagementId, x => x.MakerName ?? string.Empty);

        List<SpecEntity> specs =
            await _context.Set<SpecEntity>()
                .AsNoTracking()
                .Where(x => modelIds.Contains(x.BikeModelId) && !x.IsDeleted)
                .OrderByDescending(x => x.Status)
                .ThenByDescending(x => x.MotorBikeSpecificationId)
                .ToListAsync();

        Dictionary<long, SpecEntity> specOfModel =
            specs.GroupBy(x => x.BikeModelId).ToDictionary(g => g.Key, g => g.First());

        Dictionary<long, SpecEntity> spec = new();

        Dictionary<long, string> maker = new();

        foreach (var b in bikes)
        {
            if (!modelOfSub.TryGetValue(b.ProductSubCategoryId, out long model))
            {
                continue;
            }

            if (specOfModel.TryGetValue(model, out SpecEntity? s))
            {
                spec[b.MotorBikeId] = s;
            }

            if (brandOfModel.TryGetValue(model, out long brand))
            {
                maker[b.MotorBikeId] = makerOfBrand.GetValueOrDefault(brand) ?? string.Empty;
            }
        }

        return (spec, maker);
    }

    // What the full Form-17 lacks ('' = complete)
    // inCompanyName (owner 2026-11-26) : In-House EMI, registered in
    // the name of the company - the owner on the form is the company
    private static string Form17Lacks(CustomerEntity? customer, SpecEntity? spec, string maker, bool inCompanyName = false, CompanyEntity? company = null)
    {
        List<string> missing = new();

        if (inCompanyName)
        {
            if (company == null || string.IsNullOrWhiteSpace(company.CompanyName)) missing.Add("Company name");
            if (company == null || (string.IsNullOrWhiteSpace(company.AddressLine1) && string.IsNullOrWhiteSpace(company.AddressLine2))) missing.Add("Company address");
            if (company == null || (string.IsNullOrWhiteSpace(company.Mobile) && string.IsNullOrWhiteSpace(company.Phone))) missing.Add("Company phone");
        }
        else if (customer == null)
        {
            missing.Add("Customer profile");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(customer.FatherName) && !customer.IsCorporate) missing.Add("Father's name");
            if (customer.DateOfBirth == null && !customer.IsCorporate) missing.Add("Date of birth");
            if (string.IsNullOrWhiteSpace(customer.PresentAddress)) missing.Add("Address");
            if (string.IsNullOrWhiteSpace(customer.Phone1)) missing.Add("Phone");
            if (string.IsNullOrWhiteSpace(customer.NidNo) && !customer.IsCorporate) missing.Add("NID");
        }

        if (spec == null)
        {
            missing.Add("Model specification");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(spec.VehicleClass)) missing.Add("Vehicle class");
            if (string.IsNullOrWhiteSpace(spec.BodyType)) missing.Add("Body type");
            if (string.IsNullOrWhiteSpace(spec.CountryOfOrigin)) missing.Add("Country of origin");
            if (string.IsNullOrWhiteSpace(spec.FuelType)) missing.Add("Fuel type");
            if (spec.SeatingCapacity <= 0) missing.Add("Seats");
            if (spec.UnladenWeightKg <= 0) missing.Add("Unladen weight");
            if (spec.LadenWeightKg <= 0) missing.Add("Laden weight");
            if (spec.TyreCount <= 0) missing.Add("Tyres");
            if (string.IsNullOrWhiteSpace(spec.FrontTyreSize) || string.IsNullOrWhiteSpace(spec.RearTyreSize)) missing.Add("Tyre size");
        }

        if (string.IsNullOrWhiteSpace(maker))
        {
            missing.Add("Maker's name (brand)");
        }

        return string.Join(", ", missing);
    }

    // Chassis rows : registration file, delivery, Form-17 state, prints
    private async Task FillPrintFactsAsync(List<PortalChassisRowDto> rows, Dictionary<long, (long CustomerId, long ProductId)> saleFacts)
    {
        List<PortalChassisRowDto> sold = rows.Where(x => x.InvoiceNo != string.Empty).ToList();

        if (sold.Count == 0)
        {
            return;
        }

        List<string> chassisNos = sold.Select(x => Upper(x.ChassisNo)).Distinct().ToList();

        var profiles =
            (await _context.Set<RegistrationProfileEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && chassisNos.Contains(x.ChassisNo.ToUpper()))
                .Select(x => new { x.RegistrationProfileId, x.ProfileNo, x.Status, x.ChassisNo, x.CreatedDate, x.InCompanyName })
                .ToListAsync())
            .Where(x => !IsCancelledProfile(x.Status))
            .GroupBy(x => Upper(x.ChassisNo))
            .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.CreatedDate).First());

        List<long> profileIds = profiles.Values.Select(x => x.RegistrationProfileId).ToList();

        Dictionary<long, Guid> deliveryOfProfile =
            (await _context.Set<RegistrationDeliveryEntity>()
                .AsNoTracking()
                .Where(x => !x.IsCancelled && profileIds.Contains(x.RegistrationProfileId))
                .Select(x => new { x.RegistrationProfileId, x.PublicId, x.DeliveryId })
                .ToListAsync())
            .GroupBy(x => x.RegistrationProfileId)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.DeliveryId).First().PublicId);

        List<long> unitIds = sold.Select(x => x.MotorBikeUnitId).ToList();

        var logs =
            (await _context.Set<DocumentPrintLogs>()
                .AsNoTracking()
                .Where(x => unitIds.Contains(x.MotorBikeUnitId))
                .Select(x => new { x.MotorBikeUnitId, x.PrintedDate, x.PrintedByName })
                .ToListAsync())
            .GroupBy(x => x.MotorBikeUnitId)
            .ToDictionary(g => g.Key, g => (Count: g.Count(), Last: g.OrderByDescending(x => x.PrintedDate).First()));

        List<long> customerIds = saleFacts.Values.Select(x => x.CustomerId).Where(x => x > 0).Distinct().ToList();

        Dictionary<long, CustomerEntity> customers =
            await _context.Set<CustomerEntity>()
                .AsNoTracking()
                .Where(x => customerIds.Contains(x.CustomerId))
                .ToDictionaryAsync(x => x.CustomerId);

        (Dictionary<long, SpecEntity> spec, Dictionary<long, string> maker) =
            await SpecsOfProductsAsync(saleFacts.Values.Select(x => x.ProductId).Distinct().ToList());

        bool fullForCustomer = await Form17FullForCustomerAsync();

        // registered in the name of the company : the form is checked
        // against the company, not the customer
        CompanyEntity? ownCompany =
            profiles.Values.Any(x => x.InCompanyName)
                ? await _context.Set<CompanyEntity>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderByDescending(x => x.IsActive)
                    .ThenBy(x => x.CompanyId)
                    .FirstOrDefaultAsync()
                : null;

        foreach (PortalChassisRowDto row in sold)
        {
            bool inCompanyName = false;

            if (profiles.TryGetValue(Upper(row.ChassisNo), out var profile))
            {
                row.RegistrationProfileNo = profile.ProfileNo;
                row.RegistrationStatus = profile.Status;

                inCompanyName = profile.InCompanyName;

                if (deliveryOfProfile.TryGetValue(profile.RegistrationProfileId, out Guid delivery))
                {
                    row.DeliveryPublicId = delivery.ToString();
                }
            }

            row.Form17Full = profile != null || fullForCustomer;

            if (saleFacts.TryGetValue(row.MotorBikeUnitId, out var fact))
            {
                row.Form17Missing =
                    row.Form17Full
                        ? Form17Lacks(customers.GetValueOrDefault(fact.CustomerId), spec.GetValueOrDefault(fact.ProductId), maker.GetValueOrDefault(fact.ProductId) ?? string.Empty, inCompanyName, ownCompany)
                        : (string.IsNullOrWhiteSpace(row.ChassisNo) || string.IsNullOrWhiteSpace(row.EngineNo) ? "Chassis / engine no" : string.Empty);
            }

            if (logs.TryGetValue(row.MotorBikeUnitId, out var log))
            {
                row.PrintCount = log.Count;
                row.LastPrinted = PrintedText(log.Last.PrintedDate, log.Last.PrintedByName);
            }
        }
    }

    public async Task<Form17Dto?> GetForm17Async(Guid invoicePublicId, long salesInvoiceLineId)
    {
        SalesInvoicesMbEntity? invoice =
            await _context.Set<SalesInvoicesMbEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.PublicId == invoicePublicId && !x.IsDeleted);

        if (invoice == null)
        {
            return null;
        }

        SalesInvoicesMbLinesEntity? line =
            await _context.Set<SalesInvoicesMbLinesEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.SalesInvoiceId == invoice.SalesInvoiceId && x.SalesInvoiceLineId == salesInvoiceLineId && x.MotorBikeUnitId != null);

        if (line == null)
        {
            return null;
        }

        string chassis = Upper(line.ChassisNo);

        var profile =
            (await _context.Set<RegistrationProfileEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.ChassisNo.ToUpper() == chassis)
                .Select(x => new { x.ProfileNo, x.Status, x.CreatedDate, x.InCompanyName })
                .ToListAsync())
            .Where(x => !IsCancelledProfile(x.Status))
            .OrderByDescending(x => x.CreatedDate)
            .FirstOrDefault();

        bool full = profile != null || await Form17FullForCustomerAsync();

        (Dictionary<long, SpecEntity> specs, Dictionary<long, string> makers) =
            await SpecsOfProductsAsync(new List<long> { line.ProductId });

        SpecEntity? spec = specs.GetValueOrDefault(line.ProductId);

        bool electric = (spec?.FuelType ?? string.Empty).Contains("Electric", StringComparison.OrdinalIgnoreCase);

        Form17Dto dto =
            new()
            {
                Full = full,
                Language = await Form17LanguageAsync(),
                IsRegistrationFile = profile != null,
                RegistrationProfileNo = profile?.ProfileNo ?? string.Empty,
                InvoiceNo = invoice.InvoiceNo,
                InvoiceDate = DateText(invoice.InvoiceDate),
                IsElectric = electric,
                ChassisNo = line.ChassisNo ?? string.Empty,
                EngineNo = line.EngineNo ?? string.Empty
            };

        if (!full)
        {
            return dto;
        }

        CustomerEntity? customer =
            await _context.Set<CustomerEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.CustomerId == invoice.CustomerId);

        CompanyEntity? company =
            await _context.Set<CompanyEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.IsActive)
                .ThenBy(x => x.CompanyId)
                .FirstOrDefaultAsync();

        int? year = (int?)line.ManufactureYear;

        if (year == null || year <= 0)
        {
            year =
                await _context.Set<MotorBikeUnitsEntity>()
                    .AsNoTracking()
                    .Where(x => x.MotorBikeUnitId == line.MotorBikeUnitId)
                    .Select(x => (int?)x.ManufactureYear)
                    .FirstOrDefaultAsync();
        }

        string Num(decimal value) => value > 0 ? value.ToString("0.##", CultureInfo.InvariantCulture) : string.Empty;

        string Int(int value) => value > 0 ? value.ToString(CultureInfo.InvariantCulture) : string.Empty;

        dto.CompanyName = company?.CompanyName ?? string.Empty;
        dto.CompanyAddress = string.Join(", ", new[] { company?.AddressLine1, company?.AddressLine2 }.Where(x => !string.IsNullOrWhiteSpace(x)));

        dto.OwnerName = Upper(customer?.CustomerName ?? invoice.CustomerName);
        dto.FatherName = Upper(customer?.FatherName);
        dto.MotherName = Upper(customer?.MotherName);
        dto.DateOfBirth = customer?.DateOfBirth?.ToString("dd-MMM-yyyy", CultureInfo.InvariantCulture) ?? string.Empty;
        dto.Nationality = "BANGLADESHI";
        dto.Sex = Upper(customer?.Gender);
        dto.PresentAddress = Upper(!string.IsNullOrWhiteSpace(customer?.PresentAddress) ? customer!.PresentAddress : invoice.CustomerAddress);
        dto.PermanentAddress = Upper(customer?.PermanentAddress);
        dto.Phone = customer?.Phone1 ?? invoice.CustomerPhone ?? string.Empty;
        dto.NidNo = customer?.NidNo ?? string.Empty;
        dto.TinNo = customer?.TinNo ?? string.Empty;
        dto.JointOwner = "NO";
        dto.OwnerType = customer?.IsCorporate == true ? "INSTITUTIONAL" : "PRIVATE";
        dto.Hire = "NO";
        dto.HirePurchase = (invoice.PaymentTerm ?? string.Empty).Contains("In-House", StringComparison.OrdinalIgnoreCase) ? "YES" : "NO";

        // In-House EMI, registered in the name of the company (owner
        // 2026-11-26) : the owner on the form is the company - no
        // personal data of the customer, and no hire purchase (the
        // company holds the bike itself until the EMI is paid)
        if (profile?.InCompanyName == true)
        {
            dto.OwnerName = Upper(company?.CompanyName);
            dto.FatherName = string.Empty;
            dto.MotherName = string.Empty;
            dto.DateOfBirth = string.Empty;
            dto.Sex = string.Empty;
            dto.PresentAddress = Upper(dto.CompanyAddress);
            dto.PermanentAddress = Upper(dto.CompanyAddress);
            dto.Phone = !string.IsNullOrWhiteSpace(company?.Mobile) ? company!.Mobile : (company?.Phone ?? string.Empty);
            dto.NidNo = string.Empty;
            dto.TinNo = company?.TINNo ?? string.Empty;
            dto.OwnerType = "INSTITUTIONAL";
            dto.HirePurchase = "NO";
        }

        dto.VehicleClass = Upper(spec?.VehicleClass);
        dto.Maker = Upper(makers.GetValueOrDefault(line.ProductId));
        dto.BodyType = Upper(spec?.BodyType);
        dto.Country = Upper(spec?.CountryOfOrigin);
        dto.Colour = Upper(line.ColorName);
        dto.ManufactureYear = year?.ToString(CultureInfo.InvariantCulture) ?? string.Empty;
        dto.Cylinders = Int(spec?.Cylinders ?? 0);
        dto.Fuel = electric ? "ELECTRONIC MOTOR DRIVE" : Upper(spec?.FuelType);
        dto.HorsePower = electric ? string.Empty : (spec?.HorsePower ?? string.Empty);
        dto.Rpm = Int(spec?.Rpm ?? 0);
        dto.Kw = (spec?.MotorPowerWatts ?? 0) > 0 ? $"{(spec!.MotorPowerWatts / 1000m).ToString("0.##", CultureInfo.InvariantCulture)} KW" : string.Empty;
        dto.EngineCc = electric ? string.Empty : Num(spec?.EngineCc ?? 0);
        dto.Seats = Int(spec?.SeatingCapacity ?? 0);
        dto.WheelBase = Int(spec?.WheelBaseMm ?? 0);
        dto.UnladenWeight = Num(spec?.UnladenWeightKg ?? 0);
        dto.LadenWeight = Num(spec?.LadenWeightKg ?? 0);
        dto.TyreCount = Int(spec?.TyreCount ?? 0);
        dto.TyreSize =
            spec == null || (string.IsNullOrWhiteSpace(spec.FrontTyreSize) && string.IsNullOrWhiteSpace(spec.RearTyreSize))
                ? string.Empty
                : $"F- {spec.FrontTyreSize}, R- {spec.RearTyreSize}";
        dto.AxleCount = Int(spec?.AxleCount ?? 0);
        dto.Dimensions =
            spec != null && spec.LengthMm > 0 && spec.WidthMm > 0 && spec.HeightMm > 0
                ? $"{spec.LengthMm} x {spec.WidthMm} x {spec.HeightMm} mm"
                : string.Empty;
        dto.ModelName = line.ProductName ?? string.Empty;

        return dto;
    }

    public async Task<DocumentPrintingPageDto> GetPrintingPageAsync(long userId)
    {
        return new DocumentPrintingPageDto
        {
            Portal = await GetPageAsync(userId),
            PrintSet =
                await _context.Set<DocumentPrintSets>()
                    .AsNoTracking()
                    .Where(x => x.UserProfileId == userId)
                    .Select(x => x.SetText)
                    .FirstOrDefaultAsync() ?? string.Empty
        };
    }

    public async Task SavePrintSetAsync(long userId, string setText)
    {
        string text = (setText ?? string.Empty).Trim();

        if (text.Length > 500 || !System.Text.RegularExpressions.Regex.IsMatch(text, @"^([a-z0-9]+:[1-3])?(,[a-z0-9]+:[1-3])*$"))
        {
            throw new InvalidOperationException("The document set is not valid.");
        }

        DocumentPrintSets? row =
            await _context.Set<DocumentPrintSets>()
                .FirstOrDefaultAsync(x => x.UserProfileId == userId);

        if (row == null)
        {
            _context.Set<DocumentPrintSets>().Add(new DocumentPrintSets { UserProfileId = userId, SetText = text, ModifiedDate = DateTime.UtcNow });
        }
        else
        {
            row.SetText = text;
            row.ModifiedDate = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
    }

    public async Task AddPrintLogAsync(SaveDocumentPrintLogDto dto, long userId, string userName)
    {
        string documents = (dto?.Documents ?? string.Empty).Trim();

        if (dto == null || documents.Length == 0)
        {
            throw new InvalidOperationException("Choose at least one document to print.");
        }

        var unit =
            await _context.Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(x => x.MotorBikeUnitId == dto.MotorBikeUnitId && !x.IsDeleted)
                .Select(x => new { x.MotorBikeUnitId, x.ChassisNo })
                .FirstOrDefaultAsync()
            ?? throw new KeyNotFoundException("This chassis was not found.");

        if ((await LockedChassisAsync()).Contains(Upper(unit.ChassisNo)))
        {
            throw new InvalidOperationException($"Chassis {unit.ChassisNo} is locked : the customer still has a due on the sale.");
        }

        bool printedBefore =
            await _context.Set<DocumentPrintLogs>().AnyAsync(x => x.MotorBikeUnitId == unit.MotorBikeUnitId);

        string reason = (dto.Reason ?? string.Empty).Trim();

        string remarks = (dto.Remarks ?? string.Empty).Trim();

        if (printedBefore && !dto.IsReprint)
        {
            throw new InvalidOperationException($"The set of chassis {unit.ChassisNo} was printed before : Print again needs a reason.");
        }

        if (printedBefore && (reason.Length == 0 || remarks.Length == 0))
        {
            throw new InvalidOperationException("Print again needs a reason and remarks.");
        }

        string invoiceNo =
            await (
                from l in _context.Set<SalesInvoicesMbLinesEntity>().AsNoTracking()
                join h in _context.Set<SalesInvoicesMbEntity>().AsNoTracking() on l.SalesInvoiceId equals h.SalesInvoiceId
                where l.MotorBikeUnitId == unit.MotorBikeUnitId && !h.IsDeleted && h.Status == "Posted"
                orderby h.InvoiceDate descending, h.SalesInvoiceId descending
                select h.InvoiceNo)
            .FirstOrDefaultAsync() ?? string.Empty;

        string name = string.IsNullOrWhiteSpace(userName) ? "User" : userName.Trim();

        _context.Set<DocumentPrintLogs>().Add(
            new DocumentPrintLogs
            {
                MotorBikeUnitId = unit.MotorBikeUnitId,
                ChassisNo = unit.ChassisNo ?? string.Empty,
                InvoiceNo = invoiceNo,
                Documents = documents.Length > 1000 ? documents[..1000] : documents,
                Pages = Math.Max(0, dto.Pages),
                IsReprint = printedBefore,
                Reason = printedBefore ? (reason.Length > 100 ? reason[..100] : reason) : string.Empty,
                Remarks = printedBefore ? (remarks.Length > 500 ? remarks[..500] : remarks) : string.Empty,
                PrintedBy = userId,
                PrintedByName = name.Length > 150 ? name[..150] : name,
                PrintedDate = DateTime.UtcNow
            });

        await _context.SaveChangesAsync();
    }

    public async Task<List<PortalHistoryDto>> GetPrintLogsAsync()
    {
        var rows =
            await _context.Set<DocumentPrintLogs>()
                .AsNoTracking()
                .OrderByDescending(x => x.PrintedDate)
                .Take(500)
                .ToListAsync();

        return rows
            .Select(
                x => new PortalHistoryDto
                {
                    Area = x.IsReprint ? "Reprint" : "Print",
                    Title = $"{(x.IsReprint ? "Set printed again" : "Set printed")} · {x.ChassisNo}",
                    Description =
                        $"{(x.InvoiceNo.Length > 0 ? x.InvoiceNo + " · " : string.Empty)}{x.Documents}{(x.Pages > 0 ? $" · {x.Pages} p" : string.Empty)}"
                        + (x.IsReprint ? $" · Reason : {x.Reason}{(x.Remarks.Length > 0 ? $" ({x.Remarks})" : string.Empty)}" : string.Empty),
                    UserName = x.PrintedByName,
                    DateTime =
                        TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(x.PrintedDate, DateTimeKind.Utc), BusinessZone)
                            .ToString("dd-MMM-yyyy hh:mm tt", CultureInfo.InvariantCulture)
                })
            .ToList();
    }


    //===========================================================
    // History drawer : this page's own lines (letters, Mushak 6.3
    // uploads) + the CKD Documents Status lines of the bikes (set
    // here or on Inventory Status) + A-Challan copy uploads (VAT
    // Payment, "Challan Copy Uploaded / Replaced")
    //===========================================================

    public async Task<List<PortalHistoryDto>> GetHistoryAsync()
    {
        string ckdModule = AppCore.Application.InventoryManagement.CkdDocuments.CkdHistory.Module;
        string ckdUnit = AppCore.Application.InventoryManagement.CkdDocuments.CkdHistory.UnitEntity;

        var rows =
            await _context.ActivityHistories
                .AsNoTracking()
                .Where(x =>
                    (x.Module == HistoryModule && x.EntityName == HistoryEntity)
                    ||
                    (x.Module == ckdModule && x.EntityName == ckdUnit)
                    ||
                    (x.Module == "VAT Management" && x.EntityName == "VAT Payment" && x.ActivityTitle.StartsWith("Challan Copy")))
                .OrderByDescending(x => x.PerformedDate)
                .ThenByDescending(x => x.Id)
                .Take(500)
                .Select(x => new { x.Module, x.EntityName, x.ActivityTitle, x.ActivityDescription, x.PerformedBy, x.PerformedByName, x.PerformedDate })
                .ToListAsync();

        // names of lines saved as "System" (this page wrote no name)
        List<long> ids =
            rows.Where(x => string.IsNullOrWhiteSpace(x.PerformedByName) || x.PerformedByName == "System")
                .Select(x => x.PerformedBy)
                .Where(x => x > 0)
                .Distinct()
                .ToList();

        Dictionary<long, string> names =
            ids.Count == 0
                ? new()
                : (await _context.Set<UserProfileEntity>()
                    .AsNoTracking()
                    .Where(x => ids.Contains(x.UserProfileId))
                    .Select(x => new { x.UserProfileId, x.FullName, x.DisplayName, x.UserName })
                    .ToListAsync())
                    .ToDictionary(
                        x => x.UserProfileId,
                        x => !string.IsNullOrWhiteSpace(x.FullName) ? x.FullName : !string.IsNullOrWhiteSpace(x.DisplayName) ? x.DisplayName : x.UserName);

        string AreaOf(string module, string entity, string title)
        {
            if (module == ckdModule)
            {
                return "CKD";
            }

            if (title.Contains("Challan", StringComparison.OrdinalIgnoreCase))
            {
                return "A-Challans";
            }

            if (title.Contains("Letter", StringComparison.OrdinalIgnoreCase))
            {
                return "Specimen Letters";
            }

            return "Supplier Mushak 6.3";
        }

        return rows
            .Select(
                x => new PortalHistoryDto
                {
                    Area = AreaOf(x.Module, x.EntityName, x.ActivityTitle ?? string.Empty),
                    Title = x.ActivityTitle ?? string.Empty,
                    Description = x.ActivityDescription ?? string.Empty,
                    UserName =
                        !string.IsNullOrWhiteSpace(x.PerformedByName) && x.PerformedByName != "System"
                            ? x.PerformedByName
                            : names.GetValueOrDefault(x.PerformedBy) ?? "System",
                    DateTime =
                        TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(x.PerformedDate, DateTimeKind.Utc), BusinessZone)
                            .ToString("dd-MMM-yyyy hh:mm tt", CultureInfo.InvariantCulture)
                })
            .ToList();
    }

    private void AddHistory(long entityId, string title, string description, long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = HistoryEntity,
                EntityId = entityId,
                ActivityType = "Update",
                ActivityTitle = title,
                ActivityDescription = description.Length > 1000 ? description.Substring(0, 1000) : description,
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }

    public async Task SaveFileAsync(
        string kind,
        Guid publicId,
        string fileName,
        byte[] content,
        long userId)
    {
        (string name, string type) = CheckFile(fileName, content);

        DateTime now = DateTime.UtcNow;

        switch ((kind ?? string.Empty).Trim().ToLowerInvariant())
        {
            case KindMushak:
            {
                var purchase =
                    await _context.Set<PurchasesMbEntity>()
                        .AsNoTracking()
                        .Where(x => x.PublicId == publicId && !x.IsDeleted)
                        .Select(x => new { x.PurchaseId, x.PurchaseNo, x.Status })
                        .FirstOrDefaultAsync()
                    ?? throw new KeyNotFoundException("The Purchase - MB was not found (refresh the page).");

                if (purchase.Status == "Cancelled")
                {
                    throw new InvalidOperationException($"{purchase.PurchaseNo} is cancelled.");
                }

                PurchaseMushakFiles? file =
                    await _context.Set<PurchaseMushakFiles>().FirstOrDefaultAsync(x => x.PurchaseId == purchase.PurchaseId);

                bool replaced = file != null;

                // Printed already (owner 2026-12-16) : one 6.3 serves
                // every chassis of the purchase, so once a set with it
                // is printed the copy is replaced only while the
                // critical switch is ON
                if (replaced && await MushakPrintLockedAsync(purchase.PurchaseId))
                {
                    throw new InvalidOperationException(
                        $"{purchase.PurchaseNo} : a document set with this Mushak 6.3 is already printed, so the copy cannot be replaced. "
                        + "An admin must turn ON the switch \"Allow Mushak 6.3 Re-upload After Print\" (Registration Management > Documents Portal) first.");
                }

                if (file == null)
                {
                    file = new PurchaseMushakFiles { PurchaseId = purchase.PurchaseId };

                    _context.Set<PurchaseMushakFiles>().Add(file);
                }

                file.FileName = name;
                file.ContentType = type;
                file.Length = content.LongLength;
                file.Content = content;
                file.UploadedBy = userId;
                file.UploadedDate = now;

                AddHistory(purchase.PurchaseId, replaced ? "Mushak 6.3 Replaced" : "Mushak 6.3 Uploaded",
                    $"{purchase.PurchaseNo} : {name} ({Math.Max(1, content.Length / 1024)} KB).", userId);

                break;
            }

            case KindLetter:
                throw new InvalidOperationException("A specimen letter is never replaced : use Add Letter (the new one becomes the Default).");

            default:
                throw new InvalidOperationException($"Unknown document kind '{kind}'.");
        }

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Purchases - MB with a supplier Mushak 6.3 copy
    //===========================================================
    public async Task<Dictionary<Guid, string>> GetMushakCopyNamesAsync()
    {
        var rows =
            await (
                from f in _context.Set<PurchaseMushakFiles>().AsNoTracking()
                join p in _context.Set<PurchasesMbEntity>().AsNoTracking() on f.PurchaseId equals p.PurchaseId
                where !p.IsDeleted
                select new { p.PublicId, f.FileName })
            .ToListAsync();

        return rows
            .GroupBy(x => x.PublicId)
            .ToDictionary(g => g.Key, g => g.First().FileName);
    }

    //===========================================================
    // Download
    //===========================================================

    // a set that holds the purchase's 6.3 was printed and the
    // critical switch is OFF
    private async Task<bool> MushakPrintLockedAsync(long purchaseId)
    {
        List<long> unitIds =
            await _context.Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(x => x.PurchaseId == purchaseId)
                .Select(x => x.MotorBikeUnitId)
                .ToListAsync();

        if (unitIds.Count == 0)
        {
            return false;
        }

        bool printed =
            await _context.Set<DocumentPrintLogs>()
                .AsNoTracking()
                .AnyAsync(x => unitIds.Contains(x.MotorBikeUnitId) && x.Documents.Contains(MushakPrintTitle));

        return printed
            && !await _context.Set<SystemConfigEntity>()
                .AsNoTracking()
                .AnyAsync(x => x.ConfigurationCode == SwitchMushakReupload && !x.IsDeleted && x.IsEnabled);
    }

    // The uploader shows the lock before a file is chosen : true =
    // the purchase has a 6.3 copy, it is printed, the switch is OFF
    public async Task<bool> IsMushakCopyLockedAsync(Guid publicId)
    {
        long id =
            await _context.Set<PurchasesMbEntity>()
                .AsNoTracking()
                .Where(x => x.PublicId == publicId && !x.IsDeleted)
                .Select(x => x.PurchaseId)
                .FirstOrDefaultAsync();

        if (id == 0 || !await _context.Set<PurchaseMushakFiles>().AsNoTracking().AnyAsync(x => x.PurchaseId == id))
        {
            return false;
        }

        return await MushakPrintLockedAsync(id);
    }

    public async Task<PortalFileContentDto?> GetFileAsync(string kind, Guid publicId)
    {
        switch ((kind ?? string.Empty).Trim().ToLowerInvariant())
        {
            case KindMushak:
            {
                long id =
                    await _context.Set<PurchasesMbEntity>()
                        .AsNoTracking()
                        .Where(x => x.PublicId == publicId)
                        .Select(x => x.PurchaseId)
                        .FirstOrDefaultAsync();

                return await _context.Set<PurchaseMushakFiles>()
                    .AsNoTracking()
                    .Where(x => x.PurchaseId == id)
                    .Select(x => new PortalFileContentDto { FileName = x.FileName, ContentType = x.ContentType, Content = x.Content })
                    .FirstOrDefaultAsync();
            }

            case KindLetter:
                return await _context.Set<SpecimenLetters>()
                    .AsNoTracking()
                    .Where(x => x.PublicId == publicId)
                    .Select(x => new PortalFileContentDto { FileName = x.FileName, ContentType = x.ContentType, Content = x.Content })
                    .FirstOrDefaultAsync();

            default:
                throw new InvalidOperationException($"Unknown document kind '{kind}'.");
        }
    }


    //===========================================================
    // Our Mushak 6.3 : one bike line of a saved Sales Invoice - MB
    //===========================================================

    // Chassis (upper case) whose registration is Locked : a credit
    // sale whose customer still owes (owner 2026-11-23)
    private async Task<HashSet<string>> LockedChassisAsync()
    {
        List<AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing.RegistrationProfiles> pending =
            await _context.Set<AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing.RegistrationProfiles>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.Status == "Pending")
                .ToListAsync();

        Dictionary<long, AppCore.Infrastructure.Platform.Sales.RegistrationHold.Info> hold =
            await AppCore.Infrastructure.Platform.Sales.RegistrationHold.ForAsync(_context, pending);

        return pending
            .Where(x => hold[x.RegistrationProfileId].State == "Locked")
            .Select(x => (x.ChassisNo ?? string.Empty).Trim().ToUpperInvariant())
            .Where(x => x.Length > 0)
            .ToHashSet();
    }

    public async Task<OurMushakDto?> GetOurMushakAsync(Guid invoicePublicId, long salesInvoiceLineId, long signerId, long userId)
    {
        SalesInvoicesMbEntity? invoice =
            await _context.Set<SalesInvoicesMbEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.PublicId == invoicePublicId && !x.IsDeleted);

        if (invoice == null)
        {
            return null;
        }

        // every bike line of the invoice (for the /a, /b number), then
        // the one asked for : always one bike per 6.3
        List<SalesInvoicesMbLinesEntity> bikeLines =
            await _context.Set<SalesInvoicesMbLinesEntity>()
                .AsNoTracking()
                .Where(x => x.SalesInvoiceId == invoice.SalesInvoiceId && x.MotorBikeUnitId != null)
                .OrderBy(x => x.LineNo)
                .ThenBy(x => x.SalesInvoiceLineId)
                .ToListAsync();

        List<SalesInvoicesMbLinesEntity> lines =
            bikeLines.Where(x => x.SalesInvoiceLineId == salesInvoiceLineId).ToList();

        if (lines.Count == 0)
        {
            return null;
        }

        // Locked registration : not printed
        if ((await LockedChassisAsync()).Contains((lines[0].ChassisNo ?? string.Empty).Trim().ToUpperInvariant()))
        {
            throw new InvalidOperationException(
                $"Chassis {lines[0].ChassisNo} is locked : the customer still has a due on the sale. Its documents are printed once the due is collected.");
        }

        string number =
            MushakNos(bikeLines, x => x.SalesInvoiceId, x => x.SalesInvoiceLineId, x => x.LineNo, _ => invoice.InvoiceNo, _ => IsCorporateSale(invoice.SaleType))
                .GetValueOrDefault(salesInvoiceLineId)
            ?? invoice.InvoiceNo;

        CompanyEntity? company =
            await _context.Set<CompanyEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.IsActive)
                .ThenBy(x => x.CompanyId)
                .FirstOrDefaultAsync();

        CustomerEntity? customer =
            await _context.Set<CustomerEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.CustomerId == invoice.CustomerId);

        //=======================================================
        // brand + HS code : the model's HS code, else the brand's
        //=======================================================

        List<long> productIds = lines.Select(x => x.ProductId).Distinct().ToList();

        var bikes =
            await _context.Set<MotorBikeEntity>()
                .AsNoTracking()
                .Where(x => productIds.Contains(x.MotorBikeId))
                .Select(x => new { x.MotorBikeId, x.ProductSubCategoryId })
                .ToListAsync();

        List<long> subIds = bikes.Select(x => x.ProductSubCategoryId).Distinct().ToList();

        Dictionary<long, long> modelOfSub =
            await _context.Set<SubCategoryEntity>()
                .AsNoTracking()
                .Where(x => subIds.Contains(x.ProductSubCategoryId) && x.BikeModelId != null)
                .ToDictionaryAsync(x => x.ProductSubCategoryId, x => x.BikeModelId!.Value);

        List<long> modelIds = modelOfSub.Values.Distinct().ToList();

        var models =
            await _context.Set<BikeModelEntity>()
                .AsNoTracking()
                .Where(x => modelIds.Contains(x.BikeModelId))
                .Select(x => new { x.BikeModelId, x.BrandManagementId, x.HsCode })
                .ToDictionaryAsync(x => x.BikeModelId);

        List<long> brandIds = models.Values.Select(x => x.BrandManagementId).Distinct().ToList();

        var brands =
            await _context.Set<BrandEntity>()
                .AsNoTracking()
                .Where(x => brandIds.Contains(x.BrandManagementId))
                .Select(x => new { x.BrandManagementId, x.BrandName, x.HsCode })
                .ToDictionaryAsync(x => x.BrandManagementId);

        (string Brand, string Hs) BrandAndHs(long productId)
        {
            var bike = bikes.FirstOrDefault(x => x.MotorBikeId == productId);

            if (bike == null || !modelOfSub.TryGetValue(bike.ProductSubCategoryId, out long modelId) || !models.TryGetValue(modelId, out var model))
            {
                return (string.Empty, string.Empty);
            }

            brands.TryGetValue(model.BrandManagementId, out var brand);

            return (brand?.BrandName ?? string.Empty, !string.IsNullOrWhiteSpace(model.HsCode) ? model.HsCode : brand?.HsCode ?? string.Empty);
        }

        List<OurMushakLineDto> rows =
            lines.Select(
                    line =>
                    {
                        (decimal value, decimal vat, decimal total) = AtMrp(line.Mrp, line.Quantity, line.VatRate, line.LineTotal, line.VatInside);

                        decimal quantity = line.Quantity <= 0 ? 1 : line.Quantity;

                        (string brand, string hs) = BrandAndHs(line.ProductId);

                        return new OurMushakLineDto
                        {
                            BrandName = brand,
                            ModelName = line.ProductName,
                            ColorName = line.ColorName,
                            ChassisNo = line.ChassisNo,
                            EngineNo = line.EngineNo,
                            ManufactureYear = line.ManufactureYear,
                            HsCode = hs,
                            Unit = string.IsNullOrWhiteSpace(line.Unit) ? "Pcs" : line.Unit,
                            Quantity = quantity,
                            UnitValue = Math.Round(value / quantity, 2, MidpointRounding.AwayFromZero),
                            Value = value,
                            VatRate = line.VatRate,
                            Vat = vat,
                            Total = total
                        };
                    })
                .ToList();

        //=======================================================
        // signer : the asked one, else the signed-in user when an
        // authority, else the first authority
        //=======================================================

        List<PortalSignerDto> signers = await SignersAsync();

        PortalSignerDto? signer =
            signers.FirstOrDefault(x => x.UserProfileId == signerId)
            ?? signers.FirstOrDefault(x => x.UserProfileId == userId)
            ?? signers.FirstOrDefault();

        return new OurMushakDto
        {
            CompanyName = company?.CompanyName ?? string.Empty,
            CompanyBin = company?.BINNo ?? string.Empty,
            CompanyAddress = string.Join(", ", new[] { company?.AddressLine1, company?.AddressLine2 }.Where(x => !string.IsNullOrWhiteSpace(x))),
            BranchName = invoice.BranchName,
            CustomerName = invoice.CustomerName,
            CustomerCode = invoice.CustomerCode,
            CustomerPhone = invoice.CustomerPhone,
            CustomerAddress = !string.IsNullOrWhiteSpace(invoice.CustomerAddress) ? invoice.CustomerAddress : customer?.PresentAddress ?? string.Empty,
            CustomerBin = customer?.BinNo ?? string.Empty,
            IsCorporate = IsCorporateSale(invoice.SaleType),
            MushakNo = number,
            InvoiceNo = invoice.InvoiceNo,
            InvoiceDate = DateText(invoice.InvoiceDate),
            IssueTime = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(invoice.CreatedDate, DateTimeKind.Utc), BusinessZone).ToString("hh:mm tt", CultureInfo.InvariantCulture),
            Status = invoice.Status,
            PaymentTerm = invoice.PaymentTerm,
            Lines = rows,
            TotalValue = rows.Sum(x => x.Value),
            TotalVat = rows.Sum(x => x.Vat),
            Total = rows.Sum(x => x.Total),
            SignerName = signer?.Name ?? string.Empty,
            SignerDesignation = signer?.Designation ?? string.Empty
        };
    }


    //===========================================================
    // Specimen letter : add (the brand's new Default)
    //===========================================================

    public async Task<PortalLetterRowDto> AddLetterAsync(
        long brandId,
        string effectiveFrom,
        string remarks,
        string fileName,
        byte[] content,
        long userId)
    {
        (string name, string type) = CheckFile(fileName, content);

        if (!DateOnly.TryParseExact((effectiveFrom ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly from))
        {
            throw new InvalidOperationException("Effective From is required.");
        }

        if (from > Today)
        {
            throw new InvalidOperationException("Effective From cannot be in the future : the new letter becomes the one in use at once.");
        }

        BrandEntity brand =
            await _context.Set<BrandEntity>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.BrandManagementId == brandId && !x.IsDeleted && x.BrandKind == MotorBikeBrand)
            ?? throw new InvalidOperationException("Choose the brand of the letter.");

        string note = (remarks ?? string.Empty).Replace("\r", " ").Replace("\n", " ").Trim();

        if (note.Length > 500)
        {
            note = note.Substring(0, 500);
        }

        PortalLetterRowDto result = new();

        bool own = _context.Database.CurrentTransaction == null;

        await using Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction? transaction =
            own ? await _context.Database.BeginTransactionAsync() : null;

        try
        {
            await _context.Database.ExecuteSqlRawAsync(LetterLockSql);

            SpecimenLetters? previous =
                await _context.Set<SpecimenLetters>()
                    .FirstOrDefaultAsync(x => x.BrandManagementId == brand.BrandManagementId && x.Status == LetterDefault);

            if (previous != null && from <= previous.EffectiveFrom)
            {
                throw new InvalidOperationException(
                    $"Effective From must be after {previous.EffectiveFrom:dd-MMM-yyyy}, the start of {brand.BrandName}'s letter in use ({previous.LetterNo}).");
            }

            // <BRAND>-SSL-001, counted per brand; never a number in use
            List<string> nos =
                await _context.Set<SpecimenLetters>().AsNoTracking().Select(x => x.LetterNo).ToListAsync();

            string prefix = LetterPrefixOf(brand.BrandName);

            int next =
                (await _context.Set<SpecimenLetters>()
                    .AsNoTracking()
                    .Where(x => x.BrandManagementId == brand.BrandManagementId)
                    .Select(x => x.LetterNo)
                    .ToListAsync())
                .Select(LetterSerial)
                .DefaultIfEmpty(0)
                .Max() + 1;

            HashSet<string> taken = new(nos, StringComparer.OrdinalIgnoreCase);

            while (taken.Contains($"{prefix}{next:000}"))
            {
                next++;
            }

            DateTime now = DateTime.UtcNow;

            if (previous != null)
            {
                // closed on the new letter's opening date
                previous.Status = LetterInactive;
                previous.EffectiveTo = from;
                previous.ModifiedBy = userId;
                previous.ModifiedDate = now;

                // the one-Default index : the old one leaves first
                await _context.SaveChangesAsync();
            }

            SpecimenLetters letter =
                new()
                {
                    BrandManagementId = brand.BrandManagementId,
                    LetterNo = $"{prefix}{next:000}",
                    EffectiveFrom = from,
                    EffectiveTo = null,
                    Status = LetterDefault,
                    Remarks = note,
                    FileName = name,
                    ContentType = type,
                    Length = content.LongLength,
                    Content = content,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            _context.Set<SpecimenLetters>().Add(letter);

            await _context.SaveChangesAsync();

            AddHistory(letter.SpecimenLetterId, "Specimen Letter Added",
                $"{brand.BrandName} : {letter.LetterNo} in use from {from:dd-MMM-yyyy} ({name}, {Math.Max(1, content.Length / 1024)} KB)"
                + (previous != null ? $"; {previous.LetterNo} closed on {from:dd-MMM-yyyy}." : "."), userId);

            await _context.SaveChangesAsync();

            if (transaction != null)
            {
                await transaction.CommitAsync();
            }

            result.PublicId = letter.PublicId;
            result.BrandId = brand.BrandManagementId;
            result.BrandName = brand.BrandName;
            result.LetterNo = letter.LetterNo;
            result.EffectiveFrom = DateText(from);
            result.Status = LetterDefault;
            result.Remarks = note;
            result.File = new PortalFileDto { HasFile = true, FileName = name, Length = content.LongLength, UploadedDate = DateText(now) };
        }
        catch
        {
            if (transaction != null)
            {
                await transaction.RollbackAsync();
            }

            throw;
        }

        return result;
    }
}
