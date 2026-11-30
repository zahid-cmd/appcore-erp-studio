-- =============================================================
-- 01  PURCHASE DELETE : CHECK ONLY (reads, changes nothing)
--     Run on the tenant database (PostgreSQL). Paste the result
--     back. The delete script is written from these counts.
-- =============================================================

DROP TABLE IF EXISTS tmp_p;

CREATE TEMP TABLE tmp_p AS
SELECT 'MB'::text AS t, "PurchaseId" AS id, "PurchaseNo" AS no, "PurchaseOrderId" AS po, "Status" AS st FROM "PurchasesMb"
UNION ALL
SELECT 'SP', "PurchaseId", "PurchaseNo", "PurchaseOrderId", "Status" FROM "PurchasesSp"
UNION ALL
SELECT 'AC', "PurchaseId", "PurchaseNo", "PurchaseOrderId", "Status" FROM "PurchasesAc";

DROP TABLE IF EXISTS tmp_b;

CREATE TEMP TABLE tmp_b AS
SELECT b."StockBatchId" AS id, b."ProductType" AS t, b."Quantity" AS q, b."QuantityOut" AS qout
FROM "StockBatches" b
WHERE b."SourceType" = 'Purchase'
  AND b."SourceNo" IN (SELECT no FROM tmp_p);

SELECT '01 purchases (type / status)' AS item, t || ' ' || st AS detail, COUNT(*)::text AS n FROM tmp_p GROUP BY t, st
UNION ALL
SELECT '02 purchase lines', 'MB', COUNT(*)::text FROM "PurchasesMbLines"
UNION ALL
SELECT '02 purchase lines', 'SP', COUNT(*)::text FROM "PurchasesSpLines"
UNION ALL
SELECT '02 purchase lines', 'AC', COUNT(*)::text FROM "PurchasesAcLines"
UNION ALL
SELECT '03 POs used by purchases', t, COUNT(DISTINCT po)::text FROM tmp_p WHERE po IS NOT NULL GROUP BY t
UNION ALL
SELECT '04 bike units (status)', u."Status", COUNT(*)::text
FROM "MotorBikeUnits" u WHERE u."PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB') GROUP BY u."Status"
UNION ALL
SELECT '05 stock batches', t, COUNT(*)::text FROM tmp_b GROUP BY t
UNION ALL
SELECT '06 batches with qty OUT (sold / moved)', t, COUNT(*)::text FROM tmp_b WHERE qout > 0 GROUP BY t
UNION ALL
SELECT '07 OTHER documents on these batches', m."DocumentType", COUNT(*)::text
FROM "StockMovements" m
WHERE m."StockBatchId" IN (SELECT id FROM tmp_b)
  AND m."DocumentNo" NOT IN (SELECT no FROM tmp_p)
GROUP BY m."DocumentType"
UNION ALL
SELECT '08 allocations on these batches', a."DocumentType", COUNT(*)::text
FROM "StockAllocations" a WHERE a."StockBatchId" IN (SELECT id FROM tmp_b) GROUP BY a."DocumentType"
UNION ALL
SELECT '09 stock movements (purchase own)', '', COUNT(*)::text FROM "StockMovements" WHERE "DocumentNo" IN (SELECT no FROM tmp_p)
UNION ALL
SELECT '10 VAT register rows', '', COUNT(*)::text FROM "VatRegister" WHERE "DocumentNo" IN (SELECT no FROM tmp_p)
UNION ALL
SELECT '11 voucher entry rows', "VoucherType", COUNT(*)::text FROM "VoucherEntries" WHERE "VoucherNo" IN (SELECT no FROM tmp_p) GROUP BY "VoucherType"
UNION ALL
SELECT '12 price index rows', '', COUNT(*)::text FROM "ProductPriceIndex" WHERE "SourceNo" IN (SELECT no FROM tmp_p)
UNION ALL
SELECT '13 receivings (MB)', '', COUNT(*)::text FROM "MotorBikeReceiving" WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB')
UNION ALL
SELECT '13 receivings (SP)', '', COUNT(*)::text FROM "SparePartsLubricantsReceiving" WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'SP')
UNION ALL
SELECT '13 receivings (AC)', '', COUNT(*)::text FROM "AccessoriesReceiving" WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'AC')
UNION ALL
SELECT '14 free accessory dues', '', COUNT(*)::text FROM "PurchaseAccessoryDues" WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB')
UNION ALL
SELECT '14 free accessory takes', '', COUNT(*)::text FROM "PurchaseAccessoryTakes" WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB')
UNION ALL
SELECT '14 free accessory receipts', '', COUNT(*)::text FROM "PurchaseAccessoryReceipts"
WHERE "PurchaseAccessoryDueId" IN (SELECT "PurchaseAccessoryDueId" FROM "PurchaseAccessoryDues" WHERE "PurchaseId" IN (SELECT id FROM tmp_p WHERE t = 'MB'))
UNION ALL
SELECT '15 sales invoices (MB / SP / AC)', 'MB', COUNT(*)::text FROM "SalesInvoicesMb"
UNION ALL
SELECT '15 sales invoices (MB / SP / AC)', 'SP', COUNT(*)::text FROM "SalesInvoicesSp"
UNION ALL
SELECT '15 sales invoices (MB / SP / AC)', 'AC', COUNT(*)::text FROM "SalesInvoicesAc"
ORDER BY 1, 2;
