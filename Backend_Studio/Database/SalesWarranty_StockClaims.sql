ROLLBACK;

-- ============================================================
-- SalesWarranty_StockClaims.sql                   (2026-12-31)
--
-- Sales Warranty (owner 2026-12-31) : a warranty claim for a bike
-- of the showroom stock, found defective at PDI or at delivery
-- (in stock, or invoiced and not delivered yet). The same claim
-- table as Service Warranty, told apart by "Kind".
--
--   1. SalesWarrantyClaims : Kind ('Service' / 'Sales'),
--      MotorBikeUnitId (the stock bike), SalesInvoiceNo (when the
--      bike is invoiced already)
--   2. The page actions of Service Warranty are linked to the
--      page Sales Warranty as well
--
-- Run BEFORE the API is started with the new code.
-- AFTER : Build & Restart API; Security & Permission > Role
-- Management > Activity Assignment -> tick Add / Edit / Delete /
-- Restore / Approve / Cancel on Sales Warranty for the roles that
-- may do them; log in again.
--
-- Needed on every database. Safe to run again. Run the whole
-- script (F5). ASCII only.
-- ============================================================

BEGIN;

ALTER TABLE "SalesWarrantyClaims" ADD COLUMN IF NOT EXISTS "Kind" varchar(10) NOT NULL DEFAULT 'Service';

ALTER TABLE "SalesWarrantyClaims" ADD COLUMN IF NOT EXISTS "MotorBikeUnitId" bigint NULL;

ALTER TABLE "SalesWarrantyClaims" ADD COLUMN IF NOT EXISTS "SalesInvoiceNo" varchar(40) NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS "IX_SalesWarrantyClaims_Kind" ON "SalesWarrantyClaims" ("Kind");

INSERT INTO "MasterActivityPages" ("MasterActivityCode", "NavigationSubmenuCode", "CreatedBy")
SELECT p."MasterActivityCode", t."Code", 1
FROM   "MasterActivityPages" p
JOIN   "NavigationSubmenus" s
       ON  s."Code" = p."NavigationSubmenuCode"
       AND s."IsDeleted" = false
       AND lower(s."Route") = '/warranty-management/warranty-control/service-warranty'
JOIN   "NavigationSubmenus" t
       ON  t."IsDeleted" = false
       AND lower(t."Route") = '/warranty-management/warranty-control/sales-warranty'
ON CONFLICT ("MasterActivityCode", "NavigationSubmenuCode") DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM "NavigationSubmenus"
                   WHERE "IsDeleted" = false
                   AND   lower("Route") = '/warranty-management/warranty-control/sales-warranty') THEN
        RAISE NOTICE 'Page Sales Warranty was not found by its route (run WarrantyManagement_Restructure.sql first, then this script again).';
    END IF;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT s."Name" AS "Page", s."Route",
       COALESCE((SELECT string_agg(a."Name", ', ' ORDER BY a."DisplayOrder")
                 FROM   "MasterActivityPages" p
                 JOIN   "MasterActivities" a ON a."Code" = p."MasterActivityCode" AND a."IsDeleted" = false
                 WHERE  p."NavigationSubmenuCode" = s."Code"), '') AS "Page Actions"
FROM   "NavigationSubmenus" s
WHERE  lower(s."Route") IN ('/warranty-management/warranty-control/service-warranty',
                            '/warranty-management/warranty-control/sales-warranty')
AND    s."IsDeleted" = false;
