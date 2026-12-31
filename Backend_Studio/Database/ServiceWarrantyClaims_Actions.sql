ROLLBACK;

-- =====================================================================
-- ServiceWarrantyClaims_Actions.sql                       (2026-12-30)
--
-- Run in the ERP database BEFORE Build & Restart API. Safe to run
-- again. Run the whole script (F5). ASCII only.
-- Needs SalesWarrantyClaims_Engine.sql first.
--
-- Owner 2026-12-30 : the claim page is SERVICE Warranty Claims (the
-- tables keep their names). Save does the claim; after it the claim
-- is followed by actions, each with its own date :
--   Email    -> Emailed     (mailed to the manufacturer)
--   Approve  -> Approved    (the manufacturer's approval; the action
--                            of every part is confirmed)
--   Reject   -> Rejected
--   Settle   -> Processing  (the claim can be taken on a warranty job)
--   the warranty job closed -> Settled
-- Every part has an action : Replace / Repair / Repaint.
--
-- AFTER : tick the page Service Warranty Claims (View, Add, Update,
-- Cancel, Approve) for the roles in Security & Permission > Activity
-- Assignment, then log in again.
-- =====================================================================

ALTER TABLE public."SalesWarrantyClaims"
    ADD COLUMN IF NOT EXISTS "EmailDate"     date                     NULL,
    ADD COLUMN IF NOT EXISTS "EmailNote"     character varying(500)   NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "EmailedBy"     bigint                   NULL,
    ADD COLUMN IF NOT EXISTS "EmailedDate"   timestamp with time zone NULL,
    ADD COLUMN IF NOT EXISTS "ProcessDate"   date                     NULL,
    ADD COLUMN IF NOT EXISTS "ProcessNote"   character varying(500)   NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "ProcessBy"     bigint                   NULL,
    ADD COLUMN IF NOT EXISTS "ProcessedDate" timestamp with time zone NULL,
    ADD COLUMN IF NOT EXISTS "SettledDate"   date                     NULL;

ALTER TABLE public."SalesWarrantyClaimParts"
    ADD COLUMN IF NOT EXISTS "Action" character varying(20) NOT NULL DEFAULT 'Replace';

DO $$
BEGIN
    RAISE NOTICE 'Service Warranty Claims : action columns are ready.';
END $$;

-- ---------------------------------------------------------------------
-- Check (run on its own)
-- ---------------------------------------------------------------------
-- SELECT "ClaimNo", "Status", "EmailDate", "DecisionDate", "ProcessDate", "SettledDate" FROM public."SalesWarrantyClaims" ORDER BY "SalesWarrantyClaimId";
