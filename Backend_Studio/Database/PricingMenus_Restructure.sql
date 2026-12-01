ROLLBACK;

/*===============================================================
  PricingMenus_Restructure.sql   (2026-12-01)

  Inventory Management : the menu Pricing & Labels becomes three
  menus, one page per product type (one engine / one table per
  page family; no data is moved) :

    Product Pricing            Product Pricing - Motor Bikes
                               Product Pricing - Spare Parts
                               Product Pricing - Accessories
    Barcode & Label            Barcode & Label - Motor Bikes
                               Barcode & Label - Spare Parts
                               Barcode & Label - Accessories
    Price & Stock Adjustment   Price & Stock Adjustment - Motor Bikes
                               Price & Stock Adjustment - Spare Parts
                               Price & Stock Adjustment - Accessories

  Price List moves to Settings > Product Settings.

  How :
    - the menu Pricing & Labels itself is kept and renamed to
      Product Pricing (so the three pricing pages keep their codes,
      permissions and switches; only their addresses change)
    - two new menus are created after it
    - Barcode Management becomes Barcode & Label - Spare Parts and
      Price & Stock Adjustment becomes ... - Spare Parts (moved to
      the new menus with their permissions and switches); the
      Motor Bikes and Accessories pages are created beside them
      with the same page actions and the same permissions, for the
      same roles and the same users (special assignments)
    - Price List is moved with its permissions

  Run ProductPricing_SplitPages.sql BEFORE this script.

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
    v_tmodule   record;
    v_pp        record;
    v_menu      record;
    v_menu_id   bigint;
    v_sub       record;
    v_src       record;
    v_new       bigint;
    v_seq       int;
    v_ord       int;
    v_code      text;
    v_old_code  text;
    v_route     text;
    v_detail    bigint;
    v_row       record;
    m           record;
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
    -- 1. Pricing & Labels -> Product Pricing (the menu is kept)
    ------------------------------------------------------------
    SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey", "DisplayOrder" INTO v_pp
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'product-pricing'
    AND    "IsDeleted" = false;

    IF v_pp."Id" IS NULL THEN
        SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey", "DisplayOrder" INTO v_pp
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower("RouteKey") = 'pricing-labels'
        AND    "IsDeleted" = false;

        IF v_pp."Id" IS NULL THEN
            RAISE EXCEPTION 'Menu Pricing & Labels (route key pricing-labels) not found. Nothing was changed.';
        END IF;

        UPDATE "NavigationMenus"
        SET    "Name"     = 'Product Pricing',
               "RouteKey" = 'product-pricing',
               "Route"    = '/' || v_module."RouteKey" || '/product-pricing'
        WHERE  "Id" = v_pp."Id";

        FOREACH t IN ARRAY ARRAY['INF_MenuSynchronization', 'INF_SubmenuSynchronization', 'CodeSynchronizations']
        LOOP
            IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
                EXECUTE format('UPDATE public.%I SET "MenuName" = $1 WHERE "MenuId" = $2', t)
                USING 'Product Pricing', v_pp."Id";
            END IF;
        END LOOP;

        RAISE NOTICE 'Menu % : Pricing & Labels renamed to Product Pricing.', v_pp."Code";
    ELSE
        RAISE NOTICE 'Menu Product Pricing already there (%).', v_pp."Code";
    END IF;

    ------------------------------------------------------------
    -- 2. The three pricing pages : new addresses, order
    ------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  "NavigationMenuId" = v_pp."Id"
                   AND    lower("RouteKey") = 'product-pricing-accessories'
                   AND    "IsDeleted" = false) THEN
        RAISE EXCEPTION 'Page Product Pricing - Accessories not found : run ProductPricing_SplitPages.sql first. Nothing was changed.';
    END IF;

    -- The Spare Parts page : its route key gets its type
    UPDATE "NavigationSubmenus"
    SET    "RouteKey" = 'product-pricing-spare-parts'
    WHERE  "NavigationMenuId" = v_pp."Id"
    AND    lower("RouteKey") = 'product-pricing'
    AND    "IsDeleted" = false;

    FOR x IN
        SELECT * FROM (VALUES
            (1, 'product-pricing-motor-bikes', 'Product Pricing - Motor Bikes'),
            (2, 'product-pricing-spare-parts', 'Product Pricing - Spare Parts'),
            (3, 'product-pricing-accessories', 'Product Pricing - Accessories')
        ) AS v (ord, route_key, name)
        ORDER BY ord
    LOOP
        UPDATE "NavigationSubmenus"
        SET    "Name"         = x.name,
               "Route"        = '/' || v_module."RouteKey" || '/product-pricing/' || x.route_key,
               "DisplayOrder" = x.ord
        WHERE  "NavigationMenuId" = v_pp."Id"
        AND    lower("RouteKey") = x.route_key
        AND    "IsDeleted" = false;

        GET DIAGNOSTICS n = ROW_COUNT;

        IF n = 0 THEN
            RAISE EXCEPTION 'Page % not found under the menu Product Pricing. Nothing was changed.', x.name;
        END IF;
    END LOOP;

    ------------------------------------------------------------
    -- 3. The two new menus, right after Product Pricing
    ------------------------------------------------------------
    v_ord := v_pp."DisplayOrder";

    FOR m IN
        SELECT * FROM (VALUES
            (1, 'Barcode & Label',          'fa-solid fa-barcode',          'barcode-label'),
            (2, 'Price & Stock Adjustment', 'fa-solid fa-scale-unbalanced', 'price-stock-adjustment')
        ) AS v (ord, name, icon, route_key)
        ORDER BY ord
    LOOP
        v_menu := NULL;

        SELECT "Id", "DisplayOrder" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower("RouteKey") = m.route_key
        AND    "IsDeleted" = false;

        IF v_menu."Id" IS NULL THEN
            -- room after the menu before it
            UPDATE "NavigationMenus"
            SET    "DisplayOrder" = "DisplayOrder" + 1
            WHERE  "NavigationModuleId" = v_module."Id"
            AND    "DisplayOrder" > v_ord;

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
                (v_module."Id", v_seq, v_code, m.name, m.icon,
                 m.route_key, '/' || v_module."RouteKey" || '/' || m.route_key,
                 v_ord + 1,
                 'Hand-written menu (split from Pricing & Labels) : never run Menu / Submenu / Code Sync.',
                 true, false, 1, now());

            v_ord := v_ord + 1;

            RAISE NOTICE 'Menu created : % (%).', m.name, v_code;
        ELSE
            v_ord := v_menu."DisplayOrder";

            RAISE NOTICE 'Menu already there : %.', m.name;
        END IF;
    END LOOP;

    ------------------------------------------------------------
    -- 4. Pages that move : Barcode Management, Price & Stock
    --    Adjustment (become the Spare Parts pages of the new
    --    menus) and Price List (Settings > Product Settings)
    ------------------------------------------------------------
    FOR x IN
        SELECT * FROM (VALUES
            (1, 'barcode-management', 'barcode-label-spare-parts',
                'Barcode & Label - Spare Parts',          'inventory-management', 'barcode-label',          2),
            (2, 'price-adjustment',   'price-stock-adjustment-spare-parts',
                'Price & Stock Adjustment - Spare Parts', 'inventory-management', 'price-stock-adjustment', 2),
            (3, 'price-list',         'price-list',
                'Price List',                             'settings',             'product-settings',       0)
        ) AS v (ord, old_key, new_key, name, module_key, menu_key, page_ord)
        ORDER BY ord
    LOOP
        v_tmodule := NULL;
        v_menu    := NULL;
        v_sub     := NULL;

        SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_tmodule
        FROM   "NavigationModules"
        WHERE  lower("RouteKey") = x.module_key
        AND    "IsDeleted" = false;

        IF v_tmodule."Id" IS NULL THEN
            RAISE EXCEPTION 'Module with route key % not found. Nothing was changed.', x.module_key;
        END IF;

        SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_tmodule."Id"
        AND    lower("RouteKey") = x.menu_key
        AND    "IsDeleted" = false;

        IF v_menu."Id" IS NULL THEN
            RAISE EXCEPTION 'Menu with route key % not found under %. Nothing was changed.', x.menu_key, v_tmodule."Name";
        END IF;

        v_route := '/' || v_tmodule."RouteKey" || '/' || v_menu."RouteKey" || '/' || x.new_key;

        -- already moved ?
        SELECT "Id", "Code" INTO v_sub
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id"
        AND    lower("RouteKey") = x.new_key
        AND    "IsDeleted" = false
        LIMIT  1;

        IF v_sub."Id" IS NOT NULL THEN
            UPDATE "NavigationSubmenus"
            SET    "Name" = x.name, "Route" = v_route
            WHERE  "Id" = v_sub."Id";

            RAISE NOTICE 'Page % already in place (%).', x.name, v_sub."Code";

            CONTINUE;
        END IF;

        -- the page as it is today, under the old menu
        SELECT "Id", "Code", "DisplayOrder" INTO v_sub
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_pp."Id"
        AND    lower("RouteKey") = x.old_key
        AND    "IsDeleted" = false
        LIMIT  1;

        IF v_sub."Id" IS NULL THEN
            RAISE EXCEPTION 'Page with route key % not found under the old menu Pricing & Labels. Nothing was changed.', x.old_key;
        END IF;

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower("Name") = lower(x.name)
                   AND    "IsDeleted" = false AND "Id" <> v_sub."Id") THEN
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

        IF x.page_ord > 0 THEN
            v_ord := x.page_ord;
        ELSE
            SELECT COALESCE(MAX("DisplayOrder"), 0) + 1 INTO v_ord
            FROM   "NavigationSubmenus"
            WHERE  "NavigationMenuId" = v_menu."Id"
            AND    "IsDeleted" = false;
        END IF;

        UPDATE "NavigationSubmenus"
        SET    "NavigationMenuId" = v_menu."Id",
               "SequenceNo"       = v_seq,
               "Code"             = v_code,
               "Name"             = x.name,
               "RouteKey"         = x.new_key,
               "Route"            = v_route,
               "DisplayOrder"     = v_ord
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
                USING v_code, v_tmodule."Id", v_tmodule."Code", v_tmodule."Name",
                      v_menu."Id", v_menu."Code", v_menu."Name", v_sub."Id";
            END IF;
        END LOOP;

        UPDATE "SystemConfigurations"
        SET    "NavigationSubmenuCode" = v_code,
               "NavigationMenuCode"    = v_menu."Code",
               "NavigationModuleId"    = v_tmodule."Id"
        WHERE  "NavigationSubmenuCode" = v_old_code;

        UPDATE "MasterActivityPages"
        SET    "NavigationSubmenuCode" = v_code
        WHERE  "NavigationSubmenuCode" = v_old_code;

        UPDATE "ActivityAssignmentDetails"
        SET    "ModuleId" = v_tmodule."Id", "MenuId" = v_menu."Id"
        WHERE  "SubMenuId" = v_sub."Id";

        UPDATE "SpecialAssignmentDetails"
        SET    "ModuleId" = v_tmodule."Id", "MenuId" = v_menu."Id"
        WHERE  "SubMenuId" = v_sub."Id";

        RAISE NOTICE 'Page moved : % -> % %, route %.', v_old_code, v_code, x.name, v_route;
    END LOOP;

    ------------------------------------------------------------
    -- 5. The Motor Bikes and Accessories pages of the two new
    --    menus : the same page actions and the same permissions
    --    as their Spare Parts page
    ------------------------------------------------------------
    FOR x IN
        SELECT * FROM (VALUES
            (1, 'barcode-label',          'barcode-label-motor-bikes',          'Barcode & Label - Motor Bikes',          1),
            (2, 'barcode-label',          'barcode-label-accessories',          'Barcode & Label - Accessories',          3),
            (3, 'price-stock-adjustment', 'price-stock-adjustment-motor-bikes', 'Price & Stock Adjustment - Motor Bikes', 1),
            (4, 'price-stock-adjustment', 'price-stock-adjustment-accessories', 'Price & Stock Adjustment - Accessories', 3)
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

        -- the same page actions (Print, Post, Cancel, ...)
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

    RAISE NOTICE 'Pricing menus restructured.';
END $$;

COMMIT;

-- Check : the three menus and Price List, their pages, page
-- actions and the roles that have them
SELECT d."Name" AS "Module", m."Code" AS "Menu Code", m."Name" AS "Menu",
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
AND    (
           (lower(d."RouteKey") = 'inventory-management'
            AND lower(m."RouteKey") IN ('product-pricing', 'barcode-label', 'price-stock-adjustment'))
           OR
           (lower(d."RouteKey") = 'settings' AND lower(s."RouteKey") = 'price-list')
       )
ORDER  BY d."Name", m."DisplayOrder", s."DisplayOrder";
