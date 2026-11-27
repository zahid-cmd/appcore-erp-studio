ROLLBACK;

-- =====================================================================
-- EmiPlans_DownPaymentType.sql   (2026-11-25)
-- ---------------------------------------------------------------------
-- EMI Management > EMI Setup > EMI Plans (hand-written page : NEVER
-- run Submenu / Code Sync)
--
-- The least down payment of a plan is a percent of the price OR a
-- fixed amount (owner 2026-11-25) :
--
--   EmiPlans   DownPaymentType        Percent / Fixed
--              MinDownPaymentAmount   the Tk, when the type is Fixed
--              (MinDownPaymentPercent stays : the percent, when the
--               type is Percent)
--
-- The plans already saved stay Percent : nothing changes for them.
--
-- Run after EmiPlans_Engine.sql, before the API is started with the
-- new code. Safe to run again. Run the whole script (F5).
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'EmiPlans') THEN
        RAISE EXCEPTION 'EmiPlans does not exist yet : run EmiPlans_Engine.sql first.';
    END IF;
END
$$;

ALTER TABLE public."EmiPlans"
    ADD COLUMN IF NOT EXISTS "DownPaymentType" character varying(10) NOT NULL DEFAULT 'Percent';

ALTER TABLE public."EmiPlans"
    ADD COLUMN IF NOT EXISTS "MinDownPaymentAmount" numeric(18,2) NOT NULL DEFAULT 0;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the plans with their least down payment
-- ---------------------------------------------------------------------

SELECT p."Code",
       p."Name",
       p."DownPaymentType",
       p."MinDownPaymentPercent",
       p."MinDownPaymentAmount"
FROM   public."EmiPlans" p
ORDER  BY p."Code";
