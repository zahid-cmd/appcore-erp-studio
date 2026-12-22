ROLLBACK;

-- ============================================================
-- ServiceVat_PayableLedger.sql            (owner 2026-12-17)
--
-- Service charges carry no input VAT, so the VAT of a service
-- bill goes straight to "VAT Payable - Service Charges".
--   * "VAT Current Account - Service Charges" (GLR-002-002-011-00003)
--     is deleted, its entries move to the ledger of VAT-SV
--   * "VAT Current Account - Accessories" takes its code :
--     GLR-002-002-011-00004 becomes GLR-002-002-011-00003,
--     everywhere the code is kept
--
-- Run it TWICE :
--   run 1 : opens the purpose "VAT - Service Charges" (VAT-SV) so
--           Posting Setup offers the VAT Payable ledgers too, then
--           stops with a message (nothing else changed)
--   then  : in Posting Setup point VAT-SV to
--           "VAT Payable - Service Charges"
--   run 2 : does the work
-- Re-runnable : a later run finds nothing to do.
-- ============================================================

-- 0. VAT-SV may take any ledger (it was held to the VAT Current
--    Account sub-group); committed on its own, so it is kept
--    even when the part below stops
BEGIN;

UPDATE public."PostingSetups"
SET    "AllowedSubGroupCodes" = '',
       "Description"          = 'Output VAT on service charges. Services carry no input VAT, so the whole VAT is payable : pick the VAT Payable - Service Charges ledger.'
WHERE  "PurposeCode" = 'VAT-SV';

COMMIT;

BEGIN;

DO $$
DECLARE
    v_sv    varchar := 'GLR-002-002-011-00003';   -- service charges (goes)
    v_ac    varchar := 'GLR-002-002-011-00004';   -- accessories (takes 00003)
    v_new   varchar;
    v_col   record;
    v_hits  bigint;
    v_moved bigint := 0;
    v_coded bigint := 0;
BEGIN
    -- done already : the accessories ledger sits on 00003
    IF NOT EXISTS (SELECT 1 FROM public."GeneralLedgers" WHERE "LedgerCode" = v_ac) THEN
        RAISE NOTICE 'No ledger % : the change is done already, nothing to do.', v_ac;
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public."PostingSetups" WHERE "PurposeCode" = 'VAT-AC' AND trim("LedgerCode") = v_ac) THEN
        RAISE EXCEPTION 'Posting Setup VAT-AC does not point to % - nothing changed. Tell Claude.', v_ac;
    END IF;

    SELECT trim("LedgerCode") INTO v_new
    FROM   public."PostingSetups"
    WHERE  "PurposeCode" = 'VAT-SV';

    IF coalesce(v_new, '') = '' THEN
        RAISE EXCEPTION 'Posting Setup VAT-SV has no ledger - nothing changed. Pick VAT Payable - Service Charges there first.';
    END IF;

    IF v_new IN (v_sv, v_ac) THEN
        RAISE EXCEPTION 'Posting Setup VAT-SV still points to % - nothing changed. Pick VAT Payable - Service Charges there first.', v_new;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public."GeneralLedgers" WHERE "LedgerCode" = v_new AND NOT "IsDeleted") THEN
        RAISE EXCEPTION 'The ledger % of VAT-SV was not found - nothing changed.', v_new;
    END IF;

    -- 1. what was posted to the service charges ledger follows VAT-SV
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('character varying', 'text', 'character')
        AND    lower(c.table_name) NOT IN ('generalledgers', 'activityhistories')
    LOOP
        -- looked up first : an UPDATE of a short column fails on
        -- the length of the code even when no row holds it
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I::text = $1', v_col.table_name, v_col.column_name)
        INTO v_hits USING v_sv;

        IF v_hits > 0 THEN
            EXECUTE format('UPDATE public.%I SET %I = $1 WHERE %I::text = $2', v_col.table_name, v_col.column_name, v_col.column_name)
            USING v_new, v_sv;
        END IF;

        IF v_hits > 0 THEN
            v_moved := v_moved + v_hits;
            RAISE NOTICE '% row(s) of %.% moved to %', v_hits, v_col.table_name, v_col.column_name, v_new;
        END IF;
    END LOOP;

    -- 2. the service charges ledger goes (its code is needed)
    DELETE FROM public."GeneralLedgers" WHERE "LedgerCode" = v_sv;

    -- 3. the accessories ledger takes the code, everywhere it is kept
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('character varying', 'text', 'character')
        AND    lower(c.table_name) <> 'activityhistories'
    LOOP
        -- looked up first : an UPDATE of a short column fails on
        -- the length of the code even when no row holds it
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I::text = $1', v_col.table_name, v_col.column_name)
        INTO v_hits USING v_ac;

        IF v_hits > 0 THEN
            EXECUTE format('UPDATE public.%I SET %I = $1 WHERE %I::text = $2', v_col.table_name, v_col.column_name, v_col.column_name)
            USING v_sv, v_ac;
        END IF;

        IF v_hits > 0 THEN
            v_coded := v_coded + v_hits;
            RAISE NOTICE '% row(s) of %.% : % is now %', v_hits, v_col.table_name, v_col.column_name, v_ac, v_sv;
        END IF;
    END LOOP;

    RAISE NOTICE 'Done : % row(s) moved to %, the service charges ledger is deleted, accessories is % now (% row(s)).', v_moved, v_new, v_sv, v_coded;
END $$;

COMMIT;

-- 4. the posted lines that were moved keep the name of the day
--    they were posted : they take the name of the ledger they are
--    on now (the ledger of VAT-SV only)
BEGIN;

UPDATE public."VoucherEntries" e
SET    "LedgerName" = l."LedgerName"
FROM   public."GeneralLedgers" l
WHERE  l."LedgerCode" = (SELECT trim("LedgerCode") FROM public."PostingSetups" WHERE "PurposeCode" = 'VAT-SV')
AND    l."LedgerCode" NOT LIKE 'GLR-002-002-011-%'
AND    NOT l."IsDeleted"
AND    e."LedgerCode" = l."LedgerCode"
AND    e."LedgerName" <> l."LedgerName";

COMMIT;

-- Check : 00003 = VAT Current Account - Accessories, no 00004,
-- VAT-AC on 00003, VAT-SV on the payable ledger
SELECT l."LedgerCode", l."LedgerName", l."IsDeleted",
       (SELECT string_agg(p."PurposeCode", ', ') FROM public."PostingSetups" p WHERE p."LedgerCode" = l."LedgerCode") AS "Used by purpose"
FROM   public."GeneralLedgers" l
WHERE  l."LedgerCode" LIKE 'GLR-002-002-011-%'
   OR  l."LedgerCode" = (SELECT "LedgerCode" FROM public."PostingSetups" WHERE "PurposeCode" = 'VAT-SV')
ORDER  BY l."LedgerCode";

-- Check : should be 0 (posted lines of the VAT-SV ledger with another name)
SELECT count(*) AS "Lines with the old name"
FROM   public."VoucherEntries" e
JOIN   public."GeneralLedgers" l ON l."LedgerCode" = e."LedgerCode"
WHERE  l."LedgerCode" = (SELECT trim("LedgerCode") FROM public."PostingSetups" WHERE "PurposeCode" = 'VAT-SV')
AND    e."LedgerName" <> l."LedgerName";
