ROLLBACK;

-- ============================================================
-- Sales Returns : the invoice figures kept when a return is posted
-- (2026-11-27)
--
-- Adds "SalesReturns"."InvoiceSnapshot" (text, '' = none). When a
-- sales return is posted the invoice figures of that moment (paid,
-- EMI collected, dues) are kept there, so the view of the posted
-- return shows the page as it was, not the figures after the EMI
-- agreement was cancelled.
--
-- Returns posted before this script keep '' : their view shows the
-- figures of today, as before.
--
-- Run BEFORE the API is restarted with the new code.
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

ALTER TABLE "SalesReturns"
    ADD COLUMN IF NOT EXISTS "InvoiceSnapshot" text NOT NULL DEFAULT '';

COMMIT;

SELECT count(*) AS "Returns",
       count(*) FILTER (WHERE "InvoiceSnapshot" <> '') AS "WithSnapshot"
FROM   "SalesReturns";
