ROLLBACK;

/*===============================================================
  StockMovementMenus_Restructure.sql   (2026-12-01)

  Inventory Management : the menu Stock Movement becomes two
  menus, one page per product type (one engine / one table per
  page family; no data is moved) :

    Product Transfer   Product Transfer - Motor Bikes
                       Product Transfer - Spare Parts
                       Product Transfer - Accessories
    Mass Storing       Mass Storing - Spare Parts
                       Mass Storing - Accessories

  How :
    - the menu Stock Movement itself is kept and renamed to
      Product Transfer; the page Product Transfer stays in it and
      becomes Product Transfer - Spare Parts (its code,
      permissions and switches stay; only its address changes)
    - a new menu Mass Storing is created after it; the page Mass
      Storing moves there and becomes Mass Storing - Spare Parts
      (with its permissions and switches)
    - the other pages are created beside them with the same page
      actions and the same permissions, for the same roles and
      the same users (special assignments)

  Hand-written pages : never run Menu / Submenu / Code Sync for
  them.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Then : Build & Restart API, sign in again.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_module    record;
    v_pt        record;
    v_ms        record;
    v_menu      record;
    v_sub       record;
    v_src       record;
    v_new       bigint;
    v_seq       int;
    v_code      text;
    v_old_code  text;
    v_route     text;
    v_detail    bigint;
    v_row       record;
    x           record;
    t           text;
    n           bigint;
BEGIN
    ------------------------------------------------------------
    -- 0. The module
    ------------------------------------------------------------
    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower("RouteKey") = 'inventory-management'
    AND    "IsDeleted" = false;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key inventory-management not found. Nothing was changed.';
    END IF;

    ------------------------------------------------------------
    -- 1. Stock Movement -> Product Transfer (the menu is kept)
    ------------------------------------------------------------
    SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey", "DisplayOrder" INTO v_pt
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'product-transfer'
    AND    "IsDeleted" = false;

    IF v_pt."Id" IS NULL THEN
        SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey", "DisplayOrder" INTO v_pt
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower("RouteKey") = 'stock-movement'
        AND    "IsDeleted" = false;

        IF v_pt."Id" IS NULL THEN
            RAISE EXCEPTION 'Menu Stock Movement (route key stock-movement) not found. Nothing was changed.';
        END IF;

        UPDATE "NavigationMenus"
        SET    "Name"     = 'Product Transfer',
               "RouteKey" = 'product-transfer',
               "Route"    = '/' || v_module."RouteKey" || '/product-transfer'
        WHERE  "Id" = v_pt."Id";

        FOREACH t IN ARRAY ARRAY['INF_MenuSynchronization', 'INF_SubmenuSynchronization', 'CodeSynchronizations']
        LOOP
            IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
                EXECUTE format('UPDATE public.%I SET "MenuName" = $1 WHERE "MenuId" = $2', t)
                USING 'Product Transfer', v_pt."Id";
            END IF;
        END LOOP;

        RAISE NOTICE 'Menu % : Stock Movement renamed to Product Transfer.', v_pt."Code";
    ELSE
        RAISE NOTICE 'Menu Product Transfer already there (%).', v_pt."Code";
    END IF;

    v_pt."RouteKey" := 'product-transfer';

    ------------------------------------------------------------
    -- 2. The new menu Mass Storing, right after Product Transfer
    ------------------------------------------------------------
    SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey" INTO v_ms
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'mass-storing'
    AND    "IsDeleted" = false;

    IF v_ms."Id" IS NULL THEN
        UPDATE "NavigationMenus"
        SET    "DisplayOrder" = "DisplayOrder" + 1
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    "DisplayOrder" > v_pt."DisplayOrder";

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id";

        v_code := 'MNU-' || lpad(v_module."SequenceNo"::text, 3, '0') || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationMenus" WHERE "Code" = v_code) THEN
            RAISE EXCEPTION 'Menu code % is already used. Nothing was changed.', v_code;
        END IF;

        INSERT INTO "NavigationMenus"
            ("NavigationModuleId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_module."Id", v_seq, v_code, 'Mass Storing', 'fa-solid fa-boxes-stacked',
             'mass-storing', '/' || v_module."RouteKey" || '/mass-storing',
             v_pt."DisplayOrder" + 1,
             'Hand-written menu (split from Stock Movement) : never run Menu / Submenu / Code Sync.',
             true, false, 1, now());

        SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey" INTO v_ms
        FROM   "NavigationMenus"
        WHERE  "Code" = v_code;

        RAISE NOTICE 'Menu created : Mass Storing (%).', v_code;
    ELSE
        RAISE NOTICE 'Menu Mass Storing already there (%).', v_ms."Code";
    END IF;

    ------------------------------------------------------------
    -- 3. Product Transfer : the page stays in its menu and
    --    becomes Product Transfer - Spare Parts
    ------------------------------------------------------------
    UPDATE "NavigationSubmenus"
    SET    "RouteKey" = 'product-transfer-spare-parts'
    WHERE  "NavigationMenuId" = v_pt."Id"
    AND    lower("RouteKey") = 'product-transfer'
    AND    "IsDeleted" = false;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  lower("Name") = 'product transfer - spare parts' AND "IsDeleted" = false
               AND    NOT ("NavigationMenuId" = v_pt."Id" AND lower("RouteKey") = 'product-transfer-spare-parts')) THEN
        RAISE EXCEPTION 'Another page is already named "Product Transfer - Spare Parts". Nothing was changed.';
    END IF;

    UPDATE "NavigationSubmenus"
    SET    "Name"         = 'Product Transfer - Spare Parts',
           "Route"        = '/' || v_module."RouteKey" || '/product-transfer/product-transfer-spare-parts',
           "DisplayOrder" = 2
    WHERE  "NavigationMenuId" = v_pt."Id"
    AND    lower("RouteKey") = 'product-transfer-spare-parts'
    AND    "IsDeleted" = false;

    GET DIAGNOSTICS n = ROW_COUNT;

    IF n = 0 THEN
        RAISE EXCEPTION 'Page Product Transfer not found under its menu. Nothing was changed.';
    END IF;

    ------------------------------------------------------------
    -- 4. Mass Storing : the page moves to the new menu and
    --    becomes Mass Storing - Spare Parts
    ------------------------------------------------------------
    v_route := '/' || v_module."RouteKey" || '/mass-storing/mass-storing-spare-parts';

    SELECT "Id", "Code" INTO v_sub
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_ms."Id"
    AND    lower("RouteKey") = 'mass-storing-spare-parts'
    AND    "IsDeleted" = false
    LIMIT  1;

    IF v_sub."Id" IS NOT NULL THEN
        UPDATE "NavigationSubmenus"
        SET    "Name" = 'Mass Storing - Spare Parts', "Route" = v_route
        WHERE  "Id" = v_sub."Id";

        RAISE NOTICE 'Page Mass Storing - Spare Parts already in place (%).', v_sub."Code";
    ELSE
        SELECT "Id", "Code" INTO v_sub
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_pt."Id"
        AND    lower("RouteKey") = 'mass-storing'
        AND    "IsDeleted" = false
        LIMIT  1;

        IF v_sub."Id" IS NULL THEN
            RAISE EXCEPTION 'Page Mass Storing not found under the old menu Stock Movement. Nothing was changed.';
        END IF;

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower("Name") = 'mass storing - spare parts'
                   AND    "IsDeleted" = false AND "Id" <> v_sub."Id") THEN
            RAISE EXCEPTION 'Another page is already named "Mass Storing - Spare Parts". Nothing was changed.';
        END IF;

        v_old_code := v_sub."Code";

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_ms."Id";

        v_code := 'SUB-' || substr(v_ms."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_code) THEN
            RAISE EXCEPTION 'Page code % is already used. Nothing was changed.', v_code;
        END IF;

        UPDATE "NavigationSubmenus"
        SET    "NavigationMenuId" = v_ms."Id",
               "SequenceNo"       = v_seq,
               "Code"             = v_code,
               "Name"             = 'Mass Storing - Spare Parts',
               "RouteKey"         = 'mass-storing-spare-parts',
               "Route"            = v_route,
               "DisplayOrder"     = 1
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
                      v_ms."Id", v_ms."Code", v_ms."Name", v_sub."Id";
            END IF;
        END LOOP;

        UPDATE "SystemConfigurations"
        SET    "NavigationSubmenuCode" = v_code,
               "NavigationMenuCode"    = v_ms."Code",
               "NavigationModuleId"    = v_module."Id"
        WHERE  "NavigationSubmenuCode" = v_old_code;

        UPDATE "MasterActivityPages"
        SET    "NavigationSubmenuCode" = v_code
        WHERE  "NavigationSubmenuCode" = v_old_code;

        UPDATE "ActivityAssignmentDetails"
        SET    "ModuleId" = v_module."Id", "MenuId" = v_ms."Id"
        WHERE  "SubMenuId" = v_sub."Id";

        UPDATE "SpecialAssignmentDetails"
        SET    "ModuleId" = v_module."Id", "MenuId" = v_ms."Id"
        WHERE  "SubMenuId" = v_sub."Id";

        RAISE NOTICE 'Page moved : % -> % Mass Storing - Spare Parts, route %.', v_old_code, v_code, v_route;
    END IF;

    ------------------------------------------------------------
    -- 5. The other pages : the same page actions and the same
    --    permissions as the Spare Parts page of their menu
    ------------------------------------------------------------
    FOR x IN
        SELECT * FROM (VALUES
            (1, 'product-transfer', 'product-transfer-motor-bikes', 'Product Transfer - Motor Bikes', 1),
            (2, 'product-transfer', 'product-transfer-accessories', 'Product Transfer - Accessories', 3),
            (3, 'mass-storing',     'mass-storing-accessories',     'Mass Storing - Accessories',     2)
        ) AS v (ord, menu_key, route_key, name, page_ord)
        ORDER BY ord
    LOOP
        v_menu := NULL;
        v_src  := NULL;
        v_new  := NULL;
        v_code := NULL;

        SELECT "Id", "Code", "RouteKey" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower("RouteKey") = x.menu_key
        AND    "IsDeleted" = false;

        -- the Spare Parts page of the menu
        SELECT "Id", "Code", "Icon" INTO v_src
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id"
        AND    lower("RouteKey") = x.menu_key || '-spare-parts'
        AND    "IsDeleted" = false
        LIMIT  1;

        IF v_src."Id" IS NULL THEN
            RAISE EXCEPTION 'Spare Parts page of the menu % not found. Nothing was changed.', x.menu_key;
        END IF;

        v_route := '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/' || x.route_key;

        SELECT "Id", "Code" INTO v_new, v_code
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id"
        AND    lower("RouteKey") = x.route_key
        AND    "IsDeleted" = false
        LIMIT  1;

        IF v_new IS NULL THEN
            IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                       WHERE lower("Name") = lower(x.name) AND "IsDeleted" = false) THEN
                RAISE EXCEPTION 'A page named "%" already exists elsewhere. Nothing was changed.', x.name;
            END IF;

            SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
            FROM   "NavigationSubmenus"
            WHERE  "NavigationMenuId" = v_menu."Id";

            v_code := 'SUB-' || substr(v_menu."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

            IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_code) THEN
                RAISE EXCEPTION 'Page code % is already used. Nothing was changed.', v_code;
            END IF;

            INSERT INTO "NavigationSubmenus"
                ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon", "RouteKey", "Route",
                 "DisplayOrder", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES
                (v_menu."Id", v_seq, v_code, x.name, v_src."Icon", x.route_key, v_route, x.page_ord,
                 'Same screen as the Spare Parts page of this menu (one engine). Hand-written page : never run Submenu / Code Sync.',
                 true, false, 1, now())
            RETURNING "Id" INTO v_new;

            RAISE NOTICE 'Page created : % (%), route %.', x.name, v_code, v_route;
        ELSE
            UPDATE "NavigationSubmenus"
            SET    "Name" = x.name, "Route" = v_route, "DisplayOrder" = x.page_ord, "IsActive" = true
            WHERE  "Id" = v_new;

            RAISE NOTICE 'Page already there : % (%).', x.name, v_code;
        END IF;

        -- the same page actions (Post, Receive, Cancel, ...)
        INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
        SELECT p."MasterActivityCode", v_code, 1
        FROM   "MasterActivityPages" p
        WHERE  p."NavigationSubmenuCode" = v_src."Code"
        ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

        -- roles : whoever has the Spare Parts page gets this one,
        -- with the same activities
        FOR v_row IN
            SELECT d."ActivityAssignmentDetailId" AS src, d."ActivityAssignmentId" AS owner
            FROM   "ActivityAssignmentDetails" d
            WHERE  d."SubMenuId" = v_src."Id" AND d."IsDeleted" = false AND d."IsActive" = true
        LOOP
            v_detail := NULL;

            SELECT "ActivityAssignmentDetailId" INTO v_detail
            FROM   "ActivityAssignmentDetails"
            WHERE  "ActivityAssignmentId" = v_row.owner AND "SubMenuId" = v_new
            LIMIT  1;

            IF v_detail IS NULL THEN
                INSERT INTO "ActivityAssignmentDetails"
                    ("ActivityAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                VALUES (v_row.owner, v_module."Id", v_menu."Id", v_new, true, false, 1, now())
                RETURNING "ActivityAssignmentDetailId" INTO v_detail;

                INSERT INTO "ActivityAssignmentPermissions"
                    ("ActivityAssignmentDetailId", "MasterActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                SELECT v_detail, p."MasterActivityId", true, false, 1, now()
                FROM   "ActivityAssignmentPermissions" p
                WHERE  p."ActivityAssignmentDetailId" = v_row.src
                AND    p."IsDeleted" = false AND p."IsActive" = true
                AND    p."MasterActivityId" IS NOT NULL;
            END IF;
        END LOOP;

        -- users with a special assignment on the Spare Parts page : the same
        FOR v_row IN
            SELECT d."SpecialAssignmentDetailId" AS src, d."SpecialAssignmentId" AS owner
            FROM   "SpecialAssignmentDetails" d
            WHERE  d."SubMenuId" = v_src."Id" AND d."IsDeleted" = false AND d."IsActive" = true
        LOOP
            v_detail := NULL;

            SELECT "SpecialAssignmentDetailId" INTO v_detail
            FROM   "SpecialAssignmentDetails"
            WHERE  "SpecialAssignmentId" = v_row.owner AND "SubMenuId" = v_new
            LIMIT  1;

            IF v_detail IS NULL THEN
                INSERT INTO "SpecialAssignmentDetails"
                    ("SpecialAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                VALUES (v_row.owner, v_module."Id", v_menu."Id", v_new, true, false, 1, now())
                RETURNING "SpecialAssignmentDetailId" INTO v_detail;

                INSERT INTO "SpecialAssignmentPermissions"
                    ("SpecialAssignmentDetailId", "MasterActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
                SELECT v_detail, p."MasterActivityId", true, false, 1, now()
                FROM   "SpecialAssignmentPermissions" p
                WHERE  p."SpecialAssignmentDetailId" = v_row.src
                AND    p."IsDeleted" = false AND p."IsActive" = true
                AND    p."MasterActivityId" IS NOT NULL;
            END IF;
        END LOOP;
    END LOOP;

    RAISE NOTICE 'Stock Movement menus restructured.';
END $$;

COMMIT;

-- Check : the two menus, their pages, page actions and the roles
-- that have them
SELECT m."Code" AS "Menu Code", m."Name" AS "Menu",
       s."Code" AS "Page Code", s."Name" AS "Page", s."Route",
       COALESCE((SELECT string_agg(a."Name", ', ' ORDER BY a."DisplayOrder")
                 FROM   "MasterActivityPages" p
                 JOIN   "MasterActivities" a ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
                 WHERE  p."NavigationSubmenuCode" = s."Code"), '') AS "Page Actions",
       COALESCE((SELECT string_agg(DISTINCT r."ProfileName", ', ')
                 FROM   "ActivityAssignmentDetails" x
                 JOIN   "ActivityAssignments" y ON y."ActivityAssignmentId" = x."ActivityAssignmentId"
                 JOIN   "RoleProfiles" r ON r."RoleProfileId" = y."RoleProfileId"
                 WHERE  x."SubMenuId" = s."Id" AND x."IsDeleted" = false), '') AS "Roles"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
JOIN   "NavigationModules" d ON d."Id" = m."NavigationModuleId"
WHERE  s."IsDeleted" = false
AND    lower(d."RouteKey") = 'inventory-management'
AND    lower(m."RouteKey") IN ('product-transfer', 'mass-storing')
ORDER  BY m."DisplayOrder", s."DisplayOrder";
