ROLLBACK;

-- ============================================================
-- Sales Returns - MB : the accessories given with the bike come
-- back with it (2026-12-01)
--
-- Adds "SalesReturns"."ReturnedGiftIds" (text, '' = none) : the
-- gift rows ("BikeGiftIssues") ticked "Returned" on the Sales
-- Return page, as a list of ids ("12,13,15"). When the return is
-- posted those accessories go back into the showroom's stock at
-- their own cost and their gift rows are cancelled; a gift that
-- is not ticked stays with the customer.
--
-- Run BEFORE the API is restarted with the new code.
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

ALTER TABLE "SalesReturns"
    ADD COLUMN IF NOT EXISTS "ReturnedGiftIds" text NOT NULL DEFAULT '';

COMMIT;

SELECT count(*) AS "Returns",
       count(*) FILTER (WHERE "ReturnedGiftIds" <> '') AS "WithAccessories"
FROM   "SalesReturns";
