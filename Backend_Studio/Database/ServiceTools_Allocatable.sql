-- =====================================================================
-- Service Tools : Tools Master "Allocatable" (owner 2026-12-19)
--   true  (default) : the tool can be given out (Allocations)
--   false           : it stays where it is (Central Tool Store)
-- Safe to run again.
-- =====================================================================

ALTER TABLE public."ToolTypes"
    ADD COLUMN IF NOT EXISTS "IsAllocatable" boolean NOT NULL DEFAULT true;
