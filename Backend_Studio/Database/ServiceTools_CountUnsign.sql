-- =====================================================================
-- Service Tools : a signed count can be unsigned, with a reason
-- (owner 2026-12-19). Safe to run again.
-- =====================================================================

ALTER TABLE public."ToolCounts"
    ADD COLUMN IF NOT EXISTS "UnsignedReason" character varying(300) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "UnsignedBy"     bigint    NULL,
    ADD COLUMN IF NOT EXISTS "UnsignedDate"   timestamp NULL;
