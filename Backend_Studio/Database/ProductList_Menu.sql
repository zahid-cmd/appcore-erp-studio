ROLLBACK;

/*===============================================================
  ProductList_Menu.sql   (2026-12-01)

  Puts "Product List" in the sidebar : Settings > Product
  Settings, right after Price List.

  Product List = the printable product catalogue of a type
  (Motor Bikes / Spare Parts / Accessories) : code, product,
  brand, unit, status and, when asked, the MRP. No stock, no
  cost. Read only; no table is added.

  The new page gets :
    - the same page actions (Print) as Price List
    - the same permissions, for the same roles and the same users
      (special assignments), as they have on Price List today
      (give it to more roles on the Role Permission page)

  Run PricingMenus_Restructure.sql BEFORE this script (Price List
  must already be under Settings > Product Settings).

  Hand-written page : never run Submenu / Code Sync for it.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Then : Build & Restart API, sign in again.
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
    -- Price List (by its route, never by its name)
    SELECT s."Id", s."Code", s."NavigationMenuId", s."Route", s."DisplayOrder",
           m."Code" AS "MenuCode", m."NavigationModuleId"
    INTO   v_old
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
    WHERE  s."Route" ILIKE '/settings/%/price-list'
    AND    s."IsDeleted" = false
    LIMIT  1;

    IF v_old."Id" IS NULL THEN
        RAISE EXCEPTION 'Price List page not found under Settings (/settings/.../price-list) : run PricingMenus_Restructure.sql first. Nothing was changed.';
    END IF;

    v_route := regexp_replace(v_old."Route", 'price-list$', 'product-list');

    SELECT "Id", "Code" INTO v_new, v_code
    FROM   "NavigationSubmenus"
    WHERE  lower(trim("RouteKey")) = 'product-list'
    AND    "NavigationMenuId" = v_old."NavigationMenuId"
    AND    "IsDeleted" = false
    LIMIT  1;

    IF v_new IS NULL THEN
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE lower("Name") = 'product list' AND "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A page named "Product List" already exists elsewhere. Nothing was changed.';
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
            (v_old."NavigationMenuId", v_seq, v_code, 'Product List', 'fa-solid fa-clipboard-list',
             'product-list', v_route, v_old."DisplayOrder" + 1,
             'Printable product catalogue (no stock, no cost). Hand-written page : never run Submenu / Code Sync.',
             true, false, 1, now())
        RETURNING "Id" INTO v_new;

        RAISE NOTICE 'Page Product List created (%), route %.', v_code, v_route;
    ELSE
        UPDATE "NavigationSubmenus"
        SET    "Route" = v_route, "Name" = 'Product List', "IsActive" = true
        WHERE  "Id" = v_new;

        RAISE NOTICE 'Page Product List already there (%).', v_code;
    END IF;

    -- The same page actions (Print) as Price List
    INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
    SELECT p."MasterActivityCode", v_code, 1
    FROM   "MasterActivityPages" p
    WHERE  p."NavigationSubmenuCode" = v_old."Code"
    ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

    -- Roles : whoever has Price List gets Product List, with the
    -- same activities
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

    -- Users with a special assignment on Price List : the same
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
END $$;

COMMIT;

-- Check : Price List and Product List, their actions and roles
SELECT s."Code", s."Name" AS "Page", s."Route",
       COALESCE((SELECT string_agg(a."Name", ', ' ORDER BY a."DisplayOrder")
                 FROM   "MasterActivityPages" p
                 JOIN   "MasterActivities" a ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
                 WHERE  p."NavigationSubmenuCode" = s."Code"), '') AS "Page Actions",
       COALESCE((SELECT string_agg(DISTINCT r."ProfileName", ', ')
                 FROM   "ActivityAssignmentDetails" d
                 JOIN   "ActivityAssignments" x ON x."ActivityAssignmentId" = d."ActivityAssignmentId"
                 JOIN   "RoleProfiles" r ON r."RoleProfileId" = x."RoleProfileId"
                 WHERE  d."SubMenuId" = s."Id" AND d."IsDeleted" = false), '') AS "Roles"
FROM   "NavigationSubmenus" s
WHERE  (s."Route" ILIKE '/settings/%/price-list' OR s."Route" ILIKE '/settings/%/product-list')
AND    s."IsDeleted" = false
ORDER  BY s."DisplayOrder";
