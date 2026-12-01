ROLLBACK;

-- =====================================================================
-- BrandManagements_Bangladesh_Brands.sql   (2026-12-01)
-- ---------------------------------------------------------------------
-- Owner 2026-12-01 : the motor bike brands of the Bangladesh market
-- (warranty is set per brand next). Only REVOO is there now; this adds
--
--   Suzuki, Yamaha, Hero, Honda, Bajaj, TVS, Runner, Royal Enfield,
--   Yadea, Rydo
--
-- as Motor Bike brands (BrandKind MotorBike), active, with the next
-- BRAND-01-nnn codes (deleted rows are counted, as the page does, so a
-- number is never reused). A brand whose name is already there (any
-- case, not deleted) is skipped : safe to run again.
--
-- Left empty, to fill on Settings > Product Settings > Brand
-- Management : image, maker's name (BRTA Form-17), HS code, Motor
-- Bikes Supplier.
--
-- The two brand ledgers (Offer Adjustment Account, EMI Claim
-- Receivable) are made by the page : open each new brand and press
-- Update once.
--
-- Run on AppCoreERP_Studio (development). The client databases get it
-- from there when they are made again (Database_Reset_Clients.cmd).
-- pgAdmin Query Tool on the database, the whole file (F5), check the
-- list at the end, then COMMIT; by hand. ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_name  text;
    v_next  int;
    v_user  bigint;
    v_added int := 0;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'BrandManagements'
                   AND   column_name = 'BrandKind') THEN
        RAISE EXCEPTION 'BrandManagements has no BrandKind column (run ProductSettings_BrandKind_TwoColor.sql and BrandManagements_CodeByKind.sql first) - nothing changed.';
    END IF;

    -- the user the brands are made by : the one who made REVOO, else
    -- the admin, else 1
    SELECT b."CreatedBy" INTO v_user
    FROM   public."BrandManagements" b
    WHERE  upper(trim(b."BrandName")) = 'REVOO'
    ORDER  BY b."BrandManagementId"
    LIMIT  1;

    IF v_user IS NULL THEN
        SELECT u."UserProfileId" INTO v_user
        FROM   public."UserProfiles" u
        WHERE  lower(u."UserName") = 'admin'
        LIMIT  1;
    END IF;

    v_user := COALESCE(v_user, 1);

    -- the highest BRAND-01 number so far (deleted rows too)
    SELECT COALESCE(MAX(substring(upper(trim("BrandCode")) from '^BRAND-01-([0-9]+)$')::int), 0)
    INTO   v_next
    FROM   public."BrandManagements";

    FOREACH v_name IN ARRAY ARRAY[
        'Suzuki', 'Yamaha', 'Hero', 'Honda', 'Bajaj',
        'TVS', 'Runner', 'Royal Enfield', 'Yadea', 'Rydo']
    LOOP
        IF EXISTS (SELECT 1 FROM public."BrandManagements"
                   WHERE  NOT "IsDeleted" AND lower(trim("BrandName")) = lower(v_name)) THEN
            RAISE NOTICE '% is already there - skipped.', v_name;
            CONTINUE;
        END IF;

        v_next := v_next + 1;

        INSERT INTO public."BrandManagements"
        (
            "BrandCode", "BrandKind", "BrandName", "BrandImagePath", "Remarks",
            "MakerName", "HsCode", "MotorBikesSupplierCode",
            "OfferAdjustmentLedgerCode", "OfferAdjustmentLedgerName",
            "EmiClaimLedgerCode", "EmiClaimLedgerName",
            "Status", "IsDeleted", "CreatedBy", "CreatedDate"
        )
        VALUES
        (
            'BRAND-01-' || lpad(v_next::text, 3, '0'), 'MotorBike', v_name, '', '',
            '', '', '',
            '', '',
            '', '',
            true, false, v_user, now()
        );

        v_added := v_added + 1;
    END LOOP;

    RAISE NOTICE '% brand(s) added.', v_added;
END $$;

-- Check ------------------------------------------------------------------
SELECT "BrandCode", "BrandName", "BrandKind", "Status",
       CASE WHEN "BrandKind" <> 'MotorBike' THEN '-'
            WHEN "OfferAdjustmentLedgerCode" = '' THEN 'open and Update once'
            ELSE 'ok' END AS "Ledgers"
FROM   public."BrandManagements"
WHERE  NOT "IsDeleted"
ORDER  BY "BrandKind", "BrandCode";

-- Run one of these by hand :
-- COMMIT;
-- ROLLBACK;
