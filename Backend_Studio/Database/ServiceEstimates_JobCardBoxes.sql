ROLLBACK;

-- =====================================================================
-- ServiceEstimates_JobCardBoxes.sql   (2026-12-17)
-- ---------------------------------------------------------------------
-- Owner 2026-12-17 : the Service Estimate is made like a full job card,
-- because the job made from it is a copy of the estimate.
--
--   ServiceEstimates      + the boxes of Job Card Opening : Purchase
--                           Date, Fuel, Service Type, Last Service Date,
--                           Last Service Taken
--                         + the totals as the job bill will count them :
--                           discount (campaign or member), VAT, what the
--                           customer pays; the campaign and the card
--   ServiceEstimateLines  + the discount of the line, its source, the
--                           VAT and the total of the line
--
-- Estimates made before this script : the total of a line is its
-- amount, what the customer pays is the old Estimate Total. They are
-- counted again when a Draft is saved.
--
-- Run ServiceOperations_Estimates_Engine.sql and ServiceOperations_
-- Estimates_Open.sql first. Safe to run more than once. Run the whole
-- script (F5). ASCII only.
-- =====================================================================

BEGIN;

ALTER TABLE public."ServiceEstimates"
    ADD COLUMN IF NOT EXISTS "PurchaseDate"        date                   NULL,
    ADD COLUMN IF NOT EXISTS "FuelLevel"           character varying(30)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "JobType"             character varying(60)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "LastServiceDate"     date                   NULL,
    ADD COLUMN IF NOT EXISTS "LastServiceTakenNo"  integer                NULL,
    ADD COLUMN IF NOT EXISTS "DiscountTotal"       numeric(18,2)          NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "VatTotal"            numeric(18,2)          NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "PayableTotal"        numeric(18,2)          NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "CampaignNo"          character varying(60)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "CampaignName"        character varying(200) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "MembershipNo"        character varying(60)  NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "MembershipCardName"  character varying(200) NOT NULL DEFAULT '';

ALTER TABLE public."ServiceEstimateLines"
    ADD COLUMN IF NOT EXISTS "Discount"        numeric(18,2)         NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "DiscountSource"  character varying(20) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "VatRate"         numeric(9,4)          NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "VatAmount"       numeric(18,2)         NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "Total"           numeric(18,2)         NOT NULL DEFAULT 0;

-- the estimates made before : no discount, no VAT counted
UPDATE public."ServiceEstimateLines"
   SET "Total" = "Amount"
 WHERE "Total" = 0 AND "Discount" = 0 AND "VatAmount" = 0 AND "Amount" <> 0;

UPDATE public."ServiceEstimates"
   SET "PayableTotal" = "GrandTotal"
 WHERE "PayableTotal" = 0 AND "DiscountTotal" = 0 AND "VatTotal" = 0 AND "GrandTotal" <> 0;

COMMIT;

-- ------------------------------------------------------------
-- Check : the new columns (12 and 5 rows)
-- ------------------------------------------------------------

SELECT table_name, column_name, data_type
  FROM information_schema.columns
 WHERE table_schema = 'public'
   AND ((table_name = 'ServiceEstimates'
         AND column_name IN ('PurchaseDate', 'FuelLevel', 'JobType', 'LastServiceDate', 'LastServiceTakenNo', 'DiscountTotal',
                             'VatTotal', 'PayableTotal', 'CampaignNo', 'CampaignName', 'MembershipNo', 'MembershipCardName'))
     OR (table_name = 'ServiceEstimateLines'
         AND column_name IN ('Discount', 'DiscountSource', 'VatRate', 'VatAmount', 'Total')))
 ORDER BY table_name, column_name;
