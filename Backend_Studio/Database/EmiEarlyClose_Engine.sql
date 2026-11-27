ROLLBACK;

-- =====================================================================
-- EmiEarlyClose_Engine.sql   (2026-11-24)
-- ---------------------------------------------------------------------
-- EMI Management > In-House EMI : step 5 of 5, Close Early and
-- Reschedule (hand-written pages : NEVER run Submenu / Code Sync)
--
-- Close Early : the customer pays everything that is left in one EMI
-- collection. The interest of the later months is rebated by the
-- "Early Closing Rebate (%)" of the EMI plan (the interest of the
-- instalments already due and of the running month is paid in full).
--
--   EmiCollections      IsEarlyClose   the collection closed the
--                                      agreement early
--                       Rebate         the interest rebated by it
--   EmiCollectionLines  Rebate         per instalment (given back when
--                                      the collection is cancelled)
--   EmiAgreements       InterestRebated  the interest rebated so far
--
-- Reschedule needs no new column (the unpaid instalments are replaced
-- by new ones; the History of the agreement keeps what was done).
--
-- Run after EmiCollections_Engine.sql, before the API is started with
-- the new code. Safe to run again. Run the whole script (F5).
-- ASCII only.
--
-- AFTER : Security & Permission > Activity Assignment : tick Update on
-- EMI Agreements for the roles that may reschedule, then log in again.
-- =====================================================================

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'EmiCollections') THEN
        RAISE EXCEPTION 'EmiCollections does not exist yet : run EmiCollections_Engine.sql first.';
    END IF;
END
$$;

ALTER TABLE public."EmiCollections"
    ADD COLUMN IF NOT EXISTS "IsEarlyClose" boolean       NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "Rebate"       numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."EmiCollectionLines"
    ADD COLUMN IF NOT EXISTS "Rebate"       numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."EmiAgreements"
    ADD COLUMN IF NOT EXISTS "InterestRebated" numeric(18,2) NOT NULL DEFAULT 0;

COMMIT;

-- Check : the new columns (4 rows)
SELECT table_name, column_name
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    (   (table_name = 'EmiCollections'     AND column_name IN ('IsEarlyClose', 'Rebate'))
        OR (table_name = 'EmiCollectionLines' AND column_name = 'Rebate')
        OR (table_name = 'EmiAgreements'      AND column_name = 'InterestRebated'))
ORDER  BY table_name, column_name;
