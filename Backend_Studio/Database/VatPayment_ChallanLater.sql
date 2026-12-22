ROLLBACK;

-- =====================================================================
-- VAT Payment : PVAT number + challan after payment (owner 2026-12-15)
--
--   1. VAT Payment No is now made like a voucher number :
--      PVAT-010101-2627-12-00001 (25 letters), so the column is widened.
--   2. The challan number comes after the money is paid : a payment
--      can be saved with no Challan No, so "one live challan per
--      number" no longer counts the empty ones.
--
-- Re-runnable. Run once, BEFORE Build & Restart API.
-- (after VatPayment_Engine.sql and VatPayment_Parts.sql)
-- =====================================================================

BEGIN;

ALTER TABLE public."VatChallans"
    ALTER COLUMN "PaymentNo" TYPE character varying(40);

DROP INDEX IF EXISTS public."UX_VatChallans_ChallanNo_Live";

CREATE UNIQUE INDEX IF NOT EXISTS "UX_VatChallans_ChallanNo_Live"
    ON public."VatChallans" (lower("ChallanNo"))
    WHERE "Status" = 'Paid' AND "ChallanNo" <> '';

COMMIT;

SELECT 'VatPayment_ChallanLater.sql : done' AS "Result";
