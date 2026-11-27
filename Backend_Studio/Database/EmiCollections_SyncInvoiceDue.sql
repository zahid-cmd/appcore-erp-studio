ROLLBACK;

-- =====================================================================
-- EmiCollections_SyncInvoiceDue.sql   (2026-11-26)
-- ---------------------------------------------------------------------
-- EMI Management > In-House EMI : the Sales Invoice follows the EMI
-- collections (owner 2026-11-26).
--
-- From now on a collection (and its cancel) sets the invoice's figures
-- itself :
--   Due  = financed amount - money collected on the installments
--          (principal and interest, not the late penalty), never
--          below 0
--   Paid = goes up by what Due went down
--
-- This script does the same ONCE for the agreements that were
-- collected before that code : without it such an invoice is only put
-- right by its next collection.
--
-- Cancelled agreements are left alone. No table or column is added.
-- Safe to run again (an invoice already right is not touched).
-- Run the whole script (F5). ASCII only.
-- =====================================================================

BEGIN;

DO $$
DECLARE
    t text;
    n integer;
BEGIN
    FOREACH t IN ARRAY ARRAY['SalesInvoicesMb', 'SalesInvoicesSp', 'SalesInvoicesAc']
    LOOP
        IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
            EXECUTE format(
                'UPDATE public.%I i
                    SET "PaidAmount" = GREATEST(0, i."PaidAmount" + (i."DueAmount" - GREATEST(0, ROUND(a."FinancedAmount" - a."PrincipalPaid" - a."InterestPaid", 2)))),
                        "DueAmount"  = GREATEST(0, ROUND(a."FinancedAmount" - a."PrincipalPaid" - a."InterestPaid", 2))
                   FROM public."EmiAgreements" a
                  WHERE a."InvoicePageType" = i."PageType"
                    AND a."InvoiceId" = i."SalesInvoiceId"
                    AND a."Status" <> ''Cancelled''
                    AND i."DueAmount" <> GREATEST(0, ROUND(a."FinancedAmount" - a."PrincipalPaid" - a."InterestPaid", 2))', t);

            GET DIAGNOSTICS n = ROW_COUNT;

            RAISE NOTICE '% : % invoice(s) put right', t, n;
        ELSE
            RAISE NOTICE '% : table not found (skipped)', t;
        END IF;
    END LOOP;
END $$;

COMMIT;

-- ------------------------------------------------------------
-- Check : every In-House EMI invoice with its agreement
-- (Due must equal Financed - Collected, never below 0)
-- ------------------------------------------------------------

SELECT a."AgreementNo", a."InvoiceNo", a."Status",
       a."FinancedAmount", a."PrincipalPaid" + a."InterestPaid" AS "Collected",
       GREATEST(0, a."FinancedAmount" - a."PrincipalPaid" - a."InterestPaid") AS "ShouldBeDue",
       i."PaidAmount", i."DueAmount"
  FROM public."EmiAgreements" a
  JOIN public."SalesInvoicesMb" i
    ON i."PageType" = a."InvoicePageType" AND i."SalesInvoiceId" = a."InvoiceId"
 ORDER BY a."AgreementNo";
