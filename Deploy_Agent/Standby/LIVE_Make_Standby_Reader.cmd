@echo off
rem ==================================================================
rem  LIVE_Make_Standby_Reader.cmd   (2026-12-30)
rem  ----------------------------------------------------------------
rem  Run on the LIVE server (Singapore), in a Command Prompt as
rem  administrator, with LIVE_Standby_Reader_Grants.sql beside it.
rem
rem  Makes the login  appcore_standby  : it can only READ the Console
rem  database, the template and the client databases, and only from
rem  the standby server (skyhost) over Tailscale. The standby server
rem  uses it every night to take its copy (Standby_Pull.ps1).
rem
rem  1. makes the login with a new random password (first time only)
rem  2. gives it the right to read (LIVE_Standby_Reader_Grants.sql)
rem  3. lets it in from the standby address only (pg_hba.conf line)
rem  4. first time : writes Standby_Login.txt beside this file. That
rem     one line goes into the password file on the standby server;
rem     then delete Standby_Login.txt.
rem
rem  Run it AGAIN after a new client database is made : the login
rem  then gets the right to read the new one. The password is kept.
rem  To make a new password :  LIVE_Make_Standby_Reader.cmd newpassword
rem
rem  It changes no data. Asks the postgres password once and keeps
rem  it nowhere.
rem ==================================================================
setlocal
title AppCore : read-only login for the standby copy
set "HERE=%~dp0"
set "GRANTSQL=%HERE%LIVE_Standby_Reader_Grants.sql"
set "LOGINFILE=%HERE%Standby_Login.txt"
set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
set "STANDBYIP=100.117.11.97"
set "LIVEIP=100.92.102.101"
set PGHOST=localhost
set PGPORT=5432
set PGUSER=postgres
set "NEWPW="
set "MAKEPW=0"

net session >nul 2>&1
if errorlevel 1 (
    echo   Open the Command Prompt with "Run as administrator" and start this file again.
    goto fail
)
if not exist "%PGBIN%\psql.exe" (
    echo   PostgreSQL 18 was not found in %PGBIN%.
    goto fail
)
if not exist "%GRANTSQL%" (
    echo   LIVE_Standby_Reader_Grants.sql was not found beside this file.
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
    echo   AppCore_Control was not found : this is not the live server.
    goto fail
)

set "RD=%HERE%read_setting.tmp"
set "HBA="
"%PGBIN%\psql.exe" -d postgres -t -A -c "SHOW hba_file" >"%RD%"
set /p HBA=<"%RD%"
del "%RD%"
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
echo   1/3  The login appcore_standby ...
"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_roles WHERE rolname = 'appcore_standby'" | findstr /x "0" >nul
if not errorlevel 1 set "MAKEPW=1"
if /i "%~1"=="newpassword" set "MAKEPW=1"

if "%MAKEPW%"=="0" (
    echo        is there already : its password is kept.
    goto grants
)

for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$b = New-Object byte[] 20; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [BitConverter]::ToString($b).Replace('-','')"`) do set "NEWPW=%%P"
if not defined NEWPW (
    echo   A password could not be made.
    goto fail
)
"%PGBIN%\psql.exe" -d postgres -t -A -c "SELECT count(*) FROM pg_roles WHERE rolname = 'appcore_standby'" | findstr /x "0" >nul
if errorlevel 1 (
    "%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "ALTER ROLE appcore_standby WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '%NEWPW%'"
) else (
    "%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -c "CREATE ROLE appcore_standby WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '%NEWPW%'"
)
if errorlevel 1 goto fail
echo        made, with a new password.

:grants
echo   2/3  The right to read (nothing else) ...
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -f "%GRANTSQL%"
if errorlevel 1 goto fail

echo   3/3  Letting it in from the standby server only (%STANDBYIP%) ...
findstr /c:"appcore_standby" "%HBA%" >nul
if errorlevel 1 (
    >>"%HBA%" echo host    all    appcore_standby    %STANDBYIP%/32    scram-sha-256
    echo        pg_hba.conf : line added.
) else (
    echo        pg_hba.conf : the line was already there.
)
"%PGBIN%\psql.exe" -d postgres -v ON_ERROR_STOP=1 -q -t -A -c "SELECT pg_reload_conf()" >nul
if errorlevel 1 goto fail

if defined NEWPW (
    >"%LOGINFILE%" echo %LIVEIP%:5432:*:appcore_standby:%NEWPW%
    echo.
    echo   Standby_Login.txt was written beside this file. It holds a password :
    echo   do NOT open it on screen for Claude and do not send it to anyone.
    echo   Its one line goes into the password file on the standby server.
)

echo.
echo   Done. No data was changed on this server.
echo   This window holds no password : copy its text to Claude.
set PGPASSWORD=
set NEWPW=
pause
exit /b 0

:fail
set PGPASSWORD=
set NEWPW=
echo.
echo   STOPPED : see the message above. Copy this window's text to Claude.
pause
exit /b 1
