ROLLBACK;

-- =====================================================================
-- ServiceOperations_JobCard_ReopenWork.sql   (2026-12-06)
-- ---------------------------------------------------------------------
-- Reopen Work (owner, 2026-12-06) : a job marked Work Done goes back to
-- work before it is closed - the final check found a fault, a part or
-- a service was forgotten, or Work Done was pressed by mistake.
--
--   The job goes back to Allocated : its parts and services can be
--   changed again (Job Card Requirements), it leaves Job Card Closing
--   until Work Done is pressed again. A reason is asked and kept in the
--   history of the job. After the bill : a new job (Rework), no reopen.
--
--   JobCards    + ReworkCount (how many times the work was reopened)
--   Page action on Job Cards : Job Card Reopen Work
--
-- Run ServiceOperations_JobCard_WorkDone.sql first.
-- Safe to run more than once. Run the whole script (F5). ASCII only.
--
-- AFTER : restart the API. Security & Permission > Activity Assignment :
-- tick Job Card Reopen Work on Job Cards for the roles that may (the
-- supervisor / service manager), log in again.
-- =====================================================================


-- ------------------------------------------------------------
-- 1. The count of the reworks
-- ------------------------------------------------------------

ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "ReworkCount" integer NOT NULL DEFAULT 0;


-- ------------------------------------------------------------
-- 2. The page action, on Job Cards
-- ------------------------------------------------------------

INSERT INTO "MasterActivities"
    ("SequenceNo", "Code", "Name", "DisplayOrder", "Remarks",
     "ActivityScope", "LinkToSwitchPages",
     "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
SELECT
    m.max_seq + 1,
    'ACT-' || lpad((m.max_seq + 1)::text, 4, '0'),
    'Job Card Reopen Work',
    m.max_order + 1,
    'Job Cards : a job marked Work Done goes back to work (rework) before it is closed.',
    'Page',
    false,
    true,
    false,
    1,
    now()
FROM
(
    SELECT COALESCE(MAX("SequenceNo"), 0)   AS max_seq,
           COALESCE(MAX("DisplayOrder"), 0) AS max_order
    FROM   "MasterActivities"
) AS m
WHERE NOT EXISTS
(
    SELECT 1
    FROM   "MasterActivities" a
    WHERE  a."IsDeleted" = false
    AND    lower(trim(a."Name")) = 'job card reopen work'
);

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON s."IsDeleted" = false
      AND s."Route" ILIKE '/service-operations/%/job-cards'
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    lower(a."Name") = 'job card reopen work'
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;


-- ------------------------------------------------------------
-- 3. Check
-- ------------------------------------------------------------

SELECT a."Code", a."Name", p."NavigationSubmenuCode"
FROM   "MasterActivities" a
LEFT   JOIN "MasterActivityPages" p ON p."MasterActivityCode" = a."Code"
WHERE  a."IsDeleted" = false
AND    lower(a."Name") = 'job card reopen work';

SELECT "JobCardNo", "Status", "WorkStartedAt", "WorkDoneAt", "ReworkCount"
FROM   public."JobCards"
WHERE  "IsDeleted" = false
ORDER  BY "JobCardId" DESC
LIMIT  20;
