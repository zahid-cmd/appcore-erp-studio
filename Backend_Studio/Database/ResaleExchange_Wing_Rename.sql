ROLLBACK;

-- =====================================================================
-- ResaleExchange_Wing_Rename.sql   (2026-12-02)
-- ---------------------------------------------------------------------
-- Owner 2026-12-02 : the wing "Resale & Exchange Shop" is renamed
-- "Resale & Exchange" (Settings > Wings, Business Configuration,
-- Switch Branch, Branches). Wings are fixed on the screen, so the
-- name is changed here.
--
-- Only the name (and the remark when it repeats the old name) of the
-- wing changes; its code WNG-<company>-04, its branches and its
-- business line stay as they are.
--
-- Needed on every database (the client databases too). Safe to run
-- again. Run the whole script (F5). ASCII only.
-- AFTER : press F5 in the browser (no API restart is needed for the
-- name itself).
-- =====================================================================

BEGIN;

UPDATE "Wings"
SET    "WingName" = 'Resale & Exchange',
       "Remarks"  = CASE
                        WHEN lower(btrim(COALESCE("Remarks", ''))) = lower('Resale & Exchange Shop')
                        THEN 'Resale & Exchange'
                        ELSE "Remarks"
                    END
WHERE  lower(btrim("WingName")) = lower('Resale & Exchange Shop');

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the wings of every company
-- ---------------------------------------------------------------------

SELECT "WingCode", "WingName", "IsActive"
FROM   "Wings"
WHERE  "IsDeleted" = false
ORDER  BY "WingCode";
