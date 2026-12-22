ROLLBACK;

/*===============================================================
  PartsIssues_IssuedToEmployee.sql   (2026-12-09)

  Owner 2026-12-09 : "Issued To" on Parts Issues.

  - The box offered the old Workshop Technicians register only,
    so the technician of the job (picked on Job Card Assignment
    from the employees with the Technician tick) was not there.
  - It now offers the same people as Job Card Assignment, and
    the issue keeps the employee.

  This script adds the column of that employee. The issues that
  exist keep their old technician and show it as before.

  RUN THIS BEFORE Build & Restart API : the new API reads the
  column, the Parts Issues pages fail without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE "PartsIssues"
    ADD COLUMN IF NOT EXISTS "IssuedToEmployeeId" bigint NULL;

-- Check : the last issues and who took the parts
SELECT i."IssueNo", i."MisNo", i."IssueDate", i."Status",
       i."WorkshopTechnicianId", i."IssuedToEmployeeId"
FROM "PartsIssues" i
ORDER BY i."PartsIssueId" DESC
LIMIT 20;
