//===============================================================
// Backup Center : api/standby-copies   (2026-12-30)
// --------------------------------------------------------------
// The standby server (skyhost) fetches a copy of the Console
// database, the template and every client database each night
// (Deploy_Agent\Standby\Standby_Pull.ps1) and writes one line per
// database into StandbyCopies (18_Standby_Copies.sql).
//
//   GET api/standby-copies     last night's run, and for every
//                              database : its last copy, its last
//                              good copy and the last 14 lines
//
// READ ONLY : this page starts no copy and changes nothing.
// A client that has a database but no line yet shows as "Never".
//===============================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

using Npgsql;

using AppCore.Console.API.Data;

namespace AppCore.Console.API.Controllers;


[ApiController]
[Authorize]
[Route("api/standby-copies")]
public class StandbyCopiesController : ControllerBase
{
    // a nightly copy : later than this since the last run = something is wrong
    private const int LateAfterHours = 26;
    private const int HistoryLines = 14;
    private const int LookBackDays = 35;

    private readonly ControlDbContext _db;

    public StandbyCopiesController(ControlDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> Summary()
    {
        DateTime now = DateTime.UtcNow;
        DateTime since = now.AddDays(-LookBackDays);

        List<StandbyCopy> lines;

        try
        {
            lines =
                await _db.StandbyCopies
                    .AsNoTracking()
                    .Where(x => x.FinishedDate >= since)
                    .OrderByDescending(x => x.FinishedDate)
                    .ToListAsync();
        }
        catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.UndefinedTable)
        {
            // 18_Standby_Copies.sql was not run on this database yet
            return Ok(new { TableMissing = true });
        }

        var tenants =
            await _db.Tenants
                .AsNoTracking()
                .Where(x => x.DatabaseName != null && x.DatabaseName != "")
                .Select(x => new { x.DatabaseName, x.TenantCode, x.DisplayName, x.Status })
                .ToListAsync();

        var tenantByDatabase = tenants
            .GroupBy(x => x.DatabaseName!, StringComparer.Ordinal)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.Ordinal);

        var linesByDatabase = lines
            .GroupBy(x => x.DatabaseName, StringComparer.Ordinal)
            .ToDictionary(g => g.Key, g => g.ToList(), StringComparer.Ordinal);

        List<string> names = linesByDatabase.Keys
            .Union(tenantByDatabase.Keys, StringComparer.Ordinal)
            .ToList();

        var databases = names
            .Select(name =>
            {
                linesByDatabase.TryGetValue(name, out List<StandbyCopy>? own);
                tenantByDatabase.TryGetValue(name, out var tenant);

                StandbyCopy? last = own?.FirstOrDefault();
                StandbyCopy? lastGood = own?.FirstOrDefault(x => x.Result == "Copied");

                string kind =
                    tenant is not null ? "Client"
                    : name == "AppCore_Control" ? "Console"
                    : name.StartsWith("AppCoreTpl_", StringComparison.Ordinal) ? "Template"
                    : "Other";

                string label =
                    tenant is not null ? tenant.DisplayName
                    : kind == "Console" ? "Console database"
                    : kind == "Template" ? "Template for new clients"
                    : name;

                return new
                {
                    DatabaseName = name,
                    Kind = kind,
                    Label = label,
                    TenantCode = tenant?.TenantCode,
                    TenantStatus = tenant?.Status,
                    Result = last is null ? "Never" : last.Result,
                    LastDate = last?.FinishedDate,
                    LastGoodDate = lastGood?.FinishedDate,
                    SizeBytes = lastGood?.SizeBytes,
                    Message = last?.Message ?? string.Empty,
                    StandbyHost = last?.StandbyHost ?? string.Empty,
                    History = (own ?? [])
                        .Take(HistoryLines)
                        .Select(x => new
                        {
                            x.FinishedDate,
                            x.Result,
                            x.SizeBytes,
                            x.Message,
                            x.FileName,
                            Seconds = (int)Math.Max(0, (x.FinishedDate - x.StartedDate).TotalSeconds)
                        })
                        .ToList()
                };
            })
            .OrderBy(x => x.Kind == "Client" ? 0 : x.Kind == "Console" ? 1 : x.Kind == "Template" ? 2 : 3)
            .ThenBy(x => x.Label, StringComparer.OrdinalIgnoreCase)
            .ToList();

        // the last run : every line of the newest RunId
        StandbyCopy? newest = lines.OrderByDescending(x => x.RunStartedDate).FirstOrDefault();
        List<StandbyCopy> lastRun = newest is null ? [] : lines.Where(x => x.RunId == newest.RunId).ToList();

        DateTime? lastRunFinished = lastRun.Count == 0 ? null : lastRun.Max(x => x.FinishedDate);
        int copied = lastRun.Count(x => x.Result == "Copied");
        int failed = lastRun.Count(x => x.Result != "Copied");
        int never = databases.Count(x => x.Result == "Never");
        double? hoursSince = lastRunFinished is null ? null : Math.Round((now - lastRunFinished.Value).TotalHours, 1);

        string state =
            lastRunFinished is null ? "Never"
            : hoursSince > LateAfterHours ? "Late"
            : failed > 0 || never > 0 ? "Attention"
            : "Ok";

        return Ok(new
        {
            TableMissing = false,
            State = state,
            LastRunStarted = newest?.RunStartedDate,
            LastRunFinished = lastRunFinished,
            HoursSince = hoursSince,
            LateAfterHours,
            Copied = copied,
            Failed = failed,
            Never = never,
            StandbyHost = newest?.StandbyHost ?? string.Empty,
            Databases = databases
        });
    }
}
