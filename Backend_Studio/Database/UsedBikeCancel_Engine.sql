ROLLBACK;

-- =====================================================================
-- UsedBikeCancel_Engine.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Resale & Exchange (owner 2026-11-28) : a used bike is never
-- "returned". A posted document is cancelled instead :
--
--   Sales - Used Bikes    : Cancel - the sale journal is reversed,
--                           the bike is In Stock again at the same
--                           value. Money already received stays on
--                           the customer's ledger (refund by a
--                           Payment Voucher).
--   Purchase - Used Bikes : Cancel - the purchase journal is
--                           reversed, its bikes leave the Used Bikes
--                           stock. Refused when a bike is sold, has
--                           make-ready cost on it, or the purchase
--                           is used as exchange value.
--
-- 1. Status 'Cancelled' on both tables
-- 2. Cancel reason / by / date on both tables
-- 3. Page action Cancel on both pages
--
-- Run before the API is started with the new code. Safe to run
-- again. Run the whole script (F5). ASCII only.
-- =====================================================================

DO $$
BEGIN
    IF to_regclass('public."UsedBikeSales"') IS NULL
       OR to_regclass('public."UsedBikePurchases"') IS NULL THEN
        RAISE EXCEPTION 'Run UsedBikeSales_Engine.sql and UsedBikePurchases_Engine.sql first - nothing changed.';
    END IF;
END $$;

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Status : Draft / Posted / Cancelled
-- ---------------------------------------------------------------------

ALTER TABLE "UsedBikeSales" DROP CONSTRAINT IF EXISTS "CK_UsedBikeSales_Status";

ALTER TABLE "UsedBikeSales"
    ADD CONSTRAINT "CK_UsedBikeSales_Status"
    CHECK ("Status" IN ('Draft', 'Posted', 'Cancelled'));

ALTER TABLE "UsedBikePurchases" DROP CONSTRAINT IF EXISTS "CK_UsedBikePurchases_Status";

ALTER TABLE "UsedBikePurchases"
    ADD CONSTRAINT "CK_UsedBikePurchases_Status"
    CHECK ("Status" IN ('Draft', 'Posted', 'Cancelled'));

-- ---------------------------------------------------------------------
-- 2. Who cancelled it, when and why
-- ---------------------------------------------------------------------

ALTER TABLE "UsedBikeSales"
    ADD COLUMN IF NOT EXISTS "CancelReason"  character varying(300) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "CancelledBy"   bigint NULL,
    ADD COLUMN IF NOT EXISTS "CancelledDate" timestamp with time zone NULL;

ALTER TABLE "UsedBikePurchases"
    ADD COLUMN IF NOT EXISTS "CancelReason"  character varying(300) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "CancelledBy"   bigint NULL,
    ADD COLUMN IF NOT EXISTS "CancelledDate" timestamp with time zone NULL;

-- ---------------------------------------------------------------------
-- 3. Page action Cancel on both pages
-- ---------------------------------------------------------------------

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT a."Code", s."Code", 1
FROM   "MasterActivities" a
JOIN   "NavigationSubmenus" s
       ON  s."IsDeleted" = false
       AND (   s."Route" ILIKE '/resale-exchange-shop/%/used-bike-sales'
            OR s."Route" ILIKE '/resale-exchange-shop/%/used-bike-purchases')
WHERE  a."IsDeleted" = false
AND    a."ActivityScope" = 'Page'
AND    a."Name" IN ('Cancel')
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : 2 rows (Cancel on Sales - Used Bikes and on Purchase - Used
-- Bikes). 0 rows = the page action 'Cancel' is missing in Master
-- Activities.
-- ---------------------------------------------------------------------

SELECT s."Name" AS "Page", a."Name" AS "Action"
FROM   "MasterActivityPages" p
JOIN   "MasterActivities" a ON a."Code" = p."MasterActivityCode"
JOIN   "NavigationSubmenus" s ON s."Code" = p."NavigationSubmenuCode"
WHERE  a."Name" = 'Cancel'
AND    (   s."Route" ILIKE '/resale-exchange-shop/%/used-bike-sales'
        OR s."Route" ILIKE '/resale-exchange-shop/%/used-bike-purchases');
