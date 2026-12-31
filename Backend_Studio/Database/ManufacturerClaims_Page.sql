ROLLBACK;

-- ============================================================
-- ManufacturerClaims_Page.sql                     (2027-01-01)
--
-- Warranty Control > Manufacturer Claims is built (owner
-- 2027-01-01) : a read only statement per brand. The page is in
-- the menu already; this script links its page actions View and
-- Print, so they can be ticked for a role.
--
-- No table is changed. The API does not wait for this script.
-- AFTER : Security & Permission > Role Management > Activity
-- Assignment -> tick View and Print on Manufacturer Claims for
-- the roles that may see it; log in again.
--
-- Needed on every database. Safe to run again. Run the whole
-- script (F5). ASCII only.
-- ============================================================

BEGIN;

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON  s."IsDeleted" = false
       AND lower(s."Route") = '/warranty-management/warranty-control/manufacturer-claims'
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    a."Name" IN ('View', 'Print')
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE "IsDeleted" = false
                   AND   lower("Route") = '/warranty-management/warranty-control/manufacturer-claims') THEN
        RAISE NOTICE 'Page Manufacturer Claims was not found by its route (run WarrantyManagement_Restructure.sql first, then this script again).';
    END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check : the page and its page actions
-- ------------------------------------------------------------
SELECT s."Code" AS "Submenu", s."Name" AS "Page", s."Route",
       COALESCE((SELECT string_agg(a."Name", ', ' ORDER BY a."DisplayOrder")
                 FROM   "MasterActivityPages" p
                 JOIN   "MasterActivities" a ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
                 WHERE  p."NavigationSubmenuCode" = s."Code"), '') AS "Page Actions"
FROM   "NavigationSubmenus" s
WHERE  s."IsDeleted" = false
AND    lower(s."Route") = '/warranty-management/warranty-control/manufacturer-claims';
