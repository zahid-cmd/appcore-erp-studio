//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;

using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.SalesOperations.Shared;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.SalesOperations.Shared;
using AppCore.Domain.Platform.Accounting;
using AppCore.Infrastructure.Persistence;

using PostingLedgerCodes =
    AppCore.Infrastructure.Platform.Accounting.PostingLedgerCodes;

using SystemConfigurationsEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using UserProfileEntity =
    AppCore.Domain.Entities.SecurityPermission.UserManagement.UserProfile;

using MotorBikeUnitsEntity =
    AppCore.Domain.Entities.Procurement.MotorBikePurchase.MotorBikeUnits;

using StockBatchesEntity =
    AppCore.Domain.Platform.Inventory.StockBatches;

using StockMovementsEntity =
    AppCore.Domain.Platform.Inventory.StockMovements;

using StockAllocationsEntity =
    AppCore.Domain.Platform.Inventory.StockAllocations;

using VatRegisterEntity =
    AppCore.Domain.Platform.Inventory.VatRegister;

using RegistrationOnInvoice =
    AppCore.Infrastructure.Platform.Sales.RegistrationOnInvoice;

using RegistrationProfilesEntity =
    AppCore.Domain.Entities.RegistrationManagement.RegistrationProcessing.RegistrationProfiles;

using CustomerFilesEntity =
    AppCore.Domain.Entities.RegistrationManagement.CustomerFile.CustomerFiles;

using CustomerFileFeesEntity =
    AppCore.Domain.Entities.RegistrationManagement.CustomerFile.CustomerFileFees;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.SalesOperations.Shared;


//===============================================================
// Sales Returns - MB / SP / AC (2026-11-11; SalesReturns_Engine.sql)
//
// One return = ONE posted invoice of the page (owner) : the page
// finds the invoice, then returns quantities of its lines. Each
// return line takes the invoice line's own figures pro-rata of
// the quantity (cumulative : the last unit returned takes what is
// left, so the returns of a line add up to the line exactly).
//
// Switches (per page; MB 0061.., SP 0065.., AC 0069..) :
//   +0 Post on Approval : ON = Draft -> Approved -> Posted;
//                         OFF = saving posts at once
//   +1 Return Window    : days after the invoice date (OFF = any
//                         time); checked on save and approve
//   +2 Allow Cash Refund: not used here (always to the ledger)
//   +3 Restock          : not used yet (always back to stock)
//
// Post (journal under the return number SRMB / SRSP / SRAC, dated
// the posting day) :
//   Cr customer receivable   goods (net) + registration refund
//   Cr campaign / membership / special / fractional discounts
//   Dr Sales (per product's sales ledger)
//   Dr VAT Current Account   base VAT
//   Dr VAT Payable - MB      (MB)
//   Dr Price Increase Income / Cr Price Reduction Expense (MB :
//      VAT Reimbursement - MB) : the line's VAT difference
//   Dr Registration Fees Collection / Commission (MB refund)
//   Dr Inventory / Cr COGS   the units back to the SAME batches
//      at the cost they went out (movement SaleReturn); a part
//      sold without stock comes back at its cost, no movement
//   VAT register : reversal rows (the return is the Credit Note,
//      Mushak 6.7)
//   MB : the chassis is back in stock; its Registration Profile
//      (refused once sent to BRTA), Customer File (refused once
//      it moved on or has fees) and delivery are cancelled.
// A Price Adjustment released by the sale is not taken back (the
// unit returns at its batch's current MRP).
// A posted return is final (no cancel).
//===============================================================

public abstract partial class SalesInvoiceRepositoryBase<THeader, TLine, TPayment>
{
    //===========================================================
    // Constants
    //===========================================================

    private const string ReturnModule =
        "Sales Operations";

    private const string ReturnEntityPrefix =
        "SalesReturn";

    private const string MoveSaleReturn =
        "SaleReturn";

    private const int ReturnSearchLimit =
        50;

    // The matches the finder shows
    private const int ReturnFindLimit =
        10;

    // Spare Parts / Accessories : the latest invoices the finder
    // lists before anything is typed (owner 2026-12-02)
    private const int ReturnBrowseLimit =
        30;

    private string ReturnPrefix =>
        "SR" + Page.PageType;

    // MB 0061.., SP 0065.., AC 0069..
    private int ReturnSwitchBase =>
        Page.PageType switch
        {
            "SP" => 65,
            "AC" => 69,
            _ => 61
        };

    private string ReturnSwitch(int offset) =>
        $"CFG-MOD-008-{ReturnSwitchBase + offset:0000}";


    //===========================================================
    // Small helpers
    //===========================================================

    public sealed class ReturnRestock
    {
        // Allocation id (0 = the part sold without stock)
        public long a { get; set; }

        public long b { get; set; }

        public decimal q { get; set; }

        public decimal v { get; set; }
    }

    private static List<ReturnRestock> ReadRestocked(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new List<ReturnRestock>();
        }

        try
        {
            return JsonSerializer.Deserialize<List<ReturnRestock>>(json) ?? new List<ReturnRestock>();
        }
        catch (JsonException)
        {
            return new List<ReturnRestock>();
        }
    }

    // The share of a line total for qty units, given before units
    // were returned already (cumulative rounding : all the returns
    // of a line add up to the line total exactly)
    private static decimal ShareOf
    (
        decimal total,
        decimal sold,
        decimal before,
        decimal qty
    )
    {
        if (sold <= 0m || qty <= 0m)
        {
            return 0m;
        }

        decimal upTo = Math.Min(before + qty, sold);

        return Money(total * upTo / sold) - Money(total * Math.Min(before, sold) / sold);
    }

    private async Task<(bool PostOnApproval, int? WindowDays)> ReturnSwitchesAsync()
    {
        string postCode = ReturnSwitch(0);

        string windowCode = ReturnSwitch(1);

        var rows =
            await _context
                .Set<SystemConfigurationsEntity>()
                .AsNoTracking()
                .Where(x => (x.ConfigurationCode == postCode || x.ConfigurationCode == windowCode) && !x.IsDeleted)
                .Select(x => new { x.ConfigurationCode, x.IsEnabled, x.Value })
                .ToListAsync();

        var post = rows.FirstOrDefault(x => x.ConfigurationCode == postCode);

        var window = rows.FirstOrDefault(x => x.ConfigurationCode == windowCode);

        int? days;

        if (window == null)
        {
            days = 7;
        }
        else if (!window.IsEnabled)
        {
            days = null;
        }
        else
        {
            days =
                int.TryParse((window.Value ?? string.Empty).Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out int value) && value >= 1
                    ? Math.Min(value, 3650)
                    : 7;
        }

        return (post?.IsEnabled ?? false, days);
    }

    private void AddReturnHistory
    (
        SalesReturns row,
        string activityType,
        string title,
        string description,
        long userId,
        DateTime now
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ReturnModule,
                EntityName = $"{ReturnEntityPrefix}{row.ProductType}",
                EntityId = row.SalesReturnId,
                ActivityType = activityType,
                ActivityTitle = title,
                ActivityDescription = Limit(description, 1000),
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }

    private void AddInvoiceNote
    (
        THeader invoice,
        string activityType,
        string title,
        string description,
        long userId,
        DateTime now
    )
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = ModuleName,
                EntityName = $"{EntityPrefix}{invoice.PageType}",
                EntityId = invoice.SalesInvoiceId,
                ActivityType = activityType,
                ActivityTitle = title,
                ActivityDescription = Limit(description, 1000),
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });
    }

    // Quantities on draft / approved returns of the invoice (other
    // than exceptReturnId), per invoice line
    private async Task<Dictionary<long, decimal>> PendingReturnsAsync
    (
        long invoiceId,
        long exceptReturnId
    )
    {
        string type = Page.PageType;

        return await (
                from line in _context.Set<SalesReturnLines>().AsNoTracking()
                join head in _context.Set<SalesReturns>().AsNoTracking()
                    on line.SalesReturnId equals head.SalesReturnId
                where head.ProductType == type
                      && head.SalesInvoiceId == invoiceId
                      && !head.IsDeleted
                      && (head.Status == StatusDraft || head.Status == StatusApproved)
                      && head.SalesReturnId != exceptReturnId
                group line by line.SalesInvoiceLineId
                into g
                select new { Id = g.Key, Qty = g.Sum(x => x.Quantity) })
            .ToDictionaryAsync(x => x.Id, x => x.Qty);
    }

    private static int AgeOf(DateOnly invoiceDate) =>
        Math.Max(BusinessToday().DayNumber - invoiceDate.DayNumber, 0);

    private static string WindowIssue(THeader invoice, int? windowDays)
    {
        if (!windowDays.HasValue)
        {
            return string.Empty;
        }

        // An In-House EMI sale has no return window (owner
        // 2026-11-26) : the bike comes back months later, when
        // the installments stop
        if (AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.IsInHouse(invoice))
        {
            return string.Empty;
        }

        int age = AgeOf(invoice.InvoiceDate);

        return age > windowDays.Value
            ? $"Sales invoice {invoice.InvoiceNo} is {age} days old : goods can be returned only within {windowDays.Value} days of the invoice (System Configuration › Return Window)."
            : string.Empty;
    }

    private static decimal DiscountOf(TLine line) =>
        line.CampaignMembershipAmount + line.SpecialAmount + line.FractionalShare;

    // MB : the registration fee refunded with one chassis (the
    // invoice's registration still active and the chassis
    // registered on it)
    // (a chassis registered in the name of the company whose fees
    // are paid : nothing is refunded - the registration stays with
    // the bike; BikeBlocksAsync fills the list. charged : what the
    // invoice charged, whatever became of it)
    private readonly HashSet<long> _companyRegisteredUnits = new();

    // MB (owner 2026-11-27) : invoice line -> why its bike cannot go
    // back to the REGULAR stock (its registration, its customer
    // file). The Used Bikes stock takes it all the same.
    // BikeBlocksAsync fills the list
    private readonly Dictionary<long, string> _regularOnlyBlocks = new();

    // MB : this return takes the bikes into the Used Bikes stock
    // (the switch Take Back to Regular Stock is off). The
    // registration money is then no part of the return
    private bool _usedStockReturn;

    private string BlockOf(long invoiceLineId, Dictionary<long, string> blocks, bool regular) =>
        blocks.TryGetValue(invoiceLineId, out string? always)
            ? always
            : regular && _regularOnlyBlocks.TryGetValue(invoiceLineId, out string? regularOnly)
                ? regularOnly
                : string.Empty;

    private (decimal Refund, decimal Commission) RegistrationShareOf(THeader invoice, TLine line, bool charged = false)
    {
        if (!charged && _usedStockReturn)
        {
            return (0m, 0m);
        }

        if (!charged
            && line is IMotorBikeSaleLine spent
            && spent.MotorBikeUnitId.HasValue
            && _companyRegisteredUnits.Contains(spent.MotorBikeUnitId.Value))
        {
            return (0m, 0m);
        }

        if (invoice is not IMotorBikeSaleHeader header
            || line is not IMotorBikeSaleLine bike
            || header.RegistrationStatus != RegistrationOnInvoice.StatusActive
            || !bike.IsRegistered
            || header.RegistrationCount <= 0
            || header.RegistrationTotal <= 0m)
        {
            return (0m, 0m);
        }

        decimal refund =
            Money(header.RegistrationTotal / header.RegistrationCount);

        decimal commission =
            Money(Math.Min(header.RegistrationCommission, header.RegistrationTotal) / header.RegistrationCount);

        return (refund, Math.Min(commission, refund));
    }

    // MB : why a chassis of the invoice cannot be returned
    private async Task<Dictionary<long, string>> BikeBlocksAsync
    (
        THeader invoice,
        List<TLine> lines
    )
    {
        Dictionary<long, string> blocked = new();

        _companyRegisteredUnits.Clear();

        _regularOnlyBlocks.Clear();

        if (Page.PageType != "MB")
        {
            return blocked;
        }

        List<IMotorBikeSaleLine> bikes =
            lines.OfType<IMotorBikeSaleLine>().Where(x => (x.MotorBikeUnitId ?? 0) > 0).ToList();

        if (bikes.Count == 0)
        {
            return blocked;
        }

        List<long> unitIds = bikes.Select(x => x.MotorBikeUnitId!.Value).ToList();

        var units =
            await _context.Set<MotorBikeUnitsEntity>()
                .AsNoTracking()
                .Where(x => unitIds.Contains(x.MotorBikeUnitId) && !x.IsDeleted)
                .Select(x => new { x.MotorBikeUnitId, x.Status })
                .ToListAsync();

        var profiles =
            await _context.Set<RegistrationProfilesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.SalesInvoiceId == invoice.SalesInvoiceId
                            && x.Status != "Cancelled"
                            && (x.Status != "Pending" || x.InCompanyName))
                .Select(x => new { x.MotorBikeUnitId, x.ProfileNo, x.Status, x.InCompanyName })
                .ToListAsync();

        // Registration in the name of the company (In-House EMI) : the
        // bike is taken back - the registration stays with it and its
        // fee is not refunded (owner 2026-11-26). How far the
        // registration has come does not matter, a Pending one too
        // (owner 2026-11-27) : the money is with Registration
        // Management, which goes on with it
        foreach (var kept in profiles.Where(x => x.InCompanyName && x.MotorBikeUnitId.HasValue).ToList())
        {
            _companyRegisteredUnits.Add(kept.MotorBikeUnitId!.Value);

            profiles.Remove(kept);
        }

        var files =
            await _context.Set<CustomerFilesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.SalesInvoiceId == invoice.SalesInvoiceId
                            && x.Status != "Cancelled")
                .Select(x => new { x.CustomerFileId, x.CustomerFileNo, x.ChassisNo, x.Status, x.TransferCount })
                .ToListAsync();

        List<long> fileIds = files.Select(x => x.CustomerFileId).ToList();

        HashSet<long> withFees =
            (await _context.Set<CustomerFileFeesEntity>()
                .AsNoTracking()
                .Where(x => fileIds.Contains(x.CustomerFileId) && !x.IsDeleted && x.Status != "Cancelled")
                .Select(x => x.CustomerFileId)
                .ToListAsync())
            .ToHashSet();

        foreach (TLine line in lines)
        {
            if (line is not IMotorBikeSaleLine bike || (bike.MotorBikeUnitId ?? 0) <= 0)
            {
                continue;
            }

            var unit = units.FirstOrDefault(x => x.MotorBikeUnitId == bike.MotorBikeUnitId);

            var profile = profiles.FirstOrDefault(x => x.MotorBikeUnitId == bike.MotorBikeUnitId);

            var file =
                files.FirstOrDefault(x => string.Equals(x.ChassisNo, bike.ChassisNo, StringComparison.OrdinalIgnoreCase));

            // Registration Management off for this company
            // (2026-11-20) : a profile or file that has moved on no
            // longer holds the bike back (it is cancelled with the
            // return). Fees stay a stop : they are money with
            // vouchers of their own.
            bool registrationOn =
                AppCore.Application.Platform.Tenancy.ModuleSwitch.IsOn(AppCore.Application.Platform.Tenancy.ModuleKeys.Registration);

            // Its registration and its customer file keep the bike
            // out of the REGULAR stock only (owner 2026-11-27) : a
            // used bike is taken back to the Used Bikes stock
            // whatever became of them
            string regular =
                _companyRegisteredUnits.Contains(bike.MotorBikeUnitId!.Value)
                    ? $"Chassis {bike.ChassisNo} is registered in the name of the company : it can only be taken back to the Used Bikes stock."
                    : profile != null && registrationOn
                        ? $"Registration Profile {profile.ProfileNo} has its registration fees paid ({profile.Status})."
                        : file != null && registrationOn && file.TransferCount > 0
                            ? $"Customer File {file.CustomerFileNo} was name-transferred."
                            : file != null && registrationOn && file.Status != "Open"
                                ? $"Customer File {file.CustomerFileNo} is {file.Status}."
                                : file != null && withFees.Contains(file.CustomerFileId)
                                    ? (registrationOn
                                        ? $"Customer File {file.CustomerFileNo} has fees : cancel them on Customer Files first."
                                        : $"Customer File {file.CustomerFileNo} has fees collected, and Registration Management is switched off for this company : ask AppCore to switch it on, cancel the fees on Customer Files, then try again.")
                                    : string.Empty;

            if (regular.Length > 0)
            {
                _regularOnlyBlocks[line.SalesInvoiceLineId] = regular;
            }

            string reason =
                unit != null && unit.Status != UnitSold && line.ReturnedQuantity < line.Quantity
                    ? $"Chassis {bike.ChassisNo} is {unit.Status}, not Sold."
                    : string.Empty;

            if (reason.Length > 0)
            {
                blocked[line.SalesInvoiceLineId] = reason;
            }
        }

        return blocked;
    }

    private async Task<THeader> InvoiceByPublicIdAsync(Guid publicId)
    {
        THeader? invoice =
            await _context.Set<THeader>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted);

        if (invoice == null || invoice.PageType != Page.PageType)
        {
            throw new KeyNotFoundException("Sales invoice not found (search it again).");
        }

        return invoice;
    }

    private async Task<SalesReturns> ReturnRowAsync(Guid publicId, bool forUpdate)
    {
        string type = Page.PageType;

        SalesReturns? row =
            await _context.Set<SalesReturns>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted && x.ProductType == type);

        if (row == null)
        {
            throw new KeyNotFoundException("Sales return not found (refresh the page).");
        }

        if (!forUpdate)
        {
            return row;
        }

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT 1 FROM \"SalesReturns\" WHERE \"SalesReturnId\" = {0} FOR UPDATE",
            row.SalesReturnId);

        return await _context.Set<SalesReturns>().FirstAsync(x => x.SalesReturnId == row.SalesReturnId);
    }

    private static void RequireReturnStatus(SalesReturns row, string action, params string[] statuses)
    {
        if (!statuses.Contains(row.Status))
        {
            throw new InvalidOperationException(
                $"Sales return {row.ReturnNo} is {row.Status}; only a {string.Join(" or ", statuses)} return can be {action}.");
        }
    }

    private static string ItemsTextOf(IEnumerable<SalesReturnLines> lines)
    {
        List<SalesReturnLines> list = lines.OrderBy(x => x.LineNo).ToList();

        string text =
            string.Join(
                ", ",
                list.Take(2).Select(x => x.ChassisNo.Length > 0 ? $"{x.ProductName} ({x.ChassisNo})" : $"{x.ProductName} x {Qty(x.Quantity)}"));

        return list.Count > 2 ? $"{text} (+{list.Count - 2} more)" : text;
    }


    //===========================================================
    // Switches + the login branch (page header)
    //===========================================================

    public async Task<SalesReturnSwitchesDto> GetReturnSwitchesAsync(long? branchId)
    {
        (bool post, int? days) = await ReturnSwitchesAsync();

        string branch =
            branchId.HasValue && branchId.Value > 0
                ? await _context.Set<BranchesEntity>()
                      .AsNoTracking()
                      .Where(x => x.BranchId == branchId.Value)
                      .Select(x => x.BranchName)
                      .FirstOrDefaultAsync() ?? string.Empty
                : string.Empty;

        return new SalesReturnSwitchesDto
        {
            PostOnApproval = post,
            ReturnWindowDays = days,
            PostOnApprovalCode = ReturnSwitch(0),
            ReturnWindowCode = ReturnSwitch(1),
            BranchId = branchId ?? 0,
            BranchName = branch,
            Today = DateText(BusinessToday())
        };
    }


    //===========================================================
    // Find the invoice : posted invoices of the page (the login
    // branch) with something left to return. Search : invoice no,
    // customer name / code / phone, MB chassis / engine no.
    //===========================================================

    public async Task<List<SalesReturnInvoiceItemDto>> FindReturnInvoicesAsync(string? search, long? branchId)
    {
        RequireWiredPage();

        string text = OneLine(search, 60).ToLowerInvariant();

        // Motor bikes : nothing is listed until something is searched
        // for (owner 2026-11-26 : the sold bikes of years are not
        // loaded). Spare Parts / Accessories : with no search the
        // latest invoices with something left to return are listed
        // (owner 2026-12-02)
        bool browse =
            text.Length < 2 && Page.PageType != "MB";

        if (text.Length < 2 && !browse)
        {
            return new List<SalesReturnInvoiceItemDto>();
        }

        IQueryable<THeader> query =
            _context.Set<THeader>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.PageType == Page.PageType && x.Status == StatusPosted);

        if (branchId.HasValue && branchId.Value > 0)
        {
            long branch = branchId.Value;

            query = query.Where(x => x.BranchId == branch);
        }

        if (!browse)
        {
            List<long> byChassis = new();

            if (Page.PageType == "MB" && text.Length >= 3)
            {
                byChassis =
                    await _context.Set<TLine>()
                        .AsNoTracking()
                        .Where(x => EF.Property<string>(x, "ChassisNo").ToLower().Contains(text)
                                    || EF.Property<string>(x, "EngineNo").ToLower().Contains(text))
                        .Select(x => x.SalesInvoiceId)
                        .Distinct()
                        .Take(ReturnSearchLimit)
                        .ToListAsync();
            }

            query =
                query.Where(x => x.InvoiceNo.ToLower().Contains(text)
                                 || x.CustomerName.ToLower().Contains(text)
                                 || x.CustomerCode.ToLower().Contains(text)
                                 || x.CustomerPhone.Contains(text)
                                 || byChassis.Contains(x.SalesInvoiceId));
        }

        List<THeader> invoices =
            await query
                .OrderByDescending(x => x.InvoiceDate)
                .ThenByDescending(x => x.SalesInvoiceId)
                .Take(ReturnSearchLimit)
                .ToListAsync();

        List<long> ids = invoices.Select(x => x.SalesInvoiceId).ToList();

        List<TLine> lines =
            await _context.Set<TLine>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.SalesInvoiceId))
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        string type = Page.PageType;

        var pending =
            await (
                    from line in _context.Set<SalesReturnLines>().AsNoTracking()
                    join head in _context.Set<SalesReturns>().AsNoTracking()
                        on line.SalesReturnId equals head.SalesReturnId
                    where head.ProductType == type
                          && ids.Contains(head.SalesInvoiceId)
                          && !head.IsDeleted
                          && (head.Status == StatusDraft || head.Status == StatusApproved)
                    group line by head.SalesInvoiceId
                    into g
                    select new { Id = g.Key, Qty = g.Sum(x => x.Quantity) })
                .ToDictionaryAsync(x => x.Id, x => x.Qty);

        int? days = (await ReturnSwitchesAsync()).WindowDays;

        List<SalesReturnInvoiceItemDto> result = new();

        foreach (THeader invoice in invoices)
        {
            List<TLine> mine = lines.Where(x => x.SalesInvoiceId == invoice.SalesInvoiceId).ToList();

            decimal sold = mine.Sum(x => x.Quantity);

            decimal returned = mine.Sum(x => x.ReturnedQuantity);

            decimal returnable = Math.Max(sold - returned - pending.GetValueOrDefault(invoice.SalesInvoiceId), 0m);

            if (returnable <= 0m)
            {
                continue;
            }

            string items =
                string.Join(
                    ", ",
                    mine.Take(2).Select(x => x is IMotorBikeSaleLine b && b.ChassisNo.Length > 0 ? $"{x.ProductName} ({b.ChassisNo})" : $"{x.ProductName} x {Qty(x.Quantity)}"));

            if (mine.Count > 2)
            {
                items += $" (+{mine.Count - 2} more)";
            }

            int age = AgeOf(invoice.InvoiceDate);

            result.Add(
                new SalesReturnInvoiceItemDto
                {
                    SalesInvoiceId = invoice.SalesInvoiceId,
                    PublicId = invoice.PublicId,
                    InvoiceNo = invoice.InvoiceNo,
                    InvoiceDate = DateText(invoice.InvoiceDate),
                    CustomerCode = invoice.CustomerCode,
                    CustomerName = invoice.CustomerName,
                    CustomerPhone = invoice.CustomerPhone,
                    ItemsText = items,
                    InvoiceTotal = invoice.InvoiceTotal,
                    SoldQuantity = sold,
                    ReturnedQuantity = returned,
                    ReturnableQuantity = returnable,
                    AgeDays = age,
                    OutsideWindow = WindowIssue(invoice, days).Length > 0
                });

            if (result.Count >= (browse ? ReturnBrowseLimit : ReturnFindLimit))
            {
                break;
            }
        }

        return result;
    }


    //===========================================================
    // One invoice with what can still be returned
    //===========================================================

    public async Task<SalesReturnInvoiceDto> GetReturnInvoiceAsync(Guid invoicePublicId, Guid? exceptReturnPublicId)
    {
        RequireWiredPage();

        THeader invoice = await InvoiceByPublicIdAsync(invoicePublicId);

        long except = 0;

        if (exceptReturnPublicId.HasValue && exceptReturnPublicId.Value != Guid.Empty)
        {
            var mine =
                await _context.Set<SalesReturns>()
                    .AsNoTracking()
                    .Where(x => x.PublicId == exceptReturnPublicId.Value)
                    .Select(x => new { x.SalesReturnId, x.Status, x.InvoiceSnapshot })
                    .FirstOrDefaultAsync();

            except = mine?.SalesReturnId ?? 0;

            // A posted return : the figures kept when it was posted
            if (mine != null && mine.Status == StatusPosted && !string.IsNullOrWhiteSpace(mine.InvoiceSnapshot))
            {
                SalesReturnInvoiceDto? kept = null;

                try
                {
                    kept = System.Text.Json.JsonSerializer.Deserialize<SalesReturnInvoiceDto>(mine.InvoiceSnapshot);
                }
                catch (System.Text.Json.JsonException)
                {
                    kept = null;
                }

                if (kept != null)
                {
                    kept.FromSnapshot = true;

                    return kept;
                }
            }
        }

        List<TLine> lines =
            await _context.Set<TLine>()
                .AsNoTracking()
                .Where(x => x.SalesInvoiceId == invoice.SalesInvoiceId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        // Snapshot backfill : the quantities before the posted return
        // (and the returns posted after it) came back
        BeforeReturnState? before = _beforeReturn;

        if (before != null)
        {
            foreach (TLine line in lines)
            {
                line.ReturnedQuantity =
                    Math.Max(0m, line.ReturnedQuantity - before.Taken.GetValueOrDefault(line.SalesInvoiceLineId));
            }
        }

        Dictionary<long, decimal> pending =
            before != null
                ? new Dictionary<long, decimal>()
                : await PendingReturnsAsync(invoice.SalesInvoiceId, except);

        Dictionary<long, string> blocks = await BikeBlocksAsync(invoice, lines);

        int? days = (await ReturnSwitchesAsync()).WindowDays;

        string branch =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .Where(x => x.BranchId == invoice.BranchId)
                .Select(x => x.BranchName)
                .FirstOrDefaultAsync() ?? string.Empty;

        // MB (owner 2026-11-27) : the return window closes the
        // REGULAR stock only; a used bike is taken back whenever
        bool usedStockOpen = Page.PageType == "MB";

        string windowIssue =
            invoice.Status == StatusPosted ? WindowIssue(invoice, days) : string.Empty;

        string blocked =
            invoice.Status != StatusPosted
                ? $"Sales invoice {invoice.InvoiceNo} is {invoice.Status}; only a posted invoice can be returned."
                : usedStockOpen ? string.Empty : windowIssue;

        // In-House EMI : the agreement of the invoice
        var agreement =
            await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreements>()
                .AsNoTracking()
                .Where(x => x.InvoicePageType == invoice.PageType && x.InvoiceId == invoice.SalesInvoiceId)
                .OrderByDescending(x => x.EmiAgreementId)
                .Select(x => new
                {
                    x.EmiAgreementId, x.AgreementNo, x.Status, x.FinancedAmount, x.InstalmentAmount,
                    x.InterestTotal, x.PrincipalPaid, x.InterestPaid, x.PenaltyPaid, x.CancelReason
                })
                .FirstOrDefaultAsync();

        // Snapshot backfill : the agreement this return cancelled was
        // running when it was posted (its unpaid instalments were
        // cancelled with it; what was collected did not change)
        bool reopened =
            before != null
            && agreement != null
            && agreement.Status == "Cancelled"
            && string.Equals(
                (agreement.CancelReason ?? string.Empty).Trim(),
                $"Bike returned : sales return {before.ReturnNo}.",
                StringComparison.OrdinalIgnoreCase);

        if (before != null)
        {
            before.AgreementReopened = reopened;
        }

        string agreementStatus = reopened ? "Active" : agreement?.Status ?? string.Empty;

        int instalmentsPaid = 0;
        int instalmentsLeft = 0;

        if (agreement != null)
        {
            List<string> states =
                await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreementInstalments>()
                    .AsNoTracking()
                    .Where(x => x.EmiAgreementId == agreement.EmiAgreementId)
                    .Select(x => x.Status)
                    .ToListAsync();

            instalmentsPaid = states.Count(x => x == "Paid");

            instalmentsLeft = states.Count(x => x != "Paid" && x != "Rescheduled" && (reopened || x != "Cancelled"));
        }

        (decimal overdueInterest, decimal overduePenalty) =
            reopened
                ? await OverdueBeforeReturnAsync(agreement!.EmiAgreementId, before!.ReturnDate)
                : await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.OverdueChargesAsync(
                    _context, invoice.PageType, invoice.SalesInvoiceId, before?.ReturnDate ?? BusinessToday());

        // Outstanding : a running In-House EMI agreement decides it
        // (owner 2026-11-27 : the principal still due - the interest
        // and the penalty collected do not pay off the bike), worked
        // out here so an invoice collected before that rule shows it
        // too. Paid so far = the rest of the total (the booking
        // advance and the payment on the invoice with it)
        decimal shownDue =
            agreement != null && agreementStatus == "Active"
                ? Math.Max(0m, agreement.FinancedAmount - agreement.PrincipalPaid)
                : invoice.DueAmount;

        // (the principal collected on the installments so far)
        decimal paidOnEmi =
            agreement != null && agreementStatus == "Active" ? agreement.PrincipalPaid : 0m;

        return new SalesReturnInvoiceDto
        {
            Gifts = before != null ? new List<SalesReturnGiftDto>() : await ReturnGiftsAsync(invoice.SalesInvoiceId),
            GrossAmount = invoice.GrossAmount,
            DiscountAmount = invoice.CampaignDiscount + invoice.MembershipDiscount + invoice.SpecialDiscount + invoice.FractionalDiscount,
            RegistrationAmount = lines.Sum(x => RegistrationShareOf(invoice, x, true).Refund),
            EmiType = invoice.EmiType,
            EmiAccountName = invoice.EmiAccountName,
            EmiPlanCode = invoice.EmiPlanCode,
            EmiMonths = invoice.EmiMonths,
            AgreementNo = agreement?.AgreementNo ?? string.Empty,
            AgreementStatus = agreementStatus,
            FinancedAmount = agreement?.FinancedAmount ?? 0m,
            InstalmentAmount = agreement?.InstalmentAmount ?? 0m,
            InstalmentsPaid = instalmentsPaid,
            InstalmentsLeft = instalmentsLeft,
            TakeBack = usedStockOpen,
            ResaleBranches = usedStockOpen ? await ResaleBranchesAsync() : new List<SalesReturnResaleBranchDto>(),
            CompanyRegistered = lines.Any(x => x is IMotorBikeSaleLine taken && IsTakeBackUnit(taken.MotorBikeUnitId)),
            BlockedRegular = usedStockOpen ? windowIssue : string.Empty,
            TakeBackDue =
                agreement == null || agreementStatus != "Active"
                    ? 0m
                    : Math.Max(0m, agreement.FinancedAmount - agreement.PrincipalPaid) + overdueInterest + overduePenalty,
            TakeBackInterest = overdueInterest,
            TakeBackPenalty = overduePenalty,
            EmiCollected = agreement == null ? 0m : agreement.PrincipalPaid + agreement.InterestPaid + agreement.PenaltyPaid,
            EmiPrincipalPaid = agreement?.PrincipalPaid ?? 0m,
            EmiInterestPaid = agreement?.InterestPaid ?? 0m,
            EmiPenaltyPaid = agreement?.PenaltyPaid ?? 0m,
            EmiBalance =
                agreement == null || agreementStatus != "Active"
                    ? 0m
                    : Math.Max(0m, agreement.FinancedAmount + agreement.InterestTotal - agreement.PrincipalPaid - agreement.InterestPaid),
            SalesInvoiceId = invoice.SalesInvoiceId,
            PublicId = invoice.PublicId,
            InvoiceNo = invoice.InvoiceNo,
            InvoiceDate = DateText(invoice.InvoiceDate),
            BranchId = invoice.BranchId,
            BranchName = branch,
            WarehouseName = invoice.WarehouseName,
            CustomerId = invoice.CustomerId,
            CustomerCode = invoice.CustomerCode,
            CustomerName = invoice.CustomerName,
            CustomerPhone = invoice.CustomerPhone,
            CustomerAddress = invoice.CustomerAddress,
            SalesPersonName = invoice.SalesPersonName,
            PaymentTerm = invoice.PaymentTerm,
            InvoiceTotal = invoice.InvoiceTotal,
            // (with the booking advance taken as paid on the invoice :
            // Total = Paid + Booking Advance + Due)
            PaidAmount = invoice.InvoiceTotal - shownDue,
            DueAmount = shownDue,
            BookingAdvance = invoice.BookingAdvance,
            PaidOnEmi = paidOnEmi,
            ExchangeAmount = invoice.ExchangeAmount,
            ExchangePurchaseNo = invoice.ExchangePurchaseNo ?? string.Empty,
            PaidOnInvoice = Math.Max(0m, invoice.InvoiceTotal - shownDue - invoice.BookingAdvance - invoice.ExchangeAmount - paidOnEmi),
            AgeDays = AgeOf(invoice.InvoiceDate),
            Blocked = blocked,
            Lines =
                lines
                    .Select
                    (
                        x =>
                        {
                            IMotorBikeSaleLine? bike = x as IMotorBikeSaleLine;

                            decimal waiting = pending.GetValueOrDefault(x.SalesInvoiceLineId);

                            return new SalesReturnInvoiceLineDto
                            {
                                SalesInvoiceLineId = x.SalesInvoiceLineId,
                                LineNo = x.LineNo,
                                ProductId = x.ProductId,
                                ProductCode = x.ProductCode,
                                PartNumber = x.PartNumber,
                                ProductName = x.ProductName,
                                Unit = x.Unit,
                                MotorBikeUnitId = bike?.MotorBikeUnitId,
                                ChassisNo = bike?.ChassisNo ?? string.Empty,
                                EngineNo = bike?.EngineNo ?? string.Empty,
                                ColorName = bike?.ColorName ?? string.Empty,
                                SoldQuantity = x.Quantity,
                                ReturnedQuantity = x.ReturnedQuantity,
                                PendingQuantity = waiting,
                                ReturnableQuantity = Math.Max(x.Quantity - x.ReturnedQuantity - waiting, 0m),
                                UnitPrice = x.UnitPrice,
                                GrossAmount = x.GrossAmount,
                                DiscountAmount = DiscountOf(x),
                                LineTotal = x.LineTotal,
                                NetPerUnit = x.Quantity > 0m ? decimal.Round(x.LineTotal / x.Quantity, 4) : 0m,
                                VatInside = x.VatInside,
                                RegistrationRefund = RegistrationShareOf(invoice, x).Refund,
                                Blocked = blocks.GetValueOrDefault(x.SalesInvoiceLineId, string.Empty),
                                BlockedRegular = _regularOnlyBlocks.GetValueOrDefault(x.SalesInvoiceLineId, string.Empty)
                            };
                        }
                    )
                    .ToList()
        };
    }


    //===========================================================
    // Snapshot backfill (owner 2026-11-27, option A) : the returns
    // posted before InvoiceSnapshot was added have no snapshot, so
    // their view cannot show the settlement (Company pays back /
    // Customer still owes). One time, AppCore Admin : the invoice
    // figures are worked out again as they stood before the return
    // was posted -
    //   - the quantities of this return (and of the returns posted
    //     after it) are put back on the invoice lines
    //   - the In-House EMI agreement this return cancelled
    //     (CancelReason "Bike returned : sales return <no>.") is
    //     read as running, its cancelled instalments as unpaid
    //   - the overdue interest and penalty as of the return date
    // The invoice amounts do not change on a return, the money
    // collected on the agreement does not change after it is
    // cancelled : nothing else to put back.
    // A return whose figures do not add up is listed, not filled.
    //===========================================================

    private sealed class BeforeReturnState
    {
        public string ReturnNo { get; init; } = string.Empty;

        public DateOnly ReturnDate { get; init; }

        // Invoice line id -> quantity to put back
        public Dictionary<long, decimal> Taken { get; init; } = new();

        public bool AgreementReopened { get; set; }
    }

    private BeforeReturnState? _beforeReturn;

    // The overdue charges of an agreement a return cancelled, as of
    // the return date (EmiAgreementWriter.OverdueChargesAsync, with
    // the instalments the return cancelled read as unpaid)
    private async Task<(decimal Interest, decimal Penalty)> OverdueBeforeReturnAsync
    (
        long emiAgreementId,
        DateOnly asOf
    )
    {
        var agreement =
            await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreements>()
                .AsNoTracking()
                .Where(x => x.EmiAgreementId == emiAgreementId)
                .Select(x => new { x.PenaltyType, x.PenaltyValue, x.GraceDays })
                .FirstOrDefaultAsync();

        if (agreement == null)
        {
            return (0m, 0m);
        }

        List<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreementInstalments> rows =
            await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreementInstalments>()
                .AsNoTracking()
                .Where(x => x.EmiAgreementId == emiAgreementId)
                .ToListAsync();

        decimal interest = 0m;

        decimal penalty = 0m;

        foreach (var row in rows)
        {
            if (row.Status == "Paid" || row.Status == "Rescheduled" || row.DueDate >= asOf)
            {
                continue;
            }

            decimal balance = Math.Max(0m, row.Amount - row.PrincipalPaid - row.InterestPaid);

            if (balance <= 0m)
            {
                continue;
            }

            interest += Math.Max(0m, row.Interest - row.InterestPaid);

            penalty +=
                Math.Max(
                    0m,
                    AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.Penalty(
                        agreement.PenaltyType, agreement.PenaltyValue, agreement.GraceDays, row.DueDate, asOf, balance)
                    - row.PenaltyPaid);
        }

        return (interest, penalty);
    }

    public async Task<SalesReturnSnapshotBackfillDto> BackfillReturnSnapshotsAsync(bool preview, long userId)
    {
        RequireWiredPage();

        string type = Page.PageType;

        DateTime now = DateTime.UtcNow;

        SalesReturnSnapshotBackfillDto result = new() { Preview = preview };

        List<SalesReturns> rows =
            await _context.Set<SalesReturns>()
                .Where(x => !x.IsDeleted
                            && x.ProductType == type
                            && x.Status == StatusPosted
                            && (x.InvoiceSnapshot == null || x.InvoiceSnapshot == ""))
                .OrderBy(x => x.PostedDate)
                .ThenBy(x => x.SalesReturnId)
                .ToListAsync();

        foreach (SalesReturns row in rows)
        {
            SalesReturnSnapshotBackfillItemDto item =
                new()
                {
                    ReturnNo = row.ReturnNo,
                    ReturnDate = DateText(row.ReturnDate),
                    SalesInvoiceNo = row.SalesInvoiceNo,
                    CustomerName = row.CustomerName,
                    IsTakeBack = row.IsTakeBack,
                    TakeBackValue = row.TakeBackValue,
                    ReturnTotal = row.ReturnTotal
                };

            result.Items.Add(item);

            var invoice =
                await _context.Set<THeader>()
                    .AsNoTracking()
                    .Where(x => x.SalesInvoiceId == row.SalesInvoiceId)
                    .Select(x => new { x.PublicId, x.InvoiceDate, x.PaymentTerm, x.EmiType })
                    .FirstOrDefaultAsync();

            if (invoice == null)
            {
                item.Result = "Skipped";
                item.Problem = "Its sales invoice was not found.";
                continue;
            }

            // This return and the returns of the invoice posted after it
            List<long> later =
                await _context.Set<SalesReturns>()
                    .AsNoTracking()
                    .Where(x => !x.IsDeleted
                                && x.SalesInvoiceId == row.SalesInvoiceId
                                && x.Status == StatusPosted
                                && (x.SalesReturnId == row.SalesReturnId
                                    || (x.PostedDate != null && row.PostedDate != null && x.PostedDate > row.PostedDate)))
                    .Select(x => x.SalesReturnId)
                    .ToListAsync();

            List<SalesReturnLines> rlines =
                await _context.Set<SalesReturnLines>()
                    .AsNoTracking()
                    .Where(x => later.Contains(x.SalesReturnId))
                    .ToListAsync();

            BeforeReturnState state =
                new()
                {
                    ReturnNo = row.ReturnNo,
                    ReturnDate = row.ReturnDate,
                    Taken =
                        rlines
                            .GroupBy(x => x.SalesInvoiceLineId)
                            .ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity))
                };

            SalesReturnInvoiceDto dto;

            _beforeReturn = state;

            try
            {
                dto = await GetReturnInvoiceAsync(invoice.PublicId, null);
            }
            catch (Exception ex)
            {
                item.Result = "Skipped";
                item.Problem = Limit(ex.GetBaseException().Message, 300);
                continue;
            }
            finally
            {
                _beforeReturn = null;
            }

            item.AgreementNo = dto.AgreementNo;
            item.AgreementStatus = dto.AgreementStatus;
            item.Outstanding = dto.DueAmount;
            item.TakeBackDue = dto.TakeBackDue;
            item.EmiBalance = dto.EmiBalance;

            // Checks : the figures must add up before they are kept
            bool inHouse =
                string.Equals(invoice.PaymentTerm, "EMI", StringComparison.OrdinalIgnoreCase)
                && string.Equals(invoice.EmiType, AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.TypeInHouse, StringComparison.OrdinalIgnoreCase);

            string problem = string.Empty;

            if (inHouse && dto.AgreementNo.Length > 0 && dto.AgreementStatus == "Cancelled")
            {
                problem = $"Agreement {dto.AgreementNo} was cancelled by something else, not by this return.";
            }
            else if (row.IsTakeBack && inHouse && dto.AgreementNo.Length > 0 && !state.AgreementReopened && dto.AgreementStatus == "Active")
            {
                problem = $"Agreement {dto.AgreementNo} is still running : the return did not cancel it.";
            }
            else
            {
                foreach (SalesReturnLines rline in rlines.Where(x => x.SalesReturnId == row.SalesReturnId))
                {
                    SalesReturnInvoiceLineDto? line =
                        dto.Lines.FirstOrDefault(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId);

                    if (line == null || line.SoldQuantity - line.ReturnedQuantity < rline.Quantity)
                    {
                        problem = $"{rline.ProductName} : the quantities of the invoice do not add up.";
                        break;
                    }
                }
            }

            if (problem.Length > 0)
            {
                item.Result = "Skipped";
                item.Problem = problem;
                continue;
            }

            // As it stood on the return date (nothing blocked it then :
            // it was posted)
            dto.Blocked = string.Empty;
            dto.BlockedRegular = string.Empty;
            dto.AgeDays = Math.Max(row.ReturnDate.DayNumber - invoice.InvoiceDate.DayNumber, 0);
            dto.FromSnapshot = false;

            foreach (SalesReturnInvoiceLineDto line in dto.Lines)
            {
                line.Blocked = string.Empty;
                line.BlockedRegular = string.Empty;
                line.PendingQuantity = 0m;
                line.ReturnableQuantity = Math.Max(line.SoldQuantity - line.ReturnedQuantity, 0m);
            }

            item.Result = preview ? "Ready" : "Filled";

            if (!preview)
            {
                row.InvoiceSnapshot = JsonSerializer.Serialize(dto);

                AddReturnHistory(
                    row, "Update", "Invoice Snapshot Filled",
                    $"{row.ReturnNo} : the invoice figures before the posting were worked out again and kept for its view (outstanding {dto.DueAmount:#,0.00}, take-back due {dto.TakeBackDue:#,0.00}).",
                    userId, now);
            }
        }

        if (!preview)
        {
            await _context.SaveChangesAsync();
        }

        result.Total = result.Items.Count;
        result.Ready = result.Items.Count(x => x.Result is "Ready" or "Filled");
        result.Skipped = result.Items.Count(x => x.Result == "Skipped");

        return result;
    }


    //===========================================================
    // List and one return
    //===========================================================

    public async Task<List<SalesReturnListItemDto>> GetReturnsAsync()
    {
        string type = Page.PageType;

        List<SalesReturns> rows =
            await _context.Set<SalesReturns>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.ProductType == type)
                .OrderByDescending(x => x.ReturnDate)
                .ThenByDescending(x => x.SalesReturnId)
                .ToListAsync();

        List<long> ids = rows.Select(x => x.SalesReturnId).ToList();

        Dictionary<long, List<SalesReturnLines>> lines =
            (await _context.Set<SalesReturnLines>()
                .AsNoTracking()
                .Where(x => ids.Contains(x.SalesReturnId))
                .ToListAsync())
            .GroupBy(x => x.SalesReturnId)
            .ToDictionary(g => g.Key, g => g.ToList());

        List<long> branchIds = rows.Select(x => x.BranchId).Distinct().ToList();

        Dictionary<long, string> branches =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .Where(x => branchIds.Contains(x.BranchId))
                .ToDictionaryAsync(x => x.BranchId, x => x.BranchName);

        return rows
            .Select
            (
                x =>
                    new SalesReturnListItemDto
                    {
                        SalesReturnId = x.SalesReturnId,
                        PublicId = x.PublicId,
                        ReturnNo = x.ReturnNo,
                        ReturnDate = DateText(x.ReturnDate),
                        BranchId = x.BranchId,
                        BranchName = branches.GetValueOrDefault(x.BranchId, string.Empty),
                        SalesInvoiceNo = x.SalesInvoiceNo,
                        SalesInvoiceDate = DateText(x.SalesInvoiceDate),
                        CustomerName = x.CustomerName,
                        CustomerPhone = x.CustomerPhone,
                        ItemsText = ItemsTextOf(lines.GetValueOrDefault(x.SalesReturnId) ?? new List<SalesReturnLines>()),
                        TotalQuantity = x.TotalQuantity,
                        ReturnTotal = x.ReturnTotal,
                        DeductionAmount = x.DeductionAmount,
                        Reason = x.Reason,
                        Status = x.Status
                    }
            )
            .ToList();
    }

    //===========================================================
    // MB (owner 2026-12-01) : the accessories given with the bikes
    // of the invoice (not the cancelled ones). The return page
    // ticks the ones the customer brings back
    //===========================================================

    private async Task<List<SalesReturnGiftDto>> ReturnGiftsAsync(long invoiceId)
    {
        if (Page.PageType != "MB")
        {
            return new List<SalesReturnGiftDto>();
        }

        List<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.BikeGiftIssues> rows =
            await _context.Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.BikeGiftIssues>()
                .AsNoTracking()
                .Where(x => x.SalesInvoiceId == invoiceId && x.Status != AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.StatusCancelled)
                .OrderBy(x => x.BikeGiftIssueId)
                .ToListAsync();

        return
            rows
                .Select
                (
                    x =>
                        new SalesReturnGiftDto
                        {
                            BikeGiftIssueId = x.BikeGiftIssueId,
                            SalesInvoiceLineId = x.SalesInvoiceLineId,
                            ProductCode = x.ProductCode,
                            AccessoryName = x.ProductName,
                            SchemeKind = x.SchemeKind,
                            Quantity = x.Quantity,
                            CostAmount = x.CostAmount,
                            State =
                                x.Status == AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.StatusPending
                                    ? "Pending"
                                    : x.GivenQuantity >= x.Quantity ? "Given" : "NotGiven",
                            GivenDate = x.GivenDate.HasValue ? DateText(x.GivenDate.Value) : string.Empty
                        }
                )
                .ToList();
    }

    // The ticked accessories of a save, kept on the return : only
    // the given gifts of the bikes that are on this return
    private async Task<string> ReturnedGiftIdsAsync
    (
        THeader invoice,
        List<SalesReturnLines> lines,
        SaveSalesReturnDto dto
    )
    {
        List<long> asked =
            (dto.ReturnedGiftIds ?? new List<long>()).Where(x => x > 0).Distinct().ToList();

        if (Page.PageType != "MB" || asked.Count == 0)
        {
            return string.Empty;
        }

        List<long> lineIds =
            lines.Select(x => x.SalesInvoiceLineId).ToList();

        List<long> real =
            await _context.Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.BikeGiftIssues>()
                .AsNoTracking()
                .Where(x => x.SalesInvoiceId == invoice.SalesInvoiceId
                            && asked.Contains(x.BikeGiftIssueId)
                            && lineIds.Contains(x.SalesInvoiceLineId)
                            && x.Status == AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.StatusIssued
                            && x.GivenQuantity >= x.Quantity)
                .OrderBy(x => x.BikeGiftIssueId)
                .Select(x => x.BikeGiftIssueId)
                .ToListAsync();

        return string.Join(",", real);
    }

    // Posting : the accessories back in stock, their gift rows
    // cancelled; the journal lines of their cost (one group)
    private async Task<List<VoucherPostingLine>> ReturnGiftLinesAsync
    (
        SalesReturns row,
        THeader invoice,
        List<SalesReturnLines> rlines,
        int groupNo,
        DateOnly today,
        long userId,
        DateTime now
    )
    {
        if (Page.PageType != "MB")
        {
            return new List<VoucherPostingLine>();
        }

        return
            await AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.ReturnForLinesAsync(
                _context,
                invoice,
                rlines.Select(x => x.SalesInvoiceLineId).Distinct().ToList(),
                AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.GiftIds(row.ReturnedGiftIds),
                row.ReturnNo,
                groupNo,
                today,
                userId,
                now);
    }


    public async Task<SalesReturnDto?> GetReturnAsync(Guid publicId)
    {
        string type = Page.PageType;

        SalesReturns? x =
            await _context.Set<SalesReturns>()
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.PublicId == publicId && !r.IsDeleted && r.ProductType == type);

        if (x == null)
        {
            return null;
        }

        List<SalesReturnLines> lines =
            await _context.Set<SalesReturnLines>()
                .AsNoTracking()
                .Where(l => l.SalesReturnId == x.SalesReturnId)
                .OrderBy(l => l.LineNo)
                .ToListAsync();

        var invoice =
            await _context.Set<THeader>()
                .AsNoTracking()
                .Where(i => i.SalesInvoiceId == x.SalesInvoiceId)
                .Select(i => new { i.PublicId, i.CustomerAddress, i.WarehouseName })
                .FirstOrDefaultAsync();

        string branch =
            await _context.Set<BranchesEntity>()
                .AsNoTracking()
                .Where(b => b.BranchId == x.BranchId)
                .Select(b => b.BranchName)
                .FirstOrDefaultAsync() ?? string.Empty;

        List<long> userIds =
            new[] { (long?)x.CreatedBy, x.ApprovedBy, x.PostedBy }
                .Where(u => u.HasValue)
                .Select(u => u!.Value)
                .Distinct()
                .ToList();

        Dictionary<long, string> users =
            (await _context.Set<UserProfileEntity>()
                .AsNoTracking()
                .Where(u => userIds.Contains(u.UserProfileId))
                .Select(u => new { u.UserProfileId, u.DisplayName, u.FullName, u.UserName })
                .ToListAsync())
            .ToDictionary(
                u => u.UserProfileId,
                u => !string.IsNullOrWhiteSpace(u.DisplayName)
                    ? u.DisplayName!
                    : !string.IsNullOrWhiteSpace(u.FullName)
                        ? u.FullName!
                        : u.UserName ?? string.Empty);

        // MB : the accessories that come back with the bike (their
        // gift rows are Cancelled once the return is posted, so read
        // by id)
        List<long> giftIds =
            AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.GiftIds(x.ReturnedGiftIds).OrderBy(g => g).ToList();

        List<SalesReturnGiftDto> gifts =
            giftIds.Count == 0
                ? new List<SalesReturnGiftDto>()
                : (await _context.Set<AppCore.Domain.Entities.SalesOperations.MotorBikeSales.BikeGiftIssues>()
                    .AsNoTracking()
                    .Where(g => giftIds.Contains(g.BikeGiftIssueId))
                    .OrderBy(g => g.BikeGiftIssueId)
                    .ToListAsync())
                .Select
                (
                    g =>
                        new SalesReturnGiftDto
                        {
                            BikeGiftIssueId = g.BikeGiftIssueId,
                            SalesInvoiceLineId = g.SalesInvoiceLineId,
                            ProductCode = g.ProductCode,
                            AccessoryName = g.ProductName,
                            SchemeKind = g.SchemeKind,
                            Quantity = g.Quantity,
                            CostAmount = g.CostAmount,
                            State = "Given",
                            GivenDate = g.GivenDate.HasValue ? DateText(g.GivenDate.Value) : string.Empty
                        }
                )
                .ToList();

        return new SalesReturnDto
        {
            ReturnedGifts = gifts,
            SalesReturnId = x.SalesReturnId,
            PublicId = x.PublicId,
            ProductType = x.ProductType,
            ReturnNo = x.ReturnNo,
            ReturnDate = DateText(x.ReturnDate),
            BranchId = x.BranchId,
            BranchName = branch,
            WarehouseName = invoice?.WarehouseName ?? string.Empty,
            SalesInvoiceId = x.SalesInvoiceId,
            InvoicePublicId = invoice?.PublicId ?? Guid.Empty,
            SalesInvoiceNo = x.SalesInvoiceNo,
            SalesInvoiceDate = DateText(x.SalesInvoiceDate),
            CustomerId = x.CustomerId,
            CustomerCode = x.CustomerCode,
            CustomerName = x.CustomerName,
            CustomerPhone = x.CustomerPhone,
            CustomerAddress = invoice?.CustomerAddress ?? string.Empty,
            Reason = x.Reason,
            Narration = x.Narration,
            TotalQuantity = x.TotalQuantity,
            GrossAmount = x.GrossAmount,
            DiscountAmount = x.DiscountAmount,
            ItemsAmount = x.ItemsAmount,
            RegistrationRefund = x.RegistrationRefund,
            ReturnTotal = x.ReturnTotal,
            DeductionAmount = x.DeductionAmount,
            DeductionReason = x.DeductionReason,
            IsTakeBack = x.IsTakeBack,
            TakeBackValue = x.TakeBackValue,
            ResaleBranchId = x.ResaleBranchId,
            ResaleBranchName = x.ResaleBranchName,
            TotalVatInside = x.TotalVatInside,
            TotalBaseVat = x.TotalBaseVat,
            CostAmount = x.CostAmount,
            Status = x.Status,
            VoucherNo = x.VoucherNo,
            CancelReason = x.CancelReason,
            CreatedByName = users.GetValueOrDefault(x.CreatedBy, string.Empty),
            CreatedDate = x.CreatedDate,
            ApprovedByName = x.ApprovedBy.HasValue ? users.GetValueOrDefault(x.ApprovedBy.Value, string.Empty) : string.Empty,
            PostedByName = x.PostedBy.HasValue ? users.GetValueOrDefault(x.PostedBy.Value, string.Empty) : string.Empty,
            PostedDate = x.PostedDate,
            ReturnedGiftIds = AppCore.Infrastructure.Platform.Sales.BikeGiftWriter.GiftIds(x.ReturnedGiftIds).OrderBy(g => g).ToList(),
            Lines =
                lines
                    .Select
                    (
                        l =>
                            new SalesReturnLineDto
                            {
                                SalesReturnLineId = l.SalesReturnLineId,
                                LineNo = l.LineNo,
                                SalesInvoiceLineId = l.SalesInvoiceLineId,
                                InvoiceLineNo = l.InvoiceLineNo,
                                ProductId = l.ProductId,
                                ProductCode = l.ProductCode,
                                PartNumber = l.PartNumber,
                                ProductName = l.ProductName,
                                Unit = l.Unit,
                                MotorBikeUnitId = l.MotorBikeUnitId,
                                ChassisNo = l.ChassisNo,
                                EngineNo = l.EngineNo,
                                ColorName = l.ColorName,
                                SoldQuantity = l.SoldQuantity,
                                Quantity = l.Quantity,
                                UnitPrice = l.UnitPrice,
                                GrossAmount = l.GrossAmount,
                                DiscountAmount = l.CampaignMembershipAmount + l.SpecialAmount + l.FractionalShare,
                                LineTotal = l.LineTotal,
                                VatRate = l.VatRate,
                                VatInside = l.VatInside,
                                BaseVat = l.BaseVat,
                                RegistrationRefund = l.RegistrationRefund,
                                CostAmount = l.CostAmount,
                                Reason = l.Reason
                            }
                    )
                    .ToList()
        };
    }


    //===========================================================
    // Lines of a return from the body : checked against the
    // invoice (quantity left, MB whole chassis, blocks) and given
    // the invoice line's figures for the quantity
    //===========================================================

    private void FillReturnLine
    (
        SalesReturnLines target,
        THeader invoice,
        TLine source,
        decimal qty
    )
    {
        decimal sold = source.Quantity;

        decimal before = source.ReturnedQuantity;

        IMotorBikeSaleLine? bike = source as IMotorBikeSaleLine;

        target.SalesInvoiceLineId = source.SalesInvoiceLineId;
        target.InvoiceLineNo = source.LineNo;
        target.ProductId = source.ProductId;
        target.ProductCode = Limit(source.ProductCode, 50);
        target.PartNumber = Limit(source.PartNumber, 100);
        target.ProductName = Limit(source.ProductName, 250);
        target.Unit = Limit(source.Unit, 30);
        target.MotorBikeUnitId = bike?.MotorBikeUnitId;
        target.ChassisNo = Limit(bike?.ChassisNo, 50);
        target.EngineNo = Limit(bike?.EngineNo, 50);
        target.ColorName = Limit(bike?.ColorName, 50);
        target.SoldQuantity = sold;
        target.Quantity = qty;
        target.UnitPrice = source.UnitPrice;
        target.GrossAmount = ShareOf(source.GrossAmount, sold, before, qty);
        target.DiscountSource = Limit(source.DiscountSource, 20);
        target.CampaignMembershipAmount = ShareOf(source.CampaignMembershipAmount, sold, before, qty);
        target.SpecialAmount = ShareOf(source.SpecialAmount, sold, before, qty);
        target.FractionalShare = ShareOf(source.FractionalShare, sold, before, qty);
        target.LineTotal = ShareOf(source.LineTotal, sold, before, qty);
        target.VatRate = source.VatRate;
        target.VatInside = ShareOf(source.VatInside, sold, before, qty);
        target.BaseVat = ShareOf(source.BaseVat, sold, before, qty);
        target.VatPayable = bike != null ? ShareOf(bike.VatPayable, sold, before, qty) : 0m;

        (decimal refund, decimal commission) = RegistrationShareOf(invoice, source);

        target.RegistrationRefund = refund;
        target.RegistrationCommission = commission;
    }

    //===========================================================
    // Take-back (owner 2026-11-26; UsedBikes_Engine.sql) : a bike
    // registered in the name of the company (In-House EMI) is not
    // put back in the regular stock. The take-back value is typed
    // on the return : the customer is credited that value (never
    // more than what he still owes), the bike goes to the Used
    // Bikes stock at that value, and the old sale stays a sale
    // (no sales / VAT / cost reversal, no registration refund).
    //===========================================================

    private const string UnitTakenBack =
        "TakenBack";

    // (BikeBlocksAsync fills the list)
    private bool IsTakeBackUnit(long? motorBikeUnitId) =>
        Page.PageType == "MB"
        && motorBikeUnitId.HasValue
        && _companyRegisteredUnits.Contains(motorBikeUnitId.Value);

    // What the customer still owes on the running agreement of the
    // invoice (principal; the interest not due yet is dropped with
    // the agreement). 0 = no running agreement
    private async Task<decimal> TakeBackDueAsync(THeader invoice)
    {
        var agreement =
            await _context.Set<AppCore.Domain.Entities.EmiManagement.InHouseEmi.EmiAgreements>()
                .AsNoTracking()
                .Where(x => x.InvoicePageType == invoice.PageType
                            && x.InvoiceId == invoice.SalesInvoiceId
                            && x.Status == "Active")
                .Select(x => new { x.FinancedAmount, x.PrincipalPaid })
                .FirstOrDefaultAsync();

        if (agreement == null)
        {
            return 0m;
        }

        // On top of the principal (owner 2026-11-27) : the interest
        // of the overdue instalments and their late penalty
        (decimal interest, decimal penalty) =
            await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.OverdueChargesAsync(
                _context, invoice.PageType, invoice.SalesInvoiceId, BusinessToday());

        return Math.Max(0m, agreement.FinancedAmount - agreement.PrincipalPaid) + interest + penalty;
    }

    // The take-back value is what the bike is worth now (its age,
    // condition, the market) - not what the customer owes (owner
    // 2026-11-27). Below what he owes : he still owes the rest.
    // Above it : the rest stays on his ledger in his favour, paid
    // back later by a normal payment. Only the price it was sold at
    // is a ceiling (a typing mistake).
    private Task CheckTakeBackAsync(SalesReturns row, THeader invoice, decimal value)
    {
        if (value <= 0m)
        {
            throw new InvalidOperationException(
                "Type the take-back value of the bike (what it is worth to the company now).");
        }

        if (value > row.ItemsAmount)
        {
            throw new InvalidOperationException(
                $"The take-back value ({value:N0}) cannot be more than the price of the bike ({row.ItemsAmount:N0}).");
        }

        return Task.CompletedTask;
    }

    //===========================================================
    // Take-back : the resale branch (owner 2026-11-27)
    //
    // A bike taken back never goes to the brand bike showroom : it
    // lands in the Used Bikes stock of a branch that runs the
    // Resale & Exchange business line today (the core business of
    // its wing, or an Extra Business grant).
    //===========================================================

    private async Task<List<SalesReturnResaleBranchDto>> ResaleBranchesAsync()
    {
        Dictionary<long, HashSet<string>> lines =
            await AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.ActiveLinesByBranchAsync(
                _context,
                AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.Today());

        List<long> ids =
            lines
                .Where(x => x.Value.Contains(AppCore.Infrastructure.Repositories.Settings.GeneralSettings.BusinessLineAccess.ResaleExchange))
                .Select(x => x.Key)
                .ToList();

        return await _context.Set<BranchesEntity>()
            .AsNoTracking()
            .Where(x => ids.Contains(x.BranchId) && x.IsActive && !x.IsDeleted)
            .OrderBy(x => x.BranchName)
            .Select(x => new SalesReturnResaleBranchDto { BranchId = x.BranchId, BranchName = x.BranchName })
            .ToListAsync();
    }

    // The branch chosen (0 = the only one), checked
    private async Task<(long BranchId, string BranchName)> ResaleBranchAsync(long chosen)
    {
        List<SalesReturnResaleBranchDto> branches = await ResaleBranchesAsync();

        if (branches.Count == 0)
        {
            throw new InvalidOperationException(
                "No branch runs the Resale & Exchange business today (Business Configuration) : the bike has no Used Bikes stock to go to. Set up a Resale & Exchange branch first.");
        }

        SalesReturnResaleBranchDto? branch =
            chosen > 0
                ? branches.FirstOrDefault(x => x.BranchId == chosen)
                : branches.Count == 1 ? branches[0] : null;

        if (branch == null)
        {
            throw new InvalidOperationException(
                chosen > 0
                    ? "The resale branch chosen does not run the Resale & Exchange business today (Business Configuration). Choose another."
                    : "Choose the Resale & Exchange branch the bike goes to.");
        }

        return (branch.BranchId, Limit(branch.BranchName, 200));
    }

    // The credit of the return : a take-back value (registered bike)
    // or the return total less the deduction (every other return)
    private async Task SetCreditAsync
    (
        SalesReturns row,
        THeader invoice,
        List<SalesReturnLines> lines,
        SaveSalesReturnDto dto
    )
    {
        // Owner 2026-11-27 : a motor bike that comes back is a used
        // bike - it goes to the Used Bikes stock at its take-back
        // value unless the switch Take Back to Regular Stock is on
        // (BuildReturnLinesAsync refused a bike that cannot go there)
        if (Page.PageType != "MB" || dto.ToRegularStock)
        {
            row.IsTakeBack = false;
            row.TakeBackValue = 0m;
            row.ResaleBranchId = 0;
            row.ResaleBranchName = string.Empty;

            SetDeduction(row, dto.DeductionAmount, dto.DeductionReason);

            return;
        }

        // The bike lands in a resale branch, never in the showroom
        (row.ResaleBranchId, row.ResaleBranchName) = await ResaleBranchAsync(dto.ResaleBranchId);

        // Whole taka (owner : no paisa)
        decimal value = Math.Round(dto.TakeBackValue, 0, MidpointRounding.AwayFromZero);

        await CheckTakeBackAsync(row, invoice, value);

        row.IsTakeBack = true;
        row.TakeBackValue = value;
        row.ReturnTotal = value;
        row.DeductionAmount = 0m;
        row.DeductionReason = string.Empty;
    }

    private async Task PostTakeBackAsync
    (
        SalesReturns row,
        THeader invoice,
        List<SalesReturnLines> rlines,
        List<TLine> lines,
        string receivable,
        DateOnly today,
        long userId,
        DateTime now,
        string verb
    )
    {
        decimal value = row.TakeBackValue;

        TotalReturn(row, rlines);

        // (before the agreement is cancelled : what he owes now)
        await CheckTakeBackAsync(row, invoice, value);

        string stockLedger = PostingLedgerCodes.Get(_context, PostingPurposes.UsedBikesStock);

        // The resale branch (checked again : it must still run the
        // line today). The stock is that branch's; the customer's
        // credit stays in the invoice's branch. Owner 2026-11-29 :
        // never many : many - each branch gets its own entry with its
        // Inter-Branch line (written here, so the posting engine has
        // nothing to add into one entry of two debits : two credits)
        (long resaleBranchId, string resaleBranchName) = await ResaleBranchAsync(row.ResaleBranchId);

        row.ResaleBranchId = resaleBranchId;
        row.ResaleBranchName = resaleBranchName;

        long? resaleWarehouseId =
            resaleBranchId == invoice.BranchId
                ? invoice.WarehouseId
                : await _context.Set<AppCore.Domain.Entities.Settings.GeneralSettings.Warehouses>()
                    .AsNoTracking()
                    .Where(x => x.BranchId == resaleBranchId && x.IsActive && !x.IsDeleted)
                    .OrderBy(x => x.WarehouseId)
                    .Select(x => (long?)x.WarehouseId)
                    .FirstOrDefaultAsync();

        // Before the agreement is cancelled (owner 2026-11-27) : the
        // interest of the overdue instalments and their late penalty
        // are the customer's to pay - charged to his ledger on this
        // voucher (the incomes a collection posts them to)
        (decimal dueInterest, decimal duePenalty) =
            await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.OverdueChargesAsync(
                _context, invoice.PageType, invoice.SalesInvoiceId, today);

        List<VoucherPostingLine> chargeLines = new();

        if (dueInterest + duePenalty > 0m)
        {
            string chargeNote =
                Limit($"Overdue EMI interest and late penalty of {invoice.CustomerName} when the bike was taken back (invoice {invoice.InvoiceNo})", 500);

            chargeLines.Add(
                new VoucherPostingLine
                {
                    GroupNo = 4,
                    LedgerCode = receivable,
                    Debit = dueInterest + duePenalty,
                    Credit = 0m,
                    Narration = chargeNote,
                    PartyType = PartyCustomer,
                    PartyCode = invoice.CustomerCode
                });

            if (dueInterest > 0m)
            {
                chargeLines.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = 4,
                        LedgerCode = PostingLedgerCodes.Get(_context, PostingPurposes.EmiInterestIncome),
                        Debit = 0m,
                        Credit = dueInterest,
                        Narration = Limit($"EMI interest of the overdue installments : {invoice.InvoiceNo}", 500),
                        PartyType = string.Empty,
                        PartyCode = string.Empty
                    });
            }

            if (duePenalty > 0m)
            {
                chargeLines.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = 4,
                        LedgerCode = PostingLedgerCodes.Get(_context, PostingPurposes.EmiPenaltyIncome),
                        Debit = 0m,
                        Credit = duePenalty,
                        Narration = Limit($"EMI late penalty of the overdue installments : {invoice.InvoiceNo}", 500),
                        PartyType = string.Empty,
                        PartyCode = string.Empty
                    });
            }
        }

        // In-House EMI : the running agreement is cancelled (only
        // when every item comes back)
        await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.ReturnForInvoiceAsync(
            _context,
            invoice,
            lines.All(l =>
                l.Quantity - l.ReturnedQuantity
                - rlines.Where(r => r.SalesInvoiceLineId == l.SalesInvoiceLineId).Sum(r => r.Quantity) <= 0m),
            row.ReturnNo,
            userId,
            now);

        string narration =
            Limit(WithTyped($"Bike taken back from {invoice.CustomerName} (invoice {invoice.InvoiceNo})", row.Reason), 500);

        // The value over the bikes of the return (by their price;
        // the last one takes what is left)
        decimal priceTotal = rlines.Sum(x => x.LineTotal);

        decimal given = 0m;

        for (int i = 0; i < rlines.Count; i++)
        {
            SalesReturnLines rline = rlines[i];

            TLine source = lines.First(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId);

            decimal share =
                i == rlines.Count - 1
                    ? value - given
                    : priceTotal > 0m
                        ? Money(value * rline.LineTotal / priceTotal)
                        : Money(value / rlines.Count);

            given += share;

            // (the bike's value in the Used Bikes stock)
            rline.CostAmount = share;
            rline.Restocked = "[]";

            source.ReturnedQuantity += rline.Quantity;
        }

        TotalReturn(row, rlines);

        row.ReturnTotal = value;
        row.DeductionAmount = 0m;
        row.DeductionReason = string.Empty;
        row.ReturnDate = today;

        await _context.SaveChangesAsync();

        // The registration money is no part of the return (owner
        // 2026-11-27). A registration that never started (Pending, in
        // the customer's name) is cancelled below : the money the
        // sale holds for it is a registration surplus now, like the
        // surplus of a completed registration
        List<long> returnedUnits =
            rlines.Where(x => x.MotorBikeUnitId.HasValue).Select(x => x.MotorBikeUnitId!.Value).ToList();

        HashSet<long> neverStarted =
            (await _context.Set<RegistrationProfilesEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted
                            && x.SalesInvoiceId == invoice.SalesInvoiceId
                            && x.Status == "Pending"
                            && !x.InCompanyName
                            && x.MotorBikeUnitId.HasValue
                            && returnedUnits.Contains(x.MotorBikeUnitId.Value))
                .Select(x => x.MotorBikeUnitId!.Value)
                .ToListAsync())
            .ToHashSet();

        decimal heldCollection = 0m;

        decimal heldCommission = 0m;

        foreach (SalesReturnLines rline in rlines.Where(x => x.MotorBikeUnitId.HasValue && neverStarted.Contains(x.MotorBikeUnitId!.Value)))
        {
            (decimal held, decimal commission) =
                RegistrationShareOf(invoice, lines.First(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId), true);

            heldCollection += held - commission;

            heldCommission += commission;
        }

        // (the commission sits in its own account only where the sale
        // posted it there - the same rule as a plain return)
        if (heldCommission != 0m && !await RegistrationCommissionAtSaleAsync(invoice.InvoiceNo))
        {
            heldCollection += heldCommission;

            heldCommission = 0m;
        }

        decimal surplus = heldCollection + heldCommission;

        List<VoucherPostingLine> surplusLines = new();

        if (surplus > 0m)
        {
            string surplusNote =
                Limit($"Registration not started when the bike was taken back (invoice {invoice.InvoiceNo}) : the money held for it is a registration surplus", 500);

            if (heldCollection != 0m)
            {
                surplusLines.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = 3,
                        LedgerCode = RegistrationOnInvoice.CollectionLedger(_context),
                        Debit = heldCollection,
                        Credit = 0m,
                        Narration = surplusNote,
                        PartyType = string.Empty,
                        PartyCode = string.Empty
                    });
            }

            if (heldCommission != 0m)
            {
                surplusLines.Add(
                    new VoucherPostingLine
                    {
                        GroupNo = 3,
                        LedgerCode = RegistrationOnInvoice.CommissionLedger(_context),
                        Debit = heldCommission,
                        Credit = 0m,
                        Narration = surplusNote,
                        PartyType = string.Empty,
                        PartyCode = string.Empty
                    });
            }

            surplusLines.Add(
                new VoucherPostingLine
                {
                    GroupNo = 3,
                    LedgerCode = PostingLedgerCodes.Get(_context, PostingPurposes.RegistrationSurplus),
                    Debit = 0m,
                    Credit = surplus,
                    Narration = surplusNote,
                    PartyType = string.Empty,
                    PartyCode = string.Empty
                });
        }

        // Entry 1 : the bike into the Used Bikes stock (resale branch).
        // Entry 2 : the customer credited (invoice's branch). Same
        // branch : one entry, stock to the customer
        bool otherBranch = resaleBranchId != invoice.BranchId;

        string stockNote =
            Limit($"Used bike taken into stock of {resaleBranchName} at the take-back value ({ItemsTextOf(rlines)})", 500);

        List<VoucherPostingLine> takeBackLines =
            new()
            {
                new()
                {
                    GroupNo = 1,
                    LedgerCode = stockLedger,
                    Debit = value,
                    Credit = 0m,
                    Narration = stockNote,
                    PartyType = string.Empty,
                    PartyCode = string.Empty,
                    BranchId = otherBranch ? resaleBranchId : null
                }
            };

        if (otherBranch)
        {
            string interLedger = PostingLedgerCodes.Get(_context, PostingPurposes.InterBranch);

            string invoiceBranchName =
                await _context.Set<BranchesEntity>()
                    .AsNoTracking()
                    .Where(x => x.BranchId == invoice.BranchId)
                    .Select(x => x.BranchName)
                    .FirstOrDefaultAsync() ?? string.Empty;

            takeBackLines.Add(
                new VoucherPostingLine
                {
                    GroupNo = 1,
                    LedgerCode = interLedger,
                    Debit = 0m,
                    Credit = value,
                    Narration = Limit($"Inter-branch with {invoiceBranchName}", 500),
                    PartyType = string.Empty,
                    PartyCode = string.Empty,
                    BranchId = resaleBranchId
                });

            takeBackLines.Add(
                new VoucherPostingLine
                {
                    GroupNo = 2,
                    LedgerCode = interLedger,
                    Debit = value,
                    Credit = 0m,
                    Narration = Limit($"Inter-branch with {resaleBranchName}", 500),
                    PartyType = string.Empty,
                    PartyCode = string.Empty
                });
        }

        takeBackLines.Add(
            new VoucherPostingLine
            {
                GroupNo = otherBranch ? 2 : 1,
                LedgerCode = receivable,
                Debit = 0m,
                Credit = value,
                Narration = narration,
                PartyType = PartyCustomer,
                PartyCode = invoice.CustomerCode
            });

        // The accessories that come back with the bike (owner
        // 2026-12-01) : into the showroom's stock (the invoice's
        // branch), a group of their own
        List<VoucherPostingLine> giftLines =
            await ReturnGiftLinesAsync(row, invoice, rlines, 6, today, userId, now);

        await _postingService.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = ReturnPrefix,
                VoucherId = row.SalesReturnId,
                VoucherNo = row.ReturnNo,
                VoucherDate = today,
                BranchId = invoice.BranchId,
                PartyType = PartyCustomer,
                PartyCode = invoice.CustomerCode,
                ReferenceNo = Limit(invoice.InvoiceNo, 50),
                Narration = narration,
                Lines =
                    takeBackLines
                    .Concat(surplusLines)
                    .Concat(chargeLines)
                    .Concat(giftLines)
                    .ToList()
            },
            userId);

        // The bikes into the Used Bikes stock; the customer file and
        // the delivery of each chassis cancelled (the registration in
        // the company's name stays)
        foreach (SalesReturnLines rline in rlines)
        {
            TLine source = lines.First(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId);

            if (source is not IMotorBikeSaleLine bike || (bike.MotorBikeUnitId ?? 0) <= 0)
            {
                continue;
            }

            long unitId = bike.MotorBikeUnitId!.Value;

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"MotorBikeUnits\" WHERE \"MotorBikeUnitId\" = {0} FOR UPDATE",
                unitId);

            MotorBikeUnitsEntity unit =
                await _context.Set<MotorBikeUnitsEntity>().FirstOrDefaultAsync(x => x.MotorBikeUnitId == unitId && !x.IsDeleted)
                ?? throw new InvalidOperationException($"Chassis {bike.ChassisNo} was not found.");

            if (unit.Status != UnitSold)
            {
                throw new InvalidOperationException($"Chassis {unit.ChassisNo} is {unit.Status}, not Sold : it cannot be returned.");
            }

            // Out of the regular stock for good; into the Resale &
            // Exchange Shop's own stock (table UsedBikes)
            unit.Status = UnitTakenBack;
            unit.ModifiedBy = userId;
            unit.ModifiedDate = now;

            _context.Set<AppCore.Domain.Entities.ResaleExchangeShop.UsedBikes>().Add(
                new AppCore.Domain.Entities.ResaleExchangeShop.UsedBikes
                {
                    MotorBikeUnitId = unit.MotorBikeUnitId,
                    ProductId = unit.ProductId,
                    ProductCode = Limit(unit.ProductCode, 40),
                    ProductName = Limit(unit.ProductName, 250),
                    ChassisNo = Limit(unit.ChassisNo, 50),
                    EngineNo = Limit(unit.EngineNo, 50),
                    ManufactureYear = unit.ManufactureYear,
                    BranchId = resaleBranchId,
                    WarehouseId = resaleWarehouseId,
                    Source = "TakeBack",
                    SourceNo = Limit(row.ReturnNo, 40),
                    SourceDate = today,
                    CustomerCode = Limit(invoice.CustomerCode, 30),
                    CustomerName = Limit(invoice.CustomerName, 200),
                    AcquiredValue = rline.CostAmount,
                    MakeReadyCost = 0m,
                    MakeReadyNote = string.Empty,
                    ResalePrice = 0m,
                    Status = "InStock",
                    CreatedBy = userId,
                    CreatedDate = now
                });

            bike.DeliveryStatus = DeliveryCancelled;

            string why = $"Sales return {row.ReturnNo} : {row.Reason}";

            await RegistrationOnInvoice.CancelForInvoiceAsync(
                _context,
                invoice.SalesInvoiceId,
                invoice.InvoiceNo,
                why,
                userId,
                now,
                unitId,
                keepCompanyRegistered: true,
                keepRunning: true);

            await AppCore.Infrastructure.Platform.Sales.CustomerFileWriter.CancelForInvoiceAsync(
                _context,
                invoice.SalesInvoiceId,
                invoice.InvoiceNo,
                userId,
                now,
                bike.ChassisNo,
                leaveMoved: true);

            await AppCore.Infrastructure.Platform.Sales.BikeDeliveryWriter.UndoForInvoiceAsync(
                _context,
                invoice.SalesInvoiceId,
                invoice.InvoiceNo,
                userId,
                now,
                source.SalesInvoiceLineId,
                why,
                keepDelivered: true);

            // The bike is ours again : no more a sold bike for
            // Service (2026-12-02)
            await AppCore.Infrastructure.Platform.Sales.ServiceVehicleSaleWriter.StopForInvoiceAsync(
                _context,
                invoice.SalesInvoiceId,
                $"Sales return {row.ReturnNo}",
                userId,
                bike.ChassisNo);

            // The membership given with this bike is cancelled
            // (owner 2026-12-04)
            await AppCore.Infrastructure.Platform.Sales.MembershipSaleLink.CancelForInvoiceAsync(
                _context,
                invoice.SalesInvoiceId,
                $"Sales return {row.ReturnNo}",
                userId,
                bike.ChassisNo);

            // The Sales Enquiry of the sale stays Matured : the sale did
            // happen, the return is its own document. Only an invoice
            // Cancel opens it again (owner 2026-12-04)
        }

        row.Status = StatusPosted;
        row.VoucherNo = row.ReturnNo;
        row.PostedBy = userId;
        row.PostedDate = now;
        row.ModifiedBy = userId;
        row.ModifiedDate = now;

        // Exchange (MB) : the returned share of the exchange value
        // is free again on the customer's purchase
        await FreeExchangeOnReturnAsync(row, invoice, userId, now);

        AddReturnHistory(row, "Post", $"Sales Return {verb}",
            $"Sales return {row.ReturnNo} {verb.ToLowerInvariant()} : bike taken back at {value:N0}, credited to {row.CustomerName}; the bike is in the Used Bikes stock (the sale stays a sale){(surplus > 0m ? $"; registration not started, {surplus:N0} held for it moved to Registration Surplus" : string.Empty)}{(dueInterest + duePenalty > 0m ? $"; overdue EMI interest {dueInterest:N0} and late penalty {duePenalty:N0} charged to the customer" : string.Empty)}.",
            userId, now);

        AddInvoiceNote(invoice, "Return", "Sales Invoice Returned",
            $"Sales return {row.ReturnNo} posted on invoice {invoice.InvoiceNo} : {ItemsTextOf(rlines)} taken back at {value:N0} (credited to the customer); the bike is in the Used Bikes stock.",
            userId, now);

        await _context.SaveChangesAsync();
    }

    private static void TotalReturn(SalesReturns row, List<SalesReturnLines> lines)
    {
        row.TotalQuantity = lines.Sum(x => x.Quantity);
        row.GrossAmount = lines.Sum(x => x.GrossAmount);
        row.DiscountAmount = lines.Sum(x => x.CampaignMembershipAmount + x.SpecialAmount + x.FractionalShare);
        row.ItemsAmount = lines.Sum(x => x.LineTotal);
        row.RegistrationRefund = lines.Sum(x => x.RegistrationRefund);
        row.ReturnTotal = row.ItemsAmount + row.RegistrationRefund;
        row.TotalVatInside = lines.Sum(x => x.VatInside);
        row.TotalBaseVat = lines.Sum(x => x.BaseVat);
        row.CostAmount = lines.Sum(x => x.CostAmount);
    }

    // What is kept back from the customer's credit : whole taka or
    // paisa as typed, never more than the return, with its reason
    private static void SetDeduction(SalesReturns row, decimal amount, string? reason)
    {
        amount = Math.Round(amount, 2, MidpointRounding.AwayFromZero);

        string why = OneLine(reason, 300);

        if (amount < 0m)
        {
            throw new InvalidOperationException("The deduction cannot be negative.");
        }

        if (amount > row.ReturnTotal)
        {
            throw new InvalidOperationException(
                $"The deduction ({amount:N2}) cannot be more than the return ({row.ReturnTotal:N2}).");
        }

        if (amount > 0m && why.Length < 3)
        {
            throw new InvalidOperationException("Give the reason of the deduction.");
        }

        row.DeductionAmount = amount;
        row.DeductionReason = amount > 0m ? why : string.Empty;
    }

    private async Task<List<SalesReturnLines>> BuildReturnLinesAsync
    (
        THeader invoice,
        SaveSalesReturnDto dto,
        long exceptReturnId,
        int? windowDays
    )
    {
        if (invoice.Status != StatusPosted)
        {
            throw new InvalidOperationException(
                $"Sales invoice {invoice.InvoiceNo} is {invoice.Status}; only a posted invoice can be returned.");
        }

        // MB : to the regular stock (the switch on), or to the Used
        // Bikes stock. The return window and the registration only
        // stand in the way of the regular stock
        bool regular = Page.PageType != "MB" || dto.ToRegularStock;

        _usedStockReturn = !regular;

        string window = regular ? WindowIssue(invoice, windowDays) : string.Empty;

        if (window.Length > 0)
        {
            throw new InvalidOperationException(window);
        }

        List<SaveSalesReturnLineDto> asked =
            (dto.Lines ?? new List<SaveSalesReturnLineDto>())
                .Where(x => x != null && x.Quantity > 0m)
                .ToList();

        if (asked.Count == 0)
        {
            throw new InvalidOperationException("Type the quantity returned on at least one line.");
        }

        if (asked.Select(x => x.SalesInvoiceLineId).Distinct().Count() != asked.Count)
        {
            throw new InvalidOperationException("A line of the invoice is on the return twice.");
        }

        List<TLine> lines =
            await _context.Set<TLine>()
                .AsNoTracking()
                .Where(x => x.SalesInvoiceId == invoice.SalesInvoiceId)
                .ToListAsync();

        Dictionary<long, decimal> pending = await PendingReturnsAsync(invoice.SalesInvoiceId, exceptReturnId);

        Dictionary<long, string> blocks = await BikeBlocksAsync(invoice, lines);

        List<SalesReturnLines> result = new();

        int lineNo = 0;

        foreach (SaveSalesReturnLineDto ask in asked)
        {
            TLine source =
                lines.FirstOrDefault(x => x.SalesInvoiceLineId == ask.SalesInvoiceLineId)
                ?? throw new InvalidOperationException(
                    $"A line is not on Sales invoice {invoice.InvoiceNo} (one return takes the lines of one invoice only).");

            decimal qty = decimal.Round(ask.Quantity, 2, MidpointRounding.AwayFromZero);

            decimal left = source.Quantity - source.ReturnedQuantity - pending.GetValueOrDefault(source.SalesInvoiceLineId);

            string name =
                source is IMotorBikeSaleLine b && b.ChassisNo.Length > 0
                    ? $"{source.ProductName} ({b.ChassisNo})"
                    : source.ProductName;

            if (Page.PageType == "MB" && qty != decimal.Truncate(qty))
            {
                throw new InvalidOperationException($"{name} : a motor bike is returned whole (quantity 1).");
            }

            if (qty > left)
            {
                decimal waiting = pending.GetValueOrDefault(source.SalesInvoiceLineId);

                throw new InvalidOperationException(
                    left <= 0m
                        ? $"{name} : nothing left to return (sold {Qty(source.Quantity)}, returned {Qty(source.ReturnedQuantity)}{(waiting > 0m ? $", {Qty(waiting)} on another return not posted yet" : string.Empty)})."
                        : $"{name} : at most {Qty(left)} can be returned (sold {Qty(source.Quantity)}, returned {Qty(source.ReturnedQuantity)}{(waiting > 0m ? $", {Qty(waiting)} on another return not posted yet" : string.Empty)}).");
            }

            string blocked = BlockOf(source.SalesInvoiceLineId, blocks, regular);

            if (blocked.Length > 0)
            {
                throw new InvalidOperationException(
                    $"{name} cannot be {(regular && Page.PageType == "MB" ? "taken back to the regular stock" : "returned")} : {blocked}");
            }

            SalesReturnLines line = new() { LineNo = ++lineNo, Reason = OneLine(ask.Reason, 300) };

            FillReturnLine(line, invoice, source, qty);

            result.Add(line);
        }

        return result;
    }


    //===========================================================
    // Create / Update (Draft; Post on Approval OFF : posted at
    // once) / Approve / Return to Draft / Post / Cancel / Delete
    //===========================================================

    private static string ReasonOf(SaveSalesReturnDto dto)
    {
        string reason = OneLine(dto?.Reason, 500);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("Type why the goods are returned (at least 5 characters).");
        }

        return reason;
    }

    private static SalesReturnSavedDto ReturnSaved(SalesReturns row, List<string>? warnings = null) =>
        new()
        {
            SalesReturnId = row.SalesReturnId,
            PublicId = row.PublicId,
            ReturnNo = row.ReturnNo,
            Status = row.Status,
            ReturnTotal = row.ReturnTotal,
            Warnings = warnings ?? new List<string>()
        };

    public async Task<SalesReturnSavedDto> CreateReturnAsync(SaveSalesReturnDto dto, long userId)
    {
        RequireWiredPage();

        dto ??= new SaveSalesReturnDto();

        string reason = ReasonOf(dto);

        SalesReturns? saved = null;

        await InTransactionAsync(
            async () =>
            {
                THeader found = await InvoiceByPublicIdAsync(dto.InvoicePublicId);

                // The invoice row locked : returns of one invoice are
                // saved one after another
                THeader invoice = await LoadAsync(found.SalesInvoiceId);

                (bool postOnApproval, int? days) = await ReturnSwitchesAsync();

                List<SalesReturnLines> lines = await BuildReturnLinesAsync(invoice, dto, 0, days);

                DateTime now = DateTime.UtcNow;

                DateOnly today = BusinessToday();

                VoucherNumberDto number = await _numberService.NextAsync(ReturnPrefix, invoice.BranchId, today);

                SalesReturns row =
                    new()
                    {
                        ProductType = Page.PageType,
                        ReturnNo = Limit(number.VoucherNo, 40),
                        ReturnDate = today,
                        BranchId = invoice.BranchId,
                        WarehouseId = invoice.WarehouseId,
                        SalesInvoiceId = invoice.SalesInvoiceId,
                        SalesInvoiceNo = Limit(invoice.InvoiceNo, 50),
                        SalesInvoiceDate = invoice.InvoiceDate,
                        CustomerId = invoice.CustomerId,
                        CustomerCode = Limit(invoice.CustomerCode, 20),
                        CustomerName = Limit(invoice.CustomerName, 200),
                        CustomerPhone = Limit(invoice.CustomerPhone, 20),
                        ReceivableLedgerCode = Limit(invoice.ReceivableLedgerCode, 30),
                        Reason = reason,
                        Narration = OneLine(dto.Narration, 500),
                        Status = StatusDraft,
                        CreatedBy = userId,
                        CreatedDate = now
                    };

                TotalReturn(row, lines);

                await SetCreditAsync(row, invoice, lines, dto);

                row.ReturnedGiftIds = await ReturnedGiftIdsAsync(invoice, lines, dto);

                _context.Set<SalesReturns>().Add(row);

                await _context.SaveChangesAsync();

                foreach (SalesReturnLines line in lines)
                {
                    line.SalesReturnId = row.SalesReturnId;

                    _context.Set<SalesReturnLines>().Add(line);
                }

                AddReturnHistory(row, "Create", "Sales Return Created",
                    $"Sales return {row.ReturnNo} of invoice {row.SalesInvoiceNo} ({row.CustomerName}, {row.ReturnTotal:N2}) created. Reason : {reason}",
                    userId, now);

                await _context.SaveChangesAsync();

                if (!postOnApproval)
                {
                    await PostReturnCoreAsync(row, invoice, userId, now, "Posted (on save)");
                }

                saved = row;
            });

        return ReturnSaved(saved!);
    }

    public async Task<SalesReturnSavedDto> UpdateReturnAsync(Guid publicId, SaveSalesReturnDto dto, long userId)
    {
        RequireWiredPage();

        dto ??= new SaveSalesReturnDto();

        string reason = ReasonOf(dto);

        SalesReturns? saved = null;

        await InTransactionAsync(
            async () =>
            {
                SalesReturns row = await ReturnRowAsync(publicId, true);

                RequireReturnStatus(row, "changed", StatusDraft);

                THeader invoice = await LoadAsync(row.SalesInvoiceId);

                int? days = (await ReturnSwitchesAsync()).WindowDays;

                List<SalesReturnLines> lines = await BuildReturnLinesAsync(invoice, dto, row.SalesReturnId, days);

                DateTime now = DateTime.UtcNow;

                List<SalesReturnLines> old =
                    await _context.Set<SalesReturnLines>()
                        .Where(x => x.SalesReturnId == row.SalesReturnId)
                        .ToListAsync();

                _context.Set<SalesReturnLines>().RemoveRange(old);

                foreach (SalesReturnLines line in lines)
                {
                    line.SalesReturnId = row.SalesReturnId;

                    _context.Set<SalesReturnLines>().Add(line);
                }

                row.Reason = reason;
                row.Narration = OneLine(dto.Narration, 500);
                row.ModifiedBy = userId;
                row.ModifiedDate = now;

                TotalReturn(row, lines);

                await SetCreditAsync(row, invoice, lines, dto);

                row.ReturnedGiftIds = await ReturnedGiftIdsAsync(invoice, lines, dto);

                AddReturnHistory(row, "Update", "Sales Return Updated",
                    $"Sales return {row.ReturnNo} updated ({row.TotalQuantity:0.##} units, {row.ReturnTotal:N2}).",
                    userId, now);

                await _context.SaveChangesAsync();

                saved = row;
            });

        return ReturnSaved(saved!);
    }

    public async Task ApproveReturnAsync(Guid publicId, long userId)
    {
        await InTransactionAsync(
            async () =>
            {
                SalesReturns row = await ReturnRowAsync(publicId, true);

                RequireReturnStatus(row, "approved", StatusDraft);

                THeader invoice = await LoadAsync(row.SalesInvoiceId);

                int? days = (await ReturnSwitchesAsync()).WindowDays;

                List<SalesReturnLines> lines =
                    await _context.Set<SalesReturnLines>()
                        .AsNoTracking()
                        .Where(x => x.SalesReturnId == row.SalesReturnId)
                        .OrderBy(x => x.LineNo)
                        .ToListAsync();

                // Checked again (quantities left, window, blocks)
                await BuildReturnLinesAsync(
                    invoice,
                    new SaveSalesReturnDto
                    {
                        Lines = lines.Select(x => new SaveSalesReturnLineDto { SalesInvoiceLineId = x.SalesInvoiceLineId, Quantity = x.Quantity }).ToList()
                    },
                    row.SalesReturnId,
                    days);

                DateTime now = DateTime.UtcNow;

                row.Status = StatusApproved;
                row.ApprovedBy = userId;
                row.ApprovedDate = now;
                row.ModifiedBy = userId;
                row.ModifiedDate = now;

                AddReturnHistory(row, "Approve", "Sales Return Approved", $"Sales return {row.ReturnNo} approved.", userId, now);

                await _context.SaveChangesAsync();
            });
    }

    public async Task ReturnToDraftReturnAsync(Guid publicId, long userId)
    {
        await InTransactionAsync(
            async () =>
            {
                SalesReturns row = await ReturnRowAsync(publicId, true);

                RequireReturnStatus(row, "returned to draft", StatusApproved);

                DateTime now = DateTime.UtcNow;

                row.Status = StatusDraft;
                row.ApprovedBy = null;
                row.ApprovedDate = null;
                row.ModifiedBy = userId;
                row.ModifiedDate = now;

                AddReturnHistory(row, "ReturnToDraft", "Sales Return Returned To Draft", $"Sales return {row.ReturnNo} returned to draft.", userId, now);

                await _context.SaveChangesAsync();
            });
    }

    public async Task<SalesReturnSavedDto> PostReturnAsync(Guid publicId, long userId)
    {
        SalesReturns? posted = null;

        await InTransactionAsync(
            async () =>
            {
                SalesReturns row = await ReturnRowAsync(publicId, true);

                RequireReturnStatus(row, "posted", StatusApproved);

                THeader invoice = await LoadAsync(row.SalesInvoiceId);

                await PostReturnCoreAsync(row, invoice, userId, DateTime.UtcNow, "Posted");

                posted = row;
            });

        return ReturnSaved(posted!);
    }

    public async Task CancelReturnAsync(Guid publicId, CancelSalesReturnDto dto, long userId)
    {
        string reason = OneLine(dto?.Reason, 500);

        if (reason.Length < 5)
        {
            throw new InvalidOperationException("A reason (at least 5 characters) is required to cancel the return.");
        }

        await InTransactionAsync(
            async () =>
            {
                SalesReturns row = await ReturnRowAsync(publicId, true);

                if (row.Status == StatusPosted)
                {
                    throw new InvalidOperationException(
                        $"Sales return {row.ReturnNo} is posted : a posted return is final (sell the goods again on a new invoice).");
                }

                RequireReturnStatus(row, "cancelled", StatusDraft, StatusApproved);

                DateTime now = DateTime.UtcNow;

                row.Status = StatusCancelled;
                row.CancelReason = reason;
                row.CancelledBy = userId;
                row.CancelledDate = now;
                row.ModifiedBy = userId;
                row.ModifiedDate = now;

                AddReturnHistory(row, "Cancel", "Sales Return Cancelled", $"Sales return {row.ReturnNo} cancelled. Reason : {reason}", userId, now);

                await _context.SaveChangesAsync();
            });
    }

    public async Task DeleteReturnAsync(Guid publicId, long userId)
    {
        await InTransactionAsync(
            async () =>
            {
                SalesReturns row = await ReturnRowAsync(publicId, true);

                RequireReturnStatus(row, "deleted", StatusDraft);

                DateTime now = DateTime.UtcNow;

                row.IsDeleted = true;
                row.DeletedBy = userId;
                row.DeletedDate = now;

                AddReturnHistory(row, "Delete", "Sales Return Deleted", $"Sales return {row.ReturnNo} deleted.", userId, now);

                await _context.SaveChangesAsync();
            });
    }


    //===========================================================
    // Post core (inside the caller's transaction; the invoice row
    // is locked by LoadAsync)
    //===========================================================

    private async Task PostReturnCoreAsync
    (
        SalesReturns row,
        THeader invoice,
        long userId,
        DateTime now,
        string verb
    )
    {
        if (invoice.Status != StatusPosted)
        {
            throw new InvalidOperationException(
                $"Sales invoice {invoice.InvoiceNo} is {invoice.Status}; only a posted invoice can be returned.");
        }

        // The invoice figures as they stand now, before the posting
        // changes them : kept for the view of this return
        row.InvoiceSnapshot =
            System.Text.Json.JsonSerializer.Serialize(
                await GetReturnInvoiceAsync(invoice.PublicId, row.PublicId));

        string receivable = (invoice.ReceivableLedgerCode ?? string.Empty).Trim();

        if (receivable.Length == 0)
        {
            throw new InvalidOperationException(
                $"Customer '{invoice.CustomerName}' has no receivable ledger (Customer Profiles).");
        }

        DateOnly today = BusinessToday();

        List<SalesReturnLines> rlines =
            await _context.Set<SalesReturnLines>()
                .Where(x => x.SalesReturnId == row.SalesReturnId)
                .OrderBy(x => x.LineNo)
                .ToListAsync();

        if (rlines.Count == 0)
        {
            throw new InvalidOperationException($"Sales return {row.ReturnNo} has no lines.");
        }

        // Tracked : ReturnedQuantity changes
        List<TLine> lines = await LinesOfAsync(invoice.SalesInvoiceId);

        Dictionary<long, string> blocks = await BikeBlocksAsync(invoice, lines);

        // (to the Used Bikes stock : no registration in the figures)
        _usedStockReturn = row.IsTakeBack;

        // Figures again from the invoice lines (another return may
        // have been posted since the draft)
        foreach (SalesReturnLines rline in rlines)
        {
            TLine source =
                lines.FirstOrDefault(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId)
                ?? throw new InvalidOperationException($"Line {rline.LineNo} : its invoice line was not found.");

            decimal left = source.Quantity - source.ReturnedQuantity;

            if (rline.Quantity <= 0m || rline.Quantity > left)
            {
                throw new InvalidOperationException(
                    $"{rline.ProductName}{(rline.ChassisNo.Length > 0 ? $" ({rline.ChassisNo})" : string.Empty)} : at most {Qty(Math.Max(left, 0m))} can be returned now (sold {Qty(source.Quantity)}, returned {Qty(source.ReturnedQuantity)}).");
            }

            string blocked = BlockOf(source.SalesInvoiceLineId, blocks, !row.IsTakeBack);

            if (blocked.Length > 0)
            {
                throw new InvalidOperationException($"{rline.ProductName} cannot be returned : {blocked}");
            }

            FillReturnLine(rline, invoice, source, rline.Quantity);
        }

        // Take-back : the bike goes to the Used Bikes stock at its
        // take-back value (the switch Take Back to Regular Stock off)
        if (row.IsTakeBack)
        {
            await PostTakeBackAsync(row, invoice, rlines, lines, receivable, today, userId, now, verb);

            return;
        }

        // In-House EMI : the running agreement of the invoice is
        // cancelled (only when every item comes back)
        await AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi.EmiAgreementWriter.ReturnForInvoiceAsync(
            _context,
            invoice,
            lines.All(l =>
                l.Quantity - l.ReturnedQuantity
                - rlines.Where(r => r.SalesInvoiceLineId == l.SalesInvoiceLineId).Sum(r => r.Quantity) <= 0m),
            row.ReturnNo,
            userId,
            now);

        Dictionary<long, ProductInfo> products =
            await ProductsAsync(rlines.Select(x => x.ProductId).Distinct().ToList());

        string narration =
            Limit(WithTyped($"Sales return from {invoice.CustomerName} (invoice {invoice.InvoiceNo})", row.Reason), 500);

        List<VoucherPostingLine> journal = new();

        // The journal's groups (owner 2026-11-29 : one debit : many
        // credits, many debits : one credit, or one : one) :
        //   10 the return : sales, VAT, registration / the customer
        //   11.. each discount given back / its part of the sales
        //      (JournalGroupShaper, below)
        //   20 the deduction : the customer / the deduction ledger
        //   30.. the stock back, one group per inventory / COGS pair
        int group = 10;

        void Post(string ledger, decimal debit, decimal credit, string text, bool party = false)
        {
            // A negative amount goes to the other side
            if (debit < 0m)
            {
                credit += -debit;
                debit = 0m;
            }

            if (credit < 0m)
            {
                debit += -credit;
                credit = 0m;
            }

            if (debit == 0m && credit == 0m)
            {
                return;
            }

            journal.Add(
                new VoucherPostingLine
                {
                    GroupNo = group,
                    LedgerCode = ledger,
                    Debit = debit,
                    Credit = credit,
                    Narration = Limit(text, 500),
                    PartyType = party ? PartyCustomer : string.Empty,
                    PartyCode = party ? invoice.CustomerCode : string.Empty
                });
        }

        //=======================================================
        // Customer, discounts, sales, VAT, the VAT difference,
        // registration refund
        //=======================================================

        string vatLedger = string.Empty;

        decimal customerTotal = 0m;

        Dictionary<string, decimal> sales = new(StringComparer.OrdinalIgnoreCase);

        decimal special = 0m, fractional = 0m, membership = 0m;

        // Offer discounts back to the ledger they were posted to
        // ('' = CAMPAIGN-DISCOUNT-<type>)
        Dictionary<string, decimal> campaigns = new(StringComparer.OrdinalIgnoreCase);

        // (owner 2026-12-15) each discount goes back against the
        // sales ledger of its own items : discount ledger ('' =
        // the campaign purpose, "M" = membership) > sales ledger
        var ownOf =
            new Dictionary<string, Dictionary<string, decimal>>(StringComparer.OrdinalIgnoreCase);

        const string MembershipKey = "M";

        void OwnOf(string key, string salesLedger, decimal amount)
        {
            if (amount <= 0m)
            {
                return;
            }

            if (!ownOf.TryGetValue(key, out Dictionary<string, decimal>? bySales))
            {
                ownOf[key] = bySales = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
            }

            bySales[salesLedger] = bySales.GetValueOrDefault(salesLedger) + amount;
        }

        var ownSales =
            new Dictionary<VoucherPostingLine, List<(string LedgerCode, decimal Amount)>>();

        void OwnSales(string key)
        {
            if (journal.Count > 0 && ownOf.TryGetValue(key, out Dictionary<string, decimal>? bySales))
            {
                ownSales[journal[^1]] = bySales.Select(x => (x.Key, x.Value)).ToList();
            }
        }

        decimal baseVat = 0m, vatPayable = 0m, increase = 0m, reduction = 0m;

        decimal regCollection = 0m, regCommission = 0m;

        // the offers of the sale that the distributor funded : only
        // for the journal narration
        List<long> offerIds =
            lines.Where(x => x.PromotionalOfferId != null).Select(x => x.PromotionalOfferId!.Value).Distinct().ToList();
        HashSet<long> distributorOffers =
            offerIds.Count == 0
                ? new HashSet<long>()
                : (await _context.Set<PromotionalOffers>().AsNoTracking()
                        .Where(x => offerIds.Contains(x.PromotionalOfferId) && x.FundedBy == "Distributor")
                        .Select(x => x.PromotionalOfferId)
                        .ToListAsync())
                    .ToHashSet();
        HashSet<string> distributorLedgers = new(StringComparer.OrdinalIgnoreCase);

        foreach (SalesReturnLines rline in rlines)
        {
            ProductInfo product =
                products.GetValueOrDefault(rline.ProductId)
                ?? throw new InvalidOperationException($"{rline.ProductName} : the product was not found.");

            if (product.SalesLedgerCode.Length == 0)
            {
                throw new InvalidOperationException(
                    $"{product.ProductCode} ({product.ProductName}) has no sales ledger. Save it once on its product page (or run ProductSales_Accounts.sql).");
            }

            customerTotal += rline.LineTotal + rline.RegistrationRefund;

            if (rline.DiscountSource == SourceMembership)
            {
                membership += rline.CampaignMembershipAmount;

                OwnOf(MembershipKey, product.SalesLedgerCode, rline.CampaignMembershipAmount);
            }
            else
            {
                TLine? soldLine =
                    lines.FirstOrDefault(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId);
                string offerLedger =
                    (soldLine?.CampaignLedgerCode ?? string.Empty).Trim();
                if (soldLine?.PromotionalOfferId != null && distributorOffers.Contains(soldLine.PromotionalOfferId.Value))
                {
                    distributorLedgers.Add(offerLedger);
                }

                campaigns[offerLedger] = campaigns.GetValueOrDefault(offerLedger) + rline.CampaignMembershipAmount;

                OwnOf("C:" + offerLedger, product.SalesLedgerCode, rline.CampaignMembershipAmount);
            }

            special += rline.SpecialAmount;

            fractional += rline.FractionalShare;

            // Sales = what the customer and the discounts carried,
            // less the VAT inside (= gross - VAT inside)
            sales[product.SalesLedgerCode] =
                sales.GetValueOrDefault(product.SalesLedgerCode)
                + rline.LineTotal + rline.CampaignMembershipAmount + rline.SpecialAmount + rline.FractionalShare
                - rline.VatInside;

            baseVat += rline.BaseVat;

            vatPayable += rline.VatPayable;

            decimal difference = rline.VatInside - rline.BaseVat - rline.VatPayable;

            if (difference > 0m)
            {
                increase += difference;
            }
            else
            {
                reduction += -difference;
            }

            regCollection += rline.RegistrationRefund - rline.RegistrationCommission;

            regCommission += rline.RegistrationCommission;
        }

        // What is kept back is income, not the customer's
        if (row.DeductionAmount > customerTotal)
        {
            throw new InvalidOperationException(
                $"The deduction ({row.DeductionAmount:N2}) is more than the return ({customerTotal:N2}) : return it to draft and correct it.");
        }

        // The customer is credited the whole return; what is kept
        // back is debited to him again in a group of its own (the
        // net on his ledger is the return less the deduction)
        Post(receivable, 0m, customerTotal, narration, true);

        if (row.DeductionAmount != 0m)
        {
            string deductionText =
                Limit($"Deduction on the sales return : {row.DeductionReason}", 250);

            group = 20;

            Post(receivable, row.DeductionAmount, 0m, deductionText, true);

            Post(
                PostingLedgerCodes.Get(_context, PostingPurposes.SalesReturnDeduction),
                0m,
                row.DeductionAmount,
                deductionText);

            group = 10;
        }

        foreach (KeyValuePair<string, decimal> offer in campaigns.Where(x => x.Value != 0m))
        {
            Post(
                offer.Key.Length > 0 ? offer.Key : PostingLedgerCodes.Get(_context, Page.PurposeCampaignDiscount),
                0m,
                offer.Value,
                distributorLedgers.Contains(offer.Key) ? "Offer discount returned (distributor)" : "Offer discount returned");

            if (offer.Value > 0m)
            {
                OwnSales("C:" + offer.Key);
            }
        }

        if (membership != 0m)
        {
            string ledger = (invoice.MembershipDiscountLedgerCode ?? string.Empty).Trim();

            if (ledger.Length == 0)
            {
                throw new InvalidOperationException(
                    $"Sales invoice {invoice.InvoiceNo} has no membership Discount ledger : the membership discount cannot be returned.");
            }

            Post(ledger, 0m, membership, $"Membership discount returned ({invoice.MembershipCardName}, {invoice.MembershipNo})");

            if (membership > 0m)
            {
                OwnSales(MembershipKey);
            }
        }

        if (special != 0m)
        {
            Post(PostingLedgerCodes.Get(_context, Page.PurposeSpecialDiscount), 0m, special, "Special discount returned");
        }

        if (fractional != 0m)
        {
            Post(PostingLedgerCodes.Get(_context, Page.PurposeFractionalDiscount), 0m, fractional, "Fractional discount returned");
        }

        foreach (KeyValuePair<string, decimal> ledger in sales)
        {
            Post(ledger.Key, ledger.Value, 0m, "Sales returned");
        }

        if (baseVat != 0m)
        {
            vatLedger = PostingLedgerCodes.Get(_context, Page.PurposeVat);

            Post(vatLedger, baseVat, 0m, "VAT (paid at source) on the goods returned");
        }

        if (vatPayable != 0m)
        {
            Post(PostingLedgerCodes.Get(_context, PurposeVatPayableMb), vatPayable, 0m, "VAT payable on the bikes returned");
        }

        bool reimburse = Page.PageType == "MB";

        if (increase != 0m)
        {
            Post(
                reimburse
                    ? PostingLedgerCodes.Get(_context, PurposeVatReimbursementMb)
                    : Page.PurposeVatPayable.Length > 0
                        // SP / AC (owner 2026-12-15) : the VAT on the
                        // value addition comes off VAT Payable
                        ? PostingLedgerCodes.Get(_context, Page.PurposeVatPayable)
                        : PostingLedgerCodes.Get(_context, PostingPurposes.PriceIncreaseIncome),
                increase,
                0m,
                reimburse
                    ? "VAT reimbursement on the bikes returned"
                    : Page.PurposeVatPayable.Length > 0
                        ? "VAT payable on the value addition (returned)"
                        : "VAT inside the price above the VAT paid at source (returned)");
        }

        if (reduction != 0m)
        {
            Post(
                reimburse
                    ? PostingLedgerCodes.Get(_context, PurposeVatReimbursementMb)
                    : Page.PurposeVatReimbursement.Length > 0
                        ? PostingLedgerCodes.Get(_context, Page.PurposeVatReimbursement)
                        : PostingLedgerCodes.Get(_context, PostingPurposes.PriceReductionExpense),
                0m,
                reduction,
                reimburse
                    ? "VAT reimbursement on the bikes returned"
                    : Page.PurposeVatReimbursement.Length > 0
                        ? "VAT reimbursement on the goods returned"
                        : "VAT paid at source above the VAT inside the price (returned)");
        }

        // The commission goes back to its own account only where the
        // sale posted it there (invoices before 2026-11-23); else all
        // the registration comes out of the Collection Account
        if (regCommission != 0m && !await RegistrationCommissionAtSaleAsync(invoice.InvoiceNo))
        {
            regCollection += regCommission;

            regCommission = 0m;
        }

        if (regCollection != 0m)
        {
            Post(RegistrationOnInvoice.CollectionLedger(_context), regCollection, 0m, "Registration fees refunded with the bikes returned");
        }

        if (regCommission != 0m)
        {
            Post(RegistrationOnInvoice.CommissionLedger(_context), regCommission, 0m, "Registration commission refunded with the bikes returned");
        }

        //=======================================================
        // Stock back to the same batches (allocations of the
        // invoice line, what earlier returns did not take back
        // yet; then the part sold without stock)
        //=======================================================

        List<long> rlineInvoiceIds = rlines.Select(x => x.SalesInvoiceLineId).ToList();

        List<StockAllocationsEntity> allocations =
            await _context.Set<StockAllocationsEntity>()
                .AsNoTracking()
                .Where(x => x.DocumentType == Page.Prefix
                            && x.DocumentId == invoice.SalesInvoiceId
                            && rlineInvoiceIds.Contains(x.DocumentLineId)
                            && !x.IsReversed)
                .OrderBy(x => x.StockAllocationId)
                .ToListAsync();

        // What the posted returns took back already, per allocation
        List<string> earlierJson =
            await (
                    from line in _context.Set<SalesReturnLines>().AsNoTracking()
                    join head in _context.Set<SalesReturns>().AsNoTracking()
                        on line.SalesReturnId equals head.SalesReturnId
                    where head.ProductType == row.ProductType
                          && head.SalesInvoiceId == invoice.SalesInvoiceId
                          && head.Status == StatusPosted
                          && !head.IsDeleted
                          && rlineInvoiceIds.Contains(line.SalesInvoiceLineId)
                    select line.Restocked)
                .ToListAsync();

        List<ReturnRestock> earlier = earlierJson.SelectMany(x => ReadRestocked(x)).ToList();

        List<long> batchIds = allocations.Select(x => x.StockBatchId).Distinct().ToList();

        if (batchIds.Count > 0)
        {
            await _context.Database.ExecuteSqlRawAsync(
                "SELECT 1 FROM \"StockBatches\" WHERE \"StockBatchId\" = ANY({0}) FOR UPDATE",
                batchIds.ToArray());
        }

        Dictionary<long, StockBatchesEntity> batches =
            await _context.Set<StockBatchesEntity>()
                .Where(x => batchIds.Contains(x.StockBatchId))
                .ToDictionaryAsync(x => x.StockBatchId);

        Dictionary<string, decimal> inventory = new(StringComparer.OrdinalIgnoreCase);

        Dictionary<string, decimal> cogs = new(StringComparer.OrdinalIgnoreCase);

        // One group per inventory ledger / COGS ledger pair
        Dictionary<(string Inventory, string Cogs), decimal> costPairs = new();

        foreach (SalesReturnLines rline in rlines)
        {
            TLine source = lines.First(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId);

            ProductInfo product = products[rline.ProductId];

            List<ReturnRestock> taken = new();

            decimal need = rline.Quantity;

            List<StockAllocationsEntity> mine =
                allocations.Where(x => x.DocumentLineId == source.SalesInvoiceLineId).ToList();

            foreach (StockAllocationsEntity allocation in mine)
            {
                if (need <= 0m)
                {
                    break;
                }

                decimal backQty = earlier.Where(x => x.a == allocation.StockAllocationId).Sum(x => x.q);

                decimal backValue = earlier.Where(x => x.a == allocation.StockAllocationId).Sum(x => x.v);

                decimal room = allocation.Quantity - backQty;

                if (room <= 0m)
                {
                    continue;
                }

                decimal qty = Math.Min(room, need);

                decimal value =
                    qty == room
                        ? allocation.Value - backValue
                        : decimal.Round(qty * allocation.UnitCost, 0, MidpointRounding.AwayFromZero);

                taken.Add(new ReturnRestock { a = allocation.StockAllocationId, b = allocation.StockBatchId, q = qty, v = value });

                need -= qty;
            }

            // The part sold without stock : its cost back, no
            // movement (as it went out)
            if (need > 0m)
            {
                decimal allocatedValue = mine.Sum(x => x.Value);

                decimal unallocatedCost = Math.Max(source.CostAmount - allocatedValue, 0m);

                decimal unallocatedQty = source.UnallocatedQuantity;

                decimal backQty = earlier.Where(x => x.a == 0 && x.b == source.SalesInvoiceLineId).Sum(x => x.q);

                decimal value =
                    unallocatedQty > 0m
                        ? ShareOf(unallocatedCost, unallocatedQty, backQty, Math.Min(need, Math.Max(unallocatedQty - backQty, 0m)))
                        : 0m;

                // b = the invoice line (no batch)
                taken.Add(new ReturnRestock { a = 0, b = source.SalesInvoiceLineId, q = need, v = value });

                need = 0m;
            }

            rline.CostAmount = taken.Sum(x => x.v);

            rline.Restocked = JsonSerializer.Serialize(taken);

            if (rline.CostAmount != 0m && product.CogsLedgerCode.Length == 0)
            {
                throw new InvalidOperationException($"'{product.ProductName}' has no COGS ledger (Product Settings).");
            }

            foreach (ReturnRestock part in taken)
            {
                string inventoryLedger =
                    part.a != 0 && batches.TryGetValue(part.b, out StockBatchesEntity? owner) && owner.InventoryLedgerCode.Length > 0
                        ? owner.InventoryLedgerCode
                        : product.InventoryLedgerCode;

                if (part.v != 0m && inventoryLedger.Length == 0)
                {
                    throw new InvalidOperationException($"'{product.ProductName}' has no inventory ledger.");
                }

                if (part.v != 0m)
                {
                    inventory[inventoryLedger] = inventory.GetValueOrDefault(inventoryLedger) + part.v;

                    cogs[product.CogsLedgerCode] = cogs.GetValueOrDefault(product.CogsLedgerCode) + part.v;

                    (string, string) pair = (inventoryLedger.ToUpperInvariant(), product.CogsLedgerCode.ToUpperInvariant());

                    costPairs[pair] = costPairs.GetValueOrDefault(pair) + part.v;
                }

                if (part.a == 0)
                {
                    continue;
                }

                StockBatchesEntity batch = batches[part.b];

                _context.Set<StockMovementsEntity>().Add(
                    new StockMovementsEntity
                    {
                        StockBatchId = batch.StockBatchId,
                        ProductType = Page.PageType,
                        ProductId = batch.ProductId,
                        BranchId = invoice.BranchId,
                        WarehouseId = invoice.WarehouseId,
                        Bucket = BatchOnHand,
                        MovementType = MoveSaleReturn,
                        QuantityIn = part.q,
                        QuantityOut = 0m,
                        UnitCost = batch.UnitCost,
                        Value = part.v,
                        DocumentType = ReturnPrefix,
                        DocumentId = row.SalesReturnId,
                        DocumentLineId = rline.SalesReturnLineId,
                        DocumentNo = row.ReturnNo,
                        DocumentDate = today,
                        IsReversal = false,
                        Narration = Limit($"Returned on {row.ReturnNo} (invoice {invoice.InvoiceNo}) : {row.Reason}", 300),
                        CreatedBy = userId,
                        CreatedDate = now
                    });

                batch.QuantityOnHand += part.q;
                batch.QuantityOut -= part.q;
                batch.RemainingValue += part.v;

                // A closed batch opens again
                if (batch.Status == BatchClosed)
                {
                    batch.Status =
                        batch.QuantityInTransit > 0m
                            ? BatchInTransit
                            : BatchOnHand;
                }

                batch.ModifiedBy = userId;
                batch.ModifiedDate = now;
            }

            //===================================================
            // VAT register : reversal rows of the return (Credit
            // Note, Mushak 6.7).
            // (owner 2027-01-01) the whole VAT and the VAT paid at
            // source, as on the sale; the taxable value is the share
            // of the one on the sale row (the old way when the sale
            // has no row).
            //===================================================

            if (invoice.VatApplicable && (rline.BaseVat != 0m || rline.VatInside != 0m))
            {
                decimal soldValue =
                    await _context
                        .Set<VatRegisterEntity>()
                        .AsNoTracking()
                        .Where(x => x.DocumentType == Page.Prefix
                                    && x.DocumentId == invoice.SalesInvoiceId
                                    && x.DocumentLineId == source.SalesInvoiceLineId
                                    && !x.IsReversal)
                        .Select(x => (decimal?)x.TaxableValue)
                        .FirstOrDefaultAsync()
                    ?? -1m;

                decimal returnValue =
                    soldValue >= 0m && source.Quantity > 0m
                        ? decimal.Round(soldValue * rline.Quantity / source.Quantity, 2, MidpointRounding.AwayFromZero)
                        : rline.LineTotal + rline.CampaignMembershipAmount + rline.SpecialAmount + rline.FractionalShare - rline.VatInside;

                _context.Set<VatRegisterEntity>().Add(
                    new VatRegisterEntity
                    {
                        Direction = "Sale",
                        DocumentType = ReturnPrefix,
                        DocumentId = row.SalesReturnId,
                        DocumentLineId = rline.SalesReturnLineId,
                        DocumentNo = row.ReturnNo,
                        DocumentDate = today,
                        MushakNo = "6.7",
                        MushakDate = today,
                        PartyType = PartyCustomer,
                        PartyCode = Limit(invoice.CustomerCode, 30),
                        PartyName = Limit(invoice.CustomerName, 200),
                        PartyBin = string.Empty,
                        BranchId = invoice.BranchId,
                        ProductType = Page.PageType,
                        ProductId = rline.ProductId,
                        ProductCode = Limit(rline.ProductCode, 40),
                        ProductName = Limit(rline.ProductName, 250),
                        Quantity = rline.Quantity,
                        TaxableValue = returnValue,
                        VatRate = rline.VatRate,
                        VatAmount = rline.VatInside,
                        VatAtSource = rline.BaseVat,
                        VatClaimable = 0m,
                        VatLedgerCode = Limit(vatLedger, 30),
                        IsReversal = true,
                        CreatedBy = userId,
                        CreatedDate = now
                    });
            }

            source.ReturnedQuantity += rline.Quantity;
        }

        group = 30;

        foreach (KeyValuePair<(string Inventory, string Cogs), decimal> pair in costPairs)
        {
            Post(pair.Key.Inventory, pair.Value, 0m, "Goods returned to stock");

            Post(pair.Key.Cogs, 0m, pair.Value, "Cost of sales returned");

            group++;
        }

        // The owner's format : a discount given back beside the
        // customer becomes a group of its own, against its part of
        // the sales
        journal =
            AppCore.Infrastructure.Platform.Accounting.JournalGroupShaper.Shape(
                journal,
                sales.Keys.ToList(),
                ownSales);

        // The accessories that come back with the bike (owner
        // 2026-12-01) : back in stock, the expense taken back - a
        // group of its own after the others
        journal.AddRange(
            await ReturnGiftLinesAsync(
                row,
                invoice,
                rlines,
                journal.Count == 0 ? 90 : Math.Max(journal.Max(x => x.GroupNo) + 1, 90),
                today,
                userId,
                now));

        decimal debitTotal = journal.Sum(x => x.Debit);

        decimal creditTotal = journal.Sum(x => x.Credit);

        if (debitTotal != creditTotal)
        {
            throw new InvalidOperationException(
                $"Sales return {row.ReturnNo} does not balance (debit {debitTotal:N2}, credit {creditTotal:N2}).");
        }

        row.ReturnDate = today;

        TotalReturn(row, rlines);

        await _context.SaveChangesAsync();

        await _postingService.PostAsync(
            new VoucherPostingRequest
            {
                VoucherType = ReturnPrefix,
                VoucherId = row.SalesReturnId,
                VoucherNo = row.ReturnNo,
                VoucherDate = today,
                BranchId = invoice.BranchId,
                PartyType = PartyCustomer,
                PartyCode = invoice.CustomerCode,
                ReferenceNo = Limit(invoice.InvoiceNo, 50),
                Narration = narration,
                Lines = journal
            },
            userId);

        //=======================================================
        // MB : the bikes back in stock; registration, customer
        // file and delivery of each chassis cancelled
        //=======================================================

        if (Page.PageType == "MB")
        {
            foreach (SalesReturnLines rline in rlines)
            {
                TLine source = lines.First(x => x.SalesInvoiceLineId == rline.SalesInvoiceLineId);

                if (source is not IMotorBikeSaleLine bike || (bike.MotorBikeUnitId ?? 0) <= 0)
                {
                    continue;
                }

                long unitId = bike.MotorBikeUnitId!.Value;

                await _context.Database.ExecuteSqlRawAsync(
                    "SELECT 1 FROM \"MotorBikeUnits\" WHERE \"MotorBikeUnitId\" = {0} FOR UPDATE",
                    unitId);

                MotorBikeUnitsEntity unit =
                    await _context.Set<MotorBikeUnitsEntity>().FirstOrDefaultAsync(x => x.MotorBikeUnitId == unitId && !x.IsDeleted)
                    ?? throw new InvalidOperationException($"Chassis {bike.ChassisNo} was not found.");

                if (unit.Status != UnitSold)
                {
                    throw new InvalidOperationException($"Chassis {unit.ChassisNo} is {unit.Status}, not Sold : it cannot be returned.");
                }

                unit.Status = UnitInStock;
                unit.ModifiedBy = userId;
                unit.ModifiedDate = now;

                bike.DeliveryStatus = DeliveryCancelled;

                string why = $"Sales return {row.ReturnNo} : {row.Reason}";

                await RegistrationOnInvoice.CancelForInvoiceAsync(
                    _context,
                    invoice.SalesInvoiceId,
                    invoice.InvoiceNo,
                    why,
                    userId,
                    now,
                    unitId,
                    keepCompanyRegistered: true);

                await AppCore.Infrastructure.Platform.Sales.CustomerFileWriter.CancelForInvoiceAsync(
                    _context,
                    invoice.SalesInvoiceId,
                    invoice.InvoiceNo,
                    userId,
                    now,
                    bike.ChassisNo);

                await AppCore.Infrastructure.Platform.Sales.BikeDeliveryWriter.UndoForInvoiceAsync(
                    _context,
                    invoice.SalesInvoiceId,
                    invoice.InvoiceNo,
                    userId,
                    now,
                    source.SalesInvoiceLineId,
                    why,
                    keepDelivered: true);

                // The bike is ours again : no more a sold bike for
                // Service (2026-12-02)
                await AppCore.Infrastructure.Platform.Sales.ServiceVehicleSaleWriter.StopForInvoiceAsync(
                    _context,
                    invoice.SalesInvoiceId,
                    $"Sales return {row.ReturnNo}",
                    userId,
                    bike.ChassisNo);

                // The membership given with this bike is cancelled
                // (owner 2026-12-04)
                await AppCore.Infrastructure.Platform.Sales.MembershipSaleLink.CancelForInvoiceAsync(
                    _context,
                    invoice.SalesInvoiceId,
                    $"Sales return {row.ReturnNo}",
                    userId,
                    bike.ChassisNo);

                // Its fee was charged on the invoice : credited back
                // to the customer's ledger when the membership was
                // not used (owner 2026-12-04; a Journal Voucher, no
                // cash). Used = no refund.
                if (_journalVouchers != null)
                {
                    await new AppCore.Infrastructure.Configurations.MembershipManagement.MembershipAssignment.MembershipFeesCollectionRepository(_context, _receiptVouchers, _journalVouchers)
                        .RefundForSaleReturnAsync(
                            invoice.SalesInvoiceId,
                            bike.ChassisNo ?? string.Empty,
                            $"Sales return {row.ReturnNo}",
                            invoice.BranchId,
                            userId);
                }

                // The Sales Enquiry of the sale stays Matured : the sale did
                // happen, the return is its own document. Only an invoice
                // Cancel opens it again (owner 2026-12-04)
            }
        }

        row.Status = StatusPosted;
        row.VoucherNo = row.ReturnNo;
        row.PostedBy = userId;
        row.PostedDate = now;
        row.ModifiedBy = userId;
        row.ModifiedDate = now;

        // Exchange (MB) : the returned share of the exchange value
        // is free again on the customer's purchase
        await FreeExchangeOnReturnAsync(row, invoice, userId, now);

        AddReturnHistory(row, "Post", $"Sales Return {verb}",
            $"Sales return {row.ReturnNo} {verb.ToLowerInvariant()} : {row.TotalQuantity:0.##} units, {row.ReturnTotal - row.DeductionAmount:N2} credited to {row.CustomerName}{(row.DeductionAmount > 0m ? $" ({row.ReturnTotal:N2} less deduction {row.DeductionAmount:N2} : {row.DeductionReason})" : string.Empty)}.",
            userId, now);

        AddInvoiceNote(invoice, "Return", "Sales Invoice Returned",
            $"Sales return {row.ReturnNo} posted on invoice {invoice.InvoiceNo} : {ItemsTextOf(rlines)}; {row.ReturnTotal - row.DeductionAmount:N2} credited to the customer{(row.DeductionAmount > 0m ? $" (deduction {row.DeductionAmount:N2})" : string.Empty)}.",
            userId, now);

        await _context.SaveChangesAsync();
    }
}
