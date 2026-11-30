ROLLBACK;

-- ============================================================
-- Membership Cards : the look of each card (2026-11-29)
--
-- MembershipCards."CardDesign" : Silver / Gold / Platinum /
-- Blue / Emerald / Black. Cards saved before get Gold; change
-- it on the card form (Card Design).
--
-- Run it BEFORE the API is restarted (the API reads the new
-- column). Safe to run more than once. ASCII only. Run the whole
-- script (F5).
-- ============================================================

BEGIN;

ALTER TABLE public."MembershipCards"
    ADD COLUMN IF NOT EXISTS "CardDesign" character varying(20) NOT NULL DEFAULT 'Gold';

-- Anything unknown or empty becomes Gold
UPDATE public."MembershipCards"
SET    "CardDesign" = 'Gold'
WHERE  "CardDesign" IS NULL
OR     "CardDesign" NOT IN ('Silver', 'Gold', 'Platinum', 'Blue', 'Emerald', 'Black');

COMMIT;

-- Result : the cards and their look
SELECT c."CardCode", c."CardName", c."CardRank", c."CardDesign", c."IsActive"
FROM   public."MembershipCards" c
WHERE  NOT c."IsDeleted"
ORDER  BY c."CardRank";
