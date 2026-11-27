ROLLBACK;

-- =====================================================================
-- SalesReturns_Deduction.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- Sales Returns (MB / SP / AC) : a deduction kept back from the
-- customer's credit (use, depreciation, damage; owner 2026-11-26).
--
--   Credit to the customer = return total - deduction
--   The deduction is income : Posting Setup purpose
--   SALES-RETURN-DEDUCTION.
--
-- 1. SalesReturns : DeductionAmount, DeductionReason
-- 2. Posting Setup purpose SALES-RETURN-DEDUCTION (the ledger is NOT
--    set : choose it on Settings > Account Settings > Posting Setup
--    before the first return with a deduction is posted)
--
-- Run before the API is started with the new code. Safe to run again.
-- Run the whole script (F5). ASCII only.
-- =====================================================================

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'SalesReturns') THEN
        RAISE EXCEPTION 'SalesReturns does not exist yet : run SalesReturns_Engine.sql first - nothing changed.';
    END IF;
END
$$;

-- ------------------------------------------------------------
-- 1. The columns
-- ------------------------------------------------------------

ALTER TABLE public."SalesReturns"
    ADD COLUMN IF NOT EXISTS "DeductionAmount" numeric(18,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "DeductionReason" varchar(300)  NOT NULL DEFAULT '';

-- ------------------------------------------------------------
-- 2. Posting Setup purpose (texts are refreshed every run; a
--    ledger chosen on the page is never touched)
-- ------------------------------------------------------------

INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder"
)
VALUES
    ('SALES-RETURN-DEDUCTION', 'Sales Return Deduction', 'Sales',
     'What is kept back from the customer on a sales return (use, depreciation, damage) : income.',
     'Sales Returns',
     '', '', false, 87)
ON CONFLICT ("PurposeCode") DO UPDATE
SET "PurposeName"          = EXCLUDED."PurposeName",
    "GroupName"            = EXCLUDED."GroupName",
    "Description"          = EXCLUDED."Description",
    "UsedBy"               = EXCLUDED."UsedBy",
    "AllowedSubGroupCodes" = EXCLUDED."AllowedSubGroupCodes",
    "IsRequired"           = EXCLUDED."IsRequired",
    "DisplayOrder"         = EXCLUDED."DisplayOrder";

COMMIT;

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT "PurposeCode", "PurposeName", "GroupName", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "PurposeCode" = 'SALES-RETURN-DEDUCTION';
