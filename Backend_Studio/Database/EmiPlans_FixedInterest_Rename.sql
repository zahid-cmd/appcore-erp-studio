ROLLBACK;

-- ===============================================================
-- EMI Plans : the Lump Sum method is now called "Fixed Interest"
-- and its plan code is EPX- instead of EPL- (owner 2026-11-25).
-- The saved method code stays LumpSum.
--
--   1. the code of every Fixed Interest plan : EPL-001 -> EPX-001
--      (also where it is copied : EMI Agreements, Sales Invoices
--      and any other table with an "EmiPlanCode" column)
--   2. the automatic name "Plan N - Lump Sum" -> "Plan N - Fixed
--      Interest" (a name typed by hand is left alone)
--
-- Only plans whose method is LumpSum are touched. Safe to run
-- again.
-- ===============================================================

DO $$
DECLARE
    v_plan record;
    v_new text;
    v_table text;
    v_rows bigint;
BEGIN
    FOR v_plan IN
        SELECT "EmiPlanId", "Code"
        FROM "EmiPlans"
        WHERE "InterestMethod" = 'LumpSum'
          AND "Code" LIKE 'EPL-%'
        ORDER BY "Code"
    LOOP
        v_new := 'EPX-' || substr(v_plan."Code", 5);

        IF EXISTS (SELECT 1 FROM "EmiPlans" WHERE "Code" = v_new) THEN
            RAISE EXCEPTION '% cannot become % : that code is already used - nothing changed. Tell Claude.', v_plan."Code", v_new;
        END IF;

        UPDATE "EmiPlans" SET "Code" = v_new WHERE "EmiPlanId" = v_plan."EmiPlanId";

        UPDATE "EmiAgreements" SET "PlanCode" = v_new WHERE "EmiPlanId" = v_plan."EmiPlanId";

        -- the Sales Invoices (and anything else that keeps the code)
        FOR v_table IN
            SELECT table_name
            FROM information_schema.columns
            WHERE table_schema = 'public' AND column_name = 'EmiPlanCode'
            ORDER BY table_name
        LOOP
            EXECUTE format('UPDATE public.%I SET "EmiPlanCode" = $1 WHERE "EmiPlanCode" = $2', v_table)
            USING v_new, v_plan."Code";

            GET DIAGNOSTICS v_rows = ROW_COUNT;

            IF v_rows > 0 THEN
                RAISE NOTICE '% : % row(s) % -> %', v_table, v_rows, v_plan."Code", v_new;
            END IF;
        END LOOP;

        RAISE NOTICE 'EMI plan % is now %', v_plan."Code", v_new;
    END LOOP;
END $$;

UPDATE "EmiPlans"
SET "Name" = replace("Name", ' - Lump Sum', ' - Fixed Interest')
WHERE "InterestMethod" = 'LumpSum'
  AND "Name" ~ '^Plan [0-9]+ - Lump Sum$';

UPDATE "EmiAgreements"
SET "PlanName" = replace("PlanName", ' - Lump Sum', ' - Fixed Interest')
WHERE "InterestMethod" = 'LumpSum'
  AND "PlanName" ~ '^Plan [0-9]+ - Lump Sum$';

SELECT "Code", "Name", "InterestMethod"
FROM "EmiPlans"
ORDER BY "Code";
