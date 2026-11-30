ROLLBACK;

-- =====================================================================
-- Brand_OfferAdjustmentLedger_Remove.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Owner 2026-11-28 : every offer has its own ledger (created when the
-- offer is saved), so the ledger "Offer Adjustment Account - <brand>"
-- made with each brand is not needed any more.
--
-- For every brand that has such a ledger :
--   * the ledger is NOT used anywhere (no voucher line, no Posting
--     Setup, no offer, no other column that holds a ledger code)
--         -> the ledger is deleted and the brand's two columns are
--            emptied
--   * the ledger IS used somewhere
--         -> nothing is changed; it is listed in Messages as KEPT
--
-- The ledger is found by the code stored on the brand, never by its
-- name. The sub group (SUB-002-002-008 Offer Adjustment Account) and
-- the offers' own ledgers are not touched. The EMI Claim Receivable
-- ledger of a brand is not touched.
--
-- One transaction. Safe to run again. Run the whole script (F5).
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_brand    record;
    v_col      record;
    v_code     text;
    v_found    boolean;
    v_where    text;
    v_removed  integer := 0;
    v_kept     integer := 0;
BEGIN
    FOR v_brand IN
        SELECT "BrandManagementId", "BrandName", btrim("OfferAdjustmentLedgerCode") AS code
        FROM "BrandManagements"
        WHERE btrim(coalesce("OfferAdjustmentLedgerCode", '')) <> ''
        ORDER BY "BrandManagementId"
    LOOP
        v_code  := v_brand.code;
        v_where := '';

        -- Any column that holds a ledger code, in any table (the
        -- ledger's own row and the brand's own column left out)
        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM information_schema.columns c
            JOIN information_schema.tables t
              ON t.table_schema = c.table_schema
             AND t.table_name = c.table_name
             AND t.table_type = 'BASE TABLE'
            WHERE c.table_schema = 'public'
              AND c.data_type IN ('character varying', 'text')
              AND c.column_name ILIKE '%Ledger%'
              AND c.table_name <> 'GeneralLedgers'
              AND NOT (c.table_name = 'BrandManagements' AND c.column_name = 'OfferAdjustmentLedgerCode')
            ORDER BY c.table_name, c.column_name
        LOOP
            EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE %I = $1)', v_col.table_name, v_col.column_name)
            INTO v_found
            USING v_code;

            IF v_found THEN
                v_where := v_col.table_name || '.' || v_col.column_name;
                EXIT;
            END IF;
        END LOOP;

        IF v_where <> '' THEN
            v_kept := v_kept + 1;

            RAISE NOTICE 'KEPT    % (brand %) : still used in %', v_code, v_brand."BrandName", v_where;

            CONTINUE;
        END IF;

        DELETE FROM "GeneralLedgers"
        WHERE "LedgerCode" = v_code;

        UPDATE "BrandManagements"
        SET "OfferAdjustmentLedgerCode" = '',
            "OfferAdjustmentLedgerName" = ''
        WHERE "BrandManagementId" = v_brand."BrandManagementId";

        v_removed := v_removed + 1;

        RAISE NOTICE 'REMOVED % (brand %)', v_code, v_brand."BrandName";
    END LOOP;

    RAISE NOTICE 'Done. Brand offer ledgers removed : %, kept : %.', v_removed, v_kept;
END
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM "BrandManagements" WHERE btrim(coalesce("OfferAdjustmentLedgerCode", '')) <> '') AS "Brands still with an offer ledger";
