ROLLBACK;

/*===============================================================
  TestClear_PurchasesSp_All.sql   (owner 2026-12-16)

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  A clean restart of the spare parts and lubricants purchase
  side. Run TestClear_ServiceOperations.sql FIRST (it clears the
  job cards, service bills and counter sales that used this
  stock), then this script.

  DELETES (every row) :
    Purchase Orders - Spare Parts          (POSP)
    Purchases - Spare Parts & Lubricants   (PISP) with their lines
    Spare Parts & Lubricants Receiving     (RCSP)
    Purchase Returns - Spare Parts         (PRSP)
    Opening Stock - Spare Parts & Lubricants (2026-12-16)
    the stock batches these documents made, with their stock
    movements, MRP entries, Product Pricing lines and label print
    lines; the journals and VAT lines of all of them; their terms
    and history.
    The number counters POSP / PISP / RCSP / PRSP start again.

  KEPT :
    Opening Stock of Motor Bikes and Accessories, products,
    suppliers, shelves, all setup,
    Motor Bike and Accessories purchases and sales, every voucher.
    A Payment Voucher already paid to the supplier for one of
    these purchases is NOT deleted : the script lists it.

  STOPS, CHANGING NOTHING, when :
    - some of this stock was used by another document (a sale, a
      parts issue, a transfer, a price adjustment) : clear that
      first
    - anything else still refers to a deleted number
  The message says what stopped it : tell Claude.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_pur_ids   bigint[] := ARRAY[]::bigint[];
    v_pur_pubs  uuid[]   := ARRAY[]::uuid[];
    v_pur_nos   text[]   := ARRAY[]::text[];
    v_po_ids    bigint[] := ARRAY[]::bigint[];
    v_po_pubs   uuid[]   := ARRAY[]::uuid[];
    v_po_nos    text[]   := ARRAY[]::text[];
    v_rc_ids    bigint[] := ARRAY[]::bigint[];
    v_rc_nos    text[]   := ARRAY[]::text[];
    v_ret_ids   bigint[] := ARRAY[]::bigint[];
    v_ret_nos   text[]   := ARRAY[]::text[];
    v_op_ids    bigint[] := ARRAY[]::bigint[];
    v_op_nos    text[]   := ARRAY[]::text[];
    v_batch     bigint[] := ARRAY[]::bigint[];
    v_docs      text[];
    v_types     text[]   := ARRAY['POSP', 'PISP', 'RCSP', 'PRSP'];
    v_bad       text;
    v_hits      bigint;
    v_col       record;
    n           bigint;

    -- tables this script cleans itself (lower case)
    v_cleaned   text[] := ARRAY
    [
        'stockbatches', 'stockmovements', 'stockallocations',
        'sparepartslubricantsreceivinglines',
        'barcodeprintrunlines', 'productpricinglines'
    ];
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). Nothing changed.', current_database();
    END IF;

    IF to_regclass('public."PurchasesSp"') IS NULL
       OR to_regclass('public."PurchasesSpLines"') IS NULL
       OR to_regclass('public."SparePartsLubricantsReceiving"') IS NULL
       OR to_regclass('public."SparePartsLubricantsReceivingLines"') IS NULL
    THEN
        RAISE EXCEPTION 'A purchase / receiving table was not found - nothing changed. Tell Claude.';
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================
    SELECT COALESCE(array_agg(DISTINCT p."PurchaseId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(DISTINCT p."PublicId"), ARRAY[]::uuid[]),
           COALESCE(array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> ''), ARRAY[]::text[])
    INTO   v_pur_ids, v_pur_pubs, v_pur_nos
    FROM   public."PurchasesSp" p
    CROSS  JOIN LATERAL (VALUES (p."PurchaseNo"), (p."VoucherNo")) x(no);

    IF to_regclass('public."PurchaseOrdersSp"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(o."PurchaseOrderId"), ARRAY[]::bigint[]),
               COALESCE(array_agg(o."PublicId"), ARRAY[]::uuid[]),
               COALESCE(array_agg(o."OrderNo") FILTER (WHERE COALESCE(o."OrderNo", '') <> ''), ARRAY[]::text[])
        INTO   v_po_ids, v_po_pubs, v_po_nos
        FROM   public."PurchaseOrdersSp" o;
    END IF;

    SELECT COALESCE(array_agg(r."ReceivingId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(r."ReceivingNo") FILTER (WHERE COALESCE(r."ReceivingNo", '') <> ''), ARRAY[]::text[])
    INTO   v_rc_ids, v_rc_nos
    FROM   public."SparePartsLubricantsReceiving" r;

    IF to_regclass('public."PurchaseReturns"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(r."PurchaseReturnId"), ARRAY[]::bigint[]),
               COALESCE(array_agg(r."ReturnNo") FILTER (WHERE COALESCE(r."ReturnNo", '') <> ''), ARRAY[]::text[])
        INTO   v_ret_ids, v_ret_nos
        FROM   public."PurchaseReturns" r
        WHERE  r."PageType" = 'SP';
    END IF;

    IF to_regclass('public."OpeningStock"') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT o."OpeningStockId"), ARRAY[]::bigint[]),
               COALESCE(array_agg(DISTINCT x.no) FILTER (WHERE COALESCE(x.no, '') <> ''), ARRAY[]::text[])
        INTO   v_op_ids, v_op_nos
        FROM   public."OpeningStock" o
        CROSS  JOIN LATERAL (VALUES (o."OpeningNo"), (o."JournalNo")) x(no)
        WHERE  o."PageType" = 'SP';
    END IF;

    -- the stock batches of these purchases (by the purchase, and
    -- by what the receivings touched) and of the opening stock
    SELECT COALESCE(array_agg(DISTINCT id), ARRAY[]::bigint[]) INTO v_batch
    FROM  (SELECT b."StockBatchId" AS id
           FROM   public."StockBatches" b
           WHERE  b."SourceType" = 'Purchase' AND b."SourceNo" = ANY (v_pur_nos)
           UNION
           SELECT b."StockBatchId"
           FROM   public."StockBatches" b
           WHERE  b."SourceType" = 'Opening' AND b."ProductType" = 'SP' AND b."SourceId" = ANY (v_op_ids)
           UNION
           SELECT b."StockBatchId"
           FROM   public."StockBatches" b
           WHERE  b."SourceType" = 'Opening' AND b."SourceNo" = ANY (v_op_nos)
           UNION
           SELECT l."StockBatchId"
           FROM   public."SparePartsLubricantsReceivingLines" l
           WHERE  l."ReceivingId" = ANY (v_rc_ids) AND l."StockBatchId" > 0) q;

    v_docs := v_pur_nos || v_po_nos || v_rc_nos || v_ret_nos || v_op_nos;

    RAISE NOTICE 'Purchase Orders - SP : %   Purchases - SP : %   Receivings : %   Purchase Returns - SP : %   Opening Stock - SP : %   Stock batches : %',
        cardinality(v_po_ids), cardinality(v_pur_ids), cardinality(v_rc_ids), cardinality(v_ret_ids), cardinality(v_op_ids), cardinality(v_batch);

    -- ===========================================================
    -- 2. The stock must not be used by any other document
    -- ===========================================================
    SELECT string_agg(DISTINCT m."DocumentNo", ', ')
    INTO   v_bad
    FROM   public."StockMovements" m
    WHERE  m."StockBatchId" = ANY (v_batch)
    AND    NOT (COALESCE(m."DocumentNo", '') = ANY (v_docs))
    AND    NOT (COALESCE(m."DocumentType", '') = ANY (v_types));

    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'Other documents used this stock : % - run TestClear_ServiceOperations.sql first, or tell Claude - nothing changed.', v_bad;
    END IF;

    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        SELECT count(*) INTO v_hits
        FROM   public."StockAllocations" a
        WHERE  a."StockBatchId" = ANY (v_batch)
        AND    NOT (COALESCE(a."DocumentType", '') = ANY (v_types));

        IF v_hits > 0 THEN
            RAISE EXCEPTION 'This stock is allocated to % line(s) of other documents - run TestClear_ServiceOperations.sql first, or tell Claude - nothing changed.', v_hits;
        END IF;
    END IF;

    -- any other table still holding one of the batches
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.column_name = 'StockBatchId'
        AND    c.data_type IN ('bigint', 'integer')
        AND    NOT (lower(c.table_name) = ANY (v_cleaned))
        AND    NOT (lower(c.table_name) = 'purchasereturnlines')
    LOOP
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
        INTO v_hits USING v_batch;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still hold this stock - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    -- a payment already made to the supplier is kept : say so
    IF cardinality(v_pur_nos) > 0
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE  table_schema = 'public' AND table_name = 'VoucherEntries' AND column_name = 'ReferenceNo')
    THEN
        SELECT string_agg(DISTINCT e."VoucherNo", ', ')
        INTO   v_bad
        FROM   public."VoucherEntries" e
        WHERE  e."ReferenceNo" = ANY (v_pur_nos)
        AND    NOT (e."VoucherNo" = ANY (v_docs))
        AND    NOT (e."VoucherType" = ANY (v_types));

        IF v_bad IS NOT NULL THEN
            RAISE NOTICE 'NOTE : these vouchers were made against the deleted purchases and are KEPT : %. The supplier ledger will show them as paid ahead. Tell Claude.', v_bad;
        END IF;
    END IF;

    -- ===========================================================
    -- 3. What hangs on the batches
    -- ===========================================================
    IF to_regclass('public."BarcodePrintRunLines"') IS NOT NULL THEN
        DELETE FROM public."BarcodePrintRunLines" WHERE "StockBatchId" = ANY (v_batch);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Label print lines : %', n;

        IF to_regclass('public."BarcodePrintRuns"') IS NOT NULL THEN
            DELETE FROM public."BarcodePrintRuns" r
            WHERE  NOT EXISTS (SELECT 1 FROM public."BarcodePrintRunLines" l
                               WHERE l."BarcodePrintRunId" = r."BarcodePrintRunId");
        END IF;
    END IF;

    -- Product Pricing lines of these batches go; a pricing
    -- document left with no line goes too
    IF to_regclass('public."ProductPricingLines"') IS NOT NULL
       AND to_regclass('public."ProductPricing"') IS NOT NULL
    THEN
        DROP TABLE IF EXISTS tmp_tcp_pricing;

        CREATE TEMP TABLE tmp_tcp_pricing ON COMMIT DROP AS
        SELECT DISTINCT l."ProductPricingId" AS pricing_id
        FROM   public."ProductPricingLines" l
        WHERE  l."StockBatchId" = ANY (v_batch);

        DELETE FROM public."ProductPricingLines" WHERE "StockBatchId" = ANY (v_batch);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Product Pricing lines : %', n;

        DELETE FROM tmp_tcp_pricing t
        WHERE  EXISTS (SELECT 1 FROM public."ProductPricingLines" l WHERE l."ProductPricingId" = t.pricing_id);

        IF to_regclass('public."ProductPriceIndex"') IS NOT NULL THEN
            DELETE FROM public."ProductPriceIndex" x
            USING  public."ProductPricing" p
            WHERE  p."ProductPricingId" IN (SELECT pricing_id FROM tmp_tcp_pricing)
            AND    COALESCE(p."PricingNo", '') <> ''
            AND    x."SourceNo" = p."PricingNo";
        END IF;

        DELETE FROM public."ActivityHistories" a
        USING  public."ProductPricing" p
        WHERE  p."ProductPricingId" IN (SELECT pricing_id FROM tmp_tcp_pricing)
        AND    a."EntityName" = 'ProductPricing' || p."PageType"
        AND    a."EntityId" = p."ProductPricingId";

        DELETE FROM public."ProductPricing"
        WHERE  "ProductPricingId" IN (SELECT pricing_id FROM tmp_tcp_pricing);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Product Pricing documents left empty, deleted : %', n;
    END IF;

    IF to_regclass('public."ProductPriceIndex"') IS NOT NULL THEN
        DELETE FROM public."ProductPriceIndex" WHERE "SourceNo" = ANY (v_docs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MRP entries of the purchases : %', n;
    END IF;

    -- ===========================================================
    -- 4. Stock, journals, VAT lines
    -- ===========================================================
    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        DELETE FROM public."StockAllocations" WHERE "StockBatchId" = ANY (v_batch);
    END IF;

    DELETE FROM public."StockMovements"
    WHERE  "StockBatchId" = ANY (v_batch) OR "DocumentNo" = ANY (v_docs);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock movements : %', n;

    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherNo" = ANY (v_docs) OR "VoucherType" = ANY (v_types);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Journal lines : %', n;

    IF to_regclass('public."VatRegister"') IS NOT NULL THEN
        DELETE FROM public."VatRegister"
        WHERE  "DocumentNo" = ANY (v_docs) OR "DocumentType" = ANY (v_types);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VAT lines : %', n;
    END IF;

    -- ===========================================================
    -- 5. The documents (children first)
    -- ===========================================================
    IF cardinality(v_ret_ids) > 0 THEN
        DELETE FROM public."PurchaseReturnLines" WHERE "PurchaseReturnId" = ANY (v_ret_ids);

        DELETE FROM public."PurchaseReturns" WHERE "PurchaseReturnId" = ANY (v_ret_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchase Returns - SP deleted : %', n;
    END IF;

    DELETE FROM public."SparePartsLubricantsReceivingLines" WHERE "ReceivingId" = ANY (v_rc_ids);
    DELETE FROM public."SparePartsLubricantsReceiving"      WHERE "ReceivingId" = ANY (v_rc_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receivings deleted : %', n;

    DELETE FROM public."StockBatches" WHERE "StockBatchId" = ANY (v_batch);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches deleted : %', n;

    DELETE FROM public."PurchasesSpLines" WHERE "PurchaseId" = ANY (v_pur_ids);
    DELETE FROM public."PurchasesSp"      WHERE "PurchaseId" = ANY (v_pur_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchases - SP deleted : %', n;

    IF to_regclass('public."PurchaseOrdersSp"') IS NOT NULL THEN
        IF to_regclass('public."PurchaseOrdersSpLines"') IS NOT NULL THEN
            DELETE FROM public."PurchaseOrdersSpLines" WHERE "PurchaseOrderId" = ANY (v_po_ids);
        END IF;

        DELETE FROM public."PurchaseOrdersSp" WHERE "PurchaseOrderId" = ANY (v_po_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchase Orders - SP deleted : %', n;
    END IF;

    IF to_regclass('public."OpeningStock"') IS NOT NULL THEN
        IF to_regclass('public."OpeningStockLines"') IS NOT NULL THEN
            DELETE FROM public."OpeningStockLines" WHERE "OpeningStockId" = ANY (v_op_ids);
        END IF;

        DELETE FROM public."OpeningStock" WHERE "OpeningStockId" = ANY (v_op_ids);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Opening Stock - SP deleted : %', n;
    END IF;

    IF to_regclass('public."DocumentTerms"') IS NOT NULL THEN
        DELETE FROM public."DocumentTerms"
        WHERE  "DocumentPublicId" = ANY (v_pur_pubs || v_po_pubs);
    END IF;

    IF to_regclass('public."DocumentPrintLogs"') IS NOT NULL THEN
        DELETE FROM public."DocumentPrintLogs" WHERE "InvoiceNo" = ANY (v_docs);
    END IF;

    DELETE FROM public."ActivityHistories"
    WHERE  ("EntityName" = 'PurchaseSP'       AND "EntityId" = ANY (v_pur_ids))
    OR     ("EntityName" = 'PurchaseOrderSP'  AND "EntityId" = ANY (v_po_ids))
    OR     ("EntityName" = 'ReceivingSP'      AND "EntityId" = ANY (v_rc_ids))
    OR     ("EntityName" = 'PurchaseReturnSP' AND "EntityId" = ANY (v_ret_ids))
    OR     ("EntityName" = 'OpeningStockSP'   AND "EntityId" = ANY (v_op_ids));
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'History rows : %', n;

    -- ===========================================================
    -- 6. Nothing may still refer to the deleted numbers (the
    --    Reference No of a kept voucher is listed above, not
    --    stopped)
    -- ===========================================================
    IF cardinality(v_docs) > 0 THEN
        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM   information_schema.columns c
            JOIN   information_schema.tables t
                   ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
            WHERE  c.table_schema = 'public'
            AND    c.data_type IN ('character varying', 'text', 'character')
            AND    lower(c.table_name) <> 'activityhistories'
            AND    NOT (lower(c.table_name) = 'voucherentries' AND c.column_name <> 'VoucherNo')
        LOOP
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_docs;

            IF v_hits > 0 THEN
                RAISE EXCEPTION '% row(s) of %.% still refer to the deleted purchase documents - nothing changed. Tell Claude.',
                    v_hits, v_col.table_name, v_col.column_name;
            END IF;
        END LOOP;
    END IF;

    -- ===========================================================
    -- 7. Number counters start again
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences"
        SET    "LastNumber" = 0, "ModifiedDate" = now()
        WHERE  "Prefix" = ANY (v_types);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters set back : %', n;
    END IF;

    RAISE NOTICE 'Done : the spare parts and lubricants purchases and opening stock are cleared with their stock.';
END $$;

COMMIT;

-- Check : all should be 0
SELECT (SELECT count(*) FROM public."PurchasesSp")                    AS "Purchases - SP left",
       (SELECT count(*) FROM public."SparePartsLubricantsReceiving")  AS "Receivings left",
       (SELECT count(*) FROM public."OpeningStock" WHERE "PageType" = 'SP') AS "Opening Stock - SP left",
       (SELECT count(*) FROM public."StockBatches" WHERE "ProductType" = 'SP') AS "SP stock batches left",
       (SELECT count(*) FROM public."VoucherEntries"
        WHERE  "VoucherType" IN ('POSP', 'PISP', 'RCSP', 'PRSP'))     AS "Postings left";
