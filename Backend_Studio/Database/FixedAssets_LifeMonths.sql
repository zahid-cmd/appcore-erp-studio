ROLLBACK;

-- =====================================================================
-- FixedAssets_LifeMonths.sql   (2026-12-14)
-- ---------------------------------------------------------------------
-- Fixed Assets : useful life in MONTHS (owner 2026-12-14).
--
-- Workshop tools are booked as fixed assets ; the cheap ones are
-- depreciated over 1 month, 2 months, a year ... as the company
-- decides. A life in whole years (and a rate up to 100 % a year)
-- cannot do that.
--
--   FaCategories."LifeMonths"  the asset group's straight line life
--   FaAssets."LifeMonths"      the asset card's (taken from its group)
--
-- Above 0 the months are the life : the monthly charge is
-- (cost - residual) / months. 0 : the years (LifeYears) as before.
-- Every asset group and card made so far keeps its years : nothing
-- already depreciated changes.
--
-- Run BEFORE the API with the new build starts (the API reads the
-- two columns). Safe to run again. ASCII only.
-- =====================================================================

BEGIN;

ALTER TABLE public."FaCategories"
    ADD COLUMN IF NOT EXISTS "LifeMonths" integer NOT NULL DEFAULT 0;

ALTER TABLE public."FaAssets"
    ADD COLUMN IF NOT EXISTS "LifeMonths" integer NOT NULL DEFAULT 0;

COMMIT;


-- Check (run on its own)
SELECT "Code", "Name", "Method", "LifeYears", "LifeMonths", "RatePercent"
FROM   public."FaCategories"
WHERE  "IsDeleted" = false
ORDER  BY "Code";
