# Standby copy on skyhost

The purchased server is the **live** server (clients work there).
skyhost is the **standby** : the same release, and every night a fresh copy
of every client database. Nobody works on the standby.

Loss in a failure : at most the entries made since last night's copy.

## How the copy travels

| Step | Where | What | By |
|---|---|---|---|
| 1 | live | each client database is backed up | the ERP itself : Data Management, nightly backup |
| 2 | live | the backup is copied to skyhost | the ERP itself : Data Management, "Other PC folder" |
| 3 | live | Console database + database logins | `Control_Backup.ps1` (Task Scheduler) |
| 4 | skyhost | the newest backup of each database is restored | `Standby_Restore.ps1` (Task Scheduler) |

Suggested times : ERP nightly backup 01:00, `Control_Backup.ps1` 01:30,
`Standby_Restore.ps1` 03:00.

## Once : the live server, installed new (owner 2026-12-28)

Nothing is moved from the old databases : every client starts with a new
database on the live server.

1. Install the live server : PostgreSQL, the ERP and Console services, the
   Deploy Agent, Tailscale
   (`Deploy_Agent\AppCore.DeployAgent\README.md`, `Console_Studio\README.md`).
2. Make the Console database new there (`Console_Studio\README.md`, "First time").
3. Deploy the launch release. In the Console register each client and press
   Create database : its database is made from the template.
4. Point the client web addresses to the live server. Check a login of each client.
5. skyhost is the standby from the first day. Install the same PostgreSQL
   major version and the same release there; leave its ERP service stopped,
   or its address closed to clients. Its old databases are not used any more.

## Once : the shared folder on skyhost

1. On skyhost make `C:\AppCoreStandby` and share it over Tailscale only,
   for one Windows account, write allowed. Closed to everyone else.
2. In it make an empty file **`THIS-SERVER-IS-STANDBY.txt`**.
   `Standby_Restore.ps1` refuses to run without it. Never copy this file to
   the live server.
3. On the live server, in the ERP of **each client** : Infrastructure Control >
   Data Management > Settings : nightly backup ON, and
   Other PC folder = `\\skyhost\AppCoreStandby\<client code>`.
   The service account of the ERP needs write right on that share.

## Once : the postgres password, kept outside the scripts

On each server, signed in as the Windows account that runs the task, make
`%APPDATA%\postgresql\pgpass.conf` with one line (Notepad) :

    localhost:5432:*:postgres:<the postgres password>

Do not share this file and do not send it to anyone.

## Once : the two scheduled tasks (cmd "Run as administrator")

Live server :

    schtasks /Create /TN "AppCore Control Backup" /SC DAILY /ST 01:30 /RL HIGHEST /TR "powershell -ExecutionPolicy Bypass -File C:\AppCore\standby\Control_Backup.ps1 -Target \\skyhost\AppCoreStandby"

skyhost :

    schtasks /Create /TN "AppCore Standby Restore" /SC DAILY /ST 03:00 /RL HIGHEST /TR "powershell -ExecutionPolicy Bypass -File C:\AppCore\standby\Standby_Restore.ps1"

Copy the two `.ps1` files to `C:\AppCore\standby\` on the server that uses them.

## Try it first

On skyhost, this only lists what it would restore and changes nothing :

    powershell -ExecutionPolicy Bypass -File C:\AppCore\standby\Standby_Restore.ps1 -WhatIf

Then run it once without `-WhatIf` and read `C:\AppCoreStandby\standby-restore.log`.

## Every release

Deploy each release to **both** servers from the Deployment Center, live
first, then skyhost. A copy restored into an older release may not open.

## If the live server fails

1. Read `standby-restore.log` on skyhost : the date of the last good copy.
2. Disable the task "AppCore Standby Restore" (so it cannot overwrite new work).
3. Start the ERP service on skyhost, point the client web addresses to it.
4. Tell the clients which entries (since the last copy) must be entered again.
5. Going back later : stop the ERP on skyhost at a quiet hour, back up every
   database there, restore them on the live server, point the addresses back.
   Never let clients work on both servers at the same time.

## Also keep a third copy

Both servers can be hit by the same mistake (a wrong script, a wrong delete).
Copy `C:\AppCoreStandby` to a third place once a day (cloud storage or an
office PC).
