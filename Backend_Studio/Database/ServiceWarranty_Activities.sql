ROLLBACK;

-- ============================================================
-- ServiceWarranty_Activities.sql                  (2026-12-30)
--
-- Page actions of Service Warranty and Warranty Settlement
-- (Warranty Management > Warranty Control) :
--   Approve  Service Warranty    : Email, Approve, Reject, Settle
--            Warranty Settlement : Work Done / Delivered
--   Cancel   Service Warranty    : Cancel Claim
--
-- The pages never had these actions linked, so the API answered
-- 'You do not have the "Approve" permission on Service Warranty'.
--
-- Run WarrantySettlement_Engine.sql BEFORE this script.
--
-- After running : Security & Permission > Role Management >
-- Activity Assignment -> tick Approve / Cancel on Service
-- Warranty, and Approve on Warranty Settlement, for the roles
-- that may do them, then log in again.
--
-- Needed on every database (the client databases too).
-- Re-runnable : a link that exists is kept. Run the whole
-- script (F5). ASCII only.
-- ============================================================

BEGIN;

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON  s."IsDeleted" = false
       AND (   lower(s."Route") = '/warranty-management/warranty-control/service-warranty'
            OR lower(s."Route") = '/warranty-management/warranty-control/warranty-settlement')
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    (   a."Name" = 'Approve'
        OR (a."Name" = 'Cancel' AND lower(s."Route") LIKE '%/service-warranty'))
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

DO $$
DECLARE
    v_pages integer;
    v_acts  text;
BEGIN
    SELECT count(*) INTO v_pages
    FROM   "NavigationSubmenus" s
    WHERE  s."IsDeleted" = false
    AND    (   lower(s."Route") = '/warranty-management/warranty-control/service-warranty'
            OR lower(s."Route") = '/warranty-management/warranty-control/warranty-settlement');

    IF v_pages < 2 THEN
        RAISE NOTICE 'Only % of the 2 pages were found by route (run WarrantyManagement_Restructure.sql and WarrantySettlement_Engine.sql first).', v_pages;
    END IF;

    SELECT string_agg(n, ', ') INTO v_acts
    FROM   unnest(ARRAY['Approve', 'Cancel']) AS n
    WHERE  NOT EXISTS (SELECT 1 FROM "MasterActivities" a
                       WHERE a."IsDeleted" = false
                       AND   a."ActivityScope" = 'Page'
                       AND   a."Name" = n);

    IF v_acts IS NOT NULL THEN
        RAISE NOTICE 'Page action(s) not found in Master Activities : % (add them there, then run this script again).', v_acts;
    END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT s."Code" AS "Submenu", s."Name" AS "Page", s."Route",
       COALESCE((SELECT string_agg(a."Name", ', ' ORDER BY a."DisplayOrder")
                 FROM   "MasterActivityPages" p
                 JOIN   "MasterActivities" a ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
                 WHERE  p."NavigationSubmenuCode" = s."Code"), '') AS "Page Actions"
FROM   "NavigationSubmenus" s
WHERE  lower(s."Route") LIKE '/warranty-management/warranty-control/%'
AND    s."IsDeleted" = false
ORDER  BY s."DisplayOrder";
