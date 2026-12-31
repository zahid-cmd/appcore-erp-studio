ROLLBACK;

/*===============================================================
  WarrantyStock_Page.sql                             (2026-12-31)

  Owner 2026-12-31 : Warranty Control > Warranty Stock, after
  Warranty Settlement. Two tabs, by quantity only (no value, no
  journal) :
    Received Parts In Hand   parts of the manufacturer received
                             and not on the bike yet
    Defective Parts          taken off the bikes : in custody, then
                             Return To Manufacturer / Destroy
                             (moved here from Warranty Settlement)

  The script only makes the page : no new table, no new column.
    1. the page Warranty Stock (order 5; Manufacturer Claims 6)
    2. its page actions and permissions = those of Warranty
       Settlement; Approve is linked (Return / Destroy needs it)

  Run WarrantySettlement_Engine.sql and ServiceWarranty_Activities.sql
  BEFORE this script.
  Hand-written page : never run Menu / Submenu / Code Sync.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  AFTER : Build & Restart API; Security & Permission > Role
  Management > Activity Assignment -> check View, Approve and Print on
  Warranty Stock for the roles that may do them; log in again.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_old    record;
    v_new    bigint;
    v_code   text;
    v_seq    int;
    v_route  text;
    v_row    record;
    v_detail bigint;
BEGIN
    -- Warranty Settlement (by its route, never by its name)
    SELECT s."Id", s."Code", s."NavigationMenuId", s."Route",
           m."Code" AS "MenuCode", m."NavigationModuleId"
    INTO   v_old
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
    WHERE  lower(s."Route") = '/warranty-management/warranty-control/warranty-settlement'
    AND    s."IsDeleted" = false
    LIMIT  1;

    IF v_old."Id" IS NULL THEN
        RAISE EXCEPTION 'Page Warranty Settlement not found under Warranty Control : run WarrantySettlement_Engine.sql first. Nothing was changed.';
    END IF;

    v_route := '/warranty-management/warranty-control/warranty-stock';

    SELECT "Id", "Code" INTO v_new, v_code
    FROM   "NavigationSubmenus"
    WHERE  lower(trim("RouteKey")) = 'warranty-stock'
    AND    "NavigationMenuId" = v_old."NavigationMenuId"
    AND    "IsDeleted" = false
    LIMIT  1;

    IF v_new IS NULL THEN
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE lower("Name") = 'warranty stock' AND "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A page named "Warranty Stock" already exists elsewhere. Nothing was changed.';
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_old."NavigationMenuId";

        v_code := 'SUB-' || substr(v_old."MenuCode", 5) || '-' || lpad(v_seq::text, 3, '0');

        IF EXISTS (SELECT 1 FROM "NavigationSubmenus" WHERE "Code" = v_code) THEN
            RAISE EXCEPTION 'Page code % is already used. Nothing was changed.', v_code;
        END IF;

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon", "RouteKey", "Route",
             "DisplayOrder", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_old."NavigationMenuId", v_seq, v_code, 'Warranty Stock', 'fa-solid fa-boxes-stacked',
             'warranty-stock', v_route, 5,
             'Parts of the manufacturer received and not fitted yet, and the defective parts (return / destroy). Hand-written page : never run Submenu / Code Sync.',
             true, false, 1, now())
        RETURNING "Id" INTO v_new;

        RAISE NOTICE 'Page Warranty Stock created (%), route %.', v_code, v_route;
    ELSE
        RAISE NOTICE 'Page Warranty Stock already there (%).', v_code;
    END IF;

    -- Warranty Dashboard 1, Sales Warranty 2, Service Warranty 3,
    -- Warranty Settlement 4, Warranty Stock 5, Manufacturer Claims 6
    UPDATE "NavigationSubmenus" SET "DisplayOrder" = 5 WHERE "Id" = v_new;

    UPDATE "NavigationSubmenus" SET "DisplayOrder" = 6
    WHERE  "NavigationMenuId" = v_old."NavigationMenuId"
    AND    lower(trim("RouteKey")) = 'manufacturer-claims' AND "IsDeleted" = false;

    -- The same page actions as Warranty Settlement (Approve with them)
    INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
    SELECT p."MasterActivityCode", v_code, 1
    FROM   "MasterActivityPages" p
    WHERE  p."NavigationSubmenuCode" = v_old."Code"
    ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

    -- Roles : whoever has Warranty Settlement gets Warranty Stock,
    -- with the same activities
    FOR v_row IN
        SELECT d."ActivityAssignmentDetailId" AS src, d."ActivityAssignmentId" AS owner
        FROM   "ActivityAssignmentDetails" d
        WHERE  d."SubMenuId" = v_old."Id" AND d."IsDeleted" = false AND d."IsActive" = true
    LOOP
        v_detail := NULL;

        SELECT "ActivityAssignmentDetailId" INTO v_detail
        FROM   "ActivityAssignmentDetails"
        WHERE  "ActivityAssignmentId" = v_row.owner AND "SubMenuId" = v_new
        LIMIT  1;

        IF v_detail IS NULL THEN
            INSERT INTO "ActivityAssignmentDetails"
                ("ActivityAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES (v_row.owner, v_old."NavigationModuleId", v_old."NavigationMenuId", v_new, true, false, 1, now())
            RETURNING "ActivityAssignmentDetailId" INTO v_detail;

            INSERT INTO "ActivityAssignmentPermissions"
                ("ActivityAssignmentDetailId", "MasterActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            SELECT v_detail, p."MasterActivityId", true, false, 1, now()
            FROM   "ActivityAssignmentPermissions" p
            WHERE  p."ActivityAssignmentDetailId" = v_row.src
            AND    p."IsDeleted" = false AND p."IsActive" = true
            AND    p."MasterActivityId" IS NOT NULL;
        END IF;
    END LOOP;

    -- Users with a special assignment on Warranty Settlement : the same
    FOR v_row IN
        SELECT d."SpecialAssignmentDetailId" AS src, d."SpecialAssignmentId" AS owner
        FROM   "SpecialAssignmentDetails" d
        WHERE  d."SubMenuId" = v_old."Id" AND d."IsDeleted" = false AND d."IsActive" = true
    LOOP
        v_detail := NULL;

        SELECT "SpecialAssignmentDetailId" INTO v_detail
        FROM   "SpecialAssignmentDetails"
        WHERE  "SpecialAssignmentId" = v_row.owner AND "SubMenuId" = v_new
        LIMIT  1;

        IF v_detail IS NULL THEN
            INSERT INTO "SpecialAssignmentDetails"
                ("SpecialAssignmentId", "ModuleId", "MenuId", "SubMenuId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            VALUES (v_row.owner, v_old."NavigationModuleId", v_old."NavigationMenuId", v_new, true, false, 1, now())
            RETURNING "SpecialAssignmentDetailId" INTO v_detail;

            INSERT INTO "SpecialAssignmentPermissions"
                ("SpecialAssignmentDetailId", "MasterActivityId", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
            SELECT v_detail, p."MasterActivityId", true, false, 1, now()
            FROM   "SpecialAssignmentPermissions" p
            WHERE  p."SpecialAssignmentDetailId" = v_row.src
            AND    p."IsDeleted" = false AND p."IsActive" = true
            AND    p."MasterActivityId" IS NOT NULL;
        END IF;
    END LOOP;

    -- Approve (Return To Manufacturer / Destroy) and Print (the lists
    -- of the tabs; owner 2026-12-31), also when Warranty Settlement
    -- did not have them linked yet
    INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
    SELECT a."Code", v_code, 1
    FROM   "MasterActivities" a
    WHERE  a."IsDeleted" = false AND a."ActivityScope" = 'Page' AND a."Name" IN ('Approve', 'Print')
    ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;
END $$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the pages of Warranty Control and their page actions
-- ---------------------------------------------------------------------

SELECT s."Code" AS "Submenu", s."Name" AS "Page", s."Route", s."DisplayOrder",
       COALESCE((SELECT string_agg(a."Name", ', ' ORDER BY a."DisplayOrder")
                 FROM   "MasterActivityPages" p
                 JOIN   "MasterActivities" a ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
                 WHERE  p."NavigationSubmenuCode" = s."Code"), '') AS "Page Actions"
FROM   "NavigationSubmenus" s
WHERE  s."IsDeleted" = false
AND    lower(s."Route") LIKE '/warranty-management/warranty-control/%'
ORDER  BY s."DisplayOrder";
