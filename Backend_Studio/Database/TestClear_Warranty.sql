ROLLBACK;

/*===============================================================
  TestClear_Warranty.sql   (owner 2026-12-31)

  Clears the TEST database so that Service Warranty and Warranty
  Settlement can be tested again from the first claim. Run it
  again after every test.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  DELETES :
    every Service Warranty claim (SVC / old SWC) with its parts and
    pictures, everything of its settlement, the stock issues from
    our own stock (WSI) with their stock movements and postings,
    and the history of the claims. The stock a WSI took out goes
    back into its batches.

  KEPT :
    Warranty Policies, Warranty Configuration, Posting Setup, the
    sold bikes and their warranty records (Sales Warranty), spare
    parts, and everything outside Warranty Management.

  The numbers SVC / SWC / WSI / WWC start again.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_nos  text[];
    v_ids  bigint[];
    n      bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    IF to_regclass('public."SalesWarrantyClaims"') IS NULL
       OR to_regclass('public."SalesWarrantyClaimParts"') IS NULL THEN
        RAISE EXCEPTION 'The warranty claim tables do not exist : run SalesWarrantyClaims_Engine.sql first. Nothing changed.';
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================
    SELECT COALESCE(array_agg("SalesWarrantyClaimId"), ARRAY[]::bigint[])
    INTO   v_ids
    FROM   public."SalesWarrantyClaims";

    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
    INTO   v_nos
    FROM  (SELECT "ClaimNo" AS x FROM public."SalesWarrantyClaims"
           UNION ALL
           SELECT e."VoucherNo"
           FROM   public."VoucherEntries" e
           WHERE  e."VoucherType" IN ('SVC', 'SWC', 'WSI', 'WWC', 'WPR')
           UNION ALL
           SELECT m."DocumentNo"
           FROM   public."StockMovements" m
           WHERE  m."DocumentType" IN ('WSI', 'WPR')) q
    WHERE  COALESCE(x, '') <> '';

    RAISE NOTICE 'Claims : %, document numbers : %', cardinality(v_ids), cardinality(v_nos);

    -- ===========================================================
    -- 2. The stock a WSI took out goes back into its batches
    -- ===========================================================
    DROP TABLE IF EXISTS tmp_tc_wr_back;

    CREATE TEMP TABLE tmp_tc_wr_back ON COMMIT DROP AS
    SELECT m."StockBatchId"                                              AS batch_id,
           sum(m."QuantityOut" - m."QuantityIn")                         AS qty,
           sum(CASE WHEN m."QuantityOut" > 0 THEN m."Value" ELSE -m."Value" END) AS val
    FROM   public."StockMovements" m
    WHERE  m."DocumentType" = 'WSI'
    GROUP  BY m."StockBatchId";

    UPDATE public."StockBatches" b
    SET    "QuantityOnHand" = b."QuantityOnHand" + t.qty,
           "QuantityOut"    = b."QuantityOut" - t.qty,
           "RemainingValue" = b."RemainingValue" + t.val,
           "Status"         = CASE WHEN b."Status" = 'Closed' AND b."QuantityOnHand" + t.qty > 0 THEN 'OnHand' ELSE b."Status" END,
           "ModifiedDate"   = now()
    FROM   tmp_tc_wr_back t
    WHERE  b."StockBatchId" = t.batch_id
    AND    t.qty <> 0;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches given back : %', n;

    DELETE FROM public."StockMovements" WHERE "DocumentType" = 'WSI';
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock movements (WSI) : %', n;

    IF to_regclass('public."StockAllocations"') IS NOT NULL THEN
        DELETE FROM public."StockAllocations" WHERE "DocumentType" = 'WSI';
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock allocations (WSI) : %', n;
    END IF;

    -- The parts of the manufacturer received into the stock (WPR) :
    -- their movements and their own batches go. A batch a piece was
    -- already sold or moved out of is kept.
    DELETE FROM public."StockMovements" WHERE "DocumentType" = 'WPR';
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock movements (WPR) : %', n;

    DELETE FROM public."StockBatches" b
    WHERE  b."SourceType" = 'Warranty'
    AND    NOT EXISTS (SELECT 1 FROM public."StockMovements" m WHERE m."StockBatchId" = b."StockBatchId");
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches (WPR) : %', n;

    -- ===========================================================
    -- 3. History
    -- ===========================================================
    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" = 'SalesWarrantyClaims';
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'History : %', n;

    -- ===========================================================
    -- 4. The claims
    -- ===========================================================
    IF to_regclass('public."SalesWarrantyClaimImages"') IS NOT NULL THEN
        DELETE FROM public."SalesWarrantyClaimImages";
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Part pictures : %', n;
    END IF;

    DELETE FROM public."SalesWarrantyClaimParts";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Claim parts : %', n;

    DELETE FROM public."SalesWarrantyClaims";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Claims : %', n;

    -- ===========================================================
    -- 5. The postings (only the stock issue posts)
    -- ===========================================================
    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherType" IN ('SVC', 'SWC', 'WSI', 'WWC', 'WPR')
    OR     "VoucherNo" = ANY (v_nos);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings : %', n;

    -- ===========================================================
    -- 6. Numbers
    -- ===========================================================
    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences"
        SET    "LastNumber"   = 0,
               "ModifiedDate" = now()
        WHERE  "Prefix" IN ('SVC', 'SWC', 'WSI', 'WWC', 'WPR');
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Counters set back : %', n;
    END IF;

    RAISE NOTICE 'Done : the warranty claims are cleared. Policies and settings are kept, numbers start again.';
END $$;

COMMIT;

-- Check : what is left (should be 0)
SELECT (SELECT count(*) FROM public."SalesWarrantyClaims")     AS "Claims left",
       (SELECT count(*) FROM public."SalesWarrantyClaimParts") AS "Parts left",
       (SELECT count(*) FROM public."StockMovements" WHERE "DocumentType" = 'WSI') AS "WSI stock moves left",
       (SELECT count(*) FROM public."VoucherEntries" WHERE "VoucherType" = 'WSI')  AS "WSI postings left";
