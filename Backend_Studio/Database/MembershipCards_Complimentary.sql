ROLLBACK;

-- ============================================================
-- Membership Cards : Complimentary card (owner 2026-11-30)
--
-- MembershipCards."IsComplimentary" : true = a card the company
-- gives free with a brand-new bike (assigned on its own page).
-- Existing cards : false (Paid).
--
-- Run it BEFORE the API is restarted (the API reads the new
-- column). Safe to run more than once. ASCII only. Run the whole
-- script (F5).
-- ============================================================

BEGIN;

ALTER TABLE public."MembershipCards"
    ADD COLUMN IF NOT EXISTS "IsComplimentary" boolean NOT NULL DEFAULT false;

COMMIT;

-- Result : the cards and their type
SELECT c."CardCode", c."CardName", c."CardRank", c."CardDesign",
       CASE WHEN c."IsComplimentary" THEN 'Complimentary' ELSE 'Paid' END AS "CardType",
       c."IsActive"
FROM   public."MembershipCards" c
WHERE  NOT c."IsDeleted"
ORDER  BY c."CardRank";
