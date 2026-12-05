ROLLBACK;

-- =====================================================================
-- Service Policy : General Service Charge (owner 2026-12-06)
--
-- The charge of a General Service, per brand. Job Card Opening puts it
-- on a General Service job by itself (the job takes no scheduled
-- service); the service manager cannot take it off or change it, a
-- discount is given on the bill. 0 : no charge is put on.
--
-- Its income goes to the Other Service Income ledger of the service
-- bill posting.
--
-- Safe to run again (nothing changes the second time). Run the whole
-- script (F5), then Build & Restart API.
--
-- AFTER : give the General Service Charge on each Service Policy
-- (Service Operations > Service Setup > Service Policy).
-- =====================================================================

ALTER TABLE public."ServicePolicies"
    ADD COLUMN IF NOT EXISTS "GeneralServiceCharge" numeric(18,2) NOT NULL DEFAULT 0;


-- Check : the policies and their General Service Charge
SELECT "PolicyCode", "GeneralServiceInterval", "GeneralServiceUnit", "FollowUpYears", "GeneralServiceCharge"
FROM   public."ServicePolicies"
WHERE  "IsDeleted" = false
ORDER  BY "PolicyCode";
