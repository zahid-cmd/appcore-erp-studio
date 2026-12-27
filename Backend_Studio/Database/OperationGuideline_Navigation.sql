ROLLBACK;

-- =====================================================================
-- OperationGuideline_Navigation.sql                 (owner 2026-12-24)
-- ---------------------------------------------------------------------
-- "Operation Guideline" : one read-only page per operational module,
-- in the module's setup menu, after its Configuration page :
--
--     /<module>/<setup menu>/operation-guideline
--
-- The page shows how each operation of the module is done : steps,
-- buttons, rules, switches and what it posts, in English and Bangla.
-- The text ships with the application (nothing is kept in the
-- database); the route is hand-written : NEVER run Menu / Submenu /
-- Code Sync for it.
--
-- A module is added to the list below when its guideline is written.
-- Rows that already exist are skipped : safe to run again.
-- A module (or its setup menu) that is not in this database is
-- skipped with a notice.
--
-- Run the whole file (F5), then read the Messages tab and the grid.
--
-- AFTER : Security & Permission > Activity Assignment : tick View on
-- the new page for the roles that may read it, then log in again.
-- ASCII only.
-- =====================================================================

DO $$
DECLARE
    r           record;
    v_module    record;
    v_menu      record;
    v_seq       int;
    v_order     int;
    v_sub_code  text;
BEGIN
    FOR r IN
        SELECT *
        FROM (VALUES
            -- module route key,  setup menu route key,  page name
            ('procurement',       'procurement-setup',   'Procurement Operation Guideline'),
            ('sales-operations',  'sales-setup',         'Sales Operation Guideline'),
            ('service-operations','service-setup',       'Service Operation Guideline'),
            ('accessories-operations','accessories-setup','Accessories Operation Guideline'),
            ('resale-exchange-shop','resale-setup',      'Resale & Exchange Operation Guideline'),
            ('registration-management','registration-setup','Registration Operation Guideline'),
            ('membership-management','membership-setup',  'Membership Operation Guideline'),
            ('emi-management','emi-setup','EMI Operation Guideline'),
            ('enquiry-management','enquiry-setup','Enquiry Operation Guideline'),
            ('vat-management','vat-setup','VAT Operation Guideline'),
            ('human-resource-manangement','human-resource-setup','Human Resource Operation Guideline'),
            ('fixed-assets-management','asset-setup','Fixed Assets Operation Guideline'),
            ('inventory-management','store-setup','Inventory Operation Guideline'),
            ('accounts-finance','accounts-setup','Accounts Operation Guideline'),
            ('settings','general-settings','Settings Operation Guideline'),
            ('security-permission','security-setup','Security Operation Guideline')
        ) AS t(module_key, menu_key, page_name)
    LOOP
        -- ---------- the module ----------
        v_module := NULL;

        SELECT "Id", "SequenceNo", "RouteKey", "Name" INTO v_module
        FROM   "NavigationModules"
        WHERE  lower(trim("RouteKey")) = r.module_key AND "IsDeleted" = false
        ORDER  BY "Id" LIMIT 1;

        IF v_module."Id" IS NULL THEN
            RAISE NOTICE 'Module % is not in this database : skipped.', r.module_key;
            CONTINUE;
        END IF;

        -- ---------- its setup menu ----------
        v_menu := NULL;

        SELECT "Id", "SequenceNo", "RouteKey", "Code", "Name" INTO v_menu
        FROM   "NavigationMenus"
        WHERE  "NavigationModuleId" = v_module."Id"
        AND    lower(trim("RouteKey")) = r.menu_key
        AND    "IsDeleted" = false
        ORDER  BY "Id" LIMIT 1;

        IF v_menu."Id" IS NULL THEN
            RAISE NOTICE '% : setup menu % was not found : skipped (run ModuleConfiguration_Navigation.sql first).', v_module."Name", r.menu_key;
            CONTINUE;
        END IF;

        -- ---------- the Operation Guideline page ----------
        v_sub_code := NULL;

        SELECT "Code" INTO v_sub_code
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id"
        AND    lower(trim("RouteKey")) = 'operation-guideline'
        ORDER  BY "Id" LIMIT 1;

        IF v_sub_code IS NOT NULL THEN
            RAISE NOTICE '% : page exists, skipped : % %', v_module."Name", v_sub_code, r.page_name;
            CONTINUE;
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        -- last page of the menu
        SELECT COALESCE(MAX("DisplayOrder"), 0) + 1 INTO v_order
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_menu."Id";

        v_sub_code := 'SUB-' || lpad(v_module."SequenceNo"::text, 3, '0')
                             || '-' || lpad(v_menu."SequenceNo"::text, 3, '0')
                             || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_sub_code) THEN
            RAISE EXCEPTION 'Page code % is already used - nothing changed.', v_sub_code;
        END IF;

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
             "RouteKey", "Route", "DisplayOrder", "Remarks",
             "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_menu."Id", v_seq, v_sub_code, r.page_name, 'fa-solid fa-book-open',
             'operation-guideline',
             '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/operation-guideline',
             v_order, 'Read only : how the operations of this module are done.',
             true, false, 1, now());

        RAISE NOTICE '% : page created : % %', v_module."Name", v_sub_code, r.page_name;
    END LOOP;
END
$$;

-- ---------------------------------------------------------------------
-- Check : one row per module that now has its Operation Guideline
-- ---------------------------------------------------------------------
SELECT m."Name"  AS "Module",
       n."Name"  AS "Menu",
       s."Code"  AS "Page Code",
       s."Name"  AS "Page",
       s."Route"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus"   n ON n."Id" = s."NavigationMenuId"
JOIN   "NavigationModules" m ON m."Id" = n."NavigationModuleId"
WHERE  lower(trim(s."RouteKey")) = 'operation-guideline'
AND    s."IsDeleted" = false
ORDER  BY m."DisplayOrder";
