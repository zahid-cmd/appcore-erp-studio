ROLLBACK;

/*===============================================================
  Delete EVERY Sales Invoice - MB with everything the invoices
  made, and put the bikes and stock back as before the sale.
  (owner 2026-11-23, after the EMI tests. Newer copy of
  Delete_SalesInvoicesMb_All.sql : also clears the registration
  profiles, the pending reconciliation rows, and frees the
  bookings / quotations the invoices were made from.)

  FOR A TEST DATABASE ONLY. Never run it on a client's live data.

  DELETES (rows of these invoices only) :
    VoucherEntries        invoice journals, receipt voucher
                          journals, registration reversal journals
    ReceiptVoucher (+ ReceiptVoucherLines, ReceiptVoucherPayments)
    Check / MFS / POS / EMI reconciliation rows of the receipts;
                          for MFS / POS / EMI also the settled /
                          rejected ones, with their settlement
                          vouchers and journals
    StockMovements / StockAllocations of the sale
    VatRegister           sale VAT rows
    BikeDeliveries (+ answers), SalesWarrantyRecords (+ parts)
    RegistrationProfiles  made by the invoices (Pending /
                          Processing / Cancelled only)
    CustomerFiles         the files made by the invoices
    ActivityHistories     of the invoices, files and profiles
    SalesInvoicesMb (+ Lines, Payments)
  PUTS BACK :
    StockBatches          quantity on hand, quantity out and value
                          (Closed -> OnHand)
    MotorBikeUnits        Sold -> InStock
    Bookings / SalesQuotations converted to these invoices :
                          Converted -> Open (they are kept)

  STOPS, CHANGING NOTHING, when :
    - a customer file has a name transfer or a fee collected
    - a registration profile went past Processing
    - a check of a receipt is already cleared / dishonoured
    - a settlement voucher also holds a receipt of something
      that is not one of these sales
    - a Price Adjustment was released by an invoice
    - anything else still refers to an invoice / receipt number
      after the delete (a Sales Return, for example)

  Numbers : the next MB invoice is ...-00001 again; receipt
  vouchers go back to the highest number still in use.
  Customers are kept. Sales Invoices - SP / AC are
  not touched.

  One transaction : any error and nothing changes.
  TAKE A BACKUP FIRST (pg_dump). Run the whole script (F5).
  ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_ids      bigint[];
    v_line_ids bigint[];
    v_unit_ids bigint[];
    v_nos      text[];
    v_rvs      text[];
    v_rv_ids   bigint[];
    v_docs     text[];
    v_like     text[];
    v_file_ids bigint[];
    v_reg_ids  bigint[];
    v_jvs      text[];
    v_tab      text;
    v_set      text[];
    v_bad      text;
    v_hits     bigint;
    v_col      record;
    n          integer;
BEGIN
    -- ---------- The invoices ----------
    SELECT array_agg(h."SalesInvoiceId"),
           array_agg(h."InvoiceNo") FILTER (WHERE COALESCE(h."InvoiceNo", '') <> ''),
           array_agg(h."ReceiptVoucherNo") FILTER (WHERE COALESCE(h."ReceiptVoucherNo", '') <> '')
    INTO   v_ids, v_nos, v_rvs
    FROM   public."SalesInvoicesMb" h;

    IF v_ids IS NULL THEN
        RAISE NOTICE 'No MB sales invoices - nothing to do.';
        RETURN;
    END IF;

    v_nos  := COALESCE(v_nos, ARRAY[]::text[]);
    v_rvs  := COALESCE(v_rvs, ARRAY[]::text[]);

    -- Registration reversal journals of cancelled invoices
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'SalesInvoicesMb'
               AND   column_name = 'RegistrationReversalNo') THEN
        EXECUTE 'SELECT array_agg("RegistrationReversalNo") FROM public."SalesInvoicesMb" WHERE COALESCE("RegistrationReversalNo", '''') <> '''''
        INTO v_jvs;
    END IF;

    v_jvs  := COALESCE(v_jvs, ARRAY[]::text[]);
    v_docs := v_nos || v_rvs || v_jvs;

    -- SIMB-.../1 (customer files) and REG-SIMB-.../1 (registration
    -- profiles)
    SELECT array_agg(p) INTO v_like
    FROM  (SELECT x || '/%' AS p FROM unnest(v_nos) x
           UNION ALL
           SELECT 'REG-' || x || '/%' FROM unnest(v_nos) x) q;
    v_like := COALESCE(v_like, ARRAY[]::text[]);

    RAISE NOTICE 'Invoices to delete (%): %', cardinality(v_nos), array_to_string(v_nos, ', ');
    RAISE NOTICE 'Receipt vouchers to delete (%): %', cardinality(v_rvs), array_to_string(v_rvs, ', ');

    SELECT array_agg(l."SalesInvoiceLineId"), array_agg(l."MotorBikeUnitId") FILTER (WHERE l."MotorBikeUnitId" IS NOT NULL)
    INTO   v_line_ids, v_unit_ids
    FROM   public."SalesInvoicesMbLines" l
    WHERE  l."SalesInvoiceId" = ANY (v_ids);

    v_line_ids := COALESCE(v_line_ids, ARRAY[]::bigint[]);
    v_unit_ids := COALESCE(v_unit_ids, ARRAY[]::bigint[]);

    SELECT array_agg(r."ReceiptVoucherId")
    INTO   v_rv_ids
    FROM   public."ReceiptVoucher" r
    WHERE  r."VoucherNo" = ANY (v_rvs);

    v_rv_ids := COALESCE(v_rv_ids, ARRAY[]::bigint[]);

    IF to_regclass('public."CustomerFiles"') IS NOT NULL THEN
        SELECT array_agg(f."CustomerFileId")
        INTO   v_file_ids
        FROM   public."CustomerFiles" f
        WHERE  f."SalesInvoiceNo" = ANY (v_nos) OR f."CustomerFileNo" LIKE ANY (v_like);
    END IF;

    v_file_ids := COALESCE(v_file_ids, ARRAY[]::bigint[]);

    IF to_regclass('public."RegistrationProfiles"') IS NOT NULL THEN
        SELECT array_agg(p."RegistrationProfileId")
        INTO   v_reg_ids
        FROM   public."RegistrationProfiles" p
        WHERE  p."SalesInvoiceNo" = ANY (v_nos) OR p."ProfileNo" LIKE ANY (v_like);
    END IF;

    v_reg_ids := COALESCE(v_reg_ids, ARRAY[]::bigint[]);

    -- ---------- Guards ----------

    IF cardinality(v_reg_ids) > 0 THEN
        SELECT string_agg(p."ProfileNo" || ' (' || p."Status" || ')', ', ')
        INTO   v_bad
        FROM   public."RegistrationProfiles" p
        WHERE  p."RegistrationProfileId" = ANY (v_reg_ids)
        AND    p."Status" NOT IN ('Pending', 'Processing', 'Cancelled');

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'Registration profile(s) already past Processing : % - nothing changed. Tell Claude.', v_bad;
        END IF;

        FOR v_col IN
            SELECT c.table_name
            FROM   information_schema.columns c
            JOIN   information_schema.tables t
                   ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
            WHERE  c.table_schema = 'public'
            AND    c.column_name = 'RegistrationProfileId'
            AND    c.table_name <> 'RegistrationProfiles'
        LOOP
            EXECUTE format('SELECT count(*) FROM public.%I WHERE "RegistrationProfileId" = ANY ($1)', v_col.table_name)
            INTO v_hits USING v_reg_ids;

            IF v_hits > 0 THEN
                RAISE EXCEPTION '% row(s) of % still use these registration profiles - nothing changed. Tell Claude.',
                    v_hits, v_col.table_name;
            END IF;
        END LOOP;
    END IF;

    -- Reconciliation rows of the receipts : Pending ones go with
    -- the receipt; a settled / rejected one stops the script
    FOREACH v_tab IN ARRAY ARRAY['Check', 'Mfs', 'Pos', 'Emi']
    LOOP
        IF to_regclass(format('public.%I', v_tab || 'Reconciliations')) IS NULL
           OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = v_tab || 'Reconciliations'
                          AND   column_name = 'SourceVoucherNo')
           OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = v_tab || 'Reconciliations'
                          AND   column_name = 'Status') THEN
            CONTINUE;
        END IF;

        IF v_tab <> 'Check'
           AND to_regclass(format('public.%I', v_tab || 'ReconciliationHistory')) IS NOT NULL
           AND to_regclass(format('public.%I', v_tab || 'ReconciliationVouchers')) IS NOT NULL
           AND to_regclass(format('public.%I', v_tab || 'ReconciliationVoucherLines')) IS NOT NULL
           AND (SELECT count(*) FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = v_tab || 'Reconciliations'
                AND   column_name IN ('SettlementVoucherNo', 'RejectVoucherNo')) = 2 THEN

            -- MFS / POS / EMI : a settled or rejected row goes too,
            -- with its settlement / reject voucher and that
            -- voucher's journal (also vouchers reversed earlier)
            EXECUTE format('SELECT array_agg(DISTINCT x)
                            FROM  (SELECT r."SettlementVoucherNo" AS x FROM public.%1$I r WHERE r."SourceVoucherNo" = ANY ($1)
                                   UNION ALL
                                   SELECT r."RejectVoucherNo" FROM public.%1$I r WHERE r."SourceVoucherNo" = ANY ($1)
                                   UNION ALL
                                   SELECT h."VoucherNo" FROM public.%2$I h JOIN public.%1$I r ON r.%3$I = h.%3$I
                                   WHERE  r."SourceVoucherNo" = ANY ($1)) q
                            WHERE COALESCE(x, '''') <> ''''',
                           v_tab || 'Reconciliations', v_tab || 'ReconciliationHistory', v_tab || 'ReconciliationId')
            INTO v_set USING v_rvs;

            v_set := COALESCE(v_set, ARRAY[]::text[]);

            -- a voucher that also settled a receipt of something else
            -- (not a sale deleted here) : stop
            EXECUTE format('SELECT string_agg(DISTINCT x, '', '')
                            FROM  (SELECT r."SourceVoucherNo" AS x FROM public.%1$I r
                                   WHERE  (r."SettlementVoucherNo" = ANY ($2) OR r."RejectVoucherNo" = ANY ($2))
                                   UNION ALL
                                   SELECT r."SourceVoucherNo" FROM public.%2$I h JOIN public.%1$I r ON r.%3$I = h.%3$I
                                   WHERE  h."VoucherNo" = ANY ($2)) q
                            WHERE NOT (x = ANY ($1))',
                           v_tab || 'Reconciliations', v_tab || 'ReconciliationHistory', v_tab || 'ReconciliationId')
            INTO v_bad USING v_rvs, v_set;

            IF v_bad IS NOT NULL THEN
                RAISE EXCEPTION '% reconciliation voucher(s) % also hold other receipts : % - nothing changed. Tell Claude.',
                    upper(v_tab), array_to_string(v_set, ', '), v_bad;
            END IF;

            IF cardinality(v_set) > 0 THEN
                RAISE NOTICE '% reconciliation vouchers to delete : %', upper(v_tab), array_to_string(v_set, ', ');

                EXECUTE format('DELETE FROM public.%1$I l USING public.%2$I v
                                WHERE l.%3$I = v.%3$I AND v."VoucherNo" = ANY ($1)',
                               v_tab || 'ReconciliationVoucherLines', v_tab || 'ReconciliationVouchers',
                               v_tab || 'ReconciliationVoucherId')
                USING v_set;

                EXECUTE format('DELETE FROM public.%I WHERE "VoucherNo" = ANY ($1)', v_tab || 'ReconciliationVouchers')
                USING v_set;

                IF to_regclass(format('public.%I', v_tab || 'AutoSettlementRuns')) IS NOT NULL
                   AND EXISTS (SELECT 1 FROM information_schema.columns
                               WHERE table_schema = 'public' AND table_name = v_tab || 'AutoSettlementRuns'
                               AND   column_name = 'VoucherNo') THEN
                    EXECUTE format('DELETE FROM public.%I WHERE "VoucherNo" = ANY ($1)', v_tab || 'AutoSettlementRuns')
                    USING v_set;
                END IF;

                -- their journals go with the invoice journals below
                v_docs := v_docs || v_set;
            END IF;
        ELSE
            EXECUTE format('SELECT string_agg("SourceVoucherNo" || '' ('' || "Status" || '')'', '', '')
                            FROM public.%I WHERE "SourceVoucherNo" = ANY ($1) AND "Status" <> ''Pending''',
                           v_tab || 'Reconciliations')
            INTO v_bad USING v_rvs;

            IF v_bad IS NOT NULL THEN
                RAISE EXCEPTION '% reconciliation already done for : % - undo it first. Nothing changed.', upper(v_tab), v_bad;
            END IF;
        END IF;

        -- the activity history of the rows
        EXECUTE format('DELETE FROM public."ActivityHistories" a USING public.%I r
                        WHERE a."EntityName" = $2 AND a."EntityId" = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                       v_tab || 'Reconciliations', v_tab || 'ReconciliationId')
        USING v_rvs, v_tab || 'Reconciliations';

        IF to_regclass(format('public.%I', v_tab || 'ReconciliationHistory')) IS NOT NULL THEN
            EXECUTE format('DELETE FROM public.%I h USING public.%I r
                            WHERE h.%I = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                           v_tab || 'ReconciliationHistory', v_tab || 'Reconciliations',
                           v_tab || 'ReconciliationId', v_tab || 'ReconciliationId')
            USING v_rvs;
        END IF;

        EXECUTE format('DELETE FROM public.%I WHERE "SourceVoucherNo" = ANY ($1)', v_tab || 'Reconciliations')
        USING v_rvs;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '% reconciliation rows : %', upper(v_tab), n;
    END LOOP;

    IF cardinality(v_file_ids) > 0 THEN
        IF to_regclass('public."CustomerFileNameTransfers"') IS NOT NULL
           AND EXISTS (SELECT 1 FROM public."CustomerFileNameTransfers" WHERE "CustomerFileId" = ANY (v_file_ids)) THEN
            RAISE EXCEPTION 'A customer file of these invoices has a name transfer - nothing changed.';
        END IF;

        IF to_regclass('public."CustomerFileFees"') IS NOT NULL
           AND EXISTS (SELECT 1 FROM public."CustomerFileFees" WHERE "CustomerFileId" = ANY (v_file_ids)) THEN
            RAISE EXCEPTION 'A customer file of these invoices has a fee collected - nothing changed.';
        END IF;
    END IF;

    -- Any table (other than the ones cleaned here) pointing at the
    -- files or receipt payments by id
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.column_name IN ('CustomerFileId', 'ReceiptVoucherId', 'ReceiptVoucherPaymentId')
        AND    c.table_name NOT IN ('CustomerFiles', 'ReceiptVoucher', 'ReceiptVoucherPayments', 'ReceiptVoucherLines', 'SalesInvoicesMb', 'RegistrationProfiles')
    LOOP
        IF v_col.column_name = 'CustomerFileId' THEN
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_file_ids;
        ELSIF v_col.column_name = 'ReceiptVoucherId' THEN
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_rv_ids;
        ELSE
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I IN (SELECT "ReceiptVoucherPaymentId" FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY ($1))',
                           v_col.table_name, v_col.column_name)
            INTO v_hits USING v_rv_ids;
        END IF;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still use these customer files / receipts - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    IF to_regclass('public."PriceAdjustmentReleases"') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public."PriceAdjustmentReleases" WHERE "SourceNo" = ANY (v_nos)) THEN
        RAISE EXCEPTION 'An invoice released a Price Adjustment - nothing changed. Tell Claude.';
    END IF;

    -- ---------- Stock back to the batches ----------

    CREATE TEMP TABLE tmp_si_back ON COMMIT DROP AS
    SELECT m."StockBatchId" AS batch_id,
           sum(m."QuantityOut" - m."QuantityIn") AS qty,
           sum(CASE WHEN m."QuantityOut" > 0 THEN m."Value" ELSE -m."Value" END) AS val
    FROM   public."StockMovements" m
    WHERE  m."DocumentNo" = ANY (v_nos)
    GROUP  BY m."StockBatchId";

    UPDATE public."StockBatches" b
    SET    "QuantityOnHand" = b."QuantityOnHand" + t.qty,
           "QuantityOut"    = b."QuantityOut" - t.qty,
           "RemainingValue" = b."RemainingValue" + t.val,
           "Status"         = CASE WHEN b."Status" = 'Closed' AND b."QuantityOnHand" + t.qty > 0 THEN 'OnHand' ELSE b."Status" END,
           "ModifiedDate"   = now()
    FROM   tmp_si_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockBatches given back : %', n;

    DELETE FROM public."StockMovements" WHERE "DocumentNo" = ANY (v_nos);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockMovements : %', n;

    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        DELETE FROM public."StockAllocations"
        WHERE  "DocumentId" = ANY (v_ids) AND "DocumentLineId" = ANY (v_line_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockAllocations : %', n;
    END IF;

    -- ---------- Bikes back in stock ----------

    IF cardinality(v_unit_ids) > 0 THEN
        UPDATE public."MotorBikeUnits"
        SET    "Status" = 'InStock', "ModifiedDate" = now()
        WHERE  "MotorBikeUnitId" = ANY (v_unit_ids)
        AND    "Status" <> 'InStock';
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MotorBikeUnits back in stock : %', n;
    END IF;

    -- ---------- Journals, VAT, receipts ----------

    DELETE FROM public."VoucherEntries" WHERE "VoucherNo" = ANY (v_docs);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VoucherEntries : %', n;

    DELETE FROM public."VatRegister" WHERE "DocumentNo" = ANY (v_nos);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VatRegister : %', n;

    IF cardinality(v_rv_ids) > 0 THEN
        DELETE FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ReceiptVoucherPayments : %', n;

        IF to_regclass('public."ReceiptVoucherLines"') IS NOT NULL THEN
            DELETE FROM public."ReceiptVoucherLines" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ReceiptVoucherLines : %', n;
        END IF;

        DELETE FROM public."ReceiptVoucher" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ReceiptVoucher : %', n;
    END IF;

    -- ---------- Deliveries, warranty, customer files ----------

    IF to_regclass('public."SalesWarrantyRecords"') IS NOT NULL THEN
        IF to_regclass('public."SalesWarrantyRecordParts"') IS NOT NULL THEN
            DELETE FROM public."SalesWarrantyRecordParts" p
            USING  public."SalesWarrantyRecords" r
            WHERE  p."SalesWarrantyRecordId" = r."SalesWarrantyRecordId"
            AND    r."SalesInvoiceNo" = ANY (v_nos);
        END IF;

        DELETE FROM public."SalesWarrantyRecords" WHERE "SalesInvoiceNo" = ANY (v_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesWarrantyRecords : %', n;
    END IF;

    IF to_regclass('public."BikeDeliveries"') IS NOT NULL THEN
        IF to_regclass('public."BikeDeliveryAnswers"') IS NOT NULL THEN
            DELETE FROM public."BikeDeliveryAnswers" a
            USING  public."BikeDeliveries" d
            WHERE  a."BikeDeliveryId" = d."BikeDeliveryId"
            AND    d."SalesInvoiceId" = ANY (v_ids);
        END IF;

        DELETE FROM public."BikeDeliveries" WHERE "SalesInvoiceId" = ANY (v_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'BikeDeliveries : %', n;
    END IF;

    IF cardinality(v_reg_ids) > 0 THEN
        DELETE FROM public."RegistrationProfiles" WHERE "RegistrationProfileId" = ANY (v_reg_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RegistrationProfiles : %', n;
    END IF;

    -- ---------- Bookings / quotations the invoices came from ----------

    FOREACH v_tab IN ARRAY ARRAY['Bookings', 'SalesQuotations']
    LOOP
        IF to_regclass(format('public.%I', v_tab)) IS NOT NULL
           AND (SELECT count(*) FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = v_tab
                AND   column_name IN ('Status', 'SalesInvoiceId', 'SalesInvoiceNo', 'ConvertedDate')) = 4 THEN
            EXECUTE format('UPDATE public.%I
                            SET "Status" = CASE WHEN "Status" = ''Converted'' THEN ''Open'' ELSE "Status" END,
                                "SalesInvoiceId" = NULL, "SalesInvoiceNo" = '''', "ConvertedDate" = NULL
                            WHERE "SalesInvoiceNo" = ANY ($1)', v_tab)
            USING v_nos;
            GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE '% set back to Open : %', v_tab, n;
        END IF;
    END LOOP;

    IF cardinality(v_file_ids) > 0 THEN
        DELETE FROM public."CustomerFiles" WHERE "CustomerFileId" = ANY (v_file_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'CustomerFiles : %', n;
    END IF;

    -- ---------- History ----------

    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'SalesInvoicesMB' AND "EntityId" = ANY (v_ids))
    OR     ("EntityName" = 'CustomerFile' AND "EntityId" = ANY (v_file_ids))
    OR     ("EntityName" = 'RegistrationProfile' AND "EntityId" = ANY (v_reg_ids))
    OR     "ActivityDescription" = ANY (v_docs)
    OR     "ActivityDescription" LIKE ANY (v_like);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'ActivityHistories : %', n;

    -- ---------- The invoices ----------

    DELETE FROM public."SalesInvoicesMbPayments" WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesMbPayments : %', n;

    DELETE FROM public."SalesInvoicesMbLines" WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesMbLines : %', n;

    DELETE FROM public."SalesInvoicesMb" WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesMb : %', n;

    -- ---------- Nothing may still refer to them ----------

    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('character varying', 'text', 'character')
    LOOP
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1) OR %I LIKE ANY ($2)',
                       v_col.table_name, v_col.column_name, v_col.column_name)
        INTO v_hits USING v_docs, v_like;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still refer to these invoices / receipts - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    -- ---------- Numbers ----------
    -- SIMB : no invoice left, so the next one is ...-00001 again.
    -- RV   : back to the highest receipt voucher that still exists
    --        (other receipts keep their numbers).

    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences" s
        SET    "LastNumber"   = COALESCE(
                   (
                       SELECT max(substring(d.no FROM '([0-9]+)$')::integer)
                       FROM
                       (
                           SELECT h."InvoiceNo" AS no FROM public."SalesInvoicesMb" h WHERE s."Prefix" = 'SIMB'
                           UNION ALL
                           SELECT r."VoucherNo" FROM public."ReceiptVoucher" r WHERE s."Prefix" = 'RV'
                       ) d
                       WHERE d.no LIKE s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                                       || lpad(s."PeriodMonth"::text, 2, '0') || '-%'
                   ), 0),
               "ModifiedDate" = now()
        WHERE  s."Prefix" IN ('SIMB', 'RV');
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters reset (SIMB, RV) : %', n;
    END IF;

    RAISE NOTICE 'Done : all MB sales invoices deleted, bikes and stock back, numbers reset.';
END $$;

-- Check : no MB invoice left; the bikes are back in stock
SELECT count(*) AS "MB invoices left" FROM public."SalesInvoicesMb";

COMMIT;
