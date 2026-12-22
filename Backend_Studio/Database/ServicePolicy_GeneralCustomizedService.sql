ROLLBACK;

-- ============================================================
-- Service Policy : the General Service is a Customized Service
-- (owner 2026-12-10)
--
-- The policy had a typed "General Service Charge", while the same
-- service with its charge, standard time and income ledger is
-- made on Service Setup > Customized Services. The policy now
-- picks one Customized Service as its General Service; Job Card
-- Opening puts that service on a General Service job, and the
-- bill credits the service's own income ledger.
--
-- The old "GeneralServiceCharge" column stays (not used).
-- The Posting Setup purpose GENERAL-SERVICE-INCOME (made on the
-- same day, for a few hours) is not needed : it is taken off when
-- it is there.
--
-- After running : open each brand's Service Policy and select its
-- General Service. Until then a General Service job gets no
-- General Service line by itself.
--
-- Safe to run again.
-- ============================================================

BEGIN;

ALTER TABLE public."ServicePolicies"
    ADD COLUMN IF NOT EXISTS "GeneralCustomizedServiceId" bigint NULL;

DELETE FROM public."PostingSetups"
WHERE "PurposeCode" = 'GENERAL-SERVICE-INCOME';

COMMIT;
