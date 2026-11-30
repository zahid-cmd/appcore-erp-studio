ROLLBACK;

-- ============================================================
-- MFS / POS charge accrual  (owner 2026-11-29, matching rule)
--
-- On the receipt day the Receipt Voucher books the expected
-- MFS / POS charge as an expense against a payable :
--     Dr MFS / POS Charges           / Cr MFS / POS Charges Payable
-- The MFS / POS settlement clears the payable with the real fee;
-- only the difference goes to MFS / POS Charges that day.
--
-- What it does
--   1. ReceiptVoucherPayments."AccruedCharge" : the charge each
--      receipt row accrued (0 = posted before this change : its
--      settlement books the whole fee as expense, as before).
--   2. Two Posting Setup purposes (ledger left empty : choose it
--      on Settings > Account Settings > Posting Setup) :
--        MFS-CHARGES-PAYABLE   MFS Charges Payable
--        POS-CHARGES-PAYABLE   POS Charges Payable
--      While a purpose has no ledger, receipts do not accrue
--      (the old way goes on).
--
-- Run it BEFORE the API is restarted (the API reads the new
-- column). Safe to run more than once. ASCII only. Run the whole
-- script (F5).
-- ============================================================

BEGIN;

-- 1. The accrued charge on each receipt row
ALTER TABLE public."ReceiptVoucherPayments"
    ADD COLUMN IF NOT EXISTS "AccruedCharge" numeric(18,2) NOT NULL DEFAULT 0;

-- 2. The payable purposes : texts refreshed every run, the
--    ledger never touched once chosen
INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder"
)
VALUES
    ('MFS-CHARGES-PAYABLE', 'MFS Charges Payable', 'Charges Payable',
     'MFS charges expected on the receipt day (Dr MFS Charges / Cr this ledger), cleared by the MFS settlement with the real fee. No ledger = no accrual.',
     'Receipt Voucher, MFS Reconciliation',
     '', '', false, 35),

    ('POS-CHARGES-PAYABLE', 'POS Charges Payable', 'Charges Payable',
     'Card (POS) charges expected on the receipt day (Dr POS Charges / Cr this ledger), cleared by the POS settlement with the real fee. No ledger = no accrual.',
     'Receipt Voucher, POS Reconciliation',
     '', '', false, 36)
ON CONFLICT ("PurposeCode") DO UPDATE
SET "PurposeName"          = EXCLUDED."PurposeName",
    "GroupName"            = EXCLUDED."GroupName",
    "Description"          = EXCLUDED."Description",
    "UsedBy"               = EXCLUDED."UsedBy",
    "IsRequired"           = EXCLUDED."IsRequired",
    "DisplayOrder"         = EXCLUDED."DisplayOrder";

COMMIT;

-- Result 1 : the new column
SELECT column_name, data_type, numeric_precision, numeric_scale, column_default
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    table_name   = 'ReceiptVoucherPayments'
AND    column_name  = 'AccruedCharge';

-- Result 2 : the charge purposes (choose the two payable ledgers)
SELECT p."PurposeCode", p."PurposeName", p."LedgerCode", l."LedgerName"
FROM   public."PostingSetups" p
LEFT   JOIN public."GeneralLedgers" l ON l."LedgerCode" = p."LedgerCode" AND NOT l."IsDeleted"
WHERE  p."PurposeCode" IN ('MFS-CHARGES', 'POS-CHARGES', 'MFS-RECOVERY', 'POS-RECOVERY',
                           'MFS-CHARGES-PAYABLE', 'POS-CHARGES-PAYABLE')
ORDER  BY p."DisplayOrder";
