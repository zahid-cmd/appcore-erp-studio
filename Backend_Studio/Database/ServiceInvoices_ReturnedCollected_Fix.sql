ROLLBACK;

/*===============================================================
  ServiceInvoices_ReturnedCollected_Fix.sql   (2026-12-14)

  Owner 2026-12-14 : a returned service bill showed Collected
  0.00 on the Service Invoices list though the money was
  collected and stays as the customer's credit.

  The API now keeps the collected amount on the bill when the
  return is posted. This script corrects the ONE bill that was
  returned before that change :

      SVI-010201-2627-12-00014   (returned by
      SRTN-010201-2627-12-00001; collected in full, 1,640.00)

  It only writes when the bill is Returned and still has 0
  collected. No journal, no ledger and no other bill is touched.

  One time correction of test data. Safe to run again (the
  second run changes nothing). Run the whole script (F5).
  ASCII only.
===============================================================*/

BEGIN;

UPDATE "ServiceInvoices"
SET    "PaidAmount" = "GrandTotal"
WHERE  "InvoiceNo"  = 'SVI-010201-2627-12-00014'
AND    "Status"     = 'Returned'
AND    "ReturnNo"   = 'SRTN-010201-2627-12-00001'
AND    "PaidAmount" = 0;

COMMIT;

-- Check : the bill, its total and what shows as collected
SELECT "InvoiceNo",
       "Status",
       "ReturnNo",
       "GrandTotal",
       "PaidAmount" AS "Collected"
FROM   "ServiceInvoices"
WHERE  "InvoiceNo" = 'SVI-010201-2627-12-00014';
