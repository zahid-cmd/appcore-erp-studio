ROLLBACK;

/*===============================================================
  Put the number counter of the Receipt Reconciliation vouchers
  (RRV : EMI / MFS / POS / check settlement vouchers) back to the
  highest number still in use in each branch / year / month
  (owner 2026-11-23, after Delete_SalesInvoicesMb_All_V2.sql).
  With no RRV voucher left the next one is ...-00001 again.

  "In use" = a journal (VoucherEntries) or a reconciliation
  voucher still carries the number.

  FOR A TEST DATABASE ONLY. Safe to run more than once.
  ASCII only. Run the whole file (F5).
===============================================================*/

BEGIN;

DO $$
DECLARE
    v_tab text;
    n     integer;
BEGIN
    CREATE TEMP TABLE tmp_rrv_used (no text) ON COMMIT DROP;

    INSERT INTO tmp_rrv_used
    SELECT DISTINCT "VoucherNo" FROM public."VoucherEntries" WHERE "VoucherNo" LIKE 'RRV-%';

    FOREACH v_tab IN ARRAY ARRAY['CheckReconciliationVouchers', 'MfsReconciliationVouchers',
                                 'PosReconciliationVouchers', 'EmiReconciliationVouchers']
    LOOP
        IF to_regclass(format('public.%I', v_tab)) IS NOT NULL
           AND EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_schema = 'public' AND table_name = v_tab AND column_name = 'VoucherNo') THEN
            EXECUTE format('INSERT INTO tmp_rrv_used SELECT "VoucherNo" FROM public.%I WHERE "VoucherNo" LIKE ''RRV-%%''', v_tab);
        END IF;
    END LOOP;

    UPDATE public."VoucherSequences" s
    SET    "LastNumber"   = COALESCE(
               (
                   SELECT max(substring(d.no FROM '([0-9]+)$')::integer)
                   FROM   tmp_rrv_used d
                   WHERE  d.no LIKE s."Prefix" || '-' || s."BranchDigits" || '-' || s."FinancialYearCode" || '-'
                                   || lpad(s."PeriodMonth"::text, 2, '0') || '-%'
               ), 0),
           "ModifiedDate" = now()
    WHERE  s."Prefix" = 'RRV';

    GET DIAGNOSTICS n = ROW_COUNT;
    RAISE NOTICE 'RRV number counters reset : %', n;
END $$;

COMMIT;

-- After
SELECT s."Prefix", s."BranchDigits", s."FinancialYearCode", s."PeriodMonth", s."LastNumber" AS "Last (after)"
FROM   public."VoucherSequences" s
WHERE  s."Prefix" = 'RRV'
ORDER  BY s."BranchDigits", s."FinancialYearCode", s."PeriodMonth";
