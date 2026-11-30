ROLLBACK;

-- ============================================================
-- Membership Cards : code by design and type (owner 2026-11-30)
--
--   MC-<design no>-<001 Complimentary | 002 Paid>
--   Silver 01, Gold 02, Platinum 03, Blue 04, Emerald 05, Black 06
--   e.g. MC-01-001 Silver Complimentary, MC-01-002 Silver Paid
--   At most two live cards per design : one of each type.
--
-- What it does
--   1. Stops if two live cards share a design AND a type.
--   2. Replaces the old "one design, one card" index with
--      "one design per type" (UX_MembershipCards_DesignType_Live).
--   3. Gives the live cards their new code (none after the reset).
--
-- Run AFTER MembershipCards_Complimentary.sql (needs the
-- IsComplimentary column). Safe to run more than once. ASCII only.
-- Run the whole script (F5). Then Build & Restart the API.
-- ============================================================

BEGIN;

DO $$
DECLARE
    n bigint;
BEGIN
    SELECT COUNT(*) INTO n
    FROM
    (
        SELECT "CardDesign", "IsComplimentary"
        FROM   public."MembershipCards"
        WHERE  NOT "IsDeleted"
        GROUP  BY "CardDesign", "IsComplimentary"
        HAVING COUNT(*) > 1
    ) d;

    IF n > 0 THEN
        RAISE EXCEPTION 'Stopped : % design / type pair(s) have more than one live card. Nothing was changed.', n;
    END IF;
END
$$;

DROP INDEX IF EXISTS public."UX_MembershipCards_CardDesign_Live";

CREATE UNIQUE INDEX IF NOT EXISTS "UX_MembershipCards_DesignType_Live"
    ON public."MembershipCards" ("CardDesign", "IsComplimentary")
    WHERE NOT "IsDeleted";

UPDATE public."MembershipCards" c
SET    "CardCode" =
           'MC-'
           || CASE c."CardDesign"
                  WHEN 'Silver'   THEN '01'
                  WHEN 'Gold'     THEN '02'
                  WHEN 'Platinum' THEN '03'
                  WHEN 'Blue'     THEN '04'
                  WHEN 'Emerald'  THEN '05'
                  WHEN 'Black'    THEN '06'
                  ELSE '02'
              END
           || CASE WHEN c."IsComplimentary" THEN '-001' ELSE '-002' END
WHERE  NOT c."IsDeleted";

COMMIT;

-- Result : the live cards and their codes
SELECT c."CardCode", c."CardName", c."CardDesign",
       CASE WHEN c."IsComplimentary" THEN 'Complimentary' ELSE 'Paid' END AS "CardType"
FROM   public."MembershipCards" c
WHERE  NOT c."IsDeleted"
ORDER  BY c."CardCode";
