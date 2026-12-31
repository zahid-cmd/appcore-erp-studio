ROLLBACK;

-- =====================================================================
-- VatPayment_ServiceCharges.sql                    (owner 2027-01-01)
--
-- The workshop bill carries parts and service charges, and the VAT of
-- both is deposited by the same challan. So VAT Books & Returns >
-- VAT Payment > "Spare Parts, Lubricants & Service Charges" also pays
-- the balance of VAT Payable - Service Charges (Posting Setup VAT-SV)
-- of each branch, in the same payment :
--
--   Payment Voucher   Dr VAT Payable - SP              (parts, paid)
--                     Dr VAT Payable - Service Charges (service, paid)
--                     Cr Cash / Bank
--
-- The two ledgers stay separate. Nothing is adjusted against the
-- service charges (services carry no input VAT).
--
--   1. VatChallanBranches.ServiceAmount : the service charges part of
--      the money paid for the branch (inside PaidAmount).
--   2. Posting Setup : where VAT-SV is used.
--
-- Re-runnable. ASCII only. Run once, BEFORE Build & Restart API
-- (after VatPayment_Parts.sql and ServiceVat_PayableLedger.sql).
-- =====================================================================

BEGIN;

ALTER TABLE public."VatChallanBranches"
    ADD COLUMN IF NOT EXISTS "ServiceAmount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."VatChallanBranches"
    DROP CONSTRAINT IF EXISTS "CK_VatChallanBranches_Service";

ALTER TABLE public."VatChallanBranches"
    ADD CONSTRAINT "CK_VatChallanBranches_Service"
    CHECK ("ServiceAmount" >= 0 AND "ServiceAmount" <= "PaidAmount");

UPDATE public."PostingSetups"
SET    "UsedBy" = 'Service Invoices, VAT Payment (Spare Parts, Lubricants & Service Charges)'
WHERE  "PurposeCode" = 'VAT-SV';

COMMIT;

-- Check : the column, and the ledger of VAT-SV (must not be empty)
SELECT "PurposeCode", "PurposeName", "LedgerCode", "UsedBy"
FROM   public."PostingSetups"
WHERE  "PurposeCode" IN ('VAT-SV', 'VAT-PAYABLE-SP', 'VAT-REIMB-SP')
ORDER  BY "PurposeCode";

SELECT 'VatPayment_ServiceCharges.sql : done' AS "Result";
