ROLLBACK;

-- ============================================================
-- Sales Invoices (MB / SP / AC) : EMI Type (2026-11-22)
--
-- Column "EmiType" on SalesInvoicesMb / SalesInvoicesSp /
-- SalesInvoicesAc :
--      CreditCard   Credit Card EMI (the only type for now;
--                   In-House EMI comes later)
--      ''           not an EMI sale
-- EMI invoices saved before are marked CreditCard.
--
-- The EMI account is no longer chosen on the invoice : it is the
-- account of the EMI row on Checkout (EmiAccountCode / Name are
-- still kept on the invoice, filled from that row).
--
-- Run after SalesInvoices_PaymentTerms.sql.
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
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS "EmiType" character varying(20) NOT NULL DEFAULT ''''', t);
            EXECUTE format('UPDATE public.%I SET "EmiType" = ''CreditCard'' WHERE "PaymentTerm" = ''EMI'' AND "EmiType" = ''''', t);
            RAISE NOTICE '% : EmiType ready', t;
        ELSE
            RAISE NOTICE '% : table not found (skipped)', t;
        END IF;
    END LOOP;
END $$;

COMMIT;
