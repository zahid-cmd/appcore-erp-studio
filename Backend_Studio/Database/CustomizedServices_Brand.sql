ROLLBACK;

-- ============================================================
-- Customized Services : the brand (owner 2026-12-10)
--
-- Every Customized Service belongs to one motorbike brand. Its
-- name is not typed any more : "<Sub Category Name> - <Brand>".
-- Job cards offer it to bikes of that brand only.
--
-- A row made before this has no brand : it stays a service of any
-- brand until it is opened and saved with a brand.
--
-- Safe to run again.
-- ============================================================

BEGIN;

ALTER TABLE public."CustomizedServices"
    ADD COLUMN IF NOT EXISTS "BrandManagementId" bigint NULL;

CREATE INDEX IF NOT EXISTS "IX_CustomizedServices_Brand"
    ON public."CustomizedServices" ("BrandManagementId");

COMMIT;
