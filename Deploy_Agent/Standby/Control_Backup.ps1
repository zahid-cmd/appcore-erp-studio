#==================================================================
# Control_Backup.ps1   (2026-12-27)
# ----------------------------------------------------------------
# Runs on the LIVE server every night, a little before the standby
# restore. The ERP backs up the client databases by itself (Data
# Management : nightly backup + "Other PC folder"). Two things are
# not in those backups; this script adds them :
#
#   1. the Console database (AppCore_Control)
#   2. the database logins (one per client), as roles.sql
#
# READ ONLY on the databases. It writes into  <Target>\_control\
# and keeps the last 14 files. The roles file holds password
# hashes : keep the folder closed to everyone but administrators.
#
# No password is written here : the Windows account that runs the
# task keeps the postgres password in its pgpass.conf (see README).
#
#   powershell -ExecutionPolicy Bypass -File Control_Backup.ps1 -Target \\skyhost\AppCoreStandby
#==================================================================
param(
    [Parameter(Mandatory = $true)][string]$Target,
    [string]$Database = 'AppCore_Control',
    [string]$PgHost = 'localhost',
    [int]$PgPort = 5432,
    [string]$PgUser = 'postgres',
    [string]$ToolsFolder = '',
    [int]$Keep = 14
)

$ErrorActionPreference = 'Continue'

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

if (-not (Test-Path $Target)) { Write-Host "Folder not found : $Target"; exit 1 }

$folder = Join-Path $Target '_control'
if (-not (Test-Path $folder)) { New-Item -ItemType Directory -Force $folder | Out-Null }

$pgDump = Find-Tool 'pg_dump.exe'
$pgDumpAll = Find-Tool 'pg_dumpall.exe'
if (-not $pgDump -or -not $pgDumpAll) { Write-Host 'pg_dump.exe / pg_dumpall.exe not found : give -ToolsFolder.'; exit 1 }

$common = @('-h', $PgHost, '-p', "$PgPort", '-U', $PgUser, '--no-password')
$stamp = Get-Date -Format 'yyyy-MM-dd_HHmmss'
$name = "Control_${Database}_$stamp.backup"
$file = Join-Path $folder $name

& $pgDump @common -Fc -f $file $Database
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $file)) { Write-Host "Backup of $Database FAILED."; exit 2 }

# The small file the standby restore reads
$meta = [ordered]@{ FileName = $name; Database = $Database; Kind = 'Nightly'; TakenDate = (Get-Date).ToString('s') }
($meta | ConvertTo-Json) | Out-File -FilePath ($file + '.json') -Encoding utf8

& $pgDumpAll @common --roles-only -f (Join-Path $folder 'roles.sql')
if ($LASTEXITCODE -ne 0) { Write-Host 'The logins (roles.sql) could not be written.'; exit 2 }

# Keep the last $Keep backups
Get-ChildItem $folder -Filter 'Control_*.backup' -File |
    Sort-Object LastWriteTime -Descending |
    Select-Object -Skip $Keep |
    ForEach-Object {
        Remove-Item ($_.FullName + '.json') -Force -Confirm:$false -ErrorAction SilentlyContinue
        Remove-Item $_.FullName -Force -Confirm:$false
    }

Write-Host "Done : $file"
exit 0
