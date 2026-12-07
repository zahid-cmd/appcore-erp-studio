ROLLBACK;

/*===============================================================
  PurchaseAdjustments_RemoveSubmenus.sql   (owner 2026-12-07)

  Purchase Adjustment pages are not required now. Takes the three
  pages out of the sidebar :
      Procurement > Motor Bike Purchase              > Purchase Adjustments - MB
      Procurement > Spare Parts & Lubricant Purchase > Purchase Adjustments - SP
      Procurement > Accessories Purchase             > Purchase Adjustments - AC

  WHAT IT DOES (the same as Delete on Navigation Submenus) :
    NavigationSubmenus             the three pages -> deleted (soft)
    ActivityAssignmentDetails      their role rights -> deleted (soft)
    ActivityAssignmentPermissions
    SpecialAssignmentDetails       their special rights -> deleted (soft)
    SpecialAssignmentPermissions

  NOT TOUCHED : the three empty tables PurchaseAdjustmentsMB / SP /
  AC and every other page. Restore on Navigation Submenus brings a
  page back.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    s       record;
    v_found integer := 0;
BEGIN
    FOR s IN
        SELECT "Id", "Code", "Name"
        FROM   "NavigationSubmenus"
        WHERE  lower("RouteKey") IN ('purchase-adjustments-mb', 'purchase-adjustments-sp', 'purchase-adjustments-ac')
        AND    "IsDeleted" = false
    LOOP
        v_found := v_found + 1;

        UPDATE "ActivityAssignmentPermissions" p
        SET    "IsDeleted" = true, "IsActive" = false
        FROM   "ActivityAssignmentDetails" d
        WHERE  p."ActivityAssignmentDetailId" = d."ActivityAssignmentDetailId"
        AND    d."SubMenuId" = s."Id"
        AND    p."IsDeleted" = false;

        UPDATE "ActivityAssignmentDetails"
        SET    "IsDeleted" = true, "IsActive" = false
        WHERE  "SubMenuId" = s."Id"
        AND    "IsDeleted" = false;

        UPDATE "SpecialAssignmentPermissions" p
        SET    "IsDeleted" = true, "IsActive" = false
        FROM   "SpecialAssignmentDetails" d
        WHERE  p."SpecialAssignmentDetailId" = d."SpecialAssignmentDetailId"
        AND    d."SubMenuId" = s."Id"
        AND    p."IsDeleted" = false;

        UPDATE "SpecialAssignmentDetails"
        SET    "IsDeleted" = true, "IsActive" = false
        WHERE  "SubMenuId" = s."Id"
        AND    "IsDeleted" = false;

        UPDATE "NavigationSubmenus"
        SET    "IsDeleted" = true, "IsActive" = false,
               "DeletedBy" = 1, "DeletedDate" = now()
        WHERE  "Id" = s."Id";

        RAISE NOTICE 'Removed : % %', s."Code", s."Name";
    END LOOP;

    IF v_found = 0 THEN
        RAISE NOTICE 'No Purchase Adjustment page is left in the sidebar. Nothing to do.';
    END IF;
END $$;

COMMIT;
