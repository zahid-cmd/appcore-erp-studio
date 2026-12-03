ROLLBACK;

/*===============================================================
  EnquirySetup_Merge.sql   (2026-12-03)

  Enquiry Management had two "Enquiry Setup" :

    menu Enquiry Setup      > Enquiry Configuration (the switches)
    menu Enquiry Profiles   > Enquiry Setup (the lists : Source of
                              Enquiry, Enquiry Status, Interest
                              Levels, Follow-up Methods, Suspend
                              Reasons, Time Slots)

  Owner 2026-12-03 : merge them. The lists page moves to the menu
  Enquiry Setup and is named Enquiry Settings :

    menu Enquiry Setup      > Enquiry Configuration
                            > Enquiry Settings

    /enquiry-management/enquiry-setup/enquiry-settings

  The page row is kept (same Id), so the roles and the users that
  have it keep it with the same activities. Its code changes (a
  page code holds its menu), and what points at the code follows.
  No data is moved.

  Hand-written page : never run Menu / Submenu / Code Sync for it.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Then : Build & Restart API, sign in again.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_module    record;
    v_menu      record;
    v_old_menu  record;
    v_sub       record;
    v_seq       int;
    v_ord       int;
    v_code      text;
    v_old_code  text;
    v_route     text;
    t           text;
BEGIN
    ------------------------------------------------------------
    -- 0. The module and the two menus
    ------------------------------------------------------------
    SELECT "Id", "SequenceNo", "RouteKey", "Name", "Code" INTO v_module
    FROM   "NavigationModules"
    WHERE  lower(trim("RouteKey")) = 'enquiry-management'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_module."Id" IS NULL THEN
        RAISE EXCEPTION 'Module with route key enquiry-management not found. Nothing was changed.';
    END IF;

    SELECT "Id", "SequenceNo", "Code", "Name", "RouteKey" INTO v_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower(trim("RouteKey")) = 'enquiry-setup'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Enquiry Setup (route key enquiry-setup) not found : run ModuleConfiguration_Navigation.sql first. Nothing was changed.';
    END IF;

    v_route := '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/enquiry-settings';

    ------------------------------------------------------------
    -- 1. Already moved ?
    ------------------------------------------------------------
    SELECT "Id", "Code" INTO v_sub
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id"
    AND    lower(trim("RouteKey")) = 'enquiry-settings'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_sub."Id" IS NOT NULL THEN
        UPDATE "NavigationSubmenus"
        SET    "Name" = 'Enquiry Settings', "Route" = v_route
        WHERE  "Id" = v_sub."Id";

        RAISE NOTICE 'Page Enquiry Settings already in place (%).', v_sub."Code";

        RETURN;
    END IF;

    ------------------------------------------------------------
    -- 2. The page as it is today, under Enquiry Profiles
    ------------------------------------------------------------
    SELECT "Id", "Code", "Name" INTO v_old_menu
    FROM   "NavigationMenus"
    WHERE  "NavigationModuleId" = v_module."Id"
    AND    lower(trim("RouteKey")) = 'enquiry-profiles'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_old_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Enquiry Profiles (route key enquiry-profiles) not found. Nothing was changed.';
    END IF;

    SELECT "Id", "Code" INTO v_sub
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_old_menu."Id"
    AND    lower(trim("RouteKey")) = 'enquiry-setup'
    AND    "IsDeleted" = false
    ORDER  BY "Id" LIMIT 1;

    IF v_sub."Id" IS NULL THEN
        RAISE EXCEPTION 'Page Enquiry Setup (route key enquiry-setup) not found under the menu Enquiry Profiles. Nothing was changed.';
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  lower("Name") = 'enquiry settings'
               AND    "IsDeleted" = false AND "Id" <> v_sub."Id") THEN
        RAISE EXCEPTION 'Another page is already named "Enquiry Settings". Nothing was changed.';
    END IF;

    v_old_code := v_sub."Code";

    SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id";

    SELECT COALESCE(MAX("DisplayOrder"), 0) + 1 INTO v_ord
    FROM   "NavigationSubmenus"
    WHERE  "NavigationMenuId" = v_menu."Id"
    AND    "IsDeleted" = false;

    v_code := 'SUB-' || substr(v_menu."Code", 5) || '-' || lpad(v_seq::text, 3, '0');

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_code) THEN
        RAISE EXCEPTION 'Page code % is already used. Nothing was changed.', v_code;
    END IF;

    ------------------------------------------------------------
    -- 3. The move : the last page of the menu, after Configuration
    ------------------------------------------------------------
    UPDATE "NavigationSubmenus"
    SET    "NavigationMenuId" = v_menu."Id",
           "SequenceNo"       = v_seq,
           "Code"             = v_code,
           "Name"             = 'Enquiry Settings',
           "RouteKey"         = 'enquiry-settings',
           "Route"            = v_route,
           "DisplayOrder"     = v_ord
    WHERE  "Id" = v_sub."Id";

    ------------------------------------------------------------
    -- 4. What points at the page (same as
    --    NavigationMoveReferences.SubmenuMovedAsync)
    ------------------------------------------------------------
    FOREACH t IN ARRAY ARRAY['INF_SubmenuSynchronization', 'CodeSynchronizations']
    LOOP
        IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
            EXECUTE format(
                'UPDATE public.%I
                 SET    "SubmenuCode" = $1,
                        "MenuId" = $2, "MenuCode" = $3, "MenuName" = $4
                 WHERE  "SubmenuId" = $5', t)
            USING v_code, v_menu."Id", v_menu."Code", v_menu."Name", v_sub."Id";
        END IF;
    END LOOP;

    UPDATE "SystemConfigurations"
    SET    "NavigationSubmenuCode" = v_code,
           "NavigationMenuCode"    = v_menu."Code"
    WHERE  "NavigationSubmenuCode" = v_old_code;

    UPDATE "MasterActivityPages"
    SET    "NavigationSubmenuCode" = v_code
    WHERE  "NavigationSubmenuCode" = v_old_code;

    UPDATE "ActivityAssignmentDetails"
    SET    "MenuId" = v_menu."Id"
    WHERE  "SubMenuId" = v_sub."Id";

    UPDATE "SpecialAssignmentDetails"
    SET    "MenuId" = v_menu."Id"
    WHERE  "SubMenuId" = v_sub."Id";

    RAISE NOTICE 'Page moved : % -> % Enquiry Settings, route %.', v_old_code, v_code, v_route;
END $$;

COMMIT;

-- Check : the pages of Enquiry Setup and Enquiry Profiles, their
-- page actions and the roles that have them
SELECT m."Code" AS "Menu Code", m."Name" AS "Menu",
       s."DisplayOrder" AS "Order",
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
AND    lower(trim(d."RouteKey")) = 'enquiry-management'
AND    lower(trim(m."RouteKey")) IN ('enquiry-setup', 'enquiry-profiles')
ORDER  BY m."DisplayOrder", s."DisplayOrder";
