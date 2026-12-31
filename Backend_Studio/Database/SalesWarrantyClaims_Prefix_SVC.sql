ROLLBACK;

-- =====================================================================
-- SalesWarrantyClaims_Prefix_SVC.sql                      (2026-12-30)
--
-- Run once in the ERP database. Safe to run again.
--
-- Why : the first test claims of Sales Warranty Claims were numbered
-- SWC-... ; the owner chose the prefix SVC. This renames those claims
-- and carries their running number over, so the next claim follows on.
--
-- A claim is left as it is when its SVC number is taken already.
-- =====================================================================

DO $$
DECLARE
    v_claims integer := 0;
    v_left   integer := 0;
BEGIN
    -- 2026-12-31 : SWC is now the number of the Sales Warranty claims
    -- (SalesWarranty_StockClaims.sql). Once that script has run, this
    -- one has nothing to do and must not rename them.
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public'
               AND   table_name = 'SalesWarrantyClaims'
               AND   column_name = 'Kind') THEN
        RAISE NOTICE 'Skipped : Sales Warranty claims use SWC now. Nothing was changed.';
        RETURN;
    END IF;

    UPDATE public."SalesWarrantyClaims" c
    SET    "ClaimNo" = 'SVC' || substring(c."ClaimNo" from 4)
    WHERE  c."ClaimNo" LIKE 'SWC-%'
    AND    NOT EXISTS (SELECT 1 FROM public."SalesWarrantyClaims" o
                       WHERE  o."ClaimNo" = 'SVC' || substring(c."ClaimNo" from 4));

    GET DIAGNOSTICS v_claims = ROW_COUNT;

    SELECT count(*) INTO v_left
    FROM   public."SalesWarrantyClaims"
    WHERE  "ClaimNo" LIKE 'SWC-%';

    -- the running number : SVC goes on from the higher of the two
    UPDATE public."VoucherSequences" n
    SET    "LastNumber"   = GREATEST(n."LastNumber", o."LastNumber"),
           "ModifiedDate" = now()
    FROM   public."VoucherSequences" o
    WHERE  n."Prefix" = 'SVC' AND o."Prefix" = 'SWC'
    AND    n."BranchDigits" = o."BranchDigits"
    AND    n."FinancialYearCode" = o."FinancialYearCode"
    AND    n."PeriodMonth" = o."PeriodMonth";

    UPDATE public."VoucherSequences" o
    SET    "Prefix" = 'SVC', "ModifiedDate" = now()
    WHERE  o."Prefix" = 'SWC'
    AND    NOT EXISTS (SELECT 1 FROM public."VoucherSequences" n
                       WHERE  n."Prefix" = 'SVC'
                       AND    n."BranchDigits" = o."BranchDigits"
                       AND    n."FinancialYearCode" = o."FinancialYearCode"
                       AND    n."PeriodMonth" = o."PeriodMonth");

    DELETE FROM public."VoucherSequences" WHERE "Prefix" = 'SWC';

    RAISE NOTICE 'Claims renamed to SVC : %. Left as SWC (number taken) : %.', v_claims, v_left;
    RAISE NOTICE 'Done.';
END $$;

-- ---------------------------------------------------------------------
-- Check (run on its own)
-- ---------------------------------------------------------------------
-- SELECT "ClaimNo", "ClaimDate", "Status" FROM public."SalesWarrantyClaims" ORDER BY "SalesWarrantyClaimId";
