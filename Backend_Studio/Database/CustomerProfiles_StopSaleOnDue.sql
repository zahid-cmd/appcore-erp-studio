ROLLBACK;

/*===============================================================
  CustomerProfiles_StopSaleOnDue.sql   (2026-12-01)

  Customer Profiles : a new tick "Stop Sale Until Due Cleared".
    ON  : while the customer owes anything (any branch), no sale
          at all for him - cash too.
    OFF : (every customer today) only new credit is refused while
          he owes; a cash sale is still made.

  Adds the column "StopSaleOnDue" (false for everyone).

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Run it BEFORE Build & Restart API.
===============================================================*/

BEGIN;

ALTER TABLE "CustomerProfiles"
    ADD COLUMN IF NOT EXISTS "StopSaleOnDue" boolean NOT NULL DEFAULT false;

COMMIT;


-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT count(*)                                  AS "Customers",
       count(*) FILTER (WHERE "StopSaleOnDue")   AS "Sale Stopped While Due"
FROM   "CustomerProfiles";
