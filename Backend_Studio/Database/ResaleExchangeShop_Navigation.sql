ROLLBACK;

-- =====================================================================
-- ResaleExchangeShop_Navigation.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- Menus and pages of the Resale & Exchange Shop module (owner
-- 2026-11-26 : used bikes are a module of their own, so it can be
-- given to a client on its own), made the same way the Navigation page
-- does :
--   Code   MNU-<module seq>-<menu seq> / SUB-<module>-<menu>-<sub>
--   Route  /<module route key>/<menu route key>/<submenu route key>
--
-- BEFORE : create the module on the Navigation page
--   Name : Resale & Exchange Shop     Route key : resale-exchange-shop
-- (the script finds it by that route key; it never creates a module).
--
--   Used Bike Stock            /resale-exchange-shop/used-bike-stock
--     1  Used Bikes                  (UsedBikes_Engine.sql)
--   Resale                     /resale-exchange-shop/resale
--     1  Used Bike Sales             (UsedBikeSales_Engine.sql;
--                                     page action Post)
--
-- The Used Bikes page was first put under Inventory Management >
-- Inventory Status : if that submenu exists it is removed here (its
-- role ticks go with it).
--
-- Hand-written module : NEVER run Module / Menu / Submenu / Code Sync
-- for it. Rows that already exist (same route key) are skipped.
--
-- One transaction. Run the whole script (F5). Safe to run again.
-- ASCII only.
--
-- AFTER : Security & Permission > Activity Assignment : tick the
-- pages (View, Add, Update, Delete, Post) for the roles, then log in
-- again. A page shows in the sidebar only for a role that has View.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module    record;
    v_menu      record;
    v_menu_id   bigint;
    v_seq       int;
    v_code      text;
    v_old       record;
    m           record;
    s           record;
BEGIN
    -- ---------- Module (created on the Navigation page) ----------
    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower("RouteKey") = 'resale-exchange-shop'
    AND    "IsDeleted" = false;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key resale-exchange-shop not found : create "Resale & Exchange Shop" on the Navigation page first - nothing changed.';
    END IF;

    RAISE NOTICE 'Module % % (route key %)', v_module."Code", v_module."Name", v_module."RouteKey";

    -- ---------- The first place of Used Bikes : removed ----------
    FOR v_old IN
        SELECT s2."Id", s2."Code"
        FROM   "NavigationSubmenus" s2
        JOIN   "NavigationMenus" m2 ON m2."Id" = s2."NavigationMenuId"
        WHERE  lower(s2."RouteKey") = 'used-bikes'
        AND    lower(m2."RouteKey") = 'inventory-status'
        AND    s2."IsDeleted" = false
    LOOP
        DELETE FROM "MasterActivityPages" WHERE "NavigationSubmenuCode" = v_old."Code";

        UPDATE "NavigationSubmenus"
        SET    "IsDeleted" = true,
               "IsActive"  = false
        WHERE  "Id" = v_old."Id";

        RAISE NOTICE 'Used Bikes removed from Inventory Status (%).', v_old."Code";
    END LOOP;

    -- ---------- Menus ----------
    FOR m IN
        SELECT * FROM (VALUES
            (1, 'Used Bike Stock', 'fa-solid fa-warehouse',  'used-bike-stock'),
            (2, 'Resale',          'fa-solid fa-handshake',  'resale')
        ) AS x (ord, name, icon, route_key)
        ORDER BY ord
    LOOP
        v_menu_id := NULL;

        SELECT "Id" INTO v_menu_id
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower("RouteKey") = m.route_key
        AND    "IsDeleted" = false;

        IF v_menu_id IS NULL THEN
            SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
            FROM   "NavigationMenus"
            WHERE  "NavigationModuleId" = v_module."Id";

            INSERT INTO "NavigationMenus"
                ("NavigationModuleId", "SequenceNo", "Code", "Name", "Icon",
                 "RouteKey", "Route", "DisplayOrder", "Remarks",
                 "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES
                (v_module."Id", v_seq,
                 'MNU-' || lpad(v_module."SequenceNo"::text, 3, '0') || '-' || lpad(v_seq::text, 3, '0'),
                 m.name, m.icon,
                 m.route_key, '/' || v_module."RouteKey" || '/' || m.route_key,
                 m.ord, NULL,
                 true, false, 1, now());

            RAISE NOTICE 'Menu created : %', m.name;
        ELSE
            RAISE NOTICE 'Menu exists, skipped : %', m.name;
        END IF;
    END LOOP;

    -- ---------- Submenus ----------
    FOR s IN
        SELECT * FROM (VALUES
            (1, 'used-bike-stock', 1, 'Used Bikes',      'fa-solid fa-motorcycle',     'used-bikes',
                'Registered bikes taken back from In-House EMI customers : take-back value, make-ready cost, resale price.'),
            (2, 'resale',          1, 'Used Bike Sales', 'fa-solid fa-file-invoice',   'used-bike-sales',
                'Sale of a used bike at its own price : cash / bank now, the rest as the customer''s due.')
        ) AS x (menu_ord, menu_key, ord, name, icon, route_key, remarks)
        ORDER BY menu_ord, ord
    LOOP
        SELECT "Id", "SequenceNo", "RouteKey" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower("RouteKey") = s.menu_key
        AND    "IsDeleted" = false;

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  "NavigationMenuId" = v_menu."Id"
                   AND    lower("RouteKey") = s.route_key
                   AND    "IsDeleted" = false) THEN
            RAISE NOTICE 'Submenu exists, skipped : %', s.name;
            CONTINUE;
        END IF;

        -- Submenu names must be unique across the system (Code Sync)
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower("Name") = lower(s.name)
                   AND    "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A submenu named "%" already exists elsewhere - nothing changed.', s.name;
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
            (v_menu."Id", v_seq, v_code, s.name, s.icon,
             s.route_key,
             '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/' || s.route_key,
             s.ord, s.remarks,
             true, false, 1, now());

        RAISE NOTICE 'Submenu created : % %', v_code, s.name;
    END LOOP;
END
$$;

-- ---------- Page action Post on Used Bike Sales ----------

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON  s."IsDeleted" = false
       AND s."Route" ILIKE '/resale-exchange-shop/%/used-bike-sales'
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    a."Name" IN ('Post')
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT m."Code" AS "Menu", m."Name" AS "Menu Name", s."Code" AS "Submenu", s."Name" AS "Page", s."Route"
FROM   "NavigationModules" d
JOIN   "NavigationMenus" m ON m."NavigationModuleId" = d."Id" AND m."IsDeleted" = false
LEFT   JOIN "NavigationSubmenus" s ON s."NavigationMenuId" = m."Id" AND s."IsDeleted" = false
WHERE  lower(d."RouteKey") = 'resale-exchange-shop'
AND    d."IsDeleted" = false
ORDER  BY m."SequenceNo", s."SequenceNo";
