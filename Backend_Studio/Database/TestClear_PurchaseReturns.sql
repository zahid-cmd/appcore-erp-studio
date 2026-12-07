ROLLBACK;

/*===============================================================
  TestClear_PurchaseReturns.sql   (owner 2026-12-07)

  Clears the TEST database so that Purchase Returns - MB / SP / AC
  can be entered again. Run it again after every test.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  DELETES :
    every Purchase Return (MB / SP / AC) with its lines, its
    posting (PRMB / PRSP / PRAC), its stock movements, its VAT
    register rows and its history.

  PUTS BACK :
    the stock of the purchase batches (quantity and value), the
    Returned quantity of the purchase lines, returned bikes back
    to In Stock, the number counters PRMB / PRSP / PRAC.

  KEPT :
    everything else : purchases, receivings, sales, payments,
    vouchers, setup.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_ids   bigint[];
    v_nos   text[];
    v_tab   text;
    n       bigint;
BEGIN

    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================

    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    IF to_regclass('public."PurchaseReturns"') IS NULL THEN
        RAISE EXCEPTION 'The table PurchaseReturns does not exist : run PurchaseReturns_Engine.sql first. Nothing changed.';
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================

    SELECT COALESCE(array_agg(r."PurchaseReturnId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(r."ReturnNo") FILTER (WHERE COALESCE(r."ReturnNo", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_nos
    FROM   public."PurchaseReturns" r;

    RAISE NOTICE 'Purchase Returns : %', cardinality(v_ids);

    -- ===========================================================
    -- 2. Stock back into the purchase batches (posted returns)
    -- ===========================================================

    DROP TABLE IF EXISTS tmp_tpr_back;

    CREATE TEMP TABLE tmp_tpr_back ON COMMIT DROP AS
    SELECT l."StockBatchId"   AS batch_id,
           sum(l."Quantity")   AS qty,
           sum(l."CostAmount") AS val
    FROM   public."PurchaseReturnLines" l
    JOIN   public."PurchaseReturns" r ON r."PurchaseReturnId" = l."PurchaseReturnId"
    WHERE  r."Status" = 'Posted'
    AND    l."StockBatchId" > 0
    GROUP  BY l."StockBatchId";

    UPDATE public."StockBatches" b
    SET    "QuantityOnHand" = b."QuantityOnHand" + t.qty,
           "QuantityOut"    = GREATEST(b."QuantityOut" - t.qty, 0),
           "RemainingValue" = b."RemainingValue" + t.val,
           "Status"         = CASE WHEN b."Status" = 'Closed' AND b."QuantityOnHand" + t.qty > 0 THEN 'OnHand' ELSE b."Status" END,
           "ModifiedDate"   = now()
    FROM   tmp_tpr_back t
    WHERE  b."StockBatchId" = t.batch_id;

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches given back : %', n;

    DELETE FROM public."StockMovements"
    WHERE  "DocumentType" IN ('PRMB', 'PRSP', 'PRAC')
    OR     "DocumentNo" = ANY (v_nos);

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'StockMovements : %', n;

    DELETE FROM public."VatRegister"
    WHERE  "DocumentType" IN ('PRMB', 'PRSP', 'PRAC')
    OR     "DocumentNo" = ANY (v_nos);

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VatRegister : %', n;

    -- ===========================================================
    -- 3. The purchase lines : Returned quantity back
    -- ===========================================================

    FOREACH v_tab IN ARRAY ARRAY['MB', 'SP', 'AC']
    LOOP
        EXECUTE format(
            'UPDATE public.%I p
             SET    "ReturnedQuantity" = GREATEST(p."ReturnedQuantity" - t.qty, 0)
             FROM  (SELECT l."PurchaseLineId" AS line_id, sum(l."Quantity") AS qty
                    FROM   public."PurchaseReturnLines" l
                    JOIN   public."PurchaseReturns" r ON r."PurchaseReturnId" = l."PurchaseReturnId"
                    WHERE  r."Status" = ''Posted'' AND r."PageType" = $1
                    GROUP  BY l."PurchaseLineId") t
             WHERE  p."PurchaseLineId" = t.line_id',
            'Purchases' || initcap(lower(v_tab)) || 'Lines')
        USING v_tab;

        GET DIAGNOSTICS n = ROW_COUNT;

        IF n > 0 THEN
            RAISE NOTICE 'Purchase lines (%) set back : %', v_tab, n;
        END IF;
    END LOOP;

    -- ===========================================================
    -- 4. MB : the returned bikes are In Stock again
    -- ===========================================================

    UPDATE public."MotorBikeUnits" u
    SET    "Status" = 'InStock'
    FROM  (SELECT DISTINCT trim(x)::bigint AS unit_id
           FROM   public."PurchaseReturnLines" l
           JOIN   public."PurchaseReturns" r ON r."PurchaseReturnId" = l."PurchaseReturnId"
           CROSS  JOIN LATERAL regexp_split_to_table(COALESCE(l."UnitIds", ''), ',') AS x
           WHERE  r."Status" = 'Posted' AND r."PageType" = 'MB'
           AND    trim(x) ~ '^[0-9]+$') t
    WHERE  u."MotorBikeUnitId" = t.unit_id
    AND    u."Status" = 'Returned';

    GET DIAGNOSTICS n = ROW_COUNT;

    IF n > 0 THEN
        RAISE NOTICE 'Bikes back to In Stock : %', n;
    END IF;

    -- ===========================================================
    -- 5. The documents and their postings
    -- ===========================================================

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" IN ('PurchaseReturnMB', 'PurchaseReturnSP', 'PurchaseReturnAC')
    AND    "EntityId" = ANY (v_ids);

    DELETE FROM public."PurchaseReturnLines" WHERE "PurchaseReturnId" = ANY (v_ids);

    DELETE FROM public."PurchaseReturns" WHERE "PurchaseReturnId" = ANY (v_ids);

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'PurchaseReturns : %', n;

    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherType" IN ('PRMB', 'PRSP', 'PRAC')
    OR     "VoucherNo" = ANY (v_nos);

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings : %', n;

    -- ===========================================================
    -- 6. Numbers : PRMB / PRSP / PRAC start again
    -- ===========================================================

    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences"
        SET    "LastNumber"   = 0,
               "ModifiedDate" = now()
        WHERE  "Prefix" IN ('PRMB', 'PRSP', 'PRAC');

        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Number counters set back : %', n;
    END IF;

    RAISE NOTICE 'Done : the Purchase Returns are cleared. Stock is back, numbers start again.';
END $$;

COMMIT;

-- Check : what is left (should be 0)
SELECT (SELECT count(*) FROM public."PurchaseReturns") AS "Returns left",
       (SELECT count(*) FROM public."VoucherEntries" WHERE "VoucherType" IN ('PRMB', 'PRSP', 'PRAC')) AS "Return postings left",
       (SELECT count(*) FROM public."StockMovements" WHERE "DocumentType" IN ('PRMB', 'PRSP', 'PRAC')) AS "Return movements left";
