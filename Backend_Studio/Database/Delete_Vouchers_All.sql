ROLLBACK;

-- ============================================================
-- Vouchers : DELETE ALL RECEIPT, PAYMENT AND JOURNAL VOUCHERS
-- AND FUND TRANSFERS WITH THEIR POSTINGS (2026-11-27)
--
-- !!! LOCAL TEST DATABASE ONLY (AppCoreERP_Studio). NEVER RUN ON
-- !!! A CLIENT (Moto Zone, Moto Corner, Demo). IT CANNOT BE UNDONE.
--
-- Removes every Receipt Voucher, Payment Voucher, Journal
-- Voucher and Fund Transfer of every status (Draft / Approved /
-- Posted / Cancelled, also the deleted ones), with everything
-- that belongs to them :
--   1. their POS / MFS / EMI / Check reconciliation rows
--   2. their ledger postings (VoucherEntries, also reversals)
--   3. their lines and payments, then the vouchers
--   4. their history (ActivityHistories)
--   5. the number counters : a type with no voucher left starts
--      again from 00001
--
-- KEPT : a voucher that another document still points to (a
-- Fixed Asset, a booking, an invoice, an EMI collection, a
-- payroll ...) stays, with its postings, so that document is not
-- broken. The Messages tab lists them (table.column : rows). To
-- remove those too, delete that document's data first with its
-- own script, then run this again.
--
-- NOT touched : the postings of sales invoices, purchases, stock
-- and other documents, ledgers, customers.
--
-- It stops and changes nothing when a receipt / payment is
-- already settled, cleared or rejected in a Reconciliation (set
-- v_force to true below to delete anyway).
--
-- Run the whole script (F5). Re-runnable. ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_force   boolean := false;

    v_nos     text[];
    v_keep    text[] := '{}';
    v_hit     text[];
    v_rv      bigint[];
    v_pv      bigint[];
    v_jv      bigint[];
    v_ft      bigint[] := '{}';
    v_has_ft  boolean := to_regclass('public."FundTransfer"') IS NOT NULL;
    v_found   text := '';
    v_count   bigint;
    n         bigint;
    t         text;
    c         record;
BEGIN
    IF to_regclass('public."ReceiptVoucher"') IS NULL
       OR to_regclass('public."PaymentVoucher"') IS NULL
       OR to_regclass('public."JournalVoucher"') IS NULL
       OR to_regclass('public."VoucherEntries"') IS NULL THEN
        RAISE EXCEPTION 'Voucher tables not found - nothing changed.';
    END IF;

    -- ---- every voucher number --------------------------------
    SELECT COALESCE(array_agg(DISTINCT no), '{}') INTO v_nos
    FROM  (SELECT "VoucherNo" AS no FROM public."ReceiptVoucher"
           UNION ALL
           SELECT "VoucherNo" FROM public."PaymentVoucher"
           UNION ALL
           SELECT "VoucherNo" FROM public."JournalVoucher") x
    WHERE  COALESCE(no, '') <> '';

    IF v_has_ft THEN
        SELECT v_nos || COALESCE(array_agg(DISTINCT "VoucherNo"), '{}') INTO v_nos
        FROM   public."FundTransfer"
        WHERE  COALESCE("VoucherNo", '') <> '';
    END IF;

    -- ---- the ones another document points to : kept ----------
    FOR c IN
        SELECT col.table_name, col.column_name
        FROM   information_schema.columns col
        JOIN   information_schema.tables tab
               ON tab.table_schema = col.table_schema AND tab.table_name = col.table_name
        WHERE  col.table_schema = 'public'
        AND    tab.table_type = 'BASE TABLE'
        AND    col.data_type IN ('text', 'character varying')
        AND    col.column_name ILIKE '%VoucherNo%'
        AND    col.table_name NOT IN ('ReceiptVoucher', 'ReceiptVoucherLines', 'ReceiptVoucherPayments',
                                      'PaymentVoucher', 'PaymentVoucherLines', 'PaymentVoucherPayments',
                                      'JournalVoucher', 'JournalVoucherLines', 'VoucherEntries',
                                      'FundTransfer', 'FundTransferLines')
        AND    col.table_name NOT ILIKE '%Reconciliation%'
        ORDER  BY col.table_name, col.column_name
    LOOP
        EXECUTE format('SELECT COALESCE(array_agg(DISTINCT %I), ''{}''), count(*) FROM public.%I WHERE %I = ANY ($1)',
                       c.column_name, c.table_name, c.column_name)
        INTO  v_hit, v_count
        USING v_nos;

        IF v_count > 0 THEN
            v_keep  := v_keep || v_hit;
            v_found := v_found || format('%s.%s : %s; ', c.table_name, c.column_name, v_count);
        END IF;
    END LOOP;

    IF v_found <> '' THEN
        RAISE NOTICE 'KEPT (another document points to them) -> %', v_found;
    END IF;

    -- ---- what goes -------------------------------------------
    SELECT COALESCE(array_agg(x), '{}') INTO v_nos
    FROM   unnest(v_nos) x
    WHERE  NOT (x = ANY (v_keep));

    SELECT COALESCE(array_agg("ReceiptVoucherId"), '{}') INTO v_rv
    FROM   public."ReceiptVoucher" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));

    SELECT COALESCE(array_agg("PaymentVoucherId"), '{}') INTO v_pv
    FROM   public."PaymentVoucher" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));

    SELECT COALESCE(array_agg("JournalVoucherId"), '{}') INTO v_jv
    FROM   public."JournalVoucher" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));

    IF v_has_ft THEN
        SELECT COALESCE(array_agg("FundTransferId"), '{}') INTO v_ft
        FROM   public."FundTransfer" WHERE NOT (COALESCE("VoucherNo", '') = ANY (v_keep));
    END IF;

    -- ---- guard + 1. reconciliation rows ----------------------
    FOREACH t IN ARRAY ARRAY['Pos', 'Mfs', 'Emi', 'Check']
    LOOP
        IF to_regclass(format('public.%I', t || 'Reconciliations')) IS NULL THEN
            CONTINUE;
        END IF;

        EXECUTE format('SELECT count(*) FROM public.%I WHERE "SourceVoucherNo" = ANY ($1) AND "Status" <> ''Pending''',
                       t || 'Reconciliations')
        INTO  v_count
        USING v_nos;

        IF v_count > 0 AND NOT v_force THEN
            RAISE EXCEPTION '% voucher payment(s) are already worked on in % Reconciliation (not Pending) - nothing changed.', v_count, upper(t);
        END IF;

        IF to_regclass(format('public.%I', t || 'ReconciliationHistory')) IS NOT NULL THEN
            EXECUTE format('DELETE FROM public.%I h USING public.%I x WHERE h.%I = x.%I AND x."SourceVoucherNo" = ANY ($1)',
                           t || 'ReconciliationHistory', t || 'Reconciliations',
                           t || 'ReconciliationId', t || 'ReconciliationId')
            USING v_nos;
        END IF;

        EXECUTE format('DELETE FROM public.%I WHERE "SourceVoucherNo" = ANY ($1)', t || 'Reconciliations')
        USING v_nos;

        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '%Reconciliations : %', t, n;
    END LOOP;

    -- ---- 2. ledger postings ----------------------------------
    DELETE FROM public."VoucherEntries"
    WHERE  ("VoucherType" IN ('RV', 'PV', 'JV', 'FT') OR "VoucherNo" = ANY (v_nos))
    AND    NOT ("VoucherNo" = ANY (v_keep));

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VoucherEntries : %', n;

    -- ---- 3. lines, payments, vouchers ------------------------
    DELETE FROM public."ReceiptVoucherLines"    WHERE "ReceiptVoucherId" = ANY (v_rv);
    DELETE FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY (v_rv);
    DELETE FROM public."ReceiptVoucher"         WHERE "ReceiptVoucherId" = ANY (v_rv);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ReceiptVoucher : %', n;

    DELETE FROM public."PaymentVoucherLines" WHERE "PaymentVoucherId" = ANY (v_pv);

    IF to_regclass('public."PaymentVoucherPayments"') IS NOT NULL THEN
        DELETE FROM public."PaymentVoucherPayments" WHERE "PaymentVoucherId" = ANY (v_pv);
    END IF;

    DELETE FROM public."PaymentVoucher" WHERE "PaymentVoucherId" = ANY (v_pv);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'PaymentVoucher : %', n;

    DELETE FROM public."JournalVoucherLines" WHERE "JournalVoucherId" = ANY (v_jv);
    DELETE FROM public."JournalVoucher"      WHERE "JournalVoucherId" = ANY (v_jv);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'JournalVoucher : %', n;

    IF v_has_ft THEN
        IF to_regclass('public."FundTransferLines"') IS NOT NULL THEN
            DELETE FROM public."FundTransferLines" WHERE "FundTransferId" = ANY (v_ft);
        END IF;

        DELETE FROM public."FundTransfer" WHERE "FundTransferId" = ANY (v_ft);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'FundTransfer : %', n;
    END IF;

    -- ---- 4. history ------------------------------------------
    IF to_regclass('public."ActivityHistories"') IS NOT NULL THEN
        DELETE FROM public."ActivityHistories"
        WHERE  ("EntityName" = 'ReceiptVoucher' AND "EntityId" = ANY (v_rv))
        OR     ("EntityName" = 'PaymentVoucher' AND "EntityId" = ANY (v_pv))
        OR     ("EntityName" = 'JournalVoucher' AND "EntityId" = ANY (v_jv))
        OR     ("EntityName" = 'FundTransfer'   AND "EntityId" = ANY (v_ft));

        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ActivityHistories : %', n;
    END IF;

    -- ---- 5. number counters (only a type with nothing left) ---
    IF NOT EXISTS (SELECT 1 FROM public."ReceiptVoucher") THEN
        DELETE FROM public."VoucherSequences" WHERE "Prefix" = 'RV';
        RAISE NOTICE 'RV numbers start from 00001';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public."PaymentVoucher") THEN
        DELETE FROM public."VoucherSequences" WHERE "Prefix" = 'PV';
        RAISE NOTICE 'PV numbers start from 00001';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public."JournalVoucher") THEN
        DELETE FROM public."VoucherSequences" WHERE "Prefix" = 'JV';
        RAISE NOTICE 'JV numbers start from 00001';
    ELSE
        RAISE NOTICE 'JV numbers continue (journals were kept)';
    END IF;

    IF v_has_ft AND NOT EXISTS (SELECT 1 FROM public."FundTransfer") THEN
        DELETE FROM public."VoucherSequences" WHERE "Prefix" = 'FT';
        RAISE NOTICE 'FT numbers start from 00001';
    END IF;
END $$;

COMMIT;

SELECT (SELECT count(*) FROM public."ReceiptVoucher") AS "Receipt Vouchers left",
       (SELECT count(*) FROM public."PaymentVoucher") AS "Payment Vouchers left",
       (SELECT count(*) FROM public."JournalVoucher") AS "Journal Vouchers left",
       (SELECT count(*) FROM public."FundTransfer") AS "Fund Transfers left",
       (SELECT count(*) FROM public."VoucherEntries" WHERE "VoucherType" IN ('RV', 'PV', 'JV', 'FT')) AS "Their postings left",
       (SELECT count(*) FROM public."VoucherEntries") AS "All postings left";
