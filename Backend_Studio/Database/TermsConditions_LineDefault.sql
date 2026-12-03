ROLLBACK;

-- ============================================================
-- Terms & Conditions : "Default" tick per term (2026-12-03)
-- ------------------------------------------------------------
-- Every line of a Terms & Conditions set gets a Default tick
-- (Settings > General Settings > Terms & Conditions).
--
--   Default ON  : the term goes on every new document of the
--                 operation (as before).
--   Default OFF : an optional term. It is not printed, but it
--                 waits in the Terms & Conditions pop-up of the
--                 document form and can be brought in for that
--                 one document.
--
-- Every existing line becomes Default ON, so nothing changes
-- until a tick is taken off. Documents already saved keep their
-- own copy of the terms.
--
-- Safe to run again. Saves by itself (no COMMIT needed).
-- Run the whole script (F5) and read the Messages tab.
-- After it : Build & Restart API.
-- ============================================================

ALTER TABLE "TermsConditionLines"
    ADD COLUMN IF NOT EXISTS "IsDefault" boolean NOT NULL DEFAULT true;

DO $$
DECLARE
    v_total integer;
    v_optional integer;
BEGIN
    SELECT COUNT(*), COUNT(*) FILTER (WHERE NOT "IsDefault")
      INTO v_total, v_optional
      FROM "TermsConditionLines";

    RAISE NOTICE 'Terms lines : % in all, % optional (Default OFF).', v_total, v_optional;
END $$;
