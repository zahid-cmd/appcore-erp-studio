ROLLBACK;

/*===============================================================
  TestClear_ProductPricing_SpAc.sql   (owner 2026-12-16)

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  Deletes the Product Pricing of Spare Parts & Lubricants and of
  Accessories, for a clean restart of the prices.

  DELETES :
    every Product Pricing document (price change) of type SP and
    AC, with its lines and history;
    the MRP entries these price changes wrote (price index);
    for Spare Parts & Lubricants also every other MRP entry left
    (their stock was cleared already).

  PUTS BACK :
    a stock batch that a price change had priced gets the MRP it
    had before its first price change (0 when it had none).

  KEPT :
    Product Pricing of Motor Bikes, the stock itself, purchases,
    Price & Stock Adjustments, labels, all setup. The MRP that an
    Accessories purchase or opening stock declared stays.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_ids   bigint[];
    v_nos   text[];
    v_hits  bigint;
    v_col   record;
    n       bigint;
BEGIN
    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================
    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). Nothing changed.', current_database();
    END IF;

    IF to_regclass('public."ProductPricing"') IS NULL
       OR to_regclass('public."ProductPricingLines"') IS NULL
    THEN
        RAISE EXCEPTION 'The Product Pricing tables were not found - nothing changed. Tell Claude.';
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================
    SELECT COALESCE(array_agg(p."ProductPricingId"), ARRAY[]::bigint[]),
           COALESCE(array_agg(p."PricingNo") FILTER (WHERE COALESCE(p."PricingNo", '') <> ''), ARRAY[]::text[])
    INTO   v_ids, v_nos
    FROM   public."ProductPricing" p
    WHERE  p."PageType" IN ('SP', 'AC');

    RAISE NOTICE 'Product Pricing documents (SP + AC) to delete : %', cardinality(v_ids);

    -- ===========================================================
    -- 2. The batches get back the MRP they had before their first
    --    posted price change
    -- ===========================================================
    UPDATE public."StockBatches" b
    SET    "Mrp"          = t.old_mrp,
           "ModifiedDate" = now()
    FROM  (SELECT DISTINCT ON (l."StockBatchId")
                  l."StockBatchId" AS batch_id,
                  l."OldMrp"       AS old_mrp
           FROM   public."ProductPricingLines" l
           JOIN   public."ProductPricing" p ON p."ProductPricingId" = l."ProductPricingId"
           WHERE  p."ProductPricingId" = ANY (v_ids)
           AND    p."Status" = 'Posted'
           AND    l."StockBatchId" > 0
           ORDER  BY l."StockBatchId", p."PostedDate" NULLS LAST, l."ProductPricingLineId") t
    WHERE  b."StockBatchId" = t.batch_id
    AND    b."Mrp" <> t.old_mrp;
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches back to their MRP before pricing : %', n;

    -- ===========================================================
    -- 3. The MRP entries
    -- ===========================================================
    IF to_regclass('public."ProductPriceIndex"') IS NOT NULL THEN
        DELETE FROM public."ProductPriceIndex"
        WHERE  ("SourceType" = 'PriceChange' AND "ProductType" IN ('SP', 'AC'))
        OR     "SourceNo" = ANY (v_nos)
        OR     "ProductType" = 'SP';
        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'MRP entries deleted : %', n;
    END IF;

    -- ===========================================================
    -- 4. The documents
    -- ===========================================================
    DELETE FROM public."ProductPricingLines" WHERE "ProductPricingId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Product Pricing lines : %', n;

    DELETE FROM public."ProductPricing" WHERE "ProductPricingId" = ANY (v_ids);
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Product Pricing documents deleted : %', n;

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" IN ('ProductPricingSP', 'ProductPricingAC')
    AND    "EntityId" = ANY (v_ids);

    -- ===========================================================
    -- 5. Nothing may still refer to the deleted numbers
    -- ===========================================================
    IF cardinality(v_nos) > 0 THEN
        FOR v_col IN
            SELECT c.table_name, c.column_name
            FROM   information_schema.columns c
            JOIN   information_schema.tables t
                   ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
            WHERE  c.table_schema = 'public'
            AND    c.data_type IN ('character varying', 'text', 'character')
            AND    lower(c.table_name) <> 'activityhistories'
        LOOP
            EXECUTE format('SELECT count(*) FROM public.%I WHERE %I = ANY ($1)', v_col.table_name, v_col.column_name)
            INTO v_hits USING v_nos;

            IF v_hits > 0 THEN
                RAISE EXCEPTION '% row(s) of %.% still refer to the deleted price changes - nothing changed. Tell Claude.',
                    v_hits, v_col.table_name, v_col.column_name;
            END IF;
        END LOOP;
    END IF;

    RAISE NOTICE 'Done : the Product Pricing of Spare Parts & Lubricants and Accessories is cleared.';
END $$;

COMMIT;

-- Check : the first two should be 0
SELECT (SELECT count(*) FROM public."ProductPricing" WHERE "PageType" IN ('SP', 'AC'))      AS "SP / AC pricing left",
       (SELECT count(*) FROM public."ProductPriceIndex" WHERE "ProductType" = 'SP')         AS "SP MRP entries left",
       (SELECT count(*) FROM public."StockBatches"
        WHERE  "ProductType" = 'AC' AND "QuantityOnHand" > 0 AND "Mrp" = 0)                 AS "AC batches in stock with no MRP";
