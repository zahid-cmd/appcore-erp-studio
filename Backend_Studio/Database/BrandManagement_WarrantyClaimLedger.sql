ROLLBACK;

-- ==============================================================
-- BrandManagement_WarrantyClaimLedger.sql          (2026-12-31)
--
-- Brand Management : Warranty Claim Receivable Ledger (optional).
--
-- A part given from our own stock on Warranty Settlement posts
-- Dr Warranty Claim Receivable / Cr Inventory. The receivable is
-- the ledger picked on the brand of the bike; a brand without one
-- uses the general ledger of Posting Setup (group Warranty
-- Management, WARRANTY-CLAIM-RECEIVABLE).
--
-- Needed on every database (the client databases too), BEFORE the
-- API of this release starts.
-- Safe to run again. ASCII only.
-- ==============================================================

ALTER TABLE "BrandManagements"
    ADD COLUMN IF NOT EXISTS "WarrantyClaimLedgerCode" varchar(40) NOT NULL DEFAULT '';

-- Check
SELECT "BrandCode", "BrandName", "WarrantyClaimLedgerCode"
FROM   "BrandManagements"
WHERE  NOT "IsDeleted"
ORDER  BY "BrandCode";
