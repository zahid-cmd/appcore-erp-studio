@echo off
rem ==================================================================
rem  Database_Compare.cmd   (2026-11-28)
rem  ----------------------------------------------------------------
rem  READ ONLY : changes nothing in any database.
rem  Runs Database_Snapshot.sql on the development database and on
rem  every client database, and writes one list per database to
rem      Backend_Studio\Database\_compare\<database>.txt
rem  Claude then compares them with the development database and
rem  tells you which scripts each client still needs, in order.
rem
rem  Double-click it (or run it in cmd). psql asks the postgres
rem  password once per database (typing is hidden).
rem  Change the server / database list below if needed.
rem ==================================================================

setlocal EnableDelayedExpansion

set "PGHOST=localhost"
set "PGPORT=5432"
set "PGUSER=postgres"
set "DATABASES=AppCoreERP_Studio AppCoreTpl_TW AppCore_TW_DEMO AppCore_TW_MOTOCORNER AppCore_TW_MOTOZONE"

set "HERE=%~dp0"
set "OUT=%HERE%_compare"

rem --- find psql.exe ----------------------------------------------------
set "PSQL="
for %%p in (psql.exe) do if not "%%~$PATH:p"=="" set "PSQL=%%~$PATH:p"
if not defined PSQL (
    for /d %%d in ("C:\Program Files\PostgreSQL\*") do if exist "%%d\bin\psql.exe" set "PSQL=%%d\bin\psql.exe"
)
if not defined PSQL (
    for /d %%d in ("C:\Program Files\pgAdmin 4\runtime") do if exist "%%d\psql.exe" set "PSQL=%%d\psql.exe"
)
if not defined PSQL (
    echo psql.exe was not found. Put its folder in PATH, or set PSQL at the top of this file.
    pause
    exit /b 1
)
echo Using "%PSQL%"

if not exist "%OUT%" mkdir "%OUT%"

for %%D in (%DATABASES%) do (
    echo.
    echo ---- %%D ----
    "%PSQL%" -h %PGHOST% -p %PGPORT% -U %PGUSER% -d %%D -At -f "%HERE%Database_Snapshot.sql" -o "%OUT%\%%D.txt" 2> "%OUT%\%%D.errors.txt"
    if exist "%OUT%\%%D.txt" (
        for /f %%n in ('type "%OUT%\%%D.txt" ^| find /c /v ""') do echo %%D : %%n lines
    ) else (
        echo %%D : could not be read - see %OUT%\%%D.errors.txt
    )
)

echo.
echo Done. The lists are in %OUT%
echo Tell Claude "compare done".
pause
