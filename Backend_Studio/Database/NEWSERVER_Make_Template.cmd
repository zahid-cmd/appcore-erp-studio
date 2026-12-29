@echo off
rem ==================================================================
rem  NEWSERVER_Make_Template.cmd   (2026-12-29)
rem  ----------------------------------------------------------------
rem  Makes the template database AppCoreTpl_TW on the NEW live
rem  server (Singapore). Run there, as administrator, from a folder
rem  that holds these three files :
rem      NEWSERVER_Make_Template.cmd
rem      AppCoreERP_Studio.dump        (made by Template_Dump.cmd)
rem      Template_TW_Cleanup.sql
rem
rem  1. restores the backup as its own database (same encoding)
rem  2. renames it to AppCoreTpl_TW
rem  3. cleans it with Template_TW_Cleanup.sql (all or nothing)
rem  It refuses when AppCoreTpl_TW or AppCoreERP_Studio is already
rem  on this server, and on any PostgreSQL that is not on port 5432.
rem  If the cleaning stops, the half-made database is removed again.
rem  Asks the postgres password once and keeps it nowhere.
rem ==================================================================
setlocal
title AppCore : make the template database
set "HERE=%~dp0"
set "DUMP=%HERE%AppCoreERP_Studio.dump"
set "CLEAN=%HERE%Template_TW_Cleanup.sql"
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
set PGHOST=localhost
set PGPORT=5432
set PGUSER=postgres

if not exist "%PGBIN%\psql.exe" (
    echo   PostgreSQL 18 was not found in %PGBIN%.
    goto fail
)
if not exist "%DUMP%" (
    echo   The backup file was not found : %DUMP%
    goto fail
)
if not exist "%CLEAN%" (
    echo   Template_TW_Cleanup.sql was not found beside this file.
    goto fail
)

for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$s = Read-Host '  postgres password' -AsSecureString; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "PGPASSWORD=%%P"

"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT 1" >nul 2>&1
if errorlevel 1 (
    echo   The password was not accepted, or PostgreSQL does not answer on port 5432.
    goto fail
)

"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_database WHERE datname IN ('AppCoreTpl_TW', 'AppCoreERP_Studio')" | findstr /x "0" >nul
if errorlevel 1 (
    echo   AppCoreTpl_TW or AppCoreERP_Studio is already on this server : nothing was changed.
    goto fail
)

echo.
echo   1/3  Restoring the backup (this can take some minutes) ...
"%PGBIN%\pg_restore.exe" -d postgres -C --no-owner --no-privileges --exit-on-error "%DUMP%"
if errorlevel 1 goto undo

echo   2/3  Naming it AppCoreTpl_TW ...
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "ALTER DATABASE \"AppCoreERP_Studio\" RENAME TO \"AppCoreTpl_TW\""
if errorlevel 1 goto undo

echo   3/3  Cleaning it (Template_TW_Cleanup.sql, all or nothing) ...
"%PGBIN%\psql.exe" -d AppCoreTpl_TW -v ON_ERROR_STOP=1 -1 -f "%CLEAN%"
if errorlevel 1 goto undo

echo.
echo   Done : AppCoreTpl_TW is on this server.
echo   Copy this window's text to Claude (it holds no password).
set PGPASSWORD=
pause
exit /b 0

:undo
echo.
echo   STOPPED : see the message above. Removing the half-made database ...
"%PGBIN%\psql.exe" -d postgres -q -c "DROP DATABASE IF EXISTS \"AppCoreERP_Studio\" WITH (FORCE)"
"%PGBIN%\psql.exe" -d postgres -q -c "DROP DATABASE IF EXISTS \"AppCoreTpl_TW\" WITH (FORCE)"
echo   Nothing is left on this server. Copy this window's text to Claude.
set PGPASSWORD=
pause
exit /b 1

:fail
set PGPASSWORD=
echo.
echo   STOPPED : see the message above. Copy this window's text to Claude.
pause
exit /b 1
