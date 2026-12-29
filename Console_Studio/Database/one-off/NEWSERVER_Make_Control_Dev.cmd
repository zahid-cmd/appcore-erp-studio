@echo off
rem ==================================================================
rem  NEWSERVER_Make_Control_Dev.cmd   (2026-12-29)
rem  ----------------------------------------------------------------
rem  Makes AppCore_Control_Dev on the Singapore server : a COPY of the
rem  Console data, for the Console that is developed on the PC.
rem  The live Console keeps using AppCore_Control; this script only
rem  READS that database.
rem
rem  Run on the Singapore server, in a Command Prompt as
rem  administrator, from the folder C:\Temp\development (it needs
rem  NEWSERVER_Development_Owner.sql beside it, and the login
rem  appcore_dev made by NEWSERVER_Restore_Development.cmd).
rem
rem  1. makes the empty database AppCore_Control_Dev (same language
rem     settings as AppCore_Control)
rem  2. copies AppCore_Control into it (owner and rights not copied)
rem  3. makes appcore_dev the owner; no other login can open it
rem  4. lets appcore_dev in over Tailscale only (pg_hba.conf line)
rem
rem  The password of appcore_dev is not changed : the Console
rem  settings on the PC use the same one as the ERP settings.
rem  It refuses when AppCore_Control_Dev is already on this server.
rem  If a step stops, the half-made copy is removed again.
rem  Asks the postgres password once and keeps it nowhere.
rem ==================================================================
setlocal
title AppCore : Console development copy on the Singapore server
set "HERE=%~dp0"
set "OWNSQL=%HERE%NEWSERVER_Development_Owner.sql"
set "TMPFILE=%HERE%AppCore_Control_copy.tmp"
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
set PGHOST=localhost
set PGPORT=5432
set PGUSER=postgres

net session >nul 2>&1
if errorlevel 1 (
    echo   Open the Command Prompt with "Run as administrator" and start this file again.
    goto fail
)
if not exist "%PGBIN%\psql.exe" (
    echo   PostgreSQL 18 was not found in %PGBIN%.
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

"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_database WHERE datname = 'AppCore_Control'" | findstr /x "1" >nul
if errorlevel 1 (
    echo   AppCore_Control was not found on this server.
    goto fail
)
"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_roles WHERE rolname = 'appcore_dev'" | findstr /x "1" >nul
if errorlevel 1 (
    echo   The login appcore_dev was not found : run NEWSERVER_Restore_Development.cmd first.
    goto fail
)
"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_database WHERE datname = 'AppCore_Control_Dev'" | findstr /x "0" >nul
if errorlevel 1 (
    echo   AppCore_Control_Dev is already on this server : nothing was changed.
    goto fail
)

set "RD=%HERE%read_setting.tmp"
set "COLL="
"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT datcollate FROM pg_database WHERE datname = 'AppCore_Control'" >"%RD%"
set /p COLL=<"%RD%"
set "CTYPE="
"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT datctype FROM pg_database WHERE datname = 'AppCore_Control'" >"%RD%"
set /p CTYPE=<"%RD%"
set "HBA="
"%PGBIN%\psql.exe" -d postgres -t -A -c "SHOW hba_file" >"%RD%"
set /p HBA=<"%RD%"
del "%RD%"
if not defined COLL (
    echo   The language settings of AppCore_Control could not be read.
    goto fail
)
if not defined CTYPE (
    echo   The language settings of AppCore_Control could not be read.
    goto fail
)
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
echo   1/4  Making the empty database AppCore_Control_Dev ...
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "CREATE DATABASE \"AppCore_Control_Dev\" TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE '%COLL%' LC_CTYPE '%CTYPE%'"
if errorlevel 1 goto fail

echo   2/4  Copying AppCore_Control into it (read only on the live one) ...
if exist "%TMPFILE%" del "%TMPFILE%"
"%PGBIN%\pg_dump.exe" -d AppCore_Control -Fc --no-owner --no-privileges -f "%TMPFILE%"
if errorlevel 1 goto undo
"%PGBIN%\pg_restore.exe" -d AppCore_Control_Dev --no-owner --no-privileges --exit-on-error "%TMPFILE%"
if errorlevel 1 goto undo
del "%TMPFILE%"

echo   3/4  Making appcore_dev the owner of this copy only ...
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "ALTER DATABASE \"AppCore_Control_Dev\" OWNER TO appcore_dev"
if errorlevel 1 goto undo
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "REVOKE ALL ON DATABASE \"AppCore_Control_Dev\" FROM PUBLIC"
if errorlevel 1 goto undo
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "GRANT CONNECT, TEMPORARY ON DATABASE \"AppCore_Control_Dev\" TO appcore_dev"
if errorlevel 1 goto undo
"%PGBIN%\psql.exe" -d AppCore_Control_Dev -v ON_ERROR_STOP=1 -q -f "%OWNSQL%"
if errorlevel 1 goto undo

echo   4/4  Letting appcore_dev in over Tailscale only ...
findstr /c:"AppCore_Control_Dev" "%HBA%" >nul
if errorlevel 1 (
    >>"%HBA%" echo host    "AppCore_Control_Dev"    appcore_dev    100.64.0.0/10    scram-sha-256
    echo        pg_hba.conf : line added.
) else (
    echo        pg_hba.conf : the line was already there.
)
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -t -A -c "SELECT pg_reload_conf()" >nul
if errorlevel 1 goto undo

echo.
echo   Done : AppCore_Control_Dev is on this server, login appcore_dev.
echo   The live Console database AppCore_Control was only read.
echo   This window holds no password : copy its text to Claude.
set PGPASSWORD=
pause
exit /b 0

:undo
echo.
echo   STOPPED : see the message above. Removing the half-made copy ...
if exist "%TMPFILE%" del "%TMPFILE%"
"%PGBIN%\psql.exe" -d postgres -q -c "DROP DATABASE IF EXISTS \"AppCore_Control_Dev\" WITH (FORCE)"
echo   The copy is not on this server. AppCore_Control was not changed.
echo   Copy this window's text to Claude.
set PGPASSWORD=
pause
exit /b 1

:fail
set PGPASSWORD=
echo.
echo   STOPPED : see the message above. Copy this window's text to Claude.
pause
exit /b 1
