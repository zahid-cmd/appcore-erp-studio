# Standby copy on skyhost

The purchased server is the **live** server (clients work there).
skyhost is the **standby** : the same release, and every night a fresh copy
of every client database. Nobody works on the standby.

Loss in a failure : at most the entries made since last night's copy.

## How the copy travels (since 2026-12-30)

skyhost FETCHES the copy itself, over Tailscale. No shared folder and no
setting in the ERP is needed.

| Step | Where | What | By |
|---|---|---|---|
| 1 | skyhost | reads the Console database, the template and every client database from the live server | `Standby_Pull.ps1` (Task Scheduler, 03:00), login `appcore_standby` (read only) |
| 2 | skyhost | keeps each copy as a file (last 14 nights) in `C:\AppCoreStandby\<database>` | the same script |
| 3 | skyhost | puts the copy into its own PostgreSQL (port 5433) : restored beside the old one, then swapped | the same script |
| 4 | live | one line per database in `StandbyCopies` of the Console database | the same script; shown in the Console : Operations > Backup Center |

The development databases (`AppCoreERP_Studio`, `AppCore_Control_Dev`) are not copied.

## Once : the live server

Copy `LIVE_Make_Standby_Reader.cmd` and `LIVE_Standby_Reader_Grants.sql` to the
live server and run the `.cmd` as administrator. It makes the login
`appcore_standby` (read only, let in from the skyhost Tailscale address only)
and writes `Standby_Login.txt` : one line for the password file on skyhost.

**Run it again after every new client database** : the login then may read the
new one. Until then the night's log and the Backup Center say "NOT COPIED".

Run `Console_Studio\Database\18_Standby_Copies.sql` on `AppCore_Control`
(the table behind the Backup Center).

## Once : skyhost

1. `C:\AppCoreStandby` with an empty file **`THIS-SERVER-IS-STANDBY.txt`** in it.
   `Standby_Pull.ps1` refuses to run without it. Never put this file on the live server.
2. `C:\AppCore\standby\Standby_Pull.ps1`.
3. `C:\AppCore\standby\pgpass.conf`, two lines, closed to everyone but
   Administrators and SYSTEM :

       <the line of Standby_Login.txt>
       localhost:5433:*:postgres:<the skyhost postgres password>

   Do not share this file. When the skyhost postgres password is changed,
   change its second line too.
4. The AppCore PostgreSQL of skyhost is port **5433** (service
   `postgresql-mastererp`, data in `E:\Master_ERP_Server`). Port 5432 there is
   another PostgreSQL; the script refuses a PostgreSQL that holds databases
   of another product.
5. The task (cmd "Run as administrator") :

       schtasks /Create /TN "AppCore Standby Pull" /SC DAILY /ST 03:00 /RU SYSTEM /RL HIGHEST /F /TR "powershell -NoProfile -ExecutionPolicy Bypass -File C:\AppCore\standby\Standby_Pull.ps1 -LocalPort 5433"

6. The old ERP and Console services on skyhost stay stopped (start = by hand).

## Try it first

This only lists what it would copy and changes nothing :

    powershell -ExecutionPolicy Bypass -File C:\AppCore\standby\Standby_Pull.ps1 -LocalPort 5433 -WhatIf

Then without `-WhatIf`. The log is `C:\AppCoreStandby\standby-pull.log`; its
last line must be "Finished : all N database(s) are up to date."

## Rules learned the hard way

- **The same PostgreSQL update level on both servers.** A copy from 18.7 does
  not go into 18.3 (`unrecognized parameter "pg_attver"`). Update skyhost
  whenever the live server is updated.
- skyhost must be switched on and awake at 03:00.
- The first time a database of the same name is already on skyhost, it is
  saved to `C:\AppCoreStandby\_before-standby` before it is replaced.
- `Standby_Restore.ps1` and `Control_Backup.ps1` are the earlier way (shared
  folder). They are not used any more.

## Every release

Deploy each release to **both** servers from the Deployment Center, live
first, then skyhost. A copy restored into an older release may not open.

## If the live server fails

1. Read `standby-pull.log` on skyhost (or the Backup Center, if the Console still answers) : the date of the last good copy.
2. Disable the task "AppCore Standby Pull" (so it cannot overwrite new work).
3. Start the ERP service on skyhost, point the client web addresses to it. NOT TRIED YET : the copies are restored without their logins (owner postgres); the client logins and the server address in the Console database must be set for skyhost first.
4. Tell the clients which entries (since the last copy) must be entered again.
5. Going back later : stop the ERP on skyhost at a quiet hour, back up every
   database there, restore them on the live server, point the addresses back.
   Never let clients work on both servers at the same time.

## Also keep a third copy

Both servers can be hit by the same mistake (a wrong script, a wrong delete).
Copy `C:\AppCoreStandby` to a third place once a day (cloud storage or an
office PC).
