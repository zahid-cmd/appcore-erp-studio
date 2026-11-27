ROLLBACK;

-- ============================================================
-- Registration Fees : the money of one registration
-- (2026-11-24, report only : nothing is changed)
--
-- Set the profile no below. Shows the profile's totals and every
-- entry (Collection / Cancellation / Refund / Forfeiture), with
-- what the company still holds. A collection can be cancelled
-- (voided) only while Held >= its amount.
-- ASCII only.
-- ============================================================

WITH p AS
(
    SELECT *
    FROM   public."RegistrationProfiles"
    WHERE  NOT "IsDeleted"
    AND    "ProfileNo" = 'REG-SIMB-010101-2627-11-00002/1'   -- << the profile
)
SELECT 'PROFILE'                        AS "Row",
       p."ProfileNo"                    AS "No",
       p."Status"                       AS "Type / Status",
       p."Amount"                       AS "Amount",
       p."InvoiceAmount"                AS "On Invoice",
       p."FeesCollected"                AS "Collected",
       p."FeesRefunded"                 AS "Refunded",
       p."FeesForfeited"                AS "Forfeited",
       p."InvoiceAmount" + p."FeesCollected" - p."FeesRefunded" - p."FeesForfeited" AS "Held",
       NULL::boolean                    AS "Cancelled"
FROM   p
UNION ALL
SELECT 'ENTRY',
       e."Code",
       e."EntryType",
       e."Amount",
       NULL, NULL, NULL, NULL, NULL,
       e."IsCancelled"
FROM   public."RegistrationFeeEntries" e
JOIN   p ON p."RegistrationProfileId" = e."RegistrationProfileId"
ORDER  BY 1 DESC, 2;
