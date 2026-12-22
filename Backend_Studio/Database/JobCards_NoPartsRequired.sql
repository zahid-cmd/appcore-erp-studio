ROLLBACK;

/*===============================================================
  JobCards_NoPartsRequired.sql   (2026-12-08)

  Owner 2026-12-08 : the Start of a job.

  - A job starts when BOTH its technician and its bay are free.
    Assign Job Card has the switch "Start on Assignment" : with a
    free technician and a free bay the work starts with the save;
    else the job is saved and waits for its Start (the pop-up
    after Work Done, the Job Cards list, the Workshop Dashboard).
  - The next waiting job does not start by itself any more.
  - Assign Job Card has the switch "No Parts Required" (on by
    itself for a free service) : the Start takes such a job
    straight to In Progress, Job Card Requirements is not needed.
  - The bay is required on Assign Job Card; "Outside Bay" is a
    job done outside the bays.

  This script adds the column of the switch No Parts Required.
  The jobs that exist stay as they are (false).

  RUN THIS BEFORE Build & Restart API : the new API reads the
  column, the Job Card pages fail without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE "JobCards"
    ADD COLUMN IF NOT EXISTS "NoPartsRequired" boolean NOT NULL DEFAULT false;

-- Check : the jobs in hand, their start and the switch
SELECT j."JobCardNo", j."Status", j."AssignedAt", j."WorkStartedAt",
       j."WorkshopBayId", j."NoPartsRequired"
FROM "JobCards" j
WHERE j."IsDeleted" = false
  AND j."Status" IN ('Assigned', 'Allocated', 'In Progress', 'Waiting Parts')
ORDER BY j."JobCardId" DESC;
