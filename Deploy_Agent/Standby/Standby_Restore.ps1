#==================================================================
# Standby_Restore.ps1   (2026-12-27)
# ----------------------------------------------------------------
# Runs on the STANDBY server only (skyhost, after the clients have
# moved to the live server). Every night it restores the newest
# backup of every client database that arrived from the live server.
#
# It OVERWRITES the databases on this server. So it refuses to run
# unless the file  THIS-SERVER-IS-STANDBY.txt  is in the backup
# folder. Never put that file on the live server.
#
# The backups are the ERP's own nightly backups (Data Management :
# "Other PC folder"), each with its small .json file beside it, and
# the files written by Control_Backup.ps1.
#
# No password is written here : the Windows account that runs the
# task keeps the postgres password in its pgpass.conf (see README).
#
#   powershell -ExecutionPolicy Bypass -File Standby_Restore.ps1
#   ... -BackupRoot D:\AppCoreStandby   ... -WhatIf  (only lists)
#==================================================================
param(
    [string]$BackupRoot = 'C:\AppCoreStandby',
    [string]$PgHost = 'localhost',
    [int]$PgPort = 5432,
    [string]$PgUser = 'postgres',
    [string]$ToolsFolder = '',
    [switch]$WhatIf
)

$ErrorActionPreference = 'Continue'
$marker = Join-Path $BackupRoot 'THIS-SERVER-IS-STANDBY.txt'
$logFile = Join-Path $BackupRoot 'standby-restore.log'
$stateFile = Join-Path $BackupRoot 'standby-restore.state.json'

function Write-Log([string]$text) {
    $line = ('{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $text)
    Write-Host $line
    if (Test-Path $BackupRoot) { Add-Content -Path $logFile -Value $line -Encoding utf8 }
}

function Find-Tool([string]$name) {
    if ($ToolsFolder -ne '' -and (Test-Path (Join-Path $ToolsFolder $name))) { return (Join-Path $ToolsFolder $name) }
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $found = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending |
        ForEach-Object { Join-Path $_.FullName ('bin\' + $name) } |
        Where-Object { Test-Path $_ } |
        Select-Object -First 1
    return $found
}

if (-not (Test-Path $BackupRoot)) { Write-Host "Folder not found : $BackupRoot"; exit 1 }
if (-not (Test-Path $marker)) {
    Write-Log "REFUSED : $marker is missing. This script overwrites databases; it runs on the standby server only."
    exit 1
}

$psql = Find-Tool 'psql.exe'
$pgRestore = Find-Tool 'pg_restore.exe'
if (-not $psql -or -not $pgRestore) { Write-Log 'psql.exe / pg_restore.exe not found : give -ToolsFolder.'; exit 1 }

$common = @('-h', $PgHost, '-p', "$PgPort", '-U', $PgUser, '--no-password')

# What was restored last time (database -> backup file name)
$state = @{}
if (Test-Path $stateFile) {
    try {
        $saved = Get-Content $stateFile -Raw | ConvertFrom-Json
        foreach ($p in $saved.PSObject.Properties) { $state[$p.Name] = [string]$p.Value }
    } catch { $state = @{} }
}

# The newest backup of each database (Template and "Before ..." backups are left out)
$newest = @{}
Get-ChildItem $BackupRoot -Recurse -Filter '*.backup' -File -ErrorAction SilentlyContinue | ForEach-Object {
    $sidecar = $_.FullName + '.json'
    if (-not (Test-Path $sidecar)) { return }
    try { $meta = Get-Content $sidecar -Raw | ConvertFrom-Json } catch { return }
    $database = [string]$meta.Database
    $kind = [string]$meta.Kind
    if ($database -notmatch '^[A-Za-z0-9_\-]+$') { return }
    if ($kind -eq 'Template' -or $kind -like 'Before*') { return }
    if (-not $newest.ContainsKey($database) -or $_.LastWriteTime -gt $newest[$database].LastWriteTime) {
        $newest[$database] = $_
    }
}

if ($newest.Count -eq 0) { Write-Log 'No backup found : nothing to do.'; exit 0 }

# Logins of the client databases (written by Control_Backup.ps1). "already exists" lines are normal.
$roles = Get-ChildItem $BackupRoot -Recurse -Filter 'roles.sql' -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($roles -and -not $WhatIf) {
    & $psql @common -d postgres -q -f $roles.FullName 2>$null | Out-Null
    Write-Log "Logins applied from $($roles.FullName)."
}

$failed = 0
foreach ($database in ($newest.Keys | Sort-Object)) {
    $file = $newest[$database]

    if ($state[$database] -eq $file.Name) { Write-Log "$database : $($file.Name) is restored already."; continue }
    if ($WhatIf) { Write-Log "$database : would restore $($file.FullName)"; continue }

    $exists = (& $psql @common -d postgres -At -c "SELECT 1 FROM pg_database WHERE datname = '$database'")
    if ("$exists".Trim() -ne '1') {
        & $psql @common -d postgres -q -c "CREATE DATABASE `"$database`" ENCODING 'UTF8'"
        if ($LASTEXITCODE -ne 0) { Write-Log "$database : could not be created."; $failed++; continue }
    }

    # Nobody may be connected while the copy is put in
    & $psql @common -d postgres -q -At -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$database' AND pid <> pg_backend_pid()" | Out-Null

    & $pgRestore @common -d $database --clean --if-exists --single-transaction $file.FullName
    if ($LASTEXITCODE -ne 0) {
        Write-Log "$database : RESTORE FAILED ($($file.Name)). The database is as it was before."
        $failed++
        continue
    }

    $state[$database] = $file.Name
    Write-Log "$database : restored from $($file.Name) ($([math]::Round($file.Length / 1MB, 1)) MB)."
}

if (-not $WhatIf) { ($state | ConvertTo-Json) | Out-File -FilePath $stateFile -Encoding utf8 }

if ($failed -gt 0) { Write-Log "Finished with $failed failure(s)."; exit 2 }
Write-Log 'Finished : all databases are up to date.'
exit 0
