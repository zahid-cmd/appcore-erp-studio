ROLLBACK;

/*===============================================================
  TestClear_AccessoriesOpening_Receivings.sql   (owner 2026-11-30)

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  1. OPENING STOCK - ACCESSORIES : deletes every Accessories
     opening stock (today : OS-01-03-01-AC-0001) with what it made :
     its stock batches and movements, its journal, its MRP entries,
     its label print lines and its history; the Product Pricing
     lines that priced it (a pricing document left empty goes too). The next one takes the
     number 0001 again.

  2. ACCESSORIES RECEIVING : deletes every Accessories Receiving
     (RCAC-...). The quantity goes back to In Transit on its
     purchase, so the purchase can be received again.
     A receiving made by the purchase itself ("received with the
     purchase") is NOT touched : the purchase owns that stock.

  KEPT : Purchases - Accessories, Purchase Orders, the products,
  the default shelves, all setup; the free accessories received
  with bikes at the showroom.

  STOPS, CHANGING NOTHING, when :
    - some of this stock already went out (sold, given as a gift,
      transferred, returned) : clear the sales first
      (TestClear_SalesAc_Invoices.sql, TestClear_SalesMb_Resale_Vouchers.sql)
    - another document moved or holds this stock
    - anything else still refers to a deleted number
  The message says what stopped it : tell Claude.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_op_ids    bigint[];
    v_op_nos    text[];
    v_op_batch  bigint[];
    v_rc_ids    bigint[] := ARRAY[]::bigint[];
    v_rc_nos    text[]   := ARRAY[]::text[];
    v_pur_ids   bigint[] := ARRAY[]::bigint[];
    v_docs      text[];
    v_bad       text;
    v_hits      bigint;
    v_col       record;
    n           bigint;
    v_cleaned   text[] := ARRAY
    [
        'stockbatches', 'stockmovements', 'vatregister', 'productpriceindex',
        'voucherentries', 'activityhistories', 'openingstock', 'openingstocklines',
        'accessoriesreceiving', 'accessoriesreceivinglines',
        'barcodeprintruns', 'barcodeprintrunlines', 'productpricinglines'
    ];
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). Nothing changed.', current_database();
    END IF;

    IF to_regclass('public."OpeningStock"') IS NULL
       OR to_regclass('public."OpeningStockLines"') IS NULL
       OR to_regclass('public."AccessoriesReceiving"') IS NULL
       OR to_regclass('public."AccessoriesReceivingLines"') IS NULL
    THEN
        RAISE EXCEPTION 'An opening stock / receiving table was not found - nothing changed. Tell Claude.';
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================
    SELECT COALESCE(array_agg(o."OpeningStockId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(o."OpeningNo") FILTER (WHERE COALESCE(o."OpeningNo", '') <> ''), ARRAY[]::text[])
    INTO   v_op_ids, v_op_nos
    FROM   public."OpeningStock" o
    WHERE  o."PageType" = 'AC';

    SELECT COALESCE(array_agg(b."StockBatchId"), ARRAY[]::bigint[])
    INTO   v_op_batch
    FROM   public."StockBatches" b
    WHERE  b."SourceType" = 'Opening' AND b."ProductType" = 'AC' AND b."SourceId" = ANY (v_op_ids);

    -- Receivings made on the Accessories Receiving page (not the
    -- ones made by the purchase itself)
    SELECT COALESCE(array_agg(r."ReceivingId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(r."ReceivingNo") FILTER (WHERE COALESCE(r."ReceivingNo", '') <> ''), ARRAY[]::text[]),
           COALESCE(array_agg(DISTINCT r."PurchaseId"), ARRAY[]::bigint[])
    INTO   v_rc_ids, v_rc_nos, v_pur_ids
    FROM   public."AccessoriesReceiving" r
    WHERE  COALESCE(r."ReceivedOn", '') <> 'Purchase';

    SELECT count(*) INTO n FROM public."AccessoriesReceiving" r WHERE r."ReceivedOn" = 'Purchase';

    v_docs := v_op_nos || v_rc_nos;

    RAISE NOTICE 'Opening stock - Accessories to delete (%): %', cardinality(v_op_ids), array_to_string(v_op_nos, ', ');
    RAISE NOTICE 'Accessories receivings to delete (%): %', cardinality(v_rc_ids), array_to_string(v_rc_nos, ', ');
    RAISE NOTICE 'Receivings made by a purchase itself, NOT touched : %', n;

    -- ===========================================================
    -- 2. Opening stock : all of it must still be there
    -- ===========================================================
    SELECT string_agg(b."ProductName" || ' (' || b."BatchNo" || ')', ', ')
    INTO   v_bad
    FROM   public."StockBatches" b
    WHERE  b."StockBatchId" = ANY (v_op_batch)
    AND    b."QuantityOut" > 0;

    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'Opening stock already went out : % - clear the sales first - nothing changed.', v_bad;
    END IF;

    SELECT string_agg(DISTINCT m."DocumentNo" || ' ' || m."MovementType", ', ')
    INTO   v_bad
    FROM   public."StockMovements" m
    WHERE  m."StockBatchId" = ANY (v_op_batch)
    AND    NOT (m."DocumentNo" = ANY (v_op_nos));

    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'Other documents moved the opening stock (%) - cancel them first - nothing changed.', v_bad;
    END IF;

    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        SELECT count(*) INTO v_hits
        FROM   public."StockAllocations" a
        WHERE  a."StockBatchId" = ANY (v_op_batch);

        IF v_hits > 0 THEN
            RAISE EXCEPTION 'The opening stock is allocated to % document line(s) - clear the sales first - nothing changed.', v_hits;
        END IF;
    END IF;

    -- any other table still holding an opening batch
    FOR v_col IN
        SELECT c.table_name, c.column_name
        FROM   information_schema.columns c
        JOIN   information_schema.tables t
               ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
        WHERE  c.table_schema = 'public'
        AND    c.column_name = 'StockBatchId'
        AND    c.data_type IN ('bigint', 'integer')
        AND    NOT (lower(c.table_name) = ANY (v_cleaned))
        AND    lower(c.table_name) <> 'stockallocations'
    LOOP
        EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
        INTO v_hits USING v_op_batch;

        IF v_hits > 0 THEN
            RAISE EXCEPTION '% row(s) of %.% still hold opening stock batches - nothing changed. Tell Claude.',
                v_hits, v_col.table_name, v_col.column_name;
        END IF;
    END LOOP;

    -- ===========================================================
    -- 3. Receivings : what each batch got from them, net (a
    --    cancelled receiving already gave its quantity back)
    -- ===========================================================
    DROP TABLE IF EXISTS tmp_tc_recv;

    CREATE TEMP TABLE tmp_tc_recv ON COMMIT DROP AS
    SELECT m."StockBatchId" AS batch_id,
           m."WarehouseId"  AS warehouse_id,
           sum(m."QuantityIn" - m."QuantityOut") AS qty
    FROM   public."StockMovements" m
    WHERE  m."DocumentType" = 'RCAC'
    AND    m."DocumentId" = ANY (v_rc_ids)
    AND    m."Bucket" = 'OnHand'
    GROUP  BY m."StockBatchId", m."WarehouseId"
    HAVING sum(m."QuantityIn" - m."QuantityOut") <> 0;

    -- the received quantity must still be on hand in its warehouse
    SELECT string_agg(b."ProductName" || ' (' || b."BatchNo" || ')', ', ')
    INTO   v_bad
    FROM   tmp_tc_recv t
    JOIN   public."StockBatches" b ON b."StockBatchId" = t.batch_id
    WHERE  b."QuantityOnHand" < t.qty
    OR     t.qty < 0
    OR     COALESCE((SELECT sum(m."QuantityIn" - m."QuantityOut")
                     FROM   public."StockMovements" m
                     WHERE  m."StockBatchId" = t.batch_id
                     AND    m."Bucket" = 'OnHand'
                     AND    m."WarehouseId" IS NOT DISTINCT FROM t.warehouse_id), 0) < t.qty;

    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'Received accessories are no longer all in their warehouse (sold, given, moved or returned) : % - clear those documents first - nothing changed.', v_bad;
    END IF;

    -- ===========================================================
    -- 4. Delete the opening stock
    -- ===========================================================
    IF to_regclass('public."BarcodePrintRunLines"') IS NOT NULL THEN
        DELETE FROM public."BarcodePrintRunLines" WHERE "StockBatchId" = ANY (v_op_batch);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Label print lines of the opening stock : %', n;

        IF to_regclass('public."BarcodePrintRuns"') IS NOT NULL THEN
            DELETE FROM public."BarcodePrintRuns" r
            WHERE  NOT EXISTS (SELECT 1 FROM public."BarcodePrintRunLines" l
                               WHERE l."BarcodePrintRunId" = r."BarcodePrintRunId");
        END IF;
    END IF;

    -- Product Pricing lines that priced an opening batch go with
    -- it; a pricing document left with no line goes too (with its
    -- MRP entries and history)
    IF to_regclass('public."ProductPricingLines"') IS NOT NULL
       AND to_regclass('public."ProductPricing"') IS NOT NULL
    THEN
        DROP TABLE IF EXISTS tmp_tc_pricing;

        CREATE TEMP TABLE tmp_tc_pricing ON COMMIT DROP AS
        SELECT DISTINCT l."ProductPricingId" AS pricing_id
        FROM   public."ProductPricingLines" l
        WHERE  l."StockBatchId" = ANY (v_op_batch);

        DELETE FROM public."ProductPricingLines" WHERE "StockBatchId" = ANY (v_op_batch);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Product Pricing lines of the opening stock : %', n;

        DELETE FROM tmp_tc_pricing t
        WHERE  EXISTS (SELECT 1 FROM public."ProductPricingLines" l WHERE l."ProductPricingId" = t.pricing_id);

        IF to_regclass('public."ProductPriceIndex"') IS NOT NULL THEN
            DELETE FROM public."ProductPriceIndex" x
            USING  public."ProductPricing" p
            WHERE  p."ProductPricingId" IN (SELECT pricing_id FROM tmp_tc_pricing)
            AND    x."ProductType" = 'AC'
            AND    COALESCE(p."PricingNo", '') <> ''
            AND    x."SourceNo" = p."PricingNo";
        END IF;

        DELETE FROM public."ActivityHistories" a
        USING  public."ProductPricing" p
        WHERE  p."ProductPricingId" IN (SELECT pricing_id FROM tmp_tc_pricing)
        AND    a."EntityName" = 'ProductPricing' || p."PageType"
        AND    a."EntityId" = p."ProductPricingId";

        DELETE FROM public."ProductPricing"
        WHERE  "ProductPricingId" IN (SELECT pricing_id FROM tmp_tc_pricing);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Product Pricing documents left empty, deleted : %', n;
    END IF;

    DELETE FROM public."VoucherEntries" WHERE "VoucherNo" = ANY (v_op_nos);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Opening journal lines : %', n;

    IF to_regclass('public."VatRegister"') IS NOT NULL THEN
        DELETE FROM public."VatRegister" WHERE "DocumentNo" = ANY (v_op_nos);
    END IF;

    DELETE FROM public."StockMovements"
    WHERE  "StockBatchId" = ANY (v_op_batch) OR "DocumentNo" = ANY (v_op_nos);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Opening stock movements : %', n;

    DELETE FROM public."StockBatches" WHERE "StockBatchId" = ANY (v_op_batch);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Opening stock batches : %', n;

    IF to_regclass('public."ProductPriceIndex"') IS NOT NULL THEN
        DELETE FROM public."ProductPriceIndex"
        WHERE  "SourceType" = 'Opening' AND "ProductType" = 'AC' AND "SourceNo" = ANY (v_op_nos);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MRP entries of the opening stock : %', n;
    END IF;

    DELETE FROM public."OpeningStockLines" WHERE "OpeningStockId" = ANY (v_op_ids);
    DELETE FROM public."OpeningStock"      WHERE "OpeningStockId" = ANY (v_op_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Opening stock - Accessories deleted : %', n;

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" = 'OpeningStockAC' AND "EntityId" = ANY (v_op_ids);

    -- ===========================================================
    -- 5. Receivings : the quantity back to In Transit, then delete
    -- ===========================================================
    UPDATE public."StockBatches" b
    SET    "QuantityOnHand"    = b."QuantityOnHand" - t.qty,
           "QuantityInTransit" = b."QuantityInTransit" + t.qty,
           "Status"            = 'InTransit',
           "ModifiedDate"      = now()
    FROM  (SELECT batch_id, sum(qty) AS qty FROM tmp_tc_recv GROUP BY batch_id) t
    WHERE  b."StockBatchId" = t.batch_id;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchase batches back to In Transit : %', n;

    DELETE FROM public."StockMovements"
    WHERE  "DocumentType" = 'RCAC' AND "DocumentId" = ANY (v_rc_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receiving stock movements : %', n;

    DELETE FROM public."AccessoriesReceivingLines" WHERE "ReceivingId" = ANY (v_rc_ids);
    DELETE FROM public."AccessoriesReceiving"      WHERE "ReceivingId" = ANY (v_rc_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Accessories receivings deleted : %', n;

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" = 'ReceivingAC' AND "EntityId" = ANY (v_rc_ids);

    -- the purchases are "not stocked in" again while something is
    -- in transit
    UPDATE public."PurchasesAc" p
    SET    "StockedIn" = false, "StockedInDate" = NULL, "ModifiedDate" = now()
    WHERE  p."PurchaseId" = ANY (v_pur_ids)
    AND    EXISTS (SELECT 1 FROM public."StockBatches" b
                   WHERE  b."ProductType" = 'AC' AND b."SourceType" = 'Purchase'
                   AND    b."SourceId" = p."PurchaseId" AND b."QuantityInTransit" > 0);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchases - Accessories open for receiving again : %', n;

    -- ===========================================================
    -- 6. Nothing may still refer to the deleted numbers
    -- ===========================================================
    IF cardinality(v_docs) > 0 THEN
        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM   information_schema.columns c
            JOIN   information_schema.tables t
                   ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
            WHERE  c.table_schema = 'public'
            AND    c.data_type IN ('character varying', 'text', 'character')
        LOOP
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_docs;

            IF v_hits > 0 THEN
                RAISE EXCEPTION '% row(s) of %.% still refer to the deleted documents - nothing changed. Tell Claude.',
                    v_hits, v_col.table_name, v_col.column_name;
            END IF;
        END LOOP;
    END IF;

    -- ===========================================================
    -- 7. The receiving number counter starts again
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences" s
        SET    "LastNumber"   = COALESCE(
                   (
                       SELECT max(substring(r."ReceivingNo" FROM '([0-9]+)$')::integer)
                       FROM   public."AccessoriesReceiving" r
                       WHERE  r."ReceivingNo" LIKE s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                                       || lpad(s."PeriodMonth"::text, 2, '0') || '-%'
                   ), 0),
               "ModifiedDate" = now()
        WHERE  s."Prefix" = 'RCAC';
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receiving number counters set back : %', n;
    END IF;

    RAISE NOTICE 'Done : the Accessories opening stock and receivings are cleared.';
END $$;

COMMIT;

-- Check : the first two should be 0; the third is what can be
-- received again
SELECT (SELECT count(*) FROM public."OpeningStock" WHERE "PageType" = 'AC')                  AS "AC opening stock left",
       (SELECT count(*) FROM public."AccessoriesReceiving"
        WHERE  COALESCE("ReceivedOn", '') <> 'Purchase')                                      AS "AC receivings left",
       (SELECT COALESCE(sum("QuantityInTransit"), 0) FROM public."StockBatches"
        WHERE  "ProductType" = 'AC' AND "SourceType" = 'Purchase')                            AS "AC quantity in transit";
