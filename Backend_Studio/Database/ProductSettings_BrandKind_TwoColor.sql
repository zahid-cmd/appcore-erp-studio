ROLLBACK;

-- =====================================================================
-- ProductSettings_BrandKind_TwoColor.sql   (2026-11-21)
-- ---------------------------------------------------------------------
-- Owner's decisions 2026-11-21.
--
-- 1. Brand Management : two kinds of brand ("BrandKind")
--      MotorBike        : used by bikes, spare parts and accessories;
--                         has the two brand ledgers
--      PartsAccessories : used by spare parts and accessories only;
--                         no ledgers
--    Every brand that exists today becomes MotorBike, so nothing
--    stops working.
--
-- 2. Color Management : a two-color ("FirstColorId", "SecondColorId")
--      both empty = a single color (every color of today)
--      both given = a two-color made of two single colors,
--                   e.g. Black + Blue = "Black Blue"
--
-- 3. Only a list (nothing is changed) : colors of today whose NAME is
--    already two other colors ("Black Blue" while Black and Blue
--    exist). They stay as they are; tell Claude if they should become
--    two-colors.
--
-- Run on EACH database of the ERP, BEFORE the API with the new code
-- starts (the new code reads these columns). The old code does not
-- mind the new columns.
-- Query Tool on that database, the whole file (F5).
-- Safe to run again. ASCII only.
-- =====================================================================

ALTER TABLE "BrandManagements"
    ADD COLUMN IF NOT EXISTS "BrandKind" character varying(30) NOT NULL DEFAULT 'MotorBike';

ALTER TABLE "ColorManagements"
    ADD COLUMN IF NOT EXISTS "FirstColorId" bigint NULL;

ALTER TABLE "ColorManagements"
    ADD COLUMN IF NOT EXISTS "SecondColorId" bigint NULL;

DO $$
DECLARE
    r record;
    n int := 0;
BEGIN
    SELECT count(*) INTO n FROM "BrandManagements" WHERE "IsDeleted" = false AND "BrandKind" = 'MotorBike';
    RAISE NOTICE 'Brands : % motor bike brand(s).', n;

    SELECT count(*) INTO n FROM "BrandManagements" WHERE "IsDeleted" = false AND "BrandKind" = 'PartsAccessories';
    RAISE NOTICE 'Brands : % parts and accessories brand(s).', n;

    n := 0;

    FOR r IN
        SELECT c."ColorCode", c."ColorName", a."ColorName" AS first_name, b."ColorName" AS second_name
        FROM   "ColorManagements" c
        JOIN   "ColorManagements" a ON a."IsDeleted" = false AND a."ColorManagementId" <> c."ColorManagementId"
        JOIN   "ColorManagements" b ON b."IsDeleted" = false AND b."ColorManagementId" <> c."ColorManagementId"
                                   AND b."ColorManagementId" <> a."ColorManagementId"
        WHERE  c."IsDeleted" = false
        AND    c."FirstColorId" IS NULL AND c."SecondColorId" IS NULL
        AND    trim(regexp_replace(lower(c."ColorName"), '[^a-z0-9]+', ' ', 'g'))
             = trim(regexp_replace(lower(a."ColorName"), '[^a-z0-9]+', ' ', 'g')) || ' ' ||
               trim(regexp_replace(lower(b."ColorName"), '[^a-z0-9]+', ' ', 'g'))
        ORDER  BY c."ColorCode"
    LOOP
        n := n + 1;
        RAISE NOTICE 'Typed as two colors : %  %  =  % + %', r."ColorCode", r."ColorName", r.first_name, r.second_name;
    END LOOP;

    IF n = 0 THEN
        RAISE NOTICE 'Colors : no color of today is typed as two other colors.';
    ELSE
        RAISE NOTICE 'Colors : % color(s) above are typed as two colors. Nothing was changed.', n;
    END IF;

    RAISE NOTICE 'Done.';
END $$;
