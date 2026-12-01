ROLLBACK;

/*===============================================================
  ProductPricing_SplitPages.sql   (2026-12-01)

  Product Pricing becomes two pages (one engine, one table; no
  data is moved) :

    Product Pricing - Spare Parts   the present menu line, renamed
                                    (its route, permissions and
                                    switches stay as they are)
    Product Pricing - Accessories   a new menu line beside it
                                    (.../product-pricing-accessories)

  The new page gets :
    - the same page actions (Post, Cancel, ...) as the old page
    - the same permissions, for the same roles and the same users
      (special assignments), as they have on the old page today

  Hand-written pages : never run Submenu / Code Sync for them.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Sign in again to see the menu.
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
    -- The present page (by its route, never by its name)
    SELECT s."Id", s."Code", s."NavigationMenuId", s."Route", s."Icon", s."DisplayOrder",
           m."Code" AS "MenuCode", m."NavigationModuleId"
    INTO   v_old
    FROM   "NavigationSubmenus" s
    JOIN   "NavigationMenus" m ON m."Id" = s."NavigationMenuId"
    WHERE  s."Route" ILIKE '/inventory-management/%/product-pricing'
    AND    s."IsDeleted" = false
    LIMIT  1;

    IF v_old."Id" IS NULL THEN
        RAISE EXCEPTION 'Product Pricing page not found by route (/inventory-management/.../product-pricing). Nothing was changed.';
    END IF;

    -- 1. The present page : Product Pricing - Spare Parts
    IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
               WHERE lower("Name") = 'product pricing - spare parts'
               AND   "IsDeleted" = false AND "Id" <> v_old."Id") THEN
        RAISE EXCEPTION 'Another page is already named "Product Pricing - Spare Parts". Nothing was changed.';
    END IF;

    UPDATE "NavigationSubmenus"
    SET    "Name" = 'Product Pricing - Spare Parts'
    WHERE  "Id" = v_old."Id"
    AND    "Name" <> 'Product Pricing - Spare Parts';

    -- 2. The new page : Product Pricing - Accessories
    v_route := v_old."Route" || '-accessories';

    SELECT "Id", "Code" INTO v_new, v_code
    FROM   "NavigationSubmenus"
    WHERE  lower(trim("RouteKey")) = 'product-pricing-accessories'
    AND    "NavigationMenuId" = v_old."NavigationMenuId"
    AND    "IsDeleted" = false
    LIMIT  1;

    IF v_new IS NULL THEN
        IF EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE lower("Name") = 'product pricing - accessories' AND "IsDeleted" = false) THEN
            RAISE EXCEPTION 'A page named "Product Pricing - Accessories" already exists elsewhere. Nothing was changed.';
        END IF;

        SELECT COALESCE(MAX("SequenceNo"), 0) + 1 INTO v_seq
        FROM   "NavigationSubmenus"
        WHERE  "NavigationMenuId" = v_old."NavigationMenuId";

        v_code := 'SUB-' || substr(v_old."MenuCode", 5) || '-' || lpad(v_seq::text, 3, '0');

        INSERT INTO "NavigationSubmenus"
            ("NavigationMenuId", "SequenceNo", "Code", "Name", "Icon", "RouteKey", "Route",
             "DisplayOrder", "Remarks", "IsActive", "IsDeleted", "CreatedBy", "CreatedDate")
        VALUES
            (v_old."NavigationMenuId", v_seq, v_code, 'Product Pricing - Accessories', v_old."Icon",
             'product-pricing-accessories', v_route, v_old."DisplayOrder",
             'Same list / form as Product Pricing - Spare Parts (one engine). Hand-written page : never run Submenu / Code Sync.',
             true, false, 1, now())
        RETURNING "Id" INTO v_new;

        RAISE NOTICE 'Page Product Pricing - Accessories created (%), route %.', v_code, v_route;
    ELSE
        UPDATE "NavigationSubmenus"
        SET    "Route" = v_route, "Name" = 'Product Pricing - Accessories', "IsActive" = true
        WHERE  "Id" = v_new;

        RAISE NOTICE 'Page Product Pricing - Accessories already there (%).', v_code;
    END IF;

    -- 3. The same page actions (Post, Cancel, ...) as the old page
    INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
    SELECT p."MasterActivityCode", v_code, 1
    FROM   "MasterActivityPages" p
    WHERE  p."NavigationSubmenuCode" = v_old."Code"
    ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

    -- 4. Roles : whoever has the old page gets the new one, with
    --    the same activities
    FOR v_row IN
        SELECT d."ActivityAssignmentDetailId" AS src, d."ActivityAssignmentId" AS owner
        FROM   "ActivityAssignmentDetails" d
        WHERE  d."SubMenuId" = v_old."Id" AND d."IsDeleted" = false AND d."IsActive" = true
    LOOP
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

    -- 5. Users with a special assignment on the old page : the same
    FOR v_row IN
        SELECT d."SpecialAssignmentDetailId" AS src, d."SpecialAssignmentId" AS owner
        FROM   "SpecialAssignmentDetails" d
        WHERE  d."SubMenuId" = v_old."Id" AND d."IsDeleted" = false AND d."IsActive" = true
    LOOP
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

    RAISE NOTICE 'Product Pricing split : Spare Parts (%) and Accessories (%).', v_old."Code", v_code;
END $$;

COMMIT;

-- Check : the two pages, their actions and the roles that have them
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
WHERE  (s."Route" ILIKE '/inventory-management/%/product-pricing'
        OR s."Route" ILIKE '/inventory-management/%/product-pricing-accessories')
AND    s."IsDeleted" = false
ORDER  BY s."Code";
