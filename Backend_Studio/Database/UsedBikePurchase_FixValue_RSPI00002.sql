ROLLBACK;

-- =====================================================================
-- UsedBikePurchase_FixValue_RSPI00002.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- One-time correction on the TEST database (AppCoreERP_Studio) :
-- posted purchase RSPI-010401-2627-11-00002 (one bike) was typed
-- 2,20,000 instead of 80,000.
--
-- Changes the value in the four places a posted purchase writes :
--   1. UsedBikePurchases.TotalAmount
--   2. UsedBikePurchaseLines.PurchasePrice
--   3. UsedBikes.AcquiredValue          (the bike in the stock)
--   4. VoucherEntries Debit / Credit    (the RSPI journal)
--
-- Stops without changing anything when the purchase is not found,
-- has more than one bike, is not at 2,20,000, is already exchanged,
-- or its bike is no longer in stock. Safe to run again (second run
-- only says it is already 80,000). Run the whole script (F5).
-- ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_no      text    := 'RSPI-010401-2627-11-00002';
    v_old     numeric := 220000;
    v_new     numeric := 80000;
    v_id      bigint;
    v_total   numeric;
    v_lines   integer;
    v_status  text;
    v_exch    bigint;
    v_bikes   integer;
    v_rows    integer;
BEGIN
    SELECT p."UsedBikePurchaseId", p."TotalAmount", p."Status", p."ExchangeSalesInvoiceId"
    INTO   v_id, v_total, v_status, v_exch
    FROM   "UsedBikePurchases" p
    WHERE  p."PurchaseNo" = v_no
    AND    p."IsDeleted" = false;

    IF v_id IS NULL THEN
        RAISE EXCEPTION 'Purchase % was not found - nothing changed.', v_no;
    END IF;

    IF v_total = v_new THEN
        RAISE NOTICE 'Purchase % is already % - nothing to do.', v_no, v_new;
        RETURN;
    END IF;

    IF v_status <> 'Posted' THEN
        RAISE EXCEPTION 'Purchase % is % : change a draft on the page - nothing changed.', v_no, v_status;
    END IF;

    IF v_total <> v_old THEN
        RAISE EXCEPTION 'Purchase % is at %, not % - nothing changed.', v_no, v_total, v_old;
    END IF;

    IF v_exch IS NOT NULL THEN
        RAISE EXCEPTION 'Purchase % is already exchanged on a sales invoice - nothing changed.', v_no;
    END IF;

    SELECT count(*) INTO v_lines
    FROM   "UsedBikePurchaseLines" l
    WHERE  l."UsedBikePurchaseId" = v_id;

    IF v_lines <> 1 THEN
        RAISE EXCEPTION 'Purchase % has % bikes : this script is for one bike - nothing changed.', v_no, v_lines;
    END IF;

    -- The bike must still be in the stock at the old value
    SELECT count(*) INTO v_bikes
    FROM   "UsedBikes" b
    WHERE  b."Source" = 'Purchase'
    AND    b."SourceNo" = v_no
    AND    b."AcquiredValue" = v_old
    AND    b."Status" = 'InStock';

    IF v_bikes <> 1 THEN
        RAISE EXCEPTION 'The bike of purchase % is not in stock at % (sold, or changed) - nothing changed.', v_no, v_old;
    END IF;

    -- 1. The purchase
    UPDATE "UsedBikePurchases"
    SET    "TotalAmount" = v_new
    WHERE  "UsedBikePurchaseId" = v_id;

    -- 2. Its bike line
    UPDATE "UsedBikePurchaseLines"
    SET    "PurchasePrice" = v_new
    WHERE  "UsedBikePurchaseId" = v_id;

    -- 3. The bike in the stock
    UPDATE "UsedBikes"
    SET    "AcquiredValue" = v_new
    WHERE  "Source" = 'Purchase'
    AND    "SourceNo" = v_no;

    -- 4. The journal : Dr Used Bikes Stock / Cr the customer
    UPDATE "VoucherEntries"
    SET    "Debit"  = CASE WHEN "Debit"  = v_old THEN v_new ELSE "Debit"  END,
           "Credit" = CASE WHEN "Credit" = v_old THEN v_new ELSE "Credit" END
    WHERE  "VoucherType" = 'RSPI'
    AND    "VoucherNo" = v_no
    AND    ("Debit" = v_old OR "Credit" = v_old);

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows <> 2 THEN
        RAISE EXCEPTION 'The journal of % has % rows at % (2 expected) - nothing changed.', v_no, v_rows, v_old;
    END IF;

    RAISE NOTICE 'Purchase % : % -> % (purchase, line, stock bike, 2 journal rows).', v_no, v_old, v_new;
END $$;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : every figure should read 80000
-- ---------------------------------------------------------------------

SELECT 'Purchase' AS "Where", p."TotalAmount" AS "Amount"
FROM   "UsedBikePurchases" p
WHERE  p."PurchaseNo" = 'RSPI-010401-2627-11-00002'
UNION ALL
SELECT 'Stock bike', b."AcquiredValue"
FROM   "UsedBikes" b
WHERE  b."Source" = 'Purchase' AND b."SourceNo" = 'RSPI-010401-2627-11-00002'
UNION ALL
SELECT 'Journal debit', sum(e."Debit")
FROM   "VoucherEntries" e
WHERE  e."VoucherType" = 'RSPI' AND e."VoucherNo" = 'RSPI-010401-2627-11-00002'
UNION ALL
SELECT 'Journal credit', sum(e."Credit")
FROM   "VoucherEntries" e
WHERE  e."VoucherType" = 'RSPI' AND e."VoucherNo" = 'RSPI-010401-2627-11-00002';
