ROLLBACK;

-- =====================================================================
-- BikeDeliveries_ReturnKeepsDelivered.sql   (2026-11-28)
-- ---------------------------------------------------------------------
-- Owner 2026-11-28 : a Sales Return - MB does not undo the bike's
-- delivery. The bike was delivered and came back later, so the
-- delivery stays Delivered; only its warranty stays void.
--
-- The program does this from now on. This script brings back the
-- deliveries that an EARLIER sales return marked Undone :
--     Status Undone, reason starting with "Sales return "
--     ->  Status Delivered (the reason and its date stay : the page
--         shows "Returned ...")
--
-- Not touched : deliveries undone by hand, or by a cancelled invoice;
-- warranties (they stay void); a delivery whose invoice line has
-- another Delivered delivery.
--
-- Safe to run more than once. Run the whole script (F5) and read the
-- Messages tab. ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    n int;
BEGIN
    UPDATE "BikeDeliveries" d
    SET    "Status" = 'Delivered'
    WHERE  d."Status" = 'Undone'
    AND    NOT d."IsDeleted"
    AND    d."UndoReason" LIKE 'Sales return %'
    AND    NOT EXISTS
           (
               SELECT 1
               FROM   "BikeDeliveries" o
               WHERE  o."SalesInvoiceLineId" = d."SalesInvoiceLineId"
               AND    o."BikeDeliveryId" <> d."BikeDeliveryId"
               AND    o."Status" = 'Delivered'
               AND    NOT o."IsDeleted"
           );

    GET DIAGNOSTICS n = ROW_COUNT;

    RAISE NOTICE 'Deliveries brought back to Delivered : %', n;
END
$$;

COMMIT;

-- Check : the returned deliveries (Delivered, with the return as reason)
SELECT d."DeliveryNo", d."Status", d."ChassisNo", d."UndoneDate", d."UndoReason"
FROM   "BikeDeliveries" d
WHERE  d."UndoReason" LIKE 'Sales return %'
AND    NOT d."IsDeleted"
ORDER  BY d."BikeDeliveryId";
