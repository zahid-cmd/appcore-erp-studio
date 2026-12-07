ROLLBACK;

/*===============================================================
  Departments_WingRequired.sql   (2026-12-08)

  Owner 2026-12-08 : the departments go by Head Office (Corporate
  Office), Sales Center, Service Center, Accessory Shop and
  Resale & Exchange. Wing is now required on the Department page,
  and the operation pages offer the employees of the departments
  of their own wing, with the Head Office ones.

  This script gives the Corporate Office wing (wing 00,
  WNG-<company>-00) to every department that has no wing yet
  (Accounts, Human Resources and the like). Change it on the
  Department page when a department belongs to another wing.

  Needs : HumanResource_Department_Wing.sql and
  CorporateOffice_Wing00.sql (run before this one).
  Safe to run again. Run the whole script (F5). ASCII only.
  No API restart is needed for this script itself.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_wing   bigint;
    v_count  integer;
BEGIN
    SELECT "WingId"
    INTO   v_wing
    FROM   "Wings"
    WHERE  NOT "IsDeleted"
      AND  upper(btrim("WingCode")) ~ '^WNG-[0-9]+-0+$'
    ORDER  BY "WingId"
    LIMIT  1;

    IF v_wing IS NULL THEN
        RAISE NOTICE 'No Corporate Office wing (WNG-<company>-00) found. Run CorporateOffice_Wing00.sql first. Nothing changed.';
        RETURN;
    END IF;

    UPDATE "Departments"
    SET    "WingId" = v_wing
    WHERE  NOT "IsDeleted"
      AND  "WingId" IS NULL;

    GET DIAGNOSTICS v_count = ROW_COUNT;

    RAISE NOTICE 'Departments given the Corporate Office wing : %', v_count;
END $$;

COMMIT;

-- Check : every department and its wing (none should be empty)
SELECT d."DepartmentCode", d."DepartmentName", w."WingCode", w."WingName"
FROM "Departments" d
LEFT JOIN "Wings" w ON w."WingId" = d."WingId"
WHERE d."IsDeleted" = false
ORDER BY w."WingCode", d."DepartmentCode";
