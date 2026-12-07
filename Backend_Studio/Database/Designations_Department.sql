ROLLBACK;

/*===============================================================
  Designations_Department.sql   (2026-12-08)

  Owner 2026-12-08 : a designation follows a department. The
  Designation page gets a Department dropdown with the item
  "All Departments". A designation saved for All Departments can
  be used by every department; another one only by its own
  department (Employee Profiles shows the designations of the
  chosen department and the All Departments ones).

  This script adds the column. Empty (NULL) = All Departments,
  so every designation that exists today stays usable everywhere
  until its department is chosen on the Designation page.

  RUN THIS BEFORE Build & Restart API : the new API reads the
  column, the Designation and Employee Profiles pages fail
  without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE "Designations"
    ADD COLUMN IF NOT EXISTS "DepartmentId" bigint NULL;

CREATE INDEX IF NOT EXISTS "IX_Designations_DepartmentId"
    ON "Designations" ("DepartmentId");

-- Check : the designations and their department
SELECT g."DesignationCode", g."DesignationName",
       COALESCE(d."DepartmentName", 'All Departments') AS "Department"
FROM "Designations" g
LEFT JOIN "Departments" d ON d."DepartmentId" = g."DepartmentId"
WHERE g."IsDeleted" = false
ORDER BY g."DesignationCode";
