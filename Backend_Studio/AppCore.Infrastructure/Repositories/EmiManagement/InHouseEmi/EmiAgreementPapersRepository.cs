//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.EmiManagement.InHouseEmi;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.EmiManagement.InHouseEmi;
using AppCore.Domain.Entities.SalesOperations.MotorBikeSales;
using AppCore.Domain.Entities.Settings.ClientSettings;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;

//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.EmiManagement.InHouseEmi;

//===============================================================
// EMI Agreement Papers Repository (2026-11-26) : EMI Agreements >
// tab "Agreement".
//
//   List   every In-House EMI agreement with the status of its
//          paper : Not prepared / Prepared / Printed
//   Get    the paper of one agreement, with everything the form
//          and the print need : the sale's figures, the bike, the
//          instalments, the settings (EMI Configuration) and the
//          clauses (Terms & Conditions, operation EMAG)
//          Not saved yet : the customer's details come from the
//          customer profile, the witnesses from the last paper of
//          the same branch
//          Who signs for the company : of the agreement's branch
//          (EMI Configuration > Agreement Paper)
//   Save   the typed details and the cheques. What the customer
//          profile does not have yet (father's and mother's name,
//          NID, address)
//          is saved back to it (never for a walk-in customer)
//   Printed  counts a print
//
// A cheque's status posts nothing to accounts.
//===============================================================

public class EmiAgreementPapersRepository
    : IEmiAgreementPapersRepository
{
    private readonly AppDbContext _context;

    public const string PaperNotPrepared = "Not prepared";
    public const string PaperPrepared = "Prepared";
    public const string PaperPrinted = "Printed";
    public const string PaperSigned = "Signed";

    public const string ChequeInHand = "InHand";

    private static readonly string[] ChequeTypes =
        { "Instalment", "Total", "Blank" };

    private static readonly string[] ChequeStatuses =
        { ChequeInHand, "Returned", "Deposited", "Bounced" };

    // EMI Setup > EMI Configuration (EmiConfiguration_Setup.sql)
    private const string SwitchChargeWord = "CFG-EMI-0011";
    private const string SwitchPaperSize = "CFG-EMI-0012";
    private const string SwitchTopBlank = "CFG-EMI-0013";
    private const string SwitchBottomBlank = "CFG-EMI-0014";

    // The plain Bangla word for interest (the switch is off)
    private const string PlainInterestWord = "সুদ";

    // Terms & Conditions : the operation of the clauses
    private const string ClauseOperation = "EMAG";

    private const int MaxCheques = 80;

    public EmiAgreementPapersRepository(
        AppDbContext context)
    {
        _context = context;
    }

    private static string Date(DateOnly value) =>
        value.ToString("yyyy-MM-dd");

    private static string Date(DateOnly? value) =>
        value.HasValue ? Date(value.Value) : string.Empty;

    private static DateOnly? ParseDate(string? value) =>
        DateOnly.TryParseExact((value ?? string.Empty).Trim(), "yyyy-MM-dd", out DateOnly date)
            ? date
            : null;

    private static string Cut(string? value, int length)
    {
        string text = (value ?? string.Empty).Trim();

        return text.Length > length ? text.Substring(0, length) : text;
    }

    private static string FirstText(params string?[] values) =>
        values.Select(x => (x ?? string.Empty).Trim()).FirstOrDefault(x => x.Length > 0) ?? string.Empty;

    private static string PaperStatus(EmiAgreementPapers? paper) =>
        paper == null
            ? PaperNotPrepared
            : paper.IsSigned ? PaperSigned
            : paper.PrintCount > 0 ? PaperPrinted : PaperPrepared;

    private static string MethodSwitch(string method) =>
        method switch
        {
            "Flat" => "CFG-EMI-0001",
            "Reducing" => "CFG-EMI-0002",
            "LumpSum" => "CFG-EMI-0003",
            _ => "CFG-EMI-0004"
        };

    private async Task<EmiAgreements> AgreementAsync(Guid publicId, bool tracked = false)
    {
        IQueryable<EmiAgreements> query = _context.Set<EmiAgreements>();

        if (!tracked)
        {
            query = query.AsNoTracking();
        }

        return await query.FirstOrDefaultAsync(x => x.PublicId == publicId)
            ?? throw new KeyNotFoundException("The EMI agreement was not found.");
    }


    //===========================================================
    // List
    //===========================================================

    public async Task<List<EmiAgreementPaperRowDto>> GetListAsync()
    {
        var agreements =
            await _context.Set<EmiAgreements>().AsNoTracking()
                .OrderByDescending(x => x.EmiAgreementId)
                .Select(x => new
                {
                    x.EmiAgreementId,
                    x.PublicId,
                    x.AgreementNo,
                    x.AgreementDate,
                    x.InvoiceNo,
                    x.CustomerName,
                    x.CustomerPhone,
                    x.Status
                })
                .ToListAsync();

        Dictionary<long, EmiAgreementPapers> papers =
            (await _context.Set<EmiAgreementPapers>().AsNoTracking().ToListAsync())
                .GroupBy(x => x.EmiAgreementId)
                .ToDictionary(g => g.Key, g => g.First());

        var cheques =
            (await _context.Set<EmiAgreementCheques>().AsNoTracking()
                .Select(x => new { x.EmiAgreementId, x.Status })
                .ToListAsync())
                .GroupBy(x => x.EmiAgreementId)
                .ToDictionary(
                    g => g.Key,
                    g => new { Count = g.Count(), InHand = g.Count(x => x.Status == ChequeInHand) });

        return agreements
            .Select(a =>
            {
                papers.TryGetValue(a.EmiAgreementId, out EmiAgreementPapers? paper);
                cheques.TryGetValue(a.EmiAgreementId, out var count);

                return new EmiAgreementPaperRowDto
                {
                    PublicId = a.PublicId,
                    AgreementNo = a.AgreementNo,
                    AgreementDate = Date(a.AgreementDate),
                    InvoiceNo = a.InvoiceNo,
                    CustomerName = a.CustomerName,
                    CustomerPhone = a.CustomerPhone,
                    GuarantorName = paper?.GuarantorName ?? string.Empty,
                    AgreementStatus = a.Status,
                    PaperStatus = PaperStatus(paper),
                    PrintCount = paper?.PrintCount ?? 0,
                    ChequeCount = count?.Count ?? 0,
                    ChequesInHand = count?.InHand ?? 0
                };
            })
            .ToList();
    }


    //===========================================================
    // One paper
    //===========================================================

    public async Task<EmiAgreementPaperDto> GetAsync(Guid agreementPublicId)
    {
        EmiAgreements a = await AgreementAsync(agreementPublicId);

        EmiAgreementPapers? paper =
            await _context.Set<EmiAgreementPapers>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.EmiAgreementId == a.EmiAgreementId);

        CustomerProfiles? customer =
            await _context.Set<CustomerProfiles>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.CustomerId == a.CustomerId);

        string branchAddress =
            await _context.Set<Branches>().AsNoTracking()
                .Where(x => x.BranchId == a.BranchId)
                .Select(x => x.Address)
                .FirstOrDefaultAsync() ?? string.Empty;

        // Who signs for the company : by branch
        EmiAgreementSignatories? signatory =
            await _context.Set<EmiAgreementSignatories>().AsNoTracking()
                .FirstOrDefaultAsync(x => x.BranchId == a.BranchId);

        // Not saved yet : the witnesses of the last paper of the
        // same branch
        EmiAgreementPapers? last = null;

        if (paper == null)
        {
            last =
                await
                (
                    from p in _context.Set<EmiAgreementPapers>().AsNoTracking()
                    join g in _context.Set<EmiAgreements>().AsNoTracking()
                        on p.EmiAgreementId equals g.EmiAgreementId
                    where g.BranchId == a.BranchId
                    orderby p.ModifiedDate ?? p.CreatedDate descending
                    select p
                )
                .FirstOrDefaultAsync();
        }

        EmiAgreementPaperDto dto =
            new()
            {
                PublicId = a.PublicId,
                AgreementNo = a.AgreementNo,
                AgreementDate = Date(a.AgreementDate),
                AgreementStatus = a.Status,
                BranchName = a.BranchName,
                BranchAddress = branchAddress,
                InvoiceNo = a.InvoiceNo,
                CustomerCode = a.CustomerCode,
                CustomerName = a.CustomerName,
                CustomerPhone = a.CustomerPhone,
                PlanName = a.PlanName,

                InterestMethod = a.InterestMethod,
                InterestRate = a.InterestRate,
                PenaltyType = a.PenaltyType,
                PenaltyValue = a.PenaltyValue,
                GraceDays = a.GraceDays,
                RebatePercent = a.RebatePercent,

                InvoiceTotal = a.InvoiceTotal,
                DownPayment = a.DownPayment,
                FinancedAmount = a.FinancedAmount,
                Months = a.Months,
                InstalmentAmount = a.InstalmentAmount,
                InterestTotal = a.InterestTotal,
                TotalPayable = a.FinancedAmount + a.InterestTotal,
                FirstDueDate = Date(a.FirstDueDate),
                LastDueDate = Date(a.LastDueDate),

                IsPrepared = paper != null,
                PaperStatus = PaperStatus(paper),
                PrintCount = paper?.PrintCount ?? 0,
                IsSigned = paper?.IsSigned ?? false,
                SignedDate = paper?.SignedDate?.AddHours(6).ToString("yyyy-MM-dd HH:mm") ?? string.Empty,
                SignRequired = await EmiAgreementWriter.SwitchOnAsync(_context, EmiAgreementWriter.SwitchPaperBeforeApproval, false),

                // (what the paper does not say comes from the
                // customer's profile)
                CustomerFatherName = FirstText(paper?.CustomerFatherName, customer?.FatherName),
                CustomerMotherName = FirstText(paper?.CustomerMotherName, customer?.MotherName),
                CustomerNidNo = FirstText(paper?.CustomerNidNo, customer?.NidNo),
                CustomerAddress = FirstText(paper?.CustomerAddress, customer?.PresentAddress, customer?.PermanentAddress),

                GuarantorName = paper?.GuarantorName ?? string.Empty,
                GuarantorFatherName = paper?.GuarantorFatherName ?? string.Empty,
                GuarantorMotherName = paper?.GuarantorMotherName ?? string.Empty,
                GuarantorNidNo = paper?.GuarantorNidNo ?? string.Empty,
                GuarantorAddress = paper?.GuarantorAddress ?? string.Empty,
                GuarantorPhone = paper?.GuarantorPhone ?? string.Empty,
                GuarantorRelation = paper?.GuarantorRelation ?? string.Empty,

                Witness1Name = (paper ?? last)?.Witness1Name ?? string.Empty,
                Witness1Address = (paper ?? last)?.Witness1Address ?? string.Empty,
                Witness1Phone = (paper ?? last)?.Witness1Phone ?? string.Empty,
                Witness2Name = (paper ?? last)?.Witness2Name ?? string.Empty,
                Witness2Address = (paper ?? last)?.Witness2Address ?? string.Empty,
                Witness2Phone = (paper ?? last)?.Witness2Phone ?? string.Empty,
                Witness3Name = (paper ?? last)?.Witness3Name ?? string.Empty,
                Witness3Address = (paper ?? last)?.Witness3Address ?? string.Empty,
                Witness3Phone = (paper ?? last)?.Witness3Phone ?? string.Empty,

                SignatoryName = signatory?.SignatoryName ?? string.Empty,
                SignatoryTitle = signatory?.SignatoryTitle ?? string.Empty,

                // (the language of the showroom : EMI Configuration >
                // Agreement Paper)
                Language = Language(signatory?.PaperLanguage)
            };

        // The bike(s) of the sale
        if (string.Equals(a.InvoicePageType, "MB", StringComparison.OrdinalIgnoreCase))
        {
            dto.Bikes =
                (await _context.Set<SalesInvoicesMbLines>().AsNoTracking()
                    .Where(x => x.SalesInvoiceId == a.InvoiceId)
                    .OrderBy(x => x.LineNo)
                    .Select(x => new { x.ProductName, x.ColorName, x.ChassisNo, x.EngineNo })
                    .ToListAsync())
                .Where(x => !string.IsNullOrWhiteSpace(x.ChassisNo) || !string.IsNullOrWhiteSpace(x.EngineNo))
                .Select(x => new EmiAgreementPaperBikeDto
                {
                    Model = x.ProductName ?? string.Empty,
                    Colour = x.ColorName ?? string.Empty,
                    ChassisNo = x.ChassisNo ?? string.Empty,
                    EngineNo = x.EngineNo ?? string.Empty
                })
                .ToList();
        }

        // The schedule (what was replaced by a reschedule is left out)
        dto.Instalments =
            (await _context.Set<EmiAgreementInstalments>().AsNoTracking()
                .Where(x => x.EmiAgreementId == a.EmiAgreementId
                            && x.Status != EmiAgreementWriter.InstalmentRescheduled)
                .OrderBy(x => x.InstalmentNo)
                .Select(x => new { x.InstalmentNo, x.DueDate, x.Amount })
                .ToListAsync())
            .Select(x => new EmiAgreementPaperInstalmentDto
            {
                InstalmentNo = x.InstalmentNo,
                DueDate = Date(x.DueDate),
                Amount = x.Amount
            })
            .ToList();

        dto.Cheques =
            (await _context.Set<EmiAgreementCheques>().AsNoTracking()
                .Where(x => x.EmiAgreementId == a.EmiAgreementId)
                .OrderBy(x => x.LineNo)
                .ToListAsync())
            .Select(x => new EmiAgreementChequeDto
            {
                ChequeType = x.ChequeType,
                BankName = x.BankName,
                ChequeNo = x.ChequeNo,
                ChequeDate = Date(x.ChequeDate),
                Amount = x.Amount,
                Status = x.Status,
                StatusDate = Date(x.StatusDate),
                Remarks = x.Remarks
            })
            .ToList();

        await FillSettingsAsync(dto);

        // Registration in the name of the company (owner 2026-11-26) :
        // its own clause, after the clauses of the set
        if (a.InvoicePageType == "MB"
            && await _context.Set<SalesInvoicesMb>().AsNoTracking()
                .AnyAsync(x => x.SalesInvoiceId == a.InvoiceId && x.EmiRegistrationIn == "Company"))
        {
            dto.Clauses.Add(
                dto.Language == "English"
                    ? "The motorcycle is registered in the name of the company. The buyer uses it as its user until the last installment is paid; after full payment the company transfers the ownership to the buyer. The registration fee and the cost of the transfer are borne by the buyer."
                    : "\u09AE\u09CB\u099F\u09B0\u09B8\u09BE\u0987\u0995\u09C7\u09B2\u099F\u09BF \u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF\u09B0 \u09A8\u09BE\u09AE\u09C7 \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09BF\u09A4 \u09A5\u09BE\u0995\u09AC\u09C7\u0964 \u09B6\u09C7\u09B7 \u0995\u09BF\u09B8\u09CD\u09A4\u09BF \u09AA\u09B0\u09BF\u09B6\u09CB\u09A7 \u09A8\u09BE \u09B9\u0993\u09AF\u09BC\u09BE \u09AA\u09B0\u09CD\u09AF\u09A8\u09CD\u09A4 \u0995\u09CD\u09B0\u09C7\u09A4\u09BE \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0\u0995\u09BE\u09B0\u09C0 \u09B9\u09BF\u09B8\u09C7\u09AC\u09C7 \u098F\u099F\u09BF \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0 \u0995\u09B0\u09AC\u09C7\u09A8; \u09B8\u09AE\u09CD\u09AA\u09C2\u09B0\u09CD\u09A3 \u09AA\u09B0\u09BF\u09B6\u09CB\u09A7\u09C7\u09B0 \u09AA\u09B0 \u0995\u09CB\u09AE\u09CD\u09AA\u09BE\u09A8\u09BF \u09AE\u09BE\u09B2\u09BF\u0995\u09BE\u09A8\u09BE \u0995\u09CD\u09B0\u09C7\u09A4\u09BE\u09B0 \u09A8\u09BE\u09AE\u09C7 \u09B9\u09B8\u09CD\u09A4\u09BE\u09A8\u09CD\u09A4\u09B0 \u0995\u09B0\u09AC\u09C7\u0964 \u09A8\u09BF\u09AC\u09A8\u09CD\u09A7\u09A8 \u09AB\u09BF \u0993 \u09B9\u09B8\u09CD\u09A4\u09BE\u09A8\u09CD\u09A4\u09B0\u09C7\u09B0 \u0996\u09B0\u099A \u0995\u09CD\u09B0\u09C7\u09A4\u09BE \u09AC\u09B9\u09A8 \u0995\u09B0\u09AC\u09C7\u09A8\u0964");
        }

        return dto;
    }

    // "English" or "Bengali" (anything else is Bengali)
    private static string Language(string? value) =>
        string.Equals((value ?? string.Empty).Trim(), "English", StringComparison.OrdinalIgnoreCase)
            ? "English"
            : "Bengali";

    // EMI Configuration and the clauses
    private async Task FillSettingsAsync(EmiAgreementPaperDto dto)
    {
        string methodSwitch = MethodSwitch(dto.InterestMethod);

        string[] codes =
            { methodSwitch, SwitchChargeWord, SwitchPaperSize, SwitchTopBlank, SwitchBottomBlank };

        var switches =
            (await _context.Set<SystemConfigurations>().AsNoTracking()
                .Where(x => codes.Contains(x.ConfigurationCode) && !x.IsDeleted)
                .Select(x => new { x.ConfigurationCode, x.IsEnabled, x.Value })
                .ToListAsync())
            .GroupBy(x => x.ConfigurationCode)
            .ToDictionary(g => g.Key, g => g.First());

        // A number : the value when the switch is on; "off" when it
        // is off; "missing" when the switch does not exist
        int Number(string code, int off, int missing)
        {
            if (!switches.TryGetValue(code, out var row))
            {
                return missing;
            }

            if (!row.IsEnabled)
            {
                return off;
            }

            return int.TryParse((row.Value ?? string.Empty).Trim(), out int number) && number >= 0
                ? number
                : missing;
        }

        string Text(string code, string off, string missing)
        {
            if (!switches.TryGetValue(code, out var row))
            {
                return missing;
            }

            if (!row.IsEnabled)
            {
                return off;
            }

            string value = (row.Value ?? string.Empty).Trim();

            return value.Length > 0 ? value : missing;
        }

        dto.MissedInstalments = Number(methodSwitch, 0, 3);
        dto.ChargeWord = Text(SwitchChargeWord, PlainInterestWord, PlainInterestWord);
        dto.PaperSize =
            string.Equals(Text(SwitchPaperSize, "Legal", "Legal"), "A4", StringComparison.OrdinalIgnoreCase)
                ? "A4"
                : "Legal";
        dto.TopBlankMm = Number(SwitchTopBlank, 0, 115);
        dto.BottomBlankMm = Number(SwitchBottomBlank, 0, 32);

        // (the language of the showroom, set where the paper is read)
        bool english = dto.Language == "English";

        // The clauses : the default set of the operation, else its
        // newest active set
        var set =
            await _context.Set<TermsConditionSets>().AsNoTracking()
                .Where(x => x.OperationCode == ClauseOperation && x.IsActive && !x.IsDeleted)
                .OrderByDescending(x => x.IsDefault)
                .ThenByDescending(x => x.TermsConditionSetId)
                .Select(x => new { x.TermsConditionSetId, x.Code })
                .FirstOrDefaultAsync();

        if (set == null)
        {
            return;
        }

        dto.ClauseSetCode = set.Code;

        dto.Clauses =
            (await _context.Set<TermsConditionLines>().AsNoTracking()
                // an optional clause (Default OFF) is not printed
                .Where(x => x.TermsConditionSetId == set.TermsConditionSetId && x.IsDefault)
                .OrderBy(x => x.LineNo)
                .Select(x => new { x.TextBn, x.TextEn })
                .ToListAsync())
            .Select(x => english ? FirstText(x.TextEn, x.TextBn) : FirstText(x.TextBn, x.TextEn))
            .Where(x => x.Length > 0)
            .ToList();
    }


    //===========================================================
    // Save
    //===========================================================

    public async Task SaveAsync(Guid agreementPublicId, EmiAgreementPaperFieldsDto dto, long userId)
    {
        EmiAgreements a = await AgreementAsync(agreementPublicId);

        // (a cancelled agreement : only while checks are still in
        // hand, so that they can be set as given back)
        if (a.Status == EmiAgreementWriter.StatusCancelled
            && !await _context.Set<EmiAgreementCheques>().AsNoTracking()
                    .AnyAsync(x => x.EmiAgreementId == a.EmiAgreementId && x.Status == ChequeInHand))
        {
            throw new InvalidOperationException($"{a.AgreementNo} is cancelled : its paper cannot be changed.");
        }

        //-------------------------------------------------------
        // The cheques
        //-------------------------------------------------------

        List<EmiAgreementChequeDto> lines = dto.Cheques ?? new();

        if (lines.Count > MaxCheques)
        {
            throw new InvalidOperationException($"At most {MaxCheques} cheques on one agreement.");
        }

        List<EmiAgreementCheques> cheques = new();

        int no = 0;

        foreach (EmiAgreementChequeDto line in lines)
        {
            no++;

            string type =
                ChequeTypes.FirstOrDefault(x => string.Equals(x, (line.ChequeType ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
                ?? throw new InvalidOperationException($"Cheque {no} : choose the type (Installment, Total amount or Blank).");

            string status =
                ChequeStatuses.FirstOrDefault(x => string.Equals(x, (line.Status ?? string.Empty).Trim(), StringComparison.OrdinalIgnoreCase))
                ?? ChequeInHand;

            string chequeNo = Cut(line.ChequeNo, 50);

            if (chequeNo.Length == 0)
            {
                throw new InvalidOperationException($"Cheque {no} : the cheque number is needed.");
            }

            if (Cut(line.BankName, 250).Length == 0)
            {
                throw new InvalidOperationException($"Cheque {no} : the bank is needed.");
            }

            bool blank = type == "Blank";

            decimal amount = blank ? 0 : Math.Round(line.Amount, 2, MidpointRounding.AwayFromZero);

            if (!blank && amount <= 0)
            {
                throw new InvalidOperationException($"Cheque {no} : the amount is needed (a blank cheque has the type Blank).");
            }

            if (cheques.Any(x => string.Equals(x.ChequeNo, chequeNo, StringComparison.OrdinalIgnoreCase)
                                 && string.Equals(x.BankName, Cut(line.BankName, 250), StringComparison.OrdinalIgnoreCase)))
            {
                throw new InvalidOperationException($"Cheque {no} : cheque number {chequeNo} of this bank is entered twice.");
            }

            cheques.Add(
                new EmiAgreementCheques
                {
                    EmiAgreementId = a.EmiAgreementId,
                    LineNo = no,
                    ChequeType = type,
                    BankName = Cut(line.BankName, 250),
                    ChequeNo = chequeNo,
                    ChequeDate = blank ? null : ParseDate(line.ChequeDate),
                    Amount = amount,
                    Status = status,
                    StatusDate = status == ChequeInHand ? null : ParseDate(line.StatusDate),
                    Remarks = Cut(line.Remarks, 250)
                });
        }

        //-------------------------------------------------------
        // The paper
        //-------------------------------------------------------

        DateTime now = DateTime.UtcNow;

        EmiAgreementPapers? paper =
            await _context.Set<EmiAgreementPapers>()
                .FirstOrDefaultAsync(x => x.EmiAgreementId == a.EmiAgreementId);

        bool isNew = paper == null;

        if (paper == null)
        {
            paper =
                new EmiAgreementPapers
                {
                    EmiAgreementId = a.EmiAgreementId,
                    CreatedBy = userId,
                    CreatedDate = now
                };

            _context.Set<EmiAgreementPapers>().Add(paper);
        }
        else
        {
            paper.ModifiedBy = userId;
            paper.ModifiedDate = now;
        }

        paper.CustomerFatherName = Cut(dto.CustomerFatherName, 250);
        paper.CustomerMotherName = Cut(dto.CustomerMotherName, 250);
        paper.CustomerNidNo = Cut(dto.CustomerNidNo, 50);
        paper.CustomerAddress = Cut(dto.CustomerAddress, 500);

        paper.GuarantorName = Cut(dto.GuarantorName, 250);
        paper.GuarantorFatherName = Cut(dto.GuarantorFatherName, 250);
        paper.GuarantorMotherName = Cut(dto.GuarantorMotherName, 250);
        paper.GuarantorNidNo = Cut(dto.GuarantorNidNo, 50);
        paper.GuarantorAddress = Cut(dto.GuarantorAddress, 500);
        paper.GuarantorPhone = Cut(dto.GuarantorPhone, 50);
        paper.GuarantorRelation = Cut(dto.GuarantorRelation, 100);

        paper.Witness1Name = Cut(dto.Witness1Name, 250);
        paper.Witness1Address = Cut(dto.Witness1Address, 500);
        paper.Witness1Phone = Cut(dto.Witness1Phone, 50);
        paper.Witness2Name = Cut(dto.Witness2Name, 250);
        paper.Witness2Address = Cut(dto.Witness2Address, 500);
        paper.Witness2Phone = Cut(dto.Witness2Phone, 50);
        paper.Witness3Name = Cut(dto.Witness3Name, 250);
        paper.Witness3Address = Cut(dto.Witness3Address, 500);
        paper.Witness3Phone = Cut(dto.Witness3Phone, 50);

        _context.Set<EmiAgreementCheques>().RemoveRange(
            await _context.Set<EmiAgreementCheques>()
                .Where(x => x.EmiAgreementId == a.EmiAgreementId)
                .ToListAsync());

        _context.Set<EmiAgreementCheques>().AddRange(cheques);

        //-------------------------------------------------------
        // What the customer's profile does not have yet is saved
        // back to it (never for a walk-in customer : that profile
        // is shared by everyone who walks in)
        //-------------------------------------------------------

        CustomerProfiles? customer =
            await _context.Set<CustomerProfiles>()
                .FirstOrDefaultAsync(x => x.CustomerId == a.CustomerId && !x.IsDeleted);

        if (customer != null && !customer.IsWalkIn)
        {
            bool changed = false;

            if (string.IsNullOrWhiteSpace(customer.FatherName) && paper.CustomerFatherName.Length > 0)
            {
                customer.FatherName = paper.CustomerFatherName;
                changed = true;
            }

            if (string.IsNullOrWhiteSpace(customer.MotherName) && paper.CustomerMotherName.Length > 0)
            {
                customer.MotherName = paper.CustomerMotherName;
                changed = true;
            }

            if (string.IsNullOrWhiteSpace(customer.NidNo) && paper.CustomerNidNo.Length > 0)
            {
                customer.NidNo = paper.CustomerNidNo;
                changed = true;
            }

            if (string.IsNullOrWhiteSpace(customer.PresentAddress) && paper.CustomerAddress.Length > 0)
            {
                customer.PresentAddress = paper.CustomerAddress;
                changed = true;
            }

            if (changed)
            {
                customer.ModifiedBy = userId;
                customer.ModifiedDate = now;
            }
        }

        int inHand = cheques.Count(x => x.Status == ChequeInHand);

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = EmiAgreementWriter.HistoryModule,
                EntityName = EmiAgreementWriter.HistoryEntity,
                EntityId = a.EmiAgreementId,
                ActivityType = isNew ? "Create" : "Update",
                ActivityTitle = isNew ? "Agreement Paper Prepared" : "Agreement Paper Changed",
                ActivityDescription =
                    Cut(
                        $"{a.AgreementNo} : guarantor {(paper.GuarantorName.Length > 0 ? paper.GuarantorName : "-")}, {cheques.Count} cheque(s), {inHand} in hand.",
                        1000),
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Printed
    //===========================================================

    public async Task MarkPrintedAsync(Guid agreementPublicId, long userId)
    {
        EmiAgreements a = await AgreementAsync(agreementPublicId);

        EmiAgreementPapers paper =
            await _context.Set<EmiAgreementPapers>()
                .FirstOrDefaultAsync(x => x.EmiAgreementId == a.EmiAgreementId)
            ?? throw new InvalidOperationException($"{a.AgreementNo} : save the agreement paper first, then print it.");

        DateTime now = DateTime.UtcNow;

        paper.PrintCount++;
        paper.FirstPrintedDate ??= now;
        paper.LastPrintedDate = now;

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = EmiAgreementWriter.HistoryModule,
                EntityName = EmiAgreementWriter.HistoryEntity,
                EntityId = a.EmiAgreementId,
                ActivityType = "Print",
                ActivityTitle = "Agreement Paper Printed",
                ActivityDescription = $"{a.AgreementNo} : print {paper.PrintCount}.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Signed and received : the customer signed the paper and
    // handed over the checks. EMI Configuration says what must be
    // there first : a print, a check, a guarantor. The Sales
    // Invoice is approved / posted only after it.
    //===========================================================

    public async Task MarkSignedAsync(Guid agreementPublicId, long userId)
    {
        EmiAgreements a = await AgreementAsync(agreementPublicId);

        if (a.Status == EmiAgreementWriter.StatusCancelled)
        {
            throw new InvalidOperationException($"{a.AgreementNo} is cancelled : its paper cannot be marked signed.");
        }

        EmiAgreementPapers paper =
            await _context.Set<EmiAgreementPapers>()
                .FirstOrDefaultAsync(x => x.EmiAgreementId == a.EmiAgreementId)
            ?? throw new InvalidOperationException($"{a.AgreementNo} : save the agreement paper first.");

        if (paper.IsSigned)
        {
            return;
        }

        if (paper.PrintCount <= 0
            && await EmiAgreementWriter.SwitchOnAsync(_context, EmiAgreementWriter.SwitchSignedNeedsPrint, true))
        {
            throw new InvalidOperationException($"{a.AgreementNo} : print the agreement paper first; the customer signs the printed paper.");
        }

        if (await EmiAgreementWriter.SwitchOnAsync(_context, EmiAgreementWriter.SwitchSignedNeedsCheck, true)
            && !await _context.Set<EmiAgreementCheques>().AnyAsync(x => x.EmiAgreementId == a.EmiAgreementId))
        {
            throw new InvalidOperationException($"{a.AgreementNo} : enter at least one check taken from the customer (step Checks), then save.");
        }

        if (string.IsNullOrWhiteSpace(paper.GuarantorName)
            && await EmiAgreementWriter.SwitchOnAsync(_context, EmiAgreementWriter.SwitchSignedNeedsGuarantor, false))
        {
            throw new InvalidOperationException($"{a.AgreementNo} : enter the guarantor (step Guarantor), then save.");
        }

        DateTime now = DateTime.UtcNow;

        paper.IsSigned = true;
        paper.SignedBy = userId;
        paper.SignedDate = now;

        _context.ActivityHistories.Add(
            new ActivityHistory
            {
                Module = EmiAgreementWriter.HistoryModule,
                EntityName = EmiAgreementWriter.HistoryEntity,
                EntityId = a.EmiAgreementId,
                ActivityType = "Sign",
                ActivityTitle = "Agreement Paper Signed and Received",
                ActivityDescription = $"{a.AgreementNo} : the paper is signed and the checks are received. Invoice {a.InvoiceNo} can now be approved and posted.",
                PerformedBy = userId,
                PerformedByName = "System",
                PerformedDate = now
            });

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Who signs for the company, by branch (EMI Configuration >
    // Agreement Paper)
    //===========================================================

    // The wings that sell motor bikes (their own business lines)
    private async Task<List<long>> BikeWingIdsAsync() =>
        await _context.Set<WingBusinessLines>().AsNoTracking()
            .Where(x => x.BusinessLine == "Motor Bikes")
            .Select(x => x.WingId)
            .Distinct()
            .ToListAsync();

    public async Task<List<EmiAgreementSignatoryDto>> GetSignatoriesAsync()
    {
        // Only the sales showrooms : the branches of a wing whose
        // own business lines have Motor Bikes (owner 2026-11-26 : a
        // service centre or an accessories shop never makes this
        // agreement)
        List<long> bikeWings = await BikeWingIdsAsync();

        Dictionary<long, string> wingNames =
            await _context.Set<Wings>().AsNoTracking()
                .Where(x => bikeWings.Contains(x.WingId))
                .ToDictionaryAsync(x => x.WingId, x => x.WingName ?? string.Empty);

        var branches =
            await _context.Set<Branches>().AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && bikeWings.Contains(x.WingId))
                .OrderBy(x => x.BranchName)
                .Select(x => new { x.BranchId, x.BranchName, x.WingId, x.Address })
                .ToListAsync();

        Dictionary<long, EmiAgreementSignatories> saved =
            (await _context.Set<EmiAgreementSignatories>().AsNoTracking().ToListAsync())
                .ToDictionary(x => x.BranchId);

        return branches
            .Select(b =>
            {
                saved.TryGetValue(b.BranchId, out EmiAgreementSignatories? row);

                return new EmiAgreementSignatoryDto
                {
                    BranchId = b.BranchId,
                    BranchName = b.BranchName,
                    WingName = wingNames.GetValueOrDefault(b.WingId, string.Empty),
                    BranchAddress = b.Address ?? string.Empty,
                    SignatoryName = row?.SignatoryName ?? string.Empty,
                    SignatoryTitle = row?.SignatoryTitle ?? string.Empty,
                    PaperLanguage = Language(row?.PaperLanguage)
                };
            })
            .ToList();
    }

    public async Task SaveSignatoriesAsync(List<EmiAgreementSignatoryDto> rows, long userId)
    {
        DateTime now = DateTime.UtcNow;

        List<long> bikeWings = await BikeWingIdsAsync();

        List<long> branchIds =
            await _context.Set<Branches>().AsNoTracking()
                .Where(x => !x.IsDeleted && bikeWings.Contains(x.WingId))
                .Select(x => x.BranchId)
                .ToListAsync();

        List<EmiAgreementSignatories> saved =
            await _context.Set<EmiAgreementSignatories>().ToListAsync();

        foreach (EmiAgreementSignatoryDto dto in rows ?? new())
        {
            if (!branchIds.Contains(dto.BranchId))
            {
                continue;
            }

            string name = Cut(dto.SignatoryName, 250);
            string title = Cut(dto.SignatoryTitle, 100);
            string language = Language(dto.PaperLanguage);

            EmiAgreementSignatories? row =
                saved.FirstOrDefault(x => x.BranchId == dto.BranchId);

            if (row == null)
            {
                if (name.Length == 0 && title.Length == 0 && language == "Bengali")
                {
                    continue;
                }

                row = new EmiAgreementSignatories { BranchId = dto.BranchId };

                _context.Set<EmiAgreementSignatories>().Add(row);
                saved.Add(row);
            }
            else if (row.SignatoryName == name && row.SignatoryTitle == title && row.PaperLanguage == language)
            {
                continue;
            }

            row.SignatoryName = name;
            row.SignatoryTitle = title;
            row.PaperLanguage = language;
            row.ModifiedBy = userId;
            row.ModifiedDate = now;
        }

        await _context.SaveChangesAsync();
    }
}
