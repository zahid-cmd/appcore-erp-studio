ROLLBACK;

-- ===============================================================
-- EMI Plans : the Lump Sum interest method (owner 2026-11-25)
--
--   A fixed amount of interest for each base amount, every month :
--   "Tk 1,000 a month for each Tk 100,000".
--
--   LumpBaseAmount      the base amount (Tk 100,000)
--   LumpInterestAmount  the interest of one base, a month (Tk 1,000)
--   LumpBasis           Proportionate : 80,000 pays 800 a month
--                       FullSlab      : 80,000 pays 1,000 a month
--                                       (a part of a base counts as
--                                       a full base)
--
--   The EMI Agreement keeps its own copy, so a later change of the
--   plan never changes an agreement already made.
--
--   Safe to run again.
-- ===============================================================

ALTER TABLE "EmiPlans"
    ADD COLUMN IF NOT EXISTS "LumpBaseAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "LumpInterestAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "LumpBasis" varchar(15) NOT NULL DEFAULT 'Proportionate';

ALTER TABLE "EmiAgreements"
    ADD COLUMN IF NOT EXISTS "LumpBaseAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "LumpInterestAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "LumpBasis" varchar(15) NOT NULL DEFAULT 'Proportionate';

SELECT 'EmiPlans' AS "Table", count(*) AS "Rows", count(*) FILTER (WHERE "InterestMethod" = 'LumpSum') AS "LumpSum"
FROM "EmiPlans"
UNION ALL
SELECT 'EmiAgreements', count(*), count(*) FILTER (WHERE "InterestMethod" = 'LumpSum')
FROM "EmiAgreements";
