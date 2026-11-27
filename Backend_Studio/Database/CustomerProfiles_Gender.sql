ROLLBACK;

-- ============================================================
-- Customer Profiles : Sex (2026-11-24)
--
-- New column "Gender" on "CustomerProfiles" : Male / Female /
-- Third Gender, '' = not given. Shown on the customer form for
-- an Inbound individual (Personal Details) and an Outside
-- customer (Customer & Address); never for Corporate /
-- Institution. Printed on BRTA Form-17 (item 10, Sex) and the
-- Owner's Particulars sheet (item 7, SEX).
--
-- Existing customers start empty ('') : set it on the customer
-- form. Safe to run more than once. ASCII only.
-- ============================================================

BEGIN;

ALTER TABLE "CustomerProfiles"
    ADD COLUMN IF NOT EXISTS "Gender" varchar(20) NOT NULL DEFAULT '';

COMMIT;

-- check : customers by sex
SELECT "CustomerType",
       CASE WHEN "Gender" = '' THEN '(not given)' ELSE "Gender" END AS "Sex",
       count(*) AS "Customers"
FROM   "CustomerProfiles"
WHERE  NOT "IsDeleted"
GROUP  BY 1, 2
ORDER  BY 1, 2;
