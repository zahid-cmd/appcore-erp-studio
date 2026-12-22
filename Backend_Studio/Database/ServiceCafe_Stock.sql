ROLLBACK;

-- =====================================================================
-- ServiceCafe_Stock.sql   (2026-12-20)
-- ---------------------------------------------------------------------
-- Service Operations > Service Cafe > Cafe Stock (owner 2026-12-20)
--
-- A read only page : what the service center holds of every stock item
-- of the cafe, with its batches (oldest first). A posted Purchase - Cafe
-- lands here; the Cafe Sale and the day end disposal take from here.
--
-- No new table : the page reads CafeStockBatches.
--
-- 1. The page Cafe Stock under the menu Service Cafe.
--
-- Run ServiceCafe_Purchases.sql first.
-- One transaction. Run the whole script (F5). Safe to run again.
-- ASCII only.
--
-- AFTER : Build & Restart the API, then Security & Permission >
-- Activity Assignment : tick View on Cafe Stock, and log in again.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module record;
    v_menu   record;
    v_seq    int;
    v_code   text;
BEGIN
    IF to_regclass('public."CafeStockBatches"') IS NULL THEN
        RAISE EXCEPTION 'CafeStockBatches not found : run ServiceCafe_Purchases.sql first - nothing changed.';
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower("RouteKey") = 'service-operations'
    AND    "IsDeleted" = false;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key service-operations not found - nothing changed.';
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'service-cafe'
    AND    "IsDeleted" = false;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Service Cafe not found : run ServiceCafe_Engine.sql first - nothing changed.';
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  "NavigationMenuId" = v_menu."Id"
               AND    lower("RouteKey") = 'cafe-stock'
               AND    "IsDeleted" = false) THEN
        RAISE NOTICE 'Page Cafe Stock exists, kept.';
    ELSE
        -- Submenu names must be unique across the system (Code Sync)
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE  lower("Name") = 'cafe stock'
                   AND    "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A submenu named "Cafe Stock" already exists elsewhere - nothing changed.';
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
            (v_menu."Id", v_seq, v_code, 'Cafe Stock', 'fa-solid fa-boxes-stacked',
             'cafe-stock',
             '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/cafe-stock',
             3,
             'Read only : the stock of the cafe in the service center, by item and by batch (oldest first). Hand-written page.',
             true, false, 1, now());

        RAISE NOTICE 'Page created : % Cafe Stock', v_code;
    END IF;
END
$$;

COMMIT;


-- ------------------------------------------------------------
-- Check (run on its own)
-- ------------------------------------------------------------

SELECT s."Code" AS "Page Code", s."Name" AS "Page", s."Route", s."DisplayOrder"
FROM   "NavigationSubmenus" s
WHERE  s."IsDeleted" = false
AND    s."Route" ILIKE '/service-operations/%/cafe-%'
ORDER  BY s."DisplayOrder";
