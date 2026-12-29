@echo off
rem ==================================================================
rem  NEWSERVER_Restore_Development.cmd   (2026-12-29)
rem  ----------------------------------------------------------------
rem  Puts the DEVELOPMENT database AppCoreERP_Studio on the Singapore
rem  server, beside the client databases, with its own login.
rem  Run there, in a Command Prompt as administrator, from a folder
rem  that holds these three files :
rem      NEWSERVER_Restore_Development.cmd
rem      AppCoreERP_Studio.dump             (made by Template_Dump.cmd)
rem      NEWSERVER_Development_Owner.sql
rem
rem  1. restores the backup as AppCoreERP_Studio
rem  2. makes the login appcore_dev (new random password) : it owns
rem     this one database and can open no other database
rem  3. lets that login in over Tailscale only (pg_hba.conf line and
rem     a Windows Firewall rule for 100.64.0.0/10, port 5432)
rem  4. writes the login password into Development_Login.txt beside
rem     this file : for the settings on the development PC only
rem
rem  It touches no client database, the template or the Console data.
rem  It refuses when AppCoreERP_Studio is already on this server.
rem  If a step stops, the half-made database is removed again.
rem  Asks the postgres password once and keeps it nowhere.
rem ==================================================================
setlocal
title AppCore : development database on the Singapore server
set "HERE=%~dp0"
set "DUMP=%HERE%AppCoreERP_Studio.dump"
set "OWNSQL=%HERE%NEWSERVER_Development_Owner.sql"
set "OUTFILE=%HERE%Development_Login.txt"
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
set PGHOST=localhost
set PGPORT=5432
set PGUSER=postgres
set "DEVPW="

net session >nul 2>&1
if errorlevel 1 (
    echo   Open the Command Prompt with "Run as administrator" and start this file again.
    goto fail
)
if not exist "%PGBIN%\psql.exe" (
    echo   PostgreSQL 18 was not found in %PGBIN%.
    goto fail
)
if not exist "%DUMP%" (
    echo   The backup file was not found : %DUMP%
    goto fail
)
if not exist "%OWNSQL%" (
    echo   NEWSERVER_Development_Owner.sql was not found beside this file.
    goto fail
)

for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$s = Read-Host '  postgres password' -AsSecureString; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "PGPASSWORD=%%P"

"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT 1" >nul 2>&1
if errorlevel 1 (
    echo   The password was not accepted, or PostgreSQL does not answer on port 5432.
    goto fail
)

"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_database WHERE datname = 'AppCoreERP_Studio'" | findstr /x "0" >nul
if errorlevel 1 (
    echo   AppCoreERP_Studio is already on this server : nothing was changed.
    goto fail
)

set "LISTEN="
for /f "usebackq delims=" %%L in (`""%PGBIN%\psql.exe" -d postgres -t -A -c "SHOW listen_addresses""`) do set "LISTEN=%%L"
set "HBA="
for /f "usebackq delims=" %%H in (`""%PGBIN%\psql.exe" -d postgres -t -A -c "SHOW hba_file""`) do set "HBA=%%H"
if not defined HBA (
    echo   The place of pg_hba.conf could not be read.
    goto fail
)
set "HBA=%HBA:/=\%"
if not exist "%HBA%" (
    echo   pg_hba.conf was not found : %HBA%
    goto fail
)

echo.
echo   1/4  Restoring the backup (this can take some minutes) ...
"%PGBIN%\pg_restore.exe" -d postgres -C --no-owner --no-privileges --exit-on-error "%DUMP%"
if errorlevel 1 goto undo

echo   2/4  Making the login appcore_dev, owner of this database only ...
for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'.ToCharArray(); $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $c[$_ %% $c.Length] })"`) do set "DEVPW=%%P"
if not defined DEVPW (
    echo   A password could not be made.
    goto undo
)
"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_roles WHERE rolname = 'appcore_dev'" | findstr /x "0" >nul
if errorlevel 1 (
    "%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "ALTER ROLE appcore_dev WITH LOGIN PASSWORD '%DEVPW%' NOSUPERUSER NOCREATEDB NOCREATEROLE"
) else (
    "%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "CREATE ROLE appcore_dev WITH LOGIN PASSWORD '%DEVPW%' NOSUPERUSER NOCREATEDB NOCREATEROLE"
)
if errorlevel 1 goto undo
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "ALTER DATABASE \"AppCoreERP_Studio\" OWNER TO appcore_dev"
if errorlevel 1 goto undo
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "REVOKE ALL ON DATABASE \"AppCoreERP_Studio\" FROM PUBLIC"
if errorlevel 1 goto undo
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "GRANT CONNECT, TEMPORARY ON DATABASE \"AppCoreERP_Studio\" TO appcore_dev"
if errorlevel 1 goto undo
"%PGBIN%\psql.exe" -d AppCoreERP_Studio -v ON_ERROR_STOP=1 -q -f "%OWNSQL%"
if errorlevel 1 goto undo

echo   3/4  Letting appcore_dev in over Tailscale only ...
findstr /c:"appcore_dev" "%HBA%" >nul
if errorlevel 1 (
    >>"%HBA%" echo.
    >>"%HBA%" echo # AppCore : development database, from the Tailscale network only
    >>"%HBA%" echo host    "AppCoreERP_Studio"    appcore_dev    100.64.0.0/10    scram-sha-256
    echo        pg_hba.conf : line added.
) else (
    echo        pg_hba.conf : the line was already there.
)
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -t -A -c "SELECT pg_reload_conf()" >nul
if errorlevel 1 goto undo
netsh advfirewall firewall delete rule name="AppCore PostgreSQL Tailscale" >nul 2>&1
netsh advfirewall firewall add rule name="AppCore PostgreSQL Tailscale" dir=in action=allow protocol=TCP localport=5432 remoteip=100.64.0.0/10 >nul
if errorlevel 1 (
    echo        The firewall rule could not be added : tell Claude.
) else (
    echo        Firewall : port 5432 open for 100.64.0.0/10 only.
)

echo   4/4  Writing Development_Login.txt ...
>"%OUTFILE%" echo Development database on the Singapore server
>>"%OUTFILE%" echo Keep this file private. Delete it after the settings are changed.
>>"%OUTFILE%" echo.
>>"%OUTFILE%" echo Host=100.92.102.101;Port=5432;Database=AppCoreERP_Studio;Username=appcore_dev;Password=%DEVPW%

echo.
echo   Done : AppCoreERP_Studio is on this server, login appcore_dev.
echo   listen_addresses on this server : %LISTEN%
echo   The login password is in Development_Login.txt beside this file.
echo   DO NOT send that file to Claude. This window holds no password :
echo   copy this window's text to Claude.
set PGPASSWORD=
set "DEVPW="
pause
exit /b 0

:undo
echo.
echo   STOPPED : see the message above. Removing the half-made database ...
"%PGBIN%\psql.exe" -d postgres -q -c "DROP DATABASE IF EXISTS \"AppCoreERP_Studio\" WITH (FORCE)"
echo   The development database is not on this server. No client database was touched.
echo   Copy this window's text to Claude.
set PGPASSWORD=
set "DEVPW="
pause
exit /b 1

:fail
set PGPASSWORD=
set "DEVPW="
echo.
echo   STOPPED : see the message above. Copy this window's text to Claude.
pause
exit /b 1
