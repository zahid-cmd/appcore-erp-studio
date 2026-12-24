ROLLBACK;

/*===============================================================
  TestClear_ServiceCafe.sql   (owner 2026-12-23)

  Clears the TEST database so that the Service Cafe can be tested
  again from the first purchase. Run it again after every test.

  ONLY FOR THE TEST DATABASE AppCoreERP_Studio. On any other
  database it stops and changes nothing.

  DELETES :
    every Purchase - Cafe, Purchase Return - Cafe, Cafe Sale,
    Token Serve and Day End - Cafe, with their lines, the cafe
    stock batches, their postings (PICF / PRCF / SICF / TSCF /
    DECF), the Receipt Vouchers of the cafe sales and their
    history.

  KEPT :
    Cafe Items, Item Categories, Item Sub Categories and prices,
    the customers made from a cafe sale, the job cards, Posting
    Setup, and everything outside the cafe.

  The numbers PICF / PRCF / SICF / TSCF / DECF start again; RV goes
  back to the highest number still in use.

  One transaction : any error and nothing changes.
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_nos     text[];
    v_rv_nos  text[];
    v_rv_ids  bigint[];
    v_docs    text[];
    n         bigint;
BEGIN

    -- ===========================================================
    -- 0. Only on the test database
    -- ===========================================================

    IF upper(current_database()) <> 'APPCOREERP_STUDIO' THEN
        RAISE EXCEPTION 'This is not the test database (this is %). The test clear runs only on AppCoreERP_Studio. Nothing changed.', current_database();
    END IF;

    IF to_regclass('public."CafePurchases"') IS NULL
       OR to_regclass('public."CafeSales"') IS NULL
       OR to_regclass('public."CafeTokenServes"') IS NULL
       OR to_regclass('public."CafeDayEnds"') IS NULL
       OR to_regclass('public."CafePurchaseReturns"') IS NULL THEN
        RAISE EXCEPTION 'A Service Cafe table does not exist : run the ServiceCafe_*.sql scripts first. Nothing changed.';
    END IF;

    -- ===========================================================
    -- 1. What goes
    -- ===========================================================

    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
    INTO   v_nos
    FROM  (SELECT "PurchaseNo" AS x FROM public."CafePurchases"
           UNION ALL
           SELECT "ReturnNo"   FROM public."CafePurchaseReturns"
           UNION ALL
           SELECT "SaleNo"     FROM public."CafeSales"
           UNION ALL
           SELECT "DayEndNo"   FROM public."CafeDayEnds"
           UNION ALL
           SELECT e."VoucherNo"
           FROM   public."VoucherEntries" e
           WHERE  e."VoucherType" IN ('PICF', 'PRCF', 'SICF', 'TSCF', 'DECF')) q
    WHERE  COALESCE(x, '') <> '';

    -- the receipts of the cafe sales
    SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
    INTO   v_rv_nos
    FROM  (SELECT trim(regexp_split_to_table(COALESCE(h."ReceiptVoucherNo", ''), ',')) AS x
           FROM   public."CafeSales" h
           UNION ALL
           SELECT v."VoucherNo"
           FROM   public."ReceiptVoucher" v
           JOIN   public."CafeSales" h ON h."ReceiptVoucherId" = v."ReceiptVoucherId") q
    WHERE  COALESCE(x, '') <> '';

    SELECT COALESCE(array_agg(v."ReceiptVoucherId"), ARRAY[]::bigint[])
    INTO   v_rv_ids
    FROM   public."ReceiptVoucher" v
    WHERE  v."VoucherNo" = ANY (v_rv_nos);

    v_docs := v_nos || v_rv_nos;

    RAISE NOTICE 'Cafe documents : %, receipts : %', cardinality(v_nos), cardinality(v_rv_ids);

    -- ===========================================================
    -- 2. History
    -- ===========================================================

    DELETE FROM public."ActivityHistories"
    WHERE  "EntityName" IN ('Cafe Purchase', 'Purchase Return - Cafe', 'Cafe Sale', 'Token Serve', 'Day End - Cafe')
    OR     ("EntityName" = 'ReceiptVoucher' AND "EntityId" = ANY (v_rv_ids));

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'History : %', n;

    -- ===========================================================
    -- 3. The receipts of the cafe sales
    -- ===========================================================

    DELETE FROM public."ReceiptVoucherLines"    WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
    DELETE FROM public."ReceiptVoucherPayments" WHERE "ReceiptVoucherId" = ANY (v_rv_ids);
    DELETE FROM public."ReceiptVoucher"         WHERE "ReceiptVoucherId" = ANY (v_rv_ids);

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Receipt Vouchers : %', n;

    -- ===========================================================
    -- 4. The documents (every one : the stock goes with them)
    -- ===========================================================

    DELETE FROM public."CafeTokenServeBatches";
    DELETE FROM public."CafeTokenServes";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Token Serves : %', n;

    DELETE FROM public."CafeSaleBatches";
    DELETE FROM public."CafeSaleLines";
    DELETE FROM public."CafeSales";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Cafe Sales : %', n;

    DELETE FROM public."CafeDayEndBatches";
    DELETE FROM public."CafeDayEndLines";
    DELETE FROM public."CafeDayEnds";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Day Ends : %', n;

    DELETE FROM public."CafePurchaseReturnBatches";
    DELETE FROM public."CafePurchaseReturnLines";
    DELETE FROM public."CafePurchaseReturns";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchase Returns : %', n;

    DELETE FROM public."CafeStockBatches";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Stock batches : %', n;

    DELETE FROM public."CafePurchaseLines";
    DELETE FROM public."CafePurchases";
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Purchases : %', n;

    -- the VAT register rows of the cafe (purchase and sale)
    DELETE FROM public."VatRegister" WHERE "DocumentType" IN ('PICF', 'SICF');
    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'VAT register rows : %', n;

    -- ===========================================================
    -- 5. The postings
    -- ===========================================================

    DELETE FROM public."VoucherEntries"
    WHERE  "VoucherType" IN ('PICF', 'PRCF', 'SICF', 'TSCF', 'DECF')
    OR     "VoucherNo" = ANY (v_docs);

    GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'Postings : %', n;

    -- ===========================================================
    -- 6. Numbers
    -- ===========================================================

    IF to_regclass('public."VoucherSequences"') IS NOT NULL THEN
        UPDATE public."VoucherSequences"
        SET    "LastNumber"   = 0,
               "ModifiedDate" = now()
        WHERE  "Prefix" IN ('PICF', 'PRCF', 'SICF', 'TSCF', 'DECF');

        -- RV : the highest number still in use
        UPDATE public."VoucherSequences" s
        SET    "LastNumber"   = COALESCE(
                   (
                       SELECT max(substring(d.no FROM '([0-9]+)$')::integer)
                       FROM  (SELECT e."VoucherNo" AS no FROM public."VoucherEntries" e
                              UNION
                              SELECT "VoucherNo" FROM public."ReceiptVoucher") d
                       WHERE  d.no LIKE s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                                       || lpad(s."PeriodMonth"::text, 2, '0') || '-%'
                       AND    d.no ~ '^[A-Za-z]+-[0-9]+-[0-9]+-[0-9]+-[0-9]+$'
                   ), 0),
               "ModifiedDate" = now()
        WHERE  s."Prefix" = 'RV';

        GET DIAGNOSTICS n = ROW_COUNT; RAISE NOTICE 'RV counters set back : %', n;
    END IF;

    RAISE NOTICE 'Done : the Service Cafe is cleared. Items and prices are kept, numbers start again.';
END $$;

COMMIT;

-- Check : what is left (should be 0)
SELECT (SELECT count(*) FROM public."CafePurchases")       AS "Purchases left",
       (SELECT count(*) FROM public."CafePurchaseReturns") AS "Returns left",
       (SELECT count(*) FROM public."CafeSales")           AS "Sales left",
       (SELECT count(*) FROM public."CafeTokenServes")     AS "Tokens left",
       (SELECT count(*) FROM public."CafeDayEnds")         AS "Day ends left",
       (SELECT count(*) FROM public."CafeStockBatches")    AS "Stock batches left",
       (SELECT count(*) FROM public."VoucherEntries" WHERE "VoucherType" IN ('PICF', 'PRCF', 'SICF', 'TSCF', 'DECF')) AS "Cafe postings left";
