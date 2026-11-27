ROLLBACK;

-- =====================================================================
-- ResaleExchange_Rename_Navigation.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Owner 2026-11-28 : new names in the module (the routes stay as they
-- are - only the names shown in the sidebar change) and one new page.
--
--   Module   Resale & Exchange Shop  ->  Resale & Exchange
--   Menu     Resale                  ->  Sales & Purchase Operation
--     Page   Used Bike Sales         ->  Sales - Used Bikes
--     Page   (new)                       Purchase - Used Bikes
--              /resale-exchange-shop/resale/used-bike-purchases
--   Menu     Used Bike Stock         ->  Inventory & Pricing
--     Page   Used Bikes              ->  Inventory - Used Bikes
--     Page   (new)                       Pricing & Costing - Used Bikes
--              /resale-exchange-shop/used-bike-stock/used-bike-pricing
--
-- Everything is found by its route key, never by its old name. The
-- wing "Resale & Exchange Shop" (Settings > Wings) is NOT touched.
-- A name that is already the new one is left; a new page is added
-- once. Purchase - Used Bikes is not built yet : it opens a page
-- that says so. Pricing & Costing - Used Bikes shows the bikes of
-- Inventory - Used Bikes with their costs and price (the same
-- records : a bike is on both pages). Safe to run more than once.
--
-- Hand-written module : NEVER run Module / Menu / Submenu / Code Sync.
--
-- Run the whole script (F5) together with the new program (the
-- Configuration page of the module finds the module by its name).
--
-- AFTER : Security & Permission > Activity Assignment : tick View on
-- Purchase - Used Bikes and Pricing & Costing - Used Bikes for the
-- roles that may see them, then log in again.
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module   record;
    v_menu     record;
    v_seq      int;
    v_code     text;
    r          record;
    n          int;
BEGIN
    -- ---------- the module ----------
    SELECT "Id", "SequenceNo", "RouteKey", "Name" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'resale-exchange-shop' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key resale-exchange-shop not found - nothing changed.';
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationModules"
               WHERE  lower(trim("Name")) = lower('Resale & Exchange')
               AND    "Id" <> v_module."Id" AND "IsDeleted" = false) THEN
        RAISE EXCEPTION 'Another module is already named "Resale & Exchange" - nothing changed.';
    END IF;

    UPDATE "NavigationModules"
    SET    "Name" = 'Resale & Exchange'
    WHERE  "Id" = v_module."Id" AND "Name" <> 'Resale & Exchange';

    GET DIAGNOSTICS n = ROW_COUNT;
    RAISE NOTICE 'Module "%" -> Resale & Exchange : % changed.', v_module."Name", n;

    -- ---------- the menus ----------
    FOR r IN
        SELECT * FROM (VALUES
            ('resale',          'Sales & Purchase Operation'),
            ('used-bike-stock', 'Inventory & Pricing')
        ) AS x (route_key, name)
    LOOP
        UPDATE "NavigationMenus"
        SET    "Name" = r.name
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower(trim("RouteKey")) = r.route_key
        AND    "IsDeleted" = false
        AND    "Name" <> r.name;

        GET DIAGNOSTICS n = ROW_COUNT;
        RAISE NOTICE 'Menu % -> % : % changed.', r.route_key, r.name, n;
    END LOOP;

    -- ---------- the pages ----------
    FOR r IN
        SELECT * FROM (VALUES
            ('resale',          'used-bike-sales', 'Sales - Used Bikes'),
            ('used-bike-stock', 'used-bikes',      'Inventory - Used Bikes')
        ) AS x (menu_key, route_key, name)
    LOOP
        -- Submenu names must be unique across the system
        IF EXISTS (SELECT 1
                   FROM   "NavigationSubmenus" s
                   JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
                   WHERE  lower(trim(s."Name")) = lower(r.name)
                   AND    s."IsDeleted" = false
                   AND    NOT (m."NavigationModuleId" = v_module."Id"
                               AND lower(trim(m."RouteKey")) = r.menu_key
                               AND lower(trim(s."RouteKey")) = r.route_key)) THEN
            RAISE EXCEPTION 'A page named "%" already exists elsewhere - nothing changed.', r.name;
        END IF;

        UPDATE "NavigationSubmenus" s
        SET    "Name" = r.name
        FROM   "NavigationMenus" m
        WHERE  m."Id" = s."NavigationMenuId"
        AND    m."NavigationModuleId" = v_module."Id"
        AND    lower(trim(m."RouteKey")) = r.menu_key
        AND    lower(trim(s."RouteKey")) = r.route_key
        AND    m."IsDeleted" = false
        AND    s."IsDeleted" = false
        AND    s."Name" <> r.name;

        GET DIAGNOSTICS n = ROW_COUNT;
        RAISE NOTICE 'Page % -> % : % changed.', r.route_key, r.name, n;
    END LOOP;

    -- ---------- the new pages ----------
    FOR r IN
        SELECT * FROM (VALUES
            ('resale',          'used-bike-purchases', 'Purchase - Used Bikes',          'fa-solid fa-cart-flatbed',
                'Not built yet (owner 2026-11-28 : the menu entry first).'),
            ('used-bike-stock', 'used-bike-pricing',   'Pricing & Costing - Used Bikes', 'fa-solid fa-tags',
                'Make-ready costs and the resale price of the used bikes in stock.')
        ) AS x (menu_key, route_key, name, icon, remarks)
    LOOP
        SELECT "Id", "SequenceNo", "RouteKey" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower(trim("RouteKey")) = r.menu_key
        AND    "IsDeleted" = false
        ORDER  BY "Id" LIMIT 1;

        IF v_menu."Id" IS NULL THEN
            RAISE EXCEPTION 'Menu with route key % not found : run ResaleExchangeShop_Navigation.sql first - nothing changed.', r.menu_key;
        END IF;

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  "NavigationMenuId" = v_menu."Id"
                   AND    lower(trim("RouteKey")) = r.route_key
                   AND    "IsDeleted" = false) THEN
            RAISE NOTICE 'Page % exists, skipped.', r.name;
            CONTINUE;
        END IF;

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower(trim("Name")) = lower(r.name)
                   AND    "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A page named "%" already exists elsewhere - nothing changed.', r.name;
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        v_code :=
            'SUB-' || lpad(v_module."SequenceNo"::text, 3, '0')
                   || '-' || lpad(v_menu."SequenceNo"::text, 3, '0')
                   || '-' || lpad(v_seq::text, 3, '0');

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_menu."Id", v_seq, v_code, r.name, r.icon,
             r.route_key,
             '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/' || r.route_key,
             2, r.remarks,
             true, false, 1, now());

        RAISE NOTICE 'Page created : % %', v_code, r.name;
    END LOOP;
END
$$;

COMMIT;

-- Check : the module, its menus and pages
SELECT d."Name" AS "Module", m."Name" AS "Menu", s."Code" AS "Page Code", s."Name" AS "Page", s."Route"
FROM   "NavigationModules" d
JOIN   "NavigationMenus" m ON m."NavigationModuleId" = d."Id" AND m."IsDeleted" = false
LEFT   JOIN "NavigationSubmenus" s ON s."NavigationMenuId" = m."Id" AND s."IsDeleted" = false
WHERE  lower(d."RouteKey") = 'resale-exchange-shop'
ORDER  BY m."DisplayOrder", s."DisplayOrder", s."Id";
