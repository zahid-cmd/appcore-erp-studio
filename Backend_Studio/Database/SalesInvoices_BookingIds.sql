ROLLBACK;

-- ============================================================
-- Sales Invoices (MB / SP / AC) : several bookings on one
-- invoice (2026-11-22)
--
-- 1. Column "BookingIds" on SalesInvoicesMb / SalesInvoicesSp /
--    SalesInvoicesAc : the ids of every booking taken on the
--    invoice, comma separated ("12,15"). "BookingId" stays (the
--    first one), "BookingNo" holds every number ("A, B") and
--    "BookingAdvance" their total.
-- 2. "BookingNo" is widened to 250 characters.
-- 3. Invoices saved before : BookingIds = their one BookingId.
--
-- Run after Bookings_Engine.sql.
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['SalesInvoicesMb', 'SalesInvoicesSp', 'SalesInvoicesAc']
    LOOP
        IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS "BookingIds" character varying(200) NOT NULL DEFAULT ''''', t);
            EXECUTE format('ALTER TABLE public.%I ALTER COLUMN "BookingNo" TYPE character varying(250)', t);
            EXECUTE format('UPDATE public.%I SET "BookingIds" = "BookingId"::text WHERE "BookingId" IS NOT NULL AND "BookingIds" = ''''', t);
            RAISE NOTICE '% : BookingIds ready', t;
        ELSE
            RAISE NOTICE '% : table not found (skipped)', t;
        END IF;
    END LOOP;
END $$;

COMMIT;
