ROLLBACK;

/*===============================================================
  WorkshopConfiguration_ShowVatOnInvoicePrint.sql   (2026-12-10)

  Owner 2026-12-10 : a switch to hide VAT on the printed service
  invoice.

  - New switch of Workshop Configuration : "Show VAT on Service
    Invoice Print". ON (the default) : the print shows Value excl.
    VAT, VAT % and VAT on every line, and "Includes VAT".
    OFF : they are left out of the print (A4 and thermal).
  - Print only : the bill amount, the VAT and the journal are not
    touched.

  This script adds the column of the switch (ON).

  RUN THIS BEFORE Build & Restart API : the new API reads the
  column, the workshop pages fail without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE public."WorkshopConfiguration"
    ADD COLUMN IF NOT EXISTS "ShowVatOnInvoicePrint" boolean NOT NULL DEFAULT true;

-- Check : the switches
SELECT c."ItemDiscountForMembers", c."ShowVatOnInvoicePrint"
FROM public."WorkshopConfiguration" c;
