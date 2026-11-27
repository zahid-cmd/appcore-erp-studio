ROLLBACK;

-- =====================================================================
-- ColorManagements_ColorHex.sql   (2026-11-22)
-- ---------------------------------------------------------------------
-- Owner's decision 2026-11-22 : a single colour keeps its exact shade.
--
-- Color Management : new column "ColorHex" (e.g. #C1121F).
--      ''        = no shade saved : the pages guess it from the name,
--                  as before ("Red" works, "Glossy Red" shows none)
--      '#RRGGBB' = the shade picked on the Color Management form
--   A two-color has no shade of its own : it shows the shades of its
--   two single colours.
--
-- Every colour of today starts with '' , so nothing changes until a
-- shade is picked.
--
-- Run on EACH database of the ERP, BEFORE the API with the new code
-- starts (the new code reads this column). The old code does not mind
-- the new column.
-- Query Tool on that database, the whole file (F5).
-- Safe to run again. ASCII only.
-- =====================================================================

BEGIN;

ALTER TABLE "ColorManagements"
    ADD COLUMN IF NOT EXISTS "ColorHex" character varying(7) NOT NULL DEFAULT '';

COMMIT;

-- Check : the column is there (one row)
SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_name = 'ColorManagements'
  AND column_name = 'ColorHex';
