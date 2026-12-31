ROLLBACK;

/*===============================================================
  WarrantyPartsReceipt_Engine.sql                    (2026-12-31)

  Owner 2026-12-31 : the manufacturer's part received for an issue
  from our own stock is NOT a reversal of the issue. It is a new
  piece : a receipt of its own (WPR), in a new stock batch at the
  cost of the issue. The issue (WSI) and its journal stay live.

    Journal WPR : Dr inventory, Cr Warranty Claim Receivable

  1. column ReceiptNo on SalesWarrantyClaimParts
  2. journal source WPR under Warranty Settlement
  3. stock rules : batch source 'Warranty' and the stock movements
     'WarrantyPartReceived' / 'WarrantyPartFitted' are allowed (the
     save failed with a check constraint without them)

  The manufacturer's OWN part (received first, then fitted) shows
  on the Product Ledger too : in on the received day, out on the
  fitting day, on one WPR number, at zero value, with no journal.

  Run WarrantySettlement_Engine.sql BEFORE this script.
  Needed on every database (the client databases too), BEFORE the
  API of this release starts.
  Safe to run again. Run the whole script (F5). ASCII only.
  AFTER : Build & Restart API.
===============================================================*/

BEGIN;

-- ---------------------------------------------------------------
-- 1. Column
-- ---------------------------------------------------------------

ALTER TABLE public."SalesWarrantyClaimParts"
    ADD COLUMN IF NOT EXISTS "ReceiptNo" character varying(40) NOT NULL DEFAULT '';

-- ---------------------------------------------------------------
-- 2. The journals (WPR) show under Warranty Settlement on Auto
--    Journal Registers
-- ---------------------------------------------------------------

DO $$
DECLARE
    v_code text;
BEGIN
    SELECT s."Code" INTO v_code
    FROM   "NavigationSubmenus" s
    WHERE  lower(s."Route") = '/warranty-management/warranty-control/warranty-settlement'
    AND    s."IsDeleted" = false
    LIMIT  1;

    IF v_code IS NULL THEN
        RAISE EXCEPTION 'Page Warranty Settlement not found : run WarrantySettlement_Engine.sql first. Nothing was changed.';
    END IF;

    IF to_regclass('public."AutoJournalSources"') IS NULL THEN
        RAISE NOTICE 'AutoJournalSources not found : skipped (the journals show under Other).';
    ELSE
        INSERT INTO public."AutoJournalSources"
            ("VoucherType", "SourceTable", "NavigationSubmenuCode", "IsAutoJournal", "DisplayOrder", "Remarks")
        VALUES
            ('WPR', '', v_code, true, 93, 'Warranty part received from the manufacturer : fills our stock back in a new batch')
        ON CONFLICT ("VoucherType", "SourceTable") DO UPDATE
        SET "NavigationSubmenuCode" = EXCLUDED."NavigationSubmenuCode";
    END IF;
END $$;

-- ---------------------------------------------------------------
-- 3. Stock rules : the new batch source and the new movement type.
--    Each list is rebuilt from the names found in the present check,
--    whatever a database has in it, and the new name is added.
-- ---------------------------------------------------------------

DO $$
DECLARE
    r     record;
    v_def text;
    v_new text;
BEGIN
    FOR r IN
        SELECT *
        FROM  (VALUES ('StockBatches',   'CK_StockBatches_SourceType', 'SourceType',   'Warranty'),
                      ('StockMovements', 'CK_StockMovements_Type',     'MovementType', 'WarrantyPartReceived'),
                      ('StockMovements', 'CK_StockMovements_Type',     'MovementType', 'WarrantyPartFitted'))
              AS t(tbl, con, col, val)
    LOOP
        SELECT pg_get_constraintdef(c.oid) INTO v_def
        FROM   pg_constraint c
        WHERE  c.conname = r.con
        AND    c.conrelid = ('public."' || r.tbl || '"')::regclass;

        IF v_def IS NULL THEN
            RAISE NOTICE '% not found : nothing to change.', r.con;
        ELSIF position(quote_literal(r.val) in v_def) > 0 THEN
            RAISE NOTICE '% : % is there already.', r.con, r.val;
        ELSE
            SELECT string_agg(quote_literal(x.name), ', ') INTO v_new
            FROM  (SELECT DISTINCT m[1] AS name
                   FROM   regexp_matches(v_def, '''([^'']+)''', 'g') AS m
                   WHERE  m[1] <> r.val) x;

            IF v_new IS NULL THEN
                RAISE EXCEPTION '% has no names : %', r.con, v_def;
            END IF;

            v_new := 'CHECK ("' || r.col || '" IN (' || v_new || ', ' || quote_literal(r.val) || '))'
                     || CASE WHEN v_def LIKE '%NOT VALID' THEN ' NOT VALID' ELSE '' END;

            EXECUTE 'ALTER TABLE public."' || r.tbl || '" DROP CONSTRAINT "' || r.con || '"';

            EXECUTE 'ALTER TABLE public."' || r.tbl || '" ADD CONSTRAINT "' || r.con || '" ' || v_new;

            RAISE NOTICE '% : % added.', r.con, r.val;
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : both rules must list the new name
-- ---------------------------------------------------------------------

SELECT c.conname, pg_get_constraintdef(c.oid) AS definition
FROM   pg_constraint c
WHERE  c.conname IN ('CK_StockBatches_SourceType', 'CK_StockMovements_Type');
