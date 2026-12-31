ROLLBACK;

/*===============================================================
  WarrantyManagement_Restructure.sql                 (2026-12-30)

  Owner 2026-12-30 : Warranty Management becomes two menus.

    Warranty Setup     1  Warranty Configuration   (the switches page : stays)
                       2  Warranty Policies        (was Warranty Control >
                                                    Warranty Configuration)
                       3  Warranty Operation Guideline   (new, read only)
    Warranty Control   1  Warranty Dashboard       (stays)
                       2  Sales Warranty           (was Sales Warranty >
                                                    Sales Warranty Records)
                       3  Service Warranty         (was Service Warranty >
                                                    Service Warranty Claims)
                       4  Manufacturer Claims      (was under Sales Warranty)

  Removed (marked deleted, the way the Navigation page deletes;
  both pages were never built) :
    pages  Sales Warranty Claims, Service Warranty Records
    menus  Sales Warranty, Service Warranty

  A moved page keeps its row, so its permissions and its
  assignments stay with it; only its code, name and address change
  (the same way as PricingMenus_Restructure.sql). No table and no
  data of the warranty itself is touched.

  Hand-written pages : never run Menu / Submenu / Code Sync for them.
  Do NOT run WarrantyManagement_Navigation.sql again after this :
  it would add the old menus back.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  AFTER : Build & Restart API; tick View on Warranty Operation
  Guideline in Security & Permission > Activity Assignment; log in
  again.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_module    record;
    v_setup     record;
    v_control   record;
    v_menu      record;
    v_old_menu  record;
    v_sub       record;
    x           record;
    t           text;
    v_seq       int;
    v_code      text;
    v_old_code  text;
    v_route     text;
    v_rows      bigint;
BEGIN
    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'warranty-management' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key warranty-management not found. Nothing was changed.';
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_setup
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id" AND lower(trim("RouteKey")) = 'warranty-setup' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_control
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id" AND lower(trim("RouteKey")) = 'warranty-control' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_setup."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Warranty Setup not found (run ModuleConfiguration_Navigation.sql first). Nothing was changed.';
    END IF;

    IF v_control."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Warranty Control not found. Nothing was changed.';
    END IF;

    ------------------------------------------------------------
    -- 1. The pages that move
    ------------------------------------------------------------
    FOR x IN
        SELECT * FROM (VALUES
            -- old menu,          old page,                  new menu,           new page,              new name,              order, icon
            ('warranty-control',  'warranty-configuration',  'warranty-setup',   'warranty-policies',   'Warranty Policies',   2, 'fa-solid fa-file-shield'),
            ('sales-warranty',    'sales-warranty-records',  'warranty-control', 'sales-warranty',      'Sales Warranty',      2, 'fa-solid fa-shield-halved'),
            ('service-warranty',  'service-warranty-claims', 'warranty-control', 'service-warranty',    'Service Warranty',    3, 'fa-solid fa-screwdriver-wrench'),
            ('sales-warranty',    'manufacturer-claims',     'warranty-control', 'manufacturer-claims', 'Manufacturer Claims', 4, 'fa-solid fa-industry')
        ) AS v (old_menu, old_key, new_menu, new_key, name, ord, icon)
    LOOP
        IF x.new_menu = 'warranty-setup' THEN
            v_menu := v_setup;
        ELSE
            v_menu := v_control;
        END IF;

        -- already where it belongs : run again
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  "NavigationMenuId" = v_menu."Id" AND lower(trim("RouteKey")) = x.new_key AND "IsDeleted" = false) THEN
            RAISE NOTICE 'Page is in place, skipped : %', x.name;
            CONTINUE;
        END IF;

        v_old_menu := NULL;
        SELECT "Id" INTO v_old_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id" AND lower(trim("RouteKey")) = x.old_menu
        ORDER  BY "IsDeleted", "Id" LIMIT 1;

        v_sub := NULL;
        SELECT "Id", "Code" INTO v_sub
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_old_menu."Id" AND lower(trim("RouteKey")) = x.old_key AND "IsDeleted" = false
        ORDER  BY "Id" LIMIT 1;

        IF v_sub."Id" IS NULL THEN
            RAISE EXCEPTION 'Page % was not found under the old menu %. Nothing was changed.', x.old_key, x.old_menu;
        END IF;

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower("Name") = lower(x.name) AND "IsDeleted" = false AND "Id" <> v_sub."Id") THEN
            RAISE EXCEPTION 'Another page is already named "%". Nothing was changed.', x.name;
        END IF;

        v_old_code := v_sub."Code";

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        v_code := 'SUB-' || substr(v_menu."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_code) THEN
            RAISE EXCEPTION 'Page code % is already used. Nothing was changed.', v_code;
        END IF;

        v_route := '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/' || x.new_key;

        UPDATE "NavigationSubmenus"
        SET    "NavigationMenuId" = v_menu."Id",
               "SequenceNo"       = v_seq,
               "Code"             = v_code,
               "Name"             = x.name,
               "Icon"             = x.icon,
               "RouteKey"         = x.new_key,
               "Route"            = v_route,
               "DisplayOrder"     = x.ord
        WHERE  "Id" = v_sub."Id";

        -- References (same as NavigationMoveReferences.SubmenuMovedAsync)
        FOREACH t IN ARRAY ARRAY['INF_SubmenuSynchronization', 'CodeSynchronizations']
        LOOP
            IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
                EXECUTE format(
                    'UPDATE public.%I
                     SET    "SubmenuCode" = $1,
                            "ModuleId" = $2, "ModuleCode" = $3, "ModuleName" = $4,
                            "MenuId" = $5, "MenuCode" = $6, "MenuName" = $7
                     WHERE  "SubmenuId" = $8', t)
                USING v_code, v_module."Id", v_module."Code", v_module."Name",
                      v_menu."Id", v_menu."Code", v_menu."Name", v_sub."Id";
            END IF;
        END LOOP;

        UPDATE "SystemConfigurations"
        SET    "NavigationSubmenuCode" = v_code,
               "NavigationMenuCode"    = v_menu."Code",
               "NavigationModuleId"    = v_module."Id"
        WHERE  "NavigationSubmenuCode" = v_old_code;

        UPDATE "MasterActivityPages"
        SET    "NavigationSubmenuCode" = v_code
        WHERE  "NavigationSubmenuCode" = v_old_code;

        UPDATE "ActivityAssignmentDetails"
        SET    "ModuleId" = v_module."Id", "MenuId" = v_menu."Id"
        WHERE  "SubMenuId" = v_sub."Id";

        UPDATE "SpecialAssignmentDetails"
        SET    "ModuleId" = v_module."Id", "MenuId" = v_menu."Id"
        WHERE  "SubMenuId" = v_sub."Id";

        RAISE NOTICE 'Page moved : % -> % %, route %.', v_old_code, v_code, x.name, v_route;
    END LOOP;

    ------------------------------------------------------------
    -- 2. The order of the pages that stay
    ------------------------------------------------------------
    UPDATE "NavigationSubmenus" SET "DisplayOrder" = 1
    WHERE  "NavigationMenuId" = v_setup."Id" AND lower(trim("RouteKey")) = 'configuration' AND "IsDeleted" = false;

    UPDATE "NavigationSubmenus" SET "DisplayOrder" = 1
    WHERE  "NavigationMenuId" = v_control."Id" AND lower(trim("RouteKey")) = 'warranty-dashboard' AND "IsDeleted" = false;

    UPDATE "NavigationMenus" SET "DisplayOrder" = 1 WHERE "Id" = v_setup."Id";

    UPDATE "NavigationMenus" SET "DisplayOrder" = 2 WHERE "Id" = v_control."Id";

    ------------------------------------------------------------
    -- 3. Warranty Operation Guideline (read only), last in Warranty Setup
    ------------------------------------------------------------
    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  "NavigationMenuId" = v_setup."Id" AND lower(trim("RouteKey")) = 'operation-guideline') THEN
        UPDATE "NavigationSubmenus" SET "DisplayOrder" = 3
        WHERE  "NavigationMenuId" = v_setup."Id" AND lower(trim("RouteKey")) = 'operation-guideline';

        RAISE NOTICE 'Warranty Operation Guideline exists, skipped.';
    ELSE
        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_setup."Id";

        v_code := 'SUB-' || substr(v_setup."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_code) THEN
            RAISE EXCEPTION 'Page code % is already used. Nothing was changed.', v_code;
        END IF;

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_setup."Id", v_seq, v_code, 'Warranty Operation Guideline', 'fa-solid fa-book-open',
             'operation-guideline',
             '/' || v_module."RouteKey" || '/' || v_setup."RouteKey" || '/operation-guideline',
             3, 'Read only : how the operations of this module are done.',
             true, false, 1, now());

        RAISE NOTICE 'Page created : % Warranty Operation Guideline', v_code;
    END IF;

    ------------------------------------------------------------
    -- 4. The pages and the menus that leave
    ------------------------------------------------------------
    UPDATE "NavigationSubmenus" s
    SET    "IsDeleted"   = true,
           "IsActive"    = false,
           "DeletedBy"   = 1,
           "DeletedDate" = now()
    FROM   "NavigationMenus" m
    WHERE  m."Id" = s."NavigationMenuId"
    AND    m."NavigationModuleId" = v_module."Id"
    AND    lower(trim(m."RouteKey")) IN ('sales-warranty', 'service-warranty')
    AND    s."IsDeleted" = false;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RAISE NOTICE 'Pages removed : % (Sales Warranty Claims, Service Warranty Records).', v_rows;

    UPDATE "NavigationMenus"
    SET    "IsDeleted"   = true,
           "IsActive"    = false,
           "DeletedBy"   = 1,
           "DeletedDate" = now()
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower(trim("RouteKey")) IN ('sales-warranty', 'service-warranty')
    AND    "IsDeleted" = false;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    RAISE NOTICE 'Menus removed : % (Sales Warranty, Service Warranty).', v_rows;
END
$$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the menu as it stands now
-- ---------------------------------------------------------------------

SELECT m."Code" AS "Menu Code", m."Name" AS "Menu",
       s."Code" AS "Page Code", s."Name" AS "Page", s."Route", s."DisplayOrder"
FROM   "NavigationMenus" m
JOIN   "NavigationModules" d ON d."Id" = m."NavigationModuleId" AND lower(d."RouteKey") = 'warranty-management'
LEFT   JOIN "NavigationSubmenus" s ON s."NavigationMenuId" = m."Id" AND s."IsDeleted" = false
WHERE  m."IsDeleted" = false
ORDER  BY m."DisplayOrder", s."DisplayOrder";
