@echo off
rem ==============================================================
rem  AppCore Console : bring the Console database to the NEW live
rem  server (2026-12-28). Run on the new server, as administrator.
rem
rem  Needs :  C:\Temp\AppCore_Control.backup   (made on skyhost)
rem           this folder copied as C:\Temp\console-db\one-off
rem
rem  Does, in this order, and stops at the first error :
rem    1. makes the empty database AppCore_Control
rem    2. restores the backup into it (owner and rights not copied)
rem    3. makes the ERP's read-only login again (08_...)
rem    4. points the copy at this server and frees the old clients'
rem       database link (NEWSERVER_Point_Control_Copy.sql)
rem  It asks for the postgres password once and keeps it nowhere.
rem  It refuses when AppCore_Control is already on this server.
rem ==============================================================
setlocal
title AppCore Console : restore the Console database
set "BACKUP=C:\Temp\AppCore_Control.backup"
set "SQL=%~dp0"
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
set PGHOST=localhost
set PGPORT=5432
set PGUSER=postgres

if not exist "%PGBIN%\psql.exe" (
    echo   PostgreSQL 18 was not found in %PGBIN%.
    goto fail
)
if not exist "%BACKUP%" (
    echo   The backup file was not found : %BACKUP%
    goto fail
)
if not exist "%SQL%..\08_Erp_Control_Reader.sql" (
    echo   08_Erp_Control_Reader.sql was not found. Copy the whole Database folder.
    goto fail
)

for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$s = Read-Host '  postgres password' -AsSecureString; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "PGPASSWORD=%%P"

"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT 1" >nul 2>&1
if errorlevel 1 (
    echo   The password was not accepted, or PostgreSQL does not answer on port 5432.
    goto fail
)

"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_database WHERE datname = 'AppCore_Control'" | findstr /x "0" >nul
if errorlevel 1 (
    echo   AppCore_Control is already on this server : nothing was changed.
    goto fail
)

echo.
echo   1/4  Making the empty database ...
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -f "%SQL%..\01_Create_AppCore_Control.sql"
if errorlevel 1 goto fail

echo   2/4  Restoring the backup ...
"%PGBIN%\pg_restore.exe" -d AppCore_Control --no-owner --no-privileges --exit-on-error "%BACKUP%"
if errorlevel 1 goto fail

echo   3/4  The ERP's read-only login ...
"%PGBIN%\psql.exe" -d AppCore_Control -v ON_ERROR_STOP=1 -q -f "%SQL%..\08_Erp_Control_Reader.sql"
if errorlevel 1 goto fail

echo   4/4  Pointing the copy at this server ...
"%PGBIN%\psql.exe" -d AppCore_Control -v ON_ERROR_STOP=1 -q -f "%SQL%NEWSERVER_Point_Control_Copy.sql" -c "COMMIT;"
if errorlevel 1 goto fail

echo.
echo   The clients now :
"%PGBIN%\psql.exe" -d AppCore_Control -c "SELECT \"TenantCode\", \"DisplayName\", \"Status\", \"DatabaseName\" FROM public.\"Tenants\" ORDER BY \"TenantCode\""
"%PGBIN%\psql.exe" -d AppCore_Control -c "SELECT \"ServerCode\", \"Host\", \"Port\" FROM public.\"DatabaseServers\" ORDER BY \"ServerCode\""
echo   Done. Copy this window's text to Claude (it holds no password).
set PGPASSWORD=
pause
exit /b 0

:fail
set PGPASSWORD=
echo.
echo   STOPPED : see the message above. Copy this window's text to Claude.
pause
exit /b 1
