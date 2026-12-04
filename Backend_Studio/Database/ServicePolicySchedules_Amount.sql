ROLLBACK;

/*===============================================================
  ServicePolicySchedules_Amount.sql   (owner 2026-12-04)

  The price of a scheduled service is now set on the Service
  Policy, per service of the schedule :
    Free service -> Brand Reimbursement
    Paid service -> Customer Charge

  1. Adds "Amount" to "ServicePolicySchedules" (when missing).
  2. Fills it for the policy rows that have no amount yet, from
     the amounts already saved on Scheduled Services.

  RUN THIS BEFORE "Build & Restart API".
  Run the whole script (F5). Safe to run again. ASCII only.
===============================================================*/

BEGIN;

ALTER TABLE "ServicePolicySchedules"
    ADD COLUMN IF NOT EXISTS "Amount" numeric(18,2) NOT NULL DEFAULT 0;

UPDATE "ServicePolicySchedules" p
SET    "Amount" =
           CASE WHEN p."ServiceType" = 'Free'
                THEN s."BrandReimbursement"
                ELSE s."CustomerCharge"
           END
FROM   "ScheduledServices" s
WHERE  s."ServicePolicyId" = p."ServicePolicyId"
  AND  s."SequenceNo"      = p."SequenceNo"
  AND  s."IsDeleted"       = false
  AND  p."Amount"          = 0
  AND  CASE WHEN p."ServiceType" = 'Free'
            THEN s."BrandReimbursement"
            ELSE s."CustomerCharge"
       END > 0;

COMMIT;

-- Check : every row of every policy with its amount
SELECT p."ServicePolicyId",
       p."SequenceNo",
       p."ServiceType",
       p."IntervalDays",
       p."Amount"
FROM   "ServicePolicySchedules" p
ORDER  BY p."ServicePolicyId", p."SequenceNo";
