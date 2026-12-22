ROLLBACK;

-- =====================================================================
-- ServiceInvoices_Campaign.sql   (2026-12-12)
-- ---------------------------------------------------------------------
-- Owner 2026-12-11 : the Service Campaign on the job bill.
--
-- A job bill (Job Card Closing) now reads the Service Campaign the
-- bike falls under on the job date : the works of the campaign's free
-- service are waived and its parts / lubricant discount is given. The
-- bill keeps which campaign it was and how much it took off, by line.
--
--   ServiceInvoices      PromotionalOfferId, PromotionalOfferNo,
--                        CampaignName, CampaignDiscount
--   ServiceInvoiceLines  CampaignDiscount
--
-- Run AFTER PromotionalOffers_FreeService.sql and BEFORE Build &
-- Restart API. Safe to run again. ASCII only.
-- =====================================================================

BEGIN;

ALTER TABLE "ServiceInvoices" ADD COLUMN IF NOT EXISTS "PromotionalOfferId" bigint NULL;
ALTER TABLE "ServiceInvoices" ADD COLUMN IF NOT EXISTS "PromotionalOfferNo" character varying(40) NOT NULL DEFAULT '';
ALTER TABLE "ServiceInvoices" ADD COLUMN IF NOT EXISTS "CampaignName" character varying(200) NOT NULL DEFAULT '';
ALTER TABLE "ServiceInvoices" ADD COLUMN IF NOT EXISTS "CampaignDiscount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE "ServiceInvoiceLines" ADD COLUMN IF NOT EXISTS "CampaignDiscount" numeric(18,2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "IX_ServiceInvoices_PromotionalOfferId"
    ON "ServiceInvoices" ("PromotionalOfferId")
    WHERE "PromotionalOfferId" IS NOT NULL;

COMMIT;

SELECT
    (SELECT count(*) FROM information_schema.columns
      WHERE table_name = 'ServiceInvoices'
        AND column_name IN ('PromotionalOfferId', 'PromotionalOfferNo', 'CampaignName', 'CampaignDiscount')) AS "Invoice columns (4)",
    (SELECT count(*) FROM information_schema.columns
      WHERE table_name = 'ServiceInvoiceLines'
        AND column_name = 'CampaignDiscount') AS "Line columns (1)";
