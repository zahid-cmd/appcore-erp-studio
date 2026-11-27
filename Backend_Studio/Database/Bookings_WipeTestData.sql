ROLLBACK;

-- ============================================================
-- Bookings : WIPE THE TEST DATA (2026-11-22)
--
-- !!! LOCAL TEST DATABASE ONLY. NEVER RUN ON A CLIENT (Moto
-- !!! Zone, Moto Corner, Demo). IT CANNOT BE UNDONE.
--
-- Removes EVERY booking of every type (MB / SP / AC), also the
-- deleted ones, with everything that belongs to them :
--   1. POS / MFS / EMI reconciliation rows of their receipts
--   2. their Receipt Vouchers (lines, payments, the voucher)
--   3. their forfeit Journal Vouchers (cancelled bookings)
--   4. BookingLines, BookingCollections, Bookings
--   5. the booking history (ActivityHistories, entity Booking)
--   6. the booking number counters (BKMB / BKSP / BKAC start
--      again from 00001)
-- The Receipt Voucher numbers used by the bookings are NOT given
-- back (a gap stays in the RV numbers).
--
-- It stops and changes nothing when :
--   - a booking is Converted or is on a Sales Invoice (also a
--     draft) : delete that invoice first
--   - a receipt of a booking is already settled / rejected in
--     POS / MFS / EMI Reconciliation, or its check is deposited
--
-- Run the whole script (F5). ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    v_count   integer;
    v_text    text;
    t         text;
    v_has_ids boolean;
BEGIN
    IF to_regclass('public."Bookings"') IS NULL THEN
        RAISE EXCEPTION 'Table Bookings not found - nothing changed.';
    END IF;

    -- ---- what goes ------------------------------------------
    CREATE TEMP TABLE _wipe_bookings ON COMMIT DROP AS
        SELECT "BookingId", "BookingNo", "Status", "ForfeitVoucherId" FROM public."Bookings";

    CREATE TEMP TABLE _wipe_receipts ON COMMIT DROP AS
        SELECT DISTINCT "ReceiptVoucherId" AS id
        FROM   public."BookingCollections"
        WHERE  "ReceiptVoucherId" IS NOT NULL AND "ReceiptVoucherId" > 0;

    CREATE TEMP TABLE _wipe_journals ON COMMIT DROP AS
        SELECT DISTINCT "ForfeitVoucherId" AS id
        FROM   _wipe_bookings
        WHERE  "ForfeitVoucherId" IS NOT NULL AND "ForfeitVoucherId" > 0;

    -- ---- guards ---------------------------------------------
    SELECT string_agg("BookingNo", ', ') INTO v_text
    FROM   _wipe_bookings
    WHERE  "Status" = 'Converted';

    IF v_text IS NOT NULL THEN
        RAISE EXCEPTION 'Converted (sold) bookings exist : % - nothing changed.', v_text;
    END IF;

    FOREACH t IN ARRAY ARRAY['SalesInvoicesMb', 'SalesInvoicesSp', 'SalesInvoicesAc']
    LOOP
        IF to_regclass(format('public.%I', t)) IS NULL THEN
            CONTINUE;
        END IF;

        SELECT EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_schema = 'public' AND table_name = t AND column_name = 'BookingIds')
        INTO v_has_ids;

        IF v_has_ids THEN
            EXECUTE format('SELECT count(*) FROM public.%I WHERE NOT "IsDeleted" AND (COALESCE("BookingId", 0) > 0 OR COALESCE("BookingIds", '''') <> '''')', t)
            INTO v_count;
        ELSE
            EXECUTE format('SELECT count(*) FROM public.%I WHERE NOT "IsDeleted" AND COALESCE("BookingId", 0) > 0', t)
            INTO v_count;
        END IF;

        IF v_count > 0 THEN
            RAISE EXCEPTION '% invoice(s) in % hold a booking : delete them first - nothing changed.', v_count, t;
        END IF;
    END LOOP;

    SELECT count(*) INTO v_count
    FROM   public."ReceiptVoucherPayments" p
    JOIN   _wipe_receipts r ON r.id = p."ReceiptVoucherId"
    WHERE  p."CheckStatus" IN ('Deposited', 'Cleared', 'Dishonoured');

    IF v_count > 0 THEN
        RAISE EXCEPTION '% check(s) of booking receipts are in Check Reconciliation - nothing changed.', v_count;
    END IF;

    FOREACH t IN ARRAY ARRAY['Pos', 'Mfs', 'Emi']
    LOOP
        IF to_regclass(format('public.%I', t || 'Reconciliations')) IS NULL THEN
            CONTINUE;
        END IF;

        EXECUTE format('SELECT count(*) FROM public.%I x JOIN _wipe_receipts r ON r.id = x."SourceVoucherId" WHERE x."SourceVoucherType" = ''RV'' AND x."Status" IN (''Settled'', ''Rejected'')', t || 'Reconciliations')
        INTO v_count;

        IF v_count > 0 THEN
            RAISE EXCEPTION '% booking receipt(s) are settled / rejected in % Reconciliation - nothing changed.', v_count, upper(t);
        END IF;
    END LOOP;

    -- ---- 1. reconciliation rows -----------------------------
    FOREACH t IN ARRAY ARRAY['Pos', 'Mfs', 'Emi']
    LOOP
        IF to_regclass(format('public.%I', t || 'Reconciliations')) IS NULL THEN
            CONTINUE;
        END IF;

        IF to_regclass(format('public.%I', t || 'ReconciliationHistory')) IS NOT NULL THEN
            EXECUTE format('DELETE FROM public.%I h USING public.%I x, _wipe_receipts r WHERE h.%I = x.%I AND x."SourceVoucherType" = ''RV'' AND x."SourceVoucherId" = r.id',
                           t || 'ReconciliationHistory', t || 'Reconciliations', t || 'ReconciliationId', t || 'ReconciliationId');
        END IF;

        EXECUTE format('DELETE FROM public.%I x USING _wipe_receipts r WHERE x."SourceVoucherType" = ''RV'' AND x."SourceVoucherId" = r.id', t || 'Reconciliations');
    END LOOP;

    -- ---- 2. receipt vouchers --------------------------------
    DELETE FROM public."ReceiptVoucherLines" x USING _wipe_receipts r WHERE x."ReceiptVoucherId" = r.id;

    DELETE FROM public."ReceiptVoucherPayments" x USING _wipe_receipts r WHERE x."ReceiptVoucherId" = r.id;

    -- ---- 4. bookings (before the vouchers they point to) -----
    DELETE FROM public."BookingLines";

    DELETE FROM public."BookingCollections";

    SELECT count(*) INTO v_count FROM _wipe_bookings;

    DELETE FROM public."Bookings";

    DELETE FROM public."ReceiptVoucher" x USING _wipe_receipts r WHERE x."ReceiptVoucherId" = r.id;

    -- ---- 3. forfeit journal vouchers ------------------------
    DELETE FROM public."JournalVoucherLines" x USING _wipe_journals j WHERE x."JournalVoucherId" = j.id;

    DELETE FROM public."JournalVoucher" x USING _wipe_journals j WHERE x."JournalVoucherId" = j.id;

    -- ---- 5. history ----------------------------------------
    DELETE FROM public."ActivityHistories" h
    USING  _wipe_bookings b
    WHERE  h."EntityName" = 'Booking'
    AND    h."EntityId" = b."BookingId";

    -- ---- 6. number counters ---------------------------------
    DELETE FROM public."VoucherSequences" WHERE "Prefix" IN ('BKMB', 'BKSP', 'BKAC');

    RAISE NOTICE 'Bookings wiped : % booking(s), % receipt voucher(s), % forfeit voucher(s).',
        v_count, (SELECT count(*) FROM _wipe_receipts), (SELECT count(*) FROM _wipe_journals);
END $$;

COMMIT;

SELECT (SELECT count(*) FROM public."Bookings")           AS "Bookings left",
       (SELECT count(*) FROM public."BookingCollections") AS "Collections left",
       (SELECT count(*) FROM public."BookingLines")       AS "Lines left";
