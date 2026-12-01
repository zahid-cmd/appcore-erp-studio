ROLLBACK;

-- ============================================================
-- SalesReturns_Activities.sql                     (2026-11-26)
--
-- Page actions of the three Sales Returns pages :
--   Approve  (Draft -> Approved)
--   Return   (Approved -> back to Draft)
--   Post     (credit the customer, stock back)
--   Cancel   (cancel a draft / approved return)
--
-- Approve / Post / To Draft are on the command center of the
-- return's View page (owner 2026-11-26), which shows them only
-- to a login that has the action on the page. The pages never
-- had these actions linked, so the buttons did not show.
--
-- The pages are found by the end of their routes, whatever the
-- module they sit under (2026-12-02 : the Spare Parts and
-- Accessories pages moved out of /sales-operations, so the old
-- pattern missed them and their buttons did not show)
--   %/sales-returns-mb
--   %/sales-returns-sp
--   %/sales-returns-ac
--
-- After running : Security & Permission > Role Management >
-- Activity Assignment -> tick Approve / Return / Post / Cancel
-- on each Sales Returns page for the roles that may do them,
-- then log in again.
--
-- Re-runnable : a link that exists is kept. Run the whole
-- script (F5). ASCII only.
-- ============================================================

BEGIN;

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON  s."IsDeleted" = false
       AND (   s."Route" ILIKE '%/sales-returns-mb'
            OR s."Route" ILIKE '%/sales-returns-sp'
            OR s."Route" ILIKE '%/sales-returns-ac')
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    a."Name" IN ('Approve', 'Return', 'Post', 'Cancel')
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

DO $$
DECLARE
    v_pages integer;
    v_acts  text;
BEGIN
    SELECT count(*) INTO v_pages
    FROM   "NavigationSubmenus" s
    WHERE  s."IsDeleted" = false
    AND    (   s."Route" ILIKE '%/sales-returns-mb'
            OR s."Route" ILIKE '%/sales-returns-sp'
            OR s."Route" ILIKE '%/sales-returns-ac');

    IF v_pages < 3 THEN
        RAISE NOTICE 'Only % of the 3 Sales Returns pages were found by route.', v_pages;
    END IF;

    SELECT string_agg(n, ', ') INTO v_acts
    FROM   unnest(ARRAY['Approve', 'Return', 'Post', 'Cancel']) AS n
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
WHERE  s."Route" ILIKE '%/sales-returns-%'
AND    s."IsDeleted" = false;
