ROLLBACK;

-- =====================================================================
-- General Service Follow-up (owner 2026-12-05)
--
-- A General Service can be taken any time, for any bike : it never
-- follows a schedule. After the scheduled services of a sold bike end,
-- the customer is followed up for a general service, up to the
-- brand's follow-up years from the sale date.
--
-- 1. Service Policy : three settings per brand
--      GeneralServiceInterval   0 = no general service follow-up
--      GeneralServiceUnit       Days / Months
--      FollowUpYears            total years, from the sale date
--
-- 2. Service Operations > Workshop Management : the submenu
--      General Service Follow-up   (a list only, no table)
--
-- Safe to run again (nothing changes the second time). Run the whole
-- script (F5), then Build & Restart API.
--
-- The page is hand-written : NEVER run Code Sync (Submenu Sync) for
-- it.
--
-- AFTER : tick the page (View) for the roles in Security & Permission >
-- Activity Assignment. Log in again to see the menu.
-- =====================================================================

ALTER TABLE public."ServicePolicies"
    ADD COLUMN IF NOT EXISTS "GeneralServiceInterval" integer NOT NULL DEFAULT 0;

ALTER TABLE public."ServicePolicies"
    ADD COLUMN IF NOT EXISTS "GeneralServiceUnit" character varying(10) NOT NULL DEFAULT 'Months';

ALTER TABLE public."ServicePolicies"
    ADD COLUMN IF NOT EXISTS "FollowUpYears" integer NOT NULL DEFAULT 0;


DO $$
DECLARE
    v_module    record;
    v_menu      record;
    v_seq       int;
    v_name      text := 'General Service Follow-up';
    v_key       text := 'general-service-follow-ups';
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
    AND    lower("RouteKey") = 'workshop-management'
    AND    "IsDeleted" = false;

    IF v_menu."Id" IS NULL THEN
        RAISE EXCEPTION 'Menu Workshop Management (route key workshop-management) not found.';
    END IF;

    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  "NavigationMenuId" = v_menu."Id"
               AND    lower("RouteKey") = v_key
               AND    "IsDeleted" = false) THEN
        RAISE NOTICE 'Submenu exists, skipped : %', v_name;
        RETURN;
    END IF;

    -- Submenu names must be unique across the system (Code Sync)
    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE  lower("Name") = lower(v_name)
               AND    "IsDeleted" = false) THEN
        RAISE EXCEPTION 'A submenu named "%" already exists elsewhere : names must be unique (Code Sync).', v_name;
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
         v_name, 'fa-solid fa-phone-volume',
         v_key,
         '/' || v_module."RouteKey" || '/' || v_menu."RouteKey" || '/' || v_key,
         (SELECT COALESCE(MAX("DisplayOrder"), 0) + 1 FROM "NavigationSubmenus" WHERE "NavigationMenuId" = v_menu."Id" AND "IsDeleted" = false),
         NULL,
         true, false, 1, now());

    RAISE NOTICE 'Submenu created : %', v_name;
END
$$;


-- ---------------------------------------------------------------------
-- Check (run on its own)
-- ---------------------------------------------------------------------

SELECT s."Code" AS "Submenu Code", s."Name" AS "Submenu",
       s."Icon", s."Route", s."DisplayOrder"
FROM   "NavigationSubmenus" s
JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId" AND lower(m."RouteKey") = 'workshop-management' AND m."IsDeleted" = false
JOIN   "NavigationModules" d ON d."Id" = m."NavigationModuleId" AND lower(d."RouteKey") = 'service-operations'
WHERE  s."IsDeleted" = false
ORDER  BY s."DisplayOrder";
