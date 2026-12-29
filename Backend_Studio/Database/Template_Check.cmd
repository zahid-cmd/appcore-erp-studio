@echo off
rem ==================================================================
rem  Template_Check.cmd   (2026-12-29)
rem  ----------------------------------------------------------------
rem  READ ONLY : changes nothing in any database.
rem  Reads the development database and the template on the skyhost
rem  server (over Tailscale) and writes, for each :
rem      _compare\<database>.txt        what it has (Database_Snapshot.sql)
rem      _compare\<database>.rows.txt   rows per table
rem  Claude then tells whether the template is up to date.
rem  Double-click on the development PC. It asks the skyhost postgres
rem  password once (typing is hidden) and keeps it nowhere.
rem ==================================================================
setlocal
title AppCore : template check (read only)
set PGHOST=100.117.11.97
set PGPORT=5433
set PGUSER=postgres
set "HERE=%~dp0"
set "OUT=%HERE%_compare"

set "PSQL="
for /d %%d in ("C:\Program Files\PostgreSQL\*") do if exist "%%d\bin\psql.exe" set "PSQL=%%d\bin\psql.exe"
if not defined PSQL (
    echo   psql.exe was not found under C:\Program Files\PostgreSQL.
    goto done
)
if not exist "%OUT%" mkdir "%OUT%"

for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$s = Read-Host '  skyhost postgres password' -AsSecureString; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "PGPASSWORD=%%P"

for %%D in (AppCoreERP_Studio AppCoreTpl_TW) do (
    echo.
    echo   ---- %%D ----
    "%PSQL%" -d %%D -At -f "%HERE%Database_Snapshot.sql" -o "%OUT%\%%D.txt" 2> "%OUT%\%%D.errors.txt"
    "%PSQL%" -d %%D -At -f "%HERE%Database_RowCounts.sql" -o "%OUT%\%%D.rows.txt" 2>> "%OUT%\%%D.errors.txt"
    if exist "%OUT%\%%D.txt" (
        for /f %%n in ('type "%OUT%\%%D.txt" ^| find /c /v ""') do echo   %%D : %%n lines
    ) else (
        echo   %%D : could not be read - see %OUT%\%%D.errors.txt
    )
)
set PGPASSWORD=
echo.
echo   Done. Tell Claude "check done".
:done
pause
