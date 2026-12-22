ROLLBACK;

/*===============================================================
  ServiceInvoices_CreditAllowed.sql   (2026-12-08)

  Owner 2026-12-08 : a service bill is collected before the bike
  is delivered.

  - Job Card Closing posts the bill with nothing collected : all
    of it is due. Deliver is refused while a due is left.
  - A user with the page action Credit Sale can leave a part of
    the bill on credit from the Receive Payment pop-up (switch
    Credit on Service Invoices on, the customer within his credit
    limit and owing nothing else). That is "Credit Allowed".
  - The list shows Bill Amount, Credit Allowed, Collected, Due.
    Due = the bill less the credit less what was collected.

  This script adds the column of Credit Allowed. The invoices
  that exist get 0 : their whole due is collected first.

  RUN THIS BEFORE Build & Restart API : the new API reads the
  column, the Service Invoices pages fail without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE "ServiceInvoices"
    ADD COLUMN IF NOT EXISTS "CreditAmount" numeric(18,2) NOT NULL DEFAULT 0;

-- Check : the posted invoices, what was collected with them and
-- the credit allowed
SELECT i."InvoiceNo", i."InvoiceDate", i."CustomerName", i."GrandTotal",
       i."PaidAmount", i."CreditAmount", i."IsDelivered", i."Status"
FROM "ServiceInvoices" i
ORDER BY i."ServiceInvoiceId" DESC
LIMIT 30;
