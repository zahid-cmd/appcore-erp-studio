ROLLBACK;

-- =====================================================================
-- Service Operations > Service Reports : the Service Campaign report
-- (2026-12-12; owner 2026-12-11)
--
--   Service Reports                   /service-operations/service-reports
--     7  Campaign Report       (one page, two tabs : Summary / Details)
--
-- Owner 2026-12-12 : ONE submenu with two tabs. A database that got
-- the two submenus of the first version (Campaign Summary, Campaign
-- Details) is put right : Campaign Summary becomes Campaign Report
-- (same code, so the role ticks stay) and Campaign Details is removed
-- (soft delete).
--
-- The menu Service Reports is found by its route key; it is never
-- created here (run ServiceOperations_Reports_Navigation.sql first).
-- Safe to run again. Submenu names must be unique system-wide (Code
-- Sync) : the script refuses a duplicate. Run the whole script (F5).
--
-- The page is read-only and hand-written : NEVER run Code Sync
-- (Submenu Sync) for it.
--
-- AFTER : tick the page for the roles in Security & Permission >
-- Activity Assignment, then log in again. ASCII only.
-- =====================================================================

DO $$
DECLARE
    v_module    record;
    v_menu      record;
    v_old       record;
    v_seq       int;
    v_route     text;
BEGIN
    SELECT "Id", "SequenceNo", "RouteKey" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower("RouteKey") = 'service-operations'
    AND    "IsDeleted" = false;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key service-operations not found.';
    END IF;

    SELECT "Id", "SequenceNo", "RouteKey" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower("RouteKey") = 'service-reports'
    AND    "IsDeleted" = false;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Service Reports not found : run ServiceOperations_Reports_Navigation.sql first.';
    END IF;

    v_route := '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/campaign-report';

    -- The second submenu of the first version goes
    UPDATE "NavigationSubmenus"
    SET    "IsDeleted" = true, "IsActive" = false
    WHERE  "NavigationMenuId" = v_menu."Id"
    AND    lower("RouteKey") = 'campaign-details'
    AND    "IsDeleted" = false;

    IF FOUND THEN
        RAISE NOTICE 'Submenu removed : Campaign Details';
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  "NavigationMenuId" = v_menu."Id"
               AND    lower("RouteKey") = 'campaign-report'
               AND    "IsDeleted" = false) THEN
        RAISE NOTICE 'Submenu exists, skipped : Campaign Report';
        RETURN;
    END IF;

    -- Submenu names must be unique across the system (Code Sync)
    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  lower("Name") = lower('Campaign Report')
               AND    "IsDeleted" = false) THEN
        RAISE EXCEPTION 'A submenu named "Campaign Report" already exists elsewhere : names must be unique (Code Sync).';
    END IF;

    -- The first submenu of the first version becomes the page
    SELECT "Id" INTO v_old
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id"
    AND    lower("RouteKey") = 'campaign-summary'
    AND    "IsDeleted" = false;

    IF v_old."Id" IS NOT NULL THEN
        UPDATE "NavigationSubmenus"
        SET    "Name"     = 'Campaign Report',
               "RouteKey" = 'campaign-report',
               "Route"    = v_route,
               "Icon"     = 'fa-solid fa-bullhorn',
               "DisplayOrder" = 7
        WHERE  "Id" = v_old."Id";

        RAISE NOTICE 'Submenu renamed : Campaign Summary -> Campaign Report';
        RETURN;
    END IF;

    SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id";

    INSERT INTO "NavigationSubmenus"
        ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon",
         "RouteKey", "Route", "DisplayOrder", "Remarks",
         "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
    VALUES
        (v_menu."Id", v_seq,
         'SUB-' || lpad(v_module."SequenceNo"::text, 3, '0')
                || '-' || lpad(v_menu."SequenceNo"::text, 3, '0')
                || '-' || lpad(v_seq::text, 3, '0'),
         'Campaign Report', 'fa-solid fa-bullhorn',
         'campaign-report',
         v_route,
         7, NULL,
         true, false, 1, now());

    RAISE NOTICE 'Submenu created : Campaign Report';
END
$$;


-- ---------------------------------------------------------------------
-- Check (run on its own)
-- ---------------------------------------------------------------------

SELECT s."Code" AS "Submenu Code", s."Name" AS "Submenu",
       s."Icon", s."Route", s."DisplayOrder"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId" AND lower(m."RouteKey") = 'service-reports' AND m."IsDeleted" = false
JOIN   "NavigationModules" d ON d."Id" = m."NavigationModuleId" AND lower(d."RouteKey") = 'service-operations'
WHERE  s."IsDeleted" = false
ORDER  BY s."DisplayOrder";
