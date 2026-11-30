ROLLBACK;

-- =====================================================================
-- UsedBikeExchange_Uses_Repair.sql   (2026-11-29)
-- ---------------------------------------------------------------------
-- Exchange on the Sales Invoice - MB : a posted invoice took the
-- exchange value, but the mark on the purchase (Purchase - Used Bikes,
-- column Exchanged On) was not saved - the code prepared it and did
-- not save it for a plain invoice (fixed in the API, 2026-11-29).
--
-- This script writes the missing marks of the invoices posted before
-- the fix :
--   1. one use row (UsedBikePurchaseExchanges) for every posted
--      Sales Invoice - MB with an exchange value and no use row
--      (not when the invoice has a posted Sales Return : check that
--      one by hand)
--   2. the purchase : the total used and the last invoice
--
-- No journal is touched. Safe to run again. Run the whole script (F5).
-- ASCII only.
-- =====================================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM   information_schema.tables
        WHERE  table_schema = 'public'
        AND    table_name = 'UsedBikePurchaseExchanges'
    ) THEN
        RAISE EXCEPTION 'Run UsedBikeExchange_Uses.sql first - nothing changed.';
    END IF;
END $$;

BEGIN;

-- ---------------------------------------------------------------------
-- 1. The missing use rows
-- ---------------------------------------------------------------------

INSERT INTO "UsedBikePurchaseExchanges"
    ("UsedBikePurchaseId", "SalesInvoiceId", "SalesInvoiceNo", "ExchangeDate", "Amount", "CreatedBy", "CreatedDate")
SELECT p."UsedBikePurchaseId",
       i."SalesInvoiceId",
       i."InvoiceNo",
       i."InvoiceDate",
       i."ExchangeAmount",
       COALESCE(i."PostedBy", i."CreatedBy"),
       now()
FROM   "SalesInvoicesMb" i
JOIN   "UsedBikePurchases" p
       ON  p."UsedBikePurchaseId" = i."ExchangePurchaseId"
       AND p."IsDeleted" = false
WHERE  i."IsDeleted" = false
AND    i."Status" = 'Posted'
AND    i."ExchangePurchaseId" > 0
AND    i."ExchangeAmount" > 0
AND    NOT EXISTS (
           SELECT 1
           FROM   "UsedBikePurchaseExchanges" e
           WHERE  e."UsedBikePurchaseId" = p."UsedBikePurchaseId"
           AND    e."SalesInvoiceId" = i."SalesInvoiceId"
       )
AND    NOT EXISTS (
           SELECT 1
           FROM   "SalesReturns" r
           WHERE  r."IsDeleted" = false
           AND    r."ProductType" = 'MB'
           AND    r."SalesInvoiceId" = i."SalesInvoiceId"
           AND    r."Status" = 'Posted'
       );

-- ---------------------------------------------------------------------
-- 2. The purchase : the total used, the last invoice
-- ---------------------------------------------------------------------

UPDATE "UsedBikePurchases" p
SET    "ExchangeAmount"         = u."Used",
       "ExchangeSalesInvoiceId" = l."SalesInvoiceId",
       "ExchangeSalesInvoiceNo" = l."SalesInvoiceNo",
       "ExchangeDate"           = l."ExchangeDate"
FROM   (
           SELECT e."UsedBikePurchaseId",
                  sum(e."Amount") AS "Used"
           FROM   "UsedBikePurchaseExchanges" e
           GROUP  BY e."UsedBikePurchaseId"
       ) u
JOIN   LATERAL (
           SELECT e."SalesInvoiceId",
                  e."SalesInvoiceNo",
                  e."ExchangeDate"
           FROM   "UsedBikePurchaseExchanges" e
           WHERE  e."UsedBikePurchaseId" = u."UsedBikePurchaseId"
           ORDER  BY e."ExchangeDate" DESC, e."UsedBikePurchaseExchangeId" DESC
           LIMIT  1
       ) l ON true
WHERE  p."UsedBikePurchaseId" = u."UsedBikePurchaseId"
AND    (
           p."ExchangeAmount" <> u."Used"
           OR p."ExchangeSalesInvoiceId" IS DISTINCT FROM l."SalesInvoiceId"
       );

COMMIT;

-- ---------------------------------------------------------------------
-- Check : every purchase used as exchange value
-- ---------------------------------------------------------------------

SELECT p."PurchaseNo",
       p."TotalAmount",
       p."ExchangeAmount",
       p."ExchangeSalesInvoiceNo",
       p."ExchangeDate"
FROM   "UsedBikePurchases" p
WHERE  p."ExchangeSalesInvoiceId" IS NOT NULL
ORDER  BY p."PurchaseNo";
