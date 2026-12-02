ROLLBACK;

-- ============================================================
-- PaymentVoucher_ForBranch.sql  (owner 2026-12-02)
--
-- Central payments, part 3. A Payment Voucher of a Corporate
-- Office branch pays for the other branches : each Pay To row
-- says which branch it is for, and is posted in that branch's
-- books.
--
--   PaymentVoucherLines            + ForBranchId, ForBranchName
--   CheckReconciliationVoucherLines + BranchId  (a check's debit
--                                    follows the same branch)
--
-- Old rows keep NULL / '' = the voucher's own branch, as before.
-- Needed on every database (the client databases too), BEFORE the
-- API restart (the API reads the new columns).
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

ALTER TABLE "PaymentVoucherLines"
    ADD COLUMN IF NOT EXISTS "ForBranchId" bigint NULL;

ALTER TABLE "PaymentVoucherLines"
    ADD COLUMN IF NOT EXISTS "ForBranchName" character varying(200) NOT NULL DEFAULT '';

ALTER TABLE "CheckReconciliationVoucherLines"
    ADD COLUMN IF NOT EXISTS "BranchId" bigint NULL;

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------
SELECT table_name, column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  (table_name = 'PaymentVoucherLines' AND column_name IN ('ForBranchId', 'ForBranchName'))
   OR  (table_name = 'CheckReconciliationVoucherLines' AND column_name = 'BranchId')
ORDER  BY table_name, column_name;
