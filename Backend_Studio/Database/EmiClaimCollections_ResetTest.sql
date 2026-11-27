ROLLBACK;

-- =====================================================================
-- EmiClaimCollections_ResetTest.sql   (2026-11-24)
-- ---------------------------------------------------------------------
-- TEST DATABASE ONLY. Never run this on a client's live database.
--
-- Deletes EVERY EMI Claim Collection, so the testing can start again :
--     the collections and their lines
--     their Receipt Vouchers (Bank / Cash) and Journal Vouchers
--       (Adjust with Supplier), with the posted entries
--     the journals of their cuts (ECA-...) with the posted entries
--     their history lines
-- and puts the claim sheets back : nothing collected; a sheet that a
-- collection cut or closed is Approved again.
--
-- A sheet closed by hand with Close Balance keeps its write-off.
-- The claim sheets themselves are not deleted.
-- Voucher numbers are not given back : the next number goes on.
--
-- Safe to run again (the second time it finds nothing).
-- =====================================================================

BEGIN;

-- the numbers of the collections, and of the cuts they made
CREATE TEMP TABLE tmp_ecc_no ON COMMIT DROP AS
SELECT DISTINCT c."CollectionNo" AS no
FROM   public."EmiClaimCollections" c
WHERE  c."CollectionNo" <> '';

CREATE TEMP TABLE tmp_ecc_cut ON COMMIT DROP AS
SELECT DISTINCT s."CloseVoucherNo" AS no
FROM   public."EmiClaimSheets" s
WHERE  s."CloseReason" LIKE 'Cut on collection %'
AND    s."CloseVoucherNo" <> '';

-- 1. the posted entries (the vouchers, their reversals, the cuts)
DELETE FROM public."VoucherEntries" e
WHERE  e."VoucherNo" IN (SELECT no FROM tmp_ecc_no)
OR     e."VoucherNo" IN (SELECT no FROM tmp_ecc_cut);

-- 2. the Receipt Vouchers of the collections
DELETE FROM public."ReceiptVoucherPayments" p
USING  public."ReceiptVoucher" v
WHERE  p."ReceiptVoucherId" = v."ReceiptVoucherId"
AND    v."VoucherNo" IN (SELECT no FROM tmp_ecc_no);

DELETE FROM public."ReceiptVoucherLines" l
USING  public."ReceiptVoucher" v
WHERE  l."ReceiptVoucherId" = v."ReceiptVoucherId"
AND    v."VoucherNo" IN (SELECT no FROM tmp_ecc_no);

DELETE FROM public."ReceiptVoucher" v
WHERE  v."VoucherNo" IN (SELECT no FROM tmp_ecc_no);

-- 3. the Journal Vouchers of the collections
DELETE FROM public."JournalVoucherLines" l
USING  public."JournalVoucher" v
WHERE  l."JournalVoucherId" = v."JournalVoucherId"
AND    v."VoucherNo" IN (SELECT no FROM tmp_ecc_no);

DELETE FROM public."JournalVoucher" v
WHERE  v."VoucherNo" IN (SELECT no FROM tmp_ecc_no);

-- 4. the history of the collections
DELETE FROM public."ActivityHistories" h
WHERE  h."EntityName" = 'EmiClaimCollections';

-- 5. the collections
DELETE FROM public."EmiClaimCollectionLines";

DELETE FROM public."EmiClaimCollections";

-- 6. the claim sheets : cut by a collection -> the write-off is gone
UPDATE public."EmiClaimSheets" s
SET    "WrittenOffTotal" = 0,
       "CloseDate"       = NULL,
       "CloseReason"     = '',
       "CloseVoucherNo"  = '',
       "ClosedBy"        = NULL,
       "ClosedDate"      = NULL,
       "Status"          = 'Approved'
WHERE  s."CloseReason" LIKE 'Cut on collection %';

-- 7. the claim sheets : nothing is collected any more
UPDATE public."EmiClaimSheets" s
SET    "CollectedTotal" = 0,
       "Status" = CASE
                      WHEN s."Status" IN ('Partly Collected', 'Collected') THEN 'Approved'
                      ELSE s."Status"
                  END
WHERE  s."CollectedTotal" <> 0
OR     s."Status" IN ('Partly Collected', 'Collected');

COMMIT;

-- ---------------------------------------------------------------------
-- Check : no collection is left; the sheets as they are now
-- ---------------------------------------------------------------------

SELECT (SELECT count(*) FROM public."EmiClaimCollections") AS "CollectionsLeft";

SELECT s."SheetNo",
       s."BrandName",
       s."Status",
       s."ApprovedTotal",
       s."CollectedTotal",
       s."WrittenOffTotal",
       s."ApprovedTotal" - s."CollectedTotal" - s."WrittenOffTotal" AS "Balance"
FROM   public."EmiClaimSheets" s
ORDER  BY s."SheetNo";
