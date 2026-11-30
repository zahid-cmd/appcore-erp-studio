ROLLBACK;

/*===============================================================
  TestClear_ProductTransfers.sql   (owner 2026-11-30)

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  Deletes EVERY Product Transfer (Motor Bikes, Spare Parts &
  Lubricants, Accessories; any status) with what it made :
    - its stock movements : the stock is back in the warehouse it
      was sent from; a quantity still on the way (In Transit) is
      on hand there again
    - the bikes : back In Stock in the warehouse of their first
      transfer
    - the inter-branch journals (TRF-...)
    - its history
  The next transfer takes the number 0001 again.

  KEPT : the shelves saved by a transfer, all setup, all other
  documents.

  STOPS, CHANGING NOTHING, when :
    - stock that a transfer brought in already went out of that
      warehouse (sold, given as a gift, returned ...) : clear the
      sales first
    - a transferred bike is sold
    - anything else still refers to a deleted number
  The message says what stopped it : tell Claude.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_ids    bigint[];
    v_nos    text[];
    v_docs   text[];
    v_bad    text;
    v_hits   bigint;
    v_col    record;
    n        bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). Nothing changed.', current_database();
    END IF;

    IF to_regclass('public."ProductTransfers"') IS NULL THEN
        RAISE NOTICE 'No Product Transfers table : nothing to do.';
        RETURN;
    END IF;

    SELECT COALESCE(array_agg(t."ProductTransferId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(t."TransferNo") FILTER (WHERE COALESCE(t."TransferNo", '') <> ''), ARRAY[]::text[]),
           COALESCE(array_agg(t."VoucherNo")  FILTER (WHERE COALESCE(t."VoucherNo", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_nos, v_docs
    FROM   public."ProductTransfers" t;

    v_docs := v_nos || v_docs;

    RAISE NOTICE 'Product transfers to delete (%): %', cardinality(v_ids), array_to_string(v_nos, ', ');

    -- ===========================================================
    -- 1. The stock must still be where the transfers put it :
    --    without the transfer movements nothing may go below zero
    -- ===========================================================
    -- (the message names the documents that took the stock out)
    SELECT string_agg(DISTINCT b."ProductName" || ' (' || b."BatchNo" || ') taken by '
               || COALESCE((SELECT string_agg(DISTINCT o."DocumentNo" || ' ' || o."MovementType", ', ')
                            FROM   public."StockMovements" o
                            WHERE  o."StockBatchId" = q."StockBatchId"
                            AND    o."Bucket" = q."Bucket"
                            AND    o."BranchId" = q."BranchId"
                            AND    o."WarehouseId" IS NOT DISTINCT FROM q."WarehouseId"
                            AND    o."QuantityOut" > 0
                            AND    NOT (o."DocumentType" = 'TRF' AND o."DocumentId" = ANY (v_ids))), '?'), ' ; ')
    INTO   v_bad
    FROM  (SELECT m."StockBatchId", m."Bucket", m."BranchId", m."WarehouseId"
           FROM   public."StockMovements" m
           WHERE  m."StockBatchId" IN (SELECT x."StockBatchId" FROM public."StockMovements" x
                                       WHERE  x."DocumentType" = 'TRF' AND x."DocumentId" = ANY (v_ids))
           AND    NOT (m."DocumentType" = 'TRF' AND m."DocumentId" = ANY (v_ids))
           GROUP  BY m."StockBatchId", m."Bucket", m."BranchId", m."WarehouseId"
           HAVING sum(m."QuantityIn" - m."QuantityOut") < 0) q
    JOIN   public."StockBatches" b ON b."StockBatchId" = q."StockBatchId";

    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'Transferred stock already went out of the warehouse it was sent to (sold, given, returned) : % - clear those documents first - nothing changed.', v_bad;
    END IF;

    -- ===========================================================
    -- 2. Bikes : back to the warehouse of their first transfer
    -- ===========================================================
    IF to_regclass('public."ProductTransferUnits"') IS NOT NULL
       AND to_regclass('public."MotorBikeUnits"') IS NOT NULL
    THEN
        DROP TABLE IF EXISTS tmp_tc_bikes;

        CREATE TEMP TABLE tmp_tc_bikes ON COMMIT DROP AS
        SELECT DISTINCT ON (u."MotorBikeUnitId")
               u."MotorBikeUnitId" AS unit_id,
               t."FromBranchId"    AS branch_id,
               t."FromWarehouseId" AS warehouse_id
        FROM   public."ProductTransferUnits" u
        JOIN   public."ProductTransfers" t ON t."ProductTransferId" = u."ProductTransferId"
        WHERE  t."Status" IN ('In Transit', 'Completed', 'Received')
        ORDER  BY u."MotorBikeUnitId", t."ProductTransferId";

        SELECT string_agg(b."ChassisNo" || ' (' || b."Status" || ')', ', ')
        INTO   v_bad
        FROM   tmp_tc_bikes x
        JOIN   public."MotorBikeUnits" b ON b."MotorBikeUnitId" = x.unit_id
        WHERE  b."IsDeleted" OR b."Status" NOT IN ('InStock', 'InTransit');

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'Transferred bikes are no longer in stock : % - clear the sales first - nothing changed.', v_bad;
        END IF;

        UPDATE public."MotorBikeUnits" b
        SET    "Status"       = 'InStock',
               "BranchId"     = x.branch_id,
               "WarehouseId"  = x.warehouse_id,
               "ModifiedDate" = now()
        FROM   tmp_tc_bikes x
        WHERE  b."MotorBikeUnitId" = x.unit_id;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Bikes back in their first warehouse : %', n;
    END IF;

    -- ===========================================================
    -- 3. Stock : a quantity still on the way is on hand again
    -- ===========================================================
    DROP TABLE IF EXISTS tmp_tc_road;

    CREATE TEMP TABLE tmp_tc_road ON COMMIT DROP AS
    SELECT m."StockBatchId" AS batch_id,
           sum(m."QuantityIn" - m."QuantityOut") AS qty
    FROM   public."StockMovements" m
    WHERE  m."DocumentType" = 'TRF' AND m."DocumentId" = ANY (v_ids)
    AND    m."Bucket" = 'InTransit'
    GROUP  BY m."StockBatchId"
    HAVING sum(m."QuantityIn" - m."QuantityOut") <> 0;

    SELECT string_agg(b."ProductName" || ' (' || b."BatchNo" || ')', ', ')
    INTO   v_bad
    FROM   tmp_tc_road r
    JOIN   public."StockBatches" b ON b."StockBatchId" = r.batch_id
    WHERE  r.qty < 0 OR b."QuantityInTransit" < r.qty;

    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'The quantity on the way does not match the batch : % - nothing changed. Tell Claude.', v_bad;
    END IF;

    UPDATE public."StockBatches" b
    SET    "QuantityInTransit" = b."QuantityInTransit" - r.qty,
           "QuantityOnHand"    = b."QuantityOnHand" + r.qty,
           "Status"            = CASE WHEN b."Status" = 'Cancelled' THEN b."Status"
                                      WHEN b."QuantityInTransit" - r.qty > 0 THEN 'InTransit'
                                      WHEN b."QuantityOnHand" + r.qty > 0 THEN 'OnHand'
                                      ELSE b."Status" END,
           "ModifiedDate"      = now()
    FROM   tmp_tc_road r
    WHERE  b."StockBatchId" = r.batch_id;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Batches taken back from the road : %', n;

    DELETE FROM public."StockMovements"
    WHERE  "DocumentType" = 'TRF' AND "DocumentId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Transfer stock movements : %', n;

    -- ===========================================================
    -- 4. Journals, history, the transfers
    -- ===========================================================
    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherType" = 'TRF' OR "VoucherNo" = ANY (v_docs);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Inter-branch journal lines : %', n;

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" IN ('ProductTransferMB', 'ProductTransferSP', 'ProductTransferAC')
    AND    "EntityId" = ANY (v_ids);

    IF to_regclass('public."ProductTransferUnits"') IS NOT NULL THEN
        DELETE FROM public."ProductTransferUnits" WHERE "ProductTransferId" = ANY (v_ids);
    END IF;

    IF to_regclass('public."ProductTransferBatches"') IS NOT NULL THEN
        DELETE FROM public."ProductTransferBatches" WHERE "ProductTransferId" = ANY (v_ids);
    END IF;

    DELETE FROM public."ProductTransferLines" WHERE "ProductTransferId" = ANY (v_ids);
    DELETE FROM public."ProductTransfers"     WHERE "ProductTransferId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Product transfers deleted : %', n;

    -- ===========================================================
    -- 5. Nothing may still refer to the deleted numbers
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
                RAISE EXCEPTION '% row(s) of %.% still refer to the deleted transfers - nothing changed. Tell Claude.',
                    v_hits, v_col.table_name, v_col.column_name;
            END IF;
        END LOOP;
    END IF;

    -- ===========================================================
    -- 6. The journal number counter starts again
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences"
        SET    "LastNumber" = 0, "ModifiedDate" = now()
        WHERE  "Prefix" = 'TRF';
    END IF;

    RAISE NOTICE 'Done : every product transfer is deleted; the stock is back where it was sent from.';
END $$;

COMMIT;

-- Check : should be 0
SELECT count(*) AS "Product transfers left" FROM public."ProductTransfers";
