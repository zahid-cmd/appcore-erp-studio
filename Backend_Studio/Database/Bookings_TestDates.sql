ROLLBACK;

-- ============================================================
-- Bookings - MB : THREE TEST BOOKINGS ON THREE DATES (2026-11-27)
--
-- !!! LOCAL TEST DATABASE ONLY (AppCoreERP_Studio). NEVER RUN ON
-- !!! A CLIENT (Moto Zone, Moto Corner, Demo).
--
-- Why : the Bookings page has no date (a booking is never back
-- dated), so the rule "a booking can be used only on an invoice
-- dated on or after the booking date" cannot be tested from the
-- page alone.
--
-- How to use :
--   1. On Bookings - MB save THREE bookings for the customer
--      below, each with a CASH advance (the page makes the real
--      Receipt Voucher and the ledger posting).
--   2. Run this whole script (F5).
--
-- What it does to the customer's three open MB bookings, in the
-- order they were made :
--      1st  ->  26-Jan-2026
--      2nd  ->  15-Jun-2026
--      3rd  ->  27-Nov-2026
-- It moves the booking date, the collection date, the Receipt
-- Voucher date and the ledger entries of that voucher (with the
-- financial year of the new date, when that year exists). The
-- Expected Delivery is kept unless it would fall before the
-- booking date. Booking and voucher NUMBERS are not changed.
--
-- It stops and changes nothing when the customer does not have
-- exactly three open MB bookings, or one of them is already on a
-- Sales Invoice.
--
-- Re-runnable. ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_customer  text   := 'CIB-000315';
    v_dates     date[] := ARRAY[DATE '2026-01-26', DATE '2026-06-15', DATE '2026-11-27'];
    v_count     integer;
    v_i         integer := 0;
    v_date      date;
    v_year      bigint;
    v_rv        integer;
    v_entries   integer;
    r           record;
BEGIN
    IF to_regclass('public."Bookings"') IS NULL THEN
        RAISE EXCEPTION 'Table Bookings not found - nothing changed.';
    END IF;

    SELECT count(*) INTO v_count
    FROM   public."Bookings"
    WHERE  NOT "IsDeleted"
    AND    "ProductType" = 'MB'
    AND    "Status" = 'Open'
    AND    "CustomerCode" = v_customer;

    IF v_count <> 3 THEN
        RAISE EXCEPTION 'Customer % has % open MB booking(s) : exactly 3 are needed (save them on Bookings - MB first) - nothing changed.', v_customer, v_count;
    END IF;

    SELECT count(*) INTO v_count
    FROM   public."Bookings"
    WHERE  NOT "IsDeleted"
    AND    "ProductType" = 'MB'
    AND    "Status" = 'Open'
    AND    "CustomerCode" = v_customer
    AND    COALESCE("SalesInvoiceId", 0) > 0;

    IF v_count > 0 THEN
        RAISE EXCEPTION '% of the bookings is on a Sales Invoice - nothing changed.', v_count;
    END IF;

    FOR r IN
        SELECT "BookingId", "BookingNo"
        FROM   public."Bookings"
        WHERE  NOT "IsDeleted"
        AND    "ProductType" = 'MB'
        AND    "Status" = 'Open'
        AND    "CustomerCode" = v_customer
        ORDER  BY "BookingId"
    LOOP
        v_i    := v_i + 1;
        v_date := v_dates[v_i];

        -- the financial year of the new date (none : the year of
        -- the voucher stays as it is)
        SELECT "FinancialYearId" INTO v_year
        FROM   public."FinancialYears"
        WHERE  NOT "IsDeleted"
        AND    v_date BETWEEN "StartDate" AND "EndDate"
        ORDER  BY "FinancialYearId"
        LIMIT  1;

        UPDATE public."Bookings"
        SET    "BookingDate"  = v_date,
               "ExpectedDate" = CASE WHEN "ExpectedDate" IS NOT NULL AND "ExpectedDate" < v_date
                                     THEN v_date ELSE "ExpectedDate" END
        WHERE  "BookingId" = r."BookingId";

        UPDATE public."BookingCollections"
        SET    "CollectionDate" = v_date
        WHERE  "BookingId" = r."BookingId";

        UPDATE public."ReceiptVoucher" v
        SET    "VoucherDate"     = v_date,
               "FinancialYearId" = COALESCE(v_year, v."FinancialYearId")
        FROM   public."BookingCollections" c
        WHERE  c."BookingId" = r."BookingId"
        AND    c."ReceiptVoucherId" = v."ReceiptVoucherId";

        GET DIAGNOSTICS v_rv = ROW_COUNT;

        UPDATE public."VoucherEntries" e
        SET    "VoucherDate"     = v_date,
               "FinancialYearId" = COALESCE(v_year, e."FinancialYearId")
        FROM   public."BookingCollections" c
        WHERE  c."BookingId" = r."BookingId"
        AND    c."ReceiptVoucherNo" <> ''
        AND    e."VoucherNo" = c."ReceiptVoucherNo";

        GET DIAGNOSTICS v_entries = ROW_COUNT;

        RAISE NOTICE '% -> % : % receipt voucher(s), % ledger entr(ies)%',
            r."BookingNo", to_char(v_date, 'DD-Mon-YYYY'), v_rv, v_entries,
            CASE WHEN v_year IS NULL THEN ' (no financial year covers this date : the year was kept)' ELSE '' END;
    END LOOP;
END $$;

COMMIT;

SELECT b."BookingNo",
       b."BookingDate",
       b."CustomerName",
       b."ModelName",
       b."AdvanceAmount",
       c."CollectionDate",
       c."ReceiptVoucherNo",
       v."VoucherDate" AS "Receipt Date"
FROM   public."Bookings" b
LEFT   JOIN public."BookingCollections" c ON c."BookingId" = b."BookingId"
LEFT   JOIN public."ReceiptVoucher" v ON v."ReceiptVoucherId" = c."ReceiptVoucherId"
WHERE  NOT b."IsDeleted"
AND    b."ProductType" = 'MB'
AND    b."CustomerCode" = 'CIB-000315'
ORDER  BY b."BookingId";
