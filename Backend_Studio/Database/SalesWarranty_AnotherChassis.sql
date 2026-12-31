ROLLBACK;

-- ============================================================
-- SalesWarranty_AnotherChassis.sql                (2026-12-31)
--
-- Sales Warranty > Parts Replacement : source "Another Chassis"
-- (owner 2026-12-31). The part of a stock bike found defective is
-- taken from another bike of the showroom stock. No stock moves
-- and no journal is made : the donor bike is marked Part Missing
-- until the part of the manufacturer is fitted on it.
--
--   SalesWarrantyClaimParts :
--     DonorUnitId     the bike the part was taken from
--     DonorChassisNo  its chassis no
--     DonorModelName  its model
--     DonorRefitDate  the day the manufacturer's part went on it
--
-- Run BEFORE the API is started with the new code.
-- AFTER : Build & Restart API.
--
-- Needed on every database. Safe to run again. Run the whole
-- script (F5). ASCII only.
-- ============================================================

BEGIN;

ALTER TABLE "SalesWarrantyClaimParts" ADD COLUMN IF NOT EXISTS "DonorUnitId" bigint NULL;

ALTER TABLE "SalesWarrantyClaimParts" ADD COLUMN IF NOT EXISTS "DonorChassisNo" varchar(60) NOT NULL DEFAULT '';

ALTER TABLE "SalesWarrantyClaimParts" ADD COLUMN IF NOT EXISTS "DonorModelName" varchar(200) NOT NULL DEFAULT '';

ALTER TABLE "SalesWarrantyClaimParts" ADD COLUMN IF NOT EXISTS "DonorRefitDate" date NULL;

CREATE INDEX IF NOT EXISTS "IX_SalesWarrantyClaimParts_DonorUnitId" ON "SalesWarrantyClaimParts" ("DonorUnitId");

COMMIT;

-- ------------------------------------------------------------
-- Check : the four columns
-- ------------------------------------------------------------
SELECT column_name, data_type
FROM   information_schema.columns
WHERE  table_name = 'SalesWarrantyClaimParts'
AND    column_name IN ('DonorUnitId', 'DonorChassisNo', 'DonorModelName', 'DonorRefitDate')
ORDER  BY column_name;
