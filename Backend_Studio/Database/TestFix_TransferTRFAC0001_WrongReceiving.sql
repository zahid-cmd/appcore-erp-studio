ROLLBACK;

/*===============================================================
  TestFix_TransferTRFAC0001_WrongReceiving.sql  (owner 2026-12-01)

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  The case : Product Transfer TRF-AC-0001 sent 2 Revoo Helmet from
  Uttara Accessories Shop to Uttara Showroom. Before it was
  received, Product Receiving RCAC-010301-2627-12-00003 took the
  same 2 pieces back into the shop (the bug fixed on 2026-12-01),
  so the transfer can be neither received nor cancelled.

  Deletes these two documents only, with what they made :
    - RCAC-010301-2627-12-00003 : its lines, stock movements,
      history
    - TRF-AC-0001 : its lines, batches, stock movements, the
      inter-branch journal, history
  The 2 pieces are on hand in the sender's warehouse again, as
  before the transfer. The two number counters go one back, so the
  next documents take the same numbers again.

  KEPT : everything else.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    c_rc_no   constant text := 'RCAC-010301-2627-12-00003';
    c_tr_no   constant text := 'TRF-AC-0001';
    v_rc_id   bigint;
    v_tr_id   bigint;
    v_tr_vno  text := '';
    v_docs    text[] := ARRAY[]::text[];
    v_bad     text;
    v_hits    bigint;
    v_col     record;
    n         bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). Nothing changed.', current_database();
    END IF;

    SELECT r."ReceivingId" INTO v_rc_id
    FROM   public."AccessoriesReceiving" r
    WHERE  r."ReceivingNo" = c_rc_no;

    SELECT t."ProductTransferId", COALESCE(t."VoucherNo", '')
    INTO   v_tr_id, v_tr_vno
    FROM   public."ProductTransfers" t
    WHERE  t."TransferNo" = c_tr_no AND t."PageType" = 'AC';

    IF v_rc_id IS NULL AND v_tr_id IS NULL THEN
        RAISE NOTICE 'Neither % nor % is there any more : nothing to do.', c_rc_no, c_tr_no;
        RETURN;
    END IF;

    -- ===========================================================
    -- 1. The wrong receiving : its quantity off the shop's stock,
    --    back "in transit" (where the transfer had put it)
    -- ===========================================================
    IF v_rc_id IS NOT NULL THEN
        DROP TABLE IF EXISTS tmp_tf_recv;

        CREATE TEMP TABLE tmp_tf_recv ON COMMIT DROP AS
        SELECT m."StockBatchId" AS batch_id,
               sum(m."QuantityIn" - m."QuantityOut") AS qty
        FROM   public."StockMovements" m
        WHERE  m."DocumentType" = 'RCAC' AND m."DocumentId" = v_rc_id
        AND    m."Bucket" = 'OnHand'
        GROUP  BY m."StockBatchId"
        HAVING sum(m."QuantityIn" - m."QuantityOut") <> 0;

        SELECT string_agg(b."ProductName" || ' (' || b."BatchNo" || ')', ', ')
        INTO   v_bad
        FROM   tmp_tf_recv r
        JOIN   public."StockBatches" b ON b."StockBatchId" = r.batch_id
        WHERE  r.qty < 0 OR b."QuantityOnHand" < r.qty;

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'The stock that % received is no longer on hand : % - nothing changed. Tell Claude.', c_rc_no, v_bad;
        END IF;

        UPDATE public."StockBatches" b
        SET    "QuantityOnHand"    = b."QuantityOnHand" - r.qty,
               "QuantityInTransit" = b."QuantityInTransit" + r.qty,
               "ModifiedDate"      = now()
        FROM   tmp_tf_recv r
        WHERE  b."StockBatchId" = r.batch_id;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Batches : the wrong receiving taken off : %', n;

        DELETE FROM public."StockMovements"
        WHERE  "DocumentType" = 'RCAC' AND "DocumentId" = v_rc_id;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receiving stock movements : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'ReceivingAC' AND "EntityId" = v_rc_id;

        DELETE FROM public."AccessoriesReceivingLines" WHERE "ReceivingId" = v_rc_id;
        DELETE FROM public."AccessoriesReceiving"      WHERE "ReceivingId" = v_rc_id;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receiving % deleted : %', c_rc_no, n;

        v_docs := v_docs || c_rc_no;
    END IF;

    -- ===========================================================
    -- 2. The transfer : what is on the way is on hand again in the
    --    warehouse it was sent from
    -- ===========================================================
    IF v_tr_id IS NOT NULL THEN
        -- (received meanwhile : this script is not for that)
        SELECT t."Status" INTO v_bad
        FROM   public."ProductTransfers" t
        WHERE  t."ProductTransferId" = v_tr_id
        AND    t."Status" NOT IN ('Draft', 'In Transit', 'Cancelled');

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'Transfer % is % now : this script is only for a transfer still on the way - nothing changed. Tell Claude.', c_tr_no, v_bad;
        END IF;

        DROP TABLE IF EXISTS tmp_tf_road;

        CREATE TEMP TABLE tmp_tf_road ON COMMIT DROP AS
        SELECT m."StockBatchId" AS batch_id,
               sum(m."QuantityIn" - m."QuantityOut") AS qty
        FROM   public."StockMovements" m
        WHERE  m."DocumentType" = 'TRF' AND m."DocumentId" = v_tr_id
        AND    m."Bucket" = 'InTransit'
        GROUP  BY m."StockBatchId"
        HAVING sum(m."QuantityIn" - m."QuantityOut") <> 0;

        v_bad := NULL;

        SELECT string_agg(b."ProductName" || ' (' || b."BatchNo" || ')', ', ')
        INTO   v_bad
        FROM   tmp_tf_road r
        JOIN   public."StockBatches" b ON b."StockBatchId" = r.batch_id
        WHERE  r.qty < 0 OR b."QuantityInTransit" < r.qty;

        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'The quantity on the way does not match the batch : % - nothing changed. Tell Claude.', v_bad;
        END IF;

        UPDATE public."StockBatches" b
        SET    "QuantityInTransit" = b."QuantityInTransit" - r.qty,
               "QuantityOnHand"    = b."QuantityOnHand" + r.qty,
               "ModifiedDate"      = now()
        FROM   tmp_tf_road r
        WHERE  b."StockBatchId" = r.batch_id;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Batches taken back from the road : %', n;

        DELETE FROM public."StockMovements"
        WHERE  "DocumentType" = 'TRF' AND "DocumentId" = v_tr_id;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Transfer stock movements : %', n;

        DELETE FROM public."VoucherEntries"
        WHERE  "VoucherNo" = c_tr_no
        OR    (v_tr_vno <> '' AND "VoucherNo" = v_tr_vno);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Inter-branch journal lines : %', n;

        DELETE FROM public."ActivityHistories"
        WHERE  "EntityName" = 'ProductTransferAC' AND "EntityId" = v_tr_id;

        IF to_regclass('public."ProductTransferUnits"') IS NOT NULL THEN
            DELETE FROM public."ProductTransferUnits" WHERE "ProductTransferId" = v_tr_id;
        END IF;

        IF to_regclass('public."ProductTransferBatches"') IS NOT NULL THEN
            DELETE FROM public."ProductTransferBatches" WHERE "ProductTransferId" = v_tr_id;
        END IF;

        DELETE FROM public."ProductTransferLines" WHERE "ProductTransferId" = v_tr_id;
        DELETE FROM public."ProductTransfers"     WHERE "ProductTransferId" = v_tr_id;
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Transfer % deleted : %', c_tr_no, n;

        v_docs := v_docs || c_tr_no;

        IF v_tr_vno <> '' THEN
            v_docs := v_docs || v_tr_vno;
        END IF;
    END IF;

    -- ===========================================================
    -- 3. The batches these documents touched : the status follows
    --    the quantities; nothing may be below zero
    -- ===========================================================
    UPDATE public."StockBatches" b
    SET    "Status" = CASE WHEN b."QuantityInTransit" > 0 THEN 'InTransit'
                           WHEN b."QuantityOnHand" > 0 THEN 'OnHand'
                           ELSE b."Status" END
    WHERE  b."Status" <> 'Cancelled'
    AND    b."ProductType" = 'AC'
    AND    b."Status" IN ('InTransit', 'OnHand')
    AND    b."Status" <> CASE WHEN b."QuantityInTransit" > 0 THEN 'InTransit'
                              WHEN b."QuantityOnHand" > 0 THEN 'OnHand'
                              ELSE b."Status" END;

    v_bad := NULL;

    SELECT string_agg(b."ProductName" || ' (' || b."BatchNo" || ')', ', ')
    INTO   v_bad
    FROM   public."StockBatches" b
    WHERE  b."ProductType" = 'AC'
    AND   (b."QuantityInTransit" < 0 OR b."QuantityOnHand" < 0);

    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'A batch went below zero : % - nothing changed. Tell Claude.', v_bad;
    END IF;

    -- ===========================================================
    -- 4. Nothing may still refer to the deleted numbers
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
    -- 5. The number counters : one back, only where the deleted
    --    number was the last one given
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences" s
        SET    "LastNumber" = s."LastNumber" - 1, "ModifiedDate" = now()
        WHERE  s."LastNumber" > 0
        AND    s."Prefix" IN ('RCAC', 'TRF')
        AND    s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                   || lpad(s."PeriodMonth"::text, 2, '0') || '-' || lpad(s."LastNumber"::text, 5, '0') = ANY (v_docs);
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters set one back : %', n;
    END IF;

    RAISE NOTICE 'Done : the wrong receiving and the transfer are deleted; the stock is back in the sender''s warehouse.';
END $$;

COMMIT;

-- Check : both 0, and the helmet batches with nothing in transit
SELECT (SELECT count(*) FROM public."AccessoriesReceiving" WHERE "ReceivingNo" = 'RCAC-010301-2627-12-00003') AS "Wrong receiving left",
       (SELECT count(*) FROM public."ProductTransfers" WHERE "TransferNo" = 'TRF-AC-0001' AND "PageType" = 'AC')  AS "Transfer left";

SELECT b."BatchNo", b."ProductName", b."QuantityOnHand", b."QuantityInTransit", b."Status"
FROM   public."StockBatches" b
WHERE  b."ProductType" = 'AC' AND b."ProductName" ILIKE '%Helmet%'
ORDER  BY b."StockBatchId";
