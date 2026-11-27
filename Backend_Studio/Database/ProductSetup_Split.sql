ROLLBACK;

-- =====================================================================
-- ProductSetup_Split.sql   (2026-11-21)
-- ---------------------------------------------------------------------
-- Owner's decision 2026-11-21 : Inventory Management > Product Setup
-- is split.
--
--   Settings > Product Settings            (the menu goes back, always on)
--       Chart of Inventory, Product Category, Product Sub Category,
--       Brand Management, Color Management, Bike Models,
--       Bike Accessory Schemes
--   Sales Operations > Product Setup        (new menu)
--       Motor Bikes, Model Onboarding, Motor Bike Specifications
--   Service Operations > Product Setup      (new menu)
--       Spare Parts & Lubricants, Parts Onboarding
--   Accessories Operations > Product Setup  (new menu)
--       Accessories, Accessories Onboarding (NEW page)
--
-- Every page keeps its Id, so favourites follow by themselves. Its
-- menu, number, code and route change, and every table that keeps
-- those follows (INF_MenuSynchronization, INF_SubmenuSynchronization,
-- CodeSynchronizations, SystemConfigurations, MasterActivityPages,
-- ActivityAssignmentDetails, SpecialAssignmentDetails), so the
-- permissions ticked for the pages and their switches stay.
--
-- "Parts & Accessories Onboarding" becomes "Parts Onboarding" (Service).
-- "Accessories Onboarding" is a new page : it gets the same
-- permissions as Parts Onboarding has today (role and user), so
-- nobody loses the page. Untick it where it is not wanted.
--
-- Page files and API addresses are NOT moved; the old page addresses
-- open the new ones (code change, same day).
--
-- Run on EACH database that has the ERP navigation, TOGETHER with the
-- new code (not before it on a live client).
-- Query Tool on that database, the whole file (F5). Read the Messages
-- tab, then run COMMIT; (or ROLLBACK;). Restart the API with the new
-- code and log in again.
-- Safe to run again (what is already in place is left as it is).
-- Do NOT run Module / Menu / Submenu / Code Sync for these menus.
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_set       record;   -- module Settings
    v_mod       record;   -- target module of a page
    v_menu      record;   -- the menu Product Settings (was Product Setup)
    v_tm        record;   -- target menu of a page
    v_sub       record;   -- a page
    v_src       record;   -- Parts Onboarding (the rights are copied from it)
    r           record;
    d           record;
    v_seq       int;
    v_order     int;
    v_after     int;
    v_code      text;
    v_old_menu  text;
    v_new_sub   text;
    v_new_id    bigint;
    v_det_id    bigint;
    t           text;
    n           bigint;
    v_moved     int := 0;
BEGIN
    SELECT "Id", "Code", "Name", "RouteKey", "SequenceNo" INTO v_set
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'settings' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_set."Id" IS NULL THEN
        RAISE EXCEPTION 'Module Settings (route key settings) not found - nothing was changed.';
    END IF;

    -- -----------------------------------------------------------------
    -- 1. The menu : Inventory Management > Product Setup goes back to
    --    Settings > Product Settings
    -- -----------------------------------------------------------------
    SELECT m."Id", m."Code", m."Name", m."RouteKey", m."NavigationModuleId" INTO v_menu
    FROM   "NavigationMenus" m
    JOIN   "NavigationModules" x ON x."Id" = m."NavigationModuleId"
    WHERE  m."IsDeleted" = false
    AND    (   (lower(trim(x."RouteKey")) = 'settings'             AND lower(trim(m."RouteKey")) = 'product-settings')
            OR (lower(trim(x."RouteKey")) = 'inventory-management' AND lower(trim(m."RouteKey")) = 'product-setup'))
    ORDER  BY (lower(trim(x."RouteKey")) = 'settings') DESC, m."Id"
    LIMIT  1;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Product Setup (Inventory Management) / Product Settings (Settings) not found - nothing was changed.';
    END IF;

    IF v_menu."NavigationModuleId" = v_set."Id" THEN
        RAISE NOTICE 'Menu % % is already under Settings.', v_menu."Code", v_menu."Name";
    ELSE
        v_old_menu := v_menu."Code";

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1, COALESCE(MAX("DisplayOrder"), 0) + 1
        INTO   v_seq, v_order
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_set."Id";

        v_code := 'MNU-' || lpad(v_set."SequenceNo"::text, 3, '0') || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationMenus" WHERE "Code" = v_code AND "Id" <> v_menu."Id") THEN
            RAISE EXCEPTION 'Menu code % is already used. Tell Claude - nothing was changed.', v_code;
        END IF;

        UPDATE "NavigationMenus"
        SET    "NavigationModuleId" = v_set."Id",
               "SequenceNo"         = v_seq,
               "Code"               = v_code,
               "Name"               = 'Product Settings',
               "RouteKey"           = 'product-settings',
               "Route"              = '/' || v_set."RouteKey" || '/product-settings',
               "DisplayOrder"       = v_order
        WHERE  "Id" = v_menu."Id";

        RAISE NOTICE 'Menu   Product Setup  % -> %  Product Settings (Settings, last menu)', v_old_menu, v_code;

        IF to_regclass('public."INF_MenuSynchronization"') IS NOT NULL THEN
            UPDATE "INF_MenuSynchronization"
            SET    "MenuCode" = v_code, "MenuName" = 'Product Settings',
                   "ModuleId" = v_set."Id", "ModuleCode" = v_set."Code", "ModuleName" = v_set."Name"
            WHERE  "MenuId" = v_menu."Id";
        END IF;

        IF to_regclass('public."SystemConfigurations"') IS NOT NULL THEN
            UPDATE "SystemConfigurations"
            SET    "NavigationMenuCode" = v_code,
                   "NavigationModuleId" = v_set."Id"
            WHERE  "NavigationMenuCode" = v_old_menu
            AND    COALESCE("NavigationSubmenuCode", '') = '';
        END IF;

        -- every page of the menu (deleted ones too) : new code and route
        FOR v_sub IN
            SELECT "Id", "Code", "SequenceNo", "Name", "RouteKey", "IsDeleted"
            FROM   "NavigationSubmenus"
            WHERE  "NavigationMenuId" = v_menu."Id"
            ORDER  BY "SequenceNo", "Id"
        LOOP
            v_new_sub := 'SUB-' || substr(v_code, 5) || '-' || lpad(v_sub."SequenceNo"::text, 3, '0');

            IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_new_sub AND "Id" <> v_sub."Id") THEN
                RAISE EXCEPTION 'Page code % is already used. Tell Claude - nothing was changed.', v_new_sub;
            END IF;

            UPDATE "NavigationSubmenus"
            SET    "Code"  = v_new_sub,
                   "Route" = '/' || v_set."RouteKey" || '/product-settings/' || lower(trim("RouteKey"))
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
                    USING v_new_sub, v_set."Id", v_set."Code", v_set."Name",
                          v_menu."Id", v_code, 'Product Settings'::text, v_sub."Id";
                END IF;
            END LOOP;

            IF to_regclass('public."SystemConfigurations"') IS NOT NULL THEN
                UPDATE "SystemConfigurations"
                SET    "NavigationSubmenuCode" = v_new_sub,
                       "NavigationMenuCode"    = v_code,
                       "NavigationModuleId"    = v_set."Id"
                WHERE  "NavigationSubmenuCode" = v_sub."Code";
            END IF;

            IF to_regclass('public."MasterActivityPages"') IS NOT NULL THEN
                UPDATE "MasterActivityPages"
                SET    "NavigationSubmenuCode" = v_new_sub
                WHERE  "NavigationSubmenuCode" = v_sub."Code";
            END IF;
        END LOOP;

        FOREACH t IN ARRAY ARRAY['ActivityAssignmentDetails', 'SpecialAssignmentDetails']
        LOOP
            IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
                EXECUTE format(
                    'UPDATE public.%I SET "ModuleId" = $1 WHERE "MenuId" = $2', t)
                USING v_set."Id", v_menu."Id";
            END IF;
        END LOOP;

        SELECT "Id", "Code", "Name", "RouteKey", "NavigationModuleId" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "Id" = v_menu."Id";
    END IF;

    -- -----------------------------------------------------------------
    -- 2. The pages that leave it (and Bike Accessory Schemes, brought
    --    in when it is still somewhere else)
    -- -----------------------------------------------------------------
    FOR r IN
        SELECT * FROM (VALUES
            (1, 'settings',               'bike-accessory-schemes',    '',                             ''),
            (2, 'sales-operations',       'motor-bikes',               '',                             ''),
            (3, 'sales-operations',       'model-onboarding',          '',                             ''),
            (4, 'sales-operations',       'motor-bike-specifications', '',                             ''),
            (5, 'service-operations',     'spare-parts',               '',                             ''),
            (6, 'service-operations',     'parts-onboarding',          'parts-accessories-onboarding', 'Parts Onboarding'),
            (7, 'accessories-operations', 'accessories',               '',                             '')
        ) AS x(pos, module_key, page_key, old_key, new_name)
        ORDER BY pos
    LOOP
        -- ---- the target module and its menu ----
        IF r.module_key = 'settings' THEN
            v_mod := v_set;
            v_tm  := v_menu;
        ELSE
            SELECT "Id", "Code", "Name", "RouteKey", "SequenceNo" INTO v_mod
            FROM   "NavigationModules"
            WHERE  lower(trim("RouteKey")) = r.module_key
            ORDER  BY "IsDeleted", "Id" LIMIT 1;

            IF v_mod."Id" IS NULL THEN
                RAISE EXCEPTION 'Module with route key % not found - nothing was changed.', r.module_key;
            END IF;

            SELECT "Id", "Code", "Name", "RouteKey", "NavigationModuleId" INTO v_tm
            FROM   "NavigationMenus"
            WHERE  "NavigationModuleId" = v_mod."Id"
            AND    lower(trim("RouteKey")) = 'product-setup'
            AND    "IsDeleted" = false
            ORDER  BY "Id" LIMIT 1;

            IF v_tm."Id" IS NULL THEN
                IF EXISTS (SELECT 1 FROM "NavigationMenus"
                           WHERE "NavigationModuleId" = v_mod."Id"
                           AND   lower(trim("RouteKey")) = 'product-setup') THEN
                    RAISE EXCEPTION 'A deleted menu product-setup exists under %. Tell Claude - nothing was changed.', v_mod."Name";
                END IF;

                SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
                FROM   "NavigationMenus"
                WHERE  "NavigationModuleId" = v_mod."Id";

                -- right after the module's own "... Setup" menu, else first
                SELECT MIN("DisplayOrder") INTO v_after
                FROM   "NavigationMenus"
                WHERE  "NavigationModuleId" = v_mod."Id" AND "IsDeleted" = false
                AND    lower(trim("RouteKey")) LIKE '%-setup';

                IF v_after IS NULL THEN
                    SELECT COALESCE(MIN("DisplayOrder"), 1) - 1 INTO v_order
                    FROM   "NavigationMenus"
                    WHERE  "NavigationModuleId" = v_mod."Id";
                ELSE
                    UPDATE "NavigationMenus"
                    SET    "DisplayOrder" = "DisplayOrder" + 1
                    WHERE  "NavigationModuleId" = v_mod."Id" AND "DisplayOrder" > v_after;

                    v_order := v_after + 1;
                END IF;

                v_code := 'MNU-' || lpad(v_mod."SequenceNo"::text, 3, '0')
                                 || '-' || lpad(v_seq::text, 3, '0');

                IF EXISTS (SELECT 1 FROM "NavigationMenus" WHERE "Code" = v_code) THEN
                    RAISE EXCEPTION 'Menu code % is already used. Tell Claude - nothing was changed.', v_code;
                END IF;

                INSERT INTO "NavigationMenus"
                    ("NavigationModuleId", "SequenceNo", "Code", "Name", "Icon",
                     "RouteKey", "Route", "DisplayOrder", "Remarks",
                     "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                VALUES
                    (v_mod."Id", v_seq, v_code, 'Product Setup', 'fa-solid fa-gears',
                     'product-setup', '/' || v_mod."RouteKey" || '/product-setup',
                     v_order, 'The products of this module (split out of Inventory Management > Product Setup).',
                     true, false, 1, now());

                SELECT "Id", "Code", "Name", "RouteKey", "NavigationModuleId" INTO v_tm
                FROM   "NavigationMenus"
                WHERE  "Code" = v_code;

                RAISE NOTICE 'Menu created : % Product Setup (under %)', v_tm."Code", v_mod."Name";
            END IF;
        END IF;

        -- ---- already there ? ----
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE "NavigationMenuId" = v_tm."Id"
                   AND   lower(trim("RouteKey")) = r.page_key) THEN
            RAISE NOTICE 'Page % is already under % > % : left as it is.', r.page_key, v_mod."Name", v_tm."Name";
            CONTINUE;
        END IF;

        -- ---- the page ----
        v_sub := NULL;

        IF r.module_key = 'settings' THEN
            -- wherever it is today
            SELECT "Id", "Code", "Name", "RouteKey" INTO v_sub
            FROM   "NavigationSubmenus"
            WHERE  lower(trim("RouteKey")) = r.page_key
            ORDER  BY "IsDeleted", "Id"
            LIMIT  1;
        ELSE
            SELECT "Id", "Code", "Name", "RouteKey" INTO v_sub
            FROM   "NavigationSubmenus"
            WHERE  "NavigationMenuId" = v_menu."Id"
            AND    lower(trim("RouteKey")) IN (r.page_key, NULLIF(r.old_key, ''))
            ORDER  BY "IsDeleted", "Id"
            LIMIT  1;
        END IF;

        IF v_sub."Id" IS NULL THEN
            RAISE NOTICE '!! Page % was NOT FOUND : skipped. Tell Claude.', r.page_key;
            CONTINUE;
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1, COALESCE(MAX("DisplayOrder"), 0) + 1
        INTO   v_seq, v_order
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_tm."Id";

        v_new_sub := 'SUB-' || substr(v_tm."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_new_sub AND "Id" <> v_sub."Id") THEN
            RAISE EXCEPTION 'Page code % is already used. Tell Claude - nothing was changed.', v_new_sub;
        END IF;

        UPDATE "NavigationSubmenus"
        SET    "NavigationMenuId" = v_tm."Id",
               "SequenceNo"       = v_seq,
               "Code"             = v_new_sub,
               "RouteKey"         = r.page_key,
               "Name"             = CASE WHEN r.new_name = '' THEN "Name" ELSE r.new_name END,
               "Route"            = '/' || v_mod."RouteKey" || '/' || v_tm."RouteKey" || '/' || r.page_key,
               "DisplayOrder"     = v_order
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
                USING v_new_sub, v_mod."Id", v_mod."Code", v_mod."Name",
                      v_tm."Id", v_tm."Code", v_tm."Name", v_sub."Id";

                IF r.new_name <> '' AND EXISTS (SELECT 1 FROM information_schema.columns
                                                WHERE table_schema = 'public' AND table_name = t
                                                AND   column_name = 'SubmenuName') THEN
                    EXECUTE format('UPDATE public.%I SET "SubmenuName" = $1 WHERE "SubmenuId" = $2', t)
                    USING r.new_name, v_sub."Id";
                END IF;
            END IF;
        END LOOP;

        IF to_regclass('public."SystemConfigurations"') IS NOT NULL THEN
            UPDATE "SystemConfigurations"
            SET    "NavigationSubmenuCode" = v_new_sub,
                   "NavigationMenuCode"    = v_tm."Code",
                   "NavigationModuleId"    = v_mod."Id"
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
                USING v_mod."Id", v_tm."Id", v_sub."Id";
            END IF;
        END LOOP;

        n := 0;

        IF to_regclass('public."ActivityAssignmentDetails"') IS NOT NULL THEN
            SELECT count(*) INTO n FROM "ActivityAssignmentDetails" WHERE "SubMenuId" = v_sub."Id";
        END IF;

        v_moved := v_moved + 1;

        RAISE NOTICE 'Page   %  % -> %  under % > %  (% permission row(s) follow)',
            rpad(v_sub."Name", 30), v_sub."Code", v_new_sub, v_mod."Name", v_tm."Name", n;
    END LOOP;

    -- -----------------------------------------------------------------
    -- 3. The new page Accessories Onboarding, with the permissions of
    --    Parts Onboarding
    -- -----------------------------------------------------------------
    SELECT "Id", "Code", "Name", "RouteKey", "SequenceNo" INTO v_mod
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'accessories-operations'
    ORDER  BY "IsDeleted", "Id" LIMIT 1;

    SELECT "Id", "Code", "Name", "RouteKey", "NavigationModuleId" INTO v_tm
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_mod."Id"
    AND    lower(trim("RouteKey")) = 'product-setup' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    SELECT s."Id", s."Code", s."Icon", s."NavigationMenuId", m."NavigationModuleId" AS "ModuleId" INTO v_src
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
    WHERE  lower(trim(s."RouteKey")) = 'parts-onboarding' AND s."IsDeleted" = false
    AND    lower(trim(m."RouteKey")) = 'product-setup'
    ORDER  BY s."Id" LIMIT 1;

    IF v_tm."Id" IS NULL THEN
        RAISE NOTICE '!! Accessories Operations has no Product Setup menu : Accessories Onboarding was NOT made. Tell Claude.';
    ELSIF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                  WHERE "NavigationMenuId" = v_tm."Id"
                  AND   lower(trim("RouteKey")) = 'accessories-onboarding') THEN
        RAISE NOTICE 'Page accessories-onboarding is already there : left as it is.';
    ELSE
        SELECT COALESCE(MAX("SequenceNo"), 0) + 1, COALESCE(MAX("DisplayOrder"), 0) + 1
        INTO   v_seq, v_order
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_tm."Id";

        v_new_sub := 'SUB-' || substr(v_tm."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_new_sub) THEN
            RAISE EXCEPTION 'Page code % is already used. Tell Claude - nothing was changed.', v_new_sub;
        END IF;

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_tm."Id", v_seq, v_new_sub, 'Accessories Onboarding',
             COALESCE(NULLIF(v_src."Icon", ''), 'fa-solid fa-file-circle-plus'),
             'accessories-onboarding',
             '/' || v_mod."RouteKey" || '/' || v_tm."RouteKey" || '/accessories-onboarding',
             v_order, 'Many accessories into one Product Sub Category in one save.',
             true, false, 1, now())
        RETURNING "Id" INTO v_new_id;

        RAISE NOTICE 'Page created : % Accessories Onboarding (under % > %)', v_new_sub, v_mod."Name", v_tm."Name";

        IF v_src."Id" IS NULL THEN
            RAISE NOTICE '!! Parts Onboarding was not found : no permission was copied. Tick Accessories Onboarding for the roles by hand.';
        ELSE
            -- page activities linked to Parts Onboarding
            IF to_regclass('public."MasterActivityPages"') IS NOT NULL THEN
                IF EXISTS (SELECT 1 FROM information_schema.columns
                           WHERE table_schema = 'public' AND table_name = 'MasterActivityPages'
                           AND   column_name = 'CreatedBy') THEN
                    INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedDate", "CreatedBy")
                    SELECT p."MasterActivityCode", v_new_sub, now(), 1
                    FROM   "MasterActivityPages" p
                    WHERE  p."NavigationSubmenuCode" = v_src."Code";
                ELSE
                    INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedDate")
                    SELECT p."MasterActivityCode", v_new_sub, now()
                    FROM   "MasterActivityPages" p
                    WHERE  p."NavigationSubmenuCode" = v_src."Code";
                END IF;
            END IF;

            -- roles
            n := 0;

            IF to_regclass('public."ActivityAssignmentDetails"') IS NOT NULL
               AND to_regclass('public."ActivityAssignmentPermissions"') IS NOT NULL THEN
                FOR d IN
                    SELECT "ActivityAssignmentDetailId" AS id, "ActivityAssignmentId" AS head, "IsActive" AS active
                    FROM   "ActivityAssignmentDetails"
                    WHERE  "SubMenuId" = v_src."Id" AND "IsDeleted" = false
                LOOP
                    INSERT INTO "ActivityAssignmentDetails"
                        ("ActivityAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                    VALUES
                        (d.head, v_mod."Id", v_tm."Id", v_new_id, d.active, false, 1, now())
                    RETURNING "ActivityAssignmentDetailId" INTO v_det_id;

                    INSERT INTO "ActivityAssignmentPermissions"
                        ("ActivityAssignmentDetailId", "MasterActivityId", "NavigationActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                    SELECT v_det_id, p."MasterActivityId", NULL, p."IsActive", false, 1, now()
                    FROM   "ActivityAssignmentPermissions" p
                    WHERE  p."ActivityAssignmentDetailId" = d.id
                    AND    p."IsDeleted" = false
                    AND    p."MasterActivityId" IS NOT NULL;

                    n := n + 1;
                END LOOP;
            END IF;

            RAISE NOTICE 'Accessories Onboarding : permissions copied from Parts Onboarding for % role row(s).', n;

            -- single users
            n := 0;

            IF to_regclass('public."SpecialAssignmentDetails"') IS NOT NULL
               AND to_regclass('public."SpecialAssignmentPermissions"') IS NOT NULL THEN
                FOR d IN
                    SELECT "SpecialAssignmentDetailId" AS id, "SpecialAssignmentId" AS head, "IsActive" AS active
                    FROM   "SpecialAssignmentDetails"
                    WHERE  "SubMenuId" = v_src."Id" AND "IsDeleted" = false
                LOOP
                    INSERT INTO "SpecialAssignmentDetails"
                        ("SpecialAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                    VALUES
                        (d.head, v_mod."Id", v_tm."Id", v_new_id, d.active, false, 1, now())
                    RETURNING "SpecialAssignmentDetailId" INTO v_det_id;

                    INSERT INTO "SpecialAssignmentPermissions"
                        ("SpecialAssignmentDetailId", "MasterActivityId", "NavigationActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                    SELECT v_det_id, p."MasterActivityId", NULL, p."IsActive", false, 1, now()
                    FROM   "SpecialAssignmentPermissions" p
                    WHERE  p."SpecialAssignmentDetailId" = d.id
                    AND    p."IsDeleted" = false
                    AND    p."MasterActivityId" IS NOT NULL;

                    n := n + 1;
                END LOOP;
            END IF;

            IF n > 0 THEN
                RAISE NOTICE 'Accessories Onboarding : permissions copied for % single user row(s).', n;
            END IF;
        END IF;
    END IF;

    RAISE NOTICE '% page(s) moved.', v_moved;
    RAISE NOTICE 'Done. Check the lines above, then run COMMIT; (or ROLLBACK;). Log in again to see the menus.';
END $$;


-- Run one of these by hand :
-- COMMIT;
-- ROLLBACK;


-- ---------------------------------------------------------------------
-- Check (after COMMIT, run on its own)
-- ---------------------------------------------------------------------
-- SELECT x."Name" AS "Module", m."Code" AS "Menu code", m."Name" AS "Menu",
--        s."DisplayOrder", s."Code" AS "Page code", s."Name" AS "Page", s."Route"
-- FROM   "NavigationMenus" m
-- JOIN   "NavigationModules" x ON x."Id" = m."NavigationModuleId"
-- LEFT   JOIN "NavigationSubmenus" s ON s."NavigationMenuId" = m."Id" AND s."IsDeleted" = false
-- WHERE  lower(m."RouteKey") IN ('product-setup', 'product-settings') AND m."IsDeleted" = false
-- ORDER  BY x."DisplayOrder", s."DisplayOrder";
