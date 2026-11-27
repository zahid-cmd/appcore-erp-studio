ROLLBACK;

-- =====================================================================
-- UsedBikes_MakeReadyPayable.sql   (2026-11-27)
-- ---------------------------------------------------------------------
-- Make-ready cost of a used bike : no payment on the bike's card any
-- more. The cost is typed after the work is done and posted
--
--   Dr Used Bikes Stock / Cr Used Bike Make-Ready Payable
--
-- and a payment voucher pays the payable later.
--
-- This script adds the Posting Setup purpose USED-BIKE-MAKE-READY. The
-- ledger is NOT set : choose it on Settings > Account Settings >
-- Posting Setup (a payable / liability ledger) before the first
-- make-ready cost is added.
--
-- It also adds the short note of a cost line (UsedBikeCosts.Remarks :
-- free text, not in the journal).
--
-- The make-ready costs added before this script keep their journals
-- (they were paid from cash / bank at once).
--
-- Run after UsedBikes_Engine.sql, before the API is started with the
-- new code. Safe to run again. Run the whole script (F5). ASCII only.
-- =====================================================================

DO $$
BEGIN
    IF to_regclass('public."PostingSetups"') IS NULL THEN
        RAISE EXCEPTION 'PostingSetups does not exist - nothing changed.';
    END IF;
END $$;

DO $$
BEGIN
    IF to_regclass('public."UsedBikeCosts"') IS NULL THEN
        RAISE EXCEPTION 'UsedBikeCosts does not exist yet : run UsedBikeSales_Engine.sql first - nothing changed.';
    END IF;
END $$;

ALTER TABLE public."UsedBikeCosts"
    ADD COLUMN IF NOT EXISTS "Remarks" varchar(200) NOT NULL DEFAULT '';

INSERT INTO public."PostingSetups"
(
    "PurposeCode", "PurposeName", "GroupName", "Description", "UsedBy",
    "AllowedSubGroupCodes", "LedgerCode", "IsRequired", "DisplayOrder"
)
VALUES
    ('USED-BIKE-MAKE-READY', 'Used Bike Make-Ready Payable', 'Sales',
     'What the company owes for the work done to make a used bike saleable (repair, parts, servicing). The cost is added to the bike; a payment voucher pays this ledger later.',
     'Resale & Exchange Shop > Used Bikes (make-ready cost)',
     '', '', false, 89)
ON CONFLICT ("PurposeCode") DO UPDATE
SET "PurposeName"          = EXCLUDED."PurposeName",
    "GroupName"            = EXCLUDED."GroupName",
    "Description"          = EXCLUDED."Description",
    "UsedBy"               = EXCLUDED."UsedBy",
    "AllowedSubGroupCodes" = EXCLUDED."AllowedSubGroupCodes",
    "IsRequired"           = EXCLUDED."IsRequired",
    "DisplayOrder"         = EXCLUDED."DisplayOrder";

-- ------------------------------------------------------------
-- Check
-- ------------------------------------------------------------

SELECT "PurposeCode", "PurposeName", "LedgerCode"
FROM   public."PostingSetups"
WHERE  "PurposeCode" IN ('USED-BIKES-STOCK', 'USED-BIKE-MAKE-READY')
ORDER  BY "DisplayOrder";
