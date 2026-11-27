ROLLBACK;

-- =====================================================================
-- RegistrationProcessing_MoveToControl.sql   (2026-11-23)
-- ---------------------------------------------------------------------
-- Owner 2026-11-23 : "totally delete delivery acknowledgement. move
-- all under registration processing to registration control except
-- document portal. move document portal to registration setup."
-- Then : "move customer file configuration to registration setup."
-- (added the same day : run the script again.)
--
-- Before :
--   Registration Processing > Registration Fees, Registration
--                             Profiles, Registration Payments,
--                             Delivery Acknowledgements, Documents
--                             Portal
-- After :
--   Registration Control    > (what it has) + Registration Fees,
--                             Registration Profiles, Registration
--                             Payments
--   Registration Setup      > Registration Configuration, Documents
--                             Portal, Customer File Configuration
--                             (it was under Customer File)
--   Delivery Acknowledgements : the page is removed (the delivery
--                             itself stays : the Deliver button of
--                             Registration Profiles)
--   Registration Processing : the menu is removed (it is empty)
--
-- What the script does (one transaction) :
--   1. the pages are MOVED : same row, same code, so every role
--      keeps the permissions it has on them. Only the menu and the
--      route change;
--   2. the roles' and users' permissions on those pages (Activity
--      Assignment, Special Assignment) are pointed at the new menu.
--      Without this the page does not show in the side menu;
--   3. the page Delivery Acknowledgements is removed (soft delete);
--   4. the menu Registration Processing is removed (soft delete),
--      only when no page is left under it.
--
-- Needs the new UI and API. Run it together with the new code,
-- never on a client database that still runs the old code.
-- Do NOT run the older registration navigation scripts after it
-- (RegistrationManagement_Navigation.sql, DocumentsPortal_Engine.sql
-- ...) without asking Claude first.
-- Safe to run more than once. ASCII only. Run the whole script (F5),
-- read the Messages tab, then log in again.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module      bigint;
    v_control     bigint;
    v_setup       bigint;
    v_processing  bigint;
    v_target      bigint;
    v_base        text;
    v_page        bigint;
    v_seq         int;
    v_order       int;
    v_n           bigint;
    v             record;
BEGIN
    SELECT "Id" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'registration-management' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module IS NULL THEN
        RAISE NOTICE 'Module registration-management is not in this database : nothing done.';
        RETURN;
    END IF;

    SELECT "Id" INTO v_control
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module
    AND    lower(trim("RouteKey")) = 'registration-control' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    SELECT "Id" INTO v_setup
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module
    AND    lower(trim("RouteKey")) = 'registration-setup' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    -- (may be removed already by an earlier run)
    SELECT "Id" INTO v_processing
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module
    AND    lower(trim("RouteKey")) = 'registration-processing'
    ORDER  BY "IsDeleted", "Id" LIMIT 1;

    IF v_control IS NULL THEN
        RAISE EXCEPTION 'Menu Registration Control was not found. Nothing changed.';
    END IF;

    IF v_setup IS NULL THEN
        RAISE EXCEPTION 'Menu Registration Setup was not found : run RegistrationConfiguration_MoveToSetup.sql first. Nothing changed.';
    END IF;

    -- 1 + 2. The pages, in the order they are to show
    FOR v IN
        SELECT * FROM (VALUES
            (1, 'registration-fees',     'control'),
            (2, 'registration-profiles', 'control'),
            (3, 'registration-payments', 'control'),
            (4, 'documents-portal',      'setup'),
            (5, 'customer-file-configuration', 'setup')
        ) AS t (ord, route_key, menu)
        ORDER BY ord
    LOOP
        IF v.menu = 'control' THEN
            v_target := v_control;
            v_base   := '/registration-management/registration-control/';
        ELSE
            v_target := v_setup;
            v_base   := '/registration-management/registration-setup/';
        END IF;

        v_page := NULL;

        SELECT s."Id" INTO v_page
        FROM   "NavigationSubmenus" s
        JOIN   "NavigationMenus"    n ON n."Id" = s."NavigationMenuId"
        WHERE  n."NavigationModuleId" = v_module
        AND    lower(trim(s."RouteKey")) = v.route_key
        AND    s."IsDeleted" = false
        ORDER  BY (s."NavigationMenuId" = v_target) DESC, s."Id"
        LIMIT  1;

        IF v_page IS NULL THEN
            RAISE NOTICE 'Page % was not found : skipped.', v.route_key;
            CONTINUE;
        END IF;

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE "Id" = v_page AND "NavigationMenuId" = v_target) THEN
            RAISE NOTICE 'Page % is under its new menu already.', v.route_key;
        ELSE
            SELECT COALESCE(MAX("SequenceNo"), 0) + 1, COALESCE(MAX("DisplayOrder"), 0) + 1
            INTO   v_seq, v_order
            FROM   "NavigationSubmenus"
            WHERE  "NavigationMenuId" = v_target;

            UPDATE "NavigationSubmenus"
            SET    "NavigationMenuId" = v_target,
                   "SequenceNo"       = v_seq,
                   "DisplayOrder"     = v_order,
                   "Route"            = v_base || v.route_key
            WHERE  "Id" = v_page;

            RAISE NOTICE 'Page % moved (route %).', v.route_key, v_base || v.route_key;
        END IF;

        UPDATE "ActivityAssignmentDetails"
        SET    "MenuId" = v_target
        WHERE  "SubMenuId" = v_page
        AND    "MenuId" IS DISTINCT FROM v_target;

        GET DIAGNOSTICS v_n = ROW_COUNT;

        RAISE NOTICE '   Activity Assignment rows pointed at the new menu : %', v_n;

        UPDATE "SpecialAssignmentDetails"
        SET    "MenuId" = v_target
        WHERE  "SubMenuId" = v_page
        AND    "MenuId" IS DISTINCT FROM v_target;

        GET DIAGNOSTICS v_n = ROW_COUNT;

        RAISE NOTICE '   Special Assignment rows pointed at the new menu : %', v_n;
    END LOOP;

    -- 3. Delivery Acknowledgements : the page is removed
    UPDATE "NavigationSubmenus" s
    SET    "IsDeleted" = true,
           "IsActive"  = false
    FROM   "NavigationMenus" n
    WHERE  n."Id" = s."NavigationMenuId"
    AND    n."NavigationModuleId" = v_module
    AND    lower(trim(s."RouteKey")) = 'delivery-acknowledgements'
    AND    s."IsDeleted" = false;

    GET DIAGNOSTICS v_n = ROW_COUNT;

    RAISE NOTICE 'Delivery Acknowledgements pages removed : %', v_n;

    -- 4. Registration Processing : the menu is removed when empty
    IF v_processing IS NULL THEN
        RAISE NOTICE 'Menu Registration Processing is not in this database.';
    ELSIF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                  WHERE "NavigationMenuId" = v_processing AND "IsDeleted" = false) THEN
        RAISE NOTICE 'Menu Registration Processing still has a page : it was NOT removed (see the check below).';
    ELSE
        UPDATE "NavigationMenus"
        SET    "IsDeleted" = true,
               "IsActive"  = false
        WHERE  "Id" = v_processing
        AND    "IsDeleted" = false;

        IF FOUND THEN
            RAISE NOTICE 'Menu Registration Processing removed.';
        ELSE
            RAISE NOTICE 'Menu Registration Processing was removed already.';
        END IF;
    END IF;
END
$$;

COMMIT;

-- Check : the menus and pages of Registration Management that show.
-- Registration Control must show Registration Fees, Registration
-- Profiles, Registration Payments; Registration Setup must show
-- Registration Configuration, Documents Portal and Customer File
-- Configuration; there must be no
-- Registration Processing and no Delivery Acknowledgements.
SELECT n."Name"  AS "Menu",
       s."Code"  AS "Page Code",
       s."Name"  AS "Page",
       s."Route",
       s."DisplayOrder"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus"   n ON n."Id" = s."NavigationMenuId"
JOIN   "NavigationModules" m ON m."Id" = n."NavigationModuleId"
WHERE  lower(trim(m."RouteKey")) = 'registration-management'
AND    s."IsDeleted" = false
AND    n."IsDeleted" = false
ORDER  BY n."DisplayOrder", s."DisplayOrder";

-- Check : the roles that have the moved pages (the menu of each row
-- must be the page's new menu). No row for a page : no role has it
-- yet - tick it on Security & Permission > Activity Assignment.
SELECT d."ActivityAssignmentId", n."Name" AS "Menu", s."Name" AS "Page"
FROM   "ActivityAssignmentDetails" d
JOIN   "NavigationSubmenus" s ON s."Id" = d."SubMenuId"
JOIN   "NavigationMenus"    n ON n."Id" = d."MenuId"
WHERE  lower(trim(s."RouteKey")) IN ('registration-fees', 'registration-profiles', 'registration-payments', 'documents-portal', 'customer-file-configuration')
AND    s."IsDeleted" = false
ORDER  BY s."Name", d."ActivityAssignmentId";
