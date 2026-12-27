//===============================================================
// Namespaces
//===============================================================

using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

using AppCore.Application.Platform.DataManagement;
using AppCore.Domain.Entities.Settings.GeneralSettings;
using AppCore.Infrastructure.Persistence;


//===============================================================
// Namespace
//===============================================================

namespace AppCore.Api.Controllers.Settings.GeneralSettings;


//===============================================================
// Operation Guideline Edits (owner 2026-12-25)
//
// The corrected lines of the Operation Guideline pages. The text
// of a guideline ships with the application; AppCore (developer
// or AppCore Admin) corrects a block on the screen and the lines
// are kept in OperationGuidelineEdits until they are merged into
// the shipped text.
//
//   GET  ?module=MOD-007 : the corrected lines of the module and
//                          whether the caller may correct
//   PUT                  : the lines of ONE block; a line sent as
//                          Same goes back to the shipped text
//   GET  export          : every corrected line (for the merge)
//
// Reading is open to every signed-in user (the page shows the
// corrected text); saving and the export are for AppCore only.
// MANUAL : OperationGuidelineEdits_Engine.sql; NO Code Sync.
//===============================================================

[ApiController]
[Route("api/settings/general-settings/operation-guideline-edits")]
public class OperationGuidelineEditsController : ControllerBase
{
    private const int MaxLines = 200;

    private const int MaxText = 2000;

    private static readonly string[] Sections =
    {
        "intro", "title", "summary", "steps", "controls", "rules", "switches", "posts"
    };

    private readonly AppDbContext _context;

    private readonly IDataManagementService _data;

    public OperationGuidelineEditsController
    (
        AppDbContext context,
        IDataManagementService data
    )
    {
        _context = context;

        _data = data;
    }


    //===========================================================
    // Request
    //===========================================================

    public sealed class GuidelineEditLineDto
    {
        public string OriginalEn { get; set; } = string.Empty;

        public string En { get; set; } = string.Empty;

        public string Bn { get; set; } = string.Empty;

        // true : the line is the shipped text again (no correction)
        public bool Same { get; set; }
    }

    public sealed class GuidelineEditSaveDto
    {
        public string Module { get; set; } = string.Empty;

        public string OperationKey { get; set; } = string.Empty;

        public string Section { get; set; } = string.Empty;

        public List<GuidelineEditLineDto> Lines { get; set; } = new();
    }


    //===========================================================
    // Who may correct : developer or AppCore Admin
    //===========================================================

    private async Task<bool> MayAsync()
    {
        long userId = this.CurrentUserId();

        return userId > 0
            && (await _data.IsAppCoreAdminAsync(userId)
                || await DeveloperAccess.IsDeveloperAsync(_context, userId));
    }

    private ObjectResult Refused() =>
        StatusCode
        (
            StatusCodes.Status403Forbidden,
            new { message = "The guideline text is corrected by AppCore only (developer or AppCore Admin)." }
        );

    private static string Clean(string? text) =>
        (text ?? string.Empty)
            .Replace('\r', ' ')
            .Replace('\n', ' ')
            .Replace('\t', ' ')
            .Trim();


    //===========================================================
    // GET : the corrected lines of a module
    //===========================================================

    [HttpGet]
    public async Task<IActionResult> Get([FromQuery] string? module)
    {
        string moduleCode = Clean(module).ToUpperInvariant();

        var items =
            await _context.Set<OperationGuidelineEdits>()
                .AsNoTracking()
                .Where(x => x.ModuleCode == moduleCode)
                .OrderBy(x => x.OperationGuidelineEditId)
                .Select(x => new
                {
                    operationKey = x.OperationKey,
                    section = x.Section,
                    originalEn = x.OriginalEn,
                    en = x.En,
                    bn = x.Bn
                })
                .ToListAsync();

        return Ok(new { canEdit = await MayAsync(), items });
    }


    //===========================================================
    // GET export : every corrected line, for the merge
    //===========================================================

    [HttpGet("export")]
    public async Task<IActionResult> Export()
    {
        if (!await MayAsync())
        {
            return Refused();
        }

        var items =
            await _context.Set<OperationGuidelineEdits>()
                .AsNoTracking()
                .OrderBy(x => x.ModuleCode)
                .ThenBy(x => x.OperationKey)
                .ThenBy(x => x.Section)
                .ThenBy(x => x.OperationGuidelineEditId)
                .Select(x => new
                {
                    module = x.ModuleCode,
                    operationKey = x.OperationKey,
                    section = x.Section,
                    originalEn = x.OriginalEn,
                    en = x.En,
                    bn = x.Bn
                })
                .ToListAsync();

        return Ok(new { count = items.Count, items });
    }


    //===========================================================
    // PUT : the lines of one block
    //===========================================================

    [HttpPut]
    public async Task<IActionResult> Save([FromBody] GuidelineEditSaveDto request)
    {
        if (!await MayAsync())
        {
            return Refused();
        }

        string moduleCode = Clean(request?.Module).ToUpperInvariant();

        string operationKey = Clean(request?.OperationKey);

        string section = Clean(request?.Section).ToLowerInvariant();

        List<GuidelineEditLineDto> lines = request?.Lines ?? new();

        if (moduleCode.Length == 0 || moduleCode.Length > 60)
        {
            return BadRequest(new { message = "The module of the guideline is missing." });
        }

        if (operationKey.Length > 100 || !Sections.Contains(section))
        {
            return BadRequest(new { message = "The block of the guideline is not known." });
        }

        if (lines.Count == 0 || lines.Count > MaxLines)
        {
            return BadRequest(new { message = "There is no line to save." });
        }

        foreach (GuidelineEditLineDto line in lines)
        {
            line.OriginalEn = Clean(line.OriginalEn);

            line.En = Clean(line.En);

            line.Bn = Clean(line.Bn);

            if (line.OriginalEn.Length == 0)
            {
                return BadRequest(new { message = "A line has lost its original text. Refresh the page and try again." });
            }

            if (!line.Same && (line.En.Length == 0 || line.Bn.Length == 0))
            {
                return BadRequest(new { message = "A line cannot be empty : type the English and the Bangla text." });
            }

            if (line.En.Length > MaxText || line.Bn.Length > MaxText)
            {
                return BadRequest(new { message = "A line is too long (2,000 characters at most)." });
            }
        }

        long userId = this.CurrentUserId();

        DateTime now = DateTime.UtcNow;

        DbSet<OperationGuidelineEdits> edits = _context.Set<OperationGuidelineEdits>();

        List<OperationGuidelineEdits> saved =
            await edits
                .Where(x =>
                    x.ModuleCode == moduleCode
                    && x.OperationKey == operationKey
                    && x.Section == section)
                .ToListAsync();

        int changed = 0;

        foreach (GuidelineEditLineDto line in lines)
        {
            OperationGuidelineEdits? row =
                saved.FirstOrDefault(x => x.OriginalEn == line.OriginalEn);

            if (line.Same)
            {
                if (row != null)
                {
                    edits.Remove(row);

                    saved.Remove(row);

                    changed++;
                }

                continue;
            }

            if (row == null)
            {
                row =
                    new OperationGuidelineEdits
                    {
                        ModuleCode = moduleCode,
                        OperationKey = operationKey,
                        Section = section,
                        OriginalEn = line.OriginalEn,
                        En = line.En,
                        Bn = line.Bn,
                        CreatedBy = userId,
                        CreatedDate = now
                    };

                edits.Add(row);

                saved.Add(row);

                changed++;
            }
            else if (row.En != line.En || row.Bn != line.Bn)
            {
                row.En = line.En;

                row.Bn = line.Bn;

                row.ModifiedBy = userId;

                row.ModifiedDate = now;

                changed++;
            }
        }

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }

        return Ok(new { changed, message = changed == 0 ? "Nothing changed." : "The text was saved." });
    }
}
