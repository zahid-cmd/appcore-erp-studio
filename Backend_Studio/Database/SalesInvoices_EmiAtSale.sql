ROLLBACK;

-- ============================================================
-- EMI settled at the sale  (2026-11-22)
--
-- The EMI row of a Sales Invoice - MB now posts everything at
-- the sale (in its Receipt Voucher) :
--   Dr EMI account (amount + the customer's part, on top)
--        Cr Customer, Cr EMI Charges Recovery (customer's part)
--   Dr EMI Charges (card charge + interest : the bank's whole
--        deduction)            Cr EMI account
--   Dr EMI Claim Receivable of the brand (EMI Reimbursement
--        Scheme)               Cr EMI Charges
-- EMI Reconciliation only confirms the bank's money.
--
-- New columns on the payment rows (Receipt Voucher and the three
-- Sales Invoice pages) :
--   CustomerChargeAmount     the customer's part of the card charge
--   CustomerInterestAmount   the customer's part of the interest
--   EmiSchemeCode            ERS-0001 ('' = no scheme)
--   EmiClaimChargeAmount     claim on the card charge
--   EmiClaimInterestAmount   claim on the interest
--   EmiClaimLedgerCode       the brand's EMI Claim Receivable
--   EmiDeductionAmount       the bank's deduction posted at the
--                            sale (0 = an EMI receipt made before
--                            this change : settled the old way)
--
-- Old EMI rows whose charge the customer paid : the customer's
-- part = the whole charge (as it was posted).
--
-- Run after SalesInvoices_EmiType.sql.
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

DO $$
DECLARE
    t text;
BEGIN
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
            ADD COLUMN IF NOT EXISTS "CustomerChargeAmount"   numeric(18,2)         NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS "CustomerInterestAmount" numeric(18,2)         NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS "EmiSchemeCode"          character varying(20) NOT NULL DEFAULT '''',
            ADD COLUMN IF NOT EXISTS "EmiClaimChargeAmount"   numeric(18,2)         NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS "EmiClaimInterestAmount" numeric(18,2)         NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS "EmiClaimLedgerCode"     character varying(40) NOT NULL DEFAULT '''',
            ADD COLUMN IF NOT EXISTS "EmiDeductionAmount"     numeric(18,2)         NOT NULL DEFAULT 0', t);

        -- Old EMI rows : the customer paid the whole charge
        EXECUTE format('UPDATE public.%I
            SET    "CustomerChargeAmount" = "ChargeAmount"
            WHERE  "Mode" = ''EMI''
            AND    "ChargeBorneBy" = ''Customer''
            AND    "ChargeAmount" > 0
            AND    "CustomerChargeAmount" = 0
            AND    "CustomerInterestAmount" = 0
            AND    "EmiDeductionAmount" = 0', t);

        RAISE NOTICE '% : columns ready.', t;
    END LOOP;
END $$;

COMMIT;

SELECT table_name, column_name
FROM   information_schema.columns
WHERE  table_schema = 'public'
AND    column_name IN ('CustomerChargeAmount', 'CustomerInterestAmount', 'EmiSchemeCode',
                       'EmiClaimChargeAmount', 'EmiClaimInterestAmount', 'EmiClaimLedgerCode',
                       'EmiDeductionAmount')
ORDER  BY table_name, column_name;
