ROLLBACK;

-- =====================================================================
-- EmployeeSetup_BackToHR.sql   (2026-11-27)
-- ---------------------------------------------------------------------
-- Owner 2026-11-27 : the menu Settings > Employee Setup goes away.
--
--   Settings > Employee Setup > Department
--   Settings > Employee Setup > Designation
--   Settings > Employee Setup > Employee Profiles
--   move back to
--   Human Resource Management > Human Resource Setup
--   (as its first three pages : Department, Designation, Employee
--   Profiles; the other Human Resource Setup pages follow).
--
-- When Human Resource Management is switched OFF in the Console, the
-- sidebar still shows the module with Human Resource Setup and these
-- three pages only (code of the same day : ModuleSwitch.KeptPages).
--
-- Each page keeps its Id, name and route key. Its menu, number, code
-- and route change, and every table that keeps those follows
-- (INF_SubmenuSynchronization, CodeSynchronizations,
-- SystemConfigurations, MasterActivityPages, ActivityAssignmentDetails,
-- SpecialAssignmentDetails) : the permissions ticked for the pages
-- stay. Favourites follow by themselves (they keep the page Id).
--
-- Then the empty menu Employee Setup is removed (deleted; when another
-- table still points to it, it is switched off instead).
--
-- Run on EACH database that has the ERP navigation :
--     AppCoreERP_Studio, AppCoreTpl_TW, AppCore_TW_DEMO
-- Query Tool on that database, the whole file (F5). Read the Messages
-- tab, then run COMMIT; (or ROLLBACK;). Restart the API with the new
-- code and log in again.
-- Safe to run again ("already back").
-- Do NOT run Module / Menu / Submenu / Code Sync for these pages.
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_hr        record;   -- module Human Resource
    v_menu      record;   -- menu Human Resource Setup (target)
    v_old       record;   -- menu Settings > Employee Setup
    v_sub       record;   -- the page
    r           record;
    v_seq       int;
    v_new_sub   text;
    t           text;
    n           bigint;
    v_moved     int := 0;
BEGIN
    SELECT "Id", "Code", "Name", "RouteKey" INTO v_hr
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'human-resource-manangement' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_hr."Id" IS NULL THEN
        RAISE EXCEPTION 'Module Human Resource (route key human-resource-manangement) not found - nothing was changed.';
    END IF;

    SELECT "Id", "Code", "Name", "RouteKey" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_hr."Id"
    AND    lower(trim("RouteKey")) = 'human-resource-setup'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Human Resource Setup (route key human-resource-setup) not found - nothing was changed.';
    END IF;

    -- -----------------------------------------------------------------
    -- 1. the three pages, back under Human Resource Setup
    -- -----------------------------------------------------------------
    FOR r IN
        SELECT * FROM (VALUES
            (1, 'department'),
            (2, 'designation'),
            (3, 'employees')
        ) AS x(pos, page_key)
        ORDER BY pos
    LOOP
        -- the page, wherever it is now (not deleted first)
        SELECT s."Id", s."Code", s."Name", s."RouteKey", s."NavigationMenuId" INTO v_sub
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
        WHERE  lower(trim(s."RouteKey")) = r.page_key
        AND    (m."Id" = v_menu."Id"
                OR lower(trim(m."RouteKey")) IN ('employee-setup', 'employee-management')
                   AND m."NavigationModuleId" IN (
                       SELECT "Id" FROM "NavigationModules"
                       WHERE lower(trim("RouteKey")) IN ('settings', 'human-resource-manangement')))
        ORDER  BY s."IsDeleted", s."Id"
        LIMIT  1;

        IF v_sub."Id" IS NULL THEN
            RAISE EXCEPTION 'Page % not found under Settings > Employee Setup or Human Resource - nothing was changed.', r.page_key;
        END IF;

        IF v_sub."NavigationMenuId" = v_menu."Id" THEN
            -- already back : only its place
            UPDATE "NavigationSubmenus"
            SET    "DisplayOrder" = r.pos,
                   "Route"        = '/' || v_hr."RouteKey" || '/' || v_menu."RouteKey" || '/' || r.page_key,
                   "IsActive"     = true
            WHERE  "Id" = v_sub."Id";

            RAISE NOTICE 'Page % is already under Human Resource Setup : left there (place %).', v_sub."Name", r.pos;
            CONTINUE;
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1
        INTO   v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        v_new_sub := 'SUB-' || substr(v_menu."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

        WHILE EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_new_sub AND "Id" <> v_sub."Id") LOOP
            v_seq := v_seq + 1;
            v_new_sub := 'SUB-' || substr(v_menu."Code", 5) || '-' || lpad(v_seq::text, 3, '0');
        END LOOP;

        UPDATE "NavigationSubmenus"
        SET    "NavigationMenuId" = v_menu."Id",
               "SequenceNo"       = v_seq,
               "Code"             = v_new_sub,
               "Route"            = '/' || v_hr."RouteKey" || '/' || v_menu."RouteKey" || '/' || r.page_key,
               "DisplayOrder"     = r.pos,
               "IsActive"         = true
        WHERE  "Id" = v_sub."Id";

        FOREACH t IN ARRAY ARRAY['INF_SubmenuSynchronization', 'CodeSynchronizations']
        LOOP
            IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
                EXECUTE format(
                    'UPDATE public.%I
                     SET    "SubmenuCode" = $1,
                            "ModuleId" = $2, "ModuleCode" = $3, "ModuleName" = $4,
                            "MenuId" = $5, "MenuCode" = $6, "MenuName" = $7
                     WHERE  "SubmenuId" = $8', t)
                USING v_new_sub, v_hr."Id", v_hr."Code", v_hr."Name",
                      v_menu."Id", v_menu."Code", v_menu."Name", v_sub."Id";
            END IF;
        END LOOP;

        IF to_regclass('public."SystemConfigurations"') IS NOT NULL THEN
            UPDATE "SystemConfigurations"
            SET    "NavigationSubmenuCode" = v_new_sub,
                   "NavigationMenuCode"    = v_menu."Code",
                   "NavigationModuleId"    = v_hr."Id"
            WHERE  "NavigationSubmenuCode" = v_sub."Code";
        END IF;

        IF to_regclass('public."MasterActivityPages"') IS NOT NULL THEN
            UPDATE "MasterActivityPages"
            SET    "NavigationSubmenuCode" = v_new_sub
            WHERE  "NavigationSubmenuCode" = v_sub."Code";
        END IF;

        -- permissions ticked for the page follow it
        FOREACH t IN ARRAY ARRAY['ActivityAssignmentDetails', 'SpecialAssignmentDetails']
        LOOP
            IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
                EXECUTE format(
                    'UPDATE public.%I SET "ModuleId" = $1, "MenuId" = $2 WHERE "SubMenuId" = $3', t)
                USING v_hr."Id", v_menu."Id", v_sub."Id";
            END IF;
        END LOOP;

        n := 0;

        IF to_regclass('public."ActivityAssignmentDetails"') IS NOT NULL THEN
            SELECT count(*) INTO n FROM "ActivityAssignmentDetails" WHERE "SubMenuId" = v_sub."Id";
        END IF;

        v_moved := v_moved + 1;

        RAISE NOTICE 'Page   %  % -> %  (% permission row(s) follow)', v_sub."Name", v_sub."Code", v_new_sub, n;
    END LOOP;

    -- the other Human Resource Setup pages after the three, in their
    -- own order
    UPDATE "NavigationSubmenus" s
    SET    "DisplayOrder" = 3 + x.rn
    FROM  (SELECT "Id", row_number() OVER (ORDER BY "DisplayOrder", "Id") AS rn
           FROM   "NavigationSubmenus"
           WHERE  "NavigationMenuId" = v_menu."Id"
           AND    lower(trim("RouteKey")) NOT IN ('department', 'designation', 'employees')) x
    WHERE  s."Id" = x."Id";

    RAISE NOTICE '% page(s) moved back to % %.', v_moved, v_menu."Code", v_menu."Name";

    -- -----------------------------------------------------------------
    -- 2. the menu Settings > Employee Setup : removed
    -- -----------------------------------------------------------------
    FOR v_old IN
        SELECT m."Id", m."Code", m."Name"
        FROM   "NavigationMenus" m
        JOIN   "NavigationModules" mo ON mo."Id" = m."NavigationModuleId"
        WHERE  lower(trim(mo."RouteKey")) = 'settings'
        AND    lower(trim(m."RouteKey")) = 'employee-setup'
    LOOP
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "NavigationMenuId" = v_old."Id" AND "IsDeleted" = false) THEN
            RAISE EXCEPTION 'Menu % % still has pages - nothing was changed. Tell Claude.', v_old."Code", v_old."Name";
        END IF;

        -- its own sync / setting rows
        IF to_regclass('public."INF_MenuSynchronization"') IS NOT NULL THEN
            DELETE FROM "INF_MenuSynchronization" WHERE "MenuId" = v_old."Id";
        END IF;

        BEGIN
            DELETE FROM "NavigationSubmenus" WHERE "NavigationMenuId" = v_old."Id";
            DELETE FROM "NavigationMenus" WHERE "Id" = v_old."Id";
            RAISE NOTICE 'Menu % % deleted.', v_old."Code", v_old."Name";
        EXCEPTION WHEN foreign_key_violation THEN
            UPDATE "NavigationMenus"
            SET    "IsActive" = false, "IsDeleted" = true
            WHERE  "Id" = v_old."Id";
            RAISE NOTICE 'Menu % % is still pointed to by another table : switched off and marked deleted instead.', v_old."Code", v_old."Name";
        END;
    END LOOP;

    RAISE NOTICE 'Done. Check the lines above, then run COMMIT; (or ROLLBACK;). Restart the API and log in again.';
END $$;


-- Run one of these by hand :
-- COMMIT;
-- ROLLBACK;


-- ---------------------------------------------------------------------
-- Check (after COMMIT, run on its own)
-- ---------------------------------------------------------------------
-- SELECT s."DisplayOrder", s."Code" AS "Page code", s."Name" AS "Page", s."Route"
-- FROM   "NavigationSubmenus" s
-- JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
-- WHERE  lower(m."RouteKey") = 'human-resource-setup' AND s."IsDeleted" = false
-- ORDER  BY s."DisplayOrder";
