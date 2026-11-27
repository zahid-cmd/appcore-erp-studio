//===============================================================
// Namespaces
//===============================================================

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using AppCore.Application.AccountsFinance.VoucherManagement;
using AppCore.Application.Platform.Accounting;
using AppCore.Application.RegistrationManagement.AfterSalesRegistration;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.RegistrationManagement.AfterSalesRegistration;
using AppCore.Domain.Entities.RegistrationManagement.CustomerFile;
using AppCore.Infrastructure.Persistence;

using BranchesEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.Branches;

using CustomerEntity =
    AppCore.Domain.Entities.Settings.ClientSettings.CustomerProfiles;

using SystemConfigEntity =
    AppCore.Domain.Entities.Settings.GeneralSettings.SystemConfigurations;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.RegistrationManagement.AfterSalesRegistration;


//===============================================================
// Ownership Transfers (hand-written page, owner 2026-11-25; NEVER
// run Code Sync for it; OwnershipTransfers_Engine.sql).
//
// The bike : a Tax Token Renewals bike (ours, or an outside one
// added there). One transfer in process per bike.
//
//   Collect   from the new owner, Receipt Voucher, posted :
//                 Dr  cash / bank / MFS (Payment Desk)
//                 Cr  Ownership Transfer Collection Account
//   Pay BRTA  every document ticked; Payment Voucher, posted :
//                 Dr  Ownership Transfer Collection Account (BRTA
//                     fee)
//                 Cr  cash / bank / MFS
//   Completed the new owner everywhere : the bike (Tax Token
//             Renewals) and its Customer File (current owner);
//             Journal Voucher, posted :
//                 Dr  Ownership Transfer Collection Account
//                 Cr  Ownership Transfer Income (service charge)
//   Handed over : the new papers to the new owner or a nominee.
//   Cancel    only while Collected : refunded (Payment Voucher).
//   Undo      one step back; the step's voucher cancelled; taking
//             Completed back gives the bike back to the old owner.
// Ledgers : Posting Setup (OWNERSHIP-COLLECTION, OWNERSHIP-INCOME).
// Numbered as a voucher : OTR-010101-2627-11-00001.
//===============================================================

public class OwnershipTransfersRepository
    : IOwnershipTransfersRepository
{
    private const string SourceName = "Ownership Transfers";

    private const string HistoryModule = "Registration Management";

    private const string HistoryEntity = "OwnershipTransfer";

    public const string ServiceChargeSwitch = "Ownership Transfer : Service Charge";

    private static readonly string[] Modes = { "Cash", "Bank", "MFS" };


    private readonly AppDbContext _context;

    private readonly IReceiptVoucherRepository _receiptVouchers;

    private readonly IPaymentVoucherRepository _paymentVouchers;

    private readonly IJournalVoucherRepository _journalVouchers;

    private readonly IVoucherNumberService _numbers;

    private readonly IPostingLedgerService _postingLedgers;


    public OwnershipTransfersRepository(
        AppDbContext context,
        IReceiptVoucherRepository receiptVouchers,
        IPaymentVoucherRepository paymentVouchers,
        IJournalVoucherRepository journalVouchers,
        IVoucherNumberService numbers,
        IPostingLedgerService postingLedgers)
    {
        _context = context;
        _receiptVouchers = receiptVouchers;
        _paymentVouchers = paymentVouchers;
        _journalVouchers = journalVouchers;
        _numbers = numbers;
        _postingLedgers = postingLedgers;
    }


    private DbSet<OwnershipTransfers> Transfers => _context.Set<OwnershipTransfers>();

    private DbSet<TaxTokenBikes> Bikes => _context.Set<TaxTokenBikes>();


    //===========================================================
    // Helpers
    //===========================================================

    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(6));

    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Day(DateOnly? date) => date.HasValue ? Day(date.Value) : string.Empty;

    private static string Show(DateOnly date) => date.ToString("dd MMM yyyy", CultureInfo.InvariantCulture);

    private static string Money(decimal value) => value.ToString("#,0.00", CultureInfo.InvariantCulture);

    private static string Limit(string? text, int length)
    {
        string value = text ?? string.Empty;

        return value.Length > length ? value.Substring(0, length) : value;
    }

    private static DateOnly DateOf(string? text, string name)
    {
        if (!DateOnly.TryParseExact((text ?? string.Empty).Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
        {
            throw new InvalidOperationException($"{name} is required.");
        }

        return date;
    }

    private static bool IsOpen(string status) =>
        status == OwnershipStates.Collected || status == OwnershipStates.PaidToBrta || status == OwnershipStates.Completed;

    private static string StatusText(string status) =>
        status == OwnershipStates.PaidToBrta ? "BRTA paid"
        : status == OwnershipStates.HandedOver ? "Handed over"
        : status;

    private void AddHistory(string entity, long id, string type, string title, string description, long userId)
    {
        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = HistoryModule,
                EntityName = entity,
                EntityId = id,
                ActivityType = type,
                ActivityTitle = title,
                ActivityDescription = Limit(description, 1000),
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = DateTime.UtcNow
            });
    }

    private async Task<Dictionary<long, string>> BranchNamesAsync() =>
        (await _context.Set<BranchesEntity>().AsNoTracking().Select(x => new { x.BranchId, x.BranchName }).ToListAsync())
        .ToDictionary(x => x.BranchId, x => x.BranchName);

    private async Task<decimal> SettingAsync(string name, decimal fallback)
    {
        var row =
            await _context.Set<SystemConfigEntity>()
                .AsNoTracking()
                .Where(x => !x.IsDeleted && x.ConfigurationName == name)
                .Select(x => new { x.IsEnabled, x.Value })
                .FirstOrDefaultAsync();

        if (row == null || !row.IsEnabled)
        {
            return row == null ? fallback : 0m;
        }

        return decimal.TryParse((row.Value ?? string.Empty).Trim(), NumberStyles.Number, CultureInfo.InvariantCulture, out decimal value) && value >= 0m
            ? value
            : fallback;
    }

    private async Task<string> NextCodeAsync(long branchId, DateOnly date)
    {
        VoucherPeriodDto period = await _numbers.ResolvePeriodAsync(branchId, date);

        string start = $"OTR-{period.BranchDigits}-{period.FinancialYearCode}-{period.PeriodMonth:D2}-";

        List<string> codes =
            await Transfers.AsNoTracking().Where(x => x.Code.StartsWith(start)).Select(x => x.Code).ToListAsync();

        int highest = 0;

        foreach (string code in codes)
        {
            if (int.TryParse(code.Substring(start.Length), out int number) && number > highest)
            {
                highest = number;
            }
        }

        return $"{start}{highest + 1:D5}";
    }

    private static string DocumentsOf(IEnumerable<string>? keys) =>
        string.Join(",",
            OwnershipDocuments.All
                .Select(d => d.Key)
                .Where(k => (keys ?? Enumerable.Empty<string>()).Any(x => string.Equals((x ?? string.Empty).Trim(), k, StringComparison.OrdinalIgnoreCase))));

    private static List<string> Missing(string documents)
    {
        HashSet<string> have =
            documents.Split(',', StringSplitOptions.RemoveEmptyEntries).ToHashSet(StringComparer.OrdinalIgnoreCase);

        return OwnershipDocuments.All.Where(d => !have.Contains(d.Key)).Select(d => d.Name).ToList();
    }

    private static OwnershipTransferRowDto Row(OwnershipTransfers r, TaxTokenBikes? bike, Dictionary<long, string> branches) =>
        new()
        {
            PublicId = r.PublicId,
            Code = r.Code,
            BikePublicId = bike?.PublicId ?? Guid.Empty,
            Status = r.Status,
            BranchId = r.BranchId,
            BranchName = branches.GetValueOrDefault(r.BranchId, string.Empty),
            RegistrationNo = bike?.RegistrationNo ?? string.Empty,
            ChassisNo = bike?.ChassisNo ?? string.Empty,
            ModelName = bike?.ModelName ?? string.Empty,
            TransferDate = Day(r.TransferDate),
            FromCustomerName = r.FromCustomerName,
            FromCustomerPhone = r.FromCustomerPhone,
            ToCustomerName = r.ToCustomerName,
            ToCustomerPhone = r.ToCustomerPhone,
            Documents = r.Documents,
            BrtaFee = r.BrtaFee,
            ServiceCharge = r.ServiceCharge,
            Amount = r.Amount,
            PaymentModes = r.PaymentModes,
            ReceiptVoucherNo = r.ReceiptVoucherNo,
            ReceiptVoucherPublicId = r.ReceiptVoucherPublicId,
            BrtaDate = Day(r.BrtaDate),
            BrtaModes = r.BrtaModes,
            BrtaVoucherNo = r.BrtaVoucherNo,
            BrtaVoucherPublicId = r.BrtaVoucherPublicId,
            CompletedDate = Day(r.CompletedDate),
            ReferenceNo = r.ReferenceNo,
            JournalVoucherNo = r.JournalVoucherNo,
            JournalVoucherPublicId = r.JournalVoucherPublicId,
            HandedOverDate = Day(r.HandedOverDate),
            HandedTo = r.HandedTo,
            HandedToName = r.HandedToName,
            HandedToPhone = r.HandedToPhone,
            RefundVoucherNo = r.RefundVoucherNo,
            RefundVoucherPublicId = r.RefundVoucherPublicId,
            CancelReason = r.CancelReason,
            Remarks = r.Remarks
        };


    //===========================================================
    // The page
    //===========================================================

    public async Task<OwnershipPageDto> GetPageAsync()
    {
        List<OwnershipTransfers> transfers =
            await Transfers.AsNoTracking().OrderByDescending(x => x.TransferDate).ThenByDescending(x => x.TransferId).ToListAsync();

        Dictionary<long, TaxTokenBikes> bikes =
            (await Bikes.AsNoTracking().ToListAsync()).ToDictionary(x => x.TaxTokenBikeId);

        HashSet<long> busy =
            transfers.Where(x => IsOpen(x.Status)).Select(x => x.TaxTokenBikeId).ToHashSet();

        Dictionary<long, string> branches = await BranchNamesAsync();

        return new OwnershipPageDto
        {
            Today = Day(Today()),
            ServiceCharge = await SettingAsync(ServiceChargeSwitch, 1000m),
            Documents = OwnershipDocuments.All.Select(d => new OwnershipDocumentDto { Key = d.Key, Name = d.Name }).ToList(),
            Transfers = transfers.Select(r => Row(r, bikes.GetValueOrDefault(r.TaxTokenBikeId), branches)).ToList(),
            Bikes =
                bikes.Values
                    .Where(b => !b.IsDeleted && !busy.Contains(b.TaxTokenBikeId))
                    .OrderBy(b => b.CustomerName)
                    .Select(
                        b => new OwnershipBikeDto
                        {
                            PublicId = b.PublicId,
                            Source = b.Source,
                            BranchId = b.BranchId,
                            CustomerId = b.CustomerId,
                            CustomerName = b.CustomerName,
                            CustomerPhone = b.CustomerPhone,
                            RegistrationNo = b.RegistrationNo,
                            ChassisNo = b.ChassisNo,
                            ModelName = b.ModelName,
                            TokenExpiry = Day(b.TokenExpiry)
                        })
                    .ToList()
        };
    }

    public async Task<OwnershipTransferRowDto> GetAsync(Guid publicId)
    {
        OwnershipTransfers r =
            await Transfers.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The transfer was not found. Refresh the page.");

        TaxTokenBikes? bike = await Bikes.AsNoTracking().FirstOrDefaultAsync(x => x.TaxTokenBikeId == r.TaxTokenBikeId);

        return Row(r, bike, await BranchNamesAsync());
    }


    //===========================================================
    // Collect
    //===========================================================

    private static decimal Amount2(decimal value, string name)
    {
        if (value < 0m || decimal.Round(value, 2) != value)
        {
            throw new InvalidOperationException($"{name} : 0 or more, at most 2 decimals.");
        }

        return value;
    }

    public async Task<OwnershipTransferRowDto> CollectAsync(CollectOwnershipDto dto, long userId)
    {
        TaxTokenBikes bike =
            await Bikes.FirstOrDefaultAsync(x => x.PublicId == dto.BikePublicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The bike was not found. Refresh the page.");

        if (await Transfers.AnyAsync(x => x.TaxTokenBikeId == bike.TaxTokenBikeId
                                          && (x.Status == OwnershipStates.Collected || x.Status == OwnershipStates.PaidToBrta || x.Status == OwnershipStates.Completed)))
        {
            throw new InvalidOperationException($"{bike.RegistrationNo} has a transfer in process already.");
        }

        CustomerEntity buyer =
            await _context.Set<CustomerEntity>().AsNoTracking().FirstOrDefaultAsync(x => x.CustomerId == dto.ToCustomerId && !x.IsDeleted)
            ?? throw new InvalidOperationException("Pick the new owner.");

        if (buyer.CustomerId == bike.CustomerId)
        {
            throw new InvalidOperationException($"{buyer.CustomerName} owns {bike.RegistrationNo} already.");
        }

        DateOnly date = DateOf(dto.TransferDate, "Date");

        if (date > Today())
        {
            throw new InvalidOperationException("The date cannot be in the future.");
        }

        decimal brta = Amount2(dto.BrtaFee, "BRTA fee");
        decimal service = Amount2(dto.ServiceCharge, "Service charge");

        if (brta <= 0m)
        {
            throw new InvalidOperationException("BRTA fee is required.");
        }

        decimal amount = brta + service;

        List<ReceiptVoucherDebitDto> debits =
            (dto.Debits ?? new List<ReceiptVoucherDebitDto>()).Where(x => x.Amount > 0).ToList();

        if (debits.Count == 0)
        {
            throw new InvalidOperationException("Add the payment (Payment Desk).");
        }

        ReceiptVoucherDebitDto? other =
            debits.FirstOrDefault(x => !Modes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

        if (other != null)
        {
            throw new InvalidOperationException($"Received by Cash, Bank or MFS only ({other.Mode} is not allowed).");
        }

        decimal money = debits.Sum(x => Math.Round(x.Amount, 2));

        if (money != amount)
        {
            throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; the transfer is Tk {Money(amount)}.");
        }

        string collection = (await _postingLedgers.GetLedgerAsync(OwnershipPurposes.Collection)).LedgerCode;

        await _postingLedgers.GetLedgerAsync(OwnershipPurposes.Income);

        string remarks = Limit((dto.Remarks ?? string.Empty).Trim(), 500);

        await using var transaction = await _context.Database.BeginTransactionAsync();

        OwnershipTransfers entity =
            new()
            {
                Code = await NextCodeAsync(bike.BranchId, date),
                TaxTokenBikeId = bike.TaxTokenBikeId,
                BranchId = bike.BranchId,
                Status = OwnershipStates.Collected,
                TransferDate = date,
                FromCustomerId = bike.CustomerId,
                FromCustomerName = Limit(bike.CustomerName, 200),
                FromCustomerPhone = Limit(bike.CustomerPhone, 30),
                ToCustomerId = buyer.CustomerId,
                ToCustomerName = Limit(buyer.CustomerName, 200),
                ToCustomerPhone = Limit(buyer.Phone1, 30),
                Documents = Limit(DocumentsOf(dto.Documents), 300),
                BrtaFee = brta,
                ServiceCharge = service,
                Amount = amount,
                PaymentModes = Limit(string.Join(", ", debits.Select(x => (x.Mode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct()), 60),
                Remarks = remarks,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        Transfers.Add(entity);

        await _context.SaveChangesAsync();

        string who = $"{bike.RegistrationNo} ({bike.ChassisNo}) : {entity.FromCustomerName} to {entity.ToCustomerName}";

        ReceiptVoucherSavedDto voucher =
            await _receiptVouchers.CreatePostedAsync(
                new CreateReceiptVoucherDto
                {
                    VoucherDate = Day(date),
                    BranchId = bike.BranchId,
                    Narration = Limit($"Ownership transfer collected : {who}, Tk {Money(amount)} (BRTA {Money(brta)}, service {Money(service)}) | {entity.Code}{(remarks.Length > 0 ? " | " + remarks : string.Empty)}", 500),
                    Debits = debits,
                    Credits =
                        new List<ReceiptVoucherCreditDto>
                        {
                            new()
                            {
                                LedgerType = "General Ledger",
                                LedgerCode = collection,
                                Amount = amount,
                                ShortNotes = Limit($"Ownership transfer : {bike.RegistrationNo}, chassis {bike.ChassisNo}", 250)
                            }
                        }
                },
                entity.Code,
                userId);

        entity.ReceiptVoucherId = voucher.ReceiptVoucherId;
        entity.ReceiptVoucherPublicId = voucher.PublicId;
        entity.ReceiptVoucherNo = Limit(voucher.VoucherNo, 30);

        AddHistory(HistoryEntity, entity.TransferId, "Create", "Ownership Transfer Collected",
            $"{entity.Code} : {who}, Tk {Money(amount)} collected (Receipt Voucher {entity.ReceiptVoucherNo}).", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return Row(entity, bike, await BranchNamesAsync());
    }


    //===========================================================
    // Steps
    //===========================================================

    private async Task<(OwnershipTransfers Transfer, TaxTokenBikes Bike)> LoadAsync(Guid publicId)
    {
        OwnershipTransfers entity =
            await Transfers.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The transfer was not found. Refresh the page.");

        TaxTokenBikes bike =
            await Bikes.FirstOrDefaultAsync(x => x.TaxTokenBikeId == entity.TaxTokenBikeId)
            ?? throw new KeyNotFoundException($"The bike of {entity.Code} was not found.");

        return (entity, bike);
    }

    private static DateOnly StepDate(string? text, DateOnly notBefore, string what)
    {
        DateOnly date = DateOf(text, "Date");

        if (date > Today())
        {
            throw new InvalidOperationException("The date cannot be in the future.");
        }

        if (date < notBefore)
        {
            throw new InvalidOperationException($"The date cannot be before {what} ({Show(notBefore)}).");
        }

        return date;
    }

    private static List<PaymentVoucherCreditDto> CreditsOf(PayTaxTokenDto dto, decimal amount, string what)
    {
        List<PaymentVoucherCreditDto> credits =
            (dto.Credits ?? new List<PaymentVoucherCreditDto>()).Where(x => x.Amount > 0).ToList();

        if (credits.Count == 0)
        {
            throw new InvalidOperationException("Add the payment (Payment Desk).");
        }

        PaymentVoucherCreditDto? other =
            credits.FirstOrDefault(x => !Modes.Contains((x.Mode ?? string.Empty).Trim(), StringComparer.OrdinalIgnoreCase));

        if (other != null)
        {
            throw new InvalidOperationException($"Paid by Cash, Bank or MFS only ({other.Mode} is not allowed).");
        }

        decimal money = credits.Sum(x => Math.Round(x.Amount, 2));

        if (money != amount)
        {
            throw new InvalidOperationException($"The payment modes add up to Tk {Money(money)}; {what} is Tk {Money(amount)}.");
        }

        return credits;
    }

    private async Task<PaymentVoucherSavedDto> PayOutAsync(
        OwnershipTransfers entity, TaxTokenBikes bike, DateOnly date, decimal amount,
        List<PaymentVoucherCreditDto> credits, string narration, long userId)
    {
        string collection = (await _postingLedgers.GetLedgerAsync(OwnershipPurposes.Collection)).LedgerCode;

        return await _paymentVouchers.CreatePostedAsync(
            new CreatePaymentVoucherDto
            {
                VoucherDate = Day(date),
                BranchId = entity.BranchId,
                Narration = Limit(narration, 500),
                Debits =
                    new List<PaymentVoucherDebitDto>
                    {
                        new()
                        {
                            LedgerType = "General Ledger",
                            LedgerCode = collection,
                            Amount = amount,
                            ShortNotes = Limit($"Ownership transfer : {bike.RegistrationNo}, chassis {bike.ChassisNo} | {entity.Code}", 250)
                        }
                    },
                Credits = credits
            },
            SourceName,
            entity.Code,
            userId);
    }

    public async Task SetDocumentsAsync(Guid publicId, OwnershipDocumentsDto dto, long userId)
    {
        var (entity, _) = await LoadAsync(publicId);

        if (entity.Status != OwnershipStates.Collected)
        {
            throw new InvalidOperationException($"{entity.Code} is {StatusText(entity.Status)} : the documents are fixed once BRTA is paid.");
        }

        entity.Documents = Limit(DocumentsOf(dto.Documents), 300);
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        await _context.SaveChangesAsync();
    }

    public async Task PayBrtaAsync(Guid publicId, PayTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(publicId);

        if (entity.Status != OwnershipStates.Collected)
        {
            throw new InvalidOperationException($"{entity.Code} is {StatusText(entity.Status)} : BRTA is paid once, after the collection.");
        }

        List<string> missing = Missing(entity.Documents);

        if (missing.Count > 0)
        {
            throw new InvalidOperationException($"{entity.Code} : the documents are not complete ({string.Join(", ", missing)}).");
        }

        DateOnly date = StepDate(dto.Date, entity.TransferDate, "the collection");

        List<PaymentVoucherCreditDto> credits = CreditsOf(dto, entity.BrtaFee, "the BRTA payment");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        PaymentVoucherSavedDto voucher =
            await PayOutAsync(entity, bike, date, entity.BrtaFee, credits,
                $"Ownership transfer paid to BRTA : {bike.RegistrationNo}, {entity.FromCustomerName} to {entity.ToCustomerName}, Tk {Money(entity.BrtaFee)} | {entity.Code}",
                userId);

        entity.Status = OwnershipStates.PaidToBrta;
        entity.BrtaDate = date;
        entity.BrtaModes = Limit(string.Join(", ", credits.Select(x => (x.Mode ?? string.Empty).Trim()).Where(x => x.Length > 0).Distinct()), 60);
        entity.BrtaVoucherId = voucher.PaymentVoucherId;
        entity.BrtaVoucherPublicId = voucher.PublicId;
        entity.BrtaVoucherNo = Limit(voucher.VoucherNo, 30);
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.TransferId, "Update", "Ownership Transfer : BRTA Paid",
            $"{entity.Code} : Tk {Money(entity.BrtaFee)} paid to BRTA (Payment Voucher {entity.BrtaVoucherNo}).", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    // The owner of the bike : its Tax Token record and its Customer
    // File (current owner)
    private async Task MoveOwnerAsync(OwnershipTransfers entity, TaxTokenBikes bike, long fromId, long toId, string toName, string toPhone, string note, long userId)
    {
        DateTime now = DateTime.UtcNow;

        bike.CustomerId = toId;
        bike.CustomerName = Limit(toName, 200);
        bike.CustomerPhone = Limit(toPhone, 30);
        bike.ModifiedBy = userId;
        bike.ModifiedDate = now;

        string chassis = (bike.ChassisNo ?? string.Empty).Trim().ToUpperInvariant();

        List<CustomerFiles> files =
            await _context.Set<CustomerFiles>()
                .Where(x => !x.IsDeleted && x.Status != "Cancelled" && x.ChassisNo.ToUpper() == chassis && x.CurrentCustomerId == fromId)
                .ToListAsync();

        foreach (CustomerFiles file in files)
        {
            file.CurrentCustomerId = toId;
            file.ModifiedBy = userId;
            file.ModifiedDate = now;

            AddHistory("CustomerFile", file.CustomerFileId, "Update", "Ownership Transfer", $"{file.CustomerFileNo} : {note}", userId);
        }
    }

    public async Task CompleteAsync(Guid publicId, CompleteOwnershipDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(publicId);

        if (entity.Status != OwnershipStates.PaidToBrta)
        {
            throw new InvalidOperationException($"{entity.Code} is {StatusText(entity.Status)} : it is completed after BRTA is paid.");
        }

        if (bike.CustomerId != entity.FromCustomerId)
        {
            throw new InvalidOperationException($"{bike.RegistrationNo} no longer belongs to {entity.FromCustomerName} : check the bike before completing.");
        }

        DateOnly date = StepDate(dto.Date, entity.BrtaDate ?? entity.TransferDate, "the BRTA payment");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        if (entity.ServiceCharge > 0m)
        {
            string collection = (await _postingLedgers.GetLedgerAsync(OwnershipPurposes.Collection)).LedgerCode;
            string income = (await _postingLedgers.GetLedgerAsync(OwnershipPurposes.Income)).LedgerCode;

            string note = Limit($"Ownership transfer service charge : {bike.RegistrationNo}, chassis {bike.ChassisNo} | {entity.Code}", 250);

            JournalVoucherSavedDto voucher =
                await _journalVouchers.CreatePostedAsync(
                    new CreateJournalVoucherDto
                    {
                        VoucherDate = Day(date),
                        BranchId = entity.BranchId,
                        Narration = Limit($"Ownership transfer completed : {bike.RegistrationNo}, {entity.FromCustomerName} to {entity.ToCustomerName}; service charge Tk {Money(entity.ServiceCharge)} | {entity.Code}", 500),
                        Lines =
                            new List<JournalVoucherLineDto>
                            {
                                new() { Side = "Debit", GroupNo = 1, LedgerType = "General Ledger", LedgerCode = collection, Amount = entity.ServiceCharge, ShortNotes = note },
                                new() { Side = "Credit", GroupNo = 1, LedgerType = "General Ledger", LedgerCode = income, Amount = entity.ServiceCharge, ShortNotes = note }
                            }
                    },
                    entity.Code,
                    userId);

            entity.JournalVoucherId = voucher.JournalVoucherId;
            entity.JournalVoucherPublicId = voucher.PublicId;
            entity.JournalVoucherNo = Limit(voucher.VoucherNo, 30);
        }

        await MoveOwnerAsync(entity, bike, entity.FromCustomerId, entity.ToCustomerId, entity.ToCustomerName, entity.ToCustomerPhone,
            $"owner {entity.FromCustomerName} -> {entity.ToCustomerName} ({entity.Code}).", userId);

        entity.Status = OwnershipStates.Completed;
        entity.CompletedDate = date;
        entity.ReferenceNo = Limit((dto.ReferenceNo ?? string.Empty).Trim().ToUpperInvariant(), 60);
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.TransferId, "Update", "Ownership Transfer Completed",
            $"{entity.Code} : {bike.RegistrationNo} now belongs to {entity.ToCustomerName}"
            + (entity.JournalVoucherNo.Length > 0 ? $"; service charge to income (Journal Voucher {entity.JournalVoucherNo})." : "."),
            userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task HandOverAsync(Guid publicId, HandOverTaxTokenDto dto, long userId)
    {
        var (entity, _) = await LoadAsync(publicId);

        if (entity.Status != OwnershipStates.Completed)
        {
            throw new InvalidOperationException($"{entity.Code} is {StatusText(entity.Status)} : the papers are handed over once it is completed.");
        }

        DateOnly date = StepDate(dto.Date, entity.CompletedDate ?? entity.TransferDate, "the completion");

        string to = string.Equals((dto.HandedTo ?? string.Empty).Trim(), "Nominee", StringComparison.OrdinalIgnoreCase) ? "Nominee" : "Customer";

        string name = Limit((dto.Name ?? string.Empty).Trim(), 150);
        string phone = Limit((dto.Phone ?? string.Empty).Trim(), 30);

        if (to == "Nominee" && name.Length == 0)
        {
            throw new InvalidOperationException("The nominee's name is required.");
        }

        entity.Status = OwnershipStates.HandedOver;
        entity.HandedOverDate = date;
        entity.HandedTo = to;
        entity.HandedToName = to == "Customer" && name.Length == 0 ? Limit(entity.ToCustomerName, 150) : name;
        entity.HandedToPhone = to == "Customer" && phone.Length == 0 ? Limit(entity.ToCustomerPhone, 30) : phone;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.TransferId, "Update", "Ownership Transfer Handed Over",
            $"{entity.Code} : the papers handed over to {entity.HandedToName} ({to}) on {Show(date)}.", userId);

        await _context.SaveChangesAsync();
    }

    public async Task CancelAsync(Guid publicId, PayTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(publicId);

        if (entity.Status != OwnershipStates.Collected)
        {
            throw new InvalidOperationException(
                entity.Status == OwnershipStates.Cancelled
                    ? $"{entity.Code} is cancelled already."
                    : $"{entity.Code} is {StatusText(entity.Status)} : BRTA is paid, the transfer is no longer cancelled (take the BRTA payment back first).");
        }

        string reason = (dto.Reason ?? string.Empty).Trim();

        if (reason.Length < 5 || reason.Length > 300)
        {
            throw new InvalidOperationException("Why is it cancelled? (5 to 300 characters)");
        }

        DateOnly date = StepDate(dto.Date, entity.TransferDate, "the collection");

        List<PaymentVoucherCreditDto> credits = CreditsOf(dto, entity.Amount, "the refund");

        await using var transaction = await _context.Database.BeginTransactionAsync();

        PaymentVoucherSavedDto voucher =
            await PayOutAsync(entity, bike, date, entity.Amount, credits,
                $"Ownership transfer refunded : {bike.RegistrationNo}, {entity.ToCustomerName}, Tk {Money(entity.Amount)} | {entity.Code} | {reason}",
                userId);

        entity.Status = OwnershipStates.Cancelled;
        entity.RefundVoucherId = voucher.PaymentVoucherId;
        entity.RefundVoucherPublicId = voucher.PublicId;
        entity.RefundVoucherNo = Limit(voucher.VoucherNo, 30);
        entity.CancelReason = Limit(reason, 300);
        entity.CancelledBy = userId;
        entity.CancelledDate = DateTime.UtcNow;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.TransferId, "Cancel", "Ownership Transfer Cancelled",
            $"{entity.Code} : cancelled, Tk {Money(entity.Amount)} refunded (Payment Voucher {entity.RefundVoucherNo}). Reason : {reason}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task UndoAsync(Guid publicId, UndoTaxTokenDto dto, long userId)
    {
        var (entity, bike) = await LoadAsync(publicId);

        string reason = (dto.Reason ?? string.Empty).Trim();

        if (reason.Length < 5 || reason.Length > 300)
        {
            throw new InvalidOperationException("Why is the step taken back? (5 to 300 characters)");
        }

        string note = $"{entity.Code} : {reason}";

        await using var transaction = await _context.Database.BeginTransactionAsync();

        string title;
        string text;

        if (entity.Status == OwnershipStates.HandedOver)
        {
            entity.Status = OwnershipStates.Completed;
            entity.HandedOverDate = null;
            entity.HandedTo = string.Empty;
            entity.HandedToName = string.Empty;
            entity.HandedToPhone = string.Empty;

            title = "Ownership Transfer : Handover Taken Back";
            text = $"{entity.Code} : the handover is taken back. Reason : {reason}";
        }
        else if (entity.Status == OwnershipStates.Completed)
        {
            if (bike.CustomerId != entity.ToCustomerId)
            {
                throw new InvalidOperationException($"{bike.RegistrationNo} has moved on since (another transfer) : take that back first.");
            }

            if (entity.JournalVoucherId != null)
            {
                await _journalVouchers.CancelAsync(
                    entity.JournalVoucherId.Value,
                    new CancelJournalVoucherDto { CancelDate = string.Empty, Reason = Limit(note, 500) },
                    userId);
            }

            await MoveOwnerAsync(entity, bike, entity.ToCustomerId, entity.FromCustomerId, entity.FromCustomerName, entity.FromCustomerPhone,
                $"owner back to {entity.FromCustomerName} ({entity.Code} taken back).", userId);

            title = "Ownership Transfer : Completion Taken Back";
            text = $"{entity.Code} : the completion is taken back, {bike.RegistrationNo} belongs to {entity.FromCustomerName} again"
                   + (entity.JournalVoucherNo.Length > 0 ? $", Journal Voucher {entity.JournalVoucherNo} cancelled" : string.Empty)
                   + $". Reason : {reason}";

            entity.Status = OwnershipStates.PaidToBrta;
            entity.CompletedDate = null;
            entity.ReferenceNo = string.Empty;
            entity.JournalVoucherId = null;
            entity.JournalVoucherPublicId = null;
            entity.JournalVoucherNo = string.Empty;
        }
        else if (entity.Status == OwnershipStates.PaidToBrta)
        {
            if (entity.BrtaVoucherId != null)
            {
                await _paymentVouchers.CancelBySourceAsync(
                    entity.BrtaVoucherId.Value,
                    new CancelPaymentVoucherDto { CancelDate = Day(Today()), Reason = Limit(note, 500) },
                    userId);
            }

            title = "Ownership Transfer : BRTA Payment Taken Back";
            text = $"{entity.Code} : the BRTA payment is taken back (Payment Voucher {entity.BrtaVoucherNo} cancelled). Reason : {reason}";

            entity.Status = OwnershipStates.Collected;
            entity.BrtaDate = null;
            entity.BrtaModes = string.Empty;
            entity.BrtaVoucherId = null;
            entity.BrtaVoucherPublicId = null;
            entity.BrtaVoucherNo = string.Empty;
        }
        else
        {
            throw new InvalidOperationException(
                entity.Status == OwnershipStates.Collected
                    ? $"{entity.Code} is only collected : cancel it (the money refunded) instead."
                    : $"{entity.Code} is cancelled : nothing to take back.");
        }

        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(HistoryEntity, entity.TransferId, "Update", title, text, userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }
}
