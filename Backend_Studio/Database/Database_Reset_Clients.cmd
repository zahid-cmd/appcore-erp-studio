@echo off
rem ==================================================================
rem  Database_Reset_Clients.cmd   (2026-11-28, owner : "we have
rem  nothing important on demo, moto zone or moto corner. make it
rem  simple")
rem  ----------------------------------------------------------------
rem  Makes every client database new again from the development
rem  database (AppCoreERP_Studio has every script run) :
rem
rem   1. AppCoreERP_Studio : ModuleOpenItems_Engine.sql (the newest
rem      script) is run and committed
rem   2. AppCoreTpl_TW     : dropped and made again as a copy of
rem                          AppCoreERP_Studio, then cleaned by
rem                          Template_TW_Cleanup.sql (New Company,
rem                          admin only, catalogue kept, no customers /
rem                          suppliers / documents). All or nothing.
rem   3. AppCore_TW_DEMO, AppCore_TW_MOTOCORNER, AppCore_TW_MOTOZONE :
rem      DROPPED (all their data goes)
rem   4. AppCore_Control   : those tenants no longer have a database
rem      (status Trial), so the Console offers "Create database"
rem      again
rem
rem  After it : Console > Tenants > each of the three > Create
rem  database (it copies the new template, makes the login, the
rem  company and the admin password - shown once).
rem
rem  Before it : stop the ERP API on this PC, and in pgAdmin
rem  disconnect from AppCoreERP_Studio and AppCoreTpl_TW (right-click
rem  > Disconnect). The script closes other connections itself.
rem ==================================================================

setlocal EnableDelayedExpansion

set "PGHOST=localhost"
set "PGPORT=5432"
set "PGUSER=postgres"
set "DEV=AppCoreERP_Studio"
set "TPL=AppCoreTpl_TW"
set "CLIENTS=AppCore_TW_DEMO AppCore_TW_MOTOCORNER AppCore_TW_MOTOZONE"
set "HERE=%~dp0"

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

echo.
echo This DROPS %CLIENTS%
echo and makes %TPL% again from %DEV%  (server %PGHOST%:%PGPORT%).
echo.
set /p "OK=Type YES to go on : "
if /i not "%OK%"=="YES" (
    echo Nothing was changed.
    pause
    exit /b 0
)

rem --- the postgres password, typed once (hidden) -------------------------
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "$s = Read-Host 'postgres password' -AsSecureString; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "PGPASSWORD=%%p"

set "RUN="%PSQL%" -h %PGHOST% -p %PGPORT% -U %PGUSER% -v ON_ERROR_STOP=1 -q"

echo.
echo [1/4] %DEV% : ModuleOpenItems_Engine.sql
%RUN% -d %DEV% -f "%HERE%ModuleOpenItems_Engine.sql" -c "COMMIT;"
if errorlevel 1 goto failed

echo.
echo [2/4] %TPL% : made again from %DEV%
%RUN% -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('%DEV%', '%TPL%') AND pid <> pg_backend_pid();" >nul
if errorlevel 1 goto failed
%RUN% -d postgres -c "DROP DATABASE IF EXISTS \"%TPL%\" WITH (FORCE);"
if errorlevel 1 goto failed
%RUN% -d postgres -c "CREATE DATABASE \"%TPL%\" WITH TEMPLATE \"%DEV%\";"
if errorlevel 1 goto failed
%RUN% -d postgres -c "REVOKE ALL ON DATABASE \"%TPL%\" FROM PUBLIC;"
if errorlevel 1 goto failed

echo        cleaning it (Template_TW_Cleanup.sql, all or nothing) ...
%RUN% -1 -d %TPL% -f "%HERE%Template_TW_Cleanup.sql"
if errorlevel 1 (
    echo.
    echo Template_TW_Cleanup.sql stopped : %TPL% is now a FULL copy of %DEV%, not cleaned.
    echo The client databases were NOT touched. Send the error above to Claude.
    goto failed
)

echo.
echo [3/4] client databases dropped
for %%D in (%CLIENTS%) do (
    %RUN% -d postgres -c "DROP DATABASE IF EXISTS \"%%D\" WITH (FORCE);"
    if errorlevel 1 goto failed
    echo        %%D dropped
)

echo.
echo [4/4] AppCore_Control : the tenants are ready for Create database
%RUN% -d AppCore_Control -c "UPDATE public.\"Tenants\" SET \"DatabaseName\" = NULL, \"DbPasswordSealed\" = NULL, \"Status\" = CASE WHEN \"Status\" IN ('Provisioning', 'Trial') THEN \"Status\" ELSE 'Trial' END, \"ModifiedDate\" = now() WHERE \"DatabaseName\" IN ('AppCore_TW_DEMO', 'AppCore_TW_MOTOCORNER', 'AppCore_TW_MOTOZONE');" -c "SELECT \"TenantCode\", \"Status\", \"DatabaseName\" FROM public.\"Tenants\" ORDER BY 1;"
if errorlevel 1 goto failed

set "PGPASSWORD="
echo.
echo Done. Now : Console ^> Tenants ^> each client ^> Create database.
pause
exit /b 0

:failed
set "PGPASSWORD="
echo.
echo STOPPED at the step above. Send the message to Claude.
pause
exit /b 1
