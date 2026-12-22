ROLLBACK;

/*===============================================================
  JobCards_StepDates.sql   (2026-12-11)

  Owner 2026-12-11 : every step of a job carries its own date, so
  the history of a job is not a mix of job dates and entry times.

  - Job Card Assignment : a new box "Assign Date". It follows the
    date of the job card, and can be changed.
  - Job Card Requirements : a new box "Date". It follows the
    Assign Date, and can be changed.
  - Work Done : a pop-up asks the date and the time the work was
    done.

  This script adds the three columns, and gives the earlier jobs
  the date of their job card as Assign Date / Requirement Date.

  RUN THIS BEFORE Build & Restart API : the new API reads the
  columns, the job card pages fail without them.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "AssignDate" date NULL;

ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "RequirementDate" date NULL;

ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "WorkDoneOn" timestamp with time zone NULL;

-- The earlier jobs : assigned on the date of the job card
UPDATE public."JobCards" c
SET    "AssignDate" = c."JobDate"
WHERE  c."AssignDate" IS NULL
AND    c."AssignedAt" IS NOT NULL;

-- ... and their requirement on the Assign Date
UPDATE public."JobCards" c
SET    "RequirementDate" = c."AssignDate"
WHERE  c."RequirementDate" IS NULL
AND    c."AssignDate" IS NOT NULL
AND    EXISTS
       (
           SELECT 1
           FROM   public."JobCardStatusHistory" h
           WHERE  h."JobCardId" = c."JobCardId"
           AND    h."Status" = 'Allocated'
       );

-- Check : the jobs and their step dates
SELECT c."JobCardNo", c."JobDate", c."AssignDate", c."RequirementDate", c."WorkDoneOn", c."Status"
FROM   public."JobCards" c
WHERE  c."IsDeleted" = false
ORDER  BY c."JobCardId" DESC
LIMIT  20;
