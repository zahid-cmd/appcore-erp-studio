ROLLBACK;

-- =====================================================================
-- TestClear_PromotionalOffers_ServiceCenter.sql   (2026-12-12)
-- ---------------------------------------------------------------------
-- Owner 2026-12-12 : "delete this to start again and reset the code"
-- (the Service Campaign POSV-0001, after the campaign redesign).
--
-- TEST DATABASE ONLY : the script stops on any database other than
-- AppCoreERP_Studio.
--
-- Every Promotional Offer of the SERVICE CENTER only (Promotional
-- Offers - Service; deleted ones too) is removed with its coverage
-- rows, its prizes and its own ledger. The Sales Center and the
-- Accessory Shop offers are not touched. The next campaign is
-- POSV-0001 again. The offer numbers and the ledger codes
-- start again by themselves (the application reads the highest one
-- in use).
--
-- An offer is KEPT, with its ledger, when it is still used :
--   * a document line still points to it (column PromotionalOfferId
--     or PromotionalOfferNo of any other table), or
--   * its ledger is still stored somewhere (a voucher line, Posting
--     Setup ... : any column that holds a ledger code).
-- Kept offers are listed in Messages.
--
-- Not touched : the sub groups, the Campaign Discount ledgers of
-- Posting Setup, the brands.
--
-- One transaction. Safe to run again. Run the whole script (F5).
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_offer    record;
    v_col      record;
    v_code     text;
    v_found    boolean;
    v_where    text;
    v_removed  integer := 0;
    v_kept     integer := 0;
BEGIN
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This script clears test data : it runs only on AppCoreERP_Studio (this is %).', current_database();
    END IF;

    FOR v_offer IN
        SELECT "PromotionalOfferId" AS id, "OfferNo" AS no, "OfferName" AS name, btrim(coalesce("LedgerCode", '')) AS code
        FROM "PromotionalOffers"
        WHERE "Channel" = 'ServiceCenter'
        ORDER BY "PromotionalOfferId"
    LOOP
        v_code  := v_offer.code;
        v_where := '';

        -- A document line still points to the offer
        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM information_schema.columns c
            JOIN information_schema.tables t
              ON t.table_schema = c.table_schema
             AND t.table_name = c.table_name
             AND t.table_type = 'BASE TABLE'
            WHERE c.table_schema = 'public'
              AND c.column_name IN ('PromotionalOfferId', 'PromotionalOfferNo')
              AND c.table_name NOT IN ('PromotionalOffers', 'PromotionalOfferTargets', 'PromotionalOfferPrizes')
            ORDER BY c.table_name, c.column_name
        LOOP
            IF v_col.column_name = 'PromotionalOfferId' THEN
                EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE %I = $1)', v_col.table_name, v_col.column_name)
                INTO v_found
                USING v_offer.id;
            ELSE
                EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE %I = $1)', v_col.table_name, v_col.column_name)
                INTO v_found
                USING v_offer.no::text;
            END IF;

            IF v_found THEN
                v_where := v_col.table_name || '.' || v_col.column_name;
                EXIT;
            END IF;
        END LOOP;

        -- Its ledger is still stored somewhere
        IF v_where = '' AND v_code <> '' THEN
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
                  AND NOT (c.table_name = 'PromotionalOffers' AND c.column_name = 'LedgerCode')
                ORDER BY c.table_name, c.column_name
            LOOP
                EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE %I::text = $1)', v_col.table_name, v_col.column_name)
                INTO v_found
                USING v_code;

                IF v_found THEN
                    v_where := v_col.table_name || '.' || v_col.column_name;
                    EXIT;
                END IF;
            END LOOP;
        END IF;

        IF v_where <> '' THEN
            v_kept := v_kept + 1;

            RAISE NOTICE 'KEPT    % % : still used in %', v_offer.no, v_offer.name, v_where;

            CONTINUE;
        END IF;

        IF v_code <> '' THEN
            DELETE FROM "GeneralLedgers"
            WHERE "LedgerCode" = v_code;
        END IF;

        DELETE FROM "PromotionalOfferTargets" WHERE "PromotionalOfferId" = v_offer.id;
        DELETE FROM "PromotionalOfferPrizes" WHERE "PromotionalOfferId" = v_offer.id;
        DELETE FROM "PromotionalOffers" WHERE "PromotionalOfferId" = v_offer.id;

        v_removed := v_removed + 1;

        RAISE NOTICE 'REMOVED % % (ledger %)', v_offer.no, v_offer.name, CASE WHEN v_code = '' THEN 'none' ELSE v_code END;
    END LOOP;

    RAISE NOTICE 'Done. Offers removed : %, kept : %.', v_removed, v_kept;
END
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM "PromotionalOffers" WHERE "Channel" = 'ServiceCenter') AS "Service Center offers left",
    (SELECT count(*) FROM "PromotionalOffers" WHERE "Channel" <> 'ServiceCenter') AS "Other offers (not touched)";
