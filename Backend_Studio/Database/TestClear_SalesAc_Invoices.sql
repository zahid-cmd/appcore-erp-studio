ROLLBACK;

/*===============================================================
  TestClear_SalesAc_Invoices.sql   (owner 2026-11-30)

  Clears the TEST database so that Sales Invoices - Accessories
  can be tested again. Run it again after every test.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  DELETES :
    every Sales Invoice - Accessories (+ lines, payments),
    their Sales Returns, their Receipt Vouchers, the postings of
    all of them, their print logs, terms and history.

  PUTS BACK :
    the stock of the batches (quantity and value), Price Adjustment
    releases, the number counters SIAC / SRAC / RV.

  KEPT :
    everything else : purchases, receivings, stock, customers,
    products, setup, Sales - MB / SP, Service, other vouchers.

  STOPS, CHANGING NOTHING, when :
    - a receipt of these invoices is already settled / cleared in a
      reconciliation (POS / MFS / Check / EMI)
    - anything still refers to a deleted number after the delete
      (an EMI claim sheet, a VAT challan ...)
  The message says what stopped it : tell Claude.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_ids      bigint[];
    v_pubs     uuid[];
    v_nos      text[];
    v_ret_ids  bigint[] := ARRAY[]::bigint[];
    v_ret_nos  text[]   := ARRAY[]::text[];
    v_rv_nos   text[]   := ARRAY[]::text[];
    v_rv_ids   bigint[] := ARRAY[]::bigint[];
    v_stock    text[];
    v_docs     text[];
    v_tab      text;
    v_a        text;
    v_b        text;
    v_bad      text;
    v_hits     bigint;
    v_col      record;
    n          bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================
    SELECT COALESCE(array_agg(h."SalesInvoiceId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(h."PublicId"), ARRAY[]::uuid[]),
           COALESCE(array_agg(h."InvoiceNo") FILTER (WHERE COALESCE(h."InvoiceNo", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_pubs, v_nos
    FROM   public."SalesInvoicesAc" h;

    RAISE NOTICE 'Sales Invoices - Accessories : %', cardinality(v_ids);

    -- ---------- Sales returns ----------
    SELECT COALESCE(array_agg(DISTINCT r."SalesReturnId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> ''), ARRAY[]::text[])
    INTO   v_ret_ids, v_ret_nos
    FROM   public."SalesReturns" r
    CROSS  JOIN LATERAL (VALUES (r."ReturnNo"), (r."VoucherNo")) x(no)
    WHERE  r."SalesInvoiceNo" = ANY (v_nos) OR r."ProductType" = 'AC';

    -- ---------- Receipts of the invoices ----------
    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
    INTO   v_rv_nos
    FROM  (SELECT trim(regexp_split_to_table(COALESCE(h."ReceiptVoucherNo", ''), ',')) AS x
           FROM   public."SalesInvoicesAc" h
           UNION ALL
           SELECT e."VoucherNo"
           FROM   public."VoucherEntries" e
           WHERE  e."VoucherType" = 'RV' AND e."ReferenceNo" = ANY (v_nos)) q
    WHERE  COALESCE(x, '') <> '';

    SELECT COALESCE(array_agg(v."ReceiptVoucherId"), ARRAY[]::bigint[])
    INTO   v_rv_ids
    FROM   public."ReceiptVoucher" v
    WHERE  v."VoucherNo" = ANY (v_rv_nos);

    v_stock := v_nos || v_ret_nos;
    v_docs  := v_nos || v_ret_nos || v_rv_nos;

    RAISE NOTICE 'Sales returns : %   Receipt Vouchers : %', cardinality(v_ret_ids), cardinality(v_rv_ids);

    -- ===========================================================
    -- 2. Reconciliation rows of the receipts (pending ones go;
    --    a settled / cleared one stops the script)
    -- ===========================================================
    FOREACH v_tab IN ARRAY ARRAY['Pos', 'Mfs', 'Emi', 'Check']
    LOOP
        IF to_regclass(format('public.%I', v_tab || 'Reconciliations')) IS NULL THEN
            CONTINUE;
        END IF;

        IF v_tab = 'Check' THEN
            v_a := 'ClearingVoucherNo';
            v_b := 'DishonourVoucherNo';
        ELSE
            v_a := 'SettlementVoucherNo';
            v_b := 'RejectVoucherNo';
        END IF;

        EXECUTE format('SELECT string_agg(DISTINCT r."SourceVoucherNo", '', '')
                        FROM   public.%I r
                        WHERE  r."SourceVoucherNo" = ANY ($1)
                        AND    (COALESCE(r.%I, '''') <> '''' OR COALESCE(r.%I, '''') <> '''')',
                       v_tab || 'Reconciliations', v_a, v_b)
        INTO v_bad USING v_rv_nos;

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'Receipt(s) % are already settled / cleared in the % reconciliation - nothing changed. Tell Claude.', v_bad, upper(v_tab);
        END IF;

        IF to_regclass(format('public.%I', v_tab || 'ReconciliationHistory')) IS NOT NULL THEN
            EXECUTE format('DELETE FROM public.%I h USING public.%I r
                            WHERE h.%I = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                           v_tab || 'ReconciliationHistory', v_tab || 'Reconciliations',
                           v_tab || 'ReconciliationId', v_tab || 'ReconciliationId')
            USING v_rv_nos;
        END IF;

        EXECUTE format('DELETE FROM public."ActivityHistories" a USING public.%I r
                        WHERE a."EntityName" = $2 AND a."EntityId" = r.%I AND r."SourceVoucherNo" = ANY ($1)',
                       v_tab || 'Reconciliations', v_tab || 'ReconciliationId')
        USING v_rv_nos, v_tab || 'Reconciliations';

        EXECUTE format('DELETE FROM public.%I WHERE "SourceVoucherNo" = ANY ($1)', v_tab || 'Reconciliations')
        USING v_rv_nos;
        GET DIAGNOSTICS n = ROW_COUNT;

        IF n > 0 THEN
            RAISE NOTICE '% reconciliation rows : %', upper(v_tab), n;
        END IF;
    END LOOP;

    -- ===========================================================
    -- 3. Stock back
    -- ===========================================================
    IF to_regclass('public."PriceAdjustmentReleases"') IS NOT NULL
       AND to_regclass('public."PriceAdjustmentLines"') IS NOT NULL THEN
        UPDATE public."PriceAdjustmentLines" l
        SET    "ReleasedQuantity" = GREATEST(l."ReleasedQuantity" - t.qty, 0)
        FROM  (SELECT r."PriceAdjustmentLineId" AS line_id, sum(r."Quantity") AS qty
               FROM   public."PriceAdjustmentReleases" r
               WHERE  r."SourceType" = 'Sale' AND r."SourceNo" = ANY (v_nos)
               GROUP  BY r."PriceAdjustmentLineId") t
        WHERE  l."PriceAdjustmentLineId" = t.line_id;

        DELETE FROM public."PriceAdjustmentReleases"
        WHERE  "SourceType" = 'Sale' AND "SourceNo" = ANY (v_nos);
    END IF;

    DROP TABLE IF EXISTS tmp_tca_back;

    CREATE TEMP TABLE tmp_tca_back ON COMMIT DROP AS
    SELECT m."StockBatchId" AS batch_id,
           sum(m."QuantityOut" - m."QuantityIn") AS qty,
           sum(CASE WHEN m."QuantityOut" > 0 THEN m."Value" ELSE -m."Value" END) AS val
    FROM   public."StockMovements" m
    WHERE  m."DocumentNo" = ANY (v_stock)
    GROUP  BY m."StockBatchId";

    UPDATE public."StockBatches" b
    SET    "QuantityOnHand" = b."QuantityOnHand" + t.qty,
           "QuantityOut"    = b."QuantityOut" - t.qty,
           "RemainingValue" = b."RemainingValue" + t.val,
           "Status"         = CASE WHEN b."Status" = 'Closed' AND b."QuantityOnHand" + t.qty > 0 THEN 'OnHand' ELSE b."Status" END,
           "ModifiedDate"   = now()
    FROM   tmp_tca_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches given back : %', n;

    DELETE FROM public."StockMovements" WHERE "DocumentNo" = ANY (v_stock);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockMovements : %', n;

    DELETE FROM public."StockAllocations"
    WHERE  "DocumentType" = 'SIAC' AND "DocumentId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockAllocations : %', n;

    DELETE FROM public."VatRegister" WHERE "DocumentNo" = ANY (v_stock);

    -- ===========================================================
    -- 4. The documents
    -- ===========================================================
    IF cardinality(v_ret_ids) > 0 THEN
        DELETE FROM public."SalesReturnLines" WHERE "SalesReturnId" = ANY (v_ret_ids);

        DELETE FROM public."SalesReturns" WHERE "SalesReturnId" = ANY (v_ret_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesReturns : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'SalesReturnAC' AND "EntityId" = ANY (v_ret_ids);
    END IF;

    IF to_regclass('public."DocumentPrintLogs"') IS NOT NULL THEN
        DELETE FROM public."DocumentPrintLogs" WHERE "InvoiceNo" = ANY (v_nos);
    END IF;

    IF to_regclass('public."SalesWarrantyRecords"') IS NOT NULL THEN
        IF to_regclass('public."SalesWarrantyRecordParts"') IS NOT NULL THEN
            DELETE FROM public."SalesWarrantyRecordParts" p
            USING  public."SalesWarrantyRecords" r
            WHERE  p."SalesWarrantyRecordId" = r."SalesWarrantyRecordId"
            AND    r."SalesInvoiceNo" = ANY (v_nos);
        END IF;

        DELETE FROM public."SalesWarrantyRecords" WHERE "SalesInvoiceNo" = ANY (v_nos);
    END IF;

    IF to_regclass('public."DocumentTerms"') IS NOT NULL THEN
        DELETE FROM public."DocumentTerms"
        WHERE  "OperationCode" = 'SIAC' AND "DocumentPublicId" = ANY (v_pubs);
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'SalesInvoicesAC' AND "EntityId" = ANY (v_ids))
    OR     ("EntityName" = 'ReceiptVoucher' AND "EntityId" = ANY (v_rv_ids))
    OR     "ActivityDescription" = ANY (v_docs);

    -- ---------- The receipts ----------
    DELETE FROM public."ReceiptVoucherLines"    WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
    DELETE FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
    DELETE FROM public."ReceiptVoucher"         WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receipt Vouchers : %', n;

    -- ---------- The invoices ----------
    DELETE FROM public."SalesInvoicesAcPayments" WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesAcLines"    WHERE "SalesInvoiceId" = ANY (v_ids);
    DELETE FROM public."SalesInvoicesAc"         WHERE "SalesInvoiceId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'SalesInvoicesAc : %', n;

    -- ---------- The postings ----------
    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherNo" = ANY (v_docs)
    OR     "VoucherType" IN ('SIAC', 'SRAC');
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings : %', n;

    -- ===========================================================
    -- 5. Nothing may still refer to the deleted documents
    -- ===========================================================
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.data_type IN ('character varying', 'text', 'character')
    LOOP
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)',
                       v_col.table_name, v_col.column_name)
        INTO v_hits USING v_docs;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still refer to the deleted documents - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    -- ===========================================================
    -- 6. Numbers : SIAC / SRAC / RV go back to the highest number
    --    still in use (nothing left = starts at 00001)
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        DROP TABLE IF EXISTS tmp_tca_used;

        CREATE TEMP TABLE tmp_tca_used ON COMMIT DROP AS
        SELECT e."VoucherNo" AS no FROM public."VoucherEntries" e
        UNION
        SELECT "VoucherNo" FROM public."ReceiptVoucher"
        UNION
        SELECT "ReturnNo" FROM public."SalesReturns"
        UNION
        SELECT "InvoiceNo" FROM public."SalesInvoicesAc";

        UPDATE public."VoucherSequences" s
        SET    "LastNumber"   = COALESCE(
                   (
                       SELECT max(substring(d.no FROM '([0-9]+)$')::integer)
                       FROM   tmp_tca_used d
                       WHERE  d.no LIKE s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                                       || lpad(s."PeriodMonth"::text, 2, '0') || '-%'
                       AND    d.no ~ '^[A-Za-z]+-[0-9]+-[0-9]+-[0-9]+-[0-9]+$'
                   ), 0),
               "ModifiedDate" = now()
        WHERE  s."Prefix" IN ('SIAC', 'SRAC', 'RV');
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters set back : %', n;
    END IF;

    RAISE NOTICE 'Done : the Accessories invoices are cleared. Stock is back, numbers start again.';
END $$;

COMMIT;

-- Check : what is left (should be 0)
SELECT (SELECT count(*) FROM public."SalesInvoicesAc") AS "AC invoices left",
       (SELECT count(*) FROM public."VoucherEntries" WHERE "VoucherType" IN ('SIAC', 'SRAC')) AS "AC postings left";
