ROLLBACK;

/*===============================================================
  Membership_FeeOnInvoice.sql   (2026-12-04)

  Owner 2026-12-04 : the fee of a paid Membership Card picked on
  the Sales Invoice - MB is shown in the Payment Summary as
  "Membership Fees" and is in the invoice total like the
  registration. It is collected by the invoice's own payment and
  posted in the invoice journal to the card's Membership Fees
  ledger. The membership is made with its fee settled.

  This script adds :

    1. "SalesInvoicesMb"."MembershipFeeTotal"   numeric(18,2), 0
       = the Membership Fees in the invoice total.

    2. "SalesInvoicesMbLines"."MembershipFee"   numeric(18,2), 0
       = the fee of the card picked for that bike.

  No data is changed. Old invoices keep 0.

  Run AFTER Membership_OnSale.sql.
  Needed on every database (the client databases too).
  Safe to run again. Run the whole script (F5). ASCII only.
  Build & Restart API after it.
===============================================================*/

BEGIN;

ALTER TABLE public."SalesInvoicesMb"
    ADD COLUMN IF NOT EXISTS "MembershipFeeTotal" numeric(18,2) NOT NULL DEFAULT 0;

ALTER TABLE public."SalesInvoicesMbLines"
    ADD COLUMN IF NOT EXISTS "MembershipFee" numeric(18,2) NOT NULL DEFAULT 0;

COMMIT;

/*===============================================================
  Check : two rows are expected
===============================================================*/

SELECT table_name, column_name, data_type
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    (
           (table_name = 'SalesInvoicesMb' AND column_name = 'MembershipFeeTotal')
        OR (table_name = 'SalesInvoicesMbLines' AND column_name = 'MembershipFee')
       )
ORDER  BY table_name, column_name;
