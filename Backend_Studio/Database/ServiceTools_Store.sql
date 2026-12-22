-- ============================================================
-- Service Tools : the Central Tool Store (owner 2026-12-18)
--
-- 1. The tool room of every service centre is the Central Tool
--    Store (a name the user gave stays).
-- 2. A tool may say where it is kept in the store : a free text
--    storage place (e.g. Cabinet 2 · Shelf B). Nothing to do with
--    Inventory's zones / racks / bins : Service Tools stays
--    independent of Inventory Management.
-- Safe to run again.
-- ============================================================

UPDATE public."ToolHolders"
SET    "Name" = 'Central Tool Store'
WHERE  "HolderType" = 'ROOM'
AND    "Name" = 'Tool Room';

ALTER TABLE public."ServiceTools"
    ADD COLUMN IF NOT EXISTS "StoragePlace" character varying(100) NOT NULL DEFAULT '';
