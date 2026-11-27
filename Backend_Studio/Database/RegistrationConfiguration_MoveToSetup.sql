ROLLBACK;

-- =====================================================================
-- RegistrationConfiguration_MoveToSetup.sql   (2026-11-23)
-- ---------------------------------------------------------------------
-- Owner 2026-11-23 : "we will have only one Registration
-- Configuration", under Registration Setup.
--
-- Before :
--   Registration Setup   > Registration Configuration  (switches only)
--   Registration Control > Registration Configuration  (types, fees,
--                          costs, stage timings + the new tab
--                          System Configuration = the switches)
-- After :
--   Registration Setup   > Registration Configuration  (the page with
--                          the tabs; its last tab shows the switches)
--   Registration Control > (Registration Dashboard only)
--
-- What the script does (one transaction) :
--   1. the switches-only page of Registration Setup is removed
--      (soft delete : the row stays, so ModuleConfiguration_
--      Navigation.sql never makes it again);
--   2. the page of Registration Control is MOVED to Registration
--      Setup : same row, same code, so every role keeps the
--      permissions it has on it. Only its menu and its route change :
--        /registration-management/registration-setup/registration-configuration
--   3. the roles' and users' permissions on that page (Activity
--      Assignment, Special Assignment) keep the page but remember
--      its MENU too : they are pointed at Registration Setup. Without
--      this the page, and the menu, do not show in the side menu.
--      (Added after the first run : run the script again.)
--
-- Needs the new UI (the route above). Run it together with the new
-- code, never on a client database that still runs the old code.
-- Safe to run more than once. ASCII only. Run the whole script (F5),
-- read the Messages tab, then log in again.
--
-- Note : the moved page keeps its code (SUB-...-002 of Registration
-- Control). If a page is ever added to Registration Control by a
-- script that numbers by "next sequence", tell Claude first.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_module   bigint;
    v_setup    bigint;
    v_control  bigint;
    v_page     bigint;
    v_order    int;
    v_seq      int;
BEGIN
    SELECT "Id" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'registration-management' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module IS NULL THEN
        RAISE NOTICE 'Module registration-management is not in this database : nothing done.';
        RETURN;
    END IF;

    SELECT "Id" INTO v_setup
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module
    AND    lower(trim("RouteKey")) = 'registration-setup' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    SELECT "Id" INTO v_control
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module
    AND    lower(trim("RouteKey")) = 'registration-control' AND "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_setup IS NULL THEN
        RAISE EXCEPTION 'Menu Registration Setup was not found : run ModuleConfiguration_Navigation.sql first. Nothing changed.';
    END IF;

    -- Already moved ?
    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE "NavigationMenuId" = v_setup
               AND   lower(trim("RouteKey")) = 'registration-configuration'
               AND   "IsDeleted" = false) THEN
        RAISE NOTICE 'Registration Configuration is under Registration Setup already.';
    ELSE
        SELECT "Id" INTO v_page
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_control
        AND    lower(trim("RouteKey")) = 'registration-configuration'
        AND    "IsDeleted" = false
        ORDER  BY "Id" LIMIT 1;

        IF v_page IS NULL THEN
            RAISE EXCEPTION 'Registration Configuration was not found under Registration Control. Nothing changed.';
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1, COALESCE(MAX("DisplayOrder"), 0) + 1
        INTO   v_seq, v_order
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_setup;

        UPDATE "NavigationSubmenus"
        SET    "NavigationMenuId" = v_setup,
               "SequenceNo"       = v_seq,
               "DisplayOrder"     = v_order,
               "Route"            = '/registration-management/registration-setup/registration-configuration'
        WHERE  "Id" = v_page;

        RAISE NOTICE 'Registration Configuration moved to Registration Setup.';
    END IF;

    -- 3. The permissions on the page : its menu is Registration
    --    Setup now (roles, then users' special assignments)
    SELECT "Id" INTO v_page
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_setup
    AND    lower(trim("RouteKey")) = 'registration-configuration'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    UPDATE "ActivityAssignmentDetails"
    SET    "MenuId" = v_setup
    WHERE  "SubMenuId" = v_page
    AND    "MenuId" <> v_setup;

    GET DIAGNOSTICS v_seq = ROW_COUNT;

    RAISE NOTICE 'Activity Assignment rows pointed at Registration Setup : %', v_seq;

    UPDATE "SpecialAssignmentDetails"
    SET    "MenuId" = v_setup
    WHERE  "SubMenuId" = v_page
    AND    "MenuId" <> v_setup;

    GET DIAGNOSTICS v_seq = ROW_COUNT;

    RAISE NOTICE 'Special Assignment rows pointed at Registration Setup : %', v_seq;

    -- The switches-only page of Registration Setup : removed
    UPDATE "NavigationSubmenus"
    SET    "IsDeleted" = true,
           "IsActive"  = false
    WHERE  "NavigationMenuId" = v_setup
    AND    lower(trim("RouteKey")) = 'configuration'
    AND    "IsDeleted" = false;

    IF FOUND THEN
        RAISE NOTICE 'The switches-only page of Registration Setup was removed (its switches are the System Configuration tab now).';
    END IF;
END
$$;

COMMIT;

-- Check : the pages of the two menus. Registration Setup must show
-- ONE page "Registration Configuration" (route .../registration-setup/
-- registration-configuration); Registration Control only its dashboard.
SELECT n."Name"  AS "Menu",
       s."Code"  AS "Page Code",
       s."Name"  AS "Page",
       s."Route",
       s."DisplayOrder"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus"   n ON n."Id" = s."NavigationMenuId"
JOIN   "NavigationModules" m ON m."Id" = n."NavigationModuleId"
WHERE  lower(trim(m."RouteKey")) = 'registration-management'
AND    lower(trim(n."RouteKey")) IN ('registration-setup', 'registration-control')
AND    s."IsDeleted" = false
ORDER  BY n."DisplayOrder", s."DisplayOrder";

-- Check : the roles that have the page (each row must show the menu
-- Registration Setup). No row : no role has it yet - tick it on
-- Security & Permission > Activity Assignment.
SELECT d."ActivityAssignmentId", n."Name" AS "Menu", s."Name" AS "Page"
FROM   "ActivityAssignmentDetails" d
JOIN   "NavigationSubmenus" s ON s."Id" = d."SubMenuId"
JOIN   "NavigationMenus"    n ON n."Id" = d."MenuId"
WHERE  lower(trim(s."RouteKey")) = 'registration-configuration'
AND    s."IsDeleted" = false;
