ROLLBACK;

-- =====================================================================
-- EmiManagement_RemoveMenus.sql   (2026-11-24)
-- ---------------------------------------------------------------------
-- EMI Management : the pages that are not required leave the menu
-- (owner's decision 2026-11-24). None of them was ever built.
--
--   EMI Control      EMI Configuration            removed
--                    (EMI Dashboard stays)
--   EMI Setup        EMI Rate Charts              removed
--   In-House EMI     EMI Overdues & Penalties     removed (the overdue
--                    EMI Reschedules & Closures   list, Reschedule and
--                                                 Close are on EMI
--                                                 Agreements)
--   Credit Card EMI  Credit Card EMI Sales        removed, and the menu
--                    Credit Card EMI Settlements  itself (EMI
--                                                 Reconciliations does
--                                                 this job)
--
-- What stays :
--   EMI Control   EMI Dashboard
--   EMI Setup     EMI Plans, EMI Reimbursement Schemes
--   In-House EMI  EMI Agreements, EMI Collections
--   EMI Claims    EMI Claim Sheets, EMI Claim Collections
--
-- The rows are marked deleted, the way the Navigation page deletes.
-- No table and no data is touched.
--
-- Do NOT run EmiManagement_Navigation.sql again after this : it would
-- add these pages back.
--
-- Safe to run more than once. Run the whole script (F5). ASCII only.
-- AFTER : log in again (the pages leave the side bar).
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module  record;
    v_menu    record;
    v_rows    bigint;
BEGIN
    SELECT "Id", "Name" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'emi-management'
    AND    "IsDeleted" = false
    LIMIT  1;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key emi-management not found - nothing was removed.';
    END IF;

    -- ---------- 1. The pages ----------
    UPDATE "NavigationSubmenus" s
    SET    "IsDeleted"   = true,
           "IsActive"    = false,
           "DeletedBy"   = 1,
           "DeletedDate" = now()
    FROM   "NavigationMenus" m
    WHERE  m."Id" = s."NavigationMenuId"
    AND    m."NavigationModuleId" = v_module."Id"
    AND    s."IsDeleted" = false
    AND    lower(trim(s."RouteKey")) IN
           (
               'emi-configuration',
               'emi-rate-charts',
               'emi-overdues-penalties',
               'emi-reschedules-closures',
               'credit-card-emi-sales',
               'credit-card-emi-settlements'
           );

    GET DIAGNOSTICS v_rows = ROW_COUNT;
    RAISE NOTICE 'Pages removed : %', v_rows;

    -- ---------- 2. The menu Credit Card EMI (only when empty) ----------
    FOR v_menu IN
        SELECT "Id", "Name"
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower(trim("RouteKey")) = 'credit-card-emi'
        AND    "IsDeleted" = false
    LOOP
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE "NavigationMenuId" = v_menu."Id"
                   AND   "IsDeleted" = false) THEN
            RAISE NOTICE 'Menu % KEPT : it still has a page.', v_menu."Name";
        ELSE
            UPDATE "NavigationMenus"
            SET    "IsDeleted"   = true,
                   "IsActive"    = false,
                   "DeletedBy"   = 1,
                   "DeletedDate" = now()
            WHERE  "Id" = v_menu."Id";

            RAISE NOTICE 'Menu removed : %', v_menu."Name";
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the menus and pages of EMI Management that remain
-- ---------------------------------------------------------------------

SELECT m."DisplayOrder", m."Name" AS "Menu", s."DisplayOrder" AS "No", s."Name" AS "Page", s."Route"
FROM   "NavigationMenus" m
JOIN   "NavigationModules" d ON d."Id" = m."NavigationModuleId"
LEFT JOIN "NavigationSubmenus" s ON s."NavigationMenuId" = m."Id" AND s."IsDeleted" = false
WHERE  lower(trim(d."RouteKey")) = 'emi-management'
AND    m."IsDeleted" = false
ORDER  BY m."DisplayOrder", s."DisplayOrder";
