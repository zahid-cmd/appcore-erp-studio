-- =============================================================
-- 02  DELETE EVERY PURCHASE (MB / SP / AC) AND ALL IT POSTED
--     POs stay; they are freed (billed qty 0, re-opened).
--
--     DEV DATA ONLY (2026-11-28). PostgreSQL, tenant database.
--
--     SAFE BY DEFAULT : it ends with ROLLBACK, so the first run
--     only shows what WOULD be deleted. Check the counts, then
--     change the last line ROLLBACK to COMMIT and run again.
--
--     It STOPS (error, nothing changed) if any stock of these
--     purchases was already sold / moved / allocated, or any bike
--     chassis is past In Stock.
-- =============================================================

BEGIN;

-- ---------- what goes ----------------------------------------

DROP TABLE IF EXISTS tmp_p;
CREATE TEMP TABLE tmp_p AS
SELECT 'MB'::text AS t, "PurchaseId" AS id, "PurchaseNo"::text AS no FROM "PurchasesMb"
UNION ALL
SELECT 'SP', "PurchaseId", "PurchaseNo" FROM "PurchasesSp"
UNION ALL
SELECT 'AC', "PurchaseId", "PurchaseNo" FROM "PurchasesAc";

-- Product Receiving documents of these purchases (incl. the
-- automatic "received on purchase" ones)
DROP TABLE IF EXISTS tmp_r;
CREATE TEMP TABLE tmp_r AS
SELECT 'MB'::text AS t, "ReceivingId" AS id, "ReceivingNo"::text AS no FROM "MotorBikeReceiving"
WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB')
UNION ALL
SELECT 'SP', "ReceivingId", "ReceivingNo" FROM "SparePartsLubricantsReceiving"
WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'SP')
UNION ALL
SELECT 'AC', "ReceivingId", "ReceivingNo" FROM "AccessoriesReceiving"
WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'AC');

-- Free accessory dues of the MB purchases
DROP TABLE IF EXISTS tmp_d;
CREATE TEMP TABLE tmp_d AS
SELECT "PurchaseAccessoryDueId" AS id FROM "PurchaseAccessoryDues"
WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB');

-- Document numbers that belong to the purchases
DROP TABLE IF EXISTS tmp_no;
CREATE TEMP TABLE tmp_no AS
SELECT no FROM tmp_p
UNION
SELECT no FROM tmp_r
UNION
SELECT "ReceivingNo"::text FROM "PurchaseAccessoryReceipts" WHERE "PurchaseAccessoryDueId" IN (SELECT id FROM tmp_d);

-- Stock batches made by them (purchase lines + free accessories)
DROP TABLE IF EXISTS tmp_b;
CREATE TEMP TABLE tmp_b AS
SELECT "StockBatchId" AS id FROM "StockBatches"
WHERE ("SourceType" = 'Purchase' AND "SourceNo" IN (SELECT no FROM tmp_p))
   OR "BatchNo" IN (SELECT "BatchNo" FROM "PurchaseAccessoryReceipts" WHERE "PurchaseAccessoryDueId" IN (SELECT id FROM tmp_d));

-- ---------- guard : nothing sold / moved ---------------------

DO $$
DECLARE
    other_moves int;
    allocs int;
    units int;
BEGIN
    SELECT COUNT(*) INTO other_moves
    FROM "StockMovements"
    WHERE "StockBatchId" IN (SELECT id FROM tmp_b)
      AND "DocumentNo" NOT IN (SELECT no FROM tmp_no);

    SELECT COUNT(*) INTO allocs
    FROM "StockAllocations"
    WHERE "StockBatchId" IN (SELECT id FROM tmp_b);

    SELECT COUNT(*) INTO units
    FROM "MotorBikeUnits"
    WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB')
      AND "Status" NOT IN ('Pending', 'InStock');

    IF other_moves > 0 OR allocs > 0 OR units > 0 THEN
        RAISE EXCEPTION 'STOPPED, nothing deleted : % stock movements by other documents, % allocations, % bike chassis sold / allocated. These purchases are in use.', other_moves, allocs, units;
    END IF;
END $$;

-- ---------- 1. free the purchase orders ----------------------

UPDATE "PurchaseOrdersMbLines" SET "BilledQuantity" = 0
WHERE "PurchaseOrderLineId" IN (SELECT "PurchaseOrderLineId" FROM "PurchasesMbLines" WHERE "PurchaseOrderLineId" IS NOT NULL);
UPDATE "PurchaseOrdersSpLines" SET "BilledQuantity" = 0
WHERE "PurchaseOrderLineId" IN (SELECT "PurchaseOrderLineId" FROM "PurchasesSpLines" WHERE "PurchaseOrderLineId" IS NOT NULL);
UPDATE "PurchaseOrdersAcLines" SET "BilledQuantity" = 0
WHERE "PurchaseOrderLineId" IN (SELECT "PurchaseOrderLineId" FROM "PurchasesAcLines" WHERE "PurchaseOrderLineId" IS NOT NULL);

-- Completed, or Closed Short by "balance not carried" : open again
UPDATE "PurchaseOrdersMb"
SET "Status" = CASE WHEN "PlacedDate" IS NULL THEN 'Approved' ELSE 'Placed' END,
    "CloseReason" = '', "ClosedBy" = NULL, "ClosedDate" = NULL
WHERE "PurchaseOrderId" IN (SELECT "PurchaseOrderId" FROM "PurchasesMb" WHERE "PurchaseOrderId" IS NOT NULL)
  AND ("Status" = 'Completed' OR ("Status" = 'Closed Short' AND "CloseReason" LIKE 'Balance not carried%'));
UPDATE "PurchaseOrdersSp"
SET "Status" = CASE WHEN "PlacedDate" IS NULL THEN 'Approved' ELSE 'Placed' END,
    "CloseReason" = '', "ClosedBy" = NULL, "ClosedDate" = NULL
WHERE "PurchaseOrderId" IN (SELECT "PurchaseOrderId" FROM "PurchasesSp" WHERE "PurchaseOrderId" IS NOT NULL)
  AND ("Status" = 'Completed' OR ("Status" = 'Closed Short' AND "CloseReason" LIKE 'Balance not carried%'));
UPDATE "PurchaseOrdersAc"
SET "Status" = CASE WHEN "PlacedDate" IS NULL THEN 'Approved' ELSE 'Placed' END,
    "CloseReason" = '', "ClosedBy" = NULL, "ClosedDate" = NULL
WHERE "PurchaseOrderId" IN (SELECT "PurchaseOrderId" FROM "PurchasesAc" WHERE "PurchaseOrderId" IS NOT NULL)
  AND ("Status" = 'Completed' OR ("Status" = 'Closed Short' AND "CloseReason" LIKE 'Balance not carried%'));

-- ---------- 2. postings and stock ----------------------------

DELETE FROM "VoucherEntries"    WHERE "VoucherNo"  IN (SELECT no FROM tmp_no);
DELETE FROM "VatRegister"       WHERE "DocumentNo" IN (SELECT no FROM tmp_no);
DELETE FROM "StockMovements"    WHERE "StockBatchId" IN (SELECT id FROM tmp_b) OR "DocumentNo" IN (SELECT no FROM tmp_no);
DELETE FROM "ProductPriceIndex" WHERE "SourceNo"   IN (SELECT no FROM tmp_p);
DELETE FROM "StockBatches"      WHERE "StockBatchId" IN (SELECT id FROM tmp_b);

-- ---------- 3. receivings, bikes, free accessories -----------

DELETE FROM "MotorBikeReceivingLines"            WHERE "ReceivingId" IN (SELECT id FROM tmp_r WHERE t = 'MB');
DELETE FROM "MotorBikeReceiving"                 WHERE "ReceivingId" IN (SELECT id FROM tmp_r WHERE t = 'MB');
DELETE FROM "SparePartsLubricantsReceivingLines" WHERE "ReceivingId" IN (SELECT id FROM tmp_r WHERE t = 'SP');
DELETE FROM "SparePartsLubricantsReceiving"      WHERE "ReceivingId" IN (SELECT id FROM tmp_r WHERE t = 'SP');
DELETE FROM "AccessoriesReceivingLines"          WHERE "ReceivingId" IN (SELECT id FROM tmp_r WHERE t = 'AC');
DELETE FROM "AccessoriesReceiving"               WHERE "ReceivingId" IN (SELECT id FROM tmp_r WHERE t = 'AC');

DELETE FROM "MotorBikeUnits" WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB');

DELETE FROM "PurchaseAccessoryReceipts" WHERE "PurchaseAccessoryDueId" IN (SELECT id FROM tmp_d);
DELETE FROM "PurchaseAccessoryDues"     WHERE "PurchaseAccessoryDueId" IN (SELECT id FROM tmp_d);
DELETE FROM "PurchaseAccessoryTakes"    WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB');

-- ---------- 4. the purchases ---------------------------------

DELETE FROM "PurchasesMbLines";
DELETE FROM "PurchasesMb";
DELETE FROM "PurchasesSpLines";
DELETE FROM "PurchasesSp";
DELETE FROM "PurchasesAcLines";
DELETE FROM "PurchasesAc";

-- ---------- result : all must be 0 ---------------------------

SELECT 'purchases left' AS item, (SELECT COUNT(*) FROM "PurchasesMb") + (SELECT COUNT(*) FROM "PurchasesSp") + (SELECT COUNT(*) FROM "PurchasesAc") AS n
UNION ALL SELECT 'purchase batches left', COUNT(*) FROM "StockBatches" WHERE "SourceType" = 'Purchase'
UNION ALL SELECT 'purchase vouchers left', COUNT(*) FROM "VoucherEntries" WHERE "VoucherType" IN ('PIMB', 'PISP', 'PIAC')
UNION ALL SELECT 'bike chassis from purchases left', COUNT(*) FROM "MotorBikeUnits" WHERE "PurchaseId" IS NOT NULL
UNION ALL SELECT 'PO lines still billed', (SELECT COUNT(*) FROM "PurchaseOrdersMbLines" WHERE "BilledQuantity" > 0) + (SELECT COUNT(*) FROM "PurchaseOrdersSpLines" WHERE "BilledQuantity" > 0) + (SELECT COUNT(*) FROM "PurchaseOrdersAcLines" WHERE "BilledQuantity" > 0);

-- First run : ROLLBACK (nothing kept). When the result is right,
-- change this to COMMIT and run the whole script again.
ROLLBACK;
