ROLLBACK;

-- =====================================================================
-- UsedBikeExchange_ReturnMove_Repair.sql   (2026-11-30)
-- ---------------------------------------------------------------------
-- Sales Return of an exchange invoice : the voucher <return no>-EX
-- moves the freed exchange value back between the two branches.
-- Its first entry must be
--     Dr the customer / Cr Inter-Branch Current Account
-- but a return posted on 30-Nov-2026 (before the fix in the API) got
--     Dr Inter-Branch Current Account / Cr Inter-Branch Current Account
-- so the customer's ledger missed that debit.
--
-- This script puts the customer's ledger on that debit line (taken
-- from the credit line of the second entry of the same voucher).
-- Only a line whose entry has the same ledger on both sides is
-- changed. Safe to run again. Run the whole script (F5). ASCII only.
-- =====================================================================

BEGIN;

UPDATE "VoucherEntries" d
SET    "LedgerCode" = s."LedgerCode",
       "LedgerName" = s."LedgerName",
       "LedgerType" = s."LedgerType"
FROM   "VoucherEntries" s
WHERE  d."VoucherNo" LIKE 'SRMB-%-EX'
AND    d."IsReversal" = false
AND    d."GroupNo" = 1
AND    d."Debit" > 0
AND    EXISTS (
           SELECT 1
           FROM   "VoucherEntries" c
           WHERE  c."VoucherNo" = d."VoucherNo"
           AND    c."IsReversal" = false
           AND    c."GroupNo" = 1
           AND    c."Credit" > 0
           AND    c."LedgerCode" = d."LedgerCode"
       )
AND    s."VoucherNo" = d."VoucherNo"
AND    s."IsReversal" = false
AND    s."GroupNo" = 2
AND    s."Credit" > 0
AND    s."LedgerCode" <> d."LedgerCode";

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the lines of every such voucher
-- ---------------------------------------------------------------------

SELECT e."VoucherNo",
       e."GroupNo",
       e."LineNo",
       e."BranchCode",
       e."LedgerCode",
       e."LedgerName",
       e."Debit",
       e."Credit"
FROM   "VoucherEntries" e
WHERE  e."VoucherNo" LIKE 'SRMB-%-EX'
ORDER  BY e."VoucherNo", e."GroupNo", e."LineNo";
