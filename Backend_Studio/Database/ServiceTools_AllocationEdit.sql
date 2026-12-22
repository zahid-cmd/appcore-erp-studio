-- =====================================================================
-- Service Tools : allocations can be edited (owner 2026-12-19)
-- Safe to run again.
-- =====================================================================

ALTER TABLE public."ToolAllocations"
    ADD COLUMN IF NOT EXISTS "ModifiedBy"   bigint    NULL,
    ADD COLUMN IF NOT EXISTS "ModifiedDate" timestamp NULL;
