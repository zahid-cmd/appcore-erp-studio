ROLLBACK;

-- ============================================================
-- EMI : scheme picked on the Payment Desk, longer tenure
-- (2026-11-22)
--
-- The EMI Reimbursement Scheme is now PICKED on the EMI row of
-- the Sales Invoice. The customer may take a longer tenure than
-- the scheme's : the supplier pays for the scheme's tenure, the
-- customer pays the extra interest on top.
--
--   EmiReimbursementSchemes.BankInterestPercent
--       the bank's interest % for the scheme's tenure (0 = not
--       set : no extra is worked out until it is filled)
--   Payment rows (Receipt Voucher + the three Sales Invoice
--   pages) :
--       EmiSchemeTenureMonths    the scheme's tenure (0 = all)
--       EmiSchemeInterestAmount  the interest of the scheme's
--                                tenure (the most that is claimed)
--
-- Run after SalesInvoices_EmiAtSale.sql.
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    t text;
BEGIN
    IF to_regclass('public."EmiReimbursementSchemes"') IS NULL THEN
        RAISE EXCEPTION 'Table EmiReimbursementSchemes not found - nothing changed.';
    END IF;

    ALTER TABLE public."EmiReimbursementSchemes"
        ADD COLUMN IF NOT EXISTS "BankInterestPercent" numeric(7,2) NOT NULL DEFAULT 0;

    FOREACH t IN ARRAY ARRAY[
        'ReceiptVoucherPayments',
        'SalesInvoicesMbPayments',
        'SalesInvoicesSpPayments',
        'SalesInvoicesAcPayments']
    LOOP
        IF to_regclass(format('public.%I', t)) IS NULL THEN
            RAISE EXCEPTION 'Table % not found - nothing changed.', t;
        END IF;

        EXECUTE format('ALTER TABLE public.%I
            ADD COLUMN IF NOT EXISTS "EmiSchemeTenureMonths"   integer       NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS "EmiSchemeInterestAmount" numeric(18,2) NOT NULL DEFAULT 0', t);

        RAISE NOTICE '% : columns ready.', t;
    END LOOP;
END $$;

COMMIT;

SELECT "SchemeCode", "BrandCode", "TenureMonths", "BankInterestPercent", "Status"
FROM   "EmiReimbursementSchemes"
WHERE  NOT "IsDeleted"
ORDER  BY "SchemeCode";
