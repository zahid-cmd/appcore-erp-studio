ROLLBACK;

-- ============================================================
-- Membership Status : card assignment (owner 2026-11-30)
--
-- New columns on MembershipStatus :
--   CustomerType        Inbound (from the sales invoice) / Outside
--   IsComplimentary     the card was Complimentary (fee 0)
--   SalesInvoiceId, SalesInvoiceLineId, SalesInvoiceNo
--                       Inbound : the Motor Bike invoice + chassis line
--   CustomerPhone
--   PurchaseDate, PurchaseDateSource       ('SI-000123' / 'Entered')
--   LastServiceDate, LastServiceSource     ('SVI-000045' / 'Entered')
-- Existing rows : CustomerType from the customer profile,
-- IsComplimentary from the card, phone from the profile.
--
-- Membership No is now <card code>-<00001> (MC-01-002-00001) for
-- new memberships; existing numbers stay.
--
-- Run it BEFORE the API is restarted. Safe to run more than once.
-- ASCII only. Run the whole script (F5).
-- ============================================================

BEGIN;

ALTER TABLE public."MembershipStatus"
    ADD COLUMN IF NOT EXISTS "CustomerType"       character varying(10) NOT NULL DEFAULT 'Inbound',
    ADD COLUMN IF NOT EXISTS "IsComplimentary"    boolean               NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "SalesInvoiceId"     bigint                NULL,
    ADD COLUMN IF NOT EXISTS "SalesInvoiceLineId" bigint                NULL,
    ADD COLUMN IF NOT EXISTS "SalesInvoiceNo"     character varying(30) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "CustomerPhone"      character varying(30) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "PurchaseDate"       date                  NULL,
    ADD COLUMN IF NOT EXISTS "PurchaseDateSource" character varying(60) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS "LastServiceDate"    date                  NULL,
    ADD COLUMN IF NOT EXISTS "LastServiceSource"  character varying(60) NOT NULL DEFAULT '';

-- Existing rows : type and phone from the customer, card type
UPDATE public."MembershipStatus" m
SET    "CustomerType"  = CASE WHEN c."CustomerType" = 'Outside' THEN 'Outside' ELSE 'Inbound' END,
       "CustomerPhone" = CASE WHEN m."CustomerPhone" = '' THEN COALESCE(c."Phone1", '') ELSE m."CustomerPhone" END
FROM   public."CustomerProfiles" c
WHERE  c."CustomerId" = m."CustomerId"
AND    m."SalesInvoiceNo" = '';

UPDATE public."MembershipStatus" m
SET    "IsComplimentary" = k."IsComplimentary"
FROM   public."MembershipCards" k
WHERE  k."MembershipCardId" = m."MembershipCardId";

CREATE INDEX IF NOT EXISTS "IX_MembershipStatus_SalesInvoiceLineId"
    ON public."MembershipStatus" ("SalesInvoiceLineId");

COMMIT;

-- Result : the new columns (ten rows)
SELECT column_name, data_type, character_maximum_length
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    table_name   = 'MembershipStatus'
AND    column_name IN ('CustomerType', 'IsComplimentary', 'SalesInvoiceId', 'SalesInvoiceLineId',
                       'SalesInvoiceNo', 'CustomerPhone', 'PurchaseDate', 'PurchaseDateSource',
                       'LastServiceDate', 'LastServiceSource')
ORDER  BY column_name;
