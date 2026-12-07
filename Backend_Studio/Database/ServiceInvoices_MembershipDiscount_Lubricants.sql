ROLLBACK;

-- =====================================================================
-- Membership discount on the Service Invoice, Lubricants apart
-- (owner 2026-12-06)
--
--   MembershipPolicies   + LubricantDiscountPercent         0 - 100, the
--                        + OutsideLubricantDiscountPercent  rate of the
--                                                           lubricants
--                                                           (Inbound /
--                                                           Outside)
--   MembershipStatus     + LubricantDiscountPercent         the rate the
--                                                           membership
--                                                           copied from
--                                                           its policy
--   ServiceInvoices      + MembershipId                     the customer's
--                        + MembershipNo                     membership on
--                        + MembershipCardName               the date of
--                        + MembershipDiscount               the bill, and
--                                                           what it gave
--                                                           (a part of
--                                                           LineDiscount)
--   ServiceInvoiceLines  + MemberDiscount                   the part of
--                                                           Discount that
--                                                           is membership
--                        + IsLubricant                      a part of the
--                                                           category type
--                                                           Lubricants
--
-- Columns only, each with a default : no row is changed and no figure
-- of a posted bill moves. A policy and a membership that exist get 0
-- for the lubricants (no lubricant discount) until the policy is edited
-- and the membership renewed. Safe to run again (IF NOT EXISTS). Run
-- the whole script (F5), then Build & Restart API.
-- =====================================================================

ALTER TABLE "MembershipPolicies"
    ADD COLUMN IF NOT EXISTS "LubricantDiscountPercent" numeric(5,2) NOT NULL DEFAULT 0;

ALTER TABLE "MembershipPolicies"
    ADD COLUMN IF NOT EXISTS "OutsideLubricantDiscountPercent" numeric(5,2) NOT NULL DEFAULT 0;

ALTER TABLE "MembershipStatus"
    ADD COLUMN IF NOT EXISTS "LubricantDiscountPercent" numeric(5,2) NOT NULL DEFAULT 0;

ALTER TABLE "ServiceInvoices"
    ADD COLUMN IF NOT EXISTS "MembershipId" bigint NULL;

ALTER TABLE "ServiceInvoices"
    ADD COLUMN IF NOT EXISTS "MembershipNo" varchar(40) NOT NULL DEFAULT '';

ALTER TABLE "ServiceInvoices"
    ADD COLUMN IF NOT EXISTS "MembershipCardName" varchar(150) NOT NULL DEFAULT '';

ALTER TABLE "ServiceInvoices"
    ADD COLUMN IF NOT EXISTS "MembershipDiscount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE "ServiceInvoiceLines"
    ADD COLUMN IF NOT EXISTS "MemberDiscount" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE "ServiceInvoiceLines"
    ADD COLUMN IF NOT EXISTS "IsLubricant" boolean NOT NULL DEFAULT false;


-- ---------------------------------------------------------------------
-- Check (run on its own) : the nine columns
-- ---------------------------------------------------------------------

SELECT table_name AS "Table", column_name AS "Column", data_type AS "Type"
FROM   information_schema.columns
WHERE  (table_name = 'MembershipPolicies'  AND column_name IN ('LubricantDiscountPercent', 'OutsideLubricantDiscountPercent'))
   OR  (table_name = 'MembershipStatus'    AND column_name = 'LubricantDiscountPercent')
   OR  (table_name = 'ServiceInvoices'     AND column_name IN ('MembershipId', 'MembershipNo', 'MembershipCardName', 'MembershipDiscount'))
   OR  (table_name = 'ServiceInvoiceLines' AND column_name IN ('MemberDiscount', 'IsLubricant'))
ORDER  BY table_name, column_name;
