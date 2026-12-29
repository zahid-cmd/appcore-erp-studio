@echo off
rem ==================================================================
rem  Template_Dump.cmd   (2026-12-29)
rem  ----------------------------------------------------------------
rem  READ ONLY on the skyhost server : takes a backup of the
rem  development database AppCoreERP_Studio (over Tailscale) into
rem      Backend_Studio\Database\_compare\AppCoreERP_Studio.dump
rem  That file is the raw material of the new template. It holds
rem  test data : copy it only to the Singapore server, then delete it.
rem  Double-click on the development PC. Asks the skyhost postgres
rem  password once (typing is hidden) and keeps it nowhere.
rem ==================================================================
setlocal
title AppCore : backup of the development database (read only)
set PGHOST=100.117.11.97
set PGPORT=5433
set PGUSER=postgres
set "HERE=%~dp0"
set "OUT=%HERE%_compare"
set "FILE=%OUT%\AppCoreERP_Studio.dump"

set "PGDUMP="
for /d %%d in ("C:\Program Files\PostgreSQL\*") do if exist "%%d\bin\pg_dump.exe" set "PGDUMP=%%d\bin\pg_dump.exe"
if not defined PGDUMP (
    echo   pg_dump.exe was not found under C:\Program Files\PostgreSQL.
    goto done
)
if not exist "%OUT%" mkdir "%OUT%"
if exist "%FILE%" del "%FILE%"

for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$s = Read-Host '  skyhost postgres password' -AsSecureString; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "PGPASSWORD=%%P"

echo.
echo   Taking the backup (this can take some minutes) ...
"%PGDUMP%" -d AppCoreERP_Studio -Fc --no-owner --no-privileges -f "%FILE%"
if errorlevel 1 (
    set PGPASSWORD=
    echo.
    echo   STOPPED : the backup was not made. Copy this window's text to Claude.
    goto done
)
set PGPASSWORD=
echo.
for %%F in ("%FILE%") do echo   Done : %%~nxF  %%~zF bytes
echo   Folder : %OUT%
echo   Tell Claude "dump done".
:done
pause
