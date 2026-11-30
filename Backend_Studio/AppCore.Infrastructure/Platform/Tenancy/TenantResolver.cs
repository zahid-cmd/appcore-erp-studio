//===============================================================
// Tenant Resolver (singleton)
//===============================================================
//
// Web address -> client company, from AppCore_Control (read only):
//
//     TenantDomains.HostName -> Tenants (status, database name,
//                                       company / branch limits)
//                            -> DatabaseServers (host, port, key)
//
// The login for the company's database comes from this server's
// appsettings (Tenancy:Credentials:<CredentialKey>), or else from
// AppCore_Control sealed with this server's public key
// (Tenants.DbUsername / DbPasswordSealed, 2026-11-20; opened by
// TenantCredentialSeal, never written anywhere in clear). Each company has its own login (2026-11-19) :
// Tenants.CredentialKey, else the server's CredentialKey. Answers
// are cached for Tenancy:CacheSeconds (15 by default; an unknown
// address for 15 seconds), so the Control database is asked about
// every 15 seconds per address, not on every request, and a change
// in the Console (suspend, modules, limits) takes effect within
// that time.
//
// Last known map (2026-11-19) : every company found is also kept
// in a file (Tenancy:MapFile; no passwords in it). When
// AppCore_Control cannot be reached, the companies keep working
// from that file; an address never seen before gets 503. An address
// AppCore_Control no longer has is taken out of the file (2026-11-20,
// review B6), so it cannot come back during an outage.
//
//===============================================================

using System.Collections.Concurrent;
using System.Text.Json;

using Microsoft.Extensions.Configuration;

using Npgsql;

using AppCore.Application.Platform.Tenancy;

namespace AppCore.Infrastructure.Platform.Tenancy;


public sealed record TenantLookup(TenantInfo? Tenant, string? Problem)
{
    public bool Found => Tenant is not null;
}


public sealed class TenantResolver
{
    // statuses that may open the ERP (ReadOnly : look, not change)
    private static readonly HashSet<string> OpenStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "Trial", "Active", "Grace", "ReadOnly" };

    private readonly TenancyOptions _options;

    private readonly string? _controlConnection;

    private readonly string? _defaultConnection;

    private readonly ConcurrentDictionary<string, (TenantLookup Lookup, DateTime Until)> _cache =
        new(StringComparer.OrdinalIgnoreCase);

    // last known map : host -> the company's row from Control
    private readonly ConcurrentDictionary<string, TenantRow> _known =
        new(StringComparer.OrdinalIgnoreCase);

    private readonly object _fileLock = new();

    private readonly string _mapFile;

    private readonly TenantCredentialSeal _seal;


    public TenantResolver(TenancyOptions options, IConfiguration configuration)
    {
        _options = options;
        _controlConnection = configuration.GetConnectionString("Control");
        _defaultConnection = configuration.GetConnectionString("DefaultConnection");
        _mapFile = string.IsNullOrWhiteSpace(options.MapFile)
            ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "AppCore", "tenant-map.json")
            : options.MapFile;

        _seal = new TenantCredentialSeal(options.CredentialKeyFile);

        if (options.IsHostMode)
        {
            try
            {
                // makes the key pair on the first start (public half
                // for 12_Tenant_Credential_Public_Key.sql)
                _seal.EnsureKey();
            }
            catch (Exception)
            {
                // sealed logins report the problem when used
            }
        }

        ReadMapFile();
    }


    //===========================================================
    // Host name -> company
    //===========================================================

    public async Task<TenantLookup> ResolveAsync(string host, CancellationToken ct = default)
    {
        string key = (host ?? string.Empty).Trim().TrimEnd('.').ToLowerInvariant();

        if (key.Length == 0)
        {
            return new TenantLookup(null, "No web address.");
        }

        if (_cache.TryGetValue(key, out var hit) && hit.Until > DateTime.UtcNow)
        {
            return hit.Lookup;
        }

        TenantLookup lookup;

        try
        {
            lookup = await LoadAsync(key, ct);
        }
        catch (Exception) when (!ct.IsCancellationRequested && !string.IsNullOrWhiteSpace(_controlConnection))
        {
            // AppCore_Control not reachable : the last known map
            if (_known.TryGetValue(key, out TenantRow? row))
            {
                lookup = Build(row);

                _cache[key] = (lookup, DateTime.UtcNow.AddSeconds(15));

                return lookup;
            }

            throw;
        }

        int seconds = lookup.Found ? _options.CacheSecondsInUse : 15;

        _cache[key] = (lookup, DateTime.UtcNow.AddSeconds(seconds));

        return lookup;
    }


    //===========================================================
    // Company code -> company (used for http://localhost :
    // Tenancy:LocalHostTenant). Takes its primary address.
    //===========================================================

    public async Task<TenantLookup> ResolveByCodeAsync(string tenantCode, CancellationToken ct = default)
    {
        string key = "code:" + tenantCode.Trim().ToUpperInvariant();

        if (_cache.TryGetValue(key, out var hit) && hit.Until > DateTime.UtcNow)
        {
            return hit.Lookup;
        }

        string? host = null;

        if (!string.IsNullOrWhiteSpace(_controlConnection))
        {
            try
            {
                host = await PrimaryHostAsync(tenantCode, ct);
            }
            catch (Exception) when (!ct.IsCancellationRequested)
            {
                // AppCore_Control not reachable : the last known map
                host = _known.Values
                    .Where(r => string.Equals(r.TenantCode, tenantCode.Trim(), StringComparison.OrdinalIgnoreCase))
                    .Select(r => r.HostName)
                    .FirstOrDefault();
            }
        }

        TenantLookup lookup = host is null
            ? new TenantLookup(null, $"Company {tenantCode} has no web address.")
            : await ResolveAsync(host, ct);

        _cache[key] = (lookup, DateTime.UtcNow.AddSeconds(lookup.Found ? _options.CacheSecondsInUse : 15));

        return lookup;
    }


    private async Task<string?> PrimaryHostAsync(string tenantCode, CancellationToken ct)
    {
        {
            await using NpgsqlConnection cn = new(_controlConnection);
            await cn.OpenAsync(ct);

            await using NpgsqlCommand cmd = new(
                """
                SELECT lower(d."HostName")
                FROM public."TenantDomains" d
                JOIN public."Tenants" t ON t."TenantId" = d."TenantId"
                WHERE upper(t."TenantCode") = @code
                ORDER BY d."IsPrimary" DESC, d."TenantDomainId"
                LIMIT 1
                """, cn);

            cmd.Parameters.AddWithValue("code", tenantCode.Trim().ToUpperInvariant());
            return await cmd.ExecuteScalarAsync(ct) as string;
        }
    }


    //===========================================================
    // Every company that may open the ERP (background jobs run
    // once per company). Read fresh each time (jobs run rarely).
    //===========================================================

    public async Task<List<TenantInfo>> ListOpenAsync(CancellationToken ct = default)
    {
        var list = new List<TenantInfo>();

        if (string.IsNullOrWhiteSpace(_controlConnection))
        {
            return list;
        }

        var hosts = new List<string>();

        try
        {
        await using (NpgsqlConnection cn = new(_controlConnection))
        {
            await cn.OpenAsync(ct);

            // one address per company (its primary one)
            await using NpgsqlCommand cmd = new(
                """
                SELECT DISTINCT ON (t."TenantId") lower(d."HostName")
                FROM public."Tenants" t
                JOIN public."TenantDomains" d ON d."TenantId" = t."TenantId"
                WHERE t."Status" IN ('Trial', 'Active', 'Grace', 'ReadOnly')
                  AND t."DatabaseName" IS NOT NULL
                ORDER BY t."TenantId", d."IsPrimary" DESC, d."TenantDomainId"
                """, cn);

            await using NpgsqlDataReader r = await cmd.ExecuteReaderAsync(ct);

            while (await r.ReadAsync(ct))
            {
                hosts.Add(r.GetString(0));
            }
        }
        }
        catch (Exception) when (!ct.IsCancellationRequested)
        {
            // AppCore_Control not reachable : the companies of the
            // last known map (one address each)
            hosts = _known.Values
                .GroupBy(r => r.TenantCode, StringComparer.OrdinalIgnoreCase)
                .Select(g => g.First().HostName)
                .ToList();
        }

        foreach (string host in hosts)
        {
            TenantLookup lookup = await ResolveAsync(host, ct);

            if (lookup.Tenant is TenantInfo t && !list.Any(x => x.TenantCode == t.TenantCode))
            {
                list.Add(t);
            }
        }

        return list;
    }


    // after a change in the Console (later : called by the Console)
    public void Forget()
    {
        _cache.Clear();
        _defaultLimits = null;
    }


    //===========================================================
    // Tenancy:Mode = Off : the limits of the tenant whose database
    // is ConnectionStrings:DefaultConnection. Cached like a tenant.
    // No Control connection or no such tenant : null (nothing is
    // limited, the ERP keeps working).
    //
    // AppCore_Control not reachable (2026-11-20, review B7) : the
    // last good answer, kept in memory and in a small file beside
    // the map file (tenant-limits-<database>.json), so an outage or
    // a restart during one does not lift the limits or switch every
    // module on. Never answered yet : null, as before.
    //===========================================================

    private (TenantLimits? Limits, DateTime Until)? _defaultLimits;

    // the last answer AppCore_Control gave for this database
    private TenantLimits? _lastDefaultLimits;

    // the answer above was written to (or cleared from) the file
    private bool _limitsRemembered;

    public async Task<TenantLimits?> LimitsOfDefaultDatabaseAsync(CancellationToken ct = default)
    {
        if (_defaultLimits is { } hit && hit.Until > DateTime.UtcNow)
        {
            return hit.Limits;
        }

        TenantLimits? limits = null;

        bool found = false;

        // AppCore_Control was asked and answered
        bool answered = false;

        string? database = null;

        try
        {
            database =
                string.IsNullOrWhiteSpace(_defaultConnection)
                    ? null
                    : new NpgsqlConnectionStringBuilder(_defaultConnection).Database;

            if (!string.IsNullOrWhiteSpace(_controlConnection) && !string.IsNullOrWhiteSpace(database))
            {
                await using NpgsqlConnection cn = new(_controlConnection);
                await cn.OpenAsync(ct);

                await using NpgsqlCommand cmd = new(
                    """
                    SELECT (to_jsonb(t) ->> 'MaxCompanies')::int,
                           (to_jsonb(t) ->> 'MaxBranches')::int,
                           (to_jsonb(t) ->> 'MaxUsers')::int,
                           COALESCE(to_jsonb(t) ->> 'DisabledModules', ''),
                           COALESCE(to_jsonb(t) ->> 'ReadOnlyModules', ''),
                           COALESCE(to_jsonb(t) ->> 'BasicModules', '')
                    FROM public."Tenants" t
                    WHERE lower(t."DatabaseName") = lower(@database)
                    ORDER BY t."TenantId"
                    LIMIT 1
                    """, cn);

                cmd.Parameters.AddWithValue("database", database);

                await using NpgsqlDataReader r = await cmd.ExecuteReaderAsync(ct);

                if (await r.ReadAsync(ct))
                {
                    found = true;

                    limits = new TenantLimits(
                        r.IsDBNull(0) ? 1 : Math.Max(1, r.GetInt32(0)),
                        r.IsDBNull(1) ? null : r.GetInt32(1),
                        r.IsDBNull(2) ? null : r.GetInt32(2),
                        r.IsDBNull(3) ? string.Empty : r.GetString(3),
                        r.IsDBNull(4) ? string.Empty : r.GetString(4),
                        r.IsDBNull(5) ? string.Empty : r.GetString(5));
                }

                answered = true;
            }
        }
        catch (Exception) when (!ct.IsCancellationRequested)
        {
            // AppCore_Control not reachable : the last good answer
            limits = _lastDefaultLimits ?? ReadLimitsFile(database);
        }

        if (answered)
        {
            RememberLimits(database!, limits);
        }

        _defaultLimits = (limits, DateTime.UtcNow.AddSeconds(found ? _options.CacheSecondsInUse : 15));

        return limits;
    }


    //===========================================================
    // Read AppCore_Control
    //===========================================================

    // The limits and the company's own login key are read through
    // to_jsonb so this still works on a Control database where
    // 05_Tenant_Limits.sql / 06_Multi_Product_Databases.sql have not
    // run yet (then : 1 company, no branch limit, the server's key).
    private const string Sql =
        """
        SELECT t."TenantCode", t."DisplayName", t."Status", t."DatabaseName",
               s."Host", s."Port",
               COALESCE(NULLIF(to_jsonb(t) ->> 'CredentialKey', ''), s."CredentialKey") AS "CredentialKey",
               s."Status" AS "ServerStatus",
               (to_jsonb(t) ->> 'MaxCompanies')::int AS "MaxCompanies",
               (to_jsonb(t) ->> 'MaxBranches')::int AS "MaxBranches",
               (to_jsonb(t) ->> 'MaxUsers')::int AS "MaxUsers",
               COALESCE(to_jsonb(t) ->> 'DisabledModules', '') AS "DisabledModules",
               to_jsonb(t) ->> 'DbUsername' AS "DbUsername",
               to_jsonb(t) ->> 'DbPasswordSealed' AS "DbPasswordSealed",
               s."CredentialKey" AS "ServerKey",
               COALESCE(to_jsonb(t) ->> 'ReadOnlyModules', '') AS "ReadOnlyModules",
               COALESCE(to_jsonb(t) ->> 'BasicModules', '') AS "BasicModules"
        FROM public."TenantDomains" d
        JOIN public."Tenants" t ON t."TenantId" = d."TenantId"
        LEFT JOIN public."DatabaseServers" s ON s."DatabaseServerId" = t."DatabaseServerId"
        WHERE lower(d."HostName") = @host
        LIMIT 1
        """;

    private async Task<TenantLookup> LoadAsync(string host, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(_controlConnection))
        {
            return new TenantLookup(null, "ConnectionStrings:Control is not set on this server.");
        }

        await using NpgsqlConnection cn = new(_controlConnection);
        await cn.OpenAsync(ct);

        await using NpgsqlCommand cmd = new(Sql, cn);
        cmd.Parameters.AddWithValue("host", host);

        await using NpgsqlDataReader r = await cmd.ExecuteReaderAsync(ct);

        if (!await r.ReadAsync(ct))
        {
            // AppCore_Control answered and does not have this address
            // (removed in the Console) : out of the last known map too
            ForgetAddress(host);

            return new TenantLookup(null, "This address is not registered.");
        }

        TenantRow row = new()
        {
            HostName = host,
            TenantCode = r.GetString(0),
            DisplayName = r.GetString(1),
            Status = r.GetString(2),
            DatabaseName = r.IsDBNull(3) ? null : r.GetString(3),
            ServerHost = r.IsDBNull(4) ? null : r.GetString(4),
            ServerPort = r.IsDBNull(5) ? 5432 : r.GetInt32(5),
            CredentialKey = r.IsDBNull(6) ? null : r.GetString(6),
            MaxCompanies = r.IsDBNull(8) ? 1 : Math.Max(1, r.GetInt32(8)),
            MaxBranches = r.IsDBNull(9) ? null : r.GetInt32(9),
            MaxUsers = r.IsDBNull(10) ? null : r.GetInt32(10),
            DisabledModules = r.IsDBNull(11) ? string.Empty : r.GetString(11),
            DbUsername = r.IsDBNull(12) ? null : r.GetString(12),
            DbPasswordSealed = r.IsDBNull(13) ? null : r.GetString(13),
            ServerKey = r.IsDBNull(14) ? null : r.GetString(14),
            ReadOnlyModules = r.IsDBNull(15) ? string.Empty : r.GetString(15),
            BasicModules = r.IsDBNull(16) ? string.Empty : r.GetString(16)
        };

        Remember(row);

        return Build(row);
    }


    //===========================================================
    // A company's row -> its connection (or why it cannot open)
    //===========================================================

    private TenantLookup Build(TenantRow row)
    {
        string host = row.HostName;
        string code = row.TenantCode;
        string name = row.DisplayName;
        string status = row.Status;
        string? database = row.DatabaseName;
        string? serverHost = row.ServerHost;
        int serverPort = row.ServerPort;
        string? credentialKey = row.CredentialKey;
        int maxCompanies = row.MaxCompanies;
        int? maxBranches = row.MaxBranches;
        int? maxUsers = row.MaxUsers;
        string disabledModules = row.DisabledModules ?? string.Empty;
        string readOnlyModules = row.ReadOnlyModules ?? string.Empty;
        string basicModules = row.BasicModules ?? string.Empty;

        if (!OpenStatuses.Contains(status))
        {
            return new TenantLookup(null, $"This company is {status.ToLowerInvariant()}.");
        }

        bool sealedLogin =
            !string.IsNullOrWhiteSpace(row.DbUsername) && !string.IsNullOrWhiteSpace(row.DbPasswordSealed);

        if (string.IsNullOrWhiteSpace(database) || string.IsNullOrWhiteSpace(serverHost)
            || (string.IsNullOrWhiteSpace(credentialKey) && !sealedLogin))
        {
            return new TenantLookup(null, "This company has no database yet.");
        }

        // 1. this server's appsettings (older clients)
        // 2. the sealed login from AppCore_Control (2026-11-20)
        TenancyCredential? login = null;

        if (!string.IsNullOrWhiteSpace(credentialKey)
            && _options.Credentials.TryGetValue(credentialKey, out TenancyCredential? fromSettings)
            && !string.IsNullOrWhiteSpace(fromSettings.Username))
        {
            login = fromSettings;
        }
        else if (sealedLogin)
        {
            string password;

            try
            {
                password = _seal.Open(row.DbPasswordSealed!);
            }
            catch (Exception)
            {
                return new TenantLookup(null, "The company's sealed database login cannot be opened on this server (key file missing or changed).");
            }

            TenancyServerAddress? address = null;

            if (!string.IsNullOrWhiteSpace(row.ServerKey))
            {
                _options.ServerAddresses.TryGetValue(row.ServerKey, out address);
            }

            login = new TenancyCredential
            {
                Username = row.DbUsername!,
                Password = password,
                Host = address?.Host,
                Port = address?.Port
            };
        }

        if (login is null)
        {
            return new TenantLookup(null, $"Tenancy:Credentials:{credentialKey} is not set on this server, and the company has no sealed login.");
        }

        // start from DefaultConnection so its options (timeouts ...) carry over
        NpgsqlConnectionStringBuilder b = new(_defaultConnection ?? string.Empty)
        {
            Host = login.Host ?? serverHost,
            Port = login.Port ?? serverPort,
            Database = database,
            Username = login.Username,
            Password = login.Password
        };

        if (b.KeepAlive == 0)
        {
            b.KeepAlive = 30;
        }

        if (b.ConnectionIdleLifetime == 300)
        {
            b.ConnectionIdleLifetime = 60;
        }

        return new TenantLookup(new TenantInfo(code, name, status, host, database, b.ConnectionString, maxCompanies, maxBranches, maxUsers, disabledModules, readOnlyModules, basicModules), null);
    }


    //===========================================================
    // Last known map (file; no clear passwords : sealed ones only)
    //===========================================================

    public sealed class TenantRow
    {
        public string HostName { get; set; } = string.Empty;
        public string TenantCode { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string? DatabaseName { get; set; }
        public string? ServerHost { get; set; }
        public int ServerPort { get; set; } = 5432;
        public string? CredentialKey { get; set; }
        public int MaxCompanies { get; set; } = 1;
        public int? MaxBranches { get; set; }
        public int? MaxUsers { get; set; }
        public string DisabledModules { get; set; } = string.Empty;
        // (2026-11-27) modules set read-only in the Console
        public string ReadOnlyModules { get; set; } = string.Empty;
        // (2026-11-28) modules set basic in the Console
        public string BasicModules { get; set; } = string.Empty;
        // sealed login (encrypted : only this server can open it)
        public string? DbUsername { get; set; }
        public string? DbPasswordSealed { get; set; }
        public string? ServerKey { get; set; }
    }

    private static readonly JsonSerializerOptions MapJson = new() { WriteIndented = true };


    //===========================================================
    // Last good limits of the default database (Mode Off, B7)
    //===========================================================

    private string LimitsFile(string database)
    {
        string safe = new(database.ToLowerInvariant().Select(c => char.IsLetterOrDigit(c) || c == '_' || c == '-' ? c : '_').ToArray());

        return Path.Combine(Path.GetDirectoryName(_mapFile)!, $"tenant-limits-{safe}.json");
    }

    // limits null = AppCore_Control has no tenant for this database
    private void RememberLimits(string database, TenantLimits? limits)
    {
        if (_limitsRemembered && _lastDefaultLimits == limits)
        {
            return;
        }

        _lastDefaultLimits = limits;
        _limitsRemembered = true;

        try
        {
            lock (_fileLock)
            {
                string file = LimitsFile(database);

                if (limits is null)
                {
                    File.Delete(file);

                    return;
                }

                Directory.CreateDirectory(Path.GetDirectoryName(file)!);

                string temp = file + ".tmp";

                File.WriteAllText(
                    temp,
                    JsonSerializer.Serialize(
                        new SavedLimits
                        {
                            MaxCompanies = limits.MaxCompanies,
                            MaxBranches = limits.MaxBranches,
                            MaxUsers = limits.MaxUsers,
                            DisabledModules = limits.DisabledModules,
                            ReadOnlyModules = limits.ReadOnlyModules,
                            BasicModules = limits.BasicModules
                        },
                        MapJson));

                File.Move(temp, file, true);
            }
        }
        catch (Exception)
        {
            // a safety net : never stop a request for it
        }
    }

    private TenantLimits? ReadLimitsFile(string? database)
    {
        if (string.IsNullOrWhiteSpace(database))
        {
            return null;
        }

        try
        {
            lock (_fileLock)
            {
                string file = LimitsFile(database);

                if (!File.Exists(file))
                {
                    return null;
                }

                SavedLimits? saved = JsonSerializer.Deserialize<SavedLimits>(File.ReadAllText(file));

                return saved is null
                    ? null
                    : new TenantLimits(Math.Max(1, saved.MaxCompanies), saved.MaxBranches, saved.MaxUsers, saved.DisabledModules ?? string.Empty, saved.ReadOnlyModules ?? string.Empty, saved.BasicModules ?? string.Empty);
            }
        }
        catch (Exception)
        {
            return null;
        }
    }

    private sealed class SavedLimits
    {
        public int MaxCompanies { get; set; } = 1;
        public int? MaxBranches { get; set; }
        public int? MaxUsers { get; set; }
        public string? DisabledModules { get; set; }
        public string? ReadOnlyModules { get; set; }
        public string? BasicModules { get; set; }
    }

    private void ReadMapFile()
    {
        try
        {
            if (!File.Exists(_mapFile))
            {
                return;
            }

            List<TenantRow>? rows =
                JsonSerializer.Deserialize<List<TenantRow>>(File.ReadAllText(_mapFile));

            foreach (TenantRow row in rows ?? new List<TenantRow>())
            {
                if (!string.IsNullOrWhiteSpace(row.HostName))
                {
                    _known[row.HostName.ToLowerInvariant()] = row;
                }
            }
        }
        catch (Exception)
        {
            // a damaged file is ignored : it is written again on the
            // next lookup
        }
    }

    private void Remember(TenantRow row)
    {
        if (_known.TryGetValue(row.HostName, out TenantRow? old)
            && JsonSerializer.Serialize(old) == JsonSerializer.Serialize(row))
        {
            return;
        }

        _known[row.HostName] = row;

        WriteMapFile();
    }

    // an address AppCore_Control no longer has
    private void ForgetAddress(string host)
    {
        if (_known.TryRemove(host, out _))
        {
            WriteMapFile();
        }
    }

    private void WriteMapFile()
    {
        try
        {
            lock (_fileLock)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(_mapFile)!);

                string temp = _mapFile + ".tmp";

                File.WriteAllText(
                    temp,
                    JsonSerializer.Serialize(_known.Values.OrderBy(r => r.HostName).ToList(), MapJson));

                File.Move(temp, _mapFile, true);
            }
        }
        catch (Exception)
        {
            // the map is a safety net : never stop a request for it
        }
    }
}
