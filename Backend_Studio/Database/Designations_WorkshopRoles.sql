ROLLBACK;

/*===============================================================
  Designations_WorkshopRoles.sql   (2026-12-08)

  Owner 2026-12-08 : the three people boxes of Assign Job Card
  (Service Engineer, Foreman / Supervisor, Technician) go by a
  tick on the Designation page, never by the name of the
  designation. A box offers the employees of the job's service
  center whose designation has the tick of that box.

  This script adds the three ticks. They start empty (false) :
  nothing is read from the designation names. Tick the workshop
  designations on Human Resource Setup > Designation. While no
  person of a service center has the tick of a box, that box
  shows all the people of the service center, as before.

  RUN THIS BEFORE Build & Restart API : the new API reads the
  columns, the Designation, Employee Profiles and Job Card pages
  fail without them.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE "Designations"
    ADD COLUMN IF NOT EXISTS "IsServiceEngineer" boolean NOT NULL DEFAULT false;

ALTER TABLE "Designations"
    ADD COLUMN IF NOT EXISTS "IsWorkshopSupervisor" boolean NOT NULL DEFAULT false;

ALTER TABLE "Designations"
    ADD COLUMN IF NOT EXISTS "IsTechnician" boolean NOT NULL DEFAULT false;

-- Check : the designations and their workshop ticks
SELECT g."DesignationCode", g."DesignationName",
       g."IsServiceEngineer", g."IsWorkshopSupervisor", g."IsTechnician"
FROM "Designations" g
WHERE g."IsDeleted" = false
ORDER BY g."DesignationCode";
