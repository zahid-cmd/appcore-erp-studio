#==================================================================
# Standby_Pull.ps1   (2026-12-30)
# ----------------------------------------------------------------
# Runs on the STANDBY server only (skyhost), every night. It FETCHES
# a copy of the Console database, the template and every client
# database from the live server (Singapore) over Tailscale, keeps
# each copy as a file, and puts it into the PostgreSQL of this
# server. No shared folder and no setting in the ERP is needed.
#
# On the live server it only READS, with the login appcore_standby
# (made by LIVE_Make_Standby_Reader.cmd).
#
# On THIS server it REPLACES the databases of the same names. So :
#   - it refuses to run unless THIS-SERVER-IS-STANDBY.txt is in the
#     backup folder. Never put that file on the live server.
#   - the local port must be given (-LocalPort) : this PC has more
#     than one PostgreSQL. It refuses a PostgreSQL that holds
#     databases of another product.
#   - a database is replaced only after its new copy was restored
#     completely beside it; if anything fails, the old one stays.
#   - the first time it meets a database that it did not put here
#     itself, it saves that database to  _before-standby\  first.
#
# After each database it adds ONE line to the table StandbyCopies of the
# Console database on the live server (18_Standby_Copies.sql) : the
# Console page "Backup Center" shows those lines. If that cannot be
# written, the copy itself goes on as usual.
#
# Passwords are in no script : they are read from the password file
# (-PassFile, two lines, see README). Keep that file closed.
#
#   powershell -ExecutionPolicy Bypass -File Standby_Pull.ps1 -LocalPort 5433 -WhatIf
#   powershell -ExecutionPolicy Bypass -File Standby_Pull.ps1 -LocalPort 5433
#==================================================================
param(
    [Parameter(Mandatory = $true)][int]$LocalPort,
    [string]$LiveHost = '100.92.102.101',
    [int]$LivePort = 5432,
    [string]$LiveUser = 'appcore_standby',
    [string]$LocalUser = 'postgres',
    [string]$BackupRoot = 'C:\AppCoreStandby',
    [string]$PassFile = 'C:\AppCore\standby\pgpass.conf',
    [string]$ToolsFolder = '',
    [string]$ControlDatabase = 'AppCore_Control',
    [int]$Keep = 14,
    [switch]$WhatIf
)

$ErrorActionPreference = 'Continue'
$marker = Join-Path $BackupRoot 'THIS-SERVER-IS-STANDBY.txt'
$logFile = Join-Path $BackupRoot 'standby-pull.log'
$stateFile = Join-Path $BackupRoot 'standby-pull.state.json'
$namePattern = '^AppCore(Tpl)?_[A-Za-z0-9_]+$'
$leftOut = @('AppCore_Control_Dev')

function Write-Log([string]$text) {
    $line = ('{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $text)
    Write-Host $line
    if (Test-Path $BackupRoot) { Add-Content -Path $logFile -Value $line -Encoding utf8 }
}

function Find-Tool([string]$name) {
    if ($ToolsFolder -ne '' -and (Test-Path (Join-Path $ToolsFolder $name))) { return (Join-Path $ToolsFolder $name) }
    $found = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending |
        ForEach-Object { Join-Path $_.FullName ('bin\' + $name) } |
        Where-Object { Test-Path $_ } |
        Select-Object -First 1
    if ($found) { return $found }
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

if (-not (Test-Path $BackupRoot)) { Write-Host "Folder not found : $BackupRoot"; exit 1 }
if (-not (Test-Path $marker)) {
    Write-Log "REFUSED : $marker is missing. This script replaces databases; it runs on the standby server only."
    exit 1
}
if (-not (Test-Path $PassFile)) { Write-Log "REFUSED : the password file was not found : $PassFile"; exit 1 }
if ($LiveHost -match '^(localhost|127\.|::1)' -or $LiveHost -eq $env:COMPUTERNAME) {
    Write-Log 'REFUSED : the live server cannot be this PC.'
    exit 1
}

$psql = Find-Tool 'psql.exe'
$pgDump = Find-Tool 'pg_dump.exe'
$pgRestore = Find-Tool 'pg_restore.exe'
if (-not $psql -or -not $pgDump -or -not $pgRestore) { Write-Log 'psql.exe / pg_dump.exe / pg_restore.exe not found : give -ToolsFolder.'; exit 1 }

$env:PGPASSFILE = $PassFile
$env:PGCONNECT_TIMEOUT = '20'
$live = @('-h', $LiveHost, '-p', "$LivePort", '-U', $LiveUser, '--no-password')
$local = @('-h', 'localhost', '-p', "$LocalPort", '-U', $LocalUser, '--no-password')

function Local-Sql([string]$sql) {
    # The statement goes in by the input, not as an argument : Windows PowerShell
    # drops the "double quotes" of an argument, and a database name loses its capitals.
    $out = $sql | & $psql @local -d postgres -X -q -At -v ON_ERROR_STOP=1 -f - 2>&1
    return @{ Ok = ($LASTEXITCODE -eq 0); Text = (($out | ForEach-Object { "$_" }) -join ' ').Trim() }
}

# ---- this server : the right PostgreSQL ? ------------------------
$check = Local-Sql 'SHOW data_directory'
if (-not $check.Ok) { Write-Log "REFUSED : PostgreSQL of this server does not answer on port $LocalPort ($($check.Text))"; exit 1 }
$dataFolder = $check.Text
# The folder name tells nothing (on skyhost the AppCore databases are in a
# folder named Master_ERP_Server). What is in it tells : a PostgreSQL that
# holds a database of another product is not touched.
$others = @(& $psql @local -d postgres -X -q -At -c "SELECT datname FROM pg_database WHERE NOT datistemplate AND datname <> 'postgres' AND datname !~ '^AppCore'" 2>$null |
    ForEach-Object { "$_".Trim() } | Where-Object { $_ -ne '' })
if ($LASTEXITCODE -ne 0) { Write-Log "REFUSED : the databases of port $LocalPort could not be listed."; exit 1 }
if ($others.Count -gt 0) {
    Write-Log "REFUSED : the PostgreSQL on port $LocalPort ($dataFolder) holds databases of another product ($($others -join ', ')). Give the port of the AppCore one."
    exit 1
}
$localVersion = (Local-Sql 'SHOW server_version_num').Text

# ---- the live server : does it answer, what is there ? -----------
$liveVersion = (& $psql @live -d postgres -X -q -At -c 'SHOW server_version_num' 2>&1 | ForEach-Object { "$_" }) -join ' '
if ($LASTEXITCODE -ne 0) { Write-Log "STOPPED : the live server does not answer ($liveVersion). Nothing was changed."; exit 2 }
if ([int]([int]$liveVersion / 10000) -gt [int]([int]$localVersion / 10000)) {
    Write-Log "REFUSED : the live PostgreSQL ($liveVersion) is newer than this one ($localVersion)."
    exit 1
}

$listSql = "SELECT datname FROM pg_database WHERE datallowconn AND NOT datistemplate AND datname ~ '$namePattern' ORDER BY datname"
$names = @(& $psql @live -d postgres -X -q -At -c $listSql 2>$null | ForEach-Object { "$_".Trim() } |
    Where-Object { $_ -match $namePattern -and $leftOut -notcontains $_ })
if ($names.Count -eq 0) { Write-Log 'STOPPED : no database was found on the live server. Nothing was changed.'; exit 2 }

# What this script put here before (database -> file name)
$state = @{}
if (Test-Path $stateFile) {
    try {
        $saved = Get-Content $stateFile -Raw | ConvertFrom-Json
        foreach ($p in $saved.PSObject.Properties) { $state[$p.Name] = [string]$p.Value }
    } catch { $state = @{} }
}

# ---- one line per database for the Console's Backup Center ---------
$runId = [guid]::NewGuid().ToString()
$runStarted = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
$reportOff = $false

function Report-Copy([string]$database, [string]$result, [string]$message, [string]$fileName, [string]$started) {
    if ($WhatIf -or $script:reportOff) { return }
    $size = 'NULL'
    if ($fileName -ne '' -and (Test-Path (Join-Path (Join-Path $BackupRoot $database) $fileName))) {
        $size = "$((Get-Item (Join-Path (Join-Path $BackupRoot $database) $fileName)).Length)"
    }
    $text = ($message -replace "[\r\n]+", ' ').Trim()
    if ($text.Length -gt 480) { $text = $text.Substring(0, 480) }
    $text = $text.Replace("'", "''")
    $fileSql = 'NULL'
    if ($fileName -ne '') { $fileSql = "'" + $fileName.Replace("'", "''") + "'" }
    $hostName = "$env:COMPUTERNAME".Replace("'", "''")
    $sql = 'INSERT INTO public."StandbyCopies" ("RunId", "RunStartedDate", "DatabaseName", "Result", "Message", "SizeBytes", "FileName", "StartedDate", "StandbyHost") ' +
        "VALUES ('$runId', '$runStarted', '$database', '$result', '$text', $size, $fileSql, '$started', '$hostName')"
    $out = $sql | & $psql @live -d $ControlDatabase -X -q -At -v ON_ERROR_STOP=1 -f - 2>&1
    if ($LASTEXITCODE -ne 0) {
        $script:reportOff = $true
        $said = (($out | ForEach-Object { "$_" }) -join ' ').Trim()
        Write-Log "Note : the Backup Center of the Console could not be told ($said). The copies go on. Run 18_Standby_Copies.sql on the live Console database."
    }
}

Write-Log "Start : $($names.Count) database(s) on the live server $LiveHost, this server port $LocalPort ($dataFolder)."

$failed = 0
$done = 0
foreach ($database in $names) {
    $folder = Join-Path $BackupRoot $database
    $stamp = Get-Date -Format 'yyyy-MM-dd_HHmmss'
    $began = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        $file = Join-Path $folder ("{0}_{1}.backup" -f $database, $stamp)
    $incoming = $database + '__incoming'

    $can = (& $psql @live -d $database -X -q -At -c 'SELECT 1' 2>&1 | ForEach-Object { "$_" }) -join ' '
    if ($LASTEXITCODE -ne 0) {
        Write-Log "$database : NOT COPIED, the standby login may not open it. On the live server run LIVE_Make_Standby_Reader.cmd again."
        Report-Copy $database 'Failed' 'The standby login may not open this database. On the live server run LIVE_Make_Standby_Reader.cmd again.' '' $began
        $failed++
        continue
    }

    if ($WhatIf) {
        $here = (Local-Sql "SELECT count(*) FROM pg_database WHERE datname = '$database'").Text
        $note = 'new on this server'
        if ($here -eq '1' -and $state.ContainsKey($database)) { $note = 'replaces the copy of ' + $state[$database] }
        elseif ($here -eq '1') { $note = 'is here already from before : it would be saved to _before-standby first, then replaced' }
        Write-Log "$database : would be copied ($note)."
        continue
    }

    # 1. the copy, as a file
    if (-not (Test-Path $folder)) { New-Item -ItemType Directory -Force $folder | Out-Null }
    & $pgDump @live -d $database -Fc -f $file 2>&1 | ForEach-Object { Write-Log "   pg_dump : $_" }
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $file) -or (Get-Item $file).Length -eq 0) {
        Write-Log "$database : COPY FAILED. The database on this server is as it was."
        if (Test-Path $file) { Remove-Item $file -Force -Confirm:$false }
        Report-Copy $database 'Failed' 'The copy could not be fetched from the live server.' '' $began
        $failed++
        continue
    }

    # 2. restored beside the old one
    $r = Local-Sql "DROP DATABASE IF EXISTS `"$incoming`" WITH (FORCE)"
    $r = Local-Sql "CREATE DATABASE `"$incoming`" TEMPLATE template0 ENCODING 'UTF8'"
    if (-not $r.Ok) { Write-Log "$database : the new copy could not be started ($($r.Text)). Old one kept."; Report-Copy $database 'Failed' 'The new copy could not be started on the standby server.' '' $began; $failed++; continue }

    # What pg_restore says goes to a file : read through PowerShell its lines lose their text.
    $errFile = Join-Path $folder 'last-restore-messages.txt'
    $restoreArgs = @('-h', 'localhost', '-p', "$LocalPort", '-U', $LocalUser, '--no-password', '-d', $incoming,
        '--no-owner', '--no-privileges', '--exit-on-error', ('"' + $file + '"'))
    $proc = Start-Process -FilePath $pgRestore -ArgumentList $restoreArgs -NoNewWindow -Wait -PassThru `
        -RedirectStandardError $errFile -RedirectStandardOutput ($errFile + '.out')
    Remove-Item ($errFile + '.out') -Force -Confirm:$false -ErrorAction SilentlyContinue
    if ($proc.ExitCode -ne 0) {
        $said = @(Get-Content $errFile -ErrorAction SilentlyContinue | Where-Object { "$_".Trim() -ne '' } | Select-Object -First 6)
        Write-Log "$database : RESTORE FAILED. The database on this server is as it was. pg_restore said :"
        foreach ($line in $said) { Write-Log "      $line" }
        $r = Local-Sql "DROP DATABASE IF EXISTS `"$incoming`" WITH (FORCE)"
        Report-Copy $database 'Failed' 'The copy was fetched but could not be put into the standby server.' '' $began
        $failed++
        continue
    }

    # 3. a database that was here before this script : saved once
    $here = (Local-Sql "SELECT count(*) FROM pg_database WHERE datname = '$database'").Text
    if ($here -eq '1' -and -not $state.ContainsKey($database)) {
        $beforeFolder = Join-Path $BackupRoot '_before-standby'
        if (-not (Test-Path $beforeFolder)) { New-Item -ItemType Directory -Force $beforeFolder | Out-Null }
        $beforeFile = Join-Path $beforeFolder ("{0}_before_{1}.backup" -f $database, $stamp)
        & $pgDump @local -d $database -Fc -f $beforeFile 2>&1 | ForEach-Object { Write-Log "   pg_dump : $_" }
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path $beforeFile)) {
            Write-Log "$database : the old database of this server could not be saved, so it was NOT replaced."
            $r = Local-Sql "DROP DATABASE IF EXISTS `"$incoming`" WITH (FORCE)"
            Report-Copy $database 'Failed' 'The old database of the standby server could not be saved, so it was not replaced.' '' $began
            $failed++
            continue
        }
        Write-Log "$database : the old database of this server was saved to $beforeFile."
    }

    # 4. the swap
    if ($here -eq '1') {
        $r = Local-Sql "DROP DATABASE `"$database`" WITH (FORCE)"
        if (-not $r.Ok) {
            Write-Log "$database : the old one could not be removed ($($r.Text)). It is kept; the new copy is only in the file."
            $r = Local-Sql "DROP DATABASE IF EXISTS `"$incoming`" WITH (FORCE)"
            Report-Copy $database 'Failed' 'The old database of the standby server could not be removed. The new copy is only in the file.' '' $began
            $failed++
            continue
        }
    }
    $r = Local-Sql "ALTER DATABASE `"$incoming`" RENAME TO `"$database`""
    if (-not $r.Ok) {
        Write-Log "$database : the new copy could not take its name ($($r.Text)). It is here as $incoming and in the file."
        Report-Copy $database 'Failed' 'The new copy could not take its name on the standby server.' '' $began
        $failed++
        continue
    }

    $state[$database] = (Split-Path $file -Leaf)
    $done++
    Report-Copy $database 'Copied' '' (Split-Path $file -Leaf) $began
    Write-Log "$database : copied ($([math]::Round((Get-Item $file).Length / 1MB, 1)) MB)."

    # 5. keep the last $Keep files
    Get-ChildItem $folder -Filter '*.backup' -File |
        Sort-Object LastWriteTime -Descending |
        Select-Object -Skip $Keep |
        ForEach-Object { Remove-Item $_.FullName -Force -Confirm:$false }
}

if ($WhatIf) { Write-Log 'Finished : this was only a list, nothing was changed.'; if ($failed -gt 0) { exit 2 }; exit 0 }

($state | ConvertTo-Json) | Out-File -FilePath $stateFile -Encoding utf8

if ($failed -gt 0) { Write-Log "Finished : $done copied, $failed NOT copied. Read the lines above."; exit 2 }
Write-Log "Finished : all $done database(s) are up to date."
exit 0
