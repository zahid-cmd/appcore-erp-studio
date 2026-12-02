ROLLBACK;

-- ============================================================
-- ReceiptVoucher_ForBranch.sql  (owner 2026-12-02)
--
-- Central collection. A Receipt Voucher of a Corporate Office
-- branch receives a customer's due of another branch : the
-- customer row says which branch (Associate Branch), and is
-- posted in that branch's books.
--
--   ReceiptVoucherLines  + ForBranchId, ForBranchName
--
-- Old rows keep NULL / '' = the voucher's own branch, as before.
-- Needed on every database (the client databases too), BEFORE the
-- API restart (the API reads the new columns).
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

ALTER TABLE "ReceiptVoucherLines"
    ADD COLUMN IF NOT EXISTS "ForBranchId" bigint NULL;

ALTER TABLE "ReceiptVoucherLines"
    ADD COLUMN IF NOT EXISTS "ForBranchName" character varying(200) NOT NULL DEFAULT '';

COMMIT;

-- ------------------------------------------------------------
-- Check : two rows should come back
-- ------------------------------------------------------------
SELECT table_name, column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  table_name = 'ReceiptVoucherLines'
AND    column_name IN ('ForBranchId', 'ForBranchName')
ORDER  BY column_name;
