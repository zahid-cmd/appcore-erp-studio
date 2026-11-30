ROLLBACK;

-- ============================================================
-- Membership Cards : one design, one live card (owner 2026-11-30)
--
-- A design (Silver / Gold / Platinum / Blue / Emerald / Black)
-- can belong to one live card only. The API already checks it;
-- this index makes the database refuse a duplicate too.
--
-- Result 1 lists live cards sharing a design. If it shows any
-- rows the index is NOT made : change one of those cards'
-- design on the card form, then run this script again.
--
-- Safe to run more than once. ASCII only. Run the whole script
-- (F5). No API restart needed for this script.
-- ============================================================

-- Result 1 : live cards sharing a design (should be empty)
SELECT c."CardDesign", c."CardCode", c."CardName"
FROM   public."MembershipCards" c
WHERE  NOT c."IsDeleted"
AND    c."CardDesign" IN
       (
           SELECT x."CardDesign"
           FROM   public."MembershipCards" x
           WHERE  NOT x."IsDeleted"
           GROUP  BY x."CardDesign"
           HAVING COUNT(*) > 1
       )
ORDER  BY c."CardDesign", c."CardCode";

-- The index, only when no design is shared
DO $$
BEGIN
    IF NOT EXISTS
    (
        SELECT 1
        FROM   public."MembershipCards" x
        WHERE  NOT x."IsDeleted"
        GROUP  BY x."CardDesign"
        HAVING COUNT(*) > 1
    )
    THEN
        CREATE UNIQUE INDEX IF NOT EXISTS "UX_MembershipCards_CardDesign_Live"
            ON public."MembershipCards" ("CardDesign")
            WHERE NOT "IsDeleted";
    END IF;
END
$$;

-- Result 2 : the index (one row = made)
SELECT indexname, indexdef
FROM   pg_indexes
WHERE  schemaname = 'public'
AND    tablename  = 'MembershipCards'
AND    indexname  = 'UX_MembershipCards_CardDesign_Live';
