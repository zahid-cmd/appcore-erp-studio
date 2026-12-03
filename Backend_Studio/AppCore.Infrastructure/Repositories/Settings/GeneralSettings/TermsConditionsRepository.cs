//===============================================================
// Namespaces
//===============================================================

using Microsoft.EntityFrameworkCore;
using AppCore.Application.Settings.GeneralSettings;
using AppCore.Domain.Common;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Infrastructure.Repositories.Settings.GeneralSettings;


//===============================================================
// Terms & Conditions Repository (hand-written page, 2026-11-13;
// NEVER run Code Sync for it)
//
//   Code TC-0001 (deleted rows count, never reused).
//   Title made by the server from the operation's page name and
//   a number : "Sales Invoice - MB 1", "... 2" (numbers count
//   deleted sets too, never reused; not editable).
//   Operation from TermsOperations, fixed once saved (an update
//   cannot change it); at least one line with
//   English text (Bangla optional : the print falls back to the
//   English line).
//   One Default per live, active set of an operation : saving a
//   new Default clears the old one first (same transaction).
//   Lines are written again on every update (posted documents
//   will keep their own copy of the text).
//===============================================================

public class TermsConditionsRepository
    : ITermsConditionsRepository
{
    private const string HistoryModule = "Settings";

    private const string HistoryEntity = "TermsConditions";

    private const int MaxLines = 50;

    // The operations (document types) that print terms. Add new
    // ones here (and in the page's model) : Delivery, Sales
    // Return, Service Job Card ...
    public static readonly (string Code, string Name, string Group)[] TermsOperations =
    {
        ("SIMB", "Sales Invoice - MB", "Sales"),
        ("SISP", "Sales Invoice - SP", "Sales"),
        ("SIAC", "Sales Invoice - AC", "Sales"),
        ("SQMB", "Sales Quotation - MB", "Sales"),
        ("SQSP", "Sales Quotation - SP", "Sales"),
        ("SQAC", "Sales Quotation - AC", "Sales"),
        ("BKMB", "Booking - MB", "Sales"),
        ("BKSP", "Booking - SP", "Sales"),
        ("BKAC", "Booking - AC", "Sales"),
        ("POMB", "Purchase Order - MB", "Procurement"),
        ("POSP", "Purchase Order - SP", "Procurement"),
        ("POAC", "Purchase Order - AC", "Procurement"),
        // Service Operations (2026-11-21)
        ("SVES", "Service Estimate", "Service"),
        ("SVIN", "Service Invoice", "Service"),

        // EMI Management (2026-11-26) : the clauses of the In-House
        // EMI agreement paper (EmiConfiguration_Setup.sql)
        ("EMAG", "EMI Agreement", "EMI"),

        // Resale & Exchange Shop (2026-11-28) : the Sales Invoice of
        // the resale shop (ResaleExchange_Terms.sql)
        ("SIRX", "Sales Invoice - Resale & Exchange", "Resale")
    };

    // Sale types (2026-12-03) : the terms of a sales invoice can be
    // limited to its sale type. MB has the four tabs; SP / AC have
    // no In-House EMI.
    private static readonly string[] AllSaleTypes = { "Cash", "Credit", "CardEmi", "InHouse" };

    public static string[] SaleTypesOf(string? operationCode) =>
        operationCode switch
        {
            "SIMB" => AllSaleTypes,
            "SISP" or "SIAC" => new[] { "Cash", "Credit", "CardEmi" },
            _ => Array.Empty<string>()
        };

    // '' when the operation has no sale types or the value is not one
    private static string CleanSaleType(string operationCode, string? saleType)
    {
        string value = (saleType ?? string.Empty).Trim();

        return SaleTypesOf(operationCode).FirstOrDefault(x => string.Equals(x, value, StringComparison.OrdinalIgnoreCase)) ?? string.Empty;
    }

    // The list a line is saved with : '' = every sale type
    private static string CleanSaleTypes(string operationCode, string? saleTypes)
    {
        string[] allowed = SaleTypesOf(operationCode);

        HashSet<string> asked =
            (saleTypes ?? string.Empty)
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);

        List<string> kept = allowed.Where(asked.Contains).ToList();

        return kept.Count == 0 || kept.Count == allowed.Length ? string.Empty : string.Join(",", kept);
    }

    // true = the line is for the sale type ('' sale type = no filter)
    private static bool ForSaleType(TermsConditionLineDto line, string saleType) =>
        saleType.Length == 0
        || string.IsNullOrWhiteSpace(line.SaleTypes)
        || line.SaleTypes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Contains(saleType, StringComparer.OrdinalIgnoreCase);

    // Page switch "Print Terms & Conditions" of an operation :
    // CFG-TERMS-SIMB ... (TermsConditions_PrintSwitches.sql).
    // OFF = the document prints no terms. Missing = ON.
    private const string PrintSwitchPrefix = "CFG-TERMS-";

    private readonly AppDbContext _context;

    public TermsConditionsRepository(
        AppDbContext context)
    {
        _context = context;
    }

    private DbSet<TermsConditionSets> Sets => _context.Set<TermsConditionSets>();

    private DbSet<TermsConditionLines> Lines => _context.Set<TermsConditionLines>();


    //===========================================================
    // Helpers
    //===========================================================

    public static string OperationName(string? code) =>
        TermsOperations.FirstOrDefault(x => x.Code == code).Name ?? (code ?? string.Empty);

    private static string Clean(string? value) =>
        string.Join(" ", (value ?? string.Empty).Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries));

    private static string Limited(string? value, int max, string label)
    {
        string text = Clean(value);

        if (text.Length > max)
        {
            throw new InvalidOperationException($"{label} cannot be longer than {max} characters.");
        }

        return text;
    }

    private static string NextCode(IEnumerable<string> codes)
    {
        int highest = 0;

        foreach (string code in codes)
        {
            string value = (code ?? string.Empty).Trim();

            if (value.StartsWith("TC-", StringComparison.OrdinalIgnoreCase)
                && int.TryParse(value.Substring(3), out int number)
                && number > highest)
            {
                highest = number;
            }
        }

        return $"TC-{highest + 1:D4}";
    }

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

    // "<operation name> <n>" : n = highest number used by the
    // operation's sets (deleted ones too) + 1
    private static string NextTitle(string operationCode, IEnumerable<string> titles)
    {
        string prefix = OperationName(operationCode) + " ";

        int highest = 0;

        foreach (string title in titles)
        {
            string value = (title ?? string.Empty).Trim();

            if (value.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
                && int.TryParse(value.Substring(prefix.Length), out int number)
                && number > highest)
            {
                highest = number;
            }
        }

        return $"{prefix}{highest + 1}";
    }

    private async Task<List<string>> TitlesOfAsync(string operationCode) =>
        await Sets.AsNoTracking().Where(x => x.OperationCode == operationCode).Select(x => x.Title).ToListAsync();

    private async Task<TermsConditionSets> FindAsync(Guid publicId)
    {
        return await Sets.FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The terms & conditions set was not found.");
    }

    private async Task<TermsConditionSetDto> ReadAsync(TermsConditionSets s)
    {
        List<TermsConditionLines> lines =
            await Lines.AsNoTracking()
                .Where(x => x.TermsConditionSetId == s.TermsConditionSetId)
                .OrderBy(x => x.LineNo).ThenBy(x => x.TermsConditionLineId)
                .ToListAsync();

        return new TermsConditionSetDto
        {
            TermsConditionSetId = s.TermsConditionSetId,
            PublicId = s.PublicId,
            Code = s.Code,
            Title = s.Title,
            OperationCode = s.OperationCode,
            OperationName = OperationName(s.OperationCode),
            IsDefault = s.IsDefault,
            PrintLanguage = CleanLanguage(s.PrintLanguage),
            Note = s.Note,
            IsActive = s.IsActive,
            Lines = lines.Select(l => new TermsConditionLineDto { TextEn = l.TextEn, TextBn = l.TextBn, IsDefault = l.IsDefault, SaleTypes = CleanSaleTypes(s.OperationCode, l.SaleTypes) }).ToList()
        };
    }


    //===========================================================
    // Read
    //===========================================================

    public async Task<List<TermsConditionListItemDto>> GetListAsync()
    {
        List<TermsConditionSets> sets =
            await Sets.AsNoTracking().Where(x => !x.IsDeleted).OrderBy(x => x.Code).ToListAsync();

        List<long> ids = sets.Select(x => x.TermsConditionSetId).ToList();

        var lines =
            await Lines.AsNoTracking()
                .Where(x => ids.Contains(x.TermsConditionSetId))
                .OrderBy(x => x.LineNo)
                .Select(x => new { x.TermsConditionSetId, x.TextEn, x.TextBn })
                .ToListAsync();

        return sets
            .Select(s =>
            {
                var mine = lines.Where(l => l.TermsConditionSetId == s.TermsConditionSetId).ToList();

                string joined = string.Join(" ", mine.Select(l => l.TextEn));

                return new TermsConditionListItemDto
                {
                    PublicId = s.PublicId,
                    Code = s.Code,
                    Title = s.Title,
                    OperationCode = s.OperationCode,
                    OperationName = OperationName(s.OperationCode),
                    LineCount = mine.Count,
                    BanglaCount = mine.Count(l => !string.IsNullOrWhiteSpace(l.TextBn)),
                    IsDefault = s.IsDefault && s.IsActive,
                    IsActive = s.IsActive,
                    LinesText = joined.Length > 400 ? joined.Substring(0, 400) : joined
                };
            })
            .ToList();
    }

    public async Task<TermsConditionSetDto> GetAsync(Guid publicId)
    {
        TermsConditionSets s =
            await Sets.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId && !x.IsDeleted)
            ?? throw new KeyNotFoundException("The terms & conditions set was not found.");

        return await ReadAsync(s);
    }

    public async Task<TermsConditionDefaultsDto> GetDefaultsAsync()
    {
        string next =
            NextCode(await Sets.AsNoTracking().Select(x => x.Code).ToListAsync());

        var defaults =
            await Sets.AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.IsDefault)
                .Select(x => new { x.OperationCode, x.Code, x.PublicId })
                .ToListAsync();

        var titles =
            await Sets.AsNoTracking()
                .Select(x => new { x.OperationCode, x.Title })
                .ToListAsync();

        return new TermsConditionDefaultsDto
        {
            NextCode = next,
            Operations = TermsOperations
                .Select(o =>
                {
                    var d = defaults.FirstOrDefault(x => x.OperationCode == o.Code);

                    return new TermsOperationDto
                    {
                        Code = o.Code,
                        Name = o.Name,
                        Group = o.Group,
                        SaleTypes = SaleTypesOf(o.Code).ToList(),
                        DefaultSetCode = d?.Code ?? string.Empty,
                        DefaultSetPublicId = d?.PublicId,
                        NextTitle = NextTitle(o.Code, titles.Where(t => t.OperationCode == o.Code).Select(t => t.Title))
                    };
                })
                .ToList()
        };
    }

    public async Task<TermsConditionSetDto?> GetDefaultForAsync(string operationCode)
    {
        string code = (operationCode ?? string.Empty).Trim().ToUpperInvariant();

        TermsConditionSets? s =
            await Sets.AsNoTracking()
                .Where(x => !x.IsDeleted && x.IsActive && x.IsDefault && x.OperationCode == code)
                .OrderByDescending(x => x.ModifiedDate ?? x.CreatedDate)
                .FirstOrDefaultAsync();

        return s == null ? null : await ReadAsync(s);
    }


    //===========================================================
    // Document terms (2026-11-21) : the copy a document keeps
    //===========================================================

    private DbSet<DocumentTerms> Kept => _context.Set<DocumentTerms>();

    public async Task KeepForDocumentAsync(string operationCode, Guid documentPublicId, long userId, string? saleType = null)
    {
        string code = (operationCode ?? string.Empty).Trim().ToUpperInvariant();

        if (code.Length == 0 || documentPublicId == Guid.Empty)
        {
            return;
        }

        string type = CleanSaleType(code, saleType);

        // Its own copy never changes ... except a sales invoice whose
        // sale type was changed (a draft moved from Cash to Credit) :
        // its copy is taken again for the new sale type. A copy made
        // before 2026-12-03 (no sale type on it) is left alone.
        DocumentTerms? kept =
            await Kept.FirstOrDefaultAsync(x => x.OperationCode == code && x.DocumentPublicId == documentPublicId);

        if (kept != null && (type.Length == 0 || kept.SaleType.Length == 0 || kept.SaleType == type))
        {
            return;
        }

        // A new copy takes the lines of the Default set that are for
        // the sale type : the optional ones (Default OFF) as removed,
        // so the form can still bring them in
        TermsConditionSetDto? set = await GetDefaultForAsync(code);

        if (set == null || set.Lines.Count == 0)
        {
            return;
        }

        string json =
            System.Text.Json.JsonSerializer.Serialize(
                set.Lines
                    .Where(l => ForSaleType(l, type))
                    .Select(l => new KeptLine { En = l.TextEn, Bn = l.TextBn, Off = !l.IsDefault, Opt = !l.IsDefault })
                    .ToList());

        if (kept != null)
        {
            kept.SetCode = set.Code;
            kept.SetTitle = set.Title;
            kept.PrintLanguage = CleanLanguage(set.PrintLanguage);
            kept.LinesJson = json;
            kept.SaleType = type;
        }
        else
        {
            Kept.Add(
                new DocumentTerms
                {
                    OperationCode = code,
                    DocumentPublicId = documentPublicId,
                    SetCode = set.Code,
                    SetTitle = set.Title,
                    PrintLanguage = CleanLanguage(set.PrintLanguage),
                    LinesJson = json,
                    SaleType = type,
                    CreatedBy = userId,
                    CreatedDate = DateTime.UtcNow
                });
        }

        await _context.SaveChangesAsync();
    }

    public async Task<DocumentTermsDto> GetForDocumentAsync(string operationCode, Guid documentPublicId, string? saleType = null)
    {
        string code = (operationCode ?? string.Empty).Trim().ToUpperInvariant();

        // The page switch is OFF : no terms on the print (the
        // document keeps its copy all the same)
        string switchCode = PrintSwitchPrefix + code;

        bool printOff =
            await _context.Set<SystemConfigurations>()
                .AsNoTracking()
                .AnyAsync(x => x.ConfigurationCode == switchCode && !x.IsDeleted && !x.IsEnabled);

        if (printOff)
        {
            return new DocumentTermsDto();
        }

        DocumentTerms? kept =
            await Kept.AsNoTracking()
                .FirstOrDefaultAsync(x => x.OperationCode == code && x.DocumentPublicId == documentPublicId);

        if (kept != null)
        {
            List<KeptLine> lines =
                System.Text.Json.JsonSerializer.Deserialize<List<KeptLine>>(kept.LinesJson) ?? new();

            return new DocumentTermsDto
            {
                SetCode = kept.SetCode,
                SetTitle = kept.SetTitle,
                Kept = true,
                PrintLanguage = CleanLanguage(kept.PrintLanguage),
                Lines = lines.Where(l => !l.Off).Select(l => new TermsConditionLineDto { TextEn = l.En, TextBn = l.Bn }).ToList()
            };
        }

        // a document made before 2026-11-21 (not updated since) :
        // today's Default set
        TermsConditionSetDto? set = await GetDefaultForAsync(code);

        return set == null
            ? new DocumentTermsDto()
            : new DocumentTermsDto { SetCode = set.Code, SetTitle = set.Title, Kept = false, PrintLanguage = CleanLanguage(set.PrintLanguage), Lines = set.Lines.Where(l => l.IsDefault && ForSaleType(l, CleanSaleType(code, saleType))).ToList() };
    }

    // "En" = English, anything else = Bangla (the default)
    private static string CleanLanguage(string? value) =>
        string.Equals((value ?? string.Empty).Trim(), "En", StringComparison.OrdinalIgnoreCase) ? "En" : "Bn";

    private sealed class KeptLine
    {
        public string En { get; set; } = string.Empty;

        public string Bn { get; set; } = string.Empty;

        // true = removed on this document (not printed); it stays
        // in the copy so the form can bring it back
        public bool Off { get; set; }

        // true = an optional term of the set (2026-12-03)
        public bool Opt { get; set; }
    }


    //===========================================================
    // Document terms : the choice made on the document's form
    //===========================================================

    private static string LineKey(string? en, string? bn) =>
        (en ?? string.Empty).Trim() + "\u0001" + (bn ?? string.Empty).Trim();

    private Task<bool> PrintOffAsync(string code)
    {
        string switchCode = PrintSwitchPrefix + code;

        return _context.Set<SystemConfigurations>()
            .AsNoTracking()
            .AnyAsync(x => x.ConfigurationCode == switchCode && !x.IsDeleted && !x.IsEnabled);
    }

    public async Task<DocumentTermsChoiceDto> GetChoiceAsync(string operationCode, Guid? documentPublicId, string? saleType = null)
    {
        string code = (operationCode ?? string.Empty).Trim().ToUpperInvariant();

        string type = CleanSaleType(code, saleType);

        bool printOn = !await PrintOffAsync(code);

        if (documentPublicId.HasValue && documentPublicId.Value != Guid.Empty)
        {
            Guid id = documentPublicId.Value;

            DocumentTerms? kept =
                await Kept.AsNoTracking()
                    .FirstOrDefaultAsync(x => x.OperationCode == code && x.DocumentPublicId == id);

            // a copy taken for another sale type is not offered : the
            // form shows the Default set of the sale type picked now
            if (kept != null && (type.Length == 0 || kept.SaleType.Length == 0 || kept.SaleType == type))
            {
                List<KeptLine> lines =
                    System.Text.Json.JsonSerializer.Deserialize<List<KeptLine>>(kept.LinesJson) ?? new();

                return new DocumentTermsChoiceDto
                {
                    SetCode = kept.SetCode,
                    SetTitle = kept.SetTitle,
                    Kept = true,
                    PrintLanguage = CleanLanguage(kept.PrintLanguage),
                    PrintOn = printOn,
                    Lines = lines.Select(l => new DocumentTermsChoiceLineDto { TextEn = l.En, TextBn = l.Bn, Removed = l.Off, Optional = l.Opt }).ToList()
                };
            }
        }

        TermsConditionSetDto? set = await GetDefaultForAsync(code);

        return set == null
            ? new DocumentTermsChoiceDto { PrintOn = printOn }
            : new DocumentTermsChoiceDto
              {
                  SetCode = set.Code,
                  SetTitle = set.Title,
                  Kept = false,
                  PrintLanguage = CleanLanguage(set.PrintLanguage),
                  PrintOn = printOn,
                  // the optional terms wait as removed
                  Lines = set.Lines
                      .Where(l => ForSaleType(l, type))
                      .OrderByDescending(l => l.IsDefault)
                      .Select(l => new DocumentTermsChoiceLineDto { TextEn = l.TextEn, TextBn = l.TextBn, Removed = !l.IsDefault, Optional = !l.IsDefault })
                      .ToList()
              };
    }

    public async Task SaveChoiceAsync(string operationCode, Guid documentPublicId, SaveDocumentTermsChoiceDto dto, long userId)
    {
        string code = (operationCode ?? string.Empty).Trim().ToUpperInvariant();

        if (code.Length == 0 || documentPublicId == Guid.Empty)
        {
            throw new InvalidOperationException("The document of the terms is missing.");
        }

        if (!TermsOperations.Any(x => x.Code == code))
        {
            throw new InvalidOperationException($"'{code}' is not a document that prints terms.");
        }

        DocumentTerms? kept =
            await Kept.FirstOrDefaultAsync(x => x.OperationCode == code && x.DocumentPublicId == documentPublicId);

        string type = CleanSaleType(code, dto?.SaleType);

        // a copy of another sale type is not chosen from
        bool own = kept != null && (type.Length == 0 || kept.SaleType.Length == 0 || kept.SaleType == type);

        // The lines to choose from : its own copy, else the Default
        List<KeptLine> pool;

        TermsConditionSetDto? set = null;

        if (own)
        {
            pool = System.Text.Json.JsonSerializer.Deserialize<List<KeptLine>>(kept!.LinesJson) ?? new();
        }
        else
        {
            set = await GetDefaultForAsync(code);

            if (set == null || set.Lines.Count == 0)
            {
                // nothing to choose from : the document has no terms
                return;
            }

            pool = set.Lines.Where(l => ForSaleType(l, type)).Select(l => new KeptLine { En = l.TextEn, Bn = l.TextBn, Off = !l.IsDefault, Opt = !l.IsDefault }).ToList();
        }

        Dictionary<string, KeptLine> byKey = new();

        foreach (KeptLine line in pool)
        {
            byKey.TryAdd(LineKey(line.En, line.Bn), line);
        }

        // The order of the form; a line the form does not know is
        // not taken (no new wording here)
        List<KeptLine> result = new();

        HashSet<string> taken = new();

        foreach (DocumentTermsChoiceLineDto line in dto?.Lines ?? new())
        {
            string key = LineKey(line.TextEn, line.TextBn);

            if (byKey.TryGetValue(key, out KeptLine? found) && taken.Add(key))
            {
                result.Add(new KeptLine { En = found.En, Bn = found.Bn, Off = line.Removed, Opt = found.Opt });
            }
        }

        // A line the form did not send stays, as removed
        foreach (KeptLine line in pool)
        {
            if (taken.Add(LineKey(line.En, line.Bn)))
            {
                result.Add(new KeptLine { En = line.En, Bn = line.Bn, Off = true, Opt = line.Opt });
            }
        }

        string json = System.Text.Json.JsonSerializer.Serialize(result);

        if (kept != null)
        {
            kept.LinesJson = json;

            if (!own)
            {
                kept.SetCode = set!.Code;
                kept.SetTitle = set.Title;
                kept.PrintLanguage = CleanLanguage(set.PrintLanguage);
                kept.SaleType = type;
            }
        }
        else
        {
            Kept.Add(
                new DocumentTerms
                {
                    OperationCode = code,
                    DocumentPublicId = documentPublicId,
                    SetCode = set!.Code,
                    SetTitle = set.Title,
                    PrintLanguage = CleanLanguage(set.PrintLanguage),
                    LinesJson = json,
                    SaleType = type,
                    CreatedBy = userId,
                    CreatedDate = DateTime.UtcNow
                });
        }

        await _context.SaveChangesAsync();
    }


    //===========================================================
    // Check + write
    //===========================================================

    private sealed class Checked
    {
        public string OperationCode = string.Empty;
        public string Note = string.Empty;
        public List<TermsConditionLineDto> Lines = new();
    }

    // fixedOperation : the saved set's operation (an update keeps it)
    private Checked Check(SaveTermsConditionSetDto dto, string? fixedOperation)
    {
        Checked c = new()
        {
            OperationCode = (dto.OperationCode ?? string.Empty).Trim().ToUpperInvariant(),
            Note = Limited(dto.Note, 500, "Note")
        };

        if (fixedOperation != null)
        {
            if (c.OperationCode.Length > 0 && c.OperationCode != fixedOperation)
            {
                throw new InvalidOperationException("The operation of a saved set cannot be changed. Add a new set for the other operation.");
            }

            c.OperationCode = fixedOperation;
        }

        if (!TermsOperations.Any(x => x.Code == c.OperationCode))
        {
            throw new InvalidOperationException("Pick the operation (document) these terms are for.");
        }

        int lineNo = 0;

        foreach (TermsConditionLineDto line in dto.Lines ?? new())
        {
            lineNo++;

            string en = Limited(line.TextEn, 1000, $"Line {lineNo} (English)");
            string bn = Limited(line.TextBn, 1000, $"Line {lineNo} (Bangla)");

            if (en.Length == 0 && bn.Length == 0)
            {
                // an empty row is simply dropped
                continue;
            }

            if (en.Length == 0)
            {
                throw new InvalidOperationException($"Line {lineNo} needs the English text (the Bangla text is optional).");
            }

            c.Lines.Add(new TermsConditionLineDto { TextEn = en, TextBn = bn, IsDefault = line.IsDefault, SaleTypes = CleanSaleTypes(c.OperationCode, line.SaleTypes) });
        }

        if (c.Lines.Count == 0)
        {
            throw new InvalidOperationException("Add at least one line.");
        }

        if (!c.Lines.Any(x => x.IsDefault))
        {
            throw new InvalidOperationException("Keep the Default tick on at least one line : a set with only optional lines prints nothing.");
        }

        // every sale type of the operation needs a term of its own
        foreach (string type in SaleTypesOf(c.OperationCode))
        {
            if (!c.Lines.Any(x => x.IsDefault && ForSaleType(x, type)))
            {
                throw new InvalidOperationException($"No Default line is left for the sale type {SaleTypeName(type)} : its invoices would print no terms.");
            }
        }

        if (c.Lines.Count > MaxLines)
        {
            throw new InvalidOperationException($"A set can have at most {MaxLines} lines.");
        }

        return c;
    }

    private static string SaleTypeName(string type) =>
        type switch
        {
            "CardEmi" => "Credit Card EMI",
            "InHouse" => "In-House EMI",
            _ => type
        };

    // Clears the operation's other Default (before this one is saved
    // as the Default : the database allows one per operation)
    private async Task ClearOtherDefaultsAsync(string operationCode, long? selfId, long userId)
    {
        List<TermsConditionSets> others =
            await Sets
                .Where(x => !x.IsDeleted && x.IsDefault && x.OperationCode == operationCode && (selfId == null || x.TermsConditionSetId != selfId))
                .ToListAsync();

        foreach (TermsConditionSets o in others)
        {
            o.IsDefault = false;
            o.ModifiedBy = userId;
            o.ModifiedDate = DateTime.UtcNow;

            AddHistory(o.TermsConditionSetId, "Update", "Terms & Conditions Default Moved", $"{o.Code} {o.Title} : no longer the Default of {OperationName(operationCode)}.", userId);
        }

        if (others.Count > 0)
        {
            await _context.SaveChangesAsync();
        }
    }

    private async Task WriteLinesAsync(long setId, Checked c)
    {
        Lines.RemoveRange(await Lines.Where(x => x.TermsConditionSetId == setId).ToListAsync());

        await _context.SaveChangesAsync();

        int no = 0;

        foreach (TermsConditionLineDto line in c.Lines)
        {
            no++;

            Lines.Add(new TermsConditionLines
            {
                TermsConditionSetId = setId,
                LineNo = no,
                TextEn = line.TextEn,
                TextBn = line.TextBn,
                IsDefault = line.IsDefault,
                SaleTypes = line.SaleTypes
            });
        }

        await _context.SaveChangesAsync();
    }

    private static string Summary(Checked c, bool isDefault) =>
        $"{OperationName(c.OperationCode)}, {c.Lines.Count} line(s){(c.Lines.Any(x => !x.IsDefault) ? $" ({c.Lines.Count(x => !x.IsDefault)} optional)" : string.Empty)}{(isDefault ? ", Default" : string.Empty)}.";

    public async Task<TermsConditionSetDto> CreateAsync(SaveTermsConditionSetDto dto, long userId)
    {
        Checked c = Check(dto, null);

        bool isDefault = dto.IsDefault && dto.IsActive;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        if (isDefault)
        {
            await ClearOtherDefaultsAsync(c.OperationCode, null, userId);
        }

        TermsConditionSets entity =
            new()
            {
                Code = NextCode(await Sets.AsNoTracking().Select(x => x.Code).ToListAsync()),
                Title = NextTitle(c.OperationCode, await TitlesOfAsync(c.OperationCode)),
                OperationCode = c.OperationCode,
                IsDefault = isDefault,
                PrintLanguage = CleanLanguage(dto.PrintLanguage),
                Note = c.Note,
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow
            };

        Sets.Add(entity);

        await _context.SaveChangesAsync();

        await WriteLinesAsync(entity.TermsConditionSetId, c);

        AddHistory(entity.TermsConditionSetId, "Create", "Terms & Conditions Created", $"{entity.Code} {entity.Title} : {Summary(c, isDefault)}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return await ReadAsync(entity);
    }

    public async Task UpdateAsync(Guid publicId, SaveTermsConditionSetDto dto, long userId)
    {
        TermsConditionSets entity = await FindAsync(publicId);

        Checked c = Check(dto, entity.OperationCode);

        bool isDefault = dto.IsDefault && dto.IsActive;

        await using var transaction = await _context.Database.BeginTransactionAsync();

        if (isDefault)
        {
            await ClearOtherDefaultsAsync(c.OperationCode, entity.TermsConditionSetId, userId);
        }

        entity.IsDefault = isDefault;
        entity.PrintLanguage = CleanLanguage(dto.PrintLanguage);
        entity.Note = c.Note;
        entity.IsActive = dto.IsActive;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        await WriteLinesAsync(entity.TermsConditionSetId, c);

        AddHistory(entity.TermsConditionSetId, "Update", "Terms & Conditions Updated", $"{entity.Code} {entity.Title} : {Summary(c, isDefault)}", userId);

        await _context.SaveChangesAsync();

        await transaction.CommitAsync();
    }

    public async Task DeleteAsync(Guid publicId, long userId)
    {
        TermsConditionSets entity = await FindAsync(publicId);

        entity.IsDeleted = true;
        entity.IsDefault = false;
        entity.DeletedBy = userId;
        entity.DeletedDate = DateTime.UtcNow;

        AddHistory(entity.TermsConditionSetId, "Delete", "Terms & Conditions Deleted", $"{entity.Code} {entity.Title} ({OperationName(entity.OperationCode)})", userId);

        await _context.SaveChangesAsync();
    }

    public async Task<bool> RestoreAsync(long userId)
    {
        TermsConditionSets? entity =
            await Sets.Where(x => x.IsDeleted).OrderByDescending(x => x.DeletedDate).FirstOrDefaultAsync();

        if (entity == null)
        {
            return false;
        }

        string lower = entity.Title.ToLower();

        bool taken =
            await Sets.AsNoTracking()
                .AnyAsync(x => !x.IsDeleted && x.OperationCode == entity.OperationCode && x.Title.ToLower() == lower);

        if (taken)
        {
            throw new InvalidOperationException($"{entity.Code} cannot be restored : {OperationName(entity.OperationCode)} already has a set titled \"{entity.Title}\".");
        }

        // comes back as a normal (not Default) set
        entity.IsDeleted = false;
        entity.IsDefault = false;
        entity.DeletedBy = null;
        entity.DeletedDate = null;
        entity.ModifiedBy = userId;
        entity.ModifiedDate = DateTime.UtcNow;

        AddHistory(entity.TermsConditionSetId, "Restore", "Terms & Conditions Restored", $"{entity.Code} {entity.Title}", userId);

        await _context.SaveChangesAsync();

        return true;
    }
}
