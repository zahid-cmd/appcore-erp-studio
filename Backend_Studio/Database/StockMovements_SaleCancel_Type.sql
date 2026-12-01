ROLLBACK;

/*===============================================================
  StockMovements_SaleCancel_Type.sql   (2026-12-01)

  Cancel of a posted Sales Invoice failed :
    new row for relation "StockMovements" violates check
    constraint "CK_StockMovements_Type"  (... SaleCancel ...)

  The stock table keeps a list of the movement types it allows.
  "SaleCancel" (the stock that comes back when a posted sales
  invoice is cancelled) was never put in that list.

  This script adds to the list every movement type the program
  writes that is missing from it (SaleCancel, and any other one
  found missing). Types already in the list stay. Nothing else
  changes; no data is touched.

  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_def     text;
    v_have    text[];
    v_need    text[] := ARRAY[
        'Purchase', 'PurchaseCancel', 'Receive', 'ReceiveCancel',
        'Sale', 'SaleCancel', 'SaleReturn',
        'Opening', 'OpeningCancel',
        'Transfer', 'TransferSend', 'TransferReceive', 'TransferCancel',
        'PartsIssue', 'PartsReturn',
        'GiftIssue', 'GiftIssueCancel'];
    v_missing text[];
    v_all     text[];
    v_new     text;
BEGIN
    SELECT pg_get_constraintdef(c.oid) INTO v_def
    FROM   pg_constraint c
    WHERE  c.conname = 'CK_StockMovements_Type'
    AND    c.conrelid = 'public."StockMovements"'::regclass;

    IF v_def IS NULL THEN
        RAISE NOTICE 'CK_StockMovements_Type not found : nothing to change.';
        RETURN;
    END IF;

    -- the names in the present check, whatever way PostgreSQL
    -- writes it
    SELECT array_agg(DISTINCT m[1]) INTO v_have
    FROM   regexp_matches(v_def, '''([^'']+)''', 'g') AS m;

    IF v_have IS NULL THEN
        RAISE EXCEPTION 'CK_StockMovements_Type has no movement types : %', v_def;
    END IF;

    SELECT array_agg(n ORDER BY n) INTO v_missing
    FROM   unnest(v_need) AS n
    WHERE  n <> ALL (v_have);

    IF v_missing IS NULL THEN
        RAISE NOTICE 'CK_StockMovements_Type : nothing is missing.';
        RETURN;
    END IF;

    v_all := v_have || v_missing;

    SELECT string_agg(quote_literal(n), ', ') INTO v_new
    FROM   unnest(v_all) AS n;

    v_new := 'CHECK ("MovementType" IN (' || v_new || '))'
             || CASE WHEN v_def LIKE '%NOT VALID' THEN ' NOT VALID' ELSE '' END;

    ALTER TABLE public."StockMovements" DROP CONSTRAINT "CK_StockMovements_Type";

    EXECUTE 'ALTER TABLE public."StockMovements" ADD CONSTRAINT "CK_StockMovements_Type" ' || v_new;

    RAISE NOTICE 'CK_StockMovements_Type : added %', array_to_string(v_missing, ', ');
END $$;

COMMIT;

-- Check : the list must show SaleCancel
SELECT pg_get_constraintdef(c.oid) AS "Movement types allowed"
FROM   pg_constraint c
WHERE  c.conname = 'CK_StockMovements_Type'
AND    c.conrelid = 'public."StockMovements"'::regclass;
