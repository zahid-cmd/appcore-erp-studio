ROLLBACK;

-- =====================================================================
-- UsedBikeExchange_Engine.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Exchange (owner 2026-11-28) : a customer gives his old bike and
-- takes another. No new page :
--
--   1. Resale & Exchange > Purchase - Used Bikes : the old bike is
--      bought without payment (its value goes on the customer's
--      own ledger).
--   2. Sales Invoice - MB : the button "Exchange" shows the posted
--      purchases of the customer; the one picked counts as paid on
--      the invoice ("Exchange value" in the Payment Summary). No
--      receipt, no new journal : the invoice debits the same ledger.
--
--   Post of the invoice   : the purchase is marked Exchanged
--                           (invoice no, amount, date).
--   Cancel of the invoice : the purchase is free again.
--
-- 1. UsedBikePurchases : ExchangeSalesInvoiceId / No / Amount / Date
-- 2. SalesInvoicesMb / Sp / Ac : ExchangePurchaseId / No / Amount
--    (the three tables share one model; only MB uses them)
--
-- Run after UsedBikePurchases_Engine.sql, before the API is started
-- with the new code. Safe to run again. Run the whole script (F5).
-- ASCII only.
-- =====================================================================

DO $$
BEGIN
    IF to_regclass('public."UsedBikePurchases"') IS NULL THEN
        RAISE EXCEPTION 'UsedBikePurchases does not exist yet : run UsedBikePurchases_Engine.sql first - nothing changed.';
    END IF;

    IF to_regclass('public."SalesInvoicesMb"') IS NULL
       OR to_regclass('public."SalesInvoicesSp"') IS NULL
       OR to_regclass('public."SalesInvoicesAc"') IS NULL THEN
        RAISE EXCEPTION 'The sales invoice tables do not exist - nothing changed.';
    END IF;
END $$;

BEGIN;

-- ---------------------------------------------------------------------
-- 1. The purchase : the invoice it was exchanged on
-- ---------------------------------------------------------------------

ALTER TABLE "UsedBikePurchases"
    ADD COLUMN IF NOT EXISTS "ExchangeSalesInvoiceId" bigint NULL,
    ADD COLUMN IF NOT EXISTS "ExchangeSalesInvoiceNo" character varying(50) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "ExchangeAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "ExchangeDate" date NULL;

-- ---------------------------------------------------------------------
-- 2. The invoices : the purchase taken as the exchange value
-- ---------------------------------------------------------------------

ALTER TABLE "SalesInvoicesMb"
    ADD COLUMN IF NOT EXISTS "ExchangePurchaseId" bigint NULL,
    ADD COLUMN IF NOT EXISTS "ExchangePurchaseNo" character varying(50) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "ExchangeAmount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE "SalesInvoicesSp"
    ADD COLUMN IF NOT EXISTS "ExchangePurchaseId" bigint NULL,
    ADD COLUMN IF NOT EXISTS "ExchangePurchaseNo" character varying(50) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "ExchangeAmount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE "SalesInvoicesAc"
    ADD COLUMN IF NOT EXISTS "ExchangePurchaseId" bigint NULL,
    ADD COLUMN IF NOT EXISTS "ExchangePurchaseNo" character varying(50) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "ExchangeAmount" numeric(18,2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "IX_SalesInvoicesMb_ExchangePurchaseId"
    ON "SalesInvoicesMb" ("ExchangePurchaseId")
    WHERE "ExchangePurchaseId" IS NOT NULL;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : 4 + 3 + 3 + 3 = 13 columns
-- ---------------------------------------------------------------------

SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('UsedBikePurchases', 'SalesInvoicesMb', 'SalesInvoicesSp', 'SalesInvoicesAc')
  AND column_name LIKE 'Exchange%'
ORDER BY table_name, column_name;
