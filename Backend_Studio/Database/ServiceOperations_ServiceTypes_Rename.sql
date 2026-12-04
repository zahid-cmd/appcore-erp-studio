ROLLBACK;

-- ===============================================================
-- Service Operations : Service Types renamed (owner 2026-12-05)
--
--   General Repair  -> General Service
--   Free Service    -> Schedule Free Service
--   Paid Service    -> Schedule Paid Service
--   Warranty        -> Warranty Service
--   Membership Service / Rework / Internal : not changed
--
-- The type is kept as text on the job card and on the service
-- bill : the saved ones are renamed here. JobCards."JobType" grows
-- from 20 to 30 letters (the new names are longer).
--
-- Re-runnable. Run once per database, then Build & Restart API.
-- ===============================================================

BEGIN;

ALTER TABLE public."JobCards"
    ALTER COLUMN "JobType" TYPE character varying(30);

ALTER TABLE public."JobCards"
    ALTER COLUMN "JobType" SET DEFAULT 'General Service';

UPDATE public."JobCards"
SET "JobType" =
    CASE "JobType"
        WHEN 'General Repair' THEN 'General Service'
        WHEN 'Free Service'   THEN 'Schedule Free Service'
        WHEN 'Paid Service'   THEN 'Schedule Paid Service'
        WHEN 'Warranty'       THEN 'Warranty Service'
    END
WHERE "JobType" IN ('General Repair', 'Free Service', 'Paid Service', 'Warranty');

UPDATE public."ServiceInvoices"
SET "JobType" =
    CASE "JobType"
        WHEN 'General Repair' THEN 'General Service'
        WHEN 'Free Service'   THEN 'Schedule Free Service'
        WHEN 'Paid Service'   THEN 'Schedule Paid Service'
        WHEN 'Warranty'       THEN 'Warranty Service'
    END
WHERE "JobType" IN ('General Repair', 'Free Service', 'Paid Service', 'Warranty');

COMMIT;

-- Check : the types in use after the rename
SELECT 'JobCards' AS "Table", "JobType", COUNT(*) AS "Rows"
FROM public."JobCards"
GROUP BY "JobType"
UNION ALL
SELECT 'ServiceInvoices', "JobType", COUNT(*)
FROM public."ServiceInvoices"
GROUP BY "JobType"
ORDER BY 1, 2;
