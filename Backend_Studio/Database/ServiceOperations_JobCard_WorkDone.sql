ROLLBACK;

-- =====================================================================
-- ServiceOperations_JobCard_WorkDone.sql   (2026-12-05)
-- ---------------------------------------------------------------------
-- The work of a job card gets its own times and its own end (owner,
-- 2026-12-05) :
--
--   Entry       the check-in of the bike (was there : CheckInAt)
--   Start       with the assignment when the technician is free; a busy
--               technician : when the earlier job is marked Work Done
--   Work Done   the foreman / supervisor takes the bike back : the
--               technician and the bay are free, the next waiting job
--               of the technician starts. Job Closing comes later, when
--               the customer is there.
--   Time taken  Work Done less Start
--
--   JobCards    + WorkStartedAt, WorkDoneAt
--   Page action on Job Cards : Job Card Work Done
--
-- Run ServiceOperations_JobCard_Stages.sql first.
-- Safe to run more than once. Run the whole script (F5). ASCII only.
--
-- AFTER : restart the API. Security & Permission > Activity Assignment :
-- tick Job Card Work Done on Job Cards for the roles that may (the
-- foreman / supervisor), log in again.
-- =====================================================================


-- ------------------------------------------------------------
-- 1. The times of the work
-- ------------------------------------------------------------

ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "WorkStartedAt" timestamp with time zone NULL,
    ADD COLUMN IF NOT EXISTS "WorkDoneAt"    timestamp with time zone NULL;


-- ------------------------------------------------------------
-- 2. The cards that are assigned already : the work started with
--    the assignment. One job per technician is in hand (the one
--    assigned first); the later ones wait.
-- ------------------------------------------------------------

UPDATE public."JobCards" c
SET    "WorkStartedAt" = c."AssignedAt"
WHERE  c."IsDeleted" = false
AND    c."WorkStartedAt" IS NULL
AND    c."AssignedAt" IS NOT NULL
AND    c."Status" IN ('Assigned', 'Allocated', 'In Progress', 'Waiting Parts')
AND    NOT EXISTS
(
    SELECT 1
    FROM   public."JobCards" o
    WHERE  o."IsDeleted" = false
    AND    o."JobCardId" <> c."JobCardId"
    AND    o."TechnicianEmployeeId" IS NOT NULL
    AND    o."TechnicianEmployeeId" = c."TechnicianEmployeeId"
    AND    o."Status" IN ('Assigned', 'Allocated', 'In Progress', 'Waiting Parts')
    AND    (o."AssignedAt" < c."AssignedAt" OR (o."AssignedAt" = c."AssignedAt" AND o."JobCardId" < c."JobCardId"))
);

-- the cards that are done already : started with the assignment,
-- done when they reached their status
UPDATE public."JobCards" c
SET    "WorkStartedAt" = COALESCE(c."WorkStartedAt", c."AssignedAt"),
       "WorkDoneAt"    = COALESCE(c."WorkDoneAt", c."StatusDate")
WHERE  c."IsDeleted" = false
AND    c."AssignedAt" IS NOT NULL
AND    c."Status" IN ('Work Done', 'Ready')
AND    (c."WorkStartedAt" IS NULL OR c."WorkDoneAt" IS NULL);


-- ------------------------------------------------------------
-- 3. The page action, on Job Cards
-- ------------------------------------------------------------

INSERT INTO "MasterActivities"
    ("SequenceNo", "Code", "Name", "DisplayOrder", "Remarks",
     "ActivityScope", "LinkToSwitchPages",
     "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
SELECT
    m.max_seq + 1,
    'ACT-' || lpad((m.max_seq + 1)::text, 4, '0'),
    'Job Card Work Done',
    m.max_order + 1,
    'Job Cards : mark the work of a job done - the technician and the bay are free (stage 3).',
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
    AND    lower(trim(a."Name")) = 'job card work done'
);

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON s."IsDeleted" = false
      AND s."Route" ILIKE '/service-operations/%/job-cards'
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    lower(a."Name") = 'job card work done'
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;


-- ------------------------------------------------------------
-- 4. Check
-- ------------------------------------------------------------

SELECT a."Code", a."Name", p."NavigationSubmenuCode"
FROM   "MasterActivities" a
LEFT   JOIN "MasterActivityPages" p ON p."MasterActivityCode" = a."Code"
WHERE  a."IsDeleted" = false
AND    lower(a."Name") = 'job card work done';

SELECT "JobCardNo", "Status", "AssignedAt", "WorkStartedAt", "WorkDoneAt"
FROM   public."JobCards"
WHERE  "IsDeleted" = false
ORDER  BY "JobCardId" DESC
LIMIT  20;
