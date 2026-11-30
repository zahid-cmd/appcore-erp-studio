ROLLBACK;

-- =====================================================================
-- OfferLedgers_Renumber.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Owner 2026-11-28 : after the brands' Offer Adjustment ledgers were
-- removed (Brand_OfferAdjustmentLedger_Remove.sql) the ledger codes of
-- sub group SUB-002-002-008 Offer Adjustment Account start at 00002.
-- This script closes the gaps : the ledgers of that sub group are
-- numbered again 00001, 00002, ... in their present order.
--
-- A ledger code is changed EVERYWHERE it is stored : every text column
-- of every table whose value is exactly the old code (the ledger
-- itself, the offer, the voucher lines, Posting Setup ...). Each
-- change is listed in Messages.
--
-- The next new ledger of the sub group takes the next number by
-- itself (the application reads the highest code in use).
--
-- One transaction. Safe to run again (nothing to do the second time).
-- Run the whole script (F5). ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_sub      constant text := 'SUB-002-002-008';
    v_row      record;
    v_col      record;
    v_new      text;
    v_rows     bigint;
    v_changed  integer := 0;
BEGIN
    FOR v_row IN
        SELECT
            "LedgerCode" AS old_code,
            regexp_replace("LedgerCode", '-[0-9]+$', '') AS stem,
            row_number() OVER (ORDER BY "LedgerCode") AS no
        FROM "GeneralLedgers"
        WHERE "SubGroupCode" = v_sub
          AND "LedgerCode" ~ '^GLR-[0-9]+-[0-9]+-[0-9]+-[0-9]+$'
        ORDER BY "LedgerCode"
    LOOP
        v_new := v_row.stem || '-' || lpad(v_row.no::text, 5, '0');

        IF v_new = v_row.old_code THEN
            CONTINUE;
        END IF;

        IF EXISTS (SELECT 1 FROM "GeneralLedgers" WHERE "LedgerCode" = v_new) THEN
            RAISE EXCEPTION 'Ledger code % is already in use : % cannot take it. Tell Claude.', v_new, v_row.old_code;
        END IF;

        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM information_schema.columns c
            JOIN information_schema.tables t
              ON t.table_schema = c.table_schema
             AND t.table_name = c.table_name
             AND t.table_type = 'BASE TABLE'
            WHERE c.table_schema = 'public'
              AND c.data_type IN ('character varying', 'text')
              AND c.is_generated = 'NEVER'
              -- (a column too short for a ledger code cannot hold one)
              AND (c.character_maximum_length IS NULL
                   OR c.character_maximum_length >= greatest(length(v_new), length(v_row.old_code)))
            ORDER BY c.table_name, c.column_name
        LOOP
            EXECUTE format('UPDATE %I SET %I = $1 WHERE %I = $2', v_col.table_name, v_col.column_name, v_col.column_name)
            USING v_new, v_row.old_code;

            GET DIAGNOSTICS v_rows = ROW_COUNT;

            IF v_rows > 0 THEN
                RAISE NOTICE '% -> % : %.% (% rows)', v_row.old_code, v_new, v_col.table_name, v_col.column_name, v_rows;
            END IF;
        END LOOP;

        v_changed := v_changed + 1;
    END LOOP;

    RAISE NOTICE 'Done. Ledger codes changed : %.', v_changed;
END
$$;

COMMIT;

SELECT "LedgerCode", "LedgerName"
FROM "GeneralLedgers"
WHERE "SubGroupCode" = 'SUB-002-002-008'
ORDER BY "LedgerCode";
