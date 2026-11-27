//===============================================================
// Tenant modules, package and users : api/tenants/{id}/modules
// (2026-11-20, 10_Modules_Packages_Users.sql)
// --------------------------------------------------------------
// GET : the product's packages and modules, which are on for this
//       tenant, its package and user limit.
// PUT : { PackageCode, EnabledModules, ReadOnlyModules, MaxUsers,
//         Reason }
//       Core modules are always on. Saves Tenants.PackageCode,
//       MaxUsers, DisabledModules (route keys that are OFF) and
//       ReadOnlyModules (route keys that are READ-ONLY), comma
//       separated : the ERP reads them within a minute.
//
// Read-only / Off for a used module (owner 2026-11-27, R1 + R2) :
//   a module that is ON now and goes Read-only or Off is checked
//   first : the client database's view vw_ModuleOpenItems
//   (ERP script ModuleOpenItems_Engine.sql) lists what is still
//   open in it (unpaid salary, PF balances ...). Anything open :
//   nothing is saved; the answer lists the items
//   (NeedsReason = true). Saving again with a Reason (at least 10
//   characters) goes through; the reason and the items are kept
//   in the Audit Log. A client database that cannot be read is
//   treated the same way (the reason is asked).
//===============================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

using AppCore.Console.API.Data;
using AppCore.Console.API.Security;

namespace AppCore.Console.API.Controllers;


public record TenantModulesSave(
    string? PackageCode,
    List<string>? EnabledModules,
    int? MaxUsers,

    // the staff member confirmed "switch every optional module off"
    bool? ConfirmAllOff = null,

    // (2026-11-27) the modules to set READ-ONLY (not in
    // EnabledModules), and why a used module is set Read-only / Off
    // while something is still open in it
    List<string>? ReadOnlyModules = null,
    string? Reason = null);


// one line of the client database's vw_ModuleOpenItems
public record ModuleOpenItem(string Module, string ModuleName, string Item, int Count, decimal Amount, string Advice);


[ApiController]
[Authorize]
[Route("api/tenants/{publicId:guid}/modules")]
public class TenantModulesController : ControllerBase
{
    private readonly ControlDbContext _db;
    private readonly Audit _audit;
    private readonly IConfiguration _config;

    public TenantModulesController(ControlDbContext db, Audit audit, IConfiguration config)
    {
        _db = db;
        _audit = audit;
        _config = config;
    }

    public static HashSet<string> Split(string? list) =>
        (list ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => x.ToLowerInvariant())
            .ToHashSet();

    [HttpGet]
    public async Task<IActionResult> Get(Guid publicId)
    {
        Tenant? t = await _db.Tenants.AsNoTracking().FirstOrDefaultAsync(x => x.PublicId == publicId);

        if (t is null)
        {
            return NotFound();
        }

        var modules = await _db.ProductModules.AsNoTracking()
            .Where(x => x.ProductId == t.ProductId)
            .OrderBy(x => x.DisplayOrder).ThenBy(x => x.ModuleName)
            .ToListAsync();

        var packages = await _db.ProductPackages.AsNoTracking()
            .Where(x => x.ProductId == t.ProductId)
            .OrderBy(x => x.DisplayOrder)
            .ToListAsync();

        List<long> packageIds = packages.Select(p => p.ProductPackageId).ToList();

        var links = await _db.ProductPackageModules.AsNoTracking()
            .Where(x => packageIds.Contains(x.ProductPackageId))
            .ToListAsync();

        HashSet<string> off = Split(t.DisabledModules);

        HashSet<string> readOnly = Split(t.ReadOnlyModules);

        return Ok(new
        {
            t.PackageCode,
            t.MaxUsers,
            Packages = packages.Select(p => new
            {
                p.PackageCode,
                p.PackageName,
                p.Description,
                Modules = links.Where(l => l.ProductPackageId == p.ProductPackageId)
                    .Select(l => modules.FirstOrDefault(m => m.ProductModuleId == l.ProductModuleId)?.ModuleCode)
                    .Where(c => c != null)
                    .ToList()
            }),
            Modules = modules.Select(m => new
            {
                m.ModuleCode,
                m.ModuleName,
                m.IsCore,
                Enabled = m.IsCore || (!off.Contains(m.ModuleCode.ToLowerInvariant()) && !readOnly.Contains(m.ModuleCode.ToLowerInvariant())),

                // On / ReadOnly / Off (2026-11-27)
                State =
                    m.IsCore ? "On"
                    : off.Contains(m.ModuleCode.ToLowerInvariant()) ? "Off"
                    : readOnly.Contains(m.ModuleCode.ToLowerInvariant()) ? "ReadOnly"
                    : "On"
            })
        });
    }

    // module -> the module whose documents it works on
    private static readonly (string Module, string Needs)[] Needs =
    {
        // Registration Profiles and Customer Files come from bike invoices
        ("registration-management", "sales-operations"),

        // Sales Warranty Records come from bike deliveries
        ("warranty-management", "sales-operations")
    };

    [HttpPut]
    [Authorize(Roles = StaffRoles.ManageTenants)]
    public async Task<IActionResult> Save(Guid publicId, [FromBody] TenantModulesSave request)
    {
        Tenant? t = await _db.Tenants.FirstOrDefaultAsync(x => x.PublicId == publicId);

        if (t is null)
        {
            return NotFound();
        }

        if (request.MaxUsers is < 1 or > 100000)
        {
            return BadRequest(new { message = "Users allowed : 1 or more, or leave it empty for no limit." });
        }

        // no list at all is a broken request, not "everything off"
        // (2026-11-20, review B4)
        if (request.EnabledModules is null)
        {
            return BadRequest(new { message = "The module list is missing : nothing was saved. Refresh the page and try again." });
        }

        string? package = string.IsNullOrWhiteSpace(request.PackageCode) ? null : request.PackageCode.Trim().ToUpperInvariant();

        if (package != null
            && !await _db.ProductPackages.AnyAsync(x => x.ProductId == t.ProductId && x.PackageCode == package))
        {
            return BadRequest(new { message = "Unknown package." });
        }

        var modules = await _db.ProductModules.AsNoTracking()
            .Where(x => x.ProductId == t.ProductId)
            .ToListAsync();

        HashSet<string> on = (request.EnabledModules ?? new())
            .Select(x => x.Trim().ToLowerInvariant())
            .ToHashSet();

        // (2026-11-27) read-only : not on, not off
        HashSet<string> wantReadOnly = (request.ReadOnlyModules ?? new())
            .Select(x => x.Trim().ToLowerInvariant())
            .Where(x => !on.Contains(x))
            .ToHashSet();

        List<string> readOnly = modules
            .Where(m => !m.IsCore && wantReadOnly.Contains(m.ModuleCode.ToLowerInvariant()))
            .OrderBy(m => m.DisplayOrder)
            .Select(m => m.ModuleCode.ToLowerInvariant())
            .ToList();

        List<string> off = modules
            .Where(m => !m.IsCore && !on.Contains(m.ModuleCode.ToLowerInvariant()) && !readOnly.Contains(m.ModuleCode.ToLowerInvariant()))
            .OrderBy(m => m.DisplayOrder)
            .Select(m => m.ModuleCode.ToLowerInvariant())
            .ToList();

        // every optional module off : only when confirmed (B4)
        if (off.Count > 0
            && readOnly.Count == 0
            && off.Count == modules.Count(m => !m.IsCore)
            && request.ConfirmAllOff != true)
        {
            return BadRequest(new { message = "No optional module is ticked : this switches every optional module off for the client. Press Save again to confirm.", NeedsConfirmAllOff = true });
        }

        // A module that only works on another one's documents cannot
        // be on while that one is off (2026-11-20, ERP blueprint
        // claude\blueprint-module-isolation.md, decision D6)
        foreach ((string module, string needs) in Needs)
        {
            var a = modules.FirstOrDefault(m => m.ModuleCode.ToLowerInvariant() == module);
            var b = modules.FirstOrDefault(m => m.ModuleCode.ToLowerInvariant() == needs);

            // (a read-only module only shows its old documents)
            if (a is not null && b is not null && !off.Contains(module) && !readOnly.Contains(module) && off.Contains(needs))
            {
                return BadRequest(new { message = $"{a.ModuleName} works on the documents of {b.ModuleName}. Switch {b.ModuleName} on too, or switch {a.ModuleName} off." });
            }
        }

        //-------------------------------------------------------
        // (2026-11-27) a module that is ON now and goes Read-only
        // or Off : what is still open in it, from the client
        // database. Anything open : saved only with a reason.
        //-------------------------------------------------------

        HashSet<string> wasOff = Split(t.DisabledModules);
        HashSet<string> wasReadOnly = Split(t.ReadOnlyModules);

        List<string> leaving = modules
            .Where(m => !m.IsCore)
            .Select(m => m.ModuleCode.ToLowerInvariant())
            .Where(code => !wasOff.Contains(code) && !wasReadOnly.Contains(code)
                           && (off.Contains(code) || readOnly.Contains(code)))
            .ToList();

        string reason = (request.Reason ?? string.Empty).Trim();

        List<ModuleOpenItem> open = new();

        if (leaving.Count > 0)
        {
            (List<ModuleOpenItem> items, string? problem) =
                await OpenItemsAsync(t, leaving, modules.ToDictionary(m => m.ModuleCode.ToLowerInvariant(), m => m.ModuleName));

            open = items;

            if ((open.Count > 0 || problem is not null) && reason.Length < 10)
            {
                return BadRequest(new
                {
                    message = problem is not null
                        ? $"The client database could not be checked ({problem}). Write why the module(s) may still go Read-only / Off (at least 10 characters), then Save again."
                        : "Something is still open in the module(s) you are switching to Read-only / Off. Settle it in the ERP first, or write why it may go now (at least 10 characters) and Save again.",
                    NeedsReason = true,
                    OpenItems = open,
                    CheckProblem = problem
                });
            }
        }

        t.PackageCode = package;
        t.MaxUsers = request.MaxUsers;
        t.DisabledModules = string.Join(",", off);
        t.ReadOnlyModules = string.Join(",", readOnly);
        t.ModifiedDate = DateTime.UtcNow;
        t.ModifiedBy = User.StaffId();

        _audit.Add("Tenant.Modules", "Tenant", t.TenantCode, t.TenantId,
            $"package {package ?? "-"}; users {request.MaxUsers?.ToString() ?? "no limit"}; off : {(off.Count == 0 ? "none" : string.Join(", ", off))}; read-only : {(readOnly.Count == 0 ? "none" : string.Join(", ", readOnly))}"
            + (leaving.Count > 0 ? $"; switched from On : {string.Join(", ", leaving)}" : string.Empty)
            + (open.Count > 0 ? $"; still open : {string.Join("; ", open.Select(x => $"{x.Item} {x.Count} / Tk {x.Amount:#,0.00}"))}" : string.Empty)
            + (reason.Length > 0 ? $"; reason : {reason}" : string.Empty));

        await _db.SaveChangesAsync();

        return Ok(new
        {
            Message = off.Count == 0 && readOnly.Count == 0
                ? "Saved : every module is on. The ERP shows it within a minute."
                : $"Saved : {off.Count} module(s) off, {readOnly.Count} read-only. The ERP shows it within a minute."
        });
    }

    //===========================================================
    // What is still open in these modules (the client database's
    // view vw_ModuleOpenItems). No database yet : nothing.
    // problem : why it could not be read.
    //===========================================================

    private async Task<(List<ModuleOpenItem> Items, string? Problem)> OpenItemsAsync(
        Tenant t, List<string> moduleCodes, Dictionary<string, string> names)
    {
        List<ModuleOpenItem> items = new();

        if (string.IsNullOrWhiteSpace(t.DatabaseName) || t.DatabaseServerId is null)
        {
            return (items, null);
        }

        DatabaseServer? server =
            await _db.DatabaseServers.AsNoTracking().FirstOrDefaultAsync(x => x.DatabaseServerId == t.DatabaseServerId);

        string section = $"DatabaseServers:{server?.CredentialKey}";

        if (server is null || string.IsNullOrWhiteSpace(_config[$"{section}:Username"]))
        {
            return (items, "the Console has no login for the client's database server");
        }

        NpgsqlConnectionStringBuilder b = new()
        {
            Host = _config[$"{section}:Host"] is { Length: > 0 } host ? host : server.Host,
            Port = int.TryParse(_config[$"{section}:Port"], out int port) ? port : server.Port,
            Database = t.DatabaseName,
            Username = _config[$"{section}:Username"],
            Password = _config[$"{section}:Password"],
            Timeout = 15,
            CommandTimeout = 60,
            Pooling = false
        };

        try
        {
            await using NpgsqlConnection cn = new(b.ConnectionString);
            await cn.OpenAsync();

            await using (NpgsqlCommand check = new("SELECT to_regclass('public.\"vw_ModuleOpenItems\"') IS NOT NULL", cn))
            {
                if (await check.ExecuteScalarAsync() is not true)
                {
                    return (items, "ModuleOpenItems_Engine.sql has not been run on it");
                }
            }

            await using NpgsqlCommand cmd = new(
                "SELECT lower(\"Module\"), \"Item\", \"Count\", \"Amount\", \"Advice\" " +
                "FROM public.\"vw_ModuleOpenItems\" " +
                "WHERE lower(\"Module\") = ANY(@modules) " +
                "ORDER BY \"Module\", \"Ord\"", cn);

            cmd.Parameters.AddWithValue("modules", moduleCodes.ToArray());

            await using NpgsqlDataReader r = await cmd.ExecuteReaderAsync();

            while (await r.ReadAsync())
            {
                string code = r.GetString(0);

                items.Add(new ModuleOpenItem(
                    code,
                    names.TryGetValue(code, out string? name) ? name : code,
                    r.GetString(1),
                    r.GetInt32(2),
                    r.GetDecimal(3),
                    r.IsDBNull(4) ? string.Empty : r.GetString(4)));
            }

            return (items, null);
        }
        catch (Exception ex)
        {
            return (items, ex.Message);
        }
    }
}

