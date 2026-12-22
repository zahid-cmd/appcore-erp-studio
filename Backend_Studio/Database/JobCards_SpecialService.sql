ROLLBACK;

/*===============================================================
  JobCards_SpecialService.sql   (2026-12-11)

  Owner 2026-12-11 : a job card can be opened for a Special
  Service (a Master Service ...), with no scheduled and no
  General Service.

  - New Service Type "Special Service" on Job Card Opening, and a
    box to pick the Customized Service of the brand of the bike.
  - Its charge goes on the job by itself (a locked line), and is
    billed to the income ledger of the Customized Service.
  - The schedule of the bike is not touched; a Special Service is
    not counted as a General Service for the follow-up.

  This script adds the column of the picked service.

  RUN THIS BEFORE Build & Restart API : the new API reads the
  column, the job card pages fail without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE public."JobCards"
    ADD COLUMN IF NOT EXISTS "SpecialCustomizedServiceId" bigint NULL;

-- Check : the job cards opened for a Special Service (none yet)
SELECT count(*) AS "Special Service Jobs"
FROM   public."JobCards" c
WHERE  c."SpecialCustomizedServiceId" IS NOT NULL;
