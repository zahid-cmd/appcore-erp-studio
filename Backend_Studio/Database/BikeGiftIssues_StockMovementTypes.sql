ROLLBACK;

/*===============================================================
  BikeGiftIssues_StockMovementTypes.sql   (owner 2026-11-30)

  Free accessories given with a bike : the stock table must
  allow their two movement types :
    GiftIssue        the accessory leaves stock with the bike
    GiftIssueCancel  it comes back when the invoice is cancelled
  They are added to the list the table allows now (whatever the
  list is). Nothing else changes.

  Safe to run again. ASCII only.
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_def text;
    v_new text;
BEGIN
    SELECT pg_get_constraintdef(c.oid) INTO v_def
    FROM   pg_constraint c
    WHERE  c.conname = 'CK_StockMovements_Type'
    AND    c.conrelid = 'public."StockMovements"'::regclass;

    IF v_def IS NULL THEN
        RAISE NOTICE 'CK_StockMovements_Type not found : nothing to change.';
    ELSIF position('GiftIssueCancel' in v_def) > 0 THEN
        RAISE NOTICE 'CK_StockMovements_Type : the gift movement types are there already.';
    ELSE
        -- the list is rebuilt from the names found in the present
        -- check, whatever way PostgreSQL writes it
        SELECT string_agg(quote_literal(x.name), ', ') INTO v_new
        FROM  (SELECT DISTINCT m[1] AS name
               FROM   regexp_matches(v_def, '''([^'']+)''', 'g') AS m
               WHERE  m[1] NOT IN ('GiftIssue', 'GiftIssueCancel')) x;

        IF v_new IS NULL THEN
            RAISE EXCEPTION 'CK_StockMovements_Type has no movement types : %', v_def;
        END IF;

        v_new := 'CHECK ("MovementType" IN (' || v_new || ', ''GiftIssue'', ''GiftIssueCancel''))'
                 || CASE WHEN v_def LIKE '%NOT VALID' THEN ' NOT VALID' ELSE '' END;

        ALTER TABLE public."StockMovements" DROP CONSTRAINT "CK_StockMovements_Type";

        EXECUTE 'ALTER TABLE public."StockMovements" ADD CONSTRAINT "CK_StockMovements_Type" ' || v_new;

        RAISE NOTICE 'CK_StockMovements_Type : GiftIssue and GiftIssueCancel added.';
    END IF;
END $$;

COMMIT;

-- Check : the list must show GiftIssue and GiftIssueCancel
SELECT pg_get_constraintdef(c.oid) AS "Movement types allowed"
FROM   pg_constraint c
WHERE  c.conname = 'CK_StockMovements_Type'
AND    c.conrelid = 'public."StockMovements"'::regclass;
