ROLLBACK;

-- =====================================================================
-- UsedBikesOnHand_Navigation.sql   (2026-11-27)
-- ---------------------------------------------------------------------
-- Inventory Management > Inventory Status > Used Bikes On Hand
--   /inventory-management/inventory-status/used-bikes-on-hand
--
-- A view-only list of the registered bikes taken back from In-House
-- EMI customers (table UsedBikes, UsedBikes_Engine.sql). The sidebar
-- shows it ONLY while the Resale & Exchange Shop module is switched off
-- for the company in the Console (owner 2026-11-27); with the module on
-- the same bikes are worked on in that module, and this page is hidden.
--
-- Core : run it on every company, with or without the Resale & Exchange
-- Shop module. It does not need that module.
--
-- Hand-written page : NEVER run Menu / Submenu / Code Sync for it.
-- One transaction. Run the whole script (F5). Safe to run again.
-- ASCII only.
--
-- AFTER : Security & Permission > Activity Assignment : tick View on
-- Used Bikes On Hand for the roles, then log in again.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module  record;
    v_menu    record;
    v_seq     int;
    v_code    text;
BEGIN
    SELECT "Id", "SequenceNo", "RouteKey" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower("RouteKey") = 'inventory-management'
    AND    "IsDeleted" = false;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key inventory-management not found - nothing changed.';
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'inventory-status'
    AND    "IsDeleted" = false;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Inventory Status (route key inventory-status) not found - nothing changed.';
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  "NavigationMenuId" = v_menu."Id"
               AND    lower("RouteKey") = 'used-bikes-on-hand'
               AND    "IsDeleted" = false) THEN
        RAISE NOTICE 'Used Bikes On Hand exists, skipped.';
        RETURN;
    END IF;

    -- Submenu names must be unique across the system (Code Sync)
    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  lower("Name") = lower('Used Bikes On Hand')
               AND    "IsDeleted" = false) THEN
        RAISE EXCEPTION 'A submenu named "Used Bikes On Hand" already exists elsewhere - nothing changed.';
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
        (v_menu."Id", v_seq, v_code, 'Used Bikes On Hand', 'fa-solid fa-motorcycle',
         'used-bikes-on-hand',
         '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/used-bikes-on-hand',
         v_seq,
         'View only : registered bikes taken back from In-House EMI customers. Shown only while Resale & Exchange Shop is off.',
         true, false, 1, now());

    RAISE NOTICE 'Submenu created : % Used Bikes On Hand', v_code;
END
$$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT s."Code" AS "Submenu", s."Name" AS "Page", s."Route", s."IsActive"
FROM   "NavigationSubmenus" s
WHERE  lower(s."RouteKey") = 'used-bikes-on-hand'
AND    s."IsDeleted" = false;
