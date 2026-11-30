ROLLBACK;

-- =====================================================================
-- Accounts_BusinessLine_RX.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Accounting business line RX = Resale & Exchange (owner 2026-11-28),
-- the fifth line beside MB / SP / AC / SV.
--
-- The three used bike ledgers get the line. They are found by their
-- Posting Setup purpose code, never by a name :
--
--   USED-BIKES-STOCK          Used Bikes Stock
--   USED-BIKE-SALES           Used Bike Sales
--   USED-BIKE-COST-OF-SALES   Cost of Used Bikes Sold
--
-- The line is set on the LEDGER (a ledger's own line wins over its
-- Account Class), so the classes are not touched. A ledger that
-- already has a line of its own is left as it is.
--
-- No journal is changed : the statements read the line from the
-- ledger, so the used bike sales of the past move to the new line by
-- themselves.
--
-- Run after UsedBikes_Ledgers.sql and Accounts_Code_Oriented.sql.
-- Safe to run again. Run the whole script (F5). ASCII only.
-- =====================================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM   information_schema.columns
        WHERE  table_schema = 'public'
        AND    table_name = 'GeneralLedgers'
        AND    column_name = 'BusinessLine'
    ) THEN
        RAISE EXCEPTION 'Run Accounts_Code_Oriented.sql first - nothing changed.';
    END IF;
END $$;

BEGIN;

UPDATE public."GeneralLedgers" l
SET    "BusinessLine" = 'RX'
FROM   public."PostingSetups" p
WHERE  p."PurposeCode" IN ('USED-BIKES-STOCK', 'USED-BIKE-SALES', 'USED-BIKE-COST-OF-SALES')
AND    l."LedgerCode" = p."LedgerCode"
AND    NOT l."IsDeleted"
AND    COALESCE(l."BusinessLine", '') = '';

COMMIT;

-- ---------------------------------------------------------------------
-- Check : three rows, each with Line = RX. An empty Ledger means the
-- purpose has no ledger in Posting Setup yet (set it there, then run
-- this script again).
-- ---------------------------------------------------------------------

SELECT p."PurposeCode",
       p."LedgerCode",
       COALESCE(l."LedgerName", '')   AS "Ledger",
       COALESCE(l."BusinessLine", '') AS "Line"
FROM   public."PostingSetups" p
LEFT JOIN public."GeneralLedgers" l ON l."LedgerCode" = p."LedgerCode" AND NOT l."IsDeleted"
WHERE  p."PurposeCode" IN ('USED-BIKES-STOCK', 'USED-BIKE-SALES', 'USED-BIKE-COST-OF-SALES')
ORDER  BY p."PurposeCode";
