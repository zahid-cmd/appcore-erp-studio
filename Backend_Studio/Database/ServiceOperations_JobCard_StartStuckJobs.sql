ROLLBACK;

-- =====================================================================
-- ServiceOperations_JobCard_StartStuckJobs.sql   (2026-12-06)
-- ---------------------------------------------------------------------
-- Repair (owner, 2026-12-06) : a job that waited for its technician and
-- got its parts issued meanwhile (status In Progress) was not started
-- when the technician became free. It has no start time, so Work Done
-- does not show for it. The API is fixed; this script starts the jobs
-- that are stuck already.
--
--   For every technician who has jobs in hand and NONE of them started :
--   the job assigned first is started now. The others keep waiting and
--   start by themselves when the earlier one is marked Work Done.
--
-- Changes nothing when no job is stuck.
-- Safe to run more than once. Run the whole script (F5). ASCII only.
-- No API restart is needed for this script.
-- =====================================================================

UPDATE public."JobCards" c
SET    "WorkStartedAt" = NOW()
WHERE  c."IsDeleted" = false
AND    c."WorkStartedAt" IS NULL
AND    c."TechnicianEmployeeId" IS NOT NULL
AND    c."Status" IN ('Assigned', 'Allocated', 'In Progress')
-- the technician works on nothing now
AND    NOT EXISTS
(
    SELECT 1
    FROM   public."JobCards" o
    WHERE  o."IsDeleted" = false
    AND    o."TechnicianEmployeeId" = c."TechnicianEmployeeId"
    AND    o."Status" IN ('Assigned', 'Allocated', 'In Progress', 'Waiting Parts')
    AND    o."WorkStartedAt" IS NOT NULL
)
-- the first one assigned to the technician
AND    NOT EXISTS
(
    SELECT 1
    FROM   public."JobCards" o
    WHERE  o."IsDeleted" = false
    AND    o."JobCardId" <> c."JobCardId"
    AND    o."TechnicianEmployeeId" = c."TechnicianEmployeeId"
    AND    o."Status" IN ('Assigned', 'Allocated', 'In Progress')
    AND    o."WorkStartedAt" IS NULL
    AND    (COALESCE(o."AssignedAt", 'infinity') < COALESCE(c."AssignedAt", 'infinity')
            OR (COALESCE(o."AssignedAt", 'infinity') = COALESCE(c."AssignedAt", 'infinity') AND o."JobCardId" < c."JobCardId"))
);


-- ------------------------------------------------------------
-- Check : the jobs in hand, with their start
-- ------------------------------------------------------------

SELECT "JobCardNo", "Status", "TechnicianEmployeeId", "AssignedAt", "WorkStartedAt"
FROM   public."JobCards"
WHERE  "IsDeleted" = false
AND    "Status" IN ('Assigned', 'Allocated', 'In Progress', 'Waiting Parts')
ORDER  BY "TechnicianEmployeeId", "AssignedAt";
