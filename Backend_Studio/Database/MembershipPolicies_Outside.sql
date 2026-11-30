ROLLBACK;

-- ============================================================
-- Membership Policies : Inbound / Outside figures (owner 2026-11-30)
--
-- A policy keeps two price lists for its card :
--   the existing columns  = Inbound customers
--   the new Outside*      = Outside customers
-- New columns : OutsideEnrollmentFee, OutsideRenewalFee,
--   OutsideSparePartsDiscountPercent,
--   OutsideAccessoriesDiscountPercent,
--   OutsideServiceChargeDiscountPercent
-- Existing policies : the Outside figures start as a copy of
-- the Inbound ones (only the first time; later runs never
-- overwrite what was typed).
--
-- Run it BEFORE the API is restarted (the API reads the new
-- columns). Safe to run more than once. ASCII only. Run the
-- whole script (F5).
-- ============================================================

BEGIN;

DO $$
DECLARE
    fresh boolean;
BEGIN
    fresh := NOT EXISTS
    (
        SELECT 1
        FROM   information_schema.columns
        WHERE  table_schema = 'public'
        AND    table_name   = 'MembershipPolicies'
        AND    column_name  = 'OutsideEnrollmentFee'
    );

    ALTER TABLE public."MembershipPolicies"
        ADD COLUMN IF NOT EXISTS "OutsideEnrollmentFee"                numeric(18,2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "OutsideRenewalFee"                   numeric(18,2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "OutsideSparePartsDiscountPercent"    numeric(5,2)  NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "OutsideAccessoriesDiscountPercent"   numeric(5,2)  NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "OutsideServiceChargeDiscountPercent" numeric(5,2)  NOT NULL DEFAULT 0;

    -- First run only : Outside = Inbound
    IF fresh THEN
        UPDATE public."MembershipPolicies"
        SET    "OutsideEnrollmentFee"                = "EnrollmentFee",
               "OutsideRenewalFee"                   = "RenewalFee",
               "OutsideSparePartsDiscountPercent"    = "SparePartsDiscountPercent",
               "OutsideAccessoriesDiscountPercent"   = "AccessoriesDiscountPercent",
               "OutsideServiceChargeDiscountPercent" = "ServiceChargeDiscountPercent";
    END IF;
END
$$;

COMMIT;

-- Result 1 : the new columns (five rows)
SELECT column_name, data_type, numeric_precision, numeric_scale
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    table_name   = 'MembershipPolicies'
AND    column_name LIKE 'Outside%'
ORDER  BY column_name;

-- Result 2 : the policies, Inbound / Outside
SELECT p."PolicyCode",
       p."EnrollmentFee", p."OutsideEnrollmentFee",
       p."RenewalFee", p."OutsideRenewalFee",
       p."SparePartsDiscountPercent", p."OutsideSparePartsDiscountPercent"
FROM   public."MembershipPolicies" p
WHERE  NOT p."IsDeleted"
ORDER  BY p."PolicyCode";

-- Result 3 : fees with paisa (should be empty; the form now
-- takes whole taka only, fix these on the policy form)
SELECT p."PolicyCode", p."EnrollmentFee", p."RenewalFee"
FROM   public."MembershipPolicies" p
WHERE  NOT p."IsDeleted"
AND    (p."EnrollmentFee" <> trunc(p."EnrollmentFee") OR p."RenewalFee" <> trunc(p."RenewalFee"));
