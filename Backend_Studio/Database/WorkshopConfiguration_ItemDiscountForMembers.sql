ROLLBACK;

/*===============================================================
  WorkshopConfiguration_ItemDiscountForMembers.sql   (2026-12-09)

  Owner 2026-12-09 : a card holder's service bill.

  - The membership discount is given by the card policy, line by
    line (Service %, Spare Parts %, Lubricant %).
  - Job Card Closing could give an Item Discount on top of it.
  - New switch of Workshop Configuration : "Item Discount Allowed
    to Card Holders". OFF (the default) : a bill that carries a
    membership discount takes no Item Discount, the two boxes
    are locked. ON : both can be given. Round Off stays open.
  - A bill with no membership discount is not touched.

  This script adds the column of the switch (OFF).

  RUN THIS BEFORE Build & Restart API : the new API reads the
  column, the workshop pages fail without it.
  Safe to run again. Run the whole script (F5). ASCII only.
===============================================================*/

ALTER TABLE public."WorkshopConfiguration"
    ADD COLUMN IF NOT EXISTS "ItemDiscountForMembers" boolean NOT NULL DEFAULT false;

-- Check : the switches
SELECT c."AllowCreditInvoice", c."ItemDiscountForMembers"
FROM public."WorkshopConfiguration" c;
