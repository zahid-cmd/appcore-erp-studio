ROLLBACK;

-- =====================================================================
-- EmiClaimCollections_SoftDelete.sql   (2026-11-24)
-- ---------------------------------------------------------------------
-- EMI Claim Collections : Delete and Restore on the list, as on the
-- other list pages.
--
-- A CANCELLED collection can be deleted (it leaves the list, nothing
-- is removed from the database); Restore brings the most recently
-- deleted one back. A posted collection is cancelled first.
--
-- Adds to EmiClaimCollections : IsDeleted, DeletedBy, DeletedDate.
--
-- Run after EmiClaimCollections_Engine.sql, BEFORE the API is started
-- with the new code (the page does not load without these columns).
-- Safe to run again.
-- =====================================================================

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema = 'public' AND table_name = 'EmiClaimCollections') THEN
        RAISE EXCEPTION 'EmiClaimCollections does not exist yet : run EmiClaimCollections_Engine.sql first.';
    END IF;
END
$$;

ALTER TABLE public."EmiClaimCollections"
    ADD COLUMN IF NOT EXISTS "IsDeleted"   boolean                  NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "DeletedBy"   bigint                   NULL,
    ADD COLUMN IF NOT EXISTS "DeletedDate" timestamp with time zone NULL;

COMMIT;

-- ---------------------------------------------------------------------
-- Check : the three columns
-- ---------------------------------------------------------------------

SELECT c.column_name, c.data_type, c.is_nullable
FROM   information_schema.columns c
WHERE  c.table_schema = 'public'
AND    c.table_name   = 'EmiClaimCollections'
AND    c.column_name IN ('IsDeleted', 'DeletedBy', 'DeletedDate')
ORDER  BY c.column_name;
