ROLLBACK;

/*===============================================================
  SalesInvoicesMbLines_GiftHold.sql   (owner 2026-11-30)

  Sales Invoice - Motor Bikes : the free accessories of a bike
  that the user keeps Pending on purpose (the check box on the
  invoice). One new column on the invoice lines; '' = give all.

  Safe to run again. ASCII only.
===============================================================*/

BEGIN;

ALTER TABLE public."SalesInvoicesMbLines"
    ADD COLUMN IF NOT EXISTS "GiftHold" character varying(200) NOT NULL DEFAULT '';

COMMIT;

-- Check : one row
SELECT column_name, data_type
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    table_name = 'SalesInvoicesMbLines'
AND    column_name = 'GiftHold';
