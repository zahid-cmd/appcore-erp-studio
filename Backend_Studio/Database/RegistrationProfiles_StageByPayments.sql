ROLLBACK;

-- =============================================================
-- Registration Profiles : stage by payments (2026-11-23)
--
-- New stage rule (owner 2026-11-23) :
--   Pending           sold; no registration payment yet
--   Processing        Registration Fees paid
--   SubmittedToBrta   BRTA Tips paid
-- Later stages (RegistrationCompleted, Delivered) and Cancelled
-- are not touched.
--
-- This script puts the existing profiles on the new rule, from
-- their payments that are not cancelled. Re-runnable.
-- Run AFTER RegistrationPayments_Engine.sql.
-- =============================================================

BEGIN;

UPDATE public."RegistrationProfiles" p
SET    "Status" = n."NewStatus",
       "StatusDate" = CURRENT_DATE
FROM   (
           SELECT x."RegistrationProfileId",
                  CASE
                      WHEN EXISTS (
                               SELECT 1
                               FROM   public."RegistrationPaymentLines" l
                               JOIN   public."RegistrationPayments" r ON r."PaymentId" = l."PaymentId"
                               WHERE  l."RegistrationProfileId" = x."RegistrationProfileId"
                               AND    r."IsCancelled" = false
                               AND    r."PaymentType" = 'Tips'
                           )
                      THEN 'SubmittedToBrta'
                      WHEN EXISTS (
                               SELECT 1
                               FROM   public."RegistrationPaymentLines" l
                               JOIN   public."RegistrationPayments" r ON r."PaymentId" = l."PaymentId"
                               WHERE  l."RegistrationProfileId" = x."RegistrationProfileId"
                               AND    r."IsCancelled" = false
                               AND    r."PaymentType" = 'Fees'
                           )
                      THEN 'Processing'
                      ELSE 'Pending'
                  END AS "NewStatus"
           FROM   public."RegistrationProfiles" x
           WHERE  x."IsDeleted" = false
           AND    x."Status" IN ('Pending', 'Processing', 'SubmittedToBrta')
       ) n
WHERE  p."RegistrationProfileId" = n."RegistrationProfileId"
AND    p."Status" <> n."NewStatus";

COMMIT;

-- Check : how many profiles in each stage
SELECT "Status", count(*) AS "Profiles"
FROM   public."RegistrationProfiles"
WHERE  "IsDeleted" = false
GROUP  BY "Status"
ORDER  BY "Status";
