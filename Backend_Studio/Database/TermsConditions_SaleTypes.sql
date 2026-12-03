ROLLBACK;

-- ============================================================
-- Terms & Conditions : terms per sale type (2026-12-03)
-- ------------------------------------------------------------
-- Sales Invoices - MB / SP / AC : every term of a set can be
-- limited to the sale types it is for (Settings > General
-- Settings > Terms & Conditions) :
--
--   Cash, Credit, CardEmi (Credit Card EMI), InHouse (In-House
--   EMI, MB only)
--
-- The invoice shows and prints only the terms of its own sale
-- type (the selected tab / payment term).
--
--   TermsConditionLines.SaleTypes : '' = every sale type, else a
--       list like 'Credit,InHouse'
--   DocumentTerms.SaleType        : the sale type the document's
--       copy was taken for ('' = a copy made before this)
--
-- Every existing term stays for every sale type, so nothing
-- changes until the ticks are set. Documents already saved keep
-- their own copy.
--
-- Run TermsConditions_LineDefault.sql before this one.
-- Safe to run again. Saves by itself (no COMMIT needed).
-- Run the whole script (F5) and read the Messages tab.
-- After it : Build & Restart API.
-- ============================================================

ALTER TABLE "TermsConditionLines"
    ADD COLUMN IF NOT EXISTS "SaleTypes" character varying(60) NOT NULL DEFAULT '';

ALTER TABLE "DocumentTerms"
    ADD COLUMN IF NOT EXISTS "SaleType" character varying(10) NOT NULL DEFAULT '';

DO $$
DECLARE
    v_total integer;
    v_limited integer;
BEGIN
    SELECT COUNT(*), COUNT(*) FILTER (WHERE "SaleTypes" <> '')
      INTO v_total, v_limited
      FROM "TermsConditionLines";

    RAISE NOTICE 'Terms lines : % in all, % limited to some sale types.', v_total, v_limited;
END $$;
